import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  Award,
  BarChart3,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Download,
  Search,
} from 'lucide-react';
import type { RemoteKidsMember, RemoteVoiceSubmission } from '../data/kidsCircleApiService';
import { SURAHS_LIST, getSurahFullTitle } from '../data/quranMetadata';
import { formatLocalizedDigits, useLanguage } from '../utils/i18n';
import {
  type AnalyticsSortKey,
  type KidAttentionReason,
  type KidPerformanceRow,
  buildCircleAnalyticsReport,
  formatCircleAnalyticsCsv,
  sortAndFilterKidRows,
} from '../utils/circleAnalytics';
import type { KidsCertificateMode } from '../utils/kidsCertificateBuilder';

interface CircleSupervisorAnalyticsProps {
  circleTitle: string;
  circleCode: string;
  kids: RemoteKidsMember[];
  submissions: RemoteVoiceSubmission[];
  selectedKidId: string | null;
  onSelectKid: (kidId: string) => void;
  onIssueCertificate?: (row: KidPerformanceRow, mode: KidsCertificateMode) => void;
}

export const CircleSupervisorAnalytics: React.FC<CircleSupervisorAnalyticsProps> = ({
  circleTitle,
  circleCode,
  kids,
  submissions,
  selectedKidId,
  onSelectKid,
  onIssueCertificate,
}) => {
  const { lang, t } = useLanguage();
  const isEnglish = lang === 'en';
  const [isExpanded, setIsExpanded] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<AnalyticsSortKey>('stars');

  const report = useMemo(
    () => buildCircleAnalyticsReport(kids, submissions),
    [kids, submissions]
  );

  const visibleRows = useMemo(
    () => sortAndFilterKidRows(report.kidRows, searchQuery, sortBy),
    [report.kidRows, searchQuery, sortBy]
  );

  const maxDailyCount = useMemo(
    () => Math.max(1, ...report.weeklyActivity.map((d) => d.submissionsCount)),
    [report.weeklyActivity]
  );

  const maxSurahWeight = useMemo(
    () =>
      Math.max(
        1,
        ...report.topSurahs.map((s) => s.submissionsCount * 2 + s.assignedKidsCount)
      ),
    [report.topSurahs]
  );

  const resolveSurahLabel = (surahNumber: number): string => {
    const meta = SURAHS_LIST.find((x) => x.number === surahNumber);
    return meta
      ? getSurahFullTitle(meta, lang)
      : `${t('سورة', 'Surah')} ${formatLocalizedDigits(surahNumber, lang)}`;
  };

  const handleExportCsv = () => {
    const csvContent = formatCircleAnalyticsCsv(
      circleTitle,
      circleCode,
      visibleRows,
      lang,
      resolveSurahLabel
    );
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `bayan-circle-${circleCode}-analytics.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const fmtNum = (n: number) => formatLocalizedDigits(n, lang);

  const renderAttentionStatus = (reason: KidAttentionReason, daysSinceActive: number) => {
    if (reason === 'pending_review') {
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-800 dark:text-amber-300">
          <Clock className="w-3.5 h-3.5 shrink-0" />
          <span>{t('بانتظار المراجعة', 'Pending review')}</span>
        </span>
      );
    }
    if (reason === 'needs_retry') {
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-rose-700 dark:text-rose-300">
          <AlertCircle className="w-3.5 h-3.5 shrink-0" />
          <span>{t('يحتاج إعادة لطيفة', 'Needs gentle retry')}</span>
        </span>
      );
    }
    if (reason === 'inactive') {
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#6B6251] dark:text-slate-400">
          <AlertCircle className="w-3.5 h-3.5 shrink-0" />
          <span>
            {t(
              `غائب منذ ${fmtNum(daysSinceActive)} يوم`,
              `Inactive ${daysSinceActive}d`
            )}
          </span>
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
        <span>{t('منتظم ومتقن', 'On track')}</span>
      </span>
    );
  };

  const sortOptions: Array<{ id: AnalyticsSortKey; label: string }> = [
    { id: 'stars', label: t('النجوم', 'Stars') },
    { id: 'mastered', label: t('الآيات', 'Ayahs') },
    { id: 'accuracy', label: t('الدقة', 'Accuracy') },
    { id: 'attention', label: t('المتابعة', 'Priority') },
  ];

  return (
    <section
      aria-label={t('لوحة إحصائيات المشرف المتقدمة', 'Supervisor Analytics Dashboard')}
      className="rounded-2xl bg-[#FBF7EE] dark:bg-[#10161f] border border-[#D9B45A]/30 dark:border-slate-800 p-4 sm:p-6 space-y-5"
    >
      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#D9B45A]/20 dark:border-slate-800">
        <div className="space-y-1 min-w-0">
          <div className="flex items-center gap-2 text-[#8A6418] dark:text-[#D9B45A]">
            <BarChart3 className="w-4 h-4 shrink-0" />
            <h3 className="text-base font-bold text-[#1B1A17] dark:text-[#F6EFDD]">
              {t('لوحة إحصائيات الحلقة المتقدمة', 'Advanced Circle Analytics')}
            </h3>
          </div>
          <p className="text-xs text-[#6B6251] dark:text-slate-400 tabular-nums">
            {t(
              `${fmtNum(report.summary.activeKidsLast7Days)} من ${fmtNum(report.summary.totalKids)} طفل نشطون هذا الأسبوع · ${fmtNum(report.attentionCount)} بحاجة لمتابعة`,
              `${report.summary.activeKidsLast7Days} of ${report.summary.totalKids} children active this week · ${report.attentionCount} need follow-up`
            )}
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {report.kidRows.length > 0 && (
            <button
              type="button"
              onClick={handleExportCsv}
              className="min-h-[40px] px-3.5 py-2 rounded-xl bg-white dark:bg-slate-900 hover:bg-[#F3E9D2] dark:hover:bg-slate-800 border border-[#D9B45A]/30 dark:border-slate-700 text-xs font-bold text-[#1B1A17] dark:text-slate-200 flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
            >
              <Download className="w-3.5 h-3.5 text-[#8A6418] dark:text-[#D9B45A]" />
              <span>{t('تصدير CSV', 'Export CSV')}</span>
            </button>
          )}

          <button
            type="button"
            aria-expanded={isExpanded}
            onClick={() => setIsExpanded((v) => !v)}
            className="min-h-[40px] px-3.5 py-2 rounded-xl bg-white dark:bg-slate-900 hover:bg-[#F3E9D2] dark:hover:bg-slate-800 border border-[#D9B45A]/30 dark:border-slate-700 text-xs font-bold text-[#1B1A17] dark:text-slate-200 flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
          >
            {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
            <span>{isExpanded ? t('إخفاء التفاصيل', 'Hide Details') : t('عرض الإحصائيات', 'Show Analytics')}</span>
          </button>
        </div>
      </div>

      {isExpanded && (
        <>
          {/* 4-Column KPI Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="p-3.5 rounded-xl bg-white dark:bg-slate-950/75 border border-[#D9B45A]/20 dark:border-slate-800 space-y-1">
              <div className="text-xs text-[#6B6251] dark:text-slate-400">
                {t('إجمالي الإتقان', 'Total Mastery')}
              </div>
              <div className="text-2xl font-bold text-[#1B1A17] dark:text-[#F6EFDD] tabular-nums">
                {fmtNum(report.summary.totalMasteredAyahs)}
              </div>
              <div className="text-[11px] text-[#6B6251] dark:text-slate-400 tabular-nums">
                {t(
                  `آية متقنة · ${fmtNum(report.summary.totalStars)} نجمة · ${fmtNum(report.summary.totalCompletedSurahs)} سورة`,
                  `ayahs · ${report.summary.totalStars} stars · ${report.summary.totalCompletedSurahs} surahs`
                )}
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-white dark:bg-slate-950/75 border border-[#D9B45A]/20 dark:border-slate-800 space-y-1">
              <div className="text-xs text-[#6B6251] dark:text-slate-400">
                {t('نسبة الاعتماد', 'Approval Rate')}
              </div>
              <div className="text-2xl font-bold text-[#1B1A17] dark:text-[#F6EFDD] tabular-nums">
                {report.summary.approvalRatePercent !== null
                  ? t(`${fmtNum(report.summary.approvalRatePercent)}٪`, `${report.summary.approvalRatePercent}%`)
                  : '—'}
              </div>
              <div className="text-[11px] text-[#6B6251] dark:text-slate-400 tabular-nums">
                {t(
                  `${fmtNum(report.summary.approvedCount)} معتمد · ${fmtNum(report.summary.retryCount)} إعادة`,
                  `${report.summary.approvedCount} approved · ${report.summary.retryCount} retry`
                )}
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-white dark:bg-slate-950/75 border border-[#D9B45A]/20 dark:border-slate-800 space-y-1">
              <div className="text-xs text-[#6B6251] dark:text-slate-400">
                {t('متوسط الدقة الآلية', 'Avg Auto Accuracy')}
              </div>
              <div className="text-2xl font-bold text-[#1B1A17] dark:text-[#F6EFDD] tabular-nums">
                {report.summary.avgAutoAccuracyPercent !== null
                  ? t(`${fmtNum(report.summary.avgAutoAccuracyPercent)}٪`, `${report.summary.avgAutoAccuracyPercent}%`)
                  : '—'}
              </div>
              <div className="text-[11px] text-[#6B6251] dark:text-slate-400 tabular-nums">
                {report.summary.evaluatedCount > 0
                  ? t(
                      `بناءً على ${fmtNum(report.summary.evaluatedCount)} تلاوة محللة`,
                      `Across ${report.summary.evaluatedCount} analyzed clips`
                    )
                  : t('بانتظار تحليل تلاوات صوتية', 'Awaiting analyzed clips')}
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-white dark:bg-slate-950/75 border border-[#D9B45A]/20 dark:border-slate-800 space-y-1">
              <div className="text-xs text-[#6B6251] dark:text-slate-400">
                {t('صندوق التسميع', 'Recitation Volume')}
              </div>
              <div className="text-2xl font-bold text-[#1B1A17] dark:text-[#F6EFDD] tabular-nums">
                {fmtNum(report.summary.totalSubmissions)}
              </div>
              <div className="text-[11px] text-[#6B6251] dark:text-slate-400 tabular-nums">
                {t(
                  `${fmtNum(report.summary.pendingCount)} بانتظار المراجعة · ${fmtNum(report.summary.totalRecitedMinutes)} د`,
                  `${report.summary.pendingCount} pending · ${report.summary.totalRecitedMinutes}m`
                )}
              </div>
            </div>
          </div>

          {/* 2-Column Analytical Visuals */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-stretch">
            {/* Weekly 7-Day Activity Bar Chart */}
            <div className="p-4 rounded-xl bg-white dark:bg-slate-950/75 border border-[#D9B45A]/20 dark:border-slate-800 flex flex-col justify-between gap-4">
              <div className="flex items-center justify-between gap-2">
                <h4 className="text-sm font-bold text-[#1B1A17] dark:text-[#F6EFDD]">
                  {t('نشاط التلاوات (آخر ٧ أيام)', 'Recitation Activity (Last 7 Days)')}
                </h4>
                <span className="text-[11px] text-[#6B6251] dark:text-slate-400 tabular-nums">
                  {t(
                    `${fmtNum(report.summary.totalSubmissions)} تسجيلاً`,
                    `${report.summary.totalSubmissions} total`
                  )}
                </span>
              </div>

              {report.summary.totalSubmissions === 0 ? (
                <div className="flex-1 min-h-[128px] flex items-center justify-center text-center text-xs text-[#6B6251] dark:text-slate-400 px-4">
                  {t(
                    'ستظهر أعمدة النشاط اليومي هنا تلقائياً فور إرسال أول تسميع صوتي من أجهزة الأطفال.',
                    'Daily activity bars will appear here automatically once children send their first voice recordings.'
                  )}
                </div>
              ) : (
                <div
                  className="grid grid-cols-7 gap-2 items-end h-[132px] pt-4"
                  role="img"
                  aria-label={t('رسم بياني لنشاط التلاوات خلال سبعة أيام', '7-day recitation activity chart')}
                >
                  {report.weeklyActivity.map((day) => {
                    const heightPct =
                      day.submissionsCount > 0
                        ? Math.max(18, Math.round((day.submissionsCount / maxDailyCount) * 100))
                        : 6;
                    const approvedPct =
                      day.submissionsCount > 0
                        ? Math.round((day.approvedCount / day.submissionsCount) * 100)
                        : 0;
                    return (
                      <div
                        key={day.dateKey}
                        className="flex flex-col items-center justify-end gap-1.5 h-full"
                        title={`${day.dateKey}: ${day.submissionsCount}`}
                      >
                        <span className="text-[11px] font-semibold text-[#6B6251] dark:text-slate-300 tabular-nums">
                          {day.submissionsCount > 0 ? fmtNum(day.submissionsCount) : ''}
                        </span>
                        <div className="w-full max-w-[34px] flex-1 flex items-end">
                          <div
                            className={`w-full rounded-t-md overflow-hidden flex flex-col justify-end transition-all ${
                              day.submissionsCount > 0
                                ? 'bg-[#1F3A6E]/25 dark:bg-slate-800 border border-[#D9B45A]/40'
                                : 'bg-[#E5DCC5]/50 dark:bg-slate-900'
                            }`}
                            style={{ height: `${heightPct}%` }}
                          >
                            {day.approvedCount > 0 && (
                              <div
                                className="w-full bg-emerald-600 dark:bg-emerald-500"
                                style={{ height: `${approvedPct}%` }}
                              />
                            )}
                          </div>
                        </div>
                        <span className="text-[10px] text-[#6B6251] dark:text-slate-400 whitespace-nowrap">
                          {isEnglish ? day.labelEn : day.labelAr}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}

              <div className="flex items-center justify-between text-[11px] text-[#6B6251] dark:text-slate-400 pt-2 border-t border-[#D9B45A]/15 dark:border-slate-800/80">
                <span>{t('الأخضر: تلاوات معتمدة', 'Green: approved recitations')}</span>
                <span className="tabular-nums">
                  {t(
                    `المجموع الزمني: ${fmtNum(report.summary.totalRecitedMinutes)} دقيقة`,
                    `Total audio: ${report.summary.totalRecitedMinutes} min`
                  )}
                </span>
              </div>
            </div>

            {/* Most Practiced Surahs Breakdown */}
            <div className="p-4 rounded-xl bg-white dark:bg-slate-950/75 border border-[#D9B45A]/20 dark:border-slate-800 flex flex-col justify-between gap-3">
              <div className="flex items-center justify-between gap-2">
                <h4 className="text-sm font-bold text-[#1B1A17] dark:text-[#F6EFDD]">
                  {t('السور الأكثر حفظاً وتسميعاً', 'Most Active Surahs')}
                </h4>
                <span className="text-[11px] text-[#6B6251] dark:text-slate-400 tabular-nums">
                  {t(
                    `أعلى ${fmtNum(report.topSurahs.length)} سور`,
                    `Top ${report.topSurahs.length}`
                  )}
                </span>
              </div>

              {report.topSurahs.length === 0 ? (
                <div className="flex-1 min-h-[128px] flex items-center justify-center text-center text-xs text-[#6B6251] dark:text-slate-400 px-4">
                  {t(
                    'ستظهر هنا السور التي يركز عليها أطفال الحلقة فور انضمامهم أو تحديد أورادهم.',
                    'Surahs focused on by your circle will appear here once children join.'
                  )}
                </div>
              ) : (
                <div className="space-y-3 my-auto">
                  {report.topSurahs.map((s) => {
                    const weight = s.submissionsCount * 2 + s.assignedKidsCount;
                    const barPct = Math.max(12, Math.round((weight / maxSurahWeight) * 100));
                    return (
                      <div key={s.surahNumber} className="space-y-1">
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="font-bold text-[#1B1A17] dark:text-[#F6EFDD] truncate">
                            {resolveSurahLabel(s.surahNumber)}
                          </span>
                          <span className="text-[11px] text-[#6B6251] dark:text-slate-400 tabular-nums shrink-0">
                            {t(
                              `${fmtNum(s.submissionsCount)} تسميع · ${fmtNum(s.assignedKidsCount)} ورد نشط`,
                              `${s.submissionsCount} clips · ${s.assignedKidsCount} assigned`
                            )}
                          </span>
                        </div>
                        <div className="h-2 rounded-full bg-[#E5DCC5]/60 dark:bg-slate-900 overflow-hidden">
                          <div
                            className="h-full rounded-full bg-[#D9B45A]"
                            style={{ width: `${barPct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              <div className="text-[11px] text-[#6B6251] dark:text-slate-400 pt-2 border-t border-[#D9B45A]/15 dark:border-slate-800/80">
                {t(
                  'مرتبة حسب عدد التسجيلات الواردة والأوراد المعينة للأطفال.',
                  'Ranked by submitted recitations and active child Wird assignments.'
                )}
              </div>
            </div>
          </div>

          {/* Per-Child Performance Ledger Table */}
          <div className="rounded-xl bg-white dark:bg-slate-950/75 border border-[#D9B45A]/20 dark:border-slate-800 overflow-hidden">
            <div className="p-3.5 sm:p-4 border-b border-[#D9B45A]/20 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="relative flex-1 max-w-xs">
                <Search className="w-3.5 h-3.5 text-[#6B6251] dark:text-slate-400 absolute top-1/2 -translate-y-1/2 start-3 pointer-events-none" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={t('ابحث باسم الطفل...', 'Search child by name...')}
                  aria-label={t('البحث في إحصائيات الأطفال', 'Search children analytics')}
                  className="w-full min-h-[40px] ps-9 pe-3 rounded-lg bg-[#FBF7EE] dark:bg-slate-900 border border-[#D9B45A]/25 dark:border-slate-800 text-xs text-[#1B1A17] dark:text-[#F6EFDD] focus:border-[#D9B45A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
                />
              </div>

              <div
                className="flex flex-wrap items-center gap-1 p-1 rounded-lg bg-[#FBF7EE] dark:bg-slate-900 border border-[#D9B45A]/20 dark:border-slate-800"
                role="group"
                aria-label={t('ترتيب جدول الإحصائيات', 'Sort analytics table')}
              >
                {sortOptions.map((opt) => {
                  const active = sortBy === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setSortBy(opt.id)}
                      className={`min-h-[34px] px-2.5 py-1 rounded-md text-[11px] font-bold whitespace-nowrap shrink-0 cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A] ${
                        active
                          ? 'bg-[#1F3A6E] text-[#F6EFDD]'
                          : 'text-[#6B6251] dark:text-slate-400 hover:text-[#1B1A17] dark:hover:text-white'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {report.kidRows.length === 0 ? (
              <div className="p-6 text-center text-xs text-[#6B6251] dark:text-slate-400">
                {t(
                  'لا يوجد أطفال مسجلون في هذه الحلقة بعد. شارك كود الحلقة ليبدأ سجل الأداء بالامتلاء.',
                  'No children enrolled yet. Share the circle code to populate this performance ledger.'
                )}
              </div>
            ) : visibleRows.length === 0 ? (
              <div className="p-6 text-center space-y-2">
                <p className="text-xs text-[#6B6251] dark:text-slate-400">
                  {t('لم يتم العثور على طفل يطابق بحثك.', 'No child matches your search.')}
                </p>
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="min-h-[36px] px-3 py-1.5 rounded-lg bg-[#F3E9D2] dark:bg-slate-800 text-xs font-bold text-[#1B1A17] dark:text-slate-200 cursor-pointer"
                >
                  {t('مسح البحث', 'Clear Search')}
                </button>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-[#D9B45A]/20 dark:border-slate-800 bg-[#FBF7EE]/60 dark:bg-slate-900/50 text-[#6B6251] dark:text-slate-400">
                      <th className="text-start font-bold py-2.5 px-3.5 whitespace-nowrap">
                        {t('الطفل', 'Child')}
                      </th>
                      <th className="text-end font-bold py-2.5 px-3 whitespace-nowrap">
                        {t('النجوم', 'Stars')}
                      </th>
                      <th className="text-end font-bold py-2.5 px-3 whitespace-nowrap">
                        {t('المتقنة', 'Mastered')}
                      </th>
                      <th className="text-end font-bold py-2.5 px-3 whitespace-nowrap">
                        {t('التلاوات', 'Clips')}
                      </th>
                      <th className="text-end font-bold py-2.5 px-3 whitespace-nowrap">
                        {t('الدقة الآلية', 'Auto Acc.')}
                      </th>
                      <th className="text-start font-bold py-2.5 px-3 whitespace-nowrap">
                        {t('الورد الحالي', 'Current Wird')}
                      </th>
                      <th className="text-start font-bold py-2.5 px-3 whitespace-nowrap">
                        {t('حالة المتابعة', 'Follow-up')}
                      </th>
                      {onIssueCertificate && (
                        <th className="text-end font-bold py-2.5 px-3 whitespace-nowrap">
                          {t('الشهادة', 'Share')}
                        </th>
                      )}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#D9B45A]/15 dark:divide-slate-800/70">
                    {visibleRows.map((row) => {
                      const isSelected = row.kidId === selectedKidId;
                      return (
                        <tr
                          key={row.kidId}
                          onClick={() => onSelectKid(row.kidId)}
                          className={`h-[44px] cursor-pointer transition-colors ${
                            isSelected
                              ? 'bg-[#1F3A6E]/10 dark:bg-[#1F3A6E]/35'
                              : 'hover:bg-[#FBF7EE] dark:hover:bg-slate-900/70'
                          }`}
                        >
                          <td className="py-2 px-3.5 font-bold text-[#1B1A17] dark:text-[#F6EFDD] whitespace-nowrap">
                            {row.name === 'بطل القرآن' ? t('بطل القرآن', "Qur'an Champion") : row.name}
                          </td>
                          <td className="py-2 px-3 text-end tabular-nums font-semibold text-[#8A6418] dark:text-[#D9B45A] whitespace-nowrap">
                            {fmtNum(row.stars)}
                          </td>
                          <td className="py-2 px-3 text-end tabular-nums text-[#1B1A17] dark:text-slate-200 whitespace-nowrap">
                            {fmtNum(row.masteredCount)}
                          </td>
                          <td className="py-2 px-3 text-end tabular-nums text-[#6B6251] dark:text-slate-300 whitespace-nowrap">
                            {t(
                              `${fmtNum(row.approvedCount)}/${fmtNum(row.submissionsCount)}`,
                              `${row.approvedCount}/${row.submissionsCount}`
                            )}
                          </td>
                          <td className="py-2 px-3 text-end tabular-nums text-[#1B1A17] dark:text-slate-200 whitespace-nowrap">
                            {row.avgAutoAccuracyPercent !== null
                              ? t(
                                  `${fmtNum(row.avgAutoAccuracyPercent)}٪`,
                                  `${row.avgAutoAccuracyPercent}%`
                                )
                              : '—'}
                          </td>
                          <td className="py-2 px-3 text-[#6B6251] dark:text-slate-300 whitespace-nowrap tabular-nums">
                            {`${resolveSurahLabel(row.dailyWird.surahNumber)} (${fmtNum(row.dailyWird.startAyah)}–${fmtNum(row.dailyWird.endAyah)})`}
                          </td>
                          <td className="py-2 px-3 whitespace-nowrap">
                            {renderAttentionStatus(row.attentionReason, row.daysSinceActive)}
                          </td>
                          {onIssueCertificate && (
                            <td className="py-2 px-3 text-end whitespace-nowrap">
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onIssueCertificate(row, 'certificate');
                                }}
                                aria-label={t(
                                  `إصدار شهادة أو تقرير لـ ${row.name}`,
                                  `Issue certificate or report for ${row.name}`
                                )}
                                className="min-h-[34px] px-2.5 py-1 rounded-lg bg-[#FBF7EE] dark:bg-slate-900 hover:bg-[#F3E9D2] dark:hover:bg-slate-800 border border-[#D9B45A]/30 dark:border-slate-700 text-[11px] font-bold text-[#8A6418] dark:text-[#D9B45A] inline-flex items-center gap-1 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
                              >
                                <Award className="w-3.5 h-3.5 shrink-0" />
                                <span>{t('شهادة', 'Card')}</span>
                              </button>
                            </td>
                          )}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}
    </section>
  );
};
