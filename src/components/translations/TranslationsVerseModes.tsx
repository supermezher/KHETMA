import React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { SURAHS_LIST, SurahMeta, getRevelationTypeLabel } from '../../data/quranMetadata';
import {
  TRANSLATION_EDITIONS,
  TranslatedSurahData,
  TranslatedVerse,
  TranslationDisplayMode,
  TranslationEdition,
  TranslationFavoriteEntry,
} from '../../data/translationsService';
import { formatLocalizedDigits, useLanguage } from '../../utils/i18n';
import { toArabicIndic } from '../khatma/KhatmaRing';
import {
  BayanCalligraphicDivider,
  BayanCornerFrame,
  BayanRubElHizbBadge,
} from './TranslationOrnaments';
import { ShareTranslatedVersePayload, VerseActionBar } from './VerseActionBar';

interface ComparisonVerseMap {
  edition: TranslationEdition;
  byAyah: Map<number, string>;
}

interface TranslationsVerseModesProps {
  data: TranslatedSurahData | null;
  currentSurahMeta: SurahMeta;
  currentEdition: TranslationEdition;
  selectedSurahNumber: number;
  displayMode: TranslationDisplayMode;
  fontSize: number;
  verseQuery: string;
  filteredVerses: TranslatedVerse[];
  comparisonVerseMaps: ComparisonVerseMap[];
  verseRefs: React.MutableRefObject<Record<number, HTMLElement | null>>;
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
  onSelectSurah: (num: number) => void;
}

export const TranslationsVerseModes: React.FC<TranslationsVerseModesProps> = ({
  data,
  currentSurahMeta,
  currentEdition,
  selectedSurahNumber,
  displayMode,
  fontSize,
  verseQuery,
  filteredVerses,
  comparisonVerseMaps,
  verseRefs,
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
  onSelectSurah,
}) => {
  const { lang, dir, t } = useLanguage();

  const renderActions = (verse: TranslatedVerse, compact = false) => (
    <VerseActionBar
      verse={verse}
      compact={compact}
      selectedSurahNumber={selectedSurahNumber}
      currentSurahName={currentSurahMeta.name}
      currentEdition={currentEdition}
      favorites={favorites}
      copiedKey={copiedKey}
      isPlayingAudio={isPlayingAudio}
      activeAudioSurahNumber={activeAudioSurahNumber}
      activeAudioAyahNumber={activeAudioAyahNumber}
      onPlayAyah={onPlayAyah}
      onPauseAudio={onPauseAudio}
      onToggleFavorite={onToggleFavorite}
      onShareVerse={onShareVerse}
      onCopyVerse={onCopyVerse}
      onNavigateToAyah={onNavigateToAyah}
    />
  );

  return (
    <div className="space-y-4">
      {/* Bayan Native Manuscript Surah Cartouche & Basmala (Full Day/Night Identity Parity) */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-b from-[#FBF7EE] via-[#F6EFDD] to-[#EFE6D1]/90 dark:from-[#142038] dark:via-[#151d29] dark:to-[#10161f] border border-[#8A6418]/40 dark:border-[#D9B45A]/40 text-[#1B1A17] dark:text-[#F6EFDD] shadow-sm p-1.5">
        <div className="relative rounded-[20px] border border-[#8A6418]/25 dark:border-[#D9B45A]/25 px-4 py-5 sm:px-7 sm:py-6 text-center space-y-3">
          <BayanCornerFrame className="text-[#8A6418]/35 dark:text-[#D9B45A]/35" />

          {/* Signature Bayan Mushaf Surah Cartouche (matches QuranReader.tsx) */}
          <div className="inline-block relative px-6 sm:px-10 py-2.5 max-w-full rounded-2xl border shadow-inner bg-[#D9B45A]/15 border-[#8A6418]/45 text-[#1B1A17] dark:bg-gradient-to-r dark:from-[#1F3A6E]/45 dark:via-[#D9B45A]/15 dark:to-[#1F3A6E]/45 dark:border-[#D9B45A]/45 dark:text-[#F6EFDD]">
            <div className="flex flex-col sm:flex-row items-center justify-center gap-1 sm:gap-3">
              <h2
                dir="rtl"
                lang="ar"
                className="font-kufi text-2xl sm:text-3xl font-bold tracking-wide"
              >
                سُورَةُ {currentSurahMeta.name}
              </h2>
              <span className="hidden sm:inline text-[#8A6418]/60 dark:text-[#D9B45A]/70">—</span>
              <span
                dir="ltr"
                className="text-base sm:text-xl font-semibold text-[#8A6418] dark:text-[#E8C97A]"
              >
                Surah {currentSurahMeta.englishName}
              </span>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1 mt-1.5 text-xs text-[#5C5549] dark:text-[#E9E3D3]/80 font-sans tabular-nums">
              <span>{currentSurahMeta.englishNameTranslation}</span>
              <span aria-hidden="true">·</span>
              <span>{getRevelationTypeLabel(currentSurahMeta.revelationType, lang)}</span>
              <span aria-hidden="true">·</span>
              <span>
                {lang === 'en'
                  ? `Verses 1–${currentSurahMeta.numberOfAyahs}`
                  : `الآيات ${toArabicIndic(1)}–${toArabicIndic(currentSurahMeta.numberOfAyahs)}`}
              </span>
              {displayMode !== 'compare' && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-semibold text-[#8A6418] dark:text-[#D9B45A]">
                    {lang === 'en'
                      ? `${currentEdition.translatorName} (Verified)`
                      : currentEdition.sourceLabel}
                  </span>
                </>
              )}
            </div>
          </div>

          {/* Opening Basmala Bar inside the Bayan Manuscript Frame */}
          {data?.bismillahPre && !verseQuery.trim() && (
            <div className="pt-1 space-y-1.5">
              <BayanCalligraphicDivider />
              {displayMode !== 'translation-only' && (
                <p
                  dir="rtl"
                  lang="ar"
                  className="font-quran text-2xl sm:text-3xl leading-relaxed text-[#8A6418] dark:text-[#D9B45A]"
                >
                  بِسْمِ ٱللَّهِ ٱلرَّحْمَـٰنِ ٱلرَّحِيمِ
                </p>
              )}
              <p
                dir={currentEdition.dir}
                className="text-xs sm:text-sm text-[#5C5549] dark:text-[#E9E3D3]/85 font-medium"
              >
                {displayMode === 'compare'
                  ? TRANSLATION_EDITIONS.map((e) => e.bismillahText).join(' · ')
                  : currentEdition.bismillahText}
              </p>
            </div>
          )}
        </div>
      </div>

      {filteredVerses.length === 0 ? (
        <div className="p-10 text-center rounded-2xl bg-[#FBF7EE] dark:bg-[#151d29] border border-[#8A6418]/25 dark:border-[#D9B45A]/20 text-xs text-[#5C5549] dark:text-slate-400">
          {t(
            `لم يتم العثور على آيات مطابقة لعبارة «${verseQuery}» في سورة ${currentSurahMeta.name}.`,
            `No verses match "${verseQuery}" in Surah ${currentSurahMeta.englishName}.`
          )}
        </div>
      ) : displayMode === 'split' ? (
        /* ===================== MODE 1: BAYAN TWO-PAGE MANUSCRIPT SPREAD ===================== */
        <div className="rounded-3xl bg-[#F6EFDD] dark:bg-[#10161f] border-2 border-[#8A6418]/35 dark:border-[#D9B45A]/30 p-1.5 sm:p-2 shadow-sm">
          <div className="rounded-[20px] overflow-hidden border border-[#8A6418]/25 dark:border-[#D9B45A]/20 bg-[#FBF7EE] dark:bg-[#151d29]">
            {/* Column Labels Header (RTL layout -> Arabic Right, Translation Left) */}
            <div
              dir="rtl"
              className="grid grid-cols-2 border-b border-[#8A6418]/25 dark:border-[#D9B45A]/25 bg-[#EFE6D1]/80 dark:bg-[#0b1018] text-[11px] sm:text-xs font-bold"
            >
              <div className="px-3 sm:px-5 py-2.5 border-e border-[#8A6418]/25 dark:border-[#D9B45A]/25 text-right font-kufi text-[#8A6418] dark:text-[#D9B45A]">
                {t('النص العربي · الرسم العثماني', 'Arabic Text · Uthmani Script')}
              </div>
              <div
                dir={currentEdition.dir}
                className={`px-3 sm:px-5 py-2.5 text-[#1F3A6E] dark:text-[#E8C97A] truncate ${
                  currentEdition.dir === 'ltr' ? 'text-left' : 'text-right'
                }`}
              >
                {currentEdition.nativeTitle}
              </div>
            </div>

            {/* Split Verse Rows with Manuscript Spine */}
            <div className="divide-y divide-[#8A6418]/20 dark:divide-[#D9B45A]/15">
              {filteredVerses.map((verse) => {
                const isThisVersePlaying =
                  isPlayingAudio &&
                  activeAudioSurahNumber === selectedSurahNumber &&
                  activeAudioAyahNumber === verse.ayahNumber;

                return (
                  <article
                    key={verse.ayahNumber}
                    ref={(el) => {
                      verseRefs.current[verse.ayahNumber] = el;
                    }}
                    className={`transition-colors ${
                      isThisVersePlaying
                        ? 'bg-[#D9B45A]/15 dark:bg-[#1F3A6E]/35'
                        : 'hover:bg-[#EFE6D1]/35 dark:hover:bg-[#10161f]/60'
                    }`}
                  >
                    {/* Side-by-Side Columns: Arabic Right | Translation Left */}
                    <div dir="rtl" className="grid grid-cols-2 items-stretch">
                      {/* Right Column: Pure Arabic Uthmani Text */}
                      <div
                        dir="rtl"
                        lang="ar"
                        className="px-3 py-3.5 sm:px-5 sm:py-4 border-e border-[#8A6418]/20 dark:border-[#D9B45A]/20 flex flex-col justify-between gap-2 min-w-0"
                      >
                        <p
                          style={{
                            fontSize: `clamp(16px, 4.1vw, ${Math.round(fontSize * 1.38)}px)`,
                          }}
                          className="font-quran leading-[2.0] text-[#1B1A17] dark:text-[#F6EFDD] text-right"
                        >
                          {verse.arabicText}{' '}
                          <span className="text-[#8A6418] dark:text-[#D9B45A] font-sans text-[0.72em] mx-0.5 whitespace-nowrap">
                            ﴿{toArabicIndic(verse.ayahNumber)}﴾
                          </span>
                        </p>
                      </div>

                      {/* Left Column: Translation Text */}
                      <div
                        dir={currentEdition.dir}
                        lang={currentEdition.langCode}
                        className="px-3 py-3.5 sm:px-5 sm:py-4 flex flex-col justify-between gap-2 min-w-0"
                      >
                        <p
                          style={{
                            fontSize: `clamp(13px, 3.25vw, ${fontSize}px)`,
                          }}
                          className={`leading-[1.7] text-[#2D2A24] dark:text-[#E9E3D3] ${
                            currentEdition.dir === 'ltr' ? 'text-left' : 'text-right'
                          }`}
                        >
                          <span className="font-bold text-[#8A6418] dark:text-[#D9B45A] me-1.5 tabular-nums">
                            {verse.ayahNumber}.
                          </span>
                          {verse.translationText}
                        </p>
                      </div>
                    </div>

                    {/* Quiet Action Bar on Row Footer */}
                    <div className="px-3 sm:px-5 py-2 bg-[#EFE6D1]/40 dark:bg-[#0b1018]/65 border-t border-[#8A6418]/15 dark:border-[#D9B45A]/15 flex items-center justify-between gap-2">
                      <span className="text-[11px] font-semibold text-[#5C5549] dark:text-slate-400 tabular-nums">
                        {t(
                          `الآية ${toArabicIndic(verse.ayahNumber)}`,
                          `Ayah ${verse.ayahNumber}`
                        )}
                        {typeof verse.page === 'number' && verse.page > 0
                          ? ` · ${t('ص', 'p.')} ${formatLocalizedDigits(verse.page, lang)}`
                          : ''}
                      </span>
                      {renderActions(verse, true)}
                    </div>
                  </article>
                );
              })}
            </div>
          </div>
        </div>
      ) : displayMode === 'compare' ? (
        /* ===================== MODE 3: MULTI-LANGUAGE COMPARISON ===================== */
        <div className="space-y-3">
          {filteredVerses.map((verse) => {
            const isThisVersePlaying =
              isPlayingAudio &&
              activeAudioSurahNumber === selectedSurahNumber &&
              activeAudioAyahNumber === verse.ayahNumber;

            return (
              <article
                key={verse.ayahNumber}
                ref={(el) => {
                  verseRefs.current[verse.ayahNumber] = el;
                }}
                className={`rounded-2xl border p-4 sm:p-5 space-y-4 transition-colors ${
                  isThisVersePlaying
                    ? 'bg-[#EFE6D1]/85 dark:bg-[#1F3A6E]/35 border-[#8A6418] dark:border-[#D9B45A] shadow-md'
                    : 'bg-[#FBF7EE] dark:bg-[#151d29] border-[#8A6418]/25 dark:border-[#D9B45A]/25'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-[#8A6418]/15 dark:border-[#D9B45A]/15">
                  <div className="flex items-center gap-2">
                    <BayanRubElHizbBadge
                      label={formatLocalizedDigits(verse.ayahNumber, lang)}
                      active={isThisVersePlaying}
                      sizeClass="w-7 h-7 text-[11px]"
                    />
                    <span className="text-xs font-bold text-[#8A6418] dark:text-[#D9B45A] tabular-nums">
                      {lang === 'en'
                        ? `Surah ${currentSurahMeta.englishName}`
                        : `سورة ${currentSurahMeta.name}`}
                    </span>
                  </div>
                  {renderActions(verse)}
                </div>

                <p
                  dir="rtl"
                  lang="ar"
                  style={{ fontSize: `${Math.round(fontSize * 1.4)}px` }}
                  className="font-quran leading-[2.05] text-[#1B1A17] dark:text-[#F6EFDD] text-right"
                >
                  {verse.arabicText}{' '}
                  <span className="text-[#8A6418] dark:text-[#D9B45A] font-sans text-[0.72em] mx-1">
                    ﴿{toArabicIndic(verse.ayahNumber)}﴾
                  </span>
                </p>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2 border-t border-[#8A6418]/15 dark:border-[#D9B45A]/15">
                  {comparisonVerseMaps.map((entry) => {
                    const trText = entry.byAyah.get(verse.ayahNumber) || '';
                    return (
                      <div
                        key={entry.edition.id}
                        dir={entry.edition.dir}
                        lang={entry.edition.langCode}
                        className="rounded-xl bg-[#F6EFDD]/65 dark:bg-[#0b1018]/80 border border-[#8A6418]/20 dark:border-[#D9B45A]/20 p-3.5 space-y-1.5"
                      >
                        <div
                          className={`text-[11px] font-bold text-[#1F3A6E] dark:text-[#D9B45A] ${
                            entry.edition.dir === 'ltr' ? 'text-left' : 'text-right'
                          }`}
                        >
                          {entry.edition.nativeTitle}
                        </div>
                        <p
                          style={{ fontSize: `${fontSize}px` }}
                          className={`leading-[1.7] text-[#2D2A24] dark:text-[#E9E3D3] ${
                            entry.edition.dir === 'ltr' ? 'text-left' : 'text-right'
                          }`}
                        >
                          {trText}
                        </p>
                      </div>
                    );
                  })}
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        /* ===================== MODES 2 & 4: STACKED BILINGUAL OR TRANSLATION ONLY ===================== */
        <div className="space-y-3">
          {filteredVerses.map((verse) => {
            const isThisVersePlaying =
              isPlayingAudio &&
              activeAudioSurahNumber === selectedSurahNumber &&
              activeAudioAyahNumber === verse.ayahNumber;

            return (
              <article
                key={verse.ayahNumber}
                ref={(el) => {
                  verseRefs.current[verse.ayahNumber] = el;
                }}
                className={`rounded-2xl border p-4 sm:p-5 transition-all space-y-3.5 ${
                  isThisVersePlaying
                    ? 'bg-[#EFE6D1]/85 dark:bg-[#1F3A6E]/35 border-[#8A6418] dark:border-[#D9B45A] shadow-md'
                    : 'bg-[#FBF7EE] dark:bg-[#151d29] border-[#8A6418]/25 dark:border-[#D9B45A]/25'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-[#8A6418]/15 dark:border-[#D9B45A]/15">
                  <div className="flex items-center gap-2 text-xs tabular-nums">
                    <BayanRubElHizbBadge
                      label={formatLocalizedDigits(verse.ayahNumber, lang)}
                      active={isThisVersePlaying}
                      sizeClass="w-7 h-7 text-[11px]"
                    />
                    <span className="font-bold text-[#8A6418] dark:text-[#D9B45A]">
                      {formatLocalizedDigits(selectedSurahNumber, lang)}:
                      {formatLocalizedDigits(verse.ayahNumber, lang)}
                    </span>
                    {typeof verse.page === 'number' && verse.page > 0 && (
                      <span className="text-[#5C5549] dark:text-slate-400">
                        · {t('ص', 'p.')} {formatLocalizedDigits(verse.page, lang)}
                      </span>
                    )}
                  </div>
                  {renderActions(verse)}
                </div>

                {displayMode === 'bilingual' && (
                  <p
                    dir="rtl"
                    lang="ar"
                    style={{ fontSize: `${Math.round(fontSize * 1.42)}px` }}
                    className="font-quran leading-[2.05] text-[#1B1A17] dark:text-[#F6EFDD] text-right"
                  >
                    {verse.arabicText}{' '}
                    <span className="text-[#8A6418] dark:text-[#D9B45A] font-sans text-[0.72em] mx-1">
                      ﴿{toArabicIndic(verse.ayahNumber)}﴾
                    </span>
                  </p>
                )}

                <p
                  dir={currentEdition.dir}
                  lang={currentEdition.langCode}
                  style={{ fontSize: `${fontSize}px` }}
                  className={`leading-[1.75] ${
                    currentEdition.dir === 'ltr' ? 'text-left' : 'text-right'
                  } text-[#2D2A24] dark:text-[#E9E3D3] font-normal`}
                >
                  {displayMode === 'translation-only' && (
                    <span className="font-bold text-[#8A6418] dark:text-[#D9B45A] me-2 tabular-nums">
                      {verse.ayahNumber}.
                    </span>
                  )}
                  {verse.translationText}
                </p>
              </article>
            );
          })}
        </div>
      )}

      {/* Footer Surah Navigation */}
      <div className="flex items-center justify-between gap-3 pt-2">
        <button
          type="button"
          disabled={selectedSurahNumber <= 1}
          onClick={() => onSelectSurah(selectedSurahNumber - 1)}
          className="min-h-[44px] px-4 py-2.5 rounded-2xl bg-[#FBF7EE] dark:bg-[#151d29] border border-[#8A6418]/30 dark:border-[#D9B45A]/25 hover:border-[#8A6418] dark:hover:border-[#D9B45A] text-xs font-bold text-[#1B1A17] dark:text-[#F6EFDD] flex items-center gap-2 disabled:opacity-40 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
        >
          {dir === 'rtl' ? (
            <ChevronRight className="w-4 h-4 text-[#8A6418] dark:text-[#D9B45A]" />
          ) : (
            <ChevronLeft className="w-4 h-4 text-[#8A6418] dark:text-[#D9B45A]" />
          )}
          <span>
            {selectedSurahNumber > 1
              ? lang === 'en'
                ? `Prev: ${SURAHS_LIST[selectedSurahNumber - 2].englishName}`
                : `السابقة: ${SURAHS_LIST[selectedSurahNumber - 2].name}`
              : t('بداية المصحف', "Start of Mus'haf")}
          </span>
        </button>

        <button
          type="button"
          disabled={selectedSurahNumber >= 114}
          onClick={() => onSelectSurah(selectedSurahNumber + 1)}
          className="min-h-[44px] px-4 py-2.5 rounded-2xl bg-[#1F3A6E] hover:bg-[#2E5499] text-[#F6EFDD] text-xs font-bold flex items-center gap-2 disabled:opacity-40 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
        >
          <span>
            {selectedSurahNumber < 114
              ? lang === 'en'
                ? `Next: ${SURAHS_LIST[selectedSurahNumber].englishName}`
                : `التالية: ${SURAHS_LIST[selectedSurahNumber].name}`
              : t('ختام المصحف', "End of Mus'haf")}
          </span>
          {dir === 'rtl' ? (
            <ChevronLeft className="w-4 h-4 text-[#D9B45A]" />
          ) : (
            <ChevronRight className="w-4 h-4 text-[#D9B45A]" />
          )}
        </button>
      </div>
    </div>
  );
};
