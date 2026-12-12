import mongoose from 'mongoose';

export const ALERT_STATUSES = ['NEW', 'ACKNOWLEDGED', 'DISPATCHED', 'RESOLVED'];
export const ALERT_OUTCOMES = ['confirmed_illegal', 'false_alarm', 'permitted', 'unknown'];

const timelineEntrySchema = new mongoose.Schema(
  {
    status: { type: String, enum: ALERT_STATUSES, required: true },
    actorId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    actorName: { type: String, required: true },
    actorRole: { type: String, required: true },
    notes: { type: String, default: '' },
    photos: [{ type: String }],
    timestamp: { type: Date, default: Date.now },
  },
  { _id: false }
);

const alertSchema = new mongoose.Schema(
  {
    alertId: { type: String, required: true, unique: true },
    type: {
      type: String,
      enum: ['ILLEGAL_ACTIVITY', 'DEVICE_OFFLINE', 'CUTTING_MISMATCH'],
      default: 'ILLEGAL_ACTIVITY',
    },
    eventId: { type: String, index: true },
    eventRef: { type: mongoose.Schema.Types.ObjectId, ref: 'SensorEvent' },
    deviceId: { type: String, required: true },
    areaName: { type: String, required: true },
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
    severity: { type: String, enum: ['LOW', 'MEDIUM', 'HIGH'], required: true },
    status: { type: String, enum: ALERT_STATUSES, default: 'NEW' },
    outcome: { type: String, enum: [...ALERT_OUTCOMES, null], default: null },
    sensorSnapshot: {
      soundDb: Number,
      soundPattern: String,
      vibrationLevel: Number,
      motionDetected: Boolean,
      confidence: Number,
      cameraTriggered: Boolean,
      triggeredSignals: [String],
    },
    evidenceSnapshotUrl: { type: String, default: null },
    evidenceClipUrl: { type: String, default: null },
    matchedPermitId: { type: mongoose.Schema.Types.ObjectId, ref: 'Permit', default: null },
    summary: { type: String, default: '' },
    escalationDeadline: { type: Date, required: true },
    escalated: { type: Boolean, default: false },
    escalatedAt: { type: Date, default: null },
    landownerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    assignedOfficers: {
      vaoId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
      forestOfficerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
      subCollectorId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    },
    acknowledgedAt: Date,
    resolvedAt: Date,
    timeline: [timelineEntrySchema],
  },
  { timestamps: true }
);

alertSchema.index({ location: '2dsphere' });
alertSchema.index({ status: 1, escalated: 1, escalationDeadline: 1 });
alertSchema.index({ createdAt: -1 });

export const Alert = mongoose.model('Alert', alertSchema);
