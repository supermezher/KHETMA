import React from 'react';
import {
  BookOpen,
  Check,
  CheckCircle2,
  Copy,
  Pause,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  SkipForward,
  Square,
  Trash2,
  Volume2,
} from 'lucide-react';
import {
  AudioAyahRef,
  RuqyahItem,
  getRuqyahAudioStepLabel,
  getRuqyahItemGrade,
  getRuqyahItemInstruction,
  getRuqyahItemSource,
  getRuqyahItemTitle,
  getRuqyahItemVirtue,
} from '../../data/ruqyahData';
import { Reciter, getReciterDisplayName } from '../../data/reciters';
import { formatLocalizedDigits, useLanguage } from '../../utils/i18n';

interface RuqyahItemCardProps {
  item: RuqyahItem;
  index: number;
  count: number;
  copiedId: string | null;
  selectedReciter: Reciter;
  playingItemId: string | null;
  playingAyahIndex: number;
  isPlayingAudio: boolean;
  isAudioLoading: boolean;
  isSpeakingDua: boolean;
  onNavigateToAyah?: (surahNumber: number, ayahNumber: number) => void;
  onToggleQuranAudio: (item: RuqyahItem) => void;
  onTogglePropheticAudio: (item: RuqyahItem) => void;
  onPlayAyah: (itemId: string, sequence: AudioAyahRef[], index: number) => void;
  onStopAllAudio: () => void;
  onCopy: (item: RuqyahItem) => void;
  onDeleteCustomItem: (id: string, e: React.MouseEvent) => void;
  onIncrement: (item: RuqyahItem) => void;
  onReset: (id: string, e: React.MouseEvent) => void;
}

export const RuqyahItemCard: React.FC<RuqyahItemCardProps> = ({
  item,
  index,
  count,
  copiedId,
  selectedReciter,
  playingItemId,
  playingAyahIndex,
  isPlayingAudio,
  isAudioLoading,
  isSpeakingDua,
  onNavigateToAyah,
  onToggleQuranAudio,
  onTogglePropheticAudio,
  onPlayAyah,
  onStopAllAudio,
  onCopy,
  onDeleteCustomItem,
  onIncrement,
  onReset,
}) => {
  const { lang, isEnglish } = useLanguage();
  const isCompleted = count >= item.repeatTarget;
  const isThisItemPlayingQuran = playingItemId === item.id && isPlayingAudio;
  const isThisItemSpeakingDua = playingItemId === item.id && isSpeakingDua;
  const isThisItemActive = isThisItemPlayingQuran || isThisItemSpeakingDua;

  const currentAyahSeq = item.audioSequence ? item.audioSequence[playingAyahIndex] : null;
  const displayTitle = getRuqyahItemTitle(item, lang);
  const displaySource = getRuqyahItemSource(item, lang);
  const displayGrade = getRuqyahItemGrade(item, lang);
  const displayVirtue = getRuqyahItemVirtue(item, lang);
  const displayInstruction = getRuqyahItemInstruction(item, lang);

  return (
    <div
      className={`p-5 sm:p-6 rounded-3xl border transition-all duration-200 shadow-xl ${
        isThisItemActive
          ? 'bg-[#EFE6D1] dark:bg-[#142038]/80 border-[#8A6418] dark:border-[#D9B45A] ring-1 ring-[#D9B45A]/50'
          : isCompleted
          ? 'bg-emerald-50/80 dark:bg-emerald-950/20 border-emerald-600/40 dark:border-emerald-500/40'
          : 'bg-[#FBF7EE] dark:bg-slate-900/90 border-[#8A6418]/25 dark:border-slate-800/90 hover:border-[#8A6418]/45 dark:hover:border-slate-700'
      }`}
    >
      {/* Header Row: Title & Source */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#8A6418]/15 dark:border-slate-800">
        <div className="flex items-center gap-2.5">
          <span className="w-7 h-7 rounded-lg bg-[#1F3A6E]/10 dark:bg-[#1F3A6E]/50 border border-[#8A6418]/25 dark:border-[#648CD4]/35 text-[#8A6418] dark:text-[#D9B45A] font-bold text-xs flex items-center justify-center tabular-nums">
            {formatLocalizedDigits(index + 1, lang)}
          </span>
          <div>
            <h3 className="font-bold text-[#1B1A17] dark:text-white text-sm sm:text-base font-kufi flex items-center gap-2 flex-wrap">
              <span>{displayTitle}</span>
              {item.isCustom && (
                <span className="text-[11px] font-semibold text-[#1F3A6E] dark:text-[#648CD4] font-sans">
                  · {isEnglish ? 'Custom Entry' : 'ورد مضاف'}
                </span>
              )}
              {isThisItemActive && (
                <span className="inline-flex items-center gap-1 text-[#8A6418] dark:text-[#D9B45A] text-[11px] font-sans font-bold">
                  <Volume2 className="w-3.5 h-3.5 shrink-0" />
                  <span>{isEnglish ? 'Playing' : 'جارٍ الاستماع'}</span>
                </span>
              )}
            </h3>
            <div className="flex flex-wrap items-center gap-1.5 mt-0.5 text-[11px]">
              <span className="text-[#8A6418] dark:text-[#D9B45A] font-medium">
                {displaySource}
              </span>
              {displayGrade && (
                <>
                  <span aria-hidden="true" className="text-[#5C5549]/60 dark:text-slate-600">·</span>
                  <span className="text-[#5C5549] dark:text-slate-400 font-semibold font-sans">
                    {displayGrade}
                  </span>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Actions: Audio, Navigate, Copy, Delete */}
        <div className="flex flex-wrap items-center gap-1.5">
          {/* Quran Audio Button */}
          {item.category === 'quranic' && (
            <button
              type="button"
              onClick={() => onToggleQuranAudio(item)}
              className={`min-h-[40px] py-1.5 px-3 rounded-xl border text-xs font-medium flex items-center gap-1.5 transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A] ${
                isThisItemPlayingQuran
                  ? 'bg-[#D9B45A] text-[#1B1A17] border-[#8A6418] font-bold shadow-md'
                  : 'bg-[#EFE6D1] dark:bg-slate-950 border-[#8A6418]/25 dark:border-slate-800 hover:border-[#8A6418] dark:hover:border-[#D9B45A]/50 text-[#1B1A17] dark:text-slate-200 hover:text-[#8A6418] dark:hover:text-[#D9B45A]'
              }`}
              title={
                isThisItemPlayingQuran
                  ? isEnglish
                    ? 'Pause recitation'
                    : 'إيقاف التلاوة'
                  : isEnglish
                  ? 'Listen to Ayah recitation'
                  : 'استماع لتلاوة الآية'
              }
            >
              {isAudioLoading && playingItemId === item.id ? (
                <RefreshCw className="w-3.5 h-3.5 animate-spin text-[#8A6418] dark:text-[#D9B45A]" />
              ) : isThisItemPlayingQuran ? (
                <>
                  <Pause className="w-3.5 h-3.5 fill-current" />
                  <span>{isEnglish ? 'Pause' : 'إيقاف مؤقت'}</span>
                </>
              ) : (
                <>
                  <Volume2 className="w-3.5 h-3.5 text-[#8A6418] dark:text-[#D9B45A]" />
                  <span>{isEnglish ? 'Listen' : 'استماع للتلاوة'}</span>
                </>
              )}
            </button>
          )}

          {/* Prophetic Speech Audio Button */}
          {(item.category === 'prophetic' || item.category === 'sakina') && (
            <button
              type="button"
              onClick={() => onTogglePropheticAudio(item)}
              className={`min-h-[40px] py-1.5 px-3 rounded-xl border text-xs font-medium flex items-center gap-1.5 transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A] ${
                isThisItemSpeakingDua
                  ? 'bg-[#D9B45A] text-[#1B1A17] border-[#8A6418] font-bold shadow-md'
                  : 'bg-[#EFE6D1] dark:bg-slate-950 border-[#8A6418]/25 dark:border-slate-800 hover:border-[#8A6418] text-[#1B1A17] dark:text-slate-200'
              }`}
              title={
                isThisItemSpeakingDua
                  ? isEnglish
                    ? 'Stop Arabic Dua speech'
                    : 'إيقاف قراءة الدعاء'
                  : isEnglish
                  ? 'Listen to Arabic Dua aloud'
                  : 'استماع للدعاء بصوت واضح'
              }
            >
              {isThisItemSpeakingDua ? (
                <>
                  <Square className="w-3 h-3 fill-current" />
                  <span>{isEnglish ? 'Stop' : 'إيقاف القراءة'}</span>
                </>
              ) : (
                <>
                  <Volume2 className="w-3.5 h-3.5 text-[#1F3A6E] dark:text-[#648CD4]" />
                  <span>{isEnglish ? 'Hear Dua' : 'استماع للدعاء'}</span>
                </>
              )}
            </button>
          )}

          {/* Open in Mushaf button */}
          {item.surahNumber && onNavigateToAyah && (
            <button
              type="button"
              onClick={() => onNavigateToAyah(item.surahNumber!, item.ayahNumber || 1)}
              aria-label={isEnglish ? 'Open in Mushaf reader' : 'فتح السورة في المصحف الشريف'}
              className="min-w-[40px] min-h-[40px] py-1.5 px-3 rounded-xl bg-[#EFE6D1] dark:bg-slate-950 border border-[#8A6418]/25 dark:border-slate-800 hover:border-[#8A6418] dark:hover:border-slate-700 text-[#1B1A17] dark:text-slate-300 hover:text-[#1F3A6E] dark:hover:text-white text-xs font-medium flex items-center justify-center gap-1.5 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
              title={isEnglish ? 'Open in Mushaf reader' : 'فتح السورة وقراءة الآية في المصحف الشريف'}
            >
              <BookOpen className="w-3.5 h-3.5 text-[#8A6418] dark:text-[#D9B45A]" />
              <span className="hidden sm:inline">{isEnglish ? 'In Mushaf' : 'في المصحف'}</span>
            </button>
          )}

          {/* Copy Button */}
          <button
            type="button"
            onClick={() => onCopy(item)}
            aria-label={isEnglish ? 'Copy text & virtue' : 'نسخ الآية وفضلها'}
            className="min-w-[40px] min-h-[40px] p-2 rounded-xl bg-[#EFE6D1] dark:bg-slate-950 border border-[#8A6418]/25 dark:border-slate-800 hover:border-[#8A6418] dark:hover:border-slate-700 text-[#5C5549] dark:text-slate-300 hover:text-[#1B1A17] dark:hover:text-white flex items-center justify-center transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
            title={isEnglish ? 'Copy text & virtue' : 'نسخ الآية وفضلها'}
          >
            {copiedId === item.id ? (
              <Check className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            ) : (
              <Copy className="w-4 h-4" />
            )}
          </button>

          {/* Delete Custom Item Button */}
          {item.isCustom && (
            <button
              type="button"
              onClick={(e) => onDeleteCustomItem(item.id, e)}
              aria-label={isEnglish ? 'Delete custom entry' : 'حذف هذا الورد المضاف يدوياً'}
              className="min-w-[40px] min-h-[40px] p-2 rounded-xl bg-[#EFE6D1] dark:bg-slate-950 border border-[#8A6418]/25 dark:border-slate-800 hover:border-rose-500/50 text-[#5C5549] dark:text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 flex items-center justify-center transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
              title={isEnglish ? 'Delete custom entry' : 'حذف هذا الورد المضاف يدوياً'}
            >
              <Trash2 className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Main Text Content (Kept strictly RTL Arabic for Qur'an and Duas) */}
      <div dir="rtl" lang="ar" className="my-5 text-center px-2">
        <p className="font-quran text-lg sm:text-2xl text-[#1B1A17] dark:text-[#F6EFDD] leading-loose select-text text-justify sm:text-center whitespace-pre-line">
          {item.arabicText}
        </p>
      </div>

      {/* In-Card Active Recitation Strip */}
      {isThisItemPlayingQuran && (
        <div className="my-3 p-3 rounded-2xl bg-[#EFE6D1] dark:bg-[#142038]/80 border border-[#8A6418]/35 dark:border-[#D9B45A]/40 flex flex-wrap items-center justify-between gap-3 text-xs animate-in fade-in">
          <div className="flex items-center gap-2">
            <Volume2 className="w-4 h-4 text-[#8A6418] dark:text-[#D9B45A] shrink-0" />
            <span className="text-[#1B1A17] dark:text-white font-bold">
              {isEnglish
                ? `Reciter: ${getReciterDisplayName(selectedReciter, lang)}`
                : `بصوت: ${selectedReciter.name}`}
            </span>
            {item.audioSequence && item.audioSequence.length > 1 && (
              <span className="text-[#1F3A6E] dark:text-[#D9B45A] font-mono bg-white/70 dark:bg-slate-900/80 px-2 py-0.5 rounded-lg border border-[#8A6418]/25">
                {currentAyahSeq
                  ? getRuqyahAudioStepLabel(currentAyahSeq, lang)
                  : isEnglish
                  ? `Ayah ${playingAyahIndex + 1}/${item.audioSequence.length}`
                  : `آية ${playingAyahIndex + 1}/${item.audioSequence.length}`}
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            {item.audioSequence && item.audioSequence.length > 1 && playingAyahIndex + 1 < item.audioSequence.length && (
              <button
                type="button"
                onClick={() => onPlayAyah(item.id, item.audioSequence!, playingAyahIndex + 1)}
                className="min-h-[40px] py-1.5 px-3 rounded-lg bg-[#1F3A6E] hover:bg-[#2E5499] text-[#F6EFDD] text-[11px] font-bold flex items-center gap-1 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
              >
                <span>{isEnglish ? 'Next Ayah' : 'الآية التالية'}</span>
                <SkipForward className="w-3 h-3" />
              </button>
            )}

            <button
              type="button"
              onClick={onStopAllAudio}
              className="min-h-[40px] py-1.5 px-3 rounded-lg bg-white/70 dark:bg-slate-900 text-[#5C5549] dark:text-slate-300 hover:text-rose-600 dark:hover:text-rose-400 text-[11px] font-medium cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
            >
              {isEnglish ? 'Stop' : 'إيقاف'}
            </button>
          </div>
        </div>
      )}

      {/* Virtue & Instruction Boxes */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 my-3 text-xs">
        <div className="p-3 rounded-xl bg-[#EFE6D1]/80 dark:bg-slate-950/70 border border-[#8A6418]/15 dark:border-slate-800/80 text-[#1B1A17] dark:text-slate-300 leading-relaxed">
          <span className="font-bold text-[#8A6418] dark:text-[#D9B45A] block mb-1">
            {isEnglish ? 'Virtue & Prophetic Impact:' : 'فضله وأثره النبوي:'}
          </span>
          <span>{displayVirtue}</span>
        </div>

        {displayInstruction && (
          <div className="p-3 rounded-xl bg-[#1F3A6E]/8 dark:bg-[#142038]/50 border border-[#1F3A6E]/20 dark:border-[#648CD4]/30 text-[#1B1A17] dark:text-slate-200 leading-relaxed">
            <span className="font-bold text-[#1F3A6E] dark:text-[#648CD4] block mb-1">
              {isEnglish ? 'How to Practice:' : 'كيفية الرقية والتطبيق:'}
            </span>
            <span>{displayInstruction}</span>
          </div>
        )}
      </div>

      {/* Footer: Interactive Counter Button */}
      <div className="pt-3 border-t border-[#8A6418]/15 dark:border-slate-800 flex items-center justify-between gap-3">
        <div className="text-[11px] text-[#5C5549] dark:text-slate-400 flex items-center gap-1.5">
          <span>{isEnglish ? 'Sunnah Count:' : 'التكرار المسنون:'}</span>
          <strong className="text-[#1B1A17] dark:text-white font-mono tabular-nums">
            {isEnglish
              ? `${item.repeatTarget} ${item.repeatTarget === 1 ? 'time' : 'times'}`
              : `${formatLocalizedDigits(item.repeatTarget, lang)} ${item.repeatTarget === 1 ? 'مرة' : 'مرات'}`}
          </strong>
          {count > 0 && (
            <span className="text-emerald-700 dark:text-emerald-400 text-[10px] ms-1">
              {isEnglish
                ? `(${count} of ${item.repeatTarget} done)`
                : `(أُنجز ${formatLocalizedDigits(count, lang)} من ${formatLocalizedDigits(item.repeatTarget, lang)})`}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          {count > 0 && (
            <button
              type="button"
              onClick={(e) => onReset(item.id, e)}
              aria-label={isEnglish ? 'Reset counter' : 'إعادة تصفير العداد'}
              className="min-w-[40px] min-h-[40px] p-2 rounded-xl text-[#5C5549] dark:text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-[#EFE6D1] dark:hover:bg-slate-800 flex items-center justify-center transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
              title={isEnglish ? 'Reset counter' : 'إعادة تصفير العداد'}
            >
              <RotateCcw className="w-4 h-4" />
            </button>
          )}

          <button
            type="button"
            onClick={() => onIncrement(item)}
            disabled={isCompleted}
            className={`min-h-[44px] py-2 px-5 rounded-2xl font-bold text-xs sm:text-sm flex items-center gap-2.5 transition-all shadow-md cursor-pointer tabular-nums focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A] ${
              isCompleted
                ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-600/40 cursor-default'
                : 'bg-[#1F3A6E] hover:bg-[#2E5499] text-[#F6EFDD] active:scale-95'
            }`}
          >
            {isCompleted ? (
              <>
                <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                <span>
                  {isEnglish
                    ? `Completed ✓ (${count}/${item.repeatTarget})`
                    : `تم الورد بنجاح ✓ (${formatLocalizedDigits(count, lang)}/${formatLocalizedDigits(item.repeatTarget, lang)})`}
                </span>
              </>
            ) : (
              <>
                <ShieldCheck className="w-4 h-4 text-[#D9B45A]" />
                <span>
                  {isEnglish
                    ? `Recite (${count} of ${item.repeatTarget})`
                    : `قراءة (${formatLocalizedDigits(count, lang)} من ${formatLocalizedDigits(item.repeatTarget, lang)})`}
                </span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
