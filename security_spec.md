# Security Specification — Milestone 4 (PDF Editor Accounts, Admin, History & Quota)

## 1. Data Invariants
1. Only the exact email `nikhilmishra7391@gmail.com` with `email_verified == true` is recognized as permanent Owner/Admin. No mutable database field (`role`, `isAdmin`, `planId`) can ever grant Admin privileges.
2. Normal users can only read and update their own `displayName` inside `/users/{userId}`. They can never read another user's profile, subscription, or document versions.
3. Normal users can never write, reset, extend, or delete `/subscriptions/{userId}`.
4. `/adminActivity/{logId}` is strictly inaccessible (`read`, `list`, `create`, `update`, `delete` denied) to all normal users and unverified email accounts.
5. No PDF binary contents or document body text are stored in `/adminActivity/{logId}` or `/users/{userId}/documentVersions/{versionKey}`.
6. Once a `/users/{userId}/documentVersions/{versionKey}` record reaches `status == 'downloaded'`, normal users cannot revert it to `'saved'` or delete it to bypass quota tracking.
7. Every write enforces strict allowlisted keys (`hasAll` + `hasOnly`), string length bounds, ID regex guards (`^[a-zA-Z0-9_\-]+$`), and server timestamp equality (`request.time`).

## 2. Adversarial Test Payloads ("Dirty Dozen")
1. Normal user creates `/users/u1` with extra field `isAdmin: true` -> DENIED (`hasOnly` check).
2. Normal user updates `/users/u1` with `role: 'admin'` -> DENIED (`affectedKeys().hasOnly(['displayName', 'updatedAt'])`).
3. Unverified account claiming `email: 'nikhilmishra7391@gmail.com', email_verified: false` reads `/adminActivity/log1` -> DENIED (`email_verified == true` check).
4. Normal user lists `/adminActivity` -> DENIED (`isOwnerAdmin()` required).
5. Normal user creates `/adminActivity/log1` -> DENIED.
6. Normal user writes `/subscriptions/u1` with `downloadsLimit: 99999` -> DENIED.
7. Normal user updates `/subscriptions/u1` with `downloadsUsed: 0` -> DENIED.
8. Normal user reads `/users/u2` -> DENIED (`isOwner(userId)`).
9. Normal user reads `/subscriptions/u2` -> DENIED.
10. Normal user lists `/users/u2/documentVersions` -> DENIED.
11. Normal user reverts `documentVersions/v1` from `status: 'downloaded'` to `status: 'saved'` -> DENIED.
12. Normal user creates `/users/u1` with 2KB `displayName` or junk document ID -> DENIED (`isValidId` + `size() <= 120`).
