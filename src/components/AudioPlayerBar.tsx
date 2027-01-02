import React from 'react';
import { AlertCircle, SkipBack, SkipForward, X } from 'lucide-react';
import { Reciter, getRecitersByRiwayah, getReciterDisplayName } from '../data/reciters';
import type { RiwayahId } from '../data/quranEditions';
import { useLanguage } from '../utils/i18n';
import { useAudioPlayerEngine } from '../hooks/useAudioPlayerEngine';
import { MushafAudioSheet } from './audio/MushafAudioSheet';
import { FullScreenAudioCapsule } from './audio/FullScreenAudioCapsule';
import { StandardAudioDock } from './audio/StandardAudioDock';

export type {
  AudioRangeLoopConfig,
  AudioEndTransitionInput,
  AudioEndAction,
  MediaSessionMetadataPayload,
} from '../utils/audioPlayerHelpers';
export {
  resolveAudioEndedTransition,
  buildMediaSessionMetadataPayload,
} from '../utils/audioPlayerHelpers';

interface AudioPlayerBarProps {
  surahNumber: number;
  surahName: string;
  totalAyahs: number;
  currentAyahNumber: number;
  onAyahChange: (ayahNum: number) => void;
  isPlaying: boolean;
  onPlayPauseToggle: (playing: boolean) => void;
  isSmartScrollEnabled: boolean;
  onToggleSmartScroll: () => void;
  onPlaybackProgress?: (currentTime: number, duration: number, playbackSpeed?: number) => void;
  onAyahComplete?: (ayahNumber: number, durationSeconds: number) => void;
  isFullScreen?: boolean;
  isVisible?: boolean;
  onHideBar?: () => void;
  selectedReciter?: Reciter;
  onSelectReciter?: (reciter: Reciter) => void;
  activeRiwayah?: RiwayahId;
  playTriggerNonce?: number;
  stopAfterAyahMode?: boolean;
  memorizationRepeatTarget?: 1 | 2 | 3 | 'loop';
  onMemorizationRepeatChange?: (currentCount: number) => void;
  onPlaybackCycleComplete?: (ayahNumber: number) => void;
  mushafSheetMode?: boolean;
  isMushafSheetOpen?: boolean;
  onCloseMushafSheet?: () => void;
  isChromeHidden?: boolean;
  onAdvanceNextSurah?: (nextSurahNumber: number) => void;
}

export const AudioPlayerBar: React.FC<AudioPlayerBarProps> = ({
  surahNumber,
  surahName,
  totalAyahs,
  currentAyahNumber,
  onAyahChange,
  isPlaying,
  onPlayPauseToggle,
  isSmartScrollEnabled,
  onToggleSmartScroll,
  onPlaybackProgress,
  onAyahComplete,
  isFullScreen = false,
  isVisible = true,
  onHideBar,
  selectedReciter: propSelectedReciter,
  onSelectReciter: propOnSelectReciter,
  activeRiwayah = 'hafs',
  playTriggerNonce = 0,
  stopAfterAyahMode = false,
  memorizationRepeatTarget = 1,
  onMemorizationRepeatChange,
  onPlaybackCycleComplete,
  mushafSheetMode = false,
  isMushafSheetOpen = false,
  onCloseMushafSheet,
  isChromeHidden = false,
  onAdvanceNextSurah,
}) => {
  const { lang, dir, t } = useLanguage();
  const hafsReciters = getRecitersByRiwayah('hafs');
  const warshReciters = getRecitersByRiwayah('warsh');

  const renderReciterOptions = () => (
    <>
      <optgroup label={t('تلاوات برواية حفص عن عاصم', "Hafs 'an Asim")}>
        {hafsReciters.map((r) => (
          <option key={r.id} value={r.id}>
            {getReciterDisplayName(r, lang)}
          </option>
        ))}
      </optgroup>
      <optgroup label={t('تلاوات برواية ورش عن نافع', "Warsh 'an Nafi")}>
        {warshReciters.map((r) => (
          <option key={r.id} value={r.id}>
            {getReciterDisplayName(r, lang)}
          </option>
        ))}
      </optgroup>
    </>
  );

  const PrevIcon = dir === 'rtl' ? SkipForward : SkipBack;
  const NextIcon = dir === 'rtl' ? SkipBack : SkipForward;

  const engine = useAudioPlayerEngine({
    surahNumber,
    surahName,
    totalAyahs,
    currentAyahNumber,
    onAyahChange,
    isPlaying,
    onPlayPauseToggle,
    onPlaybackProgress,
    onAyahComplete,
    selectedReciter: propSelectedReciter,
    onSelectReciter: propOnSelectReciter,
    playTriggerNonce,
    stopAfterAyahMode,
    memorizationRepeatTarget,
    onMemorizationRepeatChange,
    onPlaybackCycleComplete,
    onAdvanceNextSurah,
  });

  return (
    <>
      {/* Hidden Persistent Audio Element - Always mounted so recitation never cuts off */}
      <audio
        ref={engine.audioRef}
        src={engine.activeAudioSrc}
        onLoadedMetadata={engine.syncPlaybackRate}
        onPlay={engine.syncPlaybackRate}
        onEnded={engine.handleAudioEnded}
        onTimeUpdate={engine.handleTimeUpdate}
        onError={engine.handleAudioError}
      />

      {/* Visible Recitation Error Toast with Direct User-Gesture Retry */}
      {engine.audioError && !isChromeHidden && (
        <div
          role="alert"
          className={`fixed left-1/2 -translate-x-1/2 z-[55] w-[min(94vw,460px)] px-3.5 py-2.5 rounded-2xl border shadow-2xl backdrop-blur-xl flex items-center justify-between gap-2 text-xs bg-rose-50/95 dark:bg-rose-950/95 border-rose-500/45 text-rose-900 dark:text-rose-100 ${
            mushafSheetMode
              ? 'dock-above-toast'
              : isFullScreen
              ? 'bottom-20'
              : 'bottom-[calc(var(--bayan-bottom-nav-height)+4.75rem)] lg:bottom-20'
          }`}
        >
          <div className="flex items-center gap-2 min-w-0">
            <AlertCircle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" />
            <span className="truncate font-semibold">{engine.audioError}</span>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={engine.handleRetryPlayback}
              className="min-h-[40px] px-3 rounded-lg bg-[#1F3A6E] hover:bg-[#2E5499] text-[#F6EFDD] font-bold text-[11px] cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
            >
              {t('إعادة المحاولة', 'Retry')}
            </button>
            <button
              type="button"
              onClick={() => engine.setAudioError(null)}
              aria-label={t('إغلاق التنبيه', 'Dismiss error')}
              className="min-w-[40px] min-h-[40px] rounded-lg hover:bg-rose-200/50 dark:hover:bg-rose-900/50 flex items-center justify-center cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {mushafSheetMode ? (
        isMushafSheetOpen && !isChromeHidden ? (
          <MushafAudioSheet
            totalAyahs={totalAyahs}
            currentAyahNumber={currentAyahNumber}
            displaySurahName={engine.displaySurahName}
            displayReciterName={engine.displayReciterName}
            displayReciterStyle={engine.displayReciterStyle}
            selectedReciter={engine.selectedReciter}
            setSelectedReciter={engine.setSelectedReciter}
            renderReciterOptions={renderReciterOptions}
            activeRiwayah={activeRiwayah}
            isPlaying={isPlaying}
            onPlayPauseToggle={onPlayPauseToggle}
            onAyahChange={onAyahChange}
            onClose={onCloseMushafSheet}
            audioProgress={engine.audioProgress}
            onSeek={engine.handleSeek}
            onSeekKeyDown={engine.handleSeekKeyDown}
            repeatMode={engine.repeatMode}
            repeatCounter={engine.repeatCounter}
            onCycleRepeatMode={engine.cycleRepeatMode}
            playbackSpeed={engine.playbackSpeed}
            setPlaybackSpeed={engine.setPlaybackSpeed}
            isSmartScrollEnabled={isSmartScrollEnabled}
            onToggleSmartScroll={onToggleSmartScroll}
            isRangeLoopEnabled={engine.isRangeLoopEnabled}
            rangeStartAyah={engine.rangeStartAyah}
            rangeEndAyah={engine.rangeEndAyah}
            rangeRepeatTarget={engine.rangeRepeatTarget}
            rangeCycleCount={engine.rangeCycleCount}
            onToggleRangeLoop={engine.toggleRangeLoop}
            onChangeRangeBound={engine.changeRangeBound}
            onChangeRangeRepeatTarget={engine.changeRangeRepeatTarget}
            onPlaySelectedRange={engine.playSelectedRange}
            khatmaTimerMinutes={engine.khatmaTimerMinutes}
            setKhatmaTimerMinutes={engine.setKhatmaTimerMinutes}
            timeRemaining={engine.timeRemaining}
            isDownloaded={engine.isDownloaded}
            isDownloading={engine.isDownloading}
            downloadProgress={engine.downloadProgress}
            downloadError={engine.downloadError}
            onDownloadSurah={engine.handleDownloadSurah}
            PrevIcon={PrevIcon}
            NextIcon={NextIcon}
          />
        ) : null
      ) : !isVisible ? null : isFullScreen ? (
        <FullScreenAudioCapsule
          totalAyahs={totalAyahs}
          currentAyahNumber={currentAyahNumber}
          displayReciterName={engine.displayReciterName}
          selectedReciter={engine.selectedReciter}
          setSelectedReciter={engine.setSelectedReciter}
          renderReciterOptions={renderReciterOptions}
          isPlaying={isPlaying}
          onPlayPauseToggle={onPlayPauseToggle}
          onAyahChange={onAyahChange}
          onHideBar={onHideBar}
          isMinimized={engine.isMinimizedInFullScreen}
          setIsMinimized={engine.setIsMinimizedInFullScreen}
          isExpanded={engine.isExpanded}
          setIsExpanded={engine.setIsExpanded}
          audioProgress={engine.audioProgress}
          onSeek={engine.handleSeek}
          onSeekKeyDown={engine.handleSeekKeyDown}
          repeatMode={engine.repeatMode}
          repeatCounter={engine.repeatCounter}
          onCycleRepeatMode={engine.cycleRepeatMode}
          playbackSpeed={engine.playbackSpeed}
          setPlaybackSpeed={engine.setPlaybackSpeed}
          isSmartScrollEnabled={isSmartScrollEnabled}
          onToggleSmartScroll={onToggleSmartScroll}
          isRangeLoopEnabled={engine.isRangeLoopEnabled}
          rangeStartAyah={engine.rangeStartAyah}
          rangeEndAyah={engine.rangeEndAyah}
          rangeRepeatTarget={engine.rangeRepeatTarget}
          rangeCycleCount={engine.rangeCycleCount}
          onToggleRangeLoop={engine.toggleRangeLoop}
          onChangeRangeBound={engine.changeRangeBound}
          onChangeRangeRepeatTarget={engine.changeRangeRepeatTarget}
          onPlaySelectedRange={engine.playSelectedRange}
          PrevIcon={PrevIcon}
          NextIcon={NextIcon}
        />
      ) : (
        <StandardAudioDock
          totalAyahs={totalAyahs}
          currentAyahNumber={currentAyahNumber}
          displaySurahName={engine.displaySurahName}
          displayReciterName={engine.displayReciterName}
          displayReciterStyle={engine.displayReciterStyle}
          selectedReciter={engine.selectedReciter}
          setSelectedReciter={engine.setSelectedReciter}
          renderReciterOptions={renderReciterOptions}
          isPlaying={isPlaying}
          onPlayPauseToggle={onPlayPauseToggle}
          onAyahChange={onAyahChange}
          onHideBar={onHideBar}
          isExpanded={engine.isExpanded}
          setIsExpanded={engine.setIsExpanded}
          audioProgress={engine.audioProgress}
          onSeek={engine.handleSeek}
          onSeekKeyDown={engine.handleSeekKeyDown}
          repeatMode={engine.repeatMode}
          repeatCounter={engine.repeatCounter}
          onCycleRepeatMode={engine.cycleRepeatMode}
          playbackSpeed={engine.playbackSpeed}
          setPlaybackSpeed={engine.setPlaybackSpeed}
          isSmartScrollEnabled={isSmartScrollEnabled}
          onToggleSmartScroll={onToggleSmartScroll}
          isRangeLoopEnabled={engine.isRangeLoopEnabled}
          rangeStartAyah={engine.rangeStartAyah}
          rangeEndAyah={engine.rangeEndAyah}
          rangeRepeatTarget={engine.rangeRepeatTarget}
          rangeCycleCount={engine.rangeCycleCount}
          onToggleRangeLoop={engine.toggleRangeLoop}
          onChangeRangeBound={engine.changeRangeBound}
          onChangeRangeRepeatTarget={engine.changeRangeRepeatTarget}
          onPlaySelectedRange={engine.playSelectedRange}
          khatmaTimerMinutes={engine.khatmaTimerMinutes}
          setKhatmaTimerMinutes={engine.setKhatmaTimerMinutes}
          timeRemaining={engine.timeRemaining}
          isDownloaded={engine.isDownloaded}
          isDownloading={engine.isDownloading}
          downloadProgress={engine.downloadProgress}
          downloadError={engine.downloadError}
          onDownloadSurah={engine.handleDownloadSurah}
          PrevIcon={PrevIcon}
          NextIcon={NextIcon}
        />
      )}
    </>
  );
};
