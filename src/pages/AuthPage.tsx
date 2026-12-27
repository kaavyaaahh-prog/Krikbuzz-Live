import React, { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ArrowLeft, Eye, EyeOff, Loader2, Lock, Mail, Palette, User as UserIcon } from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';
import { ASSETS } from '../lib/config.ts';
import { SafeImage } from '../components/SafeImage.tsx';
import { ThemeDrawer } from '../components/ThemeSwitcherPanel.tsx';

interface AuthPageProps {
  initialMode: 'login' | 'signup';
}

export function AuthPage({ initialMode }: AuthPageProps) {
  const [mode, setMode] = useState<'login' | 'signup'>(initialMode);
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [themeOpen, setThemeOpen] = useState(false);

  useEffect(() => {
    setMode(initialMode);
    setError(null);
  }, [initialMode]);

  const { login, signup } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const redirectPath =
    (location.state as { from?: string } | null)?.from || '/app';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (mode === 'signup') {
      if (username.trim().length < 2) {
        setError('Username must be at least 2 characters.');
        return;
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
        setError('Please enter a valid email address.');
        return;
      }
      if (password.length < 8) {
        setError('Password must be at least 8 characters long.');
        return;
      }
    }

    if (!email.trim() || !password) {
      setError('Please complete all required fields.');
      return;
    }

    setSubmitting(true);
    try {
      if (mode === 'login') {
        await login(email.trim(), password);
      } else {
        await signup(username.trim(), email.trim(), password);
      }
      navigate(redirectPath, { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen relative flex flex-col justify-between overflow-hidden px-5 py-6">
      {/* Full-Screen Cinematic Cricket Background */}
      <SafeImage
        src={ASSETS.stadiumFloodlights}
        alt="Floodlit international cricket stadium night view"
        className="absolute inset-0 w-full h-full object-cover"
        fallbackLabel="KRIKBUZZ LIVE"
      />
      <div
        className="absolute inset-0"
        style={{ background: 'var(--hero-scrim)' }}
        aria-hidden="true"
      />

      {/* Top Row */}
      <div className="relative z-10 max-w-6xl mx-auto w-full flex items-center justify-between">
        <Link
          to="/"
          className="inline-flex items-center gap-2 text-xs sm:text-sm font-medium text-white/90 hover:text-white transition-colors"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Home
        </Link>
        <button
          type="button"
          onClick={() => setThemeOpen(true)}
          className="h-9 px-3 rounded-lg text-xs font-medium text-white inline-flex items-center gap-1.5 cursor-pointer"
          style={{
            backgroundColor: 'rgba(255,255,255,0.1)',
            border: '1px solid rgba(255,255,255,0.2)',
            backdropFilter: 'blur(8px)',
          }}
        >
          <Palette className="h-3.5 w-3.5" style={{ color: 'var(--accent)' }} />
          Theme
        </button>
      </div>

      {/* Glassmorphism Form Card */}
      <div className="relative z-10 w-full max-w-md mx-auto my-8">
        <div
          className="rounded-3xl p-7 sm:p-8 shadow-2xl"
          style={{
            backgroundColor: 'rgba(9, 14, 22, 0.78)',
            border: '1px solid rgba(255, 255, 255, 0.18)',
            backdropFilter: 'blur(20px)',
          }}
        >
          <div className="text-center mb-6">
            <Link
              to="/"
              className="font-display text-lg font-extrabold tracking-tight text-white inline-block mb-3"
            >
              KRIKBUZZ <span style={{ color: 'var(--accent)' }}>LIVE</span>
            </Link>
            <h1 className="font-poster text-3xl sm:text-4xl tracking-wide uppercase text-white">
              {mode === 'login' ? 'Welcome Back' : 'Join the Arena'}
            </h1>
            <p className="text-xs sm:text-sm text-white/70 mt-1">
              {mode === 'login'
                ? 'Sign in to access live predictions, chat, and AI insights.'
                : 'Create your fan account to unlock the full live dashboard.'}
            </p>
          </div>

          {/* Mode Toggle */}
          <div
            className="grid grid-cols-2 p-1 rounded-xl mb-6"
            style={{
              backgroundColor: 'rgba(255,255,255,0.06)',
              border: '1px solid rgba(255,255,255,0.12)',
            }}
          >
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError(null);
              }}
              className="py-2 rounded-lg text-xs sm:text-sm font-semibold cursor-pointer transition-colors"
              style={{
                backgroundColor: mode === 'login' ? 'var(--accent)' : 'transparent',
                color: mode === 'login' ? 'var(--accent-fg)' : 'rgba(255,255,255,0.75)',
              }}
            >
              Login
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('signup');
                setError(null);
              }}
              className="py-2 rounded-lg text-xs sm:text-sm font-semibold cursor-pointer transition-colors"
              style={{
                backgroundColor: mode === 'signup' ? 'var(--accent)' : 'transparent',
                color: mode === 'signup' ? 'var(--accent-fg)' : 'rgba(255,255,255,0.75)',
              }}
            >
              Sign Up
            </button>
          </div>

          <form onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
            {mode === 'signup' && (
              <div>
                <label htmlFor="auth-username" className="block text-xs font-medium text-white/80 mb-1.5">
                  Username
                </label>
                <div className="relative">
                  <UserIcon className="h-4 w-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-white/45" />
                  <input
                    id="auth-username"
                    type="text"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="cricket_fan"
                    autoComplete="username"
                    required
                    className="w-full rounded-xl pl-10 pr-4 py-2.5 text-sm text-white placeholder-white/35 bg-white/8 border border-white/15"
                  />
                </div>
              </div>
            )}

            <div>
              <label htmlFor="auth-email" className="block text-xs font-medium text-white/80 mb-1.5">
                {mode === 'login' ? 'Email or Username' : 'Email address'}
              </label>
              <div className="relative">
                <Mail className="h-4 w-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-white/45" />
                <input
                  id="auth-email"
                  type={mode === 'signup' ? 'email' : 'text'}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="fan@krikbuzz.live"
                  autoComplete="email"
                  required
                  className="w-full rounded-xl pl-10 pr-4 py-2.5 text-sm text-white placeholder-white/35 bg-white/8 border border-white/15"
                />
              </div>
            </div>

            <div>
              <label htmlFor="auth-password" className="block text-xs font-medium text-white/80 mb-1.5">
                Password
              </label>
              <div className="relative">
                <Lock className="h-4 w-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-white/45" />
                <input
                  id="auth-password"
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={mode === 'signup' ? 'At least 8 characters' : 'Enter password'}
                  autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                  required
                  className="w-full rounded-xl pl-10 pr-11 py-2.5 text-sm text-white placeholder-white/35 bg-white/8 border border-white/15"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-white/55 hover:text-white cursor-pointer"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            {error && (
              <div
                role="alert"
                className="rounded-xl px-3.5 py-2.5 text-xs"
                style={{
                  backgroundColor: 'rgba(244, 63, 94, 0.16)',
                  border: '1px solid rgba(244, 63, 94, 0.42)',
                  color: '#fecdd3',
                }}
              >
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="btn-primary py-3 rounded-xl text-sm flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 mt-1"
            >
              {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
              {mode === 'login' ? 'Sign In to Dashboard' : 'Create Account'}
            </button>
          </form>

          <p className="text-xs mt-5 text-center text-white/60">
            {mode === 'login' ? "Don't have an account? " : 'Already have an account? '}
            <button
              type="button"
              onClick={() => {
                setMode(mode === 'login' ? 'signup' : 'login');
                setError(null);
              }}
              className="font-semibold underline cursor-pointer"
              style={{ color: 'var(--accent)' }}
            >
              {mode === 'login' ? 'Sign up here' : 'Sign in'}
            </button>
          </p>
        </div>
      </div>

      <div className="relative z-10 text-center text-[11px] text-white/50">
        JWT authentication · bcrypt password hashing · Server-side session verification
      </div>

      <ThemeDrawer open={themeOpen} onClose={() => setThemeOpen(false)} />
    </div>
  );
}
