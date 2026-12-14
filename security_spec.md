# Security Specification & Payload-First TDD

## 1. Data Invariants
1. Every document under `/users/{userId}` and its subcollections (`/config/settings`, `/posts/{postId}`, `/extras/{extraId}`, `/shiftOverrides/{dateKey}`) belongs strictly to `request.auth.uid == userId` with verified email (`request.auth.token.email_verified == true`).
2. `ownerId` (or `uid` on `/users/{userId}`) and `createdAt` are immutable after creation; `createdAt` and `updatedAt` must equal `request.time`.
3. Every `ExtraShift` created in `/users/{userId}/extras/{extraId}` must reference an existing `ExtraPost` in `/users/{userId}/posts/{postId}`.
4. `ExtraShift` status `cancelado` is terminal and blocks any subsequent updates.
5. `ShiftOverride` document ID `dateKey` must match `YYYY-MM-DD` and equal `data.date`.
6. All string fields enforce explicit `.size()` bounds; all IDs match `^[a-zA-Z0-9_-]+$`; no shadow fields (`hasOnly`) are allowed.

## 2. The "Dirty Dozen" Payloads (Expected: PERMISSION_DENIED)
1. Unauthenticated read/write to `/users/uid1/extras/e1`.
2. Unverified email (`email_verified: false`) attempting create on `/users/uid1/posts/p1`.
3. Cross-user read/list: `uid2` querying `/users/uid1/extras`.
4. Identity spoofing on create: `uid1` creating `/users/uid1/extras/e1` with `ownerId: "uid2"`.
5. Shadow field injection: `uid1` creating `/users/uid1/posts/p1` with extra key `isAdmin: true`.
6. Oversized document ID (`1500` chars) on `/users/uid1/extras/{longId}`.
7. Orphaned extra: creating `/users/uid1/extras/e1` referencing non-existent `postId: "missing_post"`.
8. Client timestamp tampering: creating `/users/uid1/extras/e1` with `createdAt` != `request.time`.
9. Immutable field mutation: updating `ownerId` or `createdAt` on `/users/uid1/extras/e1`.
10. Terminal state bypass: updating an `ExtraShift` whose existing `status == "cancelado"`.
11. Type/range poisoning: updating `intendedHours` to `-5` or `99` (> 48) or `notes` > 240 chars.
12. `ShiftOverride` ID mismatch: creating `/users/uid1/shiftOverrides/2026-12-21` with `date: "2026-12-22"`.
