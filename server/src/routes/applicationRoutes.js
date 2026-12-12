import crypto from 'node:crypto';
import express from 'express';
import { z } from 'zod';
import { runInTransaction } from '../config/db.js';
import { Application } from '../models/Application.js';
import { SurveyParcel } from '../models/SurveyParcel.js';
import { Village } from '../models/Village.js';
import { User } from '../models/User.js';
import { Consent } from '../models/Consent.js';
import { NOC } from '../models/Noc.js';
import { Document } from '../models/Document.js';
import { Query } from '../models/Query.js';
import { Inspection } from '../models/Inspection.js';
import { CommitteeMeeting } from '../models/CommitteeMeeting.js';
import { Order } from '../models/Order.js';
import { FellingLog } from '../models/FellingLog.js';
import { TransitPermit } from '../models/TransitPermit.js';
import { ReplantingCheck } from '../models/ReplantingCheck.js';
import { SlaTimer } from '../models/SlaTimer.js';
import { getActiveSettings } from '../models/Settings.js';
import { requireAuth, requireRole, assertJurisdiction } from '../middleware/auth.js';
import { assertWorkflowTransition, assertRevenueTransition, TRANSITION_TABLE, REVENUE_TRANSITION_TABLE } from '../workflow/stateMachine.js';
import { computeTreeListHash, determineApplicationRouting } from '../services/permitService.js';
import { createOfficialPdfDocument, buildPermitOrderLines } from '../services/pdfService.js';
import { startSlaTimer, pauseSlaTimer, resumeSlaTimer, completeSlaTimer } from '../services/slaService.js';
import { notificationService, formatIstTimestamp } from '../services/notificationService.js';
import { recordAudit } from '../services/auditService.js';
import { ok, fail, asyncHandler } from '../middleware/errorHandler.js';

const router = express.Router();

const WAGE_VISIBLE_ROLES = new Set(['DFO', 'DISTRICT_COLLECTOR', 'SUB_COLLECTOR', 'ADMIN']);

function appErr(statusCode, code, message) {
  const err = new Error(message);
  err.statusCode = statusCode;
  err.code = code;
  return err;
}

function sha256Text(val) {
  return crypto.createHash('sha256').update(String(val || '')).digest('hex');
}

function pushTimeline(app, { stage, fromState, toState, user, action, reason = '', documentIds = [] }) {
  app.timeline.push({
    stage,
    fromState: fromState || app.state,
    toState: toState || app.state,
    actorId: user._id,
    actorRole: user.role,
    actorName: user.name,
    action,
    reason,
    documentIds,
    timestamp: new Date(),
  });
}

async function createVersionedDocument({
  applicationId,
  docType,
  stage,
  user,
  fileUrl,
  storageKey = '',
  contentForHash = '',
  correctionReason = '',
  stageLocked = false,
  session,
}) {
  const existingCount = await Document.countDocuments({ applicationId, docType }).session(session);
  const version = existingCount + 1;
  if (version > 1 && !String(correctionReason || '').trim()) {
    throw appErr(
      400,
      'CORRECTION_REASON_REQUIRED',
      `Document ${docType} already exists; providing correctionReason is mandatory for new versions.`
    );
  }
  const fileHash = sha256Text(contentForHash || `${docType}:${fileUrl}:${version}:${Date.now()}`);
  const docs = await Document.create(
    [
      {
        applicationId,
        docType,
        stage,
        issuedByRole: user.role,
        issuedByUserId: user._id,
        issuedByName: user.name,
        fileUrl,
        storageKey: storageKey || fileUrl,
        fileHash,
        version,
        correctionReason: correctionReason || '',
        stageLocked,
        timestamp: new Date(),
      },
    ],
    { session }
  );
  return docs[0];
}

// ---------- Reference Metadata Endpoints ----------
router.get(
  '/meta/villages',
  requireAuth,
  asyncHandler(async (_req, res) => {
    const [villages, parcels, settings, fros] = await Promise.all([
      Village.find({}).sort({ taluk: 1, name: 1 }).lean(),
      SurveyParcel.find({}).sort({ village: 1, surveyNumber: 1 }).lean(),
      getActiveSettings(),
      User.find({ role: 'FRO', active: true }).select('_id name role jurisdiction email').lean(),
    ]);
    return ok(res, {
      villages,
      parcels,
      fros,
      settings: {
        slaDaysByRoute: settings.slaDaysByRoute,
        slaNote: settings.slaNote,
        hillAreaFormName: settings.hillAreaFormName,
        defaultReplantingMultiplier: settings.defaultReplantingMultiplier,
        defaultSecurityDepositPerTreeInr: settings.defaultSecurityDepositPerTreeInr,
        speciesCatalog: settings.speciesCatalog,
      },
      transitionTable: TRANSITION_TABLE.map(({ routeFilter, roleGuard, ...rest }) => rest),
      revenueTransitionTable: REVENUE_TRANSITION_TABLE,
    });
  })
);

// ---------- List & Get Applications (Role & Jurisdiction Scoped) ----------
router.get(
  '/',
  requireAuth,
  asyncHandler(async (req, res) => {
    const query = {};
    const { role, jurisdiction = {}, _id } = req.user;

    if (role === 'APPLICANT') {
      query.applicantId = _id;
    } else if (role === 'LANDOWNER') {
      const parcels = await SurveyParcel.find({ 'owners.userId': _id }).lean();
      const surveyPairs = parcels.map((p) => ({ surveyNumber: p.surveyNumber, village: p.village }));
      const consents = await Consent.find({ ownerId: _id }).distinct('applicationId');
      const nocs = await NOC.find({ coOwnerId: _id }).distinct('applicationId');
      query.$or = [
        { applicantId: _id },
        { _id: { $in: [...consents, ...nocs] } },
        ...(surveyPairs.length ? [{ $or: surveyPairs }] : []),
      ];
    } else if (role === 'VAO' && jurisdiction.villages?.length) {
      query.village = { $in: jurisdiction.villages };
    } else if (role === 'TAHSILDAR' && jurisdiction.taluks?.length) {
      query.taluk = { $in: jurisdiction.taluks };
    } else if ((role === 'FRO' || role === 'FORESTER') && jurisdiction.ranges?.length) {
      query.range = { $in: jurisdiction.ranges };
    } else if (['COMMITTEE_SECRETARY', 'COMMITTEE_MEMBER'].includes(role)) {
      query.effectiveRoute = 'ROUTE_B';
    }

    if (req.query.state) query.state = String(req.query.state);
    if (req.query.routeType) query.routeType = String(req.query.routeType);

    const apps = await Application.find(query).sort({ updatedAt: -1 }).lean();
    const appIds = apps.map((a) => a._id);
    const [timers, orders] = await Promise.all([
      SlaTimer.find({ applicationId: { $in: appIds } }).lean(),
      Order.find({ applicationId: { $in: appIds } }).lean(),
    ]);
    const timerMap = new Map(timers.map((t) => [String(t.applicationId), t]));
    const orderMap = new Map(orders.map((o) => [String(o.applicationId), o]));

    const enriched = apps.map((app) => ({
      ...app,
      sla: timerMap.get(String(app._id)) || null,
      orderNumber: app.orderNumber || orderMap.get(String(app._id))?.orderNumber || null,
    }));

    return ok(res, { applications: enriched });
  })
);

router.get(
  '/:id',
  requireAuth,
  asyncHandler(async (req, res) => {
    const app = await Application.findById(req.params.id).lean();
    if (!app) return fail(res, 404, 'APPLICATION_NOT_FOUND', 'Permit application not found.');

    const [
      parcel,
      consents,
      nocs,
      documents,
      queries,
      inspection,
      committeeMeeting,
      order,
      fellingLog,
      transitPermit,
      replantingCheck,
      slaTimer,
      fros,
    ] = await Promise.all([
      SurveyParcel.findOne({ surveyNumber: app.surveyNumber, village: app.village }).lean(),
      Consent.find({ applicationId: app._id }).sort({ createdAt: -1 }).lean(),
      NOC.find({ applicationId: app._id }).sort({ createdAt: -1 }).lean(),
      Document.find({ applicationId: app._id }).sort({ timestamp: -1 }).lean(),
      Query.find({ applicationId: app._id }).sort({ raisedAt: -1 }).lean(),
      Inspection.findOne({ applicationId: app._id }).lean(),
      CommitteeMeeting.findOne({ applicationId: app._id }).lean(),
      Order.findOne({ applicationId: app._id }).lean(),
      FellingLog.findOne({ applicationId: app._id }).lean(),
      TransitPermit.findOne({ applicationId: app._id }).lean(),
      ReplantingCheck.findOne({ applicationId: app._id }).lean(),
      SlaTimer.findOne({ applicationId: app._id }).lean(),
      User.find({ role: 'FRO', range: { $exists: false } }).select('_id name jurisdiction').lean(),
    ]);

    // Strict privacy: strip wages unless role is DFO, DISTRICT_COLLECTOR, SUB_COLLECTOR, ADMIN
    let safeFellingLog = fellingLog;
    if (fellingLog && !WAGE_VISIBLE_ROLES.has(req.user.role)) {
      const { wages, ...rest } = fellingLog;
      safeFellingLog = { ...rest, wagesRestricted: true };
    }

    const matchingFros = await User.find({
      role: 'FRO',
      active: true,
      'jurisdiction.ranges': app.range,
    })
      .select('_id name jurisdiction')
      .lean();

    return ok(res, {
      application: app,
      parcel,
      consents,
      nocs,
      documents,
      queries,
      inspection,
      committeeMeeting,
      order,
      fellingLog: safeFellingLog,
      transitPermit,
      replantingCheck,
      slaTimer,
      matchingFros,
    });
  })
);

// ---------- STAGE 0: Create Draft ----------
const treeInputSchema = z.object({
  treeNo: z.string().min(1),
  species: z.string().min(1),
  count: z.coerce.number().int().min(1),
  approxGirthCm: z.coerce.number().min(10),
  photoUrl: z.string().optional().default(''),
  lat: z.coerce.number().optional(),
  lng: z.coerce.number().optional(),
});

const createDraftSchema = z.object({
  surveyNumber: z.string().min(1),
  village: z.string().min(1),
  taluk: z.string().optional(),
  applicantType: z.enum(['LANDOWNER', 'BUYER_CONTRACTOR', 'GOVT_UTILITY']).default('LANDOWNER'),
  firmDetails: z
    .object({
      firmName: z.string().optional().default(''),
      propertyMark: z.string().optional().default(''),
    })
    .optional(),
  purpose: z.enum(['domestic', 'sale', 'land_clearing', 'public_work']),
  trees: z.array(treeInputSchema).min(1),
  location: z
    .object({
      type: z.enum(['Point', 'Polygon']),
      coordinates: z.any(),
    })
    .optional(),
});

router.post(
  '/',
  requireAuth,
  requireRole('APPLICANT', 'LANDOWNER'),
  asyncHandler(async (req, res) => {
    const parsed = createDraftSchema.safeParse(req.body);
    if (!parsed.success) {
      return fail(res, 400, 'VALIDATION_ERROR', parsed.error.issues[0]?.message || 'Invalid input.');
    }

    const data = parsed.data;
    const app = await runInTransaction(async (session) => {
      const parcel = await SurveyParcel.findOne({
        surveyNumber: data.surveyNumber.trim(),
        village: data.village.trim(),
      })
        .session(session)
        .lean();

      const villageDoc = await Village.findOne({ name: data.village.trim() }).session(session).lean();
      if (!villageDoc && !parcel) {
        throw appErr(404, 'VILLAGE_NOT_FOUND', `Village "${data.village}" not found in master data.`);
      }

      const taluk = parcel?.taluk || villageDoc?.taluk || data.taluk;
      const range = parcel?.range || villageDoc?.range || 'Kulasekaram Range';
      const landCategory = parcel?.landCategory || 'PATTA';

      const routing = await determineApplicationRouting({
        villageName: data.village.trim(),
        landCategory,
        applicantType: data.applicantType,
        trees: data.trees,
        session,
      });

      const treeListHash = computeTreeListHash({
        surveyNumber: data.surveyNumber.trim(),
        village: data.village.trim(),
        trees: data.trees,
      });

      const totalTrees = data.trees.reduce((sum, t) => sum + Number(t.count), 0);
      const location = data.location ||
        parcel?.geometry || {
          type: 'Point',
          coordinates: [villageDoc?.centerGps?.lng || 77.3198, villageDoc?.centerGps?.lat || 8.318],
        };

      const created = await Application.create(
        [
          {
            routeType: routing.routeType,
            effectiveRoute: routing.effectiveRoute,
            applicantId: req.user._id,
            applicantType: data.applicantType,
            applicantName: req.user.name,
            applicantMaskedId: req.user.maskedId || 'XXXX-XXXX-0000',
            firmDetails: data.firmDetails || { firmName: '', propertyMark: '' },
            surveyParcelId: parcel?._id || null,
            surveyNumber: data.surveyNumber.trim(),
            village: data.village.trim(),
            taluk,
            range,
            landCategory,
            location,
            purpose: data.purpose,
            trees: data.trees,
            totalTrees,
            treeListHash,
            state: 'DRAFT',
            revenueState: 'NOT_STARTED',
            routeDNotice:
              routing.routeType === 'ROUTE_D'
                ? { noticeIssued: false, compensationValuationInr: 0, landownerResponse: 'PENDING' }
                : undefined,
            timeline: [
              {
                stage: 'DRAFT',
                fromState: '',
                toState: 'DRAFT',
                actorId: req.user._id,
                actorRole: req.user.role,
                actorName: req.user.name,
                action: 'CREATED_DRAFT',
                reason: `Auto-routed to ${routing.routeType} (effective ${routing.effectiveRoute})`,
                timestamp: new Date(),
              },
            ],
          },
        ],
        { session }
      );

      await recordAudit(
        {
          actorId: req.user._id,
          actorRole: req.user.role,
          actorName: req.user.name,
          action: 'APPLICATION_DRAFT_CREATED',
          entityType: 'Application',
          entityId: String(created[0]._id),
          fromState: '',
          toState: 'DRAFT',
          ipAddress: req.ip,
          details: `Created draft for ${data.surveyNumber}, ${data.village} -> ${routing.routeType}`,
        },
        session
      );

      return created[0];
    });

    return ok(res, { application: app }, 201);
  })
);

// Update Draft / Awaiting Consent trees -> MUST void any previous Consent/NOC if treeListHash changes!
router.patch(
  '/:id',
  requireAuth,
  requireRole('APPLICANT', 'LANDOWNER'),
  asyncHandler(async (req, res) => {
    const schema = z.object({
      trees: z.array(treeInputSchema).min(1),
      purpose: z.enum(['domestic', 'sale', 'land_clearing', 'public_work']).optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return fail(res, 400, 'VALIDATION_ERROR', parsed.error.issues[0]?.message || 'Invalid update payload.');
    }

    const result = await runInTransaction(async (session) => {
      const app = await Application.findById(req.params.id).session(session);
      if (!app) throw appErr(404, 'APPLICATION_NOT_FOUND', 'Application not found.');
      if (!['DRAFT', 'AWAITING_CONSENT'].includes(app.state)) {
        throw appErr(400, 'CANNOT_EDIT_AFTER_SUBMIT', `Cannot edit trees in state ${app.state}.`);
      }

      const newHash = computeTreeListHash({
        surveyNumber: app.surveyNumber,
        village: app.village,
        trees: parsed.data.trees,
      });

      const hashChanged = newHash !== app.treeListHash;
      let voidedCount = 0;

      if (hashChanged) {
        const consentRes = await Consent.updateMany(
          { applicationId: app._id, decision: { $in: ['PENDING', 'ACCEPTED'] } },
          { $set: { decision: 'VOIDED', remarks: 'Tree list changed; fresh landowner consent required.' } },
          { session }
        );
        const nocRes = await NOC.updateMany(
          { applicationId: app._id, status: { $in: ['PENDING', 'SIGNED'] } },
          { $set: { status: 'VOIDED', remarks: 'Tree list changed; fresh co-owner NOC required.' } },
          { session }
        );
        voidedCount = (consentRes.modifiedCount || 0) + (nocRes.modifiedCount || 0);
      }

      const routing = await determineApplicationRouting({
        villageName: app.village,
        landCategory: app.landCategory,
        applicantType: app.applicantType,
        trees: parsed.data.trees,
        session,
      });

      app.trees = parsed.data.trees;
      app.totalTrees = parsed.data.trees.reduce((sum, t) => sum + Number(t.count), 0);
      app.treeListHash = newHash;
      app.routeType = routing.routeType;
      app.effectiveRoute = routing.effectiveRoute;
      if (parsed.data.purpose) app.purpose = parsed.data.purpose;

      if (hashChanged && voidedCount > 0) {
        pushTimeline(app, {
          stage: app.state,
          fromState: app.state,
          toState: app.state,
          user: req.user,
          action: 'TREE_LIST_MODIFIED_CONSENTS_VOIDED',
          reason: `Tree list modified; ${voidedCount} prior consent/NOC record(s) voided.`,
        });
      }

      await app.save({ session });

      await recordAudit(
        {
          actorId: req.user._id,
          actorRole: req.user.role,
          actorName: req.user.name,
          action: 'TREE_LIST_UPDATED',
          entityType: 'Application',
          entityId: String(app._id),
          fromState: app.state,
          toState: app.state,
          reason: hashChanged ? 'Tree list hash changed; consents voided' : 'No tree hash change',
          ipAddress: req.ip,
          details: `Updated tree list for ${app.surveyNumber} (${app.totalTrees} trees, voided=${voidedCount})`,
        },
        session
      );

      return { app, hashChanged, voidedCount };
    });

    return ok(res, result);
  })
);

// Request Landowner Consent & Co-Owner NOCs (DRAFT -> AWAITING_CONSENT)
router.post(
  '/:id/request-consent',
  requireAuth,
  asyncHandler(async (req, res) => {
    const schema = z.object({
      validityPeriodDays: z.coerce.number().int().min(1).max(365).default(90),
      damageResponsibilityAccepted: z.boolean().refine((v) => v === true, 'Damage responsibility clause required'),
      paymentTerms: z.string().optional().default('Standard agreed stumpage terms'),
    });
    const parsed = schema.safeParse(req.body || {});
    if (!parsed.success) {
      return fail(res, 400, 'VALIDATION_ERROR', parsed.error.issues[0]?.message || 'Consent request parameters invalid.');
    }

    const result = await runInTransaction(async (session) => {
      const app = await Application.findById(req.params.id).session(session);
      if (!app) throw appErr(404, 'APPLICATION_NOT_FOUND', 'Application not found.');

      assertWorkflowTransition({ app, toState: 'AWAITING_CONSENT', actorRole: req.user.role });

      const parcel = await SurveyParcel.findOne({
        surveyNumber: app.surveyNumber,
        village: app.village,
      })
        .session(session)
        .lean();

      const owners = parcel?.owners || [];
      let primaryOwner = owners.find((o) => o.ownerType === 'PRIMARY') || owners[0];
      if (!primaryOwner) {
        const fallbackOwner = await User.findOne({ role: 'LANDOWNER' }).session(session).lean();
        if (!fallbackOwner) throw appErr(400, 'NO_LANDOWNER_FOUND', 'No landowner found for parcel.');
        primaryOwner = { userId: fallbackOwner._id, name: fallbackOwner.name, ownerType: 'PRIMARY' };
      }

      const coOwners = owners.filter((o) => o.ownerType === 'CO_OWNER');

      const [consent] = await Consent.create(
        [
          {
            applicationId: app._id,
            ownerId: primaryOwner.userId,
            ownerName: primaryOwner.name,
            surveyNumber: app.surveyNumber,
            exactTrees: app.trees.map((t) => ({
              species: t.species,
              count: t.count,
              approxGirthCm: t.approxGirthCm,
            })),
            treeListHash: app.treeListHash,
            validityPeriodDays: parsed.data.validityPeriodDays,
            damageResponsibilityAccepted: parsed.data.damageResponsibilityAccepted,
            paymentTerms: parsed.data.paymentTerms,
            decision: 'PENDING',
          },
        ],
        { session }
      );

      const nocs = [];
      for (const co of coOwners) {
        const [noc] = await NOC.create(
          [
            {
              applicationId: app._id,
              coOwnerId: co.userId,
              coOwnerName: co.name,
              surveyNumber: app.surveyNumber,
              treeListHash: app.treeListHash,
              status: 'PENDING',
            },
          ],
          { session }
        );
        nocs.push(noc);
      }

      const prevState = app.state;
      app.state = 'AWAITING_CONSENT';
      pushTimeline(app, {
        stage: 'STAGE_0_CONSENT',
        fromState: prevState,
        toState: 'AWAITING_CONSENT',
        user: req.user,
        action: 'CONSENT_REQUESTED',
        reason: `Requested consent from ${primaryOwner.name}${coOwners.length ? ` and ${coOwners.length} co-owner(s)` : ''}.`,
      });
      await app.save({ session });

      await recordAudit(
        {
          actorId: req.user._id,
          actorRole: req.user.role,
          actorName: req.user.name,
          action: 'CONSENT_AND_NOC_REQUESTED',
          entityType: 'Application',
          entityId: String(app._id),
          fromState: prevState,
          toState: 'AWAITING_CONSENT',
          ipAddress: req.ip,
          details: `Dispatched frozen consent (hash=${app.treeListHash.slice(0, 10)}...)`,
        },
        session
      );

      const ownerUsers = await User.find({ _id: { $in: [primaryOwner.userId, ...coOwners.map((c) => c.userId)] } })
        .session(session)
        .lean();
      await notificationService.notifyWorkflow({
        recipients: ownerUsers,
        application: app,
        summary: `Landowner Consent / Co-Owner NOC requested for Survey ${app.surveyNumber} (${app.totalTrees} trees).`,
      });

      return { application: app, consent, nocs };
    });

    return ok(res, result);
  })
);

// Landowner Accept/Reject Consent OR Re-issue after Tree Edit
router.post(
  '/:id/consent',
  requireAuth,
  requireRole('LANDOWNER'),
  asyncHandler(async (req, res) => {
    const schema = z.object({
      decision: z.enum(['ACCEPTED', 'REJECTED']),
      validityPeriodDays: z.coerce.number().int().min(1).max(365).optional(),
      damageResponsibilityAccepted: z.boolean().optional(),
      paymentTerms: z.string().optional(),
      remarks: z.string().optional().default(''),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return fail(res, 400, 'VALIDATION_ERROR', parsed.error.issues[0]?.message || 'Invalid consent payload.');
    }

    const result = await runInTransaction(async (session) => {
      const app = await Application.findById(req.params.id).session(session);
      if (!app) throw appErr(404, 'APPLICATION_NOT_FOUND', 'Application not found.');
      if (app.state !== 'AWAITING_CONSENT') {
        throw appErr(400, 'INVALID_STAGE', `Consent decisions require AWAITING_CONSENT (currently ${app.state}).`);
      }

      let consent = await Consent.findOne({
        applicationId: app._id,
        ownerId: req.user._id,
        treeListHash: app.treeListHash,
        decision: { $ne: 'VOIDED' },
      }).session(session);

      // If tree list changed previously, allow primary landowner to record fresh consent matching current treeListHash
      if (!consent) {
        const parcel = await SurveyParcel.findOne({
          surveyNumber: app.surveyNumber,
          village: app.village,
        })
          .session(session)
          .lean();
        const isOwner = (parcel?.owners || []).some((o) => String(o.userId) === String(req.user._id));
        if (!isOwner) {
          throw appErr(403, 'NOT_PARCEL_OWNER', 'You are not a recorded owner of this survey parcel.');
        }

        consent = new Consent({
          applicationId: app._id,
          ownerId: req.user._id,
          ownerName: req.user.name,
          surveyNumber: app.surveyNumber,
          exactTrees: app.trees.map((t) => ({
            species: t.species,
            count: t.count,
            approxGirthCm: t.approxGirthCm,
          })),
          treeListHash: app.treeListHash,
          validityPeriodDays: parsed.data.validityPeriodDays || 90,
          damageResponsibilityAccepted: parsed.data.damageResponsibilityAccepted ?? true,
          paymentTerms: parsed.data.paymentTerms || 'Agreed terms',
        });
      }

      consent.decision = parsed.data.decision;
      consent.remarks = parsed.data.remarks || '';
      consent.decidedAt = new Date();
      await consent.save({ session });

      pushTimeline(app, {
        stage: 'STAGE_0_CONSENT',
        fromState: app.state,
        toState: app.state,
        user: req.user,
        action: `LANDOWNER_CONSENT_${parsed.data.decision}`,
        reason: parsed.data.remarks || `Consent tied to hash ${app.treeListHash.slice(0, 10)}`,
      });
      await app.save({ session });

      await recordAudit(
        {
          actorId: req.user._id,
          actorRole: req.user.role,
          actorName: req.user.name,
          action: `LANDOWNER_CONSENT_${parsed.data.decision}`,
          entityType: 'Consent',
          entityId: String(consent._id),
          reason: parsed.data.remarks,
          ipAddress: req.ip,
          details: `Landowner ${req.user.name} set consent=${parsed.data.decision} for ${app.surveyNumber}`,
        },
        session
      );

      return { consent, application: app };
    });

    return ok(res, result);
  })
);

// Co-Owner Sign / Upload NOC
router.post(
  '/:id/noc',
  requireAuth,
  requireRole('LANDOWNER'),
  asyncHandler(async (req, res) => {
    const schema = z.object({
      status: z.enum(['SIGNED', 'REJECTED']).default('SIGNED'),
      remarks: z.string().optional().default(''),
      documentUrl: z.string().optional().default('/uploads/sample-coowner-noc.pdf'),
    });
    const parsed = schema.safeParse(req.body || {});
    if (!parsed.success) {
      return fail(res, 400, 'VALIDATION_ERROR', parsed.error.issues[0]?.message || 'Invalid NOC payload.');
    }

    const result = await runInTransaction(async (session) => {
      const app = await Application.findById(req.params.id).session(session);
      if (!app) throw appErr(404, 'APPLICATION_NOT_FOUND', 'Application not found.');
      if (app.state !== 'AWAITING_CONSENT') {
        throw appErr(400, 'INVALID_STAGE', `NOC signing requires AWAITING_CONSENT (currently ${app.state}).`);
      }

      let noc = await NOC.findOne({
        applicationId: app._id,
        coOwnerId: req.user._id,
        treeListHash: app.treeListHash,
        status: { $ne: 'VOIDED' },
      }).session(session);

      if (!noc) {
        const parcel = await SurveyParcel.findOne({ surveyNumber: app.surveyNumber, village: app.village })
          .session(session)
          .lean();
        const isCoOwner = (parcel?.owners || []).some(
          (o) => String(o.userId) === String(req.user._id) && o.ownerType === 'CO_OWNER'
        );
        if (!isCoOwner) {
          throw appErr(403, 'NOT_CO_OWNER', 'User is not listed as a co-owner on this parcel.');
        }
        noc = new NOC({
          applicationId: app._id,
          coOwnerId: req.user._id,
          coOwnerName: req.user.name,
          surveyNumber: app.surveyNumber,
          treeListHash: app.treeListHash,
        });
      }

      noc.status = parsed.data.status;
      noc.remarks = parsed.data.remarks;
      noc.documentUrl = parsed.data.documentUrl;
      noc.documentHash = sha256Text(`${app._id}:${req.user._id}:${app.treeListHash}:${parsed.data.status}`);
      noc.signedAt = new Date();
      await noc.save({ session });

      pushTimeline(app, {
        stage: 'STAGE_0_NOC',
        fromState: app.state,
        toState: app.state,
        user: req.user,
        action: `CO_OWNER_NOC_${parsed.data.status}`,
        reason: parsed.data.remarks || 'Co-owner signed NOC',
      });
      await app.save({ session });

      await recordAudit(
        {
          actorId: req.user._id,
          actorRole: req.user.role,
          actorName: req.user.name,
          action: `CO_OWNER_NOC_${parsed.data.status}`,
          entityType: 'NOC',
          entityId: String(noc._id),
          reason: parsed.data.remarks,
          ipAddress: req.ip,
          details: `Co-owner ${req.user.name} NOC=${parsed.data.status} on ${app.surveyNumber}`,
        },
        session
      );

      return { noc, application: app };
    });

    return ok(res, result);
  })
);

// Submit Application Gate -> Acknowledgment PDF -> Parallel REVENUE (VAO_PENDING) + FOREST_SCRUTINY -> SLA Start
router.post(
  '/:id/submit',
  requireAuth,
  asyncHandler(async (req, res) => {
    const result = await runInTransaction(async (session) => {
      const app = await Application.findById(req.params.id).session(session);
      if (!app) throw appErr(404, 'APPLICATION_NOT_FOUND', 'Application not found.');

      assertWorkflowTransition({ app, toState: 'SUBMITTED', actorRole: req.user.role });

      // Check Landowner consent matching CURRENT treeListHash
      const validConsent = await Consent.findOne({
        applicationId: app._id,
        treeListHash: app.treeListHash,
        decision: 'ACCEPTED',
      }).session(session);

      if (!validConsent) {
        throw appErr(
          400,
          'CONSENT_REQUIRED',
          'Cannot submit: Landowner consent matching current tree list hash is missing, pending, or voided.'
        );
      }

      // Check every Co-Owner recorded on the SurveyParcel has SIGNED an NOC matching CURRENT treeListHash
      const parcel = await SurveyParcel.findOne({
        surveyNumber: app.surveyNumber,
        village: app.village,
      })
        .session(session)
        .lean();

      const coOwners = (parcel?.owners || []).filter((o) => o.ownerType === 'CO_OWNER');
      if (coOwners.length > 0) {
        const signedNocs = await NOC.find({
          applicationId: app._id,
          treeListHash: app.treeListHash,
          status: 'SIGNED',
        }).session(session);
        const signedIds = new Set(signedNocs.map((n) => String(n.coOwnerId)));
        const missing = coOwners.filter((co) => !signedIds.has(String(co.userId)));
        if (missing.length > 0) {
          throw appErr(
            400,
            'CO_OWNER_NOC_REQUIRED',
            `Cannot submit: missing signed NOC from co-owner(s): ${missing.map((m) => m.name).join(', ')}.`
          );
        }
      }

      const year = new Date().getUTCFullYear();
      const rand = crypto.randomInt(1000, 9999);
      const ackNo = `KKH42-${year}-${rand}`;
      app.acknowledgmentNumber = ackNo;
      app.submittedAt = new Date();
      app.state = 'SUBMITTED';

      const ackDoc = await createOfficialPdfDocument({
        applicationId: app._id,
        docType: 'ACK_RECEIPT_PDF',
        stage: 'SUBMITTED',
        issuedByRole: req.user.role,
        issuedByUserId: req.user._id,
        issuedByName: req.user.name,
        filenamePrefix: `ack-${ackNo}`,
        title: 'APPLICATION ACKNOWLEDGMENT RECEIPT',
        subtitle: `Acknowledgment No: ${ackNo}`,
        lines: [
          { label: 'Acknowledgment No.', value: ackNo },
          { label: 'Route Assigned', value: `${app.routeType} -> ${app.effectiveRoute}` },
          { label: 'Applicant', value: `${app.applicantName} (${app.applicantMaskedId})` },
          { label: 'Survey / Village', value: `${app.surveyNumber}, ${app.village}, ${app.taluk}` },
          { label: 'Forest Range', value: app.range },
          { label: 'Total Trees', value: `${app.totalTrees} (${app.trees.map((t) => `${t.species} x${t.count}`).join(', ')})` },
          { label: 'Tree List Hash', value: app.treeListHash },
          { label: 'Submitted At (IST)', value: formatIstTimestamp(app.submittedAt) },
        ],
        session,
      });

      pushTimeline(app, {
        stage: 'SUBMITTED',
        fromState: 'AWAITING_CONSENT',
        toState: 'SUBMITTED',
        user: req.user,
        action: 'APPLICATION_SUBMITTED',
        reason: `Acknowledgment ${ackNo} issued; parallel Revenue & Forest scrutiny initiated.`,
        documentIds: [ackDoc._id],
      });

      // Immediately advance SUBMITTED -> FOREST_SCRUTINY and start Revenue channel (VAO_PENDING)
      assertWorkflowTransition({ app, toState: 'FOREST_SCRUTINY', actorRole: 'SYSTEM' });
      app.state = 'FOREST_SCRUTINY';
      app.revenueState = 'VAO_PENDING';
      if (app.routeType === 'ROUTE_D') {
        app.routeDNotice = {
          noticeIssued: true,
          noticeIssuedAt: new Date(),
          compensationValuationInr: app.totalTrees * 4500,
          landownerResponse: 'PENDING',
          responseNotes: '',
        };
      }

      pushTimeline(app, {
        stage: 'PARALLEL_CHANNELS_OPENED',
        fromState: 'SUBMITTED',
        toState: 'FOREST_SCRUTINY',
        user: { _id: req.user._id, role: 'SYSTEM', name: 'ARBOR-KK Router' },
        action: 'OPENED_REVENUE_AND_FOREST',
        reason: 'Revenue channel -> VAO_PENDING | Forest channel -> FOREST_SCRUTINY',
      });

      await app.save({ session });
      const slaTimer = await startSlaTimer({ app, session });

      await recordAudit(
        {
          actorId: req.user._id,
          actorRole: req.user.role,
          actorName: req.user.name,
          action: 'APPLICATION_SUBMITTED',
          entityType: 'Application',
          entityId: ackNo,
          fromState: 'AWAITING_CONSENT',
          toState: 'FOREST_SCRUTINY',
          ipAddress: req.ip,
          details: `Submitted ${ackNo}; opened Revenue(VAO_PENDING) & Forest(FOREST_SCRUTINY); started SLA (${slaTimer.totalSlaDays}d)`,
        },
        session
      );

      const officials = await User.find({
        role: { $in: ['VAO', 'DFO_OFFICE_CLERK'] },
        active: true,
      })
        .session(session)
        .lean();
      await notificationService.notifyWorkflow({
        recipients: officials,
        application: app,
        summary: `New application ${ackNo} (${app.routeType}) submitted for ${app.village} Survey ${app.surveyNumber}.`,
      });

      return { application: app, acknowledgmentDoc: ackDoc, slaTimer };
    });

    return ok(res, result);
  })
);

// ---------- ROUTE_D Utility Compensation / Landowner Objection ----------
router.post(
  '/:id/route-d/notice-response',
  requireAuth,
  requireRole('LANDOWNER', 'TAHSILDAR', 'APPLICANT'),
  asyncHandler(async (req, res) => {
    const schema = z.object({
      compensationValuationInr: z.coerce.number().min(0).optional(),
      landownerResponse: z.enum(['CONSENTED', 'OBJECTION_RECORDED']),
      responseNotes: z.string().optional().default(''),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return fail(res, 400, 'VALIDATION_ERROR', parsed.error.issues[0]?.message || 'Invalid Route D response.');
    }

    const result = await runInTransaction(async (session) => {
      const app = await Application.findById(req.params.id).session(session);
      if (!app) throw appErr(404, 'APPLICATION_NOT_FOUND', 'Application not found.');
      if (app.routeType !== 'ROUTE_D') {
        throw appErr(400, 'NOT_ROUTE_D', 'Endpoint is only applicable to ROUTE_D utility applications.');
      }

      app.routeDNotice = {
        noticeIssued: true,
        noticeIssuedAt: app.routeDNotice?.noticeIssuedAt || new Date(),
        compensationValuationInr:
          parsed.data.compensationValuationInr ?? app.routeDNotice?.compensationValuationInr ?? app.totalTrees * 4500,
        landownerResponse: parsed.data.landownerResponse,
        responseNotes: parsed.data.responseNotes,
      };
      pushTimeline(app, {
        stage: 'ROUTE_D_COMPENSATION',
        fromState: app.state,
        toState: app.state,
        user: req.user,
        action: `ROUTE_D_${parsed.data.landownerResponse}`,
        reason: `Valuation INR ${app.routeDNotice.compensationValuationInr} | ${parsed.data.responseNotes}`,
      });
      await app.save({ session });

      await recordAudit(
        {
          actorId: req.user._id,
          actorRole: req.user.role,
          actorName: req.user.name,
          action: 'ROUTE_D_NOTICE_UPDATED',
          entityType: 'Application',
          entityId: app.acknowledgmentNumber || String(app._id),
          reason: parsed.data.responseNotes,
          ipAddress: req.ip,
          details: `Route D landownerResponse=${parsed.data.landownerResponse}, valuation=INR ${app.routeDNotice.compensationValuationInr}`,
        },
        session
      );

      return { application: app };
    });

    return ok(res, result);
  })
);

// ---------- STAGE 1: REVENUE CHANNEL (Parallel) ----------
router.post(
  '/:id/revenue/vao',
  requireAuth,
  asyncHandler(async (req, res) => {
    const schema = z.object({
      action: z.enum(['VERIFY', 'DISCREPANCY']),
      remarks: z.string().min(3, 'Remarks / boundary notes required'),
      chittaAdangalUrl: z.string().optional().default('/uploads/chitta-adangal-sample.pdf'),
      ownershipCertificateMode: z
        .enum(['UPLOADED_BY_VAO', 'TO_BE_ISSUED_BY_TAHSILDAR'])
        .optional()
        .default('UPLOADED_BY_VAO'),
      correctionReason: z.string().optional().default(''),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return fail(res, 400, 'VALIDATION_ERROR', parsed.error.issues[0]?.message || 'Invalid VAO submission.');
    }

    const result = await runInTransaction(async (session) => {
      const app = await Application.findById(req.params.id).session(session);
      if (!app) throw appErr(404, 'APPLICATION_NOT_FOUND', 'Application not found.');

      const targetRevState = parsed.data.action === 'VERIFY' ? 'TAHSILDAR_PENDING' : 'REVENUE_RETURNED';
      assertRevenueTransition({
        currentRevenueState: app.revenueState,
        toState: targetRevState,
        actorRole: req.user.role,
      });
      assertJurisdiction(req.user, app);

      const createdDocs = [];
      if (parsed.data.action === 'VERIFY') {
        const chittaDoc = await createVersionedDocument({
          applicationId: app._id,
          docType: 'CHITTA_ADANGAL',
          stage: 'REVENUE_VAO',
          user: req.user,
          fileUrl: parsed.data.chittaAdangalUrl,
          contentForHash: `${app._id}:CHITTA:${parsed.data.remarks}:${parsed.data.ownershipCertificateMode}`,
          correctionReason: parsed.data.correctionReason,
          session,
        });
        createdDocs.push(chittaDoc);
      }

      const prevRev = app.revenueState;
      app.revenueState = targetRevState;
      app.revenueRemarks = `[VAO] ${parsed.data.remarks}`;

      pushTimeline(app, {
        stage: 'STAGE_1_REVENUE_VAO',
        fromState: prevRev,
        toState: targetRevState,
        user: req.user,
        action: `VAO_${parsed.data.action}`,
        reason: parsed.data.remarks,
        documentIds: createdDocs.map((d) => d._id),
      });
      await app.save({ session });

      await recordAudit(
        {
          actorId: req.user._id,
          actorRole: req.user.role,
          actorName: req.user.name,
          action: `REVENUE_VAO_${parsed.data.action}`,
          entityType: 'Application',
          entityId: app.acknowledgmentNumber || String(app._id),
          fromState: prevRev,
          toState: targetRevState,
          reason: parsed.data.remarks,
          ipAddress: req.ip,
          details: `VAO ${parsed.data.action} for ${app.village} Survey ${app.surveyNumber}`,
        },
        session
      );

      return { application: app, documents: createdDocs };
    });

    return ok(res, result);
  })
);

router.post(
  '/:id/revenue/tahsildar',
  requireAuth,
  asyncHandler(async (req, res) => {
    const schema = z.object({
      action: z.enum(['APPROVE', 'RETURN', 'REJECT']),
      remarks: z.string().min(3, 'Written remarks/reason required'),
      fmbBoundaryUrl: z.string().optional().default('/uploads/fmb-demarcation-sample.pdf'),
      committeeRevenueReportUrl: z.string().optional().default('/uploads/committee-revenue-report.pdf'),
      correctionReason: z.string().optional().default(''),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return fail(res, 400, 'VALIDATION_ERROR', parsed.error.issues[0]?.message || 'Invalid Tahsildar action.');
    }

    const mapTarget = {
      APPROVE: 'REVENUE_VERIFIED',
      RETURN: 'REVENUE_RETURNED',
      REJECT: 'REVENUE_REJECTED',
    };

    const result = await runInTransaction(async (session) => {
      const app = await Application.findById(req.params.id).session(session);
      if (!app) throw appErr(404, 'APPLICATION_NOT_FOUND', 'Application not found.');

      const targetRevState = mapTarget[parsed.data.action];
      assertRevenueTransition({
        currentRevenueState: app.revenueState,
        toState: targetRevState,
        actorRole: req.user.role,
      });
      assertJurisdiction(req.user, app);

      const createdDocs = [];
      if (parsed.data.action === 'APPROVE') {
        const fmbDoc = await createVersionedDocument({
          applicationId: app._id,
          docType: 'FMB_BOUNDARY',
          stage: 'REVENUE_TAHSILDAR',
          user: req.user,
          fileUrl: parsed.data.fmbBoundaryUrl,
          contentForHash: `${app._id}:FMB:${parsed.data.remarks}`,
          correctionReason: parsed.data.correctionReason,
          stageLocked: true,
          session,
        });
        createdDocs.push(fmbDoc);

        if (app.effectiveRoute === 'ROUTE_B') {
          const revCommitteeDoc = await createVersionedDocument({
            applicationId: app._id,
            docType: 'TAHSILDAR_COMMITTEE_REPORT',
            stage: 'REVENUE_TAHSILDAR',
            user: req.user,
            fileUrl: parsed.data.committeeRevenueReportUrl,
            contentForHash: `${app._id}:REV_COMMITTEE:${parsed.data.remarks}`,
            correctionReason: parsed.data.correctionReason,
            stageLocked: true,
            session,
          });
          createdDocs.push(revCommitteeDoc);
        }

        // Lock all prior Revenue docs read-only
        await Document.updateMany(
          { applicationId: app._id, stage: { $in: ['REVENUE_VAO', 'REVENUE_TAHSILDAR'] } },
          { $set: { stageLocked: true } },
          { session }
        );
        app.revenueVerified = true;
      }

      const prevRev = app.revenueState;
      app.revenueState = targetRevState;
      app.revenueRemarks = `[Tahsildar] ${parsed.data.remarks}`;

      pushTimeline(app, {
        stage: 'STAGE_1_REVENUE_TAHSILDAR',
        fromState: prevRev,
        toState: targetRevState,
        user: req.user,
        action: `TAHSILDAR_${parsed.data.action}`,
        reason: parsed.data.remarks,
        documentIds: createdDocs.map((d) => d._id),
      });
      await app.save({ session });

      await recordAudit(
        {
          actorId: req.user._id,
          actorRole: req.user.role,
          actorName: req.user.name,
          action: `REVENUE_TAHSILDAR_${parsed.data.action}`,
          entityType: 'Application',
          entityId: app.acknowledgmentNumber || String(app._id),
          fromState: prevRev,
          toState: targetRevState,
          reason: parsed.data.remarks,
          ipAddress: req.ip,
          details: `Tahsildar ${parsed.data.action} -> revenueVerified=${app.revenueVerified}`,
        },
        session
      );

      return { application: app, documents: createdDocs };
    });

    return ok(res, result);
  })
);

// ---------- STAGE 2: FOREST SCRUTINY & QUERIES (Parallel) ----------
router.post(
  '/:id/queries',
  requireAuth,
  asyncHandler(async (req, res) => {
    const schema = z.object({ question: z.string().min(5, 'Query question is required') });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return fail(res, 400, 'VALIDATION_ERROR', parsed.error.issues[0]?.message || 'Invalid query.');
    }

    const result = await runInTransaction(async (session) => {
      const app = await Application.findById(req.params.id).session(session);
      if (!app) throw appErr(404, 'APPLICATION_NOT_FOUND', 'Application not found.');

      assertWorkflowTransition({ app, toState: 'QUERY_RAISED', actorRole: req.user.role });

      const [query] = await Query.create(
        [
          {
            applicationId: app._id,
            raisedByUserId: req.user._id,
            raisedByRole: req.user.role,
            raisedByName: req.user.name,
            question: parsed.data.question,
            status: 'OPEN',
          },
        ],
        { session }
      );

      const prevState = app.state;
      app.state = 'QUERY_RAISED';
      pushTimeline(app, {
        stage: 'STAGE_2_QUERY',
        fromState: prevState,
        toState: 'QUERY_RAISED',
        user: req.user,
        action: 'QUERY_RAISED_SLA_PAUSED',
        reason: parsed.data.question,
      });
      await app.save({ session });

      const slaTimer = await pauseSlaTimer({ appId: app._id, session });

      await recordAudit(
        {
          actorId: req.user._id,
          actorRole: req.user.role,
          actorName: req.user.name,
          action: 'PORTAL_QUERY_RAISED',
          entityType: 'Application',
          entityId: app.acknowledgmentNumber || String(app._id),
          fromState: prevState,
          toState: 'QUERY_RAISED',
          reason: parsed.data.question,
          ipAddress: req.ip,
          details: `DFO Office Clerk raised query; SLA paused`,
        },
        session
      );

      const applicant = await User.findById(app.applicantId).session(session).lean();
      if (applicant) {
        await notificationService.notifyWorkflow({
          recipients: [applicant],
          application: app,
          summary: `Portal query raised on ${app.acknowledgmentNumber}: ${parsed.data.question}`,
        });
      }

      return { application: app, query, slaTimer };
    });

    return ok(res, result);
  })
);

router.post(
  '/:id/queries/:queryId/reply',
  requireAuth,
  asyncHandler(async (req, res) => {
    const schema = z.object({ replyText: z.string().min(3, 'Query reply text required') });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return fail(res, 400, 'VALIDATION_ERROR', parsed.error.issues[0]?.message || 'Invalid reply.');
    }

    const result = await runInTransaction(async (session) => {
      const app = await Application.findById(req.params.id).session(session);
      if (!app) throw appErr(404, 'APPLICATION_NOT_FOUND', 'Application not found.');

      assertWorkflowTransition({ app, toState: 'FOREST_SCRUTINY', actorRole: req.user.role });

      const query = await Query.findOne({ _id: req.params.queryId, applicationId: app._id }).session(session);
      if (!query) throw appErr(404, 'QUERY_NOT_FOUND', 'Query record not found.');

      query.status = 'ANSWERED';
      query.replyText = parsed.data.replyText;
      query.answeredAt = new Date();
      await query.save({ session });

      const prevState = app.state;
      app.state = 'FOREST_SCRUTINY';
      pushTimeline(app, {
        stage: 'STAGE_2_QUERY_REPLIED',
        fromState: prevState,
        toState: 'FOREST_SCRUTINY',
        user: req.user,
        action: 'QUERY_ANSWERED_SLA_RESUMED',
        reason: parsed.data.replyText,
      });
      await app.save({ session });

      const slaTimer = await resumeSlaTimer({ appId: app._id, session });

      await recordAudit(
        {
          actorId: req.user._id,
          actorRole: req.user.role,
          actorName: req.user.name,
          action: 'PORTAL_QUERY_ANSWERED',
          entityType: 'Application',
          entityId: app.acknowledgmentNumber || String(app._id),
          fromState: prevState,
          toState: 'FOREST_SCRUTINY',
          reason: parsed.data.replyText,
          ipAddress: req.ip,
          details: `Applicant answered query ${req.params.queryId}; SLA resumed`,
        },
        session
      );

      return { application: app, query, slaTimer };
    });

    return ok(res, result);
  })
);

// DFO assigns file to Range FRO
router.post(
  '/:id/assign-fro',
  requireAuth,
  asyncHandler(async (req, res) => {
    const schema = z.object({ assignedFroId: z.string().min(1) });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return fail(res, 400, 'VALIDATION_ERROR', 'assignedFroId is required.');
    }

    const result = await runInTransaction(async (session) => {
      const app = await Application.findById(req.params.id).session(session);
      if (!app) throw appErr(404, 'APPLICATION_NOT_FOUND', 'Application not found.');

      assertWorkflowTransition({ app, toState: 'ASSIGNED_TO_FRO', actorRole: req.user.role });

      const fro = await User.findById(parsed.data.assignedFroId).session(session).lean();
      if (!fro || fro.role !== 'FRO') {
        throw appErr(400, 'INVALID_FRO', 'Selected user does not hold role FRO.');
      }

      const froRanges = fro.jurisdiction?.ranges || [];
      if (froRanges.length > 0 && !froRanges.includes(app.range)) {
        throw appErr(
          400,
          'FRO_RANGE_MISMATCH',
          `FRO ${fro.name} covers [${froRanges.join(', ')}] and cannot be assigned to ${app.range}.`
        );
      }

      const prevState = app.state;
      app.assignedFroId = fro._id;
      app.assignedFroName = fro.name;
      app.state = 'ASSIGNED_TO_FRO';

      pushTimeline(app, {
        stage: 'STAGE_2_ASSIGN_FRO',
        fromState: prevState,
        toState: 'ASSIGNED_TO_FRO',
        user: req.user,
        action: 'ASSIGNED_TO_FRO',
        reason: `Assigned to ${fro.name} (${app.range})`,
      });
      await app.save({ session });

      await recordAudit(
        {
          actorId: req.user._id,
          actorRole: req.user.role,
          actorName: req.user.name,
          action: 'FRO_ASSIGNED',
          entityType: 'Application',
          entityId: app.acknowledgmentNumber || String(app._id),
          fromState: prevState,
          toState: 'ASSIGNED_TO_FRO',
          ipAddress: req.ip,
          details: `DFO assigned application to FRO ${fro.name}`,
        },
        session
      );

      await notificationService.notifyWorkflow({
        recipients: [fro],
        application: app,
        summary: `Assigned ${app.acknowledgmentNumber} (${app.village}) for field inspection.`,
      });

      return { application: app };
    });

    return ok(res, result);
  })
);

// ---------- STAGE 3: FIELD INSPECTION & ENUMERATION ----------
router.post(
  '/:id/inspection/schedule',
  requireAuth,
  asyncHandler(async (req, res) => {
    const schema = z.object({ scheduledDate: z.string().min(4) });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return fail(res, 400, 'VALIDATION_ERROR', 'scheduledDate is required.');
    }

    const result = await runInTransaction(async (session) => {
      const app = await Application.findById(req.params.id).session(session);
      if (!app) throw appErr(404, 'APPLICATION_NOT_FOUND', 'Application not found.');

      assertWorkflowTransition({ app, toState: 'INSPECTION_SCHEDULED', actorRole: req.user.role });
      assertJurisdiction(req.user, app);

      const scheduledDate = new Date(parsed.data.scheduledDate);
      const settings = await getActiveSettings(session);
      const reportFormName =
        app.effectiveRoute === 'ROUTE_B' ? settings.hillAreaFormName : 'Form II Field Inspection Report';

      const inspection = await Inspection.findOneAndUpdate(
        { applicationId: app._id },
        {
          $set: {
            applicationId: app._id,
            assignedFroId: req.user._id,
            assignedFroName: req.user.name,
            scheduledDate,
            noticeSentAt: new Date(),
            reportFormName,
          },
        },
        { new: true, upsert: true, session }
      );

      const prevState = app.state;
      app.state = 'INSPECTION_SCHEDULED';
      pushTimeline(app, {
        stage: 'STAGE_3_INSPECTION_SCHEDULED',
        fromState: prevState,
        toState: 'INSPECTION_SCHEDULED',
        user: req.user,
        action: 'INSPECTION_SCHEDULED',
        reason: `Joint visit scheduled for ${formatIstTimestamp(scheduledDate)}`,
      });
      await app.save({ session });

      await recordAudit(
        {
          actorId: req.user._id,
          actorRole: req.user.role,
          actorName: req.user.name,
          action: 'INSPECTION_SCHEDULED',
          entityType: 'Application',
          entityId: app.acknowledgmentNumber || String(app._id),
          fromState: prevState,
          toState: 'INSPECTION_SCHEDULED',
          ipAddress: req.ip,
          details: `FRO scheduled inspection for ${scheduledDate.toISOString()}`,
        },
        session
      );

      const parties = await User.find({
        $or: [
          { _id: app.applicantId },
          { role: 'VAO', 'jurisdiction.villages': app.village },
          { role: 'LANDOWNER' },
        ],
      })
        .session(session)
        .lean();

      await notificationService.notifyWorkflow({
        recipients: parties,
        application: app,
        summary: `Inspection Schedule Notice: Joint visit for ${app.acknowledgmentNumber} set for ${formatIstTimestamp(scheduledDate)}.`,
      });

      return { application: app, inspection };
    });

    return ok(res, result);
  })
);

// FORESTER / FRO adds or updates tree enumeration items on-site
router.post(
  '/:id/inspection/enumeration',
  requireAuth,
  requireRole('FORESTER', 'FRO'),
  asyncHandler(async (req, res) => {
    const schema = z.object({
      items: z
        .array(
          z.object({
            treeNo: z.string().min(1),
            species: z.string().min(1),
            girthCm: z.coerce.number().min(5),
            heightM: z.coerce.number().min(0.5),
            lat: z.coerce.number(),
            lng: z.coerce.number(),
            photoUrl: z.string().optional().default('/uploads/sample-enum-tree.jpg'),
          })
        )
        .min(1),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return fail(res, 400, 'VALIDATION_ERROR', parsed.error.issues[0]?.message || 'Invalid enumeration items.');
    }

    const result = await runInTransaction(async (session) => {
      const app = await Application.findById(req.params.id).session(session);
      if (!app) throw appErr(404, 'APPLICATION_NOT_FOUND', 'Application not found.');
      if (app.state !== 'INSPECTION_SCHEDULED') {
        throw appErr(400, 'INVALID_STAGE', `Enumeration requires INSPECTION_SCHEDULED (currently ${app.state}).`);
      }
      assertJurisdiction(req.user, app);

      let inspection = await Inspection.findOne({ applicationId: app._id }).session(session);
      if (!inspection) {
        inspection = new Inspection({ applicationId: app._id });
      }

      inspection.enumerationItems = parsed.data.items.map((item) => ({
        ...item,
        recordedBy: req.user._id,
        recordedByRole: req.user.role,
        recordedAt: new Date(),
      }));

      // Auto-compare enumerated items vs applied trees
      const appliedCounts = new Map();
      for (const t of app.trees) {
        const key = String(t.species).trim().toLowerCase();
        appliedCounts.set(key, (appliedCounts.get(key) || 0) + Number(t.count));
      }
      const enumCounts = new Map();
      for (const e of inspection.enumerationItems) {
        const key = String(e.species).trim().toLowerCase();
        enumCounts.set(key, (enumCounts.get(key) || 0) + 1);
      }

      const mismatchDetails = [];
      if (inspection.enumerationItems.length !== app.totalTrees) {
        mismatchDetails.push(
          `Total count mismatch: applied ${app.totalTrees} trees vs enumerated ${inspection.enumerationItems.length} trees.`
        );
      }
      for (const [sp, count] of enumCounts.entries()) {
        const applied = appliedCounts.get(sp) || 0;
        if (count !== applied) {
          mismatchDetails.push(`Species "${sp}" count mismatch: applied ${applied} vs enumerated ${count}.`);
        }
      }
      for (const [sp, applied] of appliedCounts.entries()) {
        if (!enumCounts.has(sp)) {
          mismatchDetails.push(`Applied species "${sp}" (x${applied}) not found in field enumeration.`);
        }
      }

      inspection.mismatchDetected = mismatchDetails.length > 0;
      inspection.mismatchDetails = mismatchDetails;
      await inspection.save({ session });

      await recordAudit(
        {
          actorId: req.user._id,
          actorRole: req.user.role,
          actorName: req.user.name,
          action: 'FIELD_ENUMERATION_RECORDED',
          entityType: 'Inspection',
          entityId: app.acknowledgmentNumber || String(app._id),
          ipAddress: req.ip,
          details: `Recorded ${inspection.enumerationItems.length} enumerated trees; mismatchDetected=${inspection.mismatchDetected}`,
        },
        session
      );

      return { inspection };
    });

    return ok(res, result);
  })
);

// Digital Joint Mahazar sign-off by FRO, VAO, Landowner
router.post(
  '/:id/inspection/mahazar',
  requireAuth,
  requireRole('FRO', 'VAO', 'LANDOWNER'),
  asyncHandler(async (req, res) => {
    const schema = z.object({
      otpMock: z.string().optional().default('420420'),
      dissentNote: z.string().optional().default(''),
    });
    const parsed = schema.safeParse(req.body || {});

    const result = await runInTransaction(async (session) => {
      const app = await Application.findById(req.params.id).session(session);
      if (!app) throw appErr(404, 'APPLICATION_NOT_FOUND', 'Application not found.');
      if (app.state !== 'INSPECTION_SCHEDULED') {
        throw appErr(400, 'INVALID_STAGE', 'Mahazar sign-off requires INSPECTION_SCHEDULED.');
      }

      const inspection = await Inspection.findOne({ applicationId: app._id }).session(session);
      if (!inspection) throw appErr(400, 'INSPECTION_NOT_INITIALIZED', 'Inspection schedule not found.');

      const now = new Date();
      if (req.user.role === 'FRO') {
        inspection.mahazar.froSigned = true;
        inspection.mahazar.froSignedAt = now;
        inspection.mahazar.froName = req.user.name;
      } else if (req.user.role === 'VAO') {
        inspection.mahazar.vaoSigned = true;
        inspection.mahazar.vaoSignedAt = now;
        inspection.mahazar.vaoName = req.user.name;
      } else if (req.user.role === 'LANDOWNER') {
        inspection.mahazar.landownerSigned = true;
        inspection.mahazar.landownerSignedAt = now;
        inspection.mahazar.landownerName = req.user.name;
        inspection.mahazar.landownerOtpMock = parsed.data?.otpMock || '420420';
        if (parsed.data?.dissentNote) {
          inspection.mahazar.landownerDissentNote = parsed.data.dissentNote;
        }
      }

      await inspection.save({ session });

      await recordAudit(
        {
          actorId: req.user._id,
          actorRole: req.user.role,
          actorName: req.user.name,
          action: 'JOINT_MAHAZAR_SIGNED',
          entityType: 'Inspection',
          entityId: app.acknowledgmentNumber || String(app._id),
          reason: parsed.data?.dissentNote || '',
          ipAddress: req.ip,
          details: `${req.user.role} (${req.user.name}) signed Joint Mahazar`,
        },
        session
      );

      return { inspection };
    });

    return ok(res, result);
  })
);

// FRO submits Field Inspection Report -> GATE checks REVENUE_VERIFIED, Mahazar, and mismatch explanation!
router.post(
  '/:id/inspection/complete',
  requireAuth,
  asyncHandler(async (req, res) => {
    const schema = z.object({
      recommendation: z.enum(['RECOMMEND', 'RECOMMEND_WITH_CONDITIONS', 'DO_NOT_RECOMMEND']),
      remarks: z.string().min(3),
      mismatchExplanation: z.string().optional().default(''),
      autoForwardToSanction: z.boolean().optional().default(true),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return fail(res, 400, 'VALIDATION_ERROR', parsed.error.issues[0]?.message || 'Invalid inspection completion.');
    }

    const result = await runInTransaction(async (session) => {
      const app = await Application.findById(req.params.id).session(session);
      if (!app) throw appErr(404, 'APPLICATION_NOT_FOUND', 'Application not found.');

      assertWorkflowTransition({ app, toState: 'INSPECTED', actorRole: req.user.role });
      assertJurisdiction(req.user, app);

      if (!app.revenueVerified || app.revenueState !== 'REVENUE_VERIFIED') {
        throw appErr(
          400,
          'REVENUE_VERIFICATION_GATE',
          `Cannot complete inspection stage: Revenue channel must be REVENUE_VERIFIED first (currently ${app.revenueState}).`
        );
      }

      const inspection = await Inspection.findOne({ applicationId: app._id }).session(session);
      if (!inspection || !inspection.enumerationItems?.length) {
        throw appErr(400, 'ENUMERATION_REQUIRED', 'Field tree enumeration list must be recorded before completing inspection.');
      }
      if (!inspection.mahazar?.froSigned || !inspection.mahazar?.vaoSigned || !inspection.mahazar?.landownerSigned) {
        throw appErr(400, 'MAHAZAR_SIGNATURES_REQUIRED', 'Joint Mahazar must be signed by FRO, VAO, and Landowner.');
      }
      if (inspection.mismatchDetected && !parsed.data.mismatchExplanation.trim()) {
        throw appErr(
          400,
          'MISMATCH_EXPLANATION_REQUIRED',
          'Tree enumeration mismatch detected against application; FRO must provide mismatchExplanation.'
        );
      }

      const reportDoc = await createOfficialPdfDocument({
        applicationId: app._id,
        docType: 'FIELD_INSPECTION_REPORT',
        stage: 'INSPECTED',
        issuedByRole: req.user.role,
        issuedByUserId: req.user._id,
        issuedByName: req.user.name,
        filenamePrefix: `inspection-${app.acknowledgmentNumber || app._id}`,
        title: inspection.reportFormName || 'FIELD INSPECTION REPORT',
        subtitle: `File: ${app.acknowledgmentNumber} | Range: ${app.range}`,
        lines: [
          { label: 'Survey / Village', value: `${app.surveyNumber}, ${app.village}` },
          { label: 'FRO / Inspecting Officer', value: req.user.name },
          { label: 'Recommendation', value: parsed.data.recommendation },
          { label: 'Remarks', value: parsed.data.remarks },
          { label: 'Mismatch Flagged', value: inspection.mismatchDetected ? `YES — ${inspection.mismatchDetails.join('; ')}` : 'NO' },
          ...(inspection.mismatchDetected
            ? [{ label: 'FRO Mismatch Explanation', value: parsed.data.mismatchExplanation }]
            : []),
          { heading: 'Enumerated Trees' },
          ...inspection.enumerationItems.map((t) => ({
            label: `#${t.treeNo} ${t.species}`,
            value: `Girth ${t.girthCm} cm, Height ${t.heightM} m (${t.lat}, ${t.lng})`,
          })),
        ],
        session,
      });

      inspection.recommendation = parsed.data.recommendation;
      inspection.remarks = parsed.data.remarks;
      inspection.mismatchExplanation = parsed.data.mismatchExplanation;
      inspection.reportDocId = reportDoc._id;
      inspection.submittedAt = new Date();
      await inspection.save({ session });

      let prevState = app.state;
      app.state = 'INSPECTED';
      pushTimeline(app, {
        stage: 'STAGE_3_INSPECTED',
        fromState: prevState,
        toState: 'INSPECTED',
        user: req.user,
        action: 'INSPECTION_COMPLETED',
        reason: `${parsed.data.recommendation}: ${parsed.data.remarks}`,
        documentIds: [reportDoc._id],
      });

      // For ROUTE_A / ROUTE_C optionally move directly to SANCTION_PENDING
      if (app.effectiveRoute !== 'ROUTE_B' && parsed.data.autoForwardToSanction) {
        assertWorkflowTransition({ app, toState: 'SANCTION_PENDING', actorRole: req.user.role });
        app.state = 'SANCTION_PENDING';
        pushTimeline(app, {
          stage: 'STAGE_5_SANCTION_PENDING',
          fromState: 'INSPECTED',
          toState: 'SANCTION_PENDING',
          user: req.user,
          action: 'FORWARDED_TO_DFO_SANCTION',
          reason: `Revenue Verified & ${reportDoc.docType} locked; ready for DFO sanction.`,
        });
      }

      await app.save({ session });

      await recordAudit(
        {
          actorId: req.user._id,
          actorRole: req.user.role,
          actorName: req.user.name,
          action: 'INSPECTION_REPORT_SUBMITTED',
          entityType: 'Application',
          entityId: app.acknowledgmentNumber || String(app._id),
          fromState: prevState,
          toState: app.state,
          reason: parsed.data.remarks,
          ipAddress: req.ip,
          details: `FRO submitted ${inspection.reportFormName} (mismatch=${inspection.mismatchDetected}) -> ${app.state}`,
        },
        session
      );

      return { application: app, inspection, reportDoc };
    });

    return ok(res, result);
  })
);

// ---------- STAGE 4: DISTRICT HILL AREA COMMITTEE (ROUTE_B ONLY) ----------
router.post(
  '/:id/committee/agenda',
  requireAuth,
  asyncHandler(async (req, res) => {
    const schema = z.object({
      agendaDate: z.string().min(4),
      agendaNote: z.string().optional().default('Scheduled for District Hill Area Committee review.'),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return fail(res, 400, 'VALIDATION_ERROR', 'agendaDate is required.');
    }

    const result = await runInTransaction(async (session) => {
      const app = await Application.findById(req.params.id).session(session);
      if (!app) throw appErr(404, 'APPLICATION_NOT_FOUND', 'Application not found.');

      assertWorkflowTransition({ app, toState: 'COMMITTEE_PENDING', actorRole: req.user.role });
      if (!app.revenueVerified) {
        throw appErr(400, 'REVENUE_VERIFICATION_GATE', 'Revenue verification required before Committee agenda.');
      }

      const meeting = await CommitteeMeeting.findOneAndUpdate(
        { applicationId: app._id },
        {
          $set: {
            applicationId: app._id,
            agendaDate: new Date(parsed.data.agendaDate),
            agendaNote: parsed.data.agendaNote,
            scheduledBy: req.user._id,
          },
        },
        { new: true, upsert: true, session }
      );

      const prevState = app.state;
      app.state = 'COMMITTEE_PENDING';
      pushTimeline(app, {
        stage: 'STAGE_4_COMMITTEE_AGENDA',
        fromState: prevState,
        toState: 'COMMITTEE_PENDING',
        user: req.user,
        action: 'PLACED_ON_COMMITTEE_AGENDA',
        reason: `Agenda Date: ${parsed.data.agendaDate}`,
      });
      await app.save({ session });

      await recordAudit(
        {
          actorId: req.user._id,
          actorRole: req.user.role,
          actorName: req.user.name,
          action: 'COMMITTEE_AGENDA_SCHEDULED',
          entityType: 'Application',
          entityId: app.acknowledgmentNumber || String(app._id),
          fromState: prevState,
          toState: 'COMMITTEE_PENDING',
          ipAddress: req.ip,
          details: `Committee Secretary placed ROUTE_B file on agenda (${parsed.data.agendaDate})`,
        },
        session
      );

      return { application: app, committeeMeeting: meeting };
    });

    return ok(res, result);
  })
);

router.post(
  '/:id/committee/remark',
  requireAuth,
  requireRole('COMMITTEE_MEMBER'),
  asyncHandler(async (req, res) => {
    const schema = z.object({
      remarks: z.string().min(3),
      soilConservationNote: z.string().optional().default(''),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return fail(res, 400, 'VALIDATION_ERROR', parsed.error.issues[0]?.message || 'Invalid remark.');
    }

    const result = await runInTransaction(async (session) => {
      const app = await Application.findById(req.params.id).session(session);
      if (!app) throw appErr(404, 'APPLICATION_NOT_FOUND', 'Application not found.');
      if (app.effectiveRoute !== 'ROUTE_B' || app.state !== 'COMMITTEE_PENDING') {
        throw appErr(400, 'INVALID_STAGE', 'Committee remarks require ROUTE_B in COMMITTEE_PENDING.');
      }

      const meeting = await CommitteeMeeting.findOne({ applicationId: app._id }).session(session);
      if (!meeting) throw appErr(404, 'MEETING_NOT_FOUND', 'Committee meeting agenda not scheduled.');

      meeting.memberRemarks.push({
        memberId: req.user._id,
        memberName: req.user.name,
        department: req.user.departmentTitle || 'Executive Engineer (Agriculture / Soil Conservation)',
        remarks: parsed.data.remarks,
        soilConservationNote: parsed.data.soilConservationNote,
      });
      await meeting.save({ session });

      await recordAudit(
        {
          actorId: req.user._id,
          actorRole: req.user.role,
          actorName: req.user.name,
          action: 'COMMITTEE_MEMBER_REMARK',
          entityType: 'CommitteeMeeting',
          entityId: app.acknowledgmentNumber || String(app._id),
          reason: parsed.data.soilConservationNote || parsed.data.remarks,
          ipAddress: req.ip,
          details: `Committee Member added remark: ${parsed.data.remarks}`,
        },
        session
      );

      return { committeeMeeting: meeting };
    });

    return ok(res, result);
  })
);

router.post(
  '/:id/committee/resolution',
  requireAuth,
  asyncHandler(async (req, res) => {
    const schema = z.object({
      decision: z.enum(['APPROVE', 'APPROVE_WITH_CONDITIONS', 'REJECT']),
      minutes: z.string().min(5),
      conditions: z.string().optional().default(''),
      forwardToCollector: z.boolean().optional().default(true),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return fail(res, 400, 'VALIDATION_ERROR', parsed.error.issues[0]?.message || 'Invalid resolution.');
    }

    const result = await runInTransaction(async (session) => {
      const app = await Application.findById(req.params.id).session(session);
      if (!app) throw appErr(404, 'APPLICATION_NOT_FOUND', 'Application not found.');

      assertWorkflowTransition({ app, toState: 'COMMITTEE_DECIDED', actorRole: req.user.role });

      const meeting = await CommitteeMeeting.findOne({ applicationId: app._id }).session(session);
      if (!meeting) throw appErr(404, 'MEETING_NOT_FOUND', 'Agenda record missing.');

      const resDoc = await createOfficialPdfDocument({
        applicationId: app._id,
        docType: 'COMMITTEE_RESOLUTION_PDF',
        stage: 'COMMITTEE_DECIDED',
        issuedByRole: req.user.role,
        issuedByUserId: req.user._id,
        issuedByName: req.user.name,
        filenamePrefix: `committee-resolution-${app.acknowledgmentNumber || app._id}`,
        title: 'DISTRICT HILL AREA COMMITTEE RESOLUTION',
        subtitle: `File: ${app.acknowledgmentNumber} | Meeting Date: ${formatIstTimestamp(meeting.agendaDate)}`,
        lines: [
          { label: 'Committee Decision', value: parsed.data.decision },
          { label: 'Survey & Village', value: `${app.surveyNumber}, ${app.village}` },
          { label: 'Minutes', value: parsed.data.minutes },
          { label: 'Conditions', value: parsed.data.conditions || 'None specified' },
          { heading: 'Member & Soil Conservation Remarks' },
          ...(meeting.memberRemarks.length
            ? meeting.memberRemarks.map((m) => ({
                label: `${m.memberName} (${m.department})`,
                value: `${m.remarks}${m.soilConservationNote ? ` | Soil Conservation: ${m.soilConservationNote}` : ''}`,
              }))
            : [{ label: 'Member Remarks', value: 'Nil' }]),
        ],
        session,
      });

      meeting.resolution = {
        decision: parsed.data.decision,
        minutes: parsed.data.minutes,
        conditions: parsed.data.conditions,
        resolutionDocId: resDoc._id,
        recordedBy: req.user._id,
        decidedAt: new Date(),
      };
      await meeting.save({ session });

      const prevState = app.state;
      app.state = 'COMMITTEE_DECIDED';
      pushTimeline(app, {
        stage: 'STAGE_4_COMMITTEE_DECIDED',
        fromState: prevState,
        toState: 'COMMITTEE_DECIDED',
        user: req.user,
        action: `COMMITTEE_${parsed.data.decision}`,
        reason: parsed.data.minutes,
        documentIds: [resDoc._id],
      });

      if (parsed.data.forwardToCollector) {
        assertWorkflowTransition({ app, toState: 'SANCTION_PENDING', actorRole: req.user.role });
        app.state = 'SANCTION_PENDING';
        pushTimeline(app, {
          stage: 'STAGE_5_SANCTION_PENDING',
          fromState: 'COMMITTEE_DECIDED',
          toState: 'SANCTION_PENDING',
          user: req.user,
          action: 'FORWARDED_TO_DISTRICT_COLLECTOR',
          reason: 'Committee Resolution PDF attached; placed before District Collector.',
        });
      }

      await app.save({ session });

      await recordAudit(
        {
          actorId: req.user._id,
          actorRole: req.user.role,
          actorName: req.user.name,
          action: 'COMMITTEE_RESOLUTION_RECORDED',
          entityType: 'Application',
          entityId: app.acknowledgmentNumber || String(app._id),
          fromState: prevState,
          toState: app.state,
          reason: parsed.data.minutes,
          ipAddress: req.ip,
          details: `Hill Area Committee resolved ${parsed.data.decision} -> ${app.state}`,
        },
        session
      );

      return { application: app, committeeMeeting: meeting, resolutionDoc: resDoc };
    });

    return ok(res, result);
  })
);

// ---------- STAGE 5: FINAL SANCTION (DFO for A/C; DISTRICT_COLLECTOR for B) ----------
router.post(
  '/:id/sanction',
  requireAuth,
  asyncHandler(async (req, res) => {
    const schema = z.object({
      decision: z.enum(['APPROVE', 'REJECT']),
      validDays: z.coerce.number().int().min(1).max(365).optional().default(45),
      validFrom: z.string().optional(),
      validTo: z.string().optional(),
      replantingCount: z.coerce.number().int().min(0).optional(),
      securityDepositInr: z.coerce.number().min(0).optional(),
      conditions: z.string().optional().default(''),
      reason: z.string().optional().default(''),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return fail(res, 400, 'VALIDATION_ERROR', parsed.error.issues[0]?.message || 'Invalid sanction payload.');
    }

    const result = await runInTransaction(async (session) => {
      const app = await Application.findById(req.params.id).session(session);
      if (!app) throw appErr(404, 'APPLICATION_NOT_FOUND', 'Application not found.');

      const targetState = parsed.data.decision === 'APPROVE' ? 'APPROVED' : 'REJECTED';
      assertWorkflowTransition({ app, toState: targetState, actorRole: req.user.role });

      // Stage Gate Enforcement: Revenue Verified AND Field Inspection Report MUST exist
      if (targetState === 'APPROVED') {
        if (!app.revenueVerified || app.revenueState !== 'REVENUE_VERIFIED') {
          throw appErr(
            400,
            'REVENUE_VERIFICATION_REQUIRED',
            `Sanction gate blocked: Revenue channel is ${app.revenueState}, must be REVENUE_VERIFIED.`
          );
        }
        const inspDoc = await Document.findOne({
          applicationId: app._id,
          docType: 'FIELD_INSPECTION_REPORT',
        }).session(session);
        const inspection = await Inspection.findOne({ applicationId: app._id }).session(session);
        if (!inspDoc || !inspection?.submittedAt) {
          throw appErr(
            400,
            'INSPECTION_REPORT_REQUIRED',
            'Sanction gate blocked: Field Inspection Report must be submitted first.'
          );
        }
        if (app.effectiveRoute === 'ROUTE_B') {
          const meeting = await CommitteeMeeting.findOne({ applicationId: app._id }).session(session);
          if (!meeting?.resolution?.resolutionDocId) {
            throw appErr(400, 'COMMITTEE_RESOLUTION_REQUIRED', 'ROUTE_B requires Committee Resolution before Collector sanction.');
          }
        }
      } else if (!parsed.data.reason.trim()) {
        throw appErr(400, 'REJECTION_REASON_REQUIRED', 'A written rejection reason is mandatory.');
      }

      const prevState = app.state;
      let order = null;
      let orderDoc = null;
      let replantingCheck = null;

      if (targetState === 'APPROVED') {
        const settings = await getActiveSettings(session);
        const inspection = await Inspection.findOne({ applicationId: app._id }).session(session);
        const approvedTrees = inspection.enumerationItems.map((e) => ({
          treeNo: e.treeNo,
          species: e.species,
          girthCm: e.girthCm,
        }));

        const validFrom = parsed.data.validFrom ? new Date(parsed.data.validFrom) : new Date();
        const validTo = parsed.data.validTo
          ? new Date(parsed.data.validTo)
          : new Date(validFrom.getTime() + parsed.data.validDays * 86400 * 1000);

        const replantingCount =
          parsed.data.replantingCount ??
          approvedTrees.length * Number(settings.defaultReplantingMultiplier || 5);
        const securityDepositInr =
          parsed.data.securityDepositInr ??
          approvedTrees.length * Number(settings.defaultSecurityDepositPerTreeInr || 1500);

        const year = new Date().getUTCFullYear();
        const orderNumber = `ORD-${year}-${crypto.randomInt(1000, 9999)}`;
        const qrPath = `/verify/${orderNumber}`;

        order = new Order({
          orderNumber,
          applicationId: app._id,
          sanctioningAuthorityId: req.user._id,
          sanctioningAuthorityRole: req.user.role,
          sanctioningAuthorityName: req.user.name,
          surveyNumber: app.surveyNumber,
          village: app.village,
          approvedTrees,
          totalApprovedCount: approvedTrees.length,
          validFrom,
          validTo,
          replantingCount,
          securityDepositInr,
          conditions:
            parsed.data.conditions ||
            (app.routeType === 'ROUTE_C'
              ? 'MANDATORY: Felled Sandalwood must be handed over to Forest Depot. Private transit prohibited.'
              : 'Comply with Tamil Nadu Preservation of Private Forests / Timber Transit Rules.'),
          qrVerifyUrl: qrPath,
        });

        orderDoc = await createOfficialPdfDocument({
          applicationId: app._id,
          docType: 'TREE_FELLING_ORDER_PDF',
          stage: 'APPROVED',
          issuedByRole: req.user.role,
          issuedByUserId: req.user._id,
          issuedByName: req.user.name,
          filenamePrefix: `order-${orderNumber}`,
          title: 'OFFICIAL TREE FELLING PERMISSION ORDER',
          subtitle: `Order No: ${orderNumber} | File: ${app.acknowledgmentNumber}`,
          lines: buildPermitOrderLines({ app, order }),
          qrVerifyPath: qrPath,
          session,
        });

        order.pdfDocId = orderDoc._id;
        await order.save({ session });

        app.orderNumber = orderNumber;
        app.validFrom = validFrom;
        app.validTo = validTo;
        app.state = 'APPROVED';

        replantingCheck = await ReplantingCheck.create(
          [
            {
              applicationId: app._id,
              ownerId: app.applicantId,
              requiredSaplings: replantingCount,
              securityDepositInr,
              checks: [3, 6, 12].map((month) => ({
                monthInterval: month,
                dueDate: new Date(validTo.getTime() + month * 30 * 86400 * 1000),
                status: 'PENDING',
              })),
            },
          ],
          { session }
        );
        replantingCheck = replantingCheck[0];

        pushTimeline(app, {
          stage: 'STAGE_5_SANCTION_APPROVED',
          fromState: prevState,
          toState: 'APPROVED',
          user: req.user,
          action: 'PERMIT_ORDER_ISSUED',
          reason: `Order ${orderNumber} issued; Replanting: ${replantingCount} saplings; Deposit INR ${securityDepositInr}`,
          documentIds: [orderDoc._id],
        });
      } else {
        app.state = 'REJECTED';
        app.rejectionReason = parsed.data.reason;
        pushTimeline(app, {
          stage: 'STAGE_5_SANCTION_REJECTED',
          fromState: prevState,
          toState: 'REJECTED',
          user: req.user,
          action: 'PERMIT_REJECTED',
          reason: parsed.data.reason,
        });
      }

      await app.save({ session });
      await completeSlaTimer({ appId: app._id, session });

      await recordAudit(
        {
          actorId: req.user._id,
          actorRole: req.user.role,
          actorName: req.user.name,
          action: targetState === 'APPROVED' ? 'SANCTION_ORDER_ISSUED' : 'APPLICATION_REJECTED',
          entityType: 'Application',
          entityId: app.acknowledgmentNumber || String(app._id),
          fromState: prevState,
          toState: app.state,
          reason: targetState === 'APPROVED' ? order.orderNumber : parsed.data.reason,
          ipAddress: req.ip,
          details:
            targetState === 'APPROVED'
              ? `Issued ${order.orderNumber} for ${order.totalApprovedCount} approved trees`
              : `Rejected with reason: ${parsed.data.reason}`,
        },
        session
      );

      // Forward order copy / rejection notice to FRO, Applicant, Landowner, VAO, Tahsildar, Sub-Collector
      const notifyUsers = await User.find({
        $or: [
          { _id: app.applicantId },
          { _id: app.assignedFroId },
          { role: { $in: ['LANDOWNER', 'SUB_COLLECTOR', 'VAO', 'TAHSILDAR'] } },
        ],
      })
        .session(session)
        .lean();

      await notificationService.notifyWorkflow({
        recipients: notifyUsers,
        application: app,
        severity: targetState === 'APPROVED' ? 'LOW' : 'HIGH',
        summary:
          targetState === 'APPROVED'
            ? `Order ${order.orderNumber} issued for ${app.acknowledgmentNumber} (${app.village}). Valid until ${formatIstTimestamp(order.validTo)}.`
            : `Application ${app.acknowledgmentNumber} REJECTED: ${parsed.data.reason}`,
      });

      return { application: app, order, orderDoc, replantingCheck };
    });

    return ok(res, result);
  })
);

// ---------- STAGE 6: FELLING, POST-FELLING VERIFICATION, TRANSIT / HANDOVER, REPLANTING, CLOSE ----------
router.post(
  '/:id/felling',
  requireAuth,
  asyncHandler(async (req, res) => {
    const schema = z.object({
      treesFelled: z
        .array(
          z.object({
            treeNo: z.string().min(1),
            species: z.string().min(1),
          })
        )
        .min(1),
      workerCount: z.coerce.number().int().min(1),
      wages: z
        .array(
          z.object({
            workerAlias: z.string().min(1),
            wageInr: z.coerce.number().min(0),
          })
        )
        .default([]),
      startPhotos: z.array(z.object({ label: z.string(), url: z.string() })).optional().default([]),
      endPhotos: z.array(z.object({ label: z.string(), url: z.string() })).optional().default([]),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return fail(res, 400, 'VALIDATION_ERROR', parsed.error.issues[0]?.message || 'Invalid felling log.');
    }

    const result = await runInTransaction(async (session) => {
      const app = await Application.findById(req.params.id).session(session);
      if (!app) throw appErr(404, 'APPLICATION_NOT_FOUND', 'Application not found.');

      assertWorkflowTransition({ app, toState: 'FELLING_IN_PROGRESS', actorRole: req.user.role });

      const order = await Order.findOne({ applicationId: app._id }).session(session).lean();
      if (!order) throw appErr(400, 'ORDER_MISSING', 'Approved Order missing.');

      const approvedByNo = new Map(order.approvedTrees.map((t) => [String(t.treeNo).trim(), t]));
      const unauthorizedDetails = [];

      for (const felled of parsed.data.treesFelled) {
        const expected = approvedByNo.get(String(felled.treeNo).trim());
        if (!expected) {
          unauthorizedDetails.push(`Unordered tree felled: #${felled.treeNo} (${felled.species}).`);
        } else if (expected.species.toLowerCase() !== felled.species.trim().toLowerCase()) {
          unauthorizedDetails.push(
            `Species mismatch on tree #${felled.treeNo}: ordered ${expected.species}, felled ${felled.species}.`
          );
        }
      }
      if (parsed.data.treesFelled.length > order.totalApprovedCount) {
        unauthorizedDetails.push(
          `Tree count exceeded order: felled ${parsed.data.treesFelled.length} > approved ${order.totalApprovedCount}.`
        );
      }

      const [fellingLog] = await FellingLog.create(
        [
          {
            applicationId: app._id,
            loggedBy: req.user._id,
            treesFelled: parsed.data.treesFelled,
            workerCount: parsed.data.workerCount,
            wages: parsed.data.wages,
            startPhotos: parsed.data.startPhotos,
            endPhotos: parsed.data.endPhotos,
            unauthorizedTreesFlagged: unauthorizedDetails.length > 0,
            unauthorizedDetails,
          },
        ],
        { session }
      );

      const prevState = app.state;
      app.state = 'FELLING_IN_PROGRESS';
      pushTimeline(app, {
        stage: 'STAGE_6_FELLING_LOGGED',
        fromState: prevState,
        toState: 'FELLING_IN_PROGRESS',
        user: req.user,
        action: 'FELLING_LOGGED',
        reason: unauthorizedDetails.length
          ? `MISMATCH FLAGGED: ${unauthorizedDetails.join('; ')}`
          : `Logged ${parsed.data.treesFelled.length} trees felled cleanly.`,
      });
      await app.save({ session });

      await recordAudit(
        {
          actorId: req.user._id,
          actorRole: req.user.role,
          actorName: req.user.name,
          action: 'FELLING_RECORDED',
          entityType: 'FellingLog',
          entityId: app.acknowledgmentNumber || String(app._id),
          fromState: prevState,
          toState: 'FELLING_IN_PROGRESS',
          reason: unauthorizedDetails.join('; '),
          ipAddress: req.ip,
          details: `Logged ${parsed.data.treesFelled.length} felled trees; mismatchFlagged=${fellingLog.unauthorizedTreesFlagged}`,
        },
        session
      );

      const safeLog = WAGE_VISIBLE_ROLES.has(req.user.role)
        ? fellingLog
        : { ...fellingLog.toObject(), wages: undefined, wagesRestricted: true };

      return { application: app, fellingLog: safeLog };
    });

    return ok(res, result);
  })
);

router.post(
  '/:id/post-felling-verify',
  requireAuth,
  asyncHandler(async (req, res) => {
    const schema = z.object({
      logCount: z.coerce.number().int().min(1),
      estimatedVolumeCuFt: z.coerce.number().min(0.1),
      remarks: z.string().min(3),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return fail(res, 400, 'VALIDATION_ERROR', parsed.error.issues[0]?.message || 'Invalid post-felling verification.');
    }

    const result = await runInTransaction(async (session) => {
      const app = await Application.findById(req.params.id).session(session);
      if (!app) throw appErr(404, 'APPLICATION_NOT_FOUND', 'Application not found.');

      assertWorkflowTransition({ app, toState: 'POST_FELLING_VERIFIED', actorRole: req.user.role });
      assertJurisdiction(req.user, app);

      const fellingLog = await FellingLog.findOne({ applicationId: app._id }).session(session);
      if (!fellingLog) throw appErr(400, 'FELLING_LOG_MISSING', 'Applicant felling log not recorded yet.');

      const reportDoc = await createOfficialPdfDocument({
        applicationId: app._id,
        docType: 'POST_FELLING_REPORT',
        stage: 'POST_FELLING_VERIFIED',
        issuedByRole: req.user.role,
        issuedByUserId: req.user._id,
        issuedByName: req.user.name,
        filenamePrefix: `post-felling-${app.acknowledgmentNumber || app._id}`,
        title: 'POST-FELLING TIMBER MEASUREMENT REPORT',
        subtitle: `File: ${app.acknowledgmentNumber} | Order: ${app.orderNumber}`,
        lines: [
          { label: 'Inspecting FRO', value: req.user.name },
          { label: 'Trees Felled Logged', value: `${fellingLog.treesFelled.length}` },
          { label: 'Measured Log Count', value: `${parsed.data.logCount}` },
          { label: 'Estimated Timber Volume', value: `${parsed.data.estimatedVolumeCuFt} Cu.Ft.` },
          { label: 'Unauthorized Felling Flag', value: fellingLog.unauthorizedTreesFlagged ? `YES (${fellingLog.unauthorizedDetails.join('; ')})` : 'NO' },
          { label: 'Remarks', value: parsed.data.remarks },
        ],
        session,
      });

      fellingLog.postFellingReport = {
        froId: req.user._id,
        froName: req.user.name,
        logCount: parsed.data.logCount,
        estimatedVolumeCuFt: parsed.data.estimatedVolumeCuFt,
        remarks: parsed.data.remarks,
        docId: reportDoc._id,
        verifiedAt: new Date(),
      };
      await fellingLog.save({ session });

      const prevState = app.state;
      app.state = 'POST_FELLING_VERIFIED';
      pushTimeline(app, {
        stage: 'STAGE_6_POST_FELLING_VERIFIED',
        fromState: prevState,
        toState: 'POST_FELLING_VERIFIED',
        user: req.user,
        action: 'POST_FELLING_VERIFIED',
        reason: `${parsed.data.logCount} logs (${parsed.data.estimatedVolumeCuFt} cu.ft.) verified by FRO.`,
        documentIds: [reportDoc._id],
      });
      await app.save({ session });

      await recordAudit(
        {
          actorId: req.user._id,
          actorRole: req.user.role,
          actorName: req.user.name,
          action: 'POST_FELLING_VERIFIED',
          entityType: 'Application',
          entityId: app.acknowledgmentNumber || String(app._id),
          fromState: prevState,
          toState: 'POST_FELLING_VERIFIED',
          reason: parsed.data.remarks,
          ipAddress: req.ip,
          details: `FRO verified ${parsed.data.logCount} logs (${parsed.data.estimatedVolumeCuFt} cu.ft.)`,
        },
        session
      );

      return { application: app, fellingLog, reportDoc };
    });

    return ok(res, result);
  })
);

// Issue Transit Permit (STRICTLY REFUSED FOR ROUTE_C SANDALWOOD!)
router.post(
  '/:id/transit-permit',
  requireAuth,
  asyncHandler(async (req, res) => {
    const schema = z.object({
      propertyMark: z.string().min(2),
      vehicleNumber: z.string().min(4),
      validDays: z.coerce.number().int().min(1).max(30).optional().default(10),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return fail(res, 400, 'VALIDATION_ERROR', parsed.error.issues[0]?.message || 'propertyMark and vehicleNumber required.');
    }

    const result = await runInTransaction(async (session) => {
      const app = await Application.findById(req.params.id).session(session);
      if (!app) throw appErr(404, 'APPLICATION_NOT_FOUND', 'Application not found.');

      if (app.routeType === 'ROUTE_C') {
        throw appErr(
          400,
          'SANDALWOOD_TRANSIT_PROHIBITED',
          'Private Timber Transit Permit is strictly blocked for ROUTE_C (Sandalwood). Use /sandalwood-handover instead.'
        );
      }

      assertWorkflowTransition({ app, toState: 'TRANSIT_ISSUED', actorRole: req.user.role });

      const settings = await getActiveSettings(session);
      const firstSpecies = app.trees[0]?.species?.toLowerCase() || '';
      const specRule = (settings.speciesCatalog || []).find((s) => s.name.toLowerCase() === firstSpecies);
      const formType = specRule?.transitFormType || 'Form II Timber Transit Pass';

      const year = new Date().getUTCFullYear();
      const permitNumber = `TTP-${year}-${crypto.randomInt(1000, 9999)}`;
      const validFrom = new Date();
      const validTo = new Date(validFrom.getTime() + parsed.data.validDays * 86400 * 1000);

      const transitDoc = await createOfficialPdfDocument({
        applicationId: app._id,
        docType: 'TRANSIT_PERMIT_PDF',
        stage: 'TRANSIT_ISSUED',
        issuedByRole: req.user.role,
        issuedByUserId: req.user._id,
        issuedByName: req.user.name,
        filenamePrefix: `transit-${permitNumber}`,
        title: `PROPERTY MARK & ${formType.toUpperCase()}`,
        subtitle: `Transit Permit No: ${permitNumber} | Order: ${app.orderNumber}`,
        lines: [
          { label: 'Transit Permit No.', value: permitNumber },
          { label: 'Form Type', value: formType },
          { label: 'Property Mark Reg.', value: parsed.data.propertyMark },
          { label: 'Authorized Vehicle', value: parsed.data.vehicleNumber },
          { label: 'Origin Village / Survey', value: `${app.surveyNumber}, ${app.village}` },
          { label: 'Validity (IST)', value: `${formatIstTimestamp(validFrom)} to ${formatIstTimestamp(validTo)}` },
        ],
        qrVerifyPath: `/verify/${app.orderNumber}`,
        session,
      });

      const [permit] = await TransitPermit.create(
        [
          {
            permitType: 'TRANSIT_PERMIT',
            permitNumber,
            applicationId: app._id,
            formType,
            propertyMark: parsed.data.propertyMark,
            vehicleNumber: parsed.data.vehicleNumber,
            validFrom,
            validTo,
            pdfDocId: transitDoc._id,
            issuedBy: req.user._id,
            issuedByName: req.user.name,
          },
        ],
        { session }
      );

      const prevState = app.state;
      app.state = 'TRANSIT_ISSUED';
      pushTimeline(app, {
        stage: 'STAGE_6_TRANSIT_ISSUED',
        fromState: prevState,
        toState: 'TRANSIT_ISSUED',
        user: req.user,
        action: 'TRANSIT_PERMIT_ISSUED',
        reason: `Permit ${permitNumber} issued (${formType}) for vehicle ${parsed.data.vehicleNumber}`,
        documentIds: [transitDoc._id],
      });
      await app.save({ session });

      await recordAudit(
        {
          actorId: req.user._id,
          actorRole: req.user.role,
          actorName: req.user.name,
          action: 'TRANSIT_PERMIT_ISSUED',
          entityType: 'TransitPermit',
          entityId: permitNumber,
          fromState: prevState,
          toState: 'TRANSIT_ISSUED',
          ipAddress: req.ip,
          details: `Issued ${permitNumber} (${formType}) for ${app.acknowledgmentNumber}`,
        },
        session
      );

      return { application: app, transitPermit: permit, transitDoc };
    });

    return ok(res, result);
  })
);

// ROUTE_C Sandalwood Handover to Forest Depot
router.post(
  '/:id/sandalwood-handover',
  requireAuth,
  asyncHandler(async (req, res) => {
    const schema = z.object({
      depotName: z.string().min(3),
      remarks: z.string().optional().default('Handed over in presence of Range Officer.'),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return fail(res, 400, 'VALIDATION_ERROR', 'depotName is required.');
    }

    const result = await runInTransaction(async (session) => {
      const app = await Application.findById(req.params.id).session(session);
      if (!app) throw appErr(404, 'APPLICATION_NOT_FOUND', 'Application not found.');

      assertWorkflowTransition({ app, toState: 'HANDED_OVER', actorRole: req.user.role });

      const year = new Date().getUTCFullYear();
      const permitNumber = `SWD-DEPOT-${year}-${crypto.randomInt(1000, 9999)}`;

      const depotDoc = await createOfficialPdfDocument({
        applicationId: app._id,
        docType: 'SANDALWOOD_DEPOT_RECEIPT_PDF',
        stage: 'HANDED_OVER',
        issuedByRole: req.user.role,
        issuedByUserId: req.user._id,
        issuedByName: req.user.name,
        filenamePrefix: `sandalwood-${permitNumber}`,
        title: 'FOREST DEPARTMENT SANDALWOOD DEPOT RECEIPT',
        subtitle: `Receipt No: ${permitNumber} | File: ${app.acknowledgmentNumber}`,
        lines: [
          { label: 'Depot Receipt No.', value: permitNumber },
          { label: 'Receiving Depot', value: parsed.data.depotName },
          { label: 'Origin Parcel', value: `${app.surveyNumber}, ${app.village}` },
          { label: 'Order Reference', value: app.orderNumber || 'N/A' },
          { label: 'Receiving Official', value: `${req.user.name} (${req.user.role})` },
          { label: 'Remarks', value: parsed.data.remarks },
        ],
        session,
      });

      const [handover] = await TransitPermit.create(
        [
          {
            permitType: 'SANDALWOOD_HANDOVER',
            permitNumber,
            applicationId: app._id,
            formType: 'Sandalwood Government Depot Custody Receipt',
            depotName: parsed.data.depotName,
            pdfDocId: depotDoc._id,
            issuedBy: req.user._id,
            issuedByName: req.user.name,
          },
        ],
        { session }
      );

      const prevState = app.state;
      app.state = 'HANDED_OVER';
      pushTimeline(app, {
        stage: 'STAGE_6_SANDALWOOD_HANDOVER',
        fromState: prevState,
        toState: 'HANDED_OVER',
        user: req.user,
        action: 'HANDED_OVER_TO_FOREST_DEPOT',
        reason: `Depot receipt ${permitNumber} at ${parsed.data.depotName}`,
        documentIds: [depotDoc._id],
      });
      await app.save({ session });

      await recordAudit(
        {
          actorId: req.user._id,
          actorRole: req.user.role,
          actorName: req.user.name,
          action: 'SANDALWOOD_HANDOVER_RECORDED',
          entityType: 'TransitPermit',
          entityId: permitNumber,
          fromState: prevState,
          toState: 'HANDED_OVER',
          ipAddress: req.ip,
          details: `Recorded Sandalwood handover ${permitNumber} at ${parsed.data.depotName}`,
        },
        session
      );

      return { application: app, transitPermit: handover, depotDoc };
    });

    return ok(res, result);
  })
);

// Move from TRANSIT_ISSUED / HANDED_OVER to REPLANTING_MONITORING + Submit & Verify 3/6/12m Checks + Close
router.post(
  '/:id/replanting/start',
  requireAuth,
  asyncHandler(async (req, res) => {
    const result = await runInTransaction(async (session) => {
      const app = await Application.findById(req.params.id).session(session);
      if (!app) throw appErr(404, 'APPLICATION_NOT_FOUND', 'Application not found.');
      assertWorkflowTransition({ app, toState: 'REPLANTING_MONITORING', actorRole: req.user.role });

      const prevState = app.state;
      app.state = 'REPLANTING_MONITORING';
      pushTimeline(app, {
        stage: 'STAGE_6_REPLANTING_START',
        fromState: prevState,
        toState: 'REPLANTING_MONITORING',
        user: req.user,
        action: 'REPLANTING_MONITORING_STARTED',
        reason: '3, 6, and 12 month sapling survival reminders activated.',
      });
      await app.save({ session });
      return { application: app };
    });
    return ok(res, result);
  })
);

router.post(
  '/:id/replanting/submit',
  requireAuth,
  requireRole('APPLICANT', 'LANDOWNER'),
  asyncHandler(async (req, res) => {
    const schema = z.object({
      monthInterval: z.coerce.number().int().refine((v) => [3, 6, 12].includes(v)),
      survivalCount: z.coerce.number().int().min(0),
      photoUrl: z.string().optional().default('/uploads/replanting-sample.jpg'),
      lat: z.coerce.number().optional(),
      lng: z.coerce.number().optional(),
      remarks: z.string().optional().default(''),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return fail(res, 400, 'VALIDATION_ERROR', parsed.error.issues[0]?.message || 'Invalid replanting submission.');
    }

    const result = await runInTransaction(async (session) => {
      const app = await Application.findById(req.params.id).session(session);
      if (!app) throw appErr(404, 'APPLICATION_NOT_FOUND', 'Application not found.');
      if (['TRANSIT_ISSUED', 'HANDED_OVER'].includes(app.state)) {
        app.state = 'REPLANTING_MONITORING';
        await app.save({ session });
      }
      if (app.state !== 'REPLANTING_MONITORING') {
        throw appErr(400, 'INVALID_STAGE', `Replanting photo upload requires REPLANTING_MONITORING (got ${app.state}).`);
      }

      const tracker = await ReplantingCheck.findOne({ applicationId: app._id }).session(session);
      if (!tracker) throw appErr(404, 'TRACKER_NOT_FOUND', 'Replanting tracker missing.');

      const check = tracker.checks.find((c) => c.monthInterval === parsed.data.monthInterval);
      if (!check) throw appErr(404, 'CHECK_INTERVAL_NOT_FOUND', 'Month interval not found.');

      check.status = 'SUBMITTED';
      check.survivalCount = parsed.data.survivalCount;
      check.photoUrl = parsed.data.photoUrl;
      check.lat = parsed.data.lat;
      check.lng = parsed.data.lng;
      check.remarks = parsed.data.remarks;
      check.submittedAt = new Date();
      await tracker.save({ session });

      await recordAudit(
        {
          actorId: req.user._id,
          actorRole: req.user.role,
          actorName: req.user.name,
          action: 'REPLANTING_PHOTO_SUBMITTED',
          entityType: 'ReplantingCheck',
          entityId: app.acknowledgmentNumber || String(app._id),
          ipAddress: req.ip,
          details: `${parsed.data.monthInterval}-month check submitted: ${parsed.data.survivalCount} surviving saplings`,
        },
        session
      );

      return { replantingCheck: tracker, application: app };
    });

    return ok(res, result);
  })
);

router.post(
  '/:id/replanting/verify',
  requireAuth,
  requireRole('FRO', 'DFO'),
  asyncHandler(async (req, res) => {
    const schema = z.object({
      monthInterval: z.coerce.number().int().refine((v) => [3, 6, 12].includes(v)),
      remarks: z.string().optional().default('Verified in field'),
      releaseDepositAndClose: z.boolean().optional().default(false),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return fail(res, 400, 'VALIDATION_ERROR', 'Invalid replanting verification payload.');
    }

    const result = await runInTransaction(async (session) => {
      const app = await Application.findById(req.params.id).session(session);
      if (!app) throw appErr(404, 'APPLICATION_NOT_FOUND', 'Application not found.');
      if (['TRANSIT_ISSUED', 'HANDED_OVER'].includes(app.state)) {
        app.state = 'REPLANTING_MONITORING';
      }

      const tracker = await ReplantingCheck.findOne({ applicationId: app._id }).session(session);
      if (!tracker) throw appErr(404, 'TRACKER_NOT_FOUND', 'Replanting tracker missing.');

      const check = tracker.checks.find((c) => c.monthInterval === parsed.data.monthInterval);
      if (!check) throw appErr(404, 'CHECK_NOT_FOUND', 'Check interval missing.');

      check.status = 'VERIFIED';
      check.remarks = parsed.data.remarks;
      check.verifiedBy = req.user._id;
      check.verifiedAt = new Date();

      if (parsed.data.releaseDepositAndClose) {
        assertWorkflowTransition({ app, toState: 'CLOSED', actorRole: req.user.role });
        tracker.depositReleased = true;
        tracker.depositReleasedAt = new Date();
        const prevState = app.state;
        app.state = 'CLOSED';
        app.closedAt = new Date();
        pushTimeline(app, {
          stage: 'STAGE_6_CLOSED',
          fromState: prevState,
          toState: 'CLOSED',
          user: req.user,
          action: 'DEPOSIT_RELEASED_FILE_CLOSED',
          reason: `Verified ${parsed.data.monthInterval}-month replanting; deposit INR ${tracker.securityDepositInr} released.`,
        });
      }

      await tracker.save({ session });
      await app.save({ session });

      await recordAudit(
        {
          actorId: req.user._id,
          actorRole: req.user.role,
          actorName: req.user.name,
          action: parsed.data.releaseDepositAndClose ? 'FILE_CLOSED' : 'REPLANTING_VERIFIED',
          entityType: 'Application',
          entityId: app.acknowledgmentNumber || String(app._id),
          toState: app.state,
          reason: parsed.data.remarks,
          ipAddress: req.ip,
          details: `Verified ${parsed.data.monthInterval}m replanting; state=${app.state}`,
        },
        session
      );

      return { application: app, replantingCheck: tracker };
    });

    return ok(res, result);
  })
);

// ---------- SUB_COLLECTOR OVERSIGHT COMMENT / ESCALATION (Read-Only on workflow decisions) ----------
router.post(
  '/:id/oversight-comment',
  requireAuth,
  requireRole('SUB_COLLECTOR'),
  asyncHandler(async (req, res) => {
    const schema = z.object({
      comment: z.string().min(3),
      escalated: z.boolean().optional().default(false),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return fail(res, 400, 'VALIDATION_ERROR', 'Comment text required.');
    }

    const result = await runInTransaction(async (session) => {
      const app = await Application.findById(req.params.id).session(session);
      if (!app) throw appErr(404, 'APPLICATION_NOT_FOUND', 'Application not found.');

      app.oversightComments.push({
        actorId: req.user._id,
        actorName: req.user.name,
        actorRole: req.user.role,
        comment: parsed.data.comment,
        escalated: parsed.data.escalated,
      });

      pushTimeline(app, {
        stage: 'OVERSIGHT',
        fromState: app.state,
        toState: app.state,
        user: req.user,
        action: parsed.data.escalated ? 'SUB_COLLECTOR_ESCALATION' : 'SUB_COLLECTOR_COMMENT',
        reason: parsed.data.comment,
      });

      await app.save({ session });

      await recordAudit(
        {
          actorId: req.user._id,
          actorRole: req.user.role,
          actorName: req.user.name,
          action: parsed.data.escalated ? 'SUB_COLLECTOR_ESCALATION' : 'SUB_COLLECTOR_COMMENT',
          entityType: 'Application',
          entityId: app.acknowledgmentNumber || String(app._id),
          reason: parsed.data.comment,
          ipAddress: req.ip,
          details: `Sub-Collector oversight note (escalated=${parsed.data.escalated})`,
        },
        session
      );

      return { application: app };
    });

    return ok(res, result);
  })
);

// ---------- Document Versioned Correction Upload (Admin explicitly excluded) ----------
router.post(
  '/:id/documents',
  requireAuth,
  asyncHandler(async (req, res) => {
    if (req.user.role === 'ADMIN') {
      return fail(res, 403, 'ADMIN_CANNOT_ACT_ON_FILE', 'ADMIN cannot alter or attach documents to permit files.');
    }
    if (req.user.role === 'SUB_COLLECTOR') {
      return fail(res, 403, 'SUB_COLLECTOR_READ_ONLY', 'SUB_COLLECTOR is read-only on files (use oversight-comment).');
    }

    const schema = z.object({
      docType: z.string().min(2),
      stage: z.string().min(2),
      fileUrl: z.string().min(2),
      correctionReason: z.string().optional().default(''),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return fail(res, 400, 'VALIDATION_ERROR', 'docType, stage, and fileUrl are required.');
    }

    const doc = await runInTransaction(async (session) => {
      const app = await Application.findById(req.params.id).session(session);
      if (!app) throw appErr(404, 'APPLICATION_NOT_FOUND', 'Application not found.');

      const lockedExists = await Document.findOne({
        applicationId: app._id,
        docType: parsed.data.docType,
        stageLocked: true,
      }).session(session);

      if (lockedExists && !parsed.data.correctionReason.trim()) {
        throw appErr(
          400,
          'STAGE_LOCKED_CORRECTION_REASON',
          `Document ${parsed.data.docType} is stage-locked; a correctionReason is required to issue a new version.`
        );
      }

      return createVersionedDocument({
        applicationId: app._id,
        docType: parsed.data.docType,
        stage: parsed.data.stage,
        user: req.user,
        fileUrl: parsed.data.fileUrl,
        correctionReason: parsed.data.correctionReason,
        stageLocked: Boolean(lockedExists),
        session,
      });
    });

    return ok(res, { document: doc }, 201);
  })
);

export default router;
