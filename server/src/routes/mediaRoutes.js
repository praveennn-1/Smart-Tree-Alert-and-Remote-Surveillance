import express from 'express';
import multer from 'multer';
import { SensorEvent } from '../models/SensorEvent.js';
import { Device } from '../models/Device.js';
import { ok, fail, asyncHandler } from '../middleware/errorHandler.js';
import { requireAuth } from '../middleware/auth.js';
import { storageService } from '../services/storageService.js';

const router = express.Router();

const ALLOWED_MEDIA_MIME = new Set(['image/jpeg', 'image/jpg', 'image/png', 'image/webp']);
const photoUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 8 * 1024 * 1024, files: 1 },
  fileFilter: (_req, file, cb) => {
    if (ALLOWED_MEDIA_MIME.has(file.mimetype)) return cb(null, true);
    return cb(Object.assign(new Error('Only JPG/PNG/WebP images are permitted.'), { statusCode: 400 }));
  },
});

const AUTHORIZED_CLIP_ROLES = new Set([
  'ADMIN',
  'SUB_COLLECTOR',
  'DISTRICT_COLLECTOR',
  'TAHSILDAR',
  'VAO',
  'DFO',
  'FRO',
  'FORESTER',
]);

// Camera snapshots & clips strictly viewable only by authorized officials or consenting landowner
router.get(
  '/evidence/:eventId/:kind',
  requireAuth,
  asyncHandler(async (req, res) => {
    const { eventId, kind } = req.params;
    if (!['snapshot', 'clip'].includes(kind)) {
      return fail(res, 400, 'INVALID_KIND', 'Evidence kind must be snapshot or clip.');
    }

    const event = await SensorEvent.findOne({ eventId }).lean();
    if (!event) return fail(res, 404, 'NOT_FOUND', 'Sensor event not found.');

    const device = await Device.findById(event.deviceRef).lean();
    const isOfficial = AUTHORIZED_CLIP_ROLES.has(req.user.role);
    const isPermittedLandowner =
      req.user.role === 'LANDOWNER' &&
      device &&
      String(device.landownerId) === String(req.user._id) &&
      device.consentGiven;

    if (!isOfficial && !isPermittedLandowner) {
      return fail(
        res,
        403,
        'FORBIDDEN',
        'Camera clips and sensor snapshots are restricted to authorized officials.'
      );
    }

    const storageKey = kind === 'snapshot' ? event.evidence?.snapshotKey : event.evidence?.clipKey;
    const mime = kind === 'snapshot' ? event.evidence?.snapshotMime : event.evidence?.clipMime;

    if (!storageKey || !(await storageService.exists(storageKey))) {
      return fail(res, 404, 'EVIDENCE_MISSING', `No ${kind} stored for event ${eventId}.`);
    }

    res.setHeader('X-Content-Type-Options', 'nosniff');
    if (mime) res.setHeader('Content-Type', mime);
    return res.sendFile(storageService.getSafeFullPath(storageKey));
  })
);

router.post(
  '/upload',
  requireAuth,
  photoUpload.single('file'),
  asyncHandler(async (req, res) => {
    if (!req.file) {
      return fail(res, 400, 'VALIDATION_ERROR', 'Image file is required.');
    }
    const folder = String(req.body?.folder || 'general').replace(/[^a-zA-Z0-9_-]/g, '_');
    const saved = await storageService.saveBuffer({
      folder,
      originalName: req.file.originalname,
      buffer: req.file.buffer,
    });
    return ok(res, { url: `/api/media/files/${saved.storageKey}` }, 201);
  })
);

router.get(
  '/files/:folder/:filename',
  requireAuth,
  asyncHandler(async (req, res) => {
    const key = `${req.params.folder}/${req.params.filename}`;
    if (!(await storageService.exists(key))) {
      return fail(res, 404, 'NOT_FOUND', 'File not found.');
    }
    res.setHeader('X-Content-Type-Options', 'nosniff');
    return res.sendFile(storageService.getSafeFullPath(key));
  })
);

export default router;
