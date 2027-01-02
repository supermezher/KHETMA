import React from 'react';
import {
  BookOpen,
  Download,
  FileJson,
  Globe,
  HardDriveDownload,
  Heart,
  List,
  X,
} from 'lucide-react';
import { SurahMeta, getSurahDisplayName } from '../../data/quranMetadata';
import {
  TRANSLATION_EDITIONS,
  TranslationDisplayMode,
  TranslationEdition,
} from '../../data/translationsService';
import { formatLocalizedDigits, useLanguage } from '../../utils/i18n';
import { handleTabListKeyNavigation } from '../../utils/phase9Helpers';
import { BayanCornerFrame } from './TranslationOrnaments';
import type { TranslationSectionSubTab } from '../../hooks/useTranslationsSection';

interface TranslationsHeroProps {
  subTab: TranslationSectionSubTab;
  setSubTab: (tab: TranslationSectionSubTab) => void;
  subTabRefs: React.MutableRefObject<Record<string, HTMLButtonElement | null>>;
  favoritesCount: number;
  selectedSurahNumber: number;
  currentSurahMeta: SurahMeta;
  currentEdition: TranslationEdition;
  displayMode: TranslationDisplayMode;
  setDisplayMode: (mode: TranslationDisplayMode) => void;
  setSelectedEditionId: (id: string) => void;
  onOpenMobileDrawer: () => void;
  cachedSurahsCount: number;
  isStoragePanelOpen: boolean;
  setIsStoragePanelOpen: React.Dispatch<React.SetStateAction<boolean>>;
  isDownloadingOffline: boolean;
  offlineProgress: { completed: number; total: number; failed: number } | null;
  storageNotice: { type: 'success' | 'error'; text: string } | null;
  setStorageNotice: (n: { type: 'success' | 'error'; text: string } | null) => void;
  onDownloadFullEdition: () => void;
  jsonFileInputRef: React.RefObject<HTMLInputElement | null>;
  onImportJsonFile: (e: React.ChangeEvent<HTMLInputElement>) => void;
}

export const TranslationsHero: React.FC<TranslationsHeroProps> = ({
  subTab,
  setSubTab,
  subTabRefs,
  favoritesCount,
  selectedSurahNumber,
  currentSurahMeta,
  currentEdition,
  displayMode,
  setDisplayMode,
  setSelectedEditionId,
  onOpenMobileDrawer,
  cachedSurahsCount,
  isStoragePanelOpen,
  setIsStoragePanelOpen,
  isDownloadingOffline,
  offlineProgress,
  storageNotice,
  setStorageNotice,
  onDownloadFullEdition,
  jsonFileInputRef,
  onImportJsonFile,
}) => {
  const { lang, dir, t } = useLanguage();

  return (
    <section className="relative overflow-hidden rounded-3xl bg-gradient-to-l from-[#FBF7EE] via-[#F6EFDD] to-[#EFE6D1] dark:from-[#142038] dark:via-[#151d29] dark:to-[#10161f] border border-[#8A6418]/30 dark:border-[#D9B45A]/30 p-5 sm:p-7 shadow-sm space-y-5">
      <BayanCornerFrame className="text-[#8A6418]/30 dark:text-[#D9B45A]/30" />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-20 -right-16 w-64 h-64 rounded-full bg-[#D9B45A]/10 blur-3xl"
      />

      <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-2">
          <div className="flex items-center gap-2 text-xs font-bold text-[#8A6418] dark:text-[#D9B45A]">
            <Globe className="w-4 h-4 shrink-0" />
            <span>{t('مكتبة بيان للترجمات المعتمدة', 'Bayan Verified Translations Library')}</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold font-kufi text-[#1B1A17] dark:text-[#F6EFDD] tracking-tight">
            {t('ترجمات معاني القرآن الكريم', 'Quran Meaning Translations')}
          </h1>
          <p className="text-xs sm:text-sm text-[#5C5549] dark:text-slate-300 leading-relaxed max-w-2xl">
            {t(
              'اقرأ النص العربي بالرسم العثماني مقترناً بترجمة موثوقة للمعاني بهوية المصحف المقابل أو المقارَن، مع الحفظ في المفضلة والعمل دون إنترنت.',
              "Read the Arabic Uthmani script alongside trusted meaning translations in a side-by-side Mus'haf spread or comparison view, with favorites and offline support."
            )}
          </p>
        </div>

        {/* Primary sub-tabs: Reader vs Favorites + Mobile Surah Picker */}
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <div
            role="tablist"
            aria-label={t('أقسام الترجمات', 'Translation sections')}
            className="inline-flex rounded-2xl p-1 bg-[#EFE6D1]/85 dark:bg-[#0b1018] border border-[#8A6418]/25 dark:border-[#D9B45A]/25"
          >
            {(
              [
                {
                  id: 'reader' as const,
                  label: t('قراءة السورة', 'Read Surah'),
                  icon: <BookOpen className="w-3.5 h-3.5 text-[#D9B45A]" />,
                },
                {
                  id: 'favorites' as const,
                  label: `${t('المفضلة', 'Favorites')} (${formatLocalizedDigits(favoritesCount, lang)})`,
                  icon: <Heart className="w-3.5 h-3.5 text-[#D9B45A]" />,
                },
              ]
            ).map((tab, idx) => {
              const isSelected = subTab === tab.id;
              return (
                <button
                  key={tab.id}
                  id={`translations-subtab-${tab.id}`}
                  ref={(el) => {
                    subTabRefs.current[tab.id] = el;
                  }}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  aria-controls={`translations-tabpanel-${tab.id}`}
                  tabIndex={isSelected ? 0 : -1}
                  onClick={() => setSubTab(tab.id)}
                  onKeyDown={(e) => {
                    if (
                      handleTabListKeyNavigation(
                        idx,
                        e.key,
                        ['reader', 'favorites'],
                        dir === 'rtl',
                        setSubTab,
                        subTabRefs.current
                      )
                    ) {
                      e.preventDefault();
                    }
                  }}
                  className={`min-h-[40px] px-3.5 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A] ${
                    isSelected
                      ? 'bg-[#1F3A6E] text-[#F6EFDD] shadow-sm'
                      : 'text-[#5C5549] dark:text-slate-300 hover:text-[#1B1A17] dark:hover:text-[#F6EFDD]'
                  }`}
                >
                  {tab.icon}
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          {subTab === 'reader' && (
            <button
              type="button"
              onClick={onOpenMobileDrawer}
              className="lg:hidden min-h-[44px] px-4 py-2 rounded-2xl bg-[#1F3A6E] hover:bg-[#2E5499] text-[#F6EFDD] font-bold text-xs flex items-center gap-2 whitespace-nowrap shrink-0 shadow cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
            >
              <List className="w-4 h-4 text-[#D9B45A]" />
              <span>
                {t('السورة', 'Surah')} ({formatLocalizedDigits(selectedSurahNumber, lang)} ·{' '}
                {getSurahDisplayName(currentSurahMeta, lang)})
              </span>
            </button>
          )}
        </div>
      </div>

      {/* Language Picker Row (Driven dynamically by TRANSLATION_EDITIONS registry) */}
      <div className="relative z-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {TRANSLATION_EDITIONS.map((edition) => {
          const isSelected = edition.id === currentEdition.id;
          const cardHeading =
            lang === 'en'
              ? edition.langCode === 'sv'
                ? 'Swedish Translation'
                : edition.langCode === 'en'
                  ? 'English Translation'
                  : edition.arabicTitle
              : edition.arabicTitle;
          return (
            <button
              key={edition.id}
              type="button"
              aria-pressed={isSelected}
              onClick={() => {
                setSelectedEditionId(edition.id);
                if (displayMode === 'compare') {
                  setDisplayMode('split');
                }
              }}
              className={`min-h-[44px] p-3.5 rounded-2xl border text-start transition-all cursor-pointer flex flex-col justify-between gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A] ${
                isSelected
                  ? 'bg-[#1F3A6E] dark:bg-[#1F3A6E]/90 border-[#D9B45A] text-[#F6EFDD] shadow-md'
                  : 'bg-[#FBF7EE]/90 dark:bg-[#151d29]/85 border-[#8A6418]/25 dark:border-[#D9B45A]/25 text-[#1B1A17] dark:text-[#E9E3D3] hover:border-[#8A6418]/60 dark:hover:border-[#D9B45A]/60'
              }`}
            >
              <div className="flex items-center justify-between gap-2 w-full">
                <span className="font-bold text-sm font-kufi">{cardHeading}</span>
                <span
                  className={`text-[11px] font-bold uppercase tracking-wider ${
                    isSelected
                      ? 'text-[#D9B45A]'
                      : 'text-[#8A6418] dark:text-[#D9B45A]'
                  }`}
                >
                  {edition.langCode}
                </span>
              </div>
              <div className="space-y-0.5 w-full" dir={edition.dir}>
                <div
                  className={`text-xs font-semibold truncate ${
                    isSelected ? 'text-[#F6EFDD]' : 'text-[#1F3A6E] dark:text-[#D9B45A]'
                  }`}
                >
                  {edition.nativeTitle}
                </div>
                <div
                  className={`text-[11px] truncate ${
                    isSelected ? 'text-[#E9E3D3]/85' : 'text-[#5C5549] dark:text-slate-400'
                  }`}
                >
                  {edition.translatorName}
                </div>
              </div>
            </button>
          );
        })}

        {/* Storage / Audited JSON Utility Trigger Card */}
        <button
          type="button"
          onClick={() => setIsStoragePanelOpen((v) => !v)}
          aria-expanded={isStoragePanelOpen}
          aria-controls="translations-storage-panel"
          className={`min-h-[44px] p-3.5 rounded-2xl border text-start transition-all cursor-pointer flex flex-col justify-between gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A] ${
            isStoragePanelOpen
              ? 'bg-[#EFE6D1] dark:bg-[#0b1018] border-[#8A6418] dark:border-[#D9B45A] text-[#1B1A17] dark:text-[#F6EFDD]'
              : 'bg-[#FBF7EE]/90 dark:bg-[#151d29]/85 border-[#8A6418]/25 dark:border-[#D9B45A]/25 text-[#1B1A17] dark:text-[#E9E3D3] hover:border-[#8A6418]/60 dark:hover:border-[#D9B45A]/60'
          }`}
        >
          <div className="flex items-center justify-between gap-2 w-full">
            <span className="font-bold text-sm font-kufi">
              {t('دون إنترنت والملفات', 'Offline & Files')}
            </span>
            <HardDriveDownload className="w-4 h-4 text-[#8A6418] dark:text-[#D9B45A] shrink-0" />
          </div>
          <div className="flex items-center justify-between gap-2 text-xs text-[#5C5549] dark:text-slate-400 tabular-nums w-full">
            <span>
              {t(
                `محفوظ حالياً: ${formatLocalizedDigits(cachedSurahsCount, lang)} / ١١٤ سورة`,
                `Cached: ${formatLocalizedDigits(cachedSurahsCount, lang)} / 114 Surahs`
              )}
            </span>
            <span className="font-bold text-[#1F3A6E] dark:text-[#D9B45A]">
              {isStoragePanelOpen ? t('إخفاء', 'Hide') : t('إدارة', 'Manage')}
            </span>
          </div>
        </button>
      </div>

      {/* Collapsible Offline Pack & Audited JSON Import Panel */}
      {isStoragePanelOpen && (
        <div
          id="translations-storage-panel"
          className="relative z-10 rounded-2xl bg-[#FBF7EE] dark:bg-[#0b1018]/90 border border-[#8A6418]/30 dark:border-[#D9B45A]/25 p-4 space-y-3"
        >
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="space-y-1">
              <h3 className="text-xs sm:text-sm font-bold text-[#1B1A17] dark:text-[#F6EFDD]">
                {t(
                  `حفظ ${currentEdition.arabicTitle} دون إنترنت واستيراد JSON مراجَع`,
                  `Save ${currentEdition.nativeTitle} offline & import verified JSON`
                )}
              </h3>
              <p className="text-xs text-[#5C5549] dark:text-slate-400">
                {t(
                  'يمكنك تنزيل كامل القرآن (١١٤ سورة) للعمل في السفر دون شبكة، أو اعتماد ملف JSON مدقَّق يدوياً لأي سورة.',
                  'Download all 114 Surahs for offline reading on the go, or import a manually verified JSON file for any Surah.'
                )}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={onDownloadFullEdition}
                className={`min-h-[42px] px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-2 whitespace-nowrap shrink-0 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A] ${
                  isDownloadingOffline
                    ? 'bg-rose-600 hover:bg-rose-700 text-white'
                    : 'bg-[#1F3A6E] hover:bg-[#2E5499] text-[#F6EFDD]'
                }`}
              >
                <Download className="w-4 h-4 text-[#D9B45A]" />
                <span>
                  {isDownloadingOffline
                    ? t(
                        `إيقاف (${formatLocalizedDigits(offlineProgress?.completed || 0, lang)}/١١٤)`,
                        `Stop (${formatLocalizedDigits(offlineProgress?.completed || 0, lang)}/114)`
                      )
                    : t(
                        `تحميل المصحف (${currentEdition.langCode.toUpperCase()})`,
                        `Download All (${currentEdition.langCode.toUpperCase()})`
                      )}
                </span>
              </button>

              <input
                ref={jsonFileInputRef}
                type="file"
                accept=".json,application/json"
                onChange={onImportJsonFile}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => jsonFileInputRef.current?.click()}
                className="min-h-[42px] px-4 py-2 rounded-xl border border-[#8A6418]/35 dark:border-[#D9B45A]/35 bg-[#EFE6D1]/70 dark:bg-[#151d29] hover:bg-[#EFE6D1] dark:hover:bg-[#10161f] text-xs font-bold text-[#1B1A17] dark:text-[#F6EFDD] flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
              >
                <FileJson className="w-4 h-4 text-[#8A6418] dark:text-[#D9B45A]" />
                <span>{t('استيراد ملف JSON', 'Import JSON File')}</span>
              </button>
            </div>
          </div>

          {isDownloadingOffline && offlineProgress && (
            <div className="space-y-1.5 pt-1">
              <div className="w-full h-2 rounded-full bg-[#EFE6D1] dark:bg-[#151d29] overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-[#1F3A6E] to-[#D9B45A] transition-all duration-200"
                  style={{
                    width: `${Math.min(
                      100,
                      Math.round(
                        ((offlineProgress.completed + offlineProgress.failed) /
                          offlineProgress.total) *
                          100
                      )
                    )}%`,
                  }}
                />
              </div>
              <div className="flex items-center justify-between text-[11px] text-[#5C5549] dark:text-slate-400 tabular-nums">
                <span>
                  {t('جارٍ حفظ السور في قاعدة البيانات المحلية…', 'Saving Surahs to local storage…')}
                </span>
                <span>
                  {formatLocalizedDigits(offlineProgress.completed, lang)} /{' '}
                  {formatLocalizedDigits(offlineProgress.total, lang)}
                </span>
              </div>
            </div>
          )}

          {storageNotice && (
            <div
              role="status"
              className={`p-3 rounded-xl border text-xs flex items-center justify-between gap-2 ${
                storageNotice.type === 'success'
                  ? 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-500/35 text-emerald-800 dark:text-emerald-200'
                  : 'bg-rose-50 dark:bg-rose-950/30 border-rose-500/35 text-rose-800 dark:text-rose-200'
              }`}
            >
              <span>{storageNotice.text}</span>
              <button
                type="button"
                onClick={() => setStorageNotice(null)}
                aria-label={t('إغلاق الرسالة', 'Dismiss notice')}
                className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg hover:bg-black/5 dark:hover:bg-white/5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>
      )}
    </section>
  );
};
