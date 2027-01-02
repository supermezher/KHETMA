import React from 'react';
import { Search, X } from 'lucide-react';
import type { SurahMeta } from '../../data/quranMetadata';
import { formatLocalizedDigits, useLanguage } from '../../utils/i18n';
import { toArabicIndic } from '../khatma/KhatmaRing';
import { BayanRubElHizbBadge } from './TranslationOrnaments';

interface TranslationsSurahSidebarProps {
  langCode: string;
  surahQuery: string;
  setSurahQuery: (q: string) => void;
  filteredSurahs: SurahMeta[];
  selectedSurahNumber: number;
  onSelectSurah: (num: number) => void;
}

export const TranslationsSurahSidebar: React.FC<TranslationsSurahSidebarProps> = ({
  langCode,
  surahQuery,
  setSurahQuery,
  filteredSurahs,
  selectedSurahNumber,
  onSelectSurah,
}) => {
  const { lang, t } = useLanguage();

  return (
    <aside className="hidden lg:flex lg:col-span-4 xl:col-span-3 flex-col rounded-3xl bg-[#FBF7EE] dark:bg-[#151d29] border border-[#8A6418]/25 dark:border-[#D9B45A]/25 overflow-hidden sticky top-20 max-h-[calc(100vh-6.5rem)] shadow-sm">
      <div className="p-3.5 border-b border-[#8A6418]/20 dark:border-[#D9B45A]/20 space-y-2.5 bg-[#EFE6D1]/70 dark:bg-[#0b1018]">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold font-kufi text-[#1B1A17] dark:text-[#F6EFDD]">
            {t(`فهرس السور (${toArabicIndic(114)})`, 'Surah Index (114)')}
          </span>
          <span className="text-[11px] text-[#8A6418] dark:text-[#D9B45A] font-bold uppercase">
            {langCode}
          </span>
        </div>
        <div className="relative">
          <Search className="w-4 h-4 text-[#5C5549] dark:text-slate-400 absolute start-3 top-3" />
          <input
            type="text"
            value={surahQuery}
            onChange={(e) => setSurahQuery(e.target.value)}
            placeholder={t(
              'ابحث بالعربية أو English أو الرقم...',
              'Search Arabic, English, or number...'
            )}
            aria-label={t('البحث في فهرس السور', 'Search Surah index')}
            className="w-full min-h-[40px] ps-9 pe-3 py-1.5 rounded-xl bg-[#FBF7EE] dark:bg-[#10161f] border border-[#8A6418]/30 dark:border-[#D9B45A]/25 text-xs text-[#1B1A17] dark:text-[#F6EFDD] focus:outline-none focus:border-[#8A6418] dark:focus:border-[#D9B45A] focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
          />
        </div>
      </div>

      <div className="p-2 overflow-y-auto space-y-1">
        {filteredSurahs.map((s) => {
          const isSelected = s.number === selectedSurahNumber;
          return (
            <button
              key={s.number}
              type="button"
              aria-current={isSelected ? 'true' : undefined}
              onClick={() => onSelectSurah(s.number)}
              className={`w-full min-h-[48px] px-3 py-2 rounded-2xl border text-start transition-all flex items-center justify-between gap-2 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A] ${
                isSelected
                  ? 'bg-[#1F3A6E] dark:bg-[#1F3A6E]/90 border-[#D9B45A] text-[#F6EFDD] shadow-sm'
                  : 'bg-transparent border-transparent hover:bg-[#EFE6D1]/70 dark:hover:bg-[#10161f]/80 text-[#1B1A17] dark:text-[#E9E3D3]'
              }`}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <BayanRubElHizbBadge
                  label={formatLocalizedDigits(s.number, lang)}
                  active={isSelected}
                  sizeClass="w-8 h-8 text-[11px]"
                />
                <div className="min-w-0">
                  <div className="font-bold text-xs truncate">
                    {lang === 'en' ? s.englishName : `سورة ${s.name}`}
                  </div>
                  <div
                    className={`text-[11px] truncate ${
                      isSelected ? 'text-[#E9E3D3]/85' : 'text-[#5C5549] dark:text-slate-400'
                    }`}
                  >
                    {lang === 'en'
                      ? `${s.englishNameTranslation} · ${s.name}`
                      : `${s.englishName} · ${s.englishNameTranslation}`}
                  </div>
                </div>
              </div>
              <span
                className={`text-[11px] tabular-nums shrink-0 ${
                  isSelected ? 'text-[#D9B45A]' : 'text-[#5C5549] dark:text-slate-400'
                }`}
              >
                {formatLocalizedDigits(s.numberOfAyahs, lang)}
              </span>
            </button>
          );
        })}
        {filteredSurahs.length === 0 && (
          <div className="p-6 text-center text-xs text-[#5C5549] dark:text-slate-400">
            {t(
              `لا توجد سورة مطابقة لـ «${surahQuery}»`,
              `No Surah matches "${surahQuery}"`
            )}
          </div>
        )}
      </div>
    </aside>
  );
};

interface TranslationsMobileSurahDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  drawerRef: React.RefObject<HTMLDivElement | null>;
  surahQuery: string;
  setSurahQuery: (q: string) => void;
  filteredSurahs: SurahMeta[];
  selectedSurahNumber: number;
  onSelectSurah: (num: number) => void;
}

export const TranslationsMobileSurahDrawer: React.FC<TranslationsMobileSurahDrawerProps> = ({
  isOpen,
  onClose,
  drawerRef,
  surahQuery,
  setSurahQuery,
  filteredSurahs,
  selectedSurahNumber,
  onSelectSurah,
}) => {
  const { lang, t } = useLanguage();

  if (!isOpen) return null;

  return (
    <>
      <div
        className="lg:hidden fixed inset-0 z-50 bg-black/60 backdrop-blur-sm"
        onClick={onClose}
      />
      <div
        ref={drawerRef}
        role="dialog"
        aria-modal="true"
        aria-label={t('فهرس سور الترجمة', 'Translation Surah index')}
        className="lg:hidden fixed bottom-0 left-0 right-0 z-50 max-h-[82vh] bg-[#FBF7EE] dark:bg-[#151d29] border-t border-[#8A6418]/35 dark:border-[#D9B45A]/35 rounded-t-3xl shadow-2xl flex flex-col overflow-hidden"
      >
        <div className="w-10 h-1.5 bg-[#8A6418]/40 dark:bg-[#D9B45A]/40 rounded-full mx-auto mt-3" />
        <div className="p-4 border-b border-[#8A6418]/20 dark:border-[#D9B45A]/20 flex items-center justify-between">
          <div className="font-bold text-sm font-kufi text-[#1B1A17] dark:text-[#F6EFDD]">
            {t(`اختيار السورة (${toArabicIndic(114)})`, 'Select Surah (114)')}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('إغلاق الفهرس', 'Close index')}
            className="min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center text-[#5C5549] dark:text-slate-300 hover:bg-[#EFE6D1] dark:hover:bg-[#10161f] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-3 border-b border-[#8A6418]/20 dark:border-[#D9B45A]/20">
          <div className="relative">
            <Search className="w-4 h-4 text-[#5C5549] dark:text-slate-400 absolute start-3 top-3" />
            <input
              type="text"
              value={surahQuery}
              onChange={(e) => setSurahQuery(e.target.value)}
              placeholder={t(
                'ابحث بالعربية أو English أو الرقم...',
                'Search Arabic, English, or number...'
              )}
              aria-label={t('بحث السورة', 'Search Surah')}
              className="w-full min-h-[42px] ps-9 pe-3 py-2 rounded-xl bg-[#F6EFDD]/60 dark:bg-[#10161f] border border-[#8A6418]/30 dark:border-[#D9B45A]/25 text-xs text-[#1B1A17] dark:text-[#F6EFDD] focus:outline-none focus:border-[#8A6418] dark:focus:border-[#D9B45A] focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
            />
          </div>
        </div>

        <div className="p-3 overflow-y-auto space-y-1.5 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
          {filteredSurahs.map((s) => {
            const isSelected = s.number === selectedSurahNumber;
            return (
              <button
                key={s.number}
                type="button"
                aria-current={isSelected ? 'true' : undefined}
                onClick={() => onSelectSurah(s.number)}
                className={`w-full min-h-[48px] px-3 py-2.5 rounded-2xl border text-start flex items-center justify-between gap-2 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A] ${
                  isSelected
                    ? 'bg-[#1F3A6E] border-[#D9B45A] text-[#F6EFDD]'
                    : 'bg-[#F6EFDD]/50 dark:bg-[#10161f]/70 border-[#8A6418]/20 dark:border-[#D9B45A]/20 text-[#1B1A17] dark:text-[#E9E3D3]'
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <BayanRubElHizbBadge
                    label={formatLocalizedDigits(s.number, lang)}
                    active={isSelected}
                    sizeClass="w-8 h-8 text-[11px]"
                  />
                  <div className="min-w-0">
                    <div className="font-bold text-xs">
                      {lang === 'en' ? s.englishName : `سورة ${s.name}`}
                    </div>
                    <div
                      className={`text-[11px] truncate ${
                        isSelected ? 'text-[#E9E3D3]/85' : 'text-[#5C5549] dark:text-slate-400'
                      }`}
                    >
                      {lang === 'en'
                        ? `${s.englishNameTranslation} · ${s.name}`
                        : `${s.englishName} · ${s.englishNameTranslation}`}
                    </div>
                  </div>
                </div>
                <span className="text-[11px] tabular-nums opacity-75">
                  {lang === 'en'
                    ? `${s.numberOfAyahs} vv.`
                    : `${toArabicIndic(s.numberOfAyahs)} آية`}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </>
  );
};
