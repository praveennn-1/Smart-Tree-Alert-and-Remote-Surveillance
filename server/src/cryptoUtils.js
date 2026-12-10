import crypto from 'node:crypto';

export function sha256(input) {
  const payload = typeof input === 'string' ? input : JSON.stringify(input);
  return crypto.createHash('sha256').update(payload).digest('hex');
}

export function computeAuditHash(prevHash, entry) {
  const canonical = JSON.stringify({
    index: entry.index,
    timestamp: entry.timestamp,
    applicationId: entry.applicationId || null,
    actorRole: entry.actorRole,
    actorName: entry.actorName,
    action: entry.action,
    details: entry.details,
    prevHash,
  });
  return sha256(canonical);
}

export function generateSignatureHash(officialName, role, applicationId, remarks, timestamp) {
  const raw = `${officialName}|${role}|${applicationId}|${remarks}|${timestamp}|TN-KKH42-DSC`;
  return `DSC-${sha256(raw).slice(0, 16).toUpperCase()}`;
}

export function verifyAuditChain(auditLogs) {
  if (!Array.isArray(auditLogs) || auditLogs.length === 0) {
    return { valid: true, totalEntries: 0, brokenAtIndex: null };
  }
  let expectedPrev = '0000000000000000000000000000000000000000000000000000000000000000';
  for (let i = 0; i < auditLogs.length; i++) {
    const entry = auditLogs[i];
    if (entry.prevHash !== expectedPrev) {
      return { valid: false, totalEntries: auditLogs.length, brokenAtIndex: i };
    }
    const recomputed = computeAuditHash(entry.prevHash, entry);
    if (entry.hash !== recomputed) {
      return { valid: false, totalEntries: auditLogs.length, brokenAtIndex: i };
    }
    expectedPrev = entry.hash;
  }
  return { valid: true, totalEntries: auditLogs.length, brokenAtIndex: null };
}
