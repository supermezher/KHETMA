import { SURAHS_LIST } from '../data/quranMetadata';
import type { AyahAudioTarget } from './audioOfflineCache';
import { resolveNextTabIndex } from './phase8Helpers';

/**
 * Builds validated, deduplicated offline audio targets for a Memorization range, Mus'haf page, or due queue.
 */
export function buildMemorizationAudioRefs(
  surahNumber: number,
  ayahs: Array<{ numberInSurah: number }>
): AyahAudioTarget[] {
  const meta = SURAHS_LIST[surahNumber - 1];
  if (!meta || !Array.isArray(ayahs) || ayahs.length === 0) return [];

  const seen = new Set<number>();
  const refs: AyahAudioTarget[] = [];

  for (const item of ayahs) {
    const ayahNum = item?.numberInSurah;
    if (!Number.isInteger(ayahNum) || ayahNum < 1 || ayahNum > meta.numberOfAyahs) continue;
    if (seen.has(ayahNum)) continue;
    seen.add(ayahNum);
    refs.push({ surah: surahNumber, ayah: ayahNum });
  }

  return refs;
}

/**
 * Formats bilingual status feedback after a batch Ayah audio download finishes or pauses.
 */
export function formatMemorizationCacheNotice(
  result: { total: number; cached: number; failed: number; aborted: boolean },
  reciterLabel: string,
  isEnglish: boolean
): { tone: 'ok' | 'err'; text: string } {
  if (result.aborted) {
    return {
      tone: 'ok',
      text: isEnglish
        ? 'Paused offline audio download for this range.'
        : 'تم إيقاف تحميل صوتيات هذا المقطع مؤقتاً.',
    };
  }
  if (result.failed === 0) {
    return {
      tone: 'ok',
      text: isEnglish
        ? `Saved ${result.total} Ayahs offline (${reciterLabel}).`
        : `تم حفظ ${result.total} آية للعمل دون إنترنت بصوت ${reciterLabel}.`,
    };
  }
  return {
    tone: 'err',
    text: isEnglish
      ? `Saved ${result.cached} of ${result.total} Ayahs (${result.failed} failed — check connection).`
      : `تم حفظ ${result.cached} من أصل ${result.total} آية (تعذر ${result.failed} — تحقق من الاتصال).`,
  };
}

/**
 * Handles RTL/LTR WAI-ARIA tablist Arrow/Home/End keyboard navigation and focus transfer.
 */
export function handleTabListKeyNavigation<T extends string>(
  currentIndex: number,
  key: string,
  orderedTabs: readonly T[],
  isRtl: boolean,
  onSelect: (tab: T) => void,
  tabRefs: Record<string, HTMLButtonElement | null>
): boolean {
  const nextIdx = resolveNextTabIndex(currentIndex, key, orderedTabs.length, isRtl);
  if (nextIdx === null) return false;
  const nextTab = orderedTabs[nextIdx];
  if (!nextTab) return false;
  onSelect(nextTab);
  tabRefs[nextTab]?.focus();
  return true;
}
