import React from 'react';
import {
  AlertCircle,
  BookOpen,
  Calendar,
  Check,
  Cloud,
  CloudUpload,
  Copy,
  Edit2,
  Heart,
  Key,
  Lock,
  LogIn,
  MessageCircle,
  Plus,
  RotateCcw,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import { KhatmaRoomSummary, PartClaim } from '../../data/khatmaApiService';
import { CloudKhatmaRoomSummary } from '../../data/firestoreCloudSync';
import { KhatmaConfirmActionType } from '../../hooks/useCollectiveKhatma';
import { KhatmaRing } from './KhatmaRing';
import { formatLocalizedDigits, useLanguage } from '../../utils/i18n';

interface KhatmaHeroAndRoomsProps {
  activeRoomId: string;
  roomsList: KhatmaRoomSummary[];
  isPublicRoom: boolean;
  parts: PartClaim[];
  completedCount: number;
  claimedCount: number;
  progressPercent: number;
  displayDedicationTitle: string;
  displayCreatorName: string;
  deadlineDays: number;
  isAdminMode: boolean;
  isSyncing: boolean;
  isOnline: boolean;
  roomLoadError: string | null;
  copiedLink: boolean;
  cloudUser: User | null;
  isCloudSigningIn: boolean;
  cloudRooms: CloudKhatmaRoomSummary[];
  isCloudSavingRoom: boolean;
  restoringCloudRoomId: string | null;
  onSelectRoom: (roomId: string) => void;
  onOpenCreateRoom: () => void;
  onSaveToCloud: () => void;
  onOpenCloudRoom: (room: CloudKhatmaRoomSummary) => void;
  onSignInGoogle: () => void;
  onSignOut: () => void;
  onOpenDedicationEditor: () => void;
  onOpenWhatsAppBroadcast: () => void;
  onCopyLink: () => void;
  onCopyJuzSummary: () => void;
  onToggleAdmin: () => void;
  onRotateAdminKey: () => void;
  onOpenConfirmModal: (actionType: KhatmaConfirmActionType, targetJuz?: number) => void;
  onSelectClaimJuz: (juzNumber: number) => void;
  onNavigateToJuz?: (juzNumber: number) => void;
}

export const KhatmaHeroAndRooms: React.FC<KhatmaHeroAndRoomsProps> = ({
  activeRoomId,
  roomsList,
  isPublicRoom,
  parts,
  completedCount,
  claimedCount,
  progressPercent,
  displayDedicationTitle,
  displayCreatorName,
  deadlineDays,
  isAdminMode,
  isSyncing,
  isOnline,
  roomLoadError,
  copiedLink,
  cloudUser,
  isCloudSigningIn,
  cloudRooms,
  isCloudSavingRoom,
  restoringCloudRoomId,
  onSelectRoom,
  onOpenCreateRoom,
  onSaveToCloud,
  onOpenCloudRoom,
  onSignInGoogle,
  onSignOut,
  onOpenDedicationEditor,
  onOpenWhatsAppBroadcast,
  onCopyLink,
  onCopyJuzSummary,
  onToggleAdmin,
  onRotateAdminKey,
  onOpenConfirmModal,
  onSelectClaimJuz,
  onNavigateToJuz,
}) => {
  const { lang, isEnglish, t } = useLanguage();

  return (
    <>
      {/* Room Switcher & Create Unlisted Private Khatma */}
      <div className="p-3.5 rounded-2xl bg-[#FBF7EE] dark:bg-slate-900/90 border border-[#8A6418]/25 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-xs font-medium text-[#5C5549] dark:text-slate-300">
            {t('المجلس الحالي:', 'Current Room:')}
          </span>
          <select
            aria-label={t('اختيار غرفة الختمة', 'Select Khatma room')}
            value={activeRoomId}
            onChange={(e) => onSelectRoom(e.target.value)}
            className="min-h-[40px] py-1.5 px-3 rounded-xl bg-white dark:bg-slate-950 border border-[#8A6418]/25 dark:border-slate-700 text-xs font-semibold text-[#1B1A17] dark:text-[#e9e3d3] outline-none focus:border-[#8A6418] dark:focus:border-[#d9b45a] cursor-pointer focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
          >
            {roomsList.map((r) => {
              const roomTitle =
                isEnglish && r.dedicationTitle === 'ختمة البر والصدقة الجارية لجميع موتى المسلمين'
                  ? 'Charitable Collective Khatma'
                  : r.dedicationTitle.slice(0, 36);
              return (
                <option
                  key={r.roomId}
                  value={r.roomId}
                  className="bg-white text-[#1B1A17] dark:bg-slate-900 dark:text-[#F6EFDD]"
                >
                  {t('الختمة العامة', 'Public Khatma')} — {roomTitle} (
                  {formatLocalizedDigits(r.completedCount, lang)}/{formatLocalizedDigits(30, lang)})
                </option>
              );
            })}
            {activeRoomId !== 'public' && (
              <option
                value={activeRoomId}
                className="bg-white text-[#1B1A17] dark:bg-slate-900 dark:text-[#F6EFDD]"
              >
                {t('ختمة خاصة غير مدرجة', 'Unlisted Private Khatma')} ({activeRoomId.slice(0, 12)})
              </option>
            )}
          </select>
        </div>

        <button
          type="button"
          onClick={onOpenCreateRoom}
          className="min-h-[40px] py-2 px-4 rounded-xl bg-[#1f3a6e] hover:bg-[#274888] text-white text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
        >
          <Plus className="w-3.5 h-3.5 text-[#D9B45A]" />
          <span>{t('إنشاء ختمة عائلية خاصة', 'Create Private Family Khatma')}</span>
        </button>
      </div>

      {/* Persistent Cloud Sync Strip for Collective Khatma */}
      <div className="p-3.5 rounded-2xl bg-[#FBF7EE] dark:bg-[#10161f] border border-[#8A6418]/25 dark:border-slate-800 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-2 text-xs text-[#4B4539] dark:text-slate-300">
            <Cloud className="w-4 h-4 text-[#1F3A6E] dark:text-[#648CD4] shrink-0" />
            <span>
              {cloudUser
                ? t(
                    `الحفظ السحابي مفعّل (${cloudUser.displayName || cloudUser.email || ''})`,
                    `Cloud backup active (${cloudUser.displayName || cloudUser.email || ''})`
                  )
                : t(
                    'احفظ ختماتك الخاصة في السحابة الدائمة عبر حساب Google لتبقى محفوظة دائماً.',
                    'Sign in with Google to permanently back up your Khatma rooms to the cloud.'
                  )}
            </span>
          </div>

          <div className="flex items-center gap-2">
            {cloudUser ? (
              <>
                <button
                  type="button"
                  disabled={isCloudSavingRoom}
                  onClick={onSaveToCloud}
                  className="min-h-[40px] px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
                >
                  <CloudUpload className="w-3.5 h-3.5" />
                  <span>
                    {isCloudSavingRoom ? t('جارٍ الحفظ...', 'Saving...') : t('حفظ في السحابة', 'Save to Cloud')}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={onSignOut}
                  className="min-h-[40px] px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-[#8A6418]/25 dark:border-slate-700 text-xs font-semibold text-[#5C5549] dark:text-slate-300 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
                >
                  {t('خروج', 'Sign Out')}
                </button>
              </>
            ) : (
              <button
                type="button"
                disabled={isCloudSigningIn}
                onClick={onSignInGoogle}
                className="min-h-[40px] px-3.5 py-2 rounded-xl bg-[#1F3A6E] hover:bg-[#2E5499] disabled:opacity-50 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
              >
                <LogIn className="w-3.5 h-3.5 text-[#D9B45A]" />
                <span>
                  {isCloudSigningIn ? t('جارٍ الدخول...', 'Signing in...') : t('ربط حساب Google', 'Connect Google')}
                </span>
              </button>
            )}
          </div>
        </div>

        {cloudUser && cloudRooms.length > 0 && (
          <div className="pt-2 border-t border-[#8A6418]/15 dark:border-slate-800 flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] font-bold text-[#6B6251] dark:text-slate-400">
              {t('ختماتك المحفوظة:', 'Saved rooms:')}
            </span>
            {cloudRooms.map((cr) => (
              <button
                key={cr.roomId}
                type="button"
                disabled={restoringCloudRoomId === cr.roomId}
                onClick={() => onOpenCloudRoom(cr)}
                className={`min-h-[40px] px-3 py-1.5 rounded-lg text-[11px] font-semibold border cursor-pointer transition-colors disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A] ${
                  cr.roomId === activeRoomId
                    ? 'bg-[#1F3A6E] text-white border-[#D9B45A]'
                    : 'bg-white dark:bg-slate-900 border-[#8A6418]/25 dark:border-slate-700 text-[#1B1A17] dark:text-slate-200 hover:border-[#D9B45A]'
                }`}
              >
                {restoringCloudRoomId === cr.roomId
                  ? t('جارٍ الاستعادة...', 'Restoring...')
                  : `${cr.dedicationTitle.slice(0, 28)} (${formatLocalizedDigits(
                      cr.completedCount,
                      lang
                    )}/${formatLocalizedDigits(30, lang)})`}
              </button>
            ))}
          </div>
        )}
      </div>

      {roomLoadError && (
        <div className="p-3.5 rounded-2xl bg-rose-50 dark:bg-rose-950/30 border border-rose-500/40 text-xs text-rose-800 dark:text-rose-200 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-rose-500 dark:text-rose-400 shrink-0" />
            <span>{roomLoadError}</span>
          </div>
          {activeRoomId !== 'public' && (
            <button
              type="button"
              onClick={() => onSelectRoom('public')}
              className="min-h-[40px] py-2 px-3 rounded-lg bg-[#1F3A6E] text-white text-xs hover:bg-[#2E5499] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
            >
              {t('العودة للختمة العامة', 'Back to Public Khatma')}
            </button>
          )}
        </div>
      )}

      {/* Hero Dedication Card */}
      <div className="rounded-3xl bg-[#FBF7EE] dark:bg-[#151e2b] border border-[#8A6418]/25 dark:border-slate-800 p-5 sm:p-7 shadow-xl">
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div className="space-y-2.5 max-w-2xl">
            <div className="flex flex-wrap items-center gap-3 text-xs text-[#5C5549] dark:text-slate-300">
              <span className="font-medium text-[#8A6418] dark:text-[#d9b45a]">
                {isPublicRoom
                  ? t('ختمة جماعية عامة', 'Public Collective Khatma')
                  : t('ختمة خاصة (رابط سري غير مدرج)', 'Private Khatma (Unlisted Secret Link)')}
              </span>
              <span aria-hidden="true">·</span>
              <span className="text-[#5C5549] dark:text-slate-300">
                {isSyncing
                  ? t('جارٍ التحديث...', 'Syncing...')
                  : isOnline
                  ? t('متصل بالمزامنة', 'Live synced')
                  : t('محفوظ محلياً', 'Saved locally')}
              </span>
              {isAdminMode && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-semibold text-[#8A6418] dark:text-[#d9b45a] inline-flex items-center gap-1">
                    <ShieldCheck className="w-3.5 h-3.5" />
                    <span>{t('وضع المشرف', 'Admin Mode')}</span>
                  </span>
                </>
              )}
            </div>

            <div className="flex items-center gap-2.5 flex-wrap">
              <h1 className="text-xl sm:text-2xl font-bold text-[#1B1A17] dark:text-[#f6efdd] font-kufi">
                {displayDedicationTitle}
              </h1>
              {isAdminMode && (
                <button
                  type="button"
                  onClick={onOpenDedicationEditor}
                  aria-label={t('تعديل نية الختمة', 'Edit Khatma dedication')}
                  className="min-h-[40px] min-w-[40px] p-2 rounded-lg bg-[#EFE6D1] dark:bg-slate-800 hover:bg-[#E4D7BA] dark:hover:bg-slate-700 text-[#1B1A17] dark:text-slate-200 transition-colors cursor-pointer flex items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
                >
                  <Edit2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-3 text-xs text-[#5C5549] dark:text-slate-300">
              <span className="inline-flex items-center gap-1">
                <Heart className="w-3.5 h-3.5 text-rose-500 dark:text-rose-400" />
                <span>
                  {t('المنشئ:', 'Organizer:')} {displayCreatorName}
                </span>
              </span>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1 tabular-nums">
                <Calendar className="w-3.5 h-3.5 text-[#8A6418] dark:text-[#d9b45a]" />
                <span>
                  {t('المدة المستهدفة:', 'Target duration:')} {formatLocalizedDigits(deadlineDays, lang)}{' '}
                  {t('أيام', deadlineDays === 1 ? 'day' : 'days')}
                </span>
              </span>
            </div>
          </div>

          {/* Actions */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onOpenWhatsAppBroadcast}
              className="min-h-[40px] py-2 px-4 rounded-xl bg-[#1f3a6e] hover:bg-[#274888] text-white text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
            >
              <MessageCircle className="w-4 h-4" />
              <span>{t('دعوة عبر واتساب', 'Invite on WhatsApp')}</span>
            </button>

            <button
              type="button"
              onClick={onCopyLink}
              className="min-h-[40px] py-2 px-4 rounded-xl bg-[#EFE6D1] hover:bg-[#E4D7BA] dark:bg-slate-900 dark:hover:bg-slate-800 border border-[#8A6418]/25 dark:border-slate-700 text-[#1B1A17] dark:text-slate-200 text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
            >
              {copiedLink ? (
                <Check className="w-4 h-4 text-[#8A6418] dark:text-[#d9b45a]" />
              ) : (
                <Copy className="w-4 h-4" />
              )}
              <span>{copiedLink ? t('تم النسخ', 'Copied') : t('نسخ رابط الغرفة', 'Copy Room Link')}</span>
            </button>

            <button
              type="button"
              onClick={onCopyJuzSummary}
              className="min-h-[40px] py-2 px-3.5 rounded-xl bg-[#EFE6D1] hover:bg-[#E4D7BA] dark:bg-slate-900 dark:hover:bg-slate-800 border border-[#8A6418]/25 dark:border-slate-700 text-[#1B1A17] dark:text-slate-200 text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
              title={t('نسخ ملخص حالة جميع الأجزاء للمجموعة', 'Copy full 30-Juz status report')}
            >
              <BookOpen className="w-4 h-4 text-[#8A6418] dark:text-[#d9b45a]" />
              <span>{t('ملخص الأجزاء', 'Juz Report')}</span>
            </button>

            <button
              type="button"
              onClick={onToggleAdmin}
              aria-pressed={isAdminMode}
              className={`min-h-[40px] py-2 px-3.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 border transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A] ${
                isAdminMode
                  ? 'bg-[#d9b45a] text-[#1b1a17] border-[#d9b45a]'
                  : 'bg-[#EFE6D1] dark:bg-slate-950/70 border-[#8A6418]/25 dark:border-slate-700 text-[#5C5549] dark:text-slate-300 hover:text-[#1B1A17] dark:hover:text-white'
              }`}
            >
              {isAdminMode ? <Lock className="w-3.5 h-3.5" /> : <Key className="w-3.5 h-3.5" />}
              <span>{isAdminMode ? t('خروج المشرف', 'Exit Admin') : t('مفتاح المشرف', 'Admin Key')}</span>
            </button>

            {isAdminMode && (
              <>
                <button
                  type="button"
                  onClick={onRotateAdminKey}
                  aria-label={t('تجديد مفتاح المشرف السري', 'Rotate secret admin key')}
                  title={t('تجديد الرابط السري للمشرف', 'Rotate secret admin link')}
                  className="min-h-[40px] min-w-[40px] p-2 rounded-xl bg-[#EFE6D1] hover:bg-[#E4D7BA] dark:bg-slate-900 dark:hover:bg-slate-800 border border-[#8A6418]/35 dark:border-[#d9b45a]/40 text-[#8A6418] dark:text-[#d9b45a] transition-colors cursor-pointer flex items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
                >
                  <Key className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => onOpenConfirmModal('reset-all')}
                  className="min-h-[40px] py-2 px-3 rounded-xl bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/40 dark:hover:bg-rose-900/50 border border-rose-500/40 text-rose-700 dark:text-rose-200 text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>{t('إعادة ضبط', 'Reset')}</span>
                </button>
                {!isPublicRoom && (
                  <button
                    type="button"
                    onClick={() => onOpenConfirmModal('delete-room')}
                    aria-label={t('حذف الغرفة الخاصة', 'Delete private room')}
                    className="min-h-[40px] min-w-[40px] p-2 rounded-xl bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/40 dark:hover:bg-rose-900/60 border border-rose-500/40 text-rose-700 dark:text-rose-300 transition-colors cursor-pointer flex items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </>
            )}
          </div>
        </div>
      </div>

      {/* Khatma Ring Visual Emblem + Summary Metrics */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 items-center p-5 sm:p-6 rounded-3xl bg-[#FBF7EE] dark:bg-slate-900/90 border border-[#8A6418]/25 dark:border-slate-800">
        <div className="flex justify-center">
          <KhatmaRing
            parts={parts}
            onSelectJuz={(juzNum) => {
              const target = parts.find((p) => p.juzNumber === juzNum);
              if (!target) return;
              if (target.claimedBy === null) {
                onSelectClaimJuz(juzNum);
              } else if (onNavigateToJuz) {
                onNavigateToJuz(juzNum);
              }
            }}
          />
        </div>

        <div className="lg:col-span-2 space-y-5">
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs sm:text-sm">
              <span className="text-[#1B1A17] dark:text-slate-200 font-semibold">
                {t('تقدم الختمة الجماعية', 'Collective Khatma Progress')}
              </span>
              <span className="font-mono tabular-nums text-[#8A6418] dark:text-[#d9b45a] font-bold text-base">
                {formatLocalizedDigits(progressPercent, lang)}%
              </span>
            </div>
            <div className="w-full h-2.5 bg-[#E5DBBF] dark:bg-slate-950 rounded-full overflow-hidden border border-[#8A6418]/20 dark:border-slate-800">
              <div
                className="h-full bg-[#d9b45a] rounded-full transition-all duration-500"
                style={{ width: `${progressPercent}%` }}
              />
            </div>
            <p className="text-xs text-[#5C5549] dark:text-slate-300">
              {t(
                'يتم تأمين كل حجز بمفتاح سري يُحفظ في متصفحك لإتمام القراءة أو الاعتذار لاحقاً.',
                'Each reservation is secured with a private token saved in your browser so you can mark it complete or release it later.'
              )}
            </p>
          </div>

          <div className="grid grid-cols-3 gap-3 pt-2 border-t border-[#8A6418]/15 dark:border-slate-800/80">
            <div className="text-center p-3 rounded-2xl bg-[#EFE6D1] dark:bg-slate-950/60 border border-[#8A6418]/20 dark:border-slate-800/80">
              <div className="text-2xl font-bold font-mono tabular-nums text-[#1B1A17] dark:text-slate-200">
                {formatLocalizedDigits(30 - claimedCount, lang)}
              </div>
              <div className="text-xs text-[#5C5549] dark:text-slate-400 mt-1">
                {t('شاغر للحجز', 'Available')}
              </div>
            </div>
            <div className="text-center p-3 rounded-2xl bg-[#EFE6D1] dark:bg-slate-950/60 border border-[#1F3A6E]/25 dark:border-[#2e5499]/40">
              <div className="text-2xl font-bold font-mono tabular-nums text-[#1F3A6E] dark:text-[#648cd4]">
                {formatLocalizedDigits(claimedCount - completedCount, lang)}
              </div>
              <div className="text-xs text-[#5C5549] dark:text-slate-300 mt-1">
                {t('قيد القراءة', 'Reading')}
              </div>
            </div>
            <div className="text-center p-3 rounded-2xl bg-[#EFE6D1] dark:bg-slate-950/60 border border-[#8A6418]/30 dark:border-[#d9b45a]/40">
              <div className="text-2xl font-bold font-mono tabular-nums text-[#8A6418] dark:text-[#d9b45a]">
                {formatLocalizedDigits(completedCount, lang)}
              </div>
              <div className="text-xs text-[#5C5549] dark:text-slate-300 mt-1">
                {t('مكتمل', 'Completed')}
              </div>
            </div>
          </div>
        </div>
      </div>
    </>
  );
};
