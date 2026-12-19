import fs from 'fs';
import os from 'os';
import path from 'path';
import type { Server } from 'http';
import { afterEach, describe, expect, it } from 'vitest';
import {
  createKidsPushStore,
  isValidPushEndpoint,
  sanitizePushSubscription,
} from '../server/kidsPushStore';
import { createServerApp } from '../../server';

const VALID_SUB = (suffix = 'abc123') => ({
  endpoint: `https://fcm.googleapis.com/fcm/send/token-${suffix}`,
  keys: {
    p256dh: 'BOg5h0Q8N1sR6rW9zX2kP3vT7yU4mN8bV5cX1zA2qW3eR4tY5uI6oP7aS8dF9gH',
    auth: 'aBcDeFgHiJkLmNoPqRsTuVwX',
  },
});

describe('kidsPushStore security and persistence', () => {
  const tempDirs: string[] = [];
  const servers: Server[] = [];

  function makeTempDir() {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bayan-push-test-'));
    tempDirs.push(dir);
    return dir;
  }

  afterEach(async () => {
    while (servers.length > 0) {
      const srv = servers.pop();
      await new Promise<void>((resolve) => srv?.close(() => resolve()));
    }
    while (tempDirs.length > 0) {
      const dir = tempDirs.pop();
      if (dir) fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('strictly allows only HTTPS push endpoints on known browser push hosts', () => {
    expect(isValidPushEndpoint('https://fcm.googleapis.com/fcm/send/abc')).toBe(true);
    expect(isValidPushEndpoint('https://updates.push.services.mozilla.com/wpush/v2/abc')).toBe(true);
    expect(isValidPushEndpoint('https://web.push.apple.com/QAbc123')).toBe(true);

    // Rejected endpoints
    expect(isValidPushEndpoint('http://fcm.googleapis.com/fcm/send/abc')).toBe(false);
    expect(isValidPushEndpoint('https://localhost/push')).toBe(false);
    expect(isValidPushEndpoint('https://127.0.0.1/push')).toBe(false);
    expect(isValidPushEndpoint('https://169.254.169.254/latest/meta-data')).toBe(false);
    expect(isValidPushEndpoint('https://10.0.0.5/push')).toBe(false);
    expect(isValidPushEndpoint('https://evil.example.com/hook')).toBe(false);
    expect(isValidPushEndpoint('https://user:pass@fcm.googleapis.com/fcm/send/abc')).toBe(false);
    expect(isValidPushEndpoint('https://fcm.googleapis.com:8443/fcm/send/abc')).toBe(false);
  });

  it('validates subscription keys and rejects malformed payloads', () => {
    expect(sanitizePushSubscription(VALID_SUB())).not.toBeNull();
    expect(sanitizePushSubscription({ endpoint: 'https://fcm.googleapis.com/x', keys: { p256dh: 'short', auth: 'short' } })).toBeNull();
    expect(sanitizePushSubscription({ endpoint: 'https://evil.com/x', keys: VALID_SUB().keys })).toBeNull();
  });

  it('persists role-scoped subscriptions and prunes 410 Gone endpoints automatically', async () => {
    const dir = makeTempDir();
    const calls: Array<{ endpoint: string; payload: { title: string; body: string; url: string } }> = [];

    const store = createKidsPushStore(dir, {
      sendAdapter: async (sub, rawPayload) => {
        if (sub.endpoint.endsWith('stale')) {
          const err = Object.assign(new Error('Gone'), { statusCode: 410 });
          throw err;
        }
        calls.push({ endpoint: sub.endpoint, payload: JSON.parse(rawPayload) });
      },
    });

    const pub = store.getPublicKey();
    expect(typeof pub).toBe('string');
    expect(pub.length).toBeGreaterThan(20);

    expect(
      store.upsertSubscription({ circleCode: '123456', role: 'supervisor', subscription: VALID_SUB('live') })
    ).toEqual({ ok: true, count: 1 });
    expect(
      store.upsertSubscription({ circleCode: '123456', role: 'supervisor', subscription: VALID_SUB('stale') })
    ).toEqual({ ok: true, count: 2 });

    const res = await store.notifyTarget(
      '123456',
      { role: 'supervisor' },
      { title: 'تسميع جديد', body: 'اختبار', url: '//evil.example.com/phish' }
    );
    expect(res).toEqual({ sent: 1, failed: 1, pruned: 1 });
    expect(calls[0].payload.url).toBe('/'); // Protocol-relative external URL sanitized

    // Reload from disk and verify stale endpoint was pruned
    const reloaded = createKidsPushStore(dir, {
      sendAdapter: async () => {},
    });
    const res2 = await reloaded.notifyTarget(
      '123456',
      { role: 'supervisor' },
      { title: 'ثانٍ', body: 'اختبار', url: '/?tab=kids' }
    );
    expect(res2.sent).toBe(1);
    expect(res2.pruned).toBe(0);
  });

  it('enforces capability auth on push routes and dispatches circle notifications', async () => {
    const dir = makeTempDir();
    const sentEvents: Array<{ endpoint: string; title: string; body: string }> = [];

    const app = createServerApp({
      khatmaDataDir: dir,
      kidsCircleFilePath: path.join(dir, 'kids_circles.json'),
      pushSendAdapter: async (sub, rawPayload) => {
        const parsed = JSON.parse(rawPayload) as { title: string; body: string };
        sentEvents.push({ endpoint: sub.endpoint, title: parsed.title, body: parsed.body });
      },
      transcribeAudio: async () => ({ ok: false, status: 503, error: 'unavailable' }),
    });

    const server = await new Promise<Server>((resolve) => {
      const s = app.listen(0, '127.0.0.1', () => resolve(s));
    });
    servers.push(server);
    const addr = server.address();
    const port = typeof addr === 'object' && addr ? addr.port : 0;
    const baseUrl = `http://127.0.0.1:${port}`;

    // 1. Public VAPID key route works
    const keyRes = await fetch(`${baseUrl}/api/kids-circle/push/vapid-public-key`);
    expect(keyRes.status).toBe(200);
    const keyJson = (await keyRes.json()) as { publicKey: string };
    expect(keyJson.publicKey.length).toBeGreaterThan(20);

    // 2. Create circle & join child
    const createRes = await fetch(`${baseUrl}/api/kids-circle/create`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ title: 'حلقة الإتقان', supervisorName: 'أ. خالد' }),
    });
    const circle = (await createRes.json()) as { circleCode: string; adminKey: string };

    const joinRes = await fetch(`${baseUrl}/api/kids-circle/${circle.circleCode}/join`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        name: 'عمر',
        avatarId: 'star',
        initialWird: { surahNumber: 112, startAyah: 1, endAyah: 4, repeatCount: 3 },
      }),
    });
    const joined = (await joinRes.json()) as { member: { kidId: string }; kidToken: string };

    // 3. Unauthorized subscribe rejected
    const unauthRes = await fetch(`${baseUrl}/api/kids-circle/${circle.circleCode}/push/subscribe`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ role: 'supervisor', subscription: VALID_SUB('sup1') }),
    });
    expect(unauthRes.status).toBe(403);

    // 4. Authorized supervisor & kid subscribe
    const supSubRes = await fetch(`${baseUrl}/api/kids-circle/${circle.circleCode}/push/subscribe`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-admin-key': circle.adminKey },
      body: JSON.stringify({ role: 'supervisor', subscription: VALID_SUB('sup1') }),
    });
    expect(supSubRes.status).toBe(201);

    const kidSubRes = await fetch(`${baseUrl}/api/kids-circle/${circle.circleCode}/push/subscribe`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-kid-token': joined.kidToken },
      body: JSON.stringify({
        role: 'kid',
        kidId: joined.member.kidId,
        subscription: VALID_SUB('kid1'),
      }),
    });
    expect(kidSubRes.status).toBe(201);

    // 5. Supervisor updates Wird -> notifies child
    const wirdRes = await fetch(`${baseUrl}/api/kids-circle/${circle.circleCode}/wird`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-admin-key': circle.adminKey },
      body: JSON.stringify({
        kidId: joined.member.kidId,
        wird: { surahNumber: 114, startAyah: 1, endAyah: 3, repeatCount: 5 },
      }),
    });
    expect(wirdRes.status).toBe(200);

    // 6. Child submits voice recitation -> notifies supervisor
    const fakeAudio = `data:audio/webm;base64,${Buffer.alloc(128, 7).toString('base64')}`;
    const subRes = await fetch(`${baseUrl}/api/kids-circle/${circle.circleCode}/submissions`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-kid-token': joined.kidToken },
      body: JSON.stringify({
        kidId: joined.member.kidId,
        surahNumber: 114,
        ayahNumber: 1,
        audioDataUrl: fakeAudio,
        mimeType: 'audio/webm',
        durationSec: 6,
      }),
    });
    expect(subRes.status).toBe(201);
    const createdSub = (await subRes.json()) as { submission: { id: string } };

    // 7. Supervisor approves submission -> notifies child
    const reviewRes = await fetch(
      `${baseUrl}/api/kids-circle/${circle.circleCode}/submissions/${createdSub.submission.id}/review`,
      {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-admin-key': circle.adminKey },
        body: JSON.stringify({ decision: 'approved', feedbackText: 'تلاوة رائعة!' }),
      }
    );
    expect(reviewRes.status).toBe(200);

    // Wait briefly for fire-and-forget dispatch promises
    await new Promise((r) => setTimeout(r, 80));

    expect(sentEvents.some((e) => e.endpoint.endsWith('kid1') && e.title.includes('ورد جديد'))).toBe(true);
    expect(sentEvents.some((e) => e.endpoint.endsWith('sup1') && e.title.includes('تسميع جديد'))).toBe(true);
    expect(sentEvents.some((e) => e.endpoint.endsWith('kid1') && e.title.includes('تم اعتماد'))).toBe(true);

    // 8. Unsubscribe removes supervisor endpoint cleanly
    const unsubRes = await fetch(`${baseUrl}/api/kids-circle/${circle.circleCode}/push/unsubscribe`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-admin-key': circle.adminKey },
      body: JSON.stringify({ role: 'supervisor', endpoint: VALID_SUB('sup1').endpoint }),
    });
    expect(unsubRes.status).toBe(200);
    expect((await unsubRes.json()).removed).toBe(true);
  });
});
