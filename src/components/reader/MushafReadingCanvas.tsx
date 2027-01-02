import React from 'react';
import {
  AlertCircle,
  Check,
  ChevronLeft,
  ChevronRight,
  RefreshCw,
} from 'lucide-react';
import { Ayah, MushafPageData, SurahData } from '../../data/quranService';
import { getRevelationTypeLabel } from '../../data/quranMetadata';
import { copyTextWithoutZwjHandler } from '../../utils/tajweedParser';
import { KhatmaPlan, recordMushafPageReadInWird } from '../../utils/personalKhatma';
import { formatLocalizedDigits, getJuzLabel, useLanguage } from '../../utils/i18n';
import { groupPageAyahsBySurah } from '../../hooks/useMushafPageStream';
import { AyahSpan } from './AyahSpan';
import { ReaderMode } from './readerPrefs';

interface MushafReadingCanvasProps {
  containerRef: React.RefObject<HTMLDivElement | null>;
  ayahRefs: React.MutableRefObject<Record<string, HTMLElement | null>>;
  pageSectionRefs: React.MutableRefObject<Record<number, HTMLElement | null>>;
  isChromeHidden: boolean;
  isLightPaper: boolean;
  themeClasses: string;
  borderColor: string;
  readerMode: ReaderMode;
  setReaderMode: React.Dispatch<React.SetStateAction<ReaderMode>>;
  isDualPage: boolean;
  surahData: SurahData;
  activeAyahNumber: number;
  manualHighlight: { ayah: Ayah; surahNumber: number; surahName: string } | null;
  isManualHighlightMode: boolean;
  bookmarksBySurah: Record<number, number>;
  isPlayingAudio?: boolean;
  fontSize: number;
  lineHeightPx: number;
  ruledLinesStyle: React.CSSProperties;
  effectiveTajweedActive: boolean;
  computeActiveWordIndex: (ayah: Ayah, targetSurahNum: number) => number | undefined;
  onManualSelectAyah: (cleaned: Ayah, targetSurahNum: number, targetSurahName: string) => void;
  onTriggerAyahMenu: (cleaned: Ayah, targetSurahNum: number, targetSurahName: string) => void;
  onToggleBookmark: (ayahNum: number, targetSurahNum?: number) => void;

  // 604-page stream props
  mushafPageNumber: number;
  pageStream: MushafPageData[];
  isLoadingPage: boolean;
  pageError: string | null;
  onRetryLoadPage: () => void;
  autoAdvancePage: boolean;
  isPreloadingNextPage: boolean;
  failedPreloadPage: number | null;
  onRetryPreloadPage: () => void;
  onStepMushafPage: (delta: number) => void;
  personalWirdPlan: KhatmaPlan | null;
  isCurrentPageRecordedToday: boolean;

  // Gesture handlers
  onWheel: React.WheelEventHandler<HTMLDivElement>;
  onTouchStart: React.TouchEventHandler<HTMLDivElement>;
  onTouchMove: React.TouchEventHandler<HTMLDivElement>;
  onTouchEnd: React.TouchEventHandler<HTMLDivElement>;
  onScroll: React.UIEventHandler<HTMLDivElement>;
  onPointerDown: React.PointerEventHandler<HTMLDivElement>;
  onPointerUp: React.PointerEventHandler<HTMLDivElement>;
}

export const MushafReadingCanvas: React.FC<MushafReadingCanvasProps> = ({
  containerRef,
  ayahRefs,
  pageSectionRefs,
  isChromeHidden,
  isLightPaper,
  themeClasses,
  borderColor,
  readerMode,
  setReaderMode,
  isDualPage,
  surahData,
  activeAyahNumber,
  manualHighlight,
  isManualHighlightMode,
  bookmarksBySurah,
  isPlayingAudio,
  fontSize,
  lineHeightPx,
  ruledLinesStyle,
  effectiveTajweedActive,
  computeActiveWordIndex,
  onManualSelectAyah,
  onTriggerAyahMenu,
  onToggleBookmark,
  mushafPageNumber,
  pageStream,
  isLoadingPage,
  pageError,
  onRetryLoadPage,
  autoAdvancePage,
  isPreloadingNextPage,
  failedPreloadPage,
  onRetryPreloadPage,
  onStepMushafPage,
  personalWirdPlan,
  isCurrentPageRecordedToday,
  onWheel,
  onTouchStart,
  onTouchMove,
  onTouchEnd,
  onScroll,
  onPointerDown,
  onPointerUp,
}) => {
  const { lang, dir, t } = useLanguage();

  const midPoint = Math.ceil(surahData.ayahs.length / 2);
  const rightPageAyahs = isDualPage ? surahData.ayahs.slice(0, midPoint) : surahData.ayahs;
  const leftPageAyahs = isDualPage ? surahData.ayahs.slice(midPoint) : [];

  return (
    <div
      className={`relative flex-1 min-h-0 flex flex-col transition-colors duration-200 ${
        isChromeHidden
          ? 'rounded-none border-none h-full'
          : 'lg:rounded-b-3xl lg:border lg:border-t-0 lg:shadow-2xl'
      } ${themeClasses}`}
    >
      {/* Subtle Corner Ornaments */}
      <div
        className="hidden sm:block absolute bottom-3 right-3 w-6 h-6 border-b-2 border-r-2 opacity-35 pointer-events-none rounded-br-lg z-10"
        style={{ borderColor }}
      />
      <div
        className="hidden sm:block absolute bottom-3 left-3 w-6 h-6 border-b-2 border-l-2 opacity-35 pointer-events-none rounded-bl-lg z-10"
        style={{ borderColor }}
      />

      {/* Scrollable Mushaf Reading Canvas */}
      <div
        ref={containerRef}
        onWheel={onWheel}
        onTouchStart={onTouchStart}
        onTouchMove={onTouchMove}
        onTouchEnd={onTouchEnd}
        onTouchCancel={onTouchEnd}
        onScroll={onScroll}
        onPointerDown={onPointerDown}
        onPointerUp={onPointerUp}
        className={`relative flex-1 overflow-y-auto overscroll-contain touch-pan-y select-text ${
          isChromeHidden
            ? 'h-full px-3.5 sm:px-10 pt-8 pb-24 max-w-4xl mx-auto w-full'
            : 'pt-[5.6rem] mushaf-scroll-bottom-pad px-3.5 sm:px-8 lg:pt-6 lg:max-h-[78vh]'
        }`}
      >
        {readerMode === 'page' ? (
          /* ===================== 604-PAGE MEDINA MUSHAF VIEW ===================== */
          <div className="space-y-5 max-w-4xl mx-auto">
            {isLoadingPage ? (
              <div className="py-20 text-center flex flex-col items-center justify-center gap-3 font-sans">
                <div className="w-9 h-9 rounded-full border-2 border-[#D9B45A] border-t-transparent animate-spin" />
                <p className="text-xs opacity-80">
                  {t(
                    `جارٍ تحميل صفحة المصحف رقم ${formatLocalizedDigits(mushafPageNumber, lang)}…`,
                    `Loading Mus'haf page ${mushafPageNumber}…`
                  )}
                </p>
              </div>
            ) : pageError ? (
              <div className="py-12 text-center space-y-3 font-sans">
                <AlertCircle className="w-8 h-8 text-rose-400 mx-auto" />
                <p className="text-xs text-rose-400">{pageError}</p>
                <button
                  type="button"
                  onClick={onRetryLoadPage}
                  className="min-h-[40px] py-2 px-4 rounded-xl bg-[#1F3A6E] hover:bg-[#2E5499] text-[#F6EFDD] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>{t('إعادة المحاولة', 'Try Again')}</span>
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                {pageStream.map((pg, idx) => {
                  const groups = groupPageAyahsBySurah(pg.ayahs);
                  const prevPageLastAyah =
                    idx > 0
                      ? pageStream[idx - 1].ayahs[pageStream[idx - 1].ayahs.length - 1]
                      : null;
                  const isSameSurahFlow = Boolean(
                    prevPageLastAyah &&
                      groups[0] &&
                      prevPageLastAyah.surahNumber === groups[0].surahNumber
                  );

                  return (
                    <section
                      key={pg.pageNumber}
                      ref={(el) => {
                        pageSectionRefs.current[pg.pageNumber] = el;
                      }}
                      className="space-y-4"
                    >
                      {idx > 0 && (
                        <div
                          aria-label={t(
                            `بداية الصفحة ${formatLocalizedDigits(pg.pageNumber, lang)}`,
                            `Start of page ${pg.pageNumber}`
                          )}
                          className={`flex items-center gap-3 select-none font-sans ${
                            isSameSurahFlow ? 'my-1.5 opacity-45' : 'my-3 opacity-60'
                          }`}
                        >
                          <div className="flex-1 h-px bg-current/25" />
                          <span className="text-[10px] font-semibold tabular-nums">
                            {formatLocalizedDigits(pg.pageNumber, lang)}
                          </span>
                          <div className="flex-1 h-px bg-current/25" />
                        </div>
                      )}

                      {groups.map((group) => (
                        <div key={`${pg.pageNumber}-${group.surahNumber}`} className="space-y-3">
                          {group.startsAtAyahOne ? (
                            <div dir="rtl" lang="ar" className="text-center py-2">
                              <div
                                className={`inline-block px-7 py-2 rounded-2xl border shadow-inner ${
                                  isLightPaper
                                    ? 'bg-[#D9B45A]/15 border-[#8A6418]/45 text-[#1B1A17]'
                                    : 'bg-gradient-to-r from-[#1F3A6E]/35 via-[#D9B45A]/15 to-[#1F3A6E]/35 border-[#D9B45A]/45 text-[#F6EFDD]'
                                }`}
                              >
                                <h2 className="font-kufi text-xl sm:text-2xl font-bold">
                                  سُورَةُ {group.surahName}
                                </h2>
                              </div>
                              {group.bismillahPre && (
                                <p
                                  className={`mt-3 font-quran text-2xl sm:text-3xl leading-loose ${
                                    isLightPaper ? 'text-[#8A6418]' : 'text-[#D9B45A]'
                                  }`}
                                >
                                  بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ
                                </p>
                              )}
                            </div>
                          ) : null}

                          <div
                            dir="rtl"
                            lang="ar"
                            onCopy={copyTextWithoutZwjHandler}
                            className="text-right sm:text-justify font-quran select-text"
                            style={ruledLinesStyle}
                          >
                            {group.ayahs.map((ayah) => {
                              const isActive =
                                group.surahNumber === surahData.meta.number &&
                                activeAyahNumber === ayah.numberInSurah;
                              const isManualSelected =
                                manualHighlight?.surahNumber === group.surahNumber &&
                                manualHighlight?.ayah.numberInSurah === ayah.numberInSurah;
                              const savedBookmark = bookmarksBySurah[group.surahNumber] ?? null;
                              const isBookmarked = savedBookmark === ayah.numberInSurah;

                              return (
                                <AyahSpan
                                  key={`${group.surahNumber}:${ayah.numberInSurah}`}
                                  ayah={ayah}
                                  surahNumber={group.surahNumber}
                                  surahName={group.surahName}
                                  lang={lang}
                                  isActive={isActive}
                                  isManualSelected={isManualSelected}
                                  isManualHighlightMode={isManualHighlightMode}
                                  isBookmarked={isBookmarked}
                                  isPlayingAudio={isPlayingAudio}
                                  isLightPaper={isLightPaper}
                                  fontSize={fontSize}
                                  lineHeightPx={lineHeightPx}
                                  isTajweedActive={effectiveTajweedActive}
                                  activeWordIndex={computeActiveWordIndex(ayah, group.surahNumber)}
                                  onManualSelectAyah={onManualSelectAyah}
                                  onTriggerAyahMenu={onTriggerAyahMenu}
                                  onToggleBookmark={onToggleBookmark}
                                  setRef={(el) => {
                                    ayahRefs.current[`${group.surahNumber}:${ayah.numberInSurah}`] =
                                      el;
                                  }}
                                />
                              );
                            })}
                          </div>
                        </div>
                      ))}
                    </section>
                  );
                })}

                {autoAdvancePage && isPreloadingNextPage && (
                  <div className="py-3 flex items-center justify-center gap-2 text-[11px] opacity-60 font-sans">
                    <div className="w-3.5 h-3.5 rounded-full border-2 border-[#D9B45A] border-t-transparent animate-spin" />
                    <span>{t('جارٍ وصل الصفحة التالية…', 'Connecting next page…')}</span>
                  </div>
                )}

                {autoAdvancePage && failedPreloadPage !== null && (
                  <div className="py-3 flex items-center justify-center gap-2 text-xs font-sans">
                    <button
                      type="button"
                      onClick={onRetryPreloadPage}
                      className="min-h-[40px] py-1.5 px-3 rounded-xl bg-[#1F3A6E] hover:bg-[#2E5499] text-[#F6EFDD] font-bold inline-flex items-center gap-1.5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      <span>
                        {t(
                          `إعادة تحميل الصفحة ${formatLocalizedDigits(failedPreloadPage, lang)}`,
                          `Reload page ${failedPreloadPage}`
                        )}
                      </span>
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* Subtle Bottom Page Turn & Wird Bar (shown when continuous stream stops or at final page) */}
            {(!autoAdvancePage ||
              (pageStream[pageStream.length - 1]?.pageNumber ?? mushafPageNumber) >= 604) && (
              <div className="pt-4 border-t border-current/12 flex items-center justify-between gap-2 text-xs font-sans tabular-nums opacity-85">
                <button
                  type="button"
                  onClick={() => onStepMushafPage(-1)}
                  disabled={mushafPageNumber <= 1}
                  className="min-h-[40px] px-3 rounded-xl border border-current/20 flex items-center gap-1 disabled:opacity-30 hover:bg-current/5 cursor-pointer disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
                >
                  {dir === 'rtl' ? (
                    <ChevronRight className="w-4 h-4" />
                  ) : (
                    <ChevronLeft className="w-4 h-4" />
                  )}
                  <span>{t('السابقة', 'Previous')}</span>
                </button>

                <div className="flex items-center gap-2">
                  <span>
                    {t(
                      `صفحة ${formatLocalizedDigits(mushafPageNumber, lang)} / ٦٠٤`,
                      `Page ${mushafPageNumber} / 604`
                    )}
                  </span>
                  {personalWirdPlan && (
                    <button
                      type="button"
                      onClick={() => {
                        if (!isCurrentPageRecordedToday) {
                          recordMushafPageReadInWird(mushafPageNumber);
                        }
                      }}
                      disabled={isCurrentPageRecordedToday}
                      className={`min-h-[40px] px-2.5 rounded-lg border text-[11px] font-bold flex items-center gap-1 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A] ${
                        isCurrentPageRecordedToday
                          ? 'border-emerald-500/45 text-emerald-500 cursor-default'
                          : isLightPaper
                            ? 'border-[#8A6418]/40 text-[#8A6418] hover:bg-[#8A6418]/10'
                            : 'border-[#D9B45A]/40 text-[#D9B45A] hover:bg-[#D9B45A]/10'
                      }`}
                    >
                      {isCurrentPageRecordedToday ? (
                        <>
                          <Check className="w-3 h-3" />
                          <span>{t('في الورد', 'In Wird')}</span>
                        </>
                      ) : (
                        <span>{t('+ تسجيل للورد', '+ Log Wird')}</span>
                      )}
                    </button>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => onStepMushafPage(1)}
                  disabled={mushafPageNumber >= 604}
                  className="min-h-[40px] px-3 rounded-xl border border-current/20 flex items-center gap-1 disabled:opacity-30 hover:bg-current/5 cursor-pointer disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
                >
                  <span>{t('التالية', 'Next')}</span>
                  {dir === 'rtl' ? (
                    <ChevronLeft className="w-4 h-4" />
                  ) : (
                    <ChevronRight className="w-4 h-4" />
                  )}
                </button>
              </div>
            )}
          </div>
        ) : (
          /* ===================== FULL SURAH VIEW (SINGLE OR DUAL PAGE) ===================== */
          <div className="max-w-4xl mx-auto">
            <div className="relative text-center mb-6 sm:mb-7 pb-1">
              <div
                className={`inline-block relative px-6 sm:px-9 py-2.5 max-w-full rounded-2xl border shadow-inner ${
                  isLightPaper
                    ? 'bg-[#D9B45A]/15 border-[#8A6418]/45 text-[#1B1A17]'
                    : 'bg-gradient-to-r from-[#1F3A6E]/35 via-[#D9B45A]/15 to-[#1F3A6E]/35 border-[#D9B45A]/45 text-[#F6EFDD]'
                }`}
              >
                <h1
                  dir="rtl"
                  lang="ar"
                  className="font-kufi text-2xl sm:text-3xl font-bold tracking-wide"
                >
                  سُورَةُ {surahData.meta.name}
                </h1>
                <div className="flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1 mt-1 text-xs opacity-80 font-sans tabular-nums">
                  <span>{getRevelationTypeLabel(surahData.meta.revelationType, lang)}</span>
                  <span aria-hidden="true">·</span>
                  <span>
                    {formatLocalizedDigits(surahData.meta.numberOfAyahs, lang)} {t('آية', 'Ayahs')}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{getJuzLabel(surahData.meta.juzNumber, lang)}</span>
                </div>
              </div>

              {surahData.bismillahPre && (
                <div dir="rtl" lang="ar" className="mt-4 text-center">
                  <p
                    className={`font-quran text-2xl sm:text-3xl leading-loose ${
                      isLightPaper ? 'text-[#8A6418]' : 'text-[#D9B45A]'
                    }`}
                  >
                    بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ
                  </p>
                </div>
              )}
            </div>

            <div
              dir="rtl"
              className={
                isDualPage
                  ? 'grid grid-cols-1 md:grid-cols-2 gap-8 md:divide-x-2 md:divide-x-reverse divide-[#D9B45A]/25'
                  : ''
              }
            >
              <div
                dir="rtl"
                lang="ar"
                onCopy={copyTextWithoutZwjHandler}
                className={`text-right sm:text-justify font-quran select-text ${
                  isDualPage ? 'md:pl-6' : ''
                }`}
                style={ruledLinesStyle}
              >
                {rightPageAyahs.map((ayah) => {
                  const isActive = activeAyahNumber === ayah.numberInSurah;
                  const isManualSelected =
                    manualHighlight?.surahNumber === surahData.meta.number &&
                    manualHighlight?.ayah.numberInSurah === ayah.numberInSurah;
                  const isBookmarked =
                    bookmarksBySurah[surahData.meta.number] === ayah.numberInSurah;

                  return (
                    <AyahSpan
                      key={ayah.numberInSurah}
                      ayah={ayah}
                      surahNumber={surahData.meta.number}
                      surahName={surahData.meta.name}
                      lang={lang}
                      isActive={isActive}
                      isManualSelected={isManualSelected}
                      isManualHighlightMode={isManualHighlightMode}
                      isBookmarked={isBookmarked}
                      isPlayingAudio={isPlayingAudio}
                      isLightPaper={isLightPaper}
                      fontSize={fontSize}
                      lineHeightPx={lineHeightPx}
                      isTajweedActive={effectiveTajweedActive}
                      activeWordIndex={computeActiveWordIndex(ayah, surahData.meta.number)}
                      onManualSelectAyah={onManualSelectAyah}
                      onTriggerAyahMenu={onTriggerAyahMenu}
                      onToggleBookmark={onToggleBookmark}
                      setRef={(el) => {
                        ayahRefs.current[`${surahData.meta.number}:${ayah.numberInSurah}`] = el;
                      }}
                    />
                  );
                })}
              </div>

              {isDualPage && (
                <div
                  dir="rtl"
                  lang="ar"
                  onCopy={copyTextWithoutZwjHandler}
                  className="text-right sm:text-justify font-quran select-text md:pr-6"
                  style={ruledLinesStyle}
                >
                  {leftPageAyahs.map((ayah) => {
                    const isActive = activeAyahNumber === ayah.numberInSurah;
                    const isManualSelected =
                      manualHighlight?.surahNumber === surahData.meta.number &&
                      manualHighlight?.ayah.numberInSurah === ayah.numberInSurah;
                    const isBookmarked =
                      bookmarksBySurah[surahData.meta.number] === ayah.numberInSurah;

                    return (
                      <AyahSpan
                        key={ayah.numberInSurah}
                        ayah={ayah}
                        surahNumber={surahData.meta.number}
                        surahName={surahData.meta.name}
                        lang={lang}
                        isActive={isActive}
                        isManualSelected={isManualSelected}
                        isManualHighlightMode={isManualHighlightMode}
                        isBookmarked={isBookmarked}
                        isPlayingAudio={isPlayingAudio}
                        isLightPaper={isLightPaper}
                        fontSize={fontSize}
                        lineHeightPx={lineHeightPx}
                        isTajweedActive={effectiveTajweedActive}
                        activeWordIndex={computeActiveWordIndex(ayah, surahData.meta.number)}
                        onManualSelectAyah={onManualSelectAyah}
                        onTriggerAyahMenu={onTriggerAyahMenu}
                        onToggleBookmark={onToggleBookmark}
                        setRef={(el) => {
                          ayahRefs.current[`${surahData.meta.number}:${ayah.numberInSurah}`] = el;
                        }}
                      />
                    );
                  })}
                </div>
              )}
            </div>

            <div className="mt-10 pt-5 border-t border-current/15 opacity-75 flex flex-wrap items-center justify-between gap-2 text-xs font-sans tabular-nums">
              <span>{getJuzLabel(surahData.meta.juzNumber, lang)}</span>
              <span>
                {t('بيان · مصحف وقف لوجه الله تعالى', "Bayan · A Charitable Qur'an Endowment")}
              </span>
              <button
                type="button"
                onClick={() => setReaderMode('page')}
                className="min-h-[40px] px-2.5 rounded-lg underline hover:text-[#D9B45A] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
              >
                {t('عرض صفحات المصحف (٦٠٤)', "Switch to 604-Page Mus'haf")}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
