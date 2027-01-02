import React from 'react';
import { BookOpen, Check, Copy, Heart, Pause, Share2, Volume2 } from 'lucide-react';
import {
  TranslatedVerse,
  TranslationEdition,
  TranslationFavoriteEntry,
  isTranslationFavorited,
} from '../../data/translationsService';
import { useLanguage } from '../../utils/i18n';

export interface ShareTranslatedVersePayload {
  surahNumber: number;
  surahName: string;
  verse: TranslatedVerse;
  edition: TranslationEdition;
}

interface VerseActionBarProps {
  verse: TranslatedVerse;
  compact?: boolean;
  selectedSurahNumber: number;
  currentSurahName: string;
  currentEdition: TranslationEdition;
  favorites: TranslationFavoriteEntry[];
  copiedKey: string | null;
  isPlayingAudio: boolean;
  activeAudioSurahNumber?: number;
  activeAudioAyahNumber?: number;
  onPlayAyah?: (surahNumber: number, ayahNumber: number) => void;
  onPauseAudio?: () => void;
  onToggleFavorite: (verse: TranslatedVerse) => void;
  onShareVerse?: (payload: ShareTranslatedVersePayload) => void;
  onCopyVerse: (verse: TranslatedVerse) => void;
  onNavigateToAyah?: (surahNumber: number, ayahNumber: number) => void;
}

export const VerseActionBar: React.FC<VerseActionBarProps> = ({
  verse,
  compact = false,
  selectedSurahNumber,
  currentSurahName,
  currentEdition,
  favorites,
  copiedKey,
  isPlayingAudio,
  activeAudioSurahNumber,
  activeAudioAyahNumber,
  onPlayAyah,
  onPauseAudio,
  onToggleFavorite,
  onShareVerse,
  onCopyVerse,
  onNavigateToAyah,
}) => {
  const { t } = useLanguage();
  const isThisVersePlaying =
    isPlayingAudio &&
    activeAudioSurahNumber === selectedSurahNumber &&
    activeAudioAyahNumber === verse.ayahNumber;
  const isFav = isTranslationFavorited(
    favorites,
    currentEdition.id,
    selectedSurahNumber,
    verse.ayahNumber
  );
  const isCopied =
    copiedKey === `${currentEdition.id}:${selectedSurahNumber}:${verse.ayahNumber}`;

  return (
    <div className="flex items-center flex-wrap gap-1.5">
      {onPlayAyah && (
        <button
          type="button"
          onClick={() => {
            if (isThisVersePlaying && onPauseAudio) {
              onPauseAudio();
            } else {
              onPlayAyah(selectedSurahNumber, verse.ayahNumber);
            }
          }}
          aria-label={
            isThisVersePlaying
              ? t(`إيقاف تلاوة الآية ${verse.ayahNumber}`, `Pause verse ${verse.ayahNumber}`)
              : t(`استماع إلى الآية ${verse.ayahNumber}`, `Listen to verse ${verse.ayahNumber}`)
          }
          className={`min-h-[40px] px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A] ${
            isThisVersePlaying
              ? 'bg-[#D9B45A] text-[#1B1A17] shadow-sm'
              : 'bg-[#1F3A6E] hover:bg-[#2E5499] text-[#F6EFDD]'
          }`}
        >
          {isThisVersePlaying ? (
            <>
              <Pause className="w-3.5 h-3.5 shrink-0" />
              {!compact && <span>{t('إيقاف', 'Pause')}</span>}
            </>
          ) : (
            <>
              <Volume2 className="w-3.5 h-3.5 text-[#D9B45A] shrink-0" />
              {!compact && <span>{t('استماع', 'Listen')}</span>}
            </>
          )}
        </button>
      )}

      <button
        type="button"
        onClick={() => onToggleFavorite(verse)}
        aria-pressed={isFav}
        aria-label={
          isFav
            ? t(
                `إزالة الآية ${verse.ayahNumber} من المفضلة`,
                `Remove verse ${verse.ayahNumber} from favorites`
              )
            : t(
                `حفظ الآية ${verse.ayahNumber} في المفضلة`,
                `Save verse ${verse.ayahNumber} to favorites`
              )
        }
        className={`min-h-[40px] min-w-[40px] px-2.5 py-1.5 rounded-xl border text-xs font-semibold flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A] ${
          isFav
            ? 'bg-[#D9B45A]/15 border-[#8A6418] dark:border-[#D9B45A] text-[#8A6418] dark:text-[#D9B45A]'
            : 'border-[#8A6418]/25 dark:border-[#D9B45A]/25 hover:bg-[#EFE6D1] dark:hover:bg-[#10161f] text-[#1B1A17] dark:text-[#E9E3D3]'
        }`}
      >
        <Heart className={`w-3.5 h-3.5 shrink-0 ${isFav ? 'fill-current' : ''}`} />
        {!compact && (
          <span className="hidden sm:inline">
            {isFav ? t('محفوظة', 'Saved') : t('مفضلة', 'Favorite')}
          </span>
        )}
      </button>

      {onShareVerse && (
        <button
          type="button"
          onClick={() =>
            onShareVerse({
              surahNumber: selectedSurahNumber,
              surahName: currentSurahName,
              verse,
              edition: currentEdition,
            })
          }
          aria-label={t(
            `مشاركة بطاقة الآية ${verse.ayahNumber} مع الترجمة`,
            `Share verse ${verse.ayahNumber} card with translation`
          )}
          className="min-h-[40px] min-w-[40px] px-2.5 py-1.5 rounded-xl border border-[#8A6418]/25 dark:border-[#D9B45A]/25 hover:bg-[#EFE6D1] dark:hover:bg-[#10161f] text-xs font-semibold text-[#1B1A17] dark:text-[#E9E3D3] flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
        >
          <Share2 className="w-3.5 h-3.5 text-[#8A6418] dark:text-[#D9B45A] shrink-0" />
          {!compact && <span className="hidden sm:inline">{t('بطاقة', 'Card')}</span>}
        </button>
      )}

      <button
        type="button"
        onClick={() => onCopyVerse(verse)}
        aria-label={t(
          `نسخ الآية ${verse.ayahNumber} والترجمة`,
          `Copy verse ${verse.ayahNumber} and translation`
        )}
        className="min-h-[40px] min-w-[40px] px-2.5 py-1.5 rounded-xl border border-[#8A6418]/25 dark:border-[#D9B45A]/25 hover:bg-[#EFE6D1] dark:hover:bg-[#10161f] text-xs font-semibold text-[#1B1A17] dark:text-[#E9E3D3] flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
      >
        {isCopied ? (
          <>
            <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
            {!compact && (
              <span className="text-emerald-700 dark:text-emerald-300">
                {t('تم النسخ', 'Copied')}
              </span>
            )}
          </>
        ) : (
          <>
            <Copy className="w-3.5 h-3.5 text-[#8A6418] dark:text-[#D9B45A] shrink-0" />
            {!compact && <span className="hidden sm:inline">{t('نسخ', 'Copy')}</span>}
          </>
        )}
      </button>

      {onNavigateToAyah && !compact && (
        <button
          type="button"
          onClick={() => onNavigateToAyah(selectedSurahNumber, verse.ayahNumber)}
          aria-label={t(
            `فتح الآية ${verse.ayahNumber} في المصحف`,
            `Open verse ${verse.ayahNumber} in Mus'haf`
          )}
          className="min-h-[40px] px-2.5 py-1.5 rounded-xl border border-[#8A6418]/25 dark:border-[#D9B45A]/25 hover:bg-[#EFE6D1] dark:hover:bg-[#10161f] text-xs font-semibold text-[#1B1A17] dark:text-[#E9E3D3] flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
        >
          <BookOpen className="w-3.5 h-3.5 text-[#8A6418] dark:text-[#D9B45A] shrink-0" />
          <span className="hidden md:inline">{t('المصحف', "Mus'haf")}</span>
        </button>
      )}
    </div>
  );
};
