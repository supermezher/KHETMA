import { describe, it, expect } from 'vitest';
import {
  summarizeGlobalSrsQueue,
  computeDueSpanForSurah,
  resolveWirdResumeTarget,
  formatHifzSessionSummaryText,
} from '../utils/phase6Helpers';
import type { SrsRecord } from '../utils/memorizationHelpers';
import type { KhatmaPlan } from '../utils/personalKhatma';

const makeRec = (
  status: SrsRecord['status'],
  nextReviewDate: string
): SrsRecord => ({
  status,
  intervalDays: 3,
  nextReviewDate,
  repetitions: 1,
  lastReviewedAt: '2026-12-01T08:00:00.000Z',
});

describe('Phase 6 Helpers', () => {
  describe('summarizeGlobalSrsQueue', () => {
    it('handles empty or null maps gracefully', () => {
      const res = summarizeGlobalSrsQueue(null, '2026-12-13');
      expect(res.totalTracked).toBe(0);
      expect(res.dueCount).toBe(0);
      expect(res.dueBySurah).toEqual([]);
    });

    it('aggregates valid keys, filters invalid coordinates, and ranks due Surahs', () => {
      const srsMap: Record<string, SrsRecord> = {
        '1:1': makeRec('mastered', '2026-12-20'), // not due
        '1:2': makeRec('needs-review', '2026-12-13'), // due today
        '2:255': makeRec('good', '2026-12-10'), // overdue
        '2:256': makeRec('needs-review', '2026-12-12'), // overdue
        '2:257': makeRec('good', '2026-12-13'), // due today
        '999:1': makeRec('needs-review', '2026-12-01'), // invalid surah
        '1:99': makeRec('needs-review', '2026-12-01'), // invalid ayah for Al-Fatihah
        malformed: makeRec('needs-review', '2026-12-01'),
      };

      const res = summarizeGlobalSrsQueue(srsMap, '2026-12-13');
      expect(res.totalTracked).toBe(5);
      expect(res.masteredCount).toBe(1);
      expect(res.goodCount).toBe(2);
      expect(res.needsReviewCount).toBe(2);
      expect(res.dueCount).toBe(4);
      expect(res.dueBySurah).toHaveLength(2);
      // Al-Baqarah has 3 due, Al-Fatihah has 1 due
      expect(res.dueBySurah[0]).toMatchObject({
        surahNumber: 2,
        dueCount: 3,
        firstDueAyah: 255,
        lastDueAyah: 257,
      });
      expect(res.dueBySurah[1]).toMatchObject({
        surahNumber: 1,
        dueCount: 1,
        firstDueAyah: 2,
        lastDueAyah: 2,
      });
    });
  });

  describe('computeDueSpanForSurah', () => {
    it('returns null when no tracked Ayahs are due in the Surah', () => {
      const srsMap: Record<string, SrsRecord> = {
        '112:1': makeRec('mastered', '2026-12-25'),
      };
      expect(computeDueSpanForSurah(4, srsMap, 112, '2026-12-13')).toBeNull();
    });

    it('bounds span starting at first due Ayah up to maxSpan', () => {
      const srsMap: Record<string, SrsRecord> = {
        '2:10': makeRec('needs-review', '2026-12-12'),
        '2:14': makeRec('good', '2026-12-13'),
        '2:40': makeRec('needs-review', '2026-12-11'),
      };
      const span = computeDueSpanForSurah(286, srsMap, 2, '2026-12-13', 15);
      expect(span).toEqual({
        start: 10,
        end: 24, // capped at 10 + 15 - 1
        trackedDueAyahs: [10, 14, 40],
      });
    });

    it('shrinks end to last due Ayah when spread is smaller than maxSpan', () => {
      const srsMap: Record<string, SrsRecord> = {
        '78:5': makeRec('needs-review', '2026-12-13'),
        '78:9': makeRec('good', '2026-12-13'),
      };
      const span = computeDueSpanForSurah(40, srsMap, 78, '2026-12-13', 15);
      expect(span).toEqual({
        start: 5,
        end: 9,
        trackedDueAyahs: [5, 9],
      });
    });
  });

  describe('resolveWirdResumeTarget', () => {
    it('prefers valid saved reading position over plan estimation', () => {
      const plan: KhatmaPlan = {
        goalMode: 'khatmas',
        targetKhatmas: 1,
        targetJuzCount: 30,
        targetDays: 30,
        availableMinutesPerDay: 30,
        pagesPerDay: 20,
        pagesPerPrayer: 4,
        createdAt: '2026-12-01T08:00:00.000Z',
        startDate: '2026-12-01',
        completedPages: 3,
      };
      const target = resolveWirdResumeTarget(plan, {
        surahNumber: 18,
        ayahNumber: 25,
        page: 296,
      });
      expect(target).toEqual({ surahNumber: 18, ayahNumber: 25, targetPage: 296 });
    });

    it('estimates next page and Surah from completedPages when no saved position exists', () => {
      const plan: KhatmaPlan = {
        goalMode: 'khatmas',
        targetKhatmas: 1,
        targetJuzCount: 30,
        targetDays: 30,
        availableMinutesPerDay: 30,
        pagesPerDay: 20,
        pagesPerPrayer: 4,
        createdAt: '2026-12-01T08:00:00.000Z',
        startDate: '2026-12-01',
        completedPages: 4,
      };
      const target = resolveWirdResumeTarget(plan, null);
      expect(target.targetPage).toBe(5);
      expect(target.surahNumber).toBe(2); // Page 5 is in Al-Baqarah
      expect(target.ayahNumber).toBe(1);
    });
  });

  describe('formatHifzSessionSummaryText', () => {
    it('formats bilingual session summaries with optional quiz accuracy', () => {
      const ar = formatHifzSessionSummaryText({
        surahTitle: 'سورة الملك',
        rangeStart: 1,
        rangeEnd: 10,
        masteredCount: 7,
        totalInRange: 10,
        dueInRange: 3,
        quizCorrect: 8,
        quizTotal: 10,
        isEnglish: false,
      });
      expect(ar).toContain('سورة الملك');
      expect(ar).toContain('70%');
      expect(ar).toContain('8/10 (80%)');

      const en = formatHifzSessionSummaryText({
        surahTitle: 'Al-Mulk',
        rangeStart: 1,
        rangeEnd: 10,
        masteredCount: 5,
        totalInRange: 10,
        dueInRange: 2,
        isEnglish: true,
      });
      expect(en).toContain('Al-Mulk');
      expect(en).toContain('5/10 (50%)');
      expect(en).not.toContain('Retention Quiz');
    });
  });
});
