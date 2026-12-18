import React, { useState, useEffect, useRef, useMemo, lazy, Suspense, Component, ErrorInfo, ReactNode } from 'react';
import {
  BookOpen, Sparkles, Award, Heart, Calendar, HelpCircle,
  PenLine, Search, ChevronDown,
  ShieldCheck, Flame, Maximize2,
  Menu, X, AlertCircle, RefreshCw, AlertTriangle, Sprout,
  Sun, Moon, Globe, Languages, Compass, Volume2, Play, Pause, Bell, Settings
} from 'lucide-react';
import { SURAHS_LIST, getRevelationTypeLabel } from './data/quranMetadata';
import {
  SurahData,
  Ayah,
  getSurahData,
  searchQuranAyahs,
  QuranSearchMatch,
  cleanupLegacySurahLocalStorage
} from './data/quranService';
import { recordAyahReadActivity, recordPageProgress } from './data/faithAnalyticsService';
import { QuranReader } from './components/QuranReader';
import { AudioPlayerBar } from './components/AudioPlayerBar';
import { CircularDockItem, CircularGlassDock, resolveCircularDockMode } from './components/CircularGlassDock';
import { AmbientAudioBar } from './components/AmbientAudioBar';
import { PWAInstallButton, OfflineIndicator } from './components/PWAInstallButton';
import type { JournalNotePayload } from './components/TadabburModal';
import type { MemorizationRepeatTarget, PlaybackCycleEvent } from './components/MemorizationMode';
import { setPendingMushafPageTarget } from './utils/memorizationHelpers';
import type { JournalNote } from './components/QuranJournal';
import { Reciter, RECITERS_LIST, getDefaultReciterForRiwayah } from './data/reciters';
import {
  MushafFontId,
  RiwayahId,
  applyMushafFontCss,
  isValidMushafFontId,
  isValidRiwayahId,
  loadSavedMushafFont,
  loadSavedRiwayah,
} from './data/quranEditions';
import { safeLocalStorage } from './utils/safeStorage';
import { idbGet, idbSet } from './utils/quranIndexedDb';
import {
  BayanUserBackup,
  CUSTOM_DOCK_ORDER_KEY,
  DEFAULT_CUSTOM_DOCK_ORDER,
  buildUserBackupPayload,
  READER_PREFS_KEY,
  sanitizeCustomDockOrder,
  sanitizeJournalNotesList,
} from './utils/userBackup';
import { formatLocalizedDigits, LanguageProvider, useLanguage } from './utils/i18n';
import { useModalFocusTrap } from './utils/phase3Helpers';
import { useFirebaseAuth } from './components/FirebaseProvider';
import { saveUserBackupToCloud } from './data/firestoreCloudSync';
import { BOOKMARKS_UPDATED_EVENT } from './utils/bookmarksStore';
import {
  AUTO_CLOUD_SYNC_EVENT,
  countDueSrsCards,
  DailyReminderPrefs,
  dismissDailyReminderForToday,
  evaluateDailyReminderStatus,
  loadAutoCloudSyncEnabled,
  loadDailyReminderPrefs,
  markBrowserNotificationSentToday,
  notifyPersonalDataChanged,
  PERSONAL_DATA_CHANGED_EVENT,
  REMINDER_PREFS_EVENT,
  setLastAutoCloudSyncAt,
} from './utils/wirdReminders';
import {
  getDailyWirdSummary,
  KhatmaPlan,
  loadPersonalKhatmaPlan,
  PERSONAL_KHATMA_EVENT,
  recordMushafPageReadInWird,
  savePersonalKhatmaPlan,
} from './utils/personalKhatma';
import {
  APP_THEME_EVENT,
  AppTheme,
  applyAppTheme,
  LastReadingPosition,
  loadAppTheme,
  loadLastReadingPosition,
  saveAppTheme,
  saveLastReadingPosition,
} from './utils/appTheme';
import { splitArabicMatchSegments } from './utils/phase2Helpers';
import { handleTabListKeyNavigation } from './utils/phase9Helpers';
import { SURAH_PICKER_TABS, SURAH_REVELATION_FILTERS } from './utils/phase10Helpers';
import { formatActiveViewAnnouncement } from './utils/phase12Helpers';

const TadabburModal = lazy(() => import('./components/TadabburModal').then((m) => ({ default: m.TadabburModal })));
const SocialShareModal = lazy(() => import('./components/SocialShareModal').then((m) => ({ default: m.SocialShareModal })));
const TajweedLegendModal = lazy(() => import('./components/TajweedLegendModal').then((m) => ({ default: m.TajweedLegendModal })));
const KhatmaPlannerModal = lazy(() => import('./components/KhatmaPlannerModal').then((m) => ({ default: m.KhatmaPlannerModal })));

const MemorizationMode = lazy(() => import('./components/MemorizationMode').then((m) => ({ default: m.MemorizationMode })));
const FaithAnalytics = lazy(() => import('./components/FaithAnalytics').then((m) => ({ default: m.FaithAnalytics })));
const CollectiveKhatma = lazy(() => import('./components/CollectiveKhatma').then((m) => ({ default: m.CollectiveKhatma })));
const TajweedEncyclopedia = lazy(() => import('./components/TajweedEncyclopedia').then((m) => ({ default: m.TajweedEncyclopedia })));
const MoodVersesExplorer = lazy(() => import('./components/MoodVersesExplorer').then((m) => ({ default: m.MoodVersesExplorer })));
const QuranJournal = lazy(() => import('./components/QuranJournal').then((m) => ({ default: m.QuranJournal })));
const RuqyahSection = lazy(() => import('./components/RuqyahSection').then((m) => ({ default: m.RuqyahSection })));
const KidsHifzSection = lazy(() => import('./components/KidsHifzSection').then((m) => ({ default: m.KidsHifzSection })));
const TranslationsSection = lazy(() => import('./components/TranslationsSection').then((m) => ({ default: m.TranslationsSection })));

const SectionLoadingFallback: React.FC = () => {
  const { t } = useLanguage();
  return (
    <div className="p-16 text-center rounded-2xl bg-[#FBF7EE] dark:bg-[#10161f]/60 border border-[#D9B45A]/25 dark:border-slate-800 flex flex-col items-center justify-center space-y-3">
      <div className="w-10 h-10 rounded-full border-2 border-[#D9B45A] border-t-transparent animate-spin" />
      <p className="text-xs text-[#5C5549] dark:text-slate-300 font-medium">
        {t('جارٍ تجهيز القسم…', 'Loading section…')}
      </p>
    </div>
  );
};

const LazySectionErrorCard: React.FC<{ onRetry: () => void }> = ({ onRetry }) => {
  const { t } = useLanguage();
  return (
    <div className="p-10 text-center rounded-2xl bg-rose-50 dark:bg-rose-950/20 border border-rose-500/30 flex flex-col items-center justify-center space-y-4 max-w-lg mx-auto my-8 shadow-2xl">
      <div className="w-12 h-12 rounded-2xl bg-rose-500/15 dark:bg-rose-500/20 text-rose-600 dark:text-rose-400 flex items-center justify-center">
        <AlertCircle className="w-6 h-6" />
      </div>
      <div className="space-y-1">
        <h3 className="text-base font-bold text-[#1B1A17] dark:text-[#F6EFDD]">
          {t('تعذر فتح هذا القسم', 'Unable to open this section')}
        </h3>
        <p className="text-xs text-[#5C5549] dark:text-slate-300 leading-relaxed">
          {t(
            'قد يكون السبب انقطاع الاتصال أثناء تحميل ملفات القسم لأول مرة.',
            'This may be due to a network interruption while loading section files.'
          )}
        </p>
      </div>
      <button
        type="button"
        onClick={onRetry}
        className="min-h-[42px] py-2.5 px-6 rounded-xl bg-[#1F3A6E] hover:bg-[#2E5499] border border-[#648CD4]/45 text-[#F6EFDD] font-bold text-xs flex items-center gap-2 shadow-lg transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
      >
        <RefreshCw className="w-4 h-4" />
        <span>{t('إعادة المحاولة', 'Try Again')}</span>
      </button>
    </div>
  );
};

interface LazySectionBoundaryProps {
  resetKey: string;
  children: ReactNode;
}

interface LazySectionBoundaryState {
  hasError: boolean;
}

class LazySectionBoundary extends Component<LazySectionBoundaryProps, LazySectionBoundaryState> {
  state: LazySectionBoundaryState = { hasError: false };

  static getDerivedStateFromError(): LazySectionBoundaryState {
    return { hasError: true };
  }

  componentDidUpdate(prevProps: LazySectionBoundaryProps) {
    if (prevProps.resetKey !== this.props.resetKey && this.state.hasError) {
      this.setState({ hasError: false });
    }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.warn('Section chunk load error:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return <LazySectionErrorCard onRetry={() => this.setState({ hasError: false })} />;
    }
    return this.props.children;
  }
}

// Exact Medina Mus'haf starting (surahNumber, ayahNumber) for all 30 Ajza
const JUZ_START_COORDINATES: Record<number, { surah: number; ayah: number }> = {
  1: { surah: 1, ayah: 1 },
  2: { surah: 2, ayah: 142 },
  3: { surah: 2, ayah: 253 },
  4: { surah: 3, ayah: 93 },
  5: { surah: 4, ayah: 24 },
  6: { surah: 4, ayah: 148 },
  7: { surah: 5, ayah: 82 },
  8: { surah: 6, ayah: 111 },
  9: { surah: 7, ayah: 88 },
  10: { surah: 8, ayah: 41 },
  11: { surah: 9, ayah: 93 },
  12: { surah: 11, ayah: 6 },
  13: { surah: 12, ayah: 53 },
  14: { surah: 15, ayah: 1 },
  15: { surah: 17, ayah: 1 },
  16: { surah: 18, ayah: 75 },
  17: { surah: 21, ayah: 1 },
  18: { surah: 23, ayah: 1 },
  19: { surah: 25, ayah: 21 },
  20: { surah: 27, ayah: 56 },
  21: { surah: 29, ayah: 46 },
  22: { surah: 33, ayah: 31 },
  23: { surah: 36, ayah: 28 },
  24: { surah: 39, ayah: 32 },
  25: { surah: 41, ayah: 47 },
  26: { surah: 46, ayah: 1 },
  27: { surah: 51, ayah: 31 },
  28: { surah: 58, ayah: 1 },
  29: { surah: 67, ayah: 1 },
  30: { surah: 78, ayah: 1 },
};

type ActiveView =
  | 'mushaf'
  | 'memorization'
  | 'kids'
  | 'translations'
  | 'ruqyah'
  | 'mood'
  | 'analytics'
  | 'khatma'
  | 'tajweed'
  | 'journal';

function AppContent() {
  const { lang, dir, toggleLang, t } = useLanguage();
  const [activeView, setActiveView] = useState<ActiveView>(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const tab = params.get('tab') as ActiveView;
      if (tab && ['mushaf', 'memorization', 'kids', 'translations', 'ruqyah', 'mood', 'analytics', 'khatma', 'tajweed', 'journal'].includes(tab)) {
        return tab;
      }
    }
    return 'mushaf';
  });
  const [currentSurahNumber, setCurrentSurahNumber] = useState<number>(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const rawSurah = Number(params.get('surah'));
      if (Number.isInteger(rawSurah) && rawSurah >= 1 && rawSurah <= 114) {
        return rawSurah;
      }
    }
    return 1;
  });
  const [surahData, setSurahData] = useState<SurahData | null>(null);
  const [activeAyahNumber, setActiveAyahNumber] = useState<number>(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const rawAyah = Number(params.get('ayah'));
      if (Number.isInteger(rawAyah) && rawAyah >= 1) {
        return rawAyah;
      }
    }
    return 1;
  });
  const [isLoadingSurah, setIsLoadingSurah] = useState<boolean>(true);

  // Audio & Tajweed state (persisted in READER_PREFS_KEY)
  const [selectedReciter, setSelectedReciter] = useState<Reciter>(() => {
    const prefs = safeLocalStorage.getJSON<{ selectedReciterId?: string }>(READER_PREFS_KEY, {});
    return RECITERS_LIST.find((r) => r.id === prefs?.selectedReciterId) || RECITERS_LIST[0];
  });
  const [isPlayingAudio, setIsPlayingAudio] = useState<boolean>(false);
  const [playTriggerNonce, setPlayTriggerNonce] = useState<number>(0);
  const [memorizationRepeatTarget, setMemorizationRepeatTarget] = useState<MemorizationRepeatTarget>(1);
  const [memorizationCurrentRepeat, setMemorizationCurrentRepeat] = useState<number>(1);
  const [memorizationPlaybackCycle, setMemorizationPlaybackCycle] = useState<PlaybackCycleEvent | null>(null);
  const [audioCurrentTime, setAudioCurrentTime] = useState<number>(0);
  const [audioDuration, setAudioDuration] = useState<number>(1);
  const [audioPlaybackSpeed, setAudioPlaybackSpeed] = useState<number>(1);
  const [isTajweedActive, setIsTajweedActive] = useState<boolean>(() => {
    const prefs = safeLocalStorage.getJSON<{ isTajweedActive?: boolean }>(READER_PREFS_KEY, {});
    return typeof prefs?.isTajweedActive === 'boolean' ? prefs.isTajweedActive : true;
  });
  const [riwayah, setRiwayah] = useState<RiwayahId>(() => loadSavedRiwayah());
  const [mushafFont, setMushafFont] = useState<MushafFontId>(() => loadSavedMushafFont());
  const [prefsReloadNonce, setPrefsReloadNonce] = useState<number>(0);
  const [isSmartScrollActive, setIsSmartScrollActive] = useState<boolean>(true);
  const [isFullScreenReading, setIsFullScreenReading] = useState<boolean>(false);
  const [isAudioBarVisible, setIsAudioBarVisible] = useState<boolean>(true);
  const [isMushafAudioSheetOpen, setIsMushafAudioSheetOpen] = useState<boolean>(false);
  const audioBarBeforeFullScreenRef = useRef<boolean>(true);
  const [isMobileMoreOpen, setIsMobileMoreOpen] = useState<boolean>(false);
  const [isDesktopMoreOpen, setIsDesktopMoreOpen] = useState<boolean>(false);
  const desktopMoreRef = useRef<HTMLDivElement | null>(null);
  const [appTheme, setAppTheme] = useState<AppTheme>(() => loadAppTheme());
  const [savedResumePos, setSavedResumePos] = useState<LastReadingPosition | null>(() => loadLastReadingPosition());
  const [customDockOrder, setCustomDockOrder] = useState<string[]>(() => {
    const saved = safeLocalStorage.getJSON<unknown>(CUSTOM_DOCK_ORDER_KEY, null);
    return sanitizeCustomDockOrder(saved) ?? [...DEFAULT_CUSTOM_DOCK_ORDER];
  });
  const [isDockCustomizeOpen, setIsDockCustomizeOpen] = useState<boolean>(false);
  const surahPickerDialogRef = useRef<HTMLDivElement | null>(null);
  const dockCustomizeDialogRef = useRef<HTMLDivElement | null>(null);
  const mobileMoreDrawerRef = useRef<HTMLDivElement | null>(null);

  // Modals state
  const [tadabburAyah, setTadabburAyah] = useState<Ayah | null>(null);
  const [tadabburSurahContext, setTadabburSurahContext] = useState<{ number: number; name: string } | null>(null);
  const [tadabburSurahAyahs, setTadabburSurahAyahs] = useState<Ayah[] | null>(null);
  const [shareAyah, setShareAyah] = useState<Ayah | null>(null);
  const [shareSurahName, setShareSurahName] = useState<string | null>(null);
  const [shareSurahNumber, setShareSurahNumber] = useState<number | null>(null);
  const [shareReflectionContext, setShareReflectionContext] = useState<{
    text: string;
    dir: 'rtl' | 'ltr';
    label: string;
  } | null>(null);
  const [isTajweedLegendOpen, setIsTajweedLegendOpen] = useState<boolean>(false);
  const [isKhatmaPlannerOpen, setIsKhatmaPlannerOpen] = useState<boolean>(false);
  const [personalKhatmaPlan, setPersonalKhatmaPlan] = useState<KhatmaPlan | null>(() => loadPersonalKhatmaPlan());
  const [isSurahPickerOpen, setIsSurahPickerOpen] = useState<boolean>(false);
  const [pickerTab, setPickerTab] = useState<'surahs' | 'ayahs'>('surahs');
  const [surahSearchTerm, setSurahSearchTerm] = useState<string>('');
  const [surahRevelationFilter, setSurahRevelationFilter] = useState<'all' | 'meccan' | 'medinan' | 'juz30'>('all');
  const surahPickerTabRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const surahFilterTabRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const [ayahSearchQuery, setAyahSearchQuery] = useState<string>('');
  const [ayahSearchResults, setAyahSearchResults] = useState<QuranSearchMatch[]>([]);
  const [isSearchingAyahs, setIsSearchingAyahs] = useState<boolean>(false);

  // Journal notes stored locally (no hardcoded fake notes) + hydrated with IndexedDB
  const [journalNotes, setJournalNotes] = useState<JournalNote[]>(() => {
    return sanitizeJournalNotesList(safeLocalStorage.getJSON<unknown[]>('bayan_journal_notes', []));
  });

  // Pending target ayah & auto-play when switching surah (stored in refs so clearing never retriggers load effect)
  const pendingTargetAyahRef = useRef<number | null>(
    typeof window !== 'undefined'
      ? (() => {
          const rawAyah = Number(new URLSearchParams(window.location.search).get('ayah'));
          return Number.isInteger(rawAyah) && rawAyah >= 1 ? rawAyah : null;
        })()
      : null
  );
  const pendingAutoPlayRef = useRef<{ surahNumber: number; ayahNumber: number } | null>(null);
  const [surahReloadTrigger, setSurahReloadTrigger] = useState<number>(0);

  const [surahError, setSurahError] = useState<string | null>(null);
  const [plannerToast, setPlannerToast] = useState<string | null>(null);
  const [storageWarning, setStorageWarning] = useState<string | null>(null);

  // Background Cloud Auto-Sync & Daily Wird/Hifz Reminders
  const { user: cloudUser } = useFirebaseAuth();
  const [autoCloudSyncEnabled, setAutoCloudSyncEnabled] = useState<boolean>(() =>
    loadAutoCloudSyncEnabled()
  );
  const [reminderPrefs, setReminderPrefs] = useState<DailyReminderPrefs>(() =>
    loadDailyReminderPrefs()
  );
  const [dueHifzCount, setDueHifzCount] = useState<number>(() => countDueSrsCards());
  const [reminderTick, setReminderTick] = useState<number>(0);
  const hasMountedPrefsRef = useRef<boolean>(false);
  const autoSyncDirtyRef = useRef<boolean>(false);
  const autoSyncTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const autoSyncInFlightRef = useRef<boolean>(false);

  // Sync theme, bookmarks, khatma plan, and storage events
  useEffect(() => {
    cleanupLegacySurahLocalStorage();
    applyAppTheme(appTheme);

    idbGet<unknown[]>('user_data', 'bayan_journal_notes')
      .then((idbNotes) => {
        const sanitized = sanitizeJournalNotesList(idbNotes);
        if (sanitized.length > 0) {
          setJournalNotes((prev) => (prev.length === 0 ? sanitized : prev));
        }
      })
      .catch(() => {});

    const handleStorageError = (e: Event) => {
      const detail = (e as CustomEvent<{ message?: string }>).detail;
      setStorageWarning(
        detail?.message ||
          t(
            'تعذر حفظ التغييرات محلياً: قد تكون سعة التخزين ممتلئة.',
            'Could not save changes locally: device storage may be full.'
          )
      );
    };
    const handleKhatmaSync = () => {
      setPersonalKhatmaPlan(loadPersonalKhatmaPlan());
    };
    const handleThemeEvent = (e: Event) => {
      const next = (e as CustomEvent<AppTheme>).detail;
      if (next === 'light' || next === 'dark') {
        setAppTheme(next);
      }
    };
    window.addEventListener('bayan:storage-error', handleStorageError);
    window.addEventListener(PERSONAL_KHATMA_EVENT, handleKhatmaSync);
    window.addEventListener(APP_THEME_EVENT, handleThemeEvent);
    window.addEventListener('storage', handleKhatmaSync);
    return () => {
      window.removeEventListener('bayan:storage-error', handleStorageError);
      window.removeEventListener(PERSONAL_KHATMA_EVENT, handleKhatmaSync);
      window.removeEventListener(APP_THEME_EVENT, handleThemeEvent);
      window.removeEventListener('storage', handleKhatmaSync);
    };
  }, []);

  // Apply selected Mus'haf calligraphic font CSS variable globally
  useEffect(() => {
    applyMushafFontCss(mushafFont);
  }, [mushafFont]);

  // Persist Tajweed toggle, Riwayah, Mus'haf font, and selected Reciter cleanly
  useEffect(() => {
    const prev = safeLocalStorage.getJSON<Record<string, unknown>>(READER_PREFS_KEY, {});
    safeLocalStorage.setJSON(READER_PREFS_KEY, {
      ...prev,
      isTajweedActive,
      selectedReciterId: selectedReciter.id,
      riwayah,
      mushafFont,
    });
    if (hasMountedPrefsRef.current) {
      notifyPersonalDataChanged('prefs');
    } else {
      hasMountedPrefsRef.current = true;
    }
  }, [isTajweedActive, selectedReciter.id, riwayah, mushafFont]);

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

  // Debounced background cloud sync when signed in & auto-sync enabled
  useEffect(() => {
    if (!cloudUser || !cloudUser.emailVerified || !autoCloudSyncEnabled) {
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
  }, [cloudUser, autoCloudSyncEnabled]);

  // Pause main Mushaf audio bar when switching into Kids Hifz view
  useEffect(() => {
    if (activeView === 'kids') {
      setIsPlayingAudio(false);
    }
  }, [activeView]);

  // Focus traps + Escape handling for Surah Picker, Dock Customization & Mobile More Drawer
  useModalFocusTrap(isSurahPickerOpen, surahPickerDialogRef, () => setIsSurahPickerOpen(false));
  useModalFocusTrap(isDockCustomizeOpen, dockCustomizeDialogRef, () => setIsDockCustomizeOpen(false));
  useModalFocusTrap(isMobileMoreOpen, mobileMoreDrawerRef, () => setIsMobileMoreOpen(false));

  // Close Desktop "More" menu on Escape or outside click
  useEffect(() => {
    if (!isDesktopMoreOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsDesktopMoreOpen(false);
    };
    const handleMouseDown = (e: MouseEvent) => {
      if (desktopMoreRef.current && !desktopMoreRef.current.contains(e.target as Node)) {
        setIsDesktopMoreOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    document.addEventListener('mousedown', handleMouseDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('mousedown', handleMouseDown);
    };
  }, [isDesktopMoreOpen]);

  // Debounced Full-Quran Ayah Search when Ayah search tab is active
  useEffect(() => {
    if (!isSurahPickerOpen || pickerTab !== 'ayahs') return;
    const q = ayahSearchQuery.trim();
    if (q.length < 2) {
      setAyahSearchResults([]);
      setIsSearchingAyahs(false);
      return;
    }

    let cancelled = false;
    setIsSearchingAyahs(true);
    const timer = setTimeout(() => {
      searchQuranAyahs(q, riwayah)
        .then((matches) => {
          if (!cancelled) {
            setAyahSearchResults(matches);
            setIsSearchingAyahs(false);
          }
        })
        .catch(() => {
          if (!cancelled) {
            setAyahSearchResults([]);
            setIsSearchingAyahs(false);
          }
        });
    }, 350);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [isSurahPickerOpen, pickerTab, ayahSearchQuery, riwayah]);

  // Load Surah data when surah number, riwayah, or retry counter changes
  useEffect(() => {
    let isCancelled = false;
    setIsLoadingSurah(true);
    setSurahError(null);

    getSurahData(currentSurahNumber, riwayah)
      .then((data) => {
        if (!isCancelled) {
          setSurahData(data);
          const requestedAyah = pendingTargetAyahRef.current;
          pendingTargetAyahRef.current = null;
          const resolvedAyah = requestedAyah && requestedAyah >= 1 && requestedAyah <= data.meta.numberOfAyahs
            ? requestedAyah
            : 1;
          setActiveAyahNumber(resolvedAyah);
          const matchedAyah = data.ayahs.find((a) => a.numberInSurah === resolvedAyah);
          if (matchedAyah?.page) {
            recordPageProgress(matchedAyah.page);
          }
          setIsLoadingSurah(false);
          setSurahError(null);

          const pendingPlay = pendingAutoPlayRef.current;
          if (pendingPlay && pendingPlay.surahNumber === data.meta.number) {
            pendingAutoPlayRef.current = null;
            setMemorizationCurrentRepeat(1);
            setPlayTriggerNonce((n) => n + 1);
            setIsPlayingAudio(true);
            setIsAudioBarVisible(true);
          }
        }
      })
      .catch((err) => {
        if (!isCancelled) {
          console.error('Failed loading surah:', err);
          pendingAutoPlayRef.current = null;
          setIsLoadingSurah(false);
          setSurahError(err.message || t('تعذر تحميل السورة الكريمة من الخادم', 'Could not load the Surah from the server'));
        }
      });

    return () => {
      isCancelled = true;
    };
  }, [currentSurahNumber, riwayah, surahReloadTrigger]);

  // Keep full Surah Ayah list synced for Prev/Next Ayah stepping inside TadabburModal
  useEffect(() => {
    if (!tadabburAyah) {
      setTadabburSurahAyahs(null);
      return;
    }
    const targetNum = tadabburSurahContext?.number || surahData?.meta.number || currentSurahNumber;
    if (surahData && surahData.meta.number === targetNum) {
      setTadabburSurahAyahs(surahData.ayahs);
      return;
    }
    let cancelled = false;
    getSurahData(targetNum, riwayah)
      .then((data) => {
        if (!cancelled) setTadabburSurahAyahs(data.ayahs);
      })
      .catch(() => {
        if (!cancelled) setTadabburSurahAyahs(null);
      });
    return () => {
      cancelled = true;
    };
  }, [tadabburAyah, tadabburSurahContext, surahData, currentSurahNumber, riwayah]);

  // Record page progress & last reading position whenever active ayah shifts cleanly beyond 1:1
  useEffect(() => {
    if (!surahData) return;
    const currentAyah = surahData.ayahs.find((a) => a.numberInSurah === activeAyahNumber);
    if (currentAyah?.page) {
      recordPageProgress(currentAyah.page);
    }
    if (surahData.meta.number !== 1 || activeAyahNumber !== 1) {
      const nextPos: LastReadingPosition = {
        surahNumber: surahData.meta.number,
        surahName: surahData.meta.name,
        ayahNumber: activeAyahNumber,
        page: currentAyah?.page,
        updatedAt: Date.now(),
      };
      saveLastReadingPosition(nextPos);
      setSavedResumePos(nextPos);
    }
  }, [surahData, activeAyahNumber]);

  // Track ayahs interacted with during this session for honest reading telemetry
  const sessionTrackedAyahsRef = useRef<Set<number>>(new Set());
  const trackAyahInteraction = (overallAyahId: number, durationSec = 0) => {
    const mins = durationSec > 0 ? Math.max(0.1, durationSec / 60) : 0;
    if (!sessionTrackedAyahsRef.current.has(overallAyahId)) {
      sessionTrackedAyahsRef.current.add(overallAyahId);
      recordAyahReadActivity(1, mins);
    } else if (mins > 0) {
      recordAyahReadActivity(0, mins);
    }
  };

  // Handle saving journal note with direct self-contained payload (localStorage + IndexedDB)
  const handleSaveJournalNote = (payload: JournalNotePayload) => {
    const updated: JournalNote[] = [
      {
        ayahId: payload.ayahId,
        surahNumber: payload.surahNumber,
        surahName: payload.surahName,
        ayahNumber: payload.ayahNumber,
        text: payload.note,
        date: payload.date
      },
      ...journalNotes.filter(n => n.ayahId !== payload.ayahId)
    ];
    setJournalNotes(updated);
    safeLocalStorage.setJSON('bayan_journal_notes', updated);
    idbSet('user_data', 'bayan_journal_notes', updated).catch(() => {});
    notifyPersonalDataChanged('journal');
  };

  const handleDeleteJournalNote = (ayahId: number) => {
    const updated = journalNotes.filter(n => n.ayahId !== ayahId);
    setJournalNotes(updated);
    safeLocalStorage.setJSON('bayan_journal_notes', updated);
    idbSet('user_data', 'bayan_journal_notes', updated).catch(() => {});
    notifyPersonalDataChanged('journal');
  };

  const handleUpdateJournalNote = (ayahId: number, newText: string) => {
    const updated = journalNotes.map((n) =>
      n.ayahId === ayahId
        ? { ...n, text: newText, date: new Date().toLocaleDateString(lang === 'en' ? 'en-US' : 'ar-SA') }
        : n
    );
    setJournalNotes(updated);
    safeLocalStorage.setJSON('bayan_journal_notes', updated);
    idbSet('user_data', 'bayan_journal_notes', updated).catch(() => {});
    notifyPersonalDataChanged('journal');
  };

  const handleChangeRiwayah = (nextRiwayah: RiwayahId) => {
    if (nextRiwayah === riwayah) return;
    setIsPlayingAudio(false);
    setRiwayah(nextRiwayah);
    if (nextRiwayah === 'warsh' && selectedReciter.riwayahId !== 'warsh') {
      setSelectedReciter(getDefaultReciterForRiwayah('warsh'));
    } else if (nextRiwayah !== 'warsh' && selectedReciter.riwayahId === 'warsh') {
      setSelectedReciter(getDefaultReciterForRiwayah('hafs'));
    }
  };

  const handleBackupRestored = (backup: BayanUserBackup) => {
    setJournalNotes(backup.journalNotes);
    if (backup.readerPrefs) {
      if (typeof backup.readerPrefs.isTajweedActive === 'boolean') {
        setIsTajweedActive(backup.readerPrefs.isTajweedActive);
      }
      if (typeof backup.readerPrefs.selectedReciterId === 'string') {
        const found = RECITERS_LIST.find((r) => r.id === backup.readerPrefs?.selectedReciterId);
        if (found) setSelectedReciter(found);
      }
      if (isValidRiwayahId(backup.readerPrefs.riwayah)) {
        setRiwayah(backup.readerPrefs.riwayah);
      }
      if (isValidMushafFontId(backup.readerPrefs.mushafFont)) {
        setMushafFont(backup.readerPrefs.mushafFont);
      }
      setPrefsReloadNonce((n) => n + 1);
    }
    if (backup.customDockOrder && backup.customDockOrder.length > 0) {
      setCustomDockOrder(backup.customDockOrder);
    }
    const syncedPlan = loadPersonalKhatmaPlan();
    setPersonalKhatmaPlan(syncedPlan);
    window.dispatchEvent(new CustomEvent(PERSONAL_KHATMA_EVENT, { detail: syncedPlan }));
  };

  const handleNavigateToAyah = (surahNum: number, ayahNum: number) => {
    if (surahNum === currentSurahNumber) {
      setActiveAyahNumber(ayahNum);
    } else {
      pendingTargetAyahRef.current = ayahNum;
      setCurrentSurahNumber(surahNum);
    }
    setActiveView('mushaf');
  };

  const handleNavigateToJuz = (juzNumber: number) => {
    const coord = JUZ_START_COORDINATES[juzNumber] || { surah: 1, ayah: 1 };
    handleNavigateToAyah(coord.surah, coord.ayah);
  };

  const handleLaunchMemorizationAtAyah = (surahNum: number, ayahNum: number) => {
    setIsPlayingAudio(false);
    setTadabburAyah(null);
    setTadabburSurahContext(null);
    if (surahNum === currentSurahNumber) {
      setActiveAyahNumber(ayahNum);
    } else {
      pendingTargetAyahRef.current = ayahNum;
      setCurrentSurahNumber(surahNum);
    }
    setActiveView('memorization');
  };

  const handleOpenTadabburForRef = async (input: {
    surahNumber: number;
    surahName: string;
    ayahNumber: number;
    arabicText?: string;
    tafsirHint?: string;
    reflectionText?: string;
  }) => {
    const surahMeta = SURAHS_LIST[input.surahNumber - 1];
    const resolvedName = surahMeta?.name || input.surahName;
    try {
      const data =
        surahData && surahData.meta.number === input.surahNumber
          ? surahData
          : await getSurahData(input.surahNumber, riwayah);
      const found = data.ayahs.find((a) => a.numberInSurah === input.ayahNumber);
      if (found) {
        setTadabburSurahContext({ number: data.meta.number, name: data.meta.name });
        setTadabburAyah(found);
        return;
      }
    } catch {
      // Fallback to provided inline data below when offline and uncached
    }
    setTadabburSurahContext({ number: input.surahNumber, name: resolvedName });
    setTadabburAyah({
      numberInSurah: input.ayahNumber,
      overallNumber: input.ayahNumber,
      text: input.arabicText || '',
      tafsir: input.tafsirHint || '',
      reflectionQuestion: input.reflectionText,
      juz: surahMeta?.juzNumber || 1,
      page: surahMeta?.startPage || 1,
      hizbQuarter: 1,
    });
  };

  const handleShareContextualVerse = async (input: {
    surahNumber: number;
    surahName: string;
    ayahNumber: number;
    arabicText?: string;
    reflectionText: string;
    labelAr: string;
    labelEn: string;
  }) => {
    const surahMeta = SURAHS_LIST[input.surahNumber - 1];
    const resolvedName = surahMeta?.name || input.surahName;
    let resolvedAyah: Ayah | null = null;
    if (!input.arabicText) {
      try {
        const data =
          surahData && surahData.meta.number === input.surahNumber
            ? surahData
            : await getSurahData(input.surahNumber, riwayah);
        resolvedAyah = data.ayahs.find((a) => a.numberInSurah === input.ayahNumber) || null;
      } catch {
        resolvedAyah = null;
      }
    }

    setShareSurahNumber(input.surahNumber);
    setShareSurahName(resolvedName);
    setShareReflectionContext({
      text: input.reflectionText,
      dir: lang === 'en' ? 'ltr' : 'rtl',
      label: t(input.labelAr, input.labelEn),
    });
    setShareAyah(
      resolvedAyah || {
        numberInSurah: input.ayahNumber,
        overallNumber: input.ayahNumber,
        text: input.arabicText || input.reflectionText,
        tafsir: input.reflectionText,
        juz: surahMeta?.juzNumber || 1,
        page: surahMeta?.startPage || 1,
        hizbQuarter: 1,
      }
    );
  };

  const handlePlayAyahAudio = (ayahNum: number, surahNum?: number) => {
    const resolvedTargetSurah = surahNum ?? currentSurahNumber;
    const isSurahLoaded = Boolean(surahData && surahData.meta.number === resolvedTargetSurah);

    if (!isSurahLoaded) {
      pendingTargetAyahRef.current = ayahNum;
      pendingAutoPlayRef.current = { surahNumber: resolvedTargetSurah, ayahNumber: ayahNum };
      setIsPlayingAudio(false);
      if (resolvedTargetSurah !== currentSurahNumber) {
        setCurrentSurahNumber(resolvedTargetSurah);
      }
      setMemorizationCurrentRepeat(1);
      setIsAudioBarVisible(true);
      return;
    }

    pendingAutoPlayRef.current = null;
    setActiveAyahNumber(ayahNum);
    setMemorizationCurrentRepeat(1);
    setPlayTriggerNonce((n) => n + 1);
    setIsPlayingAudio(true);
    setIsAudioBarVisible(true);
  };

  const handleToggleFullScreen = () => {
    if (!isFullScreenReading) {
      audioBarBeforeFullScreenRef.current = isAudioBarVisible;
      if (!isPlayingAudio) {
        setIsAudioBarVisible(false);
      }
      setIsFullScreenReading(true);
    } else {
      setIsFullScreenReading(false);
      setIsAudioBarVisible(isPlayingAudio ? true : audioBarBeforeFullScreenRef.current);
    }
  };

  const filteredSurahs = SURAHS_LIST.filter((s) => {
    if (surahRevelationFilter === 'meccan' && s.revelationType !== 'Meccan') return false;
    if (surahRevelationFilter === 'medinan' && s.revelationType !== 'Medinan') return false;
    if (surahRevelationFilter === 'juz30' && s.juzNumber !== 30) return false;
    const trimmed = surahSearchTerm.trim();
    if (!trimmed) return true;
    const lowered = trimmed.toLowerCase();
    return (
      s.name.includes(trimmed) ||
      s.englishName.toLowerCase().includes(lowered) ||
      s.englishNameTranslation.toLowerCase().includes(lowered) ||
      String(s.number) === trimmed ||
      String(s.juzNumber) === trimmed
    );
  });

  const handleToggleAppTheme = () => {
    const next: AppTheme = appTheme === 'dark' ? 'light' : 'dark';
    setAppTheme(next);
    saveAppTheme(next);
  };

  useEffect(() => {
    setIsMushafAudioSheetOpen(false);
    setIsMobileMoreOpen(false);
  }, [activeView]);

  const dockMode = resolveCircularDockMode({ activeView, isFullScreenReading });
  const navAudioProgressPercent =
    audioDuration > 0
      ? Math.min(100, Math.max(0, (audioCurrentTime / audioDuration) * 100))
      : 0;
  const isLightAppTheme = appTheme === 'light';
  const navGlassDockClasses = isLightAppTheme
    ? 'bg-[#FBF7EE]/88 border-[#8A6418]/25 text-[#1B1A17] shadow-[0_12px_36px_rgba(31,58,110,0.14)]'
    : 'bg-[#10161F]/84 border-[#D9B45A]/28 text-[#E9E3D3] shadow-[0_14px_40px_rgba(0,0,0,0.58)]';

  const navigationDockItems = useMemo<CircularDockItem[]>(() => {
    const rawItems: Record<string, CircularDockItem> = {
      mushaf: {
        id: 'mushaf',
        label: t('المصحف', "Mus'haf"),
        title: t('الانتقال إلى المصحف الشريف', "Open Mus'haf Reader"),
        isActive: activeView === 'mushaf',
        icon: <BookOpen className="w-4 h-4" />,
        onClick: () => {
          setIsMushafAudioSheetOpen(false);
          setActiveView('mushaf');
        },
        onContextMenu: (e) => {
          e.preventDefault();
          setIsDockCustomizeOpen(true);
        },
      },
      audio: {
        id: 'audio',
        label: t('الصوت', 'Audio'),
        title: t('إعدادات القارئ والتلاوة والصوت', 'Reciter & audio settings'),
        isActive: isMushafAudioSheetOpen,
        icon: <Volume2 className="w-4 h-4" />,
        onClick: () => setIsMushafAudioSheetOpen((prev) => !prev),
        onContextMenu: (e) => {
          e.preventDefault();
          setIsDockCustomizeOpen(true);
        },
      },
      translations: {
        id: 'translations',
        label: t('الترجمات', 'Translate'),
        title: t('ترجمات معاني القرآن', 'Quran Translations'),
        isActive: activeView === 'translations',
        icon: <Globe className="w-4 h-4" />,
        onClick: () => {
          setIsMushafAudioSheetOpen(false);
          setActiveView('translations');
        },
        onContextMenu: (e) => {
          e.preventDefault();
          setIsDockCustomizeOpen(true);
        },
      },
      ruqyah: {
        id: 'ruqyah',
        label: t('الرقية', 'Ruqyah'),
        title: t('الرقية والأذكار القرآنية', 'Ruqyah & Quranic Supplications'),
        isActive: activeView === 'ruqyah',
        icon: <ShieldCheck className="w-4 h-4" />,
        onClick: () => {
          setIsMushafAudioSheetOpen(false);
          setActiveView('ruqyah');
        },
        onContextMenu: (e) => {
          e.preventDefault();
          setIsDockCustomizeOpen(true);
        },
      },
      tajweed: {
        id: 'tajweed',
        label: t('التجويد', 'Tajweed'),
        title: t('موسوعة التجويد التفاعلية', 'Interactive Tajweed Guide'),
        isActive: activeView === 'tajweed',
        icon: <Sparkles className="w-4 h-4" />,
        onClick: () => {
          setIsMushafAudioSheetOpen(false);
          setActiveView('tajweed');
        },
        onContextMenu: (e) => {
          e.preventDefault();
          setIsDockCustomizeOpen(true);
        },
      },
      khatma: {
        id: 'khatma',
        label: t('الختمات', 'Khatma'),
        title: t('الختمة الجماعية', 'Collective Khatma'),
        isActive: activeView === 'khatma',
        icon: <Compass className="w-4 h-4" />,
        onClick: () => {
          setIsMushafAudioSheetOpen(false);
          setActiveView('khatma');
        },
        onContextMenu: (e) => {
          e.preventDefault();
          setIsDockCustomizeOpen(true);
        },
      },
      memorization: {
        id: 'memorization',
        label: t('الحفظ', 'Hifz'),
        title: t('حلقة الحفظ والتسميع', 'Hifz & Memorization Studio'),
        isActive: activeView === 'memorization',
        icon: <Award className="w-4 h-4" />,
        onClick: () => {
          setIsMushafAudioSheetOpen(false);
          setActiveView('memorization');
        },
        onContextMenu: (e) => {
          e.preventDefault();
          setIsDockCustomizeOpen(true);
        },
      },
      mood: {
        id: 'mood',
        label: t('حياتي', 'Mood'),
        title: t('القرآن حياتي — آيات لقلبك', 'Quran & Mood Explorer'),
        isActive: activeView === 'mood',
        icon: <Heart className="w-4 h-4" />,
        onClick: () => {
          setIsMushafAudioSheetOpen(false);
          setActiveView('mood');
        },
        onContextMenu: (e) => {
          e.preventDefault();
          setIsDockCustomizeOpen(true);
        },
      },
      journal: {
        id: 'journal',
        label: t('مفكرتي', 'Notes'),
        title: t('مفكرتي وعلامات الوقف', 'Reflections & Bookmarks'),
        isActive: activeView === 'journal',
        icon: <PenLine className="w-4 h-4" />,
        onClick: () => {
          setIsMushafAudioSheetOpen(false);
          setActiveView('journal');
        },
        onContextMenu: (e) => {
          e.preventDefault();
          setIsDockCustomizeOpen(true);
        },
      },
      analytics: {
        id: 'analytics',
        label: t('السجل', 'Log'),
        title: t('سجل الختمات والنسخ الاحتياطي', 'Reading Log & Backups'),
        isActive: activeView === 'analytics',
        icon: <Calendar className="w-4 h-4" />,
        onClick: () => {
          setIsMushafAudioSheetOpen(false);
          setActiveView('analytics');
        },
        onContextMenu: (e) => {
          e.preventDefault();
          setIsDockCustomizeOpen(true);
        },
      },
      planner: {
        id: 'planner',
        label: t('الورد', 'Wird'),
        title: t('مخطط الورد اليومي والختمة', 'Daily Wird & Khatma Planner'),
        isActive: isKhatmaPlannerOpen,
        icon: <Flame className="w-4 h-4" />,
        onClick: () => {
          setIsMushafAudioSheetOpen(false);
          setPersonalKhatmaPlan(loadPersonalKhatmaPlan());
          setIsKhatmaPlannerOpen(true);
        },
        onContextMenu: (e) => {
          e.preventDefault();
          setIsDockCustomizeOpen(true);
        },
      },
      kids: {
        id: 'kids',
        label: t('الصغار', 'Kids'),
        title: t('تحفيظ الصغار التفاعلي', 'Kids Interactive Hifz'),
        isActive: activeView === 'kids',
        icon: <Sprout className="w-4 h-4" />,
        onClick: () => {
          setIsMushafAudioSheetOpen(false);
          setActiveView('kids');
        },
        onContextMenu: (e) => {
          e.preventDefault();
          setIsDockCustomizeOpen(true);
        },
      },
    };

    const orderedIds = [...customDockOrder];
    Object.keys(rawItems).forEach((id) => {
      if (!orderedIds.includes(id)) orderedIds.push(id);
    });
    return orderedIds.map((id) => rawItems[id]).filter(Boolean);
  }, [
    customDockOrder,
    activeView,
    isMushafAudioSheetOpen,
    isKhatmaPlannerOpen,
    t,
  ]);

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

  return (
    <div className="min-h-screen bg-[#F6EFDD] dark:bg-[#10161f] text-[#1B1A17] dark:text-[#E9E3D3] flex flex-col font-sans selection:bg-[#D9B45A]/30 selection:text-[#1B1A17] dark:selection:text-[#F6EFDD] transition-colors duration-200">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:start-3 focus:z-[70] focus:min-h-[40px] focus:px-4 focus:py-2 focus:rounded-xl focus:bg-[#1F3A6E] focus:text-[#F6EFDD] focus:font-bold focus:text-xs focus:shadow-2xl focus:flex focus:items-center focus:outline-none focus:ring-2 focus:ring-[#D9B45A]"
      >
        {t('تخطي إلى المحتوى الرئيسي', 'Skip to main content')}
      </a>

      <div className="sr-only" aria-live="polite" aria-atomic="true">
        {formatActiveViewAnnouncement(activeView, lang)}
      </div>

      <OfflineIndicator />

      {/* Visible Storage / Quota Failure Warning Banner (F4) */}
      {storageWarning && (
        <div
          role="alert"
          className="bg-rose-50 dark:bg-rose-950/95 border-b border-rose-500/40 px-4 py-2 text-xs text-rose-800 dark:text-rose-100 flex items-center justify-between gap-3 z-50"
        >
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" />
            <span>{storageWarning}</span>
          </div>
          <button
            type="button"
            onClick={() => setStorageWarning(null)}
            aria-label={t('إغلاق التنبيه', 'Dismiss alert')}
            className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg hover:bg-rose-200/60 dark:hover:bg-rose-900/50 text-rose-700 dark:text-rose-200 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Actionable Daily Wird & Hifz Review Reminder Bar */}
      {reminderEval.shouldShowBanner && !isFullScreenReading && (
        <div
          role="status"
          className="bg-[#EFE6D1] dark:bg-[#142038] border-b border-[#8A6418]/30 dark:border-[#D9B45A]/30 px-4 py-2 text-xs text-[#1B1A17] dark:text-[#F6EFDD]"
        >
          <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <Bell className="w-4 h-4 text-[#8A6418] dark:text-[#D9B45A] shrink-0" />
              <span className="font-semibold truncate">
                {t('تذكير وِردك اليومي:', 'Daily Reminder:')}
              </span>
              <span className="text-[#5C5549] dark:text-slate-300 tabular-nums">
                {[
                  reminderEval.remainingWirdPages > 0
                    ? t(
                        `متبقٍّ ${formatLocalizedDigits(reminderEval.remainingWirdPages, lang)} صفحة`,
                        `${reminderEval.remainingWirdPages} pages left`
                      )
                    : null,
                  reminderEval.dueHifzCount > 0
                    ? t(
                        `${formatLocalizedDigits(reminderEval.dueHifzCount, lang)} آية للمراجعة`,
                        `${reminderEval.dueHifzCount} Ayahs due`
                      )
                    : null,
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </span>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {reminderEval.remainingWirdPages > 0 && (
                <button
                  type="button"
                  onClick={() => setActiveView('mushaf')}
                  className="min-h-[40px] px-3 py-1.5 rounded-lg bg-[#1F3A6E] hover:bg-[#2E5499] text-[#F6EFDD] font-bold text-xs cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
                >
                  {t('متابعة الورد', 'Read Wird')}
                </button>
              )}
              {reminderEval.dueHifzCount > 0 && (
                <button
                  type="button"
                  onClick={() => setActiveView('memorization')}
                  className="min-h-[40px] px-3 py-1.5 rounded-lg bg-[#D9B45A] hover:bg-[#e3be69] text-[#1B1A17] font-bold text-xs cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1F3A6E]"
                >
                  {t('مراجعة الحفظ', 'Review Hifz')}
                </button>
              )}
              <button
                type="button"
                onClick={() => setReminderPrefs(dismissDailyReminderForToday())}
                aria-label={t('إخفاء التذكير لليوم', 'Dismiss reminder for today')}
                className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg text-[#5C5549] dark:text-slate-300 hover:bg-[#E4D7BA] dark:hover:bg-slate-800 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Top Main Navigation Bar (Hidden in full screen reading, and hidden on mobile when Mushaf owns the viewport) */}
      {!isFullScreenReading && (
        <header className={`sticky top-0 z-30 bayan-header-glass backdrop-blur-md transition-colors ${activeView === 'mushaf' ? 'hidden lg:block' : ''}`}>
          <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3 sm:gap-5">
            {/* Zone 1: Brand Wordmark */}
            <button
              type="button"
              onClick={() => {
                setActiveView('mushaf');
                setIsDesktopMoreOpen(false);
              }}
              className="flex items-center gap-2.5 cursor-pointer group whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A] rounded-xl p-1 -ms-1"
            >
              <span className="w-9 h-9 rounded-xl bg-gradient-to-tr from-[#1F3A6E] to-[#2E5499] border border-[#D9B45A]/45 flex items-center justify-center text-[#D9B45A] shadow-md font-bold text-lg font-kufi group-hover:scale-105 transition-transform">
                ب
              </span>
              <span className="font-bold text-lg text-[#1B1A17] dark:text-[#F6EFDD] font-kufi tracking-tight">
                {t('بَيَان', 'Bayan')}
              </span>
            </button>

            {/* Zone 2: Primary Desktop Navigation + Organized 2-Group Overflow Menu */}
            <nav
              aria-label={t('التنقل الرئيسي', 'Main navigation')}
              className="hidden lg:flex items-center gap-1 h-full"
            >
              {[
                { id: 'mushaf', label: t('المصحف الشريف', "Mus'haf"), icon: BookOpen },
                { id: 'memorization', label: t('حلقة الحفظ', 'Hifz Circle'), icon: Award },
                { id: 'ruqyah', label: t('الرقية الشرعية', 'Ruqyah'), icon: ShieldCheck },
                { id: 'khatma', label: t('الختمات', 'Khatmas'), icon: Sparkles },
              ].map((tab) => {
                const Icon = tab.icon;
                const isActive = activeView === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    aria-current={isActive ? 'page' : undefined}
                    onClick={() => {
                      setActiveView(tab.id as ActiveView);
                      setIsDesktopMoreOpen(false);
                    }}
                    className={`relative h-full px-3.5 text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A] ${
                      isActive
                        ? 'text-[#8A6418] dark:text-[#D9B45A] font-bold'
                        : 'text-[#4A4338] dark:text-slate-300 hover:text-[#1B1A17] dark:hover:text-[#F6EFDD]'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5 shrink-0" />
                    <span>{tab.label}</span>
                    {isActive && (
                      <span className="absolute bottom-0 inset-x-2 h-0.5 bg-[#8A6418] dark:bg-[#D9B45A] rounded-full" />
                    )}
                  </button>
                );
              })}

              {/* Secondary Destinations Dropdown ("More") — 2 Logical Groups */}
              <div ref={desktopMoreRef} className="relative h-full flex items-center">
                {(() => {
                  const learningTabs: { id: ActiveView; label: string; sub: string; icon: typeof Heart }[] = [
                    {
                      id: 'translations',
                      label: t('ترجمات المعاني', 'Translations'),
                      sub: t('السويدية والإنجليزية ولغات أخرى', 'Swedish, English & more'),
                      icon: Globe,
                    },
                    {
                      id: 'tajweed',
                      label: t('موسوعة التجويد', 'Tajweed Guide'),
                      sub: t('أحكام التلاوة والأمثلة والتطبيق', 'Rules, examples & practice'),
                      icon: HelpCircle,
                    },
                    {
                      id: 'kids',
                      label: t('تحفيظ الصغار', 'Kids Hifz'),
                      sub: t('تلقين صوتي ونجوم للأطفال', 'Audio prompting & rewards'),
                      icon: Sprout,
                    },
                    {
                      id: 'mood',
                      label: t('القرآن حياتي', 'Quran & Mood'),
                      sub: t('آيات بحسب المشاعر والحال', 'Verses for your heart & state'),
                      icon: Heart,
                    },
                  ];
                  const trackingTabs: { id: ActiveView; label: string; sub: string; icon: typeof Heart }[] = [
                    {
                      id: 'analytics',
                      label: t('سجل الختمات', 'Reading Log'),
                      sub: t('إحصاءات القراءة والنسخ الاحتياطي', 'Stats & local backups'),
                      icon: Calendar,
                    },
                    {
                      id: 'journal',
                      label: t('مفكرتي والعلامات', 'Notes & Bookmarks'),
                      sub: t('الخواطر وعلامات الوقف المحفوظة', 'Reflections & saved bookmarks'),
                      icon: PenLine,
                    },
                  ];
                  const allSecondary = [...learningTabs, ...trackingTabs];
                  const activeSecondary = allSecondary.find((tItem) => tItem.id === activeView);
                  return (
                    <>
                      <button
                        type="button"
                        onClick={() => setIsDesktopMoreOpen((o) => !o)}
                        aria-expanded={isDesktopMoreOpen}
                        aria-haspopup="menu"
                        className={`relative h-full px-3.5 text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A] ${
                          activeSecondary
                            ? 'text-[#8A6418] dark:text-[#D9B45A] font-bold'
                            : isDesktopMoreOpen
                            ? 'text-[#1B1A17] dark:text-[#F6EFDD]'
                            : 'text-[#4A4338] dark:text-slate-300 hover:text-[#1B1A17] dark:hover:text-[#F6EFDD]'
                        }`}
                      >
                        <span>{activeSecondary ? activeSecondary.label : t('المزيد', 'More')}</span>
                        <ChevronDown
                          className={`w-3.5 h-3.5 transition-transform ${
                            isDesktopMoreOpen ? 'rotate-180' : ''
                          }`}
                        />
                        {activeSecondary && (
                          <span className="absolute bottom-0 inset-x-2 h-0.5 bg-[#8A6418] dark:bg-[#D9B45A] rounded-full" />
                        )}
                      </button>

                      {isDesktopMoreOpen && (
                        <div
                          role="menu"
                          className="absolute top-full end-0 mt-1.5 w-72 rounded-2xl bg-[#FBF7EE] dark:bg-[#10161f] border border-[#D9B45A]/35 shadow-2xl p-2 z-50 space-y-2"
                        >
                          <div className="space-y-0.5">
                            <div className="px-2.5 pt-1 pb-0.5 text-[10px] font-bold text-[#8A6418] dark:text-[#D9B45A]/90">
                              {t('التعلّم والتدبّر', 'Learning & Reflection')}
                            </div>
                            {learningTabs.map((item) => {
                              const Icon = item.icon;
                              const isSelected = activeView === item.id;
                              return (
                                <button
                                  key={item.id}
                                  type="button"
                                  role="menuitem"
                                  aria-current={isSelected ? 'page' : undefined}
                                  onClick={() => {
                                    setActiveView(item.id);
                                    setIsDesktopMoreOpen(false);
                                  }}
                                  className={`w-full min-h-[44px] text-start p-2 rounded-xl flex items-center gap-3 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A] ${
                                    isSelected
                                      ? 'bg-[#1F3A6E] dark:bg-[#1F3A6E]/60 text-[#F6EFDD] dark:text-[#D9B45A] border border-[#648CD4]/45'
                                      : 'text-[#1B1A17] dark:text-[#E9E3D3] hover:bg-[#EFE6D1] dark:hover:bg-slate-800/80 border border-transparent'
                                  }`}
                                >
                                  <span
                                    className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                                      isSelected
                                        ? 'bg-[#D9B45A]/20 text-[#D9B45A]'
                                        : 'bg-white dark:bg-slate-950 border border-[#D9B45A]/20 dark:border-slate-800 text-[#1F3A6E] dark:text-slate-300'
                                    }`}
                                  >
                                    <Icon className="w-4 h-4" />
                                  </span>
                                  <span className="min-w-0">
                                    <span className="block text-xs font-bold">{item.label}</span>
                                    <span className={`block text-[10px] truncate ${isSelected ? 'text-[#E9E3D3]/80' : 'text-[#5C5549] dark:text-slate-400'}`}>
                                      {item.sub}
                                    </span>
                                  </span>
                                </button>
                              );
                            })}
                          </div>

                          <div className="border-t border-[#D9B45A]/20 dark:border-slate-800 pt-1.5 space-y-0.5">
                            <div className="px-2.5 pt-0.5 pb-0.5 text-[10px] font-bold text-[#1F3A6E] dark:text-[#648CD4]">
                              {t('المتابعة الشخصية', 'Personal Tracking')}
                            </div>
                            {trackingTabs.map((item) => {
                              const Icon = item.icon;
                              const isSelected = activeView === item.id;
                              return (
                                <button
                                  key={item.id}
                                  type="button"
                                  role="menuitem"
                                  aria-current={isSelected ? 'page' : undefined}
                                  onClick={() => {
                                    setActiveView(item.id);
                                    setIsDesktopMoreOpen(false);
                                  }}
                                  className={`w-full min-h-[44px] text-start p-2 rounded-xl flex items-center gap-3 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A] ${
                                    isSelected
                                      ? 'bg-[#1F3A6E] dark:bg-[#1F3A6E]/60 text-[#F6EFDD] dark:text-[#D9B45A] border border-[#648CD4]/45'
                                      : 'text-[#1B1A17] dark:text-[#E9E3D3] hover:bg-[#EFE6D1] dark:hover:bg-slate-800/80 border border-transparent'
                                  }`}
                                >
                                  <span
                                    className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                                      isSelected
                                        ? 'bg-[#D9B45A]/20 text-[#D9B45A]'
                                        : 'bg-white dark:bg-slate-950 border border-[#D9B45A]/20 dark:border-slate-800 text-[#1F3A6E] dark:text-slate-300'
                                    }`}
                                  >
                                    <Icon className="w-4 h-4" />
                                  </span>
                                  <span className="min-w-0">
                                    <span className="block text-xs font-bold">{item.label}</span>
                                    <span className={`block text-[10px] truncate ${isSelected ? 'text-[#E9E3D3]/80' : 'text-[#5C5549] dark:text-slate-400'}`}>
                                      {item.sub}
                                    </span>
                                  </span>
                                </button>
                              );
                            })}
                          </div>

                          <div className="pt-1.5 mt-1 border-t border-[#D9B45A]/20 dark:border-slate-800">
                            <button
                              type="button"
                              role="menuitem"
                              onClick={() => {
                                setIsDesktopMoreOpen(false);
                                setIsDockCustomizeOpen(true);
                              }}
                              className="w-full min-h-[44px] text-start p-2 rounded-xl flex items-center gap-2.5 text-[#1B1A17] dark:text-[#E9E3D3] hover:bg-[#EFE6D1] dark:hover:bg-slate-800/80 transition-colors cursor-pointer text-xs font-bold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
                            >
                              <span className="w-8 h-8 rounded-lg bg-amber-500/10 text-amber-700 dark:text-amber-400 flex items-center justify-center shrink-0 border border-amber-500/20">
                                <Settings className="w-4 h-4" />
                              </span>
                              <div>
                                <div>{t('ترتيب وتخصيص الشريط الدائري', 'Customize Circular Dock')}</div>
                                <div className="text-[10px] text-[#5C5549] dark:text-slate-400 font-normal">
                                  {t('رتّب الأقسام المفضلة لتظهر في المقدمة', 'Arrange favorite sections upfront')}
                                </div>
                              </div>
                            </button>
                          </div>
                        </div>
                      )}
                    </>
                  );
                })()}
              </div>
            </nav>

            {/* Zone 3: Utilities, Language Switcher, Day/Night Theme Toggle & Daily Wird */}
            <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
              <PWAInstallButton />
              <AmbientAudioBar />

              <button
                type="button"
                onClick={toggleLang}
                aria-label={t('Switch interface to English', 'التبديل إلى الواجهة العربية')}
                title={t('Switch to English', 'التبديل إلى العربية')}
                className="min-w-[40px] min-h-[40px] flex items-center justify-center gap-1.5 px-2.5 rounded-xl bg-white/90 dark:bg-slate-900 hover:bg-[#EFE6D1] dark:hover:bg-slate-800 border border-[#D9B45A]/30 dark:border-slate-800 text-[#1B1A17] dark:text-[#F6EFDD] text-xs font-bold transition-colors cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
              >
                <Languages className="w-3.5 h-3.5 text-[#8A6418] dark:text-[#D9B45A] shrink-0" />
                <span>{lang === 'ar' ? 'EN' : 'عربي'}</span>
              </button>

              <button
                type="button"
                onClick={handleToggleAppTheme}
                aria-label={
                  appTheme === 'dark'
                    ? t('التبديل إلى الوضع النهاري', 'Switch to light mode')
                    : t('التبديل إلى الوضع الليلي', 'Switch to dark mode')
                }
                title={
                  appTheme === 'dark'
                    ? t('الوضع النهاري الدافئ', 'Warm Day Mode')
                    : t('الوضع الليلي الهادي', 'Calm Night Mode')
                }
                className="min-w-[40px] min-h-[40px] flex items-center justify-center gap-1.5 px-2.5 rounded-xl bg-white/90 dark:bg-slate-900 hover:bg-[#EFE6D1] dark:hover:bg-slate-800 border border-[#D9B45A]/30 dark:border-slate-800 text-[#1B1A17] dark:text-[#F6EFDD] text-xs font-semibold transition-colors cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
              >
                {appTheme === 'dark' ? (
                  <Sun className="w-4 h-4 text-[#D9B45A] shrink-0" />
                ) : (
                  <Moon className="w-4 h-4 text-[#1F3A6E] shrink-0" />
                )}
                <span className="hidden xl:inline">
                  {appTheme === 'dark' ? t('نهاري', 'Day') : t('ليلي', 'Night')}
                </span>
              </button>

              {(() => {
                const wirdSummary = getDailyWirdSummary(personalKhatmaPlan);
                return (
                  <button
                    type="button"
                    onClick={() => {
                      setPersonalKhatmaPlan(loadPersonalKhatmaPlan());
                      setIsKhatmaPlannerOpen(true);
                    }}
                    className={`min-h-[40px] flex items-center gap-1.5 py-2 px-3 sm:px-3.5 rounded-xl border text-xs font-bold whitespace-nowrap shrink-0 shadow-sm transition-colors cursor-pointer tabular-nums focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A] ${
                      wirdSummary.hasPlan && wirdSummary.isTodayComplete
                        ? 'bg-emerald-700 dark:bg-emerald-950/80 hover:bg-emerald-800 dark:hover:bg-emerald-900 border-emerald-500/50 text-white dark:text-emerald-200'
                        : 'bg-[#1F3A6E] hover:bg-[#2E5499] border-[#648CD4]/45 text-[#F6EFDD]'
                    }`}
                    title={
                      wirdSummary.hasPlan
                        ? t(
                            `وِرد اليوم: ${formatLocalizedDigits(wirdSummary.todayPagesRead, lang)} من ${formatLocalizedDigits(wirdSummary.dailyTargetPages, lang)} صفحة`,
                            `Today's Wird: ${wirdSummary.todayPagesRead} of ${wirdSummary.dailyTargetPages} pages`
                          )
                        : t('مخطط الورد والختمة الذكية', 'Smart Daily Wird & Khatma Planner')
                    }
                  >
                    <Flame className={`w-3.5 h-3.5 shrink-0 ${wirdSummary.hasPlan && wirdSummary.isTodayComplete ? 'text-emerald-300 dark:text-emerald-400' : 'text-[#D9B45A]'}`} />
                    {wirdSummary.hasPlan ? (
                      <>
                        <span className="sm:hidden">
                          {formatLocalizedDigits(wirdSummary.todayPagesRead, lang)}/{formatLocalizedDigits(wirdSummary.dailyTargetPages, lang)}
                        </span>
                        <span className="hidden sm:inline">
                          {wirdSummary.isTodayComplete
                            ? t('✓ اكتمل الورد', '✓ Wird Done')
                            : t(
                                `الورد (${formatLocalizedDigits(wirdSummary.todayPagesRead, lang)}/${formatLocalizedDigits(wirdSummary.dailyTargetPages, lang)})`,
                                `Wird (${wirdSummary.todayPagesRead}/${wirdSummary.dailyTargetPages})`
                              )}
                        </span>
                      </>
                    ) : (
                      <>
                        <span className="sm:hidden">{t('الورد', 'Wird')}</span>
                        <span className="hidden sm:inline">{t('مخطط الورد', 'Daily Wird')}</span>
                      </>
                    )}
                  </button>
                );
              })()}
            </div>
          </div>
        </header>
      )}

      {/* Main Viewport Content */}
      <main
        id="main-content"
        tabIndex={-1}
        className={`flex-1 w-full mx-auto transition-all focus:outline-none ${
        isFullScreenReading
          ? 'p-0 max-w-full m-0'
          : activeView === 'mushaf'
          ? 'p-0 lg:max-w-7xl lg:px-5 lg:py-4 lg:pb-24'
          : dockMode === 'navigation'
          ? 'max-w-7xl p-3 sm:p-5 pb-28'
          : isAudioBarVisible
          ? 'max-w-7xl p-3 sm:p-5 pb-32 md:pb-24 lg:pb-20'
          : 'max-w-7xl p-3 sm:p-5 pb-24 lg:pb-12'
      }`}>
        {activeView === 'mushaf' && (
          <div className="relative">

            {isLoadingSurah && surahData && (
              <div className="mb-2 flex items-center justify-center gap-2 py-1 px-3 rounded-xl bg-[#FBF7EE] dark:bg-[#142038] border border-[#D9B45A]/30 text-xs text-[#8A6418] dark:text-[#D9B45A] max-w-fit mx-auto">
                <div className="w-3 h-3 rounded-full border-2 border-[#D9B45A] border-t-transparent animate-spin" />
                <span>{t('جارٍ تحميل السورة الكريمة…', 'Loading Surah…')}</span>
              </div>
            )}

            {isLoadingSurah && !surahData ? (
              <div className="p-16 text-center rounded-2xl bg-[#FBF7EE] dark:bg-[#10161f]/60 border border-[#D9B45A]/25 dark:border-slate-800 flex flex-col items-center justify-center space-y-3">
                <div className="w-10 h-10 rounded-full border-2 border-[#D9B45A] border-t-transparent animate-spin" />
                <p className="text-xs text-[#5C5549] dark:text-slate-300 font-medium">
                  {t('جارٍ تحميل السورة بالرسم العثماني المعتمد…', 'Loading authenticated Uthmani script…')}
                </p>
              </div>
            ) : surahError && !surahData ? (
              <div className="p-10 text-center rounded-2xl bg-rose-50 dark:bg-rose-950/20 border border-rose-500/30 flex flex-col items-center justify-center space-y-4 max-w-lg mx-auto my-12 shadow-2xl">
                <div className="w-12 h-12 rounded-2xl bg-rose-500/15 dark:bg-rose-500/20 text-rose-600 dark:text-rose-400 flex items-center justify-center">
                  <AlertCircle className="w-6 h-6" />
                </div>
                <div className="space-y-1">
                  <h3 className="text-base font-bold text-[#1B1A17] dark:text-[#F6EFDD]">
                    {t('تعذر تحميل السورة الكريمة', 'Could not load Surah')}
                  </h3>
                  <p className="text-xs text-[#5C5549] dark:text-slate-300 leading-relaxed">{surahError}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setSurahReloadTrigger(c => c + 1)}
                  className="min-h-[42px] py-2.5 px-6 rounded-xl bg-[#1F3A6E] hover:bg-[#2E5499] border border-[#648CD4]/45 text-[#F6EFDD] font-bold text-xs flex items-center gap-2 shadow-lg transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
                >
                  <RefreshCw className="w-4 h-4" />
                  <span>{t('إعادة المحاولة الآن', 'Retry Now')}</span>
                </button>
              </div>
            ) : surahData ? (
              <QuranReader
                surahData={surahData}
                activeAyahNumber={activeAyahNumber}
                onSelectAyah={(a, overrideSurahNumber) => {
                  if (!overrideSurahNumber || overrideSurahNumber === surahData.meta.number) {
                    setActiveAyahNumber(a.numberInSurah);
                  }
                  trackAyahInteraction(a.overallNumber);
                }}
                onAyahAudioSelect={handlePlayAyahAudio}
                onOpenShareModal={(a, overrideSurahNumber, overrideSurahName) => {
                  setShareSurahNumber(overrideSurahNumber || surahData.meta.number);
                  setShareSurahName(overrideSurahName || surahData.meta.name);
                  setShareAyah(a);
                }}
                onOpenTadabburModal={(a, overrideSurahNumber, overrideSurahName) => {
                  setTadabburSurahContext(
                    overrideSurahNumber && overrideSurahName
                      ? { number: overrideSurahNumber, name: overrideSurahName }
                      : { number: surahData.meta.number, name: surahData.meta.name }
                  );
                  setTadabburAyah(a);
                }}
                isTajweedActive={isTajweedActive}
                onToggleTajweed={() => setIsTajweedActive(!isTajweedActive)}
                isSmartScrollActive={isSmartScrollActive}
                onToggleSmartScroll={() => setIsSmartScrollActive(!isSmartScrollActive)}
                onOpenTajweedLegend={() => setIsTajweedLegendOpen(true)}
                isPlayingAudio={isPlayingAudio}
                playTriggerNonce={playTriggerNonce}
                currentTime={audioCurrentTime}
                duration={audioDuration}
                playbackRate={audioPlaybackSpeed}
                isFullScreen={isFullScreenReading}
                onToggleFullScreen={handleToggleFullScreen}
                isAudioBarVisible={isAudioBarVisible}
                onToggleAudioBar={() => setIsAudioBarVisible(prev => !prev)}
                onOpenSurahPicker={() => {
                  setPickerTab('surahs');
                  setIsSurahPickerOpen(true);
                }}
                onOpenAyahSearch={() => {
                  setPickerTab('ayahs');
                  setIsSurahPickerOpen(true);
                }}
                selectedReciter={selectedReciter}
                onTogglePlayAudio={() => {
                  const next = !isPlayingAudio;
                  setIsPlayingAudio(next);
                  if (next) setIsAudioBarVisible(true);
                }}
                prefsReloadNonce={prefsReloadNonce}
                appTheme={appTheme}
                onToggleAppTheme={handleToggleAppTheme}
                onOpenKhatmaPlanner={() => {
                  setPersonalKhatmaPlan(loadPersonalKhatmaPlan());
                  setIsKhatmaPlannerOpen(true);
                }}
                onOpenMemorization={(ctx) => {
                  setPendingMushafPageTarget({
                    surahNumber: ctx.surahNumber,
                    pageNumber: ctx.pageNumber,
                    reciteViewMode: ctx.readerMode === 'page' ? 'full-page' : 'single-ayah',
                  });
                  if (ctx.surahNumber !== currentSurahNumber) {
                    pendingTargetAyahRef.current = ctx.ayahNumber;
                    setCurrentSurahNumber(ctx.surahNumber);
                  } else {
                    setActiveAyahNumber(ctx.ayahNumber);
                  }
                  setIsFullScreenReading(false);
                  setIsMushafAudioSheetOpen(false);
                  setActiveView('memorization');
                }}
                onNavigateView={(view) => {
                  setIsFullScreenReading(false);
                  setIsMushafAudioSheetOpen(false);
                  setActiveView(view);
                }}
                onNavigateToAyah={handleNavigateToAyah}
                onNavigateToJuz={handleNavigateToJuz}
                onOpenAudioSheet={() => setIsMushafAudioSheetOpen((prev) => !prev)}
                isAudioSheetOpen={isMushafAudioSheetOpen}
                savedResumePos={savedResumePos}
                customDockOrder={customDockOrder}
                onCustomizeDock={() => setIsDockCustomizeOpen(true)}
                activeRiwayah={riwayah}
                onChangeRiwayah={handleChangeRiwayah}
                mushafFont={mushafFont}
                onChangeMushafFont={setMushafFont}
              />
            ) : null}
          </div>
        )}

        {activeView !== 'mushaf' && (
          <LazySectionBoundary resetKey={activeView}>
            <Suspense fallback={<SectionLoadingFallback />}>
              {activeView === 'memorization' && (
                surahData && surahData.meta.number === currentSurahNumber ? (
                  <MemorizationMode
                    ayahs={surahData.ayahs}
                    surahNumber={surahData.meta.number}
                    surahName={surahData.meta.name}
                    onClose={() => {
                      setIsPlayingAudio(false);
                      setActiveView('mushaf');
                    }}
                    onPlayAyah={(ayahNum) => handlePlayAyahAudio(ayahNum)}
                    onPauseAudio={() => setIsPlayingAudio(false)}
                    onFocusAyah={(ayahNum) => setActiveAyahNumber(ayahNum)}
                    onChangeSurah={(surahNum) => {
                      if (surahNum !== currentSurahNumber) {
                        setIsPlayingAudio(false);
                        pendingTargetAyahRef.current = 1;
                        setCurrentSurahNumber(surahNum);
                      }
                    }}
                    activeAudioAyahNumber={activeAyahNumber}
                    isPlayingAudio={isPlayingAudio}
                    repeatTarget={memorizationRepeatTarget}
                    onChangeRepeatTarget={(target) => {
                      setMemorizationRepeatTarget(target);
                    }}
                    currentRepeat={memorizationCurrentRepeat}
                    playbackCycleEvent={memorizationPlaybackCycle}
                    reciterName={selectedReciter.name}
                    reciterServerKey={selectedReciter.serverKey}
                  />
                ) : (
                  <div className="p-16 text-center rounded-2xl bg-[#FBF7EE] dark:bg-[#10161f]/60 border border-[#D9B45A]/25 dark:border-slate-800 flex flex-col items-center justify-center space-y-3">
                    <div className="w-10 h-10 rounded-full border-2 border-[#D9B45A] border-t-transparent animate-spin" />
                    <p className="text-xs text-[#5C5549] dark:text-slate-300 font-medium">
                      {t('جارٍ تجهيز آيات السورة لحلقة الحفظ…', 'Preparing Surah verses for Hifz Circle…')}
                    </p>
                  </div>
                )
              )}

              {activeView === 'kids' && (
                <KidsHifzSection />
              )}

              {activeView === 'translations' && (
                <TranslationsSection
                  initialSurahNumber={currentSurahNumber}
                  activeAudioSurahNumber={currentSurahNumber}
                  activeAudioAyahNumber={activeAyahNumber}
                  isPlayingAudio={isPlayingAudio}
                  onPlayAyah={(surahNum, ayahNum) => handlePlayAyahAudio(ayahNum, surahNum)}
                  onPauseAudio={() => setIsPlayingAudio(false)}
                  onNavigateToAyah={handleNavigateToAyah}
                  onShareVerse={({ surahNumber, surahName, verse, edition }) => {
                    setShareSurahNumber(surahNumber);
                    setShareSurahName(surahName);
                    setShareReflectionContext({
                      text: verse.translationText,
                      dir: edition.dir,
                      label: t(`ترجمة المعاني (${edition.nativeTitle})`, `Translation (${edition.nativeTitle})`),
                    });
                    setShareAyah({
                      numberInSurah: verse.ayahNumber,
                      overallNumber: verse.overallNumber || verse.ayahNumber,
                      text: verse.arabicText,
                      tafsir: verse.translationText,
                      juz: verse.juz || 1,
                      page: verse.page || 1,
                      hizbQuarter: 1,
                    });
                  }}
                />
              )}

              {activeView === 'ruqyah' && (
                <RuqyahSection
                  onNavigateToAyah={handleNavigateToAyah}
                  onPlayAyahAudio={handlePlayAyahAudio}
                />
              )}

              {activeView === 'mood' && (
                <MoodVersesExplorer
                  onNavigateToAyah={handleNavigateToAyah}
                  onPlayAyahAudio={(surahNum, ayahNum) => handlePlayAyahAudio(ayahNum, surahNum)}
                  onPauseAudio={() => setIsPlayingAudio(false)}
                  activeAudioSurahNumber={currentSurahNumber}
                  activeAudioAyahNumber={activeAyahNumber}
                  isPlayingAudio={isPlayingAudio}
                  onOpenTadabbur={(verse) =>
                    handleOpenTadabburForRef({
                      surahNumber: verse.surahNumber,
                      surahName: verse.surahName,
                      ayahNumber: verse.ayahNumber,
                      arabicText: verse.arabicText,
                      tafsirHint: lang === 'en' ? verse.tafsirHintEn || verse.tafsirHint : verse.tafsirHint,
                      reflectionText: lang === 'en' ? verse.reflectionEn || verse.reflection : verse.reflection,
                    })
                  }
                  onMemorizeAyah={handleLaunchMemorizationAtAyah}
                  onShareVerse={({ surahNumber, surahName, arabicText, ayahNumber, reflectionText }) => {
                    handleShareContextualVerse({
                      surahNumber,
                      surahName,
                      arabicText,
                      ayahNumber,
                      reflectionText,
                      labelAr: 'القرآن حياتي · لمسة تدبر',
                      labelEn: 'Quran & Mood · Reflection',
                    });
                  }}
                />
              )}

              {activeView === 'analytics' && (
                <FaithAnalytics
                  onBackupRestored={handleBackupRestored}
                  onNavigateView={(view) => setActiveView(view)}
                  onNavigateToAyah={handleNavigateToAyah}
                  onStartHifzReview={handleLaunchMemorizationAtAyah}
                  onOpenKhatmaPlanner={() => {
                    setPersonalKhatmaPlan(loadPersonalKhatmaPlan());
                    setIsKhatmaPlannerOpen(true);
                  }}
                />
              )}

              {activeView === 'khatma' && (
                <CollectiveKhatma
                  onNavigateToJuz={handleNavigateToJuz}
                  onNavigateToAyah={handleNavigateToAyah}
                  onOpenPersonalPlanner={() => {
                    setPersonalKhatmaPlan(loadPersonalKhatmaPlan());
                    setIsKhatmaPlannerOpen(true);
                  }}
                />
              )}

              {activeView === 'tajweed' && (
                <TajweedEncyclopedia
                  selectedReciter={selectedReciter}
                  onNavigateToAyah={handleNavigateToAyah}
                  onPauseAudio={() => setIsPlayingAudio(false)}
                />
              )}

              {activeView === 'journal' && (
                <QuranJournal
                  notes={journalNotes}
                  onDeleteNote={handleDeleteJournalNote}
                  onUpdateNote={handleUpdateJournalNote}
                  onNavigateToAyah={handleNavigateToAyah}
                  onPlayAyahAudio={(surahNum, ayahNum) => handlePlayAyahAudio(ayahNum, surahNum)}
                  onPauseAudio={() => setIsPlayingAudio(false)}
                  activeAudioSurahNumber={currentSurahNumber}
                  activeAudioAyahNumber={activeAyahNumber}
                  isPlayingAudio={isPlayingAudio}
                  onOpenMushaf={() => setActiveView('mushaf')}
                  onShareVerse={({ surahNumber, surahName, ayahNumber, arabicText, reflectionText }) => {
                    handleShareContextualVerse({
                      surahNumber,
                      surahName,
                      ayahNumber,
                      arabicText,
                      reflectionText,
                      labelAr: 'مفكرتي · خاطرة تدبر',
                      labelEn: 'Journal · Reflection',
                    });
                  }}
                />
              )}
            </Suspense>
          </LazySectionBoundary>
        )}
      </main>

      {/* Floating Audio Player Bar (Persistent so recitation is never cut off, hidden in Kids mode) */}
      {surahData && activeView !== 'kids' && (
        <AudioPlayerBar
          surahNumber={surahData.meta.number}
          surahName={surahData.meta.name}
          totalAyahs={surahData.meta.numberOfAyahs}
          currentAyahNumber={activeAyahNumber}
          onAyahChange={(num) => {
            setActiveAyahNumber(num);
            setAudioCurrentTime(0);
          }}
          isPlaying={isPlayingAudio}
          onPlayPauseToggle={(playing) => {
            if (!playing) {
              pendingAutoPlayRef.current = null;
            }
            setIsPlayingAudio(playing);
          }}
          isSmartScrollEnabled={isSmartScrollActive}
          onToggleSmartScroll={() => setIsSmartScrollActive(!isSmartScrollActive)}
          onPlaybackProgress={(cur, dur, rate) => {
            setAudioCurrentTime(cur);
            setAudioDuration(dur);
            if (typeof rate === 'number' && Number.isFinite(rate) && rate > 0) {
              setAudioPlaybackSpeed((prev) => (prev === rate ? prev : rate));
            }
          }}
          onAyahComplete={(ayahNum, durationSec) => {
            const completedAyah = surahData.ayahs.find((a) => a.numberInSurah === ayahNum);
            if (completedAyah) {
              trackAyahInteraction(completedAyah.overallNumber, durationSec);
              if (completedAyah.page) {
                recordMushafPageReadInWird(completedAyah.page);
              }
            }
          }}
          isFullScreen={isFullScreenReading}
          isVisible={isAudioBarVisible}
          onHideBar={() => setIsAudioBarVisible(false)}
          selectedReciter={selectedReciter}
          onSelectReciter={(r) => setSelectedReciter(r)}
          activeRiwayah={riwayah}
          playTriggerNonce={playTriggerNonce}
          stopAfterAyahMode={activeView === 'memorization'}
          memorizationRepeatTarget={memorizationRepeatTarget}
          onMemorizationRepeatChange={setMemorizationCurrentRepeat}
          onPlaybackCycleComplete={(ayahNum) => {
            if (activeView === 'memorization') {
              setMemorizationPlaybackCycle((prev) => ({
                ayahNumber: ayahNum,
                nonce: (prev?.nonce ?? 0) + 1,
              }));
            }
          }}
          onAdvanceNextSurah={
            activeView === 'mushaf'
              ? (nextSurahNumber) => handlePlayAyahAudio(1, nextSurahNumber)
              : undefined
          }
          mushafSheetMode={dockMode !== 'hidden'}
          isMushafSheetOpen={isMushafAudioSheetOpen}
          onCloseMushafSheet={() => setIsMushafAudioSheetOpen(false)}
          isChromeHidden={isFullScreenReading}
        />
      )}

      {/* Unified Circular Glass Dock across Reading, Reference & Tracker Sections */}
      {dockMode === 'navigation' && (
        <CircularGlassDock
          items={navigationDockItems}
          activeItemId={activeView}
          isLightSurface={isLightAppTheme}
          surfaceClasses={navGlassDockClasses}
          dir={dir}
          lang={lang}
          ariaLabel={t('التنقل السريع الدائري بين الأقسام', 'Quick circular section navigation')}
          trackAriaLabel={t(
            'أقسام تطبيق بيان الدائرية — اسحب يميناً أو يساراً للتبديل بين الأقسام',
            'Rotating Bayan sections — swipe left or right to switch sections'
          )}
          prevLabel={t('الأقسام السابقة', 'Previous sections')}
          nextLabel={t('المزيد من الأقسام', 'More sections')}
          showAudioProgress={isPlayingAudio}
          audioProgressPercent={navAudioProgressPercent}
          primaryCta={{
            label: t('تلاوة', 'Recite'),
            title: t('تشغيل أو إيقاف التلاوة الصوتية (زر يمين لخيارات القارئ)', 'Play or pause audio recitation (right-click for reciter sheet)'),
            isActive: isPlayingAudio || isMushafAudioSheetOpen,
            icon: isPlayingAudio ? (
              <Pause className="w-4 h-4 fill-current" />
            ) : (
              <Play className={`w-4 h-4 ${isLightAppTheme ? 'text-[#1F3A6E]' : 'text-[#D9B45A]'}`} />
            ),
            onClick: () => {
              const next = !isPlayingAudio;
              setIsPlayingAudio(next);
              if (next) setIsAudioBarVisible(true);
            },
            onContextMenu: (e) => {
              e.preventDefault();
              setIsMushafAudioSheetOpen((prev) => !prev);
            },
          }}
          onCustomize={() => setIsDockCustomizeOpen(true)}
        />
      )}

      {/* Mobile Bottom Navigation Bar (Only active in protected studio/kids modes where Circular Dock is hidden) */}
      {!isFullScreenReading && dockMode === 'hidden' && (
        <nav
          aria-label={t('التنقل السفلي', 'Bottom navigation')}
          className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-[#FBF7EE]/95 dark:bg-[#0d121a]/95 border-t border-[#D9B45A]/25 dark:border-slate-800 backdrop-blur-xl shadow-2xl flex items-center justify-around px-2 pt-1.5 pb-[max(0.375rem,env(safe-area-inset-bottom))] select-none"
        >
          {[
            { id: 'mushaf', label: t('المصحف', "Mus'haf"), icon: BookOpen },
            { id: 'memorization', label: t('الحفظ', 'Hifz'), icon: Award },
            { id: 'ruqyah', label: t('الرقية', 'Ruqyah'), icon: ShieldCheck },
            { id: 'khatma', label: t('الختمات', 'Khatma'), icon: Sparkles },
          ].map((tab) => {
            const Icon = tab.icon;
            const isActive = activeView === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                aria-current={isActive ? 'page' : undefined}
                onClick={() => {
                  setActiveView(tab.id as ActiveView);
                  setIsMobileMoreOpen(false);
                }}
                className={`min-h-[44px] flex flex-col items-center justify-center flex-1 py-1 rounded-xl transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A] ${
                  isActive
                    ? 'text-[#8A6418] dark:text-[#D9B45A] font-bold'
                    : 'text-[#4A4338] dark:text-slate-300 hover:text-[#1B1A17] dark:hover:text-white'
                }`}
              >
                <div className={`p-1 rounded-lg transition-colors ${
                  isActive ? 'bg-[#1F3A6E] dark:bg-[#1F3A6E]/60 text-[#D9B45A]' : ''
                }`}>
                  <Icon className="w-5 h-5" />
                </div>
                <span className="text-[11px] mt-0.5 tracking-tight font-medium">{tab.label}</span>
              </button>
            );
          })}

          {/* More Drawer Button */}
          <button
            type="button"
            onClick={() => setIsMobileMoreOpen(!isMobileMoreOpen)}
            aria-expanded={isMobileMoreOpen}
            className={`min-h-[44px] flex flex-col items-center justify-center flex-1 py-1 rounded-xl transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A] ${
              isMobileMoreOpen || ['kids', 'translations', 'mood', 'analytics', 'tajweed', 'journal'].includes(activeView)
                ? 'text-[#8A6418] dark:text-[#D9B45A] font-bold'
                : 'text-[#4A4338] dark:text-slate-300 hover:text-[#1B1A17] dark:hover:text-white'
            }`}
          >
            <div className={`p-1 rounded-lg transition-colors ${
              isMobileMoreOpen || ['kids', 'translations', 'mood', 'analytics', 'tajweed', 'journal'].includes(activeView)
                ? 'bg-[#1F3A6E] dark:bg-[#1F3A6E]/60 text-[#D9B45A]'
                : ''
            }`}>
              <Menu className="w-5 h-5" />
            </div>
            <span className="text-[11px] mt-0.5 tracking-tight font-medium">{t('المزيد', 'More')}</span>
          </button>
        </nav>
      )}

      {/* Mobile "More" Bottom Sheet Drawer (2 Organized Groups) */}
      {isMobileMoreOpen && !isFullScreenReading && (
        <>
          <div
            className="lg:hidden fixed inset-0 z-50 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200"
            onClick={() => setIsMobileMoreOpen(false)}
          />

          <div
            ref={mobileMoreDrawerRef}
            role="dialog"
            aria-modal="true"
            aria-label={t('أقسام بيان القرآنية', 'Bayan Sections')}
            className="lg:hidden fixed bottom-0 left-0 right-0 z-50 max-h-[85vh] bg-[#FBF7EE] dark:bg-[#10161f] border-t border-[#D9B45A]/35 rounded-t-3xl shadow-2xl p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] overflow-y-auto animate-in slide-from-bottom duration-250 space-y-4"
          >
            <div className="w-12 h-1.5 bg-[#D9B45A]/40 dark:bg-slate-700 rounded-full mx-auto" />

            <div className="flex items-center justify-between pb-2 border-b border-[#D9B45A]/20 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-[#8A6418] dark:text-[#D9B45A]" />
                <h3 className="font-bold text-[#1B1A17] dark:text-[#F6EFDD] text-sm font-kufi">
                  {t('أقسام بيان القرآنية', 'Bayan Sections')}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setIsMobileMoreOpen(false)}
                aria-label={t('إغلاق القائمة', 'Close menu')}
                className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg text-[#5C5549] dark:text-slate-400 hover:text-[#1B1A17] dark:hover:text-white hover:bg-[#EFE6D1] dark:hover:bg-slate-800 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-4">
              {/* Group 1: Learning & Tadabbur */}
              <div className="space-y-2">
                <div className="text-[11px] font-bold text-[#8A6418] dark:text-[#D9B45A] px-1">
                  {t('التعلّم والتدبّر', 'Learning & Reflection')}
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  {[
                    {
                      id: 'translations',
                      label: t('ترجمات المعاني', 'Translations'),
                      sub: t('السويدية والإنجليزية ولغات أخرى', 'Swedish, English & more'),
                      icon: Globe,
                      color: 'text-[#1F3A6E] dark:text-[#648CD4] bg-[#1F3A6E]/10 dark:bg-[#1F3A6E]/40 border-[#648CD4]/35'
                    },
                    {
                      id: 'tajweed',
                      label: t('موسوعة التجويد', 'Tajweed Guide'),
                      sub: t('أحكام التلاوة والتدريب الصوتي', 'Rules & audio practice'),
                      icon: HelpCircle,
                      color: 'text-[#8A6418] dark:text-[#D9B45A] bg-[#D9B45A]/15 border-[#D9B45A]/30'
                    },
                    {
                      id: 'kids',
                      label: t('تحفيظ الصغار', 'Kids Hifz'),
                      sub: t('تلقين صوتي ونجوم للأطفال', 'Audio prompting & rewards'),
                      icon: Sprout,
                      color: 'text-emerald-700 dark:text-emerald-300 bg-emerald-500/15 dark:bg-emerald-950/60 border-emerald-500/40'
                    },
                    {
                      id: 'mood',
                      label: t('القرآن حياتي', 'Quran & Mood'),
                      sub: t('آيات بحسب مشاعرك وحالك', 'Verses for your heart'),
                      icon: Heart,
                      color: 'text-[#1F3A6E] dark:text-[#648CD4] bg-[#1F3A6E]/10 dark:bg-[#1F3A6E]/40 border-[#648CD4]/35'
                    },
                  ].map((item) => {
                    const Icon = item.icon;
                    const isActive = activeView === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        aria-current={isActive ? 'page' : undefined}
                        onClick={() => {
                          setActiveView(item.id as ActiveView);
                          setIsMobileMoreOpen(false);
                        }}
                        className={`min-h-[44px] p-3 rounded-2xl border text-start transition-all flex flex-col gap-2 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A] ${
                          isActive
                            ? 'bg-[#1F3A6E] dark:bg-[#1F3A6E]/55 border-[#D9B45A] text-[#F6EFDD] shadow-md'
                            : 'bg-white dark:bg-slate-950/70 border-[#D9B45A]/25 dark:border-slate-800 text-[#1B1A17] dark:text-slate-200 hover:border-[#D9B45A]/50 dark:hover:border-slate-700'
                        }`}
                      >
                        <div className={`w-8 h-8 rounded-xl border flex items-center justify-center ${isActive ? 'bg-[#D9B45A]/20 border-[#D9B45A]/45 text-[#D9B45A]' : item.color}`}>
                          <Icon className="w-4 h-4" />
                        </div>
                        <div>
                          <div className={`font-bold text-xs ${isActive ? 'text-[#F6EFDD]' : 'text-[#1B1A17] dark:text-[#F6EFDD]'}`}>{item.label}</div>
                          <div className={`text-[11px] leading-tight mt-0.5 ${isActive ? 'text-[#E9E3D3]/80' : 'text-[#5C5549] dark:text-slate-400'}`}>{item.sub}</div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Group 2: Personal Tracking */}
              <div className="space-y-2">
                <div className="text-[11px] font-bold text-[#1F3A6E] dark:text-[#648CD4] px-1">
                  {t('المتابعة الشخصية', 'Personal Tracking')}
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  {[
                    {
                      id: 'analytics',
                      label: t('سجل الختمات', 'Reading Log'),
                      sub: t('إحصاءات التدبر والنسخ الاحتياطي', 'Stats & local backups'),
                      icon: Calendar,
                      color: 'text-[#1F3A6E] dark:text-[#648CD4] bg-[#1F3A6E]/10 dark:bg-[#1F3A6E]/40 border-[#648CD4]/35'
                    },
                    {
                      id: 'journal',
                      label: t('مفكرتي والعلامات', 'Notes & Bookmarks'),
                      sub: t('خواطر التدبر وعلامات الوقف', 'Reflections & bookmarks'),
                      icon: PenLine,
                      color: 'text-[#1F3A6E] dark:text-[#648CD4] bg-[#1F3A6E]/10 dark:bg-[#1F3A6E]/40 border-[#648CD4]/35'
                    },
                    {
                      id: 'planner',
                      label: t('مخطط الورد', 'Daily Wird'),
                      sub: t('جدول الختمة الميسرة في ٣٠ يوماً', 'Guided 30-day Khatma plan'),
                      icon: Flame,
                      color: 'text-[#8A6418] dark:text-[#D9B45A] bg-[#D9B45A]/15 border-[#D9B45A]/30',
                      action: () => {
                        setIsMobileMoreOpen(false);
                        setPersonalKhatmaPlan(loadPersonalKhatmaPlan());
                        setIsKhatmaPlannerOpen(true);
                      }
                    },
                  ].map((item) => {
                    const Icon = item.icon;
                    const isActive = activeView === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        aria-current={isActive ? 'page' : undefined}
                        onClick={() => {
                          if (item.action) {
                            item.action();
                          } else {
                            setActiveView(item.id as ActiveView);
                            setIsMobileMoreOpen(false);
                          }
                        }}
                        className={`min-h-[44px] p-3 rounded-2xl border text-start transition-all flex flex-col gap-2 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A] ${
                          isActive
                            ? 'bg-[#1F3A6E] dark:bg-[#1F3A6E]/55 border-[#D9B45A] text-[#F6EFDD] shadow-md'
                            : 'bg-white dark:bg-slate-950/70 border-[#D9B45A]/25 dark:border-slate-800 text-[#1B1A17] dark:text-slate-200 hover:border-[#D9B45A]/50 dark:hover:border-slate-700'
                        }`}
                      >
                        <div className={`w-8 h-8 rounded-xl border flex items-center justify-center ${isActive ? 'bg-[#D9B45A]/20 border-[#D9B45A]/45 text-[#D9B45A]' : item.color}`}>
                          <Icon className="w-4 h-4" />
                        </div>
                        <div>
                          <div className={`font-bold text-xs ${isActive ? 'text-[#F6EFDD]' : 'text-[#1B1A17] dark:text-[#F6EFDD]'}`}>{item.label}</div>
                          <div className={`text-[11px] leading-tight mt-0.5 ${isActive ? 'text-[#E9E3D3]/80' : 'text-[#5C5549] dark:text-slate-400'}`}>{item.sub}</div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="pt-2 border-t border-[#D9B45A]/20 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs text-[#5C5549] dark:text-slate-400">
              <span className="text-[11px]">{t('وقف خيري لوجه الله تعالى', 'Charitable Sadaqah Jariyah project')}</span>
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={toggleLang}
                  aria-label={t('Switch interface to English', 'التبديل إلى الواجهة العربية')}
                  className="min-h-[40px] py-1.5 px-3 rounded-xl bg-white dark:bg-slate-950 border border-[#D9B45A]/30 dark:border-slate-800 text-[#1B1A17] dark:text-[#F6EFDD] font-bold text-xs flex items-center gap-1.5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
                >
                  <Languages className="w-3.5 h-3.5 text-[#8A6418] dark:text-[#D9B45A]" />
                  <span>{lang === 'ar' ? 'EN' : 'عربي'}</span>
                </button>
                <button
                  type="button"
                  onClick={handleToggleAppTheme}
                  className="min-h-[40px] py-1.5 px-3 rounded-xl bg-white dark:bg-slate-950 border border-[#D9B45A]/30 dark:border-slate-800 text-[#1B1A17] dark:text-[#F6EFDD] font-bold text-xs flex items-center gap-1.5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
                >
                  {appTheme === 'dark' ? <Sun className="w-3.5 h-3.5 text-[#D9B45A]" /> : <Moon className="w-3.5 h-3.5 text-[#1F3A6E]" />}
                  <span>{appTheme === 'dark' ? t('نهاري', 'Day') : t('ليلي', 'Night')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIsMobileMoreOpen(false);
                    if (!isFullScreenReading) handleToggleFullScreen();
                  }}
                  className="min-h-[40px] py-1.5 px-3 rounded-xl bg-[#D9B45A]/15 border border-[#D9B45A]/35 text-[#8A6418] dark:text-[#D9B45A] font-bold text-xs flex items-center gap-1 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
                >
                  <Maximize2 className="w-3.5 h-3.5" />
                  <span>{t('ملء الشاشة', 'Fullscreen')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIsMobileMoreOpen(false);
                    setIsDockCustomizeOpen(true);
                  }}
                  className="min-h-[40px] py-1.5 px-3 rounded-xl bg-[#EFE6D1] dark:bg-slate-800 border border-[#8A6418]/30 dark:border-slate-700 text-[#1B1A17] dark:text-[#F6EFDD] font-bold text-xs flex items-center gap-1.5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
                >
                  <Settings className="w-3.5 h-3.5 text-[#8A6418] dark:text-[#D9B45A]" />
                  <span>{t('ترتيب الشريط', 'Reorder Dock')}</span>
                </button>
              </div>
            </div>
          </div>
        </>
      )}

      {/* Surah Picker & Full-Quran Search Modal */}
      {isSurahPickerOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={t('فهرس السور والبحث في القرآن', 'Surah Index & Quran Search')}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-in fade-in duration-150"
        >
          <div
            ref={surahPickerDialogRef}
            className="relative w-full max-w-2xl max-h-[85vh] bg-[#FBF7EE] dark:bg-[#10161f] border border-[#D9B45A]/35 rounded-2xl shadow-2xl flex flex-col overflow-hidden"
          >
            <div className="p-4 border-b border-[#D9B45A]/20 dark:border-slate-800 bg-[#EFE6D1]/70 dark:bg-[#0b1018] flex items-center justify-between gap-2">
              <div
                role="tablist"
                aria-label={t('تبويبات الفهرس والبحث', 'Index and search tabs')}
                className="flex items-center gap-2"
              >
                <button
                  ref={(el) => { surahPickerTabRefs.current.surahs = el; }}
                  type="button"
                  role="tab"
                  aria-selected={pickerTab === 'surahs'}
                  tabIndex={pickerTab === 'surahs' ? 0 : -1}
                  onClick={() => setPickerTab('surahs')}
                  onKeyDown={(e) => {
                    if (
                      handleTabListKeyNavigation(
                        0,
                        e.key,
                        SURAH_PICKER_TABS,
                        dir === 'rtl',
                        setPickerTab,
                        surahPickerTabRefs.current
                      )
                    ) {
                      e.preventDefault();
                    }
                  }}
                  className={`min-h-[40px] py-1.5 px-3 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A] ${
                    pickerTab === 'surahs'
                      ? 'bg-[#1F3A6E] text-[#F6EFDD] border border-[#648CD4]/50 shadow'
                      : 'bg-white dark:bg-slate-900 text-[#3F3A32] dark:text-slate-300 hover:text-[#1B1A17] dark:hover:text-white border border-[#D9B45A]/25 dark:border-slate-800'
                  }`}
                >
                  <BookOpen className="w-3.5 h-3.5" />
                  <span>{t('فهرس السور (١١٤)', 'Surahs (114)')}</span>
                </button>
                <button
                  ref={(el) => { surahPickerTabRefs.current.ayahs = el; }}
                  type="button"
                  role="tab"
                  aria-selected={pickerTab === 'ayahs'}
                  tabIndex={pickerTab === 'ayahs' ? 0 : -1}
                  onClick={() => setPickerTab('ayahs')}
                  onKeyDown={(e) => {
                    if (
                      handleTabListKeyNavigation(
                        1,
                        e.key,
                        SURAH_PICKER_TABS,
                        dir === 'rtl',
                        setPickerTab,
                        surahPickerTabRefs.current
                      )
                    ) {
                      e.preventDefault();
                    }
                  }}
                  className={`min-h-[40px] py-1.5 px-3 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A] ${
                    pickerTab === 'ayahs'
                      ? 'bg-[#D9B45A] text-[#1B1A17] shadow'
                      : 'bg-white dark:bg-slate-900 text-[#3F3A32] dark:text-slate-300 hover:text-[#1B1A17] dark:hover:text-white border border-[#D9B45A]/25 dark:border-slate-800'
                  }`}
                >
                  <Search className="w-3.5 h-3.5" />
                  <span>{t('بحث في آيات القرآن', 'Search Ayahs')}</span>
                </button>
              </div>
              <button
                type="button"
                onClick={() => setIsSurahPickerOpen(false)}
                aria-label={t('إغلاق الفهرس', 'Close index')}
                className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg text-[#5C5549] dark:text-slate-400 hover:text-[#1B1A17] dark:hover:text-white hover:bg-[#EFE6D1] dark:hover:bg-slate-800 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {pickerTab === 'surahs' ? (
              <>
                <div className="p-3 border-b border-[#D9B45A]/20 dark:border-slate-800 bg-[#FBF7EE] dark:bg-[#10161f] space-y-2.5">
                  <div className="relative">
                    <Search className="absolute start-3.5 top-3 w-4 h-4 text-[#5C5549] dark:text-slate-400" />
                    <input
                      type="text"
                      value={surahSearchTerm}
                      onChange={(e) => setSurahSearchTerm(e.target.value)}
                      placeholder={t('ابحث باسم السورة، رقمها، أو الجزء...', 'Search by Surah name, number, or Juz...')}
                      aria-label={t('ابحث باسم السورة، رقمها، أو الجزء', 'Search by Surah name, number, or Juz')}
                      className="w-full min-h-[42px] ps-10 pe-11 py-2 rounded-xl bg-white dark:bg-slate-950 border border-[#D9B45A]/30 dark:border-slate-800 text-xs text-[#1B1A17] dark:text-[#F6EFDD] outline-none focus:border-[#D9B45A] focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
                    />
                    {surahSearchTerm && (
                      <button
                        type="button"
                        onClick={() => setSurahSearchTerm('')}
                        aria-label={t('مسح البحث', 'Clear search')}
                        className="absolute end-1 top-1/2 -translate-y-1/2 min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg text-[#5C5549] dark:text-slate-400 hover:text-[#1B1A17] dark:hover:text-white hover:bg-[#EFE6D1] dark:hover:bg-slate-800 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  <div
                    role="tablist"
                    aria-label={t('تصفية السور حسب النزول', 'Filter Surahs by revelation')}
                    className="flex flex-wrap items-center gap-1.5"
                  >
                    {([
                      { id: 'all', label: t(`الكل (${formatLocalizedDigits(114, lang)})`, 'All (114)') },
                      { id: 'meccan', label: t('مكية', 'Meccan') },
                      { id: 'medinan', label: t('مدنية', 'Medinan') },
                      { id: 'juz30', label: t('جزء عمّ', 'Juz 30') },
                    ] as const).map((chip, chipIdx) => {
                      const active = surahRevelationFilter === chip.id;
                      return (
                        <button
                          key={chip.id}
                          ref={(el) => { surahFilterTabRefs.current[chip.id] = el; }}
                          type="button"
                          role="tab"
                          aria-selected={active}
                          tabIndex={active ? 0 : -1}
                          onClick={() => setSurahRevelationFilter(chip.id)}
                          onKeyDown={(e) => {
                            if (
                              handleTabListKeyNavigation(
                                chipIdx,
                                e.key,
                                SURAH_REVELATION_FILTERS,
                                dir === 'rtl',
                                setSurahRevelationFilter,
                                surahFilterTabRefs.current
                              )
                            ) {
                              e.preventDefault();
                            }
                          }}
                          className={`min-h-[40px] px-3 py-1.5 rounded-xl border text-xs font-bold transition-colors whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A] ${
                            active
                              ? 'bg-[#1F3A6E] text-[#F6EFDD] border-[#648CD4]/60 shadow-xs'
                              : 'bg-white dark:bg-slate-950/70 text-[#5C5549] dark:text-slate-300 border-[#D9B45A]/25 dark:border-slate-800 hover:border-[#D9B45A]/60'
                          }`}
                        >
                          {chip.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {filteredSurahs.length === 0 ? (
                  <div className="p-10 text-center text-xs text-[#5C5549] dark:text-slate-400 space-y-2">
                    <p>
                      {t('لا توجد سورة مطابقة للبحث أو التصنيف المحدد.', 'No Surahs match this filter or search query.')}
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setSurahSearchTerm('');
                        setSurahRevelationFilter('all');
                      }}
                      className="min-h-[40px] px-3.5 py-1.5 rounded-xl bg-[#EFE6D1] dark:bg-slate-800 text-[#1B1A17] dark:text-[#F6EFDD] font-bold cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
                    >
                      {t('إظهار كل السور', 'Show all Surahs')}
                    </button>
                  </div>
                ) : (
                  <div className="p-3 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
                    {filteredSurahs.map((s) => {
                      const isSelected = s.number === currentSurahNumber;
                      return (
                        <button
                          key={s.number}
                          type="button"
                          onClick={() => {
                            setCurrentSurahNumber(s.number);
                            setIsSurahPickerOpen(false);
                            setSurahSearchTerm('');
                          }}
                          className={`min-h-[48px] p-2.5 rounded-xl border text-start transition-all flex items-center justify-between cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A] ${
                            isSelected
                              ? 'bg-[#1F3A6E] dark:bg-[#1F3A6E]/60 border-[#D9B45A] text-[#F6EFDD] font-bold'
                              : 'bg-white dark:bg-slate-950/60 border-[#D9B45A]/25 dark:border-slate-800 text-[#1B1A17] dark:text-slate-200 hover:border-[#D9B45A]/50 dark:hover:border-slate-700 hover:bg-[#EFE6D1]/70 dark:hover:bg-slate-900'
                          }`}
                        >
                          <div className="flex items-center gap-2.5">
                            <span className={`w-7 h-7 rounded-lg font-bold text-xs tabular-nums flex items-center justify-center shrink-0 ${
                              isSelected
                                ? 'bg-[#D9B45A]/20 text-[#D9B45A]'
                                : 'bg-[#EFE6D1] dark:bg-slate-800/80 text-[#8A6418] dark:text-[#D9B45A]'
                            }`}>
                              {formatLocalizedDigits(s.number, lang)}
                            </span>
                            <div>
                              <div className={`font-bold text-xs ${isSelected ? 'text-[#F6EFDD]' : 'text-[#1B1A17] dark:text-[#F6EFDD]'}`}>
                                {t(`سورة ${s.name}`, s.englishName)}
                              </div>
                              <div className={`text-[11px] tabular-nums ${isSelected ? 'text-[#E9E3D3]/80' : 'text-[#5C5549] dark:text-slate-400'}`}>
                                {getRevelationTypeLabel(s.revelationType, lang)} · {formatLocalizedDigits(s.numberOfAyahs, lang)} {t('آيات', 'Ayahs')}
                              </div>
                            </div>
                          </div>
                          <span className={`text-[11px] tabular-nums ${isSelected ? 'text-[#D9B45A]' : 'text-[#5C5549] dark:text-slate-400'}`}>
                            {t('جـ', 'Juz')} {formatLocalizedDigits(s.juzNumber, lang)}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </>
            ) : (
              <>
                <div className="p-3 border-b border-[#D9B45A]/20 dark:border-slate-800 bg-[#FBF7EE] dark:bg-[#10161f]">
                  <div className="relative">
                    <Search className="absolute start-3.5 top-3 w-4 h-4 text-[#8A6418] dark:text-[#D9B45A]" />
                    <input
                      type="text"
                      value={ayahSearchQuery}
                      onChange={(e) => setAyahSearchQuery(e.target.value)}
                      placeholder={t('اكتب كلمة أو جزءاً من آية للبحث في المصحف الشريف كله...', 'Enter an Arabic word or phrase to search across the Quran...')}
                      aria-label={t('البحث في آيات القرآن', 'Search Quran Ayahs')}
                      className="w-full min-h-[42px] ps-10 pe-11 py-2 rounded-xl bg-white dark:bg-slate-950 border border-[#D9B45A]/30 dark:border-slate-800 text-xs text-[#1B1A17] dark:text-[#F6EFDD] outline-none focus:border-[#D9B45A] focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
                    />
                    {ayahSearchQuery && (
                      <button
                        type="button"
                        onClick={() => setAyahSearchQuery('')}
                        aria-label={t('مسح البحث', 'Clear search')}
                        className="absolute end-1 top-1/2 -translate-y-1/2 min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg text-[#5C5549] dark:text-slate-400 hover:text-[#1B1A17] dark:hover:text-white hover:bg-[#EFE6D1] dark:hover:bg-slate-800 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                <div className="p-3 overflow-y-auto space-y-2 min-h-[260px]">
                  {ayahSearchQuery.trim().length < 2 ? (
                    <div className="text-center py-12 text-xs text-[#5C5549] dark:text-slate-400 space-y-1.5">
                      <p className="font-semibold text-[#1B1A17] dark:text-slate-200">
                        {t('ابحث في آيات القرآن الكريم', 'Search Holy Quran Verses')}
                      </p>
                      <p>
                        {t(
                          'أدخل حرفين على الأقل للبحث الفوري في السور المخزنة محلياً وعبر خادم المصحف المعتمد',
                          'Enter at least 2 characters to search cached and online Quran verses'
                        )}
                      </p>
                    </div>
                  ) : isSearchingAyahs ? (
                    <div className="py-12 text-center flex flex-col items-center gap-2.5 text-xs text-[#5C5549] dark:text-slate-400">
                      <div className="w-7 h-7 rounded-full border-2 border-[#D9B45A] border-t-transparent animate-spin" />
                      <span>{t('جارٍ البحث في آيات المصحف الشريف…', 'Searching Quran verses…')}</span>
                    </div>
                  ) : ayahSearchResults.length === 0 ? (
                    <div className="text-center py-12 text-xs text-[#5C5549] dark:text-slate-400">
                      {t(
                        `لم يتم العثور على آيات مطابقة لعبارة «${ayahSearchQuery}»`,
                        `No matching verses found for "${ayahSearchQuery}"`
                      )}
                    </div>
                  ) : (
                    <>
                      <div className="text-[11px] text-[#8A6418] dark:text-[#D9B45A] font-semibold px-1 tabular-nums">
                        {t(
                          `تم العثور على ${formatLocalizedDigits(ayahSearchResults.length, lang)} نتيجة`,
                          `Found ${ayahSearchResults.length} results`
                        )}
                      </div>
                      {ayahSearchResults.map((match) => {
                        const matchedMeta = SURAHS_LIST[match.surahNumber - 1];
                        const isPlayingThisMatch =
                          isPlayingAudio &&
                          currentSurahNumber === match.surahNumber &&
                          activeAyahNumber === match.ayahNumber;
                        const segments = splitArabicMatchSegments(match.text, ayahSearchQuery);
                        return (
                          <div
                            key={`${match.surahNumber}:${match.ayahNumber}`}
                            className="w-full p-3 rounded-xl bg-white dark:bg-slate-950/70 border border-[#D9B45A]/25 dark:border-slate-800 hover:border-[#D9B45A]/60 transition-all space-y-2"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                              <span className="font-bold text-[#8A6418] dark:text-[#D9B45A] tabular-nums">
                                {t(
                                  `سورة ${match.surahName} · الآية ${formatLocalizedDigits(match.ayahNumber, lang)}`,
                                  `Surah ${matchedMeta?.englishName || match.surahName} · Ayah ${match.ayahNumber}`
                                )}
                              </span>
                              <div className="flex items-center gap-1.5 shrink-0">
                                <button
                                  type="button"
                                  onClick={() => {
                                    if (isPlayingThisMatch) {
                                      setIsPlayingAudio(false);
                                    } else {
                                      handlePlayAyahAudio(match.ayahNumber, match.surahNumber);
                                    }
                                  }}
                                  className={`min-h-[40px] px-2.5 py-1 rounded-lg border text-[11px] font-bold flex items-center gap-1 cursor-pointer whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A] ${
                                    isPlayingThisMatch
                                      ? 'bg-[#D9B45A] border-[#8A6418] text-[#1B1A17]'
                                      : 'bg-[#F6EFDD] dark:bg-slate-900 border-[#D9B45A]/30 dark:border-slate-700 text-[#1B1A17] dark:text-[#F6EFDD] hover:border-[#D9B45A]'
                                  }`}
                                >
                                  {isPlayingThisMatch ? (
                                    <>
                                      <Pause className="w-3 h-3 fill-current" />
                                      <span>{t('إيقاف', 'Pause')}</span>
                                    </>
                                  ) : (
                                    <>
                                      <Volume2 className="w-3 h-3 text-[#8A6418] dark:text-[#D9B45A]" />
                                      <span>{t('استماع', 'Listen')}</span>
                                    </>
                                  )}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    handleNavigateToAyah(match.surahNumber, match.ayahNumber);
                                    setIsSurahPickerOpen(false);
                                  }}
                                  className="min-h-[40px] px-2.5 py-1 rounded-lg bg-[#1F3A6E] hover:bg-[#2E5499] text-[#F6EFDD] text-[11px] font-bold flex items-center gap-1 cursor-pointer whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
                                >
                                  <BookOpen className="w-3 h-3 text-[#D9B45A]" />
                                  <span>{t('انتقال للقراءة', 'Open')}</span>
                                </button>
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                handleNavigateToAyah(match.surahNumber, match.ayahNumber);
                                setIsSurahPickerOpen(false);
                              }}
                              className="w-full text-start cursor-pointer hover:opacity-85 transition-opacity focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A] rounded-lg"
                            >
                              <p dir="rtl" lang="ar" className="font-quran text-base sm:text-lg text-[#1B1A17] dark:text-[#F6EFDD] leading-relaxed text-right">
                                {segments.map((seg, idx) =>
                                  seg.matched ? (
                                    <mark
                                      key={idx}
                                      className="bg-[#D9B45A]/35 dark:bg-[#D9B45A]/30 text-inherit rounded px-0.5"
                                    >
                                      {seg.text}
                                    </mark>
                                  ) : (
                                    <React.Fragment key={idx}>{seg.text}</React.Fragment>
                                  )
                                )}
                              </p>
                            </button>
                          </div>
                        );
                      })}
                    </>
                  )}
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* Tadabbur & Tafsir Modal */}
      {Boolean(tadabburAyah) && (() => {
        const resolvedTadabburSurahNumber = tadabburSurahContext?.number || surahData?.meta.number || currentSurahNumber;
        const resolvedTadabburSurahName = tadabburSurahContext?.name || surahData?.meta.name || '';
        const stepList = tadabburSurahAyahs;
        const currentIdx = stepList && tadabburAyah
          ? stepList.findIndex((item) => item.numberInSurah === tadabburAyah.numberInSurah)
          : -1;
        const canStepPrev = currentIdx > 0;
        const canStepNext = Boolean(stepList && currentIdx >= 0 && currentIdx < stepList.length - 1);
        const isPlayingTadabburAyah = Boolean(
          tadabburAyah &&
          isPlayingAudio &&
          currentSurahNumber === resolvedTadabburSurahNumber &&
          activeAyahNumber === tadabburAyah.numberInSurah
        );

        return (
          <Suspense fallback={null}>
            <TadabburModal
              isOpen={Boolean(tadabburAyah)}
              onClose={() => {
                setTadabburAyah(null);
                setTadabburSurahContext(null);
              }}
              ayah={tadabburAyah}
              surahNumber={resolvedTadabburSurahNumber}
              surahName={resolvedTadabburSurahName}
              activeRiwayah={riwayah}
              onSaveJournalNote={handleSaveJournalNote}
              savedNote={journalNotes.find(n => n.ayahId === tadabburAyah?.overallNumber)?.text || ''}
              onPlayAyah={(num) => {
                handlePlayAyahAudio(num, tadabburSurahContext?.number);
              }}
              isAudioPlaying={isPlayingTadabburAyah}
              onPauseAudio={() => setIsPlayingAudio(false)}
              canStepPrev={canStepPrev}
              canStepNext={canStepNext}
              onStepAyah={(delta) => {
                if (!stepList || currentIdx < 0) return;
                const nextAyah = stepList[currentIdx + delta];
                if (!nextAyah) return;
                setTadabburAyah(nextAyah);
                if (resolvedTadabburSurahNumber === currentSurahNumber) {
                  setActiveAyahNumber(nextAyah.numberInSurah);
                }
              }}
              onOpenShareModal={(a) => {
                setTadabburAyah(null);
                setTadabburSurahContext(null);
                setShareSurahNumber(resolvedTadabburSurahNumber);
                setShareSurahName(resolvedTadabburSurahName);
                setShareAyah(a);
              }}
              onNavigateToAyah={(sNum, aNum) => {
                setTadabburAyah(null);
                setTadabburSurahContext(null);
                handleNavigateToAyah(sNum, aNum);
              }}
              onMemorizeAyah={handleLaunchMemorizationAtAyah}
            />
          </Suspense>
        );
      })()}

      {/* Social Share Card Generator Modal */}
      {Boolean(shareAyah) && (
        <Suspense fallback={null}>
          <SocialShareModal
            isOpen={Boolean(shareAyah)}
            onClose={() => {
              setShareAyah(null);
              setShareSurahName(null);
              setShareSurahNumber(null);
              setShareReflectionContext(null);
            }}
            ayah={shareAyah}
            surahName={shareSurahName || surahData?.meta.name || ''}
            surahNumber={shareSurahNumber || surahData?.meta.number || currentSurahNumber}
            selectedReciter={selectedReciter}
            mushafFont={mushafFont}
            initialReflectionText={shareReflectionContext?.text}
            initialReflectionDir={shareReflectionContext?.dir}
            initialReflectionLabel={shareReflectionContext?.label}
          />
        </Suspense>
      )}

      {/* Tajweed Legend Modal */}
      {isTajweedLegendOpen && (
        <Suspense fallback={null}>
          <TajweedLegendModal
            isOpen={isTajweedLegendOpen}
            onClose={() => setIsTajweedLegendOpen(false)}
          />
        </Suspense>
      )}

      {/* Khatma Planner Modal */}
      {isKhatmaPlannerOpen && (
        <Suspense fallback={null}>
          <KhatmaPlannerModal
            isOpen={isKhatmaPlannerOpen}
            onClose={() => setIsKhatmaPlannerOpen(false)}
            initialPlan={personalKhatmaPlan}
            onApplyPlan={(plan) => {
              const saved = savePersonalKhatmaPlan(plan);
              setPersonalKhatmaPlan(saved);
              setIsKhatmaPlannerOpen(false);
              const targetDesc =
                saved.goalMode === 'juz'
                  ? t(
                      `${formatLocalizedDigits(saved.targetJuzCount || 30, lang)} جزءاً`,
                      `${saved.targetJuzCount || 30} Juz`
                    )
                  : (saved.targetKhatmas || 1) === 1
                  ? t('ختمة واحدة', '1 Khatma')
                  : t(
                      `${formatLocalizedDigits(saved.targetKhatmas || 1, lang)} ختمات`,
                      `${saved.targetKhatmas || 1} Khatmas`
                    );
              setPlannerToast(
                t(
                  `تم اعتماد خطتك (${targetDesc}): ${formatLocalizedDigits(saved.pagesPerDay, lang)} صفحة يومياً خلال ${formatLocalizedDigits(saved.targetDays, lang)} يوماً`,
                  `Plan saved (${targetDesc}): ${saved.pagesPerDay} pages/day over ${saved.targetDays} days`
                )
              );
              setTimeout(() => setPlannerToast(null), 4000);
            }}
          />
        </Suspense>
      )}

      {/* Planner Success Toast */}
      {plannerToast && (
        <div className="fixed top-20 left-1/2 -translate-x-1/2 z-50 bg-[#FBF7EE] dark:bg-[#10161f] border border-[#D9B45A]/50 text-[#1B1A17] dark:text-[#F6EFDD] px-5 py-3 rounded-2xl shadow-2xl flex items-center gap-3 text-xs sm:text-sm tabular-nums animate-in fade-in slide-in-from-top-2">
          <Sparkles className="w-4 h-4 text-[#8A6418] dark:text-[#D9B45A] shrink-0" />
          <span>{plannerToast}</span>
        </div>
      )}

      {/* Dock Customization Modal */}
      {isDockCustomizeOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={t('تخصيص الشريط الدائري', 'Customize Circular Dock')}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm"
        >
          <div
            ref={dockCustomizeDialogRef}
            className="relative w-full max-w-lg bg-[#FBF7EE] dark:bg-slate-900 border border-[#8A6418]/30 dark:border-slate-800 rounded-3xl shadow-2xl p-5 sm:p-6 space-y-4"
          >
            <div className="flex items-center justify-between pb-3 border-b border-[#8A6418]/15 dark:border-slate-800">
              <div className="flex items-center gap-2 text-[#8A6418] dark:text-[#d9b45a] font-bold">
                <Settings className="w-5 h-5" />
                <h3 className="text-base sm:text-lg text-[#1B1A17] dark:text-white">
                  {t('تخصيص وترتيب الشريط الدائري السفلي', 'Customize & Reorder Circular Dock')}
                </h3>
              </div>
              <button
                type="button"
                aria-label={t('إغلاق', 'Close')}
                onClick={() => setIsDockCustomizeOpen(false)}
                className="min-h-[40px] min-w-[40px] p-1 text-[#5C5549] dark:text-slate-400 hover:text-[#1B1A17] dark:hover:text-white rounded-xl hover:bg-[#EFE6D1] dark:hover:bg-slate-800 flex items-center justify-center cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-[#5C5549] dark:text-slate-300 leading-relaxed">
              {t(
                'رتّب الأقسام بحسب أولوياتك. الأقسام الـ 4 الأولى تظهر مباشرة في الشريط عند فتح التطبيق دون الحاجة للسحب، ويمكنك تدوير باقي الأقسام بالسحب يميناً ويساراً.',
                'Arrange sections by your priority. The first 4 sections appear upfront when opening the app, and you can rotate the rest by swiping left and right.'
              )}
            </p>

            <div className="space-y-2 max-h-[52vh] overflow-y-auto pr-1">
              {navigationDockItems.map((item, idx) => {
                const isUpfrontSlot = idx < 4;
                return (
                  <div
                    key={item.id}
                    className={`flex items-center justify-between p-3 rounded-2xl border transition-all ${
                      isUpfrontSlot
                        ? 'bg-[#EFE6D1]/70 dark:bg-slate-900/90 border-[#8A6418]/35 dark:border-[#D9B45A]/35 shadow-xs'
                        : 'bg-white dark:bg-slate-950 border-[#8A6418]/15 dark:border-slate-800'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className={`w-7 h-7 rounded-xl font-bold text-xs flex items-center justify-center font-mono tabular-nums shrink-0 ${
                        isUpfrontSlot
                          ? 'bg-[#1F3A6E] text-white dark:bg-[#D9B45A] dark:text-[#1B1A17]'
                          : 'bg-[#1F3A6E]/10 dark:bg-[#1f3a6e]/40 text-[#1F3A6E] dark:text-[#f6efdd] border border-[#1F3A6E]/20'
                      }`}>
                        {formatLocalizedDigits(idx + 1, lang)}
                      </span>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-[#1B1A17] dark:text-slate-100 font-bold text-xs sm:text-sm truncate">
                            {item.label}
                          </span>
                          {isUpfrontSlot && (
                            <span className="text-[10px] px-2 py-0.5 rounded-full font-bold bg-[#D9B45A]/25 text-[#8A6418] dark:text-[#D9B45A] shrink-0">
                              {t('في المقدمة', 'Upfront')}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      {idx > 0 && (
                        <button
                          type="button"
                          onClick={() => {
                            const newOrder = [...navigationDockItems.map(i => i.id)];
                            const [moved] = newOrder.splice(idx, 1);
                            newOrder.unshift(moved);
                            setCustomDockOrder(newOrder);
                            safeLocalStorage.setJSON(CUSTOM_DOCK_ORDER_KEY, newOrder);
                            notifyPersonalDataChanged('prefs');
                          }}
                          aria-label={t('نقل للمقدمة الأولى', 'Move to top')}
                          title={t('نقل للمركز الأول فوراً', 'Move to first slot')}
                          className="min-h-[40px] px-2.5 rounded-xl bg-white dark:bg-slate-800 border border-[#8A6418]/20 dark:border-slate-700 text-[#1F3A6E] dark:text-[#D9B45A] hover:bg-[#EFE6D1] dark:hover:bg-slate-700 text-xs font-bold flex items-center justify-center cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
                        >
                          {t('الأول', 'Top')}
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => {
                          const newOrder = [...navigationDockItems.map(i => i.id)];
                          const temp = newOrder[idx];
                          newOrder[idx] = newOrder[idx - 1];
                          newOrder[idx - 1] = temp;
                          setCustomDockOrder(newOrder);
                          safeLocalStorage.setJSON(CUSTOM_DOCK_ORDER_KEY, newOrder);
                          notifyPersonalDataChanged('prefs');
                        }}
                        aria-label={t('تحريك لأعلى', 'Move Up')}
                        className="min-h-[40px] min-w-[40px] p-1.5 rounded-xl bg-[#EFE6D1] dark:bg-slate-800 disabled:opacity-30 text-[#1B1A17] dark:text-slate-200 hover:bg-[#E4D7BA] dark:hover:bg-slate-700 flex items-center justify-center cursor-pointer font-bold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
                      >
                        ↑
                      </button>
                      <button
                        type="button"
                        disabled={idx === navigationDockItems.length - 1}
                        onClick={() => {
                          const newOrder = [...navigationDockItems.map(i => i.id)];
                          const temp = newOrder[idx];
                          newOrder[idx] = newOrder[idx + 1];
                          newOrder[idx + 1] = temp;
                          setCustomDockOrder(newOrder);
                          safeLocalStorage.setJSON(CUSTOM_DOCK_ORDER_KEY, newOrder);
                          notifyPersonalDataChanged('prefs');
                        }}
                        aria-label={t('تحريك لأسفل', 'Move Down')}
                        className="min-h-[40px] min-w-[40px] p-1.5 rounded-xl bg-[#EFE6D1] dark:bg-slate-800 disabled:opacity-30 text-[#1B1A17] dark:text-slate-200 hover:bg-[#E4D7BA] dark:hover:bg-slate-700 flex items-center justify-center cursor-pointer font-bold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
                      >
                        ↓
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="pt-2 border-t border-[#8A6418]/15 dark:border-slate-800 flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => {
                  const defaultOrder = [...DEFAULT_CUSTOM_DOCK_ORDER];
                  setCustomDockOrder(defaultOrder);
                  safeLocalStorage.setJSON(CUSTOM_DOCK_ORDER_KEY, defaultOrder);
                  notifyPersonalDataChanged('prefs');
                }}
                className="min-h-[40px] py-2 px-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-200 font-semibold text-xs border border-amber-400/40 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
              >
                {t('إعادة ضبط الافتراضي', 'Reset Default')}
              </button>
              <button
                type="button"
                onClick={() => setIsDockCustomizeOpen(false)}
                className="min-h-[40px] py-2 px-5 rounded-xl bg-[#1f3a6e] hover:bg-[#274888] text-white font-semibold text-xs cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
              >
                {t('تم', 'Done')}
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}

export default function App() {
  return (
    <LanguageProvider>
      <AppContent />
    </LanguageProvider>
  );
}
