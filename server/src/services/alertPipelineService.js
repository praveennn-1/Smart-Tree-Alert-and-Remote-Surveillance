import crypto from 'node:crypto';
import { Device } from '../models/Device.js';
import { SensorEvent } from '../models/SensorEvent.js';
import { Alert } from '../models/Alert.js';
import { User } from '../models/User.js';
import { getActiveSettings } from '../models/Settings.js';
import { scoreSensorEvent } from './scoringService.js';
import { findMatchingApprovedPermit } from './permitService.js';
import { notificationService } from './notificationService.js';
import { recordAudit } from './auditService.js';
import { storageService } from './storageService.js';

export function emitToOfficersAndLandowner(io, eventName, payload, landownerId = null) {
  if (!io) return;
  const officerRooms = [
    'role:ADMIN',
    'role:SUB_COLLECTOR',
    'role:DISTRICT_COLLECTOR',
    'role:TAHSILDAR',
    'role:VAO',
    'role:DFO',
    'role:FRO',
    'role:FORESTER',
  ];
  for (const room of officerRooms) {
    io.to(room).emit(eventName, payload);
  }
  if (landownerId) {
    io.to(`user:${String(landownerId)}`).emit(eventName, payload);
  }
}

export async function ingestDeviceHeartbeat({ device, battery, signal, timestamp, io }) {
  const seenAt = new Date(timestamp || Date.now());
  const wasOffline = device.status === 'OFFLINE';

  await Device.updateOne(
    { _id: device._id },
    {
      $set: {
        status: 'ONLINE',
        battery: Number(battery),
        signal: Number(signal),
        lastSeen: seenAt,
        offlineAlertSent: false,
      },
    }
  );

  if (wasOffline) {
    await recordAudit({
      actorRole: 'Device',
      actorName: device.deviceId,
      action: 'DEVICE_RECOVERED_ONLINE',
      entityType: 'Device',
      entityId: device.deviceId,
      details: `Device ${device.deviceId} (${device.areaName}) recovered ONLINE (battery ${battery}%, signal ${signal} dBm).`,
    });
  }

  if (io) {
    emitToOfficersAndLandowner(
      io,
      'device:heartbeat',
      {
        deviceId: device.deviceId,
        status: 'ONLINE',
        battery: Number(battery),
        signal: Number(signal),
        lastSeen: seenAt.toISOString(),
      },
      device.landownerId
    );
  }

  return { deviceId: device.deviceId, status: 'ONLINE', lastSeen: seenAt.toISOString() };
}

export async function ingestDeviceEvent({ device, eventPayload, io }) {
  const settings = await getActiveSettings();
  const eventTime = new Date(eventPayload.eventTime);
  const windowMs = Number(settings.dedupWindowSeconds || 5) * 1000;

  // Duplicate rejection: identical eventTime OR matching pattern burst within dedupWindowSeconds
  const existingDup = await SensorEvent.findOne({
    deviceId: device.deviceId,
    $or: [
      { eventTime },
      {
        'sensors.soundPattern': eventPayload.sensors.soundPattern,
        eventTime: {
          $gte: new Date(eventTime.getTime() - windowMs),
          $lte: new Date(eventTime.getTime() + windowMs),
        },
      },
    ],
  });

  if (existingDup) {
    return {
      duplicate: true,
      eventId: existingDup.eventId,
      status: 'duplicate',
    };
  }

  // Update device lastSeen asynchronously / cleanly
  await Device.updateOne(
    { _id: device._id },
    { $set: { status: 'ONLINE', lastSeen: new Date(), offlineAlertSent: false } }
  );

  // Score multi-signal severity
  const { severity, triggeredSignals } = scoreSensorEvent(eventPayload, settings);

  // Geospatial 2dsphere permit cross-check
  const matchedPermit = await findMatchingApprovedPermit({
    lat: eventPayload.location.lat,
    lng: eventPayload.location.lng,
    atDate: eventTime,
  });

  const classification = matchedPermit ? 'PERMITTED_ACTIVITY' : 'SUSPECTED_ILLEGAL';
  const eventId = `EVT-${Date.now()}-${crypto.randomUUID().slice(0, 6).toUpperCase()}`;

  const sensorEvent = await SensorEvent.create({
    eventId,
    deviceId: device.deviceId,
    deviceRef: device._id,
    eventTime,
    sensors: eventPayload.sensors,
    confidence: eventPayload.confidence,
    location: {
      type: 'Point',
      coordinates: [Number(eventPayload.location.lng), Number(eventPayload.location.lat)],
    },
    cameraTriggered: Boolean(eventPayload.cameraTriggered),
    severity,
    triggeredSignals,
    classification,
    matchedPermitId: matchedPermit?._id || null,
  });

  await recordAudit({
    actorRole: 'Device',
    actorName: device.deviceId,
    action: 'SENSOR_EVENT_INGESTED',
    entityType: 'SensorEvent',
    entityId: eventId,
    details: `${device.deviceId} at ${device.areaName}: ${severity} / ${classification} (${triggeredSignals.join(', ') || 'weak baseline'}).`,
  });

  let createdAlert = null;
  if (classification === 'SUSPECTED_ILLEGAL' && (severity === 'HIGH' || severity === 'MEDIUM')) {
    const alertId = `ALT-${Date.now().toString().slice(-6)}-${crypto.randomInt(100, 999)}`;
    const escalationDeadline = new Date(
      Date.now() + Number(settings.escalationMinutes || 10) * 60_000
    );

    const summary = `${severity} suspected illegal tree-cutting signal at ${device.areaName} (${triggeredSignals.join(', ')}).`;

    createdAlert = await Alert.create({
      alertId,
      type: 'ILLEGAL_ACTIVITY',
      eventId,
      eventRef: sensorEvent._id,
      deviceId: device.deviceId,
      areaName: device.areaName,
      location: {
        type: 'Point',
        coordinates: [Number(eventPayload.location.lng), Number(eventPayload.location.lat)],
      },
      severity,
      status: 'NEW',
      sensorSnapshot: {
        soundDb: eventPayload.sensors.soundDb,
        soundPattern: eventPayload.sensors.soundPattern,
        vibrationLevel: eventPayload.sensors.vibrationLevel,
        motionDetected: eventPayload.sensors.motionDetected,
        confidence: eventPayload.confidence,
        cameraTriggered: eventPayload.cameraTriggered,
        triggeredSignals,
      },
      summary,
      escalationDeadline,
      landownerId: device.landownerId || null,
      assignedOfficers: device.assignedOfficers || {},
      timeline: [
        {
          status: 'NEW',
          actorName: `Edge Node ${device.deviceId}`,
          actorRole: 'Sensor Network',
          notes: summary,
          timestamp: new Date(),
        },
      ],
    });

    await recordAudit({
      actorRole: 'Alert Pipeline',
      actorName: 'ARBOR-KK Scoring Engine',
      action: 'ALERT_CREATED',
      entityType: 'Alert',
      entityId: alertId,
      details: `${severity} alert created for ${device.deviceId} (${device.areaName}). Escalation deadline: ${escalationDeadline.toISOString()}.`,
    });

    emitToOfficersAndLandowner(io, 'alert:new', createdAlert.toObject(), device.landownerId);

    const recipientIds = [
      device.assignedOfficers?.vaoId,
      device.assignedOfficers?.forestOfficerId,
      device.consentGiven ? device.landownerId : null,
    ].filter(Boolean);

    const recipients = recipientIds.length
      ? await User.find({ _id: { $in: recipientIds } }).lean()
      : await User.find({ role: { $in: ['VAO', 'FRO', 'DFO'] } }).lean();

    await notificationService.notifyRecipients({
      recipients,
      alert: createdAlert,
      eventTime,
    });
  }

  return {
    duplicate: false,
    eventId,
    status: 'received',
    severity,
    classification,
    matchedPermitNumber: matchedPermit?.orderNumber || matchedPermit?.acknowledgmentNumber || null,
    alertId: createdAlert?.alertId || null,
  };
}

export async function attachEvidenceToEvent({
  device,
  eventId,
  snapshotFile,
  clipFile,
  io,
}) {
  const sensorEvent = await SensorEvent.findOne({ eventId, deviceId: device.deviceId });
  if (!sensorEvent) {
    return { ok: false, status: 404, code: 'EVENT_NOT_FOUND', message: 'Sensor event not found for device.' };
  }

  // Respect privacy consent flag on private landowner devices
  if (device.landType === 'Private' && !device.consentGiven) {
    return {
      ok: false,
      status: 403,
      code: 'CONSENT_REQUIRED',
      message: 'Private device does not have active landowner camera/evidence consent.',
    };
  }

  const updateFields = { 'evidence.receivedAt': new Date() };
  let snapshotUrl = null;
  let clipUrl = null;

  if (snapshotFile) {
    const savedSnap = await storageService.saveBuffer({
      folder: 'evidence',
      originalName: `${eventId}-snapshot-${snapshotFile.originalname}`,
      buffer: snapshotFile.buffer,
    });
    updateFields['evidence.snapshotKey'] = savedSnap.storageKey;
    updateFields['evidence.snapshotMime'] = snapshotFile.mimetype;
    snapshotUrl = `/api/media/evidence/${eventId}/snapshot`;
  }

  if (clipFile) {
    const savedClip = await storageService.saveBuffer({
      folder: 'evidence',
      originalName: `${eventId}-clip-${clipFile.originalname}`,
      buffer: clipFile.buffer,
    });
    updateFields['evidence.clipKey'] = savedClip.storageKey;
    updateFields['evidence.clipMime'] = clipFile.mimetype;
    clipUrl = `/api/media/evidence/${eventId}/clip`;
  }

  await SensorEvent.updateOne({ _id: sensorEvent._id }, { $set: updateFields });

  const alertUpdate = {};
  if (snapshotUrl) alertUpdate.evidenceSnapshotUrl = snapshotUrl;
  if (clipUrl) alertUpdate.evidenceClipUrl = clipUrl;

  const updatedAlert = await Alert.findOneAndUpdate(
    { eventId },
    { $set: alertUpdate },
    { new: true }
  );

  await recordAudit({
    actorRole: 'Device',
    actorName: device.deviceId,
    action: 'EVIDENCE_ATTACHED',
    entityType: 'SensorEvent',
    entityId: eventId,
    details: `Attached ${snapshotUrl ? 'snapshot' : ''}${snapshotUrl && clipUrl ? ' + ' : ''}${clipUrl ? 'clip' : ''} to ${eventId}.`,
  });

  emitToOfficersAndLandowner(
    io,
    'alert:evidence',
    {
      eventId,
      alertId: updatedAlert?.alertId || null,
      evidenceSnapshotUrl: snapshotUrl,
      evidenceClipUrl: clipUrl,
    },
    device.landownerId
  );

  return {
    ok: true,
    eventId,
    alertId: updatedAlert?.alertId || null,
    evidenceSnapshotUrl: snapshotUrl,
    evidenceClipUrl: clipUrl,
  };
}
