import crypto from 'node:crypto';
import { env } from '../config/env.js';

function getAesKey() {
  return crypto.createHash('sha256').update(String(env.deviceEncryptionKey)).digest();
}

export function hashSecretKey(rawSecret) {
  return crypto.createHash('sha256').update(String(rawSecret)).digest('hex');
}

export function encryptSecretKey(rawSecret) {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', getAesKey(), iv);
  const encrypted = Buffer.concat([cipher.update(String(rawSecret), 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString('hex')}:${tag.toString('hex')}:${encrypted.toString('hex')}`;
}

export function decryptSecretKey(sealed) {
  const [ivHex, tagHex, dataHex] = String(sealed).split(':');
  if (!ivHex || !tagHex || !dataHex) {
    throw new Error('Malformed encrypted device key');
  }
  const decipher = crypto.createDecipheriv(
    'aes-256-gcm',
    getAesKey(),
    Buffer.from(ivHex, 'hex')
  );
  decipher.setAuthTag(Buffer.from(tagHex, 'hex'));
  const decrypted = Buffer.concat([
    decipher.update(Buffer.from(dataHex, 'hex')),
    decipher.final(),
  ]);
  return decrypted.toString('utf8');
}

export function signDevicePayload(rawSecret, timestamp, payloadStr) {
  const message = `${timestamp}.${payloadStr}`;
  return crypto.createHmac('sha256', String(rawSecret)).update(message).digest('hex');
}

export function parseTimestampMs(rawTimestamp) {
  if (rawTimestamp === undefined || rawTimestamp === null || rawTimestamp === '') return NaN;
  if (/^\d+$/.test(String(rawTimestamp))) {
    const num = Number(rawTimestamp);
    // Support seconds or milliseconds epoch
    return num < 1e12 ? num * 1000 : num;
  }
  return Date.parse(String(rawTimestamp));
}

export function verifyDeviceSignature({
  rawSecret,
  timestampHeader,
  payloadStr,
  signatureHeader,
  maxAgeSeconds = env.deviceReplayWindowSeconds,
  nowMs = Date.now(),
}) {
  if (!timestampHeader || !signatureHeader) {
    return { ok: false, code: 'MISSING_AUTH_HEADERS', message: 'Missing device timestamp or signature header.' };
  }

  const tsMs = parseTimestampMs(timestampHeader);
  if (!Number.isFinite(tsMs)) {
    return { ok: false, code: 'INVALID_TIMESTAMP', message: 'Malformed X-Device-Timestamp header.' };
  }

  const driftMs = Math.abs(nowMs - tsMs);
  if (driftMs > maxAgeSeconds * 1000) {
    return {
      ok: false,
      code: 'REPLAY_OR_EXPIRED',
      message: `Device request timestamp outside ${maxAgeSeconds}s replay window.`,
    };
  }

  const expectedHex = signDevicePayload(rawSecret, String(timestampHeader), payloadStr);
  const actualHex = String(signatureHeader).trim().toLowerCase();

  if (actualHex.length !== expectedHex.length || !/^[0-9a-f]+$/.test(actualHex)) {
    return { ok: false, code: 'INVALID_SIGNATURE', message: 'Device HMAC signature mismatch.' };
  }

  const match = crypto.timingSafeEqual(
    Buffer.from(expectedHex, 'hex'),
    Buffer.from(actualHex, 'hex')
  );
  if (!match) {
    return { ok: false, code: 'INVALID_SIGNATURE', message: 'Device HMAC signature mismatch.' };
  }

  return { ok: true, timestampMs: tsMs };
}
