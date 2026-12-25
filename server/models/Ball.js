const mongoose = require('mongoose');

const ballSchema = new mongoose.Schema(
  {
    matchId: { type: String, required: true, index: true },
    innings: { type: Number, required: true, enum: [1, 2] },
    seq: { type: Number, required: true },
    over: { type: Number, required: true }, // 1-based over number (e.g., 1..20)
    ballNumber: { type: Number, required: true }, // Legal ball in over (1..6)
    battingTeam: { type: String, required: true },
    bowlingTeam: { type: String, required: true },
    batter: { type: String, required: true },
    nonStriker: { type: String, required: true },
    bowler: { type: String, required: true },
    runs: { type: Number, default: 0 }, // Runs off bat
    extras: { type: Number, default: 0 },
    extraType: {
      type: String,
      enum: ['none', 'wide', 'noball', 'bye', 'legbye'],
      default: 'none',
    },
    totalRuns: { type: Number, default: 0 }, // runs + extras
    wicket: { type: Boolean, default: false },
    wicketType: { type: String, default: null },
    dismissedBatter: { type: String, default: null },
    isLegal: { type: Boolean, default: true },
    commentary: { type: String, default: '' },
    timestamp: { type: Date, default: Date.now },
  },
  { timestamps: false }
);

// Enforce unique sequence number per match
ballSchema.index({ matchId: 1, seq: 1 }, { unique: true });
ballSchema.index({ matchId: 1, innings: 1, over: 1 });

module.exports = mongoose.model('Ball', ballSchema);
