import React from 'react';
import { Award, CheckCircle2, LogOut, Play, Plus, Square, Star, Trash2, Users } from 'lucide-react';
import { SURAHS_LIST, SurahMeta, getSurahDisplayName, getSurahFullTitle } from '../../data/quranMetadata';
import { Ayah } from '../../data/quranService';
import { RECITERS_LIST, getReciterDisplayName } from '../../data/reciters';
import { toArabicIndic } from '../khatma/KhatmaRing';
import { KidsFeedbackVoiceStudio } from '../KidsFeedbackVoiceStudio';
import {
  KIDS_AVATARS,
  KidsAvatarId,
  KidsDailyWird,
  KidsDelayMode,
  KidsHifzState,
  KidsProfile,
  KidsRepeatCount,
  RECOMMENDED_KIDS_SURAH_NUMBERS,
  getKidAvatarDisplayLabel,
  makeAyahKey,
} from '../../utils/kidsHifzStore';
import { KidsCertificateInput, KidsCertificateMode } from '../../utils/kidsCertificateBuilder';
import { useLanguage } from '../../utils/i18n';
import { renderAvatarIcon } from './kidsAvatar';

interface SupervisorLocalControlsProps {
  state: KidsHifzState;
  activeProfile: KidsProfile;
  currentWird: KidsDailyWird;
  surahMeta: SurahMeta;
  wirdAyahs: Ayah[];
  newKidName: string;
  setNewKidName: (value: string) => void;
  newKidAvatar: KidsAvatarId;
  setNewKidAvatar: (avatar: KidsAvatarId) => void;
  recordedAudioUrl: string | null;
  recordedAyahLabel: string;
  isPlayingRecorded: boolean;
  displayKidName: (name: string) => string;
  commitState: (updater: (prev: KidsHifzState) => KidsHifzState) => void;
  updateActiveProfile: (updater: (prev: KidsProfile) => KidsProfile) => void;
  onAddKidProfile: (e: React.FormEvent) => void;
  onSelectSurahForWird: (surahNum: number) => void;
  onUpdateWird: (patch: Partial<KidsDailyWird>) => void;
  onApproveEntireWird: () => void;
  onPlayRecordedVoice: () => void;
  onRequestRetryAyah: (ayahNum: number) => void;
  onToggleMasteredBySupervisor: (ayahNum: number) => void;
  onOpenCertificate: (payload: { initialMode: KidsCertificateMode; data: KidsCertificateInput }) => void;
}

export const SupervisorLocalControls: React.FC<SupervisorLocalControlsProps> = ({
  state,
  activeProfile,
  currentWird,
  surahMeta,
  wirdAyahs,
  newKidName,
  setNewKidName,
  newKidAvatar,
  setNewKidAvatar,
  recordedAudioUrl,
  recordedAyahLabel,
  isPlayingRecorded,
  displayKidName,
  commitState,
  updateActiveProfile,
  onAddKidProfile,
  onSelectSurahForWird,
  onUpdateWird,
  onApproveEntireWird,
  onPlayRecordedVoice,
  onRequestRetryAyah,
  onToggleMasteredBySupervisor,
  onOpenCertificate,
}) => {
  const { lang, isEnglish, t } = useLanguage();

  return (
    <div
      id="kids-sup-panel-local"
      role="tabpanel"
      aria-labelledby="kids-sup-tab-local"
      className="space-y-6"
    >
      {/* Kid Profiles Switcher & Creator */}
      <div className="rounded-2xl bg-[#FBF7EE] dark:bg-[#10161f] border border-[#D9B45A]/30 dark:border-slate-800 p-4 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-base font-bold text-[#1B1A17] dark:text-[#F6EFDD] flex items-center gap-2">
            <Users className="w-4 h-4 text-[#8A6418] dark:text-[#D9B45A]" />
            <span>{t('ملفات الأطفال على هذا الجهاز', 'Child Profiles on This Device')}</span>
          </h2>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() =>
                onOpenCertificate({
                  initialMode: 'certificate',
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
              <span>{t('شهادة وتقرير الطفل', 'Child Card')}</span>
            </button>
            <span className="text-xs text-[#6B6251] dark:text-slate-400 tabular-nums">
              {t(`${toArabicIndic(state.profiles.length)} ملفات`, `${state.profiles.length} ${state.profiles.length === 1 ? 'profile' : 'profiles'}`)}
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {state.profiles.map((prof) => {
            const isSelected = prof.id === activeProfile.id;
            const pSurah = SURAHS_LIST.find((s) => s.number === prof.dailyWird.surahNumber);
            const pSurahTitle = pSurah ? getSurahFullTitle(pSurah, lang) : '';
            return (
              <div
                key={prof.id}
                className={`rounded-xl border p-3.5 flex items-center justify-between gap-3 transition-colors ${
                  isSelected
                    ? 'bg-[#1F3A6E] dark:bg-[#1F3A6E]/50 border-[#D9B45A] text-[#F6EFDD]'
                    : 'bg-white dark:bg-slate-950/70 border-[#D9B45A]/20 dark:border-slate-800 text-[#1B1A17] dark:text-slate-200 hover:border-[#D9B45A]'
                }`}
              >
                <button
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => commitState((prev) => ({ ...prev, activeProfileId: prof.id }))}
                  className="flex-1 min-h-[44px] text-start flex items-center gap-3 cursor-pointer min-w-0 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
                >
                  <span
                    className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                      isSelected
                        ? 'bg-[#D9B45A] text-[#1B1A17]'
                        : 'bg-[#F3E9D2] dark:bg-slate-900 text-[#8A6418] dark:text-[#D9B45A] border border-[#D9B45A]/25 dark:border-slate-800'
                    }`}
                  >
                    {renderAvatarIcon(prof.avatarId, 'w-5 h-5')}
                  </span>
                  <span className="min-w-0">
                    <span className="block font-bold text-sm truncate">{displayKidName(prof.name)}</span>
                    <span className={`block text-[11px] tabular-nums truncate ${isSelected ? 'text-[#E5DCC5]' : 'text-[#6B6251] dark:text-slate-400'}`}>
                      {t(
                        `${toArabicIndic(prof.stars)} نجمة · ${pSurahTitle}${prof.remoteLink ? ` · حلقة #${prof.remoteLink.circleCode}` : ''}`,
                        `${prof.stars} stars · ${pSurahTitle}${prof.remoteLink ? ` · Circle #${prof.remoteLink.circleCode}` : ''}`
                      )}
                    </span>
                  </span>
                </button>

                {prof.remoteLink && (
                  <button
                    type="button"
                    onClick={() => {
                      commitState((prev) => ({
                        ...prev,
                        profiles: prev.profiles.map((x) =>
                          x.id === prof.id ? { ...x, remoteLink: undefined } : x
                        ),
                      }));
                    }}
                    title={t('فك ارتباط هذا الملف بالحلقة عن بُعد', 'Unlink this profile from remote circle')}
                    aria-label={t(`فك ارتباط ${displayKidName(prof.name)} بالحلقة`, `Unlink ${displayKidName(prof.name)} from circle`)}
                    className="min-w-[40px] min-h-[40px] rounded-lg flex items-center justify-center text-amber-500 dark:text-amber-300 hover:text-amber-600 dark:hover:text-amber-200 hover:bg-amber-500/15 cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
                  >
                    <LogOut className="w-4 h-4" />
                  </button>
                )}

                {state.profiles.length > 1 && (
                  <button
                    type="button"
                    onClick={() => {
                      commitState((prev) => {
                        const remaining = prev.profiles.filter((x) => x.id !== prof.id);
                        return {
                          activeProfileId:
                            prev.activeProfileId === prof.id
                              ? remaining[0].id
                              : prev.activeProfileId,
                          profiles: remaining,
                        };
                      });
                    }}
                    aria-label={t(`حذف ملف ${displayKidName(prof.name)}`, `Delete ${displayKidName(prof.name)} profile`)}
                    className="min-w-[40px] min-h-[40px] rounded-lg flex items-center justify-center text-slate-400 hover:text-rose-500 dark:hover:text-rose-400 hover:bg-rose-500/15 cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            );
          })}
        </div>

        {/* Add new child form */}
        <form onSubmit={onAddKidProfile} className="pt-3 border-t border-[#D9B45A]/20 dark:border-slate-800/80 flex flex-col sm:flex-row gap-3">
          <input
            type="text"
            value={newKidName}
            onChange={(e) => setNewKidName(e.target.value)}
            placeholder={t('اسم الطفل الجديد (مثلاً: مريم أو يوسف)...', 'New child name (e.g. Maryam or Yusuf)...')}
            aria-label={t('اسم الطفل الجديد', 'New child name')}
            className="flex-1 min-h-[44px] px-4 py-2 rounded-xl bg-white dark:bg-slate-950 border border-[#D9B45A]/30 dark:border-slate-800 text-sm text-[#1B1A17] dark:text-[#F6EFDD] focus:border-[#D9B45A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
          />
          <div className="flex items-center gap-1.5">
            {KIDS_AVATARS.map((av) => {
              const avLabel = getKidAvatarDisplayLabel(av.id, lang);
              return (
                <button
                  key={av.id}
                  type="button"
                  aria-pressed={newKidAvatar === av.id}
                  onClick={() => setNewKidAvatar(av.id)}
                  title={avLabel}
                  aria-label={avLabel}
                  className={`min-w-[42px] min-h-[42px] rounded-xl border flex items-center justify-center cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A] ${
                    newKidAvatar === av.id
                      ? 'bg-[#D9B45A] text-[#1B1A17] border-[#D9B45A]'
                      : 'bg-white dark:bg-slate-950 text-[#6B6251] dark:text-slate-300 border-[#D9B45A]/25 dark:border-slate-800 hover:border-[#D9B45A]'
                  }`}
                >
                  {renderAvatarIcon(av.id, 'w-4 h-4')}
                </button>
              );
            })}
          </div>
          <button
            type="submit"
            disabled={!newKidName.trim()}
            className="min-h-[44px] px-5 py-2 rounded-xl bg-[#1F3A6E] hover:bg-[#2E5499] disabled:opacity-45 border border-[#648CD4]/45 text-[#F6EFDD] font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
          >
            <Plus className="w-4 h-4" />
            <span>{t('إضافة طفل', 'Add Child')}</span>
          </button>
        </form>
      </div>

      {/* Daily Wird Settings */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-2xl bg-[#FBF7EE] dark:bg-[#10161f] border border-[#D9B45A]/30 dark:border-slate-800 p-4 sm:p-6 space-y-5">
          <h2 className="text-base font-bold text-[#1B1A17] dark:text-[#F6EFDD]">{t('إعداد ورد اليوم والتلقين', 'Daily Wird & Guided Prompt Settings')}</h2>

          {/* Quick Short Surahs */}
          <div className="space-y-2">
            <div className="text-xs font-semibold text-[#4B4539] dark:text-slate-300">{t('اختيار سريع لقصار السور', 'Quick Short Surahs')}</div>
            <div className="flex flex-wrap gap-1.5">
              {RECOMMENDED_KIDS_SURAH_NUMBERS.map((num) => {
                const s = SURAHS_LIST.find((item) => item.number === num);
                if (!s) return null;
                const active = currentWird.surahNumber === s.number;
                return (
                  <button
                    key={s.number}
                    type="button"
                    aria-pressed={active}
                    onClick={() => onSelectSurahForWird(s.number)}
                    className={`min-h-[40px] px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A] ${
                      active
                        ? 'bg-[#D9B45A] text-[#1B1A17] border-[#D9B45A] font-bold'
                        : 'bg-white dark:bg-slate-950 text-[#1B1A17] dark:text-slate-200 border-[#D9B45A]/25 dark:border-slate-800 hover:border-[#D9B45A]'
                    }`}
                  >
                    {getSurahDisplayName(s, lang)}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Full Surah Selector & Range */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-3 space-y-1.5">
              <label htmlFor="kids-surah-select" className="block text-xs font-semibold text-[#4B4539] dark:text-slate-300">
                {t('أو اختر من جميع السور (١١٤)', 'Or choose from all 114 Surahs')}
              </label>
              <select
                id="kids-surah-select"
                value={currentWird.surahNumber}
                onChange={(e) => onSelectSurahForWird(Number(e.target.value))}
                className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-white dark:bg-slate-950 border border-[#D9B45A]/30 dark:border-slate-800 text-sm text-[#1B1A17] dark:text-[#F6EFDD] focus:border-[#D9B45A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
              >
                {SURAHS_LIST.map((s) => (
                  <option key={s.number} value={s.number} className="bg-white text-[#1B1A17] dark:bg-slate-900 dark:text-[#F6EFDD]">
                    {t(
                      `${toArabicIndic(s.number)}. سورة ${s.name} (${toArabicIndic(s.numberOfAyahs)} آية)`,
                      `${s.number}. Surah ${s.englishName} (${s.numberOfAyahs} Ayahs)`
                    )}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="kids-start-ayah" className="block text-xs font-semibold text-[#4B4539] dark:text-slate-300">
                {t('من الآية', 'From Ayah')}
              </label>
              <input
                id="kids-start-ayah"
                type="number"
                min={1}
                max={surahMeta.numberOfAyahs}
                value={currentWird.startAyah}
                onChange={(e) => onUpdateWird({ startAyah: Number(e.target.value) })}
                className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-white dark:bg-slate-950 border border-[#D9B45A]/30 dark:border-slate-800 text-sm text-[#1B1A17] dark:text-[#F6EFDD] tabular-nums focus:border-[#D9B45A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="kids-end-ayah" className="block text-xs font-semibold text-[#4B4539] dark:text-slate-300">
                {t('إلى الآية', 'To Ayah')}
              </label>
              <input
                id="kids-end-ayah"
                type="number"
                min={currentWird.startAyah}
                max={surahMeta.numberOfAyahs}
                value={currentWird.endAyah}
                onChange={(e) => onUpdateWird({ endAyah: Number(e.target.value) })}
                className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-white dark:bg-slate-950 border border-[#D9B45A]/30 dark:border-slate-800 text-sm text-[#1B1A17] dark:text-[#F6EFDD] tabular-nums focus:border-[#D9B45A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="kids-reciter-select" className="block text-xs font-semibold text-[#4B4539] dark:text-slate-300">
                {t('القارئ المعلم', 'Teacher Reciter')}
              </label>
              <select
                id="kids-reciter-select"
                value={currentWird.reciterId}
                onChange={(e) => onUpdateWird({ reciterId: e.target.value })}
                className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-white dark:bg-slate-950 border border-[#D9B45A]/30 dark:border-slate-800 text-sm text-[#1B1A17] dark:text-[#F6EFDD] focus:border-[#D9B45A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
              >
                {RECITERS_LIST.map((r) => (
                  <option key={r.id} value={r.id} className="bg-white text-[#1B1A17] dark:bg-slate-900 dark:text-[#F6EFDD]">
                    {getReciterDisplayName(r, lang)}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Repeat Count & Pause Duration */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <div className="text-xs font-semibold text-[#4B4539] dark:text-slate-300">{t('تكرار كل آية', 'Repeat per Ayah')}</div>
              <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-white dark:bg-slate-950 border border-[#D9B45A]/25 dark:border-slate-800">
                {([3, 5, 7] as KidsRepeatCount[]).map((cnt) => (
                  <button
                    key={cnt}
                    type="button"
                    aria-pressed={currentWird.repeatCount === cnt}
                    onClick={() => onUpdateWird({ repeatCount: cnt })}
                    className={`min-h-[44px] rounded-lg text-xs font-bold tabular-nums transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A] ${
                      currentWird.repeatCount === cnt
                        ? 'bg-[#1F3A6E] text-[#F6EFDD] border border-[#648CD4]/50'
                        : 'text-[#6B6251] dark:text-slate-400 hover:text-[#1B1A17] dark:hover:text-white'
                    }`}
                  >
                    {t(`${toArabicIndic(cnt)} مرات`, `${cnt}×`)}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="text-xs font-semibold text-[#4B4539] dark:text-slate-300">{t('مهلة الصمت للترديد', 'Repeat Pause Duration')}</div>
              <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-white dark:bg-slate-950 border border-[#D9B45A]/25 dark:border-slate-800">
                {(
                  [
                    { id: 'short', label: t('قصيرة', 'Short') },
                    { id: 'medium', label: t('متوسطة', 'Medium') },
                    { id: 'long', label: t('طويلة', 'Long') },
                  ] as { id: KidsDelayMode; label: string }[]
                ).map((mode) => (
                  <button
                    key={mode.id}
                    type="button"
                    aria-pressed={currentWird.repeatDelayMode === mode.id}
                    onClick={() => onUpdateWird({ repeatDelayMode: mode.id })}
                    className={`min-h-[44px] rounded-lg text-xs font-bold transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A] ${
                      currentWird.repeatDelayMode === mode.id
                        ? 'bg-[#1F3A6E] text-[#F6EFDD] border border-[#648CD4]/50'
                        : 'text-[#6B6251] dark:text-slate-400 hover:text-[#1B1A17] dark:hover:text-white'
                    }`}
                  >
                    {mode.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Toggles */}
          <div className="flex flex-col sm:flex-row gap-3 pt-2">
            <button
              type="button"
              aria-pressed={currentWird.autoAdvanceAyah}
              onClick={() => onUpdateWird({ autoAdvanceAyah: !currentWird.autoAdvanceAyah })}
              className={`flex-1 min-h-[44px] px-3.5 py-2 rounded-xl border text-xs font-semibold flex items-center justify-between cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A] ${
                currentWird.autoAdvanceAyah
                  ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-400 dark:border-emerald-500/40 text-emerald-900 dark:text-emerald-200'
                  : 'bg-white dark:bg-slate-950 border-[#D9B45A]/25 dark:border-slate-800 text-[#4B4539] dark:text-slate-300'
              }`}
            >
              <span>{t('الانتقال التلقائي للآية التالية', 'Auto-Advance to Next Ayah')}</span>
              <span>{currentWird.autoAdvanceAyah ? t('مفعل', 'On') : t('يدوي', 'Manual')}</span>
            </button>

            <button
              type="button"
              aria-pressed={activeProfile.soundEffectsEnabled}
              onClick={() =>
                updateActiveProfile((p) => ({ ...p, soundEffectsEnabled: !p.soundEffectsEnabled }))
              }
              className={`flex-1 min-h-[44px] px-3.5 py-2 rounded-xl border text-xs font-semibold flex items-center justify-between cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A] ${
                activeProfile.soundEffectsEnabled
                  ? 'bg-[#1F3A6E] dark:bg-[#1F3A6E]/40 border-[#648CD4]/45 text-[#F6EFDD]'
                  : 'bg-white dark:bg-slate-950 border-[#D9B45A]/25 dark:border-slate-800 text-[#4B4539] dark:text-slate-300'
              }`}
            >
              <span>{t('أصوات التشجيع اللطيفة', 'Gentle Reward Sounds')}</span>
              <span>{activeProfile.soundEffectsEnabled ? t('مفعلة', 'On') : t('مكتومة', 'Muted')}</span>
            </button>
          </div>
        </div>

        <KidsFeedbackVoiceStudio isEnglish={isEnglish} />

        {/* Supervisor Ayah Review & Approval */}
        <div className="rounded-2xl bg-[#FBF7EE] dark:bg-[#10161f] border border-[#D9B45A]/30 dark:border-slate-800 p-4 sm:p-6 space-y-4 flex flex-col">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-bold text-[#1B1A17] dark:text-[#F6EFDD]">
              {t(`اعتماد آيات الورد · سورة ${surahMeta.name}`, `Approve Wird Ayahs · ${getSurahFullTitle(surahMeta, lang)}`)}
            </h2>
            <button
              type="button"
              onClick={onApproveEntireWird}
              className="min-h-[42px] px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>{t('اعتماد الورد كاملاً', 'Approve Entire Wird')}</span>
            </button>
          </div>

          {recordedAudioUrl && (
            <div className="p-3 rounded-xl bg-[#1F3A6E] dark:bg-[#142038] border border-[#D9B45A]/35 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="text-xs font-bold text-[#F6EFDD]">{t('آخر تسجيل للطفل للمراجعة', 'Latest Child Recording for Review')}</div>
                <div className="text-[11px] text-[#E5DCC5] dark:text-slate-300 truncate">{recordedAyahLabel}</div>
              </div>
              <button
                type="button"
                onClick={onPlayRecordedVoice}
                className="min-h-[40px] px-4 py-2 rounded-xl bg-[#D9B45A] text-[#1B1A17] text-xs font-bold flex items-center gap-1.5 cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
              >
                {isPlayingRecorded ? <Square className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                <span>{isPlayingRecorded ? t('إيقاف', 'Stop') : t('استماع', 'Listen')}</span>
              </button>
            </div>
          )}

          <div className="space-y-2 max-h-[340px] overflow-y-auto pe-1">
            {wirdAyahs.map((ayah) => {
              const key = makeAyahKey(currentWird.surahNumber, ayah.numberInSurah);
              const mastered = activeProfile.masteredAyahKeys.includes(key);
              const retryFlagged = activeProfile.retryRequestedKeys.includes(key);
              const cyclesDone = activeProfile.ayahRepeatCounts[key] || 0;

              return (
                <div
                  key={ayah.numberInSurah}
                  className="p-3 rounded-xl bg-white dark:bg-slate-950/80 border border-[#D9B45A]/20 dark:border-slate-800 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex items-center gap-2 text-xs text-[#6B6251] dark:text-slate-400 tabular-nums">
                      <span className="font-bold text-[#8A6418] dark:text-[#D9B45A]">
                        {t(`الآية ${toArabicIndic(ayah.numberInSurah)}`, `Ayah ${ayah.numberInSurah}`)}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{t(`كررها ${toArabicIndic(cyclesDone)} مرة`, `Repeated ${cyclesDone}×`)}</span>
                      {retryFlagged && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-amber-700 dark:text-amber-300 font-semibold">{t('يحتاج إعادة', 'Needs Retry')}</span>
                        </>
                      )}
                    </div>
                    <p dir="rtl" lang="ar" className="font-quran text-lg text-[#1B1A17] dark:text-[#F6EFDD] text-right truncate">{ayah.text}</p>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      aria-pressed={retryFlagged}
                      onClick={() => onRequestRetryAyah(ayah.numberInSurah)}
                      title={t('طلب إعادة لطيفة لهذه الآية', 'Request a gentle retry for this Ayah')}
                      className={`min-h-[42px] px-3 py-2 rounded-lg text-xs font-semibold border cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A] ${
                        retryFlagged
                          ? 'bg-amber-100 dark:bg-amber-500/20 border-amber-400/50 text-amber-900 dark:text-amber-200'
                          : 'bg-[#FBF7EE] dark:bg-slate-900 border-[#D9B45A]/25 dark:border-slate-800 text-[#4B4539] dark:text-slate-300 hover:text-[#1B1A17] dark:hover:text-white'
                      }`}
                    >
                      {t('إعادة', 'Retry')}
                    </button>
                    <button
                      type="button"
                      aria-pressed={mastered}
                      onClick={() => onToggleMasteredBySupervisor(ayah.numberInSurah)}
                      className={`min-h-[42px] px-3.5 py-2 rounded-lg text-xs font-bold border flex items-center gap-1 cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A] ${
                        mastered
                          ? 'bg-emerald-50 dark:bg-emerald-600/25 border-emerald-400/60 text-emerald-800 dark:text-emerald-200'
                          : 'bg-[#1F3A6E] border-[#648CD4]/45 text-[#F6EFDD]'
                      }`}
                    >
                      <Star className={`w-3.5 h-3.5 ${mastered ? 'fill-emerald-500 dark:fill-emerald-300' : ''}`} />
                      <span>{mastered ? t('متقنة', 'Mastered') : t('اعتماد', 'Approve')}</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
