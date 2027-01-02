import React from 'react';
import {
  AlertCircle,
  Award,
  Bell,
  BellOff,
  Check,
  CheckCircle2,
  Copy,
  KeyRound,
  Link2,
  LogOut,
  QrCode,
  Radio,
  RefreshCw,
  Send,
  ShieldCheck,
  Users,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import { SURAHS_LIST, getSurahFullTitle } from '../../data/quranMetadata';
import {
  RemoteCircleSupervisorSession,
  RemoteKidsMember,
  RemoteVoiceSubmission,
  saveSupervisorCircleSession,
} from '../../data/kidsCircleApiService';
import type { CloudKidsCircleSummary } from '../../data/firestoreCloudSync';
import { KidsDailyWird, KidsRepeatCount, clampWirdRange } from '../../utils/kidsHifzStore';
import type { KidPerformanceRow } from '../../utils/circleAnalytics';
import type { KidsCertificateInput, KidsCertificateMode } from '../../utils/kidsCertificateBuilder';
import { CircleSupervisorAnalytics } from '../CircleSupervisorAnalytics';
import { toArabicIndic } from '../khatma/KhatmaRing';
import { useLanguage } from '../../utils/i18n';
import { renderAvatarIcon } from './kidsAvatar';
import { SupervisorCloudBar } from './SupervisorCloudBar';
import { SupervisorRemoteSetup } from './SupervisorRemoteSetup';
import { SupervisorVoiceInbox } from './SupervisorVoiceInbox';

interface SupervisorRemotePanelProps {
  cloudUser: User | null;
  supervisorSession: RemoteCircleSupervisorSession | null;
  setSupervisorSession: (sess: RemoteCircleSupervisorSession | null) => void;
  isCloudSyncing: boolean;
  isCloudSigningIn: boolean;
  cloudAuthError: string | null;
  cloudSyncNotice: string | null;
  cloudCircles: CloudKidsCircleSummary[];
  onSyncActiveCircle: () => void;
  onSignOut: () => void;
  onSignInWithGoogle: () => void;
  onOpenOrRestoreCircle: (c: CloudKidsCircleSummary) => void;

  createCircleTitle: string;
  setCreateCircleTitle: (val: string) => void;
  createSupervisorName: string;
  setCreateSupervisorName: (val: string) => void;
  connectCircleCode: string;
  setConnectCircleCode: (val: string) => void;
  connectAdminKey: string;
  setConnectAdminKey: (val: string) => void;
  onCreateRemoteCircle: (e: React.FormEvent) => void;
  onConnectExistingCircle: (e: React.FormEvent) => void;

  remoteCircleKids: RemoteKidsMember[];
  setRemoteCircleKids: React.Dispatch<React.SetStateAction<RemoteKidsMember[]>>;
  remoteSubmissions: RemoteVoiceSubmission[];
  setRemoteSubmissions: React.Dispatch<React.SetStateAction<RemoteVoiceSubmission[]>>;
  selectedRemoteKidId: string | null;
  setSelectedRemoteKidId: (id: string | null) => void;
  remoteWirdDraft: KidsDailyWird;
  setRemoteWirdDraft: React.Dispatch<React.SetStateAction<KidsDailyWird>>;
  inboxFilter: 'pending' | 'all';
  setInboxFilter: React.Dispatch<React.SetStateAction<'pending' | 'all'>>;
  inboxTabRefs: React.MutableRefObject<Record<'pending' | 'all', HTMLButtonElement | null>>;
  remoteLoading: boolean;
  remoteError: string | null;
  setRemoteError: (msg: string | null) => void;
  remoteSuccessMsg: string | null;
  setRemoteSuccessMsg: (msg: string | null) => void;
  copiedCodeLabel: string | null;
  supPushEnabled: boolean;
  supPushBusy: boolean;
  pushNotice: { tone: 'ok' | 'err'; text: string } | null;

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
  onToggleSupervisorPush: () => void;
  onRefreshSupervisorCircle: (sess: RemoteCircleSupervisorSession, silent: boolean) => void;
  onOpenPrivacy: () => void;
  onOpenInvitePoster: () => void;
  onCopyText: (label: string, value: string) => void;
  onOpenCertificate: (payload: {
    initialMode: KidsCertificateMode;
    data: KidsCertificateInput;
  }) => void;
  onPushRemoteWird: () => void;
  onAutoEvaluateSubmission: (sub: RemoteVoiceSubmission) => void;
  onPlayRemoteAudioUrl: (audioId: string, srcUrl?: string) => void;
  onToggleSupervisorVoiceDraft: (subId: string) => void;
  onReviewRemoteSubmission: (subId: string, decision: 'approved' | 'retry') => void;
}

export const SupervisorRemotePanel: React.FC<SupervisorRemotePanelProps> = ({
  cloudUser,
  supervisorSession,
  setSupervisorSession,
  isCloudSyncing,
  isCloudSigningIn,
  cloudAuthError,
  cloudSyncNotice,
  cloudCircles,
  onSyncActiveCircle,
  onSignOut,
  onSignInWithGoogle,
  onOpenOrRestoreCircle,
  createCircleTitle,
  setCreateCircleTitle,
  createSupervisorName,
  setCreateSupervisorName,
  connectCircleCode,
  setConnectCircleCode,
  connectAdminKey,
  setConnectAdminKey,
  onCreateRemoteCircle,
  onConnectExistingCircle,
  remoteCircleKids,
  setRemoteCircleKids,
  remoteSubmissions,
  setRemoteSubmissions,
  selectedRemoteKidId,
  setSelectedRemoteKidId,
  remoteWirdDraft,
  setRemoteWirdDraft,
  inboxFilter,
  setInboxFilter,
  inboxTabRefs,
  remoteLoading,
  remoteError,
  setRemoteError,
  remoteSuccessMsg,
  setRemoteSuccessMsg,
  copiedCodeLabel,
  supPushEnabled,
  supPushBusy,
  pushNotice,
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
  onToggleSupervisorPush,
  onRefreshSupervisorCircle,
  onOpenPrivacy,
  onOpenInvitePoster,
  onCopyText,
  onOpenCertificate,
  onPushRemoteWird,
  onAutoEvaluateSubmission,
  onPlayRemoteAudioUrl,
  onToggleSupervisorVoiceDraft,
  onReviewRemoteSubmission,
}) => {
  const { lang, t } = useLanguage();

  const pendingInboxCount = remoteSubmissions.filter((s) => s.status === 'pending').length;
  const filteredSubmissions =
    inboxFilter === 'pending'
      ? remoteSubmissions.filter((s) => s.status === 'pending')
      : remoteSubmissions;
  const selectedRemoteKid =
    remoteCircleKids.find((k) => k.kidId === selectedRemoteKidId) || null;
  const remoteDraftSurahMeta =
    SURAHS_LIST.find((s) => s.number === remoteWirdDraft.surahNumber) || SURAHS_LIST[0];

  const originUrl = typeof window !== 'undefined' ? window.location.origin : '';
  const childInviteUrl = supervisorSession
    ? `${originUrl}/?tab=kids&circle=${supervisorSession.circleCode}`
    : '';
  const secretSupervisorUrl = supervisorSession
    ? `${originUrl}/?tab=kids&circle=${supervisorSession.circleCode}&adminKey=${encodeURIComponent(supervisorSession.adminKey)}`
    : '';

  return (
    <div
      id="kids-sup-panel-remote"
      role="tabpanel"
      aria-labelledby="kids-sup-tab-remote"
      className="space-y-6"
    >
      {/* Cloud Persistence & Google Account Sync Bar */}
      <SupervisorCloudBar
        cloudUser={cloudUser}
        supervisorSession={supervisorSession}
        isCloudSyncing={isCloudSyncing}
        isCloudSigningIn={isCloudSigningIn}
        cloudAuthError={cloudAuthError}
        cloudSyncNotice={cloudSyncNotice}
        cloudCircles={cloudCircles}
        onSyncActiveCircle={onSyncActiveCircle}
        onSignOut={onSignOut}
        onSignInWithGoogle={onSignInWithGoogle}
        onOpenOrRestoreCircle={onOpenOrRestoreCircle}
      />

      {remoteError && (
        <div className="p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-300 dark:border-rose-500/40 text-rose-900 dark:text-rose-100 text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 text-rose-500 dark:text-rose-400 shrink-0" />
          <span>{remoteError}</span>
        </div>
      )}
      {remoteSuccessMsg && (
        <div className="p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-400 dark:border-emerald-500/40 text-emerald-900 dark:text-emerald-100 text-xs font-semibold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
          <span>{remoteSuccessMsg}</span>
        </div>
      )}

      {!supervisorSession ? (
        <SupervisorRemoteSetup
          createCircleTitle={createCircleTitle}
          setCreateCircleTitle={setCreateCircleTitle}
          createSupervisorName={createSupervisorName}
          setCreateSupervisorName={setCreateSupervisorName}
          connectCircleCode={connectCircleCode}
          setConnectCircleCode={setConnectCircleCode}
          connectAdminKey={connectAdminKey}
          setConnectAdminKey={setConnectAdminKey}
          remoteLoading={remoteLoading}
          onCreateRemoteCircle={onCreateRemoteCircle}
          onConnectExistingCircle={onConnectExistingCircle}
        />
      ) : (
        <>
          {/* Active Remote Circle Summary & Share Card */}
          <div className="rounded-2xl bg-[#FBF7EE] dark:bg-[#10161f] border border-[#D9B45A]/40 dark:border-[#D9B45A]/35 p-4 sm:p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2 text-xs text-emerald-700 dark:text-emerald-300 font-bold">
                  <Radio className="w-3.5 h-3.5" />
                  <span>{t('حلقة متصلة ومباشرة', 'Live Connected Circle')}</span>
                  <span aria-hidden="true">·</span>
                  <span>
                    {t(
                      `إشراف: ${supervisorSession.supervisorName}`,
                      `Supervisor: ${supervisorSession.supervisorName}`
                    )}
                  </span>
                </div>
                <h2 className="text-lg sm:text-xl font-bold text-[#1B1A17] dark:text-[#F6EFDD] font-kufi">
                  {supervisorSession.title}
                </h2>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="px-4 py-2 rounded-xl bg-[#1F3A6E] dark:bg-[#142038] border border-[#D9B45A]/50 text-center">
                  <div className="text-[10px] text-[#E5DCC5] dark:text-slate-300">
                    {t('كود انضمام الأطفال', 'Children Join Code')}
                  </div>
                  <div className="text-xl font-bold text-[#D9B45A] tracking-widest tabular-nums" dir="ltr">
                    {supervisorSession.circleCode}
                  </div>
                </div>

                <button
                  type="button"
                  disabled={supPushBusy}
                  aria-pressed={supPushEnabled}
                  onClick={onToggleSupervisorPush}
                  className={`min-h-[44px] px-3.5 py-2 rounded-xl border text-xs font-bold flex items-center gap-1.5 whitespace-nowrap cursor-pointer disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A] ${
                    supPushEnabled
                      ? 'bg-emerald-700 hover:bg-emerald-800 border-emerald-600 text-white'
                      : 'bg-white dark:bg-slate-900 hover:bg-[#F3E9D2] dark:hover:bg-slate-800 border-[#D9B45A]/30 dark:border-slate-700 text-[#1B1A17] dark:text-slate-200'
                  }`}
                >
                  {supPushEnabled ? (
                    <Bell className="w-4 h-4 shrink-0" />
                  ) : (
                    <BellOff className="w-4 h-4 shrink-0" />
                  )}
                  <span>
                    {supPushEnabled
                      ? t('التنبيهات مفعّلة', 'Alerts On')
                      : t('تفعيل التنبيهات', 'Enable Alerts')}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => onRefreshSupervisorCircle(supervisorSession, false)}
                  className="min-h-[44px] px-3.5 py-2 rounded-xl bg-white dark:bg-slate-900 hover:bg-[#F3E9D2] dark:hover:bg-slate-800 border border-[#D9B45A]/30 dark:border-slate-700 text-xs font-bold text-[#1B1A17] dark:text-slate-200 flex items-center gap-1.5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
                >
                  <RefreshCw className={`w-4 h-4 ${remoteLoading ? 'animate-spin' : ''}`} />
                  <span>{t('تحديث', 'Refresh')}</span>
                </button>

                <button
                  type="button"
                  onClick={onOpenPrivacy}
                  className="min-h-[44px] px-3.5 py-2 rounded-xl bg-white dark:bg-slate-900 hover:bg-[#F3E9D2] dark:hover:bg-slate-800 border border-emerald-500/35 text-xs font-bold text-emerald-800 dark:text-emerald-200 flex items-center gap-1.5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
                >
                  <ShieldCheck className="w-4 h-4 shrink-0" />
                  <span>{t('الخصوصية', 'Privacy')}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    saveSupervisorCircleSession(null);
                    setSupervisorSession(null);
                    setRemoteCircleKids([]);
                    setRemoteSubmissions([]);
                  }}
                  className="min-h-[44px] px-3.5 py-2 rounded-xl bg-rose-50 dark:bg-rose-950/40 hover:bg-rose-100 dark:hover:bg-rose-950/70 border border-rose-300 dark:border-rose-500/35 text-xs font-bold text-rose-800 dark:text-rose-200 flex items-center gap-1.5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
                >
                  <LogOut className="w-4 h-4" />
                  <span>{t('إغلاق الجلسة', 'End Session')}</span>
                </button>
              </div>
            </div>
            {pushNotice && (
              <p
                className={`text-xs font-semibold ${
                  pushNotice.tone === 'ok'
                    ? 'text-emerald-700 dark:text-emerald-300'
                    : 'text-rose-700 dark:text-rose-300'
                }`}
              >
                {pushNotice.text}
              </p>
            )}

            {/* Copyable Invite Links */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-[#D9B45A]/20 dark:border-slate-800/80">
              <button
                type="button"
                onClick={() => onCopyText('childLink', childInviteUrl)}
                className="min-h-[44px] px-4 py-2.5 rounded-xl bg-white dark:bg-slate-950 hover:bg-[#F3E9D2]/60 dark:hover:bg-slate-900 border border-[#D9B45A]/25 dark:border-slate-800 text-xs font-semibold text-[#1B1A17] dark:text-slate-200 flex items-center justify-between gap-2 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
              >
                <span className="flex items-center gap-2">
                  <Link2 className="w-4 h-4 text-[#8A6418] dark:text-[#D9B45A]" />
                  <span>{t('نسخ رابط انضمام الأطفال المباشر', 'Copy Direct Child Invite Link')}</span>
                </span>
                {copiedCodeLabel === 'childLink' ? (
                  <span className="text-emerald-700 dark:text-emerald-300 flex items-center gap-1">
                    <Check className="w-3.5 h-3.5" /> {t('تم النسخ', 'Copied')}
                  </span>
                ) : (
                  <Copy className="w-3.5 h-3.5 text-[#6B6251] dark:text-slate-400" />
                )}
              </button>

              <button
                type="button"
                onClick={() => onCopyText('adminLink', secretSupervisorUrl)}
                className="min-h-[44px] px-4 py-2.5 rounded-xl bg-white dark:bg-slate-950 hover:bg-[#F3E9D2]/60 dark:hover:bg-slate-900 border border-amber-400/50 dark:border-amber-500/30 text-xs font-semibold text-amber-950 dark:text-amber-100 flex items-center justify-between gap-2 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
              >
                <span className="flex items-center gap-2">
                  <KeyRound className="w-4 h-4 text-[#8A6418] dark:text-amber-400" />
                  <span>
                    {t(
                      'نسخ رابط المشرف السري (لجهازك فقط)',
                      'Copy Secret Supervisor Link (Your Device Only)'
                    )}
                  </span>
                </span>
                {copiedCodeLabel === 'adminLink' ? (
                  <span className="text-emerald-700 dark:text-emerald-300 flex items-center gap-1">
                    <Check className="w-3.5 h-3.5" /> {t('تم النسخ', 'Copied')}
                  </span>
                ) : (
                  <Copy className="w-3.5 h-3.5 text-[#6B6251] dark:text-slate-400" />
                )}
              </button>

              <button
                type="button"
                onClick={onOpenInvitePoster}
                className="sm:col-span-2 min-h-[44px] px-4 py-2.5 rounded-xl bg-[#1F3A6E] hover:bg-[#192f59] border border-[#D9B45A]/55 text-xs font-bold text-[#F6EFDD] flex items-center justify-center gap-2 cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
              >
                <QrCode className="w-4 h-4 text-[#D9B45A]" />
                <span>
                  {t(
                    'بطاقة دعوة الحلقة القابلة للطباعة والمشاركة (QR + كود)',
                    'Printable Circle Invite Poster & QR Code'
                  )}
                </span>
              </button>
            </div>
          </div>

          {/* Advanced Circle Supervisor Analytics Dashboard */}
          <CircleSupervisorAnalytics
            circleTitle={supervisorSession.title}
            circleCode={supervisorSession.circleCode}
            kids={remoteCircleKids}
            submissions={remoteSubmissions}
            selectedKidId={selectedRemoteKidId}
            onSelectKid={(kidId) => setSelectedRemoteKidId(kidId)}
            onIssueCertificate={(row: KidPerformanceRow, mode: KidsCertificateMode) => {
              const member = remoteCircleKids.find((k) => k.kidId === row.kidId);
              onOpenCertificate({
                initialMode: mode,
                data: {
                  childName: displayKidName(row.name),
                  stars: row.stars,
                  masteredCount: row.masteredCount,
                  completedSurahs: member?.completedSurahs ?? [],
                  currentWird: row.dailyWird,
                  circleTitle: supervisorSession.title,
                  circleCode: supervisorSession.circleCode,
                  submissionsCount: row.submissionsCount,
                  approvedCount: row.approvedCount,
                  pendingCount: row.pendingCount,
                  avgAutoAccuracyPercent: row.avgAutoAccuracyPercent,
                  totalRecitedMinutes: Math.round((row.totalRecitedSeconds / 60) * 10) / 10,
                },
              });
            }}
          />

          {/* Remote Kids List + Remote Wird Push */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Joined Kids + Assign Wird */}
            <div className="rounded-2xl bg-[#FBF7EE] dark:bg-[#10161f] border border-[#D9B45A]/30 dark:border-slate-800 p-4 sm:p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-bold text-[#1B1A17] dark:text-[#F6EFDD] flex items-center gap-2">
                  <Users className="w-4 h-4 text-[#8A6418] dark:text-[#D9B45A]" />
                  <span>
                    {t(
                      `الأطفال المنضمون (${toArabicIndic(remoteCircleKids.length)})`,
                      `Joined Children (${remoteCircleKids.length})`
                    )}
                  </span>
                </h3>
              </div>

              {remoteCircleKids.length === 0 ? (
                <div className="p-6 rounded-xl bg-white dark:bg-slate-950/70 border border-[#D9B45A]/20 dark:border-slate-800 text-center space-y-2">
                  <p className="text-xs text-[#4B4539] dark:text-slate-300">
                    {t(
                      'لم ينضم أي طفل للحلقة بعد. اعطِ الطفل الكود ',
                      'No child has joined yet. Give your child the code '
                    )}
                    <span
                      className="text-[#8A6418] dark:text-[#D9B45A] font-bold tabular-nums"
                      dir="ltr"
                    >
                      {supervisorSession.circleCode}
                    </span>{' '}
                    {t('ليدخل من جهازه.', 'to join from their device.')}
                  </p>
                </div>
              ) : (
                <div className="space-y-2.5 max-h-[240px] overflow-y-auto pe-1">
                  {remoteCircleKids.map((kid) => {
                    const isSel = kid.kidId === selectedRemoteKidId;
                    const kSurah = SURAHS_LIST.find((s) => s.number === kid.dailyWird.surahNumber);
                    const kSurahLabel = kSurah ? getSurahFullTitle(kSurah, lang) : '';
                    return (
                      <button
                        key={kid.kidId}
                        type="button"
                        aria-pressed={isSel}
                        onClick={() => setSelectedRemoteKidId(kid.kidId)}
                        className={`w-full text-start p-3 rounded-xl border flex items-center justify-between gap-3 cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A] ${
                          isSel
                            ? 'bg-[#1F3A6E] dark:bg-[#1F3A6E]/55 border-[#D9B45A] text-[#F6EFDD]'
                            : 'bg-white dark:bg-slate-950/80 border-[#D9B45A]/20 dark:border-slate-800 text-[#1B1A17] dark:text-slate-200 hover:border-[#D9B45A]'
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span
                            className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                              isSel
                                ? 'bg-[#D9B45A] text-[#1B1A17]'
                                : 'bg-[#F3E9D2] dark:bg-slate-900 text-[#8A6418] dark:text-[#D9B45A]'
                            }`}
                          >
                            {renderAvatarIcon(kid.avatarId, 'w-5 h-5')}
                          </span>
                          <div className="min-w-0">
                            <div className="font-bold text-sm truncate">
                              {displayKidName(kid.name)}
                            </div>
                            <div
                              className={`text-[11px] tabular-nums truncate ${
                                isSel ? 'text-[#E5DCC5]' : 'text-[#6B6251] dark:text-slate-300'
                              }`}
                            >
                              {t(
                                `${toArabicIndic(kid.stars)} نجمة · ورد ${kSurahLabel} (${toArabicIndic(kid.dailyWird.startAyah)}–${toArabicIndic(kid.dailyWird.endAyah)})`,
                                `${kid.stars} stars · ${kSurahLabel} (${kid.dailyWird.startAyah}–${kid.dailyWird.endAyah})`
                              )}
                            </div>
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}

              {selectedRemoteKid && (
                <div className="pt-4 border-t border-[#D9B45A]/20 dark:border-slate-800 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="text-xs font-bold text-[#8A6418] dark:text-[#D9B45A]">
                      {t(
                        `إرسال ورد جديد لجهاز: ${displayKidName(selectedRemoteKid.name)}`,
                        `Send New Wird to: ${displayKidName(selectedRemoteKid.name)}`
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        const kSubs = remoteSubmissions.filter(
                          (s) => s.kidId === selectedRemoteKid.kidId
                        );
                        const approvedCount = kSubs.filter((s) => s.status === 'approved').length;
                        const pendingCount = kSubs.filter((s) => s.status === 'pending').length;
                        const evaluated = kSubs.filter(
                          (s) =>
                            s.autoEvaluation?.status === 'evaluated' &&
                            typeof s.autoEvaluation.accuracyPercent === 'number'
                        );
                        const avgAcc =
                          evaluated.length > 0
                            ? Math.round(
                                evaluated.reduce(
                                  (sum, s) => sum + (s.autoEvaluation?.accuracyPercent || 0),
                                  0
                                ) / evaluated.length
                              )
                            : null;
                        const totalSec = kSubs.reduce(
                          (sum, s) => sum + Math.max(0, Number(s.durationSec) || 0),
                          0
                        );
                        onOpenCertificate({
                          initialMode: 'progress_report',
                          data: {
                            childName: displayKidName(selectedRemoteKid.name),
                            stars: selectedRemoteKid.stars,
                            masteredCount: selectedRemoteKid.masteredAyahKeys.length,
                            completedSurahs: selectedRemoteKid.completedSurahs,
                            currentWird: selectedRemoteKid.dailyWird,
                            circleTitle: supervisorSession.title,
                            circleCode: supervisorSession.circleCode,
                            submissionsCount: kSubs.length,
                            approvedCount,
                            pendingCount,
                            avgAutoAccuracyPercent: avgAcc,
                            totalRecitedMinutes: Math.round((totalSec / 60) * 10) / 10,
                          },
                        });
                      }}
                      className="min-h-[34px] px-3 py-1.5 rounded-lg bg-white dark:bg-slate-900 hover:bg-[#F3E9D2] dark:hover:bg-slate-800 border border-[#D9B45A]/30 dark:border-slate-700 text-[11px] font-bold text-[#8A6418] dark:text-[#D9B45A] inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
                    >
                      <Award className="w-3.5 h-3.5 shrink-0" />
                      <span>{t('شهادة / تقرير لولي الأمر', 'Certificate / Report')}</span>
                    </button>
                  </div>

                  <select
                    aria-label={t('سورة الورد عن بعد', 'Remote Wird Surah')}
                    value={remoteWirdDraft.surahNumber}
                    onChange={(e) => {
                      const sNum = Number(e.target.value);
                      const meta = SURAHS_LIST.find((x) => x.number === sNum) || SURAHS_LIST[0];
                      setRemoteWirdDraft((prev) => ({
                        ...prev,
                        surahNumber: meta.number,
                        startAyah: 1,
                        endAyah: Math.min(
                          meta.numberOfAyahs,
                          meta.numberOfAyahs <= 10 ? meta.numberOfAyahs : 5
                        ),
                      }));
                    }}
                    className="w-full min-h-[42px] px-3 py-2 rounded-xl bg-white dark:bg-slate-950 border border-[#D9B45A]/30 dark:border-slate-800 text-xs text-[#1B1A17] dark:text-[#F6EFDD] focus:border-[#D9B45A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
                  >
                    {SURAHS_LIST.map((s) => (
                      <option
                        key={s.number}
                        value={s.number}
                        className="bg-white text-[#1B1A17] dark:bg-slate-900 dark:text-[#F6EFDD]"
                      >
                        {t(
                          `${toArabicIndic(s.number)}. سورة ${s.name} (${toArabicIndic(s.numberOfAyahs)} آية)`,
                          `${s.number}. Surah ${s.englishName} (${s.numberOfAyahs} Ayahs)`
                        )}
                      </option>
                    ))}
                  </select>

                  <div className="grid grid-cols-3 gap-2">
                    <div>
                      <label className="block text-[11px] text-[#6B6251] dark:text-slate-400 mb-1">
                        {t('من آية', 'From Ayah')}
                      </label>
                      <input
                        type="number"
                        min={1}
                        max={remoteDraftSurahMeta.numberOfAyahs}
                        value={remoteWirdDraft.startAyah}
                        onChange={(e) => {
                          const c = clampWirdRange(
                            remoteWirdDraft.surahNumber,
                            Number(e.target.value),
                            remoteWirdDraft.endAyah
                          );
                          setRemoteWirdDraft((prev) => ({ ...prev, ...c }));
                        }}
                        className="w-full min-h-[40px] px-2.5 rounded-xl bg-white dark:bg-slate-950 border border-[#D9B45A]/30 dark:border-slate-800 text-xs text-[#1B1A17] dark:text-[#F6EFDD] tabular-nums focus:border-[#D9B45A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-[#6B6251] dark:text-slate-400 mb-1">
                        {t('إلى آية', 'To Ayah')}
                      </label>
                      <input
                        type="number"
                        min={remoteWirdDraft.startAyah}
                        max={remoteDraftSurahMeta.numberOfAyahs}
                        value={remoteWirdDraft.endAyah}
                        onChange={(e) => {
                          const c = clampWirdRange(
                            remoteWirdDraft.surahNumber,
                            remoteWirdDraft.startAyah,
                            Number(e.target.value)
                          );
                          setRemoteWirdDraft((prev) => ({ ...prev, ...c }));
                        }}
                        className="w-full min-h-[40px] px-2.5 rounded-xl bg-white dark:bg-slate-950 border border-[#D9B45A]/30 dark:border-slate-800 text-xs text-[#1B1A17] dark:text-[#F6EFDD] tabular-nums focus:border-[#D9B45A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-[#6B6251] dark:text-slate-400 mb-1">
                        {t('التكرار', 'Repeats')}
                      </label>
                      <select
                        value={remoteWirdDraft.repeatCount}
                        onChange={(e) =>
                          setRemoteWirdDraft((prev) => ({
                            ...prev,
                            repeatCount: Number(e.target.value) as KidsRepeatCount,
                          }))
                        }
                        className="w-full min-h-[40px] px-2 rounded-xl bg-white dark:bg-slate-950 border border-[#D9B45A]/30 dark:border-slate-800 text-xs text-[#1B1A17] dark:text-[#F6EFDD] focus:border-[#D9B45A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
                      >
                        <option value={3}>{t('٣ مرات', '3 times')}</option>
                        <option value={5}>{t('٥ مرات', '5 times')}</option>
                        <option value={7}>{t('٧ مرات', '7 times')}</option>
                      </select>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={onPushRemoteWird}
                    disabled={remoteLoading}
                    className="w-full min-h-[44px] px-4 py-2 rounded-xl bg-[#D9B45A] hover:bg-[#c9a349] disabled:opacity-50 text-[#1B1A17] text-xs font-bold flex items-center justify-center gap-2 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
                  >
                    <Send className="w-4 h-4" />
                    <span>
                      {t('اعتماد وإرسال الورد لجهاز الطفل', "Approve & Send Wird to Child's Device")}
                    </span>
                  </button>
                </div>
              )}
            </div>

            {/* Async Voice Recitation Inbox */}
            <SupervisorVoiceInbox
              supervisorSession={supervisorSession}
              remoteSubmissions={remoteSubmissions}
              setRemoteSubmissions={setRemoteSubmissions}
              filteredSubmissions={filteredSubmissions}
              pendingInboxCount={pendingInboxCount}
              inboxFilter={inboxFilter}
              setInboxFilter={setInboxFilter}
              inboxTabRefs={inboxTabRefs}
              playingRemoteAudioId={playingRemoteAudioId}
              recordingForSubId={recordingForSubId}
              supervisorAudioDraftMap={supervisorAudioDraftMap}
              evaluatingSubId={evaluatingSubId}
              confirmDeleteSubId={confirmDeleteSubId}
              setConfirmDeleteSubId={setConfirmDeleteSubId}
              deletingSubId={deletingSubId}
              setDeletingSubId={setDeletingSubId}
              reviewTextMap={reviewTextMap}
              setReviewTextMap={setReviewTextMap}
              reviewingSubId={reviewingSubId}
              activeSupStream={activeSupStream}
              displayKidName={displayKidName}
              onAutoEvaluateSubmission={onAutoEvaluateSubmission}
              onPlayRemoteAudioUrl={onPlayRemoteAudioUrl}
              onToggleSupervisorVoiceDraft={onToggleSupervisorVoiceDraft}
              onReviewRemoteSubmission={onReviewRemoteSubmission}
              setRemoteSuccessMsg={setRemoteSuccessMsg}
              setRemoteError={setRemoteError}
            />
          </div>
        </>
      )}
    </div>
  );
};
