import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Lock, Radio, Unlock, Users } from 'lucide-react';
import { SURAHS_LIST } from '../data/quranMetadata';
import { Ayah, getSurahData, sanitizeAyahText } from '../data/quranService';
import { RECITERS_LIST } from '../data/reciters';
import {
  blobToDataUrl,
  submitKidVoiceRecitationApi,
} from '../data/kidsCircleApiService';
import {
  enqueueOfflineSubmission,
  isLikelyOfflineOrTransientError,
  removeOfflineSubmission,
} from '../utils/kidsOfflineQueue';
import { resolveNextTabIndex } from '../utils/phase8Helpers';
import { useModalFocusTrap } from '../utils/phase3Helpers';
import { formatLocalizedDigits, useLanguage } from '../utils/i18n';
import { grantParentAudioConsent } from '../utils/privacyConsent';
import {
  KidsAvatarId,
  KidsDailyWird,
  KidsHifzState,
  KidsProfile,
  ParentGateChallenge,
  approveSurahWirdForKid,
  clampWirdRange,
  computeGardenStage,
  createKidProfile,
  generateParentGateChallenge,
  loadKidsHifzState,
  makeAyahKey,
  parseParentGateAnswer,
  playKidEncouragementSound,
  recordKidAyahCycle,
  saveKidsHifzState,
} from '../utils/kidsHifzStore';
import type {
  KidsCertificateInput,
  KidsCertificateMode,
} from '../utils/kidsCertificateBuilder';
import { toArabicIndic } from './khatma/KhatmaRing';
import { KidsCertificateModal } from './KidsCertificateModal';
import { KidsCircleInviteModal } from './KidsCircleInviteModal';
import { ParentAudioConsentModal } from './ParentAudioConsentModal';
import { PrivacyCenterModal } from './PrivacyCenterModal';
import { SupervisorLocalControls } from './kids/SupervisorLocalControls';
import { SupervisorRemotePanel } from './kids/SupervisorRemotePanel';
import { KidsChildStage } from './kids/KidsChildStage';
import { KidsChildModals } from './kids/KidsChildModals';
import { useKidsRemoteCircle } from '../hooks/useKidsRemoteCircle';
import { useKidsAudioStudio } from '../hooks/useKidsAudioStudio';

export const KidsHifzSection: React.FC = () => {
  const { lang, isEnglish, t } = useLanguage();
  const langRef = useRef(lang);
  langRef.current = lang;
  const tr = useCallback(<T,>(ar: T, en: T): T => (langRef.current === 'en' ? en : ar), []);
  const displayKidName = (name: string) =>
    name === 'بطل القرآن' ? t('بطل القرآن', "Qur'an Champion") : name;

  const [state, setState] = useState<KidsHifzState>(() => loadKidsHifzState());
  const stateRef = useRef<KidsHifzState>(state);
  stateRef.current = state;

  const activeProfile: KidsProfile = useMemo(
    () => state.profiles.find((p) => p.id === state.activeProfileId) || state.profiles[0],
    [state]
  );

  // Child vs Supervisor view & Parent Gate modal
  const [viewMode, setViewMode] = useState<'child' | 'supervisor'>('child');
  const [isGateModalOpen, setIsGateModalOpen] = useState<boolean>(false);
  const gateModalRef = useRef<HTMLFormElement | null>(null);
  const joinCircleModalRef = useRef<HTMLFormElement | null>(null);
  const [gateChallenge, setGateChallenge] = useState<ParentGateChallenge>(() =>
    generateParentGateChallenge()
  );
  const [gateInput, setGateInput] = useState<string>('');
  const [gateError, setGateError] = useState<string | null>(null);

  // Active Surah & Ayahs
  const [surahAyahs, setSurahAyahs] = useState<Ayah[]>([]);
  const [isLoadingSurah, setIsLoadingSurah] = useState<boolean>(true);
  const [surahLoadError, setSurahLoadError] = useState<string | null>(null);
  const [reloadNonce, setReloadNonce] = useState<number>(0);

  // Child active Ayah index within dailyWird [startAyah..endAyah]
  const [currentAyahNumber, setCurrentAyahNumber] = useState<number>(
    activeProfile.dailyWird.startAyah
  );

  // Shared notices & modals
  const [statusBanner, setStatusBanner] = useState<string | null>(null);
  const [micError, setMicError] = useState<string | null>(null);
  const [isSendingSubmission, setIsSendingSubmission] = useState<boolean>(false);
  const [submissionNotice, setSubmissionNotice] = useState<string | null>(null);
  const [isParentConsentOpen, setIsParentConsentOpen] = useState<boolean>(false);
  const [isPrivacyOpen, setIsPrivacyOpen] = useState<boolean>(false);
  const [isInvitePosterOpen, setIsInvitePosterOpen] = useState<boolean>(false);
  const [certificateModal, setCertificateModal] = useState<{
    data: KidsCertificateInput;
    initialMode: KidsCertificateMode;
  } | null>(null);

  // Supervisor Add Kid Form state
  const [newKidName, setNewKidName] = useState<string>('');
  const [newKidAvatar, setNewKidAvatar] = useState<KidsAvatarId>('sprout');

  // Tab focus refs
  const supervisorTabRefs = useRef<Record<'local' | 'remote', HTMLButtonElement | null>>({
    local: null,
    remote: null,
  });
  const inboxTabRefs = useRef<Record<'pending' | 'all', HTMLButtonElement | null>>({
    pending: null,
    all: null,
  });

  // Helper to update and persist KidsHifzState
  const commitState = useCallback((updater: (prev: KidsHifzState) => KidsHifzState) => {
    setState((prev) => saveKidsHifzState(updater(prev)));
  }, []);

  const updateActiveProfile = useCallback(
    (updater: (profile: KidsProfile) => KidsProfile) => {
      commitState((prev) => ({
        ...prev,
        profiles: prev.profiles.map((p) => (p.id === prev.activeProfileId ? updater(p) : p)),
      }));
    },
    [commitState]
  );

  const currentWird = activeProfile.dailyWird;
  const surahMeta = useMemo(
    () => SURAHS_LIST.find((s) => s.number === currentWird.surahNumber) || SURAHS_LIST[0],
    [currentWird.surahNumber]
  );
  const selectedReciter = useMemo(
    () =>
      RECITERS_LIST.find((r) => r.id === currentWird.reciterId) ||
      RECITERS_LIST[1] ||
      RECITERS_LIST[0],
    [currentWird.reciterId]
  );

  const wirdAyahs = useMemo(
    () =>
      surahAyahs.filter(
        (a) => a.numberInSurah >= currentWird.startAyah && a.numberInSurah <= currentWird.endAyah
      ),
    [surahAyahs, currentWird.startAyah, currentWird.endAyah]
  );

  const activeAyah: Ayah | null = useMemo(
    () => wirdAyahs.find((a) => a.numberInSurah === currentAyahNumber) || wirdAyahs[0] || null,
    [wirdAyahs, currentAyahNumber]
  );

  const activeAyahWords = useMemo(() => {
    if (!activeAyah) return [];
    const cleanText = sanitizeAyahText(
      activeAyah.text,
      currentWird.surahNumber,
      activeAyah.numberInSurah
    );
    return cleanText.trim().split(/\s+/).filter(Boolean);
  }, [activeAyah, currentWird.surahNumber]);

  const wirdMasteredCount = useMemo(() => {
    let count = 0;
    for (let a = currentWird.startAyah; a <= currentWird.endAyah; a++) {
      if (activeProfile.masteredAyahKeys.includes(makeAyahKey(currentWird.surahNumber, a))) {
        count += 1;
      }
    }
    return count;
  }, [
    activeProfile.masteredAyahKeys,
    currentWird.surahNumber,
    currentWird.startAyah,
    currentWird.endAyah,
  ]);

  const wirdTotalCount = Math.max(1, currentWird.endAyah - currentWird.startAyah + 1);
  const gardenStage = useMemo(() => computeGardenStage(activeProfile.stars), [activeProfile.stars]);

  // Remote Circle, Cloud Sync, Push & Offline Queue hook
  const remote = useKidsRemoteCircle({
    viewMode,
    setViewMode,
    activeProfile,
    stateRef,
    commitState,
    updateActiveProfile,
    setStatusBanner,
    setMicError,
    setSubmissionNotice,
  });

  // Child Audio Studio (offline cache, listen->repeat loop, smart voice check, recording)
  const audio = useKidsAudioStudio({
    viewMode,
    isOnline: remote.isOnline,
    activeProfile,
    currentWird,
    surahMeta,
    selectedReciter,
    surahAyahs,
    activeAyah,
    activeAyahWords,
    stateRef,
    setCurrentAyahNumber,
    updateActiveProfile,
    onSyncProgress: (profileSnapshot) => {
      void remote.syncActiveProfileProgressToRemote(profileSnapshot);
    },
    onOpenParentConsent: () => setIsParentConsentOpen(true),
    setStatusBanner,
    setMicError,
    setSubmissionNotice,
  });

  useModalFocusTrap(isGateModalOpen, gateModalRef, () => setIsGateModalOpen(false));
  useModalFocusTrap(remote.isJoinCircleModalOpen, joinCircleModalRef, () =>
    remote.setIsJoinCircleModalOpen(false)
  );

  // Keep currentAyahNumber inside dailyWird bounds when profile or wird changes
  useEffect(() => {
    setCurrentAyahNumber((prev) => {
      if (prev < currentWird.startAyah || prev > currentWird.endAyah) {
        return currentWird.startAyah;
      }
      return prev;
    });
  }, [activeProfile.id, currentWird.surahNumber, currentWird.startAyah, currentWird.endAyah]);

  // Load Surah Ayahs
  useEffect(() => {
    let cancelled = false;
    setIsLoadingSurah(true);
    setSurahLoadError(null);
    audio.stopRecitationSession(true);

    getSurahData(currentWird.surahNumber)
      .then((data) => {
        if (!cancelled) {
          setSurahAyahs(data.ayahs);
          setIsLoadingSurah(false);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setSurahLoadError(
            err?.message || tr('تعذر تحميل آيات السورة', 'Could not load Surah ayahs')
          );
          setIsLoadingSurah(false);
        }
      });

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentWird.surahNumber, reloadNonce]);

  // Keyboard arrow navigation between ayahs in child mode
  useEffect(() => {
    if (viewMode !== 'child' || isGateModalOpen || remote.isJoinCircleModalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.getAttribute('role') === 'tab' ||
          target.isContentEditable)
      ) {
        return;
      }

      const goNext = isEnglish ? e.key === 'ArrowRight' : e.key === 'ArrowLeft';
      const goPrev = isEnglish ? e.key === 'ArrowLeft' : e.key === 'ArrowRight';

      if (goNext && currentAyahNumber < currentWird.endAyah) {
        e.preventDefault();
        audio.handleSelectAyah(currentAyahNumber + 1);
      } else if (goPrev && currentAyahNumber > currentWird.startAyah) {
        e.preventDefault();
        audio.handleSelectAyah(currentAyahNumber - 1);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    viewMode,
    isGateModalOpen,
    remote.isJoinCircleModalOpen,
    isEnglish,
    currentAyahNumber,
    currentWird.startAyah,
    currentWird.endAyah,
    audio.handleSelectAyah,
  ]);

  // Send recorded voice clip to supervisor (with offline queue fallback)
  const handleSendRecordedSubmission = async () => {
    if (!activeProfile.remoteLink || !audio.recordedBlobRef.current) return;
    setMicError(null);
    setSubmissionNotice(null);
    setIsSendingSubmission(true);

    let expectedText = '';
    let dataUrl = '';
    try {
      const targetSurahAyahs =
        audio.recordedAyahRange.surah === currentWird.surahNumber
          ? surahAyahs
          : (await getSurahData(audio.recordedAyahRange.surah).catch(() => null))?.ayahs || [];
      expectedText =
        targetSurahAyahs.find((a) => a.numberInSurah === audio.recordedAyahRange.ayah)?.text || '';
      dataUrl = await blobToDataUrl(audio.recordedBlobRef.current);
    } catch {
      setIsSendingSubmission(false);
      setMicError(
        tr('تعذر تجهيز التسجيل الصوتي للحفظ أو الإرسال.', 'Could not prepare the voice recording.')
      );
      return;
    }

    const queuePayload = {
      circleCode: activeProfile.remoteLink.circleCode,
      kidId: activeProfile.remoteLink.kidId,
      surahNumber: audio.recordedAyahRange.surah,
      ayahNumber: audio.recordedAyahRange.ayah,
      endAyahNumber: audio.recordedAyahRange.ayah,
      expectedAyahText: expectedText || undefined,
      audioDataUrl: dataUrl,
      mimeType: audio.recordedAudioMime,
      durationSec: audio.recordedDurationSec,
    };

    const queueLocally = async () => {
      const queued = await enqueueOfflineSubmission(queuePayload);
      if (!queued.ok) {
        setMicError(queued.error);
        return;
      }
      await remote.refreshQueuedSubmissions();
      setSubmissionNotice(
        tr(
          'تم حفظ تسجيلك مؤقتاً على الجهاز وسيرسل للمشرف تلقائياً فور عودة الإنترنت.',
          'Your recording is saved offline on this device and will auto-send when back online.'
        )
      );
      if (activeProfile.soundEffectsEnabled) {
        playKidEncouragementSound('star');
      }
    };

    if (!remote.isOnline) {
      try {
        await queueLocally();
      } finally {
        setIsSendingSubmission(false);
      }
      return;
    }

    try {
      const res = await submitKidVoiceRecitationApi(
        activeProfile.remoteLink.circleCode,
        activeProfile.remoteLink.kidId,
        activeProfile.remoteLink.kidToken,
        {
          surahNumber: queuePayload.surahNumber,
          ayahNumber: queuePayload.ayahNumber,
          endAyahNumber: queuePayload.endAyahNumber,
          expectedAyahText: queuePayload.expectedAyahText,
          audioDataUrl: queuePayload.audioDataUrl,
          mimeType: queuePayload.mimeType,
          durationSec: queuePayload.durationSec,
        }
      );
      remote.setKidRemoteSubmissions((prev) => [res.submission, ...prev]);
      const autoScore =
        res.submission.autoEvaluation?.status === 'evaluated'
          ? res.submission.autoEvaluation.accuracyPercent
          : null;
      setSubmissionNotice(
        autoScore !== null
          ? tr(
              `أحسنت! تم إرسال تسجيلك للمشرف بنجاح (تقييم آلي أولي: ${toArabicIndic(autoScore)}٪).`,
              `Well done! Your recording was sent to the supervisor (initial auto-check: ${autoScore}%).`
            )
          : tr(
              'أحسنت! تم إرسال تسجيلك للمشرف بنجاح ليسمعه ويشجعك.',
              'Well done! Your recording was sent to the supervisor for review.'
            )
      );
      if (activeProfile.soundEffectsEnabled) {
        playKidEncouragementSound('star');
      }
    } catch (err) {
      if (
        isLikelyOfflineOrTransientError(
          err,
          typeof navigator !== 'undefined' ? navigator.onLine : remote.isOnline
        )
      ) {
        await queueLocally();
      } else {
        setMicError(
          err instanceof Error
            ? err.message
            : tr('تعذر إرسال التسميع للمشرف', 'Could not send recitation to supervisor')
        );
      }
    } finally {
      setIsSendingSubmission(false);
    }
  };

  // Parent Gate handlers
  const openParentGate = () => {
    audio.stopRecitationSession(true);
    setGateChallenge(generateParentGateChallenge());
    setGateInput('');
    setGateError(null);
    setIsGateModalOpen(true);
  };

  const handleSubmitGate = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = parseParentGateAnswer(gateInput);
    if (parsed !== null && parsed === gateChallenge.answer) {
      setIsGateModalOpen(false);
      setGateError(null);
      setViewMode('supervisor');
    } else {
      setGateError(
        t(
          'الإجابة غير صحيحة؛ هذه البوابة مخصصة للمشرف أو ولي الأمر.',
          'Incorrect answer; this gate is for the supervisor or parent.'
        )
      );
    }
  };

  // Local Supervisor handlers
  const handleAddKidProfile = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newKidName.trim()) return;
    const created = createKidProfile(newKidName, newKidAvatar);
    commitState((prev) => ({
      activeProfileId: created.id,
      profiles: [...prev.profiles, created],
    }));
    setNewKidName('');
  };

  const handleUpdateWird = (patch: Partial<KidsDailyWird>) => {
    updateActiveProfile((p) => {
      const merged = { ...p.dailyWird, ...patch };
      const clamped = clampWirdRange(merged.surahNumber, merged.startAyah, merged.endAyah);
      return {
        ...p,
        dailyWird: {
          ...merged,
          ...clamped,
        },
      };
    });
  };

  const handleSelectSurahForWird = (surahNum: number) => {
    const meta = SURAHS_LIST.find((s) => s.number === surahNum) || SURAHS_LIST[0];
    const defaultEnd = Math.min(
      meta.numberOfAyahs,
      meta.numberOfAyahs <= 10 ? meta.numberOfAyahs : 5
    );
    handleUpdateWird({
      surahNumber: meta.number,
      startAyah: 1,
      endAyah: defaultEnd,
    });
  };

  const handleToggleMasteredBySupervisor = (ayahNum: number) => {
    const key = makeAyahKey(currentWird.surahNumber, ayahNum);
    updateActiveProfile((p) => {
      const isAlready = p.masteredAyahKeys.includes(key);
      if (isAlready) {
        return {
          ...p,
          stars: Math.max(0, p.stars - 1),
          masteredAyahKeys: p.masteredAyahKeys.filter((k) => k !== key),
          completedSurahs: p.completedSurahs.filter((s) => s !== currentWird.surahNumber),
        };
      }
      return recordKidAyahCycle(p, currentWird.surahNumber, ayahNum, true);
    });
  };

  const handleRequestRetryAyah = (ayahNum: number) => {
    const key = makeAyahKey(currentWird.surahNumber, ayahNum);
    updateActiveProfile((p) => {
      const exists = p.retryRequestedKeys.includes(key);
      return {
        ...p,
        retryRequestedKeys: exists
          ? p.retryRequestedKeys.filter((k) => k !== key)
          : [...p.retryRequestedKeys, key],
      };
    });
  };

  const handleApproveEntireWird = () => {
    updateActiveProfile((p) =>
      approveSurahWirdForKid(p, currentWird.surahNumber, currentWird.startAyah, currentWird.endAyah)
    );
    if (activeProfile.soundEffectsEnabled) {
      playKidEncouragementSound('surah');
    }
  };

  // =========================================================================
  // SUPERVISOR VIEW (Protected by Parent Math Gate)
  // =========================================================================
  if (viewMode === 'supervisor') {
    const pendingInboxCount = remote.remoteSubmissions.filter((s) => s.status === 'pending').length;
    const selectedRemoteKid =
      remote.remoteCircleKids.find((k) => k.kidId === remote.selectedRemoteKidId) || null;

    return (
      <section className="max-w-5xl mx-auto space-y-6 pb-8 animate-in fade-in duration-200">
        {/* Supervisor Header */}
        <div className="rounded-2xl bg-[#1F3A6E] dark:bg-[#142038] border border-[#D9B45A]/45 dark:border-[#D9B45A]/35 p-4 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-lg">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs text-[#D9B45A] font-semibold">
              <Unlock className="w-4 h-4" />
              <span>{t('لوحة المشرف وولي الأمر', 'Supervisor & Parent Panel')}</span>
              <span aria-hidden="true">·</span>
              <span>{t('تحفيظ الصغار', 'Kids Hifz Oasis')}</span>
            </div>
            <h1 className="text-xl sm:text-2xl font-bold text-[#F6EFDD] font-kufi">
              {t(
                `إدارة ورد ${displayKidName(activeProfile.name)} ومتابعة التسميع`,
                `Manage ${displayKidName(activeProfile.name)}'s Wird & Review`
              )}
            </h1>
            <p className="text-xs text-[#E5DCC5] dark:text-slate-300">
              {t(
                'اضبط الورد على هذا الجهاز، أو أنشئ حلقة عن بُعد لإرسال الأوراد واستقبال التسميع الصوتي من أجهزة الأطفال.',
                "Configure the daily Wird on this device, or create a remote circle to assign Wirds and review children's voice recitations."
              )}
            </p>
          </div>

          <button
            type="button"
            onClick={() => setViewMode('child')}
            className="min-h-[46px] px-5 py-2.5 rounded-xl bg-[#D9B45A] hover:bg-[#c9a349] text-[#1B1A17] font-bold text-sm flex items-center justify-center gap-2 shadow-lg transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F6EFDD]"
          >
            <Lock className="w-4 h-4" />
            <span>{t('العودة وقفل شاشة الطفل', 'Back & Lock Child Screen')}</span>
          </button>
        </div>

        {/* Supervisor Sub-Navigation: Local Device vs Remote Circle & Voice Inbox */}
        <div
          role="tablist"
          aria-label={t('أقسام لوحة المشرف', 'Supervisor panel sections')}
          className="flex flex-wrap gap-2 p-1.5 rounded-2xl bg-[#FBF7EE] dark:bg-[#10161f] border border-[#D9B45A]/30 dark:border-slate-800"
        >
          {(
            [
              {
                id: 'local' as const,
                icon: <Users className="w-4 h-4 text-[#D9B45A]" />,
                label: t('ملفات هذا الجهاز والورد المحلي', 'Device Profiles & Local Wird'),
                badge: 0,
              },
              {
                id: 'remote' as const,
                icon: <Radio className="w-4 h-4 text-emerald-500 dark:text-emerald-400" />,
                label: t('الحلقة عن بُعد وصندوق التسميع', 'Remote Circle & Voice Inbox'),
                badge: pendingInboxCount,
              },
            ]
          ).map((tab, idx, arr) => {
            const isSelected = remote.supervisorTab === tab.id;
            return (
              <button
                key={tab.id}
                id={`kids-sup-tab-${tab.id}`}
                ref={(el) => {
                  supervisorTabRefs.current[tab.id] = el;
                }}
                type="button"
                role="tab"
                aria-selected={isSelected}
                aria-controls={`kids-sup-panel-${tab.id}`}
                tabIndex={isSelected ? 0 : -1}
                onClick={() => remote.setSupervisorTab(tab.id)}
                onKeyDown={(e) => {
                  const nextIdx = resolveNextTabIndex(idx, e.key, arr.length, !isEnglish);
                  if (nextIdx === null) return;
                  e.preventDefault();
                  const nextTab = arr[nextIdx];
                  if (nextTab) {
                    remote.setSupervisorTab(nextTab.id);
                    supervisorTabRefs.current[nextTab.id]?.focus();
                  }
                }}
                className={`flex-1 min-w-[200px] min-h-[46px] px-4 py-2 rounded-xl text-xs sm:text-sm font-bold flex items-center justify-center gap-2 cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A] ${
                  isSelected
                    ? 'bg-[#1F3A6E] text-[#F6EFDD] border border-[#648CD4]/45'
                    : 'text-[#6B6251] dark:text-slate-300 hover:text-[#1B1A17] dark:hover:text-white'
                }`}
              >
                {tab.icon}
                <span>{tab.label}</span>
                {tab.badge > 0 && (
                  <span className="px-2 py-0.5 rounded-lg bg-[#D9B45A] text-[#1B1A17] text-[11px] font-bold tabular-nums">
                    {formatLocalizedDigits(tab.badge, lang)}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {remote.supervisorTab === 'remote' ? (
          <SupervisorRemotePanel
            cloudUser={remote.cloudUser}
            supervisorSession={remote.supervisorSession}
            setSupervisorSession={remote.setSupervisorSession}
            isCloudSyncing={remote.isCloudSyncing}
            isCloudSigningIn={remote.isCloudSigningIn}
            cloudAuthError={remote.cloudAuthError}
            cloudSyncNotice={remote.cloudSyncNotice}
            cloudCircles={remote.cloudCircles}
            onSyncActiveCircle={() => void remote.handleSyncActiveCircleToCloud()}
            onSignOut={() => void remote.signOutUser()}
            onSignInWithGoogle={() => void remote.signInWithGoogle()}
            onOpenOrRestoreCircle={(c) => void remote.handleOpenOrRestoreCloudCircle(c)}
            createCircleTitle={remote.createCircleTitle}
            setCreateCircleTitle={remote.setCreateCircleTitle}
            createSupervisorName={remote.createSupervisorName}
            setCreateSupervisorName={remote.setCreateSupervisorName}
            connectCircleCode={remote.connectCircleCode}
            setConnectCircleCode={remote.setConnectCircleCode}
            connectAdminKey={remote.connectAdminKey}
            setConnectAdminKey={remote.setConnectAdminKey}
            onCreateRemoteCircle={(e) => void remote.handleCreateRemoteCircle(e)}
            onConnectExistingCircle={(e) => void remote.handleConnectExistingCircle(e)}
            remoteCircleKids={remote.remoteCircleKids}
            setRemoteCircleKids={remote.setRemoteCircleKids}
            remoteSubmissions={remote.remoteSubmissions}
            setRemoteSubmissions={remote.setRemoteSubmissions}
            selectedRemoteKidId={remote.selectedRemoteKidId}
            setSelectedRemoteKidId={remote.setSelectedRemoteKidId}
            remoteWirdDraft={remote.remoteWirdDraft}
            setRemoteWirdDraft={remote.setRemoteWirdDraft}
            inboxFilter={remote.inboxFilter}
            setInboxFilter={remote.setInboxFilter}
            inboxTabRefs={inboxTabRefs}
            remoteLoading={remote.remoteLoading}
            remoteError={remote.remoteError}
            setRemoteError={remote.setRemoteError}
            remoteSuccessMsg={remote.remoteSuccessMsg}
            setRemoteSuccessMsg={remote.setRemoteSuccessMsg}
            copiedCodeLabel={remote.copiedCodeLabel}
            supPushEnabled={remote.supPushEnabled}
            supPushBusy={remote.supPushBusy}
            pushNotice={remote.pushNotice}
            playingRemoteAudioId={remote.playingRemoteAudioId}
            recordingForSubId={remote.recordingForSubId}
            supervisorAudioDraftMap={remote.supervisorAudioDraftMap}
            evaluatingSubId={remote.evaluatingSubId}
            confirmDeleteSubId={remote.confirmDeleteSubId}
            setConfirmDeleteSubId={remote.setConfirmDeleteSubId}
            deletingSubId={remote.deletingSubId}
            setDeletingSubId={remote.setDeletingSubId}
            reviewTextMap={remote.reviewTextMap}
            setReviewTextMap={remote.setReviewTextMap}
            reviewingSubId={remote.reviewingSubId}
            activeSupStream={remote.activeSupStream}
            displayKidName={displayKidName}
            onToggleSupervisorPush={() => void remote.handleToggleSupervisorPush()}
            onRefreshSupervisorCircle={(sess, silent) =>
              void remote.refreshSupervisorCircle(sess, silent)
            }
            onOpenPrivacy={() => setIsPrivacyOpen(true)}
            onOpenInvitePoster={() => setIsInvitePosterOpen(true)}
            onCopyText={(label, value) => void remote.handleCopyText(label, value)}
            onOpenCertificate={setCertificateModal}
            onPushRemoteWird={() => void remote.handlePushRemoteWird()}
            onAutoEvaluateSubmission={(sub) => void remote.handleAutoEvaluateSubmission(sub)}
            onPlayRemoteAudioUrl={remote.handlePlayRemoteAudioUrl}
            onToggleSupervisorVoiceDraft={(subId) =>
              void remote.handleToggleSupervisorVoiceDraft(subId)
            }
            onReviewRemoteSubmission={(subId, decision) =>
              void remote.handleReviewRemoteSubmission(subId, decision)
            }
          />
        ) : (
          <SupervisorLocalControls
            state={state}
            activeProfile={activeProfile}
            currentWird={currentWird}
            surahMeta={surahMeta}
            wirdAyahs={wirdAyahs}
            newKidName={newKidName}
            setNewKidName={setNewKidName}
            newKidAvatar={newKidAvatar}
            setNewKidAvatar={setNewKidAvatar}
            recordedAudioUrl={audio.recordedAudioUrl}
            recordedAyahLabel={audio.recordedAyahLabel || ''}
            isPlayingRecorded={audio.isPlayingRecorded}
            displayKidName={displayKidName}
            commitState={commitState}
            updateActiveProfile={updateActiveProfile}
            onAddKidProfile={handleAddKidProfile}
            onSelectSurahForWird={handleSelectSurahForWird}
            onUpdateWird={handleUpdateWird}
            onApproveEntireWird={handleApproveEntireWird}
            onPlayRecordedVoice={audio.handlePlayRecordedVoice}
            onRequestRetryAyah={handleRequestRetryAyah}
            onToggleMasteredBySupervisor={handleToggleMasteredBySupervisor}
            onOpenCertificate={setCertificateModal}
          />
        )}

        <KidsCertificateModal
          isOpen={Boolean(certificateModal)}
          onClose={() => setCertificateModal(null)}
          data={certificateModal?.data ?? null}
          initialMode={certificateModal?.initialMode ?? 'certificate'}
        />
        {remote.supervisorSession && (
          <KidsCircleInviteModal
            isOpen={isInvitePosterOpen}
            onClose={() => setIsInvitePosterOpen(false)}
            circleCode={remote.supervisorSession.circleCode}
            circleTitle={remote.supervisorSession.title}
            supervisorName={remote.supervisorSession.supervisorName}
          />
        )}
        <PrivacyCenterModal
          isOpen={isPrivacyOpen}
          onClose={() => setIsPrivacyOpen(false)}
          kidsContext={
            remote.supervisorSession && selectedRemoteKid
              ? {
                  circleCode: remote.supervisorSession.circleCode,
                  kidId: selectedRemoteKid.kidId,
                  kidName: selectedRemoteKid.name,
                  auth: { adminKey: remote.supervisorSession.adminKey },
                  onAfterDeleteRecordings: () => {
                    remote.setRemoteSubmissions((prev) =>
                      prev.filter((s) => s.kidId !== selectedRemoteKid.kidId)
                    );
                  },
                  onAfterLeaveCircle: () => {
                    remote.setRemoteSubmissions((prev) =>
                      prev.filter((s) => s.kidId !== selectedRemoteKid.kidId)
                    );
                    remote.setRemoteCircleKids((prev) =>
                      prev.filter((k) => k.kidId !== selectedRemoteKid.kidId)
                    );
                    remote.setSelectedRemoteKidId('');
                  },
                }
              : null
          }
          onLocalDataCleared={() => window.location.reload()}
        />
      </section>
    );
  }

  // =========================================================================
  // CHILD VIEW (Simple, Visual, Audio-Guided)
  // =========================================================================
  return (
    <section className="max-w-4xl mx-auto space-y-5 sm:space-y-6 pb-8 animate-in fade-in duration-200">
      <KidsChildStage
        activeProfile={activeProfile}
        currentWird={currentWird}
        surahMeta={surahMeta}
        selectedReciter={selectedReciter}
        wirdMasteredCount={wirdMasteredCount}
        wirdTotalCount={wirdTotalCount}
        gardenStage={gardenStage}
        activeAyah={activeAyah}
        activeAyahWords={activeAyahWords}
        isLoadingSurah={isLoadingSurah}
        surahLoadError={surahLoadError}
        onRetryLoadSurah={() => setReloadNonce((n) => n + 1)}
        isOnline={remote.isOnline}
        isSyncingKidRemote={remote.isSyncingKidRemote}
        kidPushEnabled={remote.kidPushEnabled}
        kidPushBusy={remote.kidPushBusy}
        pushNotice={remote.pushNotice}
        queuedSubmissions={remote.queuedSubmissions}
        isSyncingQueue={remote.isSyncingQueue}
        kidRemoteSubmissions={remote.kidRemoteSubmissions}
        playingRemoteAudioId={remote.playingRemoteAudioId}
        onRefreshChildFromRemote={() => void remote.refreshChildFromRemote(false)}
        onOpenJoinModal={() => {
          remote.setJoinChildNameInput(activeProfile.name);
          remote.setJoinError(null);
          remote.setIsJoinCircleModalOpen(true);
        }}
        onToggleKidPush={() => void remote.handleToggleKidPush()}
        onOpenPrivacy={() => setIsPrivacyOpen(true)}
        onFlushOfflineQueue={() => void remote.handleFlushOfflineQueue(false)}
        onDiscardQueuedSubmission={async (id) => {
          await removeOfflineSubmission(id);
          await remote.refreshQueuedSubmissions();
        }}
        onPlayRemoteAudioUrl={remote.handlePlayRemoteAudioUrl}
        wirdAudioTotal={audio.wirdAudioRefs.length}
        isWirdAudioCached={audio.isWirdAudioCached}
        isCachingWirdAudio={audio.isCachingWirdAudio}
        wirdCacheProgress={audio.wirdCacheProgress}
        onToggleCacheWirdAudio={() => void audio.handleToggleCacheWirdAudio()}
        activeWordIndex={audio.activeWordIndex}
        promptPhase={audio.promptPhase}
        currentCycle={audio.currentCycle}
        listenProgressRatio={audio.listenProgressRatio}
        repeatCountdownSec={audio.repeatCountdownSec}
        repeatProgressRatio={audio.repeatProgressRatio}
        statusBanner={statusBanner}
        audioError={audio.audioError}
        isVoiceCheckSupported={audio.isVoiceCheckSupported}
        isKidVoiceChecking={audio.isKidVoiceChecking}
        isAnalyzingKidVoice={audio.isAnalyzingKidVoice}
        isKidSpeechDetected={audio.isKidSpeechDetected}
        kidVoiceMediaStream={audio.kidVoiceMediaStream}
        kidVoiceMatchedSet={audio.kidVoiceMatchedSet}
        kidVoiceInterimSet={audio.kidVoiceInterimSet}
        kidVoiceAccuracy={audio.kidVoiceAccuracy}
        kidVoiceTranscript={audio.kidVoiceTranscript}
        isRecordingVoice={audio.isRecordingVoice}
        activeChildStream={audio.activeChildStream}
        recordedAudioUrl={audio.recordedAudioUrl}
        recordedAyahLabel={audio.recordedAyahLabel}
        isPlayingRecorded={audio.isPlayingRecorded}
        micError={micError}
        isSendingSubmission={isSendingSubmission}
        submissionNotice={submissionNotice}
        displayKidName={displayKidName}
        updateActiveProfile={updateActiveProfile}
        onUpdateWird={handleUpdateWird}
        onOpenParentGate={openParentGate}
        onSelectAyah={audio.handleSelectAyah}
        onTogglePrimaryPrompt={audio.handleTogglePrimaryPrompt}
        onFinishRepeatTurnNow={audio.handleFinishRepeatTurnNow}
        onRestartAyah={audio.handleRestartAyah}
        onToggleKidVoiceTest={audio.handleToggleKidVoiceTest}
        onToggleVoiceRecord={() => void audio.handleToggleVoiceRecord()}
        onPlayRecordedVoice={audio.handlePlayRecordedVoice}
        onSendRecordedSubmission={() => void handleSendRecordedSubmission()}
        onOpenCertificate={setCertificateModal}
      />

      <KidsChildModals
        isGateModalOpen={isGateModalOpen}
        gateModalRef={gateModalRef}
        gateChallenge={gateChallenge}
        gateInput={gateInput}
        setGateInput={setGateInput}
        gateError={gateError}
        setGateError={setGateError}
        onCloseGate={() => setIsGateModalOpen(false)}
        onSubmitGate={handleSubmitGate}
        isJoinCircleModalOpen={remote.isJoinCircleModalOpen}
        joinCircleModalRef={joinCircleModalRef}
        joinCircleCodeInput={remote.joinCircleCodeInput}
        setJoinCircleCodeInput={remote.setJoinCircleCodeInput}
        joinChildNameInput={remote.joinChildNameInput}
        setJoinChildNameInput={remote.setJoinChildNameInput}
        joinError={remote.joinError}
        setJoinError={remote.setJoinError}
        isJoiningCircle={remote.isJoiningCircle}
        onCloseJoin={() => remote.setIsJoinCircleModalOpen(false)}
        onSubmitJoin={(e) => void remote.handleJoinCircleSubmit(e)}
      />

      <KidsCertificateModal
        isOpen={Boolean(certificateModal)}
        onClose={() => setCertificateModal(null)}
        data={certificateModal?.data ?? null}
        initialMode={certificateModal?.initialMode ?? 'certificate'}
      />
      <ParentAudioConsentModal
        isOpen={isParentConsentOpen}
        childName={displayKidName(activeProfile.name)}
        onClose={() => setIsParentConsentOpen(false)}
        onApprove={() => {
          grantParentAudioConsent();
          setIsParentConsentOpen(false);
          void audio.beginVoiceRecordingAfterConsent();
        }}
      />
      <PrivacyCenterModal
        isOpen={isPrivacyOpen}
        onClose={() => setIsPrivacyOpen(false)}
        kidsContext={
          activeProfile.remoteLink
            ? {
                circleCode: activeProfile.remoteLink.circleCode,
                kidId: activeProfile.remoteLink.kidId,
                kidName: activeProfile.name,
                auth: { kidToken: activeProfile.remoteLink.kidToken },
                onAfterDeleteRecordings: () => {
                  remote.setKidRemoteSubmissions([]);
                  remote.setQueuedSubmissions([]);
                },
                onAfterLeaveCircle: () => {
                  updateActiveProfile((p) => ({
                    ...p,
                    remoteLink: undefined,
                    lastFeedbackText: undefined,
                  }));
                  remote.setKidRemoteSubmissions([]);
                  remote.setQueuedSubmissions([]);
                },
              }
            : null
        }
        onLocalDataCleared={() => window.location.reload()}
      />
    </section>
  );
};
