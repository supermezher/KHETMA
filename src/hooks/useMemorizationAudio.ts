import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Ayah, sanitizeAyahText } from '../data/quranService';
import { RECITERS_LIST } from '../data/reciters';
import {
  areAyahRefsCached,
  cacheAyahRefsBatch,
} from '../utils/audioOfflineCache';
import {
  buildMemorizationAudioRefs,
  formatMemorizationCacheNotice,
} from '../utils/phase9Helpers';
import {
  RecitationEvaluationResult,
  evaluateRecitationAgainstAyah,
  tokenizeRecitedTranscript,
} from '../utils/recitationMatcher';
import {
  VoiceRecitationSessionHandle,
  isSmartVoiceSupported,
  startVoiceRecitationSession,
} from '../utils/voiceRecitationSession';
import { useLanguage } from '../utils/i18n';

export interface UseMemorizationAudioOptions {
  surahNumber: number;
  activeAyahList: Ayah[];
  currentAyah: Ayah | null;
  words: string[];
  isFullPage: boolean;
  isPlayingAudio: boolean;
  reciterName?: string;
  reciterServerKey?: string;
  onPauseAudio?: () => void;
  onFocusAyah?: (ayahNum: number) => void;
  setCurrentIdx: (nextIdx: number) => void;
  setRevealedWordIndices: React.Dispatch<React.SetStateAction<Set<number>>>;
  setPageRevealedMap: React.Dispatch<React.SetStateAction<Record<number, Set<number>>>>;
  clearPendingAdvanceTimers: () => void;
}

export function useMemorizationAudio({
  surahNumber,
  activeAyahList,
  currentAyah,
  words,
  isFullPage,
  isPlayingAudio,
  reciterName,
  reciterServerKey,
  onPauseAudio,
  onFocusAyah,
  setCurrentIdx,
  setRevealedWordIndices,
  setPageRevealedMap,
  clearPendingAdvanceTimers,
}: UseMemorizationAudioOptions) {
  const { isEnglish, t } = useLanguage();

  const activeAyahListRef = useRef<Ayah[]>(activeAyahList);
  activeAyahListRef.current = activeAyahList;
  const surahNumberRef = useRef<number>(surahNumber);
  surahNumberRef.current = surahNumber;

  // Self-Recitation Local Mic Recording state
  const [isMicSupported] = useState<boolean>(
    () =>
      typeof window !== 'undefined' &&
      typeof navigator !== 'undefined' &&
      Boolean(navigator.mediaDevices?.getUserMedia) &&
      typeof MediaRecorder !== 'undefined'
  );
  const [isRecording, setIsRecording] = useState<boolean>(false);
  const [activeMediaStream, setActiveMediaStream] = useState<MediaStream | null>(null);
  const [recordedAudioUrl, setRecordedAudioUrl] = useState<string | null>(null);
  const [isPlayingSelfRec, setIsPlayingSelfRec] = useState<boolean>(false);
  const [micError, setMicError] = useState<string | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const recordingChunksRef = useRef<Blob[]>([]);
  const selfAudioRef = useRef<HTMLAudioElement | null>(null);
  const recordedUrlRef = useRef<string | null>(null);

  // Live Smart Voice Tasmie (Web Speech Recognition + cross-browser Mic Transcription fallback)
  const [isSpeechSupported] = useState<boolean>(() => isSmartVoiceSupported());
  const [isVoiceChecking, setIsVoiceChecking] = useState<boolean>(false);
  const [isAnalyzingVoice, setIsAnalyzingVoice] = useState<boolean>(false);
  const [isSpeechDetected, setIsSpeechDetected] = useState<boolean>(false);
  const [voiceMediaStream, setVoiceMediaStream] = useState<MediaStream | null>(null);
  const [voiceTranscript, setVoiceTranscript] = useState<string>('');
  const [voiceEval, setVoiceEval] = useState<RecitationEvaluationResult | null>(null);
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const [voiceInterimMap, setVoiceInterimMap] = useState<Record<number, Set<number>>>({});
  const voiceSessionRef = useRef<VoiceRecitationSessionHandle | null>(null);
  const consumedTokenOffsetRef = useRef<number>(0);
  const speechContextRef = useRef<{
    ayahNumber: number;
    words: string[];
    isFullPage: boolean;
  }>({ ayahNumber: 1, words: [], isFullPage: false });

  useEffect(() => {
    speechContextRef.current = {
      ayahNumber: currentAyah?.numberInSurah ?? 1,
      words,
      isFullPage,
    };
  }, [currentAyah?.numberInSurah, words, isFullPage]);

  // Offline range audio caching
  const activeReciterServerKey = reciterServerKey || RECITERS_LIST[0].serverKey;
  const memorizationAudioRefs = useMemo(
    () => buildMemorizationAudioRefs(surahNumber, activeAyahList),
    [surahNumber, activeAyahList]
  );
  const [isRangeAudioCached, setIsRangeAudioCached] = useState<boolean>(false);
  const [isCachingRangeAudio, setIsCachingRangeAudio] = useState<boolean>(false);
  const [rangeCacheProgress, setRangeCacheProgress] = useState<{
    completed: number;
    total: number;
  } | null>(null);
  const [rangeCacheNotice, setRangeCacheNotice] = useState<{
    tone: 'ok' | 'err';
    text: string;
  } | null>(null);
  const rangeCacheAbortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    let cancelled = false;
    rangeCacheAbortRef.current?.abort();
    rangeCacheAbortRef.current = null;
    setIsCachingRangeAudio(false);
    setRangeCacheProgress(null);

    if (memorizationAudioRefs.length === 0) {
      setIsRangeAudioCached(false);
      return;
    }

    areAyahRefsCached(activeReciterServerKey, memorizationAudioRefs)
      .then((cached) => {
        if (!cancelled) setIsRangeAudioCached(cached);
      })
      .catch(() => {
        if (!cancelled) setIsRangeAudioCached(false);
      });

    return () => {
      cancelled = true;
    };
  }, [activeReciterServerKey, memorizationAudioRefs]);

  useEffect(() => {
    return () => {
      rangeCacheAbortRef.current?.abort();
    };
  }, []);

  const handleToggleCacheRangeAudio = async () => {
    if (isCachingRangeAudio) {
      rangeCacheAbortRef.current?.abort();
      return;
    }
    if (memorizationAudioRefs.length === 0) return;

    const controller = new AbortController();
    rangeCacheAbortRef.current = controller;
    setIsCachingRangeAudio(true);
    setRangeCacheNotice(null);
    setRangeCacheProgress({ completed: 0, total: memorizationAudioRefs.length });

    try {
      const res = await cacheAyahRefsBatch(activeReciterServerKey, memorizationAudioRefs, {
        signal: controller.signal,
        onProgress: (completed, total) => setRangeCacheProgress({ completed, total }),
      });

      const label = reciterName || t('القارئ المحدد', 'selected reciter');
      const notice = formatMemorizationCacheNotice(res, label, isEnglish);
      setRangeCacheNotice(notice);
      if (!res.aborted && res.failed === 0) {
        setIsRangeAudioCached(true);
      }
    } catch {
      setRangeCacheNotice({
        tone: 'err',
        text: t(
          'تعذر تحميل الصوتيات حالياً؛ يرجى التحقق من اتصال الإنترنت.',
          'Unable to download audio right now; please check your connection.'
        ),
      });
    } finally {
      if (rangeCacheAbortRef.current === controller) {
        rangeCacheAbortRef.current = null;
      }
      setIsCachingRangeAudio(false);
      setRangeCacheProgress(null);
    }
  };

  const stopVoiceCheck = useCallback((clearResults = false) => {
    consumedTokenOffsetRef.current = 0;
    if (voiceSessionRef.current) {
      const session = voiceSessionRef.current;
      voiceSessionRef.current = null;
      session.stop(clearResults);
    }
    if (clearResults) {
      setIsVoiceChecking(false);
      setIsAnalyzingVoice(false);
      setIsSpeechDetected(false);
      setVoiceMediaStream(null);
      setVoiceInterimMap({});
      setVoiceTranscript('');
      setVoiceEval(null);
      setVoiceError(null);
    }
  }, []);

  const cleanupRecordingResources = useCallback(
    (clearAudioUrl = true) => {
      stopVoiceCheck(clearAudioUrl);
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        try {
          mediaRecorderRef.current.stop();
        } catch {
          // Ignore already-stopped recorder
        }
      }
      mediaRecorderRef.current = null;
      if (mediaStreamRef.current) {
        mediaStreamRef.current.getTracks().forEach((track) => track.stop());
        mediaStreamRef.current = null;
      }
      setActiveMediaStream(null);
      setIsRecording(false);
      if (clearAudioUrl) {
        if (selfAudioRef.current) {
          selfAudioRef.current.pause();
        }
        setIsPlayingSelfRec(false);
        if (recordedUrlRef.current) {
          URL.revokeObjectURL(recordedUrlRef.current);
          recordedUrlRef.current = null;
        }
        setRecordedAudioUrl(null);
      }
    },
    [stopVoiceCheck]
  );

  const handleToggleVoiceCheck = () => {
    if (isVoiceChecking) {
      stopVoiceCheck(false);
      return;
    }

    if (!isSmartVoiceSupported() || !currentAyah) {
      setVoiceError(
        t(
          'المتصفح الحالي لا يدعم التسميع الصوتي المباشر؛ يمكنك استخدام زر «سجّل تسميعك وقارن».',
          'Live voice check is not supported in this browser; use "Record & Compare" instead.'
        )
      );
      return;
    }

    clearPendingAdvanceTimers();
    if (isPlayingAudio) onPauseAudio?.();
    cleanupRecordingResources(true);
    consumedTokenOffsetRef.current = 0;
    setVoiceError(null);
    setVoiceTranscript('');
    setVoiceEval(null);
    setVoiceInterimMap({});
    setIsSpeechDetected(false);
    setIsAnalyzingVoice(false);
    setVoiceMediaStream(null);
    setIsVoiceChecking(true);

    const session = startVoiceRecitationSession({
      isEnglish,
      onAnalyzingChange: (analyzing) => setIsAnalyzingVoice(analyzing),
      onSpeechDetected: (detected) => setIsSpeechDetected(detected),
      onMediaStream: (stream) => setVoiceMediaStream(stream),
      onTranscript: ({ liveTranscript, finalTranscript, isFinalSnapshot }) => {
        const allTokens = tokenizeRecitedTranscript(liveTranscript);
        const finalTokens = tokenizeRecitedTranscript(
          isFinalSnapshot ? liveTranscript : finalTranscript
        );

        const commitMatchedForAyah = (
          ayahNum: number,
          isFullPageCtx: boolean,
          committedIndices: number[],
          interimIndices: number[]
        ) => {
          if (committedIndices.length > 0) {
            if (isFullPageCtx) {
              setPageRevealedMap((prev) => {
                const nextSet = new Set(prev[ayahNum] ?? []);
                committedIndices.forEach((idx) => nextSet.add(idx));
                return { ...prev, [ayahNum]: nextSet };
              });
            } else {
              setRevealedWordIndices((prev) => {
                const nextSet = new Set(prev);
                committedIndices.forEach((idx) => nextSet.add(idx));
                return nextSet;
              });
            }
          }

          const committedSet = new Set(committedIndices);
          const interimOnly = interimIndices.filter((idx) => !committedSet.has(idx));
          setVoiceInterimMap((prev) => {
            if (interimOnly.length === 0) {
              if (!prev[ayahNum]) return prev;
              const next = { ...prev };
              delete next[ayahNum];
              return next;
            }
            return { ...prev, [ayahNum]: new Set(interimOnly) };
          });
        };

        let ctx = speechContextRef.current;
        let currentEval: RecitationEvaluationResult | null = null;
        let displayTranscript = '';

        // Bounded loop allows seamless multi-ayah advancement in Full Page mode even if two short ayahs finish together
        for (let step = 0; step < 5; step++) {
          const activeAllTokens = allTokens.slice(consumedTokenOffsetRef.current);
          const activeFinalTokens =
            finalTokens.length > consumedTokenOffsetRef.current
              ? finalTokens.slice(consumedTokenOffsetRef.current)
              : [];

          displayTranscript = activeAllTokens.join(' ');
          const liveResult = evaluateRecitationAgainstAyah(ctx.words, displayTranscript);
          const finalResult = evaluateRecitationAgainstAyah(
            ctx.words,
            activeFinalTokens.join(' ')
          );
          currentEval = liveResult;

          if (liveResult.isComplete) {
            commitMatchedForAyah(ctx.ayahNumber, ctx.isFullPage, liveResult.matchedRawIndices, []);

            if (ctx.isFullPage) {
              const ayahList = activeAyahListRef.current;
              const currentPos = ayahList.findIndex((a) => a.numberInSurah === ctx.ayahNumber);
              if (currentPos !== -1 && currentPos + 1 < ayahList.length) {
                const nextAyah = ayahList[currentPos + 1];
                const nextClean = sanitizeAyahText(
                  nextAyah.text,
                  surahNumberRef.current,
                  nextAyah.numberInSurah
                );
                const nextWords = nextClean.trim() ? nextClean.trim().split(/\s+/) : [];
                const consumedNow =
                  liveResult.consumedTokenCount > 0
                    ? liveResult.consumedTokenCount
                    : activeAllTokens.length;
                consumedTokenOffsetRef.current += consumedNow;

                ctx = {
                  ayahNumber: nextAyah.numberInSurah,
                  words: nextWords,
                  isFullPage: true,
                };
                speechContextRef.current = ctx;
                setCurrentIdx(currentPos + 1);
                onFocusAyah?.(nextAyah.numberInSurah);

                if (consumedTokenOffsetRef.current < allTokens.length) {
                  continue;
                }
                displayTranscript = '';
                currentEval = evaluateRecitationAgainstAyah(nextWords, '');
                break;
              }
            }

            // Completed single ayah OR final ayah of the full page
            setVoiceTranscript(displayTranscript);
            setVoiceEval(currentEval);
            if (voiceSessionRef.current) {
              const activeSession = voiceSessionRef.current;
              voiceSessionRef.current = null;
              activeSession.completeAndStop();
            }
            return;
          }

          // Not complete yet: commit finalized matches permanently, preview interim ones reversibly
          commitMatchedForAyah(
            ctx.ayahNumber,
            ctx.isFullPage,
            finalResult.matchedRawIndices,
            liveResult.matchedRawIndices
          );
          break;
        }

        setVoiceTranscript(displayTranscript);
        if (currentEval) {
          setVoiceEval(currentEval);
        }
      },
      onError: (msg) => {
        setVoiceError(msg);
      },
      onEnd: () => {
        voiceSessionRef.current = null;
        setIsVoiceChecking(false);
        setIsAnalyzingVoice(false);
        setIsSpeechDetected(false);
        setVoiceMediaStream(null);
        setVoiceInterimMap({});
      },
    });

    voiceSessionRef.current = session;
  };

  const handleToggleSelfRecording = async () => {
    if (isRecording) {
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        mediaRecorderRef.current.stop();
      }
      return;
    }

    if (!isMicSupported) {
      setMicError(
        t(
          'المتصفح الحالي لا يدعم التسجيل الصوتي المحلي.',
          'Local audio recording is not supported in this browser.'
        )
      );
      return;
    }

    try {
      clearPendingAdvanceTimers();
      if (isPlayingAudio) onPauseAudio?.();
      cleanupRecordingResources(true);
      setMicError(null);

      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaStreamRef.current = stream;
      setActiveMediaStream(stream);
      recordingChunksRef.current = [];

      const recorder = new MediaRecorder(stream);
      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) {
          recordingChunksRef.current.push(event.data);
        }
      };

      recorder.onstop = () => {
        if (mediaStreamRef.current) {
          mediaStreamRef.current.getTracks().forEach((tr) => tr.stop());
          mediaStreamRef.current = null;
        }
        setActiveMediaStream(null);
        setIsRecording(false);
        const chunks = recordingChunksRef.current;
        if (chunks.length > 0) {
          const blob = new Blob(chunks, { type: recorder.mimeType || 'audio/webm' });
          const nextUrl = URL.createObjectURL(blob);
          if (recordedUrlRef.current) {
            URL.revokeObjectURL(recordedUrlRef.current);
          }
          recordedUrlRef.current = nextUrl;
          setRecordedAudioUrl(nextUrl);
        }
        recordingChunksRef.current = [];
      };

      recorder.start();
      setIsRecording(true);
    } catch {
      cleanupRecordingResources(false);
      setMicError(
        t(
          'تعذر الوصول للميكروفون؛ يرجى السماح بصلاحية الصوت في المتصفح.',
          'Microphone access denied; please allow audio permission in your browser.'
        )
      );
    }
  };

  const handleTogglePlaySelfRecording = () => {
    if (!selfAudioRef.current || !recordedAudioUrl) return;
    if (isPlayingAudio) onPauseAudio?.();
    if (isPlayingSelfRec) {
      selfAudioRef.current.pause();
      setIsPlayingSelfRec(false);
    } else {
      selfAudioRef.current.currentTime = 0;
      selfAudioRef.current
        .play()
        .then(() => setIsPlayingSelfRec(true))
        .catch(() => setIsPlayingSelfRec(false));
    }
  };

  return {
    // Offline range audio cache
    memorizationAudioCount: memorizationAudioRefs.length,
    isRangeAudioCached,
    isCachingRangeAudio,
    rangeCacheProgress,
    rangeCacheNotice,
    setRangeCacheNotice,
    handleToggleCacheRangeAudio,

    // Self-recording mic
    isMicSupported,
    isRecording,
    activeMediaStream,
    recordedAudioUrl,
    isPlayingSelfRec,
    setIsPlayingSelfRec,
    micError,
    setMicError,
    selfAudioRef,
    handleToggleSelfRecording,
    handleTogglePlaySelfRecording,

    // Smart voice check
    isSpeechSupported,
    isVoiceChecking,
    isAnalyzingVoice,
    isSpeechDetected,
    voiceMediaStream,
    voiceTranscript,
    voiceEval,
    voiceError,
    voiceInterimMap,
    setVoiceInterimMap,
    stopVoiceCheck,
    cleanupRecordingResources,
    handleToggleVoiceCheck,
  };
}
