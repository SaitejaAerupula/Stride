import { useEffect, useRef, useState } from 'react';
import {
  linkWithPhoneNumber,
  RecaptchaVerifier,
  type ConfirmationResult,
  type User,
} from 'firebase/auth';
import {
  Bell,
  BellRing,
  Check,
  CheckCircle2,
  KeyRound,
  Phone,
  ShieldCheck,
} from 'lucide-react';
import { auth } from '../lib/firebase';
import {
  getBrowserNotificationPermission,
  isBrowserNotificationSupported,
  requestBrowserNotificationPermission,
} from '../lib/notifications';
import {
  SCHEMA_LIMITS,
  type MilestoneAlert,
  type PushPermissionState,
  type UserPrivateProfile,
} from '../types/fitness';

interface MilestonesNotificationsViewProps {
  firebaseUser: User;
  privateProfile: UserPrivateProfile | null;
  milestones: MilestoneAlert[];
  onSavePreferences: (updates: {
    displayName: string;
    dailyCalorieTarget: number;
    dailyMinutesTarget: number;
    reminderEnabled: boolean;
    reminderTime: string;
    pushPermission: PushPermissionState;
  }) => Promise<void>;
  onSavePhone: (phoneNumber: string, verified: boolean) => Promise<void>;
  onTriggerTestMilestone: () => Promise<void>;
  onMarkRead: (milestoneId: string) => Promise<void>;
}

export function MilestonesNotificationsView({
  firebaseUser,
  privateProfile,
  milestones,
  onSavePreferences,
  onSavePhone,
  onTriggerTestMilestone,
  onMarkRead,
}: MilestonesNotificationsViewProps) {
  const [displayName, setDisplayName] = useState(privateProfile?.displayName || '');
  const [dailyCalorieTarget, setDailyCalorieTarget] = useState(
    String(privateProfile?.dailyCalorieTarget || 600)
  );
  const [dailyMinutesTarget, setDailyMinutesTarget] = useState(
    String(privateProfile?.dailyMinutesTarget || 45)
  );
  const [reminderEnabled, setReminderEnabled] = useState(
    privateProfile?.reminderEnabled ?? true
  );
  const [reminderTime, setReminderTime] = useState(privateProfile?.reminderTime || '07:30');
  const [pushPerm, setPushPerm] = useState<PushPermissionState>(getBrowserNotificationPermission());
  const [savingPrefs, setSavingPrefs] = useState(false);
  const [prefMessage, setPrefMessage] = useState<string | null>(null);

  // Phone verification linking state
  const [phoneInput, setPhoneInput] = useState(privateProfile?.phoneNumber || '+91');
  const [otpCode, setOtpCode] = useState('');
  const [confirmation, setConfirmation] = useState<ConfirmationResult | null>(null);
  const [phoneBusy, setPhoneBusy] = useState(false);
  const [phoneMsg, setPhoneMsg] = useState<string | null>(null);
  const [phoneErr, setPhoneErr] = useState<string | null>(null);
  const [phoneConsoleHint, setPhoneConsoleHint] = useState(false);
  const recaptchaRef = useRef<RecaptchaVerifier | null>(null);

  useEffect(() => {
    if (privateProfile) {
      setDisplayName(privateProfile.displayName);
      setDailyCalorieTarget(String(privateProfile.dailyCalorieTarget));
      setDailyMinutesTarget(String(privateProfile.dailyMinutesTarget));
      setReminderEnabled(privateProfile.reminderEnabled);
      setReminderTime(privateProfile.reminderTime);
      if (privateProfile.phoneNumber) {
        setPhoneInput(privateProfile.phoneNumber);
      }
    }
  }, [privateProfile]);

  useEffect(() => {
    return () => {
      if (recaptchaRef.current) {
        recaptchaRef.current.clear();
        recaptchaRef.current = null;
      }
    };
  }, []);

  const handleEnableBrowserPush = async () => {
    const nextPerm = await requestBrowserNotificationPermission();
    setPushPerm(nextPerm);
    await onSavePreferences({
      displayName: displayName.trim() || 'Athlete',
      dailyCalorieTarget: Number(dailyCalorieTarget) || 600,
      dailyMinutesTarget: Number(dailyMinutesTarget) || 45,
      reminderEnabled,
      reminderTime,
      pushPermission: nextPerm,
    });
  };

  const handleSavePrefsSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setPrefMessage(null);
    setSavingPrefs(true);
    try {
      await onSavePreferences({
        displayName: displayName.trim() || 'Athlete',
        dailyCalorieTarget: Number(dailyCalorieTarget) || 600,
        dailyMinutesTarget: Number(dailyMinutesTarget) || 45,
        reminderEnabled,
        reminderTime,
        pushPermission: pushPerm,
      });
      setPrefMessage('Daily targets and notification schedule saved.');
    } finally {
      setSavingPrefs(false);
    }
  };

  const handleLinkPhoneSendOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setPhoneErr(null);
    setPhoneMsg(null);
    setPhoneConsoleHint(false);

    const normalized = phoneInput.replace(/\s+/g, '');
    if (!SCHEMA_LIMITS.E164_PHONE_REGEX.test(normalized)) {
      setPhoneErr('Use E.164 format with country code, e.g. +919876543210 or +15551234567.');
      return;
    }

    setPhoneBusy(true);
    try {
      if (recaptchaRef.current) {
        recaptchaRef.current.clear();
        recaptchaRef.current = null;
      }
      recaptchaRef.current = new RecaptchaVerifier(auth, 'recaptcha-link-container', {
        size: 'invisible',
      });
      const result = await linkWithPhoneNumber(firebaseUser, normalized, recaptchaRef.current);
      setConfirmation(result);
      setPhoneMsg(`Verification code sent to ${normalized}.`);
    } catch (err) {
      const code = (err as { code?: string })?.code || '';
      if (
        code === 'auth/operation-not-allowed' ||
        code === 'auth/invalid-app-credential' ||
        code === 'auth/captcha-check-failed' ||
        code === 'auth/billing-not-enabled'
      ) {
        setPhoneConsoleHint(true);
        setPhoneErr(
          'Enable the Phone sign-in provider in Firebase Console to send live SMS verification codes.'
        );
      } else {
        setPhoneErr(err instanceof Error ? err.message : 'Unable to send OTP right now.');
      }
    } finally {
      setPhoneBusy(false);
    }
  };

  const handleVerifyLinkOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!confirmation) return;
    setPhoneErr(null);
    setPhoneBusy(true);
    try {
      await confirmation.confirm(otpCode.trim());
      await firebaseUser.getIdToken(true);
      await onSavePhone(phoneInput.replace(/\s+/g, ''), true);
      setConfirmation(null);
      setOtpCode('');
      setPhoneMsg('Phone number cryptographically verified and linked to your account.');
    } catch (err) {
      setPhoneErr(err instanceof Error ? err.message : 'Invalid verification code.');
    } finally {
      setPhoneBusy(false);
    }
  };

  const isPhoneVerified = Boolean(privateProfile?.phoneVerified || firebaseUser.phoneNumber);

  return (
    <div className="space-y-8">
      <section className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Daily Milestone Reminders &amp; Verified Phone Security
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight mt-1">
            Milestones &amp; Alerts
          </h1>
        </div>
        <button
          type="button"
          onClick={onTriggerTestMilestone}
          className="min-h-[44px] px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-semibold hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors flex items-center gap-2 cursor-pointer self-start sm:self-auto whitespace-nowrap"
        >
          <BellRing className="w-4 h-4 text-orange-600 dark:text-orange-400" />
          Send Test Milestone Push
        </button>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Milestone Inbox (7 cols) */}
        <section className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6">
          <div className="flex items-center justify-between mb-5">
            <div>
              <h2 className="font-display text-lg font-bold">Milestone Feed</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Automatically triggered when you cross daily targets or complete goals
              </p>
            </div>
            <span className="font-mono tabular-nums text-xs text-slate-500 dark:text-slate-400">
              {milestones.filter((m) => !m.isRead).length} unread
            </span>
          </div>

          {milestones.length === 0 ? (
            <div className="py-10 text-center border-t border-slate-100 dark:border-slate-800">
              <Bell className="w-7 h-7 text-slate-300 dark:text-slate-700 mx-auto mb-3" />
              <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
                No milestone alerts yet
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Hit your daily active target or test a push notification above to see live delivery.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800 border-t border-slate-100 dark:border-slate-800">
              {milestones.map((item) => {
                const ts = item.createdAt
                  ? item.createdAt.toDate().toLocaleDateString('en-US', {
                      month: 'short',
                      day: 'numeric',
                      hour: '2-digit',
                      minute: '2-digit',
                    })
                  : 'Just now';

                return (
                  <div
                    key={item.id}
                    className={`py-4 flex items-start justify-between gap-4 ${
                      item.isRead ? 'opacity-65' : ''
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                        {item.title}
                      </p>
                      <p className="text-xs text-slate-600 dark:text-slate-400 mt-1 leading-relaxed">
                        {item.message}
                      </p>
                      <p className="text-[11px] text-slate-400 dark:text-slate-500 mt-1.5 font-mono tabular-nums">
                        {item.milestoneType.replace('_', ' ')} · {ts}
                      </p>
                    </div>

                    {!item.isRead && (
                      <button
                        type="button"
                        onClick={() => onMarkRead(item.id)}
                        className="min-h-[36px] px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors flex items-center gap-1 shrink-0 cursor-pointer"
                      >
                        <Check className="w-3.5 h-3.5" />
                        Acknowledge
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Right: Push Settings + Phone Verification (5 cols) */}
        <div className="lg:col-span-5 space-y-6">
          {/* Push & Daily Targets */}
          <form
            onSubmit={handleSavePrefsSubmit}
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-4"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="font-display text-base font-bold">Push &amp; Daily Targets</h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Browser push status:{' '}
                  <span className="font-semibold text-slate-900 dark:text-slate-100 capitalize">
                    {isBrowserNotificationSupported() ? pushPerm : 'unsupported'}
                  </span>
                </p>
              </div>
              {pushPerm !== 'granted' && isBrowserNotificationSupported() && (
                <button
                  type="button"
                  onClick={handleEnableBrowserPush}
                  className="min-h-[36px] px-3 py-1.5 rounded-lg bg-orange-600 hover:bg-orange-700 text-white text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
                >
                  Enable Push
                </button>
              )}
            </div>

            <div>
              <label htmlFor="pref-name" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Athlete Display Name
              </label>
              <input
                id="pref-name"
                type="text"
                maxLength={SCHEMA_LIMITS.DISPLAY_NAME_MAX}
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm focus:outline-none focus:ring-2 focus:ring-orange-500"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="pref-min" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Daily Minutes Goal
                </label>
                <input
                  id="pref-min"
                  type="number"
                  min={5}
                  max={600}
                  value={dailyMinutesTarget}
                  onChange={(e) => setDailyMinutesTarget(e.target.value)}
                  className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-orange-500"
                />
              </div>
              <div>
                <label htmlFor="pref-cal" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Daily Calorie Goal
                </label>
                <input
                  id="pref-cal"
                  type="number"
                  min={100}
                  max={10000}
                  value={dailyCalorieTarget}
                  onChange={(e) => setDailyCalorieTarget(e.target.value)}
                  className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-orange-500"
                />
              </div>
            </div>

            <div className="flex items-center justify-between gap-3 pt-1">
              <label htmlFor="pref-rem-toggle" className="text-xs font-medium text-slate-700 dark:text-slate-300 cursor-pointer">
                Daily milestone reminder
              </label>
              <input
                id="pref-rem-toggle"
                type="checkbox"
                checked={reminderEnabled}
                onChange={(e) => setReminderEnabled(e.target.checked)}
                className="w-5 h-5 accent-orange-600 cursor-pointer"
              />
            </div>

            {reminderEnabled && (
              <div>
                <label htmlFor="pref-time" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Preferred Reminder Time
                </label>
                <input
                  id="pref-time"
                  type="time"
                  value={reminderTime}
                  onChange={(e) => setReminderTime(e.target.value)}
                  className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-orange-500"
                />
              </div>
            )}

            {prefMessage && (
              <p className="text-xs font-medium text-emerald-600 dark:text-emerald-400">
                {prefMessage}
              </p>
            )}

            <button
              type="submit"
              disabled={savingPrefs}
              className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-sm font-semibold hover:bg-slate-800 dark:hover:bg-white transition-colors cursor-pointer"
            >
              {savingPrefs ? 'Saving Preferences...' : 'Save Daily Schedule'}
            </button>
          </form>

          {/* Phone Number Verification Card */}
          <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="font-display text-base font-bold">Phone Number Verification</h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  SMS OTP identity verification isolated to your private Firestore profile
                </p>
              </div>
              <ShieldCheck
                className={`w-5 h-5 shrink-0 ${
                  isPhoneVerified ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-400'
                }`}
              />
            </div>

            {isPhoneVerified ? (
              <div className="p-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900/50 flex items-center gap-3">
                <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <div className="text-xs">
                  <p className="font-semibold text-emerald-900 dark:text-emerald-200">
                    Verified Phone Linked
                  </p>
                  <p className="font-mono tabular-nums text-emerald-700 dark:text-emerald-400 mt-0.5">
                    {firebaseUser.phoneNumber || privateProfile?.phoneNumber}
                  </p>
                </div>
              </div>
            ) : !confirmation ? (
              <form onSubmit={handleLinkPhoneSendOtp} className="space-y-3">
                <div className="relative">
                  <Phone className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="tel"
                    required
                    value={phoneInput}
                    onChange={(e) => setPhoneInput(e.target.value)}
                    placeholder="+91 98765 43210"
                    aria-label="Phone number for OTP verification"
                    className="w-full min-h-[44px] pl-10 pr-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-orange-500"
                  />
                </div>
                <button
                  type="submit"
                  disabled={phoneBusy}
                  className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-orange-600 hover:bg-orange-700 disabled:opacity-60 text-white text-xs font-semibold transition-colors cursor-pointer"
                >
                  {phoneBusy ? 'Sending OTP...' : 'Link & Verify via SMS OTP'}
                </button>
              </form>
            ) : (
              <form onSubmit={handleVerifyLinkOtp} className="space-y-3">
                <div className="relative">
                  <KeyRound className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    required
                    value={otpCode}
                    onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, ''))}
                    placeholder="Enter 6-digit OTP"
                    className="w-full min-h-[44px] pl-10 pr-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm font-mono tracking-[0.2em] tabular-nums focus:outline-none focus:ring-2 focus:ring-orange-500"
                  />
                </div>
                <button
                  type="submit"
                  disabled={phoneBusy || otpCode.length < 6}
                  className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-xs font-semibold transition-colors cursor-pointer"
                >
                  {phoneBusy ? 'Confirming...' : 'Confirm 6-Digit Code'}
                </button>
              </form>
            )}

            <div id="recaptcha-link-container" />

            {phoneMsg && (
              <p className="text-xs font-medium text-emerald-600 dark:text-emerald-400">
                {phoneMsg}
              </p>
            )}

            {phoneErr && (
              <div className="p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900/50 text-xs text-rose-700 dark:text-rose-300 space-y-1.5">
                <p className="font-medium">{phoneErr}</p>
                {phoneConsoleHint && (
                  <p className="text-[11px] text-slate-600 dark:text-slate-400">
                    Firebase Console &rarr; Authentication &rarr; Sign-in method &rarr; Phone &rarr;
                    Enable (you can add test numbers for instant dev verification without SMS quota).
                  </p>
                )}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
