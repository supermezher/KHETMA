import { evaluateRecitationAgainstAyah } from '../utils/recitationMatcher';
import { getSpokenWordRawIndices } from '../utils/tajweedParser';
import type { KidsSubmissionAutoEval } from './kidsCircleStore';
import { TranscribeAudioResult, transcribeQuranRecitationAudio } from './recitationTranscribe';

export function extractBase64FromAudioDataUrl(dataUrl: string): { mimeType: string; audioBase64: string } | null {
  const match = /^data:(audio\/[^;,]+)[^,]*;base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl.trim());
  if (!match) return null;
  return {
    mimeType: match[1],
    audioBase64: match[2],
  };
}

export async function evaluateKidSubmissionAudio(params: {
  audioDataUrl: string;
  mimeType?: string;
  expectedAyahText: string;
  transcribeAudio?: (input: {
    audioBase64: unknown;
    mimeType: unknown;
  }) => Promise<TranscribeAudioResult>;
}): Promise<KidsSubmissionAutoEval> {
  const now = new Date().toISOString();
  const cleanExpected = params.expectedAyahText.trim().slice(0, 1500);
  if (!cleanExpected) {
    return {
      status: 'unavailable',
      transcript: '',
      accuracyPercent: 0,
      matchedCount: 0,
      totalExpectedWords: 0,
      missedWords: [],
      isLikelyComplete: false,
      evaluatedAt: now,
      note: 'لم يُرفق نص الآية للمقارنة الآلية.',
    };
  }

  const parsed = extractBase64FromAudioDataUrl(params.audioDataUrl);
  if (!parsed) {
    return {
      status: 'unavailable',
      transcript: '',
      accuracyPercent: 0,
      matchedCount: 0,
      totalExpectedWords: 0,
      missedWords: [],
      isLikelyComplete: false,
      evaluatedAt: now,
      note: 'تعذر قراءة بيانات التسجيل الصوتي.',
    };
  }

  const transcribeFn = params.transcribeAudio ?? transcribeQuranRecitationAudio;
  const transcribeResult = await transcribeFn({
    audioBase64: parsed.audioBase64,
    mimeType: params.mimeType || parsed.mimeType,
  });

  if (!transcribeResult.ok) {
    return {
      status: 'unavailable',
      transcript: '',
      accuracyPercent: 0,
      matchedCount: 0,
      totalExpectedWords: 0,
      missedWords: [],
      isLikelyComplete: false,
      evaluatedAt: now,
      note: transcribeResult.error,
    };
  }

  const words = cleanExpected.split(/\s+/).filter(Boolean);
  const evalResult = evaluateRecitationAgainstAyah(words, transcribeResult.transcript);
  const matchedSet = new Set(evalResult.matchedRawIndices);
  const spokenIndices = getSpokenWordRawIndices(words);
  const missedWords = spokenIndices
    .filter((idx) => !matchedSet.has(idx))
    .map((idx) => words[idx])
    .filter(Boolean)
    .slice(0, 40);

  return {
    status: 'evaluated',
    transcript: transcribeResult.transcript.slice(0, 1200),
    accuracyPercent: evalResult.accuracyPercent,
    matchedCount: evalResult.matchedCount,
    totalExpectedWords: evalResult.totalExpectedSpokenWords,
    missedWords,
    isLikelyComplete:
      evalResult.isComplete ||
      (evalResult.totalExpectedSpokenWords >= 4 && evalResult.accuracyPercent >= 85),
    evaluatedAt: now,
  };
}
