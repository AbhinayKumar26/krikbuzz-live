const { askMatchQuestion } = require('../ai/askMatchService');

exports.askMatch = async (req, res, next) => {
  try {
    const matchId = req.params.id;
    const { question } = req.body;

    if (!question || typeof question !== 'string') {
      return res.status(400).json({ error: 'question is required' });
    }

    const answer = await askMatchQuestion(matchId, question);
    return res.status(200).json({ answer });
  } catch (err) {
    next(err);
  }
};
