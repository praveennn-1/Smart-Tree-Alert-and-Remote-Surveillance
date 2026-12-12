import mongoose from 'mongoose';

const slaTimerSchema = new mongoose.Schema(
  {
    applicationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Application',
      required: true,
      unique: true,
    },
    routeType: { type: String, required: true },
    totalSlaDays: { type: Number, required: true },
    startedAt: { type: Date, required: true },
    pausedAt: { type: Date, default: null },
    totalPausedMs: { type: Number, default: 0 },
    dueAt: { type: Date, required: true },
    status: {
      type: String,
      enum: ['RUNNING', 'PAUSED', 'WARNING_75', 'BREACHED', 'COMPLETED'],
      default: 'RUNNING',
    },
    warningSentAt: { type: Date, default: null },
    breachSentAt: { type: Date, default: null },
  },
  { timestamps: true }
);

export const SlaTimer = mongoose.model('SlaTimer', slaTimerSchema);
