/**
 * Security Rules Specification Verification (Phase 0 TDD)
 * Validates Dirty Dozen adversarial scenarios against firestore.rules.
 */

export const DIRTY_DOZEN_SCENARIOS = [
  { id: 1, name: 'Unverified email admin spoof blocked', path: 'articles/art-1', expected: 'PERMISSION_DENIED' },
  { id: 2, name: 'Non-admin article creation blocked', path: 'articles/art-2', expected: 'PERMISSION_DENIED' },
  { id: 3, name: 'Non-admin reading admin_gate blocked', path: 'settings/admin_gate', expected: 'PERMISSION_DENIED' },
  { id: 4, name: 'Client writing admin_gate blocked', path: 'settings/admin_gate', expected: 'PERMISSION_DENIED' },
  { id: 5, name: 'Unfiltered list query exposing drafts blocked', path: 'articles', expected: 'PERMISSION_DENIED' },
  { id: 6, name: 'Shadow field injection on articles blocked', path: 'articles/art-3', expected: 'PERMISSION_DENIED' },
  { id: 7, name: 'Oversized title poisoning blocked', path: 'articles/art-4', expected: 'PERMISSION_DENIED' },
  { id: 8, name: 'Malformed document ID blocked', path: 'articles/bad id!', expected: 'PERMISSION_DENIED' },
  { id: 9, name: 'Non-admin settings/automation write blocked', path: 'settings/automation', expected: 'PERMISSION_DENIED' },
  { id: 10, name: 'Cross-user PII read blocked', path: 'users/otherUser', expected: 'PERMISSION_DENIED' },
  { id: 11, name: 'Self-upgrading user plan blocked', path: 'users/selfUser', expected: 'PERMISSION_DENIED' },
  { id: 12, name: 'Backdated createdAt timestamp blocked', path: 'articles/art-5', expected: 'PERMISSION_DENIED' }
] as const;
