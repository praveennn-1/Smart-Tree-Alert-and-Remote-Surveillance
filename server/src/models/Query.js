import mongoose from 'mongoose';

const querySchema = new mongoose.Schema(
  {
    applicationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Application',
      required: true,
      index: true,
    },
    raisedByUserId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    raisedByRole: { type: String, required: true },
    raisedByName: { type: String, required: true },
    question: { type: String, required: true },
    status: { type: String, enum: ['OPEN', 'ANSWERED'], default: 'OPEN' },
    replyText: { type: String, default: '' },
    replyDocIds: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Document' }],
    raisedAt: { type: Date, default: Date.now },
    answeredAt: { type: Date, default: null },
  },
  { timestamps: true }
);

export const Query = mongoose.model('Query', querySchema);
