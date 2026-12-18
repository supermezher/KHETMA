import { describe, it, expect } from 'vitest';
import { alignWordDifferences, resolveReaderShortcutAction } from '../utils/phase3Helpers';
import { resolveAudioEndedTransition } from '../components/AudioPlayerBar';

describe('alignWordDifferences for Qiraat / Riwayah comparison', () => {
  it('marks identical words as same, diacritic-only changes as harakat, and lexical changes as variant', () => {
    const base = 'مَالِكِ يَوْمِ الدِّينِ';
    const compare = 'مَلِكِ يَوْمِ الدِّينِ';

    const tokens = alignWordDifferences(base, compare);
    expect(tokens).toEqual([
      { word: 'مَلِكِ', diff: 'variant' },
      { word: 'يَوْمِ', diff: 'same' },
      { word: 'الدِّينِ', diff: 'same' },
    ]);
  });

  it('detects harakat-only variations when normalized consonant skeletons match', () => {
    const base = 'بِسْمِ اللَّهِ الرَّحْمَنِ';
    const compare = 'بِسْمِ اللَّهِ الرَّحْمَٰنِ';

    const tokens = alignWordDifferences(base, compare);
    expect(tokens[0]).toEqual({ word: 'بِسْمِ', diff: 'same' });
    expect(tokens[1]).toEqual({ word: 'اللَّهِ', diff: 'same' });
    expect(tokens[2].diff).toBe('harakat');
  });

  it('returns empty list for blank text', () => {
    expect(alignWordDifferences('الحمد لله', '   ')).toEqual([]);
  });
});

describe('resolveReaderShortcutAction for Mus\'haf keyboard shortcuts', () => {
  it('handles RTL and LTR arrow navigation accurately', () => {
    expect(
      resolveReaderShortcutAction({
        key: 'ArrowLeft',
        dir: 'rtl',
        isFormFieldFocused: false,
        hasExternalDialogOpen: false,
        hasLocalOverlayOpen: false,
      })
    ).toBe('next');

    expect(
      resolveReaderShortcutAction({
        key: 'ArrowRight',
        dir: 'rtl',
        isFormFieldFocused: false,
        hasExternalDialogOpen: false,
        hasLocalOverlayOpen: false,
      })
    ).toBe('prev');

    expect(
      resolveReaderShortcutAction({
        key: 'ArrowRight',
        dir: 'ltr',
        isFormFieldFocused: false,
        hasExternalDialogOpen: false,
        hasLocalOverlayOpen: false,
      })
    ).toBe('next');

    expect(
      resolveReaderShortcutAction({
        key: 'ArrowLeft',
        dir: 'ltr',
        isFormFieldFocused: false,
        hasExternalDialogOpen: false,
        hasLocalOverlayOpen: false,
      })
    ).toBe('prev');
  });

  it('maps Space and F to audio toggle and fullscreen when safe', () => {
    expect(
      resolveReaderShortcutAction({
        key: ' ',
        dir: 'rtl',
        isFormFieldFocused: false,
        hasExternalDialogOpen: false,
        hasLocalOverlayOpen: false,
      })
    ).toBe('toggle-audio');

    expect(
      resolveReaderShortcutAction({
        key: 'f',
        dir: 'rtl',
        isFormFieldFocused: false,
        hasExternalDialogOpen: false,
        hasLocalOverlayOpen: false,
      })
    ).toBe('toggle-fullscreen');
  });

  it('blocks shortcuts when typing in forms, dialogs are open, or modifiers are held', () => {
    expect(
      resolveReaderShortcutAction({
        key: ' ',
        dir: 'rtl',
        isFormFieldFocused: true,
        hasExternalDialogOpen: false,
        hasLocalOverlayOpen: false,
      })
    ).toBeNull();

    expect(
      resolveReaderShortcutAction({
        key: 'ArrowLeft',
        dir: 'rtl',
        isFormFieldFocused: false,
        hasExternalDialogOpen: true,
        hasLocalOverlayOpen: false,
      })
    ).toBeNull();

    expect(
      resolveReaderShortcutAction({
        key: 'f',
        ctrlKey: true,
        dir: 'rtl',
        isFormFieldFocused: false,
        hasExternalDialogOpen: false,
        hasLocalOverlayOpen: false,
      })
    ).toBeNull();
  });

  it('only handles Escape while local reader overlays are open', () => {
    expect(
      resolveReaderShortcutAction({
        key: 'Escape',
        dir: 'rtl',
        isFormFieldFocused: false,
        hasExternalDialogOpen: false,
        hasLocalOverlayOpen: true,
      })
    ).toBe('close-overlay');

    expect(
      resolveReaderShortcutAction({
        key: 'Escape',
        dir: 'rtl',
        isFormFieldFocused: false,
        hasExternalDialogOpen: false,
        hasLocalOverlayOpen: false,
      })
    ).toBeNull();
  });
});

describe('resolveAudioEndedTransition A-B Ayah range loop', () => {
  it('advances sequentially inside the range until reaching endAyah, then loops back to startAyah', () => {
    expect(
      resolveAudioEndedTransition({
        stopAfterAyahMode: false,
        memorizationRepeatTarget: 1,
        repeatMode: 'none',
        currentRepeatCount: 1,
        currentAyahNumber: 3,
        totalAyahs: 7,
        rangeLoop: {
          startAyah: 2,
          endAyah: 5,
          repeatTarget: 2,
          currentCycleCount: 1,
        },
      })
    ).toEqual({ type: 'advance-next-ayah', nextAyahNumber: 4 });

    expect(
      resolveAudioEndedTransition({
        stopAfterAyahMode: false,
        memorizationRepeatTarget: 1,
        repeatMode: 'none',
        currentRepeatCount: 1,
        currentAyahNumber: 5,
        totalAyahs: 7,
        rangeLoop: {
          startAyah: 2,
          endAyah: 5,
          repeatTarget: 2,
          currentCycleCount: 1,
        },
      })
    ).toEqual({ type: 'loop-range-start', nextAyahNumber: 2, nextRangeCycleCount: 2 });

    expect(
      resolveAudioEndedTransition({
        stopAfterAyahMode: false,
        memorizationRepeatTarget: 1,
        repeatMode: 'none',
        currentRepeatCount: 1,
        currentAyahNumber: 5,
        totalAyahs: 7,
        rangeLoop: {
          startAyah: 2,
          endAyah: 5,
          repeatTarget: 2,
          currentCycleCount: 2,
        },
      })
    ).toEqual({ type: 'stop' });
  });

  it('cycles continuously when repeatTarget is loop and handles single-ayah A=B ranges cleanly', () => {
    expect(
      resolveAudioEndedTransition({
        stopAfterAyahMode: false,
        memorizationRepeatTarget: 1,
        repeatMode: 'none',
        currentRepeatCount: 1,
        currentAyahNumber: 4,
        totalAyahs: 7,
        rangeLoop: {
          startAyah: 4,
          endAyah: 4,
          repeatTarget: 'loop',
          currentCycleCount: 1,
        },
      })
    ).toEqual({ type: 'loop-range-start', nextAyahNumber: 4, nextRangeCycleCount: 1 });
  });
});
