import type { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  increment,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import { dispatchLocalPushNotification } from './notifications';
import {
  GENERATED_ASSETS,
  getDateKey,
  SCHEMA_LIMITS,
  type AnalyticsEventName,
  type FeatureArea,
  type FitnessGoal,
  type GoalCadence,
  type GoalCategory,
  type GoalUnit,
  type MilestoneType,
  type PublicAthleteProfile,
  type PushPermissionState,
  type SocialCategory,
  type UserPrivateProfile,
  type WorkoutCategory,
} from '../types/fitness';

function sanitizeString(value: string, maxLen: number): string {
  return value.trim().slice(0, maxLen);
}

function buildHandle(name: string, uid: string): string {
  const base = name
    .toLowerCase()
    .replace(/[^a-z0-9_.-]/g, '')
    .slice(0, 18);
  const suffix = uid.slice(0, 5).toLowerCase();
  const handle = (base.length >= 2 ? `${base}_${suffix}` : `athlete_${suffix}`).slice(
    0,
    SCHEMA_LIMITS.HANDLE_MAX
  );
  return SCHEMA_LIMITS.HANDLE_REGEX.test(handle) ? handle : `athlete_${suffix}`;
}

export async function ensureUserProfiles(user: User): Promise<{
  privateProfile: UserPrivateProfile;
  publicProfile: PublicAthleteProfile;
}> {
  const uid = user.uid;
  const userPath = `users/${uid}`;
  const publicPath = `public_profiles/${uid}`;

  try {
    const [privSnap, pubSnap] = await Promise.all([
      getDoc(doc(db, 'users', uid)),
      getDoc(doc(db, 'public_profiles', uid)),
    ]);

    const displayName = sanitizeString(
      user.displayName || (user.email ? user.email.split('@')[0] : 'Athlete'),
      SCHEMA_LIMITS.DISPLAY_NAME_MAX
    );
    const email = sanitizeString(user.email || '', SCHEMA_LIMITS.EMAIL_MAX);
    const phoneNumber = sanitizeString(user.phoneNumber || '', SCHEMA_LIMITS.PHONE_MAX);
    const phoneVerified = Boolean(user.phoneNumber && user.phoneNumber.length > 0);
    const avatarUrl = sanitizeString(
      user.photoURL || GENERATED_ASSETS.avatarOne,
      SCHEMA_LIMITS.AVATAR_URL_MAX
    );

    let privateProfile: UserPrivateProfile;
    let publicProfile: PublicAthleteProfile;

    if (!privSnap.exists()) {
      const payload = {
        uid,
        displayName,
        email,
        phoneNumber,
        phoneVerified,
        dailyCalorieTarget: 600,
        dailyMinutesTarget: 45,
        reminderEnabled: true,
        reminderTime: '07:30',
        pushPermission: 'default' as PushPermissionState,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      await setDoc(doc(db, 'users', uid), payload);
      privateProfile = {
        ...payload,
        createdAt: null,
        updatedAt: null,
      };
    } else {
      privateProfile = privSnap.data() as UserPrivateProfile;
    }

    if (!pubSnap.exists()) {
      const payload = {
        uid,
        displayName,
        handle: buildHandle(displayName, uid),
        avatarUrl,
        primaryFocus: 'Running' as WorkoutCategory,
        weeklyMinutes: 0,
        weeklyCalories: 0,
        streakDays: 1,
        totalWorkouts: 0,
        isPublic: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      await setDoc(doc(db, 'public_profiles', uid), payload);
      publicProfile = {
        ...payload,
        createdAt: null,
        updatedAt: null,
      };
    } else {
      publicProfile = pubSnap.data() as PublicAthleteProfile;
    }

    return { privateProfile, publicProfile };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `${userPath} / ${publicPath}`);
  }
}

export async function updateUserPreferences(
  uid: string,
  updates: {
    displayName: string;
    dailyCalorieTarget: number;
    dailyMinutesTarget: number;
    reminderEnabled: boolean;
    reminderTime: string;
    pushPermission: PushPermissionState;
  }
): Promise<void> {
  const path = `users/${uid}`;
  const cleanTime = SCHEMA_LIMITS.TIME_REGEX.test(updates.reminderTime)
    ? updates.reminderTime
    : '07:30';
  try {
    await updateDoc(doc(db, 'users', uid), {
      displayName: sanitizeString(updates.displayName || 'Athlete', SCHEMA_LIMITS.DISPLAY_NAME_MAX),
      dailyCalorieTarget: Math.min(10000, Math.max(100, Math.round(updates.dailyCalorieTarget))),
      dailyMinutesTarget: Math.min(600, Math.max(5, Math.round(updates.dailyMinutesTarget))),
      reminderEnabled: Boolean(updates.reminderEnabled),
      reminderTime: cleanTime,
      pushPermission: updates.pushPermission,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function saveVerifiedPhoneToProfile(
  uid: string,
  phoneNumber: string,
  verified: boolean
): Promise<void> {
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      phoneNumber: sanitizeString(phoneNumber, SCHEMA_LIMITS.PHONE_MAX),
      phoneVerified: verified,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function createFitnessGoal(
  uid: string,
  input: {
    title: string;
    category: GoalCategory;
    unit: GoalUnit;
    targetValue: number;
    cadence: GoalCadence;
  }
): Promise<string> {
  const goalRef = doc(collection(db, 'goals'));
  const path = `goals/${goalRef.id}`;
  try {
    await setDoc(goalRef, {
      ownerId: uid,
      title: sanitizeString(input.title, SCHEMA_LIMITS.TITLE_MAX),
      category: input.category,
      unit: input.unit,
      targetValue: Math.min(1000000, Math.max(1, Number(input.targetValue))),
      currentValue: 0,
      cadence: input.cadence,
      status: 'active',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    void trackAnalyticsEvent(uid, 'create_goal', 'goals', `${input.category} (${input.cadence})`);
    return goalRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function incrementGoalProgress(
  uid: string,
  goal: FitnessGoal,
  delta: number
): Promise<boolean> {
  if (goal.status !== 'active') return false;
  const path = `goals/${goal.id}`;
  const nextValue = Math.min(1000000, Math.max(0, Number((goal.currentValue + delta).toFixed(2))));
  const reachedTarget = nextValue >= goal.targetValue;
  const nextStatus = reachedTarget ? 'completed' : 'active';

  try {
    await updateDoc(doc(db, 'goals', goal.id), {
      currentValue: nextValue,
      status: nextStatus,
      updatedAt: serverTimestamp(),
    });

    if (reachedTarget) {
      await createMilestoneAlert(uid, {
        title: `Goal Completed: ${goal.title}`,
        message: `You hit ${nextValue} ${goal.unit} and completed your ${goal.cadence} ${goal.category.toLowerCase()} target.`,
        milestoneType: 'daily_goal',
      });
      void trackAnalyticsEvent(uid, 'complete_goal', 'goals', goal.title);
    }

    return reachedTarget;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function archiveFitnessGoal(goalId: string): Promise<void> {
  const path = `goals/${goalId}`;
  try {
    await updateDoc(doc(db, 'goals', goalId), {
      status: 'archived',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteFitnessGoal(goalId: string): Promise<void> {
  const path = `goals/${goalId}`;
  try {
    await deleteDoc(doc(db, 'goals', goalId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function logWorkoutSession(
  uid: string,
  input: {
    title: string;
    category: WorkoutCategory;
    durationMinutes: number;
    caloriesBurned: number;
    distanceKm: number;
    avgHeartRate: number;
    rpe: number;
    notes: string;
    goal?: FitnessGoal | null;
    dateKey?: string;
    dailyMinutesBefore: number;
    dailyMinutesTarget: number;
  }
): Promise<string> {
  const workoutRef = doc(collection(db, 'workouts'));
  const path = `workouts/${workoutRef.id}`;
  const duration = Math.min(600, Math.max(1, Math.round(input.durationMinutes)));
  const calories = Math.min(10000, Math.max(1, Math.round(input.caloriesBurned)));
  const distance = Math.min(500, Math.max(0, Number(input.distanceKm.toFixed(2))));
  const heartRate = Math.min(230, Math.max(40, Math.round(input.avgHeartRate)));
  const rpe = Math.min(10, Math.max(1, Math.round(input.rpe)));
  const dateKey =
    input.dateKey && SCHEMA_LIMITS.DATE_KEY_REGEX.test(input.dateKey)
      ? input.dateKey
      : getDateKey();

  const linkedGoal = input.goal && input.goal.status === 'active' ? input.goal : null;

  try {
    const batch = writeBatch(db);

    batch.set(workoutRef, {
      ownerId: uid,
      title: sanitizeString(input.title, SCHEMA_LIMITS.TITLE_MAX),
      category: input.category,
      durationMinutes: duration,
      caloriesBurned: calories,
      distanceKm: distance,
      avgHeartRate: heartRate,
      rpe,
      notes: sanitizeString(input.notes, SCHEMA_LIMITS.NOTES_MAX),
      goalId: linkedGoal ? linkedGoal.id : '',
      dateKey,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    // Update public profile leaderboard aggregates
    batch.update(doc(db, 'public_profiles', uid), {
      weeklyMinutes: increment(duration),
      weeklyCalories: increment(calories),
      totalWorkouts: increment(1),
      updatedAt: serverTimestamp(),
    });

    let completedGoalNow = false;
    if (linkedGoal) {
      let contribution = duration;
      if (linkedGoal.unit === 'km') contribution = distance > 0 ? distance : Number((duration * 0.14).toFixed(1));
      else if (linkedGoal.unit === 'kcal') contribution = calories;
      else if (linkedGoal.unit === 'sessions') contribution = 1;
      else if (linkedGoal.unit === 'steps') contribution = duration * 110;

      const nextVal = Math.min(
        1000000,
        Number((linkedGoal.currentValue + contribution).toFixed(2))
      );
      completedGoalNow = nextVal >= linkedGoal.targetValue;

      batch.update(doc(db, 'goals', linkedGoal.id), {
        currentValue: nextVal,
        status: completedGoalNow ? 'completed' : 'active',
        updatedAt: serverTimestamp(),
      });
    }

    await batch.commit();

    // Check daily active-minutes milestone
    const crossedDailyTarget =
      input.dailyMinutesBefore < input.dailyMinutesTarget &&
      input.dailyMinutesBefore + duration >= input.dailyMinutesTarget;

    if (completedGoalNow && linkedGoal) {
      await createMilestoneAlert(uid, {
        title: `Goal Completed: ${linkedGoal.title}`,
        message: `Your ${input.title} session pushed "${linkedGoal.title}" across the finish line.`,
        milestoneType: 'daily_goal',
      });
      void trackAnalyticsEvent(uid, 'complete_goal', 'goals', linkedGoal.title);
    } else if (crossedDailyTarget) {
      await createMilestoneAlert(uid, {
        title: 'Daily Active Target Reached',
        message: `You hit ${input.dailyMinutesBefore + duration} active minutes today (target: ${input.dailyMinutesTarget} min).`,
        milestoneType: 'daily_goal',
      });
    }

    void trackAnalyticsEvent(uid, 'log_workout', 'workouts', `${input.category} · ${duration}m`, duration * 1000);
    return workoutRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteWorkoutSession(workoutId: string): Promise<void> {
  const path = `workouts/${workoutId}`;
  try {
    await deleteDoc(doc(db, 'workouts', workoutId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function createSocialPost(
  uid: string,
  profile: PublicAthleteProfile,
  input: {
    caption: string;
    workoutSummary: string;
    category: SocialCategory;
    metricHighlight: string;
  }
): Promise<string> {
  const postRef = doc(collection(db, 'social_posts'));
  const path = `social_posts/${postRef.id}`;
  try {
    await setDoc(postRef, {
      authorId: uid,
      authorName: sanitizeString(profile.displayName, SCHEMA_LIMITS.DISPLAY_NAME_MAX),
      authorHandle: sanitizeString(profile.handle, SCHEMA_LIMITS.HANDLE_MAX),
      authorAvatar: sanitizeString(profile.avatarUrl, SCHEMA_LIMITS.AVATAR_URL_MAX),
      caption: sanitizeString(input.caption, SCHEMA_LIMITS.CAPTION_MAX),
      workoutSummary: sanitizeString(input.workoutSummary, SCHEMA_LIMITS.SUMMARY_MAX),
      category: input.category,
      metricHighlight: sanitizeString(input.metricHighlight, SCHEMA_LIMITS.METRIC_HIGHLIGHT_MAX),
      kudosCount: 0,
      visibility: 'public',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    void trackAnalyticsEvent(uid, 'share_post', 'social', input.category);
    return postRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteSocialPost(postId: string): Promise<void> {
  const path = `social_posts/${postId}`;
  try {
    await deleteDoc(doc(db, 'social_posts', postId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function togglePostKudo(
  uid: string,
  postId: string,
  currentlyLiked: boolean
): Promise<void> {
  const path = `social_posts/${postId}/kudos/${uid}`;
  try {
    const batch = writeBatch(db);
    const postRef = doc(db, 'social_posts', postId);
    const kudoRef = doc(db, 'social_posts', postId, 'kudos', uid);
    const userLikedRef = doc(db, 'users', uid, 'liked_posts', postId);

    if (currentlyLiked) {
      batch.delete(kudoRef);
      batch.delete(userLikedRef);
      batch.update(postRef, {
        kudosCount: increment(-1),
        updatedAt: serverTimestamp(),
      });
    } else {
      batch.set(kudoRef, {
        userId: uid,
        postId,
        createdAt: serverTimestamp(),
      });
      batch.set(userLikedRef, {
        userId: uid,
        postId,
        createdAt: serverTimestamp(),
      });
      batch.update(postRef, {
        kudosCount: increment(1),
        updatedAt: serverTimestamp(),
      });
    }

    await batch.commit();
    if (!currentlyLiked) {
      void trackAnalyticsEvent(uid, 'give_kudos', 'social', postId.slice(0, 16));
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function createMilestoneAlert(
  uid: string,
  input: {
    title: string;
    message: string;
    milestoneType: MilestoneType;
  }
): Promise<string> {
  const ref = doc(collection(db, 'milestones'));
  const path = `milestones/${ref.id}`;
  const cleanTitle = sanitizeString(input.title, SCHEMA_LIMITS.TITLE_MAX);
  const cleanMsg = sanitizeString(input.message, SCHEMA_LIMITS.MESSAGE_MAX);
  try {
    await setDoc(ref, {
      ownerId: uid,
      title: cleanTitle,
      message: cleanMsg,
      milestoneType: input.milestoneType,
      isRead: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    dispatchLocalPushNotification(`StridePulse: ${cleanTitle}`, cleanMsg);
    return ref.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function markMilestoneRead(milestoneId: string): Promise<void> {
  const path = `milestones/${milestoneId}`;
  try {
    await updateDoc(doc(db, 'milestones', milestoneId), {
      isRead: true,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function trackAnalyticsEvent(
  uid: string,
  eventName: AnalyticsEventName,
  featureArea: FeatureArea,
  label: string,
  durationMs: number = 0
): Promise<void> {
  const ref = doc(collection(db, 'analytics_events'));
  const path = `analytics_events/${ref.id}`;
  try {
    await setDoc(ref, {
      ownerId: uid,
      eventName,
      featureArea,
      label: sanitizeString(label, SCHEMA_LIMITS.LABEL_MAX),
      durationMs: Math.min(3600000, Math.max(0, Math.round(durationMs))),
      dateKey: getDateKey(),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    // Non-blocking telemetry log — still surface structured context to console
    console.warn('Telemetry write skipped:', path, error);
  }
}

/**
 * Explicit user-initiated starter sample generator (strictly <= 8 docs, never auto-run on mount).
 */
export async function loadSampleTrainingWeek(
  uid: string,
  profile: PublicAthleteProfile
): Promise<void> {
  const today = new Date();
  const dayKey = (offset: number) => {
    const d = new Date(today);
    d.setDate(today.getDate() - offset);
    return getDateKey(d);
  };

  try {
    const batch = writeBatch(db);

    const g1 = doc(collection(db, 'goals'));
    const g2 = doc(collection(db, 'goals'));
    batch.set(g1, {
      ownerId: uid,
      title: 'Weekly Tempo Running Volume',
      category: 'Running',
      unit: 'km',
      targetValue: 25,
      currentValue: 16.5,
      cadence: 'weekly',
      status: 'active',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.set(g2, {
      ownerId: uid,
      title: 'Upper & Core Strength Blocks',
      category: 'Strength',
      unit: 'sessions',
      targetValue: 4,
      currentValue: 2,
      cadence: 'weekly',
      status: 'active',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    const sampleWorkouts: Array<{
      title: string;
      category: WorkoutCategory;
      durationMinutes: number;
      caloriesBurned: number;
      distanceKm: number;
      avgHeartRate: number;
      rpe: number;
      notes: string;
      offset: number;
    }> = [
      {
        title: 'Threshold Track Intervals',
        category: 'Running',
        durationMinutes: 46,
        caloriesBurned: 540,
        distanceKm: 8.5,
        avgHeartRate: 164,
        rpe: 8,
        notes: '4 x 1.6km at 4:25/km pace with 90s jog recovery.',
        offset: 0,
      },
      {
        title: 'Compound Pull & Core Session',
        category: 'Strength',
        durationMinutes: 52,
        caloriesBurned: 380,
        distanceKm: 0,
        avgHeartRate: 132,
        rpe: 7,
        notes: 'Weighted pull-ups, Romanian deadlifts, hanging leg raises.',
        offset: 1,
      },
      {
        title: 'Zone 2 Endurance Ride',
        category: 'Cycling',
        durationMinutes: 65,
        caloriesBurned: 610,
        distanceKm: 28.4,
        avgHeartRate: 141,
        rpe: 6,
        notes: 'Steady aerobic cadence 88 rpm along river loop.',
        offset: 2,
      },
      {
        title: 'Dawn Recovery Jog',
        category: 'Running',
        durationMinutes: 38,
        caloriesBurned: 410,
        distanceKm: 8.0,
        avgHeartRate: 146,
        rpe: 5,
        notes: 'Easy conversational pace focusing on stride cadence.',
        offset: 4,
      },
    ];

    let addMinutes = 0;
    let addCalories = 0;
    for (const w of sampleWorkouts) {
      addMinutes += w.durationMinutes;
      addCalories += w.caloriesBurned;
      const wRef = doc(collection(db, 'workouts'));
      batch.set(wRef, {
        ownerId: uid,
        title: w.title,
        category: w.category,
        durationMinutes: w.durationMinutes,
        caloriesBurned: w.caloriesBurned,
        distanceKm: w.distanceKm,
        avgHeartRate: w.avgHeartRate,
        rpe: w.rpe,
        notes: w.notes,
        goalId: '',
        dateKey: dayKey(w.offset),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    batch.update(doc(db, 'public_profiles', uid), {
      weeklyMinutes: increment(addMinutes),
      weeklyCalories: increment(addCalories),
      streakDays: Math.max(profile.streakDays, 5),
      totalWorkouts: increment(sampleWorkouts.length),
      updatedAt: serverTimestamp(),
    });

    const postRef = doc(collection(db, 'social_posts'));
    batch.set(postRef, {
      authorId: uid,
      authorName: sanitizeString(profile.displayName, SCHEMA_LIMITS.DISPLAY_NAME_MAX),
      authorHandle: sanitizeString(profile.handle, SCHEMA_LIMITS.HANDLE_MAX),
      authorAvatar: sanitizeString(profile.avatarUrl, SCHEMA_LIMITS.AVATAR_URL_MAX),
      caption: 'Dialed in 4x1.6km threshold intervals at sunrise. Legs felt responsive on the final split.',
      workoutSummary: 'Threshold Track Intervals · 46 min · 8.5 km',
      category: 'Running',
      metricHighlight: '540 kcal · 164 bpm',
      kudosCount: 0,
      visibility: 'public',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    const mRef = doc(collection(db, 'milestones'));
    batch.set(mRef, {
      ownerId: uid,
      title: '5-Day Consistency Streak Unlocked',
      message: 'You logged 201 active minutes across 4 sessions this week.',
      milestoneType: 'streak',
      isRead: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    await batch.commit();
    void trackAnalyticsEvent(uid, 'log_workout', 'overview', 'Loaded sample training week', 1500);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'batch/sample_training_week');
  }
}
