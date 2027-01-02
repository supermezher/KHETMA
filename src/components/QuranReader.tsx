import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import {
  SurahData,
  Ayah,
  sanitizeAyahText,
} from '../data/quranService';
import { safeLocalStorage } from '../utils/safeStorage';
import { useAutoScrollEngine } from '../hooks/useAutoScrollEngine';
import { useMushafGestures } from '../hooks/useMushafGestures';
import {
  MushafScrollEngineBridge,
  useMushafPageStream,
} from '../hooks/useMushafPageStream';
import {
  BookOpen, Sparkles,
  Bookmark, Play, Pause,
  SlidersHorizontal,
  PenLine,
  Award, ChevronsDown, ShieldCheck,
  Heart, Sprout, Compass, Globe,
} from 'lucide-react';
import { orderMushafDialItems } from '../utils/phase2Helpers';
import { resolveReaderShortcutAction, useModalFocusTrap } from '../utils/phase3Helpers';
import { ReaderShortcutsModal } from './ReaderShortcutsModal';
import { APP_THEME_EVENT, AppTheme, LastReadingPosition, saveAppTheme } from '../utils/appTheme';
import { Reciter } from '../data/reciters';
import {
  RiwayahId,
  MushafFontId,
  getRiwayahMeta,
  applyMushafFontCss,
  loadSavedRiwayah,
  loadSavedMushafFont,
} from '../data/quranEditions';
import { SURAHS_LIST, getSurahDisplayName } from '../data/quranMetadata';
import { READER_PREFS_KEY } from '../utils/userBackup';
import {
  formatLocalizedDigits,
  formatSpeedLabel,
  useLanguage,
} from '../utils/i18n';
import {
  getDailyWirdSummary,
  KhatmaPlan,
  loadPersonalKhatmaPlan,
  PERSONAL_KHATMA_EVENT,
} from '../utils/personalKhatma';
import {
  BOOKMARKS_UPDATED_EVENT,
  getBookmarkMapBySurah,
  loadAllBookmarks,
  SavedBookmarkEntry,
  toggleSurahBookmark,
} from '../utils/bookmarksStore';
import { CircularDockItem, CircularGlassDock } from './CircularGlassDock';
import {
  computeManualHighlightAnchorScrollTop,
  computeRuledLineMetrics,
  resolveAyahSelectionTarget,
  resolvePairedPaperTheme,
  resolveReciteStartTarget,
  resolveReciterFollowBehavior,
  shouldJumpMushafPageForAyah,
} from '../utils/mushafGestures';

import {
  ActiveDockSheet,
  ReaderMode,
  ReaderTheme,
  StoredReaderPrefs,
  getDefaultAutoAdvancePage,
  getDefaultFontSize,
  getDefaultManualHighlightMode,
  getDefaultReaderMode,
  getDefaultRuledLines,
  getDefaultTheme,
} from './reader/readerPrefs';
import { QuickJumpSheet } from './reader/QuickJumpSheet';
import { BookmarksSheet } from './reader/BookmarksSheet';
import { AutoScrollSheet } from './reader/AutoScrollSheet';
import { ReaderSettingsSheet } from './reader/ReaderSettingsSheet';
import { QuickActionSheet, QuickActionTarget } from './reader/QuickActionSheet';
import { ReaderStatusStrip } from './reader/ReaderStatusStrip';
import { ReaderTopHeader } from './reader/ReaderTopHeader';
import { MushafReadingCanvas } from './reader/MushafReadingCanvas';

export type { ReaderTheme };

interface QuranReaderProps {
  surahData: SurahData;
  activeAyahNumber: number;
  onSelectAyah: (ayah: Ayah, overrideSurahNumber?: number, overrideSurahName?: string) => void;
  onAyahAudioSelect?: (ayahNumber: number, surahNumber?: number) => void;
  onOpenShareModal?: (ayah: Ayah, overrideSurahNumber?: number, overrideSurahName?: string) => void;
  onOpenTadabburModal: (ayah: Ayah, overrideSurahNumber?: number, overrideSurahName?: string) => void;
  isTajweedActive: boolean;
  onToggleTajweed: () => void;
  isSmartScrollActive: boolean;
  onToggleSmartScroll?: () => void;
  onOpenTajweedLegend: () => void;
  isPlayingAudio?: boolean;
  playTriggerNonce?: number;
  currentTime?: number;
  duration?: number;
  playbackRate?: number;
  isFullScreen?: boolean;
  onToggleFullScreen?: () => void;
  isAudioBarVisible?: boolean;
  onToggleAudioBar?: () => void;
  selectedReciter?: Reciter;
  onTogglePlayAudio?: () => void;
  onOpenSurahPicker?: () => void;
  onOpenAyahSearch?: () => void;
  prefsReloadNonce?: number;
  appTheme?: AppTheme;
  onToggleAppTheme?: () => void;
  onOpenKhatmaPlanner?: () => void;
  onOpenMemorization?: (context: {
    surahNumber: number;
    pageNumber: number;
    ayahNumber: number;
    readerMode: ReaderMode;
  }) => void;
  onNavigateView?: (
    view: 'mushaf' | 'memorization' | 'kids' | 'translations' | 'ruqyah' | 'mood' | 'analytics' | 'khatma' | 'tajweed' | 'journal'
  ) => void;
  onNavigateToAyah?: (surahNumber: number, ayahNumber: number) => void;
  onNavigateToJuz?: (juzNumber: number) => void;
  onOpenAudioSheet?: () => void;
  isAudioSheetOpen?: boolean;
  savedResumePos?: LastReadingPosition | null;
  customDockOrder?: string[];
  onCustomizeDock?: () => void;
  activeRiwayah?: RiwayahId;
  onChangeRiwayah?: (next: RiwayahId) => void;
  mushafFont?: MushafFontId;
  onChangeMushafFont?: (next: MushafFontId) => void;
}

export const QuranReader: React.FC<QuranReaderProps> = ({
  surahData,
  activeAyahNumber,
  onSelectAyah,
  onAyahAudioSelect,
  onOpenShareModal,
  onOpenTadabburModal,
  isTajweedActive,
  onToggleTajweed,
  isSmartScrollActive,
  onToggleSmartScroll,
  onOpenTajweedLegend,
  isPlayingAudio,
  playTriggerNonce = 0,
  currentTime,
  duration,
  playbackRate = 1,
  isFullScreen = false,
  onToggleFullScreen,
  selectedReciter,
  onTogglePlayAudio,
  onOpenSurahPicker,
  onOpenAyahSearch,
  prefsReloadNonce = 0,
  appTheme,
  onToggleAppTheme,
  onOpenKhatmaPlanner,
  onOpenMemorization,
  onNavigateView,
  onNavigateToAyah,
  onNavigateToJuz,
  onOpenAudioSheet,
  isAudioSheetOpen = false,
  savedResumePos,
  customDockOrder,
  onCustomizeDock,
  activeRiwayah,
  onChangeRiwayah,
  mushafFont,
  onChangeMushafFont,
}) => {
  const { lang, dir, t } = useLanguage();
  const resolveSurahTitle = useCallback(
    (surahNum: number, fallbackArabic: string) => {
      const meta = SURAHS_LIST[surahNum - 1];
      return meta ? getSurahDisplayName(meta, lang) : fallbackArabic;
    },
    [lang]
  );

  const [fontSize, setFontSize] = useState<number>(() => getDefaultFontSize());
  const [readerMode, setReaderMode] = useState<ReaderMode>(() => getDefaultReaderMode());
  const [isRuledLines, setIsRuledLines] = useState<boolean>(() => getDefaultRuledLines());
  const [autoAdvancePage, setAutoAdvancePage] = useState<boolean>(() => getDefaultAutoAdvancePage());
  const [personalWirdPlan, setPersonalWirdPlan] = useState<KhatmaPlan | null>(() => loadPersonalKhatmaPlan());

  const [isDualPage, setIsDualPage] = useState<boolean>(false);
  const [theme, setTheme] = useState<ReaderTheme>(() => getDefaultTheme());
  const [localChromeHidden, setLocalChromeHidden] = useState<boolean>(false);
  const [activeDockSheet, setActiveDockSheet] = useState<ActiveDockSheet>('none');
  const [isShortcutsModalOpen, setIsShortcutsModalOpen] = useState<boolean>(false);
  const [quickJumpTab, setQuickJumpTab] = useState<'page' | 'juz'>('page');
  const [quickActionTarget, setQuickActionTarget] = useState<QuickActionTarget | null>(null);
  const [copiedQuickAyahKey, setCopiedQuickAyahKey] = useState<string | null>(null);
  const [isManualHighlightMode, setIsManualHighlightMode] = useState<boolean>(() =>
    getDefaultManualHighlightMode()
  );
  const [manualHighlight, setManualHighlight] = useState<{
    ayah: Ayah;
    surahNumber: number;
    surahName: string;
  } | null>(null);

  const [bookmarksBySurah, setBookmarksBySurah] = useState<Record<number, number>>(() => getBookmarkMapBySurah());
  const [allBookmarksList, setAllBookmarksList] = useState<SavedBookmarkEntry[]>(() => loadAllBookmarks());

  const isChromeHidden = typeof onToggleFullScreen === 'function' ? isFullScreen : localChromeHidden;
  const toggleChromeHidden = useCallback(() => {
    if (onToggleFullScreen) {
      onToggleFullScreen();
    } else {
      setLocalChromeHidden((prev) => !prev);
    }
  }, [onToggleFullScreen]);

  const dockSheetDialogRef = useRef<HTMLDivElement | null>(null);
  const quickActionDialogRef = useRef<HTMLDivElement | null>(null);
  const statusStripRef = useRef<HTMLDivElement | null>(null);

  useModalFocusTrap(activeDockSheet !== 'none', dockSheetDialogRef, () =>
    setActiveDockSheet('none')
  );
  useModalFocusTrap(Boolean(quickActionTarget), quickActionDialogRef, () =>
    setQuickActionTarget(null)
  );

  // Close dock sheets automatically when entering immersive mode or when external audio sheet opens
  useEffect(() => {
    if (isChromeHidden) {
      setActiveDockSheet('none');
      setQuickActionTarget(null);
    }
  }, [isChromeHidden]);

  useEffect(() => {
    if (isAudioSheetOpen) {
      setActiveDockSheet('none');
      setQuickActionTarget(null);
    }
  }, [isAudioSheetOpen]);

  const [localRiwayah, setLocalRiwayah] = useState<RiwayahId>(() => loadSavedRiwayah());
  const [localMushafFont, setLocalMushafFont] = useState<MushafFontId>(() => loadSavedMushafFont());
  const effectiveRiwayah: RiwayahId = activeRiwayah ?? localRiwayah;
  const effectiveMushafFont: MushafFontId = mushafFont ?? localMushafFont;
  const effectiveRiwayahMeta = getRiwayahMeta(effectiveRiwayah);
  const effectiveTajweedActive = isTajweedActive && effectiveRiwayah === 'hafs';

  const handleSelectRiwayah = useCallback(
    (next: RiwayahId) => {
      setLocalRiwayah(next);
      onChangeRiwayah?.(next);
    },
    [onChangeRiwayah]
  );

  const handleSelectMushafFont = useCallback(
    (next: MushafFontId) => {
      setLocalMushafFont(next);
      applyMushafFontCss(next);
      onChangeMushafFont?.(next);
    },
    [onChangeMushafFont]
  );

  useEffect(() => {
    applyMushafFontCss(effectiveMushafFont);
  }, [effectiveMushafFont]);

  // Sync reader preferences when restored from backup
  useEffect(() => {
    if (prefsReloadNonce > 0) {
      setTheme(getDefaultTheme());
      setFontSize(getDefaultFontSize());
      setReaderMode(getDefaultReaderMode());
      setIsRuledLines(getDefaultRuledLines());
      setAutoAdvancePage(getDefaultAutoAdvancePage());
      setIsManualHighlightMode(getDefaultManualHighlightMode());
      setLocalRiwayah(loadSavedRiwayah());
      const restoredFont = loadSavedMushafFont();
      setLocalMushafFont(restoredFont);
      applyMushafFontCss(restoredFont);
    }
  }, [prefsReloadNonce]);

  // Pair all Mushaf paper themes (including sepia/emerald) cleanly when user switches global Day/Night toggle
  useEffect(() => {
    const handleGlobalTheme = (e: Event) => {
      const nextAppTheme = (e as CustomEvent<AppTheme>).detail;
      setTheme((prev) => resolvePairedPaperTheme(prev, nextAppTheme));
    };
    window.addEventListener(APP_THEME_EVENT, handleGlobalTheme);
    return () => window.removeEventListener(APP_THEME_EVENT, handleGlobalTheme);
  }, []);

  const handleSelectPaperTheme = useCallback((nextPaper: ReaderTheme) => {
    setTheme(nextPaper);
    const nextAppTheme: AppTheme = nextPaper === 'parchment' || nextPaper === 'sepia' ? 'light' : 'dark';
    saveAppTheme(nextAppTheme);
  }, []);

  // Persist fontSize, theme, readerMode, ruled lines, autoAdvancePage, riwayah, and mushafFont cleanly
  useEffect(() => {
    const prev = safeLocalStorage.getJSON<StoredReaderPrefs>(READER_PREFS_KEY, {});
    safeLocalStorage.setJSON(READER_PREFS_KEY, {
      ...prev,
      theme,
      fontSize,
      readerMode,
      isRuledLines,
      autoAdvancePage,
      isManualHighlightMode,
      riwayah: effectiveRiwayah,
      mushafFont: effectiveMushafFont,
    });
  }, [theme, fontSize, readerMode, isRuledLines, autoAdvancePage, isManualHighlightMode, effectiveRiwayah, effectiveMushafFont]);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const ayahRefs = useRef<Record<string, HTMLElement | null>>({});
  const pageSectionRefs = useRef<Record<number, HTMLElement | null>>({});
  const scrollEngineBridgeRef = useRef<MushafScrollEngineBridge | null>(null);

  const readerModeRef = useRef<ReaderMode>(readerMode);
  readerModeRef.current = readerMode;
  const isManualHighlightModeRef = useRef(isManualHighlightMode);
  isManualHighlightModeRef.current = isManualHighlightMode;
  const manualHighlightRef = useRef(manualHighlight);
  manualHighlightRef.current = manualHighlight;
  const clearGestureStartsRef = useRef<(() => void) | null>(null);

  const handleAfterJumpSubmit = useCallback(() => {
    setActiveDockSheet('none');
  }, []);

  const {
    mushafPageNumber,
    pageStreamAnchor,
    pageJumpNonce,
    pageInputDraft,
    setPageInputDraft,
    pageStream,
    pageData,
    headerSurahNumber,
    headerSurahName,
    headerJuzNumber,
    isPreloadingNextPage,
    setPreloadRetryNonce,
    failedPreloadPage,
    setFailedPreloadPage,
    isLoadingPage,
    pageError,
    setPageReloadTrigger,
    pageStreamRef,
    mushafPageNumberRef,
    syncVisibleStreamPage,
    jumpToMushafPage,
    handleStepMushafPage,
    handleJumpMushafPage,
    computeActiveWordIndex,
  } = useMushafPageStream({
    surahData,
    activeAyahNumber,
    readerMode,
    setReaderMode,
    readerModeRef,
    autoAdvancePage,
    effectiveRiwayah,
    selectedReciter,
    isPlayingAudio,
    currentTime,
    duration,
    containerRef,
    pageSectionRefs,
    scrollEngineBridgeRef,
    onAfterJumpSubmit: handleAfterJumpSubmit,
  });

  const {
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
    setIsPausedAtAyah,
    isAdvancingPageUi,
    isUserInteracting,
    setIsUserInteracting,
    autoScrollNotice,
    setAutoScrollNotice,
    isEngineActive,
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
    interactionTimeoutRef,
    pausedAyahsHistory,
    prevAyahBottomsRef,
    getScrollBehavior,
    syncScrollTopBaseline,
    cancelPageAdvance,
    clearSpeedHoldTimers,
    handleSpeedHoldStart,
    handleSpeedStepClick,
    scheduleManualResume,
    activateManualOverride,
    resumeAutoReading,
  } = useAutoScrollEngine({
    containerRef,
    ayahRefs,
    pageStreamRef,
    mushafPageNumberRef,
    readerModeRef,
    readerMode,
    surahNumber: surahData.meta.number,
    surahAyahs: surahData.ayahs,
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
  });

  scrollEngineBridgeRef.current = {
    cancelPageAdvance,
    syncScrollTopBaseline,
    preciseScrollTop,
    lastProgrammaticScrollTopRef,
    lastProgrammaticWriteAtRef,
  };

  const {
    pinchSizePreview,
    markLongPressMenu,
    handleTouchStart,
    handleTouchMove,
    handleTouchEnd,
    handleWheel,
    handleContainerScroll,
    handleSurfacePointerDown,
    handleSurfacePointerUp,
  } = useMushafGestures({
    containerRef,
    readerMode,
    fontSize,
    setFontSize,
    hasOpenOverlay: activeDockSheet !== 'none' || Boolean(quickActionTarget),
    onDismissOverlays: () => {
      setActiveDockSheet('none');
      setQuickActionTarget(null);
    },
    onToggleChromeHidden: toggleChromeHidden,
    onStepMushafPage: handleStepMushafPage,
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
  });

  // Global Mus'haf keyboard shortcuts (RTL/LTR-aware arrows, Space audio, F fullscreen, Escape overlays)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const activeEl = document.activeElement as HTMLElement | null;
      const tagName = activeEl?.tagName?.toLowerCase();
      const isFormFieldFocused = Boolean(
        activeEl &&
          (tagName === 'input' ||
            tagName === 'textarea' ||
            tagName === 'select' ||
            activeEl.isContentEditable)
      );
      const hasExternalDialogOpen = Boolean(
        document.querySelector('[role="dialog"][aria-modal="true"]')
      );
      const hasLocalOverlayOpen =
        activeDockSheet !== 'none' || Boolean(quickActionTarget) || isAudioSheetOpen;

      if (e.key === 'Escape' && isChromeHidden && !hasExternalDialogOpen && !hasLocalOverlayOpen) {
        e.preventDefault();
        toggleChromeHidden();
        return;
      }

      const action = resolveReaderShortcutAction({
        key: e.key,
        ctrlKey: e.ctrlKey,
        metaKey: e.metaKey,
        altKey: e.altKey,
        dir: dir === 'ltr' ? 'ltr' : 'rtl',
        isFormFieldFocused,
        hasExternalDialogOpen,
        hasLocalOverlayOpen,
      });

      if (!action) return;
      e.preventDefault();

      if (action === 'close-overlay') {
        setActiveDockSheet('none');
        setQuickActionTarget(null);
        return;
      }

      if (action === 'open-shortcuts') {
        setIsShortcutsModalOpen(true);
        return;
      }

      if (action === 'toggle-audio') {
        onTogglePlayAudio?.();
        return;
      }

      if (action === 'toggle-fullscreen') {
        toggleChromeHidden();
        return;
      }

      const delta = action === 'next' ? 1 : -1;
      if (readerMode === 'page') {
        const nextPage = Math.min(604, Math.max(1, mushafPageNumber + delta));
        if (nextPage !== mushafPageNumber) {
          jumpToMushafPage(nextPage);
        }
      } else if (surahData.ayahs.length > 0) {
        const curIdx = surahData.ayahs.findIndex((a) => a.numberInSurah === activeAyahNumber);
        const safeIdx = curIdx >= 0 ? curIdx : 0;
        const targetIdx = Math.min(surahData.ayahs.length - 1, Math.max(0, safeIdx + delta));
        const targetAyah = surahData.ayahs[targetIdx];
        if (targetAyah && targetAyah.numberInSurah !== activeAyahNumber) {
          onSelectAyah(targetAyah, surahData.meta.number, surahData.meta.name);
          requestAnimationFrame(() => {
            const el = ayahRefs.current[`${surahData.meta.number}:${targetAyah.numberInSurah}`];
            el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
          });
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    activeDockSheet,
    quickActionTarget,
    isAudioSheetOpen,
    isChromeHidden,
    dir,
    onTogglePlayAudio,
    toggleChromeHidden,
    readerMode,
    mushafPageNumber,
    jumpToMushafPage,
    surahData.ayahs,
    surahData.meta.number,
    surahData.meta.name,
    activeAyahNumber,
    onSelectAyah,
  ]);

  const lastNavCoordRef = useRef<string>(`${surahData.meta.number}:${activeAyahNumber}`);
  const prevSurahForNavRef = useRef<number>(surahData.meta.number);
  const prevPlayNonceForNavRef = useRef<number>(playTriggerNonce);
  const prevReaderModeForNavRef = useRef<ReaderMode>(readerMode);
  useEffect(() => {
    const nextCoord = `${surahData.meta.number}:${activeAyahNumber}`;
    const isSurahChanged = prevSurahForNavRef.current !== surahData.meta.number;
    const isPlayTriggered = prevPlayNonceForNavRef.current !== playTriggerNonce;
    const isReaderModeChanged = prevReaderModeForNavRef.current !== readerMode;
    prevSurahForNavRef.current = surahData.meta.number;
    prevPlayNonceForNavRef.current = playTriggerNonce;
    prevReaderModeForNavRef.current = readerMode;

    const isExplicitNavigation = isSurahChanged || isPlayTriggered || isReaderModeChanged;
    if (isSurahChanged || isPlayTriggered) {
      setManualHighlight(null);
    }

    const followBehavior = resolveReciterFollowBehavior({
      isPlayingAudio: Boolean(isPlayingAudio),
      scrollMode: scrollModeRef.current,
      isManualHighlightMode: isManualHighlightModeRef.current,
      hasManualHighlight: Boolean(manualHighlightRef.current),
      isExplicitNavigation,
    });

    if ((readerMode === 'surah' || lastNavCoordRef.current !== nextCoord) && followBehavior.shouldJumpMushafPage) {
      lastNavCoordRef.current = nextCoord;
      const matched = surahData.ayahs.find((a) => a.numberInSurah === activeAyahNumber);
      const targetPage = matched?.page || surahData.meta.startPage || 1;
        if (
          shouldJumpMushafPageForAyah({
            readerMode,
            targetPage,
            loadedStreamPages: pageStreamRef.current.map((p) => p.pageNumber),
            isReaderModeChanged,
          })
        ) {
          jumpToMushafPage(targetPage);
        } else if (readerMode === 'page') {
          const shouldSkipDomScrollIntoView =
            followBehavior.shouldSyncReciterScroll && isSmartScrollActive;
          if (!shouldSkipDomScrollIntoView) {
            const key = `${surahData.meta.number}:${activeAyahNumber}`;
            requestAnimationFrame(() => {
              const el = ayahRefs.current[key];
              if (el && (isExplicitNavigation || targetPage !== mushafPageNumberRef.current)) {
                programmaticSmoothScrollUntilRef.current = performance.now() + 750;
                el.scrollIntoView({ behavior: 'smooth', block: 'center' });
              }
            });
          }
        }
    }
  }, [
    readerMode,
    surahData.meta.number,
    surahData.meta.startPage,
    activeAyahNumber,
    surahData.ayahs,
    jumpToMushafPage,
    isPlayingAudio,
    playTriggerNonce,
  ]);

  // Keep personal Khatma plan live
  useEffect(() => {
    const syncWirdPlan = () => setPersonalWirdPlan(loadPersonalKhatmaPlan());
    window.addEventListener(PERSONAL_KHATMA_EVENT, syncWirdPlan);
    window.addEventListener('storage', syncWirdPlan);
    return () => {
      window.removeEventListener(PERSONAL_KHATMA_EVENT, syncWirdPlan);
      window.removeEventListener('storage', syncWirdPlan);
    };
  }, []);


  const isStatusStripVisible =
    !isChromeHidden &&
    activeDockSheet === 'none' &&
    !isAudioSheetOpen &&
    !quickActionTarget &&
    (Boolean(isPlayingAudio) || isAutoScrolling || Boolean(manualHighlight));

  useEffect(() => {
    if (typeof window === 'undefined' || typeof document === 'undefined') return;
    const node = statusStripRef.current;
    const rootStyle = document.documentElement.style;
    if (!isStatusStripVisible || !node) {
      rootStyle.setProperty('--bayan-status-strip-height', '0px');
      return;
    }

    const updateStripHeight = () => {
      const rect = node.getBoundingClientRect();
      rootStyle.setProperty('--bayan-status-strip-height', `${Math.ceil(rect.height)}px`);
    };

    updateStripHeight();
    let observer: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(updateStripHeight);
      observer.observe(node);
    }
    window.addEventListener('resize', updateStripHeight);

    return () => {
      observer?.disconnect();
      window.removeEventListener('resize', updateStripHeight);
      rootStyle.setProperty('--bayan-status-strip-height', '0px');
    };
  }, [isStatusStripVisible, isPlayingAudio, isAutoScrolling, manualHighlight]);

  // Keep bookmarks synced
  useEffect(() => {
    const syncBookmarks = () => {
      setBookmarksBySurah(getBookmarkMapBySurah());
      setAllBookmarksList(loadAllBookmarks());
    };
    syncBookmarks();
    window.addEventListener(BOOKMARKS_UPDATED_EVENT, syncBookmarks);
    window.addEventListener('storage', syncBookmarks);
    return () => {
      window.removeEventListener(BOOKMARKS_UPDATED_EVENT, syncBookmarks);
      window.removeEventListener('storage', syncBookmarks);
    };
  }, []);

  const handleToggleBookmark = (ayahNum: number, targetSurahNum = surahData.meta.number) => {
    let resolvedSurahName = targetSurahNum === surahData.meta.number ? surahData.meta.name : undefined;
    let resolvedPage: number | undefined;
    let resolvedSnippet: string | undefined;

    if (targetSurahNum === surahData.meta.number) {
      const found = surahData.ayahs.find((a) => a.numberInSurah === ayahNum);
      if (found) {
        resolvedPage = found.page;
        resolvedSnippet = sanitizeAyahText(found.text, targetSurahNum, ayahNum);
      }
    } else if (pageData) {
      const foundOnPage = pageData.ayahs.find(
        (a) => a.surahNumber === targetSurahNum && a.numberInSurah === ayahNum
      );
      if (foundOnPage) {
        resolvedSurahName = foundOnPage.surahName;
        resolvedPage = foundOnPage.page;
        resolvedSnippet = sanitizeAyahText(foundOnPage.text, targetSurahNum, ayahNum);
      }
    }

    toggleSurahBookmark({
      surahNumber: targetSurahNum,
      surahName: resolvedSurahName,
      ayahNumber: ayahNum,
      page: resolvedPage,
      ayahSnippet: resolvedSnippet,
    });
    setBookmarksBySurah(getBookmarkMapBySurah());
    setAllBookmarksList(loadAllBookmarks());
  };

  const isLightPaper = theme === 'parchment' || theme === 'sepia';
  const { lineHeightPx } = useMemo(() => computeRuledLineMetrics(fontSize), [fontSize]);

  const ruledLinesStyle: React.CSSProperties = useMemo(() => {
    const base: React.CSSProperties = {
      lineHeight: `${lineHeightPx}px`,
    };
    if (!isRuledLines) return base;
    const ruleColor = isLightPaper ? 'rgba(138, 100, 24, 0.16)' : 'rgba(217, 180, 90, 0.14)';
    return {
      ...base,
      backgroundImage: `repeating-linear-gradient(to bottom, transparent 0, transparent ${lineHeightPx - 1}px, ${ruleColor} ${lineHeightPx - 1}px, ${ruleColor} ${lineHeightPx}px)`,
      backgroundSize: `100% ${lineHeightPx}px`,
      backgroundPosition: '0 0',
    };
  }, [isRuledLines, lineHeightPx, isLightPaper]);

  const getThemeClasses = () => {
    switch (theme) {
      case 'parchment':
        return 'mushaf-paper-parchment bg-[#F6EFDD] text-[#1B1A17] border-[#D9B45A]/55';
      case 'sepia':
        return 'mushaf-paper-sepia bg-[#f4eedb] text-[#292524] border-amber-900/25';
      case 'emerald':
        return 'mushaf-paper-emerald bg-[#061914] text-[#e6f7f2] border-[#D9B45A]/30';
      default:
        return 'mushaf-paper-dark bg-[#10161F] text-[#E9E3D3] border-[#D9B45A]/25';
    }
  };

  const getBorderColor = () => (isLightPaper ? '#8A6418' : '#D9B45A');


  const activeAyahContext = useMemo(() => {
    if (manualHighlight) {
      return manualHighlight;
    }
    if (readerMode === 'page' && pageData?.ayahs.length) {
      const matching = pageData.ayahs.find(
        (a) => a.surahNumber === surahData.meta.number && a.numberInSurah === activeAyahNumber
      );
      const target = matching || pageData.ayahs[0];
      return {
        ayah: target as Ayah,
        surahNumber: target.surahNumber,
        surahName: target.surahName,
      };
    }
    const found = surahData.ayahs.find((a) => a.numberInSurah === activeAyahNumber) || surahData.ayahs[0];
    return {
      ayah: found,
      surahNumber: surahData.meta.number,
      surahName: surahData.meta.name,
    };
  }, [manualHighlight, readerMode, pageData, surahData, activeAyahNumber]);


  const anchorHighlightedAyahInView = useCallback((targetSurahNum: number, targetAyahNum: number) => {
    requestAnimationFrame(() => {
      const container = containerRef.current;
      const el = ayahRefs.current[`${targetSurahNum}:${targetAyahNum}`];
      if (!container || !el) return;
      const containerRect = container.getBoundingClientRect();
      const elRect = el.getBoundingClientRect();
      const elementTopOffset = elRect.top - containerRect.top + container.scrollTop;
      const nextTop = computeManualHighlightAnchorScrollTop({
        elementTopOffset,
        containerHeight: container.clientHeight,
        currentScrollTop: container.scrollTop,
        maxScrollTop: container.scrollHeight - container.clientHeight,
      });
      if (nextTop !== null) {
        programmaticSmoothScrollUntilRef.current = performance.now() + 750;
        container.scrollTo({ top: nextTop, behavior: 'smooth' });
        preciseScrollTop.current = nextTop;
        lastProgrammaticScrollTopRef.current = nextTop;
      }
    });
  }, []);

  const handleToggleManualHighlightMode = useCallback(() => {
    setIsManualHighlightMode((prev) => {
      const next = !prev;
      if (next && isPlayingAudio && scrollModeRef.current === 'reciter-sync') {
        setScrollMode('manual-speed');
      }
      if (!next && manualHighlightRef.current) {
        setIsAutoScrollPaused(false);
      }
      return next;
    });
  }, [isPlayingAudio]);

  const handleReturnToReciter = useCallback(() => {
    setManualHighlight(null);
    setQuickActionTarget(null);
    setScrollMode('reciter-sync');
    if (isSmartScrollActive) {
      setIsAutoScrolling(true);
    }
    setIsAutoScrollPaused(false);
    isManualOverrideRef.current = false;
    const matched = surahData.ayahs.find((a) => a.numberInSurah === activeAyahNumber);
    const targetPage = matched?.page || surahData.meta.startPage || 1;
    if (
      readerMode === 'page' &&
      shouldJumpMushafPageForAyah({
        readerMode,
        targetPage,
        loadedStreamPages: pageStreamRef.current.map((p) => p.pageNumber),
        isReaderModeChanged: false,
      })
    ) {
      jumpToMushafPage(targetPage);
    }
    requestAnimationFrame(() => {
      const el = ayahRefs.current[`${surahData.meta.number}:${activeAyahNumber}`];
      if (el) {
        programmaticSmoothScrollUntilRef.current = performance.now() + 750;
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    });
  }, [
    surahData.ayahs,
    surahData.meta.number,
    surahData.meta.startPage,
    activeAyahNumber,
    isSmartScrollActive,
    readerMode,
    jumpToMushafPage,
  ]);

  const handleClearManualHighlight = useCallback(() => {
    setManualHighlight(null);
    setIsAutoScrollPaused(false);
  }, []);

  const handleManualSelectAyah = useCallback(
    (cleaned: Ayah, targetSurahNum: number, targetSurahName: string) => {
      if (
        resolveAyahSelectionTarget(Boolean(isPlayingAudio), isManualHighlightModeRef.current) ===
        'manual-highlight'
      ) {
        const current = manualHighlightRef.current;
        const isSameAyah =
          Boolean(current) &&
          current!.surahNumber === targetSurahNum &&
          current!.ayah.numberInSurah === cleaned.numberInSurah;

        if (isSameAyah) {
          setManualHighlight(null);
          setIsAutoScrollPaused(false);
        } else {
          setManualHighlight({
            ayah: cleaned,
            surahNumber: targetSurahNum,
            surahName: targetSurahName,
          });
          if (isPlayingAudio && scrollModeRef.current === 'reciter-sync') {
            setScrollMode('manual-speed');
          }
          if (isEngineActiveRef.current) {
            setIsAutoScrollPaused(true);
          }
          anchorHighlightedAyahInView(targetSurahNum, cleaned.numberInSurah);
        }
      } else {
        setManualHighlight(null);
        setIsAutoScrollPaused(false);
        onSelectAyah(cleaned, targetSurahNum, targetSurahName);
      }
    },
    [isPlayingAudio, onSelectAyah, anchorHighlightedAyahInView]
  );

  const handleTriggerAyahMenu = useCallback(
    (cleaned: Ayah, targetSurahNum: number, targetSurahName: string) => {
      markLongPressMenu();
      if (
        resolveAyahSelectionTarget(Boolean(isPlayingAudio), isManualHighlightModeRef.current) ===
        'manual-highlight'
      ) {
        setManualHighlight({
          ayah: cleaned,
          surahNumber: targetSurahNum,
          surahName: targetSurahName,
        });
        if (isPlayingAudio && scrollModeRef.current === 'reciter-sync') {
          setScrollMode('manual-speed');
        }
        if (isEngineActiveRef.current) {
          setIsAutoScrollPaused(true);
        }
        anchorHighlightedAyahInView(targetSurahNum, cleaned.numberInSurah);
      } else {
        setManualHighlight(null);
        setIsAutoScrollPaused(false);
        onSelectAyah(cleaned, targetSurahNum, targetSurahName);
      }
      setActiveDockSheet('none');
      setQuickActionTarget({
        ayah: cleaned,
        surahNumber: targetSurahNum,
        surahName: targetSurahName,
      });
    },
    [isPlayingAudio, onSelectAyah, anchorHighlightedAyahInView]
  );

  const audioProgressPercent =
    duration && duration > 0 && currentTime !== undefined
      ? Math.min(100, Math.max(0, (currentTime / duration) * 100))
      : 0;

  const wirdSummary = useMemo(() => getDailyWirdSummary(personalWirdPlan), [personalWirdPlan]);
  const isCurrentPageRecordedToday = wirdSummary.todayPagesList.includes(mushafPageNumber);
  const currentBookmarkOnActive = bookmarksBySurah[activeAyahContext.surahNumber] === activeAyahContext.ayah?.numberInSurah;

  const glassHeaderClasses = isLightPaper
    ? 'bg-[#FBF7EE]/88 border-[#8A6418]/20 text-[#1B1A17]'
    : 'bg-[#10161F]/88 border-[#D9B45A]/22 text-[#E9E3D3]';

  const glassDockClasses = isLightPaper
    ? 'bg-[#FBF7EE]/80 border-[#8A6418]/25 text-[#1B1A17] shadow-[0_12px_36px_rgba(31,58,110,0.14)]'
    : 'bg-[#10161F]/78 border-[#D9B45A]/28 text-[#E9E3D3] shadow-[0_14px_40px_rgba(0,0,0,0.58)]';

  const glassSheetClasses = isLightPaper
    ? 'bg-[#FBF7EE]/95 border-[#8A6418]/30 text-[#1B1A17] shadow-[0_18px_50px_rgba(31,58,110,0.18)]'
    : 'bg-[#10161F]/95 border-[#D9B45A]/30 text-[#E9E3D3] shadow-[0_20px_54px_rgba(0,0,0,0.65)]';

  const dialItems = useMemo<CircularDockItem[]>(() => {
    const items: CircularDockItem[] = [
      // Wave 1 (First 4 visible beside Recite CTA): Active reading & immediate actions
      {
        id: 'autoscroll',
        label: isAutoScrolling ? formatSpeedLabel(autoScrollSpeed, lang) : t('آلي', 'Scroll'),
        title: t(
          'التمرير التلقائي المريح للعين (ضغطة مطولة للإعدادات)',
          'Comfort Auto-Scroll (right-click or hold for settings)'
        ),
        isActive: isAutoScrolling || activeDockSheet === 'autoscroll',
        icon: isAutoScrolling ? (
          <Pause className="w-4 h-4" />
        ) : (
          <ChevronsDown className={`w-4 h-4 ${isLightPaper ? 'text-[#1F3A6E]' : 'text-[#D9B45A]'}`} />
        ),
        onClick: () => {
          if (isAutoScrolling) {
            setIsAutoScrolling(false);
            setIsAutoScrollPaused(false);
          } else {
            setScrollMode(
              isPlayingAudio && !isManualHighlightModeRef.current && !manualHighlightRef.current
                ? 'reciter-sync'
                : 'manual-speed'
            );
            setIsAutoScrolling(true);
            setIsAutoScrollPaused(false);
          }
        },
        onContextMenu: (e) => {
          e.preventDefault();
          setActiveDockSheet((s) => (s === 'autoscroll' ? 'none' : 'autoscroll'));
        },
      },
    ];

    if (activeAyahContext.ayah) {
      const targetAyah = activeAyahContext.ayah;
      const targetSurahNum = activeAyahContext.surahNumber;
      const targetSurahName = activeAyahContext.surahName;
      items.push({
        id: 'tafsir',
        label: t('التفسير', 'Tafsir'),
        title: t('التفسير والتدبر للآية النشطة', 'Tafsir & reflection for active Ayah'),
        isActive: false,
        icon: <BookOpen className={`w-4 h-4 ${isLightPaper ? 'text-[#1F3A6E]' : 'text-[#D9B45A]'}`} />,
        onClick: () => {
          setActiveDockSheet('none');
          onOpenTadabburModal(targetAyah, targetSurahNum, targetSurahName);
        },
      });
    }

    items.push(
      {
        id: 'bookmarks',
        label: t('المراجع', 'Saved'),
        title: t('علامات الوقف والمواضع المحفوظة', 'Saved bookmarks & resume points'),
        isActive: activeDockSheet === 'bookmarks',
        icon: (
          <Bookmark
            className={`w-4 h-4 ${
              currentBookmarkOnActive ? 'fill-current' : ''
            } ${activeDockSheet === 'bookmarks' ? '' : isLightPaper ? 'text-[#1F3A6E]' : 'text-[#D9B45A]'}`}
          />
        ),
        onClick: () => setActiveDockSheet((s) => (s === 'bookmarks' ? 'none' : 'bookmarks')),
      },
      {
        id: 'memorization',
        label: t('الحفظ', 'Hifz'),
        title: t('بدء الحفظ والتسميع من هذا الموضع', 'Start Hifz & recitation from this position'),
        isActive: false,
        icon: <Award className={`w-4 h-4 ${isLightPaper ? 'text-[#1F3A6E]' : 'text-[#D9B45A]'}`} />,
        onClick: () => {
          setActiveDockSheet('none');
          if (onOpenMemorization) {
            onOpenMemorization({
              surahNumber: headerSurahNumber,
              pageNumber: mushafPageNumber,
              ayahNumber: activeAyahContext.ayah?.numberInSurah || activeAyahNumber,
              readerMode,
            });
          } else {
            onNavigateView?.('memorization');
          }
        },
      }
    );

    // Wave 2: Family Hifz, Translations, Tajweed & Devotional sections
    if (onNavigateView) {
      items.push(
        {
          id: 'kids',
          label: t('الصغار', 'Kids'),
          title: t('قسم تحفيظ الصغار والتلقين والنجوم', 'Kids Hifz & audio stars'),
          isActive: false,
          icon: <Sprout className={`w-4 h-4 ${isLightPaper ? 'text-[#1F3A6E]' : 'text-[#D9B45A]'}`} />,
          onClick: () => {
            setActiveDockSheet('none');
            onNavigateView('kids');
          },
        },
        {
          id: 'translations',
          label: t('الترجمات', 'Translate'),
          title: t('ترجمات معاني القرآن (السويدية والإنجليزية)', 'Quran Translations (Swedish, English & more)'),
          isActive: false,
          icon: <Globe className={`w-4 h-4 ${isLightPaper ? 'text-[#1F3A6E]' : 'text-[#D9B45A]'}`} />,
          onClick: () => {
            setActiveDockSheet('none');
            onNavigateView('translations');
          },
        }
      );
    }

    items.push({
      id: 'tajweed',
      label: t('التجويد', 'Tajweed'),
      title: onNavigateView
        ? t('موسوعة التجويد', 'Tajweed Encyclopedia')
        : t('دليل ألوان التجويد', 'Tajweed Color Legend'),
      isActive: false,
      icon: <Sparkles className={`w-4 h-4 ${isLightPaper ? 'text-[#1F3A6E]' : 'text-[#D9B45A]'}`} />,
      onClick: () => {
        setActiveDockSheet('none');
        if (onNavigateView) {
          onNavigateView('tajweed');
        } else {
          onOpenTajweedLegend();
        }
      },
    });

    if (onNavigateView) {
      items.push(
        {
          id: 'khatma',
          label: t('الختمات', 'Khatma'),
          title: t('الختمات والورد اليومي', 'Collective Khatmas & Daily Wird'),
          isActive: false,
          icon: <Compass className={`w-4 h-4 ${isLightPaper ? 'text-[#1F3A6E]' : 'text-[#D9B45A]'}`} />,
          onClick: () => {
            setActiveDockSheet('none');
            onNavigateView('khatma');
          },
        },
        {
          id: 'ruqyah',
          label: t('الرقية', 'Ruqyah'),
          title: t('الرقية الشرعية والأذكار', 'Authentic Ruqyah & Adhkar'),
          isActive: false,
          icon: <ShieldCheck className={`w-4 h-4 ${isLightPaper ? 'text-[#1F3A6E]' : 'text-[#D9B45A]'}`} />,
          onClick: () => {
            setActiveDockSheet('none');
            onNavigateView('ruqyah');
          },
        },
        {
          id: 'mood',
          label: t('حياتي', 'Mood'),
          title: t('القرآن حياتي — آيات لقلبك', 'Quran & Mood Explorer'),
          isActive: false,
          icon: <Heart className={`w-4 h-4 ${isLightPaper ? 'text-[#1F3A6E]' : 'text-[#D9B45A]'}`} />,
          onClick: () => {
            setActiveDockSheet('none');
            onNavigateView('mood');
          },
        },
        // Wave 3: Journaling & Settings
        {
          id: 'journal',
          label: t('مفكرتي', 'Notes'),
          title: t('مفكرتي وعلامات التدبر', 'Personal journal & reflections'),
          isActive: false,
          icon: <PenLine className={`w-4 h-4 ${isLightPaper ? 'text-[#1F3A6E]' : 'text-[#D9B45A]'}`} />,
          onClick: () => {
            setActiveDockSheet('none');
            onNavigateView('journal');
          },
        }
      );
    }

    items.push({
      id: 'more',
      label: t('الضبط', 'Settings'),
      title: t('إعدادات المصحف وبقية أقسام بيان', "Mus'haf settings & Bayan sections"),
      isActive: activeDockSheet === 'more',
      icon: (
        <SlidersHorizontal
          className={`w-4 h-4 ${activeDockSheet === 'more' ? '' : isLightPaper ? 'text-[#1F3A6E]' : 'text-[#D9B45A]'}`}
        />
      ),
      onClick: () => setActiveDockSheet((s) => (s === 'more' ? 'none' : 'more')),
    });

    return orderMushafDialItems(items, customDockOrder);
  }, [
    lang,
    t,
    isAutoScrolling,
    autoScrollSpeed,
    activeDockSheet,
    isLightPaper,
    isPlayingAudio,
    currentBookmarkOnActive,
    onOpenMemorization,
    headerSurahNumber,
    mushafPageNumber,
    activeAyahContext,
    activeAyahNumber,
    readerMode,
    onNavigateView,
    onOpenTadabburModal,
    onOpenTajweedLegend,
    customDockOrder,
  ]);

  return (
    <div
      className={`flex flex-col transition-colors duration-200 ${
        isChromeHidden
          ? 'fixed inset-0 z-40 h-[100dvh]'
          : 'fixed inset-0 z-20 h-[100dvh] lg:static lg:inset-auto lg:h-auto lg:w-full'
      }`}
    >
      {/* Screen-reader live announcement on page, surah, or active Ayah changes */}
      <div className="sr-only" aria-live="polite" aria-atomic="true">
        {readerMode === 'page'
          ? t(
              `سورة ${headerSurahName}، صفحة ${formatLocalizedDigits(mushafPageNumber, lang)}، الآية ${formatLocalizedDigits(activeAyahNumber, lang)}`,
              `${resolveSurahTitle(headerSurahNumber, headerSurahName)}, Page ${mushafPageNumber}, Ayah ${activeAyahNumber}`
            )
          : t(
              `سورة ${surahData.meta.name}، الآية ${formatLocalizedDigits(activeAyahNumber, lang)}`,
              `${resolveSurahTitle(surahData.meta.number, surahData.meta.name)}, Ayah ${activeAyahNumber}`
            )}
      </div>

      {/* ===================== SLIM MUSHAF TOP HEADER (Fades & glides out in pure mode) ===================== */}
      <ReaderTopHeader
        glassHeaderClasses={glassHeaderClasses}
        isLightPaper={isLightPaper}
        isChromeHidden={isChromeHidden}
        readerMode={readerMode}
        mushafPageNumber={mushafPageNumber}
        headerSurahNumber={headerSurahNumber}
        headerSurahName={headerSurahName}
        headerJuzNumber={headerJuzNumber}
        resolveSurahTitle={resolveSurahTitle}
        wirdSummary={wirdSummary}
        effectiveRiwayah={effectiveRiwayah}
        effectiveRiwayahMeta={effectiveRiwayahMeta}
        appTheme={appTheme}
        onToggleAppTheme={onToggleAppTheme}
        onOpenSurahPicker={onOpenSurahPicker}
        onOpenAyahSearch={onOpenAyahSearch}
        onOpenKhatmaPlanner={onOpenKhatmaPlanner}
        onToggleFullScreen={onToggleFullScreen}
        onToggleChromeHidden={toggleChromeHidden}
        setActiveDockSheet={setActiveDockSheet}
        setQuickJumpTab={setQuickJumpTab}
        onOpenShortcuts={() => setIsShortcutsModalOpen(true)}
        onStepMushafPage={handleStepMushafPage}
        pinchSizePreview={pinchSizePreview}
        isUserInteracting={isUserInteracting}
        isEngineActive={isEngineActive}
        onResumeAutoReading={resumeAutoReading}
        autoScrollNotice={autoScrollNotice}
        onDismissNotice={() => setAutoScrollNotice(null)}
        onRetryPreload={() => {
          setAutoScrollNotice(null);
          setFailedPreloadPage(null);
          setPreloadRetryNonce((n) => n + 1);
          setIsAutoScrolling(true);
        }}
        onScrollToTop={() => {
          setAutoScrollNotice(null);
          if (containerRef.current) {
            containerRef.current.scrollTo({ top: 0, behavior: getScrollBehavior() });
          }
        }}
      />

      {/* ===================== PURE MUSHAF PAPER FRAME & SCROLLABLE SURFACE ===================== */}
      <MushafReadingCanvas
        containerRef={containerRef}
        ayahRefs={ayahRefs}
        pageSectionRefs={pageSectionRefs}
        isChromeHidden={isChromeHidden}
        isLightPaper={isLightPaper}
        themeClasses={getThemeClasses()}
        borderColor={getBorderColor()}
        readerMode={readerMode}
        setReaderMode={setReaderMode}
        isDualPage={isDualPage}
        surahData={surahData}
        activeAyahNumber={activeAyahNumber}
        manualHighlight={manualHighlight}
        isManualHighlightMode={isManualHighlightMode}
        bookmarksBySurah={bookmarksBySurah}
        isPlayingAudio={isPlayingAudio}
        fontSize={fontSize}
        lineHeightPx={lineHeightPx}
        ruledLinesStyle={ruledLinesStyle}
        effectiveTajweedActive={effectiveTajweedActive}
        computeActiveWordIndex={computeActiveWordIndex}
        onManualSelectAyah={handleManualSelectAyah}
        onTriggerAyahMenu={handleTriggerAyahMenu}
        onToggleBookmark={handleToggleBookmark}
        mushafPageNumber={mushafPageNumber}
        pageStream={pageStream}
        isLoadingPage={isLoadingPage}
        pageError={pageError}
        onRetryLoadPage={() => setPageReloadTrigger((c) => c + 1)}
        autoAdvancePage={autoAdvancePage}
        isPreloadingNextPage={isPreloadingNextPage}
        failedPreloadPage={failedPreloadPage}
        onRetryPreloadPage={() => {
          setFailedPreloadPage(null);
          setPreloadRetryNonce((n) => n + 1);
        }}
        onStepMushafPage={handleStepMushafPage}
        personalWirdPlan={personalWirdPlan}
        isCurrentPageRecordedToday={isCurrentPageRecordedToday}
        onWheel={handleWheel}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        onScroll={handleContainerScroll}
        onPointerDown={handleSurfacePointerDown}
        onPointerUp={handleSurfacePointerUp}
      />

      {/* ===================== SLIM ACTIVE STATUS STRIP & MANUAL HIGHLIGHT BAR ABOVE GLASS DOCK ===================== */}
      {!isChromeHidden && activeDockSheet === 'none' && !isAudioSheetOpen && !quickActionTarget && (isPlayingAudio || isAutoScrolling || Boolean(manualHighlight)) && (
        <ReaderStatusStrip
          statusStripRef={statusStripRef}
          isLightPaper={isLightPaper}
          glassDockClasses={glassDockClasses}
          isPlayingAudio={isPlayingAudio}
          isAutoScrolling={isAutoScrolling}
          isAutoScrollPaused={isAutoScrollPaused}
          setIsAutoScrollPaused={setIsAutoScrollPaused}
          isAdvancingPageUi={isAdvancingPageUi}
          autoAdvancePage={autoAdvancePage}
          autoScrollSpeed={autoScrollSpeed}
          scrollMode={scrollMode}
          isManualHighlightMode={isManualHighlightMode}
          manualHighlight={manualHighlight}
          selectedReciter={selectedReciter}
          activeAyahNumber={activeAyahNumber}
          bookmarksBySurah={bookmarksBySurah}
          ayahRefs={ayahRefs}
          programmaticSmoothScrollUntilRef={programmaticSmoothScrollUntilRef}
          resolveSurahTitle={resolveSurahTitle}
          onOpenTadabburModal={onOpenTadabburModal}
          onOpenShareModal={onOpenShareModal}
          onOpenAudioSheet={onOpenAudioSheet}
          onAyahAudioSelect={onAyahAudioSelect}
          onToggleBookmark={handleToggleBookmark}
          onClearManualHighlight={handleClearManualHighlight}
          onReturnToReciter={handleReturnToReciter}
          onToggleManualHighlightMode={handleToggleManualHighlightMode}
          onOpenDockSheet={setActiveDockSheet}
          onSpeedHoldStart={handleSpeedHoldStart}
          onClearSpeedHoldTimers={clearSpeedHoldTimers}
          onSpeedStepClick={handleSpeedStepClick}
        />
      )}

      {/* ===================== ANCHORED CIRCULAR GLASS DOCK (Recite CTA + Circular Sliding Dial) ===================== */}
      <CircularGlassDock
        items={dialItems}
        isLightSurface={isLightPaper}
        surfaceClasses={glassDockClasses}
        dir={dir}
        lang={lang}
        ariaLabel={t('أدوات المصحف السريعة', "Mus'haf quick tools")}
        trackAriaLabel={t(
          'أقسام وأدوات القراءة المتحركة — اسحب يميناً أو يساراً للتدوير',
          'Rotating reading tools — swipe left or right to browse'
        )}
        isChromeHidden={isChromeHidden}
        showAudioProgress={isPlayingAudio}
        audioProgressPercent={audioProgressPercent}
        onCustomize={onCustomizeDock}
        primaryCta={{
          label: t('تلاوة', 'Recite'),
          title: t('تشغيل أو إيقاف التلاوة الصوتية', 'Play or pause audio recitation'),
          isActive: isPlayingAudio || isAudioSheetOpen,
          icon: isPlayingAudio ? (
            <Pause className="w-4 h-4 fill-current" />
          ) : (
            <Play className="w-4 h-4 text-[#D9B45A] fill-[#D9B45A]/20" />
          ),
          onClick: () => {
            setActiveDockSheet('none');
            if (isPlayingAudio) {
              reciteButtonSyncPendingRef.current = false;
              onTogglePlayAudio?.();
              return;
            }
            const startTarget = resolveReciteStartTarget({
              readerMode,
              currentSurahNumber: surahData.meta.number,
              activeAyahNumber,
              visiblePageAyahs: pageData?.ayahs || [],
              manualHighlight: manualHighlight
                ? {
                    surahNumber: manualHighlight.surahNumber,
                    ayahNumber: manualHighlight.ayah.numberInSurah,
                  }
                : null,
            });
            // Guarantee synchronized word-highlight + reciter scroll when pressing "تلاوة"
            reciteButtonSyncPendingRef.current = true;
            manualHighlightRef.current = null;
            setManualHighlight(null);
            isManualHighlightModeRef.current = false;
            setIsManualHighlightMode(false);
            scrollModeRef.current = 'reciter-sync';
            setScrollMode('reciter-sync');
            isManualOverrideRef.current = false;
            setIsUserInteracting(false);
            setIsAutoScrollPaused(false);
            setIsPausedAtAyah(false);
            setIsAutoScrolling(true);
            if (!isSmartScrollActive) {
              onToggleSmartScroll?.();
            }
            syncScrollTopBaseline();

            if (startTarget.needsSwitch && onAyahAudioSelect) {
              onAyahAudioSelect(startTarget.ayahNumber, startTarget.surahNumber);
              return;
            }
            if (onTogglePlayAudio) {
              onTogglePlayAudio();
            } else {
              onOpenAudioSheet?.();
            }
          },
          onContextMenu: (e) => {
            e.preventDefault();
            onOpenAudioSheet?.();
          },
        }}
      />

      {/* ===================== DOCK FLOATING SHEETS ===================== */}
      {activeDockSheet !== 'none' && !isChromeHidden && (
        <>
          <div
            className="fixed inset-0 z-40 bg-black/30 backdrop-blur-[1px]"
            onClick={() => setActiveDockSheet('none')}
          />

          {/* Sheet 1: Quick Page & Juz Jump */}
          {activeDockSheet === 'quickjump' && (
            <QuickJumpSheet
              dialogRef={dockSheetDialogRef}
              glassSheetClasses={glassSheetClasses}
              quickJumpTab={quickJumpTab}
              setQuickJumpTab={setQuickJumpTab}
              pageInputDraft={pageInputDraft}
              setPageInputDraft={setPageInputDraft}
              headerJuzNumber={headerJuzNumber}
              onSubmitPage={handleJumpMushafPage}
              setReaderMode={setReaderMode}
              jumpToMushafPage={jumpToMushafPage}
              onNavigateToJuz={onNavigateToJuz}
              onClose={() => setActiveDockSheet('none')}
            />
          )}

          {/* Sheet 2: Bookmarks & Resume ("المراجع" / "Saved") */}
          {activeDockSheet === 'bookmarks' && (
            <BookmarksSheet
              dialogRef={dockSheetDialogRef}
              glassSheetClasses={glassSheetClasses}
              isLightPaper={isLightPaper}
              activeAyahContext={activeAyahContext}
              currentBookmarkOnActive={currentBookmarkOnActive}
              savedResumePos={savedResumePos}
              allBookmarksList={allBookmarksList}
              resolveSurahTitle={resolveSurahTitle}
              handleToggleBookmark={handleToggleBookmark}
              onNavigateToAyah={onNavigateToAyah}
              onNavigateView={onNavigateView}
              onClose={() => setActiveDockSheet('none')}
            />
          )}

          {/* Sheet 3: Auto-Scroll Settings */}
          {activeDockSheet === 'autoscroll' && (
            <AutoScrollSheet
              dialogRef={dockSheetDialogRef}
              glassSheetClasses={glassSheetClasses}
              isLightPaper={isLightPaper}
              isPlayingAudio={isPlayingAudio}
              scrollMode={scrollMode}
              setScrollMode={setScrollMode}
              isAutoScrolling={isAutoScrolling}
              setIsAutoScrolling={setIsAutoScrolling}
              setIsAutoScrollPaused={setIsAutoScrollPaused}
              isManualHighlightMode={isManualHighlightMode}
              hasManualHighlight={Boolean(manualHighlight)}
              handleToggleManualHighlightMode={handleToggleManualHighlightMode}
              autoScrollSpeed={autoScrollSpeed}
              setAutoScrollSpeed={setAutoScrollSpeed}
              fontSize={fontSize}
              adaptiveScrollPace={adaptiveScrollPace}
              setAdaptiveScrollPace={setAdaptiveScrollPace}
              pauseAtAyahEnds={pauseAtAyahEnds}
              setPauseAtAyahEnds={setPauseAtAyahEnds}
              autoAdvancePage={autoAdvancePage}
              setAutoAdvancePage={setAutoAdvancePage}
              handleSpeedHoldStart={handleSpeedHoldStart}
              clearSpeedHoldTimers={clearSpeedHoldTimers}
              handleSpeedStepClick={handleSpeedStepClick}
              onClose={() => setActiveDockSheet('none')}
            />
          )}

          {/* Sheet 4: Unified "More" Drawer (Current Ayah + Mushaf Settings + Bayan Sections) */}
          {activeDockSheet === 'more' && (
            <ReaderSettingsSheet
              dialogRef={dockSheetDialogRef}
              glassSheetClasses={glassSheetClasses}
              isLightPaper={isLightPaper}
              activeAyahContext={activeAyahContext}
              resolveSurahTitle={resolveSurahTitle}
              readerMode={readerMode}
              setReaderMode={setReaderMode}
              fontSize={fontSize}
              setFontSize={setFontSize}
              theme={theme}
              handleSelectPaperTheme={handleSelectPaperTheme}
              isRuledLines={isRuledLines}
              setIsRuledLines={setIsRuledLines}
              isTajweedActive={isTajweedActive}
              onToggleTajweed={onToggleTajweed}
              onOpenTajweedLegend={onOpenTajweedLegend}
              isDualPage={isDualPage}
              setIsDualPage={setIsDualPage}
              appTheme={appTheme}
              onToggleAppTheme={onToggleAppTheme}
              effectiveRiwayah={effectiveRiwayah}
              effectiveRiwayahMeta={effectiveRiwayahMeta}
              handleSelectRiwayah={handleSelectRiwayah}
              effectiveMushafFont={effectiveMushafFont}
              handleSelectMushafFont={handleSelectMushafFont}
              onOpenTadabburModal={onOpenTadabburModal}
              onOpenShareModal={onOpenShareModal}
              onOpenAudioSheet={onOpenAudioSheet}
              onNavigateView={onNavigateView}
              onOpenKhatmaPlanner={onOpenKhatmaPlanner}
              onCustomizeDock={onCustomizeDock}
              onOpenShortcuts={() => setIsShortcutsModalOpen(true)}
              onClose={() => setActiveDockSheet('none')}
            />
          )}
        </>
      )}

      {/* ===================== AYAH CONTEXTUAL QUICK-ACTION SHEET (on ﴿١٤﴾ tap or Long-Press) ===================== */}
      {quickActionTarget && (
        <QuickActionSheet
          dialogRef={quickActionDialogRef}
          target={quickActionTarget}
          isChromeHidden={isChromeHidden}
          isLightPaper={isLightPaper}
          glassSheetClasses={glassSheetClasses}
          bookmarksBySurah={bookmarksBySurah}
          copiedQuickAyahKey={copiedQuickAyahKey}
          setCopiedQuickAyahKey={setCopiedQuickAyahKey}
          surahStartPage={surahData.meta.startPage}
          readerMode={readerMode}
          resolveSurahTitle={resolveSurahTitle}
          onClose={() => setQuickActionTarget(null)}
          onClearManualHighlight={() => setManualHighlight(null)}
          onToggleBookmark={handleToggleBookmark}
          onAyahAudioSelect={onAyahAudioSelect}
          onOpenTadabburModal={onOpenTadabburModal}
          onOpenShareModal={onOpenShareModal}
          onOpenMemorization={onOpenMemorization}
        />
      )}

      <ReaderShortcutsModal
        isOpen={isShortcutsModalOpen}
        onClose={() => setIsShortcutsModalOpen(false)}
      />
    </div>
  );
};
