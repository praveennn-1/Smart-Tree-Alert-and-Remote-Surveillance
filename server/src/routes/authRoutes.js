import express from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { env } from '../config/env.js';
import { User } from '../models/User.js';
import { ok, fail, asyncHandler } from '../middleware/errorHandler.js';
import { requireAuth, signAuthToken } from '../middleware/auth.js';
import { recordAudit } from '../services/auditService.js';

const router = express.Router();

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(4),
});

router.post(
  '/login',
  asyncHandler(async (req, res) => {
    const body = loginSchema.parse(req.body);
    const user = await User.findOne({ email: body.email.toLowerCase().trim() }).select(
      '+passwordHash'
    );
    if (!user) {
      return fail(res, 401, 'INVALID_CREDENTIALS', 'Invalid email or password.');
    }

    const valid = await bcrypt.compare(body.password, user.passwordHash);
    if (!valid) {
      return fail(res, 401, 'INVALID_CREDENTIALS', 'Invalid email or password.');
    }

    const token = signAuthToken(user);
    await recordAudit({
      actorId: user._id,
      actorRole: user.role,
      actorName: user.name,
      action: 'USER_LOGIN',
      entityType: 'User',
      entityId: String(user._id),
      details: `${user.role} signed in to ARBOR-KK.`,
    });

    return ok(res, {
      token,
      user: {
        id: String(user._id),
        name: user.name,
        email: user.email,
        role: user.role,
        departmentTitle: user.departmentTitle,
        maskedId: user.maskedId,
        jurisdiction: user.jurisdiction,
      },
    });
  })
);

router.get(
  '/me',
  requireAuth,
  asyncHandler(async (req, res) => {
    return ok(res, {
      id: String(req.user._id),
      name: req.user.name,
      email: req.user.email,
      role: req.user.role,
      departmentTitle: req.user.departmentTitle,
      maskedId: req.user.maskedId,
      jurisdiction: req.user.jurisdiction,
    });
  })
);

router.get(
  '/demo-accounts',
  asyncHandler(async (_req, res) => {
    if (env.nodeEnv === 'production') {
      return fail(res, 403, 'FORBIDDEN', 'Demo account listing disabled in production.');
    }
    const roleOrder = [
      'APPLICANT',
      'LANDOWNER',
      'VAO',
      'TAHSILDAR',
      'DFO_OFFICE_CLERK',
      'FRO',
      'FORESTER',
      'DFO',
      'COMMITTEE_SECRETARY',
      'COMMITTEE_MEMBER',
      'DISTRICT_COLLECTOR',
      'SUB_COLLECTOR',
    ];
    // Never show ADMIN in demo quick-login cards or put ADMIN first
    const users = await User.find(
      { role: { $ne: 'ADMIN' }, active: true },
      'name email role departmentTitle maskedId jurisdiction'
    ).lean();
    users.sort((a, b) => roleOrder.indexOf(a.role) - roleOrder.indexOf(b.role));
    return ok(
      res,
      users.map((u) => ({
        id: String(u._id),
        name: u.name,
        email: u.email,
        role: u.role,
        departmentTitle: u.departmentTitle,
        maskedId: u.maskedId,
        jurisdiction: u.jurisdiction,
      }))
    );
  })
);

export default router;
