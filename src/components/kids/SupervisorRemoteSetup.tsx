import React from 'react';
import { KeyRound, Plus } from 'lucide-react';
import { useLanguage } from '../../utils/i18n';

interface SupervisorRemoteSetupProps {
  createCircleTitle: string;
  setCreateCircleTitle: (value: string) => void;
  createSupervisorName: string;
  setCreateSupervisorName: (value: string) => void;
  connectCircleCode: string;
  setConnectCircleCode: (value: string) => void;
  connectAdminKey: string;
  setConnectAdminKey: (value: string) => void;
  remoteLoading: boolean;
  onCreateRemoteCircle: (e: React.FormEvent) => void;
  onConnectExistingCircle: (e: React.FormEvent) => void;
}

export const SupervisorRemoteSetup: React.FC<SupervisorRemoteSetupProps> = ({
  createCircleTitle,
  setCreateCircleTitle,
  createSupervisorName,
  setCreateSupervisorName,
  connectCircleCode,
  setConnectCircleCode,
  connectAdminKey,
  setConnectAdminKey,
  remoteLoading,
  onCreateRemoteCircle,
  onConnectExistingCircle,
}) => {
  const { t } = useLanguage();

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
      {/* Create New Remote Circle */}
      <form
        onSubmit={onCreateRemoteCircle}
        className="rounded-2xl bg-[#FBF7EE] dark:bg-[#10161f] border border-[#D9B45A]/35 dark:border-[#D9B45A]/30 p-5 space-y-4"
      >
        <div className="space-y-1">
          <h2 className="text-base font-bold text-[#1B1A17] dark:text-[#F6EFDD] flex items-center gap-2">
            <Plus className="w-4 h-4 text-[#8A6418] dark:text-[#D9B45A]" />
            <span>{t('إنشاء حلقة مشرف جديدة (كود ٦ أرقام)', 'Create New Supervisor Circle (6-Digit Code)')}</span>
          </h2>
          <p className="text-xs text-[#6B6251] dark:text-slate-400">
            {t(
              'أنشئ حلقة واحدة وشارك كودها المكون من ٦ أرقام مع أطفالك دون حاجة لحسابات بريد إلكتروني.',
              'Create one circle and share its 6-digit code with your children—no email accounts needed.'
            )}
          </p>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="create-circle-title" className="block text-xs font-semibold text-[#4B4539] dark:text-slate-300">
            {t('اسم الحلقة', 'Circle Name')}
          </label>
          <input
            id="create-circle-title"
            type="text"
            value={createCircleTitle}
            onChange={(e) => setCreateCircleTitle(e.target.value)}
            placeholder={t('مثلاً: حلقة براعم الفجر', 'e.g. Dawn Buds Circle')}
            className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-white dark:bg-slate-950 border border-[#D9B45A]/30 dark:border-slate-800 text-sm text-[#1B1A17] dark:text-[#F6EFDD] focus:border-[#D9B45A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
          />
        </div>

        <div className="space-y-1.5">
          <label htmlFor="create-supervisor-name" className="block text-xs font-semibold text-[#4B4539] dark:text-slate-300">
            {t('اسم المشرف / ولي الأمر', 'Supervisor / Parent Name')}
          </label>
          <input
            id="create-supervisor-name"
            type="text"
            value={createSupervisorName}
            onChange={(e) => setCreateSupervisorName(e.target.value)}
            placeholder={t('مثلاً: الأستاذ أحمد أو أم عمر', 'e.g. Teacher Ahmad or Umm Omar')}
            className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-white dark:bg-slate-950 border border-[#D9B45A]/30 dark:border-slate-800 text-sm text-[#1B1A17] dark:text-[#F6EFDD] focus:border-[#D9B45A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
          />
        </div>

        <button
          type="submit"
          disabled={remoteLoading}
          className="w-full min-h-[46px] px-5 py-2.5 rounded-xl bg-[#D9B45A] hover:bg-[#c9a349] disabled:opacity-50 text-[#1B1A17] font-bold text-sm cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
        >
          {remoteLoading ? t('جارٍ الإنشاء...', 'Creating...') : t('إنشاء الحلقة وإصدار الكود', 'Create Circle & Generate Code')}
        </button>
      </form>

      {/* Connect to Existing Circle */}
      <form
        onSubmit={onConnectExistingCircle}
        className="rounded-2xl bg-[#FBF7EE] dark:bg-[#10161f] border border-[#D9B45A]/30 dark:border-slate-800 p-5 space-y-4"
      >
        <div className="space-y-1">
          <h2 className="text-base font-bold text-[#1B1A17] dark:text-[#F6EFDD] flex items-center gap-2">
            <KeyRound className="w-4 h-4 text-[#8A6418] dark:text-[#D9B45A]" />
            <span>{t('فتح حلقة قائمة من جهاز آخر', 'Open Existing Circle from Another Device')}</span>
          </h2>
          <p className="text-xs text-[#6B6251] dark:text-slate-400">
            {t(
              'أدخل كود الحلقة (٦ أرقام) ومفتاح المشرف السري الذي حفظته عند الإنشاء.',
              'Enter the 6-digit circle code and the secret supervisor key saved upon creation.'
            )}
          </p>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="connect-circle-code" className="block text-xs font-semibold text-[#4B4539] dark:text-slate-300">
            {t('كود الحلقة (٦ أرقام)', 'Circle Code (6 Digits)')}
          </label>
          <input
            id="connect-circle-code"
            type="text"
            inputMode="numeric"
            maxLength={6}
            value={connectCircleCode}
            onChange={(e) => setConnectCircleCode(e.target.value)}
            placeholder={t('مثال: 482910', 'e.g. 482910')}
            className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-white dark:bg-slate-950 border border-[#D9B45A]/30 dark:border-slate-800 text-sm text-[#1B1A17] dark:text-[#F6EFDD] tabular-nums focus:border-[#D9B45A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
          />
        </div>

        <div className="space-y-1.5">
          <label htmlFor="connect-admin-key" className="block text-xs font-semibold text-[#4B4539] dark:text-slate-300">
            {t('مفتاح المشرف السري', 'Secret Supervisor Key')}
          </label>
          <input
            id="connect-admin-key"
            type="password"
            value={connectAdminKey}
            onChange={(e) => setConnectAdminKey(e.target.value)}
            placeholder={t('أدخل مفتاح المشرف السري...', 'Enter secret supervisor key...')}
            className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-white dark:bg-slate-950 border border-[#D9B45A]/30 dark:border-slate-800 text-sm text-[#1B1A17] dark:text-[#F6EFDD] focus:border-[#D9B45A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
          />
        </div>

        <button
          type="submit"
          disabled={remoteLoading}
          className="w-full min-h-[46px] px-5 py-2.5 rounded-xl bg-[#1F3A6E] hover:bg-[#2E5499] disabled:opacity-50 border border-[#648CD4]/45 text-[#F6EFDD] font-bold text-sm cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
        >
          {remoteLoading ? t('جارٍ التحقق...', 'Verifying...') : t('فتح لوحة الحلقة', 'Open Circle Panel')}
        </button>
      </form>
    </div>
  );
};
