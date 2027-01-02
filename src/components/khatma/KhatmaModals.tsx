import React, { useRef } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  BookOpen,
  Check,
  Copy,
  ExternalLink,
  Key,
  MessageCircle,
  Plus,
  ShieldCheck,
  Users,
  X,
} from 'lucide-react';
import {
  CreatedKhatmaAdminInfo,
  KhatmaConfirmModalConfig,
  KhatmaWhatsAppModalConfig,
} from '../../hooks/useCollectiveKhatma';
import { copyKhatmaText } from '../../utils/khatmaJuzData';
import { getJuzLabel, useLanguage } from '../../utils/i18n';
import { useModalFocusTrap } from '../../utils/phase3Helpers';

interface KhatmaModalsProps {
  // Claim modal
  claimModalJuz: number | null;
  setClaimModalJuz: (juz: number | null) => void;
  claimNameInput: string;
  setClaimNameInput: (val: string) => void;
  onConfirmClaim: () => void;

  // Confirm modal
  confirmModalConfig: KhatmaConfirmModalConfig;
  setConfirmModalConfig: React.Dispatch<React.SetStateAction<KhatmaConfirmModalConfig>>;
  onExecuteConfirm: () => void;

  // WhatsApp modal
  whatsAppModalConfig: KhatmaWhatsAppModalConfig;
  setWhatsAppModalConfig: React.Dispatch<React.SetStateAction<KhatmaWhatsAppModalConfig>>;

  // Edit dedication modal
  isDedicationModalOpen: boolean;
  setIsDedicationModalOpen: (open: boolean) => void;
  tempTitleInput: string;
  setTempTitleInput: (val: string) => void;
  tempCreatorInput: string;
  setTempCreatorInput: (val: string) => void;
  tempDeadlineInput: number;
  setTempDeadlineInput: (val: number) => void;
  onSaveDedication: () => void;

  // Admin unlock modal
  isAdminUnlockOpen: boolean;
  setIsAdminUnlockOpen: (open: boolean) => void;
  adminKeyInput: string;
  setAdminKeyInput: (val: string) => void;
  adminUnlockError: string | null;
  setAdminUnlockError: (err: string | null) => void;
  onVerifyAdminKey: () => void;

  // Created / rotated secret admin link modal
  createdAdminInfo: CreatedKhatmaAdminInfo | null;
  setCreatedAdminInfo: (info: CreatedKhatmaAdminInfo | null) => void;
  getKhatmaShareUrl: () => string;
  getKhatmaAdminSecretUrl: (roomId: string, adminKey: string) => string;
  onCopyLink: () => void;

  // Create room modal
  isCreateRoomOpen: boolean;
  setIsCreateRoomOpen: (open: boolean) => void;
  newRoomTitle: string;
  setNewRoomTitle: (val: string) => void;
  newRoomCreator: string;
  setNewRoomCreator: (val: string) => void;
  newRoomDays: number;
  setNewRoomDays: (val: number) => void;
  newRoomSlug: string;
  setNewRoomSlug: (val: string) => void;
  createRoomError: string | null;
  isCreatingRoom: boolean;
  onCreateRoom: () => void;

  showToast: (text: string, type?: 'ok' | 'err') => void;
}

export const KhatmaModals: React.FC<KhatmaModalsProps> = ({
  claimModalJuz,
  setClaimModalJuz,
  claimNameInput,
  setClaimNameInput,
  onConfirmClaim,
  confirmModalConfig,
  setConfirmModalConfig,
  onExecuteConfirm,
  whatsAppModalConfig,
  setWhatsAppModalConfig,
  isDedicationModalOpen,
  setIsDedicationModalOpen,
  tempTitleInput,
  setTempTitleInput,
  tempCreatorInput,
  setTempCreatorInput,
  tempDeadlineInput,
  setTempDeadlineInput,
  onSaveDedication,
  isAdminUnlockOpen,
  setIsAdminUnlockOpen,
  adminKeyInput,
  setAdminKeyInput,
  adminUnlockError,
  setAdminUnlockError,
  onVerifyAdminKey,
  createdAdminInfo,
  setCreatedAdminInfo,
  getKhatmaShareUrl,
  getKhatmaAdminSecretUrl,
  onCopyLink,
  isCreateRoomOpen,
  setIsCreateRoomOpen,
  newRoomTitle,
  setNewRoomTitle,
  newRoomCreator,
  setNewRoomCreator,
  newRoomDays,
  setNewRoomDays,
  newRoomSlug,
  setNewRoomSlug,
  createRoomError,
  isCreatingRoom,
  onCreateRoom,
  showToast,
}) => {
  const { lang, t } = useLanguage();

  const claimDialogRef = useRef<HTMLDivElement | null>(null);
  const confirmDialogRef = useRef<HTMLDivElement | null>(null);
  const whatsAppDialogRef = useRef<HTMLDivElement | null>(null);
  const dedicationDialogRef = useRef<HTMLDivElement | null>(null);
  const adminUnlockDialogRef = useRef<HTMLDivElement | null>(null);
  const createdAdminDialogRef = useRef<HTMLDivElement | null>(null);
  const createRoomDialogRef = useRef<HTMLDivElement | null>(null);

  useModalFocusTrap(claimModalJuz !== null, claimDialogRef, () => setClaimModalJuz(null));
  useModalFocusTrap(confirmModalConfig.isOpen, confirmDialogRef, () =>
    setConfirmModalConfig((prev) => ({ ...prev, isOpen: false }))
  );
  useModalFocusTrap(whatsAppModalConfig.isOpen, whatsAppDialogRef, () =>
    setWhatsAppModalConfig((prev) => ({ ...prev, isOpen: false }))
  );
  useModalFocusTrap(isDedicationModalOpen, dedicationDialogRef, () =>
    setIsDedicationModalOpen(false)
  );
  useModalFocusTrap(isAdminUnlockOpen, adminUnlockDialogRef, () => setIsAdminUnlockOpen(false));
  useModalFocusTrap(Boolean(createdAdminInfo), createdAdminDialogRef, () =>
    setCreatedAdminInfo(null)
  );
  useModalFocusTrap(isCreateRoomOpen, createRoomDialogRef, () => setIsCreateRoomOpen(false));

  return (
    <>
      {/* Claim Modal */}
      {claimModalJuz !== null && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm"
        >
          <div
            ref={claimDialogRef}
            className="relative w-full max-w-md bg-[#FBF7EE] dark:bg-slate-900 border border-[#8A6418]/30 dark:border-slate-800 rounded-2xl shadow-2xl p-5 sm:p-6 space-y-4"
          >
            <div className="flex items-center justify-between pb-3 border-b border-[#8A6418]/15 dark:border-slate-800">
              <div className="flex items-center gap-2 text-[#8A6418] dark:text-[#d9b45a] font-bold">
                <BookOpen className="w-4 h-4" />
                <h3 className="text-base text-[#1B1A17] dark:text-white">
                  {t(
                    `حجز قراءة الجزء ${claimModalJuz}`,
                    `Reserve ${getJuzLabel(claimModalJuz, lang)}`
                  )}
                </h3>
              </div>
              <button
                type="button"
                aria-label={t('إغلاق', 'Close')}
                onClick={() => setClaimModalJuz(null)}
                className="min-h-[40px] min-w-[40px] p-2 text-[#5C5549] dark:text-slate-400 hover:text-[#1B1A17] dark:hover:text-white rounded-lg hover:bg-[#EFE6D1] dark:hover:bg-slate-800 flex items-center justify-center cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-[#5C5549] dark:text-slate-300 leading-relaxed">
              {t(
                'اكتب اسمك لحجز هذا الجزء. سيحفظ هذا المتصفح مفتاحاً خاصاً لتمكينك وحدك من تأكيد إتمام القراءة أو الاعتذار لاحقاً.',
                'Enter your name to reserve this Juz. Your browser saves a private token so only you can mark it complete or release it later.'
              )}
            </p>

            <div>
              <label className="text-xs font-semibold text-[#1B1A17] dark:text-slate-200 block mb-1.5">
                {t('اسم القارئ:', 'Reader Name:')}
              </label>
              <input
                type="text"
                value={claimNameInput}
                onChange={(e) => setClaimNameInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') onConfirmClaim();
                }}
                placeholder={t(
                  'مثال: محمد، أم أحمد، فاعل خير...',
                  'e.g. Muhammad, Umm Ahmad, Well-Wisher...'
                )}
                className="w-full px-3.5 py-2.5 rounded-xl bg-white dark:bg-slate-950 border border-[#8A6418]/25 dark:border-slate-800 focus:border-[#8A6418] dark:focus:border-[#d9b45a] text-sm text-[#1B1A17] dark:text-white outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
                autoFocus
              />
            </div>

            <div className="pt-2 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setClaimModalJuz(null)}
                className="min-h-[40px] py-2 px-4 rounded-xl text-xs text-[#5C5549] dark:text-slate-300 hover:text-[#1B1A17] dark:hover:text-white cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
              >
                {t('إلغاء', 'Cancel')}
              </button>
              <button
                type="button"
                onClick={onConfirmClaim}
                className="min-h-[40px] py-2 px-5 rounded-xl bg-[#1f3a6e] hover:bg-[#274888] text-white font-semibold text-xs flex items-center gap-1.5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
              >
                <Check className="w-4 h-4" />
                <span>{t('تأكيد الحجز', 'Confirm Reservation')}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirmation Modal */}
      {confirmModalConfig.isOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm"
        >
          <div
            ref={confirmDialogRef}
            className="relative w-full max-w-md bg-[#FBF7EE] dark:bg-slate-900 border border-[#8A6418]/30 dark:border-slate-800 rounded-2xl shadow-2xl p-5 sm:p-6 space-y-4"
          >
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-rose-500/10 border border-rose-500/20 flex items-center justify-center text-rose-600 dark:text-rose-400 shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-[#1B1A17] dark:text-white">
                  {confirmModalConfig.title}
                </h3>
                <p className="text-xs text-[#5C5549] dark:text-slate-400 mt-0.5">
                  {t('يرجى التأكيد للمتابعة', 'Please confirm to continue')}
                </p>
              </div>
            </div>
            <p className="text-xs sm:text-sm text-[#1B1A17] dark:text-slate-200 leading-relaxed bg-[#EFE6D1] dark:bg-slate-950 p-3.5 rounded-xl border border-[#8A6418]/20 dark:border-slate-800">
              {confirmModalConfig.message}
            </p>
            <div className="pt-2 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmModalConfig((prev) => ({ ...prev, isOpen: false }))}
                className="min-h-[40px] py-2 px-4 rounded-xl text-xs text-[#5C5549] dark:text-slate-300 hover:text-[#1B1A17] dark:hover:text-white cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
              >
                {t('تراجع', 'Cancel')}
              </button>
              <button
                type="button"
                onClick={onExecuteConfirm}
                className="min-h-[40px] py-2 px-5 rounded-xl bg-rose-700 hover:bg-rose-600 text-white font-semibold text-xs cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
              >
                {t('تأكيد الإجراء', 'Confirm')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* WhatsApp Share Modal */}
      {whatsAppModalConfig.isOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm"
        >
          <div
            ref={whatsAppDialogRef}
            className="relative w-full max-w-lg bg-[#FBF7EE] dark:bg-slate-900 border border-[#8A6418]/30 dark:border-slate-700 rounded-2xl shadow-2xl p-5 sm:p-6 space-y-4"
          >
            <div className="flex items-center justify-between pb-3 border-b border-[#8A6418]/15 dark:border-slate-800">
              <div className="flex items-center gap-2 text-[#8A6418] dark:text-[#d9b45a] font-bold">
                <MessageCircle className="w-5 h-5" />
                <h3 className="text-base text-[#1B1A17] dark:text-white">
                  {whatsAppModalConfig.title}
                </h3>
              </div>
              <button
                type="button"
                aria-label={t('إغلاق', 'Close')}
                onClick={() => setWhatsAppModalConfig((prev) => ({ ...prev, isOpen: false }))}
                className="min-h-[40px] min-w-[40px] p-2 text-[#5C5549] dark:text-slate-400 hover:text-[#1B1A17] dark:hover:text-white rounded-lg hover:bg-[#EFE6D1] dark:hover:bg-slate-800 flex items-center justify-center cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-3.5 rounded-xl bg-[#EFE6D1] dark:bg-slate-950 border border-[#8A6418]/20 dark:border-slate-800 text-xs sm:text-sm text-[#1B1A17] dark:text-slate-200 whitespace-pre-line leading-relaxed max-h-48 overflow-y-auto">
              {whatsAppModalConfig.message}
            </div>
            <div className="flex items-center justify-between pt-2">
              <button
                type="button"
                onClick={() => {
                  void copyKhatmaText(whatsAppModalConfig.message);
                  showToast(t('تم نسخ نص الرسالة', 'Message copied'));
                }}
                className="min-h-[40px] py-2 px-3 rounded-xl bg-[#EFE6D1] hover:bg-[#E4D7BA] dark:bg-slate-800 dark:hover:bg-slate-700 text-[#1B1A17] dark:text-slate-200 text-xs flex items-center gap-1.5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
              >
                <Copy className="w-3.5 h-3.5" />
                <span>{t('نسخ النص', 'Copy Text')}</span>
              </button>
              <a
                href={whatsAppModalConfig.whatsAppUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => setWhatsAppModalConfig((prev) => ({ ...prev, isOpen: false }))}
                className="min-h-[40px] py-2 px-5 rounded-xl bg-[#1f3a6e] hover:bg-[#274888] text-white font-semibold text-xs flex items-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
              >
                <ExternalLink className="w-4 h-4" />
                <span>{t('فتح واتساب', 'Open WhatsApp')}</span>
              </a>
            </div>
          </div>
        </div>
      )}

      {/* Edit Dedication Modal */}
      {isDedicationModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm"
        >
          <div
            ref={dedicationDialogRef}
            className="relative w-full max-w-md bg-[#FBF7EE] dark:bg-slate-900 border border-[#8A6418]/30 dark:border-slate-800 rounded-2xl shadow-2xl p-5 sm:p-6 space-y-4"
          >
            <div className="flex items-center justify-between pb-3 border-b border-[#8A6418]/15 dark:border-slate-800">
              <h3 className="text-base font-bold text-[#1B1A17] dark:text-white">
                {t('تعديل نية الختمة', 'Edit Khatma Dedication')}
              </h3>
              <button
                type="button"
                aria-label={t('إغلاق', 'Close')}
                onClick={() => setIsDedicationModalOpen(false)}
                className="min-h-[40px] min-w-[40px] p-2 text-[#5C5549] dark:text-slate-400 hover:text-[#1B1A17] dark:hover:text-white rounded-lg hover:bg-[#EFE6D1] dark:hover:bg-slate-800 flex items-center justify-center cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-3 text-xs">
              <div>
                <label className="font-semibold text-[#1B1A17] dark:text-slate-300 block mb-1">
                  {t('عنوان ونية الختمة:', 'Khatma Title & Dedication:')}
                </label>
                <input
                  type="text"
                  value={tempTitleInput}
                  onChange={(e) => setTempTitleInput(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white dark:bg-slate-950 border border-[#8A6418]/25 dark:border-slate-800 focus:border-[#8A6418] dark:focus:border-[#d9b45a] text-sm text-[#1B1A17] dark:text-white outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
                />
              </div>
              <div>
                <label className="font-semibold text-[#1B1A17] dark:text-slate-300 block mb-1">
                  {t('اسم المنشئ:', 'Organizer Name:')}
                </label>
                <input
                  type="text"
                  value={tempCreatorInput}
                  onChange={(e) => setTempCreatorInput(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white dark:bg-slate-950 border border-[#8A6418]/25 dark:border-slate-800 focus:border-[#8A6418] dark:focus:border-[#d9b45a] text-sm text-[#1B1A17] dark:text-white outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
                />
              </div>
              <div>
                <label className="font-semibold text-[#1B1A17] dark:text-slate-300 block mb-1">
                  {t('المدة المستهدفة (أيام):', 'Target Duration (Days):')}
                </label>
                <input
                  type="number"
                  min={1}
                  max={365}
                  value={tempDeadlineInput}
                  onChange={(e) => setTempDeadlineInput(Number(e.target.value))}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white dark:bg-slate-950 border border-[#8A6418]/25 dark:border-slate-800 focus:border-[#8A6418] dark:focus:border-[#d9b45a] text-sm text-[#1B1A17] dark:text-white outline-none font-mono focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
                />
              </div>
            </div>
            <div className="pt-2 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setIsDedicationModalOpen(false)}
                className="min-h-[40px] py-2 px-4 rounded-xl text-xs text-[#5C5549] dark:text-slate-300 hover:text-[#1B1A17] dark:hover:text-white cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
              >
                {t('إلغاء', 'Cancel')}
              </button>
              <button
                type="button"
                onClick={onSaveDedication}
                className="min-h-[40px] py-2 px-5 rounded-xl bg-[#1f3a6e] hover:bg-[#274888] text-white font-semibold text-xs flex items-center gap-1.5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
              >
                <Check className="w-4 h-4" />
                <span>{t('حفظ التعديلات', 'Save Changes')}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Secret Admin Key Unlock Modal */}
      {isAdminUnlockOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm"
        >
          <div
            ref={adminUnlockDialogRef}
            className="relative w-full max-w-md bg-[#FBF7EE] dark:bg-slate-900 border border-[#8A6418]/40 dark:border-[#d9b45a]/40 rounded-2xl shadow-2xl p-5 sm:p-6 space-y-4"
          >
            <div className="flex items-center justify-between pb-3 border-b border-[#8A6418]/15 dark:border-slate-800">
              <div className="flex items-center gap-2 text-[#8A6418] dark:text-[#d9b45a] font-bold">
                <ShieldCheck className="w-5 h-5" />
                <h3 className="text-base text-[#1B1A17] dark:text-white">
                  {t('صلاحية مشرف الغرفة', 'Room Admin Access')}
                </h3>
              </div>
              <button
                type="button"
                aria-label={t('إغلاق', 'Close')}
                onClick={() => setIsAdminUnlockOpen(false)}
                className="min-h-[40px] min-w-[40px] p-2 text-[#5C5549] dark:text-slate-400 hover:text-[#1B1A17] dark:hover:text-white rounded-lg hover:bg-[#EFE6D1] dark:hover:bg-slate-800 flex items-center justify-center cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-[#5C5549] dark:text-slate-300 leading-relaxed">
              {t(
                'ألصق مفتاح المشرف السري (128-bit) أو رابط المشرف الكامل لفتح صلاحيات تعديل الأسماء وإدارة الأجزاء.',
                'Paste the 128-bit secret admin key or full admin link to unlock reader editing and room management.'
              )}
            </p>

            {adminUnlockError && (
              <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/60 border border-rose-500/40 text-rose-800 dark:text-rose-200 text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 text-rose-500 dark:text-rose-400" />
                <span>{adminUnlockError}</span>
              </div>
            )}

            <div>
              <label className="text-xs font-semibold text-[#1B1A17] dark:text-slate-200 block mb-1.5">
                {t('المفتاح السري أو رابط المشرف:', 'Secret Key or Admin Link:')}
              </label>
              <input
                type="password"
                dir="ltr"
                value={adminKeyInput}
                onChange={(e) => {
                  setAdminKeyInput(e.target.value);
                  if (adminUnlockError) setAdminUnlockError(null);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') onVerifyAdminKey();
                }}
                placeholder={t(
                  'ألصق المفتاح أو الرابط السري هنا...',
                  'Paste secret key or admin URL here...'
                )}
                className="w-full px-3.5 py-2.5 rounded-xl bg-white dark:bg-slate-950 border border-[#8A6418]/25 dark:border-slate-800 focus:border-[#8A6418] dark:focus:border-[#d9b45a] text-sm text-[#1B1A17] dark:text-white outline-none font-mono focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
                autoFocus
              />
            </div>

            <div className="pt-2 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setIsAdminUnlockOpen(false)}
                className="min-h-[40px] py-2 px-4 rounded-xl text-xs text-[#5C5549] dark:text-slate-300 hover:text-[#1B1A17] dark:hover:text-white cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
              >
                {t('إلغاء', 'Cancel')}
              </button>
              <button
                type="button"
                onClick={onVerifyAdminKey}
                className="min-h-[40px] py-2 px-5 rounded-xl bg-[#d9b45a] hover:bg-[#e3c270] text-[#1b1a17] font-bold text-xs flex items-center gap-1.5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
              >
                <Check className="w-4 h-4" />
                <span>{t('تفعيل صلاحية المشرف', 'Enable Admin Mode')}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Secret Supervisor Link Created / Rotated Notice Modal */}
      {createdAdminInfo && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm"
        >
          <div
            ref={createdAdminDialogRef}
            className="relative w-full max-w-lg bg-[#FBF7EE] dark:bg-slate-900 border border-[#8A6418]/45 dark:border-[#d9b45a]/50 rounded-2xl shadow-2xl p-5 sm:p-6 space-y-4"
          >
            <div className="flex items-center justify-between pb-3 border-b border-[#8A6418]/15 dark:border-slate-800">
              <div className="flex items-center gap-2 text-[#8A6418] dark:text-[#d9b45a] font-bold">
                <Key className="w-5 h-5" />
                <h3 className="text-base text-[#1B1A17] dark:text-white">
                  {t('احفظ رابط المشرف السري للختمة', 'Save Your Secret Khatma Admin Link')}
                </h3>
              </div>
              <button
                type="button"
                aria-label={t('إغلاق', 'Close')}
                onClick={() => setCreatedAdminInfo(null)}
                className="min-h-[40px] min-w-[40px] p-2 text-[#5C5549] dark:text-slate-400 hover:text-[#1B1A17] dark:hover:text-white rounded-lg hover:bg-[#EFE6D1] dark:hover:bg-slate-800 flex items-center justify-center cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-[#1B1A17] dark:text-slate-200 leading-relaxed">
              {t(
                `تم إنشاء الغرفة «${createdAdminInfo.title}» وتأمينها بمفتاح سري عشوائي. يُحفظ هذا الرابط في متصفحك تلقائياً، ولكن يُنصح بنسخه وحفظه لإدارة الغرفة من أي جهاز آخر دون مشاركته مع القراء.`,
                `Room "${createdAdminInfo.title}" has been created and secured with a random secret key. It is saved in this browser automatically, and you should copy it to manage the room from another device without sharing it with readers.`
              )}
            </p>

            <div className="space-y-2.5 text-xs">
              <div className="p-3 rounded-xl bg-[#EFE6D1] dark:bg-slate-950 border border-[#8A6418]/20 dark:border-slate-800 space-y-2">
                <div className="font-semibold text-[#5C5549] dark:text-slate-300">
                  {t('١. رابط المشاركة العام للقراء:', '1. Public Share Link for Readers:')}
                </div>
                <div className="flex items-center gap-2">
                  <code
                    dir="ltr"
                    className="flex-1 text-[11px] text-[#1B1A17] dark:text-slate-300 truncate bg-white dark:bg-slate-900 px-2.5 py-2 rounded-lg"
                  >
                    {getKhatmaShareUrl()}
                  </code>
                  <button
                    type="button"
                    onClick={onCopyLink}
                    className="min-h-[40px] px-3 py-1.5 rounded-lg bg-[#1f3a6e] hover:bg-[#274888] text-white font-semibold cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
                  >
                    {t('نسخ', 'Copy')}
                  </button>
                </div>
              </div>

              <div className="p-3 rounded-xl bg-[#EFE6D1] dark:bg-slate-950 border border-[#8A6418]/40 dark:border-[#d9b45a]/40 space-y-2">
                <div className="font-semibold text-[#8A6418] dark:text-[#d9b45a]">
                  {t('٢. رابط المشرف السري (لك فقط):', '2. Secret Admin Link (Private — Keep Safe):')}
                </div>
                <div className="flex items-center gap-2">
                  <code
                    dir="ltr"
                    className="flex-1 text-[11px] text-[#1B1A17] dark:text-[#f6efdd] truncate bg-white dark:bg-slate-900 px-2.5 py-2 rounded-lg"
                  >
                    {getKhatmaAdminSecretUrl(createdAdminInfo.roomId, createdAdminInfo.adminKey)}
                  </code>
                  <button
                    type="button"
                    onClick={async () => {
                      const ok = await copyKhatmaText(
                        getKhatmaAdminSecretUrl(createdAdminInfo.roomId, createdAdminInfo.adminKey)
                      );
                      if (ok) showToast(t('تم نسخ رابط المشرف السري', 'Secret admin link copied'));
                    }}
                    className="min-h-[40px] px-3 py-1.5 rounded-lg bg-[#d9b45a] hover:bg-[#e3c270] text-[#1b1a17] font-bold cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
                  >
                    {t('نسخ السري', 'Copy Secret')}
                  </button>
                </div>
              </div>
            </div>

            <div className="pt-2 flex justify-end">
              <button
                type="button"
                onClick={() => setCreatedAdminInfo(null)}
                className="min-h-[40px] py-2 px-5 rounded-xl bg-[#EFE6D1] hover:bg-[#E4D7BA] dark:bg-slate-800 dark:hover:bg-slate-700 text-[#1B1A17] dark:text-white text-xs font-semibold cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
              >
                {t('تم الحفظ والمتابعة', 'Saved & Continue')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Create Unlisted Private Khatma Modal */}
      {isCreateRoomOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm"
        >
          <div
            ref={createRoomDialogRef}
            className="relative w-full max-w-md bg-[#FBF7EE] dark:bg-slate-900 border border-[#8A6418]/30 dark:border-slate-700 rounded-2xl shadow-2xl p-5 sm:p-6 space-y-4"
          >
            <div className="flex items-center justify-between border-b border-[#8A6418]/15 dark:border-slate-800 pb-3">
              <div className="flex items-center gap-2 text-[#8A6418] dark:text-[#d9b45a] font-bold text-sm">
                <Users className="w-4 h-4" />
                <span>{t('إنشاء ختمة خاصة غير مدرجة', 'Create Unlisted Private Khatma')}</span>
              </div>
              <button
                type="button"
                aria-label={t('إغلاق', 'Close')}
                onClick={() => setIsCreateRoomOpen(false)}
                className="min-h-[40px] min-w-[40px] p-2 rounded-lg text-[#5C5549] dark:text-slate-400 hover:text-[#1B1A17] dark:hover:text-white hover:bg-[#EFE6D1] dark:hover:bg-slate-800 flex items-center justify-center cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-[#5C5549] dark:text-slate-300 leading-relaxed">
              {t(
                'لن تظهر الغرفة الخاصة في القوائم العامة، ولا يمكن الوصول إليها إلا عبر رابطها العشوائي الآمن، مع توليد مفتاح مشرف سري تلقائياً.',
                'Private rooms do not appear in public directories and are only accessible via their random secure link, with an automatic secret admin key.'
              )}
            </p>

            {createRoomError && (
              <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-500/40 text-xs text-rose-800 dark:text-rose-200 flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{createRoomError}</span>
              </div>
            )}

            <div className="space-y-3 text-xs">
              <div>
                <label className="font-semibold text-[#1B1A17] dark:text-slate-200 block mb-1">
                  {t('نية وعنوان الختمة:', 'Khatma Title & Dedication:')}
                </label>
                <input
                  type="text"
                  value={newRoomTitle}
                  onChange={(e) => setNewRoomTitle(e.target.value)}
                  placeholder={t('مثال: ختمة عائلة آل فلان', 'e.g. Family Weekly Khatma')}
                  className="w-full px-3 py-2.5 rounded-xl bg-white dark:bg-slate-950 border border-[#8A6418]/25 dark:border-slate-800 focus:border-[#8A6418] dark:focus:border-[#d9b45a] text-[#1B1A17] dark:text-white outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="font-semibold text-[#1B1A17] dark:text-slate-200 block mb-1">
                    {t('اسم المنشئ:', 'Organizer Name:')}
                  </label>
                  <input
                    type="text"
                    value={newRoomCreator}
                    onChange={(e) => setNewRoomCreator(e.target.value)}
                    placeholder={t('أبو عبد الله', 'Abu Abdullah')}
                    className="w-full px-3 py-2.5 rounded-xl bg-white dark:bg-slate-950 border border-[#8A6418]/25 dark:border-slate-800 focus:border-[#8A6418] dark:focus:border-[#d9b45a] text-[#1B1A17] dark:text-white outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
                  />
                </div>
                <div>
                  <label className="font-semibold text-[#1B1A17] dark:text-slate-200 block mb-1">
                    {t('المدة (أيام):', 'Duration (Days):')}
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={365}
                    value={newRoomDays}
                    onChange={(e) => setNewRoomDays(Number(e.target.value))}
                    className="w-full px-3 py-2.5 rounded-xl bg-white dark:bg-slate-950 border border-[#8A6418]/25 dark:border-slate-800 focus:border-[#8A6418] dark:focus:border-[#d9b45a] text-[#1B1A17] dark:text-white font-mono outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
                  />
                </div>
              </div>

              <div>
                <label className="font-semibold text-[#5C5549] dark:text-slate-300 block mb-1">
                  {t(
                    'معرّف مخصص (اختياري بالإنجليزية، 6+ أحرف):',
                    'Custom Slug (optional, 6+ alphanumeric chars):'
                  )}
                </label>
                <input
                  type="text"
                  dir="ltr"
                  value={newRoomSlug}
                  onChange={(e) => setNewRoomSlug(e.target.value)}
                  placeholder={t(
                    'يترك فارغاً لتوليد رابط عشوائي سري (موصى به)',
                    'Leave blank for a random secret slug (recommended)'
                  )}
                  className="w-full px-3 py-2.5 rounded-xl bg-white dark:bg-slate-950 border border-[#8A6418]/25 dark:border-slate-800 focus:border-[#8A6418] dark:focus:border-[#d9b45a] text-[#1B1A17] dark:text-white font-mono outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
                />
              </div>
            </div>

            <div className="pt-2 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setIsCreateRoomOpen(false)}
                className="min-h-[40px] py-2 px-4 rounded-xl text-xs text-[#5C5549] dark:text-slate-300 hover:text-[#1B1A17] dark:hover:text-white cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
              >
                {t('إلغاء', 'Cancel')}
              </button>
              <button
                type="button"
                onClick={onCreateRoom}
                disabled={isCreatingRoom}
                className="min-h-[40px] py-2 px-5 rounded-xl bg-[#1f3a6e] hover:bg-[#274888] disabled:opacity-60 text-white font-semibold text-xs flex items-center gap-1.5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
              >
                <Plus className="w-4 h-4" />
                <span>
                  {isCreatingRoom
                    ? t('جارٍ الإنشاء...', 'Creating...')
                    : t('إنشاء الغرفة', 'Create Room')}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
