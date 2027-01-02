import React from 'react';
import { Bookmark, Compass, PenLine, X } from 'lucide-react';
import { Ayah } from '../../data/quranService';
import { SavedBookmarkEntry } from '../../utils/bookmarksStore';
import { LastReadingPosition } from '../../utils/appTheme';
import { formatLocalizedDigits, useLanguage } from '../../utils/i18n';

interface BookmarksSheetProps {
  dialogRef: React.RefObject<HTMLDivElement | null>;
  glassSheetClasses: string;
  isLightPaper: boolean;
  activeAyahContext: {
    ayah: Ayah | null | undefined;
    surahNumber: number;
    surahName: string;
  };
  currentBookmarkOnActive: boolean;
  savedResumePos?: LastReadingPosition | null;
  allBookmarksList: SavedBookmarkEntry[];
  resolveSurahTitle: (surahNum: number, fallbackArabic: string) => string;
  handleToggleBookmark: (ayahNumber: number, surahNumber: number) => void;
  onNavigateToAyah?: (surahNumber: number, ayahNumber: number) => void;
  onNavigateView?: (
    view: 'mushaf' | 'memorization' | 'kids' | 'translations' | 'ruqyah' | 'mood' | 'analytics' | 'khatma' | 'tajweed' | 'journal'
  ) => void;
  onClose: () => void;
}

export const BookmarksSheet: React.FC<BookmarksSheetProps> = ({
  dialogRef,
  glassSheetClasses,
  isLightPaper,
  activeAyahContext,
  currentBookmarkOnActive,
  savedResumePos,
  allBookmarksList,
  resolveSurahTitle,
  handleToggleBookmark,
  onNavigateToAyah,
  onNavigateView,
  onClose,
}) => {
  const { lang, t } = useLanguage();

  return (
    <div
      ref={dialogRef}
      role="dialog"
      aria-modal="true"
      aria-label={t('المراجع وعلامات الوقف', 'Bookmarks & Resume')}
      className={`fixed dock-above-sheet left-1/2 -translate-x-1/2 z-[45] w-[min(94vw,520px)] overflow-y-auto rounded-3xl border backdrop-blur-xl p-4 space-y-3.5 animate-in fade-in slide-in-from-bottom-2 duration-150 ${glassSheetClasses}`}
    >
      <div className="flex items-center justify-between pb-2 border-b border-current/12">
        <div className="flex items-center gap-2 font-bold text-xs">
          <Bookmark className={`w-4 h-4 ${isLightPaper ? 'text-[#8A6418]' : 'text-[#D9B45A]'}`} />
          <span>{t('المراجع وعلامات الوقف', 'Bookmarks & Resume')}</span>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label={t('إغلاق المراجع', 'Close bookmarks')}
          className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl hover:bg-current/5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Toggle Bookmark on Active Ayah */}
      {activeAyahContext.ayah && (
        <button
          type="button"
          onClick={() =>
            handleToggleBookmark(activeAyahContext.ayah!.numberInSurah, activeAyahContext.surahNumber)
          }
          className={`w-full min-h-[44px] px-3.5 py-2.5 rounded-2xl border text-xs font-bold flex items-center justify-between cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A] ${
            currentBookmarkOnActive
              ? 'bg-[#D9B45A]/20 border-[#D9B45A]/60 text-[#8A6418] dark:text-[#D9B45A]'
              : 'bg-[#1F3A6E] border-[#648CD4]/40 text-[#F6EFDD]'
          }`}
        >
          <span className="flex items-center gap-2">
            <Bookmark className={`w-4 h-4 ${currentBookmarkOnActive ? 'fill-current' : ''}`} />
            <span>
              {currentBookmarkOnActive
                ? t(
                    `إزالة العلامة عن سورة ${activeAyahContext.surahName} (${formatLocalizedDigits(activeAyahContext.ayah.numberInSurah, lang)})`,
                    `Remove bookmark on ${resolveSurahTitle(activeAyahContext.surahNumber, activeAyahContext.surahName)} (${activeAyahContext.ayah.numberInSurah})`
                  )
                : t(
                    `حفظ علامة وقف عند سورة ${activeAyahContext.surahName} (${formatLocalizedDigits(activeAyahContext.ayah.numberInSurah, lang)})`,
                    `Bookmark ${resolveSurahTitle(activeAyahContext.surahNumber, activeAyahContext.surahName)} (${activeAyahContext.ayah.numberInSurah})`
                  )}
            </span>
          </span>
        </button>
      )}

      {/* Resume Position */}
      {savedResumePos && (
        <button
          type="button"
          onClick={() => {
            onClose();
            onNavigateToAyah?.(savedResumePos.surahNumber, savedResumePos.ayahNumber);
          }}
          className="w-full min-h-[44px] px-3.5 py-2.5 rounded-2xl border border-current/15 hover:bg-current/5 text-xs flex items-center justify-between cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
        >
          <span className="flex items-center gap-2 font-bold">
            <Compass className={`w-4 h-4 ${isLightPaper ? 'text-[#1F3A6E]' : 'text-[#D9B45A]'}`} />
            <span>
              {t(
                `أكمل من حيث توقفت: سورة ${savedResumePos.surahName}`,
                `Resume: ${resolveSurahTitle(savedResumePos.surahNumber, savedResumePos.surahName)}`
              )}
            </span>
          </span>
          <span className="tabular-nums opacity-75">
            {t(`آية ${formatLocalizedDigits(savedResumePos.ayahNumber, lang)}`, `Ayah ${savedResumePos.ayahNumber}`)}
          </span>
        </button>
      )}

      {/* Saved Bookmarks List */}
      <div className="space-y-2">
        <div className="text-[11px] font-bold opacity-70">
          {t(
            `العلامات المحفوظة (${formatLocalizedDigits(allBookmarksList.length, lang)})`,
            `Saved Bookmarks (${allBookmarksList.length})`
          )}
        </div>
        {allBookmarksList.length === 0 ? (
          <p className="text-xs opacity-65 py-4 text-center">
            {t(
              'لا توجد علامات وقف محفوظة بعد. اضغط مطولاً على أي آية أو انقر رمزها ﴿١﴾ لحفظ علامة.',
              'No bookmarks saved yet. Long-press any Ayah or tap its verse marker ﴿١﴾ to save one.'
            )}
          </p>
        ) : (
          <div className="space-y-1.5 max-h-48 overflow-y-auto">
            {allBookmarksList.map((b) => (
              <button
                key={`${b.surahNumber}:${b.ayahNumber}`}
                type="button"
                onClick={() => {
                  onClose();
                  onNavigateToAyah?.(b.surahNumber, b.ayahNumber);
                }}
                className="w-full min-h-[44px] p-2.5 rounded-xl border border-current/15 hover:bg-current/5 text-start flex items-center justify-between gap-2 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
              >
                <div className="min-w-0">
                  <div className="text-xs font-bold">
                    {t(
                      `سورة ${b.surahName} · آية ${formatLocalizedDigits(b.ayahNumber, lang)}`,
                      `${resolveSurahTitle(b.surahNumber, b.surahName)} · Ayah ${b.ayahNumber}`
                    )}
                  </div>
                  {b.ayahSnippet && (
                    <p dir="rtl" lang="ar" className="font-quran text-sm opacity-75 truncate text-right">
                      {b.ayahSnippet}
                    </p>
                  )}
                </div>
                {b.page && (
                  <span className="text-[11px] opacity-70 tabular-nums shrink-0">
                    {t(`ص ${formatLocalizedDigits(b.page, lang)}`, `P ${b.page}`)}
                  </span>
                )}
              </button>
            ))}
          </div>
        )}
      </div>

      {onNavigateView && (
        <button
          type="button"
          onClick={() => {
            onClose();
            onNavigateView('journal');
          }}
          className="w-full min-h-[40px] rounded-xl border border-current/15 hover:bg-current/5 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
        >
          <PenLine className="w-3.5 h-3.5" />
          <span>{t('فتح مفكرتي والعلامات', 'Open Notes & Bookmarks')}</span>
        </button>
      )}
    </div>
  );
};
