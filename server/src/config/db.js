import mongoose from 'mongoose';
import { MongoMemoryReplSet } from 'mongodb-memory-server';
import { env } from './env.js';

let memoryReplSet = null;
let supportsTransactions = false;

export async function connectDatabase(customUri) {
  const targetUri = customUri || env.mongoUri;
  if (mongoose.connection.readyState === 1) {
    return {
      uri: targetUri,
      mode: memoryReplSet ? 'memory-replset' : 'external',
      supportsTransactions,
    };
  }

  // If no explicit MONGO_URI was configured and fallback is allowed, boot embedded WiredTiger replica set immediately
  if (!process.env.MONGO_URI && !customUri && env.mongoFallbackMemory) {
    console.warn(
      '[ARBOR-KK] No MONGO_URI configured. Starting 1-node MongoDB replica set in-memory for transactions...'
    );
    memoryReplSet = await MongoMemoryReplSet.create({
      replSet: { count: 1, storageEngine: 'wiredTiger' },
    });
    const memUri = memoryReplSet.getUri('arbor_kk');
    await mongoose.connect(memUri);
    supportsTransactions = true;
    return { uri: memUri, mode: 'memory-replset', supportsTransactions };
  }

  try {
    await mongoose.connect(targetUri, { serverSelectionTimeoutMS: 4000 });
    const hello = await mongoose.connection.db.admin().command({ hello: 1 }).catch(() => ({}));
    supportsTransactions = Boolean(hello.setName || hello.msg === 'isdbgrid');
    return { uri: targetUri, mode: 'external', supportsTransactions };
  } catch (err) {
    if (!env.mongoFallbackMemory) {
      throw err;
    }
    console.warn(
      `[ARBOR-KK] MongoDB not reachable at ${targetUri} (${err.message}). Starting 1-node MongoDB replica set in-memory for transactions...`
    );
    memoryReplSet = await MongoMemoryReplSet.create({ replSet: { count: 1, storageEngine: 'wiredTiger' } });
    const memUri = memoryReplSet.getUri('arbor_kk');
    await mongoose.connect(memUri);
    supportsTransactions = true;
    return { uri: memUri, mode: 'memory-replset', supportsTransactions };
  }
}

/**
 * Executes an async database operation inside a Mongoose transaction when connected to a replica set
 * (and passes the session cleanly down to every Mongoose write).
 */
export async function runInTransaction(workFn) {
  if (!supportsTransactions) {
    return workFn(null);
  }
  const session = await mongoose.startSession();
  try {
    let result;
    await session.withTransaction(async () => {
      result = await workFn(session);
    });
    return result;
  } finally {
    await session.endSession();
  }
}

export async function disconnectDatabase() {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
  if (memoryReplSet) {
    await memoryReplSet.stop();
    memoryReplSet = null;
  }
  supportsTransactions = false;
}
