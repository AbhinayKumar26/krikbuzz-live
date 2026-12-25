const Match = require('../models/Match');
const ChatMessage = require('../models/ChatMessage');
const { moderateChatMessage } = require('../ai/moderationService');
const { broadcastCustomEvent } = require('../websocket/wsServer');

const sanitizeText = (str) => {
  return String(str)
    .replace(/<[^>]*>?/gm, '') // Strip HTML tags
    .trim();
};

exports.getChatHistory = async (req, res, next) => {
  try {
    const matchId = req.params.id;
    const messages = await ChatMessage.find({
      matchId,
      moderationStatus: 'approved',
    })
      .sort({ timestamp: -1 })
      .limit(50)
      .lean();

    res.status(200).json({ messages: messages.reverse() });
  } catch (err) {
    next(err);
  }
};

exports.postChatMessage = async (req, res, next) => {
  try {
    const matchId = req.params.id;
    const { text } = req.body;

    if (!text || typeof text !== 'string') {
      return res.status(400).json({ error: 'text is required' });
    }

    const cleanText = sanitizeText(text);
    if (cleanText.length === 0) {
      return res.status(400).json({ error: 'Message cannot be empty' });
    }
    if (cleanText.length > 300) {
      return res.status(400).json({ error: 'Message cannot exceed 300 characters' });
    }

    const match = await Match.findOne({ matchId }).lean();
    if (!match) {
      return res.status(404).json({ error: 'Match not found' });
    }

    // Run moderation BEFORE persisting as approved or broadcasting
    const modResult = await moderateChatMessage(cleanText);

    const saved = await ChatMessage.create({
      userId: req.user._id,
      username: req.user.name,
      matchId,
      text: cleanText,
      moderationStatus: modResult.allowed ? 'approved' : 'blocked',
      moderationReason: modResult.reason,
      timestamp: new Date(),
    });

    if (!modResult.allowed) {
      return res.status(422).json({
        error: 'Message blocked by moderation',
        reason: modResult.reason,
      });
    }

    const payload = {
      _id: saved._id,
      userId: saved.userId,
      username: saved.username,
      matchId: saved.matchId,
      text: saved.text,
      timestamp: saved.timestamp,
    };

    await broadcastCustomEvent(matchId, {
      type: 'chat',
      message: payload,
    });

    return res.status(201).json({ message: payload });
  } catch (err) {
    next(err);
  }
};
