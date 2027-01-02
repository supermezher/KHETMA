import React from 'react';
import {
  Award,
  BookOpenText,
  CalendarClock,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
  Layers,
  Lightbulb,
  Mic,
  Pause,
  Play,
  Repeat,
  RotateCcw,
  Sparkles,
  Square,
  Timer,
  Volume2,
} from 'lucide-react';
import { Ayah, sanitizeAyahText } from '../../data/quranService';
import {
  HidePattern,
  HifzScopeMode,
  MemorizationRepeatTarget,
  MushafPageSpan,
  ReciteViewMode,
  SrsRating,
  SrsRecord,
  extractWordFirstLetterHint,
  isMemorizationWordHidden,
} from '../../utils/memorizationHelpers';
import { RecitationEvaluationResult } from '../../utils/recitationMatcher';
import { toArabicIndic } from '../khatma/KhatmaRing';
import { AudioLevelMeter } from '../AudioLevelMeter';
import { formatLocalizedDigits, useLanguage } from '../../utils/i18n';

export type MemorizationRangePlaybackMode = 'single' | 'range' | 'range-loop';

interface MemorizationReciteWorkspaceProps {
  surahNumber: number;
  surahName: string;
  displaySurahName: string;
  rangeAyahs: Ayah[];
  activeAyahList: Ayah[];
  dueAyahsCount: number;
  isDueListEmpty: boolean;
  safeIdx: number;
  currentAyah: Ayah | null;
  currentRecord: SrsRecord | undefined;
  words: string[];
  srsMap: Record<string, SrsRecord>;
  scopeMode: HifzScopeMode;
  reciteViewMode: ReciteViewMode;
  setReciteViewMode: (mode: ReciteViewMode) => void;
  activePageSpan: MushafPageSpan | null;
  selectedPageNumber: number;
  hidePattern: HidePattern;
  setHidePattern: (pattern: HidePattern) => void;
  revealedWordIndices: Set<number>;
  setRevealedWordIndices: React.Dispatch<React.SetStateAction<Set<number>>>;
  pageRevealedMap: Record<number, Set<number>>;
  setPageRevealedMap: React.Dispatch<React.SetStateAction<Record<number, Set<number>>>>;
  nextHiddenIndex: number | null;
  onlyDueFilter: boolean;
  setOnlyDueFilter: React.Dispatch<React.SetStateAction<boolean>>;
  showTafsirAnchor: boolean;
  setShowTafsirAnchor: React.Dispatch<React.SetStateAction<boolean>>;
  setCurrentIdx: (idx: number) => void;
  onFocusAyah?: (ayahNum: number) => void;
  onRevealNextWordHint: () => void;
  onRevealVoiceExpectedHint: () => void;
  onRevealAll: () => void;
  onHideAll: () => void;
  onToggleRevealWord: (idx: number) => void;
  onToggleRevealPageWord: (ayahNum: number, wordIdx: number) => void;
  onSelectAyahIndex: (nextIdx: number) => void;

  // Audio & repeat loop
  reciterName?: string;
  isPlayingAudio: boolean;
  isCurrentAyahPlaying: boolean;
  repeatTarget: MemorizationRepeatTarget;
  setRepeatTarget: (target: MemorizationRepeatTarget) => void;
  currentRepeat: number;
  rangePlaybackMode: MemorizationRangePlaybackMode;
  setRangePlaybackMode: (mode: MemorizationRangePlaybackMode) => void;
  pauseForRepeatSec: 0 | 3;
  setPauseForRepeatSec: React.Dispatch<React.SetStateAction<0 | 3>>;
  waitingCountdown: number | null;
  clearPendingAdvanceTimers: () => void;
  onPlayAyah: (ayahNum: number) => void;
  onPauseAudio?: () => void;

  // Voice check & recording
  isSpeechSupported: boolean;
  isVoiceChecking: boolean;
  isAnalyzingVoice: boolean;
  isSpeechDetected: boolean;
  voiceMediaStream: MediaStream | null;
  voiceTranscript: string;
  voiceEval: RecitationEvaluationResult | null;
  voiceError: string | null;
  voiceInterimMap: Record<number, Set<number>>;
  setVoiceInterimMap: React.Dispatch<React.SetStateAction<Record<number, Set<number>>>>;
  stopVoiceCheck: (clearResults?: boolean) => void;
  onToggleVoiceCheck: () => void;

  isMicSupported: boolean;
  isRecording: boolean;
  activeMediaStream: MediaStream | null;
  recordedAudioUrl: string | null;
  isPlayingSelfRec: boolean;
  setIsPlayingSelfRec: (playing: boolean) => void;
  micError: string | null;
  selfAudioRef: React.RefObject<HTMLAudioElement | null>;
  onToggleSelfRecording: () => void;
  onTogglePlaySelfRecording: () => void;

  // SRS mastery
  onSetAyahMastery: (status: SrsRating) => void;
  onSetPageMastery: (status: SrsRating) => void;
}

export const MemorizationReciteWorkspace: React.FC<MemorizationReciteWorkspaceProps> = ({
  surahNumber,
  surahName,
  displaySurahName,
  rangeAyahs,
  activeAyahList,
  dueAyahsCount,
  isDueListEmpty,
  safeIdx,
  currentAyah,
  currentRecord,
  words,
  srsMap,
  scopeMode,
  reciteViewMode,
  setReciteViewMode,
  activePageSpan,
  selectedPageNumber,
  hidePattern,
  setHidePattern,
  revealedWordIndices,
  setRevealedWordIndices,
  pageRevealedMap,
  setPageRevealedMap,
  nextHiddenIndex,
  onlyDueFilter,
  setOnlyDueFilter,
  showTafsirAnchor,
  setShowTafsirAnchor,
  setCurrentIdx,
  onFocusAyah,
  onRevealNextWordHint,
  onRevealVoiceExpectedHint,
  onRevealAll,
  onHideAll,
  onToggleRevealWord,
  onToggleRevealPageWord,
  onSelectAyahIndex,
  reciterName,
  isPlayingAudio,
  isCurrentAyahPlaying,
  repeatTarget,
  setRepeatTarget,
  currentRepeat,
  rangePlaybackMode,
  setRangePlaybackMode,
  pauseForRepeatSec,
  setPauseForRepeatSec,
  waitingCountdown,
  clearPendingAdvanceTimers,
  onPlayAyah,
  onPauseAudio,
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
  onToggleVoiceCheck,
  isMicSupported,
  isRecording,
  activeMediaStream,
  recordedAudioUrl,
  isPlayingSelfRec,
  setIsPlayingSelfRec,
  micError,
  selfAudioRef,
  onToggleSelfRecording,
  onTogglePlaySelfRecording,
  onSetAyahMastery,
  onSetPageMastery,
}) => {
  const { lang, isEnglish, t } = useLanguage();

  return (
    <div
      role="tabpanel"
      id="hifz-study-panel-recite"
      aria-labelledby="hifz-study-tab-recite"
      className="flex-1 flex flex-col"
    >
      {/* Hiding Patterns & Study Helpers Toolbar */}
      <div className="p-3 sm:px-5 bg-white/80 dark:bg-slate-950/60 border-b border-[#D9B45A]/20 dark:border-slate-800/80 flex flex-wrap items-center justify-between gap-2.5 text-xs">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[#6B6251] dark:text-slate-400 me-1">
            {t('النمط:', 'Pattern:')}
          </span>
          {(
            [
              { id: 'first-word-only', label: t('مطلع الآية', 'First Word') },
              { id: 'first-letter', label: t('الحرف الأول', 'First Letter') },
              { id: 'alternate-words', label: t('كلمة بعد كلمة', 'Every Other') },
              { id: 'all-blank', label: t('حجب كامل', 'Hide All') },
            ] as const
          ).map((p) => (
            <button
              key={p.id}
              type="button"
              aria-pressed={hidePattern === p.id}
              onClick={() => {
                setHidePattern(p.id);
                setRevealedWordIndices(new Set());
                setPageRevealedMap({});
                setVoiceInterimMap({});
              }}
              className={`min-h-[40px] py-1.5 px-3 rounded-lg font-medium transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A] ${
                hidePattern === p.id
                  ? 'bg-[#D9B45A] text-[#10161f] font-bold shadow-sm'
                  : 'bg-[#FBF7EE] dark:bg-slate-900 border border-[#D9B45A]/25 dark:border-slate-800 text-[#4B4539] dark:text-slate-300 hover:text-[#1B1A17] dark:hover:text-white'
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {scopeMode === 'mushaf-page' && (
            <div className="flex bg-[#FBF7EE] dark:bg-slate-900 p-0.5 rounded-lg border border-[#D9B45A]/25 dark:border-slate-800">
              <button
                type="button"
                aria-pressed={reciteViewMode === 'single-ayah'}
                onClick={() => {
                  if (isVoiceChecking) stopVoiceCheck(true);
                  setReciteViewMode('single-ayah');
                }}
                className={`min-h-[40px] px-2.5 py-1 rounded-md text-[11px] font-bold transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A] ${
                  reciteViewMode === 'single-ayah'
                    ? 'bg-[#1F3A6E] text-[#F6EFDD] border border-[#648CD4]/45'
                    : 'text-[#6B6251] dark:text-slate-300 hover:text-[#1B1A17] dark:hover:text-white'
                }`}
              >
                {t('آية بآية', 'Ayah by Ayah')}
              </button>
              <button
                type="button"
                aria-pressed={reciteViewMode === 'full-page'}
                onClick={() => {
                  if (isVoiceChecking) stopVoiceCheck(true);
                  setReciteViewMode('full-page');
                }}
                className={`min-h-[40px] px-2.5 py-1 rounded-md text-[11px] font-bold flex items-center gap-1 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A] ${
                  reciteViewMode === 'full-page'
                    ? 'bg-[#1F3A6E] text-[#F6EFDD] border border-[#648CD4]/45'
                    : 'text-[#6B6251] dark:text-slate-300 hover:text-[#1B1A17] dark:hover:text-white'
                }`}
              >
                <Layers className="w-3 h-3 text-[#D9B45A]" />
                <span>{t('عرض الوجه كاملاً', 'Full Page View')}</span>
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={onRevealNextWordHint}
            disabled={!currentAyah || (reciteViewMode === 'single-ayah' && nextHiddenIndex === null)}
            title={t(
              'اكشف الكلمة المخفية التالية تدريجياً (اختصار: مسافة)',
              'Reveal next hidden word (Shortcut: Space)'
            )}
            className="min-h-[40px] flex items-center gap-1.5 py-1.5 px-3 rounded-lg bg-[#1F3A6E] hover:bg-[#2E5499] border border-[#648CD4]/45 text-[#F6EFDD] disabled:opacity-40 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
          >
            <Lightbulb className="w-3.5 h-3.5 text-[#D9B45A]" />
            <span>{t('تلميح كلمة', 'Word Hint')}</span>
          </button>

          <button
            type="button"
            onClick={onRevealAll}
            disabled={!currentAyah}
            className="min-h-[40px] flex items-center gap-1.5 py-1.5 px-3 rounded-lg bg-[#FBF7EE] dark:bg-slate-900 hover:bg-[#F3E9D2] dark:hover:bg-slate-800 border border-[#D9B45A]/25 dark:border-slate-800 text-[#1B1A17] dark:text-slate-200 disabled:opacity-40 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
          >
            <Eye className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
            <span>{t('كشف الكل', 'Show All')}</span>
          </button>

          <button
            type="button"
            onClick={onHideAll}
            disabled={!currentAyah}
            className="min-h-[40px] flex items-center gap-1.5 py-1.5 px-3 rounded-lg bg-[#FBF7EE] dark:bg-slate-900 hover:bg-[#F3E9D2] dark:hover:bg-slate-800 border border-[#D9B45A]/25 dark:border-slate-800 text-[#1B1A17] dark:text-slate-200 disabled:opacity-40 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
          >
            <EyeOff className="w-3.5 h-3.5 text-[#8A6418] dark:text-amber-400" />
            <span>{t('حجب', 'Hide')}</span>
          </button>

          <button
            type="button"
            aria-pressed={onlyDueFilter}
            onClick={() => {
              clearPendingAdvanceTimers();
              if (isPlayingAudio) onPauseAudio?.();
              setOnlyDueFilter((prev) => !prev);
              setCurrentIdx(0);
              setRevealedWordIndices(new Set());
              setPageRevealedMap({});
            }}
            className={`min-h-[40px] flex items-center gap-1.5 py-1.5 px-3 rounded-lg border transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A] ${
              onlyDueFilter
                ? 'bg-[#D9B45A]/25 border-[#D9B45A] text-[#8A6418] dark:text-amber-300 font-bold'
                : 'bg-[#FBF7EE] dark:bg-slate-900 border-[#D9B45A]/25 dark:border-slate-800 text-[#4B4539] dark:text-slate-300 hover:text-[#1B1A17] dark:hover:text-white'
            }`}
          >
            <CalendarClock className="w-3.5 h-3.5" />
            <span>
              {t('المستحق', 'Due')} ({formatLocalizedDigits(dueAyahsCount, lang)})
            </span>
          </button>

          <button
            type="button"
            aria-pressed={showTafsirAnchor}
            onClick={() => setShowTafsirAnchor((v) => !v)}
            disabled={!currentAyah}
            className={`min-h-[40px] flex items-center gap-1.5 py-1.5 px-3 rounded-lg border transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A] ${
              showTafsirAnchor
                ? 'bg-[#1F3A6E] border-[#648CD4]/50 text-[#F6EFDD] font-bold'
                : 'bg-[#FBF7EE] dark:bg-slate-900 border-[#D9B45A]/25 dark:border-slate-800 text-[#4B4539] dark:text-slate-300 hover:text-[#1B1A17] dark:hover:text-white'
            }`}
          >
            <BookOpenText className="w-3.5 h-3.5" />
            <span>{t('المعنى', 'Meaning')}</span>
          </button>
        </div>
      </div>

      {/* Main Recitation Workspace */}
      <div className="p-5 sm:p-8 flex-1 flex flex-col items-center justify-center min-h-[270px] text-center select-none bg-[#FBF7EE] dark:bg-[radial-gradient(ellipse_at_top,_rgba(31,58,110,0.22),_rgba(13,18,26,0.95))]">
        {isDueListEmpty ? (
          <div className="max-w-md mx-auto py-6 px-4 rounded-2xl bg-white dark:bg-[#0d121a]/90 border border-emerald-400/50 dark:border-emerald-500/35 space-y-3 shadow-sm">
            <div className="w-12 h-12 rounded-2xl bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-300 dark:border-emerald-500/35 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mx-auto">
              <Sparkles className="w-6 h-6" />
            </div>
            <h3 className="text-base font-bold text-[#1B1A17] dark:text-[#F6EFDD]">
              {t(
                'أتممت مراجعة جميع الآيات المستحقة في هذا النطاق اليوم',
                'You have reviewed all due Ayahs in this range today'
              )}
            </h3>
            <p className="text-xs text-[#6B6251] dark:text-slate-300 leading-relaxed">
              {t(
                'ثبّت الله حفظك! يمكنك استعراض جميع آيات المقطع للتسميع الحر أو توسيع نطاق الحفظ من الأعلى.',
                'May Allah keep your memorization firm! You can show all Ayahs for free recitation or expand the range above.'
              )}
            </p>
            <button
              type="button"
              onClick={() => {
                setOnlyDueFilter(false);
                setCurrentIdx(0);
              }}
              className="min-h-[40px] px-4 py-2 rounded-xl bg-[#1F3A6E] hover:bg-[#2E5499] border border-[#648CD4]/50 text-[#F6EFDD] text-xs font-bold cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
            >
              {t(
                `عرض كل آيات المقطع (${toArabicIndic(rangeAyahs.length)})`,
                `Show All Ayahs in Range (${rangeAyahs.length})`
              )}
            </button>
          </div>
        ) : currentAyah ? (
          <>
            {/* Active Ayah Metadata Row */}
            <div className="text-xs mb-4 font-semibold flex flex-wrap items-center justify-center gap-2 tabular-nums">
              <select
                aria-label={t('اختيار رقم الآية', 'Select Ayah number')}
                value={safeIdx}
                onChange={(e) => onSelectAyahIndex(Number(e.target.value))}
                className="min-h-[40px] bg-white dark:bg-[#0d121a] border border-[#D9B45A]/45 dark:border-[#D9B45A]/35 rounded-lg px-2.5 py-1 text-[#8A6418] dark:text-[#D9B45A] font-bold outline-none cursor-pointer hover:border-[#D9B45A] focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
              >
                {activeAyahList.map((a, idx) => (
                  <option
                    key={a.numberInSurah}
                    value={idx}
                    className="bg-white text-[#1B1A17] dark:bg-slate-900 dark:text-[#F6EFDD]"
                  >
                    {t('الآية', 'Ayah')} {formatLocalizedDigits(a.numberInSurah, lang)} (
                    {formatLocalizedDigits(idx + 1, lang)} {t('من', 'of')}{' '}
                    {formatLocalizedDigits(activeAyahList.length, lang)})
                  </option>
                ))}
              </select>

              {currentRecord ? (
                <span className="text-[#4B4539] dark:text-slate-300 bg-white dark:bg-slate-900/90 border border-[#D9B45A]/25 dark:border-slate-800 px-2.5 py-1 rounded-lg font-normal">
                  {t('المراجعة القادمة:', 'Next review:')}{' '}
                  <strong className="text-[#8A6418] dark:text-[#D9B45A]">
                    {currentRecord.nextReviewDate}
                  </strong>
                </span>
              ) : (
                <span className="text-[#6B6251] dark:text-slate-400 bg-white/80 dark:bg-slate-900/70 border border-[#D9B45A]/20 dark:border-slate-800 px-2.5 py-1 rounded-lg font-normal">
                  {t('آية جديدة للتقييم', 'New Ayah to evaluate')}
                </span>
              )}
            </div>

            {/* Interactive Stage: Either Full Mushaf Face Matrix or Centered Single Ayah */}
            {scopeMode === 'mushaf-page' && reciteViewMode === 'full-page' ? (
              <div className="w-full max-w-3xl mx-auto p-4 sm:p-6 rounded-2xl bg-[#F6EFDD] dark:bg-[#0d121a]/95 border border-[#D9B45A]/45 dark:border-[#D9B45A]/30 shadow-inner space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-[#D9B45A]/25 dark:border-slate-800/80 text-xs">
                  <span className="font-bold text-[#8A6418] dark:text-[#D9B45A] font-kufi">
                    {t(
                      `لوح الوجه ${formatLocalizedDigits(activePageSpan?.pageNumber ?? selectedPageNumber, 'ar')} · سورة ${surahName}`,
                      `Page Slate ${activePageSpan?.pageNumber ?? selectedPageNumber} · Surah ${displaySurahName}`
                    )}
                  </span>
                  <span className="text-[11px] text-[#6B6251] dark:text-slate-400">
                    {t(
                      'انقر أي كلمة مخفية لكشفها · أو رقم الآية للتركيز والتسميع',
                      'Tap any hidden word to reveal it · or an Ayah number to focus'
                    )}
                  </span>
                </div>

                <div
                  dir="rtl"
                  lang="ar"
                  className="font-quran text-xl sm:text-2xl text-[#1B1A17] dark:text-[#F6EFDD] leading-[2.45] flex flex-wrap items-baseline gap-x-1.5 gap-y-2.5 text-right"
                >
                  {activeAyahList.map((pageAyah, ayahPos) => {
                    const ayahClean = sanitizeAyahText(
                      pageAyah.text,
                      surahNumber,
                      pageAyah.numberInSurah
                    );
                    const ayahWords = ayahClean.trim() ? ayahClean.trim().split(/\s+/) : [];
                    const baseRevealed =
                      pageRevealedMap[pageAyah.numberInSurah] ?? new Set<number>();
                    const interimRevealed = voiceInterimMap[pageAyah.numberInSurah];
                    const revealedForThisAyah =
                      interimRevealed && interimRevealed.size > 0
                        ? new Set([...baseRevealed, ...interimRevealed])
                        : baseRevealed;
                    const isFocusedAyah = currentAyah?.numberInSurah === pageAyah.numberInSurah;
                    const ayahRec = srsMap[`${surahNumber}:${pageAyah.numberInSurah}`];

                    return (
                      <React.Fragment key={pageAyah.numberInSurah}>
                        {ayahWords.map((word, wIdx) => {
                          const hidden = isMemorizationWordHidden(
                            wIdx,
                            hidePattern,
                            revealedForThisAyah
                          );
                          const firstLetterCue =
                            hidden && hidePattern === 'first-letter'
                              ? extractWordFirstLetterHint(word)
                              : null;

                          return (
                            <button
                              key={`${pageAyah.numberInSurah}-${wIdx}`}
                              type="button"
                              onClick={() => {
                                if (ayahPos !== safeIdx) {
                                  if (isVoiceChecking) {
                                    stopVoiceCheck(true);
                                  }
                                  setCurrentIdx(ayahPos);
                                  onFocusAyah?.(pageAyah.numberInSurah);
                                }
                                onToggleRevealPageWord(pageAyah.numberInSurah, wIdx);
                              }}
                              className={`transition-all duration-150 rounded-md px-1.5 py-0.5 relative group cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A] ${
                                hidden
                                  ? 'bg-white/85 dark:bg-slate-950/90 border border-[#D9B45A]/45 dark:border-[#D9B45A]/30 text-transparent hover:border-[#8A6418] dark:hover:border-[#D9B45A] min-w-[2.6rem]'
                                  : isFocusedAyah
                                    ? 'bg-[#1F3A6E]/15 dark:bg-[#1F3A6E]/35 border border-[#1F3A6E]/35 dark:border-[#648CD4]/35'
                                    : 'hover:bg-[#1F3A6E]/10 dark:hover:bg-[#1F3A6E]/25 border border-transparent'
                              }`}
                              title={
                                hidden
                                  ? t('انقر لكشف الكلمة', 'Click to reveal word')
                                  : t('انقر لإخفاء الكلمة', 'Click to hide word')
                              }
                            >
                              <span className={hidden ? 'opacity-0 select-none' : 'opacity-100'}>
                                {word}
                              </span>
                              {hidden && (
                                <span
                                  className={`absolute inset-0 flex items-center justify-center ${
                                    firstLetterCue
                                      ? 'font-quran text-lg text-[#8A6418] dark:text-[#D9B45A]/85 group-hover:text-[#1F3A6E] dark:group-hover:text-[#D9B45A]'
                                      : 'text-[11px] font-sans text-[#8A6418] dark:text-[#D9B45A]/65 group-hover:text-[#1F3A6E] dark:group-hover:text-[#D9B45A]'
                                  }`}
                                >
                                  {firstLetterCue || '؟'}
                                </span>
                              )}
                            </button>
                          );
                        })}

                        <button
                          type="button"
                          onClick={() => onSelectAyahIndex(ayahPos)}
                          title={t(
                            `تركيز الآية ${pageAyah.numberInSurah}`,
                            `Focus Ayah ${pageAyah.numberInSurah}`
                          )}
                          className={`inline-flex items-center justify-center px-1.5 py-0.5 rounded-lg font-sans text-sm font-bold tabular-nums transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A] ${
                            isFocusedAyah
                              ? 'bg-[#D9B45A] text-[#10161f]'
                              : ayahRec?.status === 'mastered'
                                ? 'text-emerald-700 dark:text-emerald-400 hover:bg-emerald-500/15'
                                : ayahRec?.status === 'needs-review'
                                  ? 'text-rose-700 dark:text-rose-300 hover:bg-rose-500/15'
                                  : 'text-[#8A6418] dark:text-[#D9B45A] hover:bg-[#1F3A6E]/10 dark:hover:bg-slate-800'
                          }`}
                        >
                          ﴿{toArabicIndic(pageAyah.numberInSurah)}﴾
                        </button>
                      </React.Fragment>
                    );
                  })}
                </div>
              </div>
            ) : (
              <div
                dir="rtl"
                lang="ar"
                className="flex flex-wrap items-center justify-center gap-x-2 gap-y-3 font-quran text-2xl sm:text-3xl text-[#1B1A17] dark:text-[#F6EFDD] max-w-2xl leading-relaxed"
              >
                {words.map((word, idx) => {
                  const interimSet = voiceInterimMap[currentAyah.numberInSurah];
                  const effectiveSingleRevealed =
                    interimSet && interimSet.size > 0
                      ? new Set([...revealedWordIndices, ...interimSet])
                      : revealedWordIndices;
                  const hidden = isMemorizationWordHidden(
                    idx,
                    hidePattern,
                    effectiveSingleRevealed
                  );
                  const firstLetterCue =
                    hidden && hidePattern === 'first-letter'
                      ? extractWordFirstLetterHint(word)
                      : null;

                  return (
                    <button
                      key={`${currentAyah.numberInSurah}-${idx}`}
                      type="button"
                      onClick={() => onToggleRevealWord(idx)}
                      className={`transition-all duration-150 rounded-lg px-2.5 py-0.5 relative group cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A] ${
                        hidden
                          ? 'bg-white dark:bg-[#0d121a]/90 border border-[#D9B45A]/50 dark:border-[#D9B45A]/35 text-transparent hover:border-[#8A6418] dark:hover:border-[#D9B45A] shadow-inner min-w-[3.4rem]'
                          : 'hover:bg-[#1F3A6E]/10 dark:hover:bg-[#1F3A6E]/35 border border-transparent'
                      }`}
                      title={
                        hidden
                          ? t('انقر لكشف الكلمة', 'Click to reveal word')
                          : t('انقر لإخفاء الكلمة', 'Click to hide word')
                      }
                    >
                      <span className={hidden ? 'opacity-0 select-none' : 'opacity-100'}>
                        {word}
                      </span>
                      {hidden && (
                        <span
                          className={`absolute inset-0 flex items-center justify-center ${
                            firstLetterCue
                              ? 'font-quran text-xl text-[#8A6418] dark:text-[#D9B45A]/85 group-hover:text-[#1F3A6E] dark:group-hover:text-[#D9B45A]'
                              : 'text-xs font-sans text-[#8A6418] dark:text-[#D9B45A]/65 group-hover:text-[#1F3A6E] dark:group-hover:text-[#D9B45A]'
                          }`}
                        >
                          {firstLetterCue || '؟'}
                        </span>
                      )}
                    </button>
                  );
                })}
                <span className="text-[#8A6418] dark:text-[#D9B45A] font-sans text-lg font-bold tabular-nums">
                  ﴿{toArabicIndic(currentAyah.numberInSurah)}﴾
                </span>
              </div>
            )}

            {/* Tafsir Comprehension Anchor */}
            {showTafsirAnchor && currentAyah.tafsir && (
              <div className="mt-5 max-w-xl w-full p-3.5 rounded-xl bg-white dark:bg-[#0d121a]/90 border border-[#D9B45A]/35 dark:border-emerald-500/30 text-start space-y-1 animate-in fade-in duration-150">
                <span className="text-[11px] font-bold text-[#1F3A6E] dark:text-emerald-400">
                  {t('الربط بالمعنى (التفسير الميسر):', 'Meaning Anchor (Tafsir Al-Muyassar):')}
                </span>
                <p
                  dir="rtl"
                  lang="ar"
                  className="text-xs sm:text-sm text-[#4B4539] dark:text-slate-200 leading-relaxed select-text text-right"
                >
                  {currentAyah.tafsir}
                </p>
              </div>
            )}

            {/* Smart Voice Tasmie + Self-Check Mic Recorder Row */}
            <div className="mt-5 flex flex-wrap items-center justify-center gap-2 text-xs">
              {isSpeechSupported && (
                <button
                  type="button"
                  onClick={onToggleVoiceCheck}
                  className={`min-h-[42px] flex items-center gap-1.5 px-3.5 py-2 rounded-xl border font-bold transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A] ${
                    isVoiceChecking
                      ? 'bg-emerald-600/20 dark:bg-emerald-600/25 border-emerald-500 dark:border-emerald-400 text-emerald-800 dark:text-emerald-200'
                      : 'bg-[#1F3A6E] hover:bg-[#2E5499] border-[#648CD4]/55 text-[#F6EFDD]'
                  }`}
                >
                  {isVoiceChecking ? (
                    <>
                      <Square className="w-3.5 h-3.5 fill-emerald-600 dark:fill-emerald-300 text-emerald-600 dark:text-emerald-300" />
                      <span>{t('إيقاف التسميع الذكي', 'Stop Voice Check')}</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-3.5 h-3.5 text-[#D9B45A]" />
                      <span>{t('التسميع الذكي بالصوت', 'Smart Voice Check')}</span>
                    </>
                  )}
                </button>
              )}

              {isMicSupported && (
                <button
                  type="button"
                  onClick={onToggleSelfRecording}
                  className={`min-h-[42px] flex items-center gap-1.5 px-3.5 py-2 rounded-xl border font-semibold transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A] ${
                    isRecording
                      ? 'bg-rose-500/15 dark:bg-rose-500/20 border-rose-500 text-rose-700 dark:text-rose-200'
                      : 'bg-white dark:bg-[#0d121a] border-[#D9B45A]/30 dark:border-slate-700/80 text-[#1B1A17] dark:text-slate-200 hover:border-[#D9B45A]'
                  }`}
                >
                  {isRecording ? (
                    <>
                      <Square className="w-3.5 h-3.5 fill-rose-500 dark:fill-rose-400 text-rose-500 dark:text-rose-400" />
                      <span>{t('إيقاف التسجيل', 'Stop Recording')}</span>
                    </>
                  ) : (
                    <>
                      <Mic className="w-3.5 h-3.5 text-[#8A6418] dark:text-[#D9B45A]" />
                      <span>{t('سجّل تسميعك وقارن', 'Record & Compare')}</span>
                    </>
                  )}
                </button>
              )}

              {recordedAudioUrl && !isRecording && (
                <>
                  <audio
                    ref={selfAudioRef}
                    src={recordedAudioUrl}
                    onEnded={() => setIsPlayingSelfRec(false)}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={onTogglePlaySelfRecording}
                    className="min-h-[42px] flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-50 dark:bg-emerald-600/20 border border-emerald-400 dark:border-emerald-500/45 text-emerald-800 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-600/30 font-semibold cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
                  >
                    {isPlayingSelfRec ? (
                      <>
                        <Pause className="w-3.5 h-3.5" />
                        <span>{t('إيقاف تسجيلي', 'Stop Playback')}</span>
                      </>
                    ) : (
                      <>
                        <Play className="w-3.5 h-3.5 fill-current" />
                        <span>{t('سماع تسجيلي', 'Play Recording')}</span>
                      </>
                    )}
                  </button>
                </>
              )}

              {isRecording && (
                <div className="px-2.5 py-1 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-300 dark:border-rose-500/35">
                  <AudioLevelMeter
                    isActive={isRecording}
                    mediaStream={activeMediaStream}
                    tone="rose"
                    label={t('التسجيل جارٍ...', 'Recording...')}
                  />
                </div>
              )}

              {micError && (
                <span className="text-[11px] text-rose-700 dark:text-rose-300">{micError}</span>
              )}
            </div>

            {/* Live Voice Tasmie Results Panel */}
            {(isVoiceChecking || voiceEval || voiceTranscript || voiceError) && (
              <div className="mt-3 max-w-xl w-full p-3.5 rounded-xl bg-white dark:bg-[#0d121a]/95 border border-[#D9B45A]/40 dark:border-[#D9B45A]/35 text-start space-y-2 animate-in fade-in duration-150">
                {voiceError && (
                  <p className="text-xs text-amber-800 dark:text-amber-200 bg-amber-50 dark:bg-amber-950/40 border border-amber-300/60 dark:border-amber-500/35 rounded-lg px-2.5 py-1.5">
                    {voiceError}
                  </p>
                )}

                {(isVoiceChecking || voiceEval || voiceTranscript) && (
                  <>
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs tabular-nums">
                      <span className="font-bold text-[#8A6418] dark:text-[#D9B45A] flex items-center gap-1.5">
                        <Sparkles className="w-3.5 h-3.5" />
                        <span>
                          {isVoiceChecking
                            ? isAnalyzingVoice
                              ? t('جارٍ تحليل التلاوة بالصوت…', 'Analyzing your recitation…')
                              : t(
                                  'أصغي لتلاوتك… اقرأ الآية غيباً الآن',
                                  'Listening to your recitation… recite from memory'
                                )
                            : voiceEval?.isComplete
                              ? t(
                                  'ما شاء الله! أتممت تسميع الآية بدقة تامة',
                                  'MashaAllah! Completed Ayah recitation accurately'
                                )
                              : t('نتيجة التسميع الصوتي', 'Voice Check Result')}
                        </span>
                      </span>
                      <div className="flex items-center gap-2">
                        {isVoiceChecking && (
                          <AudioLevelMeter
                            isActive={isVoiceChecking}
                            mediaStream={voiceMediaStream}
                            isSpeechDetected={isSpeechDetected}
                            activitySeed={voiceTranscript.length}
                            tone="gold"
                          />
                        )}
                        {voiceEval && (
                          <span
                            className={`px-2 py-0.5 rounded-md border font-bold ${
                              voiceEval.isComplete || voiceEval.accuracyPercent >= 85
                                ? 'bg-emerald-50 dark:bg-emerald-500/20 border-emerald-400 dark:border-emerald-500/45 text-emerald-800 dark:text-emerald-300'
                                : 'bg-[#FBF7EE] dark:bg-slate-900 border-[#D9B45A]/30 dark:border-slate-700 text-[#8A6418] dark:text-amber-300'
                            }`}
                          >
                            {formatLocalizedDigits(voiceEval.matchedCount, lang)}/
                            {formatLocalizedDigits(voiceEval.totalExpectedSpokenWords, lang)}{' '}
                            {t('كلمة', 'words')} (
                            {formatLocalizedDigits(voiceEval.accuracyPercent, lang)}
                            {t('٪', '%')})
                          </span>
                        )}
                      </div>
                    </div>

                    {voiceTranscript && (
                      <p className="text-xs text-[#4B4539] dark:text-slate-300 leading-relaxed bg-[#FBF7EE] dark:bg-slate-950/70 rounded-lg px-2.5 py-1.5 border border-[#D9B45A]/20 dark:border-slate-800/80">
                        <span className="text-[#6B6251] dark:text-slate-400">
                          {t('ما التقطه الصوت:', 'Heard:')}{' '}
                        </span>
                        <span dir="rtl" lang="ar">
                          {voiceTranscript}
                        </span>
                      </p>
                    )}

                    {voiceEval &&
                      !voiceEval.isComplete &&
                      voiceEval.nextExpectedRawIndex !== null && (
                        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] pt-0.5">
                          <span className="text-[#8A6418] dark:text-amber-300">
                            {t(
                              'إذا توقفت عند كلمة، يمكنك كشفها للتذكّر:',
                              'Stuck on a word? Reveal a hint:'
                            )}
                          </span>
                          <button
                            type="button"
                            onClick={onRevealVoiceExpectedHint}
                            className="min-h-[40px] px-3 py-1.5 rounded-lg bg-[#1F3A6E] hover:bg-[#2E5499] border border-[#648CD4]/45 text-[#F6EFDD] font-bold cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
                          >
                            {t('افتح لي الكلمة التالية', 'Reveal Next Word')}
                          </button>
                        </div>
                      )}

                    {voiceEval?.isComplete && (
                      <div className="flex justify-end pt-0.5">
                        <button
                          type="button"
                          onClick={() => onSetAyahMastery('mastered')}
                          className="min-h-[40px] px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>{t('اعتماد «متقن» والانتقال للتالية', 'Mark Mastered & Next')}</span>
                        </button>
                      </div>
                    )}
                  </>
                )}
              </div>
            )}

            <p className="text-[11px] text-[#6B6251] dark:text-slate-400 mt-3 hidden sm:block">
              {t('انقر على أي كلمة مخفية لكشفها · أو استخدم', 'Tap any hidden word to reveal · or press')}{' '}
              <kbd className="px-1.5 py-0.5 rounded bg-white dark:bg-slate-900 border border-[#D9B45A]/30 dark:border-slate-700 text-[#8A6418] dark:text-[#D9B45A]">
                {t('مسافة', 'Space')}
              </kbd>{' '}
              {t('لكشف الكلمة التالية والأسهم للتنقل', 'for next hint & arrow keys to navigate')}
            </p>
          </>
        ) : null}
      </div>

      {/* Footer: Talaqqin Audio Loop + Navigation + Spaced Repetition */}
      <div className="p-4 sm:p-5 border-t border-[#D9B45A]/25 dark:border-slate-800/90 bg-[#F3E9D2]/75 dark:bg-[#0d121a] flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          {/* Audio & Repetition Cluster */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={!currentAyah}
              onClick={() => {
                clearPendingAdvanceTimers();
                if (!currentAyah) return;
                if (isCurrentAyahPlaying) {
                  onPauseAudio?.();
                } else {
                  onPlayAyah(currentAyah.numberInSurah);
                }
              }}
              className={`min-h-[40px] py-2 px-3.5 rounded-xl transition-colors flex items-center gap-1.5 text-xs font-bold cursor-pointer border disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A] ${
                isCurrentAyahPlaying
                  ? 'bg-[#D9B45A] border-[#8A6418] text-[#10161f]'
                  : 'bg-[#1F3A6E] border-[#648CD4]/50 text-[#F6EFDD] hover:bg-[#2E5499]'
              }`}
            >
              {isCurrentAyahPlaying ? (
                <>
                  <Pause className="w-4 h-4" />
                  <span>{t('إيقاف مؤقت', 'Pause')}</span>
                </>
              ) : (
                <>
                  <Volume2 className="w-4 h-4 text-[#D9B45A]" />
                  <span>
                    {reciterName
                      ? t(`استماع (${reciterName.split(' ')[0]})`, `Listen (${reciterName.split(' ')[0]})`)
                      : t('استماع للآية', 'Listen to Ayah')}
                  </span>
                </>
              )}
            </button>

            <button
              type="button"
              disabled={!currentAyah}
              onClick={() => {
                clearPendingAdvanceTimers();
                if (currentAyah) onPlayAyah(currentAyah.numberInSurah);
              }}
              title={t('إعادة تشغيل الآية من البداية', 'Replay Ayah from start')}
              className="min-h-[40px] py-2 px-2.5 rounded-xl bg-white dark:bg-slate-900 hover:bg-[#FBF7EE] dark:hover:bg-slate-800 border border-[#D9B45A]/30 dark:border-slate-800 text-[#1B1A17] dark:text-slate-200 transition-colors flex items-center gap-1 text-xs font-medium cursor-pointer disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
            >
              <RotateCcw className="w-3.5 h-3.5 text-[#8A6418] dark:text-[#D9B45A]" />
              <span>{t('إعادة', 'Replay')}</span>
            </button>

            {/* Per-Ayah Repeats */}
            <div className="flex items-center gap-1 bg-white dark:bg-slate-950 p-1 rounded-xl border border-[#D9B45A]/30 dark:border-slate-800 text-[11px] tabular-nums">
              <span className="text-[#6B6251] dark:text-slate-400 px-1.5">
                {t('التكرار:', 'Repeat:')}
              </span>
              {(
                [
                  { value: 1, label: t('مرة', '1×') },
                  { value: 2, label: t('مرتان', '2×') },
                  { value: 3, label: t('٣', '3×') },
                  { value: 'loop', label: '∞' },
                ] as const
              ).map((opt) => {
                const selected = repeatTarget === opt.value;
                return (
                  <button
                    key={String(opt.value)}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => {
                      setRepeatTarget(opt.value);
                      if (opt.value === 'loop' && rangePlaybackMode !== 'single') {
                        clearPendingAdvanceTimers();
                        setRangePlaybackMode('single');
                      }
                    }}
                    className={`min-h-[40px] min-w-[40px] px-2.5 py-1 rounded-lg font-bold transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A] ${
                      selected
                        ? 'bg-[#D9B45A] text-[#10161f]'
                        : 'text-[#4B4539] dark:text-slate-300 hover:bg-[#F3E9D2] dark:hover:bg-slate-800 hover:text-[#1B1A17] dark:hover:text-white'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>

            {/* Range Continuity Mode (تلاوة المقطع مع الترديد) */}
            <div className="flex items-center gap-1 bg-white dark:bg-slate-950 p-1 rounded-xl border border-[#D9B45A]/30 dark:border-slate-800 text-[11px]">
              <button
                type="button"
                onClick={() => {
                  clearPendingAdvanceTimers();
                  const nextMode: MemorizationRangePlaybackMode =
                    rangePlaybackMode === 'single'
                      ? 'range'
                      : rangePlaybackMode === 'range'
                        ? 'range-loop'
                        : 'single';
                  setRangePlaybackMode(nextMode);
                  if (nextMode !== 'single' && repeatTarget === 'loop') {
                    setRepeatTarget(1);
                  }
                }}
                title={t(
                  'التبديل بين آية واحدة أو تلاوة مقطع الحفظ كاملاً تلقائياً',
                  'Switch between single Ayah or auto-reciting the full range'
                )}
                className={`min-h-[40px] flex items-center gap-1 px-2.5 py-1 rounded-lg font-bold transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A] ${
                  rangePlaybackMode !== 'single'
                    ? 'bg-[#1F3A6E] text-[#F6EFDD]'
                    : 'text-[#4B4539] dark:text-slate-300 hover:bg-[#F3E9D2] dark:hover:bg-slate-800'
                }`}
              >
                <Repeat className="w-3 h-3" />
                <span>
                  {rangePlaybackMode === 'single'
                    ? t('آية واحدة', 'Single Ayah')
                    : rangePlaybackMode === 'range'
                      ? t('تلاوة المقطع', 'Play Range')
                      : t('تكرار المقطع ∞', 'Loop Range ∞')}
                </span>
              </button>

              {rangePlaybackMode !== 'single' && (
                <button
                  type="button"
                  aria-pressed={pauseForRepeatSec === 3}
                  onClick={() => setPauseForRepeatSec((s) => (s === 0 ? 3 : 0))}
                  title={t(
                    'إضافة وقفة ٣ ثوانٍ بعد كل آية للترديد خلف القارئ',
                    'Add a 3-second pause after each Ayah to repeat along'
                  )}
                  className={`min-h-[40px] flex items-center gap-1 px-2.5 py-1 rounded-lg font-semibold transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A] ${
                    pauseForRepeatSec === 3
                      ? 'bg-[#D9B45A]/25 text-[#8A6418] dark:text-amber-300 border border-[#D9B45A]'
                      : 'text-[#6B6251] dark:text-slate-400 hover:text-[#1B1A17] dark:hover:text-slate-200'
                  }`}
                >
                  <Timer className="w-3 h-3" />
                  <span>
                    {pauseForRepeatSec === 3 ? t('وقفة ٣ث', '3s Pause') : t('بلا وقفة', 'No Pause')}
                  </span>
                </button>
              )}
            </div>
          </div>

          {/* Prev / Next Navigation */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onSelectAyahIndex(safeIdx - 1)}
              disabled={!currentAyah || safeIdx === 0}
              title={t('الآية السابقة', 'Previous Ayah')}
              aria-label={t('الآية السابقة', 'Previous Ayah')}
              className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl bg-white dark:bg-slate-900 border border-[#D9B45A]/30 dark:border-slate-800 text-[#1B1A17] dark:text-slate-200 disabled:opacity-35 hover:bg-[#FBF7EE] dark:hover:bg-slate-800 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
            >
              {isEnglish ? <ChevronLeft className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={() => onSelectAyahIndex(safeIdx + 1)}
              disabled={!currentAyah || safeIdx >= activeAyahList.length - 1}
              title={t('الآية التالية', 'Next Ayah')}
              aria-label={t('الآية التالية', 'Next Ayah')}
              className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl bg-white dark:bg-slate-900 border border-[#D9B45A]/30 dark:border-slate-800 text-[#1B1A17] dark:text-slate-200 disabled:opacity-35 hover:bg-[#FBF7EE] dark:hover:bg-slate-800 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
            >
              {isEnglish ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {/* Active Playback / Repeat Status Banner */}
        {(isCurrentAyahPlaying || waitingCountdown !== null) && (
          <div className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-xl bg-white dark:bg-slate-950 border border-[#D9B45A]/40 dark:border-[#D9B45A]/30 text-[11px] tabular-nums">
            {waitingCountdown !== null ? (
              <>
                <span className="text-[#8A6418] dark:text-amber-300 font-semibold">
                  {t(
                    `وقفة للترديد… الانتقال للآية التالية خلال ${toArabicIndic(waitingCountdown)} ث`,
                    `Repeat pause… advancing to next Ayah in ${waitingCountdown}s`
                  )}
                </span>
                <button
                  type="button"
                  onClick={clearPendingAdvanceTimers}
                  className="min-h-[40px] px-2.5 rounded-lg text-[#4B4539] dark:text-slate-300 hover:text-[#1B1A17] dark:hover:text-white underline cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
                >
                  {t('إلغاء الانتقال', 'Cancel auto-advance')}
                </button>
              </>
            ) : (
              <span className="text-[#1F3A6E] dark:text-[#D9B45A] font-medium">
                {repeatTarget === 'loop'
                  ? t('تكرار مستمر للآية الحالية', 'Continuous repeat for current Ayah')
                  : t(
                      `التلاوة ${toArabicIndic(currentRepeat)} من ${toArabicIndic(repeatTarget)}${
                        rangePlaybackMode !== 'single' ? ' · التلقين التلقائي للمقطع مفعّل' : ''
                      }`,
                      `Play ${currentRepeat} of ${repeatTarget}${
                        rangePlaybackMode !== 'single' ? ' · Auto-range playback active' : ''
                      }`
                    )}
              </span>
            )}
          </div>
        )}

        {/* Spaced Repetition Self-Evaluation */}
        {currentAyah && (
          <div className="flex flex-wrap items-center justify-between gap-2 pt-2.5 border-t border-[#D9B45A]/20 dark:border-slate-800/80 text-xs">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[#6B6251] dark:text-slate-400 me-1">
                {t('تقييم الآية:', 'Rate Ayah:')}
              </span>
              <button
                type="button"
                onClick={() => onSetAyahMastery('needs-review')}
                className="min-h-[40px] py-1.5 px-3 rounded-xl bg-rose-50 dark:bg-rose-500/15 border border-rose-300 dark:border-rose-500/40 text-rose-800 dark:text-rose-200 hover:bg-rose-100 dark:hover:bg-rose-500/25 font-semibold transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
              >
                {t('تثبيت (غداً)', 'Review (Tomorrow)')}
              </button>
              <button
                type="button"
                onClick={() => onSetAyahMastery('good')}
                className="min-h-[40px] py-1.5 px-3 rounded-xl bg-amber-50 dark:bg-amber-500/15 border border-amber-300 dark:border-amber-500/40 text-amber-900 dark:text-amber-200 hover:bg-amber-100 dark:hover:bg-amber-500/25 font-semibold transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
              >
                {t('جيد (مضاعف)', 'Good (Spaced)')}
              </button>
              <button
                type="button"
                onClick={() => onSetAyahMastery('mastered')}
                className="min-h-[40px] py-1.5 px-3 rounded-xl bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-400 dark:border-emerald-500/45 text-emerald-800 dark:text-emerald-200 hover:bg-emerald-100 dark:hover:bg-emerald-500/25 font-semibold transition-colors flex items-center gap-1.5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>{t('متقن (متباعد)', 'Mastered (Long)')}</span>
              </button>

              {scopeMode === 'mushaf-page' && activePageSpan && (
                <button
                  type="button"
                  onClick={() => onSetPageMastery('mastered')}
                  title={t(
                    'اعتماد جميع آيات هذا الوجه كمتقنة وجدولتها في المراجعة المتباعدة',
                    'Mark all Ayahs on this page as mastered in spaced repetition'
                  )}
                  className="min-h-[40px] py-1.5 px-3 rounded-xl bg-[#1F3A6E] hover:bg-[#2E5499] border border-[#D9B45A]/45 text-[#F6EFDD] font-bold transition-colors flex items-center gap-1.5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
                >
                  <Award className="w-3.5 h-3.5 text-[#D9B45A]" />
                  <span>{t('إتقان الوجه كاملاً', 'Master Entire Page')}</span>
                </button>
              )}
            </div>

            <span className="text-[11px] text-[#6B6251] dark:text-slate-400 tabular-nums">
              {t(
                `متبقي في النطاق: ${toArabicIndic(activeAyahList.length - 1 - safeIdx)} آية`,
                `Remaining in range: ${activeAyahList.length - 1 - safeIdx} Ayahs`
              )}
            </span>
          </div>
        )}
      </div>
    </div>
  );
};
