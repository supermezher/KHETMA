import { describe, expect, it } from 'vitest';
import {
  clampNumericInput,
  resolveAudioRangeSelection,
  resolveTargetTabByKey,
  SURAH_PICKER_TABS,
  SURAH_REVELATION_FILTERS,
  TAJWEED_ENCYCLOPEDIA_TABS,
} from '../utils/phase10Helpers';

describe('phase10Helpers', () => {
  it('clamps numeric inputs within [min, max] and falls back for invalid values', () => {
    expect(clampNumericInput(5, 1, 12, 1)).toBe(5);
    expect(clampNumericInput('8', 1, 12, 1)).toBe(8);
    expect(clampNumericInput(0, 1, 12, 1)).toBe(1);
    expect(clampNumericInput(-10, 1, 30, 5)).toBe(1);
    expect(clampNumericInput(400, 1, 365, 30)).toBe(365);
    expect(clampNumericInput(4.6, 1, 10, 1)).toBe(5);
    expect(clampNumericInput('abc', 1, 12, 3)).toBe(3);
    expect(clampNumericInput(NaN, 1, 12, 4)).toBe(4);
    expect(clampNumericInput(Infinity, 1, 12, 2)).toBe(2);
  });

  it('resolves A-B audio range boundaries cleanly so 1 <= start <= end <= totalAyahs', () => {
    // Normal start adjustment within range
    expect(resolveAudioRangeSelection(2, 6, 4, 10, 'start')).toEqual({ start: 4, end: 6 });

    // Start pushed past end pulls end forward cleanly
    expect(resolveAudioRangeSelection(2, 5, 8, 10, 'start')).toEqual({ start: 8, end: 8 });

    // End pulled below start adjusts start backward cleanly
    expect(resolveAudioRangeSelection(5, 8, 3, 10, 'end')).toEqual({ start: 3, end: 3 });

    // Clamps out-of-bounds values against totalAyahs
    expect(resolveAudioRangeSelection(2, 4, 99, 7, 'end')).toEqual({ start: 2, end: 7 });
    expect(resolveAudioRangeSelection(2, 4, 0, 7, 'start')).toEqual({ start: 1, end: 4 });
  });

  it('resolves RTL and LTR tablist keyboard targets accurately', () => {
    // RTL: ArrowLeft advances forward, ArrowRight goes backward/wraps
    expect(resolveTargetTabByKey('rules', TAJWEED_ENCYCLOPEDIA_TABS, 'ArrowLeft', true)).toBe('makharij');
    expect(resolveTargetTabByKey('rules', TAJWEED_ENCYCLOPEDIA_TABS, 'ArrowRight', true)).toBe('quiz');

    // LTR: ArrowRight advances forward, ArrowLeft goes backward/wraps
    expect(resolveTargetTabByKey('surahs', SURAH_PICKER_TABS, 'ArrowRight', false)).toBe('ayahs');
    expect(resolveTargetTabByKey('surahs', SURAH_PICKER_TABS, 'ArrowLeft', false)).toBe('ayahs');

    // Home and End jump to first and last tabs
    expect(resolveTargetTabByKey('medinan', SURAH_REVELATION_FILTERS, 'Home', true)).toBe('all');
    expect(resolveTargetTabByKey('meccan', SURAH_REVELATION_FILTERS, 'End', false)).toBe('juz30');

    // Unknown key or unknown tab returns null
    expect(resolveTargetTabByKey('rules', TAJWEED_ENCYCLOPEDIA_TABS, 'Enter', true)).toBeNull();
    expect(resolveTargetTabByKey('unknown' as 'rules', TAJWEED_ENCYCLOPEDIA_TABS, 'ArrowLeft', true)).toBeNull();
  });
});
