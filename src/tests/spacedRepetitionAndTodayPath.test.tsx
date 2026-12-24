import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { SpacedRepetitionPanel } from '../components/SpacedRepetitionPanel';
import { TodayPathCard } from '../components/TodayPathCard';
import { LanguageProvider } from '../utils/i18n';
import type { SrsRecord } from '../utils/memorizationHelpers';
import {
  buildGlobalSrsSchedule,
  computeLadderIntervalDays,
  computeNextLadderSrsState,
  consumePendingMemorizationTab,
  formatRelativeReviewLabel,
  parseSrsKey,
  setPendingMemorizationTab,
  snoozeSrsRecord,
} from '../utils/spacedRepetition';

describe('Spaced repetition schedule helpers', () => {
  it('validates Surah:Ayah keys safely against Quran bounds', () => {
    expect(parseSrsKey('1:7')).toEqual({ surahNumber: 1, ayahNumber: 7 });
    expect(parseSrsKey('112:4')).toEqual({ surahNumber: 112, ayahNumber: 4 });
    expect(parseSrsKey('1:8')).toBeNull(); // Al-Fatihah has 7 ayahs
    expect(parseSrsKey('115:1')).toBeNull();
    expect(parseSrsKey('bad-key')).toBeNull();
  });

  it('progresses intervals along the classic ladder and resets on needs-review', () => {
    const base = new Date(2026, 3, 10); // 2026-04-10

    expect(computeLadderIntervalDays(undefined, 'needs-review')).toBe(1);
    expect(computeLadderIntervalDays(undefined, 'good')).toBe(3);
    expect(computeLadderIntervalDays(undefined, 'mastered')).toBe(7);

    const step1 = computeNextLadderSrsState(undefined, 'good', base);
    expect(step1.intervalDays).toBe(3);
    expect(step1.nextReviewDate).toBe('2026-04-13');

    const step2 = computeNextLadderSrsState(step1, 'good', base);
    expect(step2.intervalDays).toBe(7);

    const step3 = computeNextLadderSrsState(step2, 'good', base);
    expect(step3.intervalDays).toBe(14);

    const step4 = computeNextLadderSrsState(step3, 'mastered', base);
    expect(step4.intervalDays).toBe(30);

    const step5 = computeNextLadderSrsState(step4, 'mastered', base);
    expect(step5.intervalDays).toBe(60);

    const reset = computeNextLadderSrsState(step5, 'needs-review', base);
    expect(reset.intervalDays).toBe(1);
    expect(reset.repetitions).toBe(0);
    expect(reset.nextReviewDate).toBe('2026-04-11');
  });

  it('snoozes overdue items relative to today and future items relative to their scheduled date', () => {
    const today = new Date(2026, 3, 10);
    const overdue: SrsRecord = {
      status: 'needs-review',
      intervalDays: 1,
      nextReviewDate: '2026-04-05',
      repetitions: 0,
      lastReviewedAt: '2026-04-04T10:00:00.000Z',
    };
    expect(snoozeSrsRecord(overdue, 2, today).nextReviewDate).toBe('2026-04-12');

    const future: SrsRecord = {
      status: 'mastered',
      intervalDays: 7,
      nextReviewDate: '2026-04-15',
      repetitions: 2,
      lastReviewedAt: '2026-04-08T10:00:00.000Z',
    };
    expect(snoozeSrsRecord(future, 1, today).nextReviewDate).toBe('2026-04-16');
  });

  it('groups cards by Surah, orders due Surahs first, and builds a 7-day forecast', () => {
    const today = new Date(2026, 3, 10); // 2026-04-10
    const srsMap: Record<string, SrsRecord> = {
      '67:1': {
        status: 'needs-review',
        intervalDays: 1,
        nextReviewDate: '2026-04-08', // overdue (-2)
        repetitions: 0,
        lastReviewedAt: '2026-04-07T08:00:00.000Z',
      },
      '67:2': {
        status: 'good',
        intervalDays: 3,
        nextReviewDate: '2026-04-10', // today (0)
        repetitions: 1,
        lastReviewedAt: '2026-04-07T08:00:00.000Z',
      },
      '112:1': {
        status: 'mastered',
        intervalDays: 7,
        nextReviewDate: '2026-04-12', // +2d
        repetitions: 2,
        lastReviewedAt: '2026-04-05T08:00:00.000Z',
      },
      '114:1': {
        status: 'mastered',
        intervalDays: 30,
        nextReviewDate: '2026-05-05', // later (>7d)
        repetitions: 4,
        lastReviewedAt: '2026-04-05T08:00:00.000Z',
      },
      '999:1': {
        status: 'good',
        intervalDays: 3,
        nextReviewDate: '2026-04-10',
        repetitions: 1,
        lastReviewedAt: '2026-04-07T08:00:00.000Z',
      },
    };

    const schedule = buildGlobalSrsSchedule(srsMap, today);
    expect(schedule.totalTracked).toBe(4);
    expect(schedule.overdueCount).toBe(1);
    expect(schedule.dueTodayCount).toBe(1);
    expect(schedule.dueNowTotal).toBe(2);
    expect(schedule.upcomingWeekCount).toBe(1);
    expect(schedule.masteredCount).toBe(2);
    expect(schedule.forecast).toHaveLength(7);
    expect(schedule.forecast[0].count).toBe(2);
    expect(schedule.forecast[2].count).toBe(1);
    expect(schedule.groups[0].surahNumber).toBe(67);
    expect(schedule.nextDueSurah?.surahNumber).toBe(67);
    expect(schedule.nextDueSurah?.firstDueAyah).toBe(1);

    expect(formatRelativeReviewLabel(-2, 'en')).toBe('2 days overdue');
    expect(formatRelativeReviewLabel(0, 'ar')).toBe('مستحقة اليوم');
    expect(formatRelativeReviewLabel(1, 'ar')).toBe('غداً');
  });

  it('handles one-shot pending memorization tab navigation', () => {
    setPendingMemorizationTab('review-schedule');
    expect(consumePendingMemorizationTab()).toBe('review-schedule');
    expect(consumePendingMemorizationTab()).toBeNull();
  });
});

describe('SpacedRepetitionPanel and TodayPathCard SSR', () => {
  it('renders SpacedRepetitionPanel empty and populated states cleanly', () => {
    const emptyHtml = renderToStaticMarkup(
      <LanguageProvider>
        <SpacedRepetitionPanel
          srsMap={{}}
          currentSurahNumber={1}
          currentSurahName="الفاتحة"
          onRateAyah={() => {}}
          onSnoozeAyah={() => {}}
          onRemoveAyah={() => {}}
          onStartSurahReview={() => {}}
          onBackToRecite={() => {}}
        />
      </LanguageProvider>
    );
    expect(emptyHtml).toContain('جدول المراجعة الذكي جاهز');

    const populatedHtml = renderToStaticMarkup(
      <LanguageProvider>
        <SpacedRepetitionPanel
          srsMap={{
            '67:1': {
              status: 'needs-review',
              intervalDays: 1,
              nextReviewDate: '2020-01-01',
              repetitions: 0,
              lastReviewedAt: '2019-12-31T08:00:00.000Z',
            },
          }}
          currentSurahNumber={67}
          currentSurahName="الملك"
          onRateAyah={() => {}}
          onSnoozeAyah={() => {}}
          onRemoveAyah={() => {}}
          onStartSurahReview={() => {}}
          onBackToRecite={() => {}}
        />
      </LanguageProvider>
    );
    expect(populatedHtml).toContain('توزيع المراجعة خلال ٧ أيام');
    expect(populatedHtml).toContain('الملك');
    expect(populatedHtml).toContain('راجع الآن');
  });

  it('renders TodayPathCard with resume position, daily Wird, and setup guide action', () => {
    const html = renderToStaticMarkup(
      <LanguageProvider>
        <TodayPathCard
          currentSurahNumber={2}
          activeAyahNumber={255}
          activePageNumber={42}
          savedResumePos={{ surahNumber: 2, ayahNumber: 255, pageNumber: 42 }}
          personalKhatmaPlan={{
            targetDays: 30,
            availableMinutesPerDay: 20,
            pagesPerDay: 20,
            pagesPerPrayer: 4,
            createdAt: '2026-04-01T00:00:00.000Z',
            completedPages: 40,
            dailyReadLog: {
              date: new Date().toISOString().slice(0, 10),
              pages: [41, 42],
            },
          }}
          onContinueReading={() => {}}
          onOpenKhatmaPlanner={() => {}}
          onOpenReviewSchedule={() => {}}
          onReopenOnboarding={() => {}}
        />
      </LanguageProvider>
    );

    expect(html).toContain('مسار اليوم');
    expect(html).toContain('متابعة القراءة');
    expect(html).toContain('الورد اليومي');
    expect(html).toContain('المراجعة الذكية');
    expect(html).toContain('دليل البدء');
    expect(html).toContain('البقرة');
  });
});
