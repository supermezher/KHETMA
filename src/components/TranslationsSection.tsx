import React from 'react';
import {
  AlertCircle,
  BookOpen,
  Columns,
  Globe,
  Layers,
  List,
  Minus,
  Plus,
  RefreshCw,
  Search,
  X,
} from 'lucide-react';
import { formatLocalizedDigits, useLanguage } from '../utils/i18n';
import {
  MAX_TRANSLATION_FONT_SIZE,
  MIN_TRANSLATION_FONT_SIZE,
  clampTranslationFontSize,
} from '../data/translationsService';
import { useTranslationsSection } from '../hooks/useTranslationsSection';
import { TranslationsHero } from './translations/TranslationsHero';
import { TranslationsFavoritesView } from './translations/TranslationsFavoritesView';
import {
  TranslationsMobileSurahDrawer,
  TranslationsSurahSidebar,
} from './translations/TranslationsSurahIndex';
import { TranslationsVerseModes } from './translations/TranslationsVerseModes';
import type { ShareTranslatedVersePayload } from './translations/VerseActionBar';

export type { ShareTranslatedVersePayload };

interface TranslationsSectionProps {
  initialSurahNumber?: number;
  activeAudioSurahNumber?: number;
  activeAudioAyahNumber?: number;
  isPlayingAudio?: boolean;
  onPlayAyah?: (surahNumber: number, ayahNumber: number) => void;
  onPauseAudio?: () => void;
  onNavigateToAyah?: (surahNumber: number, ayahNumber: number) => void;
  onShareVerse?: (payload: ShareTranslatedVersePayload) => void;
}

export const TranslationsSection: React.FC<TranslationsSectionProps> = ({
  initialSurahNumber,
  activeAudioSurahNumber,
  activeAudioAyahNumber,
  isPlayingAudio = false,
  onPlayAyah,
  onPauseAudio,
  onNavigateToAyah,
  onShareVerse,
}) => {
  const { lang, t } = useLanguage();
  const state = useTranslationsSection({
    initialSurahNumber,
    activeAudioSurahNumber,
    activeAudioAyahNumber,
    isPlayingAudio,
  });

  return (
    <div
      className="space-y-5 pb-28 sm:pb-16 animate-in fade-in duration-200"
      ref={state.readerTopRef}
    >
      <TranslationsHero
        subTab={state.subTab}
        setSubTab={state.setSubTab}
        subTabRefs={state.subTabRefs}
        favoritesCount={state.favorites.length}
        selectedSurahNumber={state.selectedSurahNumber}
        currentSurahMeta={state.currentSurahMeta}
        currentEdition={state.currentEdition}
        displayMode={state.displayMode}
        setDisplayMode={state.setDisplayMode}
        setSelectedEditionId={state.setSelectedEditionId}
        onOpenMobileDrawer={() => state.setIsMobileSurahDrawerOpen(true)}
        cachedSurahsCount={state.cachedSurahsCount}
        isStoragePanelOpen={state.isStoragePanelOpen}
        setIsStoragePanelOpen={state.setIsStoragePanelOpen}
        isDownloadingOffline={state.isDownloadingOffline}
        offlineProgress={state.offlineProgress}
        storageNotice={state.storageNotice}
        setStorageNotice={state.setStorageNotice}
        onDownloadFullEdition={state.handleDownloadFullEdition}
        jsonFileInputRef={state.jsonFileInputRef}
        onImportJsonFile={state.handleImportJsonFile}
      />

      {state.subTab === 'favorites' ? (
        <TranslationsFavoritesView
          favorites={state.favorites}
          copiedKey={state.copiedKey}
          onPlayAyah={onPlayAyah}
          onShareVerse={onShareVerse}
          onCopyVerse={state.handleCopyVerse}
          onOpenSurah={(editionId, surahNum) => {
            state.setSelectedEditionId(editionId);
            state.handleSelectSurah(surahNum);
          }}
          onRemoveFavorite={state.handleRemoveFavorite}
          onBackToReader={() => state.setSubTab('reader')}
        />
      ) : (
        <div
          id="translations-tabpanel-reader"
          role="tabpanel"
          aria-labelledby="translations-subtab-reader"
          className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start"
        >
          <TranslationsSurahSidebar
            langCode={state.currentEdition.langCode}
            surahQuery={state.surahQuery}
            setSurahQuery={state.setSurahQuery}
            filteredSurahs={state.filteredSurahs}
            selectedSurahNumber={state.selectedSurahNumber}
            onSelectSurah={state.handleSelectSurah}
          />

          <div className="lg:col-span-8 xl:col-span-9 space-y-4">
            {/* Toolbar Controls */}
            <div className="rounded-3xl bg-[#FBF7EE] dark:bg-[#151d29] border border-[#8A6418]/25 dark:border-[#D9B45A]/25 p-4 space-y-3 shadow-sm">
              <div className="flex flex-col xl:flex-row items-stretch xl:items-center justify-between gap-3">
                {/* Display Modes (4 crisp segmented modes) */}
                <div className="flex flex-wrap items-center gap-2">
                  <div
                    role="group"
                    aria-label={t('نمط العرض', 'Display mode')}
                    className="inline-flex flex-wrap rounded-xl p-1 bg-[#EFE6D1]/80 dark:bg-[#0b1018] border border-[#8A6418]/25 dark:border-[#D9B45A]/25 gap-1"
                  >
                    {[
                      {
                        id: 'split' as const,
                        label: t('عمودان متقابلان', 'Side-by-Side'),
                        icon: Columns,
                      },
                      {
                        id: 'bilingual' as const,
                        label: t('متتالي', 'Stacked'),
                        icon: List,
                      },
                      {
                        id: 'compare' as const,
                        label: t('مقارنة اللغات', 'Compare All'),
                        icon: Layers,
                      },
                      {
                        id: 'translation-only' as const,
                        label: t('الترجمة فقط', 'Translation Only'),
                        icon: Globe,
                      },
                    ].map((mode) => {
                      const Icon = mode.icon;
                      const active = state.displayMode === mode.id;
                      return (
                        <button
                          key={mode.id}
                          type="button"
                          aria-pressed={active}
                          onClick={() => state.setDisplayMode(mode.id)}
                          className={`min-h-[40px] px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A] ${
                            active
                              ? 'bg-[#1F3A6E] text-[#F6EFDD] shadow-sm'
                              : 'text-[#5C5549] dark:text-slate-300 hover:text-[#1B1A17] dark:hover:text-[#F6EFDD]'
                          }`}
                        >
                          <Icon className={`w-3.5 h-3.5 ${active ? 'text-[#D9B45A]' : ''}`} />
                          <span>{mode.label}</span>
                        </button>
                      );
                    })}
                  </div>

                  {/* Font size stepper */}
                  <div className="inline-flex items-center gap-1 rounded-xl px-1.5 py-1 bg-[#EFE6D1]/80 dark:bg-[#0b1018] border border-[#8A6418]/25 dark:border-[#D9B45A]/25 tabular-nums">
                    <button
                      type="button"
                      onClick={() => state.setFontSize((f) => clampTranslationFontSize(f - 1))}
                      disabled={state.fontSize <= MIN_TRANSLATION_FONT_SIZE}
                      aria-label={t('تصغير خط الترجمة', 'Decrease translation font size')}
                      className="min-w-[40px] min-h-[40px] rounded-lg flex items-center justify-center text-[#1B1A17] dark:text-[#F6EFDD] hover:bg-[#FBF7EE] dark:hover:bg-[#151d29] disabled:opacity-35 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </button>
                    <span className="px-2 text-xs font-bold text-[#8A6418] dark:text-[#D9B45A]">
                      {formatLocalizedDigits(state.fontSize, lang)}
                    </span>
                    <button
                      type="button"
                      onClick={() => state.setFontSize((f) => clampTranslationFontSize(f + 1))}
                      disabled={state.fontSize >= MAX_TRANSLATION_FONT_SIZE}
                      aria-label={t('تكبير خط الترجمة', 'Increase translation font size')}
                      className="min-w-[40px] min-h-[40px] rounded-lg flex items-center justify-center text-[#1B1A17] dark:text-[#F6EFDD] hover:bg-[#FBF7EE] dark:hover:bg-[#151d29] disabled:opacity-35 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* Verse search + Auto-follow toggle + Mushaf link */}
                <div className="flex flex-wrap items-center gap-2">
                  <div className="relative flex-1 min-w-[200px] sm:w-64">
                    <Search className="w-4 h-4 text-[#5C5549] dark:text-slate-400 absolute start-3 top-3" />
                    <input
                      type="text"
                      value={state.verseQuery}
                      onChange={(e) => state.setVerseQuery(e.target.value)}
                      placeholder={t('ابحث داخل السورة...', 'Search within Surah...')}
                      aria-label={t('البحث في آيات السورة', 'Search Surah verses')}
                      className="w-full min-h-[40px] ps-9 pe-11 py-1.5 rounded-xl bg-[#F6EFDD]/60 dark:bg-[#10161f] border border-[#8A6418]/25 dark:border-[#D9B45A]/25 text-xs text-[#1B1A17] dark:text-[#F6EFDD] focus:outline-none focus:border-[#8A6418] dark:focus:border-[#D9B45A] focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
                    />
                    {state.verseQuery && (
                      <button
                        type="button"
                        onClick={() => state.setVerseQuery('')}
                        aria-label={t('مسح البحث', 'Clear search')}
                        className="absolute end-1 top-1/2 -translate-y-1/2 min-w-[40px] min-h-[40px] rounded-lg flex items-center justify-center text-[#5C5549] dark:text-slate-400 hover:bg-[#EFE6D1] dark:hover:bg-[#151d29] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  <button
                    type="button"
                    aria-pressed={state.autoFollowAudio}
                    onClick={() => state.setAutoFollowAudio((v) => !v)}
                    className={`min-h-[40px] px-3 py-1.5 rounded-xl border text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A] ${
                      state.autoFollowAudio
                        ? 'bg-[#D9B45A]/15 border-[#8A6418]/50 dark:border-[#D9B45A]/60 text-[#8A6418] dark:text-[#D9B45A]'
                        : 'border-[#8A6418]/25 dark:border-[#D9B45A]/20 text-[#5C5549] dark:text-slate-400'
                    }`}
                  >
                    {t(
                      `تتبع التلاوة: ${state.autoFollowAudio ? 'مفعل' : 'متوقف'}`,
                      `Auto-Follow: ${state.autoFollowAudio ? 'On' : 'Off'}`
                    )}
                  </button>

                  {onNavigateToAyah && (
                    <button
                      type="button"
                      onClick={() => onNavigateToAyah(state.selectedSurahNumber, 1)}
                      className="min-h-[40px] px-3 py-1.5 rounded-xl border border-[#8A6418]/35 dark:border-[#D9B45A]/35 bg-[#EFE6D1]/70 dark:bg-[#0b1018] hover:bg-[#EFE6D1] dark:hover:bg-[#10161f] text-[#1B1A17] dark:text-[#F6EFDD] font-bold text-xs flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
                    >
                      <BookOpen className="w-3.5 h-3.5 text-[#8A6418] dark:text-[#D9B45A]" />
                      <span>{t('فتح في المصحف', "Open in Mus'haf")}</span>
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* Reader Body */}
            {state.isLoading ? (
              <div className="p-14 text-center rounded-3xl bg-[#FBF7EE] dark:bg-[#151d29] border border-[#8A6418]/25 dark:border-[#D9B45A]/25 flex flex-col items-center justify-center space-y-3">
                <div className="w-9 h-9 rounded-full border-2 border-[#8A6418] dark:border-[#D9B45A] border-t-transparent animate-spin" />
                <p className="text-xs font-medium text-[#5C5549] dark:text-slate-300">
                  {t(
                    `جارٍ تجهيز ${state.displayMode === 'compare' ? 'مقارنة الترجمات' : state.currentEdition.arabicTitle} لسورة ${state.currentSurahMeta.name}…`,
                    `Loading ${state.displayMode === 'compare' ? 'language comparison' : state.currentEdition.nativeTitle} for Surah ${state.currentSurahMeta.englishName}…`
                  )}
                </p>
              </div>
            ) : state.errorMsg ? (
              <div className="p-8 text-center rounded-3xl bg-rose-50 dark:bg-rose-950/20 border border-rose-500/30 flex flex-col items-center justify-center space-y-4">
                <div className="w-11 h-11 rounded-2xl bg-rose-500/15 text-rose-600 dark:text-rose-400 flex items-center justify-center">
                  <AlertCircle className="w-6 h-6" />
                </div>
                <p className="text-xs sm:text-sm text-[#1B1A17] dark:text-[#F6EFDD] max-w-md leading-relaxed">
                  {state.errorMsg}
                </p>
                <button
                  type="button"
                  onClick={() => state.setReloadNonce((n) => n + 1)}
                  className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#1F3A6E] hover:bg-[#2E5499] text-[#F6EFDD] font-bold text-xs flex items-center gap-2 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
                >
                  <RefreshCw className="w-4 h-4 text-[#D9B45A]" />
                  <span>{t('إعادة المحاولة', 'Retry')}</span>
                </button>
              </div>
            ) : (
              <TranslationsVerseModes
                data={state.data}
                currentSurahMeta={state.currentSurahMeta}
                currentEdition={state.currentEdition}
                selectedSurahNumber={state.selectedSurahNumber}
                displayMode={state.displayMode}
                fontSize={state.fontSize}
                verseQuery={state.verseQuery}
                filteredVerses={state.filteredVerses}
                comparisonVerseMaps={state.comparisonVerseMaps}
                verseRefs={state.verseRefs}
                favorites={state.favorites}
                copiedKey={state.copiedKey}
                isPlayingAudio={isPlayingAudio}
                activeAudioSurahNumber={activeAudioSurahNumber}
                activeAudioAyahNumber={activeAudioAyahNumber}
                onPlayAyah={onPlayAyah}
                onPauseAudio={onPauseAudio}
                onToggleFavorite={state.handleToggleFavorite}
                onShareVerse={onShareVerse}
                onCopyVerse={state.handleCopyVerse}
                onNavigateToAyah={onNavigateToAyah}
                onSelectSurah={state.handleSelectSurah}
              />
            )}
          </div>
        </div>
      )}

      <TranslationsMobileSurahDrawer
        isOpen={state.isMobileSurahDrawerOpen}
        onClose={() => state.setIsMobileSurahDrawerOpen(false)}
        drawerRef={state.mobileDrawerRef}
        surahQuery={state.surahQuery}
        setSurahQuery={state.setSurahQuery}
        filteredSurahs={state.filteredSurahs}
        selectedSurahNumber={state.selectedSurahNumber}
        onSelectSurah={state.handleSelectSurah}
      />
    </div>
  );
};
