import express from 'express';
import { AuditLog, verifyAuditHashChain } from '../models/AuditLog.js';
import { NotificationLog } from '../models/NotificationLog.js';
import { OFFICIAL_ROLES } from '../models/User.js';
import { ok, asyncHandler } from '../middleware/errorHandler.js';
import { requireAuth, requireRole } from '../middleware/auth.js';

const router = express.Router();

router.get(
  '/audit',
  requireAuth,
  requireRole('ADMIN', ...OFFICIAL_ROLES),
  asyncHandler(async (req, res) => {
    const limit = Math.min(250, Number(req.query.limit || 100));
    const logs = await AuditLog.find({}).sort({ index: -1 }).limit(limit).lean();
    return ok(res, logs);
  })
);

router.get(
  '/audit/verify',
  requireAuth,
  requireRole('ADMIN', ...OFFICIAL_ROLES),
  asyncHandler(async (_req, res) => {
    const verification = await verifyAuditHashChain();
    return ok(res, verification);
  })
);

router.get(
  '/notifications',
  requireAuth,
  asyncHandler(async (req, res) => {
    const filter = ['APPLICANT', 'LANDOWNER'].includes(req.user.role)
      ? { recipientId: req.user._id }
      : {};
    const logs = await NotificationLog.find(filter).sort({ sentAt: -1 }).limit(100).lean();
    return ok(res, logs);
  })
);

export default router;
