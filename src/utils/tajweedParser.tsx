import React from 'react';

/**
 * Verified Authentic Tajweed Highlighting & Uthmani Text Synchronizer
 *
 * Guarantees 100% spelling & orthographic fidelity to the verified Medina Mus'haf (quran-uthmani)
 * by projecting annotated Tajweed tags onto exact Uthmani grapheme clusters — eliminating
 * encoding artifacts such as `ٲ` (U+0672 in `ٱلصَّلَوٲةَ`), dropped hamza alifs (`وَبِٱلْأَخِرَةِ`),
 * or artificial tatweel splits while preserving intact Arabic cursive ligatures.
 */

export type TajweedRuleType =
  | 'ghunnah'
  | 'ikhfa'
  | 'idgham'
  | 'iqlab'
  | 'qalqalah'
  | 'madd-wajib'
  | 'madd-lazim'
  | 'madd-badal'
  | 'madd-arid'
  | 'madd-tabeei'
  | 'tafkheem'
  | 'silent';

export interface TajweedToken {
  text: string;
  rule?: TajweedRuleType;
  tooltip?: string;
  tooltipEn?: string;
}

export const TAJWEED_RULE_LABELS: Record<TajweedRuleType, { ar: string; en: string }> = {
  ghunnah: { ar: 'غنة مشددة', en: 'Mushaddadah Ghunnah' },
  ikhfa: { ar: 'إخفاء', en: 'Ikhfa (Concealment)' },
  idgham: { ar: 'إدغام بغنة', en: 'Idgham with Ghunnah' },
  iqlab: { ar: 'إقلاب', en: 'Iqlab (Conversion)' },
  qalqalah: { ar: 'قلقلة', en: 'Qalqalah (Echo)' },
  'madd-wajib': { ar: 'مد واجب / جائز', en: 'Madd Wajib / Jaiz' },
  'madd-lazim': { ar: 'مد لازم ٦ حركات', en: 'Madd Lazim (6 counts)' },
  'madd-badal': { ar: 'مد بدل حركتان', en: 'Madd Badal (2 counts)' },
  'madd-arid': { ar: 'مد عارض للسكون', en: 'Madd Arid Lil-Sukun' },
  'madd-tabeei': { ar: 'مد طبيعي حركتان', en: 'Madd Tabeei (2 counts)' },
  tafkheem: { ar: 'تفخيم واستعلاء', en: 'Tafkheem (Heaviness)' },
  silent: { ar: 'حرف صامت لا يُلفظ', en: 'Silent / Elided Letter' },
};

export function getTajweedRuleLabel(rule: TajweedRuleType, lang: 'ar' | 'en'): string {
  return lang === 'en' ? TAJWEED_RULE_LABELS[rule].en : TAJWEED_RULE_LABELS[rule].ar;
}

export function getTajweedTokenTooltip(
  token: Pick<TajweedToken, 'rule' | 'tooltip' | 'tooltipEn'>,
  lang: 'ar' | 'en'
): string | undefined {
  if (lang === 'en') {
    if (token.tooltipEn) return token.tooltipEn;
    if (token.rule) return TAJWEED_RULE_LABELS[token.rule].en;
  }
  return token.tooltip;
}

// Complete verified mapping for all 17 AlQuran.cloud / Tanzil Tajweed annotation tags
export const TANZIL_RULE_MAP: Record<
  string,
  { rule: TajweedRuleType; tooltip: string; tooltipEn: string }
> = {
  h: {
    rule: 'silent',
    tooltip: 'همزة وصل تسقط في درج الكلام',
    tooltipEn: 'Hamzat al-Wasl (elided in connected speech)',
  },
  s: {
    rule: 'silent',
    tooltip: 'حرف زائد رسماً لا يُلفظ',
    tooltipEn: 'Orthographic silent letter (not pronounced)',
  },
  l: {
    rule: 'silent',
    tooltip: 'لام شمسية مدغمة لا تُلفظ',
    tooltipEn: 'Solar Lam (assimilated, silent)',
  },
  d: {
    rule: 'silent',
    tooltip: 'حرف مُدغَم إدغاماً متجانساً لا يُلفظ',
    tooltipEn: 'Assimilated letter (Idgham Mutajanisayn, silent)',
  },
  b: {
    rule: 'silent',
    tooltip: 'حرف مُدغَم إدغاماً متقارباً بلا غنة لا يُلفظ',
    tooltipEn: 'Assimilated letter without ghunnah (silent)',
  },
  u: {
    rule: 'silent',
    tooltip: 'إدغام كامل بغير غنة (تسقط النون أو التنوين في النطق)',
    tooltipEn: 'Complete Idgham without ghunnah (letter elided)',
  },
  g: {
    rule: 'ghunnah',
    tooltip: 'غنة مشددة بمقدار حركتين',
    tooltipEn: 'Emphasized Ghunnah (2 counts nasalization)',
  },
  c: {
    rule: 'ikhfa',
    tooltip: 'إخفاء شفوي بغنة حركتين',
    tooltipEn: 'Labial Ikhfa (Meem before Ba, 2 counts ghunnah)',
  },
  f: {
    rule: 'ikhfa',
    tooltip: 'إخفاء حقيقي بغنة حركتين',
    tooltipEn: 'True Ikhfa (Noon Sakinah/Tanween, 2 counts ghunnah)',
  },
  a: {
    rule: 'idgham',
    tooltip: 'إدغام بغنة بمقدار حركتين (حروف ينمو)',
    tooltipEn: 'Idgham with Ghunnah (2 counts into Ya/Noon/Meem/Waw)',
  },
  w: {
    rule: 'idgham',
    tooltip: 'إدغام شفوي (مثلين صغير) بغنة حركتين',
    tooltipEn: 'Labial Idgham (Meem into Meem, 2 counts ghunnah)',
  },
  i: {
    rule: 'iqlab',
    tooltip: 'إقلاب النون الساكنة أو التنوين ميماً مخفاة بغنة حركتين',
    tooltipEn: 'Iqlab (Noon/Tanween converted to concealed Meem, 2 counts)',
  },
  q: {
    rule: 'qalqalah',
    tooltip: 'قلقلة في حروف (قطب جد)',
    tooltipEn: 'Qalqalah echoing bounce (letters ق ط ب ج د)',
  },
  o: {
    rule: 'madd-wajib',
    tooltip: 'مد واجب متصل أو جائز منفصل (4 - 5 حركات)',
    tooltipEn: 'Obligatory/Permissible Madd before Hamza (4–5 counts)',
  },
  m: {
    rule: 'madd-lazim',
    tooltip: 'مد لازم كلمي أو حرفي مشبع (6 حركات وجوباً)',
    tooltipEn: 'Necessary Madd Lazim (obligatory 6 counts)',
  },
  p: {
    rule: 'madd-arid',
    tooltip: 'مد عارض للسكون (2 - 4 - 6 حركات عند الوقف)',
    tooltipEn: 'Madd Arid Lil-Sukun on pause (2, 4, or 6 counts)',
  },
  n: {
    rule: 'madd-tabeei',
    tooltip: 'مد طبيعي بمقدار حركتين',
    tooltipEn: 'Natural Madd Tabeei (2 counts)',
  },
  k: {
    rule: 'tafkheem',
    tooltip: 'حرف مفخم مستعلٍ (خص ضغط قظ) أو راء/لام مفخمة',
    tooltipEn: 'Heavy / Elevated Tafkheem letter (خص ضغط قظ / Ra / Lam)',
  },
};

const COMBINING_MARK_RE = /[\u064B-\u065F\u0670\u06D6-\u06ED\u08D3-\u08FF\u200C]/;
export const WAQF_ONLY_RE = /^[\u06D6-\u06ED\u06DE]+$/;

/**
 * Returns the indices inside a whitespace-split ayah `words` array that represent
 * actual spoken Arabic words (excluding standalone Quranic waqf stop marks like ۛ ۖ ۗ ۚ).
 */
export function getSpokenWordRawIndices(words: string[]): number[] {
  const indices: number[] = [];
  for (let i = 0; i < words.length; i++) {
    if (!WAQF_ONLY_RE.test(words[i])) {
      indices.push(i);
    }
  }
  return indices.length > 0 ? indices : words.map((_, i) => i);
}

/**
 * Splits a single Arabic word into atomic grapheme clusters (base letter + combining diacritics)
 * so no <span> ever starts with a bare combining mark (preventing dotted-circle rendering bugs).
 */
export function splitArabicGraphemeClusters(word: string): string[] {
  const clusters: string[] = [];
  for (const ch of word) {
    if (COMBINING_MARK_RE.test(ch) && clusters.length > 0) {
      clusters[clusters.length - 1] += ch;
    } else {
      clusters.push(ch);
    }
  }
  return clusters;
}

function normalizeBaseArabicChar(ch: string): string {
  if (!ch) return '';
  if ('ٱأإآاٲ'.includes(ch)) return 'ا';
  if ('ىٮيئ'.includes(ch)) return 'ي';
  if ('ؤو'.includes(ch)) return 'و';
  if ('ةه'.includes(ch)) return 'ه';
  return ch;
}

/**
 * Stack-based parser for authentic Tanzil / AlQuran Cloud Tajweed annotations.
 * Accurately handles nested tags (e.g. `تَعْتَد[o[ُوٓ[s[اْ]‌ۚ]`) and word segmentation.
 */
export function parseAnnotatedTajweedAyah(tajweedStr: string): TajweedToken[][] {
  const cleanedStr = tajweedStr.replace(/\u200C/g, '');
  const stack: string[] = [];
  const words: TajweedToken[][] = [[]];
  let i = 0;
  let buffer = '';

  const flushBuffer = () => {
    if (!buffer) return;
    const topTag = stack.length > 0 ? stack[stack.length - 1] : undefined;
    const ruleInfo = topTag ? TANZIL_RULE_MAP[topTag] : undefined;
    const currentWord = words[words.length - 1];
    currentWord.push({
      text: buffer,
      rule: ruleInfo ? ruleInfo.rule : undefined,
      tooltip: ruleInfo ? ruleInfo.tooltip : undefined,
      tooltipEn: ruleInfo ? ruleInfo.tooltipEn : undefined,
    });
    buffer = '';
  };

  while (i < cleanedStr.length) {
    if (cleanedStr[i] === '[') {
      const nextOpen = cleanedStr.indexOf('[', i + 1);
      const nextClose = cleanedStr.indexOf(']', i + 1);
      if (nextOpen !== -1 && (nextClose === -1 || nextOpen < nextClose)) {
        flushBuffer();
        const tagSpec = cleanedStr.slice(i + 1, nextOpen);
        const tagLetter = tagSpec.split(':')[0];
        stack.push(tagLetter);
        i = nextOpen + 1;
        continue;
      }
    } else if (cleanedStr[i] === ']') {
      flushBuffer();
      stack.pop();
      i++;
      continue;
    } else if (/\s/.test(cleanedStr[i])) {
      flushBuffer();
      if (words[words.length - 1].length > 0) {
        words.push([]);
      }
      i++;
      continue;
    }

    buffer += cleanedStr[i];
    i++;
  }
  flushBuffer();

  return words.filter((w) => w.length > 0);
}

/**
 * Merges consecutive grapheme tokens in a word that share the same rule and tooltip
 * to minimize <span> boundaries and keep Arabic cursive shaping clean.
 */
function mergeWordTokens(tokens: TajweedToken[]): TajweedToken[] {
  const merged: TajweedToken[] = [];
  for (const tok of tokens) {
    const prev = merged[merged.length - 1];
    if (prev && prev.rule === tok.rule && prev.tooltip === tok.tooltip) {
      prev.text += tok.text;
    } else {
      merged.push({ ...tok });
    }
  }
  return merged;
}

/**
 * Aligns 100% spelling-verified Uthmani words with parsed Tajweed annotations.
 * Rendered output text is guaranteed to equal rawUthmaniText character-for-character.
 */
export function alignUthmaniWithTajweed(
  rawUthmaniText: string,
  tajweedText: string
): TajweedToken[][] {
  const uWords = rawUthmaniText.trim().split(/\s+/).filter(Boolean);
  const tWords = parseAnnotatedTajweedAyah(tajweedText);
  let twIdx = 0;

  return uWords.map((uWord) => {
    if (WAQF_ONLY_RE.test(uWord)) {
      return [{ text: uWord }];
    }

    const tWord = tWords[twIdx++] || [];
    const tStream: { ch: string; rule?: TajweedRuleType; tooltip?: string; tooltipEn?: string }[] = [];
    for (const tok of tWord) {
      for (const ch of tok.text) {
        if (/[\u06D6-\u06ED]/.test(ch)) continue;
        tStream.push({ ch, rule: tok.rule, tooltip: tok.tooltip, tooltipEn: tok.tooltipEn });
      }
    }

    let ti = 0;
    const clusters = splitArabicGraphemeClusters(uWord);
    const alignedClusters: TajweedToken[] = clusters.map((cluster) => {
      const base = cluster[0];
      if (/[\u06D6-\u06ED]/.test(base)) {
        return { text: cluster };
      }

      const uNorm = normalizeBaseArabicChar(base);

      // Handle Uthmani ء + ا vs Tajweed أ (e.g. وَبِٱلْءَاخِرَةِ vs وَبِٱلْأَخِرَةِ)
      if (base === 'ء' && tStream[ti] && 'أإآ'.includes(tStream[ti].ch)) {
        return {
          text: cluster,
          ...(tStream[ti].rule
            ? { rule: tStream[ti].rule, tooltip: tStream[ti].tooltip, tooltipEn: tStream[ti].tooltipEn }
            : {}),
        };
      }

      for (let look = 0; look < 4 && ti + look < tStream.length; look++) {
        const tch = tStream[ti + look].ch;
        if (/[\u064B-\u065F\u0670ـ]/.test(tch)) continue;

        if (normalizeBaseArabicChar(tch) === uNorm || (tch === 'ـ' && cluster.includes('\u0670'))) {
          let rule = tStream[ti + look].rule;
          let tooltip = tStream[ti + look].tooltip;
          let tooltipEn = tStream[ti + look].tooltipEn;

          let k = ti + look + 1;
          while (k < tStream.length && /[\u064B-\u065F\u0670ـٲ]/.test(tStream[k].ch)) {
            const mark = tStream[k];
            // Only superscript dagger alef (ٰ / ٲ) or madda sign (ٓ) promotes the Madd highlight onto the seat cluster
            if (mark.rule && (mark.ch === 'ٲ' || mark.ch === '\u0670' || mark.ch === '\u0653')) {
              rule = mark.rule;
              const isSilentWawAlif = base === 'و' && cluster.includes('\u0670');
              tooltip = isSilentWawAlif
                ? 'واو زائدة رسماً وألف خنجرية تُمد حركتين (مد طبيعي)'
                : mark.tooltip;
              tooltipEn = isSilentWawAlif
                ? 'Silent Waw seat with Dagger Alif lengthened 2 counts (Natural Madd)'
                : mark.tooltipEn;
            }
            k++;
          }
          ti = k;
          return {
            text: cluster,
            ...(rule ? { rule, tooltip, tooltipEn } : {}),
          };
        }
      }

      return { text: cluster };
    });

    return mergeWordTokens(alignedClusters);
  });
}

/**
 * Fallback rule detection when annotated Tajweed text is unavailable.
 */
function detectFallbackTajweedRule(
  frag: string,
  isLastWordInAyah = false
): { rule: TajweedRuleType; tooltip: string; tooltipEn: string } | null {
  const hasHamzaAfterMadd =
    /[آٓ][\u064B-\u065F]*[ءئؤ]/.test(frag) ||
    frag.includes('َآء') ||
    frag.includes('ُوٓء') ||
    frag.includes('ِىٓء') ||
    frag.includes('َآء');

  if (!hasHamzaAfterMadd) {
    if (
      frag.includes('آلِّ') ||
      frag.includes('آخَّ') ||
      frag.includes('آفَّ') ||
      frag.includes('آمَّ') ||
      /[آٓ][\u064B-\u065F]*[ّ]/.test(frag) ||
      /ٓ[^\sءئؤ]*ّ/.test(frag)
    ) {
      return {
        rule: 'madd-lazim',
        tooltip: 'مد لازم كلمي مشبع (6 حركات وجوباً)',
        tooltipEn: 'Necessary Madd Lazim (obligatory 6 counts)',
      };
    }
  }

  if (
    /^آ[^\sّءئؤ]/.test(frag) ||
    frag.includes('آمَنُ') ||
    frag.includes('آتَيْ') ||
    frag.includes('آدَمَ') ||
    frag.includes('ءَامَنَ')
  ) {
    return {
      rule: 'madd-badal',
      tooltip: 'مد بدل بمقدار حركتين',
      tooltipEn: 'Madd Badal (2 counts)',
    };
  }

  if (hasHamzaAfterMadd || frag.includes('ٓ')) {
    return {
      rule: 'madd-wajib',
      tooltip: 'مد واجب متصل أو جائز منفصل (4 - 5 حركات)',
      tooltipEn: 'Obligatory/Permissible Madd (4–5 counts)',
    };
  }

  if (frag.includes('نَّ') || frag.includes('مَّ') || frag.includes('نّ') || frag.includes('مّ')) {
    return {
      rule: 'ghunnah',
      tooltip: 'غنة مشددة في النون أو الميم بمقدار حركتين',
      tooltipEn: 'Mushaddadah Ghunnah on Noon/Meem (2 counts)',
    };
  }

  if (frag.includes('ۢ')) {
    return {
      rule: 'iqlab',
      tooltip: 'إقلاب النون إلى ميم مخفاة بغنة حركتين',
      tooltipEn: 'Iqlab (Noon converted to concealed Meem, 2 counts)',
    };
  }

  if (/[قطبجد]ْ/.test(frag) || (isLastWordInAyah && /[قطبجد][\u064B-\u065F]*$/.test(frag))) {
    return {
      rule: 'qalqalah',
      tooltip: 'قلقلة في حرف من حروف (قطب جد)',
      tooltipEn: 'Qalqalah echoing bounce (letters ق ط ب ج د)',
    };
  }

  return null;
}

const wordTajweedCache = new Map<string, TajweedToken[]>();

export function parseWordTajweed(
  word: string,
  isFirstWordInAyah = false,
  isLastWordInAyah = false
): TajweedToken[] {
  const cacheKey = `${word}_${isFirstWordInAyah ? '1' : '0'}_${isLastWordInAyah ? '1' : '0'}`;
  const cached = wordTajweedCache.get(cacheKey);
  if (cached) return cached;

  // At start of ayah, initial ٱ is pronounced (only solar ل is silent when followed by shaddah)
  const silentRegex = isFirstWordInAyah
    ? /(?:(?<=^ٱ)ل(?=[\u0600-\u06ff]*ّ)|[اويى][۟۠]|(?<!^)ٱ)/gu
    : /(ٱل(?=[\u0600-\u06ff]*ّ)|[اويى][۟۠]|(?<!^)ٱ|^[وفبلت]ٱ)/gu;

  if (!silentRegex.test(word)) {
    const directRule = detectFallbackTajweedRule(word, isLastWordInAyah);
    const result: TajweedToken[] = directRule
      ? [{ text: word, rule: directRule.rule, tooltip: directRule.tooltip, tooltipEn: directRule.tooltipEn }]
      : [{ text: word }];
    wordTajweedCache.set(cacheKey, result);
    return result;
  }

  silentRegex.lastIndex = 0;
  const tokens: TajweedToken[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = silentRegex.exec(word)) !== null) {
    const start = match.index;
    const end = silentRegex.lastIndex;

    if (start > lastIndex) {
      const nonSilentPart = word.slice(lastIndex, start);
      const rule = detectFallbackTajweedRule(nonSilentPart, isLastWordInAyah);
      tokens.push({
        text: nonSilentPart,
        ...(rule ? { rule: rule.rule, tooltip: rule.tooltip, tooltipEn: rule.tooltipEn } : {}),
      });
    }

    let tooltip = 'حرف لا يُلفظ (يسقط في درج التلاوة)';
    let tooltipEn = 'Silent letter (elided in connected recitation)';
    if (match[0] === 'ل' || match[0].includes('ٱل')) {
      tooltip = 'لام شمسية مدغمة لا تُلفظ';
      tooltipEn = 'Solar Lam (assimilated, silent)';
    } else if (match[0].includes('ٱ')) {
      tooltip = 'همزة وصل تسقط وصلاً';
      tooltipEn = 'Hamzat al-Wasl (elided in connected speech)';
    } else if (match[0].includes('۟') || match[0].includes('۠')) {
      tooltip = 'حرف زائد رسماً عليه سكون مستدير (لا يُلفظ)';
      tooltipEn = 'Orthographic silent letter marked with circular zero';
    }

    tokens.push({
      text: match[0],
      rule: 'silent',
      tooltip,
      tooltipEn,
    });

    lastIndex = end;
  }

  if (lastIndex < word.length) {
    const trailingPart = word.slice(lastIndex);
    const rule = detectFallbackTajweedRule(trailingPart, isLastWordInAyah);
    tokens.push({
      text: trailingPart,
      ...(rule ? { rule: rule.rule, tooltip: rule.tooltip, tooltipEn: rule.tooltipEn } : {}),
    });
  }

  const result = mergeWordTokens(tokens.length > 0 ? tokens : [{ text: word }]);
  wordTajweedCache.set(cacheKey, result);
  return result;
}

export function getRuleClass(rule?: TajweedRuleType): string {
  switch (rule) {
    case 'silent':
      return 'tajweed-silent';
    case 'ghunnah':
      return 'tajweed-ghunnah';
    case 'ikhfa':
      return 'tajweed-ikhfa';
    case 'idgham':
      return 'tajweed-idgham';
    case 'iqlab':
      return 'tajweed-iqlab';
    case 'qalqalah':
      return 'tajweed-qalqalah';
    case 'madd-wajib':
      return 'tajweed-madd-wajib';
    case 'madd-lazim':
      return 'tajweed-madd-lazim';
    case 'madd-badal':
      return 'tajweed-madd-badal';
    case 'madd-arid':
      return 'tajweed-madd-arid';
    case 'madd-tabeei':
      return 'tajweed-madd-tabeei';
    case 'tafkheem':
      return 'tajweed-tafkheem';
    default:
      return '';
  }
}

const ZWJ = '\u200D';

// Unicode Arabic base letters with Joining_Type = Dual_Joining (connect on BOTH right and left).
const ARABIC_DUAL_JOINING = new Set([
  'ب', 'ت', 'ث', 'ج', 'ح', 'خ',
  'س', 'ش', 'ص', 'ض', 'ط', 'ظ',
  'ع', 'غ', 'ف', 'ق', 'ك', 'ل',
  'م', 'ن', 'ه', 'ي', 'ئ', 'ـ',
  'ک', 'گ', 'پ', 'چ', 'ڤ', 'ێ', 'ې', 'ی', 'ٮ',
]);

// Unicode Arabic base letters with Joining_Type = Right_Joining (connect ONLY to preceding right letter).
const ARABIC_RIGHT_JOINING = new Set([
  'ا', 'أ', 'إ', 'آ', 'ٱ', 'ٲ', 'ٳ',
  'د', 'ذ', 'ر', 'ز', 'و', 'ؤ', 'ة',
  'ى', 'ژ', 'ە', 'ۃ', 'ۯ', 'ے',
]);

// Combining diacritics / Quranic marks (Joining_Type = Transparent) skipped when inspecting joining neighbors.
const ARABIC_TRANSPARENT_RE =
  /[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u08D3-\u08FF\u200C\u200D]/;

function getLastBaseChar(text: string): string {
  for (let i = text.length - 1; i >= 0; i--) {
    const ch = text[i];
    if (!ARABIC_TRANSPARENT_RE.test(ch)) return ch;
  }
  return '';
}

function getFirstBaseChar(text: string): string {
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (!ARABIC_TRANSPARENT_RE.test(ch)) return ch;
  }
  return '';
}

/**
 * Returns true strictly when two adjacent Arabic token slices share an active cursive
 * connection (left-joining base letter followed by right-joining base letter).
 */
export function shouldJoinArabicTokens(prevText: string, nextText: string): boolean {
  const prevBase = getLastBaseChar(prevText);
  const nextBase = getFirstBaseChar(nextText);
  if (!prevBase || !nextBase) return false;
  return (
    ARABIC_DUAL_JOINING.has(prevBase) &&
    (ARABIC_DUAL_JOINING.has(nextBase) || ARABIC_RIGHT_JOINING.has(nextBase))
  );
}

/**
 * Injects ZWJ (\u200D) on both sides of an inline Arabic span boundary strictly when
 * the letters connect cursively, preventing iOS Safari / WebKit CoreText from breaking
 * Arabic words across colored Tajweed <span> boundaries.
 */
export function buildSafariSafeTokenText(
  tokens: readonly Pick<TajweedToken, 'text'>[],
  index: number
): string {
  const current = tokens[index]?.text ?? '';
  if (!current || tokens.length <= 1) return current;

  const needsJoinRight =
    index > 0 && shouldJoinArabicTokens(tokens[index - 1].text, current);
  const needsJoinLeft =
    index < tokens.length - 1 && shouldJoinArabicTokens(current, tokens[index + 1].text);

  let result = current;
  if (needsJoinRight && !result.startsWith(ZWJ)) {
    result = ZWJ + result;
  }
  if (needsJoinLeft && !result.endsWith(ZWJ)) {
    result = result + ZWJ;
  }
  return result;
}

/**
 * Removes rendering-only Zero-Width Joiners so copied text, clicks, and search stay 100% pure Uthmani.
 */
export function stripZwj(text: string): string {
  return text.replace(/\u200D/g, '');
}

/**
 * React onCopy handler that strips rendering-only ZWJ characters from copied Quran text.
 */
export function copyTextWithoutZwjHandler(e: React.ClipboardEvent<HTMLElement>): void {
  if (typeof window === 'undefined' || !e.clipboardData) return;
  const rawSelection = window.getSelection()?.toString();
  if (!rawSelection || !rawSelection.includes(ZWJ)) return;
  e.preventDefault();
  e.clipboardData.setData('text/plain', stripZwj(rawSelection));
}

/**
 * Renders tokens inside a single Arabic word with WebKit/iOS Safari cursive joining intact.
 * Adjacent tokens that share the exact same class & tooltip are coalesced into a single DOM node.
 */
export function renderSafariSafeWordTokens(
  tokens: readonly TajweedToken[],
  options: {
    lang?: 'ar' | 'en';
    getClassName?: (token: TajweedToken) => string | undefined;
    getTooltip?: (token: TajweedToken) => string | undefined;
  } = {}
): React.ReactNode {
  const lang = options.lang ?? 'ar';
  const getClassName = options.getClassName ?? ((tok) => getRuleClass(tok.rule) || undefined);
  const getTooltip =
    options.getTooltip ?? ((tok) => (tok.rule ? getTajweedTokenTooltip(tok, lang) : undefined));

  // Coalesce adjacent spans with identical visual style/tooltip to minimize DOM boundaries in WebKit.
  const runs: Array<{ text: string; className?: string; tooltip?: string }> = [];
  for (const tok of tokens) {
    if (!tok.text) continue;
    const className = getClassName(tok);
    const tooltip = className ? getTooltip(tok) : undefined;
    const prev = runs[runs.length - 1];
    if (prev && prev.className === className && prev.tooltip === tooltip) {
      prev.text += tok.text;
    } else {
      runs.push({ text: tok.text, className, tooltip });
    }
  }

  return runs.map((run, idx) => {
    const safeText = buildSafariSafeTokenText(runs, idx);
    if (!run.className) {
      return <React.Fragment key={idx}>{safeText}</React.Fragment>;
    }
    return (
      <span key={idx} className={run.className} title={run.tooltip}>
        {safeText}
      </span>
    );
  });
}

/**
 * Main Tajweed renderer supporting 100% spelling-exact Uthmani script + approved Tajweed colors
 * and synchronized word-by-word active highlighting.
 */
export function renderTajweedText(
  rawText: string,
  isTajweedActive: boolean,
  onWordClick?: (word: string) => void,
  activeWordIndex?: number,
  tajweedText?: string,
  lang: 'ar' | 'en' = 'ar'
): React.ReactNode {
  if (!isTajweedActive) {
    const words = rawText.trim().split(/\s+/);
    const hasWordClick = typeof onWordClick === 'function';
    return (
      <span>
        {words.map((word, wIdx) => {
          const isCurrentActiveWord = activeWordIndex !== undefined && activeWordIndex === wIdx;
          return (
            <React.Fragment key={wIdx}>
              <span
                onClick={hasWordClick ? () => onWordClick(word) : undefined}
                data-active-word={isCurrentActiveWord ? 'true' : undefined}
                className={`transition-colors duration-75 rounded px-0.5 ${
                  hasWordClick ? 'cursor-pointer ' : ''
                }${
                  isCurrentActiveWord
                    ? 'bg-emerald-500/35 text-emerald-100 ring-1 ring-emerald-400 shadow-sm'
                    : hasWordClick
                    ? 'hover:bg-emerald-500/10'
                    : ''
                }`}
              >
                {word}
              </span>
              {wIdx < words.length - 1 && ' '}
            </React.Fragment>
          );
        })}
      </span>
    );
  }

  let parsedWords: TajweedToken[][];
  if (tajweedText && tajweedText.includes('[')) {
    parsedWords = alignUthmaniWithTajweed(rawText, tajweedText);
  } else {
    const rawWords = rawText.trim().split(/\s+/);
    parsedWords = rawWords.map((word, idx) =>
      parseWordTajweed(word, idx === 0, idx === rawWords.length - 1)
    );
  }

  const hasWordClick = typeof onWordClick === 'function';

  return (
    <span onCopy={copyTextWithoutZwjHandler}>
      {parsedWords.map((wordTokens, wIdx) => {
        const isCurrentActiveWord = activeWordIndex !== undefined && activeWordIndex === wIdx;
        const wholeWordText = wordTokens.map((t) => t.text).join('');

        return (
          <React.Fragment key={wIdx}>
            <span
              onClick={hasWordClick ? () => onWordClick(stripZwj(wholeWordText)) : undefined}
              data-active-word={isCurrentActiveWord ? 'true' : undefined}
              className={`transition-colors duration-75 rounded px-0.5 ${
                hasWordClick ? 'cursor-pointer ' : ''
              }${
                isCurrentActiveWord
                  ? 'bg-emerald-500/35 text-emerald-100 ring-1 ring-emerald-400 shadow-sm'
                  : hasWordClick
                  ? 'hover:bg-emerald-500/10'
                  : ''
              }`}
            >
              {renderSafariSafeWordTokens(wordTokens, { lang })}
            </span>
            {wIdx < parsedWords.length - 1 && ' '}
          </React.Fragment>
        );
      })}
    </span>
  );
}
