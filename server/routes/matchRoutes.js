const express = require('express');
const router = express.Router();
const {
  getMatches,
  getMatchById,
  getBallsSince,
  triggerSimulate,
} = require('../controllers/matchController');
const {
  submitPrediction,
  getMyPredictions,
  getLeaderboard,
} = require('../controllers/predictionController');
const {
  getChatHistory,
  postChatMessage,
} = require('../controllers/chatController');
const { askMatch } = require('../controllers/aiController');
const { protect, requireAdmin } = require('../middleware/auth');
const chatRateLimiter = require('../middleware/chatRateLimiter');

router.get('/', getMatches);
router.get('/:id', getMatchById);
router.get('/:id/balls', getBallsSince);
router.post('/:id/simulate', protect, requireAdmin, triggerSimulate);

// Predictions & Leaderboard
router.post('/:id/predictions', protect, submitPrediction);
router.get('/:id/predictions/me', protect, getMyPredictions);
router.get('/:id/leaderboard', getLeaderboard);

// Fan Chat
router.get('/:id/chat', getChatHistory);
router.post('/:id/chat', protect, chatRateLimiter, postChatMessage);

// Ask the Match AI
router.post('/:id/ask', askMatch);

module.exports = router;
