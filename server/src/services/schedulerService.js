import crypto from 'node:crypto';
import cron from 'node-cron';
import { Alert } from '../models/Alert.js';
import { Device } from '../models/Device.js';
import { User } from '../models/User.js';
import { getActiveSettings } from '../models/Settings.js';
import { notificationService } from './notificationService.js';
import { recordAudit } from './auditService.js';
import { emitToOfficersAndLandowner } from './alertPipelineService.js';
import { runSlaSweep } from './slaService.js';

export async function runEscalationSweep({ now = new Date(), io = null } = {}) {
  const overdueAlerts = await Alert.find({
    status: 'NEW',
    escalated: false,
    escalationDeadline: { $lte: now },
  });

  if (overdueAlerts.length === 0) return [];

  const subCollectors = await User.find({ role: 'SUB_COLLECTOR' }).lean();
  const escalatedList = [];

  for (const alert of overdueAlerts) {
    alert.escalated = true;
    alert.escalatedAt = now;
    alert.timeline.push({
      status: alert.status,
      actorName: 'ARBOR-KK Escalation Watchdog',
      actorRole: 'Scheduler',
      notes: 'No field acknowledgment within threshold; escalated to Sub-Collector.',
      timestamp: now,
    });
    await alert.save();

    await recordAudit({
      actorRole: 'Scheduler',
      actorName: 'ARBOR-KK Escalation Watchdog',
      action: 'ALERT_ESCALATED',
      entityType: 'Alert',
      entityId: alert.alertId,
      details: `Alert ${alert.alertId} (${alert.areaName}) unacknowledged past deadline; escalated to Sub-Collector.`,
    });

    await notificationService.notifyRecipients({
      recipients: subCollectors,
      alert,
      eventTime: now,
      isEscalation: true,
    });

    emitToOfficersAndLandowner(io, 'alert:escalated', alert.toObject(), alert.landownerId);
    escalatedList.push(alert);
  }

  return escalatedList;
}

export async function runDeviceHealthSweep({ now = new Date(), io = null } = {}) {
  const settings = await getActiveSettings();
  const cutoff = new Date(now.getTime() - Number(settings.offlineMinutes || 15) * 60_000);

  const staleDevices = await Device.find({
    lastSeen: { $lt: cutoff },
    $or: [{ status: 'ONLINE' }, { offlineAlertSent: false }],
  });

  if (staleDevices.length === 0) return [];

  const admins = await User.find({ role: 'ADMIN' }).lean();
  const offlined = [];

  for (const dev of staleDevices) {
    dev.status = 'OFFLINE';
    const shouldAlert = !dev.offlineAlertSent;
    dev.offlineAlertSent = true;
    await dev.save();

    if (shouldAlert) {
      const alertId = `ALT-OFF-${Date.now().toString().slice(-5)}-${crypto.randomInt(10, 99)}`;
      const alert = await Alert.create({
        alertId,
        type: 'DEVICE_OFFLINE',
        deviceId: dev.deviceId,
        areaName: dev.areaName,
        location: dev.location,
        severity: 'MEDIUM',
        status: 'NEW',
        summary: `Device ${dev.deviceId} (${dev.areaName}) missed heartbeats > ${settings.offlineMinutes} min (possible tamper/power loss).`,
        escalationDeadline: new Date(
          now.getTime() + Number(settings.escalationMinutes || 10) * 60_000
        ),
        landownerId: dev.landownerId || null,
        assignedOfficers: dev.assignedOfficers || {},
        timeline: [
          {
            status: 'NEW',
            actorName: 'ARBOR-KK Health Monitor',
            actorRole: 'Scheduler',
            notes: `Marked OFFLINE after silence since ${dev.lastSeen.toISOString()}.`,
            timestamp: now,
          },
        ],
      });

      await recordAudit({
        actorRole: 'Scheduler',
        actorName: 'ARBOR-KK Health Monitor',
        action: 'DEVICE_MARKED_OFFLINE',
        entityType: 'Device',
        entityId: dev.deviceId,
        details: `Device ${dev.deviceId} marked OFFLINE (lastSeen ${dev.lastSeen.toISOString()}); admin alerted.`,
      });

      await notificationService.notifyRecipients({
        recipients: admins,
        alert,
        eventTime: now,
      });

      emitToOfficersAndLandowner(io, 'device:offline', {
        deviceId: dev.deviceId,
        status: 'OFFLINE',
        lastSeen: dev.lastSeen.toISOString(),
        alertId: alert.alertId,
      });
      emitToOfficersAndLandowner(io, 'alert:new', alert.toObject(), dev.landownerId);
    }
    offlined.push(dev);
  }

  return offlined;
}

export function startSchedulers(io) {
  const task = cron.schedule('* * * * *', async () => {
    try {
      await runEscalationSweep({ now: new Date(), io });
      await runDeviceHealthSweep({ now: new Date(), io });
      await runSlaSweep({ now: new Date(), io });
    } catch (err) {
      console.error('[ARBOR-KK Scheduler]', err.message);
    }
  });
  return task;
}
