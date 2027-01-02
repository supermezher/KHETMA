import React from 'react';
import {
  ChevronsDown,
  Highlighter,
  Minus,
  Pause,
  Plus,
  Radio,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import {
  AUTO_SCROLL_PRESETS,
  MAX_AUTO_SCROLL_SPEED,
  MIN_AUTO_SCROLL_SPEED,
  clampAutoScrollSpeed,
  computeAutoScrollPxPerSec,
} from '../../utils/mushafGestures';
import {
  formatLocalizedDigits,
  formatSpeedLabel,
  getAutoScrollPresetLabel,
  useLanguage,
} from '../../utils/i18n';

interface AutoScrollSheetProps {
  dialogRef: React.RefObject<HTMLDivElement | null>;
  glassSheetClasses: string;
  isLightPaper: boolean;
  isPlayingAudio?: boolean;
  scrollMode: 'reciter-sync' | 'manual-speed';
  setScrollMode: React.Dispatch<React.SetStateAction<'reciter-sync' | 'manual-speed'>>;
  isAutoScrolling: boolean;
  setIsAutoScrolling: React.Dispatch<React.SetStateAction<boolean>>;
  setIsAutoScrollPaused: React.Dispatch<React.SetStateAction<boolean>>;
  isManualHighlightMode: boolean;
  hasManualHighlight: boolean;
  handleToggleManualHighlightMode: () => void;
  autoScrollSpeed: number;
  setAutoScrollSpeed: React.Dispatch<React.SetStateAction<number>>;
  fontSize: number;
  adaptiveScrollPace: boolean;
  setAdaptiveScrollPace: React.Dispatch<React.SetStateAction<boolean>>;
  pauseAtAyahEnds: boolean;
  setPauseAtAyahEnds: React.Dispatch<React.SetStateAction<boolean>>;
  autoAdvancePage: boolean;
  setAutoAdvancePage: React.Dispatch<React.SetStateAction<boolean>>;
  handleSpeedHoldStart: (direction: 1 | -1) => void;
  clearSpeedHoldTimers: () => void;
  handleSpeedStepClick: (direction: 1 | -1) => void;
  onClose: () => void;
}

export const AutoScrollSheet: React.FC<AutoScrollSheetProps> = ({
  dialogRef,
  glassSheetClasses,
  isLightPaper,
  isPlayingAudio,
  scrollMode,
  setScrollMode,
  isAutoScrolling,
  setIsAutoScrolling,
  setIsAutoScrollPaused,
  isManualHighlightMode,
  hasManualHighlight,
  handleToggleManualHighlightMode,
  autoScrollSpeed,
  setAutoScrollSpeed,
  fontSize,
  adaptiveScrollPace,
  setAdaptiveScrollPace,
  pauseAtAyahEnds,
  setPauseAtAyahEnds,
  autoAdvancePage,
  setAutoAdvancePage,
  handleSpeedHoldStart,
  clearSpeedHoldTimers,
  handleSpeedStepClick,
  onClose,
}) => {
  const { lang, t } = useLanguage();

  return (
    <div
      ref={dialogRef}
      role="dialog"
      aria-modal="true"
      aria-label={t('إعدادات التمرير التلقائي', 'Auto-scroll settings')}
      className={`fixed dock-above-sheet left-1/2 -translate-x-1/2 z-[45] w-[min(94vw,520px)] overflow-y-auto rounded-3xl border backdrop-blur-xl p-4 space-y-3.5 animate-in fade-in slide-in-from-bottom-2 duration-150 ${glassSheetClasses}`}
    >
      <div className="flex items-center justify-between pb-2 border-b border-current/12 text-xs">
        <div className="flex items-center gap-1.5 font-bold">
          <SlidersHorizontal className={`w-4 h-4 ${isLightPaper ? 'text-[#8A6418]' : 'text-[#D9B45A]'}`} />
          <span>{t('إعدادات القراءة الآلية', 'Auto-Scroll Settings')}</span>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label={t('إغلاق', 'Close')}
          className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl hover:bg-current/5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {isPlayingAudio && (
        <div className="grid grid-cols-2 gap-1.5 bg-current/5 p-1 rounded-xl text-xs">
          <button
            type="button"
            aria-pressed={scrollMode === 'reciter-sync'}
            onClick={() => {
              setScrollMode('reciter-sync');
              setIsAutoScrolling(true);
            }}
            className={`min-h-[40px] rounded-lg font-bold flex items-center justify-center gap-1.5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A] ${
              scrollMode === 'reciter-sync' ? 'bg-[#1F3A6E] text-[#F6EFDD]' : 'opacity-75'
            }`}
          >
            <Radio className="w-3.5 h-3.5" />
            <span>{t('مزامنة القارئ', 'Sync Reciter')}</span>
          </button>
          <button
            type="button"
            aria-pressed={scrollMode === 'manual-speed'}
            onClick={() => {
              setScrollMode('manual-speed');
              setIsAutoScrolling(true);
            }}
            className={`min-h-[40px] rounded-lg font-bold cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A] ${
              scrollMode === 'manual-speed' ? 'bg-[#D9B45A] text-[#1B1A17]' : 'opacity-75'
            }`}
          >
            <span>
              {t('سرعة حرة', 'Free Speed')} ({formatSpeedLabel(MIN_AUTO_SCROLL_SPEED, lang)}–
              {formatSpeedLabel(MAX_AUTO_SCROLL_SPEED, lang)})
            </span>
          </button>
        </div>
      )}

      <button
        type="button"
        aria-pressed={isManualHighlightMode}
        onClick={handleToggleManualHighlightMode}
        className={`w-full min-h-[42px] px-3 py-2 rounded-xl border text-xs flex items-center justify-between gap-2 cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A] ${
          isManualHighlightMode
            ? 'bg-[#D9B45A]/15 border-[#D9B45A]/60 text-[#6F4E0E] dark:text-[#D9B45A]'
            : 'border-current/15 hover:bg-current/5'
        }`}
      >
        <div className="flex items-center gap-2 text-start min-w-0">
          <Highlighter className="w-4 h-4 shrink-0 text-[#D9B45A]" />
          <div className="min-w-0">
            <div className="font-bold">
              {t('التظليل اليدوي مع التمرير الآلي', 'Manual Highlight with Auto-Scroll')}
            </div>
            <div className="text-[11px] opacity-75 truncate">
              {t(
                'تظليل أي آية للتدبر مع وقفة تلقائية للتمرير دون قطع التلاوة',
                'Tap any Ayah to pause scroll & reflect without interrupting audio'
              )}
            </div>
          </div>
        </div>
        <span
          className={`px-2 py-0.5 rounded-md text-[11px] font-bold shrink-0 ${
            isManualHighlightMode ? 'bg-[#D9B45A] text-[#1B1A17]' : 'bg-current/10 opacity-80'
          }`}
        >
          {isManualHighlightMode ? t('مفعّل', 'ON') : t('إيقاف', 'OFF')}
        </span>
      </button>

      {/* 3 Quranic Pace Presets */}
      <div className="grid grid-cols-3 gap-1.5 text-xs">
        {AUTO_SCROLL_PRESETS.map((preset) => {
          const isSelected = Math.abs(autoScrollSpeed - preset.speed) < 0.05;
          return (
            <button
              key={preset.id}
              type="button"
              aria-pressed={isSelected}
              onClick={() => {
                setAutoScrollSpeed(preset.speed);
                setScrollMode('manual-speed');
                setIsAutoScrolling(true);
                setIsAutoScrollPaused(false);
              }}
              className={`min-h-[44px] px-2 py-1.5 rounded-xl border flex flex-col items-center justify-center gap-0.5 cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A] ${
                isSelected
                  ? 'bg-[#1F3A6E] text-[#F6EFDD] border-[#D9B45A]'
                  : 'border-current/15 hover:bg-current/5'
              }`}
            >
              <span className="font-bold whitespace-nowrap">
                {getAutoScrollPresetLabel(preset.id, lang)}
              </span>
              <span className={`text-[10px] tabular-nums ${isSelected ? 'text-[#D9B45A]' : 'opacity-65'}`}>
                {formatSpeedLabel(preset.speed, lang)}
              </span>
            </button>
          );
        })}
      </div>

      {/* Precision +/- & Continuous Slider */}
      <div className="p-3 rounded-2xl border border-current/15 bg-current/[0.03] space-y-2.5">
        <div className="flex items-center justify-between gap-2 text-xs">
          <span className="font-bold opacity-80">{t('السرعة الدقيقة', 'Fine Speed')}</span>
          <div className="flex items-center gap-1.5 tabular-nums">
            <span
              className={`px-2 py-0.5 rounded-lg font-bold ${
                isLightPaper ? 'bg-[#1F3A6E] text-[#F6EFDD]' : 'bg-[#1F3A6E] text-[#D9B45A]'
              }`}
            >
              {formatSpeedLabel(autoScrollSpeed, lang)}
            </span>
            <span className="text-[11px] opacity-65">
              (
              {formatLocalizedDigits(
                Math.round(computeAutoScrollPxPerSec(autoScrollSpeed, fontSize, adaptiveScrollPace)),
                lang
              )}{' '}
              {t('بكسل/ث', 'px/s')})
            </span>
          </div>
        </div>

        <div dir="ltr" className="flex items-center gap-2">
          <button
            type="button"
            disabled={autoScrollSpeed <= MIN_AUTO_SCROLL_SPEED}
            onPointerDown={() => handleSpeedHoldStart(-1)}
            onPointerUp={clearSpeedHoldTimers}
            onPointerLeave={clearSpeedHoldTimers}
            onPointerCancel={clearSpeedHoldTimers}
            onClick={() => handleSpeedStepClick(-1)}
            aria-label={t('إبطاء سرعة التمرير', 'Decrease scroll speed')}
            className="min-w-[40px] min-h-[40px] rounded-xl border border-current/20 hover:bg-current/5 flex items-center justify-center disabled:opacity-35 cursor-pointer disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
          >
            <Minus className="w-4 h-4" />
          </button>

          <input
            type="range"
            min={MIN_AUTO_SCROLL_SPEED}
            max={MAX_AUTO_SCROLL_SPEED}
            step={0.1}
            value={autoScrollSpeed}
            aria-label={t('شريط ضبط سرعة التمرير', 'Auto-scroll speed slider')}
            onChange={(e) => {
              const next = clampAutoScrollSpeed(parseFloat(e.target.value));
              setAutoScrollSpeed(next);
              setScrollMode('manual-speed');
            }}
            className="flex-1 h-2 accent-[#1F3A6E] dark:accent-[#D9B45A] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A] rounded-lg"
          />

          <button
            type="button"
            disabled={autoScrollSpeed >= MAX_AUTO_SCROLL_SPEED}
            onPointerDown={() => handleSpeedHoldStart(1)}
            onPointerUp={clearSpeedHoldTimers}
            onPointerLeave={clearSpeedHoldTimers}
            onPointerCancel={clearSpeedHoldTimers}
            onClick={() => handleSpeedStepClick(1)}
            aria-label={t('زيادة سرعة التمرير', 'Increase scroll speed')}
            className="min-w-[40px] min-h-[40px] rounded-xl border border-current/20 hover:bg-current/5 flex items-center justify-center disabled:opacity-35 cursor-pointer disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
          >
            <Plus className="w-4 h-4" />
          </button>
        </div>
      </div>

      <button
        type="button"
        aria-pressed={pauseAtAyahEnds}
        onClick={() => setPauseAtAyahEnds((p) => !p)}
        className="w-full min-h-[40px] px-3 rounded-xl border border-current/15 text-xs font-semibold flex items-center justify-between cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
      >
        <span className="opacity-75">{t('حركة النزول:', 'Scroll Rhythm:')}</span>
        <span className="font-bold">
          {pauseAtAyahEnds
            ? t('وقفة عند رأس الآية', 'Pause at Ayah ends')
            : t('انسياب مستمر', 'Continuous flow')}
        </span>
      </button>

      <button
        type="button"
        aria-pressed={adaptiveScrollPace}
        onClick={() => setAdaptiveScrollPace((v) => !v)}
        className="w-full min-h-[40px] px-3 rounded-xl border border-current/15 text-xs font-semibold flex items-center justify-between cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
      >
        <span className="opacity-75">{t('موازنة السرعة مع حجم الخط:', 'Adapt to font size:')}</span>
        <span className="font-bold">
          {adaptiveScrollPace ? t('تلقائية (إيقاع ثابت)', 'Adaptive pace') : t('ثابتة بالبكسل', 'Fixed px/s')}
        </span>
      </button>

      <button
        type="button"
        aria-pressed={autoAdvancePage}
        onClick={() => setAutoAdvancePage((v) => !v)}
        className={`w-full min-h-[42px] px-3 rounded-xl border text-xs font-semibold flex items-center justify-between cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A] ${
          autoAdvancePage ? 'border-[#D9B45A]/50 bg-[#1F3A6E]/10' : 'border-current/15 hover:bg-current/5'
        }`}
      >
        <span className="opacity-80">{t('تواصل الصفحات في القراءة الآلية:', 'Auto-advance pages:')}</span>
        <span
          className={`font-bold ${
            autoAdvancePage ? (isLightPaper ? 'text-[#1F3A6E]' : 'text-[#D9B45A]') : 'opacity-70'
          }`}
        >
          {autoAdvancePage
            ? t('متصلة بانسياب مستمر', 'Seamless flow')
            : t('تتوقف بنهاية الصفحة', 'Stop at page end')}
        </span>
      </button>

      <button
        type="button"
        onClick={() => {
          if (isAutoScrolling) {
            setIsAutoScrolling(false);
            setIsAutoScrollPaused(false);
          } else {
            setScrollMode(
              isPlayingAudio && !isManualHighlightMode && !hasManualHighlight && scrollMode !== 'manual-speed'
                ? 'reciter-sync'
                : 'manual-speed'
            );
            setIsAutoScrolling(true);
            setIsAutoScrollPaused(false);
          }
          onClose();
        }}
        className={`w-full min-h-[44px] rounded-2xl font-bold text-xs flex items-center justify-center gap-2 cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A] ${
          isAutoScrolling
            ? 'border border-current/20 hover:bg-current/5'
            : 'bg-[#1F3A6E] hover:bg-[#2E5499] text-[#F6EFDD] border border-[#D9B45A]/50'
        }`}
      >
        {isAutoScrolling ? <Pause className="w-4 h-4" /> : <ChevronsDown className="w-4 h-4 text-[#D9B45A]" />}
        <span>
          {isAutoScrolling
            ? t('إيقاف التمرير الآلي', 'Stop Auto-Scroll')
            : t('تشغيل التمرير الآلي الآن', 'Start Auto-Scroll')}
        </span>
      </button>
    </div>
  );
};
