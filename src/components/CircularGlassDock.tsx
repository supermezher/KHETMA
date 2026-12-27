import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { AppLanguage, formatLocalizedDigits, useLanguage } from '../utils/i18n';
import {
  clampCircularMomentumSlots,
  computeCircularDialSlots,
  computeShortestDialTargetForIndex,
  wrapCircularIndex,
} from '../utils/mushafGestures';

export interface CircularDockItem {
  id: string;
  label: string;
  title: string;
  isActive: boolean;
  icon: React.ReactNode;
  onClick: () => void;
  onContextMenu?: (e: React.MouseEvent<HTMLButtonElement>) => void;
}

export interface CircularDockPrimaryCta {
  label: string;
  title: string;
  isActive: boolean;
  icon: React.ReactNode;
  onClick: () => void;
  onContextMenu?: (e: React.MouseEvent<HTMLButtonElement>) => void;
  ariaLabel?: string;
}

export type DockPresentationMode = 'hidden' | 'mushaf' | 'navigation';

export function resolveCircularDockMode(input: {
  activeView: string;
  isFullScreenReading: boolean;
}): DockPresentationMode {
  if (input.isFullScreenReading) return 'hidden';
  if (input.activeView === 'mushaf') return 'mushaf';
  if (input.activeView === 'kids' || input.activeView === 'memorization') return 'hidden';
  return 'navigation';
}

export interface CircularGlassDockProps {
  items: CircularDockItem[];
  primaryCta: CircularDockPrimaryCta;
  isLightSurface: boolean;
  surfaceClasses: string;
  dir: 'rtl' | 'ltr';
  lang: AppLanguage;
  ariaLabel: string;
  activeItemId?: string;
  isChromeHidden?: boolean;
  showAudioProgress?: boolean;
  audioProgressPercent?: number;
  trackAriaRoleDescription?: string;
  trackAriaLabel?: string;
  prevLabel?: string;
  nextLabel?: string;
  className?: string;
  onCustomize?: () => void;
}

const VISIBLE_DIAL_SLOTS = 4;

export const CircularGlassDock: React.FC<CircularGlassDockProps> = ({
  items,
  primaryCta,
  isLightSurface,
  surfaceClasses,
  dir,
  lang,
  ariaLabel,
  activeItemId,
  isChromeHidden = false,
  showAudioProgress = false,
  audioProgressPercent = 0,
  trackAriaRoleDescription,
  trackAriaLabel,
  prevLabel,
  nextLabel,
  className = '',
  onCustomize,
}) => {
  const { t } = useLanguage();

  const [dialOffset, setDialOffset] = useState<number>(0);
  const [isDialDragging, setIsDialDragging] = useState<boolean>(false);
  const dialOffsetRef = useRef<number>(0);
  const dialTrackRef = useRef<HTMLDivElement | null>(null);
  const dockNavRef = useRef<HTMLElement | null>(null);
  const dialAnimFrameRef = useRef<number | null>(null);
  const suppressDialClickUntilRef = useRef<number>(0);
  const lastDialWheelRef = useRef<number>(0);
  const prevActiveItemIdRef = useRef<string | undefined>(activeItemId);
  const longPressTimerRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof document === 'undefined') return;
    const node = dockNavRef.current;
    const rootStyle = document.documentElement.style;
    if (!node || isChromeHidden) {
      rootStyle.removeProperty('--bayan-dock-top');
      return;
    }

    const updateDockTop = () => {
      const rect = node.getBoundingClientRect();
      const bottomPx = parseFloat(window.getComputedStyle(node).bottom) || 12;
      const totalClearance = Math.ceil(rect.height + bottomPx);
      rootStyle.setProperty('--bayan-dock-top', `${totalClearance}px`);
    };

    updateDockTop();
    let observer: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(updateDockTop);
      observer.observe(node);
    }
    window.addEventListener('resize', updateDockTop);
    window.addEventListener('orientationchange', updateDockTop);

    return () => {
      observer?.disconnect();
      window.removeEventListener('resize', updateDockTop);
      window.removeEventListener('orientationchange', updateDockTop);
      rootStyle.removeProperty('--bayan-dock-top');
    };
  }, [isChromeHidden, showAudioProgress, items.length, onCustomize]);

  const startItemLongPress = useCallback(
    (item: CircularDockItem) => {
      if (longPressTimerRef.current) clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = setTimeout(() => {
        if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
          try {
            navigator.vibrate(25);
          } catch {}
        }
        if (item.onContextMenu) {
          item.onContextMenu({ preventDefault: () => {} } as React.MouseEvent<HTMLButtonElement>);
        } else if (onCustomize) {
          onCustomize();
        }
      }, 450);
    },
    [onCustomize]
  );

  const cancelItemLongPress = useCallback(() => {
    if (longPressTimerRef.current) {
      clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
  }, []);

  const dialDragRef = useRef<{
    pointerId: number;
    startX: number;
    lastX: number;
    lastTime: number;
    startOffset: number;
    slotWidth: number;
    velocitySlotsPerSec: number;
    didDrag: boolean;
  } | null>(null);

  const stopDialAnimation = useCallback(() => {
    if (dialAnimFrameRef.current !== null) {
      cancelAnimationFrame(dialAnimFrameRef.current);
      dialAnimFrameRef.current = null;
    }
  }, []);

  useEffect(() => () => stopDialAnimation(), [stopDialAnimation]);

  const animateDialTo = useCallback(
    (rawTarget: number) => {
      stopDialAnimation();
      const target = Math.round(rawTarget);
      const prefersReducedMotion =
        typeof window !== 'undefined' &&
        window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

      if (prefersReducedMotion) {
        dialOffsetRef.current = target;
        setDialOffset(target);
        return;
      }

      const startValue = dialOffsetRef.current;
      const distance = target - startValue;
      if (Math.abs(distance) < 0.002) {
        dialOffsetRef.current = target;
        setDialOffset(target);
        return;
      }

      const durationMs = Math.min(300, Math.max(160, Math.abs(distance) * 140));
      const startTime = performance.now();

      const tick = (now: number) => {
        const progress = Math.min(1, (now - startTime) / durationMs);
        const eased = 1 - Math.pow(1 - progress, 3);
        const current = startValue + distance * eased;
        dialOffsetRef.current = current;
        setDialOffset(current);

        if (progress < 1) {
          dialAnimFrameRef.current = requestAnimationFrame(tick);
        } else {
          dialAnimFrameRef.current = null;
          dialOffsetRef.current = target;
          setDialOffset(target);
        }
      };

      dialAnimFrameRef.current = requestAnimationFrame(tick);
    },
    [stopDialAnimation]
  );

  // Smoothly rotate dial when activeItemId changes externally (e.g., from header navigation)
  useEffect(() => {
    if (prevActiveItemIdRef.current === activeItemId) return;
    prevActiveItemIdRef.current = activeItemId;
    if (!activeItemId) return;
    const idx = items.findIndex((item) => item.id === activeItemId);
    if (idx < 0) return;
    const nextTarget = computeShortestDialTargetForIndex(
      dialOffsetRef.current,
      idx,
      items.length,
      VISIBLE_DIAL_SLOTS
    );
    if (nextTarget !== null) {
      animateDialTo(nextTarget);
    }
  }, [activeItemId, items, animateDialTo]);

  const stepCircularDial = useCallback(
    (deltaSteps: number) => {
      const target = Math.round(dialOffsetRef.current) + deltaSteps;
      animateDialTo(target);
    },
    [animateDialTo]
  );

  const handleDialPointerDown = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (!e.isPrimary || (e.pointerType === 'mouse' && e.button !== 0)) return;
      stopDialAnimation();
      const trackWidth = dialTrackRef.current?.clientWidth || 260;
      const slotWidth = Math.max(48, trackWidth / VISIBLE_DIAL_SLOTS);
      dialDragRef.current = {
        pointerId: e.pointerId,
        startX: e.clientX,
        lastX: e.clientX,
        lastTime: performance.now(),
        startOffset: dialOffsetRef.current,
        slotWidth,
        velocitySlotsPerSec: 0,
        didDrag: false,
      };
    },
    [stopDialAnimation]
  );

  const handleDialPointerMove = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      const drag = dialDragRef.current;
      if (!drag || drag.pointerId !== e.pointerId) return;

      const dxFromStart = e.clientX - drag.startX;
      if (!drag.didDrag && Math.abs(dxFromStart) >= 6) {
        drag.didDrag = true;
        cancelItemLongPress();
        setIsDialDragging(true);
        try {
          dialTrackRef.current?.setPointerCapture(e.pointerId);
        } catch {
          // Ignore if pointer capture is unavailable on detached elements
        }
      }

      if (!drag.didDrag) return;

      const now = performance.now();
      const dt = Math.max(8, now - drag.lastTime);
      const stepDx = e.clientX - drag.lastX;
      const directionSign = dir === 'rtl' ? 1 : -1;
      const instantVelocity = directionSign * ((stepDx / drag.slotWidth) / (dt / 1000));
      drag.velocitySlotsPerSec = drag.velocitySlotsPerSec * 0.55 + instantVelocity * 0.45;
      drag.lastX = e.clientX;
      drag.lastTime = now;

      // In RTL: swiping rightward (+dx) pulls dial items into the right edge; in LTR: swiping leftward (-dx) advances items
      const nextOffset = drag.startOffset + directionSign * (dxFromStart / drag.slotWidth);
      dialOffsetRef.current = nextOffset;
      setDialOffset(nextOffset);
    },
    [dir, cancelItemLongPress]
  );

  const finishDialPointerDrag = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      cancelItemLongPress();
      const drag = dialDragRef.current;
      if (!drag || drag.pointerId !== e.pointerId) return;
      dialDragRef.current = null;
      setIsDialDragging(false);

      try {
        if (dialTrackRef.current?.hasPointerCapture(e.pointerId)) {
          dialTrackRef.current.releasePointerCapture(e.pointerId);
        }
      } catch {
        // Ignore
      }

      if (!drag.didDrag) return;
      suppressDialClickUntilRef.current = performance.now() + 260;

      const extraSlots = clampCircularMomentumSlots(drag.velocitySlotsPerSec, 3.5);
      const snappedTarget = Math.round(dialOffsetRef.current + extraSlots);
      animateDialTo(snappedTarget);
    },
    [animateDialTo]
  );

  const circularDialSlots = useMemo(
    () => computeCircularDialSlots(dialOffset, items.length, VISIBLE_DIAL_SLOTS),
    [dialOffset, items.length]
  );

  const dialWaveCount = Math.max(1, Math.ceil(items.length / VISIBLE_DIAL_SLOTS));
  const activeDialIndex = wrapCircularIndex(Math.round(dialOffset), items.length);
  const activeDialWave = Math.min(dialWaveCount - 1, Math.floor(activeDialIndex / VISIBLE_DIAL_SLOTS));

  const jumpDialToWave = useCallback(
    (waveIdx: number) => {
      const count = items.length || 1;
      const targetMod = Math.min(count - 1, waveIdx * VISIBLE_DIAL_SLOTS);
      const currentRounded = Math.round(dialOffsetRef.current);
      const currentMod = wrapCircularIndex(currentRounded, count);
      let diff = targetMod - currentMod;
      if (diff > count / 2) diff -= count;
      if (diff < -count / 2) diff += count;
      animateDialTo(currentRounded + diff);
    },
    [items.length, animateDialTo]
  );

  const clampedAudioProgress = Math.min(100, Math.max(0, audioProgressPercent));

  return (
    <nav
      ref={dockNavRef}
      aria-label={ariaLabel}
      onTouchStart={(e) => e.stopPropagation()}
      onTouchMove={(e) => e.stopPropagation()}
      onTouchEnd={(e) => e.stopPropagation()}
      className={`fixed bottom-3 inset-x-3 sm:inset-x-auto sm:left-1/2 sm:-translate-x-1/2 sm:w-[min(94vw,540px)] z-40 rounded-3xl border backdrop-blur-xl transition-[opacity,transform] duration-200 will-change-transform pb-[env(safe-area-inset-bottom)] overflow-hidden ${surfaceClasses} ${
        isChromeHidden
          ? 'translate-y-24 opacity-0 pointer-events-none'
          : 'translate-y-0 opacity-100'
      } ${className}`}
    >
      {/* Razor-thin audio progress indicator along top rim of dock */}
      {showAudioProgress && (
        <div dir="ltr" className="w-full h-[2.5px] bg-current/10">
          <div
            className="h-full bg-gradient-to-r from-[#1F3A6E] via-[#2E5499] to-[#D9B45A]"
            style={{ width: `${clampedAudioProgress}%` }}
          />
        </div>
      )}

      <div className="flex items-center px-1.5 py-1.5 gap-1">
        {/* Anchored Primary CTA */}
        <button
          type="button"
          onClick={primaryCta.onClick}
          onContextMenu={primaryCta.onContextMenu}
          aria-pressed={primaryCta.isActive}
          aria-label={primaryCta.ariaLabel || primaryCta.title}
          title={primaryCta.title}
          className={`w-[20%] min-w-[64px] max-w-[82px] shrink-0 min-h-[50px] rounded-2xl flex flex-col items-center justify-center gap-0.5 transition-all cursor-pointer shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A] ${
            primaryCta.isActive
              ? isLightSurface
                ? 'bg-[#1F3A6E] text-[#D9B45A] ring-2 ring-[#D9B45A]/75 shadow-md'
                : 'bg-[#1F3A6E] text-[#D9B45A] border border-[#D9B45A]/65 ring-1 ring-[#D9B45A]/45 shadow-md'
              : isLightSurface
              ? 'bg-[#1F3A6E] hover:bg-[#274886] text-[#F6EFDD]'
              : 'bg-[#1F3A6E]/90 hover:bg-[#274886] text-[#F6EFDD] border border-[#D9B45A]/30'
          }`}
        >
          {primaryCta.icon}
          <span className="text-[11px] font-bold whitespace-nowrap">{primaryCta.label}</span>
        </button>

        {/* Subtle Hairline Divider */}
        <div
          aria-hidden="true"
          className={`h-8 w-px shrink-0 ${isLightSurface ? 'bg-[#8A6418]/22' : 'bg-[#D9B45A]/22'}`}
        />

        {/* Desktop prev step button */}
        <button
          type="button"
          onClick={() => stepCircularDial(-1)}
          aria-label={prevLabel || t('الأدوات السابقة', 'Previous tools')}
          title={prevLabel || t('الأدوات السابقة', 'Previous tools')}
          className="hidden sm:flex shrink-0 min-w-[40px] min-h-[44px] items-center justify-center rounded-xl opacity-75 hover:opacity-100 hover:bg-current/5 transition-opacity cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
        >
          {dir === 'rtl' ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
        </button>

        {/* Infinite Circular Dial Track (4 visible items smoothly rotating on swipe/wheel) */}
        <div
          ref={dialTrackRef}
          role="region"
          aria-roledescription={trackAriaRoleDescription || t('شريط أدوات دائري متحرك', 'Circular rotating toolbar')}
          aria-label={
            trackAriaLabel ||
            t(
              'أقسام وأدوات التنقل المتحركة — اسحب يميناً أو يساراً للتدوير',
              'Rotating navigation tools — swipe left or right to browse'
            )
          }
          tabIndex={0}
          onPointerDown={handleDialPointerDown}
          onPointerMove={handleDialPointerMove}
          onPointerUp={finishDialPointerDrag}
          onPointerCancel={finishDialPointerDrag}
          onWheel={(e) => {
            const delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
            if (Math.abs(delta) < 6) return;
            const now = performance.now();
            if (now - lastDialWheelRef.current < 160) return;
            lastDialWheelRef.current = now;
            stepCircularDial(delta > 0 ? 1 : -1);
          }}
          onKeyDown={(e) => {
            if (e.key === 'ArrowRight') {
              e.preventDefault();
              stepCircularDial(1);
            } else if (e.key === 'ArrowLeft') {
              e.preventDefault();
              stepCircularDial(-1);
            }
          }}
          style={{
            touchAction: 'pan-y',
            overscrollBehaviorX: 'contain',
            maskImage: 'linear-gradient(to left, transparent 0%, black 7%, black 93%, transparent 100%)',
            WebkitMaskImage: 'linear-gradient(to left, transparent 0%, black 7%, black 93%, transparent 100%)',
          }}
          className={`relative flex-1 min-w-0 h-[50px] overflow-hidden select-none outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]/60 rounded-2xl ${
            isDialDragging ? 'cursor-grabbing' : 'cursor-grab sm:cursor-pointer'
          }`}
        >
          {circularDialSlots.map((slot) => {
            const item = items[slot.itemIndex];
            if (!item) return null;
            return (
              <button
                key={`dial-slot-${slot.virtualSlot}`}
                type="button"
                disabled={!slot.isInteractive}
                aria-hidden={!slot.isInteractive}
                aria-current={item.isActive ? 'page' : undefined}
                tabIndex={slot.isInteractive ? 0 : -1}
                onClick={(e) => {
                  cancelItemLongPress();
                  if (performance.now() < suppressDialClickUntilRef.current || !slot.isInteractive) {
                    e.preventDefault();
                    return;
                  }
                  item.onClick();
                }}
                onTouchStart={() => startItemLongPress(item)}
                onTouchEnd={cancelItemLongPress}
                onTouchMove={cancelItemLongPress}
                onTouchCancel={cancelItemLongPress}
                onContextMenu={item.onContextMenu}
                title={item.title}
                style={{
                  transform: `translate3d(${dir === 'rtl' ? -slot.slotPosition * 100 : slot.slotPosition * 100}%, 0, 0) scale(${slot.scale})`,
                  opacity: slot.opacity,
                }}
                className={`absolute top-0 bottom-0 ${dir === 'rtl' ? 'right-0' : 'left-0'} w-1/4 px-0.5 rounded-2xl flex flex-col items-center justify-center gap-0.5 transition-colors will-change-transform focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A] ${
                  slot.isInteractive ? 'cursor-pointer' : 'pointer-events-none'
                } ${
                  item.isActive
                    ? isLightSurface
                      ? 'bg-[#1F3A6E] text-[#F6EFDD]'
                      : 'bg-[#1F3A6E]/80 text-[#D9B45A] border border-[#D9B45A]/35'
                    : 'hover:bg-current/5'
                }`}
              >
                {item.icon}
                <span className="text-[10px] min-[375px]:text-[11px] font-bold whitespace-nowrap">{item.label}</span>
              </button>
            );
          })}
        </div>

        {/* Desktop next step button */}
        <button
          type="button"
          onClick={() => stepCircularDial(1)}
          aria-label={nextLabel || t('المزيد من الأدوات', 'Next tools')}
          title={nextLabel || t('المزيد من الأدوات', 'Next tools')}
          className="hidden sm:flex shrink-0 min-w-[40px] min-h-[44px] items-center justify-center rounded-xl opacity-75 hover:opacity-100 hover:bg-current/5 transition-opacity cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
        >
          {dir === 'rtl' ? <ChevronLeft className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
        </button>
      </div>

      {/* Centered Ultra-Slim Wave Group Indicator (Reorder lives in Settings & long-press) */}
      {dialWaveCount > 1 && (
        <div className="flex items-center justify-center gap-1 pb-1.5 -mt-0.5">
          {Array.from({ length: dialWaveCount }, (_, waveIdx) => {
            const isActive = waveIdx === activeDialWave;
            return (
              <button
                key={waveIdx}
                type="button"
                onClick={() => jumpDialToWave(waveIdx)}
                aria-current={isActive ? 'true' : undefined}
                aria-label={t(
                  `مجموعة أدوات ${formatLocalizedDigits(waveIdx + 1, lang)} من ${formatLocalizedDigits(dialWaveCount, lang)}`,
                  `Tool group ${waveIdx + 1} of ${dialWaveCount}`
                )}
                className="px-1.5 py-1 flex items-center justify-center rounded-md cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
              >
                <span
                  className={`block h-[3px] rounded-full transition-all duration-200 ${
                    isActive
                      ? isLightSurface
                        ? 'w-5 bg-[#1F3A6E]'
                        : 'w-5 bg-[#D9B45A]'
                      : 'w-2 bg-current opacity-25 hover:opacity-50'
                  }`}
                />
              </button>
            );
          })}
        </div>
      )}
    </nav>
  );
};
