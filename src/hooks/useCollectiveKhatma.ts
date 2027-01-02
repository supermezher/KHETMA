import { useCallback, useEffect, useRef, useState } from 'react';
import {
  PartClaim,
  KhatmaRoomSummary,
  sanitizeLocalKhatmaParts,
  fetchKhatmaState,
  fetchKhatmaRooms,
  createKhatmaRoomApi,
  restoreKhatmaRoomApi,
  claimJuzApi,
  completeJuzApi,
  releaseJuzApi,
  verifyAdminKeyApi,
  rotateAdminKeyApi,
  executeAdminActionApi,
} from '../data/khatmaApiService';
import { safeLocalStorage } from '../utils/safeStorage';
import { loadPersonalKhatmaPlan, PERSONAL_KHATMA_EVENT } from '../utils/personalKhatma';
import { getJuzLabel, useLanguage } from '../utils/i18n';
import { formatKhatmaSummaryText } from '../utils/phase5Helpers';
import { useFirebaseAuth } from '../components/FirebaseProvider';
import {
  CloudKhatmaRoomSummary,
  loadCloudKhatmaRoomDetail,
  loadCloudKhatmaRooms,
  saveKhatmaRoomToCloud,
  subscribeCloudKhatmaRooms,
} from '../data/firestoreCloudSync';
import {
  DEFAULT_JUZ_SURAS_EN,
  copyKhatmaText,
  extractAdminKeyInput,
  generateInitialParts,
} from '../utils/khatmaJuzData';

export type KhatmaConfirmActionType = 'withdraw' | 'admin-release' | 'reset-all' | 'delete-room';

export interface KhatmaConfirmModalConfig {
  isOpen: boolean;
  title: string;
  message: string;
  actionType: KhatmaConfirmActionType;
  targetJuz?: number;
}

export interface KhatmaWhatsAppModalConfig {
  isOpen: boolean;
  title: string;
  message: string;
  whatsAppUrl: string;
}

export interface CreatedKhatmaAdminInfo {
  roomId: string;
  adminKey: string;
  title: string;
}

export function useCollectiveKhatma() {
  const { lang, isEnglish, t } = useLanguage();

  const [khatmaSubTab, setKhatmaSubTab] = useState<'personal' | 'collective'>(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      if (params.get('khatma')) return 'collective';
    }
    return loadPersonalKhatmaPlan() ? 'personal' : 'collective';
  });

  useEffect(() => {
    const onPlanEvent = (e: Event) => {
      const custom = e as CustomEvent;
      if (custom.detail) {
        setKhatmaSubTab('personal');
      }
    };
    window.addEventListener(PERSONAL_KHATMA_EVENT, onPlanEvent);
    return () => window.removeEventListener(PERSONAL_KHATMA_EVENT, onPlanEvent);
  }, []);

  const [activeRoomId, setActiveRoomId] = useState<string>(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const r = params.get('khatma');
      if (r && /^[a-zA-Z0-9_-]{2,64}$/.test(r)) return r.toLowerCase();
    }
    return 'public';
  });
  const activeRoomIdRef = useRef<string>(activeRoomId);
  activeRoomIdRef.current = activeRoomId;

  const STORAGE_KEY = `bayan_collective_khatma_v2_${activeRoomId}`;
  const CLAIM_TOKENS_KEY = `bayan_khatma_claim_tokens_${activeRoomId}`;
  const ADMIN_KEY_STORAGE = `bayan_khatma_admin_key_${activeRoomId}`;

  const [roomsList, setRoomsList] = useState<KhatmaRoomSummary[]>([]);
  const [isPublicRoom, setIsPublicRoom] = useState<boolean>(activeRoomId === 'public');

  // Create private room modal
  const [isCreateRoomOpen, setIsCreateRoomOpen] = useState<boolean>(false);
  const [newRoomTitle, setNewRoomTitle] = useState<string>('');
  const [newRoomCreator, setNewRoomCreator] = useState<string>('');
  const [newRoomDays, setNewRoomDays] = useState<number>(7);
  const [newRoomSlug, setNewRoomSlug] = useState<string>('');
  const [createRoomError, setCreateRoomError] = useState<string | null>(null);
  const [isCreatingRoom, setIsCreatingRoom] = useState<boolean>(false);

  // Secret Admin Links created modal
  const [createdAdminInfo, setCreatedAdminInfo] = useState<CreatedKhatmaAdminInfo | null>(null);

  const [dedicationTitle, setDedicationTitle] = useState(
    'ختمة البر والصدقة الجارية لجميع موتى المسلمين'
  );
  const [creatorName, setCreatorName] = useState('فاعل خير');
  const [deadlineDays, setDeadlineDays] = useState<number>(3);
  const [isAdminMode, setIsAdminMode] = useState<boolean>(false);
  const [adminSessionKey, setAdminSessionKey] = useState<string>('');

  // Per-claim ownership tokens stored on claimer's browser
  const [claimTokens, setClaimTokens] = useState<Record<string, string>>(() =>
    safeLocalStorage.getJSON<Record<string, string>>(CLAIM_TOKENS_KEY, {})
  );

  // Sync & connection status
  const [isSyncing, setIsSyncing] = useState<boolean>(false);
  const [isOnline, setIsOnline] = useState<boolean>(true);
  const [roomLoadError, setRoomLoadError] = useState<string | null>(null);

  // Firebase Cloud Persistence for Khatma Rooms
  const {
    user: cloudUser,
    isSigningIn: isCloudSigningIn,
    authReady: isCloudAuthReady,
    signInWithGoogle,
    signOutUser,
  } = useFirebaseAuth();
  const [cloudRooms, setCloudRooms] = useState<CloudKhatmaRoomSummary[]>([]);
  const [isCloudSavingRoom, setIsCloudSavingRoom] = useState<boolean>(false);
  const [restoringCloudRoomId, setRestoringCloudRoomId] = useState<string | null>(null);

  // Admin Secret Key Unlock Modal
  const [isAdminUnlockOpen, setIsAdminUnlockOpen] = useState<boolean>(false);
  const [adminKeyInput, setAdminKeyInput] = useState<string>('');
  const [adminUnlockError, setAdminUnlockError] = useState<string | null>(null);

  const [copiedLink, setCopiedLink] = useState(false);
  const [filter, setFilter] = useState<'all' | 'available' | 'claimed' | 'completed'>('all');
  const [layoutMode, setLayoutMode] = useState<'grid' | 'list'>('grid');

  // Inline edit name (Admin only)
  const [editingJuz, setEditingJuz] = useState<number | null>(null);
  const [editingNameInput, setEditingNameInput] = useState<string>('');

  // Claim Modal
  const [claimModalJuz, setClaimModalJuz] = useState<number | null>(null);
  const [claimNameInput, setClaimNameInput] = useState<string>('');

  const [confirmModalConfig, setConfirmModalConfig] = useState<KhatmaConfirmModalConfig>({
    isOpen: false,
    title: '',
    message: '',
    actionType: 'withdraw',
  });

  const [isDedicationModalOpen, setIsDedicationModalOpen] = useState(false);
  const [tempTitleInput, setTempTitleInput] = useState(dedicationTitle);
  const [tempCreatorInput, setTempCreatorInput] = useState(creatorName);
  const [tempDeadlineInput, setTempDeadlineInput] = useState<number>(deadlineDays);

  const [whatsAppModalConfig, setWhatsAppModalConfig] = useState<KhatmaWhatsAppModalConfig>({
    isOpen: false,
    title: '',
    message: '',
    whatsAppUrl: '',
  });

  const [toastMessage, setToastMessage] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showToast = useCallback((text: string, type: 'ok' | 'err' = 'ok') => {
    setToastMessage({ type, text });
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToastMessage(null), 4000);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);

  const [parts, setParts] = useState<PartClaim[]>(() => {
    const fallback = generateInitialParts();
    const saved = safeLocalStorage.getItem(STORAGE_KEY);
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (parsed && typeof parsed === 'object' && Array.isArray(parsed.parts)) {
          return sanitizeLocalKhatmaParts(parsed.parts, fallback);
        }
      } catch {
        // fallback
      }
    }
    return fallback;
  });

  // Load claimTokens, reset cached room parts, & verify adminKey when switching rooms
  useEffect(() => {
    let cancelled = false;
    setClaimTokens(
      safeLocalStorage.getJSON<Record<string, string>>(`bayan_khatma_claim_tokens_${activeRoomId}`, {})
    );
    const savedAdminKey = safeLocalStorage.getItem(`bayan_khatma_admin_key_${activeRoomId}`) || '';

    const cachedRoom = safeLocalStorage.getJSON<{
      parts?: PartClaim[];
      dedicationTitle?: string;
      creatorName?: string;
      deadlineDays?: number;
    } | null>(`bayan_collective_khatma_v2_${activeRoomId}`, null);
    const fallbackParts = generateInitialParts();
    if (cachedRoom?.parts && Array.isArray(cachedRoom.parts)) {
      setParts(sanitizeLocalKhatmaParts(cachedRoom.parts, fallbackParts));
      if (typeof cachedRoom.dedicationTitle === 'string' && cachedRoom.dedicationTitle.trim()) {
        setDedicationTitle(cachedRoom.dedicationTitle);
      }
      if (typeof cachedRoom.creatorName === 'string' && cachedRoom.creatorName.trim()) {
        setCreatorName(cachedRoom.creatorName);
      }
      if (typeof cachedRoom.deadlineDays === 'number' && Number.isFinite(cachedRoom.deadlineDays)) {
        setDeadlineDays(cachedRoom.deadlineDays);
      }
    } else {
      setParts(fallbackParts);
    }

    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      const urlAdminKey = url.searchParams.get('adminKey');
      if (urlAdminKey && urlAdminKey.trim().length >= 8) {
        const cleanKey = urlAdminKey.trim();
        safeLocalStorage.setItem(`bayan_khatma_admin_key_${activeRoomId}`, cleanKey);
        url.searchParams.delete('adminKey');
        window.history.replaceState({}, '', url.toString());

        verifyAdminKeyApi(cleanKey, activeRoomId)
          .then((res) => {
            if (!cancelled && res.success && res.verified) {
              setAdminSessionKey(cleanKey);
              setIsAdminMode(true);
              showToast(
                t(
                  'تم تفعيل صلاحيات مشرف الغرفة عبر الرابط السري',
                  'Room admin permissions activated via secret link'
                )
              );
            }
          })
          .catch(() => {});
        return () => {
          cancelled = true;
        };
      }
    }

    setAdminSessionKey(savedAdminKey);
    if (savedAdminKey && savedAdminKey.trim().length >= 8) {
      verifyAdminKeyApi(savedAdminKey, activeRoomId)
        .then((res) => {
          if (!cancelled) {
            setIsAdminMode(Boolean(res.success && res.verified));
          }
        })
        .catch(() => {});
    } else {
      setIsAdminMode(false);
    }

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeRoomId]);

  const syncWithServer = useCallback(
    async (silent = true, targetRoom = activeRoomId) => {
      try {
        if (!silent) setIsSyncing(true);
        setRoomLoadError(null);
        const data = await fetchKhatmaState(targetRoom);
        if (targetRoom !== activeRoomIdRef.current) return;
        if (data.success && Array.isArray(data.parts)) {
          setParts(data.parts);
          setIsPublicRoom(Boolean(data.isPublic ?? targetRoom === 'public'));
          if (data.dedicationTitle) setDedicationTitle(data.dedicationTitle);
          if (data.creatorName) setCreatorName(data.creatorName);
          if (data.deadlineDays) setDeadlineDays(data.deadlineDays);
          setIsOnline(true);

          safeLocalStorage.setItem(
            `bayan_collective_khatma_v2_${targetRoom}`,
            JSON.stringify({
              parts: data.parts,
              dedicationTitle: data.dedicationTitle,
              creatorName: data.creatorName,
              deadlineDays: data.deadlineDays,
              updatedAt: data.updatedAt,
            })
          );
        }
      } catch (err) {
        if (targetRoom !== activeRoomIdRef.current) return;
        setIsOnline(false);
        if (!silent) {
          setRoomLoadError(
            err instanceof Error
              ? err.message
              : t('تعذر تحميل بيانات الغرفة', 'Unable to load room data')
          );
        }
      } finally {
        if (targetRoom === activeRoomIdRef.current) {
          setIsSyncing(false);
        }
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [activeRoomId]
  );

  // Load public rooms list once on mount & pause polling when tab is hidden
  useEffect(() => {
    fetchKhatmaRooms()
      .then((res) => {
        if (res.success && Array.isArray(res.rooms)) {
          setRoomsList(res.rooms);
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    syncWithServer(false, activeRoomId);

    const pollTimer = setInterval(() => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') {
        return;
      }
      syncWithServer(true, activeRoomId);
    }, 6000);

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        syncWithServer(true, activeRoomId);
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      clearInterval(pollTimer);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [activeRoomId, syncWithServer]);

  const handleSelectRoom = (nextRoomId: string) => {
    setActiveRoomId(nextRoomId);
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      url.searchParams.set('tab', 'khatma');
      if (nextRoomId === 'public') url.searchParams.delete('khatma');
      else url.searchParams.set('khatma', nextRoomId);
      url.searchParams.delete('adminKey');
      window.history.replaceState({}, '', url.toString());
    }
  };

  const handleCreateRoom = async () => {
    setCreateRoomError(null);
    setIsCreatingRoom(true);
    try {
      const res = await createKhatmaRoomApi({
        requestedSlug: newRoomSlug.trim() || undefined,
        dedicationTitle: newRoomTitle.trim(),
        creatorName: newRoomCreator.trim(),
        deadlineDays: newRoomDays,
      });
      if (!res.success || !res.roomId || !res.adminKey) {
        setCreateRoomError(
          res.error || t('تعذر إنشاء الختمة الخاصة', 'Unable to create private Khatma')
        );
        return;
      }

      safeLocalStorage.setItem(`bayan_khatma_admin_key_${res.roomId}`, res.adminKey);
      setIsCreateRoomOpen(false);
      setNewRoomTitle('');
      setNewRoomCreator('');
      setNewRoomSlug('');
      handleSelectRoom(res.roomId);
      setAdminSessionKey(res.adminKey);
      setIsAdminMode(true);
      setCreatedAdminInfo({
        roomId: res.roomId,
        adminKey: res.adminKey,
        title: res.dedicationTitle,
      });
    } catch {
      setCreateRoomError(
        t('تعذر الاتصال بالخادم لإنشاء الختمة', 'Could not reach server to create the Khatma')
      );
    } finally {
      setIsCreatingRoom(false);
    }
  };

  const completedCount = parts.filter((p) => p.isCompleted).length;
  const claimedCount = parts.filter((p) => p.claimedBy !== null).length;
  const progressPercent = Math.round((completedCount / 30) * 100);

  const handleConfirmClaim = async () => {
    if (!claimModalJuz) return;
    const targetJuz = claimModalJuz;
    const trimmed = claimNameInput.trim() || t('قارئ محب للخير', 'Kind Reader');
    setClaimModalJuz(null);

    try {
      const res = await claimJuzApi(targetJuz, trimmed, activeRoomId);
      if (res.success && res.parts) {
        setParts(res.parts);
        if (res.claimToken) {
          const updated = { ...claimTokens, [String(targetJuz)]: res.claimToken };
          setClaimTokens(updated);
          safeLocalStorage.setJSON(CLAIM_TOKENS_KEY, updated);
        }
        showToast(
          t(
            `حُجز الجزء ${targetJuz} باسم ${trimmed}`,
            `Juz ${targetJuz} reserved for ${trimmed}`
          )
        );
      } else {
        if (res.parts) setParts(res.parts);
        showToast(
          res.error || t(`تعذر حجز الجزء ${targetJuz}`, `Could not reserve Juz ${targetJuz}`),
          'err'
        );
      }
    } catch {
      showToast(
        t('تعذر الاتصال بالخادم لتسجيل الحجز', 'Could not connect to server to save reservation'),
        'err'
      );
    }
  };

  const handleToggleComplete = async (juzNumber: number) => {
    const previousParts = parts;
    const token = claimTokens[String(juzNumber)];
    const adminAuth = isAdminMode ? adminSessionKey : undefined;

    setParts((prev) =>
      prev.map((p) => (p.juzNumber === juzNumber ? { ...p, isCompleted: !p.isCompleted } : p))
    );

    try {
      const res = await completeJuzApi(juzNumber, activeRoomId, {
        claimToken: token,
        adminKey: adminAuth,
      });
      if (res.success && res.parts) {
        setParts(res.parts);
        const updatedPart = res.parts.find((p) => p.juzNumber === juzNumber);
        if (updatedPart?.isCompleted) {
          showToast(
            t(
              `هنيئاً لك! تم إتمام قراءة الجزء ${juzNumber}`,
              `MashaAllah! Completed reading Juz ${juzNumber}`
            )
          );
        }
      } else {
        setParts(res.parts || previousParts);
        showToast(
          res.error ||
            t('غير مصرح بتحديث حالة هذا الجزء', 'Not authorized to update this Juz'),
          'err'
        );
      }
    } catch {
      setParts(previousParts);
      showToast(
        t('تعذر الاتصال بالخادم لتحديث الجزء', 'Could not connect to server to update Juz'),
        'err'
      );
    }
  };

  const handleSaveEditName = async (juzNumber: number) => {
    const trimmed = editingNameInput.trim();
    if (!trimmed) return;
    const previousParts = parts;
    setEditingJuz(null);

    setParts((prev) =>
      prev.map((p) => (p.juzNumber === juzNumber ? { ...p, claimedBy: trimmed } : p))
    );

    try {
      const res = await executeAdminActionApi(
        adminSessionKey,
        'edit-name',
        { targetJuz: juzNumber, newName: trimmed },
        activeRoomId
      );
      if (res.success && res.parts) {
        setParts(res.parts);
        showToast(
          t(
            `تم تحديث اسم القارئ للجزء ${juzNumber} إلى: ${trimmed}`,
            `Updated Juz ${juzNumber} reader to: ${trimmed}`
          )
        );
      } else {
        setParts(res.parts || previousParts);
        showToast(
          res.error ||
            t('تعذر تعديل الاسم — تحقق من صلاحية المشرف', 'Could not update name — check admin key'),
          'err'
        );
      }
    } catch {
      setParts(previousParts);
      showToast(
        t('تعذر الاتصال بالخادم لتعديل الاسم', 'Could not connect to server to update name'),
        'err'
      );
    }
  };

  const handleOpenAdminToggle = async () => {
    if (isAdminMode) {
      setIsAdminMode(false);
      showToast(t('تم الخروج من وضع المشرف', 'Exited admin mode'));
      return;
    }

    if (adminSessionKey) {
      try {
        const res = await verifyAdminKeyApi(adminSessionKey, activeRoomId);
        if (res.success && res.verified) {
          setIsAdminMode(true);
          showToast(t('تم تفعيل وضع المشرف', 'Admin mode activated'));
          return;
        }
      } catch {
        // fall through to unlock dialog
      }
    }

    setAdminKeyInput('');
    setAdminUnlockError(null);
    setIsAdminUnlockOpen(true);
  };

  const handleVerifyAdminKey = async () => {
    const extracted = extractAdminKeyInput(adminKeyInput);
    if (!extracted) {
      setAdminUnlockError(
        t('يرجى لصق مفتاح أو رابط المشرف السري', 'Please paste the secret admin key or link')
      );
      return;
    }

    try {
      const res = await verifyAdminKeyApi(extracted, activeRoomId);
      if (res.success && res.verified) {
        safeLocalStorage.setItem(ADMIN_KEY_STORAGE, extracted);
        setAdminSessionKey(extracted);
        setIsAdminMode(true);
        setIsAdminUnlockOpen(false);
        setAdminUnlockError(null);
        showToast(t('تم التحقق وتفعيل صلاحيات المشرف', 'Verified and enabled admin permissions'));
      } else {
        setAdminUnlockError(
          res.error || t('مفتاح المشرف السري غير صحيح', 'Invalid secret admin key')
        );
      }
    } catch {
      setAdminUnlockError(
        t('تعذر الاتصال بالخادم للتحقق من المفتاح', 'Could not connect to server to verify key')
      );
    }
  };

  const handleRotateAdminKey = async () => {
    if (!adminSessionKey) return;
    try {
      const res = await rotateAdminKeyApi(adminSessionKey, activeRoomId);
      if (res.success && res.adminKey) {
        safeLocalStorage.setItem(ADMIN_KEY_STORAGE, res.adminKey);
        setAdminSessionKey(res.adminKey);
        setCreatedAdminInfo({
          roomId: activeRoomId,
          adminKey: res.adminKey,
          title: dedicationTitle,
        });
      } else {
        showToast(res.error || t('تعذر تجديد مفتاح المشرف', 'Could not rotate admin key'), 'err');
      }
    } catch {
      showToast(
        t('تعذر الاتصال بالخادم لتدوير المفتاح', 'Could not connect to server to rotate key'),
        'err'
      );
    }
  };

  const handleOpenConfirmModal = (
    actionType: KhatmaConfirmActionType,
    targetJuz?: number
  ) => {
    if (actionType === 'withdraw') {
      setConfirmModalConfig({
        isOpen: true,
        title: t('الاعتذار والانسحاب من القراءة', 'Release & Withdraw'),
        message: t(
          `هل ترغب في الاعتذار عن قراءة الجزء ${targetJuz}؟ سيتم إخلاء الجزء فوراً ليتمكن مشارك آخر من حجزه.`,
          `Release Juz ${targetJuz}? It will become immediately available for another participant to claim.`
        ),
        actionType,
        targetJuz,
      });
    } else if (actionType === 'admin-release') {
      setConfirmModalConfig({
        isOpen: true,
        title: t('إخلاء الجزء (إجراء المشرف)', 'Release Juz (Admin Action)'),
        message: t(
          `هل تريد تحرير الجزء ${targetJuz} وإعادة طرحه شاغراً للمشاركين؟`,
          `Make Juz ${targetJuz} available for participants again?`
        ),
        actionType,
        targetJuz,
      });
    } else if (actionType === 'delete-room') {
      setConfirmModalConfig({
        isOpen: true,
        title: t('حذف هذه الغرفة الخاصة نهائياً', 'Permanently Delete Private Room'),
        message: t(
          'سيتم حذف غرفة الختمة الخاصة وجميع بياناتها من الخادم نهائياً. هل أنت متأكد؟',
          'This private Khatma room and all its data will be permanently deleted. Are you sure?'
        ),
        actionType,
      });
    } else {
      setConfirmModalConfig({
        isOpen: true,
        title: t('إعادة ضبط وبدء ختمة جديدة', 'Reset & Start a New Khatma'),
        message: t(
          'سيتم تفريغ كافة حجوزات الأجزاء الـ 30 وإعادة الختمة إلى نقطة البداية لجميع المشاركين.',
          'All 30 Juz reservations will be cleared and the Khatma will reset to the start for everyone.'
        ),
        actionType,
      });
    }
  };

  const handleExecuteConfirm = async () => {
    const { actionType, targetJuz } = confirmModalConfig;
    setConfirmModalConfig((prev) => ({ ...prev, isOpen: false }));

    if (actionType === 'withdraw' && targetJuz) {
      const previousParts = parts;
      const token = claimTokens[String(targetJuz)];
      setParts((prev) =>
        prev.map((p) =>
          p.juzNumber === targetJuz
            ? { ...p, claimedBy: null, claimedAt: undefined, isCompleted: false }
            : p
        )
      );
      try {
        const res = await releaseJuzApi(targetJuz, activeRoomId, {
          claimToken: token,
          adminKey: isAdminMode ? adminSessionKey : undefined,
        });
        if (res.success && res.parts) {
          setParts(res.parts);
          const nextTokens = { ...claimTokens };
          delete nextTokens[String(targetJuz)];
          setClaimTokens(nextTokens);
          safeLocalStorage.setJSON(CLAIM_TOKENS_KEY, nextTokens);
          showToast(
            t(
              `تم إخلاء الجزء ${targetJuz} وإتاحته للجميع`,
              `Juz ${targetJuz} released and now available`
            )
          );
        } else {
          setParts(res.parts || previousParts);
          showToast(
            res.error ||
              t(
                'تفريغ الجزء متاح لصاحب الحجز أو المشرف فقط',
                'Only the claimer or room admin can release this Juz'
              ),
            'err'
          );
        }
      } catch {
        setParts(previousParts);
        showToast(
          t('تعذر الاتصال بالخادم لتحرير الجزء', 'Could not connect to server to release Juz'),
          'err'
        );
      }
    } else if (actionType === 'admin-release' && targetJuz) {
      try {
        const res = await executeAdminActionApi(
          adminSessionKey,
          'release-part',
          { targetJuz },
          activeRoomId
        );
        if (res.success && res.parts) {
          setParts(res.parts);
          showToast(
            t(`تم تحرير الجزء ${targetJuz} من قبل المشرف`, `Juz ${targetJuz} released by admin`)
          );
        } else {
          showToast(res.error || t('تعذر تحرير الجزء', 'Could not release Juz'), 'err');
        }
      } catch {
        showToast(
          t(
            'تعذر الاتصال بالخادم لتنفيذ إجراء المشرف',
            'Could not connect to server for admin action'
          ),
          'err'
        );
      }
    } else if (actionType === 'reset-all') {
      try {
        const res = await executeAdminActionApi(
          adminSessionKey,
          'reset-all',
          undefined,
          activeRoomId
        );
        if (res.success && res.parts) {
          setParts(res.parts);
          showToast(t('تمت إعادة ضبط الختمة وبدء دورة جديدة', 'Khatma reset for a new cycle'));
        } else {
          showToast(
            res.error ||
              t('تعذر إعادة الضبط، تحقق من صلاحية المشرف', 'Could not reset — check admin key'),
            'err'
          );
        }
      } catch {
        showToast(
          t('تعذر الاتصال بالخادم لإعادة الضبط', 'Could not connect to server to reset'),
          'err'
        );
      }
    } else if (actionType === 'delete-room') {
      try {
        const res = await executeAdminActionApi(
          adminSessionKey,
          'delete-room',
          undefined,
          activeRoomId
        );
        if (res.success && res.deleted) {
          safeLocalStorage.removeItem(ADMIN_KEY_STORAGE);
          safeLocalStorage.removeItem(CLAIM_TOKENS_KEY);
          showToast(t('تم حذف الغرفة الخاصة بنجاح', 'Private room deleted'));
          handleSelectRoom('public');
        } else {
          showToast(res.error || t('تعذر حذف الغرفة', 'Could not delete room'), 'err');
        }
      } catch {
        showToast(
          t('تعذر الاتصال بالخادم لحذف الغرفة', 'Could not connect to server to delete room'),
          'err'
        );
      }
    }
  };

  const getKhatmaShareUrl = () => {
    const base = `${window.location.origin}/?tab=khatma`;
    return activeRoomId === 'public' ? base : `${base}&khatma=${encodeURIComponent(activeRoomId)}`;
  };

  const getKhatmaAdminSecretUrl = (roomId: string, adminKey: string) =>
    `${window.location.origin}/?tab=khatma&khatma=${encodeURIComponent(roomId)}&adminKey=${encodeURIComponent(adminKey)}`;

  const displayDedicationTitle =
    isEnglish && dedicationTitle === 'ختمة البر والصدقة الجارية لجميع موتى المسلمين'
      ? 'Charitable Collective Khatma (Sadaqah Jariyah)'
      : dedicationTitle;

  const displayCreatorName = isEnglish && creatorName === 'فاعل خير' ? 'Well-Wisher' : creatorName;

  const handleOpenWhatsAppReminderModal = (part: PartClaim) => {
    const shareUrl = getKhatmaShareUrl();
    const juzTitle = getJuzLabel(part.juzNumber, lang);
    const surahsLabel = isEnglish
      ? DEFAULT_JUZ_SURAS_EN[part.juzNumber] || part.surahsCovered
      : part.surahsCovered;
    const msg = isEnglish
      ? `As-salamu alaykum 🌸\nFriendly reminder for your Wird in the Collective Khatma (${juzTitle}: ${surahsLabel}) dedicated to: "${displayDedicationTitle}".\n\nConfirm completion directly here:\n${shareUrl}`
      : `السلام عليكم ورحمة الله وبركاته 🌸\nنذكركم بوردكم في الختمة الجماعية (${part.juzName}: ${part.surahsCovered}) بنية: "${dedicationTitle}".\n\nيمكنكم تأكيد إتمام القراءة عبر الرابط المباشر:\n${shareUrl}`;
    setWhatsAppModalConfig({
      isOpen: true,
      title: t(`تذكير عبر واتساب — ${part.juzName}`, `WhatsApp Reminder — ${juzTitle}`),
      message: msg,
      whatsAppUrl: `https://api.whatsapp.com/send?text=${encodeURIComponent(msg)}`,
    });
  };

  const handleOpenWhatsAppBroadcastModal = () => {
    const remainingCount = 30 - claimedCount;
    const shareUrl = getKhatmaShareUrl();
    const msg = isEnglish
      ? `“And for this let the competitors compete.” (Qur'an 83:26) 📖\n\nJoin our Collective Khatma:\n"${displayDedicationTitle}"\n\nProgress: ${progressPercent}% (${completedCount} Juz completed) · ${remainingCount} Juz still available.\n\nDirect link:\n${shareUrl}`
      : `قال تعالى: ﴿وَفِي ذَٰلِكَ فَلْيَتَنَافَسِ الْمُتَنَافِسُونَ﴾ 📖\n\nندعوكم للمشاركة في الختمة الجماعية:\n"${dedicationTitle}"\n\nنسبة الإنجاز: ${progressPercent}% (${completedCount} أجزاء مكتملة) · متبقي ${remainingCount} جزءاً متاحاً.\n\nالرابط المباشر للختمة:\n${shareUrl}`;
    setWhatsAppModalConfig({
      isOpen: true,
      title: t('دعوة ومتابعة الختمة عبر واتساب', 'Invite & Share Khatma on WhatsApp'),
      message: msg,
      whatsAppUrl: `https://api.whatsapp.com/send?text=${encodeURIComponent(msg)}`,
    });
  };

  const handleCopyLink = async () => {
    const ok = await copyKhatmaText(getKhatmaShareUrl());
    if (ok) {
      setCopiedLink(true);
      showToast(t('تم نسخ رابط الغرفة المباشر', 'Room link copied'));
      setTimeout(() => setCopiedLink(false), 2500);
    }
  };

  const handleCopyJuzSummary = async () => {
    const summaryText = formatKhatmaSummaryText({
      dedicationTitle: displayDedicationTitle,
      parts,
      shareUrl: getKhatmaShareUrl(),
      lang,
    });
    const ok = await copyKhatmaText(summaryText);
    if (ok) {
      showToast(
        t('تم نسخ ملخص حالة الأجزاء الـ 30 للمشاركة', 'Copied formatted 30-Juz progress summary')
      );
    }
  };

  const handleOpenDedicationEditor = () => {
    setTempTitleInput(dedicationTitle);
    setTempCreatorInput(creatorName);
    setTempDeadlineInput(deadlineDays);
    setIsDedicationModalOpen(true);
  };

  const handleSaveDedication = async () => {
    const prevTitle = dedicationTitle;
    const prevCreator = creatorName;
    const prevDays = deadlineDays;
    const trimmedTitle = tempTitleInput.trim() || dedicationTitle;
    const trimmedCreator = tempCreatorInput.trim() || creatorName;
    const safeDays = Math.min(
      365,
      Math.max(1, Math.round(Number(tempDeadlineInput) || deadlineDays))
    );

    setDedicationTitle(trimmedTitle);
    setCreatorName(trimmedCreator);
    setDeadlineDays(safeDays);
    setIsDedicationModalOpen(false);

    try {
      const res = await executeAdminActionApi(
        adminSessionKey,
        'update-dedication',
        { dedicationTitle: trimmedTitle, creatorName: trimmedCreator, deadlineDays: safeDays },
        activeRoomId
      );
      if (res.success) {
        showToast(t('تم تحديث بيانات الختمة ومزامنتها', 'Khatma details updated and synced'));
      } else {
        setDedicationTitle(prevTitle);
        setCreatorName(prevCreator);
        setDeadlineDays(prevDays);
        showToast(res.error || t('تعذر حفظ التعديلات', 'Could not save changes'), 'err');
      }
    } catch {
      setDedicationTitle(prevTitle);
      setCreatorName(prevCreator);
      setDeadlineDays(prevDays);
      showToast(
        t('تعذر الاتصال بالخادم لحفظ التعديل', 'Could not connect to server to save changes'),
        'err'
      );
    }
  };

  useEffect(() => {
    if (!isCloudAuthReady || !cloudUser || !cloudUser.emailVerified) {
      setCloudRooms([]);
      return;
    }
    const unsubscribe = subscribeCloudKhatmaRooms(
      cloudUser.uid,
      (list) => setCloudRooms(list),
      () => {
        // Non-fatal offline fallback
      }
    );
    return () => unsubscribe();
  }, [isCloudAuthReady, cloudUser]);

  const handleSaveKhatmaRoomToCloud = async () => {
    if (!cloudUser) return;
    setIsCloudSavingRoom(true);
    try {
      await saveKhatmaRoomToCloud({
        ownerId: cloudUser.uid,
        roomId: activeRoomId,
        isPublic: isPublicRoom,
        dedicationTitle,
        creatorName,
        deadlineDays,
        parts,
      });
      const updated = await loadCloudKhatmaRooms(cloudUser.uid);
      setCloudRooms(updated);
      showToast(
        t(
          'تم حفظ نسخة الختمة والأجزاء في السحابة الدائمة بنجاح.',
          'Saved Khatma room and Juz progress to permanent cloud storage.'
        )
      );
    } catch {
      showToast(
        t(
          'تعذر حفظ الختمة في السحابة حالياً؛ تأكد من توثيق الحساب.',
          'Could not save Khatma room to cloud right now.'
        ),
        'err'
      );
    } finally {
      setIsCloudSavingRoom(false);
    }
  };

  const handleOpenCloudKhatmaRoom = async (cr: CloudKhatmaRoomSummary) => {
    if (restoringCloudRoomId) return;
    setRestoringCloudRoomId(cr.roomId);
    try {
      const existing = await fetchKhatmaState(cr.roomId);
      if (existing.success && existing.parts) {
        handleSelectRoom(cr.roomId);
        return;
      }

      const detail = await loadCloudKhatmaRoomDetail(cr.roomId);
      if (!detail) {
        showToast(
          t('تعذر العثور على تفاصيل هذه الختمة في السحابة.', 'Could not find room details in cloud.'),
          'err'
        );
        return;
      }

      if (detail.roomId === 'public') {
        handleSelectRoom('public');
        return;
      }

      const restored = await restoreKhatmaRoomApi({
        roomId: detail.roomId,
        dedicationTitle: detail.dedicationTitle,
        creatorName: detail.creatorName,
        deadlineDays: detail.deadlineDays,
        parts: detail.parts,
      });

      if (restored.success && restored.roomId) {
        if (restored.adminKey) {
          safeLocalStorage.setItem(`bayan_khatma_admin_key_${restored.roomId}`, restored.adminKey);
          setAdminSessionKey(restored.adminKey);
          setIsAdminMode(true);
        }
        handleSelectRoom(restored.roomId);
        showToast(
          t(
            `تمت استعادة ختمة «${detail.dedicationTitle}» من السحابة وتشغيلها بنجاح.`,
            `Restored "${detail.dedicationTitle}" from cloud storage.`
          )
        );
      } else {
        handleSelectRoom(cr.roomId);
      }
    } catch {
      showToast(
        t(
          'تعذر فتح أو استعادة الختمة من السحابة حالياً.',
          'Could not open or restore Khatma room from cloud.'
        ),
        'err'
      );
    } finally {
      setRestoringCloudRoomId(null);
    }
  };

  const filteredParts = parts.filter((p) => {
    if (filter === 'available') return p.claimedBy === null;
    if (filter === 'claimed') return p.claimedBy !== null && !p.isCompleted;
    if (filter === 'completed') return p.isCompleted;
    return true;
  });

  return {
    khatmaSubTab,
    setKhatmaSubTab,
    activeRoomId,
    roomsList,
    isPublicRoom,
    parts,
    filteredParts,
    completedCount,
    claimedCount,
    progressPercent,
    dedicationTitle,
    displayDedicationTitle,
    displayCreatorName,
    deadlineDays,
    isAdminMode,
    claimTokens,
    isSyncing,
    isOnline,
    roomLoadError,
    copiedLink,
    filter,
    setFilter,
    layoutMode,
    setLayoutMode,
    toastMessage,
    showToast,

    // Cloud backup
    cloudUser,
    isCloudSigningIn,
    signInWithGoogle,
    signOutUser,
    cloudRooms,
    isCloudSavingRoom,
    restoringCloudRoomId,
    handleSaveKhatmaRoomToCloud,
    handleOpenCloudKhatmaRoom,

    // Inline edit
    editingJuz,
    setEditingJuz,
    editingNameInput,
    setEditingNameInput,
    handleSaveEditName,

    // Create room modal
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
    setCreateRoomError,
    isCreatingRoom,
    handleCreateRoom,

    // Created admin info modal
    createdAdminInfo,
    setCreatedAdminInfo,

    // Admin unlock modal
    isAdminUnlockOpen,
    setIsAdminUnlockOpen,
    adminKeyInput,
    setAdminKeyInput,
    adminUnlockError,
    setAdminUnlockError,
    handleOpenAdminToggle,
    handleVerifyAdminKey,
    handleRotateAdminKey,

    // Claim modal
    claimModalJuz,
    setClaimModalJuz,
    claimNameInput,
    setClaimNameInput,
    handleConfirmClaim,

    // Confirm modal
    confirmModalConfig,
    setConfirmModalConfig,
    handleOpenConfirmModal,
    handleExecuteConfirm,

    // Dedication modal
    isDedicationModalOpen,
    setIsDedicationModalOpen,
    tempTitleInput,
    setTempTitleInput,
    tempCreatorInput,
    setTempCreatorInput,
    tempDeadlineInput,
    setTempDeadlineInput,
    handleOpenDedicationEditor,
    handleSaveDedication,

    // WhatsApp modal
    whatsAppModalConfig,
    setWhatsAppModalConfig,
    handleOpenWhatsAppReminderModal,
    handleOpenWhatsAppBroadcastModal,

    // Actions & helpers
    handleSelectRoom,
    handleToggleComplete,
    handleCopyLink,
    handleCopyJuzSummary,
    getKhatmaShareUrl,
    getKhatmaAdminSecretUrl,
  };
}
