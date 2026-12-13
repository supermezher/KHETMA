import { describe, expect, it } from 'vitest';
import {
  DEFAULT_MUSHAF_FONT_ID,
  DEFAULT_RIWAYAH_ID,
  MUSHAF_FONTS_LIST,
  RIWAYAT_LIST,
  buildRiwayahEditionUrl,
  getMushafFontCssStack,
  getMushafFontMeta,
  getRiwayahMeta,
  isValidMushafFontId,
  isValidRiwayahId,
} from '../data/quranEditions';
import { SURAHS_LIST } from '../data/quranMetadata';
import {
  SurahData,
  assembleMushafPageFromSurahs,
  sanitizeAyahText,
} from '../data/quranService';
import {
  getAyahAudioUrl,
  getDefaultReciterForRiwayah,
  getRecitersByRiwayah,
} from '../data/reciters';
import { normalizeArabicText } from '../utils/arabicNormalize';

describe('Quranic Riwayat & Mushaf Calligraphy Registry', () => {
  it('registers all 6 verified Riwayat and 5 Mus’haf fonts with clean defaults', () => {
    expect(RIWAYAT_LIST.map((r) => r.id)).toEqual([
      'hafs',
      'warsh',
      'qalun',
      'doori',
      'shubah',
      'soosi',
    ]);
    expect(MUSHAF_FONTS_LIST.map((f) => f.id)).toEqual([
      'amiri-quran',
      'scheherazade',
      'noto-naskh',
      'lateef',
      'harmattan',
    ]);

    expect(isValidRiwayahId('warsh')).toBe(true);
    expect(isValidRiwayahId('unknown')).toBe(false);
    expect(getRiwayahMeta('invalid').id).toBe(DEFAULT_RIWAYAH_ID);

    expect(isValidMushafFontId('scheherazade')).toBe(true);
    expect(isValidMushafFontId('comic-sans')).toBe(false);
    expect(getMushafFontMeta('invalid').id).toBe(DEFAULT_MUSHAF_FONT_ID);
    expect(getMushafFontCssStack('noto-naskh')).toContain('Noto Naskh Arabic');
    expect(buildRiwayahEditionUrl('ara-quranwarsh', 2)).toBe(
      'https://raw.githubusercontent.com/fawazahmed0/quran-api/1/editions/ara-quranwarsh/2.json'
    );
  });

  it('strictly isolates Riwayah texts when assembling a Mus’haf page from cached Surahs', () => {
    const hafsSurah: SurahData = {
      meta: SURAHS_LIST[0],
      bismillahPre: false,
      riwayahId: 'hafs',
      ayahs: [
        {
          numberInSurah: 4,
          overallNumber: 4,
          text: 'مَـٰلِكِ يَوْمِ ٱلدِّينِ',
          tafsir: '',
          juz: 1,
          page: 1,
          hizbQuarter: 1,
        },
      ],
    };

    const warshSurah: SurahData = {
      meta: SURAHS_LIST[0],
      bismillahPre: false,
      riwayahId: 'warsh',
      ayahs: [
        {
          numberInSurah: 4,
          overallNumber: 4,
          text: 'مَلِكِ يَوْمِ اِ۬لدِّينِ',
          tafsir: '',
          juz: 1,
          page: 1,
          hizbQuarter: 1,
        },
      ],
    };

    const warshPage = assembleMushafPageFromSurahs(1, [hafsSurah, warshSurah], 'warsh');
    expect(warshPage?.riwayahId).toBe('warsh');
    expect(warshPage?.ayahs).toHaveLength(1);
    expect(warshPage?.ayahs[0].text).toBe('مَلِكِ يَوْمِ اِ۬لدِّينِ');

    const qalunPage = assembleMushafPageFromSurahs(1, [hafsSurah, warshSurah], 'qalun');
    expect(qalunPage).toBeNull();
  });

  it('cleans RTL marks, separates fused Rub el Hizb symbols, and strips leading Warsh Bismillah', () => {
    expect(sanitizeAyahText('\u200F۞مَثَلُهُمْ كَمَثَلِ\u200F', 2, 17)).toBe('۞ مَثَلُهُمْ كَمَثَلِ');
    expect(
      sanitizeAyahText('بِسْمِ اِ۬للَّهِ اِ۬لرَّحْمَٰنِ اِ۬لرَّحِيمِ قُلْ هُوَ اَ۬للَّهُ أَحَدٌ', 112, 1)
    ).toBe('قُلْ هُوَ اَ۬للَّهُ أَحَدٌ');
  });

  it('normalizes Extended-A Qira’at diacritics and Maghribi Yeh variants for search', () => {
    const warshText = 'وَإِذْ قَالَ إِبْرَٰهِيمُ رَبِّ أَرِنِے كَيْفَ تُحْيِ اِ۬لْمَوْتَىٰ\u08F0\u200F';
    const normalized = normalizeArabicText(warshText);
    expect(normalized).toContain('ابرهيم');
    expect(normalized).toContain('ارني');
    expect(normalized).toContain('الموتي');
    expect(normalizeArabicText('إِبْرَاهِيمُ')).toBe('ابراهيم');
  });

  it('groups Warsh reciters separately and produces valid everyayah Warsh MP3 URLs', () => {
    const warshReciters = getRecitersByRiwayah('warsh');
    expect(warshReciters.length).toBeGreaterThanOrEqual(3);
    const defaultWarsh = getDefaultReciterForRiwayah('warsh');
    expect(defaultWarsh.riwayahId).toBe('warsh');
    expect(getAyahAudioUrl(defaultWarsh.serverKey, 2, 255)).toBe(
      'https://everyayah.com/data/warsh/warsh_Abdul_Basit_128kbps/002255.mp3'
    );
  });
});
