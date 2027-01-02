import React from 'react';
import {
  AlertCircle,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  X,
} from 'lucide-react';
import { Ayah } from '../../data/quranService';
import { SURAHS_LIST, getSurahDisplayName } from '../../data/quranMetadata';
import {
  HifzScopeMode,
  MushafPageSpan,
  PageMasteryStats,
  SrsRecord,
  StudyTab,
  computePageMasteryStats,
} from '../../utils/memorizationHelpers';
import { computeDueSpanForSurah } from '../../utils/phase6Helpers';
import { handleTabListKeyNavigation } from '../../utils/phase9Helpers';
import { formatLocalizedDigits, useLanguage } from '../../utils/i18n';

interface MemorizationSpanPanelProps {
  ayahs: Ayah[];
  surahNumber: number;
  rangeAyahs: Ayah[];
  activeAyahList: Ayah[];
  currentAyah: Ayah | null;
  srsMap: Record<string, SrsRecord>;
  todayStr: string;
  studyTab: StudyTab;
  scopeMode: HifzScopeMode;
  scopeTabRefs: React.MutableRefObject<Record<string, HTMLButtonElement | null>>;
  rangeStart: number;
  rangeEnd: number;
  onlyDueFilter: boolean;
  setOnlyDueFilter: (value: boolean) => void;
  trackedDueSpan: ReturnType<typeof computeDueSpanForSurah>;
  surahPageSpans: MushafPageSpan[];
  selectedPageNumber: number;
  activePageSpan: MushafPageSpan | null;
  activePageStats: PageMasteryStats | null;
  pageJumpInput: string;
  setPageJumpInput: (value: string) => void;
  isJumpingPage: boolean;
  coSurahsOnPage: Array<{
    surahNumber: number;
    surahName: string;
    startAyah: number;
    endAyah: number;
  }>;
  hasChangeSurah: boolean;
  masteredPct: number;
  memorizationAudioCount: number;
  isCachingRangeAudio: boolean;
  isRangeAudioCached: boolean;
  rangeCacheProgress: { completed: number; total: number } | null;
  rangeCacheNotice: { tone: 'ok' | 'err'; text: string } | null;
  onDismissCacheNotice: () => void;
  copiedSessionSummary: boolean;
  onSwitchScopeMode: (nextScope: HifzScopeMode) => void;
  onRangeChange: (nextStart: number, nextEnd: number) => void;
  onApplyPresetRange: (size: number | 'all') => void;
  onSelectMushafPage: (rawPage: number, overrideSurahNum?: number) => void;
  onToggleCacheRangeAudio: () => void;
  onCopySessionSummary: () => void;
  onSelectAyahIndex: (nextIdx: number) => void;
}

export const MemorizationSpanPanel: React.FC<MemorizationSpanPanelProps> = ({
  ayahs,
  surahNumber,
  rangeAyahs,
  activeAyahList,
  currentAyah,
  srsMap,
  todayStr,
  studyTab,
  scopeMode,
  scopeTabRefs,
  rangeStart,
  rangeEnd,
  onlyDueFilter,
  setOnlyDueFilter,
  trackedDueSpan,
  surahPageSpans,
  selectedPageNumber,
  activePageSpan,
  activePageStats,
  pageJumpInput,
  setPageJumpInput,
  isJumpingPage,
  coSurahsOnPage,
  hasChangeSurah,
  masteredPct,
  memorizationAudioCount,
  isCachingRangeAudio,
  isRangeAudioCached,
  rangeCacheProgress,
  rangeCacheNotice,
  onDismissCacheNotice,
  copiedSessionSummary,
  onSwitchScopeMode,
  onRangeChange,
  onApplyPresetRange,
  onSelectMushafPage,
  onToggleCacheRangeAudio,
  onCopySessionSummary,
  onSelectAyahIndex,
}) => {
  const { lang, isEnglish, t } = useLanguage();

  return (
    <div className="px-4 sm:px-5 py-3 bg-[#F6EFDD]/75 dark:bg-[#0d121a]/75 border-b border-[#D9B45A]/20 dark:border-slate-800/80 space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2.5 text-xs">
        <div className="flex flex-wrap items-center gap-2">
          {/* Scope Mode Switch: By Ayah Span vs By Mushaf Page / Face */}
          <div
            role="tablist"
            aria-label={t('نطاق الحفظ', 'Memorization scope')}
            className="flex bg-white dark:bg-slate-950 p-1 rounded-xl border border-[#D9B45A]/30 dark:border-slate-800 text-[11px]"
          >
            {(
              [
                {
                  id: 'ayah-range' as const,
                  label: t('بنطاق الآيات', 'By Ayah Range'),
                  icon: null,
                },
                {
                  id: 'mushaf-page' as const,
                  label: t('بالصفحة / الوجه', "By Mus'haf Page"),
                  icon: <BookOpen className="w-3.5 h-3.5" />,
                },
              ]
            ).map((scopeOpt, idx) => {
              const isSelected = scopeMode === scopeOpt.id;
              return (
                <button
                  key={scopeOpt.id}
                  id={`hifz-scope-tab-${scopeOpt.id}`}
                  ref={(el) => {
                    scopeTabRefs.current[scopeOpt.id] = el;
                  }}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  aria-controls="hifz-scope-panel"
                  tabIndex={isSelected ? 0 : -1}
                  onClick={() => onSwitchScopeMode(scopeOpt.id)}
                  onKeyDown={(e) => {
                    if (
                      handleTabListKeyNavigation(
                        idx,
                        e.key,
                        ['ayah-range', 'mushaf-page'],
                        !isEnglish,
                        onSwitchScopeMode,
                        scopeTabRefs.current
                      )
                    ) {
                      e.preventDefault();
                    }
                  }}
                  className={`min-h-[40px] px-3 py-1.5 rounded-lg font-bold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A] ${
                    isSelected
                      ? 'bg-[#D9B45A] text-[#10161f]'
                      : 'text-[#6B6251] dark:text-slate-300 hover:text-[#1B1A17] dark:hover:text-white'
                  }`}
                >
                  {scopeOpt.icon}
                  <span>{scopeOpt.label}</span>
                </button>
              );
            })}
          </div>

          <div
            role="tabpanel"
            id="hifz-scope-panel"
            aria-labelledby={`hifz-scope-tab-${scopeMode}`}
            className="contents"
          >
            {scopeMode === 'ayah-range' ? (
              <>
                <div className="flex items-center gap-1.5 tabular-nums">
                  <label className="text-[#6B6251] dark:text-slate-400" htmlFor="hifz-range-start">
                    {t('من', 'From')}
                  </label>
                  <select
                    id="hifz-range-start"
                    value={rangeStart}
                    onChange={(e) => onRangeChange(Number(e.target.value), rangeEnd)}
                    className="min-h-[40px] bg-white dark:bg-slate-950 border border-[#D9B45A]/35 dark:border-slate-700/80 rounded-lg px-2.5 py-1 text-[#1B1A17] dark:text-[#F6EFDD] font-semibold outline-none cursor-pointer focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
                  >
                    {ayahs.map((a) => (
                      <option
                        key={a.numberInSurah}
                        value={a.numberInSurah}
                        className="bg-white text-[#1B1A17] dark:bg-slate-900 dark:text-[#F6EFDD]"
                      >
                        {t('آية', 'Ayah')} {formatLocalizedDigits(a.numberInSurah, lang)}
                      </option>
                    ))}
                  </select>
                  <label className="text-[#6B6251] dark:text-slate-400" htmlFor="hifz-range-end">
                    {t('إلى', 'To')}
                  </label>
                  <select
                    id="hifz-range-end"
                    value={rangeEnd}
                    onChange={(e) => onRangeChange(rangeStart, Number(e.target.value))}
                    className="min-h-[40px] bg-white dark:bg-slate-950 border border-[#D9B45A]/35 dark:border-slate-700/80 rounded-lg px-2.5 py-1 text-[#1B1A17] dark:text-[#F6EFDD] font-semibold outline-none cursor-pointer focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
                  >
                    {ayahs
                      .filter((a) => a.numberInSurah >= rangeStart)
                      .map((a) => (
                        <option
                          key={a.numberInSurah}
                          value={a.numberInSurah}
                          className="bg-white text-[#1B1A17] dark:bg-slate-900 dark:text-[#F6EFDD]"
                        >
                          {t('آية', 'Ayah')} {formatLocalizedDigits(a.numberInSurah, lang)}
                        </option>
                      ))}
                  </select>
                </div>

                {/* Quick Span Presets */}
                <div className="flex flex-wrap items-center gap-1.5">
                  {trackedDueSpan && (
                    <button
                      type="button"
                      onClick={() => {
                        onRangeChange(trackedDueSpan.start, trackedDueSpan.end);
                        setOnlyDueFilter(true);
                      }}
                      className="min-h-[40px] px-3 py-1.5 rounded-lg bg-[#1F3A6E] hover:bg-[#2E5499] border border-[#648CD4]/45 text-[11px] text-[#F6EFDD] font-bold cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
                    >
                      {t(
                        `مراجعة المستحق (${formatLocalizedDigits(trackedDueSpan.trackedDueAyahs.length, lang)})`,
                        `Review Due (${trackedDueSpan.trackedDueAyahs.length})`
                      )}
                    </button>
                  )}
                  {ayahs.length > 5 && (
                    <button
                      type="button"
                      onClick={() => onApplyPresetRange(5)}
                      className="min-h-[40px] px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-900 hover:bg-[#F3E9D2] dark:hover:bg-slate-800 border border-[#D9B45A]/25 dark:border-slate-800 text-[11px] text-[#4B4539] dark:text-slate-300 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
                    >
                      {t('٥ آيات', '5 Ayahs')}
                    </button>
                  )}
                  {ayahs.length > 10 && (
                    <button
                      type="button"
                      onClick={() => onApplyPresetRange(10)}
                      className="min-h-[40px] px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-900 hover:bg-[#F3E9D2] dark:hover:bg-slate-800 border border-[#D9B45A]/25 dark:border-slate-800 text-[11px] text-[#4B4539] dark:text-slate-300 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
                    >
                      {t('١٠ آيات', '10 Ayahs')}
                    </button>
                  )}
                  {(rangeStart !== 1 || rangeEnd !== ayahs.length) && (
                    <button
                      type="button"
                      onClick={() => onApplyPresetRange('all')}
                      className="min-h-[40px] px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-900 hover:bg-[#F3E9D2] dark:hover:bg-slate-800 border border-[#D9B45A]/30 dark:border-slate-800 text-[11px] text-[#8A6418] dark:text-[#D9B45A] font-semibold cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
                    >
                      {t('كامل السورة', 'Full Surah')}
                    </button>
                  )}
                </div>
              </>
            ) : (
              /* Mushaf Page / Face Selector linked to the Medina Mus'haf matrix */
              <div className="flex flex-wrap items-center gap-1.5 tabular-nums">
                <button
                  type="button"
                  disabled={
                    selectedPageNumber <= 1 ||
                    isJumpingPage ||
                    (!hasChangeSurah && selectedPageNumber <= (surahPageSpans[0]?.pageNumber ?? 1))
                  }
                  onClick={() => onSelectMushafPage(selectedPageNumber - 1)}
                  title={t('الوجه السابق في المصحف', "Previous Mus'haf page")}
                  aria-label={t('الوجه السابق', 'Previous page')}
                  className="min-h-[40px] px-2.5 rounded-lg bg-white dark:bg-slate-950 hover:bg-[#F3E9D2] dark:hover:bg-slate-800 border border-[#D9B45A]/30 dark:border-slate-700/80 text-[#1B1A17] dark:text-slate-200 disabled:opacity-35 flex items-center gap-1 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
                >
                  {isEnglish ? (
                    <ChevronLeft className="w-3.5 h-3.5 text-[#8A6418] dark:text-[#D9B45A]" />
                  ) : (
                    <ChevronRight className="w-3.5 h-3.5 text-[#8A6418] dark:text-[#D9B45A]" />
                  )}
                  <span className="hidden sm:inline text-[11px]">{t('السابق', 'Prev')}</span>
                </button>

                <select
                  aria-label={t('اختيار صفحة المصحف من السورة', "Select Mus'haf page for Surah")}
                  value={activePageSpan?.pageNumber ?? selectedPageNumber}
                  onChange={(e) => onSelectMushafPage(Number(e.target.value))}
                  className="min-h-[40px] bg-white dark:bg-slate-950 border border-[#D9B45A]/45 dark:border-[#D9B45A]/40 rounded-lg px-2.5 py-1 text-[#1B1A17] dark:text-[#F6EFDD] font-semibold outline-none cursor-pointer focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
                >
                  {surahPageSpans.map((sp) => {
                    const stats = computePageMasteryStats(sp, ayahs, srsMap, surahNumber, todayStr);
                    return (
                      <option
                        key={sp.pageNumber}
                        value={sp.pageNumber}
                        className="bg-white text-[#1B1A17] dark:bg-slate-900 dark:text-[#F6EFDD]"
                      >
                        {t('وجه', 'Page')} {formatLocalizedDigits(sp.pageNumber, lang)} ·{' '}
                        {t('آيات', 'Ayahs')} {formatLocalizedDigits(sp.startAyah, lang)}–
                        {formatLocalizedDigits(sp.endAyah, lang)} (
                        {formatLocalizedDigits(stats.masteredCount, lang)}/
                        {formatLocalizedDigits(stats.totalAyahs, lang)})
                      </option>
                    );
                  })}
                </select>

                <button
                  type="button"
                  disabled={
                    selectedPageNumber >= 604 ||
                    isJumpingPage ||
                    (!hasChangeSurah &&
                      selectedPageNumber >=
                        (surahPageSpans[surahPageSpans.length - 1]?.pageNumber ?? 604))
                  }
                  onClick={() => onSelectMushafPage(selectedPageNumber + 1)}
                  title={t('الوجه التالي في المصحف', "Next Mus'haf page")}
                  aria-label={t('الوجه التالي', 'Next page')}
                  className="min-h-[40px] px-2.5 rounded-lg bg-white dark:bg-slate-950 hover:bg-[#F3E9D2] dark:hover:bg-slate-800 border border-[#D9B45A]/30 dark:border-slate-700/80 text-[#1B1A17] dark:text-slate-200 disabled:opacity-35 flex items-center gap-1 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
                >
                  <span className="hidden sm:inline text-[11px]">{t('التالي', 'Next')}</span>
                  {isEnglish ? (
                    <ChevronRight className="w-3.5 h-3.5 text-[#8A6418] dark:text-[#D9B45A]" />
                  ) : (
                    <ChevronLeft className="w-3.5 h-3.5 text-[#8A6418] dark:text-[#D9B45A]" />
                  )}
                </button>

                {hasChangeSurah && (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      const parsed = Number(pageJumpInput);
                      if (Number.isFinite(parsed) && parsed >= 1 && parsed <= 604) {
                        onSelectMushafPage(parsed);
                      }
                    }}
                    className="flex items-center gap-1"
                  >
                    <input
                      type="number"
                      min={1}
                      max={604}
                      aria-label={t('رقم الصفحة في المصحف (١ إلى ٦٠٤)', "Mus'haf page number (1 to 604)")}
                      value={pageJumpInput}
                      onChange={(e) => setPageJumpInput(e.target.value)}
                      className="w-16 min-h-[40px] bg-white dark:bg-slate-950 border border-[#D9B45A]/35 dark:border-slate-700/80 rounded-lg px-2 py-1 text-center text-[#8A6418] dark:text-[#D9B45A] font-bold outline-none focus:border-[#D9B45A] focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
                    />
                    <button
                      type="submit"
                      disabled={isJumpingPage}
                      className="min-h-[40px] px-3 py-1 rounded-lg bg-[#1F3A6E] hover:bg-[#2E5499] border border-[#648CD4]/45 text-[#F6EFDD] text-[11px] font-bold cursor-pointer disabled:opacity-45 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
                    >
                      {isJumpingPage ? '…' : t('انتقال', 'Go')}
                    </button>
                  </form>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Range Mastery Bar + Offline Range Audio + Copy Session Summary */}
        <div className="flex flex-wrap items-center gap-2 tabular-nums">
          <span className="text-[11px] text-[#4B4539] dark:text-slate-300">
            {scopeMode === 'mushaf-page'
              ? t('إتقان الوجه:', 'Page Mastery:')
              : t('إتقان المقطع:', 'Range Mastery:')}{' '}
            <strong className="text-emerald-700 dark:text-emerald-400">
              {formatLocalizedDigits(masteredPct, lang)}
              {t('٪', '%')}
            </strong>
          </span>
          <div className="w-20 sm:w-24 h-2 rounded-full bg-white dark:bg-slate-900 border border-[#D9B45A]/30 dark:border-slate-800 overflow-hidden">
            <div
              className={`h-full transition-all duration-300 ${
                isEnglish
                  ? 'bg-gradient-to-r from-[#D9B45A] to-emerald-500'
                  : 'bg-gradient-to-l from-emerald-500 to-[#D9B45A]'
              }`}
              style={{ width: `${masteredPct}%` }}
            />
          </div>

          {memorizationAudioCount > 0 && (
            <button
              type="button"
              onClick={onToggleCacheRangeAudio}
              title={t(
                'حفظ تلاوات هذا المقطع في الذاكرة المحلية للعمل دون إنترنت',
                'Save recitation clips for this range for offline practice'
              )}
              className={`min-h-[40px] px-2.5 py-1.5 rounded-lg border text-[11px] font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A] ${
                isCachingRangeAudio
                  ? 'bg-rose-50 dark:bg-rose-950/50 border-rose-400 text-rose-700 dark:text-rose-200'
                  : isRangeAudioCached
                    ? 'bg-emerald-50 dark:bg-emerald-950/55 border-emerald-500/45 text-emerald-700 dark:text-emerald-300'
                    : 'bg-white dark:bg-slate-900 border-[#D9B45A]/30 dark:border-slate-700 text-[#1F3A6E] dark:text-[#D9B45A] hover:border-[#D9B45A]'
              }`}
            >
              {isCachingRangeAudio ? (
                <>
                  <X className="w-3.5 h-3.5 shrink-0" />
                  <span>
                    {rangeCacheProgress
                      ? `${formatLocalizedDigits(rangeCacheProgress.completed, lang)}/${formatLocalizedDigits(rangeCacheProgress.total, lang)} · ${t('إيقاف', 'Stop')}`
                      : t('إيقاف', 'Stop')}
                  </span>
                </>
              ) : isRangeAudioCached ? (
                <>
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                  <span>{t('صوت النطاق محفوظ', 'Offline Ready')}</span>
                </>
              ) : (
                <>
                  <Download className="w-3.5 h-3.5 shrink-0" />
                  <span>
                    {t(
                      `حفظ صوت المقطع (${formatLocalizedDigits(memorizationAudioCount, lang)})`,
                      `Save Audio (${memorizationAudioCount})`
                    )}
                  </span>
                </>
              )}
            </button>
          )}

          <button
            type="button"
            onClick={onCopySessionSummary}
            aria-label={t('نسخ ملخص جلسة الحفظ', 'Copy Hifz session summary')}
            title={t('نسخ ملخص التقدم للمتابعة أو المشاركة', 'Copy progress summary to share')}
            className={`min-h-[40px] px-2.5 py-1.5 rounded-lg border text-[11px] font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A] ${
              copiedSessionSummary
                ? 'bg-emerald-50 dark:bg-emerald-950/60 border-emerald-500/45 text-emerald-700 dark:text-emerald-300'
                : 'bg-white dark:bg-slate-900 border-[#D9B45A]/25 dark:border-slate-800 text-[#4B4539] dark:text-slate-300 hover:border-[#D9B45A]'
            }`}
          >
            {copiedSessionSummary ? (
              <>
                <Check className="w-3.5 h-3.5" />
                <span>{t('تم النسخ', 'Copied')}</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5 text-[#8A6418] dark:text-[#D9B45A]" />
                <span className="hidden sm:inline">{t('ملخص الجلسة', 'Summary')}</span>
              </>
            )}
          </button>
        </div>
      </div>

      {rangeCacheNotice && (
        <div
          role="status"
          className={`flex items-center justify-between gap-2 px-3 py-2 rounded-xl border text-[11px] ${
            rangeCacheNotice.tone === 'err'
              ? 'bg-rose-50 dark:bg-rose-950/40 border-rose-400/50 text-rose-800 dark:text-rose-200'
              : 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-500/40 text-emerald-800 dark:text-emerald-200'
          }`}
        >
          <span className="flex items-center gap-1.5 font-medium">
            {rangeCacheNotice.tone === 'err' ? (
              <AlertCircle className="w-3.5 h-3.5 shrink-0" />
            ) : (
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
            )}
            <span>{rangeCacheNotice.text}</span>
          </span>
          <button
            type="button"
            onClick={onDismissCacheNotice}
            aria-label={t('إغلاق الإشعار', 'Dismiss notice')}
            className="min-w-[40px] min-h-[40px] rounded-lg flex items-center justify-center hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Mushaf Matrix Strip when in Page / Face mode */}
      {scopeMode === 'mushaf-page' && activePageSpan && (
        <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-xl bg-white/90 dark:bg-slate-950/75 border border-[#D9B45A]/25 dark:border-[#D9B45A]/20 text-[11px] tabular-nums">
          <div className="flex flex-wrap items-center gap-2 text-[#4B4539] dark:text-slate-300">
            <span className="font-bold text-[#8A6418] dark:text-[#D9B45A]">
              {t(
                `مصفوفة المصحف · صفحة ${formatLocalizedDigits(activePageSpan.pageNumber, 'ar')} من ٦٠٤`,
                `Mus'haf Matrix · Page ${activePageSpan.pageNumber} of 604`
              )}
            </span>
            <span className="text-[#8A6418]/45 dark:text-slate-500">•</span>
            <span>
              {t(
                `الجزء ${formatLocalizedDigits(activePageSpan.juz, 'ar')}`,
                `Juz ${activePageSpan.juz}`
              )}
            </span>
            <span className="text-[#8A6418]/45 dark:text-slate-500">•</span>
            <span>
              {t('الآيات', 'Ayahs')} {formatLocalizedDigits(activePageSpan.startAyah, lang)}–
              {formatLocalizedDigits(activePageSpan.endAyah, lang)} (
              {formatLocalizedDigits(activePageSpan.ayahCount, lang)} {t('آيات', 'Ayahs')})
            </span>
            {activePageStats?.isFullyMastered && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-400 dark:border-emerald-500/40 text-emerald-800 dark:text-emerald-300 font-bold">
                <CheckCircle2 className="w-3 h-3" />
                {t('وجه متقن', 'Page Mastered')}
              </span>
            )}
          </div>

          {coSurahsOnPage.length > 1 && hasChangeSurah && (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[#6B6251] dark:text-slate-400">
                {t('سور نفس الوجه:', 'Surahs on this page:')}
              </span>
              {coSurahsOnPage.map((cs) => {
                const isCurrent = cs.surahNumber === surahNumber;
                const coMeta = SURAHS_LIST.find((s) => s.number === cs.surahNumber);
                const coLabel = coMeta ? getSurahDisplayName(coMeta, lang) : cs.surahName;
                return (
                  <button
                    key={cs.surahNumber}
                    type="button"
                    aria-pressed={isCurrent}
                    onClick={() => {
                      if (!isCurrent) {
                        onSelectMushafPage(activePageSpan.pageNumber, cs.surahNumber);
                      }
                    }}
                    className={`min-h-[40px] px-2.5 py-1 rounded-lg border transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A] ${
                      isCurrent
                        ? 'bg-[#D9B45A]/20 border-[#D9B45A] text-[#8A6418] dark:text-[#D9B45A] font-bold'
                        : 'bg-[#FBF7EE] dark:bg-slate-900 border-[#D9B45A]/25 dark:border-slate-700 text-[#4B4539] dark:text-slate-300 hover:border-[#D9B45A] hover:text-[#1B1A17] dark:hover:text-white'
                    }`}
                  >
                    {coLabel}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Interactive Ayah Status Strip inside Range */}
      {studyTab === 'recite' && rangeAyahs.length <= 45 && (
        <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
          {rangeAyahs.map((a) => {
            const rec = srsMap[`${surahNumber}:${a.numberInSurah}`];
            const isSelected = currentAyah?.numberInSurah === a.numberInSurah;
            const activeIdx = activeAyahList.findIndex(
              (item) => item.numberInSurah === a.numberInSurah
            );
            const isDisabledInDueMode = onlyDueFilter && activeIdx === -1;

            let pillStyle =
              'bg-white dark:bg-slate-900/90 border-[#D9B45A]/25 dark:border-slate-800 text-[#4B4539] dark:text-slate-300 hover:border-[#D9B45A] dark:hover:border-slate-600';
            if (rec?.status === 'mastered') {
              pillStyle =
                'bg-emerald-50 dark:bg-emerald-950/70 border-emerald-400 dark:border-emerald-500/45 text-emerald-800 dark:text-emerald-300 hover:border-emerald-500';
            } else if (rec?.status === 'good') {
              pillStyle =
                'bg-[#1F3A6E]/10 dark:bg-[#172848]/70 border-[#1F3A6E]/35 dark:border-[#648CD4]/45 text-[#1F3A6E] dark:text-sky-200 hover:border-[#1F3A6E]';
            } else if (rec?.status === 'needs-review') {
              pillStyle =
                'bg-rose-50 dark:bg-rose-950/60 border-rose-300 dark:border-rose-500/45 text-rose-800 dark:text-rose-200 hover:border-rose-400';
            }

            if (isSelected) {
              pillStyle =
                'bg-[#D9B45A] border-[#8A6418] dark:border-[#F6EFDD] text-[#10161f] font-extrabold shadow-sm';
            }

            return (
              <button
                key={a.numberInSurah}
                type="button"
                aria-pressed={isSelected}
                disabled={isDisabledInDueMode}
                onClick={() => {
                  if (activeIdx !== -1) onSelectAyahIndex(activeIdx);
                }}
                title={
                  rec?.status === 'mastered'
                    ? t(`الآية ${a.numberInSurah}: متقنة`, `Ayah ${a.numberInSurah}: Mastered`)
                    : rec?.status === 'good'
                      ? t(`الآية ${a.numberInSurah}: جيدة`, `Ayah ${a.numberInSurah}: Good`)
                      : rec?.status === 'needs-review'
                        ? t(
                            `الآية ${a.numberInSurah}: تحتاج تثبيت`,
                            `Ayah ${a.numberInSurah}: Needs review`
                          )
                        : t(`الآية ${a.numberInSurah}: جديدة`, `Ayah ${a.numberInSurah}: New`)
                }
                className={`min-w-[40px] min-h-[40px] px-2 rounded-lg border text-xs tabular-nums transition-all cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A] ${pillStyle}`}
              >
                {formatLocalizedDigits(a.numberInSurah, lang)}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};
