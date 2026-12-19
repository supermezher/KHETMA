import fs from 'fs';
import path from 'path';
import * as webPushNs from 'web-push';
import type { PushSubscription } from 'web-push';

const webPush = (
  (webPushNs as unknown as { default?: typeof webPushNs }).default ?? webPushNs
) as typeof webPushNs;

export type KidsPushRole = 'supervisor' | 'kid';

export interface StoredPushSubscription {
  endpoint: string;
  keys: {
    p256dh: string;
    auth: string;
  };
  createdAt: string;
}

interface CirclePushBucket {
  supervisors: StoredPushSubscription[];
  kids: Record<string, StoredPushSubscription[]>;
}

interface PushDatabaseFile {
  version: 1;
  circles: Record<string, CirclePushBucket>;
}

export interface KidsPushNotificationPayload {
  title: string;
  body: string;
  url: string;
  tag?: string;
}

export type PushSendAdapter = (
  subscription: PushSubscription,
  payload: string
) => Promise<unknown>;

const MAX_SUPERVISOR_SUBS_PER_CIRCLE = 15;
const MAX_KID_SUBS_PER_CHILD = 10;
const MAX_PUSH_CIRCLES = 500;
const MAX_ENDPOINT_LENGTH = 1024;
const BASE64URL_KEY_RE = /^[A-Za-z0-9_-]{16,256}={0,2}$/;

const ALLOWED_PUSH_HOST_SUFFIXES = [
  'fcm.googleapis.com',
  'android.googleapis.com',
  'googleapis.com',
  'push.services.mozilla.com',
  'push.apple.com',
  'notify.windows.com',
  'push.samsung.com',
  'push.opera.com',
];

function isIpLiteralHost(hostname: string): boolean {
  const clean = hostname.replace(/^\[|\]$/g, '');
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(clean)) return true;
  if (clean.includes(':')) return true;
  return false;
}

export function isValidPushEndpoint(rawEndpoint: unknown): rawEndpoint is string {
  if (typeof rawEndpoint !== 'string') return false;
  const trimmed = rawEndpoint.trim();
  if (!trimmed || trimmed.length > MAX_ENDPOINT_LENGTH) return false;

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return false;
  }

  if (parsed.protocol !== 'https:') return false;
  if (parsed.username || parsed.password) return false;
  if (parsed.port && parsed.port !== '443') return false;

  const host = parsed.hostname.toLowerCase();
  if (!host || host === 'localhost' || isIpLiteralHost(host)) return false;

  return ALLOWED_PUSH_HOST_SUFFIXES.some(
    (allowed) => host === allowed || host.endsWith(`.${allowed}`)
  );
}

export function sanitizePushSubscription(
  raw: unknown
): StoredPushSubscription | null {
  if (!raw || typeof raw !== 'object') return null;
  const rec = raw as Record<string, unknown>;
  if (!isValidPushEndpoint(rec.endpoint)) return null;

  const keysRaw = rec.keys;
  if (!keysRaw || typeof keysRaw !== 'object') return null;
  const keys = keysRaw as Record<string, unknown>;
  const p256dh = typeof keys.p256dh === 'string' ? keys.p256dh.trim() : '';
  const auth = typeof keys.auth === 'string' ? keys.auth.trim() : '';

  if (!BASE64URL_KEY_RE.test(p256dh) || !BASE64URL_KEY_RE.test(auth)) {
    return null;
  }

  return {
    endpoint: rec.endpoint.trim(),
    keys: { p256dh, auth },
    createdAt: new Date().toISOString(),
  };
}

function sanitizeRelativeNotificationUrl(rawUrl: string): string {
  if (typeof rawUrl !== 'string') return '/';
  const trimmed = rawUrl.trim();
  if (!trimmed.startsWith('/') || trimmed.startsWith('//')) return '/';
  return trimmed.slice(0, 240);
}

function writeJsonAtomic(filePath: string, payload: unknown, mode?: number): void {
  const dir = path.dirname(filePath);
  fs.mkdirSync(dir, { recursive: true });
  const tmpPath = `${filePath}.${process.pid}.${Date.now()}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(payload, null, 2), {
    encoding: 'utf8',
    mode,
  });
  fs.renameSync(tmpPath, filePath);
}

interface VapidKeyPair {
  publicKey: string;
  privateKey: string;
  subject: string;
}

function loadOrCreateVapidKeys(dataDir: string): VapidKeyPair {
  const envPublic = process.env.VAPID_PUBLIC_KEY?.trim();
  const envPrivate = process.env.VAPID_PRIVATE_KEY?.trim();
  const envSubject = process.env.VAPID_SUBJECT?.trim() || 'mailto:admin@bayan-quran.app';

  if (envPublic && envPrivate) {
    return {
      publicKey: envPublic,
      privateKey: envPrivate,
      subject: envSubject,
    };
  }

  const keyFile = path.resolve(dataDir, 'vapid_keys.json');
  try {
    if (fs.existsSync(keyFile)) {
      const parsed = JSON.parse(fs.readFileSync(keyFile, 'utf8')) as Partial<VapidKeyPair>;
      if (
        typeof parsed.publicKey === 'string' &&
        parsed.publicKey.length > 20 &&
        typeof parsed.privateKey === 'string' &&
        parsed.privateKey.length > 20
      ) {
        return {
          publicKey: parsed.publicKey,
          privateKey: parsed.privateKey,
          subject: envSubject,
        };
      }
    }
  } catch {
    // Regenerate below if unreadable
  }

  const generated = webPush.generateVAPIDKeys();
  const pair: VapidKeyPair = {
    publicKey: generated.publicKey,
    privateKey: generated.privateKey,
    subject: envSubject,
  };
  try {
    writeJsonAtomic(keyFile, pair, 0o600);
  } catch (err) {
    console.warn('[kidsPushStore] Failed to persist generated VAPID keys:', err);
  }
  return pair;
}

export function createKidsPushStore(
  dataDir = path.resolve(process.cwd(), 'data'),
  options?: { sendAdapter?: PushSendAdapter }
) {
  const resolvedDir = path.resolve(dataDir);
  const subsFile = path.resolve(resolvedDir, 'kids_push_subscriptions.json');
  const vapidKeys = loadOrCreateVapidKeys(resolvedDir);

  if (!options?.sendAdapter) {
    webPush.setVapidDetails(vapidKeys.subject, vapidKeys.publicKey, vapidKeys.privateKey);
  }

  const circles = new Map<string, CirclePushBucket>();

  function loadFromDisk(): void {
    try {
      if (!fs.existsSync(subsFile)) return;
      const parsed = JSON.parse(fs.readFileSync(subsFile, 'utf8')) as Partial<PushDatabaseFile>;
      if (!parsed || typeof parsed.circles !== 'object' || !parsed.circles) return;

      for (const [code, bucket] of Object.entries(parsed.circles)) {
        if (!/^\d{6}$/.test(code) || !bucket || typeof bucket !== 'object') continue;
        const supervisors = Array.isArray(bucket.supervisors)
          ? bucket.supervisors
              .map((s) => sanitizePushSubscription(s))
              .filter((s): s is StoredPushSubscription => Boolean(s))
              .slice(-MAX_SUPERVISOR_SUBS_PER_CIRCLE)
          : [];
        const kids: Record<string, StoredPushSubscription[]> = {};
        if (bucket.kids && typeof bucket.kids === 'object') {
          for (const [kidId, list] of Object.entries(bucket.kids)) {
            if (!kidId.trim() || !Array.isArray(list)) continue;
            const validList = list
              .map((s) => sanitizePushSubscription(s))
              .filter((s): s is StoredPushSubscription => Boolean(s))
              .slice(-MAX_KID_SUBS_PER_CHILD);
            if (validList.length > 0) {
              kids[kidId] = validList;
            }
          }
        }
        if (supervisors.length > 0 || Object.keys(kids).length > 0) {
          circles.set(code, { supervisors, kids });
        }
      }
    } catch (err) {
      console.warn('[kidsPushStore] Failed to load push subscriptions:', err);
    }
  }

  function saveToDisk(): void {
    // Enforce cap to prevent unbounded disk growth
    while (circles.size > MAX_PUSH_CIRCLES) {
      const oldestKey = circles.keys().next().value;
      if (!oldestKey) break;
      circles.delete(oldestKey);
    }
    const obj: Record<string, CirclePushBucket> = {};
    for (const [code, bucket] of circles.entries()) {
      obj[code] = bucket;
    }
    const payload: PushDatabaseFile = { version: 1, circles: obj };
    writeJsonAtomic(subsFile, payload, 0o600);
  }

  loadFromDisk();

  function getOrCreateBucket(circleCode: string): CirclePushBucket {
    const existing = circles.get(circleCode);
    if (existing) return existing;
    const created: CirclePushBucket = { supervisors: [], kids: {} };
    circles.set(circleCode, created);
    return created;
  }

  function getPublicKey(): string {
    return vapidKeys.publicKey;
  }

  function upsertSubscription(params: {
    circleCode: string;
    role: KidsPushRole;
    kidId?: string;
    subscription: unknown;
  }): { ok: true; count: number } | { ok: false; error: string } {
    if (!/^\d{6}$/.test(params.circleCode)) {
      return { ok: false, error: 'كود الحلقة غير صالح' };
    }
    const clean = sanitizePushSubscription(params.subscription);
    if (!clean) {
      return { ok: false, error: 'بيانات اشتراك الإشعارات غير صالحة' };
    }

    const bucket = getOrCreateBucket(params.circleCode);
    if (params.role === 'supervisor') {
      const filtered = bucket.supervisors.filter((s) => s.endpoint !== clean.endpoint);
      filtered.push(clean);
      bucket.supervisors = filtered.slice(-MAX_SUPERVISOR_SUBS_PER_CIRCLE);
      saveToDisk();
      return { ok: true, count: bucket.supervisors.length };
    }

    const kidId = typeof params.kidId === 'string' ? params.kidId.trim() : '';
    if (!kidId) {
      return { ok: false, error: 'معرف الطفل مطلوب للاشتراك' };
    }
    const existingList = bucket.kids[kidId] || [];
    const filtered = existingList.filter((s) => s.endpoint !== clean.endpoint);
    filtered.push(clean);
    bucket.kids[kidId] = filtered.slice(-MAX_KID_SUBS_PER_CHILD);
    saveToDisk();
    return { ok: true, count: bucket.kids[kidId].length };
  }

  function removeSubscription(params: {
    circleCode: string;
    role: KidsPushRole;
    kidId?: string;
    endpoint: unknown;
  }): { ok: true; removed: boolean } {
    const endpoint = typeof params.endpoint === 'string' ? params.endpoint.trim() : '';
    const bucket = circles.get(params.circleCode);
    if (!bucket || !endpoint) {
      return { ok: true, removed: false };
    }

    let removed = false;
    if (params.role === 'supervisor') {
      const before = bucket.supervisors.length;
      bucket.supervisors = bucket.supervisors.filter((s) => s.endpoint !== endpoint);
      removed = bucket.supervisors.length !== before;
    } else if (typeof params.kidId === 'string' && params.kidId.trim()) {
      const kidId = params.kidId.trim();
      const list = bucket.kids[kidId] || [];
      const next = list.filter((s) => s.endpoint !== endpoint);
      if (next.length !== list.length) {
        removed = true;
        if (next.length === 0) {
          delete bucket.kids[kidId];
        } else {
          bucket.kids[kidId] = next;
        }
      }
    }

    if (removed) {
      if (bucket.supervisors.length === 0 && Object.keys(bucket.kids).length === 0) {
        circles.delete(params.circleCode);
      }
      saveToDisk();
    }
    return { ok: true, removed };
  }

  async function notifyTarget(
    circleCode: string,
    target: { role: 'supervisor' } | { role: 'kid'; kidId: string },
    payload: KidsPushNotificationPayload
  ): Promise<{ sent: number; failed: number; pruned: number }> {
    const bucket = circles.get(circleCode);
    if (!bucket) return { sent: 0, failed: 0, pruned: 0 };

    const recipients =
      target.role === 'supervisor'
        ? bucket.supervisors.slice()
        : (bucket.kids[target.kidId] || []).slice();

    if (recipients.length === 0) return { sent: 0, failed: 0, pruned: 0 };

    const encodedPayload = JSON.stringify({
      title: String(payload.title || 'بيان للقرآن').slice(0, 120),
      body: String(payload.body || '').slice(0, 240),
      url: sanitizeRelativeNotificationUrl(payload.url),
      tag: payload.tag ? String(payload.tag).slice(0, 80) : undefined,
    });

    const sender: PushSendAdapter =
      options?.sendAdapter ??
      ((sub, body) =>
        webPush.sendNotification(sub, body, {
          TTL: 60 * 60 * 12,
          urgency: 'normal',
        }));

    let sent = 0;
    let failed = 0;
    const deadEndpoints: string[] = [];

    await Promise.all(
      recipients.map(async (sub) => {
        try {
          await sender({ endpoint: sub.endpoint, keys: sub.keys }, encodedPayload);
          sent += 1;
        } catch (err: unknown) {
          failed += 1;
          const status = Number((err as { statusCode?: unknown })?.statusCode || 0);
          if (status === 404 || status === 410) {
            deadEndpoints.push(sub.endpoint);
          }
        }
      })
    );

    if (deadEndpoints.length > 0) {
      for (const ep of deadEndpoints) {
        removeSubscription({
          circleCode,
          role: target.role,
          kidId: target.role === 'kid' ? target.kidId : undefined,
          endpoint: ep,
        });
      }
    }

    return { sent, failed, pruned: deadEndpoints.length };
  }

  function removeKidSubscriptions(circleCode: string, kidId: string): { removedCount: number } {
    const bucket = circles.get(circleCode);
    const cleanKidId = typeof kidId === 'string' ? kidId.trim() : '';
    if (!bucket || !cleanKidId || !bucket.kids[cleanKidId]) {
      return { removedCount: 0 };
    }
    const removedCount = bucket.kids[cleanKidId].length;
    delete bucket.kids[cleanKidId];
    if (bucket.supervisors.length === 0 && Object.keys(bucket.kids).length === 0) {
      circles.delete(circleCode);
    }
    saveToDisk();
    return { removedCount };
  }

  return {
    getPublicKey,
    upsertSubscription,
    removeSubscription,
    removeKidSubscriptions,
    notifyTarget,
  };
}
