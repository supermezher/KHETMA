import { useEffect, useMemo, useRef, useState } from 'react';
import { useFirebaseAuth } from '../components/FirebaseProvider';
import { BOOKMARKS_UPDATED_EVENT } from '../utils/bookmarksStore';
import { formatLocalizedDigits, useLanguage } from '../utils/i18n';
import { KhatmaPlan, PERSONAL_KHATMA_EVENT } from '../utils/personalKhatma';
import { buildUserBackupPayload } from '../utils/userBackup';
import {
  AUTO_CLOUD_SYNC_EVENT,
  countDueSrsCards,
  DailyReminderPrefs,
  dismissDailyReminderForToday,
  evaluateDailyReminderStatus,
  loadAutoCloudSyncEnabled,
  loadDailyReminderPrefs,
  markBrowserNotificationSentToday,
  PERSONAL_DATA_CHANGED_EVENT,
  REMINDER_PREFS_EVENT,
  setLastAutoCloudSyncAt,
} from '../utils/wirdReminders';

export function useAutoCloudBackup(personalKhatmaPlan: KhatmaPlan | null) {
  const { lang, t } = useLanguage();
  const { user: cloudUser, authReady: isCloudAuthReady } = useFirebaseAuth();
  const [autoCloudSyncEnabled, setAutoCloudSyncEnabled] = useState<boolean>(() =>
    loadAutoCloudSyncEnabled()
  );
  const [reminderPrefs, setReminderPrefs] = useState<DailyReminderPrefs>(() =>
    loadDailyReminderPrefs()
  );
  const [dueHifzCount, setDueHifzCount] = useState<number>(() => countDueSrsCards());
  const [reminderTick, setReminderTick] = useState<number>(0);

  const autoSyncDirtyRef = useRef<boolean>(false);
  const autoSyncTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const autoSyncInFlightRef = useRef<boolean>(false);

  // Listen to auto-sync preference changes and daily reminder schedule
  useEffect(() => {
    const refreshReminderState = () => {
      setReminderPrefs(loadDailyReminderPrefs());
      setDueHifzCount(countDueSrsCards());
      setReminderTick((n) => n + 1);
    };
    const handleAutoSyncToggle = () => {
      setAutoCloudSyncEnabled(loadAutoCloudSyncEnabled());
    };
    window.addEventListener(REMINDER_PREFS_EVENT, refreshReminderState);
    window.addEventListener(PERSONAL_KHATMA_EVENT, refreshReminderState);
    window.addEventListener(PERSONAL_DATA_CHANGED_EVENT, refreshReminderState);
    window.addEventListener(AUTO_CLOUD_SYNC_EVENT, handleAutoSyncToggle);

    const timer = window.setInterval(() => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      refreshReminderState();
    }, 60_000);

    return () => {
      window.removeEventListener(REMINDER_PREFS_EVENT, refreshReminderState);
      window.removeEventListener(PERSONAL_KHATMA_EVENT, refreshReminderState);
      window.removeEventListener(PERSONAL_DATA_CHANGED_EVENT, refreshReminderState);
      window.removeEventListener(AUTO_CLOUD_SYNC_EVENT, handleAutoSyncToggle);
      window.clearInterval(timer);
    };
  }, []);

  // Debounced background cloud sync when auth is ready, signed in & auto-sync enabled
  useEffect(() => {
    if (!isCloudAuthReady || !cloudUser || !cloudUser.emailVerified || !autoCloudSyncEnabled) {
      if (autoSyncTimerRef.current) {
        clearTimeout(autoSyncTimerRef.current);
        autoSyncTimerRef.current = null;
      }
      autoSyncDirtyRef.current = false;
      return;
    }

    const runCloudSync = async () => {
      if (!autoSyncDirtyRef.current || autoSyncInFlightRef.current) return;
      if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
      autoSyncDirtyRef.current = false;
      autoSyncInFlightRef.current = true;
      try {
        const { saveUserBackupToCloud } = await import('../data/firestoreCloudSync');
        const summary = await saveUserBackupToCloud(cloudUser.uid, buildUserBackupPayload());
        setLastAutoCloudSyncAt(summary.exportedAt || new Date().toISOString());
      } catch {
        // Non-fatal; next change or manual sync will retry
      } finally {
        autoSyncInFlightRef.current = false;
      }
    };

    const scheduleSync = () => {
      autoSyncDirtyRef.current = true;
      if (autoSyncTimerRef.current) clearTimeout(autoSyncTimerRef.current);
      autoSyncTimerRef.current = setTimeout(() => {
        void runCloudSync();
      }, 10_000);
    };

    const onVisibilityChange = () => {
      if (document.visibilityState === 'hidden' && autoSyncDirtyRef.current) {
        if (autoSyncTimerRef.current) {
          clearTimeout(autoSyncTimerRef.current);
          autoSyncTimerRef.current = null;
        }
        void runCloudSync();
      }
    };

    window.addEventListener(PERSONAL_DATA_CHANGED_EVENT, scheduleSync);
    window.addEventListener(PERSONAL_KHATMA_EVENT, scheduleSync);
    window.addEventListener(BOOKMARKS_UPDATED_EVENT, scheduleSync);
    document.addEventListener('visibilitychange', onVisibilityChange);

    return () => {
      if (autoSyncTimerRef.current) {
        clearTimeout(autoSyncTimerRef.current);
        autoSyncTimerRef.current = null;
      }
      window.removeEventListener(PERSONAL_DATA_CHANGED_EVENT, scheduleSync);
      window.removeEventListener(PERSONAL_KHATMA_EVENT, scheduleSync);
      window.removeEventListener(BOOKMARKS_UPDATED_EVENT, scheduleSync);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [isCloudAuthReady, cloudUser, autoCloudSyncEnabled]);

  const reminderEval = useMemo(
    () =>
      evaluateDailyReminderStatus({
        prefs: reminderPrefs,
        personalPlan: personalKhatmaPlan,
        dueHifzCount,
      }),
    [reminderPrefs, personalKhatmaPlan, dueHifzCount, reminderTick]
  );

  // Fire local browser notification once per day after scheduled time when granted by user
  useEffect(() => {
    if (!reminderEval.shouldFireNotification) return;
    if (typeof window === 'undefined' || !('Notification' in window)) return;
    if (Notification.permission !== 'granted') return;

    const parts: string[] = [];
    if (reminderEval.remainingWirdPages > 0) {
      parts.push(
        t(
          `تبقى ${formatLocalizedDigits(reminderEval.remainingWirdPages, lang)} صفحة من ورد اليوم`,
          `${reminderEval.remainingWirdPages} pages left in today's Wird`
        )
      );
    }
    if (reminderEval.dueHifzCount > 0) {
      parts.push(
        t(
          `${formatLocalizedDigits(reminderEval.dueHifzCount, lang)} آية جاهزة للمراجعة`,
          `${reminderEval.dueHifzCount} Ayahs due for review`
        )
      );
    }
    if (parts.length === 0) return;

    try {
      new Notification(t('تذكير الورد القرآني — بيان', 'Bayan Quran Daily Reminder'), {
        body: parts.join(' · '),
        icon: '/pwa-192x192.png',
        tag: 'bayan-daily-wird',
      });
      setReminderPrefs(markBrowserNotificationSentToday());
    } catch {
      // Ignore environments where direct Notification constructor is restricted
    }
  }, [
    reminderEval.shouldFireNotification,
    reminderEval.remainingWirdPages,
    reminderEval.dueHifzCount,
    lang,
    t,
  ]);

  const dismissTodayReminder = () => {
    setReminderPrefs(dismissDailyReminderForToday());
  };

  return {
    reminderEval,
    dismissTodayReminder,
  };
}
