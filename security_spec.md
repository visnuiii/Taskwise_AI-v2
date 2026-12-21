# TaskWise AI Security Specification

## 1. Data Invariants
1. Every document under `/users/{userId}` and its subcollections belongs exclusively to `userId == request.auth.uid`.
2. No user can read, list, create, update, or delete any document under another user's `/users/{otherUid}/...`.
3. Every subcollection document carries an immutable `ownerId` strictly equal to `request.auth.uid` and the path `{userId}`.
4. Subtasks under `/users/{userId}/tasks/{taskId}/subtasks/{subtaskId}` verify the parent task exists (`exists(...)`) and belongs to `request.auth.uid`.
5. No unknown/shadow fields are allowed on creation (`hasOnly`), and updates explicitly allowlist modified fields (`affectedKeys().hasOnly(...)`).
6. All server-tracked `createdAt` / `updatedAt` timestamps must match `request.time`. `createdAt` and `ownerId`/`uid` are immutable on update.
7. SMART scores (`C1`–`C5`) are strictly integers between `1` and `5`.
8. Express `/api/ai/*` endpoints require a valid Firebase ID Token (`Authorization: Bearer <token>`). Requests without a valid token receive `401 Unauthorized`.

## 2. "Dirty Dozen" Adversarial Payloads
1. **Cross-user Task Read**: User B calls `getDoc(doc(db, 'users', uidA, 'tasks', 'task-1'))` → `PERMISSION_DENIED`.
2. **Cross-user Task List**: User B calls `getDocs(collection(db, 'users', uidA, 'tasks'))` → `PERMISSION_DENIED`.
3. **Owner Spoofing on Create**: User A creates `/users/{uidA}/tasks/t1` with `{ ownerId: uidB, ... }` → `PERMISSION_DENIED`.
4. **Shadow Field Injection**: User A creates task with extra field `{ isAdmin: true }` → `PERMISSION_DENIED`.
5. **Owner Mutation on Update**: User A updates task changing `ownerId` to `uidB` → `PERMISSION_DENIED`.
6. **Immutable Timestamp Tampering**: User A updates task with a different `createdAt` → `PERMISSION_DENIED`.
7. **Forged Timestamp on Create**: User A creates task with client-side timestamp instead of `serverTimestamp()` → `PERMISSION_DENIED`.
8. **Score Out of Bounds**: User A creates task with `scores: { C1: 99, C2: 3, C3: 3, C4: 3, C5: 1 }` → `PERMISSION_DENIED`.
9. **Invalid Status Enum**: User A updates task with `status: 'Hacked'` → `PERMISSION_DENIED`.
10. **ID Poisoning**: User A creates course with 200-char ID or invalid characters `'../../admin'` → `PERMISSION_DENIED`.
11. **Unbounded Array Injection**: User A writes `aiAnalyses` with `riskAlerts` length `50` → `PERMISSION_DENIED`.
12. **Orphan Subtask Write**: User A creates subtask under nonexistent `taskId` → `PERMISSION_DENIED`.
