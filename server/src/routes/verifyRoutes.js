import express from 'express';
import { Order } from '../models/Order.js';
import { Application } from '../models/Application.js';
import { ok, fail, asyncHandler } from '../middleware/errorHandler.js';

const router = express.Router();

/**
 * Public QR Verification Endpoint (NO authentication required).
 * PRIVACY RULE: Returns ONLY order no., status, validity window, species/count, village — ZERO personal data.
 */
router.get(
  '/:orderNumber',
  asyncHandler(async (req, res) => {
    const orderNumber = String(req.params.orderNumber || '').trim();
    const order = await Order.findOne({ orderNumber }).lean();
    if (!order) {
      return fail(res, 404, 'ORDER_NOT_FOUND', 'No official permit order matches this QR reference.');
    }

    const app = await Application.findById(order.applicationId).select('state routeType village taluk range').lean();
    const now = new Date();
    const isWindowActive =
      now >= new Date(order.validFrom) &&
      now <= new Date(order.validTo) &&
      app?.state !== 'REJECTED' &&
      app?.state !== 'CLOSED';

    const speciesSummary = [];
    const counts = new Map();
    for (const t of order.approvedTrees || []) {
      counts.set(t.species, (counts.get(t.species) || 0) + 1);
    }
    for (const [species, count] of counts.entries()) {
      speciesSummary.push({ species, count });
    }

    return ok(res, {
      verified: true,
      orderNumber: order.orderNumber,
      status: app?.state || 'APPROVED',
      windowActive: isWindowActive,
      validFrom: order.validFrom,
      validTo: order.validTo,
      village: order.village,
      taluk: app?.taluk || '',
      range: app?.range || '',
      routeType: app?.routeType || '',
      totalApprovedCount: order.totalApprovedCount,
      speciesSummary,
      replantingRequired: order.replantingCount,
      note: 'Public verification displays non-personal permit status only (KKH-42 Privacy Rule).',
    });
  })
);

export default router;
