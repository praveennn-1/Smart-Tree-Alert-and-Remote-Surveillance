import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');

function loadEnvMap() {
  const envPath = path.join(ROOT_DIR, '.env');
  const map = {};
  if (fs.existsSync(envPath)) {
    for (const line of fs.readFileSync(envPath, 'utf8').split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) continue;
      const eq = trimmed.indexOf('=');
      if (eq > 0) {
        map[trimmed.slice(0, eq).trim()] = trimmed.slice(eq + 1).trim();
      }
    }
  }
  return { ...map, ...process.env };
}

function parseArgs(argv) {
  const args = { device: 'D001', scenario: 'chainsaw', url: 'http://localhost:3001', key: '' };
  for (let i = 0; i < argv.length; i++) {
    const k = argv[i];
    const v = argv[i + 1];
    if (k === '--device' && v) {
      args.device = v;
      i++;
    } else if (k === '--scenario' && v) {
      args.scenario = v;
      i++;
    } else if (k === '--url' && v) {
      args.url = v.replace(/\/$/, '');
      i++;
    } else if (k === '--key' && v) {
      args.key = v;
      i++;
    }
  }
  return args;
}

function signPayload(secret, timestamp, payloadStr) {
  return crypto.createHmac('sha256', secret).update(`${timestamp}.${payloadStr}`).digest('hex');
}

// Valid minimal JPEG bytes (1x1 dark canopy pixel) + dummy MP4 ftyp header for demo evidence upload
const SAMPLE_JPG = Buffer.from(
  '/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA=',
  'base64'
);
const SAMPLE_MP4 = Buffer.from('00000018667479706d703432000000006d70343269736f6d000000086d646174', 'hex');

const DEVICE_COORDS = {
  D001: { lat: 8.2508, lng: 77.3267 }, // Padmanabhapuram Green Belt (no permit)
  D002: { lat: 8.241, lng: 77.315 }, // Thuckalay Survey 318 Plot (inside ARB-KK-2026-1002 polygon)
  D003: { lat: 8.2554, lng: 77.5419 }, // Aralvaimozhi Ridge
};

async function postSignedJson(baseUrl, endpoint, deviceId, secret, bodyObj) {
  const timestamp = new Date().toISOString();
  const rawBody = JSON.stringify(bodyObj);
  const signature = signPayload(secret, timestamp, rawBody);

  const res = await fetch(`${baseUrl}${endpoint}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Device-Id': deviceId,
      'X-Device-Timestamp': timestamp,
      'X-Device-Signature': signature,
    },
    body: rawBody,
  });
  const json = await res.json();
  if (!res.ok) {
    throw new Error(`${endpoint} HTTP ${res.status}: ${JSON.stringify(json)}`);
  }
  return json.data;
}

async function postSignedEvidence(baseUrl, deviceId, secret, eventId) {
  const timestamp = new Date().toISOString();
  const signature = signPayload(secret, timestamp, `${deviceId}:${eventId}`);

  const form = new FormData();
  form.append('eventId', eventId);
  form.append('snapshot', new Blob([SAMPLE_JPG], { type: 'image/jpeg' }), `${eventId}-cam.jpg`);
  form.append('clip', new Blob([SAMPLE_MP4], { type: 'video/mp4' }), `${eventId}-clip.mp4`);

  const res = await fetch(`${baseUrl}/api/device/evidence`, {
    method: 'POST',
    headers: {
      'X-Device-Id': deviceId,
      'X-Device-Timestamp': timestamp,
      'X-Device-Signature': signature,
    },
    body: form,
  });
  const json = await res.json();
  if (!res.ok) {
    throw new Error(`/api/device/evidence HTTP ${res.status}: ${JSON.stringify(json)}`);
  }
  return json.data;
}

async function run() {
  const envMap = loadEnvMap();
  const args = parseArgs(process.argv.slice(2));
  const secret =
    args.key ||
    envMap[`DEMO_DEVICE_KEY_${args.device.toUpperCase()}`] ||
    'arbor-d001-demo-secret-key';
  const coords = DEVICE_COORDS[args.device] || DEVICE_COORDS.D001;

  console.log(`[SIMULATOR] Device=${args.device} Scenario=${args.scenario} Target=${args.url}`);

  if (args.scenario === 'offline') {
    // Authenticate as demo Admin to fast-forward silence window & invoke server health sweep
    const loginRes = await fetch(`${args.url}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'admin@arbor-kk.example',
        password: envMap.DEMO_USER_PASSWORD || 'arbor-demo-pass',
      }),
    });
    const loginJson = await loginRes.json();
    if (!loginRes.ok) throw new Error(`Admin login failed: ${JSON.stringify(loginJson)}`);

    const sweepRes = await fetch(`${args.url}/api/devices/${args.device}/simulate-silence`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${loginJson.data.token}`,
      },
    });
    const sweepJson = await sweepRes.json();
    console.log('[SIMULATOR] Offline silence sweep triggered:', sweepJson);
    return;
  }

  // 1. Send signed heartbeat first
  const hb = await postSignedJson(args.url, '/api/device/heartbeat', args.device, secret, {
    deviceId: args.device,
    battery: 88,
    signal: -62,
    timestamp: new Date().toISOString(),
  });
  console.log('[SIMULATOR] Heartbeat acknowledged:', hb);

  // 2. Build scenario event payload
  let eventBody;
  if (args.scenario === 'chainsaw') {
    eventBody = {
      deviceId: args.device,
      eventTime: new Date().toISOString(),
      sensors: {
        soundDb: 98,
        soundPattern: 'chainsaw',
        vibrationLevel: 0.86,
        motionDetected: true,
      },
      confidence: 0.95,
      location: coords,
      cameraTriggered: true,
    };
  } else if (args.scenario === 'permitted') {
    eventBody = {
      deviceId: args.device,
      eventTime: new Date().toISOString(),
      sensors: {
        soundDb: 92,
        soundPattern: 'chainsaw',
        vibrationLevel: 0.78,
        motionDetected: true,
      },
      confidence: 0.91,
      location: DEVICE_COORDS.D002,
      cameraTriggered: true,
    };
  } else if (args.scenario === 'false-alarm') {
    eventBody = {
      deviceId: args.device,
      eventTime: new Date().toISOString(),
      sensors: {
        soundDb: 54,
        soundPattern: 'none',
        vibrationLevel: 0.08,
        motionDetected: true,
      },
      confidence: 0.42,
      location: coords,
      cameraTriggered: false,
    };
  } else {
    throw new Error(`Unknown scenario "${args.scenario}". Use chainsaw | permitted | false-alarm | offline.`);
  }

  const evt = await postSignedJson(args.url, '/api/device/event', args.device, secret, eventBody);
  console.log('[SIMULATOR] Event response:', evt);

  // 3. Upload night-vision snapshot + clip when camera was triggered
  if (eventBody.cameraTriggered && evt.eventId) {
    const evRes = await postSignedEvidence(args.url, args.device, secret, evt.eventId);
    console.log('[SIMULATOR] Evidence attached:', evRes);
  }
}

run().catch((err) => {
  console.error('[SIMULATOR ERROR]', err.message);
  process.exit(1);
});
