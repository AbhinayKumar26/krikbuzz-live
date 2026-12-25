const Match = require('../models/Match');
const Ball = require('../models/Ball');
const { getMatchScoreboard } = require('../services/scoreboardService');
const { simulateSingleBall } = require('../simulator/ballSimulator');

exports.getMatches = async (req, res, next) => {
  try {
    const matches = await Match.find().sort({ createdAt: -1 }).lean();
    const enriched = await Promise.all(
      matches.map(async (m) => {
        const board = await getMatchScoreboard(m.matchId);
        return {
          matchId: m.matchId,
          title: m.title,
          venue: m.venue,
          status: m.status,
          format: m.format,
          teams: m.teams,
          currentInnings: m.currentInnings,
          target: m.target,
          lastSeq: m.lastSeq,
          currentScore: board ? board.currentScore : null,
        };
      })
    );
    res.status(200).json({ matches: enriched });
  } catch (err) {
    next(err);
  }
};

exports.getMatchById = async (req, res, next) => {
  try {
    const scoreboard = await getMatchScoreboard(req.params.id);
    if (!scoreboard) {
      return res.status(404).json({ error: 'Match not found' });
    }
    res.status(200).json(scoreboard);
  } catch (err) {
    next(err);
  }
};

exports.getBallsSince = async (req, res, next) => {
  try {
    const matchId = req.params.id;
    const since = parseInt(req.query.since, 10) || 0;

    const balls = await Ball.find({ matchId, seq: { $gt: since } })
      .sort({ seq: 1 })
      .lean();

    res.status(200).json({ balls });
  } catch (err) {
    next(err);
  }
};

exports.triggerSimulate = async (req, res, next) => {
  try {
    const result = await simulateSingleBall(req.params.id);
    if (!result) {
      return res.status(409).json({ error: 'Simulation already in progress, retry shortly' });
    }
    res.status(201).json({ ball: result.ball, currentScore: result.scoreboard.currentScore });
  } catch (err) {
    next(err);
  }
};
