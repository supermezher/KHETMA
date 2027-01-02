import React from 'react';
import { Download, Share2, Copy, Check, Video, Loader2, AlertCircle } from 'lucide-react';
import { formatLocalizedDigits } from '../../utils/i18n';

interface SocialShareExportActionsProps {
  lang: 'ar' | 'en';
  isEnglish: boolean;
  isExportingVideo: boolean;
  videoProgress: number;
  videoError: string | null;
  isDownloadingPng: boolean;
  isCopied: boolean;
  onExportVideo: () => void;
  onCancelVideoExport: () => void;
  onDownloadPng: () => void;
  onCopyPng: () => void;
  onSharePng: () => void;
}

export const SocialShareExportActions: React.FC<SocialShareExportActionsProps> = ({
  lang,
  isEnglish,
  isExportingVideo,
  videoProgress,
  videoError,
  isDownloadingPng,
  isCopied,
  onExportVideo,
  onCancelVideoExport,
  onDownloadPng,
  onCopyPng,
  onSharePng,
}) => {
  return (
    <div className="mt-auto pt-3 border-t border-[#E3D9C3] dark:border-slate-800 flex flex-col gap-2">
      {/* Spoken Video Card Export Button */}
      {isExportingVideo ? (
        <div className="p-2.5 rounded-xl bg-[#EFE6D1] dark:bg-[#D9B45A]/15 border border-[#8A6418]/40 dark:border-[#D9B45A]/40 space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="text-[#6F4E0E] dark:text-[#D9B45A] font-semibold flex items-center gap-1.5">
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              <span>
                {isEnglish
                  ? `Rendering video (${videoProgress}%)`
                  : `جارٍ دمج الصوت والصورة (${formatLocalizedDigits(videoProgress, lang)}%)`}
              </span>
            </span>
            <button
              type="button"
              onClick={onCancelVideoExport}
              className="min-h-[40px] px-2.5 rounded-lg text-rose-700 dark:text-rose-400 hover:underline font-bold text-[11px] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
            >
              {isEnglish ? 'Cancel' : 'إلغاء'}
            </button>
          </div>
          <div className="w-full h-1.5 rounded-full bg-[#D4C7AE] dark:bg-slate-900 overflow-hidden">
            <div
              className="h-full bg-[#8A6418] dark:bg-[#D9B45A] transition-all duration-150"
              style={{ width: `${videoProgress}%` }}
            />
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={onExportVideo}
          className="w-full min-h-[42px] py-2.5 px-4 bg-[#D9B45A] hover:bg-[#e4c370] text-[#10161f] rounded-xl font-bold flex items-center justify-center gap-2 shadow-md transition-all text-xs cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1F3A6E]"
        >
          <Video className="w-4 h-4 shrink-0" />
          <span>
            {isEnglish ? 'Export Spoken Video Card' : 'تصدير بطاقة فيديو ناطقة بصوت القارئ'}
          </span>
        </button>
      )}

      {videoError && (
        <p className="text-[11px] text-rose-700 dark:text-rose-400 leading-relaxed flex items-start gap-1.5 bg-rose-50 dark:bg-rose-950/20 border border-rose-300 dark:border-rose-500/20 rounded-xl p-2">
          <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
          <span>{videoError}</span>
        </p>
      )}

      {/* PNG Download */}
      <button
        type="button"
        onClick={onDownloadPng}
        disabled={isDownloadingPng || isExportingVideo}
        className="w-full min-h-[42px] py-2.5 px-4 bg-[#1F3A6E] hover:bg-[#2E5499] disabled:opacity-50 text-[#FBF7EE] rounded-xl font-bold flex items-center justify-center gap-2 shadow-md transition-all text-xs cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
      >
        <Download className="w-4 h-4 shrink-0" />
        <span>{isEnglish ? 'Save High-Res Image (PNG)' : 'حفظ صورة عالية الدقة (PNG)'}</span>
      </button>

      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={onCopyPng}
          disabled={isExportingVideo}
          className="min-h-[40px] py-2 px-3 bg-[#F6EFDD] hover:bg-[#EFE6D1] dark:bg-slate-900 dark:hover:bg-slate-800 text-[#1B1A17] dark:text-slate-200 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 border border-[#D4C7AE] dark:border-slate-800 transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
        >
          {isCopied ? <Check className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
          <span>
            {isCopied
              ? isEnglish
                ? 'Copied'
                : 'تم النسخ'
              : isEnglish
              ? 'Copy Image'
              : 'نسخ للحافظة'}
          </span>
        </button>

        <button
          type="button"
          onClick={onSharePng}
          disabled={isExportingVideo}
          className="min-h-[40px] py-2 px-3 bg-[#F6EFDD] hover:bg-[#EFE6D1] dark:bg-slate-900 dark:hover:bg-slate-800 text-[#1B1A17] dark:text-slate-200 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 border border-[#D4C7AE] dark:border-slate-800 transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
        >
          <Share2 className="w-3.5 h-3.5" />
          <span>{isEnglish ? 'Quick Share' : 'مشاركة فورية'}</span>
        </button>
      </div>
    </div>
  );
};
