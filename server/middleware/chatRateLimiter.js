const { getRedisClients } = require('../config/redis');

// Fallback memory store: Map<userId, number[]>
const memoryWindows = new Map();
const WINDOW_MS = 10000; // 10 seconds
const MAX_MESSAGES = 5;

const chatRateLimiter = async (req, res, next) => {
  try {
    const userId = String(req.user._id);
    const { rateLimitClient } = getRedisClients();

    // 1. Redis-backed shared rate limiting (multi-instance ready)
    if (rateLimitClient && rateLimitClient.status === 'ready') {
      const bucket = Math.floor(Date.now() / WINDOW_MS);
      const key = `rl:chat:${userId}:${bucket}`;
      const count = await rateLimitClient.incr(key);
      if (count === 1) {
        await rateLimitClient.pexpire(key, WINDOW_MS);
      }
      if (count > MAX_MESSAGES) {
        return res.status(429).json({
          error: 'Too many messages. Limit is 5 messages per 10 seconds.',
        });
      }
      return next();
    }

    // 2. In-memory sliding window fallback
    const now = Date.now();
    const timestamps = (memoryWindows.get(userId) || []).filter(
      (ts) => now - ts < WINDOW_MS
    );

    if (timestamps.length >= MAX_MESSAGES) {
      memoryWindows.set(userId, timestamps);
      return res.status(429).json({
        error: 'Too many messages. Limit is 5 messages per 10 seconds.',
      });
    }

    timestamps.push(now);
    memoryWindows.set(userId, timestamps);
    next();
  } catch (err) {
    next(err);
  }
};

module.exports = chatRateLimiter;
