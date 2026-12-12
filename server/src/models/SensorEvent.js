import mongoose from 'mongoose';

const sensorEventSchema = new mongoose.Schema(
  {
    eventId: { type: String, required: true, unique: true },
    deviceId: { type: String, required: true, index: true },
    deviceRef: { type: mongoose.Schema.Types.ObjectId, ref: 'Device', required: true },
    eventTime: { type: Date, required: true },
    sensors: {
      soundDb: { type: Number, required: true },
      soundPattern: {
        type: String,
        enum: ['chainsaw', 'vehicle', 'axe', 'unknown', 'none'],
        required: true,
      },
      vibrationLevel: { type: Number, required: true },
      motionDetected: { type: Boolean, required: true },
    },
    confidence: { type: Number, required: true, min: 0, max: 1 },
    location: {
      type: {
        type: String,
        enum: ['Point'],
        default: 'Point',
      },
      coordinates: {
        type: [Number], // [lng, lat]
        required: true,
      },
    },
    cameraTriggered: { type: Boolean, default: false },
    severity: { type: String, enum: ['LOW', 'MEDIUM', 'HIGH'], required: true },
    triggeredSignals: [{ type: String }],
    classification: {
      type: String,
      enum: ['PERMITTED_ACTIVITY', 'SUSPECTED_ILLEGAL'],
      required: true,
    },
    matchedPermitId: { type: mongoose.Schema.Types.ObjectId, ref: 'Permit', default: null },
    evidence: {
      snapshotKey: String,
      snapshotMime: String,
      clipKey: String,
      clipMime: String,
      receivedAt: Date,
    },
  },
  { timestamps: true }
);

sensorEventSchema.index({ location: '2dsphere' });
sensorEventSchema.index({ deviceId: 1, eventTime: -1 });

export const SensorEvent = mongoose.model('SensorEvent', sensorEventSchema);
