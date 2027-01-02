import React from 'react';
import {
  AlertCircle,
  Bell,
  Check,
  Download,
  Play,
  Trash2,
  Volume2,
} from 'lucide-react';
import { getReciterDisplayName, getRecitersByRiwayah } from '../../data/reciters';
import {
  AUDIO_PACK_PRESETS,
  AudioPackPreset,
  CachedAudioInventory,
} from '../../utils/audioOfflineCache';
import {
  DailyReminderPrefs,
  sanitizeReminderTimeHHMM,
  saveDailyReminderPrefs,
} from '../../utils/wirdReminders';
import type { GlobalSrsSummary } from '../../utils/phase6Helpers';
import { KhatmaPlan, getDailyWirdSummary } from '../../utils/personalKhatma';
import { formatLocalizedDigits, useLanguage } from '../../utils/i18n';

interface AudioPacksAndRemindersProps {
  audioReciterId: string;
  setAudioReciterId: (id: string) => void;
  audioInventory: CachedAudioInventory;
  isCachingAudioPack: boolean;
  activeAudioPackId: AudioPackPreset['id'] | null;
  audioBatchProgress: {
    completedAyahs: number;
    totalAyahs: number;
    completedSurahs: number;
    totalSurahs: number;
  } | null;
  audioAbortRef: React.RefObject<AbortController | null>;
  audioNotice: { type: 'ok' | 'err'; text: string } | null;
  onDownloadAudioPack: (preset: AudioPackPreset) => void;
  onClearAudioCache: () => void;
  reminderPrefs: DailyReminderPrefs;
  setReminderPrefs: (p: DailyReminderPrefs) => void;
  dueSrsCount: number;
  srsSummary: GlobalSrsSummary;
  notifPermission: string;
  onToggleBrowserNotifications: () => void;
  personalPlan: KhatmaPlan | null;
  onStartHifzReview?: (surahNumber: number, ayahNumber: number) => void;
  onOpenKhatmaPlanner?: () => void;
}

export const AudioPacksAndReminders: React.FC<AudioPacksAndRemindersProps> = ({
  audioReciterId,
  setAudioReciterId,
  audioInventory,
  isCachingAudioPack,
  activeAudioPackId,
  audioBatchProgress,
  audioAbortRef,
  audioNotice,
  onDownloadAudioPack,
  onClearAudioCache,
  reminderPrefs,
  setReminderPrefs,
  dueSrsCount,
  srsSummary,
  notifPermission,
  onToggleBrowserNotifications,
  personalPlan,
  onStartHifzReview,
  onOpenKhatmaPlanner,
}) => {
  const { lang, isEnglish, t } = useLanguage();

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
      {/* Batch Offline Audio Cache Manager */}
      <div className="p-5 rounded-3xl bg-[#FBF7EE] dark:bg-[#10161f]/90 border border-[#8A6418]/25 dark:border-slate-800 shadow-lg space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-bold text-[#1B1A17] dark:text-[#F6EFDD] text-sm flex items-center gap-2">
            <Volume2 className="w-4 h-4 text-[#8A6418] dark:text-[#D9B45A]" />
            <span>{t('حفظ التلاوات الصوتية دون اتصال', 'Offline Audio Recitation Manager')}</span>
          </h3>
          <span className="text-xs text-[#8A6418] dark:text-[#D9B45A] font-mono tabular-nums">
            {t(
              `${formatLocalizedDigits(audioInventory.cachedSurahsCountForReciter, lang)} سورة · ${formatLocalizedDigits(audioInventory.totalFiles, lang)} مقطع`,
              `${audioInventory.cachedSurahsCountForReciter} Surahs · ${audioInventory.totalFiles} clips`
            )}
          </span>
        </div>

        <p className="text-xs text-[#5C5549] dark:text-slate-400 leading-relaxed">
          {t(
            'نزّل تلاوة جزء عمّ أو السور المختارة دفعة واحدة للاستماع والمراجعة في السفر أو عند انقطاع الإنترنت.',
            "Download Juz 'Amma or essential Surahs in bulk for offline playback while traveling or away from Wi-Fi."
          )}
        </p>

        <div className="flex flex-wrap items-center gap-2">
          <label
            htmlFor="offline-audio-reciter"
            className="text-xs font-semibold text-[#5C5549] dark:text-slate-300 whitespace-nowrap"
          >
            {t('القارئ:', 'Reciter:')}
          </label>
          <select
            id="offline-audio-reciter"
            value={audioReciterId}
            disabled={isCachingAudioPack}
            onChange={(e) => setAudioReciterId(e.target.value)}
            className="flex-1 min-w-[180px] min-h-[40px] px-3 py-1.5 rounded-xl bg-[#EFE6D1] dark:bg-slate-950 border border-[#8A6418]/25 dark:border-slate-700 text-xs font-semibold text-[#1B1A17] dark:text-[#F6EFDD] outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
          >
            <optgroup label={t('برواية حفص عن عاصم', 'Hafs an Asim')}>
              {getRecitersByRiwayah('hafs').map((r) => (
                <option key={r.id} value={r.id}>
                  {getReciterDisplayName(r, lang)}
                </option>
              ))}
            </optgroup>
            <optgroup label={t('برواية ورش عن نافع', 'Warsh an Nafi')}>
              {getRecitersByRiwayah('warsh').map((r) => (
                <option key={r.id} value={r.id}>
                  {getReciterDisplayName(r, lang)}
                </option>
              ))}
            </optgroup>
          </select>
          {audioInventory.totalFiles > 0 && !isCachingAudioPack && (
            <button
              type="button"
              onClick={onClearAudioCache}
              className="min-h-[40px] px-3 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/40 dark:hover:bg-rose-950/70 border border-rose-400/40 text-rose-700 dark:text-rose-300 text-xs font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>{t('تفريغ الصوت', 'Clear Audio')}</span>
            </button>
          )}
        </div>

        <div className="space-y-2">
          {AUDIO_PACK_PRESETS.map((preset) => {
            const isActivePack = isCachingAudioPack && activeAudioPackId === preset.id;
            return (
              <div
                key={preset.id}
                className="p-3 rounded-2xl bg-[#F6EFDD] dark:bg-slate-950/70 border border-[#8A6418]/20 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <div className="text-xs font-bold text-[#1B1A17] dark:text-[#F6EFDD]">
                    {isEnglish ? preset.titleEn : preset.titleAr}
                  </div>
                  <div className="text-[11px] text-[#5C5549] dark:text-slate-400">
                    {isEnglish ? preset.subtitleEn : preset.subtitleAr}
                  </div>
                </div>
                {isActivePack ? (
                  <button
                    type="button"
                    onClick={() => audioAbortRef.current?.abort()}
                    className="min-h-[40px] px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
                  >
                    {t('إيقاف', 'Stop')}
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={isCachingAudioPack}
                    onClick={() => onDownloadAudioPack(preset)}
                    className="min-h-[40px] px-3 py-1.5 rounded-xl bg-[#1F3A6E] hover:bg-[#2E5499] disabled:opacity-50 text-[#F6EFDD] text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
                  >
                    <Download className="w-3.5 h-3.5 text-[#D9B45A]" />
                    <span>{t('تنزيل', 'Download')}</span>
                  </button>
                )}
              </div>
            );
          })}
        </div>

        {isCachingAudioPack && audioBatchProgress && (
          <div className="space-y-1">
            <div className="w-full h-2 bg-[#E5DBBF] dark:bg-slate-950 rounded-full overflow-hidden border border-[#8A6418]/20 dark:border-slate-800">
              <div
                className="h-full bg-[#D9B45A] transition-all"
                style={{
                  width: `${Math.min(100, Math.round((audioBatchProgress.completedAyahs / Math.max(1, audioBatchProgress.totalAyahs)) * 100))}%`,
                }}
              />
            </div>
            <div className="text-[11px] text-[#5C5549] dark:text-slate-400 tabular-nums">
              {t(
                `تم حفظ ${formatLocalizedDigits(audioBatchProgress.completedSurahs, lang)} من ${formatLocalizedDigits(audioBatchProgress.totalSurahs, lang)} سورة (${formatLocalizedDigits(audioBatchProgress.completedAyahs, lang)}/${formatLocalizedDigits(audioBatchProgress.totalAyahs, lang)} آية)…`,
                `Cached ${audioBatchProgress.completedSurahs}/${audioBatchProgress.totalSurahs} Surahs (${audioBatchProgress.completedAyahs}/${audioBatchProgress.totalAyahs} Ayahs)…`
              )}
            </div>
          </div>
        )}

        {audioNotice && (
          <div
            className={`p-2.5 rounded-xl border text-xs flex items-center gap-2 ${
              audioNotice.type === 'ok'
                ? 'bg-[#1F3A6E]/10 border-[#1F3A6E]/30 text-[#1B1A17] dark:bg-[#172848]/70 dark:border-[#648CD4]/40 dark:text-[#F6EFDD]'
                : 'bg-rose-50 border-rose-500/40 text-rose-800 dark:bg-rose-950/50 dark:text-rose-200'
            }`}
          >
            {audioNotice.type === 'ok' ? (
              <Check className="w-3.5 h-3.5 shrink-0 text-[#8A6418] dark:text-[#D9B45A]" />
            ) : (
              <AlertCircle className="w-3.5 h-3.5 shrink-0 text-rose-500 dark:text-rose-400" />
            )}
            <span>{audioNotice.text}</span>
          </div>
        )}
      </div>

      {/* Daily Wird & Hifz Review Reminders */}
      <div className="p-5 rounded-3xl bg-[#FBF7EE] dark:bg-[#10161f]/90 border border-[#8A6418]/25 dark:border-slate-800 shadow-lg space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-bold text-[#1B1A17] dark:text-[#F6EFDD] text-sm flex items-center gap-2">
            <Bell className="w-4 h-4 text-[#1F3A6E] dark:text-[#648CD4]" />
            <span>{t('التذكير اليومي بالورد ومراجعة الحفظ', 'Daily Wird & Hifz Review Reminders')}</span>
          </h3>
          <span className="text-xs font-mono tabular-nums text-[#5C5549] dark:text-slate-300">
            {dueSrsCount > 0
              ? t(
                  `${formatLocalizedDigits(dueSrsCount, lang)} آية للمراجعة`,
                  `${dueSrsCount} Ayahs due`
                )
              : t('لا توجد آيات متأخرة', 'No overdue Ayahs')}
          </span>
        </div>

        <p className="text-xs text-[#5C5549] dark:text-slate-400 leading-relaxed">
          {t(
            'فعّل التذكير اليومي في الموعد المناسب لك لمتابعة صفحات وِردك اليومي ومراجعة بطاقات الحفظ المستحقة.',
            'Schedule a daily reminder to stay consistent with your daily Wird pages and due memorization reviews.'
          )}
        </p>

        <div className="p-3.5 rounded-2xl bg-[#F6EFDD] dark:bg-slate-950/70 border border-[#8A6418]/20 dark:border-slate-800 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="inline-flex items-center gap-2 min-h-[40px] text-xs font-bold text-[#1B1A17] dark:text-[#F6EFDD] cursor-pointer">
              <input
                type="checkbox"
                checked={reminderPrefs.enabled}
                onChange={(e) =>
                  setReminderPrefs(
                    saveDailyReminderPrefs({
                      ...reminderPrefs,
                      enabled: e.target.checked,
                    })
                  )
                }
                className="accent-[#1F3A6E] dark:accent-[#D9B45A] w-4 h-4 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
              />
              <span>{t('تفعيل شريط التذكير اليومي داخل التطبيق', 'Enable daily in-app reminder bar')}</span>
            </label>

            <div className="flex items-center gap-2">
              <label
                htmlFor="analytics-reminder-time"
                className="text-[11px] text-[#5C5549] dark:text-slate-400"
              >
                {t('الموعد:', 'Time:')}
              </label>
              <input
                id="analytics-reminder-time"
                type="time"
                value={reminderPrefs.timeHHMM}
                onChange={(e) =>
                  setReminderPrefs(
                    saveDailyReminderPrefs({
                      ...reminderPrefs,
                      timeHHMM: sanitizeReminderTimeHHMM(e.target.value),
                    })
                  )
                }
                className="min-h-[40px] px-2.5 py-1 rounded-xl bg-white dark:bg-slate-900 border border-[#8A6418]/25 dark:border-slate-700 text-xs font-mono text-[#1B1A17] dark:text-[#F6EFDD] tabular-nums focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#8A6418]/15 dark:border-slate-800">
            <span className="text-[11px] text-[#5C5549] dark:text-slate-400">
              {notifPermission === 'unsupported'
                ? t('إشعارات النظام غير مدعومة في هذا المتصفح', 'System notifications unavailable in this browser')
                : notifPermission === 'denied'
                ? t('تم حظر إشعارات المتصفح من إعدادات الموقع', 'Browser notifications are blocked in site settings')
                : reminderPrefs.browserNotifications && notifPermission === 'granted'
                ? t('إشعارات المتصفح مُفعّلة لهذا الجهاز', 'Browser notifications are active on this device')
                : t('فعّل تنبيه المتصفح لاستلام إشعار عند حلول الموعد', 'Enable browser alerts to get notified at your scheduled time')}
            </span>

            {notifPermission !== 'unsupported' && notifPermission !== 'denied' && (
              <button
                type="button"
                onClick={onToggleBrowserNotifications}
                className={`min-h-[40px] px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A] ${
                  reminderPrefs.browserNotifications && notifPermission === 'granted'
                    ? 'bg-emerald-600 border-emerald-500 text-white hover:bg-emerald-500'
                    : 'bg-[#EFE6D1] hover:bg-[#E4D7BA] dark:bg-slate-800 dark:hover:bg-slate-700 border-[#8A6418]/25 dark:border-slate-700 text-[#1B1A17] dark:text-[#F6EFDD]'
                }`}
              >
                {reminderPrefs.browserNotifications && notifPermission === 'granted'
                  ? t('✓ إشعارات المتصفح مفعّلة', '✓ Notifications On')
                  : t('تفعيل إشعارات المتصفح', 'Enable Notifications')}
              </button>
            )}
          </div>
        </div>

        {srsSummary.dueBySurah.length > 0 && (
          <div className="p-3.5 rounded-2xl bg-[#F6EFDD] dark:bg-slate-950/70 border border-[#D9B45A]/30 dark:border-slate-800 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-bold text-[#1B1A17] dark:text-[#F6EFDD]">
                {t('قائمة المراجعة المستحقة اليوم', 'Due Hifz Review Queue')}
              </span>
              <span className="text-[11px] text-[#5C5549] dark:text-slate-400 tabular-nums">
                {t(
                  `متقن: ${formatLocalizedDigits(srsSummary.masteredCount, lang)} / ${formatLocalizedDigits(srsSummary.totalTracked, lang)}`,
                  `Mastered: ${srsSummary.masteredCount} / ${srsSummary.totalTracked}`
                )}
              </span>
            </div>

            <div className="space-y-1.5">
              {srsSummary.dueBySurah.slice(0, 3).map((item) => (
                <div
                  key={item.surahNumber}
                  className="flex flex-wrap items-center justify-between gap-2 px-2.5 py-2 rounded-xl bg-white dark:bg-slate-900 border border-[#8A6418]/20 dark:border-slate-800 text-xs"
                >
                  <div className="min-w-0">
                    <span className="font-bold text-[#1B1A17] dark:text-[#F6EFDD]">
                      {isEnglish ? item.surahNameEn : `سورة ${item.surahNameAr}`}
                    </span>
                    <span className="text-[11px] text-[#5C5549] dark:text-slate-400 ms-2 tabular-nums">
                      {t(
                        `${formatLocalizedDigits(item.dueCount, lang)} آية (من آية ${formatLocalizedDigits(item.firstDueAyah, lang)})`,
                        `${item.dueCount} due (from Ayah ${item.firstDueAyah})`
                      )}
                    </span>
                  </div>

                  {onStartHifzReview && (
                    <button
                      type="button"
                      onClick={() => onStartHifzReview(item.surahNumber, item.firstDueAyah)}
                      className="min-h-[40px] px-3 py-1 rounded-lg bg-[#1F3A6E] hover:bg-[#2E5499] text-[#F6EFDD] text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
                    >
                      <Play className="w-3 h-3 text-[#D9B45A] fill-current" />
                      <span>{t('مراجعة الآن', 'Review Now')}</span>
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {personalPlan ? (() => {
          const wird = getDailyWirdSummary(personalPlan);
          return (
            <div className="text-xs text-[#5C5549] dark:text-slate-300 flex items-center justify-between gap-2 pt-1 tabular-nums">
              <span>{t('متبقي من وِرد اليوم:', "Remaining in today's Wird:")}</span>
              <strong className="text-[#8A6418] dark:text-[#D9B45A]">
                {wird.isTodayComplete
                  ? t('مكتمل بحمد الله ✓', 'Completed ✓')
                  : t(
                      `${formatLocalizedDigits(Math.max(0, wird.dailyTargetPages - wird.todayPagesRead), lang)} صفحة`,
                      `${Math.max(0, wird.dailyTargetPages - wird.todayPagesRead)} pages`
                    )}
              </strong>
            </div>
          );
        })() : (
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <p className="text-[11px] text-[#5C5549] dark:text-slate-400">
              {t(
                'أنشئ خطة وِرد يومية لمتابعة صفحاتك مع التذكير.',
                'Create a daily Wird plan to track your daily pages with reminders.'
              )}
            </p>
            {onOpenKhatmaPlanner && (
              <button
                type="button"
                onClick={onOpenKhatmaPlanner}
                className="min-h-[40px] px-3 py-1 rounded-xl bg-[#EFE6D1] hover:bg-[#E4D7BA] dark:bg-slate-800 dark:hover:bg-slate-700 border border-[#8A6418]/25 dark:border-slate-700 text-[#1B1A17] dark:text-[#F6EFDD] text-xs font-bold cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
              >
                {t('ضبط خطة الورد', 'Set Daily Wird')}
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
