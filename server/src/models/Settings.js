import mongoose from 'mongoose';

const speciesRuleSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    botanicalName: { type: String, default: '' },
    category: {
      type: String,
      enum: ['EXEMPT', 'SCHEDULED', 'SANDALWOOD'],
      default: 'SCHEDULED',
    },
    transitFormType: { type: String, default: 'Form II Timber Transit Pass' },
    handoverRequired: { type: Boolean, default: false },
  },
  { _id: false }
);

const settingsSchema = new mongoose.Schema(
  {
    key: { type: String, unique: true, default: 'default' },
    // Permit Workflow SLA days (sample, verify with office)
    slaDaysByRoute: {
      ROUTE_A: { type: Number, default: 18 },
      ROUTE_B: { type: Number, default: 37 },
      ROUTE_C: { type: Number, default: 37 },
      ROUTE_D: { type: Number, default: 37 },
    },
    slaNote: { type: String, default: 'Sample SLA days — verify with office' },
    hillAreaFormName: { type: String, default: 'Form III (Hill Area Inspection Report)' },
    defaultReplantingMultiplier: { type: Number, default: 5 },
    defaultSecurityDepositPerTreeInr: { type: Number, default: 1500 },
    speciesCatalog: {
      type: [speciesRuleSchema],
      default: [
        { name: 'Teak', botanicalName: 'Tectona grandis', category: 'SCHEDULED', transitFormType: 'Form II Timber Transit Pass' },
        { name: 'Rosewood', botanicalName: 'Dalbergia latifolia', category: 'SCHEDULED', transitFormType: 'Form II Timber Transit Pass' },
        { name: 'Sandalwood', botanicalName: 'Santalum album', category: 'SANDALWOOD', transitFormType: 'BLOCKED_HANDOVER_ONLY', handoverRequired: true },
        { name: 'Jackfruit', botanicalName: 'Artocarpus heterophyllus', category: 'EXEMPT', transitFormType: 'Exempt Village Movement Pass' },
        { name: 'Tamarind', botanicalName: 'Tamarindus indica', category: 'EXEMPT', transitFormType: 'Exempt Village Movement Pass' },
        { name: 'Rubber', botanicalName: 'Hevea brasiliensis', category: 'EXEMPT', transitFormType: 'Exempt Village Movement Pass' },
      ],
    },
    // Sensor scoring & watchdog thresholds
    soundMediumDb: { type: Number, default: 68 },
    soundHighDb: { type: Number, default: 80 },
    vibrationMedium: { type: Number, default: 0.45 },
    vibrationHigh: { type: Number, default: 0.68 },
    confidenceMin: { type: Number, default: 0.6 },
    dedupWindowSeconds: { type: Number, default: 5 },
    escalationMinutes: { type: Number, default: 10 },
    offlineMinutes: { type: Number, default: 15 },
  },
  { timestamps: true }
);

export const Settings = mongoose.model('Settings', settingsSchema);

export async function getActiveSettings(session = null) {
  let doc = await Settings.findOne({ key: 'default' }).session(session);
  if (!doc) {
    const created = await Settings.create([{ key: 'default' }], session ? { session } : {});
    doc = created[0];
  }
  return doc;
}
