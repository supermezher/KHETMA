import React, { useMemo, useRef, useState } from 'react';
import {
  MOOD_CATEGORIES,
  MoodVerse,
  MoodVerseCategory,
  getMoodCategoryDescription,
  getMoodCategoryTitle,
  getMoodVerseReflection,
  getMoodVerseTafsirHint,
} from '../data/moodVerses';
import { SURAHS_LIST, getSurahFullTitle } from '../data/quranMetadata';
import { formatLocalizedDigits, useLanguage } from '../utils/i18n';
import { copyTextToClipboard, formatAyahClipboardText } from '../utils/phase2Helpers';
import {
  buildMoodVerseKey,
  MoodSearchMatch,
  pickRandomMoodVerse,
  searchMoodVerses,
} from '../utils/phase7Helpers';
import {
  HeartHandshake,
  ShieldAlert,
  Activity,
  Sparkles,
  Sun,
  BookOpen,
  Volume2,
  Pause,
  Share2,
  Copy,
  Check,
  Search,
  X,
  Shuffle,
  Lightbulb,
  Brain,
} from 'lucide-react';

interface MoodVersesExplorerProps {
  onNavigateToAyah: (surahNumber: number, ayahNumber: number) => void;
  onPlayAyahAudio?: (surahNumber: number, ayahNumber: number) => void;
  onPauseAudio?: () => void;
  activeAudioSurahNumber?: number;
  activeAudioAyahNumber?: number;
  isPlayingAudio?: boolean;
  onShareVerse?: (payload: {
    surahNumber: number;
    surahName: string;
    arabicText: string;
    ayahNumber: number;
    reflectionText: string;
  }) => void;
  onOpenTadabbur?: (verse: MoodVerse) => void;
  onMemorizeAyah?: (surahNumber: number, ayahNumber: number) => void;
}

export const MoodVersesExplorer: React.FC<MoodVersesExplorerProps> = ({
  onNavigateToAyah,
  onPlayAyahAudio,
  onPauseAudio,
  activeAudioSurahNumber,
  activeAudioAyahNumber,
  isPlayingAudio = false,
  onShareVerse,
  onOpenTadabbur,
  onMemorizeAyah,
}) => {
  const { lang, isEnglish, t } = useLanguage();
  const [selectedCategory, setSelectedCategory] = useState<MoodVerseCategory>(MOOD_CATEGORIES[0]);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [spotlightMatch, setSpotlightMatch] = useState<MoodSearchMatch | null>(null);
  const [copiedVerseKey, setCopiedVerseKey] = useState<string | null>(null);
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);

  const trimmedQuery = searchQuery.trim();
  const searchResults = useMemo(
    () => (trimmedQuery ? searchMoodVerses(MOOD_CATEGORIES, trimmedQuery) : []),
    [trimmedQuery]
  );

  const displayedEntries: MoodSearchMatch[] = useMemo(() => {
    if (trimmedQuery) {
      return searchResults;
    }
    return selectedCategory.verses.map((verse, idx) => ({
      category: selectedCategory,
      verse,
      key: buildMoodVerseKey(selectedCategory.id, verse.surahNumber, verse.ayahNumber, idx),
    }));
  }, [trimmedQuery, searchResults, selectedCategory]);

  const handlePickComfortVerse = () => {
    const next = pickRandomMoodVerse(MOOD_CATEGORIES, spotlightMatch?.key);
    if (next) {
      setSpotlightMatch(next);
    }
  };

  const handleTabKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>, idx: number) => {
    const total = MOOD_CATEGORIES.length;
    let nextIdx: number | null = null;
    if (e.key === 'ArrowRight') {
      nextIdx = isEnglish ? (idx + 1) % total : (idx - 1 + total) % total;
    } else if (e.key === 'ArrowLeft') {
      nextIdx = isEnglish ? (idx - 1 + total) % total : (idx + 1) % total;
    } else if (e.key === 'Home') {
      nextIdx = 0;
    } else if (e.key === 'End') {
      nextIdx = total - 1;
    }
    if (nextIdx !== null) {
      e.preventDefault();
      setSelectedCategory(MOOD_CATEGORIES[nextIdx]);
      tabRefs.current[nextIdx]?.focus();
    }
  };

  const getIcon = (iconName: string) => {
    switch (iconName) {
      case 'HeartHandshake':
        return <HeartHandshake className="w-5 h-5" />;
      case 'ShieldAlert':
        return <ShieldAlert className="w-5 h-5" />;
      case 'Activity':
        return <Activity className="w-5 h-5" />;
      case 'Sparkles':
        return <Sparkles className="w-5 h-5" />;
      default:
        return <Sun className="w-5 h-5" />;
    }
  };

  const renderVerseCard = (
    entry: MoodSearchMatch,
    options?: { isSpotlight?: boolean }
  ) => {
    const { category, verse: v, key: verseKey } = entry;
    const surahMeta = SURAHS_LIST[v.surahNumber - 1];
    const surahTitle = surahMeta
      ? getSurahFullTitle(surahMeta, lang)
      : t(`سورة ${v.surahName}`, `Surah ${v.surahName}`);
    const isCopied = copiedVerseKey === verseKey;
    const isThisPlaying =
      isPlayingAudio &&
      activeAudioSurahNumber === v.surahNumber &&
      activeAudioAyahNumber === v.ayahNumber;
    const reflectionText = getMoodVerseReflection(v, lang);

    return (
      <div
        key={options?.isSpotlight ? `spotlight-${verseKey}` : verseKey}
        className={`p-5 sm:p-6 rounded-2xl border shadow-lg space-y-4 transition-colors ${
          options?.isSpotlight
            ? 'bg-[#FBF7EE] dark:bg-[#142038] border-[#8A6418]/45 dark:border-[#D9B45A]/45'
            : 'bg-white dark:bg-[#131c28] border-[#D9B45A]/25 dark:border-slate-800'
        }`}
      >
        {/* Header with clean unboxed Surah metadata & quick actions */}
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-[#D9B45A]/15 dark:border-slate-800">
          <div className="text-xs font-bold text-[#8A6418] dark:text-[#D9B45A] tabular-nums flex flex-wrap items-center gap-1.5">
            {options?.isSpotlight && (
              <>
                <span className="text-[#1F3A6E] dark:text-[#F6EFDD]">
                  {t('آية طمأنينة مختارة', 'Comfort Spotlight')}
                </span>
                <span aria-hidden="true">·</span>
              </>
            )}
            <span>{surahTitle}</span>
            <span aria-hidden="true">·</span>
            <span>
              {t('الآية', 'Ayah')} {formatLocalizedDigits(v.ayahNumber, lang)}
            </span>
            {(trimmedQuery || options?.isSpotlight) && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-[#5C5549] dark:text-slate-300 font-semibold">
                  {getMoodCategoryTitle(category, lang)}
                </span>
              </>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {onPlayAyahAudio && (
              <button
                type="button"
                onClick={() => {
                  if (isThisPlaying && onPauseAudio) {
                    onPauseAudio();
                  } else {
                    onPlayAyahAudio(v.surahNumber, v.ayahNumber);
                  }
                }}
                className={`min-h-[40px] py-1.5 px-3 rounded-xl border text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A] ${
                  isThisPlaying
                    ? 'bg-[#D9B45A] border-[#8A6418] text-[#1B1A17] font-bold'
                    : 'bg-[#F6EFDD] dark:bg-slate-900 hover:bg-[#EFE6D1] dark:hover:bg-slate-800 border-[#D9B45A]/30 dark:border-slate-700 text-[#1B1A17] dark:text-[#F6EFDD]'
                }`}
              >
                {isThisPlaying ? (
                  <>
                    <Pause className="w-3.5 h-3.5 fill-current" />
                    <span>{t('إيقاف', 'Pause')}</span>
                  </>
                ) : (
                  <>
                    <Volume2 className="w-3.5 h-3.5 text-[#8A6418] dark:text-[#D9B45A]" />
                    <span>{t('استماع', 'Listen')}</span>
                  </>
                )}
              </button>
            )}

            <button
              type="button"
              onClick={async () => {
                const text = formatAyahClipboardText({
                  ayahText: v.arabicText,
                  surahTitle,
                  ayahNumber: v.ayahNumber,
                  tafsirText: reflectionText,
                  tafsirTitle: t('لمسة بلسم لقلبك', 'Reflection for Your Heart'),
                  isEnglish,
                });
                const ok = await copyTextToClipboard(text);
                if (ok) {
                  setCopiedVerseKey(verseKey);
                  setTimeout(() => {
                    setCopiedVerseKey((prev) => (prev === verseKey ? null : prev));
                  }, 2000);
                }
              }}
              className={`min-h-[40px] py-1.5 px-3 rounded-xl border text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A] ${
                isCopied
                  ? 'bg-emerald-600/15 border-emerald-600/50 text-emerald-700 dark:text-emerald-300'
                  : 'bg-[#F6EFDD] dark:bg-slate-900 hover:bg-[#EFE6D1] dark:hover:bg-slate-800 border-[#D9B45A]/30 dark:border-slate-700 text-[#1B1A17] dark:text-[#F6EFDD]'
              }`}
            >
              {isCopied ? (
                <Check className="w-3.5 h-3.5" />
              ) : (
                <Copy className="w-3.5 h-3.5 text-[#8A6418] dark:text-[#D9B45A]" />
              )}
              <span>{isCopied ? t('تم النسخ', 'Copied') : t('نسخ', 'Copy')}</span>
            </button>

            {onOpenTadabbur && (
              <button
                type="button"
                onClick={() => onOpenTadabbur(v)}
                className="min-h-[40px] py-1.5 px-3 rounded-xl bg-[#F6EFDD] dark:bg-slate-900 hover:bg-[#EFE6D1] dark:hover:bg-slate-800 border border-[#D9B45A]/30 dark:border-slate-700 text-[#1B1A17] dark:text-[#F6EFDD] text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
              >
                <Lightbulb className="w-3.5 h-3.5 text-[#8A6418] dark:text-[#D9B45A]" />
                <span>{t('التدبر', 'Tadabbur')}</span>
              </button>
            )}

            {onMemorizeAyah && (
              <button
                type="button"
                onClick={() => onMemorizeAyah(v.surahNumber, v.ayahNumber)}
                className="min-h-[40px] py-1.5 px-3 rounded-xl bg-[#F6EFDD] dark:bg-slate-900 hover:bg-[#EFE6D1] dark:hover:bg-slate-800 border border-[#D9B45A]/30 dark:border-slate-700 text-[#1B1A17] dark:text-[#F6EFDD] text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
              >
                <Brain className="w-3.5 h-3.5 text-[#8A6418] dark:text-[#D9B45A]" />
                <span>{t('حفظ', 'Memorize')}</span>
              </button>
            )}

            {onShareVerse && (
              <button
                type="button"
                onClick={() =>
                  onShareVerse({
                    surahNumber: v.surahNumber,
                    surahName: v.surahName,
                    arabicText: v.arabicText,
                    ayahNumber: v.ayahNumber,
                    reflectionText,
                  })
                }
                className="min-h-[40px] py-1.5 px-3 rounded-xl bg-[#F6EFDD] dark:bg-slate-900 hover:bg-[#EFE6D1] dark:hover:bg-slate-800 border border-[#D9B45A]/30 dark:border-slate-700 text-[#1B1A17] dark:text-[#F6EFDD] text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
              >
                <Share2 className="w-3.5 h-3.5 text-[#8A6418] dark:text-[#D9B45A]" />
                <span>{t('بطاقة', 'Share')}</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => onNavigateToAyah(v.surahNumber, v.ayahNumber)}
              className="min-h-[40px] py-1.5 px-3 rounded-xl bg-[#1F3A6E] hover:bg-[#2E5499] border border-[#648CD4]/40 text-[#F6EFDD] text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
            >
              <BookOpen className="w-3.5 h-3.5 text-[#D9B45A]" />
              <span>{t('فتح في المصحف', "Open in Mus'haf")}</span>
            </button>

            {options?.isSpotlight && (
              <button
                type="button"
                onClick={() => setSpotlightMatch(null)}
                aria-label={t('إخفاء الآية المختارة', 'Dismiss comfort pick')}
                title={t('إخفاء الآية المختارة', 'Dismiss comfort pick')}
                className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-[#5C5549] dark:text-slate-300 hover:text-[#1B1A17] dark:hover:text-white hover:bg-[#EFE6D1] dark:hover:bg-slate-800 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        {/* Quran Ayah Text */}
        <div className="p-4 rounded-xl bg-[#FBF7EE] dark:bg-[#0b1018] border border-[#D9B45A]/20 dark:border-slate-800/80 text-center">
          <p
            dir="rtl"
            lang="ar"
            className="font-quran text-2xl sm:text-3xl text-[#1B1A17] dark:text-[#F6EFDD] leading-loose"
          >
            {v.arabicText}
          </p>
        </div>

        {/* Tafsir & Reflection */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
          <div className="p-3.5 rounded-xl bg-[#F6EFDD]/70 dark:bg-[#0b1018]/70 border border-[#D9B45A]/15 dark:border-slate-800">
            <strong className="text-[#5C5549] dark:text-slate-400 block mb-1">
              {t('دلالة التفسير:', 'Tafsir Insight:')}
            </strong>
            <p className="text-[#1B1A17] dark:text-slate-200 leading-relaxed">
              {getMoodVerseTafsirHint(v, lang)}
            </p>
          </div>
          <div className="p-3.5 rounded-xl bg-[#1F3A6E]/5 dark:bg-[#1F3A6E]/25 border border-[#1F3A6E]/20 dark:border-[#648CD4]/30">
            <strong className="text-[#1F3A6E] dark:text-[#D9B45A] block mb-1">
              {t('لمسة بلسم لقلبك:', 'Reflection for Your Heart:')}
            </strong>
            <p className="text-[#1B1A17] dark:text-[#F6EFDD] leading-relaxed">
              {reflectionText}
            </p>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-6">
      {/* Intro Header */}
      <div
        className={`p-5 sm:p-6 rounded-2xl ${
          isEnglish ? 'bg-gradient-to-r' : 'bg-gradient-to-l'
        } from-[#EFE6D1] via-[#FBF7EE] to-white dark:from-[#142038] dark:via-[#10161f] dark:to-[#10161f] border border-[#D9B45A]/30 shadow-xl space-y-4`}
      >
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 text-[#8A6418] dark:text-[#D9B45A] text-xs font-bold">
              <BookOpen className="w-4 h-4 shrink-0" />
              <span>{t('القرآن حياتي · صيدلية القلوب', 'Quran & Mood · Healing for the Heart')}</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-bold text-[#1B1A17] dark:text-[#F6EFDD] font-kufi">
              {t('آيات بحسب حالتك النفسية والشعورية', 'Verses for Every State of Your Heart')}
            </h2>
            <p className="text-xs sm:text-sm text-[#5C5549] dark:text-slate-300 max-w-2xl leading-relaxed">
              {t(
                'أينما كنت، وما كانت مشاعرك اليوم، ستجد في كتاب الله بلسماً يداوي جراحك، ويثبت فؤادك، وينير دربك.',
                'Wherever you are and whatever you feel today, find in Allah’s Book soothing balm to steady your heart and illuminate your path.'
              )}
            </p>
          </div>

          <button
            type="button"
            onClick={handlePickComfortVerse}
            className="min-h-[44px] py-2.5 px-4 rounded-xl bg-[#1F3A6E] hover:bg-[#2E5499] border border-[#648CD4]/40 text-[#F6EFDD] text-xs sm:text-sm font-bold flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap shrink-0 self-start md:self-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
          >
            <Shuffle className="w-4 h-4 text-[#D9B45A]" />
            <span>
              {spotlightMatch
                ? t('آية طمأنينة أخرى', 'Another Comfort Verse')
                : t('آية طمأنينة عشوائية', 'Comfort Verse Pick')}
            </span>
          </button>
        </div>

        {/* Cross-Mood Keyword Search */}
        <div className="relative">
          <Search
            className={`absolute top-3.5 w-4 h-4 text-[#5C5549] dark:text-slate-400 ${
              isEnglish ? 'left-3.5' : 'right-3.5'
            }`}
          />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={t(
              'ابحث في جميع الحالات (مثال: الصبر، السكينة، التوكل، يوسف)...',
              'Search across all moods (e.g., hardship, hope, serenity, Yusuf)...'
            )}
            aria-label={t('البحث في آيات القلوب والحالات', 'Search mood verses')}
            className={`w-full min-h-[44px] py-2.5 rounded-xl bg-white dark:bg-[#10161f] border border-[#8A6418]/25 dark:border-slate-700/80 focus:border-[#8A6418] dark:focus:border-[#D9B45A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A] text-sm text-[#1B1A17] dark:text-[#F6EFDD] placeholder:text-[#5C5549]/70 dark:placeholder:text-slate-400 ${
              isEnglish ? 'pl-10 pr-11' : 'pr-10 pl-11'
            }`}
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label={t('مسح البحث', 'Clear search')}
              className={`absolute top-1/2 -translate-y-1/2 min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg text-[#5C5549] dark:text-slate-400 hover:text-[#1B1A17] dark:hover:text-white hover:bg-[#EFE6D1] dark:hover:bg-slate-800 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A] ${
                isEnglish ? 'right-1' : 'left-1'
              }`}
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Spotlight Comfort Pick */}
      {spotlightMatch && renderVerseCard(spotlightMatch, { isSpotlight: true })}

      {/* Mood Filter Tabs (hidden or dimmed gracefully only when actively typing a search query) */}
      {!trimmedQuery && (
        <div
          role="tablist"
          aria-label={t('الحالات الشعورية', 'Emotional states')}
          className="flex gap-2 overflow-x-auto pb-2 scrollbar-none"
        >
          {MOOD_CATEGORIES.map((cat, idx) => {
            const isSelected = selectedCategory.id === cat.id;
            return (
              <button
                key={cat.id}
                id={`mood-tab-${cat.id}`}
                ref={(el) => {
                  tabRefs.current[idx] = el;
                }}
                type="button"
                role="tab"
                aria-selected={isSelected}
                aria-controls="mood-verses-panel"
                tabIndex={isSelected ? 0 : -1}
                onClick={() => setSelectedCategory(cat)}
                onKeyDown={(e) => handleTabKeyDown(e, idx)}
                className={`min-h-[44px] flex items-center gap-2 py-2.5 px-4 rounded-xl border text-xs sm:text-sm font-bold whitespace-nowrap shrink-0 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A] ${
                  isSelected
                    ? 'bg-[#1F3A6E] text-[#F6EFDD] border-[#648CD4]/60 shadow-md'
                    : 'bg-white dark:bg-[#131c28] text-[#3F3A32] dark:text-slate-300 border-[#D9B45A]/25 dark:border-slate-800 hover:border-[#8A6418]/45 dark:hover:border-slate-700'
                }`}
              >
                {getIcon(cat.iconName)}
                <span>{getMoodCategoryTitle(cat, lang)}</span>
              </button>
            );
          })}
        </div>
      )}

      {/* Verses Cards */}
      <div
        id={trimmedQuery ? undefined : 'mood-verses-panel'}
        role={trimmedQuery ? undefined : 'tabpanel'}
        aria-labelledby={trimmedQuery ? undefined : `mood-tab-${selectedCategory.id}`}
        className="space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#5C5549] dark:text-slate-400 px-1 tabular-nums">
          <span>
            {trimmedQuery
              ? t(
                  `نتائج البحث عن «${trimmedQuery}» عبر جميع الحالات`,
                  `Search results for “${trimmedQuery}” across all moods`
                )
              : getMoodCategoryDescription(selectedCategory, lang)}
          </span>
          <span className="shrink-0">
            {trimmedQuery
              ? t(
                  `${formatLocalizedDigits(displayedEntries.length, lang)} آية مطابقة`,
                  `${displayedEntries.length} matching verses`
                )
              : t(
                  `${formatLocalizedDigits(displayedEntries.length, lang)} آيات مختارة`,
                  `${displayedEntries.length} curated verses`
                )}
          </span>
        </div>

        {displayedEntries.length === 0 ? (
          <div className="p-8 sm:p-10 text-center rounded-2xl bg-[#FBF7EE] dark:bg-[#10161f]/70 border border-[#D9B45A]/25 dark:border-slate-800 space-y-3">
            <p className="text-sm font-bold text-[#1B1A17] dark:text-[#F6EFDD]">
              {t('لم نعثر على آيات مطابقة لبحثك', 'No mood verses match your search')}
            </p>
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="min-h-[40px] py-2 px-4 rounded-xl bg-[#1F3A6E] hover:bg-[#2E5499] text-[#F6EFDD] text-xs font-bold cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
            >
              {t('مسح البحث والعودة للحالات', 'Clear Search')}
            </button>
          </div>
        ) : (
          displayedEntries.map((entry) => renderVerseCard(entry))
        )}
      </div>
    </div>
  );
};
