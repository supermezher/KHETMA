import { safeLocalStorage } from './safeStorage';

export const PARENT_AUDIO_CONSENT_KEY = 'bayan_parent_audio_consent_v1';
const CONSENT_VERSION = 1;

export interface ParentAudioConsentRecord {
  version: number;
  granted: boolean;
  grantedAt: string;
}

const SECRET_KEYS_TO_OMIT = new Set([
  'bayan_kids_supervisor_keys_v1',
]);

function redactSecretsDeep(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map(redactSecretsDeep);
  }
  if (!value || typeof value !== 'object') {
    return value;
  }
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
    if (k === 'adminKey' || k === 'kidToken') {
      out[k] = '[REDACTED]';
    } else {
      out[k] = redactSecretsDeep(v);
    }
  }
  return out;
}

export function getParentAudioConsentRecord(): ParentAudioConsentRecord | null {
  const raw = safeLocalStorage.getJSON<Partial<ParentAudioConsentRecord> | null>(
    PARENT_AUDIO_CONSENT_KEY,
    null
  );
  if (
    !raw ||
    raw.granted !== true ||
    raw.version !== CONSENT_VERSION ||
    typeof raw.grantedAt !== 'string' ||
    !raw.grantedAt.trim()
  ) {
    return null;
  }
  return {
    version: CONSENT_VERSION,
    granted: true,
    grantedAt: raw.grantedAt,
  };
}

export function hasParentAudioConsent(): boolean {
  return getParentAudioConsentRecord() !== null;
}

export function grantParentAudioConsent(): ParentAudioConsentRecord {
  const record: ParentAudioConsentRecord = {
    version: CONSENT_VERSION,
    granted: true,
    grantedAt: new Date().toISOString(),
  };
  safeLocalStorage.setJSON(PARENT_AUDIO_CONSENT_KEY, record);
  return record;
}

export function revokeParentAudioConsent(): void {
  safeLocalStorage.removeItem(PARENT_AUDIO_CONSENT_KEY);
}

export function collectBayanLocalStorageSnapshot(): {
  exportedAt: string;
  app: string;
  entriesCount: number;
  redactedKeys: string[];
  data: Record<string, unknown>;
} {
  const data: Record<string, unknown> = {};
  const redactedKeys: string[] = [];

  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      const keys: string[] = [];
      for (let i = 0; i < window.localStorage.length; i += 1) {
        const key = window.localStorage.key(i);
        if (key && key.startsWith('bayan_')) {
          keys.push(key);
        }
      }
      keys.sort();
      for (const key of keys) {
        if (SECRET_KEYS_TO_OMIT.has(key)) {
          redactedKeys.push(key);
          continue;
        }
        const raw = window.localStorage.getItem(key);
        if (raw === null) continue;
        try {
          data[key] = redactSecretsDeep(JSON.parse(raw));
        } catch {
          data[key] = raw;
        }
      }
    } catch {
      // Ignore storage enumeration failures in restricted environments
    }
  }

  return {
    exportedAt: new Date().toISOString(),
    app: 'Bayan Quran',
    entriesCount: Object.keys(data).length,
    redactedKeys,
    data,
  };
}

export function exportAllLocalUserDataJson(): { filename: string; entriesCount: number } {
  const snapshot = collectBayanLocalStorageSnapshot();
  const dateTag = snapshot.exportedAt.slice(0, 10);
  const filename = `bayan-privacy-export-${dateTag}.json`;

  if (typeof document !== 'undefined' && typeof URL !== 'undefined') {
    const blob = new Blob([JSON.stringify(snapshot, null, 2)], {
      type: 'application/json;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  return { filename, entriesCount: snapshot.entriesCount };
}

export function clearAllLocalBayanData(): number {
  let removedCount = 0;
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      const toRemove: string[] = [];
      for (let i = 0; i < window.localStorage.length; i += 1) {
        const key = window.localStorage.key(i);
        if (key && key.startsWith('bayan_')) {
          toRemove.push(key);
        }
      }
      for (const key of toRemove) {
        window.localStorage.removeItem(key);
        removedCount += 1;
      }
    } catch {
      // Ignore restricted storage errors
    }
  }
  return removedCount;
}
