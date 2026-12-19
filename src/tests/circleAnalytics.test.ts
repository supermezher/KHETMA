import { describe, expect, it } from 'vitest';
import type { RemoteKidsMember, RemoteVoiceSubmission } from '../data/kidsCircleApiService';
import {
  buildCircleAnalyticsReport,
  formatCircleAnalyticsCsv,
  sortAndFilterKidRows,
} from '../utils/circleAnalytics';

const NOW_MS = Date.parse('2026-12-17T12:00:00.000Z');

function makeKid(overrides: Partial<RemoteKidsMember> & { kidId: string; name: string }): RemoteKidsMember {
  return {
    avatarId: 'star',
    stars: 0,
    masteredAyahKeys: [],
    completedSurahs: [],
    ayahRepeatCounts: {},
    retryRequestedKeys: [],
    dailyWird: {
      surahNumber: 112,
      startAyah: 1,
      endAyah: 4,
      reciterId: 'husary',
      repeatCount: 3,
      repeatDelayMode: 'medium',
      autoAdvanceAyah: true,
    },
    joinedAt: '2026-12-01T10:00:00.000Z',
    lastSeenAt: '2026-12-17T10:00:00.000Z',
    ...overrides,
  };
}

function makeSub(
  overrides: Partial<RemoteVoiceSubmission> & { id: string; kidId: string; kidName: string }
): RemoteVoiceSubmission {
  return {
    surahNumber: 112,
    ayahNumber: 1,
    endAyahNumber: 2,
    mimeType: 'audio/webm',
    durationSec: 30,
    status: 'pending',
    createdAt: '2026-12-17T11:00:00.000Z',
    ...overrides,
  };
}

describe('Circle Supervisor Analytics Engine', () => {
  it('returns null rates instead of fabricated percentages when no clips have been reviewed or evaluated', () => {
    const kids = [makeKid({ kidId: 'k1', name: 'سالم', stars: 5, masteredAyahKeys: ['112:1'] })];
    const report = buildCircleAnalyticsReport(kids, [], NOW_MS);

    expect(report.summary.totalKids).toBe(1);
    expect(report.summary.totalStars).toBe(5);
    expect(report.summary.totalMasteredAyahs).toBe(1);
    expect(report.summary.approvalRatePercent).toBeNull();
    expect(report.summary.avgAutoAccuracyPercent).toBeNull();
    expect(report.weeklyActivity).toHaveLength(7);
    expect(report.weeklyActivity.every((b) => b.submissionsCount === 0)).toBe(true);
  });

  it('computes accurate summary KPIs, 7-day activity buckets, Surah focus, and attention triage', () => {
    const kids: RemoteKidsMember[] = [
      makeKid({
        kidId: 'k1',
        name: 'أنس',
        stars: 24,
        masteredAyahKeys: ['112:1', '112:2', '112:3', '112:4'],
        completedSurahs: [112],
        lastSeenAt: '2026-12-17T09:00:00.000Z',
      }),
      makeKid({
        kidId: 'k2',
        name: 'يوسف',
        stars: 10,
        masteredAyahKeys: ['114:1'],
        retryRequestedKeys: ['114:2'],
        dailyWird: {
          surahNumber: 114,
          startAyah: 1,
          endAyah: 6,
          reciterId: 'husary',
          repeatCount: 5,
          repeatDelayMode: 'medium',
          autoAdvanceAyah: true,
        },
        lastSeenAt: '2026-12-16T09:00:00.000Z',
      }),
      makeKid({
        kidId: 'k3',
        name: 'خالد',
        stars: 4,
        masteredAyahKeys: [],
        lastSeenAt: '2026-12-08T09:00:00.000Z', // 9 days ago -> inactive
      }),
    ];

    const submissions: RemoteVoiceSubmission[] = [
      makeSub({
        id: 's1',
        kidId: 'k1',
        kidName: 'أنس',
        surahNumber: 112,
        durationSec: 40,
        status: 'approved',
        createdAt: '2026-12-17T08:00:00.000Z',
        autoEvaluation: {
          status: 'evaluated',
          transcript: 'قل هو الله احد',
          accuracyPercent: 95,
          matchedCount: 4,
          totalExpectedWords: 4,
          missedWords: [],
          isLikelyComplete: true,
          evaluatedAt: '2026-12-17T08:00:00.000Z',
        },
      }),
      makeSub({
        id: 's2',
        kidId: 'k1',
        kidName: 'أنس',
        surahNumber: 112,
        durationSec: 20,
        status: 'pending',
        createdAt: '2026-12-15T08:00:00.000Z',
      }),
      makeSub({
        id: 's3',
        kidId: 'k2',
        kidName: 'يوسف',
        surahNumber: 114,
        durationSec: 60,
        status: 'retry',
        createdAt: '2026-12-15T10:00:00.000Z',
        autoEvaluation: {
          status: 'evaluated',
          transcript: 'قل اعوذ برب الناس',
          accuracyPercent: 75,
          matchedCount: 3,
          totalExpectedWords: 4,
          missedWords: ['الناس'],
          isLikelyComplete: false,
          evaluatedAt: '2026-12-15T10:00:00.000Z',
        },
      }),
    ];

    const report = buildCircleAnalyticsReport(kids, submissions, NOW_MS);

    expect(report.summary.totalKids).toBe(3);
    expect(report.summary.activeKidsLast7Days).toBe(2);
    expect(report.summary.totalStars).toBe(38);
    expect(report.summary.totalMasteredAyahs).toBe(5);
    expect(report.summary.totalCompletedSurahs).toBe(1);
    expect(report.summary.totalSubmissions).toBe(3);
    expect(report.summary.approvedCount).toBe(1);
    expect(report.summary.retryCount).toBe(1);
    expect(report.summary.pendingCount).toBe(1);
    expect(report.summary.approvalRatePercent).toBe(50);
    expect(report.summary.avgAutoAccuracyPercent).toBe(85);
    expect(report.summary.totalRecitedMinutes).toBe(2);

    // Day buckets: 2026-12-15 had 2 clips, 2026-12-17 had 1 approved clip
    const dec15 = report.weeklyActivity.find((d) => d.dateKey === '2026-12-15');
    const dec17 = report.weeklyActivity.find((d) => d.dateKey === '2026-12-17');
    expect(dec15?.submissionsCount).toBe(2);
    expect(dec17?.submissionsCount).toBe(1);
    expect(dec17?.approvedCount).toBe(1);

    // Top Surah should be 112 (2 clips + 2 assigned kids)
    expect(report.topSurahs[0].surahNumber).toBe(112);

    // Attention reasons & sorting
    const k1Row = report.kidRows.find((r) => r.kidId === 'k1');
    const k2Row = report.kidRows.find((r) => r.kidId === 'k2');
    const k3Row = report.kidRows.find((r) => r.kidId === 'k3');
    expect(k1Row?.attentionReason).toBe('pending_review');
    expect(k2Row?.attentionReason).toBe('needs_retry');
    expect(k3Row?.attentionReason).toBe('inactive');

    const sortedByAttention = sortAndFilterKidRows(report.kidRows, '', 'attention');
    expect(sortedByAttention.map((r) => r.kidId)).toEqual(['k1', 'k2', 'k3']);

    const filteredSearch = sortAndFilterKidRows(report.kidRows, 'يوسف', 'stars');
    expect(filteredSearch).toHaveLength(1);
    expect(filteredSearch[0].kidId).toBe('k2');
  });

  it('exports formula-safe UTF-8 BOM CSV analytics report', () => {
    const kids = [makeKid({ kidId: 'k1', name: '=CMD()', stars: 12 })];
    const report = buildCircleAnalyticsReport(kids, [], NOW_MS);
    const csv = formatCircleAnalyticsCsv('حلقة النور', '123456', report.kidRows, 'ar', (n) => `سورة ${n}`);

    expect(csv.startsWith('\uFEFF')).toBe(true);
    expect(csv).toContain("'=CMD()");
    expect(csv).not.toContain(',=CMD()');
  });
});
