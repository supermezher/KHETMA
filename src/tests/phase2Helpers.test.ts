import { describe, expect, it } from 'vitest';
import {
  formatAyahClipboardText,
  orderMushafDialItems,
  splitArabicMatchSegments,
} from '../utils/phase2Helpers';

describe('phase2Helpers', () => {
  describe('splitArabicMatchSegments', () => {
    it('highlights Arabic words diacritic-insensitively without breaking harakat', () => {
      const ayah = 'بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ';
      const segments = splitArabicMatchSegments(ayah, 'الرحمن');

      expect(segments.some((s) => s.matched && s.text.includes('ٱلرَّحْمَٰنِ'))).toBe(true);
      expect(segments.map((s) => s.text).join('')).toBe(ayah);
    });

    it('unifies alef/hamza/taa-marbuta forms and matches multi-word phrases', () => {
      const ayah = 'إِنَّا أَعْطَيْنَٰكَ ٱلْكَوْثَرَ';
      const segments = splitArabicMatchSegments(ayah, 'انا اعطيناك');

      expect(segments.some((s) => s.matched)).toBe(true);
      expect(segments.map((s) => s.text).join('')).toBe(ayah);
    });

    it('returns full unhighlighted text for queries shorter than 2 chars or unmatched queries', () => {
      const ayah = 'قُلْ هُوَ ٱللَّهُ أَحَدٌ';
      expect(splitArabicMatchSegments(ayah, 'ق')).toEqual([{ text: ayah, matched: false }]);
      expect(splitArabicMatchSegments(ayah, 'يوسف')).toEqual([{ text: ayah, matched: false }]);
    });
  });

  describe('orderMushafDialItems', () => {
    it('keeps front core tools and trailing settings pinned while ordering sections by customDockOrder', () => {
      const dialItems = [
        { id: 'autoscroll' },
        { id: 'tafsir' },
        { id: 'bookmarks' },
        { id: 'memorization' },
        { id: 'kids' },
        { id: 'translations' },
        { id: 'tajweed' },
        { id: 'khatma' },
        { id: 'ruqyah' },
        { id: 'mood' },
        { id: 'journal' },
        { id: 'more' },
      ];

      const customOrder = [
        'mushaf',
        'audio',
        'ruqyah',
        'translations',
        'journal',
        'memorization',
        'kids',
        'tajweed',
        'khatma',
        'mood',
      ];

      const ordered = orderMushafDialItems(dialItems, customOrder).map((i) => i.id);

      expect(ordered.slice(0, 3)).toEqual(['autoscroll', 'tafsir', 'bookmarks']);
      expect(ordered[ordered.length - 1]).toBe('more');
      expect(ordered.slice(3, 6)).toEqual(['ruqyah', 'translations', 'journal']);
      expect(ordered).toHaveLength(dialItems.length);
    });
  });

  describe('formatAyahClipboardText', () => {
    it('formats Ayah reference with optional Tafsir cleanly', () => {
      const formatted = formatAyahClipboardText({
        ayahText: 'فَإِنَّ مَعَ ٱلْعُسْرِ يُسْرًا',
        surahTitle: 'سورة الشرح',
        ayahNumber: 5,
        tafsirText: 'إن مع الضيق فرجاً',
        tafsirTitle: 'التفسير الميسر',
        isEnglish: false,
      });

      expect(formatted).toContain('﴿ فَإِنَّ مَعَ ٱلْعُسْرِ يُسْرًا ﴾');
      expect(formatted).toContain('[سورة الشرح · الآية 5]');
      expect(formatted).toContain('التفسير الميسر:\nإن مع الضيق فرجاً');
    });
  });
});
