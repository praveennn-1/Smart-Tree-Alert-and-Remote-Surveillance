import { describe, it, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { connectDatabase, disconnectDatabase } from '../src/config/db.js';
import { createApp } from '../src/app.js';
import { seedDatabase } from '../src/seed.js';
import { env } from '../src/config/env.js';
import { signDevicePayload, verifyDeviceSignature } from '../src/services/cryptoService.js';
import { scoreSensorEvent } from '../src/services/scoringService.js';
import { findMatchingApprovedPermit } from '../src/services/permitService.js';
import { Alert } from '../src/models/Alert.js';
import { NotificationLog } from '../src/models/NotificationLog.js';
import { AuditLog } from '../src/models/AuditLog.js';
import { runEscalationSweep, runDeviceHealthSweep } from '../src/services/schedulerService.js';
import { Device } from '../src/models/Device.js';
import { Application } from '../src/models/Application.js';

let server;
let baseUrl;

async function jsonReq(path, { method = 'GET', headers = {}, body } = {}) {
  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers: {
      ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      ...headers,
    },
    body: body !== undefined ? (typeof body === 'string' ? body : JSON.stringify(body)) : undefined,
  });
  const data = await res.json();
  return { status: res.status, body: data };
}

async function loginAs(email) {
  const res = await jsonReq('/api/auth/login', {
    method: 'POST',
    body: { email, password: 'arbor-demo-pass' },
  });
  assert.equal(res.status, 200);
  return res.body.data.token;
}

before(async () => {
  process.env.MONGO_FALLBACK_MEMORY = 'true';
  await connectDatabase('mongodb://127.0.0.1:29999/arbor_test_unused');
  const app = createApp();
  server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const addr = server.address();
  baseUrl = `http://127.0.0.1:${addr.port}`;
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

describe('1. Device HMAC Signature & Replay Validation', () => {
  it('accepts a valid HMAC-SHA256 signature within 60s window', () => {
    const secret = 'test-secret-123';
    const ts = new Date().toISOString();
    const payload = JSON.stringify({ deviceId: 'D001', battery: 90, signal: -60, timestamp: ts });
    const sig = signDevicePayload(secret, ts, payload);

    const res = verifyDeviceSignature({
      rawSecret: secret,
      timestampHeader: ts,
      payloadStr: payload,
      signatureHeader: sig,
      maxAgeSeconds: 60,
    });
    assert.equal(res.ok, true);
  });

  it('rejects signatures older than 60s (replay attack) and tampered bodies over HTTP', async () => {
    const staleTs = new Date(Date.now() - 90 * 1000).toISOString();
    const staleBody = JSON.stringify({
      deviceId: 'D001',
      battery: 90,
      signal: -60,
      timestamp: staleTs,
    });
    const staleSig = signDevicePayload(env.demoDeviceKeys.D001, staleTs, staleBody);

    const replayRes = await jsonReq('/api/device/heartbeat', {
      method: 'POST',
      headers: {
        'X-Device-Id': 'D001',
        'X-Device-Timestamp': staleTs,
        'X-Device-Signature': staleSig,
      },
      body: staleBody,
    });
    assert.equal(replayRes.status, 401);
    assert.equal(replayRes.body.error.code, 'REPLAY_OR_EXPIRED');

    // Tampered body with valid timestamp
    const freshTs = new Date().toISOString();
    const originalBody = JSON.stringify({
      deviceId: 'D001',
      battery: 90,
      signal: -60,
      timestamp: freshTs,
    });
    const sig = signDevicePayload(env.demoDeviceKeys.D001, freshTs, originalBody);
    const tamperedBody = originalBody.replace('"battery":90', '"battery":10');

    const tamperRes = await jsonReq('/api/device/heartbeat', {
      method: 'POST',
      headers: {
        'X-Device-Id': 'D001',
        'X-Device-Timestamp': freshTs,
        'X-Device-Signature': sig,
      },
      body: tamperedBody,
    });
    assert.equal(tamperRes.status, 401);
    assert.equal(tamperRes.body.error.code, 'INVALID_SIGNATURE');
  });
});

describe('2. Multi-Signal Scoring Logic', () => {
  const defaultSettings = {
    soundMediumDb: 68,
    soundHighDb: 80,
    vibrationMedium: 0.45,
    vibrationHigh: 0.68,
    confidenceMin: 0.6,
  };

  it('requires multiple signals before HIGH (single strong chainsaw signal stays LOW)', () => {
    const singleSignal = scoreSensorEvent(
      {
        sensors: { soundDb: 95, soundPattern: 'chainsaw', vibrationLevel: 0.1, motionDetected: false },
        confidence: 0.92,
        cameraTriggered: false,
      },
      defaultSettings
    );
    assert.equal(singleSignal.severity, 'LOW');
  });

  it('scores MEDIUM for two signals (chainsaw + vibration without motion/camera)', () => {
    const twoSignals = scoreSensorEvent(
      {
        sensors: { soundDb: 84, soundPattern: 'chainsaw', vibrationLevel: 0.6, motionDetected: false },
        confidence: 0.85,
        cameraTriggered: false,
      },
      defaultSettings
    );
    assert.equal(twoSignals.severity, 'MEDIUM');
  });

  it('scores HIGH for chainsaw + vibration + motion or camera', () => {
    const highSignal = scoreSensorEvent(
      {
        sensors: { soundDb: 96, soundPattern: 'chainsaw', vibrationLevel: 0.82, motionDetected: true },
        confidence: 0.93,
        cameraTriggered: true,
      },
      defaultSettings
    );
    assert.equal(highSignal.severity, 'HIGH');
    assert.ok(highSignal.triggeredSignals.length >= 3);
  });
});

describe('3. Geospatial 2dsphere Permit Cross-Check & Event Pipeline', () => {
  it('matches approved polygon permit covering D002 and skips illegal alert creation', async () => {
    const match = await findMatchingApprovedPermit({ lat: 8.241, lng: 77.315, atDate: new Date() });
    assert.ok(match);
    assert.equal(match.orderNumber, 'ORD-2026-1001');

    const miss = await findMatchingApprovedPermit({ lat: 8.2508, lng: 77.3267, atDate: new Date() });
    assert.equal(miss, null);

    // Send signed event at D002 (inside approved polygon)
    const ts = new Date().toISOString();
    const payload = JSON.stringify({
      deviceId: 'D002',
      eventTime: ts,
      sensors: { soundDb: 92, soundPattern: 'chainsaw', vibrationLevel: 0.8, motionDetected: true },
      confidence: 0.9,
      location: { lat: 8.241, lng: 77.315 },
      cameraTriggered: true,
    });
    const sig = signDevicePayload(env.demoDeviceKeys.D002, ts, payload);
    const res = await jsonReq('/api/device/event', {
      method: 'POST',
      headers: { 'X-Device-Id': 'D002', 'X-Device-Timestamp': ts, 'X-Device-Signature': sig },
      body: payload,
    });
    assert.equal(res.status, 201);
    assert.equal(res.body.data.classification, 'PERMITTED_ACTIVITY');
    assert.equal(res.body.data.alertId, null);

    // Sending identical eventTime again rejects duplicate
    const dupRes = await jsonReq('/api/device/event', {
      method: 'POST',
      headers: { 'X-Device-Id': 'D002', 'X-Device-Timestamp': ts, 'X-Device-Signature': sig },
      body: payload,
    });
    assert.equal(dupRes.status, 409);
    assert.equal(dupRes.body.error.code, 'DUPLICATE_EVENT');
  });
});

describe('4. Escalation Timer, Device Offline Sweep & Privacy RBAC', () => {
  it('escalates unacknowledged NEW alerts past escalationDeadline to Sub-Collector', async () => {
    // Seeded alert ALT-SEED-9001 has deadline 6 min from seed; run sweep 15 min in future
    const futureNow = new Date(Date.now() + 15 * 60_000);
    const escalated = await runEscalationSweep({ now: futureNow });
    assert.equal(escalated.length, 1);
    assert.equal(escalated[0].alertId, 'ALT-SEED-9001');
    assert.equal(escalated[0].escalated, true);

    const subNotice = await NotificationLog.findOne({
      alertId: 'ALT-SEED-9001',
      recipientRole: 'SUB_COLLECTOR',
    });
    assert.ok(subNotice);

    const audit = await AuditLog.findOne({ action: 'ALERT_ESCALATED', entityId: 'ALT-SEED-9001' });
    assert.ok(audit);
  });

  it('marks silent device OFFLINE after 15 minutes and alerts Admin', async () => {
    await Device.updateOne(
      { deviceId: 'D003' },
      { $set: { lastSeen: new Date(Date.now() - 20 * 60_000) } }
    );
    const offlined = await runDeviceHealthSweep({ now: new Date() });
    assert.equal(offlined.length, 1);
    assert.equal(offlined[0].deviceId, 'D003');

    const offlineAlert = await Alert.findOne({ deviceId: 'D003', type: 'DEVICE_OFFLINE' });
    assert.ok(offlineAlert);
  });

  it('hides wage data and blocks camera evidence from Applicant role', async () => {
    const applicantToken = await loginAs('applicant@arbor-kk.example');
    const subCollectorToken = await loginAs('subcollector@arbor-kk.example');

    const mediaForApplicant = await fetch(`${baseUrl}/api/media/evidence/EVT-SEED-1001/snapshot`, {
      headers: { Authorization: `Bearer ${applicantToken}` },
    });
    assert.equal(mediaForApplicant.status, 403);

    const mediaForOfficial = await fetch(`${baseUrl}/api/media/evidence/EVT-SEED-1001/snapshot`, {
      headers: { Authorization: `Bearer ${subCollectorToken}` },
    });
    assert.equal(mediaForOfficial.status, 200);

    const froToken = await loginAs('fro@arbor-kk.example');
    const sandalwoodApp = await Application.findOne({ acknowledgmentNumber: 'KKH42-2026-3003' }).lean();
    assert.ok(sandalwoodApp);

    const detailOfficial = await jsonReq(`/api/applications/${sandalwoodApp._id}`, {
      headers: { Authorization: `Bearer ${subCollectorToken}` },
    });
    assert.equal(detailOfficial.status, 200);
    assert.equal(detailOfficial.body.data.fellingLog.wages[0].wageInr, 1200);

    const detailFro = await jsonReq(`/api/applications/${sandalwoodApp._id}`, {
      headers: { Authorization: `Bearer ${froToken}` },
    });
    assert.equal(detailFro.status, 200);
    assert.equal(detailFro.body.data.fellingLog.wages, undefined);
    assert.equal(detailFro.body.data.fellingLog.wagesRestricted, true);
  });
});
