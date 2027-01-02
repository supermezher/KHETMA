import React from 'react';
import {
  AlertCircle,
  Check,
  Cloud,
  CloudDownload,
  CloudUpload,
  Download,
  HardDriveDownload,
  LogIn,
  ShieldAlert,
  Upload,
  X,
} from 'lucide-react';
import type { OfflineLibrarySummary } from '../../data/quranService';
import { RIWAYAT_LIST, RiwayahId, getRiwayahMeta } from '../../data/quranEditions';
import { formatStorageBytes } from '../../utils/phase4Helpers';
import type { BayanUserBackup } from '../../utils/userBackup';
import { saveAutoCloudSyncEnabled } from '../../utils/wirdReminders';
import { formatLocalizedDigits, useLanguage } from '../../utils/i18n';
import type { CloudUserBackupSummary } from '../../data/firestoreCloudSync';
import type { User } from 'firebase/auth';

interface OfflineLibraryAndBackupProps {
  offlineRiwayah: RiwayahId;
  setOfflineRiwayah: (r: RiwayahId) => void;
  librarySummary: OfflineLibrarySummary | null;
  cachedSurahsCount: number;
  isDownloadingQuran: boolean;
  downloadProgress: { completed: number; total: number; failed: number } | null;
  quranDownloadAbortRef: React.RefObject<AbortController | null>;
  onDownloadOfflineQuran: () => void;
  fileInputRef: React.RefObject<HTMLInputElement | null>;
  onExportBackup: () => void;
  onImportBackup: (e: React.ChangeEvent<HTMLInputElement>) => void;
  pendingBackup: BayanUserBackup | null;
  setPendingBackup: (b: BayanUserBackup | null) => void;
  isRestoringBackup: boolean;
  onConfirmRestore: () => void;
  backupMessage: { type: 'ok' | 'err'; text: string } | null;
  cloudUser: User | null;
  isCloudSigningIn: boolean;
  cloudAuthError: string | null;
  onSignInWithGoogle: () => void;
  onSignOutUser: () => void;
  cloudBackupSummary: CloudUserBackupSummary | null;
  isCloudSyncing: boolean;
  isCloudLoadingRestore: boolean;
  autoCloudSync: boolean;
  setAutoCloudSync: (val: boolean) => void;
  lastAutoSyncAt: string | null;
  onSaveToCloud: () => void;
  onFetchFromCloud: () => void;
}

export const OfflineLibraryAndBackup: React.FC<OfflineLibraryAndBackupProps> = ({
  offlineRiwayah,
  setOfflineRiwayah,
  librarySummary,
  cachedSurahsCount,
  isDownloadingQuran,
  downloadProgress,
  quranDownloadAbortRef,
  onDownloadOfflineQuran,
  fileInputRef,
  onExportBackup,
  onImportBackup,
  pendingBackup,
  setPendingBackup,
  isRestoringBackup,
  onConfirmRestore,
  backupMessage,
  cloudUser,
  isCloudSigningIn,
  cloudAuthError,
  onSignInWithGoogle,
  onSignOutUser,
  cloudBackupSummary,
  isCloudSyncing,
  isCloudLoadingRestore,
  autoCloudSync,
  setAutoCloudSync,
  lastAutoSyncAt,
  onSaveToCloud,
  onFetchFromCloud,
}) => {
  const { lang, t } = useLanguage();

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
      {/* Offline Library & Multi-Riwayah Storage Manager */}
      <div className="p-5 rounded-3xl bg-[#FBF7EE] dark:bg-[#10161f]/90 border border-[#8A6418]/25 dark:border-slate-800 shadow-lg space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-bold text-[#1B1A17] dark:text-[#F6EFDD] text-sm flex items-center gap-2">
            <HardDriveDownload className="w-4 h-4 text-[#8A6418] dark:text-[#D9B45A]" />
            <span>{t("مكتبة المصحف والعمل دون اتصال", "Offline Mus'haf & Library Manager")}</span>
          </h3>
          <span className="text-xs text-[#8A6418] dark:text-[#D9B45A] font-mono tabular-nums font-bold">
            {formatLocalizedDigits(cachedSurahsCount, lang)} / {formatLocalizedDigits(114, lang)} {t('سورة', 'Surahs')}
          </span>
        </div>

        <p className="text-xs text-[#5C5549] dark:text-slate-400 leading-relaxed">
          {t(
            'اختر الرواية القرآنية لتنزيل المصحف الكامل محلياً للقراءة والبحث وكشف المتشابهات دون إنترنت.',
            "Choose a Quranic narration to download the complete 114 Surahs locally for offline reading, search, and Mutashabihat matching."
          )}
        </p>

        <div className="flex flex-wrap items-center gap-2">
          <label
            htmlFor="offline-riwayah-select"
            className="text-xs font-semibold text-[#5C5549] dark:text-slate-300 whitespace-nowrap"
          >
            {t('الرواية:', 'Narration:')}
          </label>
          <select
            id="offline-riwayah-select"
            value={offlineRiwayah}
            disabled={isDownloadingQuran}
            onChange={(e) => setOfflineRiwayah(e.target.value as RiwayahId)}
            className="flex-1 min-w-[180px] min-h-[40px] px-3 py-1.5 rounded-xl bg-[#EFE6D1] dark:bg-slate-950 border border-[#8A6418]/25 dark:border-slate-700 text-xs font-semibold text-[#1B1A17] dark:text-[#F6EFDD] outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
          >
            {RIWAYAT_LIST.map((r) => {
              const countForR = librarySummary?.surahsByRiwayah[r.id] ?? (r.id === 'hafs' ? cachedSurahsCount : 0);
              return (
                <option key={r.id} value={r.id}>
                  {lang === 'ar'
                    ? `${r.nameAr} (${formatLocalizedDigits(countForR, lang)} / ${formatLocalizedDigits(114, lang)})`
                    : `${r.nameEn} (${countForR}/114)`}
                </option>
              );
            })}
          </select>
        </div>

        {/* Local IndexedDB Cache & Device Quota Summary */}
        {librarySummary && (
          <div className="p-3 rounded-2xl bg-[#F6EFDD] dark:bg-slate-950/70 border border-[#8A6418]/20 dark:border-slate-800 space-y-2 text-[11px]">
            <div className="flex flex-wrap items-center justify-between gap-2 text-[#5C5549] dark:text-slate-300 tabular-nums">
              <span>
                {t(
                  `الصفحات المحفوظة: ${formatLocalizedDigits(librarySummary.cachedPagesCount, lang)} · التفاسير: ${formatLocalizedDigits(librarySummary.cachedTafsirsCount, lang)}`,
                  `Cached pages: ${librarySummary.cachedPagesCount} · Tafsir items: ${librarySummary.cachedTafsirsCount}`
                )}
              </span>
              {librarySummary.storageEstimate && (
                <span className="font-bold text-[#1F3A6E] dark:text-[#648CD4]">
                  {formatStorageBytes(librarySummary.storageEstimate.usageBytes, lang)} /{' '}
                  {formatStorageBytes(librarySummary.storageEstimate.quotaBytes, lang)}
                </span>
              )}
            </div>
            {librarySummary.storageEstimate && librarySummary.storageEstimate.quotaBytes > 0 && (
              <div className="w-full h-1.5 rounded-full bg-[#E5DBBF] dark:bg-slate-900 overflow-hidden">
                <div
                  className="h-full bg-[#1F3A6E] dark:bg-[#648CD4]"
                  style={{
                    width: `${Math.min(
                      100,
                      Math.max(
                        2,
                        Math.round(
                          (librarySummary.storageEstimate.usageBytes /
                            librarySummary.storageEstimate.quotaBytes) *
                            100
                        )
                      )
                    )}%`,
                  }}
                />
              </div>
            )}
          </div>
        )}

        {downloadProgress && isDownloadingQuran && (
          <div className="space-y-1.5">
            <div className="w-full h-2 bg-[#E5DBBF] dark:bg-slate-950 rounded-full overflow-hidden border border-[#8A6418]/20 dark:border-slate-800">
              <div
                className="h-full bg-[#D9B45A] transition-all"
                style={{ width: `${Math.round(((downloadProgress.completed + downloadProgress.failed) / downloadProgress.total) * 100)}%` }}
              />
            </div>
            <div className="flex items-center justify-between gap-2 text-[11px] text-[#5C5549] dark:text-slate-400 tabular-nums">
              <span>
                {t(
                  `تم تحميل ${formatLocalizedDigits(downloadProgress.completed, lang)} من ${formatLocalizedDigits(downloadProgress.total, lang)} سورة (${getRiwayahMeta(offlineRiwayah).shortAr})…`,
                  `Downloaded ${downloadProgress.completed} of ${downloadProgress.total} Surahs (${getRiwayahMeta(offlineRiwayah).shortEn})…`
                )}
              </span>
            </div>
          </div>
        )}

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onDownloadOfflineQuran}
            disabled={isDownloadingQuran}
            className="flex-1 min-h-[44px] py-2.5 px-4 rounded-xl bg-[#1F3A6E] hover:bg-[#2E5499] disabled:opacity-60 text-[#F6EFDD] border border-[#648CD4]/40 text-xs font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
          >
            <HardDriveDownload className="w-4 h-4 shrink-0" />
            <span>
              {isDownloadingQuran
                ? t('جارٍ التنزيل المحلي…', 'Downloading locally…')
                : cachedSurahsCount >= 114
                  ? t(
                      `تحديث ${getRiwayahMeta(offlineRiwayah).shortAr} (١١٤ سورة)`,
                      `Update ${getRiwayahMeta(offlineRiwayah).shortEn} (114 Surahs)`
                    )
                  : t(
                      `تنزيل ${getRiwayahMeta(offlineRiwayah).shortAr} دون اتصال`,
                      `Download ${getRiwayahMeta(offlineRiwayah).shortEn} Offline`
                    )}
            </span>
          </button>

          {isDownloadingQuran && (
            <button
              type="button"
              onClick={() => quranDownloadAbortRef.current?.abort()}
              className="min-h-[44px] px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
            >
              {t('إيقاف', 'Stop')}
            </button>
          )}
        </div>
      </div>

      {/* Backup & Restore User Data */}
      <div className="p-5 rounded-3xl bg-[#FBF7EE] dark:bg-[#10161f]/90 border border-[#8A6418]/25 dark:border-slate-800 shadow-lg space-y-3">
        <h3 className="font-bold text-[#1B1A17] dark:text-[#F6EFDD] text-sm flex items-center gap-2">
          <Download className="w-4 h-4 text-[#1F3A6E] dark:text-[#648CD4]" />
          <span>{t('النسخ الاحتياطي والاستعادة لبياناتك', 'Backup & Restore Your Data')}</span>
        </h3>
        <p className="text-xs text-[#5C5549] dark:text-slate-400 leading-relaxed">
          {t(
            'احفظ نسخة من مفكرة التدبر، العلامات المرجعية، تفضيلات المصحف، خطة الحفظ المتباعد، وسجل الختمات في ملف JSON أو استعدها على جهاز آخر.',
            "Export your Tadabbur notes, bookmarks, Mus'haf preferences, SRS Hifz cards, and Khatma logs to a JSON file or restore them on another device."
          )}
        </p>

        <div className="grid grid-cols-2 gap-2.5 pt-1">
          <button
            type="button"
            onClick={onExportBackup}
            className="min-h-[42px] py-2.5 px-3 rounded-xl bg-[#EFE6D1] hover:bg-[#E4D7BA] dark:bg-slate-800 dark:hover:bg-slate-700 border border-[#8A6418]/25 dark:border-slate-700 text-[#1B1A17] dark:text-[#F6EFDD] text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
          >
            <Download className="w-3.5 h-3.5 text-[#8A6418] dark:text-[#D9B45A]" />
            <span>{t('تصدير نسخة (.json)', 'Export Backup (.json)')}</span>
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="min-h-[42px] py-2.5 px-3 rounded-xl bg-[#EFE6D1] hover:bg-[#E4D7BA] dark:bg-slate-800 dark:hover:bg-slate-700 border border-[#8A6418]/25 dark:border-slate-700 text-[#1B1A17] dark:text-[#F6EFDD] text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
          >
            <Upload className="w-3.5 h-3.5 text-[#1F3A6E] dark:text-[#648CD4]" />
            <span>{t('استيراد واستعادة', 'Import & Restore')}</span>
          </button>

          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            onChange={onImportBackup}
            className="hidden"
          />
        </div>

        {pendingBackup && (
          <div
            role="region"
            aria-live="polite"
            aria-label={t('تأكيد استبدال البيانات الحالية', 'Confirm Replacing Current Data')}
            className="p-3.5 rounded-2xl bg-amber-50 dark:bg-amber-950/35 border border-[#8A6418]/40 dark:border-[#D9B45A]/45 space-y-2.5"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-bold text-[#8A6418] dark:text-[#D9B45A]">
                <ShieldAlert className="w-4 h-4 shrink-0" />
                <span>{t('تأكيد استبدال البيانات الحالية', 'Confirm Replacing Current Data')}</span>
              </div>
              <button
                type="button"
                onClick={() => setPendingBackup(null)}
                aria-label={t('إلغاء الاستعادة', 'Cancel Restore')}
                className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-[#5C5549] hover:text-[#1B1A17] hover:bg-[#8A6418]/10 dark:text-slate-400 dark:hover:text-white cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
            <p className="text-[11px] text-[#5C5549] dark:text-slate-300 leading-relaxed">
              {t(
                <>
                  سيتم استعادة{' '}
                  <strong>{pendingBackup.journalNotes.length}</strong> خواطر،{' '}
                  <strong>{Object.keys(pendingBackup.bookmarks).length}</strong> علامات مرجعية، و
                  <strong>{Object.keys(pendingBackup.memorizationSrs).length}</strong> بطاقة حفظ فوق السجلات الحالية.
                </>,
                <>
                  This will restore{' '}
                  <strong>{pendingBackup.journalNotes.length}</strong> notes,{' '}
                  <strong>{Object.keys(pendingBackup.bookmarks).length}</strong> bookmarks, and{' '}
                  <strong>{Object.keys(pendingBackup.memorizationSrs).length}</strong> Hifz SRS cards over current records.
                </>
              )}
            </p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onConfirmRestore}
                disabled={isRestoringBackup}
                className="flex-1 min-h-[40px] py-1.5 px-3 rounded-xl bg-[#D9B45A] hover:bg-[#e3be69] text-[#1B1A17] text-xs font-bold transition-colors cursor-pointer disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
              >
                {isRestoringBackup
                  ? t('جارٍ الاستعادة...', 'Restoring...')
                  : t('تأكيد الاستعادة الآن', 'Confirm Restore')}
              </button>
              <button
                type="button"
                onClick={() => setPendingBackup(null)}
                className="min-h-[40px] py-1.5 px-3 rounded-xl bg-[#EFE6D1] hover:bg-[#E4D7BA] dark:bg-slate-800 dark:hover:bg-slate-700 text-[#1B1A17] dark:text-slate-200 text-xs font-semibold cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
              >
                {t('إلغاء', 'Cancel')}
              </button>
            </div>
          </div>
        )}

        {backupMessage && (
          <div
            className={`p-2.5 rounded-xl border text-xs flex items-center gap-2 ${
              backupMessage.type === 'ok'
                ? 'bg-[#1F3A6E]/10 border-[#1F3A6E]/30 text-[#1B1A17] dark:bg-[#172848]/70 dark:border-[#648CD4]/40 dark:text-[#F6EFDD]'
                : 'bg-rose-50 border-rose-500/40 text-rose-800 dark:bg-rose-950/50 dark:text-rose-200'
            }`}
          >
            {backupMessage.type === 'ok' ? (
              <Check className="w-3.5 h-3.5 shrink-0 text-[#8A6418] dark:text-[#D9B45A]" />
            ) : (
              <AlertCircle className="w-3.5 h-3.5 shrink-0 text-rose-500 dark:text-rose-400" />
            )}
            <span>{backupMessage.text}</span>
          </div>
        )}

        {/* Personal Google Cloud Sync Strip */}
        <div className="pt-3 mt-1 border-t border-[#8A6418]/20 dark:border-slate-800 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-bold text-[#1B1A17] dark:text-[#F6EFDD]">
              <Cloud className="w-4 h-4 text-[#1F3A6E] dark:text-[#648CD4]" />
              <span>
                {cloudUser
                  ? t(
                      `مزامنة السحابة (${cloudUser.displayName || cloudUser.email || ''})`,
                      `Cloud Sync (${cloudUser.displayName || cloudUser.email || ''})`
                    )
                  : t('المزامنة السحابية عبر الأجهزة (Google)', 'Cross-Device Cloud Sync (Google)')}
              </span>
            </div>
            {cloudUser && (
              <button
                type="button"
                onClick={onSignOutUser}
                className="min-h-[40px] px-3 rounded-lg text-[11px] font-semibold text-[#5C5549] hover:text-[#1B1A17] hover:bg-black/5 dark:text-slate-400 dark:hover:text-white dark:hover:bg-white/5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
              >
                {t('تسجيل خروج', 'Sign Out')}
              </button>
            )}
          </div>

          {cloudAuthError && (
            <p className="text-[11px] text-rose-700 dark:text-rose-300">{cloudAuthError}</p>
          )}

          {cloudUser ? (
            <>
              {cloudBackupSummary ? (
                <p className="text-[11px] text-[#5C5549] dark:text-slate-300 tabular-nums">
                  {t(
                    `آخر نسخة سحابية: ${cloudBackupSummary.exportedAt.slice(0, 10)} · ${cloudBackupSummary.notesCount} خواطر · ${cloudBackupSummary.bookmarksCount} علامات · ${cloudBackupSummary.srsCount} بطاقات حفظ`,
                    `Last cloud backup: ${cloudBackupSummary.exportedAt.slice(0, 10)} · ${cloudBackupSummary.notesCount} notes · ${cloudBackupSummary.bookmarksCount} bookmarks · ${cloudBackupSummary.srsCount} Hifz cards`
                  )}
                </p>
              ) : (
                <p className="text-[11px] text-[#5C5549] dark:text-slate-400">
                  {t(
                    'ارفع بياناتك الآن لتتمكن من استعادتها على أي جهاز آخر بحسابك.',
                    'Upload your data now so you can restore it on any other device with your account.'
                  )}
                </p>
              )}

              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  disabled={isCloudSyncing}
                  onClick={onSaveToCloud}
                  className="min-h-[40px] px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
                >
                  <CloudUpload className="w-3.5 h-3.5" />
                  <span>{isCloudSyncing ? t('جارٍ الرفع...', 'Uploading...') : t('رفع وحفظ في السحابة', 'Save to Cloud')}</span>
                </button>

                <button
                  type="button"
                  disabled={isCloudLoadingRestore}
                  onClick={onFetchFromCloud}
                  className="min-h-[40px] px-3 py-2 rounded-xl bg-[#1F3A6E] hover:bg-[#2E5499] disabled:opacity-50 text-[#F6EFDD] border border-[#648CD4]/40 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
                >
                  <CloudDownload className="w-3.5 h-3.5 text-[#D9B45A]" />
                  <span>{isCloudLoadingRestore ? t('جارٍ الجلب...', 'Fetching...') : t('استعادة من السحابة', 'Restore from Cloud')}</span>
                </button>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px]">
                <label className="inline-flex items-center gap-2 min-h-[40px] text-[#1B1A17] dark:text-slate-200 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={autoCloudSync}
                    onChange={(e) => setAutoCloudSync(saveAutoCloudSyncEnabled(e.target.checked))}
                    className="accent-[#1F3A6E] dark:accent-[#D9B45A] w-4 h-4 rounded cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
                  />
                  <span className="font-semibold">
                    {t('مزامنة تلقائية في الخلفية عند أي تعديل', 'Auto-sync changes in background')}
                  </span>
                </label>
                {lastAutoSyncAt && (
                  <span className="text-[#5C5549] dark:text-slate-400 tabular-nums">
                    {t(
                      `آخر مزامنة تلقائية: ${lastAutoSyncAt.slice(0, 16).replace('T', ' ')}`,
                      `Auto-synced: ${lastAutoSyncAt.slice(0, 16).replace('T', ' ')}`
                    )}
                  </span>
                )}
              </div>
            </>
          ) : (
            <button
              type="button"
              disabled={isCloudSigningIn}
              onClick={onSignInWithGoogle}
              className="w-full min-h-[40px] px-3.5 py-2 rounded-xl bg-[#1F3A6E] hover:bg-[#2E5499] disabled:opacity-50 text-[#F6EFDD] border border-[#648CD4]/40 text-xs font-bold flex items-center justify-center gap-2 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
            >
              <LogIn className="w-3.5 h-3.5 text-[#D9B45A]" />
              <span>{isCloudSigningIn ? t('جارٍ الدخول...', 'Signing in...') : t('ربط حساب Google للمزامنة السحابية', 'Connect Google for Cloud Sync')}</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
