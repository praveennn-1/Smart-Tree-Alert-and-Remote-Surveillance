import http from 'node:http';
import jwt from 'jsonwebtoken';
import { Server as SocketIOServer } from 'socket.io';
import { env } from './config/env.js';
import { connectDatabase } from './config/db.js';
import { createApp } from './app.js';
import { seedDatabase } from './seed.js';
import { Application } from './models/Application.js';
import { SurveyParcel } from './models/SurveyParcel.js';
import { Device } from './models/Device.js';
import { SensorEvent } from './models/SensorEvent.js';
import { Alert } from './models/Alert.js';
import { startSchedulers } from './services/schedulerService.js';
import { startMqttAdapter } from './services/mqttAdapter.js';

async function bootstrap() {
  const dbInfo = await connectDatabase();
  await Promise.all([
    Application.init(),
    SurveyParcel.init(),
    Device.init(),
    SensorEvent.init(),
    Alert.init(),
  ]);
  await seedDatabase({ reset: false });

  const server = http.createServer();
  const io = new SocketIOServer(server, {
    cors: {
      origin: env.nodeEnv === 'production' ? true : [env.clientOrigin, 'http://127.0.0.1:5173'],
      credentials: true,
    },
  });

  io.use((socket, next) => {
    try {
      const token = socket.handshake.auth?.token || socket.handshake.query?.token;
      if (!token) return next(new Error('Socket authentication required'));
      const decoded = jwt.verify(String(token), env.jwtSecret);
      socket.user = decoded;
      return next();
    } catch {
      return next(new Error('Invalid socket token'));
    }
  });

  io.on('connection', (socket) => {
    const role = socket.user?.role;
    const sub = socket.user?.sub;
    if (role) socket.join(`role:${role}`);
    if (sub) socket.join(`user:${sub}`);
  });

  const app = createApp({ io });
  server.on('request', app);

  startSchedulers(io);
  startMqttAdapter(io);

  server.listen(env.port, '0.0.0.0', () => {
    console.log(
      `[ARBOR-KK] Server listening on http://0.0.0.0:${env.port} (DB: ${dbInfo.mode})`
    );
  });
}

bootstrap().catch((err) => {
  console.error('[ARBOR-KK] Fatal startup error:', err);
  process.exit(1);
});
