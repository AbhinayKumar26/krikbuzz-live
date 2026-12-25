import { Sparkles } from 'lucide-react';

export default function BallFeed({ balls }) {
  const ordered = [...balls].sort((a, b) => b.seq - a.seq);

  if (ordered.length === 0) {
    return (
      <div className="rounded-2xl bg-slate-900 border border-slate-800 p-8 text-center text-sm text-slate-400">
        No deliveries recorded yet. Live balls appear automatically every few seconds.
      </div>
    );
  }

  return (
    <div className="space-y-3" role="feed" aria-label="Ball by ball commentary">
      {ordered.map((b) => {
        const isBoundary = b.runs === 4 || b.runs === 6;
        const isWicket = b.wicket;

        let pillColor = 'bg-slate-800 text-slate-200';
        let pillText = `${b.totalRuns}`;
        if (isWicket) {
          pillColor = 'bg-rose-600 text-white';
          pillText = 'W';
        } else if (b.extraType === 'wide') {
          pillColor = 'bg-amber-500/20 text-amber-300';
          pillText = `${b.totalRuns}WD`;
        } else if (b.extraType === 'noball') {
          pillColor = 'bg-amber-500/20 text-amber-300';
          pillText = `${b.totalRuns}NB`;
        } else if (b.runs === 6) {
          pillColor = 'bg-purple-600 text-white';
          pillText = '6';
        } else if (b.runs === 4) {
          pillColor = 'bg-emerald-600 text-white';
          pillText = '4';
        }

        return (
          <article
            key={b.seq}
            className={`rounded-xl border p-4 transition ${
              isWicket
                ? 'bg-rose-950/20 border-rose-500/40'
                : isBoundary
                ? 'bg-emerald-950/15 border-emerald-500/30'
                : 'bg-slate-900/90 border-slate-800'
            }`}
          >
            <div className="flex items-start gap-3">
              <div className="flex flex-col items-center gap-1 shrink-0">
                <span className="text-xs font-mono font-bold text-slate-400">
                  {b.over - 1}.{b.ballNumber}
                </span>
                <span
                  className={`w-9 h-9 rounded-lg flex items-center justify-center text-xs font-extrabold ${pillColor}`}
                >
                  {pillText}
                </span>
              </div>

              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-2 text-xs text-slate-400">
                  <span className="font-semibold text-slate-200 truncate">
                    {b.bowler} to {b.batter}
                  </span>
                  <span className="font-mono text-[11px] text-slate-500">Seq #{b.seq}</span>
                </div>

                <p className="text-sm text-slate-200 mt-1.5 leading-relaxed">
                  {b.commentary || (
                    <span className="inline-flex items-center gap-1 text-slate-400 italic">
                      <Sparkles className="w-3.5 h-3.5 text-emerald-400 animate-pulse" />
                      Generating AI commentary...
                    </span>
                  )}
                </p>
              </div>
            </div>
          </article>
        );
      })}
    </div>
  );
}
