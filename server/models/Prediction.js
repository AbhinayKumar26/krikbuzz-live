const mongoose = require('mongoose');

const predictionSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    matchId: { type: String, required: true, index: true },
    innings: { type: Number, required: true, enum: [1, 2] },
    over: { type: Number, required: true },
    bucket: {
      type: String,
      required: true,
      enum: ['0-5', '6-10', '11+'],
    },
    actualRuns: { type: Number, default: null },
    actualBucket: { type: String, default: null },
    points: { type: Number, default: 0 },
    status: {
      type: String,
      enum: ['pending', 'scored'],
      default: 'pending',
    },
  },
  { timestamps: true }
);

// Prevent duplicate predictions for the same user, match, innings, and over
predictionSchema.index(
  { userId: 1, matchId: 1, innings: 1, over: 1 },
  { unique: true }
);

module.exports = mongoose.model('Prediction', predictionSchema);
