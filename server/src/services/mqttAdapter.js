import mqtt from 'mqtt';
import { z } from 'zod';
import { env } from '../config/env.js';
import { authenticateDeviceRequest } from '../middleware/deviceAuth.js';
import { ingestDeviceEvent, ingestDeviceHeartbeat } from './alertPipelineService.js';

const heartbeatSchema = z.object({
  deviceId: z.string().min(1),
  battery: z.number().min(0).max(100),
  signal: z.number(),
  timestamp: z.string().datetime(),
});

const eventSchema = z.object({
  deviceId: z.string().min(1),
  eventTime: z.string().datetime(),
  sensors: z.object({
    soundDb: z.number().min(0).max(200),
    soundPattern: z.enum(['chainsaw', 'vehicle', 'axe', 'unknown', 'none']),
    vibrationLevel: z.number().min(0).max(10),
    motionDetected: z.boolean(),
  }),
  confidence: z.number().min(0).max(1),
  location: z.object({
    lat: z.number().min(-90).max(90),
    lng: z.number().min(-180).max(180),
  }),
  cameraTriggered: z.boolean(),
});

export function startMqttAdapter(io) {
  if (!env.mqttBrokerUrl) {
    return null;
  }

  const client = mqtt.connect(env.mqttBrokerUrl, { reconnectPeriod: 5000 });
  const topicWildcard = `${env.mqttTopicPrefix}/+/+`;

  client.on('connect', () => {
    console.log(`[MQTT] Connected to ${env.mqttBrokerUrl}; subscribing to ${topicWildcard}`);
    client.subscribe(topicWildcard);
  });

  client.on('message', async (topic, rawBuffer) => {
    try {
      const parts = topic.split('/');
      const channel = parts[parts.length - 1];
      const topicDeviceId = parts[parts.length - 2];
      const envelope = JSON.parse(rawBuffer.toString('utf8'));
      const payloadStr = JSON.stringify(envelope.payload || {});

      const auth = await authenticateDeviceRequest({
        deviceId: envelope.deviceId || topicDeviceId,
        timestampHeader: envelope.timestamp,
        signatureHeader: envelope.signature,
        payloadStr,
      });

      if (!auth.ok) {
        console.warn(`[MQTT] Rejected message on ${topic}: ${auth.message}`);
        return;
      }

      if (channel === 'heartbeat') {
        const parsed = heartbeatSchema.parse(envelope.payload);
        await ingestDeviceHeartbeat({ device: auth.device, ...parsed, io });
      } else if (channel === 'event') {
        const parsed = eventSchema.parse(envelope.payload);
        await ingestDeviceEvent({ device: auth.device, eventPayload: parsed, io });
      }
    } catch (err) {
      console.error('[MQTT] Message error:', err.message);
    }
  });

  client.on('error', (err) => {
    console.warn(`[MQTT] Connection notice: ${err.message}`);
  });

  return client;
}
