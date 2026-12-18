import { describe, expect, it } from 'vitest';
import {
  BAYAN_SECTION_LABELS,
  BayanViewId,
  formatActiveViewAnnouncement,
  formatAudioStatusAnnouncement,
} from '../utils/phase12Helpers';

describe('phase12Helpers', () => {
  it('formats bilingual active view announcements for every Bayan section', () => {
    const viewIds = Object.keys(BAYAN_SECTION_LABELS) as BayanViewId[];
    expect(viewIds.length).toBe(10);

    for (const id of viewIds) {
      const ar = formatActiveViewAnnouncement(id, 'ar');
      const en = formatActiveViewAnnouncement(id, 'en');
      expect(ar).toContain(BAYAN_SECTION_LABELS[id].ar);
      expect(en).toContain(BAYAN_SECTION_LABELS[id].en);
      expect(ar.startsWith('القسم الحالي:')).toBe(true);
      expect(en.startsWith('Current section:')).toBe(true);
    }

    // Falls back safely if given an unexpected view key at runtime
    expect(formatActiveViewAnnouncement('unknown' as BayanViewId, 'en')).toBe("Current section: Holy Mus'haf");
  });

  it('formats polite audio playback announcements for playing, paused, and edge inputs', () => {
    expect(formatAudioStatusAnnouncement(true, 'الفاتحة', 3, 'ar')).toBe('جاري تلاوة سورة الفاتحة، الآية 3.');
    expect(formatAudioStatusAnnouncement(true, 'Al-Fatiha', 3, 'en')).toBe('Reciting Al-Fatiha, Ayah 3.');

    expect(formatAudioStatusAnnouncement(false, 'الفاتحة', 3, 'ar')).toBe('تم إيقاف التلاوة مؤقتاً.');
    expect(formatAudioStatusAnnouncement(false, 'Al-Fatiha', 3, 'en')).toBe('Recitation paused.');

    // Handles empty surah name and invalid/fractional ayah numbers gracefully
    expect(formatAudioStatusAnnouncement(true, '   ', 0, 'ar')).toBe('جاري تلاوة السورة، الآية 1.');
    expect(formatAudioStatusAnnouncement(true, 'An-Nas', 4.9, 'en')).toBe('Reciting An-Nas, Ayah 4.');
  });
});
