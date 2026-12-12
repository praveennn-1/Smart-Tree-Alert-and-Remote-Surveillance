import { env } from '../config/env.js';
import { NotificationLog } from '../models/NotificationLog.js';

export function formatIstTimestamp(dateInput) {
  const date = new Date(dateInput);
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    dateStyle: 'medium',
    timeStyle: 'medium',
    hour12: true,
  }).format(date);
}

class MockNotificationProvider {
  async send({ recipient, alertId, areaName, severity, message, mapLink, snapshotLink }) {
    const log = await NotificationLog.create({
      provider: 'MOCK',
      recipientId: recipient?._id || null,
      recipientRole: recipient?.role || 'Official',
      recipientLabel: recipient?.name || recipient?.role || 'Assigned Officer',
      channel: 'CONSOLE_DB',
      alertId,
      areaName,
      severity,
      message,
      mapLink,
      snapshotLink,
    });

    console.log(
      `[NOTIFICATION:MOCK] -> ${log.recipientRole} (${log.recipientLabel}) | ${severity} | ${areaName} | ${message}`
    );
    return log;
  }
}

// Clear hook for plugging Twilio/MSG91 SMS or WhatsApp Cloud API later
class ExternalMessagingProviderStub {
  constructor(providerName) {
    this.providerName = providerName;
    this.fallback = new MockNotificationProvider();
  }
  async send(payload) {
    // Wire external HTTP SMS/WhatsApp SDK call here; mirror to DB notification log
    return this.fallback.send(payload);
  }
}

class NotificationService {
  constructor() {
    this.provider =
      env.notificationProvider === 'MOCK'
        ? new MockNotificationProvider()
        : new ExternalMessagingProviderStub(env.notificationProvider);
  }

  /**
   * Sends non-sensitive alert summary: area name, time (IST), severity, map link, snapshot link.
   */
  async notifyRecipients({ recipients = [], alert, eventTime, isEscalation = false }) {
    const timeIST = formatIstTimestamp(eventTime || alert.createdAt || new Date());
    const coords = alert.location?.coordinates || [77.3198, 8.2456];
    const mapLink = `${env.clientOrigin}/#alerts/${alert.alertId}?lat=${coords[1]}&lng=${coords[0]}`;
    const snapshotLink = alert.evidenceSnapshotUrl
      ? `${env.publicBaseUrl}${alert.evidenceSnapshotUrl}`
      : `${env.clientOrigin}/#alerts/${alert.alertId}`;

    const prefix = isEscalation ? '[ESCALATED TO SUB-COLLECTOR] ' : '';
    const message = `${prefix}${alert.severity} alert at ${alert.areaName} (${timeIST} IST). Map: ${mapLink}${alert.evidenceSnapshotUrl ? ` | Snapshot: ${snapshotLink}` : ''}`;

    const results = [];
    for (const recipient of recipients.filter(Boolean)) {
      const sent = await this.provider.send({
        recipient,
        alertId: alert.alertId,
        areaName: alert.areaName,
        severity: alert.severity,
        message,
        mapLink,
        snapshotLink,
      });
      results.push(sent);
    }
    return results;
  }

  async notifyWorkflow({ recipients = [], application, severity = 'MEDIUM', summary }) {
    const mapLink = `${env.clientOrigin}/applications/${application?._id || ''}`;
    const results = [];
    for (const recipient of recipients.filter(Boolean)) {
      const sent = await this.provider.send({
        recipient,
        alertId: application?.acknowledgmentNumber || String(application?._id || 'FILE'),
        areaName: application?.village || 'Kanniyakumari',
        severity,
        message: `${summary} | File: ${mapLink}`,
        mapLink,
        snapshotLink: '',
      });
      results.push(sent);
    }
    return results;
  }
}

export const notificationService = new NotificationService();
