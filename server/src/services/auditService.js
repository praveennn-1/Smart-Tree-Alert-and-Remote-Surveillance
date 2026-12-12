import { AuditLog, GENESIS_HASH, computeAuditEntryHash } from '../models/AuditLog.js';

export async function recordAudit(
  {
    actorId = null,
    actorRole = 'System',
    actorName = 'ARBOR-KK System',
    action,
    entityType,
    entityId,
    fromState = '',
    toState = '',
    reason = '',
    ipAddress = '127.0.0.1',
    details,
  },
  session = null
) {
  const lastQuery = AuditLog.findOne({}).sort({ index: -1 });
  if (session) lastQuery.session(session);
  const last = await lastQuery.lean();

  const index = last ? last.index + 1 : 0;
  const prevHash = last ? last.entryHash : GENESIS_HASH;
  const timestamp = new Date();

  const base = {
    index,
    actorId,
    actorRole,
    actorName,
    action,
    entityType,
    entityId: String(entityId),
    fromState,
    toState,
    reason,
    ipAddress,
    details,
    timestamp,
    prevHash,
  };
  const entryHash = computeAuditEntryHash(base);

  const docs = await AuditLog.create([{ ...base, entryHash }], session ? { session } : {});
  return docs[0];
}
