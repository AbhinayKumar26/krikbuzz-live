import { useState, useEffect, useCallback } from 'react';
import { useParams } from 'react-router-dom';
import api from '../services/api';
import { useAuthStore } from '../store/useAuthStore';
import { useMatchSocket } from '../websocket/useMatchSocket';
import Navbar from '../components/Navbar';
import ScoreboardCard from '../components/ScoreboardCard';
import BallFeed from '../components/BallFeed';
import ScorecardTabs from '../components/ScorecardTabs';
import PredictionPanel from '../components/PredictionPanel';
import FanChat from '../components/FanChat';
import AskMatchAI from '../components/AskMatchAI';

export default function MatchCentrePage() {
  const { id } = useParams();
  const matchId = id || 'demo';
  const { user } = useAuthStore();

  const [match, setMatch] = useState(null);
  const [balls, setBalls] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [activeTab, setActiveTab] = useState('commentary');
  const [incomingChat, setIncomingChat] = useState(null);
  const [predictionRefresh, setPredictionRefresh] = useState(0);
  const [simulating, setSimulating] = useState(false);

  // Page load hote hi browser notification permission maangna
  useEffect(() => {
    if ('Notification' in window && Notification.permission === 'default') {
      Notification.requestPermission().catch(() => {});
    }
  }, []);

  const loadInitialMatch = useCallback(async () => {
    try {
      setError(null);
      const [matchRes, ballsRes] = await Promise.all([
        api.get(`/matches/${matchId}`),
        api.get(`/matches/${matchId}/balls?since=0`),
      ]);
      setMatch(matchRes.data);
      const loadedBalls = ballsRes.data.balls || [];
      setBalls(loadedBalls);
      localStorage.setItem(`krikbuzz_cache_${matchId}`, JSON.stringify(matchRes.data));
      return loadedBalls.length > 0 ? loadedBalls[loadedBalls.length - 1].seq : matchRes.data.lastSeq || 0;
    } catch (err) {
      const cached = localStorage.getItem(`krikbuzz_cache_${matchId}`);
      if (cached) {
        setMatch(JSON.parse(cached));
      } else {
        setError(err.response?.data?.error || 'Failed to load match data');
      }
      return 0;
    } finally {
      setLoading(false);
    }
  }, [matchId]);

  const { status: wsStatus, setLastSeq } = useMatchSocket(matchId, {
    onBall: (event) => {
      setBalls((prev) => {
        if (prev.some((b) => b.seq === event.seq)) return prev;
        return [...prev.slice(-119), event];
      });

      // Live ball par wicket girte hi browser push notification bhejna
      if (
        event.wicket &&
        event.scoreboard &&
        'Notification' in window &&
        Notification.permission === 'granted'
      ) {
        new Notification(`WICKET! ${event.battingTeam}`, {
          body: `${event.dismissedBatter || event.batter} is OUT (${event.wicketType || 'wicket'})! Bowler: ${event.bowler}`,
        });
      }

      if (event.scoreboard) {
        setMatch(event.scoreboard);
        localStorage.setItem(`krikbuzz_cache_${matchId}`, JSON.stringify(event.scoreboard));
      }
    },

    onCommentary: ({ seq, commentary }) => {
      setBalls((prev) =>
        prev.map((b) => (b.seq === seq ? { ...b, commentary } : b))
      );
    },
    onChat: (msg) => {
      setIncomingChat(msg);
    },
    onPredictionScored: () => {
      setPredictionRefresh((n) => n + 1);
    },
    onInningsSummary: (summary) => {
      setMatch((prev) => {
        if (!prev) return prev;
        const filtered = (prev.inningsSummaries || []).filter(
          (s) => s.innings !== summary.innings
        );
        return { ...prev, inningsSummaries: [...filtered, summary] };
      });
    },
  });

  useEffect(() => {
    loadInitialMatch().then((latestSeq) => {
      if (latestSeq > 0) setLastSeq(latestSeq);
    });
  }, [loadInitialMatch, setLastSeq]);

  const handleSimulateBall = async () => {
    setSimulating(true);
    try {
      await api.post(`/matches/${matchId}/simulate`);
    } catch (err) {
      alert(err.response?.data?.error || 'Simulation failed');
    } finally {
      setSimulating(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col">
      <Navbar connectionStatus={wsStatus} />

      {wsStatus === 'offline' && (
        <div className="bg-rose-500/15 border-b border-rose-500/30 text-rose-300 text-xs text-center py-2 px-4">
          You are offline. Showing last cached scorecard — live feed will automatically catch up when reconnected.
        </div>
      )}

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 py-6 space-y-6">
        {loading ? (
          <div className="space-y-4 animate-pulse">
            <div className="h-48 rounded-2xl bg-slate-900 border border-slate-800" />
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <div className="lg:col-span-2 h-96 rounded-2xl bg-slate-900 border border-slate-800" />
              <div className="h-96 rounded-2xl bg-slate-900 border border-slate-800" />
            </div>
          </div>
        ) : error ? (
          <div className="rounded-2xl bg-rose-950/20 border border-rose-500/30 p-8 text-center space-y-3">
            <p className="text-rose-300 font-semibold">{error}</p>
            <button
              onClick={loadInitialMatch}
              className="px-4 py-2 rounded-xl bg-emerald-500 text-slate-950 text-xs font-bold"
            >
              Retry
            </button>
          </div>
        ) : (
          <>
            <ScoreboardCard
              match={match}
              isAdmin={user?.role === 'admin'}
              onSimulateBall={handleSimulateBall}
              simulating={simulating}
            />

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              <div className="lg:col-span-7 space-y-4">
                <div
                  role="tablist"
                  aria-label="Match views"
                  className="flex gap-2 p-1 rounded-xl bg-slate-900 border border-slate-800"
                >
                  {[
                    { id: 'commentary', label: 'Ball-by-Ball AI' },
                    { id: 'scorecard', label: 'Full Scorecard' },
                    { id: 'predictions', label: 'Predictions & Board' },
                  ].map((tab) => (
                    <button
                      key={tab.id}
                      role="tab"
                      aria-selected={activeTab === tab.id}
                      onClick={() => setActiveTab(tab.id)}
                      className={`flex-1 py-2 rounded-lg text-xs font-bold transition cursor-pointer ${
                        activeTab === tab.id
                          ? 'bg-emerald-500 text-slate-950 shadow'
                          : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>

                {activeTab === 'commentary' && <BallFeed balls={balls} />}
                {activeTab === 'scorecard' && <ScorecardTabs match={match} />}
                {activeTab === 'predictions' && (
                  <PredictionPanel
                    matchId={matchId}
                    currentInnings={match?.currentInnings || 1}
                    currentOver={match?.currentScore?.currentOver || 1}
                    refreshTrigger={predictionRefresh}
                  />
                )}
              </div>

              <div className="lg:col-span-5 space-y-6">
                <AskMatchAI matchId={matchId} />
                <FanChat matchId={matchId} incomingMessage={incomingChat} />
              </div>
            </div>
          </>
        )}
      </main>
    </div>
  );
}
