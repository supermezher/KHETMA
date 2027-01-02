import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Ayah,
  WordSegment,
  getSurahAudioSegments,
  sanitizeAyahText,
} from '../data/quranService';
import { Reciter, getAyahAudioUrl } from '../data/reciters';
import { SurahMeta, getSurahFullTitle } from '../data/quranMetadata';
import {
  areAyahRefsCached,
  cacheAyahRefsBatch,
  getCachedAudioBlobUrl,
} from '../utils/audioOfflineCache';
import { buildKidsWirdAyahRefs } from '../utils/phase8Helpers';
import { getSpokenWordRawIndices } from '../utils/tajweedParser';
import { evaluateRecitationAgainstAyah } from '../utils/recitationMatcher';
import {
  VoiceRecitationSessionHandle,
  isSmartVoiceSupported,
  startVoiceRecitationSession,
} from '../utils/voiceRecitationSession';
import { resolveKidRecitationTier } from '../utils/kidsRecitationFeedback';
import {
  cancelKidShortFeedbackAudio,
  playKidShortFeedbackAudio,
} from '../utils/kidsFeedbackAudioStore';
import { hasParentAudioConsent } from '../utils/privacyConsent';
import {
  KidsDailyWird,
  KidsHifzState,
  KidsProfile,
  computeChildRepeatPauseMs,
  makeAyahKey,
  playKidEncouragementSound,
  recordKidAyahCycle,
  resolveActiveWordIndex,
} from '../utils/kidsHifzStore';
import { RECITERS_LIST } from '../data/reciters';
import { toArabicIndic } from '../components/khatma/KhatmaRing';
import { useLanguage } from '../utils/i18n';

export type PromptPhase = 'idle' | 'listening' | 'repeating' | 'celebrating';

export interface UseKidsAudioStudioOptions {
  viewMode: 'child' | 'supervisor';
  isOnline: boolean;
  activeProfile: KidsProfile;
  currentWird: KidsDailyWird;
  surahMeta: SurahMeta;
  selectedReciter: Reciter;
  surahAyahs: Ayah[];
  activeAyah: Ayah | null;
  activeAyahWords: string[];
  stateRef: React.MutableRefObject<KidsHifzState>;
  setCurrentAyahNumber: (next: number) => void;
  updateActiveProfile: (updater: (profile: KidsProfile) => KidsProfile) => void;
  onSyncProgress: (profileSnapshot: KidsProfile) => void;
  onOpenParentConsent: () => void;
  setStatusBanner: (msg: string | null) => void;
  setMicError: (msg: string | null) => void;
  setSubmissionNotice: (msg: string | null) => void;
}

export function useKidsAudioStudio({
  viewMode,
  isOnline,
  activeProfile,
  currentWird,
  surahMeta,
  selectedReciter,
  surahAyahs,
  activeAyah,
  activeAyahWords,
  stateRef,
  setCurrentAyahNumber,
  updateActiveProfile,
  onSyncProgress,
  onOpenParentConsent,
  setStatusBanner,
  setMicError,
  setSubmissionNotice,
}: UseKidsAudioStudioOptions) {
  const { lang, isEnglish, t } = useLanguage();
  const langRef = useRef(lang);
  langRef.current = lang;
  const tr = useCallback(<T,>(ar: T, en: T): T => (langRef.current === 'en' ? en : ar), []);

  // Word-level highlighting segments
  const [wordSegmentsMap, setWordSegmentsMap] = useState<Record<number, WordSegment[]>>({});
  const [activeWordIndex, setActiveWordIndex] = useState<number>(-1);

  // Automated Listen -> Repeat Loop State
  const [promptPhase, setPromptPhase] = useState<PromptPhase>('idle');
  const [currentCycle, setCurrentCycle] = useState<number>(1);
  const [listenProgressRatio, setListenProgressRatio] = useState<number>(0);
  const [repeatCountdownSec, setRepeatCountdownSec] = useState<number>(0);
  const [repeatProgressRatio, setRepeatProgressRatio] = useState<number>(0);
  const [audioError, setAudioError] = useState<string | null>(null);

  // Child voice practice recording (local MediaRecorder + remote upload)
  const [isRecordingVoice, setIsRecordingVoice] = useState<boolean>(false);
  const [activeChildStream, setActiveChildStream] = useState<MediaStream | null>(null);
  const [recordedAudioUrl, setRecordedAudioUrl] = useState<string | null>(null);
  const [recordedAudioMime, setRecordedAudioMime] = useState<string>('audio/webm');
  const [recordedDurationSec, setRecordedDurationSec] = useState<number>(5);
  const [recordedAyahRange, setRecordedAyahRange] = useState<{ surah: number; ayah: number }>({
    surah: 112,
    ayah: 1,
  });
  const [recordedAyahLabel, setRecordedAyahLabel] = useState<string | null>(null);
  const [isPlayingRecorded, setIsPlayingRecorded] = useState<boolean>(false);

  // Kid Smart Voice Check
  const [isVoiceCheckSupported] = useState<boolean>(() => isSmartVoiceSupported());
  const [isKidVoiceChecking, setIsKidVoiceChecking] = useState<boolean>(false);
  const [isAnalyzingKidVoice, setIsAnalyzingKidVoice] = useState<boolean>(false);
  const [isKidSpeechDetected, setIsKidSpeechDetected] = useState<boolean>(false);
  const [kidVoiceMediaStream, setKidVoiceMediaStream] = useState<MediaStream | null>(null);
  const [kidVoiceMatchedSet, setKidVoiceMatchedSet] = useState<Set<number>>(() => new Set());
  const [kidVoiceInterimSet, setKidVoiceInterimSet] = useState<Set<number>>(() => new Set());
  const [kidVoiceAccuracy, setKidVoiceAccuracy] = useState<number | null>(null);
  const [kidVoiceTranscript, setKidVoiceTranscript] = useState<string>('');

  // Offline Wird Audio Cache
  const [isWirdAudioCached, setIsWirdAudioCached] = useState(false);
  const [isCachingWirdAudio, setIsCachingWirdAudio] = useState(false);
  const [wirdCacheProgress, setWirdCacheProgress] = useState<{
    completed: number;
    total: number;
  } | null>(null);

  // Refs for clean timers and audio
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const recordedAudioRef = useRef<HTMLAudioElement | null>(null);
  const repeatTimerRef = useRef<number | null>(null);
  const repeatIntervalRef = useRef<number | null>(null);
  const autoAdvanceTimerRef = useRef<number | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const recordedChunksRef = useRef<Blob[]>([]);
  const recordedBlobRef = useRef<Blob | null>(null);
  const recordingStartTsRef = useRef<number>(0);
  const sessionTokenRef = useRef<number>(0);
  const lastAudioDurationRef = useRef<number>(3.5);
  const playbackBlobUrlRef = useRef<string | null>(null);
  const listenRafRef = useRef<number | null>(null);
  const autoCachedWirdKeyRef = useRef<string>('');
  const wirdCacheAbortRef = useRef<AbortController | null>(null);
  const kidVoiceSessionRef = useRef<VoiceRecitationSessionHandle | null>(null);
  const kidVoiceAccuracyRef = useRef<number | null>(null);
  const hasPlayedShortFeedbackRef = useRef<boolean>(false);

  const surahAyahsRef = useRef<Ayah[]>(surahAyahs);
  surahAyahsRef.current = surahAyahs;
  const wordSegmentsMapRef = useRef<Record<number, WordSegment[]>>(wordSegmentsMap);
  wordSegmentsMapRef.current = wordSegmentsMap;
  const kidSpeechContextRef = useRef<{
    surahNumber: number;
    ayahNumber: number;
    words: string[];
  }>({ surahNumber: 112, ayahNumber: 1, words: [] });

  useEffect(() => {
    kidSpeechContextRef.current = {
      surahNumber: currentWird.surahNumber,
      ayahNumber: activeAyah?.numberInSurah ?? currentWird.startAyah,
      words: activeAyahWords,
    };
  }, [currentWird.surahNumber, currentWird.startAyah, activeAyah?.numberInSurah, activeAyahWords]);

  const wirdAudioRefs = useMemo(
    () =>
      buildKidsWirdAyahRefs(
        currentWird.surahNumber,
        currentWird.startAyah,
        currentWird.endAyah
      ),
    [currentWird.surahNumber, currentWird.startAyah, currentWird.endAyah]
  );

  // Check & silently pre-cache small daily Wird audio for offline practice
  useEffect(() => {
    let cancelled = false;
    void areAyahRefsCached(selectedReciter.serverKey, wirdAudioRefs).then((cached) => {
      if (cancelled) return;
      setIsWirdAudioCached(cached);
      if (
        !cached &&
        viewMode === 'child' &&
        isOnline &&
        wirdAudioRefs.length > 0 &&
        wirdAudioRefs.length <= 20
      ) {
        const key = `${selectedReciter.serverKey}:${currentWird.surahNumber}:${currentWird.startAyah}:${currentWird.endAyah}`;
        if (autoCachedWirdKeyRef.current !== key) {
          autoCachedWirdKeyRef.current = key;
          void cacheAyahRefsBatch(selectedReciter.serverKey, wirdAudioRefs)
            .then((res) => {
              if (!cancelled && !res.aborted && res.failed === 0) {
                setIsWirdAudioCached(true);
              }
            })
            .catch(() => {
              // Silent background pre-cache failure; user can retry manually
            });
        }
      }
    });
    return () => {
      cancelled = true;
    };
  }, [
    selectedReciter.serverKey,
    wirdAudioRefs,
    viewMode,
    isOnline,
    currentWird.surahNumber,
    currentWird.startAyah,
    currentWird.endAyah,
  ]);

  useEffect(() => {
    return () => {
      wirdCacheAbortRef.current?.abort();
    };
  }, []);

  // Load word-level segments if available for selected reciter
  useEffect(() => {
    let cancelled = false;
    if (!selectedReciter.quranComRecitationId) {
      setWordSegmentsMap({});
      return;
    }
    getSurahAudioSegments(selectedReciter.quranComRecitationId, currentWird.surahNumber)
      .then((map) => {
        if (!cancelled) setWordSegmentsMap(map || {});
      })
      .catch(() => {
        if (!cancelled) setWordSegmentsMap({});
      });
    return () => {
      cancelled = true;
    };
  }, [selectedReciter.id, selectedReciter.quranComRecitationId, currentWird.surahNumber]);

  // Revoke object URL when replaced/unmounted
  useEffect(() => {
    return () => {
      if (recordedAudioUrl) {
        URL.revokeObjectURL(recordedAudioUrl);
      }
    };
  }, [recordedAudioUrl]);

  const stopKidVoiceCheck = useCallback((clearProgress = false) => {
    if (clearProgress) {
      cancelKidShortFeedbackAudio();
      kidVoiceAccuracyRef.current = null;
      hasPlayedShortFeedbackRef.current = false;
    }
    if (kidVoiceSessionRef.current) {
      const session = kidVoiceSessionRef.current;
      kidVoiceSessionRef.current = null;
      session.stop(clearProgress);
    }
    if (clearProgress) {
      setIsKidVoiceChecking(false);
      setIsAnalyzingKidVoice(false);
      setIsKidSpeechDetected(false);
      setKidVoiceMediaStream(null);
      setKidVoiceMatchedSet(new Set());
      setKidVoiceInterimSet(new Set());
      setKidVoiceAccuracy(null);
      setKidVoiceTranscript('');
    }
  }, []);

  const stopRecitationSession = useCallback(
    (resetPhase = true) => {
      stopKidVoiceCheck(false);
      sessionTokenRef.current += 1;
      if (listenRafRef.current !== null) {
        window.cancelAnimationFrame(listenRafRef.current);
        listenRafRef.current = null;
      }
      if (repeatTimerRef.current !== null) {
        window.clearTimeout(repeatTimerRef.current);
        repeatTimerRef.current = null;
      }
      if (repeatIntervalRef.current !== null) {
        window.clearInterval(repeatIntervalRef.current);
        repeatIntervalRef.current = null;
      }
      if (autoAdvanceTimerRef.current !== null) {
        window.clearTimeout(autoAdvanceTimerRef.current);
        autoAdvanceTimerRef.current = null;
      }
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current.onended = null;
        audioRef.current.ontimeupdate = null;
        audioRef.current.onerror = null;
      }
      if (playbackBlobUrlRef.current) {
        URL.revokeObjectURL(playbackBlobUrlRef.current);
        playbackBlobUrlRef.current = null;
      }
      setActiveWordIndex(-1);
      setListenProgressRatio(0);
      setRepeatProgressRatio(0);
      setRepeatCountdownSec(0);
      if (resetPhase) {
        setPromptPhase('idle');
      }
    },
    [stopKidVoiceCheck]
  );

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      stopKidVoiceCheck(false);
      stopRecitationSession(false);
      if (recordedAudioRef.current) {
        recordedAudioRef.current.pause();
      }
      if (mediaStreamRef.current) {
        mediaStreamRef.current.getTracks().forEach((track) => track.stop());
      }
      setActiveChildStream(null);
    };
  }, [stopKidVoiceCheck, stopRecitationSession]);

  const handleToggleCacheWirdAudio = async () => {
    if (isCachingWirdAudio) {
      wirdCacheAbortRef.current?.abort();
      return;
    }
    if (wirdAudioRefs.length === 0) return;

    const controller = new AbortController();
    wirdCacheAbortRef.current = controller;
    setIsCachingWirdAudio(true);
    setWirdCacheProgress({ completed: 0, total: wirdAudioRefs.length });
    setAudioError(null);

    try {
      const res = await cacheAyahRefsBatch(selectedReciter.serverKey, wirdAudioRefs, {
        signal: controller.signal,
        onProgress: (completed, total) => setWirdCacheProgress({ completed, total }),
      });

      if (res.aborted) {
        setStatusBanner(tr('تم إيقاف تحميل تلاوة الورد مؤقتاً', 'Paused offline Wird download'));
      } else if (res.failed === 0) {
        setIsWirdAudioCached(true);
        setStatusBanner(
          tr(
            `أصبح ورد اليوم جاهزاً دون إنترنت (${toArabicIndic(res.total)} آيات)!`,
            `Today's Wird is ready offline (${res.total} Ayahs)!`
          )
        );
      } else {
        const allReady = await areAyahRefsCached(selectedReciter.serverKey, wirdAudioRefs);
        setIsWirdAudioCached(allReady);
        setAudioError(
          tr(
            `تم حفظ ${toArabicIndic(res.cached)} من ${toArabicIndic(res.total)} آية فقط؛ تحقق من الإنترنت.`,
            `Saved ${res.cached} of ${res.total} Ayahs; check internet connection.`
          )
        );
      }
    } catch {
      setAudioError(
        tr(
          'تعذر حفظ التلاوة دون اتصال في هذا المتصفح.',
          'Could not save audio offline in this browser.'
        )
      );
    } finally {
      setIsCachingWirdAudio(false);
      setWirdCacheProgress(null);
      wirdCacheAbortRef.current = null;
    }
  };

  // Begin one listen -> pause for repeat cycle for target ayah
  const runTadreebCycle = async (ayahNum: number, cycleIndex: number) => {
    const token = ++sessionTokenRef.current;
    if (listenRafRef.current !== null) {
      window.cancelAnimationFrame(listenRafRef.current);
      listenRafRef.current = null;
    }

    const latestProfile =
      stateRef.current.profiles.find((p) => p.id === stateRef.current.activeProfileId) ||
      stateRef.current.profiles[0];
    const targetCycles = latestProfile.dailyWird.repeatCount;
    const delayMode = latestProfile.dailyWird.repeatDelayMode;
    const reciterId = latestProfile.dailyWird.reciterId;
    const targetSurahNum = latestProfile.dailyWird.surahNumber;
    const reciter =
      RECITERS_LIST.find((r) => r.id === reciterId) || RECITERS_LIST[1] || RECITERS_LIST[0];

    setAudioError(null);
    setStatusBanner(null);
    setPromptPhase('listening');
    setCurrentCycle(cycleIndex);
    setListenProgressRatio(0);
    setRepeatProgressRatio(0);
    setActiveWordIndex(-1);

    let audioSrc = getAyahAudioUrl(reciter.serverKey, targetSurahNum, ayahNum);
    let nextBlobUrl: string | null = null;
    try {
      const cachedUrl = await getCachedAudioBlobUrl(audioSrc);
      if (cachedUrl) {
        if (sessionTokenRef.current !== token) {
          URL.revokeObjectURL(cachedUrl);
          return;
        }
        nextBlobUrl = cachedUrl;
        audioSrc = cachedUrl;
      }
    } catch {
      // Fallback to remote URL
    }

    if (sessionTokenRef.current !== token) {
      if (nextBlobUrl) URL.revokeObjectURL(nextBlobUrl);
      return;
    }

    if (playbackBlobUrlRef.current && playbackBlobUrlRef.current !== nextBlobUrl) {
      URL.revokeObjectURL(playbackBlobUrlRef.current);
    }
    playbackBlobUrlRef.current = nextBlobUrl;

    if (!audioRef.current) {
      audioRef.current = new Audio();
    }
    const audio = audioRef.current;
    audio.pause();
    audio.src = audioSrc;
    audio.playbackRate = 0.92; // تلاوة متأنية مناسبة لتلقين الأطفال

    const syncWordHighlighting = () => {
      if (sessionTokenRef.current !== token) return;
      const dur = Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : 0;
      if (dur <= 0) return;

      lastAudioDurationRef.current = dur;
      setListenProgressRatio(Math.min(1, audio.currentTime / dur));

      const ayahObj = surahAyahsRef.current.find((a) => a.numberInSurah === ayahNum);
      if (!ayahObj) return;
      const cleanText = sanitizeAyahText(ayahObj.text, targetSurahNum, ayahNum);
      const words = cleanText.trim().split(/\s+/).filter(Boolean);
      const spokenIndices = getSpokenWordRawIndices(words);
      const segments = wordSegmentsMapRef.current[ayahNum];

      const spokenIdx = resolveActiveWordIndex(
        segments,
        audio.currentTime * 1000,
        dur * 1000,
        spokenIndices.length
      );
      setActiveWordIndex(spokenIdx >= 0 ? spokenIndices[spokenIdx] : -1);
    };

    const tickRaf = () => {
      if (sessionTokenRef.current !== token) return;
      syncWordHighlighting();
      listenRafRef.current = window.requestAnimationFrame(tickRaf);
    };

    audio.onloadedmetadata = () => {
      audio.playbackRate = 0.92;
    };
    audio.ontimeupdate = syncWordHighlighting;

    audio.onerror = () => {
      if (sessionTokenRef.current !== token) return;
      if (listenRafRef.current !== null) {
        window.cancelAnimationFrame(listenRafRef.current);
        listenRafRef.current = null;
      }
      setAudioError(
        tr(
          'تعذر تشغيل التلاوة الصوتية حالياً؛ تأكد من اتصال الإنترنت.',
          'Could not play audio recitation right now; please check your internet connection.'
        )
      );
      setPromptPhase('idle');
    };

    audio.onended = () => {
      if (sessionTokenRef.current !== token) return;
      if (listenRafRef.current !== null) {
        window.cancelAnimationFrame(listenRafRef.current);
        listenRafRef.current = null;
      }
      setListenProgressRatio(1);
      setActiveWordIndex(-1);

      const pauseMs = computeChildRepeatPauseMs(lastAudioDurationRef.current, delayMode);
      setPromptPhase('repeating');
      if (latestProfile.soundEffectsEnabled) {
        playKidEncouragementSound('prompt');
      }

      const startAt = Date.now();
      setRepeatCountdownSec(Math.ceil(pauseMs / 1000));
      setRepeatProgressRatio(0);

      repeatIntervalRef.current = window.setInterval(() => {
        if (sessionTokenRef.current !== token) return;
        const elapsed = Date.now() - startAt;
        const remainingMs = Math.max(0, pauseMs - elapsed);
        setRepeatCountdownSec(Math.ceil(remainingMs / 1000));
        setRepeatProgressRatio(Math.min(1, elapsed / pauseMs));
      }, 100);

      repeatTimerRef.current = window.setTimeout(() => {
        if (sessionTokenRef.current !== token) return;
        if (repeatIntervalRef.current !== null) {
          window.clearInterval(repeatIntervalRef.current);
          repeatIntervalRef.current = null;
        }
        setRepeatProgressRatio(1);
        setRepeatCountdownSec(0);

        if (cycleIndex < targetCycles) {
          void runTadreebCycle(ayahNum, cycleIndex + 1);
        } else {
          const hadCompletedSurahBefore = latestProfile.completedSurahs.includes(
            latestProfile.dailyWird.surahNumber
          );
          const alreadyMastered = latestProfile.masteredAyahKeys.includes(
            makeAyahKey(latestProfile.dailyWird.surahNumber, ayahNum)
          );

          const nextProfile = recordKidAyahCycle(
            latestProfile,
            latestProfile.dailyWird.surahNumber,
            ayahNum,
            true
          );
          updateActiveProfile((p) =>
            recordKidAyahCycle(p, latestProfile.dailyWird.surahNumber, ayahNum, true)
          );
          onSyncProgress(nextProfile);

          setPromptPhase('celebrating');
          const willCompleteSurahNow =
            !hadCompletedSurahBefore &&
            surahMeta.numberOfAyahs > 0 &&
            (() => {
              const keyNow = makeAyahKey(latestProfile.dailyWird.surahNumber, ayahNum);
              for (let i = 1; i <= surahMeta.numberOfAyahs; i++) {
                const k = makeAyahKey(latestProfile.dailyWird.surahNumber, i);
                if (k !== keyNow && !latestProfile.masteredAyahKeys.includes(k)) {
                  return false;
                }
              }
              return true;
            })();

          if (latestProfile.soundEffectsEnabled) {
            playKidEncouragementSound(willCompleteSurahNow ? 'surah' : 'star');
          }

          setStatusBanner(
            willCompleteSurahNow
              ? tr(
                  `ما شاء الله! أتممت سورة ${surahMeta.name} وحصلت على وسام السورة (+٥ نجوم)`,
                  `MashaAllah! You completed Surah ${surahMeta.englishName} and earned the Surah Badge (+5 stars)`
                )
              : alreadyMastered
              ? tr(
                  'أحسنت يا بطل! مراجعة ممتازة للآية',
                  'Well done, champion! Great Ayah review'
                )
              : tr(
                  'ممتاز يا بطل! أضأت نجمة جديدة لهذه الآية',
                  'Awesome, champion! You lit a new star for this Ayah'
                )
          );

          if (
            latestProfile.dailyWird.autoAdvanceAyah &&
            ayahNum < latestProfile.dailyWird.endAyah
          ) {
            autoAdvanceTimerRef.current = window.setTimeout(() => {
              if (sessionTokenRef.current !== token) return;
              const nextAyah = ayahNum + 1;
              setCurrentAyahNumber(nextAyah);
              void runTadreebCycle(nextAyah, 1);
            }, 2200);
          }
        }
      }, pauseMs);
    };

    try {
      await audio.play();
      if (sessionTokenRef.current === token) {
        listenRafRef.current = window.requestAnimationFrame(tickRaf);
      }
    } catch {
      if (sessionTokenRef.current === token) {
        setAudioError(
          tr(
            'اضغط على الزر مرة أخرى للسماح بتشغيل الصوت.',
            'Tap the button again to allow audio playback.'
          )
        );
        setPromptPhase('idle');
      }
    }
  };

  const handleTogglePrimaryPrompt = () => {
    if (promptPhase === 'listening' || promptPhase === 'repeating') {
      stopRecitationSession(true);
    } else if (activeAyah) {
      void runTadreebCycle(activeAyah.numberInSurah, 1);
    }
  };

  const handleRestartAyah = () => {
    if (!activeAyah) return;
    cancelKidShortFeedbackAudio();
    stopRecitationSession(false);
    void runTadreebCycle(activeAyah.numberInSurah, 1);
  };

  const handleSelectAyah = useCallback(
    (ayahNum: number) => {
      stopRecitationSession(true);
      stopKidVoiceCheck(true);
      setStatusBanner(null);
      setAudioError(null);
      setCurrentAyahNumber(ayahNum);
    },
    [stopRecitationSession, stopKidVoiceCheck, setStatusBanner, setCurrentAyahNumber]
  );

  const handleFinishRepeatTurnNow = () => {
    if (promptPhase !== 'repeating' || !activeAyah) return;
    const token = sessionTokenRef.current;
    if (repeatTimerRef.current !== null) {
      window.clearTimeout(repeatTimerRef.current);
      repeatTimerRef.current = null;
    }
    if (repeatIntervalRef.current !== null) {
      window.clearInterval(repeatIntervalRef.current);
      repeatIntervalRef.current = null;
    }

    if (currentCycle < currentWird.repeatCount) {
      void runTadreebCycle(activeAyah.numberInSurah, currentCycle + 1);
    } else {
      const nextProfile = recordKidAyahCycle(
        activeProfile,
        currentWird.surahNumber,
        activeAyah.numberInSurah,
        true
      );
      updateActiveProfile((p) =>
        recordKidAyahCycle(p, currentWird.surahNumber, activeAyah.numberInSurah, true)
      );
      onSyncProgress(nextProfile);
      if (activeProfile.soundEffectsEnabled) {
        playKidEncouragementSound('star');
      }
      setPromptPhase('celebrating');
      setStatusBanner(
        t('ممتاز يا بطل! أتممت ترديد هذه الآية', 'Awesome, champion! You finished repeating this Ayah')
      );
      if (currentWird.autoAdvanceAyah && activeAyah.numberInSurah < currentWird.endAyah) {
        autoAdvanceTimerRef.current = window.setTimeout(() => {
          if (sessionTokenRef.current !== token) return;
          const nextAyah = activeAyah.numberInSurah + 1;
          setCurrentAyahNumber(nextAyah);
          void runTadreebCycle(nextAyah, 1);
        }, 1800);
      }
    }
  };

  const handleToggleKidVoiceTest = () => {
    if (isKidVoiceChecking) {
      stopKidVoiceCheck(false);
      return;
    }
    if (!isSmartVoiceSupported() || !activeAyah) {
      setMicError(
        t(
          'التسميع الذكي المباشر غير مدعوم في هذا المتصفح؛ يمكنك استخدام «سجِّل صوتك».',
          'Live smart recitation check is not supported in this browser; you can use "Record Voice".'
        )
      );
      return;
    }

    stopRecitationSession(true);
    cancelKidShortFeedbackAudio();
    kidVoiceAccuracyRef.current = null;
    hasPlayedShortFeedbackRef.current = false;
    setMicError(null);
    setAudioError(null);
    setStatusBanner(null);
    setKidVoiceMatchedSet(new Set());
    setKidVoiceInterimSet(new Set());
    setKidVoiceAccuracy(null);
    setKidVoiceTranscript('');
    setIsAnalyzingKidVoice(false);
    setIsKidSpeechDetected(false);
    setKidVoiceMediaStream(null);
    setIsKidVoiceChecking(true);

    const session = startVoiceRecitationSession({
      isEnglish,
      onAnalyzingChange: (analyzing) => setIsAnalyzingKidVoice(analyzing),
      onSpeechDetected: (detected) => setIsKidSpeechDetected(detected),
      onMediaStream: (stream) => setKidVoiceMediaStream(stream),
      onTranscript: ({ liveTranscript, finalTranscript, isFinalSnapshot }) => {
        setKidVoiceTranscript(liveTranscript);

        const ctx = kidSpeechContextRef.current;
        const liveEval = evaluateRecitationAgainstAyah(ctx.words, liveTranscript);
        const finalEval = evaluateRecitationAgainstAyah(
          ctx.words,
          isFinalSnapshot ? liveTranscript : finalTranscript
        );

        const committedSet = new Set(finalEval.matchedRawIndices);
        setKidVoiceMatchedSet(committedSet);
        const interimOnly = liveEval.matchedRawIndices.filter((idx) => !committedSet.has(idx));
        setKidVoiceInterimSet(new Set(interimOnly));
        kidVoiceAccuracyRef.current = liveEval.accuracyPercent;
        setKidVoiceAccuracy(liveEval.accuracyPercent);

        const isSuccessThreshold =
          liveEval.isComplete ||
          (liveEval.totalExpectedSpokenWords >= 4 && liveEval.accuracyPercent >= 85);

        if (isSuccessThreshold) {
          setKidVoiceMatchedSet(new Set(liveEval.matchedRawIndices));
          setKidVoiceInterimSet(new Set());
          if (kidVoiceSessionRef.current) {
            const activeSession = kidVoiceSessionRef.current;
            kidVoiceSessionRef.current = null;
            activeSession.completeAndStop();
          }

          const latestProf =
            stateRef.current.profiles.find((p) => p.id === stateRef.current.activeProfileId) ||
            stateRef.current.profiles[0];
          const updatedProf = recordKidAyahCycle(latestProf, ctx.surahNumber, ctx.ayahNumber, true);
          updateActiveProfile((p) =>
            recordKidAyahCycle(p, ctx.surahNumber, ctx.ayahNumber, true)
          );
          onSyncProgress(updatedProf);

          hasPlayedShortFeedbackRef.current = true;
          if (latestProf.soundEffectsEnabled) {
            void playKidShortFeedbackAudio('mastered', isEnglish, { enabled: true });
          }
          setStatusBanner(
            tr(
              `ما شاء الله يا بطل! سمّعت الآية بدقة ${toArabicIndic(liveEval.accuracyPercent)}٪ وحصلت على نجمة!`,
              `MashaAllah, champion! Recited with ${liveEval.accuracyPercent}% accuracy and earned a star!`
            )
          );
        }
      },
      onError: (msg) => {
        setMicError(msg);
      },
      onEnd: () => {
        kidVoiceSessionRef.current = null;
        setIsKidVoiceChecking(false);
        setIsAnalyzingKidVoice(false);
        setIsKidSpeechDetected(false);
        setKidVoiceMediaStream(null);
        setKidVoiceInterimSet(new Set());

        const finalAccuracy = kidVoiceAccuracyRef.current;
        if (!hasPlayedShortFeedbackRef.current && finalAccuracy !== null) {
          hasPlayedShortFeedbackRef.current = true;
          const latestProf =
            stateRef.current.profiles.find((p) => p.id === stateRef.current.activeProfileId) ||
            stateRef.current.profiles[0];
          if (latestProf.soundEffectsEnabled) {
            const tier = resolveKidRecitationTier(finalAccuracy);
            void playKidShortFeedbackAudio(tier, isEnglish, { enabled: true });
          }
        }
      },
    });

    kidVoiceSessionRef.current = session;
  };

  // Child Voice Recorder handlers
  const beginVoiceRecordingAfterConsent = async () => {
    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices?.getUserMedia ||
      typeof MediaRecorder === 'undefined'
    ) {
      setMicError(
        t(
          'التسجيل الصوتي غير مدعوم في هذا المتصفح.',
          'Audio recording is not supported in this browser.'
        )
      );
      return;
    }

    stopRecitationSession(true);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaStreamRef.current = stream;
      setActiveChildStream(stream);
      let recorder: MediaRecorder;
      try {
        recorder = new MediaRecorder(stream, { audioBitsPerSecond: 32000 });
      } catch {
        recorder = new MediaRecorder(stream);
      }
      recordedChunksRef.current = [];
      recordedBlobRef.current = null;
      recordingStartTsRef.current = Date.now();
      mediaRecorderRef.current = recorder;

      const targetSurah = currentWird.surahNumber;
      const targetAyah = activeAyah ? activeAyah.numberInSurah : currentWird.startAyah;
      const surahTitle = getSurahFullTitle(surahMeta, lang);
      const targetLabel = activeAyah
        ? t(
            `${surahTitle} · الآية ${toArabicIndic(activeAyah.numberInSurah)}`,
            `${surahTitle} · Ayah ${activeAyah.numberInSurah}`
          )
        : surahTitle;

      recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) {
          recordedChunksRef.current.push(e.data);
        }
      };

      recorder.onstop = () => {
        const mime = recorder.mimeType || 'audio/webm';
        const blob = new Blob(recordedChunksRef.current, { type: mime });
        recordedBlobRef.current = blob;
        const durationSec = Math.max(
          1,
          Math.round((Date.now() - recordingStartTsRef.current) / 1000)
        );
        const url = URL.createObjectURL(blob);
        setRecordedAudioUrl(url);
        setRecordedAudioMime(mime.split(';')[0] || 'audio/webm');
        setRecordedDurationSec(durationSec);
        setRecordedAyahRange({ surah: targetSurah, ayah: targetAyah });
        setRecordedAyahLabel(targetLabel);
        stream.getTracks().forEach((track) => track.stop());
        mediaStreamRef.current = null;
        setActiveChildStream(null);
      };

      recorder.start();
      setIsRecordingVoice(true);
    } catch {
      setActiveChildStream(null);
      setMicError(
        t(
          'يرجى السماح بصلاحية الميكروفون ليتمكن الطفل من تسجيل صوته وسماعه.',
          'Please allow microphone permission so the child can record and listen to their voice.'
        )
      );
      setIsRecordingVoice(false);
    }
  };

  const handleToggleVoiceRecord = async () => {
    setMicError(null);
    setSubmissionNotice(null);
    if (isRecordingVoice) {
      mediaRecorderRef.current?.stop();
      setIsRecordingVoice(false);
      return;
    }
    if (!hasParentAudioConsent()) {
      onOpenParentConsent();
      return;
    }
    await beginVoiceRecordingAfterConsent();
  };

  const handlePlayRecordedVoice = () => {
    if (!recordedAudioUrl) return;
    if (isPlayingRecorded && recordedAudioRef.current) {
      recordedAudioRef.current.pause();
      setIsPlayingRecorded(false);
      return;
    }
    if (!recordedAudioRef.current) {
      recordedAudioRef.current = new Audio();
    }
    const recAudio = recordedAudioRef.current;
    recAudio.src = recordedAudioUrl;
    recAudio.onended = () => setIsPlayingRecorded(false);
    recAudio.onerror = () => setIsPlayingRecorded(false);
    setIsPlayingRecorded(true);
    recAudio.play().catch(() => setIsPlayingRecorded(false));
  };

  return {
    // Offline cache
    wirdAudioRefs,
    isWirdAudioCached,
    isCachingWirdAudio,
    wirdCacheProgress,
    handleToggleCacheWirdAudio,

    // Listen -> Repeat loop state
    activeWordIndex,
    promptPhase,
    currentCycle,
    listenProgressRatio,
    repeatCountdownSec,
    repeatProgressRatio,
    audioError,

    // Voice check state
    isVoiceCheckSupported,
    isKidVoiceChecking,
    isAnalyzingKidVoice,
    isKidSpeechDetected,
    kidVoiceMediaStream,
    kidVoiceMatchedSet,
    kidVoiceInterimSet,
    kidVoiceAccuracy,
    kidVoiceTranscript,

    // Voice recording state
    isRecordingVoice,
    activeChildStream,
    recordedAudioUrl,
    recordedAudioMime,
    recordedDurationSec,
    recordedAyahRange,
    recordedAyahLabel,
    isPlayingRecorded,
    recordedBlobRef,

    // Handlers
    stopRecitationSession,
    handleTogglePrimaryPrompt,
    handleRestartAyah,
    handleSelectAyah,
    handleFinishRepeatTurnNow,
    handleToggleKidVoiceTest,
    beginVoiceRecordingAfterConsent,
    handleToggleVoiceRecord,
    handlePlayRecordedVoice,
  };
}
