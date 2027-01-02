import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { SURAHS_LIST } from '../data/quranMetadata';
import { useLanguage } from '../utils/i18n';
import { toArabicIndic } from '../components/khatma/KhatmaRing';
import { useModalFocusTrap } from '../utils/phase3Helpers';
import { resolveInitialTranslationSurah } from '../utils/phase5Helpers';
import {
  TranslatedSurahData,
  TranslatedVerse,
  TranslationDisplayMode,
  TranslationEdition,
  TranslationFavoriteEntry,
  downloadEditionOffline,
  filterTranslatedVerses,
  filterTranslationSurahs,
  getCachedSurahNumbersForEdition,
  getSurahComparisonTranslations,
  getSurahWithTranslation,
  getTranslationEditionById,
  importVerifiedTranslationJson,
  loadTranslationFavorites,
  loadTranslationPrefs,
  saveTranslationPrefs,
  toggleTranslationFavorite,
} from '../data/translationsService';

export type TranslationSectionSubTab = 'reader' | 'favorites';

interface UseTranslationsSectionOptions {
  initialSurahNumber?: number;
  activeAudioSurahNumber?: number;
  activeAudioAyahNumber?: number;
  isPlayingAudio?: boolean;
}

export function useTranslationsSection({
  initialSurahNumber,
  activeAudioSurahNumber,
  activeAudioAyahNumber,
  isPlayingAudio = false,
}: UseTranslationsSectionOptions) {
  const { lang, t } = useLanguage();
  const langRef = useRef(lang);
  langRef.current = lang;
  const initialPrefs = useMemo(() => loadTranslationPrefs(), []);

  const [subTab, setSubTab] = useState<TranslationSectionSubTab>('reader');
  const [selectedEditionId, setSelectedEditionId] = useState<string>(initialPrefs.editionId);
  const [selectedSurahNumber, setSelectedSurahNumber] = useState<number>(() =>
    resolveInitialTranslationSurah(initialSurahNumber, initialPrefs.surahNumber)
  );
  const [displayMode, setDisplayMode] = useState<TranslationDisplayMode>(initialPrefs.displayMode);
  const [fontSize, setFontSize] = useState<number>(initialPrefs.fontSize);
  const [autoFollowAudio, setAutoFollowAudio] = useState<boolean>(true);

  const [surahQuery, setSurahQuery] = useState<string>('');
  const [verseQuery, setVerseQuery] = useState<string>('');
  const [isMobileSurahDrawerOpen, setIsMobileSurahDrawerOpen] = useState<boolean>(false);
  const [isStoragePanelOpen, setIsStoragePanelOpen] = useState<boolean>(false);

  const [data, setData] = useState<TranslatedSurahData | null>(null);
  const [comparisonData, setComparisonData] = useState<TranslatedSurahData[] | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [reloadNonce, setReloadNonce] = useState<number>(0);

  const [favorites, setFavorites] = useState<TranslationFavoriteEntry[]>(() =>
    loadTranslationFavorites()
  );
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const [cachedSurahsCount, setCachedSurahsCount] = useState<number>(4);
  const [isDownloadingOffline, setIsDownloadingOffline] = useState<boolean>(false);
  const [offlineProgress, setOfflineProgress] = useState<{
    completed: number;
    total: number;
    failed: number;
  } | null>(null);
  const [storageNotice, setStorageNotice] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const readerTopRef = useRef<HTMLDivElement | null>(null);
  const verseRefs = useRef<Record<number, HTMLElement | null>>({});
  const downloadAbortRef = useRef<AbortController | null>(null);
  const jsonFileInputRef = useRef<HTMLInputElement | null>(null);
  const mobileDrawerRef = useRef<HTMLDivElement | null>(null);
  const subTabRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  useModalFocusTrap(isMobileSurahDrawerOpen, mobileDrawerRef, () => setIsMobileSurahDrawerOpen(false));

  useEffect(() => {
    if (
      typeof initialSurahNumber === 'number' &&
      Number.isInteger(initialSurahNumber) &&
      initialSurahNumber >= 1 &&
      initialSurahNumber <= 114
    ) {
      setSelectedSurahNumber(initialSurahNumber);
    }
  }, [initialSurahNumber]);

  const currentEdition = useMemo(
    () => getTranslationEditionById(selectedEditionId),
    [selectedEditionId]
  );

  const currentSurahMeta = useMemo(
    () => SURAHS_LIST[selectedSurahNumber - 1] || SURAHS_LIST[0],
    [selectedSurahNumber]
  );

  useEffect(() => {
    saveTranslationPrefs({
      editionId: selectedEditionId,
      displayMode,
      fontSize,
      surahNumber: selectedSurahNumber,
    });
  }, [selectedEditionId, displayMode, fontSize, selectedSurahNumber]);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
      if (downloadAbortRef.current) downloadAbortRef.current.abort();
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    getCachedSurahNumbersForEdition(selectedEditionId).then((set) => {
      if (!cancelled) {
        setCachedSurahsCount(set.size);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [selectedEditionId, reloadNonce, data]);

  useEffect(() => {
    let cancelled = false;
    setIsLoading(true);
    setErrorMsg(null);

    if (displayMode === 'compare') {
      getSurahComparisonTranslations(selectedSurahNumber)
        .then((allEditions) => {
          if (!cancelled) {
            setComparisonData(allEditions);
            const activeBlock =
              allEditions.find((b) => b.edition.id === selectedEditionId) || allEditions[0];
            setData(activeBlock);
            setIsLoading(false);
          }
        })
        .catch((err) => {
          if (!cancelled) {
            setErrorMsg(
              err instanceof Error
                ? err.message
                : langRef.current === 'en'
                  ? 'Unable to load language comparison for this Surah right now. Please try again.'
                  : 'تعذر تحميل مقارنة اللغات لهذه السورة حالياً، يرجى المحاولة مجدداً.'
            );
            setIsLoading(false);
          }
        });
    } else {
      getSurahWithTranslation(selectedSurahNumber, selectedEditionId)
        .then((res) => {
          if (!cancelled) {
            setData(res);
            setComparisonData(null);
            setIsLoading(false);
          }
        })
        .catch((err) => {
          if (!cancelled) {
            setErrorMsg(
              err instanceof Error
                ? err.message
                : langRef.current === 'en'
                  ? 'Unable to load translation for this Surah right now. Please try again.'
                  : 'تعذر تحميل ترجمة هذه السورة حالياً، يرجى المحاولة مجدداً.'
            );
            setIsLoading(false);
          }
        });
    }

    return () => {
      cancelled = true;
    };
  }, [selectedSurahNumber, selectedEditionId, displayMode, reloadNonce]);

  useEffect(() => {
    if (
      subTab !== 'reader' ||
      !autoFollowAudio ||
      !isPlayingAudio ||
      activeAudioSurahNumber !== selectedSurahNumber ||
      !activeAudioAyahNumber
    ) {
      return;
    }

    const targetEl = verseRefs.current[activeAudioAyahNumber];
    if (targetEl) {
      targetEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, [
    subTab,
    autoFollowAudio,
    isPlayingAudio,
    activeAudioSurahNumber,
    activeAudioAyahNumber,
    selectedSurahNumber,
  ]);

  const filteredSurahs = useMemo(
    () => filterTranslationSurahs(surahQuery),
    [surahQuery]
  );

  const filteredVerses = useMemo(
    () => filterTranslatedVerses(data?.verses || [], verseQuery),
    [data?.verses, verseQuery]
  );

  const comparisonVerseMaps = useMemo(() => {
    if (!comparisonData) return [];
    return comparisonData.map((block) => ({
      edition: block.edition,
      byAyah: new Map(block.verses.map((v) => [v.ayahNumber, v.translationText])),
    }));
  }, [comparisonData]);

  const handleSelectSurah = useCallback((num: number) => {
    const safe = Math.min(114, Math.max(1, num));
    setSelectedSurahNumber(safe);
    setSubTab('reader');
    setVerseQuery('');
    setIsMobileSurahDrawerOpen(false);
    readerTopRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, []);

  const handleCopyVerse = useCallback(
    async (
      verse: TranslatedVerse,
      edition: TranslationEdition = currentEdition,
      surahNum: number = selectedSurahNumber,
      surahNameAr: string = currentSurahMeta.name,
      surahNameEn: string = currentSurahMeta.englishName
    ) => {
      const lines =
        displayMode === 'translation-only'
          ? [
              verse.translationText,
              `— ${surahNameEn} (${surahNum}:${verse.ayahNumber}) · ${edition.translatorName}`,
            ]
          : [
              verse.arabicText,
              verse.translationText,
              lang === 'en'
                ? `— Surah ${surahNameEn} (${surahNum}:${verse.ayahNumber}) · ${edition.nativeTitle}`
                : `— سورة ${surahNameAr} (${toArabicIndic(verse.ayahNumber)}) · ${edition.nativeTitle}`,
            ];

      try {
        if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
          await navigator.clipboard.writeText(lines.join('\n'));
        }
        const key = `${edition.id}:${surahNum}:${verse.ayahNumber}`;
        setCopiedKey(key);
        if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
        copyTimerRef.current = setTimeout(() => setCopiedKey(null), 1800);
      } catch {
        // Ignore clipboard errors cleanly
      }
    },
    [
      currentEdition,
      currentSurahMeta.englishName,
      currentSurahMeta.name,
      displayMode,
      lang,
      selectedSurahNumber,
    ]
  );

  const handleToggleFavorite = useCallback(
    (verse: TranslatedVerse) => {
      const next = toggleTranslationFavorite(favorites, {
        surahNumber: selectedSurahNumber,
        surahName: currentSurahMeta.name,
        englishName: currentSurahMeta.englishName,
        ayahNumber: verse.ayahNumber,
        overallNumber: verse.overallNumber,
        arabicText: verse.arabicText,
        translationText: verse.translationText,
        editionId: currentEdition.id,
        editionTitle: currentEdition.arabicTitle,
        dir: currentEdition.dir,
      });
      setFavorites(next);
    },
    [
      currentEdition.arabicTitle,
      currentEdition.dir,
      currentEdition.id,
      currentSurahMeta.englishName,
      currentSurahMeta.name,
      favorites,
      selectedSurahNumber,
    ]
  );

  const handleRemoveFavorite = useCallback(
    (fav: TranslationFavoriteEntry) => {
      const next = toggleTranslationFavorite(favorites, {
        surahNumber: fav.surahNumber,
        surahName: fav.surahName,
        englishName: fav.englishName,
        ayahNumber: fav.ayahNumber,
        overallNumber: fav.overallNumber,
        arabicText: fav.arabicText,
        translationText: fav.translationText,
        editionId: fav.editionId,
        editionTitle: fav.editionTitle,
        dir: fav.dir,
      });
      setFavorites(next);
    },
    [favorites]
  );

  const handleDownloadFullEdition = useCallback(async () => {
    if (isDownloadingOffline) {
      downloadAbortRef.current?.abort();
      return;
    }

    const controller = new AbortController();
    downloadAbortRef.current = controller;
    setIsDownloadingOffline(true);
    setStorageNotice(null);
    setOfflineProgress({ completed: 0, total: 114, failed: 0 });

    const res = await downloadEditionOffline(
      selectedEditionId,
      (prog) => setOfflineProgress(prog),
      controller.signal
    );

    downloadAbortRef.current = null;
    setIsDownloadingOffline(false);

    const updatedSet = await getCachedSurahNumbersForEdition(selectedEditionId);
    setCachedSurahsCount(updatedSet.size);

    if (res.aborted) {
      setStorageNotice({
        type: 'error',
        text: t(
          `تم إيقاف التحميل عند ${toArabicIndic(updatedSet.size)} من ١١٤ سورة.`,
          `Download stopped at ${updatedSet.size} of 114 Surahs.`
        ),
      });
    } else if (res.failed === 0) {
      setStorageNotice({
        type: 'success',
        text: t(
          `اكتمل تحميل جميع السور (١١٤) للـ${currentEdition.arabicTitle} للاستخدام دون إنترنت.`,
          `Downloaded all 114 Surahs for ${currentEdition.nativeTitle} for offline reading.`
        ),
      });
    } else {
      setStorageNotice({
        type: 'error',
        text: t(
          `تم حفظ ${toArabicIndic(res.completed)} سورة وتعذر تحميل ${toArabicIndic(res.failed)} سورة؛ يمكنك إعادة المحاولة لاحقاً.`,
          `Saved ${res.completed} Surahs; ${res.failed} failed. You can retry later.`
        ),
      });
    }
  }, [
    currentEdition.arabicTitle,
    currentEdition.nativeTitle,
    isDownloadingOffline,
    selectedEditionId,
    t,
  ]);

  const handleImportJsonFile = useCallback(
    async (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      e.target.value = '';
      if (!file) return;

      setStorageNotice(null);
      try {
        const text = await file.text();
        const imported = await importVerifiedTranslationJson(text);
        setSelectedEditionId(imported.edition.id);
        setSelectedSurahNumber(imported.surahNumber);
        setReloadNonce((n) => n + 1);
        setStorageNotice({
          type: 'success',
          text: t(
            `تم استيراد واعتماد سورة ${imported.meta.name} (${imported.edition.arabicTitle}) بنجاح (${toArabicIndic(imported.verses.length)} آية).`,
            `Imported and verified Surah ${imported.meta.englishName} (${imported.edition.nativeTitle}) successfully (${imported.verses.length} verses).`
          ),
        });
      } catch (err) {
        setStorageNotice({
          type: 'error',
          text:
            err instanceof Error
              ? err.message
              : t(
                  'تعذر قراءة ملف JSON؛ تأكد من مطابقته للصيغة المعتمدة.',
                  'Unable to read JSON file; please verify it matches the required schema.'
                ),
        });
      }
    },
    [t]
  );

  return {
    subTab,
    setSubTab,
    selectedEditionId,
    setSelectedEditionId,
    selectedSurahNumber,
    displayMode,
    setDisplayMode,
    fontSize,
    setFontSize,
    autoFollowAudio,
    setAutoFollowAudio,
    surahQuery,
    setSurahQuery,
    verseQuery,
    setVerseQuery,
    isMobileSurahDrawerOpen,
    setIsMobileSurahDrawerOpen,
    isStoragePanelOpen,
    setIsStoragePanelOpen,
    data,
    isLoading,
    errorMsg,
    setReloadNonce,
    favorites,
    copiedKey,
    cachedSurahsCount,
    isDownloadingOffline,
    offlineProgress,
    storageNotice,
    setStorageNotice,
    currentEdition,
    currentSurahMeta,
    filteredSurahs,
    filteredVerses,
    comparisonVerseMaps,
    readerTopRef,
    verseRefs,
    jsonFileInputRef,
    mobileDrawerRef,
    subTabRefs,
    handleSelectSurah,
    handleCopyVerse,
    handleToggleFavorite,
    handleRemoveFavorite,
    handleDownloadFullEdition,
    handleImportJsonFile,
  };
}
