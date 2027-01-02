import React from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  Download,
  Plus,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Square,
  User,
  Volume2,
} from 'lucide-react';
import {
  RECITERS_LIST,
  Reciter,
  getReciterDisplayCountry,
  getReciterDisplayName,
} from '../../data/reciters';
import type { AudioAyahRef, RuqyahItem } from '../../data/ruqyahData';
import { formatLocalizedDigits, useLanguage } from '../../utils/i18n';

interface RuqyahHeroAndControlsProps {
  allItems: RuqyahItem[];
  customItemsCount: number;
  completedCount: number;
  selectedReciter: Reciter;
  setSelectedReciter: (r: Reciter) => void;
  isReciterMenuOpen: boolean;
  setIsReciterMenuOpen: (open: boolean) => void;
  playingItemId: string | null;
  playingAyahIndex: number;
  isPlayingAudio: boolean;
  isSpeakingDua: boolean;
  playbackSpeed: number;
  setPlaybackSpeed: (speed: number) => void;
  autoLoopUntilTarget: boolean;
  setAutoLoopUntilTarget: (val: boolean) => void;
  ruqyahAudioRefsCount: number;
  isRuqyahAudioCached: boolean;
  isCachingRuqyahAudio: boolean;
  ruqyahCacheProgress: { completed: number; total: number } | null;
  onOpenAddModal: () => void;
  onResetAll: () => void;
  onToggleCacheRuqyahAudio: () => void;
  onRestoreDefaults: () => void;
  onStopAllAudio: () => void;
  onPlayAyah: (itemId: string, sequence: AudioAyahRef[], index: number) => void;
}

export const RuqyahHeroAndControls: React.FC<RuqyahHeroAndControlsProps> = ({
  allItems,
  customItemsCount,
  completedCount,
  selectedReciter,
  setSelectedReciter,
  isReciterMenuOpen,
  setIsReciterMenuOpen,
  playingItemId,
  playingAyahIndex,
  isPlayingAudio,
  isSpeakingDua,
  playbackSpeed,
  setPlaybackSpeed,
  autoLoopUntilTarget,
  setAutoLoopUntilTarget,
  ruqyahAudioRefsCount,
  isRuqyahAudioCached,
  isCachingRuqyahAudio,
  ruqyahCacheProgress,
  onOpenAddModal,
  onResetAll,
  onToggleCacheRuqyahAudio,
  onRestoreDefaults,
  onStopAllAudio,
  onPlayAyah,
}) => {
  const { lang, isEnglish } = useLanguage();

  return (
    <>
      {/* Top Hero Banner */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-[#FBF7EE] via-[#F6EFDD] to-[#EFE6D1] dark:from-[#142038] dark:via-[#10161f] dark:to-[#0f172a] border border-[#8A6418]/30 dark:border-[#D9B45A]/30 p-6 sm:p-8 shadow-2xl">
        <div className="relative z-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-xl bg-[#D9B45A]/15 text-[#8A6418] dark:text-[#D9B45A] text-xs font-bold border border-[#8A6418]/30 dark:border-[#D9B45A]/40 shadow-sm">
              <ShieldCheck className="w-4 h-4 text-[#8A6418] dark:text-[#D9B45A]" />
              <span>
                {isEnglish
                  ? 'Authentic Ruqyah from the Quran & Sunnah'
                  : 'الرقية الشرعية المحققة من القرآن والسنة'}
              </span>
            </div>
            <h1
              dir="rtl"
              lang="ar"
              className="text-2xl sm:text-3xl font-extrabold text-[#1B1A17] dark:text-[#F6EFDD] font-kufi tracking-tight"
            >
              وَنُنَزِّلُ مِنَ الْقُرْآنِ مَا هُوَ شِفَاءٌ وَرَحْمَةٌ
            </h1>
            {isEnglish && (
              <p className="text-xs font-semibold text-[#8A6418] dark:text-[#D9B45A] italic">
                “And We send down of the Qur’an that which is healing and mercy for the believers…” (Al-Isra: 82)
              </p>
            )}
            <p className="text-xs sm:text-sm text-[#5C5549] dark:text-slate-300 leading-relaxed">
              {isEnglish
                ? 'A comprehensive fortress of authentic healing verses and prophetic supplications for protection and inner peace, complete with reciter audio playback, repeat counters, and custom entries.'
                : 'حصن المسلم الجامع لآيات الشفاء والتحصين من العين والسحر، مع الاستماع المباشر بصوت كبار القراء، وعداد تكرار تفاعلي، وإمكانية إضافة أوراد مخصصة.'}
            </p>
          </div>

          {/* Daily Progress Card & Add Button */}
          <div className="w-full md:w-auto shrink-0 bg-[#EFE6D1] dark:bg-slate-950/80 border border-[#8A6418]/25 dark:border-slate-800 rounded-2xl p-4 sm:p-5 flex flex-col items-center justify-center min-w-[210px] shadow-lg">
            <div className="text-[11px] text-[#5C5549] dark:text-slate-400 font-semibold mb-1">
              {isEnglish ? 'Today’s Ruqyah Progress' : 'إنجاز رقية اليوم'}
            </div>
            <div className="flex items-baseline gap-1">
              <span className="text-3xl font-black text-[#8A6418] dark:text-[#D9B45A] font-mono tabular-nums">
                {formatLocalizedDigits(completedCount, lang)}
              </span>
              <span className="text-xs text-[#5C5549] dark:text-slate-400">
                {isEnglish
                  ? `of ${allItems.length} items`
                  : `من ${formatLocalizedDigits(allItems.length, lang)} أوراد`}
              </span>
            </div>

            {/* Progress bar */}
            <div className="w-full h-1.5 bg-[#E0D4B7] dark:bg-slate-800 rounded-full mt-2.5 overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-[#1F3A6E] to-[#D9B45A] transition-all duration-300 rounded-full"
                style={{ width: `${(completedCount / allItems.length) * 100}%` }}
              />
            </div>

            <div className="flex items-center gap-2 mt-3">
              <button
                type="button"
                onClick={onOpenAddModal}
                className="min-h-[40px] py-2 px-3.5 rounded-xl bg-[#1F3A6E] hover:bg-[#2E5499] text-[#F6EFDD] text-xs font-bold flex items-center gap-1.5 shadow-md transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
                title={isEnglish ? 'Add a custom Ruqyah entry' : 'إضافة ورد جديد للرقية الشرعية'}
              >
                <Plus className="w-3.5 h-3.5 text-[#D9B45A]" />
                <span>{isEnglish ? 'Add Custom Entry' : 'إضافة ورد جديد'}</span>
              </button>

              {completedCount > 0 && (
                <button
                  type="button"
                  onClick={onResetAll}
                  aria-label={isEnglish ? 'Reset all daily counters' : 'إعادة تصفير عدادات الأوراد'}
                  className="min-w-[40px] min-h-[40px] p-2 rounded-xl text-[#5C5549] dark:text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-[#E4D7BA] dark:hover:bg-slate-900 flex items-center justify-center transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
                  title={isEnglish ? 'Reset all daily counters' : 'إعادة تصفير عدادات الأوراد'}
                >
                  <RotateCcw className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Decorative background glow */}
        <div className="absolute top-0 end-0 -me-16 -mt-16 w-64 h-64 bg-[#D9B45A]/10 rounded-full blur-3xl pointer-events-none" />
      </div>

      {/* Sharia & Medical Disclaimer Banner */}
      <div className="p-4 rounded-2xl bg-amber-50 dark:bg-amber-500/10 border border-[#8A6418]/30 dark:border-amber-500/30 text-[#4A3B12] dark:text-amber-200 text-xs leading-relaxed flex items-start sm:items-center gap-3 shadow-sm">
        <AlertCircle className="w-5 h-5 text-[#8A6418] dark:text-amber-400 shrink-0 mt-0.5 sm:mt-0" />
        <div>
          <strong className="font-bold text-[#8A6418] dark:text-amber-300 block sm:inline sm:me-1">
            {isEnglish ? 'Important Islamic & Medical Note:' : 'تنبيه شرعي وطبي هام:'}
          </strong>
          <span>
            {isEnglish
              ? 'Ruqyah and supplication are blessed spiritual means for healing and serenity, and do not replace consulting a qualified physician or taking prescribed medical treatment—in obedience to the authentic prophetic guidance: “Seek medical treatment, for Allah has not created a disease without also providing its cure.”'
              : 'الرقية الشرعية والدعاء سببان شرعيان مباركان للشفاء واستجلاب البركة، ولا يُغنيان عن مراجعة الطبيب المختص والأخذ بالأسباب الطبية المادية وتناول العلاج الموصوف؛ عملاً بالحديث الشريف الصحيح: «تَدَاوَوْا فَإِنَّ اللَّهَ لَمْ يَضَعْ دَاءً إِلَّا وَضَعَ لَهُ شِفَاءً» (رواه الإمام أحمد وأصحاب السنن).'}
          </span>
        </div>
      </div>

      {/* Ruqyah Audio & Controls Strip */}
      <div className="bg-[#FBF7EE] dark:bg-slate-900/90 border border-[#8A6418]/25 dark:border-slate-800 rounded-2xl p-3 sm:p-4 flex flex-wrap items-center justify-between gap-3 shadow-md">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-xl bg-[#D9B45A]/15 border border-[#8A6418]/30 dark:border-[#D9B45A]/30 flex items-center justify-center text-[#8A6418] dark:text-[#D9B45A]">
            <Volume2 className="w-4 h-4" />
          </div>
          <div>
            <span className="text-xs font-bold text-[#1B1A17] dark:text-white block">
              {isEnglish ? 'Ruqyah Recitation Audio' : 'صوت التلاوة للرقية'}
            </span>
            <span className="text-[11px] text-[#5C5549] dark:text-slate-400">
              {isEnglish ? 'Choose a reciter and listen to verses of healing' : 'اختر القارئ واستمع لآيات الشفاء'}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Reciter Selector */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setIsReciterMenuOpen(!isReciterMenuOpen)}
              aria-expanded={isReciterMenuOpen}
              className="min-h-[40px] py-2 px-3 rounded-xl bg-[#EFE6D1] dark:bg-slate-950 border border-[#8A6418]/25 dark:border-slate-800 hover:border-[#8A6418]/50 dark:hover:border-slate-700 text-xs text-[#1B1A17] dark:text-slate-200 font-bold flex items-center gap-2 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
            >
              <User className="w-3.5 h-3.5 text-[#8A6418] dark:text-[#D9B45A]" />
              <span>{getReciterDisplayName(selectedReciter, lang)}</span>
              <ChevronDown className="w-3.5 h-3.5 text-[#5C5549] dark:text-slate-400" />
            </button>

            {isReciterMenuOpen && (
              <div className="absolute start-0 mt-1.5 w-64 max-h-60 overflow-y-auto bg-[#FBF7EE] dark:bg-slate-950 border border-[#8A6418]/30 dark:border-slate-800 rounded-2xl p-1.5 shadow-2xl z-50">
                <div className="text-[11px] font-bold text-[#5C5549] dark:text-slate-400 px-2.5 py-1.5 border-b border-[#8A6418]/15 dark:border-slate-800">
                  {isEnglish ? 'Select preferred Ruqyah reciter:' : 'اختر القارئ المفضل للرقية:'}
                </div>
                {RECITERS_LIST.map((r) => (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => {
                      setSelectedReciter(r);
                      setIsReciterMenuOpen(false);
                      if (playingItemId) {
                        const item = allItems.find((i) => i.id === playingItemId);
                        if (item && item.audioSequence) {
                          onPlayAyah(item.id, item.audioSequence, playingAyahIndex);
                        }
                      }
                    }}
                    className={`w-full min-h-[40px] text-start px-3 py-2 rounded-xl text-xs flex items-center justify-between transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A] ${
                      selectedReciter.id === r.id
                        ? 'bg-[#1F3A6E] text-[#F6EFDD] font-bold'
                        : 'text-[#1B1A17] dark:text-slate-300 hover:bg-[#EFE6D1] dark:hover:bg-slate-900'
                    }`}
                  >
                    <span>{getReciterDisplayName(r, lang)}</span>
                    <span
                      className={`text-[10px] ${
                        selectedReciter.id === r.id
                          ? 'text-[#D9B45A]'
                          : 'text-[#5C5549] dark:text-slate-500'
                      }`}
                    >
                      {getReciterDisplayCountry(r, lang)}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Cache Ruqyah Quranic Verses Offline */}
          {ruqyahAudioRefsCount > 0 && (
            <button
              type="button"
              onClick={() => void onToggleCacheRuqyahAudio()}
              className={`min-h-[40px] py-2 px-3 rounded-xl border text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer tabular-nums focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A] ${
                isCachingRuqyahAudio
                  ? 'bg-rose-500/15 border-rose-500/40 text-rose-700 dark:text-rose-300'
                  : isRuqyahAudioCached
                  ? 'bg-emerald-500/15 border-emerald-600/40 text-emerald-800 dark:text-emerald-300'
                  : 'bg-[#EFE6D1] dark:bg-slate-950 border-[#8A6418]/25 dark:border-slate-800 text-[#1B1A17] dark:text-slate-200 hover:border-[#8A6418]'
              }`}
              title={
                isEnglish
                  ? 'Save Quranic Ruqyah recitation clips locally for offline listening'
                  : 'حفظ مقاطع آيات الرقية محلياً للاستماع دون إنترنت'
              }
            >
              {isCachingRuqyahAudio ? (
                <>
                  <RefreshCw className="w-3.5 h-3.5 animate-spin shrink-0" />
                  <span>
                    {isEnglish
                      ? `Stop (${ruqyahCacheProgress?.completed || 0}/${ruqyahCacheProgress?.total || ruqyahAudioRefsCount})`
                      : `إيقاف (${formatLocalizedDigits(ruqyahCacheProgress?.completed || 0, lang)}/${formatLocalizedDigits(ruqyahCacheProgress?.total || ruqyahAudioRefsCount, lang)})`}
                  </span>
                </>
              ) : isRuqyahAudioCached ? (
                <>
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                  <span>{isEnglish ? 'Offline Ready' : 'جاهز دون إنترنت'}</span>
                </>
              ) : (
                <>
                  <Download className="w-3.5 h-3.5 text-[#8A6418] dark:text-[#D9B45A] shrink-0" />
                  <span>{isEnglish ? 'Save Audio Offline' : 'حفظ الصوت دون إنترنت'}</span>
                </>
              )}
            </button>
          )}

          {/* Auto Loop Switch */}
          <button
            type="button"
            onClick={() => setAutoLoopUntilTarget(!autoLoopUntilTarget)}
            aria-pressed={autoLoopUntilTarget}
            className={`min-h-[40px] py-2 px-3 rounded-xl border text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A] ${
              autoLoopUntilTarget
                ? 'bg-[#D9B45A]/20 border-[#8A6418] dark:border-[#D9B45A]/50 text-[#8A6418] dark:text-[#D9B45A]'
                : 'bg-[#EFE6D1] dark:bg-slate-950 border-[#8A6418]/20 dark:border-slate-800 text-[#5C5549] dark:text-slate-400 hover:text-[#1B1A17] dark:hover:text-slate-200'
            }`}
            title={isEnglish ? 'Automatically repeat until target count' : 'تكرار الآية تلقائياً بعدد المرات المسنونة'}
          >
            <RefreshCw className={`w-3.5 h-3.5 ${autoLoopUntilTarget ? 'text-[#8A6418] dark:text-[#D9B45A] animate-spin-slow' : ''}`} />
            <span>{isEnglish ? 'Auto Repeat' : 'تكرار تلقائي للورد'}</span>
          </button>

          {/* Speed Selector */}
          <div className="flex items-center bg-[#EFE6D1] dark:bg-slate-950 border border-[#8A6418]/20 dark:border-slate-800 rounded-xl p-0.5 text-xs font-mono">
            {[1.0, 1.25].map((speed) => (
              <button
                key={speed}
                type="button"
                onClick={() => setPlaybackSpeed(speed)}
                aria-pressed={playbackSpeed === speed}
                className={`min-h-[40px] min-w-[44px] py-1 px-2.5 rounded-lg transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A] ${
                  playbackSpeed === speed
                    ? 'bg-[#1F3A6E] text-[#F6EFDD] font-bold'
                    : 'text-[#5C5549] dark:text-slate-400 hover:text-[#1B1A17] dark:hover:text-slate-200'
                }`}
              >
                {speed}x
              </button>
            ))}
          </div>

          {/* Restore Defaults button if custom items exist */}
          {customItemsCount > 0 && (
            <button
              type="button"
              onClick={onRestoreDefaults}
              className="min-h-[40px] py-2 px-3 rounded-xl bg-amber-500/15 border border-[#8A6418]/35 text-[#8A6418] dark:text-amber-300 text-xs font-medium flex items-center gap-1 hover:bg-amber-500/25 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
              title={isEnglish ? 'Remove custom entries and restore default list' : 'حذف جميع الأوراد المضافة واسترجاع القائمة الافتراضية'}
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>
                {isEnglish
                  ? `Restore Defaults (${customItemsCount} custom)`
                  : `استعادة الأصل (${formatLocalizedDigits(customItemsCount, lang)} مضاف)`}
              </span>
            </button>
          )}

          {/* Stop Audio Button if playing */}
          {(isPlayingAudio || isSpeakingDua) && (
            <button
              type="button"
              onClick={onStopAllAudio}
              className="min-h-[40px] py-2 px-3 rounded-xl bg-rose-500/15 border border-rose-500/40 text-rose-700 dark:text-rose-300 text-xs font-bold flex items-center gap-1 hover:bg-rose-500/25 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
            >
              <Square className="w-3.5 h-3.5 fill-current" />
              <span>{isEnglish ? 'Stop Audio' : 'إيقاف الصوت'}</span>
            </button>
          )}
        </div>
      </div>
    </>
  );
};
