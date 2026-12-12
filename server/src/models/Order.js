import mongoose from 'mongoose';

const orderSchema = new mongoose.Schema(
  {
    orderNumber: { type: String, required: true, unique: true },
    applicationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Application',
      required: true,
      unique: true,
    },
    sanctioningAuthorityId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    sanctioningAuthorityRole: { type: String, required: true },
    sanctioningAuthorityName: { type: String, required: true },
    surveyNumber: { type: String, required: true },
    village: { type: String, required: true },
    approvedTrees: [
      {
        treeNo: String,
        species: String,
        girthCm: Number,
      },
    ],
    totalApprovedCount: { type: Number, required: true },
    validFrom: { type: Date, required: true },
    validTo: { type: Date, required: true },
    replantingCount: { type: Number, required: true },
    securityDepositInr: { type: Number, required: true },
    conditions: { type: String, default: '' },
    pdfDocId: { type: mongoose.Schema.Types.ObjectId, ref: 'Document' },
    qrVerifyUrl: { type: String, required: true },
    issuedAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

export const Order = mongoose.model('Order', orderSchema);
