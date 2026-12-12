import { SlaTimer } from '../models/SlaTimer.js';
import { Application } from '../models/Application.js';
import { User } from '../models/User.js';
import { getActiveSettings } from '../models/Settings.js';
import { notificationService } from './notificationService.js';
import { recordAudit } from './auditService.js';

export async function startSlaTimer({ app, session = null }) {
  const settings = await getActiveSettings(session);
  const slaDays = Number(settings.slaDaysByRoute?.[app.routeType] || 18);
  const startedAt = new Date();
  const dueAt = new Date(startedAt.getTime() + slaDays * 86400 * 1000);

  const existing = await SlaTimer.findOne({ applicationId: app._id }).session(session);
  if (existing) return existing;

  const docs = await SlaTimer.create(
    [
      {
        applicationId: app._id,
        routeType: app.routeType,
        totalSlaDays: slaDays,
        startedAt,
        dueAt,
        status: 'RUNNING',
      },
    ],
    session ? { session } : {}
  );
  return docs[0];
}

export async function pauseSlaTimer({ appId, now = new Date(), session = null }) {
  const timer = await SlaTimer.findOne({ applicationId: appId }).session(session);
  if (!timer || timer.status === 'PAUSED' || timer.status === 'COMPLETED') return timer;
  timer.pausedAt = now;
  timer.status = 'PAUSED';
  await timer.save(session ? { session } : {});
  return timer;
}

export async function resumeSlaTimer({ appId, now = new Date(), session = null }) {
  const timer = await SlaTimer.findOne({ applicationId: appId }).session(session);
  if (!timer || timer.status !== 'PAUSED' || !timer.pausedAt) return timer;
  const pausedDelta = Math.max(0, now.getTime() - new Date(timer.pausedAt).getTime());
  timer.totalPausedMs = Number(timer.totalPausedMs || 0) + pausedDelta;
  timer.dueAt = new Date(new Date(timer.dueAt).getTime() + pausedDelta);
  timer.pausedAt = null;
  timer.status = 'RUNNING';
  await timer.save(session ? { session } : {});
  return timer;
}

export async function completeSlaTimer({ appId, session = null }) {
  const timer = await SlaTimer.findOne({ applicationId: appId }).session(session);
  if (!timer) return null;
  timer.status = 'COMPLETED';
  timer.pausedAt = null;
  await timer.save(session ? { session } : {});
  return timer;
}

export async function runSlaSweep({ now = new Date(), io = null } = {}) {
  const activeTimers = await SlaTimer.find({
    status: { $in: ['RUNNING', 'WARNING_75'] },
  });

  if (activeTimers.length === 0) return { warnings: [], breaches: [] };

  const oversightUsers = await User.find({
    role: { $in: ['DFO', 'DISTRICT_COLLECTOR', 'SUB_COLLECTOR'] },
  }).lean();

  const warnings = [];
  const breaches = [];

  for (const timer of activeTimers) {
    const app = await Application.findById(timer.applicationId).lean();
    if (!app) continue;

    const totalMs =
      new Date(timer.dueAt).getTime() -
      new Date(timer.startedAt).getTime() -
      Number(timer.totalPausedMs || 0);
    const activeTotalMs = Math.max(totalMs, 1000);
    const elapsedMs =
      now.getTime() - new Date(timer.startedAt).getTime() - Number(timer.totalPausedMs || 0);
    const ratio = elapsedMs / activeTotalMs;

    if (now >= timer.dueAt && timer.status !== 'BREACHED') {
      timer.status = 'BREACHED';
      timer.breachSentAt = now;
      await timer.save();

      await recordAudit({
        actorRole: 'Scheduler',
        actorName: 'ARBOR-KK SLA Watchdog',
        action: 'SLA_BREACHED',
        entityType: 'Application',
        entityId: app.acknowledgmentNumber || String(app._id),
        fromState: app.state,
        toState: app.state,
        reason: `SLA deadline (${timer.totalSlaDays} days, sample) breached.`,
        details: `File ${app.acknowledgmentNumber} (${app.routeType}) breached SLA; notified DFO, District Collector, and Sub-Collector.`,
      });

      await notificationService.notifyWorkflow({
        recipients: oversightUsers,
        application: app,
        severity: 'HIGH',
        summary: `SLA BREACH: ${app.acknowledgmentNumber} (${app.village}) exceeded ${timer.totalSlaDays}-day SLA.`,
      });

      if (io) {
        io.to('role:SUB_COLLECTOR').to('role:DFO').to('role:DISTRICT_COLLECTOR').emit('sla:breach', {
          applicationId: String(app._id),
          acknowledgmentNumber: app.acknowledgmentNumber,
          routeType: app.routeType,
        });
      }
      breaches.push(timer);
    } else if (ratio >= 0.75 && !timer.warningSentAt) {
      timer.status = 'WARNING_75';
      timer.warningSentAt = now;
      await timer.save();

      await recordAudit({
        actorRole: 'Scheduler',
        actorName: 'ARBOR-KK SLA Watchdog',
        action: 'SLA_WARNING_75',
        entityType: 'Application',
        entityId: app.acknowledgmentNumber || String(app._id),
        fromState: app.state,
        toState: app.state,
        details: `File ${app.acknowledgmentNumber} reached 75% of SLA window (${timer.totalSlaDays} days).`,
      });

      await notificationService.notifyWorkflow({
        recipients: oversightUsers,
        application: app,
        severity: 'MEDIUM',
        summary: `SLA 75% WARNING: ${app.acknowledgmentNumber} (${app.village}) approaching deadline.`,
      });
      warnings.push(timer);
    }
  }

  return { warnings, breaches };
}
