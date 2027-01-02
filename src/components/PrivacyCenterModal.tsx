import React, { useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  CloudOff,
  Download,
  Lock,
  Mic,
  ShieldCheck,
  Trash2,
  UserMinus,
  X,
} from 'lucide-react';
import { useFirebaseAuth } from './FirebaseProvider';
import { deleteKidCircleDataApi } from '../data/kidsCircleApiService';
import { useLanguage } from '../utils/i18n';
import { useModalFocusTrap } from '../utils/phase3Helpers';
import {
  clearAllLocalBayanData,
  exportAllLocalUserDataJson,
  getParentAudioConsentRecord,
  revokeParentAudioConsent,
} from '../utils/privacyConsent';
import {
  clearAllOfflineSubmissions,
  clearOfflineSubmissionsForKid,
} from '../utils/kidsOfflineQueue';

export interface PrivacyKidsCircleContext {
  circleCode: string;
  kidId: string;
  kidName: string;
  auth: {
    adminKey?: string;
    kidToken?: string;
  };
  onAfterDeleteRecordings?: () => void;
  onAfterLeaveCircle?: () => void;
}

export interface PrivacyCenterModalProps {
  isOpen: boolean;
  onClose: () => void;
  kidsContext?: PrivacyKidsCircleContext | null;
  onLocalDataCleared?: () => void;
}

type ConfirmAction =
  | null
  | 'delete-kid-audio'
  | 'leave-circle'
  | 'delete-cloud-backup'
  | 'clear-local';

export const PrivacyCenterModal: React.FC<PrivacyCenterModalProps> = ({
  isOpen,
  onClose,
  kidsContext = null,
  onLocalDataCleared,
}) => {
  const { lang } = useLanguage();
  const isEnglish = lang === 'en';
  const dialogRef = useRef<HTMLDivElement | null>(null);

  const [activeTab, setActiveTab] = useState<'policy' | 'controls'>('controls');
  const [hasConsent, setHasConsent] = useState(false);
  const [consentDate, setConsentDate] = useState<string | null>(null);
  const [confirmAction, setConfirmAction] = useState<ConfirmAction>(null);
  const [busyAction, setBusyAction] = useState<ConfirmAction>(null);
  const [feedback, setFeedback] = useState<{ kind: 'success' | 'error'; text: string } | null>(null);

  const { user: signedInUser } = useFirebaseAuth();

  useModalFocusTrap(isOpen, dialogRef, onClose);

  useEffect(() => {
    if (!isOpen) return;
    const record = getParentAudioConsentRecord();
    setHasConsent(Boolean(record));
    setConsentDate(record?.grantedAt ?? null);
    setConfirmAction(null);
    setBusyAction(null);
    setFeedback(null);
  }, [isOpen]);

  if (!isOpen) return null;

  const formatDate = (iso: string | null) => {
    if (!iso) return '';
    try {
      return new Intl.DateTimeFormat(isEnglish ? 'en-GB' : 'ar-EG', {
        dateStyle: 'medium',
      }).format(new Date(iso));
    } catch {
      return iso.slice(0, 10);
    }
  };

  const handleExport = () => {
    try {
      const result = exportAllLocalUserDataJson();
      setFeedback({
        kind: 'success',
        text: isEnglish
          ? `Downloaded ${result.entriesCount} local entries (secret circle tokens redacted).`
          : `تم تصدير ${result.entriesCount} سجلاً محلياً بنجاح (مع إخفاء مفاتيح الحلقات السرية).`,
      });
    } catch {
      setFeedback({
        kind: 'error',
        text: isEnglish
          ? 'Could not export local data right now.'
          : 'تعذر تصدير البيانات المحلية حالياً.',
      });
    }
  };

  const handleRevokeConsent = () => {
    revokeParentAudioConsent();
    setHasConsent(false);
    setConsentDate(null);
    setFeedback({
      kind: 'success',
      text: isEnglish
        ? 'Parent recording consent has been revoked. The app will ask again before recording.'
        : 'تم سحب موافقة التسجيل الصوتي؛ سيُطلب إذن ولي الأمر مجدداً قبل أي تسجيل قادم.',
    });
  };

  const handleDeleteKidAudio = async () => {
    if (!kidsContext) return;
    setBusyAction('delete-kid-audio');
    setFeedback(null);
    try {
      const res = await deleteKidCircleDataApi(
        kidsContext.circleCode,
        kidsContext.kidId,
        kidsContext.auth,
        { removeMember: false }
      );
      await clearOfflineSubmissionsForKid(kidsContext.circleCode, kidsContext.kidId);
      setConfirmAction(null);
      kidsContext.onAfterDeleteRecordings?.();
      setFeedback({
        kind: 'success',
        text: isEnglish
          ? `Deleted ${res.deletedSubmissions} voice submission(s) and ${res.audioFilesRemoved} audio file(s).`
          : `تم حذف ${res.deletedSubmissions} تسميعاً و${res.audioFilesRemoved} ملفاً صوتياً من الخادم.`,
      });
    } catch (err) {
      setFeedback({
        kind: 'error',
        text:
          err instanceof Error
            ? err.message
            : isEnglish
            ? 'Failed to delete child recordings.'
            : 'تعذر حذف التسجيلات الصوتية للطفل.',
      });
    } finally {
      setBusyAction(null);
    }
  };

  const handleLeaveCircle = async () => {
    if (!kidsContext) return;
    setBusyAction('leave-circle');
    setFeedback(null);
    try {
      await deleteKidCircleDataApi(
        kidsContext.circleCode,
        kidsContext.kidId,
        kidsContext.auth,
        { removeMember: true }
      );
      await clearOfflineSubmissionsForKid(kidsContext.circleCode, kidsContext.kidId);
      setConfirmAction(null);
      kidsContext.onAfterLeaveCircle?.();
      setFeedback({
        kind: 'success',
        text: isEnglish
          ? 'Child profile, voice recordings, and push subscriptions were removed from the circle.'
          : 'تم حذف ملف الطفل وتسجيلاته الصوتية وإشعاراته من الحلقة نهائياً.',
      });
    } catch (err) {
      setFeedback({
        kind: 'error',
        text:
          err instanceof Error
            ? err.message
            : isEnglish
            ? 'Failed to remove child from the circle.'
            : 'تعذر حذف الطفل من الحلقة.',
      });
    } finally {
      setBusyAction(null);
    }
  };

  const handleDeleteCloudBackup = async () => {
    if (!signedInUser) return;
    setBusyAction('delete-cloud-backup');
    setFeedback(null);
    try {
      const { deleteUserBackupFromCloud } = await import('../data/firestoreCloudSync');
      await deleteUserBackupFromCloud(signedInUser.uid);
      setConfirmAction(null);
      setFeedback({
        kind: 'success',
        text: isEnglish
          ? 'Your cloud backup copy has been permanently deleted.'
          : 'تم حذف نسختك الاحتياطية السحابية نهائياً.',
      });
    } catch {
      setFeedback({
        kind: 'error',
        text: isEnglish
          ? 'Could not delete cloud backup. Please verify your sign-in and try again.'
          : 'تعذر حذف النسخة السحابية. تأكد من تسجيل الدخول وحاول مجدداً.',
      });
    } finally {
      setBusyAction(null);
    }
  };

  const handleClearLocal = () => {
    setBusyAction('clear-local');
    const removed = clearAllLocalBayanData();
    revokeParentAudioConsent();
    void clearAllOfflineSubmissions();
    setHasConsent(false);
    setConsentDate(null);
    setConfirmAction(null);
    setBusyAction(null);
    setFeedback({
      kind: 'success',
      text: isEnglish
        ? `Cleared ${removed} local app entries from this device.`
        : `تم مسح ${removed} سجلاً محلياً من هذا الجهاز.`,
    });
    onLocalDataCleared?.();
  };

  return (
    <div
      className="fixed inset-0 z-[65] flex items-center justify-center p-4 bg-black/65 backdrop-blur-sm animate-in fade-in duration-150"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        dir={isEnglish ? 'ltr' : 'rtl'}
        aria-labelledby="privacy-center-title"
        className="w-full max-w-xl max-h-[88vh] flex flex-col bg-[#FBF7EE] dark:bg-[#10161f] border border-[#D9B45A]/40 rounded-2xl shadow-2xl overflow-hidden text-[#1B1A17] dark:text-[#F6EFDD]"
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-[#D9B45A]/25 dark:border-slate-800 flex items-center justify-between bg-[#F4ECDA]/60 dark:bg-slate-900/60 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#1F3A6E]/10 dark:bg-[#1F3A6E]/45 border border-[#D9B45A]/35 flex items-center justify-center text-[#8A6418] dark:text-[#D9B45A]">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h2 id="privacy-center-title" className="font-bold text-sm sm:text-base font-kufi">
                {isEnglish ? 'Privacy & Data Center' : 'مركز الخصوصية والتحكم بالبيانات'}
              </h2>
              <p className="text-[11px] text-[#5C5549] dark:text-slate-400">
                {isEnglish
                  ? 'Full transparency over recordings, storage, and deletion'
                  : 'تحكم كامل في التسجيلات الصوتية والبيانات المحلية والسحابية'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={isEnglish ? 'Close' : 'إغلاق'}
            className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg text-[#5C5549] dark:text-slate-400 hover:bg-[#EFE6D1] dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Clean Underline Tabs */}
        <div className="px-5 pt-2 border-b border-[#D9B45A]/20 dark:border-slate-800 flex items-center gap-6 shrink-0 bg-[#FBF7EE] dark:bg-[#10161f]">
          <button
            type="button"
            onClick={() => setActiveTab('controls')}
            className={`pb-2.5 text-xs font-bold border-b-2 transition-colors cursor-pointer ${
              activeTab === 'controls'
                ? 'border-[#8A6418] dark:border-[#D9B45A] text-[#1B1A17] dark:text-[#F6EFDD]'
                : 'border-transparent text-[#5C5549] dark:text-slate-400 hover:text-[#1B1A17] dark:hover:text-white'
            }`}
          >
            {isEnglish ? 'Your Data Controls' : 'التحكم ببياناتك'}
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('policy')}
            className={`pb-2.5 text-xs font-bold border-b-2 transition-colors cursor-pointer ${
              activeTab === 'policy'
                ? 'border-[#8A6418] dark:border-[#D9B45A] text-[#1B1A17] dark:text-[#F6EFDD]'
                : 'border-transparent text-[#5C5549] dark:text-slate-400 hover:text-[#1B1A17] dark:hover:text-white'
            }`}
          >
            {isEnglish ? 'Privacy Policy' : 'سياسة الخصوصية'}
          </button>
        </div>

        {/* Body */}
        <div className="p-5 overflow-y-auto space-y-3.5 flex-1">
          {feedback && (
            <div
              role="status"
              className={`p-3 rounded-xl border text-xs font-medium flex items-start gap-2 ${
                feedback.kind === 'success'
                  ? 'bg-emerald-500/10 border-emerald-500/35 text-emerald-800 dark:text-emerald-200'
                  : 'bg-rose-500/10 border-rose-500/35 text-rose-800 dark:text-rose-200'
              }`}
            >
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{feedback.text}</span>
            </div>
          )}

          {activeTab === 'policy' ? (
            <div className="space-y-3 text-xs sm:text-[13px] leading-relaxed text-[#4A4338] dark:text-slate-300">
              <div className="p-3.5 rounded-xl bg-white dark:bg-slate-950/60 border border-[#D9B45A]/20 dark:border-slate-800 space-y-1.5">
                <h3 className="font-bold text-[#1B1A17] dark:text-[#F6EFDD] flex items-center gap-1.5">
                  <Lock className="w-3.5 h-3.5 text-[#8A6418] dark:text-[#D9B45A]" />
                  {isEnglish ? '1. Local Device Storage' : '١. التخزين المحلي على جهازك'}
                </h3>
                <p>
                  {isEnglish
                    ? 'Bookmarks, reflections, reading logs, and memorization schedules stay on your device unless you choose to sign in and back them up.'
                    : 'تُحفظ العلامات والمفكرة وسجل القراءة وجداول الحفظ محلياً على جهازك فقط ما لم تختر تسجيل الدخول للنسخ الاحتياطي السحابي.'}
                </p>
              </div>

              <div className="p-3.5 rounded-xl bg-white dark:bg-slate-950/60 border border-[#D9B45A]/20 dark:border-slate-800 space-y-1.5">
                <h3 className="font-bold text-[#1B1A17] dark:text-[#F6EFDD] flex items-center gap-1.5">
                  <Mic className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400" />
                  {isEnglish ? '2. Children’s Voice Recordings' : '٢. التسجيلات الصوتية للأطفال'}
                </h3>
                <p>
                  {isEnglish
                    ? 'Before a child records recitation for a Hifz circle, parent approval is required. Only the latest 25 recordings per circle are retained; older files are removed automatically. Playback uses short-lived signed links restricted to the child and supervisor.'
                    : 'يتطلب إرسال تسميع الطفل موافقة صريحة من ولي الأمر أولاً. تحتفظ الحلقة بآخر ٢٥ تسجيلاً فقط وتُحذف التسجيلات الأقدم تلقائياً. يتم تشغيل الصوت عبر روابط مؤقتة وموقّعة للطفل والمشرف فقط.'}
                </p>
              </div>

              <div className="p-3.5 rounded-xl bg-white dark:bg-slate-950/60 border border-[#D9B45A]/20 dark:border-slate-800 space-y-1.5">
                <h3 className="font-bold text-[#1B1A17] dark:text-[#F6EFDD]">
                  {isEnglish ? '3. Automated Recitation Checks' : '٣. الفحص الآلي للتلاوة'}
                </h3>
                <p>
                  {isEnglish
                    ? 'Voice clips sent for accuracy checks are processed server-side without storing permanent copies on external transcription services.'
                    : 'تُعالج المقاطع الصوتية عند تفعيل التحقق الآلي عبر الخادم دون تخزين نسخ دائمة لدى خدمة التعرف الصوتي.'}
                </p>
              </div>

              <div className="p-3.5 rounded-xl bg-white dark:bg-slate-950/60 border border-[#D9B45A]/20 dark:border-slate-800 space-y-1.5">
                <h3 className="font-bold text-[#1B1A17] dark:text-[#F6EFDD]">
                  {isEnglish ? '4. Push Alerts & Optional Cloud Backup' : '٤. الإشعارات والنسخ السحابي الاختياري'}
                </h3>
                <p>
                  {isEnglish
                    ? 'Circle notifications are opt-in and can be disabled anytime. Cloud backup is optional and tied strictly to your signed-in account, and you can delete it here with one tap.'
                    : 'إشعارات الحلقة اختيارية ويمكن إيقافها في أي وقت. النسخ السحابي اختياري ومرتبط بحسابك فقط، ويمكنك حذفه من هنا بنقرة واحدة.'}
                </p>
              </div>

              <div className="p-3.5 rounded-xl bg-[#F4ECDA]/60 dark:bg-slate-900/60 border border-[#D9B45A]/30 flex items-center gap-3.5">
                <img
                  src="/assets/aistudio/_____872d76ca.webp"
                  alt={isEnglish ? 'Bayan Quran official logo' : 'شعار تطبيق بيان القرآن الكريم'}
                  width={64}
                  height={64}
                  className="w-16 h-16 rounded-2xl object-cover border border-[#D9B45A]/40 shadow-sm shrink-0 bg-[#07213a]"
                  loading="lazy"
                />
                <div className="space-y-1 min-w-0">
                  <h3 className="font-bold text-[#1B1A17] dark:text-[#F6EFDD]">
                    {isEnglish ? 'About & Developer' : 'عن التطبيق والمطوّر'}
                  </h3>
                  <p className="text-[#4A4338] dark:text-slate-300">
                    {isEnglish
                      ? 'Bayan Quran is a free charitable Waqf project. Developed by Mohammed Mezher.'
                      : 'تطبيق بيان مشروع وقفي خيري مجاني لوجه الله تعالى. تطوير: محمد مزهر.'}
                  </p>
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              {/* Export local data */}
              <div className="p-3.5 rounded-xl bg-white dark:bg-slate-950/70 border border-[#D9B45A]/25 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-0.5">
                  <div className="font-bold text-xs sm:text-[13px] flex items-center gap-1.5">
                    <Download className="w-4 h-4 text-[#8A6418] dark:text-[#D9B45A]" />
                    <span>{isEnglish ? 'Export Local Data (JSON)' : 'تصدير بياناتك المحلية'}</span>
                  </div>
                  <p className="text-[11px] text-[#5C5549] dark:text-slate-400">
                    {isEnglish
                      ? 'Download a readable copy of your saved progress. Secret circle keys are redacted.'
                      : 'تنزيل نسخة مقروءة من بياناتك المحفوظة على هذا الجهاز مع إخفاء المفاتيح السرية.'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleExport}
                  className="min-h-[38px] px-3.5 rounded-xl border border-[#D9B45A]/45 bg-[#F4ECDA]/70 dark:bg-slate-900 hover:bg-[#EFE6D1] dark:hover:bg-slate-800 text-[#1B1A17] dark:text-[#F6EFDD] text-xs font-bold shrink-0 cursor-pointer"
                >
                  {isEnglish ? 'Download Copy' : 'تنزيل نسخة'}
                </button>
              </div>

              {/* Parent Audio Consent status */}
              <div className="p-3.5 rounded-xl bg-white dark:bg-slate-950/70 border border-[#D9B45A]/25 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-0.5">
                  <div className="font-bold text-xs sm:text-[13px] flex items-center gap-1.5">
                    <Mic className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
                    <span>
                      {isEnglish ? 'Parent Audio Consent' : 'موافقة ولي الأمر على الصوت'}
                    </span>
                  </div>
                  <p className="text-[11px] text-[#5C5549] dark:text-slate-400">
                    {hasConsent
                      ? isEnglish
                        ? `Active${consentDate ? ` since ${formatDate(consentDate)}` : ''}.`
                        : `مفعّلة${consentDate ? ` منذ ${formatDate(consentDate)}` : ''}.`
                      : isEnglish
                      ? 'Not granted yet (will prompt before first child recording).'
                      : 'غير مفعّلة حالياً (سيُطلب الإذن قبل أول تسجيل للطفل).'}
                  </p>
                </div>
                {hasConsent && (
                  <button
                    type="button"
                    onClick={handleRevokeConsent}
                    className="min-h-[38px] px-3.5 rounded-xl border border-amber-500/40 bg-amber-500/10 hover:bg-amber-500/20 text-amber-800 dark:text-amber-200 text-xs font-bold shrink-0 cursor-pointer"
                  >
                    {isEnglish ? 'Revoke Consent' : 'سحب الموافقة'}
                  </button>
                )}
              </div>

              {/* Kids Circle Voice Recordings & Membership */}
              {kidsContext && (
                <div className="p-3.5 rounded-xl bg-white dark:bg-slate-950/70 border border-[#D9B45A]/25 dark:border-slate-800 space-y-3">
                  <div className="space-y-0.5">
                    <div className="font-bold text-xs sm:text-[13px] text-[#1B1A17] dark:text-[#F6EFDD]">
                      {isEnglish
                        ? `Circle Data: ${kidsContext.kidName}`
                        : `بيانات الطفل في الحلقة: ${kidsContext.kidName}`}
                    </div>
                    <p className="text-[11px] text-[#5C5549] dark:text-slate-400">
                      {isEnglish
                        ? `Circle #${kidsContext.circleCode} — remove recordings only or permanently leave.`
                        : `حلقة رقم ${kidsContext.circleCode} — يمكنك حذف التسجيلات الصوتية فقط أو إزالة الملف نهائياً.`}
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {confirmAction === 'delete-kid-audio' ? (
                      <div className="w-full flex items-center justify-between gap-2 p-2.5 rounded-xl bg-rose-500/10 border border-rose-500/35 text-xs">
                        <span className="font-medium text-rose-800 dark:text-rose-200">
                          {isEnglish ? 'Delete all voice recordings?' : 'تأكيد حذف جميع التسجيلات؟'}
                        </span>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setConfirmAction(null)}
                            className="px-2.5 py-1.5 rounded-lg border border-slate-400/40 text-xs font-bold cursor-pointer"
                          >
                            {isEnglish ? 'Cancel' : 'إلغاء'}
                          </button>
                          <button
                            type="button"
                            disabled={busyAction === 'delete-kid-audio'}
                            onClick={handleDeleteKidAudio}
                            className="px-2.5 py-1.5 rounded-lg bg-rose-700 hover:bg-rose-800 text-white text-xs font-bold cursor-pointer"
                          >
                            {busyAction === 'delete-kid-audio'
                              ? isEnglish
                                ? 'Deleting...'
                                : 'جارٍ الحذف...'
                              : isEnglish
                              ? 'Confirm'
                              : 'حذف نهائي'}
                          </button>
                        </div>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmAction('delete-kid-audio')}
                        className="min-h-[36px] px-3 rounded-xl border border-rose-500/35 bg-rose-500/10 hover:bg-rose-500/20 text-rose-800 dark:text-rose-200 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>{isEnglish ? 'Delete Recordings' : 'حذف تسجيلات الطفل'}</span>
                      </button>
                    )}

                    {confirmAction === 'leave-circle' ? (
                      <div className="w-full flex items-center justify-between gap-2 p-2.5 rounded-xl bg-rose-500/10 border border-rose-500/35 text-xs">
                        <span className="font-medium text-rose-800 dark:text-rose-200">
                          {isEnglish
                            ? 'Remove child & all audio from circle?'
                            : 'تأكيد إزالة الطفل وحذف تسجيلاته من الحلقة؟'}
                        </span>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setConfirmAction(null)}
                            className="px-2.5 py-1.5 rounded-lg border border-slate-400/40 text-xs font-bold cursor-pointer"
                          >
                            {isEnglish ? 'Cancel' : 'إلغاء'}
                          </button>
                          <button
                            type="button"
                            disabled={busyAction === 'leave-circle'}
                            onClick={handleLeaveCircle}
                            className="px-2.5 py-1.5 rounded-lg bg-rose-700 hover:bg-rose-800 text-white text-xs font-bold cursor-pointer"
                          >
                            {busyAction === 'leave-circle'
                              ? isEnglish
                                ? 'Removing...'
                                : 'جارٍ الإزالة...'
                              : isEnglish
                              ? 'Confirm'
                              : 'إزالة نهائية'}
                          </button>
                        </div>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmAction('leave-circle')}
                        className="min-h-[36px] px-3 rounded-xl border border-rose-500/35 bg-white dark:bg-slate-900 hover:bg-rose-500/10 text-rose-700 dark:text-rose-300 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                      >
                        <UserMinus className="w-3.5 h-3.5" />
                        <span>{isEnglish ? 'Leave & Delete' : 'إزالة من الحلقة'}</span>
                      </button>
                    )}
                  </div>
                </div>
              )}

              {/* Cloud Backup deletion (if signed in) */}
              {signedInUser && (
                <div className="p-3.5 rounded-xl bg-white dark:bg-slate-950/70 border border-[#D9B45A]/25 dark:border-slate-800 space-y-2.5">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="space-y-0.5">
                      <div className="font-bold text-xs sm:text-[13px] flex items-center gap-1.5">
                        <CloudOff className="w-4 h-4 text-[#1F3A6E] dark:text-[#648CD4]" />
                        <span>{isEnglish ? 'Delete Cloud Backup' : 'حذف النسخة السحابية'}</span>
                      </div>
                      <p className="text-[11px] text-[#5C5549] dark:text-slate-400">
                        {isEnglish
                          ? 'Removes your synced notes and bookmarks backup from cloud storage.'
                          : 'يحذف نسخة المزامنة الاحتياطية الخاصة بحسابك من السحابة.'}
                      </p>
                    </div>
                    {confirmAction !== 'delete-cloud-backup' && (
                      <button
                        type="button"
                        onClick={() => setConfirmAction('delete-cloud-backup')}
                        className="min-h-[36px] px-3 rounded-xl border border-rose-500/35 bg-rose-500/10 hover:bg-rose-500/20 text-rose-800 dark:text-rose-200 text-xs font-bold shrink-0 cursor-pointer"
                      >
                        {isEnglish ? 'Delete Backup' : 'حذف النسخة'}
                      </button>
                    )}
                  </div>
                  {confirmAction === 'delete-cloud-backup' && (
                    <div className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-rose-500/10 border border-rose-500/35 text-xs">
                      <span className="font-medium text-rose-800 dark:text-rose-200">
                        {isEnglish ? 'Permanently delete cloud backup?' : 'تأكيد حذف النسخة السحابية نهائياً؟'}
                      </span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setConfirmAction(null)}
                          className="px-2.5 py-1.5 rounded-lg border border-slate-400/40 text-xs font-bold cursor-pointer"
                        >
                          {isEnglish ? 'Cancel' : 'إلغاء'}
                        </button>
                        <button
                          type="button"
                          disabled={busyAction === 'delete-cloud-backup'}
                          onClick={handleDeleteCloudBackup}
                          className="px-2.5 py-1.5 rounded-lg bg-rose-700 hover:bg-rose-800 text-white text-xs font-bold cursor-pointer"
                        >
                          {busyAction === 'delete-cloud-backup'
                            ? isEnglish
                              ? 'Deleting...'
                              : 'جارٍ الحذف...'
                            : isEnglish
                            ? 'Confirm'
                            : 'حذف نهائي'}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Clear all local device data */}
              <div className="p-3.5 rounded-xl bg-rose-500/5 border border-rose-500/25 space-y-2.5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="space-y-0.5">
                    <div className="font-bold text-xs sm:text-[13px] text-rose-800 dark:text-rose-200 flex items-center gap-1.5">
                      <Trash2 className="w-4 h-4" />
                      <span>{isEnglish ? 'Clear All Device Data' : 'مسح جميع البيانات المحلية'}</span>
                    </div>
                    <p className="text-[11px] text-[#5C5549] dark:text-slate-400">
                      {isEnglish
                        ? 'Resets saved progress, notes, bookmarks, and preferences on this browser only.'
                        : 'يمسح التقدم المحلي والمفكرة والعلامات والإعدادات من هذا المتصفح فقط.'}
                    </p>
                  </div>
                  {confirmAction !== 'clear-local' && (
                    <button
                      type="button"
                      onClick={() => setConfirmAction('clear-local')}
                      className="min-h-[36px] px-3 rounded-xl border border-rose-600/45 bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold shrink-0 cursor-pointer"
                    >
                      {isEnglish ? 'Clear Device' : 'مسح الجهاز'}
                    </button>
                  )}
                </div>
                {confirmAction === 'clear-local' && (
                  <div className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-rose-500/15 border border-rose-500/40 text-xs">
                    <span className="font-medium text-rose-900 dark:text-rose-100">
                      {isEnglish ? 'Wipe all local Bayan data?' : 'هل أنت متأكد من مسح كافة بيانات الجهاز؟'}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setConfirmAction(null)}
                        className="px-2.5 py-1.5 rounded-lg border border-slate-400/40 text-xs font-bold cursor-pointer"
                      >
                        {isEnglish ? 'Cancel' : 'إلغاء'}
                      </button>
                      <button
                        type="button"
                        disabled={busyAction === 'clear-local'}
                        onClick={handleClearLocal}
                        className="px-2.5 py-1.5 rounded-lg bg-rose-700 hover:bg-rose-800 text-white text-xs font-bold cursor-pointer"
                      >
                        {isEnglish ? 'Confirm Wipe' : 'تأكيد المسح'}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
