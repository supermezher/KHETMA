import fs from 'fs';
import path from 'path';
import { describe, expect, it } from 'vitest';

const ROOT = path.resolve(__dirname, '.');
const RULES_TEXT = fs.readFileSync(path.join(ROOT, 'firestore.rules'), 'utf8');
const BLUEPRINT = JSON.parse(fs.readFileSync(path.join(ROOT, 'firebase-blueprint.json'), 'utf8')) as {
  entities: Record<string, { required?: string[]; properties: Record<string, unknown> }>;
  firestore: Record<string, { schema: { $ref: string } }>;
};

describe('Firestore Security Rules & Blueprint Invariants (Phase 0 TDD)', () => {
  it('enforces rules_version = 2 and top-level default deny catch-all', () => {
    expect(RULES_TEXT).toContain("rules_version = '2';");
    expect(RULES_TEXT).toContain('match /{document=**} {\n      allow read, write: if false;\n    }');
  });

  it('covers every collection path declared in firebase-blueprint.json', () => {
    const expectedMatches = [
      'match /admins/{adminUid}',
      'match /users/{userId}',
      'match /private/{docId}',
      'match /khatmaRooms/{roomId}',
      'match /parts/{partId}',
      'match /kidsCircles/{circleId}',
      'match /kids/{kidId}',
      'match /submissions/{submissionId}',
    ];
    for (const m of expectedMatches) {
      expect(RULES_TEXT).toContain(m);
    }
    expect(Object.keys(BLUEPRINT.firestore).length).toBe(9);
    expect(RULES_TEXT).toContain("docId == 'backup'");
    expect(RULES_TEXT).toContain('isValidUserPrivateBackup');
  });

  it('blocks the Dirty Dozen attack classes in firestore.rules', () => {
    // 1. Unauthenticated writes blocked via isVerified()/isSignedIn()
    expect(RULES_TEXT).not.toMatch(/allow\s+(read|write|create|update|delete|list|get)\s*:\s*if\s+true/);

    // 2. Email spoofing blocked (email_verified == true required inside isAdmin)
    expect(RULES_TEXT).toContain('request.auth.token.email_verified == true');

    // 3. Ghost / shadow field injection blocked on all entities via keys().hasOnly & affectedKeys().hasOnly
    expect(RULES_TEXT).toContain('data.keys().hasAll(');
    expect(RULES_TEXT).toContain('data.keys().hasOnly(');
    expect(RULES_TEXT).toContain('incoming().diff(existing()).affectedKeys().hasOnly(');

    // 4 & 5. Identity spoofing on create & ownerId immutability on update
    expect(RULES_TEXT).toContain('incoming().ownerId == request.auth.uid');
    expect(RULES_TEXT).toContain('incoming().ownerId == existing().ownerId');

    // 6. Client timestamp forgery blocked via request.time + immutable createdAt
    expect(RULES_TEXT).toContain('incoming().createdAt == request.time');
    expect(RULES_TEXT).toContain('incoming().updatedAt == request.time');
    expect(RULES_TEXT).toContain('incoming().createdAt == existing().createdAt');

    // 7 & 8. ID poisoning & value bounds guarded
    expect(RULES_TEXT).toContain("id.matches('^[a-zA-Z0-9_\\\\-]+$')");
    expect(RULES_TEXT).toContain('data.dedicationTitle.size() <= 160');
    expect(RULES_TEXT).toContain('data.payloadJson.size() <= 512000');

    // 9. PII & personal backups isolated in users/{userId}/private/{info|backup}
    expect(RULES_TEXT).toContain("(docId == 'info' || docId == 'backup') &&");
    expect(RULES_TEXT).toContain('(isOwner(userId) || isAdmin())');

    // 10. No blanket list queries
    expect(RULES_TEXT).not.toMatch(/allow\s+list\s*:\s*if\s+isSignedIn\(\)\s*;/);

    // 11. Terminal states locked unless isAdmin()
    expect(RULES_TEXT).toContain("existing().status != 'archived' || isAdmin()");
    expect(RULES_TEXT).toContain("existing().status == 'pending' &&");

    // 12. Admin escalation restricted to existing admins
    expect(RULES_TEXT).toMatch(/match \/admins\/\{adminUid\}[\s\S]*allow create:[\s\S]*isAdmin\(\);/);

    // 13. Audio media references disallow inline data:/javascript: blobs
    expect(RULES_TEXT).toContain('isValidAudioMediaUrl');
    expect(RULES_TEXT).toContain("!url.matches('^data:.*')");
    expect(RULES_TEXT).toContain('url.size() <= 512');
  });
});
