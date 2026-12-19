import { getDownloadURL, getStorage, ref, uploadBytes } from 'firebase/storage';
import { app } from '../firebase';

const MAX_CLOUD_AUDIO_BYTES = 1_100_000;
const UPLOAD_TIMEOUT_MS = 8500;

const ALLOWED_AUDIO_MIMES: Record<string, string> = {
  'audio/webm': 'webm',
  'audio/ogg': 'ogg',
  'audio/mp4': 'm4a',
  'audio/mpeg': 'mp3',
  'audio/wav': 'wav',
  'audio/aac': 'aac',
};

let storageUnavailableForSession = false;

export function resetCloudMediaAvailabilityForTests(): void {
  storageUnavailableForSession = false;
}

export function normalizeCloudAudioMime(rawMime: string | undefined | null): string {
  const base = (rawMime || '').split(';')[0]?.trim().toLowerCase() || '';
  if (base === 'audio/mp3') return 'audio/mpeg';
  if (base === 'audio/x-wav') return 'audio/wav';
  if (base === 'audio/x-m4a') return 'audio/mp4';
  if (Object.prototype.hasOwnProperty.call(ALLOWED_AUDIO_MIMES, base)) {
    return base;
  }
  return 'audio/webm';
}

export function isHttpsFirebaseOrMediaUrl(url: unknown): url is string {
  if (typeof url !== 'string') return false;
  const trimmed = url.trim();
  return trimmed.startsWith('https://') && trimmed.length <= 1024;
}

export function sanitizeFirestoreAudioMediaUrl(url: unknown): string | undefined {
  if (typeof url !== 'string') return undefined;
  const trimmed = url.trim();
  if (!trimmed || trimmed.length > 512) return undefined;
  if (trimmed.startsWith('data:') || trimmed.startsWith('javascript:')) return undefined;
  if (/^https:\/\/[a-zA-Z0-9.-]+\/.+$/.test(trimmed)) {
    return trimmed;
  }
  if (/^\/api\/kids-circle\/\d{6}\/audio\/[a-zA-Z0-9_-]{8,64}(?:\?.*)?$/.test(trimmed)) {
    // Strip ephemeral query params when persisting canonical internal fallback path
    const baseOnly = trimmed.split('?')[0];
    return baseOnly.length <= 512 ? baseOnly : undefined;
  }
  return undefined;
}

async function resolveAudioBlob(sourceUrl: string, fallbackMime?: string): Promise<{ blob: Blob; mimeType: string } | null> {
  if (!sourceUrl) return null;
  try {
    const res = await fetch(sourceUrl, {
      credentials: 'same-origin',
    });
    if (!res.ok) return null;
    const blob = await res.blob();
    if (blob.size < 24 || blob.size > MAX_CLOUD_AUDIO_BYTES) return null;
    const mimeType = normalizeCloudAudioMime(blob.type || fallbackMime);
    return { blob, mimeType };
  } catch {
    return null;
  }
}

export async function tryUploadKidsAudioToCloudStorage(params: {
  circleCode: string;
  submissionId: string;
  kind: 'kid' | 'supervisor';
  sourceUrl: string;
  mimeType?: string;
}): Promise<{ ok: true; downloadUrl: string } | { ok: false; reason: string }> {
  if (storageUnavailableForSession) {
    return { ok: false, reason: 'storage_unavailable_session' };
  }

  const circleCode = params.circleCode.replace(/[^0-9]/g, '').slice(0, 6);
  const subId = params.submissionId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);
  if (circleCode.length !== 6 || !subId) {
    return { ok: false, reason: 'invalid_ids' };
  }

  if (isHttpsFirebaseOrMediaUrl(params.sourceUrl)) {
    return { ok: true, downloadUrl: params.sourceUrl.trim() };
  }

  const resolved = await resolveAudioBlob(params.sourceUrl, params.mimeType);
  if (!resolved) {
    return { ok: false, reason: 'unreadable_audio' };
  }

  const ext = ALLOWED_AUDIO_MIMES[resolved.mimeType] || 'webm';
  const objectPath = `kidsCircles/${circleCode}/submissions/${subId}/${params.kind}.${ext}`;

  try {
    const storage = getStorage(app);
    const storageRef = ref(storage, objectPath);

    const uploadPromise = (async () => {
      await uploadBytes(storageRef, resolved.blob, {
        contentType: resolved.mimeType,
        cacheControl: 'private, max-age=86400',
      });
      return getDownloadURL(storageRef);
    })();

    const timeoutPromise = new Promise<never>((_, reject) => {
      window.setTimeout(() => reject(new Error('storage_timeout')), UPLOAD_TIMEOUT_MS);
    });

    const downloadUrl = await Promise.race([uploadPromise, timeoutPromise]);
    if (isHttpsFirebaseOrMediaUrl(downloadUrl) && downloadUrl.length <= 512) {
      return { ok: true, downloadUrl };
    }
    return { ok: false, reason: 'invalid_download_url' };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    const code = (err as { code?: string })?.code || '';
    if (
      code.includes('unauthorized') ||
      code.includes('unauthenticated') ||
      code.includes('bucket-not-found') ||
      msg.includes('storage/unauthorized') ||
      msg.includes('403') ||
      msg.includes('404')
    ) {
      storageUnavailableForSession = true;
    }
    return { ok: false, reason: code || 'upload_failed' };
  }
}
