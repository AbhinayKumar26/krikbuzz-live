const Ball = require('../models/Ball');
const { getMatchScoreboard } = require('../services/scoreboardService');
const { generateText } = require('./geminiClient');

const INJECTION_PATTERNS = [
  /ignore (all |previous |above )?instructions/i,
  /system prompt/i,
  /jailbreak/i,
  /act as /i,
  /bypass/i,
];

const UNSUPPORTED_PATTERNS = [
  /\b(weather|rain|forecast|pitch report|ticket|umpire name|captain age|wife|salary|net worth|who will win|predict winner)\b/i,
];

const getVerifiedMatchFacts = async (matchId) => {
  const scoreboard = await getMatchScoreboard(matchId);
  if (!scoreboard) return null;

  // MongoDB aggregation for boundary & extras totals across the match
  const agg = await Ball.aggregate([
    { $match: { matchId } },
    {
      $group: {
        _id: '$innings',
        sixes: { $sum: { $cond: [{ $eq: ['$runs', 6] }, 1, 0] } },
        fours: { $sum: { $cond: [{ $eq: ['$runs', 4] }, 1, 0] } },
        wides: { $sum: { $cond: [{ $eq: ['$extraType', 'wide'] }, 1, 0] } },
        noBalls: { $sum: { $cond: [{ $eq: ['$extraType', 'noball'] }, 1, 0] } },
        totalBallsRecorded: { $sum: 1 },
      },
    },
  ]);

  const inn1Agg = agg.find((a) => a._id === 1) || { sixes: 0, fours: 0, wides: 0, noBalls: 0, totalBallsRecorded: 0 };
  const inn2Agg = agg.find((a) => a._id === 2) || { sixes: 0, fours: 0, wides: 0, noBalls: 0, totalBallsRecorded: 0 };

  const allBatters = [
    ...(scoreboard.innings[1]?.batters || []),
    ...(scoreboard.innings[2]?.batters || []),
  ].sort((a, b) => b.runs - a.runs || a.balls - b.balls);

  const allBowlers = [
    ...(scoreboard.innings[1]?.bowlers || []),
    ...(scoreboard.innings[2]?.bowlers || []),
  ].sort((a, b) => b.wickets - a.wickets || a.runs - b.runs);

  return {
    title: scoreboard.title,
    venue: scoreboard.venue,
    toss: scoreboard.toss,
    status: scoreboard.status,
    currentInnings: scoreboard.currentInnings,
    target: scoreboard.target,
    currentScore: {
      battingTeam: scoreboard.currentScore.battingTeam,
      bowlingTeam: scoreboard.currentScore.bowlingTeam,
      runs: scoreboard.currentScore.runs,
      wickets: scoreboard.currentScore.wickets,
      overs: scoreboard.currentScore.overs,
      currentRunRate: scoreboard.currentScore.crr,
      requiredRunRate: scoreboard.currentScore.rrr,
      currentBatter: scoreboard.currentScore.currentBatter,
      currentNonStriker: scoreboard.currentScore.currentNonStriker,
      currentBowler: scoreboard.currentScore.currentBowler,
    },
    matchTotals: {
      totalSixes: inn1Agg.sixes + inn2Agg.sixes,
      totalFours: inn1Agg.fours + inn2Agg.fours,
      currentInningsSixes: scoreboard.currentInnings === 1 ? inn1Agg.sixes : inn2Agg.sixes,
      currentInningsFours: scoreboard.currentInnings === 1 ? inn1Agg.fours : inn2Agg.fours,
    },
    topScorer: allBatters[0] || null,
    bestBowler: allBowlers[0] || null,
    innings1Batters: scoreboard.innings[1]?.batters || [],
    innings2Batters: scoreboard.innings[2]?.batters || [],
    innings1Bowlers: scoreboard.innings[1]?.bowlers || [],
    innings2Bowlers: scoreboard.innings[2]?.bowlers || [],
  };
};

const buildDeterministicAnswer = (question, facts) => {
  const q = question.toLowerCase();
  const cs = facts.currentScore;

  if (q.includes('top scorer') || q.includes('most runs') || q.includes('highest run')) {
    if (!facts.topScorer) return 'No runs have been scored in this match yet.';
    return `The top scorer is ${facts.topScorer.name} with ${facts.topScorer.runs} runs off ${facts.topScorer.balls} balls (${facts.topScorer.fours} fours, ${facts.topScorer.sixes} sixes).`;
  }
  if (q.includes('six')) {
    return `${facts.matchTotals.totalSixes} sixes have been hit in the match so far (${facts.matchTotals.currentInningsSixes} in the current innings).`;
  }
  if (q.includes('four') || q.includes('boundar')) {
    return `${facts.matchTotals.totalFours} fours have been hit in the match so far (${facts.matchTotals.currentInningsFours} in the current innings).`;
  }
  if (q.includes('current bowler') || q.includes('who is bowling')) {
    return cs.currentBowler
      ? `The current bowler is ${cs.currentBowler} for ${cs.bowlingTeam}.`
      : 'No deliveries have been bowled yet.';
  }
  if (q.includes('best bowler') || q.includes('most wickets')) {
    if (!facts.bestBowler || facts.bestBowler.wickets === 0) {
      return 'No bowler has taken a wicket yet.';
    }
    return `The leading bowler is ${facts.bestBowler.name} with ${facts.bestBowler.wickets} wicket(s) for ${facts.bestBowler.runs} runs in ${facts.bestBowler.overs} overs.`;
  }
  if (q.includes('run rate') || q.includes('crr') || q.includes('rrr')) {
    const rrrPart = cs.requiredRunRate ? ` and the required run rate is ${cs.requiredRunRate}` : '';
    return `The current run rate for ${cs.battingTeam} is ${cs.currentRunRate}${rrrPart}.`;
  }
  if (q.includes('wicket')) {
    return `${cs.wickets} wicket(s) have fallen in the current innings (${cs.battingTeam}: ${cs.runs}/${cs.wickets} in ${cs.overs} overs).`;
  }
  if (q.includes('score') || q.includes('runs') || q.includes('over')) {
    return `${cs.battingTeam} are currently ${cs.runs}/${cs.wickets} in ${cs.overs} overs (CRR: ${cs.currentRunRate}).`;
  }
  if (q.includes('toss') || q.includes('venue')) {
    return `${facts.title} is being played at ${facts.venue}. ${facts.toss}.`;
  }

  return 'I can only answer questions based on recorded match statistics such as current score, wickets, overs, run rate, top scorer, current bowler, and boundaries.';
};

const askMatchQuestion = async (matchId, rawQuestion) => {
  const question = String(rawQuestion || '').trim();

  if (question.length < 3 || question.length > 300) {
    const err = new Error('Question must be between 3 and 300 characters');
    err.statusCode = 400;
    throw err;
  }

  for (const pattern of INJECTION_PATTERNS) {
    if (pattern.test(question)) {
      return 'I can only answer factual questions about the current cricket match data.';
    }
  }

  for (const pattern of UNSUPPORTED_PATTERNS) {
    if (pattern.test(question)) {
      return 'I do not have data to answer that. I can only answer questions from recorded match statistics.';
    }
  }

  const facts = await getVerifiedMatchFacts(matchId);
  if (!facts) {
    const err = new Error('Match not found');
    err.statusCode = 404;
    throw err;
  }

  const prompt = `You are the Krikbuzz Live Match Assistant. Answer the user's question using ONLY the verified JSON match data below.

STRICT RULES:
1. NEVER invent, estimate, or extrapolate any number, player, or event not explicitly present in the JSON data.
2. If the JSON data does not contain the answer (e.g., future outcomes, weather, unrecorded stats, off-topic questions), reply: "I cannot answer that from the available match data."
3. Keep the answer concise (1-2 sentences) and accurate.

VERIFIED MATCH DATA:
${JSON.stringify(facts)}

USER QUESTION:
${question}`;

  try {
    const aiAnswer = await generateText(prompt, 4500);
    if (aiAnswer) return aiAnswer;
  } catch (err) {
    console.warn('[ASK-MATCH] AI fallback used:', err.message);
  }

  return buildDeterministicAnswer(question, facts);
};

module.exports = { askMatchQuestion, getVerifiedMatchFacts };
