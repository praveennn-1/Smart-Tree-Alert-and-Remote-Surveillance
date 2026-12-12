import mongoose from 'mongoose';

const documentSchema = new mongoose.Schema(
  {
    applicationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Application',
      required: true,
      index: true,
    },
    docType: { type: String, required: true },
    stage: { type: String, required: true },
    issuedByRole: { type: String, required: true },
    issuedByUserId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    issuedByName: { type: String, required: true },
    fileUrl: { type: String, required: true },
    storageKey: { type: String, required: true },
    fileHash: { type: String, required: true },
    version: { type: Number, default: 1, min: 1 },
    correctionReason: { type: String, default: '' },
    stageLocked: { type: Boolean, default: false },
    timestamp: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

documentSchema.index({ applicationId: 1, docType: 1, version: -1 });

export const Document = mongoose.model('Document', documentSchema);
