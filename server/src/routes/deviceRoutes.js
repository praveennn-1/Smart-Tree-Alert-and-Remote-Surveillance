import express from 'express';
import multer from 'multer';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import { Device } from '../models/Device.js';
import { ok, fail, asyncHandler } from '../middleware/errorHandler.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { authenticateDeviceRequest, requireDeviceJsonAuth } from '../middleware/deviceAuth.js';
import { encryptSecretKey, hashSecretKey } from '../services/cryptoService.js';
import {
  attachEvidenceToEvent,
  ingestDeviceEvent,
  ingestDeviceHeartbeat,
} from '../services/alertPipelineService.js';
import { recordAudit } from '../services/auditService.js';
import { runDeviceHealthSweep } from '../services/schedulerService.js';
import { env } from '../config/env.js';

const router = express.Router();

const deviceRateLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 120,
  standardHeaders: true,
  legacyHeaders: false,
  handler: (_req, res) => fail(res, 429, 'RATE_LIMITED', 'Too many device requests; slow down.'),
});

const ALLOWED_IMAGE_MIME = new Set(['image/jpeg', 'image/jpg', 'image/png']);
const ALLOWED_VIDEO_MIME = new Set(['video/mp4', 'video/webm']);

const evidenceUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024, files: 2 },
  fileFilter: (_req, file, cb) => {
    if (file.fieldname === 'snapshot' && ALLOWED_IMAGE_MIME.has(file.mimetype)) {
      return cb(null, true);
    }
    if (file.fieldname === 'clip' && ALLOWED_VIDEO_MIME.has(file.mimetype)) {
      return cb(null, true);
    }
    return cb(Object.assign(new Error(`Unsupported file type for ${file.fieldname}: ${file.mimetype}`), { statusCode: 400, code: 'INVALID_FILE_TYPE' }));
  },
});

const heartbeatSchema = z.object({
  deviceId: z.string().min(1),
  battery: z.number().min(0).max(100),
  signal: z.number().min(-140).max(20),
  timestamp: z.string().datetime(),
});

const eventSchema = z.object({
  deviceId: z.string().min(1),
  eventTime: z.string().datetime(),
  sensors: z.object({
    soundDb: z.number().min(0).max(200),
    soundPattern: z.enum(['chainsaw', 'vehicle', 'axe', 'unknown', 'none']),
    vibrationLevel: z.number().min(0).max(10),
    motionDetected: z.boolean(),
  }),
  confidence: z.number().min(0).max(1),
  location: z.object({
    lat: z.number().min(-90).max(90),
    lng: z.number().min(-180).max(180),
  }),
  cameraTriggered: z.boolean(),
});

router.post(
  '/heartbeat',
  deviceRateLimiter,
  requireDeviceJsonAuth(),
  asyncHandler(async (req, res) => {
    const body = heartbeatSchema.parse(req.body);
    const result = await ingestDeviceHeartbeat({
      device: req.device,
      ...body,
      io: req.app.get('io'),
    });
    return ok(res, result);
  })
);

router.post(
  '/event',
  deviceRateLimiter,
  requireDeviceJsonAuth(),
  asyncHandler(async (req, res) => {
    const body = eventSchema.parse(req.body);
    const result = await ingestDeviceEvent({
      device: req.device,
      eventPayload: body,
      io: req.app.get('io'),
    });

    if (result.duplicate) {
      return fail(
        res,
        409,
        'DUPLICATE_EVENT',
        `Duplicate event rejected for device ${body.deviceId} (${result.eventId}).`
      );
    }

    return ok(res, result, 201);
  })
);

router.post(
  '/evidence',
  deviceRateLimiter,
  evidenceUpload.fields([
    { name: 'snapshot', maxCount: 1 },
    { name: 'clip', maxCount: 1 },
  ]),
  asyncHandler(async (req, res) => {
    const eventId = String(req.body?.eventId || '').trim();
    if (!eventId) {
      return fail(res, 400, 'VALIDATION_ERROR', 'eventId field is required.');
    }

    const deviceId = req.headers['x-device-id'];
    const timestampHeader = req.headers['x-device-timestamp'] || req.body?.timestamp;
    const signatureHeader = req.headers['x-device-signature'];
    // Multipart payloads sign deterministic `${deviceId}:${eventId}`
    const auth = await authenticateDeviceRequest({
      deviceId,
      timestampHeader,
      signatureHeader,
      payloadStr: `${String(deviceId || '').trim()}:${eventId}`,
    });

    if (!auth.ok) {
      return fail(res, auth.status, auth.code, auth.message);
    }

    const snapshotFile = req.files?.snapshot?.[0] || null;
    const clipFile = req.files?.clip?.[0] || null;
    if (!snapshotFile && !clipFile) {
      return fail(res, 400, 'VALIDATION_ERROR', 'Attach at least one snapshot (jpg/png) or clip (mp4/webm).');
    }

    const attached = await attachEvidenceToEvent({
      device: auth.device,
      eventId,
      snapshotFile,
      clipFile,
      io: req.app.get('io'),
    });

    if (!attached.ok) {
      return fail(res, attached.status, attached.code, attached.message);
    }
    return ok(res, attached, 201);
  })
);

// Official & Landowner device registry routes
router.get(
  '/registry',
  requireAuth,
  requireRole(
    'ADMIN',
    'SUB_COLLECTOR',
    'DISTRICT_COLLECTOR',
    'TAHSILDAR',
    'VAO',
    'DFO',
    'FRO',
    'FORESTER',
    'LANDOWNER'
  ),
  asyncHandler(async (req, res) => {
    const query = req.user.role === 'LANDOWNER' ? { landownerId: req.user._id } : {};
    const devices = await Device.find(query)
      .populate('landownerId', 'name role')
      .sort({ deviceId: 1 })
      .lean();
    return ok(res, devices);
  })
);

const createDeviceSchema = z.object({
  deviceId: z.string().min(2).max(24),
  name: z.string().min(2),
  areaName: z.string().min(2),
  taluk: z.string().optional(),
  landType: z.enum(['Government', 'Private']).default('Government'),
  consentGiven: z.boolean().optional(),
  secretKey: z.string().min(8),
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
  landownerId: z.string().optional(),
});

router.post(
  '/registry',
  requireAuth,
  requireRole('ADMIN'),
  asyncHandler(async (req, res) => {
    const body = createDeviceSchema.parse(req.body);
    const exists = await Device.findOne({ deviceId: body.deviceId.trim() });
    if (exists) {
      return fail(res, 409, 'DEVICE_EXISTS', `Device ${body.deviceId} already registered.`);
    }

    const consentGiven =
      body.landType === 'Government' ? body.consentGiven ?? true : Boolean(body.consentGiven);

    const created = await Device.create({
      deviceId: body.deviceId.trim(),
      name: body.name.trim(),
      areaName: body.areaName.trim(),
      taluk: body.taluk || 'Padmanabhapuram (Kalkulam)',
      landType: body.landType,
      consentGiven,
      secretKeyHash: hashSecretKey(body.secretKey),
      secretKeyEnc: encryptSecretKey(body.secretKey),
      location: { type: 'Point', coordinates: [body.lng, body.lat] },
      landownerId: body.landownerId || undefined,
    });

    await recordAudit({
      actorId: req.user._id,
      actorRole: req.user.role,
      actorName: req.user.name,
      action: 'DEVICE_REGISTERED',
      entityType: 'Device',
      entityId: created.deviceId,
      details: `Registered ${created.deviceId} at ${created.areaName} (${created.landType}, consent=${created.consentGiven}).`,
    });

    return ok(res, await Device.findById(created._id).lean(), 201);
  })
);

router.patch(
  '/:deviceId/consent',
  requireAuth,
  requireRole('ADMIN', 'LANDOWNER'),
  asyncHandler(async (req, res) => {
    const { consentGiven } = z.object({ consentGiven: z.boolean() }).parse(req.body);
    const device = await Device.findOne({ deviceId: req.params.deviceId });
    if (!device) {
      return fail(res, 404, 'NOT_FOUND', 'Device not found.');
    }
    if (req.user.role === 'LANDOWNER' && String(device.landownerId) !== String(req.user._id)) {
      return fail(res, 403, 'FORBIDDEN', 'You can only manage consent on your own registered device.');
    }

    device.consentGiven = consentGiven;
    await device.save();

    await recordAudit({
      actorId: req.user._id,
      actorRole: req.user.role,
      actorName: req.user.name,
      action: 'DEVICE_CONSENT_UPDATED',
      entityType: 'Device',
      entityId: device.deviceId,
      details: `Set device ${device.deviceId} privacy/camera consent to ${consentGiven}.`,
    });

    return ok(res, device.toObject());
  })
);

// Dev/Demo Admin helper to advance a device's silence beyond offlineMinutes and trigger health sweep
router.post(
  '/:deviceId/simulate-silence',
  requireAuth,
  requireRole('ADMIN'),
  asyncHandler(async (req, res) => {
    if (env.nodeEnv === 'production') {
      return fail(res, 403, 'FORBIDDEN', 'Simulation helper disabled in production.');
    }
    const device = await Device.findOne({ deviceId: req.params.deviceId });
    if (!device) return fail(res, 404, 'NOT_FOUND', 'Device not found.');

    device.lastSeen = new Date(Date.now() - 25 * 60_000);
    device.offlineAlertSent = false;
    await device.save();

    const offlined = await runDeviceHealthSweep({ now: new Date(), io: req.app.get('io') });
    return ok(res, {
      deviceId: device.deviceId,
      status: 'OFFLINE',
      offlinedCount: offlined.length,
    });
  })
);

export default router;
