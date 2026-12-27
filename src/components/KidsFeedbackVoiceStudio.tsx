import React, { useEffect, useRef, useState } from 'react';
import { Mic, Play, RotateCcw, Square, Star, Volume2, VolumeX } from 'lucide-react';
import type { KidRecitationTier } from '../utils/kidsRecitationFeedback';
import {
  FEEDBACK_VOICE_SLOTS,
  FeedbackVoiceLang,
  KIDS_RESULT_VOICE_PREF_EVENT,
  MAX_CUSTOM_CLIP_DURATION_MS,
  cancelKidShortFeedbackAudio,
  deleteCustomFeedbackClip,
  isKidsResultVoiceMuted,
  listCustomFeedbackTiers,
  playKidShortFeedbackAudio,
  saveCustomFeedbackClip,
  setKidsResultVoiceMuted,
} from '../utils/kidsFeedbackAudioStore';

export interface KidsFeedbackVoiceStudioProps {
  isEnglish: boolean;
}

export const KidsFeedbackVoiceStudio: React.FC<KidsFeedbackVoiceStudioProps> = ({
  isEnglish,
}) => {
  const lang: FeedbackVoiceLang = isEnglish ? 'en' : 'ar';
  const [isMuted, setIsMuted] = useState<boolean>(() => isKidsResultVoiceMuted());
  const [customStatus, setCustomStatus] = useState<Record<KidRecitationTier, boolean>>({
    mastered: false,
    close: false,
    retry: false,
  });
  const [recordingTier, setRecordingTier] = useState<KidRecitationTier | null>(null);
  const [playingTier, setPlayingTier] = useState<KidRecitationTier | null>(null);
  const [feedbackMessage, setFeedbackMessage] = useState<string | null>(null);

  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const autoStopTimerRef = useRef<number | null>(null);
  const chunksRef = useRef<Blob[]>([]);

  useEffect(() => {
    let active = true;
    void listCustomFeedbackTiers(lang).then((status) => {
      if (active) setCustomStatus(status);
    });
    return () => {
      active = false;
    };
  }, [lang]);

  useEffect(() => {
    const syncMute = () => setIsMuted(isKidsResultVoiceMuted());
    window.addEventListener(KIDS_RESULT_VOICE_PREF_EVENT, syncMute);
    return () => window.removeEventListener(KIDS_RESULT_VOICE_PREF_EVENT, syncMute);
  }, []);

  const cleanupRecorder = () => {
    if (autoStopTimerRef.current !== null) {
      window.clearTimeout(autoStopTimerRef.current);
      autoStopTimerRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    recorderRef.current = null;
  };

  useEffect(() => {
    return () => {
      if (recorderRef.current && recorderRef.current.state !== 'inactive') {
        try {
          recorderRef.current.stop();
        } catch {
          // Ignore stop errors on unmount
        }
      }
      cleanupRecorder();
      cancelKidShortFeedbackAudio();
    };
  }, []);

  const handleToggleMute = () => {
    const next = !isMuted;
    setIsMuted(next);
    setKidsResultVoiceMuted(next);
    if (next) cancelKidShortFeedbackAudio();
  };

  const handleStopRecording = () => {
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      recorderRef.current.stop();
    }
  };

  const handleStartRecording = async (tier: KidRecitationTier) => {
    if (recordingTier === tier) {
      handleStopRecording();
      return;
    }
    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices?.getUserMedia ||
      typeof MediaRecorder === 'undefined'
    ) {
      setFeedbackMessage(
        isEnglish
          ? 'Audio recording is not supported in this browser.'
          : 'التسجيل الصوتي غير مدعوم في هذا المتصفح.'
      );
      return;
    }

    cancelKidShortFeedbackAudio();
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      recorderRef.current.stop();
    }
    setFeedbackMessage(null);

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      chunksRef.current = [];

      let recorder: MediaRecorder;
      try {
        recorder = new MediaRecorder(stream, { audioBitsPerSecond: 32000 });
      } catch {
        recorder = new MediaRecorder(stream);
      }
      recorderRef.current = recorder;

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) chunksRef.current.push(ev.data);
      };

      recorder.onstop = () => {
        const chunks = chunksRef.current;
        const mimeType = recorder.mimeType || 'audio/webm';
        cleanupRecorder();
        setRecordingTier(null);

        if (!chunks.length) return;
        const blob = new Blob(chunks, { type: mimeType });
        void saveCustomFeedbackClip(tier, lang, blob).then((saved) => {
          if (saved) {
            setCustomStatus((prev) => ({ ...prev, [tier]: true }));
            setFeedbackMessage(
              isEnglish
                ? 'Saved your custom voice clip on this device.'
                : 'تم حفظ صوتك المخصص على هذا الجهاز بنجاح.'
            );
          } else {
            setFeedbackMessage(
              isEnglish
                ? 'Clip could not be saved. Try a shorter recording.'
                : 'تعذر حفظ التسجيل. حاول تسجيل كلمة أقصر.'
            );
          }
        });
      };

      setRecordingTier(tier);
      recorder.start();
      autoStopTimerRef.current = window.setTimeout(() => {
        if (recorder.state !== 'inactive') {
          recorder.stop();
        }
      }, MAX_CUSTOM_CLIP_DURATION_MS);
    } catch {
      cleanupRecorder();
      setRecordingTier(null);
      setFeedbackMessage(
        isEnglish
          ? 'Please allow microphone access to record your voice.'
          : 'يرجى السماح باستخدام الميكروفون لتسجيل صوتك.'
      );
    }
  };

  const handlePreview = async (tier: KidRecitationTier) => {
    setPlayingTier(tier);
    setFeedbackMessage(null);
    await playKidShortFeedbackAudio(tier, isEnglish, { enabled: true, ignoreMute: true });
    setPlayingTier(null);
  };

  const handleResetSlot = async (tier: KidRecitationTier) => {
    await deleteCustomFeedbackClip(tier, lang);
    setCustomStatus((prev) => ({ ...prev, [tier]: false }));
    setFeedbackMessage(
      isEnglish
        ? 'Restored the default short voice clip.'
        : 'تمت استعادة الصوت الافتراضي القصير.'
    );
  };

  return (
    <div className="rounded-2xl bg-[#FBF7EE] dark:bg-[#10161f] border border-[#D9B45A]/30 dark:border-slate-800 p-4 sm:p-5 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-0.5">
          <h3 className="text-sm sm:text-base font-bold text-[#1B1A17] dark:text-[#F6EFDD]">
            {isEnglish
              ? 'Short Recitation Result Voice'
              : 'أصوات نتيجة التسميع المختصرة'}
          </h3>
          <p className="text-xs text-[#5C5549] dark:text-slate-400">
            {isEnglish
              ? 'Instant 1-second praise clips stored offline. Optionally record your own voice.'
              : 'مقاطع قصيرة سريعة تعمل بدون إنترنت، ويمكنك تسجيلها بصوتك الحقيقي ليكون أقرب لطفلك.'}
          </p>
        </div>

        <button
          type="button"
          onClick={handleToggleMute}
          aria-pressed={!isMuted}
          className={`min-h-[42px] px-3.5 py-2 rounded-xl border text-xs font-bold flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A] ${
            !isMuted
              ? 'bg-[#1F3A6E] dark:bg-[#1F3A6E]/55 border-[#D9B45A]/45 text-[#F6EFDD]'
              : 'bg-white dark:bg-slate-950 border-[#D9B45A]/30 dark:border-slate-800 text-[#4B4539] dark:text-slate-300'
          }`}
        >
          {!isMuted ? <Volume2 className="w-4 h-4 text-[#D9B45A]" /> : <VolumeX className="w-4 h-4" />}
          <span>
            {!isMuted
              ? isEnglish
                ? 'Voice On'
                : 'مفعّل'
              : isEnglish
              ? 'Muted'
              : 'صامت'}
          </span>
        </button>
      </div>

      {feedbackMessage && (
        <p role="status" className="text-xs font-medium text-emerald-800 dark:text-emerald-300">
          {feedbackMessage}
        </p>
      )}

      <div className="divide-y divide-[#D9B45A]/20 dark:divide-slate-800">
        {FEEDBACK_VOICE_SLOTS.map((slot) => {
          const isCustom = customStatus[slot.tier];
          const isRec = recordingTier === slot.tier;
          const isPlay = playingTier === slot.tier;

          return (
            <div
              key={slot.tier}
              className="py-3 first:pt-1 last:pb-1 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div className="space-y-1 min-w-0">
                <div className="flex items-center gap-2">
                  <div className="flex items-center gap-0.5" aria-hidden="true">
                    {[1, 2, 3].map((s) => (
                      <Star
                        key={s}
                        className={`w-3.5 h-3.5 ${
                          s <= slot.stars
                            ? 'fill-[#D9B45A] text-[#8A6418]'
                            : 'text-[#5C5549]/30 dark:text-slate-700'
                        }`}
                      />
                    ))}
                  </div>
                  <span className="text-xs sm:text-sm font-bold text-[#1B1A17] dark:text-[#F6EFDD]">
                    {isEnglish ? slot.labelEn : slot.labelAr}
                  </span>
                </div>
                <div className="text-[11px] text-[#5C5549] dark:text-slate-400 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                  <span>{isEnglish ? slot.sampleEn : slot.sampleAr}</span>
                  <span aria-hidden="true" className="text-[#D9B45A]/70">·</span>
                  <span className={isCustom ? 'text-emerald-700 dark:text-emerald-300 font-semibold' : ''}>
                    {isCustom
                      ? isEnglish
                        ? 'Your custom voice'
                        : 'صوتك المخصص'
                      : isEnglish
                      ? 'Default short voice'
                      : 'الصوت الافتراضي'}
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => void handlePreview(slot.tier)}
                  disabled={recordingTier !== null}
                  className="min-h-[40px] px-3 py-1.5 rounded-xl bg-white dark:bg-slate-950 hover:bg-[#F3E9D2] dark:hover:bg-slate-900 border border-[#D9B45A]/30 dark:border-slate-800 text-xs font-bold text-[#1B1A17] dark:text-[#F6EFDD] flex items-center gap-1.5 whitespace-nowrap disabled:opacity-50 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
                >
                  <Play className={`w-3.5 h-3.5 text-[#8A6418] dark:text-[#D9B45A] ${isPlay ? 'opacity-60' : ''}`} />
                  <span>{isEnglish ? 'Play' : 'سماع'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => void handleStartRecording(slot.tier)}
                  className={`min-h-[40px] px-3 py-1.5 rounded-xl border text-xs font-bold flex items-center gap-1.5 whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A] ${
                    isRec
                      ? 'bg-rose-600 border-rose-500 text-white'
                      : 'bg-white dark:bg-slate-950 hover:bg-[#F3E9D2] dark:hover:bg-slate-900 border-[#D9B45A]/35 text-[#1B1A17] dark:text-[#F6EFDD]'
                  }`}
                >
                  {isRec ? <Square className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400" />}
                  <span>
                    {isRec
                      ? isEnglish
                        ? 'Stop'
                        : 'إيقاف'
                      : isEnglish
                      ? 'Record'
                      : 'سجّل بصوتك'}
                  </span>
                </button>

                {isCustom && (
                  <button
                    type="button"
                    onClick={() => void handleResetSlot(slot.tier)}
                    aria-label={isEnglish ? 'Restore default clip' : 'استعادة الصوت الافتراضي'}
                    title={isEnglish ? 'Restore default clip' : 'استعادة الصوت الافتراضي'}
                    className="min-w-[40px] min-h-[40px] rounded-xl bg-white dark:bg-slate-950 hover:bg-[#F3E9D2] dark:hover:bg-slate-900 border border-[#D9B45A]/25 dark:border-slate-800 text-[#5C5549] dark:text-slate-400 flex items-center justify-center cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
