import type { Timestamp } from 'firebase/firestore';

export type WorkoutCategory = 'Running' | 'Strength' | 'Cycling' | 'HIIT' | 'Mobility';
export type GoalCategory = WorkoutCategory | 'Steps';
export type GoalUnit = 'km' | 'min' | 'kcal' | 'sessions' | 'steps';
export type GoalCadence = 'daily' | 'weekly' | 'monthly';
export type GoalStatus = 'active' | 'completed' | 'archived';
export type SocialCategory = WorkoutCategory | 'Milestone';
export type MilestoneType = 'daily_goal' | 'streak' | 'personal_record' | 'reminder' | 'social';
export type PushPermissionState = 'default' | 'granted' | 'denied';

export type AnalyticsEventName =
  | 'view_tab'
  | 'log_workout'
  | 'create_goal'
  | 'complete_goal'
  | 'share_post'
  | 'give_kudos'
  | 'enable_notifications'
  | 'verify_phone'
  | 'export_report';

export type FeatureArea =
  | 'overview'
  | 'goals'
  | 'workouts'
  | 'social'
  | 'milestones'
  | 'analytics'
  | 'auth';

export type AppTab = 'overview' | 'goals' | 'social' | 'milestones' | 'analytics';

/**
 * Verbatim validation limits synchronized with firebase-blueprint.json & firestore.rules
 */
export const SCHEMA_LIMITS = {
  DISPLAY_NAME_MAX: 60,
  EMAIL_MAX: 160,
  PHONE_MAX: 24,
  HANDLE_MIN: 2,
  HANDLE_MAX: 32,
  AVATAR_URL_MAX: 512,
  TITLE_MAX: 80,
  NOTES_MAX: 280,
  CAPTION_MAX: 300,
  SUMMARY_MAX: 120,
  METRIC_HIGHLIGHT_MAX: 40,
  MESSAGE_MAX: 240,
  LABEL_MAX: 80,
  HANDLE_REGEX: /^[a-zA-Z0-9_.-]+$/,
  TIME_REGEX: /^([01][0-9]|2[0-3]):[0-5][0-9]$/,
  DATE_KEY_REGEX: /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/,
  E164_PHONE_REGEX: /^\+[1-9]\d{6,14}$/,
} as const;

export interface UserPrivateProfile {
  uid: string;
  displayName: string;
  email: string;
  phoneNumber: string;
  phoneVerified: boolean;
  dailyCalorieTarget: number;
  dailyMinutesTarget: number;
  reminderEnabled: boolean;
  reminderTime: string;
  pushPermission: PushPermissionState;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface PublicAthleteProfile {
  uid: string;
  displayName: string;
  handle: string;
  avatarUrl: string;
  primaryFocus: WorkoutCategory;
  weeklyMinutes: number;
  weeklyCalories: number;
  streakDays: number;
  totalWorkouts: number;
  isPublic: boolean;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface FitnessGoal {
  id: string;
  ownerId: string;
  title: string;
  category: GoalCategory;
  unit: GoalUnit;
  targetValue: number;
  currentValue: number;
  cadence: GoalCadence;
  status: GoalStatus;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface WorkoutSession {
  id: string;
  ownerId: string;
  title: string;
  category: WorkoutCategory;
  durationMinutes: number;
  caloriesBurned: number;
  distanceKm: number;
  avgHeartRate: number;
  rpe: number;
  notes: string;
  goalId: string;
  dateKey: string;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface SocialPost {
  id: string;
  authorId: string;
  authorName: string;
  authorHandle: string;
  authorAvatar: string;
  caption: string;
  workoutSummary: string;
  category: SocialCategory;
  metricHighlight: string;
  kudosCount: number;
  visibility: 'public';
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface MilestoneAlert {
  id: string;
  ownerId: string;
  title: string;
  message: string;
  milestoneType: MilestoneType;
  isRead: boolean;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface AnalyticsEventRecord {
  id: string;
  ownerId: string;
  eventName: AnalyticsEventName;
  featureArea: FeatureArea;
  label: string;
  durationMs: number;
  dateKey: string;
  createdAt: Timestamp | null;
}

export const GENERATED_ASSETS = {
  heroTrack: '/src/assets/images/fitness_hero_track_1796634942092.jpg',
  avatarOne: '/src/assets/images/avatar_athlete_one_1796634939895.jpg',
  avatarTwo: '/src/assets/images/avatar_athlete_two_1796634940885.jpg',
  avatarThree: '/src/assets/images/avatar_athlete_three_1796634942154.jpg',
} as const;

export function getDateKey(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getPastDateKeys(days: number): string[] {
  const keys: string[] = [];
  const now = new Date();
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(now);
    d.setDate(now.getDate() - i);
    keys.push(getDateKey(d));
  }
  return keys;
}

export function formatShortDay(dateKey: string): { weekday: string; dayNum: string } {
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  const weekday = dt.toLocaleDateString('en-US', { weekday: 'short' }).slice(0, 1);
  return { weekday, dayNum: String(d) };
}
