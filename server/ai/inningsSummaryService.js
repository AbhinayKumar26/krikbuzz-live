const Match = require('../models/Match');
const { generateText } = require('./geminiClient');
const { broadcastCustomEvent } = require('../websocket/wsServer');

const generateInningsSummary = async (matchId, inningsNumber, inningsStats) => {
  try {
    if (!inningsStats) return;

    const topBatter = [...(inningsStats.batters || [])].sort(
      (a, b) => b.runs - a.runs || a.balls - b.balls
    )[0];

    const bestBowler = [...(inningsStats.bowlers || [])].sort(
      (a, b) => b.wickets - a.wickets || a.runs - b.runs
    )[0];

    const topScorerStr = topBatter
      ? `${topBatter.name} (${topBatter.runs} off ${topBatter.balls} balls)`
      : 'N/A';

    const bestBowlerStr = bestBowler
      ? `${bestBowler.name} (${bestBowler.wickets}/${bestBowler.runs} in ${bestBowler.overs} ov)`
      : 'N/A';

    const facts = {
      innings: inningsNumber,
      battingTeam: inningsStats.battingTeam,
      bowlingTeam: inningsStats.bowlingTeam,
      runs: inningsStats.runs,
      wickets: inningsStats.wickets,
      overs: inningsStats.overs,
      crr: inningsStats.crr,
      topScorer: topScorerStr,
      bestBowler: bestBowlerStr,
    };

    let summaryData = null;

    try {
      const prompt = `Summarize this completed cricket innings using ONLY the verified stats below.
Return valid JSON ONLY in this exact schema:
{"summary":"1-2 sentence overview","highlights":["highlight 1","highlight 2","highlight 3"]}

Rules: Never invent any numbers or events.
Stats: ${JSON.stringify(facts)}`;

      const raw = await generateText(prompt, 4500);
      if (raw) {
        const cleaned = raw.replace(/^```json\s*/i, '').replace(/```$/i, '').trim();
        const parsed = JSON.parse(cleaned);
        if (parsed.summary && Array.isArray(parsed.highlights) && parsed.highlights.length >= 3) {
          summaryData = {
            summary: parsed.summary,
            highlights: parsed.highlights.slice(0, 3),
          };
        }
      }
    } catch (err) {
      console.warn('[INNINGS-SUMMARY] Fallback used:', err.message);
    }

    if (!summaryData) {
      summaryData = {
        summary: `${inningsStats.battingTeam} posted ${inningsStats.runs}/${inningsStats.wickets} in ${inningsStats.overs} overs at a run rate of ${inningsStats.crr}.`,
        highlights: [
          `Team Total: ${inningsStats.battingTeam} finished on ${inningsStats.runs}/${inningsStats.wickets} (${inningsStats.overs} overs).`,
          `Top Batting Contribution: ${topScorerStr}.`,
          `Leading Bowling Spell: ${bestBowlerStr}.`,
        ],
      };
    }

    const entry = {
      innings: inningsNumber,
      battingTeam: inningsStats.battingTeam,
      runs: inningsStats.runs,
      wickets: inningsStats.wickets,
      overs: inningsStats.overs,
      topScorer: topScorerStr,
      bestBowler: bestBowlerStr,
      highlights: summaryData.highlights,
      summary: summaryData.summary,
      generatedAt: new Date(),
    };

    await Match.updateOne(
      { matchId },
      {
        $pull: { inningsSummaries: { innings: inningsNumber } },
      }
    );

    await Match.updateOne(
      { matchId },
      {
        $push: { inningsSummaries: entry },
      }
    );

    await broadcastCustomEvent(matchId, {
      type: 'innings_summary',
      matchId,
      summary: entry,
    });

    console.log(`[INNINGS-SUMMARY] Saved summary for ${matchId} Innings ${inningsNumber}`);
  } catch (err) {
    console.error('[INNINGS-SUMMARY] Error:', err.message);
  }
};

module.exports = { generateInningsSummary };
