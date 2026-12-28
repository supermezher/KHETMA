import type { AppLanguage } from './i18n';
import { formatLocalizedDigits } from './i18n';
import { wrapArabicLines } from './ayahCardHelpers';

export type InvitePosterTheme = 'parchment' | 'emerald' | 'midnight';

export interface KidsCircleInviteInput {
  circleCode: string;
  circleTitle: string;
  supervisorName: string;
  scheduleNote?: string;
}

export interface KidsCircleInviteRenderOptions {
  theme: InvitePosterTheme;
  qrCanvas?: HTMLCanvasElement | null;
  inviteUrl?: string;
}

interface PaletteConfig {
  bgTop: string;
  bgBottom: string;
  outerBorder: string;
  innerBorder: string;
  heading: string;
  body: string;
  muted: string;
  accent: string;
  accentSoft: string;
  codeBg: string;
  codeBorder: string;
  codeText: string;
  stepBg: string;
}

const PALETTES: Record<InvitePosterTheme, PaletteConfig> = {
  parchment: {
    bgTop: '#FCF8EE',
    bgBottom: '#EFE2C2',
    outerBorder: '#8A6418',
    innerBorder: 'rgba(138, 100, 24, 0.35)',
    heading: '#1B1A17',
    body: '#3D372C',
    muted: '#6B6251',
    accent: '#8A6418',
    accentSoft: 'rgba(217, 180, 90, 0.18)',
    codeBg: '#1F3A6E',
    codeBorder: '#D9B45A',
    codeText: '#FCF8EE',
    stepBg: 'rgba(255, 255, 255, 0.72)',
  },
  emerald: {
    bgTop: '#073528',
    bgBottom: '#031712',
    outerBorder: '#D9B45A',
    innerBorder: 'rgba(217, 180, 90, 0.38)',
    heading: '#FCF8EE',
    body: '#E5EFEA',
    muted: '#A6C4B6',
    accent: '#D9B45A',
    accentSoft: 'rgba(217, 180, 90, 0.14)',
    codeBg: 'rgba(255, 255, 255, 0.08)',
    codeBorder: '#D9B45A',
    codeText: '#F6EFDD',
    stepBg: 'rgba(255, 255, 255, 0.06)',
  },
  midnight: {
    bgTop: '#152A52',
    bgBottom: '#0A1324',
    outerBorder: '#D9B45A',
    innerBorder: 'rgba(217, 180, 90, 0.38)',
    heading: '#FCF8EE',
    body: '#E3E9F4',
    muted: '#A7B6D1',
    accent: '#D9B45A',
    accentSoft: 'rgba(217, 180, 90, 0.14)',
    codeBg: 'rgba(255, 255, 255, 0.08)',
    codeBorder: '#D9B45A',
    codeText: '#FCF8EE',
    stepBg: 'rgba(255, 255, 255, 0.06)',
  },
};

export function getInvitePosterDimensions(): { width: number; height: number } {
  return { width: 1080, height: 1350 };
}

export function buildCircleInviteShareUrl(origin: string, circleCode: string): string {
  const digits = String(circleCode || '').replace(/[^0-9]/g, '').slice(0, 6);
  const safeOrigin = String(origin || '').replace(/\/+$/, '');
  if (digits.length !== 6) return safeOrigin || '/';
  return `${safeOrigin}/?tab=kids&circle=${digits}`;
}

export function sanitizeInviteFileName(circleTitle: string, circleCode: string): string {
  const digits = String(circleCode || '').replace(/[^0-9]/g, '').slice(0, 6) || 'circle';
  const cleaned = String(circleTitle || '')
    .trim()
    .replace(/[\\/:*?"<>|]+/g, '')
    .replace(/\s+/g, '-')
    .slice(0, 32);
  return cleaned ? `Bayan-Circle-Invite-${digits}-${cleaned}.png` : `Bayan-Circle-Invite-${digits}.png`;
}

export function buildCircleInviteShareText(
  input: KidsCircleInviteInput,
  inviteUrl: string,
  lang: AppLanguage
): string {
  const code = String(input.circleCode || '').replace(/[^0-9]/g, '').slice(0, 6);
  const title = input.circleTitle.trim() || (lang === 'en' ? 'Kids Hifz Circle' : 'حلقة تحفيظ الصغار');
  const supervisor = input.supervisorName.trim();
  const note = input.scheduleNote?.trim();

  if (lang === 'en') {
    const lines = [
      `Join our Qur'an Hifz Circle on Bayan: ${title}`,
      ...(supervisor ? [`Supervisor: ${supervisor}`] : []),
      ...(note ? [`Schedule: ${note}`] : []),
      `Circle Code: ${code}`,
      `Direct child join link: ${inviteUrl}`,
    ];
    return lines.join('\n');
  }

  const lines = [
    `دعوة للانضمام إلى حلقة تحفيظ الصغار في تطبيق بَيَان: ${title}`,
    ...(supervisor ? [`بإشراف: ${supervisor}`] : []),
    ...(note ? [`موعد الحلقة: ${note}`] : []),
    `كود الحلقة: ${code}`,
    `رابط الانضمام المباشر للأطفال: ${inviteUrl}`,
  ];
  return lines.join('\n');
}

function drawRoundedRect(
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

function drawEightPointStar(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  outerR: number,
  color: string,
  alpha = 0.25
): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.fillStyle = color;
  ctx.globalAlpha = alpha;
  for (let i = 0; i < 2; i += 1) {
    ctx.rotate((Math.PI / 4) * i);
    ctx.fillRect(-outerR * 0.72, -outerR * 0.72, outerR * 1.44, outerR * 1.44);
  }
  ctx.restore();
}

export function renderCircleInviteCanvas(
  canvas: HTMLCanvasElement,
  input: KidsCircleInviteInput,
  options: KidsCircleInviteRenderOptions,
  lang: AppLanguage
): void {
  const { width, height } = getInvitePosterDimensions();
  if (canvas.width !== width) canvas.width = width;
  if (canvas.height !== height) canvas.height = height;

  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const isEn = lang === 'en';
  const palette = PALETTES[options.theme] || PALETTES.parchment;

  // 1. Background gradient
  const grad = ctx.createLinearGradient(0, 0, 0, height);
  grad.addColorStop(0, palette.bgTop);
  grad.addColorStop(1, palette.bgBottom);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  // Subtle geometric ambient stars
  drawEightPointStar(ctx, 130, 130, 42, palette.outerBorder, 0.14);
  drawEightPointStar(ctx, width - 130, 130, 42, palette.outerBorder, 0.14);
  drawEightPointStar(ctx, 130, height - 130, 42, palette.outerBorder, 0.14);
  drawEightPointStar(ctx, width - 130, height - 130, 42, palette.outerBorder, 0.14);

  // 2. Double manuscript border
  ctx.strokeStyle = palette.outerBorder;
  ctx.lineWidth = 6;
  drawRoundedRect(ctx, 44, 44, width - 88, height - 88, 36);
  ctx.stroke();

  ctx.strokeStyle = palette.innerBorder;
  ctx.lineWidth = 2;
  drawRoundedRect(ctx, 64, 64, width - 128, height - 128, 28);
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.direction = isEn ? 'ltr' : 'rtl';

  // 3. Brand header pill-free minimal crest
  ctx.fillStyle = palette.accent;
  ctx.font = 'bold 28px "Noto Kufi Arabic", "Cairo", sans-serif';
  ctx.fillText(isEn ? 'BAYAN  ·  KIDS HIFZ OASIS' : 'بَيَان  ·  وَاحَةُ تَحْفِيظِ الصِّغَارِ', width / 2, 136);

  // Hairline divider with center diamond
  ctx.strokeStyle = palette.innerBorder;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(220, 180);
  ctx.lineTo(width / 2 - 24, 180);
  ctx.moveTo(width / 2 + 24, 180);
  ctx.lineTo(width - 220, 180);
  ctx.stroke();
  drawEightPointStar(ctx, width / 2, 180, 10, palette.accent, 0.9);

  // 4. Invitation Headline & Circle Name
  ctx.fillStyle = palette.muted;
  ctx.font = '600 28px "Noto Kufi Arabic", "Cairo", sans-serif';
  ctx.fillText(
    isEn ? 'You are warmly invited to join' : 'دَعْوَةٌ لِلانْضِمَامِ إِلَى حَلْقَةِ',
    width / 2,
    246
  );

  const safeTitle =
    input.circleTitle.trim() || (isEn ? 'Kids Hifz Circle' : 'حلقة تحفيظ الصغار');
  ctx.fillStyle = palette.heading;
  ctx.font = 'bold 54px "Noto Kufi Arabic", "Cairo", sans-serif';
  const titleLines = wrapArabicLines(
    safeTitle,
    width - 190,
    (str) => ctx.measureText(str).width
  ).slice(0, 2);
  let yCursor = 324;
  for (const line of titleLines) {
    ctx.fillText(line, width / 2, yCursor);
    yCursor += 74;
  }

  // Supervisor line
  if (input.supervisorName.trim()) {
    ctx.fillStyle = palette.accent;
    ctx.font = 'bold 30px "Noto Kufi Arabic", "Cairo", sans-serif';
    ctx.fillText(
      isEn
        ? `Supervised by: ${input.supervisorName.trim()}`
        : `بإشراف: ${input.supervisorName.trim()}`,
      width / 2,
      yCursor + 10
    );
    yCursor += 56;
  }

  // Optional schedule note
  if (input.scheduleNote && input.scheduleNote.trim()) {
    ctx.fillStyle = palette.body;
    ctx.font = '600 25px "Noto Kufi Arabic", "Cairo", sans-serif';
    const noteLines = wrapArabicLines(
      input.scheduleNote.trim(),
      width - 220,
      (str) => ctx.measureText(str).width
    ).slice(0, 2);
    for (const line of noteLines) {
      ctx.fillText(line, width / 2, yCursor + 6);
      yCursor += 38;
    }
  }

  // 5. QR Code White Card (always crisp white for maximum scan reliability)
  const qrBoxSize = 360;
  const qrCardSize = qrBoxSize + 48;
  const qrCardX = (width - qrCardSize) / 2;
  const qrCardY = Math.max(468, yCursor + 26);

  ctx.fillStyle = '#FFFFFF';
  drawRoundedRect(ctx, qrCardX, qrCardY, qrCardSize, qrCardSize, 28);
  ctx.fill();
  ctx.strokeStyle = palette.outerBorder;
  ctx.lineWidth = 3;
  ctx.stroke();

  if (options.qrCanvas) {
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(options.qrCanvas, qrCardX + 24, qrCardY + 24, qrBoxSize, qrBoxSize);
    ctx.restore();
  } else {
    ctx.fillStyle = '#6B6251';
    ctx.font = '600 24px "Noto Kufi Arabic", sans-serif';
    ctx.fillText('QR', width / 2, qrCardY + qrCardSize / 2);
  }

  // Caption under QR
  const codeBoxY = qrCardY + qrCardSize + 36;
  ctx.fillStyle = palette.muted;
  ctx.font = '600 23px "Noto Kufi Arabic", "Cairo", sans-serif';
  ctx.fillText(
    isEn ? 'Scan with your phone camera to join directly' : 'امسح الرمز بكاميرا الجوال للانضمام المباشر للطفل',
    width / 2,
    codeBoxY
  );

  // 6. Prominent 6-Digit Circle Code Banner
  const digits = String(input.circleCode || '').replace(/[^0-9]/g, '').slice(0, 6);
  const spacedDigits = digits.split('').join('  ');
  const codeCardW = 540;
  const codeCardH = 126;
  const codeCardX = (width - codeCardW) / 2;
  const codeCardY = codeBoxY + 34;

  ctx.fillStyle = palette.codeBg;
  drawRoundedRect(ctx, codeCardX, codeCardY, codeCardW, codeCardH, 24);
  ctx.fill();
  ctx.strokeStyle = palette.codeBorder;
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.fillStyle = palette.codeBorder;
  ctx.font = 'bold 21px "Noto Kufi Arabic", "Cairo", sans-serif';
  ctx.fillText(isEn ? 'CIRCLE JOIN CODE' : 'كود الانضمام للحلقة', width / 2, codeCardY + 34);

  ctx.direction = 'ltr';
  ctx.fillStyle = palette.codeText;
  ctx.font = 'bold 54px "Courier New", ui-monospace, monospace';
  ctx.fillText(spacedDigits || '------', width / 2, codeCardY + 86);
  ctx.direction = isEn ? 'ltr' : 'rtl';

  // 7. Three Simple Steps Strip
  const stepsY = codeCardY + codeCardH + 40;
  const stepsW = width - 190;
  const stepsH = 114;
  const stepsX = (width - stepsW) / 2;
  ctx.fillStyle = palette.stepBg;
  drawRoundedRect(ctx, stepsX, stepsY, stepsW, stepsH, 20);
  ctx.fill();
  ctx.strokeStyle = palette.innerBorder;
  ctx.lineWidth = 1.5;
  ctx.stroke();

  const steps = isEn
    ? ['1. Scan QR or enter code', '2. Type child name', '3. Listen & submit recitation']
    : ['١. امسح الرمز أو أدخل الكود', '٢. اكتب اسم الطفل', '٣. ابدأ الورد والتسميع'];
  const colW = stepsW / 3;
  ctx.fillStyle = palette.heading;
  ctx.font = 'bold 22px "Noto Kufi Arabic", "Cairo", sans-serif';
  for (let i = 0; i < 3; i += 1) {
    const idx = isEn ? i : 2 - i;
    const cx = stepsX + colW * idx + colW / 2;
    ctx.fillText(steps[i], cx, stepsY + stepsH / 2);
  }

  // 8. Footer URL & watermark
  ctx.fillStyle = palette.muted;
  ctx.direction = 'ltr';
  ctx.font = '600 19px ui-monospace, SFMono-Regular, monospace';
  const cleanUrl = (options.inviteUrl || '').replace(/^https?:\/\//, '').slice(0, 62);
  if (cleanUrl) {
    ctx.fillText(cleanUrl, width / 2, height - 118);
  }

  ctx.direction = isEn ? 'ltr' : 'rtl';
  ctx.fillStyle = palette.accent;
  ctx.font = '600 20px "Noto Kufi Arabic", "Cairo", sans-serif';
  const yearLabel = formatLocalizedDigits(new Date().getFullYear(), lang);
  ctx.fillText(
    isEn
      ? `Bayan Qur'an · Safe & Ad-Free · ${yearLabel}`
      : `تطبيق بَيَان للقرآن الكريم · بيئة آمنة بدون إعلانات · ${yearLabel}`,
    width / 2,
    height - 84
  );
}
