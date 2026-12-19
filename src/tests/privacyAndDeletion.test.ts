import fs from 'fs';
import os from 'os';
import path from 'path';
import type { Server } from 'http';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createServerApp } from '../../server';
import {
  clearAllLocalBayanData,
  collectBayanLocalStorageSnapshot,
  getParentAudioConsentRecord,
  grantParentAudioConsent,
  hasParentAudioConsent,
  revokeParentAudioConsent,
} from '../utils/privacyConsent';

const TINY_WAV_BYTES = Buffer.alloc(64, 1);
const TINY_AUDIO_DATA_URL = `data:audio/webm;base64,${TINY_WAV_BYTES.toString('base64')}`;

const VALID_PUSH_SUB = (suffix: string) => ({
  endpoint: `https://fcm.googleapis.com/fcm/send/privacy-${suffix}`,
  keys: {
    p256dh: 'BOg5h0Q8N1sR6rW9zX2kP3vT7yU4mN8bV5cX1zA2qW3eR4tY5uI6oP7aS8dF9gH',
    auth: 'aBcDeFgHiJkLmNoPqRsTuVwX',
  },
});

describe('privacyConsent local helpers', () => {
  const storageMap = new Map<string, string>();
  const origWindow = globalThis.window;

  beforeEach(() => {
    storageMap.clear();
    const fakeLocalStorage = {
      get length() {
        return storageMap.size;
      },
      key(index: number) {
        return Array.from(storageMap.keys())[index] ?? null;
      },
      getItem(key: string) {
        return storageMap.get(key) ?? null;
      },
      setItem(key: string, value: string) {
        storageMap.set(key, value);
      },
      removeItem(key: string) {
        storageMap.delete(key);
      },
      clear() {
        storageMap.clear();
      },
    };
    Object.defineProperty(globalThis, 'window', {
      configurable: true,
      value: { localStorage: fakeLocalStorage },
    });
    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      value: fakeLocalStorage,
    });
  });

  afterEach(() => {
    Object.defineProperty(globalThis, 'window', {
      configurable: true,
      value: origWindow,
    });
  });

  it('tracks explicit parent audio consent grant and revocation', () => {
    expect(hasParentAudioConsent()).toBe(false);
    expect(getParentAudioConsentRecord()).toBeNull();

    const granted = grantParentAudioConsent();
    expect(granted.granted).toBe(true);
    expect(hasParentAudioConsent()).toBe(true);
    expect(getParentAudioConsentRecord()?.grantedAt).toBe(granted.grantedAt);

    revokeParentAudioConsent();
    expect(hasParentAudioConsent()).toBe(false);
  });

  it('redacts secret keys and omits supervisor key maps during export', () => {
    window.localStorage.setItem(
      'bayan_kids_supervisor_circle_v1',
      JSON.stringify({ circleCode: '123456', adminKey: 'super-secret-admin-key', title: 'حلقة' })
    );
    window.localStorage.setItem(
      'bayan_kids_supervisor_keys_v1',
      JSON.stringify({ '123456': 'super-secret-admin-key' })
    );
    window.localStorage.setItem(
      'bayan_kids_profiles_v1',
      JSON.stringify([{ name: 'عمر', remoteLink: { circleCode: '123456', kidToken: 'kid-secret-123' } }])
    );
    window.localStorage.setItem('unrelated_app_key', 'keep-me');

    const snapshot = collectBayanLocalStorageSnapshot();
    expect(snapshot.redactedKeys).toContain('bayan_kids_supervisor_keys_v1');
    expect(snapshot.data.bayan_kids_supervisor_keys_v1).toBeUndefined();
    expect(snapshot.data.unrelated_app_key).toBeUndefined();

    const serialized = JSON.stringify(snapshot);
    expect(serialized).not.toContain('super-secret-admin-key');
    expect(serialized).not.toContain('kid-secret-123');
    expect(serialized).toContain('[REDACTED]');

    const removed = clearAllLocalBayanData();
    expect(removed).toBe(3);
    expect(window.localStorage.getItem('unrelated_app_key')).toBe('keep-me');
  });
});

describe('Kids circle audio and child data deletion routes', () => {
  const tempDirs: string[] = [];
  const servers: Server[] = [];

  async function startTestServer() {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bayan-privacy-test-'));
    tempDirs.push(dir);
    const app = createServerApp({
      khatmaDataDir: dir,
      kidsCircleFilePath: path.join(dir, 'kids_circles.json'),
      pushSendAdapter: async () => {},
    });
    const server = await new Promise<Server>((resolve) => {
      const s = app.listen(0, '127.0.0.1', () => resolve(s));
    });
    servers.push(server);
    const addr = server.address();
    const port = typeof addr === 'object' && addr ? addr.port : 0;
    return { baseUrl: `http://127.0.0.1:${port}`, dataDir: dir };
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

  it('enforces capability auth and removes binary audio files and push subs on delete', async () => {
    const { baseUrl, dataDir } = await startTestServer();

    // Create circle
    const createRes = await fetch(`${baseUrl}/api/kids-circle/create`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: 'حلقة النور', supervisorName: 'أحمد' }),
    });
    const created = (await createRes.json()) as {
      circleCode: string;
      adminKey: string;
    };
    expect(createRes.status).toBe(201);

    // Join two children
    const joinKidA = (await (
      await fetch(`${baseUrl}/api/kids-circle/${created.circleCode}/join`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: 'يوسف', avatarId: 'star' }),
      })
    ).json()) as { member: { kidId: string }; kidToken: string };

    const joinKidB = (await (
      await fetch(`${baseUrl}/api/kids-circle/${created.circleCode}/join`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: 'سارة', avatarId: 'moon' }),
      })
    ).json()) as { member: { kidId: string }; kidToken: string };

    // Subscribe Kid A to push
    const subPushRes = await fetch(`${baseUrl}/api/kids-circle/${created.circleCode}/push/subscribe`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-kid-token': joinKidA.kidToken },
      body: JSON.stringify({
        role: 'kid',
        kidId: joinKidA.member.kidId,
        subscription: VALID_PUSH_SUB('kida'),
      }),
    });
    expect(subPushRes.status).toBe(201);

    // Submit 2 clips for Kid A and 1 clip for Kid B
    const submitClip = async (kidId: string, kidToken: string) =>
      (await (
        await fetch(`${baseUrl}/api/kids-circle/${created.circleCode}/submissions`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'x-kid-token': kidToken },
          body: JSON.stringify({
            kidId,
            kidToken,
            surahNumber: 112,
            ayahNumber: 1,
            audioDataUrl: TINY_AUDIO_DATA_URL,
            durationSec: 4,
          }),
        })
      ).json()) as { submission: { id: string; audioId: string } };

    const clipA1 = await submitClip(joinKidA.member.kidId, joinKidA.kidToken);
    const clipA2 = await submitClip(joinKidA.member.kidId, joinKidA.kidToken);
    const clipB1 = await submitClip(joinKidB.member.kidId, joinKidB.kidToken);

    const audioDir = path.join(dataDir, 'kids_audio', created.circleCode);
    expect(fs.existsSync(path.join(audioDir, `${clipA1.submission.audioId}.webm`))).toBe(true);
    expect(fs.existsSync(path.join(audioDir, `${clipA2.submission.audioId}.webm`))).toBe(true);
    expect(fs.existsSync(path.join(audioDir, `${clipB1.submission.audioId}.webm`))).toBe(true);

    // Kid B cannot delete Kid A's submission
    const forbiddenDel = await fetch(
      `${baseUrl}/api/kids-circle/${created.circleCode}/submissions/${clipA1.submission.id}`,
      {
        method: 'DELETE',
        headers: {
          'x-kid-id': joinKidB.member.kidId,
          'x-kid-token': joinKidB.kidToken,
        },
      }
    );
    expect(forbiddenDel.status).toBe(403);

    // Kid A deletes own single submission -> binary audio file removed
    const delA1 = await fetch(
      `${baseUrl}/api/kids-circle/${created.circleCode}/submissions/${clipA1.submission.id}`,
      {
        method: 'DELETE',
        headers: {
          'x-kid-id': joinKidA.member.kidId,
          'x-kid-token': joinKidA.kidToken,
        },
      }
    );
    expect(delA1.status).toBe(200);
    expect((await delA1.json()).audioFilesRemoved).toBe(1);
    expect(fs.existsSync(path.join(audioDir, `${clipA1.submission.audioId}.webm`))).toBe(false);

    // Unauthenticated bulk delete rejected with 403
    const forbiddenBulk = await fetch(
      `${baseUrl}/api/kids-circle/${created.circleCode}/kids/${joinKidA.member.kidId}/data`,
      { method: 'DELETE' }
    );
    expect(forbiddenBulk.status).toBe(403);

    // Supervisor deletes all Kid A data and removes member + push subscriptions
    const delKidAData = await fetch(
      `${baseUrl}/api/kids-circle/${created.circleCode}/kids/${joinKidA.member.kidId}/data?removeMember=true`,
      {
        method: 'DELETE',
        headers: { 'x-admin-key': created.adminKey },
      }
    );
    expect(delKidAData.status).toBe(200);
    const bulkBody = (await delKidAData.json()) as {
      deletedSubmissions: number;
      audioFilesRemoved: number;
      memberRemoved: boolean;
      pushSubscriptionsRemoved: number;
    };
    expect(bulkBody.deletedSubmissions).toBe(1); // clipA2
    expect(bulkBody.audioFilesRemoved).toBe(1);
    expect(bulkBody.memberRemoved).toBe(true);
    expect(bulkBody.pushSubscriptionsRemoved).toBe(1);
    expect(fs.existsSync(path.join(audioDir, `${clipA2.submission.audioId}.webm`))).toBe(false);

    // Kid B's recording remains intact
    expect(fs.existsSync(path.join(audioDir, `${clipB1.submission.audioId}.webm`))).toBe(true);
  });
});
