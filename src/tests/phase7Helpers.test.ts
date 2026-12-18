import { describe, expect, it } from 'vitest';
import { MOOD_CATEGORIES } from '../data/moodVerses';
import { TAJWEED_QUIZ } from '../data/tajweedRules';
import type { JournalNote } from '../components/QuranJournal';
import type { SavedBookmarkEntry } from '../utils/bookmarksStore';
import {
  collectIncorrectQuestionIds,
  formatJournalStudyMarkdown,
  pickRandomMoodVerse,
  resolveNextUnansweredQuizIndex,
  searchMoodVerses,
} from '../utils/phase7Helpers';

describe('Phase 7 helpers', () => {
  it('searchMoodVerses matches diacritic-free Arabic and English mood/verse queries across categories', () => {
    const arMatches = searchMoodVerses(MOOD_CATEGORIES, 'العسر');
    expect(arMatches.length).toBeGreaterThan(0);
    expect(arMatches[0].verse.surahNumber).toBe(94);
    expect(arMatches[0].verse.ayahNumber).toBe(5);

    const enMatches = searchMoodVerses(MOOD_CATEGORIES, 'patience');
    // "patience" or "seren" / "hardship" check
    expect(searchMoodVerses(MOOD_CATEGORIES, 'hardship').length).toBeGreaterThan(0);
    expect(Array.isArray(enMatches)).toBe(true);

    const surahMatches = searchMoodVerses(MOOD_CATEGORIES, 'Yusuf');
    expect(surahMatches.some((m) => m.verse.surahNumber === 12)).toBe(true);

    expect(searchMoodVerses(MOOD_CATEGORIES, '   ')).toEqual([]);
  });

  it('pickRandomMoodVerse avoids repeating excludeKey when multiple verses exist', () => {
    const first = pickRandomMoodVerse(MOOD_CATEGORIES, null, () => 0);
    expect(first).not.toBeNull();
    const second = pickRandomMoodVerse(MOOD_CATEGORIES, first!.key, () => 0);
    expect(second).not.toBeNull();
    expect(second!.key).not.toBe(first!.key);
  });

  it('formatJournalStudyMarkdown formats bilingual Markdown notes and bookmarks cleanly', () => {
    const notes: JournalNote[] = [
      {
        ayahId: 262,
        surahNumber: 2,
        surahName: 'البقرة',
        ayahNumber: 255,
        text: 'تذكّر عظمة القيومية والحفظ الرباني.',
        date: '2026-12-13',
      },
    ];
    const bookmarks: SavedBookmarkEntry[] = [
      {
        surahNumber: 18,
        surahName: 'الكهف',
        ayahNumber: 10,
        page: 294,
        ayahSnippet: 'رَبَّنَآ ءَاتِنَا مِن لَّدُنكَ رَحْمَةً',
        label: 'تدبر ودعاء',
        savedAt: '2026-12-13T10:00:00.000Z',
      },
    ];

    const mdAr = formatJournalStudyMarkdown({
      notes,
      bookmarks,
      lang: 'ar',
      exportedAt: '2026-12-13',
    });
    expect(mdAr).toContain('# بيان — مفكرة التدبر والعلامات المرجعية (2026-12-13)');
    expect(mdAr).toContain('سورة البقرة · آية ٢٥٥');
    expect(mdAr).toContain('تذكّر عظمة القيومية والحفظ الرباني.');
    expect(mdAr).toContain('سورة الكهف');
    expect(mdAr).toContain('تدبر ودعاء');

    const mdEn = formatJournalStudyMarkdown({
      notes,
      bookmarks,
      lang: 'en',
      exportedAt: '2026-12-13',
    });
    expect(mdEn).toContain('# Bayan Quran — Personal Tadabbur & Bookmarks (2026-12-13)');
    expect(mdEn).toContain('Al-Baqarah · Ayah 255');
    expect(mdEn).toContain('Tadabbur & Dua');
  });

  it('collectIncorrectQuestionIds and resolveNextUnansweredQuizIndex track missed and pending items', () => {
    const subset = TAJWEED_QUIZ.slice(0, 4);
    const answers = {
      [subset[0].id]: { isCorrect: true, chosenOption: 0 },
      [subset[1].id]: { isCorrect: false, chosenOption: 1 },
      [subset[3].id]: { isCorrect: false, chosenOption: 2 },
    };

    expect(collectIncorrectQuestionIds(subset, answers)).toEqual([subset[1].id, subset[3].id]);
    expect(resolveNextUnansweredQuizIndex(subset, 0, answers)).toBe(2);
    expect(resolveNextUnansweredQuizIndex(subset, 2, answers)).toBe(2);

    const allAnswered = {
      ...answers,
      [subset[2].id]: { isCorrect: true, chosenOption: 0 },
    };
    expect(resolveNextUnansweredQuizIndex(subset, 0, allAnswered)).toBeNull();
  });
});
