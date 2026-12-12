import mongoose from 'mongoose';

export const workerWageSchema = new mongoose.Schema(
  {
    workerAlias: { type: String, required: true },
    wageInr: { type: Number, required: true, min: 0 },
  },
  { _id: false }
);

const fellingLogSchema = new mongoose.Schema(
  {
    applicationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Application',
      required: true,
      unique: true,
    },
    loggedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    treesFelled: [
      {
        treeNo: { type: String, required: true },
        species: { type: String, required: true },
      },
    ],
    workerCount: { type: Number, required: true, min: 1 },
    // Strictly restricted to DFO, DISTRICT_COLLECTOR, SUB_COLLECTOR, ADMIN
    wages: [workerWageSchema],
    startPhotos: [{ label: String, url: String }],
    endPhotos: [{ label: String, url: String }],
    unauthorizedTreesFlagged: { type: Boolean, default: false },
    unauthorizedDetails: [{ type: String }],
    loggedAt: { type: Date, default: Date.now },
    postFellingReport: {
      froId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
      froName: String,
      logCount: Number,
      estimatedVolumeCuFt: Number,
      remarks: String,
      docId: { type: mongoose.Schema.Types.ObjectId, ref: 'Document' },
      verifiedAt: Date,
    },
  },
  { timestamps: true }
);

export const FellingLog = mongoose.model('FellingLog', fellingLogSchema);
