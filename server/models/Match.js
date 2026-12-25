const mongoose = require('mongoose');

const inningsSummarySchema = new mongoose.Schema(
  {
    innings: Number,
    battingTeam: String,
    runs: Number,
    wickets: Number,
    overs: String,
    topScorer: String,
    bestBowler: String,
    highlights: [String],
    summary: String,
    generatedAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const matchSchema = new mongoose.Schema(
  {
    matchId: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    title: { type: String, required: true },
    teams: {
      home: { name: String, shortName: String, players: [String] },
      away: { name: String, shortName: String, players: [String] },
    },
    venue: { type: String, default: 'Wankhede Stadium, Mumbai' },
    toss: { type: String, default: 'India won the toss and elected to bat' },
    format: { type: String, default: 'T20' },
    maxOvers: { type: Number, default: 20 },
    status: {
      type: String,
      enum: ['upcoming', 'live', 'completed'],
      default: 'live',
    },
    currentInnings: { type: Number, default: 1 },
    lastSeq: { type: Number, default: 0 },
    target: { type: Number, default: null },
    inningsSummaries: [inningsSummarySchema],
  },
  { timestamps: true }
);

module.exports = mongoose.model('Match', matchSchema);
