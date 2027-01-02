import React, { useCallback, useEffect, useRef, useState } from 'react';
import { getSurahData } from '../data/quranService';
import {
  RemoteCircleSupervisorSession,
  RemoteKidsMember,
  RemoteVoiceSubmission,
  attachRemoteSubmissionMediaApi,
  blobToDataUrl,
  createRemoteKidsCircleApi,
  evaluateKidVoiceSubmissionApi,
  fetchRemoteCircleAsAdminApi,
  fetchRemoteCircleAsKidApi,
  getSavedSupervisorAdminKey,
  joinRemoteKidsCircleApi,
  loadSupervisorCircleSession,
  restoreRemoteKidsCircleApi,
  reviewKidVoiceSubmissionApi,
  saveSupervisorCircleSession,
  submitKidVoiceRecitationApi,
  syncRemoteKidProgressApi,
  updateRemoteKidWirdApi,
  verifyRemoteCircleAdminApi,
} from '../data/kidsCircleApiService';
import { useFirebaseAuth } from '../components/FirebaseProvider';
import {
  CloudKidsCircleSummary,
  loadCloudKidsCircleDetail,
  loadCloudKidsCircles,
  saveKidsCircleToCloud,
  subscribeCloudKidsCircles,
} from '../data/firestoreCloudSync';
import {
  isHttpsFirebaseOrMediaUrl,
  tryUploadKidsAudioToCloudStorage,
} from '../data/firebaseMediaStorage';
import {
  QueuedKidVoiceSubmission,
  flushOfflineQueueForKid,
  listOfflineSubmissions,
} from '../utils/kidsOfflineQueue';
import {
  getSavedCirclePushEndpoint,
  subscribeCirclePush,
  unsubscribeCirclePush,
} from '../data/kidsPushService';
import {
  KidsDailyWird,
  KidsHifzState,
  KidsProfile,
  applyRemoteMemberToProfile,
  createDefaultWird,
  playKidEncouragementSound,
} from '../utils/kidsHifzStore';
import { toArabicIndic } from '../components/khatma/KhatmaRing';
import { useLanguage } from '../utils/i18n';

export interface UseKidsRemoteCircleOptions {
  viewMode: 'child' | 'supervisor';
  setViewMode: (mode: 'child' | 'supervisor') => void;
  activeProfile: KidsProfile;
  stateRef: React.MutableRefObject<KidsHifzState>;
  commitState: (updater: (prev: KidsHifzState) => KidsHifzState) => void;
  updateActiveProfile: (updater: (profile: KidsProfile) => KidsProfile) => void;
  setStatusBanner: (msg: string | null) => void;
  setMicError: (msg: string | null) => void;
  setSubmissionNotice: (msg: string | null) => void;
}

export function useKidsRemoteCircle({
  viewMode,
  setViewMode,
  activeProfile,
  stateRef,
  commitState,
  updateActiveProfile,
  setStatusBanner,
  setMicError,
  setSubmissionNotice,
}: UseKidsRemoteCircleOptions) {
  const { lang, t } = useLanguage();
  const langRef = useRef(lang);
  langRef.current = lang;
  const tr = useCallback(<T,>(ar: T, en: T): T => (langRef.current === 'en' ? en : ar), []);

  // Join circle modal state (child side)
  const [isJoinCircleModalOpen, setIsJoinCircleModalOpen] = useState<boolean>(false);
  const [joinCircleCodeInput, setJoinCircleCodeInput] = useState<string>('');
  const [joinChildNameInput, setJoinChildNameInput] = useState<string>('');
  const [joinError, setJoinError] = useState<string | null>(null);
  const [isJoiningCircle, setIsJoiningCircle] = useState<boolean>(false);
  const [isSyncingKidRemote, setIsSyncingKidRemote] = useState<boolean>(false);
  const [kidRemoteSubmissions, setKidRemoteSubmissions] = useState<RemoteVoiceSubmission[]>([]);

  // Supervisor remote circle & inbox state
  const [supervisorTab, setSupervisorTab] = useState<'local' | 'remote'>('local');
  const [supervisorSession, setSupervisorSession] = useState<RemoteCircleSupervisorSession | null>(
    () => loadSupervisorCircleSession()
  );
  const [createCircleTitle, setCreateCircleTitle] = useState<string>(() =>
    lang === 'en' ? 'Kids Hifz Circle' : 'حلقة تحفيظ الصغار'
  );
  const [createSupervisorName, setCreateSupervisorName] = useState<string>('');
  const [connectCircleCode, setConnectCircleCode] = useState<string>('');
  const [connectAdminKey, setConnectAdminKey] = useState<string>('');
  const [remoteCircleKids, setRemoteCircleKids] = useState<RemoteKidsMember[]>([]);
  const [remoteSubmissions, setRemoteSubmissions] = useState<RemoteVoiceSubmission[]>([]);
  const [selectedRemoteKidId, setSelectedRemoteKidId] = useState<string | null>(null);
  const [remoteWirdDraft, setRemoteWirdDraft] = useState<KidsDailyWird>(() => createDefaultWird());
  const [inboxFilter, setInboxFilter] = useState<'pending' | 'all'>('pending');
  const [remoteLoading, setRemoteLoading] = useState<boolean>(false);
  const [remoteError, setRemoteError] = useState<string | null>(null);
  const [remoteSuccessMsg, setRemoteSuccessMsg] = useState<string | null>(null);
  const [copiedCodeLabel, setCopiedCodeLabel] = useState<string | null>(null);

  // Supervisor audio playback & voice feedback recording
  const [playingRemoteAudioId, setPlayingRemoteAudioId] = useState<string | null>(null);
  const [reviewTextMap, setReviewTextMap] = useState<Record<string, string>>({});
  const [recordingForSubId, setRecordingForSubId] = useState<string | null>(null);
  const [activeSupStream, setActiveSupStream] = useState<MediaStream | null>(null);
  const [supervisorAudioDraftMap, setSupervisorAudioDraftMap] = useState<Record<string, string>>({});
  const [reviewingSubId, setReviewingSubId] = useState<string | null>(null);
  const [evaluatingSubId, setEvaluatingSubId] = useState<string | null>(null);
  const [deletingSubId, setDeletingSubId] = useState<string | null>(null);
  const [confirmDeleteSubId, setConfirmDeleteSubId] = useState<string | null>(null);

  // Push notifications & connectivity
  const [supPushEnabled, setSupPushEnabled] = useState<boolean>(false);
  const [supPushBusy, setSupPushBusy] = useState<boolean>(false);
  const [kidPushEnabled, setKidPushEnabled] = useState<boolean>(false);
  const [kidPushBusy, setKidPushBusy] = useState<boolean>(false);
  const [pushNotice, setPushNotice] = useState<{ tone: 'ok' | 'err'; text: string } | null>(null);
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [queuedSubmissions, setQueuedSubmissions] = useState<QueuedKidVoiceSubmission[]>([]);
  const [isSyncingQueue, setIsSyncingQueue] = useState<boolean>(false);

  const remoteAudioRef = useRef<HTMLAudioElement | null>(null);
  const supRecorderRef = useRef<MediaRecorder | null>(null);
  const supStreamRef = useRef<MediaStream | null>(null);
  const supChunksRef = useRef<Blob[]>([]);
  const flushingQueueRef = useRef<boolean>(false);

  // Firebase Cloud Persistence for Supervisor Circles
  const {
    user: cloudUser,
    authReady: isCloudAuthReady,
    isSigningIn: isCloudSigningIn,
    authError: cloudAuthError,
    signInWithGoogle,
    signOutUser,
  } = useFirebaseAuth();
  const [cloudCircles, setCloudCircles] = useState<CloudKidsCircleSummary[]>([]);
  const [isCloudSyncing, setIsCloudSyncing] = useState<boolean>(false);
  const [cloudSyncNotice, setCloudSyncNotice] = useState<string | null>(null);

  useEffect(() => {
    setPushNotice(null);
  }, [viewMode]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  // Cleanup supervisor audio streams on unmount
  useEffect(() => {
    return () => {
      if (remoteAudioRef.current) {
        remoteAudioRef.current.pause();
      }
      if (supStreamRef.current) {
        supStreamRef.current.getTracks().forEach((track) => track.stop());
      }
      setActiveSupStream(null);
    };
  }, []);

  useEffect(() => {
    if (!supervisorSession) {
      setSupPushEnabled(false);
      return;
    }
    setSupPushEnabled(
      Boolean(getSavedCirclePushEndpoint(supervisorSession.circleCode, 'supervisor'))
    );
  }, [supervisorSession?.circleCode]);

  useEffect(() => {
    const link = activeProfile.remoteLink;
    if (!link) {
      setKidPushEnabled(false);
      return;
    }
    setKidPushEnabled(Boolean(getSavedCirclePushEndpoint(link.circleCode, 'kid', link.kidId)));
  }, [activeProfile.remoteLink?.circleCode, activeProfile.remoteLink?.kidId]);

  const handleToggleSupervisorPush = async () => {
    if (!supervisorSession || supPushBusy) return;
    setSupPushBusy(true);
    setPushNotice(null);
    if (supPushEnabled) {
      const res = await unsubscribeCirclePush({
        circleCode: supervisorSession.circleCode,
        role: 'supervisor',
        adminKey: supervisorSession.adminKey,
      });
      setSupPushEnabled(false);
      setPushNotice(
        res.ok
          ? {
              tone: 'ok',
              text: t(
                'تم إيقاف تنبيهات الحلقة على هذا الجهاز.',
                'Circle alerts turned off on this device.'
              ),
            }
          : { tone: 'err', text: res.error }
      );
    } else {
      const res = await subscribeCirclePush({
        circleCode: supervisorSession.circleCode,
        role: 'supervisor',
        adminKey: supervisorSession.adminKey,
      });
      if (res.ok) {
        setSupPushEnabled(true);
        setPushNotice({
          tone: 'ok',
          text: t(
            'تم تفعيل التنبيهات الفورية عند وصول تسميع جديد.',
            'Background alerts enabled for new voice submissions.'
          ),
        });
      } else {
        setPushNotice({ tone: 'err', text: res.error });
      }
    }
    setSupPushBusy(false);
  };

  const handleToggleKidPush = async () => {
    const link = activeProfile.remoteLink;
    if (!link || kidPushBusy) return;
    setKidPushBusy(true);
    setPushNotice(null);
    if (kidPushEnabled) {
      const res = await unsubscribeCirclePush({
        circleCode: link.circleCode,
        role: 'kid',
        kidId: link.kidId,
        kidToken: link.kidToken,
      });
      setKidPushEnabled(false);
      setPushNotice(
        res.ok
          ? { tone: 'ok', text: t('تم إيقاف تنبيهات الحلقة.', 'Circle alerts turned off.') }
          : { tone: 'err', text: res.error }
      );
    } else {
      const res = await subscribeCirclePush({
        circleCode: link.circleCode,
        role: 'kid',
        kidId: link.kidId,
        kidToken: link.kidToken,
      });
      if (res.ok) {
        setKidPushEnabled(true);
        setPushNotice({
          tone: 'ok',
          text: t(
            'تم تفعيل التنبيهات الفورية لاعتماد التلاوات والأوراد الجديدة.',
            'Instant alerts enabled for reviews and new Wird assignments.'
          ),
        });
      } else {
        setPushNotice({ tone: 'err', text: res.error });
      }
    }
    setKidPushBusy(false);
  };

  const syncActiveProfileProgressToRemote = useCallback(async (profileSnapshot: KidsProfile) => {
    if (!profileSnapshot.remoteLink) return;
    try {
      await syncRemoteKidProgressApi(
        profileSnapshot.remoteLink.circleCode,
        profileSnapshot.remoteLink.kidId,
        profileSnapshot.remoteLink.kidToken,
        {
          stars: profileSnapshot.stars,
          masteredAyahKeys: profileSnapshot.masteredAyahKeys,
          completedSurahs: profileSnapshot.completedSurahs,
          ayahRepeatCounts: profileSnapshot.ayahRepeatCounts,
        }
      );
    } catch {
      // Offline or transient failure: local progress remains saved
    }
  }, []);

  // Live real-time cloud-saved Kids Circles when supervisor signs in with Google
  useEffect(() => {
    if (!isCloudAuthReady || !cloudUser || !cloudUser.emailVerified) {
      setCloudCircles([]);
      return;
    }
    const unsubscribe = subscribeCloudKidsCircles(
      cloudUser.uid,
      (list) => setCloudCircles(list),
      () => {
        // Non-fatal if offline
      }
    );
    return () => unsubscribe();
  }, [isCloudAuthReady, cloudUser]);

  // Pull supervisor remote circle state (members + voice inbox)
  const refreshSupervisorCircle = async (
    session: RemoteCircleSupervisorSession,
    silent = true
  ) => {
    if (!silent) {
      setRemoteLoading(true);
      setRemoteError(null);
    }
    try {
      const res = await fetchRemoteCircleAsAdminApi(session.circleCode, session.adminKey);
      setRemoteCircleKids(res.kids || []);
      setRemoteSubmissions(res.submissions || []);
      setSelectedRemoteKidId((prev) => {
        if (prev && res.kids.some((k) => k.kidId === prev)) return prev;
        return res.kids[0]?.kidId || null;
      });
    } catch (err) {
      if (!silent) {
        setRemoteError(
          err instanceof Error
            ? err.message
            : tr('تعذر تحميل بيانات الحلقة', 'Could not load circle data')
        );
      }
    } finally {
      if (!silent) setRemoteLoading(false);
    }
  };

  const handleSyncActiveCircleToCloud = async (
    targetSession?: RemoteCircleSupervisorSession | null,
    kidsOverride?: RemoteKidsMember[],
    subsOverride?: RemoteVoiceSubmission[]
  ) => {
    const sess = targetSession ?? supervisorSession;
    if (!cloudUser || !sess) return;
    setIsCloudSyncing(true);
    setCloudSyncNotice(null);
    setRemoteError(null);
    try {
      const sourceSubs = subsOverride ?? remoteSubmissions;
      const syncedSubs: RemoteVoiceSubmission[] = [];
      let mediaUrlsAttached = false;

      for (const sub of sourceSubs.slice(0, 25)) {
        let nextSub = sub;
        const kidSrc = sub.cloudAudioUrl || sub.audioUrl || sub.audioDataUrl;
        const supSrc =
          sub.supervisorCloudAudioUrl ||
          sub.supervisorAudioUrl ||
          sub.supervisorAudioDataUrl;

        const mediaPatch: {
          cloudAudioUrl?: string;
          supervisorCloudAudioUrl?: string;
        } = {};

        if (kidSrc && !isHttpsFirebaseOrMediaUrl(sub.cloudAudioUrl)) {
          const uploadedKid = await tryUploadKidsAudioToCloudStorage({
            circleCode: sess.circleCode,
            submissionId: sub.id,
            kind: 'kid',
            sourceUrl: kidSrc,
            mimeType: sub.mimeType,
          });
          if (uploadedKid.ok) {
            mediaPatch.cloudAudioUrl = uploadedKid.downloadUrl;
          }
        }

        if (supSrc && !isHttpsFirebaseOrMediaUrl(sub.supervisorCloudAudioUrl)) {
          const uploadedSup = await tryUploadKidsAudioToCloudStorage({
            circleCode: sess.circleCode,
            submissionId: sub.id,
            kind: 'supervisor',
            sourceUrl: supSrc,
            mimeType: sub.mimeType,
          });
          if (uploadedSup.ok) {
            mediaPatch.supervisorCloudAudioUrl = uploadedSup.downloadUrl;
          }
        }

        if (mediaPatch.cloudAudioUrl || mediaPatch.supervisorCloudAudioUrl) {
          try {
            const attached = await attachRemoteSubmissionMediaApi(
              sess.circleCode,
              sess.adminKey,
              sub.id,
              mediaPatch
            );
            nextSub = attached.submission;
            mediaUrlsAttached = true;
          } catch {
            nextSub = {
              ...sub,
              ...(mediaPatch.cloudAudioUrl
                ? { cloudAudioUrl: mediaPatch.cloudAudioUrl }
                : {}),
              ...(mediaPatch.supervisorCloudAudioUrl
                ? { supervisorCloudAudioUrl: mediaPatch.supervisorCloudAudioUrl }
                : {}),
            };
          }
        }
        syncedSubs.push(nextSub);
      }

      if (mediaUrlsAttached && !subsOverride) {
        setRemoteSubmissions(syncedSubs);
      }

      await saveKidsCircleToCloud({
        ownerId: cloudUser.uid,
        circleCode: sess.circleCode,
        title: sess.title,
        supervisorName: sess.supervisorName,
        kids: kidsOverride ?? remoteCircleKids,
        submissions: syncedSubs,
      });
      const updatedList = await loadCloudKidsCircles(cloudUser.uid);
      setCloudCircles(updatedList);
      setCloudSyncNotice(
        tr(
          `تم حفظ حلقة «${sess.title}» (${sess.circleCode}) وتسجيلاتها الصوتية في السحابة الدائمة بنجاح.`,
          `Saved "${sess.title}" (${sess.circleCode}) and its audio links to cloud storage.`
        )
      );
    } catch {
      setRemoteError(
        tr(
          'تعذر حفظ بيانات الحلقة في السحابة حالياً؛ تأكد من توثيق حساب Google واتصال الإنترنت.',
          'Could not save circle to cloud right now; verify your Google sign-in and connection.'
        )
      );
    } finally {
      setIsCloudSyncing(false);
    }
  };

  const handleOpenOrRestoreCloudCircle = async (c: CloudKidsCircleSummary) => {
    setRemoteError(null);
    setRemoteSuccessMsg(null);
    setCloudSyncNotice(null);
    setIsCloudSyncing(true);
    try {
      const savedKey = getSavedSupervisorAdminKey(c.circleCode);
      if (savedKey) {
        try {
          const verified = await verifyRemoteCircleAdminApi(c.circleCode, savedKey);
          const sess: RemoteCircleSupervisorSession = {
            circleCode: verified.circleCode,
            adminKey: savedKey,
            title: verified.title,
            supervisorName: verified.supervisorName,
          };
          saveSupervisorCircleSession(sess);
          setSupervisorSession(sess);
          await refreshSupervisorCircle(sess, false);
          return;
        } catch {
          // Circle may have expired/restarted on server; check preview below
        }
      }

      const previewRes = await fetch(`/api/kids-circle/${encodeURIComponent(c.circleCode)}`);
      if (previewRes.status === 404) {
        const detail = await loadCloudKidsCircleDetail(c.circleCode);
        if (!detail) {
          setRemoteError(
            tr('تعذر العثور على تفاصيل الحلقة في السحابة.', 'Could not find circle details in cloud.')
          );
          return;
        }
        const restored = await restoreRemoteKidsCircleApi({
          circleCode: detail.circleCode,
          title: detail.title,
          supervisorName: detail.supervisorName,
          kids: detail.kids,
          submissions: detail.submissions,
        });
        const sess: RemoteCircleSupervisorSession = {
          circleCode: restored.circleCode,
          adminKey: restored.adminKey,
          title: restored.title,
          supervisorName: restored.supervisorName,
        };
        saveSupervisorCircleSession(sess);
        setSupervisorSession(sess);
        setRemoteCircleKids(restored.kids || []);
        setRemoteSubmissions(restored.submissions || []);
        setSelectedRemoteKidId(restored.kids?.[0]?.kidId || null);
        setRemoteSuccessMsg(
          tr(
            `تمت استعادة حلقة «${restored.title}» (${restored.circleCode}) من السحابة بنجاح!`,
            `Restored "${restored.title}" (${restored.circleCode}) from cloud storage!`
          )
        );
        return;
      }

      setConnectCircleCode(c.circleCode);
      setCloudSyncNotice(
        tr(
          `الحلقة (${c.circleCode}) نشطة بالفعل؛ أدخل مفتاح المشرف السري لفتحها على هذا الجهاز.`,
          `Circle (${c.circleCode}) is already live; enter its secret supervisor key to unlock on this device.`
        )
      );
    } catch {
      setRemoteError(
        tr(
          'تعذر فتح أو استعادة الحلقة من السحابة حالياً.',
          'Could not open or restore circle from cloud.'
        )
      );
    } finally {
      setIsCloudSyncing(false);
    }
  };

  // Inspect ?circle=XXXXXX&adminKey=... URL params once on mount and strip adminKey from URL bar
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const circleParam = params.get('circle')?.replace(/[^0-9]/g, '') || '';
    const adminKeyParam = params.get('adminKey') || '';

    if (circleParam.length === 6 && adminKeyParam) {
      params.delete('adminKey');
      const cleanedQuery = params.toString();
      const nextUrl = `${window.location.pathname}${cleanedQuery ? `?${cleanedQuery}` : ''}${window.location.hash}`;
      window.history.replaceState({}, '', nextUrl);

      verifyRemoteCircleAdminApi(circleParam, adminKeyParam)
        .then((res) => {
          const sess: RemoteCircleSupervisorSession = {
            circleCode: res.circleCode,
            adminKey: adminKeyParam,
            title: res.title,
            supervisorName: res.supervisorName,
          };
          saveSupervisorCircleSession(sess);
          setSupervisorSession(sess);
          setViewMode('supervisor');
          setSupervisorTab('remote');
        })
        .catch(() => {
          // Ignore invalid key in URL
        });
    } else if (
      circleParam.length === 6 &&
      !stateRef.current.profiles.some(
        (p) => p.id === stateRef.current.activeProfileId && p.remoteLink?.circleCode === circleParam
      )
    ) {
      setJoinCircleCodeInput(circleParam);
      setJoinChildNameInput(activeProfile.name);
      setIsJoinCircleModalOpen(true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Pull child's own remote circle updates (assigned wird, stars, submission reviews)
  const refreshChildFromRemote = async (silent = true) => {
    const prof =
      stateRef.current.profiles.find((p) => p.id === stateRef.current.activeProfileId) ||
      stateRef.current.profiles[0];
    if (!prof.remoteLink) return;
    if (!silent) setIsSyncingKidRemote(true);
    try {
      const res = await fetchRemoteCircleAsKidApi(
        prof.remoteLink.circleCode,
        prof.remoteLink.kidId,
        prof.remoteLink.kidToken
      );
      setKidRemoteSubmissions(res.submissions || []);
      commitState((prev) => ({
        ...prev,
        profiles: prev.profiles.map((p) =>
          p.id === prof.id
            ? applyRemoteMemberToProfile(p, res.member, {
                circleTitle: res.title,
                supervisorName: res.supervisorName,
              })
            : p
        ),
      }));
    } catch {
      // Quietly tolerate transient network blips during background polling
    } finally {
      if (!silent) setIsSyncingKidRemote(false);
    }
  };

  // Child background polling every 5s when linked and page is visible
  useEffect(() => {
    if (viewMode !== 'child' || !activeProfile.remoteLink) {
      setKidRemoteSubmissions([]);
      return;
    }
    refreshChildFromRemote(true);

    const timer = window.setInterval(() => {
      if (typeof document !== 'undefined' && document.visibilityState === 'visible') {
        refreshChildFromRemote(true);
      }
    }, 5000);
    return () => window.clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    viewMode,
    activeProfile.id,
    activeProfile.remoteLink?.circleCode,
    activeProfile.remoteLink?.kidId,
  ]);

  // Sync draft form whenever supervisor selects a different remote child
  useEffect(() => {
    if (!selectedRemoteKidId) return;
    const member = remoteCircleKids.find((k) => k.kidId === selectedRemoteKidId);
    if (member) {
      setRemoteWirdDraft(member.dailyWird);
    }
  }, [selectedRemoteKidId, remoteCircleKids]);

  // Supervisor background polling every 5s when viewing remote tab
  useEffect(() => {
    if (viewMode !== 'supervisor' || supervisorTab !== 'remote' || !supervisorSession) {
      return;
    }
    refreshSupervisorCircle(supervisorSession, false);
    const timer = window.setInterval(() => {
      if (typeof document !== 'undefined' && document.visibilityState === 'visible') {
        refreshSupervisorCircle(supervisorSession, true);
      }
    }, 5000);
    return () => window.clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [viewMode, supervisorTab, supervisorSession?.circleCode]);

  const handlePlayRemoteAudioUrl = (audioId: string, srcUrl?: string) => {
    if (!srcUrl) return;
    if (playingRemoteAudioId === audioId && remoteAudioRef.current) {
      remoteAudioRef.current.pause();
      setPlayingRemoteAudioId(null);
      return;
    }
    if (!remoteAudioRef.current) {
      remoteAudioRef.current = new Audio();
    }
    const audioEl = remoteAudioRef.current;
    audioEl.pause();
    audioEl.src = srcUrl;
    audioEl.onended = () => setPlayingRemoteAudioId(null);
    audioEl.onerror = () => setPlayingRemoteAudioId(null);
    setPlayingRemoteAudioId(audioId);
    audioEl.play().catch(() => setPlayingRemoteAudioId(null));
  };

  const activeLinkCircleCode = activeProfile.remoteLink?.circleCode;
  const activeLinkKidId = activeProfile.remoteLink?.kidId;
  const activeLinkKidToken = activeProfile.remoteLink?.kidToken;

  const refreshQueuedSubmissions = useCallback(async () => {
    if (!activeLinkCircleCode || !activeLinkKidId) {
      setQueuedSubmissions([]);
      return;
    }
    const items = await listOfflineSubmissions({
      circleCode: activeLinkCircleCode,
      kidId: activeLinkKidId,
    });
    setQueuedSubmissions(items);
  }, [activeLinkCircleCode, activeLinkKidId]);

  const handleFlushOfflineQueue = useCallback(
    async (silent = false) => {
      if (
        !activeLinkCircleCode ||
        !activeLinkKidId ||
        !activeLinkKidToken ||
        flushingQueueRef.current ||
        !isOnline
      ) {
        return;
      }
      flushingQueueRef.current = true;
      setIsSyncingQueue(true);
      try {
        const result = await flushOfflineQueueForKid({
          circleCode: activeLinkCircleCode,
          kidId: activeLinkKidId,
          kidToken: activeLinkKidToken,
          isOnline,
          submitFn: submitKidVoiceRecitationApi,
        });
        setQueuedSubmissions(result.remaining);
        if (result.synced.length > 0) {
          setKidRemoteSubmissions((prev) => [...result.synced.reverse(), ...prev]);
          setSubmissionNotice(
            tr(
              `تمت مزامنة ${toArabicIndic(result.synced.length)} تسجيلات محفوظة وإرسالها للمشرف بنجاح.`,
              `Synced ${result.synced.length} queued recording(s) to the supervisor.`
            )
          );
          if (activeProfile.soundEffectsEnabled) {
            playKidEncouragementSound('star');
          }
        } else if (!silent && result.lastError) {
          setMicError(result.lastError);
        }
        if (result.droppedPermanent > 0 && !silent) {
          setMicError(
            tr(
              'تعذر إرسال أحد التسجيلات المحفوظة بسبب انتهاء صلاحية الرابط أو عدم قبول الملف.',
              'One queued recording could not be sent due to an invalid link or file.'
            )
          );
        }
      } finally {
        flushingQueueRef.current = false;
        setIsSyncingQueue(false);
      }
    },
    [
      activeLinkCircleCode,
      activeLinkKidId,
      activeLinkKidToken,
      isOnline,
      activeProfile.soundEffectsEnabled,
      setMicError,
      setSubmissionNotice,
      tr,
    ]
  );

  useEffect(() => {
    void refreshQueuedSubmissions();
  }, [refreshQueuedSubmissions]);

  useEffect(() => {
    if (isOnline && activeLinkCircleCode && activeLinkKidId && activeLinkKidToken) {
      void handleFlushOfflineQueue(true);
    }
  }, [
    isOnline,
    activeLinkCircleCode,
    activeLinkKidId,
    activeLinkKidToken,
    handleFlushOfflineQueue,
  ]);

  const handleJoinCircleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const digits = joinCircleCodeInput.replace(/[^0-9]/g, '');
    if (digits.length !== 6) {
      setJoinError(
        t('يرجى إدخال كود الحلقة المكون من ٦ أرقام.', 'Please enter the 6-digit circle code.')
      );
      return;
    }
    setJoinError(null);
    setIsJoiningCircle(true);
    try {
      const res = await joinRemoteKidsCircleApi(digits, {
        name: joinChildNameInput.trim() || activeProfile.name,
        avatarId: activeProfile.avatarId,
        initialWird: activeProfile.dailyWird,
      });
      updateActiveProfile((p) => ({
        ...p,
        name: res.member.name,
        dailyWird: res.member.dailyWird,
        remoteLink: {
          circleCode: res.circleCode,
          kidId: res.member.kidId,
          kidToken: res.kidToken,
          circleTitle: res.title,
          supervisorName: res.supervisorName,
        },
      }));
      setIsJoinCircleModalOpen(false);
      setStatusBanner(
        tr(
          `تم الانضمام بنجاح إلى ${res.title} بإشراف ${res.supervisorName}`,
          `Joined ${res.title} supervised by ${res.supervisorName}`
        )
      );
    } catch (err) {
      setJoinError(
        err instanceof Error
          ? err.message
          : tr('تعذر الانضمام إلى الحلقة', 'Could not join the circle')
      );
    } finally {
      setIsJoiningCircle(false);
    }
  };

  const handleCopyText = async (label: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedCodeLabel(label);
      window.setTimeout(() => setCopiedCodeLabel(null), 2200);
    } catch {
      // Clipboard blocked
    }
  };

  const handleCreateRemoteCircle = async (e: React.FormEvent) => {
    e.preventDefault();
    setRemoteError(null);
    setRemoteSuccessMsg(null);
    setRemoteLoading(true);
    try {
      const res = await createRemoteKidsCircleApi({
        title: createCircleTitle.trim() || t('حلقة تحفيظ الصغار', 'Kids Hifz Circle'),
        supervisorName: createSupervisorName.trim() || t('المشرف', 'Supervisor'),
      });
      const sess: RemoteCircleSupervisorSession = {
        circleCode: res.circleCode,
        adminKey: res.adminKey,
        title: res.title,
        supervisorName: res.supervisorName,
      };
      saveSupervisorCircleSession(sess);
      setSupervisorSession(sess);
      setRemoteCircleKids([]);
      setRemoteSubmissions([]);
      setRemoteSuccessMsg(
        tr(
          `تم إنشاء الحلقة بنجاح! شارك الكود (${res.circleCode}) مع الأطفال.`,
          `Circle created! Share code (${res.circleCode}) with your children.`
        )
      );
    } catch (err) {
      setRemoteError(
        err instanceof Error ? err.message : tr('تعذر إنشاء الحلقة', 'Could not create circle')
      );
    } finally {
      setRemoteLoading(false);
    }
  };

  const handleConnectExistingCircle = async (e: React.FormEvent) => {
    e.preventDefault();
    const digits = connectCircleCode.replace(/[^0-9]/g, '');
    if (digits.length !== 6 || !connectAdminKey.trim()) {
      setRemoteError(
        t(
          'أدخل كود الحلقة (٦ أرقام) ومفتاح المشرف السري.',
          'Enter the 6-digit circle code and secret supervisor key.'
        )
      );
      return;
    }
    setRemoteError(null);
    setRemoteSuccessMsg(null);
    setRemoteLoading(true);
    try {
      const res = await verifyRemoteCircleAdminApi(digits, connectAdminKey.trim());
      const sess: RemoteCircleSupervisorSession = {
        circleCode: res.circleCode,
        adminKey: connectAdminKey.trim(),
        title: res.title,
        supervisorName: res.supervisorName,
      };
      saveSupervisorCircleSession(sess);
      setSupervisorSession(sess);
      setConnectCircleCode('');
      setConnectAdminKey('');
      await refreshSupervisorCircle(sess, false);
    } catch (err) {
      setRemoteError(
        err instanceof Error ? err.message : tr('مفتاح المشرف غير صحيح', 'Invalid supervisor key')
      );
    } finally {
      setRemoteLoading(false);
    }
  };

  const handlePushRemoteWird = async () => {
    if (!supervisorSession || !selectedRemoteKidId) return;
    setRemoteError(null);
    setRemoteSuccessMsg(null);
    setRemoteLoading(true);
    try {
      const res = await updateRemoteKidWirdApi(
        supervisorSession.circleCode,
        supervisorSession.adminKey,
        selectedRemoteKidId,
        remoteWirdDraft
      );
      setRemoteCircleKids((prev) =>
        prev.map((k) => (k.kidId === res.member.kidId ? res.member : k))
      );
      setRemoteSuccessMsg(
        tr(
          `تم إرسال الورد الجديد إلى جهاز ${res.member.name} بنجاح!`,
          `New daily Wird sent to ${res.member.name}'s device!`
        )
      );
    } catch (err) {
      setRemoteError(
        err instanceof Error
          ? err.message
          : tr('تعذر تحديث ورد الطفل', 'Could not update child Wird')
      );
    } finally {
      setRemoteLoading(false);
    }
  };

  const handleToggleSupervisorVoiceDraft = async (subId: string) => {
    if (recordingForSubId === subId) {
      supRecorderRef.current?.stop();
      setRecordingForSubId(null);
      return;
    }
    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices?.getUserMedia ||
      typeof MediaRecorder === 'undefined'
    ) {
      setRemoteError(
        t(
          'التسجيل الصوتي غير مدعوم في هذا المتصفح.',
          'Audio recording is not supported in this browser.'
        )
      );
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      supStreamRef.current = stream;
      setActiveSupStream(stream);
      let recorder: MediaRecorder;
      try {
        recorder = new MediaRecorder(stream, { audioBitsPerSecond: 32000 });
      } catch {
        recorder = new MediaRecorder(stream);
      }
      supChunksRef.current = [];
      supRecorderRef.current = recorder;

      recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) supChunksRef.current.push(e.data);
      };
      recorder.onstop = async () => {
        const blob = new Blob(supChunksRef.current, { type: recorder.mimeType || 'audio/webm' });
        stream.getTracks().forEach((track) => track.stop());
        supStreamRef.current = null;
        setActiveSupStream(null);
        try {
          const dataUrl = await blobToDataUrl(blob);
          setSupervisorAudioDraftMap((prev) => ({ ...prev, [subId]: dataUrl }));
        } catch {
          setRemoteError(
            tr('تعذر تجهيز الرسالة الصوتية للمشرف', 'Could not prepare supervisor voice note')
          );
        }
      };

      recorder.start();
      setRecordingForSubId(subId);
    } catch {
      setActiveSupStream(null);
      setRemoteError(
        t(
          'يرجى السماح بصلاحية الميكروفون لتسجيل توجيه صوتي للطفل.',
          'Please allow microphone access to record voice feedback for the child.'
        )
      );
    }
  };

  const handleAutoEvaluateSubmission = async (sub: RemoteVoiceSubmission) => {
    if (!supervisorSession) return;
    setEvaluatingSubId(sub.id);
    setRemoteError(null);
    try {
      let expectedText = sub.expectedAyahText || '';
      if (!expectedText) {
        const surahData = await getSurahData(sub.surahNumber).catch(() => null);
        expectedText =
          surahData?.ayahs.find((a) => a.numberInSurah === sub.ayahNumber)?.text || '';
      }
      const res = await evaluateKidVoiceSubmissionApi(
        supervisorSession.circleCode,
        supervisorSession.adminKey,
        sub.id,
        expectedText || undefined
      );
      setRemoteSubmissions((prev) =>
        prev.map((item) => (item.id === sub.id ? res.submission : item))
      );
    } catch (err) {
      setRemoteError(
        err instanceof Error
          ? err.message
          : tr('تعذر تشغيل التحليل الآلي للتلاوة', 'Could not run automatic recitation analysis')
      );
    } finally {
      setEvaluatingSubId(null);
    }
  };

  const handleReviewRemoteSubmission = async (
    subId: string,
    decision: 'approved' | 'retry'
  ) => {
    if (!supervisorSession) return;
    setReviewingSubId(subId);
    setRemoteError(null);
    try {
      const res = await reviewKidVoiceSubmissionApi(
        supervisorSession.circleCode,
        supervisorSession.adminKey,
        subId,
        {
          decision,
          feedbackText: reviewTextMap[subId]?.trim() || undefined,
          supervisorAudioDataUrl: supervisorAudioDraftMap[subId] || undefined,
        }
      );
      const nextSubs = remoteSubmissions.map((s) => (s.id === subId ? res.submission : s));
      setRemoteSubmissions(nextSubs);
      let nextKids = remoteCircleKids;
      if (res.member) {
        nextKids = remoteCircleKids.map((k) => (k.kidId === res.member!.kidId ? res.member! : k));
        setRemoteCircleKids(nextKids);
      }
      if (cloudUser?.emailVerified) {
        void handleSyncActiveCircleToCloud(supervisorSession, nextKids, nextSubs);
      }
      setRemoteSuccessMsg(
        decision === 'approved'
          ? tr('تم اعتماد التلاوة وإضافة النجوم للطفل!', 'Recitation approved and stars awarded!')
          : tr('تم إرسال توصية الإعادة اللطيفة للطفل.', 'Gentle retry note sent to the child.')
      );
    } catch (err) {
      setRemoteError(
        err instanceof Error
          ? err.message
          : tr('تعذر حفظ تقييم التلاوة', 'Could not save recitation review')
      );
    } finally {
      setReviewingSubId(null);
    }
  };

  return {
    // Cloud
    cloudUser,
    isCloudSigningIn,
    cloudAuthError,
    signInWithGoogle,
    signOutUser,
    cloudCircles,
    isCloudSyncing,
    cloudSyncNotice,
    handleSyncActiveCircleToCloud,
    handleOpenOrRestoreCloudCircle,

    // Push & Connectivity
    isOnline,
    supPushEnabled,
    supPushBusy,
    kidPushEnabled,
    kidPushBusy,
    pushNotice,
    handleToggleSupervisorPush,
    handleToggleKidPush,

    // Child remote link & join modal
    isJoinCircleModalOpen,
    setIsJoinCircleModalOpen,
    joinCircleCodeInput,
    setJoinCircleCodeInput,
    joinChildNameInput,
    setJoinChildNameInput,
    joinError,
    setJoinError,
    isJoiningCircle,
    isSyncingKidRemote,
    kidRemoteSubmissions,
    setKidRemoteSubmissions,
    queuedSubmissions,
    setQueuedSubmissions,
    isSyncingQueue,
    refreshChildFromRemote,
    syncActiveProfileProgressToRemote,
    refreshQueuedSubmissions,
    handleFlushOfflineQueue,
    handleJoinCircleSubmit,

    // Supervisor remote circle & inbox
    supervisorTab,
    setSupervisorTab,
    supervisorSession,
    setSupervisorSession,
    createCircleTitle,
    setCreateCircleTitle,
    createSupervisorName,
    setCreateSupervisorName,
    connectCircleCode,
    setConnectCircleCode,
    connectAdminKey,
    setConnectAdminKey,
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
    remoteLoading,
    remoteError,
    setRemoteError,
    remoteSuccessMsg,
    setRemoteSuccessMsg,
    copiedCodeLabel,
    playingRemoteAudioId,
    reviewTextMap,
    setReviewTextMap,
    recordingForSubId,
    activeSupStream,
    supervisorAudioDraftMap,
    reviewingSubId,
    evaluatingSubId,
    deletingSubId,
    setDeletingSubId,
    confirmDeleteSubId,
    setConfirmDeleteSubId,
    refreshSupervisorCircle,
    handlePlayRemoteAudioUrl,
    handleCopyText,
    handleCreateRemoteCircle,
    handleConnectExistingCircle,
    handlePushRemoteWird,
    handleToggleSupervisorVoiceDraft,
    handleAutoEvaluateSubmission,
    handleReviewRemoteSubmission,
  };
}
