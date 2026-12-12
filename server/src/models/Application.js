import mongoose from 'mongoose';

export const APPLICATION_STATES = [
  'DRAFT',
  'AWAITING_CONSENT',
  'SUBMITTED',
  'FOREST_SCRUTINY',
  'QUERY_RAISED',
  'ASSIGNED_TO_FRO',
  'INSPECTION_SCHEDULED',
  'INSPECTED',
  'COMMITTEE_PENDING',
  'COMMITTEE_DECIDED',
  'SANCTION_PENDING',
  'APPROVED',
  'REJECTED',
  'FELLING_IN_PROGRESS',
  'POST_FELLING_VERIFIED',
  'TRANSIT_ISSUED',
  'HANDED_OVER',
  'REPLANTING_MONITORING',
  'CLOSED',
];

export const REVENUE_STATES = [
  'NOT_STARTED',
  'VAO_PENDING',
  'TAHSILDAR_PENDING',
  'REVENUE_VERIFIED',
  'REVENUE_RETURNED',
  'REVENUE_REJECTED',
];

const treeItemSchema = new mongoose.Schema(
  {
    treeNo: { type: String, required: true },
    species: { type: String, required: true },
    count: { type: Number, required: true, min: 1 },
    approxGirthCm: { type: Number, required: true, min: 10 },
    photoUrl: { type: String, default: '' },
    lat: { type: Number },
    lng: { type: Number },
  },
  { _id: false }
);

const timelineItemSchema = new mongoose.Schema(
  {
    stage: { type: String, required: true },
    fromState: { type: String, default: '' },
    toState: { type: String, required: true },
    actorId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    actorRole: { type: String, required: true },
    actorName: { type: String, required: true },
    action: { type: String, required: true },
    reason: { type: String, default: '' },
    documentIds: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Document' }],
    timestamp: { type: Date, default: Date.now },
  },
  { _id: false }
);

const oversightCommentSchema = new mongoose.Schema(
  {
    actorId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    actorName: String,
    actorRole: String,
    comment: String,
    escalated: { type: Boolean, default: false },
    timestamp: { type: Date, default: Date.now },
  },
  { _id: false }
);

const applicationSchema = new mongoose.Schema(
  {
    acknowledgmentNumber: { type: String, unique: true, sparse: true },
    orderNumber: { type: String, unique: true, sparse: true },
    routeType: {
      type: String,
      enum: ['ROUTE_A', 'ROUTE_B', 'ROUTE_C', 'ROUTE_D'],
      required: true,
    },
    effectiveRoute: {
      type: String,
      enum: ['ROUTE_A', 'ROUTE_B', 'ROUTE_C'],
      required: true,
    },
    applicantId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    applicantType: {
      type: String,
      enum: ['LANDOWNER', 'BUYER_CONTRACTOR', 'GOVT_UTILITY'],
      required: true,
    },
    applicantName: { type: String, required: true },
    applicantMaskedId: { type: String, required: true },
    firmDetails: {
      firmName: { type: String, default: '' },
      propertyMark: { type: String, default: '' },
    },
    surveyParcelId: { type: mongoose.Schema.Types.ObjectId, ref: 'SurveyParcel' },
    surveyNumber: { type: String, required: true, trim: true },
    village: { type: String, required: true, trim: true },
    taluk: { type: String, required: true, trim: true },
    range: { type: String, required: true, trim: true },
    landCategory: {
      type: String,
      enum: ['PATTA', 'HILL_PRIVATE_FOREST', 'GOVERNMENT'],
      default: 'PATTA',
    },
    location: {
      type: {
        type: String,
        enum: ['Point', 'Polygon'],
        required: true,
      },
      coordinates: {
        type: mongoose.Schema.Types.Mixed,
        required: true,
      },
    },
    purpose: {
      type: String,
      enum: ['domestic', 'sale', 'land_clearing', 'public_work'],
      required: true,
    },
    trees: { type: [treeItemSchema], validate: [(v) => v.length > 0, 'At least one tree item required'] },
    totalTrees: { type: Number, required: true, min: 1 },
    treeListHash: { type: String, required: true },

    // Dual-channel parallel state tracking
    state: { type: String, enum: APPLICATION_STATES, default: 'DRAFT' },
    revenueState: { type: String, enum: REVENUE_STATES, default: 'NOT_STARTED' },
    revenueVerified: { type: Boolean, default: false },
    revenueRemarks: { type: String, default: '' },

    assignedFroId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    assignedFroName: { type: String, default: '' },

    // ROUTE_D utility compensation / notice tracking
    routeDNotice: {
      noticeIssued: { type: Boolean, default: false },
      noticeIssuedAt: Date,
      compensationValuationInr: { type: Number, default: 0 },
      landownerResponse: {
        type: String,
        enum: ['PENDING', 'CONSENTED', 'OBJECTION_RECORDED'],
        default: 'PENDING',
      },
      responseNotes: { type: String, default: '' },
    },

    // Active permit window & summary (used by Sensor Monitoring geospatial cross-check!)
    validFrom: { type: Date, default: null },
    validTo: { type: Date, default: null },
    rejectionReason: { type: String, default: '' },
    submittedAt: { type: Date, default: null },
    closedAt: { type: Date, default: null },

    timeline: [timelineItemSchema],
    oversightComments: [oversightCommentSchema],
  },
  { timestamps: true }
);

applicationSchema.index({ location: '2dsphere' });
applicationSchema.index({ state: 1, validFrom: 1, validTo: 1 });
applicationSchema.index({ village: 1, taluk: 1, range: 1 });

export const Application = mongoose.model('Application', applicationSchema);
