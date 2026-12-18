import { safeLocalStorage } from './safeStorage';
import type { AppLanguage } from './i18n';

export type AudioPlaybackSpeed = 0.75 | 1 | 1.25;
export type AudioRepeatMode = 'none' | '2-times' | '3-times' | 'loop';

export interface SavedAudioPreferences {
  playbackSpeed: AudioPlaybackSpeed;
  repeatMode: AudioRepeatMode;
}

export const AUDIO_PREFS_STORAGE_KEY = 'bayan_audio_player_prefs_v1';

const VALID_SPEEDS: AudioPlaybackSpeed[] = [0.75, 1, 1.25];
const VALID_REPEATS: AudioRepeatMode[] = ['none', '2-times', '3-times', 'loop'];

export function loadAudioPlayerPreferences(): SavedAudioPreferences {
  const raw = safeLocalStorage.getJSON<Partial<SavedAudioPreferences> | null>(
    AUDIO_PREFS_STORAGE_KEY,
    null
  );
  const speed = VALID_SPEEDS.includes(raw?.playbackSpeed as AudioPlaybackSpeed)
    ? (raw!.playbackSpeed as AudioPlaybackSpeed)
    : 1;
  const repeat = VALID_REPEATS.includes(raw?.repeatMode as AudioRepeatMode)
    ? (raw!.repeatMode as AudioRepeatMode)
    : 'none';

  return {
    playbackSpeed: speed,
    repeatMode: repeat,
  };
}

export function saveAudioPlayerPreferences(prefs: SavedAudioPreferences): void {
  const speed = VALID_SPEEDS.includes(prefs.playbackSpeed) ? prefs.playbackSpeed : 1;
  const repeat = VALID_REPEATS.includes(prefs.repeatMode) ? prefs.repeatMode : 'none';
  safeLocalStorage.setJSON(AUDIO_PREFS_STORAGE_KEY, {
    playbackSpeed: speed,
    repeatMode: repeat,
  });
}

/**
 * Computes the next playback timestamp when scrubbing an audio progress bar via keyboard.
 * Supports ArrowLeft / ArrowRight (respecting RTL/LTR direction), Home, and End.
 */
export function computeSeekTimeFromKey(params: {
  key: string;
  currentTime: number;
  duration: number;
  dir: 'rtl' | 'ltr';
  stepSeconds?: number;
}): number | null {
  const { key, currentTime, duration, dir, stepSeconds = 5 } = params;
  if (!Number.isFinite(duration) || duration <= 0) return null;

  const safeCurrent = Math.max(0, Math.min(duration, Number.isFinite(currentTime) ? currentTime : 0));

  if (key === 'Home') return 0;
  if (key === 'End') return duration;

  if (key === 'ArrowRight') {
    const delta = dir === 'rtl' ? -stepSeconds : stepSeconds;
    return Math.max(0, Math.min(duration, safeCurrent + delta));
  }

  if (key === 'ArrowLeft') {
    const delta = dir === 'rtl' ? stepSeconds : -stepSeconds;
    return Math.max(0, Math.min(duration, safeCurrent + delta));
  }

  return null;
}

/**
 * Resolves the initial Surah number for TranslationsSection: explicit navigation
 * (e.g. "Open Translation" from an Ayah in the Mus'haf) takes priority over saved prefs.
 */
export function resolveInitialTranslationSurah(
  initialSurahNumber: number | undefined,
  savedSurahNumber: number
): number {
  if (
    typeof initialSurahNumber === 'number' &&
    Number.isInteger(initialSurahNumber) &&
    initialSurahNumber >= 1 &&
    initialSurahNumber <= 114
  ) {
    return initialSurahNumber;
  }
  if (
    typeof savedSurahNumber === 'number' &&
    Number.isInteger(savedSurahNumber) &&
    savedSurahNumber >= 1 &&
    savedSurahNumber <= 114
  ) {
    return savedSurahNumber;
  }
  return 1;
}

export interface RuqyahProgressItem {
  id: string;
  repeatTarget: number;
}

export interface RuqyahDailySummary {
  totalCount: number;
  completedCount: number;
  pendingCount: number;
  percentComplete: number;
}

export function computeRuqyahDailySummary(
  items: RuqyahProgressItem[],
  counters: Record<string, number>
): RuqyahDailySummary {
  const totalCount = items.length;
  if (totalCount === 0) {
    return {
      totalCount: 0,
      completedCount: 0,
      pendingCount: 0,
      percentComplete: 0,
    };
  }

  let completedCount = 0;
  for (const item of items) {
    const target = Math.max(1, Number(item.repeatTarget) || 1);
    const current = Math.max(0, Number(counters[item.id]) || 0);
    if (current >= target) {
      completedCount += 1;
    }
  }

  const pendingCount = totalCount - completedCount;
  const percentComplete = Math.round((completedCount / totalCount) * 100);

  return {
    totalCount,
    completedCount,
    pendingCount,
    percentComplete,
  };
}

export interface KhatmaSummaryPart {
  juzNumber: number;
  claimedBy: string | null;
  isCompleted: boolean;
}

/**
 * Formats a clean, shareable summary of Collective Khatma progress across all 30 Juz.
 */
export function formatKhatmaSummaryText(params: {
  dedicationTitle: string;
  parts: KhatmaSummaryPart[];
  shareUrl?: string;
  lang?: AppLanguage;
}): string {
  const { dedicationTitle, parts, shareUrl, lang = 'ar' } = params;
  const sorted = [...parts].sort((a, b) => a.juzNumber - b.juzNumber);
  const completed = sorted.filter((p) => p.isCompleted);
  const inProgress = sorted.filter((p) => p.claimedBy !== null && !p.isCompleted);
  const available = sorted.filter((p) => p.claimedBy === null);

  const lines: string[] = [];

  if (lang === 'en') {
    lines.push(`Collective Khatma Summary: "${dedicationTitle}"`);
    lines.push(
      `Completed: ${completed.length}/30 · In Progress: ${inProgress.length} · Available: ${available.length}`
    );
    if (inProgress.length > 0) {
      lines.push('');
      lines.push('In Progress:');
      lines.push(inProgress.map((p) => `- Juz ${p.juzNumber}: ${p.claimedBy}`).join('\n'));
    }
    if (available.length > 0) {
      lines.push('');
      lines.push(`Available Juz: ${available.map((p) => p.juzNumber).join(', ')}`);
    }
    if (shareUrl) {
      lines.push('');
      lines.push(shareUrl);
    }
    return lines.join('\n');
  }

  lines.push(`ملخص الختمة الجماعية: «${dedicationTitle}»`);
  lines.push(
    `المكتمل: ${completed.length}/30 · قيد القراءة: ${inProgress.length} · المتاح للحجز: ${available.length}`
  );
  if (inProgress.length > 0) {
    lines.push('');
    lines.push('الأجزاء قيد القراءة:');
    lines.push(inProgress.map((p) => `- الجزء ${p.juzNumber}: ${p.claimedBy}`).join('\n'));
  }
  if (available.length > 0) {
    lines.push('');
    lines.push(`الأجزاء المتاحة: ${available.map((p) => p.juzNumber).join('، ')}`);
  }
  if (shareUrl) {
    lines.push('');
    lines.push(shareUrl);
  }
  return lines.join('\n');
}
