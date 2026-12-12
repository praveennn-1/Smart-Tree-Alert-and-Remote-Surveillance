import mongoose from 'mongoose';

const parcelOwnerSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    name: { type: String, required: true },
    maskedId: { type: String, default: 'XXXX-XXXX-0000' },
    ownerType: { type: String, enum: ['PRIMARY', 'CO_OWNER'], default: 'PRIMARY' },
  },
  { _id: false }
);

const surveyParcelSchema = new mongoose.Schema(
  {
    surveyNumber: { type: String, required: true, trim: true },
    village: { type: String, required: true, trim: true },
    taluk: { type: String, required: true, trim: true },
    range: { type: String, required: true, trim: true },
    landCategory: {
      type: String,
      enum: ['PATTA', 'HILL_PRIVATE_FOREST', 'GOVERNMENT'],
      default: 'PATTA',
    },
    areaHectares: { type: Number, default: 0.45 },
    pattaNumber: { type: String, default: 'PATTA-SAMPLE-001' },
    owners: [parcelOwnerSchema],
    geometry: {
      type: {
        type: String,
        enum: ['Point', 'Polygon'],
        default: 'Polygon',
      },
      coordinates: {
        type: mongoose.Schema.Types.Mixed,
        required: true,
      },
    },
  },
  { timestamps: true }
);

surveyParcelSchema.index({ surveyNumber: 1, village: 1 }, { unique: true });
surveyParcelSchema.index({ geometry: '2dsphere' });

export const SurveyParcel = mongoose.model('SurveyParcel', surveyParcelSchema);
