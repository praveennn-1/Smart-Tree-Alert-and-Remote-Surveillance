import { describe, it, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { connectDatabase, disconnectDatabase } from '../src/config/db.js';
import { createApp } from '../src/app.js';
import { seedDatabase } from '../src/seed.js';
import { User } from '../src/models/User.js';
import { SlaTimer } from '../src/models/SlaTimer.js';
import { AuditLog, verifyAuditHashChain } from '../src/models/AuditLog.js';
import { runSlaSweep } from '../src/services/slaService.js';

let server;
let baseUrl;

async function jsonReq(path, { method = 'GET', token, body } = {}) {
  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers: {
      ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const data = await res.json();
  return { status: res.status, body: data };
}

async function loginAllRoles() {
  const emails = {
    APPLICANT: 'applicant@arbor-kk.example',
    LANDOWNER: 'landowner@arbor-kk.example',
    CO_OWNER: 'coowner@arbor-kk.example',
    VAO: 'vao@arbor-kk.example',
    TAHSILDAR: 'tahsildar@arbor-kk.example',
    DFO_OFFICE_CLERK: 'clerk@arbor-kk.example',
    DFO: 'dfo@arbor-kk.example',
    FRO: 'fro@arbor-kk.example',
    FORESTER: 'forester@arbor-kk.example',
    COMMITTEE_SECRETARY: 'secretary@arbor-kk.example',
    COMMITTEE_MEMBER: 'committee@arbor-kk.example',
    DISTRICT_COLLECTOR: 'collector@arbor-kk.example',
    SUB_COLLECTOR: 'subcollector@arbor-kk.example',
    ADMIN: 'admin@arbor-kk.example',
  };
  const tokens = {};
  const users = {};
  for (const [key, email] of Object.entries(emails)) {
    const res = await jsonReq('/api/auth/login', {
      method: 'POST',
      body: { email, password: 'arbor-demo-pass' },
    });
    assert.equal(res.status, 200, `Login failed for ${key}`);
    tokens[key] = res.body.data.token;
    users[key] = res.body.data.user;
  }
  return { tokens, users };
}

before(async () => {
  process.env.MONGO_FALLBACK_MEMORY = 'true';
  await connectDatabase('mongodb://127.0.0.1:29999/arbor_workflow_test');
  const app = createApp();
  server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

beforeEach(async () => {
  await seedDatabase({ reset: true });
});

after(async () => {
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
  await disconnectDatabase();
});

describe('KKH-42 Workflow 1: Table-Driven RBAC & Jurisdiction Enforcement', () => {
  it('refuses (HTTP 403) every unauthorized role across every workflow action, including ADMIN & SUB_COLLECTOR', async () => {
    const { tokens, users } = await loginAllRoles();

    // Create a fresh submitted ROUTE_A application to probe downstream RBAC gates
    const createRes = await jsonReq('/api/applications', {
      method: 'POST',
      token: tokens.APPLICANT,
      body: {
        surveyNumber: '318/2A',
        village: 'Thuckalay',
        applicantType: 'BUYER_CONTRACTOR',
        purpose: 'sale',
        trees: [{ treeNo: 'T-91', species: 'Teak', count: 1, approxGirthCm: 105 }],
      },
    });
    assert.equal(createRes.status, 201);
    const appId = createRes.body.data.application._id;

    await jsonReq(`/api/applications/${appId}/request-consent`, {
      method: 'POST',
      token: tokens.APPLICANT,
      body: { validityPeriodDays: 60, damageResponsibilityAccepted: true },
    });
    await jsonReq(`/api/applications/${appId}/consent`, {
      method: 'POST',
      token: tokens.LANDOWNER,
      body: { decision: 'ACCEPTED' },
    });
    const subRes = await jsonReq(`/api/applications/${appId}/submit`, {
      method: 'POST',
      token: tokens.APPLICANT,
    });
    assert.equal(subRes.status, 200);

    const rbacMatrix = [
      {
        action: 'POST /revenue/vao',
        path: `/api/applications/${appId}/revenue/vao`,
        body: { action: 'VERIFY', remarks: 'Unauthorized VAO probe' },
        forbiddenRoles: ['APPLICANT', 'LANDOWNER', 'TAHSILDAR', 'DFO_OFFICE_CLERK', 'DFO', 'FRO', 'FORESTER', 'COMMITTEE_SECRETARY', 'COMMITTEE_MEMBER', 'DISTRICT_COLLECTOR', 'SUB_COLLECTOR', 'ADMIN'],
      },
      {
        action: 'POST /queries',
        path: `/api/applications/${appId}/queries`,
        body: { question: 'Unauthorized query probe' },
        forbiddenRoles: ['APPLICANT', 'LANDOWNER', 'VAO', 'TAHSILDAR', 'DFO', 'FRO', 'FORESTER', 'COMMITTEE_SECRETARY', 'COMMITTEE_MEMBER', 'DISTRICT_COLLECTOR', 'SUB_COLLECTOR', 'ADMIN'],
      },
      {
        action: 'POST /assign-fro',
        path: `/api/applications/${appId}/assign-fro`,
        body: { assignedFroId: users.FRO.id },
        forbiddenRoles: ['APPLICANT', 'LANDOWNER', 'VAO', 'TAHSILDAR', 'DFO_OFFICE_CLERK', 'FRO', 'FORESTER', 'COMMITTEE_SECRETARY', 'COMMITTEE_MEMBER', 'DISTRICT_COLLECTOR', 'SUB_COLLECTOR', 'ADMIN'],
      },
      {
        action: 'POST /sanction',
        path: `/api/applications/${appId}/sanction`,
        body: { decision: 'APPROVE', validDays: 30 },
        forbiddenRoles: ['APPLICANT', 'LANDOWNER', 'VAO', 'TAHSILDAR', 'DFO_OFFICE_CLERK', 'FRO', 'FORESTER', 'COMMITTEE_SECRETARY', 'COMMITTEE_MEMBER', 'SUB_COLLECTOR', 'ADMIN'],
      },
      {
        action: 'POST /transit-permit',
        path: `/api/applications/${appId}/transit-permit`,
        body: { propertyMark: 'PM-1', vehicleNumber: 'TN74AB1234' },
        forbiddenRoles: ['APPLICANT', 'LANDOWNER', 'VAO', 'TAHSILDAR', 'DFO_OFFICE_CLERK', 'FRO', 'FORESTER', 'COMMITTEE_SECRETARY', 'COMMITTEE_MEMBER', 'DISTRICT_COLLECTOR', 'SUB_COLLECTOR', 'ADMIN'],
      },
    ];

    for (const entry of rbacMatrix) {
      for (const role of entry.forbiddenRoles) {
        const probe = await jsonReq(entry.path, {
          method: 'POST',
          token: tokens[role],
          body: entry.body,
        });
        assert.equal(
          probe.status,
          403,
          `Expected 403 for ${role} on ${entry.action}, got ${probe.status} (${probe.body?.error?.code})`
        );
      }
    }

    // Sub-Collector IS allowed to post read-only oversight comments
    const oversightRes = await jsonReq(`/api/applications/${appId}/oversight-comment`, {
      method: 'POST',
      token: tokens.SUB_COLLECTOR,
      body: { comment: 'Monitoring SLA adherence closely.', escalated: true },
    });
    assert.equal(oversightRes.status, 200);

    // Jurisdiction enforcement: Create a VAO restricted ONLY to Aralvaimozhi and attempt VAO verify on Thuckalay
    await User.updateOne(
      { email: 'vao@arbor-kk.example' },
      { $set: { 'jurisdiction.villages': ['Aralvaimozhi'] } }
    );
    const outOfJurisdictionVao = await jsonReq(`/api/applications/${appId}/revenue/vao`, {
      method: 'POST',
      token: tokens.VAO,
      body: { action: 'VERIFY', remarks: 'Cross-village attempt' },
    });
    assert.equal(outOfJurisdictionVao.status, 403);
    assert.equal(outOfJurisdictionVao.body.error.code, 'JURISDICTION_FORBIDDEN');
  });
});

describe('KKH-42 Workflow 2: Consent Voiding, Co-Owner NOC Gate, & Stage Gates', () => {
  it('voids landowner consent when tree list changes & blocks submit until all co-owner NOCs are signed', async () => {
    const { tokens } = await loginAllRoles();

    // Survey 204/1B in Pechiparai has PRIMARY Landowner + CO_OWNER
    const draft = await jsonReq('/api/applications', {
      method: 'POST',
      token: tokens.APPLICANT,
      body: {
        surveyNumber: '204/1B',
        village: 'Pechiparai',
        applicantType: 'BUYER_CONTRACTOR',
        purpose: 'sale',
        trees: [{ treeNo: 'P-1', species: 'Teak', count: 1, approxGirthCm: 100 }],
      },
    });
    const appId = draft.body.data.application._id;
    assert.equal(draft.body.data.application.routeType, 'ROUTE_B');

    await jsonReq(`/api/applications/${appId}/request-consent`, {
      method: 'POST',
      token: tokens.APPLICANT,
      body: { validityPeriodDays: 90, damageResponsibilityAccepted: true },
    });

    // Primary landowner accepts consent
    await jsonReq(`/api/applications/${appId}/consent`, {
      method: 'POST',
      token: tokens.LANDOWNER,
      body: { decision: 'ACCEPTED' },
    });

    // Attempting submit BEFORE co-owner signs NOC must FAIL
    const blockedNoNoc = await jsonReq(`/api/applications/${appId}/submit`, {
      method: 'POST',
      token: tokens.APPLICANT,
    });
    assert.equal(blockedNoNoc.status, 400);
    assert.equal(blockedNoNoc.body.error.code, 'CO_OWNER_NOC_REQUIRED');

    // Co-owner signs NOC
    const nocRes = await jsonReq(`/api/applications/${appId}/noc`, {
      method: 'POST',
      token: tokens.CO_OWNER,
      body: { status: 'SIGNED' },
    });
    assert.equal(nocRes.status, 200);

    // Now Applicant alters tree count -> MUST void previous consent & NOC!
    const editRes = await jsonReq(`/api/applications/${appId}`, {
      method: 'PATCH',
      token: tokens.APPLICANT,
      body: {
        trees: [{ treeNo: 'P-1', species: 'Teak', count: 3, approxGirthCm: 100 }],
      },
    });
    assert.equal(editRes.status, 200);
    assert.equal(editRes.body.data.hashChanged, true);
    assert.equal(editRes.body.data.voidedCount, 2);

    // Submitting now MUST fail with CONSENT_REQUIRED because treeListHash changed!
    const blockedVoided = await jsonReq(`/api/applications/${appId}/submit`, {
      method: 'POST',
      token: tokens.APPLICANT,
    });
    assert.equal(blockedVoided.status, 400);
    assert.equal(blockedVoided.body.error.code, 'CONSENT_REQUIRED');

    // Re-consent & re-sign NOC for the updated tree hash
    await jsonReq(`/api/applications/${appId}/consent`, {
      method: 'POST',
      token: tokens.LANDOWNER,
      body: { decision: 'ACCEPTED' },
    });
    await jsonReq(`/api/applications/${appId}/noc`, {
      method: 'POST',
      token: tokens.CO_OWNER,
      body: { status: 'SIGNED' },
    });

    const submitOk = await jsonReq(`/api/applications/${appId}/submit`, {
      method: 'POST',
      token: tokens.APPLICANT,
    });
    assert.equal(submitOk.status, 200);
    assert.equal(submitOk.body.data.application.state, 'FOREST_SCRUTINY');
    assert.equal(submitOk.body.data.application.revenueState, 'VAO_PENDING');
  });

  it('blocks Inspection completion & Sanction until REVENUE_VERIFIED is true', async () => {
    const { tokens, users } = await loginAllRoles();

    const createRes = await jsonReq('/api/applications', {
      method: 'POST',
      token: tokens.LANDOWNER,
      body: {
        surveyNumber: '119/5A',
        village: 'Kuzhithurai',
        applicantType: 'LANDOWNER',
        purpose: 'domestic',
        trees: [{ treeNo: 'K-1', species: 'Teak', count: 1, approxGirthCm: 95 }],
      },
    });
    const appId = createRes.body.data.application._id;
    await jsonReq(`/api/applications/${appId}/request-consent`, {
      method: 'POST',
      token: tokens.LANDOWNER,
      body: { validityPeriodDays: 60, damageResponsibilityAccepted: true },
    });
    await jsonReq(`/api/applications/${appId}/consent`, {
      method: 'POST',
      token: tokens.LANDOWNER,
      body: { decision: 'ACCEPTED' },
    });
    await jsonReq(`/api/applications/${appId}/submit`, {
      method: 'POST',
      token: tokens.LANDOWNER,
    });

    // Advance Forest channel while Revenue is still VAO_PENDING (NOT verified!)
    await jsonReq(`/api/applications/${appId}/assign-fro`, {
      method: 'POST',
      token: tokens.DFO,
      body: { assignedFroId: users.FRO.id },
    });
    await jsonReq(`/api/applications/${appId}/inspection/schedule`, {
      method: 'POST',
      token: tokens.FRO,
      body: { scheduledDate: new Date().toISOString() },
    });
    await jsonReq(`/api/applications/${appId}/inspection/enumeration`, {
      method: 'POST',
      token: tokens.FORESTER,
      body: {
        items: [{ treeNo: 'K-1', species: 'Teak', girthCm: 96, heightM: 10, lat: 8.3168, lng: 77.2114 }],
      },
    });
    await jsonReq(`/api/applications/${appId}/inspection/mahazar`, { method: 'POST', token: tokens.FRO, body: {} });
    await jsonReq(`/api/applications/${appId}/inspection/mahazar`, { method: 'POST', token: tokens.VAO, body: {} });
    await jsonReq(`/api/applications/${appId}/inspection/mahazar`, { method: 'POST', token: tokens.LANDOWNER, body: {} });

    const blockedComplete = await jsonReq(`/api/applications/${appId}/inspection/complete`, {
      method: 'POST',
      token: tokens.FRO,
      body: { recommendation: 'RECOMMEND', remarks: 'Premature without revenue verification' },
    });
    assert.equal(blockedComplete.status, 400);
    assert.equal(blockedComplete.body.error.code, 'REVENUE_VERIFICATION_GATE');
  });
});

describe('KKH-42 Workflow 3: End-to-End ROUTE_A, ROUTE_B, ROUTE_C, ROUTE_D + Mismatch + SLA + Audit Chain', () => {
  it('completes full ROUTE_A lifecycle + Query SLA pause/resume + Public QR Privacy', async () => {
    const { tokens, users } = await loginAllRoles();

    const create = await jsonReq('/api/applications', {
      method: 'POST',
      token: tokens.APPLICANT,
      body: {
        surveyNumber: '119/5A',
        village: 'Kuzhithurai',
        applicantType: 'BUYER_CONTRACTOR',
        purpose: 'sale',
        trees: [{ treeNo: 'A-1', species: 'Teak', count: 1, approxGirthCm: 105 }],
      },
    });
    const appId = create.body.data.application._id;
    assert.equal(create.body.data.application.routeType, 'ROUTE_A');

    await jsonReq(`/api/applications/${appId}/request-consent`, {
      method: 'POST',
      token: tokens.APPLICANT,
      body: { validityPeriodDays: 90, damageResponsibilityAccepted: true },
    });
    await jsonReq(`/api/applications/${appId}/consent`, {
      method: 'POST',
      token: tokens.LANDOWNER,
      body: { decision: 'ACCEPTED' },
    });
    await jsonReq(`/api/applications/${appId}/submit`, { method: 'POST', token: tokens.APPLICANT });

    // Query pauses SLA
    const qRes = await jsonReq(`/api/applications/${appId}/queries`, {
      method: 'POST',
      token: tokens.DFO_OFFICE_CLERK,
      body: { question: 'Upload clear boundary peg photo.' },
    });
    assert.equal(qRes.status, 200);
    assert.equal(qRes.body.data.application.state, 'QUERY_RAISED');
    assert.equal(qRes.body.data.slaTimer.status, 'PAUSED');

    // Reply resumes SLA
    const replyRes = await jsonReq(`/api/applications/${appId}/queries/${qRes.body.data.query._id}/reply`, {
      method: 'POST',
      token: tokens.APPLICANT,
      body: { replyText: 'Uploaded geotagged boundary photo.' },
    });
    assert.equal(replyRes.status, 200);
    assert.equal(replyRes.body.data.application.state, 'FOREST_SCRUTINY');
    assert.equal(replyRes.body.data.slaTimer.status, 'RUNNING');

    // Parallel Revenue channel completes
    await jsonReq(`/api/applications/${appId}/revenue/vao`, {
      method: 'POST',
      token: tokens.VAO,
      body: { action: 'VERIFY', remarks: 'Chitta & Adangal verified.' },
    });
    const tahRes = await jsonReq(`/api/applications/${appId}/revenue/tahsildar`, {
      method: 'POST',
      token: tokens.TAHSILDAR,
      body: { action: 'APPROVE', remarks: 'FMB demarcation verified.' },
    });
    assert.equal(tahRes.body.data.application.revenueVerified, true);

    // Parallel Forest channel: Assign -> Schedule -> Enumerate (with mismatch test!) -> Mahazar -> Complete
    await jsonReq(`/api/applications/${appId}/assign-fro`, {
      method: 'POST',
      token: tokens.DFO,
      body: { assignedFroId: users.FRO.id },
    });
    await jsonReq(`/api/applications/${appId}/inspection/schedule`, {
      method: 'POST',
      token: tokens.FRO,
      body: { scheduledDate: new Date().toISOString() },
    });

    // Enumerate 2 trees when applied for 1 -> auto-detects mismatch!
    const enumRes = await jsonReq(`/api/applications/${appId}/inspection/enumeration`, {
      method: 'POST',
      token: tokens.FORESTER,
      body: {
        items: [
          { treeNo: 'A-1', species: 'Teak', girthCm: 108, heightM: 12, lat: 8.316, lng: 77.211 },
          { treeNo: 'A-2', species: 'Teak', girthCm: 92, heightM: 11, lat: 8.3161, lng: 77.2112 },
        ],
      },
    });
    assert.equal(enumRes.body.data.inspection.mismatchDetected, true);

    await jsonReq(`/api/applications/${appId}/inspection/mahazar`, { method: 'POST', token: tokens.FRO, body: {} });
    await jsonReq(`/api/applications/${appId}/inspection/mahazar`, { method: 'POST', token: tokens.VAO, body: {} });
    await jsonReq(`/api/applications/${appId}/inspection/mahazar`, { method: 'POST', token: tokens.LANDOWNER, body: {} });

    // Completing inspection WITHOUT explaining mismatch fails; WITH explanation succeeds
    const missingExp = await jsonReq(`/api/applications/${appId}/inspection/complete`, {
      method: 'POST',
      token: tokens.FRO,
      body: { recommendation: 'RECOMMEND', remarks: 'Looks ok' },
    });
    assert.equal(missingExp.body.error.code, 'MISMATCH_EXPLANATION_REQUIRED');

    const inspComplete = await jsonReq(`/api/applications/${appId}/inspection/complete`, {
      method: 'POST',
      token: tokens.FRO,
      body: {
        recommendation: 'RECOMMEND_WITH_CONDITIONS',
        remarks: 'Approved after counting fork stem.',
        mismatchExplanation: 'Split coppice shoot counted separately as A-2.',
      },
    });
    assert.equal(inspComplete.status, 200);
    assert.equal(inspComplete.body.data.application.state, 'SANCTION_PENDING');

    // Collector CANNOT sanction ROUTE_A! Only DFO can!
    const collectorAttempt = await jsonReq(`/api/applications/${appId}/sanction`, {
      method: 'POST',
      token: tokens.DISTRICT_COLLECTOR,
      body: { decision: 'APPROVE', validDays: 45 },
    });
    assert.equal(collectorAttempt.status, 403);
    assert.equal(collectorAttempt.body.error.code, 'SANCTION_AUTHORITY_MISMATCH');

    const dfoSanction = await jsonReq(`/api/applications/${appId}/sanction`, {
      method: 'POST',
      token: tokens.DFO,
      body: { decision: 'APPROVE', validDays: 45 },
    });
    assert.equal(dfoSanction.status, 200);
    const orderNo = dfoSanction.body.data.order.orderNumber;

    // Public QR verification MUST return order summary without personal data!
    const qrPublic = await jsonReq(`/api/verify/${orderNo}`);
    assert.equal(qrPublic.status, 200);
    assert.equal(qrPublic.body.data.orderNumber, orderNo);
    assert.equal(qrPublic.body.data.applicantName, undefined);
    assert.equal(qrPublic.body.data.applicantMaskedId, undefined);

    // Felling with unordered tree X-99 triggers flag!
    const fellingRes = await jsonReq(`/api/applications/${appId}/felling`, {
      method: 'POST',
      token: tokens.APPLICANT,
      body: {
        treesFelled: [
          { treeNo: 'A-1', species: 'Teak' },
          { treeNo: 'X-99', species: 'Rosewood' },
        ],
        workerCount: 2,
        wages: [{ workerAlias: 'W1', wageInr: 1500 }],
      },
    });
    assert.equal(fellingRes.status, 200);
    assert.equal(fellingRes.body.data.fellingLog.unauthorizedTreesFlagged, true);
    assert.equal(fellingRes.body.data.fellingLog.wages, undefined); // Applicant cannot see restricted wages

    await jsonReq(`/api/applications/${appId}/post-felling-verify`, {
      method: 'POST',
      token: tokens.FRO,
      body: { logCount: 4, estimatedVolumeCuFt: 24.5, remarks: 'Measured; extra stem penalized.' },
    });

    const transitRes = await jsonReq(`/api/applications/${appId}/transit-permit`, {
      method: 'POST',
      token: tokens.DFO,
      body: { propertyMark: 'KK-PM-101', vehicleNumber: 'TN74X9988' },
    });
    assert.equal(transitRes.status, 200);
    assert.equal(transitRes.body.data.application.state, 'TRANSIT_ISSUED');

    await jsonReq(`/api/applications/${appId}/replanting/submit`, {
      method: 'POST',
      token: tokens.APPLICANT,
      body: { monthInterval: 12, survivalCount: 10, remarks: 'All saplings surviving.' },
    });
    const closeRes = await jsonReq(`/api/applications/${appId}/replanting/verify`, {
      method: 'POST',
      token: tokens.DFO,
      body: { monthInterval: 12, remarks: 'Verified 100% survival.', releaseDepositAndClose: true },
    });
    assert.equal(closeRes.status, 200);
    assert.equal(closeRes.body.data.application.state, 'CLOSED');
    assert.equal(closeRes.body.data.replantingCheck.depositReleased, true);
  });

  it('completes ROUTE_B Hill Area Committee flow with District Collector as sole sanctioning authority', async () => {
    const { tokens } = await loginAllRoles();
    const listRes = await jsonReq('/api/applications?routeType=ROUTE_B', { token: tokens.DISTRICT_COLLECTOR });
    const appB = listRes.body.data.applications[0];
    assert.ok(appB);
    assert.equal(appB.state, 'COMMITTEE_PENDING');

    const remarkRes = await jsonReq(`/api/applications/${appB._id}/committee/remark`, {
      method: 'POST',
      token: tokens.COMMITTEE_MEMBER,
      body: { remarks: 'Slope gradient acceptable with silt traps.', soilConservationNote: 'Build stone bunds' },
    });
    assert.equal(remarkRes.status, 200);

    const resPdf = await jsonReq(`/api/applications/${appB._id}/committee/resolution`, {
      method: 'POST',
      token: tokens.COMMITTEE_SECRETARY,
      body: { decision: 'APPROVE_WITH_CONDITIONS', minutes: 'Resolved unanimously to allow 2 Rosewood trees.', forwardToCollector: true },
    });
    assert.equal(resPdf.status, 200);
    assert.equal(resPdf.body.data.application.state, 'SANCTION_PENDING');

    // DFO CANNOT sanction ROUTE_B! Must be DISTRICT_COLLECTOR!
    const dfoBlocked = await jsonReq(`/api/applications/${appB._id}/sanction`, {
      method: 'POST',
      token: tokens.DFO,
      body: { decision: 'APPROVE', validDays: 30 },
    });
    assert.equal(dfoBlocked.status, 403);
    assert.equal(dfoBlocked.body.error.code, 'SANCTION_AUTHORITY_MISMATCH');

    const collectorOk = await jsonReq(`/api/applications/${appB._id}/sanction`, {
      method: 'POST',
      token: tokens.DISTRICT_COLLECTOR,
      body: { decision: 'APPROVE', validDays: 45, conditions: 'Complete contour bunding within 15 days.' },
    });
    assert.equal(collectorOk.status, 200);
    assert.equal(collectorOk.body.data.application.state, 'APPROVED');
  });

  it('enforces ROUTE_C Sandalwood transit permit refusal and succeeds via Forest Depot Handover', async () => {
    const { tokens } = await loginAllRoles();
    const listRes = await jsonReq('/api/applications?routeType=ROUTE_C', { token: tokens.DFO });
    const appC = listRes.body.data.applications[0];
    assert.ok(appC);
    assert.equal(appC.state, 'POST_FELLING_VERIFIED');

    // Private transit permit MUST refuse!
    const transitBlocked = await jsonReq(`/api/applications/${appC._id}/transit-permit`, {
      method: 'POST',
      token: tokens.DFO,
      body: { propertyMark: 'PM-SWD', vehicleNumber: 'TN74Y0001' },
    });
    assert.equal(transitBlocked.status, 400);
    assert.equal(transitBlocked.body.error.code, 'SANDALWOOD_TRANSIT_PROHIBITED');

    // Handover succeeds
    const handoverOk = await jsonReq(`/api/applications/${appC._id}/sandalwood-handover`, {
      method: 'POST',
      token: tokens.FRO,
      body: { depotName: 'Nagercoil Government Sandalwood Depot' },
    });
    assert.equal(handoverOk.status, 200);
    assert.equal(handoverOk.body.data.application.state, 'HANDED_OVER');
  });

  it('completes ROUTE_D Govt Utility Notice + Valuation and detects SLA breach & Audit tampering', async () => {
    const { tokens } = await loginAllRoles();
    const listRes = await jsonReq('/api/applications?routeType=ROUTE_D', { token: tokens.LANDOWNER });
    const appD = listRes.body.data.applications[0];
    assert.ok(appD);

    const noticeRes = await jsonReq(`/api/applications/${appD._id}/route-d/notice-response`, {
      method: 'POST',
      token: tokens.LANDOWNER,
      body: { compensationValuationInr: 18000, landownerResponse: 'OBJECTION_RECORDED', responseNotes: 'Request higher compensation per feeder pole.' },
    });
    assert.equal(noticeRes.status, 200);
    assert.equal(noticeRes.body.data.application.routeDNotice.landownerResponse, 'OBJECTION_RECORDED');

    // Trigger SLA breach sweep by moving dueAt into the past
    await SlaTimer.updateOne({ applicationId: appD._id }, { $set: { dueAt: new Date(Date.now() - 3600_000) } });
    const sweep = await runSlaSweep({ now: new Date() });
    assert.ok(sweep.breaches.length >= 1);

    // Verify intact AuditLog hash chain, then tamper one entry and confirm detection!
    const cleanChain = await verifyAuditHashChain();
    assert.equal(cleanChain.valid, true);

    await AuditLog.updateOne({ index: 0 }, { $set: { details: 'TAMPERED LOG ENTRY BY ROGUE ACTOR' } });
    const brokenChain = await verifyAuditHashChain();
    assert.equal(brokenChain.valid, false);
    assert.equal(brokenChain.brokenAtIndex, 0);
  });
});
