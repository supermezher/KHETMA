import React from 'react';
import { Ayah } from '../data/quranService';
import { Reciter } from '../data/reciters';
import { MushafFontId } from '../data/quranEditions';
import { useSocialShareStudio } from '../hooks/useSocialShareStudio';
import { SocialShareControls } from './share/SocialShareControls';
import { SocialShareExportActions } from './share/SocialShareExportActions';

export interface SocialShareModalProps {
  isOpen: boolean;
  onClose: () => void;
  ayah: Ayah | null;
  surahName: string;
  surahNumber?: number;
  selectedReciter?: Reciter;
  mushafFont?: MushafFontId;
  initialReflectionText?: string;
  initialReflectionDir?: 'rtl' | 'ltr';
  initialReflectionLabel?: string;
}

export const SocialShareModal: React.FC<SocialShareModalProps> = ({
  isOpen,
  onClose,
  ayah,
  surahName,
  surahNumber = 1,
  selectedReciter,
  mushafFont,
  initialReflectionText,
  initialReflectionDir = 'rtl',
  initialReflectionLabel,
}) => {
  const studio = useSocialShareStudio({
    isOpen,
    onClose,
    ayah,
    surahName,
    surahNumber,
    selectedReciter,
    mushafFont,
    initialReflectionText,
    initialReflectionDir,
  });

  if (!isOpen || !ayah) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="social-share-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-black/55 dark:bg-black/85 backdrop-blur-md animate-in fade-in duration-200"
    >
      <div
        ref={studio.dialogCardRef}
        className="relative w-full max-w-6xl max-h-[94vh] bg-[#FBF7EE] dark:bg-[#10161f] border border-[#8A6418]/30 dark:border-slate-800 rounded-2xl shadow-2xl flex flex-col md:flex-row overflow-hidden"
      >
        {/* Controls Studio Sidebar */}
        <div className="w-full md:w-[370px] shrink-0 p-4 sm:p-5 border-b md:border-b-0 md:border-e border-[#E3D9C3] dark:border-slate-800 bg-[#FBF7EE] dark:bg-[#10161f] flex flex-col gap-4 overflow-y-auto max-h-[52vh] md:max-h-[94vh]">
          <SocialShareControls
            onClose={onClose}
            lang={studio.lang}
            isEnglish={studio.isEnglish}
            fileInputRef={studio.fileInputRef}
            aspectRatio={studio.aspectRatio}
            setAspectRatio={studio.setAspectRatio}
            theme={studio.theme}
            setTheme={studio.setTheme}
            customImageDataUrl={studio.customImageDataUrl}
            onUploadCustomImage={studio.handleUploadCustomImage}
            onClearCustomImage={studio.handleClearCustomImage}
            overlayOpacity={studio.overlayOpacity}
            setOverlayOpacity={studio.setOverlayOpacity}
            autoFitFont={studio.autoFitFont}
            setAutoFitFont={studio.setAutoFitFont}
            manualFontSize={studio.manualFontSize}
            setManualFontSize={studio.setManualFontSize}
            highlightAllah={studio.highlightAllah}
            setHighlightAllah={studio.setHighlightAllah}
            showGlassPanel={studio.showGlassPanel}
            setShowGlassPanel={studio.setShowGlassPanel}
            showOrnament={studio.showOrnament}
            setShowOrnament={studio.setShowOrnament}
            includeTafsir={studio.includeTafsir}
            setIncludeTafsir={studio.setIncludeTafsir}
            customReflection={studio.customReflection}
            setCustomReflection={studio.setCustomReflection}
            initialReflectionDir={initialReflectionDir}
            initialReflectionLabel={initialReflectionLabel}
            showQr={studio.showQr}
            setShowQr={studio.setShowQr}
            showReciterCredit={studio.showReciterCredit}
            setShowReciterCredit={studio.setShowReciterCredit}
            activeReciter={studio.activeReciter}
            setReciterId={studio.setReciterId}
            isExportingVideo={studio.isExportingVideo}
            isLoadingPreview={studio.isLoadingPreview}
            isPreviewPlaying={studio.isPreviewPlaying}
            previewError={studio.previewError}
            onToggleAudioPreview={studio.handleToggleAudioPreview}
          />

          <SocialShareExportActions
            lang={studio.lang}
            isEnglish={studio.isEnglish}
            isExportingVideo={studio.isExportingVideo}
            videoProgress={studio.videoProgress}
            videoError={studio.videoError}
            isDownloadingPng={studio.isDownloadingPng}
            isCopied={studio.isCopied}
            onExportVideo={studio.handleExportVideo}
            onCancelVideoExport={studio.cancelVideoExport}
            onDownloadPng={studio.handleDownloadPng}
            onCopyPng={studio.handleCopyPng}
            onSharePng={studio.handleSharePng}
          />
        </div>

        {/* Live Studio Canvas Preview */}
        <div className="flex-1 bg-[#EFE6D1] dark:bg-[#06090f] p-4 sm:p-6 flex flex-col items-center justify-center overflow-auto relative">
          <div className="mb-2.5 flex items-center gap-2 text-[11px] text-[#5E584E] dark:text-slate-400">
            <span className="px-2 py-0.5 rounded-md bg-[#FBF7EE] dark:bg-slate-900 border border-[#D4C7AE] dark:border-slate-800 text-[#1B1A17] dark:text-slate-300 font-medium tabular-nums">
              {studio.aspectRatio === 'post' ? '1080 × 1080' : studio.aspectRatio === 'story' ? '1080 × 1920' : '1920 × 1080'}
            </span>
            <span>{studio.isEnglish ? 'Live Studio HD Preview' : 'معاينة حية بدقة الاستوديو'}</span>
          </div>

          <div className="relative max-w-full max-h-full flex items-center justify-center rounded-xl overflow-hidden shadow-2xl border border-[#D4C7AE] dark:border-slate-800/80">
            <canvas
              ref={studio.canvasRef}
              className="max-h-[38vh] md:max-h-[78vh] w-auto max-w-full object-contain rounded-xl"
            />
          </div>
        </div>
      </div>
    </div>
  );
};
