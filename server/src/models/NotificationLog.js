import mongoose from 'mongoose';

const notificationLogSchema = new mongoose.Schema(
  {
    provider: { type: String, default: 'MOCK' },
    recipientId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    recipientRole: { type: String, required: true },
    recipientLabel: { type: String, required: true },
    channel: { type: String, enum: ['CONSOLE_DB', 'SMS', 'WHATSAPP', 'SOCKET'], default: 'CONSOLE_DB' },
    alertId: { type: String, index: true },
    areaName: String,
    severity: String,
    message: { type: String, required: true },
    mapLink: String,
    snapshotLink: String,
    sentAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

export const NotificationLog = mongoose.model('NotificationLog', notificationLogSchema);
