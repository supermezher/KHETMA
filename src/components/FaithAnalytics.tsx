import React, { useState, useEffect, useRef } from 'react';
import {
  Bell,
  BookOpen,
  Calendar,
  Check,
  AlertCircle,
  Cloud,
  CloudDownload,
  CloudUpload,
  Download,
  Flame,
  HardDriveDownload,
  LogIn,
  Play,
  ShieldAlert,
  Trash2,
  TrendingUp,
  Trophy,
  Upload,
  Volume2,
  CheckCircle,
  Clock,
  X,
} from 'lucide-react';
import {
  formatLocalDate,
  loadFaithStats,
  generateRealHeatmapData,
  FaithStats,
  HeatmapDay
} from '../data/faithAnalyticsService';
import {
  downloadFullQuranOffline,
  getOfflineCachedSurahsCount,
  getOfflineLibrarySummary,
  OfflineLibrarySummary,
} from '../data/quranService';
import { RIWAYAT_LIST, RiwayahId, getRiwayahMeta } from '../data/quranEditions';
import { RECITERS_LIST, getReciterDisplayName, getRecitersByRiwayah } from '../data/reciters';
import { formatStorageBytes } from '../utils/phase4Helpers';
import {
  AUDIO_PACK_PRESETS,
  AudioPackPreset,
  CachedAudioInventory,
  cacheSurahsAudioBatch,
  clearAllCachedAudio,
  getCachedAudioInventory,
} from '../utils/audioOfflineCache';
import {
  PERSONAL_DATA_CHANGED_EVENT,
  AUTO_CLOUD_SYNC_EVENT,
  countDueSrsCards,
  DailyReminderPrefs,
  getLastAutoCloudSyncAt,
  loadAutoCloudSyncEnabled,
  loadDailyReminderPrefs,
  REMINDER_PREFS_EVENT,
  sanitizeReminderTimeHHMM,
  saveAutoCloudSyncEnabled,
  saveDailyReminderPrefs,
} from '../utils/wirdReminders';
import { loadLastReadingPosition } from '../utils/appTheme';
import { SRS_STORAGE_KEY, SrsRecord } from '../utils/memorizationHelpers';
import {
  GlobalSrsSummary,
  resolveWirdResumeTarget,
  summarizeGlobalSrsQueue,
} from '../utils/phase6Helpers';
import { safeLocalStorage } from '../utils/safeStorage';
import {
  BayanUserBackup,
  MAX_BACKUP_FILE_BYTES,
  buildUserBackupPayload,
  validateAndParseUserBackup,
  restoreUserBackupData
} from '../utils/userBackup';
import {
  getDailyWirdSummary,
  KhatmaPlan,
  loadPersonalKhatmaPlan,
  PERSONAL_KHATMA_EVENT,
} from '../utils/personalKhatma';
import { formatAppNumber, formatLocalizedDigits, useLanguage } from '../utils/i18n';
import { useFirebaseAuth } from './FirebaseProvider';
import {
  CloudUserBackupSummary,
  loadUserBackupFromCloud,
  saveUserBackupToCloud,
} from '../data/firestoreCloudSync';

interface FaithAnalyticsProps {
  onClose?: () => void;
  onBackupRestored?: (backup: BayanUserBackup) => void;
  onNavigateView?: (
    view: 'mushaf' | 'memorization' | 'kids' | 'translations' | 'ruqyah' | 'mood' | 'analytics' | 'khatma' | 'tajweed' | 'journal'
  ) => void;
  onNavigateToAyah?: (surahNumber: number, ayahNumber: number) => void;
  onStartHifzReview?: (surahNumber: number, ayahNumber: number) => void;
  onOpenKhatmaPlanner?: () => void;
}

export const FaithAnalytics: React.FC<FaithAnalyticsProps> = ({
  onBackupRestored,
  onNavigateView,
  onNavigateToAyah,
  onStartHifzReview,
  onOpenKhatmaPlanner,
}) => {
  const { lang, isEnglish, t } = useLanguage();
  const [stats, setStats] = useState<FaithStats>(() => loadFaithStats());
  const [heatmapData, setHeatmapData] = useState<HeatmapDay[]>(() =>
    generateRealHeatmapData(stats.history)
  );
  const [hoveredDay, setHoveredDay] = useState<HeatmapDay | null>(null);

  const [journalNotesCount, setJournalNotesCount] = useState<number>(
    () => safeLocalStorage.getJSON<unknown[]>('bayan_journal_notes', []).length
  );

  // Offline bundle & backup management state
  const [offlineRiwayah, setOfflineRiwayah] = useState<RiwayahId>('hafs');
  const [librarySummary, setLibrarySummary] = useState<OfflineLibrarySummary | null>(null);
  const [cachedSurahsCount, setCachedSurahsCount] = useState<number>(4);
  const [isDownloadingQuran, setIsDownloadingQuran] = useState<boolean>(false);
  const [downloadProgress, setDownloadProgress] = useState<{ completed: number; total: number; failed: number } | null>(null);
  const quranDownloadAbortRef = useRef<AbortController | null>(null);
  const [backupMessage, setBackupMessage] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [pendingBackup, setPendingBackup] = useState<BayanUserBackup | null>(null);
  const [isRestoringBackup, setIsRestoringBackup] = useState<boolean>(false);
  const [personalPlan, setPersonalPlan] = useState<KhatmaPlan | null>(() => loadPersonalKhatmaPlan());
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Personal Google Cloud Backup Sync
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
  const [lastAutoSyncAt, setLastAutoSyncAt] = useState<string | null>(() => getLastAutoCloudSyncAt());

  // Offline Audio Batch Manager state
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

  // Daily Wird & Hifz Reminder Settings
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
    typeof window !== 'undefined' && 'Notification' in window ? Notification.permission : 'unsupported'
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
      // Show explicit confirmation before overwriting existing notes, bookmarks, or SRS progress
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
        text: t(
          'تعذر إتمام استعادة النسخة الاحتياطية.',
          'Could not complete backup restoration.'
        ),
      });
    } finally {
      setIsRestoringBackup(false);
    }
  };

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

  const khatmaPercentage = Math.round((stats.currentKhatmaPage / 604) * 100);

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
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
          <div className="text-2xl font-bold text-[#1B1A17] dark:text-[#F6EFDD] font-mono tabular-nums">{formatAppNumber(stats.totalAyahs, lang)}</div>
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

        {onNavigateView ? (
          <button
            type="button"
            onClick={() => onNavigateView('journal')}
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
            <span>{t('مرر المؤشر فوق المربعات لعرض نشاطك المسجل في ذلك اليوم', 'Hover over squares to view your recorded activity for that day')}</span>
          )}
        </div>
      </div>

      {/* Offline Quran Storage & Data Backup Section */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Offline Library & Multi-Riwayah Storage Manager */}
        <div className="p-5 rounded-3xl bg-[#FBF7EE] dark:bg-[#10161f]/90 border border-[#8A6418]/25 dark:border-slate-800 shadow-lg space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-bold text-[#1B1A17] dark:text-[#F6EFDD] text-sm flex items-center gap-2">
              <HardDriveDownload className="w-4 h-4 text-[#8A6418] dark:text-[#D9B45A]" />
              <span>{t("مكتبة المصحف والعمل دون اتصال", "Offline Mus'haf & Library Manager")}</span>
            </h3>
            <span className="text-xs text-[#8A6418] dark:text-[#D9B45A] font-mono tabular-nums font-bold">
              {formatLocalizedDigits(cachedSurahsCount, lang)} / {formatLocalizedDigits(114, lang)} {t('سورة', 'Surahs')}
            </span>
          </div>

          <p className="text-xs text-[#5C5549] dark:text-slate-400 leading-relaxed">
            {t(
              'اختر الرواية القرآنية لتنزيل المصحف الكامل محلياً للقراءة والبحث وكشف المتشابهات دون إنترنت.',
              "Choose a Quranic narration to download the complete 114 Surahs locally for offline reading, search, and Mutashabihat matching."
            )}
          </p>

          <div className="flex flex-wrap items-center gap-2">
            <label
              htmlFor="offline-riwayah-select"
              className="text-xs font-semibold text-[#5C5549] dark:text-slate-300 whitespace-nowrap"
            >
              {t('الرواية:', 'Narration:')}
            </label>
            <select
              id="offline-riwayah-select"
              value={offlineRiwayah}
              disabled={isDownloadingQuran}
              onChange={(e) => setOfflineRiwayah(e.target.value as RiwayahId)}
              className="flex-1 min-w-[180px] min-h-[40px] px-3 py-1.5 rounded-xl bg-[#EFE6D1] dark:bg-slate-950 border border-[#8A6418]/25 dark:border-slate-700 text-xs font-semibold text-[#1B1A17] dark:text-[#F6EFDD] outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
            >
              {RIWAYAT_LIST.map((r) => {
                const countForR = librarySummary?.surahsByRiwayah[r.id] ?? (r.id === 'hafs' ? cachedSurahsCount : 0);
                return (
                  <option key={r.id} value={r.id}>
                    {lang === 'ar'
                      ? `${r.nameAr} (${formatLocalizedDigits(countForR, lang)} / ${formatLocalizedDigits(114, lang)})`
                      : `${r.nameEn} (${countForR}/114)`}
                  </option>
                );
              })}
            </select>
          </div>

          {/* Local IndexedDB Cache & Device Quota Summary */}
          {librarySummary && (
            <div className="p-3 rounded-2xl bg-[#F6EFDD] dark:bg-slate-950/70 border border-[#8A6418]/20 dark:border-slate-800 space-y-2 text-[11px]">
              <div className="flex flex-wrap items-center justify-between gap-2 text-[#5C5549] dark:text-slate-300 tabular-nums">
                <span>
                  {t(
                    `الصفحات المحفوظة: ${formatLocalizedDigits(librarySummary.cachedPagesCount, lang)} · التفاسير: ${formatLocalizedDigits(librarySummary.cachedTafsirsCount, lang)}`,
                    `Cached pages: ${librarySummary.cachedPagesCount} · Tafsir items: ${librarySummary.cachedTafsirsCount}`
                  )}
                </span>
                {librarySummary.storageEstimate && (
                  <span className="font-bold text-[#1F3A6E] dark:text-[#648CD4]">
                    {formatStorageBytes(librarySummary.storageEstimate.usageBytes, lang)} /{' '}
                    {formatStorageBytes(librarySummary.storageEstimate.quotaBytes, lang)}
                  </span>
                )}
              </div>
              {librarySummary.storageEstimate && librarySummary.storageEstimate.quotaBytes > 0 && (
                <div className="w-full h-1.5 rounded-full bg-[#E5DBBF] dark:bg-slate-900 overflow-hidden">
                  <div
                    className="h-full bg-[#1F3A6E] dark:bg-[#648CD4]"
                    style={{
                      width: `${Math.min(
                        100,
                        Math.max(
                          2,
                          Math.round(
                            (librarySummary.storageEstimate.usageBytes /
                              librarySummary.storageEstimate.quotaBytes) *
                              100
                          )
                        )
                      )}%`,
                    }}
                  />
                </div>
              )}
            </div>
          )}

          {downloadProgress && isDownloadingQuran && (
            <div className="space-y-1.5">
              <div className="w-full h-2 bg-[#E5DBBF] dark:bg-slate-950 rounded-full overflow-hidden border border-[#8A6418]/20 dark:border-slate-800">
                <div
                  className="h-full bg-[#D9B45A] transition-all"
                  style={{ width: `${Math.round(((downloadProgress.completed + downloadProgress.failed) / downloadProgress.total) * 100)}%` }}
                />
              </div>
              <div className="flex items-center justify-between gap-2 text-[11px] text-[#5C5549] dark:text-slate-400 tabular-nums">
                <span>
                  {t(
                    `تم تحميل ${formatLocalizedDigits(downloadProgress.completed, lang)} من ${formatLocalizedDigits(downloadProgress.total, lang)} سورة (${getRiwayahMeta(offlineRiwayah).shortAr})…`,
                    `Downloaded ${downloadProgress.completed} of ${downloadProgress.total} Surahs (${getRiwayahMeta(offlineRiwayah).shortEn})…`
                  )}
                </span>
              </div>
            </div>
          )}

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleDownloadOfflineQuran}
              disabled={isDownloadingQuran}
              className="flex-1 min-h-[44px] py-2.5 px-4 rounded-xl bg-[#1F3A6E] hover:bg-[#2E5499] disabled:opacity-60 text-[#F6EFDD] border border-[#648CD4]/40 text-xs font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
            >
              <HardDriveDownload className="w-4 h-4 shrink-0" />
              <span>
                {isDownloadingQuran
                  ? t('جارٍ التنزيل المحلي…', 'Downloading locally…')
                  : cachedSurahsCount >= 114
                    ? t(
                        `تحديث ${getRiwayahMeta(offlineRiwayah).shortAr} (١١٤ سورة)`,
                        `Update ${getRiwayahMeta(offlineRiwayah).shortEn} (114 Surahs)`
                      )
                    : t(
                        `تنزيل ${getRiwayahMeta(offlineRiwayah).shortAr} دون اتصال`,
                        `Download ${getRiwayahMeta(offlineRiwayah).shortEn} Offline`
                      )}
              </span>
            </button>

            {isDownloadingQuran && (
              <button
                type="button"
                onClick={() => quranDownloadAbortRef.current?.abort()}
                className="min-h-[44px] px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
              >
                {t('إيقاف', 'Stop')}
              </button>
            )}
          </div>
        </div>

        {/* Backup & Restore User Data */}
        <div className="p-5 rounded-3xl bg-[#FBF7EE] dark:bg-[#10161f]/90 border border-[#8A6418]/25 dark:border-slate-800 shadow-lg space-y-3">
          <h3 className="font-bold text-[#1B1A17] dark:text-[#F6EFDD] text-sm flex items-center gap-2">
            <Download className="w-4 h-4 text-[#1F3A6E] dark:text-[#648CD4]" />
            <span>{t('النسخ الاحتياطي والاستعادة لبياناتك', 'Backup & Restore Your Data')}</span>
          </h3>
          <p className="text-xs text-[#5C5549] dark:text-slate-400 leading-relaxed">
            {t(
              'احفظ نسخة من مفكرة التدبر، العلامات المرجعية، تفضيلات المصحف، خطة الحفظ المتباعد، وسجل الختمات في ملف JSON أو استعدها على جهاز آخر.',
              "Export your Tadabbur notes, bookmarks, Mus'haf preferences, SRS Hifz cards, and Khatma logs to a JSON file or restore them on another device."
            )}
          </p>

          <div className="grid grid-cols-2 gap-2.5 pt-1">
            <button
              type="button"
              onClick={handleExportBackup}
              className="min-h-[42px] py-2.5 px-3 rounded-xl bg-[#EFE6D1] hover:bg-[#E4D7BA] dark:bg-slate-800 dark:hover:bg-slate-700 border border-[#8A6418]/25 dark:border-slate-700 text-[#1B1A17] dark:text-[#F6EFDD] text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
            >
              <Download className="w-3.5 h-3.5 text-[#8A6418] dark:text-[#D9B45A]" />
              <span>{t('تصدير نسخة (.json)', 'Export Backup (.json)')}</span>
            </button>

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="min-h-[42px] py-2.5 px-3 rounded-xl bg-[#EFE6D1] hover:bg-[#E4D7BA] dark:bg-slate-800 dark:hover:bg-slate-700 border border-[#8A6418]/25 dark:border-slate-700 text-[#1B1A17] dark:text-[#F6EFDD] text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
            >
              <Upload className="w-3.5 h-3.5 text-[#1F3A6E] dark:text-[#648CD4]" />
              <span>{t('استيراد واستعادة', 'Import & Restore')}</span>
            </button>

            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              onChange={handleImportBackup}
              className="hidden"
            />
          </div>

          {pendingBackup && (
            <div
              role="region"
              aria-live="polite"
              aria-label={t('تأكيد استبدال البيانات الحالية', 'Confirm Replacing Current Data')}
              className="p-3.5 rounded-2xl bg-amber-50 dark:bg-amber-950/35 border border-[#8A6418]/40 dark:border-[#D9B45A]/45 space-y-2.5"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-bold text-[#8A6418] dark:text-[#D9B45A]">
                  <ShieldAlert className="w-4 h-4 shrink-0" />
                  <span>{t('تأكيد استبدال البيانات الحالية', 'Confirm Replacing Current Data')}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setPendingBackup(null)}
                  aria-label={t('إلغاء الاستعادة', 'Cancel Restore')}
                  className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-[#5C5549] hover:text-[#1B1A17] hover:bg-[#8A6418]/10 dark:text-slate-400 dark:hover:text-white cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
              <p className="text-[11px] text-[#5C5549] dark:text-slate-300 leading-relaxed">
                {t(
                  <>
                    سيتم استعادة{' '}
                    <strong>{pendingBackup.journalNotes.length}</strong> خواطر،{' '}
                    <strong>{Object.keys(pendingBackup.bookmarks).length}</strong> علامات مرجعية، و
                    <strong>{Object.keys(pendingBackup.memorizationSrs).length}</strong> بطاقة حفظ فوق السجلات الحالية.
                  </>,
                  <>
                    This will restore{' '}
                    <strong>{pendingBackup.journalNotes.length}</strong> notes,{' '}
                    <strong>{Object.keys(pendingBackup.bookmarks).length}</strong> bookmarks, and{' '}
                    <strong>{Object.keys(pendingBackup.memorizationSrs).length}</strong> Hifz SRS cards over current records.
                  </>
                )}
              </p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleConfirmRestore}
                  disabled={isRestoringBackup}
                  className="flex-1 min-h-[40px] py-1.5 px-3 rounded-xl bg-[#D9B45A] hover:bg-[#e3be69] text-[#1B1A17] text-xs font-bold transition-colors cursor-pointer disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
                >
                  {isRestoringBackup
                    ? t('جارٍ الاستعادة...', 'Restoring...')
                    : t('تأكيد الاستعادة الآن', 'Confirm Restore')}
                </button>
                <button
                  type="button"
                  onClick={() => setPendingBackup(null)}
                  className="min-h-[40px] py-1.5 px-3 rounded-xl bg-[#EFE6D1] hover:bg-[#E4D7BA] dark:bg-slate-800 dark:hover:bg-slate-700 text-[#1B1A17] dark:text-slate-200 text-xs font-semibold cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
                >
                  {t('إلغاء', 'Cancel')}
                </button>
              </div>
            </div>
          )}

          {backupMessage && (
            <div
              className={`p-2.5 rounded-xl border text-xs flex items-center gap-2 ${
                backupMessage.type === 'ok'
                  ? 'bg-[#1F3A6E]/10 border-[#1F3A6E]/30 text-[#1B1A17] dark:bg-[#172848]/70 dark:border-[#648CD4]/40 dark:text-[#F6EFDD]'
                  : 'bg-rose-50 border-rose-500/40 text-rose-800 dark:bg-rose-950/50 dark:text-rose-200'
              }`}
            >
              {backupMessage.type === 'ok' ? <Check className="w-3.5 h-3.5 shrink-0 text-[#8A6418] dark:text-[#D9B45A]" /> : <AlertCircle className="w-3.5 h-3.5 shrink-0 text-rose-500 dark:text-rose-400" />}
              <span>{backupMessage.text}</span>
            </div>
          )}

          {/* Personal Google Cloud Sync Strip */}
          <div className="pt-3 mt-1 border-t border-[#8A6418]/20 dark:border-slate-800 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-bold text-[#1B1A17] dark:text-[#F6EFDD]">
                <Cloud className="w-4 h-4 text-[#1F3A6E] dark:text-[#648CD4]" />
                <span>
                  {cloudUser
                    ? t(
                        `مزامنة السحابة (${cloudUser.displayName || cloudUser.email || ''})`,
                        `Cloud Sync (${cloudUser.displayName || cloudUser.email || ''})`
                      )
                    : t('المزامنة السحابية عبر الأجهزة (Google)', 'Cross-Device Cloud Sync (Google)')}
                </span>
              </div>
              {cloudUser && (
                <button
                  type="button"
                  onClick={() => void signOutUser()}
                  className="min-h-[40px] px-3 rounded-lg text-[11px] font-semibold text-[#5C5549] hover:text-[#1B1A17] hover:bg-black/5 dark:text-slate-400 dark:hover:text-white dark:hover:bg-white/5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
                >
                  {t('تسجيل خروج', 'Sign Out')}
                </button>
              )}
            </div>

            {cloudAuthError && (
              <p className="text-[11px] text-rose-700 dark:text-rose-300">{cloudAuthError}</p>
            )}

            {cloudUser ? (
              <>
                {cloudBackupSummary ? (
                  <p className="text-[11px] text-[#5C5549] dark:text-slate-300 tabular-nums">
                    {t(
                      `آخر نسخة سحابية: ${cloudBackupSummary.exportedAt.slice(0, 10)} · ${cloudBackupSummary.notesCount} خواطر · ${cloudBackupSummary.bookmarksCount} علامات · ${cloudBackupSummary.srsCount} بطاقات حفظ`,
                      `Last cloud backup: ${cloudBackupSummary.exportedAt.slice(0, 10)} · ${cloudBackupSummary.notesCount} notes · ${cloudBackupSummary.bookmarksCount} bookmarks · ${cloudBackupSummary.srsCount} Hifz cards`
                    )}
                  </p>
                ) : (
                  <p className="text-[11px] text-[#5C5549] dark:text-slate-400">
                    {t(
                      'ارفع بياناتك الآن لتتمكن من استعادتها على أي جهاز آخر بحسابك.',
                      'Upload your data now so you can restore it on any other device with your account.'
                    )}
                  </p>
                )}

                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    disabled={isCloudSyncing}
                    onClick={() => void handleSavePersonalBackupToCloud()}
                    className="min-h-[40px] px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
                  >
                    <CloudUpload className="w-3.5 h-3.5" />
                    <span>{isCloudSyncing ? t('جارٍ الرفع...', 'Uploading...') : t('رفع وحفظ في السحابة', 'Save to Cloud')}</span>
                  </button>

                  <button
                    type="button"
                    disabled={isCloudLoadingRestore}
                    onClick={() => void handleFetchPersonalBackupFromCloud()}
                    className="min-h-[40px] px-3 py-2 rounded-xl bg-[#1F3A6E] hover:bg-[#2E5499] disabled:opacity-50 text-[#F6EFDD] border border-[#648CD4]/40 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
                  >
                    <CloudDownload className="w-3.5 h-3.5 text-[#D9B45A]" />
                    <span>{isCloudLoadingRestore ? t('جارٍ الجلب...', 'Fetching...') : t('استعادة من السحابة', 'Restore from Cloud')}</span>
                  </button>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px]">
                  <label className="inline-flex items-center gap-2 min-h-[40px] text-[#1B1A17] dark:text-slate-200 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={autoCloudSync}
                      onChange={(e) => setAutoCloudSync(saveAutoCloudSyncEnabled(e.target.checked))}
                      className="accent-[#1F3A6E] dark:accent-[#D9B45A] w-4 h-4 rounded cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
                    />
                    <span className="font-semibold">
                      {t('مزامنة تلقائية في الخلفية عند أي تعديل', 'Auto-sync changes in background')}
                    </span>
                  </label>
                  {lastAutoSyncAt && (
                    <span className="text-[#5C5549] dark:text-slate-400 tabular-nums">
                      {t(
                        `آخر مزامنة تلقائية: ${lastAutoSyncAt.slice(0, 16).replace('T', ' ')}`,
                        `Auto-synced: ${lastAutoSyncAt.slice(0, 16).replace('T', ' ')}`
                      )}
                    </span>
                  )}
                </div>
              </>
            ) : (
              <button
                type="button"
                disabled={isCloudSigningIn}
                onClick={() => void signInWithGoogle()}
                className="w-full min-h-[40px] px-3.5 py-2 rounded-xl bg-[#1F3A6E] hover:bg-[#2E5499] disabled:opacity-50 text-[#F6EFDD] border border-[#648CD4]/40 text-xs font-bold flex items-center justify-center gap-2 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
              >
                <LogIn className="w-3.5 h-3.5 text-[#D9B45A]" />
                <span>{isCloudSigningIn ? t('جارٍ الدخول...', 'Signing in...') : t('ربط حساب Google للمزامنة السحابية', 'Connect Google for Cloud Sync')}</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Offline Audio Manager & Daily Wird Reminders */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Batch Offline Audio Cache Manager */}
        <div className="p-5 rounded-3xl bg-[#FBF7EE] dark:bg-[#10161f]/90 border border-[#8A6418]/25 dark:border-slate-800 shadow-lg space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-bold text-[#1B1A17] dark:text-[#F6EFDD] text-sm flex items-center gap-2">
              <Volume2 className="w-4 h-4 text-[#8A6418] dark:text-[#D9B45A]" />
              <span>{t('حفظ التلاوات الصوتية دون اتصال', 'Offline Audio Recitation Manager')}</span>
            </h3>
            <span className="text-xs text-[#8A6418] dark:text-[#D9B45A] font-mono tabular-nums">
              {t(
                `${formatLocalizedDigits(audioInventory.cachedSurahsCountForReciter, lang)} سورة · ${formatLocalizedDigits(audioInventory.totalFiles, lang)} مقطع`,
                `${audioInventory.cachedSurahsCountForReciter} Surahs · ${audioInventory.totalFiles} clips`
              )}
            </span>
          </div>

          <p className="text-xs text-[#5C5549] dark:text-slate-400 leading-relaxed">
            {t(
              'نزّل تلاوة جزء عمّ أو السور المختارة دفعة واحدة للاستماع والمراجعة في السفر أو عند انقطاع الإنترنت.',
              "Download Juz 'Amma or essential Surahs in bulk for offline playback while traveling or away from Wi-Fi."
            )}
          </p>

          <div className="flex flex-wrap items-center gap-2">
            <label
              htmlFor="offline-audio-reciter"
              className="text-xs font-semibold text-[#5C5549] dark:text-slate-300 whitespace-nowrap"
            >
              {t('القارئ:', 'Reciter:')}
            </label>
            <select
              id="offline-audio-reciter"
              value={audioReciterId}
              disabled={isCachingAudioPack}
              onChange={(e) => setAudioReciterId(e.target.value)}
              className="flex-1 min-w-[180px] min-h-[40px] px-3 py-1.5 rounded-xl bg-[#EFE6D1] dark:bg-slate-950 border border-[#8A6418]/25 dark:border-slate-700 text-xs font-semibold text-[#1B1A17] dark:text-[#F6EFDD] outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
            >
              <optgroup label={t('برواية حفص عن عاصم', 'Hafs an Asim')}>
                {getRecitersByRiwayah('hafs').map((r) => (
                  <option key={r.id} value={r.id}>
                    {getReciterDisplayName(r, lang)}
                  </option>
                ))}
              </optgroup>
              <optgroup label={t('برواية ورش عن نافع', 'Warsh an Nafi')}>
                {getRecitersByRiwayah('warsh').map((r) => (
                  <option key={r.id} value={r.id}>
                    {getReciterDisplayName(r, lang)}
                  </option>
                ))}
              </optgroup>
            </select>
            {audioInventory.totalFiles > 0 && !isCachingAudioPack && (
              <button
                type="button"
                onClick={() => void handleClearAudioCache()}
                className="min-h-[40px] px-3 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/40 dark:hover:bg-rose-950/70 border border-rose-400/40 text-rose-700 dark:text-rose-300 text-xs font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>{t('تفريغ الصوت', 'Clear Audio')}</span>
              </button>
            )}
          </div>

          <div className="space-y-2">
            {AUDIO_PACK_PRESETS.map((preset) => {
              const isActivePack = isCachingAudioPack && activeAudioPackId === preset.id;
              return (
                <div
                  key={preset.id}
                  className="p-3 rounded-2xl bg-[#F6EFDD] dark:bg-slate-950/70 border border-[#8A6418]/20 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-[#1B1A17] dark:text-[#F6EFDD]">
                      {isEnglish ? preset.titleEn : preset.titleAr}
                    </div>
                    <div className="text-[11px] text-[#5C5549] dark:text-slate-400">
                      {isEnglish ? preset.subtitleEn : preset.subtitleAr}
                    </div>
                  </div>
                  {isActivePack ? (
                    <button
                      type="button"
                      onClick={() => audioAbortRef.current?.abort()}
                      className="min-h-[40px] px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
                    >
                      {t('إيقاف', 'Stop')}
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={isCachingAudioPack}
                      onClick={() => void handleDownloadAudioPack(preset)}
                      className="min-h-[40px] px-3 py-1.5 rounded-xl bg-[#1F3A6E] hover:bg-[#2E5499] disabled:opacity-50 text-[#F6EFDD] text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
                    >
                      <Download className="w-3.5 h-3.5 text-[#D9B45A]" />
                      <span>{t('تنزيل', 'Download')}</span>
                    </button>
                  )}
                </div>
              );
            })}
          </div>

          {isCachingAudioPack && audioBatchProgress && (
            <div className="space-y-1">
              <div className="w-full h-2 bg-[#E5DBBF] dark:bg-slate-950 rounded-full overflow-hidden border border-[#8A6418]/20 dark:border-slate-800">
                <div
                  className="h-full bg-[#D9B45A] transition-all"
                  style={{
                    width: `${Math.min(100, Math.round((audioBatchProgress.completedAyahs / Math.max(1, audioBatchProgress.totalAyahs)) * 100))}%`,
                  }}
                />
              </div>
              <div className="text-[11px] text-[#5C5549] dark:text-slate-400 tabular-nums">
                {t(
                  `تم حفظ ${formatLocalizedDigits(audioBatchProgress.completedSurahs, lang)} من ${formatLocalizedDigits(audioBatchProgress.totalSurahs, lang)} سورة (${formatLocalizedDigits(audioBatchProgress.completedAyahs, lang)}/${formatLocalizedDigits(audioBatchProgress.totalAyahs, lang)} آية)…`,
                  `Cached ${audioBatchProgress.completedSurahs}/${audioBatchProgress.totalSurahs} Surahs (${audioBatchProgress.completedAyahs}/${audioBatchProgress.totalAyahs} Ayahs)…`
                )}
              </div>
            </div>
          )}

          {audioNotice && (
            <div
              className={`p-2.5 rounded-xl border text-xs flex items-center gap-2 ${
                audioNotice.type === 'ok'
                  ? 'bg-[#1F3A6E]/10 border-[#1F3A6E]/30 text-[#1B1A17] dark:bg-[#172848]/70 dark:border-[#648CD4]/40 dark:text-[#F6EFDD]'
                  : 'bg-rose-50 border-rose-500/40 text-rose-800 dark:bg-rose-950/50 dark:text-rose-200'
              }`}
            >
              {audioNotice.type === 'ok' ? (
                <Check className="w-3.5 h-3.5 shrink-0 text-[#8A6418] dark:text-[#D9B45A]" />
              ) : (
                <AlertCircle className="w-3.5 h-3.5 shrink-0 text-rose-500 dark:text-rose-400" />
              )}
              <span>{audioNotice.text}</span>
            </div>
          )}
        </div>

        {/* Daily Wird & Hifz Review Reminders */}
        <div className="p-5 rounded-3xl bg-[#FBF7EE] dark:bg-[#10161f]/90 border border-[#8A6418]/25 dark:border-slate-800 shadow-lg space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-bold text-[#1B1A17] dark:text-[#F6EFDD] text-sm flex items-center gap-2">
              <Bell className="w-4 h-4 text-[#1F3A6E] dark:text-[#648CD4]" />
              <span>{t('التذكير اليومي بالورد ومراجعة الحفظ', 'Daily Wird & Hifz Review Reminders')}</span>
            </h3>
            <span className="text-xs font-mono tabular-nums text-[#5C5549] dark:text-slate-300">
              {dueSrsCount > 0
                ? t(
                    `${formatLocalizedDigits(dueSrsCount, lang)} آية للمراجعة`,
                    `${dueSrsCount} Ayahs due`
                  )
                : t('لا توجد آيات متأخرة', 'No overdue Ayahs')}
            </span>
          </div>

          <p className="text-xs text-[#5C5549] dark:text-slate-400 leading-relaxed">
            {t(
              'فعّل التذكير اليومي في الموعد المناسب لك لمتابعة صفحات وِردك اليومي ومراجعة بطاقات الحفظ المستحقة.',
              'Schedule a daily reminder to stay consistent with your daily Wird pages and due memorization reviews.'
            )}
          </p>

          <div className="p-3.5 rounded-2xl bg-[#F6EFDD] dark:bg-slate-950/70 border border-[#8A6418]/20 dark:border-slate-800 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="inline-flex items-center gap-2 min-h-[40px] text-xs font-bold text-[#1B1A17] dark:text-[#F6EFDD] cursor-pointer">
                <input
                  type="checkbox"
                  checked={reminderPrefs.enabled}
                  onChange={(e) =>
                    setReminderPrefs(
                      saveDailyReminderPrefs({
                        ...reminderPrefs,
                        enabled: e.target.checked,
                      })
                    )
                  }
                  className="accent-[#1F3A6E] dark:accent-[#D9B45A] w-4 h-4 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
                />
                <span>{t('تفعيل شريط التذكير اليومي داخل التطبيق', 'Enable daily in-app reminder bar')}</span>
              </label>

              <div className="flex items-center gap-2">
                <label
                  htmlFor="analytics-reminder-time"
                  className="text-[11px] text-[#5C5549] dark:text-slate-400"
                >
                  {t('الموعد:', 'Time:')}
                </label>
                <input
                  id="analytics-reminder-time"
                  type="time"
                  value={reminderPrefs.timeHHMM}
                  onChange={(e) =>
                    setReminderPrefs(
                      saveDailyReminderPrefs({
                        ...reminderPrefs,
                        timeHHMM: sanitizeReminderTimeHHMM(e.target.value),
                      })
                    )
                  }
                  className="min-h-[40px] px-2.5 py-1 rounded-xl bg-white dark:bg-slate-900 border border-[#8A6418]/25 dark:border-slate-700 text-xs font-mono text-[#1B1A17] dark:text-[#F6EFDD] tabular-nums focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#8A6418]/15 dark:border-slate-800">
              <span className="text-[11px] text-[#5C5549] dark:text-slate-400">
                {notifPermission === 'unsupported'
                  ? t('إشعارات النظام غير مدعومة في هذا المتصفح', 'System notifications unavailable in this browser')
                  : notifPermission === 'denied'
                  ? t('تم حظر إشعارات المتصفح من إعدادات الموقع', 'Browser notifications are blocked in site settings')
                  : reminderPrefs.browserNotifications && notifPermission === 'granted'
                  ? t('إشعارات المتصفح مُفعّلة لهذا الجهاز', 'Browser notifications are active on this device')
                  : t('فعّل تنبيه المتصفح لاستلام إشعار عند حلول الموعد', 'Enable browser alerts to get notified at your scheduled time')}
              </span>

              {notifPermission !== 'unsupported' && notifPermission !== 'denied' && (
                <button
                  type="button"
                  onClick={() => void handleToggleBrowserNotifications()}
                  className={`min-h-[40px] px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A] ${
                    reminderPrefs.browserNotifications && notifPermission === 'granted'
                      ? 'bg-emerald-600 border-emerald-500 text-white hover:bg-emerald-500'
                      : 'bg-[#EFE6D1] hover:bg-[#E4D7BA] dark:bg-slate-800 dark:hover:bg-slate-700 border-[#8A6418]/25 dark:border-slate-700 text-[#1B1A17] dark:text-[#F6EFDD]'
                  }`}
                >
                  {reminderPrefs.browserNotifications && notifPermission === 'granted'
                    ? t('✓ إشعارات المتصفح مفعّلة', '✓ Notifications On')
                    : t('تفعيل إشعارات المتصفح', 'Enable Notifications')}
                </button>
              )}
            </div>
          </div>

          {srsSummary.dueBySurah.length > 0 && (
            <div className="p-3.5 rounded-2xl bg-[#F6EFDD] dark:bg-slate-950/70 border border-[#D9B45A]/30 dark:border-slate-800 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-bold text-[#1B1A17] dark:text-[#F6EFDD]">
                  {t('قائمة المراجعة المستحقة اليوم', 'Due Hifz Review Queue')}
                </span>
                <span className="text-[11px] text-[#5C5549] dark:text-slate-400 tabular-nums">
                  {t(
                    `متقن: ${formatLocalizedDigits(srsSummary.masteredCount, lang)} / ${formatLocalizedDigits(srsSummary.totalTracked, lang)}`,
                    `Mastered: ${srsSummary.masteredCount} / ${srsSummary.totalTracked}`
                  )}
                </span>
              </div>

              <div className="space-y-1.5">
                {srsSummary.dueBySurah.slice(0, 3).map((item) => (
                  <div
                    key={item.surahNumber}
                    className="flex flex-wrap items-center justify-between gap-2 px-2.5 py-2 rounded-xl bg-white dark:bg-slate-900 border border-[#8A6418]/20 dark:border-slate-800 text-xs"
                  >
                    <div className="min-w-0">
                      <span className="font-bold text-[#1B1A17] dark:text-[#F6EFDD]">
                        {isEnglish ? item.surahNameEn : `سورة ${item.surahNameAr}`}
                      </span>
                      <span className="text-[11px] text-[#5C5549] dark:text-slate-400 ms-2 tabular-nums">
                        {t(
                          `${formatLocalizedDigits(item.dueCount, lang)} آية (من آية ${formatLocalizedDigits(item.firstDueAyah, lang)})`,
                          `${item.dueCount} due (from Ayah ${item.firstDueAyah})`
                        )}
                      </span>
                    </div>

                    {onStartHifzReview && (
                      <button
                        type="button"
                        onClick={() => onStartHifzReview(item.surahNumber, item.firstDueAyah)}
                        className="min-h-[40px] px-3 py-1 rounded-lg bg-[#1F3A6E] hover:bg-[#2E5499] text-[#F6EFDD] text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
                      >
                        <Play className="w-3 h-3 text-[#D9B45A] fill-current" />
                        <span>{t('مراجعة الآن', 'Review Now')}</span>
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {personalPlan ? (() => {
            const wird = getDailyWirdSummary(personalPlan);
            return (
              <div className="text-xs text-[#5C5549] dark:text-slate-300 flex items-center justify-between gap-2 pt-1 tabular-nums">
                <span>{t('متبقي من وِرد اليوم:', "Remaining in today's Wird:")}</span>
                <strong className="text-[#8A6418] dark:text-[#D9B45A]">
                  {wird.isTodayComplete
                    ? t('مكتمل بحمد الله ✓', 'Completed ✓')
                    : t(
                        `${formatLocalizedDigits(Math.max(0, wird.dailyTargetPages - wird.todayPagesRead), lang)} صفحة`,
                        `${Math.max(0, wird.dailyTargetPages - wird.todayPagesRead)} pages`
                      )}
                </strong>
              </div>
            );
          })() : (
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <p className="text-[11px] text-[#5C5549] dark:text-slate-400">
                {t(
                  'أنشئ خطة وِرد يومية لمتابعة صفحاتك مع التذكير.',
                  'Create a daily Wird plan to track your daily pages with reminders.'
                )}
              </p>
              {onOpenKhatmaPlanner && (
                <button
                  type="button"
                  onClick={onOpenKhatmaPlanner}
                  className="min-h-[40px] px-3 py-1 rounded-xl bg-[#EFE6D1] hover:bg-[#E4D7BA] dark:bg-slate-800 dark:hover:bg-slate-700 border border-[#8A6418]/25 dark:border-slate-700 text-[#1B1A17] dark:text-[#F6EFDD] text-xs font-bold cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
                >
                  {t('ضبط خطة الورد', 'Set Daily Wird')}
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
