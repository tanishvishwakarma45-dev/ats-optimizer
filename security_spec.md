# CareerPilot AI Security Specification

## 1. Data Invariants
1. Every document in `users`, `resumes`, `analyses`, `jobMatches`, `interviews`, `chats`, `roadmaps`, and `quizzes` belongs exclusively to its `userId` (`request.auth.uid`) with verified email (`request.auth.token.email_verified == true`).
2. `analyses` and `jobMatches` must reference an existing `resumeId` owned by the same `userId`.
3. `chats/{chatId}/messages/{messageId}` must belong to a parent `chats/{chatId}` owned by the same `userId` (Master Gate).
4. Immutable ownership (`userId`) and creation timestamps (`createdAt == request.time` on create, `incoming().createdAt == existing().createdAt` on update) cannot be altered.
5. Terminal state locking: `interviews` and `quizzes` with `status == 'completed'` cannot be modified afterward.
6. All string lengths and array sizes are strictly bounded to prevent resource exhaustion.

## 2. Adversarial "Dirty Dozen" Payloads
1. Unauthenticated write to `/resumes/res1` -> PERMISSION_DENIED
2. Unverified email user write to `/users/uid1` -> PERMISSION_DENIED
3. Spoofed `userId` (`userId: "other-uid"`) when creating `/resumes/res2` -> PERMISSION_DENIED
4. Shadow field injection (`isAdmin: true`) on `/users/uid1` -> PERMISSION_DENIED
5. Blank or oversized `extractedText` (> 40,000 chars) on `/resumes/res3` -> PERMISSION_DENIED
6. Creating `/analyses/an1` referencing a non-existent or another user's `resumeId` -> PERMISSION_DENIED
7. Forged client `createdAt` timestamp not equal to `request.time` -> PERMISSION_DENIED
8. Mutating `userId` or `createdAt` during update on `/roadmaps/rm1` -> PERMISSION_DENIED
9. Updating a `/interviews/int1` document after `status` is `'completed'` -> PERMISSION_DENIED
10. Cross-user read or list query scraping on `/jobMatches` without `userId == request.auth.uid` -> PERMISSION_DENIED
11. Creating a message in `/chats/chatA/messages/m1` where `chatA` belongs to another user -> PERMISSION_DENIED
12. Invalid path ID (`../etc/passwd` or >128 chars) on single-document operations -> PERMISSION_DENIED
