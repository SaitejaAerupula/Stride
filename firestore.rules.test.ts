/**
 * Security Rules Verification Suite (Phase 0)
 * Documents the 12 adversarial "Dirty Dozen" test cases against firestore.rules.
 * Designed for execution with @firebase/rules-unit-testing against the Firebase Emulator.
 */

export interface AdversarialTestCase {
  id: number;
  name: string;
  actor: { uid: string; email?: string; email_verified?: boolean };
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  path: string;
  payload?: Record<string, unknown>;
  expected: 'PERMISSION_DENIED';
}

export const DIRTY_DOZEN_CASES: AdversarialTestCase[] = [
  {
    id: 1,
    name: 'PII Cross-User Read on /users/{userId}',
    actor: { uid: 'userB', email: 'b@example.com', email_verified: true },
    operation: 'get',
    path: '/users/userA',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 2,
    name: 'Shadow Field Injection (role/isAdmin) on /users/{userId}',
    actor: { uid: 'userA', email: 'a@example.com', email_verified: true },
    operation: 'create',
    path: '/users/userA',
    payload: { uid: 'userA', displayName: 'Alex', isAdmin: true, role: 'admin' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 3,
    name: 'Email Spoofing with email_verified: false',
    actor: { uid: 'spoof', email: 'aerupulasaiteja@gmail.com', email_verified: false },
    operation: 'create',
    path: '/goals/goal1',
    payload: { ownerId: 'spoof', title: 'Spoofed Goal' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 4,
    name: 'Owner Spoofing on /goals/{goalId}',
    actor: { uid: 'userA', email: 'a@example.com', email_verified: true },
    operation: 'create',
    path: '/goals/goal2',
    payload: { ownerId: 'userB', title: 'Run 10k', category: 'Running', unit: 'km', targetValue: 10, currentValue: 0, cadence: 'weekly', status: 'active' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 5,
    name: 'Terminal State Tampering on completed FitnessGoal',
    actor: { uid: 'userA', email: 'a@example.com', email_verified: true },
    operation: 'update',
    path: '/goals/completedGoal1',
    payload: { status: 'active', currentValue: 0 },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 6,
    name: 'Value Poisoning on Goal Update (negative / wrong type)',
    actor: { uid: 'userA', email: 'a@example.com', email_verified: true },
    operation: 'update',
    path: '/goals/activeGoal1',
    payload: { currentValue: 'invalid_string' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 7,
    name: 'Fake Backdated Timestamp on WorkoutSession',
    actor: { uid: 'userA', email: 'a@example.com', email_verified: true },
    operation: 'create',
    path: '/workouts/w1',
    payload: { ownerId: 'userA', title: 'Morning Run', createdAt: '2020-01-01T00:00:00Z' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 8,
    name: 'Path ID Poisoning (>128 chars or invalid chars)',
    actor: { uid: 'userA', email: 'a@example.com', email_verified: true },
    operation: 'create',
    path: '/workouts/' + 'a$'.repeat(100),
    payload: { ownerId: 'userA', title: 'Run' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 9,
    name: 'Kudos Counter Inflation without Atomic Subdocument',
    actor: { uid: 'userB', email: 'b@example.com', email_verified: true },
    operation: 'update',
    path: '/social_posts/post1',
    payload: { kudosCount: 500 },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 10,
    name: 'Orphan Kudo Creation on Nonexistent Post',
    actor: { uid: 'userB', email: 'b@example.com', email_verified: true },
    operation: 'create',
    path: '/social_posts/doesNotExist/kudos/userB',
    payload: { userId: 'userB', postId: 'doesNotExist' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 11,
    name: 'Analytics Event Mutation (Append-Only Violation)',
    actor: { uid: 'userA', email: 'a@example.com', email_verified: true },
    operation: 'update',
    path: '/analytics_events/evt1',
    payload: { eventName: 'log_workout', label: 'tampered' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 12,
    name: 'Unscoped Collection List Scraping on /goals',
    actor: { uid: 'userB', email: 'b@example.com', email_verified: true },
    operation: 'list',
    path: '/goals',
    expected: 'PERMISSION_DENIED',
  },
];
