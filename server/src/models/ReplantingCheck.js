import mongoose from 'mongoose';

const checkSchema = new mongoose.Schema(
  {
    monthInterval: { type: Number, enum: [3, 6, 12], required: true },
    dueDate: { type: Date, required: true },
    status: {
      type: String,
      enum: ['PENDING', 'SUBMITTED', 'VERIFIED'],
      default: 'PENDING',
    },
    survivalCount: { type: Number, default: 0 },
    photoUrl: { type: String, default: '' },
    lat: Number,
    lng: Number,
    remarks: { type: String, default: '' },
    submittedAt: Date,
    verifiedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    verifiedAt: Date,
  },
  { _id: false }
);

const replantingCheckSchema = new mongoose.Schema(
  {
    applicationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Application',
      required: true,
      unique: true,
    },
    ownerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    requiredSaplings: { type: Number, required: true },
    securityDepositInr: { type: Number, default: 0 },
    depositReleased: { type: Boolean, default: false },
    depositReleasedAt: Date,
    checks: [checkSchema],
  },
  { timestamps: true }
);

export const ReplantingCheck = mongoose.model('ReplantingCheck', replantingCheckSchema);
