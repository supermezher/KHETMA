import { describe, expect, it } from 'vitest';
import {
  ONBOARDING_COMPLETED_KEY,
  hasDeepLinkQueryParams,
  shouldShowFirstRunOnboarding,
} from '../utils/onboarding';

function makeStore(initial: Record<string, string> = {}) {
  const map = new Map(Object.entries(initial));
  return (key: string) => map.get(key) ?? null;
}

describe('onboarding startup guards', () => {
  it('shows onboarding for a clean first-time visit without deep links', () => {
    expect(
      shouldShowFirstRunOnboarding({
        search: '',
        getItem: makeStore({}),
      })
    ).toBe(true);
  });

  it('ignores empty placeholder localStorage values for new visitors', () => {
    expect(
      shouldShowFirstRunOnboarding({
        search: '',
        getItem: makeStore({
          bayan_journal_notes: '[]',
          bayan_personal_khatma: 'null',
        }),
      })
    ).toBe(true);
  });

  it('suppresses onboarding for QR circle invites and other deep links', () => {
    expect(hasDeepLinkQueryParams('?tab=kids&circle=482910')).toBe(true);
    expect(hasDeepLinkQueryParams('?room=abc')).toBe(true);
    expect(hasDeepLinkQueryParams('?surah=18&ayah=1')).toBe(true);
    expect(hasDeepLinkQueryParams('?utm_source=test')).toBe(false);

    expect(
      shouldShowFirstRunOnboarding({
        search: '?tab=kids&circle=482910',
        getItem: makeStore({}),
      })
    ).toBe(false);
  });

  it('suppresses onboarding once completed or when returning user already has saved data', () => {
    expect(
      shouldShowFirstRunOnboarding({
        search: '',
        getItem: makeStore({
          [ONBOARDING_COMPLETED_KEY]: JSON.stringify({ version: 1, completedAt: '2026-01-01' }),
        }),
      })
    ).toBe(false);

    expect(
      shouldShowFirstRunOnboarding({
        search: '',
        getItem: makeStore({
          bayan_kids_hifz_v1: JSON.stringify({ profiles: [{ id: 'p1' }] }),
        }),
      })
    ).toBe(false);

    expect(
      shouldShowFirstRunOnboarding({
        search: '',
        getItem: makeStore({
          bayan_khatma_plan: JSON.stringify({ targetDays: 30 }),
        }),
      })
    ).toBe(false);

    expect(
      shouldShowFirstRunOnboarding({
        search: '',
        getItem: makeStore({
          bayan_memorization_srs_v2: JSON.stringify({ '1:1': { status: 'mastered' } }),
        }),
      })
    ).toBe(false);

    expect(
      shouldShowFirstRunOnboarding({
        search: '',
        getItem: makeStore({
          bayan_journal_notes: JSON.stringify([{ id: 'n1', text: 'تأمل' }]),
        }),
      })
    ).toBe(false);
  });
});
