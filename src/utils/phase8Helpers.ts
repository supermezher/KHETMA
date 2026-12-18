import type { RuqyahItem } from '../data/ruqyahData';
import { SURAHS_LIST } from '../data/quranMetadata';
import type { AyahAudioTarget } from './audioOfflineCache';
import { normalizeArabicText } from './arabicNormalize';

export type RuqyahTabId = 'all' | 'quranic' | 'prophetic' | 'sakina' | 'custom' | 'etiquette';

export const RUQYAH_DAILY_STORAGE_KEY = 'bayan_ruqyah_daily_v1';

export function getLocalDateKey(now: Date = new Date()): string {
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Extracts deduplicated Quranic { surah, ayah } audio references across Ruqyah entries.
 */
export function collectRuqyahAudioRefs(items: RuqyahItem[]): AyahAudioTarget[] {
  const seen = new Set<string>();
  const refs: AyahAudioTarget[] = [];

  for (const item of items) {
    if (!item || item.category !== 'quranic') continue;
    const itemRefs: Array<{ surah: number; ayah: number }> =
      Array.isArray(item.audioSequence) && item.audioSequence.length > 0
        ? item.audioSequence
        : item.surahNumber && item.ayahNumber
        ? [{ surah: item.surahNumber, ayah: item.ayahNumber }]
        : [];

    for (const ref of itemRefs) {
      if (!Number.isInteger(ref.surah) || !Number.isInteger(ref.ayah)) continue;
      const meta = SURAHS_LIST[ref.surah - 1];
      if (!meta || ref.ayah < 1 || ref.ayah > meta.numberOfAyahs) continue;
      const key = `${ref.surah}:${ref.ayah}`;
      if (seen.has(key)) continue;
      seen.add(key);
      refs.push({ surah: ref.surah, ayah: ref.ayah });
    }
  }

  return refs;
}

/**
 * Builds the clamped Ayah target list for caching a child's daily Wird audio offline.
 */
export function buildKidsWirdAyahRefs(
  surahNumber: number,
  startAyah: number,
  endAyah: number
): AyahAudioTarget[] {
  const meta = SURAHS_LIST[surahNumber - 1];
  if (!meta) return [];

  const safeStart = Math.max(1, Math.min(Math.floor(startAyah), meta.numberOfAyahs));
  const safeEnd = Math.max(safeStart, Math.min(Math.floor(endAyah), meta.numberOfAyahs));
  const refs: AyahAudioTarget[] = [];

  for (let ayah = safeStart; ayah <= safeEnd; ayah++) {
    refs.push({ surah: surahNumber, ayah });
  }
  return refs;
}

/**
 * Filters Ruqyah items by category tab, pending completion filter, and Arabic/English query.
 */
export function filterRuqyahItems(
  items: RuqyahItem[],
  activeTab: RuqyahTabId,
  onlyPending: boolean,
  counters: Record<string, number>,
  searchQuery: string
): RuqyahItem[] {
  const rawQuery = searchQuery.trim();
  const normalizedArQuery = normalizeArabicText(rawQuery);
  const lowerLatinQuery = rawQuery.toLowerCase();

  return items.filter((item) => {
    if (onlyPending && (counters[item.id] || 0) >= item.repeatTarget) return false;
    if (activeTab === 'custom' && !item.isCustom) return false;
    if (activeTab === 'quranic' && item.category !== 'quranic') return false;
    if (activeTab === 'prophetic' && item.category !== 'prophetic') return false;
    if (activeTab === 'sakina' && item.category !== 'sakina') return false;

    if (!rawQuery) return true;

    const arHaystack = normalizeArabicText(
      [
        item.title,
        item.source,
        item.arabicText,
        item.virtueAndFadl,
        item.instruction || '',
        item.hadithGrade || '',
      ].join(' ')
    );
    if (normalizedArQuery && arHaystack.includes(normalizedArQuery)) {
      return true;
    }

    const latinHaystack = [
      item.titleEn || '',
      item.sourceEn || '',
      item.virtueAndFadlEn || '',
      item.instructionEn || '',
      item.hadithGradeEn || '',
      item.title,
      item.source,
    ]
      .join(' ')
      .toLowerCase();

    return Boolean(lowerLatinQuery) && latinHaystack.includes(lowerLatinQuery);
  });
}

/**
 * Validates stored daily Ruqyah counters against today's date and valid item targets.
 */
export function sanitizeDailyRuqyahCounters(
  raw: unknown,
  validItems: Array<{ id: string; repeatTarget: number }>,
  todayKey: string
): Record<string, number> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const record = raw as { date?: unknown; counters?: unknown };
  if (record.date !== todayKey || !record.counters || typeof record.counters !== 'object') {
    return {};
  }

  const targetById = new Map<string, number>();
  for (const item of validItems) {
    targetById.set(item.id, item.repeatTarget);
  }

  const clean: Record<string, number> = {};
  for (const [id, val] of Object.entries(record.counters as Record<string, unknown>)) {
    const maxTarget = targetById.get(id);
    if (maxTarget === undefined) continue;
    const count = Number(val);
    if (!Number.isFinite(count) || count <= 0) continue;
    clean[id] = Math.min(maxTarget, Math.floor(count));
  }
  return clean;
}

/**
 * Resolves the next WAI-ARIA tab index for horizontal RTL or LTR tablists.
 */
export function resolveNextTabIndex(
  currentIndex: number,
  key: string,
  totalCount: number,
  isRtl: boolean
): number | null {
  if (totalCount <= 0) return null;
  if (key === 'Home') return 0;
  if (key === 'End') return totalCount - 1;

  if (key === 'ArrowRight') {
    const delta = isRtl ? -1 : 1;
    return (currentIndex + delta + totalCount) % totalCount;
  }
  if (key === 'ArrowLeft') {
    const delta = isRtl ? 1 : -1;
    return (currentIndex + delta + totalCount) % totalCount;
  }
  return null;
}
