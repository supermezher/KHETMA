import React from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Download,
  Loader2,
  Pause,
  Play,
  Repeat,
  RotateCcw,
  Sparkles,
  Volume2,
  X,
} from 'lucide-react';
import { Reciter, RECITERS_LIST } from '../../data/reciters';
import type { RiwayahId } from '../../data/quranEditions';
import { AudioPlaybackSpeed, AudioRepeatMode } from '../../utils/phase5Helpers';
import { formatLocalizedDigits, useLanguage } from '../../utils/i18n';

interface MushafAudioSheetProps {
  totalAyahs: number;
  currentAyahNumber: number;
  displaySurahName: string;
  displayReciterName: string;
  displayReciterStyle: string;
  selectedReciter: Reciter;
  setSelectedReciter: (r: Reciter) => void;
  renderReciterOptions: () => React.ReactNode;
  activeRiwayah: RiwayahId;
  isPlaying: boolean;
  onPlayPauseToggle: (playing: boolean) => void;
  onAyahChange: (ayahNum: number) => void;
  onClose?: () => void;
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

export const MushafAudioSheet: React.FC<MushafAudioSheetProps> = ({
  totalAyahs,
  currentAyahNumber,
  displaySurahName,
  displayReciterName,
  displayReciterStyle,
  selectedReciter,
  setSelectedReciter,
  renderReciterOptions,
  activeRiwayah,
  isPlaying,
  onPlayPauseToggle,
  onAyahChange,
  onClose,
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
    <>
      <div
        className="fixed inset-0 z-40 bg-black/25 backdrop-blur-[1px]"
        onClick={() => onClose?.()}
      />
      <div
        role="dialog"
        aria-label={t('أدوات التلاوة والصوت', 'Recitation & Audio Controls')}
        className="fixed dock-above-sheet overflow-y-auto left-1/2 -translate-x-1/2 z-[45] w-[min(94vw,520px)] rounded-3xl bg-[#FBF7EE]/95 dark:bg-[#10161f]/95 border border-[#D9B45A]/35 shadow-2xl backdrop-blur-xl p-3.5 space-y-3 animate-in fade-in slide-in-from-bottom-2 duration-150"
      >
        {/* Scrubbable Audio Progress Line */}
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
          className="w-full h-1.5 bg-[#E5DAC0] dark:bg-slate-800 hover:h-2 focus-visible:h-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#D9B45A] rounded-full cursor-pointer transition-all relative overflow-hidden"
          title={t('تقديم وتأخير التلاوة', 'Seek recitation')}
        >
          <div
            className="h-full bg-gradient-to-r from-[#1F3A6E] via-[#2E5499] to-[#D9B45A] rounded-full"
            style={{ width: `${audioProgress}%` }}
          />
        </div>

        {/* Header */}
        <div className="flex items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2 min-w-0">
            <span className="w-8 h-8 rounded-xl bg-[#1F3A6E]/10 dark:bg-[#1F3A6E]/55 border border-[#648CD4]/35 flex items-center justify-center text-[#8A6418] dark:text-[#D9B45A] shrink-0">
              <Volume2 className="w-4 h-4" />
            </span>
            <div className="min-w-0">
              <div className="font-bold text-[#1B1A17] dark:text-[#F6EFDD] truncate">
                {t(
                  `سورة ${displaySurahName} · الآية ${fmt(currentAyahNumber)} / ${fmt(totalAyahs)}`,
                  `Surah ${displaySurahName} · Ayah ${fmt(currentAyahNumber)} / ${fmt(totalAyahs)}`
                )}
              </div>
              <div className="text-[11px] text-[#5C5549] dark:text-slate-400 truncate">
                {displayReciterName} · {displayReciterStyle}
              </div>
            </div>
          </div>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label={t('إغلاق أدوات التلاوة', 'Close audio controls')}
              className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-[#5C5549] dark:text-slate-400 hover:bg-[#EFE6D1] dark:hover:bg-slate-800 cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Transport + Reciter */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => onAyahChange(Math.max(1, currentAyahNumber - 1))}
              disabled={currentAyahNumber <= 1}
              aria-label={t('الآية السابقة', 'Previous Ayah')}
              className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl bg-white dark:bg-slate-900 border border-[#D9B45A]/25 dark:border-slate-800 text-[#1B1A17] dark:text-slate-200 disabled:opacity-35 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
            >
              <PrevIcon className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => onPlayPauseToggle(!isPlaying)}
              aria-label={isPlaying ? t('إيقاف مؤقت', 'Pause') : t('تشغيل التلاوة', 'Play recitation')}
              className="w-11 h-11 rounded-full bg-[#1F3A6E] hover:bg-[#2E5499] border border-[#648CD4]/50 text-[#F6EFDD] flex items-center justify-center shadow-lg transition-transform active:scale-95 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
            >
              {isPlaying ? (
                <Pause className="w-4 h-4" />
              ) : (
                <Play className="w-4 h-4 ms-0.5 text-[#D9B45A] fill-[#D9B45A]" />
              )}
            </button>
            <button
              type="button"
              onClick={() => onAyahChange(Math.min(totalAyahs, currentAyahNumber + 1))}
              disabled={currentAyahNumber >= totalAyahs}
              aria-label={t('الآية التالية', 'Next Ayah')}
              className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl bg-white dark:bg-slate-900 border border-[#D9B45A]/25 dark:border-slate-800 text-[#1B1A17] dark:text-slate-200 disabled:opacity-35 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
            >
              <NextIcon className="w-4 h-4" />
            </button>
          </div>

          <select
            value={selectedReciter.id}
            onChange={(e) => {
              const found = RECITERS_LIST.find((r) => r.id === e.target.value);
              if (found) setSelectedReciter(found);
            }}
            aria-label={t('اختيار القارئ', 'Select reciter')}
            className="min-h-[40px] flex-1 min-w-0 bg-white dark:bg-slate-900 border border-[#D9B45A]/30 dark:border-slate-700/80 rounded-xl text-xs font-bold text-[#1B1A17] dark:text-[#F6EFDD] py-1.5 px-2.5 outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A] cursor-pointer"
          >
            {renderReciterOptions()}
          </select>
        </div>

        {activeRiwayah &&
          ((activeRiwayah === 'warsh' && selectedReciter.riwayahId !== 'warsh') ||
            (activeRiwayah === 'hafs' && selectedReciter.riwayahId !== 'hafs')) && (
            <p className="text-[11px] text-[#8A6418] dark:text-[#D9B45A] font-medium">
              {activeRiwayah === 'warsh'
                ? t(
                    'ملاحظة: المصحف معروض برواية ورش بينما القارئ المختار يقرأ بحفص.',
                    "Note: Mus'haf displays Warsh while the active reciter recites in Hafs."
                  )
                : t(
                    'ملاحظة: المصحف معروض برواية حفص بينما القارئ المختار يقرأ بورش.',
                    "Note: Mus'haf displays Hafs while the active reciter recites in Warsh."
                  )}
            </p>
          )}

        {/* Repeat, Speed & Sync */}
        <div className="pt-2.5 border-t border-[#D9B45A]/20 dark:border-slate-800/80 flex flex-wrap items-center justify-between gap-2 text-xs">
          <button
            type="button"
            aria-pressed={repeatMode !== 'none'}
            onClick={onCycleRepeatMode}
            className={`min-h-[40px] py-1.5 px-2.5 rounded-xl font-semibold border flex items-center gap-1 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A] ${
              repeatMode !== 'none'
                ? 'bg-[#D9B45A]/20 border-[#D9B45A]/60 text-[#8A6418] dark:text-[#D9B45A]'
                : 'bg-white dark:bg-slate-900 border-[#D9B45A]/25 dark:border-slate-800 text-[#3F3A32] dark:text-slate-300'
            }`}
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>
              {repeatMode === 'none'
                ? t('التكرار: بدون', 'Repeat: Off')
                : repeatMode === '2-times'
                ? t(`مرتان (${repeatCounter}/2)`, `2× (${repeatCounter}/2)`)
                : repeatMode === '3-times'
                ? t(`3 مرات (${repeatCounter}/3)`, `3× (${repeatCounter}/3)`)
                : t('مستمر', 'Loop')}
            </span>
          </button>

          <div className="flex items-center gap-1">
            {([0.75, 1.0, 1.25] as const).map((speed) => (
              <button
                key={speed}
                type="button"
                aria-pressed={playbackSpeed === speed}
                onClick={() => setPlaybackSpeed(speed)}
                className={`min-h-[40px] py-1.5 px-2.5 rounded-xl font-bold cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A] ${
                  playbackSpeed === speed
                    ? 'bg-[#1F3A6E] text-[#F6EFDD] border border-[#648CD4]/50'
                    : 'bg-white dark:bg-slate-900 border border-[#D9B45A]/20 dark:border-slate-800 text-[#3F3A32] dark:text-slate-300'
                }`}
              >
                {speed}x
              </button>
            ))}
          </div>

          <button
            type="button"
            aria-pressed={isSmartScrollEnabled}
            onClick={onToggleSmartScroll}
            className={`min-h-[40px] py-1.5 px-2.5 rounded-xl font-semibold border flex items-center gap-1 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A] ${
              isSmartScrollEnabled
                ? 'bg-[#1F3A6E] dark:bg-[#1F3A6E]/60 border-[#648CD4]/50 text-[#F6EFDD] dark:text-[#D9B45A]'
                : 'bg-white dark:bg-slate-900 border-[#D9B45A]/25 dark:border-slate-800 text-[#3F3A32] dark:text-slate-300'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>{t('مزامنة التمرير', 'Auto-Sync')}</span>
          </button>
        </div>

        {/* A-B Ayah Range Loop Section */}
        <div className="pt-2.5 border-t border-[#D9B45A]/20 dark:border-slate-800/80 space-y-2 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              onClick={onToggleRangeLoop}
              className={`min-h-[40px] py-1.5 px-2.5 rounded-xl font-bold border flex items-center gap-1.5 cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A] ${
                isRangeLoopEnabled
                  ? 'bg-[#D9B45A]/20 border-[#D9B45A] text-[#8A6418] dark:text-[#D9B45A]'
                  : 'bg-white dark:bg-slate-900 border-[#D9B45A]/25 dark:border-slate-800 text-[#3F3A32] dark:text-slate-300'
              }`}
            >
              <Repeat className="w-3.5 h-3.5 shrink-0" />
              <span>
                {isRangeLoopEnabled
                  ? t(
                      `نطاق الحفظ: ${fmt(rangeStartAyah)}–${fmt(rangeEndAyah)}`,
                      `Loop Range: ${fmt(rangeStartAyah)}–${fmt(rangeEndAyah)}`
                    )
                  : t('تكرار مقطع آيات (من - إلى)', 'A–B Range Loop')}
              </span>
            </button>

            {isRangeLoopEnabled && (
              <button
                type="button"
                onClick={onPlaySelectedRange}
                className="min-h-[40px] px-3 py-1.5 rounded-xl bg-[#1F3A6E] hover:bg-[#2E5499] text-[#F6EFDD] font-bold text-xs flex items-center gap-1.5 cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
              >
                <Play className="w-3.5 h-3.5 text-[#D9B45A] fill-current" />
                <span>{t('تشغيل المقطع', 'Play Range')}</span>
              </button>
            )}
          </div>

          {isRangeLoopEnabled && (
            <div className="p-2.5 rounded-xl bg-[#EFE6D1]/65 dark:bg-slate-900/90 border border-[#D9B45A]/25 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 tabular-nums">
              <div className="flex items-center gap-1.5">
                <label className="text-[11px] font-semibold text-[#5C5549] dark:text-slate-400">
                  {t('من:', 'From:')}
                </label>
                <select
                  value={rangeStartAyah}
                  onChange={(e) => onChangeRangeBound(e.target.value, 'start')}
                  aria-label={t('من الآية', 'From Ayah')}
                  className="min-h-[40px] bg-white dark:bg-slate-950 border border-[#D9B45A]/30 dark:border-slate-700 rounded-lg px-2.5 py-1 text-xs font-bold text-[#1B1A17] dark:text-[#F6EFDD] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
                >
                  {Array.from({ length: totalAyahs }, (_, i) => i + 1).map((n) => (
                    <option key={n} value={n}>
                      {fmt(n)}
                    </option>
                  ))}
                </select>

                <label className="text-[11px] font-semibold text-[#5C5549] dark:text-slate-400 ms-1">
                  {t('إلى:', 'To:')}
                </label>
                <select
                  value={rangeEndAyah}
                  onChange={(e) => onChangeRangeBound(e.target.value, 'end')}
                  aria-label={t('إلى الآية', 'To Ayah')}
                  className="min-h-[40px] bg-white dark:bg-slate-950 border border-[#D9B45A]/30 dark:border-slate-700 rounded-lg px-2.5 py-1 text-xs font-bold text-[#1B1A17] dark:text-[#F6EFDD] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
                >
                  {Array.from({ length: totalAyahs }, (_, i) => i + 1).map((n) => (
                    <option key={n} value={n}>
                      {fmt(n)}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-center gap-1">
                {([2, 3, 'loop'] as const).map((target) => {
                  const active = rangeRepeatTarget === target;
                  return (
                    <button
                      key={String(target)}
                      type="button"
                      onClick={() => onChangeRangeRepeatTarget(target)}
                      className={`min-h-[40px] px-2.5 py-1 rounded-lg text-[11px] font-bold border cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A] ${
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
            </div>
          )}
        </div>

        {/* Sleep Timer & Offline Cache */}
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5 text-[#5C5549] dark:text-slate-400" />
            <select
              value={khatmaTimerMinutes}
              onChange={(e) => setKhatmaTimerMinutes(Number(e.target.value))}
              aria-label={t('مؤقت إيقاف الورد', 'Sleep timer')}
              className="min-h-[40px] bg-white dark:bg-slate-900 border border-[#D9B45A]/25 dark:border-slate-800 rounded-xl text-[#1B1A17] dark:text-[#F6EFDD] py-1.5 px-2.5 outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A] cursor-pointer"
            >
              <option value={0}>{t('مؤقت النوم: بدون', 'Sleep Timer: Off')}</option>
              <option value={15}>{t('١٥ دقيقة', '15 min')}</option>
              <option value={30}>{t('٣٠ دقيقة', '30 min')}</option>
              <option value={45}>{t('٤٥ دقيقة', '45 min')}</option>
              <option value={60}>{t('ساعة كاملة', '1 hour')}</option>
            </select>
            {timeRemaining > 0 && (
              <span className="text-[#8A6418] dark:text-[#D9B45A] font-bold tabular-nums">
                ({fmt(Math.max(1, Math.ceil(timeRemaining / 60)))}
                {t('د', 'm')})
              </span>
            )}
          </div>

          <button
            type="button"
            onClick={onDownloadSurah}
            disabled={isDownloaded || isDownloading}
            className={`min-h-[40px] py-1.5 px-3 rounded-xl font-semibold border flex items-center gap-1.5 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A] ${
              isDownloaded
                ? 'bg-[#1F3A6E] border-[#648CD4]/40 text-[#D9B45A]'
                : downloadError
                ? 'bg-rose-950/40 border-rose-500/40 text-rose-600 dark:text-rose-300'
                : 'bg-white dark:bg-slate-900 border-[#D9B45A]/25 dark:border-slate-800 text-[#1B1A17] dark:text-slate-200'
            }`}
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
                    ? `${fmt(downloadProgress.completed)}/${fmt(downloadProgress.total)}`
                    : t('جارٍ الحفظ...', 'Saving...')}
                </span>
              </>
            ) : downloadError ? (
              <>
                <AlertCircle className="w-3.5 h-3.5 text-rose-500" />
                <span>{t('أعد التحميل', 'Retry')}</span>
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
    </>
  );
};
