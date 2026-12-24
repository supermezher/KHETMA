import { SURAHS_LIST, getSurahDisplayName } from '../data/quranMetadata';
import { addDaysLocal, formatLocalDate } from '../data/faithAnalyticsService';
import { AppLanguage } from './i18n';
import { SRS_STORAGE_KEY, SrsRating, SrsRecord, StudyTab } from './memorizationHelpers';
import { safeLocalStorage } from './safeStorage';
import { notifyPersonalDataChanged } from './wirdReminders';

export const SRS_UPDATED_EVENT = 'bayan:srs-updated';
export const SRS_INTERVAL_LADDER_DAYS = [1, 3, 7, 14, 30, 60] as const;

export type SrsScheduleBucket = 'overdue' | 'due-today' | 'upcoming' | 'later';

export interface ParsedSrsKey {
  surahNumber: number;
  ayahNumber: number;
}

export interface SrsScheduledItem {
  key: string;
  surahNumber: number;
  ayahNumber: number;
  record: SrsRecord;
  bucket: SrsScheduleBucket;
  daysDelta: number; // <0 overdue, 0 today, >0 future days
}

export interface SrsSurahGroup {
  surahNumber: number;
  surahNameAr: string;
  surahNameEn: string;
  totalTracked: number;
  overdueCount: number;
  dueTodayCount: number;
  dueNowCount: number;
  upcomingWeekCount: number;
  masteredCount: number;
  firstDueAyah: number;
  minAyah: number;
  maxAyah: number;
  earliestReviewDate: string;
  items: SrsScheduledItem[];
}

export interface SrsForecastDay {
  dateIso: string;
  dayOffset: number;
  labelAr: string;
  labelEn: string;
  count: number;
  isToday: boolean;
}

export interface GlobalSrsScheduleSummary {
  todayIso: string;
  totalTracked: number;
  overdueCount: number;
  dueTodayCount: number;
  dueNowTotal: number;
  upcomingWeekCount: number;
  masteredCount: number;
  groups: SrsSurahGroup[];
  forecast: SrsForecastDay[];
  nextDueSurah: {
    surahNumber: number;
    surahNameAr: string;
    surahNameEn: string;
    dueCount: number;
    firstDueAyah: number;
  } | null;
}

const ARABIC_WEEKDAYS = ['الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
const ENGLISH_WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

let pendingMemorizationTab: StudyTab | null = null;

export function setPendingMemorizationTab(tab: StudyTab | null): void {
  pendingMemorizationTab = tab;
}

export function consumePendingMemorizationTab(): StudyTab | null {
  const value = pendingMemorizationTab;
  pendingMemorizationTab = null;
  return value;
}

export function parseSrsKey(key: string): ParsedSrsKey | null {
  const match = /^(\d{1,3}):(\d{1,3})$/.exec(key.trim());
  if (!match) return null;
  const surahNumber = Number(match[1]);
  const ayahNumber = Number(match[2]);
  if (
    !Number.isInteger(surahNumber) ||
    !Number.isInteger(ayahNumber) ||
    surahNumber < 1 ||
    surahNumber > 114 ||
    ayahNumber < 1
  ) {
    return null;
  }
  const meta = SURAHS_LIST[surahNumber - 1];
  if (meta && ayahNumber > meta.numberOfAyahs) return null;
  return { surahNumber, ayahNumber };
}

export function diffIsoDays(fromIso: string, toIso: string): number {
  const [fy, fm, fd] = fromIso.split('-').map(Number);
  const [ty, tm, td] = toIso.split('-').map(Number);
  if (!fy || !fm || !fd || !ty || !tm || !td) return 0;
  return Math.floor((Date.UTC(ty, tm - 1, td) - Date.UTC(fy, fm - 1, fd)) / 86_400_000);
}

/**
 * Ladder-based spaced repetition progression (1 → 3 → 7 → 14 → 30 → 60 days).
 * Fully compatible with existing SrsRecord storage shape.
 */
export function computeLadderIntervalDays(
  prev: SrsRecord | undefined,
  rating: SrsRating
): number {
  if (rating === 'needs-review') return 1;
  const prevInterval = prev?.intervalDays ?? 0;

  if (rating === 'good') {
    if (prevInterval <= 0 || prev?.status === 'needs-review') return 3;
    const nextIdx = SRS_INTERVAL_LADDER_DAYS.findIndex((d) => d > prevInterval);
    if (nextIdx === -1) return 30;
    return Math.min(30, SRS_INTERVAL_LADDER_DAYS[nextIdx]);
  }

  // 'mastered': advance one step further on the ladder (at least 7 days)
  if (prevInterval <= 0 || prev?.status === 'needs-review') return 7;
  const nextIdx = SRS_INTERVAL_LADDER_DAYS.findIndex((d) => d > prevInterval);
  if (nextIdx === -1) return 60;
  const boostedIdx = Math.min(SRS_INTERVAL_LADDER_DAYS.length - 1, nextIdx + (prevInterval < 3 ? 1 : 0));
  return Math.max(7, SRS_INTERVAL_LADDER_DAYS[boostedIdx]);
}

export function computeNextLadderSrsState(
  prev: SrsRecord | undefined,
  rating: SrsRating,
  today: Date = new Date()
): SrsRecord {
  const intervalDays = computeLadderIntervalDays(prev, rating);
  const repetitions = rating === 'needs-review' ? 0 : (prev?.repetitions || 0) + 1;
  return {
    status: rating,
    intervalDays,
    nextReviewDate: formatLocalDate(addDaysLocal(today, intervalDays)),
    repetitions,
    lastReviewedAt: today.toISOString(),
  };
}

export function snoozeSrsRecord(
  prev: SrsRecord,
  days = 1,
  today: Date = new Date()
): SrsRecord {
  const safeDays = Math.max(1, Math.min(14, Math.floor(days)));
  const todayIso = formatLocalDate(today);
  const baseDate = prev.nextReviewDate && prev.nextReviewDate > todayIso ? prev.nextReviewDate : todayIso;
  const [y, m, d] = baseDate.split('-').map(Number);
  const target = new Date(y, m - 1, d);
  target.setDate(target.getDate() + safeDays);
  return {
    ...prev,
    nextReviewDate: formatLocalDate(target),
  };
}

export function loadSrsMap(): Record<string, SrsRecord> {
  const raw = safeLocalStorage.getJSON<Record<string, SrsRecord> | null>(SRS_STORAGE_KEY, null);
  return raw && typeof raw === 'object' ? raw : {};
}

export function saveSrsMap(next: Record<string, SrsRecord>): void {
  safeLocalStorage.setJSON(SRS_STORAGE_KEY, next);
  notifyPersonalDataChanged('srs');
  if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
    window.dispatchEvent(new CustomEvent(SRS_UPDATED_EVENT));
  }
}

export function notifySrsUpdated(): void {
  if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
    window.dispatchEvent(new CustomEvent(SRS_UPDATED_EVENT));
  }
}

export function formatRelativeReviewLabel(daysDelta: number, lang: AppLanguage): string {
  if (daysDelta < 0) {
    const abs = Math.abs(daysDelta);
    if (lang === 'en') return abs === 1 ? '1 day overdue' : `${abs} days overdue`;
    if (abs === 1) return 'متأخرة يوماً واحداً';
    if (abs === 2) return 'متأخرة يومين';
    return abs <= 10 ? `متأخرة ${abs} أيام` : `متأخرة ${abs} يوماً`;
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

export function formatIntervalLabel(days: number, lang: AppLanguage): string {
  const safe = Math.max(1, Math.round(days));
  if (lang === 'en') return safe === 1 ? '1 day' : `${safe} days`;
  if (safe === 1) return 'يوم واحد';
  if (safe === 2) return 'يومان';
  return safe <= 10 ? `${safe} أيام` : `${safe} يوماً`;
}

export function buildGlobalSrsSchedule(
  srsMap: Record<string, SrsRecord>,
  today: Date = new Date()
): GlobalSrsScheduleSummary {
  const todayIso = formatLocalDate(today);
  const groupMap = new Map<number, SrsScheduledItem[]>();

  let totalTracked = 0;
  let overdueCount = 0;
  let dueTodayCount = 0;
  let upcomingWeekCount = 0;
  let masteredCount = 0;

  const forecastCounts = new Array<number>(7).fill(0);

  for (const [key, record] of Object.entries(srsMap || {})) {
    if (!record || typeof record !== 'object' || typeof record.nextReviewDate !== 'string') {
      continue;
    }
    const parsed = parseSrsKey(key);
    if (!parsed) continue;

    const daysDelta = diffIsoDays(todayIso, record.nextReviewDate);
    let bucket: SrsScheduleBucket;
    if (daysDelta < 0 || record.status === 'needs-review' && daysDelta <= 0) {
      bucket = daysDelta < 0 ? 'overdue' : 'due-today';
    } else if (daysDelta === 0) {
      bucket = 'due-today';
    } else if (daysDelta <= 7) {
      bucket = 'upcoming';
    } else {
      bucket = 'later';
    }

    totalTracked += 1;
    if (record.status === 'mastered') masteredCount += 1;
    if (bucket === 'overdue') {
      overdueCount += 1;
      forecastCounts[0] += 1;
    } else if (bucket === 'due-today') {
      dueTodayCount += 1;
      forecastCounts[0] += 1;
    } else if (daysDelta >= 1 && daysDelta <= 7) {
      upcomingWeekCount += 1;
      if (daysDelta <= 6) {
        forecastCounts[daysDelta] += 1;
      }
    }

    const item: SrsScheduledItem = {
      key,
      surahNumber: parsed.surahNumber,
      ayahNumber: parsed.ayahNumber,
      record,
      bucket,
      daysDelta,
    };

    const existing = groupMap.get(parsed.surahNumber);
    if (existing) existing.push(item);
    else groupMap.set(parsed.surahNumber, [item]);
  }

  const groups: SrsSurahGroup[] = [];
  for (const [surahNumber, items] of groupMap.entries()) {
    items.sort((a, b) => a.ayahNumber - b.ayahNumber);
    const meta = SURAHS_LIST[surahNumber - 1];
    const surahNameAr = meta ? getSurahDisplayName(meta, 'ar') : `سورة ${surahNumber}`;
    const surahNameEn = meta ? getSurahDisplayName(meta, 'en') : `Surah ${surahNumber}`;

    let groupOverdue = 0;
    let groupDueToday = 0;
    let groupUpcoming = 0;
    let groupMastered = 0;
    let firstDueAyah = items[0].ayahNumber;
    let foundDue = false;
    let earliestReviewDate = items[0].record.nextReviewDate;

    for (const item of items) {
      if (item.record.nextReviewDate < earliestReviewDate) {
        earliestReviewDate = item.record.nextReviewDate;
      }
      if (item.record.status === 'mastered') groupMastered += 1;
      if (item.bucket === 'overdue') {
        groupOverdue += 1;
        if (!foundDue) {
          firstDueAyah = item.ayahNumber;
          foundDue = true;
        }
      } else if (item.bucket === 'due-today') {
        groupDueToday += 1;
        if (!foundDue) {
          firstDueAyah = item.ayahNumber;
          foundDue = true;
        }
      } else if (item.bucket === 'upcoming') {
        groupUpcoming += 1;
      }
    }

    groups.push({
      surahNumber,
      surahNameAr,
      surahNameEn,
      totalTracked: items.length,
      overdueCount: groupOverdue,
      dueTodayCount: groupDueToday,
      dueNowCount: groupOverdue + groupDueToday,
      upcomingWeekCount: groupUpcoming,
      masteredCount: groupMastered,
      firstDueAyah,
      minAyah: items[0].ayahNumber,
      maxAyah: items[items.length - 1].ayahNumber,
      earliestReviewDate,
      items,
    });
  }

  groups.sort((a, b) => {
    if (b.dueNowCount !== a.dueNowCount) return b.dueNowCount - a.dueNowCount;
    if (a.earliestReviewDate !== b.earliestReviewDate) {
      return a.earliestReviewDate.localeCompare(b.earliestReviewDate);
    }
    return a.surahNumber - b.surahNumber;
  });

  const forecast: SrsForecastDay[] = forecastCounts.map((count, offset) => {
    const d = addDaysLocal(today, offset);
    const weekday = d.getDay();
    return {
      dateIso: formatLocalDate(d),
      dayOffset: offset,
      labelAr: offset === 0 ? 'اليوم' : offset === 1 ? 'غداً' : ARABIC_WEEKDAYS[weekday],
      labelEn: offset === 0 ? 'Today' : offset === 1 ? 'Tomorrow' : ENGLISH_WEEKDAYS[weekday],
      count,
      isToday: offset === 0,
    };
  });

  const firstDueGroup = groups.find((g) => g.dueNowCount > 0) || null;

  return {
    todayIso,
    totalTracked,
    overdueCount,
    dueTodayCount,
    dueNowTotal: overdueCount + dueTodayCount,
    upcomingWeekCount,
    masteredCount,
    groups,
    forecast,
    nextDueSurah: firstDueGroup
      ? {
          surahNumber: firstDueGroup.surahNumber,
          surahNameAr: firstDueGroup.surahNameAr,
          surahNameEn: firstDueGroup.surahNameEn,
          dueCount: firstDueGroup.dueNowCount,
          firstDueAyah: firstDueGroup.firstDueAyah,
        }
      : null,
  };
}
