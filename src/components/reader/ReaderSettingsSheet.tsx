import React from 'react';
import {
  AlignJustify,
  BookOpen,
  Calendar,
  Columns,
  Globe,
  HardDriveDownload,
  Heart,
  HelpCircle,
  Keyboard,
  LayoutGrid,
  Moon,
  PenLine,
  Share2,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Sprout,
  Sun,
  Type,
  Volume2,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { Ayah } from '../../data/quranService';
import {
  MUSHAF_FONTS_LIST,
  MushafFontId,
  RIWAYAT_LIST,
  RiwayahId,
} from '../../data/quranEditions';
import { AppTheme } from '../../utils/appTheme';
import { clampMushafFontSize } from '../../utils/mushafGestures';
import { formatLocalizedDigits, useLanguage } from '../../utils/i18n';
import { ReaderMode, ReaderTheme } from './readerPrefs';

interface ReaderSettingsSheetProps {
  dialogRef: React.RefObject<HTMLDivElement | null>;
  glassSheetClasses: string;
  isLightPaper: boolean;
  activeAyahContext: {
    ayah: Ayah | null | undefined;
    surahNumber: number;
    surahName: string;
  };
  resolveSurahTitle: (surahNum: number, fallbackArabic: string) => string;
  readerMode: ReaderMode;
  setReaderMode: React.Dispatch<React.SetStateAction<ReaderMode>>;
  fontSize: number;
  setFontSize: React.Dispatch<React.SetStateAction<number>>;
  theme: ReaderTheme;
  handleSelectPaperTheme: (theme: ReaderTheme) => void;
  isRuledLines: boolean;
  setIsRuledLines: React.Dispatch<React.SetStateAction<boolean>>;
  isTajweedActive: boolean;
  onToggleTajweed: () => void;
  onOpenTajweedLegend: () => void;
  isDualPage: boolean;
  setIsDualPage: React.Dispatch<React.SetStateAction<boolean>>;
  appTheme?: AppTheme;
  onToggleAppTheme?: () => void;
  effectiveRiwayah: RiwayahId;
  effectiveRiwayahMeta: { shortAr: string; shortEn: string };
  handleSelectRiwayah: (next: RiwayahId) => void;
  effectiveMushafFont: MushafFontId;
  handleSelectMushafFont: (next: MushafFontId) => void;
  onOpenTadabburModal: (ayah: Ayah, overrideSurahNumber?: number, overrideSurahName?: string) => void;
  onOpenShareModal?: (ayah: Ayah, overrideSurahNumber?: number, overrideSurahName?: string) => void;
  onOpenAudioSheet?: () => void;
  onNavigateView?: (
    view: 'mushaf' | 'memorization' | 'kids' | 'translations' | 'ruqyah' | 'mood' | 'analytics' | 'khatma' | 'tajweed' | 'journal'
  ) => void;
  onOpenKhatmaPlanner?: () => void;
  onCustomizeDock?: () => void;
  onOpenShortcuts: () => void;
  onClose: () => void;
}

export const ReaderSettingsSheet: React.FC<ReaderSettingsSheetProps> = ({
  dialogRef,
  glassSheetClasses,
  isLightPaper,
  activeAyahContext,
  resolveSurahTitle,
  readerMode,
  setReaderMode,
  fontSize,
  setFontSize,
  theme,
  handleSelectPaperTheme,
  isRuledLines,
  setIsRuledLines,
  isTajweedActive,
  onToggleTajweed,
  onOpenTajweedLegend,
  isDualPage,
  setIsDualPage,
  appTheme,
  onToggleAppTheme,
  effectiveRiwayah,
  effectiveRiwayahMeta,
  handleSelectRiwayah,
  effectiveMushafFont,
  handleSelectMushafFont,
  onOpenTadabburModal,
  onOpenShareModal,
  onOpenAudioSheet,
  onNavigateView,
  onOpenKhatmaPlanner,
  onCustomizeDock,
  onOpenShortcuts,
  onClose,
}) => {
  const { lang, t } = useLanguage();

  return (
    <div
      ref={dialogRef}
      role="dialog"
      aria-modal="true"
      aria-label={t('المزيد وإعدادات المصحف', "More & Mus'haf Settings")}
      className={`fixed dock-above-sheet left-1/2 -translate-x-1/2 z-[45] w-[min(94vw,540px)] overflow-y-auto rounded-3xl border backdrop-blur-xl p-4 space-y-4 animate-in fade-in slide-in-from-bottom-2 duration-150 ${glassSheetClasses}`}
    >
      <div className="flex items-center justify-between pb-2 border-b border-current/12">
        <span className="font-bold text-sm font-kufi">
          {t('إعدادات المصحف وأقسام بيان', "Mus'haf Settings & Bayan")}
        </span>
        <button
          type="button"
          onClick={onClose}
          aria-label={t('إغلاق المزيد', 'Close settings')}
          className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl hover:bg-current/5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Section A: Quick Actions on Active Ayah & Audio Sheet */}
      {activeAyahContext.ayah && (
        <div className="space-y-2">
          <div className="text-[11px] font-bold opacity-70">
            {t(
              `سورة ${activeAyahContext.surahName} · الآية ${formatLocalizedDigits(activeAyahContext.ayah.numberInSurah, lang)}`,
              `${resolveSurahTitle(activeAyahContext.surahNumber, activeAyahContext.surahName)} · Ayah ${activeAyahContext.ayah.numberInSurah}`
            )}
          </div>
          <div className="grid grid-cols-3 gap-2 text-xs">
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenTadabburModal(
                  activeAyahContext.ayah!,
                  activeAyahContext.surahNumber,
                  activeAyahContext.surahName
                );
              }}
              className="min-h-[42px] px-2 rounded-xl border border-current/15 hover:bg-current/5 font-bold flex items-center justify-center gap-1.5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
            >
              <PenLine className="w-3.5 h-3.5" />
              <span>{t('التفسير', 'Tafsir')}</span>
            </button>

            {onOpenShareModal && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenShareModal(
                    activeAyahContext.ayah!,
                    activeAyahContext.surahNumber,
                    activeAyahContext.surahName
                  );
                }}
                className="min-h-[42px] px-2 rounded-xl border border-current/15 hover:bg-current/5 font-bold flex items-center justify-center gap-1.5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
              >
                <Share2 className="w-3.5 h-3.5" />
                <span>{t('مشاركة بطاقة', 'Share Card')}</span>
              </button>
            )}

            {onOpenAudioSheet && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenAudioSheet();
                }}
                className="min-h-[42px] px-2 rounded-xl bg-[#1F3A6E] text-[#F6EFDD] font-bold flex items-center justify-center gap-1.5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
              >
                <Volume2 className="w-3.5 h-3.5 text-[#D9B45A]" />
                <span>{t('خيارات الصوت', 'Audio')}</span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* Section B: Display & Mushaf Paper Controls */}
      <div className="space-y-3 pt-2 border-t border-current/12 text-xs">
        <div className="grid grid-cols-2 gap-1.5 bg-current/5 p-1 rounded-xl">
          <button
            type="button"
            aria-pressed={readerMode === 'page'}
            onClick={() => setReaderMode('page')}
            className={`min-h-[40px] rounded-lg font-bold cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A] ${
              readerMode === 'page' ? 'bg-[#1F3A6E] text-[#F6EFDD]' : 'opacity-75'
            }`}
          >
            {t('المصحف (٦٠٤ صفحة)', "Mus'haf (604 Pages)")}
          </button>
          <button
            type="button"
            aria-pressed={readerMode === 'surah'}
            onClick={() => setReaderMode('surah')}
            className={`min-h-[40px] rounded-lg font-bold cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A] ${
              readerMode === 'surah' ? 'bg-[#1F3A6E] text-[#F6EFDD]' : 'opacity-75'
            }`}
          >
            {t('السورة كاملة', 'Full Surah')}
          </button>
        </div>

        <div className="flex items-center justify-between gap-2">
          <span className="font-semibold opacity-80">{t('حجم الخط:', 'Font size:')}</span>
          <div className="flex items-center gap-1.5 border border-current/15 rounded-xl px-1.5 py-1 tabular-nums">
            <button
              type="button"
              onClick={() => setFontSize((s) => clampMushafFontSize(s - 2))}
              aria-label={t('تصغير الخط', 'Decrease font size')}
              className="min-w-[40px] min-h-[40px] rounded-lg flex items-center justify-center hover:bg-current/5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
            >
              <ZoomOut className="w-4 h-4" />
            </button>
            <span className="font-bold min-w-[2.2rem] text-center">
              {formatLocalizedDigits(fontSize, lang)}
            </span>
            <button
              type="button"
              onClick={() => setFontSize((s) => clampMushafFontSize(s + 2))}
              aria-label={t('تكبير الخط', 'Increase font size')}
              className="min-w-[40px] min-h-[40px] rounded-lg flex items-center justify-center hover:bg-current/5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
            >
              <ZoomIn className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="flex items-center justify-between gap-2">
          <span className="font-semibold opacity-80">{t('لون ورق المصحف:', 'Paper theme:')}</span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              aria-pressed={theme === 'parchment'}
              onClick={() => handleSelectPaperTheme('parchment')}
              aria-label={t('ورق نهاري دافئ', 'Warm Parchment')}
              className={`w-10 h-10 rounded-xl bg-[#F6EFDD] border cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A] ${
                theme === 'parchment' ? 'ring-2 ring-[#D9B45A] border-[#1B1A17]' : 'border-slate-400'
              }`}
            />
            <button
              type="button"
              aria-pressed={theme === 'sepia'}
              onClick={() => handleSelectPaperTheme('sepia')}
              aria-label={t('ورق عاجي', 'Ivory Sepia')}
              className={`w-10 h-10 rounded-xl bg-[#f4eedb] border cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A] ${
                theme === 'sepia' ? 'ring-2 ring-[#D9B45A] border-amber-900' : 'border-amber-700/60'
              }`}
            />
            <button
              type="button"
              aria-pressed={theme === 'dark'}
              onClick={() => handleSelectPaperTheme('dark')}
              aria-label={t('حبر ليلي', 'Midnight Ink')}
              className={`w-10 h-10 rounded-xl bg-[#10161F] border cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A] ${
                theme === 'dark' ? 'ring-2 ring-[#D9B45A] border-white' : 'border-slate-600'
              }`}
            />
            <button
              type="button"
              aria-pressed={theme === 'emerald'}
              onClick={() => handleSelectPaperTheme('emerald')}
              aria-label={t('الزمرد الليلي', 'Deep Emerald')}
              className={`w-10 h-10 rounded-xl bg-[#061914] border cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A] ${
                theme === 'emerald' ? 'ring-2 ring-[#D9B45A] border-white' : 'border-emerald-800'
              }`}
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            aria-pressed={isRuledLines}
            onClick={() => setIsRuledLines((r) => !r)}
            className={`min-h-[44px] px-3 rounded-xl border font-bold flex items-center justify-center gap-1.5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A] ${
              isRuledLines ? 'bg-[#1F3A6E] text-[#F6EFDD] border-[#D9B45A]/50' : 'border-current/15'
            }`}
          >
            <AlignJustify className="w-3.5 h-3.5" />
            <span>{t('الأسطر الفاصلة', 'Ruled Lines')}</span>
          </button>

          <button
            type="button"
            onClick={onToggleTajweed}
            disabled={effectiveRiwayah !== 'hafs'}
            title={
              effectiveRiwayah !== 'hafs'
                ? t('ألوان التجويد مخصصة لمصحف حفص العثماني', 'Tajweed colors apply to Hafs Uthmani text')
                : undefined
            }
            className={`min-h-[44px] px-3 rounded-xl border font-bold flex items-center justify-center gap-1.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A] ${
              effectiveRiwayah !== 'hafs'
                ? 'opacity-45 border-current/15 cursor-not-allowed'
                : isTajweedActive
                ? 'bg-[#1F3A6E] text-[#F6EFDD] border-[#D9B45A]/50 cursor-pointer'
                : 'border-current/15 hover:bg-current/5 cursor-pointer'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>
              {effectiveRiwayah !== 'hafs'
                ? t('التجويد (حفص)', 'Tajweed (Hafs)')
                : t('ألوان التجويد', 'Tajweed Colors')}
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenTajweedLegend();
            }}
            className="min-h-[44px] px-3 rounded-xl border border-current/15 hover:bg-current/5 font-semibold flex items-center justify-center gap-1.5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
          >
            <HelpCircle className="w-3.5 h-3.5" />
            <span>{t('دليل التجويد', 'Tajweed Key')}</span>
          </button>

          {readerMode === 'surah' ? (
            <button
              type="button"
              onClick={() => setIsDualPage((d) => !d)}
              className={`hidden md:flex min-h-[44px] px-3 rounded-xl border font-semibold items-center justify-center gap-1.5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A] ${
                isDualPage ? 'bg-[#1F3A6E] text-[#F6EFDD] border-[#D9B45A]/50' : 'border-current/15'
              }`}
            >
              <Columns className="w-3.5 h-3.5" />
              <span>{isDualPage ? t('صفحتان', 'Two Pages') : t('صفحة واحدة', 'Single Page')}</span>
            </button>
          ) : (
            onToggleAppTheme && (
              <button
                type="button"
                onClick={onToggleAppTheme}
                className="min-h-[44px] px-3 rounded-xl border border-current/15 hover:bg-current/5 font-semibold flex items-center justify-center gap-1.5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
              >
                {appTheme === 'dark' ? (
                  <Sun className="w-3.5 h-3.5 text-[#D9B45A]" />
                ) : (
                  <Moon className="w-3.5 h-3.5 text-[#1F3A6E]" />
                )}
                <span>{appTheme === 'dark' ? t('نهاري', 'Day') : t('ليلي', 'Night')}</span>
              </button>
            )
          )}
        </div>
      </div>

      {/* Section B2: Quranic Riwayah & Mus'haf Font Selector */}
      <div className="space-y-3 pt-2 border-t border-current/12 text-xs">
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-[11px] font-bold opacity-80">
              <BookOpen className="w-3.5 h-3.5" />
              <span>{t('الرواية والقراءة القرآنية', 'Quranic Narration (Riwayah)')}</span>
            </div>
            <span className={`text-[11px] font-bold ${isLightPaper ? 'text-[#8A6418]' : 'text-[#D9B45A]'}`}>
              {lang === 'ar' ? effectiveRiwayahMeta.shortAr : effectiveRiwayahMeta.shortEn}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {RIWAYAT_LIST.map((r) => {
              const isSelected = effectiveRiwayah === r.id;
              return (
                <button
                  key={r.id}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => handleSelectRiwayah(r.id)}
                  className={`min-h-[52px] px-3 py-2 rounded-xl border text-start flex flex-col justify-center gap-0.5 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A] ${
                    isSelected
                      ? 'bg-[#1F3A6E] text-[#F6EFDD] border-[#D9B45A]/60 shadow-sm'
                      : 'border-current/15 hover:bg-current/5'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 w-full">
                    <span className="font-bold text-xs">{lang === 'ar' ? r.nameAr : r.nameEn}</span>
                    {r.hasPerAyahAudio && (
                      <Volume2
                        className={`w-3.5 h-3.5 shrink-0 ${isSelected ? 'text-[#D9B45A]' : 'opacity-60'}`}
                        aria-label={t('تلاوة صوتية متوفرة', 'Audio recitation available')}
                      />
                    )}
                  </div>
                  <span className={`text-[10px] leading-snug ${isSelected ? 'text-[#F6EFDD]/80' : 'opacity-65'}`}>
                    {lang === 'ar' ? r.regionAr : r.regionEn}
                  </span>
                </button>
              );
            })}
          </div>

          {effectiveRiwayah !== 'hafs' && (
            <div
              className={`px-3 py-2 rounded-xl border text-[11px] leading-relaxed ${
                isLightPaper
                  ? 'bg-[#EFE6D1]/70 border-[#8A6418]/25 text-[#5C5549]'
                  : 'bg-[#172235]/70 border-[#D9B45A]/25 text-[#F6EFDD]/80'
              }`}
            >
              {effectiveRiwayah === 'warsh'
                ? t(
                    'تُعرض الآيات برواية ورش عن نافع مع دعم القراء المتخصصين برواية ورش، بينما تبقى ألوان التجويد مخصصة لمصحف حفص العثماني.',
                    'Verses follow Warsh an Nafi with matching Warsh audio reciters; Tajweed rule colors apply to Hafs Uthmani script.'
                  )
                : t(
                    'تُعرض الآيات بنص الرواية المختارة. التلاوة الصوتية وألوان التجويد حالياً وفق مصحف حفص العثماني.',
                    'Verses follow the selected narration script. Audio recitations and Tajweed colors currently follow Hafs.'
                  )}
            </div>
          )}
        </div>

        <div className="space-y-2 pt-1">
          <div className="flex items-center gap-1.5 text-[11px] font-bold opacity-80">
            <Type className="w-3.5 h-3.5" />
            <span>{t('خط كتابة المصحف', "Mus'haf Calligraphy Font")}</span>
          </div>
          <div className="space-y-1.5">
            {MUSHAF_FONTS_LIST.map((font) => {
              const isSelected = effectiveMushafFont === font.id;
              return (
                <button
                  key={font.id}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => handleSelectMushafFont(font.id)}
                  className={`w-full min-h-[54px] px-3 py-2 rounded-xl border text-start flex items-center justify-between gap-3 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A] ${
                    isSelected
                      ? 'bg-[#1F3A6E] text-[#F6EFDD] border-[#D9B45A]/60 shadow-sm'
                      : 'border-current/15 hover:bg-current/5'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="font-bold text-xs truncate">
                      {lang === 'ar' ? font.nameAr : font.nameEn}
                    </div>
                    <div className={`text-[10px] truncate ${isSelected ? 'text-[#F6EFDD]/80' : 'opacity-65'}`}>
                      {lang === 'ar' ? font.descAr : font.descEn}
                    </div>
                  </div>
                  <span
                    dir="rtl"
                    lang="ar"
                    className={`text-base sm:text-lg shrink-0 ${
                      isSelected ? 'text-[#D9B45A]' : isLightPaper ? 'text-[#1B1A17]' : 'text-[#F6EFDD]'
                    }`}
                    style={{ fontFamily: font.cssFamily }}
                  >
                    {font.sampleText}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Section C: Bayan Sections Navigation */}
      {onNavigateView && (
        <div className="space-y-2 pt-2 border-t border-current/12 text-xs">
          <div className="flex items-center gap-1.5 text-[11px] font-bold opacity-70">
            <LayoutGrid className="w-3.5 h-3.5" />
            <span>{t('أقسام بيان القرآنية', 'Bayan Sections')}</span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {[
              { id: 'translations' as const, label: t('ترجمات المعاني', 'Translations'), icon: Globe },
              { id: 'ruqyah' as const, label: t('الرقية الشرعية', 'Ruqyah'), icon: ShieldCheck },
              { id: 'khatma' as const, label: t('الختمات', 'Khatmas'), icon: Sparkles },
              { id: 'tajweed' as const, label: t('موسوعة التجويد', 'Tajweed Guide'), icon: HelpCircle },
              { id: 'kids' as const, label: t('تحفيظ الصغار', 'Kids Hifz'), icon: Sprout },
              { id: 'mood' as const, label: t('القرآن حياتي', 'Quran & Mood'), icon: Heart },
              { id: 'analytics' as const, label: t('سجل الختمات', 'Reading Log'), icon: Calendar },
              { id: 'journal' as const, label: t('مفكرتي', 'My Notes'), icon: PenLine },
            ].map((sec) => {
              const Icon = sec.icon;
              return (
                <button
                  key={sec.id}
                  type="button"
                  onClick={() => {
                    onClose();
                    onNavigateView(sec.id);
                  }}
                  className="min-h-[42px] px-2.5 py-2 rounded-xl border border-current/15 hover:bg-current/5 font-semibold flex items-center gap-2 cursor-pointer text-start focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
                >
                  <Icon className={`w-4 h-4 shrink-0 ${isLightPaper ? 'text-[#1F3A6E]' : 'text-[#D9B45A]'}`} />
                  <span className="truncate">{sec.label}</span>
                </button>
              );
            })}
            {onOpenKhatmaPlanner && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenKhatmaPlanner();
                }}
                className="min-h-[42px] px-2.5 py-2 rounded-xl border border-current/15 hover:bg-current/5 font-semibold flex items-center gap-2 cursor-pointer text-start focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
              >
                <BookOpen className={`w-4 h-4 shrink-0 ${isLightPaper ? 'text-[#1F3A6E]' : 'text-[#D9B45A]'}`} />
                <span className="truncate">{t('مخطط الورد', 'Daily Wird')}</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                onClose();
                onNavigateView('analytics');
              }}
              className="min-h-[42px] px-2.5 py-2 rounded-xl border border-current/15 hover:bg-current/5 font-semibold flex items-center gap-2 cursor-pointer text-start focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
            >
              <HardDriveDownload className={`w-4 h-4 shrink-0 ${isLightPaper ? 'text-[#1F3A6E]' : 'text-[#D9B45A]'}`} />
              <span className="truncate">{t('مكتبة دون اتصال', 'Offline Library')}</span>
            </button>
            {onCustomizeDock && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onCustomizeDock();
                }}
                className="min-h-[42px] px-2.5 py-2 rounded-xl border border-current/15 hover:bg-current/5 font-semibold flex items-center gap-2 cursor-pointer text-start focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
              >
                <SlidersHorizontal className={`w-4 h-4 shrink-0 ${isLightPaper ? 'text-[#1F3A6E]' : 'text-[#D9B45A]'}`} />
                <span className="truncate">{t('ترتيب الشريط', 'Reorder Dock')}</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenShortcuts();
              }}
              className="min-h-[42px] px-2.5 py-2 rounded-xl border border-current/15 hover:bg-current/5 font-semibold flex items-center gap-2 cursor-pointer text-start focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
            >
              <Keyboard className={`w-4 h-4 shrink-0 ${isLightPaper ? 'text-[#1F3A6E]' : 'text-[#D9B45A]'}`} />
              <span className="truncate">{t('الاختصارات والإيماءات', 'Shortcuts Guide')}</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
