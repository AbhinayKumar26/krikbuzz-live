const Ball = require('../models/Ball');
const Prediction = require('../models/Prediction');
const { broadcastCustomEvent } = require('../websocket/wsServer');

const BUCKETS = ['0-5', '6-10', '11+'];

const getBucketForRuns = (runs) => {
  if (runs <= 5) return '0-5';
  if (runs <= 10) return '6-10';
  return '11+';
};

const calculatePoints = (predictedBucket, actualBucket) => {
  const pIdx = BUCKETS.indexOf(predictedBucket);
  const aIdx = BUCKETS.indexOf(actualBucket);
  if (pIdx === -1 || aIdx === -1) return 0;

  const diff = Math.abs(pIdx - aIdx);
  if (diff === 0) return 10; // Exact match
  if (diff === 1) return 3;  // Adjacent bucket
  return 0;
};

const scoreOverPredictions = async (matchId, innings, over) => {
  try {
    const pending = await Prediction.find({
      matchId,
      innings,
      over,
      status: 'pending',
    });

    if (pending.length === 0) return;

    const overBalls = await Ball.find({ matchId, innings, over }).lean();
    const actualRuns = overBalls.reduce((sum, b) => sum + b.totalRuns, 0);
    const actualBucket = getBucketForRuns(actualRuns);

    const bulkOps = pending.map((pred) => {
      const points = calculatePoints(pred.bucket, actualBucket);
      return {
        updateOne: {
          filter: { _id: pred._id },
          update: {
            $set: {
              actualRuns,
              actualBucket,
              points,
              status: 'scored',
            },
          },
        },
      };
    });

    await Prediction.bulkWrite(bulkOps);

    await broadcastCustomEvent(matchId, {
      type: 'prediction_scored',
      matchId,
      innings,
      over,
      actualRuns,
      actualBucket,
      scoredCount: pending.length,
    });

    console.log(
      `[PREDICTIONS] Scored ${pending.length} predictions for ${matchId} Inn ${innings} Over ${over} (${actualRuns} runs -> ${actualBucket})`
    );
  } catch (err) {
    console.error('[PREDICTIONS] Scoring error:', err.message);
  }
};

module.exports = {
  BUCKETS,
  getBucketForRuns,
  calculatePoints,
  scoreOverPredictions,
};
