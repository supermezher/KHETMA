import type { KidRecitationTier } from './kidsRecitationFeedback';

export type FeedbackVoiceLang = 'ar' | 'en';

export const KIDS_RESULT_VOICE_MUTED_KEY = 'bayan_kids_result_voice_muted_v1';
export const KIDS_RESULT_VOICE_PREF_EVENT = 'bayan:kids-result-voice-pref';
export const MAX_CUSTOM_CLIP_DURATION_MS = 4500;
export const MAX_CUSTOM_CLIP_BYTES = 512_000;

const DB_NAME = 'bayan_kids_custom_voices_v1';
const DB_VERSION = 1;
const STORE_NAME = 'clips';

export const BUILTIN_FEEDBACK_CLIPS: Record<
  FeedbackVoiceLang,
  Record<KidRecitationTier, string[]>
> = {
  ar: {
    mastered: [
      '/audio/kids-feedback/ar-mastered-1.wav',
      '/audio/kids-feedback/ar-mastered-2.wav',
      '/audio/kids-feedback/ar-mastered-3.wav',
    ],
    close: [
      '/audio/kids-feedback/ar-close-1.wav',
      '/audio/kids-feedback/ar-close-2.wav',
    ],
    retry: ['/audio/kids-feedback/ar-retry-1.wav'],
  },
  en: {
    mastered: [
      '/audio/kids-feedback/en-mastered-1.wav',
      '/audio/kids-feedback/en-mastered-2.wav',
    ],
    close: ['/audio/kids-feedback/en-close-1.wav'],
    retry: ['/audio/kids-feedback/en-retry-1.wav'],
  },
};

export interface FeedbackVoiceSlotMeta {
  tier: KidRecitationTier;
  labelAr: string;
  labelEn: string;
  sampleAr: string;
  sampleEn: string;
  stars: 1 | 2 | 3;
}

export const FEEDBACK_VOICE_SLOTS: FeedbackVoiceSlotMeta[] = [
  {
    tier: 'mastered',
    labelAr: 'قراءة صحيحة (٣ نجوم)',
    labelEn: 'Mastered (3 stars)',
    sampleAr: '«أحسنت!» / «ممتاز!» / «ما شاء الله!»',
    sampleEn: '“Well done!” / “Excellent!”',
    stars: 3,
  },
  {
    tier: 'close',
    labelAr: 'قراءة متوسطة (نجمتان)',
    labelEn: 'Close (2 stars)',
    sampleAr: '«اقتربت!» / «محاولة جيدة!»',
    sampleEn: '“So close!”',
    stars: 2,
  },
  {
    tier: 'retry',
    labelAr: 'تحتاج إعادة (نجمة واحدة)',
    labelEn: 'Retry (1 star)',
    sampleAr: '«أعد المحاولة»',
    sampleEn: '“Try again.”',
    stars: 1,
  },
];

function makeSlotKey(tier: KidRecitationTier, lang: FeedbackVoiceLang): string {
  return `${lang}:${tier}`;
}

export function isKidsResultVoiceMuted(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem(KIDS_RESULT_VOICE_MUTED_KEY) === '1';
  } catch {
    return false;
  }
}

export function setKidsResultVoiceMuted(muted: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(KIDS_RESULT_VOICE_MUTED_KEY, muted ? '1' : '0');
    window.dispatchEvent(
      new CustomEvent(KIDS_RESULT_VOICE_PREF_EVENT, { detail: { muted } })
    );
  } catch {
    // Ignore storage quota or private browsing errors
  }
}

function openVoiceDb(): Promise<IDBDatabase | null> {
  if (typeof window === 'undefined' || typeof indexedDB === 'undefined') {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    try {
      const request = indexedDB.open(DB_NAME, DB_VERSION);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME);
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function saveCustomFeedbackClip(
  tier: KidRecitationTier,
  lang: FeedbackVoiceLang,
  blob: Blob
): Promise<boolean> {
  if (!blob || blob.size === 0 || blob.size > MAX_CUSTOM_CLIP_BYTES) return false;
  const db = await openVoiceDb();
  if (!db) return false;

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const req = store.put(
        {
          blob,
          mimeType: blob.type || 'audio/webm',
          updatedAt: new Date().toISOString(),
        },
        makeSlotKey(tier, lang)
      );
      req.onsuccess = () => resolve(true);
      req.onerror = () => resolve(false);
    } catch {
      resolve(false);
    }
  });
}

export async function getCustomFeedbackClip(
  tier: KidRecitationTier,
  lang: FeedbackVoiceLang
): Promise<Blob | null> {
  const db = await openVoiceDb();
  if (!db) return null;

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.get(makeSlotKey(tier, lang));
      req.onsuccess = () => {
        const value = req.result as { blob?: unknown } | undefined;
        resolve(value?.blob instanceof Blob ? value.blob : null);
      };
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function deleteCustomFeedbackClip(
  tier: KidRecitationTier,
  lang: FeedbackVoiceLang
): Promise<boolean> {
  const db = await openVoiceDb();
  if (!db) return false;

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const req = store.delete(makeSlotKey(tier, lang));
      req.onsuccess = () => resolve(true);
      req.onerror = () => resolve(false);
    } catch {
      resolve(false);
    }
  });
}

export async function listCustomFeedbackTiers(
  lang: FeedbackVoiceLang
): Promise<Record<KidRecitationTier, boolean>> {
  const result: Record<KidRecitationTier, boolean> = {
    mastered: false,
    close: false,
    retry: false,
  };
  const tiers: KidRecitationTier[] = ['mastered', 'close', 'retry'];
  await Promise.all(
    tiers.map(async (tier) => {
      const clip = await getCustomFeedbackClip(tier, lang);
      result[tier] = Boolean(clip);
    })
  );
  return result;
}

const rotationCounters = new Map<string, number>();

export function pickBuiltinFeedbackClipUrl(
  tier: KidRecitationTier,
  lang: FeedbackVoiceLang
): string {
  const list = BUILTIN_FEEDBACK_CLIPS[lang][tier];
  const key = makeSlotKey(tier, lang);
  const idx = rotationCounters.get(key) ?? 0;
  rotationCounters.set(key, (idx + 1) % list.length);
  return list[idx % list.length];
}

let activeFeedbackAudio: HTMLAudioElement | null = null;
let activeCustomObjectUrl: string | null = null;
let playbackNonce = 0;

export function cancelKidShortFeedbackAudio(): void {
  playbackNonce += 1;
  if (activeFeedbackAudio) {
    try {
      activeFeedbackAudio.pause();
      activeFeedbackAudio.currentTime = 0;
    } catch {
      // Ignore pause errors
    }
    activeFeedbackAudio = null;
  }
  if (activeCustomObjectUrl) {
    try {
      URL.revokeObjectURL(activeCustomObjectUrl);
    } catch {
      // Ignore revoke errors
    }
    activeCustomObjectUrl = null;
  }
}

export type PlayFeedbackAudioOutcome = {
  played: boolean;
  source: 'custom' | 'builtin' | 'muted' | 'failed';
};

export async function playKidShortFeedbackAudio(
  tier: KidRecitationTier,
  isEnglish: boolean,
  options: { enabled?: boolean; ignoreMute?: boolean } = {}
): Promise<PlayFeedbackAudioOutcome> {
  const enabled = options.enabled ?? true;
  if (!enabled || (!options.ignoreMute && isKidsResultVoiceMuted())) {
    return { played: false, source: 'muted' };
  }
  if (typeof window === 'undefined' || typeof Audio === 'undefined') {
    return { played: false, source: 'failed' };
  }

  cancelKidShortFeedbackAudio();
  const nonce = playbackNonce;
  const lang: FeedbackVoiceLang = isEnglish ? 'en' : 'ar';

  const customBlob = await getCustomFeedbackClip(tier, lang);
  if (nonce !== playbackRequestGuard(nonce)) {
    return { played: false, source: 'failed' };
  }

  let audioSrc: string;
  let source: 'custom' | 'builtin';

  if (customBlob) {
    audioSrc = URL.createObjectURL(customBlob);
    activeCustomObjectUrl = audioSrc;
    source = 'custom';
  } else {
    audioSrc = pickBuiltinFeedbackClipUrl(tier, lang);
    source = 'builtin';
  }

  try {
    const audio = new Audio(audioSrc);
    audio.volume = 0.95;
    activeFeedbackAudio = audio;
    audio.addEventListener(
      'ended',
      () => {
        if (activeFeedbackAudio === audio) {
          activeFeedbackAudio = null;
        }
        if (source === 'custom' && activeCustomObjectUrl === audioSrc) {
          URL.revokeObjectURL(audioSrc);
          activeCustomObjectUrl = null;
        }
      },
      { once: true }
    );
    await audio.play();
    return { played: true, source };
  } catch {
    if (nonce === playbackNonce) {
      cancelKidShortFeedbackAudio();
    }
    return { played: false, source: 'failed' };
  }
}

function playbackRequestGuard(_nonce: number): number {
  return playbackNonce;
}
