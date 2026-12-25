const Match = require('../models/Match');
const Ball = require('../models/Ball');
const Prediction = require('../models/Prediction');
const { BUCKETS } = require('../services/predictionService');

exports.submitPrediction = async (req, res, next) => {
  try {
    const matchId = req.params.id;
    const { innings, over, bucket } = req.body;

    // 1. Validate payload
    if (![1, 2].includes(Number(innings))) {
      return res.status(400).json({ error: 'innings must be 1 or 2' });
    }
    const overNum = Number(over);
    if (!Number.isInteger(overNum) || overNum < 1 || overNum > 20) {
      return res.status(400).json({ error: 'over must be an integer between 1 and 20' });
    }
    if (!BUCKETS.includes(bucket)) {
      return res.status(400).json({ error: 'bucket must be one of: 0-5, 6-10, 11+' });
    }

    // 2. Check match exists
    const match = await Match.findOne({ matchId }).lean();
    if (!match) {
      return res.status(404).json({ error: 'Match not found' });
    }

    // 3. Server-side locking: cannot predict for past innings or an over that has already started
    if (Number(innings) < match.currentInnings) {
      return res.status(400).json({ error: 'Prediction locked: innings already completed' });
    }

    const overStarted = await Ball.exists({
      matchId,
      innings: Number(innings),
      over: { $gte: overNum },
    });

    if (overStarted) {
      return res.status(400).json({
        error: `Prediction locked: Over ${overNum} has already started`,
      });
    }

    // 4. Create prediction (DB unique index enforces 1 per user/match/innings/over)
    const prediction = await Prediction.create({
      userId: req.user._id,
      matchId,
      innings: Number(innings),
      over: overNum,
      bucket,
      status: 'pending',
    });

    return res.status(201).json({ prediction });
  } catch (err) {
    if (err.code === 11000) {
      return res.status(409).json({
        error: 'You have already submitted a prediction for this over',
      });
    }
    next(err);
  }
};

exports.getMyPredictions = async (req, res, next) => {
  try {
    const predictions = await Prediction.find({
      matchId: req.params.id,
      userId: req.user._id,
    })
      .sort({ innings: -1, over: -1 })
      .lean();

    res.status(200).json({ predictions });
  } catch (err) {
    next(err);
  }
};

exports.getLeaderboard = async (req, res, next) => {
  try {
    const matchId = req.params.id;

    const rows = await Prediction.aggregate([
      { $match: { matchId } },
      {
        $group: {
          _id: '$userId',
          totalPoints: { $sum: '$points' },
          totalPredictions: { $sum: 1 },
          correctPredictions: {
            $sum: { $cond: [{ $eq: ['$points', 10] }, 1, 0] },
          },
        },
      },
      {
        $lookup: {
          from: 'users',
          localField: '_id',
          foreignField: '_id',
          as: 'user',
        },
      },
      { $unwind: '$user' },
      {
        $project: {
          userId: '$_id',
          username: '$user.name',
          totalPoints: 1,
          totalPredictions: 1,
          correctPredictions: 1,
          accuracy: {
            $cond: [
              { $gt: ['$totalPredictions', 0] },
              {
                $round: [
                  { $multiply: [{ $divide: ['$correctPredictions', '$totalPredictions'] }, 100] },
                  1,
                ],
              },
              0,
            ],
          },
        },
      },
      // Deterministic tie-breaking
      { $sort: { totalPoints: -1, correctPredictions: -1, username: 1 } },
      { $limit: 50 },
    ]);

    const leaderboard = rows.map((row, index) => ({
      rank: index + 1,
      ...row,
    }));

    res.status(200).json({ leaderboard });
  } catch (err) {
    next(err);
  }
};
