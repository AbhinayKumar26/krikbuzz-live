import { Zap, ShieldAlert, Play } from 'lucide-react';

const getBallBadge = (ball) => {
  if (ball.wicket) {
    return { text: 'W', cls: 'bg-rose-600 text-white border-rose-400' };
  }
  if (ball.extraType === 'wide') {
    return { text: `${ball.totalRuns}wd`, cls: 'bg-amber-500/20 text-amber-300 border-amber-500/40' };
  }
  if (ball.extraType === 'noball') {
    return { text: `${ball.totalRuns}nb`, cls: 'bg-amber-500/20 text-amber-300 border-amber-500/40' };
  }
  if (ball.runs === 6) {
    return { text: '6', cls: 'bg-purple-600 text-white border-purple-400' };
  }
  if (ball.runs === 4) {
    return { text: '4', cls: 'bg-emerald-600 text-white border-emerald-400' };
  }
  return { text: String(ball.runs), cls: 'bg-slate-800 text-slate-200 border-slate-700' };
};

export default function ScoreboardCard({ match, isAdmin, onSimulateBall, simulating }) {
  if (!match) return null;
  const cs = match.currentScore || {};
  const activeInnings = match.innings?.[match.currentInnings] || {};
  const batters = activeInnings.batters || [];
  const bowlers = activeInnings.bowlers || [];

  const striker = batters.find((b) => b.name === cs.currentBatter);
  const nonStriker = batters.find((b) => b.name === cs.currentNonStriker);
  const currentBowler = bowlers.find((bw) => bw.name === cs.currentBowler);
  const recentBalls = cs.recentBalls || [];

  return (
    <section
      aria-label="Live Scoreboard"
      className="rounded-2xl bg-gradient-to-br from-slate-900 via-slate-900 to-slate-950 border border-slate-800 p-5 shadow-xl"
    >
      {/* Match Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-slate-800/80">
        <div>
          <div className="flex items-center gap-2">
            <span className="px-2 py-0.5 text-[11px] font-bold uppercase tracking-wider rounded bg-emerald-500/20 text-emerald-400">
              {match.format} • INNINGS {match.currentInnings}
            </span>
            <span className="text-xs text-slate-400">{match.venue}</span>
          </div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-white mt-1">{match.title}</h1>
          <p className="text-xs text-slate-400 mt-0.5">{match.toss}</p>
        </div>

        {isAdmin && (
          <button
            onClick={onSimulateBall}
            disabled={simulating}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-slate-950 text-xs font-bold shadow-lg shadow-amber-500/20 transition cursor-pointer"
          >
            <Play className="w-3.5 h-3.5 fill-current" />
            {simulating ? 'Simulating...' : 'Admin: Force Next Ball'}
          </button>
        )}
      </div>

      {/* Main Score Row */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5 py-5 items-center">
        <div className="md:col-span-2">
          <div className="flex items-baseline gap-3 flex-wrap">
            <span className="text-sm font-bold uppercase tracking-wider text-emerald-400">
              {cs.battingTeam}
            </span>
            <span className="text-4xl sm:text-5xl font-black tracking-tight text-white">
              {cs.runs ?? 0}/{cs.wickets ?? 0}
            </span>
            <span className="text-lg sm:text-xl font-semibold text-slate-400">
              ({cs.overs ?? '0.0'} ov)
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-4 mt-3 text-xs sm:text-sm">
            <span className="px-2.5 py-1 rounded-lg bg-slate-800/80 text-slate-200 font-medium">
              CRR: <strong className="text-white">{cs.crr ?? '0.00'}</strong>
            </span>
            {cs.rrr && (
              <span className="px-2.5 py-1 rounded-lg bg-amber-500/15 text-amber-300 font-medium">
                RRR: <strong>{cs.rrr}</strong> (Target: {match.target})
              </span>
            )}
            <span className="text-slate-400">
              Bowling: <strong className="text-slate-200">{cs.bowlingTeam}</strong>
            </span>
          </div>
        </div>

        {/* Crease & Bowler Mini Card */}
        <div className="rounded-xl bg-slate-950/70 border border-slate-800/90 p-3.5 space-y-2.5 text-xs">
          <div className="flex justify-between items-center">
            <span className="text-slate-400 flex items-center gap-1">
              <Zap className="w-3.5 h-3.5 text-emerald-400" />
              <strong className="text-white">{striker?.name || cs.currentBatter || '—'}*</strong>
            </span>
            <span className="font-mono text-slate-200">
              {striker ? `${striker.runs} (${striker.balls})` : '0 (0)'}
            </span>
          </div>

          <div className="flex justify-between items-center">
            <span className="text-slate-400">
              {nonStriker?.name || cs.currentNonStriker || '—'}
            </span>
            <span className="font-mono text-slate-400">
              {nonStriker ? `${nonStriker.runs} (${nonStriker.balls})` : '0 (0)'}
            </span>
          </div>

          <div className="pt-2 border-t border-slate-800 flex justify-between items-center">
            <span className="text-slate-400 flex items-center gap-1">
              <ShieldAlert className="w-3.5 h-3.5 text-rose-400" />
              <strong className="text-slate-200">{currentBowler?.name || cs.currentBowler || '—'}</strong>
            </span>
            <span className="font-mono text-emerald-400">
              {currentBowler
                ? `${currentBowler.wickets}-${currentBowler.runs} (${currentBowler.overs})`
                : '0-0 (0.0)'}
            </span>
          </div>
        </div>
      </div>

      {/* Recent Deliveries Strip */}
      <div className="pt-3 border-t border-slate-800/80 flex items-center gap-2 overflow-x-auto">
        <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 shrink-0">
          Recent:
        </span>
        {recentBalls.length === 0 ? (
          <span className="text-xs text-slate-500">Waiting for first ball...</span>
        ) : (
          recentBalls.map((b) => {
            const badge = getBallBadge(b);
            return (
              <span
                key={b.seq}
                title={`Seq #${b.seq} • ${b.bowler} to ${b.batter}`}
                className={`w-8 h-8 rounded-full border flex items-center justify-center text-xs font-bold shrink-0 ${badge.cls}`}
              >
                {badge.text}
              </span>
            );
          })
        )}
      </div>
    </section>
  );
}
