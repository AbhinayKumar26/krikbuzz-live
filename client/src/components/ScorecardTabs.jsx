import { useState } from 'react';
import { Award } from 'lucide-react';

export default function ScorecardTabs({ match }) {
  const [selectedInnings, setSelectedInnings] = useState(match?.currentInnings || 1);
  if (!match) return null;

  const innData = match.innings?.[selectedInnings] || { batters: [], bowlers: [] };
  const summaries = match.inningsSummaries || [];

  return (
    <div className="space-y-5">
      {/* AI Innings Summaries (G2) */}
      {summaries.length > 0 && (
        <div className="rounded-2xl bg-gradient-to-r from-indigo-950/50 to-slate-900 border border-indigo-500/30 p-4 space-y-3">
          <div className="flex items-center gap-2 text-indigo-300 font-bold text-sm">
            <Award className="w-4 h-4" />
            <span>AI Innings Summaries</span>
          </div>
          {summaries.map((s) => (
            <div key={s.innings} className="rounded-xl bg-slate-950/60 p-3.5 border border-slate-800 space-y-2">
              <div className="flex justify-between text-xs font-bold text-white">
                <span>
                  Innings {s.innings}: {s.battingTeam}
                </span>
                <span className="text-emerald-400">
                  {s.runs}/{s.wickets} ({s.overs} ov)
                </span>
              </div>
              <p className="text-xs text-slate-300">{s.summary}</p>
              <ul className="list-disc list-inside text-xs text-slate-400 space-y-1">
                {s.highlights?.map((h, i) => (
                  <li key={i}>{h}</li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      )}

      {/* Innings Switcher */}
      <div className="flex gap-2">
        {[1, 2].map((num) => (
          <button
            key={num}
            onClick={() => setSelectedInnings(num)}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
              selectedInnings === num
                ? 'bg-emerald-500 text-slate-950'
                : 'bg-slate-900 text-slate-300 hover:bg-slate-800 border border-slate-800'
            }`}
          >
            Innings {num} ({match.innings?.[num]?.runs ?? 0}/{match.innings?.[num]?.wickets ?? 0})
          </button>
        ))}
      </div>

      {/* Batting Table */}
      <div className="rounded-2xl bg-slate-900 border border-slate-800 overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-800 flex justify-between items-center">
          <h3 className="text-sm font-bold text-white">Batting Scorecard</h3>
          <span className="text-xs text-slate-400">
            Extras: {innData.extras ?? 0} • CRR: {innData.crr ?? '0.00'}
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-950/70 text-slate-400 uppercase">
              <tr>
                <th className="py-2.5 px-4">Batter</th>
                <th className="py-2.5 px-3 text-right">R</th>
                <th className="py-2.5 px-3 text-right">B</th>
                <th className="py-2.5 px-3 text-right">4s</th>
                <th className="py-2.5 px-3 text-right">6s</th>
                <th className="py-2.5 px-4 text-right">SR</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {innData.batters?.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-6 text-center text-slate-500">
                    No batting data for this innings yet.
                  </td>
                </tr>
              ) : (
                innData.batters.map((bt) => (
                  <tr key={bt.name} className="hover:bg-slate-800/40">
                    <td className="py-2.5 px-4">
                      <div className="font-semibold text-slate-200">{bt.name}</div>
                      <div className="text-[11px] text-slate-500">
                        {bt.isOut ? bt.wicketType || 'out' : 'not out'}
                      </div>
                    </td>
                    <td className="py-2.5 px-3 text-right font-bold text-white">{bt.runs}</td>
                    <td className="py-2.5 px-3 text-right text-slate-300">{bt.balls}</td>
                    <td className="py-2.5 px-3 text-right text-slate-300">{bt.fours}</td>
                    <td className="py-2.5 px-3 text-right text-slate-300">{bt.sixes}</td>
                    <td className="py-2.5 px-4 text-right font-mono text-slate-300">
                      {bt.strikeRate}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Bowling Table */}
      <div className="rounded-2xl bg-slate-900 border border-slate-800 overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-800">
          <h3 className="text-sm font-bold text-white">Bowling Figures</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-950/70 text-slate-400 uppercase">
              <tr>
                <th className="py-2.5 px-4">Bowler</th>
                <th className="py-2.5 px-3 text-right">O</th>
                <th className="py-2.5 px-3 text-right">R</th>
                <th className="py-2.5 px-3 text-right">W</th>
                <th className="py-2.5 px-4 text-right">ECON</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {innData.bowlers?.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-6 text-center text-slate-500">
                    No bowling data for this innings yet.
                  </td>
                </tr>
              ) : (
                innData.bowlers.map((bw) => (
                  <tr key={bw.name} className="hover:bg-slate-800/40">
                    <td className="py-2.5 px-4 font-semibold text-slate-200">{bw.name}</td>
                    <td className="py-2.5 px-3 text-right text-slate-300">{bw.overs}</td>
                    <td className="py-2.5 px-3 text-right text-slate-300">{bw.runs}</td>
                    <td className="py-2.5 px-3 text-right font-bold text-emerald-400">
                      {bw.wickets}
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono text-slate-300">
                      {bw.economy}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
