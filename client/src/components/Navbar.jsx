import { Link, useNavigate } from 'react-router-dom';
import { Radio, WifiOff, RefreshCw, LogOut, Shield, User } from 'lucide-react';
import { useAuthStore } from '../store/useAuthStore';

export default function Navbar({ connectionStatus }) {
  const { user, logout } = useAuthStore();
  const navigate = useNavigate();

  const statusConfig = {
    live: {
      label: 'LIVE FEED',
      color: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30',
      icon: <Radio className="w-3.5 h-3.5 animate-pulse" />,
    },
    connecting: {
      label: 'CONNECTING',
      color: 'bg-amber-500/15 text-amber-400 border-amber-500/30',
      icon: <RefreshCw className="w-3.5 h-3.5 animate-spin" />,
    },
    reconnecting: {
      label: 'RECONNECTING',
      color: 'bg-amber-500/15 text-amber-400 border-amber-500/30',
      icon: <RefreshCw className="w-3.5 h-3.5 animate-spin" />,
    },
    offline: {
      label: 'OFFLINE (CACHED)',
      color: 'bg-rose-500/15 text-rose-400 border-rose-500/30',
      icon: <WifiOff className="w-3.5 h-3.5" />,
    },
  };

  const badge = statusConfig[connectionStatus] || statusConfig.connecting;

  return (
    <header className="sticky top-0 z-40 bg-slate-950/90 backdrop-blur border-b border-slate-800/80">
      <div className="max-w-7xl mx-auto px-4 h-16 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link to="/" className="flex items-center gap-2 focus:outline-none">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-emerald-500 to-teal-600 flex items-center justify-center font-black text-slate-950 text-lg shadow-lg shadow-emerald-500/20">
              K
            </div>
            <div>
              <span className="font-extrabold tracking-tight text-white text-lg">
                KRIKBUZZ<span className="text-emerald-400">LIVE</span>
              </span>
              <span className="hidden sm:block text-[10px] uppercase tracking-widest text-slate-400 -mt-1">
                AI Match Centre
              </span>
            </div>
          </Link>

          <span
            role="status"
            aria-live="polite"
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold border ${badge.color}`}
          >
            {badge.icon}
            {badge.label}
          </span>
        </div>

        <nav className="flex items-center gap-2 sm:gap-3" aria-label="Primary Navigation">
          {user ? (
            <>
              <div className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-800 text-xs">
                {user.role === 'admin' ? (
                  <Shield className="w-3.5 h-3.5 text-amber-400" />
                ) : (
                  <User className="w-3.5 h-3.5 text-emerald-400" />
                )}
                <span className="font-semibold text-slate-200">{user.name}</span>
                <span className="uppercase text-[10px] px-1.5 py-0.5 rounded bg-slate-800 text-slate-400">
                  {user.role}
                </span>
              </div>
              <button
                onClick={() => {
                  logout();
                  navigate('/login');
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-medium text-slate-200 transition"
                aria-label="Log out"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Logout</span>
              </button>
            </>
          ) : (
            <div className="flex items-center gap-2">
              <Link
                to="/login"
                className="px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-200 hover:bg-slate-800 transition"
              >
                Login
              </Link>
              <Link
                to="/signup"
                className="px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-emerald-500 hover:bg-emerald-400 text-slate-950 transition"
              >
                Sign Up
              </Link>
            </div>
          )}
        </nav>
      </div>
    </header>
  );
}
