import type { AppLanguage } from './i18n';

export type BayanViewId =
  | 'mushaf'
  | 'memorization'
  | 'kids'
  | 'translations'
  | 'ruqyah'
  | 'mood'
  | 'analytics'
  | 'khatma'
  | 'tajweed'
  | 'journal';

export const BAYAN_SECTION_LABELS: Record<BayanViewId, { ar: string; en: string }> = {
  mushaf: { ar: 'المصحف الشريف', en: "Holy Mus'haf" },
  memorization: { ar: 'حلقة الحفظ', en: 'Hifz Circle' },
  kids: { ar: 'تحفيظ الصغار', en: 'Kids Hifz' },
  translations: { ar: 'ترجمات المعاني', en: 'Translations' },
  ruqyah: { ar: 'الرقية الشرعية', en: 'Ruqyah' },
  mood: { ar: 'القرآن حياتي', en: 'Quran & Mood' },
  analytics: { ar: 'سجل الختمات', en: 'Reading Log' },
  khatma: { ar: 'الختمات الجماعية', en: 'Collective Khatmas' },
  tajweed: { ar: 'موسوعة التجويد', en: 'Tajweed Guide' },
  journal: { ar: 'مفكرتي والعلامات', en: 'Notes & Bookmarks' },
};

/**
 * Formats a concise, bilingual screen-reader live announcement when switching main views.
 */
export function formatActiveViewAnnouncement(viewId: BayanViewId, lang: AppLanguage): string {
  const entry = BAYAN_SECTION_LABELS[viewId] ?? BAYAN_SECTION_LABELS.mushaf;
  return lang === 'en' ? `Current section: ${entry.en}` : `القسم الحالي: ${entry.ar}`;
}

/**
 * Formats a polite audio playback status announcement for assistive technologies.
 */
export function formatAudioStatusAnnouncement(
  isPlaying: boolean,
  surahName: string,
  ayahNumber: number,
  lang: AppLanguage
): string {
  const safeSurah = surahName.trim();
  const safeAyah = Number.isFinite(ayahNumber) && ayahNumber >= 1 ? Math.floor(ayahNumber) : 1;
  if (!isPlaying) {
    return lang === 'en' ? 'Recitation paused.' : 'تم إيقاف التلاوة مؤقتاً.';
  }
  return lang === 'en'
    ? `Reciting ${safeSurah || 'Surah'}, Ayah ${safeAyah}.`
    : `جاري تلاوة ${safeSurah ? `سورة ${safeSurah}` : 'السورة'}، الآية ${safeAyah}.`;
}
