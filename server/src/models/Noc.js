import mongoose from 'mongoose';

const nocSchema = new mongoose.Schema(
  {
    applicationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Application',
      required: true,
      index: true,
    },
    coOwnerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    coOwnerName: { type: String, required: true },
    surveyNumber: { type: String, required: true },
    treeListHash: { type: String, required: true },
    status: {
      type: String,
      enum: ['PENDING', 'SIGNED', 'REJECTED', 'VOIDED'],
      default: 'PENDING',
    },
    documentUrl: { type: String, default: '' },
    documentHash: { type: String, default: '' },
    remarks: { type: String, default: '' },
    signedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

export const NOC = mongoose.model('NOC', nocSchema);
