import { describe, expect, it, vi } from 'vitest';
import {
  buildAriaTabAttributes,
  buildTabButtonId,
  buildTabPanelId,
  FOCUS_RING_GOLD_CLASS,
  isTouchTargetCompliant,
  JOURNAL_TABS,
  KIDS_INBOX_TABS,
  KIDS_SUPERVISOR_TABS,
  MIN_TOUCH_TARGET_PX,
  QUICK_JUMP_TABS,
  RUQYAH_VIEW_TABS,
} from '../utils/phase11Helpers';
import { handleTabListKeyNavigation } from '../utils/phase9Helpers';

describe('phase11Helpers', () => {
  it('defines Phase 11 tablist constants and accessible focus token', () => {
    expect(QUICK_JUMP_TABS).toEqual(['page', 'juz']);
    expect(JOURNAL_TABS).toEqual(['notes', 'bookmarks']);
    expect(KIDS_SUPERVISOR_TABS).toEqual(['local', 'remote']);
    expect(KIDS_INBOX_TABS).toEqual(['pending', 'all']);
    expect(RUQYAH_VIEW_TABS).toEqual(['items', 'etiquette']);
    expect(MIN_TOUCH_TARGET_PX).toBe(40);
    expect(FOCUS_RING_GOLD_CLASS).toContain('focus-visible:ring-2');
    expect(FOCUS_RING_GOLD_CLASS).toContain('focus-visible:ring-[#D9B45A]');
  });

  it('builds paired WAI-ARIA tab and tabpanel IDs and attributes cleanly', () => {
    expect(buildTabButtonId('journal', 'notes')).toBe('journal-tab-notes');
    expect(buildTabPanelId('journal', 'notes')).toBe('journal-panel-notes');
    expect(buildTabPanelId('kids-inbox')).toBe('kids-inbox-panel');

    const activeAttrs = buildAriaTabAttributes('kids-sup', 'local', true);
    expect(activeAttrs).toEqual({
      id: 'kids-sup-tab-local',
      role: 'tab',
      'aria-selected': true,
      'aria-controls': 'kids-sup-panel-local',
      tabIndex: 0,
    });

    const inactiveSharedAttrs = buildAriaTabAttributes('kids-inbox', 'all', false, 'kids-inbox-panel');
    expect(inactiveSharedAttrs).toEqual({
      id: 'kids-inbox-tab-all',
      role: 'tab',
      'aria-selected': false,
      'aria-controls': 'kids-inbox-panel',
      tabIndex: -1,
    });
  });

  it('enforces the >= 40px touch hitbox floor reliably', () => {
    expect(isTouchTargetCompliant(40, 40)).toBe(true);
    expect(isTouchTargetCompliant(44, 42)).toBe(true);
    expect(isTouchTargetCompliant(38, 40)).toBe(false);
    expect(isTouchTargetCompliant(40, 36)).toBe(false);
    expect(isTouchTargetCompliant(NaN, 40)).toBe(false);
    expect(isTouchTargetCompliant(40, Infinity)).toBe(false);
  });

  it('navigates Quick Jump, Journal, and Kids tablists cleanly in RTL and LTR', () => {
    const quickRefs = {
      page: { focus: vi.fn() } as unknown as HTMLButtonElement,
      juz: { focus: vi.fn() } as unknown as HTMLButtonElement,
    };
    const onSelectQuick = vi.fn();
    expect(handleTabListKeyNavigation(0, 'ArrowLeft', QUICK_JUMP_TABS, true, onSelectQuick, quickRefs)).toBe(true);
    expect(onSelectQuick).toHaveBeenLastCalledWith('juz');
    expect(quickRefs.juz.focus).toHaveBeenCalledTimes(1);

    const journalRefs = {
      notes: { focus: vi.fn() } as unknown as HTMLButtonElement,
      bookmarks: { focus: vi.fn() } as unknown as HTMLButtonElement,
    };
    const onSelectJournal = vi.fn();
    expect(handleTabListKeyNavigation(1, 'Home', JOURNAL_TABS, false, onSelectJournal, journalRefs)).toBe(true);
    expect(onSelectJournal).toHaveBeenLastCalledWith('notes');
    expect(journalRefs.notes.focus).toHaveBeenCalledTimes(1);

    const kidsInboxRefs = {
      pending: { focus: vi.fn() } as unknown as HTMLButtonElement,
      all: { focus: vi.fn() } as unknown as HTMLButtonElement,
    };
    const onSelectInbox = vi.fn();
    expect(handleTabListKeyNavigation(0, 'End', KIDS_INBOX_TABS, true, onSelectInbox, kidsInboxRefs)).toBe(true);
    expect(onSelectInbox).toHaveBeenLastCalledWith('all');
    expect(kidsInboxRefs.all.focus).toHaveBeenCalledTimes(1);
  });
});
