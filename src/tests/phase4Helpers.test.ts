import { describe, expect, it } from 'vitest';
import {
  CURATED_MUTASHABIHAT_CLUSTERS,
  findMutashabihatMatches,
  formatStorageBytes,
  getCuratedMutashabihatForAyah,
} from '../utils/phase4Helpers';
import { resolveReaderShortcutAction } from '../utils/phase3Helpers';
import { SURAHS_LIST } from '../data/quranMetadata';
import type { SurahData } from '../data/quranService';

function buildMockSurah(surahNumber: number, ayahs: { num: number; text: string }[]): SurahData {
  return {
    meta: SURAHS_LIST[surahNumber - 1],
    bismillahPre: surahNumber !== 1 && surahNumber !== 9,
    riwayahId: 'hafs',
    ayahs: ayahs.map((a, idx) => ({
      numberInSurah: a.num,
      overallNumber: surahNumber * 100 + idx + 1,
      text: a.text,
      tafsir: 'تفسير تجريبي',
      juz: SURAHS_LIST[surahNumber - 1]?.juzNumber || 1,
      page: SURAHS_LIST[surahNumber - 1]?.startPage || 1,
      hizbQuarter: 1,
    })),
  };
}

describe('Phase 4 helpers', () => {
  describe('formatStorageBytes', () => {
    it('formats bytes, kilobytes, megabytes, and gigabytes in Arabic and English', () => {
      expect(formatStorageBytes(0, 'en')).toBe('0 B');
      expect(formatStorageBytes(512, 'ar')).toBe('512 بايت');
      expect(formatStorageBytes(2048, 'en')).toBe('2.0 KB');
      expect(formatStorageBytes(5.5 * 1024 * 1024, 'en')).toBe('5.5 MB');
      expect(formatStorageBytes(5.5 * 1024 * 1024, 'ar')).toBe('5.5 م.ب');
      expect(formatStorageBytes(1.25 * 1024 * 1024 * 1024, 'en')).toBe('1.25 GB');
      expect(formatStorageBytes(-10, 'en')).toBe('0 B');
    });
  });

  describe('Mutashabihat explorer helpers', () => {
    it('returns curated siblings while excluding the source Ayah itself', () => {
      expect(CURATED_MUTASHABIHAT_CLUSTERS.length).toBeGreaterThan(10);
      const curated = getCuratedMutashabihatForAyah(2, 5);
      expect(curated).not.toBeNull();
      expect(curated?.siblings).toEqual([{ surahNumber: 31, ayahNumber: 5 }]);
    });

    it('hydrates curated matches from local pool and adds live lexical similarity matches', () => {
      const baqarah = buildMockSurah(2, [
        {
          num: 5,
          text: 'أُولَـٰئِكَ عَلَىٰ هُدًى مِّن رَّبِّهِمْ ۖ وَأُولَـٰئِكَ هُمُ ٱلْمُفْلِحُونَ',
        },
        {
          num: 25,
          text: 'وَبَشِّرِ ٱلَّذِينَ ءَامَنُوا۟ وَعَمِلُوا۟ ٱلصَّـٰلِحَـٰتِ أَنَّ لَهُمْ جَنَّـٰتٍ تَجْرِى مِن تَحْتِهَا ٱلْأَنْهَـٰرُ',
        },
      ]);
      const luqman = buildMockSurah(31, [
        {
          num: 5,
          text: 'أُولَـٰئِكَ عَلَىٰ هُدًى مِّن رَّبِّهِمْ ۖ وَأُولَـٰئِكَ هُمُ ٱلْمُفْلِحُونَ',
        },
      ]);
      const customSurah = buildMockSurah(4, [
        {
          num: 999,
          text: 'أُولَئِكَ عَلَى هُدًى مِنْ رَبِّهِمْ وَهُمُ الْمُفْلِحُونَ دَائِمًا',
        },
        {
          num: 1,
          text: 'يَا أَيُّهَا النَّاسُ اتَّقُوا رَبَّكُمُ الَّذِي خَلَقَكُمْ مِنْ نَفْسٍ وَاحِدَةٍ',
        },
      ]);

      const { clusterTopic, matches } = findMutashabihatMatches({
        surahNumber: 2,
        ayahNumber: 5,
        ayahText: baqarah.ayahs[0].text,
        poolSurahs: [baqarah, luqman, customSurah],
      });

      expect(clusterTopic?.ar).toBeTruthy();
      expect(matches.some((m) => m.surahNumber === 2 && m.ayahNumber === 5)).toBe(false);

      const luqmanMatch = matches.find((m) => m.surahNumber === 31 && m.ayahNumber === 5);
      expect(luqmanMatch).toBeDefined();
      expect(luqmanMatch?.source).toBe('curated');
      expect(luqmanMatch?.text).toBe(luqman.ayahs[0].text);

      const liveMatch = matches.find((m) => m.surahNumber === 4 && m.ayahNumber === 999);
      expect(liveMatch).toBeDefined();
      expect(liveMatch?.source).toBe('similar');
      expect(liveMatch?.similarity).toBeGreaterThanOrEqual(0.36);

      const unrelatedMatch = matches.find((m) => m.surahNumber === 4 && m.ayahNumber === 1);
      expect(unrelatedMatch).toBeUndefined();
    });
  });

  describe('resolveReaderShortcutAction (? modal shortcut)', () => {
    it('returns open-shortcuts for ? when no form or dialog blocks it', () => {
      expect(
        resolveReaderShortcutAction({
          key: '?',
          dir: 'rtl',
          isFormFieldFocused: false,
          hasExternalDialogOpen: false,
          hasLocalOverlayOpen: false,
        })
      ).toBe('open-shortcuts');

      expect(
        resolveReaderShortcutAction({
          key: '?',
          dir: 'rtl',
          isFormFieldFocused: true,
          hasExternalDialogOpen: false,
          hasLocalOverlayOpen: false,
        })
      ).toBeNull();

      expect(
        resolveReaderShortcutAction({
          key: '?',
          dir: 'rtl',
          isFormFieldFocused: false,
          hasExternalDialogOpen: true,
          hasLocalOverlayOpen: false,
        })
      ).toBeNull();

      expect(
        resolveReaderShortcutAction({
          key: '?',
          ctrlKey: true,
          dir: 'rtl',
          isFormFieldFocused: false,
          hasExternalDialogOpen: false,
          hasLocalOverlayOpen: false,
        })
      ).toBeNull();
    });
  });
});
