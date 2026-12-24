import { SURAHS_LIST, getSurahDisplayName } from '../data/quranMetadata';
import { addDaysLocal, formatLocalDate } from '../data/faithAnalyticsService';
import type { AppLanguage } from './i18n';
import type { KidsProfile, KidsReviewRecord } from './kidsHifzStore';
import { parseSrsKey, diffIsoDays } from './spacedRepetition';

export const KIDS_REVIEW_LADDER_DAYS = [1, 3, 7, 14, 30] as const;
export const KIDS_REVIEW_BONUS_STARS = 2;

export type KidsReviewBucket = 'retry' | 'overdue' | 'due-today' | 'upcoming';

export interface KidsReviewSurahSuggestion {
  surahNumber: number;
  surahNameAr: string;
  surahNameEn: string;
  startAyah: number;
  endAyah: number;
  dueAyahNumbers: number[];
  dueCount: number;
  retryCount: number;
  overdueCount: number;
  totalTracked: number;
  nextDueDate: string;
  daysDelta: number;
  topBucket: KidsReviewBucket;
  currentIntervalDays: number;
}

export interface KidsReviewSummary {
  todayIso: string;
  totalTracked: number;
  dueNowTotal: number;
  overdueCount: number;
  retryFlaggedCount: number;
  nextSuggestion: KidsReviewSurahSuggestion | null;
  groups: KidsReviewSurahSuggestion[];
}

export function computeNextKidReviewRecord(
  prev: KidsReviewRecord | undefined,
  today: Date = new Date()
): KidsReviewRecord {
  const prevInterval = prev?.intervalDays ?? 0;
  const nextIdx = KIDS_REVIEW_LADDER_DAYS.findIndex((d) => d > prevInterval);
  const nextInterval =
    nextIdx === -1
      ? KIDS_REVIEW_LADDER_DAYS[KIDS_REVIEW_LADDER_DAYS.length - 1]
      : KIDS_REVIEW_LADDER_DAYS[nextIdx];

  return {
    lastReviewedDate: formatLocalDate(today),
    intervalDays: nextInterval,
    nextReviewDate: formatLocalDate(addDaysLocal(today, nextInterval)),
    reviewCount: (prev?.reviewCount || 0) + 1,
  };
}

export function createInitialKidReviewRecord(today: Date = new Date()): KidsReviewRecord {
  return {
    lastReviewedDate: formatLocalDate(today),
    intervalDays: 1,
    nextReviewDate: formatLocalDate(addDaysLocal(today, 1)),
    reviewCount: 0,
  };
}

export function buildKidsReviewSuggestions(
  profile: Pick<KidsProfile, 'masteredAyahKeys' | 'retryRequestedKeys' | 'reviewSchedule'>,
  today: Date = new Date()
): KidsReviewSummary {
  const todayIso = formatLocalDate(today);
  const retrySet = new Set(profile.retryRequestedKeys || []);
  const masteredSet = new Set(profile.masteredAyahKeys || []);
  const scheduleMap = profile.reviewSchedule || {};

  const allKeys = new Set<string>([...masteredSet, ...retrySet]);
  const perSurah = new Map<
    number,
    {
      ayahs: number[];
      dueAyahs: number[];
      retryCount: number;
      overdueCount: number;
      earliestDate: string;
      earliestInterval: number;
    }
  >();

  let dueNowTotal = 0;
  let overdueCount = 0;
  let retryFlaggedCount = 0;
  let totalTracked = 0;

  for (const key of allKeys) {
    const parsed = parseSrsKey(key);
    if (!parsed) continue;
    totalTracked += 1;

    const isRetry = retrySet.has(key);
    const rec = scheduleMap[key];
    // Existing mastered ayahs without a schedule record yet become gently eligible today
    const dueDate = isRetry ? todayIso : rec?.nextReviewDate || todayIso;
    const daysDelta = isRetry ? 0 : diffIsoDays(todayIso, dueDate);
    const isDue = isRetry || daysDelta <= 0;
    const isOverdue = !isRetry && daysDelta < 0;

    if (isDue) dueNowTotal += 1;
    if (isOverdue) overdueCount += 1;
    if (isRetry) retryFlaggedCount += 1;

    const bucket = perSurah.get(parsed.surahNumber);
    if (!bucket) {
      perSurah.set(parsed.surahNumber, {
        ayahs: [parsed.ayahNumber],
        dueAyahs: isDue ? [parsed.ayahNumber] : [],
        retryCount: isRetry ? 1 : 0,
        overdueCount: isOverdue ? 1 : 0,
        earliestDate: dueDate,
        earliestInterval: rec?.intervalDays || 1,
      });
    } else {
      bucket.ayahs.push(parsed.ayahNumber);
      if (isDue) bucket.dueAyahs.push(parsed.ayahNumber);
      if (isRetry) bucket.retryCount += 1;
      if (isOverdue) bucket.overdueCount += 1;
      if (dueDate < bucket.earliestDate) {
        bucket.earliestDate = dueDate;
        bucket.earliestInterval = rec?.intervalDays || 1;
      }
    }
  }

  const groups: KidsReviewSurahSuggestion[] = [];
  for (const [surahNumber, data] of perSurah.entries()) {
    data.ayahs.sort((a, b) => a - b);
    data.dueAyahs.sort((a, b) => a - b);
    const meta = SURAHS_LIST[surahNumber - 1];
    const surahNameAr = meta ? getSurahDisplayName(meta, 'ar') : `سورة ${surahNumber}`;
    const surahNameEn = meta ? getSurahDisplayName(meta, 'en') : `Surah ${surahNumber}`;
    const spanAyahs = data.dueAyahs.length > 0 ? data.dueAyahs : data.ayahs;
    const daysDelta = diffIsoDays(todayIso, data.earliestDate);
    const topBucket: KidsReviewBucket =
      data.retryCount > 0
        ? 'retry'
        : data.overdueCount > 0
        ? 'overdue'
        : data.dueAyahs.length > 0
        ? 'due-today'
        : 'upcoming';

    groups.push({
      surahNumber,
      surahNameAr,
      surahNameEn,
      startAyah: spanAyahs[0],
      endAyah: spanAyahs[spanAyahs.length - 1],
      dueAyahNumbers: data.dueAyahs,
      dueCount: data.dueAyahs.length,
      retryCount: data.retryCount,
      overdueCount: data.overdueCount,
      totalTracked: data.ayahs.length,
      nextDueDate: data.earliestDate,
      daysDelta,
      topBucket,
      currentIntervalDays: data.earliestInterval,
    });
  }

  groups.sort((a, b) => {
    const rank = (s: KidsReviewSurahSuggestion) =>
      s.retryCount > 0 ? 0 : s.overdueCount > 0 ? 1 : s.dueCount > 0 ? 2 : 3;
    const rDiff = rank(a) - rank(b);
    if (rDiff !== 0) return rDiff;
    if (b.dueCount !== a.dueCount) return b.dueCount - a.dueCount;
    if (a.nextDueDate !== b.nextDueDate) return a.nextDueDate.localeCompare(b.nextDueDate);
    return a.surahNumber - b.surahNumber;
  });

  const nextSuggestion = groups.find((g) => g.dueCount > 0) || null;

  return {
    todayIso,
    totalTracked,
    dueNowTotal,
    overdueCount,
    retryFlaggedCount,
    nextSuggestion,
    groups,
  };
}

export function completeKidSurahReview(
  profile: KidsProfile,
  surahNumber: number,
  ayahNumbers: number[],
  today: Date = new Date()
): { updatedProfile: KidsProfile; starsEarned: number; reviewedCount: number } {
  const uniqueAyahs = Array.from(
    new Set(ayahNumbers.filter((n) => Number.isInteger(n) && n >= 1))
  );
  if (uniqueAyahs.length === 0) {
    return { updatedProfile: profile, starsEarned: 0, reviewedCount: 0 };
  }

  const todayIso = formatLocalDate(today);
  const nextSchedule: Record<string, KidsReviewRecord> = { ...(profile.reviewSchedule || {}) };
  const retrySet = new Set(profile.retryRequestedKeys || []);
  let hadDueItem = false;

  for (const ayahNum of uniqueAyahs) {
    const key = `${surahNumber}:${ayahNum}`;
    const prev = nextSchedule[key];
    const isDue = retrySet.has(key) || !prev || prev.nextReviewDate <= todayIso;
    if (isDue) hadDueItem = true;
    nextSchedule[key] = computeNextKidReviewRecord(prev, today);
    retrySet.delete(key);
  }

  const starsEarned = hadDueItem ? KIDS_REVIEW_BONUS_STARS : 0;

  return {
    updatedProfile: {
      ...profile,
      stars: profile.stars + starsEarned,
      retryRequestedKeys: Array.from(retrySet),
      reviewSchedule: nextSchedule,
    },
    starsEarned,
    reviewedCount: uniqueAyahs.length,
  };
}

export function formatKidReviewDueLabel(daysDelta: number, lang: AppLanguage): string {
  if (daysDelta < 0) {
    return lang === 'en' ? 'Ready for review' : 'جاهزة للمراجعة';
  }
  if (daysDelta === 0) {
    return lang === 'en' ? 'Due today' : 'مستحقة اليوم';
  }
  if (daysDelta === 1) {
    return lang === 'en' ? 'Tomorrow' : 'غداً';
  }
  if (lang === 'en') return `In ${daysDelta} days`;
  if (daysDelta === 2) return 'بعد يومين';
  return daysDelta <= 10 ? `بعد ${daysDelta} أيام` : `بعد ${daysDelta} يوماً`;
}
