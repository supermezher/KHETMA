import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import {
  generateCapabilitySecret,
  hashSecret,
  verifySecretHash,
} from './khatmaStore';

import {
  buildSignedKidsAudioUrl,
  createKidsAudioStore,
  isSafeAudioId,
  isSafeExternalAudioUrl,
  normalizeAllowedKidsAudioMime,
} from './kidsAudioStore';

export type KidsCircleAvatarId = 'star' | 'sprout' | 'moon' | 'crown' | 'book' | 'sun';
export type KidsCircleDelayMode = 'short' | 'medium' | 'long';
export type KidsCircleRepeatCount = 3 | 5 | 7;

export interface KidsCircleWird {
  surahNumber: number;
  startAyah: number;
  endAyah: number;
  reciterId: string;
  repeatCount: KidsCircleRepeatCount;
  repeatDelayMode: KidsCircleDelayMode;
  autoAdvanceAyah: boolean;
}

export interface KidsCircleMemberRecord {
  kidId: string;
  name: string;
  avatarId: KidsCircleAvatarId;
  kidTokenHash: string;
  stars: number;
  masteredAyahKeys: string[];
  completedSurahs: number[];
  ayahRepeatCounts: Record<string, number>;
  retryRequestedKeys: string[];
  dailyWird: KidsCircleWird;
  joinedAt: string;
  lastSeenAt: string;
}

export interface PublicKidsCircleMember {
  kidId: string;
  name: string;
  avatarId: KidsCircleAvatarId;
  stars: number;
  masteredAyahKeys: string[];
  completedSurahs: number[];
  ayahRepeatCounts: Record<string, number>;
  retryRequestedKeys: string[];
  dailyWird: KidsCircleWird;
  joinedAt: string;
  lastSeenAt: string;
}

export interface KidsSubmissionAutoEval {
  status: 'evaluated' | 'unavailable';
  transcript: string;
  accuracyPercent: number;
  matchedCount: number;
  totalExpectedWords: number;
  missedWords: string[];
  isLikelyComplete: boolean;
  evaluatedAt: string;
  note?: string;
}

export interface KidsCircleSubmission {
  id: string;
  kidId: string;
  kidName: string;
  surahNumber: number;
  ayahNumber: number;
  endAyahNumber?: number;
  expectedAyahText?: string;
  audioId?: string;
  audioUrl?: string;
  cloudAudioUrl?: string;
  audioDataUrl?: string;
  mimeType: string;
  durationSec: number;
  status: 'pending' | 'approved' | 'retry';
  autoEvaluation?: KidsSubmissionAutoEval;
  supervisorFeedbackText?: string;
  supervisorAudioId?: string;
  supervisorAudioUrl?: string;
  supervisorCloudAudioUrl?: string;
  supervisorAudioDataUrl?: string;
  createdAt: string;
  reviewedAt?: string;
}

export interface KidsCircleRoom {
  circleCode: string;
  title: string;
  supervisorName: string;
  adminKeyHash: string;
  kids: KidsCircleMemberRecord[];
  submissions: KidsCircleSubmission[];
  createdAt: string;
  updatedAt: string;
}

interface PersistedKidsCirclesFile {
  version: 1;
  circles: Record<string, KidsCircleRoom>;
}

const MAX_CIRCLES = 250;
const MAX_KIDS_PER_CIRCLE = 25;
const MAX_SUBMISSIONS_PER_CIRCLE = 25;
const SURAH_AYAH_COUNTS = [
  7, 286, 200, 176, 120, 165, 206, 75, 129, 109, 123, 111, 43, 52, 99, 128, 111, 110, 98, 135,
  112, 78, 118, 64, 77, 227, 93, 88, 69, 60, 34, 30, 73, 54, 45, 83, 182, 88, 75, 85, 54, 53,
  89, 59, 37, 35, 38, 29, 18, 45, 60, 49, 62, 55, 78, 96, 29, 22, 24, 13, 14, 11, 11, 18, 12,
  12, 30, 52, 52, 44, 28, 28, 20, 56, 40, 31, 50, 40, 46, 42, 29, 19, 36, 25, 22, 17, 19, 26,
  30, 20, 15, 21, 11, 8, 8, 19, 5, 8, 8, 11, 11, 8, 3, 9, 5, 4, 7, 3, 6, 3, 5, 4, 5, 6,
];

const RESERVED_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

export function normalizeCircleCode(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const digits = raw.replace(/[^0-9]/g, '');
  if (digits.length !== 6 || RESERVED_KEYS.has(digits)) return null;
  return digits;
}

export function sanitizeWirdInput(raw: Partial<KidsCircleWird> | undefined): KidsCircleWird {
  const surahNum = Math.max(1, Math.min(114, Math.round(Number(raw?.surahNumber) || 112)));
  const maxAyah = SURAH_AYAH_COUNTS[surahNum - 1] || 7;
  const startAyah = Math.max(1, Math.min(maxAyah, Math.round(Number(raw?.startAyah) || 1)));
  const endAyah = Math.max(
    startAyah,
    Math.min(maxAyah, Math.round(Number(raw?.endAyah) || Math.min(maxAyah, 4)))
  );
  const repeatCount: KidsCircleRepeatCount =
    raw?.repeatCount === 5 || raw?.repeatCount === 7 ? raw.repeatCount : 3;
  const repeatDelayMode: KidsCircleDelayMode =
    raw?.repeatDelayMode === 'short' || raw?.repeatDelayMode === 'long'
      ? raw.repeatDelayMode
      : 'medium';

  return {
    surahNumber: surahNum,
    startAyah,
    endAyah,
    reciterId:
      typeof raw?.reciterId === 'string' && raw.reciterId.trim()
        ? raw.reciterId.trim().slice(0, 40)
        : 'husary',
    repeatCount,
    repeatDelayMode,
    autoAdvanceAyah: typeof raw?.autoAdvanceAyah === 'boolean' ? raw.autoAdvanceAyah : true,
  };
}

export function sanitizeMemberForClient(m: KidsCircleMemberRecord): PublicKidsCircleMember {
  return {
    kidId: m.kidId,
    name: m.name,
    avatarId: m.avatarId,
    stars: m.stars,
    masteredAyahKeys: m.masteredAyahKeys,
    completedSurahs: m.completedSurahs,
    ayahRepeatCounts: m.ayahRepeatCounts,
    retryRequestedKeys: m.retryRequestedKeys,
    dailyWird: m.dailyWird,
    joinedAt: m.joinedAt,
    lastSeenAt: m.lastSeenAt,
  };
}

function isValidAvatar(val: unknown): val is KidsCircleAvatarId {
  return (
    val === 'star' ||
    val === 'sprout' ||
    val === 'moon' ||
    val === 'crown' ||
    val === 'book' ||
    val === 'sun'
  );
}

function sanitizeRestoredMediaUrl(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 1024) return undefined;
  if (trimmed.startsWith('data:') || trimmed.startsWith('javascript:')) return undefined;
  if (isSafeExternalAudioUrl(trimmed)) return trimmed;
  if (/^\/api\/kids-circle\/\d{6}\/audio\/[a-zA-Z0-9_-]{8,64}(?:\?.*)?$/.test(trimmed)) {
    return trimmed;
  }
  return undefined;
}

export function createKidsCircleDatabase(customFilePath?: string) {
  const dataFilePath =
    customFilePath || path.resolve(process.cwd(), 'data', 'kids_circles.json');
  const dataDir = path.dirname(dataFilePath);
  const audioStore = createKidsAudioStore(path.join(dataDir, 'kids_audio'));

  const circles = new Map<string, KidsCircleRoom>();

  function saveToDisk(): void {
    if (!fs.existsSync(dataDir)) {
      fs.mkdirSync(dataDir, { recursive: true });
    }
    const obj: Record<string, KidsCircleRoom> = {};
    for (const [code, circle] of circles.entries()) {
      obj[code] = circle;
    }
    const payload: PersistedKidsCirclesFile = {
      version: 1,
      circles: obj,
    };
    const tmpPath = `${dataFilePath}.tmp.${process.pid}.${Date.now()}`;
    fs.writeFileSync(tmpPath, JSON.stringify(payload, null, 2), 'utf8');
    fs.renameSync(tmpPath, dataFilePath);
  }

  function migrateInlineAudioIfNeeded(): boolean {
    let migrated = false;
    for (const circle of circles.values()) {
      for (const sub of circle.submissions) {
        if (typeof sub.audioDataUrl === 'string' && sub.audioDataUrl.startsWith('data:audio/')) {
          const audioId = isSafeAudioId(sub.audioId)
            ? sub.audioId
            : `aud_${crypto.randomBytes(6).toString('hex')}`;
          const saved = audioStore.saveFromDataUrl(circle.circleCode, audioId, sub.audioDataUrl);
          if (saved.ok) {
            sub.audioId = saved.audioId;
            sub.mimeType = saved.mimeType;
            delete sub.audioDataUrl;
            migrated = true;
          }
        }
        if (
          typeof sub.supervisorAudioDataUrl === 'string' &&
          sub.supervisorAudioDataUrl.startsWith('data:audio/')
        ) {
          const supAudioId = isSafeAudioId(sub.supervisorAudioId)
            ? sub.supervisorAudioId
            : `sup_${crypto.randomBytes(6).toString('hex')}`;
          const saved = audioStore.saveFromDataUrl(
            circle.circleCode,
            supAudioId,
            sub.supervisorAudioDataUrl
          );
          if (saved.ok) {
            sub.supervisorAudioId = saved.audioId;
            delete sub.supervisorAudioDataUrl;
            migrated = true;
          }
        }
      }
    }
    return migrated;
  }

  function load(): void {
    if (!fs.existsSync(dataFilePath)) return;
    try {
      const raw = fs.readFileSync(dataFilePath, 'utf8');
      const parsed = JSON.parse(raw) as Partial<PersistedKidsCirclesFile>;
      if (!parsed || typeof parsed !== 'object' || !parsed.circles || typeof parsed.circles !== 'object') {
        return;
      }
      for (const [key, val] of Object.entries(parsed.circles)) {
        const code = normalizeCircleCode(key);
        if (code && val && typeof val === 'object' && typeof val.adminKeyHash === 'string') {
          circles.set(code, val as KidsCircleRoom);
        }
      }
      if (migrateInlineAudioIfNeeded()) {
        saveToDisk();
      }
    } catch (err) {
      const backupPath = `${dataFilePath}.corrupted.${Date.now()}.json`;
      try {
        fs.renameSync(dataFilePath, backupPath);
      } catch {
        // Ignore quarantine failure
      }
      console.error(`[kidsCircleStore] Corrupted file quarantined to ${backupPath}:`, err);
    }
  }

  load();

  function decorateSubmissionForClient(
    circleCode: string,
    sub: KidsCircleSubmission
  ): KidsCircleSubmission {
    const hasLocalKidAudio = Boolean(sub.audioId && audioStore.hasAudio(circleCode, sub.audioId));
    const localSignedUrl =
      hasLocalKidAudio && sub.audioId
        ? buildSignedKidsAudioUrl(circleCode, sub.audioId)
        : undefined;
    const resolvedAudioUrl = localSignedUrl || sub.cloudAudioUrl || sub.audioUrl;

    const hasLocalSupAudio = Boolean(
      sub.supervisorAudioId && audioStore.hasAudio(circleCode, sub.supervisorAudioId)
    );
    const localSupSignedUrl =
      hasLocalSupAudio && sub.supervisorAudioId
        ? buildSignedKidsAudioUrl(circleCode, sub.supervisorAudioId)
        : undefined;
    const resolvedSupAudioUrl =
      localSupSignedUrl || sub.supervisorCloudAudioUrl || sub.supervisorAudioUrl;

    return {
      id: sub.id,
      kidId: sub.kidId,
      kidName: sub.kidName,
      surahNumber: sub.surahNumber,
      ayahNumber: sub.ayahNumber,
      ...(sub.endAyahNumber ? { endAyahNumber: sub.endAyahNumber } : {}),
      ...(sub.expectedAyahText ? { expectedAyahText: sub.expectedAyahText } : {}),
      ...(sub.audioId ? { audioId: sub.audioId } : {}),
      ...(resolvedAudioUrl ? { audioUrl: resolvedAudioUrl } : {}),
      ...(sub.cloudAudioUrl ? { cloudAudioUrl: sub.cloudAudioUrl } : {}),
      mimeType: sub.mimeType,
      durationSec: sub.durationSec,
      status: sub.status,
      ...(sub.autoEvaluation ? { autoEvaluation: sub.autoEvaluation } : {}),
      ...(sub.supervisorFeedbackText ? { supervisorFeedbackText: sub.supervisorFeedbackText } : {}),
      ...(sub.supervisorAudioId ? { supervisorAudioId: sub.supervisorAudioId } : {}),
      ...(resolvedSupAudioUrl ? { supervisorAudioUrl: resolvedSupAudioUrl } : {}),
      ...(sub.supervisorCloudAudioUrl
        ? { supervisorCloudAudioUrl: sub.supervisorCloudAudioUrl }
        : {}),
      createdAt: sub.createdAt,
      ...(sub.reviewedAt ? { reviewedAt: sub.reviewedAt } : {}),
    };
  }

  function decorateSubmissionsForClient(
    circleCode: string,
    subs: KidsCircleSubmission[]
  ): KidsCircleSubmission[] {
    return subs.map((s) => decorateSubmissionForClient(circleCode, s));
  }

  function generateUniqueCircleCode(): string {
    for (let attempt = 0; attempt < 50; attempt++) {
      const code = String(100000 + crypto.randomInt(0, 900000));
      if (!circles.has(code)) return code;
    }
    return String(100000 + (Date.now() % 900000));
  }

  function createCircle(input: {
    title?: string;
    supervisorName?: string;
  }):
    | { ok: true; circle: KidsCircleRoom; adminKey: string }
    | { ok: false; status: number; error: string } {
    if (circles.size >= MAX_CIRCLES) {
      // Evict oldest circle without submissions first
      const sorted = Array.from(circles.values()).sort((a, b) =>
        a.updatedAt.localeCompare(b.updatedAt)
      );
      if (sorted[0]) {
        circles.delete(sorted[0].circleCode);
        audioStore.deleteCircleAudioDir(sorted[0].circleCode);
      }
    }

    const title =
      typeof input.title === 'string' && input.title.trim()
        ? input.title.trim().slice(0, 80)
        : 'حلقة تحفيظ الصغار';
    const supervisorName =
      typeof input.supervisorName === 'string' && input.supervisorName.trim()
        ? input.supervisorName.trim().slice(0, 60)
        : 'المشرف';

    const circleCode = generateUniqueCircleCode();
    const adminKey = generateCapabilitySecret(16);
    const now = new Date().toISOString();

    const circle: KidsCircleRoom = {
      circleCode,
      title,
      supervisorName,
      adminKeyHash: hashSecret(adminKey),
      kids: [],
      submissions: [],
      createdAt: now,
      updatedAt: now,
    };

    circles.set(circleCode, circle);
    saveToDisk();
    return { ok: true, circle, adminKey };
  }

  function getCircle(rawCode: unknown): KidsCircleRoom | null {
    const code = normalizeCircleCode(rawCode);
    if (!code) return null;
    return circles.get(code) || null;
  }

  function joinCircle(
    rawCode: unknown,
    input: {
      name?: string;
      avatarId?: unknown;
      initialWird?: Partial<KidsCircleWird>;
    }
  ):
    | { ok: true; circle: KidsCircleRoom; member: PublicKidsCircleMember; kidToken: string }
    | { ok: false; status: number; error: string } {
    const circle = getCircle(rawCode);
    if (!circle) {
      return { ok: false, status: 404, error: 'لم يتم العثور على حلقة بهذا الكود' };
    }
    if (circle.kids.length >= MAX_KIDS_PER_CIRCLE) {
      return { ok: false, status: 400, error: 'وصلت الحلقة إلى الحد الأقصى لعدد الأطفال' };
    }

    const cleanName =
      typeof input.name === 'string' && input.name.trim()
        ? input.name.trim().slice(0, 40)
        : 'بطل القرآن';
    const avatarId: KidsCircleAvatarId = isValidAvatar(input.avatarId) ? input.avatarId : 'star';
    const kidToken = generateCapabilitySecret(16);
    const now = new Date().toISOString();

    const member: KidsCircleMemberRecord = {
      kidId: `kid_${crypto.randomBytes(6).toString('hex')}`,
      name: cleanName,
      avatarId,
      kidTokenHash: hashSecret(kidToken),
      stars: 0,
      masteredAyahKeys: [],
      completedSurahs: [],
      ayahRepeatCounts: {},
      retryRequestedKeys: [],
      dailyWird: sanitizeWirdInput(input.initialWird),
      joinedAt: now,
      lastSeenAt: now,
    };

    circle.kids.push(member);
    circle.updatedAt = now;
    saveToDisk();
    return { ok: true, circle, member: sanitizeMemberForClient(member), kidToken };
  }

  function verifyAdmin(rawCode: unknown, adminKey: unknown): boolean {
    const circle = getCircle(rawCode);
    if (!circle) return false;
    return verifySecretHash(adminKey, circle.adminKeyHash);
  }

  function verifyKidToken(rawCode: unknown, kidId: unknown, kidToken: unknown): boolean {
    const circle = getCircle(rawCode);
    if (!circle || typeof kidId !== 'string' || !kidId.trim()) return false;
    const member = circle.kids.find((k) => k.kidId === kidId.trim());
    if (!member) return false;
    return verifySecretHash(kidToken, member.kidTokenHash);
  }

  function updateKidWird(
    rawCode: unknown,
    adminKey: unknown,
    kidId: string,
    wirdPatch: Partial<KidsCircleWird>
  ):
    | { ok: true; member: PublicKidsCircleMember }
    | { ok: false; status: number; error: string } {
    const circle = getCircle(rawCode);
    if (!circle) return { ok: false, status: 404, error: 'الحلقة غير موجودة' };
    if (!verifySecretHash(adminKey, circle.adminKeyHash)) {
      return { ok: false, status: 403, error: 'غير مصرح: مفتاح المشرف غير صحيح' };
    }
    const member = circle.kids.find((k) => k.kidId === kidId);
    if (!member) return { ok: false, status: 404, error: 'ملف الطفل غير موجود في الحلقة' };

    member.dailyWird = sanitizeWirdInput({ ...member.dailyWird, ...wirdPatch });
    circle.updatedAt = new Date().toISOString();
    saveToDisk();
    return { ok: true, member: sanitizeMemberForClient(member) };
  }

  function syncKidProgress(
    rawCode: unknown,
    kidId: string,
    auth: { kidToken?: unknown; adminKey?: unknown },
    progress: {
      stars?: number;
      masteredAyahKeys?: unknown;
      completedSurahs?: unknown;
      ayahRepeatCounts?: unknown;
    }
  ):
    | { ok: true; member: PublicKidsCircleMember }
    | { ok: false; status: number; error: string } {
    const circle = getCircle(rawCode);
    if (!circle) return { ok: false, status: 404, error: 'الحلقة غير موجودة' };
    const member = circle.kids.find((k) => k.kidId === kidId);
    if (!member) return { ok: false, status: 404, error: 'ملف الطفل غير موجود' };

    const isKidOwner = verifySecretHash(auth.kidToken, member.kidTokenHash);
    const isAdmin = verifySecretHash(auth.adminKey, circle.adminKeyHash);
    if (!isKidOwner && !isAdmin) {
      return { ok: false, status: 403, error: 'غير مصرح بتحديث تقدم هذا الطفل' };
    }

    if (Array.isArray(progress.masteredAyahKeys)) {
      const mergedKeys = new Set(member.masteredAyahKeys);
      for (const k of progress.masteredAyahKeys) {
        if (typeof k === 'string' && /^\d{1,3}:\d{1,3}$/.test(k)) {
          mergedKeys.add(k);
          member.retryRequestedKeys = member.retryRequestedKeys.filter((r) => r !== k);
        }
      }
      member.masteredAyahKeys = Array.from(mergedKeys).slice(0, 6236);
    }

    if (Array.isArray(progress.completedSurahs)) {
      const mergedSurahs = new Set(member.completedSurahs);
      for (const s of progress.completedSurahs) {
        if (typeof s === 'number' && Number.isInteger(s) && s >= 1 && s <= 114) {
          mergedSurahs.add(s);
        }
      }
      member.completedSurahs = Array.from(mergedSurahs);
    }

    if (progress.ayahRepeatCounts && typeof progress.ayahRepeatCounts === 'object') {
      for (const [k, v] of Object.entries(progress.ayahRepeatCounts as Record<string, unknown>)) {
        if (/^\d{1,3}:\d{1,3}$/.test(k) && typeof v === 'number' && Number.isFinite(v)) {
          member.ayahRepeatCounts[k] = Math.max(member.ayahRepeatCounts[k] || 0, Math.floor(v));
        }
      }
    }

    if (typeof progress.stars === 'number' && Number.isFinite(progress.stars)) {
      member.stars = Math.max(member.stars, Math.min(50000, Math.floor(progress.stars)));
    }

    const now = new Date().toISOString();
    member.lastSeenAt = now;
    circle.updatedAt = now;
    saveToDisk();
    return { ok: true, member: sanitizeMemberForClient(member) };
  }

  function addVoiceSubmission(
    rawCode: unknown,
    kidId: string,
    kidToken: unknown,
    payload: {
      surahNumber?: number;
      ayahNumber?: number;
      endAyahNumber?: number;
      expectedAyahText?: unknown;
      audioDataUrl?: unknown;
      mimeType?: unknown;
      durationSec?: number;
    }
  ):
    | { ok: true; submission: KidsCircleSubmission }
    | { ok: false; status: number; error: string } {
    const circle = getCircle(rawCode);
    if (!circle) return { ok: false, status: 404, error: 'الحلقة غير موجودة' };
    const member = circle.kids.find((k) => k.kidId === kidId);
    if (!member) return { ok: false, status: 404, error: 'ملف الطفل غير موجود' };
    if (!verifySecretHash(kidToken, member.kidTokenHash)) {
      return { ok: false, status: 403, error: 'غير مصرح بإرسال تسميع لهذا الطفل' };
    }

    const audioId = `aud_${crypto.randomBytes(6).toString('hex')}`;
    const storedAudio = audioStore.saveFromDataUrl(
      circle.circleCode,
      audioId,
      payload.audioDataUrl
    );
    if (!storedAudio.ok) {
      return {
        ok: false,
        status: 400,
        error: 'تنسيق التسجيل الصوتي غير صالح أو حجمه أكبر من الحد المسموح (١ ميجابايت)',
      };
    }

    const surahNumber = Math.max(1, Math.min(114, Math.round(Number(payload.surahNumber) || 1)));
    const maxAyah = SURAH_AYAH_COUNTS[surahNumber - 1] || 7;
    const ayahNumber = Math.max(1, Math.min(maxAyah, Math.round(Number(payload.ayahNumber) || 1)));
    const endAyahNumber = payload.endAyahNumber
      ? Math.max(ayahNumber, Math.min(maxAyah, Math.round(Number(payload.endAyahNumber))))
      : ayahNumber;
    const expectedAyahText =
      typeof payload.expectedAyahText === 'string' && payload.expectedAyahText.trim()
        ? payload.expectedAyahText.trim().slice(0, 1500)
        : undefined;

    const submission: KidsCircleSubmission = {
      id: `sub_${crypto.randomBytes(6).toString('hex')}`,
      kidId: member.kidId,
      kidName: member.name,
      surahNumber,
      ayahNumber,
      endAyahNumber,
      ...(expectedAyahText ? { expectedAyahText } : {}),
      audioId: storedAudio.audioId,
      mimeType: storedAudio.mimeType,
      durationSec: Math.max(1, Math.min(180, Math.round(Number(payload.durationSec) || 5))),
      status: 'pending',
      createdAt: new Date().toISOString(),
    };

    circle.submissions.unshift(submission);
    if (circle.submissions.length > MAX_SUBMISSIONS_PER_CIRCLE) {
      const evicted = circle.submissions.slice(MAX_SUBMISSIONS_PER_CIRCLE);
      circle.submissions = circle.submissions.slice(0, MAX_SUBMISSIONS_PER_CIRCLE);
      for (const oldSub of evicted) {
        if (oldSub.audioId) audioStore.deleteAudio(circle.circleCode, oldSub.audioId);
        if (oldSub.supervisorAudioId) {
          audioStore.deleteAudio(circle.circleCode, oldSub.supervisorAudioId);
        }
      }
    }

    member.lastSeenAt = submission.createdAt;
    circle.updatedAt = submission.createdAt;
    saveToDisk();
    return { ok: true, submission: decorateSubmissionForClient(circle.circleCode, submission) };
  }

  function readSubmissionAudioDataUrl(circleCode: string, submissionId: string): string | null {
    const circle = getCircle(circleCode);
    if (!circle) return null;
    const sub = circle.submissions.find((s) => s.id === submissionId);
    if (!sub) return null;
    if (sub.audioId) {
      const dataUrl = audioStore.readAudioAsDataUrl(circle.circleCode, sub.audioId);
      if (dataUrl) return dataUrl;
    }
    if (typeof sub.audioDataUrl === 'string' && sub.audioDataUrl.startsWith('data:audio/')) {
      return sub.audioDataUrl;
    }
    return null;
  }

  function readAudioBufferForCircle(
    circleCode: string,
    audioId: string
  ): { buffer: Buffer; mimeType: string; byteSize: number } | null {
    const circle = getCircle(circleCode);
    if (!circle || !isSafeAudioId(audioId)) return null;
    const ownsClip = circle.submissions.some(
      (s) => s.audioId === audioId || s.supervisorAudioId === audioId
    );
    if (!ownsClip) return null;
    return audioStore.readAudioBuffer(circle.circleCode, audioId);
  }

  function isAudioIdOwnedByKid(
    circleCode: string,
    audioId: string,
    kidId: string
  ): boolean {
    const circle = getCircle(circleCode);
    if (!circle || !isSafeAudioId(audioId)) return false;
    return circle.submissions.some(
      (s) =>
        s.kidId === kidId &&
        (s.audioId === audioId || s.supervisorAudioId === audioId)
    );
  }

  function setSubmissionAutoEvaluation(
    rawCode: unknown,
    submissionId: string,
    autoEvaluation: KidsSubmissionAutoEval
  ): KidsCircleSubmission | null {
    const circle = getCircle(rawCode);
    if (!circle) return null;
    const sub = circle.submissions.find((s) => s.id === submissionId);
    if (!sub) return null;
    sub.autoEvaluation = autoEvaluation;
    circle.updatedAt = new Date().toISOString();
    saveToDisk();
    return decorateSubmissionForClient(circle.circleCode, sub);
  }

  function attachSubmissionMediaUrls(
    rawCode: unknown,
    adminKey: unknown,
    submissionId: string,
    patch: {
      cloudAudioUrl?: unknown;
      supervisorCloudAudioUrl?: unknown;
    }
  ):
    | { ok: true; submission: KidsCircleSubmission }
    | { ok: false; status: number; error: string } {
    const circle = getCircle(rawCode);
    if (!circle) return { ok: false, status: 404, error: 'الحلقة غير موجودة' };
    if (!verifySecretHash(adminKey, circle.adminKeyHash)) {
      return { ok: false, status: 403, error: 'غير مصرح: مفتاح المشرف غير صحيح' };
    }
    const sub = circle.submissions.find((s) => s.id === submissionId);
    if (!sub) return { ok: false, status: 404, error: 'التسجيل المطلوب غير موجود' };

    let updated = false;
    if (patch.cloudAudioUrl !== undefined) {
      if (!isSafeExternalAudioUrl(patch.cloudAudioUrl)) {
        return { ok: false, status: 400, error: 'رابط الصوت السحابي غير صالح' };
      }
      sub.cloudAudioUrl = patch.cloudAudioUrl.trim();
      updated = true;
    }
    if (patch.supervisorCloudAudioUrl !== undefined) {
      if (!isSafeExternalAudioUrl(patch.supervisorCloudAudioUrl)) {
        return { ok: false, status: 400, error: 'رابط التوجيه السحابي للمشرف غير صالح' };
      }
      sub.supervisorCloudAudioUrl = patch.supervisorCloudAudioUrl.trim();
      updated = true;
    }

    if (updated) {
      circle.updatedAt = new Date().toISOString();
      saveToDisk();
    }
    return { ok: true, submission: decorateSubmissionForClient(circle.circleCode, sub) };
  }

  function reviewSubmission(
    rawCode: unknown,
    adminKey: unknown,
    submissionId: string,
    review: {
      decision: 'approved' | 'retry';
      feedbackText?: string;
      supervisorAudioDataUrl?: unknown;
    }
  ):
    | { ok: true; submission: KidsCircleSubmission; member: PublicKidsCircleMember | null }
    | { ok: false; status: number; error: string } {
    const circle = getCircle(rawCode);
    if (!circle) return { ok: false, status: 404, error: 'الحلقة غير موجودة' };
    if (!verifySecretHash(adminKey, circle.adminKeyHash)) {
      return { ok: false, status: 403, error: 'غير مصرح: مفتاح المشرف غير صحيح' };
    }

    const sub = circle.submissions.find((s) => s.id === submissionId);
    if (!sub) return { ok: false, status: 404, error: 'التسجيل المطلوب غير موجود' };

    if (review.supervisorAudioDataUrl) {
      const supAudioId = `sup_${crypto.randomBytes(6).toString('hex')}`;
      const savedSup = audioStore.saveFromDataUrl(
        circle.circleCode,
        supAudioId,
        review.supervisorAudioDataUrl
      );
      if (!savedSup.ok) {
        return { ok: false, status: 400, error: 'تنسيق التوجيه الصوتي للمشرف غير صالح أو كبير جداً' };
      }
      if (sub.supervisorAudioId && sub.supervisorAudioId !== savedSup.audioId) {
        audioStore.deleteAudio(circle.circleCode, sub.supervisorAudioId);
      }
      sub.supervisorAudioId = savedSup.audioId;
      delete sub.supervisorAudioDataUrl;
    }

    sub.status = review.decision === 'approved' ? 'approved' : 'retry';
    sub.supervisorFeedbackText =
      typeof review.feedbackText === 'string' && review.feedbackText.trim()
        ? review.feedbackText.trim().slice(0, 240)
        : undefined;
    sub.reviewedAt = new Date().toISOString();

    const member = circle.kids.find((k) => k.kidId === sub.kidId) || null;
    if (member) {
      const fromA = sub.ayahNumber;
      const toA = sub.endAyahNumber || sub.ayahNumber;
      for (let a = fromA; a <= toA; a++) {
        const key = `${sub.surahNumber}:${a}`;
        if (sub.status === 'approved') {
          if (!member.masteredAyahKeys.includes(key)) {
            member.masteredAyahKeys.push(key);
            member.stars += 1;
          }
          member.retryRequestedKeys = member.retryRequestedKeys.filter((r) => r !== key);
        } else {
          if (!member.retryRequestedKeys.includes(key)) {
            member.retryRequestedKeys.push(key);
          }
        }
      }

      if (sub.status === 'approved') {
        const totalInSurah = SURAH_AYAH_COUNTS[sub.surahNumber - 1] || 0;
        if (totalInSurah > 0 && !member.completedSurahs.includes(sub.surahNumber)) {
          let allDone = true;
          for (let i = 1; i <= totalInSurah; i++) {
            if (!member.masteredAyahKeys.includes(`${sub.surahNumber}:${i}`)) {
              allDone = false;
              break;
            }
          }
          if (allDone) {
            member.completedSurahs.push(sub.surahNumber);
            member.stars += 5;
          }
        }
      }
    }

    circle.updatedAt = sub.reviewedAt;
    saveToDisk();
    return {
      ok: true,
      submission: decorateSubmissionForClient(circle.circleCode, sub),
      member: member ? sanitizeMemberForClient(member) : null,
    };
  }

  function restoreCircleFromSnapshot(input: {
    circleCode: string;
    title?: string;
    supervisorName?: string;
    kids?: Array<{
      kidId?: string;
      name?: string;
      avatarId?: unknown;
      stars?: number;
      surahNumber?: number;
      startAyah?: number;
      endAyah?: number;
      repeatCount?: number;
      masteredAyahKeys?: unknown;
      completedSurahs?: unknown;
    }>;
    submissions?: Array<{
      submissionId?: string;
      id?: string;
      kidId?: string;
      kidName?: string;
      surahNumber?: number;
      ayahNumber?: number;
      endAyahNumber?: number;
      durationSec?: number;
      status?: unknown;
      autoAccuracyPercent?: number;
      autoTranscript?: string;
      autoMissedCount?: number;
      supervisorFeedbackText?: string;
      audioMediaUrl?: string;
      supervisorAudioMediaUrl?: string;
      audioMimeType?: string;
      reviewedAtIso?: string;
    }>;
  }):
    | { ok: true; circle: KidsCircleRoom; adminKey: string }
    | { ok: false; status: number; error: string } {
    const code = normalizeCircleCode(input.circleCode);
    if (!code) {
      return { ok: false, status: 400, error: 'كود الحلقة يجب أن يتكون من ٦ أرقام' };
    }
    if (circles.has(code)) {
      return { ok: false, status: 409, error: 'الحلقة نشطة بالفعل على الخادم' };
    }

    if (circles.size >= MAX_CIRCLES) {
      const sorted = Array.from(circles.values()).sort((a, b) =>
        a.updatedAt.localeCompare(b.updatedAt)
      );
      if (sorted[0]) {
        circles.delete(sorted[0].circleCode);
        audioStore.deleteCircleAudioDir(sorted[0].circleCode);
      }
    }

    const title =
      typeof input.title === 'string' && input.title.trim()
        ? input.title.trim().slice(0, 80)
        : 'حلقة تحفيظ الصغار';
    const supervisorName =
      typeof input.supervisorName === 'string' && input.supervisorName.trim()
        ? input.supervisorName.trim().slice(0, 60)
        : 'المشرف';

    const now = new Date().toISOString();
    const restoredKids: KidsCircleMemberRecord[] = [];
    if (Array.isArray(input.kids)) {
      for (const k of input.kids.slice(0, MAX_KIDS_PER_CIRCLE)) {
        if (!k || typeof k !== 'object') continue;
        const cleanKidId =
          typeof k.kidId === 'string' && /^[a-zA-Z0-9_-]{1,64}$/.test(k.kidId)
            ? k.kidId
            : `kid_${crypto.randomBytes(6).toString('hex')}`;
        const cleanName =
          typeof k.name === 'string' && k.name.trim()
            ? k.name.trim().slice(0, 40)
            : 'بطل القرآن';
        const avatarId: KidsCircleAvatarId = isValidAvatar(k.avatarId) ? k.avatarId : 'star';
        const stars =
          typeof k.stars === 'number' && Number.isFinite(k.stars)
            ? Math.max(0, Math.min(50000, Math.floor(k.stars)))
            : 0;
        const masteredAyahKeys = Array.isArray(k.masteredAyahKeys)
          ? k.masteredAyahKeys
              .filter((x): x is string => typeof x === 'string' && /^\d{1,3}:\d{1,3}$/.test(x))
              .slice(0, 500)
          : [];
        const completedSurahs = Array.isArray(k.completedSurahs)
          ? k.completedSurahs
              .filter((s): s is number => typeof s === 'number' && Number.isInteger(s) && s >= 1 && s <= 114)
              .slice(0, 114)
          : [];

        restoredKids.push({
          kidId: cleanKidId,
          name: cleanName,
          avatarId,
          kidTokenHash: hashSecret(generateCapabilitySecret(16)),
          stars,
          masteredAyahKeys,
          completedSurahs,
          ayahRepeatCounts: {},
          retryRequestedKeys: [],
          dailyWird: sanitizeWirdInput({
            surahNumber: k.surahNumber,
            startAyah: k.startAyah,
            endAyah: k.endAyah,
            repeatCount:
              k.repeatCount === 5 || k.repeatCount === 7 ? k.repeatCount : 3,
          }),
          joinedAt: now,
          lastSeenAt: now,
        });
      }
    }

    const restoredSubmissions: KidsCircleSubmission[] = [];
    if (Array.isArray(input.submissions)) {
      for (const s of input.submissions.slice(0, MAX_SUBMISSIONS_PER_CIRCLE)) {
        if (!s || typeof s !== 'object') continue;
        const rawSubId = s.submissionId || s.id;
        const subId =
          typeof rawSubId === 'string' && /^[a-zA-Z0-9_-]{1,64}$/.test(rawSubId)
            ? rawSubId
            : `sub_${crypto.randomBytes(6).toString('hex')}`;
        const kidId =
          typeof s.kidId === 'string' && /^[a-zA-Z0-9_-]{1,64}$/.test(s.kidId)
            ? s.kidId
            : '';
        if (!kidId) continue;

        const surahNumber = Math.max(1, Math.min(114, Math.round(Number(s.surahNumber) || 1)));
        const maxAyah = SURAH_AYAH_COUNTS[surahNumber - 1] || 7;
        const ayahNumber = Math.max(1, Math.min(maxAyah, Math.round(Number(s.ayahNumber) || 1)));
        const endAyahNumber = Math.max(
          ayahNumber,
          Math.min(maxAyah, Math.round(Number(s.endAyahNumber) || ayahNumber))
        );
        const status: KidsCircleSubmission['status'] =
          s.status === 'approved' || s.status === 'retry' ? s.status : 'pending';
        const safeAudioUrl = sanitizeRestoredMediaUrl(s.audioMediaUrl);
        const safeSupUrl = sanitizeRestoredMediaUrl(s.supervisorAudioMediaUrl);
        const mimeType = normalizeAllowedKidsAudioMime(s.audioMimeType) || 'audio/webm';

        const audioIdMatch = safeAudioUrl?.match(/\/audio\/([a-zA-Z0-9_-]{8,64})(?:\?|$)/);
        const supAudioIdMatch = safeSupUrl?.match(/\/audio\/([a-zA-Z0-9_-]{8,64})(?:\?|$)/);

        const autoEvaluation: KidsSubmissionAutoEval | undefined =
          typeof s.autoAccuracyPercent === 'number' && Number.isFinite(s.autoAccuracyPercent)
            ? {
                status: 'evaluated',
                accuracyPercent: Math.max(0, Math.min(100, Math.round(s.autoAccuracyPercent))),
                transcript:
                  typeof s.autoTranscript === 'string' ? s.autoTranscript.slice(0, 1200) : '',
                matchedCount: 0,
                totalExpectedWords: 0,
                missedWords: Array.from(
                  { length: Math.max(0, Math.min(40, Math.round(Number(s.autoMissedCount) || 0))) },
                  () => ''
                ).filter(Boolean),
                isLikelyComplete: s.autoAccuracyPercent >= 85,
                evaluatedAt: now,
              }
            : undefined;

        restoredSubmissions.push({
          id: subId,
          kidId,
          kidName:
            typeof s.kidName === 'string' && s.kidName.trim()
              ? s.kidName.trim().slice(0, 40)
              : 'بطل القرآن',
          surahNumber,
          ayahNumber,
          endAyahNumber,
          ...(audioIdMatch ? { audioId: audioIdMatch[1] } : {}),
          ...(safeAudioUrl
            ? isSafeExternalAudioUrl(safeAudioUrl)
              ? { cloudAudioUrl: safeAudioUrl, audioUrl: safeAudioUrl }
              : { audioUrl: safeAudioUrl }
            : {}),
          mimeType,
          durationSec: Math.max(1, Math.min(180, Math.round(Number(s.durationSec) || 5))),
          status,
          ...(autoEvaluation ? { autoEvaluation } : {}),
          ...(typeof s.supervisorFeedbackText === 'string' && s.supervisorFeedbackText.trim()
            ? { supervisorFeedbackText: s.supervisorFeedbackText.trim().slice(0, 240) }
            : {}),
          ...(supAudioIdMatch ? { supervisorAudioId: supAudioIdMatch[1] } : {}),
          ...(safeSupUrl
            ? isSafeExternalAudioUrl(safeSupUrl)
              ? { supervisorCloudAudioUrl: safeSupUrl, supervisorAudioUrl: safeSupUrl }
              : { supervisorAudioUrl: safeSupUrl }
            : {}),
          createdAt: now,
          ...(typeof s.reviewedAtIso === 'string' && s.reviewedAtIso.trim()
            ? { reviewedAt: s.reviewedAtIso.trim().slice(0, 40) }
            : {}),
        });
      }
    }

    const adminKey = generateCapabilitySecret(16);
    const circle: KidsCircleRoom = {
      circleCode: code,
      title,
      supervisorName,
      adminKeyHash: hashSecret(adminKey),
      kids: restoredKids,
      submissions: restoredSubmissions,
      createdAt: now,
      updatedAt: now,
    };

    circles.set(code, circle);
    saveToDisk();
    return { ok: true, circle, adminKey };
  }

  function deleteSubmission(
    rawCode: unknown,
    submissionId: string,
    auth: { adminKey?: unknown; kidId?: unknown; kidToken?: unknown }
  ):
    | { ok: true; deletedSubmissionId: string; audioFilesRemoved: number }
    | { ok: false; status: number; error: string } {
    const circle = getCircle(rawCode);
    if (!circle) return { ok: false, status: 404, error: 'الحلقة غير موجودة' };
    const idx = circle.submissions.findIndex((s) => s.id === submissionId);
    if (idx === -1) return { ok: false, status: 404, error: 'التسجيل المطلوب غير موجود' };
    const sub = circle.submissions[idx];

    const isAdmin = verifySecretHash(auth.adminKey, circle.adminKeyHash);
    const owningMember =
      typeof auth.kidId === 'string' && auth.kidId.trim() === sub.kidId
        ? circle.kids.find((k) => k.kidId === sub.kidId)
        : null;
    const isKidOwner = Boolean(
      owningMember && verifySecretHash(auth.kidToken, owningMember.kidTokenHash)
    );

    if (!isAdmin && !isKidOwner) {
      return { ok: false, status: 403, error: 'غير مصرح بحذف هذا التسجيل الصوتي' };
    }

    let audioFilesRemoved = 0;
    if (sub.audioId) {
      audioStore.deleteAudio(circle.circleCode, sub.audioId);
      audioFilesRemoved += 1;
    }
    if (sub.supervisorAudioId) {
      audioStore.deleteAudio(circle.circleCode, sub.supervisorAudioId);
      audioFilesRemoved += 1;
    }

    circle.submissions.splice(idx, 1);
    circle.updatedAt = new Date().toISOString();
    saveToDisk();
    return { ok: true, deletedSubmissionId: sub.id, audioFilesRemoved };
  }

  function deleteKidData(
    rawCode: unknown,
    kidId: string,
    auth: { adminKey?: unknown; kidToken?: unknown },
    options?: { removeMember?: boolean }
  ):
    | {
        ok: true;
        deletedSubmissions: number;
        audioFilesRemoved: number;
        memberRemoved: boolean;
      }
    | { ok: false; status: number; error: string } {
    const circle = getCircle(rawCode);
    if (!circle) return { ok: false, status: 404, error: 'الحلقة غير موجودة' };
    const cleanKidId = typeof kidId === 'string' ? kidId.trim() : '';
    const member = circle.kids.find((k) => k.kidId === cleanKidId);
    if (!member) {
      return { ok: false, status: 404, error: 'ملف الطفل غير موجود في الحلقة' };
    }

    const isAdmin = verifySecretHash(auth.adminKey, circle.adminKeyHash);
    const isKidOwner = verifySecretHash(auth.kidToken, member.kidTokenHash);
    if (!isAdmin && !isKidOwner) {
      return { ok: false, status: 403, error: 'غير مصرح بحذف بيانات هذا الطفل' };
    }

    let deletedSubmissions = 0;
    let audioFilesRemoved = 0;
    const keptSubmissions: KidsCircleSubmission[] = [];
    for (const sub of circle.submissions) {
      if (sub.kidId === cleanKidId) {
        if (sub.audioId) {
          audioStore.deleteAudio(circle.circleCode, sub.audioId);
          audioFilesRemoved += 1;
        }
        if (sub.supervisorAudioId) {
          audioStore.deleteAudio(circle.circleCode, sub.supervisorAudioId);
          audioFilesRemoved += 1;
        }
        deletedSubmissions += 1;
      } else {
        keptSubmissions.push(sub);
      }
    }
    circle.submissions = keptSubmissions;

    let memberRemoved = false;
    if (options?.removeMember) {
      circle.kids = circle.kids.filter((k) => k.kidId !== cleanKidId);
      memberRemoved = true;
    }

    circle.updatedAt = new Date().toISOString();
    saveToDisk();
    return { ok: true, deletedSubmissions, audioFilesRemoved, memberRemoved };
  }

  return {
    createCircle,
    restoreCircleFromSnapshot,
    getCircle,
    joinCircle,
    verifyAdmin,
    verifyKidToken,
    updateKidWird,
    syncKidProgress,
    addVoiceSubmission,
    readSubmissionAudioDataUrl,
    readAudioBufferForCircle,
    isAudioIdOwnedByKid,
    decorateSubmissionForClient,
    decorateSubmissionsForClient,
    attachSubmissionMediaUrls,
    setSubmissionAutoEvaluation,
    reviewSubmission,
    deleteSubmission,
    deleteKidData,
  };
}
