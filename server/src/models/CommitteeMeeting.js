import mongoose from 'mongoose';

const memberRemarkSchema = new mongoose.Schema(
  {
    memberId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    memberName: { type: String, required: true },
    department: { type: String, required: true },
    remarks: { type: String, required: true },
    soilConservationNote: { type: String, default: '' },
    createdAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const resolutionSchema = new mongoose.Schema(
  {
    decision: {
      type: String,
      enum: ['APPROVE', 'APPROVE_WITH_CONDITIONS', 'REJECT'],
      required: true,
    },
    minutes: { type: String, required: true },
    conditions: { type: String, default: '' },
    resolutionDocId: { type: mongoose.Schema.Types.ObjectId, ref: 'Document' },
    recordedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    decidedAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const committeeMeetingSchema = new mongoose.Schema(
  {
    applicationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Application',
      required: true,
      unique: true,
    },
    agendaDate: { type: Date, required: true },
    agendaNote: { type: String, default: '' },
    scheduledBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    memberRemarks: [memberRemarkSchema],
    resolution: { type: resolutionSchema, default: null },
  },
  { timestamps: true }
);

export const CommitteeMeeting = mongoose.model('CommitteeMeeting', committeeMeetingSchema);
