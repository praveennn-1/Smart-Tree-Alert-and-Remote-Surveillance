import mongoose from 'mongoose';

const villageSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, unique: true, trim: true },
    taluk: { type: String, required: true, trim: true },
    range: { type: String, required: true, trim: true },
    hillArea: { type: Boolean, default: false },
    ecoSensitive: { type: Boolean, default: false },
    centerGps: {
      lat: { type: Number, required: true },
      lng: { type: Number, required: true },
    },
  },
  { timestamps: true }
);

export const Village = mongoose.model('Village', villageSchema);

