import { safeLocalStorage } from './safeStorage';
import type { ActiveView } from '../components/app/navigationTypes';

export const ONBOARDING_COMPLETED_KEY = 'bayan_onboarding_completed_v1';

export type OnboardingGoal = Extract<ActiveView, 'mushaf' | 'memorization' | 'kids' | 'khatma'>;

export interface OnboardingStateRecord {
  version: 1;
  completedAt: string;
  goal?: OnboardingGoal;
  skipped?: boolean;
}

const DEEP_LINK_PARAMS = ['tab', 'view', 'circle', 'room', 'surah', 'ayah', 'adminKey', 'khatma'];

const EXISTING_USER_KEYS = [
  'bayan_kids_hifz_v1',
  'bayan_kids_supervisor_circle_v1',
  'bayan_khatma_plan',
  'bayan_memorization_srs_v2',
  'bayan_faith_analytics_v2',
  'bayan_journal_notes',
];

function hasNonTrivialSavedValue(raw: string | null): boolean {
  if (!raw) return false;
  const trimmed = raw.trim();
  if (!trimmed || trimmed === 'null' || trimmed === '[]' || trimmed === '{}') {
    return false;
  }
  return true;
}

export function hasDeepLinkQueryParams(search: string): boolean {
  if (!search || search.length <= 1) return false;
  try {
    const params = new URLSearchParams(search);
    return DEEP_LINK_PARAMS.some((key) => {
      const val = params.get(key);
      return Boolean(val && val.trim());
    });
  } catch {
    return false;
  }
}

export function shouldShowFirstRunOnboarding(options?: {
  search?: string;
  getItem?: (key: string) => string | null;
}): boolean {
  const search =
    options?.search ?? (typeof window !== 'undefined' ? window.location.search : '');
  if (hasDeepLinkQueryParams(search)) {
    return false;
  }

  const readItem =
    options?.getItem ??
    ((key: string) => {
      try {
        return typeof window !== 'undefined' && window.localStorage
          ? window.localStorage.getItem(key)
          : null;
      } catch {
        return null;
      }
    });

  if (hasNonTrivialSavedValue(readItem(ONBOARDING_COMPLETED_KEY))) {
    return false;
  }

  if (EXISTING_USER_KEYS.some((key) => hasNonTrivialSavedValue(readItem(key)))) {
    return false;
  }

  return true;
}

export function markOnboardingCompleted(params?: {
  goal?: OnboardingGoal;
  skipped?: boolean;
}): OnboardingStateRecord {
  const record: OnboardingStateRecord = {
    version: 1,
    completedAt: new Date().toISOString(),
    ...(params?.goal ? { goal: params.goal } : {}),
    ...(params?.skipped ? { skipped: true } : {}),
  };
  safeLocalStorage.setJSON(ONBOARDING_COMPLETED_KEY, record);
  return record;
}
