import { describe, expect, it } from 'vitest';
import { RUQYAH_ITEMS, type RuqyahItem } from '../data/ruqyahData';
import {
  buildKidsWirdAyahRefs,
  collectRuqyahAudioRefs,
  filterRuqyahItems,
  resolveNextTabIndex,
  sanitizeDailyRuqyahCounters,
} from '../utils/phase8Helpers';

describe('phase8Helpers', () => {
  it('deduplicates Quranic audio references across Ruqyah items while ignoring prophetic items', () => {
    const duplicateItem: RuqyahItem = {
      ...RUQYAH_ITEMS[0],
      id: 'custom-dup-fatiha',
      isCustom: true,
    };
    const propheticFallback: RuqyahItem = {
      id: 'prophetic-test',
      category: 'prophetic',
      title: 'دعاء',
      source: 'البخاري',
      arabicText: 'أذهب الباس',
      repeatTarget: 3,
      virtueAndFadl: 'شفاء',
      surahNumber: 1,
      ayahNumber: 1,
    };

    const refs = collectRuqyahAudioRefs([RUQYAH_ITEMS[0], duplicateItem, propheticFallback]);
    expect(refs).toEqual([
      { surah: 1, ayah: 1 },
      { surah: 1, ayah: 2 },
      { surah: 1, ayah: 3 },
      { surah: 1, ayah: 4 },
      { surah: 1, ayah: 5 },
      { surah: 1, ayah: 6 },
      { surah: 1, ayah: 7 },
    ]);
  });

  it('clamps Kids Hifz Wird Ayah references cleanly within Surah boundaries', () => {
    expect(buildKidsWirdAyahRefs(112, 0, 10)).toEqual([
      { surah: 112, ayah: 1 },
      { surah: 112, ayah: 2 },
      { surah: 112, ayah: 3 },
      { surah: 112, ayah: 4 },
    ]);
    expect(buildKidsWirdAyahRefs(999, 1, 3)).toEqual([]);
  });

  it('filters Ruqyah items across Arabic diacritics, English text, pending filter, and custom tab', () => {
    const custom: RuqyahItem = {
      id: 'custom-1',
      category: 'sakina',
      title: 'دعاء الطمأنينة الخاص',
      titleEn: 'Personal Serenity Supplication',
      source: 'مأثور',
      arabicText: 'اللهم إني أسألك السكينة',
      repeatTarget: 3,
      virtueAndFadl: 'طمأنينة القلب',
      isCustom: true,
    };
    const items = [custom, ...RUQYAH_ITEMS];

    expect(filterRuqyahItems(items, 'all', false, {}, 'الفاتحه').some((i) => i.id === 'q-fatiha')).toBe(true);
    expect(filterRuqyahItems(items, 'all', false, {}, 'throne').some((i) => i.id === 'q-kursi')).toBe(true);
    expect(filterRuqyahItems(items, 'custom', false, {}, '').map((i) => i.id)).toEqual(['custom-1']);
    expect(
      filterRuqyahItems([custom], 'all', true, { 'custom-1': 3 }, '').length
    ).toBe(0);
  });

  it('sanitizes persisted daily Ruqyah counters only for the matching date and valid bounds', () => {
    const valid = [
      { id: 'q-fatiha', repeatTarget: 7 },
      { id: 'q-kursi', repeatTarget: 1 },
    ];
    expect(
      sanitizeDailyRuqyahCounters(
        { date: '2026-12-12', counters: { 'q-fatiha': 5 } },
        valid,
        '2026-12-13'
      )
    ).toEqual({});

    expect(
      sanitizeDailyRuqyahCounters(
        {
          date: '2026-12-13',
          counters: { 'q-fatiha': 99, 'q-kursi': 1, unknown: 4, negative: -2 },
        },
        valid,
        '2026-12-13'
      )
    ).toEqual({ 'q-fatiha': 7, 'q-kursi': 1 });
  });

  it('computes RTL and LTR tablist navigation indices cleanly', () => {
    expect(resolveNextTabIndex(0, 'ArrowLeft', 4, true)).toBe(1);
    expect(resolveNextTabIndex(0, 'ArrowRight', 4, true)).toBe(3);
    expect(resolveNextTabIndex(0, 'ArrowRight', 4, false)).toBe(1);
    expect(resolveNextTabIndex(2, 'Home', 4, true)).toBe(0);
    expect(resolveNextTabIndex(1, 'End', 4, false)).toBe(3);
    expect(resolveNextTabIndex(1, 'Enter', 4, false)).toBeNull();
  });
});
