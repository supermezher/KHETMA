import React from 'react';
import {
  Check,
  ExternalLink,
  Eye,
  Mic,
  Pause,
  Play,
  Sparkles,
  Square,
  Timer,
  X,
} from 'lucide-react';
import {
  TAJWEED_CHAPTERS,
  TajweedRule,
  getTajweedChapterTitle,
  getTajweedRuleBenefit,
  getTajweedRuleDefinition,
  getTajweedRuleDisplayName,
  getTajweedRuleLevel,
  getTajweedRuleMizan,
} from '../../data/tajweedRules';
import { SURAHS_LIST, getSurahDisplayName } from '../../data/quranMetadata';
import {
  TajweedRuleType,
  TajweedToken,
  copyTextWithoutZwjHandler,
  getTajweedTokenTooltip,
  renderSafariSafeWordTokens,
} from '../../utils/tajweedParser';
import { formatLocalizedDigits } from '../../utils/i18n';
import { RecitationEvaluationResult } from '../../utils/recitationMatcher';
import { AudioLevelMeter } from '../AudioLevelMeter';

const RULE_CLASS_MAP: Record<TajweedRuleType, string> = {
  silent: 'tajweed-silent',
  ghunnah: 'tajweed-ghunnah',
  ikhfa: 'tajweed-ikhfa',
  idgham: 'tajweed-idgham',
  iqlab: 'tajweed-iqlab',
  qalqalah: 'tajweed-qalqalah',
  'madd-wajib': 'tajweed-madd-wajib',
  'madd-lazim': 'tajweed-madd-lazim',
  'madd-badal': 'tajweed-madd-badal',
  'madd-arid': 'tajweed-madd-arid',
  'madd-tabeei': 'tajweed-madd-tabeei',
  tafkheem: 'tajweed-tafkheem',
};

export interface ParsedTajweedExample {
  surahNumber: number;
  ayahNumber: number;
  surahName: string;
  uthmani: string;
  tajweedText: string;
  focusNote: string;
  focusNoteEn?: string;
  words: TajweedToken[][];
}

interface TajweedRuleDetailStageProps {
  lang: 'ar' | 'en';
  isEnglish: boolean;
  selectedRule: TajweedRule;
  chapterMeta: (typeof TAJWEED_CHAPTERS)[number];
  isMastered: boolean;
  onToggleMastered: (ruleId: string) => void;
  parsedExamples: ParsedTajweedExample[];
  isolateRuleColors: boolean;
  setIsolateRuleColors: React.Dispatch<React.SetStateAction<boolean>>;
  inspectedWord: { exampleIndex: number; wordIndex: number } | null;
  setInspectedWord: React.Dispatch<
    React.SetStateAction<{ exampleIndex: number; wordIndex: number } | null>
  >;
  selectedBeatCount: number;
  setSelectedBeatCount: (n: number) => void;
  activeBeatStep: number;
  isBeatRunning: boolean;
  stopBeatSimulator: () => void;
  onToggleBeatSimulator: () => void;
  playingExampleKey: string | null;
  playbackRate: 0.75 | 1;
  setPlaybackRate: React.Dispatch<React.SetStateAction<0.75 | 1>>;
  audioError: string | null;
  onToggleExampleAudio: (key: string, surahNumber: number, ayahNumber: number) => void;
  isSpeechSupported: boolean;
  isMicSupported: boolean;
  practicingExampleKey: string | null;
  isAnalyzingVoice: boolean;
  isSpeechDetected: boolean;
  voiceMediaStream: MediaStream | null;
  practiceEvalByKey: Record<string, RecitationEvaluationResult>;
  transcriptByKey: Record<string, string>;
  voiceErrorByKey: Record<string, string | null>;
  onToggleVoicePractice: (key: string, uthmaniText: string) => void;
  activeMediaStream: MediaStream | null;
  recordingExampleKey: string | null;
  recordedAudioByKey: Record<string, string>;
  playingSelfRecKey: string | null;
  onToggleSelfRecording: (key: string) => void;
  onTogglePlaySelfRecording: (key: string) => void;
  onNavigateToAyah?: (surahNumber: number, ayahNumber: number) => void;
}

export const TajweedRuleDetailStage: React.FC<TajweedRuleDetailStageProps> = ({
  lang,
  isEnglish,
  selectedRule,
  chapterMeta,
  isMastered,
  onToggleMastered,
  parsedExamples,
  isolateRuleColors,
  setIsolateRuleColors,
  inspectedWord,
  setInspectedWord,
  selectedBeatCount,
  setSelectedBeatCount,
  activeBeatStep,
  isBeatRunning,
  stopBeatSimulator,
  onToggleBeatSimulator,
  playingExampleKey,
  playbackRate,
  setPlaybackRate,
  audioError,
  onToggleExampleAudio,
  isSpeechSupported,
  isMicSupported,
  practicingExampleKey,
  isAnalyzingVoice,
  isSpeechDetected,
  voiceMediaStream,
  practiceEvalByKey,
  transcriptByKey,
  voiceErrorByKey,
  onToggleVoicePractice,
  activeMediaStream,
  recordingExampleKey,
  recordedAudioByKey,
  playingSelfRecKey,
  onToggleSelfRecording,
  onTogglePlaySelfRecording,
  onNavigateToAyah,
}) => {
  return (
    <div className="lg:col-span-8 p-5 sm:p-6 rounded-2xl bg-[#FBF7EE] dark:bg-slate-900 border border-[#D9B45A]/25 dark:border-slate-800 space-y-6">
      {/* Rule Stage Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[#D9B45A]/20 dark:border-slate-800">
        <div className="flex items-center gap-3.5">
          <span
            className="w-7 h-7 rounded-xl shrink-0 border border-black/15 dark:border-white/20"
            style={{ backgroundColor: selectedRule.colorHex }}
          />
          <div>
            <h3 className="text-lg sm:text-xl font-bold text-[#1B1A17] dark:text-white">
              {getTajweedRuleDisplayName(selectedRule, lang)}
            </h3>
            <div className="text-xs text-[#5C5549] dark:text-slate-400 flex flex-wrap items-center gap-1.5 mt-0.5">
              <span>{getTajweedChapterTitle(chapterMeta, lang)}</span>
              <span aria-hidden="true">·</span>
              <span>
                {isEnglish
                  ? `Level: ${getTajweedRuleLevel(selectedRule, lang)}`
                  : `المستوى: ${selectedRule.level}`}
              </span>
              <span aria-hidden="true">·</span>
              <span className="text-[#8A6418] dark:text-[#D9B45A] font-semibold">
                {getTajweedRuleMizan(selectedRule, lang)}
              </span>
            </div>
          </div>
        </div>

        <button
          type="button"
          aria-pressed={isMastered}
          onClick={() => onToggleMastered(selectedRule.id)}
          className={`min-h-[40px] py-2 px-3.5 rounded-xl border text-xs font-bold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A] ${
            isMastered
              ? 'bg-emerald-600 border-emerald-500 text-white'
              : 'bg-white dark:bg-slate-950 border-[#D9B45A]/30 dark:border-slate-700 text-[#3F3A32] dark:text-slate-300 hover:text-[#1B1A17] dark:hover:text-white'
          }`}
        >
          <Check className="w-3.5 h-3.5" />
          <span>
            {isMastered
              ? (isEnglish ? 'Mastered' : 'تمّ إتقانه')
              : (isEnglish ? 'Mark as Mastered' : 'تحديد كمتقَن')}
          </span>
        </button>
      </div>

      {/* Definition & Letters */}
      <div className="space-y-4">
        <div>
          <span className="text-xs font-bold text-[#5C5549] dark:text-slate-400 block mb-1.5">
            {isEnglish ? 'Scientific & Practical Definition:' : 'التعريف العلمي والتطبيقي:'}
          </span>
          <p className="text-[#1B1A17] dark:text-slate-200 text-sm leading-relaxed bg-white dark:bg-slate-950 p-4 rounded-xl border border-[#D9B45A]/20 dark:border-slate-800">
            {getTajweedRuleDefinition(selectedRule, lang)}
          </p>
        </div>

        <div>
          <span className="text-xs font-bold text-[#5C5549] dark:text-slate-400 block mb-2">
            {isEnglish ? 'Rule Letters:' : 'حروف الحكم:'}
          </span>
          <div className="flex flex-wrap gap-2">
            {selectedRule.letters.map((l, i) => (
              <span
                key={i}
                dir="rtl"
                lang="ar"
                className="px-3.5 py-1.5 rounded-lg bg-white dark:bg-slate-950 text-[#1B1A17] dark:text-white font-bold text-sm border border-[#D9B45A]/25 dark:border-slate-800"
              >
                {l}
              </span>
            ))}
          </div>
        </div>
      </div>

      {/* Visual Harakat Beat Metronome */}
      <div className="p-4 rounded-xl bg-white dark:bg-slate-950 border border-[#D9B45A]/25 dark:border-slate-800 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-bold text-[#1B1A17] dark:text-white">
            <Timer className="w-4 h-4 text-[#8A6418] dark:text-[#D9B45A]" />
            <span>{isEnglish ? 'Interactive Count & Timing Scale' : 'ميزان الزمن والحركات التفاعلي'}</span>
            <span className="text-[#5C5549] dark:text-slate-400 font-normal">
              ({isEnglish ? selectedRule.beats.unitEn || selectedRule.beats.unit : selectedRule.beats.unit})
            </span>
          </div>

          {selectedRule.beats.options.length > 0 && (
            <div className="flex items-center gap-2">
              {selectedRule.beats.options.length > 1 && (
                <div className="flex items-center gap-1 bg-[#EFE6D1] dark:bg-slate-900 p-1 rounded-lg border border-[#D9B45A]/20 dark:border-slate-800">
                  {selectedRule.beats.options.map((opt) => (
                    <button
                      key={opt}
                      type="button"
                      aria-pressed={selectedBeatCount === opt}
                      onClick={() => {
                        stopBeatSimulator();
                        setSelectedBeatCount(opt);
                      }}
                      className={`min-w-[40px] min-h-[40px] px-2.5 py-1 rounded text-xs font-bold tabular-nums cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A] ${
                        selectedBeatCount === opt
                          ? 'bg-[#1F3A6E] text-[#F6EFDD]'
                          : 'text-[#5C5549] dark:text-slate-400 hover:text-[#1B1A17] dark:hover:text-white'
                      }`}
                    >
                      {formatLocalizedDigits(opt, lang)}
                    </button>
                  ))}
                </div>
              )}

              <button
                type="button"
                aria-pressed={isBeatRunning}
                onClick={onToggleBeatSimulator}
                className={`min-h-[40px] py-1.5 px-3.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A] ${
                  isBeatRunning
                    ? 'bg-[#D9B45A] text-[#1B1A17]'
                    : 'bg-[#1F3A6E] hover:bg-[#2E5499] text-[#F6EFDD]'
                }`}
              >
                {isBeatRunning ? (
                  <>
                    <Pause className="w-3.5 h-3.5 fill-current" />
                    <span>{isEnglish ? 'Stop' : 'إيقاف'}</span>
                  </>
                ) : (
                  <>
                    <Play className="w-3.5 h-3.5 fill-current text-[#D9B45A]" />
                    <span>{isEnglish ? 'Start Beat Guide' : 'ابدأ قياس الزمن'}</span>
                  </>
                )}
              </button>
            </div>
          )}
        </div>

        {selectedRule.beats.options.length > 0 && (
          <div className="grid grid-cols-6 gap-2 pt-1">
            {Array.from({ length: selectedBeatCount }, (_, idx) => {
              const stepNum = idx + 1;
              const isLit = activeBeatStep >= stepNum;
              const isCurrent = activeBeatStep === stepNum;
              return (
                <div
                  key={stepNum}
                  className={`py-2 rounded-lg border text-center text-xs font-bold tabular-nums transition-colors ${
                    isCurrent
                      ? 'bg-[#D9B45A] border-[#8A6418] text-[#1B1A17] scale-[1.03]'
                      : isLit
                      ? 'bg-[#1F3A6E] border-[#648CD4]/60 text-[#F6EFDD]'
                      : 'bg-[#F6EFDD] dark:bg-slate-900 border-[#D9B45A]/20 dark:border-slate-800 text-[#5C5549] dark:text-slate-500'
                  }`}
                >
                  {formatLocalizedDigits(stepNum, lang)}
                </div>
              );
            })}
          </div>
        )}

        <p className="text-xs text-[#5C5549] dark:text-slate-400 leading-relaxed">
          {isEnglish ? selectedRule.beats.noteEn || selectedRule.beats.note : selectedRule.beats.note}
        </p>
      </div>

      {/* Authentic Interactive Colored Quranic Examples */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-bold text-[#3F3A32] dark:text-slate-300">
            {isEnglish
              ? 'Interactive Quranic Examples (Click any word to inspect):'
              : 'أمثلة قرآنية تفاعلية (اضغط على أي كلمة لتحليلها):'}
          </span>

          <div className="flex items-center gap-2">
            {selectedRule.ruleTypes.length > 0 && (
              <button
                type="button"
                aria-pressed={isolateRuleColors}
                onClick={() => setIsolateRuleColors((prev) => !prev)}
                className={`min-h-[40px] py-1.5 px-3 rounded-lg border text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A] ${
                  isolateRuleColors
                    ? 'bg-[#1F3A6E] border-[#648CD4] text-[#F6EFDD]'
                    : 'bg-white dark:bg-slate-950 border-[#D9B45A]/25 dark:border-slate-800 text-[#3F3A32] dark:text-slate-300 hover:text-[#1B1A17] dark:hover:text-white'
                }`}
              >
                <Eye className="w-3.5 h-3.5" />
                <span>
                  {isolateRuleColors
                    ? (isEnglish ? 'Show All Colors' : 'عرض كل ألوان الآية')
                    : (isEnglish ? 'Isolate This Rule' : 'عزل لون هذا الحكم فقط')}
                </span>
              </button>
            )}

            <button
              type="button"
              aria-pressed={playbackRate === 0.75}
              onClick={() => setPlaybackRate((r) => (r === 1 ? 0.75 : 1))}
              className={`min-h-[40px] py-1.5 px-3 rounded-lg border text-xs font-bold tabular-nums cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A] ${
                playbackRate === 0.75
                  ? 'bg-[#1F3A6E] border-[#648CD4] text-[#D9B45A]'
                  : 'bg-white dark:bg-slate-950 border-[#D9B45A]/25 dark:border-slate-800 text-[#3F3A32] dark:text-slate-300 hover:text-[#1B1A17] dark:hover:text-white'
              }`}
              title={
                isEnglish
                  ? 'Slow down audio to hear ghunnah and madd clearly'
                  : 'تبطيء سرعة الصوت لسماع الغنة والمد بوضوح'
              }
            >
              {formatLocalizedDigits(playbackRate, lang)}x
            </button>
          </div>
        </div>

        {audioError && <p className="text-xs text-rose-600 dark:text-rose-400">{audioError}</p>}

        <div className="space-y-3">
          {parsedExamples.map((ex, exIdx) => {
            const exAudioKey = `${selectedRule.id}-${ex.surahNumber}-${ex.ayahNumber}`;
            const isPlayingThis = playingExampleKey === exAudioKey;
            const isPracticingThis = practicingExampleKey === exAudioKey;
            const isRecordingThis = recordingExampleKey === exAudioKey;
            const recordedUrl = recordedAudioByKey[exAudioKey];
            const isPlayingSelf = playingSelfRecKey === exAudioKey;
            const practiceEval = practiceEvalByKey[exAudioKey];
            const cardTranscript = transcriptByKey[exAudioKey] || '';
            const cardVoiceError = voiceErrorByKey[exAudioKey] || null;
            const selectedWordInThisEx =
              inspectedWord && inspectedWord.exampleIndex === exIdx
                ? ex.words[inspectedWord.wordIndex]
                : null;
            const exampleSurah = SURAHS_LIST.find((s) => s.number === ex.surahNumber);
            const exampleSurahLabel = exampleSurah
              ? getSurahDisplayName(exampleSurah, lang)
              : ex.surahName;

            return (
              <div
                key={exAudioKey}
                className="p-4 sm:p-5 rounded-xl bg-white dark:bg-[#0b1117] border border-[#D9B45A]/25 dark:border-slate-800 space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#5C5549] dark:text-slate-400">
                  <span className="font-semibold text-[#3F3A32] dark:text-slate-300 tabular-nums">
                    {isEnglish
                      ? `Surah ${exampleSurahLabel} · Ayah ${formatLocalizedDigits(ex.ayahNumber, lang)}`
                      : `سورة ${exampleSurahLabel} · آية ${ex.ayahNumber}`}
                  </span>
                  <div className="flex flex-wrap items-center gap-2">
                    {isSpeechSupported && (
                      <button
                        type="button"
                        aria-pressed={isPracticingThis}
                        onClick={() => onToggleVoicePractice(exAudioKey, ex.uthmani)}
                        className={`min-h-[40px] py-1.5 px-3 rounded-lg border text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A] ${
                          isPracticingThis
                            ? 'bg-[#D9B45A] border-[#8A6418] text-[#1B1A17]'
                            : 'bg-[#FBF7EE] dark:bg-slate-900 hover:bg-[#EFE6D1] dark:hover:bg-slate-800 border-[#D9B45A]/45 text-[#8A6418] dark:text-[#D9B45A]'
                        }`}
                      >
                        {isPracticingThis ? (
                          <>
                            <Square className="w-3 h-3 fill-current" />
                            <span>{isEnglish ? 'Stop Recitation' : 'إيقاف التلاوة'}</span>
                          </>
                        ) : (
                          <>
                            <Sparkles className="w-3.5 h-3.5" />
                            <span>{isEnglish ? 'Practice Aloud' : 'طبّق بصوتك'}</span>
                          </>
                        )}
                      </button>
                    )}

                    {isMicSupported && (
                      <button
                        type="button"
                        aria-pressed={isRecordingThis}
                        onClick={() => onToggleSelfRecording(exAudioKey)}
                        className={`min-h-[40px] py-1.5 px-3 rounded-lg border text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A] ${
                          isRecordingThis
                            ? 'bg-rose-500/20 border-rose-500/60 text-rose-700 dark:text-rose-200'
                            : 'bg-[#FBF7EE] dark:bg-slate-900 hover:bg-[#EFE6D1] dark:hover:bg-slate-800 border-[#D9B45A]/25 dark:border-slate-700 text-[#1B1A17] dark:text-slate-200'
                        }`}
                      >
                        {isRecordingThis ? (
                          <>
                            <Square className="w-3 h-3 fill-rose-500 text-rose-500" />
                            <span>{isEnglish ? 'Stop Recording' : 'إيقاف التسجيل'}</span>
                          </>
                        ) : (
                          <>
                            <Mic className="w-3.5 h-3.5 text-[#8A6418] dark:text-[#D9B45A]" />
                            <span>{isEnglish ? 'Record & Compare' : 'سجّل وقارن'}</span>
                          </>
                        )}
                      </button>
                    )}

                    {recordedUrl && !isRecordingThis && (
                      <button
                        type="button"
                        aria-pressed={isPlayingSelf}
                        onClick={() => onTogglePlaySelfRecording(exAudioKey)}
                        className="min-h-[40px] py-1.5 px-3 rounded-lg bg-emerald-600/15 dark:bg-emerald-600/20 border border-emerald-500/45 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-600/25 text-xs font-semibold flex items-center gap-1 cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
                      >
                        {isPlayingSelf ? (
                          <>
                            <Pause className="w-3 h-3" />
                            <span>{isEnglish ? 'Pause Recording' : 'إيقاف تسجيلي'}</span>
                          </>
                        ) : (
                          <>
                            <Play className="w-3 h-3 fill-current" />
                            <span>{isEnglish ? 'Play Recording' : 'سماع تسجيلي'}</span>
                          </>
                        )}
                      </button>
                    )}

                    <button
                      type="button"
                      aria-pressed={isPlayingThis}
                      onClick={() =>
                        onToggleExampleAudio(exAudioKey, ex.surahNumber, ex.ayahNumber)
                      }
                      className={`min-h-[40px] py-1.5 px-3 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A] ${
                        isPlayingThis
                          ? 'bg-[#D9B45A] text-[#1B1A17]'
                          : 'bg-[#1F3A6E] hover:bg-[#2E5499] text-[#F6EFDD]'
                      }`}
                    >
                      {isPlayingThis ? (
                        <>
                          <Pause className="w-3 h-3 fill-current" />
                          <span>{isEnglish ? 'Pause' : 'إيقاف'}</span>
                        </>
                      ) : (
                        <>
                          <Play className="w-3 h-3 fill-current text-[#D9B45A]" />
                          <span>{isEnglish ? 'Listen' : 'استمع'}</span>
                        </>
                      )}
                    </button>

                    {onNavigateToAyah && (
                      <button
                        type="button"
                        onClick={() => onNavigateToAyah(ex.surahNumber, ex.ayahNumber)}
                        className="min-h-[40px] py-1.5 px-3 rounded-lg bg-[#FBF7EE] dark:bg-slate-900 hover:bg-[#EFE6D1] dark:hover:bg-slate-800 border border-[#D9B45A]/25 dark:border-slate-700 text-xs text-[#1B1A17] dark:text-slate-200 flex items-center gap-1 cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
                      >
                        <span>{isEnglish ? 'In Mus’haf' : 'في المصحف'}</span>
                        <ExternalLink className="w-3 h-3 text-[#5C5549] dark:text-slate-400" />
                      </button>
                    )}
                  </div>
                </div>

                {/* Interactive Colored Uthmani Ayah */}
                <p
                  dir="rtl"
                  lang="ar"
                  onCopy={copyTextWithoutZwjHandler}
                  className="font-quran text-2xl sm:text-3xl leading-[2.5] text-center text-[#1B1A17] dark:text-slate-100"
                >
                  {ex.words.map((wordTokens, wIdx) => {
                    const isWordSelected =
                      inspectedWord?.exampleIndex === exIdx &&
                      inspectedWord?.wordIndex === wIdx;
                    const isWordMatchedByVoice =
                      practiceEval?.matchedRawIndices.includes(wIdx) ?? false;
                    return (
                      <React.Fragment key={wIdx}>
                        <button
                          type="button"
                          aria-pressed={isWordSelected}
                          onClick={() =>
                            setInspectedWord((prev) =>
                              prev &&
                              prev.exampleIndex === exIdx &&
                              prev.wordIndex === wIdx
                                ? null
                                : { exampleIndex: exIdx, wordIndex: wIdx }
                            )
                          }
                          className={`inline cursor-pointer rounded px-0.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A] ${
                            isWordSelected
                              ? 'bg-[#D9B45A]/25 ring-1 ring-[#D9B45A]'
                              : isWordMatchedByVoice
                              ? 'bg-emerald-500/20 ring-1 ring-emerald-500/70'
                              : 'hover:bg-[#EFE6D1] dark:hover:bg-slate-800/70'
                          }`}
                        >
                          {renderSafariSafeWordTokens(wordTokens, {
                            lang,
                            getClassName: (tok) => {
                              const matchesCurrentRule =
                                tok.rule && selectedRule.ruleTypes.includes(tok.rule);
                              if (!tok.rule) {
                                return isolateRuleColors
                                  ? 'text-[#9A8F7D] dark:text-slate-500'
                                  : undefined;
                              }
                              if (isolateRuleColors && !matchesCurrentRule) {
                                return 'text-[#9A8F7D] dark:text-slate-500';
                              }
                              return RULE_CLASS_MAP[tok.rule] || undefined;
                            },
                            getTooltip: (tok) => {
                              if (!tok.rule) return undefined;
                              const matchesCurrentRule =
                                selectedRule.ruleTypes.includes(tok.rule);
                              if (isolateRuleColors && !matchesCurrentRule) {
                                return undefined;
                              }
                              return getTajweedTokenTooltip(tok, lang);
                            },
                          })}
                        </button>
                        {wIdx < ex.words.length - 1 && ' '}
                      </React.Fragment>
                    );
                  })}
                </p>

                {(isPracticingThis || isRecordingThis || practiceEval || cardVoiceError) && (
                  <div className="p-2.5 rounded-lg bg-[#FBF7EE] dark:bg-slate-950/90 border border-[#D9B45A]/25 dark:border-slate-800 space-y-1.5 text-xs tabular-nums">
                    {cardVoiceError && (
                      <p className="text-amber-700 dark:text-amber-200">{cardVoiceError}</p>
                    )}
                    {(isPracticingThis || isRecordingThis || practiceEval) && (
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <AudioLevelMeter
                            isActive={isPracticingThis || isRecordingThis}
                            mediaStream={
                              isRecordingThis
                                ? activeMediaStream
                                : isPracticingThis
                                ? voiceMediaStream
                                : null
                            }
                            isSpeechDetected={isPracticingThis && isSpeechDetected}
                            activitySeed={cardTranscript.length}
                            tone={isRecordingThis ? 'rose' : 'gold'}
                          />
                          {isRecordingThis ? (
                            <span className="text-rose-700 dark:text-rose-300 font-semibold">
                              {isEnglish
                                ? 'Recording your voice for comparison…'
                                : 'جارٍ تسجيل صوتك للمقارنة…'}
                            </span>
                          ) : (
                            <span className="text-[#3F3A32] dark:text-slate-300 truncate max-w-full sm:max-w-md">
                              {isPracticingThis && isAnalyzingVoice
                                ? (isEnglish
                                    ? 'Analyzing your recitation…'
                                    : 'جارٍ تحليل تلاوتك بالصوت…')
                                : practiceEval?.isComplete
                                ? (isEnglish
                                    ? 'Masha’Allah! You completed the example recitation accurately'
                                    : 'ما شاء الله! أتممت تلاوة المثال وتطبيق الحكم بنجاح')
                                : cardTranscript
                                ? (isEnglish ? `Heard: “${cardTranscript}”` : `ما سُمع: «${cardTranscript}»`)
                                : isPracticingThis
                                ? (isEnglish
                                    ? 'Listening… please recite the example now'
                                    : 'أصغي لتلاوتك… تفضل بقراءة المثال الآن')
                                : (isEnglish ? 'Ready to practice again' : 'جاهز لإعادة التدريب')}
                            </span>
                          )}
                        </div>
                        {practiceEval && !isRecordingThis && (
                          <span
                            className={`font-bold ${
                              practiceEval.isComplete ? 'text-emerald-600 dark:text-emerald-400' : 'text-[#8A6418] dark:text-[#D9B45A]'
                            }`}
                          >
                            {isEnglish
                              ? `Word Match: ${formatLocalizedDigits(practiceEval.accuracyPercent, lang)}%`
                              : `مطابقة الكلمات: ${practiceEval.accuracyPercent}%`}
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                )}

                <p className="text-xs text-[#5C5549] dark:text-slate-300 text-center leading-relaxed">
                  {isEnglish ? ex.focusNoteEn || ex.focusNote : ex.focusNote}
                </p>

                {/* Inline Clicked Word Breakdown */}
                {selectedWordInThisEx && (
                  <div className="p-3 rounded-lg bg-[#FBF7EE] dark:bg-slate-900 border border-[#D9B45A]/30 dark:border-slate-700 text-xs space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-[#8A6418] dark:text-[#D9B45A]">
                        {isEnglish ? 'Word Breakdown:' : 'تفصيل الكلمة:'}{' '}
                        <span dir="rtl" lang="ar" className="font-quran text-lg text-[#1B1A17] dark:text-white">
                          {selectedWordInThisEx.map((t) => t.text).join('')}
                        </span>
                      </span>
                      <button
                        type="button"
                        onClick={() => setInspectedWord(null)}
                        className="min-h-[40px] px-2.5 rounded-lg flex items-center justify-center text-[#5C5549] dark:text-slate-400 hover:text-[#1B1A17] dark:hover:text-white hover:bg-[#EFE6D1] dark:hover:bg-slate-800 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
                      >
                        {isEnglish ? 'Close' : 'إغلاق'}
                      </button>
                    </div>
                    {selectedWordInThisEx.some((t) => t.rule) ? (
                      <div className="flex flex-wrap gap-2">
                        {selectedWordInThisEx
                          .filter((t) => Boolean(t.rule))
                          .map((tok, i) => (
                            <span
                              key={i}
                              className="px-2.5 py-1 rounded bg-white dark:bg-slate-950 border border-[#D9B45A]/20 dark:border-slate-800 text-[#1B1A17] dark:text-slate-200"
                            >
                              <strong
                                dir="rtl"
                                lang="ar"
                                className={`font-quran text-base me-1 ${
                                  tok.rule ? RULE_CLASS_MAP[tok.rule] : ''
                                }`}
                              >
                                {tok.text}
                              </strong>
                              {getTajweedTokenTooltip(tok, lang)}
                            </span>
                          ))}
                      </div>
                    ) : (
                      <span className="text-[#5C5549] dark:text-slate-400 block">
                        {isEnglish
                          ? 'Letters in this word are pronounced normally with no special Tajweed color rule.'
                          : 'حروف هذه الكلمة تُنطق بالإظهار الأصلي دون حكم تلوين خاص.'}
                      </span>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Common Mistakes vs Correct Articulation */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-[#D9B45A]/20 dark:border-slate-800">
        <div className="p-4 rounded-xl bg-rose-50 dark:bg-rose-950/20 border border-rose-500/25 space-y-1.5">
          <div className="flex items-center gap-1.5 text-xs font-bold text-rose-700 dark:text-rose-300">
            <X className="w-4 h-4 shrink-0" />
            <span>{isEnglish ? 'Common Mistake to Avoid' : 'خطأ شائع يُحذَر منه'}</span>
          </div>
          <p className="text-xs text-[#3F3A32] dark:text-slate-200 leading-relaxed">
            {isEnglish
              ? selectedRule.commonMistake.mistakeEn || selectedRule.commonMistake.mistake
              : selectedRule.commonMistake.mistake}
          </p>
        </div>

        <div className="p-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/20 border border-emerald-500/25 space-y-1.5">
          <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-700 dark:text-emerald-300">
            <Check className="w-4 h-4 shrink-0" />
            <span>{isEnglish ? 'Correct Articulation' : 'الأداء الصحيح'}</span>
          </div>
          <p className="text-xs text-[#3F3A32] dark:text-slate-200 leading-relaxed">
            {isEnglish
              ? selectedRule.commonMistake.correctionEn || selectedRule.commonMistake.correction
              : selectedRule.commonMistake.correction}
          </p>
        </div>
      </div>

      {/* Practical Acoustic Benefit */}
      <div className="text-xs text-[#3F3A32] dark:text-slate-300 leading-relaxed pt-1">
        <strong className="text-[#8A6418] dark:text-[#D9B45A]">
          {isEnglish ? 'Acoustic & Aesthetic Impact: ' : 'الأثر الصوتي والجمالي: '}
        </strong>
        {getTajweedRuleBenefit(selectedRule, lang)}
      </div>
    </div>
  );
};
