import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { env } from '../config/env.js';

function sanitizeFileName(name) {
  const base = path.basename(String(name || 'file'));
  return base.replace(/[^a-zA-Z0-9._-]/g, '_');
}

class LocalStorageProvider {
  constructor(baseDir) {
    this.baseDir = baseDir;
  }

  async saveBuffer({ folder = 'misc', originalName, buffer }) {
    const safeFolder = folder.replace(/[^a-zA-Z0-9_-]/g, '_');
    const targetDir = path.join(this.baseDir, safeFolder);
    await fs.promises.mkdir(targetDir, { recursive: true });
    const uniqueName = `${Date.now()}-${crypto.randomUUID().slice(0, 8)}-${sanitizeFileName(originalName)}`;
    const storageKey = `${safeFolder}/${uniqueName}`;
    const fullPath = path.join(this.baseDir, storageKey);
    await fs.promises.writeFile(fullPath, buffer);
    return { storageKey, fullPath };
  }

  getSafeFullPath(storageKey) {
    const normalized = path.normalize(String(storageKey || '')).replace(/^(\.\.(\/|\\|$))+/, '');
    const resolved = path.resolve(this.baseDir, normalized);
    if (!resolved.startsWith(path.resolve(this.baseDir))) {
      throw new Error('Invalid storage key path');
    }
    return resolved;
  }

  async exists(storageKey) {
    try {
      await fs.promises.access(this.getSafeFullPath(storageKey), fs.constants.R_OK);
      return true;
    } catch {
      return false;
    }
  }
}

/**
 * S3-compatible provider stub: implement using @aws-sdk/client-s3 PutObjectCommand / GetObjectCommand
 * when switching STORAGE_PROVIDER=s3 in production.
 */
class S3StorageProviderStub {
  async saveBuffer() {
    throw new Error('S3 provider configured but SDK credentials adapter is not wired yet.');
  }
  getSafeFullPath() {
    throw new Error('S3 provider does not expose local paths.');
  }
  async exists() {
    return false;
  }
}

export const storageService =
  env.storageProvider === 's3'
    ? new S3StorageProviderStub()
    : new LocalStorageProvider(env.uploadDir);
