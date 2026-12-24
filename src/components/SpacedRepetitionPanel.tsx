import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  CalendarClock,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Play,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import { formatLocalizedDigits, useLanguage } from '../utils/i18n';
import { SrsRating, SrsRecord } from '../utils/memorizationHelpers';
import {
  SrsSurahGroup,
  buildGlobalSrsSchedule,
  computeLadderIntervalDays,
  formatIntervalLabel,
  formatRelativeReviewLabel,
} from '../utils/spacedRepetition';

export type ReviewFilterMode = 'all' | 'due' | 'overdue' | 'upcoming' | 'mastered';

interface SpacedRepetitionPanelProps {
  srsMap: Record<string, SrsRecord>;
  currentSurahNumber: number;
  currentSurahName: string;
  onRateAyah: (surahNumber: number, ayahNumber: number, rating: SrsRating) => void;
  onSnoozeAyah: (surahNumber: number, ayahNumber: number, days: number) => void;
  onRemoveAyah: (surahNumber: number, ayahNumber: number) => void;
  onStartSurahReview: (surahNumber: number, startAyah: number, onlyDue: boolean) => void;
  onBackToRecite: () => void;
}

export const SpacedRepetitionPanel: React.FC<SpacedRepetitionPanelProps> = ({
  srsMap,
  currentSurahNumber,
  currentSurahName,
  onRateAyah,
  onSnoozeAyah,
  onRemoveAyah,
  onStartSurahReview,
  onBackToRecite,
}) => {
  const { lang, t } = useLanguage();
  const [filterMode, setFilterMode] = useState<ReviewFilterMode>('all');
  const [expandedSurah, setExpandedSurah] = useState<number | null>(null);

  const schedule = useMemo(() => buildGlobalSrsSchedule(srsMap), [srsMap]);
  const maxForecastCount = useMemo(
    () => Math.max(1, ...schedule.forecast.map((d) => d.count)),
    [schedule.forecast]
  );

  const filteredGroups = useMemo<SrsSurahGroup[]>(() => {
    if (filterMode === 'all') return schedule.groups;
    return schedule.groups
      .map((group) => {
        const items = group.items.filter((item) => {
          if (filterMode === 'due') return item.bucket === 'overdue' || item.bucket === 'due-today';
          if (filterMode === 'overdue') return item.bucket === 'overdue';
          if (filterMode === 'upcoming') return item.bucket === 'upcoming';
          return item.record.status === 'mastered';
        });
        if (items.length === 0) return null;
        return { ...group, items };
      })
      .filter((g): g is SrsSurahGroup => Boolean(g));
  }, [schedule.groups, filterMode]);

  const filterOptions: Array<{ id: ReviewFilterMode; label: string; count: number }> = [
    { id: 'all', label: t('الكل', 'All'), count: schedule.totalTracked },
    { id: 'due', label: t('مستحقة الآن', 'Due Now'), count: schedule.dueNowTotal },
    { id: 'overdue', label: t('متأخرة', 'Overdue'), count: schedule.overdueCount },
    { id: 'upcoming', label: t('خلال ٧ أيام', 'Next 7d'), count: schedule.upcomingWeekCount },
    { id: 'mastered', label: t('متقنة', 'Mastered'), count: schedule.masteredCount },
  ];

  if (schedule.totalTracked === 0) {
    return (
      <div className="p-6 sm:p-10 flex-1 flex flex-col items-center justify-center text-center space-y-4 bg-[#FBF7EE] dark:bg-[#0d121a]">
        <div className="w-12 h-12 rounded-2xl bg-[#1F3A6E]/10 dark:bg-[#D9B45A]/15 text-[#1F3A6E] dark:text-[#D9B45A] flex items-center justify-center">
          <CalendarClock className="w-6 h-6" />
        </div>
        <div className="max-w-md space-y-1.5">
          <h3 className="text-base sm:text-lg font-bold text-[#1B1A17] dark:text-[#F6EFDD] font-kufi">
            {t('جدول المراجعة الذكي جاهز', 'Your smart review plan is ready')}
          </h3>
          <p className="text-xs sm:text-sm text-[#5C5549] dark:text-slate-300 leading-relaxed">
            {t(
              'عندما تقيّم حفظ أي آية أثناء التسميع (تحتاج مراجعة، جيد، متقن)، ستظهر هنا تلقائياً بجدول متباعد يتمدد تدريجياً: يوم ثم ٣ أيام ثم أسبوع ثم أسبوعين ثم شهر.',
              'Whenever you rate an Ayah during recitation, it is scheduled automatically with expanding intervals: 1, 3, 7, 14, and 30 days.'
            )}
          </p>
        </div>
        <button
          type="button"
          onClick={onBackToRecite}
          className="min-h-[42px] px-5 py-2 rounded-xl bg-[#1F3A6E] hover:bg-[#2E5499] text-[#F6EFDD] text-xs font-bold flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
        >
          <Play className="w-3.5 h-3.5" />
          <span>
            {t(`ابدأ تسميع سورة ${currentSurahName}`, `Start reciting ${currentSurahName}`)}
          </span>
        </button>
      </div>
    );
  }

  return (
    <div className="p-4 sm:p-6 flex-1 overflow-y-auto space-y-6 bg-[#FBF7EE] dark:bg-[#0d121a]">
      {/* Top Overview Strip + 7-Day Forecast */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* Metrics */}
        <div className="lg:col-span-7 grid grid-cols-2 sm:grid-cols-4 gap-3">
          {[
            {
              label: t('مستحقة الآن', 'Due Now'),
              value: schedule.dueNowTotal,
              hint:
                schedule.overdueCount > 0
                  ? t(
                      `${formatLocalizedDigits(schedule.overdueCount, lang)} متأخرة`,
                      `${schedule.overdueCount} overdue`
                    )
                  : t('لا توجد متأخرات', 'No overdue'),
              tone:
                schedule.dueNowTotal > 0
                  ? 'text-[#8A6418] dark:text-[#D9B45A]'
                  : 'text-emerald-700 dark:text-emerald-400',
            },
            {
              label: t('خلال ٧ أيام', 'Next 7 Days'),
              value: schedule.upcomingWeekCount,
              hint: t('مجدولة قريباً', 'Scheduled soon'),
              tone: 'text-[#1F3A6E] dark:text-[#93B4EB]',
            },
            {
              label: t('آيات متقنة', 'Mastered'),
              value: schedule.masteredCount,
              hint: t('حفظ راسخ', 'Strong retention'),
              tone: 'text-emerald-700 dark:text-emerald-400',
            },
            {
              label: t('إجمالي المتابع', 'Total Tracked'),
              value: schedule.totalTracked,
              hint: t(
                `${formatLocalizedDigits(schedule.groups.length, lang)} سورة`,
                `${schedule.groups.length} Surahs`
              ),
              tone: 'text-[#1B1A17] dark:text-[#F6EFDD]',
            },
          ].map((stat) => (
            <div
              key={stat.label}
              className="rounded-xl bg-white dark:bg-[#141c28] border border-[#D9B45A]/20 dark:border-slate-800 p-3.5 flex flex-col justify-between gap-1.5"
            >
              <span className="text-[11px] font-medium text-[#5C5549] dark:text-slate-400">
                {stat.label}
              </span>
              <span className={`text-2xl font-bold tabular-nums leading-none ${stat.tone}`}>
                {formatLocalizedDigits(stat.value, lang)}
              </span>
              <span className="text-[11px] text-[#6B6251] dark:text-slate-400 tabular-nums">
                {stat.hint}
              </span>
            </div>
          ))}
        </div>

        {/* 7-Day Load Forecast */}
        <div className="lg:col-span-5 rounded-xl bg-white dark:bg-[#141c28] border border-[#D9B45A]/20 dark:border-slate-800 p-3.5 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-xs font-bold text-[#1B1A17] dark:text-[#F6EFDD]">
              {t('توزيع المراجعة خلال ٧ أيام', '7-day review load')}
            </h3>
            <span className="text-[11px] text-[#5C5549] dark:text-slate-400 tabular-nums">
              {t('سلم التكرار: ١ · ٣ · ٧ · ١٤ · ٣٠ يوماً', 'Ladder: 1 · 3 · 7 · 14 · 30d')}
            </span>
          </div>

          <div
            className="grid grid-cols-7 gap-2 items-end h-20"
            role="img"
            aria-label={t(
              'مخطط يوضح عدد الآيات المستحقة للمراجعة في كل يوم خلال السبعة أيام القادمة',
              'Bar chart showing scheduled Ayahs due each day over the next seven days'
            )}
          >
            {schedule.forecast.map((day) => {
              const heightPct = day.count > 0 ? Math.max(18, Math.round((day.count / maxForecastCount) * 100)) : 8;
              return (
                <div
                  key={day.dateIso}
                  className="flex flex-col items-center justify-end gap-1 h-full"
                  title={`${lang === 'en' ? day.labelEn : day.labelAr}: ${day.count}`}
                >
                  <span className="text-[10px] font-semibold tabular-nums text-[#5C5549] dark:text-slate-300 leading-none">
                    {formatLocalizedDigits(day.count, lang)}
                  </span>
                  <div className="w-full flex-1 flex items-end justify-center">
                    <div
                      style={{ height: `${heightPct}%` }}
                      className={`w-full max-w-[26px] rounded-t-md transition-colors ${
                        day.count === 0
                          ? 'bg-[#EFE6D1] dark:bg-slate-800'
                          : day.isToday
                          ? 'bg-[#D9B45A]'
                          : 'bg-[#1F3A6E] dark:bg-[#4A72B8]'
                      }`}
                    />
                  </div>
                  <span
                    className={`text-[10px] truncate max-w-full ${
                      day.isToday
                        ? 'font-bold text-[#8A6418] dark:text-[#D9B45A]'
                        : 'text-[#6B6251] dark:text-slate-400'
                    }`}
                  >
                    {lang === 'en' ? day.labelEn : day.labelAr}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#D9B45A]/20 dark:border-slate-800 pb-3">
        <div
          className="flex flex-wrap items-center gap-1 p-1 rounded-xl bg-[#EFE6D1]/70 dark:bg-slate-900"
          role="group"
          aria-label={t('تصفية جدول المراجعة', 'Filter review schedule')}
        >
          {filterOptions.map((opt) => {
            const active = filterMode === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                aria-pressed={active}
                onClick={() => setFilterMode(opt.id)}
                className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer tabular-nums focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A] ${
                  active
                    ? 'bg-white dark:bg-[#1F3A6E] text-[#1B1A17] dark:text-[#F6EFDD] shadow-sm'
                    : 'text-[#5C5549] dark:text-slate-300 hover:text-[#1B1A17] dark:hover:text-white'
                }`}
              >
                {opt.label} ({formatLocalizedDigits(opt.count, lang)})
              </button>
            );
          })}
        </div>

        {schedule.nextDueSurah && (
          <button
            type="button"
            onClick={() =>
              onStartSurahReview(
                schedule.nextDueSurah!.surahNumber,
                schedule.nextDueSurah!.firstDueAyah,
                true
              )
            }
            className="min-h-[40px] px-4 py-2 rounded-xl bg-[#D9B45A] hover:bg-[#e3be69] text-[#1B1A17] text-xs font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1F3A6E]"
          >
            <Play className="w-3.5 h-3.5" />
            <span>
              {t(
                `ابدأ مراجعة ${schedule.nextDueSurah.surahNameAr}`,
                `Review ${schedule.nextDueSurah.surahNameEn}`
              )}
            </span>
          </button>
        )}
      </div>

      {/* Surah Schedule List */}
      {filteredGroups.length === 0 ? (
        <div className="py-10 text-center text-xs sm:text-sm text-[#5C5549] dark:text-slate-400">
          {filterMode === 'due'
            ? t('أحسنت، لا توجد آيات مستحقة للمراجعة اليوم.', 'Well done, no Ayahs are due right now.')
            : t('لا توجد آيات مطابقة لهذا التصنيف حالياً.', 'No Ayahs match this filter right now.')}
        </div>
      ) : (
        <div className="divide-y divide-[#D9B45A]/20 dark:divide-slate-800 border-t border-b border-[#D9B45A]/20 dark:border-slate-800">
          {filteredGroups.map((group) => {
            const isExpanded = expandedSurah === group.surahNumber;
            const isCurrent = group.surahNumber === currentSurahNumber;
            const displaySurah = lang === 'en' ? group.surahNameEn : group.surahNameAr;
            const hasDue = group.dueNowCount > 0;

            return (
              <div key={group.surahNumber} className="py-3.5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex items-center gap-2">
                      <h4 className="text-sm sm:text-base font-bold text-[#1B1A17] dark:text-[#F6EFDD] font-kufi">
                        {lang === 'en' ? displaySurah : `سورة ${displaySurah}`}
                      </h4>
                      {isCurrent && (
                        <span className="text-[11px] font-medium text-[#1F3A6E] dark:text-[#93B4EB]">
                          · {t('السورة الحالية', 'Current')}
                        </span>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#5C5549] dark:text-slate-400 tabular-nums">
                      <span>
                        {group.minAyah === group.maxAyah
                          ? t(
                              `آية ${formatLocalizedDigits(group.minAyah, lang)}`,
                              `Ayah ${group.minAyah}`
                            )
                          : t(
                              `الآيات ${formatLocalizedDigits(group.minAyah, lang)}–${formatLocalizedDigits(group.maxAyah, lang)}`,
                              `Ayahs ${group.minAyah}–${group.maxAyah}`
                            )}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>
                        {t(
                          `${formatLocalizedDigits(group.masteredCount, lang)} متقنة من ${formatLocalizedDigits(group.totalTracked, lang)}`,
                          `${group.masteredCount} of ${group.totalTracked} mastered`
                        )}
                      </span>
                      <span aria-hidden="true">·</span>
                      {group.overdueCount > 0 ? (
                        <span className="inline-flex items-center gap-1 font-semibold text-rose-700 dark:text-rose-400">
                          <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                          {t(
                            `${formatLocalizedDigits(group.overdueCount, lang)} متأخرة`,
                            `${group.overdueCount} overdue`
                          )}
                        </span>
                      ) : group.dueTodayCount > 0 ? (
                        <span className="inline-flex items-center gap-1 font-semibold text-[#8A6418] dark:text-[#D9B45A]">
                          <Clock className="w-3.5 h-3.5 shrink-0" />
                          {t(
                            `${formatLocalizedDigits(group.dueTodayCount, lang)} مستحقة اليوم`,
                            `${group.dueTodayCount} due today`
                          )}
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400">
                          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                          {t('مكتملة لليوم', 'Up to date')}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() =>
                        onStartSurahReview(
                          group.surahNumber,
                          hasDue ? group.firstDueAyah : group.minAyah,
                          hasDue
                        )
                      }
                      className={`min-h-[40px] px-3.5 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A] ${
                        hasDue
                          ? 'bg-[#1F3A6E] hover:bg-[#2E5499] text-[#F6EFDD]'
                          : 'bg-white dark:bg-[#141c28] hover:bg-[#EFE6D1] dark:hover:bg-slate-800 border border-[#D9B45A]/30 dark:border-slate-700 text-[#1B1A17] dark:text-[#F6EFDD]'
                      }`}
                    >
                      {hasDue ? t('راجع الآن', 'Review Now') : t('تسميع السورة', 'Practice')}
                    </button>

                    <button
                      type="button"
                      aria-expanded={isExpanded}
                      onClick={() =>
                        setExpandedSurah((prev) =>
                          prev === group.surahNumber ? null : group.surahNumber
                        )
                      }
                      className="min-h-[40px] px-3 py-1.5 rounded-xl border border-[#D9B45A]/25 dark:border-slate-800 bg-white/70 dark:bg-[#141c28] hover:bg-[#EFE6D1] dark:hover:bg-slate-800 text-xs font-semibold text-[#4B4539] dark:text-slate-200 flex items-center gap-1 whitespace-nowrap shrink-0 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
                    >
                      <span>{t('الآيات', 'Ayahs')}</span>
                      {isExpanded ? (
                        <ChevronUp className="w-3.5 h-3.5" />
                      ) : (
                        <ChevronDown className="w-3.5 h-3.5" />
                      )}
                    </button>
                  </div>
                </div>

                {isExpanded && (
                  <div className="pt-2 ps-2 sm:ps-4 divide-y divide-[#D9B45A]/15 dark:divide-slate-800/80">
                    {group.items.map((item) => {
                      const nextGood = computeLadderIntervalDays(item.record, 'good');
                      const nextMastered = computeLadderIntervalDays(item.record, 'mastered');
                      const relText = formatRelativeReviewLabel(item.daysDelta, lang);

                      return (
                        <div
                          key={item.key}
                          className="py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs"
                        >
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 tabular-nums">
                            <button
                              type="button"
                              onClick={() =>
                                onStartSurahReview(item.surahNumber, item.ayahNumber, false)
                              }
                              className="font-bold text-[#1B1A17] dark:text-[#F6EFDD] hover:text-[#1F3A6E] dark:hover:text-[#D9B45A] underline-offset-2 hover:underline cursor-pointer"
                            >
                              {t(
                                `آية ${formatLocalizedDigits(item.ayahNumber, lang)}`,
                                `Ayah ${item.ayahNumber}`
                              )}
                            </button>
                            <span aria-hidden="true" className="text-[#8A6418]/50">
                              ·
                            </span>
                            <span
                              className={
                                item.bucket === 'overdue'
                                  ? 'text-rose-700 dark:text-rose-400 font-semibold'
                                  : item.bucket === 'due-today'
                                  ? 'text-[#8A6418] dark:text-[#D9B45A] font-semibold'
                                  : 'text-[#5C5549] dark:text-slate-400'
                              }
                            >
                              {relText}
                            </span>
                            <span aria-hidden="true" className="text-[#8A6418]/50">
                              ·
                            </span>
                            <span className="text-[#6B6251] dark:text-slate-400">
                              {t(
                                `الفاصل الحالي: ${formatIntervalLabel(item.record.intervalDays || 1, lang)}`,
                                `Interval: ${formatIntervalLabel(item.record.intervalDays || 1, lang)}`
                              )}
                            </span>
                          </div>

                          <div className="flex flex-wrap items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() =>
                                onRateAyah(item.surahNumber, item.ayahNumber, 'needs-review')
                              }
                              className="min-h-[36px] px-2.5 py-1 rounded-lg border border-rose-500/30 bg-rose-50 dark:bg-rose-950/30 text-rose-700 dark:text-rose-300 font-medium hover:bg-rose-100 dark:hover:bg-rose-950/60 transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
                            >
                              <RotateCcw className="w-3 h-3 inline me-1" />
                              {t('غداً', '1d')}
                            </button>
                            <button
                              type="button"
                              onClick={() => onRateAyah(item.surahNumber, item.ayahNumber, 'good')}
                              className="min-h-[36px] px-2.5 py-1 rounded-lg border border-[#648CD4]/35 bg-[#1F3A6E]/10 dark:bg-[#1F3A6E]/35 text-[#1F3A6E] dark:text-[#93B4EB] font-medium hover:bg-[#1F3A6E]/20 transition-colors cursor-pointer whitespace-nowrap tabular-nums focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
                            >
                              {t(
                                `جيد (${formatLocalizedDigits(nextGood, lang)} ي)`,
                                `Good (${nextGood}d)`
                              )}
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                onRateAyah(item.surahNumber, item.ayahNumber, 'mastered')
                              }
                              className="min-h-[36px] px-2.5 py-1 rounded-lg border border-emerald-500/35 bg-emerald-50 dark:bg-emerald-950/30 text-emerald-800 dark:text-emerald-300 font-medium hover:bg-emerald-100 dark:hover:bg-emerald-950/60 transition-colors cursor-pointer whitespace-nowrap tabular-nums focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
                            >
                              {t(
                                `متقن (${formatLocalizedDigits(nextMastered, lang)} ي)`,
                                `Mastered (${nextMastered}d)`
                              )}
                            </button>
                            <button
                              type="button"
                              onClick={() => onSnoozeAyah(item.surahNumber, item.ayahNumber, 1)}
                              title={t('تأجيل يوم واحد', 'Snooze 1 day')}
                              className="min-h-[36px] px-2.5 py-1 rounded-lg border border-[#D9B45A]/30 dark:border-slate-700 text-[#5C5549] dark:text-slate-300 hover:bg-[#EFE6D1] dark:hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
                            >
                              {t('+يوم', '+1d')}
                            </button>
                            <button
                              type="button"
                              onClick={() => onRemoveAyah(item.surahNumber, item.ayahNumber)}
                              aria-label={t('إزالة من جدول المراجعة', 'Remove from review plan')}
                              className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg text-[#6B6251] dark:text-slate-400 hover:text-rose-700 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
