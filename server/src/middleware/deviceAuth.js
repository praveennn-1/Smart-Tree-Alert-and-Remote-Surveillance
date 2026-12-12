import { Device } from '../models/Device.js';
import { decryptSecretKey, verifyDeviceSignature } from '../services/cryptoService.js';
import { fail } from './errorHandler.js';

export async function authenticateDeviceRequest({
  deviceId,
  timestampHeader,
  signatureHeader,
  payloadStr,
}) {
  if (!deviceId) {
    return {
      ok: false,
      status: 401,
      code: 'MISSING_DEVICE_ID',
      message: 'X-Device-Id header is required.',
    };
  }

  const device = await Device.findOne({ deviceId: String(deviceId).trim() }).select(
    '+secretKeyEnc'
  );
  if (!device) {
    return {
      ok: false,
      status: 401,
      code: 'UNKNOWN_DEVICE',
      message: `Unregistered device "${deviceId}".`,
    };
  }

  const rawSecret = decryptSecretKey(device.secretKeyEnc);
  const sigCheck = verifyDeviceSignature({
    rawSecret,
    timestampHeader,
    payloadStr,
    signatureHeader,
  });

  if (!sigCheck.ok) {
    return {
      ok: false,
      status: 401,
      code: sigCheck.code,
      message: sigCheck.message,
    };
  }

  return { ok: true, device };
}

export function requireDeviceJsonAuth() {
  return async (req, res, next) => {
    try {
      const deviceId = req.headers['x-device-id'];
      const timestampHeader = req.headers['x-device-timestamp'] || req.body?.timestamp || req.body?.eventTime;
      const signatureHeader = req.headers['x-device-signature'];
      const payloadStr =
        typeof req.rawBody === 'string' ? req.rawBody : JSON.stringify(req.body || {});

      const auth = await authenticateDeviceRequest({
        deviceId,
        timestampHeader,
        signatureHeader,
        payloadStr,
      });

      if (!auth.ok) {
        return fail(res, auth.status, auth.code, auth.message);
      }

      if (req.body?.deviceId && req.body.deviceId !== auth.device.deviceId) {
        return fail(
          res,
          400,
          'DEVICE_ID_MISMATCH',
          'Body deviceId does not match X-Device-Id header.'
        );
      }

      req.device = auth.device;
      return next();
    } catch (err) {
      return next(err);
    }
  };
}
