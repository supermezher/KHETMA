import { normalizeArabicText } from './arabicNormalize';

export interface HighlightSegment {
  text: string;
  matched: boolean;
}

const ARABIC_COMBINING_RE = /[\uFEFF\u200C-\u200F\u064B-\u065F\u0670\u06D6-\u06ED\u08D3-\u08FF\u0640]/;

function normalizeCharForMatch(ch: string): string {
  if (ch === 'أ' || ch === 'إ' || ch === 'آ' || ch === 'ٱ') return 'ا';
  if (ch === 'ى' || ch === '\u06CC' || ch === '\u06D2' || ch === 'ئ') return 'ي';
  if (ch === 'ة') return 'ه';
  if (ch === 'ؤ') return 'و';
  if (/[\s]/.test(ch)) return ' ';
  return ch.toLowerCase();
}

/**
 * Splits Quranic/Arabic (or Latin) text into highlighted and plain segments
 * using diacritic-insensitive Arabic normalization while keeping harakat attached
 * to their base letters so ligatures never break.
 */
export function splitArabicMatchSegments(text: string, query: string): HighlightSegment[] {
  if (!text) return [];
  const trimmedQuery = query.trim();
  if (trimmedQuery.length < 2) {
    return [{ text, matched: false }];
  }

  const normalizedQuery = normalizeArabicText(trimmedQuery) || trimmedQuery.toLowerCase();
  const normChars: string[] = [];
  const origStarts: number[] = [];
  const origEnds: number[] = [];

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (ARABIC_COMBINING_RE.test(ch)) {
      if (origEnds.length > 0) {
        origEnds[origEnds.length - 1] = i + 1;
      }
      continue;
    }

    const mapped = normalizeCharForMatch(ch);
    // Collapse consecutive whitespace in normalized stream
    if (mapped === ' ' && normChars.length > 0 && normChars[normChars.length - 1] === ' ') {
      origEnds[origEnds.length - 1] = i + 1;
      continue;
    }

    normChars.push(mapped);
    origStarts.push(i);
    origEnds.push(i + 1);
  }

  const normText = normChars.join('');
  if (!normText) return [{ text, matched: false }];

  const needles: string[] = [];
  if (normalizedQuery.length >= 2 && normText.includes(normalizedQuery)) {
    needles.push(normalizedQuery);
  } else {
    const tokens = normalizedQuery
      .split(/\s+/)
      .map((tok) => tok.trim())
      .filter((tok) => tok.length >= 2);
    for (const tok of tokens) {
      if (!needles.includes(tok)) {
        needles.push(tok);
      }
    }
  }

  if (needles.length === 0) {
    return [{ text, matched: false }];
  }

  const ranges: Array<[number, number]> = [];
  for (const needle of needles) {
    let searchFrom = 0;
    while (searchFrom < normText.length) {
      const idx = normText.indexOf(needle, searchFrom);
      if (idx === -1) break;
      const startOrig = origStarts[idx];
      const endOrig = origEnds[idx + needle.length - 1];
      if (typeof startOrig === 'number' && typeof endOrig === 'number' && endOrig > startOrig) {
        ranges.push([startOrig, endOrig]);
      }
      searchFrom = idx + needle.length;
    }
  }

  if (ranges.length === 0) {
    return [{ text, matched: false }];
  }

  ranges.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const merged: Array<[number, number]> = [];
  for (const r of ranges) {
    const prev = merged[merged.length - 1];
    if (!prev || r[0] > prev[1]) {
      merged.push([r[0], r[1]]);
    } else if (r[1] > prev[1]) {
      prev[1] = r[1];
    }
  }

  const segments: HighlightSegment[] = [];
  let cursor = 0;
  for (const [start, end] of merged) {
    if (start > cursor) {
      segments.push({ text: text.slice(cursor, start), matched: false });
    }
    segments.push({ text: text.slice(start, end), matched: true });
    cursor = end;
  }
  if (cursor < text.length) {
    segments.push({ text: text.slice(cursor), matched: false });
  }

  return segments;
}

const PINNED_FRONT_MUSHAF_IDS = new Set(['autoscroll', 'tafsir', 'bookmarks']);
const PINNED_BACK_MUSHAF_IDS = new Set(['more']);

/**
 * Orders Mushaf reader CircularDock items so core active reading controls stay
 * pinned upfront, settings stays at the end, and cross-app sections follow the
 * user's saved customDockOrder priority.
 */
export function orderMushafDialItems<T extends { id: string }>(
  items: T[],
  customDockOrder?: string[]
): T[] {
  if (!customDockOrder || customDockOrder.length === 0) {
    return items;
  }

  const orderIndex = new Map<string, number>();
  customDockOrder.forEach((id, idx) => {
    orderIndex.set(id, idx);
  });

  const front: T[] = [];
  const sortable: Array<{ item: T; originalIndex: number; customIdx: number }> = [];
  const back: T[] = [];

  items.forEach((item, originalIndex) => {
    if (PINNED_FRONT_MUSHAF_IDS.has(item.id)) {
      front.push(item);
    } else if (PINNED_BACK_MUSHAF_IDS.has(item.id)) {
      back.push(item);
    } else {
      const customIdx = orderIndex.has(item.id)
        ? (orderIndex.get(item.id) as number)
        : Number.MAX_SAFE_INTEGER;
      sortable.push({ item, originalIndex, customIdx });
    }
  });

  sortable.sort((a, b) => {
    if (a.customIdx !== b.customIdx) return a.customIdx - b.customIdx;
    return a.originalIndex - b.originalIndex;
  });

  return [...front, ...sortable.map((entry) => entry.item), ...back];
}

/**
 * Copies text reliably using the modern Clipboard API with an automatic
 * textarea fallback for restricted webviews or iframes.
 */
export async function copyTextToClipboard(text: string): Promise<boolean> {
  if (!text) return false;
  try {
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fall through to legacy textarea fallback
  }

  if (typeof document === 'undefined') return false;
  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    textarea.style.pointerEvents = 'none';
    document.body.appendChild(textarea);
    textarea.select();
    textarea.setSelectionRange(0, text.length);
    const ok = document.execCommand('copy');
    textarea.remove();
    return ok;
  } catch {
    return false;
  }
}

export function formatAyahClipboardText(params: {
  ayahText: string;
  surahTitle: string;
  ayahNumber: number;
  tafsirText?: string;
  tafsirTitle?: string;
  isEnglish?: boolean;
}): string {
  const { ayahText, surahTitle, ayahNumber, tafsirText, tafsirTitle, isEnglish } = params;
  const referenceLine = isEnglish
    ? `[${surahTitle} · Ayah ${ayahNumber}]`
    : `[${surahTitle} · الآية ${ayahNumber}]`;
  const verseBlock = `﴿ ${ayahText.trim()} ﴾\n${referenceLine}`;
  if (tafsirText && tafsirText.trim()) {
    const header = tafsirTitle ? `${tafsirTitle}:\n` : '';
    return `${verseBlock}\n\n${header}${tafsirText.trim()}`;
  }
  return verseBlock;
}
