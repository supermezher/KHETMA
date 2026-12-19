import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import type { PartClaim } from './khatmaApiService';
import type { RemoteKidsMember, RemoteVoiceSubmission } from './kidsCircleApiService';
import {
  type BayanUserBackup,
  validateAndParseUserBackup,
} from '../utils/userBackup';
import {
  normalizeCloudAudioMime,
  sanitizeFirestoreAudioMediaUrl,
} from './firebaseMediaStorage';

export interface CloudKidsCircleSummary {
  circleCode: string;
  title: string;
  supervisorName: string;
  kidsCount: number;
  status: 'active' | 'archived';
  updatedAtIso?: string;
}

export interface CloudKhatmaRoomSummary {
  roomId: string;
  ownerId: string;
  isPublic: boolean;
  dedicationTitle: string;
  creatorName: string;
  deadlineDays: number;
  claimedCount: number;
  completedCount: number;
  status: 'active' | 'completed' | 'archived';
}

export interface CloudUserBackupSummary {
  version: number;
  notesCount: number;
  bookmarksCount: number;
  srsCount: number;
  exportedAt: string;
  updatedAtIso?: string;
}

export interface CloudKhatmaRoomDetail {
  roomId: string;
  isPublic: boolean;
  dedicationTitle: string;
  creatorName: string;
  deadlineDays: number;
  parts: PartClaim[];
}

export interface CloudKidsSubmissionSummary {
  submissionId: string;
  kidId: string;
  kidName: string;
  surahNumber: number;
  ayahNumber: number;
  endAyahNumber: number;
  durationSec: number;
  status: 'pending' | 'approved' | 'retry';
  autoAccuracyPercent?: number;
  autoTranscript?: string;
  autoMissedCount?: number;
  supervisorFeedbackText?: string;
  audioMediaUrl?: string;
  supervisorAudioMediaUrl?: string;
  audioMimeType?: string;
  reviewedAtIso?: string;
}

export interface CloudKidsCircleDetail {
  circleCode: string;
  title: string;
  supervisorName: string;
  kids: Array<{
    kidId: string;
    name: string;
    avatarId: 'star' | 'sprout' | 'moon' | 'crown' | 'book' | 'sun';
    stars: number;
    surahNumber: number;
    startAyah: number;
    endAyah: number;
    repeatCount: 3 | 5 | 7;
    masteredAyahKeys: string[];
    completedSurahs: number[];
  }>;
  submissions: CloudKidsSubmissionSummary[];
}

const VALID_AVATARS = new Set(['star', 'sprout', 'moon', 'crown', 'book', 'sun']);

function sanitizeDocId(raw: string, maxLen = 128): string {
  return raw.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, maxLen);
}

function clampString(raw: unknown, maxLen: number, fallback = ''): string {
  if (typeof raw !== 'string') return fallback;
  const trimmed = raw.trim();
  return trimmed ? trimmed.slice(0, maxLen) : fallback;
}

function toIsoMaybe(ts: unknown): string | undefined {
  if (ts && typeof (ts as { toDate?: () => Date }).toDate === 'function') {
    return (ts as { toDate: () => Date }).toDate().toISOString();
  }
  return undefined;
}

export async function saveKidsCircleToCloud(params: {
  ownerId: string;
  circleCode: string;
  title: string;
  supervisorName: string;
  kids: RemoteKidsMember[];
  submissions: RemoteVoiceSubmission[];
}): Promise<void> {
  const circleId = params.circleCode.replace(/[^0-9]/g, '').slice(0, 6);
  const ownerId = sanitizeDocId(params.ownerId, 128);
  if (circleId.length !== 6 || !ownerId) {
    throw new Error('Invalid circle code or owner ID for cloud sync');
  }

  const circlePath = `kidsCircles/${circleId}`;
  const circleRef = doc(db, 'kidsCircles', circleId);
  let circleExists = false;

  try {
    const snap = await getDoc(circleRef);
    circleExists = snap.exists();
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, circlePath);
  }

  const boundedKids = params.kids.slice(0, 25);
  const boundedSubs = params.submissions.slice(0, 25);

  const existingKidsMap = new Map<string, boolean>();
  for (const kid of boundedKids) {
    const kidId = sanitizeDocId(kid.kidId, 64);
    if (!kidId) continue;
    const kidPath = `${circlePath}/kids/${kidId}`;
    try {
      const kSnap = await getDoc(doc(db, 'kidsCircles', circleId, 'kids', kidId));
      existingKidsMap.set(kidId, kSnap.exists());
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, kidPath);
    }
  }

  const existingSubsMap = new Map<
    string,
    { status: string; audioMediaUrl?: string; supervisorAudioMediaUrl?: string }
  >();
  for (const sub of boundedSubs) {
    const subId = sanitizeDocId(sub.id, 64);
    if (!subId) continue;
    const subPath = `${circlePath}/submissions/${subId}`;
    try {
      const sSnap = await getDoc(doc(db, 'kidsCircles', circleId, 'submissions', subId));
      if (sSnap.exists()) {
        const sData = sSnap.data();
        existingSubsMap.set(subId, {
          status: String(sData?.status || 'pending'),
          audioMediaUrl: typeof sData?.audioMediaUrl === 'string' ? sData.audioMediaUrl : undefined,
          supervisorAudioMediaUrl:
            typeof sData?.supervisorAudioMediaUrl === 'string'
              ? sData.supervisorAudioMediaUrl
              : undefined,
        });
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, subPath);
    }
  }

  const batch = writeBatch(db);
  const cleanTitle = clampString(params.title, 80, 'حلقة تحفيظ الصغار');
  const cleanSupervisor = clampString(params.supervisorName, 60, 'المشرف');

  if (!circleExists) {
    batch.set(circleRef, {
      circleCode: circleId,
      ownerId,
      title: cleanTitle,
      supervisorName: cleanSupervisor,
      kidsCount: boundedKids.length,
      status: 'active',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } else {
    batch.update(circleRef, {
      title: cleanTitle,
      supervisorName: cleanSupervisor,
      kidsCount: boundedKids.length,
      status: 'active',
      updatedAt: serverTimestamp(),
    });
  }

  for (const kid of boundedKids) {
    const kidId = sanitizeDocId(kid.kidId, 64);
    if (!kidId) continue;
    const kidRef = doc(db, 'kidsCircles', circleId, 'kids', kidId);
    const surahNumber = Math.max(1, Math.min(114, Math.round(kid.dailyWird?.surahNumber || 112)));
    const startAyah = Math.max(1, Math.min(286, Math.round(kid.dailyWird?.startAyah || 1)));
    const endAyah = Math.max(startAyah, Math.min(286, Math.round(kid.dailyWird?.endAyah || startAyah)));
    const repeatCount = kid.dailyWird?.repeatCount === 5 || kid.dailyWird?.repeatCount === 7 ? kid.dailyWird.repeatCount : 3;
    const payload = {
      name: clampString(kid.name, 40, 'بطل القرآن'),
      avatarId: VALID_AVATARS.has(kid.avatarId) ? kid.avatarId : 'star',
      stars: Math.max(0, Math.min(50000, Math.floor(kid.stars || 0))),
      surahNumber,
      startAyah,
      endAyah,
      repeatCount,
      masteredAyahKeys: (kid.masteredAyahKeys || [])
        .filter((k) => typeof k === 'string' && /^\d{1,3}:\d{1,3}$/.test(k))
        .slice(-500),
      completedSurahs: (kid.completedSurahs || [])
        .filter((s) => typeof s === 'number' && Number.isInteger(s) && s >= 1 && s <= 114)
        .slice(0, 114),
      updatedAt: serverTimestamp(),
    };

    if (!existingKidsMap.get(kidId)) {
      batch.set(kidRef, {
        kidId,
        ...payload,
        createdAt: serverTimestamp(),
      });
    } else {
      batch.update(kidRef, payload);
    }
  }

  for (const sub of boundedSubs) {
    const subId = sanitizeDocId(sub.id, 64);
    const kidId = sanitizeDocId(sub.kidId, 64);
    if (!subId || !kidId) continue;
    const existingSub = existingSubsMap.get(subId);
    const subRef = doc(db, 'kidsCircles', circleId, 'submissions', subId);
    const surahNumber = Math.max(1, Math.min(114, Math.round(sub.surahNumber || 1)));
    const ayahNumber = Math.max(1, Math.min(286, Math.round(sub.ayahNumber || 1)));
    const endAyahNumber = Math.max(ayahNumber, Math.min(286, Math.round(sub.endAyahNumber || ayahNumber)));
    const status = sub.status === 'approved' || sub.status === 'retry' ? sub.status : 'pending';

    const safeAudioMediaUrl = sanitizeFirestoreAudioMediaUrl(
      sub.cloudAudioUrl || sub.audioUrl
    );
    const safeSupMediaUrl = sanitizeFirestoreAudioMediaUrl(
      sub.supervisorCloudAudioUrl || sub.supervisorAudioUrl
    );
    const safeAudioMime = normalizeCloudAudioMime(sub.mimeType);

    const optionalFields: Record<string, unknown> = {};
    if (sub.autoEvaluation && sub.autoEvaluation.status === 'evaluated') {
      optionalFields.autoAccuracyPercent = Math.max(0, Math.min(100, Math.round(sub.autoEvaluation.accuracyPercent)));
      optionalFields.autoTranscript = clampString(sub.autoEvaluation.transcript, 1200, '');
      optionalFields.autoMissedCount = Math.max(0, Math.min(500, Math.round(sub.autoEvaluation.missedWords.length)));
    }
    if (typeof sub.supervisorFeedbackText === 'string' && sub.supervisorFeedbackText.trim()) {
      optionalFields.supervisorFeedbackText = sub.supervisorFeedbackText.trim().slice(0, 240);
    }
    if (safeAudioMediaUrl) {
      optionalFields.audioMediaUrl = safeAudioMediaUrl;
    }
    if (safeSupMediaUrl) {
      optionalFields.supervisorAudioMediaUrl = safeSupMediaUrl;
    }
    if (safeAudioMediaUrl || safeSupMediaUrl) {
      optionalFields.audioMimeType = safeAudioMime;
    }
    if (typeof sub.reviewedAt === 'string' && sub.reviewedAt.trim().length >= 10) {
      optionalFields.reviewedAtIso = sub.reviewedAt.trim().slice(0, 40);
    }

    if (!existingSub) {
      batch.set(subRef, {
        submissionId: subId,
        kidId,
        kidName: clampString(sub.kidName, 40, 'بطل القرآن'),
        surahNumber,
        ayahNumber,
        endAyahNumber,
        durationSec: Math.max(1, Math.min(180, Math.round(sub.durationSec || 5))),
        status,
        ...optionalFields,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else if (existingSub.status === 'pending') {
      batch.update(subRef, {
        status,
        ...optionalFields,
        updatedAt: serverTimestamp(),
      });
    } else {
      // Terminal review states are immutable; only attach new cloud media URLs if needed
      const mediaPatch: Record<string, unknown> = {};
      if (safeAudioMediaUrl && safeAudioMediaUrl !== existingSub.audioMediaUrl) {
        mediaPatch.audioMediaUrl = safeAudioMediaUrl;
      }
      if (safeSupMediaUrl && safeSupMediaUrl !== existingSub.supervisorAudioMediaUrl) {
        mediaPatch.supervisorAudioMediaUrl = safeSupMediaUrl;
      }
      if (Object.keys(mediaPatch).length > 0) {
        mediaPatch.audioMimeType = safeAudioMime;
        mediaPatch.updatedAt = serverTimestamp();
        batch.update(subRef, mediaPatch);
      }
    }
  }

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, circlePath);
  }
}

export async function loadCloudKidsCircles(ownerId: string): Promise<CloudKidsCircleSummary[]> {
  const cleanOwnerId = sanitizeDocId(ownerId, 128);
  if (!cleanOwnerId) return [];
  const path = 'kidsCircles';
  try {
    const q = query(collection(db, path), where('ownerId', '==', cleanOwnerId), limit(20));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        circleCode: String(data.circleCode || d.id),
        title: String(data.title || 'حلقة تحفيظ الصغار'),
        supervisorName: String(data.supervisorName || 'المشرف'),
        kidsCount: Number(data.kidsCount || 0),
        status: data.status === 'archived' ? 'archived' : 'active',
        updatedAtIso: toIsoMaybe(data.updatedAt),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveKhatmaRoomToCloud(params: {
  ownerId: string;
  roomId: string;
  isPublic: boolean;
  dedicationTitle: string;
  creatorName: string;
  deadlineDays: number;
  parts: PartClaim[];
}): Promise<void> {
  const ownerId = sanitizeDocId(params.ownerId, 128);
  const roomId = sanitizeDocId(params.roomId, 64);
  if (!ownerId || roomId.length < 2) {
    throw new Error('Invalid room ID or owner ID');
  }

  const roomPath = `khatmaRooms/${roomId}`;
  const roomRef = doc(db, 'khatmaRooms', roomId);
  let roomExists = false;

  try {
    const snap = await getDoc(roomRef);
    roomExists = snap.exists();
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, roomPath);
  }

  const cleanParts = params.parts.slice(0, 30);
  const claimedCount = cleanParts.filter((p) => Boolean(p.claimedBy)).length;
  const completedCount = cleanParts.filter((p) => Boolean(p.claimedBy) && p.isCompleted).length;
  const status = completedCount === 30 ? 'completed' : 'active';

  const existingPartsMap = new Map<number, boolean>();
  for (const part of cleanParts) {
    if (!Number.isInteger(part.juzNumber) || part.juzNumber < 1 || part.juzNumber > 30) continue;
    const partPath = `${roomPath}/parts/${part.juzNumber}`;
    try {
      const pSnap = await getDoc(doc(db, 'khatmaRooms', roomId, 'parts', String(part.juzNumber)));
      existingPartsMap.set(part.juzNumber, pSnap.exists());
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, partPath);
    }
  }

  const batch = writeBatch(db);
  const cleanTitle = clampString(params.dedicationTitle, 160, 'ختمة جماعية مباركة');
  const cleanCreator = clampString(params.creatorName, 80, 'فاعل خير');
  const deadlineDays = Math.max(1, Math.min(365, Math.round(params.deadlineDays || 7)));

  if (!roomExists) {
    batch.set(roomRef, {
      roomId,
      ownerId,
      isPublic: Boolean(params.isPublic),
      dedicationTitle: cleanTitle.length >= 3 ? cleanTitle : 'ختمة جماعية مباركة',
      creatorName: cleanCreator,
      deadlineDays,
      claimedCount,
      completedCount,
      status,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } else {
    batch.update(roomRef, {
      isPublic: Boolean(params.isPublic),
      dedicationTitle: cleanTitle.length >= 3 ? cleanTitle : 'ختمة جماعية مباركة',
      creatorName: cleanCreator,
      deadlineDays,
      claimedCount,
      completedCount,
      status,
      updatedAt: serverTimestamp(),
    });
  }

  for (const part of cleanParts) {
    if (!Number.isInteger(part.juzNumber) || part.juzNumber < 1 || part.juzNumber > 30) continue;
    const partRef = doc(db, 'khatmaRooms', roomId, 'parts', String(part.juzNumber));
    const claimedBy = clampString(part.claimedBy || '', 60, '');
    const claimedByUid = claimedBy ? ownerId : '';
    const isCompleted = Boolean(claimedBy && part.isCompleted);

    if (!existingPartsMap.get(part.juzNumber)) {
      batch.set(partRef, {
        juzNumber: part.juzNumber,
        juzName: clampString(part.juzName, 60, `الجزء ${part.juzNumber}`),
        claimedBy,
        claimedByUid,
        ...(part.claimedAt ? { claimedAt: clampString(part.claimedAt, 40) } : {}),
        isCompleted,
        ...(part.surahsCovered ? { surahsCovered: clampString(part.surahsCovered, 120) } : {}),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      batch.update(partRef, {
        claimedBy,
        claimedByUid,
        ...(part.claimedAt ? { claimedAt: clampString(part.claimedAt, 40) } : {}),
        isCompleted,
        updatedAt: serverTimestamp(),
      });
    }
  }

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, roomPath);
  }
}

export async function loadCloudKhatmaRooms(ownerId: string): Promise<CloudKhatmaRoomSummary[]> {
  const cleanOwnerId = sanitizeDocId(ownerId, 128);
  if (!cleanOwnerId) return [];
  const path = 'khatmaRooms';
  try {
    const q = query(collection(db, path), where('ownerId', '==', cleanOwnerId), limit(25));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        roomId: String(data.roomId || d.id),
        ownerId: String(data.ownerId || cleanOwnerId),
        isPublic: Boolean(data.isPublic),
        dedicationTitle: String(data.dedicationTitle || 'ختمة جماعية مباركة'),
        creatorName: String(data.creatorName || 'فاعل خير'),
        deadlineDays: Number(data.deadlineDays || 7),
        claimedCount: Number(data.claimedCount || 0),
        completedCount: Number(data.completedCount || 0),
        status: data.status === 'archived' ? 'archived' : data.status === 'completed' ? 'completed' : 'active',
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveUserBackupToCloud(
  ownerIdRaw: string,
  backup: BayanUserBackup
): Promise<CloudUserBackupSummary> {
  const ownerId = sanitizeDocId(ownerIdRaw, 128);
  if (!ownerId) {
    throw new Error('Invalid owner ID for personal cloud backup');
  }

  const payloadJson = JSON.stringify(backup);
  if (payloadJson.length > 500_000) {
    throw new Error('حجم بيانات النسخة يتجاوز الحد المسموح للمزامنة السحابية (500 كيلوبايت)');
  }

  const docPath = `users/${ownerId}/private/backup`;
  const backupRef = doc(db, 'users', ownerId, 'private', 'backup');
  let exists = false;
  try {
    const snap = await getDoc(backupRef);
    exists = snap.exists();
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, docPath);
  }

  const notesCount = Math.min(5000, Math.max(0, backup.journalNotes.length));
  const bookmarksCount = Math.min(114, Math.max(0, Object.keys(backup.bookmarks).length));
  const srsCount = Math.min(6236, Math.max(0, Object.keys(backup.memorizationSrs).length));
  const exportedAt = clampString(backup.exportedAt, 40, new Date().toISOString());

  try {
    if (!exists) {
      await setDoc(backupRef, {
        ownerId,
        version: backup.version === 1 ? 1 : 2,
        payloadJson,
        notesCount,
        bookmarksCount,
        srsCount,
        exportedAt,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(backupRef, {
        version: backup.version === 1 ? 1 : 2,
        payloadJson,
        notesCount,
        bookmarksCount,
        srsCount,
        exportedAt,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, docPath);
  }

  return {
    version: backup.version === 1 ? 1 : 2,
    notesCount,
    bookmarksCount,
    srsCount,
    exportedAt,
    updatedAtIso: new Date().toISOString(),
  };
}

export async function loadUserBackupFromCloud(
  ownerIdRaw: string
): Promise<{ summary: CloudUserBackupSummary; backup: BayanUserBackup } | null> {
  const ownerId = sanitizeDocId(ownerIdRaw, 128);
  if (!ownerId) return null;

  const docPath = `users/${ownerId}/private/backup`;
  const backupRef = doc(db, 'users', ownerId, 'private', 'backup');

  try {
    const snap = await getDoc(backupRef);
    if (!snap.exists()) return null;

    const data = snap.data();
    const rawJson = typeof data.payloadJson === 'string' ? data.payloadJson : '';
    const parsed = validateAndParseUserBackup(rawJson);
    if (!parsed.ok) {
      throw new Error(parsed.error);
    }

    return {
      summary: {
        version: Number(data.version || parsed.data.version || 2),
        notesCount: Number(data.notesCount ?? parsed.data.journalNotes.length),
        bookmarksCount: Number(data.bookmarksCount ?? Object.keys(parsed.data.bookmarks).length),
        srsCount: Number(data.srsCount ?? Object.keys(parsed.data.memorizationSrs).length),
        exportedAt: clampString(data.exportedAt, 40, parsed.data.exportedAt),
        updatedAtIso: toIsoMaybe(data.updatedAt),
      },
      backup: parsed.data,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, docPath);
  }
}

export async function loadCloudKhatmaRoomDetail(
  roomIdRaw: string
): Promise<CloudKhatmaRoomDetail | null> {
  const roomId = sanitizeDocId(roomIdRaw, 64);
  if (!roomId) return null;

  const roomPath = `khatmaRooms/${roomId}`;
  try {
    const roomSnap = await getDoc(doc(db, 'khatmaRooms', roomId));
    if (!roomSnap.exists()) return null;
    const rData = roomSnap.data();

    const partsSnap = await getDocs(
      query(collection(db, 'khatmaRooms', roomId, 'parts'), limit(30))
    );
    const byJuz = new Map<number, PartClaim>();
    for (const pDoc of partsSnap.docs) {
      const p = pDoc.data();
      const juzNumber = Number(p.juzNumber || pDoc.id);
      if (!Number.isInteger(juzNumber) || juzNumber < 1 || juzNumber > 30) continue;
      const claimedBy = clampString(p.claimedBy || '', 60, '') || null;
      byJuz.set(juzNumber, {
        juzNumber,
        juzName: clampString(p.juzName, 60, `الجزء ${juzNumber}`),
        claimedBy,
        claimedAt: claimedBy ? clampString(p.claimedAt, 40) || undefined : undefined,
        isCompleted: Boolean(claimedBy && p.isCompleted),
        surahsCovered: clampString(p.surahsCovered, 120) || undefined,
      });
    }

    const parts: PartClaim[] = Array.from({ length: 30 }, (_, idx) => {
      const juzNumber = idx + 1;
      return (
        byJuz.get(juzNumber) || {
          juzNumber,
          juzName: `الجزء ${juzNumber}`,
          claimedBy: null,
          isCompleted: false,
        }
      );
    });

    return {
      roomId: clampString(rData.roomId, 64, roomId),
      isPublic: Boolean(rData.isPublic),
      dedicationTitle: clampString(rData.dedicationTitle, 160, 'ختمة جماعية مباركة'),
      creatorName: clampString(rData.creatorName, 80, 'فاعل خير'),
      deadlineDays: Math.max(1, Math.min(365, Math.round(Number(rData.deadlineDays || 7)))),
      parts,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, roomPath);
  }
}

export async function loadCloudKidsCircleDetail(
  circleCodeRaw: string
): Promise<CloudKidsCircleDetail | null> {
  const circleCode = circleCodeRaw.replace(/[^0-9]/g, '').slice(0, 6);
  if (circleCode.length !== 6) return null;

  const circlePath = `kidsCircles/${circleCode}`;
  try {
    const circleSnap = await getDoc(doc(db, 'kidsCircles', circleCode));
    if (!circleSnap.exists()) return null;
    const cData = circleSnap.data();

    const kidsSnap = await getDocs(
      query(collection(db, 'kidsCircles', circleCode, 'kids'), limit(25))
    );
    const kids: CloudKidsCircleDetail['kids'] = kidsSnap.docs.map((kDoc) => {
      const k = kDoc.data();
      const surahNumber = Math.max(1, Math.min(114, Math.round(Number(k.surahNumber || 112))));
      const startAyah = Math.max(1, Math.min(286, Math.round(Number(k.startAyah || 1))));
      const endAyah = Math.max(startAyah, Math.min(286, Math.round(Number(k.endAyah || startAyah))));
      const repeatCount: 3 | 5 | 7 =
        k.repeatCount === 5 || k.repeatCount === 7 ? k.repeatCount : 3;
      const avatarRaw = typeof k.avatarId === 'string' ? k.avatarId : 'star';
      const avatarId = (VALID_AVATARS.has(avatarRaw) ? avatarRaw : 'star') as
        | 'star'
        | 'sprout'
        | 'moon'
        | 'crown'
        | 'book'
        | 'sun';

      return {
        kidId: sanitizeDocId(String(k.kidId || kDoc.id), 64) || `kid_${kDoc.id}`,
        name: clampString(k.name, 40, 'بطل القرآن'),
        avatarId,
        stars: Math.max(0, Math.min(50000, Math.floor(Number(k.stars || 0)))),
        surahNumber,
        startAyah,
        endAyah,
        repeatCount,
        masteredAyahKeys: Array.isArray(k.masteredAyahKeys)
          ? k.masteredAyahKeys.filter((x: unknown) => typeof x === 'string' && /^\d{1,3}:\d{1,3}$/.test(x)).slice(0, 500)
          : [],
        completedSurahs: Array.isArray(k.completedSurahs)
          ? k.completedSurahs.filter((s: unknown) => typeof s === 'number' && Number.isInteger(s) && s >= 1 && s <= 114).slice(0, 114)
          : [],
      };
    });

    const subsSnap = await getDocs(
      query(collection(db, 'kidsCircles', circleCode, 'submissions'), limit(25))
    );
    const submissions: CloudKidsSubmissionSummary[] = subsSnap.docs.map((sDoc) => {
      const s = sDoc.data();
      const surahNumber = Math.max(1, Math.min(114, Math.round(Number(s.surahNumber || 1))));
      const ayahNumber = Math.max(1, Math.min(286, Math.round(Number(s.ayahNumber || 1))));
      const endAyahNumber = Math.max(ayahNumber, Math.min(286, Math.round(Number(s.endAyahNumber || ayahNumber))));
      const status: 'pending' | 'approved' | 'retry' =
        s.status === 'approved' || s.status === 'retry' ? s.status : 'pending';
      return {
        submissionId: sanitizeDocId(String(s.submissionId || sDoc.id), 64) || `sub_${sDoc.id}`,
        kidId: sanitizeDocId(String(s.kidId || ''), 64),
        kidName: clampString(s.kidName, 40, 'بطل القرآن'),
        surahNumber,
        ayahNumber,
        endAyahNumber,
        durationSec: Math.max(1, Math.min(180, Math.round(Number(s.durationSec || 5)))),
        status,
        ...(typeof s.autoAccuracyPercent === 'number'
          ? { autoAccuracyPercent: Math.max(0, Math.min(100, Math.round(s.autoAccuracyPercent))) }
          : {}),
        ...(typeof s.autoTranscript === 'string' && s.autoTranscript
          ? { autoTranscript: s.autoTranscript.slice(0, 1200) }
          : {}),
        ...(typeof s.autoMissedCount === 'number'
          ? { autoMissedCount: Math.max(0, Math.min(500, Math.round(s.autoMissedCount))) }
          : {}),
        ...(typeof s.supervisorFeedbackText === 'string' && s.supervisorFeedbackText
          ? { supervisorFeedbackText: s.supervisorFeedbackText.slice(0, 240) }
          : {}),
        ...(typeof s.audioMediaUrl === 'string' && sanitizeFirestoreAudioMediaUrl(s.audioMediaUrl)
          ? { audioMediaUrl: sanitizeFirestoreAudioMediaUrl(s.audioMediaUrl) }
          : {}),
        ...(typeof s.supervisorAudioMediaUrl === 'string' &&
        sanitizeFirestoreAudioMediaUrl(s.supervisorAudioMediaUrl)
          ? { supervisorAudioMediaUrl: sanitizeFirestoreAudioMediaUrl(s.supervisorAudioMediaUrl) }
          : {}),
        ...(typeof s.audioMimeType === 'string'
          ? { audioMimeType: normalizeCloudAudioMime(s.audioMimeType) }
          : {}),
        ...(typeof s.reviewedAtIso === 'string' && s.reviewedAtIso
          ? { reviewedAtIso: s.reviewedAtIso.slice(0, 40) }
          : {}),
      };
    });

    return {
      circleCode,
      title: clampString(cData.title, 80, 'حلقة تحفيظ الصغار'),
      supervisorName: clampString(cData.supervisorName, 60, 'المشرف'),
      kids,
      submissions,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, circlePath);
  }
}

export function subscribeCloudKhatmaRooms(
  ownerId: string,
  onUpdate: (rooms: CloudKhatmaRoomSummary[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const cleanOwnerId = sanitizeDocId(ownerId, 128);
  if (!cleanOwnerId) {
    onUpdate([]);
    return () => {};
  }

  const q = query(
    collection(db, 'khatmaRooms'),
    where('ownerId', '==', cleanOwnerId),
    limit(25)
  );

  return onSnapshot(
    q,
    (snap) => {
      const list: CloudKhatmaRoomSummary[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          roomId: String(data.roomId || d.id),
          ownerId: String(data.ownerId || cleanOwnerId),
          isPublic: Boolean(data.isPublic),
          dedicationTitle: String(data.dedicationTitle || 'ختمة جماعية مباركة'),
          creatorName: String(data.creatorName || 'فاعل خير'),
          deadlineDays: Number(data.deadlineDays || 7),
          claimedCount: Number(data.claimedCount || 0),
          completedCount: Number(data.completedCount || 0),
          status:
            data.status === 'archived'
              ? 'archived'
              : data.status === 'completed'
              ? 'completed'
              : 'active',
        };
      });
      onUpdate(list);
    },
    (error) => {
      onError?.(error);
    }
  );
}

export function subscribeCloudKhatmaRoomParts(
  roomIdRaw: string,
  onUpdate: (parts: PartClaim[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const roomId = sanitizeDocId(roomIdRaw, 64);
  if (!roomId) return () => {};

  const q = query(collection(db, 'khatmaRooms', roomId, 'parts'), limit(30));

  return onSnapshot(
    q,
    (partsSnap) => {
      if (partsSnap.empty) return;
      const byJuz = new Map<number, PartClaim>();
      for (const pDoc of partsSnap.docs) {
        const p = pDoc.data();
        const juzNumber = Number(p.juzNumber || pDoc.id);
        if (!Number.isInteger(juzNumber) || juzNumber < 1 || juzNumber > 30) continue;
        const claimedBy = clampString(p.claimedBy || '', 60, '') || null;
        byJuz.set(juzNumber, {
          juzNumber,
          juzName: clampString(p.juzName, 60, `الجزء ${juzNumber}`),
          claimedBy,
          claimedAt: claimedBy ? clampString(p.claimedAt, 40) || undefined : undefined,
          isCompleted: Boolean(claimedBy && p.isCompleted),
          surahsCovered: clampString(p.surahsCovered, 120) || undefined,
        });
      }

      const parts: PartClaim[] = Array.from({ length: 30 }, (_, idx) => {
        const juzNumber = idx + 1;
        return (
          byJuz.get(juzNumber) || {
            juzNumber,
            juzName: `الجزء ${juzNumber}`,
            claimedBy: null,
            isCompleted: false,
          }
        );
      });
      onUpdate(parts);
    },
    (error) => {
      onError?.(error);
    }
  );
}

export function subscribeCloudKidsCircles(
  ownerId: string,
  onUpdate: (circles: CloudKidsCircleSummary[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const cleanOwnerId = sanitizeDocId(ownerId, 128);
  if (!cleanOwnerId) {
    onUpdate([]);
    return () => {};
  }

  const q = query(
    collection(db, 'kidsCircles'),
    where('ownerId', '==', cleanOwnerId),
    limit(20)
  );

  return onSnapshot(
    q,
    (snap) => {
      const list: CloudKidsCircleSummary[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          circleCode: String(data.circleCode || d.id),
          title: String(data.title || 'حلقة تحفيظ الصغار'),
          supervisorName: String(data.supervisorName || 'المشرف'),
          kidsCount: Number(data.kidsCount || 0),
          status: data.status === 'archived' ? 'archived' : 'active',
          updatedAtIso: toIsoMaybe(data.updatedAt),
        };
      });
      onUpdate(list);
    },
    (error) => {
      onError?.(error);
    }
  );
}

export async function deleteUserBackupFromCloud(ownerIdRaw: string): Promise<void> {
  const ownerId = sanitizeDocId(ownerIdRaw, 128);
  if (!ownerId) {
    throw new Error('Invalid owner ID for deleting cloud backup');
  }
  const docPath = `users/${ownerId}/private/backup`;
  try {
    await deleteDoc(doc(db, 'users', ownerId, 'private', 'backup'));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, docPath);
  }
}

export async function deleteCloudKidsCircle(circleCodeRaw: string): Promise<{
  deletedKids: number;
  deletedSubmissions: number;
}> {
  const circleCode = circleCodeRaw.replace(/[^0-9]/g, '').slice(0, 6);
  if (circleCode.length !== 6) {
    throw new Error('Invalid circle code for cloud deletion');
  }
  const circlePath = `kidsCircles/${circleCode}`;
  let deletedKids = 0;
  let deletedSubmissions = 0;

  try {
    const kidsSnap = await getDocs(
      query(collection(db, 'kidsCircles', circleCode, 'kids'), limit(50))
    );
    const subsSnap = await getDocs(
      query(collection(db, 'kidsCircles', circleCode, 'submissions'), limit(50))
    );

    const batch = writeBatch(db);
    for (const d of kidsSnap.docs) {
      batch.delete(d.ref);
      deletedKids += 1;
    }
    for (const d of subsSnap.docs) {
      batch.delete(d.ref);
      deletedSubmissions += 1;
    }
    batch.delete(doc(db, 'kidsCircles', circleCode));
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, circlePath);
  }

  return { deletedKids, deletedSubmissions };
}
