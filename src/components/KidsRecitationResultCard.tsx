import React, { useEffect, useState } from 'react';
import { ChevronDown, ChevronUp, Headphones, RotateCcw, Star, Volume2, VolumeX } from 'lucide-react';
import { AudioLevelMeter } from './AudioLevelMeter';
import { toArabicIndic } from './khatma/KhatmaRing';
import {
  buildKidRecitationFeedback,
  KidRecitationTier,
} from '../utils/kidsRecitationFeedback';
import {
  KIDS_RESULT_VOICE_PREF_EVENT,
  cancelKidShortFeedbackAudio,
  isKidsResultVoiceMuted,
  setKidsResultVoiceMuted,
} from '../utils/kidsFeedbackAudioStore';

export interface KidsRecitationResultCardProps {
  isEnglish: boolean;
  isChecking: boolean;
  isAnalyzing: boolean;
  isSpeechDetected: boolean;
  mediaStream: MediaStream | null;
  accuracyPercent: number | null;
  transcript: string;
  onListenAyah: () => void;
  onRetryCheck: () => void;
}

const FriendlyFaceIcon: React.FC<{ tier: KidRecitationTier; className?: string }> = ({
  tier,
  className = 'w-11 h-11',
}) => {
  if (tier === 'mastered') {
    return (
      <svg
        viewBox="0 0 48 48"
        fill="none"
        aria-hidden="true"
        className={className}
      >
        <circle cx="24" cy="24" r="20" className="fill-emerald-500/15 stroke-emerald-600 dark:stroke-emerald-400" strokeWidth="2.5" />
        <path d="M15.5 20.5c1-2 3.5-2 4.5 0" className="stroke-emerald-700 dark:stroke-emerald-300" strokeWidth="2.5" strokeLinecap="round" />
        <path d="M28 20.5c1-2 3.5-2 4.5 0" className="stroke-emerald-700 dark:stroke-emerald-300" strokeWidth="2.5" strokeLinecap="round" />
        <path d="M15 27.5c2.2 5.5 15.8 5.5 18 0" className="stroke-emerald-700 dark:stroke-emerald-300" strokeWidth="2.5" strokeLinecap="round" />
      </svg>
    );
  }

  if (tier === 'close') {
    return (
      <svg
        viewBox="0 0 48 48"
        fill="none"
        aria-hidden="true"
        className={className}
      >
        <circle cx="24" cy="24" r="20" className="fill-[#D9B45A]/20 stroke-[#8A6418] dark:stroke-[#D9B45A]" strokeWidth="2.5" />
        <circle cx="17.5" cy="20" r="2.2" className="fill-[#8A6418] dark:fill-[#D9B45A]" />
        <circle cx="30.5" cy="20" r="2.2" className="fill-[#8A6418] dark:fill-[#D9B45A]" />
        <path d="M17 28.5c2.4 3.6 11.6 3.6 14 0" className="stroke-[#8A6418] dark:stroke-[#D9B45A]" strokeWidth="2.5" strokeLinecap="round" />
      </svg>
    );
  }

  return (
    <svg
      viewBox="0 0 48 48"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <circle cx="24" cy="24" r="20" className="fill-[#1F3A6E]/10 dark:fill-[#648CD4]/15 stroke-[#1F3A6E] dark:stroke-[#8EB0EC]" strokeWidth="2.5" />
      <circle cx="17.5" cy="20" r="2.1" className="fill-[#1F3A6E] dark:fill-[#8EB0EC]" />
      <circle cx="30.5" cy="20" r="2.1" className="fill-[#1F3A6E] dark:fill-[#8EB0EC]" />
      <path d="M18.5 29c2 1.8 9 1.8 11 0" className="stroke-[#1F3A6E] dark:stroke-[#8EB0EC]" strokeWidth="2.5" strokeLinecap="round" />
    </svg>
  );
};

export const KidsRecitationResultCard: React.FC<KidsRecitationResultCardProps> = ({
  isEnglish,
  isChecking,
  isAnalyzing,
  isSpeechDetected,
  mediaStream,
  accuracyPercent,
  transcript,
  onListenAyah,
  onRetryCheck,
}) => {
  const [showParentDetails, setShowParentDetails] = useState(false);
  const [isVoiceMuted, setIsVoiceMuted] = useState<boolean>(() => isKidsResultVoiceMuted());

  useEffect(() => {
    const syncMute = () => setIsVoiceMuted(isKidsResultVoiceMuted());
    window.addEventListener(KIDS_RESULT_VOICE_PREF_EVENT, syncMute);
    return () => window.removeEventListener(KIDS_RESULT_VOICE_PREF_EVENT, syncMute);
  }, []);

  const handleToggleVoiceMute = () => {
    const next = !isVoiceMuted;
    setIsVoiceMuted(next);
    setKidsResultVoiceMuted(next);
    if (next) cancelKidShortFeedbackAudio();
  };

  if (!isChecking && accuracyPercent === null) return null;

  if (isChecking) {
    return (
      <div
        role="region"
        aria-live="polite"
        aria-label={isEnglish ? 'Listening to child recitation' : 'جارٍ الاستماع لتسميع الطفل'}
        className="rounded-2xl bg-white dark:bg-slate-950/85 border border-[#D9B45A]/45 dark:border-[#D9B45A]/35 px-4 py-4 space-y-3"
      >
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-sm font-bold text-[#1B1A17] dark:text-[#F6EFDD]">
            <div className="flex items-center gap-1" aria-hidden="true">
              {[0, 1, 2].map((idx) => (
                <Star
                  key={idx}
                  className="w-6 h-6 text-[#D9B45A]/45 dark:text-[#D9B45A]/35"
                />
              ))}
            </div>
            <span>
              {isAnalyzing
                ? isEnglish
                  ? 'Checking your recitation…'
                  : 'جارٍ تقييم تلاوتك يا بطل…'
                : isEnglish
                ? "I'm listening, champion… Recite now!"
                : 'أنا أسمعك الآن يا بطل… اقرأ الآية!'}
            </span>
          </div>
          <AudioLevelMeter
            isActive={isChecking}
            mediaStream={mediaStream}
            isSpeechDetected={isSpeechDetected}
            activitySeed={transcript.length}
            tone="gold"
          />
        </div>
      </div>
    );
  }

  const feedback = buildKidRecitationFeedback(accuracyPercent ?? 0, isEnglish);

  const surfaceStyles: Record<KidRecitationTier, string> = {
    mastered:
      'bg-emerald-50/90 dark:bg-emerald-950/35 border-emerald-400/70 dark:border-emerald-500/45',
    close:
      'bg-[#FBF7EE] dark:bg-amber-950/25 border-[#D9B45A]/65 dark:border-[#D9B45A]/45',
    retry:
      'bg-[#F3F6FB] dark:bg-slate-900/80 border-[#1F3A6E]/30 dark:border-[#648CD4]/35',
  };

  const barFillStyles: Record<KidRecitationTier, string> = {
    mastered: 'bg-emerald-600 dark:bg-emerald-400',
    close: 'bg-[#C4962C] dark:bg-[#D9B45A]',
    retry: 'bg-[#1F3A6E] dark:bg-[#648CD4]',
  };

  const headlineStyles: Record<KidRecitationTier, string> = {
    mastered: 'text-emerald-900 dark:text-emerald-200',
    close: 'text-[#6A4C10] dark:text-[#F0D388]',
    retry: 'text-[#1F3A6E] dark:text-[#B9D0F5]',
  };

  return (
    <div
      role="region"
      aria-live="polite"
      aria-label={isEnglish ? 'Recitation feedback' : 'نتيجة تسميع الطفل'}
      className={`rounded-2xl border px-4 py-4 sm:px-5 sm:py-5 space-y-4 transition-colors ${surfaceStyles[feedback.tier]}`}
    >
      {/* Visual Star & Expression Row (Child-First, Zero Reading Needed) */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="flex items-center gap-3.5 text-center sm:text-start">
          <FriendlyFaceIcon tier={feedback.tier} className="w-12 h-12 shrink-0" />
          <div className="space-y-0.5">
            <h4 className={`text-base sm:text-lg font-bold font-kufi ${headlineStyles[feedback.tier]}`}>
              {feedback.headline}
            </h4>
            <p className="text-xs sm:text-sm text-[#4B4539] dark:text-slate-300">
              {feedback.hint}
            </p>
          </div>
        </div>

        {/* 3 Large Visual Stars */}
        <div className="flex items-center gap-2 shrink-0" aria-label={isEnglish ? `${feedback.stars} out of 3 stars` : `${toArabicIndic(feedback.stars)} من ٣ نجوم`}>
          {[1, 2, 3].map((starIndex) => {
            const isEarned = starIndex <= feedback.stars;
            return (
              <Star
                key={starIndex}
                className={`w-9 h-9 sm:w-10 sm:h-10 transition-transform duration-200 motion-reduce:transition-none ${
                  isEarned
                    ? 'fill-[#D9B45A] text-[#8A6418] dark:fill-[#D9B45A] dark:text-[#F6EFDD] scale-105'
                    : 'fill-transparent text-[#5C5549]/35 dark:text-slate-600'
                }`}
                strokeWidth={isEarned ? 1.8 : 1.5}
              />
            );
          })}
          <button
            type="button"
            onClick={handleToggleVoiceMute}
            aria-pressed={!isVoiceMuted}
            aria-label={
              isVoiceMuted
                ? isEnglish
                  ? 'Unmute short voice feedback'
                  : 'تشغيل الصوت المختصر للنتيجة'
                : isEnglish
                ? 'Mute short voice feedback'
                : 'كتم الصوت المختصر للنتيجة'
            }
            title={
              isVoiceMuted
                ? isEnglish
                  ? 'Unmute short voice feedback'
                  : 'تشغيل الصوت المختصر للنتيجة'
                : isEnglish
                ? 'Mute short voice feedback'
                : 'كتم الصوت المختصر للنتيجة'
            }
            className="ms-1 min-w-[40px] min-h-[40px] rounded-xl bg-white/85 dark:bg-slate-950/75 border border-[#D9B45A]/35 text-[#8A6418] dark:text-[#D9B45A] flex items-center justify-center hover:bg-[#F3E9D2] dark:hover:bg-slate-900 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
          >
            {isVoiceMuted ? (
              <VolumeX className="w-4 h-4 text-[#5C5549] dark:text-slate-400" />
            ) : (
              <Volume2 className="w-4 h-4" />
            )}
          </button>
        </div>
      </div>

      {/* Smooth Compositor-Only Progress Meter */}
      <div className="space-y-1">
        <div
          className="h-3 w-full rounded-full bg-black/8 dark:bg-white/10 overflow-hidden"
          role="progressbar"
          aria-valuenow={feedback.clampedAccuracy}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label={isEnglish ? 'Recitation accuracy meter' : 'مؤشر دقة التسميع'}
        >
          <div
            className={`h-full w-full rounded-full origin-left rtl:origin-right transition-transform duration-300 motion-reduce:transition-none ${barFillStyles[feedback.tier]}`}
            style={{ transform: `scaleX(${feedback.clampedAccuracy / 100})` }}
          />
        </div>
      </div>

      {/* Large Child-Friendly Next-Step Actions */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={onListenAyah}
            className="min-h-[46px] px-4 py-2.5 rounded-xl bg-white dark:bg-slate-950 hover:bg-[#F3E9D2] dark:hover:bg-slate-900 border border-[#D9B45A]/40 text-[#1B1A17] dark:text-[#F6EFDD] font-bold text-sm flex items-center gap-2 whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
          >
            <Headphones className="w-4 h-4 text-[#8A6418] dark:text-[#D9B45A]" />
            <span>{isEnglish ? 'Listen' : 'اسمع الآية'}</span>
          </button>
          <button
            type="button"
            onClick={onRetryCheck}
            className="min-h-[46px] px-4 py-2.5 rounded-xl bg-[#1F3A6E] hover:bg-[#19305C] dark:bg-[#1F3A6E] dark:hover:bg-[#274888] border border-[#D9B45A]/40 text-[#F6EFDD] font-bold text-sm flex items-center gap-2 whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
          >
            <RotateCcw className="w-4 h-4 text-[#D9B45A]" />
            <span>{isEnglish ? 'Try Again' : 'جرّب مرة ثانية'}</span>
          </button>
        </div>

        {/* Quiet Collapsible Details for Parents (hides text & percentage by default) */}
        <button
          type="button"
          onClick={() => setShowParentDetails((prev) => !prev)}
          aria-expanded={showParentDetails}
          className="min-h-[40px] px-3 py-1.5 rounded-lg text-xs font-medium text-[#5C5549] dark:text-slate-400 hover:text-[#1B1A17] dark:hover:text-[#F6EFDD] flex items-center gap-1 whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
        >
          <span>{isEnglish ? 'Parent details' : 'تفاصيل لولي الأمر'}</span>
          {showParentDetails ? (
            <ChevronUp className="w-3.5 h-3.5" />
          ) : (
            <ChevronDown className="w-3.5 h-3.5" />
          )}
        </button>
      </div>

      {showParentDetails && (
        <div className="pt-3 border-t border-black/10 dark:border-white/10 space-y-1.5 text-xs text-[#4B4539] dark:text-slate-300 tabular-nums">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className="font-semibold text-[#1B1A17] dark:text-[#F6EFDD]">
              {isEnglish
                ? `Accuracy: ${feedback.clampedAccuracy}%`
                : `نسبة التطابق: ${toArabicIndic(feedback.clampedAccuracy)}٪`}
            </span>
            <span aria-hidden="true" className="text-[#8A6418]/60 dark:text-[#D9B45A]/60">·</span>
            <span>
              {isEnglish
                ? `${feedback.stars} of 3 stars`
                : `${toArabicIndic(feedback.stars)} من ٣ نجوم`}
            </span>
          </div>
          {transcript && (
            <p className="leading-relaxed">
              {isEnglish ? 'Heard:' : 'سمعت منك:'}{' '}
              <strong dir="rtl" lang="ar" className="text-[#1B1A17] dark:text-[#F6EFDD]">
                {transcript}
              </strong>
            </p>
          )}
        </div>
      )}
    </div>
  );
};
