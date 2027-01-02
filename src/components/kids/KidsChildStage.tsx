import React from 'react';
import {
  AlertCircle,
  Award,
  Bell,
  BellOff,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Download,
  Headphones,
  Inbox,
  Link2,
  Lock,
  Mic,
  Play,
  Radio,
  RefreshCw,
  RotateCcw,
  Send,
  ShieldCheck,
  Sparkles,
  Sprout,
  Square,
  Star,
  Trash2,
  Volume2,
  VolumeX,
  WifiOff,
} from 'lucide-react';
import { SURAHS_LIST, SurahMeta, getSurahDisplayName, getSurahFullTitle } from '../../data/quranMetadata';
import { Ayah } from '../../data/quranService';
import { Reciter, getReciterDisplayName } from '../../data/reciters';
import type { RemoteVoiceSubmission } from '../../data/kidsCircleApiService';
import type { QueuedKidVoiceSubmission } from '../../utils/kidsOfflineQueue';
import type { KidsCertificateInput, KidsCertificateMode } from '../../utils/kidsCertificateBuilder';
import {
  KidsDailyWird,
  KidsProfile,
  getGardenStageDisplayName,
  makeAyahKey,
  playKidEncouragementSound,
} from '../../utils/kidsHifzStore';
import {
  KidsReviewSurahSuggestion,
  completeKidSurahReview,
} from '../../utils/kidsSpacedRepetition';
import type { PromptPhase } from '../../hooks/useKidsAudioStudio';
import { toArabicIndic } from '../khatma/KhatmaRing';
import { AudioLevelMeter } from '../AudioLevelMeter';
import { KidsSmartReviewCard } from '../KidsSmartReviewCard';
import { KidsRecitationResultCard } from '../KidsRecitationResultCard';
import { formatLocalizedDigits, useLanguage } from '../../utils/i18n';
import { renderAvatarIcon } from './kidsAvatar';

interface KidsChildStageProps {
  activeProfile: KidsProfile;
  currentWird: KidsDailyWird;
  surahMeta: SurahMeta;
  selectedReciter: Reciter;
  wirdMasteredCount: number;
  wirdTotalCount: number;
  gardenStage: { level: number; progressPercent: number; nextMilestone: number };
  activeAyah: Ayah | null;
  activeAyahWords: string[];
  isLoadingSurah: boolean;
  surahLoadError: string | null;
  onRetryLoadSurah: () => void;

  // Remote & offline strip
  isOnline: boolean;
  isSyncingKidRemote: boolean;
  kidPushEnabled: boolean;
  kidPushBusy: boolean;
  pushNotice: { tone: 'ok' | 'err'; text: string } | null;
  queuedSubmissions: QueuedKidVoiceSubmission[];
  isSyncingQueue: boolean;
  kidRemoteSubmissions: RemoteVoiceSubmission[];
  playingRemoteAudioId: string | null;
  onRefreshChildFromRemote: () => void;
  onOpenJoinModal: () => void;
  onToggleKidPush: () => void;
  onOpenPrivacy: () => void;
  onFlushOfflineQueue: () => void;
  onDiscardQueuedSubmission: (id: string) => void;
  onPlayRemoteAudioUrl: (audioId: string, srcUrl?: string) => void;

  // Offline Wird audio cache
  wirdAudioTotal: number;
  isWirdAudioCached: boolean;
  isCachingWirdAudio: boolean;
  wirdCacheProgress: { completed: number; total: number } | null;
  onToggleCacheWirdAudio: () => void;

  // Prompt loop & audio state
  activeWordIndex: number;
  promptPhase: PromptPhase;
  currentCycle: number;
  listenProgressRatio: number;
  repeatCountdownSec: number;
  repeatProgressRatio: number;
  statusBanner: string | null;
  audioError: string | null;

  // Voice check & recording
  isVoiceCheckSupported: boolean;
  isKidVoiceChecking: boolean;
  isAnalyzingKidVoice: boolean;
  isKidSpeechDetected: boolean;
  kidVoiceMediaStream: MediaStream | null;
  kidVoiceMatchedSet: Set<number>;
  kidVoiceInterimSet: Set<number>;
  kidVoiceAccuracy: number | null;
  kidVoiceTranscript: string;
  isRecordingVoice: boolean;
  activeChildStream: MediaStream | null;
  recordedAudioUrl: string | null;
  recordedAyahLabel: string | null;
  isPlayingRecorded: boolean;
  micError: string | null;
  isSendingSubmission: boolean;
  submissionNotice: string | null;

  // Handlers
  displayKidName: (name: string) => string;
  updateActiveProfile: (updater: (profile: KidsProfile) => KidsProfile) => void;
  onUpdateWird: (patch: Partial<KidsDailyWird>) => void;
  onOpenParentGate: () => void;
  onSelectAyah: (ayahNum: number) => void;
  onTogglePrimaryPrompt: () => void;
  onFinishRepeatTurnNow: () => void;
  onRestartAyah: () => void;
  onToggleKidVoiceTest: () => void;
  onToggleVoiceRecord: () => void;
  onPlayRecordedVoice: () => void;
  onSendRecordedSubmission: () => void;
  onOpenCertificate: (payload: {
    initialMode: KidsCertificateMode;
    data: KidsCertificateInput;
  }) => void;
}

export const KidsChildStage: React.FC<KidsChildStageProps> = ({
  activeProfile,
  currentWird,
  surahMeta,
  selectedReciter,
  wirdMasteredCount,
  wirdTotalCount,
  gardenStage,
  activeAyah,
  activeAyahWords,
  isLoadingSurah,
  surahLoadError,
  onRetryLoadSurah,
  isOnline,
  isSyncingKidRemote,
  kidPushEnabled,
  kidPushBusy,
  pushNotice,
  queuedSubmissions,
  isSyncingQueue,
  kidRemoteSubmissions,
  playingRemoteAudioId,
  onRefreshChildFromRemote,
  onOpenJoinModal,
  onToggleKidPush,
  onOpenPrivacy,
  onFlushOfflineQueue,
  onDiscardQueuedSubmission,
  onPlayRemoteAudioUrl,
  wirdAudioTotal,
  isWirdAudioCached,
  isCachingWirdAudio,
  wirdCacheProgress,
  onToggleCacheWirdAudio,
  activeWordIndex,
  promptPhase,
  currentCycle,
  listenProgressRatio,
  repeatCountdownSec,
  repeatProgressRatio,
  statusBanner,
  audioError,
  isVoiceCheckSupported,
  isKidVoiceChecking,
  isAnalyzingKidVoice,
  isKidSpeechDetected,
  kidVoiceMediaStream,
  kidVoiceMatchedSet,
  kidVoiceInterimSet,
  kidVoiceAccuracy,
  kidVoiceTranscript,
  isRecordingVoice,
  activeChildStream,
  recordedAudioUrl,
  recordedAyahLabel,
  isPlayingRecorded,
  micError,
  isSendingSubmission,
  submissionNotice,
  displayKidName,
  updateActiveProfile,
  onUpdateWird,
  onOpenParentGate,
  onSelectAyah,
  onTogglePrimaryPrompt,
  onFinishRepeatTurnNow,
  onRestartAyah,
  onToggleKidVoiceTest,
  onToggleVoiceRecord,
  onPlayRecordedVoice,
  onSendRecordedSubmission,
  onOpenCertificate,
}) => {
  const { lang, isEnglish, t } = useLanguage();

  const isCurrentAyahMastered = activeAyah
    ? activeProfile.masteredAyahKeys.includes(
        makeAyahKey(currentWird.surahNumber, activeAyah.numberInSurah)
      )
    : false;
  const isCurrentAyahRetryRequested = activeAyah
    ? activeProfile.retryRequestedKeys.includes(
        makeAyahKey(currentWird.surahNumber, activeAyah.numberInSurah)
      )
    : false;

  const canGoPrev = activeAyah ? activeAyah.numberInSurah > currentWird.startAyah : false;
  const canGoNext = activeAyah ? activeAyah.numberInSurah < currentWird.endAyah : false;

  return (
    <>
      {/* Top Kid Motivation Bar */}
      <div className="rounded-2xl bg-[#1F3A6E] dark:bg-[#142038] border border-[#D9B45A]/45 dark:border-[#D9B45A]/30 px-4 py-3.5 flex flex-wrap items-center justify-between gap-3 shadow-md">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-12 h-12 rounded-2xl bg-[#D9B45A] text-[#1B1A17] flex items-center justify-center shadow-md shrink-0">
            {renderAvatarIcon(activeProfile.avatarId, 'w-6 h-6')}
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h1 className="text-base sm:text-lg font-bold text-[#F6EFDD] font-kufi truncate">
                {displayKidName(activeProfile.name)}
              </h1>
              <span className="text-xs text-[#D9B45A] font-bold tabular-nums flex items-center gap-1 shrink-0">
                <Star className="w-4 h-4 fill-[#D9B45A]" />
                {formatLocalizedDigits(activeProfile.stars, lang)}
              </span>
            </div>
            <div className="text-xs text-[#E5DCC5] dark:text-slate-300 tabular-nums">
              {t(
                `سورة ${surahMeta.name} · أتممت ${toArabicIndic(wirdMasteredCount)} من ${toArabicIndic(wirdTotalCount)} آيات اليوم`,
                `Surah ${surahMeta.englishName} · Mastered ${wirdMasteredCount} of ${wirdTotalCount} Ayahs today`
              )}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {activeProfile.remoteLink ? (
            <button
              type="button"
              onClick={onRefreshChildFromRemote}
              disabled={isSyncingKidRemote}
              className="min-h-[44px] px-3.5 py-2 rounded-xl bg-emerald-950/60 hover:bg-emerald-950 border border-emerald-400/50 text-emerald-100 text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
            >
              <RefreshCw className={`w-4 h-4 ${isSyncingKidRemote ? 'animate-spin' : ''}`} />
              <span>{t('مزامنة الحلقة', 'Sync Circle')}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onOpenJoinModal}
              className="min-h-[44px] px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 dark:bg-[#1F3A6E]/80 dark:hover:bg-[#1F3A6E] border border-[#648CD4]/45 text-[#F6EFDD] text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
            >
              <Link2 className="w-4 h-4 text-[#D9B45A]" />
              <span>{t('انضمام لحلقة بكود', 'Join Circle with Code')}</span>
            </button>
          )}

          <button
            type="button"
            onClick={onToggleCacheWirdAudio}
            className={`min-h-[44px] px-3.5 py-2 rounded-xl border text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap tabular-nums focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A] ${
              isCachingWirdAudio
                ? 'bg-rose-600/80 border-rose-300/60 text-white'
                : isWirdAudioCached
                ? 'bg-emerald-950/60 border-emerald-400/50 text-emerald-100'
                : 'bg-white/10 hover:bg-white/20 dark:bg-slate-900/90 dark:hover:bg-slate-800 border-white/20 dark:border-slate-700 text-[#F6EFDD]'
            }`}
            title={t(
              'تنزيل تلاوة الورد الحالي للاستماع دون إنترنت',
              "Save today's Wird audio for offline practice"
            )}
          >
            {isCachingWirdAudio ? (
              <>
                <RefreshCw className="w-4 h-4 animate-spin shrink-0" />
                <span>
                  {t(
                    `${toArabicIndic(wirdCacheProgress?.completed || 0)}/${toArabicIndic(wirdCacheProgress?.total || wirdAudioTotal)}`,
                    `${wirdCacheProgress?.completed || 0}/${wirdCacheProgress?.total || wirdAudioTotal}`
                  )}
                </span>
              </>
            ) : isWirdAudioCached ? (
              <>
                <CheckCircle2 className="w-4 h-4 text-emerald-300 shrink-0" />
                <span>{t('جاهز أوفلاين', 'Offline Ready')}</span>
              </>
            ) : (
              <>
                <Download className="w-4 h-4 text-[#D9B45A] shrink-0" />
                <span>{t('حفظ الورد أوفلاين', 'Save Wird Offline')}</span>
              </>
            )}
          </button>

          <button
            type="button"
            aria-pressed={activeProfile.soundEffectsEnabled}
            onClick={() =>
              updateActiveProfile((p) => ({
                ...p,
                soundEffectsEnabled: !p.soundEffectsEnabled,
              }))
            }
            aria-label={
              activeProfile.soundEffectsEnabled
                ? t('كتم أصوات التشجيع', 'Mute reward sounds')
                : t('تفعيل أصوات التشجيع', 'Enable reward sounds')
            }
            className="min-w-[44px] min-h-[44px] rounded-xl bg-white/10 dark:bg-slate-900/90 border border-white/20 dark:border-slate-700 text-[#F6EFDD] hover:text-[#D9B45A] flex items-center justify-center cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
          >
            {activeProfile.soundEffectsEnabled ? (
              <Volume2 className="w-5 h-5" />
            ) : (
              <VolumeX className="w-5 h-5 text-slate-300 dark:text-slate-400" />
            )}
          </button>

          <button
            type="button"
            onClick={onOpenParentGate}
            className="min-h-[44px] px-4 py-2 rounded-xl bg-white/10 dark:bg-slate-900/90 hover:bg-white/20 dark:hover:bg-slate-800 border border-[#D9B45A]/45 text-[#F6EFDD] text-xs font-bold flex items-center gap-2 cursor-pointer transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
          >
            <Lock className="w-4 h-4 text-[#D9B45A]" />
            <span>{t('بوابة المشرف', 'Supervisor Gate')}</span>
          </button>
        </div>
      </div>

      {/* Connected Remote Circle Strip for Child */}
      {activeProfile.remoteLink && (
        <div className="rounded-2xl bg-[#FBF7EE] dark:bg-[#10161f] border border-emerald-400/50 dark:border-emerald-500/30 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2 text-emerald-800 dark:text-emerald-200 font-semibold">
            <Radio className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <span>
              {t('مرتبط بحلقة:', 'Connected to Circle:')}{' '}
              <strong className="text-[#1B1A17] dark:text-[#F6EFDD]">
                {activeProfile.remoteLink.circleTitle || t('حلقة التحفيظ', 'Hifz Circle')}
              </strong>
            </span>
            {activeProfile.remoteLink.supervisorName && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-[#6B6251] dark:text-slate-300">
                  {t(
                    `بإشراف ${activeProfile.remoteLink.supervisorName}`,
                    `Supervisor: ${activeProfile.remoteLink.supervisorName}`
                  )}
                </span>
              </>
            )}
          </div>
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              disabled={kidPushBusy}
              aria-pressed={kidPushEnabled}
              onClick={onToggleKidPush}
              className={`min-h-[34px] px-3 py-1 rounded-lg border text-[11px] font-bold flex items-center gap-1.5 whitespace-nowrap cursor-pointer disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A] ${
                kidPushEnabled
                  ? 'bg-emerald-700 hover:bg-emerald-800 border-emerald-600 text-white'
                  : 'bg-white dark:bg-slate-900 hover:bg-[#F3E9D2] dark:hover:bg-slate-800 border-[#D9B45A]/30 dark:border-slate-700 text-[#1B1A17] dark:text-slate-200'
              }`}
            >
              {kidPushEnabled ? (
                <Bell className="w-3.5 h-3.5 shrink-0" />
              ) : (
                <BellOff className="w-3.5 h-3.5 shrink-0" />
              )}
              <span>
                {kidPushEnabled
                  ? t('التنبيهات مفعّلة', 'Alerts On')
                  : t('تفعيل التنبيهات', 'Enable Alerts')}
              </span>
            </button>
            <button
              type="button"
              onClick={onOpenPrivacy}
              className="min-h-[34px] px-2.5 py-1 rounded-lg border border-emerald-500/35 bg-white dark:bg-slate-900 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 text-emerald-800 dark:text-emerald-200 text-[11px] font-bold flex items-center gap-1 whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
            >
              <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
              <span>{t('الخصوصية', 'Privacy')}</span>
            </button>
            <span className="text-[#6B6251] dark:text-slate-400 tabular-nums" dir="ltr">
              #{activeProfile.remoteLink.circleCode}
            </span>
          </div>
          {pushNotice && (
            <p
              className={`w-full text-[11px] font-semibold ${
                pushNotice.tone === 'ok'
                  ? 'text-emerald-700 dark:text-emerald-300'
                  : 'text-rose-700 dark:text-rose-300'
              }`}
            >
              {pushNotice.text}
            </p>
          )}
          {(!isOnline || queuedSubmissions.length > 0) && (
            <div className="w-full pt-2 mt-1 border-t border-[#D9B45A]/20 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-[11px]">
              <div className="flex items-center gap-2 text-amber-800 dark:text-amber-200 font-semibold">
                <WifiOff className="w-3.5 h-3.5 shrink-0" />
                <span>
                  {!isOnline && queuedSubmissions.length > 0
                    ? t(
                        `أوفلاين · ${toArabicIndic(queuedSubmissions.length)} تسجيلات بانتظار المزامنة`,
                        `Offline · ${queuedSubmissions.length} queued recording(s)`
                      )
                    : !isOnline
                    ? t(
                        'لا يوجد اتصال الآن — تُحفظ التسجيلات تلقائياً على الجهاز',
                        'Offline — recordings will be queued locally'
                      )
                    : t(
                        `${toArabicIndic(queuedSubmissions.length)} تسجيلات محفوظة جاهزة للإرسال للمشرف`,
                        `${queuedSubmissions.length} queued recording(s) ready to sync`
                      )}
                </span>
              </div>
              <div className="flex items-center gap-1.5">
                {isOnline && queuedSubmissions.length > 0 && (
                  <button
                    type="button"
                    disabled={isSyncingQueue}
                    onClick={onFlushOfflineQueue}
                    className="min-h-[30px] px-2.5 py-1 rounded-lg bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 text-white font-bold flex items-center gap-1 cursor-pointer"
                  >
                    <RefreshCw className={`w-3 h-3 ${isSyncingQueue ? 'animate-spin' : ''}`} />
                    <span>
                      {isSyncingQueue ? t('جارٍ الإرسال...', 'Syncing...') : t('إرسال الآن', 'Sync Now')}
                    </span>
                  </button>
                )}
                {queuedSubmissions.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      const newest = queuedSubmissions[queuedSubmissions.length - 1];
                      if (!newest) return;
                      onDiscardQueuedSubmission(newest.id);
                    }}
                    title={t('حذف آخر تسجيل من الانتظار', 'Remove last queued recording')}
                    className="min-h-[30px] px-2 py-1 rounded-lg border border-rose-400/40 bg-rose-500/10 hover:bg-rose-500/20 text-rose-800 dark:text-rose-200 font-bold flex items-center gap-1 cursor-pointer"
                  >
                    <Trash2 className="w-3 h-3" />
                    <span>{t('إزالة', 'Discard')}</span>
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Kids Spaced Repetition Smart Review Card */}
      <KidsSmartReviewCard
        profile={activeProfile}
        onStartReview={(suggestion: KidsReviewSurahSuggestion) => {
          onUpdateWird({
            surahNumber: suggestion.surahNumber,
            startAyah: suggestion.startAyah,
            endAyah: suggestion.endAyah,
          });
        }}
        onCompleteReview={(suggestion: KidsReviewSurahSuggestion) => {
          const ayahList =
            suggestion.dueAyahNumbers.length > 0
              ? suggestion.dueAyahNumbers
              : Array.from(
                  { length: suggestion.endAyah - suggestion.startAyah + 1 },
                  (_, i) => suggestion.startAyah + i
                );
          updateActiveProfile((p) => {
            return completeKidSurahReview(p, suggestion.surahNumber, ayahList).updatedProfile;
          });
          if (suggestion.dueCount > 0 && activeProfile.soundEffectsEnabled) {
            playKidEncouragementSound('star');
          }
        }}
      />

      {/* Visual Stars Progress Strip for Today's Wird */}
      <div className="flex items-center justify-center flex-wrap gap-2 px-2">
        {Array.from({ length: wirdTotalCount }, (_, idx) => {
          const ayahNum = currentWird.startAyah + idx;
          const mastered = activeProfile.masteredAyahKeys.includes(
            makeAyahKey(currentWird.surahNumber, ayahNum)
          );
          const isCurrent = activeAyah?.numberInSurah === ayahNum;
          return (
            <button
              key={ayahNum}
              type="button"
              aria-pressed={isCurrent}
              onClick={() => onSelectAyah(ayahNum)}
              aria-label={t(`الانتقال إلى الآية ${ayahNum}`, `Go to Ayah ${ayahNum}`)}
              className={`min-w-[46px] min-h-[46px] px-3 rounded-2xl border font-bold text-sm tabular-nums flex items-center justify-center gap-1.5 transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A] ${
                isCurrent
                  ? 'bg-[#D9B45A] text-[#1B1A17] border-[#8A6418] dark:border-[#F6EFDD] scale-105 shadow-lg'
                  : mastered
                  ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border-emerald-400 dark:border-emerald-500/45'
                  : 'bg-[#FBF7EE] dark:bg-[#10161f] text-[#4B4539] dark:text-slate-300 border-[#D9B45A]/25 dark:border-slate-800 hover:border-[#D9B45A]'
              }`}
            >
              <Star
                className={`w-4 h-4 ${
                  mastered
                    ? isCurrent
                      ? 'fill-[#1B1A17]'
                      : 'fill-emerald-500 dark:fill-emerald-400 text-emerald-500 dark:text-emerald-400'
                    : ''
                }`}
              />
              <span>{formatLocalizedDigits(ayahNum, lang)}</span>
            </button>
          );
        })}
      </div>

      {/* Main Focal Ayah & Listen/Repeat Circle */}
      {isLoadingSurah ? (
        <div className="rounded-3xl bg-[#FBF7EE] dark:bg-[#10161f] border border-[#D9B45A]/30 dark:border-slate-800 p-16 flex flex-col items-center justify-center space-y-3">
          <div className="w-12 h-12 rounded-full border-3 border-[#D9B45A] border-t-transparent animate-spin" />
          <p className="text-sm text-[#4B4539] dark:text-slate-300 font-semibold">
            {t('جارٍ تجهيز درس الحفظ…', 'Preparing your Hifz lesson…')}
          </p>
        </div>
      ) : surahLoadError || !activeAyah ? (
        <div className="rounded-3xl bg-rose-50 dark:bg-rose-950/25 border border-rose-300 dark:border-rose-500/35 p-10 text-center flex flex-col items-center space-y-4">
          <AlertCircle className="w-10 h-10 text-rose-500 dark:text-rose-400" />
          <p className="text-sm text-rose-900 dark:text-rose-100">
            {surahLoadError || t('تعذر العثور على الآيات', 'Could not find Ayahs')}
          </p>
          <button
            type="button"
            onClick={onRetryLoadSurah}
            className="min-h-[46px] px-6 py-2.5 rounded-xl bg-[#1F3A6E] text-[#F6EFDD] font-bold text-sm flex items-center gap-2 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
          >
            <RefreshCw className="w-4 h-4" />
            <span>{t('إعادة المحاولة', 'Try Again')}</span>
          </button>
        </div>
      ) : (
        <div className="rounded-3xl bg-[#FBF7EE] dark:bg-[#10161f] border border-[#D9B45A]/35 dark:border-[#D9B45A]/30 p-5 sm:p-8 shadow-2xl space-y-7">
          {/* Quiet Ayah Header Metadata */}
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm text-[#4B4539] dark:text-slate-300 border-b border-[#D9B45A]/20 dark:border-slate-800/80 pb-3">
            <div className="flex items-center gap-2 font-semibold">
              <span className="text-[#8A6418] dark:text-[#D9B45A] font-bold">
                {getSurahFullTitle(surahMeta, lang)}
              </span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">
                {t(
                  `الآية ${toArabicIndic(activeAyah.numberInSurah)} من ${toArabicIndic(currentWird.endAyah)}`,
                  `Ayah ${activeAyah.numberInSurah} of ${currentWird.endAyah}`
                )}
              </span>
              <span aria-hidden="true">·</span>
              <span>
                {t(
                  `القارئ: ${selectedReciter.name}`,
                  `Reciter: ${getReciterDisplayName(selectedReciter, lang)}`
                )}
              </span>
            </div>

            <div className="flex items-center gap-2 font-bold">
              {isCurrentAyahMastered && (
                <span className="text-emerald-700 dark:text-emerald-300 flex items-center gap-1">
                  <Star className="w-4 h-4 fill-emerald-500 dark:fill-emerald-400 text-emerald-500 dark:text-emerald-400" />
                  <span>{t('نجمة مضيئة', 'Shining Star')}</span>
                </span>
              )}
              {isCurrentAyahRetryRequested && (
                <span className="text-amber-800 dark:text-amber-300 flex items-center gap-1">
                  <RotateCcw className="w-4 h-4" />
                  <span>{t('لنكررها معاً يا بطل', "Let's repeat it together, champion")}</span>
                </span>
              )}
            </div>
          </div>

          {/* Large Focused Ayah Display with Word-by-Word Highlight */}
          <div className="py-4 sm:py-6 px-3 sm:px-6 rounded-2xl bg-[#F6EFDD] text-[#1B1A17] text-center shadow-inner border border-[#D9B45A]/35">
            <p
              dir="rtl"
              lang="ar"
              className="font-quran text-3xl sm:text-5xl leading-[2.2] sm:leading-[2.3] select-none"
            >
              {activeAyahWords.map((word, idx) => {
                const isHighlighted = promptPhase === 'listening' && idx === activeWordIndex;
                const isVoiceMatched =
                  kidVoiceMatchedSet.has(idx) || kidVoiceInterimSet.has(idx);
                return (
                  <React.Fragment key={`${activeAyah.numberInSurah}-w-${idx}`}>
                    <span
                      className={`inline-block px-1 rounded-lg transition-colors duration-150 ${
                        isVoiceMatched
                          ? 'bg-emerald-300/75 text-[#0b291d]'
                          : isHighlighted
                          ? 'bg-[#D9B45A]/45 text-[#1B1A17]'
                          : ''
                      }`}
                    >
                      {word}
                    </span>{' '}
                  </React.Fragment>
                );
              })}
              <span className="inline-flex items-center justify-center w-9 h-9 sm:w-11 sm:h-11 rounded-full border-2 border-[#D9B45A] text-base sm:text-xl font-bold text-[#1F3A6E] align-middle mx-1 tabular-nums">
                {toArabicIndic(activeAyah.numberInSurah)}
              </span>
            </p>
          </div>

          {/* Interactive Central Listen -> Repeat Stage */}
          <div className="flex flex-col items-center justify-center space-y-4">
            <div className="text-xs sm:text-sm font-bold text-[#4B4539] dark:text-slate-300 tabular-nums">
              {t(
                `الدورة ${toArabicIndic(currentCycle)} من ${toArabicIndic(currentWird.repeatCount)}`,
                `Round ${currentCycle} of ${currentWird.repeatCount}`
              )}
            </div>

            <button
              type="button"
              onClick={onTogglePrimaryPrompt}
              className={`relative w-44 h-44 sm:w-48 sm:h-48 rounded-full border-4 flex flex-col items-center justify-center gap-2 text-center p-4 shadow-2xl transition-transform active:scale-95 cursor-pointer focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#D9B45A] ${
                promptPhase === 'listening'
                  ? 'bg-emerald-950/90 border-emerald-400 text-emerald-100'
                  : promptPhase === 'repeating'
                  ? 'bg-sky-950/90 border-sky-400 text-sky-100'
                  : promptPhase === 'celebrating'
                  ? 'bg-[#D9B45A] border-[#F6EFDD] text-[#1B1A17]'
                  : 'bg-[#1F3A6E] hover:bg-[#2E5499] border-[#D9B45A] text-[#F6EFDD]'
              }`}
            >
              {promptPhase === 'listening' && (
                <>
                  <Headphones className="w-12 h-12 text-emerald-300" />
                  <span className="text-base sm:text-lg font-bold">
                    {t('استمع جيداً', 'Listen Carefully')}
                  </span>
                  <span className="text-xs text-emerald-200 tabular-nums">
                    {t(
                      `${toArabicIndic(Math.round(listenProgressRatio * 100))}٪ · اضغط للإيقاف`,
                      `${Math.round(listenProgressRatio * 100)}% · Tap to stop`
                    )}
                  </span>
                </>
              )}

              {promptPhase === 'repeating' && (
                <>
                  <Mic className="w-12 h-12 text-sky-300" />
                  <span className="text-base sm:text-lg font-bold">
                    {t('دورك الآن… ردِّد', 'Your turn… Repeat')}
                  </span>
                  <span className="text-sm font-bold text-sky-200 tabular-nums">
                    {t(
                      `${toArabicIndic(repeatCountdownSec)} ثانية (${toArabicIndic(Math.round(repeatProgressRatio * 100))}٪)`,
                      `${repeatCountdownSec}s (${Math.round(repeatProgressRatio * 100)}%)`
                    )}
                  </span>
                </>
              )}

              {promptPhase === 'celebrating' && (
                <>
                  <Sparkles className="w-12 h-12 text-[#1B1A17]" />
                  <span className="text-lg font-bold">
                    {t('أحسنت يا بطل!', 'Well Done, Champion!')}
                  </span>
                  <span className="text-xs font-semibold">
                    {t('اضغط لإعادة التدريب', 'Tap to practice again')}
                  </span>
                </>
              )}

              {promptPhase === 'idle' && (
                <>
                  <Play className="w-12 h-12 text-[#D9B45A] fill-[#D9B45A]" />
                  <span className="text-base sm:text-lg font-bold">
                    {t('ابدأ التلقين', 'Start Prompt')}
                  </span>
                  <span className="text-xs text-slate-200">
                    {t('استماع وترديد آلي', 'Auto listen & repeat')}
                  </span>
                </>
              )}
            </button>

            {promptPhase === 'repeating' && (
              <button
                type="button"
                onClick={onFinishRepeatTurnNow}
                className="min-h-[44px] px-5 py-2 rounded-xl bg-sky-100 dark:bg-sky-500/20 hover:bg-sky-200 dark:hover:bg-sky-500/30 border border-sky-400/50 text-sky-900 dark:text-sky-100 text-xs font-bold cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
              >
                {t('انتهيت من الترديد الآن ← التالي', 'Done repeating → Next')}
              </button>
            )}

            {statusBanner && (
              <div className="px-4 py-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-400 dark:border-emerald-500/40 text-emerald-900 dark:text-emerald-100 text-xs sm:text-sm font-bold flex items-center gap-2 text-center">
                <Star className="w-4 h-4 text-[#D9B45A] fill-[#D9B45A] shrink-0" />
                <span>{statusBanner}</span>
              </div>
            )}

            {audioError && (
              <div className="px-4 py-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-300 dark:border-rose-500/40 text-rose-900 dark:text-rose-100 text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-rose-500 dark:text-rose-400 shrink-0" />
                <span>{audioError}</span>
              </div>
            )}
          </div>

          {/* Live Microphone Recording Meter Banner */}
          {isRecordingVoice && (
            <div className="flex items-center justify-center">
              <div className="px-4 py-2 rounded-2xl bg-rose-50 dark:bg-rose-950/50 border border-rose-300 dark:border-rose-500/40">
                <AudioLevelMeter
                  isActive={isRecordingVoice}
                  mediaStream={activeChildStream}
                  tone="rose"
                  label={t(
                    'أسجّل صوتك يا بطل... اقرأ الآن',
                    'Recording your voice, champion... Read now'
                  )}
                />
              </div>
            </div>
          )}

          {/* Child-Friendly Visual & Audio Smart Voice Check Feedback */}
          <KidsRecitationResultCard
            isEnglish={isEnglish}
            isChecking={isKidVoiceChecking}
            isAnalyzing={isAnalyzingKidVoice}
            isSpeechDetected={isKidSpeechDetected}
            mediaStream={kidVoiceMediaStream}
            accuracyPercent={kidVoiceAccuracy}
            transcript={kidVoiceTranscript}
            onListenAyah={onRestartAyah}
            onRetryCheck={onToggleKidVoiceTest}
          />

          {/* Large Child-Friendly Bottom Controls */}
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 pt-2 border-t border-[#D9B45A]/20 dark:border-slate-800/80">
            <button
              type="button"
              disabled={!canGoPrev}
              onClick={() => activeAyah && onSelectAyah(activeAyah.numberInSurah - 1)}
              className="min-h-[54px] px-4 py-3 rounded-2xl bg-white dark:bg-slate-950 hover:bg-[#F3E9D2] dark:hover:bg-slate-900 disabled:opacity-35 border border-[#D9B45A]/30 dark:border-slate-800 text-[#1B1A17] dark:text-[#F6EFDD] font-bold text-sm flex items-center justify-center gap-2 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
            >
              {isEnglish ? (
                <ChevronLeft className="w-5 h-5 text-[#8A6418] dark:text-[#D9B45A]" />
              ) : (
                <ChevronRight className="w-5 h-5 text-[#8A6418] dark:text-[#D9B45A]" />
              )}
              <span>{t('السابقة', 'Previous')}</span>
            </button>

            <button
              type="button"
              onClick={onRestartAyah}
              className="min-h-[54px] px-4 py-3 rounded-2xl bg-white dark:bg-slate-950 hover:bg-[#F3E9D2] dark:hover:bg-slate-900 border border-[#D9B45A]/30 dark:border-slate-800 text-[#1B1A17] dark:text-[#F6EFDD] font-bold text-sm flex items-center justify-center gap-2 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
            >
              <RotateCcw className="w-5 h-5 text-[#8A6418] dark:text-[#D9B45A]" />
              <span>{t('إعادة الآية', 'Repeat Ayah')}</span>
            </button>

            {isVoiceCheckSupported && (
              <button
                type="button"
                onClick={onToggleKidVoiceTest}
                className={`min-h-[54px] px-4 py-3 rounded-2xl border font-bold text-sm flex items-center justify-center gap-2 cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A] ${
                  isKidVoiceChecking
                    ? 'bg-emerald-600 border-emerald-400 text-white'
                    : 'bg-emerald-50 dark:bg-emerald-950/70 hover:bg-emerald-100 dark:hover:bg-emerald-900 border-emerald-400 dark:border-emerald-500/45 text-emerald-900 dark:text-emerald-200'
                }`}
              >
                {isKidVoiceChecking ? (
                  <Square className="w-5 h-5" />
                ) : (
                  <Sparkles className="w-5 h-5 text-[#8A6418] dark:text-[#D9B45A]" />
                )}
                <span>
                  {isKidVoiceChecking
                    ? t('إيقاف السماع', 'Stop Check')
                    : t('سمِّع لي الآن', 'Check Me')}
                </span>
              </button>
            )}

            <button
              type="button"
              onClick={onToggleVoiceRecord}
              className={`min-h-[54px] px-4 py-3 rounded-2xl border font-bold text-sm flex items-center justify-center gap-2 cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A] ${
                isRecordingVoice
                  ? 'bg-rose-600 border-rose-400 text-white'
                  : 'bg-[#1F3A6E] hover:bg-[#2E5499] border-[#648CD4]/45 text-[#F6EFDD]'
              }`}
            >
              {isRecordingVoice ? (
                <Square className="w-5 h-5" />
              ) : (
                <Mic className="w-5 h-5 text-[#D9B45A]" />
              )}
              <span>
                {isRecordingVoice
                  ? t('إيقاف التسجيل', 'Stop Rec')
                  : t('سجِّل صوتك', 'Record Voice')}
              </span>
            </button>

            <button
              type="button"
              disabled={!canGoNext}
              onClick={() => activeAyah && onSelectAyah(activeAyah.numberInSurah + 1)}
              className="min-h-[54px] px-4 py-3 rounded-2xl bg-white dark:bg-slate-950 hover:bg-[#F3E9D2] dark:hover:bg-slate-900 disabled:opacity-35 border border-[#D9B45A]/30 dark:border-slate-800 text-[#1B1A17] dark:text-[#F6EFDD] font-bold text-sm flex items-center justify-center gap-2 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
            >
              <span>{t('التالية', 'Next')}</span>
              {isEnglish ? (
                <ChevronRight className="w-5 h-5 text-[#8A6418] dark:text-[#D9B45A]" />
              ) : (
                <ChevronLeft className="w-5 h-5 text-[#8A6418] dark:text-[#D9B45A]" />
              )}
            </button>
          </div>

          {/* Recorded Practice Clip Playback & Remote Submission */}
          {(recordedAudioUrl || micError || submissionNotice) && (
            <div className="pt-1 space-y-2.5">
              {micError && (
                <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-500/40 text-amber-900 dark:text-amber-100 text-xs flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{micError}</span>
                </div>
              )}

              {recordedAudioUrl && (
                <div className="p-3.5 rounded-2xl bg-[#1F3A6E] dark:bg-[#142038] border border-[#648CD4]/40 flex flex-wrap items-center justify-between gap-3">
                  <div className="text-xs sm:text-sm text-[#F6EFDD] font-semibold">
                    {t('تسجيلك الصوتي:', 'Your recording:')}{' '}
                    <span className="text-[#D9B45A]">{recordedAyahLabel}</span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={onPlayRecordedVoice}
                      className="min-h-[42px] px-4 py-2 rounded-xl bg-[#D9B45A] text-[#1B1A17] font-bold text-xs flex items-center gap-2 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
                    >
                      {isPlayingRecorded ? (
                        <Square className="w-4 h-4" />
                      ) : (
                        <Play className="w-4 h-4" />
                      )}
                      <span>
                        {isPlayingRecorded
                          ? t('إيقاف الصوت', 'Stop Audio')
                          : t('اسمع صوتك', 'Listen')}
                      </span>
                    </button>

                    {activeProfile.remoteLink ? (
                      <button
                        type="button"
                        onClick={onSendRecordedSubmission}
                        disabled={isSendingSubmission}
                        className="min-h-[42px] px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white font-bold text-xs flex items-center gap-2 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
                      >
                        <Send className="w-4 h-4" />
                        <span>
                          {isSendingSubmission
                            ? t('جارٍ الإرسال…', 'Sending…')
                            : t('إرسال التسميع للمشرف', 'Send to Supervisor')}
                        </span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={onOpenJoinModal}
                        className="min-h-[42px] px-3.5 py-2 rounded-xl bg-white/10 dark:bg-slate-900 hover:bg-white/20 dark:hover:bg-slate-800 border border-[#648CD4]/45 text-[#F6EFDD] font-bold text-xs flex items-center gap-1.5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
                      >
                        <Link2 className="w-3.5 h-3.5 text-[#D9B45A]" />
                        <span>{t('ربط بحلقة لإرسال التسميع', 'Link Circle to Send')}</span>
                      </button>
                    )}
                  </div>
                </div>
              )}

              {submissionNotice && (
                <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-400 dark:border-emerald-500/40 text-emerald-900 dark:text-emerald-100 text-xs font-semibold flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  <span>{submissionNotice}</span>
                </div>
              )}
            </div>
          )}

          {/* Latest Supervisor Review & Voice Feedback Card for Child */}
          {activeProfile.remoteLink &&
            kidRemoteSubmissions.length > 0 &&
            (() => {
              const latestSub = kidRemoteSubmissions[0];
              const subSurah = SURAHS_LIST.find((s) => s.number === latestSub.surahNumber);
              const subSurahLabel = subSurah
                ? getSurahFullTitle(subSurah, lang)
                : `${t('سورة', 'Surah')} ${formatLocalizedDigits(latestSub.surahNumber, lang)}`;
              const subAyahLabel = formatLocalizedDigits(latestSub.ayahNumber, lang);
              const isPlayingSupAudio = playingRemoteAudioId === `sup-${latestSub.id}`;
              return (
                <div
                  className={`p-4 rounded-2xl border space-y-2.5 ${
                    latestSub.status === 'approved'
                      ? 'bg-emerald-50 dark:bg-emerald-950/35 border-emerald-400 dark:border-emerald-500/40'
                      : latestSub.status === 'retry'
                      ? 'bg-amber-50 dark:bg-amber-950/35 border-amber-400 dark:border-amber-500/40'
                      : 'bg-white dark:bg-slate-950/80 border-[#D9B45A]/25 dark:border-slate-800'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-xs sm:text-sm font-bold text-[#1B1A17] dark:text-[#F6EFDD]">
                      {latestSub.status === 'approved' ? (
                        <Star className="w-4 h-4 text-[#D9B45A] fill-[#D9B45A]" />
                      ) : latestSub.status === 'retry' ? (
                        <RotateCcw className="w-4 h-4 text-amber-600 dark:text-amber-300" />
                      ) : (
                        <Inbox className="w-4 h-4 text-sky-600 dark:text-sky-300" />
                      )}
                      <span>
                        {latestSub.status === 'approved'
                          ? t(
                              `ما شاء الله! اعتمد المشرف تسميعك (${subSurahLabel} · الآية ${subAyahLabel})`,
                              `MashaAllah! Approved by supervisor (${subSurahLabel} · Ayah ${subAyahLabel})`
                            )
                          : latestSub.status === 'retry'
                          ? t(
                              `توجيه لطيف من المشرف (${subSurahLabel} · الآية ${subAyahLabel})`,
                              `Gentle guidance from supervisor (${subSurahLabel} · Ayah ${subAyahLabel})`
                            )
                          : t(
                              `تم إرسال تسميع ${subSurahLabel} (الآية ${subAyahLabel}) وبانتظار المشرف`,
                              `Sent ${subSurahLabel} (Ayah ${subAyahLabel}) — awaiting review`
                            )}
                      </span>
                    </div>

                    {(() => {
                      const supAudioSrc =
                        latestSub.supervisorAudioUrl ||
                        latestSub.supervisorCloudAudioUrl ||
                        latestSub.supervisorAudioDataUrl;
                      if (!supAudioSrc) return null;
                      return (
                        <button
                          type="button"
                          onClick={() =>
                            onPlayRemoteAudioUrl(`sup-${latestSub.id}`, supAudioSrc)
                          }
                          className="min-h-[44px] px-4 py-2 rounded-xl bg-[#D9B45A] text-[#1B1A17] text-xs font-bold flex items-center gap-1.5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
                        >
                          {isPlayingSupAudio ? (
                            <Square className="w-3.5 h-3.5" />
                          ) : (
                            <Play className="w-3.5 h-3.5" />
                          )}
                          <span>
                            {isPlayingSupAudio
                              ? t('إيقاف رسالة المشرف', 'Stop Feedback')
                              : t('اسمع تشجيع المشرف', 'Hear Encouragement')}
                          </span>
                        </button>
                      );
                    })()}
                  </div>

                  {latestSub.supervisorFeedbackText && (
                    <p className="text-xs sm:text-sm text-[#4B4539] dark:text-slate-200 leading-relaxed">
                      {isEnglish
                        ? `"${latestSub.supervisorFeedbackText}"`
                        : `«${latestSub.supervisorFeedbackText}»`}
                    </p>
                  )}
                </div>
              );
            })()}
        </div>
      )}

      {/* Kid Garden & Surah Badges Showcase */}
      <div className="rounded-2xl bg-[#FBF7EE] dark:bg-[#10161f] border border-[#D9B45A]/30 dark:border-slate-800 p-4 sm:p-5 grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="flex items-center gap-4">
          <div className="w-14 h-14 rounded-2xl bg-emerald-50 dark:bg-emerald-950/70 border border-emerald-400/50 dark:border-emerald-500/40 flex items-center justify-center text-emerald-700 dark:text-emerald-300 shrink-0">
            <Sprout className="w-7 h-7" />
          </div>
          <div className="flex-1 min-w-0 space-y-1.5">
            <div className="flex items-center justify-between text-xs sm:text-sm">
              <span className="font-bold text-[#1B1A17] dark:text-[#F6EFDD]">
                {t(
                  `حديقة الحفظ: ${getGardenStageDisplayName(gardenStage.level, lang)}`,
                  `Hifz Garden: ${getGardenStageDisplayName(gardenStage.level, lang)}`
                )}
              </span>
              <span className="text-emerald-700 dark:text-emerald-300 font-bold tabular-nums">
                {t(
                  `المستوى ${formatLocalizedDigits(gardenStage.level, lang)}`,
                  `Level ${formatLocalizedDigits(gardenStage.level, lang)}`
                )}
              </span>
            </div>
            <div className="h-2.5 rounded-full bg-[#EFE7D4] dark:bg-slate-900 overflow-hidden">
              <div
                className="h-full bg-emerald-500 dark:bg-emerald-400 transition-all duration-300"
                style={{ width: `${gardenStage.progressPercent}%` }}
              />
            </div>
            <div className="text-[11px] text-[#6B6251] dark:text-slate-400 tabular-nums">
              {t(
                `${formatLocalizedDigits(activeProfile.stars, lang)} نجمة مكتسبة · الهدف التالي ${formatLocalizedDigits(gardenStage.nextMilestone, lang)} نجمة`,
                `${formatLocalizedDigits(activeProfile.stars, lang)} stars earned · Next goal ${formatLocalizedDigits(gardenStage.nextMilestone, lang)} stars`
              )}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3 sm:border-s sm:border-[#D9B45A]/20 dark:sm:border-slate-800 sm:ps-4">
          <div className="w-14 h-14 rounded-2xl bg-[#1F3A6E] dark:bg-[#142038] border border-[#D9B45A]/35 flex items-center justify-center text-[#D9B45A] shrink-0">
            <Award className="w-7 h-7" />
          </div>
          <div className="min-w-0 flex-1 space-y-1">
            <div className="text-xs sm:text-sm font-bold text-[#1B1A17] dark:text-[#F6EFDD] tabular-nums">
              {t(
                `أوسمة السور المكتملة (${formatLocalizedDigits(activeProfile.completedSurahs.length, lang)})`,
                `Completed Surah Badges (${formatLocalizedDigits(activeProfile.completedSurahs.length, lang)})`
              )}
            </div>
            {activeProfile.completedSurahs.length === 0 ? (
              <p className="text-[11px] text-[#6B6251] dark:text-slate-400">
                {t(
                  'أكمل جميع آيات السورة لتضيء هنا بوسام ذهبي خاص بك',
                  'Complete all ayat of a Surah to unlock your golden badge here'
                )}
              </p>
            ) : (
              <div className="flex flex-wrap gap-1.5 text-xs text-[#8A6418] dark:text-[#D9B45A] font-semibold">
                {activeProfile.completedSurahs.map((sNum) => {
                  const s = SURAHS_LIST.find((x) => x.number === sNum);
                  const surahBadgeName = s
                    ? getSurahDisplayName(s, lang)
                    : formatLocalizedDigits(sNum, lang);
                  return (
                    <span key={sNum}>
                      {t(`وسام ${surahBadgeName}`, `${surahBadgeName} Badge`)}
                    </span>
                  );
                })}
              </div>
            )}
            <div className="pt-1">
              <button
                type="button"
                onClick={() =>
                  onOpenCertificate({
                    initialMode:
                      activeProfile.completedSurahs.length > 0 ? 'certificate' : 'progress_report',
                    data: {
                      childName: displayKidName(activeProfile.name),
                      stars: activeProfile.stars,
                      masteredCount: activeProfile.masteredAyahKeys.length,
                      completedSurahs: activeProfile.completedSurahs,
                      currentWird: activeProfile.dailyWird,
                      circleCode: activeProfile.remoteLink?.circleCode,
                    },
                  })
                }
                className="min-h-[38px] px-3 py-1.5 rounded-xl bg-white dark:bg-slate-900 hover:bg-[#F3E9D2] dark:hover:bg-slate-800 border border-[#D9B45A]/30 dark:border-slate-700 text-xs font-bold text-[#8A6418] dark:text-[#D9B45A] inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
              >
                <Award className="w-3.5 h-3.5 shrink-0" />
                <span>{t('شهادتي وتقرير إنجازي', 'My Certificate & Report')}</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </>
  );
};
