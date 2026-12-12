import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import cors from 'cors';
import { env } from './config/env.js';
import { ok, fail, errorMiddleware } from './middleware/errorHandler.js';
import authRoutes from './routes/authRoutes.js';
import deviceRoutes from './routes/deviceRoutes.js';
import alertRoutes from './routes/alertRoutes.js';
import applicationRoutes from './routes/applicationRoutes.js';
import adminRoutes from './routes/adminRoutes.js';
import verifyRoutes from './routes/verifyRoutes.js';
import mediaRoutes from './routes/mediaRoutes.js';
import auditRoutes from './routes/auditRoutes.js';

export function createApp({ io = null } = {}) {
  const app = express();
  app.set('io', io);

  app.use(
    cors({
      origin: env.nodeEnv === 'production' ? true : [env.clientOrigin, 'http://127.0.0.1:5173'],
      credentials: true,
    })
  );

  app.use(
    express.json({
      limit: '2mb',
      verify: (req, _res, buf) => {
        req.rawBody = buf.toString('utf8');
      },
    })
  );

  app.get('/api/health', (_req, res) => {
    return ok(res, {
      status: 'ok',
      platform: 'ARBOR-KK',
      office: "Sub-Collector's Office, Padmanabhapuram, Kanniyakumari",
      utcNow: new Date().toISOString(),
    });
  });

  app.use('/api/auth', authRoutes);
  app.use('/api/device', deviceRoutes);
  app.use('/api/devices', deviceRoutes);
  app.use('/api/alerts', alertRoutes);
  app.use('/api/dashboard', alertRoutes);
  app.use('/api/applications', applicationRoutes);
  app.use('/api/permits', applicationRoutes);
  app.use('/api/admin', adminRoutes);
  app.use('/api/verify', verifyRoutes);
  app.use('/api/media', mediaRoutes);
  app.use('/api', auditRoutes);

  // Serve built frontend in production mode
  const clientDist = path.resolve(env.rootDir, 'client/dist');
  if (env.nodeEnv === 'production' && fs.existsSync(clientDist)) {
    app.use(express.static(clientDist));
    app.get(/^(?!\/api|\/socket\.io).*/, (_req, res) => {
      res.sendFile(path.join(clientDist, 'index.html'));
    });
  }

  app.use('/api', (_req, res) => {
    return fail(res, 404, 'NOT_FOUND', 'Requested API endpoint does not exist.');
  });

  app.use(errorMiddleware);
  return app;
}
