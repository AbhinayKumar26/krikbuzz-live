const { GoogleGenerativeAI } = require('@google/generative-ai');

// Fast deterministic fallback rules (works even without API key or on AI outage)
const BLOCKED_PATTERNS = [
  /\b(fuck|shit|bitch|asshole|bastard|dick|slut|whore|cunt|motherfucker|madarchod|bhenchod|chutiya|harami|kamina|gandu)\b/i,
  /\b(kill yourself|kys|i will kill you|bomb threat|terrorist attack)\b/i,
  /(https?:\/\/[^\s]+){2,}/i, // Multiple spam links
  /(.)\1{9,}/i, // Repeated character spam e.g. "aaaaaaaaaa"
];

const runRuleBasedCheck = (text) => {
  for (const pattern of BLOCKED_PATTERNS) {
    if (pattern.test(text)) {
      return {
        allowed: false,
        reason: 'Message violates community guidelines (abusive/spam content)',
      };
    }
  }
  return { allowed: true, reason: null };
};

const moderateChatMessage = async (text) => {
  // Step 1: Instant local rule check
  const localCheck = runRuleBasedCheck(text);
  if (!localCheck.allowed) {
    return localCheck;
  }

  // Step 2: AI Moderation using Google Gemini (if key is configured)
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'your_gemini_api_key_here') {
    return { allowed: true, reason: null };
  }

  try {
    const genAI = new GoogleGenerativeAI(apiKey);
    const model = genAI.getGenerativeModel({ model: 'gemini-2.5-flash' });

    const prompt = `You are a strict chat moderator for a live cricket match app.
Analyze the following fan chat message for abusive language, harassment, hate speech, threats, severe profanity, or spam.
Normal cricket banter like "What a six!", "Out!", "Bowled him!", "RCB will win" is ALLOWED.

Message: ${JSON.stringify(text)}

Respond ONLY with valid JSON in this exact format:
{"allowed": true, "reason": null} or {"allowed": false, "reason": "short reason"}`;

    const timeoutPromise = new Promise((_, reject) =>
      setTimeout(() => reject(new Error('Moderation timeout')), 3000)
    );

    const result = await Promise.race([
      model.generateContent(prompt),
      timeoutPromise,
    ]);

    const raw = result.response.text().trim();
    const cleaned = raw.replace(/^```json\s*/i, '').replace(/```$/i, '').trim();
    const parsed = JSON.parse(cleaned);

    if (typeof parsed.allowed === 'boolean') {
      return {
        allowed: parsed.allowed,
        reason: parsed.allowed ? null : parsed.reason || 'Blocked by AI moderation',
      };
    }
    return { allowed: true, reason: null };
  } catch (err) {
    // Fail-safe: fallback rules already ran, so don't crash chat on AI timeout
    console.warn('[MODERATION] AI fallback used:', err.message);
    return { allowed: true, reason: null };
  }
};

module.exports = { moderateChatMessage };
