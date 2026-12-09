import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { CircularGlassDock, resolveCircularDockMode } from '../components/CircularGlassDock';
import { LanguageProvider } from '../utils/i18n';
import { computeShortestDialTargetForIndex } from '../utils/mushafGestures';

describe('CircularGlassDock & dock unification routing', () => {
  it('resolves dock mode across all views and fullscreen reading cleanly', () => {
    expect(resolveCircularDockMode({ activeView: 'mushaf', isFullScreenReading: false })).toBe('mushaf');
    expect(resolveCircularDockMode({ activeView: 'mushaf', isFullScreenReading: true })).toBe('hidden');

    // Protected distraction-free / studio views hide the global circular dock
    expect(resolveCircularDockMode({ activeView: 'kids', isFullScreenReading: false })).toBe('hidden');
    expect(resolveCircularDockMode({ activeView: 'memorization', isFullScreenReading: false })).toBe('hidden');

    // Recommended navigation views activate the unified circular dock
    const navigationViews = [
      'translations',
      'ruqyah',
      'tajweed',
      'khatma',
      'mood',
      'analytics',
      'journal',
      'flutter-arch',
    ];
    for (const view of navigationViews) {
      expect(resolveCircularDockMode({ activeView: view, isFullScreenReading: false })).toBe('navigation');
      expect(resolveCircularDockMode({ activeView: view, isFullScreenReading: true })).toBe('hidden');
    }
  });

  it('computes shortest circular rotation offset to reveal external active sections without moving visible ones', () => {
    // Window at offset 0 shows indices [0, 1, 2, 3] out of 12 items -> already visible returns null
    expect(computeShortestDialTargetForIndex(0, 0, 12, 4)).toBeNull();
    expect(computeShortestDialTargetForIndex(0, 3, 12, 4)).toBeNull();

    // Target index 4 only needs +1 step so [1, 2, 3, 4] are visible
    expect(computeShortestDialTargetForIndex(0, 4, 12, 4)).toBe(1);

    // Target index 11 wraps backward in -1 step so [11, 0, 1, 2] are visible
    expect(computeShortestDialTargetForIndex(0, 11, 12, 4)).toBe(-1);

    // Target index 6 reaches [3, 4, 5, 6] in +3 steps
    expect(computeShortestDialTargetForIndex(0, 6, 12, 4)).toBe(3);

    // Works relative to arbitrary positive/negative dial offsets
    expect(computeShortestDialTargetForIndex(8, 0, 12, 4)).toBe(9);
    expect(computeShortestDialTargetForIndex(-4, 7, 12, 4)).toBe(-5);

    // Safely ignores out-of-range or invalid indices
    expect(computeShortestDialTargetForIndex(0, -1, 12, 4)).toBeNull();
    expect(computeShortestDialTargetForIndex(0, 12, 12, 4)).toBeNull();
    expect(computeShortestDialTargetForIndex(0, 0, 0, 4)).toBeNull();
  });

  it('renders anchored CTA, circular dial slots, wave dots, and audio progress rim in RTL and LTR', () => {
    const items = Array.from({ length: 12 }, (_, idx) => ({
      id: `item-${idx}`,
      label: `Item ${idx}`,
      title: `Open Item ${idx}`,
      isActive: idx === 2,
      icon: <span data-icon={idx} />,
      onClick: () => {},
    }));

    const html = renderToStaticMarkup(
      <LanguageProvider>
        <CircularGlassDock
          items={items}
          activeItemId="item-2"
          isLightSurface={false}
          surfaceClasses="bg-[#10161F]/84 text-[#E9E3D3]"
          dir="rtl"
          lang="ar"
          ariaLabel="التنقل السريع الدائري"
          showAudioProgress
          audioProgressPercent={42}
          primaryCta={{
            label: 'تلاوة',
            title: 'تشغيل أو إيقاف التلاوة',
            isActive: true,
            icon: <span data-cta="play" />,
            onClick: () => {},
          }}
        />
      </LanguageProvider>
    );

    expect(html).toContain('aria-label="التنقل السريع الدائري"');
    expect(html).toContain('تلاوة');
    expect(html).toContain('width:42%');
    expect(html).toContain('Item 0');
    expect(html).toContain('Item 3');
    // 12 items => 3 wave group indicators
    expect(html).toContain('مجموعة أدوات ١ من ٣');
    expect(html).toContain('مجموعة أدوات ٣ من ٣');
  });
});
