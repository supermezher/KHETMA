import React, { useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  CalendarClock,
  ChevronDown,
  ChevronUp,
  Compass,
  Flame,
} from 'lucide-react';
import { SURAHS_LIST, getSurahDisplayName } from '../data/quranMetadata';
import { formatLocalizedDigits, useLanguage } from '../utils/i18n';
import { KhatmaPlan, getDailyWirdSummary } from '../utils/personalKhatma';
import { safeLocalStorage } from '../utils/safeStorage';
import {
  SRS_UPDATED_EVENT,
  buildGlobalSrsSchedule,
  loadSrsMap,
} from '../utils/spacedRepetition';
import { PERSONAL_DATA_CHANGED_EVENT } from '../utils/wirdReminders';

export const TODAY_PATH_COLLAPSED_KEY = 'bayan_today_path_collapsed_v1';

interface TodayPathCardProps {
  currentSurahNumber: number;
  activeAyahNumber: number;
  activePageNumber?: number;
  savedResumePos: {
    surahNumber: number;
    ayahNumber: number;
    surahName?: string;
    pageNumber?: number;
  } | null;
  personalKhatmaPlan: KhatmaPlan | null;
  onContinueReading: (surahNumber: number, ayahNumber: number) => void;
  onOpenKhatmaPlanner: () => void;
  onOpenReviewSchedule: (surahNumber?: number) => void;
  onReopenOnboarding: () => void;
}

export const TodayPathCard: React.FC<TodayPathCardProps> = ({
  currentSurahNumber,
  activeAyahNumber,
  activePageNumber,
  savedResumePos,
  personalKhatmaPlan,
  onContinueReading,
  onOpenKhatmaPlanner,
  onOpenReviewSchedule,
  onReopenOnboarding,
}) => {
  const { lang, t } = useLanguage();
  const [srsVersion, setSrsVersion] = useState<number>(0);
  const [isCollapsed, setIsCollapsed] = useState<boolean>(() => {
    return safeLocalStorage.getItem(TODAY_PATH_COLLAPSED_KEY) === '1';
  });

  useEffect(() => {
    const refresh = () => setSrsVersion((v) => v + 1);
    const onPersonalData = (e: Event) => {
      const source = (e as CustomEvent<{ source?: string }>).detail?.source;
      if (source === 'srs' || source === 'khatma') {
        refresh();
      }
    };
    window.addEventListener(SRS_UPDATED_EVENT, refresh);
    window.addEventListener(PERSONAL_DATA_CHANGED_EVENT, onPersonalData);
    window.addEventListener('storage', refresh);
    return () => {
      window.removeEventListener(SRS_UPDATED_EVENT, refresh);
      window.removeEventListener(PERSONAL_DATA_CHANGED_EVENT, onPersonalData);
      window.removeEventListener('storage', refresh);
    };
  }, []);

  const toggleCollapsed = () => {
    setIsCollapsed((prev) => {
      const next = !prev;
      safeLocalStorage.setItem(TODAY_PATH_COLLAPSED_KEY, next ? '1' : '0');
      return next;
    });
  };

  const resumeSurahNumber = savedResumePos?.surahNumber || currentSurahNumber;
  const resumeAyahNumber = savedResumePos?.ayahNumber || activeAyahNumber;
  const resumeMeta = SURAHS_LIST[resumeSurahNumber - 1];
  const resumeSurahName = resumeMeta
    ? getSurahDisplayName(resumeMeta, lang)
    : savedResumePos?.surahName || t('الفاتحة', 'Al-Fatihah');
  const resumePage = savedResumePos?.pageNumber || activePageNumber;

  const wirdSummary = useMemo(
    () => getDailyWirdSummary(personalKhatmaPlan),
    [personalKhatmaPlan]
  );

  const srsSchedule = useMemo(
    () => buildGlobalSrsSchedule(loadSrsMap()),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [srsVersion]
  );

  const dueCount = srsSchedule.dueNowTotal;
  const nextDueSurah = srsSchedule.nextDueSurah;

  if (isCollapsed) {
    return (
      <section
        aria-label={t('مسار اليوم', "Today's Path")}
        className="w-full max-w-7xl mx-auto px-3 sm:px-5 pt-2.5 pb-1"
      >
        <div className="rounded-xl bg-[#FBF7EE] dark:bg-[#141c28] border border-[#D9B45A]/25 dark:border-slate-800 px-3.5 py-1.5 flex items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-x-2.5 gap-y-1 flex-wrap min-w-0 tabular-nums">
            <span className="font-bold text-[#1B1A17] dark:text-[#F6EFDD] font-kufi whitespace-nowrap">
              {t('مسار اليوم', "Today's Path")}
            </span>
            <span aria-hidden="true" className="text-[#8A6418]/50">
              ·
            </span>
            <span className="text-[#5C5549] dark:text-slate-300 truncate">
              {lang === 'en' ? resumeSurahName : `سورة ${resumeSurahName}`}{' '}
              {formatLocalizedDigits(resumeAyahNumber, lang)}
            </span>
            {wirdSummary.hasPlan && (
              <>
                <span aria-hidden="true" className="text-[#8A6418]/50">
                  ·
                </span>
                <span className="text-[#5C5549] dark:text-slate-300 whitespace-nowrap">
                  {t('الورد', 'Wird')}{' '}
                  {formatLocalizedDigits(wirdSummary.todayPagesRead, lang)}/
                  {formatLocalizedDigits(wirdSummary.dailyTargetPages, lang)}
                </span>
              </>
            )}
            {dueCount > 0 && (
              <>
                <span aria-hidden="true" className="text-[#8A6418]/50">
                  ·
                </span>
                <span className="font-semibold text-[#8A6418] dark:text-[#D9B45A] whitespace-nowrap">
                  {t(
                    `${formatLocalizedDigits(dueCount, lang)} للمراجعة`,
                    `${dueCount} due`
                  )}
                </span>
              </>
            )}
          </div>

          <button
            type="button"
            onClick={toggleCollapsed}
            aria-expanded="false"
            className="min-h-[36px] px-2.5 py-1 rounded-lg hover:bg-[#EFE6D1] dark:hover:bg-slate-800 text-[#1F3A6E] dark:text-[#D9B45A] font-semibold flex items-center gap-1 whitespace-nowrap shrink-0 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
          >
            <span>{t('عرض', 'Show')}</span>
            <ChevronDown className="w-3.5 h-3.5" />
          </button>
        </div>
      </section>
    );
  }

  return (
    <section
      aria-label={t('مسار اليوم', "Today's Path")}
      className="w-full max-w-7xl mx-auto px-3 sm:px-5 pt-3 pb-1"
    >
      <div className="rounded-2xl bg-[#FBF7EE] dark:bg-[#141c28] border border-[#D9B45A]/30 dark:border-slate-800 p-4 sm:p-5 space-y-4">
        {/* Card Header */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
            <h2 className="text-sm sm:text-base font-bold text-[#1B1A17] dark:text-[#F6EFDD] font-kufi">
              {t('مسار اليوم', "Today's Path")}
            </h2>
            <span className="text-xs text-[#5C5549] dark:text-slate-400">
              {t(
                'قراءتك ووردك ومراجعة حفظك في مكان واحد',
                'Your reading, daily Wird, and Hifz review in one place'
              )}
            </span>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={onReopenOnboarding}
              className="min-h-[38px] px-3 py-1.5 rounded-xl bg-white dark:bg-[#10161f] hover:bg-[#EFE6D1] dark:hover:bg-slate-800 border border-[#D9B45A]/30 dark:border-slate-700 text-[#1B1A17] dark:text-[#E9E3D3] text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
            >
              <Compass className="w-3.5 h-3.5 text-[#8A6418] dark:text-[#D9B45A]" />
              <span>{t('دليل البدء', 'Setup Guide')}</span>
            </button>
            <button
              type="button"
              onClick={toggleCollapsed}
              aria-expanded="true"
              aria-label={t('طي بطاقة مسار اليوم', "Collapse Today's Path")}
              className="min-w-[38px] min-h-[38px] flex items-center justify-center rounded-xl hover:bg-[#EFE6D1] dark:hover:bg-slate-800 text-[#5C5549] dark:text-slate-300 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
            >
              <ChevronUp className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* 3 Unified Columns separated by hairline dividers */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 md:gap-0 md:divide-x md:rtl:divide-x-reverse divide-[#D9B45A]/20 dark:divide-slate-800">
          {/* 1. Resume Reading */}
          <div className="flex flex-col justify-between gap-3 md:pe-5">
            <div className="space-y-1">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-[#5C5549] dark:text-slate-400">
                <BookOpen className="w-3.5 h-3.5 text-[#1F3A6E] dark:text-[#93B4EB]" />
                <span>{t('متابعة القراءة', 'Continue Reading')}</span>
              </div>
              <p className="text-sm sm:text-base font-bold text-[#1B1A17] dark:text-[#F6EFDD] font-kufi">
                {lang === 'en' ? resumeSurahName : `سورة ${resumeSurahName}`}
              </p>
              <p className="text-xs text-[#5C5549] dark:text-slate-400 tabular-nums">
                {resumePage
                  ? t(
                      `آية ${formatLocalizedDigits(resumeAyahNumber, lang)} · صفحة ${formatLocalizedDigits(resumePage, lang)}`,
                      `Ayah ${resumeAyahNumber} · Page ${resumePage}`
                    )
                  : t(
                      `آية ${formatLocalizedDigits(resumeAyahNumber, lang)}`,
                      `Ayah ${resumeAyahNumber}`
                    )}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onContinueReading(resumeSurahNumber, resumeAyahNumber)}
              className="self-start min-h-[40px] px-4 py-2 rounded-xl bg-[#1F3A6E] hover:bg-[#2E5499] text-[#F6EFDD] text-xs font-bold whitespace-nowrap transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
            >
              {t('افتح الموضع', 'Resume Here')}
            </button>
          </div>

          {/* 2. Daily Wird */}
          <div className="flex flex-col justify-between gap-3 pt-4 md:pt-0 border-t md:border-t-0 border-[#D9B45A]/20 dark:border-slate-800 md:px-5">
            <div className="space-y-1.5">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-[#5C5549] dark:text-slate-400">
                <Flame className="w-3.5 h-3.5 text-[#8A6418] dark:text-[#D9B45A]" />
                <span>{t('الورد اليومي', 'Daily Wird')}</span>
              </div>
              {wirdSummary.hasPlan ? (
                <>
                  <p className="text-sm sm:text-base font-bold text-[#1B1A17] dark:text-[#F6EFDD] tabular-nums">
                    {wirdSummary.isTodayComplete
                      ? t('اكتمل ورد اليوم', 'Today complete')
                      : t(
                          `${formatLocalizedDigits(wirdSummary.todayPagesRead, lang)} من ${formatLocalizedDigits(wirdSummary.dailyTargetPages, lang)} صفحة`,
                          `${wirdSummary.todayPagesRead} of ${wirdSummary.dailyTargetPages} pages`
                        )}
                  </p>
                  <div className="space-y-1">
                    <div className="h-1.5 w-full rounded-full bg-[#EFE6D1] dark:bg-slate-800 overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-colors ${
                          wirdSummary.isTodayComplete
                            ? 'bg-emerald-600 dark:bg-emerald-400'
                            : 'bg-[#D9B45A]'
                        }`}
                        style={{ width: `${wirdSummary.todayPercent}%` }}
                      />
                    </div>
                    <p className="text-xs text-[#5C5549] dark:text-slate-400 tabular-nums">
                      {t(
                        `تقدم الختمة: ${formatLocalizedDigits(wirdSummary.totalPercent, lang)}٪`,
                        `Khatma progress: ${wirdSummary.totalPercent}%`
                      )}
                    </p>
                  </div>
                </>
              ) : (
                <>
                  <p className="text-sm sm:text-base font-bold text-[#1B1A17] dark:text-[#F6EFDD]">
                    {t('لم تضبط خطة بعد', 'No active plan yet')}
                  </p>
                  <p className="text-xs text-[#5C5549] dark:text-slate-400">
                    {t(
                      'حدد عدد الأيام لتحسب لك صفحتك اليومية',
                      'Pick a timeline for your daily page goal'
                    )}
                  </p>
                </>
              )}
            </div>
            <button
              type="button"
              onClick={onOpenKhatmaPlanner}
              className="self-start min-h-[40px] px-4 py-2 rounded-xl bg-white dark:bg-[#10161f] hover:bg-[#EFE6D1] dark:hover:bg-slate-800 border border-[#D9B45A]/35 dark:border-slate-700 text-[#1B1A17] dark:text-[#F6EFDD] text-xs font-bold whitespace-nowrap transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
            >
              {wirdSummary.hasPlan
                ? t('تحديث الخطة', 'Manage Plan')
                : t('ضبط الورد اليومي', 'Set Daily Plan')}
            </button>
          </div>

          {/* 3. Next Spaced Repetition Review */}
          <div className="flex flex-col justify-between gap-3 pt-4 md:pt-0 border-t md:border-t-0 border-[#D9B45A]/20 dark:border-slate-800 md:ps-5">
            <div className="space-y-1">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-[#5C5549] dark:text-slate-400">
                <CalendarClock className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400" />
                <span>{t('المراجعة الذكية', 'Smart Review')}</span>
              </div>
              {dueCount > 0 && nextDueSurah ? (
                <>
                  <p className="text-sm sm:text-base font-bold text-[#1B1A17] dark:text-[#F6EFDD] tabular-nums">
                    {t(
                      `${formatLocalizedDigits(dueCount, lang)} آية مستحقة اليوم`,
                      `${dueCount} Ayahs due today`
                    )}
                  </p>
                  <p className="text-xs text-[#5C5549] dark:text-slate-400 tabular-nums">
                    {t(
                      `ابدأ بسورة ${nextDueSurah.surahNameAr} · ${formatLocalizedDigits(nextDueSurah.dueCount, lang)} آية`,
                      `Next: ${nextDueSurah.surahNameEn} · ${nextDueSurah.dueCount} Ayahs`
                    )}
                  </p>
                </>
              ) : srsSchedule.totalTracked > 0 ? (
                <>
                  <p className="text-sm sm:text-base font-bold text-emerald-700 dark:text-emerald-400">
                    {t('مراجعاتك مكتملة لليوم', 'All caught up today')}
                  </p>
                  <p className="text-xs text-[#5C5549] dark:text-slate-400 tabular-nums">
                    {t(
                      `${formatLocalizedDigits(srsSchedule.upcomingWeekCount, lang)} آية خلال ٧ أيام · ${formatLocalizedDigits(srsSchedule.masteredCount, lang)} متقنة`,
                      `${srsSchedule.upcomingWeekCount} due in 7d · ${srsSchedule.masteredCount} mastered`
                    )}
                  </p>
                </>
              ) : (
                <>
                  <p className="text-sm sm:text-base font-bold text-[#1B1A17] dark:text-[#F6EFDD]">
                    {t('ابدأ جدول التكرار', 'Start spaced review')}
                  </p>
                  <p className="text-xs text-[#5C5549] dark:text-slate-400">
                    {t(
                      'قيّم حفظك في التسميع ليجدول المراجعة تلقائياً',
                      'Rate verses in Hifz to schedule reviews automatically'
                    )}
                  </p>
                </>
              )}
            </div>
            <button
              type="button"
              onClick={() => onOpenReviewSchedule(nextDueSurah?.surahNumber)}
              className={`self-start min-h-[40px] px-4 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A] ${
                dueCount > 0
                  ? 'bg-[#D9B45A] hover:bg-[#e3be69] text-[#1B1A17]'
                  : 'bg-white dark:bg-[#10161f] hover:bg-[#EFE6D1] dark:hover:bg-slate-800 border border-[#D9B45A]/35 dark:border-slate-700 text-[#1B1A17] dark:text-[#F6EFDD]'
              }`}
            >
              {dueCount > 0
                ? t('راجع المستحق الآن', 'Review Due Now')
                : t('عرض جدول المراجعة', 'View Schedule')}
            </button>
          </div>
        </div>
      </div>
    </section>
  );
};
