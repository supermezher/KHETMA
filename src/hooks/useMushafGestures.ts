import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  computePinchFontSize,
  isInteractiveTapTarget,
  isTouchManualDrag,
  isWithinProgrammaticScrollTolerance,
  resolveRtlPageSwipeDelta,
  shouldToggleImmersiveTap,
} from '../utils/mushafGestures';
import { ReaderMode } from '../components/reader/readerPrefs';

export interface UseMushafGesturesOptions {
  containerRef: React.MutableRefObject<HTMLDivElement | null>;
  readerMode: ReaderMode;
  fontSize: number;
  setFontSize: (next: number) => void;
  hasOpenOverlay: boolean;
  onDismissOverlays: () => void;
  onToggleChromeHidden: () => void;
  onStepMushafPage: (delta: number) => void;
  syncVisibleStreamPage: (force?: boolean) => void;
  // Engine coordination refs & callbacks
  isTouchActive: React.MutableRefObject<boolean>;
  lastTouchEventAtRef: React.MutableRefObject<number>;
  didManualDragRef: React.MutableRefObject<boolean>;
  isManualOverrideRef: React.MutableRefObject<boolean>;
  isEngineActiveRef: React.MutableRefObject<boolean>;
  preciseScrollTop: React.MutableRefObject<number>;
  lastProgrammaticScrollTopRef: React.MutableRefObject<number>;
  lastProgrammaticWriteAtRef: React.MutableRefObject<number>;
  programmaticSmoothScrollUntilRef: React.MutableRefObject<number>;
  interactionTimeoutRef: React.MutableRefObject<ReturnType<typeof setTimeout> | null>;
  pausedAyahsHistory: React.MutableRefObject<Set<string>>;
  prevAyahBottomsRef: React.MutableRefObject<Map<string, number>>;
  setIsUserInteracting: (next: boolean) => void;
  activateManualOverride: (clearAyahPauseHistory?: boolean) => void;
  scheduleManualResume: (delayMs?: number) => void;
  clearGestureStartsRef?: React.MutableRefObject<(() => void) | null>;
}

export function useMushafGestures({
  containerRef,
  readerMode,
  fontSize,
  setFontSize,
  hasOpenOverlay,
  onDismissOverlays,
  onToggleChromeHidden,
  onStepMushafPage,
  syncVisibleStreamPage,
  isTouchActive,
  lastTouchEventAtRef,
  didManualDragRef,
  isManualOverrideRef,
  isEngineActiveRef,
  preciseScrollTop,
  lastProgrammaticScrollTopRef,
  lastProgrammaticWriteAtRef,
  programmaticSmoothScrollUntilRef,
  interactionTimeoutRef,
  pausedAyahsHistory,
  prevAyahBottomsRef,
  setIsUserInteracting,
  activateManualOverride,
  scheduleManualResume,
  clearGestureStartsRef,
}: UseMushafGesturesOptions) {
  const [pinchSizePreview, setPinchSizePreview] = useState<number | null>(null);

  const tapStartRef = useRef<{ x: number; y: number; time: number; interactive: boolean } | null>(
    null
  );
  const pinchStartRef = useRef<{ dist: number; initialSize: number } | null>(null);
  const swipeStartRef = useRef<{ x: number; y: number } | null>(null);
  const didPinchRef = useRef<boolean>(false);
  const didSwipeRef = useRef<boolean>(false);
  const didLongPressMenuRef = useRef<boolean>(false);
  const pinchPreviewTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearGestureStarts = useCallback(() => {
    swipeStartRef.current = null;
    pinchStartRef.current = null;
  }, []);

  if (clearGestureStartsRef) {
    clearGestureStartsRef.current = clearGestureStarts;
  }

  const markLongPressMenu = useCallback(() => {
    didLongPressMenuRef.current = true;
  }, []);

  useEffect(() => {
    return () => {
      if (pinchPreviewTimerRef.current) {
        clearTimeout(pinchPreviewTimerRef.current);
      }
      if (clearGestureStartsRef && clearGestureStartsRef.current === clearGestureStarts) {
        clearGestureStartsRef.current = null;
      }
    };
  }, [clearGestureStarts, clearGestureStartsRef]);

  // Touch handlers: Pinch-to-Zoom + RTL Swipe Page Turn + Drag-threshold Auto-Scroll Override
  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    isTouchActive.current = true;
    lastTouchEventAtRef.current = Date.now();
    didManualDragRef.current = false;

    if (e.touches.length === 2) {
      programmaticSmoothScrollUntilRef.current = 0;
      if (interactionTimeoutRef.current) clearTimeout(interactionTimeoutRef.current);
      didPinchRef.current = true;
      didManualDragRef.current = true;
      activateManualOverride(false);
      const t1 = e.touches[0];
      const t2 = e.touches[1];
      const dist = Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY);
      pinchStartRef.current = { dist, initialSize: fontSize };
      swipeStartRef.current = null;
      return;
    }

    if (e.touches.length === 1) {
      didPinchRef.current = false;
      didSwipeRef.current = false;
      swipeStartRef.current = {
        x: e.touches[0].clientX,
        y: e.touches[0].clientY,
      };
    }
  };

  const handleTouchMove = (e: React.TouchEvent<HTMLDivElement>) => {
    isTouchActive.current = true;
    lastTouchEventAtRef.current = Date.now();

    if (e.touches.length === 2 && pinchStartRef.current) {
      programmaticSmoothScrollUntilRef.current = 0;
      if (interactionTimeoutRef.current) clearTimeout(interactionTimeoutRef.current);
      didManualDragRef.current = true;
      activateManualOverride(true);
      const t1 = e.touches[0];
      const t2 = e.touches[1];
      const curDist = Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY);
      const nextSize = computePinchFontSize(
        pinchStartRef.current.initialSize,
        pinchStartRef.current.dist,
        curDist
      );
      setFontSize(nextSize);
      setPinchSizePreview(nextSize);
      if (pinchPreviewTimerRef.current) clearTimeout(pinchPreviewTimerRef.current);
      pinchPreviewTimerRef.current = setTimeout(() => setPinchSizePreview(null), 950);
      return;
    }

    if (e.touches.length === 1 && swipeStartRef.current) {
      const dx = e.touches[0].clientX - swipeStartRef.current.x;
      const dy = e.touches[0].clientY - swipeStartRef.current.y;
      if (didManualDragRef.current || isTouchManualDrag(dx, dy, 10)) {
        didManualDragRef.current = true;
        programmaticSmoothScrollUntilRef.current = 0;
        if (interactionTimeoutRef.current) clearTimeout(interactionTimeoutRef.current);
        activateManualOverride(true);
      }
    }
  };

  const handleTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    if (e.touches.length < 2) {
      pinchStartRef.current = null;
    }

    if (
      readerMode === 'page' &&
      !didPinchRef.current &&
      swipeStartRef.current &&
      e.changedTouches.length > 0 &&
      e.touches.length === 0
    ) {
      const touch = e.changedTouches[0];
      const dx = touch.clientX - swipeStartRef.current.x;
      const dy = touch.clientY - swipeStartRef.current.y;
      const swipeDelta = resolveRtlPageSwipeDelta(dx, dy, 60);
      if (swipeDelta !== 0) {
        didSwipeRef.current = true;
        didManualDragRef.current = true;
        onStepMushafPage(swipeDelta);
      }
    }

    if (e.touches.length === 0) {
      const wasManualGesture =
        didManualDragRef.current || didPinchRef.current || isManualOverrideRef.current;
      isTouchActive.current = false;
      didManualDragRef.current = false;
      swipeStartRef.current = null;
      if (containerRef.current) {
        const currentTop = containerRef.current.scrollTop;
        preciseScrollTop.current = currentTop;
        lastProgrammaticScrollTopRef.current = currentTop;
      }
      if (isEngineActiveRef.current && wasManualGesture) {
        isManualOverrideRef.current = true;
        setIsUserInteracting(true);
        scheduleManualResume();
      }
    }
  };

  const handleWheel = () => {
    programmaticSmoothScrollUntilRef.current = 0;
    activateManualOverride(true);
    if (isEngineActiveRef.current) {
      scheduleManualResume();
    }
  };

  const handleContainerScroll = () => {
    const container = containerRef.current;
    if (!container) return;

    syncVisibleStreamPage(false);

    const currentTop = container.scrollTop;
    const maxScroll = Math.max(0, container.scrollHeight - container.clientHeight);
    if (!isTouchActive.current && performance.now() < programmaticSmoothScrollUntilRef.current) {
      preciseScrollTop.current = currentTop;
      lastProgrammaticScrollTopRef.current = currentTop;
      return;
    }

    // Ignore iOS Safari rubber-band overscroll bounce outside valid bounds
    if (!isTouchActive.current && (currentTop < 0 || currentTop > maxScroll + 1)) {
      return;
    }

    const scrollDiff = Math.abs(currentTop - lastProgrammaticScrollTopRef.current);
    const elapsedSinceWrite = performance.now() - lastProgrammaticWriteAtRef.current;
    const isProgrammaticSubpixelSettling =
      !isTouchActive.current &&
      isWithinProgrammaticScrollTolerance(elapsedSinceWrite, scrollDiff, 220, 14);

    if (isProgrammaticSubpixelSettling) {
      lastProgrammaticScrollTopRef.current = currentTop;
      return;
    }

    const isDeltaManual = scrollDiff > 3.5;

    if ((isTouchActive.current && didManualDragRef.current) || isDeltaManual) {
      preciseScrollTop.current = currentTop;
      lastProgrammaticScrollTopRef.current = currentTop;

      if (isEngineActiveRef.current && isDeltaManual) {
        isManualOverrideRef.current = true;
        setIsUserInteracting(true);
        pausedAyahsHistory.current.clear();
        prevAyahBottomsRef.current.clear();

        if (!isTouchActive.current) {
          scheduleManualResume();
        }
      }
    }
  };

  // Pointer tap handler on Mushaf surface: single center tap toggles immersive chrome
  const handleSurfacePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!e.isPrimary) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    didLongPressMenuRef.current = false;
    tapStartRef.current = {
      x: e.clientX,
      y: e.clientY,
      time: performance.now(),
      interactive: isInteractiveTapTarget(e.target),
    };
  };

  const handleSurfacePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!e.isPrimary || !tapStartRef.current) return;
    const start = tapStartRef.current;
    tapStartRef.current = null;

    const sel =
      typeof window !== 'undefined' ? window.getSelection()?.toString().trim() || '' : '';
    const canToggle = shouldToggleImmersiveTap({
      dx: e.clientX - start.x,
      dy: e.clientY - start.y,
      durationMs: performance.now() - start.time,
      didPinch: didPinchRef.current,
      didLongPress: didLongPressMenuRef.current,
      didSwipe: didSwipeRef.current,
      hasSelection: sel.length > 0,
      isInteractiveTarget: start.interactive,
    });

    didPinchRef.current = false;
    didSwipeRef.current = false;
    didLongPressMenuRef.current = false;

    if (!canToggle) return;

    if (hasOpenOverlay) {
      onDismissOverlays();
      return;
    }

    onToggleChromeHidden();
  };

  return {
    pinchSizePreview,
    markLongPressMenu,
    clearGestureStarts,
    handleTouchStart,
    handleTouchMove,
    handleTouchEnd,
    handleWheel,
    handleContainerScroll,
    handleSurfacePointerDown,
    handleSurfacePointerUp,
  };
}
