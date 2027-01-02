import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AudioAyahRef,
  RUQYAH_ITEMS,
  RuqyahItem,
  getRuqyahItemSource,
  getRuqyahItemTitle,
  getRuqyahItemVirtue,
} from '../data/ruqyahData';
import {
  RECITERS_LIST,
  Reciter,
  getAyahAudioUrl,
  getReciterDisplayName,
} from '../data/reciters';
import { SURAHS_LIST, getSurahDisplayName } from '../data/quranMetadata';
import { safeLocalStorage } from '../utils/safeStorage';
import { formatLocalizedDigits, useLanguage } from '../utils/i18n';
import { useModalFocusTrap } from '../utils/phase3Helpers';
import { computeRuqyahDailySummary } from '../utils/phase5Helpers';
import {
  areAyahRefsCached,
  cacheAyahRefsBatch,
  getCachedAudioBlobUrl,
} from '../utils/audioOfflineCache';
import {
  RUQYAH_DAILY_STORAGE_KEY,
  collectRuqyahAudioRefs,
  filterRuqyahItems,
  getLocalDateKey,
  sanitizeDailyRuqyahCounters,
} from '../utils/phase8Helpers';

export type RuqyahTabType = 'all' | 'quranic' | 'prophetic' | 'sakina' | 'custom' | 'etiquette';

export function useRuqyahAudioAndState() {
  const { lang, isEnglish } = useLanguage();
  const [activeTab, setActiveTab] = useState<RuqyahTabType>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const [customItems, setCustomItems] = useState<RuqyahItem[]>(() => {
    return safeLocalStorage.getJSON<RuqyahItem[]>('bayan_custom_ruqyah_items', []);
  });

  const [statusToast, setStatusToast] = useState<string | null>(null);
  const [isRestoreConfirmOpen, setIsRestoreConfirmOpen] = useState(false);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showStatusToast = useCallback((msg: string) => {
    setStatusToast(msg);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setStatusToast(null), 3500);
  }, []);

  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const addModalRef = useRef<HTMLDivElement | null>(null);
  const restoreModalRef = useRef<HTMLDivElement | null>(null);
  const [onlyPending, setOnlyPending] = useState(false);

  useModalFocusTrap(isAddModalOpen, addModalRef, () => setIsAddModalOpen(false));
  useModalFocusTrap(isRestoreConfirmOpen, restoreModalRef, () => setIsRestoreConfirmOpen(false));

  const [newItemCategory, setNewItemCategory] = useState<'quranic' | 'prophetic' | 'sakina'>('quranic');
  const [newItemTitle, setNewItemTitle] = useState('');
  const [newItemSource, setNewItemSource] = useState('');
  const [newItemArabicText, setNewItemArabicText] = useState('');
  const [newItemRepeatTarget, setNewItemRepeatTarget] = useState(3);
  const [newItemVirtue, setNewItemVirtue] = useState('');
  const [newItemInstruction, setNewItemInstruction] = useState('');

  const [selectedSurahNumber, setSelectedSurahNumber] = useState(1);
  const [fromAyah, setFromAyah] = useState(1);
  const [toAyah, setToAyah] = useState(7);
  const [formError, setFormError] = useState<string | null>(null);

  const [selectedReciter, setSelectedReciter] = useState<Reciter>(RECITERS_LIST[0]);
  const [isReciterMenuOpen, setIsReciterMenuOpen] = useState(false);
  const [playbackSpeed, setPlaybackSpeed] = useState<number>(1.0);
  const [autoLoopUntilTarget, setAutoLoopUntilTarget] = useState<boolean>(true);

  useEffect(() => {
    if (!isReciterMenuOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsReciterMenuOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isReciterMenuOpen]);

  const [playingItemId, setPlayingItemId] = useState<string | null>(null);
  const [playingAyahIndex, setPlayingAyahIndex] = useState<number>(0);
  const [isPlayingAudio, setIsPlayingAudio] = useState<boolean>(false);
  const [isAudioLoading, setIsAudioLoading] = useState<boolean>(false);

  const [isSpeakingDua, setIsSpeakingDua] = useState<boolean>(false);
  const speechUtteranceRef = useRef<SpeechSynthesisUtterance | null>(null);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const audioBlobUrlRef = useRef<string | null>(null);
  const audioRequestSeqRef = useRef(0);
  const tabButtonRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  const [isRuqyahAudioCached, setIsRuqyahAudioCached] = useState(false);
  const [isCachingRuqyahAudio, setIsCachingRuqyahAudio] = useState(false);
  const [ruqyahCacheProgress, setRuqyahCacheProgress] = useState<{
    completed: number;
    total: number;
  } | null>(null);
  const ruqyahCacheAbortRef = useRef<AbortController | null>(null);

  const allItems: RuqyahItem[] = useMemo(() => [...customItems, ...RUQYAH_ITEMS], [customItems]);
  const ruqyahAudioRefs = useMemo(() => collectRuqyahAudioRefs(allItems), [allItems]);

  const [counters, setCounters] = useState<Record<string, number>>(() => {
    const stored = safeLocalStorage.getJSON<unknown>(RUQYAH_DAILY_STORAGE_KEY, null);
    return sanitizeDailyRuqyahCounters(stored, [...customItems, ...RUQYAH_ITEMS], getLocalDateKey());
  });

  useEffect(() => {
    safeLocalStorage.setJSON(RUQYAH_DAILY_STORAGE_KEY, {
      date: getLocalDateKey(),
      counters,
    });
  }, [counters]);

  const allItemsRef = useRef(allItems);
  const countersRef = useRef(counters);
  const autoLoopRef = useRef(autoLoopUntilTarget);
  const playingItemIdRef = useRef(playingItemId);
  const playingAyahIndexRef = useRef(playingAyahIndex);
  const selectedReciterRef = useRef(selectedReciter);
  const playbackSpeedRef = useRef(playbackSpeed);

  allItemsRef.current = allItems;
  countersRef.current = counters;
  autoLoopRef.current = autoLoopUntilTarget;
  playingItemIdRef.current = playingItemId;
  playingAyahIndexRef.current = playingAyahIndex;
  selectedReciterRef.current = selectedReciter;
  playbackSpeedRef.current = playbackSpeed;

  const saveCustomItems = (items: RuqyahItem[]) => {
    setCustomItems(items);
    safeLocalStorage.setJSON('bayan_custom_ruqyah_items', items);
  };

  const stopAllAudio = useCallback(() => {
    audioRequestSeqRef.current += 1;
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
    }
    if (audioBlobUrlRef.current) {
      URL.revokeObjectURL(audioBlobUrlRef.current);
      audioBlobUrlRef.current = null;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setIsAudioLoading(false);
    setIsPlayingAudio(false);
    setIsSpeakingDua(false);
    setPlayingItemId(null);
    setPlayingAyahIndex(0);
  }, []);

  const handleDeleteCustomItem = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (playingItemId === id) {
      stopAllAudio();
    }
    const updated = customItems.filter((i) => i.id !== id);
    saveCustomItems(updated);
  };

  const handleRestoreDefaults = () => {
    setIsRestoreConfirmOpen(true);
  };

  const confirmRestoreDefaults = () => {
    stopAllAudio();
    saveCustomItems([]);
    setIsRestoreConfirmOpen(false);
    showStatusToast(
      isEnglish
        ? 'Default Ruqyah list restored successfully.'
        : 'تمت استعادة قائمة الرقية الشرعية الافتراضية بنجاح'
    );
  };

  const filteredItems = useMemo(
    () => filterRuqyahItems(allItems, activeTab, onlyPending, counters, searchQuery),
    [allItems, activeTab, onlyPending, counters, searchQuery]
  );

  const dailySummary = useMemo(
    () => computeRuqyahDailySummary(allItems, counters),
    [allItems, counters]
  );
  const completedCount = dailySummary.completedCount;

  const handleIncrement = (item: RuqyahItem) => {
    setCounters((prev) => {
      const current = prev[item.id] || 0;
      if (current >= item.repeatTarget) return prev;
      return { ...prev, [item.id]: current + 1 };
    });
  };

  const handleReset = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setCounters((prev) => ({ ...prev, [id]: 0 }));
  };

  const handleResetAll = () => {
    setCounters({});
  };

  const handleCopy = async (item: RuqyahItem) => {
    const title = getRuqyahItemTitle(item, lang);
    const source = getRuqyahItemSource(item, lang);
    const virtue = getRuqyahItemVirtue(item, lang);
    const textToCopy = isEnglish
      ? `${title}\n\n${item.arabicText}\n\n[Source: ${source}]\nVirtue: ${virtue}\nFrom Bayan App - Digital Qur'an Mus'haf`
      : `${title}\n\n${item.arabicText}\n\n[المصدر: ${source}]\nفضله: ${virtue}\nمن تطبيق بَيَان - المصحف الرقمي الوقفي`;
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(textToCopy);
      } else {
        const textarea = document.createElement('textarea');
        textarea.value = textToCopy;
        document.body.appendChild(textarea);
        textarea.select();
        document.execCommand('copy');
        document.body.removeChild(textarea);
      }
      setCopiedId(item.id);
      setTimeout(() => setCopiedId(null), 2000);
    } catch {
      setCopiedId(item.id);
      setTimeout(() => setCopiedId(null), 2000);
    }
  };

  const playAyah = useCallback((itemId: string, sequence: AudioAyahRef[], index: number) => {
    if (!sequence[index]) return;
    const { surah, ayah } = sequence[index];
    const networkUrl = getAyahAudioUrl(selectedReciterRef.current.serverKey, surah, ayah);
    const requestSeq = ++audioRequestSeqRef.current;

    setPlayingItemId(itemId);
    setPlayingAyahIndex(index);
    setIsAudioLoading(true);

    if (!audioRef.current) {
      const audio = new Audio();
      audio.onloadedmetadata = () => {
        if (audioRef.current) {
          audioRef.current.playbackRate = playbackSpeedRef.current;
        }
      };
      audio.onended = () => {
        const currentId = playingItemIdRef.current;
        if (!currentId) return;
        const item = allItemsRef.current.find((i) => i.id === currentId);
        const resolvedSequence: AudioAyahRef[] | undefined =
          item?.audioSequence && item.audioSequence.length > 0
            ? item.audioSequence
            : item?.surahNumber && item?.ayahNumber
            ? [{ surah: item.surahNumber, ayah: item.ayahNumber }]
            : undefined;

        if (!item || !resolvedSequence) {
          stopAllAudio();
          return;
        }

        const nextIndex = playingAyahIndexRef.current + 1;
        if (nextIndex < resolvedSequence.length) {
          playAyah(item.id, resolvedSequence, nextIndex);
        } else {
          handleIncrement(item);

          const nextCount = (countersRef.current[item.id] || 0) + 1;
          if (autoLoopRef.current && nextCount < item.repeatTarget) {
            playAyah(item.id, resolvedSequence, 0);
          } else {
            setIsPlayingAudio(false);
            setPlayingAyahIndex(0);
          }
        }
      };
      audio.onerror = () => {
        setIsAudioLoading(false);
        setIsPlayingAudio(false);
        showStatusToast(
          isEnglish
            ? 'Unable to load recitation audio; check connection or cache Ruqyah offline.'
            : 'تعذر تشغيل التلاوة؛ تحقق من الاتصال أو احفظ آيات الرقية دون اتصال'
        );
      };
      audioRef.current = audio;
    }

    void (async () => {
      const cachedBlobUrl = await getCachedAudioBlobUrl(networkUrl);
      if (requestSeq !== audioRequestSeqRef.current) {
        if (cachedBlobUrl) URL.revokeObjectURL(cachedBlobUrl);
        return;
      }

      if (audioBlobUrlRef.current) {
        URL.revokeObjectURL(audioBlobUrlRef.current);
        audioBlobUrlRef.current = null;
      }
      if (cachedBlobUrl) {
        audioBlobUrlRef.current = cachedBlobUrl;
      }

      const audioEl = audioRef.current;
      if (!audioEl) {
        if (cachedBlobUrl) {
          URL.revokeObjectURL(cachedBlobUrl);
          audioBlobUrlRef.current = null;
        }
        return;
      }

      audioEl.src = cachedBlobUrl || networkUrl;
      audioEl.playbackRate = playbackSpeedRef.current;
      audioEl
        .play()
        .then(() => {
          if (requestSeq !== audioRequestSeqRef.current) return;
          setIsAudioLoading(false);
          setIsPlayingAudio(true);
        })
        .catch((err) => {
          console.warn('Playback error:', err);
          if (requestSeq !== audioRequestSeqRef.current) return;
          setIsAudioLoading(false);
          setIsPlayingAudio(false);
        });
    })();
  }, [stopAllAudio, showStatusToast, isEnglish]);

  const handleToggleQuranAudio = (item: RuqyahItem) => {
    if (playingItemId === item.id) {
      if (isPlayingAudio) {
        audioRef.current?.pause();
        setIsPlayingAudio(false);
      } else {
        audioRef.current?.play().then(() => setIsPlayingAudio(true)).catch(() => {
          showStatusToast(
            isEnglish
              ? 'Unable to resume recitation audio; please check your connection.'
              : 'تعذر استئناف التلاوة الصوتية، يرجى التحقق من الاتصال'
          );
        });
      }
      return;
    }

    stopAllAudio();

    if (!item.audioSequence || item.audioSequence.length === 0) {
      if (item.surahNumber && item.ayahNumber) {
        playAyah(item.id, [{ surah: item.surahNumber, ayah: item.ayahNumber }], 0);
      }
      return;
    }

    playAyah(item.id, item.audioSequence, 0);
  };

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.playbackRate = playbackSpeed;
    }
  }, [playbackSpeed]);

  useEffect(() => {
    stopAllAudio();
  }, [selectedReciter.serverKey, stopAllAudio]);

  useEffect(() => {
    let cancelled = false;
    void areAyahRefsCached(selectedReciter.serverKey, ruqyahAudioRefs).then((cached) => {
      if (!cancelled) setIsRuqyahAudioCached(cached);
    });
    return () => {
      cancelled = true;
    };
  }, [selectedReciter.serverKey, ruqyahAudioRefs]);

  const handleToggleCacheRuqyahAudio = async () => {
    if (isCachingRuqyahAudio) {
      ruqyahCacheAbortRef.current?.abort();
      return;
    }

    const controller = new AbortController();
    ruqyahCacheAbortRef.current = controller;
    setIsCachingRuqyahAudio(true);
    setRuqyahCacheProgress({ completed: 0, total: ruqyahAudioRefs.length });

    try {
      const res = await cacheAyahRefsBatch(selectedReciter.serverKey, ruqyahAudioRefs, {
        signal: controller.signal,
        onProgress: (completed, total) => setRuqyahCacheProgress({ completed, total }),
      });

      if (res.aborted) {
        showStatusToast(
          isEnglish ? 'Offline Ruqyah audio download cancelled.' : 'تم إيقاف تحميل تلاوات الرقية مؤقتاً'
        );
      } else if (res.failed === 0) {
        setIsRuqyahAudioCached(true);
        showStatusToast(
          isEnglish
            ? `Saved all ${res.total} Ruqyah Ayah clips offline for ${getReciterDisplayName(selectedReciter, lang)}.`
            : `تم حفظ جميع مقاطع الرقية (${formatLocalizedDigits(res.total, lang)} آية) للعمل دون اتصال بصوت ${selectedReciter.name}`
        );
      } else {
        const allReady = await areAyahRefsCached(selectedReciter.serverKey, ruqyahAudioRefs);
        setIsRuqyahAudioCached(allReady);
        showStatusToast(
          isEnglish
            ? `Saved ${res.cached}/${res.total} clips (${res.failed} failed — check internet).`
            : `تم حفظ ${formatLocalizedDigits(res.cached, lang)} من ${formatLocalizedDigits(res.total, lang)} مقطع (تعذر ${formatLocalizedDigits(res.failed, lang)})`
        );
      }
    } catch {
      showStatusToast(
        isEnglish
          ? 'Could not cache Ruqyah audio offline in this browser.'
          : 'تعذر حفظ تلاوات الرقية في ذاكرة المتصفح'
      );
    } finally {
      setIsCachingRuqyahAudio(false);
      setRuqyahCacheProgress(null);
      ruqyahCacheAbortRef.current = null;
    }
  };

  useEffect(() => {
    return () => {
      ruqyahCacheAbortRef.current?.abort();
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
      if (audioBlobUrlRef.current) {
        URL.revokeObjectURL(audioBlobUrlRef.current);
        audioBlobUrlRef.current = null;
      }
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current.onended = null;
        audioRef.current.onerror = null;
        audioRef.current = null;
      }
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  const handleTogglePropheticAudio = (item: RuqyahItem) => {
    if (playingItemId === item.id && isSpeakingDua) {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
      setIsSpeakingDua(false);
      setPlayingItemId(null);
      return;
    }

    stopAllAudio();

    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      showStatusToast(
        isEnglish
          ? 'Speech synthesis for prophetic duas is not supported in this browser.'
          : 'ميزة النطق الصوتي للأدعية غير مدعومة في هذا المتصفح'
      );
      return;
    }

    const textToSpeak = item.arabicText.replace(/[«»]/g, '').trim();
    const utterance = new SpeechSynthesisUtterance(textToSpeak);
    utterance.lang = 'ar-SA';
    utterance.rate = 0.85;
    utterance.pitch = 1.0;

    utterance.onstart = () => {
      setPlayingItemId(item.id);
      setIsSpeakingDua(true);
    };

    utterance.onend = () => {
      setIsSpeakingDua(false);
      setPlayingItemId(null);
      handleIncrement(item);
    };

    utterance.onerror = () => {
      setIsSpeakingDua(false);
      setPlayingItemId(null);
    };

    speechUtteranceRef.current = utterance;
    window.speechSynthesis.speak(utterance);
  };

  const handleOpenAddModal = () => {
    const fatiha = SURAHS_LIST[0];
    setNewItemCategory('quranic');
    setNewItemTitle('');
    setSelectedSurahNumber(1);
    setFromAyah(1);
    setToAyah(7);
    setNewItemSource(
      isEnglish
        ? `${getSurahDisplayName(fatiha, 'en')}: 1 - 7`
        : 'سورة الفاتحة: 1 - 7'
    );
    setNewItemArabicText('');
    setNewItemRepeatTarget(3);
    setNewItemVirtue('');
    setNewItemInstruction('');
    setFormError(null);
    setIsAddModalOpen(true);
  };

  const handleSurahChange = (surahNum: number) => {
    setSelectedSurahNumber(surahNum);
    const surah = SURAHS_LIST.find((s) => s.number === surahNum);
    if (surah) {
      setFromAyah(1);
      const defaultTo = Math.min(surah.numberOfAyahs, 5);
      setToAyah(defaultTo);
      setNewItemSource(
        isEnglish
          ? `${getSurahDisplayName(surah, 'en')}: 1${defaultTo > 1 ? ` - ${defaultTo}` : ''}`
          : `سورة ${surah.name}: 1${defaultTo > 1 ? ` - ${defaultTo}` : ''}`
      );
    }
  };

  const handleAyahRangeChange = (from: number, to: number) => {
    const surah = SURAHS_LIST.find((s) => s.number === selectedSurahNumber);
    const maxAyahs = surah?.numberOfAyahs || 1;
    const safeFrom = Math.max(1, Math.min(from, maxAyahs));
    const safeTo = Math.max(safeFrom, Math.min(to, maxAyahs));
    setFromAyah(safeFrom);
    setToAyah(safeTo);
    if (surah) {
      setNewItemSource(
        isEnglish
          ? `${getSurahDisplayName(surah, 'en')}: ${safeFrom}${safeTo > safeFrom ? ` - ${safeTo}` : ''}`
          : `سورة ${surah.name}: ${safeFrom}${safeTo > safeFrom ? ` - ${safeTo}` : ''}`
      );
    }
  };

  const handleSubmitNewItem = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newItemTitle.trim()) {
      setFormError(
        isEnglish ? 'Please enter a title for the Ruqyah entry.' : 'يرجى إدخال عنوان الورد المبارك'
      );
      return;
    }
    if (!newItemArabicText.trim()) {
      setFormError(
        isEnglish
          ? 'Please enter the Arabic Quranic or Dua text.'
          : 'يرجى إدخال نص الآية أو الدعاء باللغة العربية'
      );
      return;
    }

    const surah = SURAHS_LIST.find((s) => s.number === selectedSurahNumber);
    let sequence: AudioAyahRef[] | undefined = undefined;

    if (newItemCategory === 'quranic') {
      sequence = [];
      for (let a = fromAyah; a <= toAyah; a++) {
        sequence.push({
          surah: selectedSurahNumber,
          ayah: a,
          label: `${surah?.name || 'سورة'}: ${a}`,
          labelEn: `${surah ? getSurahDisplayName(surah, 'en') : 'Surah'}: ${a}`,
        });
      }
    }

    const finalItem: RuqyahItem = {
      id: `custom-${Date.now()}`,
      category: newItemCategory,
      title: newItemTitle.trim(),
      source:
        newItemSource.trim() ||
        (newItemCategory === 'quranic'
          ? isEnglish
            ? `${surah ? getSurahDisplayName(surah, 'en') : 'Surah'}`
            : `سورة ${surah?.name}`
          : isEnglish
          ? 'Authentic Narration'
          : 'مأثور'),
      arabicText: newItemArabicText.trim(),
      repeatTarget: Math.max(1, newItemRepeatTarget),
      virtueAndFadl:
        newItemVirtue.trim() ||
        (isEnglish
          ? 'A blessed verse / supplication for healing, protection, and comfort by Allah’s leave.'
          : 'آية / دعاء مبارك للشفاء والتحصين ودفع البلاء بإذن الله.'),
      instruction: newItemInstruction.trim() || undefined,
      surahNumber: newItemCategory === 'quranic' ? selectedSurahNumber : undefined,
      ayahNumber: newItemCategory === 'quranic' ? fromAyah : undefined,
      audioSequence: sequence,
      isCustom: true,
      createdAt: new Date().toLocaleDateString(isEnglish ? 'en-US' : 'ar-SA'),
    };

    saveCustomItems([finalItem, ...customItems]);
    setIsAddModalOpen(false);
  };

  const currentSelectedSurah = SURAHS_LIST.find((s) => s.number === selectedSurahNumber);

  return {
    activeTab,
    setActiveTab,
    searchQuery,
    setSearchQuery,
    copiedId,
    customItems,
    statusToast,
    isRestoreConfirmOpen,
    setIsRestoreConfirmOpen,
    isAddModalOpen,
    setIsAddModalOpen,
    addModalRef,
    restoreModalRef,
    onlyPending,
    setOnlyPending,
    newItemCategory,
    setNewItemCategory,
    newItemTitle,
    setNewItemTitle,
    newItemSource,
    setNewItemSource,
    newItemArabicText,
    setNewItemArabicText,
    newItemRepeatTarget,
    setNewItemRepeatTarget,
    newItemVirtue,
    setNewItemVirtue,
    newItemInstruction,
    setNewItemInstruction,
    selectedSurahNumber,
    fromAyah,
    toAyah,
    formError,
    currentSelectedSurah,
    selectedReciter,
    setSelectedReciter,
    isReciterMenuOpen,
    setIsReciterMenuOpen,
    playbackSpeed,
    setPlaybackSpeed,
    autoLoopUntilTarget,
    setAutoLoopUntilTarget,
    playingItemId,
    playingAyahIndex,
    isPlayingAudio,
    isAudioLoading,
    isSpeakingDua,
    tabButtonRefs,
    isRuqyahAudioCached,
    isCachingRuqyahAudio,
    ruqyahCacheProgress,
    allItems,
    ruqyahAudioRefs,
    counters,
    filteredItems,
    dailySummary,
    completedCount,
    handleDeleteCustomItem,
    handleRestoreDefaults,
    confirmRestoreDefaults,
    handleIncrement,
    handleReset,
    handleResetAll,
    handleCopy,
    stopAllAudio,
    playAyah,
    handleToggleQuranAudio,
    handleToggleCacheRuqyahAudio,
    handleTogglePropheticAudio,
    handleOpenAddModal,
    handleSurahChange,
    handleAyahRangeChange,
    handleSubmitNewItem,
  };
}
