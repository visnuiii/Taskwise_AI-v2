/**
 * Security rules test specification for TaskWise AI Firestore rules.
 * Mirrors the "Dirty Dozen" adversarial payloads defined in security_spec.md.
 * Intended to be run with @firebase/rules-unit-testing against the Firebase Emulator Suite.
 */
export interface RuleTestCase {
  id: number;
  name: string;
  actorUid: string | null;
  emailVerified: boolean;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  path: string;
  expected: 'ALLOW' | 'PERMISSION_DENIED';
  reason: string;
}

export const DIRTY_DOZEN_RULE_TESTS: RuleTestCase[] = [
  {
    id: 1,
    name: 'Cross-user task get',
    actorUid: 'userB',
    emailVerified: true,
    operation: 'get',
    path: 'users/userA/tasks/task-1',
    expected: 'PERMISSION_DENIED',
    reason: 'Path userId (userA) does not match request.auth.uid (userB).',
  },
  {
    id: 2,
    name: 'Cross-user task list',
    actorUid: 'userB',
    emailVerified: true,
    operation: 'list',
    path: 'users/userA/tasks',
    expected: 'PERMISSION_DENIED',
    reason: 'isOwner(userId) fails and resource.data.ownerId != request.auth.uid.',
  },
  {
    id: 3,
    name: 'Owner spoofing on create',
    actorUid: 'userA',
    emailVerified: true,
    operation: 'create',
    path: 'users/userA/tasks/task-spoof',
    expected: 'PERMISSION_DENIED',
    reason: 'incoming().ownerId (userB) != request.auth.uid (userA).',
  },
  {
    id: 4,
    name: 'Shadow field injection on task create',
    actorUid: 'userA',
    emailVerified: true,
    operation: 'create',
    path: 'users/userA/tasks/task-shadow',
    expected: 'PERMISSION_DENIED',
    reason: 'Extra field isAdmin rejected by keys().hasOnly(...).',
  },
  {
    id: 5,
    name: 'Owner mutation on update',
    actorUid: 'userA',
    emailVerified: true,
    operation: 'update',
    path: 'users/userA/tasks/task-1',
    expected: 'PERMISSION_DENIED',
    reason: 'incoming().ownerId != existing().ownerId.',
  },
  {
    id: 6,
    name: 'Immutable createdAt tampering on update',
    actorUid: 'userA',
    emailVerified: true,
    operation: 'update',
    path: 'users/userA/tasks/task-1',
    expected: 'PERMISSION_DENIED',
    reason: 'incoming().createdAt != existing().createdAt.',
  },
  {
    id: 7,
    name: 'Client-forged timestamp on create',
    actorUid: 'userA',
    emailVerified: true,
    operation: 'create',
    path: 'users/userA/tasks/task-time',
    expected: 'PERMISSION_DENIED',
    reason: 'incoming().createdAt != request.time.',
  },
  {
    id: 8,
    name: 'SMART score out of bounds (C1=99)',
    actorUid: 'userA',
    emailVerified: true,
    operation: 'create',
    path: 'users/userA/tasks/task-score',
    expected: 'PERMISSION_DENIED',
    reason: 'isValidScoreMap rejects values outside integer 1..5.',
  },
  {
    id: 9,
    name: 'Invalid status enum',
    actorUid: 'userA',
    emailVerified: true,
    operation: 'update',
    path: 'users/userA/tasks/task-1',
    expected: 'PERMISSION_DENIED',
    reason: 'status must be in [Belum Mulai, Dikerjakan, Selesai].',
  },
  {
    id: 10,
    name: 'ID poisoning on course path',
    actorUid: 'userA',
    emailVerified: true,
    operation: 'create',
    path: 'users/userA/courses/' + 'a'.repeat(200),
    expected: 'PERMISSION_DENIED',
    reason: 'isValidId enforces size <= 128 and alphanumeric/_/- regex.',
  },
  {
    id: 11,
    name: 'Unbounded riskAlerts array injection',
    actorUid: 'userA',
    emailVerified: true,
    operation: 'create',
    path: 'users/userA/aiAnalyses/analysis-big',
    expected: 'PERMISSION_DENIED',
    reason: 'isValidStringList caps riskAlerts at 10 items.',
  },
  {
    id: 12,
    name: 'Orphan subtask creation without parent task',
    actorUid: 'userA',
    emailVerified: true,
    operation: 'create',
    path: 'users/userA/tasks/missing-task/subtasks/sub-1',
    expected: 'PERMISSION_DENIED',
    reason: 'Master Gate exists(/users/{userId}/tasks/{taskId}) returns false.',
  },
  {
    id: 13,
    name: 'Valid owner task create with serverTimestamp',
    actorUid: 'userA',
    emailVerified: true,
    operation: 'create',
    path: 'users/userA/tasks/task-valid',
    expected: 'ALLOW',
    reason: 'Verified owner, valid ID, valid schema, and request.time timestamps.',
  },
];
