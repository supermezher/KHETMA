import React from 'react';
import { Check, Copy, Trophy } from 'lucide-react';
import { sanitizeAyahText } from '../../data/quranService';
import {
  FillBlankQuizPrompt,
  LinkingQuizPrompt,
  QuizMode,
} from '../../utils/memorizationHelpers';
import { handleTabListKeyNavigation } from '../../utils/phase9Helpers';
import { toArabicIndic } from '../khatma/KhatmaRing';
import { formatLocalizedDigits, useLanguage } from '../../utils/i18n';

interface MemorizationQuizPanelProps {
  surahNumber: number;
  quizMode: QuizMode;
  quizTabRefs: React.MutableRefObject<Record<string, HTMLButtonElement | null>>;
  baseLinkingPrompts: LinkingQuizPrompt[];
  baseFillBlankPrompts: FillBlankQuizPrompt[];
  activeQuizPrompts: Array<LinkingQuizPrompt | FillBlankQuizPrompt>;
  activeQuizItem: LinkingQuizPrompt | FillBlankQuizPrompt | null;
  quizIndex: number;
  selectedQuizAnswer: string | number | null;
  quizScore: { correct: number; total: number };
  quizFinished: boolean;
  missedQuizIds: string[];
  copiedSessionSummary: boolean;
  onSwitchQuizMode: (nextMode: QuizMode) => void;
  onPickQuizOption: (
    chosenValue: string | number,
    promptId: string,
    correctVal: string | number,
    targetAyahNum: number
  ) => void;
  onAdvanceQuiz: () => void;
  onRestartQuiz: (missedOnly?: boolean) => void;
  onCopySessionSummary: () => void;
}

export const MemorizationQuizPanel: React.FC<MemorizationQuizPanelProps> = ({
  surahNumber,
  quizMode,
  quizTabRefs,
  baseLinkingPrompts,
  baseFillBlankPrompts,
  activeQuizPrompts,
  activeQuizItem,
  quizIndex,
  selectedQuizAnswer,
  quizScore,
  quizFinished,
  missedQuizIds,
  copiedSessionSummary,
  onSwitchQuizMode,
  onPickQuizOption,
  onAdvanceQuiz,
  onRestartQuiz,
  onCopySessionSummary,
}) => {
  const { lang, isEnglish, t } = useLanguage();

  return (
    <div
      role="tabpanel"
      id="hifz-study-panel-linking-quiz"
      aria-labelledby="hifz-study-tab-linking-quiz"
      className="p-5 sm:p-6 flex-1 overflow-y-auto space-y-5 bg-[#FBF7EE] dark:bg-[radial-gradient(ellipse_at_top,_rgba(31,58,110,0.18),_rgba(13,18,26,0.96))]"
    >
      {/* Sub-mode Toggle */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          role="tablist"
          aria-label={t('نوع اختبار التثبيت', 'Retention quiz type')}
          className="flex bg-white dark:bg-slate-950 p-1 rounded-xl border border-[#D9B45A]/30 dark:border-slate-800 text-xs"
        >
          {(
            [
              {
                id: 'next-ayah' as const,
                label: t('ربط أوائل الآيات', 'Next Ayah Linking'),
                disabled: baseLinkingPrompts.length === 0,
              },
              {
                id: 'fill-blank' as const,
                label: t('إكمال الكلمة الناقصة', 'Fill Missing Word'),
                disabled: baseFillBlankPrompts.length === 0,
              },
            ]
          ).map((qTab, _idx, arr) => {
            const isSelected = quizMode === qTab.id;
            const enabledQuizTabs = arr.filter((item) => !item.disabled).map((item) => item.id);
            return (
              <button
                key={qTab.id}
                id={`hifz-quiz-tab-${qTab.id}`}
                ref={(el) => {
                  quizTabRefs.current[qTab.id] = el;
                }}
                type="button"
                role="tab"
                aria-selected={isSelected}
                aria-controls="hifz-quiz-panel"
                tabIndex={isSelected ? 0 : -1}
                disabled={qTab.disabled}
                onClick={() => onSwitchQuizMode(qTab.id)}
                onKeyDown={(e) => {
                  const curPos = enabledQuizTabs.indexOf(qTab.id);
                  if (curPos === -1) return;
                  if (
                    handleTabListKeyNavigation(
                      curPos,
                      e.key,
                      enabledQuizTabs,
                      !isEnglish,
                      onSwitchQuizMode,
                      quizTabRefs.current
                    )
                  ) {
                    e.preventDefault();
                  }
                }}
                className={`min-h-[40px] py-1.5 px-3 rounded-lg font-bold transition-colors disabled:opacity-40 cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A] ${
                  isSelected
                    ? 'bg-[#D9B45A] text-[#10161f]'
                    : 'text-[#4B4539] dark:text-slate-300 hover:text-[#1B1A17] dark:hover:text-white'
                }`}
              >
                {qTab.label}
              </button>
            );
          })}
        </div>

        <span className="text-xs text-[#8A6418] dark:text-[#D9B45A] font-bold tabular-nums">
          {t('النتيجة:', 'Score:')} {formatLocalizedDigits(quizScore.correct, lang)} /{' '}
          {formatLocalizedDigits(quizScore.total, lang)}
        </span>
      </div>

      <div
        role="tabpanel"
        id="hifz-quiz-panel"
        aria-labelledby={`hifz-quiz-tab-${quizMode}`}
      >
        {quizFinished ? (
          <div className="max-w-lg mx-auto my-6 p-6 rounded-2xl bg-white dark:bg-[#0d121a] border border-[#D9B45A]/45 dark:border-[#D9B45A]/35 text-center space-y-4">
            <div className="w-14 h-14 rounded-2xl bg-[#1F3A6E] dark:bg-[#1F3A6E]/55 border border-[#D9B45A]/45 text-[#D9B45A] flex items-center justify-center mx-auto">
              <Trophy className="w-7 h-7" />
            </div>
            <div className="space-y-1">
              <h3 className="text-lg font-bold text-[#1B1A17] dark:text-[#F6EFDD]">
                {t('اكتملت جولة التثبيت!', 'Retention Round Complete!')}
              </h3>
              <p className="text-xs text-[#4B4539] dark:text-slate-300 tabular-nums">
                {t('أجبت إجابة صحيحة في', 'You answered')}{' '}
                <strong className="text-emerald-700 dark:text-emerald-400">
                  {formatLocalizedDigits(quizScore.correct, lang)}
                </strong>{' '}
                {t('من أصل', 'out of')}{' '}
                <strong className="text-[#1B1A17] dark:text-[#F6EFDD]">
                  {formatLocalizedDigits(quizScore.total, lang)}
                </strong>{' '}
                {t('أسئلة (نسبة الدقة:', 'questions correctly (Accuracy:')}{' '}
                {formatLocalizedDigits(
                  quizScore.total > 0
                    ? Math.round((quizScore.correct / quizScore.total) * 100)
                    : 100,
                  lang
                )}
                {t('٪)', '%)')}
              </p>
            </div>

            {missedQuizIds.length > 0 && (
              <p className="text-xs text-amber-900 dark:text-amber-300 bg-amber-50 dark:bg-amber-500/10 border border-amber-300 dark:border-amber-500/30 rounded-xl px-3 py-2">
                {t(
                  `تمت جدولة الآيات التي أخطأت فيها (${toArabicIndic(missedQuizIds.length)}) تلقائياً للمراجعة غداً.`,
                  `Missed Ayahs (${missedQuizIds.length}) were automatically scheduled for review tomorrow.`
                )}
              </p>
            )}

            <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
              {missedQuizIds.length > 0 && (
                <button
                  type="button"
                  onClick={() => onRestartQuiz(true)}
                  className="min-h-[40px] px-4 py-2 rounded-xl bg-amber-100 dark:bg-amber-500/20 hover:bg-amber-200 dark:hover:bg-amber-500/30 border border-amber-400 dark:border-amber-500/45 text-amber-950 dark:text-amber-200 text-xs font-bold cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
                >
                  {t(
                    `مراجعة الأخطاء فقط (${toArabicIndic(missedQuizIds.length)})`,
                    `Review Missed Only (${missedQuizIds.length})`
                  )}
                </button>
              )}
              <button
                type="button"
                onClick={() => onRestartQuiz(false)}
                className="min-h-[40px] px-5 py-2 rounded-xl bg-[#1F3A6E] hover:bg-[#2E5499] border border-[#648CD4]/50 text-[#F6EFDD] text-xs font-bold cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
              >
                {t('اختبار جديد في النطاق', 'New Quiz in Range')}
              </button>
              <button
                type="button"
                onClick={onCopySessionSummary}
                className="min-h-[40px] px-4 py-2 rounded-xl bg-[#F6EFDD] hover:bg-[#EFE6D1] dark:bg-slate-900 dark:hover:bg-slate-800 border border-[#D9B45A]/35 dark:border-slate-700 text-[#1B1A17] dark:text-[#F6EFDD] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
              >
                {copiedSessionSummary ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                    <span>{t('تم نسخ الملخص', 'Summary Copied')}</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5 text-[#8A6418] dark:text-[#D9B45A]" />
                    <span>{t('نسخ النتيجة', 'Copy Result')}</span>
                  </>
                )}
              </button>
            </div>
          </div>
        ) : activeQuizItem ? (
          <div className="space-y-4">
            <div className="flex items-center justify-between text-xs text-[#6B6251] dark:text-slate-400 tabular-nums">
              <span>
                {t('السؤال', 'Question')} {formatLocalizedDigits(quizIndex + 1, lang)}{' '}
                {t('من', 'of')} {formatLocalizedDigits(activeQuizPrompts.length, lang)} ·{' '}
                {quizMode === 'next-ayah'
                  ? t(
                      'اختر الآية التي تلي الآية المعروضة',
                      'Select the Ayah that follows the shown verse'
                    )
                  : t('اختر الكلمة الصحيحة لإتمام الآية', 'Select the correct missing word')}
              </span>
            </div>

            {/* Prompt Display */}
            {'promptAyah' in activeQuizItem ? (
              <div className="p-5 rounded-2xl bg-white dark:bg-[#0d121a] border border-[#D9B45A]/30 dark:border-slate-800 text-center space-y-2">
                <span className="text-xs text-[#8A6418] dark:text-[#D9B45A] font-semibold">
                  {t('الآية', 'Ayah')}{' '}
                  {formatLocalizedDigits(activeQuizItem.promptAyah.numberInSurah, lang)}
                </span>
                <p
                  dir="rtl"
                  lang="ar"
                  className="font-quran text-2xl text-[#1B1A17] dark:text-[#F6EFDD] leading-loose"
                >
                  ﴿{' '}
                  {sanitizeAyahText(
                    activeQuizItem.promptAyah.text,
                    surahNumber,
                    activeQuizItem.promptAyah.numberInSurah
                  )}{' '}
                  ﴾
                </p>
              </div>
            ) : (
              <div className="p-5 rounded-2xl bg-white dark:bg-[#0d121a] border border-[#D9B45A]/30 dark:border-slate-800 text-center space-y-2">
                <span className="text-xs text-[#8A6418] dark:text-[#D9B45A] font-semibold">
                  {t('الآية', 'Ayah')}{' '}
                  {formatLocalizedDigits(activeQuizItem.ayah.numberInSurah, lang)}
                </span>
                <p
                  dir="rtl"
                  lang="ar"
                  className="font-quran text-2xl text-[#1B1A17] dark:text-[#F6EFDD] leading-loose flex flex-wrap items-center justify-center gap-2"
                >
                  {activeQuizItem.maskedWords.map((w, idx) =>
                    idx === activeQuizItem.blankIndex ? (
                      <span
                        key={idx}
                        className="inline-flex items-center justify-center min-w-[5rem] px-3 py-0.5 rounded-xl bg-[#1F3A6E]/10 dark:bg-[#1F3A6E]/55 border border-[#D9B45A] text-[#1F3A6E] dark:text-[#D9B45A] text-lg font-sans font-bold"
                      >
                        {selectedQuizAnswer !== null ? activeQuizItem.correctWord : '؟ .....'}
                      </span>
                    ) : (
                      <span key={idx}>{w}</span>
                    )
                  )}
                </p>
              </div>
            )}

            {/* Options */}
            {'promptAyah' in activeQuizItem ? (
              <div className="space-y-2.5">
                {activeQuizItem.options.map((opt) => {
                  const isAnswered = selectedQuizAnswer !== null;
                  const isCorrectOpt = opt.numberInSurah === activeQuizItem.answerAyah.numberInSurah;
                  const isChosen = selectedQuizAnswer === opt.numberInSurah;

                  let style =
                    'bg-white dark:bg-[#0d121a]/80 border-[#D9B45A]/25 dark:border-slate-800 text-[#1B1A17] dark:text-slate-200 hover:border-[#D9B45A]';
                  if (isAnswered) {
                    if (isCorrectOpt)
                      style =
                        'bg-emerald-50 dark:bg-emerald-950/75 border-emerald-500 text-emerald-900 dark:text-emerald-100';
                    else if (isChosen)
                      style =
                        'bg-rose-50 dark:bg-rose-950/75 border-rose-500 text-rose-900 dark:text-rose-100';
                  }

                  return (
                    <button
                      key={opt.numberInSurah}
                      type="button"
                      dir="rtl"
                      lang="ar"
                      onClick={() =>
                        onPickQuizOption(
                          opt.numberInSurah,
                          activeQuizItem.id,
                          activeQuizItem.answerAyah.numberInSurah,
                          activeQuizItem.answerAyah.numberInSurah
                        )
                      }
                      className={`w-full p-4 rounded-xl border text-right font-quran text-xl leading-relaxed transition-all cursor-pointer flex items-center justify-between gap-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A] ${style}`}
                    >
                      <span>{sanitizeAyahText(opt.text, surahNumber, opt.numberInSurah)}</span>
                      {isAnswered && (
                        <span className="text-xs font-sans font-bold text-[#8A6418] dark:text-[#D9B45A] shrink-0 tabular-nums">
                          ﴿{toArabicIndic(opt.numberInSurah)}﴾
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {activeQuizItem.options.map((wordOpt, idx) => {
                  const isAnswered = selectedQuizAnswer !== null;
                  const isCorrectOpt = wordOpt === activeQuizItem.correctWord;
                  const isChosen = selectedQuizAnswer === wordOpt;

                  let style =
                    'bg-white dark:bg-[#0d121a]/80 border-[#D9B45A]/25 dark:border-slate-800 text-[#1B1A17] dark:text-[#F6EFDD] hover:border-[#D9B45A]';
                  if (isAnswered) {
                    if (isCorrectOpt)
                      style =
                        'bg-emerald-50 dark:bg-emerald-950/75 border-emerald-500 text-emerald-900 dark:text-emerald-100';
                    else if (isChosen)
                      style =
                        'bg-rose-50 dark:bg-rose-950/75 border-rose-500 text-rose-900 dark:text-rose-100';
                  }

                  return (
                    <button
                      key={`${wordOpt}-${idx}`}
                      type="button"
                      dir="rtl"
                      lang="ar"
                      onClick={() =>
                        onPickQuizOption(
                          wordOpt,
                          activeQuizItem.id,
                          activeQuizItem.correctWord,
                          activeQuizItem.ayah.numberInSurah
                        )
                      }
                      className={`p-4 rounded-xl border text-center font-quran text-2xl transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A] ${style}`}
                    >
                      {wordOpt}
                    </button>
                  );
                })}
              </div>
            )}

            {/* Answer Feedback & Next Button */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
              <span className="text-xs text-[#4B4539] dark:text-slate-300">
                {selectedQuizAnswer !== null &&
                  ('promptAyah' in activeQuizItem
                    ? selectedQuizAnswer === activeQuizItem.answerAyah.numberInSurah
                      ? t('أحسنت! ربط متقن للآية التالية.', 'Well done! Accurate Ayah linking.')
                      : t(
                          `الإجابة الصحيحة هي الآية ${toArabicIndic(
                            activeQuizItem.answerAyah.numberInSurah
                          )}، وتمت جدولتها للمراجعة غداً.`,
                          `Correct answer is Ayah ${activeQuizItem.answerAyah.numberInSurah}; scheduled for review tomorrow.`
                        )
                    : selectedQuizAnswer === activeQuizItem.correctWord
                      ? t('أحسنت! إتمام دقيق للآية.', 'Well done! Accurate word completion.')
                      : t(
                          `الكلمة الصحيحة هي «${activeQuizItem.correctWord}»، وتمت جدولة الآية للمراجعة غداً.`,
                          `Correct word is "${activeQuizItem.correctWord}"; Ayah scheduled for tomorrow.`
                        ))}
              </span>
              <button
                type="button"
                disabled={selectedQuizAnswer === null}
                onClick={onAdvanceQuiz}
                className="min-h-[40px] py-2 px-5 rounded-xl bg-[#1F3A6E] hover:bg-[#2E5499] border border-[#648CD4]/50 text-[#F6EFDD] text-xs font-bold disabled:opacity-40 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
              >
                {quizIndex + 1 < activeQuizPrompts.length
                  ? t('السؤال التالي', 'Next Question')
                  : t('عرض النتيجة', 'View Result')}
              </button>
            </div>
          </div>
        ) : (
          <div className="py-10 text-center text-xs text-[#6B6251] dark:text-slate-400">
            {t(
              'اختر نطاقاً يحتوي على آيتين على الأقل لتفعيل الاختبار.',
              'Select a range of at least two Ayahs to start the quiz.'
            )}
          </div>
        )}
      </div>
    </div>
  );
};
