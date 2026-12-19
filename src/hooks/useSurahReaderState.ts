import { useEffect, useRef, useState } from 'react';
import { recordAyahReadActivity, recordPageProgress } from '../data/faithAnalyticsService';
import { SURAHS_LIST } from '../data/quranMetadata';
import { RiwayahId } from '../data/quranEditions';
import { Ayah, getSurahData, SurahData } from '../data/quranService';
import {
  LastReadingPosition,
  loadLastReadingPosition,
  saveLastReadingPosition,
} from '../utils/appTheme';
import { useLanguage } from '../utils/i18n';
import type {
  MemorizationRepeatTarget,
  PlaybackCycleEvent,
} from '../components/MemorizationMode';
import type { ActiveView } from '../components/app/navigationTypes';
import { JUZ_START_COORDINATES } from '../components/app/navigationTypes';

export function useSurahReaderState(params: {
  riwayah: RiwayahId;
  activeView: ActiveView;
  setActiveView: (view: ActiveView) => void;
}) {
  const { riwayah, activeView, setActiveView } = params;
  const { lang, t } = useLanguage();

  const [currentSurahNumber, setCurrentSurahNumber] = useState<number>(() => {
    if (typeof window !== 'undefined') {
      const sp = new URLSearchParams(window.location.search);
      const rawSurah = Number(sp.get('surah'));
      if (Number.isInteger(rawSurah) && rawSurah >= 1 && rawSurah <= 114) {
        return rawSurah;
      }
    }
    return 1;
  });

  const [activeAyahNumber, setActiveAyahNumber] = useState<number>(() => {
    if (typeof window !== 'undefined') {
      const sp = new URLSearchParams(window.location.search);
      const rawAyah = Number(sp.get('ayah'));
      if (Number.isInteger(rawAyah) && rawAyah >= 1) {
        return rawAyah;
      }
    }
    return 1;
  });

  const [surahData, setSurahData] = useState<SurahData | null>(null);
  const [isLoadingSurah, setIsLoadingSurah] = useState<boolean>(true);
  const [surahError, setSurahError] = useState<string | null>(null);
  const [surahReloadTrigger, setSurahReloadTrigger] = useState<number>(0);

  // Audio playback state
  const [isPlayingAudio, setIsPlayingAudio] = useState<boolean>(false);
  const [playTriggerNonce, setPlayTriggerNonce] = useState<number>(0);
  const [memorizationRepeatTarget, setMemorizationRepeatTarget] =
    useState<MemorizationRepeatTarget>(1);
  const [memorizationCurrentRepeat, setMemorizationCurrentRepeat] = useState<number>(1);
  const [memorizationPlaybackCycle, setMemorizationPlaybackCycle] =
    useState<PlaybackCycleEvent | null>(null);
  const [audioCurrentTime, setAudioCurrentTime] = useState<number>(0);
  const [audioDuration, setAudioDuration] = useState<number>(1);
  const [audioPlaybackSpeed, setAudioPlaybackSpeed] = useState<number>(1);
  const [isSmartScrollActive, setIsSmartScrollActive] = useState<boolean>(true);
  const [isFullScreenReading, setIsFullScreenReading] = useState<boolean>(false);
  const [isAudioBarVisible, setIsAudioBarVisible] = useState<boolean>(true);
  const [isMushafAudioSheetOpen, setIsMushafAudioSheetOpen] = useState<boolean>(false);
  const audioBarBeforeFullScreenRef = useRef<boolean>(true);

  const [savedResumePos, setSavedResumePos] = useState<LastReadingPosition | null>(() =>
    loadLastReadingPosition()
  );

  // Modals state shared across views
  const [tadabburAyah, setTadabburAyah] = useState<Ayah | null>(null);
  const [tadabburSurahContext, setTadabburSurahContext] = useState<{
    number: number;
    name: string;
  } | null>(null);
  const [tadabburSurahAyahs, setTadabburSurahAyahs] = useState<Ayah[] | null>(null);

  const [shareAyah, setShareAyah] = useState<Ayah | null>(null);
  const [shareSurahName, setShareSurahName] = useState<string | null>(null);
  const [shareSurahNumber, setShareSurahNumber] = useState<number | null>(null);
  const [shareReflectionContext, setShareReflectionContext] = useState<{
    text: string;
    dir: 'rtl' | 'ltr';
    label: string;
  } | null>(null);

  const pendingTargetAyahRef = useRef<number | null>(
    typeof window !== 'undefined'
      ? (() => {
          const rawAyah = Number(new URLSearchParams(window.location.search).get('ayah'));
          return Number.isInteger(rawAyah) && rawAyah >= 1 ? rawAyah : null;
        })()
      : null
  );
  const pendingAutoPlayRef = useRef<{ surahNumber: number; ayahNumber: number } | null>(null);
  const sessionTrackedAyahsRef = useRef<Set<number>>(new Set());

  // Pause main Mushaf audio bar when switching into Kids Hifz view
  useEffect(() => {
    if (activeView === 'kids') {
      setIsPlayingAudio(false);
    }
  }, [activeView]);

  // Close Mushaf audio sheet when switching views
  useEffect(() => {
    setIsMushafAudioSheetOpen(false);
  }, [activeView]);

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
          const resolvedAyah =
            requestedAyah && requestedAyah >= 1 && requestedAyah <= data.meta.numberOfAyahs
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
          setSurahError(
            err.message ||
              t('تعذر تحميل السورة الكريمة من الخادم', 'Could not load the Surah from the server')
          );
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
    const targetNum =
      tadabburSurahContext?.number || surahData?.meta.number || currentSurahNumber;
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

  const trackAyahInteraction = (overallAyahId: number, durationSec = 0) => {
    const mins = durationSec > 0 ? Math.max(0.1, durationSec / 60) : 0;
    if (!sessionTrackedAyahsRef.current.has(overallAyahId)) {
      sessionTrackedAyahsRef.current.add(overallAyahId);
      recordAyahReadActivity(1, mins);
    } else if (mins > 0) {
      recordAyahReadActivity(0, mins);
    }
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

  return {
    currentSurahNumber,
    setCurrentSurahNumber,
    surahData,
    activeAyahNumber,
    setActiveAyahNumber,
    isLoadingSurah,
    surahError,
    retryLoadSurah: () => setSurahReloadTrigger((c) => c + 1),
    isPlayingAudio,
    setIsPlayingAudio,
    playTriggerNonce,
    memorizationRepeatTarget,
    setMemorizationRepeatTarget,
    memorizationCurrentRepeat,
    memorizationPlaybackCycle,
    setMemorizationCurrentRepeat,
    setMemorizationPlaybackCycle,
    audioCurrentTime,
    setAudioCurrentTime,
    audioDuration,
    setAudioDuration,
    audioPlaybackSpeed,
    setAudioPlaybackSpeed,
    isSmartScrollActive,
    setIsSmartScrollActive,
    isFullScreenReading,
    setIsFullScreenReading,
    isAudioBarVisible,
    setIsAudioBarVisible,
    isMushafAudioSheetOpen,
    setIsMushafAudioSheetOpen,
    savedResumePos,
    tadabburAyah,
    setTadabburAyah,
    tadabburSurahContext,
    setTadabburSurahContext,
    tadabburSurahAyahs,
    shareAyah,
    setShareAyah,
    shareSurahName,
    setShareSurahName,
    shareSurahNumber,
    setShareSurahNumber,
    shareReflectionContext,
    setShareReflectionContext,
    pendingTargetAyahRef,
    pendingAutoPlayRef,
    trackAyahInteraction,
    handleNavigateToAyah,
    handleNavigateToJuz,
    handleLaunchMemorizationAtAyah,
    handleOpenTadabburForRef,
    handleShareContextualVerse,
    handlePlayAyahAudio,
    handleToggleFullScreen,
  };
}
