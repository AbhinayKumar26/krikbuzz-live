import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuthStore } from '../store/useAuthStore';

export default function AuthPage({ mode = 'login' }) {
  const isSignup = mode === 'signup';
  const navigate = useNavigate();
  const { login, signup, loading, error, clearError } = useAuthStore();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    const ok = isSignup
      ? await signup(name, email, password)
      : await login(email, password);
    if (ok) navigate('/');
  };

  const fillAdminDemo = () => {
    clearError();
    setEmail('admin@krikbuzz.live');
    setPassword('Admin@12345');
  };

  return (
    <div className="min-h-screen flex items-center justify-center px-4 bg-slate-950">
      <div className="w-full max-w-md rounded-2xl bg-slate-900 border border-slate-800 p-6 sm:p-8 shadow-2xl space-y-6">
        <div className="text-center space-y-1">
          <Link to="/" className="text-2xl font-black tracking-tight text-white">
            KRIKBUZZ<span className="text-emerald-400">LIVE</span>
          </Link>
          <p className="text-xs text-slate-400">
            {isSignup ? 'Create a fan account to predict & chat' : 'Sign in to your match centre'}
          </p>
        </div>

        {error && (
          <div
            role="alert"
            className="p-3 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-300 text-xs"
          >
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {isSignup && (
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">Full Name</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Virat Kohli"
                className="w-full rounded-xl bg-slate-950 border border-slate-800 focus:border-emerald-500 px-3.5 py-2.5 text-sm text-white focus:outline-none"
              />
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1">Email</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="fan@example.com"
              className="w-full rounded-xl bg-slate-950 border border-slate-800 focus:border-emerald-500 px-3.5 py-2.5 text-sm text-white focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1">Password</label>
            <input
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full rounded-xl bg-slate-950 border border-slate-800 focus:border-emerald-500 px-3.5 py-2.5 text-sm text-white focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-slate-950 font-extrabold text-sm transition cursor-pointer"
          >
            {loading ? 'Please wait...' : isSignup ? 'Create Fan Account' : 'Sign In'}
          </button>
        </form>

        {!isSignup && (
          <button
            type="button"
            onClick={fillAdminDemo}
            className="w-full py-2 rounded-xl bg-slate-950 hover:bg-slate-800 border border-slate-800 text-xs text-amber-400 font-semibold transition cursor-pointer"
          >
            Quick Fill: Admin Demo Credentials
          </button>
        )}

        <p className="text-center text-xs text-slate-400">
          {isSignup ? (
            <>
              Already have an account?{' '}
              <Link to="/login" onClick={clearError} className="text-emerald-400 font-bold">
                Log in
              </Link>
            </>
          ) : (
            <>
              New to Krikbuzz Live?{' '}
              <Link to="/signup" onClick={clearError} className="text-emerald-400 font-bold">
                Sign up
              </Link>
            </>
          )}
        </p>
      </div>
    </div>
  );
}
