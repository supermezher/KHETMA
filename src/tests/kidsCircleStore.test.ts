import { describe, it, expect, beforeEach } from 'vitest';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { createKidsCircleDatabase } from '../server/kidsCircleStore';
import {
  buildSignedKidsAudioUrl,
  createKidsAudioStore,
  verifySignedKidsAudioToken,
} from '../server/kidsAudioStore';
import { sanitizeFirestoreAudioMediaUrl } from '../data/firebaseMediaStorage';

const SAMPLE_WEBM_DATA_URL = 'data:audio/webm;base64,GkXfo59ChoEBQveBAULygQRC84EIQoKEd2VibUKHgQRChYECGFOAZwH/////////FUmpZpkq17GDD0JATYCGQ2hyb21lV0GGQ2hyb21lFlSua7+uvdeBAXPFh4EEQoWBAhhTgGcB';

describe('kidsCircleStore remote circle & async voice submission security', () => {
  let tmpFile: string;

  beforeEach(() => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bayan-kids-circle-'));
    tmpFile = path.join(dir, 'kids_circles.json');
  });

  it('creates a circle with 6-digit code, joins a kid, and verifies supervisor key', () => {
    const db = createKidsCircleDatabase(tmpFile);
    const created = db.createCircle({ title: 'حلقة الفجر', supervisorName: 'أم عمر' });
    expect(created.ok).toBe(true);
    if (!created.ok) return;

    expect(created.circle.circleCode).toMatch(/^\d{6}$/);
    expect(created.adminKey.length).toBeGreaterThanOrEqual(16);

    expect(db.verifyAdmin(created.circle.circleCode, created.adminKey)).toBe(true);
    expect(db.verifyAdmin(created.circle.circleCode, 'wrong-key')).toBe(false);

    const joined = db.joinCircle(created.circle.circleCode, { name: 'يوسف', avatarId: 'sprout' });
    expect(joined.ok).toBe(true);
    if (!joined.ok) return;

    expect(joined.member.name).toBe('يوسف');
    expect(joined.kidToken.length).toBeGreaterThanOrEqual(16);

    // Reload from disk to confirm persistence
    const db2 = createKidsCircleDatabase(tmpFile);
    const loaded = db2.getCircle(created.circle.circleCode);
    expect(loaded?.kids).toHaveLength(1);
    expect(loaded?.kids[0].name).toBe('يوسف');
  });

  it('updates kid daily wird only when authenticated with supervisor adminKey', () => {
    const db = createKidsCircleDatabase(tmpFile);
    const created = db.createCircle({ title: 'حلقة النور' });
    if (!created.ok) throw new Error('failed');

    const joined = db.joinCircle(created.circle.circleCode, { name: 'مريم', avatarId: 'moon' });
    if (!joined.ok) throw new Error('failed');

    const denied = db.updateKidWird(created.circle.circleCode, 'bad-key', joined.member.kidId, {
      surahNumber: 114,
      startAyah: 1,
      endAyah: 6,
    });
    expect(denied.ok).toBe(false);

    const allowed = db.updateKidWird(created.circle.circleCode, created.adminKey, joined.member.kidId, {
      surahNumber: 114,
      startAyah: 1,
      endAyah: 6,
      repeatCount: 5,
    });
    expect(allowed.ok).toBe(true);
    if (allowed.ok) {
      expect(allowed.member.dailyWird.surahNumber).toBe(114);
      expect(allowed.member.dailyWird.endAyah).toBe(6);
      expect(allowed.member.dailyWird.repeatCount).toBe(5);
    }
  });

  it('handles async voice submissions, supervisor approval with stars, and retry feedback', () => {
    const db = createKidsCircleDatabase(tmpFile);
    const created = db.createCircle({ title: 'حلقة الإتقان' });
    if (!created.ok) throw new Error('failed');

    const joined = db.joinCircle(created.circle.circleCode, { name: 'سارة', avatarId: 'star' });
    if (!joined.ok) throw new Error('failed');

    // Reject forged kid token
    const badSub = db.addVoiceSubmission(created.circle.circleCode, joined.member.kidId, 'forged', {
      surahNumber: 108,
      ayahNumber: 1,
      endAyahNumber: 3,
      audioDataUrl: SAMPLE_WEBM_DATA_URL,
    });
    expect(badSub.ok).toBe(false);

    // Valid voice submission for Surah Al-Kawthar (108, 3 ayahs)
    const subRes = db.addVoiceSubmission(created.circle.circleCode, joined.member.kidId, joined.kidToken, {
      surahNumber: 108,
      ayahNumber: 1,
      endAyahNumber: 3,
      audioDataUrl: SAMPLE_WEBM_DATA_URL,
      durationSec: 12,
    });
    expect(subRes.ok).toBe(true);
    if (!subRes.ok) return;

    // Supervisor approves with encouragement text & audio note -> awards 3 ayah stars + 5 surah badge stars = 8
    const reviewRes = db.reviewSubmission(created.circle.circleCode, created.adminKey, subRes.submission.id, {
      decision: 'approved',
      feedbackText: 'ما شاء الله تلاوة متقنة يا بطلة!',
      supervisorAudioDataUrl: SAMPLE_WEBM_DATA_URL,
    });
    expect(reviewRes.ok).toBe(true);
    if (reviewRes.ok) {
      expect(reviewRes.submission.status).toBe('approved');
      expect(reviewRes.submission.supervisorAudioUrl).toContain(`/api/kids-circle/${created.circle.circleCode}/audio/`);
      expect(reviewRes.member?.stars).toBe(8);
      expect(reviewRes.member?.completedSurahs).toContain(108);
    }

    // Verify kids_circles.json contains zero inline base64 audio payloads (binary stored separately)
    const rawJson = fs.readFileSync(tmpFile, 'utf8');
    expect(rawJson).not.toContain('data:audio/webm;base64');
  });

  it('migrates legacy inline base64 clips to binary files and preserves submissions on cloud restore', () => {
    const legacyCircle = {
      version: 1,
      circles: {
        '654321': {
          circleCode: '654321',
          title: 'حلقة قديمة',
          supervisorName: 'المشرف',
          adminKeyHash: 'unused_hash',
          kids: [],
          submissions: [
            {
              id: 'sub_legacy_1',
              kidId: 'kid_1',
              kidName: 'أنس',
              surahNumber: 112,
              ayahNumber: 1,
              audioDataUrl: SAMPLE_WEBM_DATA_URL,
              supervisorAudioDataUrl: SAMPLE_WEBM_DATA_URL,
              mimeType: 'audio/webm',
              durationSec: 6,
              status: 'approved',
              createdAt: new Date().toISOString(),
            },
          ],
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        },
      },
    };
    fs.writeFileSync(tmpFile, JSON.stringify(legacyCircle), 'utf8');

    const db = createKidsCircleDatabase(tmpFile);
    const migratedJson = fs.readFileSync(tmpFile, 'utf8');
    expect(migratedJson).not.toContain('data:audio/webm;base64');

    const loaded = db.getCircle('654321');
    expect(loaded?.submissions[0].audioId).toMatch(/^aud_/);
    expect(loaded?.submissions[0].supervisorAudioId).toMatch(/^sup_/);
    expect(db.readSubmissionAudioDataUrl('654321', 'sub_legacy_1')).toContain('data:audio/webm;base64,');

    // Cloud restore preserves sanitized HTTPS media URLs and blocks unsafe data:/javascript: URLs
    const restored = db.restoreCircleFromSnapshot({
      circleCode: '998877',
      title: 'حلقة مستعادة',
      supervisorName: 'أم سارة',
      kids: [{ kidId: 'kid_99', name: 'عمر', avatarId: 'star', stars: 10 }],
      submissions: [
        {
          submissionId: 'sub_ok_1',
          kidId: 'kid_99',
          kidName: 'عمر',
          surahNumber: 112,
          ayahNumber: 1,
          endAyahNumber: 2,
          durationSec: 9,
          status: 'approved',
          autoAccuracyPercent: 95,
          supervisorFeedbackText: 'ممتاز!',
          audioMediaUrl: 'https://firebasestorage.googleapis.com/v0/b/test/o/kid.webm?alt=media',
          supervisorAudioMediaUrl: 'javascript:alert(1)',
          audioMimeType: 'audio/webm',
        },
      ],
    });
    expect(restored.ok).toBe(true);
    if (restored.ok) {
      const decorated = db.decorateSubmissionsForClient('998877', restored.circle.submissions);
      expect(decorated).toHaveLength(1);
      expect(decorated[0].audioUrl).toContain('https://firebasestorage.googleapis.com/');
      expect(decorated[0].supervisorAudioUrl).toBeUndefined();
      expect(decorated[0].autoEvaluation?.accuracyPercent).toBe(95);
    }
  });

  it('enforces binary store path confinement, signature expiry, and Firestore URL sanitization', () => {
    const audioDir = path.join(path.dirname(tmpFile), 'kids_audio');
    const audioStore = createKidsAudioStore(audioDir);

    // Reject path traversal audioId / non-6-digit circle codes
    expect(audioStore.saveFromDataUrl('../etc', 'aud_12345678', SAMPLE_WEBM_DATA_URL).ok).toBe(false);
    expect(audioStore.saveFromDataUrl('123456', '../secret', SAMPLE_WEBM_DATA_URL).ok).toBe(false);
    expect(audioStore.saveFromDataUrl('123456', 'aud_valid_01', 'data:text/html;base64,PGh0bWw+').ok).toBe(false);

    // Verify signed URL verification & expiry rejection
    const signedUrl = buildSignedKidsAudioUrl('123456', 'aud_valid_01', 60_000);
    const parsed = new URL(signedUrl, 'https://bayan.local');
    expect(
      verifySignedKidsAudioToken(
        '123456',
        'aud_valid_01',
        parsed.searchParams.get('exp'),
        parsed.searchParams.get('sig')
      )
    ).toBe(true);
    expect(
      verifySignedKidsAudioToken(
        '654321',
        'aud_valid_01',
        parsed.searchParams.get('exp'),
        parsed.searchParams.get('sig')
      )
    ).toBe(false);
    expect(
      verifySignedKidsAudioToken(
        '123456',
        'aud_valid_01',
        String(Date.now() - 1000),
        parsed.searchParams.get('sig')
      )
    ).toBe(false);

    // Firestore URL sanitizer rejects data:/javascript:/http: and strips ephemeral query params from local API paths
    expect(sanitizeFirestoreAudioMediaUrl('data:audio/webm;base64,AAA')).toBeUndefined();
    expect(sanitizeFirestoreAudioMediaUrl('javascript:alert(1)')).toBeUndefined();
    expect(sanitizeFirestoreAudioMediaUrl('http://insecure.example/audio.webm')).toBeUndefined();
    expect(
      sanitizeFirestoreAudioMediaUrl('/api/kids-circle/123456/audio/aud_valid_01?exp=123&sig=abc')
    ).toBe('/api/kids-circle/123456/audio/aud_valid_01');
    expect(
      sanitizeFirestoreAudioMediaUrl('https://firebasestorage.googleapis.com/v0/b/x/o/y.webm?alt=media')
    ).toBe('https://firebasestorage.googleapis.com/v0/b/x/o/y.webm?alt=media');
  });
});
