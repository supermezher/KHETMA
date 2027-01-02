import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Award,
  Bell,
  BookOpen,
  Calendar,
  Compass,
  Flame,
  Globe,
  Heart,
  Pause,
  PenLine,
  Play,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Sprout,
  Volume2,
  X,
} from 'lucide-react';
import { AudioPlayerBar } from './components/AudioPlayerBar';
import {
  CircularDockItem,
  CircularGlassDock,
  resolveCircularDockMode,
} from './components/CircularGlassDock';
import type { MemorizationRepeatTarget } from './components/MemorizationMode';
import { OfflineIndicator } from './components/PWAInstallButton';
import type { JournalNote } from './components/QuranJournal';
import { QuranReader } from './components/QuranReader';
import type { JournalNotePayload } from './components/TadabburModal';
import { AppHeader } from './components/app/AppHeader';
import { TodayPathCard } from './components/TodayPathCard';
import {
  LazySectionBoundary,
  SectionLoadingFallback,
} from './components/app/LazySectionShell';
import { MobileMoreDrawer } from './components/app/MobileMoreDrawer';
import { ActiveView, VALID_ACTIVE_VIEWS } from './components/app/navigationTypes';
import { SurahPickerModal } from './components/app/SurahPickerModal';
import {
  MushafFontId,
  RiwayahId,
  applyMushafFontCss,
  isValidMushafFontId,
  isValidRiwayahId,
  loadSavedMushafFont,
  loadSavedRiwayah,
} from './data/quranEditions';
import { SURAHS_LIST } from './data/quranMetadata';
import { cleanupLegacySurahLocalStorage } from './data/quranService';
import { RECITERS_LIST, Reciter, getDefaultReciterForRiwayah } from './data/reciters';
import { useAutoCloudBackup } from './hooks/useAutoCloudBackup';
import {
  markOnboardingCompleted,
  shouldShowFirstRunOnboarding,
} from './utils/onboarding';
import { useSurahReaderState } from './hooks/useSurahReaderState';
import {
  APP_THEME_EVENT,
  AppTheme,
  applyAppTheme,
  loadAppTheme,
  saveAppTheme,
} from './utils/appTheme';
import { LanguageProvider, formatLocalizedDigits, useLanguage } from './utils/i18n';
import { setPendingMushafPageTarget } from './utils/memorizationHelpers';
import { setPendingMemorizationTab } from './utils/spacedRepetition';
import {
  KhatmaPlan,
  PERSONAL_KHATMA_EVENT,
  loadPersonalKhatmaPlan,
  recordMushafPageReadInWird,
  savePersonalKhatmaPlan,
} from './utils/personalKhatma';
import { formatActiveViewAnnouncement } from './utils/phase12Helpers';
import { idbGet, idbSet } from './utils/quranIndexedDb';
import { safeLocalStorage } from './utils/safeStorage';
import { syncDocumentSeoMetadata } from './utils/seoMetadata';
import {
  BayanUserBackup,
  CUSTOM_DOCK_ORDER_KEY,
  DEFAULT_CUSTOM_DOCK_ORDER,
  READER_PREFS_KEY,
  sanitizeCustomDockOrder,
  sanitizeJournalNotesList,
} from './utils/userBackup';
import { notifyPersonalDataChanged } from './utils/wirdReminders';

const TadabburModal = lazy(() =>
  import('./components/TadabburModal').then((m) => ({ default: m.TadabburModal }))
);
const SocialShareModal = lazy(() =>
  import('./components/SocialShareModal').then((m) => ({ default: m.SocialShareModal }))
);
const TajweedLegendModal = lazy(() =>
  import('./components/TajweedLegendModal').then((m) => ({ default: m.TajweedLegendModal }))
);
const KhatmaPlannerModal = lazy(() =>
  import('./components/KhatmaPlannerModal').then((m) => ({ default: m.KhatmaPlannerModal }))
);
const PrivacyCenterModal = lazy(() =>
  import('./components/PrivacyCenterModal').then((m) => ({ default: m.PrivacyCenterModal }))
);
const DockCustomizeModal = lazy(() =>
  import('./components/app/DockCustomizeModal').then((m) => ({ default: m.DockCustomizeModal }))
);
const FirstRunOnboardingModal = lazy(() =>
  import('./components/FirstRunOnboardingModal').then((m) => ({ default: m.FirstRunOnboardingModal }))
);

const MemorizationMode = lazy(() =>
  import('./components/MemorizationMode').then((m) => ({ default: m.MemorizationMode }))
);
const FaithAnalytics = lazy(() =>
  import('./components/FaithAnalytics').then((m) => ({ default: m.FaithAnalytics }))
);
const CollectiveKhatma = lazy(() =>
  import('./components/CollectiveKhatma').then((m) => ({ default: m.CollectiveKhatma }))
);
const TajweedEncyclopedia = lazy(() =>
  import('./components/TajweedEncyclopedia').then((m) => ({ default: m.TajweedEncyclopedia }))
);
const MoodVersesExplorer = lazy(() =>
  import('./components/MoodVersesExplorer').then((m) => ({ default: m.MoodVersesExplorer }))
);
const QuranJournal = lazy(() =>
  import('./components/QuranJournal').then((m) => ({ default: m.QuranJournal }))
);
const RuqyahSection = lazy(() =>
  import('./components/RuqyahSection').then((m) => ({ default: m.RuqyahSection }))
);
const KidsHifzSection = lazy(() =>
  import('./components/KidsHifzSection').then((m) => ({ default: m.KidsHifzSection }))
);
const TranslationsSection = lazy(() =>
  import('./components/TranslationsSection').then((m) => ({ default: m.TranslationsSection }))
);

function AppContent() {
  const { lang, dir, t } = useLanguage();
  const [activeView, setActiveView] = useState<ActiveView>(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const tab = params.get('tab') as ActiveView;
      if (tab && VALID_ACTIVE_VIEWS.has(tab)) {
        return tab;
      }
      const circleDigits = params.get('circle')?.replace(/[^0-9]/g, '') || '';
      if (circleDigits.length === 6) {
        return 'kids';
      }
    }
    return 'mushaf';
  });

  // Audio, Riwayah & Reader Preferences
  const [selectedReciter, setSelectedReciter] = useState<Reciter>(() => {
    const prefs = safeLocalStorage.getJSON<{ selectedReciterId?: string }>(READER_PREFS_KEY, {});
    return RECITERS_LIST.find((r) => r.id === prefs?.selectedReciterId) || RECITERS_LIST[0];
  });
  const [isTajweedActive, setIsTajweedActive] = useState<boolean>(() => {
    const prefs = safeLocalStorage.getJSON<{ isTajweedActive?: boolean }>(READER_PREFS_KEY, {});
    return typeof prefs?.isTajweedActive === 'boolean' ? prefs.isTajweedActive : true;
  });
  const [riwayah, setRiwayah] = useState<RiwayahId>(() => loadSavedRiwayah());
  const [mushafFont, setMushafFont] = useState<MushafFontId>(() => loadSavedMushafFont());
  const [prefsReloadNonce, setPrefsReloadNonce] = useState<number>(0);

  const [appTheme, setAppTheme] = useState<AppTheme>(() => loadAppTheme());
  const [customDockOrder, setCustomDockOrder] = useState<string[]>(() => {
    const saved = safeLocalStorage.getJSON<unknown>(CUSTOM_DOCK_ORDER_KEY, null);
    return sanitizeCustomDockOrder(saved) ?? [...DEFAULT_CUSTOM_DOCK_ORDER];
  });

  // UI Shell Modals & Drawers
  const [isMobileMoreOpen, setIsMobileMoreOpen] = useState<boolean>(false);
  const [isDockCustomizeOpen, setIsDockCustomizeOpen] = useState<boolean>(false);
  const [isPrivacyCenterOpen, setIsPrivacyCenterOpen] = useState<boolean>(false);
  const [isOnboardingOpen, setIsOnboardingOpen] = useState<boolean>(() =>
    shouldShowFirstRunOnboarding()
  );
  const [isTajweedLegendOpen, setIsTajweedLegendOpen] = useState<boolean>(false);
  const [isKhatmaPlannerOpen, setIsKhatmaPlannerOpen] = useState<boolean>(false);
  const [isSurahPickerOpen, setIsSurahPickerOpen] = useState<boolean>(false);
  const [pickerTab, setPickerTab] = useState<'surahs' | 'ayahs'>('surahs');
  const [personalKhatmaPlan, setPersonalKhatmaPlan] = useState<KhatmaPlan | null>(() =>
    loadPersonalKhatmaPlan()
  );
  const [plannerToast, setPlannerToast] = useState<string | null>(null);
  const [storageWarning, setStorageWarning] = useState<string | null>(null);

  const [journalNotes, setJournalNotes] = useState<JournalNote[]>(() =>
    sanitizeJournalNotesList(safeLocalStorage.getJSON<unknown[]>('bayan_journal_notes', []))
  );

  const hasMountedPrefsRef = useRef<boolean>(false);

  const reader = useSurahReaderState({
    riwayah,
    activeView,
    setActiveView,
  });

  const { reminderEval, dismissTodayReminder } = useAutoCloudBackup(personalKhatmaPlan);

  // Sync theme, IndexedDB journal hydration, khatma plan, and storage events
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

  // Apply selected Mus'haf calligraphic font CSS variable globally + lazy-load optional font sheet
  useEffect(() => {
    applyMushafFontCss(mushafFont);
  }, [mushafFont]);

  // Synchronize document title, OpenGraph tags, and canonical URL dynamically
  useEffect(() => {
    const surahMeta = SURAHS_LIST[reader.currentSurahNumber - 1];
    syncDocumentSeoMetadata({
      activeView,
      lang,
      surahName: surahMeta?.name,
      surahEnglishName: surahMeta?.englishName,
    });
  }, [activeView, lang, reader.currentSurahNumber]);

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

  useEffect(() => {
    setIsMobileMoreOpen(false);
  }, [activeView]);

  const handleSaveJournalNote = (payload: JournalNotePayload) => {
    const updated: JournalNote[] = [
      {
        ayahId: payload.ayahId,
        surahNumber: payload.surahNumber,
        surahName: payload.surahName,
        ayahNumber: payload.ayahNumber,
        text: payload.note,
        date: payload.date,
      },
      ...journalNotes.filter((n) => n.ayahId !== payload.ayahId),
    ];
    setJournalNotes(updated);
    safeLocalStorage.setJSON('bayan_journal_notes', updated);
    idbSet('user_data', 'bayan_journal_notes', updated).catch(() => {});
    notifyPersonalDataChanged('journal');
  };

  const handleDeleteJournalNote = (ayahId: number) => {
    const updated = journalNotes.filter((n) => n.ayahId !== ayahId);
    setJournalNotes(updated);
    safeLocalStorage.setJSON('bayan_journal_notes', updated);
    idbSet('user_data', 'bayan_journal_notes', updated).catch(() => {});
    notifyPersonalDataChanged('journal');
  };

  const handleUpdateJournalNote = (ayahId: number, newText: string) => {
    const updated = journalNotes.map((n) =>
      n.ayahId === ayahId
        ? {
            ...n,
            text: newText,
            date: new Date().toLocaleDateString(lang === 'en' ? 'en-US' : 'ar-SA'),
          }
        : n
    );
    setJournalNotes(updated);
    safeLocalStorage.setJSON('bayan_journal_notes', updated);
    idbSet('user_data', 'bayan_journal_notes', updated).catch(() => {});
    notifyPersonalDataChanged('journal');
  };

  const handleChangeRiwayah = (nextRiwayah: RiwayahId) => {
    if (nextRiwayah === riwayah) return;
    reader.setIsPlayingAudio(false);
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

  const handleToggleAppTheme = () => {
    const next: AppTheme = appTheme === 'dark' ? 'light' : 'dark';
    setAppTheme(next);
    saveAppTheme(next);
  };

  const handleUpdateDockOrder = (nextOrder: string[]) => {
    setCustomDockOrder(nextOrder);
    safeLocalStorage.setJSON(CUSTOM_DOCK_ORDER_KEY, nextOrder);
    notifyPersonalDataChanged('prefs');
  };

  const dockMode = resolveCircularDockMode({
    activeView,
    isFullScreenReading: reader.isFullScreenReading,
  });
  const navAudioProgressPercent =
    reader.audioDuration > 0
      ? Math.min(100, Math.max(0, (reader.audioCurrentTime / reader.audioDuration) * 100))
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
          reader.setIsMushafAudioSheetOpen(false);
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
        isActive: reader.isMushafAudioSheetOpen,
        icon: <Volume2 className="w-4 h-4" />,
        onClick: () => reader.setIsMushafAudioSheetOpen((prev) => !prev),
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
          reader.setIsMushafAudioSheetOpen(false);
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
          reader.setIsMushafAudioSheetOpen(false);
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
          reader.setIsMushafAudioSheetOpen(false);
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
          reader.setIsMushafAudioSheetOpen(false);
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
          reader.setIsMushafAudioSheetOpen(false);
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
          reader.setIsMushafAudioSheetOpen(false);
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
          reader.setIsMushafAudioSheetOpen(false);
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
          reader.setIsMushafAudioSheetOpen(false);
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
          reader.setIsMushafAudioSheetOpen(false);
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
          reader.setIsMushafAudioSheetOpen(false);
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
    reader.isMushafAudioSheetOpen,
    isKhatmaPlannerOpen,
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

      {/* Visible Storage / Quota Failure Warning Banner */}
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
      {reminderEval.shouldShowBanner && !reader.isFullScreenReading && (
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
                onClick={dismissTodayReminder}
                aria-label={t('إخفاء التذكير لليوم', 'Dismiss reminder for today')}
                className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg text-[#5C5549] dark:text-slate-300 hover:bg-[#E4D7BA] dark:hover:bg-slate-800 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Top Main Navigation Bar */}
      {!reader.isFullScreenReading && (
        <AppHeader
          activeView={activeView}
          appTheme={appTheme}
          personalKhatmaPlan={personalKhatmaPlan}
          onSelectView={setActiveView}
          onToggleTheme={handleToggleAppTheme}
          onOpenKhatmaPlanner={() => {
            setPersonalKhatmaPlan(loadPersonalKhatmaPlan());
            setIsKhatmaPlannerOpen(true);
          }}
          onOpenDockCustomize={() => setIsDockCustomizeOpen(true)}
          onOpenPrivacyCenter={() => setIsPrivacyCenterOpen(true)}
          onOpenOnboarding={() => setIsOnboardingOpen(true)}
        />
      )}

      {/* Unified Today's Path Summary Card (non-sticky, collapsible, hidden in fullscreen) */}
      {activeView === 'mushaf' && !reader.isFullScreenReading && (
        <TodayPathCard
          currentSurahNumber={reader.currentSurahNumber}
          activeAyahNumber={reader.activeAyahNumber}
          activePageNumber={
            reader.surahData?.ayahs.find((a) => a.numberInSurah === reader.activeAyahNumber)?.page
          }
          savedResumePos={reader.savedResumePos}
          personalKhatmaPlan={personalKhatmaPlan}
          onContinueReading={(surahNum, ayahNum) => {
            reader.handleNavigateToAyah(surahNum, ayahNum);
          }}
          onOpenKhatmaPlanner={() => {
            setPersonalKhatmaPlan(loadPersonalKhatmaPlan());
            setIsKhatmaPlannerOpen(true);
          }}
          onOpenReviewSchedule={(surahNum) => {
            setPendingMemorizationTab('review-schedule');
            if (surahNum && surahNum !== reader.currentSurahNumber) {
              reader.setCurrentSurahNumber(surahNum);
            }
            reader.setIsMushafAudioSheetOpen(false);
            setActiveView('memorization');
          }}
          onReopenOnboarding={() => setIsOnboardingOpen(true)}
        />
      )}

      {/* Main Viewport Content */}
      <main
        id="main-content"
        tabIndex={-1}
        className={`flex-1 w-full mx-auto transition-all focus:outline-none ${
          reader.isFullScreenReading
            ? 'p-0 max-w-full m-0'
            : activeView === 'mushaf'
            ? 'p-0 lg:max-w-7xl lg:px-5 lg:py-4 lg:pb-32'
            : dockMode === 'navigation'
            ? 'max-w-7xl p-3 sm:p-5 main-above-dock'
            : reader.isAudioBarVisible
            ? 'max-w-7xl p-3 sm:p-5 main-above-audio-nav'
            : 'max-w-7xl p-3 sm:p-5 pb-24 lg:pb-12'
        }`}
      >
        {activeView === 'mushaf' && (
          <div className="relative">
            {reader.isLoadingSurah && reader.surahData && (
              <div className="mb-2 flex items-center justify-center gap-2 py-1 px-3 rounded-xl bg-[#FBF7EE] dark:bg-[#142038] border border-[#D9B45A]/30 text-xs text-[#8A6418] dark:text-[#D9B45A] max-w-fit mx-auto">
                <div className="w-3 h-3 rounded-full border-2 border-[#D9B45A] border-t-transparent animate-spin" />
                <span>{t('جارٍ تحميل السورة الكريمة…', 'Loading Surah…')}</span>
              </div>
            )}

            {reader.isLoadingSurah && !reader.surahData ? (
              <div className="p-16 text-center rounded-2xl bg-[#FBF7EE] dark:bg-[#10161f]/60 border border-[#D9B45A]/25 dark:border-slate-800 flex flex-col items-center justify-center space-y-3">
                <div className="w-10 h-10 rounded-full border-2 border-[#D9B45A] border-t-transparent animate-spin" />
                <p className="text-xs text-[#5C5549] dark:text-slate-300 font-medium">
                  {t(
                    'جارٍ تحميل السورة بالرسم العثماني المعتمد…',
                    'Loading authenticated Uthmani script…'
                  )}
                </p>
              </div>
            ) : reader.surahError && !reader.surahData ? (
              <div className="p-10 text-center rounded-2xl bg-rose-50 dark:bg-rose-950/20 border border-rose-500/30 flex flex-col items-center justify-center space-y-4 max-w-lg mx-auto my-12 shadow-2xl">
                <div className="w-12 h-12 rounded-2xl bg-rose-500/15 dark:bg-rose-500/20 text-rose-600 dark:text-rose-400 flex items-center justify-center">
                  <AlertCircle className="w-6 h-6" />
                </div>
                <div className="space-y-1">
                  <h3 className="text-base font-bold text-[#1B1A17] dark:text-[#F6EFDD]">
                    {t('تعذر تحميل السورة الكريمة', 'Could not load Surah')}
                  </h3>
                  <p className="text-xs text-[#5C5549] dark:text-slate-300 leading-relaxed">
                    {reader.surahError}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={reader.retryLoadSurah}
                  className="min-h-[42px] py-2.5 px-6 rounded-xl bg-[#1F3A6E] hover:bg-[#2E5499] border border-[#648CD4]/45 text-[#F6EFDD] font-bold text-xs flex items-center gap-2 shadow-lg transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
                >
                  <RefreshCw className="w-4 h-4" />
                  <span>{t('إعادة المحاولة الآن', 'Retry Now')}</span>
                </button>
              </div>
            ) : reader.surahData ? (
              <QuranReader
                surahData={reader.surahData}
                activeAyahNumber={reader.activeAyahNumber}
                onSelectAyah={(a, overrideSurahNumber) => {
                  if (
                    !overrideSurahNumber ||
                    overrideSurahNumber === reader.surahData?.meta.number
                  ) {
                    reader.setActiveAyahNumber(a.numberInSurah);
                  }
                  reader.trackAyahInteraction(a.overallNumber);
                }}
                onAyahAudioSelect={reader.handlePlayAyahAudio}
                onOpenShareModal={(a, overrideSurahNumber, overrideSurahName) => {
                  reader.setShareSurahNumber(
                    overrideSurahNumber || reader.surahData?.meta.number || 1
                  );
                  reader.setShareSurahName(
                    overrideSurahName || reader.surahData?.meta.name || ''
                  );
                  reader.setShareAyah(a);
                }}
                onOpenTadabburModal={(a, overrideSurahNumber, overrideSurahName) => {
                  reader.setTadabburSurahContext(
                    overrideSurahNumber && overrideSurahName
                      ? { number: overrideSurahNumber, name: overrideSurahName }
                      : {
                          number: reader.surahData?.meta.number || 1,
                          name: reader.surahData?.meta.name || '',
                        }
                  );
                  reader.setTadabburAyah(a);
                }}
                isTajweedActive={isTajweedActive}
                onToggleTajweed={() => setIsTajweedActive(!isTajweedActive)}
                isSmartScrollActive={reader.isSmartScrollActive}
                onToggleSmartScroll={() =>
                  reader.setIsSmartScrollActive(!reader.isSmartScrollActive)
                }
                onOpenTajweedLegend={() => setIsTajweedLegendOpen(true)}
                isPlayingAudio={reader.isPlayingAudio}
                playTriggerNonce={reader.playTriggerNonce}
                currentTime={reader.audioCurrentTime}
                duration={reader.audioDuration}
                playbackRate={reader.audioPlaybackSpeed}
                isFullScreen={reader.isFullScreenReading}
                onToggleFullScreen={reader.handleToggleFullScreen}
                isAudioBarVisible={reader.isAudioBarVisible}
                onToggleAudioBar={() => reader.setIsAudioBarVisible((prev) => !prev)}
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
                  const next = !reader.isPlayingAudio;
                  reader.setIsPlayingAudio(next);
                  if (next) reader.setIsAudioBarVisible(true);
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
                  if (ctx.surahNumber !== reader.currentSurahNumber) {
                    reader.pendingTargetAyahRef.current = ctx.ayahNumber;
                    reader.setCurrentSurahNumber(ctx.surahNumber);
                  } else {
                    reader.setActiveAyahNumber(ctx.ayahNumber);
                  }
                  reader.setIsFullScreenReading(false);
                  reader.setIsMushafAudioSheetOpen(false);
                  setActiveView('memorization');
                }}
                onNavigateView={(view) => {
                  reader.setIsFullScreenReading(false);
                  reader.setIsMushafAudioSheetOpen(false);
                  setActiveView(view);
                }}
                onNavigateToAyah={reader.handleNavigateToAyah}
                onNavigateToJuz={reader.handleNavigateToJuz}
                onOpenAudioSheet={() => reader.setIsMushafAudioSheetOpen((prev) => !prev)}
                isAudioSheetOpen={reader.isMushafAudioSheetOpen}
                savedResumePos={reader.savedResumePos}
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
              {activeView === 'memorization' &&
                (reader.surahData &&
                reader.surahData.meta.number === reader.currentSurahNumber ? (
                  <MemorizationMode
                    ayahs={reader.surahData.ayahs}
                    surahNumber={reader.surahData.meta.number}
                    surahName={reader.surahData.meta.name}
                    onClose={() => {
                      reader.setIsPlayingAudio(false);
                      setActiveView('mushaf');
                    }}
                    onPlayAyah={(ayahNum) => reader.handlePlayAyahAudio(ayahNum)}
                    onPauseAudio={() => reader.setIsPlayingAudio(false)}
                    onFocusAyah={(ayahNum) => reader.setActiveAyahNumber(ayahNum)}
                    onChangeSurah={(surahNum) => {
                      if (surahNum !== reader.currentSurahNumber) {
                        reader.setIsPlayingAudio(false);
                        reader.pendingTargetAyahRef.current = 1;
                        reader.setCurrentSurahNumber(surahNum);
                      }
                    }}
                    activeAudioAyahNumber={reader.activeAyahNumber}
                    isPlayingAudio={reader.isPlayingAudio}
                    repeatTarget={reader.memorizationRepeatTarget}
                    onChangeRepeatTarget={(target: MemorizationRepeatTarget) => {
                      reader.setMemorizationRepeatTarget(target);
                    }}
                    currentRepeat={reader.memorizationCurrentRepeat}
                    playbackCycleEvent={reader.memorizationPlaybackCycle}
                    reciterName={selectedReciter.name}
                    reciterServerKey={selectedReciter.serverKey}
                  />
                ) : (
                  <div className="p-16 text-center rounded-2xl bg-[#FBF7EE] dark:bg-[#10161f]/60 border border-[#D9B45A]/25 dark:border-slate-800 flex flex-col items-center justify-center space-y-3">
                    <div className="w-10 h-10 rounded-full border-2 border-[#D9B45A] border-t-transparent animate-spin" />
                    <p className="text-xs text-[#5C5549] dark:text-slate-300 font-medium">
                      {t(
                        'جارٍ تجهيز آيات السورة لحلقة الحفظ…',
                        'Preparing Surah verses for Hifz Circle…'
                      )}
                    </p>
                  </div>
                ))}

              {activeView === 'kids' && <KidsHifzSection />}

              {activeView === 'translations' && (
                <TranslationsSection
                  initialSurahNumber={reader.currentSurahNumber}
                  activeAudioSurahNumber={reader.currentSurahNumber}
                  activeAudioAyahNumber={reader.activeAyahNumber}
                  isPlayingAudio={reader.isPlayingAudio}
                  onPlayAyah={(surahNum, ayahNum) =>
                    reader.handlePlayAyahAudio(ayahNum, surahNum)
                  }
                  onPauseAudio={() => reader.setIsPlayingAudio(false)}
                  onNavigateToAyah={reader.handleNavigateToAyah}
                  onShareVerse={({ surahNumber, surahName, verse, edition }) => {
                    reader.setShareSurahNumber(surahNumber);
                    reader.setShareSurahName(surahName);
                    reader.setShareReflectionContext({
                      text: verse.translationText,
                      dir: edition.dir,
                      label: t(
                        `ترجمة المعاني (${edition.nativeTitle})`,
                        `Translation (${edition.nativeTitle})`
                      ),
                    });
                    reader.setShareAyah({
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
                  onNavigateToAyah={reader.handleNavigateToAyah}
                  onPlayAyahAudio={reader.handlePlayAyahAudio}
                />
              )}

              {activeView === 'mood' && (
                <MoodVersesExplorer
                  onNavigateToAyah={reader.handleNavigateToAyah}
                  onPlayAyahAudio={(surahNum, ayahNum) =>
                    reader.handlePlayAyahAudio(ayahNum, surahNum)
                  }
                  onPauseAudio={() => reader.setIsPlayingAudio(false)}
                  activeAudioSurahNumber={reader.currentSurahNumber}
                  activeAudioAyahNumber={reader.activeAyahNumber}
                  isPlayingAudio={reader.isPlayingAudio}
                  onOpenTadabbur={(verse) =>
                    reader.handleOpenTadabburForRef({
                      surahNumber: verse.surahNumber,
                      surahName: verse.surahName,
                      ayahNumber: verse.ayahNumber,
                      arabicText: verse.arabicText,
                      tafsirHint:
                        lang === 'en' ? verse.tafsirHintEn || verse.tafsirHint : verse.tafsirHint,
                      reflectionText:
                        lang === 'en' ? verse.reflectionEn || verse.reflection : verse.reflection,
                    })
                  }
                  onMemorizeAyah={reader.handleLaunchMemorizationAtAyah}
                  onShareVerse={({
                    surahNumber,
                    surahName,
                    arabicText,
                    ayahNumber,
                    reflectionText,
                  }) => {
                    reader.handleShareContextualVerse({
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
                  onNavigateToAyah={reader.handleNavigateToAyah}
                  onStartHifzReview={reader.handleLaunchMemorizationAtAyah}
                  onOpenKhatmaPlanner={() => {
                    setPersonalKhatmaPlan(loadPersonalKhatmaPlan());
                    setIsKhatmaPlannerOpen(true);
                  }}
                />
              )}

              {activeView === 'khatma' && (
                <CollectiveKhatma
                  onNavigateToJuz={reader.handleNavigateToJuz}
                  onNavigateToAyah={reader.handleNavigateToAyah}
                  onOpenPersonalPlanner={() => {
                    setPersonalKhatmaPlan(loadPersonalKhatmaPlan());
                    setIsKhatmaPlannerOpen(true);
                  }}
                />
              )}

              {activeView === 'tajweed' && (
                <TajweedEncyclopedia
                  selectedReciter={selectedReciter}
                  onNavigateToAyah={reader.handleNavigateToAyah}
                  onPauseAudio={() => reader.setIsPlayingAudio(false)}
                />
              )}

              {activeView === 'journal' && (
                <QuranJournal
                  notes={journalNotes}
                  onDeleteNote={handleDeleteJournalNote}
                  onUpdateNote={handleUpdateJournalNote}
                  onNavigateToAyah={reader.handleNavigateToAyah}
                  onPlayAyahAudio={(surahNum, ayahNum) =>
                    reader.handlePlayAyahAudio(ayahNum, surahNum)
                  }
                  onPauseAudio={() => reader.setIsPlayingAudio(false)}
                  activeAudioSurahNumber={reader.currentSurahNumber}
                  activeAudioAyahNumber={reader.activeAyahNumber}
                  isPlayingAudio={reader.isPlayingAudio}
                  onOpenMushaf={() => setActiveView('mushaf')}
                  onShareVerse={({
                    surahNumber,
                    surahName,
                    ayahNumber,
                    arabicText,
                    reflectionText,
                  }) => {
                    reader.handleShareContextualVerse({
                      surahNumber,
                      surahName,
                      arabicText,
                      ayahNumber,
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

        {!reader.isFullScreenReading && (
          <footer
            aria-label={t('معلومات التطبيق والمطور', 'App and developer information')}
            className={`mt-6 px-4 pt-4 border-t border-[#D9B45A]/20 dark:border-slate-800/80 text-center text-[11px] sm:text-xs text-[#5C5549] dark:text-slate-400 flex flex-wrap items-center justify-center gap-x-2 gap-y-1 ${
              activeView === 'mushaf' ? 'pb-24 lg:pb-2' : 'pb-2'
            }`}
          >
            <span>{t('بيان — وقف خيري لوجه الله تعالى', 'Bayan — Charitable Waqf Project')}</span>
            <span aria-hidden="true" className="text-[#D9B45A]/70">·</span>
            <span className="font-semibold text-[#1B1A17] dark:text-[#E9E3D3]">
              {t('تطوير: محمد مزهر', 'Developed by Mohammed Mezher')}
            </span>
          </footer>
        )}
      </main>

      {/* Persistent Floating Audio Player Bar */}
      {reader.surahData && activeView !== 'kids' && (
        <AudioPlayerBar
          surahNumber={reader.surahData.meta.number}
          surahName={reader.surahData.meta.name}
          totalAyahs={reader.surahData.meta.numberOfAyahs}
          currentAyahNumber={reader.activeAyahNumber}
          onAyahChange={(num) => {
            reader.setActiveAyahNumber(num);
            reader.setAudioCurrentTime(0);
          }}
          isPlaying={reader.isPlayingAudio}
          onPlayPauseToggle={(playing) => {
            if (!playing) {
              reader.pendingAutoPlayRef.current = null;
            }
            reader.setIsPlayingAudio(playing);
          }}
          isSmartScrollEnabled={reader.isSmartScrollActive}
          onToggleSmartScroll={() =>
            reader.setIsSmartScrollActive(!reader.isSmartScrollActive)
          }
          onPlaybackProgress={(cur, dur, rate) => {
            reader.setAudioCurrentTime(cur);
            reader.setAudioDuration(dur);
            if (typeof rate === 'number' && Number.isFinite(rate) && rate > 0) {
              reader.setAudioPlaybackSpeed((prev) => (prev === rate ? prev : rate));
            }
          }}
          onAyahComplete={(ayahNum, durationSec) => {
            const completedAyah = reader.surahData?.ayahs.find(
              (a) => a.numberInSurah === ayahNum
            );
            if (completedAyah) {
              reader.trackAyahInteraction(completedAyah.overallNumber, durationSec);
              if (completedAyah.page) {
                recordMushafPageReadInWird(completedAyah.page);
              }
            }
          }}
          isFullScreen={reader.isFullScreenReading}
          isVisible={reader.isAudioBarVisible}
          onHideBar={() => reader.setIsAudioBarVisible(false)}
          selectedReciter={selectedReciter}
          onSelectReciter={(r) => setSelectedReciter(r)}
          activeRiwayah={riwayah}
          playTriggerNonce={reader.playTriggerNonce}
          stopAfterAyahMode={activeView === 'memorization'}
          memorizationRepeatTarget={reader.memorizationRepeatTarget}
          onMemorizationRepeatChange={reader.setMemorizationCurrentRepeat}
          onPlaybackCycleComplete={(ayahNum) => {
            if (activeView === 'memorization') {
              reader.setMemorizationPlaybackCycle((prev) => ({
                ayahNumber: ayahNum,
                nonce: (prev?.nonce ?? 0) + 1,
              }));
            }
          }}
          onAdvanceNextSurah={
            activeView === 'mushaf'
              ? (nextSurahNumber) => reader.handlePlayAyahAudio(1, nextSurahNumber)
              : undefined
          }
          mushafSheetMode={dockMode !== 'hidden'}
          isMushafSheetOpen={reader.isMushafAudioSheetOpen}
          onCloseMushafSheet={() => reader.setIsMushafAudioSheetOpen(false)}
          isChromeHidden={reader.isFullScreenReading}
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
          showAudioProgress={reader.isPlayingAudio}
          audioProgressPercent={navAudioProgressPercent}
          primaryCta={{
            label: t('تلاوة', 'Recite'),
            title: t(
              'تشغيل أو إيقاف التلاوة الصوتية (زر يمين لخيارات القارئ)',
              'Play or pause audio recitation (right-click for reciter sheet)'
            ),
            isActive: reader.isPlayingAudio || reader.isMushafAudioSheetOpen,
            icon: reader.isPlayingAudio ? (
              <Pause className="w-4 h-4 fill-current" />
            ) : (
              <Play className="w-4 h-4 text-[#D9B45A] fill-[#D9B45A]/20" />
            ),
            onClick: () => {
              const next = !reader.isPlayingAudio;
              reader.setIsPlayingAudio(next);
              if (next) reader.setIsAudioBarVisible(true);
            },
            onContextMenu: (e) => {
              e.preventDefault();
              reader.setIsMushafAudioSheetOpen((prev) => !prev);
            },
          }}
          onCustomize={() => setIsDockCustomizeOpen(true)}
        />
      )}

      <MobileMoreDrawer
        activeView={activeView}
        isFullScreenReading={reader.isFullScreenReading}
        dockMode={dockMode}
        isMobileMoreOpen={isMobileMoreOpen}
        appTheme={appTheme}
        onSetMobileMoreOpen={setIsMobileMoreOpen}
        onSelectView={setActiveView}
        onToggleTheme={handleToggleAppTheme}
        onEnterFullScreen={() => {
          if (!reader.isFullScreenReading) reader.handleToggleFullScreen();
        }}
        onOpenKhatmaPlanner={() => {
          setPersonalKhatmaPlan(loadPersonalKhatmaPlan());
          setIsKhatmaPlannerOpen(true);
        }}
        onOpenDockCustomize={() => setIsDockCustomizeOpen(true)}
        onOpenPrivacyCenter={() => setIsPrivacyCenterOpen(true)}
        onOpenOnboarding={() => setIsOnboardingOpen(true)}
      />

      <SurahPickerModal
        isOpen={isSurahPickerOpen}
        pickerTab={pickerTab}
        currentSurahNumber={reader.currentSurahNumber}
        activeAyahNumber={reader.activeAyahNumber}
        isPlayingAudio={reader.isPlayingAudio}
        riwayah={riwayah}
        onChangeTab={setPickerTab}
        onClose={() => setIsSurahPickerOpen(false)}
        onSelectSurah={(surahNumber) => reader.setCurrentSurahNumber(surahNumber)}
        onNavigateToAyah={reader.handleNavigateToAyah}
        onPlayAyahAudio={reader.handlePlayAyahAudio}
        onPauseAudio={() => reader.setIsPlayingAudio(false)}
      />

      {/* Tadabbur & Tafsir Modal */}
      {Boolean(reader.tadabburAyah) &&
        (() => {
          const resolvedTadabburSurahNumber =
            reader.tadabburSurahContext?.number ||
            reader.surahData?.meta.number ||
            reader.currentSurahNumber;
          const resolvedTadabburSurahName =
            reader.tadabburSurahContext?.name || reader.surahData?.meta.name || '';
          const stepList = reader.tadabburSurahAyahs;
          const currentIdx =
            stepList && reader.tadabburAyah
              ? stepList.findIndex(
                  (item) => item.numberInSurah === reader.tadabburAyah?.numberInSurah
                )
              : -1;
          const canStepPrev = currentIdx > 0;
          const canStepNext = Boolean(
            stepList && currentIdx >= 0 && currentIdx < stepList.length - 1
          );
          const isPlayingTadabburAyah = Boolean(
            reader.tadabburAyah &&
              reader.isPlayingAudio &&
              reader.currentSurahNumber === resolvedTadabburSurahNumber &&
              reader.activeAyahNumber === reader.tadabburAyah.numberInSurah
          );

          return (
            <Suspense fallback={null}>
              <TadabburModal
                isOpen={Boolean(reader.tadabburAyah)}
                onClose={() => {
                  reader.setTadabburAyah(null);
                  reader.setTadabburSurahContext(null);
                }}
                ayah={reader.tadabburAyah}
                surahNumber={resolvedTadabburSurahNumber}
                surahName={resolvedTadabburSurahName}
                activeRiwayah={riwayah}
                onSaveJournalNote={handleSaveJournalNote}
                savedNote={
                  journalNotes.find((n) => n.ayahId === reader.tadabburAyah?.overallNumber)?.text ||
                  ''
                }
                onPlayAyah={(num) => {
                  reader.handlePlayAyahAudio(num, reader.tadabburSurahContext?.number);
                }}
                isAudioPlaying={isPlayingTadabburAyah}
                onPauseAudio={() => reader.setIsPlayingAudio(false)}
                canStepPrev={canStepPrev}
                canStepNext={canStepNext}
                onStepAyah={(delta) => {
                  if (!stepList || currentIdx < 0) return;
                  const nextAyah = stepList[currentIdx + delta];
                  if (!nextAyah) return;
                  reader.setTadabburAyah(nextAyah);
                  if (resolvedTadabburSurahNumber === reader.currentSurahNumber) {
                    reader.setActiveAyahNumber(nextAyah.numberInSurah);
                  }
                }}
                onOpenShareModal={(a) => {
                  reader.setTadabburAyah(null);
                  reader.setTadabburSurahContext(null);
                  reader.setShareSurahNumber(resolvedTadabburSurahNumber);
                  reader.setShareSurahName(resolvedTadabburSurahName);
                  reader.setShareAyah(a);
                }}
                onNavigateToAyah={(sNum, aNum) => {
                  reader.setTadabburAyah(null);
                  reader.setTadabburSurahContext(null);
                  reader.handleNavigateToAyah(sNum, aNum);
                }}
                onMemorizeAyah={reader.handleLaunchMemorizationAtAyah}
              />
            </Suspense>
          );
        })()}

      {/* Social Share Card Generator Modal */}
      {Boolean(reader.shareAyah) && (
        <Suspense fallback={null}>
          <SocialShareModal
            isOpen={Boolean(reader.shareAyah)}
            onClose={() => {
              reader.setShareAyah(null);
              reader.setShareSurahName(null);
              reader.setShareSurahNumber(null);
              reader.setShareReflectionContext(null);
            }}
            ayah={reader.shareAyah}
            surahName={reader.shareSurahName || reader.surahData?.meta.name || ''}
            surahNumber={
              reader.shareSurahNumber ||
              reader.surahData?.meta.number ||
              reader.currentSurahNumber
            }
            selectedReciter={selectedReciter}
            mushafFont={mushafFont}
            initialReflectionText={reader.shareReflectionContext?.text}
            initialReflectionDir={reader.shareReflectionContext?.dir}
            initialReflectionLabel={reader.shareReflectionContext?.label}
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

      {isDockCustomizeOpen && (
        <Suspense fallback={null}>
          <DockCustomizeModal
            isOpen={isDockCustomizeOpen}
            items={navigationDockItems}
            onUpdateOrder={handleUpdateDockOrder}
            onClose={() => setIsDockCustomizeOpen(false)}
          />
        </Suspense>
      )}

      {isPrivacyCenterOpen && (
        <Suspense fallback={null}>
          <PrivacyCenterModal
            isOpen={isPrivacyCenterOpen}
            onClose={() => setIsPrivacyCenterOpen(false)}
            onLocalDataCleared={() => {
              setJournalNotes([]);
              window.location.reload();
            }}
          />
        </Suspense>
      )}

      {isOnboardingOpen && (
        <Suspense fallback={null}>
          <FirstRunOnboardingModal
            isOpen={isOnboardingOpen}
            appTheme={appTheme}
            riwayah={riwayah}
            selectedReciter={selectedReciter}
            onSelectTheme={(nextTheme) => {
              setAppTheme(nextTheme);
              saveAppTheme(nextTheme);
            }}
            onChangeRiwayah={handleChangeRiwayah}
            onSelectReciter={(r) => setSelectedReciter(r)}
            onComplete={(goal) => {
              markOnboardingCompleted({ goal });
              setIsOnboardingOpen(false);
              setActiveView(goal);
            }}
            onSkip={() => {
              markOnboardingCompleted({ skipped: true });
              setIsOnboardingOpen(false);
            }}
          />
        </Suspense>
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
