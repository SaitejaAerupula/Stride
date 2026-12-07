import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, signOut, type User } from 'firebase/auth';
import {
  collection,
  doc,
  getDocs,
  limit,
  onSnapshot,
  query,
  where,
} from 'firebase/firestore';
import {
  Activity,
  BarChart3,
  Bell,
  LogOut,
  Moon,
  Plus,
  Sun,
  Target,
  Users,
} from 'lucide-react';
import { auth, db, handleFirestoreError, OperationType } from './lib/firebase';
import {
  archiveFitnessGoal,
  createFitnessGoal,
  createMilestoneAlert,
  createSocialPost,
  deleteFitnessGoal,
  deleteSocialPost,
  deleteWorkoutSession,
  ensureUserProfiles,
  incrementGoalProgress,
  loadSampleTrainingWeek,
  logWorkoutSession,
  markMilestoneRead,
  saveVerifiedPhoneToProfile,
  togglePostKudo,
  trackAnalyticsEvent,
  updateUserPreferences,
} from './lib/fitnessService';
import {
  GENERATED_ASSETS,
  getDateKey,
  type AnalyticsEventRecord,
  type AppTab,
  type FitnessGoal,
  type MilestoneAlert,
  type PublicAthleteProfile,
  type UserPrivateProfile,
  type WorkoutSession,
} from './types/fitness';
import { AuthGate } from './components/AuthGate';
import { CreateGoalModal } from './components/CreateGoalModal';
import { ErrorBoundary } from './components/ErrorBoundary';
import { GoalsWorkoutsView } from './components/GoalsWorkoutsView';
import { LogWorkoutModal } from './components/LogWorkoutModal';
import { MilestonesNotificationsView } from './components/MilestonesNotificationsView';
import { OverviewView } from './components/OverviewView';
import { ProductAnalyticsView } from './components/ProductAnalyticsView';
import { SafeImage } from './components/SafeImage';
import { SocialCommunityView } from './components/SocialCommunityView';

const NAV_ITEMS: Array<{
  id: AppTab;
  label: string;
  shortLabel: string;
  icon: typeof Activity;
}> = [
  { id: 'overview', label: 'Overview', shortLabel: 'Home', icon: Activity },
  { id: 'goals', label: 'Goals & Workouts', shortLabel: 'Goals', icon: Target },
  { id: 'social', label: 'Community', shortLabel: 'Social', icon: Users },
  { id: 'milestones', label: 'Milestones', shortLabel: 'Alerts', icon: Bell },
  { id: 'analytics', label: 'Product Analytics', shortLabel: 'Insights', icon: BarChart3 },
];

function sortByCreatedDesc<T extends { createdAt: { toMillis: () => number } | null }>(
  items: T[]
): T[] {
  return [...items].sort((a, b) => {
    const tA = a.createdAt ? a.createdAt.toMillis() : Date.now();
    const tB = b.createdAt ? b.createdAt.toMillis() : Date.now();
    return tB - tA;
  });
}

function StridePulseShell() {
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return localStorage.getItem('stridepulse-theme') === 'dark';
  });

  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [activeTab, setActiveTab] = useState<AppTab>('overview');
  const [dataLoading, setDataLoading] = useState(true);
  const [seeding, setSeeding] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const [privateProfile, setPrivateProfile] = useState<UserPrivateProfile | null>(null);
  const [publicProfile, setPublicProfile] = useState<PublicAthleteProfile | null>(null);
  const [goals, setGoals] = useState<FitnessGoal[]>([]);
  const [workouts, setWorkouts] = useState<WorkoutSession[]>([]);
  const [socialPosts, setSocialPosts] = useState<
    Array<{
      id: string;
      authorId: string;
      authorName: string;
      authorHandle: string;
      authorAvatar: string;
      caption: string;
      workoutSummary: string;
      category: 'Running' | 'Strength' | 'Cycling' | 'HIIT' | 'Mobility' | 'Milestone';
      metricHighlight: string;
      kudosCount: number;
      visibility: 'public';
      createdAt: import('firebase/firestore').Timestamp | null;
      updatedAt: import('firebase/firestore').Timestamp | null;
    }>
  >([]);
  const [leaderboard, setLeaderboard] = useState<PublicAthleteProfile[]>([]);
  const [likedPostIds, setLikedPostIds] = useState<Set<string>>(new Set());
  const [milestones, setMilestones] = useState<MilestoneAlert[]>([]);
  const [analyticsEvents, setAnalyticsEvents] = useState<AnalyticsEventRecord[]>([]);

  const [logModalOpen, setLogModalOpen] = useState(false);
  const [goalModalOpen, setGoalModalOpen] = useState(false);
  const [runtimeError, setRuntimeError] = useState<Error | null>(null);
  const lastTrackedTabRef = useRef<string | null>(null);

  if (runtimeError) {
    throw runtimeError;
  }

  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) {
      root.classList.add('dark');
      localStorage.setItem('stridepulse-theme', 'dark');
    } else {
      root.classList.remove('dark');
      localStorage.setItem('stridepulse-theme', 'light');
    }
  }, [darkMode]);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    window.setTimeout(() => {
      setToastMessage((curr) => (curr === msg ? null : curr));
    }, 3400);
  }, []);

  // Auth listener
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (user) => {
      setFirebaseUser(user);
      setAuthReady(true);
      if (!user) {
        setPrivateProfile(null);
        setPublicProfile(null);
        setGoals([]);
        setWorkouts([]);
        setSocialPosts([]);
        setLeaderboard([]);
        setLikedPostIds(new Set());
        setMilestones([]);
        setAnalyticsEvents([]);
        setDataLoading(false);
      }
    });
    return unsub;
  }, []);

  const uid = firebaseUser?.uid || null;

  // Bootstrap user profiles & load one-time liked_posts lookup
  useEffect(() => {
    if (!authReady || !firebaseUser) return;
    let cancelled = false;
    setDataLoading(true);

    ensureUserProfiles(firebaseUser)
      .then(async ({ privateProfile: priv, publicProfile: pub }) => {
        if (cancelled) return;
        setPrivateProfile(priv);
        setPublicProfile(pub);

        try {
          const likedSnap = await getDocs(
            query(
              collection(db, 'users', firebaseUser.uid, 'liked_posts'),
              where('userId', '==', firebaseUser.uid),
              limit(100)
            )
          );
          if (!cancelled) {
            setLikedPostIds(new Set(likedSnap.docs.map((d) => d.id)));
          }
        } catch (err) {
          handleFirestoreError(err, OperationType.LIST, `users/${firebaseUser.uid}/liked_posts`);
        } finally {
          if (!cancelled) setDataLoading(false);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setRuntimeError(err instanceof Error ? err : new Error(String(err)));
        }
      });

    return () => {
      cancelled = true;
    };
  }, [authReady, firebaseUser]);

  // Real-time Firestore listeners (strictly gated on authReady && uid, bounded with limit)
  useEffect(() => {
    if (!authReady || !uid) return;

    const unsubPrivate = onSnapshot(
      doc(db, 'users', uid),
      (snap) => {
        if (snap.exists()) {
          setPrivateProfile(snap.data() as UserPrivateProfile);
        }
      },
      (err) => {
        try {
          handleFirestoreError(err, OperationType.GET, `users/${uid}`);
        } catch (wrapped) {
          setRuntimeError(wrapped as Error);
        }
      }
    );

    const unsubPublicSelf = onSnapshot(
      doc(db, 'public_profiles', uid),
      (snap) => {
        if (snap.exists()) {
          setPublicProfile(snap.data() as PublicAthleteProfile);
        }
      },
      (err) => {
        try {
          handleFirestoreError(err, OperationType.GET, `public_profiles/${uid}`);
        } catch (wrapped) {
          setRuntimeError(wrapped as Error);
        }
      }
    );

    const unsubGoals = onSnapshot(
      query(collection(db, 'goals'), where('ownerId', '==', uid), limit(50)),
      (snap) => {
        const list = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<FitnessGoal, 'id'>) }));
        setGoals(sortByCreatedDesc(list));
      },
      (err) => {
        try {
          handleFirestoreError(err, OperationType.LIST, 'goals');
        } catch (wrapped) {
          setRuntimeError(wrapped as Error);
        }
      }
    );

    const unsubWorkouts = onSnapshot(
      query(collection(db, 'workouts'), where('ownerId', '==', uid), limit(100)),
      (snap) => {
        const list = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<WorkoutSession, 'id'>),
        }));
        setWorkouts(sortByCreatedDesc(list));
      },
      (err) => {
        try {
          handleFirestoreError(err, OperationType.LIST, 'workouts');
        } catch (wrapped) {
          setRuntimeError(wrapped as Error);
        }
      }
    );

    const unsubPosts = onSnapshot(
      query(collection(db, 'social_posts'), where('visibility', '==', 'public'), limit(30)),
      (snap) => {
        const list = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<(typeof socialPosts)[number], 'id'>),
        }));
        setSocialPosts(sortByCreatedDesc(list));
      },
      (err) => {
        try {
          handleFirestoreError(err, OperationType.LIST, 'social_posts');
        } catch (wrapped) {
          setRuntimeError(wrapped as Error);
        }
      }
    );

    const unsubLeaderboard = onSnapshot(
      query(collection(db, 'public_profiles'), where('isPublic', '==', true), limit(25)),
      (snap) => {
        setLeaderboard(snap.docs.map((d) => d.data() as PublicAthleteProfile));
      },
      (err) => {
        try {
          handleFirestoreError(err, OperationType.LIST, 'public_profiles');
        } catch (wrapped) {
          setRuntimeError(wrapped as Error);
        }
      }
    );

    const unsubMilestones = onSnapshot(
      query(collection(db, 'milestones'), where('ownerId', '==', uid), limit(40)),
      (snap) => {
        const list = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<MilestoneAlert, 'id'>),
        }));
        setMilestones(sortByCreatedDesc(list));
      },
      (err) => {
        try {
          handleFirestoreError(err, OperationType.LIST, 'milestones');
        } catch (wrapped) {
          setRuntimeError(wrapped as Error);
        }
      }
    );

    const unsubAnalytics = onSnapshot(
      query(collection(db, 'analytics_events'), where('ownerId', '==', uid), limit(120)),
      (snap) => {
        const list = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<AnalyticsEventRecord, 'id'>),
        }));
        setAnalyticsEvents(sortByCreatedDesc(list));
      },
      (err) => {
        try {
          handleFirestoreError(err, OperationType.LIST, 'analytics_events');
        } catch (wrapped) {
          setRuntimeError(wrapped as Error);
        }
      }
    );

    return () => {
      unsubPrivate();
      unsubPublicSelf();
      unsubGoals();
      unsubWorkouts();
      unsubPosts();
      unsubLeaderboard();
      unsubMilestones();
      unsubAnalytics();
    };
  }, [authReady, uid]);

  const handleSelectTab = useCallback(
    (tab: AppTab) => {
      setActiveTab(tab);
      if (uid && lastTrackedTabRef.current !== tab) {
        lastTrackedTabRef.current = tab;
        void trackAnalyticsEvent(uid, 'view_tab', tab, `Opened ${tab}`);
      }
    },
    [uid]
  );

  const activeGoals = useMemo(() => goals.filter((g) => g.status === 'active'), [goals]);
  const unreadMilestones = useMemo(
    () => milestones.filter((m) => !m.isRead).length,
    [milestones]
  );

  const todayMinutes = useMemo(() => {
    const today = getDateKey();
    return workouts
      .filter((w) => w.dateKey === today)
      .reduce((acc, w) => acc + w.durationMinutes, 0);
  }, [workouts]);

  const handleLoadSampleWeek = async () => {
    if (!uid || !publicProfile || seeding) return;
    setSeeding(true);
    try {
      await loadSampleTrainingWeek(uid, publicProfile);
      showToast('Loaded 7-day sample training week.');
    } finally {
      setSeeding(false);
    }
  };

  const handleShareWorkout = async (wo: WorkoutSession) => {
    if (!uid || !publicProfile) return;
    await createSocialPost(uid, publicProfile, {
      caption: wo.notes || `Completed ${wo.title} (${wo.durationMinutes} min at RPE ${wo.rpe}/10).`,
      workoutSummary: `${wo.title} · ${wo.durationMinutes} min${wo.distanceKm > 0 ? ` · ${wo.distanceKm} km` : ''}`,
      category: wo.category,
      metricHighlight: `${wo.caloriesBurned} kcal · ${wo.avgHeartRate} bpm`,
    });
    showToast('Workout shared to the Community feed.');
    handleSelectTab('social');
  };

  const handleToggleKudo = async (postId: string, currentlyLiked: boolean) => {
    if (!uid) return;
    setLikedPostIds((prev) => {
      const next = new Set(prev);
      if (currentlyLiked) next.delete(postId);
      else next.add(postId);
      return next;
    });
    try {
      await togglePostKudo(uid, postId, currentlyLiked);
    } catch (err) {
      // Revert optimistic state on failure
      setLikedPostIds((prev) => {
        const next = new Set(prev);
        if (currentlyLiked) next.add(postId);
        else next.delete(postId);
        return next;
      });
      throw err;
    }
  };

  const handleExportCsv = () => {
    if (!uid) return;
    const header = 'eventName,featureArea,label,durationMs,dateKey';
    const rows = analyticsEvents.map((e) =>
      [e.eventName, e.featureArea, `"${e.label.replace(/"/g, '""')}"`, e.durationMs, e.dateKey].join(
        ','
      )
    );
    const csv = [header, ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `stridepulse-analytics-${getDateKey()}.csv`;
    link.click();
    URL.revokeObjectURL(url);
    void trackAnalyticsEvent(uid, 'export_report', 'analytics', 'Exported telemetry CSV');
    showToast('Telemetry CSV downloaded.');
  };

  if (!authReady) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex items-center justify-center">
        <div className="text-center space-y-2">
          <p className="font-display text-xl font-bold text-slate-900 dark:text-slate-100">
            StridePulse
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400">Connecting to Firebase...</p>
        </div>
      </div>
    );
  }

  if (!firebaseUser) {
    return (
      <AuthGate
        darkMode={darkMode}
        onToggleDarkMode={() => setDarkMode((d) => !d)}
      />
    );
  }

  const currentNav = NAV_ITEMS.find((n) => n.id === activeTab) || NAV_ITEMS[0];

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex">
      {/* Desktop Left Sidebar (240px) */}
      <aside className="hidden lg:flex lg:flex-col lg:w-60 lg:fixed lg:inset-y-0 border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 z-30">
        <div className="h-16 px-6 flex items-center border-b border-slate-200 dark:border-slate-800">
          <span className="font-display text-xl font-bold tracking-tight whitespace-nowrap">
            StridePulse
          </span>
        </div>

        <nav className="flex-1 px-3 py-5 space-y-1" aria-label="Primary navigation">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelectTab(item.id)}
                className={`w-full min-h-[44px] px-3.5 py-2.5 rounded-xl text-sm font-medium flex items-center justify-between transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-slate-900 dark:bg-orange-600 text-white'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <span className="flex items-center gap-3">
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
                </span>
                {item.id === 'milestones' && unreadMilestones > 0 && (
                  <span className="font-mono tabular-nums text-xs opacity-90">
                    {unreadMilestones}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-200 dark:border-slate-800 space-y-3">
          <div className="flex items-center gap-3 px-1">
            <SafeImage
              src={publicProfile?.avatarUrl || firebaseUser.photoURL || GENERATED_ASSETS.avatarOne}
              alt={privateProfile?.displayName || 'Athlete avatar'}
              fallbackLabel={privateProfile?.displayName || 'Athlete'}
              className="w-9 h-9 rounded-full object-cover shrink-0 border border-slate-200 dark:border-slate-700"
            />
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold truncate">
                {privateProfile?.displayName || firebaseUser.displayName || 'Athlete'}
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                {privateProfile?.phoneVerified ? 'Phone verified' : firebaseUser.email || 'Signed in'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setDarkMode((d) => !d)}
              className="flex-1 min-h-[40px] px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
            >
              {darkMode ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
              <span>{darkMode ? 'Light' : 'Dark'}</span>
            </button>
            <button
              type="button"
              onClick={() => signOut(auth)}
              aria-label="Sign out"
              className="min-h-[40px] min-w-[40px] rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 flex items-center justify-center transition-colors cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Wrapper */}
      <div className="flex-1 flex flex-col lg:pl-60 min-w-0">
        {/* Top Bar (Compact 52px mobile / 64px desktop) */}
        <header className="sticky top-0 z-20 h-[52px] lg:h-16 px-4 sm:px-6 lg:px-8 border-b border-slate-200 dark:border-slate-800 bg-white/90 dark:bg-slate-900/90 backdrop-blur-md flex items-center justify-between gap-4">
          <div className="flex items-center gap-2 min-w-0">
            <span className="lg:hidden font-display text-base font-bold tracking-tight whitespace-nowrap shrink-0">
              StridePulse
            </span>
            <span className="hidden lg:inline text-xs text-slate-400 dark:text-slate-500">
              Workspace /
            </span>
            <span className="hidden lg:inline text-sm font-semibold truncate">
              {currentNav.label}
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setDarkMode((d) => !d)}
              aria-label="Toggle theme"
              className="lg:hidden min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center text-slate-600 dark:text-slate-300"
            >
              {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={() => setLogModalOpen(true)}
              className="min-h-[40px] px-3.5 sm:px-4 py-2 rounded-xl bg-orange-600 hover:bg-orange-700 text-white text-xs sm:text-sm font-semibold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4" />
              <span>Log Workout</span>
            </button>
          </div>
        </header>

        {/* Scrollable Workspace Viewport */}
        <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 lg:py-8 pb-24 lg:pb-12">
          {activeTab === 'overview' && (
            <OverviewView
              privateProfile={privateProfile}
              publicProfile={publicProfile}
              goals={goals}
              workouts={workouts}
              loading={dataLoading}
              seeding={seeding}
              onOpenLogWorkout={() => setLogModalOpen(true)}
              onOpenCreateGoal={() => setGoalModalOpen(true)}
              onLoadSampleWeek={handleLoadSampleWeek}
              onQuickIncrementGoal={async (goal, delta) => {
                if (!uid) return;
                const finished = await incrementGoalProgress(uid, goal, delta);
                showToast(
                  finished
                    ? `Goal completed: ${goal.title}!`
                    : `Logged +${delta} ${goal.unit} toward ${goal.title}.`
                );
              }}
              onNavigateGoals={() => handleSelectTab('goals')}
            />
          )}

          {activeTab === 'goals' && (
            <GoalsWorkoutsView
              goals={goals}
              workouts={workouts}
              onOpenCreateGoal={() => setGoalModalOpen(true)}
              onOpenLogWorkout={() => setLogModalOpen(true)}
              onIncrementGoal={async (goal, delta) => {
                if (!uid) return;
                const finished = await incrementGoalProgress(uid, goal, delta);
                showToast(
                  finished
                    ? `Goal completed: ${goal.title}!`
                    : `Updated ${goal.title} (+${delta} ${goal.unit}).`
                );
              }}
              onArchiveGoal={async (goalId) => {
                await archiveFitnessGoal(goalId);
                showToast('Goal archived.');
              }}
              onDeleteGoal={async (goalId) => {
                await deleteFitnessGoal(goalId);
                showToast('Goal removed.');
              }}
              onDeleteWorkout={async (workoutId) => {
                await deleteWorkoutSession(workoutId);
                showToast('Workout session deleted.');
              }}
              onShareWorkout={handleShareWorkout}
            />
          )}

          {activeTab === 'social' && (
            <SocialCommunityView
              currentUid={firebaseUser.uid}
              posts={socialPosts}
              leaderboard={leaderboard}
              likedPostIds={likedPostIds}
              onCreatePost={async (input) => {
                if (!uid || !publicProfile) return;
                await createSocialPost(uid, publicProfile, input);
                showToast('Milestone published to community.');
              }}
              onToggleKudo={handleToggleKudo}
              onDeletePost={async (postId) => {
                await deleteSocialPost(postId);
                showToast('Post deleted.');
              }}
            />
          )}

          {activeTab === 'milestones' && (
            <MilestonesNotificationsView
              firebaseUser={firebaseUser}
              privateProfile={privateProfile}
              milestones={milestones}
              onSavePreferences={async (updates) => {
                if (!uid) return;
                await updateUserPreferences(uid, updates);
                if (updates.pushPermission === 'granted') {
                  void trackAnalyticsEvent(
                    uid,
                    'enable_notifications',
                    'milestones',
                    `Reminder ${updates.reminderTime}`
                  );
                }
                showToast('Preferences synced to Firebase.');
              }}
              onSavePhone={async (phone, verified) => {
                if (!uid) return;
                await saveVerifiedPhoneToProfile(uid, phone, verified);
                if (verified) {
                  void trackAnalyticsEvent(uid, 'verify_phone', 'auth', 'SMS OTP verified');
                }
              }}
              onTriggerTestMilestone={async () => {
                if (!uid) return;
                await createMilestoneAlert(uid, {
                  title: 'Daily Milestone Check-In',
                  message: `You have logged ${todayMinutes} of ${privateProfile?.dailyMinutesTarget || 45} active minutes today. Keep your streak alive.`,
                  milestoneType: 'reminder',
                });
                showToast('Milestone alert logged and dispatched.');
              }}
              onMarkRead={async (id) => {
                await markMilestoneRead(id);
              }}
            />
          )}

          {activeTab === 'analytics' && (
            <ProductAnalyticsView
              events={analyticsEvents}
              workouts={workouts}
              goals={goals}
              posts={socialPosts}
              privateProfile={privateProfile}
              onExportCsv={handleExportCsv}
            />
          )}
        </main>
      </div>

      {/* Mobile Fixed Bottom Tab Bar (Thumb Zone) */}
      <nav
        aria-label="Mobile navigation"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-30 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-t border-slate-200 dark:border-slate-800 pb-safe"
      >
        <div className="grid grid-cols-5 h-16 items-center">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelectTab(item.id)}
                className={`min-h-[48px] flex flex-col items-center justify-center gap-1 transition-colors cursor-pointer ${
                  active
                    ? 'text-orange-600 dark:text-orange-400'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                <Icon className="w-5 h-5" />
                <span className="text-[10px] font-semibold tracking-tight whitespace-nowrap">
                  {item.shortLabel}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Modals */}
      <LogWorkoutModal
        open={logModalOpen}
        onClose={() => setLogModalOpen(false)}
        activeGoals={activeGoals}
        onSubmit={async (payload) => {
          if (!uid) return;
          await logWorkoutSession(uid, {
            ...payload,
            dailyMinutesBefore: todayMinutes,
            dailyMinutesTarget: privateProfile?.dailyMinutesTarget || 45,
          });
          showToast(`Logged ${payload.title} (${payload.durationMinutes} min).`);
        }}
      />

      <CreateGoalModal
        open={goalModalOpen}
        onClose={() => setGoalModalOpen(false)}
        onSubmit={async (payload) => {
          if (!uid) return;
          await createFitnessGoal(uid, payload);
          showToast(`Created goal: ${payload.title}.`);
        }}
      />

      {/* Transient Confirmation Toast */}
      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-20 lg:bottom-6 right-4 lg:right-6 z-50 px-4 py-3 rounded-xl bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs font-semibold shadow-lg"
        >
          {toastMessage}
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <StridePulseShell />
    </ErrorBoundary>
  );
}
