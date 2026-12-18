import { SURAHS_LIST, getSurahDisplayName } from '../data/quranMetadata';
import type { SrsRecord } from './memorizationHelpers';
import type { KhatmaPlan } from './personalKhatma';
import type { LastReadingPosition } from './appTheme';

export interface DueSurahQueueItem {
  surahNumber: number;
  surahNameAr: string;
  surahNameEn: string;
  dueCount: number;
  firstDueAyah: number;
  lastDueAyah: number;
}

export interface GlobalSrsSummary {
  totalTracked: number;
  masteredCount: number;
  goodCount: number;
  needsReviewCount: number;
  dueCount: number;
  dueBySurah: DueSurahQueueItem[];
}

const SRS_KEY_RE = /^(\d+):(\d+)$/;

/**
 * Aggregates tracked Hifz SRS cards across all 114 Surahs and groups overdue
 * cards by Surah (ordered by most overdue first, then Surah index).
 */
export function summarizeGlobalSrsQueue(
  srsMap: Record<string, SrsRecord> | null | undefined,
  todayDateStr: string
): GlobalSrsSummary {
  if (!srsMap || typeof srsMap !== 'object') {
    return {
      totalTracked: 0,
      masteredCount: 0,
      goodCount: 0,
      needsReviewCount: 0,
      dueCount: 0,
      dueBySurah: [],
    };
  }

  let totalTracked = 0;
  let masteredCount = 0;
  let goodCount = 0;
  let needsReviewCount = 0;
  let dueCount = 0;

  const grouped = new Map<number, { count: number; firstAyah: number; lastAyah: number }>();

  for (const [key, rec] of Object.entries(srsMap)) {
    if (!rec || typeof rec !== 'object') continue;
    const match = SRS_KEY_RE.exec(key);
    if (!match) continue;

    const surahNumber = Number(match[1]);
    const ayahNumber = Number(match[2]);
    const meta = SURAHS_LIST[surahNumber - 1];
    if (!meta || ayahNumber < 1 || ayahNumber > meta.numberOfAyahs) continue;

    totalTracked += 1;
    if (rec.status === 'mastered') masteredCount += 1;
    else if (rec.status === 'good') goodCount += 1;
    else needsReviewCount += 1;

    const isDue = !rec.nextReviewDate || rec.nextReviewDate <= todayDateStr;
    if (isDue) {
      dueCount += 1;
      const prev = grouped.get(surahNumber);
      if (!prev) {
        grouped.set(surahNumber, {
          count: 1,
          firstAyah: ayahNumber,
          lastAyah: ayahNumber,
        });
      } else {
        prev.count += 1;
        if (ayahNumber < prev.firstAyah) prev.firstAyah = ayahNumber;
        if (ayahNumber > prev.lastAyah) prev.lastAyah = ayahNumber;
      }
    }
  }

  const dueBySurah: DueSurahQueueItem[] = [];
  for (const [surahNumber, info] of grouped.entries()) {
    const meta = SURAHS_LIST[surahNumber - 1];
    if (!meta) continue;
    dueBySurah.push({
      surahNumber,
      surahNameAr: getSurahDisplayName(meta, 'ar'),
      surahNameEn: getSurahDisplayName(meta, 'en'),
      dueCount: info.count,
      firstDueAyah: info.firstAyah,
      lastDueAyah: info.lastAyah,
    });
  }

  dueBySurah.sort((a, b) => b.dueCount - a.dueCount || a.surahNumber - b.surahNumber);

  return {
    totalTracked,
    masteredCount,
    goodCount,
    needsReviewCount,
    dueCount,
    dueBySurah,
  };
}

export interface DueSurahSpan {
  start: number;
  end: number;
  trackedDueAyahs: number[];
}

/**
 * Computes the optimal Ayah range inside a Surah to focus overdue SRS reviews.
 * Anchors at the first overdue tracked card and spans up to `maxSpan` Ayahs
 * (capped by the last overdue card or Surah end).
 */
export function computeDueSpanForSurah(
  totalAyahsInSurah: number,
  srsMap: Record<string, SrsRecord> | null | undefined,
  surahNumber: number,
  todayDateStr: string,
  maxSpan = 15
): DueSurahSpan | null {
  if (!srsMap || totalAyahsInSurah <= 0) return null;

  const trackedDueAyahs: number[] = [];
  for (let ayahNum = 1; ayahNum <= totalAyahsInSurah; ayahNum += 1) {
    const rec = srsMap[`${surahNumber}:${ayahNum}`];
    if (rec && (!rec.nextReviewDate || rec.nextReviewDate <= todayDateStr)) {
      trackedDueAyahs.push(ayahNum);
    }
  }

  if (trackedDueAyahs.length === 0) return null;

  const first = trackedDueAyahs[0];
  const last = trackedDueAyahs[trackedDueAyahs.length - 1];
  const safeMaxSpan = Math.max(1, Math.round(maxSpan));
  const end = Math.min(totalAyahsInSurah, last, first + safeMaxSpan - 1);

  return {
    start: first,
    end: Math.max(first, end),
    trackedDueAyahs,
  };
}

export type WirdResumeTarget = {
  surahNumber: number;
  ayahNumber: number;
  targetPage: number;
};

/**
 * Finds the Surah start closest to a Mushaf page when exact page data isn't loaded yet,
 * and resolves the best resume coordinate for a user's Daily Wird.
 */
export function resolveWirdResumeTarget(
  personalPlan: KhatmaPlan | null,
  savedResumePos: Pick<LastReadingPosition, 'surahNumber' | 'ayahNumber' | 'page'> | null
): WirdResumeTarget {
  if (
    savedResumePos &&
    savedResumePos.surahNumber >= 1 &&
    savedResumePos.surahNumber <= 114 &&
    savedResumePos.ayahNumber >= 1
  ) {
    return {
      surahNumber: savedResumePos.surahNumber,
      ayahNumber: savedResumePos.ayahNumber,
      targetPage: savedResumePos.page || SURAHS_LIST[savedResumePos.surahNumber - 1]?.startPage || 1,
    };
  }

  const targetPage =
    typeof personalPlan?.lastSyncedMushafPage === 'number' && personalPlan.lastSyncedMushafPage >= 1
      ? Math.min(604, Math.max(1, Math.round(personalPlan.lastSyncedMushafPage)))
      : Math.min(604, Math.max(1, (personalPlan?.completedPages ?? 0) + 1));

  let matchedSurah = SURAHS_LIST[0];
  for (const s of SURAHS_LIST) {
    if (s.startPage <= targetPage) {
      matchedSurah = s;
    } else {
      break;
    }
  }

  return {
    surahNumber: matchedSurah.number,
    ayahNumber: 1,
    targetPage,
  };
}

export interface HifzSessionSummaryInput {
  surahTitle: string;
  rangeStart: number;
  rangeEnd: number;
  masteredCount: number;
  totalInRange: number;
  dueInRange: number;
  quizCorrect?: number;
  quizTotal?: number;
  isEnglish: boolean;
}

/**
 * Formats a concise, plain-text progress summary of a Hifz study session
 * for copying or sharing with a teacher / parent.
 */
export function formatHifzSessionSummaryText(input: HifzSessionSummaryInput): string {
  const {
    surahTitle,
    rangeStart,
    rangeEnd,
    masteredCount,
    totalInRange,
    dueInRange,
    quizCorrect,
    quizTotal,
    isEnglish,
  } = input;

  const masteryPct = totalInRange > 0 ? Math.round((masteredCount / totalInRange) * 100) : 0;
  const hasQuiz = typeof quizTotal === 'number' && quizTotal > 0;
  const quizPct = hasQuiz ? Math.round(((quizCorrect || 0) / quizTotal!) * 100) : null;

  if (isEnglish) {
    const lines = [
      `Bayan Hifz Progress — ${surahTitle}`,
      `Range: Ayahs ${rangeStart}–${rangeEnd} (${totalInRange} verses)`,
      `Mastered: ${masteredCount}/${totalInRange} (${masteryPct}%) · Remaining due: ${dueInRange}`,
    ];
    if (hasQuiz && quizPct !== null) {
      lines.push(`Retention Quiz: ${quizCorrect}/${quizTotal} (${quizPct}%)`);
    }
    return lines.join('\n');
  }

  const lines = [
    `تقرير جلسة الحفظ (بيان) — ${surahTitle}`,
    `النطاق: الآيات ${rangeStart} إلى ${rangeEnd} (${totalInRange} آية)`,
    `الإتقان: ${masteredCount}/${totalInRange} (${masteryPct}%) · مستحق للمراجعة: ${dueInRange}`,
  ];
  if (hasQuiz && quizPct !== null) {
    lines.push(`اختبار التثبيت: ${quizCorrect}/${quizTotal} (${quizPct}%)`);
  }
  return lines.join('\n');
}
