import { safeLocalStorage } from './safeStorage';
import { formatLocalDateISO, getDailyWirdSummary, KhatmaPlan } from './personalKhatma';
import { SRS_STORAGE_KEY, SrsRecord } from './memorizationHelpers';

export const REMINDER_PREFS_STORAGE_KEY = 'bayan_reminder_prefs_v1';
export const REMINDER_PREFS_EVENT = 'bayan:reminder-prefs-updated';
export const AUTO_CLOUD_SYNC_PREF_KEY = 'bayan_auto_cloud_sync_v1';
export const AUTO_CLOUD_SYNC_LAST_KEY = 'bayan_auto_cloud_sync_last_v1';
export const AUTO_CLOUD_SYNC_EVENT = 'bayan:auto-cloud-sync-updated';
export const PERSONAL_DATA_CHANGED_EVENT = 'bayan:personal-data-changed';

export interface DailyReminderPrefs {
  enabled: boolean;
  timeHHMM: string; // "HH:MM" 24-hour local time
  browserNotifications: boolean;
  lastDismissedDate?: string; // YYYY-MM-DD
  lastNotifiedDate?: string; // YYYY-MM-DD
}

export const DEFAULT_REMINDER_PREFS: DailyReminderPrefs = {
  enabled: false,
  timeHHMM: '20:00',
  browserNotifications: false,
};

export function sanitizeReminderTimeHHMM(raw: unknown): string {
  if (typeof raw !== 'string') return '20:00';
  const match = /^(\d{1,2}):(\d{2})$/.exec(raw.trim());
  if (!match) return '20:00';
  const hh = Number(match[1]);
  const mm = Number(match[2]);
  if (!Number.isInteger(hh) || !Number.isInteger(mm) || hh < 0 || hh > 23 || mm < 0 || mm > 59) {
    return '20:00';
  }
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}

export function loadDailyReminderPrefs(): DailyReminderPrefs {
  const raw = safeLocalStorage.getJSON<Partial<DailyReminderPrefs> | null>(
    REMINDER_PREFS_STORAGE_KEY,
    null
  );
  if (!raw || typeof raw !== 'object') {
    return { ...DEFAULT_REMINDER_PREFS };
  }
  return {
    enabled: Boolean(raw.enabled),
    timeHHMM: sanitizeReminderTimeHHMM(raw.timeHHMM),
    browserNotifications: Boolean(raw.browserNotifications),
    lastDismissedDate:
      typeof raw.lastDismissedDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(raw.lastDismissedDate)
        ? raw.lastDismissedDate
        : undefined,
    lastNotifiedDate:
      typeof raw.lastNotifiedDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(raw.lastNotifiedDate)
        ? raw.lastNotifiedDate
        : undefined,
  };
}

export function saveDailyReminderPrefs(next: DailyReminderPrefs): DailyReminderPrefs {
  const clean: DailyReminderPrefs = {
    enabled: Boolean(next.enabled),
    timeHHMM: sanitizeReminderTimeHHMM(next.timeHHMM),
    browserNotifications: Boolean(next.browserNotifications),
    lastDismissedDate:
      typeof next.lastDismissedDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(next.lastDismissedDate)
        ? next.lastDismissedDate
        : undefined,
    lastNotifiedDate:
      typeof next.lastNotifiedDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(next.lastNotifiedDate)
        ? next.lastNotifiedDate
        : undefined,
  };
  safeLocalStorage.setJSON(REMINDER_PREFS_STORAGE_KEY, clean);
  if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
    window.dispatchEvent(new CustomEvent(REMINDER_PREFS_EVENT, { detail: clean }));
  }
  return clean;
}

export function dismissDailyReminderForToday(now: Date = new Date()): DailyReminderPrefs {
  const current = loadDailyReminderPrefs();
  return saveDailyReminderPrefs({
    ...current,
    lastDismissedDate: formatLocalDateISO(now),
  });
}

export function markBrowserNotificationSentToday(now: Date = new Date()): DailyReminderPrefs {
  const current = loadDailyReminderPrefs();
  return saveDailyReminderPrefs({
    ...current,
    lastNotifiedDate: formatLocalDateISO(now),
  });
}

export function countDueSrsCards(today: Date = new Date()): number {
  const map = safeLocalStorage.getJSON<Record<string, SrsRecord> | null>(SRS_STORAGE_KEY, null);
  if (!map || typeof map !== 'object') return 0;
  const todayIso = formatLocalDateISO(today);
  let count = 0;
  for (const rec of Object.values(map)) {
    if (!rec || typeof rec !== 'object') continue;
    if (rec.status === 'needs-review' || (typeof rec.nextReviewDate === 'string' && rec.nextReviewDate <= todayIso)) {
      count += 1;
    }
  }
  return count;
}

export interface DailyReminderEvaluation {
  shouldShowBanner: boolean;
  shouldFireNotification: boolean;
  remainingWirdPages: number;
  dueHifzCount: number;
  isScheduleReached: boolean;
}

function parseMinutesOfDay(hhmm: string): number {
  const [h, m] = sanitizeReminderTimeHHMM(hhmm).split(':').map(Number);
  return h * 60 + m;
}

export function evaluateDailyReminderStatus(params: {
  prefs: DailyReminderPrefs;
  personalPlan: KhatmaPlan | null;
  dueHifzCount: number;
  now?: Date;
}): DailyReminderEvaluation {
  const now = params.now ?? new Date();
  const todayIso = formatLocalDateISO(now);
  const wirdSummary = getDailyWirdSummary(params.personalPlan, now);
  const remainingWirdPages =
    wirdSummary.hasPlan && !wirdSummary.isTodayComplete
      ? Math.max(0, wirdSummary.dailyTargetPages - wirdSummary.todayPagesRead)
      : 0;
  const dueHifzCount = Math.max(0, Math.floor(params.dueHifzCount || 0));
  const hasPendingWork = remainingWirdPages > 0 || dueHifzCount > 0;

  const nowMinutes = now.getHours() * 60 + now.getMinutes();
  const scheduledMinutes = parseMinutesOfDay(params.prefs.timeHHMM);
  const isScheduleReached = nowMinutes >= scheduledMinutes;

  const shouldShowBanner =
    params.prefs.enabled &&
    isScheduleReached &&
    hasPendingWork &&
    params.prefs.lastDismissedDate !== todayIso;

  const shouldFireNotification =
    params.prefs.enabled &&
    params.prefs.browserNotifications &&
    isScheduleReached &&
    hasPendingWork &&
    params.prefs.lastNotifiedDate !== todayIso;

  return {
    shouldShowBanner,
    shouldFireNotification,
    remainingWirdPages,
    dueHifzCount,
    isScheduleReached,
  };
}

export function loadAutoCloudSyncEnabled(): boolean {
  const raw = safeLocalStorage.getItem(AUTO_CLOUD_SYNC_PREF_KEY);
  if (raw === '0' || raw === 'false') return false;
  return true;
}

export function saveAutoCloudSyncEnabled(enabled: boolean): boolean {
  safeLocalStorage.setItem(AUTO_CLOUD_SYNC_PREF_KEY, enabled ? '1' : '0');
  if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
    window.dispatchEvent(new CustomEvent(AUTO_CLOUD_SYNC_EVENT, { detail: { enabled } }));
  }
  return enabled;
}

export function getLastAutoCloudSyncAt(): string | null {
  const val = safeLocalStorage.getItem(AUTO_CLOUD_SYNC_LAST_KEY);
  return val && val.trim() ? val.trim() : null;
}

export function setLastAutoCloudSyncAt(iso: string): void {
  safeLocalStorage.setItem(AUTO_CLOUD_SYNC_LAST_KEY, iso);
  if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
    window.dispatchEvent(new CustomEvent(AUTO_CLOUD_SYNC_EVENT, { detail: { lastSyncedAt: iso } }));
  }
}

export function notifyPersonalDataChanged(
  source: 'journal' | 'bookmarks' | 'khatma' | 'srs' | 'faith' | 'prefs'
): void {
  if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
    window.dispatchEvent(new CustomEvent(PERSONAL_DATA_CHANGED_EVENT, { detail: { source } }));
  }
}
