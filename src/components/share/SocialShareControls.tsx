import React from 'react';
import {
  X,
  Sparkles,
  Volume2,
  Pause,
  Image as ImageIcon,
  Upload,
  QrCode,
  Palette,
  Type,
  Loader2,
  AlertCircle,
  Trash2,
} from 'lucide-react';
import { Reciter, RECITERS_LIST, getReciterDisplayName } from '../../data/reciters';
import { formatLocalizedDigits } from '../../utils/i18n';
import { CardAspectRatio } from '../../utils/ayahCardHelpers';
import { CardBackdropTheme, THEME_PRESETS } from '../../utils/socialShareCanvas';

interface SocialShareControlsProps {
  onClose: () => void;
  lang: 'ar' | 'en';
  isEnglish: boolean;
  fileInputRef: React.RefObject<HTMLInputElement | null>;
  aspectRatio: CardAspectRatio;
  setAspectRatio: (ratio: CardAspectRatio) => void;
  theme: CardBackdropTheme;
  setTheme: (theme: CardBackdropTheme) => void;
  customImageDataUrl: string | null;
  onUploadCustomImage: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onClearCustomImage: () => void;
  overlayOpacity: number;
  setOverlayOpacity: (val: number) => void;
  autoFitFont: boolean;
  setAutoFitFont: React.Dispatch<React.SetStateAction<boolean>>;
  manualFontSize: number;
  setManualFontSize: (val: number) => void;
  highlightAllah: boolean;
  setHighlightAllah: React.Dispatch<React.SetStateAction<boolean>>;
  showGlassPanel: boolean;
  setShowGlassPanel: React.Dispatch<React.SetStateAction<boolean>>;
  showOrnament: boolean;
  setShowOrnament: React.Dispatch<React.SetStateAction<boolean>>;
  includeTafsir: boolean;
  setIncludeTafsir: (val: boolean) => void;
  customReflection: string;
  setCustomReflection: (val: string) => void;
  initialReflectionDir: 'rtl' | 'ltr';
  initialReflectionLabel?: string;
  showQr: boolean;
  setShowQr: React.Dispatch<React.SetStateAction<boolean>>;
  showReciterCredit: boolean;
  setShowReciterCredit: React.Dispatch<React.SetStateAction<boolean>>;
  activeReciter: Reciter;
  setReciterId: (id: string) => void;
  isExportingVideo: boolean;
  isLoadingPreview: boolean;
  isPreviewPlaying: boolean;
  previewError: string | null;
  onToggleAudioPreview: () => void;
}

export const SocialShareControls: React.FC<SocialShareControlsProps> = ({
  onClose,
  lang,
  isEnglish,
  fileInputRef,
  aspectRatio,
  setAspectRatio,
  theme,
  setTheme,
  customImageDataUrl,
  onUploadCustomImage,
  onClearCustomImage,
  overlayOpacity,
  setOverlayOpacity,
  autoFitFont,
  setAutoFitFont,
  manualFontSize,
  setManualFontSize,
  highlightAllah,
  setHighlightAllah,
  showGlassPanel,
  setShowGlassPanel,
  showOrnament,
  setShowOrnament,
  includeTafsir,
  setIncludeTafsir,
  customReflection,
  setCustomReflection,
  initialReflectionDir,
  initialReflectionLabel,
  showQr,
  setShowQr,
  showReciterCredit,
  setShowReciterCredit,
  activeReciter,
  setReciterId,
  isExportingVideo,
  isLoadingPreview,
  isPreviewPlaying,
  previewError,
  onToggleAudioPreview,
}) => {
  return (
    <>
      {/* Header */}
      <div className="flex items-center justify-between pb-2 border-b border-[#E3D9C3] dark:border-slate-800/80">
        <div id="social-share-title" className="flex items-center gap-2 text-[#1F3A6E] dark:text-[#D9B45A] font-bold text-sm">
          <Sparkles className="w-4 h-4 shrink-0 text-[#8A6418] dark:text-[#D9B45A]" />
          <span>{isEnglish ? 'Ayah Card Studio' : 'استوديو بطاقات الآيات'}</span>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label={isEnglish ? 'Close card studio' : 'إغلاق استوديو البطاقات'}
          className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-[#5E584E] dark:text-slate-400 hover:text-[#1B1A17] dark:hover:text-white hover:bg-[#EFE6D1] dark:hover:bg-slate-800 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* 1. Aspect Ratio */}
      <div className="space-y-1.5">
        <label className="text-[11px] font-semibold text-[#5E584E] dark:text-slate-400 flex items-center gap-1.5">
          <ImageIcon className="w-3.5 h-3.5 text-[#1F3A6E] dark:text-[#648CD4]" />
          <span>{isEnglish ? 'Format & Aspect Ratio' : 'أبعاد المنصة'}</span>
        </label>
        <div className="grid grid-cols-3 gap-1.5">
          {[
            { id: 'post', label: isEnglish ? 'Post 1:1' : 'منشور 1:1' },
            { id: 'story', label: isEnglish ? 'Story 9:16' : 'ستوري 9:16' },
            { id: 'landscape', label: isEnglish ? 'Wide 16:9' : 'عريض 16:9' },
          ].map((ratio) => (
            <button
              key={ratio.id}
              type="button"
              aria-pressed={aspectRatio === ratio.id}
              onClick={() => setAspectRatio(ratio.id as CardAspectRatio)}
              className={`min-h-[40px] py-2 px-2 text-[11px] rounded-xl font-semibold border transition-all whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A] ${
                aspectRatio === ratio.id
                  ? 'bg-[#1F3A6E] border-[#8A6418] dark:border-[#D9B45A] text-[#FBF7EE] dark:text-[#F6EFDD]'
                  : 'border-[#D4C7AE] dark:border-slate-800 bg-[#F6EFDD] dark:bg-slate-900 text-[#5E584E] dark:text-slate-400 hover:border-[#8A6418]/50 dark:hover:border-slate-700 hover:text-[#1B1A17] dark:hover:text-slate-200'
              }`}
            >
              {ratio.label}
            </button>
          ))}
        </div>
      </div>

      {/* 2. Nature & Studio Backdrops */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <label className="text-[11px] font-semibold text-[#5E584E] dark:text-slate-400 flex items-center gap-1.5">
            <Palette className="w-3.5 h-3.5 text-[#8A6418] dark:text-[#D9B45A]" />
            <span>{isEnglish ? 'Nature & Studio Themes' : 'الخلفيات الطبيعية والطابع'}</span>
          </label>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="min-h-[40px] px-2.5 rounded-lg text-[11px] text-[#1F3A6E] dark:text-[#D9B45A] hover:underline font-semibold flex items-center gap-1 cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
          >
            <Upload className="w-3 h-3" />
            <span>{isEnglish ? 'Custom Photo' : 'صورة مخصصة'}</span>
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            onChange={onUploadCustomImage}
            className="hidden"
          />
        </div>

        <div className="grid grid-cols-4 gap-1.5">
          {THEME_PRESETS.map((preset) => {
            const isSelected = theme === preset.id;
            const presetLabel = isEnglish ? preset.labelEn : preset.label;
            return (
              <button
                key={preset.id}
                type="button"
                aria-pressed={isSelected}
                onClick={() => setTheme(preset.id)}
                className={`relative h-14 rounded-xl border overflow-hidden transition-all cursor-pointer group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A] ${
                  isSelected
                    ? 'ring-2 ring-[#8A6418] dark:ring-[#D9B45A] border-[#1F3A6E] dark:border-white/60'
                    : 'border-[#D4C7AE] dark:border-slate-800 hover:border-[#8A6418]/60 dark:hover:border-slate-600'
                }`}
              >
                {preset.previewImage ? (
                  <img
                    src={preset.previewImage}
                    alt={presetLabel}
                    className="absolute inset-0 w-full h-full object-cover"
                  />
                ) : (
                  <div className={`absolute inset-0 ${preset.previewBg}`} />
                )}
                <div
                  className={`absolute inset-x-0 bottom-0 py-0.5 px-1 text-[10px] font-semibold truncate text-center ${
                    preset.isLight ? 'bg-white/85 text-stone-900' : 'bg-black/65 text-white'
                  }`}
                >
                  {presetLabel}
                </div>
              </button>
            );
          })}
        </div>

        {customImageDataUrl && (
          <div className="flex items-center justify-between px-2.5 py-1.5 rounded-xl bg-[#1F3A6E]/10 dark:bg-[#1F3A6E]/35 border border-[#1F3A6E]/30 dark:border-[#648CD4]/35 text-[11px]">
            <button
              type="button"
              aria-pressed={theme === 'custom'}
              onClick={() => setTheme('custom')}
              className="min-h-[40px] px-1.5 rounded-lg text-[#1F3A6E] dark:text-[#D9B45A] font-semibold hover:underline cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
            >
              {theme === 'custom'
                ? isEnglish
                  ? '✓ Custom backdrop active'
                  : '✓ الخلفية المرفوعة مفعلة'
                : isEnglish
                ? 'Use uploaded photo'
                : 'تفعيل الصورة المرفوعة'}
            </button>
            <button
              type="button"
              onClick={onClearCustomImage}
              aria-label={isEnglish ? 'Remove custom photo' : 'إزالة الصورة المخصصة'}
              className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg text-rose-600 dark:text-rose-400 hover:text-rose-500 hover:bg-rose-500/10 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Contrast Scrim Slider */}
        <div className="pt-1">
          <div className="flex justify-between text-[11px] text-[#5E584E] dark:text-slate-400 mb-1">
            <span>{isEnglish ? 'Backdrop Dimming Scrim' : 'تعتيم الخلفية لوضوح الخط'}</span>
            <span className="tabular-nums text-[#1B1A17] dark:text-slate-300">
              {formatLocalizedDigits(overlayOpacity, lang)}%
            </span>
          </div>
          <input
            type="range"
            min={10}
            max={85}
            value={overlayOpacity}
            aria-label={isEnglish ? 'Backdrop Dimming Scrim' : 'تعتيم الخلفية لوضوح الخط'}
            onChange={(e) => setOverlayOpacity(Number(e.target.value))}
            className="w-full accent-[#1F3A6E] dark:accent-[#D9B45A] h-2 bg-[#E3D9C3] dark:bg-slate-800 rounded-lg cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
          />
        </div>
      </div>

      {/* 3. Calligraphy & Design Toggles */}
      <div className="space-y-2 pt-1 border-t border-[#E3D9C3] dark:border-slate-800/80">
        <label className="text-[11px] font-semibold text-[#5E584E] dark:text-slate-400 flex items-center gap-1.5">
          <Type className="w-3.5 h-3.5 text-[#1F3A6E] dark:text-[#648CD4]" />
          <span>{isEnglish ? 'Calligraphy & Layout' : 'التصميم والخط القرآني'}</span>
        </label>

        <div className="grid grid-cols-2 gap-1.5 text-[11px]">
          <button
            type="button"
            aria-pressed={autoFitFont}
            onClick={() => setAutoFitFont((v) => !v)}
            className={`min-h-[40px] py-2 px-2.5 rounded-xl border font-medium text-start flex items-center justify-between cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A] ${
              autoFitFont
                ? 'bg-[#1F3A6E] border-[#1F3A6E] dark:bg-[#1F3A6E]/55 dark:border-[#648CD4]/55 text-[#FBF7EE] dark:text-[#F6EFDD]'
                : 'bg-[#F6EFDD] dark:bg-slate-900 border-[#D4C7AE] dark:border-slate-800 text-[#5E584E] dark:text-slate-400'
            }`}
          >
            <span>{isEnglish ? 'Auto-fit text' : 'ملاءمة تلقائية'}</span>
            <span className={`w-2 h-2 rounded-full shrink-0 ${autoFitFont ? 'bg-[#D9B45A]' : 'bg-[#C4B59A] dark:bg-slate-700'}`} />
          </button>

          <button
            type="button"
            aria-pressed={highlightAllah}
            onClick={() => setHighlightAllah((v) => !v)}
            className={`min-h-[40px] py-2 px-2.5 rounded-xl border font-medium text-start flex items-center justify-between cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A] ${
              highlightAllah
                ? 'bg-[#8A6418]/15 border-[#8A6418]/60 dark:bg-[#D9B45A]/15 dark:border-[#D9B45A]/50 text-[#6F4E0E] dark:text-[#F6EFDD]'
                : 'bg-[#F6EFDD] dark:bg-slate-900 border-[#D4C7AE] dark:border-slate-800 text-[#5E584E] dark:text-slate-400'
            }`}
          >
            <span>{isEnglish ? 'Gold Allah highlight' : 'تذهيب لفظ الجلالة'}</span>
            <span className={`w-2 h-2 rounded-full shrink-0 ${highlightAllah ? 'bg-[#8A6418] dark:bg-[#D9B45A]' : 'bg-[#C4B59A] dark:bg-slate-700'}`} />
          </button>

          <button
            type="button"
            aria-pressed={showGlassPanel}
            onClick={() => setShowGlassPanel((v) => !v)}
            className={`min-h-[40px] py-2 px-2.5 rounded-xl border font-medium text-start flex items-center justify-between cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A] ${
              showGlassPanel
                ? 'bg-[#1F3A6E] border-[#1F3A6E] dark:bg-[#1F3A6E]/55 dark:border-[#648CD4]/55 text-[#FBF7EE] dark:text-[#F6EFDD]'
                : 'bg-[#F6EFDD] dark:bg-slate-900 border-[#D4C7AE] dark:border-slate-800 text-[#5E584E] dark:text-slate-400'
            }`}
          >
            <span>{isEnglish ? 'Frosted glass panel' : 'إطار زجاجي ناعم'}</span>
            <span className={`w-2 h-2 rounded-full shrink-0 ${showGlassPanel ? 'bg-[#D9B45A]' : 'bg-[#C4B59A] dark:bg-slate-700'}`} />
          </button>

          <button
            type="button"
            aria-pressed={showOrnament}
            onClick={() => setShowOrnament((v) => !v)}
            className={`min-h-[40px] py-2 px-2.5 rounded-xl border font-medium text-start flex items-center justify-between cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A] ${
              showOrnament
                ? 'bg-[#1F3A6E] border-[#1F3A6E] dark:bg-[#1F3A6E]/55 dark:border-[#648CD4]/55 text-[#FBF7EE] dark:text-[#F6EFDD]'
                : 'bg-[#F6EFDD] dark:bg-slate-900 border-[#D4C7AE] dark:border-slate-800 text-[#5E584E] dark:text-slate-400'
            }`}
          >
            <span>{isEnglish ? 'Andalusian frame' : 'زخرفة أندلسية'}</span>
            <span className={`w-2 h-2 rounded-full shrink-0 ${showOrnament ? 'bg-[#D9B45A]' : 'bg-[#C4B59A] dark:bg-slate-700'}`} />
          </button>
        </div>

        {!autoFitFont && (
          <div className="pt-1">
            <div className="flex justify-between text-[11px] text-[#5E584E] dark:text-slate-400 mb-1">
              <span>{isEnglish ? 'Manual Font Size' : 'حجم الخط اليدوي'}</span>
              <span className="tabular-nums text-[#1B1A17] dark:text-slate-300">
                {formatLocalizedDigits(manualFontSize, lang)}px
              </span>
            </div>
            <input
              type="range"
              min={24}
              max={64}
              value={manualFontSize}
              aria-label={isEnglish ? 'Manual Font Size' : 'حجم الخط اليدوي'}
              onChange={(e) => setManualFontSize(Number(e.target.value))}
              className="w-full accent-[#1F3A6E] dark:accent-[#D9B45A] h-2 bg-[#E3D9C3] dark:bg-slate-800 rounded-lg cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
            />
          </div>
        )}
      </div>

      {/* 4. Tadabbur Reflection / Translation & QR Deep Link */}
      <div className="space-y-2 pt-1 border-t border-[#E3D9C3] dark:border-slate-800/80">
        <div className="flex items-center justify-between">
          <label htmlFor="share-include-tafsir" className="text-[11px] font-semibold text-[#1B1A17] dark:text-slate-300 cursor-pointer">
            {initialReflectionLabel || (isEnglish ? 'Reflection / Tafsir Note' : 'ومضة تدبرية / تفسير')}
          </label>
          <input
            id="share-include-tafsir"
            type="checkbox"
            checked={includeTafsir}
            onChange={(e) => setIncludeTafsir(e.target.checked)}
            className="accent-[#1F3A6E] dark:accent-[#D9B45A] w-5 h-5 rounded cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
          />
        </div>

        {includeTafsir && (
          <textarea
            rows={2}
            dir={initialReflectionDir}
            value={customReflection}
            onChange={(e) => setCustomReflection(e.target.value)}
            aria-label={initialReflectionLabel || (isEnglish ? 'Reflection / Tafsir Note' : 'ومضة تدبرية / تفسير')}
            placeholder={
              isEnglish
                ? 'Write a brief reflection or keep the Tafsir note...'
                : 'اكتب ومضة تدبرية قصيرة أو اترك التفسير الميسر...'
            }
            className={`w-full rounded-xl bg-[#F6EFDD] dark:bg-slate-900 border border-[#D4C7AE] dark:border-slate-800 focus:border-[#8A6418] dark:focus:border-[#D9B45A] outline-none p-2 text-xs text-[#1B1A17] dark:text-slate-200 leading-relaxed resize-none focus-visible:ring-2 focus-visible:ring-[#D9B45A] ${
              initialReflectionDir === 'ltr' ? 'text-left' : 'text-right'
            }`}
          />
        )}

        <div className="grid grid-cols-2 gap-1.5 text-[11px]">
          <button
            type="button"
            aria-pressed={showQr}
            onClick={() => setShowQr((v) => !v)}
            className={`min-h-[40px] py-2 px-2.5 rounded-xl border font-medium text-start flex items-center justify-between cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A] ${
              showQr
                ? 'bg-[#1F3A6E] border-[#1F3A6E] dark:bg-[#1F3A6E]/55 dark:border-[#648CD4]/55 text-[#FBF7EE] dark:text-[#F6EFDD]'
                : 'bg-[#F6EFDD] dark:bg-slate-900 border-[#D4C7AE] dark:border-slate-800 text-[#5E584E] dark:text-slate-400'
            }`}
          >
            <span className="flex items-center gap-1.5">
              <QrCode className="w-3.5 h-3.5" />
              <span>{isEnglish ? 'QR Code' : 'رمز QR'}</span>
            </span>
            <span className={`w-2 h-2 rounded-full shrink-0 ${showQr ? 'bg-[#D9B45A]' : 'bg-[#C4B59A] dark:bg-slate-700'}`} />
          </button>

          <button
            type="button"
            aria-pressed={showReciterCredit}
            onClick={() => setShowReciterCredit((v) => !v)}
            className={`min-h-[40px] py-2 px-2.5 rounded-xl border font-medium text-start flex items-center justify-between cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A] ${
              showReciterCredit
                ? 'bg-[#1F3A6E] border-[#1F3A6E] dark:bg-[#1F3A6E]/55 dark:border-[#648CD4]/55 text-[#FBF7EE] dark:text-[#F6EFDD]'
                : 'bg-[#F6EFDD] dark:bg-slate-900 border-[#D4C7AE] dark:border-slate-800 text-[#5E584E] dark:text-slate-400'
            }`}
          >
            <span>{isEnglish ? 'Reciter Credit' : 'توقيع القارئ'}</span>
            <span className={`w-2 h-2 rounded-full shrink-0 ${showReciterCredit ? 'bg-[#D9B45A]' : 'bg-[#C4B59A] dark:bg-slate-700'}`} />
          </button>
        </div>
      </div>

      {/* 5. Reciter Audio Preview & Spoken Video Card */}
      <div className="space-y-2 pt-2 border-t border-[#E3D9C3] dark:border-slate-800/80">
        <label className="text-[11px] font-semibold text-[#5E584E] dark:text-slate-400 flex items-center gap-1.5">
          <Volume2 className="w-3.5 h-3.5 text-[#1F3A6E] dark:text-[#D9B45A]" />
          <span>{isEnglish ? 'Recitation Audio & Spoken Video' : 'صوت التلاوة والبطاقة الناطقة'}</span>
        </label>

        <div className="flex items-center gap-2">
          <select
            value={activeReciter.id}
            onChange={(e) => setReciterId(e.target.value)}
            disabled={isExportingVideo}
            aria-label={isEnglish ? 'Select reciter' : 'اختيار القارئ'}
            className="min-h-[40px] flex-1 py-2 px-2.5 rounded-xl bg-[#F6EFDD] dark:bg-slate-900 border border-[#D4C7AE] dark:border-slate-800 text-xs text-[#1B1A17] dark:text-slate-200 outline-none focus:border-[#8A6418] dark:focus:border-[#D9B45A] focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
          >
            {RECITERS_LIST.map((r) => (
              <option key={r.id} value={r.id}>
                {getReciterDisplayName(r, lang)}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={onToggleAudioPreview}
            disabled={isExportingVideo || isLoadingPreview}
            className={`min-h-[40px] py-2 px-3 rounded-xl text-xs font-semibold flex items-center gap-1.5 border transition-colors whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A] ${
              isPreviewPlaying
                ? 'bg-[#8A6418]/15 border-[#8A6418] text-[#6F4E0E] dark:bg-[#D9B45A]/20 dark:border-[#D9B45A]/50 dark:text-[#D9B45A]'
                : 'bg-[#F6EFDD] hover:bg-[#EFE6D1] dark:bg-slate-900 dark:hover:bg-slate-800 border-[#D4C7AE] dark:border-slate-700 text-[#1B1A17] dark:text-slate-200'
            }`}
          >
            {isLoadingPreview ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : isPreviewPlaying ? (
              <Pause className="w-3.5 h-3.5" />
            ) : (
              <Volume2 className="w-3.5 h-3.5 text-[#1F3A6E] dark:text-[#D9B45A]" />
            )}
            <span>{isPreviewPlaying ? (isEnglish ? 'Pause' : 'إيقاف') : isEnglish ? 'Listen' : 'استماع'}</span>
          </button>
        </div>

        {previewError && (
          <p className="text-[11px] text-rose-700 dark:text-rose-400 flex items-center gap-1">
            <AlertCircle className="w-3.5 h-3.5 shrink-0" />
            <span>{previewError}</span>
          </p>
        )}
      </div>
    </>
  );
};
