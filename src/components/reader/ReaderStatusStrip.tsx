import React from 'react';
import {
  Bookmark,
  ChevronsDown,
  Highlighter,
  Minus,
  Pause,
  PenLine,
  Play,
  Plus,
  Share2,
  SlidersHorizontal,
  Volume2,
  X,
} from 'lucide-react';
import { Ayah } from '../../data/quranService';
import { Reciter, getReciterDisplayName } from '../../data/reciters';
import { MAX_AUTO_SCROLL_SPEED, MIN_AUTO_SCROLL_SPEED } from '../../utils/mushafGestures';
import { formatLocalizedDigits, formatSpeedLabel, useLanguage } from '../../utils/i18n';
import { ActiveDockSheet } from './readerPrefs';

export interface ManualHighlightTarget {
  ayah: Ayah;
  surahNumber: number;
  surahName: string;
}

interface ReaderStatusStripProps {
  statusStripRef: React.RefObject<HTMLDivElement | null>;
  isLightPaper: boolean;
  glassDockClasses: string;
  isPlayingAudio?: boolean;
  isAutoScrolling: boolean;
  isAutoScrollPaused: boolean;
  setIsAutoScrollPaused: React.Dispatch<React.SetStateAction<boolean>>;
  isAdvancingPageUi: boolean;
  autoAdvancePage: boolean;
  autoScrollSpeed: number;
  scrollMode: 'reciter-sync' | 'manual-speed';
  isManualHighlightMode: boolean;
  manualHighlight: ManualHighlightTarget | null;
  selectedReciter?: Reciter;
  activeAyahNumber: number;
  bookmarksBySurah: Record<number, number>;
  ayahRefs: React.MutableRefObject<Record<string, HTMLElement | null>>;
  programmaticSmoothScrollUntilRef: React.MutableRefObject<number>;
  resolveSurahTitle: (surahNum: number, fallbackArabic: string) => string;
  onOpenTadabburModal: (ayah: Ayah, overrideSurahNumber?: number, overrideSurahName?: string) => void;
  onOpenShareModal?: (ayah: Ayah, overrideSurahNumber?: number, overrideSurahName?: string) => void;
  onOpenAudioSheet?: () => void;
  onAyahAudioSelect?: (ayahNumber: number, surahNumber?: number) => void;
  onToggleBookmark: (ayahNumber: number, surahNumber: number) => void;
  onClearManualHighlight: () => void;
  onReturnToReciter: () => void;
  onToggleManualHighlightMode: () => void;
  onOpenDockSheet: (sheet: ActiveDockSheet) => void;
  onSpeedHoldStart: (direction: 1 | -1) => void;
  onClearSpeedHoldTimers: () => void;
  onSpeedStepClick: (direction: 1 | -1) => void;
}

export const ReaderStatusStrip: React.FC<ReaderStatusStripProps> = ({
  statusStripRef,
  isLightPaper,
  glassDockClasses,
  isPlayingAudio,
  isAutoScrolling,
  isAutoScrollPaused,
  setIsAutoScrollPaused,
  isAdvancingPageUi,
  autoAdvancePage,
  autoScrollSpeed,
  scrollMode,
  isManualHighlightMode,
  manualHighlight,
  selectedReciter,
  activeAyahNumber,
  bookmarksBySurah,
  ayahRefs,
  programmaticSmoothScrollUntilRef,
  resolveSurahTitle,
  onOpenTadabburModal,
  onOpenShareModal,
  onOpenAudioSheet,
  onAyahAudioSelect,
  onToggleBookmark,
  onClearManualHighlight,
  onReturnToReciter,
  onToggleManualHighlightMode,
  onOpenDockSheet,
  onSpeedHoldStart,
  onClearSpeedHoldTimers,
  onSpeedStepClick,
}) => {
  const { lang, t } = useLanguage();

  return (
    <div
      ref={statusStripRef}
      className="fixed dock-above-strip left-1/2 -translate-x-1/2 z-[42] w-[min(94vw,540px)] space-y-1.5 animate-in fade-in slide-in-from-bottom-2 duration-150"
    >
      {manualHighlight && (
        <div
          className={`px-3 py-1.5 rounded-2xl border backdrop-blur-xl flex items-center justify-between gap-2 text-[11px] font-semibold ${
            isLightPaper
              ? 'bg-[#FBF7EE]/95 border-[#8A6418]/40 text-[#1B1A17] shadow-lg'
              : 'bg-[#10161F]/95 border-[#D9B45A]/45 text-[#E9E3D3] shadow-xl'
          }`}
        >
          <button
            type="button"
            onClick={() => {
              const key = `${manualHighlight.surahNumber}:${manualHighlight.ayah.numberInSurah}`;
              const el = ayahRefs.current[key];
              if (el) {
                programmaticSmoothScrollUntilRef.current = performance.now() + 750;
                el.scrollIntoView({ behavior: 'smooth', block: 'center' });
              }
            }}
            className="flex items-center gap-1.5 min-w-0 cursor-pointer hover:opacity-80 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
            title={t('التمرير إلى الآية المظلّلة', 'Scroll to highlighted Ayah')}
          >
            <Highlighter className="w-3.5 h-3.5 text-[#D9B45A] shrink-0" />
            <span className="truncate font-bold">
              {t(
                `محددة: ${manualHighlight.surahName} · ${formatLocalizedDigits(manualHighlight.ayah.numberInSurah, lang)}`,
                `Selected: ${resolveSurahTitle(manualHighlight.surahNumber, manualHighlight.surahName)} · ${manualHighlight.ayah.numberInSurah}`
              )}
            </span>
          </button>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => {
                onOpenTadabburModal(
                  manualHighlight.ayah,
                  manualHighlight.surahNumber,
                  manualHighlight.surahName
                );
              }}
              title={t('التفسير والتدبر دون إيقاف الصوت', 'Tafsir & Reflection without stopping audio')}
              className={`min-h-[32px] px-2 rounded-lg border text-[11px] font-bold flex items-center gap-1 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A] ${
                isLightPaper
                  ? 'border-[#8A6418]/30 text-[#6F4E0E] hover:bg-[#8A6418]/10'
                  : 'border-[#D9B45A]/35 text-[#D9B45A] hover:bg-[#D9B45A]/15'
              }`}
            >
              <PenLine className="w-3 h-3" />
              <span>{t('تدبّر', 'Reflect')}</span>
            </button>

            <button
              type="button"
              onClick={() =>
                onToggleBookmark(manualHighlight.ayah.numberInSurah, manualHighlight.surahNumber)
              }
              aria-label={t('حفظ علامة وقف', 'Bookmark Ayah')}
              title={t('علامة وقف', 'Bookmark')}
              className={`min-w-[32px] min-h-[32px] rounded-lg border flex items-center justify-center cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A] ${
                bookmarksBySurah[manualHighlight.surahNumber] === manualHighlight.ayah.numberInSurah
                  ? 'bg-[#D9B45A]/25 border-[#D9B45A] text-[#8A6418] dark:text-[#D9B45A]'
                  : 'border-current/20 hover:bg-current/5'
              }`}
            >
              <Bookmark
                className={`w-3.5 h-3.5 ${
                  bookmarksBySurah[manualHighlight.surahNumber] === manualHighlight.ayah.numberInSurah
                    ? 'fill-current'
                    : ''
                }`}
              />
            </button>

            {onOpenShareModal && (
              <button
                type="button"
                onClick={() =>
                  onOpenShareModal(
                    manualHighlight.ayah,
                    manualHighlight.surahNumber,
                    manualHighlight.surahName
                  )
                }
                aria-label={t('مشاركة بطاقة', 'Share card')}
                title={t('بطاقة مشاركة', 'Share card')}
                className="min-w-[32px] min-h-[32px] rounded-lg border border-current/20 hover:bg-current/5 flex items-center justify-center cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
              >
                <Share2 className="w-3.5 h-3.5" />
              </button>
            )}

            {isAutoScrolling && (
              <button
                type="button"
                onClick={() => setIsAutoScrollPaused((p) => !p)}
                title={
                  isAutoScrollPaused
                    ? t('متابعة التمرير الآلي مع إبقاء التظليل', 'Resume auto-scroll while keeping highlight')
                    : t('إيقاف التمرير الآلي مؤقتًا للتأمل', 'Pause auto-scroll for reflection')
                }
                className={`min-h-[32px] px-2 rounded-lg border text-[11px] font-bold flex items-center gap-1 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A] ${
                  isAutoScrollPaused
                    ? 'bg-[#D9B45A] border-[#D9B45A] text-[#1B1A17]'
                    : 'border-current/20 hover:bg-current/5'
                }`}
              >
                {isAutoScrollPaused ? (
                  <>
                    <Play className="w-3 h-3 fill-current" />
                    <span>{t('متابعة', 'Resume')}</span>
                  </>
                ) : (
                  <>
                    <Pause className="w-3 h-3" />
                    <span className="hidden sm:inline">{t('تثبيت', 'Hold')}</span>
                  </>
                )}
              </button>
            )}

            {onAyahAudioSelect && (
              <button
                type="button"
                onClick={() => {
                  onAyahAudioSelect(manualHighlight.ayah.numberInSurah, manualHighlight.surahNumber);
                  onClearManualHighlight();
                }}
                title={t('نقل قراءة الشيخ لهذه الآية', 'Move Sheikh recitation to this Ayah')}
                className="min-h-[32px] px-2 rounded-lg bg-[#1F3A6E] hover:bg-[#2E5499] text-[#F6EFDD] text-[11px] font-bold flex items-center gap-1 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
              >
                <Volume2 className="w-3 h-3 text-[#D9B45A]" />
                <span className="hidden sm:inline">{t('استماع', 'Listen')}</span>
              </button>
            )}

            <button
              type="button"
              onClick={onClearManualHighlight}
              aria-label={t('إلغاء التحديد اليدوي', 'Clear manual highlight')}
              title={t('إلغاء التحديد واستئناف التمرير', 'Clear highlight & resume scroll')}
              className="min-w-[32px] min-h-[32px] rounded-lg hover:bg-current/10 flex items-center justify-center cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {(isPlayingAudio || isAutoScrolling) && (
        <div className={`px-3 py-1.5 rounded-full border backdrop-blur-xl flex items-center justify-between gap-2 text-[11px] font-semibold ${glassDockClasses}`}>
          {isPlayingAudio ? (
            <>
              <div className="flex items-center gap-1.5 min-w-0">
                <Volume2 className={`w-3.5 h-3.5 shrink-0 ${isLightPaper ? 'text-[#1F3A6E]' : 'text-[#D9B45A]'}`} />
                <span className="truncate">
                  {selectedReciter
                    ? getReciterDisplayName(selectedReciter, lang).split(' ').slice(0, 2).join(' ')
                    : t('تلاوة', 'Reciting')}{' '}
                  · {t(`الآية ${formatLocalizedDigits(activeAyahNumber, lang)}`, `Ayah ${activeAyahNumber}`)}
                </span>
                {(manualHighlight || scrollMode === 'manual-speed' || isManualHighlightMode) && (
                  <button
                    type="button"
                    onClick={onReturnToReciter}
                    title={t('العودة والتركيز على آية الشيخ الآن', "Return to the Sheikh's live Ayah")}
                    className={`min-h-[30px] px-2 rounded-full text-[10px] font-bold shrink-0 cursor-pointer border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A] ${
                      isLightPaper
                        ? 'border-[#1F3A6E]/30 bg-[#1F3A6E]/10 text-[#1F3A6E] hover:bg-[#1F3A6E]/15'
                        : 'border-[#D9B45A]/35 bg-[#D9B45A]/15 text-[#D9B45A] hover:bg-[#D9B45A]/25'
                    }`}
                  >
                    {t('للقارئ', 'Reciter')}
                  </button>
                )}
              </div>

              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={onToggleManualHighlightMode}
                  aria-pressed={isManualHighlightMode}
                  title={t(
                    'تظليل يدوي: اضغط على أي آية للتحديد والتدبر دون قطع الصوت',
                    'Manual Highlight: tap any Ayah to select & reflect without interrupting audio'
                  )}
                  className={`min-h-[32px] px-2 rounded-full text-[11px] font-bold flex items-center gap-1 border cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A] ${
                    isManualHighlightMode
                      ? 'bg-[#D9B45A] border-[#D9B45A] text-[#1B1A17]'
                      : isLightPaper
                      ? 'border-[#8A6418]/25 text-[#1B1A17] hover:bg-current/5'
                      : 'border-[#D9B45A]/25 text-[#E9E3D3] hover:bg-current/5'
                  }`}
                >
                  <Highlighter className="w-3 h-3 shrink-0" />
                  <span>{t('تظليل يدوي', 'Highlight')}</span>
                </button>

                <button
                  type="button"
                  onClick={() => onOpenDockSheet('autoscroll')}
                  title={t('سرعة التمرير الآلي البطيء أثناء الاستماع', 'Slow auto-scroll settings while listening')}
                  className={`min-h-[32px] px-2 rounded-full text-[11px] font-bold flex items-center gap-1 border cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A] ${
                    scrollMode === 'manual-speed' && isAutoScrolling
                      ? isLightPaper
                        ? 'border-[#1F3A6E]/35 bg-[#1F3A6E]/10 text-[#1F3A6E]'
                        : 'border-[#D9B45A]/45 bg-[#D9B45A]/15 text-[#D9B45A]'
                      : 'border-current/20 hover:bg-current/5'
                  }`}
                >
                  <ChevronsDown className="w-3 h-3 shrink-0" />
                  <span className="tabular-nums">
                    {scrollMode === 'manual-speed' && isAutoScrolling
                      ? formatSpeedLabel(autoScrollSpeed, lang)
                      : t('تمرير', 'Scroll')}
                  </span>
                </button>

                {onOpenAudioSheet && (
                  <button
                    type="button"
                    onClick={onOpenAudioSheet}
                    className={`min-h-[32px] px-2.5 rounded-full text-[11px] font-bold cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A] ${
                      isLightPaper
                        ? 'bg-[#1F3A6E] text-[#F6EFDD]'
                        : 'bg-[#D9B45A] text-[#1B1A17]'
                    }`}
                  >
                    {t('الصوت', 'Audio')}
                  </button>
                )}
              </div>
            </>
          ) : (
            <>
              <div className="flex items-center gap-1.5 min-w-0">
                <ChevronsDown className={`w-3.5 h-3.5 shrink-0 ${isLightPaper ? 'text-[#1F3A6E]' : 'text-[#D9B45A]'}`} />
                <span className="truncate">
                  {isAutoScrollPaused && manualHighlight
                    ? t('متوقف للتدبّر', 'Paused to reflect')
                    : isAdvancingPageUi
                    ? t('انتقال للصفحة التالية…', 'Turning page…')
                    : autoAdvancePage
                    ? t('تمرير آلي متواصل', 'Continuous Scroll')
                    : t('تمرير آلي', 'Auto Scroll')}
                </span>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={onToggleManualHighlightMode}
                  aria-pressed={isManualHighlightMode}
                  title={t(
                    'تظليل يدوي: اضغط على أي آية للتحديد والتأمل مع التمرير الآلي',
                    'Manual Highlight: tap any Ayah to select & reflect during auto-scroll'
                  )}
                  className={`min-h-[32px] px-2 rounded-full text-[11px] font-bold flex items-center gap-1 border cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A] ${
                    isManualHighlightMode
                      ? 'bg-[#D9B45A] border-[#D9B45A] text-[#1B1A17]'
                      : isLightPaper
                      ? 'border-[#8A6418]/25 text-[#1B1A17] hover:bg-current/5'
                      : 'border-[#D9B45A]/25 text-[#E9E3D3] hover:bg-current/5'
                  }`}
                >
                  <Highlighter className="w-3 h-3 shrink-0" />
                  <span className="hidden xs:inline sm:inline">{t('تظليل', 'Mark')}</span>
                </button>

                <div
                  dir="ltr"
                  className={`flex items-center rounded-full border p-0.5 ${
                    isLightPaper
                      ? 'border-[#8A6418]/25 bg-[#EFE6D1]/70'
                      : 'border-[#D9B45A]/25 bg-[#172235]/80'
                  }`}
                >
                  <button
                    type="button"
                    disabled={autoScrollSpeed <= MIN_AUTO_SCROLL_SPEED}
                    onPointerDown={() => onSpeedHoldStart(-1)}
                    onPointerUp={onClearSpeedHoldTimers}
                    onPointerLeave={onClearSpeedHoldTimers}
                    onPointerCancel={onClearSpeedHoldTimers}
                    onClick={() => onSpeedStepClick(-1)}
                    aria-label={t('إبطاء سرعة التمرير', 'Decrease scroll speed')}
                    title={t('إبطاء التمرير (اضغط باستمرار للتدرج)', 'Slow down (hold to step)')}
                    className="min-w-[32px] min-h-[30px] rounded-full flex items-center justify-center hover:bg-current/10 disabled:opacity-35 cursor-pointer disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>

                  <button
                    type="button"
                    onClick={() => onOpenDockSheet('autoscroll')}
                    aria-label={t('السرعة الحالية وفتح الإعدادات', 'Current speed and settings')}
                    className={`min-w-[46px] min-h-[30px] px-1 rounded-full text-[11px] font-bold tabular-nums cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A] ${
                      isLightPaper
                        ? 'text-[#1F3A6E] hover:bg-current/5'
                        : 'text-[#D9B45A] hover:bg-current/5'
                    }`}
                  >
                    {formatSpeedLabel(autoScrollSpeed, lang)}
                  </button>

                  <button
                    type="button"
                    disabled={autoScrollSpeed >= MAX_AUTO_SCROLL_SPEED}
                    onPointerDown={() => onSpeedHoldStart(1)}
                    onPointerUp={onClearSpeedHoldTimers}
                    onPointerLeave={onClearSpeedHoldTimers}
                    onPointerCancel={onClearSpeedHoldTimers}
                    onClick={() => onSpeedStepClick(1)}
                    aria-label={t('زيادة سرعة التمرير', 'Increase scroll speed')}
                    title={t('تسريع التمرير (اضغط باستمرار للتدرج)', 'Speed up (hold to step)')}
                    className="min-w-[32px] min-h-[30px] rounded-full flex items-center justify-center hover:bg-current/10 disabled:opacity-35 cursor-pointer disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => onOpenDockSheet('autoscroll')}
                  aria-label={t('إعدادات التمرير الآلي', 'Auto-scroll settings')}
                  className="min-w-[32px] min-h-[32px] rounded-full flex items-center justify-center hover:bg-current/10 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
                >
                  <SlidersHorizontal className="w-3.5 h-3.5" />
                </button>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
};
