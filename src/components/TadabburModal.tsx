import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  X,
  BookOpen,
  Sparkles,
  Compass,
  Lightbulb,
  PenLine,
  Check,
  Share2,
  Volume2,
  Pause,
  Loader2,
  Copy,
  ChevronRight,
  ChevronLeft,
  Languages,
  GitCompare,
  Layers,
  ArrowUpRight,
  Brain,
} from 'lucide-react';
import {
  Ayah,
  QuranWordMeaning,
  TAFSIR_EDITIONS,
  getAyahTafsirByEdition,
  getAyahWordMeanings,
  getCachedSurahsPool,
  getSurahData,
  getTafsirEditionDescription,
  getTafsirEditionName,
} from '../data/quranService';
import {
  RIWAYAT_LIST,
  RiwayahId,
  getRiwayahMeta,
} from '../data/quranEditions';
import { SURAHS_LIST, getSurahDisplayName, getSurahFullTitle } from '../data/quranMetadata';
import { formatLocalizedDigits, useLanguage } from '../utils/i18n';
import { copyTextToClipboard, formatAyahClipboardText } from '../utils/phase2Helpers';
import {
  alignWordDifferences,
  useModalFocusTrap,
} from '../utils/phase3Helpers';
import {
  findMutashabihatMatches,
  MutashabihMatch,
} from '../utils/phase4Helpers';

export interface JournalNotePayload {
  ayahId: number;
  surahNumber: number;
  surahName: string;
  ayahNumber: number;
  text: string;
  note: string;
  date: string;
}

interface TadabburModalProps {
  isOpen: boolean;
  onClose: () => void;
  ayah: Ayah | null;
  surahNumber: number;
  surahName: string;
  onSaveJournalNote: (payload: JournalNotePayload) => void;
  savedNote?: string;
  onPlayAyah?: (ayahNumber: number) => void;
  isAudioPlaying?: boolean;
  onPauseAudio?: () => void;
  onStepAyah?: (delta: -1 | 1) => void;
  canStepPrev?: boolean;
  canStepNext?: boolean;
  onOpenShareModal?: (ayah: Ayah) => void;
  activeRiwayah?: RiwayahId;
  onNavigateToAyah?: (surahNumber: number, ayahNumber: number) => void;
  onMemorizeAyah?: (surahNumber: number, ayahNumber: number) => void;
}

const TADABBUR_TAB_IDS = ['tadabbur', 'tafsir', 'irab', 'mutashabihat', 'journal'] as const;
type TadabburTabId = (typeof TADABBUR_TAB_IDS)[number];

export const TadabburModal: React.FC<TadabburModalProps> = ({
  isOpen,
  onClose,
  ayah,
  surahNumber,
  surahName,
  onSaveJournalNote,
  savedNote = '',
  onPlayAyah,
  isAudioPlaying = false,
  onPauseAudio,
  onStepAyah,
  canStepPrev = false,
  canStepNext = false,
  onOpenShareModal,
  activeRiwayah = 'hafs',
  onNavigateToAyah,
  onMemorizeAyah,
}) => {
  const { lang, isEnglish, t } = useLanguage();
  const [activeTab, setActiveTab] = useState<TadabburTabId>('tadabbur');
  const [journalInput, setJournalInput] = useState(savedNote);
  const [isSavedAlert, setIsSavedAlert] = useState(false);
  const [isCopiedAyah, setIsCopiedAyah] = useState(false);
  const dialogCardRef = useRef<HTMLDivElement | null>(null);
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);

  // Multi-tafsir edition state
  const [selectedEdition, setSelectedEdition] = useState<string>('ar.muyassar');
  const [editionTafsirText, setEditionTafsirText] = useState<string>('');
  const [isLoadingTafsir, setIsLoadingTafsir] = useState<boolean>(false);
  const [tafsirError, setTafsirError] = useState<string | null>(null);

  // Word-by-word lexicon & pronunciation state
  const [wordMeanings, setWordMeanings] = useState<QuranWordMeaning[]>([]);
  const [isLoadingWords, setIsLoadingWords] = useState<boolean>(false);
  const [wordsError, setWordsError] = useState<string | null>(null);
  const [playingWordPos, setPlayingWordPos] = useState<number | null>(null);
  const wordAudioRef = useRef<HTMLAudioElement | null>(null);

  // Live Riwayah comparison state
  const compareOptions = useMemo(
    () => RIWAYAT_LIST.filter((r) => r.id !== activeRiwayah),
    [activeRiwayah]
  );
  const [compareRiwayah, setCompareRiwayah] = useState<RiwayahId>(() =>
    activeRiwayah === 'hafs' ? 'warsh' : 'hafs'
  );
  const [comparedAyahText, setComparedAyahText] = useState<string>('');
  const [isLoadingCompare, setIsLoadingCompare] = useState<boolean>(false);
  const [compareError, setCompareError] = useState<string | null>(null);

  // Mutashabihat Explorer state
  const [mutashabihatMatches, setMutashabihatMatches] = useState<MutashabihMatch[]>([]);
  const [mutashabihatTopic, setMutashabihatTopic] = useState<{ ar: string; en: string } | undefined>(undefined);
  const [mutashabihatPoolCount, setMutashabihatPoolCount] = useState<number>(0);
  const [isLoadingMutashabihat, setIsLoadingMutashabihat] = useState<boolean>(false);

  useModalFocusTrap(isOpen && Boolean(ayah), dialogCardRef, onClose);

  // Keyboard Ayah stepping with ArrowLeft / ArrowRight when not typing or navigating tabs
  useEffect(() => {
    if (!isOpen || !ayah || !onStepAyah) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (target?.getAttribute('role') === 'tab') return;
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;

      const delta: -1 | 1 =
        e.key === 'ArrowRight' ? (isEnglish ? 1 : -1) : isEnglish ? -1 : 1;
      if (delta === -1 && canStepPrev) {
        e.preventDefault();
        onStepAyah(-1);
      } else if (delta === 1 && canStepNext) {
        e.preventDefault();
        onStepAyah(1);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, ayah, onStepAyah, canStepPrev, canStepNext, isEnglish]);

  useEffect(() => {
    if (compareRiwayah === activeRiwayah) {
      setCompareRiwayah(activeRiwayah === 'hafs' ? 'warsh' : 'hafs');
    }
  }, [activeRiwayah, compareRiwayah]);

  useEffect(() => {
    setJournalInput(savedNote);
  }, [savedNote, ayah]);

  // Cleanup word audio on close or ayah switch
  const stopWordAudio = () => {
    if (wordAudioRef.current) {
      wordAudioRef.current.pause();
      wordAudioRef.current.src = '';
      wordAudioRef.current = null;
    }
    setPlayingWordPos(null);
  };

  useEffect(() => {
    if (!isOpen) {
      stopWordAudio();
    }
    return () => {
      stopWordAudio();
    };
  }, [isOpen, ayah?.overallNumber]);

  useEffect(() => {
    if (!isOpen || !ayah) return;
    if (selectedEdition === 'ar.muyassar') {
      setEditionTafsirText(ayah.tafsir);
      setTafsirError(null);
      setIsLoadingTafsir(false);
      return;
    }

    let cancelled = false;
    setIsLoadingTafsir(true);
    setTafsirError(null);

    getAyahTafsirByEdition(surahNumber, ayah.numberInSurah, selectedEdition)
      .then((text) => {
        if (!cancelled) {
          setEditionTafsirText(text);
          setIsLoadingTafsir(false);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setTafsirError(err.message || t('تعذر تحميل هذا التفسير', 'Could not load this tafsir'));
          setIsLoadingTafsir(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [isOpen, ayah, surahNumber, selectedEdition, t]);

  // Fetch Word-by-Word meanings when Lexicon & Qira'at tab is active
  useEffect(() => {
    if (!isOpen || !ayah || activeTab !== 'irab') return;
    let cancelled = false;
    setIsLoadingWords(true);
    setWordsError(null);

    getAyahWordMeanings(surahNumber, ayah.numberInSurah)
      .then((words) => {
        if (!cancelled) {
          setWordMeanings(words);
          setIsLoadingWords(false);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setWordsError(
            t(
              'تعذر تحميل معاني المفردات حالياً (يتطلب اتصالاً بالإنترنت في المرة الأولى).',
              'Could not load word-by-word meanings right now.'
            )
          );
          setIsLoadingWords(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [isOpen, ayah, surahNumber, activeTab, t]);

  // Fetch comparison Riwayah text for the same Ayah
  useEffect(() => {
    if (!isOpen || !ayah || activeTab !== 'irab') return;
    let cancelled = false;
    setIsLoadingCompare(true);
    setCompareError(null);

    getSurahData(surahNumber, compareRiwayah)
      .then((surah) => {
        if (cancelled) return;
        const matched = surah.ayahs.find((a) => a.numberInSurah === ayah.numberInSurah);
        setComparedAyahText(matched?.text || '');
        setIsLoadingCompare(false);
      })
      .catch(() => {
        if (!cancelled) {
          setCompareError(
            t(
              'تعذر تحميل نص الرواية المقارنة حالياً.',
              'Could not load the comparison narration right now.'
            )
          );
          setIsLoadingCompare(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [isOpen, ayah, surahNumber, compareRiwayah, activeTab, t]);

  // Discover Mutashabihat matches (curated clusters + live scan over locally cached Surahs)
  useEffect(() => {
    if (!isOpen || !ayah || activeTab !== 'mutashabihat') return;
    let cancelled = false;
    setIsLoadingMutashabihat(true);

    (async () => {
      try {
        const pool = await getCachedSurahsPool(activeRiwayah);
        if (cancelled) return;
        setMutashabihatPoolCount(pool.length);

        const initial = findMutashabihatMatches({
          surahNumber,
          ayahNumber: ayah.numberInSurah,
          ayahText: ayah.text,
          poolSurahs: pool,
          maxResults: 10,
        });
        setMutashabihatTopic(initial.clusterTopic);
        setMutashabihatMatches(initial.matches);
        setIsLoadingMutashabihat(false);

        const missingSurahs = Array.from(
          new Set(initial.matches.filter((m) => !m.text).map((m) => m.surahNumber))
        );
        if (missingSurahs.length === 0) return;

        const fetched = await Promise.all(
          missingSurahs.slice(0, 5).map((sNum) =>
            getSurahData(sNum, activeRiwayah).catch(() => null)
          )
        );
        if (cancelled) return;

        const hydratedPool = [...pool];
        for (const item of fetched) {
          if (item && !hydratedPool.some((p) => p.meta.number === item.meta.number)) {
            hydratedPool.push(item);
          }
        }
        const refined = findMutashabihatMatches({
          surahNumber,
          ayahNumber: ayah.numberInSurah,
          ayahText: ayah.text,
          poolSurahs: hydratedPool,
          maxResults: 10,
        });
        if (!cancelled) {
          setMutashabihatMatches(refined.matches);
        }
      } catch {
        if (!cancelled) {
          setMutashabihatMatches([]);
          setIsLoadingMutashabihat(false);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [isOpen, ayah, surahNumber, activeRiwayah, activeTab]);

  const handleToggleWordAudio = (word: QuranWordMeaning) => {
    if (!word.audioUrl) return;
    if (playingWordPos === word.position && wordAudioRef.current) {
      stopWordAudio();
      return;
    }
    stopWordAudio();
    const audio = new Audio(word.audioUrl);
    wordAudioRef.current = audio;
    setPlayingWordPos(word.position);
    audio.onended = () => setPlayingWordPos(null);
    audio.onerror = () => setPlayingWordPos(null);
    audio.play().catch(() => setPlayingWordPos(null));
  };

  if (!isOpen || !ayah) return null;

  const baseRiwayahMeta = getRiwayahMeta(activeRiwayah);
  const compareRiwayahMeta = getRiwayahMeta(compareRiwayah);
  const comparedTokens = comparedAyahText
    ? alignWordDifferences(ayah.text, comparedAyahText)
    : [];

  const activeEditionMeta = TAFSIR_EDITIONS.find((e) => e.id === selectedEdition) || TAFSIR_EDITIONS[0];
  const surahMeta = SURAHS_LIST[surahNumber - 1];
  const displaySurahTitle = surahMeta
    ? getSurahFullTitle(surahMeta, lang)
    : t(`سورة ${surahName}`, `Surah ${surahName}`);

  const handleSaveNote = () => {
    onSaveJournalNote({
      ayahId: ayah.overallNumber,
      surahNumber,
      surahName,
      ayahNumber: ayah.numberInSurah,
      text: ayah.text,
      note: journalInput,
      date: new Date().toLocaleDateString(isEnglish ? 'en-US' : 'ar-SA'),
    });
    setIsSavedAlert(true);
    setTimeout(() => setIsSavedAlert(false), 2500);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="tadabbur-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/55 dark:bg-black/80 backdrop-blur-sm animate-in fade-in duration-200"
    >
      <div
        ref={dialogCardRef}
        className="relative w-full max-w-2xl max-h-[90vh] bg-[#FBF7EE] dark:bg-[#10161f] border border-[#8A6418]/30 dark:border-[#D9B45A]/30 rounded-2xl shadow-2xl flex flex-col overflow-hidden"
      >

        {/* Header */}
        <div
          className={`p-4 sm:p-5 border-b border-[#E3D9C3] dark:border-slate-800 ${
            isEnglish ? 'bg-gradient-to-r' : 'bg-gradient-to-l'
          } from-[#EFE6D1] via-[#FBF7EE] to-[#F6EFDD] dark:from-[#142038] dark:via-[#10161f] dark:to-[#0c1118] flex items-center justify-between gap-2`}
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-[#1F3A6E]/10 dark:bg-[#1F3A6E]/50 border border-[#1F3A6E]/25 dark:border-[#648CD4]/40 flex items-center justify-center text-[#8A6418] dark:text-[#D9B45A] shrink-0">
              <Sparkles className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h3 id="tadabbur-modal-title" className="font-bold text-[#1B1A17] dark:text-[#F6EFDD] text-base sm:text-lg flex items-center gap-2 truncate tabular-nums">
                <span>{displaySurahTitle}</span>
                <span className="text-xs text-[#8A6418] dark:text-[#D9B45A] font-normal">
                  · {t('الآية', 'Ayah')} {formatLocalizedDigits(ayah.numberInSurah, lang)}
                </span>
              </h3>
              <p className="text-xs text-[#5E584E] dark:text-slate-400 truncate">
                {t('مساعد الفهم العميق والتدبر والتفاسير المعتمدة', 'Deep Reflection, Tadabbur & Classical Tafsir Companion')}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            {onPlayAyah && (
              <button
                type="button"
                onClick={() => {
                  if (isAudioPlaying && onPauseAudio) {
                    onPauseAudio();
                  } else {
                    onPlayAyah(ayah.numberInSurah);
                  }
                }}
                aria-label={isAudioPlaying ? t('إيقاف التلاوة', 'Pause recitation') : t('استماع للآية', 'Listen to Ayah')}
                title={isAudioPlaying ? t('إيقاف التلاوة', 'Pause recitation') : t('استماع للآية', 'Listen to Ayah')}
                className={`min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A] ${
                  isAudioPlaying
                    ? 'bg-[#D9B45A] text-[#1B1A17]'
                    : 'text-[#5E584E] dark:text-slate-300 hover:text-[#1F3A6E] dark:hover:text-[#D9B45A] hover:bg-[#EFE6D1] dark:hover:bg-slate-800'
                }`}
              >
                {isAudioPlaying ? <Pause className="w-5 h-5 fill-current" /> : <Volume2 className="w-5 h-5" />}
              </button>
            )}
            <button
              type="button"
              onClick={async () => {
                const textToCopy = formatAyahClipboardText({
                  ayahText: ayah.text,
                  surahTitle: displaySurahTitle,
                  ayahNumber: ayah.numberInSurah,
                  tafsirText: activeTab === 'tafsir' ? (editionTafsirText || ayah.tafsir) : undefined,
                  tafsirTitle: activeTab === 'tafsir' ? getTafsirEditionName(activeEditionMeta, lang) : undefined,
                  isEnglish,
                });
                const ok = await copyTextToClipboard(textToCopy);
                if (ok) {
                  setIsCopiedAyah(true);
                  setTimeout(() => setIsCopiedAyah(false), 2000);
                }
              }}
              aria-label={t('نسخ الآية', 'Copy Ayah')}
              title={activeTab === 'tafsir' ? t('نسخ الآية والتفسير', 'Copy Ayah & Tafsir') : t('نسخ الآية', 'Copy Ayah')}
              className={`min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A] ${
                isCopiedAyah
                  ? 'bg-emerald-600/15 text-emerald-700 dark:text-emerald-300'
                  : 'text-[#5E584E] dark:text-slate-300 hover:text-[#1F3A6E] dark:hover:text-[#D9B45A] hover:bg-[#EFE6D1] dark:hover:bg-slate-800'
              }`}
            >
              {isCopiedAyah ? <Check className="w-5 h-5" /> : <Copy className="w-5 h-5" />}
            </button>
            {onOpenShareModal && (
              <button
                type="button"
                onClick={() => onOpenShareModal(ayah)}
                aria-label={t('مشاركة كبطاقة', 'Share as Card')}
                title={t('مشاركة كبطاقة', 'Share as Card')}
                className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-[#5E584E] dark:text-slate-300 hover:text-[#1F3A6E] dark:hover:text-[#D9B45A] hover:bg-[#EFE6D1] dark:hover:bg-slate-800 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
              >
                <Share2 className="w-5 h-5" />
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label={t('إغلاق النافذة', 'Close modal')}
              className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-[#5E584E] dark:text-slate-300 hover:text-[#1B1A17] dark:hover:text-white hover:bg-[#EFE6D1] dark:hover:bg-slate-800 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Highlighted Ayah Banner */}
        <div className="p-4 sm:p-5 bg-[#F6EFDD] dark:bg-[#0b1018] border-b border-[#E3D9C3] dark:border-slate-800 text-center space-y-2.5">
          <p dir="rtl" lang="ar" className="font-quran text-xl sm:text-2xl text-[#1B1A17] dark:text-[#F6EFDD] leading-loose">
            ﴿ {ayah.text} ﴾
          </p>
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#5E584E] dark:text-slate-400">
            {onStepAyah ? (
              <button
                type="button"
                disabled={!canStepPrev}
                onClick={() => onStepAyah(-1)}
                className="min-h-[40px] px-3 py-1.5 rounded-xl bg-[#EFE6D1] dark:bg-slate-900 border border-[#D4C7AE] dark:border-slate-800 text-[#1B1A17] dark:text-slate-200 hover:border-[#8A6418] dark:hover:border-[#D9B45A] disabled:opacity-35 disabled:cursor-not-allowed font-bold flex items-center gap-1 cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
              >
                {isEnglish ? <ChevronLeft className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
                <span>{t('الآية السابقة', 'Prev Ayah')}</span>
              </button>
            ) : (
              <span />
            )}

            <div className="flex items-center justify-center gap-3 tabular-nums">
              <span>{t('الجزء', 'Juz')} {formatLocalizedDigits(ayah.juz, lang)}</span>
              <span aria-hidden="true">·</span>
              <span>{t('الصفحة', 'Page')} {formatLocalizedDigits(ayah.page, lang)}</span>
              <span aria-hidden="true">·</span>
              <span>{t('الحزب', 'Hizb')} {formatLocalizedDigits(Math.ceil(ayah.hizbQuarter / 4), lang)}</span>
            </div>

            {onStepAyah ? (
              <button
                type="button"
                disabled={!canStepNext}
                onClick={() => onStepAyah(1)}
                className="min-h-[40px] px-3 py-1.5 rounded-xl bg-[#EFE6D1] dark:bg-slate-900 border border-[#D4C7AE] dark:border-slate-800 text-[#1B1A17] dark:text-slate-200 hover:border-[#8A6418] dark:hover:border-[#D9B45A] disabled:opacity-35 disabled:cursor-not-allowed font-bold flex items-center gap-1 cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
              >
                <span>{t('الآية التالية', 'Next Ayah')}</span>
                {isEnglish ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
              </button>
            ) : (
              <span />
            )}
          </div>
        </div>

        {/* Tab Navigation */}
        <div
          role="tablist"
          aria-label={t('أقسام نافذة التدبر', 'Tadabbur study sections')}
          className="flex border-b border-[#E3D9C3] dark:border-slate-800 bg-[#EFE6D1]/70 dark:bg-slate-950/40 px-3 pt-2 gap-1 overflow-x-auto"
        >
          {[
            { id: 'tadabbur' as const, label: t('التدبر والعمل', 'Tadabbur & Action'), icon: Sparkles },
            { id: 'tafsir' as const, label: t('التفاسير المعتمدة', 'Classical Tafsir'), icon: BookOpen },
            { id: 'irab' as const, label: t('الغريب والقراءات', "Lexicon & Qira'at"), icon: Compass },
            { id: 'mutashabihat' as const, label: t('المتشابهات', 'Mutashabihat'), icon: Layers },
            { id: 'journal' as const, label: t('مفكرتي الخاصة', 'Personal Notes'), icon: PenLine },
          ].map((tab, idx, arr) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                ref={(el) => {
                  tabRefs.current[idx] = el;
                }}
                type="button"
                role="tab"
                id={`tadabbur-tab-${tab.id}`}
                aria-selected={isActive}
                aria-controls={`tadabbur-panel-${tab.id}`}
                tabIndex={isActive ? 0 : -1}
                onClick={() => setActiveTab(tab.id)}
                onKeyDown={(e) => {
                  let nextIdx: number | null = null;
                  if (e.key === 'ArrowRight') {
                    nextIdx = isEnglish ? (idx + 1) % arr.length : (idx - 1 + arr.length) % arr.length;
                  } else if (e.key === 'ArrowLeft') {
                    nextIdx = isEnglish ? (idx - 1 + arr.length) % arr.length : (idx + 1) % arr.length;
                  } else if (e.key === 'Home') {
                    nextIdx = 0;
                  } else if (e.key === 'End') {
                    nextIdx = arr.length - 1;
                  }
                  if (nextIdx !== null) {
                    e.preventDefault();
                    setActiveTab(arr[nextIdx].id);
                    tabRefs.current[nextIdx]?.focus();
                  }
                }}
                className={`min-h-[42px] flex items-center gap-2 py-2 px-3.5 text-xs sm:text-sm font-semibold rounded-t-xl transition-all whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A] ${
                  isActive
                    ? 'bg-[#FBF7EE] dark:bg-[#10161f] text-[#1F3A6E] dark:text-[#D9B45A] border-t-2 border-[#8A6418] dark:border-[#D9B45A] shadow-sm dark:shadow-lg'
                    : 'text-[#5E584E] dark:text-slate-400 hover:text-[#1B1A17] dark:hover:text-slate-200 hover:bg-[#FBF7EE]/60 dark:hover:bg-slate-900/50'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Tab Contents */}
        <div
          role="tabpanel"
          id={`tadabbur-panel-${activeTab}`}
          aria-labelledby={`tadabbur-tab-${activeTab}`}
          className="p-5 sm:p-6 overflow-y-auto flex-1 space-y-4"
        >
          {activeTab === 'tadabbur' && (
            <div className="space-y-4 animate-in fade-in duration-200">
              <div className="p-4 rounded-xl bg-gradient-to-br from-[#8A6418]/10 to-[#F6EFDD] dark:from-[#D9B45A]/10 dark:to-[#0b1018] border border-[#8A6418]/25 dark:border-[#D9B45A]/25">
                <div className="flex items-center gap-2 text-[#8A6418] dark:text-[#D9B45A] text-xs font-bold mb-2">
                  <Lightbulb className="w-4 h-4" />
                  <span>{t('سؤال التدبر واللمحة الإيمانية', 'Reflection Prompt & Heart Insight')}</span>
                </div>
                {ayah.reflectionQuestion ? (
                  <p dir="rtl" lang="ar" className="font-naskh text-[#1B1A17] dark:text-[#F6EFDD] text-[17px] leading-[1.85]">
                    {ayah.reflectionQuestion}
                  </p>
                ) : (
                  <p className={`${isEnglish ? 'text-sm leading-relaxed' : 'font-naskh text-[17px] leading-[1.85]'} text-[#1B1A17] dark:text-[#F6EFDD]`}>
                    {t(
                      'تأمل في دلالات هذه الآية الكريمة العظيمة: كيف تخاطب واقعك اليوم، وما الهداية القلبية التي تستنبطها من هذا البيان الإلهي؟',
                      'Pause to reflect on this noble verse: how does its guidance speak to your life today, and what spiritual lesson can your heart carry from it?'
                    )}
                  </p>
                )}
              </div>

              <div className="p-4 rounded-xl bg-gradient-to-br from-[#1F3A6E]/10 to-[#F6EFDD] dark:from-[#1F3A6E]/35 dark:to-[#0b1018] border border-[#1F3A6E]/25 dark:border-[#648CD4]/30">
                <div className="flex items-center gap-2 text-[#1F3A6E] dark:text-[#648CD4] text-xs font-bold mb-2">
                  <Sparkles className="w-4 h-4" />
                  <span>{t('الواجب العملي المعاش (كيف أطبق الآية اليوم؟)', 'Practical Step (How to Live This Ayah Today)')}</span>
                </div>
                {ayah.practicalAction ? (
                  <p dir="rtl" lang="ar" className="font-naskh text-[#1B1A17] dark:text-[#F6EFDD] text-[17px] leading-[1.85]">
                    {ayah.practicalAction}
                  </p>
                ) : (
                  <p className={`${isEnglish ? 'text-sm leading-relaxed' : 'font-naskh text-[17px] leading-[1.85]'} text-[#1B1A17] dark:text-[#F6EFDD]`}>
                    {t(
                      'اعمل بمقتضى التفسير الميسر للآية، وحوّل فهمك لها إلى نية صالحة أو خلق حميد تطبقه في تعاملك مع نفسك والناس اليوم.',
                      'Turn your understanding of this verse into a sincere intention, an act of worship, or a noble character trait to practice with yourself and others today.'
                    )}
                  </p>
                )}
              </div>

              {ayah.asbabNuzul && (
                <div className="p-4 rounded-xl bg-[#EFE6D1]/70 dark:bg-slate-950/80 border border-[#E3D9C3] dark:border-slate-800">
                  <span className="text-xs font-bold text-[#8A6418] dark:text-[#D9B45A] block mb-1">
                    {t('سبب النزول ومقصد السورة:', 'Occasion of Revelation & Surah Context:')}
                  </span>
                  <p dir="rtl" lang="ar" className="font-naskh text-[#2E2A24] dark:text-slate-200 text-base leading-[1.85]">
                    {ayah.asbabNuzul}
                  </p>
                </div>
              )}
            </div>
          )}

          {activeTab === 'tafsir' && (
            <div className="space-y-4 animate-in fade-in duration-200">
              <div className="flex flex-wrap gap-1.5 bg-[#EFE6D1] dark:bg-slate-950 p-1.5 rounded-xl border border-[#E3D9C3] dark:border-slate-800">
                {TAFSIR_EDITIONS.map((ed) => {
                  const isSel = selectedEdition === ed.id;
                  return (
                    <button
                      key={ed.id}
                      type="button"
                      aria-pressed={isSel}
                      onClick={() => setSelectedEdition(ed.id)}
                      className={`min-h-[40px] py-1.5 px-3 rounded-lg text-xs font-bold transition-all whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A] ${
                        isSel
                          ? 'bg-[#1F3A6E] text-[#FBF7EE] dark:text-[#F6EFDD] border border-[#2E5499] dark:border-[#648CD4]/50 shadow-sm'
                          : 'text-[#5E584E] dark:text-slate-400 hover:text-[#1B1A17] dark:hover:text-white hover:bg-[#FBF7EE] dark:hover:bg-slate-800'
                      }`}
                    >
                      {getTafsirEditionName(ed, lang)}
                    </button>
                  );
                })}
              </div>

              <div className="p-4 rounded-xl bg-[#F6EFDD] dark:bg-slate-950/70 border border-[#E3D9C3] dark:border-slate-800 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs pb-2 border-b border-[#E3D9C3] dark:border-slate-800/80">
                  <div className="flex items-center gap-2 text-[#8A6418] dark:text-[#D9B45A] font-bold">
                    <BookOpen className="w-4 h-4" />
                    <span>{getTafsirEditionName(activeEditionMeta, lang)}</span>
                  </div>
                  <span className="text-[11px] text-[#5E584E] dark:text-slate-400">
                    {getTafsirEditionDescription(activeEditionMeta, lang)}
                  </span>
                </div>

                {isLoadingTafsir ? (
                  <div className="py-8 flex items-center justify-center gap-2 text-xs text-[#5E584E] dark:text-slate-300">
                    <Loader2 className="w-4 h-4 animate-spin text-[#8A6418] dark:text-[#D9B45A]" />
                    <span>
                      {t(
                        `جارٍ جلب ${getTafsirEditionName(activeEditionMeta, lang)}...`,
                        `Fetching ${getTafsirEditionName(activeEditionMeta, lang)}...`
                      )}
                    </span>
                  </div>
                ) : tafsirError ? (
                  <p className="text-xs text-rose-700 dark:text-rose-300 py-3">{tafsirError}</p>
                ) : (
                  <p dir="rtl" lang="ar" className="font-naskh text-[#1B1A17] dark:text-[#F6EFDD]/95 text-[17px] leading-[1.9] pt-1 text-right">
                    {editionTafsirText || ayah.tafsir}
                  </p>
                )}
              </div>
            </div>
          )}

          {activeTab === 'irab' && (
            <div className="space-y-4 animate-in fade-in duration-200">
              {/* 1. Arabic Syntax Note */}
              <div className="p-4 rounded-xl bg-[#F6EFDD] dark:bg-slate-950/70 border border-[#E3D9C3] dark:border-slate-800">
                <div className="flex items-center gap-2 text-[#1F3A6E] dark:text-[#648CD4] text-xs font-bold mb-2">
                  <Compass className="w-4 h-4" />
                  <span>{t('اللمحة النحوية والإعراب', 'Arabic Syntax & Linguistic Note')}</span>
                </div>
                {ayah.irabHint ? (
                  <p dir="rtl" lang="ar" className="font-naskh text-[#1B1A17] dark:text-[#F6EFDD]/95 text-[17px] leading-[1.85]">
                    {ayah.irabHint}
                  </p>
                ) : (
                  <p className={`${isEnglish ? 'text-sm leading-relaxed' : 'font-naskh text-[17px] leading-[1.85]'} text-[#1B1A17] dark:text-[#F6EFDD]/95`}>
                    {t(
                      'الإعراب التفصيلي لكلمات الآية الكريمة يتكامل مع جدول المفردات ومقارنة الروايات أدناه، ومع التفسير الميسر لاستجلاء وجوه المعنى والبيان.',
                      'Explore word-by-word meanings, audio pronunciation, and narration comparisons below alongside classical Tafsir to examine exact phrasing and syntax.'
                    )}
                  </p>
                )}
              </div>

              {/* 2. Word-by-Word Pronunciation & Meanings */}
              <div className="p-4 rounded-xl bg-[#F6EFDD] dark:bg-slate-950/70 border border-[#E3D9C3] dark:border-slate-800 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[#E3D9C3] dark:border-slate-800/80">
                  <div className="flex items-center gap-2 text-[#8A6418] dark:text-[#D9B45A] text-xs font-bold">
                    <Languages className="w-4 h-4 shrink-0" />
                    <span>{t('الكلمات ونطقها ومعانيها', 'Word-by-Word Pronunciation & Meanings')}</span>
                  </div>
                  <span className="text-[11px] text-[#5E584E] dark:text-slate-400">
                    {t('اضغط على أي كلمة لسماع نطقها', 'Tap any word to hear pronunciation')}
                  </span>
                </div>

                {isLoadingWords ? (
                  <div className="py-6 flex items-center justify-center gap-2 text-xs text-[#5E584E] dark:text-slate-300">
                    <Loader2 className="w-4 h-4 animate-spin text-[#8A6418] dark:text-[#D9B45A]" />
                    <span>{t('جارٍ تحليل كلمات الآية…', 'Loading word breakdown…')}</span>
                  </div>
                ) : wordsError ? (
                  <p className="text-xs text-rose-700 dark:text-rose-300 py-2">{wordsError}</p>
                ) : wordMeanings.length === 0 ? (
                  <p className="text-xs text-[#5E584E] dark:text-slate-400 py-2">
                    {t('لا تتوفر بيانات تفصيلية لهذه الآية حالياً.', 'No word-by-word breakdown available for this Ayah.')}
                  </p>
                ) : (
                  <div dir="rtl" className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {wordMeanings.map((word) => {
                      const isPlayingWord = playingWordPos === word.position;
                      return (
                        <button
                          key={word.position}
                          type="button"
                          onClick={() => handleToggleWordAudio(word)}
                          disabled={!word.audioUrl}
                          aria-label={t(
                            `استماع لنطق كلمة ${word.textUthmani}`,
                            `Listen to word ${word.transliteration || word.textUthmani}`
                          )}
                          className={`min-h-[68px] p-2.5 rounded-xl border text-center transition-all flex flex-col items-center justify-center gap-1 cursor-pointer disabled:cursor-default focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A] ${
                            isPlayingWord
                              ? 'bg-[#1F3A6E] border-[#D9B45A] text-[#FBF7EE] shadow-md'
                              : 'bg-[#FBF7EE] dark:bg-[#10161f] border-[#D4C7AE] dark:border-slate-800 hover:border-[#8A6418] dark:hover:border-[#D9B45A]/60 text-[#1B1A17] dark:text-[#F6EFDD]'
                          }`}
                        >
                          <div className="flex items-center justify-center gap-1.5 w-full">
                            <span lang="ar" className="font-quran text-lg sm:text-xl leading-snug">
                              {word.textUthmani}
                            </span>
                            {word.audioUrl && (
                              <Volume2
                                className={`w-3.5 h-3.5 shrink-0 ${
                                  isPlayingWord ? 'text-[#D9B45A]' : 'text-[#8A6418]/75 dark:text-[#D9B45A]/75'
                                }`}
                              />
                            )}
                          </div>
                          {word.transliteration && (
                            <span
                              dir="ltr"
                              className={`text-[10px] font-mono leading-tight ${
                                isPlayingWord ? 'text-[#E9E3D3]/90' : 'text-[#5E584E] dark:text-slate-400'
                              }`}
                            >
                              {word.transliteration}
                            </span>
                          )}
                          {word.meaningEn && (
                            <span
                              dir="ltr"
                              className={`text-[11px] font-medium leading-snug ${
                                isPlayingWord ? 'text-[#F6EFDD]' : 'text-[#1F3A6E] dark:text-[#93B4EC]'
                              }`}
                            >
                              {word.meaningEn}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* 3. Live Riwayah Comparison */}
              <div className="p-4 rounded-xl bg-[#F6EFDD] dark:bg-slate-950/70 border border-[#E3D9C3] dark:border-slate-800 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[#E3D9C3] dark:border-slate-800/80">
                  <div className="flex items-center gap-2 text-[#1F3A6E] dark:text-[#648CD4] text-xs font-bold">
                    <GitCompare className="w-4 h-4 shrink-0" />
                    <span>{t('مقارنة القراءات والروايات', "Compare Qira'at & Narrations")}</span>
                  </div>
                  <span className="text-[11px] text-[#5E584E] dark:text-slate-400">
                    {t(
                      `الأساس: ${baseRiwayahMeta.shortAr}`,
                      `Base: ${baseRiwayahMeta.shortEn}`
                    )}
                  </span>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {compareOptions.map((option) => {
                    const isSelected = compareRiwayah === option.id;
                    return (
                      <button
                        key={option.id}
                        type="button"
                        aria-pressed={isSelected}
                        onClick={() => setCompareRiwayah(option.id)}
                        className={`min-h-[40px] px-3 py-1 rounded-lg border text-xs font-bold transition-colors whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A] ${
                          isSelected
                            ? 'bg-[#1F3A6E] border-[#2E5499] dark:border-[#648CD4]/60 text-[#FBF7EE] shadow-sm'
                            : 'bg-[#FBF7EE] dark:bg-[#10161f] border-[#D4C7AE] dark:border-slate-800 text-[#5E584E] dark:text-slate-300 hover:border-[#8A6418] dark:hover:border-[#D9B45A]/60'
                        }`}
                      >
                        {lang === 'ar' ? option.nameAr : option.nameEn}
                      </button>
                    );
                  })}
                </div>

                <div className="flex flex-wrap items-center gap-3 text-[11px] text-[#5E584E] dark:text-slate-400">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-sm bg-[#1F3A6E]/25 border border-[#1F3A6E]/50 dark:bg-[#648CD4]/25 dark:border-[#648CD4]/60" />
                    <span>{t('اختلاف تشكيل / ضبط', 'Diacritic difference')}</span>
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-sm bg-[#D9B45A]/35 border border-[#8A6418]/60 dark:border-[#D9B45A]/70" />
                    <span>{t('اختلاف رسم / لفظ قراءة', 'Script or lexical variant')}</span>
                  </span>
                </div>

                {isLoadingCompare ? (
                  <div className="py-5 flex items-center justify-center gap-2 text-xs text-[#5E584E] dark:text-slate-300">
                    <Loader2 className="w-4 h-4 animate-spin text-[#8A6418] dark:text-[#D9B45A]" />
                    <span>
                      {t(
                        `جارٍ جلب الآية برواية ${compareRiwayahMeta.shortAr}…`,
                        `Loading ${compareRiwayahMeta.shortEn} text…`
                      )}
                    </span>
                  </div>
                ) : compareError ? (
                  <p className="text-xs text-rose-700 dark:text-rose-300 py-2">{compareError}</p>
                ) : comparedTokens.length > 0 ? (
                  <div className="p-3.5 rounded-xl bg-[#FBF7EE] dark:bg-[#10161f] border border-[#E3D9C3] dark:border-slate-800 space-y-2">
                    <div className="text-[11px] font-bold text-[#8A6418] dark:text-[#D9B45A]">
                      {lang === 'ar' ? compareRiwayahMeta.nameAr : compareRiwayahMeta.nameEn}
                    </div>
                    <p
                      dir="rtl"
                      lang="ar"
                      className="font-quran text-xl sm:text-2xl leading-loose text-right text-[#1B1A17] dark:text-[#F6EFDD]"
                    >
                      {comparedTokens.map((token, idx) => (
                        <React.Fragment key={`${token.word}-${idx}`}>
                          {idx > 0 && ' '}
                          {token.diff === 'variant' ? (
                            <mark className="px-1.5 py-0.5 rounded-lg bg-[#D9B45A]/28 dark:bg-[#D9B45A]/22 text-inherit border-b-2 border-[#8A6418] dark:border-[#D9B45A]">
                              {token.word}
                            </mark>
                          ) : token.diff === 'harakat' ? (
                            <span className="px-1 py-0.5 rounded-md bg-[#1F3A6E]/10 dark:bg-[#648CD4]/18 border-b border-dashed border-[#1F3A6E]/60 dark:border-[#648CD4]/70">
                              {token.word}
                            </span>
                          ) : (
                            <span>{token.word}</span>
                          )}
                        </React.Fragment>
                      ))}
                    </p>
                    <p className="text-[11px] text-[#5E584E] dark:text-slate-400">
                      {t(
                        `مقارنةً برواية ${baseRiwayahMeta.shortAr} المعروضة أعلاه`,
                        `Compared against ${baseRiwayahMeta.shortEn} displayed above`
                      )}
                    </p>
                  </div>
                ) : null}
              </div>
            </div>
          )}

          {activeTab === 'mutashabihat' && (
            <div className="space-y-4 animate-in fade-in duration-200">
              <div className="p-4 rounded-xl bg-[#F6EFDD] dark:bg-slate-950/70 border border-[#E3D9C3] dark:border-slate-800 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-[#1F3A6E] dark:text-[#648CD4] text-xs font-bold">
                    <Layers className="w-4 h-4 shrink-0" />
                    <span>{t('كاشف متشابهات القرآن للحفّاظ', "Hifz Mutashabihat Explorer")}</span>
                  </div>
                  <span className="text-[11px] text-[#5E584E] dark:text-slate-400 tabular-nums">
                    {t(
                      `نطاق الفحص المحلي: ${formatLocalizedDigits(mutashabihatPoolCount, lang)} سورة`,
                      `Local pool: ${mutashabihatPoolCount} Surahs`
                    )}
                  </span>
                </div>

                {mutashabihatTopic ? (
                  <p className="text-xs font-semibold text-[#8A6418] dark:text-[#D9B45A]">
                    {t(
                      `موضوع التّشابه: ${mutashabihatTopic.ar}`,
                      `Cluster topic: ${mutashabihatTopic.en}`
                    )}
                  </p>
                ) : (
                  <p className="text-xs text-[#5E584E] dark:text-slate-400 leading-relaxed">
                    {t(
                      'تظهر هنا الآيات القريبة في اللفظ لتمييز الفروق الدقيقة أثناء الحفظ. نزّل المصحف الكامل من قسم السجل لتوسيع المطابقة الآلية عبر ١١٤ سورة.',
                      'Inspect verbally similar verses side-by-side with word-difference highlights. Download the full Mus’haf in Reading Log to match across all 114 Surahs offline.'
                    )}
                  </p>
                )}
              </div>

              {isLoadingMutashabihat ? (
                <div className="py-8 flex items-center justify-center gap-2 text-xs text-[#5E584E] dark:text-slate-300">
                  <Loader2 className="w-4 h-4 animate-spin text-[#8A6418] dark:text-[#D9B45A]" />
                  <span>{t('جارٍ فحص المتشابهات القرآنية…', 'Scanning similar verses…')}</span>
                </div>
              ) : mutashabihatMatches.length === 0 ? (
                <div className="p-5 rounded-xl bg-[#F6EFDD] dark:bg-slate-950/70 border border-[#E3D9C3] dark:border-slate-800 text-center space-y-2">
                  <p className="text-xs font-semibold text-[#1B1A17] dark:text-[#F6EFDD]">
                    {t(
                      'لم تُرصد آيات متشابهة مطابقة في السور المحفوظة حالياً.',
                      'No closely similar verses found in the currently cached Surahs.'
                    )}
                  </p>
                  <p className="text-[11px] text-[#5E584E] dark:text-slate-400">
                    {t(
                      'يمكنك تنزيل المصحف الكامل من قسم «السجل» لتشمل المطابقة الفورية جميع سور القرآن دون اتصال.',
                      'Download the complete Mus’haf from the Reading Log tab to compare against every Surah offline.'
                    )}
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {mutashabihatMatches.map((match) => {
                    const matchMeta = SURAHS_LIST[match.surahNumber - 1];
                    const matchTitle = matchMeta
                      ? isEnglish
                        ? `Surah ${getSurahDisplayName(matchMeta, 'en')}`
                        : `سورة ${matchMeta.name}`
                      : t(`سورة ${match.surahName}`, `Surah ${match.surahName}`);
                    const diffTokens = match.text ? alignWordDifferences(ayah.text, match.text) : [];
                    const simPercent = Math.round(match.similarity * 100);

                    return (
                      <div
                        key={`${match.surahNumber}:${match.ayahNumber}`}
                        className="p-4 rounded-xl bg-[#F6EFDD] dark:bg-slate-950/70 border border-[#E3D9C3] dark:border-slate-800 space-y-2.5"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[#E3D9C3] dark:border-slate-800/80">
                          <div className="flex flex-wrap items-center gap-2 text-xs font-bold text-[#1B1A17] dark:text-[#F6EFDD] tabular-nums">
                            <span>{matchTitle}</span>
                            <span className="text-[#8A6418] dark:text-[#D9B45A]">
                              · {t('الآية', 'Ayah')} {formatLocalizedDigits(match.ayahNumber, lang)}
                            </span>
                            <span className="text-[11px] font-medium text-[#5E584E] dark:text-slate-400">
                              ·{' '}
                              {match.source === 'curated'
                                ? t('متشابه موثّق للحفظ', 'Verified Hifz pair')
                                : t(
                                    `تشابه لفظي ${formatLocalizedDigits(simPercent, lang)}٪`,
                                    `${simPercent}% lexical match`
                                  )}
                            </span>
                          </div>

                          {onNavigateToAyah && (
                            <button
                              type="button"
                              onClick={() => onNavigateToAyah(match.surahNumber, match.ayahNumber)}
                              className="min-h-[40px] px-3 py-1 rounded-lg bg-[#1F3A6E] hover:bg-[#2E5499] text-[#F6EFDD] text-xs font-bold flex items-center gap-1 cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
                            >
                              <span>{t('فتح في المصحف', "Open in Mus'haf")}</span>
                              <ArrowUpRight className="w-3.5 h-3.5 text-[#D9B45A]" />
                            </button>
                          )}
                        </div>

                        {diffTokens.length > 0 ? (
                          <p
                            dir="rtl"
                            lang="ar"
                            className="font-quran text-xl leading-loose text-right text-[#1B1A17] dark:text-[#F6EFDD]"
                          >
                            {diffTokens.map((tok, idx) => (
                              <React.Fragment key={`${tok.word}-${idx}`}>
                                {idx > 0 && ' '}
                                {tok.diff === 'variant' ? (
                                  <mark className="px-1.5 py-0.5 rounded-lg bg-[#D9B45A]/30 dark:bg-[#D9B45A]/22 text-inherit border-b-2 border-[#8A6418] dark:border-[#D9B45A]">
                                    {tok.word}
                                  </mark>
                                ) : tok.diff === 'harakat' ? (
                                  <span className="px-1 py-0.5 rounded-md bg-[#1F3A6E]/10 dark:bg-[#648CD4]/18 border-b border-dashed border-[#1F3A6E]/60 dark:border-[#648CD4]/70">
                                    {tok.word}
                                  </span>
                                ) : (
                                  <span>{tok.word}</span>
                                )}
                              </React.Fragment>
                            ))}
                          </p>
                        ) : (
                          <p className="text-xs text-[#5E584E] dark:text-slate-400">
                            {t(
                              'اضغط «فتح في المصحف» للانتقال المباشر وعرض هذه الآية.',
                              'Click “Open in Mus’haf” to jump directly to this verse.'
                            )}
                          </p>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {activeTab === 'journal' && (
            <div className="space-y-4 animate-in fade-in duration-200">
              <div>
                <label htmlFor="tadabbur-journal-input" className="block text-xs font-semibold text-[#5E584E] dark:text-slate-300 mb-2">
                  {t(
                    'خواطري وتأملاتي الخاصة حول هذه الآية (محفوظة محلياً في متصفحك):',
                    'My personal reflections on this Ayah (saved locally in your browser):'
                  )}
                </label>
                <textarea
                  id="tadabbur-journal-input"
                  rows={5}
                  value={journalInput}
                  onChange={(e) => setJournalInput(e.target.value)}
                  onKeyDown={(e) => {
                    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
                      e.preventDefault();
                      handleSaveNote();
                    }
                  }}
                  placeholder={t(
                    'سجل هنا ما لامس قلبك من معانٍ، موقفاً حياتياً ذكرتك به الآية، أو عهداً تقطعه على نفسك...',
                    'Write what touched your heart, a real-life reminder, or a promise you wish to keep...'
                  )}
                  className={`${isEnglish ? 'text-sm leading-relaxed' : 'font-naskh text-base leading-[1.8]'} w-full p-3.5 rounded-xl bg-[#F6EFDD] dark:bg-slate-950 border border-[#D4C7AE] dark:border-slate-700 focus:border-[#8A6418] dark:focus:border-[#D9B45A] focus:ring-1 focus:ring-[#8A6418] dark:focus:ring-[#D9B45A] text-[#1B1A17] dark:text-[#F6EFDD] placeholder:text-[#8E8677] dark:placeholder:text-slate-500 resize-none outline-none`}
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={handleSaveNote}
                    className="min-h-[42px] py-2.5 px-5 bg-[#1F3A6E] hover:bg-[#2E5499] border border-[#2E5499] dark:border-[#648CD4]/40 text-[#FBF7EE] dark:text-[#F6EFDD] rounded-xl text-xs sm:text-sm font-bold flex items-center gap-2 shadow-md transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
                  >
                    <PenLine className="w-4 h-4 text-[#D9B45A]" />
                    <span>{t('حفظ في مفكرتي', 'Save to Journal')}</span>
                  </button>
                  <span className="text-[11px] text-[#5E584E] dark:text-slate-400">
                    {t('Ctrl+Enter للحفظ السريع', 'Ctrl+Enter to quick save')}
                  </span>
                </div>

                <div aria-live="polite">
                  {isSavedAlert && (
                    <span className="text-xs text-emerald-700 dark:text-emerald-400 font-semibold flex items-center gap-1">
                      <Check className="w-4 h-4" />
                      {t('تم الحفظ بنجاح في المفكرة', 'Saved successfully to your journal')}
                    </span>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="p-3 sm:p-4 border-t border-[#E3D9C3] dark:border-slate-800 bg-[#EFE6D1]/70 dark:bg-slate-950/90 flex flex-wrap items-center justify-between gap-2 text-xs text-[#5E584E] dark:text-slate-400">
          <span>{t('بيان · مصحف وقف لوجه الله تعالى', "Bayan · Charitable Digital Mus'haf")}</span>
          <div className="flex items-center gap-2">
            {onMemorizeAyah && (
              <button
                type="button"
                onClick={() => onMemorizeAyah(surahNumber, ayah.numberInSurah)}
                className="min-h-[40px] px-3.5 py-1.5 rounded-lg bg-[#1F3A6E] hover:bg-[#2E5499] text-[#F6EFDD] font-bold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
              >
                <Brain className="w-3.5 h-3.5 text-[#D9B45A]" />
                <span>{t('حفظ الآية', 'Memorize')}</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="min-h-[40px] px-4 py-1.5 rounded-lg bg-[#FBF7EE] dark:bg-slate-800 hover:bg-[#E3D9C3] dark:hover:bg-slate-700 border border-[#D4C7AE] dark:border-transparent text-[#1B1A17] dark:text-[#F6EFDD] font-medium transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
            >
              {t('إغلاق', 'Close')}
            </button>
          </div>
        </div>

      </div>
    </div>
  );
};
