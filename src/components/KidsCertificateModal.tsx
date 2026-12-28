import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Award,
  Check,
  Copy,
  Download,
  FileBarChart2,
  MessageCircle,
  Palette,
  QrCode,
  Share2,
  X,
} from 'lucide-react';
import QRCode from 'qrcode';
import { SURAHS_LIST, getSurahFullTitle } from '../data/quranMetadata';
import { useLanguage } from '../utils/i18n';
import { useModalFocusTrap } from '../utils/phase3Helpers';
import { buildCircleInviteShareUrl } from '../utils/kidsCircleInviteBuilder';
import {
  type KidsCertificateInput,
  type KidsCertificateMode,
  type KidsCertificateTheme,
  buildCertificateShareText,
  getCertificateDimensions,
  renderKidsCertificateCanvas,
  sanitizeCertificateFileName,
} from '../utils/kidsCertificateBuilder';

export interface KidsCertificateModalProps {
  isOpen: boolean;
  onClose: () => void;
  data: KidsCertificateInput | null;
  initialMode?: KidsCertificateMode;
}

const THEME_OPTIONS: Array<{
  id: KidsCertificateTheme;
  labelAr: string;
  labelEn: string;
  swatchClass: string;
}> = [
  {
    id: 'parchment',
    labelAr: 'مخطوطة ذهبية',
    labelEn: 'Parchment',
    swatchClass: 'bg-gradient-to-br from-[#FCF8EE] to-[#E6D6AE] border-[#8A6418]/40',
  },
  {
    id: 'emerald',
    labelAr: 'زمردي ملكي',
    labelEn: 'Emerald',
    swatchClass: 'bg-gradient-to-br from-[#073528] to-[#031712] border-[#D9B45A]/60',
  },
  {
    id: 'midnight',
    labelAr: 'كحلي ليلي',
    labelEn: 'Midnight',
    swatchClass: 'bg-gradient-to-br from-[#132548] to-[#09111F] border-[#D9B45A]/60',
  },
];

export const KidsCertificateModal: React.FC<KidsCertificateModalProps> = ({
  isOpen,
  onClose,
  data,
  initialMode = 'certificate',
}) => {
  const { lang, t } = useLanguage();
  const isEnglish = lang === 'en';
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const qrCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const [mode, setMode] = useState<KidsCertificateMode>(initialMode);
  const [theme, setTheme] = useState<KidsCertificateTheme>('parchment');
  const [featuredSurah, setFeaturedSurah] = useState<number>(0);
  const [supervisorName, setSupervisorName] = useState<string>('');
  const [customNote, setCustomNote] = useState<string>('');
  const [includeQr, setIncludeQr] = useState<boolean>(true);
  const [qrTick, setQrTick] = useState<number>(0);
  const [copiedText, setCopiedText] = useState<boolean>(false);
  const [shareFeedback, setShareFeedback] = useState<string | null>(null);

  useModalFocusTrap(isOpen && Boolean(data), dialogRef, onClose);

  // Sync defaults when opening for a child
  useEffect(() => {
    if (!isOpen || !data) return;
    setMode(initialMode);
    setFeaturedSurah(
      data.completedSurahs.length > 0
        ? data.completedSurahs[data.completedSurahs.length - 1]
        : 0
    );
    setCopiedText(false);
    setShareFeedback(null);
  }, [isOpen, data?.childName, initialMode]);

  const resolveSurahName = useCallback(
    (surahNumber: number): string => {
      const meta = SURAHS_LIST.find((s) => s.number === surahNumber);
      return meta
        ? getSurahFullTitle(meta, lang)
        : isEnglish
          ? `Surah ${surahNumber}`
          : `سورة ${surahNumber}`;
    },
    [lang, isEnglish]
  );

  const shareUrl = useMemo(() => {
    const origin =
      typeof window !== 'undefined' && window.location?.origin
        ? window.location.origin
        : 'https://bayan-quran.app';
    if (data?.circleCode) {
      return buildCircleInviteShareUrl(origin, data.circleCode);
    }
    return origin;
  }, [data?.circleCode]);

  // Generate high-res QR canvas whenever modal opens or target link changes
  useEffect(() => {
    if (!isOpen || !data || !includeQr) {
      qrCanvasRef.current = null;
      return;
    }
    let cancelled = false;
    const offscreen = document.createElement('canvas');
    QRCode.toCanvas(offscreen, shareUrl, {
      width: 512,
      margin: 2,
      errorCorrectionLevel: 'M',
      color: { dark: '#0f172a', light: '#ffffff' },
    })
      .then(() => {
        if (!cancelled) {
          qrCanvasRef.current = offscreen;
          setQrTick((n) => n + 1);
        }
      })
      .catch(() => {
        if (!cancelled) {
          qrCanvasRef.current = null;
        }
      });

    return () => {
      cancelled = true;
    };
  }, [isOpen, data, includeQr, shareUrl]);

  // Draw live preview canvas
  useEffect(() => {
    if (!isOpen || !data) return;
    let cancelled = false;

    const paint = async () => {
      if (typeof document !== 'undefined' && 'fonts' in document) {
        try {
          await document.fonts.ready;
        } catch {
          // Ignore fonts API errors
        }
      }
      if (cancelled) return;
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const { width, height } = getCertificateDimensions(mode);
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
      }

      renderKidsCertificateCanvas(
        ctx,
        width,
        height,
        data,
        {
          mode,
          theme,
          featuredSurahNumber: featuredSurah > 0 ? featuredSurah : null,
          supervisorName,
          customNote,
          qrCanvas: includeQr ? qrCanvasRef.current : null,
        },
        lang,
        resolveSurahName
      );
    };

    void paint();
    return () => {
      cancelled = true;
    };
  }, [
    isOpen,
    data,
    mode,
    theme,
    featuredSurah,
    supervisorName,
    customNote,
    includeQr,
    qrTick,
    lang,
    resolveSurahName,
  ]);

  if (!isOpen || !data) return null;

  const shareMessage = buildCertificateShareText(
    data,
    {
      mode,
      featuredSurahNumber: featuredSurah > 0 ? featuredSurah : null,
      supervisorName,
      customNote,
    },
    lang,
    resolveSurahName,
    shareUrl
  );

  const presetNotes = isEnglish
    ? [
        'MashaAllah! Consistent effort and beautiful recitation this week.',
        'Keep shining and reviewing your daily Wird with love.',
      ]
    : [
        'ما شاء الله، التزام جميل وتلاوة متقنة بارك الله في خطواتك.',
        'استمر في مراجعة وردك اليومي بهمة عالية وفقك الله.',
      ];

  const handleDownloadPng = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const link = document.createElement('a');
    link.download = sanitizeCertificateFileName(data.childName, mode);
    link.href = canvas.toDataURL('image/png');
    link.click();
    setShareFeedback(
      t('تم حفظ الصورة بجودة عالية على جهازك.', 'High-resolution image saved to your device.')
    );
  };

  const handleCopySummary = async () => {
    try {
      await navigator.clipboard.writeText(shareMessage);
      setCopiedText(true);
      setTimeout(() => setCopiedText(false), 2400);
    } catch {
      setShareFeedback(
        t('تعذر النسخ التلقائي، يمكنك تحميل الصورة مباشرة.', 'Could not copy automatically. Try downloading the image.')
      );
    }
  };

  const handleNativeShare = async () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    setShareFeedback(null);

    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      canvas.toBlob(async (blob) => {
        if (!blob) {
          handleDownloadPng();
          return;
        }
        const fileName = sanitizeCertificateFileName(data.childName, mode);
        const file = new File([blob], fileName, { type: 'image/png' });
        const canShareFiles =
          typeof navigator.canShare === 'function' &&
          navigator.canShare({ files: [file] });

        try {
          if (canShareFiles) {
            await navigator.share({
              title:
                mode === 'certificate'
                  ? t(`شهادة إتقان — ${data.childName}`, `Mastery Certificate — ${data.childName}`)
                  : t(`تقرير ولي الأمر — ${data.childName}`, `Progress Report — ${data.childName}`),
              text: shareMessage,
              files: [file],
            });
          } else {
            await navigator.share({
              title:
                mode === 'certificate'
                  ? t(`شهادة إتقان — ${data.childName}`, `Mastery Certificate — ${data.childName}`)
                  : t(`تقرير ولي الأمر — ${data.childName}`, `Progress Report — ${data.childName}`),
              text: shareMessage,
            });
          }
        } catch {
          // User cancelled native share sheet
        }
      }, 'image/png');
      return;
    }

    handleDownloadPng();
  };

  const whatsAppHref = `https://wa.me/?text=${encodeURIComponent(shareMessage)}`;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="kids-certificate-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-black/60 dark:bg-black/85 backdrop-blur-md"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={dialogRef}
        className="relative w-full max-w-6xl max-h-[94vh] bg-[#FBF7EE] dark:bg-[#10161f] border border-[#8A6418]/30 dark:border-slate-800 rounded-2xl shadow-2xl flex flex-col md:flex-row overflow-hidden"
      >
        {/* Controls Sidebar */}
        <div className="w-full md:w-[350px] shrink-0 p-4 sm:p-5 border-b md:border-b-0 md:border-e border-[#E3D9C3] dark:border-slate-800 bg-[#FBF7EE] dark:bg-[#10161f] flex flex-col gap-4 overflow-y-auto max-h-[48vh] md:max-h-[94vh]">
          <div className="flex items-center justify-between pb-3 border-b border-[#E3D9C3] dark:border-slate-800">
            <div className="flex items-center gap-2 min-w-0">
              <Award className="w-4 h-4 text-[#8A6418] dark:text-[#D9B45A] shrink-0" />
              <h3
                id="kids-certificate-modal-title"
                className="text-sm font-bold text-[#1B1A17] dark:text-[#F6EFDD] truncate"
              >
                {t('شهادة الإتقان وتقرير ولي الأمر', 'Certificate & Parent Report')}
              </h3>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label={t('إغلاق النافذة', 'Close modal')}
              className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-[#5E584E] dark:text-slate-400 hover:bg-[#EFE6D1] dark:hover:bg-slate-800 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Card Type Switcher */}
          <div className="space-y-1.5">
            <span className="text-xs font-semibold text-[#5E584E] dark:text-slate-400 block">
              {t('نوع البطاقة', 'Card Type')}
            </span>
            <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-[#F3E9D2]/70 dark:bg-slate-900 border border-[#D9B45A]/20 dark:border-slate-800">
              <button
                type="button"
                aria-pressed={mode === 'certificate'}
                onClick={() => setMode('certificate')}
                className={`min-h-[40px] px-2.5 py-2 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A] ${
                  mode === 'certificate'
                    ? 'bg-[#1F3A6E] text-[#F6EFDD]'
                    : 'text-[#5E584E] dark:text-slate-400 hover:text-[#1B1A17] dark:hover:text-white'
                }`}
              >
                <Award className="w-3.5 h-3.5 shrink-0" />
                <span>{t('شهادة إتقان', 'Certificate')}</span>
              </button>
              <button
                type="button"
                aria-pressed={mode === 'progress_report'}
                onClick={() => setMode('progress_report')}
                className={`min-h-[40px] px-2.5 py-2 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A] ${
                  mode === 'progress_report'
                    ? 'bg-[#1F3A6E] text-[#F6EFDD]'
                    : 'text-[#5E584E] dark:text-slate-400 hover:text-[#1B1A17] dark:hover:text-white'
                }`}
              >
                <FileBarChart2 className="w-3.5 h-3.5 shrink-0" />
                <span>{t('تقرير ولي الأمر', 'Parent Report')}</span>
              </button>
            </div>
          </div>

          {/* Theme Picker */}
          <div className="space-y-1.5">
            <span className="text-xs font-semibold text-[#5E584E] dark:text-slate-400 flex items-center gap-1.5">
              <Palette className="w-3.5 h-3.5 text-[#8A6418] dark:text-[#D9B45A]" />
              <span>{t('طابع التصميم', 'Design Theme')}</span>
            </span>
            <div className="grid grid-cols-3 gap-2">
              {THEME_OPTIONS.map((opt) => {
                const active = theme === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setTheme(opt.id)}
                    className={`min-h-[44px] p-2 rounded-xl border text-[11px] font-bold flex flex-col items-center gap-1.5 cursor-pointer transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A] ${
                      active
                        ? 'border-[#D9B45A] bg-white dark:bg-slate-900 text-[#1B1A17] dark:text-[#F6EFDD] ring-1 ring-[#D9B45A]'
                        : 'border-[#D9B45A]/20 dark:border-slate-800 bg-white/60 dark:bg-slate-950/60 text-[#5E584E] dark:text-slate-400 hover:border-[#D9B45A]/50'
                    }`}
                  >
                    <span className={`w-full h-5 rounded-md border ${opt.swatchClass}`} />
                    <span className="whitespace-nowrap">{isEnglish ? opt.labelEn : opt.labelAr}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Featured Surah Selector (certificate mode with completed surahs) */}
          {mode === 'certificate' && data.completedSurahs.length > 0 && (
            <div className="space-y-1.5">
              <label
                htmlFor="cert-featured-surah"
                className="text-xs font-semibold text-[#5E584E] dark:text-slate-400 block"
              >
                {t('الإنجاز المُبرز في الشهادة', 'Featured Achievement')}
              </label>
              <select
                id="cert-featured-surah"
                value={featuredSurah}
                onChange={(e) => setFeaturedSurah(Number(e.target.value))}
                className="w-full min-h-[40px] px-3 rounded-xl bg-white dark:bg-slate-950 border border-[#D9B45A]/30 dark:border-slate-800 text-xs text-[#1B1A17] dark:text-[#F6EFDD] focus:border-[#D9B45A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
              >
                <option value={0}>
                  {t('مرتبة حديقة الحفظ الإجمالية', 'Overall Hifz Garden Milestone')}
                </option>
                {data.completedSurahs.map((sNum) => (
                  <option key={sNum} value={sNum}>
                    {t(`إتمام حفظ ${resolveSurahName(sNum)}`, `Completed ${resolveSurahName(sNum)}`)}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Supervisor / Parent Name */}
          <div className="space-y-1.5">
            <label
              htmlFor="cert-supervisor-name"
              className="text-xs font-semibold text-[#5E584E] dark:text-slate-400 block"
            >
              {t('اسم المشرف أو المعلّم (اختياري)', 'Supervisor / Teacher Name (Optional)')}
            </label>
            <input
              id="cert-supervisor-name"
              type="text"
              maxLength={48}
              value={supervisorName}
              onChange={(e) => setSupervisorName(e.target.value)}
              placeholder={t('مثال: أ. محمد أحمد', 'e.g. Ustadh Tariq')}
              className="w-full min-h-[40px] px-3 rounded-xl bg-white dark:bg-slate-950 border border-[#D9B45A]/30 dark:border-slate-800 text-xs text-[#1B1A17] dark:text-[#F6EFDD] focus:border-[#D9B45A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
            />
          </div>

          {/* Personal Note */}
          <div className="space-y-1.5">
            <label
              htmlFor="cert-custom-note"
              className="text-xs font-semibold text-[#5E584E] dark:text-slate-400 block"
            >
              {t('رسالة تشجيعية (اختياري)', 'Encouragement Note (Optional)')}
            </label>
            <textarea
              id="cert-custom-note"
              rows={2}
              maxLength={140}
              value={customNote}
              onChange={(e) => setCustomNote(e.target.value)}
              placeholder={t('كلمة تقدير تظهر في البطاقة...', 'Short note printed on the card...')}
              className="w-full p-2.5 rounded-xl bg-white dark:bg-slate-950 border border-[#D9B45A]/30 dark:border-slate-800 text-xs text-[#1B1A17] dark:text-[#F6EFDD] focus:border-[#D9B45A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A] resize-none"
            />
            <div className="flex flex-wrap gap-1.5">
              {presetNotes.map((preset, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setCustomNote(preset)}
                  className="text-[11px] text-[#8A6418] dark:text-[#D9B45A] hover:underline cursor-pointer"
                >
                  {idx === 0
                    ? t('عبارة ثناء ١', 'Praise note 1')
                    : t('عبارة تشجيع ٢', 'Encourage note 2')}
                </button>
              ))}
            </div>
          </div>

          {/* QR Code Toggle */}
          <button
            type="button"
            aria-pressed={includeQr}
            onClick={() => setIncludeQr((v) => !v)}
            className="min-h-[42px] px-3 rounded-xl bg-white dark:bg-slate-950 border border-[#D9B45A]/25 dark:border-slate-800 flex items-center justify-between text-xs font-semibold text-[#1B1A17] dark:text-slate-200 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
          >
            <span className="flex items-center gap-2">
              <QrCode className="w-4 h-4 text-[#8A6418] dark:text-[#D9B45A]" />
              <span>
                {data.circleCode
                  ? t('إدراج رمز QR للانضمام للحلقة', 'Include Circle Join QR Code')
                  : t('إدراج رمز QR لتطبيق بيان', 'Include Bayan QR Code')}
              </span>
            </span>
            <span className={`text-[11px] font-bold ${includeQr ? 'text-emerald-700 dark:text-emerald-300' : 'text-[#6B6251] dark:text-slate-400'}`}>
              {includeQr ? t('مفعّل', 'On') : t('مغلق', 'Off')}
            </span>
          </button>
        </div>

        {/* Stage & Preview */}
        <div className="flex-1 flex flex-col bg-[#EFE7D5]/60 dark:bg-[#090d14] min-w-0 overflow-hidden">
          <div className="flex-1 flex items-center justify-center p-4 sm:p-6 overflow-auto min-h-[260px]">
            <canvas
              ref={canvasRef}
              aria-label={
                mode === 'certificate'
                  ? t(`معاينة شهادة إتقان ${data.childName}`, `Certificate preview for ${data.childName}`)
                  : t(`معاينة تقرير ولي أمر ${data.childName}`, `Progress report preview for ${data.childName}`)
              }
              className={`rounded-xl shadow-2xl border border-[#D9B45A]/30 ${
                mode === 'certificate'
                  ? 'w-full max-w-[680px] h-auto'
                  : 'max-h-[58vh] w-auto max-w-full'
              }`}
            />
          </div>

          {/* Action Bar */}
          <div className="p-4 border-t border-[#E3D9C3] dark:border-slate-800 bg-[#FBF7EE] dark:bg-[#10161f] space-y-2.5">
            {shareFeedback && (
              <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-300 text-center">
                {shareFeedback}
              </p>
            )}
            <div className="flex flex-wrap items-center justify-center sm:justify-between gap-2">
              <button
                type="button"
                onClick={handleNativeShare}
                className="flex-1 min-w-[160px] min-h-[44px] px-4 py-2.5 rounded-xl bg-[#1F3A6E] hover:bg-[#182e58] text-[#FBF7EE] text-xs font-bold flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
              >
                <Share2 className="w-4 h-4 shrink-0" />
                <span>{t('مشاركة الصورة', 'Share Image')}</span>
              </button>

              <a
                href={whatsAppHref}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[44px] px-4 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold flex items-center justify-center gap-2 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
              >
                <MessageCircle className="w-4 h-4 shrink-0" />
                <span>{t('واتساب', 'WhatsApp')}</span>
              </a>

              <button
                type="button"
                onClick={handleDownloadPng}
                className="min-h-[44px] px-4 py-2.5 rounded-xl bg-white dark:bg-slate-900 hover:bg-[#F3E9D2] dark:hover:bg-slate-800 border border-[#D9B45A]/35 dark:border-slate-700 text-xs font-bold text-[#1B1A17] dark:text-[#F6EFDD] flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
              >
                <Download className="w-4 h-4 text-[#8A6418] dark:text-[#D9B45A] shrink-0" />
                <span>{t('تحميل PNG', 'Download PNG')}</span>
              </button>

              <button
                type="button"
                onClick={handleCopySummary}
                className="min-h-[44px] px-4 py-2.5 rounded-xl bg-white dark:bg-slate-900 hover:bg-[#F3E9D2] dark:hover:bg-slate-800 border border-[#D9B45A]/35 dark:border-slate-700 text-xs font-bold text-[#1B1A17] dark:text-[#F6EFDD] flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
              >
                {copiedText ? (
                  <>
                    <Check className="w-4 h-4 text-emerald-700 dark:text-emerald-300 shrink-0" />
                    <span className="text-emerald-700 dark:text-emerald-300">
                      {t('تم النسخ', 'Copied')}
                    </span>
                  </>
                ) : (
                  <>
                    <Copy className="w-4 h-4 text-[#8A6418] dark:text-[#D9B45A] shrink-0" />
                    <span>{t('نسخ النص', 'Copy Summary')}</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
