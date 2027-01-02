import { toArabicIndic } from '../components/khatma/KhatmaRing';
import { AppLanguage } from './i18n';

export interface AudioRangeLoopConfig {
  startAyah: number;
  endAyah: number;
  repeatTarget: 2 | 3 | 'loop';
  currentCycleCount: number;
}

export interface AudioEndTransitionInput {
  stopAfterAyahMode: boolean;
  memorizationRepeatTarget: 1 | 2 | 3 | 'loop';
  repeatMode: 'none' | '2-times' | '3-times' | 'loop';
  currentRepeatCount: number;
  currentAyahNumber: number;
  totalAyahs: number;
  surahNumber?: number;
  canAdvanceNextSurah?: boolean;
  rangeLoop?: AudioRangeLoopConfig | null;
}

export type AudioEndAction =
  | { type: 'replay-same-ayah'; nextRepeatCount: number }
  | { type: 'advance-next-ayah'; nextAyahNumber: number }
  | { type: 'loop-range-start'; nextAyahNumber: number; nextRangeCycleCount: number }
  | { type: 'advance-next-surah'; nextSurahNumber: number }
  | { type: 'stop' };

export function resolveAudioEndedTransition(input: AudioEndTransitionInput): AudioEndAction {
  const {
    stopAfterAyahMode,
    memorizationRepeatTarget,
    repeatMode,
    currentRepeatCount,
    currentAyahNumber,
    totalAyahs,
    surahNumber,
    canAdvanceNextSurah = false,
    rangeLoop,
  } = input;

  if (stopAfterAyahMode) {
    if (memorizationRepeatTarget === 'loop') {
      return { type: 'replay-same-ayah', nextRepeatCount: currentRepeatCount };
    }
    if (currentRepeatCount < memorizationRepeatTarget) {
      return { type: 'replay-same-ayah', nextRepeatCount: currentRepeatCount + 1 };
    }
    return { type: 'stop' };
  }

  if (repeatMode === 'loop') {
    return { type: 'replay-same-ayah', nextRepeatCount: currentRepeatCount };
  }

  if (repeatMode === '2-times' || repeatMode === '3-times') {
    const target = repeatMode === '2-times' ? 2 : 3;
    if (currentRepeatCount < target) {
      return { type: 'replay-same-ayah', nextRepeatCount: currentRepeatCount + 1 };
    }
  }

  if (rangeLoop) {
    const clampedStart = Math.max(
      1,
      Math.min(totalAyahs, Math.min(rangeLoop.startAyah, rangeLoop.endAyah))
    );
    const clampedEnd = Math.max(
      clampedStart,
      Math.min(totalAyahs, Math.max(rangeLoop.startAyah, rangeLoop.endAyah))
    );

    if (currentAyahNumber >= clampedEnd) {
      if (rangeLoop.repeatTarget === 'loop') {
        return {
          type: 'loop-range-start',
          nextAyahNumber: clampedStart,
          nextRangeCycleCount: rangeLoop.currentCycleCount,
        };
      }
      if (rangeLoop.currentCycleCount < rangeLoop.repeatTarget) {
        return {
          type: 'loop-range-start',
          nextAyahNumber: clampedStart,
          nextRangeCycleCount: rangeLoop.currentCycleCount + 1,
        };
      }
      return { type: 'stop' };
    }

    if (currentAyahNumber < totalAyahs) {
      return { type: 'advance-next-ayah', nextAyahNumber: currentAyahNumber + 1 };
    }
  }

  if (currentAyahNumber < totalAyahs) {
    return { type: 'advance-next-ayah', nextAyahNumber: currentAyahNumber + 1 };
  }

  if (
    canAdvanceNextSurah &&
    typeof surahNumber === 'number' &&
    surahNumber >= 1 &&
    surahNumber < 114
  ) {
    return { type: 'advance-next-surah', nextSurahNumber: surahNumber + 1 };
  }

  return { type: 'stop' };
}

export interface MediaSessionMetadataPayload {
  title: string;
  artist: string;
  album: string;
  artwork: Array<{ src: string; sizes: string; type: string }>;
}

export function buildMediaSessionMetadataPayload(
  surahName: string,
  ayahNumber: number,
  reciterName: string,
  lang: AppLanguage = 'ar'
): MediaSessionMetadataPayload {
  const safeAyah = Math.max(1, Math.floor(Number.isFinite(ayahNumber) ? ayahNumber : 1));
  if (lang === 'en') {
    const safeSurah = (surahName || '').trim() || 'Noble Quran';
    const safeReciter = (reciterName || '').trim() || 'Reciter';
    return {
      title: `Surah ${safeSurah} · Ayah ${safeAyah}`,
      artist: safeReciter,
      album: "Bayan — The Noble Mus'haf",
      artwork: [
        { src: '/pwa-192x192.png', sizes: '192x192', type: 'image/png' },
        { src: '/pwa-512x512.png', sizes: '512x512', type: 'image/png' },
      ],
    };
  }
  const safeSurah = (surahName || '').trim() || 'القرآن الكريم';
  const safeReciter = (reciterName || '').trim() || 'الشيخ';
  return {
    title: `سورة ${safeSurah} · الآية ${toArabicIndic(safeAyah)}`,
    artist: safeReciter,
    album: 'بيان — المصحف الشريف',
    artwork: [
      { src: '/pwa-192x192.png', sizes: '192x192', type: 'image/png' },
      { src: '/pwa-512x512.png', sizes: '512x512', type: 'image/png' },
    ],
  };
}
