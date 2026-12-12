import mongoose from 'mongoose';

const transitPermitSchema = new mongoose.Schema(
  {
    permitType: {
      type: String,
      enum: ['TRANSIT_PERMIT', 'SANDALWOOD_HANDOVER'],
      required: true,
    },
    permitNumber: { type: String, required: true, unique: true },
    applicationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Application',
      required: true,
      unique: true,
    },
    formType: { type: String, required: true },
    propertyMark: { type: String, default: '' },
    vehicleNumber: { type: String, default: '' },
    depotName: { type: String, default: '' },
    validFrom: Date,
    validTo: Date,
    pdfDocId: { type: mongoose.Schema.Types.ObjectId, ref: 'Document' },
    issuedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    issuedByName: String,
    issuedAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

export const TransitPermit = mongoose.model('TransitPermit', transitPermitSchema);
