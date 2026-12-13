import React, { useState } from 'react';
import {
  MOOD_CATEGORIES,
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
}

export const MoodVersesExplorer: React.FC<MoodVersesExplorerProps> = ({
  onNavigateToAyah,
  onPlayAyahAudio,
  onPauseAudio,
  activeAudioSurahNumber,
  activeAudioAyahNumber,
  isPlayingAudio = false,
  onShareVerse,
}) => {
  const { lang, isEnglish, t } = useLanguage();
  const [selectedCategory, setSelectedCategory] = useState<MoodVerseCategory>(MOOD_CATEGORIES[0]);
  const [copiedVerseKey, setCopiedVerseKey] = useState<string | null>(null);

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

  return (
    <div className="space-y-6">
      {/* Intro Header */}
      <div
        className={`p-5 sm:p-6 rounded-2xl ${
          isEnglish ? 'bg-gradient-to-r' : 'bg-gradient-to-l'
        } from-[#EFE6D1] via-[#FBF7EE] to-white dark:from-[#142038] dark:via-[#10161f] dark:to-[#10161f] border border-[#D9B45A]/30 shadow-xl space-y-1.5`}
      >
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

      {/* Mood Filter Buttons */}
      <div className="flex gap-2 overflow-x-auto pb-2 scrollbar-none">
        {MOOD_CATEGORIES.map((cat) => {
          const isSelected = selectedCategory.id === cat.id;
          return (
            <button
              key={cat.id}
              type="button"
              onClick={() => setSelectedCategory(cat)}
              className={`min-h-[44px] flex items-center gap-2 py-2.5 px-4 rounded-xl border text-xs sm:text-sm font-bold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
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

      {/* Verses Cards */}
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#5C5549] dark:text-slate-400 px-1 tabular-nums">
          <span>{getMoodCategoryDescription(selectedCategory, lang)}</span>
          <span className="shrink-0">
            {t(
              `${formatLocalizedDigits(selectedCategory.verses.length, lang)} آيات مختارة`,
              `${selectedCategory.verses.length} curated verses`
            )}
          </span>
        </div>

        {selectedCategory.verses.map((v, idx) => {
          const surahMeta = SURAHS_LIST[v.surahNumber - 1];
          const surahTitle = surahMeta
            ? getSurahFullTitle(surahMeta, lang)
            : t(`سورة ${v.surahName}`, `Surah ${v.surahName}`);
          const verseKey = `${selectedCategory.id}:${v.surahNumber}:${v.ayahNumber}:${idx}`;
          const isCopied = copiedVerseKey === verseKey;
          const isThisPlaying =
            isPlayingAudio &&
            activeAudioSurahNumber === v.surahNumber &&
            activeAudioAyahNumber === v.ayahNumber;
          const reflectionText = getMoodVerseReflection(v, lang);

          return (
            <div
              key={verseKey}
              className="p-5 sm:p-6 rounded-2xl bg-white dark:bg-[#131c28] border border-[#D9B45A]/25 dark:border-slate-800 shadow-lg space-y-4 transition-colors"
            >
              {/* Header with clean unboxed Surah metadata & quick actions */}
              <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-[#D9B45A]/15 dark:border-slate-800">
                <div className="text-xs font-bold text-[#8A6418] dark:text-[#D9B45A] tabular-nums">
                  <span>{surahTitle}</span>
                  <span className="mx-1.5" aria-hidden="true">·</span>
                  <span>
                    {t('الآية', 'Ayah')} {formatLocalizedDigits(v.ayahNumber, lang)}
                  </span>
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
                      className={`min-h-[38px] py-1.5 px-3 rounded-xl border text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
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
                    className={`min-h-[38px] py-1.5 px-3 rounded-xl border text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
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
                      className="min-h-[38px] py-1.5 px-3 rounded-xl bg-[#F6EFDD] dark:bg-slate-900 hover:bg-[#EFE6D1] dark:hover:bg-slate-800 border border-[#D9B45A]/30 dark:border-slate-700 text-[#1B1A17] dark:text-[#F6EFDD] text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <Share2 className="w-3.5 h-3.5 text-[#8A6418] dark:text-[#D9B45A]" />
                      <span>{t('بطاقة', 'Share')}</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => onNavigateToAyah(v.surahNumber, v.ayahNumber)}
                    className="min-h-[38px] py-1.5 px-3 rounded-xl bg-[#1F3A6E] hover:bg-[#2E5499] border border-[#648CD4]/40 text-[#F6EFDD] text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <BookOpen className="w-3.5 h-3.5 text-[#D9B45A]" />
                    <span>{t('فتح في المصحف', "Open in Mus'haf")}</span>
                  </button>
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
        })}
      </div>
    </div>
  );
};

