import crypto from 'node:crypto';
import mongoose from 'mongoose';

const auditLogSchema = new mongoose.Schema(
  {
    index: { type: Number, required: true },
    actorId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    actorRole: { type: String, required: true },
    actorName: { type: String, required: true },
    action: { type: String, required: true },
    entityType: { type: String, required: true },
    entityId: { type: String, required: true },
    fromState: { type: String, default: '' },
    toState: { type: String, default: '' },
    reason: { type: String, default: '' },
    ipAddress: { type: String, default: '127.0.0.1' },
    details: { type: String, required: true },
    timestamp: { type: Date, default: Date.now, index: true },
    prevHash: { type: String, required: true },
    entryHash: { type: String, required: true },
  },
  { timestamps: true }
);

auditLogSchema.index({ index: 1 }, { unique: true });

export const AuditLog = mongoose.model('AuditLog', auditLogSchema);

export const GENESIS_HASH =
  '0000000000000000000000000000000000000000000000000000000000000000';

export function computeAuditEntryHash(entry) {
  const canonical = JSON.stringify({
    index: entry.index,
    actorRole: entry.actorRole,
    actorName: entry.actorName,
    action: entry.action,
    entityType: entry.entityType,
    entityId: entry.entityId,
    fromState: entry.fromState || '',
    toState: entry.toState || '',
    reason: entry.reason || '',
    details: entry.details,
    timestamp: new Date(entry.timestamp).toISOString(),
    prevHash: entry.prevHash,
  });
  return crypto.createHash('sha256').update(canonical).digest('hex');
}

export async function verifyAuditHashChain() {
  const entries = await AuditLog.find({}).sort({ index: 1 }).lean();
  let expectedPrev = GENESIS_HASH;
  for (let i = 0; i < entries.length; i++) {
    const e = entries[i];
    if (e.prevHash !== expectedPrev) {
      return { valid: false, totalEntries: entries.length, brokenAtIndex: e.index, reason: 'prevHash mismatch' };
    }
    const recomputed = computeAuditEntryHash(e);
    if (e.entryHash !== recomputed) {
      return { valid: false, totalEntries: entries.length, brokenAtIndex: e.index, reason: 'entryHash mismatch' };
    }
    expectedPrev = e.entryHash;
  }
  return { valid: true, totalEntries: entries.length, brokenAtIndex: null };
}
