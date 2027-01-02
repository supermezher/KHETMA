import React from 'react';
import { Check, Copy, Heart, Share2, Trash2, Volume2 } from 'lucide-react';
import {
  TranslatedVerse,
  TranslationEdition,
  TranslationFavoriteEntry,
  getTranslationEditionById,
} from '../../data/translationsService';
import { formatLocalizedDigits, useLanguage } from '../../utils/i18n';
import { toArabicIndic } from '../khatma/KhatmaRing';
import { BayanRubElHizbBadge } from './TranslationOrnaments';
import type { ShareTranslatedVersePayload } from './VerseActionBar';

interface TranslationsFavoritesViewProps {
  favorites: TranslationFavoriteEntry[];
  copiedKey: string | null;
  onPlayAyah?: (surahNumber: number, ayahNumber: number) => void;
  onShareVerse?: (payload: ShareTranslatedVersePayload) => void;
  onCopyVerse: (
    verse: TranslatedVerse,
    edition?: TranslationEdition,
    surahNum?: number,
    surahNameAr?: string,
    surahNameEn?: string
  ) => void;
  onOpenSurah: (editionId: string, surahNumber: number) => void;
  onRemoveFavorite: (fav: TranslationFavoriteEntry) => void;
  onBackToReader: () => void;
}

export const TranslationsFavoritesView: React.FC<TranslationsFavoritesViewProps> = ({
  favorites,
  copiedKey,
  onPlayAyah,
  onShareVerse,
  onCopyVerse,
  onOpenSurah,
  onRemoveFavorite,
  onBackToReader,
}) => {
  const { lang, t } = useLanguage();

  return (
    <section
      id="translations-tabpanel-favorites"
      role="tabpanel"
      aria-labelledby="translations-subtab-favorites"
      className="space-y-4"
    >
      <div className="rounded-3xl bg-[#FBF7EE] dark:bg-[#151d29] border border-[#8A6418]/25 dark:border-[#D9B45A]/25 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold font-kufi text-[#1B1A17] dark:text-[#F6EFDD]">
            {t('الآيات المحفوظة في مفضلة الترجمات', 'Saved Translation Favorites')}
          </h2>
          <p className="text-xs text-[#5C5549] dark:text-slate-400 mt-0.5">
            {t(
              'جميع الآيات التي حفظتها بالسويدية أو الإنجليزية جاهزة للمراجعة والاستماع والمشاركة.',
              'All verses you saved in Swedish or English, ready to review, listen, and share.'
            )}
          </p>
        </div>
        <span className="text-xs font-bold text-[#8A6418] dark:text-[#D9B45A] tabular-nums">
          {t(
            `${toArabicIndic(favorites.length)} آية محفوظة`,
            `${favorites.length} saved verses`
          )}
        </span>
      </div>

      {favorites.length === 0 ? (
        <div className="rounded-3xl bg-[#FBF7EE] dark:bg-[#151d29] border border-[#8A6418]/25 dark:border-[#D9B45A]/25 p-12 text-center space-y-3">
          <Heart className="w-8 h-8 text-[#8A6418] dark:text-[#D9B45A] mx-auto opacity-75" />
          <p className="text-sm font-bold text-[#1B1A17] dark:text-[#F6EFDD]">
            {t('لا توجد آيات في المفضلة بعد', 'No saved verses yet')}
          </p>
          <p className="text-xs text-[#5C5549] dark:text-slate-400 max-w-md mx-auto">
            {t(
              'اضغط على أيقونة القلب بجانب أي آية أثناء القراءة لحفظها مع ترجمتها هنا للوصول السريع.',
              'Tap the heart icon next to any verse while reading to save it with its translation here.'
            )}
          </p>
          <button
            type="button"
            onClick={onBackToReader}
            className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#1F3A6E] hover:bg-[#2E5499] text-[#F6EFDD] font-bold text-xs cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
          >
            {t('العودة لقراءة السورة', 'Back to Surah Reader')}
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {favorites.map((fav) => {
            const isCopied = copiedKey === fav.key;
            const editionObj = getTranslationEditionById(fav.editionId);
            return (
              <article
                key={fav.key}
                className="rounded-2xl bg-[#FBF7EE] dark:bg-[#151d29] border border-[#8A6418]/25 dark:border-[#D9B45A]/25 p-4 sm:p-5 space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-[#8A6418]/15 dark:border-[#D9B45A]/15">
                  <div className="flex items-center gap-2 text-xs">
                    <BayanRubElHizbBadge
                      label={formatLocalizedDigits(fav.ayahNumber, lang)}
                      sizeClass="w-7 h-7 text-[11px]"
                    />
                    <span className="font-bold text-[#8A6418] dark:text-[#D9B45A] tabular-nums">
                      {lang === 'en' ? `Surah ${fav.englishName}` : `سورة ${fav.surahName}`}
                    </span>
                    <span aria-hidden="true" className="text-[#5C5549] dark:text-slate-500">·</span>
                    <span className="text-[#5C5549] dark:text-slate-400">
                      {lang === 'en' ? editionObj.nativeTitle : fav.editionTitle}
                    </span>
                  </div>

                  <div className="flex items-center flex-wrap gap-1.5">
                    {onPlayAyah && (
                      <button
                        type="button"
                        onClick={() => onPlayAyah(fav.surahNumber, fav.ayahNumber)}
                        className="min-h-[40px] px-3 py-1.5 rounded-xl bg-[#1F3A6E] hover:bg-[#2E5499] text-[#F6EFDD] text-xs font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
                      >
                        <Volume2 className="w-3.5 h-3.5 text-[#D9B45A]" />
                        <span>{t('استماع', 'Listen')}</span>
                      </button>
                    )}

                    {onShareVerse && (
                      <button
                        type="button"
                        onClick={() =>
                          onShareVerse({
                            surahNumber: fav.surahNumber,
                            surahName: fav.surahName,
                            verse: {
                              ayahNumber: fav.ayahNumber,
                              overallNumber: fav.overallNumber,
                              arabicText: fav.arabicText,
                              translationText: fav.translationText,
                            },
                            edition: editionObj,
                          })
                        }
                        className="min-h-[40px] px-2.5 py-1.5 rounded-xl border border-[#8A6418]/25 dark:border-[#D9B45A]/25 hover:bg-[#EFE6D1] dark:hover:bg-[#10161f] text-xs font-semibold text-[#1B1A17] dark:text-[#E9E3D3] flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
                      >
                        <Share2 className="w-3.5 h-3.5 text-[#8A6418] dark:text-[#D9B45A]" />
                        <span>{t('بطاقة', 'Card')}</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() =>
                        onCopyVerse(
                          {
                            ayahNumber: fav.ayahNumber,
                            arabicText: fav.arabicText,
                            translationText: fav.translationText,
                          },
                          editionObj,
                          fav.surahNumber,
                          fav.surahName,
                          fav.englishName
                        )
                      }
                      className="min-h-[40px] px-2.5 py-1.5 rounded-xl border border-[#8A6418]/25 dark:border-[#D9B45A]/25 hover:bg-[#EFE6D1] dark:hover:bg-[#10161f] text-xs font-semibold text-[#1B1A17] dark:text-[#E9E3D3] flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
                    >
                      {isCopied ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                          <span className="text-emerald-700 dark:text-emerald-300">
                            {t('تم النسخ', 'Copied')}
                          </span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5 text-[#8A6418] dark:text-[#D9B45A]" />
                          <span>{t('نسخ', 'Copy')}</span>
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => onOpenSurah(fav.editionId, fav.surahNumber)}
                      className="min-h-[40px] px-2.5 py-1.5 rounded-xl border border-[#8A6418]/25 dark:border-[#D9B45A]/25 hover:bg-[#EFE6D1] dark:hover:bg-[#10161f] text-xs font-semibold text-[#1B1A17] dark:text-[#E9E3D3] cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
                    >
                      {t('فتح السورة', 'Open Surah')}
                    </button>

                    <button
                      type="button"
                      onClick={() => onRemoveFavorite(fav)}
                      aria-label={t('حذف من المفضلة', 'Remove from favorites')}
                      className="min-h-[40px] min-w-[40px] rounded-xl border border-rose-500/25 hover:bg-rose-50 dark:hover:bg-rose-950/30 text-rose-600 dark:text-rose-400 flex items-center justify-center cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <p
                  dir="rtl"
                  lang="ar"
                  className="font-quran text-xl sm:text-2xl leading-[2.05] text-[#1B1A17] dark:text-[#F6EFDD] text-right"
                >
                  {fav.arabicText}{' '}
                  <span className="text-[#8A6418] dark:text-[#D9B45A] font-sans text-[0.72em] mx-1">
                    ﴿{toArabicIndic(fav.ayahNumber)}﴾
                  </span>
                </p>
                <p
                  dir={fav.dir}
                  className={`text-sm sm:text-base leading-relaxed text-[#2D2A24] dark:text-[#E9E3D3] ${
                    fav.dir === 'ltr' ? 'text-left' : 'text-right'
                  }`}
                >
                  {fav.translationText}
                </p>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
};
