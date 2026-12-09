import { normalizeArabicText } from './arabicNormalize';
import { getSpokenWordRawIndices } from './tajweedParser';

export interface SpeechRecognitionLikeEvent {
  resultIndex: number;
  results: ArrayLike<{
    isFinal: boolean;
    length: number;
    [index: number]: { transcript: string; confidence?: number };
  }>;
}

export interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives?: number;
  onresult: ((event: SpeechRecognitionLikeEvent) => void) | null;
  onerror: ((event: { error?: string }) => void) | null;
  onend: (() => void) | null;
  onsoundstart?: (() => void) | null;
  onsoundend?: (() => void) | null;
  onspeechstart?: (() => void) | null;
  onspeechend?: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort?: () => void;
}

export type SpeechRecognitionConstructorLike = new () => SpeechRecognitionLike;

export function getSpeechRecognitionConstructor(): SpeechRecognitionConstructorLike | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionConstructorLike;
    webkitSpeechRecognition?: SpeechRecognitionConstructorLike;
  };
  return win.SpeechRecognition || win.webkitSpeechRecognition || null;
}

// Common Uthmani -> modern Arabic normalization map (keeps matching crisp without false positives)
const UTHMANI_SPECIAL_WORD_MAP: Record<string, string> = {
  الصلوه: 'الصلاه',
  صلوه: 'صلاه',
  الزكوه: 'الزكاه',
  زكوه: 'زكاه',
  الحيوه: 'الحياه',
  حيوه: 'حياه',
  مشكوه: 'مشكاه',
  الربوا: 'الربا',
  الغدوه: 'الغداه',
  النجوه: 'النجاه',
  منوه: 'مناه',
  السموت: 'السماوات',
  سموت: 'سماوات',
  اوليك: 'اولئك',
  هاولا: 'هؤلاء',
  يايها: 'ياايها',
};

// Known Uthmani / modern Arabic alias variants (keeps true orthographic variants while rejecting wrong words)
const UTHMANI_VARIANT_ALIASES: Record<string, string[]> = {
  الرحمن: ['الرحمان'],
  الصلوه: ['الصلاه', 'الصلواه'],
  صلوه: ['صلاه', 'صلواه'],
  الزكوه: ['الزكاه', 'الزكواه'],
  زكوه: ['زكاه', 'زكواه'],
  الحيوه: ['الحياه', 'الحيواه'],
  حيوه: ['حياه', 'حيواه'],
  اوليك: ['اولئك', 'اولائك'],
  هاولا: ['هؤلاء', 'هولاء', 'هاولاء'],
  يايها: ['ياايها'],
  داود: ['داوود'],
  التوريه: ['التوراه'],
  لشيء: ['لشاي', 'لشي'],
  شيء: ['شي'],
  اولوا: ['اولو'],
  بنوا: ['بنو'],
  تتلوا: ['تتلو'],
  يدعوا: ['يدعو'],
  نبلوا: ['نبلو'],
  يمحوا: ['يمحو'],
  يرجوا: ['يرجو'],
  يلقوا: ['يلقو'],
  ينجوا: ['ينجو'],
  تبوا: ['تبو'],
  جاو: ['جاءوا', 'جاوا'],
  باو: ['باءوا', 'باوا'],
  فاو: ['فاءوا', 'فاوا'],
};

// Phonetically close Arabic consonant groups occasionally confused by MSA SpeechRecognition
const PHONETIC_CONFUSION_GROUPS: readonly (readonly string[])[] = [
  ['س', 'ص'],
  ['ذ', 'ز', 'ظ'],
];

// Common Quranic Idgham / merged-particle spellings (Mushaf 2 words <-> ASR 1 merged word)
const MERGED_MUSHAF_PAIR_ASSIMILATIONS: Record<string, string[]> = {
  'ان+لا': ['الا'],
  'ان+لم': ['الم'],
  'ان+لن': ['الن'],
  'ان+ما': ['اما'],
  'من+ما': ['مما'],
  'عن+ما': ['عما'],
  'من+من': ['ممن'],
  'عن+من': ['عمن'],
  'ام+من': ['امن'],
};

const ISTIADHA_TOKENS = ['اعوذ', 'بالله', 'من', 'الشيطان', 'الرجيم'] as const;
const BISMILLAH_TOKENS = ['بسم', 'الله', 'الرحمن', 'الرحيم'] as const;

/**
 * Strips Quranic pause marks, tashkeel, tatweel, and normalizes Alef/Hamza/Taa/Yaa forms
 * so Uthmani Mushaf words compare reliably against modern Arabic ASR transcripts.
 */
export function normalizeQuranWordForMatch(word: string): string {
  const base = normalizeArabicText(word)
    .replace(/\s+/g, '')
    .replace(/ء/g, '');
  if (!base) return '';
  return UTHMANI_SPECIAL_WORD_MAP[base] || base;
}

/**
 * Generates legitimate orthographic variants for an Uthmani expected word:
 * - Standard stripped normalized form (e.g. الرحمن, ذلك, هذا)
 * - Exact dagger-Alef / small-Waw / small-Yeh expansion ONLY at positions marked in Uthmani text
 *   (e.g. مَـٰلِكِ -> مالك, ٱلْكِتَـٰبُ -> الكتاب, دَاوُۥدَ -> داوود), so words WITHOUT dagger alef
 *   like مَلِكِ or كُتُبٌ never falsely match مالك or كتاب!
 * - Silent plural Alef ending (`وا` -> `و`) when ASR omits silent final alef.
 */
function buildExpectedWordVariants(expectedWord: string): string[] {
  const variants = new Set<string>();
  const base = normalizeQuranWordForMatch(expectedWord);
  if (base) variants.add(base);

  const expandedRaw = expectedWord
    .replace(/\u0670/g, 'ا')
    .replace(/\u06E5/g, 'و')
    .replace(/\u06E7/g, 'ي');
  if (expandedRaw !== expectedWord) {
    const expanded = normalizeQuranWordForMatch(expandedRaw);
    if (expanded) variants.add(expanded);
  }

  // Known Uthmani alias table
  const rawCollapsed = normalizeArabicText(expectedWord).replace(/\s+/g, '').replace(/ء/g, '');
  for (const key of [rawCollapsed, base]) {
    const aliases = UTHMANI_VARIANT_ALIASES[key];
    if (aliases) {
      for (const alias of aliases) {
        const normAlias = normalizeQuranWordForMatch(alias);
        if (normAlias) variants.add(normAlias);
      }
    }
  }

  // Plural silent final Alef (`وا` + optional Uthmani small rounded zero U+06DF -> `و`)
  if (base.length >= 4 && base.endsWith('وا')) {
    variants.add(base.slice(0, -1));
  }

  return Array.from(variants);
}

function areCharsInSamePhoneticGroup(a: string, b: string): boolean {
  for (const group of PHONETIC_CONFUSION_GROUPS) {
    if (group.includes(a) && group.includes(b)) {
      return true;
    }
  }
  return false;
}

/**
 * Strictly checks whether two equal-length words (>= 4 chars) differ by at most ONE
 * known MSA acoustic sibilant/interdental substitution (e.g. ص/س or ذ/ز/ظ).
 * Prevents false positives on Quranic Mutashabihat like عليكم/عليهم, منهم/عنهم, يعملون/تعملون, انتم/انهم.
 */
function isPhoneticallySafeNearMatch(expectedVariant: string, spoken: string): boolean {
  if (expectedVariant.length !== spoken.length || expectedVariant.length < 4) {
    return false;
  }
  let diffs = 0;
  for (let i = 0; i < expectedVariant.length; i++) {
    const a = expectedVariant[i];
    const b = spoken[i];
    if (a === b) continue;
    if (!areCharsInSamePhoneticGroup(a, b)) {
      return false;
    }
    diffs += 1;
    if (diffs > 1) return false;
  }
  return diffs === 1;
}

export function areRecitedWordsEquivalent(expectedWord: string, spokenWord: string): boolean {
  const spk = normalizeQuranWordForMatch(spokenWord);
  if (!spk) return false;

  const expectedVariants = buildExpectedWordVariants(expectedWord);
  if (expectedVariants.length === 0) return false;

  for (const variant of expectedVariants) {
    if (variant === spk) return true;
  }

  for (const variant of expectedVariants) {
    if (isPhoneticallySafeNearMatch(variant, spk)) return true;
  }

  return false;
}

function areMergedExpectedPairEquivalent(
  expectedWord1: string,
  expectedWord2: string,
  spokenWord: string
): boolean {
  const spk = normalizeQuranWordForMatch(spokenWord);
  if (!spk) return false;

  const variants1 = buildExpectedWordVariants(expectedWord1);
  const variants2 = buildExpectedWordVariants(expectedWord2);

  for (const v1 of variants1) {
    for (const v2 of variants2) {
      if (v1 + v2 === spk) return true;
      const assimilated = MERGED_MUSHAF_PAIR_ASSIMILATIONS[`${v1}+${v2}`];
      if (assimilated && assimilated.includes(spk)) {
        return true;
      }
    }
  }

  return false;
}

function startsWithTokenSequence(tokens: string[], prefix: readonly string[]): boolean {
  if (tokens.length < prefix.length) return false;
  for (let i = 0; i < prefix.length; i++) {
    if (tokens[i] !== prefix[i]) return false;
  }
  return true;
}

export function tokenizeRecitedTranscript(transcript: string): string[] {
  return normalizeArabicText(transcript)
    .split(/\s+/)
    .map((t) => normalizeQuranWordForMatch(t))
    .filter(Boolean);
}

export interface RecitationEvaluationResult {
  matchedRawIndices: number[];
  spokenTokenCount: number;
  consumedTokenCount: number;
  totalExpectedSpokenWords: number;
  matchedCount: number;
  accuracyPercent: number;
  nextExpectedRawIndex: number | null;
  isComplete: boolean;
}

/**
 * Progressively aligns a live Arabic spoken transcript against an Ayah's words.
 * - Strips optional leading Isti'adha / Bismillah unless the Ayah itself begins with them.
 * - Supports look-ahead up to 2 skipped words plus 2-to-1 and 1-to-2 compound splits.
 * - Recovers earlier unmatched gaps if the reciter repeats/corrects a missed word.
 */
export function evaluateRecitationAgainstAyah(
  expectedWords: string[],
  spokenTranscript: string
): RecitationEvaluationResult {
  const spokenRawIndices = getSpokenWordRawIndices(expectedWords);
  const totalExpectedSpokenWords = spokenRawIndices.length;

  const rawSpokenTokens = tokenizeRecitedTranscript(spokenTranscript);

  if (totalExpectedSpokenWords === 0) {
    return {
      matchedRawIndices: [],
      spokenTokenCount: rawSpokenTokens.length,
      consumedTokenCount: 0,
      totalExpectedSpokenWords: 0,
      matchedCount: 0,
      accuracyPercent: 0,
      nextExpectedRawIndex: null,
      isComplete: false,
    };
  }

  // Strip optional leading Isti'adha and Bismillah when the target Ayah doesn't start with them
  let leadingOffset = 0;
  const firstExpectedVariants = buildExpectedWordVariants(expectedWords[spokenRawIndices[0]]);

  if (
    startsWithTokenSequence(rawSpokenTokens, ISTIADHA_TOKENS) &&
    !firstExpectedVariants.includes('اعوذ')
  ) {
    leadingOffset += ISTIADHA_TOKENS.length;
  }

  const afterIstiadha = rawSpokenTokens.slice(leadingOffset);
  if (
    startsWithTokenSequence(afterIstiadha, BISMILLAH_TOKENS) &&
    !firstExpectedVariants.includes('بسم')
  ) {
    leadingOffset += BISMILLAH_TOKENS.length;
  }

  const spokenTokens = rawSpokenTokens.slice(leadingOffset);

  const matchedPositions = new Set<number>();
  let cursor = 0;
  let lastConsumedRelativeIdx = 0;

  for (let tIdx = 0; tIdx < spokenTokens.length && matchedPositions.size < totalExpectedSpokenWords; tIdx++) {
    const spokenToken = spokenTokens[tIdx];
    const maxLookahead = Math.min(totalExpectedSpokenWords - 1, cursor + 2);

    let matchedAt = -1;
    let matchedSpan = 1;

    // 1) Forward pass: 1 spoken token -> 1 expected word
    for (let pos = cursor; pos <= maxLookahead; pos++) {
      if (matchedPositions.has(pos)) continue;
      const rawIdx = spokenRawIndices[pos];
      if (areRecitedWordsEquivalent(expectedWords[rawIdx], spokenToken)) {
        matchedAt = pos;
        break;
      }
    }

    // 2) Forward pass: 2 spoken tokens merged -> 1 expected word (e.g. "يا ايها" -> "يأيهـا")
    if (matchedAt === -1 && tIdx + 1 < spokenTokens.length) {
      const mergedToken = spokenToken + spokenTokens[tIdx + 1];
      for (let pos = cursor; pos <= maxLookahead; pos++) {
        if (matchedPositions.has(pos)) continue;
        const rawIdx = spokenRawIndices[pos];
        if (areRecitedWordsEquivalent(expectedWords[rawIdx], mergedToken)) {
          matchedAt = pos;
          tIdx += 1;
          break;
        }
      }
    }

    // 3) Forward pass: 1 spoken token -> 2 adjacent expected words (e.g. "فيما" -> "فى ما", "الا" -> "ان لا")
    if (matchedAt === -1) {
      for (let pos = cursor; pos < maxLookahead; pos++) {
        if (matchedPositions.has(pos) || matchedPositions.has(pos + 1)) continue;
        const rawIdx1 = spokenRawIndices[pos];
        const rawIdx2 = spokenRawIndices[pos + 1];
        if (areMergedExpectedPairEquivalent(expectedWords[rawIdx1], expectedWords[rawIdx2], spokenToken)) {
          matchedAt = pos;
          matchedSpan = 2;
          break;
        }
      }
    }

    if (matchedAt !== -1) {
      for (let offset = 0; offset < matchedSpan; offset++) {
        matchedPositions.add(matchedAt + offset);
      }
      cursor = Math.max(cursor, matchedAt + matchedSpan);
      lastConsumedRelativeIdx = tIdx + 1;
      continue;
    }

    // 4) Backtrack gap recovery: recover missed/skipped earlier words without rewinding `cursor`
    let gapMatchedAt = -1;
    let gapMatchedSpan = 1;

    for (let pos = 0; pos < cursor; pos++) {
      if (matchedPositions.has(pos)) continue;
      const rawIdx = spokenRawIndices[pos];
      if (areRecitedWordsEquivalent(expectedWords[rawIdx], spokenToken)) {
        gapMatchedAt = pos;
        break;
      }
    }

    if (gapMatchedAt === -1 && tIdx + 1 < spokenTokens.length) {
      const mergedToken = spokenToken + spokenTokens[tIdx + 1];
      for (let pos = 0; pos < cursor; pos++) {
        if (matchedPositions.has(pos)) continue;
        const rawIdx = spokenRawIndices[pos];
        if (areRecitedWordsEquivalent(expectedWords[rawIdx], mergedToken)) {
          gapMatchedAt = pos;
          tIdx += 1;
          break;
        }
      }
    }

    if (gapMatchedAt === -1) {
      for (let pos = 0; pos < cursor - 1; pos++) {
        if (matchedPositions.has(pos) || matchedPositions.has(pos + 1)) continue;
        const rawIdx1 = spokenRawIndices[pos];
        const rawIdx2 = spokenRawIndices[pos + 1];
        if (areMergedExpectedPairEquivalent(expectedWords[rawIdx1], expectedWords[rawIdx2], spokenToken)) {
          gapMatchedAt = pos;
          gapMatchedSpan = 2;
          break;
        }
      }
    }

    if (gapMatchedAt !== -1) {
      for (let offset = 0; offset < gapMatchedSpan; offset++) {
        matchedPositions.add(gapMatchedAt + offset);
      }
      lastConsumedRelativeIdx = tIdx + 1;
    }
  }

  const matchedRawIndices = Array.from(matchedPositions)
    .sort((a, b) => a - b)
    .map((pos) => spokenRawIndices[pos]);

  let nextExpectedRawIndex: number | null = null;
  for (let pos = 0; pos < totalExpectedSpokenWords; pos++) {
    if (!matchedPositions.has(pos)) {
      nextExpectedRawIndex = spokenRawIndices[pos];
      break;
    }
  }

  const matchedCount = matchedRawIndices.length;
  const accuracyPercent = Math.round((matchedCount / totalExpectedSpokenWords) * 100);
  const consumedTokenCount =
    lastConsumedRelativeIdx > 0 ? leadingOffset + lastConsumedRelativeIdx : 0;

  return {
    matchedRawIndices,
    spokenTokenCount: spokenTokens.length,
    consumedTokenCount,
    totalExpectedSpokenWords,
    matchedCount,
    accuracyPercent,
    nextExpectedRawIndex,
    isComplete: matchedCount >= totalExpectedSpokenWords,
  };
}
