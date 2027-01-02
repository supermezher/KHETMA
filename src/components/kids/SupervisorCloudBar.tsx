import React from 'react';
import { Cloud, CloudUpload, LogIn } from 'lucide-react';
import { toArabicIndic } from '../khatma/KhatmaRing';
import { CloudKidsCircleSummary } from '../../data/firestoreCloudSync';
import { RemoteCircleSupervisorSession } from '../../data/kidsCircleApiService';
import { useLanguage } from '../../utils/i18n';

interface CloudUserLike {
  displayName?: string | null;
  email?: string | null;
}

interface SupervisorCloudBarProps {
  cloudUser: CloudUserLike | null;
  supervisorSession: RemoteCircleSupervisorSession | null;
  isCloudSyncing: boolean;
  isCloudSigningIn: boolean;
  cloudAuthError: string | null;
  cloudSyncNotice: string | null;
  cloudCircles: CloudKidsCircleSummary[];
  onSyncActiveCircle: () => void;
  onSignOut: () => void;
  onSignInWithGoogle: () => void;
  onOpenOrRestoreCircle: (circle: CloudKidsCircleSummary) => void;
}

export const SupervisorCloudBar: React.FC<SupervisorCloudBarProps> = ({
  cloudUser,
  supervisorSession,
  isCloudSyncing,
  isCloudSigningIn,
  cloudAuthError,
  cloudSyncNotice,
  cloudCircles,
  onSyncActiveCircle,
  onSignOut,
  onSignInWithGoogle,
  onOpenOrRestoreCircle,
}) => {
  const { t } = useLanguage();

  return (
    <div className="rounded-2xl bg-[#FBF7EE] dark:bg-[#10161f] border border-[#D9B45A]/35 dark:border-slate-800 p-4 space-y-3">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start gap-2.5">
          <Cloud className="w-5 h-5 text-[#1F3A6E] dark:text-[#648CD4] shrink-0 mt-0.5" />
          <div className="space-y-0.5">
            <h3 className="text-xs sm:text-sm font-bold text-[#1B1A17] dark:text-[#F6EFDD]">
              {t('الحفظ السحابي الدائم لحلقات المشرف (Google)', 'Persistent Cloud Backup for Circles (Google)')}
            </h3>
            <p className="text-[11px] text-[#6B6251] dark:text-slate-400">
              {cloudUser
                ? t(
                    `متصل بالحساب: ${cloudUser.displayName || cloudUser.email || ''} — تُحفظ بيانات الحلقات وتقييماتها سحابياً.`,
                    `Signed in as ${cloudUser.displayName || cloudUser.email || ''} — circle records & reviews sync to cloud.`
                  )
                : t(
                    'سجّل بحساب Google لحفظ حلقاتك وأكوادها ونتائج التسميع بشكل دائم عبر الأجهزة (الأطفال لا يحتاجون بريداً).',
                    'Sign in with Google to permanently back up your circles & evaluation records (children still need no email).'
                  )}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {cloudUser ? (
            <>
              {supervisorSession && (
                <button
                  type="button"
                  disabled={isCloudSyncing}
                  onClick={onSyncActiveCircle}
                  className="min-h-[40px] px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
                >
                  <CloudUpload className="w-3.5 h-3.5" />
                  <span>{isCloudSyncing ? t('جارٍ الحفظ...', 'Syncing...') : t('مزامنة مع السحابة', 'Sync to Cloud')}</span>
                </button>
              )}
              <button
                type="button"
                onClick={onSignOut}
                className="min-h-[40px] px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-[#D9B45A]/30 dark:border-slate-700 text-xs font-semibold text-[#5C5549] dark:text-slate-300 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
              >
                {t('تسجيل خروج', 'Sign Out')}
              </button>
            </>
          ) : (
            <button
              type="button"
              disabled={isCloudSigningIn}
              onClick={onSignInWithGoogle}
              className="min-h-[40px] px-4 py-2 rounded-xl bg-[#1F3A6E] hover:bg-[#2E5499] disabled:opacity-50 border border-[#648CD4]/45 text-[#F6EFDD] text-xs font-bold flex items-center gap-2 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
            >
              <LogIn className="w-4 h-4 text-[#D9B45A]" />
              <span>{isCloudSigningIn ? t('جارٍ الدخول...', 'Signing in...') : t('ربط حساب Google للحفظ الدائم', 'Sign in with Google to Sync')}</span>
            </button>
          )}
        </div>
      </div>

      {(cloudAuthError || cloudSyncNotice) && (
        <div
          className={`p-2.5 rounded-xl text-xs border ${
            cloudAuthError
              ? 'bg-rose-50 dark:bg-rose-950/40 border-rose-300 dark:border-rose-500/35 text-rose-800 dark:text-rose-200'
              : 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-300 dark:border-emerald-500/35 text-emerald-800 dark:text-emerald-200'
          }`}
        >
          {cloudAuthError || cloudSyncNotice}
        </div>
      )}

      {cloudUser && cloudCircles.length > 0 && (
        <div className="pt-2 border-t border-[#D9B45A]/20 dark:border-slate-800 flex flex-wrap items-center gap-2">
          <span className="text-[11px] font-bold text-[#6B6251] dark:text-slate-400">
            {t('حلقاتك المحفوظة سحابياً:', 'Your cloud-saved circles:')}
          </span>
          {cloudCircles.map((c) => (
            <button
              key={c.circleCode}
              type="button"
              disabled={isCloudSyncing}
              onClick={() => onOpenOrRestoreCircle(c)}
              className="min-h-[40px] px-3 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-[#D9B45A]/30 dark:border-slate-700 text-[11px] font-semibold text-[#1B1A17] dark:text-slate-200 hover:border-[#D9B45A] flex items-center gap-1.5 cursor-pointer disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
            >
              <span>{c.title}</span>
              <span className="text-[#8A6418] dark:text-[#D9B45A] tabular-nums" dir="ltr">
                ({c.circleCode})
              </span>
              <span className="text-[#6B6251] dark:text-slate-400 tabular-nums">
                · {toArabicIndic(c.kidsCount)}
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
};
