import React from 'react';
import { Inbox, Mic, Play, RotateCcw, Sparkles, Square, Star, Trash2 } from 'lucide-react';
import { SURAHS_LIST, getSurahFullTitle } from '../../data/quranMetadata';
import {
  RemoteCircleSupervisorSession,
  RemoteVoiceSubmission,
  deleteKidSubmissionApi,
} from '../../data/kidsCircleApiService';
import { toArabicIndic } from '../khatma/KhatmaRing';
import { AudioLevelMeter } from '../AudioLevelMeter';
import { KIDS_INBOX_TABS } from '../../utils/phase11Helpers';
import { handleTabListKeyNavigation } from '../../utils/phase9Helpers';
import { useLanguage } from '../../utils/i18n';

interface SupervisorVoiceInboxProps {
  supervisorSession: RemoteCircleSupervisorSession;
  remoteSubmissions: RemoteVoiceSubmission[];
  setRemoteSubmissions: React.Dispatch<React.SetStateAction<RemoteVoiceSubmission[]>>;
  filteredSubmissions: RemoteVoiceSubmission[];
  pendingInboxCount: number;
  inboxFilter: 'pending' | 'all';
  setInboxFilter: React.Dispatch<React.SetStateAction<'pending' | 'all'>>;
  inboxTabRefs: React.MutableRefObject<Record<'pending' | 'all', HTMLButtonElement | null>>;
  playingRemoteAudioId: string | null;
  recordingForSubId: string | null;
  supervisorAudioDraftMap: Record<string, string>;
  evaluatingSubId: string | null;
  confirmDeleteSubId: string | null;
  setConfirmDeleteSubId: React.Dispatch<React.SetStateAction<string | null>>;
  deletingSubId: string | null;
  setDeletingSubId: React.Dispatch<React.SetStateAction<string | null>>;
  reviewTextMap: Record<string, string>;
  setReviewTextMap: React.Dispatch<React.SetStateAction<Record<string, string>>>;
  reviewingSubId: string | null;
  activeSupStream: MediaStream | null;
  displayKidName: (name: string) => string;
  onAutoEvaluateSubmission: (sub: RemoteVoiceSubmission) => void;
  onPlayRemoteAudioUrl: (audioId: string, srcUrl?: string) => void;
  onToggleSupervisorVoiceDraft: (subId: string) => void;
  onReviewRemoteSubmission: (subId: string, status: 'approved' | 'retry') => void;
  setRemoteSuccessMsg: (msg: string | null) => void;
  setRemoteError: (msg: string | null) => void;
}

export const SupervisorVoiceInbox: React.FC<SupervisorVoiceInboxProps> = ({
  supervisorSession,
  remoteSubmissions,
  setRemoteSubmissions,
  filteredSubmissions,
  pendingInboxCount,
  inboxFilter,
  setInboxFilter,
  inboxTabRefs,
  playingRemoteAudioId,
  recordingForSubId,
  supervisorAudioDraftMap,
  evaluatingSubId,
  confirmDeleteSubId,
  setConfirmDeleteSubId,
  deletingSubId,
  setDeletingSubId,
  reviewTextMap,
  setReviewTextMap,
  reviewingSubId,
  activeSupStream,
  displayKidName,
  onAutoEvaluateSubmission,
  onPlayRemoteAudioUrl,
  onToggleSupervisorVoiceDraft,
  onReviewRemoteSubmission,
  setRemoteSuccessMsg,
  setRemoteError,
}) => {
  const { lang, isEnglish, t } = useLanguage();

  return (
    <div className="rounded-2xl bg-[#FBF7EE] dark:bg-[#10161f] border border-[#D9B45A]/30 dark:border-slate-800 p-4 sm:p-5 space-y-4 flex flex-col">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-base font-bold text-[#1B1A17] dark:text-[#F6EFDD] flex items-center gap-2">
          <Inbox className="w-4 h-4 text-[#8A6418] dark:text-[#D9B45A]" />
          <span>{t('صندوق التسميع الصوتي', 'Voice Recitation Inbox')}</span>
        </h3>
        <div
          role="tablist"
          aria-label={t('تصفية صندوق التسميع', 'Voice inbox filter')}
          className="flex items-center gap-1 p-1 rounded-xl bg-white dark:bg-slate-950 border border-[#D9B45A]/25 dark:border-slate-800"
        >
          <button
            id="kids-inbox-tab-pending"
            ref={(el) => {
              inboxTabRefs.current.pending = el;
            }}
            type="button"
            role="tab"
            aria-selected={inboxFilter === 'pending'}
            aria-controls="kids-inbox-panel"
            tabIndex={inboxFilter === 'pending' ? 0 : -1}
            onClick={() => setInboxFilter('pending')}
            onKeyDown={(e) => {
              if (
                handleTabListKeyNavigation(
                  0,
                  e.key,
                  KIDS_INBOX_TABS,
                  !isEnglish,
                  setInboxFilter,
                  inboxTabRefs.current
                )
              ) {
                e.preventDefault();
              }
            }}
            className={`min-h-[40px] px-3 py-1.5 rounded-lg text-[11px] font-bold cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A] ${
              inboxFilter === 'pending'
                ? 'bg-[#1F3A6E] text-[#F6EFDD]'
                : 'text-[#6B6251] dark:text-slate-400 hover:text-[#1B1A17] dark:hover:text-white'
            }`}
          >
            {t(`قيد الانتظار (${toArabicIndic(pendingInboxCount)})`, `Pending (${pendingInboxCount})`)}
          </button>
          <button
            id="kids-inbox-tab-all"
            ref={(el) => {
              inboxTabRefs.current.all = el;
            }}
            type="button"
            role="tab"
            aria-selected={inboxFilter === 'all'}
            aria-controls="kids-inbox-panel"
            tabIndex={inboxFilter === 'all' ? 0 : -1}
            onClick={() => setInboxFilter('all')}
            onKeyDown={(e) => {
              if (
                handleTabListKeyNavigation(
                  1,
                  e.key,
                  KIDS_INBOX_TABS,
                  !isEnglish,
                  setInboxFilter,
                  inboxTabRefs.current
                )
              ) {
                e.preventDefault();
              }
            }}
            className={`min-h-[40px] px-3 py-1.5 rounded-lg text-[11px] font-bold cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A] ${
              inboxFilter === 'all'
                ? 'bg-[#1F3A6E] text-[#F6EFDD]'
                : 'text-[#6B6251] dark:text-slate-400 hover:text-[#1B1A17] dark:hover:text-white'
            }`}
          >
            {t(`الكل (${toArabicIndic(remoteSubmissions.length)})`, `All (${remoteSubmissions.length})`)}
          </button>
        </div>
      </div>

      <div
        id="kids-inbox-panel"
        role="tabpanel"
        aria-labelledby={`kids-inbox-tab-${inboxFilter}`}
      >
        {filteredSubmissions.length === 0 ? (
          <div className="p-8 rounded-xl bg-white dark:bg-slate-950/70 border border-[#D9B45A]/20 dark:border-slate-800 text-center text-xs text-[#6B6251] dark:text-slate-400">
            {inboxFilter === 'pending'
              ? t('لا توجد تسجيلات صوتية جديدة بانتظار المراجعة حالياً.', 'No new voice recordings awaiting review.')
              : t('لم يُرسل الأطفال أي تسجيلات تسميع صوتية بعد.', 'Children have not sent any voice recordings yet.')}
          </div>
        ) : (
          <div className="space-y-3 max-h-[460px] overflow-y-auto pe-1">
            {filteredSubmissions.map((sub) => {
              const sMeta = SURAHS_LIST.find((x) => x.number === sub.surahNumber);
              const subSurahTitle = sMeta ? getSurahFullTitle(sMeta, lang) : `${t('سورة', 'Surah')} ${sub.surahNumber}`;
              const isPlayingClip = playingRemoteAudioId === sub.id;
              const isSupRecording = recordingForSubId === sub.id;
              const hasSupAudio = Boolean(supervisorAudioDraftMap[sub.id]);

              return (
                <div
                  key={sub.id}
                  className="p-3.5 rounded-xl bg-white dark:bg-slate-950/85 border border-[#D9B45A]/25 dark:border-slate-800 space-y-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-sm font-bold text-[#1B1A17] dark:text-[#F6EFDD] flex items-center gap-2">
                        <span>{displayKidName(sub.kidName)}</span>
                        <span
                          className={`text-[11px] px-2 py-0.5 rounded-md font-semibold ${
                            sub.status === 'approved'
                              ? 'bg-emerald-50 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300 border border-emerald-400 dark:border-emerald-500/35'
                              : sub.status === 'retry'
                              ? 'bg-amber-50 dark:bg-amber-950 text-amber-900 dark:text-amber-300 border border-amber-400 dark:border-amber-500/35'
                              : 'bg-sky-50 dark:bg-sky-950 text-sky-900 dark:text-sky-200 border border-sky-300 dark:border-sky-500/35'
                          }`}
                        >
                          {sub.status === 'approved'
                            ? t('مُتقن', 'Mastered')
                            : sub.status === 'retry'
                            ? t('توصية إعادة', 'Retry Suggested')
                            : t('بانتظار المراجعة', 'Pending Review')}
                        </span>
                      </div>
                      <div className="text-[11px] text-[#6B6251] dark:text-slate-400 tabular-nums mt-0.5">
                        {t(
                          `${subSurahTitle} · الآية ${toArabicIndic(sub.ayahNumber)} · المدة ${toArabicIndic(sub.durationSec)} ث`,
                          `${subSurahTitle} · Ayah ${sub.ayahNumber} · ${sub.durationSec}s`
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        disabled={evaluatingSubId === sub.id}
                        onClick={() => void onAutoEvaluateSubmission(sub)}
                        title={t('تشغيل التقييم الآلي للتسجيل', 'Run automatic recitation evaluation')}
                        className="min-h-[40px] px-3 py-2 rounded-xl bg-[#F3E9D2] dark:bg-slate-900 hover:bg-[#eadbbb] dark:hover:bg-slate-800 border border-[#D9B45A]/35 text-[#8A6418] dark:text-[#D9B45A] text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
                      >
                        <Sparkles className={`w-3.5 h-3.5 ${evaluatingSubId === sub.id ? 'animate-spin' : ''}`} />
                        <span>
                          {evaluatingSubId === sub.id
                            ? t('جارٍ التحليل...', 'Analyzing...')
                            : sub.autoEvaluation?.status === 'evaluated'
                            ? t('إعادة التحليل', 'Re-check')
                            : t('تحليل آلي', 'Auto Check')}
                        </span>
                      </button>

                      {(() => {
                        const clipSrc = sub.audioUrl || sub.cloudAudioUrl || sub.audioDataUrl;
                        return (
                          <button
                            type="button"
                            disabled={!clipSrc}
                            onClick={() => onPlayRemoteAudioUrl(sub.id, clipSrc)}
                            className="min-h-[40px] px-3.5 py-2 rounded-xl bg-[#D9B45A] text-[#1B1A17] text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
                          >
                            {isPlayingClip ? <Square className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                            <span>{isPlayingClip ? t('إيقاف', 'Stop') : t('استماع', 'Listen')}</span>
                          </button>
                        );
                      })()}

                      {confirmDeleteSubId === sub.id ? (
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            disabled={deletingSubId === sub.id}
                            onClick={async () => {
                              setDeletingSubId(sub.id);
                              try {
                                await deleteKidSubmissionApi(
                                  supervisorSession.circleCode,
                                  sub.id,
                                  { adminKey: supervisorSession.adminKey }
                                );
                                setRemoteSubmissions((prev) =>
                                  prev.filter((item) => item.id !== sub.id)
                                );
                                setConfirmDeleteSubId(null);
                                setRemoteSuccessMsg(
                                  t('تم حذف التسجيل الصوتي نهائياً.', 'Voice recording deleted permanently.')
                                );
                              } catch (err) {
                                setRemoteError(
                                  err instanceof Error
                                    ? err.message
                                    : t('تعذر حذف التسجيل.', 'Failed to delete recording.')
                                );
                              } finally {
                                setDeletingSubId(null);
                              }
                            }}
                            className="min-h-[36px] px-2.5 rounded-lg bg-rose-700 hover:bg-rose-800 text-white text-[11px] font-bold cursor-pointer disabled:opacity-50"
                          >
                            {deletingSubId === sub.id ? '...' : t('تأكيد', 'Delete')}
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteSubId(null)}
                            className="min-h-[36px] px-2 rounded-lg border border-slate-400/40 text-[11px] font-bold cursor-pointer"
                          >
                            {t('إلغاء', 'Cancel')}
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteSubId(sub.id)}
                          aria-label={t('حذف هذا التسجيل الصوتي', 'Delete this voice recording')}
                          title={t('حذف هذا التسجيل الصوتي', 'Delete this voice recording')}
                          className="min-w-[38px] min-h-[40px] rounded-xl bg-rose-50 dark:bg-rose-950/40 hover:bg-rose-100 dark:hover:bg-rose-950/70 border border-rose-300/70 dark:border-rose-500/35 text-rose-700 dark:text-rose-300 flex items-center justify-center cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Automatic Recitation Evaluation Preview */}
                  {sub.autoEvaluation && (
                    <div className="p-2.5 rounded-xl bg-[#FBF7EE] dark:bg-slate-900/80 border border-[#D9B45A]/25 dark:border-slate-800 space-y-1.5 text-xs">
                      {sub.autoEvaluation.status === 'evaluated' ? (
                        <>
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span
                              className={`px-2 py-0.5 rounded-lg text-[11px] font-bold tabular-nums border ${
                                sub.autoEvaluation.accuracyPercent >= 85
                                  ? 'bg-emerald-50 dark:bg-emerald-950/60 border-emerald-400/50 text-emerald-800 dark:text-emerald-200'
                                  : sub.autoEvaluation.accuracyPercent >= 50
                                  ? 'bg-amber-50 dark:bg-amber-950/60 border-amber-400/50 text-amber-800 dark:text-amber-200'
                                  : 'bg-rose-50 dark:bg-rose-950/60 border-rose-400/50 text-rose-800 dark:text-rose-200'
                              }`}
                            >
                              {t(
                                `التقييم الآلي: ${toArabicIndic(sub.autoEvaluation.accuracyPercent)}٪ (${toArabicIndic(sub.autoEvaluation.matchedCount)}/${toArabicIndic(sub.autoEvaluation.totalExpectedWords)} كلمات)`,
                                `Auto Score: ${sub.autoEvaluation.accuracyPercent}% (${sub.autoEvaluation.matchedCount}/${sub.autoEvaluation.totalExpectedWords} words)`
                              )}
                            </span>
                          </div>
                          {sub.autoEvaluation.transcript && (
                            <p className="text-[11px] text-[#4B4539] dark:text-slate-300 leading-relaxed" dir="rtl">
                              <span className="font-semibold text-[#8A6418] dark:text-[#D9B45A]">
                                {t('النص الملتقط:', 'Captured:')}{' '}
                              </span>
                              {sub.autoEvaluation.transcript}
                            </p>
                          )}
                          {sub.autoEvaluation.missedWords.length > 0 && (
                            <div className="flex flex-wrap items-center gap-1 pt-0.5">
                              <span className="text-[10px] font-semibold text-amber-800 dark:text-amber-300">
                                {t('كلمات تحتاج مراجعة:', 'Words to check:')}
                              </span>
                              {sub.autoEvaluation.missedWords.slice(0, 6).map((w, wIdx) => (
                                <span
                                  key={`${sub.id}-miss-${wIdx}`}
                                  className="px-1.5 py-0.5 rounded bg-amber-100 dark:bg-amber-950/70 text-amber-950 dark:text-amber-200 font-quran text-xs"
                                >
                                  {w}
                                </span>
                              ))}
                            </div>
                          )}
                        </>
                      ) : (
                        <p className="text-[11px] text-[#6B6251] dark:text-slate-400">
                          {sub.autoEvaluation.note ||
                            t(
                              'التقييم الآلي غير متاح حالياً لهذا التسجيل.',
                              'Automatic evaluation is currently unavailable for this recording.'
                            )}
                        </p>
                      )}
                    </div>
                  )}

                  {/* Supervisor Feedback Controls */}
                  <div className="space-y-2 pt-2 border-t border-[#D9B45A]/20 dark:border-slate-800/80">
                    <div className="flex flex-wrap gap-2 items-center">
                      <input
                        type="text"
                        value={reviewTextMap[sub.id] ?? sub.supervisorFeedbackText ?? ''}
                        onChange={(e) =>
                          setReviewTextMap((prev) => ({
                            ...prev,
                            [sub.id]: e.target.value,
                          }))
                        }
                        placeholder={t('رسالة تشجيعية أو ملاحظة قصيرة للطفل...', 'Encouraging message or short note for the child...')}
                        className="flex-1 min-w-[160px] min-h-[40px] px-3 rounded-lg bg-[#FBF7EE] dark:bg-slate-900 border border-[#D9B45A]/25 dark:border-slate-800 text-xs text-[#1B1A17] dark:text-[#F6EFDD] focus:border-[#D9B45A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
                      />
                      <button
                        type="button"
                        onClick={() => onToggleSupervisorVoiceDraft(sub.id)}
                        title={t('تسجيل توجيه صوتي قصير للطفل', 'Record a short voice note for the child')}
                        className={`min-h-[40px] px-3 rounded-lg border text-xs font-bold flex items-center gap-1.5 cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A] ${
                          isSupRecording
                            ? 'bg-rose-600 border-rose-400 text-white'
                            : hasSupAudio
                            ? 'bg-emerald-50 dark:bg-emerald-950/60 border-emerald-400 dark:border-emerald-500/45 text-emerald-800 dark:text-emerald-200'
                            : 'bg-[#FBF7EE] dark:bg-slate-900 border-[#D9B45A]/30 dark:border-slate-700 text-[#1B1A17] dark:text-slate-200 hover:border-[#D9B45A]'
                        }`}
                      >
                        {isSupRecording ? <Square className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
                        <span>
                          {isSupRecording
                            ? t('إيقاف', 'Stop')
                            : hasSupAudio
                            ? t('تم تسجيل التوجيه', 'Voice Note Ready')
                            : t('رد صوتي', 'Voice Reply')}
                        </span>
                      </button>
                      {isSupRecording && (
                        <AudioLevelMeter isActive={true} mediaStream={activeSupStream} tone="rose" />
                      )}
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={reviewingSubId === sub.id}
                        onClick={() => onReviewRemoteSubmission(sub.id, 'approved')}
                        className="flex-1 min-h-[40px] px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
                      >
                        <Star className="w-3.5 h-3.5 fill-white" />
                        <span>{t('اعتماد الإتقان (+نجوم)', 'Approve Mastery (+Stars)')}</span>
                      </button>
                      <button
                        type="button"
                        disabled={reviewingSubId === sub.id}
                        onClick={() => onReviewRemoteSubmission(sub.id, 'retry')}
                        className="min-h-[40px] px-3 py-1.5 rounded-xl bg-amber-100 dark:bg-amber-500/20 hover:bg-amber-200 dark:hover:bg-amber-500/30 border border-amber-400/50 text-amber-900 dark:text-amber-200 text-xs font-bold flex items-center gap-1.5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>{t('طلب إعادة لطيفة', 'Gentle Retry')}</span>
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
