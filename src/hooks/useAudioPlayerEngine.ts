import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Reciter, RECITERS_LIST, getAyahAudioUrl, getReciterDisplayName, getReciterDisplayStyle } from '../data/reciters';
import { SURAHS_LIST, getSurahDisplayName } from '../data/quranMetadata';
import { cacheSurahAudio, getCachedAudioBlobUrl, isSurahCached } from '../utils/audioOfflineCache';
import { useLanguage } from '../utils/i18n';
import {
  AudioPlaybackSpeed,
  AudioRepeatMode,
  computeSeekTimeFromKey,
  loadAudioPlayerPreferences,
  saveAudioPlayerPreferences,
} from '../utils/phase5Helpers';
import { resolveAudioRangeSelection } from '../utils/phase10Helpers';
import {
  buildMediaSessionMetadataPayload,
  resolveAudioEndedTransition,
} from '../utils/audioPlayerHelpers';

export interface UseAudioPlayerEngineOptions {
  surahNumber: number;
  surahName: string;
  totalAyahs: number;
  currentAyahNumber: number;
  onAyahChange: (ayahNum: number) => void;
  isPlaying: boolean;
  onPlayPauseToggle: (playing: boolean) => void;
  onPlaybackProgress?: (currentTime: number, duration: number, playbackSpeed?: number) => void;
  onAyahComplete?: (ayahNumber: number, durationSeconds: number) => void;
  selectedReciter?: Reciter;
  onSelectReciter?: (reciter: Reciter) => void;
  playTriggerNonce: number;
  stopAfterAyahMode: boolean;
  memorizationRepeatTarget: 1 | 2 | 3 | 'loop';
  onMemorizationRepeatChange?: (currentCount: number) => void;
  onPlaybackCycleComplete?: (ayahNumber: number) => void;
  onAdvanceNextSurah?: (nextSurahNumber: number) => void;
}

export function useAudioPlayerEngine({
  surahNumber,
  surahName,
  totalAyahs,
  currentAyahNumber,
  onAyahChange,
  isPlaying,
  onPlayPauseToggle,
  onPlaybackProgress,
  onAyahComplete,
  selectedReciter: propSelectedReciter,
  onSelectReciter: propOnSelectReciter,
  playTriggerNonce,
  stopAfterAyahMode,
  memorizationRepeatTarget,
  onMemorizationRepeatChange,
  onPlaybackCycleComplete,
  onAdvanceNextSurah,
}: UseAudioPlayerEngineOptions) {
  const { lang, t } = useLanguage();
  const [internalReciter, setInternalReciter] = useState<Reciter>(RECITERS_LIST[0]);
  const selectedReciter = propSelectedReciter || internalReciter;
  const setSelectedReciter = propOnSelectReciter || setInternalReciter;

  const surahMeta = SURAHS_LIST[surahNumber - 1];
  const displaySurahName = surahMeta ? getSurahDisplayName(surahMeta, lang) : surahName;
  const displayReciterName = getReciterDisplayName(selectedReciter, lang);
  const displayReciterStyle = getReciterDisplayStyle(selectedReciter, lang);

  const initialAudioPrefs = useMemo(() => loadAudioPlayerPreferences(), []);
  const [playbackSpeed, setPlaybackSpeed] = useState<AudioPlaybackSpeed>(
    initialAudioPrefs.playbackSpeed
  );
  const [repeatMode, setRepeatMode] = useState<AudioRepeatMode>(initialAudioPrefs.repeatMode);
  const [repeatCounter, setRepeatCounter] = useState<number>(1);
  const [isRangeLoopEnabled, setIsRangeLoopEnabled] = useState<boolean>(false);
  const [rangeStartAyah, setRangeStartAyah] = useState<number>(1);
  const [rangeEndAyah, setRangeEndAyah] = useState<number>(() => Math.min(5, totalAyahs));
  const [rangeRepeatTarget, setRangeRepeatTarget] = useState<2 | 3 | 'loop'>('loop');
  const [rangeCycleCount, setRangeCycleCount] = useState<number>(1);
  const [khatmaTimerMinutes, setKhatmaTimerMinutes] = useState<number>(0);
  const [timeRemaining, setTimeRemaining] = useState<number>(0);
  const [isExpanded, setIsExpanded] = useState<boolean>(false);
  const [isDownloaded, setIsDownloaded] = useState<boolean>(false);
  const [isDownloading, setIsDownloading] = useState<boolean>(false);
  const [downloadProgress, setDownloadProgress] = useState<{
    completed: number;
    total: number;
  } | null>(null);
  const [downloadError, setDownloadError] = useState<string | null>(null);
  const [audioError, setAudioError] = useState<string | null>(null);
  const [resolvedAudioSource, setResolvedAudioSource] = useState<{
    forUrl: string;
    src: string;
  } | null>(null);
  const [isMinimizedInFullScreen, setIsMinimizedInFullScreen] = useState<boolean>(false);
  const [audioProgress, setAudioProgress] = useState(0);

  const downloadAbortRef = useRef<AbortController | null>(null);
  const downloadTargetRef = useRef<string>('');
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const activeBlobUrlRef = useRef<string | null>(null);
  const repeatCounterRef = useRef<number>(1);
  const rangeCycleCountRef = useRef<number>(1);
  const lastHandledNonceRef = useRef<number>(playTriggerNonce);
  const stopAfterAyahModeRef = useRef<boolean>(stopAfterAyahMode);
  stopAfterAyahModeRef.current = stopAfterAyahMode;
  const memRepeatTargetRef = useRef<1 | 2 | 3 | 'loop'>(memorizationRepeatTarget);
  memRepeatTargetRef.current = memorizationRepeatTarget;
  const playbackSpeedRef = useRef<number>(playbackSpeed);
  playbackSpeedRef.current = playbackSpeed;
  const onPlaybackProgressRef = useRef(onPlaybackProgress);
  onPlaybackProgressRef.current = onPlaybackProgress;
  const currentAyahRef = useRef<number>(currentAyahNumber);
  currentAyahRef.current = currentAyahNumber;
  const totalAyahsRef = useRef<number>(totalAyahs);
  totalAyahsRef.current = totalAyahs;
  const onAyahChangeRef = useRef(onAyahChange);
  onAyahChangeRef.current = onAyahChange;
  const onPlayPauseToggleRef = useRef(onPlayPauseToggle);
  onPlayPauseToggleRef.current = onPlayPauseToggle;
  const isPlayingRef = useRef<boolean>(isPlaying);
  isPlayingRef.current = isPlaying;

  useEffect(() => {
    saveAudioPlayerPreferences({ playbackSpeed, repeatMode });
  }, [playbackSpeed, repeatMode]);

  const syncMediaSessionPositionState = () => {
    if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;
    const ms = navigator.mediaSession;
    if (typeof ms.setPositionState !== 'function') return;
    const audio = audioRef.current;
    if (!audio || !Number.isFinite(audio.duration) || audio.duration <= 0) return;
    const rate = playbackSpeedRef.current > 0 ? playbackSpeedRef.current : 1;
    const pos = Math.max(
      0,
      Math.min(audio.duration, Number.isFinite(audio.currentTime) ? audio.currentTime : 0)
    );
    try {
      ms.setPositionState({
        duration: audio.duration,
        playbackRate: rate,
        position: pos,
      });
    } catch {
      // Some browsers reject setPositionState on unsupported edge states
    }
  };

  // Audio source URL
  const audioUrl = getAyahAudioUrl(selectedReciter.serverKey, surahNumber, currentAyahNumber);
  const activeAudioSrc =
    resolvedAudioSource?.forUrl === audioUrl ? resolvedAudioSource.src : undefined;

  // Check if current surah is already cached offline and abort stale download when target shifts
  useEffect(() => {
    let isMounted = true;
    const nextKey = `${selectedReciter.serverKey}:${surahNumber}`;
    if (downloadTargetRef.current && downloadTargetRef.current !== nextKey) {
      downloadAbortRef.current?.abort();
      downloadAbortRef.current = null;
      setIsDownloading(false);
      setDownloadProgress(null);
    }
    setDownloadError(null);
    isSurahCached(selectedReciter.serverKey, surahNumber, totalAyahs).then((cached) => {
      if (isMounted) setIsDownloaded(cached);
    });
    return () => {
      isMounted = false;
    };
  }, [selectedReciter.serverKey, surahNumber, totalAyahs]);

  useEffect(() => {
    return () => {
      downloadAbortRef.current?.abort();
      downloadAbortRef.current = null;
    };
  }, []);

  // Attempt to load from offline cache first before setting <audio src>
  useEffect(() => {
    let isMounted = true;
    getCachedAudioBlobUrl(audioUrl)
      .then((blobUrl) => {
        if (!isMounted) {
          if (blobUrl) URL.revokeObjectURL(blobUrl);
          return;
        }
        if (activeBlobUrlRef.current && activeBlobUrlRef.current !== blobUrl) {
          URL.revokeObjectURL(activeBlobUrlRef.current);
        }
        activeBlobUrlRef.current = blobUrl;
        setResolvedAudioSource({ forUrl: audioUrl, src: blobUrl || audioUrl });
      })
      .catch(() => {
        if (isMounted) {
          setResolvedAudioSource({ forUrl: audioUrl, src: audioUrl });
        }
      });
    return () => {
      isMounted = false;
    };
  }, [audioUrl]);

  useEffect(() => {
    return () => {
      if (activeBlobUrlRef.current) {
        URL.revokeObjectURL(activeBlobUrlRef.current);
        activeBlobUrlRef.current = null;
      }
    };
  }, []);

  // Handle Play/Pause and explicit replay requests on the same ayah
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    const isExplicitReplay = playTriggerNonce !== lastHandledNonceRef.current;
    if (isExplicitReplay) {
      lastHandledNonceRef.current = playTriggerNonce;
      repeatCounterRef.current = 1;
      setRepeatCounter(1);
      onMemorizationRepeatChange?.(1);
      audio.currentTime = 0;
    }

    if (isPlaying) {
      setAudioError(null);
      if (!activeAudioSrc) return;
      audio.playbackRate = playbackSpeed;
      if (audio.paused || isExplicitReplay) {
        audio.play().catch((err) => {
          if (err?.name === 'AbortError') return;
          console.warn('Audio play prevented:', err);
          setAudioError(
            err?.name === 'NotAllowedError'
              ? t(
                  'اضغط إعادة المحاولة لتفعيل الصوت في المتصفح',
                  'Tap retry to allow audio playback in your browser'
                )
              : t(
                  'تعذر تشغيل التلاوة الصوتية، يرجى التحقق من الاتصال',
                  'Could not play recitation, please check your connection'
                )
          );
          onPlayPauseToggle(false);
        });
      }
    } else {
      audio.pause();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isPlaying, activeAudioSrc, playbackSpeed, playTriggerNonce]);

  // 60fps playback progress updates while playing so word highlighting glides smoothly
  useEffect(() => {
    if (!isPlaying) return;
    let rafId = 0;
    let lastReportedTime = -1;

    const tick = () => {
      const audio = audioRef.current;
      if (audio && Number.isFinite(audio.duration) && audio.duration > 0) {
        const cur = audio.currentTime;
        const dur = audio.duration;
        if (Math.abs(cur - lastReportedTime) >= 0.012) {
          lastReportedTime = cur;
          setAudioProgress((cur / dur) * 100);
          onPlaybackProgressRef.current?.(cur, dur, playbackSpeedRef.current);
        }
      }
      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [isPlaying, activeAudioSrc]);

  // Khatma sleep timer countdown
  useEffect(() => {
    if (khatmaTimerMinutes <= 0) {
      setTimeRemaining(0);
      return;
    }
    setTimeRemaining(khatmaTimerMinutes * 60);

    const timer = setInterval(() => {
      setTimeRemaining((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [khatmaTimerMinutes]);

  // When sleep timer expires, pause playback cleanly
  useEffect(() => {
    if (khatmaTimerMinutes > 0 && timeRemaining === 0) {
      onPlayPauseToggle(false);
      setKhatmaTimerMinutes(0);
    }
  }, [timeRemaining, khatmaTimerMinutes, onPlayPauseToggle]);

  // Reset repeat counter and clear stale errors whenever ayah or surah changes
  useEffect(() => {
    repeatCounterRef.current = 1;
    setRepeatCounter(1);
    setAudioError(null);
    onMemorizationRepeatChange?.(1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentAyahNumber, surahNumber]);

  // Reset A-B range loop cleanly when switching Surahs
  useEffect(() => {
    setIsRangeLoopEnabled(false);
    setRangeStartAyah(1);
    setRangeEndAyah(Math.min(5, Math.max(1, totalAyahs)));
    rangeCycleCountRef.current = 1;
    setRangeCycleCount(1);
  }, [surahNumber, totalAyahs]);

  // System Media Session metadata
  useEffect(() => {
    if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;
    if (typeof MediaMetadata === 'undefined') return;
    try {
      const payload = buildMediaSessionMetadataPayload(
        displaySurahName,
        currentAyahNumber,
        displayReciterName,
        lang
      );
      navigator.mediaSession.metadata = new MediaMetadata(payload);
    } catch {
      // Ignore MediaMetadata errors on older environments
    }
  }, [displaySurahName, currentAyahNumber, displayReciterName, lang]);

  // Sync Media Session playbackState & positionState
  useEffect(() => {
    if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;
    try {
      navigator.mediaSession.playbackState = isPlaying ? 'playing' : 'paused';
    } catch {
      // Ignore if read-only
    }
    syncMediaSessionPositionState();
  }, [isPlaying, playbackSpeed, activeAudioSrc]);

  // Register Media Session hardware/lock-screen action handlers once
  useEffect(() => {
    if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;
    const ms = navigator.mediaSession;
    if (typeof ms.setActionHandler !== 'function') return;

    const actions: Array<[MediaSessionAction, MediaSessionActionHandler]> = [
      ['play', () => onPlayPauseToggleRef.current(true)],
      ['pause', () => onPlayPauseToggleRef.current(false)],
      [
        'previoustrack',
        () => {
          const prev = Math.max(1, currentAyahRef.current - 1);
          onAyahChangeRef.current(prev);
        },
      ],
      [
        'nexttrack',
        () => {
          const next = Math.min(totalAyahsRef.current, currentAyahRef.current + 1);
          onAyahChangeRef.current(next);
        },
      ],
      [
        'seekto',
        (details) => {
          const audio = audioRef.current;
          if (
            !audio ||
            typeof details.seekTime !== 'number' ||
            !Number.isFinite(audio.duration) ||
            audio.duration <= 0
          ) {
            return;
          }
          audio.currentTime = Math.max(0, Math.min(audio.duration, details.seekTime));
          syncMediaSessionPositionState();
        },
      ],
      [
        'seekbackward',
        (details) => {
          const audio = audioRef.current;
          if (!audio) return;
          const offset = typeof details.seekOffset === 'number' ? details.seekOffset : 10;
          audio.currentTime = Math.max(0, audio.currentTime - offset);
          syncMediaSessionPositionState();
        },
      ],
      [
        'seekforward',
        (details) => {
          const audio = audioRef.current;
          if (!audio || !Number.isFinite(audio.duration) || audio.duration <= 0) return;
          const offset = typeof details.seekOffset === 'number' ? details.seekOffset : 10;
          audio.currentTime = Math.min(audio.duration, audio.currentTime + offset);
          syncMediaSessionPositionState();
        },
      ],
      [
        'stop',
        () => {
          if (audioRef.current) {
            audioRef.current.pause();
            audioRef.current.currentTime = 0;
          }
          onPlayPauseToggleRef.current(false);
          syncMediaSessionPositionState();
        },
      ],
    ];

    for (const [action, handler] of actions) {
      try {
        ms.setActionHandler(action, handler);
      } catch {
        // Skip unsupported actions cleanly
      }
    }

    return () => {
      for (const [action] of actions) {
        try {
          ms.setActionHandler(action, null);
        } catch {
          // Ignore cleanup errors
        }
      }
    };
  }, []);

  const handleAudioEnded = () => {
    const finishedDuration = audioRef.current?.duration || 0;
    onAyahComplete?.(currentAyahNumber, Number.isFinite(finishedDuration) ? finishedDuration : 0);

    const action = resolveAudioEndedTransition({
      stopAfterAyahMode: stopAfterAyahModeRef.current,
      memorizationRepeatTarget: memRepeatTargetRef.current,
      repeatMode,
      currentRepeatCount: repeatCounterRef.current,
      currentAyahNumber,
      totalAyahs,
      surahNumber,
      canAdvanceNextSurah: Boolean(onAdvanceNextSurah),
      rangeLoop: isRangeLoopEnabled
        ? {
            startAyah: rangeStartAyah,
            endAyah: rangeEndAyah,
            repeatTarget: rangeRepeatTarget,
            currentCycleCount: rangeCycleCountRef.current,
          }
        : null,
    });

    if (action.type === 'replay-same-ayah') {
      repeatCounterRef.current = action.nextRepeatCount;
      setRepeatCounter(action.nextRepeatCount);
      if (stopAfterAyahModeRef.current) {
        onMemorizationRepeatChange?.(action.nextRepeatCount);
      }
      if (audioRef.current) {
        audioRef.current.currentTime = 0;
        audioRef.current.playbackRate = playbackSpeedRef.current;
        audioRef.current.play().catch((err) => {
          if (err?.name !== 'AbortError') {
            setAudioError(
              t(
                'تعذر استئناف التلاوة تلقائياً، اضغط إعادة المحاولة',
                'Could not continue playback, tap retry'
              )
            );
            onPlayPauseToggle(false);
          }
        });
      }
      return;
    }

    repeatCounterRef.current = 1;
    setRepeatCounter(1);
    if (stopAfterAyahModeRef.current) {
      onMemorizationRepeatChange?.(1);
    }

    if (action.type === 'loop-range-start') {
      rangeCycleCountRef.current = action.nextRangeCycleCount;
      setRangeCycleCount(action.nextRangeCycleCount);
      if (action.nextAyahNumber === currentAyahNumber && audioRef.current) {
        audioRef.current.currentTime = 0;
        audioRef.current.playbackRate = playbackSpeedRef.current;
        audioRef.current.play().catch(() => {});
      } else {
        onAyahChange(action.nextAyahNumber);
      }
      return;
    }

    if (action.type === 'advance-next-ayah') {
      onAyahChange(action.nextAyahNumber);
    } else if (action.type === 'advance-next-surah') {
      onAdvanceNextSurah?.(action.nextSurahNumber);
    } else {
      rangeCycleCountRef.current = 1;
      setRangeCycleCount(1);
      onPlayPauseToggle(false);
      onPlaybackCycleComplete?.(currentAyahNumber);
    }
  };

  const handleTimeUpdate = () => {
    if (audioRef.current) {
      const cur = audioRef.current.currentTime;
      const dur = audioRef.current.duration || 1;
      setAudioProgress((cur / dur) * 100);
      onPlaybackProgress?.(cur, dur, playbackSpeedRef.current);
    }
  };

  const handleSeek = (e: React.MouseEvent<HTMLDivElement>) => {
    if (
      !audioRef.current ||
      !audioRef.current.duration ||
      !Number.isFinite(audioRef.current.duration)
    ) {
      return;
    }
    const rect = e.currentTarget.getBoundingClientRect();
    const clickX = e.clientX - rect.left;
    const percent = Math.max(0, Math.min(1, clickX / rect.width));
    audioRef.current.currentTime = percent * audioRef.current.duration;
    syncMediaSessionPositionState();
  };

  const handleSeekKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const audio = audioRef.current;
    if (!audio || !Number.isFinite(audio.duration) || audio.duration <= 0) return;
    const nextTime = computeSeekTimeFromKey({
      key: e.key,
      currentTime: audio.currentTime,
      duration: audio.duration,
      dir: 'ltr',
    });
    if (nextTime !== null) {
      e.preventDefault();
      audio.currentTime = nextTime;
      setAudioProgress((nextTime / audio.duration) * 100);
      syncMediaSessionPositionState();
    }
  };

  const handleDownloadSurah = async () => {
    if (isDownloading || isDownloaded) return;
    const targetKey = `${selectedReciter.serverKey}:${surahNumber}`;
    const targetAudioUrl = audioUrl;
    const controller = new AbortController();
    downloadAbortRef.current?.abort();
    downloadAbortRef.current = controller;
    downloadTargetRef.current = targetKey;

    try {
      setIsDownloading(true);
      setDownloadError(null);
      setDownloadProgress({ completed: 0, total: totalAyahs });
      await cacheSurahAudio(
        selectedReciter.serverKey,
        surahNumber,
        totalAyahs,
        (completed, total) => {
          if (downloadTargetRef.current === targetKey && !controller.signal.aborted) {
            setDownloadProgress({ completed, total });
          }
        },
        controller.signal
      );
      if (downloadTargetRef.current !== targetKey || controller.signal.aborted) return;
      setIsDownloaded(true);
      const blobUrl = await getCachedAudioBlobUrl(targetAudioUrl);
      if (downloadTargetRef.current !== targetKey || controller.signal.aborted) {
        if (blobUrl) URL.revokeObjectURL(blobUrl);
        return;
      }
      if (blobUrl) {
        if (activeBlobUrlRef.current) {
          URL.revokeObjectURL(activeBlobUrlRef.current);
        }
        activeBlobUrlRef.current = blobUrl;
        setResolvedAudioSource({ forUrl: targetAudioUrl, src: blobUrl });
      }
    } catch (err: any) {
      if (
        err?.name === 'AbortError' ||
        controller.signal.aborted ||
        downloadTargetRef.current !== targetKey
      ) {
        return;
      }
      console.error('Audio download caching failed:', err);
      setDownloadError(err?.message || t('تعذر تحميل التلاوات', 'Failed to download audio'));
      setIsDownloaded(false);
    } finally {
      if (downloadTargetRef.current === targetKey) {
        setIsDownloading(false);
        setDownloadProgress(null);
      }
    }
  };

  const handleRetryPlayback = () => {
    setAudioError(null);
    if (audioRef.current && activeAudioSrc) {
      audioRef.current.playbackRate = playbackSpeedRef.current;
      audioRef.current.play().catch(() => {});
    }
    onPlayPauseToggle(true);
  };

  const handleAudioError = (e: React.SyntheticEvent<HTMLAudioElement, Event>) => {
    const srcAttr = e.currentTarget.getAttribute('src');
    if (!srcAttr) return;
    if (activeAudioSrc?.startsWith('blob:') && audioUrl) {
      setResolvedAudioSource({ forUrl: audioUrl, src: audioUrl });
      return;
    }
    console.warn('Audio playback/stream error occurred:', e);
    if (isPlayingRef.current) {
      setAudioError(
        t(
          'تعذر تحميل ملف التلاوة، يرجى التحقق من اتصال الإنترنت',
          'Unable to load recitation audio, check your connection'
        )
      );
    }
    onPlayPauseToggle(false);
  };

  const syncPlaybackRate = (e: React.SyntheticEvent<HTMLAudioElement, Event>) => {
    e.currentTarget.playbackRate = playbackSpeedRef.current;
    setAudioError(null);
    syncMediaSessionPositionState();
  };

  const cycleRepeatMode = () => {
    if (repeatMode === 'none') setRepeatMode('2-times');
    else if (repeatMode === '2-times') setRepeatMode('3-times');
    else if (repeatMode === '3-times') setRepeatMode('loop');
    else setRepeatMode('none');
  };

  const toggleRangeLoop = () => {
    const next = !isRangeLoopEnabled;
    setIsRangeLoopEnabled(next);
    rangeCycleCountRef.current = 1;
    setRangeCycleCount(1);
    if (next) {
      const safeStart = Math.max(1, Math.min(totalAyahs, currentAyahNumber));
      const safeEnd = Math.min(totalAyahs, Math.max(safeStart, safeStart + 2));
      setRangeStartAyah(safeStart);
      setRangeEndAyah(safeEnd);
    }
  };

  const changeRangeBound = (rawValue: string, bound: 'start' | 'end') => {
    const next = resolveAudioRangeSelection(rangeStartAyah, rangeEndAyah, rawValue, totalAyahs, bound);
    setRangeStartAyah(next.start);
    setRangeEndAyah(next.end);
    rangeCycleCountRef.current = 1;
    setRangeCycleCount(1);
  };

  const changeRangeRepeatTarget = (target: 2 | 3 | 'loop') => {
    setRangeRepeatTarget(target);
    rangeCycleCountRef.current = 1;
    setRangeCycleCount(1);
  };

  const playSelectedRange = () => {
    const start = Math.min(rangeStartAyah, rangeEndAyah);
    rangeCycleCountRef.current = 1;
    setRangeCycleCount(1);
    onAyahChange(start);
    onPlayPauseToggle(true);
  };

  return {
    audioRef,
    activeAudioSrc,
    selectedReciter,
    setSelectedReciter,
    displaySurahName,
    displayReciterName,
    displayReciterStyle,
    playbackSpeed,
    setPlaybackSpeed,
    repeatMode,
    repeatCounter,
    cycleRepeatMode,
    isRangeLoopEnabled,
    rangeStartAyah,
    rangeEndAyah,
    rangeRepeatTarget,
    rangeCycleCount,
    toggleRangeLoop,
    changeRangeBound,
    changeRangeRepeatTarget,
    playSelectedRange,
    khatmaTimerMinutes,
    setKhatmaTimerMinutes,
    timeRemaining,
    isExpanded,
    setIsExpanded,
    isDownloaded,
    isDownloading,
    downloadProgress,
    downloadError,
    audioError,
    setAudioError,
    isMinimizedInFullScreen,
    setIsMinimizedInFullScreen,
    audioProgress,
    handleAudioEnded,
    handleTimeUpdate,
    handleSeek,
    handleSeekKeyDown,
    handleDownloadSurah,
    handleRetryPlayback,
    handleAudioError,
    syncPlaybackRate,
  };
}
