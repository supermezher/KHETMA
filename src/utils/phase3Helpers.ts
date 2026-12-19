import { useEffect, useRef, RefObject } from 'react';
import { normalizeArabicText } from './arabicNormalize';

export type RiwayahWordDiffKind = 'same' | 'harakat' | 'variant';

export interface ComparedRiwayahToken {
  word: string;
  diff: RiwayahWordDiffKind;
}

const INVISIBLE_MARKS_RE = /[\uFEFF\u200C-\u200F\u0640]/g;

/**
 * Compares an Ayah written in a second Riwayah against the base reading and
 * classifies each word as identical, diacritic/harakat-only difference, or
 * lexical/rasm variant so students of Qira'at can spot differences at a glance.
 */
export function alignWordDifferences(
  baseText: string,
  compareText: string
): ComparedRiwayahToken[] {
  const cleanCompareWords = compareText.trim().split(/\s+/).filter(Boolean);
  if (cleanCompareWords.length === 0) return [];

  const cleanBaseWords = baseText.trim().split(/\s+/).filter(Boolean);
  const exactBaseSet = new Set(cleanBaseWords.map((w) => w.replace(INVISIBLE_MARKS_RE, '')));
  const normBaseSet = new Set(cleanBaseWords.map((w) => normalizeArabicText(w)));

  return cleanCompareWords.map((word, idx) => {
    const strippedWord = word.replace(INVISIBLE_MARKS_RE, '');
    const baseAtPos = cleanBaseWords[idx]?.replace(INVISIBLE_MARKS_RE, '');

    if (strippedWord === baseAtPos || exactBaseSet.has(strippedWord)) {
      return { word, diff: 'same' };
    }

    const normWord = normalizeArabicText(word);
    const normAtPos = baseAtPos ? normalizeArabicText(baseAtPos) : '';

    if (normWord && (normWord === normAtPos || normBaseSet.has(normWord))) {
      return { word, diff: 'harakat' };
    }

    return { word, diff: 'variant' };
  });
}

export type ReaderShortcutAction =
  | 'toggle-audio'
  | 'toggle-fullscreen'
  | 'open-shortcuts'
  | 'next'
  | 'prev'
  | 'close-overlay'
  | null;

export interface ReaderShortcutContext {
  key: string;
  ctrlKey?: boolean;
  metaKey?: boolean;
  altKey?: boolean;
  dir: 'rtl' | 'ltr';
  isFormFieldFocused: boolean;
  hasExternalDialogOpen: boolean;
  hasLocalOverlayOpen: boolean;
}

/**
 * Resolves global keyboard shortcuts for the Mus'haf reader safely without
 * hijacking typing in forms or modal dialogs.
 */
export function resolveReaderShortcutAction(ctx: ReaderShortcutContext): ReaderShortcutAction {
  if (ctx.ctrlKey || ctx.metaKey || ctx.altKey) return null;
  if (ctx.isFormFieldFocused || ctx.hasExternalDialogOpen) return null;

  if (ctx.key === 'Escape') {
    return ctx.hasLocalOverlayOpen ? 'close-overlay' : null;
  }

  if (ctx.hasLocalOverlayOpen) return null;

  if (ctx.key === '?') {
    return 'open-shortcuts';
  }
  if (ctx.key === ' ' || ctx.key === 'Spacebar') {
    return 'toggle-audio';
  }
  if (ctx.key === 'f' || ctx.key === 'F') {
    return 'toggle-fullscreen';
  }
  if (ctx.key === 'ArrowRight') {
    return ctx.dir === 'rtl' ? 'prev' : 'next';
  }
  if (ctx.key === 'ArrowLeft') {
    return ctx.dir === 'rtl' ? 'next' : 'prev';
  }

  return null;
}

const FOCUSABLE_SELECTOR = [
  'a[href]',
  'button:not([disabled])',
  'input:not([disabled]):not([type="hidden"])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(',');

/**
 * Traps Tab/Shift+Tab keyboard focus inside an open modal dialog and restores
 * focus to the previously focused trigger element when the dialog closes.
 */
export function useModalFocusTrap(
  isOpen: boolean,
  containerRef: RefObject<HTMLElement | null>,
  onClose?: () => void
): void {
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!isOpen || typeof document === 'undefined') return;

    const previouslyFocused = document.activeElement as HTMLElement | null;
    const container = containerRef.current;

    const focusFirst = () => {
      if (!container) return;
      if (document.activeElement && container.contains(document.activeElement)) {
        return;
      }
      const focusables = Array.from(container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR));
      if (focusables.length > 0) {
        focusables[0].focus({ preventScroll: true });
      } else {
        if (!container.hasAttribute('tabindex')) {
          container.setAttribute('tabindex', '-1');
        }
        container.focus({ preventScroll: true });
      }
    };

    const timer = window.setTimeout(focusFirst, 10);

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && onCloseRef.current) {
        e.preventDefault();
        e.stopPropagation();
        onCloseRef.current();
        return;
      }

      if (e.key !== 'Tab' || !container) return;
      const focusables = Array.from(container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR));
      if (focusables.length === 0) {
        e.preventDefault();
        return;
      }

      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      const active = document.activeElement as HTMLElement | null;

      if (e.shiftKey) {
        if (!active || !container.contains(active) || active === first) {
          e.preventDefault();
          last.focus();
        }
      } else {
        if (!active || !container.contains(active) || active === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown, true);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('keydown', handleKeyDown, true);
      if (previouslyFocused && typeof previouslyFocused.focus === 'function' && document.contains(previouslyFocused)) {
        previouslyFocused.focus({ preventScroll: true });
      }
    };
  }, [isOpen, containerRef]);
}
