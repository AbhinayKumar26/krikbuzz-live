const Match = require('../models/Match');
const Ball = require('../models/Ball');
const { getMatchScoreboard, computeInningsStats } = require('../services/scoreboardService');


const INDIA_PLAYERS = [
  'Rohit Sharma', 'Yashasvi Jaiswal', 'Virat Kohli', 'Suryakumar Yadav',
  'Rishabh Pant', 'Hardik Pandya', 'Ravindra Jadeja', 'Axar Patel',
  'Kuldeep Yadav', 'Jasprit Bumrah', 'Arshdeep Singh',
];

const AUSTRALIA_PLAYERS = [
  'Travis Head', 'David Warner', 'Mitchell Marsh', 'Glenn Maxwell',
  'Marcus Stoinis', 'Tim David', 'Matthew Wade', 'Pat Cummins',
  'Mitchell Starc', 'Adam Zampa', 'Josh Hazlewood',
];

let simulatorInterval = null;
let isGenerating = false;
const listeners = [];

// Register callbacks for WebSocket, Predictions, and AI Commentary
const onBallEvent = (cb) => {
  listeners.push(cb);
};

const ensureDemoMatch = async () => {
  let match = await Match.findOne({ matchId: 'demo' });
  if (!match) {
    match = await Match.create({
      matchId: 'demo',
      title: 'India vs Australia - Live T20',
      teams: {
        home: { name: 'India', shortName: 'IND', players: INDIA_PLAYERS },
        away: { name: 'Australia', shortName: 'AUS', players: AUSTRALIA_PLAYERS },
      },
      venue: 'Wankhede Stadium, Mumbai',
      toss: 'India won the toss and elected to bat',
      format: 'T20',
      maxOvers: 20,
      status: 'live',
      currentInnings: 1,
      lastSeq: 0,
      target: null,
    });
    console.log('[SIMULATOR] Created always-live demo match');
  }
  return match;
};

const pickRandomOutcome = () => {
  const r = Math.random();
  if (r < 0.30) return { runs: 0, extras: 0, extraType: 'none', wicket: false, isLegal: true };
  if (r < 0.58) return { runs: 1, extras: 0, extraType: 'none', wicket: false, isLegal: true };
  if (r < 0.70) return { runs: 2, extras: 0, extraType: 'none', wicket: false, isLegal: true };
  if (r < 0.72) return { runs: 3, extras: 0, extraType: 'none', wicket: false, isLegal: true };
  if (r < 0.84) return { runs: 4, extras: 0, extraType: 'none', wicket: false, isLegal: true };
  if (r < 0.90) return { runs: 6, extras: 0, extraType: 'none', wicket: false, isLegal: true };
  if (r < 0.94) return { runs: 0, extras: 1, extraType: 'wide', wicket: false, isLegal: false };
  if (r < 0.96) return { runs: 1, extras: 1, extraType: 'noball', wicket: false, isLegal: false };
  const wicketTypes = ['bowled', 'caught', 'lbw', 'run out'];
  return {
    runs: 0,
    extras: 0,
    extraType: 'none',
    wicket: true,
    wicketType: wicketTypes[Math.floor(Math.random() * wicketTypes.length)],
    isLegal: true,
  };
};

const simulateSingleBall = async (matchId = 'demo') => {
  if (isGenerating) return null;
  isGenerating = true;

  try {
    const match = await Match.findOne({ matchId });
    if (!match) throw new Error(`Match ${matchId} not found`);

    const innings = match.currentInnings;
    const battingSide = innings === 1 ? match.teams.home : match.teams.away;
    const bowlingSide = innings === 1 ? match.teams.away : match.teams.home;

    const inningsBalls = await Ball.find({ matchId, innings }).sort({ seq: 1 }).lean();
    const legalBallsSoFar = inningsBalls.filter((b) => b.isLegal).length;
    const wicketsSoFar = inningsBalls.filter((b) => b.wicket).length;

    const currentOver = Math.floor(legalBallsSoFar / 6) + 1;
    const nextLegalBallInOver = (legalBallsSoFar % 6) + 1;

    // Pick striker, non-striker, and bowler deterministically from lineup
    const strikerIdx = Math.min(wicketsSoFar, battingSide.players.length - 1);
    const nonStrikerIdx = Math.min(wicketsSoFar + 1, battingSide.players.length - 1);
    const bowlerPool = bowlingSide.players.slice(6); // Last 5 players are bowlers
    const bowler = bowlerPool[(currentOver - 1) % bowlerPool.length] || bowlingSide.players[0];

    const outcome = pickRandomOutcome();
    const totalRuns = outcome.runs + outcome.extras;
    const nextSeq = match.lastSeq + 1;

    const batter = battingSide.players[strikerIdx];
    const nonStriker = battingSide.players[nonStrikerIdx];

    const ballDoc = await Ball.create({
      matchId,
      innings,
      seq: nextSeq,
      over: currentOver,
      ballNumber: outcome.isLegal ? nextLegalBallInOver : legalBallsSoFar % 6 || 1,
      battingTeam: battingSide.name,
      bowlingTeam: bowlingSide.name,
      batter,
      nonStriker,
      bowler,
      runs: outcome.runs,
      extras: outcome.extras,
      extraType: outcome.extraType,
      totalRuns,
      wicket: outcome.wicket,
      wicketType: outcome.wicket ? outcome.wicketType : null,
      dismissedBatter: outcome.wicket ? batter : null,
      isLegal: outcome.isLegal,
      timestamp: new Date(),
    });

    // Update match sequence
    match.lastSeq = nextSeq;

    const newLegalBalls = legalBallsSoFar + (outcome.isLegal ? 1 : 0);
    const newWickets = wicketsSoFar + (outcome.wicket ? 1 : 0);
    const newInningsRuns =
      inningsBalls.reduce((sum, b) => sum + b.totalRuns, 0) + totalRuns;

    const overJustCompleted = outcome.isLegal && newLegalBalls % 6 === 0;
    const maxBalls = match.maxOvers * 6;
    const inningsEnded =
      newLegalBalls >= maxBalls ||
      newWickets >= 10 ||
      (innings === 2 && match.target !== null && newInningsRuns >= match.target);

    let inningsEndedInfo = null;



    if (inningsEnded) {
      const completedBalls = [...inningsBalls, ballDoc.toObject()];
      const completedStats = computeInningsStats(completedBalls, match.maxOvers, match.target);
      inningsEndedInfo = { matchId, innings, stats: completedStats };

      if (innings === 1) {
        match.target = newInningsRuns + 1;
        match.currentInnings = 2;
      } else {
        await Ball.deleteMany({ matchId });
        match.currentInnings = 1;
        match.target = null;
        match.inningsSummaries = [];
        console.log(`[SIMULATOR] Match ${matchId} finished. Looping fresh match from seq ${nextSeq + 1}.`);
      }
    }


    await match.save();

    const scoreboard = await getMatchScoreboard(matchId);

    const eventPayload = {
      ball: ballDoc.toObject(),
      scoreboard,
      overCompleted: overJustCompleted ? { matchId, innings, over: currentOver } : null,
      inningsEnded: inningsEndedInfo,
    };

    for (const cb of listeners) {
      try {
        cb(eventPayload);
      } catch (e) {
        console.error('[SIMULATOR] Listener error:', e.message);
      }
    }

    return eventPayload;
  } finally {
    isGenerating = false;
  }
};

const startDemoSimulator = async () => {
  await ensureDemoMatch();
  if (simulatorInterval) return;

  console.log('[SIMULATOR] Starting continuous demo match simulator (1 ball every 2.5s)');
  simulatorInterval = setInterval(async () => {
    try {
      await simulateSingleBall('demo');
    } catch (err) {
      console.error('[SIMULATOR] Error generating ball:', err.message);
    }
  }, 2500);
};

const stopDemoSimulator = () => {
  if (simulatorInterval) {
    clearInterval(simulatorInterval);
    simulatorInterval = null;
  }
};

module.exports = {
  ensureDemoMatch,
  simulateSingleBall,
  startDemoSimulator,
  stopDemoSimulator,
  onBallEvent,
};
