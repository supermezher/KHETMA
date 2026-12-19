import type { MushafFontId } from '../data/quranEditions';

const OPTIONAL_MUSHAF_FONT_URLS: Partial<Record<MushafFontId, string>> = {
  scheherazade:
    'https://fonts.googleapis.com/css2?family=Scheherazade+New:wght@400;700&display=swap',
  lateef:
    'https://fonts.googleapis.com/css2?family=Lateef:wght@400;700&display=swap',
  harmattan:
    'https://fonts.googleapis.com/css2?family=Harmattan:wght@400;700&display=swap',
};

const requestedFonts = new Set<string>();

export function getOptionalMushafFontUrl(fontId: MushafFontId): string | null {
  return OPTIONAL_MUSHAF_FONT_URLS[fontId] ?? null;
}

export function ensureMushafFontLoaded(fontId: MushafFontId): boolean {
  const url = getOptionalMushafFontUrl(fontId);
  if (!url) return false;
  if (typeof document === 'undefined' || !document.head) return false;
  if (requestedFonts.has(fontId)) return false;

  const existing = document.head.querySelector(
    `link[data-bayan-font="${fontId}"]`
  );
  if (existing) {
    requestedFonts.add(fontId);
    return false;
  }

  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = url;
  link.setAttribute('data-bayan-font', fontId);
  document.head.appendChild(link);
  requestedFonts.add(fontId);
  return true;
}

export function resetFontLoaderCacheForTests(): void {
  requestedFonts.clear();
}
