import mongoose from 'mongoose';

export const enumerationItemSchema = new mongoose.Schema(
  {
    treeNo: { type: String, required: true },
    species: { type: String, required: true },
    girthCm: { type: Number, required: true, min: 5 },
    heightM: { type: Number, required: true, min: 0.5 },
    lat: { type: Number, required: true },
    lng: { type: Number, required: true },
    photoUrl: { type: String, default: '' },
    recordedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    recordedByRole: String,
    recordedAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

export const mahazarSchema = new mongoose.Schema(
  {
    froSigned: { type: Boolean, default: false },
    froSignedAt: Date,
    froName: String,
    vaoSigned: { type: Boolean, default: false },
    vaoSignedAt: Date,
    vaoName: String,
    landownerSigned: { type: Boolean, default: false },
    landownerSignedAt: Date,
    landownerName: String,
    landownerOtpMock: { type: String, default: '' },
    landownerDissentNote: { type: String, default: '' },
  },
  { _id: false }
);

const inspectionSchema = new mongoose.Schema(
  {
    applicationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Application',
      required: true,
      unique: true,
    },
    assignedFroId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    assignedFroName: String,
    scheduledDate: Date,
    noticeSentAt: Date,
    enumerationItems: [enumerationItemSchema],
    mahazar: { type: mahazarSchema, default: () => ({}) },
    reportFormName: { type: String, default: 'Field Inspection Report' },
    reportDocId: { type: mongoose.Schema.Types.ObjectId, ref: 'Document' },
    recommendation: { type: String, enum: ['RECOMMEND', 'RECOMMEND_WITH_CONDITIONS', 'DO_NOT_RECOMMEND', 'PENDING'], default: 'PENDING' },
    remarks: { type: String, default: '' },
    mismatchDetected: { type: Boolean, default: false },
    mismatchDetails: [{ type: String }],
    mismatchExplanation: { type: String, default: '' },
    submittedAt: Date,
  },
  { timestamps: true }
);

export const Inspection = mongoose.model('Inspection', inspectionSchema);
