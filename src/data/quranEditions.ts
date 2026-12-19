import { safeLocalStorage } from '../utils/safeStorage';
import { READER_PREFS_KEY } from '../utils/userBackup';
import { ensureMushafFontLoaded } from '../utils/fontLoader';

export type RiwayahId = 'hafs' | 'warsh' | 'qalun' | 'doori' | 'shubah' | 'soosi';

export type MushafFontId =
  | 'amiri-quran'
  | 'scheherazade'
  | 'noto-naskh'
  | 'lateef'
  | 'harmattan';

export interface RiwayahMeta {
  id: RiwayahId;
  nameAr: string;
  nameEn: string;
  shortAr: string;
  shortEn: string;
  regionAr: string;
  regionEn: string;
  /** Empty/undefined for the default Medina Uthmani Hafs feed from AlQuran Cloud. */
  apiEdition?: string;
  supportsTajweedColors: boolean;
  hasPerAyahAudio: boolean;
  audioRiwayah?: 'hafs' | 'warsh';
}

export interface MushafFontMeta {
  id: MushafFontId;
  nameAr: string;
  nameEn: string;
  descAr: string;
  descEn: string;
  cssFamily: string;
  sampleText: string;
}

export const DEFAULT_RIWAYAH_ID: RiwayahId = 'hafs';
export const DEFAULT_MUSHAF_FONT_ID: MushafFontId = 'amiri-quran';

export const RIWAYAT_LIST: RiwayahMeta[] = [
  {
    id: 'hafs',
    nameAr: 'حفص عن عاصم',
    nameEn: 'Hafs an Asim',
    shortAr: 'حفص',
    shortEn: 'Hafs',
    regionAr: 'الرسم العثماني · القراءة الأشهر عالمياً',
    regionEn: 'Medina Uthmani · Most widespread narration',
    supportsTajweedColors: true,
    hasPerAyahAudio: true,
    audioRiwayah: 'hafs',
  },
  {
    id: 'warsh',
    nameAr: 'ورش عن نافع',
    nameEn: 'Warsh an Nafi',
    shortAr: 'ورش',
    shortEn: 'Warsh',
    regionAr: 'قراءة أهل المغرب العربي والأندلس وإفريقيا',
    regionEn: 'North & West Africa · Authentic Warsh text + audio',
    apiEdition: 'ara-quranwarsh',
    supportsTajweedColors: false,
    hasPerAyahAudio: true,
    audioRiwayah: 'warsh',
  },
  {
    id: 'qalun',
    nameAr: 'قالون عن نافع',
    nameEn: 'Qalun an Nafi',
    shortAr: 'قالون',
    shortEn: 'Qalun',
    regionAr: 'قراءة أهل ليبيا وتونس وموريتانيا',
    regionEn: 'Libya & Tunisia narration',
    apiEdition: 'ara-quranqaloon',
    supportsTajweedColors: false,
    hasPerAyahAudio: false,
  },
  {
    id: 'doori',
    nameAr: 'الدوري عن أبي عمرو',
    nameEn: 'Ad-Doori an Abi Amr',
    shortAr: 'الدوري',
    shortEn: 'Ad-Doori',
    regionAr: 'قراءة أهل السودان وشرق إفريقيا',
    regionEn: 'Sudan & East Africa narration',
    apiEdition: 'ara-qurandoori',
    supportsTajweedColors: false,
    hasPerAyahAudio: false,
  },
  {
    id: 'shubah',
    nameAr: 'شعبة عن عاصم',
    nameEn: 'Shubah an Asim',
    shortAr: 'شعبة',
    shortEn: 'Shubah',
    regionAr: 'الرواية الثانية عن الإمام عاصم الكوفي',
    regionEn: 'Companion narration to Hafs via Asim',
    apiEdition: 'ara-quranshouba',
    supportsTajweedColors: false,
    hasPerAyahAudio: false,
  },
  {
    id: 'soosi',
    nameAr: 'السوسي عن أبي عمرو',
    nameEn: 'As-Soosi an Abi Amr',
    shortAr: 'السوسي',
    shortEn: 'As-Soosi',
    regionAr: 'رواية الإمام السوسي بالإدغام الكبير',
    regionEn: 'Classic narration via Abu Amr al-Basri',
    apiEdition: 'ara-quransoosi',
    supportsTajweedColors: false,
    hasPerAyahAudio: false,
  },
];

export const MUSHAF_FONTS_LIST: MushafFontMeta[] = [
  {
    id: 'amiri-quran',
    nameAr: 'النسخ العثماني (أميري قرآن)',
    nameEn: 'Amiri Quran',
    descAr: 'خط المصحف الكلاسيكي الأصيل برسمه التراثي',
    descEn: 'Classic calligraphic Uthmani Mus’haf script',
    cssFamily: "'Amiri Quran', 'Amiri', serif",
    sampleText: 'بِسْمِ ٱللَّهِ ٱلرَّحْمَـٰنِ ٱلرَّحِيمِ',
  },
  {
    id: 'scheherazade',
    nameAr: 'نسخ شهرزاد المفسّر',
    nameEn: 'Scheherazade New',
    descAr: 'تشكيل جلي ووضوح عالٍ لعلامات القراءات والروايات',
    descEn: 'Crisp diacritics built for Qira’at marks',
    cssFamily: "'Scheherazade New', 'Amiri Quran', serif",
    sampleText: 'بِسْمِ اِ۬للَّهِ اِ۬لرَّحْمَٰنِ اِ۬لرَّحِيمِ',
  },
  {
    id: 'noto-naskh',
    nameAr: 'النسخ الرقمي (نوتو)',
    nameEn: 'Noto Naskh Arabic',
    descAr: 'حروف حديثة متوازنة ومريحة للقراءة الطويلة على الشاشات',
    descEn: 'Balanced modern Naskh for screen comfort',
    cssFamily: "'Noto Naskh Arabic', 'Amiri', serif",
    sampleText: 'الْحَمْدُ لِلَّهِ رَبِّ الْعَالَمِينَ',
  },
  {
    id: 'lateef',
    nameAr: 'الخط اللطيف',
    nameEn: 'Lateef',
    descAr: 'رشيق متسع الخطوط ملائم للمراجعة والحدر',
    descEn: 'Open airy strokes ideal for brisk revision',
    cssFamily: "'Lateef', 'Scheherazade New', serif",
    sampleText: 'مَالِكِ يَوْمِ الدِّينِ',
  },
  {
    id: 'harmattan',
    nameAr: 'الخط المغاربي الواضح',
    nameEn: 'Harmattan',
    descAr: 'طابع نَسخي مفتوح قريب من المصاحف المغاربية والأفريقية',
    descEn: 'Clean open forms suited for Maghribi/African styles',
    cssFamily: "'Harmattan', 'Scheherazade New', sans-serif",
    sampleText: 'اهْدِنَا الصِّرَاطَ الْمُسْتَقِيمَ',
  },
];

const VALID_RIWAYAT_SET = new Set<string>(RIWAYAT_LIST.map((r) => r.id));
const VALID_FONTS_SET = new Set<string>(MUSHAF_FONTS_LIST.map((f) => f.id));

export function isValidRiwayahId(value: unknown): value is RiwayahId {
  return typeof value === 'string' && VALID_RIWAYAT_SET.has(value);
}

export function isValidMushafFontId(value: unknown): value is MushafFontId {
  return typeof value === 'string' && VALID_FONTS_SET.has(value);
}

export function getRiwayahMeta(id?: string | null): RiwayahMeta {
  if (id && isValidRiwayahId(id)) {
    return RIWAYAT_LIST.find((r) => r.id === id) || RIWAYAT_LIST[0];
  }
  return RIWAYAT_LIST[0];
}

export function getMushafFontMeta(id?: string | null): MushafFontMeta {
  if (id && isValidMushafFontId(id)) {
    return MUSHAF_FONTS_LIST.find((f) => f.id === id) || MUSHAF_FONTS_LIST[0];
  }
  return MUSHAF_FONTS_LIST[0];
}

export function getMushafFontCssStack(id?: MushafFontId | null): string {
  return getMushafFontMeta(id).cssFamily;
}

export function applyMushafFontCss(id: MushafFontId): void {
  if (typeof document === 'undefined') return;
  ensureMushafFontLoaded(id);
  const stack = getMushafFontCssStack(id);
  document.documentElement.style.setProperty('--font-quran-active', stack);
}

export function loadSavedRiwayah(): RiwayahId {
  const saved = safeLocalStorage.getJSON<{ riwayah?: unknown } | null>(READER_PREFS_KEY, null);
  return isValidRiwayahId(saved?.riwayah) ? saved.riwayah : DEFAULT_RIWAYAH_ID;
}

export function loadSavedMushafFont(): MushafFontId {
  const saved = safeLocalStorage.getJSON<{ mushafFont?: unknown } | null>(READER_PREFS_KEY, null);
  return isValidMushafFontId(saved?.mushafFont) ? saved.mushafFont : DEFAULT_MUSHAF_FONT_ID;
}

export function buildRiwayahEditionUrl(edition: string, surahNumber: number): string {
  const safeNum = Math.min(114, Math.max(1, Math.floor(surahNumber)));
  return `https://raw.githubusercontent.com/fawazahmed0/quran-api/1/editions/${encodeURIComponent(edition)}/${safeNum}.json`;
}
