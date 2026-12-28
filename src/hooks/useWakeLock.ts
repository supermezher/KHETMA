import { useEffect, useRef } from 'react';

interface WakeLockSentinelLike {
  released: boolean;
  release: () => Promise<void>;
  addEventListener?: (type: 'release', listener: () => void) => void;
  removeEventListener?: (type: 'release', listener: () => void) => void;
}

interface NavigatorWithWakeLock {
  wakeLock?: {
    request: (type: 'screen') => Promise<WakeLockSentinelLike>;
  };
}

/**
 * Keeps the screen awake via the Screen Wake Lock API while `enabled` is true.
 * Automatically re-acquires the lock when the tab returns to foreground and
 * releases it cleanly when disabled or unmounted.
 */
export function useWakeLock(enabled: boolean): void {
  const sentinelRef = useRef<WakeLockSentinelLike | null>(null);
  const enabledRef = useRef(enabled);
  enabledRef.current = enabled;

  useEffect(() => {
    if (typeof navigator === 'undefined' || typeof document === 'undefined') {
      return;
    }

    const nav = navigator as NavigatorWithWakeLock;
    if (!nav.wakeLock || typeof nav.wakeLock.request !== 'function') {
      return;
    }

    let cancelled = false;

    const releaseCurrent = async () => {
      const current = sentinelRef.current;
      sentinelRef.current = null;
      if (!current) return;
      try {
        if (!current.released) {
          await current.release();
        }
      } catch {
        // Ignore release errors when browser already reclaimed the sentinel
      }
    };

    const requestLock = async () => {
      if (cancelled || !enabledRef.current) return;
      if (document.visibilityState !== 'visible') return;
      if (sentinelRef.current && !sentinelRef.current.released) return;

      try {
        const sentinel = await nav.wakeLock!.request('screen');
        if (cancelled || !enabledRef.current || document.visibilityState !== 'visible') {
          try {
            if (!sentinel.released) await sentinel.release();
          } catch {
            // Safe to ignore
          }
          return;
        }
        sentinelRef.current = sentinel;
        sentinel.addEventListener?.('release', () => {
          if (sentinelRef.current === sentinel) {
            sentinelRef.current = null;
          }
        });
      } catch {
        // Silently ignore (e.g., low-power mode, iframe policy, or user gesture restriction)
      }
    };

    if (enabled) {
      void requestLock();
    } else {
      void releaseCurrent();
    }

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible' && enabledRef.current) {
        void requestLock();
      } else if (document.visibilityState !== 'visible') {
        void releaseCurrent();
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      void releaseCurrent();
    };
  }, [enabled]);
}
