import type { MoodVerse, MoodVerseCategory } from '../data/moodVerses';
import { SURAHS_LIST, getSurahFullTitle } from '../data/quranMetadata';
import type { TajweedQuizQuestion } from '../data/tajweedRules';
import type { JournalNote } from '../components/QuranJournal';
import { getBookmarkDisplayLabel, type SavedBookmarkEntry } from './bookmarksStore';
import { normalizeArabicText } from './arabicNormalize';
import { formatLocalizedDigits, type AppLanguage } from './i18n';

export interface MoodSearchMatch {
  category: MoodVerseCategory;
  verse: MoodVerse;
  key: string;
}

export function buildMoodVerseKey(
  categoryId: string,
  surahNumber: number,
  ayahNumber: number,
  idx?: number
): string {
  return idx !== undefined
    ? `${categoryId}:${surahNumber}:${ayahNumber}:${idx}`
    : `${categoryId}:${surahNumber}:${ayahNumber}`;
}

/**
 * Searches across every MoodVerseCategory using diacritic-insensitive Arabic
 * normalization and case-insensitive English substring matching.
 */
export function searchMoodVerses(
  categories: MoodVerseCategory[],
  rawQuery: string
): MoodSearchMatch[] {
  const trimmed = rawQuery.trim();
  if (!trimmed) return [];

  const normArQuery = normalizeArabicText(trimmed);
  const lowerQuery = trimmed.toLowerCase();
  const matches: MoodSearchMatch[] = [];

  for (const category of categories) {
    const categoryHaystackEn = `${category.titleEn || ''} ${category.descriptionEn || ''}`.toLowerCase();
    const categoryHaystackAr = normalizeArabicText(`${category.title} ${category.description}`);

    category.verses.forEach((verse, idx) => {
      const surahMeta = SURAHS_LIST[verse.surahNumber - 1];
      const englishSurah = surahMeta
        ? `${surahMeta.englishName} ${surahMeta.englishNameTranslation}`.toLowerCase()
        : '';

      const verseEnHaystack = `${categoryHaystackEn} ${englishSurah} ${verse.tafsirHintEn || ''} ${verse.reflectionEn || ''} ${verse.surahNumber}:${verse.ayahNumber}`.toLowerCase();
      const verseArHaystack = normalizeArabicText(
        `${categoryHaystackAr} ${verse.surahName} ${verse.arabicText} ${verse.tafsirHint} ${verse.reflection}`
      );

      const hitEn = lowerQuery.length > 0 && verseEnHaystack.includes(lowerQuery);
      const hitAr = normArQuery.length > 0 && verseArHaystack.includes(normArQuery);

      if (hitEn || hitAr) {
        matches.push({
          category,
          verse,
          key: buildMoodVerseKey(category.id, verse.surahNumber, verse.ayahNumber, idx),
        });
      }
    });
  }

  return matches;
}

/**
 * Picks a comfort/anchor verse across all mood categories while avoiding
 * immediately repeating the currently spotlighted verse when possible.
 */
export function pickRandomMoodVerse(
  categories: MoodVerseCategory[],
  excludeKey?: string | null,
  rng: () => number = Math.random
): MoodSearchMatch | null {
  const pool: MoodSearchMatch[] = [];
  for (const category of categories) {
    category.verses.forEach((verse, idx) => {
      pool.push({
        category,
        verse,
        key: buildMoodVerseKey(category.id, verse.surahNumber, verse.ayahNumber, idx),
      });
    });
  }

  if (pool.length === 0) return null;
  const candidates =
    excludeKey && pool.length > 1 ? pool.filter((item) => item.key !== excludeKey) : pool;
  const rawIdx = Math.floor(Math.max(0, Math.min(0.999999, rng())) * candidates.length);
  return candidates[rawIdx] || candidates[0];
}

export interface JournalMarkdownExportInput {
  notes: JournalNote[];
  bookmarks: SavedBookmarkEntry[];
  lang: AppLanguage;
  exportedAt?: string;
}

/**
 * Exports personal Tadabbur reflections and saved bookmarks as a clean,
 * structured Markdown study sheet (.md) ready for printing or note apps.
 */
export function formatJournalStudyMarkdown(input: JournalMarkdownExportInput): string {
  const { notes, bookmarks, lang } = input;
  const isEnglish = lang === 'en';
  const dateLabel = input.exportedAt || new Date().toISOString().slice(0, 10);

  const lines: string[] = [];
  lines.push(
    isEnglish
      ? `# Bayan Quran — Personal Tadabbur & Bookmarks (${dateLabel})`
      : `# بيان — مفكرة التدبر والعلامات المرجعية (${dateLabel})`
  );
  lines.push('');

  lines.push(
    isEnglish
      ? `## Personal Reflections (${notes.length})`
      : `## الخواطر والتدبر (${formatLocalizedDigits(notes.length, 'ar')})`
  );
  lines.push('');

  if (notes.length === 0) {
    lines.push(isEnglish ? '_No reflections recorded yet._' : '_لا توجد خواطر مسجلة بعد._');
    lines.push('');
  } else {
    notes.forEach((note, index) => {
      const meta = SURAHS_LIST.find(
        (s) => s.number === note.surahNumber || s.name === note.surahName
      );
      const surahTitle = meta
        ? getSurahFullTitle(meta, lang)
        : note.surahName
        ? isEnglish
          ? `Surah ${note.surahName}`
          : `سورة ${note.surahName}`
        : isEnglish
        ? `Ayah #${note.ayahId}`
        : `الآية ${formatLocalizedDigits(note.ayahId, 'ar')}`;
      const ayahSuffix = note.ayahNumber
        ? isEnglish
          ? ` · Ayah ${note.ayahNumber}`
          : ` · آية ${formatLocalizedDigits(note.ayahNumber, 'ar')}`
        : '';

      lines.push(
        `### ${formatLocalizedDigits(index + 1, lang)}. ${surahTitle}${ayahSuffix}`
      );
      if (note.date) {
        lines.push(isEnglish ? `_Date: ${note.date}_` : `_التاريخ: ${note.date}_`);
      }
      lines.push('');
      lines.push(note.text.trim());
      lines.push('');
    });
  }

  lines.push(
    isEnglish
      ? `## Saved Bookmarks (${bookmarks.length})`
      : `## العلامات المرجعية (${formatLocalizedDigits(bookmarks.length, 'ar')})`
  );
  lines.push('');

  if (bookmarks.length === 0) {
    lines.push(isEnglish ? '_No saved bookmarks yet._' : '_لا توجد علامات مرجعية محفوظة بعد._');
    lines.push('');
  } else {
    bookmarks.forEach((bm) => {
      const meta = SURAHS_LIST.find((s) => s.number === bm.surahNumber);
      const surahTitle = meta
        ? getSurahFullTitle(meta, lang)
        : isEnglish
        ? `Surah ${bm.surahName}`
        : `سورة ${bm.surahName}`;
      const labelText = getBookmarkDisplayLabel(bm.label, lang);
      const pagePart = bm.page
        ? isEnglish
          ? ` · Page ${bm.page}`
          : ` · ص ${formatLocalizedDigits(bm.page, 'ar')}`
        : '';
      const ayahPart = isEnglish
        ? `Ayah ${bm.ayahNumber}`
        : `آية ${formatLocalizedDigits(bm.ayahNumber, 'ar')}`;

      lines.push(`- **${surahTitle}** (${ayahPart}${pagePart}) — [${labelText}]`);
      if (bm.ayahSnippet) {
        lines.push(`  > ﴿ ${bm.ayahSnippet} ﴾`);
      }
    });
    lines.push('');
  }

  return lines.join('\n').trimEnd() + '\n';
}

export interface QuizSessionAnswerState {
  isCorrect: boolean;
  chosenOption?: number;
  chosenWordIndex?: number;
}

/**
 * Returns IDs of questions answered incorrectly in the current filtered set.
 */
export function collectIncorrectQuestionIds(
  questions: TajweedQuizQuestion[],
  sessionAnswers: Record<number, QuizSessionAnswerState>
): number[] {
  return questions
    .filter((q) => {
      const ans = sessionAnswers[q.id];
      return Boolean(ans && !ans.isCorrect);
    })
    .map((q) => q.id);
}

/**
 * Finds the next unanswered question index after `currentIdx` (wrapping around),
 * or returns `null` when every question in `questions` has already been answered.
 */
export function resolveNextUnansweredQuizIndex(
  questions: TajweedQuizQuestion[],
  currentIdx: number,
  sessionAnswers: Record<number, QuizSessionAnswerState>
): number | null {
  if (questions.length === 0) return null;
  for (let offset = 1; offset <= questions.length; offset++) {
    const candidateIdx = (Math.max(0, currentIdx) + offset) % questions.length;
    const q = questions[candidateIdx];
    if (q && !sessionAnswers[q.id]) {
      return candidateIdx;
    }
  }
  return null;
}
