import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { KidsSmartReviewCard } from '../components/KidsSmartReviewCard';
import { LanguageProvider } from '../utils/i18n';
import {
  createKidProfile,
  recordKidAyahCycle,
  sanitizeKidsHifzState,
} from '../utils/kidsHifzStore';
import {
  KIDS_REVIEW_BONUS_STARS,
  buildKidsReviewSuggestions,
  completeKidSurahReview,
  computeNextKidReviewRecord,
  formatKidReviewDueLabel,
} from '../utils/kidsSpacedRepetition';

describe('Kids spaced repetition scheduler', () => {
  it('advances kid review intervals along 1 -> 3 -> 7 -> 14 -> 30 days', () => {
    const base = new Date(2026, 3, 10);
    const r1 = computeNextKidReviewRecord(undefined, base);
    expect(r1.intervalDays).toBe(1);
    expect(r1.nextReviewDate).toBe('2026-04-11');

    const r2 = computeNextKidReviewRecord(r1, base);
    expect(r2.intervalDays).toBe(3);

    const r3 = computeNextKidReviewRecord(r2, base);
    expect(r3.intervalDays).toBe(7);

    const r4 = computeNextKidReviewRecord(r3, base);
    expect(r4.intervalDays).toBe(14);

    const r5 = computeNextKidReviewRecord(r4, base);
    expect(r5.intervalDays).toBe(30);

    const r6 = computeNextKidReviewRecord(r5, base);
    expect(r6.intervalDays).toBe(30);
  });

  it('seeds reviewSchedule on newly mastered ayahs and sanitizes corrupted records', () => {
    let profile = createKidProfile('سارة', 'star', 'kid_sara');
    profile = recordKidAyahCycle(profile, 112, 1, true);
    expect(profile.reviewSchedule?.['112:1']).toBeDefined();
    expect(profile.reviewSchedule?.['112:1'].intervalDays).toBe(1);

    const sanitized = sanitizeKidsHifzState({
      activeProfileId: 'kid_sara',
      profiles: [
        {
          ...profile,
          reviewSchedule: {
            '112:1': profile.reviewSchedule!['112:1'],
            'bad-key': {
              lastReviewedDate: '2026-04-10',
              intervalDays: 3,
              nextReviewDate: '2026-04-13',
              reviewCount: 1,
            },
            '112:2': {
              lastReviewedDate: 'invalid',
              intervalDays: 3,
              nextReviewDate: '2026-04-13',
              reviewCount: 1,
            },
          },
        },
      ],
    });
    expect(Object.keys(sanitized.profiles[0].reviewSchedule || {})).toEqual(['112:1']);
  });

  it('prioritizes supervisor retries, surfaces legacy mastered ayahs, and awards bonus stars once', () => {
    const today = new Date(2026, 3, 10);
    const profile = {
      ...createKidProfile('يوسف', 'crown', 'kid_yusuf'),
      stars: 5,
      masteredAyahKeys: ['112:1', '112:2', '108:1'],
      retryRequestedKeys: ['114:1'],
      reviewSchedule: {
        '108:1': {
          lastReviewedDate: '2026-04-09',
          intervalDays: 7,
          nextReviewDate: '2026-04-16',
          reviewCount: 2,
        },
      },
    };

    const summary = buildKidsReviewSuggestions(profile, today);
    expect(summary.retryFlaggedCount).toBe(1);
    expect(summary.nextSuggestion?.surahNumber).toBe(114);
    expect(summary.groups.find((g) => g.surahNumber === 112)?.dueCount).toBe(2);
    expect(summary.groups.find((g) => g.surahNumber === 108)?.dueCount).toBe(0);

    // Completing due review grants +2 bonus stars and clears retry flag
    const done1 = completeKidSurahReview(profile, 114, [1], today);
    expect(done1.starsEarned).toBe(KIDS_REVIEW_BONUS_STARS);
    expect(done1.updatedProfile.stars).toBe(7);
    expect(done1.updatedProfile.retryRequestedKeys).toEqual([]);

    // Re-completing same ayah on the same day doesn't duplicate bonus stars
    const done2 = completeKidSurahReview(done1.updatedProfile, 114, [1], today);
    expect(done2.starsEarned).toBe(0);
    expect(done2.updatedProfile.stars).toBe(7);

    expect(formatKidReviewDueLabel(-1, 'ar')).toBe('جاهزة للمراجعة');
    expect(formatKidReviewDueLabel(0, 'en')).toBe('Due today');
    expect(formatKidReviewDueLabel(3, 'ar')).toBe('بعد 3 أيام');
  });

  it('renders KidsSmartReviewCard for due reviews and stays hidden when profile has no mastered ayahs', () => {
    const emptyProfile = createKidProfile('نور', 'moon', 'kid_noor');
    const emptyHtml = renderToStaticMarkup(
      <LanguageProvider>
        <KidsSmartReviewCard
          profile={emptyProfile}
          onStartReview={() => {}}
          onCompleteReview={() => {}}
        />
      </LanguageProvider>
    );
    expect(emptyHtml).toBe('');

    const dueProfile = {
      ...emptyProfile,
      masteredAyahKeys: ['112:1', '112:2'],
    };
    const dueHtml = renderToStaticMarkup(
      <LanguageProvider>
        <KidsSmartReviewCard
          profile={dueProfile}
          onStartReview={() => {}}
          onCompleteReview={() => {}}
        />
      </LanguageProvider>
    );
    expect(dueHtml).toContain('مراجعة اليوم الذكية');
    expect(dueHtml).toContain('الإخلاص');
    expect(dueHtml).toContain('ابدأ المراجعة');
  });
});
