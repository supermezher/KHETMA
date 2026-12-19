import fs from 'fs';
import os from 'os';
import path from 'path';
import http from 'http';
import { afterEach, describe, expect, it } from 'vitest';
import { createServerApp, CreateServerAppOptions } from '../../server';
import {
  MAX_TRANSCRIBE_AUDIO_BYTES,
  normalizeAllowedAudioMimeType,
  parseValidatedAudioBase64,
  transcribeQuranRecitationAudio,
} from '../server/recitationTranscribe';

const tempDirs: string[] = [];
const activeServers: http.Server[] = [];

function createTempPaths() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bayan-server-test-'));
  tempDirs.push(dir);
  return {
    khatmaDataDir: path.join(dir, 'khatma'),
    kidsCircleFilePath: path.join(dir, 'kids_circles.json'),
  };
}

async function startTestApp(
  isProduction = false,
  extraOptions: Partial<CreateServerAppOptions> = {}
) {
  const paths = createTempPaths();
  const app = createServerApp({ ...paths, isProduction, ...extraOptions });
  const server = http.createServer(app);
  activeServers.push(server);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
  const address = server.address();
  const port = typeof address === 'object' && address ? address.port : 0;
  return { baseUrl: `http://127.0.0.1:${port}`, server };
}

afterEach(async () => {
  while (activeServers.length > 0) {
    const s = activeServers.pop();
    if (s) {
      await new Promise<void>((resolve) => s.close(() => resolve()));
    }
  }
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop();
    if (dir && fs.existsSync(dir)) {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  }
});

describe('Server hardening: JSON error handler, path normalization, CSP & rate limits', () => {
  it('returns structured JSON 400 for malformed JSON and 413 for oversized payloads instead of HTML', async () => {
    const { baseUrl } = await startTestApp(false);

    const badJsonRes = await fetch(`${baseUrl}/api/khatma/claim`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: '{"juzNumber": 1, invalid',
    });
    expect(badJsonRes.status).toBe(400);
    expect(badJsonRes.headers.get('content-type')).toContain('application/json');
    const badJsonData = (await badJsonRes.json()) as { success: boolean; error: string };
    expect(badJsonData.success).toBe(false);
    expect(badJsonData.error).toBe('صيغة الطلب غير صالحة');

    const hugeName = 'أ'.repeat(70_000);
    const tooLargeRes = await fetch(`${baseUrl}/api/khatma/claim`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ juzNumber: 1, name: hugeName }),
    });
    expect(tooLargeRes.status).toBe(413);
    expect(tooLargeRes.headers.get('content-type')).toContain('application/json');
    const tooLargeData = (await tooLargeRes.json()) as { success: boolean; error: string };
    expect(tooLargeData.success).toBe(false);
    expect(tooLargeData.error).toBe('حجم الطلب أكبر من المسموح');
  });

  it('blocks duplicate slashes and normalized server/data/env paths with 403', async () => {
    const { baseUrl } = await startTestApp(false);

    for (const target of ['//src/server/khatmaStore.ts', '//data/collective_khatmas.json', '/foo/../.env']) {
      const res = await fetch(`${baseUrl}${target}`);
      expect(res.status).toBe(403);
      const data = (await res.json()) as { success: boolean };
      expect(data.success).toBe(false);
    }
  });

  it('sets strict production Content-Security-Policy header only in production mode', async () => {
    const dev = await startTestApp(false);
    const devRes = await fetch(`${dev.baseUrl}/api/khatma/rooms`);
    expect(devRes.headers.get('content-security-policy')).toBeNull();

    const prod = await startTestApp(true);
    const prodRes = await fetch(`${prod.baseUrl}/api/khatma/rooms`);
    const csp = prodRes.headers.get('content-security-policy') || '';
    expect(csp).toContain("script-src 'self'");
    expect(csp).toContain('https://api.alquran.cloud');
    expect(csp).toContain('https://api.quran.com');
    expect(csp).toContain('https://everyayah.com');
    expect(csp).toContain('https://raw.githubusercontent.com');
    expect(csp).toContain("frame-ancestors 'self'");
  });

  it('rate-limits public POST /api/khatma/claim attempts per IP and room', async () => {
    const { baseUrl } = await startTestApp(false);

    for (let i = 1; i <= 10; i++) {
      const res = await fetch(`${baseUrl}/api/khatma/claim`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ juzNumber: i, name: `قارئ ${i}` }),
      });
      expect(res.status).toBe(200);
    }

    const blockedRes = await fetch(`${baseUrl}/api/khatma/claim`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ juzNumber: 11, name: 'قارئ 11' }),
    });
    expect(blockedRes.status).toBe(429);
    const blockedData = (await blockedRes.json()) as { success: boolean };
    expect(blockedData.success).toBe(false);
  });

  it('rate-limits kids circle join attempts and 6-digit preview enumeration', async () => {
    const { baseUrl } = await startTestApp(false);

    const createRes = await fetch(`${baseUrl}/api/kids-circle/create`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ title: 'حلقة الفجر', supervisorName: 'المعلم' }),
    });
    expect(createRes.status).toBe(201);
    const created = (await createRes.json()) as { circleCode: string; adminKey: string };

    // 10 join requests allowed, 11th rate-limited
    for (let i = 1; i <= 10; i++) {
      const res = await fetch(`${baseUrl}/api/kids-circle/${created.circleCode}/join`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ name: `طفل ${i}`, avatarId: 'star' }),
      });
      expect(res.status).toBe(201);
    }

    const joinBlocked = await fetch(`${baseUrl}/api/kids-circle/${created.circleCode}/join`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ name: 'طفل 11', avatarId: 'star' }),
    });
    expect(joinBlocked.status).toBe(429);

    // 30 unauthenticated preview lookups allowed, 31st rate-limited (even on missing codes)
    for (let i = 0; i < 30; i++) {
      const probeCode = String(100000 + i);
      const res = await fetch(`${baseUrl}/api/kids-circle/${probeCode}`);
      expect([200, 404]).toContain(res.status);
    }
    const previewBlocked = await fetch(`${baseUrl}/api/kids-circle/${created.circleCode}`);
    expect(previewBlocked.status).toBe(429);

    // Authenticated supervisor lookup still succeeds independently
    const adminRes = await fetch(`${baseUrl}/api/kids-circle/${created.circleCode}`, {
      headers: { 'x-admin-key': created.adminKey },
    });
    expect(adminRes.status).toBe(200);
  });
});

describe('Cross-browser Smart Voice transcription API & validation', () => {
  it('validates allowed audio MIME types and strips codec parameters', () => {
    expect(normalizeAllowedAudioMimeType('audio/webm;codecs=opus')).toBe('audio/webm');
    expect(normalizeAllowedAudioMimeType('AUDIO/MP3')).toBe('audio/mpeg');
    expect(normalizeAllowedAudioMimeType('audio/x-wav')).toBe('audio/wav');
    expect(normalizeAllowedAudioMimeType('audio/mp4')).toBe('audio/mp4');
    expect(normalizeAllowedAudioMimeType('text/plain')).toBeNull();
    expect(normalizeAllowedAudioMimeType('application/javascript')).toBeNull();
    expect(normalizeAllowedAudioMimeType(null)).toBeNull();
  });

  it('validates base64 audio payloads for format, minimum bytes, and 1.5MB ceiling', () => {
    const validBytes = Buffer.alloc(128, 7).toString('base64');
    const parsedValid = parseValidatedAudioBase64(validBytes);
    expect(parsedValid.ok).toBe(true);
    if (parsedValid.ok) {
      expect(parsedValid.byteLength).toBe(128);
    }

    const withDataPrefix = `data:audio/webm;base64,${validBytes}`;
    expect(parseValidatedAudioBase64(withDataPrefix).ok).toBe(true);

    const tooSmall = parseValidatedAudioBase64(Buffer.alloc(16, 1).toString('base64'));
    expect(tooSmall.ok).toBe(false);
    if (!tooSmall.ok) expect(tooSmall.status).toBe(400);

    const badChars = parseValidatedAudioBase64('not-valid-base64!!!');
    expect(badChars.ok).toBe(false);
    if (!badChars.ok) expect(badChars.status).toBe(400);

    const oversized = parseValidatedAudioBase64(
      Buffer.alloc(MAX_TRANSCRIBE_AUDIO_BYTES + 10, 2).toString('base64')
    );
    expect(oversized.ok).toBe(false);
    if (!oversized.ok) expect(oversized.status).toBe(413);
  });

  it('returns 503 cleanly without exposing secrets when GEMINI_API_KEY is unset', async () => {
    const prevKey = process.env.GEMINI_API_KEY;
    delete process.env.GEMINI_API_KEY;
    try {
      const validBytes = Buffer.alloc(128, 5).toString('base64');
      const result = await transcribeQuranRecitationAudio({
        audioBase64: validBytes,
        mimeType: 'audio/webm;codecs=opus',
      });
      expect(result.ok).toBe(false);
      if (!result.ok) {
        expect(result.status).toBe(503);
        expect(result.code).toBe('TRANSCRIBE_UNAVAILABLE');
      }
    } finally {
      if (prevKey !== undefined) {
        process.env.GEMINI_API_KEY = prevKey;
      }
    }
  });

  it('POST /api/recitation/transcribe returns transcript on success and enforces validation & rate limits', async () => {
    const validAudio = Buffer.alloc(128, 3).toString('base64');

    // 1. Success path using injected handler
    const mockedApp = await startTestApp(false, {
      transcribeAudio: async ({ mimeType }) => {
        const normalized = normalizeAllowedAudioMimeType(mimeType);
        if (!normalized) {
          return { ok: false, status: 400, code: 'INVALID_MIME', error: 'نوع غير مدعوم' };
        }
        return { ok: true, transcript: 'قل هو الله احد' };
      },
    });

    const okRes = await fetch(`${mockedApp.baseUrl}/api/recitation/transcribe`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ audioBase64: validAudio, mimeType: 'audio/webm;codecs=opus' }),
    });
    expect(okRes.status).toBe(200);
    const okData = (await okRes.json()) as { success: boolean; transcript: string };
    expect(okData.success).toBe(true);
    expect(okData.transcript).toBe('قل هو الله احد');

    const badMimeRes = await fetch(`${mockedApp.baseUrl}/api/recitation/transcribe`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ audioBase64: validAudio, mimeType: 'text/html' }),
    });
    expect(badMimeRes.status).toBe(400);
    const badMimeData = (await badMimeRes.json()) as { success: boolean; code: string };
    expect(badMimeData.success).toBe(false);
    expect(badMimeData.code).toBe('INVALID_MIME');

    // 24 attempts total are allowed per IP per window; 2 already used above -> 22 remaining
    for (let i = 0; i < 22; i++) {
      const r = await fetch(`${mockedApp.baseUrl}/api/recitation/transcribe`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ audioBase64: validAudio, mimeType: 'audio/webm' }),
      });
      expect(r.status).toBe(200);
    }

    const rateBlocked = await fetch(`${mockedApp.baseUrl}/api/recitation/transcribe`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ audioBase64: validAudio, mimeType: 'audio/webm' }),
    });
    expect(rateBlocked.status).toBe(429);
    const rateBlockedData = (await rateBlocked.json()) as { success: boolean; code: string };
    expect(rateBlockedData.success).toBe(false);
    expect(rateBlockedData.code).toBe('RATE_LIMITED');
  });

  it('auto-evaluates kids voice submissions on upload and enforces adminKey on /evaluate', async () => {
    const { baseUrl } = await startTestApp(false, {
      transcribeAudio: async () => ({
        ok: true,
        transcript: 'قل هو الله',
      }),
    });

    const createRes = await fetch(`${baseUrl}/api/kids-circle/create`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ title: 'حلقة التقييم الآلي', supervisorName: 'المشرف' }),
    });
    const created = (await createRes.json()) as { circleCode: string; adminKey: string };

    const joinRes = await fetch(`${baseUrl}/api/kids-circle/${created.circleCode}/join`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ name: 'يوسف', avatarId: 'star' }),
    });
    const joined = (await joinRes.json()) as {
      member: { kidId: string };
      kidToken: string;
    };

    const validAudio = `data:audio/webm;base64,${Buffer.alloc(128, 9).toString('base64')}`;
    const subRes = await fetch(`${baseUrl}/api/kids-circle/${created.circleCode}/submissions`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-kid-token': joined.kidToken,
      },
      body: JSON.stringify({
        kidId: joined.member.kidId,
        surahNumber: 112,
        ayahNumber: 1,
        endAyahNumber: 1,
        expectedAyahText: 'قُلْ هُوَ ٱللَّهُ أَحَدٌ',
        audioDataUrl: validAudio,
        mimeType: 'audio/webm',
        durationSec: 4,
      }),
    });
    expect(subRes.status).toBe(201);
    const subData = (await subRes.json()) as {
      success: boolean;
      submission: {
        id: string;
        autoEvaluation?: {
          status: string;
          accuracyPercent: number;
          matchedCount: number;
          totalExpectedWords: number;
          missedWords: string[];
          transcript: string;
        };
      };
    };
    expect(subData.success).toBe(true);
    expect(subData.submission.autoEvaluation?.status).toBe('evaluated');
    expect(subData.submission.autoEvaluation?.accuracyPercent).toBe(75);
    expect(subData.submission.autoEvaluation?.matchedCount).toBe(3);
    expect(subData.submission.autoEvaluation?.totalExpectedWords).toBe(4);
    expect(subData.submission.autoEvaluation?.missedWords).toEqual(['أَحَدٌ']);

    // Unauthorized supervisor evaluation attempt rejected with 403
    const badEvalRes = await fetch(
      `${baseUrl}/api/kids-circle/${created.circleCode}/submissions/${subData.submission.id}/evaluate`,
      {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-admin-key': 'wrong-key',
        },
        body: JSON.stringify({}),
      }
    );
    expect(badEvalRes.status).toBe(403);

    // Valid supervisor re-evaluation succeeds
    const okEvalRes = await fetch(
      `${baseUrl}/api/kids-circle/${created.circleCode}/submissions/${subData.submission.id}/evaluate`,
      {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-admin-key': created.adminKey,
        },
        body: JSON.stringify({}),
      }
    );
    expect(okEvalRes.status).toBe(200);
    const okEvalData = (await okEvalRes.json()) as {
      success: boolean;
      submission: { autoEvaluation?: { accuracyPercent: number } };
    };
    expect(okEvalData.success).toBe(true);
    expect(okEvalData.submission.autoEvaluation?.accuracyPercent).toBe(75);
  });

  it('restores absent Khatma rooms and Kids Circles from cloud snapshots without overwriting active ones', async () => {
    const { baseUrl } = await startTestApp(false);
    const restoreRoomRes = await fetch(`${baseUrl}/api/khatma/rooms/restore`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        roomId: 'cloud-family-khatma',
        dedicationTitle: 'ختمة عائلية مستعادة',
        creatorName: 'أبو عمر',
        deadlineDays: 10,
        parts: [
          { juzNumber: 1, juzName: 'الجزء 1', claimedBy: 'عمر', isCompleted: true },
          { juzNumber: 30, juzName: 'الجزء 30', claimedBy: 'سارة', isCompleted: false },
        ],
      }),
    });
    expect(restoreRoomRes.status).toBe(201);
    const restoredRoom = (await restoreRoomRes.json()) as {
      success: boolean;
      roomId: string;
      adminKey: string;
      parts: Array<{ juzNumber: number; claimedBy: string | null; isCompleted: boolean }>;
    };
    expect(restoredRoom.success).toBe(true);
    expect(restoredRoom.roomId).toBe('cloud-family-khatma');
    expect(restoredRoom.adminKey.length).toBeGreaterThanOrEqual(16);
    expect(restoredRoom.parts.find((p) => p.juzNumber === 1)?.isCompleted).toBe(true);
    expect(restoredRoom.parts.find((p) => p.juzNumber === 30)?.claimedBy).toBe('سارة');

    // Duplicate restore must be rejected (409 Conflict) so live rooms cannot be hijacked
    const dupRoomRes = await fetch(`${baseUrl}/api/khatma/rooms/restore`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        roomId: 'cloud-family-khatma',
        dedicationTitle: 'محاولة استبدال',
        creatorName: 'مخترق',
        deadlineDays: 5,
        parts: [],
      }),
    });
    expect(dupRoomRes.status).toBe(409);

    // Restore Kids Hifz Circle from snapshot (including persisted submissions & cloud audio URL)
    const restoreCircleRes = await fetch(`${baseUrl}/api/kids-circle/restore`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        circleCode: '741852',
        title: 'حلقة الفجر المستعادة',
        supervisorName: 'المعلمة مريم',
        kids: [
          {
            kidId: 'kid_cloud_1',
            name: 'بلال',
            avatarId: 'moon',
            stars: 14,
            surahNumber: 112,
            startAyah: 1,
            endAyah: 4,
            repeatCount: 5,
            masteredAyahKeys: ['112:1', '112:2'],
            completedSurahs: [],
          },
        ],
        submissions: [
          {
            submissionId: 'sub_cloud_1',
            kidId: 'kid_cloud_1',
            kidName: 'بلال',
            surahNumber: 112,
            ayahNumber: 1,
            endAyahNumber: 2,
            durationSec: 8,
            status: 'approved',
            autoAccuracyPercent: 92,
            supervisorFeedbackText: 'ما شاء الله بارك الله فيك',
            audioMediaUrl: 'https://firebasestorage.googleapis.com/v0/b/bayan/o/kid.webm?alt=media',
            audioMimeType: 'audio/webm',
          },
        ],
      }),
    });
    expect(restoreCircleRes.status).toBe(201);
    const restoredCircle = (await restoreCircleRes.json()) as {
      success: boolean;
      circleCode: string;
      adminKey: string;
      kids: Array<{ kidId: string; name: string; stars: number }>;
      submissions: Array<{ id: string; audioUrl?: string; status: string }>;
    };
    expect(restoredCircle.success).toBe(true);
    expect(restoredCircle.circleCode).toBe('741852');
    expect(restoredCircle.kids).toHaveLength(1);
    expect(restoredCircle.kids[0].stars).toBe(14);
    expect(restoredCircle.submissions).toHaveLength(1);
    expect(restoredCircle.submissions[0].audioUrl).toContain('https://firebasestorage.googleapis.com/');

    // Duplicate restore on active circle must return 409 Conflict
    const dupCircleRes = await fetch(`${baseUrl}/api/kids-circle/restore`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        circleCode: '741852',
        title: 'محاولة استبدال',
        supervisorName: 'مخترق',
        kids: [],
      }),
    });
    expect(dupCircleRes.status).toBe(409);
  });

  it('streams binary voice clips with capability auth, Range 206 support, and attaches cloud media URLs', async () => {
    const { baseUrl } = await startTestApp(true);

    // Check Firebase Storage allowed in production CSP
    const healthRes = await fetch(`${baseUrl}/api/health`);
    const csp = healthRes.headers.get('content-security-policy') || '';
    expect(csp).toContain('https://firebasestorage.googleapis.com');

    const createRes = await fetch(`${baseUrl}/api/kids-circle/create`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: 'حلقة الصوتيات', supervisorName: 'المشرف' }),
    });
    const created = (await createRes.json()) as { circleCode: string; adminKey: string };

    const joinRes1 = await fetch(`${baseUrl}/api/kids-circle/${created.circleCode}/join`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'معاذ', avatarId: 'star' }),
    });
    const kid1 = (await joinRes1.json()) as { member: { kidId: string }; kidToken: string };

    const joinRes2 = await fetch(`${baseUrl}/api/kids-circle/${created.circleCode}/join`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'زيد', avatarId: 'moon' }),
    });
    const kid2 = (await joinRes2.json()) as { member: { kidId: string }; kidToken: string };

    const audioBytes = Buffer.alloc(200, 11);
    const audioDataUrl = `data:audio/webm;base64,${audioBytes.toString('base64')}`;

    const subRes = await fetch(`${baseUrl}/api/kids-circle/${created.circleCode}/submissions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-kid-token': kid1.kidToken,
      },
      body: JSON.stringify({
        kidId: kid1.member.kidId,
        surahNumber: 112,
        ayahNumber: 1,
        audioDataUrl,
        mimeType: 'audio/webm',
        durationSec: 4,
      }),
    });
    expect(subRes.status).toBe(201);
    const subData = (await subRes.json()) as {
      submission: { id: string; audioId: string; audioUrl: string };
    };
    expect(subData.submission.audioUrl).toContain(`/api/kids-circle/${created.circleCode}/audio/${subData.submission.audioId}`);

    const bareAudioPath = `/api/kids-circle/${created.circleCode}/audio/${subData.submission.audioId}`;

    // Unauthenticated & other-kid requests must receive 403
    const unauthRes = await fetch(`${baseUrl}${bareAudioPath}`);
    expect(unauthRes.status).toBe(403);

    const otherKidRes = await fetch(`${baseUrl}${bareAudioPath}?kidId=${encodeURIComponent(kid2.member.kidId)}`, {
      headers: { 'x-kid-token': kid2.kidToken },
    });
    expect(otherKidRes.status).toBe(403);

    // Signed capability URL works directly (for native <audio src>)
    const signedRes = await fetch(`${baseUrl}${subData.submission.audioUrl}`);
    expect(signedRes.status).toBe(200);
    expect(signedRes.headers.get('content-type')).toContain('audio/webm');
    expect(signedRes.headers.get('x-content-type-options')).toBe('nosniff');
    const fetchedBuf = Buffer.from(await signedRes.arrayBuffer());
    expect(fetchedBuf.equals(audioBytes)).toBe(true);

    // HTTP Range request returns 206 Partial Content
    const rangeRes = await fetch(`${baseUrl}${bareAudioPath}`, {
      headers: {
        'x-admin-key': created.adminKey,
        range: 'bytes=0-19',
      },
    });
    expect(rangeRes.status).toBe(206);
    expect(rangeRes.headers.get('content-range')).toBe('bytes 0-19/200');
    expect((await rangeRes.arrayBuffer()).byteLength).toBe(20);

    // Attaching HTTPS cloud URL requires adminKey and rejects data:/javascript: URLs
    const badMediaRes = await fetch(
      `${baseUrl}/api/kids-circle/${created.circleCode}/submissions/${subData.submission.id}/media`,
      {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'x-admin-key': created.adminKey,
        },
        body: JSON.stringify({ cloudAudioUrl: 'data:audio/webm;base64,AAA' }),
      }
    );
    expect(badMediaRes.status).toBe(400);

    const goodMediaRes = await fetch(
      `${baseUrl}/api/kids-circle/${created.circleCode}/submissions/${subData.submission.id}/media`,
      {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'x-admin-key': created.adminKey,
        },
        body: JSON.stringify({
          cloudAudioUrl: 'https://firebasestorage.googleapis.com/v0/b/bayan/o/test.webm?alt=media',
        }),
      }
    );
    expect(goodMediaRes.status).toBe(200);
    const updatedMedia = (await goodMediaRes.json()) as {
      submission: { cloudAudioUrl?: string };
    };
    expect(updatedMedia.submission.cloudAudioUrl).toContain('https://firebasestorage.googleapis.com/');
  });
});
