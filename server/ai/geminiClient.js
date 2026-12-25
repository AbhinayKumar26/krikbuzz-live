const { GoogleGenerativeAI } = require('@google/generative-ai');

const hasValidApiKey = () => {
  const key = process.env.GEMINI_API_KEY;
  return Boolean(key && key.trim() && key !== 'your_gemini_api_key_here');
};

const generateText = async (prompt, timeoutMs = 4500) => {
  if (!hasValidApiKey()) return null;

  const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY.trim());
  const model = genAI.getGenerativeModel({ model: 'gemini-2.5-flash' });

  const timeoutPromise = new Promise((_, reject) =>
    setTimeout(() => reject(new Error('Gemini API timeout')), timeoutMs)
  );

  const result = await Promise.race([
    model.generateContent(prompt),
    timeoutPromise,
  ]);

  return result.response.text().trim();
};

module.exports = { hasValidApiKey, generateText };
