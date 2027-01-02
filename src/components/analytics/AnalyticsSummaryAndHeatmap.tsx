import React from 'react';
import {
  BookOpen,
  Calendar,
  CheckCircle,
  Clock,
  Flame,
  TrendingUp,
  Trophy,
} from 'lucide-react';
import type { FaithStats, HeatmapDay } from '../../data/faithAnalyticsService';
import { loadLastReadingPosition } from '../../utils/appTheme';
import { resolveWirdResumeTarget } from '../../utils/phase6Helpers';
import { KhatmaPlan, getDailyWirdSummary } from '../../utils/personalKhatma';
import { formatAppNumber, formatLocalizedDigits, useLanguage } from '../../utils/i18n';

interface AnalyticsSummaryAndHeatmapProps {
  stats: FaithStats;
  heatmapData: HeatmapDay[];
  hoveredDay: HeatmapDay | null;
  setHoveredDay: (day: HeatmapDay | null) => void;
  journalNotesCount: number;
  personalPlan: KhatmaPlan | null;
  onOpenJournal?: () => void;
  onNavigateToAyah?: (surahNumber: number, ayahNumber: number) => void;
}

const getCellColor = (intensity: number) => {
  switch (intensity) {
    case 1:
      return 'bg-[#D6E1F4] border-[#8FAAD9]/60 dark:bg-[#172848] dark:border-[#2E5499]/40';
    case 2:
      return 'bg-[#4E74B8] border-[#1F3A6E]/60 dark:bg-[#2E5499] dark:border-[#648CD4]/50';
    case 3:
      return 'bg-[#B6903B] border-[#8A6418] dark:border-[#D9B45A] shadow-sm shadow-[#D9B45A]/20';
    case 4:
      return 'bg-[#D9B45A] border-[#8A6418] dark:border-[#F6EFDD] shadow-sm shadow-[#D9B45A]/40';
    default:
      return 'bg-[#E8DFC8] border-[#8A6418]/15 dark:bg-slate-800/50 dark:border-slate-800/80';
  }
};

export const AnalyticsSummaryAndHeatmap: React.FC<AnalyticsSummaryAndHeatmapProps> = ({
  stats,
  heatmapData,
  hoveredDay,
  setHoveredDay,
  journalNotesCount,
  personalPlan,
  onOpenJournal,
  onNavigateToAyah,
}) => {
  const { lang, isEnglish, t } = useLanguage();
  const khatmaPercentage = Math.round((stats.currentKhatmaPage / 604) * 100);

  return (
    <>
      {/* Top Banner */}
      <div className="relative overflow-hidden p-5 sm:p-6 rounded-3xl bg-gradient-to-l from-[#FBF7EE] via-[#F6EFDD] to-[#EFE6D1] dark:from-[#142038] dark:via-[#10161f] dark:to-[#10161f] border border-[#8A6418]/30 dark:border-[#D9B45A]/25 shadow-xl">
        <div className="relative z-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 text-[#8A6418] dark:text-[#D9B45A] text-xs font-bold mb-2">
              <Trophy className="w-3.5 h-3.5" />
              <span>{t('لوحة الإنجاز الإيماني وسجل الورد الفعلي', 'Faith Progress & Daily Wird Log')}</span>
            </div>
            <h2 dir="rtl" lang="ar" className="text-xl sm:text-2xl font-bold text-[#1B1A17] dark:text-[#F6EFDD] mb-1 font-kufi">
              ﴿ وَفِي ذَٰلِكَ فَلْيَتَنَافَسِ الْمُتَنَافِسُونَ ﴾
            </h2>
            {isEnglish && (
              <p className="text-xs italic text-[#8A6418] dark:text-[#D9B45A] mb-1.5">
                “So for this let the competitors compete.” (Al-Mutaffifin 83:26)
              </p>
            )}
            <p className="font-naskh text-sm sm:text-base text-[#5C5549] dark:text-slate-300 max-w-xl leading-relaxed">
              {t(
                'قال رسول الله ﷺ: «أَحَبُّ الأعمالِ إلى اللهِ أَدْوَمُها وإنْ قَلَّ». تُسجل هذه اللوحة وردك القرآني الحقيقي يوماً بيوم لتبني عادة إيمانية راسخة.',
                'The Prophet ﷺ said: “The most beloved deeds to Allah are those that are most consistent, even if small.” This dashboard records your real daily Qur’an reading.'
              )}
            </p>
          </div>

          <div className="flex items-center gap-3 bg-[#EFE6D1] dark:bg-[#0a0f17]/90 p-3.5 rounded-2xl border border-[#8A6418]/25 dark:border-slate-800">
            <div className="w-12 h-12 rounded-xl bg-[#D9B45A]/20 text-[#8A6418] dark:text-[#D9B45A] flex items-center justify-center font-bold text-xl border border-[#8A6418]/30 dark:border-[#D9B45A]/30">
              <Flame className="w-6 h-6" />
            </div>
            <div>
              <div className="text-2xl font-extrabold text-[#1B1A17] dark:text-[#F6EFDD] font-mono tabular-nums">
                {formatLocalizedDigits(stats.streakDays, lang)}{' '}
                {t(stats.streakDays === 1 ? 'يوم' : 'أيام', stats.streakDays === 1 ? 'Day' : 'Days')}
              </div>
              <div className="text-xs text-[#5C5549] dark:text-slate-400">
                {t('سلسلة الورد المتصل الحقيقي', 'Real Daily Reading Streak')}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* 4 Stat Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="p-4 rounded-2xl bg-[#FBF7EE] dark:bg-[#10161f]/90 border border-[#8A6418]/25 dark:border-slate-800 shadow-md">
          <div className="flex items-center justify-between text-[#5C5549] dark:text-slate-400 mb-2">
            <span className="text-xs font-semibold">{t('مجموع الآيات المقروءة', 'Total Ayahs Read')}</span>
            <BookOpen className="w-4 h-4 text-[#8A6418] dark:text-[#D9B45A]" />
          </div>
          <div className="text-2xl font-bold text-[#1B1A17] dark:text-[#F6EFDD] font-mono tabular-nums">
            {formatAppNumber(stats.totalAyahs, lang)}
          </div>
          <div className="text-[11px] text-[#8A6418] dark:text-[#D9B45A] mt-1 flex items-center gap-1 tabular-nums">
            <TrendingUp className="w-3 h-3" />
            <span>
              {t(
                `+${formatLocalizedDigits(stats.thisWeekAyahs, lang)} آية هذا الأسبوع`,
                `+${formatLocalizedDigits(stats.thisWeekAyahs, lang)} Ayahs this week`
              )}
            </span>
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-[#FBF7EE] dark:bg-[#10161f]/90 border border-[#8A6418]/25 dark:border-slate-800 shadow-md">
          <div className="flex items-center justify-between text-[#5C5549] dark:text-slate-400 mb-2">
            <span className="text-xs font-semibold">{t('الختمات المكتملة', 'Completed Khatmas')}</span>
            <CheckCircle className="w-4 h-4 text-[#1F3A6E] dark:text-[#648CD4]" />
          </div>
          <div className="text-2xl font-bold text-[#1B1A17] dark:text-[#F6EFDD] font-mono tabular-nums">
            {formatLocalizedDigits(stats.completedKhatmas, lang)}{' '}
            {t(
              stats.completedKhatmas === 1 ? 'ختمة' : 'ختمات',
              stats.completedKhatmas === 1 ? 'Khatma' : 'Khatmas'
            )}
          </div>
          <div className="text-[11px] text-[#5C5549] dark:text-slate-400 mt-1 tabular-nums">
            {t(
              `الختمة الحالية: ${formatLocalizedDigits(khatmaPercentage, lang)}% (صفحة ${formatLocalizedDigits(stats.currentKhatmaPage, lang)})`,
              `Current: ${formatLocalizedDigits(khatmaPercentage, lang)}% (Page ${formatLocalizedDigits(stats.currentKhatmaPage, lang)})`
            )}
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-[#FBF7EE] dark:bg-[#10161f]/90 border border-[#8A6418]/25 dark:border-slate-800 shadow-md">
          <div className="flex items-center justify-between text-[#5C5549] dark:text-slate-400 mb-2">
            <span className="text-xs font-semibold">{t('دقائق التلاوة والاستماع', 'Reading & Listening Time')}</span>
            <Clock className="w-4 h-4 text-[#8A6418] dark:text-[#D9B45A]" />
          </div>
          <div className="text-2xl font-bold text-[#1B1A17] dark:text-[#F6EFDD] font-mono tabular-nums">
            {formatLocalizedDigits(stats.totalMinutes, lang)} {t('دقيقة', 'min')}
          </div>
          <div className="text-[11px] text-[#5C5549] dark:text-slate-400 mt-1">
            {t('من وقتك المبارك مع كتاب الله', 'Of blessed time with the Book of Allah')}
          </div>
        </div>

        {onOpenJournal ? (
          <button
            type="button"
            onClick={onOpenJournal}
            className="p-4 rounded-2xl bg-[#FBF7EE] dark:bg-[#10161f]/90 border border-[#8A6418]/25 dark:border-slate-800 hover:border-[#1F3A6E]/50 dark:hover:border-[#648CD4]/60 shadow-md text-start transition-colors cursor-pointer group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
          >
            <div className="flex items-center justify-between text-[#5C5549] dark:text-slate-400 mb-2">
              <span className="text-xs font-semibold">{t('خواطر التدبر', 'Tadabbur Reflections')}</span>
              <Calendar className="w-4 h-4 text-[#1F3A6E] dark:text-[#648CD4]" />
            </div>
            <div className="text-2xl font-bold text-[#1B1A17] dark:text-[#F6EFDD] font-mono tabular-nums">
              {formatLocalizedDigits(journalNotesCount, lang)} {t('تدبراً', journalNotesCount === 1 ? 'Note' : 'Notes')}
            </div>
            <div className="text-[11px] text-[#1F3A6E] dark:text-[#648CD4] mt-1 group-hover:underline">
              {t('فتح مفكرتك الخاصة ←', 'Open your journal →')}
            </div>
          </button>
        ) : (
          <div className="p-4 rounded-2xl bg-[#FBF7EE] dark:bg-[#10161f]/90 border border-[#8A6418]/25 dark:border-slate-800 shadow-md">
            <div className="flex items-center justify-between text-[#5C5549] dark:text-slate-400 mb-2">
              <span className="text-xs font-semibold">{t('خواطر التدبر', 'Tadabbur Reflections')}</span>
              <Calendar className="w-4 h-4 text-[#1F3A6E] dark:text-[#648CD4]" />
            </div>
            <div className="text-2xl font-bold text-[#1B1A17] dark:text-[#F6EFDD] font-mono tabular-nums">
              {formatLocalizedDigits(journalNotesCount, lang)} {t('تدبراً', journalNotesCount === 1 ? 'Note' : 'Notes')}
            </div>
            <div className="text-[11px] text-[#1F3A6E] dark:text-[#648CD4] mt-1">
              {t('مسجلة في مفكرتك الخاصة', 'Saved in your personal journal')}
            </div>
          </div>
        )}
      </div>

      {/* Unified Personal Khatma & Daily Wird Sync Summary */}
      {personalPlan && (() => {
        const wird = getDailyWirdSummary(personalPlan);
        const resumeTarget = resolveWirdResumeTarget(personalPlan, loadLastReadingPosition());
        return (
          <div className="p-5 rounded-3xl bg-gradient-to-l from-[#FBF7EE] via-[#F6EFDD] to-[#EFE6D1] dark:from-[#142038]/90 dark:via-[#10161f] dark:to-[#10161f] border border-[#8A6418]/30 dark:border-[#D9B45A]/30 shadow-lg space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Flame className="w-4 h-4 text-[#8A6418] dark:text-[#D9B45A]" />
                <h3 className="font-bold text-sm sm:text-base text-[#1B1A17] dark:text-[#F6EFDD] font-kufi">
                  {t('مؤشر وِردك اليومي الموحّد', 'Unified Daily Wird Progress')}
                </h3>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`text-xs font-bold tabular-nums px-2.5 py-1 rounded-lg border ${
                    wird.isTodayComplete
                      ? 'bg-emerald-500/15 border-emerald-500/45 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                      : 'bg-[#EFE6D1] border-[#8A6418]/25 text-[#8A6418] dark:bg-slate-950 dark:border-slate-800 dark:text-[#D9B45A]'
                  }`}
                >
                  {wird.isTodayComplete
                    ? t(
                        `✓ أتممت ورد اليوم (${formatLocalizedDigits(wird.todayPagesRead, lang)}/${formatLocalizedDigits(wird.dailyTargetPages, lang)})`,
                        `✓ Today's Wird complete (${wird.todayPagesRead}/${wird.dailyTargetPages})`
                      )
                    : t(
                        `اليوم: ${formatLocalizedDigits(wird.todayPagesRead, lang)} من ${formatLocalizedDigits(wird.dailyTargetPages, lang)} صفحة (${formatLocalizedDigits(wird.todayPercent, lang)}٪)`,
                        `Today: ${wird.todayPagesRead} of ${wird.dailyTargetPages} pages (${wird.todayPercent}%)`
                      )}
                </span>
                {onNavigateToAyah && (
                  <button
                    type="button"
                    onClick={() => onNavigateToAyah(resumeTarget.surahNumber, resumeTarget.ayahNumber)}
                    className="min-h-[40px] px-3 py-1 rounded-xl bg-[#1F3A6E] hover:bg-[#2E5499] text-[#F6EFDD] border border-[#648CD4]/45 text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
                  >
                    <BookOpen className="w-3.5 h-3.5 text-[#D9B45A]" />
                    <span>{t('متابعة الورد في المصحف', "Continue Wird in Mus'haf")}</span>
                  </button>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs tabular-nums">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-[#5C5549] dark:text-slate-300">
                  <span>{t('إنجاز اليوم', "Today's Progress")}</span>
                  <span className="font-bold text-[#8A6418] dark:text-[#D9B45A]">
                    {formatLocalizedDigits(wird.todayPercent, lang)}{isEnglish ? '%' : '٪'}
                  </span>
                </div>
                <div className="w-full h-2.5 rounded-full bg-[#E5DBBF] dark:bg-slate-950 border border-[#8A6418]/20 dark:border-slate-800 overflow-hidden">
                  <div
                    className={`h-full transition-all duration-300 ${
                      wird.isTodayComplete
                        ? 'bg-emerald-600 dark:bg-emerald-500'
                        : 'bg-gradient-to-l from-[#D9B45A] to-[#1F3A6E]'
                    }`}
                    style={{ width: `${wird.todayPercent}%` }}
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-[#5C5549] dark:text-slate-300">
                  <span>
                    {t(
                      `إجمالي الختمة (${formatLocalizedDigits(wird.completedPages, lang)} / ${formatLocalizedDigits(wird.totalPages, lang)} صفحة)`,
                      `Khatma Total (${wird.completedPages} / ${wird.totalPages} pages)`
                    )}
                  </span>
                  <span className="font-bold text-emerald-700 dark:text-emerald-300">
                    {formatLocalizedDigits(wird.totalPercent, lang)}{isEnglish ? '%' : '٪'}
                  </span>
                </div>
                <div className="w-full h-2.5 rounded-full bg-[#E5DBBF] dark:bg-slate-950 border border-[#8A6418]/20 dark:border-slate-800 overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-l from-emerald-500 to-[#D9B45A] transition-all duration-300"
                    style={{ width: `${wird.totalPercent}%` }}
                  />
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Yearly Activity Heatmap */}
      <div className="p-5 sm:p-6 rounded-3xl bg-[#FBF7EE] dark:bg-[#10161f]/90 border border-[#8A6418]/25 dark:border-slate-800 shadow-xl">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
          <div>
            <h3 className="font-bold text-[#1B1A17] dark:text-[#F6EFDD] text-base flex items-center gap-2">
              <Calendar className="w-4 h-4 text-[#8A6418] dark:text-[#D9B45A]" />
              <span>{t('سجل النشاط والتلاوة الفعلي (365 يوماً)', 'Actual Recitation Activity Log (365 Days)')}</span>
            </h3>
            <p className="text-xs text-[#5C5549] dark:text-slate-400">
              {t(
                'كل مربع يمثل يوماً حقيقياً، وتزداد إضاءة المربع بتزايد عدد الآيات التي قرأتها في ذلك اليوم',
                'Each cell represents an actual calendar day; brighter colors reflect more Ayahs read that day.'
              )}
            </p>
          </div>

          <div className="flex items-center gap-1.5 text-xs text-[#5C5549] dark:text-slate-400">
            <span>{t('أقل', 'Less')}</span>
            <div className="w-3 h-3 rounded-xs bg-[#E8DFC8] border border-[#8A6418]/20 dark:bg-slate-800/80 dark:border-slate-700" />
            <div className="w-3 h-3 rounded-xs bg-[#D6E1F4] border border-[#8FAAD9]/60 dark:bg-[#172848] dark:border-[#2E5499]/40" />
            <div className="w-3 h-3 rounded-xs bg-[#4E74B8] dark:bg-[#2E5499]" />
            <div className="w-3 h-3 rounded-xs bg-[#B6903B]" />
            <div className="w-3 h-3 rounded-xs bg-[#D9B45A]" />
            <span>{t('أكثر', 'More')}</span>
          </div>
        </div>

        <div className="overflow-x-auto pb-2">
          <div className="inline-grid grid-flow-col grid-rows-7 gap-1 min-w-[700px]">
            {heatmapData.map((day, idx) => (
              <button
                key={idx}
                type="button"
                onMouseEnter={() => setHoveredDay(day)}
                onMouseLeave={() => setHoveredDay(null)}
                onFocus={() => setHoveredDay(day)}
                onBlur={() => setHoveredDay(null)}
                aria-label={t(
                  `${day.date}: ${day.ayahCount} آية (${day.minutes} دقيقة)`,
                  `${day.date}: ${day.ayahCount} Ayahs (${day.minutes} min)`
                )}
                className={`w-3 h-3 rounded-xs border transition-transform hover:scale-125 focus-visible:scale-125 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A] cursor-pointer ${getCellColor(
                  day.intensity
                )}`}
              />
            ))}
          </div>
        </div>

        <div className="mt-3 text-xs text-[#5C5549] dark:text-slate-400 h-5 flex items-center tabular-nums">
          {hoveredDay ? (
            <span className="text-[#8A6418] dark:text-[#D9B45A] font-medium">
              {t(
                `${hoveredDay.date}: قرأت ${hoveredDay.ayahCount} آية كريمة (${hoveredDay.minutes} دقيقة)`,
                `${hoveredDay.date}: Read ${hoveredDay.ayahCount} Ayahs (${hoveredDay.minutes} min)`
              )}
            </span>
          ) : (
            <span>
              {t(
                'مرر المؤشر فوق المربعات لعرض نشاطك المسجل في ذلك اليوم',
                'Hover over squares to view your recorded activity for that day'
              )}
            </span>
          )}
        </div>
      </div>
    </>
  );
};
