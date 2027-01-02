import React, { useEffect, useRef, useState } from 'react';
import {
  FaithStats,
  HeatmapDay,
  formatLocalDate,
  generateRealHeatmapData,
  loadFaithStats,
} from '../data/faithAnalyticsService';
import {
  OfflineLibrarySummary,
  downloadFullQuranOffline,
  getOfflineCachedSurahsCount,
  getOfflineLibrarySummary,
} from '../data/quranService';
import { RiwayahId, getRiwayahMeta } from '../data/quranEditions';
import { RECITERS_LIST, getReciterDisplayName } from '../data/reciters';
import {
  AudioPackPreset,
  CachedAudioInventory,
  cacheSurahsAudioBatch,
  clearAllCachedAudio,
  getCachedAudioInventory,
} from '../utils/audioOfflineCache';
import {
  AUTO_CLOUD_SYNC_EVENT,
  DailyReminderPrefs,
  PERSONAL_DATA_CHANGED_EVENT,
  REMINDER_PREFS_EVENT,
  countDueSrsCards,
  getLastAutoCloudSyncAt,
  loadAutoCloudSyncEnabled,
  loadDailyReminderPrefs,
  saveDailyReminderPrefs,
} from '../utils/wirdReminders';
import { SRS_STORAGE_KEY, SrsRecord } from '../utils/memorizationHelpers';
import { GlobalSrsSummary, summarizeGlobalSrsQueue } from '../utils/phase6Helpers';
import { safeLocalStorage } from '../utils/safeStorage';
import {
  BayanUserBackup,
  MAX_BACKUP_FILE_BYTES,
  buildUserBackupPayload,
  restoreUserBackupData,
  validateAndParseUserBackup,
} from '../utils/userBackup';
import {
  KhatmaPlan,
  PERSONAL_KHATMA_EVENT,
  loadPersonalKhatmaPlan,
} from '../utils/personalKhatma';
import { useLanguage } from '../utils/i18n';
import { useFirebaseAuth } from '../components/FirebaseProvider';
import {
  CloudUserBackupSummary,
  loadUserBackupFromCloud,
  saveUserBackupToCloud,
} from '../data/firestoreCloudSync';

export function useFaithAnalytics(onBackupRestored?: (backup: BayanUserBackup) => void) {
  const { lang, isEnglish, t } = useLanguage();
  const [stats, setStats] = useState<FaithStats>(() => loadFaithStats());
  const [heatmapData, setHeatmapData] = useState<HeatmapDay[]>(() =>
    generateRealHeatmapData(stats.history)
  );
  const [hoveredDay, setHoveredDay] = useState<HeatmapDay | null>(null);

  const [journalNotesCount, setJournalNotesCount] = useState<number>(
    () => safeLocalStorage.getJSON<unknown[]>('bayan_journal_notes', []).length
  );

  const [offlineRiwayah, setOfflineRiwayah] = useState<RiwayahId>('hafs');
  const [librarySummary, setLibrarySummary] = useState<OfflineLibrarySummary | null>(null);
  const [cachedSurahsCount, setCachedSurahsCount] = useState<number>(4);
  const [isDownloadingQuran, setIsDownloadingQuran] = useState<boolean>(false);
  const [downloadProgress, setDownloadProgress] = useState<{
    completed: number;
    total: number;
    failed: number;
  } | null>(null);
  const quranDownloadAbortRef = useRef<AbortController | null>(null);
  const [backupMessage, setBackupMessage] = useState<{ type: 'ok' | 'err'; text: string } | null>(
    null
  );
  const [pendingBackup, setPendingBackup] = useState<BayanUserBackup | null>(null);
  const [isRestoringBackup, setIsRestoringBackup] = useState<boolean>(false);
  const [personalPlan, setPersonalPlan] = useState<KhatmaPlan | null>(() =>
    loadPersonalKhatmaPlan()
  );
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const {
    user: cloudUser,
    isSigningIn: isCloudSigningIn,
    authError: cloudAuthError,
    signInWithGoogle,
    signOutUser,
  } = useFirebaseAuth();
  const [cloudBackupSummary, setCloudBackupSummary] = useState<CloudUserBackupSummary | null>(null);
  const [isCloudSyncing, setIsCloudSyncing] = useState<boolean>(false);
  const [isCloudLoadingRestore, setIsCloudLoadingRestore] = useState<boolean>(false);
  const [autoCloudSync, setAutoCloudSync] = useState<boolean>(() => loadAutoCloudSyncEnabled());
  const [lastAutoSyncAt, setLastAutoSyncAt] = useState<string | null>(() =>
    getLastAutoCloudSyncAt()
  );

  const [audioReciterId, setAudioReciterId] = useState<string>(RECITERS_LIST[0].id);
  const [audioInventory, setAudioInventory] = useState<CachedAudioInventory>({
    totalFiles: 0,
    reciterFiles: 0,
    cachedSurahsCountForReciter: 0,
  });
  const [isCachingAudioPack, setIsCachingAudioPack] = useState<boolean>(false);
  const [activeAudioPackId, setActiveAudioPackId] = useState<AudioPackPreset['id'] | null>(null);
  const [audioBatchProgress, setAudioBatchProgress] = useState<{
    completedAyahs: number;
    totalAyahs: number;
    completedSurahs: number;
    totalSurahs: number;
  } | null>(null);
  const audioAbortRef = useRef<AbortController | null>(null);
  const [audioNotice, setAudioNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [reminderPrefs, setReminderPrefs] = useState<DailyReminderPrefs>(() =>
    loadDailyReminderPrefs()
  );
  const [dueSrsCount, setDueSrsCount] = useState<number>(() => countDueSrsCards());
  const [srsSummary, setSrsSummary] = useState<GlobalSrsSummary>(() =>
    summarizeGlobalSrsQueue(
      safeLocalStorage.getJSON<Record<string, SrsRecord>>(SRS_STORAGE_KEY, {}),
      formatLocalDate(new Date())
    )
  );
  const [notifPermission, setNotifPermission] = useState<string>(() =>
    typeof window !== 'undefined' && 'Notification' in window
      ? Notification.permission
      : 'unsupported'
  );

  const selectedAudioReciter =
    RECITERS_LIST.find((r) => r.id === audioReciterId) || RECITERS_LIST[0];

  const refreshAudioInventory = async (reciterServerKey = selectedAudioReciter.serverKey) => {
    const inv = await getCachedAudioInventory(reciterServerKey);
    setAudioInventory(inv);
  };

  const refreshMetrics = () => {
    const loaded = loadFaithStats();
    setStats(loaded);
    setHeatmapData(generateRealHeatmapData(loaded.history));
    setJournalNotesCount(safeLocalStorage.getJSON<unknown[]>('bayan_journal_notes', []).length);
    setPersonalPlan(loadPersonalKhatmaPlan());
    setDueSrsCount(countDueSrsCards());
    setSrsSummary(
      summarizeGlobalSrsQueue(
        safeLocalStorage.getJSON<Record<string, SrsRecord>>(SRS_STORAGE_KEY, {}),
        formatLocalDate(new Date())
      )
    );
  };

  const refreshOfflineLibrary = async (targetRiwayah: RiwayahId = offlineRiwayah) => {
    try {
      const summary = await getOfflineLibrarySummary();
      setLibrarySummary(summary);
      setCachedSurahsCount(summary.surahsByRiwayah[targetRiwayah] ?? 0);
    } catch {
      const count = await getOfflineCachedSurahsCount(targetRiwayah).catch(() => 0);
      setCachedSurahsCount(count);
    }
  };

  useEffect(() => {
    refreshMetrics();
    void refreshOfflineLibrary('hafs');
    const onPlanSync = () => setPersonalPlan(loadPersonalKhatmaPlan());
    const onAutoSyncEvent = () => {
      setAutoCloudSync(loadAutoCloudSyncEnabled());
      setLastAutoSyncAt(getLastAutoCloudSyncAt());
    };
    const onReminderEvent = () => {
      setReminderPrefs(loadDailyReminderPrefs());
    };
    const onPersonalDataEvent = () => {
      refreshMetrics();
    };
    window.addEventListener(PERSONAL_KHATMA_EVENT, onPlanSync);
    window.addEventListener('storage', onPlanSync);
    window.addEventListener(AUTO_CLOUD_SYNC_EVENT, onAutoSyncEvent);
    window.addEventListener(REMINDER_PREFS_EVENT, onReminderEvent);
    window.addEventListener(PERSONAL_DATA_CHANGED_EVENT, onPersonalDataEvent);
    return () => {
      window.removeEventListener(PERSONAL_KHATMA_EVENT, onPlanSync);
      window.removeEventListener('storage', onPlanSync);
      window.removeEventListener(AUTO_CLOUD_SYNC_EVENT, onAutoSyncEvent);
      window.removeEventListener(REMINDER_PREFS_EVENT, onReminderEvent);
      window.removeEventListener(PERSONAL_DATA_CHANGED_EVENT, onPersonalDataEvent);
      audioAbortRef.current?.abort();
      quranDownloadAbortRef.current?.abort();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!pendingBackup) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setPendingBackup(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [pendingBackup]);

  useEffect(() => {
    if (librarySummary) {
      setCachedSurahsCount(librarySummary.surahsByRiwayah[offlineRiwayah] ?? 0);
    } else {
      void getOfflineCachedSurahsCount(offlineRiwayah)
        .then(setCachedSurahsCount)
        .catch(() => {});
    }
  }, [offlineRiwayah, librarySummary]);

  useEffect(() => {
    void refreshAudioInventory(selectedAudioReciter.serverKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedAudioReciter.serverKey]);

  useEffect(() => {
    if (!cloudUser) {
      setCloudBackupSummary(null);
      return;
    }
    let cancelled = false;
    void loadUserBackupFromCloud(cloudUser.uid)
      .then((res) => {
        if (!cancelled) {
          setCloudBackupSummary(res?.summary ?? null);
        }
      })
      .catch(() => {
        // Non-fatal offline check
      });
    return () => {
      cancelled = true;
    };
  }, [cloudUser]);

  const handleSavePersonalBackupToCloud = async () => {
    if (!cloudUser || isCloudSyncing) return;
    setIsCloudSyncing(true);
    setBackupMessage(null);
    try {
      const payload = buildUserBackupPayload();
      const summary = await saveUserBackupToCloud(cloudUser.uid, payload);
      setCloudBackupSummary(summary);
      setBackupMessage({
        type: 'ok',
        text: t(
          'تم حفظ تقدمك الشخصي وخواطرك وعلاماتك في السحابة بنجاح.',
          'Saved your personal progress, Tadabbur notes, and bookmarks to the cloud.'
        ),
      });
    } catch (err) {
      setBackupMessage({
        type: 'err',
        text:
          err instanceof Error && err.message
            ? err.message
            : t(
                'تعذر حفظ النسخة في السحابة حالياً؛ تأكد من توثيق حساب Google.',
                'Could not save cloud backup right now; please verify your Google sign-in.'
              ),
      });
    } finally {
      setIsCloudSyncing(false);
    }
  };

  const handleFetchPersonalBackupFromCloud = async () => {
    if (!cloudUser || isCloudLoadingRestore) return;
    setIsCloudLoadingRestore(true);
    setBackupMessage(null);
    try {
      const res = await loadUserBackupFromCloud(cloudUser.uid);
      if (!res) {
        setBackupMessage({
          type: 'err',
          text: t(
            'لا توجد نسخة شخصية محفوظة في السحابة لهذا الحساب بعد.',
            'No cloud backup was found for this account yet.'
          ),
        });
        return;
      }
      setCloudBackupSummary(res.summary);
      setPendingBackup(res.backup);
    } catch {
      setBackupMessage({
        type: 'err',
        text: t(
          'تعذر جلب النسخة السحابية حالياً؛ حاول مجدداً عند اتصال الإنترنت.',
          'Could not retrieve your cloud backup right now.'
        ),
      });
    } finally {
      setIsCloudLoadingRestore(false);
    }
  };

  const handleDownloadOfflineQuran = async () => {
    if (isDownloadingQuran) return;
    const controller = new AbortController();
    quranDownloadAbortRef.current = controller;
    setIsDownloadingQuran(true);
    setBackupMessage(null);
    setDownloadProgress({ completed: 0, total: 114, failed: 0 });
    try {
      const targetMeta = getRiwayahMeta(offlineRiwayah);
      const res = await downloadFullQuranOffline(
        (progress) => {
          setDownloadProgress(progress);
        },
        offlineRiwayah,
        controller.signal
      );
      await refreshOfflineLibrary(offlineRiwayah);
      if (res.aborted) {
        setBackupMessage({
          type: 'ok',
          text: t(
            `تم إيقاف التنزيل بعد حفظ ${res.completed} سورة برواية ${targetMeta.shortAr}.`,
            `Download stopped after caching ${res.completed} Surahs (${targetMeta.shortEn}).`
          ),
        });
      } else if (res.failed === 0) {
        setBackupMessage({
          type: 'ok',
          text: t(
            `تم حفظ المصحف الكامل برواية ${targetMeta.shortAr} (${res.completed} سورة) محلياً للعمل دون اتصال.`,
            `Saved the complete ${targetMeta.shortEn} Mus'haf (${res.completed} Surahs) locally for offline use.`
          ),
        });
      } else {
        setBackupMessage({
          type: 'err',
          text: t(
            `تم حفظ ${res.completed} سورة وتعذر تحميل ${res.failed} سورة بسبب الشبكة.`,
            `Saved ${res.completed} Surahs; ${res.failed} failed to download due to network issues.`
          ),
        });
      }
    } finally {
      quranDownloadAbortRef.current = null;
      setIsDownloadingQuran(false);
    }
  };

  const handleDownloadAudioPack = async (preset: AudioPackPreset) => {
    if (isCachingAudioPack) return;
    const controller = new AbortController();
    audioAbortRef.current = controller;
    setIsCachingAudioPack(true);
    setActiveAudioPackId(preset.id);
    setAudioNotice(null);
    setAudioBatchProgress({
      completedAyahs: 0,
      totalAyahs: 1,
      completedSurahs: 0,
      totalSurahs: preset.surahNumbers.length,
    });

    try {
      const result = await cacheSurahsAudioBatch(
        selectedAudioReciter.serverKey,
        preset.surahNumbers,
        {
          signal: controller.signal,
          onProgress: (p) => {
            setAudioBatchProgress({
              completedAyahs: p.completedAyahs,
              totalAyahs: Math.max(1, p.totalAyahs),
              completedSurahs: p.completedSurahs,
              totalSurahs: p.totalSurahs,
            });
          },
        }
      );
      await refreshAudioInventory(selectedAudioReciter.serverKey);
      if (result.aborted) {
        setAudioNotice({
          type: 'ok',
          text: t(
            `تم إيقاف التنزيل بعد حفظ ${result.completedSurahs} سورة.`,
            `Download stopped after caching ${result.completedSurahs} Surahs.`
          ),
        });
      } else if (result.failedSurahs === 0) {
        setAudioNotice({
          type: 'ok',
          text: t(
            `اكتمل حفظ ${isEnglish ? preset.titleEn : preset.titleAr} بصوت ${getReciterDisplayName(selectedAudioReciter, lang)}.`,
            `Cached ${preset.titleEn} by ${getReciterDisplayName(selectedAudioReciter, lang)} for offline listening.`
          ),
        });
      } else {
        setAudioNotice({
          type: 'err',
          text: t(
            `تم حفظ ${result.completedSurahs} سورة وتعذر حفظ ${result.failedSurahs} سورة بسبب الشبكة.`,
            `Cached ${result.completedSurahs} Surahs; ${result.failedSurahs} failed due to network issues.`
          ),
        });
      }
    } catch {
      setAudioNotice({
        type: 'err',
        text: t(
          'تعذر تنزيل الحزمة الصوتية حالياً؛ تأكد من اتصال الإنترنت.',
          'Could not download the audio pack right now; please check your connection.'
        ),
      });
    } finally {
      audioAbortRef.current = null;
      setIsCachingAudioPack(false);
      setActiveAudioPackId(null);
    }
  };

  const handleClearAudioCache = async () => {
    if (isCachingAudioPack) return;
    await clearAllCachedAudio();
    await refreshAudioInventory(selectedAudioReciter.serverKey);
    setAudioNotice({
      type: 'ok',
      text: t(
        'تم تفريغ ذاكرة التلاوات الصوتية المحلية بنجاح.',
        'Cleared locally cached recitation audio files.'
      ),
    });
  };

  const handleToggleBrowserNotifications = async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      setNotifPermission('unsupported');
      return;
    }
    if (reminderPrefs.browserNotifications) {
      const updated = saveDailyReminderPrefs({
        ...reminderPrefs,
        browserNotifications: false,
      });
      setReminderPrefs(updated);
      return;
    }
    let perm = Notification.permission;
    if (perm === 'default') {
      try {
        perm = await Notification.requestPermission();
      } catch {
        perm = 'denied';
      }
    }
    setNotifPermission(perm);
    if (perm === 'granted') {
      const updated = saveDailyReminderPrefs({
        ...reminderPrefs,
        enabled: true,
        browserNotifications: true,
      });
      setReminderPrefs(updated);
    }
  };

  const handleExportBackup = () => {
    const payload = buildUserBackupPayload();
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `bayan-backup-${new Date().toISOString().slice(0, 10)}.json`;
    link.click();
    URL.revokeObjectURL(url);
    setBackupMessage({
      type: 'ok',
      text: t(
        'تم تنزيل ملف النسخ الاحتياطي لبياناتك بنجاح.',
        'Your backup file was downloaded successfully.'
      ),
    });
  };

  const handleImportBackup = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      if (file.size > MAX_BACKUP_FILE_BYTES) {
        setBackupMessage({
          type: 'err',
          text: t(
            'حجم ملف النسخة الاحتياطية يتجاوز الحد الأقصى المسموح به (5 ميجابايت).',
            'Backup file exceeds the maximum allowed size (5 MB).'
          ),
        });
        return;
      }
      const text = await file.text();
      const parsed = validateAndParseUserBackup(text);
      if (!parsed.ok) {
        setBackupMessage({
          type: 'err',
          text: isEnglish
            ? parsed.error.includes('JSON')
              ? 'Could not read the file: please choose a valid JSON backup.'
              : parsed.error.includes('5')
              ? 'Backup file exceeds the maximum allowed size (5 MB).'
              : 'Invalid backup file format or not a Bayan backup.'
            : parsed.error,
        });
        return;
      }
      setPendingBackup(parsed.data);
      setBackupMessage(null);
    } catch {
      setBackupMessage({
        type: 'err',
        text: t(
          'حدث خطأ أثناء قراءة ملف النسخة الاحتياطية.',
          'An error occurred while reading the backup file.'
        ),
      });
    } finally {
      e.target.value = '';
    }
  };

  const handleConfirmRestore = async () => {
    if (!pendingBackup || isRestoringBackup) return;
    setIsRestoringBackup(true);
    try {
      const counts = await restoreUserBackupData(pendingBackup);
      refreshMetrics();
      onBackupRestored?.(pendingBackup);
      setPendingBackup(null);
      setBackupMessage(
        counts.persistedOk
          ? {
              type: 'ok',
              text: t(
                `تمت الاستعادة بنجاح: ${counts.notesCount} خواطر، ${counts.bookmarksCount} علامات، ${counts.srsCount} بطاقة حفظ.`,
                `Restored successfully: ${counts.notesCount} notes, ${counts.bookmarksCount} bookmarks, ${counts.srsCount} Hifz cards.`
              ),
            }
          : {
              type: 'err',
              text: t(
                'تم استرجاع النسخة في الجلسة ولكن امتلأت سعة تخزين المتصفح المحلية — قد لا تُحفظ بعض الحقول بعد التحديث.',
                'Restored in session, but browser local storage quota is full — some fields may not persist after refresh.'
              ),
            }
      );
    } catch {
      setBackupMessage({
        type: 'err',
        text: t('تعذر إتمام استعادة النسخة الاحتياطية.', 'Could not complete backup restoration.'),
      });
    } finally {
      setIsRestoringBackup(false);
    }
  };

  return {
    stats,
    heatmapData,
    hoveredDay,
    setHoveredDay,
    journalNotesCount,
    offlineRiwayah,
    setOfflineRiwayah,
    librarySummary,
    cachedSurahsCount,
    isDownloadingQuran,
    downloadProgress,
    quranDownloadAbortRef,
    backupMessage,
    pendingBackup,
    setPendingBackup,
    isRestoringBackup,
    personalPlan,
    fileInputRef,
    cloudUser,
    isCloudSigningIn,
    cloudAuthError,
    signInWithGoogle,
    signOutUser,
    cloudBackupSummary,
    isCloudSyncing,
    isCloudLoadingRestore,
    autoCloudSync,
    setAutoCloudSync,
    lastAutoSyncAt,
    audioReciterId,
    setAudioReciterId,
    audioInventory,
    isCachingAudioPack,
    activeAudioPackId,
    audioBatchProgress,
    audioAbortRef,
    audioNotice,
    reminderPrefs,
    setReminderPrefs,
    dueSrsCount,
    srsSummary,
    notifPermission,
    handleSavePersonalBackupToCloud,
    handleFetchPersonalBackupFromCloud,
    handleDownloadOfflineQuran,
    handleDownloadAudioPack,
    handleClearAudioCache,
    handleToggleBrowserNotifications,
    handleExportBackup,
    handleImportBackup,
    handleConfirmRestore,
  };
}
