import mongoose from 'mongoose';

const deviceSchema = new mongoose.Schema(
  {
    deviceId: { type: String, required: true, unique: true, trim: true },
    name: { type: String, required: true, trim: true },
    areaName: { type: String, required: true, trim: true },
    taluk: { type: String, default: 'Padmanabhapuram (Kalkulam)' },
    landType: { type: String, enum: ['Government', 'Private'], default: 'Government' },
    // Privacy consent flag: Government land default true; Private landowner requires explicit consent
    consentGiven: { type: Boolean, default: true },
    // SHA-256 hash stored for secret verification record; AES-GCM encrypted key stored hidden (select:false)
    secretKeyHash: { type: String, required: true },
    secretKeyEnc: { type: String, required: true, select: false },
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
    status: { type: String, enum: ['ONLINE', 'OFFLINE'], default: 'ONLINE' },
    battery: { type: Number, default: 100, min: 0, max: 100 },
    signal: { type: Number, default: -65 },
    lastSeen: { type: Date, default: Date.now },
    offlineAlertSent: { type: Boolean, default: false },
    landownerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    assignedOfficers: {
      vaoId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
      forestOfficerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
      subCollectorId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    },
  },
  { timestamps: true }
);

deviceSchema.index({ location: '2dsphere' });
deviceSchema.index({ status: 1, lastSeen: 1 });

export const Device = mongoose.model('Device', deviceSchema);
