const Ball = require('../models/Ball');
const Match = require('../models/Match');

const formatOvers = (legalBalls) => {
  const completedOvers = Math.floor(legalBalls / 6);
  const ballsInOver = legalBalls % 6;
  return `${completedOvers}.${ballsInOver}`;
};

const computeInningsStats = (balls, maxOvers = 20, target = null) => {
  let runs = 0;
  let wickets = 0;
  let legalBalls = 0;
  let extras = 0;

  const battersMap = new Map();
  const bowlersMap = new Map();

  for (const b of balls) {
    runs += b.totalRuns;
    extras += b.extras;
    if (b.isLegal) legalBalls += 1;
    if (b.wicket) wickets += 1;

    // Batter stats (wides do not count as balls faced by batter)
    if (!battersMap.has(b.batter)) {
      battersMap.set(b.batter, {
        name: b.batter,
        runs: 0,
        balls: 0,
        fours: 0,
        sixes: 0,
        isOut: false,
        wicketType: null,
      });
    }
    const batter = battersMap.get(b.batter);
    batter.runs += b.runs;
    if (b.extraType !== 'wide') batter.balls += 1;
    if (b.runs === 4) batter.fours += 1;
    if (b.runs === 6) batter.sixes += 1;
    if (b.wicket && b.dismissedBatter === b.batter) {
      batter.isOut = true;
      batter.wicketType = b.wicketType || 'out';
    }

    // Bowler stats
    if (!bowlersMap.has(b.bowler)) {
      bowlersMap.set(b.bowler, {
        name: b.bowler,
        legalBalls: 0,
        runs: 0,
        wickets: 0,
      });
    }
    const bowler = bowlersMap.get(b.bowler);
    if (b.isLegal) bowler.legalBalls += 1;
    if (b.extraType !== 'bye' && b.extraType !== 'legbye') {
      bowler.runs += b.totalRuns;
    }
    if (b.wicket) bowler.wickets += 1;
  }

  const overs = formatOvers(legalBalls);
  const crr = legalBalls > 0 ? ((runs / legalBalls) * 6).toFixed(2) : '0.00';

  let rrr = null;
  if (target !== null) {
    const remainingRuns = Math.max(0, target - runs);
    const remainingBalls = Math.max(0, maxOvers * 6 - legalBalls);
    rrr = remainingBalls > 0 ? ((remainingRuns / remainingBalls) * 6).toFixed(2) : '0.00';
  }

  const batters = Array.from(battersMap.values()).map((bt) => ({
    ...bt,
    strikeRate: bt.balls > 0 ? ((bt.runs / bt.balls) * 100).toFixed(1) : '0.0',
  }));

  const bowlers = Array.from(bowlersMap.values()).map((bw) => ({
    name: bw.name,
    overs: formatOvers(bw.legalBalls),
    runs: bw.runs,
    wickets: bw.wickets,
    economy: bw.legalBalls > 0 ? ((bw.runs / bw.legalBalls) * 6).toFixed(2) : '0.00',
  }));

  const lastBall = balls.length > 0 ? balls[balls.length - 1] : null;

  return {
    runs,
    wickets,
    legalBalls,
    overs,
    currentOver: Math.floor(legalBalls / 6) + 1,
    extras,
    crr,
    rrr,
    battingTeam: lastBall ? lastBall.battingTeam : null,
    bowlingTeam: lastBall ? lastBall.bowlingTeam : null,
    currentBatter: lastBall ? lastBall.batter : null,
    currentNonStriker: lastBall ? lastBall.nonStriker : null,
    currentBowler: lastBall ? lastBall.bowler : null,
    batters,
    bowlers,
    recentBalls: balls.slice(-12),
  };
};

const getMatchScoreboard = async (matchId) => {
  const match = await Match.findOne({ matchId }).lean();
  if (!match) return null;

  const balls = await Ball.find({ matchId }).sort({ seq: 1 }).lean();
  const innings1Balls = balls.filter((b) => b.innings === 1);
  const innings2Balls = balls.filter((b) => b.innings === 2);

  const innings1 = computeInningsStats(innings1Balls, match.maxOvers, null);
  const innings2 = computeInningsStats(innings2Balls, match.maxOvers, match.target);

  const active = match.currentInnings === 1 ? innings1 : innings2;

  return {
    matchId: match.matchId,
    title: match.title,
    venue: match.venue,
    toss: match.toss,
    status: match.status,
    format: match.format,
    maxOvers: match.maxOvers,
    teams: match.teams,
    currentInnings: match.currentInnings,
    target: match.target,
    lastSeq: match.lastSeq,
    inningsSummaries: match.inningsSummaries || [],
    currentScore: {
      runs: active.runs,
      wickets: active.wickets,
      overs: active.overs,
      legalBalls: active.legalBalls,
      currentOver: active.currentOver,
      crr: active.crr,
      rrr: active.rrr,
      battingTeam: active.battingTeam || (match.currentInnings === 1 ? match.teams.home.name : match.teams.away.name),
      bowlingTeam: active.bowlingTeam || (match.currentInnings === 1 ? match.teams.away.name : match.teams.home.name),
      currentBatter: active.currentBatter,
      currentNonStriker: active.currentNonStriker,
      currentBowler: active.currentBowler,
      recentBalls: active.recentBalls,
    },
    innings: {
      1: innings1,
      2: innings2,
    },
  };
};

module.exports = { computeInningsStats, getMatchScoreboard, formatOvers };
