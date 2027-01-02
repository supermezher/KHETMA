import React from 'react';
import { Link2, Lock, X } from 'lucide-react';
import {
  ParentGateChallenge,
  formatParentGateQuestion,
  normalizeNumericDigits,
} from '../../utils/kidsHifzStore';
import { useLanguage } from '../../utils/i18n';

interface KidsChildModalsProps {
  isGateModalOpen: boolean;
  gateModalRef: React.RefObject<HTMLFormElement | null>;
  gateChallenge: ParentGateChallenge;
  gateInput: string;
  setGateInput: (val: string) => void;
  gateError: string | null;
  setGateError: (err: string | null) => void;
  onCloseGate: () => void;
  onSubmitGate: (e: React.FormEvent) => void;

  isJoinCircleModalOpen: boolean;
  joinCircleModalRef: React.RefObject<HTMLFormElement | null>;
  joinCircleCodeInput: string;
  setJoinCircleCodeInput: (val: string) => void;
  joinChildNameInput: string;
  setJoinChildNameInput: (val: string) => void;
  joinError: string | null;
  setJoinError: (err: string | null) => void;
  isJoiningCircle: boolean;
  onCloseJoin: () => void;
  onSubmitJoin: (e: React.FormEvent) => void;
}

export const KidsChildModals: React.FC<KidsChildModalsProps> = ({
  isGateModalOpen,
  gateModalRef,
  gateChallenge,
  gateInput,
  setGateInput,
  gateError,
  setGateError,
  onCloseGate,
  onSubmitGate,
  isJoinCircleModalOpen,
  joinCircleModalRef,
  joinCircleCodeInput,
  setJoinCircleCodeInput,
  joinChildNameInput,
  setJoinChildNameInput,
  joinError,
  setJoinError,
  isJoiningCircle,
  onCloseJoin,
  onSubmitJoin,
}) => {
  const { lang, t } = useLanguage();

  return (
    <>
      {/* Parent Gate Math Modal */}
      {isGateModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={t('بوابة المشرف', 'Supervisor Gate')}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-in fade-in duration-150"
        >
          <form
            ref={gateModalRef}
            onSubmit={onSubmitGate}
            className="w-full max-w-sm rounded-2xl bg-[#FBF7EE] dark:bg-[#10161f] border border-[#D9B45A]/45 p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-[#8A6418] dark:text-[#D9B45A] font-bold text-sm">
                <Lock className="w-4 h-4" />
                <span>{t('بوابة المشرف وولي الأمر', 'Parent & Supervisor Gate')}</span>
              </div>
              <button
                type="button"
                onClick={onCloseGate}
                aria-label={t('إغلاق', 'Close')}
                className="min-w-[40px] min-h-[40px] rounded-lg flex items-center justify-center text-[#6B6251] dark:text-slate-400 hover:text-[#1B1A17] dark:hover:text-white hover:bg-[#F3E9D2] dark:hover:bg-slate-800 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-[#4B4539] dark:text-slate-300 leading-relaxed">
              {t(
                'للدخول إلى إعدادات الورد واعتماد حفظ الطفل، يرجى الإجابة عن السؤال التالي:',
                'To enter Wird settings and approve memorization, please answer:'
              )}
            </p>

            <div className="p-4 rounded-xl bg-[#1F3A6E] dark:bg-[#142038] border border-[#648CD4]/45 dark:border-slate-700 text-center text-lg font-bold text-[#F6EFDD]">
              {formatParentGateQuestion(gateChallenge, lang)}
            </div>

            <input
              type="text"
              inputMode="numeric"
              dir="ltr"
              autoComplete="off"
              maxLength={3}
              autoFocus
              value={gateInput}
              onChange={(e) => {
                setGateInput(normalizeNumericDigits(e.target.value).slice(0, 3));
                setGateError(null);
              }}
              placeholder={t('اكتب الناتج بالأرقام...', 'Enter the answer...')}
              aria-label={t('إجابة سؤال المشرف', 'Supervisor gate answer')}
              className="w-full min-h-[46px] px-4 py-2 rounded-xl bg-white dark:bg-slate-950 border border-[#D9B45A]/35 dark:border-slate-700 text-center text-base font-bold text-[#1B1A17] dark:text-[#F6EFDD] tabular-nums focus:border-[#D9B45A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
            />

            {gateError && (
              <p className="text-xs text-rose-600 dark:text-rose-400 text-center font-medium">
                {gateError}
              </p>
            )}

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onCloseGate}
                className="flex-1 min-h-[44px] rounded-xl bg-white dark:bg-slate-900 border border-[#D9B45A]/25 dark:border-slate-800 text-[#4B4539] dark:text-slate-300 text-xs font-bold cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
              >
                {t('إلغاء', 'Cancel')}
              </button>
              <button
                type="submit"
                className="flex-1 min-h-[44px] rounded-xl bg-[#D9B45A] hover:bg-[#c9a349] text-[#1B1A17] text-xs font-bold cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
              >
                {t('دخول اللوحة', 'Unlock Panel')}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Join Remote Circle Modal (6-Digit Code, Zero Email Friction) */}
      {isJoinCircleModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={t('انضمام لحلقة مشرف بكود', 'Join Supervisor Circle by Code')}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-in fade-in duration-150"
        >
          <form
            ref={joinCircleModalRef}
            onSubmit={onSubmitJoin}
            className="w-full max-w-sm rounded-2xl bg-[#FBF7EE] dark:bg-[#10161f] border border-[#D9B45A]/45 p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-[#8A6418] dark:text-[#D9B45A] font-bold text-sm">
                <Link2 className="w-4 h-4" />
                <span>{t('انضمام لحلقة المشرف', 'Join Supervisor Circle')}</span>
              </div>
              <button
                type="button"
                onClick={onCloseJoin}
                aria-label={t('إغلاق', 'Close')}
                className="min-w-[40px] min-h-[40px] rounded-lg flex items-center justify-center text-[#6B6251] dark:text-slate-400 hover:text-[#1B1A17] dark:hover:text-white hover:bg-[#F3E9D2] dark:hover:bg-slate-800 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-[#4B4539] dark:text-slate-300 leading-relaxed">
              {t(
                'أدخل كود الحلقة المكون من ٦ أرقام الذي أرسله لك المعلم أو ولي الأمر ليصلك الورد اليومي وتستطيع إرسال تسميعك الصوتي.',
                'Enter the 6-digit circle code sent by your teacher or parent to receive daily Wird and send voice recitations.'
              )}
            </p>

            <div className="space-y-1.5">
              <label
                htmlFor="kid-join-code"
                className="block text-xs font-semibold text-[#4B4539] dark:text-slate-300"
              >
                {t('كود الحلقة (٦ أرقام)', 'Circle Code (6 digits)')}
              </label>
              <input
                id="kid-join-code"
                type="text"
                inputMode="numeric"
                maxLength={6}
                autoFocus
                value={joinCircleCodeInput}
                onChange={(e) => {
                  setJoinCircleCodeInput(e.target.value);
                  setJoinError(null);
                }}
                placeholder={t('مثال: 482910', 'e.g. 482910')}
                className="w-full min-h-[46px] px-4 py-2 rounded-xl bg-white dark:bg-slate-950 border border-[#D9B45A]/35 dark:border-slate-700 text-center text-lg font-bold tracking-widest text-[#8A6418] dark:text-[#D9B45A] tabular-nums focus:border-[#D9B45A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
                dir="ltr"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="kid-join-name"
                className="block text-xs font-semibold text-[#4B4539] dark:text-slate-300"
              >
                {t('اسم البطل في الحلقة', "Child's Name in Circle")}
              </label>
              <input
                id="kid-join-name"
                type="text"
                value={joinChildNameInput}
                onChange={(e) => setJoinChildNameInput(e.target.value)}
                placeholder={t('اسم الطفل...', "Child's name...")}
                className="w-full min-h-[44px] px-4 py-2 rounded-xl bg-white dark:bg-slate-950 border border-[#D9B45A]/35 dark:border-slate-700 text-sm text-[#1B1A17] dark:text-[#F6EFDD] focus:border-[#D9B45A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
              />
            </div>

            {joinError && (
              <p className="text-xs text-rose-600 dark:text-rose-400 text-center font-medium">
                {joinError}
              </p>
            )}

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onCloseJoin}
                className="flex-1 min-h-[44px] rounded-xl bg-white dark:bg-slate-900 border border-[#D9B45A]/25 dark:border-slate-800 text-[#4B4539] dark:text-slate-300 text-xs font-bold cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
              >
                {t('إلغاء', 'Cancel')}
              </button>
              <button
                type="submit"
                disabled={isJoiningCircle}
                className="flex-1 min-h-[44px] rounded-xl bg-[#D9B45A] hover:bg-[#c9a349] disabled:opacity-50 text-[#1B1A17] text-xs font-bold cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
              >
                {isJoiningCircle ? t('جارٍ الربط…', 'Linking…') : t('انضمام الآن', 'Join Now')}
              </button>
            </div>
          </form>
        </div>
      )}
    </>
  );
};
