const mongoose = require('mongoose');

const chatMessageSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    username: { type: String, required: true },
    matchId: { type: String, required: true, index: true },
    text: { type: String, required: true, maxlength: 300 },
    moderationStatus: {
      type: String,
      enum: ['approved', 'blocked'],
      default: 'approved',
    },
    moderationReason: { type: String, default: null },
    timestamp: { type: Date, default: Date.now },
  },
  { timestamps: false }
);

chatMessageSchema.index({ matchId: 1, timestamp: -1 });

module.exports = mongoose.model('ChatMessage', chatMessageSchema);
