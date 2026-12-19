import type { RemoteKidsMember, RemoteVoiceSubmission } from '../data/kidsCircleApiService';

export type KidAttentionReason =
  | 'pending_review'
  | 'needs_retry'
  | 'inactive'
  | 'on_track';

export type AnalyticsSortKey = 'stars' | 'mastered' | 'accuracy' | 'attention';

export interface CircleSummaryMetrics {
  totalKids: number;
  activeKidsLast7Days: number;
  totalStars: number;
  totalMasteredAyahs: number;
  totalCompletedSurahs: number;
  totalSubmissions: number;
  pendingCount: number;
  approvedCount: number;
  retryCount: number;
  approvalRatePercent: number | null;
  evaluatedCount: number;
  avgAutoAccuracyPercent: number | null;
  totalRecitedSeconds: number;
  totalRecitedMinutes: number;
}

export interface DailyActivityBucket {
  dateKey: string;
  labelAr: string;
  labelEn: string;
  submissionsCount: number;
  approvedCount: number;
  pendingCount: number;
}

export interface SurahFocusMetric {
  surahNumber: number;
  submissionsCount: number;
  approvedCount: number;
  assignedKidsCount: number;
}

export interface KidPerformanceRow {
  kidId: string;
  name: string;
  avatarId: RemoteKidsMember['avatarId'];
  stars: number;
  masteredCount: number;
  completedSurahsCount: number;
  submissionsCount: number;
  pendingCount: number;
  approvedCount: number;
  retryCount: number;
  evaluatedCount: number;
  avgAutoAccuracyPercent: number | null;
  totalRecitedSeconds: number;
  dailyWird: RemoteKidsMember['dailyWird'];
  lastActivityIso: string;
  daysSinceActive: number;
  attentionReason: KidAttentionReason;
  needsAttention: boolean;
}

export interface CircleAnalyticsReport {
  summary: CircleSummaryMetrics;
  weeklyActivity: DailyActivityBucket[];
  topSurahs: SurahFocusMetric[];
  kidRows: KidPerformanceRow[];
  attentionCount: number;
}

const DAY_MS = 24 * 60 * 60 * 1000;

function toUtcDateKey(ms: number): string {
  const d = new Date(ms);
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function parseIsoMs(iso: string | undefined): number | null {
  if (!iso || typeof iso !== 'string') return null;
  const t = Date.parse(iso);
  return Number.isFinite(t) ? t : null;
}

function formatDayLabels(ms: number): { labelAr: string; labelEn: string } {
  const d = new Date(ms);
  const weekday = d.getUTCDay();
  const arNames = ['أحد', 'إثنين', 'ثلاثاء', 'أربعاء', 'خميس', 'جمعة', 'سبت'];
  const enNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  return {
    labelAr: arNames[weekday] || '',
    labelEn: enNames[weekday] || '',
  };
}

export function buildCircleAnalyticsReport(
  kids: RemoteKidsMember[],
  submissions: RemoteVoiceSubmission[],
  nowMs = Date.now()
): CircleAnalyticsReport {
  const totalKids = kids.length;
  let totalStars = 0;
  let totalMasteredAyahs = 0;
  let totalCompletedSurahs = 0;

  const subsByKid = new Map<string, RemoteVoiceSubmission[]>();
  for (const sub of submissions) {
    const arr = subsByKid.get(sub.kidId);
    if (arr) {
      arr.push(sub);
    } else {
      subsByKid.set(sub.kidId, [sub]);
    }
  }

  let pendingCount = 0;
  let approvedCount = 0;
  let retryCount = 0;
  let evaluatedCount = 0;
  let accuracySum = 0;
  let totalRecitedSeconds = 0;

  for (const sub of submissions) {
    if (sub.status === 'approved') approvedCount += 1;
    else if (sub.status === 'retry') retryCount += 1;
    else pendingCount += 1;

    totalRecitedSeconds += Math.max(0, Number(sub.durationSec) || 0);

    if (
      sub.autoEvaluation &&
      sub.autoEvaluation.status === 'evaluated' &&
      typeof sub.autoEvaluation.accuracyPercent === 'number' &&
      Number.isFinite(sub.autoEvaluation.accuracyPercent)
    ) {
      evaluatedCount += 1;
      accuracySum += Math.max(0, Math.min(100, sub.autoEvaluation.accuracyPercent));
    }
  }

  // Last 7 days activity buckets (oldest -> newest)
  const bucketMap = new Map<string, DailyActivityBucket>();
  const weeklyActivity: DailyActivityBucket[] = [];
  for (let offset = 6; offset >= 0; offset--) {
    const dayMs = nowMs - offset * DAY_MS;
    const key = toUtcDateKey(dayMs);
    const labels = formatDayLabels(dayMs);
    const bucket: DailyActivityBucket = {
      dateKey: key,
      labelAr: labels.labelAr,
      labelEn: labels.labelEn,
      submissionsCount: 0,
      approvedCount: 0,
      pendingCount: 0,
    };
    bucketMap.set(key, bucket);
    weeklyActivity.push(bucket);
  }

  const surahMap = new Map<number, SurahFocusMetric>();
  const ensureSurah = (surahNumber: number): SurahFocusMetric => {
    const existing = surahMap.get(surahNumber);
    if (existing) return existing;
    const created: SurahFocusMetric = {
      surahNumber,
      submissionsCount: 0,
      approvedCount: 0,
      assignedKidsCount: 0,
    };
    surahMap.set(surahNumber, created);
    return created;
  };

  for (const sub of submissions) {
    const subMs = parseIsoMs(sub.createdAt);
    if (subMs !== null) {
      const bucket = bucketMap.get(toUtcDateKey(subMs));
      if (bucket) {
        bucket.submissionsCount += 1;
        if (sub.status === 'approved') bucket.approvedCount += 1;
        else if (sub.status === 'pending') bucket.pendingCount += 1;
      }
    }
    const sMetric = ensureSurah(sub.surahNumber);
    sMetric.submissionsCount += 1;
    if (sub.status === 'approved') {
      sMetric.approvedCount += 1;
    }
  }

  let activeKidsLast7Days = 0;
  let attentionCount = 0;

  const kidRows: KidPerformanceRow[] = kids.map((kid) => {
    const stars = Math.max(0, Math.floor(kid.stars || 0));
    const masteredCount = kid.masteredAyahKeys?.length || 0;
    const completedSurahsCount = kid.completedSurahs?.length || 0;
    totalStars += stars;
    totalMasteredAyahs += masteredCount;
    totalCompletedSurahs += completedSurahsCount;

    if (kid.dailyWird?.surahNumber) {
      ensureSurah(kid.dailyWird.surahNumber).assignedKidsCount += 1;
    }

    const kidSubs = subsByKid.get(kid.kidId) || [];
    let kPending = 0;
    let kApproved = 0;
    let kRetry = 0;
    let kEvalCount = 0;
    let kAccSum = 0;
    let kDuration = 0;
    let latestMs = parseIsoMs(kid.lastSeenAt) ?? parseIsoMs(kid.joinedAt) ?? nowMs;
    let latestIso = kid.lastSeenAt || kid.joinedAt || new Date(nowMs).toISOString();

    for (const s of kidSubs) {
      if (s.status === 'approved') kApproved += 1;
      else if (s.status === 'retry') kRetry += 1;
      else kPending += 1;

      kDuration += Math.max(0, Number(s.durationSec) || 0);

      if (
        s.autoEvaluation &&
        s.autoEvaluation.status === 'evaluated' &&
        typeof s.autoEvaluation.accuracyPercent === 'number'
      ) {
        kEvalCount += 1;
        kAccSum += Math.max(0, Math.min(100, s.autoEvaluation.accuracyPercent));
      }

      const subMs = parseIsoMs(s.createdAt);
      if (subMs !== null && subMs > latestMs) {
        latestMs = subMs;
        latestIso = s.createdAt;
      }
    }

    const daysSinceActive = Math.max(0, Math.floor((nowMs - latestMs) / DAY_MS));
    if (daysSinceActive <= 7) {
      activeKidsLast7Days += 1;
    }

    let attentionReason: KidAttentionReason = 'on_track';
    if (kPending > 0) {
      attentionReason = 'pending_review';
    } else if ((kid.retryRequestedKeys?.length || 0) > 0 || (kRetry > 0 && kRetry >= kApproved)) {
      attentionReason = 'needs_retry';
    } else if (daysSinceActive >= 5) {
      attentionReason = 'inactive';
    }

    const needsAttention = attentionReason !== 'on_track';
    if (needsAttention) attentionCount += 1;

    return {
      kidId: kid.kidId,
      name: kid.name,
      avatarId: kid.avatarId,
      stars,
      masteredCount,
      completedSurahsCount,
      submissionsCount: kidSubs.length,
      pendingCount: kPending,
      approvedCount: kApproved,
      retryCount: kRetry,
      evaluatedCount: kEvalCount,
      avgAutoAccuracyPercent: kEvalCount > 0 ? Math.round(kAccSum / kEvalCount) : null,
      totalRecitedSeconds: kDuration,
      dailyWird: kid.dailyWird,
      lastActivityIso: latestIso,
      daysSinceActive,
      attentionReason,
      needsAttention,
    };
  });

  const reviewedCount = approvedCount + retryCount;
  const approvalRatePercent =
    reviewedCount > 0 ? Math.round((approvedCount / reviewedCount) * 100) : null;
  const avgAutoAccuracyPercent =
    evaluatedCount > 0 ? Math.round(accuracySum / evaluatedCount) : null;

  const topSurahs = Array.from(surahMap.values())
    .sort((a, b) => {
      const scoreB = b.submissionsCount * 2 + b.assignedKidsCount;
      const scoreA = a.submissionsCount * 2 + a.assignedKidsCount;
      return scoreB - scoreA || a.surahNumber - b.surahNumber;
    })
    .slice(0, 5);

  return {
    summary: {
      totalKids,
      activeKidsLast7Days,
      totalStars,
      totalMasteredAyahs,
      totalCompletedSurahs,
      totalSubmissions: submissions.length,
      pendingCount,
      approvedCount,
      retryCount,
      approvalRatePercent,
      evaluatedCount,
      avgAutoAccuracyPercent,
      totalRecitedSeconds,
      totalRecitedMinutes: Math.round((totalRecitedSeconds / 60) * 10) / 10,
    },
    weeklyActivity,
    topSurahs,
    kidRows,
    attentionCount,
  };
}

export function sortAndFilterKidRows(
  rows: KidPerformanceRow[],
  searchQuery: string,
  sortBy: AnalyticsSortKey
): KidPerformanceRow[] {
  const q = searchQuery.trim().toLowerCase();
  const filtered = q
    ? rows.filter((r) => r.name.toLowerCase().includes(q))
    : rows.slice();

  const attentionPriority: Record<KidAttentionReason, number> = {
    pending_review: 0,
    needs_retry: 1,
    inactive: 2,
    on_track: 3,
  };

  return filtered.sort((a, b) => {
    if (sortBy === 'mastered') {
      return b.masteredCount - a.masteredCount || b.stars - a.stars;
    }
    if (sortBy === 'accuracy') {
      return (
        (b.avgAutoAccuracyPercent ?? -1) - (a.avgAutoAccuracyPercent ?? -1) ||
        b.approvedCount - a.approvedCount
      );
    }
    if (sortBy === 'attention') {
      return (
        attentionPriority[a.attentionReason] - attentionPriority[b.attentionReason] ||
        b.pendingCount - a.pendingCount ||
        b.daysSinceActive - a.daysSinceActive
      );
    }
    return b.stars - a.stars || b.masteredCount - a.masteredCount;
  });
}

function escapeCsvCell(raw: string | number): string {
  const str = String(raw ?? '');
  // Neutralize CSV formula injection (=, +, -, @, tab, CR)
  const neutralized = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  if (/[",\n\r]/.test(neutralized)) {
    return `"${neutralized.replace(/"/g, '""')}"`;
  }
  return neutralized;
}

export function formatCircleAnalyticsCsv(
  circleTitle: string,
  circleCode: string,
  rows: KidPerformanceRow[],
  lang: 'ar' | 'en',
  resolveSurahName: (surahNumber: number) => string
): string {
  const headers =
    lang === 'en'
      ? [
          'Circle',
          'Code',
          'Child',
          'Stars',
          'Mastered Ayahs',
          'Completed Surahs',
          'Submissions',
          'Approved',
          'Pending',
          'Avg Auto Accuracy (%)',
          'Current Wird',
          'Status',
        ]
      : [
          'الحلقة',
          'الكود',
          'الطفل',
          'النجوم',
          'الآيات المتقنة',
          'السور المكتملة',
          'التسجيلات',
          'المعتمدة',
          'قيد المراجعة',
          'متوسط الدقة الآلية (%)',
          'الورد الحالي',
          'حالة المتابعة',
        ];

  const statusLabels: Record<KidAttentionReason, string> =
    lang === 'en'
      ? {
          pending_review: 'Pending review',
          needs_retry: 'Retry suggested',
          inactive: 'Inactive 5d+',
          on_track: 'On track',
        }
      : {
          pending_review: 'تسميع بانتظار المراجعة',
          needs_retry: 'يحتاج إعادة ومتابعة',
          inactive: 'غائب منذ ٥ أيام+',
          on_track: 'منتظم ومتقدم',
        };

  const lines = [headers.map(escapeCsvCell).join(',')];
  for (const row of rows) {
    const wirdLabel = `${resolveSurahName(row.dailyWird.surahNumber)} (${row.dailyWird.startAyah}-${row.dailyWird.endAyah})`;
    const line = [
      circleTitle,
      circleCode,
      row.name,
      row.stars,
      row.masteredCount,
      row.completedSurahsCount,
      row.submissionsCount,
      row.approvedCount,
      row.pendingCount,
      row.avgAutoAccuracyPercent !== null ? row.avgAutoAccuracyPercent : '—',
      wirdLabel,
      statusLabels[row.attentionReason],
    ];
    lines.push(line.map(escapeCsvCell).join(','));
  }

  return `\uFEFF${lines.join('\n')}`;
}
