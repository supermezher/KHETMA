import React, { useEffect, useRef, useState } from 'react';
import { BookOpen, Pause, Search, Volume2, X } from 'lucide-react';
import { SURAHS_LIST, getRevelationTypeLabel } from '../../data/quranMetadata';
import { RiwayahId } from '../../data/quranEditions';
import { QuranSearchMatch, searchQuranAyahs } from '../../data/quranService';
import { formatLocalizedDigits, useLanguage } from '../../utils/i18n';
import { splitArabicMatchSegments } from '../../utils/phase2Helpers';
import { useModalFocusTrap } from '../../utils/phase3Helpers';
import { handleTabListKeyNavigation } from '../../utils/phase9Helpers';
import { SURAH_PICKER_TABS, SURAH_REVELATION_FILTERS } from '../../utils/phase10Helpers';

interface SurahPickerModalProps {
  isOpen: boolean;
  pickerTab: 'surahs' | 'ayahs';
  currentSurahNumber: number;
  activeAyahNumber: number;
  isPlayingAudio: boolean;
  riwayah: RiwayahId;
  onChangeTab: (tab: 'surahs' | 'ayahs') => void;
  onClose: () => void;
  onSelectSurah: (surahNumber: number) => void;
  onNavigateToAyah: (surahNumber: number, ayahNumber: number) => void;
  onPlayAyahAudio: (ayahNumber: number, surahNumber: number) => void;
  onPauseAudio: () => void;
}

export const SurahPickerModal: React.FC<SurahPickerModalProps> = ({
  isOpen,
  pickerTab,
  currentSurahNumber,
  activeAyahNumber,
  isPlayingAudio,
  riwayah,
  onChangeTab,
  onClose,
  onSelectSurah,
  onNavigateToAyah,
  onPlayAyahAudio,
  onPauseAudio,
}) => {
  const { lang, dir, t } = useLanguage();
  const [surahSearchTerm, setSurahSearchTerm] = useState<string>('');
  const [surahRevelationFilter, setSurahRevelationFilter] = useState<
    'all' | 'meccan' | 'medinan' | 'juz30'
  >('all');
  const [ayahSearchQuery, setAyahSearchQuery] = useState<string>('');
  const [ayahSearchResults, setAyahSearchResults] = useState<QuranSearchMatch[]>([]);
  const [isSearchingAyahs, setIsSearchingAyahs] = useState<boolean>(false);

  const surahPickerDialogRef = useRef<HTMLDivElement | null>(null);
  const surahPickerTabRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const surahFilterTabRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  useModalFocusTrap(isOpen, surahPickerDialogRef, onClose);

  // Debounced Full-Quran Ayah Search when Ayah search tab is active
  useEffect(() => {
    if (!isOpen || pickerTab !== 'ayahs') return;
    const q = ayahSearchQuery.trim();
    if (q.length < 2) {
      setAyahSearchResults([]);
      setIsSearchingAyahs(false);
      return;
    }

    let cancelled = false;
    setIsSearchingAyahs(true);
    const timer = setTimeout(() => {
      searchQuranAyahs(q, riwayah)
        .then((matches) => {
          if (!cancelled) {
            setAyahSearchResults(matches);
            setIsSearchingAyahs(false);
          }
        })
        .catch(() => {
          if (!cancelled) {
            setAyahSearchResults([]);
            setIsSearchingAyahs(false);
          }
        });
    }, 350);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [isOpen, pickerTab, ayahSearchQuery, riwayah]);

  if (!isOpen) return null;

  const filteredSurahs = SURAHS_LIST.filter((s) => {
    if (surahRevelationFilter === 'meccan' && s.revelationType !== 'Meccan') return false;
    if (surahRevelationFilter === 'medinan' && s.revelationType !== 'Medinan') return false;
    if (surahRevelationFilter === 'juz30' && s.juzNumber !== 30) return false;
    const trimmed = surahSearchTerm.trim();
    if (!trimmed) return true;
    const lowered = trimmed.toLowerCase();
    return (
      s.name.includes(trimmed) ||
      s.englishName.toLowerCase().includes(lowered) ||
      s.englishNameTranslation.toLowerCase().includes(lowered) ||
      String(s.number) === trimmed ||
      String(s.juzNumber) === trimmed
    );
  });

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t('فهرس السور والبحث في القرآن', 'Surah Index & Quran Search')}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-in fade-in duration-150"
    >
      <div
        ref={surahPickerDialogRef}
        className="relative w-full max-w-2xl max-h-[85vh] bg-[#FBF7EE] dark:bg-[#10161f] border border-[#D9B45A]/35 rounded-2xl shadow-2xl flex flex-col overflow-hidden"
      >
        <div className="p-4 border-b border-[#D9B45A]/20 dark:border-slate-800 bg-[#EFE6D1]/70 dark:bg-[#0b1018] flex items-center justify-between gap-2">
          <div
            role="tablist"
            aria-label={t('تبويبات الفهرس والبحث', 'Index and search tabs')}
            className="flex items-center gap-2"
          >
            <button
              ref={(el) => {
                surahPickerTabRefs.current.surahs = el;
              }}
              type="button"
              role="tab"
              aria-selected={pickerTab === 'surahs'}
              tabIndex={pickerTab === 'surahs' ? 0 : -1}
              onClick={() => onChangeTab('surahs')}
              onKeyDown={(e) => {
                if (
                  handleTabListKeyNavigation(
                    0,
                    e.key,
                    SURAH_PICKER_TABS,
                    dir === 'rtl',
                    onChangeTab,
                    surahPickerTabRefs.current
                  )
                ) {
                  e.preventDefault();
                }
              }}
              className={`min-h-[40px] py-1.5 px-3 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A] ${
                pickerTab === 'surahs'
                  ? 'bg-[#1F3A6E] text-[#F6EFDD] border border-[#648CD4]/50 shadow'
                  : 'bg-white dark:bg-slate-900 text-[#3F3A32] dark:text-slate-300 hover:text-[#1B1A17] dark:hover:text-white border border-[#D9B45A]/25 dark:border-slate-800'
              }`}
            >
              <BookOpen className="w-3.5 h-3.5" />
              <span>{t('فهرس السور (١١٤)', 'Surahs (114)')}</span>
            </button>
            <button
              ref={(el) => {
                surahPickerTabRefs.current.ayahs = el;
              }}
              type="button"
              role="tab"
              aria-selected={pickerTab === 'ayahs'}
              tabIndex={pickerTab === 'ayahs' ? 0 : -1}
              onClick={() => onChangeTab('ayahs')}
              onKeyDown={(e) => {
                if (
                  handleTabListKeyNavigation(
                    1,
                    e.key,
                    SURAH_PICKER_TABS,
                    dir === 'rtl',
                    onChangeTab,
                    surahPickerTabRefs.current
                  )
                ) {
                  e.preventDefault();
                }
              }}
              className={`min-h-[40px] py-1.5 px-3 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A] ${
                pickerTab === 'ayahs'
                  ? 'bg-[#D9B45A] text-[#1B1A17] shadow'
                  : 'bg-white dark:bg-slate-900 text-[#3F3A32] dark:text-slate-300 hover:text-[#1B1A17] dark:hover:text-white border border-[#D9B45A]/25 dark:border-slate-800'
              }`}
            >
              <Search className="w-3.5 h-3.5" />
              <span>{t('بحث في آيات القرآن', 'Search Ayahs')}</span>
            </button>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('إغلاق الفهرس', 'Close index')}
            className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg text-[#5C5549] dark:text-slate-400 hover:text-[#1B1A17] dark:hover:text-white hover:bg-[#EFE6D1] dark:hover:bg-slate-800 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {pickerTab === 'surahs' ? (
          <>
            <div className="p-3 border-b border-[#D9B45A]/20 dark:border-slate-800 bg-[#FBF7EE] dark:bg-[#10161f] space-y-2.5">
              <div className="relative">
                <Search className="absolute start-3.5 top-3 w-4 h-4 text-[#5C5549] dark:text-slate-400" />
                <input
                  type="text"
                  value={surahSearchTerm}
                  onChange={(e) => setSurahSearchTerm(e.target.value)}
                  placeholder={t(
                    'ابحث باسم السورة، رقمها، أو الجزء...',
                    'Search by Surah name, number, or Juz...'
                  )}
                  aria-label={t(
                    'ابحث باسم السورة، رقمها، أو الجزء',
                    'Search by Surah name, number, or Juz'
                  )}
                  className="w-full min-h-[42px] ps-10 pe-11 py-2 rounded-xl bg-white dark:bg-slate-950 border border-[#D9B45A]/30 dark:border-slate-800 text-xs text-[#1B1A17] dark:text-[#F6EFDD] outline-none focus:border-[#D9B45A] focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
                />
                {surahSearchTerm && (
                  <button
                    type="button"
                    onClick={() => setSurahSearchTerm('')}
                    aria-label={t('مسح البحث', 'Clear search')}
                    className="absolute end-1 top-1/2 -translate-y-1/2 min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg text-[#5C5549] dark:text-slate-400 hover:text-[#1B1A17] dark:hover:text-white hover:bg-[#EFE6D1] dark:hover:bg-slate-800 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              <div
                role="tablist"
                aria-label={t('تصفية السور حسب النزول', 'Filter Surahs by revelation')}
                className="flex flex-wrap items-center gap-1.5"
              >
                {([
                  { id: 'all', label: t(`الكل (${formatLocalizedDigits(114, lang)})`, 'All (114)') },
                  { id: 'meccan', label: t('مكية', 'Meccan') },
                  { id: 'medinan', label: t('مدنية', 'Medinan') },
                  { id: 'juz30', label: t('جزء عمّ', 'Juz 30') },
                ] as const).map((chip, chipIdx) => {
                  const active = surahRevelationFilter === chip.id;
                  return (
                    <button
                      key={chip.id}
                      ref={(el) => {
                        surahFilterTabRefs.current[chip.id] = el;
                      }}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      tabIndex={active ? 0 : -1}
                      onClick={() => setSurahRevelationFilter(chip.id)}
                      onKeyDown={(e) => {
                        if (
                          handleTabListKeyNavigation(
                            chipIdx,
                            e.key,
                            SURAH_REVELATION_FILTERS,
                            dir === 'rtl',
                            setSurahRevelationFilter,
                            surahFilterTabRefs.current
                          )
                        ) {
                          e.preventDefault();
                        }
                      }}
                      className={`min-h-[40px] px-3 py-1.5 rounded-xl border text-xs font-bold transition-colors whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A] ${
                        active
                          ? 'bg-[#1F3A6E] text-[#F6EFDD] border-[#648CD4]/60 shadow-xs'
                          : 'bg-white dark:bg-slate-950/70 text-[#5C5549] dark:text-slate-300 border-[#D9B45A]/25 dark:border-slate-800 hover:border-[#D9B45A]/60'
                      }`}
                    >
                      {chip.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {filteredSurahs.length === 0 ? (
              <div className="p-10 text-center text-xs text-[#5C5549] dark:text-slate-400 space-y-2">
                <p>
                  {t(
                    'لا توجد سورة مطابقة للبحث أو التصنيف المحدد.',
                    'No Surahs match this filter or search query.'
                  )}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setSurahSearchTerm('');
                    setSurahRevelationFilter('all');
                  }}
                  className="min-h-[40px] px-3.5 py-1.5 rounded-xl bg-[#EFE6D1] dark:bg-slate-800 text-[#1B1A17] dark:text-[#F6EFDD] font-bold cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
                >
                  {t('إظهار كل السور', 'Show all Surahs')}
                </button>
              </div>
            ) : (
              <div className="p-3 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
                {filteredSurahs.map((s) => {
                  const isSelected = s.number === currentSurahNumber;
                  return (
                    <button
                      key={s.number}
                      type="button"
                      onClick={() => {
                        onSelectSurah(s.number);
                        onClose();
                        setSurahSearchTerm('');
                      }}
                      className={`min-h-[48px] p-2.5 rounded-xl border text-start transition-all flex items-center justify-between cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A] ${
                        isSelected
                          ? 'bg-[#1F3A6E] dark:bg-[#1F3A6E]/60 border-[#D9B45A] text-[#F6EFDD] font-bold'
                          : 'bg-white dark:bg-slate-950/60 border-[#D9B45A]/25 dark:border-slate-800 text-[#1B1A17] dark:text-slate-200 hover:border-[#D9B45A]/50 dark:hover:border-slate-700 hover:bg-[#EFE6D1]/70 dark:hover:bg-slate-900'
                      }`}
                    >
                      <div className="flex items-center gap-2.5">
                        <span
                          className={`w-7 h-7 rounded-lg font-bold text-xs tabular-nums flex items-center justify-center shrink-0 ${
                            isSelected
                              ? 'bg-[#D9B45A]/20 text-[#D9B45A]'
                              : 'bg-[#EFE6D1] dark:bg-slate-800/80 text-[#8A6418] dark:text-[#D9B45A]'
                          }`}
                        >
                          {formatLocalizedDigits(s.number, lang)}
                        </span>
                        <div>
                          <div
                            className={`font-bold text-xs ${
                              isSelected ? 'text-[#F6EFDD]' : 'text-[#1B1A17] dark:text-[#F6EFDD]'
                            }`}
                          >
                            {t(`سورة ${s.name}`, s.englishName)}
                          </div>
                          <div
                            className={`text-[11px] tabular-nums ${
                              isSelected ? 'text-[#E9E3D3]/80' : 'text-[#5C5549] dark:text-slate-400'
                            }`}
                          >
                            {getRevelationTypeLabel(s.revelationType, lang)} ·{' '}
                            {formatLocalizedDigits(s.numberOfAyahs, lang)} {t('آيات', 'Ayahs')}
                          </div>
                        </div>
                      </div>
                      <span
                        className={`text-[11px] tabular-nums ${
                          isSelected ? 'text-[#D9B45A]' : 'text-[#5C5549] dark:text-slate-400'
                        }`}
                      >
                        {t('جـ', 'Juz')} {formatLocalizedDigits(s.juzNumber, lang)}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </>
        ) : (
          <>
            <div className="p-3 border-b border-[#D9B45A]/20 dark:border-slate-800 bg-[#FBF7EE] dark:bg-[#10161f]">
              <div className="relative">
                <Search className="absolute start-3.5 top-3 w-4 h-4 text-[#8A6418] dark:text-[#D9B45A]" />
                <input
                  type="text"
                  value={ayahSearchQuery}
                  onChange={(e) => setAyahSearchQuery(e.target.value)}
                  placeholder={t(
                    'اكتب كلمة أو جزءاً من آية للبحث في المصحف الشريف كله...',
                    'Enter an Arabic word or phrase to search across the Quran...'
                  )}
                  aria-label={t('البحث في آيات القرآن', 'Search Quran Ayahs')}
                  className="w-full min-h-[42px] ps-10 pe-11 py-2 rounded-xl bg-white dark:bg-slate-950 border border-[#D9B45A]/30 dark:border-slate-800 text-xs text-[#1B1A17] dark:text-[#F6EFDD] outline-none focus:border-[#D9B45A] focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
                />
                {ayahSearchQuery && (
                  <button
                    type="button"
                    onClick={() => setAyahSearchQuery('')}
                    aria-label={t('مسح البحث', 'Clear search')}
                    className="absolute end-1 top-1/2 -translate-y-1/2 min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg text-[#5C5549] dark:text-slate-400 hover:text-[#1B1A17] dark:hover:text-white hover:bg-[#EFE6D1] dark:hover:bg-slate-800 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>

            <div className="p-3 overflow-y-auto space-y-2 min-h-[260px]">
              {ayahSearchQuery.trim().length < 2 ? (
                <div className="text-center py-12 text-xs text-[#5C5549] dark:text-slate-400 space-y-1.5">
                  <p className="font-semibold text-[#1B1A17] dark:text-slate-200">
                    {t('ابحث في آيات القرآن الكريم', 'Search Holy Quran Verses')}
                  </p>
                  <p>
                    {t(
                      'أدخل حرفين على الأقل للبحث الفوري في السور المخزنة محلياً وعبر خادم المصحف المعتمد',
                      'Enter at least 2 characters to search cached and online Quran verses'
                    )}
                  </p>
                </div>
              ) : isSearchingAyahs ? (
                <div className="py-12 text-center flex flex-col items-center gap-2.5 text-xs text-[#5C5549] dark:text-slate-400">
                  <div className="w-7 h-7 rounded-full border-2 border-[#D9B45A] border-t-transparent animate-spin" />
                  <span>{t('جارٍ البحث في آيات المصحف الشريف…', 'Searching Quran verses…')}</span>
                </div>
              ) : ayahSearchResults.length === 0 ? (
                <div className="text-center py-12 text-xs text-[#5C5549] dark:text-slate-400">
                  {t(
                    `لم يتم العثور على آيات مطابقة لعبارة «${ayahSearchQuery}»`,
                    `No matching verses found for "${ayahSearchQuery}"`
                  )}
                </div>
              ) : (
                <>
                  <div className="text-[11px] text-[#8A6418] dark:text-[#D9B45A] font-semibold px-1 tabular-nums">
                    {t(
                      `تم العثور على ${formatLocalizedDigits(ayahSearchResults.length, lang)} نتيجة`,
                      `Found ${ayahSearchResults.length} results`
                    )}
                  </div>
                  {ayahSearchResults.map((match) => {
                    const matchedMeta = SURAHS_LIST[match.surahNumber - 1];
                    const isPlayingThisMatch =
                      isPlayingAudio &&
                      currentSurahNumber === match.surahNumber &&
                      activeAyahNumber === match.ayahNumber;
                    const segments = splitArabicMatchSegments(match.text, ayahSearchQuery);
                    return (
                      <div
                        key={`${match.surahNumber}:${match.ayahNumber}`}
                        className="w-full p-3 rounded-xl bg-white dark:bg-slate-950/70 border border-[#D9B45A]/25 dark:border-slate-800 hover:border-[#D9B45A]/60 transition-all space-y-2"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                          <span className="font-bold text-[#8A6418] dark:text-[#D9B45A] tabular-nums">
                            {t(
                              `سورة ${match.surahName} · الآية ${formatLocalizedDigits(match.ayahNumber, lang)}`,
                              `Surah ${matchedMeta?.englishName || match.surahName} · Ayah ${match.ayahNumber}`
                            )}
                          </span>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => {
                                if (isPlayingThisMatch) {
                                  onPauseAudio();
                                } else {
                                  onPlayAyahAudio(match.ayahNumber, match.surahNumber);
                                }
                              }}
                              className={`min-h-[40px] px-2.5 py-1 rounded-lg border text-[11px] font-bold flex items-center gap-1 cursor-pointer whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A] ${
                                isPlayingThisMatch
                                  ? 'bg-[#D9B45A] border-[#8A6418] text-[#1B1A17]'
                                  : 'bg-[#F6EFDD] dark:bg-slate-900 border-[#D9B45A]/30 dark:border-slate-700 text-[#1B1A17] dark:text-[#F6EFDD] hover:border-[#D9B45A]'
                              }`}
                            >
                              {isPlayingThisMatch ? (
                                <>
                                  <Pause className="w-3 h-3 fill-current" />
                                  <span>{t('إيقاف', 'Pause')}</span>
                                </>
                              ) : (
                                <>
                                  <Volume2 className="w-3 h-3 text-[#8A6418] dark:text-[#D9B45A]" />
                                  <span>{t('استماع', 'Listen')}</span>
                                </>
                              )}
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                onNavigateToAyah(match.surahNumber, match.ayahNumber);
                                onClose();
                              }}
                              className="min-h-[40px] px-2.5 py-1 rounded-lg bg-[#1F3A6E] hover:bg-[#2E5499] text-[#F6EFDD] text-[11px] font-bold flex items-center gap-1 cursor-pointer whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
                            >
                              <BookOpen className="w-3 h-3 text-[#D9B45A]" />
                              <span>{t('انتقال للقراءة', 'Open')}</span>
                            </button>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            onNavigateToAyah(match.surahNumber, match.ayahNumber);
                            onClose();
                          }}
                          className="w-full text-start cursor-pointer hover:opacity-85 transition-opacity focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A] rounded-lg"
                        >
                          <p
                            dir="rtl"
                            lang="ar"
                            className="font-quran text-base sm:text-lg text-[#1B1A17] dark:text-[#F6EFDD] leading-relaxed text-right"
                          >
                            {segments.map((seg, idx) =>
                              seg.matched ? (
                                <mark
                                  key={idx}
                                  className="bg-[#D9B45A]/35 dark:bg-[#D9B45A]/30 text-inherit rounded px-0.5"
                                >
                                  {seg.text}
                                </mark>
                              ) : (
                                <React.Fragment key={idx}>{seg.text}</React.Fragment>
                              )
                            )}
                          </p>
                        </button>
                      </div>
                    );
                  })}
                </>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
};
