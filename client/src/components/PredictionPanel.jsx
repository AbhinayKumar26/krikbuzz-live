import { useState, useEffect, useCallback } from 'react';
import { Trophy, Target, Lock, CheckCircle2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import api from '../services/api';
import { useAuthStore } from '../store/useAuthStore';

const BUCKETS = ['0-5', '6-10', '11+'];

export default function PredictionPanel({ matchId, currentInnings, currentOver, refreshTrigger }) {
  const { user } = useAuthStore();
  const targetOver = Math.min((currentOver || 1) + 1, 20);

  const [selectedBucket, setSelectedBucket] = useState('6-10');
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState(null);
  const [myPredictions, setMyPredictions] = useState([]);
  const [leaderboard, setLeaderboard] = useState([]);

  const loadData = useCallback(async () => {
    try {
      const lbRes = await api.get(`/matches/${matchId}/leaderboard`);
      setLeaderboard(lbRes.data.leaderboard || []);

      if (user) {
        const myRes = await api.get(`/matches/${matchId}/predictions/me`);
        setMyPredictions(myRes.data.predictions || []);
      }
    } catch (err) {
      console.error('[PREDICTIONS] Load error:', err.message);
    }
  }, [matchId, user]);

  useEffect(() => {
    loadData();
  }, [loadData, refreshTrigger]);

  const alreadyPredicted = myPredictions.some(
    (p) => p.innings === currentInnings && p.over === targetOver
  );

  const handlePredict = async (e) => {
    e.preventDefault();
    if (!user) return;
    setSubmitting(true);
    setFeedback(null);

    try {
      await api.post(`/matches/${matchId}/predictions`, {
        innings: currentInnings,
        over: targetOver,
        bucket: selectedBucket,
      });
      setFeedback({
        type: 'success',
        text: `Locked "${selectedBucket}" runs for Innings ${currentInnings}, Over ${targetOver}!`,
      });
      await loadData();
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err.response?.data?.error || 'Could not submit prediction',
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Prediction Box */}
      <div className="rounded-2xl bg-slate-900 border border-slate-800 p-4 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Target className="w-4 h-4 text-emerald-400" />
            <h2 className="text-sm font-bold text-white">
              Predict Over {targetOver} Runs (Inn {currentInnings})
            </h2>
          </div>
          <span className="text-[11px] text-slate-400">Exact: +10 pts • Adjacent: +3 pts</span>
        </div>

        {!user ? (
          <div className="rounded-xl bg-slate-950/80 border border-slate-800 p-4 text-center text-xs text-slate-300">
            <Link to="/login" className="text-emerald-400 font-bold hover:underline">
              Log in
            </Link>{' '}
            to predict upcoming overs and climb the leaderboard.
          </div>
        ) : alreadyPredicted ? (
          <div className="rounded-xl bg-emerald-500/10 border border-emerald-500/30 p-3.5 flex items-center gap-2 text-xs text-emerald-300">
            <Lock className="w-4 h-4 shrink-0" />
            <span>
              Prediction locked for Innings {currentInnings}, Over {targetOver}. Points award automatically when the over ends!
            </span>
          </div>
        ) : (
          <form onSubmit={handlePredict} className="space-y-3">
            <div className="grid grid-cols-3 gap-2.5" role="radiogroup" aria-label="Runs bucket">
              {BUCKETS.map((b) => (
                <button
                  type="button"
                  key={b}
                  onClick={() => setSelectedBucket(b)}
                  className={`py-2.5 rounded-xl text-xs font-extrabold border transition cursor-pointer ${
                    selectedBucket === b
                      ? 'bg-emerald-500 text-slate-950 border-emerald-400 shadow-lg shadow-emerald-500/20'
                      : 'bg-slate-950 text-slate-300 border-slate-800 hover:border-slate-700'
                  }`}
                >
                  {b} Runs
                </button>
              ))}
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-slate-950 text-xs font-extrabold transition cursor-pointer"
            >
              {submitting ? 'Submitting...' : `Lock Prediction for Over ${targetOver}`}
            </button>
          </form>
        )}

        {feedback && (
          <p
            role="alert"
            className={`text-xs px-3 py-2 rounded-lg ${
              feedback.type === 'success'
                ? 'bg-emerald-500/15 text-emerald-300'
                : 'bg-rose-500/15 text-rose-300'
            }`}
          >
            {feedback.text}
          </p>
        )}

        {/* Recent User Predictions */}
        {myPredictions.length > 0 && (
          <div className="pt-3 border-t border-slate-800 space-y-2">
            <h3 className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Your Predictions
            </h3>
            <div className="max-h-32 overflow-y-auto space-y-1.5 pr-1">
              {myPredictions.slice(0, 6).map((p) => (
                <div
                  key={p._id}
                  className="flex items-center justify-between text-xs bg-slate-950/70 px-3 py-2 rounded-lg border border-slate-800/80"
                >
                  <span className="text-slate-300">
                    Inn {p.innings} • Ov {p.over}: <strong className="text-white">{p.bucket}</strong>
                  </span>
                  {p.status === 'scored' ? (
                    <span className="inline-flex items-center gap-1 font-bold text-emerald-400">
                      <CheckCircle2 className="w-3.5 h-3.5" />+{p.points} pts ({p.actualRuns} runs)
                    </span>
                  ) : (
                    <span className="text-amber-400 font-medium">Pending</span>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Live Leaderboard */}
      <div className="rounded-2xl bg-slate-900 border border-slate-800 overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-800 flex items-center gap-2">
          <Trophy className="w-4 h-4 text-amber-400" />
          <h3 className="text-sm font-bold text-white">Live Prediction Leaderboard</h3>
        </div>
        {leaderboard.length === 0 ? (
          <div className="p-6 text-center text-xs text-slate-400">
            No predictions scored yet. Be the first on the board!
          </div>
        ) : (
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-950/70 text-slate-400 uppercase">
              <tr>
                <th className="py-2 px-3">#</th>
                <th className="py-2 px-3">Fan</th>
                <th className="py-2 px-3 text-right">Pts</th>
                <th className="py-2 px-3 text-right">Acc</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {leaderboard.map((row) => (
                <tr
                  key={row.userId}
                  className={row.userId === user?.id ? 'bg-emerald-500/10' : ''}
                >
                  <td className="py-2 px-3 font-bold text-slate-400">{row.rank}</td>
                  <td className="py-2 px-3 font-semibold text-slate-200">{row.username}</td>
                  <td className="py-2 px-3 text-right font-extrabold text-emerald-400">
                    {row.totalPoints}
                  </td>
                  <td className="py-2 px-3 text-right text-slate-400">{row.accuracy}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
