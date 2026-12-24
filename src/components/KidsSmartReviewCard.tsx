import React, { useMemo, useState } from 'react';
import {
  CalendarClock,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Play,
  Star,
} from 'lucide-react';
import { formatLocalizedDigits, useLanguage } from '../utils/i18n';
import type { KidsProfile } from '../utils/kidsHifzStore';
import {
  KIDS_REVIEW_BONUS_STARS,
  KidsReviewSurahSuggestion,
  buildKidsReviewSuggestions,
  formatKidReviewDueLabel,
} from '../utils/kidsSpacedRepetition';

interface KidsSmartReviewCardProps {
  profile: KidsProfile;
  onStartReview: (suggestion: KidsReviewSurahSuggestion) => void;
  onCompleteReview: (suggestion: KidsReviewSurahSuggestion) => void;
}

export const KidsSmartReviewCard: React.FC<KidsSmartReviewCardProps> = ({
  profile,
  onStartReview,
  onCompleteReview,
}) => {
  const { lang, t } = useLanguage();
  const [isExpanded, setIsExpanded] = useState<boolean>(false);

  const summary = useMemo(() => buildKidsReviewSuggestions(profile), [profile]);

  if (summary.totalTracked === 0) {
    return null;
  }

  const next = summary.nextSuggestion;

  return (
    <div
      aria-label={t('مراجعة البطل الذكية', 'Kids Smart Review')}
      className={`rounded-2xl border p-4 transition-colors ${
        next
          ? 'bg-[#FBF7EE] dark:bg-[#141c28] border-[#D9B45A]/45 dark:border-[#D9B45A]/30'
          : 'bg-emerald-50/70 dark:bg-emerald-950/20 border-emerald-400/35 dark:border-emerald-500/25'
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0 space-y-1">
          <div className="flex items-center gap-2 text-xs font-bold text-[#8A6418] dark:text-[#D9B45A]">
            {next ? (
              <CalendarClock className="w-4 h-4 shrink-0" />
            ) : (
              <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
            )}
            <span>
              {next
                ? t('مراجعة اليوم الذكية', "Today's Smart Review")
                : t('أحسنت! أتممت كل مراجعات اليوم', "Great job! All reviews done today")}
            </span>
          </div>

          {next ? (
            <div className="space-y-0.5">
              <p className="text-sm sm:text-base font-bold text-[#1B1A17] dark:text-[#F6EFDD] font-kufi">
                {next.retryCount > 0
                  ? t(
                      `طلب المشرف مراجعة لطيفة: سورة ${next.surahNameAr}`,
                      `Gentle review requested: ${next.surahNameEn}`
                    )
                  : t(
                      `حان وقت مراجعة سورة ${next.surahNameAr}`,
                      `Time to review ${next.surahNameEn}`
                    )}
              </p>
              <p className="text-xs text-[#5C5549] dark:text-slate-300 tabular-nums">
                {next.startAyah === next.endAyah
                  ? t(
                      `آية ${formatLocalizedDigits(next.startAyah, lang)}`,
                      `Ayah ${next.startAyah}`
                    )
                  : t(
                      `الآيات ${formatLocalizedDigits(next.startAyah, lang)}–${formatLocalizedDigits(next.endAyah, lang)}`,
                      `Ayahs ${next.startAyah}–${next.endAyah}`
                    )}
                <span aria-hidden="true"> · </span>
                {t(
                  `مكافأة المراجعة: +${formatLocalizedDigits(KIDS_REVIEW_BONUS_STARS, lang)} نجوم`,
                  `Bonus: +${KIDS_REVIEW_BONUS_STARS} stars`
                )}
              </p>
            </div>
          ) : (
            <p className="text-xs text-[#4B4539] dark:text-slate-300 tabular-nums">
              {summary.groups[0]
                ? t(
                    `المراجعة القادمة: سورة ${summary.groups[0].surahNameAr} (${formatKidReviewDueLabel(summary.groups[0].daysDelta, lang)})`,
                    `Next review: ${summary.groups[0].surahNameEn} (${formatKidReviewDueLabel(summary.groups[0].daysDelta, lang)})`
                  )
                : t('كل ما حفظته محفوظ بانتظام بإذن الله.', 'Everything you learned is scheduled neatly.')}
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {next && (
            <>
              <button
                type="button"
                onClick={() => onStartReview(next)}
                className="min-h-[42px] px-4 py-2 rounded-xl bg-[#1F3A6E] hover:bg-[#2E5499] text-[#F6EFDD] text-xs font-bold flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
              >
                <Play className="w-3.5 h-3.5" />
                <span>{t('ابدأ المراجعة', 'Start Review')}</span>
              </button>
              <button
                type="button"
                onClick={() => onCompleteReview(next)}
                className="min-h-[42px] px-3.5 py-2 rounded-xl bg-[#D9B45A] hover:bg-[#e3be69] text-[#1B1A17] text-xs font-bold flex items-center gap-1.5 whitespace-nowrap cursor-pointer tabular-nums transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1F3A6E]"
              >
                <Star className="w-3.5 h-3.5 fill-[#1B1A17]" />
                <span>
                  {t(
                    `راجعتها (+${formatLocalizedDigits(KIDS_REVIEW_BONUS_STARS, lang)})`,
                    `Done (+${KIDS_REVIEW_BONUS_STARS})`
                  )}
                </span>
              </button>
            </>
          )}

          {summary.groups.length > (next ? 1 : 0) && (
            <button
              type="button"
              aria-expanded={isExpanded}
              onClick={() => setIsExpanded((prev) => !prev)}
              className="min-h-[42px] px-3 py-2 rounded-xl bg-white dark:bg-[#10161f] hover:bg-[#EFE6D1] dark:hover:bg-slate-800 border border-[#D9B45A]/30 dark:border-slate-700 text-[#4B4539] dark:text-slate-200 text-xs font-semibold flex items-center gap-1 whitespace-nowrap cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
            >
              <span>{t('الجدول', 'Schedule')}</span>
              {isExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            </button>
          )}
        </div>
      </div>

      {isExpanded && summary.groups.length > 0 && (
        <div className="mt-3 pt-3 border-t border-[#D9B45A]/20 dark:border-slate-800 divide-y divide-[#D9B45A]/15 dark:divide-slate-800/80">
          {summary.groups.map((group) => {
            const isDue = group.dueCount > 0;
            return (
              <div
                key={group.surahNumber}
                className="py-2 flex flex-wrap items-center justify-between gap-2 text-xs"
              >
                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 tabular-nums">
                  <span className="font-bold text-[#1B1A17] dark:text-[#F6EFDD]">
                    {lang === 'en' ? group.surahNameEn : `سورة ${group.surahNameAr}`}
                  </span>
                  <span aria-hidden="true" className="text-[#8A6418]/50">
                    ·
                  </span>
                  <span
                    className={
                      isDue
                        ? 'font-semibold text-[#8A6418] dark:text-[#D9B45A]'
                        : 'text-[#5C5549] dark:text-slate-400'
                    }
                  >
                    {group.retryCount > 0
                      ? t('طلب إعادة من المشرف', 'Requested by supervisor')
                      : formatKidReviewDueLabel(group.daysDelta, lang)}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => onStartReview(group)}
                  className="min-h-[36px] px-3 py-1 rounded-lg bg-white dark:bg-[#10161f] hover:bg-[#EFE6D1] dark:hover:bg-slate-800 border border-[#D9B45A]/30 dark:border-slate-700 text-[#1F3A6E] dark:text-[#D9B45A] font-semibold whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
                >
                  {isDue ? t('راجع الآن', 'Review') : t('افتح السورة', 'Open')}
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
