import React from 'react';
import {
  ChevronDown,
  EyeOff,
  Pause,
  Play,
  Repeat,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
  Volume2,
} from 'lucide-react';
import { Reciter, RECITERS_LIST } from '../../data/reciters';
import { AudioPlaybackSpeed, AudioRepeatMode } from '../../utils/phase5Helpers';
import { formatLocalizedDigits, useLanguage } from '../../utils/i18n';

interface FullScreenAudioCapsuleProps {
  totalAyahs: number;
  currentAyahNumber: number;
  displayReciterName: string;
  selectedReciter: Reciter;
  setSelectedReciter: (r: Reciter) => void;
  renderReciterOptions: () => React.ReactNode;
  isPlaying: boolean;
  onPlayPauseToggle: (playing: boolean) => void;
  onAyahChange: (ayahNum: number) => void;
  onHideBar?: () => void;
  isMinimized: boolean;
  setIsMinimized: (val: boolean) => void;
  isExpanded: boolean;
  setIsExpanded: (val: boolean) => void;
  audioProgress: number;
  onSeek: (e: React.MouseEvent<HTMLDivElement>) => void;
  onSeekKeyDown: (e: React.KeyboardEvent<HTMLDivElement>) => void;
  repeatMode: AudioRepeatMode;
  repeatCounter: number;
  onCycleRepeatMode: () => void;
  playbackSpeed: AudioPlaybackSpeed;
  setPlaybackSpeed: (s: AudioPlaybackSpeed) => void;
  isSmartScrollEnabled: boolean;
  onToggleSmartScroll: () => void;
  isRangeLoopEnabled: boolean;
  rangeStartAyah: number;
  rangeEndAyah: number;
  rangeRepeatTarget: 2 | 3 | 'loop';
  rangeCycleCount: number;
  onToggleRangeLoop: () => void;
  onChangeRangeBound: (rawValue: string, bound: 'start' | 'end') => void;
  onChangeRangeRepeatTarget: (target: 2 | 3 | 'loop') => void;
  onPlaySelectedRange: () => void;
  PrevIcon: React.ElementType;
  NextIcon: React.ElementType;
}

export const FullScreenAudioCapsule: React.FC<FullScreenAudioCapsuleProps> = ({
  totalAyahs,
  currentAyahNumber,
  displayReciterName,
  selectedReciter,
  setSelectedReciter,
  renderReciterOptions,
  isPlaying,
  onPlayPauseToggle,
  onAyahChange,
  onHideBar,
  isMinimized,
  setIsMinimized,
  isExpanded,
  setIsExpanded,
  audioProgress,
  onSeek,
  onSeekKeyDown,
  repeatMode,
  repeatCounter,
  onCycleRepeatMode,
  playbackSpeed,
  setPlaybackSpeed,
  isSmartScrollEnabled,
  onToggleSmartScroll,
  isRangeLoopEnabled,
  rangeStartAyah,
  rangeEndAyah,
  rangeRepeatTarget,
  rangeCycleCount,
  onToggleRangeLoop,
  onChangeRangeBound,
  onChangeRangeRepeatTarget,
  onPlaySelectedRange,
  PrevIcon,
  NextIcon,
}) => {
  const { lang, t } = useLanguage();
  const fmt = (n: number | string) => formatLocalizedDigits(n, lang);

  if (isMinimized) {
    return (
      <div className="fixed bottom-4 end-4 z-[60] flex items-center gap-2 animate-in fade-in slide-in-from-bottom-2">
        <div
          className={`flex items-center gap-2 py-1.5 px-3 rounded-full shadow-2xl backdrop-blur-xl border transition-all ${
            isPlaying
              ? 'bg-[#FBF7EE]/95 dark:bg-[#142038]/95 border-[#D9B45A]/65 text-[#1B1A17] dark:text-[#F6EFDD]'
              : 'bg-[#FBF7EE]/95 dark:bg-[#10161f]/95 border-[#D9B45A]/30 dark:border-slate-700/80 text-[#3F3A32] dark:text-slate-300'
          }`}
        >
          <button
            type="button"
            onClick={() => setIsMinimized(false)}
            className="min-h-[40px] flex items-center gap-2 hover:text-[#8A6418] dark:hover:text-white cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A] rounded-full px-1"
            title={t('إظهار مشغل التلاوة الكامل', 'Show full audio player')}
          >
            <div className="relative flex items-center justify-center">
              <Volume2 className="w-4 h-4 text-[#8A6418] dark:text-[#D9B45A]" />
              {isPlaying && <span className="w-2 h-2 rounded-full bg-emerald-500 ms-1" />}
            </div>
            <span className="text-xs font-bold font-kufi">{displayReciterName.split(' ')[0]}</span>
            <span className="text-[11px] text-[#8A6418] dark:text-[#D9B45A] tabular-nums">
              ({fmt(currentAyahNumber)})
            </span>
          </button>
          <button
            type="button"
            onClick={() => onPlayPauseToggle(!isPlaying)}
            aria-label={isPlaying ? t('إيقاف مؤقت', 'Pause') : t('تشغيل التلاوة', 'Play recitation')}
            className="w-10 h-10 rounded-full bg-[#1F3A6E] text-[#F6EFDD] hover:bg-[#2E5499] border border-[#648CD4]/40 flex items-center justify-center cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
            title={isPlaying ? t('إيقاف مؤقت', 'Pause') : t('تشغيل التلاوة', 'Play recitation')}
          >
            {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5 ms-0.5" />}
          </button>
          {onHideBar && (
            <button
              type="button"
              onClick={onHideBar}
              aria-label={t('إخفاء الشريط الصوتي', 'Hide audio bar')}
              className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-full text-[#5C5549] dark:text-slate-400 hover:text-[#1B1A17] dark:hover:text-white hover:bg-[#EFE6D1] dark:hover:bg-slate-800 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
              title={t('إخفاء الشريط الصوتي للقراءة بالعين', 'Hide audio bar for reading')}
            >
              <EyeOff className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div
      className={`fixed bottom-[max(0.75rem,env(safe-area-inset-bottom))] sm:bottom-5 left-1/2 -translate-x-1/2 z-[60] w-[calc(100vw-1.25rem)] sm:w-auto sm:min-w-[440px] max-w-xl bg-[#FBF7EE]/92 dark:bg-[#10161f]/92 border border-[#D9B45A]/30 shadow-xl backdrop-blur-xl overflow-hidden animate-in fade-in slide-in-from-bottom-3 transition-[border-radius] duration-150 ${
        isExpanded ? 'rounded-3xl' : 'rounded-full'
      }`}
    >
      {/* Flush Top Edge Interactive Progress Line */}
      <div
        dir="ltr"
        role="slider"
        tabIndex={0}
        aria-label={t('شريط التقدم الصوتي للتلاوة', 'Recitation seek bar')}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(audioProgress)}
        onClick={onSeek}
        onKeyDown={onSeekKeyDown}
        className="w-full h-[3px] hover:h-[5px] focus-visible:h-[5px] bg-[#E5DAC0]/80 dark:bg-slate-800/80 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#D9B45A] cursor-pointer transition-all relative"
        title={t('تقديم وتأخير التلاوة', 'Seek recitation')}
      >
        <div
          className="h-full bg-gradient-to-r from-[#1F3A6E] via-[#2E5499] to-[#D9B45A]"
          style={{ width: `${audioProgress}%` }}
        />
      </div>

      {/* Unified Single-Row Compact Controls */}
      <div className="px-2 sm:px-2.5 py-1.5 flex items-center gap-1 sm:gap-2">
        <button
          type="button"
          onClick={() => onPlayPauseToggle(!isPlaying)}
          aria-label={isPlaying ? t('إيقاف مؤقت', 'Pause') : t('تشغيل التلاوة', 'Play recitation')}
          title={isPlaying ? t('إيقاف مؤقت', 'Pause') : t('تشغيل التلاوة', 'Play recitation')}
          className="w-9 h-9 sm:w-10 sm:h-10 shrink-0 rounded-full bg-[#1F3A6E] hover:bg-[#274886] border border-[#D9B45A]/40 text-[#F6EFDD] flex items-center justify-center shadow-md transition-transform active:scale-95 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
        >
          {isPlaying ? (
            <Pause className="w-4 h-4" />
          ) : (
            <Play className="w-4 h-4 ms-0.5 text-[#D9B45A] fill-[#D9B45A]" />
          )}
        </button>

        {/* Inline Borderless Reciter Picker + Ayah Counter */}
        <div className="relative flex-1 min-w-0 flex items-center gap-1.5 px-1.5 py-1 rounded-xl hover:bg-[#EFE6D1]/70 dark:hover:bg-slate-800/60 transition-colors">
          <div className="min-w-0 flex-1 flex flex-col justify-center leading-tight pointer-events-none">
            <div className="flex items-center gap-1 min-w-0">
              <span className="text-xs font-bold text-[#1B1A17] dark:text-[#F6EFDD] truncate">
                {displayReciterName}
              </span>
              <ChevronDown className="w-3.5 h-3.5 text-[#5C5549] dark:text-slate-400 shrink-0" />
            </div>
            <span className="text-[10px] sm:text-[11px] font-semibold tabular-nums text-[#8A6418] dark:text-[#D9B45A] truncate">
              {fmt(currentAyahNumber)} / {fmt(totalAyahs)}
            </span>
          </div>
          <select
            value={selectedReciter.id}
            onChange={(e) => {
              const found = RECITERS_LIST.find((r) => r.id === e.target.value);
              if (found) setSelectedReciter(found);
            }}
            aria-label={t('اختيار القارئ', 'Select reciter')}
            title={t('تغيير القارئ', 'Change reciter')}
            className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
          >
            {renderReciterOptions()}
          </select>
        </div>

        {/* Prev / Next Ayah */}
        <div className="flex items-center gap-0.5 shrink-0">
          <button
            type="button"
            onClick={() => onAyahChange(Math.max(1, currentAyahNumber - 1))}
            disabled={currentAyahNumber <= 1}
            aria-label={t('الآية السابقة', 'Previous Ayah')}
            title={t('الآية السابقة', 'Previous Ayah')}
            className="w-8 h-8 sm:w-9 sm:h-9 flex items-center justify-center rounded-full text-[#3F3A32] dark:text-slate-300 hover:text-[#1B1A17] dark:hover:text-white disabled:opacity-30 hover:bg-[#EFE6D1] dark:hover:bg-slate-800 transition-colors cursor-pointer disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
          >
            <PrevIcon className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => onAyahChange(Math.min(totalAyahs, currentAyahNumber + 1))}
            disabled={currentAyahNumber >= totalAyahs}
            aria-label={t('الآية التالية', 'Next Ayah')}
            title={t('الآية التالية', 'Next Ayah')}
            className="w-8 h-8 sm:w-9 sm:h-9 flex items-center justify-center rounded-full text-[#3F3A32] dark:text-slate-300 hover:text-[#1B1A17] dark:hover:text-white disabled:opacity-30 hover:bg-[#EFE6D1] dark:hover:bg-slate-800 transition-colors cursor-pointer disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
          >
            <NextIcon className="w-4 h-4" />
          </button>
        </div>

        <span aria-hidden="true" className="h-5 w-px shrink-0 bg-[#8A6418]/20 dark:bg-[#D9B45A]/20" />

        {/* Settings & Minimize */}
        <div className="flex items-center gap-0.5 shrink-0">
          <button
            type="button"
            onClick={() => setIsExpanded(!isExpanded)}
            aria-expanded={isExpanded}
            aria-label={t('خيارات التلاوة', 'Recitation options')}
            title={t('خيارات إضافية (التكرار، السرعة، الإخفاء)', 'More options (repeat, speed, hide)')}
            className={`w-8 h-8 sm:w-9 sm:h-9 flex items-center justify-center rounded-full transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A] ${
              isExpanded
                ? 'bg-[#1F3A6E]/15 dark:bg-[#D9B45A]/20 text-[#1F3A6E] dark:text-[#D9B45A]'
                : 'text-[#5C5549] dark:text-slate-300 hover:text-[#1B1A17] dark:hover:text-white hover:bg-[#EFE6D1] dark:hover:bg-slate-800'
            }`}
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={() => {
              setIsExpanded(false);
              setIsMinimized(true);
            }}
            aria-label={t('تصغير الشريط الصوتي', 'Minimize player')}
            title={t('تصغير إلى كبسولة صغيرة بالزاوية', 'Minimize to corner pill')}
            className="w-8 h-8 sm:w-9 sm:h-9 flex items-center justify-center rounded-full text-[#5C5549] dark:text-slate-300 hover:text-[#1B1A17] dark:hover:text-white hover:bg-[#EFE6D1] dark:hover:bg-slate-800 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
          >
            <ChevronDown className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Expanded Options in Full-Screen Mode */}
      {isExpanded && (
        <div className="px-3 pb-3 pt-2 border-t border-[#D9B45A]/20 dark:border-slate-800/80 space-y-2 text-xs">
          {onHideBar && (
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => {
                  setIsExpanded(false);
                  onHideBar();
                }}
                className="min-h-[34px] px-2.5 rounded-lg text-[11px] font-semibold text-[#5C5549] dark:text-slate-400 hover:text-[#1B1A17] dark:hover:text-white hover:bg-[#EFE6D1] dark:hover:bg-slate-800 flex items-center gap-1.5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
              >
                <EyeOff className="w-3.5 h-3.5" />
                <span>{t('إخفاء الشريط مؤقتاً', 'Hide audio bar')}</span>
              </button>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2">
            {/* Repeat Mode */}
            <div className="flex items-center gap-1.5">
              <span className="text-[#5C5549] dark:text-slate-400 text-[11px]">
                {t('التكرار:', 'Repeat:')}
              </span>
              <button
                type="button"
                onClick={onCycleRepeatMode}
                className={`min-h-[40px] py-1 px-2.5 rounded-md font-medium border text-[11px] flex items-center gap-1 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A] ${
                  repeatMode !== 'none'
                    ? 'bg-[#D9B45A]/20 border-[#D9B45A]/60 text-[#8A6418] dark:text-[#D9B45A]'
                    : 'bg-white dark:bg-slate-950 border-[#D9B45A]/25 dark:border-slate-800 text-[#3F3A32] dark:text-slate-300'
                }`}
              >
                <RotateCcw className="w-3 h-3" />
                <span>
                  {repeatMode === 'none'
                    ? t('بدون', 'Off')
                    : repeatMode === '2-times'
                    ? `2x (${repeatCounter})`
                    : repeatMode === '3-times'
                    ? `3x (${repeatCounter})`
                    : t('مستمر', 'Loop')}
                </span>
              </button>
            </div>

            {/* Audio Speed */}
            <div className="flex items-center gap-1.5">
              <span className="text-[#5C5549] dark:text-slate-400 text-[11px]">
                {t('السرعة:', 'Speed:')}
              </span>
              <div className="flex gap-1">
                {([0.75, 1.0, 1.25] as const).map((speed) => (
                  <button
                    key={speed}
                    type="button"
                    onClick={() => setPlaybackSpeed(speed)}
                    className={`min-h-[40px] py-1 px-2.5 rounded font-semibold text-[11px] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A] ${
                      playbackSpeed === speed
                        ? 'bg-[#1F3A6E] text-[#F6EFDD] border border-[#648CD4]/50'
                        : 'bg-white dark:bg-slate-950 border border-[#D9B45A]/20 dark:border-transparent text-[#3F3A32] dark:text-slate-300 hover:text-[#1B1A17] dark:hover:text-white'
                    }`}
                  >
                    {speed}x
                  </button>
                ))}
              </div>
            </div>

            {/* Smart scroll toggle */}
            <button
              type="button"
              onClick={onToggleSmartScroll}
              className={`min-h-[40px] py-1 px-2.5 rounded-md font-medium border text-[11px] flex items-center gap-1 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A] ${
                isSmartScrollEnabled
                  ? 'bg-[#1F3A6E] dark:bg-[#1F3A6E]/50 border-[#648CD4]/50 text-[#F6EFDD] dark:text-[#D9B45A]'
                  : 'bg-white dark:bg-slate-950 border-[#D9B45A]/25 dark:border-slate-800 text-[#3F3A32] dark:text-slate-300'
              }`}
              title={t('مزامنة نزول الصفحة مع تلاوة الشيخ', 'Sync page scrolling with recitation')}
            >
              <Sparkles className="w-3 h-3" />
              <span>{t('مزامنة التمرير', 'Auto-Sync')}</span>
            </button>
          </div>

          {/* Full-Screen A-B Range Loop Controls */}
          <div className="pt-2 border-t border-[#D9B45A]/15 dark:border-slate-800/70 flex flex-wrap items-center justify-between gap-2 tabular-nums">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={onToggleRangeLoop}
                className={`min-h-[40px] py-1 px-2.5 rounded-lg text-[11px] font-bold border flex items-center gap-1 cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A] ${
                  isRangeLoopEnabled
                    ? 'bg-[#D9B45A]/20 border-[#D9B45A] text-[#8A6418] dark:text-[#D9B45A]'
                    : 'bg-white dark:bg-slate-950 border-[#D9B45A]/25 dark:border-slate-800 text-[#3F3A32] dark:text-slate-300'
                }`}
              >
                <Repeat className="w-3 h-3 shrink-0" />
                <span>
                  {isRangeLoopEnabled
                    ? t(
                        `نطاق: ${fmt(rangeStartAyah)}–${fmt(rangeEndAyah)}`,
                        `Range: ${fmt(rangeStartAyah)}–${fmt(rangeEndAyah)}`
                      )
                    : t('تكرار مقطع آيات', 'A–B Loop')}
                </span>
              </button>

              {isRangeLoopEnabled && (
                <>
                  <select
                    value={rangeStartAyah}
                    onChange={(e) => onChangeRangeBound(e.target.value, 'start')}
                    aria-label={t('من الآية', 'From Ayah')}
                    className="min-h-[40px] bg-white dark:bg-slate-950 border border-[#D9B45A]/25 dark:border-slate-700 rounded-md px-2 py-1 text-[11px] font-bold text-[#1B1A17] dark:text-[#F6EFDD] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
                  >
                    {Array.from({ length: totalAyahs }, (_, i) => i + 1).map((n) => (
                      <option key={n} value={n}>
                        {fmt(n)}
                      </option>
                    ))}
                  </select>
                  <span className="text-[11px] text-[#5C5549] dark:text-slate-400">–</span>
                  <select
                    value={rangeEndAyah}
                    onChange={(e) => onChangeRangeBound(e.target.value, 'end')}
                    aria-label={t('إلى الآية', 'To Ayah')}
                    className="min-h-[40px] bg-white dark:bg-slate-950 border border-[#D9B45A]/25 dark:border-slate-700 rounded-md px-2 py-1 text-[11px] font-bold text-[#1B1A17] dark:text-[#F6EFDD] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
                  >
                    {Array.from({ length: totalAyahs }, (_, i) => i + 1).map((n) => (
                      <option key={n} value={n}>
                        {fmt(n)}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={onPlaySelectedRange}
                    className="min-h-[40px] px-2.5 py-1 rounded-md bg-[#1F3A6E] hover:bg-[#2E5499] text-[#F6EFDD] font-bold text-[11px] flex items-center gap-1 cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
                  >
                    <Play className="w-3 h-3 text-[#D9B45A] fill-current" />
                    <span>{t('تشغيل', 'Play')}</span>
                  </button>
                </>
              )}
            </div>

            {isRangeLoopEnabled && (
              <div className="flex items-center gap-1">
                {([2, 3, 'loop'] as const).map((target) => {
                  const active = rangeRepeatTarget === target;
                  return (
                    <button
                      key={String(target)}
                      type="button"
                      onClick={() => onChangeRangeRepeatTarget(target)}
                      className={`min-h-[40px] px-2.5 py-1 rounded-md text-[10px] font-bold border cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A] ${
                        active
                          ? 'bg-[#1F3A6E] border-[#648CD4]/60 text-[#F6EFDD]'
                          : 'bg-white dark:bg-slate-950 border-[#D9B45A]/20 dark:border-slate-800 text-[#5C5549] dark:text-slate-300'
                      }`}
                    >
                      {target === 'loop'
                        ? t('مستمر', 'Loop')
                        : target === 2
                        ? t(`مرتان (${fmt(rangeCycleCount)}/٢)`, `2× (${rangeCycleCount}/2)`)
                        : t(`٣ مرات (${fmt(rangeCycleCount)}/٣)`, `3× (${rangeCycleCount}/3)`)}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
