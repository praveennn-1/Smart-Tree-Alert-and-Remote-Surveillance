import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import cors from 'cors';
import { REFERENCE_DATA } from './seed.js';
import { getState, saveState, resetState, appendAuditLog } from './store.js';
import { generateSignatureHash, verifyAuditChain } from './cryptoUtils.js';
import { analyzeTreeEvidence, compareLoadVsPermit, SPECIES_PROFILES } from './aiSimulator.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 3001;

app.use(cors());
app.use(express.json({ limit: '15mb' }));

function findApp(id) {
  return getState().applications.find((a) => a.id === id);
}

function workersReadyForApproval(appRecord) {
  if (!Array.isArray(appRecord.workers) || appRecord.workers.length === 0) {
    return { ok: false, reason: 'At least one registered worker is mandatory before final permit approval.' };
  }
  const unsafe = appRecord.workers.filter(
    (w) => !w.safety?.helmet || !w.safety?.firstAid || !w.safety?.insuranceActive
  );
  if (unsafe.length > 0) {
    return {
      ok: false,
      reason: `Safety & insurance checklist incomplete for: ${unsafe.map((u) => u.name).join(', ')} (Helmet, First-Aid & Active Insurance required).`,
    };
  }
  return { ok: true };
}

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', project: 'KKH-42', pilot: "Padmanabhapuram Sub-Collector's Office" });
});

app.get('/api/reference', (_req, res) => {
  res.json({ ...REFERENCE_DATA, speciesProfiles: SPECIES_PROFILES });
});

app.get('/api/applications', (req, res) => {
  const { status, taluk } = req.query;
  let apps = getState().applications;
  if (status && status !== 'ALL') {
    apps = apps.filter((a) => a.status === status);
  }
  if (taluk && taluk !== 'ALL') {
    apps = apps.filter((a) => a.taluk === taluk);
  }
  res.json(apps);
});

app.get('/api/applications/:id', (req, res) => {
  const found = findApp(req.params.id);
  if (!found) return res.status(404).json({ error: 'Application not found' });
  res.json(found);
});

app.post('/api/applications', (req, res) => {
  const state = getState();
  const body = req.body || {};
  const applicantName = String(body.applicantName || '').trim();
  const surveyNumber = String(body.surveyNumber || '').trim();
  if (!applicantName || !body.taluk || !body.village || !surveyNumber) {
    return res.status(400).json({ error: 'Applicant name, taluk, village, and survey number are required.' });
  }

  const maxSuffix = state.applications.reduce((max, a) => {
    const match = /-(\d+)$/.exec(a.id || '');
    return match ? Math.max(max, Number(match[1])) : max;
  }, 100);
  const id = `KKH42-2026-${String(maxSuffix + 1).padStart(4, '0')}`;
  const now = new Date().toISOString();
  const requestedTrees = Array.isArray(body.requestedTrees) && body.requestedTrees.length > 0
    ? body.requestedTrees.map((t) => ({ species: t.species, count: Math.max(1, Number(t.count || 1)) }))
    : [{ species: 'Jackfruit', count: 2 }];

  const photos = Array.isArray(body.photos) ? body.photos : [];
  const aiAnalysis = analyzeTreeEvidence({ photos, requestedTrees });
  const requiresForestClearance =
    Boolean(body.requiresForestClearance) || aiAnalysis.requiresForestClearance;

  const newApp = {
    id,
    createdAt: now,
    applicantCategory: body.applicantCategory || 'Individual Citizen',
    applicantName,
    applicantPhone: body.applicantPhone || '+91 94430 00000',
    applicantEmail: body.applicantEmail || '',
    taluk: body.taluk,
    village: body.village,
    surveyNumber,
    gpsPolygon: body.gpsPolygon || '8.2456° N, 77.3198° E (Auto-Geocoded)',
    reason: body.reason || 'Tree removal request under KKH-42 digital portal.',
    legalDocs: Array.isArray(body.legalDocs) ? body.legalDocs : [],
    requestedTrees,
    photos,
    aiAnalysis,
    requiresForestClearance,
    assignedInspector: null,
    status: 'PENDING_VAO',
    workflowHistory: [
      {
        stage: 'SUBMITTED',
        actorRole: 'Applicant',
        actorName: body.applicantName,
        status: 'COMPLETED',
        remarks: `Submitted via ${body.applicantCategory || 'Individual Citizen'} portal with ${photos.length} geo-tagged photo(s).`,
        timestamp: now,
        signatureHash: generateSignatureHash(applicantName, 'Applicant', id, 'Submitted', now),
      },
    ],
    workers: Array.isArray(body.workers) ? body.workers : [],
    permit: null,
    loadDetails: null,
    loadComparison: null,
    transitPass: null,
    checkPostVerification: null,
    importExport: null,
  };

  state.applications.unshift(newApp);
  appendAuditLog({
    applicationId: id,
    actorRole: 'Applicant',
    actorName: newApp.applicantName,
    action: 'APPLICATION_SUBMITTED',
    details: `New ${newApp.applicantCategory} request submitted for ${requestedTrees.map((t) => `${t.count} ${t.species}`).join(', ')} at ${newApp.village}, ${newApp.taluk}.`,
  });
  saveState();
  res.status(201).json(newApp);
});

app.post('/api/applications/:id/analyze-ai', (req, res) => {
  const appRecord = findApp(req.params.id);
  if (!appRecord) return res.status(404).json({ error: 'Application not found' });

  const photos = Array.isArray(req.body?.photos) ? req.body.photos : appRecord.photos;
  if (Array.isArray(req.body?.photos)) {
    appRecord.photos = photos;
  }
  const analysis = analyzeTreeEvidence({
    photos,
    requestedTrees: appRecord.requestedTrees,
  });
  appRecord.aiAnalysis = analysis;
  if (analysis.requiresForestClearance) {
    appRecord.requiresForestClearance = true;
  }
  appendAuditLog({
    applicationId: appRecord.id,
    actorRole: 'AI Vision Analyzer',
    actorName: 'KKH42-CanopyVision-v2.4',
    action: 'AI_EVIDENCE_ANALYZED',
    details: `Detected ${analysis.detectedTreeCount} tree(s) across ${analysis.photosAnalyzed} photo(s) (${analysis.overallConfidence}% confidence). Advisory only.`,
  });
  saveState();
  res.json(appRecord);
});

app.put('/api/applications/:id/workers', (req, res) => {
  const appRecord = findApp(req.params.id);
  if (!appRecord) return res.status(404).json({ error: 'Application not found' });

  const workers = Array.isArray(req.body?.workers) ? req.body.workers : [];
  appRecord.workers = workers.map((w, idx) => ({
    id: w.id || `WK-${appRecord.id.slice(-3)}-${idx + 1}-${Date.now().toString().slice(-3)}`,
    name: w.name,
    verifiedId: w.verifiedId || 'ESHRAM-PENDING',
    phone: w.phone || '',
    role: w.role || 'Cutter',
    emergencyContact: w.emergencyContact || '',
    safety: {
      helmet: Boolean(w.safety?.helmet),
      harness: Boolean(w.safety?.harness),
      firstAid: Boolean(w.safety?.firstAid),
      insuranceActive: Boolean(w.safety?.insuranceActive),
    },
    attendanceMarked: Boolean(w.attendanceMarked),
    wageAmount: Number(w.wageAmount || 1500),
    dbtStatus: w.dbtStatus || 'Pending',
    dbtRef: w.dbtRef || null,
  }));

  appendAuditLog({
    applicationId: appRecord.id,
    actorRole: req.body?.actorRole || 'Applicant',
    actorName: req.body?.actorName || appRecord.applicantName,
    action: 'WORKER_ROSTER_UPDATED',
    details: `Registered ${appRecord.workers.length} worker(s) with safety & insurance checklist.`,
  });
  saveState();
  res.json(appRecord);
});

app.patch('/api/applications/:id/workers/:workerId/dbt', (req, res) => {
  const appRecord = findApp(req.params.id);
  if (!appRecord) return res.status(404).json({ error: 'Application not found' });

  const worker = appRecord.workers.find((w) => w.id === req.params.workerId);
  if (!worker) return res.status(404).json({ error: 'Worker not found' });

  if (typeof req.body.attendanceMarked === 'boolean') {
    worker.attendanceMarked = req.body.attendanceMarked;
  }
  if (req.body.dbtStatus) {
    worker.dbtStatus = req.body.dbtStatus;
    if (req.body.dbtStatus === 'Credited via PFMS/DBT' && !worker.dbtRef) {
      worker.dbtRef = `PFMS-KK-${crypto.randomInt(100000, 999999)}`;
    }
  }
  if (req.body.wageAmount !== undefined) {
    worker.wageAmount = Number(req.body.wageAmount);
  }

  appendAuditLog({
    applicationId: appRecord.id,
    actorRole: req.body.actorRole || 'Supervisor / Admin',
    actorName: req.body.actorName || 'PFMS Wage Disbursement Gateway',
    action: 'WORKER_DBT_UPDATED',
    details: `Worker ${worker.name}: Attendance=${worker.attendanceMarked ? 'Present' : 'Absent'}, Wage=Rs.${worker.wageAmount}, DBT=${worker.dbtStatus}${worker.dbtRef ? ` (${worker.dbtRef})` : ''}.`,
  });
  saveState();
  res.json(appRecord);
});

app.post('/api/applications/:id/assign-inspector', (req, res) => {
  const appRecord = findApp(req.params.id);
  if (!appRecord) return res.status(404).json({ error: 'Application not found' });

  const pool = REFERENCE_DATA.officials.vao;
  // Anti-collusion preference: prefer cross-zone VAO when possible, selected cryptographically at random
  const crossZone = pool.filter((v) => v.zone.toLowerCase() !== (appRecord.village || '').toLowerCase());
  const candidates = crossZone.length > 0 ? crossZone : pool;
  const chosen = candidates[crypto.randomInt(0, candidates.length)];
  const seedNum = crypto.randomInt(10000, 99999);
  const now = new Date().toISOString();

  appRecord.assignedInspector = {
    id: chosen.id,
    name: chosen.name,
    title: `${chosen.title} (Anti-Collusion Random Draw)`,
    assignedAt: now,
    method: `Randomized Anti-Collusion Assignment (CSPRNG Seed #${seedNum})`,
  };

  appendAuditLog({
    applicationId: appRecord.id,
    actorRole: 'Anti-Collusion Engine',
    actorName: 'KKH42-Randomizer',
    action: 'INSPECTOR_RANDOMLY_ASSIGNED',
    details: `Unbiased inspector ${chosen.name} (${chosen.id}) assigned via CSPRNG Seed #${seedNum}.`,
  });
  saveState();
  res.json(appRecord);
});

app.post('/api/applications/:id/toggle-forest', (req, res) => {
  const appRecord = findApp(req.params.id);
  if (!appRecord) return res.status(404).json({ error: 'Application not found' });

  appRecord.requiresForestClearance = Boolean(req.body?.requiresForestClearance);
  if (appRecord.status === 'PENDING_FOREST' && !appRecord.requiresForestClearance) {
    appRecord.status = 'PENDING_SUB_COLLECTOR';
  }
  appendAuditLog({
    applicationId: appRecord.id,
    actorRole: req.body?.actorRole || 'Official',
    actorName: req.body?.actorName || 'Revenue Authority',
    action: 'FOREST_CLEARANCE_TOGGLED',
    details: `Forest Department parallel clearance set to ${appRecord.requiresForestClearance ? 'REQUIRED' : 'NOT REQUIRED'}.`,
  });
  saveState();
  res.json(appRecord);
});

app.post('/api/applications/:id/advance', (req, res) => {
  const appRecord = findApp(req.params.id);
  if (!appRecord) return res.status(404).json({ error: 'Application not found' });

  const { decision = 'APPROVE', actorRole, actorName, remarks } = req.body || {};
  if (!remarks || !remarks.trim()) {
    return res.status(400).json({ error: 'Official remarks are mandatory for every workflow action.' });
  }

  const now = new Date().toISOString();
  const signatureHash = generateSignatureHash(
    actorName || actorRole || 'Official',
    actorRole || 'Official',
    appRecord.id,
    remarks.trim(),
    now
  );

  if (decision === 'REJECT') {
    appRecord.status = 'REJECTED';
    appRecord.workflowHistory.push({
      stage: `${(actorRole || 'OFFICIAL').toUpperCase().replace(/\s+/g, '_')}_REJECTED`,
      actorRole: actorRole || 'Official',
      actorName: actorName || 'Competent Authority',
      status: 'REJECTED',
      remarks: remarks.trim(),
      timestamp: now,
      signatureHash,
    });
    appendAuditLog({
      applicationId: appRecord.id,
      actorRole: actorRole || 'Official',
      actorName: actorName || 'Competent Authority',
      action: 'APPLICATION_REJECTED',
      details: `Rejected with DSC ${signatureHash}. Remarks: ${remarks.trim()}`,
    });
    saveState();
    return res.json(appRecord);
  }

  if (decision === 'HOLD') {
    appRecord.status = 'HOLD_CLARIFICATION';
    appRecord.workflowHistory.push({
      stage: 'CLARIFICATION_REQUESTED',
      actorRole: actorRole || 'Official',
      actorName: actorName || 'Competent Authority',
      status: 'HOLD',
      remarks: remarks.trim(),
      timestamp: now,
      signatureHash,
    });
    appendAuditLog({
      applicationId: appRecord.id,
      actorRole: actorRole || 'Official',
      actorName: actorName || 'Competent Authority',
      action: 'CLARIFICATION_REQUESTED',
      details: `Placed on Hold (${signatureHash}): ${remarks.trim()}`,
    });
    saveState();
    return res.json(appRecord);
  }

  // Sequential progression
  const current = appRecord.status;
  let stageName = 'WORKFLOW_STEP';
  if (current === 'PENDING_VAO' || current === 'HOLD_CLARIFICATION') {
    stageName = 'VAO_VERIFICATION';
    appRecord.status = 'PENDING_TAHSILDAR';
  } else if (current === 'PENDING_TAHSILDAR') {
    stageName = 'TAHSILDAR_REVIEW';
    appRecord.status = appRecord.requiresForestClearance
      ? 'PENDING_FOREST'
      : 'PENDING_SUB_COLLECTOR';
  } else if (current === 'PENDING_FOREST') {
    stageName = 'FOREST_CLEARANCE';
    appRecord.status = 'PENDING_SUB_COLLECTOR';
  } else if (current === 'PENDING_SUB_COLLECTOR') {
    const workerCheck = workersReadyForApproval(appRecord);
    if (!workerCheck.ok) {
      return res.status(400).json({ error: workerCheck.reason });
    }
    stageName = 'SUB_COLLECTOR_APPROVAL';
    appRecord.status = 'APPROVED_PERMIT_ISSUED';

    const totalCount = appRecord.requestedTrees.reduce((s, t) => s + Number(t.count || 0), 0);
    const maxVol =
      appRecord.aiAnalysis?.totalEstimatedVolumeCuFt ||
      Number(
        appRecord.requestedTrees
          .reduce(
            (s, t) =>
              s + Number(t.count || 0) * (SPECIES_PROFILES[t.species]?.cuFtPerTree || 15),
            0
          )
          .toFixed(1)
      );

    const validFrom = now.slice(0, 10);
    const validToDate = new Date(Date.now() + 15 * 86400 * 1000).toISOString().slice(0, 10);

    appRecord.permit = {
      permitNumber: `KKH42-PERM-${appRecord.id.replace('KKH42-', '')}`,
      issuedAt: now,
      validFrom,
      validTo: validToDate,
      permittedTrees: appRecord.requestedTrees,
      totalPermittedCount: totalCount,
      maxVolumeCuFt: maxVol,
      gpsPolygon: appRecord.gpsPolygon,
      issuedBy: actorName || 'Dr. R. Subramanian, IAS — Sub-Collector, Padmanabhapuram',
      signatureHash,
    };
  } else {
    return res.status(400).json({ error: `Cannot advance application from status ${current}.` });
  }

  appRecord.workflowHistory.push({
    stage: stageName,
    actorRole: actorRole || 'Official',
    actorName: actorName || 'Competent Authority',
    status: 'COMPLETED',
    remarks: remarks.trim(),
    timestamp: now,
    signatureHash,
  });

  appendAuditLog({
    applicationId: appRecord.id,
    actorRole: actorRole || 'Official',
    actorName: actorName || 'Competent Authority',
    action: stageName === 'SUB_COLLECTOR_APPROVAL' ? 'PERMIT_ISSUED' : 'STAGE_APPROVED',
    details: `${stageName} signed (${signatureHash}). Next state: ${appRecord.status}. Remarks: ${remarks.trim()}`,
  });
  saveState();
  res.json(appRecord);
});

app.post('/api/applications/:id/load', (req, res) => {
  const appRecord = findApp(req.params.id);
  if (!appRecord) return res.status(404).json({ error: 'Application not found' });
  if (!appRecord.permit) {
    return res.status(400).json({ error: 'Cannot log timber load before Sub-Collector Cutting Permit is issued.' });
  }

  const body = req.body || {};
  const now = new Date().toISOString();
  const speciesBreakdown = Array.isArray(body.speciesBreakdown) && body.speciesBreakdown.length > 0
    ? body.speciesBreakdown.map((s) => ({ species: s.species, logCount: Number(s.logCount || 0) }))
    : appRecord.requestedTrees.map((t) => ({ species: t.species, logCount: Number(t.count || 0) }));

  const logCount = Number(
    body.logCount || speciesBreakdown.reduce((s, item) => s + item.logCount, 0)
  );
  const volumeCuFt = Number(body.volumeCuFt || appRecord.permit.maxVolumeCuFt);

  const loadDetails = {
    loggedAt: now,
    logCount,
    volumeCuFt,
    speciesBreakdown,
    vehicleReg: body.vehicleReg || 'TN-74-AZ-2048',
    driverName: body.driverName || 'S. Ganesan',
    driverLicense: body.driverLicense || 'TN74-20180044102',
    destination: body.destination || 'Authorized Timber Depot, Nagercoil',
    loadPhotos: Array.isArray(body.loadPhotos) && body.loadPhotos.length > 0
      ? body.loadPhotos
      : [
          {
            id: `LD-${Date.now().toString().slice(-4)}`,
            label: 'Site Timber Load Verification Photo',
            preset: 'timber_truck',
            gps: appRecord.gpsPolygon.split('(')[0].trim(),
            timestamp: now,
          },
        ],
  };

  const comparison = compareLoadVsPermit(appRecord, loadDetails);
  const selectedCheckPost =
    REFERENCE_DATA.checkPosts.find((c) => c.id === body.checkPostId) ||
    REFERENCE_DATA.checkPosts[0];

  appRecord.loadDetails = loadDetails;
  appRecord.loadComparison = comparison;
  appRecord.transitPass = {
    passId: `TP-${appRecord.id}`,
    issuedAt: now,
    validUntil: new Date(Date.now() + 24 * 3600 * 1000).toISOString(),
    origin: `${appRecord.village} (${appRecord.taluk})`,
    checkPostId: selectedCheckPost.id,
    checkPostName: selectedCheckPost.name,
    destination: loadDetails.destination,
    routeProgressPct: 45,
    currentGps: '8.2810° N, 77.2450° E',
  };
  appRecord.status =
    comparison.status === 'CRITICAL_DISCREPANCY' ? 'FLAGGED_AT_CHECKPOST' : 'IN_TRANSIT';

  if (comparison.status !== 'COMPLIANT') {
    getState().alerts.unshift({
      id: `ALT-${Date.now().toString().slice(-4)}-${crypto.randomInt(10, 99)}`,
      severity: comparison.status === 'CRITICAL_DISCREPANCY' ? 'CRITICAL' : 'MEDIUM',
      source: 'AI Load Comparator',
      zone: selectedCheckPost.name,
      applicationId: appRecord.id,
      title: `AI Load Discrepancy (${comparison.status}) on ${loadDetails.vehicleReg}`,
      message: comparison.anomalies.map((a) => a.message).join(' '),
      timestamp: now,
      acknowledged: false,
    });
  }

  appendAuditLog({
    applicationId: appRecord.id,
    actorRole: 'Load Inspector / Applicant',
    actorName: body.actorName || appRecord.applicantName,
    action: 'TRANSIT_PASS_ISSUED',
    details: `Logged ${logCount} logs (${volumeCuFt} cu.ft) on ${loadDetails.vehicleReg}. AI Comparator: ${comparison.status}. Pass ${appRecord.transitPass.passId}.`,
  });
  saveState();
  res.json(appRecord);
});

app.post('/api/applications/:id/checkpost-verify', (req, res) => {
  const appRecord = findApp(req.params.id);
  if (!appRecord) return res.status(404).json({ error: 'Application not found' });
  if (!appRecord.transitPass) {
    return res.status(400).json({ error: 'No Digital Transit Pass exists for this application.' });
  }

  const { status = 'CLEARED', checkPostId, inspectorName, remarks } = req.body || {};
  const cp =
    REFERENCE_DATA.checkPosts.find((c) => c.id === checkPostId) ||
    REFERENCE_DATA.checkPosts.find((c) => c.id === appRecord.transitPass.checkPostId) ||
    REFERENCE_DATA.checkPosts[0];
  const now = new Date().toISOString();

  appRecord.checkPostVerification = {
    status,
    checkPostId: cp.id,
    checkPostName: cp.name,
    inspectorName: inspectorName || cp.officer,
    inspectedAt: now,
    remarks: remarks || `Transit pass verified at ${cp.name}.`,
  };

  if (status === 'CLEARED') {
    appRecord.status = 'CLEARED_COMPLETED';
    appRecord.transitPass.routeProgressPct = 100;
  } else {
    appRecord.status = 'FLAGGED_AT_CHECKPOST';
  }

  appendAuditLog({
    applicationId: appRecord.id,
    actorRole: 'Check-Post Inspector',
    actorName: appRecord.checkPostVerification.inspectorName,
    action: `CHECKPOST_${status}`,
    details: `${cp.name}: ${status}. ${appRecord.checkPostVerification.remarks}`,
  });
  saveState();
  res.json(appRecord);
});

app.post('/api/applications/:id/import-export', (req, res) => {
  const appRecord = findApp(req.params.id);
  if (!appRecord) return res.status(404).json({ error: 'Application not found' });

  const body = req.body || {};
  appRecord.importExport = {
    type: body.type || 'Interstate Transit',
    customsOrBorderBillNo: body.customsOrBorderBillNo || `SB-TN-${Date.now().toString().slice(-5)}`,
    originCertRef: body.originCertRef || `COO-KK-${appRecord.id.slice(-4)}`,
    portOrBorder: body.portOrBorder || 'Colachel Port Customs Gate',
    destinationEvidence: body.destinationEvidence || 'Weighbridge & Depot Receipt Attached',
    status: body.status || 'SUBMITTED',
    updatedAt: new Date().toISOString(),
  };

  appendAuditLog({
    applicationId: appRecord.id,
    actorRole: 'Transit / Port Officer',
    actorName: body.actorName || 'Port Customs & Border Desk',
    action: 'IMPORT_EXPORT_DOCS_ATTACHED',
    details: `Attached ${appRecord.importExport.type} Bill ${appRecord.importExport.customsOrBorderBillNo} & Origin Cert ${appRecord.importExport.originCertRef}.`,
  });
  saveState();
  res.json(appRecord);
});

app.get('/api/audit', (_req, res) => {
  const logs = getState().auditLogs;
  const verification = verifyAuditChain(logs);
  res.json({ verification, logs: [...logs].reverse() });
});

app.get('/api/alerts', (_req, res) => {
  res.json(getState().alerts);
});

app.post('/api/alerts/:id/acknowledge', (req, res) => {
  const alert = getState().alerts.find((a) => a.id === req.params.id);
  if (!alert) return res.status(404).json({ error: 'Alert not found' });
  alert.acknowledged = true;
  alert.acknowledgedAt = new Date().toISOString();
  appendAuditLog({
    applicationId: alert.applicationId,
    actorRole: 'Admin Control Room',
    actorName: req.body?.actorName || 'District Monitoring Officer',
    action: 'ALERT_ACKNOWLEDGED',
    details: `Acknowledged alert ${alert.id}: ${alert.title}`,
  });
  saveState();
  res.json(alert);
});

app.post('/api/alerts/simulate', (req, res) => {
  const scenarios = [
    {
      severity: 'CRITICAL',
      source: 'Edge Acoustic Sensor #KK-SND-09',
      zone: 'Padmanabhapuram Buffer Perimeter',
      title: 'Unauthorized Chainsaw Acoustic Spike Detected',
      message: 'Continuous 101 dB chainsaw acoustic signature detected 450m from Padmanabhapuram Fort Green Belt without active permit.',
    },
    {
      severity: 'HIGH',
      source: 'ANPR Smart Gate #CP02-CAM1',
      zone: 'Aralvaimozhi Check-Post (NH-44)',
      title: 'Unregistered Timber Carrier Bypass Attempt',
      message: 'Heavy flatbed truck carrying sawn logs bypassed outer weighbridge loop; patrol dispatch triggered.',
    },
    {
      severity: 'MEDIUM',
      source: 'Canopy Satellite Change Detector',
      zone: 'Vilavancode Taluk — Pacode Sector',
      title: 'Unpermitted Canopy Loss Cluster (0.18 Ha)',
      message: 'Sentinel-2 NDVI delta flagged sudden canopy clearance near Survey 219; VAO spot inspection queued.',
    },
  ];
  const pick = scenarios[crypto.randomInt(0, scenarios.length)];
  const newAlert = {
    id: `ALT-${Date.now().toString().slice(-4)}-${crypto.randomInt(10, 99)}`,
    ...pick,
    applicationId: req.body?.applicationId || null,
    timestamp: new Date().toISOString(),
    acknowledged: false,
  };
  getState().alerts.unshift(newAlert);
  appendAuditLog({
    applicationId: newAlert.applicationId,
    actorRole: 'IoT Edge Network',
    actorName: newAlert.source,
    action: 'IOT_ALERT_TRIGGERED',
    details: `${newAlert.title} — ${newAlert.zone}`,
  });
  saveState();
  res.status(201).json(newAlert);
});

app.post('/api/admin/reset', (_req, res) => {
  const fresh = resetState();
  res.json({ ok: true, count: fresh.applications.length });
});

// Serve built client in production mode (Render / Docker single-server host)
const clientDist = path.resolve(__dirname, '../../client/dist');
if (process.env.NODE_ENV === 'production' && fs.existsSync(clientDist)) {
  app.use(express.static(clientDist));
  app.get('*', (_req, res) => {
    res.sendFile(path.join(clientDist, 'index.html'));
  });
}

app.listen(PORT, '0.0.0.0', () => {
  console.log(`Smart Tree Alert & Remote Surveillance server listening on http://0.0.0.0:${PORT}`);
});
