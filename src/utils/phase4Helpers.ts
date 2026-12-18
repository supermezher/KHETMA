import { SurahData } from '../data/quranService';
import { SURAHS_LIST } from '../data/quranMetadata';
import { normalizeArabicText } from './arabicNormalize';

export interface MutashabihCoord {
  surahNumber: number;
  ayahNumber: number;
}

export interface MutashabihMatch {
  surahNumber: number;
  surahName: string;
  ayahNumber: number;
  text?: string;
  similarity: number;
  source: 'curated' | 'similar';
}

export interface MutashabihCluster {
  topicAr: string;
  topicEn: string;
  verses: MutashabihCoord[];
}

export const CURATED_MUTASHABIHAT_CLUSTERS: MutashabihCluster[] = [
  {
    topicAr: 'افتتاح السور بالحمد لله',
    topicEn: 'Opening Praise (Al-Hamdulillah)',
    verses: [
      { surahNumber: 1, ayahNumber: 2 },
      { surahNumber: 6, ayahNumber: 1 },
      { surahNumber: 18, ayahNumber: 1 },
      { surahNumber: 34, ayahNumber: 1 },
      { surahNumber: 35, ayahNumber: 1 },
    ],
  },
  {
    topicAr: 'أولئك على هدى من ربهم وأولئك هم المفلحون',
    topicEn: 'Guided and Successful',
    verses: [
      { surahNumber: 2, ayahNumber: 5 },
      { surahNumber: 31, ayahNumber: 5 },
    ],
  },
  {
    topicAr: 'ذلك / تنزيل الكتاب لا ريب فيه',
    topicEn: 'Revelation of the Book Without Doubt',
    verses: [
      { surahNumber: 2, ayahNumber: 2 },
      { surahNumber: 32, ayahNumber: 2 },
    ],
  },
  {
    topicAr: 'سجود الملائكة لآدم وإباء إبليس',
    topicEn: 'Angels Prostrating to Adam',
    verses: [
      { surahNumber: 2, ayahNumber: 34 },
      { surahNumber: 7, ayahNumber: 11 },
      { surahNumber: 17, ayahNumber: 61 },
      { surahNumber: 18, ayahNumber: 50 },
      { surahNumber: 20, ayahNumber: 116 },
    ],
  },
  {
    topicAr: 'واتقوا يوماً لا تجزي نفس عن نفس شيئاً',
    topicEn: 'Guard Against a Day When No Soul Avails Another',
    verses: [
      { surahNumber: 2, ayahNumber: 48 },
      { surahNumber: 2, ayahNumber: 123 },
    ],
  },
  {
    topicAr: 'قتْلُ الأنبياء بغير الحق والكفر بآيات الله',
    topicEn: 'Rejecting Signs & Transgressing Against Prophets',
    verses: [
      { surahNumber: 2, ayahNumber: 61 },
      { surahNumber: 3, ayahNumber: 21 },
      { surahNumber: 3, ayahNumber: 112 },
    ],
  },
  {
    topicAr: 'الإيمان بالله وما أنزل إلى الرسل',
    topicEn: 'Belief in Allah and All Revelations',
    verses: [
      { surahNumber: 2, ayahNumber: 136 },
      { surahNumber: 3, ayahNumber: 84 },
    ],
  },
  {
    topicAr: 'تلك أمة قد خلت لها ما كسبت',
    topicEn: 'A Community That Has Passed Away',
    verses: [
      { surahNumber: 2, ayahNumber: 134 },
      { surahNumber: 2, ayahNumber: 141 },
    ],
  },
  {
    topicAr: 'الأكل من طيبات ما رزق الله',
    topicEn: 'Eating From Lawful Pure Provisions',
    verses: [
      { surahNumber: 2, ayahNumber: 168 },
      { surahNumber: 2, ayahNumber: 172 },
      { surahNumber: 5, ayahNumber: 88 },
    ],
  },
  {
    topicAr: 'ما حُرّم من الميتة والدم ولحم الخنزير',
    topicEn: 'Prohibited Foods',
    verses: [
      { surahNumber: 2, ayahNumber: 173 },
      { surahNumber: 5, ayahNumber: 3 },
      { surahNumber: 6, ayahNumber: 145 },
      { surahNumber: 16, ayahNumber: 115 },
    ],
  },
  {
    topicAr: 'جزاء الذين آمنوا وعملوا الصالحات',
    topicEn: 'Gardens Beneath Which Rivers Flow',
    verses: [
      { surahNumber: 2, ayahNumber: 25 },
      { surahNumber: 4, ayahNumber: 57 },
      { surahNumber: 4, ayahNumber: 122 },
    ],
  },
  {
    topicAr: 'التحدي بالإتيان بسورة أو عشر سور من مثله',
    topicEn: 'The Challenge to Produce a Like Surah',
    verses: [
      { surahNumber: 2, ayahNumber: 23 },
      { surahNumber: 10, ayahNumber: 38 },
      { surahNumber: 11, ayahNumber: 13 },
    ],
  },
  {
    topicAr: 'المسارعة والمسابقة إلى مغفرة الله والجنة',
    topicEn: 'Hasten & Race Toward Forgiveness and Paradise',
    verses: [
      { surahNumber: 3, ayahNumber: 133 },
      { surahNumber: 57, ayahNumber: 21 },
    ],
  },
  {
    topicAr: 'كل نفس ذائقة الموت',
    topicEn: 'Every Soul Will Taste Death',
    verses: [
      { surahNumber: 3, ayahNumber: 185 },
      { surahNumber: 21, ayahNumber: 35 },
      { surahNumber: 29, ayahNumber: 57 },
    ],
  },
  {
    topicAr: 'السير في الأرض والنظر في عاقبة المكذبين',
    topicEn: 'Travel Through the Land and Observe the End of Deniers',
    verses: [
      { surahNumber: 6, ayahNumber: 11 },
      { surahNumber: 27, ayahNumber: 69 },
      { surahNumber: 29, ayahNumber: 20 },
      { surahNumber: 30, ayahNumber: 42 },
    ],
  },
  {
    topicAr: 'إن في ذلك لآية لقوم يتفكرون',
    topicEn: 'Signs for a People Who Reflect',
    verses: [
      { surahNumber: 16, ayahNumber: 11 },
      { surahNumber: 16, ayahNumber: 69 },
      { surahNumber: 45, ayahNumber: 13 },
    ],
  },
  {
    topicAr: 'التعجب من البعث بعد الموت والتراب',
    topicEn: 'Questioning Resurrection From Dust & Bones',
    verses: [
      { surahNumber: 17, ayahNumber: 49 },
      { surahNumber: 17, ayahNumber: 98 },
      { surahNumber: 23, ayahNumber: 82 },
      { surahNumber: 32, ayahNumber: 10 },
      { surahNumber: 37, ayahNumber: 16 },
      { surahNumber: 56, ayahNumber: 47 },
    ],
  },
  {
    topicAr: 'تلك آيات الكتاب المبين',
    topicEn: 'Verses of the Clear Book',
    verses: [
      { surahNumber: 12, ayahNumber: 1 },
      { surahNumber: 26, ayahNumber: 2 },
      { surahNumber: 28, ayahNumber: 2 },
    ],
  },
  {
    topicAr: 'وما تفرقوا إلا من بعد ما جاءهم العلم',
    topicEn: 'Dividing Only After Clear Knowledge Came',
    verses: [
      { surahNumber: 42, ayahNumber: 14 },
      { surahNumber: 45, ayahNumber: 17 },
      { surahNumber: 98, ayahNumber: 4 },
    ],
  },
  {
    topicAr: 'فسبح باسم ربك العظيم',
    topicEn: 'Glorify the Name of Your Lord, the Most Great',
    verses: [
      { surahNumber: 56, ayahNumber: 74 },
      { surahNumber: 56, ayahNumber: 96 },
      { surahNumber: 69, ayahNumber: 52 },
    ],
  },
  {
    topicAr: 'أساطير الأولين عند سماع الآيات',
    topicEn: 'Dismissing Revelation as Tales of the Ancients',
    verses: [
      { surahNumber: 68, ayahNumber: 15 },
      { surahNumber: 83, ayahNumber: 13 },
    ],
  },
  {
    topicAr: 'إن هذه تذكرة فمن شاء اتخذ إلى ربه سبيلاً',
    topicEn: 'This Is a Reminder — Whoever Wills May Take a Path',
    verses: [
      { surahNumber: 73, ayahNumber: 19 },
      { surahNumber: 76, ayahNumber: 29 },
    ],
  },
];

const ARABIC_STOP_WORDS = new Set([
  'في',
  'من',
  'علي',
  'الي',
  'عن',
  'ان',
  'إن',
  'ما',
  'لا',
  'لم',
  'لن',
  'قد',
  'و',
  'او',
  'ثم',
  'هو',
  'هي',
  'هم',
  'هن',
  'كل',
  'بل',
  'اذا',
  'اذ',
  'حتي',
  'الذي',
  'الذين',
  'التي',
  'ذلك',
  'هذه',
  'هذا',
  'بما',
  'فيها',
  'منها',
  'له',
  'لهم',
  'لكم',
  'لنا',
  'به',
  'بهم',
  'بكم',
  'فيه',
  'فيهم',
  'منه',
  'منهم',
  'منكم',
  'عليه',
  'عليهم',
  'عليكم',
  'اليه',
  'اليهم',
  'كان',
  'كانوا',
  'قال',
  'قالوا',
  'يا',
]);

function extractContentTokens(text: string): string[] {
  const norm = normalizeArabicText(text);
  if (!norm) return [];
  return norm
    .split(/\s+/)
    .filter((token) => token.length >= 2 && !ARABIC_STOP_WORDS.has(token));
}

function computeTokenJaccard(tokensA: string[], tokensB: string[]): { score: number; overlapCount: number } {
  if (tokensA.length === 0 || tokensB.length === 0) {
    return { score: 0, overlapCount: 0 };
  }
  const setA = new Set(tokensA);
  const setB = new Set(tokensB);
  let overlapCount = 0;
  for (const tok of setA) {
    if (setB.has(tok)) overlapCount += 1;
  }
  const unionSize = setA.size + setB.size - overlapCount;
  if (unionSize <= 0) return { score: 0, overlapCount: 0 };
  return {
    score: overlapCount / unionSize,
    overlapCount,
  };
}

export function getCuratedMutashabihatForAyah(
  surahNumber: number,
  ayahNumber: number
): { cluster: MutashabihCluster; siblings: MutashabihCoord[] } | null {
  for (const cluster of CURATED_MUTASHABIHAT_CLUSTERS) {
    const containsTarget = cluster.verses.some(
      (v) => v.surahNumber === surahNumber && v.ayahNumber === ayahNumber
    );
    if (containsTarget) {
      const siblings = cluster.verses.filter(
        (v) => !(v.surahNumber === surahNumber && v.ayahNumber === ayahNumber)
      );
      if (siblings.length > 0) {
        return { cluster, siblings };
      }
    }
  }
  return null;
}

export function findMutashabihatMatches(params: {
  surahNumber: number;
  ayahNumber: number;
  ayahText: string;
  poolSurahs: SurahData[];
  maxResults?: number;
}): {
  clusterTopic?: { ar: string; en: string };
  matches: MutashabihMatch[];
} {
  const { surahNumber, ayahNumber, ayahText, poolSurahs, maxResults = 10 } = params;

  const surahLookup = new Map<number, SurahData>();
  for (const surah of poolSurahs) {
    if (surah?.meta?.number) {
      surahLookup.set(surah.meta.number, surah);
    }
  }

  const targetTokens = extractContentTokens(ayahText);
  const results: MutashabihMatch[] = [];
  const seenKeys = new Set<string>([`${surahNumber}:${ayahNumber}`]);

  // 1) Curated Mutashabihat cluster siblings (works immediately offline & online)
  const curated = getCuratedMutashabihatForAyah(surahNumber, ayahNumber);
  if (curated) {
    for (const coord of curated.siblings) {
      const key = `${coord.surahNumber}:${coord.ayahNumber}`;
      if (seenKeys.has(key)) continue;
      seenKeys.add(key);

      const meta = SURAHS_LIST[coord.surahNumber - 1];
      const cachedSurah = surahLookup.get(coord.surahNumber);
      const cachedAyah = cachedSurah?.ayahs.find((a) => a.numberInSurah === coord.ayahNumber);

      let similarity = 0.85;
      if (cachedAyah?.text) {
        const { score } = computeTokenJaccard(targetTokens, extractContentTokens(cachedAyah.text));
        similarity = Math.max(0.6, Math.round(score * 100) / 100);
      }

      results.push({
        surahNumber: coord.surahNumber,
        surahName: meta?.name || cachedSurah?.meta.name || `${coord.surahNumber}`,
        ayahNumber: coord.ayahNumber,
        text: cachedAyah?.text,
        similarity,
        source: 'curated',
      });
    }
  }

  // 2) Live similarity scan across all locally cached Surahs for dynamic discovery
  if (targetTokens.length >= 2) {
    const similarCandidates: MutashabihMatch[] = [];
    for (const surah of poolSurahs) {
      if (!surah?.meta?.number || !Array.isArray(surah.ayahs)) continue;
      for (const candidate of surah.ayahs) {
        const key = `${surah.meta.number}:${candidate.numberInSurah}`;
        if (seenKeys.has(key)) continue;

        const candTokens = extractContentTokens(candidate.text);
        if (candTokens.length < 2) continue;

        const { score, overlapCount } = computeTokenJaccard(targetTokens, candTokens);
        const minOverlapRequired = Math.min(targetTokens.length, candTokens.length) <= 3 ? 2 : 3;
        if (overlapCount >= minOverlapRequired && score >= 0.36) {
          seenKeys.add(key);
          similarCandidates.push({
            surahNumber: surah.meta.number,
            surahName: surah.meta.name,
            ayahNumber: candidate.numberInSurah,
            text: candidate.text,
            similarity: Math.round(score * 100) / 100,
            source: 'similar',
          });
        }
      }
    }

    similarCandidates.sort((a, b) => b.similarity - a.similarity || a.surahNumber - b.surahNumber);
    for (const item of similarCandidates) {
      if (results.length >= maxResults) break;
      results.push(item);
    }
  }

  return {
    clusterTopic: curated ? { ar: curated.cluster.topicAr, en: curated.cluster.topicEn } : undefined,
    matches: results.slice(0, maxResults),
  };
}

/**
 * Formats byte counts into readable KB / MB / GB labels in Arabic or English.
 */
export function formatStorageBytes(bytes: number, lang: 'ar' | 'en' = 'ar'): string {
  const safeBytes = Number.isFinite(bytes) && bytes > 0 ? bytes : 0;
  const kb = 1024;
  const mb = kb * 1024;
  const gb = mb * 1024;

  if (safeBytes < kb) {
    const val = Math.round(safeBytes);
    return lang === 'en' ? `${val} B` : `${val} بايت`;
  }
  if (safeBytes < mb) {
    const val = (safeBytes / kb).toFixed(safeBytes < 10 * kb ? 1 : 0);
    return lang === 'en' ? `${val} KB` : `${val} ك.ب`;
  }
  if (safeBytes < gb) {
    const val = (safeBytes / mb).toFixed(1);
    return lang === 'en' ? `${val} MB` : `${val} م.ب`;
  }
  const val = (safeBytes / gb).toFixed(2);
  return lang === 'en' ? `${val} GB` : `${val} ج.ب`;
}
