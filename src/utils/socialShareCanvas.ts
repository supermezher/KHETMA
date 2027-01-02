import { Ayah } from '../data/quranService';
import { MushafFontId, getMushafFontCssStack, loadSavedMushafFont } from '../data/quranEditions';
import { formatLocalizedDigits } from './i18n';
import {
  CardAspectRatio,
  isAllahWord,
  wrapArabicLines,
  computeAutoFitFontSize,
  drawCoverImage,
} from './ayahCardHelpers';

// Static ES imports for Vite bundling without CORS taint (optimized WebP)
import dawnSkyImg from '../assets/images/nature_dawn_sky_1794694801473.webp';
import nightStarsImg from '../assets/images/nature_night_stars_1794694801646.webp';
import calmOceanImg from '../assets/images/nature_calm_ocean_1794694801737.webp';
import mistyForestImg from '../assets/images/nature_misty_forest_1794694802806.webp';

export type CardBackdropTheme =
  | 'dawn'
  | 'night'
  | 'ocean'
  | 'forest'
  | 'custom'
  | 'emerald'
  | 'midnight'
  | 'parchment'
  | 'ivory-day';

export interface ThemePreset {
  id: CardBackdropTheme;
  label: string;
  labelEn: string;
  category: 'nature' | 'studio';
  previewBg: string;
  previewImage?: string;
  isLight?: boolean;
}

export const THEME_PRESETS: ThemePreset[] = [
  { id: 'dawn', label: 'الفجر الهادئ', labelEn: 'Peaceful Dawn', category: 'nature', previewBg: 'bg-amber-950', previewImage: dawnSkyImg },
  { id: 'night', label: 'ليل الصحراء', labelEn: 'Desert Night', category: 'nature', previewBg: 'bg-slate-950', previewImage: nightStarsImg },
  { id: 'ocean', label: 'البحر الساكن', labelEn: 'Calm Ocean', category: 'nature', previewBg: 'bg-cyan-950', previewImage: calmOceanImg },
  { id: 'forest', label: 'ضباب الغابة', labelEn: 'Misty Forest', category: 'nature', previewBg: 'bg-emerald-950', previewImage: mistyForestImg },
  { id: 'emerald', label: 'زمردي ملكي', labelEn: 'Royal Emerald', category: 'studio', previewBg: 'bg-[#06281e]' },
  { id: 'midnight', label: 'كحلي ليلي', labelEn: 'Midnight Navy', category: 'studio', previewBg: 'bg-[#0f172a]' },
  { id: 'parchment', label: 'مخطوطة', labelEn: 'Parchment', category: 'studio', previewBg: 'bg-[#fbf6ea] text-stone-900', isLight: true },
  { id: 'ivory-day', label: 'صباحي ناصع', labelEn: 'Ivory Day', category: 'studio', previewBg: 'bg-[#f8fafc] text-slate-900', isLight: true },
];

export const NATURE_IMAGE_SOURCES: Record<string, string> = {
  dawn: dawnSkyImg,
  night: nightStarsImg,
  ocean: calmOceanImg,
  forest: mistyForestImg,
};

function traceRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

function drawAndalusianCorner(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  dirX: 1 | -1,
  dirY: 1 | -1,
  armLen: number,
  goldColor: string
): void {
  ctx.save();
  ctx.strokeStyle = goldColor;
  ctx.fillStyle = goldColor;
  ctx.lineWidth = Math.max(2, armLen * 0.065);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Outer L bracket
  ctx.beginPath();
  ctx.moveTo(cx, cy + dirY * armLen);
  ctx.lineTo(cx, cy);
  ctx.lineTo(cx + dirX * armLen, cy);
  ctx.stroke();

  // Inner stepped notch bracket
  const inset = armLen * 0.24;
  const innerArm = armLen * 0.56;
  ctx.lineWidth = Math.max(1.5, armLen * 0.04);
  ctx.beginPath();
  ctx.moveTo(cx + dirX * inset, cy + dirY * innerArm);
  ctx.lineTo(cx + dirX * inset, cy + dirY * inset);
  ctx.lineTo(cx + dirX * innerArm, cy + dirY * inset);
  ctx.stroke();

  // Corner geometric diamond rosette
  const dSize = armLen * 0.11;
  const dx = cx + dirX * (inset * 0.5);
  const dy = cy + dirY * (inset * 0.5);
  ctx.beginPath();
  ctx.moveTo(dx, dy - dSize);
  ctx.lineTo(dx + dSize, dy);
  ctx.lineTo(dx, dy + dSize);
  ctx.lineTo(dx - dSize, dy);
  ctx.closePath();
  ctx.fill();

  ctx.restore();
}

export interface RenderCardFrameParams {
  ctx: CanvasRenderingContext2D;
  width: number;
  height: number;
  ayah: Ayah;
  aspectRatio: CardAspectRatio;
  theme: CardBackdropTheme;
  overlayOpacity: number;
  showGlassPanel: boolean;
  showOrnament: boolean;
  lang: 'ar' | 'en';
  isEnglish: boolean;
  displaySurahFull: string;
  displaySurahName: string;
  displayReciterName: string;
  includeTafsir: boolean;
  customReflection: string;
  initialReflectionDir: 'rtl' | 'ltr';
  autoFitFont: boolean;
  manualFontSize: number;
  highlightAllah: boolean;
  showQr: boolean;
  showReciterCredit: boolean;
  mushafFont?: MushafFontId;
  bgImage: HTMLImageElement | null;
  qrCanvas: HTMLCanvasElement | null;
  options?: { zoomFactor?: number; playbackProgress?: number; isVideoMode?: boolean };
}

export function renderSocialShareCardFrame({
  ctx,
  width,
  height,
  ayah,
  aspectRatio,
  theme,
  overlayOpacity,
  showGlassPanel,
  showOrnament,
  lang,
  isEnglish,
  displaySurahFull,
  displaySurahName,
  displayReciterName,
  includeTafsir,
  customReflection,
  initialReflectionDir,
  autoFitFont,
  manualFontSize,
  highlightAllah,
  showQr,
  showReciterCredit,
  mushafFont,
  bgImage,
  qrCanvas,
  options,
}: RenderCardFrameParams): void {
  const scale = width / (aspectRatio === 'landscape' ? 1920 : 1080);
  const isNature = theme === 'dawn' || theme === 'night' || theme === 'ocean' || theme === 'forest' || theme === 'custom';
  const isLight = theme === 'parchment' || theme === 'ivory-day';

  const goldColor = isLight ? '#b45309' : '#fbbf24';
  const accentColor = isLight ? '#047857' : theme === 'ocean' || theme === 'midnight' ? '#38bdf8' : '#34d399';
  const primaryTextColor = isLight ? '#1c1917' : '#f8fafc';
  const secondaryTextColor = isLight ? '#44403c' : '#e2e8f0';
  const mutedFooterColor = isLight ? '#57534e' : '#cbd5e1';

  // 1. Background Layer
  if (isNature) {
    if (bgImage) {
      drawCoverImage(ctx, bgImage, 0, 0, width, height, options?.zoomFactor ?? 1);
    } else {
      const fallbackGrad = ctx.createLinearGradient(0, 0, width, height);
      fallbackGrad.addColorStop(0, '#0b1d1b');
      fallbackGrad.addColorStop(1, '#050b0e');
      ctx.fillStyle = fallbackGrad;
      ctx.fillRect(0, 0, width, height);
    }

    // Adjustable Dark Contrast Scrim + Atmospheric Radial Vignette
    const alpha = Math.max(0.08, Math.min(0.88, overlayOpacity / 100));
    ctx.fillStyle = `rgba(4, 10, 16, ${alpha})`;
    ctx.fillRect(0, 0, width, height);

    const vignette = ctx.createRadialGradient(
      width / 2,
      height / 2,
      Math.min(width, height) * 0.25,
      width / 2,
      height / 2,
      Math.max(width, height) * 0.78
    );
    vignette.addColorStop(0, 'rgba(0, 0, 0, 0)');
    vignette.addColorStop(1, 'rgba(2, 6, 12, 0.55)');
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, width, height);
  } else {
    const grad = ctx.createLinearGradient(0, 0, width, height);
    if (theme === 'emerald') {
      grad.addColorStop(0, '#073124');
      grad.addColorStop(0.5, '#041f17');
      grad.addColorStop(1, '#02120d');
    } else if (theme === 'midnight') {
      grad.addColorStop(0, '#0f172a');
      grad.addColorStop(0.55, '#090f1d');
      grad.addColorStop(1, '#020617');
    } else if (theme === 'parchment') {
      grad.addColorStop(0, '#fcf7eb');
      grad.addColorStop(1, '#ede1c6');
    } else {
      // ivory-day
      grad.addColorStop(0, '#ffffff');
      grad.addColorStop(1, '#eef2f6');
    }
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);

    // Ambient glow behind calligraphy
    const glow = ctx.createRadialGradient(
      width / 2,
      height * 0.48,
      10,
      width / 2,
      height * 0.48,
      Math.min(width, height) * 0.55
    );
    glow.addColorStop(
      0,
      isLight ? 'rgba(255, 255, 255, 0.55)' : theme === 'emerald' ? 'rgba(16, 185, 129, 0.14)' : 'rgba(56, 189, 248, 0.12)'
    );
    glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, width, height);

    // Apply subtle dimming if user dragged scrim on studio theme
    if (overlayOpacity > 10) {
      const subtleAlpha = Math.max(0, (overlayOpacity - 10) / 220);
      ctx.fillStyle = isLight ? `rgba(28, 25, 23, ${subtleAlpha * 0.4})` : `rgba(2, 6, 12, ${subtleAlpha})`;
      ctx.fillRect(0, 0, width, height);
    }
  }

  // 2. Ornamental Frame & Borders
  const pad = Math.round(Math.min(width, height) * 0.048);
  const innerPad = pad + Math.round(14 * scale);

  if (showOrnament) {
    ctx.strokeStyle = isLight ? 'rgba(180, 83, 9, 0.25)' : 'rgba(251, 191, 36, 0.28)';
    ctx.lineWidth = Math.max(1.5, 2.5 * scale);
    ctx.strokeRect(pad, pad, width - pad * 2, height - pad * 2);

    ctx.strokeStyle = isLight ? 'rgba(180, 83, 9, 0.14)' : 'rgba(255, 255, 255, 0.14)';
    ctx.lineWidth = Math.max(1, 1.2 * scale);
    ctx.strokeRect(innerPad, innerPad, width - innerPad * 2, height - innerPad * 2);

    const cornerArm = Math.round(Math.min(width, height) * 0.055);
    const cornerColor = isLight ? 'rgba(180, 83, 9, 0.72)' : 'rgba(251, 191, 36, 0.85)';
    drawAndalusianCorner(ctx, pad, pad, 1, 1, cornerArm, cornerColor);
    drawAndalusianCorner(ctx, width - pad, pad, -1, 1, cornerArm, cornerColor);
    drawAndalusianCorner(ctx, pad, height - pad, 1, -1, cornerArm, cornerColor);
    drawAndalusianCorner(ctx, width - pad, height - pad, -1, -1, cornerArm, cornerColor);
  }

  // 3. Top Header: Bismillah + Surah Pill
  const topAnchorY = innerPad + Math.round(62 * scale);
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.direction = 'rtl';
  ctx.fillStyle = goldColor;
  ctx.font = `bold ${Math.round(30 * scale)}px "Amiri", serif`;
  ctx.fillText('بِسْمِ ٱللَّهِ ٱلرَّحْمَـٰنِ ٱلرَّحِيمِ', width / 2, topAnchorY);

  const formattedAyahNum = formatLocalizedDigits(ayah.numberInSurah, lang);
  const pillText = isEnglish
    ? `${displaySurahFull}  •  Ayah ${formattedAyahNum}`
    : `سورة ${displaySurahName}  •  الآية ${formattedAyahNum}`;
  ctx.direction = isEnglish ? 'ltr' : 'rtl';
  ctx.font = `600 ${Math.round(22 * scale)}px "Cairo", sans-serif`;
  const pillMetrics = ctx.measureText(pillText);
  const pillW = Math.max(Math.round(270 * scale), pillMetrics.width + Math.round(64 * scale));
  const pillH = Math.round(46 * scale);
  const pillX = width / 2 - pillW / 2;
  const pillY = topAnchorY + Math.round(32 * scale);

  traceRoundedRect(ctx, pillX, pillY, pillW, pillH, pillH / 2);
  ctx.fillStyle = isLight ? 'rgba(180, 83, 9, 0.08)' : 'rgba(255, 255, 255, 0.1)';
  ctx.fill();
  ctx.strokeStyle = isLight ? 'rgba(180, 83, 9, 0.28)' : 'rgba(255, 255, 255, 0.2)';
  ctx.lineWidth = Math.max(1, 1.4 * scale);
  ctx.stroke();

  ctx.fillStyle = accentColor;
  ctx.fillText(pillText, width / 2, pillY + pillH / 2 + Math.round(1 * scale));
  ctx.restore();

  // 4. Layout Vertical Zones (Header bottom -> Footer top)
  const headerBottomY = pillY + pillH + Math.round(34 * scale);
  const qrBoxSize = showQr && qrCanvas ? Math.round((aspectRatio === 'landscape' ? 148 : 162) * scale) : 0;
  const footerReserve = Math.max(Math.round(118 * scale), qrBoxSize + Math.round(54 * scale));
  const footerTopY = height - innerPad - footerReserve;

  const hasReflection = includeTafsir && customReflection.trim().length > 0;
  const reflectionFontPx = Math.round(23 * scale);
  const reflectionLineH = Math.round(36 * scale);
  const maxTextWidth = width - innerPad * 2 - Math.round(120 * scale);

  // Compute reflection lines ahead of time so Ayah box height adapts accurately
  let reflectionLines: string[] = [];
  if (hasReflection) {
    ctx.save();
    ctx.font = `500 ${reflectionFontPx}px "Cairo", sans-serif`;
    ctx.direction = initialReflectionDir;
    const wrapped = wrapArabicLines(customReflection.trim(), maxTextWidth - Math.round(40 * scale), (s) => ctx.measureText(s).width);
    const maxRefLines = aspectRatio === 'story' ? 4 : 3;
    if (wrapped.length > maxRefLines) {
      reflectionLines = wrapped.slice(0, maxRefLines);
      reflectionLines[maxRefLines - 1] = `${reflectionLines[maxRefLines - 1].replace(/\s+[^\s]*$/, '')} …`;
    } else {
      reflectionLines = wrapped;
    }
    ctx.restore();
  }

  const reflectionBlockH =
    reflectionLines.length > 0 ? Math.round(48 * scale) + reflectionLines.length * reflectionLineH : 0;

  const availableCenterH = Math.max(180 * scale, footerTopY - headerBottomY);
  const availableAyahH = Math.max(120 * scale, availableCenterH - reflectionBlockH - Math.round(28 * scale));

  // 5. Measure & Auto-Fit Ayah Text
  const fullAyahText = `﴿ ${ayah.text} ﴾`;
  const ayahFontFamily = getMushafFontCssStack(mushafFont ?? loadSavedMushafFont());
  const lineHeightMult = 2.05;

  let resolvedFontPx = Math.round(manualFontSize * scale);
  let ayahLines: string[] = [];

  if (autoFitFont) {
    const fitted = computeAutoFitFontSize(
      fullAyahText,
      maxTextWidth - Math.round(32 * scale),
      availableAyahH,
      (str, px) => {
        ctx.font = `bold ${px}px ${ayahFontFamily}`;
        return ctx.measureText(str).width;
      },
      {
        minSize: Math.round(24 * scale),
        maxSize: Math.round((aspectRatio === 'story' ? 62 : 58) * scale),
        lineHeightMultiplier: lineHeightMult,
      }
    );
    resolvedFontPx = fitted.fontSize;
    ayahLines = fitted.lines;
  } else {
    ctx.font = `bold ${resolvedFontPx}px ${ayahFontFamily}`;
    ayahLines = wrapArabicLines(fullAyahText, maxTextWidth - Math.round(32 * scale), (s) => ctx.measureText(s).width);
  }

  const ayahLineHeight = resolvedFontPx * lineHeightMult;
  const totalAyahTextH = ayahLines.length * ayahLineHeight;
  const totalContentBlockH = totalAyahTextH + reflectionBlockH;

  // Vertical centering inside available area
  const blockStartY = headerBottomY + Math.max(0, (availableCenterH - totalContentBlockH) / 2);

  // 6. Optional Frosted Glass Container behind central Ayah + Reflection
  if (showGlassPanel) {
    const glassPadX = Math.round(48 * scale);
    const glassPadY = Math.round(34 * scale);
    const glassX = innerPad + glassPadX;
    const glassW = width - (innerPad + glassPadX) * 2;
    const glassY = Math.max(headerBottomY - Math.round(8 * scale), blockStartY - glassPadY);
    const glassH = Math.min(
      footerTopY - glassY + Math.round(8 * scale),
      totalContentBlockH + glassPadY * 2
    );

    ctx.save();
    traceRoundedRect(ctx, glassX, glassY, glassW, glassH, Math.round(28 * scale));
    ctx.fillStyle = isLight ? 'rgba(255, 255, 255, 0.56)' : 'rgba(6, 14, 20, 0.44)';
    ctx.fill();
    ctx.strokeStyle = isLight ? 'rgba(180, 83, 9, 0.2)' : 'rgba(255, 255, 255, 0.14)';
    ctx.lineWidth = Math.max(1, 1.5 * scale);
    ctx.stroke();
    ctx.restore();
  }

  // 7. Render Ayah Calligraphy Lines (with RTL word-preserving gold highlight for لفظ الجلالة)
  ctx.save();
  ctx.font = `bold ${resolvedFontPx}px ${ayahFontFamily}`;
  ctx.direction = 'rtl';
  ctx.textBaseline = 'middle';

  if (!isLight) {
    ctx.shadowColor = 'rgba(0, 0, 0, 0.45)';
    ctx.shadowBlur = Math.round(12 * scale);
    ctx.shadowOffsetY = Math.round(2 * scale);
  }

  const firstBaselineY = blockStartY + ayahLineHeight / 2;
  ayahLines.forEach((line, lineIdx) => {
    const y = firstBaselineY + lineIdx * ayahLineHeight;
    const words = line.trim().split(/\s+/).filter(Boolean);
    const hasAllah = highlightAllah && words.some((w) => isAllahWord(w));

    if (!hasAllah) {
      ctx.textAlign = 'center';
      ctx.fillStyle = primaryTextColor;
      ctx.fillText(line.trim(), width / 2, y);
    } else {
      // Measure words individually & place strictly right-to-left preserving ligatures inside each word
      const spaceW = ctx.measureText(' ').width;
      const wordWidths = words.map((w) => ctx.measureText(w).width);
      const totalW =
        wordWidths.reduce((sum, w) => sum + w, 0) + Math.max(0, words.length - 1) * spaceW;
      let cursorRightX = width / 2 + totalW / 2;
      ctx.textAlign = 'right';

      words.forEach((word, wIdx) => {
        ctx.fillStyle = isAllahWord(word) ? goldColor : primaryTextColor;
        ctx.fillText(word, cursorRightX, y);
        cursorRightX -= wordWidths[wIdx] + spaceW;
      });
    }
  });
  ctx.restore();

  // 8. Render Reflection / Tafsir Block
  if (reflectionLines.length > 0) {
    const dividerY = blockStartY + totalAyahTextH + Math.round(18 * scale);
    ctx.save();
    ctx.strokeStyle = isLight ? 'rgba(180, 83, 9, 0.28)' : 'rgba(251, 191, 36, 0.35)';
    ctx.lineWidth = Math.max(1, 1.5 * scale);
    ctx.beginPath();
    ctx.moveTo(width / 2 - Math.round(90 * scale), dividerY);
    ctx.lineTo(width / 2 + Math.round(90 * scale), dividerY);
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.direction = initialReflectionDir;
    ctx.fillStyle = secondaryTextColor;
    ctx.font = `500 ${reflectionFontPx}px "Cairo", sans-serif`;

    const refStartY = dividerY + Math.round(34 * scale);
    reflectionLines.forEach((rl, idx) => {
      ctx.fillText(rl.trim(), width / 2, refStartY + idx * reflectionLineH);
    });
    ctx.restore();
  }

  // 9. Footer: QR Badge + Reciter Signature + Bayan Waqf Seal
  ctx.save();
  const footerAnchorY = height - innerPad - Math.round(40 * scale);
  const hasQrReady = Boolean(showQr && qrCanvas);
  const qrCtaText = isEnglish ? 'Scan to listen & read' : 'امسح للاستماع والقراءة';
  const qrRefText = isEnglish
    ? `${displaySurahFull} (${formattedAyahNum})`
    : `سورة ${displaySurahName} (${formattedAyahNum})`;
  const reciterCreditText = isEnglish
    ? `Recited by: ${displayReciterName}`
    : `بصوت القارئ: ${displayReciterName}`;
  const brandSealText = isEnglish
    ? 'Bayan App | Complete Digital Mushaf'
    : 'تطبيق بيان | مصحف رقمي متكامل';

  if (hasQrReady && qrCanvas) {
    const qrX = innerPad + Math.round(28 * scale);
    const qrY = height - innerPad - qrBoxSize - Math.round(22 * scale);

    // Rounded white card behind QR
    traceRoundedRect(ctx, qrX, qrY, qrBoxSize, qrBoxSize, Math.round(14 * scale));
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.strokeStyle = isLight ? 'rgba(180, 83, 9, 0.25)' : 'rgba(255, 255, 255, 0.45)';
    ctx.lineWidth = Math.max(1, 1.5 * scale);
    ctx.stroke();

    const qrInnerMargin = Math.round(6 * scale);
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(
      qrCanvas,
      qrX + qrInnerMargin,
      qrY + qrInnerMargin,
      qrBoxSize - qrInnerMargin * 2,
      qrBoxSize - qrInnerMargin * 2
    );
    ctx.restore();

    // Micro caption next to QR on left side
    ctx.textAlign = 'left';
    ctx.direction = isEnglish ? 'ltr' : 'rtl';
    ctx.fillStyle = goldColor;
    ctx.font = `600 ${Math.round(18 * scale)}px "Cairo", sans-serif`;
    ctx.fillText(qrCtaText, qrX + qrBoxSize + Math.round(16 * scale), qrY + qrBoxSize * 0.42);
    ctx.fillStyle = mutedFooterColor;
    ctx.font = `500 ${Math.round(16 * scale)}px "Cairo", sans-serif`;
    ctx.fillText(qrRefText, qrX + qrBoxSize + Math.round(16 * scale), qrY + qrBoxSize * 0.72);

    // Right-aligned Reciter & Brand Signature
    const rightEdgeX = width - innerPad - Math.round(30 * scale);
    ctx.textAlign = 'right';
    if (showReciterCredit) {
      ctx.fillStyle = primaryTextColor;
      ctx.font = `600 ${Math.round(20 * scale)}px "Cairo", sans-serif`;
      ctx.fillText(reciterCreditText, rightEdgeX, qrY + qrBoxSize * 0.4);
    }
    ctx.fillStyle = mutedFooterColor;
    ctx.font = `500 ${Math.round(18 * scale)}px "Cairo", sans-serif`;
    ctx.fillText(
      brandSealText,
      rightEdgeX,
      showReciterCredit ? qrY + qrBoxSize * 0.72 : qrY + qrBoxSize * 0.54
    );
  } else {
    ctx.textAlign = 'center';
    ctx.direction = isEnglish ? 'ltr' : 'rtl';
    if (showReciterCredit) {
      ctx.fillStyle = primaryTextColor;
      ctx.font = `600 ${Math.round(21 * scale)}px "Cairo", sans-serif`;
      ctx.fillText(reciterCreditText, width / 2, footerAnchorY - Math.round(26 * scale));
    }
    ctx.fillStyle = mutedFooterColor;
    ctx.font = `500 ${Math.round(19 * scale)}px "Cairo", sans-serif`;
    ctx.fillText(brandSealText, width / 2, footerAnchorY + Math.round(4 * scale));
  }
  ctx.restore();

  // 10. Animated Video Playback Progress Indicator (only in Spoken Video Export)
  if (options?.isVideoMode && typeof options.playbackProgress === 'number') {
    const barX = innerPad + Math.round(28 * scale);
    const barW = width - (innerPad + Math.round(28 * scale)) * 2;
    const barY = height - innerPad - Math.round(10 * scale);
    const barH = Math.max(3, Math.round(5 * scale));

    ctx.save();
    traceRoundedRect(ctx, barX, barY, barW, barH, barH / 2);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
    ctx.fill();

    const filledW = Math.max(barH, barW * Math.min(1, Math.max(0, options.playbackProgress)));
    traceRoundedRect(ctx, barX, barY, filledW, barH, barH / 2);
    ctx.fillStyle = goldColor;
    ctx.fill();
    ctx.restore();
  }
}
