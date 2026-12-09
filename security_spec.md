# Firestore Security Specification (Phase 0 TDD)

## 1. Data Invariants
1. **Default Deny**: Any unmatched Firestore path or missing auth context MUST return `PERMISSION_DENIED`.
2. **PII Isolation**: User email addresses exist exclusively under `/users/{userId}/private/info`, accessible only to `request.auth.uid == userId` or verified `isAdmin()`.
3. **Strict Ownership & Verified Identity**: Creating a Khatma room, Kids Circle, or user profile requires a verified email (`email_verified == true`) and enforces `incoming().ownerId == request.auth.uid`.
4. **Master Gate on Subcollections**: Access to `/khatmaRooms/{roomId}/parts/{partId}`, `/kidsCircles/{circleId}/kids/{kidId}`, and `/kidsCircles/{circleId}/submissions/{submissionId}` always resolves the parent document via `get()` so revoking or archiving the parent immediately locks subcollections.
5. **Action-Based Updates & Terminal Locking**: Updates use explicit `affectedKeys().hasOnly(...)` allowlists combined with full entity validation, immutable `ownerId`/`createdAt`, server-verified `request.time`, and locked terminal states (`archived` / `approved` or `retry` review decisions unless `isAdmin()`).
6. **No Blanket Lists**: Every `allow list` validates `resource.data` against ownership, explicit public flag (`isPublic == true`), or `isAdmin()`.

## 2. Adversarial "Dirty Dozen" Payloads
1. **Unauthenticated Write**: Creating `/kidsCircles/482910` without `request.auth` -> `PERMISSION_DENIED`.
2. **Unverified Email Spoof**: Admin email `super.mezher@gmail.com` with `email_verified: false` writing another user's document -> `PERMISSION_DENIED`.
3. **Ghost / Shadow Field Injection**: Updating `/kidsCircles/482910` with an undeclared field `{ isVerifiedAdmin: true }` -> `PERMISSION_DENIED` (`hasOnly` rejection).
4. **Identity Spoofing on Create**: Creating `/khatmaRooms/room-1` with `ownerId: "victim-uid"` while authenticated as `"attacker-uid"` -> `PERMISSION_DENIED`.
5. **Owner Mutation on Update**: Updating `/khatmaRooms/room-1` attempting to reassign `ownerId` -> `PERMISSION_DENIED`.
6. **Client Timestamp Forgery**: Creating or updating a document with a backdated timestamp instead of `request.time` -> `PERMISSION_DENIED`.
7. **ID Poisoning**: Creating `/kidsCircles/bad$id!!` or 300-character document ID -> `PERMISSION_DENIED` (`isValidId` guard).
8. **Type / Bounds Value Poisoning**: Updating `dedicationTitle` with a 5,000-character string or `claimedCount: 999` -> `PERMISSION_DENIED`.
9. **PII Cross-User Read**: Signed-in non-admin reading `/users/victim-uid/private/info` -> `PERMISSION_DENIED`.
10. **Blanket List Query Scraping**: Listing `/kidsCircles` without constraining to `ownerId == request.auth.uid` -> `PERMISSION_DENIED`.
11. **Terminal State Bypass**: Non-admin modifying a submission after `status` is already `'approved'` or modifying an `'archived'` circle -> `PERMISSION_DENIED`.
12. **Self-Privilege Escalation**: Non-admin writing `/admins/{uid}` to grant themselves admin access -> `PERMISSION_DENIED`.
