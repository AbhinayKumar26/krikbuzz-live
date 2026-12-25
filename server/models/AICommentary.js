const mongoose = require('mongoose');

const aiCommentarySchema = new mongoose.Schema(
  {
    matchId: { type: String, required: true },
    ballSeq: { type: Number, required: true },
    commentary: { type: String, default: '' },
    status: {
      type: String,
      enum: ['pending', 'completed', 'failed'],
      default: 'pending',
    },
    timestamp: { type: Date, default: Date.now },
  },
  { timestamps: false }
);

aiCommentarySchema.index({ matchId: 1, ballSeq: 1 }, { unique: true });

module.exports = mongoose.model('AICommentary', aiCommentarySchema);
