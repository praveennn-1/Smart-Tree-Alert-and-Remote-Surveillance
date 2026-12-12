import mongoose from 'mongoose';

const consentSchema = new mongoose.Schema(
  {
    applicationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Application',
      required: true,
      index: true,
    },
    ownerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    ownerName: { type: String, required: true },
    surveyNumber: { type: String, required: true },
    exactTrees: [
      {
        species: String,
        count: Number,
        approxGirthCm: Number,
      },
    ],
    // Tied directly to frozen hash of application tree list
    treeListHash: { type: String, required: true },
    validityPeriodDays: { type: Number, required: true, min: 1 },
    damageResponsibilityAccepted: { type: Boolean, required: true },
    paymentTerms: { type: String, default: '' },
    decision: {
      type: String,
      enum: ['PENDING', 'ACCEPTED', 'REJECTED', 'VOIDED'],
      default: 'PENDING',
    },
    remarks: { type: String, default: '' },
    decidedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

export const Consent = mongoose.model('Consent', consentSchema);
