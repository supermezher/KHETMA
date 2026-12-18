import { describe, expect, it, vi } from 'vitest';
import {
  buildMemorizationAudioRefs,
  formatMemorizationCacheNotice,
  handleTabListKeyNavigation,
} from '../utils/phase9Helpers';

describe('phase9Helpers', () => {
  it('validates and deduplicates Memorization audio targets against Surah boundaries', () => {
    expect(
      buildMemorizationAudioRefs(112, [
        { numberInSurah: 0 },
        { numberInSurah: 1 },
        { numberInSurah: 2 },
        { numberInSurah: 2 },
        { numberInSurah: 4 },
        { numberInSurah: 5 },
        { numberInSurah: 2.5 },
      ])
    ).toEqual([
      { surah: 112, ayah: 1 },
      { surah: 112, ayah: 2 },
      { surah: 112, ayah: 4 },
    ]);

    expect(buildMemorizationAudioRefs(0, [{ numberInSurah: 1 }])).toEqual([]);
    expect(buildMemorizationAudioRefs(999, [{ numberInSurah: 1 }])).toEqual([]);
    expect(buildMemorizationAudioRefs(1, [])).toEqual([]);
  });

  it('formats bilingual Memorization cache notifications for paused, complete, and partial states', () => {
    const pausedAr = formatMemorizationCacheNotice(
      { total: 5, cached: 2, failed: 0, aborted: true },
      'الحصري',
      false
    );
    expect(pausedAr).toEqual({
      tone: 'ok',
      text: 'تم إيقاف تحميل صوتيات هذا المقطع مؤقتاً.',
    });

    const pausedEn = formatMemorizationCacheNotice(
      { total: 5, cached: 2, failed: 0, aborted: true },
      'Al-Husary',
      true
    );
    expect(pausedEn).toEqual({
      tone: 'ok',
      text: 'Paused offline audio download for this range.',
    });

    const okAr = formatMemorizationCacheNotice(
      { total: 7, cached: 7, failed: 0, aborted: false },
      'المنشاوي',
      false
    );
    expect(okAr.tone).toBe('ok');
    expect(okAr.text).toContain('7');
    expect(okAr.text).toContain('المنشاوي');

    const okEn = formatMemorizationCacheNotice(
      { total: 7, cached: 7, failed: 0, aborted: false },
      'Al-Minshawi',
      true
    );
    expect(okEn).toEqual({
      tone: 'ok',
      text: 'Saved 7 Ayahs offline (Al-Minshawi).',
    });

    const partialAr = formatMemorizationCacheNotice(
      { total: 10, cached: 8, failed: 2, aborted: false },
      'الحصري',
      false
    );
    expect(partialAr.tone).toBe('err');
    expect(partialAr.text).toContain('8');
    expect(partialAr.text).toContain('10');
    expect(partialAr.text).toContain('2');

    const partialEn = formatMemorizationCacheNotice(
      { total: 10, cached: 8, failed: 2, aborted: false },
      'Al-Husary',
      true
    );
    expect(partialEn).toEqual({
      tone: 'err',
      text: 'Saved 8 of 10 Ayahs (2 failed — check connection).',
    });
  });

  it('navigates RTL and LTR tablists via keyboard and transfers button focus', () => {
    const tabs = ['all', 'available', 'claimed', 'completed'] as const;
    const focusSpies = {
      all: vi.fn(),
      available: vi.fn(),
      claimed: vi.fn(),
      completed: vi.fn(),
    };
    const tabRefs = {
      all: { focus: focusSpies.all } as unknown as HTMLButtonElement,
      available: { focus: focusSpies.available } as unknown as HTMLButtonElement,
      claimed: { focus: focusSpies.claimed } as unknown as HTMLButtonElement,
      completed: { focus: focusSpies.completed } as unknown as HTMLButtonElement,
    };

    const onSelect = vi.fn();

    // RTL: ArrowLeft moves forward (0 -> 1)
    expect(handleTabListKeyNavigation(0, 'ArrowLeft', tabs, true, onSelect, tabRefs)).toBe(true);
    expect(onSelect).toHaveBeenLastCalledWith('available');
    expect(focusSpies.available).toHaveBeenCalledTimes(1);

    // RTL: ArrowRight from 0 wraps to last (3)
    expect(handleTabListKeyNavigation(0, 'ArrowRight', tabs, true, onSelect, tabRefs)).toBe(true);
    expect(onSelect).toHaveBeenLastCalledWith('completed');
    expect(focusSpies.completed).toHaveBeenCalledTimes(1);

    // LTR: ArrowRight moves forward (1 -> 2), Home jumps to 0, End jumps to 3
    expect(handleTabListKeyNavigation(1, 'ArrowRight', tabs, false, onSelect, tabRefs)).toBe(true);
    expect(onSelect).toHaveBeenLastCalledWith('claimed');
    expect(focusSpies.claimed).toHaveBeenCalledTimes(1);

    expect(handleTabListKeyNavigation(2, 'Home', tabs, false, onSelect, tabRefs)).toBe(true);
    expect(onSelect).toHaveBeenLastCalledWith('all');
    expect(focusSpies.all).toHaveBeenCalledTimes(1);

    // Unrelated keys do not select or focus
    onSelect.mockClear();
    expect(handleTabListKeyNavigation(1, 'Enter', tabs, true, onSelect, tabRefs)).toBe(false);
    expect(handleTabListKeyNavigation(1, 'Tab', tabs, true, onSelect, tabRefs)).toBe(false);
    expect(onSelect).not.toHaveBeenCalled();
  });
});
