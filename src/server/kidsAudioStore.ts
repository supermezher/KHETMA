import crypto from 'crypto';
import fs from 'fs';
import path from 'path';

export const MAX_KIDS_AUDIO_BYTES = 1_100_000; // ~1.05 MB binary audio cap
export const MIN_KIDS_AUDIO_BYTES = 24;

const MIME_TO_EXT: Record<string, string> = {
  'audio/webm': 'webm',
  'audio/ogg': 'ogg',
  'audio/mp4': 'm4a',
  'audio/x-m4a': 'm4a',
  'audio/mpeg': 'mp3',
  'audio/mp3': 'mp3',
  'audio/wav': 'wav',
  'audio/x-wav': 'wav',
  'audio/aac': 'aac',
};

const EXT_TO_MIME: Record<string, string> = {
  webm: 'audio/webm',
  ogg: 'audio/ogg',
  m4a: 'audio/mp4',
  mp3: 'audio/mpeg',
  wav: 'audio/wav',
  aac: 'audio/aac',
};

const EPHEMERAL_FALLBACK_SIGNING_SECRET = crypto.randomBytes(32);

function getMediaSigningSecret(): Buffer {
  const envSecret = process.env.BAYAN_MEDIA_SIGNING_SECRET?.trim();
  if (envSecret && envSecret.length >= 16) {
    return crypto.createHash('sha256').update(envSecret).digest();
  }
  return EPHEMERAL_FALLBACK_SIGNING_SECRET;
}

export function normalizeAllowedKidsAudioMime(rawMime: unknown): string | null {
  if (typeof rawMime !== 'string') return null;
  const base = rawMime.split(';')[0]?.trim().toLowerCase() || '';
  if (!base) return null;
  if (base === 'audio/mp3') return 'audio/mpeg';
  if (base === 'audio/x-wav') return 'audio/wav';
  if (base === 'audio/x-m4a') return 'audio/mp4';
  return Object.prototype.hasOwnProperty.call(MIME_TO_EXT, base) ? base : null;
}

export function parseSafeAudioDataUrl(raw: unknown):
  | {
      ok: true;
      mimeType: string;
      ext: string;
      buffer: Buffer;
      base64: string;
    }
  | { ok: false; error: string } {
  if (typeof raw !== 'string') {
    return { ok: false, error: 'بيانات الصوت مفقودة أو غير صالحة' };
  }
  const trimmed = raw.trim();
  if (trimmed.length < 30 || trimmed.length > 1_550_000) {
    return { ok: false, error: 'حجم التسجيل الصوتي غير صالح أو يتجاوز الحد المسموح (١ ميجابايت)' };
  }

  const match = /^data:(audio\/[^;,]+)(?:;[^,]*)?;base64,([A-Za-z0-9+/=]+)$/.exec(trimmed);
  if (!match) {
    return { ok: false, error: 'صيغة التسجيل الصوتي غير مدعومة' };
  }

  const mimeType = normalizeAllowedKidsAudioMime(match[1]);
  if (!mimeType) {
    return { ok: false, error: 'نوع الملف الصوتي غير مسموح به' };
  }

  const ext = MIME_TO_EXT[mimeType] || 'webm';
  const base64 = match[2];
  const buffer = Buffer.from(base64, 'base64');
  if (buffer.length < MIN_KIDS_AUDIO_BYTES) {
    return { ok: false, error: 'التسجيل الصوتي فارغ أو قصير جداً' };
  }
  if (buffer.length > MAX_KIDS_AUDIO_BYTES) {
    return { ok: false, error: 'حجم التسجيل الصوتي أكبر من الحد المسموح (١ ميجابايت)' };
  }

  return { ok: true, mimeType, ext, buffer, base64 };
}

export function isSafeCircleCode(code: unknown): code is string {
  return typeof code === 'string' && /^\d{6}$/.test(code);
}

export function isSafeAudioId(audioId: unknown): audioId is string {
  return typeof audioId === 'string' && /^[a-zA-Z0-9_-]{8,64}$/.test(audioId);
}

export function createAudioSignature(
  circleCode: string,
  audioId: string,
  expiresAtMs: number
): string {
  const payload = `${circleCode}:${audioId}:${expiresAtMs}`;
  return crypto
    .createHmac('sha256', getMediaSigningSecret())
    .update(payload)
    .digest('base64url');
}

export function buildSignedKidsAudioUrl(
  circleCode: string,
  audioId: string,
  ttlMs = 12 * 60 * 60 * 1000
): string {
  const exp = Date.now() + ttlMs;
  const sig = createAudioSignature(circleCode, audioId, exp);
  return `/api/kids-circle/${encodeURIComponent(circleCode)}/audio/${encodeURIComponent(audioId)}?exp=${exp}&sig=${encodeURIComponent(sig)}`;
}

export function verifySignedKidsAudioToken(
  circleCode: unknown,
  audioId: unknown,
  expRaw: unknown,
  sigRaw: unknown
): boolean {
  if (!isSafeCircleCode(circleCode) || !isSafeAudioId(audioId)) return false;
  if (typeof sigRaw !== 'string' || !sigRaw.trim()) return false;
  const exp = Number(expRaw);
  if (!Number.isFinite(exp) || exp < Date.now()) return false;

  const expectedSig = createAudioSignature(circleCode, audioId, Math.floor(exp));
  const actualBuf = Buffer.from(sigRaw.trim(), 'utf8');
  const expectedBuf = Buffer.from(expectedSig, 'utf8');
  if (actualBuf.length !== expectedBuf.length) return false;
  return crypto.timingSafeEqual(actualBuf, expectedBuf);
}

export function isSafeExternalAudioUrl(raw: unknown): raw is string {
  if (typeof raw !== 'string') return false;
  const trimmed = raw.trim();
  if (trimmed.length < 12 || trimmed.length > 1024) return false;
  if (trimmed.startsWith('data:') || trimmed.startsWith('javascript:')) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function createKidsAudioStore(baseAudioDir: string) {
  const resolvedRoot = path.resolve(baseAudioDir);

  function ensureDir(dirPath: string): void {
    if (!fs.existsSync(dirPath)) {
      fs.mkdirSync(dirPath, { recursive: true });
    }
  }

  function resolveCircleDir(circleCode: string): string | null {
    if (!isSafeCircleCode(circleCode)) return null;
    const candidate = path.resolve(resolvedRoot, circleCode);
    if (!candidate.startsWith(resolvedRoot + path.sep)) return null;
    return candidate;
  }

  function resolveAudioFile(circleCode: string, audioId: string, ext: string): string | null {
    const circleDir = resolveCircleDir(circleCode);
    if (!circleDir || !isSafeAudioId(audioId)) return null;
    if (!Object.prototype.hasOwnProperty.call(EXT_TO_MIME, ext)) return null;
    const candidate = path.resolve(circleDir, `${audioId}.${ext}`);
    if (!candidate.startsWith(circleDir + path.sep)) return null;
    return candidate;
  }

  function findExistingAudioFile(
    circleCode: string,
    audioId: string
  ): { filePath: string; mimeType: string; ext: string } | null {
    const circleDir = resolveCircleDir(circleCode);
    if (!circleDir || !isSafeAudioId(audioId) || !fs.existsSync(circleDir)) return null;
    for (const [ext, mimeType] of Object.entries(EXT_TO_MIME)) {
      const candidate = resolveAudioFile(circleCode, audioId, ext);
      if (candidate && fs.existsSync(candidate)) {
        return { filePath: candidate, mimeType, ext };
      }
    }
    return null;
  }

  function saveFromDataUrl(
    circleCode: string,
    audioId: string,
    dataUrl: unknown
  ):
    | { ok: true; audioId: string; mimeType: string; ext: string; byteSize: number }
    | { ok: false; error: string } {
    if (!isSafeCircleCode(circleCode) || !isSafeAudioId(audioId)) {
      return { ok: false, error: 'معرف الحلقة أو الصوت غير صالح' };
    }
    const parsed = parseSafeAudioDataUrl(dataUrl);
    if (!parsed.ok) return parsed;

    const circleDir = resolveCircleDir(circleCode);
    const targetPath = resolveAudioFile(circleCode, audioId, parsed.ext);
    if (!circleDir || !targetPath) {
      return { ok: false, error: 'مسار حفظ الصوت غير صالح' };
    }

    ensureDir(circleDir);
    const tmpPath = `${targetPath}.tmp.${process.pid}.${Date.now()}`;
    fs.writeFileSync(tmpPath, parsed.buffer);
    fs.renameSync(tmpPath, targetPath);

    return {
      ok: true,
      audioId,
      mimeType: parsed.mimeType,
      ext: parsed.ext,
      byteSize: parsed.buffer.length,
    };
  }

  function hasAudio(circleCode: string, audioId: string): boolean {
    return findExistingAudioFile(circleCode, audioId) !== null;
  }

  function readAudioBuffer(
    circleCode: string,
    audioId: string
  ): { buffer: Buffer; mimeType: string; byteSize: number } | null {
    const found = findExistingAudioFile(circleCode, audioId);
    if (!found) return null;
    const buffer = fs.readFileSync(found.filePath);
    return {
      buffer,
      mimeType: found.mimeType,
      byteSize: buffer.length,
    };
  }

  function readAudioAsDataUrl(circleCode: string, audioId: string): string | null {
    const found = readAudioBuffer(circleCode, audioId);
    if (!found) return null;
    return `data:${found.mimeType};base64,${found.buffer.toString('base64')}`;
  }

  function deleteAudio(circleCode: string, audioId: string): void {
    const circleDir = resolveCircleDir(circleCode);
    if (!circleDir || !isSafeAudioId(audioId) || !fs.existsSync(circleDir)) return;
    for (const ext of Object.keys(EXT_TO_MIME)) {
      const candidate = resolveAudioFile(circleCode, audioId, ext);
      if (candidate && fs.existsSync(candidate)) {
        try {
          fs.unlinkSync(candidate);
        } catch {
          // Ignore file removal errors
        }
      }
    }
  }

  function deleteCircleAudioDir(circleCode: string): void {
    const circleDir = resolveCircleDir(circleCode);
    if (!circleDir || !fs.existsSync(circleDir)) return;
    try {
      fs.rmSync(circleDir, { recursive: true, force: true });
    } catch {
      // Ignore cleanup errors
    }
  }

  return {
    baseAudioDir: resolvedRoot,
    saveFromDataUrl,
    hasAudio,
    readAudioBuffer,
    readAudioAsDataUrl,
    deleteAudio,
    deleteCircleAudioDir,
  };
}
