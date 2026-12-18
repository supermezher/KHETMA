import { beforeEach, describe, expect, it } from 'vitest';
import {
  AUDIO_PREFS_STORAGE_KEY,
  computeRuqyahDailySummary,
  computeSeekTimeFromKey,
  formatKhatmaSummaryText,
  loadAudioPlayerPreferences,
  resolveInitialTranslationSurah,
  saveAudioPlayerPreferences,
} from '../utils/phase5Helpers';
import { safeLocalStorage } from '../utils/safeStorage';

describe('Phase 5 helpers', () => {
  beforeEach(() => {
    safeLocalStorage.removeItem(AUDIO_PREFS_STORAGE_KEY);
  });

  describe('Audio player persistent preferences', () => {
    it('returns safe defaults when nothing is persisted', () => {
      expect(loadAudioPlayerPreferences()).toEqual({
        playbackSpeed: 1,
        repeatMode: 'none',
      });
    });

    it('persists and reloads valid speed and repeat mode', () => {
      saveAudioPlayerPreferences({ playbackSpeed: 0.75, repeatMode: '3-times' });
      expect(loadAudioPlayerPreferences()).toEqual({
        playbackSpeed: 0.75,
        repeatMode: '3-times',
      });
    });

    it('falls back gracefully on corrupted or invalid stored values', () => {
      safeLocalStorage.setJSON(AUDIO_PREFS_STORAGE_KEY, {
        playbackSpeed: 3.5,
        repeatMode: 'invalid-mode',
      });
      expect(loadAudioPlayerPreferences()).toEqual({
        playbackSpeed: 1,
        repeatMode: 'none',
      });
    });
  });

  describe('computeSeekTimeFromKey', () => {
    it('moves forward and backward by stepSeconds in LTR mode and clamps within duration', () => {
      expect(
        computeSeekTimeFromKey({
          key: 'ArrowRight',
          currentTime: 10,
          duration: 30,
          dir: 'ltr',
        })
      ).toBe(15);

      expect(
        computeSeekTimeFromKey({
          key: 'ArrowLeft',
          currentTime: 2,
          duration: 30,
          dir: 'ltr',
        })
      ).toBe(0);

      expect(
        computeSeekTimeFromKey({
          key: 'ArrowRight',
          currentTime: 28,
          duration: 30,
          dir: 'ltr',
        })
      ).toBe(30);
    });

    it('respects RTL direction and handles Home/End shortcuts', () => {
      expect(
        computeSeekTimeFromKey({
          key: 'ArrowLeft',
          currentTime: 10,
          duration: 30,
          dir: 'rtl',
        })
      ).toBe(15);

      expect(
        computeSeekTimeFromKey({
          key: 'Home',
          currentTime: 18,
          duration: 30,
          dir: 'ltr',
        })
      ).toBe(0);

      expect(
        computeSeekTimeFromKey({
          key: 'End',
          currentTime: 4,
          duration: 42,
          dir: 'ltr',
        })
      ).toBe(42);

      expect(
        computeSeekTimeFromKey({
          key: 'Enter',
          currentTime: 4,
          duration: 42,
          dir: 'ltr',
        })
      ).toBeNull();
    });
  });

  describe('resolveInitialTranslationSurah', () => {
    it('prioritizes explicit navigation Surah over saved preferences', () => {
      expect(resolveInitialTranslationSurah(18, 2)).toBe(18);
    });

    it('falls back to saved Surah when explicit initialSurahNumber is absent or invalid', () => {
      expect(resolveInitialTranslationSurah(undefined, 36)).toBe(36);
      expect(resolveInitialTranslationSurah(0, 36)).toBe(36);
      expect(resolveInitialTranslationSurah(200, 36)).toBe(36);
    });

    it('defaults to Al-Fatihah when both inputs are invalid', () => {
      expect(resolveInitialTranslationSurah(undefined, -1)).toBe(1);
    });
  });

  describe('computeRuqyahDailySummary', () => {
    it('computes completed, pending, and percentage accurately', () => {
      const items = [
        { id: 'r1', repeatTarget: 3 },
        { id: 'r2', repeatTarget: 1 },
        { id: 'r3', repeatTarget: 7 },
        { id: 'r4', repeatTarget: 3 },
      ];
      const counters = {
        r1: 3,
        r2: 2,
        r3: 4,
      };
      expect(computeRuqyahDailySummary(items, counters)).toEqual({
        totalCount: 4,
        completedCount: 2,
        pendingCount: 2,
        percentComplete: 50,
      });
    });

    it('handles empty lists safely', () => {
      expect(computeRuqyahDailySummary([], {})).toEqual({
        totalCount: 0,
        completedCount: 0,
        pendingCount: 0,
        percentComplete: 0,
      });
    });
  });

  describe('formatKhatmaSummaryText', () => {
    it('generates clean Arabic and English summaries of completed, active, and available Juz', () => {
      const parts = [
        { juzNumber: 1, claimedBy: 'محمد', isCompleted: true },
        { juzNumber: 2, claimedBy: 'سارة', isCompleted: false },
        { juzNumber: 3, claimedBy: null, isCompleted: false },
      ];

      const arText = formatKhatmaSummaryText({
        dedicationTitle: 'ختمة البر',
        parts,
        shareUrl: 'https://bayan.app/?tab=khatma',
        lang: 'ar',
      });
      expect(arText).toContain('ختمة البر');
      expect(arText).toContain('المكتمل: 1/30');
      expect(arText).toContain('الجزء 2: سارة');
      expect(arText).toContain('الأجزاء المتاحة: 3');
      expect(arText).toContain('https://bayan.app/?tab=khatma');

      const enText = formatKhatmaSummaryText({
        dedicationTitle: 'Family Khatma',
        parts,
        lang: 'en',
      });
      expect(enText).toContain('Family Khatma');
      expect(enText).toContain('Completed: 1/30');
      expect(enText).toContain('- Juz 2: سارة');
      expect(enText).toContain('Available Juz: 3');
    });
  });
});
