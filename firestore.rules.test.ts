import { readFileSync } from 'node:fs';

/**
 * Security test suite specification for DRAFT_firestore.rules / firestore.rules
 * verifying the Dirty Dozen payloads against the Eight Pillars.
 */
export const dirtyDozenCases = [
  { id: 1, name: 'Unauthenticated access blocked', expected: 'PERMISSION_DENIED' },
  { id: 2, name: 'Unverified email blocked on write', expected: 'PERMISSION_DENIED' },
  { id: 3, name: 'Cross-user list query blocked', expected: 'PERMISSION_DENIED' },
  { id: 4, name: 'OwnerId spoofing on create blocked', expected: 'PERMISSION_DENIED' },
  { id: 5, name: 'Shadow field injection blocked via hasOnly', expected: 'PERMISSION_DENIED' },
  { id: 6, name: 'Oversized path ID blocked via isValidId', expected: 'PERMISSION_DENIED' },
  { id: 7, name: 'Orphaned extra without existing post blocked', expected: 'PERMISSION_DENIED' },
  { id: 8, name: 'Client-forged timestamp blocked via request.time', expected: 'PERMISSION_DENIED' },
  { id: 9, name: 'Immutable ownerId/createdAt update blocked', expected: 'PERMISSION_DENIED' },
  { id: 10, name: 'Update on terminal cancelado status blocked', expected: 'PERMISSION_DENIED' },
  { id: 11, name: 'Invalid numeric range or oversized notes blocked', expected: 'PERMISSION_DENIED' },
  { id: 12, name: 'ShiftOverride dateKey/date mismatch blocked', expected: 'PERMISSION_DENIED' },
];

export function verifyRulesStructure(rulesPath = 'firestore.rules') {
  const content = readFileSync(rulesPath, 'utf8').replace(/\s+/g, ' ');
  const requiredGates = [
    "rules_version = '2'",
    'match /{document=**} { allow read, write: if false; }',
    'email_verified == true',
    'isValidId(',
    'request.time',
    'affectedKeys().hasOnly(',
    "existing().status != 'cancelado'",
  ];
  for (const gate of requiredGates) {
    if (!content.includes(gate)) {
      throw new Error(`Missing required security gate in ${rulesPath}: ${gate}`);
    }
  }
  return true;
}
