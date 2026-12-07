# StridePulse Firestore Security Specification (Phase 0)

## 1. Data Invariants
1. **Strict PII Isolation**: `/users/{userId}` stores email and phone number and is strictly restricted to `userId == request.auth.uid`. Blanket `list` access is denied. Public social stats live exclusively in `/public_profiles/{userId}` with zero PII fields.
2. **Verified Identity Enforcement**: All writes require `isVerifiedUser()` (verified email or verified phone token). Admin overrides strictly require `email_verified == true`.
3. **Owner Scoped Queries**: All private collections (`goals`, `workouts`, `milestones`, `analytics_events`) enforce `resource.data.ownerId == request.auth.uid` directly in `allow list` and `allow get`.
4. **Terminal State Locking**: Once a `FitnessGoal` reaches `status == 'completed'` or `status == 'archived'`, subsequent mutations are denied to preserve historical achievement integrity.
5. **Atomic Kudos Sync**: Creating or deleting `/social_posts/{postId}/kudos/{uid}` must occur in the exact same atomic batch as incrementing or decrementing `/social_posts/{postId}.kudosCount` by 1 (`existsAfter` / `getAfter` invariants).
6. **Temporal Integrity**: `createdAt` and `updatedAt` must strictly equal `request.time` and `createdAt` is immutable on updates.
7. **Append-Only Telemetry**: `analytics_events` cannot be updated or mutated after creation to preserve unbiased product insights.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **PII Cross-User Read**: User B attempts `get(/users/userA)` -> MUST DENY.
2. **Shadow Field Injection on User Create**: User A injects `{ isAdmin: true, role: "superadmin" }` into `/users/userA` -> MUST DENY via `hasOnly`.
3. **Unverified Email Spoofing**: Attacker with `email: "aerupulasaiteja@gmail.com"`, `email_verified: false` attempts write -> MUST DENY.
4. **Owner Spoofing on Goal Create**: User A creates `/goals/g1` with `ownerId: "userB"` -> MUST DENY.
5. **Terminal State Tampering**: User A updates a `completed` goal back to `active` -> MUST DENY.
6. **Value Poisoning on Goal Update**: User A updates `currentValue` to `"hacked_string"` or `-50` -> MUST DENY via `isValidFitnessGoal`.
7. **Fake Timestamp Backdating**: User A creates workout with client timestamp `2020-01-01` instead of `request.time` -> MUST DENY.
8. **Path ID Poisoning**: User A writes to `/workouts/` + 200-character invalid ID with `$` symbols -> MUST DENY via `isValidId`.
9. **Kudos Inflation Bypass**: User B updates `/social_posts/p1` with `kudosCount: 999` without creating a kudo subdoc -> MUST DENY via `existsAfter` and `+1` check.
10. **Orphan Kudo Write**: User B creates `/social_posts/nonexistent/kudos/userB` without updating parent -> MUST DENY via `exists` and `getAfter`.
11. **Analytics Tampering**: User A attempts to `update` an existing `/analytics_events/e1` record -> MUST DENY.
12. **Unscoped List Scraping**: User B queries `/goals` without `where('ownerId', '==', 'userB')` -> MUST DENY via `resource.data.ownerId == request.auth.uid`.
