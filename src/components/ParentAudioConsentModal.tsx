import React, { useEffect, useRef, useState } from 'react';
import { Mic, ShieldCheck, X } from 'lucide-react';
import { useLanguage } from '../utils/i18n';
import { useModalFocusTrap } from '../utils/phase3Helpers';

export interface ParentAudioConsentModalProps {
  isOpen: boolean;
  childName?: string;
  onApprove: () => void;
  onClose: () => void;
}

export const ParentAudioConsentModal: React.FC<ParentAudioConsentModalProps> = ({
  isOpen,
  childName,
  onApprove,
  onClose,
}) => {
  const { lang } = useLanguage();
  const isEnglish = lang === 'en';
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const [confirmed, setConfirmed] = useState(false);

  useModalFocusTrap(isOpen, dialogRef, onClose);

  useEffect(() => {
    if (isOpen) {
      setConfirmed(false);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-black/65 backdrop-blur-sm animate-in fade-in duration-150"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        dir={isEnglish ? 'ltr' : 'rtl'}
        aria-labelledby="parent-audio-consent-title"
        className="w-full max-w-md bg-[#FBF7EE] dark:bg-[#10161f] border border-[#D9B45A]/45 rounded-2xl shadow-2xl overflow-hidden text-[#1B1A17] dark:text-[#F6EFDD]"
      >
        <div className="px-5 py-4 border-b border-[#D9B45A]/25 dark:border-slate-800 flex items-center justify-between bg-[#F4ECDA]/60 dark:bg-slate-900/60">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-emerald-500/15 border border-emerald-500/35 flex items-center justify-center text-emerald-700 dark:text-emerald-300">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h2
                id="parent-audio-consent-title"
                className="font-bold text-sm sm:text-base font-kufi"
              >
                {isEnglish ? 'Parent Consent for Voice Recording' : 'موافقة ولي الأمر على التسجيل الصوتي'}
              </h2>
              <p className="text-[11px] text-[#5C5549] dark:text-slate-400">
                {childName
                  ? isEnglish
                    ? `Before recording ${childName}'s recitation`
                    : `قبل تسجيل تسميع (${childName})`
                  : isEnglish
                  ? 'Required before the first recording'
                  : 'مطلوبة قبل أول تسجيل صوتي'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={isEnglish ? 'Close' : 'إغلاق'}
            className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg text-[#5C5549] dark:text-slate-400 hover:bg-[#EFE6D1] dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 text-xs sm:text-[13px] leading-relaxed">
          <div className="p-3.5 rounded-xl bg-white dark:bg-slate-950/70 border border-[#D9B45A]/25 dark:border-slate-800 space-y-2 text-[#4A4338] dark:text-slate-300">
            <div className="flex items-start gap-2">
              <Mic className="w-4 h-4 shrink-0 mt-0.5 text-[#8A6418] dark:text-[#D9B45A]" />
              <p>
                {isEnglish
                  ? 'This recording is used solely so the circle supervisor can listen to the child’s recitation and provide guidance.'
                  : 'يُستخدم التسجيل الصوتي فقط ليتمكّن مشرف الحلقة من سماع تسميع الطفل وتقديم التوجيه والتشجيع.'}
              </p>
            </div>
            <ul className="space-y-1.5 ps-5 list-disc text-[12px]">
              <li>
                {isEnglish
                  ? 'Audio is accessible only via short-lived signed links for the child and circle supervisor.'
                  : 'الوصول للصوت مقصور على الطفل ومشرف الحلقة عبر روابط موقّعة ومؤقتة.'}
              </li>
              <li>
                {isEnglish
                  ? 'Automatic checks process audio without saving permanent training copies.'
                  : 'الفحص الآلي للتلاوة يعالج الصوت دون الاحتفاظ بنسخ دائمة للتدريب.'}
              </li>
              <li>
                {isEnglish
                  ? 'You can revoke consent or permanently delete recordings anytime from the Privacy Center.'
                  : 'يمكنك سحب الموافقة أو حذف التسجيلات نهائياً في أي وقت من مركز الخصوصية.'}
              </li>
            </ul>
          </div>

          <label className="flex items-start gap-2.5 p-3 rounded-xl border border-[#D9B45A]/30 dark:border-slate-700 bg-[#F4ECDA]/45 dark:bg-slate-900/50 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={confirmed}
              onChange={(e) => setConfirmed(e.target.checked)}
              className="mt-0.5 w-4 h-4 accent-emerald-600 cursor-pointer shrink-0"
            />
            <span className="text-xs font-medium text-[#1B1A17] dark:text-[#F6EFDD]">
              {isEnglish
                ? 'I am the parent or legal guardian, and I consent to recording and sending this child’s recitation to their Hifz circle.'
                : 'أُقرّ بأنني ولي أمر الطفل وأوافق على تسجيل صوته وإرسال تسميعه إلى مشرف الحلقة فقط.'}
            </span>
          </label>

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[40px] px-4 rounded-xl border border-[#D9B45A]/35 dark:border-slate-700 bg-white dark:bg-slate-950 text-[#4A4338] dark:text-slate-300 text-xs font-bold hover:bg-[#EFE6D1] dark:hover:bg-slate-800 cursor-pointer"
            >
              {isEnglish ? 'Cancel' : 'إلغاء'}
            </button>
            <button
              type="button"
              disabled={!confirmed}
              onClick={onApprove}
              className="min-h-[40px] px-4 rounded-xl bg-emerald-700 hover:bg-emerald-800 disabled:bg-emerald-700/40 disabled:cursor-not-allowed text-white text-xs font-bold transition-colors cursor-pointer"
            >
              {isEnglish ? 'Approve & Continue' : 'موافقة ولي الأمر والمتابعة'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
