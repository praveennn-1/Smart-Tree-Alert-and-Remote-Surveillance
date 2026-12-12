import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '../../..');

dotenv.config({ path: path.join(ROOT_DIR, '.env') });

export const env = {
  rootDir: ROOT_DIR,
  port: Number(process.env.PORT || 3001),
  nodeEnv: process.env.NODE_ENV || 'development',
  clientOrigin: process.env.CLIENT_ORIGIN || 'http://localhost:5173',
  publicBaseUrl: process.env.PUBLIC_BASE_URL || `http://localhost:${process.env.PORT || 3001}`,
  mongoUri: process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/arbor_kk',
  mongoFallbackMemory: process.env.MONGO_FALLBACK_MEMORY !== 'false',
  jwtSecret:
    process.env.JWT_SECRET ||
    (process.env.NODE_ENV === 'production'
      ? ''
      : 'arbor-kk-ephemeral-dev-only-jwt-secret'),
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '12h',
  deviceEncryptionKey:
    process.env.DEVICE_ENCRYPTION_KEY ||
    '4f8a2c91e0b37d65a1c4f9208e73b6d5c1a9f4027e83b6d5a1c4f9208e73b6d5',
  deviceReplayWindowSeconds: Number(process.env.DEVICE_REPLAY_WINDOW_SECONDS || 60),
  storageProvider: process.env.STORAGE_PROVIDER || 'local',
  uploadDir: path.resolve(ROOT_DIR, process.env.UPLOAD_DIR || 'server/uploads'),
  notificationProvider: process.env.NOTIFICATION_PROVIDER || 'MOCK',
  mqttBrokerUrl: process.env.MQTT_BROKER_URL || '',
  mqttTopicPrefix: process.env.MQTT_TOPIC_PREFIX || 'arbor-kk/devices',
  demoDeviceKeys: {
    D001: process.env.DEMO_DEVICE_KEY_D001 || 'arbor-d001-demo-secret-key',
    D002: process.env.DEMO_DEVICE_KEY_D002 || 'arbor-d002-demo-secret-key',
    D003: process.env.DEMO_DEVICE_KEY_D003 || 'arbor-d003-demo-secret-key',
  },
};

if (env.nodeEnv === 'production' && !env.jwtSecret) {
  throw new Error('JWT_SECRET must be set in production.');
}
