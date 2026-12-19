import { safeLocalStorage } from '../utils/safeStorage';

export type KidsPushClientRole = 'supervisor' | 'kid';

const PUSH_STATE_KEY = 'bayan_kids_push_state_v1';

interface SavedPushEntry {
  endpoint: string;
  enabledAt: string;
}

function makeStateKey(circleCode: string, role: KidsPushClientRole, kidId?: string): string {
  return role === 'supervisor'
    ? `${circleCode}:supervisor`
    : `${circleCode}:kid:${kidId || 'default'}`;
}

export function isWebPushSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    'serviceWorker' in navigator &&
    'PushManager' in window &&
    'Notification' in window
  );
}

export function getSavedCirclePushEndpoint(
  circleCode: string,
  role: KidsPushClientRole,
  kidId?: string
): string | null {
  const map = safeLocalStorage.getJSON<Record<string, SavedPushEntry>>(PUSH_STATE_KEY, {});
  const entry = map?.[makeStateKey(circleCode, role, kidId)];
  return entry && typeof entry.endpoint === 'string' && entry.endpoint.trim()
    ? entry.endpoint.trim()
    : null;
}

function saveCirclePushEndpoint(
  circleCode: string,
  role: KidsPushClientRole,
  endpoint: string | null,
  kidId?: string
): void {
  const map = safeLocalStorage.getJSON<Record<string, SavedPushEntry>>(PUSH_STATE_KEY, {});
  const key = makeStateKey(circleCode, role, kidId);
  const next = { ...map };
  if (!endpoint) {
    delete next[key];
  } else {
    next[key] = { endpoint, enabledAt: new Date().toISOString() };
  }
  safeLocalStorage.setJSON(PUSH_STATE_KEY, next);
}

function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const buffer = new ArrayBuffer(rawData.length);
  const outputArray = new Uint8Array(buffer);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

async function ensureServiceWorkerRegistration(): Promise<ServiceWorkerRegistration> {
  const existing = await navigator.serviceWorker.getRegistration();
  if (existing && existing.active) {
    return existing;
  }
  if (existing) {
    return navigator.serviceWorker.ready;
  }
  await navigator.serviceWorker.register('/push-sw.js', { scope: '/' });
  return navigator.serviceWorker.ready;
}

export async function subscribeCirclePush(params: {
  circleCode: string;
  role: KidsPushClientRole;
  adminKey?: string;
  kidId?: string;
  kidToken?: string;
}): Promise<{ ok: true; endpoint: string } | { ok: false; error: string }> {
  if (!isWebPushSupported()) {
    return {
      ok: false,
      error: 'متصفحك الحالي لا يدعم إشعارات الخلفية. يمكنك تفعيل التنبيهات عند تثبيت التطبيق.',
    };
  }

  let permission = Notification.permission;
  if (permission === 'default') {
    permission = await Notification.requestPermission();
  }
  if (permission !== 'granted') {
    return {
      ok: false,
      error: 'يرجى السماح بالإشعارات من إعدادات المتصفح لتلقي تنبيهات الحلقة.',
    };
  }

  try {
    const keyRes = await fetch('/api/kids-circle/push/vapid-public-key');
    const keyData = (await keyRes.json()) as { success?: boolean; publicKey?: string };
    if (!keyRes.ok || !keyData.publicKey) {
      return { ok: false, error: 'تعذر تجهيز مفتاح الإشعارات من الخادم.' };
    }

    const registration = await ensureServiceWorkerRegistration();
    let subscription = await registration.pushManager.getSubscription();
    if (!subscription) {
      subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(keyData.publicKey),
      });
    }

    const subJson = subscription.toJSON();
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (params.role === 'supervisor' && params.adminKey) {
      headers['x-admin-key'] = params.adminKey;
    } else if (params.role === 'kid' && params.kidToken) {
      headers['x-kid-token'] = params.kidToken;
    }

    const res = await fetch(
      `/api/kids-circle/${encodeURIComponent(params.circleCode)}/push/subscribe`,
      {
        method: 'POST',
        headers,
        body: JSON.stringify({
          role: params.role,
          kidId: params.kidId,
          subscription: subJson,
        }),
      }
    );
    const data = (await res.json()) as { success?: boolean; error?: string };
    if (!res.ok || data.success === false) {
      return { ok: false, error: data.error || 'تعذر حفظ اشتراك الإشعارات على الخادم.' };
    }

    saveCirclePushEndpoint(params.circleCode, params.role, subscription.endpoint, params.kidId);
    return { ok: true, endpoint: subscription.endpoint };
  } catch {
    return { ok: false, error: 'تعذر تفعيل إشعارات الخلفية الآن؛ حاول مرة أخرى.' };
  }
}

export async function unsubscribeCirclePush(params: {
  circleCode: string;
  role: KidsPushClientRole;
  adminKey?: string;
  kidId?: string;
  kidToken?: string;
}): Promise<{ ok: true } | { ok: false; error: string }> {
  const savedEndpoint = getSavedCirclePushEndpoint(params.circleCode, params.role, params.kidId);
  try {
    let endpoint = savedEndpoint;
    if (isWebPushSupported()) {
      const reg = await navigator.serviceWorker.getRegistration();
      const sub = reg ? await reg.pushManager.getSubscription() : null;
      if (sub) {
        endpoint = endpoint || sub.endpoint;
      }
    }

    if (endpoint) {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (params.role === 'supervisor' && params.adminKey) {
        headers['x-admin-key'] = params.adminKey;
      } else if (params.role === 'kid' && params.kidToken) {
        headers['x-kid-token'] = params.kidToken;
      }

      await fetch(
        `/api/kids-circle/${encodeURIComponent(params.circleCode)}/push/unsubscribe`,
        {
          method: 'POST',
          headers,
          body: JSON.stringify({
            role: params.role,
            kidId: params.kidId,
            endpoint,
          }),
        }
      );
    }

    saveCirclePushEndpoint(params.circleCode, params.role, null, params.kidId);
    return { ok: true };
  } catch {
    saveCirclePushEndpoint(params.circleCode, params.role, null, params.kidId);
    return { ok: false, error: 'تعذر إلغاء الاشتراك من الخادم حالياً.' };
  }
}
