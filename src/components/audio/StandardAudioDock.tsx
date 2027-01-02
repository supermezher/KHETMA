import React from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Download,
  EyeOff,
  Loader2,
  Pause,
  Play,
  Repeat,
  RotateCcw,
  Sparkles,
  Volume2,
} from 'lucide-react';
import { Reciter, RECITERS_LIST } from '../../data/reciters';
import { AudioPlaybackSpeed, AudioRepeatMode } from '../../utils/phase5Helpers';
import { formatLocalizedDigits, useLanguage } from '../../utils/i18n';

interface StandardAudioDockProps {
  totalAyahs: number;
  currentAyahNumber: number;
  displaySurahName: string;
  displayReciterName: string;
  displayReciterStyle: string;
  selectedReciter: Reciter;
  setSelectedReciter: (r: Reciter) => void;
  renderReciterOptions: () => React.ReactNode;
  isPlaying: boolean;
  onPlayPauseToggle: (playing: boolean) => void;
  onAyahChange: (ayahNum: number) => void;
  onHideBar?: () => void;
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
  khatmaTimerMinutes: number;
  setKhatmaTimerMinutes: (m: number) => void;
  timeRemaining: number;
  isDownloaded: boolean;
  isDownloading: boolean;
  downloadProgress: { completed: number; total: number } | null;
  downloadError: string | null;
  onDownloadSurah: () => void;
  PrevIcon: React.ElementType;
  NextIcon: React.ElementType;
}

export const StandardAudioDock: React.FC<StandardAudioDockProps> = ({
  totalAyahs,
  currentAyahNumber,
  displaySurahName,
  displayReciterName,
  displayReciterStyle,
  selectedReciter,
  setSelectedReciter,
  renderReciterOptions,
  isPlaying,
  onPlayPauseToggle,
  onAyahChange,
  onHideBar,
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
  khatmaTimerMinutes,
  setKhatmaTimerMinutes,
  timeRemaining,
  isDownloaded,
  isDownloading,
  downloadProgress,
  downloadError,
  onDownloadSurah,
  PrevIcon,
  NextIcon,
}) => {
  const { lang, t } = useLanguage();
  const fmt = (n: number | string) => formatLocalizedDigits(n, lang);

  return (
    <div className="fixed audio-above-bottom-nav left-0 right-0 z-30 bg-[#FBF7EE]/95 dark:bg-[#0d121a]/95 border-t border-[#D9B45A]/25 dark:border-slate-800 backdrop-blur-md shadow-2xl transition-all pb-0 lg:pb-[env(safe-area-inset-bottom)]">
      {/* Progress line (LTR for accurate scrub positioning) */}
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
        className="w-full h-1 bg-[#E5DAC0] dark:bg-slate-800 hover:h-2 focus-visible:h-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#D9B45A] cursor-pointer transition-all relative"
      >
        <div
          className="h-full bg-gradient-to-r from-[#2E5499] to-[#D9B45A]"
          style={{ width: `${audioProgress}%` }}
        />
      </div>

      <div className="max-w-7xl mx-auto px-3 sm:px-6 py-1.5 sm:py-2 flex flex-col gap-1.5">
        {/* Mobile Layout (< md): 1-row collapsible Mini-Player */}
        <div className="flex items-center justify-between gap-2 md:hidden min-h-[44px]">
          <div className="flex items-center gap-2 min-w-0 flex-1">
            <button
              type="button"
              onClick={() => onPlayPauseToggle(!isPlaying)}
              aria-label={isPlaying ? t('إيقاف مؤقت', 'Pause') : t('تشغيل التلاوة', 'Play recitation')}
              title={isPlaying ? t('إيقاف مؤقت', 'Pause') : t('تشغيل التلاوة', 'Play recitation')}
              className="w-10 h-10 shrink-0 rounded-full bg-[#1F3A6E] hover:bg-[#2E5499] border border-[#648CD4]/50 text-[#F6EFDD] flex items-center justify-center shadow-md transition-transform active:scale-95 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
            >
              {isPlaying ? (
                <Pause className="w-4 h-4" />
              ) : (
                <Play className="w-4 h-4 ms-0.5 text-[#D9B45A] fill-[#D9B45A]" />
              )}
            </button>

            <button
              type="button"
              onClick={() => setIsExpanded(!isExpanded)}
              className="min-w-0 min-h-[40px] flex-1 text-start cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A] rounded-lg px-1"
              title={t('توسيع أدوات التلاوة', 'Expand audio controls')}
            >
              <div className="flex items-center gap-1.5 text-xs font-bold text-[#1B1A17] dark:text-[#F6EFDD] truncate">
                <span className="truncate">{t(`سورة ${displaySurahName}`, `Surah ${displaySurahName}`)}</span>
                <span className="text-[#8A6418] dark:text-[#D9B45A] tabular-nums shrink-0">
                  · {fmt(currentAyahNumber)}/{fmt(totalAyahs)}
                </span>
              </div>
              <div className="text-[11px] text-[#5C5549] dark:text-slate-400 truncate">
                {displayReciterName}
              </div>
            </button>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => setIsExpanded(!isExpanded)}
              aria-expanded={isExpanded}
              aria-label={
                isExpanded
                  ? t('طي خيارات المشغّل', 'Collapse player options')
                  : t('توسيع خيارات المشغّل', 'Expand player options')
              }
              className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-[#3F3A32] dark:text-slate-300 hover:bg-[#EFE6D1] dark:hover:bg-slate-800 border border-[#D9B45A]/25 dark:border-slate-800 bg-white dark:bg-slate-900 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
            >
              {isExpanded ? <ChevronDown className="w-4 h-4" /> : <ChevronUp className="w-4 h-4" />}
            </button>

            {onHideBar && (
              <button
                type="button"
                onClick={onHideBar}
                aria-label={t('إخفاء الشريط الصوتي للقراءة بالعين', 'Hide audio bar for visual reading')}
                className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-[#3F3A32] dark:text-slate-300 hover:bg-[#EFE6D1] dark:hover:bg-slate-800 border border-[#D9B45A]/25 dark:border-slate-800 bg-white dark:bg-slate-900 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
              >
                <EyeOff className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        {/* Desktop Layout (md+): Single balanced 3-zone row */}
        <div className="hidden md:flex items-center justify-between gap-3">
          {/* Start: Ayah info & Reciter */}
          <div className="flex items-center gap-3 min-w-0">
            <div
              className={`w-9 h-9 rounded-xl border flex items-center justify-center shrink-0 ${
                isPlaying
                  ? 'bg-[#1F3A6E] border-[#648CD4]/60 text-[#D9B45A]'
                  : 'bg-[#EFE6D1] dark:bg-[#1F3A6E]/40 border-[#D9B45A]/30 dark:border-[#648CD4]/35 text-[#8A6418] dark:text-[#D9B45A]'
              }`}
            >
              <Volume2 className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="font-bold text-[#1B1A17] dark:text-[#F6EFDD] text-sm truncate flex items-center gap-2">
                <span className="truncate">{t(`سورة ${displaySurahName}`, `Surah ${displaySurahName}`)}</span>
                <span className="text-[11px] text-[#8A6418] dark:text-[#D9B45A] font-medium tabular-nums whitespace-nowrap shrink-0">
                  {t(
                    `الآية ${fmt(currentAyahNumber)} / ${fmt(totalAyahs)}`,
                    `Ayah ${fmt(currentAyahNumber)} / ${fmt(totalAyahs)}`
                  )}
                </span>
              </div>
              <div className="text-[11px] text-[#5C5549] dark:text-slate-400 truncate">
                {t('بصوت:', 'Reciter:')}{' '}
                <strong className="text-[#1B1A17] dark:text-slate-200">{displayReciterName}</strong> ·{' '}
                {displayReciterStyle}
              </div>
            </div>
          </div>

          {/* Center: Controls */}
          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => onAyahChange(Math.max(1, currentAyahNumber - 1))}
              disabled={currentAyahNumber <= 1}
              aria-label={t('الآية السابقة', 'Previous Ayah')}
              title={t('الآية السابقة', 'Previous Ayah')}
              className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-[#3F3A32] dark:text-slate-300 hover:text-[#1B1A17] dark:hover:text-white disabled:opacity-40 hover:bg-[#EFE6D1] dark:hover:bg-slate-800 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
            >
              <PrevIcon className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => onPlayPauseToggle(!isPlaying)}
              aria-label={isPlaying ? t('إيقاف مؤقت', 'Pause') : t('تشغيل التلاوة', 'Play recitation')}
              title={isPlaying ? t('إيقاف مؤقت', 'Pause') : t('تشغيل التلاوة', 'Play recitation')}
              className="w-10 h-10 rounded-full bg-[#1F3A6E] hover:bg-[#2E5499] border border-[#648CD4]/50 text-[#F6EFDD] flex items-center justify-center shadow-lg transition-transform active:scale-95 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
            >
              {isPlaying ? (
                <Pause className="w-5 h-5" />
              ) : (
                <Play className="w-5 h-5 ms-0.5 text-[#D9B45A] fill-[#D9B45A]" />
              )}
            </button>

            <button
              type="button"
              onClick={() => onAyahChange(Math.min(totalAyahs, currentAyahNumber + 1))}
              disabled={currentAyahNumber >= totalAyahs}
              aria-label={t('الآية التالية', 'Next Ayah')}
              title={t('الآية التالية', 'Next Ayah')}
              className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-[#3F3A32] dark:text-slate-300 hover:text-[#1B1A17] dark:hover:text-white disabled:opacity-40 hover:bg-[#EFE6D1] dark:hover:bg-slate-800 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
            >
              <NextIcon className="w-4 h-4" />
            </button>
          </div>

          {/* End: Smart Scroll, Reciter Selector & Expand Toggle */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              aria-pressed={isSmartScrollEnabled}
              onClick={onToggleSmartScroll}
              className={`min-h-[40px] flex items-center gap-1.5 py-1.5 px-3 rounded-xl text-xs font-semibold border transition-all cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A] ${
                isSmartScrollEnabled
                  ? 'bg-[#1F3A6E] border-[#648CD4]/60 text-[#D9B45A] shadow-sm'
                  : 'bg-white dark:bg-slate-900 border-[#D9B45A]/25 dark:border-slate-800 text-[#3F3A32] dark:text-slate-300 hover:text-[#1B1A17] dark:hover:text-white'
              }`}
              title={t('تمرير تلقائي يتوقف عند رأس كل آية ﴿﴾ للتدبر', 'Auto-scroll synced with recitation')}
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>{t('التمرير الذكي', 'Smart Scroll')}</span>
            </button>

            <select
              value={selectedReciter.id}
              onChange={(e) => {
                const found = RECITERS_LIST.find((r) => r.id === e.target.value);
                if (found) setSelectedReciter(found);
              }}
              aria-label={t('اختيار القارئ', 'Select reciter')}
              className="min-h-[40px] bg-white dark:bg-slate-900 border border-[#D9B45A]/30 dark:border-slate-700/80 rounded-xl text-xs text-[#1B1A17] dark:text-[#F6EFDD] py-1.5 px-2.5 outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A] max-w-[175px] cursor-pointer"
            >
              {renderReciterOptions()}
            </select>

            <button
              type="button"
              onClick={() => setIsExpanded(!isExpanded)}
              aria-label={t('خيارات الختمة والتكرار والسرعة', 'Timer, repeat & speed options')}
              className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-[#3F3A32] dark:text-slate-300 hover:text-[#1B1A17] dark:hover:text-white hover:bg-[#EFE6D1] dark:hover:bg-slate-800 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
              title={t('خيارات الختمة والتكرار والسرعة', 'Timer, repeat & speed options')}
            >
              {isExpanded ? <ChevronDown className="w-4 h-4" /> : <ChevronUp className="w-4 h-4" />}
            </button>

            {onHideBar && (
              <button
                type="button"
                onClick={onHideBar}
                aria-label={t('إخفاء الشريط الصوتي للقراءة بالعين', 'Hide audio bar for visual reading')}
                className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-[#3F3A32] dark:text-slate-300 hover:text-[#1B1A17] dark:hover:text-white hover:bg-[#EFE6D1] dark:hover:bg-slate-800 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
                title={t('إخفاء الشريط الصوتي للقراءة بالعين', 'Hide audio bar for visual reading')}
              >
                <EyeOff className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        {/* Expanded Options Drawer */}
        {isExpanded && (
          <div className="pt-2.5 pb-1.5 border-t border-[#D9B45A]/20 dark:border-slate-800/80 flex flex-col gap-2.5 text-xs animate-in fade-in duration-150">
            {/* Mobile-only Prev/Next + Reciter + Smart Scroll */}
            <div className="flex flex-wrap items-center justify-between gap-2 md:hidden">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => onAyahChange(Math.max(1, currentAyahNumber - 1))}
                  disabled={currentAyahNumber <= 1}
                  className="min-h-[40px] px-2.5 rounded-lg bg-white dark:bg-slate-900 border border-[#D9B45A]/25 dark:border-slate-800 text-[#1B1A17] dark:text-slate-200 disabled:opacity-40 flex items-center gap-1 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
                >
                  <PrevIcon className="w-3.5 h-3.5" />
                  <span>{t('السابقة', 'Prev')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => onAyahChange(Math.min(totalAyahs, currentAyahNumber + 1))}
                  disabled={currentAyahNumber >= totalAyahs}
                  className="min-h-[40px] px-2.5 rounded-lg bg-white dark:bg-slate-900 border border-[#D9B45A]/25 dark:border-slate-800 text-[#1B1A17] dark:text-slate-200 disabled:opacity-40 flex items-center gap-1 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
                >
                  <span>{t('التالية', 'Next')}</span>
                  <NextIcon className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="flex items-center gap-1.5">
                <select
                  value={selectedReciter.id}
                  onChange={(e) => {
                    const found = RECITERS_LIST.find((r) => r.id === e.target.value);
                    if (found) setSelectedReciter(found);
                  }}
                  aria-label={t('اختيار القارئ', 'Select reciter')}
                  className="min-h-[40px] bg-white dark:bg-slate-900 border border-[#D9B45A]/30 dark:border-slate-700/80 rounded-lg text-[11px] text-[#1B1A17] dark:text-[#F6EFDD] py-1 px-2 outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A] max-w-[140px]"
                >
                  {renderReciterOptions()}
                </select>

                <button
                  type="button"
                  onClick={onToggleSmartScroll}
                  className={`min-h-[40px] px-2.5 rounded-lg text-[11px] font-semibold border flex items-center gap-1 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A] ${
                    isSmartScrollEnabled
                      ? 'bg-[#1F3A6E] border-[#648CD4]/60 text-[#D9B45A]'
                      : 'bg-white dark:bg-slate-900 border-[#D9B45A]/25 dark:border-slate-800 text-[#3F3A32] dark:text-slate-300'
                  }`}
                >
                  <Sparkles className="w-3 h-3" />
                  <span>{t('المزامنة', 'Sync')}</span>
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2.5">
              {/* Repeat Mode */}
              <div className="flex items-center gap-2">
                <span className="text-[#5C5549] dark:text-slate-400">{t('تكرار الآية:', 'Repeat:')}</span>
                <button
                  type="button"
                  aria-pressed={repeatMode !== 'none'}
                  onClick={onCycleRepeatMode}
                  className={`min-h-[40px] py-1 px-2.5 rounded-lg font-medium border flex items-center gap-1 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A] ${
                    repeatMode !== 'none'
                      ? 'bg-[#D9B45A]/20 border-[#D9B45A]/60 text-[#8A6418] dark:text-[#D9B45A]'
                      : 'bg-white dark:bg-slate-900 border-[#D9B45A]/25 dark:border-slate-800 text-[#3F3A32] dark:text-slate-300'
                  }`}
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>
                    {repeatMode === 'none'
                      ? t('بدون تكرار', 'No Repeat')
                      : repeatMode === '2-times'
                      ? t(`مرتان (${repeatCounter}/2)`, `2× (${repeatCounter}/2)`)
                      : repeatMode === '3-times'
                      ? t(`3 مرات (${repeatCounter}/3)`, `3× (${repeatCounter}/3)`)
                      : t('تكرار مستمر', 'Loop')}
                  </span>
                </button>
              </div>

              {/* Playback Speed */}
              <div className="flex items-center gap-2">
                <span className="text-[#5C5549] dark:text-slate-400">{t('السرعة:', 'Speed:')}</span>
                <div className="flex gap-1">
                  {([0.75, 1.0, 1.25] as const).map((speed) => (
                    <button
                      key={speed}
                      type="button"
                      aria-pressed={playbackSpeed === speed}
                      onClick={() => setPlaybackSpeed(speed)}
                      className={`min-h-[40px] py-1 px-2.5 rounded-md font-semibold cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A] ${
                        playbackSpeed === speed
                          ? 'bg-[#1F3A6E] text-[#F6EFDD] border border-[#648CD4]/50'
                          : 'bg-white dark:bg-slate-800 border border-[#D9B45A]/20 dark:border-transparent text-[#3F3A32] dark:text-slate-300 hover:text-[#1B1A17] dark:hover:text-white'
                      }`}
                    >
                      {speed}x
                    </button>
                  ))}
                </div>
              </div>

              {/* Daily Khatma Sleep Timer */}
              <div className="flex items-center gap-2">
                <Clock className="w-3.5 h-3.5 text-[#5C5549] dark:text-slate-400" />
                <span className="text-[#5C5549] dark:text-slate-400">{t('مؤقت الورد:', 'Sleep Timer:')}</span>
                <select
                  value={khatmaTimerMinutes}
                  onChange={(e) => setKhatmaTimerMinutes(Number(e.target.value))}
                  aria-label={t('مؤقت إيقاف الورد', 'Sleep timer')}
                  className="min-h-[40px] bg-white dark:bg-slate-900 border border-[#D9B45A]/25 dark:border-slate-800 rounded-md text-[#1B1A17] dark:text-[#F6EFDD] py-1 px-2 outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
                >
                  <option value={0}>{t('بدون إيقاف', 'Off')}</option>
                  <option value={15}>{t('15 دقيقة', '15 min')}</option>
                  <option value={30}>{t('30 دقيقة', '30 min')}</option>
                  <option value={45}>{t('45 دقيقة', '45 min')}</option>
                  <option value={60}>{t('ساعة كاملة', '1 hour')}</option>
                </select>
                {timeRemaining > 0 && (
                  <span className="text-[#8A6418] dark:text-[#D9B45A] font-mono text-[11px]">
                    ({Math.floor(timeRemaining / 60)}
                    {t('د', 'm')})
                  </span>
                )}
              </div>

              {/* Real Offline Audio Cache Download */}
              <div className="flex flex-col items-end justify-center gap-1">
                <button
                  type="button"
                  onClick={onDownloadSurah}
                  disabled={isDownloaded || isDownloading}
                  className={`min-h-[40px] py-1 px-2.5 rounded-lg font-medium border flex items-center gap-1.5 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A] ${
                    isDownloaded
                      ? 'bg-[#1F3A6E] border-[#648CD4]/40 text-[#D9B45A]'
                      : downloadError
                      ? 'bg-rose-950/40 border-rose-500/40 text-rose-600 dark:text-rose-300'
                      : 'bg-white dark:bg-slate-900 border-[#D9B45A]/25 dark:border-slate-800 text-[#1B1A17] dark:text-slate-200 hover:border-[#8A6418]/45 dark:hover:border-slate-700'
                  }`}
                  title={
                    isDownloaded
                      ? t(
                          'السورة محفوظة بالكامل في ذاكرة المتصفح للاستماع دون إنترنت',
                          'Surah fully cached in browser storage for offline listening'
                        )
                      : downloadError ||
                        t(
                          'تخزين تلاوات هذه السورة للعمل دون اتصال بالإنترنت',
                          'Download Surah audio for offline playback'
                        )
                  }
                >
                  {isDownloaded ? (
                    <>
                      <CheckCircle2 className="w-3.5 h-3.5 text-[#D9B45A]" />
                      <span>{t('محفوظة دون إنترنت', 'Saved Offline')}</span>
                    </>
                  ) : isDownloading ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin text-[#D9B45A]" />
                      <span>
                        {downloadProgress
                          ? t(
                              `جارٍ الحفظ (${downloadProgress.completed}/${downloadProgress.total})...`,
                              `Saving (${downloadProgress.completed}/${downloadProgress.total})...`
                            )
                          : t('جارِ التخزين...', 'Saving...')}
                      </span>
                    </>
                  ) : downloadError ? (
                    <>
                      <AlertCircle className="w-3.5 h-3.5 text-rose-500 dark:text-rose-400" />
                      <span>{t('تعذر التحميل · أعد المحاولة', 'Download Failed · Retry')}</span>
                    </>
                  ) : (
                    <>
                      <Download className="w-3.5 h-3.5 text-[#1F3A6E] dark:text-[#648CD4]" />
                      <span>{t('حفظ السورة دون إنترنت', 'Save Surah Offline')}</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            {/* A-B Ayah Range Loop */}
            <div className="pt-2 border-t border-[#D9B45A]/15 dark:border-slate-800/70 flex flex-wrap items-center justify-between gap-2 tabular-nums">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={onToggleRangeLoop}
                  className={`min-h-[40px] py-1 px-2.5 rounded-lg font-bold border flex items-center gap-1.5 cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A] ${
                    isRangeLoopEnabled
                      ? 'bg-[#D9B45A]/20 border-[#D9B45A] text-[#8A6418] dark:text-[#D9B45A]'
                      : 'bg-white dark:bg-slate-900 border-[#D9B45A]/25 dark:border-slate-800 text-[#3F3A32] dark:text-slate-300'
                  }`}
                >
                  <Repeat className="w-3.5 h-3.5 shrink-0" />
                  <span>
                    {isRangeLoopEnabled
                      ? t(
                          `نطاق: ${fmt(rangeStartAyah)}–${fmt(rangeEndAyah)}`,
                          `Range: ${fmt(rangeStartAyah)}–${fmt(rangeEndAyah)}`
                        )
                      : t('تكرار مقطع آيات', 'A–B Range Loop')}
                  </span>
                </button>

                {isRangeLoopEnabled && (
                  <>
                    <select
                      value={rangeStartAyah}
                      onChange={(e) => onChangeRangeBound(e.target.value, 'start')}
                      aria-label={t('من الآية', 'From Ayah')}
                      className="min-h-[40px] bg-white dark:bg-slate-900 border border-[#D9B45A]/30 dark:border-slate-700 rounded-md px-2 py-1 text-xs font-bold text-[#1B1A17] dark:text-[#F6EFDD] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
                    >
                      {Array.from({ length: totalAyahs }, (_, i) => i + 1).map((n) => (
                        <option key={n} value={n}>
                          {t(`من ${fmt(n)}`, `From ${fmt(n)}`)}
                        </option>
                      ))}
                    </select>
                    <select
                      value={rangeEndAyah}
                      onChange={(e) => onChangeRangeBound(e.target.value, 'end')}
                      aria-label={t('إلى الآية', 'To Ayah')}
                      className="min-h-[40px] bg-white dark:bg-slate-900 border border-[#D9B45A]/30 dark:border-slate-700 rounded-md px-2 py-1 text-xs font-bold text-[#1B1A17] dark:text-[#F6EFDD] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
                    >
                      {Array.from({ length: totalAyahs }, (_, i) => i + 1).map((n) => (
                        <option key={n} value={n}>
                          {t(`إلى ${fmt(n)}`, `To ${fmt(n)}`)}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={onPlaySelectedRange}
                      className="min-h-[40px] px-2.5 py-1 rounded-lg bg-[#1F3A6E] hover:bg-[#2E5499] text-[#F6EFDD] font-bold flex items-center gap-1 cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
                    >
                      <Play className="w-3 h-3 text-[#D9B45A] fill-current" />
                      <span>{t('تشغيل النطاق', 'Play Range')}</span>
                    </button>
                  </>
                )}
              </div>

              {isRangeLoopEnabled && (
                <div className="flex items-center gap-1">
                  {([2, 3, 'loop'] as const).map((target) => (
                    <button
                      key={String(target)}
                      type="button"
                      onClick={() => onChangeRangeRepeatTarget(target)}
                      className={`min-h-[40px] px-2.5 py-1 rounded-md font-bold border cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A] ${
                        rangeRepeatTarget === target
                          ? 'bg-[#1F3A6E] border-[#648CD4]/60 text-[#F6EFDD]'
                          : 'bg-white dark:bg-slate-900 border-[#D9B45A]/20 dark:border-slate-800 text-[#5C5549] dark:text-slate-300'
                      }`}
                    >
                      {target === 'loop'
                        ? t('مستمر', 'Loop')
                        : target === 2
                        ? t(`٢× (${fmt(rangeCycleCount)}/٢)`, `2× (${rangeCycleCount}/2)`)
                        : t(`٣× (${fmt(rangeCycleCount)}/٣)`, `3× (${rangeCycleCount}/3)`)}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
