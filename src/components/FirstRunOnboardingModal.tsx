import React, { useMemo, useRef, useState } from 'react';
import {
  Award,
  BookOpen,
  Check,
  ChevronLeft,
  ChevronRight,
  Moon,
  Sparkles,
  Sprout,
  Sun,
  X,
} from 'lucide-react';
import { RIWAYAT_LIST, type RiwayahId } from '../data/quranEditions';
import { RECITERS_LIST, type Reciter, getReciterDisplayName } from '../data/reciters';
import type { AppTheme } from '../utils/appTheme';
import { useLanguage } from '../utils/i18n';
import type { OnboardingGoal } from '../utils/onboarding';
import { useModalFocusTrap } from '../utils/phase3Helpers';

export interface FirstRunOnboardingModalProps {
  isOpen: boolean;
  appTheme: AppTheme;
  riwayah: RiwayahId;
  selectedReciter: Reciter;
  onSelectTheme: (theme: AppTheme) => void;
  onChangeRiwayah: (riwayah: RiwayahId) => void;
  onSelectReciter: (reciter: Reciter) => void;
  onComplete: (goal: OnboardingGoal) => void;
  onSkip: () => void;
}

interface GoalCardItem {
  id: OnboardingGoal;
  titleAr: string;
  titleEn: string;
  descAr: string;
  descEn: string;
  icon: React.FC<{ className?: string }>;
}

const GOAL_CARDS: GoalCardItem[] = [
  {
    id: 'mushaf',
    titleAr: 'القراءة والتدبّر اليومي',
    titleEn: 'Daily Reading & Reflection',
    descAr: 'المصحف الميسّر مع التفسير وعلامات الوقف والترجمة',
    descEn: 'Focused Mus’haf with Tafsir, bookmarks & translations',
    icon: BookOpen,
  },
  {
    id: 'memorization',
    titleAr: 'الحفظ والمراجعة الذكية',
    titleEn: 'Smart Hifz & Review',
    descAr: 'تكرار متباعد وتسميع تفاعلي لتثبيت المحفوظ',
    descEn: 'Spaced repetition and voice recitation practice',
    icon: Award,
  },
  {
    id: 'kids',
    titleAr: 'تحفيظ الصغار أو إدارة حلقة',
    titleEn: 'Kids Hifz & Circles',
    descAr: 'تلقين صوتي ممتع، أوراد يومية، وشهادات إتقان',
    descEn: 'Audio-guided kids memorization, circles & certificates',
    icon: Sprout,
  },
  {
    id: 'khatma',
    titleAr: 'ختمة جماعية مع الأهل',
    titleEn: 'Family Group Khatma',
    descAr: 'توزيع الأجزاء الثلاثين ومتابعة الإنجاز معاً',
    descEn: 'Share the 30 Juz and finish together with loved ones',
    icon: Sparkles,
  },
];

export const FirstRunOnboardingModal: React.FC<FirstRunOnboardingModalProps> = ({
  isOpen,
  appTheme,
  riwayah,
  selectedReciter,
  onSelectTheme,
  onChangeRiwayah,
  onSelectReciter,
  onComplete,
  onSkip,
}) => {
  const { lang } = useLanguage();
  const isEnglish = lang === 'en';
  const dialogRef = useRef<HTMLDivElement | null>(null);

  const [step, setStep] = useState<1 | 2>(1);
  const [selectedGoal, setSelectedGoal] = useState<OnboardingGoal>('mushaf');

  useModalFocusTrap(isOpen, dialogRef, onSkip);

  const availableReciters = useMemo(() => {
    const targetRiwayah = riwayah === 'warsh' ? 'warsh' : 'hafs';
    const matching = RECITERS_LIST.filter((r) => r.riwayahId === targetRiwayah);
    return matching.length > 0 ? matching : RECITERS_LIST;
  }, [riwayah]);

  if (!isOpen) return null;

  const NextArrow = isEnglish ? ChevronRight : ChevronLeft;
  const BackArrow = isEnglish ? ChevronLeft : ChevronRight;

  return (
    <div
      className="fixed inset-0 z-[75] flex items-center justify-center p-4 bg-black/65 backdrop-blur-sm animate-in fade-in duration-200"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget) onSkip();
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        dir={isEnglish ? 'ltr' : 'rtl'}
        aria-labelledby="onboarding-modal-title"
        className="w-full max-w-xl max-h-[90vh] flex flex-col bg-[#FBF7EE] dark:bg-[#10161f] border border-[#D9B45A]/45 rounded-2xl shadow-2xl overflow-hidden text-[#1B1A17] dark:text-[#F6EFDD]"
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-[#D9B45A]/25 dark:border-slate-800 flex items-center justify-between bg-[#F4ECDA]/60 dark:bg-slate-900/60 shrink-0">
          <div className="space-y-0.5">
            <div className="text-[11px] font-bold text-[#8A6418] dark:text-[#D9B45A]">
              {isEnglish
                ? `Welcome to Bayan · Step ${step} of 2`
                : `أهلاً بك في بَيَان · الخطوة ${step === 1 ? '١' : '٢'} من ٢`}
            </div>
            <h2 id="onboarding-modal-title" className="text-base sm:text-lg font-bold font-kufi">
              {step === 1
                ? isEnglish
                  ? 'Where would you like to start?'
                  : 'ما هدفك الأول اليوم؟'
                : isEnglish
                ? 'Quick reading preferences'
                : 'خصّص تجربتك في ثوانٍ'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onSkip}
            className="min-h-[36px] px-2.5 rounded-lg text-xs font-bold text-[#5C5549] dark:text-slate-400 hover:bg-[#EFE6D1] dark:hover:bg-slate-800 flex items-center gap-1 cursor-pointer shrink-0"
          >
            <span>{isEnglish ? 'Skip' : 'تخطي'}</span>
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Hairline 2-step progress */}
        <div className="h-1 w-full bg-[#EFE6D1] dark:bg-slate-800 shrink-0">
          <div
            className={`h-full bg-[#D9B45A] transition-all duration-300 ${
              step === 1 ? 'w-1/2' : 'w-full'
            }`}
          />
        </div>

        {/* Body */}
        <div className="p-5 overflow-y-auto flex-1 space-y-4">
          {step === 1 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {GOAL_CARDS.map((goal) => {
                const Icon = goal.icon;
                const active = selectedGoal === goal.id;
                return (
                  <button
                    key={goal.id}
                    type="button"
                    onClick={() => setSelectedGoal(goal.id)}
                    aria-pressed={active}
                    className={`p-4 rounded-xl border text-start transition-all cursor-pointer flex flex-col gap-2.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A] ${
                      active
                        ? 'bg-[#1F3A6E] border-[#D9B45A] text-[#F6EFDD] shadow-md'
                        : 'bg-white dark:bg-slate-950/70 border-[#D9B45A]/25 dark:border-slate-800 hover:border-[#D9B45A]/55 text-[#1B1A17] dark:text-[#F6EFDD]'
                    }`}
                  >
                    <div className="flex items-center justify-between w-full">
                      <span
                        className={`w-9 h-9 rounded-lg flex items-center justify-center border ${
                          active
                            ? 'bg-[#D9B45A]/20 border-[#D9B45A]/45 text-[#D9B45A]'
                            : 'bg-[#F4ECDA]/70 dark:bg-slate-900 border-[#D9B45A]/25 text-[#8A6418] dark:text-[#D9B45A]'
                        }`}
                      >
                        <Icon className="w-4 h-4" />
                      </span>
                      {active && <Check className="w-4 h-4 text-[#D9B45A]" />}
                    </div>
                    <div className="space-y-1">
                      <div className="text-sm font-bold leading-snug">
                        {isEnglish ? goal.titleEn : goal.titleAr}
                      </div>
                      <p
                        className={`text-[11px] leading-relaxed ${
                          active ? 'text-[#E5DCC5]' : 'text-[#5C5549] dark:text-slate-400'
                        }`}
                      >
                        {isEnglish ? goal.descEn : goal.descAr}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="space-y-4">
              {/* Riwayah choice */}
              <div className="space-y-2">
                <div className="text-xs font-bold text-[#1B1A17] dark:text-[#F6EFDD]">
                  {isEnglish ? 'Preferred Narration (Riwayah)' : 'الرواية المفضّلة'}
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {RIWAYAT_LIST.map((r) => {
                    const active = riwayah === r.id;
                    return (
                      <button
                        key={r.id}
                        type="button"
                        onClick={() => onChangeRiwayah(r.id)}
                        aria-pressed={active}
                        className={`min-h-[42px] px-3 py-2 rounded-xl border text-xs font-bold transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#1F3A6E] border-[#D9B45A] text-[#F6EFDD]'
                            : 'bg-white dark:bg-slate-950/70 border-[#D9B45A]/25 dark:border-slate-800 hover:border-[#D9B45A]/55 text-[#1B1A17] dark:text-[#F6EFDD]'
                        }`}
                      >
                        {isEnglish ? r.shortEn : r.shortAr}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Reciter dropdown */}
              <div className="space-y-1.5">
                <label
                  htmlFor="onboarding-reciter-select"
                  className="block text-xs font-bold text-[#1B1A17] dark:text-[#F6EFDD]"
                >
                  {isEnglish ? 'Default Reciter' : 'القارئ الافتراضي'}
                </label>
                <select
                  id="onboarding-reciter-select"
                  value={selectedReciter.id}
                  onChange={(e) => {
                    const found = availableReciters.find((r) => r.id === e.target.value);
                    if (found) onSelectReciter(found);
                  }}
                  className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-white dark:bg-slate-950 border border-[#D9B45A]/30 dark:border-slate-700 text-xs font-semibold text-[#1B1A17] dark:text-[#F6EFDD] focus:border-[#D9B45A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
                >
                  {availableReciters.map((reciter) => (
                    <option key={reciter.id} value={reciter.id}>
                      {getReciterDisplayName(reciter, lang)}
                    </option>
                  ))}
                </select>
              </div>

              {/* Theme toggle */}
              <div className="space-y-2">
                <div className="text-xs font-bold text-[#1B1A17] dark:text-[#F6EFDD]">
                  {isEnglish ? 'Reading Appearance' : 'مظهر القراءة'}
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => onSelectTheme('light')}
                    aria-pressed={appTheme === 'light'}
                    className={`min-h-[44px] px-3 rounded-xl border text-xs font-bold flex items-center justify-center gap-2 cursor-pointer transition-colors ${
                      appTheme === 'light'
                        ? 'bg-[#F4ECDA] border-[#8A6418] text-[#1B1A17] ring-1 ring-[#D9B45A]'
                        : 'bg-white dark:bg-slate-950/70 border-[#D9B45A]/25 dark:border-slate-800 text-[#5C5549] dark:text-slate-300'
                    }`}
                  >
                    <Sun className="w-4 h-4 text-[#8A6418]" />
                    <span>{isEnglish ? 'Warm Day' : 'نهاري دافئ'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onSelectTheme('dark')}
                    aria-pressed={appTheme === 'dark'}
                    className={`min-h-[44px] px-3 rounded-xl border text-xs font-bold flex items-center justify-center gap-2 cursor-pointer transition-colors ${
                      appTheme === 'dark'
                        ? 'bg-[#142038] border-[#D9B45A] text-[#F6EFDD] ring-1 ring-[#D9B45A]'
                        : 'bg-white dark:bg-slate-950/70 border-[#D9B45A]/25 dark:border-slate-800 text-[#5C5549] dark:text-slate-300'
                    }`}
                  >
                    <Moon className="w-4 h-4 text-[#D9B45A]" />
                    <span>{isEnglish ? 'Calm Night' : 'ليلي هادئ'}</span>
                  </button>
                </div>
              </div>

              <p className="text-[11px] text-[#5C5549] dark:text-slate-400">
                {isEnglish
                  ? 'All preferences stay on your device and can be changed anytime.'
                  : 'تُحفظ تفضيلاتك محلياً على جهازك ويمكنك تغييرها في أي وقت.'}
              </p>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="px-5 py-3.5 border-t border-[#D9B45A]/20 dark:border-slate-800 flex items-center justify-between gap-2 bg-[#F4ECDA]/45 dark:bg-slate-900/50 shrink-0">
          {step === 2 ? (
            <button
              type="button"
              onClick={() => setStep(1)}
              className="min-h-[42px] px-4 rounded-xl border border-[#D9B45A]/35 bg-white dark:bg-slate-950 text-[#1B1A17] dark:text-[#F6EFDD] text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <BackArrow className="w-4 h-4" />
              <span>{isEnglish ? 'Back' : 'السابق'}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onSkip}
              className="min-h-[42px] px-3 text-xs font-semibold text-[#5C5549] dark:text-slate-400 hover:text-[#1B1A17] dark:hover:text-white cursor-pointer"
            >
              {isEnglish ? 'Skip for now' : 'تخطي الآن'}
            </button>
          )}

          {step === 1 ? (
            <button
              type="button"
              onClick={() => setStep(2)}
              className="min-h-[42px] px-5 rounded-xl bg-[#D9B45A] hover:bg-[#c9a349] text-[#1B1A17] text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <span>{isEnglish ? 'Continue' : 'متابعة'}</span>
              <NextArrow className="w-4 h-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onComplete(selectedGoal)}
              className="min-h-[42px] px-5 rounded-xl bg-[#D9B45A] hover:bg-[#c9a349] text-[#1B1A17] text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <Check className="w-4 h-4" />
              <span>{isEnglish ? 'Start Now' : 'ابدأ الآن'}</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
