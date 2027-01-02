import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { Award, BrainCircuit, CalendarClock } from 'lucide-react';
import { Ayah, getMushafPageData, sanitizeAyahText } from '../data/quranService';
import { SURAHS_LIST, getSurahDisplayName } from '../data/quranMetadata';
import { safeLocalStorage } from '../utils/safeStorage';
import { formatLocalDate, recordAyahReadActivity } from '../data/faithAnalyticsService';
import { recordMushafPageReadInWird } from '../utils/personalKhatma';
import { notifyPersonalDataChanged } from '../utils/wirdReminders';
import { formatLocalizedDigits, useLanguage } from '../utils/i18n';
import {
  buildGlobalSrsSchedule,
  computeNextLadderSrsState,
  consumePendingMemorizationTab,
  notifySrsUpdated,
  snoozeSrsRecord,
} from '../utils/spacedRepetition';
import {
  MemorizationRepeatTarget,
  HidePattern,
  StudyTab,
  QuizMode,
  SrsRating,
  SrsRecord,
  HifzScopeMode,
  ReciteViewMode,
  SRS_STORAGE_KEY,
  computeNextSrsState,
  isMemorizationWordHidden,
  getNextHiddenWordIndex,
  filterAyahsInRange,
  computeMasterySummary,
  buildLinkingQuizPrompts,
  buildFillBlankQuizPrompts,
  buildSurahPageSpans,
  computePageMasteryStats,
  findSurahForMushafPageFallback,
  findSurahsStartingOnMushafPage,
  setPendingMushafPageTarget,
  consumePendingMushafPageState,
} from '../utils/memorizationHelpers';
import { copyTextToClipboard } from '../utils/phase2Helpers';
import {
  computeDueSpanForSurah,
  formatHifzSessionSummaryText,
} from '../utils/phase6Helpers';
import { handleTabListKeyNavigation } from '../utils/phase9Helpers';
import { useMemorizationAudio } from '../hooks/useMemorizationAudio';
import { SpacedRepetitionPanel } from './SpacedRepetitionPanel';
import { MemorizationSpanPanel } from './memorization/MemorizationSpanPanel';
import {
  MemorizationRangePlaybackMode,
  MemorizationReciteWorkspace,
} from './memorization/MemorizationReciteWorkspace';
import { MemorizationQuizPanel } from './memorization/MemorizationQuizPanel';

export type { MemorizationRepeatTarget, SrsRecord };
export { computeNextSrsState };

export interface PlaybackCycleEvent {
  ayahNumber: number;
  nonce: number;
}

interface MemorizationModeProps {
  ayahs: Ayah[];
  surahNumber: number;
  surahName: string;
  onClose: () => void;
  onPlayAyah: (ayahNum: number) => void;
  onPauseAudio?: () => void;
  onFocusAyah?: (ayahNum: number) => void;
  onChangeSurah?: (surahNum: number) => void;
  activeAudioAyahNumber?: number;
  isPlayingAudio?: boolean;
  repeatTarget?: MemorizationRepeatTarget;
  onChangeRepeatTarget?: (target: MemorizationRepeatTarget) => void;
  currentRepeat?: number;
  playbackCycleEvent?: PlaybackCycleEvent | null;
  reciterName?: string;
  reciterServerKey?: string;
}

function getInitialRangeForSurah(ayahs: Ayah[], anchorAyah?: number): { start: number; end: number } {
  if (ayahs.length === 0) return { start: 1, end: 1 };
  const firstNum = ayahs[0].numberInSurah;
  const lastNum = ayahs[ayahs.length - 1].numberInSurah;
  if (ayahs.length <= 15) {
    return { start: firstNum, end: lastNum };
  }
  const clampedAnchor =
    anchorAyah && anchorAyah >= firstNum && anchorAyah <= lastNum ? anchorAyah : firstNum;
  const start = clampedAnchor;
  const end = Math.min(lastNum, start + 6);
  return { start, end };
}

export const MemorizationMode: React.FC<MemorizationModeProps> = ({
  ayahs,
  surahNumber,
  surahName,
  onClose,
  onPlayAyah,
  onPauseAudio,
  onFocusAyah,
  onChangeSurah,
  activeAudioAyahNumber,
  isPlayingAudio = false,
  repeatTarget: propRepeatTarget,
  onChangeRepeatTarget: propOnChangeRepeatTarget,
  currentRepeat: propCurrentRepeat,
  playbackCycleEvent,
  reciterName,
  reciterServerKey,
}) => {
  const { lang, isEnglish, t } = useLanguage();
  const currentSurahMeta = useMemo(
    () => SURAHS_LIST.find((s) => s.number === surahNumber),
    [surahNumber]
  );
  const displaySurahName = currentSurahMeta
    ? getSurahDisplayName(currentSurahMeta, lang)
    : surahName;

  const [studyTab, setStudyTab] = useState<StudyTab>(() => consumePendingMemorizationTab() || 'recite');
  const [quizMode, setQuizMode] = useState<QuizMode>('next-ayah');
  const [onlyDueFilter, setOnlyDueFilter] = useState<boolean>(false);
  const pendingReviewTargetRef = useRef<{
    surahNumber: number;
    startAyah: number;
    onlyDue: boolean;
  } | null>(null);

  const surahPageSpans = useMemo(() => buildSurahPageSpans(ayahs), [ayahs]);

  const initialBounds = useMemo(
    () => getInitialRangeForSurah(ayahs, activeAudioAyahNumber),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [surahNumber, ayahs.length]
  );

  const [scopeMode, setScopeMode] = useState<HifzScopeMode>('ayah-range');
  const scopeModeRef = useRef<HifzScopeMode>('ayah-range');
  const [reciteViewMode, setReciteViewMode] = useState<ReciteViewMode>('single-ayah');
  const [selectedPageNumber, setSelectedPageNumber] = useState<number>(
    () => surahPageSpans[0]?.pageNumber ?? 1
  );
  const [pageJumpInput, setPageJumpInput] = useState<string>(
    () => String(surahPageSpans[0]?.pageNumber ?? 1)
  );
  const [isJumpingPage, setIsJumpingPage] = useState<boolean>(false);
  const [coSurahsOnPage, setCoSurahsOnPage] = useState<
    Array<{ surahNumber: number; surahName: string; startAyah: number; endAyah: number }>
  >([]);

  const [rangeStart, setRangeStart] = useState<number>(initialBounds.start);
  const [rangeEnd, setRangeEnd] = useState<number>(initialBounds.end);

  const [currentIdx, setCurrentIdx] = useState<number>(0);
  const [hidePattern, setHidePattern] = useState<HidePattern>('first-word-only');
  const [revealedWordIndices, setRevealedWordIndices] = useState<Set<number>>(new Set());
  const [pageRevealedMap, setPageRevealedMap] = useState<Record<number, Set<number>>>({});
  const [showTafsirAnchor, setShowTafsirAnchor] = useState<boolean>(false);

  const [internalRepeatTarget, setInternalRepeatTarget] = useState<MemorizationRepeatTarget>(1);
  const repeatTarget = propRepeatTarget ?? internalRepeatTarget;
  const setRepeatTarget = propOnChangeRepeatTarget ?? setInternalRepeatTarget;
  const currentRepeat = propCurrentRepeat ?? 1;

  const [rangePlaybackMode, setRangePlaybackMode] = useState<MemorizationRangePlaybackMode>('single');
  const [pauseForRepeatSec, setPauseForRepeatSec] = useState<0 | 3>(0);
  const [waitingCountdown, setWaitingCountdown] = useState<number | null>(null);
  const pendingAdvanceTimerRef = useRef<number | null>(null);
  const pendingCountdownIntervalRef = useRef<number | null>(null);
  const lastHandledCycleNonceRef = useRef<number>(playbackCycleEvent?.nonce ?? 0);

  const [srsMap, setSrsMap] = useState<Record<string, SrsRecord>>(() => {
    return safeLocalStorage.getJSON<Record<string, SrsRecord>>(SRS_STORAGE_KEY, {});
  });

  // Quiz state
  const [quizIndex, setQuizIndex] = useState<number>(0);
  const [selectedQuizAnswer, setSelectedQuizAnswer] = useState<string | number | null>(null);
  const [quizScore, setQuizScore] = useState<{ correct: number; total: number }>({
    correct: 0,
    total: 0,
  });
  const [quizFinished, setQuizFinished] = useState<boolean>(false);
  const [missedQuizIds, setMissedQuizIds] = useState<string[]>([]);
  const [reviewMissedOnlyIds, setReviewMissedOnlyIds] = useState<Set<string> | null>(null);
  const [copiedSessionSummary, setCopiedSessionSummary] = useState<boolean>(false);

  const studyTabRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const scopeTabRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const quizTabRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  const clearPendingAdvanceTimers = useCallback(() => {
    if (pendingAdvanceTimerRef.current !== null) {
      window.clearTimeout(pendingAdvanceTimerRef.current);
      pendingAdvanceTimerRef.current = null;
    }
    if (pendingCountdownIntervalRef.current !== null) {
      window.clearInterval(pendingCountdownIntervalRef.current);
      pendingCountdownIntervalRef.current = null;
    }
    setWaitingCountdown(null);
  }, []);

  const todayStr = formatLocalDate(new Date());

  const rangeAyahs = useMemo(
    () => filterAyahsInRange(ayahs, rangeStart, rangeEnd),
    [ayahs, rangeStart, rangeEnd]
  );

  const dueAyahsInRange = useMemo(() => {
    return rangeAyahs.filter((a) => {
      const rec = srsMap[`${surahNumber}:${a.numberInSurah}`];
      return !rec || rec.nextReviewDate <= todayStr;
    });
  }, [rangeAyahs, srsMap, surahNumber, todayStr]);

  const rangeSummary = useMemo(
    () => computeMasterySummary(rangeAyahs, srsMap, surahNumber, todayStr),
    [rangeAyahs, srsMap, surahNumber, todayStr]
  );

  const surahSummary = useMemo(
    () => computeMasterySummary(ayahs, srsMap, surahNumber, todayStr),
    [ayahs, srsMap, surahNumber, todayStr]
  );

  const isDueListEmpty = onlyDueFilter && dueAyahsInRange.length === 0;
  const activeAyahList = onlyDueFilter ? dueAyahsInRange : rangeAyahs;
  const safeIdx =
    activeAyahList.length > 0 ? Math.min(currentIdx, activeAyahList.length - 1) : 0;
  const currentAyah = activeAyahList[safeIdx] ?? null;

  const cleanText = currentAyah
    ? sanitizeAyahText(currentAyah.text, surahNumber, currentAyah.numberInSurah)
    : '';
  const words = useMemo(
    () => (cleanText.trim() ? cleanText.trim().split(/\s+/) : []),
    [cleanText]
  );

  const isFullPage = scopeMode === 'mushaf-page' && reciteViewMode === 'full-page';

  const audio = useMemorizationAudio({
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
  });

  const {
    cleanupRecordingResources,
    setMicError,
    setVoiceInterimMap,
    voiceEval,
    isVoiceChecking,
    isRecording,
  } = audio;

  useEffect(() => {
    scopeModeRef.current = scopeMode;
  }, [scopeMode]);

  // Reset state cleanly when surah changes (honoring cross-surah Mushaf page navigation targets)
  useEffect(() => {
    clearPendingAdvanceTimers();
    cleanupRecordingResources(true);
    const pendingTarget = consumePendingMushafPageState(surahNumber);
    if (pendingTarget !== null && surahPageSpans.length > 0) {
      const matchedSpan =
        surahPageSpans.find((sp) => sp.pageNumber === pendingTarget.pageNumber) ?? surahPageSpans[0];
      setScopeMode('mushaf-page');
      scopeModeRef.current = 'mushaf-page';
      setReciteViewMode(pendingTarget.reciteViewMode);
      setSelectedPageNumber(matchedSpan.pageNumber);
      setPageJumpInput(String(matchedSpan.pageNumber));
      setRangeStart(matchedSpan.startAyah);
      setRangeEnd(matchedSpan.endAyah);
      onFocusAyah?.(matchedSpan.startAyah);
    } else if (scopeModeRef.current === 'mushaf-page' && surahPageSpans.length > 0) {
      const firstSpan = surahPageSpans[0];
      setSelectedPageNumber(firstSpan.pageNumber);
      setPageJumpInput(String(firstSpan.pageNumber));
      setRangeStart(firstSpan.startAyah);
      setRangeEnd(firstSpan.endAyah);
      onFocusAyah?.(firstSpan.startAyah);
    } else {
      setRangeStart(initialBounds.start);
      setRangeEnd(initialBounds.end);
      if (surahPageSpans[0]) {
        setSelectedPageNumber(surahPageSpans[0].pageNumber);
        setPageJumpInput(String(surahPageSpans[0].pageNumber));
      }
    }
    const pendingReview = pendingReviewTargetRef.current;
    if (pendingReview && pendingReview.surahNumber === surahNumber) {
      pendingReviewTargetRef.current = null;
      const clampedStart = Math.max(
        ayahs[0]?.numberInSurah ?? 1,
        Math.min(ayahs[ayahs.length - 1]?.numberInSurah ?? 1, pendingReview.startAyah)
      );
      const lastNum = ayahs[ayahs.length - 1]?.numberInSurah ?? clampedStart;
      setScopeMode('ayah-range');
      scopeModeRef.current = 'ayah-range';
      setRangeStart(pendingReview.onlyDue ? (ayahs[0]?.numberInSurah ?? 1) : clampedStart);
      setRangeEnd(pendingReview.onlyDue ? lastNum : Math.min(lastNum, clampedStart + 6));
      setOnlyDueFilter(pendingReview.onlyDue);
      setStudyTab('recite');
      onFocusAyah?.(clampedStart);
    } else {
      setOnlyDueFilter(false);
    }
    setCurrentIdx(0);
    setRevealedWordIndices(new Set());
    setPageRevealedMap({});
    setQuizIndex(0);
    setSelectedQuizAnswer(null);
    setQuizScore({ correct: 0, total: 0 });
    setQuizFinished(false);
    setMissedQuizIds([]);
    setReviewMissedOnlyIds(null);
    setMicError(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [surahNumber, surahPageSpans, initialBounds.start, initialBounds.end, clearPendingAdvanceTimers, cleanupRecordingResources]);

  // Load shared-page Surah breakdown whenever browsing in Mus'haf page mode
  useEffect(() => {
    if (scopeMode !== 'mushaf-page') {
      setCoSurahsOnPage([]);
      return;
    }

    let cancelled = false;
    const fallbackSurahs = findSurahsStartingOnMushafPage(selectedPageNumber).map((s) => ({
      surahNumber: s.number,
      surahName: s.name,
      startAyah: 1,
      endAyah: s.numberOfAyahs,
    }));
    setCoSurahsOnPage(fallbackSurahs);

    getMushafPageData(selectedPageNumber)
      .then((pageData) => {
        if (cancelled || !pageData?.ayahs?.length) return;
        const grouped: Array<{
          surahNumber: number;
          surahName: string;
          startAyah: number;
          endAyah: number;
        }> = [];
        for (const a of pageData.ayahs) {
          const last = grouped[grouped.length - 1];
          if (!last || last.surahNumber !== a.surahNumber) {
            grouped.push({
              surahNumber: a.surahNumber,
              surahName: a.surahName,
              startAyah: a.numberInSurah,
              endAyah: a.numberInSurah,
            });
          } else {
            last.endAyah = a.numberInSurah;
          }
        }
        setCoSurahsOnPage(grouped);
      })
      .catch(() => {
        // Retain deterministic metadata fallback offline
      });

    return () => {
      cancelled = true;
    };
  }, [scopeMode, selectedPageNumber]);

  // Cleanup everything on unmount
  useEffect(() => {
    return () => {
      clearPendingAdvanceTimers();
      cleanupRecordingResources(true);
    };
  }, [clearPendingAdvanceTimers, cleanupRecordingResources]);

  // Close on Escape
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        clearPendingAdvanceTimers();
        cleanupRecordingResources(true);
        onPauseAudio?.();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose, onPauseAudio, clearPendingAdvanceTimers, cleanupRecordingResources]);

  // Build prompts for both Quiz modes
  const baseLinkingPrompts = useMemo(
    () => buildLinkingQuizPrompts(rangeAyahs, ayahs, surahNumber),
    [rangeAyahs, ayahs, surahNumber]
  );

  const baseFillBlankPrompts = useMemo(
    () => buildFillBlankQuizPrompts(rangeAyahs, ayahs, surahNumber),
    [rangeAyahs, ayahs, surahNumber]
  );

  const activeQuizPrompts = useMemo(() => {
    const source = quizMode === 'next-ayah' ? baseLinkingPrompts : baseFillBlankPrompts;
    if (reviewMissedOnlyIds && reviewMissedOnlyIds.size > 0) {
      const filtered = source.filter((item) => reviewMissedOnlyIds.has(item.id));
      return filtered.length > 0 ? filtered : source;
    }
    return source;
  }, [quizMode, baseLinkingPrompts, baseFillBlankPrompts, reviewMissedOnlyIds]);

  const activeQuizItem = activeQuizPrompts[quizIndex] ?? null;

  const selectAyahIndex = useCallback(
    (nextIdx: number, shouldPlay = false) => {
      if (nextIdx < 0 || nextIdx >= activeAyahList.length) return;
      clearPendingAdvanceTimers();
      cleanupRecordingResources(true);
      if (!shouldPlay && isPlayingAudio) {
        onPauseAudio?.();
      }
      setCurrentIdx(nextIdx);
      setRevealedWordIndices(new Set());
      setMicError(null);
      const nextAyah = activeAyahList[nextIdx];
      if (nextAyah) {
        onFocusAyah?.(nextAyah.numberInSurah);
        if (shouldPlay) {
          onPlayAyah(nextAyah.numberInSurah);
        }
      }
    },
    [
      activeAyahList,
      clearPendingAdvanceTimers,
      cleanupRecordingResources,
      isPlayingAudio,
      onPauseAudio,
      setMicError,
      onFocusAyah,
      onPlayAyah,
    ]
  );

  // Sync range auto-advance whenever AudioPlayerBar finishes natural repeats
  useEffect(() => {
    if (!playbackCycleEvent) return;
    if (playbackCycleEvent.nonce === lastHandledCycleNonceRef.current) return;
    lastHandledCycleNonceRef.current = playbackCycleEvent.nonce;

    if (studyTab !== 'recite' || rangePlaybackMode === 'single' || !currentAyah) return;
    if (playbackCycleEvent.ayahNumber !== currentAyah.numberInSurah) return;

    const currentPosition = activeAyahList.findIndex(
      (a) => a.numberInSurah === currentAyah.numberInSurah
    );
    if (currentPosition === -1) return;

    let nextIdx: number | null = null;
    if (currentPosition + 1 < activeAyahList.length) {
      nextIdx = currentPosition + 1;
    } else if (rangePlaybackMode === 'range-loop' && activeAyahList.length > 0) {
      nextIdx = 0;
    }

    if (nextIdx === null) return;

    const targetIdx = nextIdx;
    if (pauseForRepeatSec === 0) {
      selectAyahIndex(targetIdx, true);
      return;
    }

    let remaining = pauseForRepeatSec;
    setWaitingCountdown(remaining);
    pendingCountdownIntervalRef.current = window.setInterval(() => {
      remaining -= 1;
      if (remaining <= 0) {
        if (pendingCountdownIntervalRef.current !== null) {
          window.clearInterval(pendingCountdownIntervalRef.current);
          pendingCountdownIntervalRef.current = null;
        }
        setWaitingCountdown(null);
      } else {
        setWaitingCountdown(remaining);
      }
    }, 1000);

    pendingAdvanceTimerRef.current = window.setTimeout(() => {
      pendingAdvanceTimerRef.current = null;
      setWaitingCountdown(null);
      selectAyahIndex(targetIdx, true);
    }, pauseForRepeatSec * 1000);
  }, [
    playbackCycleEvent,
    studyTab,
    rangePlaybackMode,
    currentAyah,
    activeAyahList,
    pauseForRepeatSec,
    selectAyahIndex,
  ]);

  const revealNextWordHint = useCallback(() => {
    if (isFullPage) {
      if (activeAyahList.length === 0) return;
      for (let offset = 0; offset < activeAyahList.length; offset++) {
        const idx = (safeIdx + offset) % activeAyahList.length;
        const candidateAyah = activeAyahList[idx];
        const candidateText = sanitizeAyahText(
          candidateAyah.text,
          surahNumber,
          candidateAyah.numberInSurah
        );
        const candidateWords = candidateText.trim() ? candidateText.trim().split(/\s+/) : [];
        const revealedForAyah = pageRevealedMap[candidateAyah.numberInSurah] ?? new Set<number>();
        const nextWordIdx = getNextHiddenWordIndex(
          candidateWords.length,
          hidePattern,
          revealedForAyah
        );
        if (nextWordIdx !== null) {
          setPageRevealedMap((prev) => {
            const currentSet = new Set(prev[candidateAyah.numberInSurah] ?? []);
            currentSet.add(nextWordIdx);
            return { ...prev, [candidateAyah.numberInSurah]: currentSet };
          });
          if (idx !== safeIdx) {
            setCurrentIdx(idx);
            onFocusAyah?.(candidateAyah.numberInSurah);
          }
          return;
        }
      }
      return;
    }

    const nextWordIdx = getNextHiddenWordIndex(words.length, hidePattern, revealedWordIndices);
    if (nextWordIdx === null) return;
    setRevealedWordIndices((prev) => {
      const updated = new Set(prev);
      updated.add(nextWordIdx);
      return updated;
    });
  }, [
    isFullPage,
    activeAyahList,
    safeIdx,
    surahNumber,
    pageRevealedMap,
    words.length,
    hidePattern,
    revealedWordIndices,
    onFocusAyah,
  ]);

  const revealVoiceExpectedHint = useCallback(() => {
    if (!currentAyah) return;
    const targetIdx = voiceEval?.nextExpectedRawIndex;
    if (targetIdx !== null && targetIdx !== undefined) {
      if (isFullPage) {
        const revealedForAyah = pageRevealedMap[currentAyah.numberInSurah] ?? new Set<number>();
        if (isMemorizationWordHidden(targetIdx, hidePattern, revealedForAyah)) {
          setPageRevealedMap((prev) => {
            const nextSet = new Set(prev[currentAyah.numberInSurah] ?? []);
            nextSet.add(targetIdx);
            return { ...prev, [currentAyah.numberInSurah]: nextSet };
          });
          return;
        }
      } else if (isMemorizationWordHidden(targetIdx, hidePattern, revealedWordIndices)) {
        setRevealedWordIndices((prev) => {
          const nextSet = new Set(prev);
          nextSet.add(targetIdx);
          return nextSet;
        });
        return;
      }
    }
    revealNextWordHint();
  }, [
    currentAyah,
    voiceEval?.nextExpectedRawIndex,
    isFullPage,
    pageRevealedMap,
    hidePattern,
    revealedWordIndices,
    revealNextWordHint,
  ]);

  // Scoped keyboard navigation for desktop efficiency
  useEffect(() => {
    if (studyTab !== 'recite' || !currentAyah) return;
    const handleNavKeys = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA' || tag === 'BUTTON') {
        return;
      }
      const nextKey = isEnglish ? 'ArrowRight' : 'ArrowLeft';
      const prevKey = isEnglish ? 'ArrowLeft' : 'ArrowRight';
      if (e.key === nextKey) {
        if (safeIdx < activeAyahList.length - 1) {
          e.preventDefault();
          selectAyahIndex(safeIdx + 1);
        }
      } else if (e.key === prevKey) {
        if (safeIdx > 0) {
          e.preventDefault();
          selectAyahIndex(safeIdx - 1);
        }
      } else if (e.key === ' ') {
        e.preventDefault();
        revealNextWordHint();
      }
    };
    window.addEventListener('keydown', handleNavKeys);
    return () => window.removeEventListener('keydown', handleNavKeys);
  }, [studyTab, currentAyah, safeIdx, activeAyahList.length, selectAyahIndex, revealNextWordHint, isEnglish]);

  const currentRecord = currentAyah
    ? srsMap[`${surahNumber}:${currentAyah.numberInSurah}`]
    : undefined;

  const isCurrentAyahPlaying = Boolean(
    currentAyah && isPlayingAudio && activeAudioAyahNumber === currentAyah.numberInSurah
  );

  const nextHiddenIndex = getNextHiddenWordIndex(words.length, hidePattern, revealedWordIndices);

  const activePageSpan = useMemo(
    () =>
      surahPageSpans.find((sp) => sp.pageNumber === selectedPageNumber) ??
      surahPageSpans[0] ??
      null,
    [surahPageSpans, selectedPageNumber]
  );

  const activePageStats = useMemo(
    () =>
      activePageSpan
        ? computePageMasteryStats(activePageSpan, ayahs, srsMap, surahNumber, todayStr)
        : null,
    [activePageSpan, ayahs, srsMap, surahNumber, todayStr]
  );

  const globalDueCount = useMemo(
    () => buildGlobalSrsSchedule(srsMap).dueNowTotal,
    [srsMap]
  );

  const trackedDueSpan = useMemo(
    () => computeDueSpanForSurah(ayahs.length, srsMap, surahNumber, todayStr, 15),
    [ayahs.length, srsMap, surahNumber, todayStr]
  );

  if (ayahs.length === 0) return null;

  const handleRangeChange = (nextStart: number, nextEnd: number) => {
    clearPendingAdvanceTimers();
    cleanupRecordingResources(true);
    if (isPlayingAudio) onPauseAudio?.();
    const clampedStart = Math.max(1, Math.min(ayahs.length, nextStart));
    const clampedEnd = Math.max(clampedStart, Math.min(ayahs.length, nextEnd));
    setRangeStart(clampedStart);
    setRangeEnd(clampedEnd);

    const nextRange = filterAyahsInRange(ayahs, clampedStart, clampedEnd);
    const preservedIdx = currentAyah
      ? nextRange.findIndex((a) => a.numberInSurah === currentAyah.numberInSurah)
      : -1;
    const nextIdx = preservedIdx >= 0 ? preservedIdx : 0;
    setCurrentIdx(nextIdx);
    setRevealedWordIndices(new Set());
    setPageRevealedMap({});
    setQuizIndex(0);
    setSelectedQuizAnswer(null);
    setQuizScore({ correct: 0, total: 0 });
    setQuizFinished(false);
    setMissedQuizIds([]);
    setReviewMissedOnlyIds(null);
    const nextFocusAyah = nextRange[nextIdx]?.numberInSurah ?? clampedStart;
    onFocusAyah?.(nextFocusAyah);
  };

  const applyPresetRange = (size: number | 'all') => {
    if (size === 'all') {
      handleRangeChange(1, ayahs.length);
      return;
    }
    const anchor = currentAyah?.numberInSurah ?? rangeStart;
    const start = Math.min(anchor, Math.max(1, ayahs.length - size + 1));
    const end = Math.min(ayahs.length, start + size - 1);
    handleRangeChange(start, end);
  };

  const handleSelectMushafPage = async (rawPage: number, overrideSurahNum?: number) => {
    const safePage = Math.max(1, Math.min(604, Math.round(rawPage)));
    if (overrideSurahNum && overrideSurahNum !== surahNumber && onChangeSurah) {
      clearPendingAdvanceTimers();
      cleanupRecordingResources(true);
      if (isPlayingAudio) onPauseAudio?.();
      setPendingMushafPageTarget({
        surahNumber: overrideSurahNum,
        pageNumber: safePage,
        reciteViewMode,
      });
      onChangeSurah(overrideSurahNum);
      return;
    }

    const localSpan = surahPageSpans.find((sp) => sp.pageNumber === safePage);
    if (localSpan && (!overrideSurahNum || overrideSurahNum === surahNumber)) {
      setSelectedPageNumber(localSpan.pageNumber);
      setPageJumpInput(String(localSpan.pageNumber));
      handleRangeChange(localSpan.startAyah, localSpan.endAyah);
      setCurrentIdx(0);
      onFocusAyah?.(localSpan.startAyah);
      return;
    }

    if (!onChangeSurah) return;

    setIsJumpingPage(true);
    clearPendingAdvanceTimers();
    cleanupRecordingResources(true);
    if (isPlayingAudio) onPauseAudio?.();
    try {
      let targetSurah = findSurahForMushafPageFallback(safePage).number;
      try {
        const pageData = await getMushafPageData(safePage);
        if (pageData?.ayahs?.length) {
          targetSurah = pageData.ayahs[0].surahNumber;
        }
      } catch {
        // Fallback metadata surah already set
      }
      if (targetSurah === surahNumber) {
        const fallbackLocal = surahPageSpans.find((sp) => sp.pageNumber === safePage);
        if (fallbackLocal) {
          setSelectedPageNumber(fallbackLocal.pageNumber);
          setPageJumpInput(String(fallbackLocal.pageNumber));
          handleRangeChange(fallbackLocal.startAyah, fallbackLocal.endAyah);
          setCurrentIdx(0);
          onFocusAyah?.(fallbackLocal.startAyah);
        }
      } else {
        setPendingMushafPageTarget({
          surahNumber: targetSurah,
          pageNumber: safePage,
          reciteViewMode,
        });
        onChangeSurah(targetSurah);
      }
    } finally {
      setIsJumpingPage(false);
    }
  };

  const handleSwitchScopeMode = (nextScope: HifzScopeMode) => {
    if (nextScope === scopeMode) return;
    clearPendingAdvanceTimers();
    cleanupRecordingResources(true);
    if (isPlayingAudio) onPauseAudio?.();
    setScopeMode(nextScope);
    if (nextScope === 'mushaf-page') {
      setReciteViewMode('full-page');
      const anchorPage = currentAyah?.page ?? surahPageSpans[0]?.pageNumber ?? 1;
      const targetSpan =
        surahPageSpans.find((sp) => sp.pageNumber === anchorPage) ?? surahPageSpans[0];
      if (targetSpan) {
        setSelectedPageNumber(targetSpan.pageNumber);
        setPageJumpInput(String(targetSpan.pageNumber));
        handleRangeChange(targetSpan.startAyah, targetSpan.endAyah);
        setCurrentIdx(0);
        onFocusAyah?.(targetSpan.startAyah);
      }
    } else {
      setReciteViewMode('single-ayah');
    }
  };

  const toggleRevealWord = (index: number) => {
    setRevealedWordIndices((prev) => {
      const updated = new Set(prev);
      if (updated.has(index)) updated.delete(index);
      else updated.add(index);
      return updated;
    });
  };

  const toggleRevealPageWord = (ayahNum: number, wordIdx: number) => {
    setPageRevealedMap((prev) => {
      const nextSet = new Set(prev[ayahNum] ?? []);
      if (nextSet.has(wordIdx)) nextSet.delete(wordIdx);
      else nextSet.add(wordIdx);
      return { ...prev, [ayahNum]: nextSet };
    });
  };

  const revealAll = () => {
    if (isFullPage) {
      const nextMap: Record<number, Set<number>> = {};
      for (const a of activeAyahList) {
        const text = sanitizeAyahText(a.text, surahNumber, a.numberInSurah);
        const w = text.trim() ? text.trim().split(/\s+/) : [];
        nextMap[a.numberInSurah] = new Set(w.map((_, i) => i));
      }
      setPageRevealedMap(nextMap);
      return;
    }
    setRevealedWordIndices(new Set(words.map((_, i) => i)));
  };

  const hideAll = () => {
    setVoiceInterimMap({});
    if (isFullPage) {
      setPageRevealedMap({});
      return;
    }
    setRevealedWordIndices(new Set());
  };

  const setAyahMastery = (status: SrsRating) => {
    if (!currentAyah) return;
    const key = `${surahNumber}:${currentAyah.numberInSurah}`;
    setSrsMap((prev) => {
      const nextRecord = computeNextSrsState(prev[key], status);
      const updated = { ...prev, [key]: nextRecord };
      safeLocalStorage.setJSON(SRS_STORAGE_KEY, updated);
      notifyPersonalDataChanged('srs');
      notifySrsUpdated();
      return updated;
    });
    if (safeIdx < activeAyahList.length - 1) {
      selectAyahIndex(safeIdx + 1);
    }
  };

  const setPageMastery = (status: SrsRating) => {
    if (rangeAyahs.length === 0) return;
    setSrsMap((prev) => {
      const updated = { ...prev };
      for (const a of rangeAyahs) {
        const key = `${surahNumber}:${a.numberInSurah}`;
        updated[key] = computeNextSrsState(prev[key], status);
      }
      safeLocalStorage.setJSON(SRS_STORAGE_KEY, updated);
      notifyPersonalDataChanged('srs');
      notifySrsUpdated();
      return updated;
    });
    if (status === 'mastered') {
      recordAyahReadActivity(rangeAyahs.length, 0);
      if (activePageSpan?.pageNumber) {
        recordMushafPageReadInWird(activePageSpan.pageNumber);
      }
    }
  };

  const handleScheduleRateAyah = (targetSurah: number, ayahNum: number, rating: SrsRating) => {
    const key = `${targetSurah}:${ayahNum}`;
    setSrsMap((prev) => {
      const updated = { ...prev, [key]: computeNextLadderSrsState(prev[key], rating) };
      safeLocalStorage.setJSON(SRS_STORAGE_KEY, updated);
      notifyPersonalDataChanged('srs');
      notifySrsUpdated();
      return updated;
    });
  };

  const handleScheduleSnoozeAyah = (targetSurah: number, ayahNum: number, days: number) => {
    const key = `${targetSurah}:${ayahNum}`;
    setSrsMap((prev) => {
      const existing = prev[key];
      if (!existing) return prev;
      const updated = { ...prev, [key]: snoozeSrsRecord(existing, days) };
      safeLocalStorage.setJSON(SRS_STORAGE_KEY, updated);
      notifyPersonalDataChanged('srs');
      notifySrsUpdated();
      return updated;
    });
  };

  const handleScheduleRemoveAyah = (targetSurah: number, ayahNum: number) => {
    const key = `${targetSurah}:${ayahNum}`;
    setSrsMap((prev) => {
      if (!(key in prev)) return prev;
      const updated = { ...prev };
      delete updated[key];
      safeLocalStorage.setJSON(SRS_STORAGE_KEY, updated);
      notifyPersonalDataChanged('srs');
      notifySrsUpdated();
      return updated;
    });
  };

  const handleStartSurahReview = (targetSurah: number, startAyah: number, onlyDue: boolean) => {
    if (targetSurah === surahNumber) {
      const firstNum = ayahs[0]?.numberInSurah ?? 1;
      const lastNum = ayahs[ayahs.length - 1]?.numberInSurah ?? startAyah;
      const clampedStart = Math.max(firstNum, Math.min(lastNum, startAyah));
      setScopeMode('ayah-range');
      scopeModeRef.current = 'ayah-range';
      setRangeStart(onlyDue ? firstNum : clampedStart);
      setRangeEnd(onlyDue ? lastNum : Math.min(lastNum, clampedStart + 6));
      setOnlyDueFilter(onlyDue);
      setCurrentIdx(0);
      setStudyTab('recite');
      onFocusAyah?.(clampedStart);
      return;
    }
    pendingReviewTargetRef.current = { surahNumber: targetSurah, startAyah, onlyDue };
    onChangeSurah?.(targetSurah);
  };

  const handleSwitchTab = (nextTab: StudyTab) => {
    clearPendingAdvanceTimers();
    cleanupRecordingResources(true);
    if (isPlayingAudio) onPauseAudio?.();
    setStudyTab(nextTab);
    if (nextTab === 'linking-quiz') {
      setQuizIndex(0);
      setSelectedQuizAnswer(null);
      setQuizScore({ correct: 0, total: 0 });
      setQuizFinished(false);
      setMissedQuizIds([]);
      setReviewMissedOnlyIds(null);
    }
  };

  const handleSwitchQuizMode = (nextMode: QuizMode) => {
    setQuizMode(nextMode);
    setQuizIndex(0);
    setSelectedQuizAnswer(null);
    setQuizScore({ correct: 0, total: 0 });
    setQuizFinished(false);
    setMissedQuizIds([]);
    setReviewMissedOnlyIds(null);
  };

  const handlePickQuizOption = (
    chosenValue: string | number,
    promptId: string,
    correctVal: string | number,
    targetAyahNum: number
  ) => {
    if (selectedQuizAnswer !== null) return;
    setSelectedQuizAnswer(chosenValue);
    const isCorrect = chosenValue === correctVal;
    setQuizScore((prev) => ({
      correct: prev.correct + (isCorrect ? 1 : 0),
      total: prev.total + 1,
    }));

    if (!isCorrect) {
      setMissedQuizIds((prev) => (prev.includes(promptId) ? prev : [...prev, promptId]));
      const key = `${surahNumber}:${targetAyahNum}`;
      setSrsMap((prev) => {
        const updated = { ...prev, [key]: computeNextSrsState(prev[key], 'needs-review') };
        safeLocalStorage.setJSON(SRS_STORAGE_KEY, updated);
        notifyPersonalDataChanged('srs');
        notifySrsUpdated();
        return updated;
      });
    }
  };

  const handleAdvanceQuiz = () => {
    setSelectedQuizAnswer(null);
    if (quizIndex + 1 < activeQuizPrompts.length) {
      setQuizIndex((prev) => prev + 1);
    } else {
      setQuizFinished(true);
    }
  };

  const handleRestartQuiz = (missedOnly = false) => {
    if (missedOnly && missedQuizIds.length > 0) {
      setReviewMissedOnlyIds(new Set(missedQuizIds));
    } else {
      setReviewMissedOnlyIds(null);
    }
    setQuizIndex(0);
    setSelectedQuizAnswer(null);
    setQuizScore({ correct: 0, total: 0 });
    setQuizFinished(false);
    setMissedQuizIds([]);
  };

  const handleCopySessionSummary = async () => {
    const title = isEnglish ? `Surah ${displaySurahName}` : `سورة ${surahName}`;
    const text = formatHifzSessionSummaryText({
      surahTitle: title,
      rangeStart,
      rangeEnd,
      masteredCount: rangeSummary.mastered,
      totalInRange: rangeSummary.total,
      dueInRange: rangeSummary.dueCount,
      quizCorrect: quizScore.total > 0 ? quizScore.correct : undefined,
      quizTotal: quizScore.total > 0 ? quizScore.total : undefined,
      isEnglish,
    });
    const ok = await copyTextToClipboard(text);
    if (ok) {
      setCopiedSessionSummary(true);
      setTimeout(() => setCopiedSessionSummary(false), 2200);
    }
  };

  const masteredPct =
    rangeSummary.total > 0 ? Math.round((rangeSummary.mastered / rangeSummary.total) * 100) : 0;

  const canQuiz = baseLinkingPrompts.length > 0 || baseFillBlankPrompts.length > 0;

  return (
    <section
      aria-label={t('حلقة الحفظ والتسميع المتقن', 'Memorization & Mastery Studio')}
      className="max-w-4xl mx-auto animate-in fade-in duration-200 pb-6"
    >
      <div className="w-full bg-[#FBF7EE] dark:bg-[#10161f] border border-[#D9B45A]/35 dark:border-[#D9B45A]/25 rounded-2xl shadow-2xl flex flex-col overflow-hidden">
        {/* Top Header */}
        <div className="p-4 sm:p-5 border-b border-[#D9B45A]/25 dark:border-slate-800/90 bg-[#F3E9D2]/80 dark:bg-[#0d121a] flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-[#1F3A6E] dark:bg-[#1F3A6E]/55 border border-[#D9B45A]/45 flex items-center justify-center text-[#D9B45A] shrink-0">
              <Award className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-bold text-base sm:text-lg text-[#1B1A17] dark:text-[#F6EFDD] font-kufi">
                  {t('حلقة الحفظ', 'Memorization Studio')}
                </h2>
                {onChangeSurah ? (
                  <select
                    aria-label={t('اختيار السورة للحفظ', 'Select Surah to memorize')}
                    value={surahNumber}
                    onChange={(e) => {
                      clearPendingAdvanceTimers();
                      cleanupRecordingResources(true);
                      if (isPlayingAudio) onPauseAudio?.();
                      onChangeSurah(Number(e.target.value));
                    }}
                    className="min-h-[40px] bg-white dark:bg-slate-900 border border-[#D9B45A]/45 dark:border-[#D9B45A]/35 rounded-lg px-2.5 py-1 text-xs font-bold text-[#8A6418] dark:text-[#D9B45A] outline-none cursor-pointer hover:border-[#D9B45A] focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
                  >
                    {SURAHS_LIST.map((s) => (
                      <option key={s.number} value={s.number} className="bg-white text-[#1B1A17] dark:bg-slate-900 dark:text-[#F6EFDD]">
                        {formatLocalizedDigits(s.number, lang)}. {t(`سورة ${s.name}`, `Surah ${getSurahDisplayName(s, 'en')}`)} ({formatLocalizedDigits(s.numberOfAyahs, lang)})
                      </option>
                    ))}
                  </select>
                ) : (
                  <span className="text-xs font-bold text-[#8A6418] dark:text-[#D9B45A]">
                    · {t(`سورة ${surahName}`, `Surah ${displaySurahName}`)}
                  </span>
                )}
              </div>
              <p className="text-xs text-[#6B6251] dark:text-slate-400 tabular-nums mt-0.5">
                {t('إتقان السورة:', 'Surah Mastery:')}{' '}
                {formatLocalizedDigits(surahSummary.mastered, lang)}{' '}
                {t('من', 'of')} {formatLocalizedDigits(surahSummary.total, lang)}{' '}
                {t('آية', 'Ayahs')} · {t('مستحق اليوم:', 'Due today:')}{' '}
                <strong className="text-[#8A6418] dark:text-amber-300">
                  {formatLocalizedDigits(surahSummary.dueCount, lang)}
                </strong>
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Study Mode Switch */}
            <div
              role="tablist"
              aria-label={t('أنماط حلقة الحفظ', 'Memorization study modes')}
              className="flex bg-white dark:bg-slate-950 p-1 rounded-xl border border-[#D9B45A]/30 dark:border-slate-800 text-xs"
            >
              {(
                [
                  {
                    id: 'recite' as const,
                    label: t('التسميع المتدرج', 'Progressive Recite'),
                    disabled: false,
                    icon: null,
                  },
                  {
                    id: 'linking-quiz' as const,
                    label: t('اختبار التثبيت', 'Retention Quiz'),
                    disabled: !canQuiz,
                    icon: <BrainCircuit className="w-3.5 h-3.5 text-[#D9B45A]" />,
                  },
                  {
                    id: 'review-schedule' as const,
                    label:
                      globalDueCount > 0
                        ? t(
                            `جدول المراجعة (${formatLocalizedDigits(globalDueCount, lang)})`,
                            `Review Plan (${globalDueCount})`
                          )
                        : t('جدول المراجعة', 'Review Plan'),
                    disabled: false,
                    icon: <CalendarClock className="w-3.5 h-3.5 text-[#D9B45A]" />,
                  },
                ]
              ).map((tab, _idx, arr) => {
                const isSelected = studyTab === tab.id;
                const enabledTabs = arr.filter((item) => !item.disabled).map((item) => item.id);
                return (
                  <button
                    key={tab.id}
                    id={`hifz-study-tab-${tab.id}`}
                    ref={(el) => {
                      studyTabRefs.current[tab.id] = el;
                    }}
                    type="button"
                    role="tab"
                    aria-selected={isSelected}
                    aria-controls={`hifz-study-panel-${tab.id}`}
                    tabIndex={isSelected ? 0 : -1}
                    disabled={tab.disabled}
                    onClick={() => handleSwitchTab(tab.id)}
                    onKeyDown={(e) => {
                      const curPos = enabledTabs.indexOf(tab.id);
                      if (curPos === -1) return;
                      if (
                        handleTabListKeyNavigation(
                          curPos,
                          e.key,
                          enabledTabs,
                          !isEnglish,
                          handleSwitchTab,
                          studyTabRefs.current
                        )
                      ) {
                        e.preventDefault();
                      }
                    }}
                    className={`min-h-[40px] py-1.5 px-3 rounded-lg font-bold flex items-center gap-1.5 transition-colors disabled:opacity-40 cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A] ${
                      isSelected
                        ? 'bg-[#1F3A6E] text-[#F6EFDD] border border-[#648CD4]/45'
                        : 'text-[#6B6251] dark:text-slate-300 hover:text-[#1B1A17] dark:hover:text-white'
                    }`}
                  >
                    {tab.icon}
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => {
                clearPendingAdvanceTimers();
                cleanupRecordingResources(true);
                onPauseAudio?.();
                onClose();
              }}
              className="min-h-[40px] px-3.5 py-1.5 rounded-xl bg-white dark:bg-slate-900 hover:bg-[#F3E9D2] dark:hover:bg-slate-800 border border-[#D9B45A]/30 dark:border-slate-700 text-[#4B4539] dark:text-slate-200 text-xs font-semibold transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
            >
              {t('خروج', 'Exit')}
            </button>
          </div>
        </div>

        {studyTab !== 'review-schedule' && (
          <>
            {/* Guided 3-Step Progressive Flow */}
            <div
              aria-label={t('خطوات التسميع المتدرج', 'Progressive memorization steps')}
              className="px-4 sm:px-5 py-2 border-b border-[#D9B45A]/20 dark:border-slate-800/75 bg-white/60 dark:bg-slate-950/60 flex flex-wrap items-center justify-between gap-2 text-[11px]"
            >
              <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                <button
                  type="button"
                  onClick={() => handleSwitchTab('recite')}
                  className={`min-h-[40px] inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg font-bold transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A] ${
                    studyTab === 'recite'
                      ? 'bg-[#1F3A6E]/10 dark:bg-[#1F3A6E]/55 text-[#1F3A6E] dark:text-[#F6EFDD] border border-[#1F3A6E]/25 dark:border-[#648CD4]/45'
                      : 'text-[#6B6251] dark:text-slate-400'
                  }`}
                >
                  <span className="w-4 h-4 rounded-full bg-[#D9B45A] text-[#1B1A17] inline-flex items-center justify-center text-[10px] font-extrabold">
                    {formatLocalizedDigits(1, lang)}
                  </span>
                  <span>{t('حدّد المقطع والوجه', 'Set Range / Page')}</span>
                </button>
                <span className="text-[#8A6418]/50 dark:text-slate-600" aria-hidden="true">
                  {isEnglish ? '→' : '←'}
                </span>
                <span
                  className={`min-h-[40px] inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg font-bold ${
                    isVoiceChecking || isRecording || isCurrentAyahPlaying
                      ? 'bg-[#D9B45A]/25 text-[#8A6418] dark:text-[#D9B45A] border border-[#D9B45A]/50'
                      : 'text-[#6B6251] dark:text-slate-300'
                  }`}
                >
                  <span className="w-4 h-4 rounded-full bg-[#1F3A6E] text-[#F6EFDD] inline-flex items-center justify-center text-[10px] font-extrabold">
                    {formatLocalizedDigits(2, lang)}
                  </span>
                  <span>{t('استمع وردد بصوتك', 'Listen & Recite')}</span>
                </span>
                <span className="text-[#8A6418]/50 dark:text-slate-600" aria-hidden="true">
                  {isEnglish ? '→' : '←'}
                </span>
                <button
                  type="button"
                  disabled={!canQuiz}
                  onClick={() => canQuiz && handleSwitchTab('linking-quiz')}
                  className={`min-h-[40px] inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg font-bold transition-colors cursor-pointer disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A] ${
                    studyTab === 'linking-quiz'
                      ? 'bg-[#1F3A6E] text-[#F6EFDD] border border-[#648CD4]/45'
                      : 'text-[#6B6251] dark:text-slate-300 hover:text-[#1F3A6E] dark:hover:text-[#D9B45A]'
                  }`}
                >
                  <span className="w-4 h-4 rounded-full bg-emerald-600 text-white inline-flex items-center justify-center text-[10px] font-extrabold">
                    {formatLocalizedDigits(3, lang)}
                  </span>
                  <span>{t('اختبر الإتقان (SRS)', 'Test Mastery (SRS)')}</span>
                </button>
              </div>
              <span className="text-[#6B6251] dark:text-slate-400 hidden sm:inline">
                {scopeMode === 'mushaf-page'
                  ? t('نظام المصحف بالوجه', "Mus'haf Page System")
                  : t('نظام حفظ المقاطع', 'Ayah Span System')}
              </span>
            </div>

            <MemorizationSpanPanel
              ayahs={ayahs}
              surahNumber={surahNumber}
              rangeAyahs={rangeAyahs}
              activeAyahList={activeAyahList}
              currentAyah={currentAyah}
              srsMap={srsMap}
              todayStr={todayStr}
              studyTab={studyTab}
              scopeMode={scopeMode}
              scopeTabRefs={scopeTabRefs}
              rangeStart={rangeStart}
              rangeEnd={rangeEnd}
              onlyDueFilter={onlyDueFilter}
              setOnlyDueFilter={setOnlyDueFilter}
              trackedDueSpan={trackedDueSpan}
              surahPageSpans={surahPageSpans}
              selectedPageNumber={selectedPageNumber}
              activePageSpan={activePageSpan}
              activePageStats={activePageStats}
              pageJumpInput={pageJumpInput}
              setPageJumpInput={setPageJumpInput}
              isJumpingPage={isJumpingPage}
              coSurahsOnPage={coSurahsOnPage}
              hasChangeSurah={Boolean(onChangeSurah)}
              masteredPct={masteredPct}
              memorizationAudioCount={audio.memorizationAudioCount}
              isCachingRangeAudio={audio.isCachingRangeAudio}
              isRangeAudioCached={audio.isRangeAudioCached}
              rangeCacheProgress={audio.rangeCacheProgress}
              rangeCacheNotice={audio.rangeCacheNotice}
              onDismissCacheNotice={() => audio.setRangeCacheNotice(null)}
              copiedSessionSummary={copiedSessionSummary}
              onSwitchScopeMode={handleSwitchScopeMode}
              onRangeChange={handleRangeChange}
              onApplyPresetRange={applyPresetRange}
              onSelectMushafPage={handleSelectMushafPage}
              onToggleCacheRangeAudio={audio.handleToggleCacheRangeAudio}
              onCopySessionSummary={handleCopySessionSummary}
              onSelectAyahIndex={selectAyahIndex}
            />
          </>
        )}

        {studyTab === 'review-schedule' ? (
          <div
            role="tabpanel"
            id="hifz-study-panel-review-schedule"
            aria-labelledby="hifz-study-tab-review-schedule"
            className="flex-1 flex flex-col"
          >
            <SpacedRepetitionPanel
              srsMap={srsMap}
              currentSurahNumber={surahNumber}
              currentSurahName={displaySurahName}
              onRateAyah={handleScheduleRateAyah}
              onSnoozeAyah={handleScheduleSnoozeAyah}
              onRemoveAyah={handleScheduleRemoveAyah}
              onStartSurahReview={handleStartSurahReview}
              onBackToRecite={() => handleSwitchTab('recite')}
            />
          </div>
        ) : studyTab === 'recite' ? (
          <MemorizationReciteWorkspace
            surahNumber={surahNumber}
            surahName={surahName}
            displaySurahName={displaySurahName}
            rangeAyahs={rangeAyahs}
            activeAyahList={activeAyahList}
            dueAyahsCount={dueAyahsInRange.length}
            isDueListEmpty={isDueListEmpty}
            safeIdx={safeIdx}
            currentAyah={currentAyah}
            currentRecord={currentRecord}
            words={words}
            srsMap={srsMap}
            scopeMode={scopeMode}
            reciteViewMode={reciteViewMode}
            setReciteViewMode={setReciteViewMode}
            activePageSpan={activePageSpan}
            selectedPageNumber={selectedPageNumber}
            hidePattern={hidePattern}
            setHidePattern={setHidePattern}
            revealedWordIndices={revealedWordIndices}
            setRevealedWordIndices={setRevealedWordIndices}
            pageRevealedMap={pageRevealedMap}
            setPageRevealedMap={setPageRevealedMap}
            nextHiddenIndex={nextHiddenIndex}
            onlyDueFilter={onlyDueFilter}
            setOnlyDueFilter={setOnlyDueFilter}
            showTafsirAnchor={showTafsirAnchor}
            setShowTafsirAnchor={setShowTafsirAnchor}
            setCurrentIdx={setCurrentIdx}
            onFocusAyah={onFocusAyah}
            onRevealNextWordHint={revealNextWordHint}
            onRevealVoiceExpectedHint={revealVoiceExpectedHint}
            onRevealAll={revealAll}
            onHideAll={hideAll}
            onToggleRevealWord={toggleRevealWord}
            onToggleRevealPageWord={toggleRevealPageWord}
            onSelectAyahIndex={selectAyahIndex}
            reciterName={reciterName}
            isPlayingAudio={isPlayingAudio}
            isCurrentAyahPlaying={isCurrentAyahPlaying}
            repeatTarget={repeatTarget}
            setRepeatTarget={setRepeatTarget}
            currentRepeat={currentRepeat}
            rangePlaybackMode={rangePlaybackMode}
            setRangePlaybackMode={setRangePlaybackMode}
            pauseForRepeatSec={pauseForRepeatSec}
            setPauseForRepeatSec={setPauseForRepeatSec}
            waitingCountdown={waitingCountdown}
            clearPendingAdvanceTimers={clearPendingAdvanceTimers}
            onPlayAyah={onPlayAyah}
            onPauseAudio={onPauseAudio}
            isSpeechSupported={audio.isSpeechSupported}
            isVoiceChecking={audio.isVoiceChecking}
            isAnalyzingVoice={audio.isAnalyzingVoice}
            isSpeechDetected={audio.isSpeechDetected}
            voiceMediaStream={audio.voiceMediaStream}
            voiceTranscript={audio.voiceTranscript}
            voiceEval={audio.voiceEval}
            voiceError={audio.voiceError}
            voiceInterimMap={audio.voiceInterimMap}
            setVoiceInterimMap={audio.setVoiceInterimMap}
            stopVoiceCheck={audio.stopVoiceCheck}
            onToggleVoiceCheck={audio.handleToggleVoiceCheck}
            isMicSupported={audio.isMicSupported}
            isRecording={audio.isRecording}
            activeMediaStream={audio.activeMediaStream}
            recordedAudioUrl={audio.recordedAudioUrl}
            isPlayingSelfRec={audio.isPlayingSelfRec}
            setIsPlayingSelfRec={audio.setIsPlayingSelfRec}
            micError={audio.micError}
            selfAudioRef={audio.selfAudioRef}
            onToggleSelfRecording={audio.handleToggleSelfRecording}
            onTogglePlaySelfRecording={audio.handleTogglePlaySelfRecording}
            onSetAyahMastery={setAyahMastery}
            onSetPageMastery={setPageMastery}
          />
        ) : (
          <MemorizationQuizPanel
            surahNumber={surahNumber}
            quizMode={quizMode}
            quizTabRefs={quizTabRefs}
            baseLinkingPrompts={baseLinkingPrompts}
            baseFillBlankPrompts={baseFillBlankPrompts}
            activeQuizPrompts={activeQuizPrompts}
            activeQuizItem={activeQuizItem}
            quizIndex={quizIndex}
            selectedQuizAnswer={selectedQuizAnswer}
            quizScore={quizScore}
            quizFinished={quizFinished}
            missedQuizIds={missedQuizIds}
            copiedSessionSummary={copiedSessionSummary}
            onSwitchQuizMode={handleSwitchQuizMode}
            onPickQuizOption={handlePickQuizOption}
            onAdvanceQuiz={handleAdvanceQuiz}
            onRestartQuiz={handleRestartQuiz}
            onCopySessionSummary={handleCopySessionSummary}
          />
        )}
      </div>
    </section>
  );
};
