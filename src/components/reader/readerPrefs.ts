import { safeLocalStorage } from '../../utils/safeStorage';
import { loadAppTheme } from '../../utils/appTheme';
import { READER_PREFS_KEY } from '../../utils/userBackup';
import { MushafFontId, RiwayahId } from '../../data/quranEditions';
import {
  DEFAULT_AUTO_SCROLL_SPEED,
  clampAutoScrollSpeed,
  clampMushafFontSize,
  resolvePairedPaperTheme,
} from '../../utils/mushafGestures';

export type ReaderTheme = 'parchment' | 'sepia' | 'dark' | 'emerald';
export type ReaderMode = 'surah' | 'page';
export type ActiveDockSheet = 'none' | 'bookmarks' | 'autoscroll' | 'more' | 'quickjump';

export interface StoredReaderPrefs {
  theme?: ReaderTheme;
  fontSize?: number;
  isTajweedActive?: boolean;
  selectedReciterId?: string;
  readerMode?: ReaderMode;
  isRuledLines?: boolean;
  autoAdvancePage?: boolean;
  autoScrollSpeed?: number;
  adaptiveScrollPace?: boolean;
  isManualHighlightMode?: boolean;
  riwayah?: RiwayahId;
  mushafFont?: MushafFontId;
}

export function getDefaultTheme(): ReaderTheme {
  const saved = safeLocalStorage.getJSON<StoredReaderPrefs | null>(READER_PREFS_KEY, null);
  const currentAppTheme = loadAppTheme();
  if (saved?.theme && ['parchment', 'sepia', 'dark', 'emerald'].includes(saved.theme)) {
    return resolvePairedPaperTheme(saved.theme, currentAppTheme);
  }
  return currentAppTheme === 'light' ? 'parchment' : 'dark';
}

export function getDefaultFontSize(): number {
  const saved = safeLocalStorage.getJSON<StoredReaderPrefs | null>(READER_PREFS_KEY, null);
  if (typeof saved?.fontSize === 'number') {
    return clampMushafFontSize(saved.fontSize);
  }
  return 28;
}

export function getDefaultReaderMode(): ReaderMode {
  const saved = safeLocalStorage.getJSON<StoredReaderPrefs | null>(READER_PREFS_KEY, null);
  if (saved?.readerMode === 'surah' || saved?.readerMode === 'page') {
    return saved.readerMode;
  }
  return 'page';
}

export function getDefaultRuledLines(): boolean {
  const saved = safeLocalStorage.getJSON<StoredReaderPrefs | null>(READER_PREFS_KEY, null);
  if (typeof saved?.isRuledLines === 'boolean') {
    return saved.isRuledLines;
  }
  return true;
}

export function getDefaultAutoAdvancePage(): boolean {
  const saved = safeLocalStorage.getJSON<StoredReaderPrefs | null>(READER_PREFS_KEY, null);
  if (typeof saved?.autoAdvancePage === 'boolean') {
    return saved.autoAdvancePage;
  }
  return true;
}

export function getDefaultAutoScrollSpeed(): number {
  const saved = safeLocalStorage.getJSON<StoredReaderPrefs | null>(READER_PREFS_KEY, null);
  if (typeof saved?.autoScrollSpeed === 'number') {
    return clampAutoScrollSpeed(saved.autoScrollSpeed);
  }
  return DEFAULT_AUTO_SCROLL_SPEED;
}

export function getDefaultAdaptiveScrollPace(): boolean {
  const saved = safeLocalStorage.getJSON<StoredReaderPrefs | null>(READER_PREFS_KEY, null);
  if (typeof saved?.adaptiveScrollPace === 'boolean') {
    return saved.adaptiveScrollPace;
  }
  return true;
}

export function getDefaultManualHighlightMode(): boolean {
  const saved = safeLocalStorage.getJSON<StoredReaderPrefs | null>(READER_PREFS_KEY, null);
  if (typeof saved?.isManualHighlightMode === 'boolean') {
    return saved.isManualHighlightMode;
  }
  return false;
}
