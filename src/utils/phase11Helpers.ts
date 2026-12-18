export const MIN_TOUCH_TARGET_PX = 40;

export const QUICK_JUMP_TABS = ['page', 'juz'] as const;
export const JOURNAL_TABS = ['notes', 'bookmarks'] as const;
export const KIDS_SUPERVISOR_TABS = ['local', 'remote'] as const;
export const KIDS_INBOX_TABS = ['pending', 'all'] as const;
export const RUQYAH_VIEW_TABS = ['items', 'etiquette'] as const;

export const FOCUS_RING_GOLD_CLASS =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]';

/**
 * Builds deterministic WAI-ARIA tab button and tabpanel IDs so `aria-controls` and `aria-labelledby` stay paired.
 */
export function buildTabButtonId(prefix: string, tabId: string): string {
  const cleanPrefix = prefix.trim().replace(/[^a-zA-Z0-9_-]+/g, '-');
  const cleanTab = tabId.trim().replace(/[^a-zA-Z0-9_-]+/g, '-');
  return `${cleanPrefix}-tab-${cleanTab}`;
}

export function buildTabPanelId(prefix: string, tabId?: string): string {
  const cleanPrefix = prefix.trim().replace(/[^a-zA-Z0-9_-]+/g, '-');
  if (!tabId) return `${cleanPrefix}-panel`;
  const cleanTab = tabId.trim().replace(/[^a-zA-Z0-9_-]+/g, '-');
  return `${cleanPrefix}-panel-${cleanTab}`;
}

/**
 * Validates whether a rendered control meets the Phase 11 >= 40px touch target floor.
 */
export function isTouchTargetCompliant(widthPx: number, heightPx: number): boolean {
  if (!Number.isFinite(widthPx) || !Number.isFinite(heightPx)) return false;
  return widthPx >= MIN_TOUCH_TARGET_PX && heightPx >= MIN_TOUCH_TARGET_PX;
}

/**
 * Computes standardized WAI-ARIA tab props (`id`, `role`, `aria-selected`, `aria-controls`, `tabIndex`).
 */
export function buildAriaTabAttributes(
  prefix: string,
  tabId: string,
  isSelected: boolean,
  sharedPanelId?: string
): {
  id: string;
  role: 'tab';
  'aria-selected': boolean;
  'aria-controls': string;
  tabIndex: 0 | -1;
} {
  return {
    id: buildTabButtonId(prefix, tabId),
    role: 'tab',
    'aria-selected': isSelected,
    'aria-controls': sharedPanelId ?? buildTabPanelId(prefix, tabId),
    tabIndex: isSelected ? 0 : -1,
  };
}
