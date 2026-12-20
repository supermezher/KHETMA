export interface QueuedKidVoiceSubmission {
  id: string;
  circleCode: string;
  kidId: string;
  surahNumber: number;
  ayahNumber: number;
  endAyahNumber?: number;
  expectedAyahText?: string;
  audioDataUrl: string;
  mimeType: string;
  durationSec: number;
  createdAt: string;
  attempts: number;
  lastError?: string;
}

export interface EnqueueOfflineSubmissionInput {
  circleCode: string;
  kidId: string;
  surahNumber: number;
  ayahNumber: number;
  endAyahNumber?: number;
  expectedAyahText?: string;
  audioDataUrl: string;
  mimeType: string;
  durationSec: number;
}

export const MAX_OFFLINE_QUEUE_ITEMS = 12;
const MAX_QUEUED_AUDIO_CHARS = 1_550_000;
const DB_NAME = 'bayan_kids_offline_queue_v1';
const DB_VERSION = 1;
const STORE_NAME = 'pending_submissions';

const memoryFallback = new Map<string, QueuedKidVoiceSubmission>();

function hasIndexedDb(): boolean {
  return typeof indexedDB !== 'undefined' && indexedDB !== null;
}

function openQueueDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        const store = db.createObjectStore(STORE_NAME, { keyPath: 'id' });
        store.createIndex('circleKid', ['circleCode', 'kidId'], { unique: false });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('Failed to open offline queue database'));
  });
}

async function readAllRaw(): Promise<QueuedKidVoiceSubmission[]> {
  if (!hasIndexedDb()) {
    return Array.from(memoryFallback.values());
  }
  try {
    const db = await openQueueDb();
    try {
      return await new Promise<QueuedKidVoiceSubmission[]>((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readonly');
        const store = tx.objectStore(STORE_NAME);
        const req = store.getAll();
        req.onsuccess = () =>
          resolve(Array.isArray(req.result) ? (req.result as QueuedKidVoiceSubmission[]) : []);
        req.onerror = () => reject(req.error);
      });
    } finally {
      db.close();
    }
  } catch {
    return Array.from(memoryFallback.values());
  }
}

async function putRaw(item: QueuedKidVoiceSubmission): Promise<void> {
  if (!hasIndexedDb()) {
    memoryFallback.set(item.id, item);
    return;
  }
  try {
    const db = await openQueueDb();
    try {
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        tx.objectStore(STORE_NAME).put(item);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
    } finally {
      db.close();
    }
  } catch {
    memoryFallback.set(item.id, item);
  }
}

async function deleteRaw(id: string): Promise<void> {
  memoryFallback.delete(id);
  if (!hasIndexedDb()) return;
  try {
    const db = await openQueueDb();
    try {
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        tx.objectStore(STORE_NAME).delete(id);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
    } finally {
      db.close();
    }
  } catch {
    // Ignore deletion errors
  }
}

function generateQueueId(): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return `qsub_${Date.now()}_${rand}`;
}

export function isLikelyOfflineOrTransientError(err: unknown, isOnline = true): boolean {
  if (!isOnline) return true;
  if (!err || typeof err !== 'object') return false;
  const status = (err as { status?: unknown }).status;
  if (typeof status === 'number') {
    return status === 0 || status === 408 || status === 429 || status >= 500;
  }
  const name = String((err as { name?: unknown }).name || '');
  const message = String((err as { message?: unknown }).message || '').toLowerCase();
  if (name === 'AbortError' || name === 'TypeError') return true;
  return (
    message.includes('failed to fetch') ||
    message.includes('network') ||
    message.includes('offline') ||
    message.includes('timeout') ||
    message.includes('connection')
  );
}

export async function listOfflineSubmissions(filter?: {
  circleCode?: string;
  kidId?: string;
}): Promise<QueuedKidVoiceSubmission[]> {
  const all = await readAllRaw();
  const filtered = all.filter((item) => {
    if (filter?.circleCode && item.circleCode !== filter.circleCode) return false;
    if (filter?.kidId && item.kidId !== filter.kidId) return false;
    return true;
  });
  return filtered.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}

export async function enqueueOfflineSubmission(
  input: EnqueueOfflineSubmissionInput
): Promise<{ ok: true; item: QueuedKidVoiceSubmission } | { ok: false; error: string }> {
  if (!/^\d{6}$/.test(input.circleCode) || !input.kidId.trim()) {
    return { ok: false, error: 'بيانات ربط الحلقة غير صالحة للحفظ المؤقت.' };
  }
  if (!input.audioDataUrl.startsWith('data:audio/') || input.audioDataUrl.length > MAX_QUEUED_AUDIO_CHARS) {
    return { ok: false, error: 'حجم أو صيغة التسجيل غير صالحة للحفظ المؤقت.' };
  }

  const existing = await listOfflineSubmissions();
  if (existing.length >= MAX_OFFLINE_QUEUE_ITEMS) {
    return {
      ok: false,
      error: `وصلت قائمة الانتظار إلى الحد الأقصى (${MAX_OFFLINE_QUEUE_ITEMS} تسجيلات). يرجى الاتصال بالإنترنت لإرسالها أولاً.`,
    };
  }

  const item: QueuedKidVoiceSubmission = {
    id: generateQueueId(),
    circleCode: input.circleCode,
    kidId: input.kidId.trim(),
    surahNumber: input.surahNumber,
    ayahNumber: input.ayahNumber,
    ...(input.endAyahNumber ? { endAyahNumber: input.endAyahNumber } : {}),
    ...(input.expectedAyahText ? { expectedAyahText: input.expectedAyahText.slice(0, 1500) } : {}),
    audioDataUrl: input.audioDataUrl,
    mimeType: input.mimeType || 'audio/webm',
    durationSec: Math.max(1, Math.min(180, Math.round(input.durationSec || 5))),
    createdAt: new Date().toISOString(),
    attempts: 0,
  };

  await putRaw(item);
  return { ok: true, item };
}

export async function removeOfflineSubmission(id: string): Promise<void> {
  if (!id) return;
  await deleteRaw(id);
}

export async function clearOfflineSubmissionsForKid(
  circleCode: string,
  kidId: string
): Promise<number> {
  const matches = await listOfflineSubmissions({ circleCode, kidId });
  for (const item of matches) {
    await deleteRaw(item.id);
  }
  return matches.length;
}

export async function clearAllOfflineSubmissions(): Promise<number> {
  const all = await listOfflineSubmissions();
  for (const item of all) {
    await deleteRaw(item.id);
  }
  return all.length;
}

export async function flushOfflineQueueForKid<TSubmitted>(params: {
  circleCode: string;
  kidId: string;
  kidToken: string;
  isOnline?: boolean;
  submitFn: (
    circleCode: string,
    kidId: string,
    kidToken: string,
    payload: {
      surahNumber: number;
      ayahNumber: number;
      endAyahNumber?: number;
      expectedAyahText?: string;
      audioDataUrl: string;
      mimeType: string;
      durationSec: number;
    }
  ) => Promise<{ submission: TSubmitted }>;
}): Promise<{
  synced: TSubmitted[];
  remaining: QueuedKidVoiceSubmission[];
  droppedPermanent: number;
  lastError?: string;
}> {
  const online = params.isOnline ?? (typeof navigator !== 'undefined' ? navigator.onLine : true);
  const queue = await listOfflineSubmissions({
    circleCode: params.circleCode,
    kidId: params.kidId,
  });
  if (!online || queue.length === 0) {
    return { synced: [], remaining: queue, droppedPermanent: 0 };
  }

  const synced: TSubmitted[] = [];
  let droppedPermanent = 0;
  let lastError: string | undefined;

  for (const item of queue) {
    try {
      const res = await params.submitFn(params.circleCode, params.kidId, params.kidToken, {
        surahNumber: item.surahNumber,
        ayahNumber: item.ayahNumber,
        endAyahNumber: item.endAyahNumber,
        expectedAyahText: item.expectedAyahText,
        audioDataUrl: item.audioDataUrl,
        mimeType: item.mimeType,
        durationSec: item.durationSec,
      });
      await deleteRaw(item.id);
      synced.push(res.submission);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'تعذر مزامنة التسجيل الصوتي';
      lastError = msg;

      if (isLikelyOfflineOrTransientError(err, true)) {
        const updated: QueuedKidVoiceSubmission = {
          ...item,
          attempts: item.attempts + 1,
          lastError: msg,
        };
        await putRaw(updated);
        // Stop draining further items until network/server recovers
        break;
      }

      // Permanent 4xx error (e.g., invalid audio / revoked circle / 404)
      await deleteRaw(item.id);
      droppedPermanent += 1;
    }
  }

  const remaining = await listOfflineSubmissions({
    circleCode: params.circleCode,
    kidId: params.kidId,
  });
  return { synced, remaining, droppedPermanent, lastError };
}
