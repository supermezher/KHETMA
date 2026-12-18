import { resolveNextTabIndex } from './phase8Helpers';

export const TAJWEED_ENCYCLOPEDIA_TABS = ['rules', 'makharij', 'lab', 'quiz'] as const;
export const SURAH_PICKER_TABS = ['surahs', 'ayahs'] as const;
export const SURAH_REVELATION_FILTERS = ['all', 'meccan', 'medinan', 'juz30'] as const;

/**
 * Clamps numeric inputs cleanly into [min, max], returning fallback when invalid.
 */
export function clampNumericInput(
  rawValue: number | string,
  min: number,
  max: number,
  fallback: number
): number {
  const num = typeof rawValue === 'number' ? rawValue : Number(rawValue);
  if (!Number.isFinite(num)) return fallback;
  return Math.min(max, Math.max(min, Math.round(num)));
}

/**
 * Resolves A-B loop Ayah boundaries cleanly so 1 <= start <= end <= totalAyahs.
 */
export function resolveAudioRangeSelection(
  currentStart: number,
  currentEnd: number,
  newValue: number | string,
  totalAyahs: number,
  changedBound: 'start' | 'end'
): { start: number; end: number } {
  const safeTotal = Math.max(1, Math.floor(totalAyahs) || 1);
  const clampedStart = clampNumericInput(currentStart, 1, safeTotal, 1);
  const clampedEnd = clampNumericInput(currentEnd, clampedStart, safeTotal, clampedStart);
  const nextVal = clampNumericInput(newValue, 1, safeTotal, changedBound === 'start' ? clampedStart : clampedEnd);

  if (changedBound === 'start') {
    return {
      start: nextVal,
      end: Math.max(nextVal, clampedEnd),
    };
  }

  return {
    start: Math.min(clampedStart, nextVal),
    end: nextVal,
  };
}

/**
 * Resolves the target tab key for horizontal RTL/LTR keyboard navigation, or null if unhandled.
 */
export function resolveTargetTabByKey<T extends string>(
  currentTab: T,
  orderedTabs: readonly T[],
  key: string,
  isRtl: boolean
): T | null {
  const currentIdx = orderedTabs.indexOf(currentTab);
  if (currentIdx < 0) return null;
  const nextIdx = resolveNextTabIndex(currentIdx, key, orderedTabs.length, isRtl);
  if (nextIdx === null) return null;
  return orderedTabs[nextIdx] ?? null;
}
