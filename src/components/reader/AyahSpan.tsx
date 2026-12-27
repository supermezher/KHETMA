import React, { useEffect, useRef } from 'react';
import { Bookmark } from 'lucide-react';
import { Ayah, sanitizeAyahText } from '../../data/quranService';
import { renderTajweedText } from '../../utils/tajweedParser';
import { AppLanguage } from '../../utils/i18n';
import { toArabicIndic } from '../khatma/KhatmaRing';

export interface AyahSpanProps {
  ayah: Ayah;
  surahNumber: number;
  surahName: string;
  lang: AppLanguage;
  isActive: boolean;
  isManualSelected?: boolean;
  isManualHighlightMode?: boolean;
  isBookmarked: boolean;
  isPlayingAudio?: boolean;
  isLightPaper: boolean;
  fontSize: number;
  lineHeightPx: number;
  isTajweedActive: boolean;
  activeWordIndex?: number;
  onManualSelectAyah?: (ayah: Ayah, surahNumber: number, surahName: string) => void;
  onTriggerAyahMenu: (ayah: Ayah, surahNumber: number, surahName: string) => void;
  onToggleBookmark: (ayahNumber: number, targetSurahNumber?: number) => void;
  setRef: (el: HTMLSpanElement | null) => void;
}

const isAyahButtonTarget = (target: EventTarget | null): boolean => {
  if (!target || typeof (target as Element).closest !== 'function') return false;
  return Boolean((target as Element).closest('button, a, input, select, textarea, label, [role="button"]'));
};

export const AyahSpan = React.memo<AyahSpanProps>(
  ({
    ayah,
    surahNumber,
    surahName,
    lang,
    isActive,
    isManualSelected = false,
    isManualHighlightMode = false,
    isBookmarked,
    isPlayingAudio,
    isLightPaper,
    fontSize,
    lineHeightPx,
    isTajweedActive,
    activeWordIndex,
    onManualSelectAyah,
    onTriggerAyahMenu,
    onToggleBookmark,
    setRef,
  }) => {
    const cleanText = sanitizeAyahText(ayah.text, surahNumber, ayah.numberInSurah);
    const cleanTajweed = ayah.tajweedText
      ? sanitizeAyahText(ayah.tajweedText, surahNumber, ayah.numberInSurah)
      : undefined;
    const longPressTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const pressOriginRef = useRef<{ x: number; y: number; time: number } | null>(null);
    const didLongPressRef = useRef<boolean>(false);

    const clearLongPress = () => {
      if (longPressTimerRef.current) {
        clearTimeout(longPressTimerRef.current);
        longPressTimerRef.current = null;
      }
      pressOriginRef.current = null;
    };

    useEffect(() => () => clearLongPress(), []);

    const openMenu = () => {
      const cleaned = { ...ayah, text: cleanText };
      onTriggerAyahMenu(cleaned, surahNumber, surahName);
    };

    const highlightClass = isManualSelected
      ? 'bg-[#D9B45A]/24 ring-1 ring-[#8A6418]/50 dark:bg-[#D9B45A]/20 dark:ring-[#D9B45A]/60 shadow-[0_0_0_2px_rgba(217,180,90,0.12)]'
      : isActive
      ? isLightPaper
        ? 'bg-[#1F3A6E]/10'
        : 'bg-[#2E5499]/22'
      : '';

    return (
      <span
        ref={setRef}
        data-no-tap-toggle={isManualHighlightMode ? 'true' : undefined}
        onPointerDown={(e) => {
          if (!e.isPrimary || (e.pointerType === 'mouse' && e.button !== 0)) return;
          if (isAyahButtonTarget(e.target)) return;
          didLongPressRef.current = false;
          pressOriginRef.current = { x: e.clientX, y: e.clientY, time: performance.now() };
          if (longPressTimerRef.current) {
            clearTimeout(longPressTimerRef.current);
            longPressTimerRef.current = null;
          }
          longPressTimerRef.current = setTimeout(() => {
            longPressTimerRef.current = null;
            didLongPressRef.current = true;
            const sel = typeof window !== 'undefined' ? window.getSelection()?.toString().trim() : '';
            if (!sel) {
              openMenu();
            }
          }, 430);
        }}
        onPointerMove={(e) => {
          if (!pressOriginRef.current) return;
          const dist = Math.hypot(e.clientX - pressOriginRef.current.x, e.clientY - pressOriginRef.current.y);
          if (dist > 8) {
            clearLongPress();
          }
        }}
        onPointerUp={(e) => {
          const origin = pressOriginRef.current;
          const wasLongPress = didLongPressRef.current;
          clearLongPress();
          if (!isManualHighlightMode || !origin || wasLongPress || isAyahButtonTarget(e.target)) return;
          const dist = Math.hypot(e.clientX - origin.x, e.clientY - origin.y);
          const elapsed = performance.now() - origin.time;
          const sel = typeof window !== 'undefined' ? window.getSelection()?.toString().trim() : '';
          if (dist < 8 && elapsed <= 360 && !sel) {
            const cleaned = { ...ayah, text: cleanText };
            onManualSelectAyah?.(cleaned, surahNumber, surahName);
          }
        }}
        onPointerCancel={clearLongPress}
        onDoubleClick={(e) => {
          if (isAyahButtonTarget(e.target)) return;
          e.stopPropagation();
          openMenu();
        }}
        onContextMenu={(e) => {
          const sel = typeof window !== 'undefined' ? window.getSelection()?.toString().trim() : '';
          if (sel) return;
          e.preventDefault();
          e.stopPropagation();
          openMenu();
        }}
        className={`relative inline transition-colors duration-200 rounded px-0.5 group/ayah ${
          isManualHighlightMode ? 'cursor-pointer hover:bg-[#D9B45A]/12' : ''
        } ${highlightClass}`}
        style={{ fontSize: `${fontSize}px`, lineHeight: `${lineHeightPx}px` }}
      >
        {renderTajweedText(cleanText, isTajweedActive, undefined, activeWordIndex, cleanTajweed, lang)}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            openMenu();
          }}
          className="ayah-end-symbol mx-1 inline-flex items-center justify-center cursor-pointer group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A] rounded"
          title={
            lang === 'en'
              ? `Ayah ${ayah.numberInSurah} - Tap for Tafsir & options`
              : `الآية ${toArabicIndic(ayah.numberInSurah)} - انقر للخيارات والتفسير`
          }
          aria-label={
            lang === 'en'
              ? `Ayah ${ayah.numberInSurah}, tap for options and Tafsir`
              : `الآية ${ayah.numberInSurah}، اضغط لخيارات الآية والتفسير`
          }
        >
          <span
            className={`font-bold transition-transform text-[0.76em] tracking-tight ${
              isManualSelected
                ? isLightPaper
                  ? 'text-[#6F4E0E] scale-110'
                  : 'text-[#F6D37A] scale-110 drop-shadow-sm'
                : isActive && isPlayingAudio
                ? isLightPaper
                  ? 'text-[#1F3A6E] scale-110'
                  : 'text-[#D9B45A] scale-110 drop-shadow-sm'
                : isLightPaper
                ? 'text-[#8A6418] group-hover:scale-110'
                : 'text-[#D9B45A] group-hover:scale-110'
            }`}
          >
            ﴿{toArabicIndic(ayah.numberInSurah)}﴾
          </span>
        </button>
        {isBookmarked && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggleBookmark(ayah.numberInSurah, surahNumber);
            }}
            aria-label={lang === 'en' ? 'Remove bookmark' : 'إزالة علامة الوقف'}
            title={lang === 'en' ? 'Saved bookmark · Tap to remove' : 'علامة وقف محفوظة · انقر للإزالة'}
            className={`inline-flex items-center justify-center align-middle mx-0.5 p-1 rounded cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A] ${
              isLightPaper ? 'text-[#8A6418]' : 'text-[#D9B45A]'
            }`}
          >
            <Bookmark className="w-3.5 h-3.5 fill-current" />
          </button>
        )}
      </span>
    );
  },
  (prev, next) =>
    prev.ayah.numberInSurah === next.ayah.numberInSurah &&
    prev.ayah.text === next.ayah.text &&
    prev.ayah.tajweedText === next.ayah.tajweedText &&
    prev.surahNumber === next.surahNumber &&
    prev.surahName === next.surahName &&
    prev.lang === next.lang &&
    prev.isActive === next.isActive &&
    prev.isManualSelected === next.isManualSelected &&
    prev.isManualHighlightMode === next.isManualHighlightMode &&
    prev.isBookmarked === next.isBookmarked &&
    prev.isPlayingAudio === next.isPlayingAudio &&
    prev.isLightPaper === next.isLightPaper &&
    prev.fontSize === next.fontSize &&
    prev.lineHeightPx === next.lineHeightPx &&
    prev.isTajweedActive === next.isTajweedActive &&
    prev.activeWordIndex === next.activeWordIndex
);
