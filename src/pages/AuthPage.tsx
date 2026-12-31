import { useState, type FormEvent } from 'react';
import { ArrowLeft, AlertCircle, ShieldCheck } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { HERO_LOBBY_IMAGE } from '../lib/demoSeed';

interface AuthPageProps {
  mode: 'login' | 'register' | 'staff-login';
}

function getFriendlyAuthError(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err);
  if (raw.includes('auth/operation-not-allowed')) {
    return 'Email/Password sign-in is not yet enabled in Firebase Console (Authentication > Sign-in method). Please use Sign in with Google above.';
  }
  if (raw.includes('auth/invalid-credential') || raw.includes('auth/wrong-password')) {
    return 'Invalid email or password. Please try again.';
  }
  if (raw.includes('auth/email-already-in-use')) {
    return 'An account already exists for this email. Please sign in instead.';
  }
  if (raw.includes('auth/popup-closed-by-user')) {
    return 'Google sign-in popup was closed before finishing.';
  }
  if (raw.includes('auth/weak-password')) {
    return 'Password should be at least 6 characters long.';
  }
  return raw.replace(/^Firebase:\s*/i, '');
}

export function AuthPage({ mode }: AuthPageProps) {
  const { navigate, signInWithGoogle, signInWithEmail, registerWithEmail, showToast } = useApp();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const isStaffMode = mode === 'staff-login';
  const isRegister = mode === 'register';

  const handleGoogle = async () => {
    setError('');
    setBusy(true);
    try {
      const prof = await signInWithGoogle();
      showToast(`Welcome, ${prof.name}.`, 'success');
      if (isStaffMode || prof.role === 'admin' || prof.role === 'staff') {
        navigate('staff-dashboard');
      } else {
        navigate('visitor-dashboard');
      }
    } catch (err) {
      setError(getFriendlyAuthError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    if (isRegister && !name.trim()) {
      setError('Please enter your full name.');
      return;
    }
    if (!email.trim() || !password) {
      setError('Please enter your email and password.');
      return;
    }
    setBusy(true);
    try {
      const prof = isRegister
        ? await registerWithEmail(name, email, password, phone)
        : await signInWithEmail(email, password);
      showToast(isRegister ? 'Account created.' : `Welcome back, ${prof.name}.`, 'success');
      if (isStaffMode || prof.role === 'admin' || prof.role === 'staff') {
        navigate('staff-dashboard');
      } else {
        navigate('visitor-dashboard');
      }
    } catch (err) {
      setError(getFriendlyAuthError(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen grid lg:grid-cols-2 bg-[#F7F9FC] dark:bg-[#080F1E]">
      <div className="flex flex-col justify-between p-6 sm:p-10 lg:p-14">
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={() => navigate('landing')}
            className="text-lg font-bold tracking-tight text-[#0F1E36] dark:text-white whitespace-nowrap"
          >
            QueueEase
          </button>
          <button
            type="button"
            onClick={() => navigate('landing')}
            className="inline-flex items-center gap-1.5 text-sm text-slate-600 dark:text-slate-300 hover:text-[#0F1E36] dark:hover:text-white transition-colors whitespace-nowrap"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to home
          </button>
        </div>

        <div className="w-full max-w-md mx-auto my-10">
          <div className="mb-8">
            <p className="text-xs font-medium text-[#2563EB] dark:text-blue-400 mb-2">
              {isStaffMode ? 'Staff & Administration' : isRegister ? 'Visitor Registration' : 'Visitor Portal'}
            </p>
            <h1 className="text-3xl font-bold tracking-tight text-[#0F1E36] dark:text-white">
              {isStaffMode
                ? 'Sign in to staff console'
                : isRegister
                  ? 'Create your visitor account'
                  : 'Sign in to QueueEase'}
            </h1>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
              {isStaffMode
                ? 'Authorized staff can call tokens, manage counters, and review live analytics.'
                : 'Book appointments, generate digital walk-in tokens, and track your turn in real time.'}
            </p>
          </div>

          {isStaffMode && (
            <div className="mb-6 flex items-start gap-2.5 p-3.5 rounded-lg bg-[#E8F0FE] dark:bg-blue-950/30 border border-blue-200/70 dark:border-blue-900/60 text-xs text-[#0F1E36] dark:text-blue-200">
              <ShieldCheck className="w-4 h-4 text-[#2563EB] dark:text-blue-400 shrink-0 mt-0.5" />
              <span>
                Staff actions are protected by role-based Firestore security rules. Only authorized administrator or staff accounts can modify queue state.
              </span>
            </div>
          )}

          {error && (
            <div className="mb-5 flex items-start gap-2.5 p-3.5 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 text-xs text-red-700 dark:text-red-300">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <button
            type="button"
            onClick={handleGoogle}
            disabled={busy}
            className="w-full inline-flex items-center justify-center gap-3 px-4 py-2.5 rounded-lg bg-[#0F1E36] hover:bg-[#162B4D] dark:bg-[#2563EB] dark:hover:bg-[#1D4ED8] text-white text-sm font-medium transition-colors disabled:opacity-60 whitespace-nowrap"
          >
            <svg className="w-4 h-4" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="currentColor"
                d="M21.35 11.1H12v2.9h5.35c-.25 1.35-1.5 3.95-5.35 3.95-3.2 0-5.85-2.65-5.85-5.95s2.65-5.95 5.85-5.95c1.85 0 3.05.8 3.75 1.45l2.55-2.45C16.65 3.55 14.55 2.7 12 2.7 6.85 2.7 2.7 6.85 2.7 12s4.15 9.3 9.3 9.3c5.35 0 8.9-3.75 8.9-9.05 0-.6-.05-1.05-.15-1.15Z"
              />
            </svg>
            {busy ? 'Connecting...' : 'Continue with Google'}
          </button>

          <div className="relative my-6">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-slate-200 dark:border-slate-800" />
            </div>
            <div className="relative flex justify-center text-xs">
              <span className="bg-[#F7F9FC] dark:bg-[#080F1E] px-3 text-slate-500">
                Or continue with email
              </span>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {isRegister && (
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  Full name
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Jordan Rivera"
                  className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0F1A2E] text-[#0F1E36] dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Email address
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@example.com"
                className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0F1A2E] text-[#0F1E36] dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
              />
            </div>

            {isRegister && (
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  Phone number (optional)
                </label>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+1 555 010 2030"
                  className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0F1A2E] text-[#0F1E36] dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Password
              </label>
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0F1A2E] text-[#0F1E36] dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
              />
            </div>

            <button
              type="submit"
              disabled={busy}
              className="w-full py-2.5 px-4 text-sm font-medium rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0F1A2E] text-[#0F1E36] dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors disabled:opacity-60 whitespace-nowrap"
            >
              {busy
                ? 'Submitting...'
                : isRegister
                  ? 'Create account'
                  : isStaffMode
                    ? 'Sign in with email'
                    : 'Sign in with email'}
            </button>
          </form>

          <div className="mt-6 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-400">
            {isRegister ? (
              <button
                type="button"
                onClick={() => navigate('login')}
                className="text-[#2563EB] dark:text-blue-400 hover:underline"
              >
                Already have an account? Sign in
              </button>
            ) : (
              <button
                type="button"
                onClick={() => navigate('register')}
                className="text-[#2563EB] dark:text-blue-400 hover:underline"
              >
                New visitor? Create an account
              </button>
            )}

            {isStaffMode ? (
              <button
                type="button"
                onClick={() => navigate('login')}
                className="hover:underline"
              >
                Switch to visitor login
              </button>
            ) : (
              <button
                type="button"
                onClick={() => navigate('staff-login')}
                className="hover:underline"
              >
                Staff login
              </button>
            )}
          </div>
        </div>

        <p className="text-xs text-slate-500 dark:text-slate-500">
          QueueEase · Skip the Waiting. Not Your Turn.
        </p>
      </div>

      <div className="hidden lg:block relative overflow-hidden bg-[#0F1E36]">
        <img
          src={HERO_LOBBY_IMAGE}
          alt="CityCare Service Centre calm sunlit waiting lobby"
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover opacity-80"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#080F1E]/90 via-[#0F1E36]/40 to-transparent" />
        <div className="absolute bottom-12 left-12 right-12 text-white">
          <p className="text-xs font-medium text-blue-200 mb-3">
            CityCare Service Centre · Live Queue Platform
          </p>
          <p className="text-2xl font-semibold tracking-tight text-balance max-w-md leading-snug">
            Visitors always know their exact position, active counter, and rolling wait estimate.
          </p>
        </div>
      </div>
    </div>
  );
}
