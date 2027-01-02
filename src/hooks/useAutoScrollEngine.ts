import { useCallback, useEffect, useRef, useState } from 'react';
import { Ayah, MushafPageData } from '../data/quranService';
import { READER_PREFS_KEY } from '../utils/userBackup';
import { safeLocalStorage } from '../utils/safeStorage';
import { useWakeLock } from './useWakeLock';
import {
  AutoScrollNoticeReason,
  MAX_AUTO_SCROLL_SPEED,
  MIN_AUTO_SCROLL_SPEED,
  clampAutoScrollDeltaSeconds,
  computeAutoScrollPxPerSec,
  computeReciterSyncStepScrollTop,
  computeReciterSyncTargetScrollTop,
  computeShortPageDwellMs,
  resolveAutoScrollEndAction,
  resolveAutoScrollStateOnAudioChange,
  resolveReciterFollowBehavior,
  resolveScrollEndStopReason,
  shouldPauseAtAyahBand,
  stepAutoScrollSpeed,
} from '../utils/mushafGestures';
import {
  ReaderMode,
  StoredReaderPrefs,
  getDefaultAdaptiveScrollPace,
  getDefaultAutoScrollSpeed,
} from '../components/reader/readerPrefs';

export interface UseAutoScrollEngineOptions {
  containerRef: React.MutableRefObject<HTMLDivElement | null>;
  ayahRefs: React.MutableRefObject<Record<string, HTMLElement | null>>;
  pageStreamRef: React.MutableRefObject<MushafPageData[]>;
  mushafPageNumberRef: React.MutableRefObject<number>;
  readerModeRef: React.MutableRefObject<ReaderMode>;
  readerMode: ReaderMode;
  surahNumber: number;
  surahAyahs: Ayah[];
  activeAyahNumber: number;
  pageStreamAnchor: number;
  pageJumpNonce: number;
  isLoadingPage: boolean;
  failedPreloadPage: number | null;
  autoAdvancePage: boolean;
  fontSize: number;
  isPlayingAudio?: boolean;
  isSmartScrollActive: boolean;
  currentTime?: number;
  duration?: number;
  playbackRate: number;
  prefsReloadNonce: number;
  isManualHighlightModeRef: React.MutableRefObject<boolean>;
  manualHighlightRef: React.MutableRefObject<unknown>;
  onNavigateToAyah?: (surahNumber: number, ayahNumber: number) => void;
  syncVisibleStreamPage: (force?: boolean) => void;
  clearGestureStartsRef?: React.MutableRefObject<(() => void) | null>;
}

export function useAutoScrollEngine({
  containerRef,
  ayahRefs,
  pageStreamRef,
  mushafPageNumberRef,
  readerModeRef,
  readerMode,
  surahNumber,
  surahAyahs,
  activeAyahNumber,
  pageStreamAnchor,
  pageJumpNonce,
  isLoadingPage,
  failedPreloadPage,
  autoAdvancePage,
  fontSize,
  isPlayingAudio,
  isSmartScrollActive,
  currentTime,
  duration,
  playbackRate,
  prefsReloadNonce,
  isManualHighlightModeRef,
  manualHighlightRef,
  onNavigateToAyah,
  syncVisibleStreamPage,
  clearGestureStartsRef,
}: UseAutoScrollEngineOptions) {
  const [isAutoScrolling, setIsAutoScrolling] = useState<boolean>(false);
  const [isAutoScrollPaused, setIsAutoScrollPaused] = useState<boolean>(false);
  const [scrollMode, setScrollMode] = useState<'reciter-sync' | 'manual-speed'>('reciter-sync');
  const [autoScrollSpeed, setAutoScrollSpeed] = useState<number>(() => getDefaultAutoScrollSpeed());
  const [adaptiveScrollPace, setAdaptiveScrollPace] = useState<boolean>(() =>
    getDefaultAdaptiveScrollPace()
  );
  const [pauseAtAyahEnds, setPauseAtAyahEnds] = useState<boolean>(false);
  const [isPausedAtAyah, setIsPausedAtAyah] = useState<boolean>(false);
  const [isAdvancingPageUi, setIsAdvancingPageUi] = useState<boolean>(false);
  const [isUserInteracting, setIsUserInteracting] = useState<boolean>(false);
  const [autoScrollNotice, setAutoScrollNotice] = useState<{
    reason: AutoScrollNoticeReason;
    page?: number;
  } | null>(null);

  // Synced refs for 60fps loop (zero re-subscriptions on tick)
  const currentTimeRef = useRef(currentTime);
  const durationRef = useRef(duration);
  const playbackRateRef = useRef(playbackRate);
  const activeAyahNumberRef = useRef(activeAyahNumber);
  currentTimeRef.current = currentTime;
  durationRef.current = duration;
  playbackRateRef.current = playbackRate;
  activeAyahNumberRef.current = activeAyahNumber;

  const isPausedAtAyahRef = useRef<boolean>(false);
  isPausedAtAyahRef.current = isPausedAtAyah;
  const isAdvancingPageUiRef = useRef<boolean>(false);
  const setAdvancingPageUiSafe = useCallback((next: boolean) => {
    if (isAdvancingPageUiRef.current !== next) {
      isAdvancingPageUiRef.current = next;
      setIsAdvancingPageUi(next);
    }
  }, []);

  const pausedAyahsHistory = useRef<Set<string>>(new Set());
  const prevAyahBottomsRef = useRef<Map<string, number>>(new Map());
  const failedPreloadPageRef = useRef<number | null>(failedPreloadPage);
  failedPreloadPageRef.current = failedPreloadPage;
  const isTabHiddenRef = useRef<boolean>(false);
  const lastAyahPauseCheckAtRef = useRef<number>(0);
  const autoScrollNoticeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const autoScrollSpeedRef = useRef<number>(autoScrollSpeed);
  autoScrollSpeedRef.current = autoScrollSpeed;
  const fontSizeRef = useRef<number>(fontSize);
  fontSizeRef.current = fontSize;
  const adaptiveScrollPaceRef = useRef<boolean>(adaptiveScrollPace);
  adaptiveScrollPaceRef.current = adaptiveScrollPace;
  const scrollModeRef = useRef(scrollMode);
  scrollModeRef.current = scrollMode;

  const preciseScrollTop = useRef<number>(0);
  const lastProgrammaticScrollTopRef = useRef<number>(0);
  const lastProgrammaticWriteAtRef = useRef<number>(0);
  const programmaticSmoothScrollUntilRef = useRef<number>(0);
  const reciteButtonSyncPendingRef = useRef<boolean>(false);
  const isTouchActive = useRef<boolean>(false);
  const lastTouchEventAtRef = useRef<number>(0);
  const didManualDragRef = useRef<boolean>(false);
  const isManualOverrideRef = useRef<boolean>(false);
  const preloadWaitStartAtRef = useRef<number | null>(null);

  const isEngineActive = isAutoScrolling || (Boolean(isPlayingAudio) && isSmartScrollActive);
  useWakeLock(isEngineActive && !isAutoScrollPaused);

  const isEngineActiveRef = useRef<boolean>(isEngineActive);
  isEngineActiveRef.current = isEngineActive;
  const isAutoScrollingRef = useRef<boolean>(isAutoScrolling);
  isAutoScrollingRef.current = isAutoScrolling;
  const isAutoScrollPausedRef = useRef<boolean>(isAutoScrollPaused);
  isAutoScrollPausedRef.current = isAutoScrollPaused;
  const isPlayingAudioRef = useRef<boolean>(Boolean(isPlayingAudio));
  isPlayingAudioRef.current = Boolean(isPlayingAudio);
  const pauseAtAyahEndsRef = useRef<boolean>(pauseAtAyahEnds);
  pauseAtAyahEndsRef.current = pauseAtAyahEnds;
  const onNavigateToAyahRef = useRef(onNavigateToAyah);
  onNavigateToAyahRef.current = onNavigateToAyah;
  const surahAyahsRef = useRef(surahAyahs);
  surahAyahsRef.current = surahAyahs;

  const isLoadingPageRef = useRef<boolean>(isLoadingPage);
  isLoadingPageRef.current = isLoadingPage;
  const autoAdvancePageRef = useRef<boolean>(autoAdvancePage);
  autoAdvancePageRef.current = autoAdvancePage;
  const surahNumberRef = useRef<number>(surahNumber);
  surahNumberRef.current = surahNumber;

  const interactionTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pauseAyahTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pageAdvanceTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isAdvancingPageRef = useRef<boolean>(false);
  const shortPageStartTimeRef = useRef<number | null>(null);

  const speedHoldTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const speedHoldIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const speedHoldDidRepeatRef = useRef<boolean>(false);

  const getScrollBehavior = useCallback((): ScrollBehavior => {
    if (
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    ) {
      return 'auto';
    }
    return 'smooth';
  }, []);

  const syncScrollTopBaseline = useCallback(
    (explicitTop?: number) => {
      if (explicitTop !== undefined) {
        preciseScrollTop.current = explicitTop;
        lastProgrammaticScrollTopRef.current = explicitTop;
        return;
      }
      if (containerRef.current) {
        const top = containerRef.current.scrollTop;
        preciseScrollTop.current = top;
        lastProgrammaticScrollTopRef.current = top;
      }
    },
    [containerRef]
  );

  const cancelPageAdvance = useCallback(
    (safe = true) => {
      if (pageAdvanceTimeoutRef.current) {
        clearTimeout(pageAdvanceTimeoutRef.current);
        pageAdvanceTimeoutRef.current = null;
      }
      isAdvancingPageRef.current = false;
      if (safe) {
        setAdvancingPageUiSafe(false);
      } else {
        isAdvancingPageUiRef.current = false;
        setIsAdvancingPageUi(false);
      }
      shortPageStartTimeRef.current = null;
    },
    [setAdvancingPageUiSafe]
  );

  // Sync restored speed preferences when prefsReloadNonce updates
  useEffect(() => {
    if (prefsReloadNonce > 0) {
      setAutoScrollSpeed(getDefaultAutoScrollSpeed());
      setAdaptiveScrollPace(getDefaultAdaptiveScrollPace());
    }
  }, [prefsReloadNonce]);

  // Persist autoScrollSpeed & adaptiveScrollPace cleanly
  useEffect(() => {
    const prev = safeLocalStorage.getJSON<StoredReaderPrefs>(READER_PREFS_KEY, {});
    safeLocalStorage.setJSON(READER_PREFS_KEY, {
      ...prev,
      autoScrollSpeed,
      adaptiveScrollPace,
    });
  }, [autoScrollSpeed, adaptiveScrollPace]);

  const clearSpeedHoldTimers = useCallback(() => {
    if (speedHoldTimeoutRef.current) {
      clearTimeout(speedHoldTimeoutRef.current);
      speedHoldTimeoutRef.current = null;
    }
    if (speedHoldIntervalRef.current) {
      clearInterval(speedHoldIntervalRef.current);
      speedHoldIntervalRef.current = null;
    }
  }, []);

  const applyFineSpeedStep = useCallback(
    (direction: 1 | -1) => {
      const next = stepAutoScrollSpeed(autoScrollSpeedRef.current, direction);
      autoScrollSpeedRef.current = next;
      setAutoScrollSpeed(next);
      setScrollMode('manual-speed');
      if (
        (direction === 1 && next >= MAX_AUTO_SCROLL_SPEED) ||
        (direction === -1 && next <= MIN_AUTO_SCROLL_SPEED)
      ) {
        clearSpeedHoldTimers();
      }
    },
    [clearSpeedHoldTimers]
  );

  const handleSpeedHoldStart = useCallback(
    (direction: 1 | -1) => {
      clearSpeedHoldTimers();
      speedHoldDidRepeatRef.current = false;
      speedHoldTimeoutRef.current = setTimeout(() => {
        speedHoldDidRepeatRef.current = true;
        applyFineSpeedStep(direction);
        speedHoldIntervalRef.current = setInterval(() => {
          applyFineSpeedStep(direction);
        }, 95);
      }, 360);
    },
    [clearSpeedHoldTimers, applyFineSpeedStep]
  );

  const handleSpeedStepClick = useCallback(
    (direction: 1 | -1) => {
      clearSpeedHoldTimers();
      if (speedHoldDidRepeatRef.current) {
        speedHoldDidRepeatRef.current = false;
        return;
      }
      applyFineSpeedStep(direction);
    },
    [clearSpeedHoldTimers, applyFineSpeedStep]
  );

  const showAutoScrollNotice = useCallback((reason: AutoScrollNoticeReason, page?: number) => {
    if (autoScrollNoticeTimerRef.current) {
      clearTimeout(autoScrollNoticeTimerRef.current);
      autoScrollNoticeTimerRef.current = null;
    }
    setAutoScrollNotice({ reason, page });
    if (reason !== 'offline-preload-failed') {
      autoScrollNoticeTimerRef.current = setTimeout(() => {
        setAutoScrollNotice(null);
        autoScrollNoticeTimerRef.current = null;
      }, 7000);
    }
  }, []);

  useEffect(() => {
    return () => {
      if (interactionTimeoutRef.current) clearTimeout(interactionTimeoutRef.current);
      if (pauseAyahTimeoutRef.current) clearTimeout(pauseAyahTimeoutRef.current);
      if (pageAdvanceTimeoutRef.current) clearTimeout(pageAdvanceTimeoutRef.current);
      if (autoScrollNoticeTimerRef.current) clearTimeout(autoScrollNoticeTimerRef.current);
      clearSpeedHoldTimers();
    };
  }, [clearSpeedHoldTimers]);

  // Pause timers cleanly when app goes to background or phone screen locks, and recover from swallowed touch/visibility events in Brave PWA
  useEffect(() => {
    if (typeof document === 'undefined' || typeof window === 'undefined') return;
    const syncVisibility = () => {
      const hidden = document.visibilityState === 'hidden';
      isTabHiddenRef.current = hidden;
      if (hidden) {
        isTouchActive.current = false;
        didManualDragRef.current = false;
        if (pauseAyahTimeoutRef.current) {
          clearTimeout(pauseAyahTimeoutRef.current);
          pauseAyahTimeoutRef.current = null;
        }
        if (pageAdvanceTimeoutRef.current) {
          clearTimeout(pageAdvanceTimeoutRef.current);
          pageAdvanceTimeoutRef.current = null;
          isAdvancingPageRef.current = false;
          setAdvancingPageUiSafe(false);
        }
        if (isPausedAtAyahRef.current) {
          isPausedAtAyahRef.current = false;
          setIsPausedAtAyah(false);
        }
      } else if (containerRef.current) {
        syncScrollTopBaseline();
        prevAyahBottomsRef.current.clear();
      }
    };

    const clearStuckTouch = () => {
      if (isTouchActive.current) {
        isTouchActive.current = false;
        didManualDragRef.current = false;
        clearGestureStartsRef?.current?.();
      }
    };

    const handleWindowTouchEnd = (ev: TouchEvent) => {
      if (ev.touches.length === 0) {
        clearStuckTouch();
      }
    };

    const handleWindowBlur = () => {
      clearStuckTouch();
    };

    const handleWindowFocusOrShow = () => {
      isTabHiddenRef.current = document.visibilityState === 'hidden';
      clearStuckTouch();
      syncScrollTopBaseline();
    };

    syncVisibility();
    document.addEventListener('visibilitychange', syncVisibility);
    window.addEventListener('focus', handleWindowFocusOrShow);
    window.addEventListener('pageshow', handleWindowFocusOrShow);
    window.addEventListener('blur', handleWindowBlur);
    window.addEventListener('touchend', handleWindowTouchEnd, { passive: true });
    window.addEventListener('touchcancel', clearStuckTouch, { passive: true });
    window.addEventListener('pointerup', clearStuckTouch, { passive: true });
    window.addEventListener('pointercancel', clearStuckTouch, { passive: true });

    return () => {
      document.removeEventListener('visibilitychange', syncVisibility);
      window.removeEventListener('focus', handleWindowFocusOrShow);
      window.removeEventListener('pageshow', handleWindowFocusOrShow);
      window.removeEventListener('blur', handleWindowBlur);
      window.removeEventListener('touchend', handleWindowTouchEnd);
      window.removeEventListener('touchcancel', clearStuckTouch);
      window.removeEventListener('pointerup', clearStuckTouch);
      window.removeEventListener('pointercancel', clearStuckTouch);
    };
  }, [containerRef, clearGestureStartsRef, setAdvancingPageUiSafe, syncScrollTopBaseline]);

  useEffect(() => {
    if (!isEngineActive || isAutoScrollPaused || !autoAdvancePage) {
      cancelPageAdvance(true);
    }
    if (isEngineActive && autoScrollNotice) {
      setAutoScrollNotice(null);
    }
    if (!isEngineActive) {
      if (interactionTimeoutRef.current) clearTimeout(interactionTimeoutRef.current);
      isTouchActive.current = false;
      didManualDragRef.current = false;
      isManualOverrideRef.current = false;
      setIsUserInteracting(false);
    }
  }, [isEngineActive, isAutoScrollPaused, autoAdvancePage, autoScrollNotice, cancelPageAdvance]);

  useEffect(() => {
    cancelPageAdvance(true);
    prevAyahBottomsRef.current.clear();
  }, [readerMode, cancelPageAdvance]);

  useEffect(() => {
    syncScrollTopBaseline();
  }, [surahNumber, isAutoScrolling, syncScrollTopBaseline]);

  const scheduleManualResume = useCallback(
    (delayMs?: number) => {
      if (interactionTimeoutRef.current) clearTimeout(interactionTimeoutRef.current);
      const waitMs =
        delayMs ?? (isPlayingAudioRef.current && scrollModeRef.current === 'reciter-sync' ? 2400 : 1200);
      interactionTimeoutRef.current = setTimeout(() => {
        if (isTouchActive.current) return;
        isManualOverrideRef.current = false;
        setIsUserInteracting(false);
        syncScrollTopBaseline();
      }, waitMs);
    },
    [syncScrollTopBaseline]
  );

  const activateManualOverride = useCallback(
    (clearAyahPauseHistory = false) => {
      syncScrollTopBaseline();
      if (!isEngineActiveRef.current) return;

      isManualOverrideRef.current = true;
      setIsUserInteracting(true);

      cancelPageAdvance(true);

      if (pauseAyahTimeoutRef.current) {
        clearTimeout(pauseAyahTimeoutRef.current);
        pauseAyahTimeoutRef.current = null;
      }
      isPausedAtAyahRef.current = false;
      setIsPausedAtAyah(false);

      if (clearAyahPauseHistory) {
        pausedAyahsHistory.current.clear();
        prevAyahBottomsRef.current.clear();
      }
    },
    [cancelPageAdvance, syncScrollTopBaseline]
  );

  const resumeAutoReading = useCallback(() => {
    if (interactionTimeoutRef.current) clearTimeout(interactionTimeoutRef.current);
    isTouchActive.current = false;
    didManualDragRef.current = false;
    isManualOverrideRef.current = false;
    setIsUserInteracting(false);
    syncScrollTopBaseline();
  }, [syncScrollTopBaseline]);

  // Clear paused history when anchor, surah, or mode changes or auto-scroll restarts
  useEffect(() => {
    pausedAyahsHistory.current.clear();
    prevAyahBottomsRef.current.clear();
    if (pauseAyahTimeoutRef.current) {
      clearTimeout(pauseAyahTimeoutRef.current);
      pauseAyahTimeoutRef.current = null;
    }
    isPausedAtAyahRef.current = false;
    setIsPausedAtAyah(false);
  }, [surahNumber, pageStreamAnchor, pageJumpNonce, readerMode, isAutoScrolling]);

  // Reset scroll top & transition guard when moving to a new Surah in full-surah mode (preserve target ayah > 1)
  useEffect(() => {
    if (readerModeRef.current !== 'surah') return;
    cancelPageAdvance(true);
    prevAyahBottomsRef.current.clear();
    if (isAutoScrollingRef.current && containerRef.current) {
      const targetAyah = activeAyahNumberRef.current;
      if (targetAyah > 1) {
        requestAnimationFrame(() => {
          const el = ayahRefs.current[`${surahNumberRef.current}:${targetAyah}`];
          if (el) {
            programmaticSmoothScrollUntilRef.current = performance.now() + 750;
            el.scrollIntoView({ behavior: getScrollBehavior(), block: 'center' });
          }
        });
      } else {
        containerRef.current.scrollTop = 0;
        syncScrollTopBaseline(0);
      }
    }
  }, [surahNumber, containerRef, ayahRefs, getScrollBehavior, cancelPageAdvance, syncScrollTopBaseline]);

  // Sync reciter mode when audio starts or stops without overwriting user's saved manual auto-scroll speed
  const prevIsPlayingAudioRef = useRef(isPlayingAudio);
  useEffect(() => {
    const wasPlaying = Boolean(prevIsPlayingAudioRef.current);
    const nextPlaying = Boolean(isPlayingAudio);
    prevIsPlayingAudioRef.current = nextPlaying;

    const transition = resolveAutoScrollStateOnAudioChange({
      wasPlaying,
      isPlaying: nextPlaying,
      isSmartScrollActive,
      isManualHighlightActive: Boolean(
        isManualHighlightModeRef.current || manualHighlightRef.current
      ),
    });

    if (nextPlaying && reciteButtonSyncPendingRef.current) {
      reciteButtonSyncPendingRef.current = false;
      setScrollMode('reciter-sync');
      setIsAutoScrolling(true);
      setIsAutoScrollPaused(false);
    } else {
      if (transition.shouldUpdateAutoScroll) {
        setIsAutoScrolling(transition.nextIsAutoScrolling);
      }
      if (transition.nextScrollMode) {
        setScrollMode(transition.nextScrollMode);
        setIsAutoScrollPaused(false);
      }
    }
    if (wasPlaying && !nextPlaying) {
      reciteButtonSyncPendingRef.current = false;
      setIsAutoScrollPaused(false);
      isPausedAtAyahRef.current = false;
      setIsPausedAtAyah(false);
      isManualOverrideRef.current = false;
    }
  }, [isPlayingAudio, isSmartScrollActive, isManualHighlightModeRef, manualHighlightRef]);

  // 60 FPS Auto-Scroll Engine (continuous seamless flow across Mushaf pages)
  useEffect(() => {
    if (!isEngineActive || isAutoScrollPaused) return;

    let animId: number;
    let lastTime: number | null = null;
    preloadWaitStartAtRef.current = null;

    syncScrollTopBaseline();

    const resolveActiveAyahEl = (): HTMLElement | null => {
      const activeNum = activeAyahNumberRef.current;
      const directEl = ayahRefs.current[`${surahNumberRef.current}:${activeNum}`];
      if (directEl) return directEl;

      // Multi-surah connected page fallback: find matching ayah or active word element in loaded stream
      if (readerModeRef.current === 'page') {
        const stream = pageStreamRef.current;
        for (const pg of stream) {
          for (const a of pg.ayahs) {
            if (a.numberInSurah === activeNum) {
              const candidate = ayahRefs.current[`${a.surahNumber}:${a.numberInSurah}`];
              if (candidate?.querySelector('[data-active-word="true"]')) {
                return candidate;
              }
            }
          }
        }
        for (const pg of stream) {
          for (const a of pg.ayahs) {
            if (a.numberInSurah === activeNum) {
              const candidate = ayahRefs.current[`${a.surahNumber}:${a.numberInSurah}`];
              if (candidate) return candidate;
            }
          }
        }
      }
      return null;
    };

    const triggerEndDecision = (delayMs: number) => {
      const decision = resolveAutoScrollEndAction({
        readerMode: readerModeRef.current,
        currentPage: mushafPageNumberRef.current,
        currentSurah: surahNumberRef.current,
        autoAdvancePage: autoAdvancePageRef.current,
        isLoadingPage: isLoadingPageRef.current,
        isAdvancingPage: isAdvancingPageRef.current,
        canNavigateSurah: typeof onNavigateToAyahRef.current === 'function',
      });

      if (decision.action === 'stop') {
        const reason = resolveScrollEndStopReason({
          readerMode: readerModeRef.current,
          currentPage: mushafPageNumberRef.current,
          currentSurah: surahNumberRef.current,
          autoAdvancePage: autoAdvancePageRef.current,
          failedPreloadPage: failedPreloadPageRef.current,
        });
        setAdvancingPageUiSafe(false);
        setIsAutoScrolling(false);
        showAutoScrollNotice(reason, failedPreloadPageRef.current ?? mushafPageNumberRef.current);
        return false;
      }

      if (decision.action === 'wait') {
        return true;
      }

      // In connected Mushaf page mode, fail gracefully instead of hanging forever if next page failed to load
      if (decision.action === 'advance-page') {
        if (failedPreloadPageRef.current !== null) {
          setAdvancingPageUiSafe(false);
          setIsAutoScrolling(false);
          showAutoScrollNotice('offline-preload-failed', failedPreloadPageRef.current);
          return false;
        }
        setAdvancingPageUiSafe(true);
        return true;
      }

      isAdvancingPageRef.current = true;
      setAdvancingPageUiSafe(true);
      shortPageStartTimeRef.current = null;
      if (pageAdvanceTimeoutRef.current) clearTimeout(pageAdvanceTimeoutRef.current);

      const executeAdvance = () => {
        pageAdvanceTimeoutRef.current = null;
        if (!isEngineActiveRef.current || isTabHiddenRef.current) {
          isAdvancingPageRef.current = false;
          setAdvancingPageUiSafe(false);
          return;
        }
        onNavigateToAyahRef.current?.(decision.nextSurah, 1);
      };

      if (delayMs <= 0) {
        executeAdvance();
      } else {
        pageAdvanceTimeoutRef.current = setTimeout(executeAdvance, delayMs);
      }
      return true;
    };

    const scrollLoop = (now: number) => {
      const container = containerRef.current;
      if (!container) {
        // Re-schedule safely instead of letting the animation loop die on transient layout remounts
        animId = requestAnimationFrame(scrollLoop);
        return;
      }

      // Unified rAF clock (avoids Brave timing-farbling mismatches with performance.now())
      if (lastTime === null) {
        lastTime = now;
      }
      const rawElapsed = (now - lastTime) / 1000;
      if (now > lastTime) {
        lastTime = now;
      }

      // Safety release if OS/PWA shell swallowed touchend/touchcancel for > 12s
      if (
        isTouchActive.current &&
        lastTouchEventAtRef.current > 0 &&
        Date.now() - lastTouchEventAtRef.current > 12000
      ) {
        isTouchActive.current = false;
        didManualDragRef.current = false;
      }

      const isCurrentlyHidden =
        typeof document !== 'undefined' && document.visibilityState === 'hidden';
      isTabHiddenRef.current = isCurrentlyHidden;

      if (
        isCurrentlyHidden ||
        isTouchActive.current ||
        isManualOverrideRef.current ||
        isPausedAtAyahRef.current
      ) {
        preciseScrollTop.current = container.scrollTop;
        animId = requestAnimationFrame(scrollLoop);
        return;
      }

      const followBehavior = resolveReciterFollowBehavior({
        isPlayingAudio: isPlayingAudioRef.current,
        scrollMode: scrollModeRef.current,
        isManualHighlightMode: isManualHighlightModeRef.current,
        hasManualHighlight: Boolean(manualHighlightRef.current),
        isExplicitNavigation: false,
      });

      if (followBehavior.shouldSyncReciterScroll) {
        const el = resolveActiveAyahEl();
        if (el) {
          // Batch all DOM reads before writing scrollTop to prevent layout thrashing
          const containerRect = container.getBoundingClientRect();
          const elRect = el.getBoundingClientRect();
          const activeWordEl = el.querySelector<HTMLElement>('[data-active-word="true"]');
          const wordRect = activeWordEl ? activeWordEl.getBoundingClientRect() : null;
          const currentScrollTop = container.scrollTop;
          const maxScrollTop = Math.max(0, container.scrollHeight - container.clientHeight);

          const curDur = durationRef.current;
          const curTime = currentTimeRef.current;
          const progress =
            curDur && curDur > 0 ? Math.max(0, Math.min(1, (curTime || 0) / curDur)) : 0;

          const targetScrollTop = computeReciterSyncTargetScrollTop({
            containerTop: containerRect.top,
            containerHeight: containerRect.height,
            currentScrollTop,
            maxScrollTop,
            ayahTop: elRect.top,
            ayahHeight: elRect.height,
            activeWordTop: wordRect && wordRect.height > 0 ? wordRect.top : null,
            activeWordHeight: wordRect && wordRect.height > 0 ? wordRect.height : null,
            progressRatio: progress,
          });

          if (Math.abs(currentScrollTop - preciseScrollTop.current) > 2) {
            preciseScrollTop.current = currentScrollTop;
          }

          const dt = clampAutoScrollDeltaSeconds(rawElapsed, 0.1) || 1 / 60;
          const syncStep = computeReciterSyncStepScrollTop({
            currentPreciseTop: preciseScrollTop.current,
            targetScrollTop,
            deltaSeconds: dt,
            playbackRate: playbackRateRef.current,
          });
          if (syncStep.shouldScroll) {
            preciseScrollTop.current = syncStep.nextPreciseTop;
            lastProgrammaticWriteAtRef.current = performance.now();
            container.scrollTop = syncStep.nextPreciseTop;
            lastProgrammaticScrollTopRef.current = container.scrollTop;
            syncVisibleStreamPage(false);
          }
        }
      } else if (isAutoScrollingRef.current) {
        // Under Brave timing coarsening/farbling, equal timestamps still advance smoothly at 1/60s instead of freezing
        const elapsed = rawElapsed > 0 ? clampAutoScrollDeltaSeconds(rawElapsed, 0.1) : 1 / 60;

        if (isLoadingPageRef.current || isAdvancingPageRef.current) {
          preciseScrollTop.current = container.scrollTop;
          lastProgrammaticScrollTopRef.current = container.scrollTop;
          animId = requestAnimationFrame(scrollLoop);
          return;
        }

        const maxScroll = Math.max(0, container.scrollHeight - container.clientHeight);
        const streamList = pageStreamRef.current;
        const lastLoadedPageNum =
          streamList[streamList.length - 1]?.pageNumber ?? mushafPageNumberRef.current;
        const hasMorePagesToStream =
          readerModeRef.current === 'page' &&
          autoAdvancePageRef.current &&
          lastLoadedPageNum < 604;

        const handlePreloadWaitGuard = () => {
          if (failedPreloadPageRef.current !== null) {
            preloadWaitStartAtRef.current = null;
            setAdvancingPageUiSafe(false);
            setIsAutoScrolling(false);
            showAutoScrollNotice('offline-preload-failed', failedPreloadPageRef.current);
            return false;
          }
          const nowMs = Date.now();
          if (preloadWaitStartAtRef.current === null) {
            preloadWaitStartAtRef.current = nowMs;
          } else if (nowMs - preloadWaitStartAtRef.current >= 12000) {
            preloadWaitStartAtRef.current = null;
            setAdvancingPageUiSafe(false);
            setIsAutoScrolling(false);
            showAutoScrollNotice('offline-preload-failed', lastLoadedPageNum + 1);
            return false;
          }
          setAdvancingPageUiSafe(true);
          return true;
        };

        if (maxScroll <= 8) {
          if (hasMorePagesToStream) {
            if (!handlePreloadWaitGuard()) return;
            animId = requestAnimationFrame(scrollLoop);
            return;
          }
          preloadWaitStartAtRef.current = null;
          if (shortPageStartTimeRef.current === null) {
            shortPageStartTimeRef.current = now;
          }
          const dwellMs = computeShortPageDwellMs(autoScrollSpeedRef.current);
          if (now - shortPageStartTimeRef.current >= dwellMs) {
            const shouldContinue = triggerEndDecision(0);
            if (!shouldContinue) return;
          }
          animId = requestAnimationFrame(scrollLoop);
          return;
        }

        shortPageStartTimeRef.current = null;
        const pxPerSec = computeAutoScrollPxPerSec(
          autoScrollSpeedRef.current,
          fontSizeRef.current,
          adaptiveScrollPaceRef.current
        );
        preciseScrollTop.current += pxPerSec * elapsed;

        if (preciseScrollTop.current >= maxScroll - 4) {
          lastProgrammaticWriteAtRef.current = performance.now();
          container.scrollTop = maxScroll;
          preciseScrollTop.current = maxScroll;
          lastProgrammaticScrollTopRef.current = container.scrollTop;
          syncVisibleStreamPage(true);
          if (hasMorePagesToStream) {
            if (!handlePreloadWaitGuard()) return;
            animId = requestAnimationFrame(scrollLoop);
            return;
          }
          preloadWaitStartAtRef.current = null;
          const shouldContinue = triggerEndDecision(650);
          if (!shouldContinue) return;
          animId = requestAnimationFrame(scrollLoop);
          return;
        }

        preloadWaitStartAtRef.current = null;

        // Read pause-at-ayah-end measurements BEFORE writing scrollTop (zero read-after-write thrashing),
        // throttled to ~20Hz and restricted to visible/nearby pages with edge-crossing detection.
        let triggeredPauseKey: string | null = null;
        if (pauseAtAyahEndsRef.current && now - lastAyahPauseCheckAtRef.current >= 50) {
          lastAyahPauseCheckAtRef.current = now;
          const containerRect = container.getBoundingClientRect();
          const focalLine = containerRect.top + containerRect.height * 0.4;
          const activePageNum = mushafPageNumberRef.current;

          const candidateKeys: string[] = [];
          if (readerModeRef.current === 'page') {
            for (const pg of streamList) {
              if (Math.abs(pg.pageNumber - activePageNum) > 1) continue;
              for (const a of pg.ayahs) {
                candidateKeys.push(`${a.surahNumber}:${a.numberInSurah}`);
              }
            }
          } else {
            const sNum = surahNumberRef.current;
            for (const a of surahAyahsRef.current) {
              candidateKeys.push(`${sNum}:${a.numberInSurah}`);
            }
          }

          for (const key of candidateKeys) {
            if (pausedAyahsHistory.current.has(key)) continue;
            const el = ayahRefs.current[key];
            if (!el) continue;
            const rectBottom = el.getBoundingClientRect().bottom;
            const prevBottom = prevAyahBottomsRef.current.get(key);
            if (shouldPauseAtAyahBand(rectBottom, focalLine, prevBottom, 18)) {
              triggeredPauseKey = key;
              break;
            }
            if (rectBottom > containerRect.top - 120 && rectBottom < containerRect.bottom + 240) {
              prevAyahBottomsRef.current.set(key, rectBottom);
            } else if (prevBottom !== undefined) {
              prevAyahBottomsRef.current.delete(key);
            }
          }
        }

        if (triggeredPauseKey) {
          pausedAyahsHistory.current.add(triggeredPauseKey);
          prevAyahBottomsRef.current.delete(triggeredPauseKey);
          isPausedAtAyahRef.current = true;
          setIsPausedAtAyah(true);
          if (pauseAyahTimeoutRef.current) clearTimeout(pauseAyahTimeoutRef.current);
          pauseAyahTimeoutRef.current = setTimeout(() => {
            pauseAyahTimeoutRef.current = null;
            isPausedAtAyahRef.current = false;
            setIsPausedAtAyah(false);
            syncScrollTopBaseline();
          }, 1300);
          animId = requestAnimationFrame(scrollLoop);
          return;
        }

        setAdvancingPageUiSafe(false);
        lastProgrammaticWriteAtRef.current = performance.now();
        container.scrollTop = preciseScrollTop.current;
        lastProgrammaticScrollTopRef.current = container.scrollTop;
        syncVisibleStreamPage(false);
      }

      animId = requestAnimationFrame(scrollLoop);
    };

    animId = requestAnimationFrame(scrollLoop);
    return () => cancelAnimationFrame(animId);
  }, [
    isEngineActive,
    isAutoScrollPaused,
    containerRef,
    ayahRefs,
    pageStreamRef,
    mushafPageNumberRef,
    readerModeRef,
    isManualHighlightModeRef,
    manualHighlightRef,
    syncVisibleStreamPage,
    setAdvancingPageUiSafe,
    showAutoScrollNotice,
    syncScrollTopBaseline,
  ]);

  return {
    // State
    isAutoScrolling,
    setIsAutoScrolling,
    isAutoScrollPaused,
    setIsAutoScrollPaused,
    scrollMode,
    setScrollMode,
    autoScrollSpeed,
    setAutoScrollSpeed,
    adaptiveScrollPace,
    setAdaptiveScrollPace,
    pauseAtAyahEnds,
    setPauseAtAyahEnds,
    isPausedAtAyah,
    setIsPausedAtAyah,
    isAdvancingPageUi,
    isUserInteracting,
    setIsUserInteracting,
    autoScrollNotice,
    setAutoScrollNotice,
    isEngineActive,

    // Refs shared with gestures & navigation
    preciseScrollTop,
    lastProgrammaticScrollTopRef,
    lastProgrammaticWriteAtRef,
    programmaticSmoothScrollUntilRef,
    reciteButtonSyncPendingRef,
    isTouchActive,
    lastTouchEventAtRef,
    didManualDragRef,
    isManualOverrideRef,
    isEngineActiveRef,
    scrollModeRef,
    mushafPageNumberRef,
    readerModeRef,
    interactionTimeoutRef,
    pausedAyahsHistory,
    prevAyahBottomsRef,

    // Helpers & Handlers
    getScrollBehavior,
    syncScrollTopBaseline,
    cancelPageAdvance,
    clearSpeedHoldTimers,
    handleSpeedHoldStart,
    handleSpeedStepClick,
    scheduleManualResume,
    activateManualOverride,
    resumeAutoReading,
  };
}
