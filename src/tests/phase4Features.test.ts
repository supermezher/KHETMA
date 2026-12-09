import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  AUTO_CLOUD_SYNC_EVENT,
  PERSONAL_DATA_CHANGED_EVENT,
  REMINDER_PREFS_EVENT,
  countDueSrsCards,
  dismissDailyReminderForToday,
  evaluateDailyReminderStatus,
  getLastAutoCloudSyncAt,
  loadAutoCloudSyncEnabled,
  loadDailyReminderPrefs,
  markBrowserNotificationSentToday,
  notifyPersonalDataChanged,
  sanitizeReminderTimeHHMM,
  saveAutoCloudSyncEnabled,
  saveDailyReminderPrefs,
  setLastAutoCloudSyncAt,
} from '../utils/wirdReminders';
import { SRS_STORAGE_KEY } from '../utils/memorizationHelpers';
import { KhatmaPlan } from '../utils/personalKhatma';
import {
  AUDIO_PACK_PRESETS,
  cacheSurahsAudioBatch,
  clearAllCachedAudio,
  getCachedAudioInventory,
} from '../utils/audioOfflineCache';

function installMemoryBrowserEnv() {
  const store = new Map<string, string>();
  const dispatched: Array<{ type: string; detail?: unknown }> = [];

  const mockStorage: Storage = {
    get length() {
      return store.size;
    },
    clear() {
      store.clear();
    },
    getItem(key: string) {
      return store.has(key) ? store.get(key)! : null;
    },
    key(index: number) {
      return Array.from(store.keys())[index] ?? null;
    },
    removeItem(key: string) {
      store.delete(key);
    },
    setItem(key: string, value: string) {
      store.set(key, String(value));
    },
  };

  const mockWindow = {
    localStorage: mockStorage,
    dispatchEvent: (ev: Event) => {
      dispatched.push({
        type: ev.type,
        detail: (ev as CustomEvent).detail,
      });
      return true;
    },
  };

  Object.defineProperty(globalThis, 'window', {
    value: mockWindow,
    configurable: true,
    writable: true,
  });
  Object.defineProperty(globalThis, 'localStorage', {
    value: mockStorage,
    configurable: true,
    writable: true,
  });

  return { store, dispatched, mockWindow };
}

function createSampleKhatmaPlan(todayPagesRead: number): KhatmaPlan {
  const now = new Date('2026-12-07T08:00:00');
  return {
    targetDays: 30,
    availableMinutesPerDay: 30,
    pagesPerDay: 20,
    pagesPerPrayer: 4,
    startDate: '2026-12-01',
    goalMode: 'khatmas',
    targetKhatmas: 1,
    completedPages: 100,
    dailyReadLog: {
      date: '2026-12-07',
      pages: Array.from({ length: todayPagesRead }, (_, i) => i + 1),
    },
    createdAt: now.toISOString(),
  };
}

describe('Phase 4: Daily Wird & Hifz Reminders + Auto Sync Helpers', () => {
  beforeEach(() => {
    installMemoryBrowserEnv();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('sanitizes reminder HH:MM strings safely', () => {
    expect(sanitizeReminderTimeHHMM('8:05')).toBe('08:05');
    expect(sanitizeReminderTimeHHMM('23:59')).toBe('23:59');
    expect(sanitizeReminderTimeHHMM('00:00')).toBe('00:00');
    expect(sanitizeReminderTimeHHMM('24:00')).toBe('20:00');
    expect(sanitizeReminderTimeHHMM('12:75')).toBe('20:00');
    expect(sanitizeReminderTimeHHMM('invalid')).toBe('20:00');
    expect(sanitizeReminderTimeHHMM(null)).toBe('20:00');
  });

  it('persists reminder preferences, emits events, and tracks daily dismiss/notify markers', () => {
    const env = installMemoryBrowserEnv();
    const saved = saveDailyReminderPrefs({
      enabled: true,
      timeHHMM: '7:30',
      browserNotifications: true,
    });

    expect(saved.enabled).toBe(true);
    expect(saved.timeHHMM).toBe('07:30');
    expect(loadDailyReminderPrefs()).toEqual(saved);
    expect(env.dispatched.some((e) => e.type === REMINDER_PREFS_EVENT)).toBe(true);

    const testDate = new Date('2026-12-07T18:00:00');
    const dismissed = dismissDailyReminderForToday(testDate);
    expect(dismissed.lastDismissedDate).toBe('2026-12-07');

    const notified = markBrowserNotificationSentToday(testDate);
    expect(notified.lastNotifiedDate).toBe('2026-12-07');
  });

  it('counts due SRS Hifz cards accurately', () => {
    window.localStorage.setItem(
      SRS_STORAGE_KEY,
      JSON.stringify({
        '1:1': { status: 'mastered', nextReviewDate: '2026-12-05' }, // due (past)
        '1:2': { status: 'mastered', nextReviewDate: '2026-12-07' }, // due (today)
        '1:3': { status: 'needs-review', nextReviewDate: '2026-12-20' }, // due (needs-review)
        '1:4': { status: 'mastered', nextReviewDate: '2026-12-15' }, // future
      })
    );

    const count = countDueSrsCards(new Date('2026-12-07T12:00:00'));
    expect(count).toBe(3);
  });

  it('evaluates banner & notification triggers based on schedule, pending work, and dismissals', () => {
    const planIncomplete = createSampleKhatmaPlan(5); // 15 pages remaining
    const planComplete = createSampleKhatmaPlan(20); // 0 pages remaining

    // Before scheduled time (19:59 vs 20:00)
    const beforeTime = evaluateDailyReminderStatus({
      prefs: { enabled: true, timeHHMM: '20:00', browserNotifications: true },
      personalPlan: planIncomplete,
      dueHifzCount: 4,
      now: new Date('2026-12-07T19:59:00'),
    });
    expect(beforeTime.isScheduleReached).toBe(false);
    expect(beforeTime.shouldShowBanner).toBe(false);
    expect(beforeTime.shouldFireNotification).toBe(false);

    // At scheduled time with remaining Wird
    const atTimeWithWird = evaluateDailyReminderStatus({
      prefs: { enabled: true, timeHHMM: '20:00', browserNotifications: true },
      personalPlan: planIncomplete,
      dueHifzCount: 2,
      now: new Date('2026-12-07T20:00:00'),
    });
    expect(atTimeWithWird.isScheduleReached).toBe(true);
    expect(atTimeWithWird.remainingWirdPages).toBe(15);
    expect(atTimeWithWird.shouldShowBanner).toBe(true);
    expect(atTimeWithWird.shouldFireNotification).toBe(true);

    // Complete Wird + no due Hifz -> quiet
    const allDone = evaluateDailyReminderStatus({
      prefs: { enabled: true, timeHHMM: '20:00', browserNotifications: true },
      personalPlan: planComplete,
      dueHifzCount: 0,
      now: new Date('2026-12-07T21:00:00'),
    });
    expect(allDone.shouldShowBanner).toBe(false);
    expect(allDone.shouldFireNotification).toBe(false);

    // Complete Wird + due Hifz -> banner still active
    const onlyHifzDue = evaluateDailyReminderStatus({
      prefs: { enabled: true, timeHHMM: '20:00', browserNotifications: false },
      personalPlan: planComplete,
      dueHifzCount: 3,
      now: new Date('2026-12-07T21:00:00'),
    });
    expect(onlyHifzDue.shouldShowBanner).toBe(true);
    expect(onlyHifzDue.shouldFireNotification).toBe(false);

    // Dismissed today -> banner suppressed
    const dismissedToday = evaluateDailyReminderStatus({
      prefs: {
        enabled: true,
        timeHHMM: '20:00',
        browserNotifications: true,
        lastDismissedDate: '2026-12-07',
        lastNotifiedDate: '2026-12-07',
      },
      personalPlan: planIncomplete,
      dueHifzCount: 2,
      now: new Date('2026-12-07T21:00:00'),
    });
    expect(dismissedToday.shouldShowBanner).toBe(false);
    expect(dismissedToday.shouldFireNotification).toBe(false);
  });

  it('stores auto cloud sync toggle, last timestamp, and emits change events', () => {
    const env = installMemoryBrowserEnv();
    expect(loadAutoCloudSyncEnabled()).toBe(true);

    saveAutoCloudSyncEnabled(false);
    expect(loadAutoCloudSyncEnabled()).toBe(false);

    setLastAutoCloudSyncAt('2026-12-07T15:00:00.000Z');
    expect(getLastAutoCloudSyncAt()).toBe('2026-12-07T15:00:00.000Z');

    notifyPersonalDataChanged('bookmarks');

    expect(env.dispatched.filter((e) => e.type === AUTO_CLOUD_SYNC_EVENT).length).toBeGreaterThanOrEqual(2);
    expect(env.dispatched.some((e) => e.type === PERSONAL_DATA_CHANGED_EVENT)).toBe(true);
  });
});

describe('Phase 4: Batch Offline Audio Recitation Manager', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  function installMockCacheStorage() {
    const cacheMap = new Map<string, Map<string, Response>>();

    const getOrCreateBucket = (name: string) => {
      if (!cacheMap.has(name)) {
        cacheMap.set(name, new Map());
      }
      return cacheMap.get(name)!;
    };

    const cachesMock = {
      async open(name: string) {
        const bucket = getOrCreateBucket(name);
        return {
          async keys() {
            return Array.from(bucket.keys()).map((url) => ({ url } as Request));
          },
          async match(url: string) {
            return bucket.get(url);
          },
          async put(url: string, res: Response) {
            bucket.set(url, res);
          },
          async delete(url: string) {
            return bucket.delete(url);
          },
        };
      },
      async delete(name: string) {
        return cacheMap.delete(name);
      },
    };

    Object.defineProperty(window, 'caches', {
      value: cachesMock,
      configurable: true,
      writable: true,
    });
    Object.defineProperty(globalThis, 'caches', {
      value: cachesMock,
      configurable: true,
      writable: true,
    });
  }

  beforeEach(() => {
    installMemoryBrowserEnv();
    installMockCacheStorage();
  });

  it('defines expected offline audio pack presets without overlapping invalid Surahs', () => {
    expect(AUDIO_PACK_PRESETS.map((p) => p.id)).toEqual([
      'juz-amma',
      'juz-tabarak',
      'friday-essentials',
    ]);
    const juzAmma = AUDIO_PACK_PRESETS.find((p) => p.id === 'juz-amma')!;
    expect(juzAmma.surahNumbers).toHaveLength(37);
    expect(juzAmma.surahNumbers[0]).toBe(78);
    expect(juzAmma.surahNumbers[36]).toBe(114);
  });

  it('batch-downloads Surahs, reports inventory, and clears cache cleanly', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation(async () => {
      return new Response(new Uint8Array([1, 2, 3]), { status: 200 });
    });

    const progressUpdates: number[] = [];
    // Surah 112 (Al-Ikhlas: 4 ayahs) + Surah 113 (Al-Falaq: 5 ayahs) = 9 ayahs
    const res = await cacheSurahsAudioBatch('Alafasy_128kbps', [112, 113], {
      onProgress: (p) => progressUpdates.push(p.completedAyahs),
    });

    expect(res).toEqual({ completedSurahs: 2, failedSurahs: 0, aborted: false });
    expect(fetchSpy).toHaveBeenCalledTimes(9);
    expect(progressUpdates[progressUpdates.length - 1]).toBe(9);

    const inventory = await getCachedAudioInventory('Alafasy_128kbps');
    expect(inventory.totalFiles).toBe(9);
    expect(inventory.reciterFiles).toBe(9);
    expect(inventory.cachedSurahsCountForReciter).toBe(2);

    const cleared = await clearAllCachedAudio();
    expect(cleared).toBe(true);

    const inventoryAfterClear = await getCachedAudioInventory('Alafasy_128kbps');
    expect(inventoryAfterClear.totalFiles).toBe(0);
    expect(inventoryAfterClear.cachedSurahsCountForReciter).toBe(0);
  });

  it('aborts cleanly mid-batch when AbortSignal triggers', async () => {
    const controller = new AbortController();
    vi.spyOn(globalThis, 'fetch').mockImplementation(async () => {
      controller.abort();
      throw new DOMException('Aborted', 'AbortError');
    });

    const res = await cacheSurahsAudioBatch('Alafasy_128kbps', [112, 113], {
      signal: controller.signal,
    });

    expect(res.aborted).toBe(true);
    expect(res.completedSurahs).toBe(0);
  });
});
