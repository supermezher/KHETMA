import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  Ayah,
  MushafPageAyah,
  MushafPageData,
  SurahData,
  WordSegment,
  getMushafPageData,
  getSurahAudioSegments,
  sanitizeAyahText,
} from '../data/quranService';
import { recordPageProgress } from '../data/faithAnalyticsService';
import { recordMushafPageReadInWird } from '../utils/personalKhatma';
import { getSpokenWordRawIndices } from '../utils/tajweedParser';
import { resolveActiveWordIndex } from '../utils/kidsHifzStore';
import {
  appendUniquePageItem,
  computeTrimmedPageStream,
  resolveVisiblePageFromOffsets,
} from '../utils/mushafGestures';
import { Reciter } from '../data/reciters';
import { RiwayahId } from '../data/quranEditions';
import { useLanguage } from '../utils/i18n';
import { ReaderMode } from '../components/reader/readerPrefs';

export interface MushafPageSurahGroup {
  surahNumber: number;
  surahName: string;
  revelationTypeAr: 'مكية' | 'مدنية';
  bismillahPre: boolean;
  startsAtAyahOne: boolean;
  ayahs: MushafPageAyah[];
}

export function groupPageAyahsBySurah(ayahs: MushafPageAyah[]): MushafPageSurahGroup[] {
  const groups: MushafPageSurahGroup[] = [];
  for (const ayah of ayahs) {
    const last = groups[groups.length - 1];
    if (!last || last.surahNumber !== ayah.surahNumber) {
      groups.push({
        surahNumber: ayah.surahNumber,
        surahName: ayah.surahName,
        revelationTypeAr: ayah.revelationTypeAr,
        bismillahPre: ayah.bismillahPre,
        startsAtAyahOne: ayah.numberInSurah === 1,
        ayahs: [ayah],
      });
    } else {
      last.ayahs.push(ayah);
    }
  }
  return groups;
}

export interface MushafScrollEngineBridge {
  cancelPageAdvance: (resetFlag?: boolean) => void;
  syncScrollTopBaseline: (overrideTop?: number) => void;
  preciseScrollTop: React.MutableRefObject<number>;
  lastProgrammaticScrollTopRef: React.MutableRefObject<number>;
  lastProgrammaticWriteAtRef: React.MutableRefObject<number>;
}

export interface UseMushafPageStreamOptions {
  surahData: SurahData;
  activeAyahNumber: number;
  readerMode: ReaderMode;
  setReaderMode: React.Dispatch<React.SetStateAction<ReaderMode>>;
  readerModeRef: React.MutableRefObject<ReaderMode>;
  autoAdvancePage: boolean;
  effectiveRiwayah: RiwayahId;
  selectedReciter?: Reciter;
  isPlayingAudio?: boolean;
  currentTime?: number;
  duration?: number;
  containerRef: React.RefObject<HTMLDivElement | null>;
  pageSectionRefs: React.MutableRefObject<Record<number, HTMLElement | null>>;
  scrollEngineBridgeRef: React.MutableRefObject<MushafScrollEngineBridge | null>;
  onAfterJumpSubmit?: () => void;
}

export function useMushafPageStream({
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
  onAfterJumpSubmit,
}: UseMushafPageStreamOptions) {
  const { t } = useLanguage();

  const [mushafPageNumber, setMushafPageNumber] = useState<number>(() => {
    const matched = surahData.ayahs.find((a) => a.numberInSurah === activeAyahNumber);
    return matched?.page || surahData.meta.startPage || 1;
  });
  const [pageStreamAnchor, setPageStreamAnchor] = useState<number>(() => mushafPageNumber);
  const [pageJumpNonce, setPageJumpNonce] = useState<number>(0);
  const [pageInputDraft, setPageInputDraft] = useState<string>(() => String(mushafPageNumber));
  const [pageStream, setPageStream] = useState<MushafPageData[]>([]);
  const [isPreloadingNextPage, setIsPreloadingNextPage] = useState<boolean>(false);
  const [preloadRetryNonce, setPreloadRetryNonce] = useState<number>(0);
  const [failedPreloadPage, setFailedPreloadPage] = useState<number | null>(null);
  const [isLoadingPage, setIsLoadingPage] = useState<boolean>(false);
  const [pageError, setPageError] = useState<string | null>(null);
  const [pageReloadTrigger, setPageReloadTrigger] = useState<number>(0);
  const [segmentsBySurahKey, setSegmentsBySurahKey] = useState<
    Record<string, Record<number, WordSegment[]>>
  >({});

  const initialPageInModeRef = useRef<number | null>(null);
  const streamSessionIdRef = useRef<number>(0);
  const inFlightPreloadRef = useRef<Set<number>>(new Set());
  const pendingTopTrimCompensationRef = useRef<number>(0);
  const fetchedSegmentKeysRef = useRef<Set<string>>(new Set());
  const lastVisiblePageSyncAtRef = useRef<number>(0);

  const pageStreamRef = useRef<MushafPageData[]>(pageStream);
  pageStreamRef.current = pageStream;
  const mushafPageNumberRef = useRef<number>(mushafPageNumber);
  mushafPageNumberRef.current = mushafPageNumber;

  const pageData = useMemo(
    () => pageStream.find((p) => p.pageNumber === mushafPageNumber) ?? pageStream[0] ?? null,
    [pageStream, mushafPageNumber]
  );

  const pageSurahGroups = useMemo(
    () => (pageData ? groupPageAyahsBySurah(pageData.ayahs) : []),
    [pageData]
  );

  // Dynamic active Mushaf header metadata (always matches currently displayed page)
  const headerSurahNumber =
    readerMode === 'page' && pageSurahGroups[0]
      ? pageSurahGroups[0].surahNumber
      : surahData.meta.number;
  const headerSurahName =
    readerMode === 'page' && pageSurahGroups[0]
      ? pageSurahGroups[0].surahName
      : surahData.meta.name;
  const headerJuzNumber =
    readerMode === 'page' && pageData?.ayahs[0]
      ? pageData.ayahs[0].juz
      : surahData.ayahs.find((a) => a.numberInSurah === activeAyahNumber)?.juz ||
        surahData.meta.juzNumber;

  const syncVisibleStreamPage = useCallback((force = false) => {
    if (readerModeRef.current !== 'page') return;
    const stream = pageStreamRef.current;
    if (stream.length <= 1 || !containerRef.current) return;

    const nowMs = performance.now();
    if (!force && nowMs - lastVisiblePageSyncAtRef.current < 140) {
      return;
    }
    lastVisiblePageSyncAtRef.current = nowMs;

    const containerRect = containerRef.current.getBoundingClientRect();
    const readingLineY = containerRect.top + Math.min(180, containerRect.height * 0.35);

    const entries = stream
      .map((pg) => {
        const el = pageSectionRefs.current[pg.pageNumber];
        if (!el) return null;
        const r = el.getBoundingClientRect();
        return { pageNumber: pg.pageNumber, top: r.top, bottom: r.bottom };
      })
      .filter((e): e is { pageNumber: number; top: number; bottom: number } => e !== null);

    const visiblePage = resolveVisiblePageFromOffsets(
      entries,
      readingLineY,
      mushafPageNumberRef.current
    );
    if (visiblePage !== mushafPageNumberRef.current) {
      mushafPageNumberRef.current = visiblePage;
      setMushafPageNumber(visiblePage);
      setPageInputDraft(String(visiblePage));
      recordPageProgress(visiblePage);
      if (initialPageInModeRef.current !== null && initialPageInModeRef.current !== visiblePage) {
        recordMushafPageReadInWird(visiblePage);
      }
    }
  }, [containerRef, pageSectionRefs, readerModeRef]);

  const jumpToMushafPage = useCallback((targetPage: number) => {
    const clamped = Math.min(604, Math.max(1, Math.round(targetPage)));
    streamSessionIdRef.current += 1;
    inFlightPreloadRef.current.clear();
    setFailedPreloadPage(null);
    setMushafPageNumber(clamped);
    setPageStreamAnchor(clamped);
    setPageJumpNonce((n) => n + 1);
    setPageInputDraft(String(clamped));
  }, []);

  const handleStepMushafPage = useCallback(
    (delta: number) => {
      scrollEngineBridgeRef.current?.cancelPageAdvance(true);
      jumpToMushafPage(mushafPageNumberRef.current + delta);
    },
    [jumpToMushafPage, scrollEngineBridgeRef]
  );

  const handleJumpMushafPage = useCallback(
    (e: React.FormEvent) => {
      e.preventDefault();
      scrollEngineBridgeRef.current?.cancelPageAdvance(false);

      const parsed = parseInt(pageInputDraft, 10);
      if (Number.isFinite(parsed)) {
        const clamped = Math.min(604, Math.max(1, parsed));
        setReaderMode('page');
        jumpToMushafPage(clamped);
        onAfterJumpSubmit?.();
      } else {
        setPageInputDraft(String(mushafPageNumber));
      }
    },
    [
      jumpToMushafPage,
      mushafPageNumber,
      onAfterJumpSubmit,
      pageInputDraft,
      scrollEngineBridgeRef,
      setReaderMode,
    ]
  );

  // Fetch initial/anchor 604-page Mushaf data when Page mode is active or user jumps explicitly
  useEffect(() => {
    if (readerMode !== 'page') {
      initialPageInModeRef.current = null;
      return;
    }
    let isCancelled = false;
    streamSessionIdRef.current += 1;
    const sessionId = streamSessionIdRef.current;
    inFlightPreloadRef.current.clear();
    setFailedPreloadPage(null);
    setPageStream([]);
    setIsLoadingPage(true);
    setPageError(null);

    getMushafPageData(pageStreamAnchor, effectiveRiwayah)
      .then((data) => {
        if (!isCancelled && streamSessionIdRef.current === sessionId) {
          setPageStream([data]);
          setMushafPageNumber(pageStreamAnchor);
          setPageInputDraft(String(pageStreamAnchor));
          setIsLoadingPage(false);
          recordPageProgress(pageStreamAnchor);
          if (initialPageInModeRef.current === null) {
            initialPageInModeRef.current = pageStreamAnchor;
          } else if (initialPageInModeRef.current !== pageStreamAnchor) {
            recordMushafPageReadInWird(pageStreamAnchor);
          }
          if (containerRef.current) {
            containerRef.current.scrollTop = 0;
            scrollEngineBridgeRef.current?.syncScrollTopBaseline(0);
          }
          scrollEngineBridgeRef.current?.cancelPageAdvance(false);
        }
      })
      .catch((err) => {
        if (!isCancelled && streamSessionIdRef.current === sessionId) {
          setPageError(
            err instanceof Error ? err.message : t('تعذر تحميل صفحة المصحف', "Could not load Mus'haf page")
          );
          setIsLoadingPage(false);
          scrollEngineBridgeRef.current?.cancelPageAdvance(false);
        }
      });

    return () => {
      isCancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [readerMode, pageStreamAnchor, pageJumpNonce, pageReloadTrigger, effectiveRiwayah]);

  // Silently preload and append the next Mushaf page below current page for seamless connected flow
  useEffect(() => {
    if (readerMode !== 'page' || isLoadingPage) return;

    if (!autoAdvancePage) {
      if (pageStream.length > 1) {
        const currentOnly = pageStream.find((p) => p.pageNumber === mushafPageNumber);
        if (currentOnly) {
          const firstEl = pageSectionRefs.current[pageStream[0].pageNumber];
          const activeEl = pageSectionRefs.current[currentOnly.pageNumber];
          if (firstEl && activeEl) {
            const delta = Math.max(
              0,
              activeEl.getBoundingClientRect().top - firstEl.getBoundingClientRect().top
            );
            if (delta > 0) {
              pendingTopTrimCompensationRef.current += delta;
            }
          }
          setPageStream([currentOnly]);
        }
      }
      setIsPreloadingNextPage(false);
      setFailedPreloadPage(null);
      return;
    }

    const nextTargetPage = mushafPageNumber + 1;
    if (nextTargetPage > 604) {
      setIsPreloadingNextPage(false);
      return;
    }

    if (pageStream.some((p) => p.pageNumber === nextTargetPage)) {
      setIsPreloadingNextPage(false);
      return;
    }

    if (inFlightPreloadRef.current.has(nextTargetPage)) return;

    const sessionId = streamSessionIdRef.current;
    inFlightPreloadRef.current.add(nextTargetPage);
    setIsPreloadingNextPage(true);
    setFailedPreloadPage(null);

    getMushafPageData(nextTargetPage, effectiveRiwayah)
      .then((nextData) => {
        inFlightPreloadRef.current.delete(nextTargetPage);
        if (streamSessionIdRef.current !== sessionId) return;
        setPageStream((prev) => appendUniquePageItem(prev, nextData));
        setIsPreloadingNextPage(inFlightPreloadRef.current.size > 0);
      })
      .catch(() => {
        inFlightPreloadRef.current.delete(nextTargetPage);
        if (streamSessionIdRef.current !== sessionId) return;
        setFailedPreloadPage(nextTargetPage);
        setIsPreloadingNextPage(inFlightPreloadRef.current.size > 0);
      });
  }, [
    readerMode,
    autoAdvancePage,
    mushafPageNumber,
    pageStream,
    isLoadingPage,
    preloadRetryNonce,
    effectiveRiwayah,
    pageSectionRefs,
  ]);

  // Trim distant older pages from top of continuous stream without accumulating unbounded DOM
  useEffect(() => {
    if (readerMode !== 'page' || !autoAdvancePage || pageStream.length <= 6) return;
    const { kept, trimmedPageNumbers } = computeTrimmedPageStream(pageStream, mushafPageNumber, 6);
    if (trimmedPageNumbers.length === 0 || kept.length === 0) return;

    const firstTrimEl = pageSectionRefs.current[trimmedPageNumbers[0]];
    const firstKeptEl = pageSectionRefs.current[kept[0].pageNumber];
    if (firstTrimEl && firstKeptEl) {
      const delta = Math.max(
        0,
        firstKeptEl.getBoundingClientRect().top - firstTrimEl.getBoundingClientRect().top
      );
      if (delta > 0) {
        pendingTopTrimCompensationRef.current += delta;
      }
    }
    setPageStream(kept);
  }, [readerMode, autoAdvancePage, pageStream, mushafPageNumber, pageSectionRefs]);

  // Apply scroll offset compensation synchronously before browser paint after top-page pruning
  useLayoutEffect(() => {
    const comp = pendingTopTrimCompensationRef.current;
    const bridge = scrollEngineBridgeRef.current;
    if (comp > 0 && containerRef.current) {
      pendingTopTrimCompensationRef.current = 0;
      const nextTop = Math.max(0, containerRef.current.scrollTop - comp);
      if (bridge) {
        bridge.lastProgrammaticWriteAtRef.current = performance.now();
      }
      containerRef.current.scrollTop = nextTop;
      if (bridge) {
        bridge.preciseScrollTop.current = nextTop;
        bridge.lastProgrammaticScrollTopRef.current = containerRef.current.scrollTop;
      }
    }
  }, [pageStream, containerRef, scrollEngineBridgeRef]);

  // Fetch Quran.com word-timing segments (valid only when both visual text and reciter follow Hafs)
  useEffect(() => {
    const canUseSegments =
      effectiveRiwayah === 'hafs' && (selectedReciter?.riwayahId ?? 'hafs') === 'hafs';
    const recId = canUseSegments ? selectedReciter?.quranComRecitationId : undefined;
    if (!recId) return;

    const targetSurahs = new Set<number>([surahData.meta.number]);
    if (readerMode === 'page') {
      pageStream.forEach((pg) => pg.ayahs.forEach((a) => targetSurahs.add(a.surahNumber)));
    }

    let cancelled = false;
    targetSurahs.forEach((sNum) => {
      const cacheKey = `${recId}:${sNum}`;
      if (fetchedSegmentKeysRef.current.has(cacheKey)) return;
      fetchedSegmentKeysRef.current.add(cacheKey);

      getSurahAudioSegments(recId, sNum)
        .then((segs) => {
          if (Object.keys(segs).length === 0) {
            fetchedSegmentKeysRef.current.delete(cacheKey);
            return;
          }
          if (!cancelled) {
            setSegmentsBySurahKey((prev) => ({ ...prev, [cacheKey]: segs }));
          }
        })
        .catch(() => {
          fetchedSegmentKeysRef.current.delete(cacheKey);
        });
    });

    return () => {
      cancelled = true;
    };
  }, [
    selectedReciter?.quranComRecitationId,
    selectedReciter?.riwayahId,
    effectiveRiwayah,
    surahData.meta.number,
    readerMode,
    pageStream,
  ]);

  const computeActiveWordIndex = useCallback(
    (ayah: Ayah, targetSurahNum: number): number | undefined => {
      const isActive =
        targetSurahNum === surahData.meta.number && activeAyahNumber === ayah.numberInSurah;
      if (!isActive || !isPlayingAudio || !duration || duration <= 0) return undefined;

      const cleanText = sanitizeAyahText(ayah.text, targetSurahNum, ayah.numberInSurah);
      const words = cleanText.trim().split(/\s+/).filter(Boolean);
      if (words.length === 0) return undefined;

      const spokenIndices = getSpokenWordRawIndices(words);
      const canUseSegments =
        effectiveRiwayah === 'hafs' && (selectedReciter?.riwayahId ?? 'hafs') === 'hafs';
      const recId = canUseSegments ? selectedReciter?.quranComRecitationId : undefined;
      const segs = recId
        ? segmentsBySurahKey[`${recId}:${targetSurahNum}`]?.[ayah.numberInSurah]
        : undefined;

      const wordWeights = !segs
        ? spokenIndices.map((idx) =>
            Math.max(
              1,
              words[idx].replace(
                /[\u064B-\u065F\u0670\u06D6-\u06ED\u08D3-\u08FF\u200C-\u200F]/g,
                ''
              ).length
            )
          )
        : undefined;

      const spokenIdx = resolveActiveWordIndex(
        segs,
        (currentTime || 0) * 1000,
        duration * 1000,
        spokenIndices.length,
        wordWeights
      );

      if (spokenIdx < 0) return undefined;
      return spokenIndices[spokenIdx];
    },
    [
      activeAyahNumber,
      currentTime,
      duration,
      effectiveRiwayah,
      isPlayingAudio,
      segmentsBySurahKey,
      selectedReciter?.quranComRecitationId,
      selectedReciter?.riwayahId,
      surahData.meta.number,
    ]
  );

  return {
    mushafPageNumber,
    setMushafPageNumber,
    pageStreamAnchor,
    pageJumpNonce,
    pageInputDraft,
    setPageInputDraft,
    pageStream,
    pageData,
    pageSurahGroups,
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
  };
}
