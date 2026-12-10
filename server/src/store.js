import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createSeedState } from './seed.js';
import { computeAuditHash } from './cryptoUtils.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DATA_DIR =
  process.env.DATA_DIR ||
  (process.env.VERCEL ? '/tmp/kkh42-data' : path.resolve(__dirname, '../data'));
const DB_FILE = path.join(DATA_DIR, 'db.json');

let state = loadInitialState();

function loadInitialState() {
  try {
    if (fs.existsSync(DB_FILE)) {
      const raw = fs.readFileSync(DB_FILE, 'utf-8');
      const parsed = JSON.parse(raw);
      if (parsed && Array.isArray(parsed.applications) && Array.isArray(parsed.auditLogs)) {
        return parsed;
      }
    }
  } catch {
    // Fall back to fresh seeded state if file is unreadable or corrupt
  }
  const seeded = createSeedState();
  persistState(seeded);
  return seeded;
}

function persistState(targetState = state) {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    fs.writeFileSync(DB_FILE, JSON.stringify(targetState, null, 2), 'utf-8');
  } catch (err) {
    console.error('Failed to persist state:', err.message);
  }
}

export function getState() {
  return state;
}

export function saveState() {
  persistState(state);
}

export function resetState() {
  state = createSeedState();
  persistState(state);
  return state;
}

export function appendAuditLog({ applicationId = null, actorRole, actorName, action, details }) {
  const logs = state.auditLogs;
  const prevHash =
    logs.length > 0
      ? logs[logs.length - 1].hash
      : '0000000000000000000000000000000000000000000000000000000000000000';
  const index = logs.length;
  const entry = {
    id: `AUD-${String(index + 1).padStart(4, '0')}`,
    index,
    timestamp: new Date().toISOString(),
    applicationId,
    actorRole,
    actorName,
    action,
    details,
    prevHash,
  };
  const hash = computeAuditHash(prevHash, entry);
  const completed = { ...entry, hash };
  logs.push(completed);
  persistState(state);
  return completed;
}
