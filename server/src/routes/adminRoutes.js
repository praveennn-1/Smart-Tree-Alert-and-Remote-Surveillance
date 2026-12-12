import express from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { User, ROLES } from '../models/User.js';
import { Village } from '../models/Village.js';
import { SurveyParcel } from '../models/SurveyParcel.js';
import { getActiveSettings } from '../models/Settings.js';
import { AuditLog, verifyAuditHashChain } from '../models/AuditLog.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { recordAudit } from '../services/auditService.js';
import { ok, fail, asyncHandler } from '../middleware/errorHandler.js';

const router = express.Router();

// All Admin endpoints require role === 'ADMIN'; Admin NEVER alters or approves permit files.
router.use(requireAuth, requireRole('ADMIN'));

router.get(
  '/overview',
  asyncHandler(async (_req, res) => {
    const [users, villages, parcels, settings, chainStatus, recentAudit] = await Promise.all([
      User.find({}).select('-passwordHash').sort({ role: 1, name: 1 }).lean(),
      Village.find({}).sort({ taluk: 1, name: 1 }).lean(),
      SurveyParcel.find({}).sort({ village: 1, surveyNumber: 1 }).lean(),
      getActiveSettings(),
      verifyAuditHashChain(),
      AuditLog.find({}).sort({ index: -1 }).limit(50).lean(),
    ]);
    return ok(res, { users, villages, parcels, settings, chainStatus, recentAudit });
  })
);

router.post(
  '/users',
  asyncHandler(async (req, res) => {
    const schema = z.object({
      name: z.string().min(2),
      email: z.string().email(),
      password: z.string().min(4).default('arbor123'),
      role: z.enum(ROLES),
      departmentTitle: z.string().optional().default(''),
      maskedId: z.string().optional().default('XXXX-XXXX-9999'),
      jurisdiction: z
        .object({
          division: z.string().optional(),
          taluks: z.array(z.string()).optional(),
          villages: z.array(z.string()).optional(),
          ranges: z.array(z.string()).optional(),
        })
        .optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return fail(res, 400, 'VALIDATION_ERROR', parsed.error.issues[0]?.message || 'Invalid user payload.');
    }

    const exists = await User.findOne({ email: parsed.data.email.toLowerCase().trim() });
    if (exists) {
      return fail(res, 409, 'USER_EXISTS', 'User email already registered.');
    }

    const passwordHash = await bcrypt.hash(parsed.data.password, 10);
    const created = await User.create({
      name: parsed.data.name.trim(),
      email: parsed.data.email.toLowerCase().trim(),
      passwordHash,
      role: parsed.data.role,
      departmentTitle: parsed.data.departmentTitle,
      maskedId: parsed.data.maskedId,
      jurisdiction: parsed.data.jurisdiction || {},
    });

    await recordAudit({
      actorId: req.user._id,
      actorRole: req.user.role,
      actorName: req.user.name,
      action: 'ADMIN_USER_CREATED',
      entityType: 'User',
      entityId: String(created._id),
      ipAddress: req.ip,
      details: `Admin created user ${created.email} with single role ${created.role}`,
    });

    const safe = created.toObject();
    delete safe.passwordHash;
    return ok(res, safe, 201);
  })
);

router.patch(
  '/users/:userId',
  asyncHandler(async (req, res) => {
    const schema = z.object({
      role: z.enum(ROLES).optional(),
      active: z.boolean().optional(),
      jurisdiction: z
        .object({
          division: z.string().optional(),
          taluks: z.array(z.string()).optional(),
          villages: z.array(z.string()).optional(),
          ranges: z.array(z.string()).optional(),
        })
        .optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return fail(res, 400, 'VALIDATION_ERROR', 'Invalid user update.');
    }

    const user = await User.findById(req.params.userId);
    if (!user) return fail(res, 404, 'USER_NOT_FOUND', 'User not found.');
    if (parsed.data.role) user.role = parsed.data.role;
    if (typeof parsed.data.active === 'boolean') user.active = parsed.data.active;
    if (parsed.data.jurisdiction) user.jurisdiction = parsed.data.jurisdiction;
    await user.save();

    await recordAudit({
      actorId: req.user._id,
      actorRole: req.user.role,
      actorName: req.user.name,
      action: 'ADMIN_USER_UPDATED',
      entityType: 'User',
      entityId: String(user._id),
      ipAddress: req.ip,
      details: `Admin updated role/jurisdiction for ${user.email}`,
    });

    const safe = user.toObject();
    delete safe.passwordHash;
    return ok(res, safe);
  })
);

router.patch(
  '/villages/:villageId',
  asyncHandler(async (req, res) => {
    const schema = z.object({
      hillArea: z.boolean().optional(),
      ecoSensitive: z.boolean().optional(),
      range: z.string().optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) return fail(res, 400, 'VALIDATION_ERROR', 'Invalid village patch.');

    const village = await Village.findByIdAndUpdate(
      req.params.villageId,
      { $set: parsed.data },
      { new: true }
    ).lean();
    if (!village) return fail(res, 404, 'VILLAGE_NOT_FOUND', 'Village not found.');

    await recordAudit({
      actorId: req.user._id,
      actorRole: req.user.role,
      actorName: req.user.name,
      action: 'ADMIN_VILLAGE_UPDATED',
      entityType: 'Village',
      entityId: village.name,
      ipAddress: req.ip,
      details: `Updated village ${village.name}: hillArea=${village.hillArea}, ecoSensitive=${village.ecoSensitive}`,
    });

    return ok(res, village);
  })
);

router.put(
  '/settings',
  asyncHandler(async (req, res) => {
    const schema = z.object({
      slaDaysByRoute: z
        .object({
          ROUTE_A: z.coerce.number().int().min(1).optional(),
          ROUTE_B: z.coerce.number().int().min(1).optional(),
          ROUTE_C: z.coerce.number().int().min(1).optional(),
          ROUTE_D: z.coerce.number().int().min(1).optional(),
        })
        .optional(),
      hillAreaFormName: z.string().min(2).optional(),
      defaultReplantingMultiplier: z.coerce.number().int().min(1).optional(),
      defaultSecurityDepositPerTreeInr: z.coerce.number().min(0).optional(),
      speciesCatalog: z
        .array(
          z.object({
            name: z.string().min(1),
            botanicalName: z.string().optional().default(''),
            category: z.enum(['EXEMPT', 'SCHEDULED', 'SANDALWOOD']),
            transitFormType: z.string().min(2),
            handoverRequired: z.boolean().optional().default(false),
          })
        )
        .optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return fail(res, 400, 'VALIDATION_ERROR', parsed.error.issues[0]?.message || 'Invalid settings update.');
    }

    const settings = await getActiveSettings();
    if (parsed.data.slaDaysByRoute) {
      settings.slaDaysByRoute = { ...settings.slaDaysByRoute, ...parsed.data.slaDaysByRoute };
    }
    if (parsed.data.hillAreaFormName) settings.hillAreaFormName = parsed.data.hillAreaFormName;
    if (parsed.data.defaultReplantingMultiplier !== undefined) {
      settings.defaultReplantingMultiplier = parsed.data.defaultReplantingMultiplier;
    }
    if (parsed.data.defaultSecurityDepositPerTreeInr !== undefined) {
      settings.defaultSecurityDepositPerTreeInr = parsed.data.defaultSecurityDepositPerTreeInr;
    }
    if (parsed.data.speciesCatalog) settings.speciesCatalog = parsed.data.speciesCatalog;
    await settings.save();

    await recordAudit({
      actorId: req.user._id,
      actorRole: req.user.role,
      actorName: req.user.name,
      action: 'ADMIN_SETTINGS_UPDATED',
      entityType: 'Settings',
      entityId: 'default',
      ipAddress: req.ip,
      details: `Updated SLA / Hill Area / Species master settings`,
    });

    return ok(res, settings);
  })
);

export default router;
