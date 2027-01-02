import React from 'react';
import { Award, Bookmark, Check, Copy, PenLine, Share2, Volume2, X } from 'lucide-react';
import { Ayah } from '../../data/quranService';
import { copyTextToClipboard, formatAyahClipboardText } from '../../utils/phase2Helpers';
import { formatLocalizedDigits, useLanguage } from '../../utils/i18n';
import { ReaderMode } from './readerPrefs';

export interface QuickActionTarget {
  ayah: Ayah;
  surahNumber: number;
  surahName: string;
}

interface QuickActionSheetProps {
  dialogRef: React.RefObject<HTMLDivElement | null>;
  target: QuickActionTarget;
  isChromeHidden: boolean;
  isLightPaper: boolean;
  glassSheetClasses: string;
  bookmarksBySurah: Record<number, number>;
  copiedQuickAyahKey: string | null;
  setCopiedQuickAyahKey: React.Dispatch<React.SetStateAction<string | null>>;
  surahStartPage?: number;
  readerMode: ReaderMode;
  resolveSurahTitle: (surahNum: number, fallbackArabic: string) => string;
  onClose: () => void;
  onClearManualHighlight: () => void;
  onToggleBookmark: (ayahNumber: number, surahNumber: number) => void;
  onAyahAudioSelect?: (ayahNumber: number, surahNumber?: number) => void;
  onOpenTadabburModal: (ayah: Ayah, overrideSurahNumber?: number, overrideSurahName?: string) => void;
  onOpenShareModal?: (ayah: Ayah, overrideSurahNumber?: number, overrideSurahName?: string) => void;
  onOpenMemorization?: (context: {
    surahNumber: number;
    pageNumber: number;
    ayahNumber: number;
    readerMode: ReaderMode;
  }) => void;
}

export const QuickActionSheet: React.FC<QuickActionSheetProps> = ({
  dialogRef,
  target,
  isChromeHidden,
  isLightPaper,
  glassSheetClasses,
  bookmarksBySurah,
  copiedQuickAyahKey,
  setCopiedQuickAyahKey,
  surahStartPage,
  readerMode,
  resolveSurahTitle,
  onClose,
  onClearManualHighlight,
  onToggleBookmark,
  onAyahAudioSelect,
  onOpenTadabburModal,
  onOpenShareModal,
  onOpenMemorization,
}) => {
  const { lang, t } = useLanguage();
  const copyKey = `${target.surahNumber}:${target.ayah.numberInSurah}`;
  const isCopied = copiedQuickAyahKey === copyKey;
  const isBookmarked = bookmarksBySurah[target.surahNumber] === target.ayah.numberInSurah;

  return (
    <>
      <div
        className="fixed inset-0 z-40 bg-black/25 backdrop-blur-[1px]"
        onClick={onClose}
      />
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label={t(`خيارات الآية ${target.ayah.numberInSurah}`, `Ayah ${target.ayah.numberInSurah} options`)}
        className={`fixed left-1/2 -translate-x-1/2 z-50 w-[min(94vw,460px)] p-3.5 rounded-3xl border backdrop-blur-xl space-y-3 animate-in fade-in slide-in-from-bottom-2 duration-150 ${glassSheetClasses} ${
          isChromeHidden ? 'bottom-6' : 'dock-above-sheet overflow-y-auto'
        }`}
      >
        <div className="flex items-center justify-between gap-2 pb-2 border-b border-current/12">
          <div className="min-w-0">
            <div className={`text-xs font-bold tabular-nums ${isLightPaper ? 'text-[#8A6418]' : 'text-[#D9B45A]'}`}>
              {t(
                `سورة ${target.surahName} · الآية ${formatLocalizedDigits(target.ayah.numberInSurah, lang)}`,
                `${resolveSurahTitle(target.surahNumber, target.surahName)} · Ayah ${target.ayah.numberInSurah}`
              )}
            </div>
            <p dir="rtl" lang="ar" className="font-quran text-base truncate mt-0.5 text-right">
              {target.ayah.text}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('إغلاق شريط الآية', 'Close Ayah menu')}
            className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl hover:bg-current/5 cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs">
          {onAyahAudioSelect && (
            <button
              type="button"
              onClick={() => {
                onAyahAudioSelect(target.ayah.numberInSurah, target.surahNumber);
                onClearManualHighlight();
                onClose();
              }}
              className="min-h-[44px] py-2 px-2.5 rounded-xl bg-[#1F3A6E] hover:bg-[#2E5499] text-[#F6EFDD] font-bold flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
            >
              <Volume2 className="w-4 h-4 text-[#D9B45A] shrink-0" />
              <span>{t('استماع', 'Listen')}</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenTadabburModal(target.ayah, target.surahNumber, target.surahName);
            }}
            className="min-h-[44px] py-2 px-2.5 rounded-xl border border-current/20 hover:bg-current/5 font-bold flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
          >
            <PenLine className={`w-4 h-4 shrink-0 ${isLightPaper ? 'text-[#8A6418]' : 'text-[#D9B45A]'}`} />
            <span>{t('تفسير وتدبّر', 'Tafsir & Notes')}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              onToggleBookmark(target.ayah.numberInSurah, target.surahNumber);
            }}
            className={`min-h-[44px] py-2 px-2.5 rounded-xl border font-bold flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A] ${
              isBookmarked
                ? 'bg-[#D9B45A]/20 border-[#D9B45A] text-[#8A6418] dark:text-[#D9B45A]'
                : 'border-current/20 hover:bg-current/5'
            }`}
          >
            <Bookmark className={`w-4 h-4 shrink-0 ${isBookmarked ? 'fill-current' : ''}`} />
            <span>{isBookmarked ? t('محفوظة', 'Saved') : t('علامة وقف', 'Bookmark')}</span>
          </button>

          <button
            type="button"
            onClick={async () => {
              const title = t(
                `سورة ${target.surahName}`,
                `Surah ${resolveSurahTitle(target.surahNumber, target.surahName)}`
              );
              const text = formatAyahClipboardText({
                ayahText: target.ayah.text,
                surahTitle: title,
                ayahNumber: target.ayah.numberInSurah,
                isEnglish: lang === 'en',
              });
              const ok = await copyTextToClipboard(text);
              if (ok) {
                setCopiedQuickAyahKey(copyKey);
                setTimeout(() => {
                  setCopiedQuickAyahKey((prev) => (prev === copyKey ? null : prev));
                }, 2000);
              }
            }}
            className={`min-h-[44px] py-2 px-2.5 rounded-xl border font-bold flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A] ${
              isCopied
                ? 'bg-emerald-600/15 border-emerald-600/50 text-emerald-700 dark:text-emerald-300'
                : 'border-current/20 hover:bg-current/5'
            }`}
          >
            {isCopied ? (
              <Check className="w-4 h-4 shrink-0" />
            ) : (
              <Copy className={`w-4 h-4 shrink-0 ${isLightPaper ? 'text-[#8A6418]' : 'text-[#D9B45A]'}`} />
            )}
            <span>{isCopied ? t('تم النسخ', 'Copied') : t('نسخ الآية', 'Copy Ayah')}</span>
          </button>

          {onOpenShareModal && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenShareModal(target.ayah, target.surahNumber, target.surahName);
              }}
              className="min-h-[44px] py-2 px-2.5 rounded-xl border border-current/20 hover:bg-current/5 font-bold flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
            >
              <Share2 className={`w-4 h-4 shrink-0 ${isLightPaper ? 'text-[#8A6418]' : 'text-[#D9B45A]'}`} />
              <span>{t('بطاقة', 'Share')}</span>
            </button>
          )}

          {onOpenMemorization && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenMemorization({
                  surahNumber: target.surahNumber,
                  pageNumber: target.ayah.page || surahStartPage || 1,
                  ayahNumber: target.ayah.numberInSurah,
                  readerMode,
                });
              }}
              className="min-h-[44px] py-2 px-2.5 rounded-xl border border-current/20 hover:bg-current/5 font-bold flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
            >
              <Award className={`w-4 h-4 shrink-0 ${isLightPaper ? 'text-[#8A6418]' : 'text-[#D9B45A]'}`} />
              <span>{t('حفظ الآية', 'Memorize')}</span>
            </button>
          )}
        </div>
      </div>
    </>
  );
};
