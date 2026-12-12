import mongoose from 'mongoose';

export const ROLES = [
  'APPLICANT',
  'LANDOWNER',
  'VAO',
  'TAHSILDAR',
  'DFO_OFFICE_CLERK',
  'DFO',
  'FRO',
  'FORESTER',
  'COMMITTEE_SECRETARY',
  'COMMITTEE_MEMBER',
  'DISTRICT_COLLECTOR',
  'SUB_COLLECTOR',
  'ADMIN',
];

export const OFFICIAL_ROLES = [
  'VAO',
  'TAHSILDAR',
  'DFO_OFFICE_CLERK',
  'DFO',
  'FRO',
  'FORESTER',
  'COMMITTEE_SECRETARY',
  'COMMITTEE_MEMBER',
  'DISTRICT_COLLECTOR',
  'SUB_COLLECTOR',
];

export const jurisdictionSchema = new mongoose.Schema(
  {
    division: { type: String, default: 'Padmanabhapuram Sub-Division' },
    taluks: [{ type: String }],
    villages: [{ type: String }],
    ranges: [{ type: String }],
  },
  { _id: false }
);

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true, select: false },
    // Single role assigned by Admin (strict 1-role-per-user)
    role: { type: String, enum: ROLES, required: true },
    departmentTitle: { type: String, default: '' },
    phone: { type: String, default: '+91 90000 00000' },
    // Always masked (last 4 digits only)
    maskedId: { type: String, default: 'XXXX-XXXX-0000' },
    jurisdiction: { type: jurisdictionSchema, default: () => ({}) },
    consentDefault: { type: Boolean, default: true },
    active: { type: Boolean, default: true },
  },
  { timestamps: true }
);

export const User = mongoose.model('User', userSchema);
