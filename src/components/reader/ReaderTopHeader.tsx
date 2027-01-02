import React from 'react';
import {
  AlertCircle,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Hand,
  Keyboard,
  Languages,
  Maximize2,
  Minimize2,
  Moon,
  RefreshCw,
  Search,
  Sun,
  X,
} from 'lucide-react';
import { AppTheme } from '../../utils/appTheme';
import { RiwayahId } from '../../data/quranEditions';
import { AutoScrollNoticeReason } from '../../utils/mushafGestures';
import { formatLocalizedDigits, getJuzLabel, useLanguage } from '../../utils/i18n';
import { ActiveDockSheet, ReaderMode } from './readerPrefs';

interface ReaderTopHeaderProps {
  glassHeaderClasses: string;
  isLightPaper: boolean;
  isChromeHidden: boolean;
  readerMode: ReaderMode;
  mushafPageNumber: number;
  headerSurahNumber: number;
  headerSurahName: string;
  headerJuzNumber: number;
  resolveSurahTitle: (surahNum: number, fallbackArabic: string) => string;
  wirdSummary: {
    hasPlan: boolean;
    isTodayComplete: boolean;
    todayPagesRead: number;
    dailyTargetPages: number;
  };
  effectiveRiwayah: RiwayahId;
  effectiveRiwayahMeta: { shortAr: string; shortEn: string };
  appTheme?: AppTheme;
  onToggleAppTheme?: () => void;
  onOpenSurahPicker?: () => void;
  onOpenAyahSearch?: () => void;
  onOpenKhatmaPlanner?: () => void;
  onToggleFullScreen?: () => void;
  onToggleChromeHidden: () => void;
  setActiveDockSheet: React.Dispatch<React.SetStateAction<ActiveDockSheet>>;
  setQuickJumpTab: React.Dispatch<React.SetStateAction<'page' | 'juz'>>;
  onOpenShortcuts: () => void;
  onStepMushafPage: (delta: number) => void;
  pinchSizePreview: number | null;
  isUserInteracting: boolean;
  isEngineActive: boolean;
  onResumeAutoReading: () => void;
  autoScrollNotice: { reason: AutoScrollNoticeReason; page?: number } | null;
  onDismissNotice: () => void;
  onRetryPreload: () => void;
  onScrollToTop: () => void;
}

export const ReaderTopHeader: React.FC<ReaderTopHeaderProps> = ({
  glassHeaderClasses,
  isLightPaper,
  isChromeHidden,
  readerMode,
  mushafPageNumber,
  headerSurahNumber,
  headerSurahName,
  headerJuzNumber,
  resolveSurahTitle,
  wirdSummary,
  effectiveRiwayah,
  effectiveRiwayahMeta,
  appTheme,
  onToggleAppTheme,
  onOpenSurahPicker,
  onOpenAyahSearch,
  onOpenKhatmaPlanner,
  onToggleFullScreen,
  onToggleChromeHidden,
  setActiveDockSheet,
  setQuickJumpTab,
  onOpenShortcuts,
  onStepMushafPage,
  pinchSizePreview,
  isUserInteracting,
  isEngineActive,
  onResumeAutoReading,
  autoScrollNotice,
  onDismissNotice,
  onRetryPreload,
  onScrollToTop,
}) => {
  const { lang, dir, toggleLang, t } = useLanguage();

  return (
    <>
      <div
        className={`z-30 backdrop-blur-xl border-b transition-[opacity,transform] duration-200 will-change-transform ${glassHeaderClasses} ${
          isChromeHidden
            ? 'fixed top-0 inset-x-0 -translate-y-full opacity-0 pointer-events-none'
            : 'fixed top-0 inset-x-0 lg:sticky lg:top-0 lg:rounded-t-3xl lg:border lg:border-b-0 translate-y-0 opacity-100'
        }`}
      >
        {/* Ultra-Slim Row 1: Bayan Mobile Utility Strip */}
        <div
          className={`max-w-5xl mx-auto px-3 sm:px-5 pt-[max(0.25rem,env(safe-area-inset-top))] pb-1 min-h-9 flex items-center justify-between gap-2 text-[11px] border-b ${
            isLightPaper ? 'border-[#8A6418]/12' : 'border-[#D9B45A]/12'
          } ${!isChromeHidden ? 'lg:hidden' : ''}`}
        >
          <div className="flex items-center gap-1.5 min-w-0">
            <button
              type="button"
              onClick={() => setActiveDockSheet((s) => (s === 'more' ? 'none' : 'more'))}
              className="min-h-[34px] px-2 rounded-lg flex items-center gap-1 font-bold hover:bg-current/5 transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
              aria-label={t('أقسام بيان', 'Bayan sections')}
            >
              <span className="w-5 h-5 rounded-md bg-[#1F3A6E] text-[#D9B45A] flex items-center justify-center font-kufi text-xs">
                ب
              </span>
              <span>{t('الأقسام', 'Menu')}</span>
            </button>

            {onOpenKhatmaPlanner && (
              <button
                type="button"
                onClick={onOpenKhatmaPlanner}
                className={`min-h-[34px] px-2 rounded-lg font-semibold flex items-center gap-1 tabular-nums whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A] ${
                  wirdSummary.hasPlan && wirdSummary.isTodayComplete
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : isLightPaper
                    ? 'text-[#8A6418]'
                    : 'text-[#D9B45A]'
                }`}
              >
                <span>
                  {wirdSummary.hasPlan
                    ? t(
                        `الورد ${formatLocalizedDigits(wirdSummary.todayPagesRead, lang)}/${formatLocalizedDigits(wirdSummary.dailyTargetPages, lang)}`,
                        `Wird ${wirdSummary.todayPagesRead}/${wirdSummary.dailyTargetPages}`
                      )
                    : t('مخطط الورد', 'Daily Wird')}
                </span>
              </button>
            )}
            {effectiveRiwayah !== 'hafs' && (
              <button
                type="button"
                onClick={() => setActiveDockSheet('more')}
                className={`min-h-[34px] px-2 rounded-lg font-bold flex items-center gap-1 whitespace-nowrap cursor-pointer border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A] ${
                  isLightPaper
                    ? 'bg-[#EFE6D1] border-[#8A6418]/35 text-[#8A6418]'
                    : 'bg-[#172235] border-[#D9B45A]/35 text-[#D9B45A]'
                }`}
                title={t('تغيير الرواية القرآنية أو الخط', 'Switch Quran narration or font')}
              >
                <span>{lang === 'ar' ? effectiveRiwayahMeta.shortAr : effectiveRiwayahMeta.shortEn}</span>
              </button>
            )}
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={toggleLang}
              aria-label={t('Switch interface to English', 'التبديل إلى الواجهة العربية')}
              title={t('Switch to English', 'التبديل إلى العربية')}
              className="min-h-[34px] px-2 flex items-center justify-center gap-1 rounded-lg hover:bg-current/5 font-bold cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
            >
              <Languages className={`w-3.5 h-3.5 ${isLightPaper ? 'text-[#1F3A6E]' : 'text-[#D9B45A]'}`} />
              <span>{lang === 'ar' ? 'EN' : 'عربي'}</span>
            </button>
            {onOpenAyahSearch && (
              <button
                type="button"
                onClick={onOpenAyahSearch}
                aria-label={t('بحث في آيات القرآن', 'Search Quran Ayahs')}
                className="min-w-[36px] min-h-[34px] flex items-center justify-center rounded-lg hover:bg-current/5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
              >
                <Search className="w-3.5 h-3.5" />
              </button>
            )}
            {onToggleAppTheme && (
              <button
                type="button"
                onClick={onToggleAppTheme}
                aria-label={
                  appTheme === 'dark'
                    ? t('التبديل إلى الوضع النهاري', 'Switch to light mode')
                    : t('التبديل إلى الوضع الليلي', 'Switch to dark mode')
                }
                title={
                  appTheme === 'dark'
                    ? t('التبديل إلى الوضع النهاري', 'Switch to light mode')
                    : t('التبديل إلى الوضع الليلي', 'Switch to dark mode')
                }
                className="min-h-[34px] px-2 flex items-center justify-center gap-1 rounded-lg hover:bg-current/5 font-bold cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
              >
                {appTheme === 'dark' ? (
                  <Sun className="w-3.5 h-3.5 text-[#D9B45A]" />
                ) : (
                  <Moon className="w-3.5 h-3.5 text-[#1F3A6E]" />
                )}
                <span>{appTheme === 'dark' ? t('نهاري', 'Day') : t('ليلي', 'Night')}</span>
              </button>
            )}
          </div>
        </div>

        {/* Row 2: Authentic Framed Mushaf Header (Surah | Page | Juz) */}
        <div className="max-w-5xl mx-auto px-3 sm:px-5 h-12 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => onOpenSurahPicker?.()}
            className={`min-h-[40px] max-w-[36%] px-3 py-1 rounded-xl border font-kufi text-sm sm:text-base font-bold flex items-center gap-1.5 transition-colors cursor-pointer truncate focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A] ${
              isLightPaper
                ? 'bg-[#EFE6D1]/70 hover:bg-[#EFE6D1] border-[#8A6418]/35 text-[#1B1A17]'
                : 'bg-[#172235]/80 hover:bg-[#1F3A6E]/55 border-[#D9B45A]/35 text-[#F6EFDD]'
            }`}
            title={t('اختر سورة من الفهرس', 'Choose a Surah from the index')}
          >
            <span className="truncate">
              {t(`سورة ${headerSurahName}`, `Surah ${resolveSurahTitle(headerSurahNumber, headerSurahName)}`)}
            </span>
            <ChevronDown className="w-3.5 h-3.5 opacity-70 shrink-0" />
          </button>

          <div className="flex items-center gap-1 shrink-0">
            {readerMode === 'page' && (
              <button
                type="button"
                onClick={() => onStepMushafPage(-1)}
                disabled={mushafPageNumber <= 1}
                aria-label={t('الصفحة السابقة', 'Previous page')}
                title={t('الصفحة السابقة', 'Previous page')}
                className="hidden sm:flex min-w-[40px] min-h-[40px] items-center justify-center rounded-lg hover:bg-current/5 disabled:opacity-30 cursor-pointer disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
              >
                {dir === 'rtl' ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                setQuickJumpTab('page');
                setActiveDockSheet((s) => (s === 'quickjump' ? 'none' : 'quickjump'));
              }}
              className={`min-h-[40px] px-3 py-1 rounded-xl font-bold text-sm sm:text-base tabular-nums transition-colors cursor-pointer flex items-center gap-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A] ${
                isLightPaper
                  ? 'hover:bg-[#EFE6D1]/80 text-[#8A6418]'
                  : 'hover:bg-white/5 text-[#D9B45A]'
              }`}
              title={t('الانتقال السريع إلى صفحة أو جزء', 'Quick jump to a page or Juz')}
            >
              <span>
                {readerMode === 'page'
                  ? formatLocalizedDigits(mushafPageNumber, lang)
                  : t(`ص ${formatLocalizedDigits(mushafPageNumber, lang)}`, `P ${mushafPageNumber}`)}
              </span>
            </button>

            {readerMode === 'page' && (
              <button
                type="button"
                onClick={() => onStepMushafPage(1)}
                disabled={mushafPageNumber >= 604}
                aria-label={t('الصفحة التالية', 'Next page')}
                title={t('الصفحة التالية', 'Next page')}
                className="hidden sm:flex min-w-[40px] min-h-[40px] items-center justify-center rounded-lg hover:bg-current/5 disabled:opacity-30 cursor-pointer disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
              >
                {dir === 'rtl' ? <ChevronLeft className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
              </button>
            )}
          </div>

          <div className="flex items-center gap-1.5 max-w-[38%] shrink-0">
            <button
              type="button"
              onClick={() => {
                setQuickJumpTab('juz');
                setActiveDockSheet((s) => (s === 'quickjump' ? 'none' : 'quickjump'));
              }}
              className={`min-h-[40px] px-3 py-1 rounded-xl border font-kufi text-xs sm:text-sm font-bold flex items-center gap-1 transition-colors cursor-pointer truncate focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A] ${
                isLightPaper
                  ? 'bg-[#EFE6D1]/70 hover:bg-[#EFE6D1] border-[#8A6418]/35 text-[#1B1A17]'
                  : 'bg-[#172235]/80 hover:bg-[#1F3A6E]/55 border-[#D9B45A]/35 text-[#F6EFDD]'
              }`}
              title={t('تصفح الأجزاء الثلاثين', 'Browse all 30 Ajza')}
            >
              <span className="truncate">{getJuzLabel(headerJuzNumber, lang)}</span>
            </button>

            {effectiveRiwayah !== 'hafs' && (
              <button
                type="button"
                onClick={() => setActiveDockSheet('more')}
                className={`hidden lg:inline-flex min-h-[40px] px-2.5 py-1 rounded-xl border text-xs font-bold items-center gap-1 transition-colors cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A] ${
                  isLightPaper
                    ? 'bg-[#EFE6D1]/80 hover:bg-[#EFE6D1] border-[#8A6418]/35 text-[#8A6418]'
                    : 'bg-[#172235]/80 hover:bg-[#1F3A6E]/55 border-[#D9B45A]/35 text-[#D9B45A]'
                }`}
                title={t('تغيير الرواية القرآنية أو الخط', 'Switch Quran narration or font')}
              >
                <span>{lang === 'ar' ? effectiveRiwayahMeta.shortAr : effectiveRiwayahMeta.shortEn}</span>
              </button>
            )}

            <button
              type="button"
              onClick={onOpenShortcuts}
              aria-label={t('دليل اختصارات القراءة والإيماءات', 'Reader shortcuts & gestures guide')}
              title={t('اختصارات القراءة والإيماءات (?)', 'Reader shortcuts & gestures (?)')}
              className="hidden lg:flex min-w-[40px] min-h-[40px] items-center justify-center rounded-xl hover:bg-current/5 transition-colors cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
            >
              <Keyboard className="w-4 h-4 opacity-75" />
            </button>

            {onToggleFullScreen && (
              <button
                type="button"
                onClick={onToggleChromeHidden}
                aria-label={t('القراءة الصافية بملء الشاشة', 'Distraction-free fullscreen reading')}
                title={t('إخفاء القوائم للقراءة الصافية', 'Hide toolbars for pure reading')}
                className="hidden lg:flex min-w-[40px] min-h-[40px] items-center justify-center rounded-xl hover:bg-current/5 transition-colors cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
              >
                {isChromeHidden ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4 opacity-75" />}
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Floating Pinch Font-Size Feedback Pill */}
      {pinchSizePreview !== null && (
        <div className="fixed top-24 left-1/2 -translate-x-1/2 z-[60] px-3.5 py-1.5 rounded-full bg-[#1F3A6E] border border-[#D9B45A]/50 text-[#F6EFDD] text-xs font-bold tabular-nums shadow-xl pointer-events-none">
          {t(`حجم الخط: ${formatLocalizedDigits(pinchSizePreview, lang)}`, `Font size: ${pinchSizePreview}`)}
        </div>
      )}

      {/* Floating Manual Touch Override Pill (only during active auto-reading) */}
      {isUserInteracting && isEngineActive && (
        <div className="fixed top-24 left-1/2 -translate-x-1/2 z-[60] max-w-[calc(100vw-1.5rem)] py-1.5 px-3.5 rounded-full bg-[#10161f]/95 border border-[#648CD4]/55 shadow-2xl backdrop-blur-md flex items-center gap-2.5 text-xs animate-in fade-in slide-in-from-top-1 duration-150">
          <span className="text-[11px] text-[#F6EFDD] flex items-center gap-1.5 font-medium whitespace-nowrap">
            <Hand className="w-3.5 h-3.5 text-[#D9B45A] shrink-0" />
            <span>{t('تحكم يدوي باللمس · ستستأنف القراءة تلقائياً', 'Manual scroll · auto-reading will resume')}</span>
          </span>
          <button
            type="button"
            onClick={onResumeAutoReading}
            className="min-h-[36px] py-0.5 px-2.5 rounded-full bg-[#1F3A6E] hover:bg-[#2E5499] border border-[#648CD4]/50 text-[#F6EFDD] font-bold text-[10px] transition-all shadow-sm cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
          >
            {t('استئناف', 'Resume')}
          </button>
        </div>
      )}

      {/* Calm Auto-Scroll End / Offline Notice Pill */}
      {autoScrollNotice && !isEngineActive && (
        <div
          role="status"
          aria-live="polite"
          className="fixed top-24 left-1/2 -translate-x-1/2 z-[60] max-w-[calc(100vw-1.5rem)] py-1.5 px-3.5 rounded-full bg-[#10161f]/95 border border-[#D9B45A]/50 shadow-2xl backdrop-blur-md flex items-center gap-2 text-xs animate-in fade-in slide-in-from-top-1 duration-150"
        >
          <span className="text-[11px] text-[#F6EFDD] flex items-center gap-1.5 font-medium whitespace-nowrap">
            {autoScrollNotice.reason === 'offline-preload-failed' ? (
              <AlertCircle className="w-3.5 h-3.5 text-[#D9B45A] shrink-0" />
            ) : (
              <Check className="w-3.5 h-3.5 text-[#D9B45A] shrink-0" />
            )}
            <span>
              {autoScrollNotice.reason === 'offline-preload-failed'
                ? t(
                    `تعذّر تحميل الصفحة ${formatLocalizedDigits(autoScrollNotice.page ?? mushafPageNumber + 1, lang)} · تحقق من الاتصال`,
                    `Could not load page ${autoScrollNotice.page ?? mushafPageNumber + 1}`
                  )
                : autoScrollNotice.reason === 'end-of-mushaf'
                ? t('تقبّل الله · وصلت إلى ختام المصحف الشريف', 'Reached the end of the Mushaf')
                : autoScrollNotice.reason === 'end-of-surah'
                ? t('وصلت إلى نهاية السورة الكريمة', 'Reached the end of the Surah')
                : t('وصلت إلى نهاية الصفحة الحالية', 'Reached the end of this page')}
            </span>
          </span>
          {autoScrollNotice.reason === 'offline-preload-failed' ? (
            <button
              type="button"
              onClick={onRetryPreload}
              className="min-h-[32px] px-2.5 rounded-full bg-[#1F3A6E] hover:bg-[#2E5499] border border-[#648CD4]/50 text-[#F6EFDD] font-bold text-[10px] cursor-pointer whitespace-nowrap shrink-0 flex items-center gap-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
            >
              <RefreshCw className="w-3 h-3" />
              <span>{t('إعادة', 'Retry')}</span>
            </button>
          ) : autoScrollNotice.reason === 'manual-page-end' && mushafPageNumber < 604 ? (
            <button
              type="button"
              onClick={() => {
                onDismissNotice();
                onStepMushafPage(1);
              }}
              className="min-h-[32px] px-2.5 rounded-full bg-[#1F3A6E] hover:bg-[#2E5499] border border-[#648CD4]/50 text-[#F6EFDD] font-bold text-[10px] cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
            >
              {t('الصفحة التالية', 'Next page')}
            </button>
          ) : (
            <button
              type="button"
              onClick={onScrollToTop}
              className="min-h-[32px] px-2.5 rounded-full bg-[#1F3A6E] hover:bg-[#2E5499] border border-[#648CD4]/50 text-[#F6EFDD] font-bold text-[10px] cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
            >
              {t('للأعلى', 'Top')}
            </button>
          )}
          <button
            type="button"
            onClick={onDismissNotice}
            aria-label={t('إغلاق التنبيه', 'Dismiss notice')}
            className="min-w-[28px] min-h-[28px] rounded-full hover:bg-white/10 text-[#F6EFDD]/80 flex items-center justify-center cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </>
  );
};
