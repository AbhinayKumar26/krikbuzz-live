const Ball = require('../models/Ball');
const AICommentary = require('../models/AICommentary');
const { generateText } = require('./geminiClient');
const { broadcastCustomEvent } = require('../websocket/wsServer');

const buildFallbackCommentary = (ball) => {
  const prefix = `${ball.over - 1}.${ball.ballNumber} ${ball.bowler} to ${ball.batter}:`;
  if (ball.wicket) {
    return `${prefix} OUT! Dismissed (${ball.wicketType || 'wicket'})!`;
  }
  if (ball.extraType === 'wide') {
    return `${prefix} Wide ball signaled, ${ball.totalRuns} extra run added.`;
  }
  if (ball.extraType === 'noball') {
    return `${prefix} No-ball! ${ball.totalRuns} total runs from the delivery.`;
  }
  if (ball.runs === 6) {
    return `${prefix} SIX! Launched cleanly over the ropes for maximum runs!`;
  }
  if (ball.runs === 4) {
    return `${prefix} FOUR! Cracked away to the boundary rope!`;
  }
  if (ball.runs === 0) {
    return `${prefix} Dot ball, tight line and no run taken.`;
  }
  return `${prefix} ${ball.runs} run${ball.runs > 1 ? 's' : ''} added to the total.`;
};

const generateBallCommentary = async (ball) => {
  try {
    // Prevent duplicate generation for the same matchId + ballSeq
    const existing = await AICommentary.findOneAndUpdate(
      { matchId: ball.matchId, ballSeq: ball.seq },
      { $setOnInsert: { status: 'pending', timestamp: new Date() } },
      { upsert: true, returnDocument: 'before' }
    );

    if (existing) return;

    const facts = {
      over: `${ball.over - 1}.${ball.ballNumber}`,
      bowler: ball.bowler,
      batter: ball.batter,
      runsOffBat: ball.runs,
      extras: ball.extras,
      extraType: ball.extraType,
      wicket: ball.wicket,
      wicketType: ball.wicketType,
    };

    const prompt = `You are a live cricket broadcaster. Write ONE crisp commentary sentence (maximum 18 words) describing ONLY this exact ball.
STRICT RULES:
- Use ONLY the JSON facts below.
- NEVER invent player milestones, total match score, fielders, crowd reactions, or previous balls.
- Output plain text only (no quotes, no markdown).

Delivery facts: ${JSON.stringify(facts)}`;

    let commentary = null;
    try {
      commentary = await generateText(prompt, 3500);
    } catch (err) {
      console.warn(`[AI-COMMENTARY] Fallback used for seq ${ball.seq}:`, err.message);
    }

    if (!commentary) {
      commentary = buildFallbackCommentary(ball);
    } else {
      commentary = commentary.replace(/^["']|["']$/g, '').trim();
    }

    await AICommentary.updateOne(
      { matchId: ball.matchId, ballSeq: ball.seq },
      { $set: { commentary, status: 'completed', timestamp: new Date() } }
    );

    await Ball.updateOne(
      { matchId: ball.matchId, seq: ball.seq },
      { $set: { commentary } }
    );

    await broadcastCustomEvent(ball.matchId, {
      type: 'commentary',
      matchId: ball.matchId,
      seq: ball.seq,
      commentary,
    });
  } catch (err) {
    console.error('[AI-COMMENTARY] Error:', err.message);
  }
};

module.exports = { generateBallCommentary };
