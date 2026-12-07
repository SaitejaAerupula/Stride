import { useEffect, useRef, useState } from 'react';
import {
  RecaptchaVerifier,
  signInWithPhoneNumber,
  signInWithPopup,
  type ConfirmationResult,
} from 'firebase/auth';
import {
  ArrowRight,
  CheckCircle2,
  KeyRound,
  Moon,
  Phone,
  ShieldCheck,
  Sun,
} from 'lucide-react';
import { auth, googleProvider } from '../lib/firebase';
import { GENERATED_ASSETS, SCHEMA_LIMITS } from '../types/fitness';
import { SafeImage } from './SafeImage';

interface AuthGateProps {
  darkMode: boolean;
  onToggleDarkMode: () => void;
}

export function AuthGate({ darkMode, onToggleDarkMode }: AuthGateProps) {
  const [mode, setMode] = useState<'google' | 'phone'>('google');
  const [phoneInput, setPhoneInput] = useState('+91');
  const [otpCode, setOtpCode] = useState('');
  const [confirmation, setConfirmation] = useState<ConfirmationResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [consoleHint, setConsoleHint] = useState(false);
  const recaptchaRef = useRef<RecaptchaVerifier | null>(null);

  useEffect(() => {
    return () => {
      if (recaptchaRef.current) {
        recaptchaRef.current.clear();
        recaptchaRef.current = null;
      }
    };
  }, []);

  const handleGoogleSignIn = async () => {
    setErrorMsg(null);
    setConsoleHint(false);
    setLoading(true);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to complete Google sign-in.';
      if (!msg.includes('popup-closed-by-user')) {
        setErrorMsg(msg);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleSendOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setConsoleHint(false);

    const normalized = phoneInput.replace(/\s+/g, '');
    if (!SCHEMA_LIMITS.E164_PHONE_REGEX.test(normalized)) {
      setErrorMsg('Enter a valid phone number in international format, e.g. +919876543210 or +15551234567.');
      return;
    }

    setLoading(true);
    try {
      if (recaptchaRef.current) {
        recaptchaRef.current.clear();
        recaptchaRef.current = null;
      }
      recaptchaRef.current = new RecaptchaVerifier(auth, 'recaptcha-signin-container', {
        size: 'invisible',
      });
      const result = await signInWithPhoneNumber(auth, normalized, recaptchaRef.current);
      setConfirmation(result);
    } catch (err) {
      const code = (err as { code?: string })?.code || '';
      if (
        code === 'auth/operation-not-allowed' ||
        code === 'auth/invalid-app-credential' ||
        code === 'auth/captcha-check-failed' ||
        code === 'auth/billing-not-enabled'
      ) {
        setConsoleHint(true);
        setErrorMsg(
          'Firebase Phone Auth requires enabling the Phone provider in your Firebase Console.'
        );
      } else {
        setErrorMsg(err instanceof Error ? err.message : 'Failed to send verification code.');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!confirmation) return;
    setErrorMsg(null);
    setLoading(true);
    try {
      await confirmation.confirm(otpCode.trim());
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Invalid verification code. Please check and retry.'
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col">
      {/* Minimal Top Bar */}
      <header className="w-full max-w-7xl mx-auto px-6 py-5 flex items-center justify-between gap-8">
        <span className="font-display text-xl font-bold tracking-tight whitespace-nowrap shrink-0">
          StridePulse
        </span>
        <button
          type="button"
          onClick={onToggleDarkMode}
          aria-label="Toggle color theme"
          className="min-h-[44px] min-w-[44px] rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex items-center justify-center text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white transition-colors"
        >
          {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
        </button>
      </header>

      {/* Split-Column Editorial Auth Canvas */}
      <main className="flex-1 w-full max-w-7xl mx-auto px-6 pb-12 pt-2 grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
        {/* Visual Hero Anchor (7 cols) */}
        <section className="lg:col-span-7 relative rounded-3xl overflow-hidden min-h-[340px] lg:min-h-[600px] border border-slate-200 dark:border-slate-800 bg-slate-900 flex flex-col justify-end">
          <SafeImage
            src={GENERATED_ASSETS.heroTrack}
            alt="Early morning outdoor athletic running track illuminated by sunrise"
            className="absolute inset-0 w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/45 to-slate-950/15" />

          <div className="relative z-10 p-8 lg:p-12 max-w-2xl">
            <p className="text-xs font-medium text-orange-300 tracking-wide mb-3">
              Personal Fitness Telemetry · Real-Time Firebase Sync
            </p>
            <h1 className="font-display text-3xl sm:text-4xl lg:text-5xl font-bold text-white leading-[1.1] tracking-tight text-balance mb-4">
              Track every stride, hit daily milestones, and measure what drives consistency.
            </h1>
            <p className="text-sm sm:text-base text-slate-200 leading-relaxed max-w-xl mb-8">
              Log workouts in seconds, visualize live heart-rate and calorie trends, share
              milestones with your training circle, and inspect feature-level retention analytics.
            </p>

            <div className="grid grid-cols-3 gap-6 pt-6 border-t border-white/15">
              <div>
                <div className="font-mono tabular-nums text-xl sm:text-2xl font-semibold text-white">
                  &lt;120ms
                </div>
                <div className="text-xs text-slate-300 mt-1">Real-time Firestore sync</div>
              </div>
              <div>
                <div className="font-mono tabular-nums text-xl sm:text-2xl font-semibold text-white">
                  OTP + OAuth
                </div>
                <div className="text-xs text-slate-300 mt-1">Verified identity gates</div>
              </div>
              <div>
                <div className="font-mono tabular-nums text-xl sm:text-2xl font-semibold text-white">
                  Live Funnel
                </div>
                <div className="text-xs text-slate-300 mt-1">Behavior &amp; usage insights</div>
              </div>
            </div>
          </div>
        </section>

        {/* Auth Panel (5 cols) */}
        <section className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-8 lg:p-10 flex flex-col justify-between">
          <div>
            <h2 className="font-display text-2xl font-bold tracking-tight mb-2">
              Sign in to your workspace
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400 mb-6">
              Authenticate with Google for instant access or verify with SMS one-time passcode.
            </p>

            {/* Segmented Auth Mode Switch */}
            <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 dark:bg-slate-800/80 rounded-xl mb-6">
              <button
                type="button"
                onClick={() => {
                  setMode('google');
                  setErrorMsg(null);
                  setConsoleHint(false);
                }}
                className={`min-h-[40px] px-3 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                  mode === 'google'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                Google Account
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('phone');
                  setErrorMsg(null);
                  setConsoleHint(false);
                }}
                className={`min-h-[40px] px-3 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                  mode === 'phone'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                Phone Verification
              </button>
            </div>

            {mode === 'google' ? (
              <div className="space-y-4">
                <button
                  type="button"
                  disabled={loading}
                  onClick={handleGoogleSignIn}
                  className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-orange-600 hover:bg-orange-700 disabled:opacity-60 text-white text-sm font-semibold flex items-center justify-center gap-3 transition-colors cursor-pointer"
                >
                  <span>{loading ? 'Connecting to Google...' : 'Continue with Google'}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
                <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                  You can also link and verify your phone number via SMS OTP inside the Milestones
                  &amp; Security tab after signing in.
                </p>
              </div>
            ) : !confirmation ? (
              <form onSubmit={handleSendOtp} className="space-y-4">
                <div>
                  <label
                    htmlFor="auth-phone"
                    className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
                  >
                    Mobile Number (E.164 international format)
                  </label>
                  <div className="relative">
                    <Phone className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      id="auth-phone"
                      type="tel"
                      required
                      value={phoneInput}
                      onChange={(e) => setPhoneInput(e.target.value)}
                      placeholder="+91 98765 43210"
                      className="w-full min-h-[46px] pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-orange-500"
                    />
                  </div>
                </div>
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-slate-900 dark:bg-orange-600 hover:bg-slate-800 dark:hover:bg-orange-700 disabled:opacity-60 text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  <span>{loading ? 'Sending SMS Code...' : 'Send 6-Digit Verification Code'}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </form>
            ) : (
              <form onSubmit={handleVerifyOtp} className="space-y-4">
                <div>
                  <label
                    htmlFor="auth-otp"
                    className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
                  >
                    Enter 6-digit SMS code sent to {phoneInput}
                  </label>
                  <div className="relative">
                    <KeyRound className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      id="auth-otp"
                      type="text"
                      inputMode="numeric"
                      maxLength={6}
                      required
                      value={otpCode}
                      onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, ''))}
                      placeholder="123456"
                      className="w-full min-h-[46px] pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-base font-mono tracking-[0.25em] tabular-nums focus:outline-none focus:ring-2 focus:ring-orange-500"
                    />
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      setConfirmation(null);
                      setOtpCode('');
                    }}
                    className="min-h-[46px] px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                  >
                    Change Number
                  </button>
                  <button
                    type="submit"
                    disabled={loading || otpCode.length < 6}
                    className="flex-1 min-h-[46px] px-5 py-2.5 rounded-xl bg-orange-600 hover:bg-orange-700 disabled:opacity-60 text-white text-sm font-semibold transition-colors cursor-pointer"
                  >
                    {loading ? 'Verifying...' : 'Verify & Sign In'}
                  </button>
                </div>
              </form>
            )}

            <div id="recaptcha-signin-container" />

            {errorMsg && (
              <div className="mt-5 p-4 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/60 text-xs text-rose-700 dark:text-rose-300 space-y-2">
                <p className="font-medium">{errorMsg}</p>
                {consoleHint && (
                  <div className="text-slate-700 dark:text-slate-300 pt-1 space-y-1">
                    <p className="font-semibold">To activate live SMS OTP in Firebase Console:</p>
                    <ol className="list-decimal list-inside space-y-0.5 text-[11px] leading-relaxed">
                      <li>Open Firebase Console &rarr; Authentication &rarr; Sign-in method.</li>
                      <li>Enable the Phone provider (and optionally add test numbers for dev).</li>
                      <li>Add this app domain under Authentication &rarr; Settings &rarr; Authorized domains.</li>
                    </ol>
                    <button
                      type="button"
                      onClick={() => {
                        setMode('google');
                        setErrorMsg(null);
                        setConsoleHint(false);
                      }}
                      className="mt-2 inline-flex items-center gap-1.5 text-orange-600 dark:text-orange-400 font-semibold hover:underline"
                    >
                      Use Google Sign-In right now instead
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="mt-8 pt-6 border-t border-slate-200 dark:border-slate-800 space-y-3">
            <div className="flex items-start gap-2.5 text-xs text-slate-600 dark:text-slate-400">
              <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
              <span>
                Strict PII isolation: email and phone numbers are stored in owner-only Firestore
                documents separate from public social leaderboards.
              </span>
            </div>
            <div className="flex items-start gap-2.5 text-xs text-slate-600 dark:text-slate-400">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
              <span>
                Real-time Firestore rules enforce schema boundaries, atomic kudos counts, and
                terminal goal locks.
              </span>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
