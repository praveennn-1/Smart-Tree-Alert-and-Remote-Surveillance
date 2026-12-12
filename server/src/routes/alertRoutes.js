import express from 'express';
import { z } from 'zod';
import { Alert, ALERT_OUTCOMES } from '../models/Alert.js';
import { SensorEvent } from '../models/SensorEvent.js';
import { Application } from '../models/Application.js';
import { Device } from '../models/Device.js';
import { FellingLog } from '../models/FellingLog.js';
import { ReplantingCheck } from '../models/ReplantingCheck.js';
import { SlaTimer } from '../models/SlaTimer.js';
import { getActiveSettings } from '../models/Settings.js';
import { ok, fail, asyncHandler } from '../middleware/errorHandler.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { recordAudit } from '../services/auditService.js';
import { emitToOfficersAndLandowner } from '../services/alertPipelineService.js';
import { formatIstTimestamp } from '../services/notificationService.js';

const router = express.Router();

const ALLOWED_ALERT_ROLES = [
  'ADMIN',
  'SUB_COLLECTOR',
  'DISTRICT_COLLECTOR',
  'TAHSILDAR',
  'VAO',
  'DFO',
  'DFO_OFFICE_CLERK',
  'FRO',
  'FORESTER',
  'COMMITTEE_SECRETARY',
  'COMMITTEE_MEMBER',
  'LANDOWNER',
];
const OFFICER_WORKFLOW_ROLES = [
  'ADMIN',
  'SUB_COLLECTOR',
  'DISTRICT_COLLECTOR',
  'TAHSILDAR',
  'VAO',
  'DFO',
  'FRO',
  'FORESTER',
];

function buildAlertFilter(req) {
  const filter = {};
  if (req.user.role === 'LANDOWNER') {
    filter.landownerId = req.user._id;
  }
  const { severity, status, area, fromDate, toDate } = req.query;
  if (severity && severity !== 'ALL') filter.severity = severity;
  if (status && status !== 'ALL') filter.status = status;
  if (area && area.trim()) filter.areaName = { $regex: area.trim(), $options: 'i' };
  if (fromDate || toDate) {
    filter.createdAt = {};
    if (fromDate) filter.createdAt.$gte = new Date(fromDate);
    if (toDate) {
      const end = new Date(toDate);
      end.setUTCHours(23, 59, 59, 999);
      filter.createdAt.$lte = end;
    }
  }
  return filter;
}

router.get(
  '/summary',
  requireAuth,
  requireRole(ALLOWED_ALERT_ROLES),
  asyncHandler(async (_req, res) => {
    const [apps, alerts, devices, fellings, trackers, slaTimers] = await Promise.all([
      Application.find({}, 'state routeType effectiveRoute totalTrees').lean(),
      Alert.find({}, 'severity status type createdAt acknowledgedAt escalated').lean(),
      Device.find({}, 'status deviceId areaName lastSeen').lean(),
      FellingLog.find({}, 'unauthorizedTreesFlagged').lean(),
      ReplantingCheck.find({}, 'requiredSaplings checks').lean(),
      SlaTimer.find({}, 'status').lean(),
    ]);

    const ackDurationsMin = alerts
      .filter((a) => a.acknowledgedAt)
      .map((a) => (new Date(a.acknowledgedAt) - new Date(a.createdAt)) / 60_000);
    const avgResponseMin = ackDurationsMin.length
      ? Number((ackDurationsMin.reduce((s, v) => s + v, 0) / ackDurationsMin.length).toFixed(1))
      : 0;

    let totalRequiredSaplings = 0;
    let latestSurviving = 0;
    for (const tr of trackers) {
      const completed = (tr.checks || []).filter((m) => m.status !== 'PENDING');
      const latest = completed[completed.length - 1];
      if (latest) {
        totalRequiredSaplings += Number(tr.requiredSaplings || 0);
        latestSurviving += Number(latest.survivalCount || 0);
      }
    }
    const replantingSurvivalPct =
      totalRequiredSaplings > 0
        ? Math.min(100, Math.round((latestSurviving / totalRequiredSaplings) * 100))
        : 100;

    return ok(res, {
      permits: {
        total: apps.length,
        approved: apps.filter((p) => ['APPROVED', 'FELLING_IN_PROGRESS', 'POST_FELLING_VERIFIED', 'TRANSIT_ISSUED', 'HANDED_OVER', 'REPLANTING_MONITORING', 'CLOSED'].includes(p.state)).length,
        pending: apps.filter((p) => !['DRAFT', 'APPROVED', 'REJECTED', 'CLOSED'].includes(p.state)).length,
        rejected: apps.filter((p) => p.state === 'REJECTED').length,
      },
      sla: {
        breached: slaTimers.filter((s) => s.status === 'BREACHED').length,
        warning: slaTimers.filter((s) => s.status === 'WARNING_75').length,
        paused: slaTimers.filter((s) => s.status === 'PAUSED').length,
      },
      alerts: {
        total: alerts.length,
        open: alerts.filter((a) => a.status !== 'RESOLVED').length,
        high: alerts.filter((a) => a.severity === 'HIGH' && a.status !== 'RESOLVED').length,
        escalated: alerts.filter((a) => a.escalated).length,
        avgResponseMinutes: avgResponseMin,
      },
      devices: {
        total: devices.length,
        online: devices.filter((d) => d.status === 'ONLINE').length,
        offline: devices.filter((d) => d.status === 'OFFLINE').length,
      },
      mismatches: fellings.filter((c) => c.unauthorizedTreesFlagged).length,
      replantingSurvivalPct,
    });
  })
);

router.get(
  '/settings',
  requireAuth,
  requireRole(OFFICER_WORKFLOW_ROLES),
  asyncHandler(async (_req, res) => {
    const settings = await getActiveSettings();
    return ok(res, settings);
  })
);

const settingsSchema = z.object({
  soundMediumDb: z.number().min(30).max(150).optional(),
  soundHighDb: z.number().min(40).max(160).optional(),
  vibrationMedium: z.number().min(0.05).max(10).optional(),
  vibrationHigh: z.number().min(0.1).max(10).optional(),
  confidenceMin: z.number().min(0.1).max(1).optional(),
  dedupWindowSeconds: z.number().min(1).max(300).optional(),
  escalationMinutes: z.number().min(1).max(240).optional(),
  offlineMinutes: z.number().min(1).max(240).optional(),
});

router.put(
  '/settings',
  requireAuth,
  requireRole('ADMIN', 'SUB_COLLECTOR'),
  asyncHandler(async (req, res) => {
    const patch = settingsSchema.parse(req.body);
    const settings = await getActiveSettings();
    Object.assign(settings, patch);
    await settings.save();

    await recordAudit({
      actorId: req.user._id,
      actorRole: req.user.role,
      actorName: req.user.name,
      action: 'SETTINGS_UPDATED',
      entityType: 'Settings',
      entityId: 'default',
      details: `Updated scoring/escalation thresholds: ${JSON.stringify(patch)}`,
    });
    return ok(res, settings);
  })
);

router.get(
  '/export.csv',
  requireAuth,
  requireRole(ALLOWED_ALERT_ROLES),
  asyncHandler(async (req, res) => {
    const filter = buildAlertFilter(req);
    const alerts = await Alert.find(filter).sort({ createdAt: -1 }).lean();

    const escapeCsv = (val) => `"${String(val ?? '').replace(/"/g, '""')}"`;
    const header = [
      'Alert ID',
      'Type',
      'Device ID',
      'Area',
      'Severity',
      'Status',
      'Outcome',
      'Escalated',
      'Created UTC',
      'Created IST',
      'Summary',
    ].join(',');

    const rows = alerts.map((a) =>
      [
        a.alertId,
        a.type,
        a.deviceId,
        a.areaName,
        a.severity,
        a.status,
        a.outcome || '',
        a.escalated ? 'YES' : 'NO',
        new Date(a.createdAt).toISOString(),
        formatIstTimestamp(a.createdAt),
        a.summary,
      ]
        .map(escapeCsv)
        .join(',')
    );

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="arbor-kk-alerts.csv"');
    return res.send([header, ...rows].join('\n'));
  })
);

router.get(
  '/',
  requireAuth,
  requireRole(ALLOWED_ALERT_ROLES),
  asyncHandler(async (req, res) => {
    const filter = buildAlertFilter(req);
    const alerts = await Alert.find(filter)
      .populate('matchedPermitId', 'orderNumber acknowledgmentNumber state validFrom validTo village')
      .sort({ createdAt: -1 })
      .limit(200)
      .lean();
    return ok(res, alerts);
  })
);

router.get(
  '/:alertId',
  requireAuth,
  requireRole(ALLOWED_ALERT_ROLES),
  asyncHandler(async (req, res) => {
    const alert = await Alert.findOne({ alertId: req.params.alertId })
      .populate('matchedPermitId', 'orderNumber acknowledgmentNumber applicantName state validFrom validTo trees village')
      .lean();

    if (!alert) {
      return fail(res, 404, 'NOT_FOUND', 'Alert not found.');
    }
    if (req.user.role === 'LANDOWNER' && String(alert.landownerId) !== String(req.user._id)) {
      return fail(res, 403, 'FORBIDDEN', 'You can only access alerts for your land.');
    }

    const [eventHistory, device] = await Promise.all([
      SensorEvent.find({ deviceId: alert.deviceId }).sort({ eventTime: -1 }).limit(12).lean(),
      Device.findOne({ deviceId: alert.deviceId }).lean(),
    ]);

    return ok(res, {
      alert,
      device,
      recentEvents: eventHistory,
    });
  })
);

router.post(
  '/:alertId/acknowledge',
  requireAuth,
  requireRole(OFFICER_WORKFLOW_ROLES),
  asyncHandler(async (req, res) => {
    const { notes = 'Alert acknowledged by field official.' } = z
      .object({ notes: z.string().max(500).optional() })
      .parse(req.body || {});

    const alert = await Alert.findOne({ alertId: req.params.alertId });
    if (!alert) return fail(res, 404, 'NOT_FOUND', 'Alert not found.');
    if (alert.status === 'RESOLVED') {
      return fail(res, 400, 'INVALID_TRANSITION', 'Alert is already RESOLVED.');
    }

    if (alert.status === 'NEW') {
      alert.status = 'ACKNOWLEDGED';
      alert.acknowledgedAt = new Date();
    }
    alert.timeline.push({
      status: 'ACKNOWLEDGED',
      actorId: req.user._id,
      actorName: req.user.name,
      actorRole: req.user.role,
      notes,
      timestamp: new Date(),
    });
    await alert.save();

    await recordAudit({
      actorId: req.user._id,
      actorRole: req.user.role,
      actorName: req.user.name,
      action: 'ALERT_ACKNOWLEDGED',
      entityType: 'Alert',
      entityId: alert.alertId,
      details: `${req.user.role} (${req.user.name}) acknowledged alert ${alert.alertId}. Notes: ${notes}`,
    });

    emitToOfficersAndLandowner(req.app.get('io'), 'alert:updated', alert.toObject(), alert.landownerId);
    return ok(res, alert.toObject());
  })
);

router.post(
  '/:alertId/dispatch',
  requireAuth,
  requireRole(OFFICER_WORKFLOW_ROLES),
  asyncHandler(async (req, res) => {
    const { notes = 'Field inspection patrol dispatched to site.' } = z
      .object({ notes: z.string().min(2).max(500).optional() })
      .parse(req.body || {});

    const alert = await Alert.findOne({ alertId: req.params.alertId });
    if (!alert) return fail(res, 404, 'NOT_FOUND', 'Alert not found.');
    if (alert.status === 'RESOLVED') {
      return fail(res, 400, 'INVALID_TRANSITION', 'Cannot dispatch an already RESOLVED alert.');
    }

    if (!alert.acknowledgedAt) alert.acknowledgedAt = new Date();
    alert.status = 'DISPATCHED';
    alert.timeline.push({
      status: 'DISPATCHED',
      actorId: req.user._id,
      actorName: req.user.name,
      actorRole: req.user.role,
      notes,
      timestamp: new Date(),
    });
    await alert.save();

    await recordAudit({
      actorId: req.user._id,
      actorRole: req.user.role,
      actorName: req.user.name,
      action: 'ALERT_DISPATCHED',
      entityType: 'Alert',
      entityId: alert.alertId,
      details: `${req.user.role} dispatched field unit for ${alert.alertId}: ${notes}`,
    });

    emitToOfficersAndLandowner(req.app.get('io'), 'alert:updated', alert.toObject(), alert.landownerId);
    return ok(res, alert.toObject());
  })
);

const resolveSchema = z.object({
  outcome: z.enum(ALERT_OUTCOMES),
  notes: z.string().min(2).max(1000),
  photos: z.array(z.string()).optional(),
});

router.post(
  '/:alertId/resolve',
  requireAuth,
  requireRole(OFFICER_WORKFLOW_ROLES),
  asyncHandler(async (req, res) => {
    const body = resolveSchema.parse(req.body);
    const alert = await Alert.findOne({ alertId: req.params.alertId });
    if (!alert) return fail(res, 404, 'NOT_FOUND', 'Alert not found.');

    if (!alert.acknowledgedAt) alert.acknowledgedAt = new Date();
    alert.status = 'RESOLVED';
    alert.outcome = body.outcome;
    alert.resolvedAt = new Date();
    alert.timeline.push({
      status: 'RESOLVED',
      actorId: req.user._id,
      actorName: req.user.name,
      actorRole: req.user.role,
      notes: `Outcome: ${body.outcome}. ${body.notes}`,
      photos: body.photos || [],
      timestamp: new Date(),
    });
    await alert.save();

    await recordAudit({
      actorId: req.user._id,
      actorRole: req.user.role,
      actorName: req.user.name,
      action: 'ALERT_RESOLVED',
      entityType: 'Alert',
      entityId: alert.alertId,
      details: `Resolved ${alert.alertId} as "${body.outcome}". Notes: ${body.notes}`,
    });

    emitToOfficersAndLandowner(req.app.get('io'), 'alert:updated', alert.toObject(), alert.landownerId);
    return ok(res, alert.toObject());
  })
);

export default router;
