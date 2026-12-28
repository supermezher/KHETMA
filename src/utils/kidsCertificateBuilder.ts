import type { AppLanguage } from './i18n';
import { formatLocalizedDigits } from './i18n';
import { computeGardenStage, getGardenStageDisplayName } from './kidsHifzStore';
import { wrapArabicLines } from './ayahCardHelpers';

export type KidsCertificateMode = 'certificate' | 'progress_report';
export type KidsCertificateTheme = 'parchment' | 'emerald' | 'midnight';

export interface KidsCertificateInput {
  childName: string;
  stars: number;
  masteredCount: number;
  completedSurahs: number[];
  currentWird?: {
    surahNumber: number;
    startAyah: number;
    endAyah: number;
  };
  circleTitle?: string;
  circleCode?: string;
  submissionsCount?: number;
  approvedCount?: number;
  pendingCount?: number;
  avgAutoAccuracyPercent?: number | null;
  totalRecitedMinutes?: number;
  issueDateIso?: string;
}

export interface KidsCertificateRenderOptions {
  mode: KidsCertificateMode;
  theme: KidsCertificateTheme;
  featuredSurahNumber?: number | null;
  supervisorName?: string;
  customNote?: string;
  qrCanvas?: HTMLCanvasElement | null;
}

export function getCertificateDimensions(mode: KidsCertificateMode): {
  width: number;
  height: number;
} {
  if (mode === 'progress_report') {
    return { width: 1080, height: 1350 };
  }
  return { width: 1200, height: 850 };
}

export function sanitizeCertificateFileName(
  childName: string,
  mode: KidsCertificateMode
): string {
  const cleaned = (childName || 'champion')
    .trim()
    .replace(/[\\/:*?"<>|]+/g, '')
    .replace(/\s+/g, '-')
    .slice(0, 40);
  const safeName = cleaned || 'champion';
  const prefix = mode === 'certificate' ? 'Bayan-Certificate' : 'Bayan-Progress-Report';
  return `${prefix}-${safeName}.png`;
}

export function computeCertificateSerial(input: {
  childName: string;
  stars: number;
  masteredCount: number;
  issueDateIso?: string;
}): string {
  const datePart = (input.issueDateIso || new Date().toISOString()).slice(0, 10).replace(/-/g, '');
  const seed = `${input.childName.trim()}|${Math.max(0, input.stars)}|${Math.max(0, input.masteredCount)}|${datePart}`;
  let hash = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const code = ((hash >>> 0) % 0xffff).toString(16).toUpperCase().padStart(4, '0');
  const suffix = datePart.slice(2, 6) || '2601';
  return `BYN-${suffix}-${code}`;
}

export function formatCertificateDate(iso: string | undefined, lang: AppLanguage): string {
  const date = iso ? new Date(iso) : new Date();
  const safeDate = Number.isNaN(date.getTime()) ? new Date() : date;
  try {
    return new Intl.DateTimeFormat(lang === 'en' ? 'en-US' : 'ar-SA', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    }).format(safeDate);
  } catch {
    return safeDate.toISOString().slice(0, 10);
  }
}

export function buildCertificateShareText(
  input: KidsCertificateInput,
  options: {
    mode: KidsCertificateMode;
    featuredSurahNumber?: number | null;
    supervisorName?: string;
    customNote?: string;
  },
  lang: AppLanguage,
  resolveSurahName: (surahNumber: number) => string,
  shareUrl?: string
): string {
  const fmt = (n: number) => formatLocalizedDigits(n, lang);
  const stage = computeGardenStage(Math.max(0, input.stars));
  const stageName = getGardenStageDisplayName(stage.level, lang);
  const featured =
    options.featuredSurahNumber && options.featuredSurahNumber > 0
      ? resolveSurahName(options.featuredSurahNumber)
      : null;

  if (lang === 'en') {
    const lines: string[] = [];
    if (options.mode === 'certificate') {
      lines.push(`Certificate of Qur'an Achievement — Bayan`);
      lines.push(`Awarded to: ${input.childName}`);
      if (featured) {
        lines.push(`Achievement: Completed ${featured}`);
      } else {
        lines.push(`Milestone: ${stageName} (Level ${stage.level})`);
      }
    } else {
      lines.push(`Weekly Progress Report — Bayan Kids Hifz`);
      lines.push(`Child: ${input.childName}`);
      if (input.circleTitle) {
        lines.push(`Circle: ${input.circleTitle}`);
      }
    }

    lines.push(`Stars Earned: ${input.stars} · Mastered Ayahs: ${input.masteredCount}`);
    if (input.completedSurahs.length > 0) {
      const surahNames = input.completedSurahs.slice(0, 5).map(resolveSurahName).join(', ');
      lines.push(`Completed Surahs (${input.completedSurahs.length}): ${surahNames}`);
    }
    if (typeof input.submissionsCount === 'number' && input.submissionsCount > 0) {
      lines.push(`Approved Recitations: ${input.approvedCount ?? 0} of ${input.submissionsCount}`);
    }
    if (typeof input.avgAutoAccuracyPercent === 'number') {
      lines.push(`Avg Auto Accuracy: ${input.avgAutoAccuracyPercent}%`);
    }
    if (options.customNote?.trim()) {
      lines.push(`Note: "${options.customNote.trim()}"`);
    }
    if (options.supervisorName?.trim()) {
      lines.push(`Supervisor: ${options.supervisorName.trim()}`);
    }
    if (shareUrl) {
      lines.push(`Open Bayan: ${shareUrl}`);
    }
    return lines.join('\n');
  }

  const lines: string[] = [];
  if (options.mode === 'certificate') {
    lines.push('شهادة إتقان وتميّز قرآني — تطبيق بيان');
    lines.push(`باسم البطل/البطلة: ${input.childName}`);
    if (featured) {
      lines.push(`الإنجاز: إتمام حفظ ${featured}`);
    } else {
      lines.push(`المرتبة: ${stageName} (المستوى ${fmt(stage.level)})`);
    }
  } else {
    lines.push('بطاقة تقرير ولي الأمر — حلقات بيان لتحفيظ القرآن');
    lines.push(`اسم الطفل: ${input.childName}`);
    if (input.circleTitle) {
      lines.push(`الحلقة: ${input.circleTitle}`);
    }
  }

  lines.push(`النجوم المكتسبة: ${fmt(input.stars)} · الآيات المتقنة: ${fmt(input.masteredCount)}`);
  if (input.completedSurahs.length > 0) {
    const surahNames = input.completedSurahs.slice(0, 5).map(resolveSurahName).join('، ');
    lines.push(`السور المكتملة (${fmt(input.completedSurahs.length)}): ${surahNames}`);
  }
  if (typeof input.submissionsCount === 'number' && input.submissionsCount > 0) {
    lines.push(`التلاوات المعتمدة: ${fmt(input.approvedCount ?? 0)} من ${fmt(input.submissionsCount)}`);
  }
  if (typeof input.avgAutoAccuracyPercent === 'number') {
    lines.push(`متوسط الدقة الآلية: ${fmt(input.avgAutoAccuracyPercent)}٪`);
  }
  if (options.customNote?.trim()) {
    lines.push(`رسالة المشرف: «${options.customNote.trim()}»`);
  }
  if (options.supervisorName?.trim()) {
    lines.push(`بإشراف: ${options.supervisorName.trim()}`);
  }
  if (shareUrl) {
    lines.push(`رابط التطبيق: ${shareUrl}`);
  }
  return lines.join('\n');
}

interface ThemePalette {
  bgStart: string;
  bgEnd: string;
  glow: string;
  borderOuter: string;
  borderInner: string;
  accentGold: string;
  accentSecondary: string;
  textPrimary: string;
  textSecondary: string;
  textMuted: string;
  surfaceBox: string;
  surfaceBorder: string;
  isLight: boolean;
}

function getThemePalette(theme: KidsCertificateTheme): ThemePalette {
  if (theme === 'emerald') {
    return {
      bgStart: '#073528',
      bgEnd: '#031712',
      glow: 'rgba(217, 180, 90, 0.14)',
      borderOuter: 'rgba(217, 180, 90, 0.72)',
      borderInner: 'rgba(217, 180, 90, 0.28)',
      accentGold: '#E6C670',
      accentSecondary: '#6EE7B7',
      textPrimary: '#FBF7EE',
      textSecondary: '#E5DCC5',
      textMuted: '#A7C3B8',
      surfaceBox: 'rgba(255, 255, 255, 0.06)',
      surfaceBorder: 'rgba(217, 180, 90, 0.28)',
      isLight: false,
    };
  }
  if (theme === 'midnight') {
    return {
      bgStart: '#132548',
      bgEnd: '#09111F',
      glow: 'rgba(217, 180, 90, 0.12)',
      borderOuter: 'rgba(217, 180, 90, 0.72)',
      borderInner: 'rgba(148, 163, 184, 0.25)',
      accentGold: '#E8CA76',
      accentSecondary: '#93C5FD',
      textPrimary: '#F8FAFC',
      textSecondary: '#DCE4F0',
      textMuted: '#9FB0C8',
      surfaceBox: 'rgba(255, 255, 255, 0.055)',
      surfaceBorder: 'rgba(217, 180, 90, 0.26)',
      isLight: false,
    };
  }
  // Parchment Gold (default manuscript aesthetic)
  return {
    bgStart: '#FCF8EE',
    bgEnd: '#EFE4C9',
    glow: 'rgba(255, 255, 255, 0.65)',
    borderOuter: 'rgba(138, 100, 24, 0.68)',
    borderInner: 'rgba(138, 100, 24, 0.25)',
    accentGold: '#8A6418',
    accentSecondary: '#0F6A4A',
    textPrimary: '#1B1A17',
    textSecondary: '#3E372A',
    textMuted: '#6B6251',
    surfaceBox: 'rgba(255, 255, 255, 0.62)',
    surfaceBorder: 'rgba(138, 100, 24, 0.22)',
    isLight: true,
  };
}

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
  color: string
): void {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  ctx.beginPath();
  ctx.moveTo(cx, cy + dirY * armLen);
  ctx.lineTo(cx, cy);
  ctx.lineTo(cx + dirX * armLen, cy);
  ctx.stroke();

  const inset = armLen * 0.24;
  const innerArm = armLen * 0.56;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(cx + dirX * inset, cy + dirY * innerArm);
  ctx.lineTo(cx + dirX * inset, cy + dirY * inset);
  ctx.lineTo(cx + dirX * innerArm, cy + dirY * inset);
  ctx.stroke();

  const dSize = armLen * 0.1;
  const dx = cx + dirX * (inset * 0.52);
  const dy = cy + dirY * (inset * 0.52);
  ctx.beginPath();
  ctx.moveTo(dx, dy - dSize);
  ctx.lineTo(dx + dSize, dy);
  ctx.lineTo(dx, dy + dSize);
  ctx.lineTo(dx - dSize, dy);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawEightPointStar(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  outerR: number,
  strokeColor: string,
  fillColor: string
): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.strokeStyle = strokeColor;
  ctx.fillStyle = fillColor;
  ctx.lineWidth = 1.5;

  for (let pass = 0; pass < 2; pass++) {
    ctx.save();
    if (pass === 1) ctx.rotate(Math.PI / 4);
    const half = outerR * 0.72;
    ctx.beginPath();
    ctx.rect(-half, -half, half * 2, half * 2);
    if (pass === 0) ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
}

function drawBackgroundAndFrame(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  palette: ThemePalette
): { innerPad: number } {
  const grad = ctx.createLinearGradient(0, 0, width, height);
  grad.addColorStop(0, palette.bgStart);
  grad.addColorStop(1, palette.bgEnd);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  const glow = ctx.createRadialGradient(
    width / 2,
    height * 0.36,
    20,
    width / 2,
    height * 0.36,
    Math.min(width, height) * 0.62
  );
  glow.addColorStop(0, palette.glow);
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, width, height);

  const pad = Math.round(Math.min(width, height) * 0.042);
  const innerPad = pad + 14;

  ctx.strokeStyle = palette.borderOuter;
  ctx.lineWidth = 3;
  ctx.strokeRect(pad, pad, width - pad * 2, height - pad * 2);

  ctx.strokeStyle = palette.borderInner;
  ctx.lineWidth = 1.4;
  ctx.strokeRect(innerPad, innerPad, width - innerPad * 2, height - innerPad * 2);

  const arm = Math.round(Math.min(width, height) * 0.056);
  drawAndalusianCorner(ctx, pad, pad, 1, 1, arm, palette.accentGold);
  drawAndalusianCorner(ctx, width - pad, pad, -1, 1, arm, palette.accentGold);
  drawAndalusianCorner(ctx, pad, height - pad, 1, -1, arm, palette.accentGold);
  drawAndalusianCorner(ctx, width - pad, height - pad, -1, -1, arm, palette.accentGold);

  return { innerPad };
}

function drawDecorativeDivider(
  ctx: CanvasRenderingContext2D,
  centerX: number,
  y: number,
  halfSpan: number,
  color: string
): void {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = 1.5;

  ctx.beginPath();
  ctx.moveTo(centerX - halfSpan, y);
  ctx.lineTo(centerX - 18, y);
  ctx.moveTo(centerX + 18, y);
  ctx.lineTo(centerX + halfSpan, y);
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(centerX, y - 6);
  ctx.lineTo(centerX + 7, y);
  ctx.lineTo(centerX, y + 6);
  ctx.lineTo(centerX - 7, y);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

export function renderKidsCertificateCanvas(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  input: KidsCertificateInput,
  options: KidsCertificateRenderOptions,
  lang: AppLanguage,
  resolveSurahName: (surahNumber: number) => string
): void {
  const palette = getThemePalette(options.theme);
  const isEn = lang === 'en';
  const dir: CanvasDirection = isEn ? 'ltr' : 'rtl';
  const fmt = (n: number) => formatLocalizedDigits(n, lang);
  const stage = computeGardenStage(Math.max(0, input.stars));
  const stageName = getGardenStageDisplayName(stage.level, lang);
  const serial = computeCertificateSerial({
    childName: input.childName,
    stars: input.stars,
    masteredCount: input.masteredCount,
    issueDateIso: input.issueDateIso,
  });
  const dateLabel = formatCertificateDate(input.issueDateIso, lang);

  ctx.save();
  ctx.clearRect(0, 0, width, height);
  const { innerPad } = drawBackgroundAndFrame(ctx, width, height, palette);

  if (options.mode === 'certificate') {
    // LANDSCAPE MASTERY CERTIFICATE (1200 x 850)
    const cx = width / 2;

    // Subtle top star emblem
    drawEightPointStar(
      ctx,
      cx,
      innerPad + 54,
      26,
      palette.borderOuter,
      palette.surfaceBox
    );
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.direction = 'rtl';
    ctx.fillStyle = palette.accentGold;
    ctx.font = 'bold 26px "Amiri", serif';
    ctx.fillText('بِسْمِ ٱللَّهِ ٱلرَّحْمَـٰنِ ٱلرَّحِيمِ', cx, innerPad + 108);

    // Title
    ctx.direction = dir;
    ctx.fillStyle = palette.accentGold;
    ctx.font = 'bold 46px "Amiri", serif';
    ctx.fillText(
      isEn ? 'Certificate of Qur’an Achievement' : 'شَهَادَةُ إِتْقَانٍ وَتَمَيُّزٍ قُرْآنِيّ',
      cx,
      innerPad + 168
    );

    // Circle Subtitle
    if (input.circleTitle) {
      ctx.font = '600 20px "Cairo", sans-serif';
      ctx.fillStyle = palette.accentSecondary;
      ctx.fillText(
        isEn ? `Hifz Circle: ${input.circleTitle}` : `حلقة التحفيظ: ${input.circleTitle}`,
        cx,
        innerPad + 212
      );
    }

    drawDecorativeDivider(ctx, cx, innerPad + 244, 190, palette.borderOuter);

    // Recipient Lead-in
    ctx.font = '500 22px "Cairo", sans-serif';
    ctx.fillStyle = palette.textMuted;
    ctx.fillText(
      isEn
        ? 'This certificate is proudly awarded to'
        : 'تُمنح هذه الشهادة بكل فخر وتقدير إلى البطل',
      cx,
      innerPad + 286
    );

    // Child Name (Focal Anchor)
    ctx.fillStyle = palette.textPrimary;
    const displayName =
      input.childName.trim() || (isEn ? "Qur'an Champion" : 'بطل القرآن');
    const nameSize = displayName.length > 22 ? 48 : 60;
    ctx.font = `bold ${nameSize}px "Amiri", serif`;
    ctx.fillText(displayName, cx, innerPad + 356);

    // Achievement Statement
    const featuredSurah =
      options.featuredSurahNumber && options.featuredSurahNumber > 0
        ? resolveSurahName(options.featuredSurahNumber)
        : null;
    const statement = featuredSurah
      ? isEn
        ? `For completing memorization of ${featuredSurah} with dedication and perseverance`
        : `لإتمامه حفظ ومراجعة ${featuredSurah} بجدٍّ وإتقانٍ ومثابرة طيبة`
      : isEn
        ? `For reaching the "${stageName}" milestone (Level ${stage.level}) in the Hifz Garden`
        : `لوصوله إلى مرتبة «${stageName}» (المستوى ${fmt(stage.level)}) في حديقة الحفظ المباركة`;

    ctx.font = '600 23px "Cairo", sans-serif';
    ctx.fillStyle = palette.textSecondary;
    const statementLines = wrapArabicLines(statement, width - innerPad * 2 - 140, (s) =>
      ctx.measureText(s).width
    ).slice(0, 2);
    statementLines.forEach((line, idx) => {
      ctx.fillText(line, cx, innerPad + 422 + idx * 34);
    });

    // Optional Personal Note
    const noteY = innerPad + (statementLines.length > 1 ? 496 : 474);
    if (options.customNote?.trim()) {
      ctx.font = '500 19px "Cairo", sans-serif';
      ctx.fillStyle = palette.textMuted;
      const wrappedNote = wrapArabicLines(
        `«${options.customNote.trim()}»`,
        width - innerPad * 2 - 190,
        (s) => ctx.measureText(s).width
      ).slice(0, 2);
      wrappedNote.forEach((ln, idx) => {
        ctx.fillText(ln, cx, noteY + idx * 28);
      });
    }

    // Real 3-Stat Verification Strip (no hallucinated scores)
    const stripY = innerPad + 544;
    const stripH = 82;
    const stripW = width - innerPad * 2 - 120;
    const stripX = (width - stripW) / 2;

    traceRoundedRect(ctx, stripX, stripY, stripW, stripH, 14);
    ctx.fillStyle = palette.surfaceBox;
    ctx.fill();
    ctx.strokeStyle = palette.surfaceBorder;
    ctx.lineWidth = 1.4;
    ctx.stroke();

    const stats: Array<{ label: string; value: string }> = [
      { label: isEn ? 'Stars Earned' : 'النجوم المكتسبة', value: fmt(input.stars) },
      { label: isEn ? 'Mastered Ayahs' : 'الآيات المتقنة', value: fmt(input.masteredCount) },
      {
        label: isEn ? 'Completed Surahs' : 'السور المكتملة',
        value: fmt(input.completedSurahs.length),
      },
    ];
    if (typeof input.avgAutoAccuracyPercent === 'number') {
      stats.push({
        label: isEn ? 'Auto Accuracy' : 'متوسط الدقة',
        value: isEn
          ? `${input.avgAutoAccuracyPercent}%`
          : `${fmt(input.avgAutoAccuracyPercent)}٪`,
      });
    }

    const colW = stripW / stats.length;
    stats.forEach((item, idx) => {
      const colCenter = stripX + colW * idx + colW / 2;
      if (idx > 0) {
        ctx.strokeStyle = palette.surfaceBorder;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(stripX + colW * idx, stripY + 16);
        ctx.lineTo(stripX + colW * idx, stripY + stripH - 16);
        ctx.stroke();
      }
      ctx.font = 'bold 28px "Cairo", sans-serif';
      ctx.fillStyle = palette.accentGold;
      ctx.fillText(item.value, colCenter, stripY + 30);

      ctx.font = '600 15px "Cairo", sans-serif';
      ctx.fillStyle = palette.textMuted;
      ctx.fillText(item.label, colCenter, stripY + 59);
    });

    // Footer: Signature / Date / QR / Brand Seal
    const footerY = height - innerPad - 58;
    const hasQr = Boolean(options.qrCanvas);
    if (hasQr && options.qrCanvas) {
      const qrSize = 118;
      const qrX = isEn ? width - innerPad - qrSize - 22 : innerPad + 22;
      const qrY = height - innerPad - qrSize - 12;
      traceRoundedRect(ctx, qrX, qrY, qrSize, qrSize, 10);
      ctx.fillStyle = '#FFFFFF';
      ctx.fill();
      ctx.save();
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(options.qrCanvas, qrX + 4, qrY + 4, qrSize - 8, qrSize - 8);
      ctx.restore();
    }

    // Center Brand + Serial
    ctx.textAlign = 'center';
    ctx.font = '600 17px "Cairo", sans-serif';
    ctx.fillStyle = palette.textSecondary;
    ctx.fillText(
      isEn ? 'Bayan · Digital Qur’an Waqf' : 'تطبيق بيان · مصحف وقف رقمي',
      cx,
      footerY - 6
    );
    ctx.font = '500 14px "Cairo", sans-serif';
    ctx.fillStyle = palette.textMuted;
    ctx.fillText(`${serial}  ·  ${dateLabel}`, cx, footerY + 20);

    // Supervisor Signature side
    const sigX = isEn ? innerPad + 145 : width - innerPad - 145;
    ctx.textAlign = 'center';
    ctx.font = '600 17px "Cairo", sans-serif';
    ctx.fillStyle = palette.textPrimary;
    ctx.fillText(
      options.supervisorName?.trim() || (isEn ? 'Circle Supervisor' : 'مشرف الحلقة'),
      sigX,
      footerY - 8
    );
    ctx.strokeStyle = palette.borderOuter;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(sigX - 88, footerY + 12);
    ctx.lineTo(sigX + 88, footerY + 12);
    ctx.stroke();
    ctx.font = '500 13px "Cairo", sans-serif';
    ctx.fillStyle = palette.textMuted;
    ctx.fillText(isEn ? 'Authorized Signature' : 'اعتماد وتقدير المشرف', sigX, footerY + 30);

    ctx.restore();
    return;
  }

  // PORTRAIT PARENT PROGRESS REPORT CARD (1080 x 1350 — Ideal for WhatsApp)
  const cx = width / 2;

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.direction = dir;

  // Header emblem
  drawEightPointStar(ctx, cx, innerPad + 56, 26, palette.borderOuter, palette.surfaceBox);

  ctx.fillStyle = palette.accentGold;
  ctx.font = '700 22px "Cairo", sans-serif';
  ctx.fillText(
    isEn ? 'Parent Progress Report' : 'بطاقة تقرير ولي الأمر',
    cx,
    innerPad + 118
  );

  if (input.circleTitle) {
    ctx.fillStyle = palette.accentSecondary;
    ctx.font = '600 20px "Cairo", sans-serif';
    ctx.fillText(
      isEn ? `Circle: ${input.circleTitle}` : `الحلقة: ${input.circleTitle}`,
      cx,
      innerPad + 154
    );
  }

  // Child Name
  const displayName =
    input.childName.trim() || (isEn ? "Qur'an Champion" : 'بطل القرآن');
  ctx.fillStyle = palette.textPrimary;
  ctx.font = `bold ${displayName.length > 20 ? 48 : 58}px "Amiri", serif`;
  ctx.fillText(displayName, cx, innerPad + 226);

  ctx.font = '600 20px "Cairo", sans-serif';
  ctx.fillStyle = palette.textMuted;
  ctx.fillText(
    isEn
      ? `${stageName} (Level ${stage.level})  ·  ${dateLabel}`
      : `مرتبة ${stageName} (المستوى ${fmt(stage.level)})  ·  ${dateLabel}`,
    cx,
    innerPad + 278
  );

  drawDecorativeDivider(ctx, cx, innerPad + 318, 220, palette.borderOuter);

  // 2x2 KPI Grid
  const gridPadX = innerPad + 52;
  const gridW = width - gridPadX * 2;
  const cardGap = 20;
  const boxW = (gridW - cardGap) / 2;
  const boxH = 148;
  const gridStartY = innerPad + 356;

  const kpis: Array<{ label: string; value: string; hint: string }> = [
    {
      label: isEn ? 'Stars Earned' : 'النجوم المكتسبة',
      value: fmt(input.stars),
      hint: isEn
        ? `Next goal: ${stage.nextMilestone}`
        : `الهدف القادم: ${fmt(stage.nextMilestone)} نجمة`,
    },
    {
      label: isEn ? 'Mastered Ayahs' : 'الآيات المتقنة',
      value: fmt(input.masteredCount),
      hint: isEn
        ? `${input.completedSurahs.length} completed surahs`
        : `${fmt(input.completedSurahs.length)} سورة مكتملة`,
    },
    {
      label: isEn ? 'Reviewed Recitations' : 'التلاوات المعتمدة',
      value:
        typeof input.submissionsCount === 'number' && input.submissionsCount > 0
          ? isEn
            ? `${input.approvedCount ?? 0} / ${input.submissionsCount}`
            : `${fmt(input.approvedCount ?? 0)} / ${fmt(input.submissionsCount)}`
          : '—',
      hint:
        typeof input.pendingCount === 'number' && input.pendingCount > 0
          ? isEn
            ? `${input.pendingCount} awaiting review`
            : `${fmt(input.pendingCount)} بانتظار المراجعة`
          : isEn
            ? 'All caught up'
            : 'السجل محدّث بالكامل',
    },
    {
      label: isEn ? 'Avg Auto Accuracy' : 'متوسط الدقة الآلية',
      value:
        typeof input.avgAutoAccuracyPercent === 'number'
          ? isEn
            ? `${input.avgAutoAccuracyPercent}%`
            : `${fmt(input.avgAutoAccuracyPercent)}٪`
          : '—',
      hint:
        typeof input.totalRecitedMinutes === 'number' && input.totalRecitedMinutes > 0
          ? isEn
            ? `${input.totalRecitedMinutes} min recorded`
            : `${fmt(input.totalRecitedMinutes)} دقيقة مسجلة`
          : isEn
            ? 'Updates with voice clips'
            : 'تُحسب تلقائياً للتلاوات المحللة',
    },
  ];

  kpis.forEach((kpi, idx) => {
    const col = idx % 2;
    const row = Math.floor(idx / 2);
    const bx = gridPadX + col * (boxW + cardGap);
    const by = gridStartY + row * (boxH + cardGap);

    traceRoundedRect(ctx, bx, by, boxW, boxH, 18);
    ctx.fillStyle = palette.surfaceBox;
    ctx.fill();
    ctx.strokeStyle = palette.surfaceBorder;
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.font = '600 18px "Cairo", sans-serif';
    ctx.fillStyle = palette.textMuted;
    ctx.fillText(kpi.label, bx + boxW / 2, by + 34);

    ctx.font = 'bold 42px "Cairo", sans-serif';
    ctx.fillStyle = idx < 2 ? palette.accentGold : palette.textPrimary;
    ctx.fillText(kpi.value, bx + boxW / 2, by + 84);

    ctx.font = '500 15px "Cairo", sans-serif';
    ctx.fillStyle = palette.textSecondary;
    ctx.fillText(kpi.hint, bx + boxW / 2, by + 122);
  });

  let cursorY = gridStartY + boxH * 2 + cardGap + 34;

  // Completed Surahs Panel
  if (input.completedSurahs.length > 0) {
    const panelH = 122;
    traceRoundedRect(ctx, gridPadX, cursorY, gridW, panelH, 18);
    ctx.fillStyle = palette.surfaceBox;
    ctx.fill();
    ctx.strokeStyle = palette.surfaceBorder;
    ctx.lineWidth = 1.4;
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.font = '700 19px "Cairo", sans-serif';
    ctx.fillStyle = palette.accentGold;
    ctx.fillText(
      isEn
        ? `Completed Surah Badges (${input.completedSurahs.length})`
        : `أوسمة السور المكتملة (${fmt(input.completedSurahs.length)})`,
      cx,
      cursorY + 34
    );

    const surahNames = input.completedSurahs
      .slice(0, 8)
      .map(resolveSurahName)
      .join(isEn ? '  ·  ' : '  ·  ');
    const sLines = wrapArabicLines(surahNames, gridW - 54, (s) => {
      ctx.font = '600 20px "Cairo", sans-serif';
      return ctx.measureText(s).width;
    }).slice(0, 2);

    ctx.fillStyle = palette.textPrimary;
    ctx.font = '600 20px "Cairo", sans-serif';
    sLines.forEach((line, idx) => {
      ctx.fillText(line, cx, cursorY + 72 + idx * 28);
    });
    cursorY += panelH + 22;
  } else if (input.currentWird) {
    const panelH = 100;
    traceRoundedRect(ctx, gridPadX, cursorY, gridW, panelH, 18);
    ctx.fillStyle = palette.surfaceBox;
    ctx.fill();
    ctx.strokeStyle = palette.surfaceBorder;
    ctx.lineWidth = 1.4;
    ctx.stroke();

    const wName = resolveSurahName(input.currentWird.surahNumber);
    ctx.font = '600 18px "Cairo", sans-serif';
    ctx.fillStyle = palette.textMuted;
    ctx.fillText(isEn ? 'Current Daily Wird' : 'الورد اليومي الحالي', cx, cursorY + 34);
    ctx.font = '700 24px "Cairo", sans-serif';
    ctx.fillStyle = palette.textPrimary;
    ctx.fillText(
      isEn
        ? `${wName} (Ayahs ${input.currentWird.startAyah}–${input.currentWird.endAyah})`
        : `${wName} (الآيات ${fmt(input.currentWird.startAyah)}–${fmt(input.currentWird.endAyah)})`,
      cx,
      cursorY + 68
    );
    cursorY += panelH + 22;
  }

  // Encouraging Supervisor Note
  if (options.customNote?.trim()) {
    const noteBoxH = 132;
    traceRoundedRect(ctx, gridPadX, cursorY, gridW, noteBoxH, 18);
    ctx.fillStyle = palette.surfaceBox;
    ctx.fill();
    ctx.strokeStyle = palette.surfaceBorder;
    ctx.lineWidth = 1.4;
    ctx.stroke();

    ctx.font = '700 18px "Cairo", sans-serif';
    ctx.fillStyle = palette.accentSecondary;
    ctx.fillText(
      isEn ? 'Message to Parents' : 'رسالة تقدير لولي الأمر',
      cx,
      cursorY + 30
    );

    ctx.font = '500 21px "Cairo", sans-serif';
    ctx.fillStyle = palette.textPrimary;
    const noteLines = wrapArabicLines(
      `«${options.customNote.trim()}»`,
      gridW - 60,
      (s) => ctx.measureText(s).width
    ).slice(0, 2);
    noteLines.forEach((line, idx) => {
      ctx.fillText(line, cx, cursorY + 70 + idx * 32);
    });
  }

  // Footer with QR & Supervisor Seal
  const footerBaseY = height - innerPad - 82;
  drawDecorativeDivider(ctx, cx, footerBaseY - 48, 220, palette.borderInner);

  if (options.qrCanvas) {
    const qrSize = 148;
    const qrX = isEn ? width - innerPad - qrSize - 36 : innerPad + 36;
    const qrY = height - innerPad - qrSize - 20;
    traceRoundedRect(ctx, qrX, qrY, qrSize, qrSize, 12);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(options.qrCanvas, qrX + 5, qrY + 5, qrSize - 10, qrSize - 10);
    ctx.restore();

    const textAnchorX = isEn ? innerPad + 36 : width - innerPad - 36;
    ctx.textAlign = isEn ? 'left' : 'right';
    ctx.font = '700 22px "Cairo", sans-serif';
    ctx.fillStyle = palette.accentGold;
    ctx.fillText(
      options.supervisorName?.trim() ||
        (isEn ? 'Bayan · Digital Qur’an Waqf' : 'تطبيق بيان · مصحف وقف رقمي'),
      textAnchorX,
      qrY + 38
    );
    ctx.font = '500 18px "Cairo", sans-serif';
    ctx.fillStyle = palette.textSecondary;
    ctx.fillText(
      isEn ? 'Scan to join or follow progress' : 'امسح الرمز لمتابعة التطبيق أو الانضمام',
      textAnchorX,
      qrY + 80
    );
    ctx.font = '500 15px "Cairo", sans-serif';
    ctx.fillStyle = palette.textMuted;
    ctx.fillText(`${serial}  ·  ${dateLabel}`, textAnchorX, qrY + 116);
  } else {
    ctx.textAlign = 'center';
    ctx.font = '700 22px "Cairo", sans-serif';
    ctx.fillStyle = palette.accentGold;
    ctx.fillText(
      options.supervisorName?.trim() ||
        (isEn ? 'Bayan · Digital Qur’an Waqf' : 'تطبيق بيان · مصحف وقف رقمي'),
      cx,
      footerBaseY + 4
    );
    ctx.font = '500 16px "Cairo", sans-serif';
    ctx.fillStyle = palette.textMuted;
    ctx.fillText(`${serial}  ·  ${dateLabel}`, cx, footerBaseY + 34);
  }

  ctx.restore();
}
