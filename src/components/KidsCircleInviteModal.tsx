import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  MessageCircle,
  Printer,
  QrCode,
  Share2,
  X,
} from 'lucide-react';
import QRCode from 'qrcode';
import { useLanguage } from '../utils/i18n';
import { useModalFocusTrap } from '../utils/phase3Helpers';
import {
  type InvitePosterTheme,
  buildCircleInviteShareText,
  buildCircleInviteShareUrl,
  getInvitePosterDimensions,
  renderCircleInviteCanvas,
  sanitizeInviteFileName,
} from '../utils/kidsCircleInviteBuilder';

export interface KidsCircleInviteModalProps {
  isOpen: boolean;
  onClose: () => void;
  circleCode: string;
  circleTitle: string;
  supervisorName: string;
}

const THEME_OPTIONS: Array<{
  id: InvitePosterTheme;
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
    swatchClass: 'bg-gradient-to-br from-[#152A52] to-[#0A1324] border-[#D9B45A]/60',
  },
];

export const KidsCircleInviteModal: React.FC<KidsCircleInviteModalProps> = ({
  isOpen,
  onClose,
  circleCode,
  circleTitle,
  supervisorName,
}) => {
  const { lang } = useLanguage();
  const isEnglish = lang === 'en';
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const qrCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const [theme, setTheme] = useState<InvitePosterTheme>('parchment');
  const [scheduleNote, setScheduleNote] = useState<string>('');
  const [qrTick, setQrTick] = useState<number>(0);
  const [copiedText, setCopiedText] = useState<boolean>(false);
  const [notice, setNotice] = useState<string | null>(null);

  useModalFocusTrap(isOpen, dialogRef, onClose);

  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  const inviteUrl = useMemo(
    () => buildCircleInviteShareUrl(origin, circleCode),
    [origin, circleCode]
  );

  const shareText = useMemo(
    () =>
      buildCircleInviteShareText(
        { circleCode, circleTitle, supervisorName, scheduleNote },
        inviteUrl,
        lang
      ),
    [circleCode, circleTitle, supervisorName, scheduleNote, inviteUrl, lang]
  );

  useEffect(() => {
    if (!isOpen) return;
    setCopiedText(false);
    setNotice(null);
    const qrCanvas = document.createElement('canvas');
    QRCode.toCanvas(
      qrCanvas,
      inviteUrl,
      {
        width: 360,
        margin: 1,
        errorCorrectionLevel: 'M',
        color: {
          dark: '#10161f',
          light: '#FFFFFF',
        },
      },
      (err) => {
        if (!err) {
          qrCanvasRef.current = qrCanvas;
          setQrTick((n) => n + 1);
        }
      }
    );
  }, [isOpen, inviteUrl]);

  useEffect(() => {
    if (!isOpen || !canvasRef.current) return;
    renderCircleInviteCanvas(
      canvasRef.current,
      { circleCode, circleTitle, supervisorName, scheduleNote },
      {
        theme,
        qrCanvas: qrCanvasRef.current,
        inviteUrl,
      },
      lang
    );
  }, [isOpen, circleCode, circleTitle, supervisorName, scheduleNote, theme, inviteUrl, lang, qrTick]);

  if (!isOpen) return null;

  const dims = getInvitePosterDimensions();

  const handleDownloadPng = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const url = canvas.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = url;
    a.download = sanitizeInviteFileName(circleTitle, circleCode);
    document.body.appendChild(a);
    a.click();
    a.remove();
    setNotice(
      isEnglish
        ? 'Invite poster downloaded as PNG.'
        : 'تم تنزيل بطاقة الدعوة كصورة عالية الدقة.'
    );
  };

  const handlePrintPoster = () => {
    const canvas = canvasRef.current;
    if (!canvas || typeof document === 'undefined') return;
    const dataUrl = canvas.toDataURL('image/png');
    const iframe = document.createElement('iframe');
    iframe.style.position = 'fixed';
    iframe.style.right = '0';
    iframe.style.bottom = '0';
    iframe.style.width = '0';
    iframe.style.height = '0';
    iframe.style.border = '0';
    iframe.setAttribute('aria-hidden', 'true');
    document.body.appendChild(iframe);

    const doc = iframe.contentDocument || iframe.contentWindow?.document;
    if (!doc) {
      iframe.remove();
      return;
    }

    const html = `<!doctype html><html><head><meta charset="utf-8"><title>${isEnglish ? 'Circle Invite' : 'بطاقة دعوة الحلقة'}</title>
      <style>
        @page { size: portrait; margin: 10mm; }
        body { margin: 0; display: flex; align-items: center; justify-content: center; background: #fff; }
        img { max-width: 100%; max-height: 96vh; height: auto; display: block; }
      </style></head><body><img id="poster" alt="Invite Poster" /></body></html>`;
    doc.open();
    doc.write(html);
    doc.close();

    const img = doc.getElementById('poster') as HTMLImageElement | null;
    if (img) {
      img.onload = () => {
        iframe.contentWindow?.focus();
        iframe.contentWindow?.print();
        setTimeout(() => iframe.remove(), 1500);
      };
      img.src = dataUrl;
    } else {
      iframe.remove();
    }
  };

  const handleCopyShareMessage = async () => {
    try {
      await navigator.clipboard.writeText(shareText);
      setCopiedText(true);
      setNotice(
        isEnglish
          ? 'Invitation message copied for WhatsApp groups.'
          : 'تم نسخ رسالة الدعوة جاهزة للإرسال في واتساب.'
      );
      setTimeout(() => setCopiedText(false), 2500);
    } catch {
      setNotice(
        isEnglish
          ? 'Could not copy automatically. Please copy the link manually.'
          : 'تعذر النسخ التلقائي. يمكنك نسخ الرابط يدوياً.'
      );
    }
  };

  const handleShareNative = async () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        const blob = await new Promise<Blob | null>((resolve) =>
          canvas.toBlob((b) => resolve(b), 'image/png')
        );
        if (blob) {
          const file = new File([blob], sanitizeInviteFileName(circleTitle, circleCode), {
            type: 'image/png',
          });
          if (typeof navigator.canShare === 'function' && navigator.canShare({ files: [file] })) {
            await navigator.share({
              files: [file],
              title: circleTitle,
              text: shareText,
            });
            return;
          }
        }
        await navigator.share({ title: circleTitle, text: shareText, url: inviteUrl });
        return;
      } catch {
        // User cancelled or share unsupported; fall through to download
      }
    }
    handleDownloadPng();
  };

  return (
    <div
      className="fixed inset-0 z-[65] flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-in fade-in duration-150"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        dir={isEnglish ? 'ltr' : 'rtl'}
        aria-labelledby="circle-invite-modal-title"
        className="w-full max-w-4xl max-h-[90vh] flex flex-col bg-[#FBF7EE] dark:bg-[#10161f] border border-[#D9B45A]/45 rounded-2xl shadow-2xl overflow-hidden text-[#1B1A17] dark:text-[#F6EFDD]"
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-[#D9B45A]/25 dark:border-slate-800 flex items-center justify-between bg-[#F4ECDA]/60 dark:bg-slate-900/60 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#1F3A6E]/10 dark:bg-[#1F3A6E]/45 border border-[#D9B45A]/35 flex items-center justify-center text-[#8A6418] dark:text-[#D9B45A]">
              <QrCode className="w-5 h-5" />
            </div>
            <div>
              <h2 id="circle-invite-modal-title" className="font-bold text-sm sm:text-base font-kufi">
                {isEnglish ? 'Printable Circle Invite Poster' : 'بطاقة دعوة الحلقة القابلة للطباعة (QR)'}
              </h2>
              <p className="text-[11px] text-[#5C5549] dark:text-slate-400">
                {isEnglish
                  ? 'Uses only the public child join link — never includes your secret admin key.'
                  : 'تستخدم رابط انضمام الأطفال العام فقط دون تضمين مفتاح المشرف السري.'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={isEnglish ? 'Close' : 'إغلاق'}
            className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg text-[#5C5549] dark:text-slate-400 hover:bg-[#EFE6D1] dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 overflow-y-auto flex-1 grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Preview Column */}
          <div className="lg:col-span-7 flex flex-col items-center">
            <div className="w-full max-w-[380px] rounded-2xl overflow-hidden border border-[#D9B45A]/35 shadow-lg bg-white dark:bg-slate-950">
              <canvas
                ref={canvasRef}
                width={dims.width}
                height={dims.height}
                className="w-full h-auto block"
              />
            </div>
          </div>

          {/* Controls Column */}
          <div className="lg:col-span-5 space-y-4">
            {/* Theme Selector */}
            <div className="space-y-2">
              <div className="text-xs font-bold text-[#1B1A17] dark:text-[#F6EFDD]">
                {isEnglish ? 'Poster Theme' : 'تصميم البطاقة'}
              </div>
              <div className="grid grid-cols-3 gap-2">
                {THEME_OPTIONS.map((opt) => {
                  const selected = theme === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setTheme(opt.id)}
                      className={`p-2 rounded-xl border text-center transition-all cursor-pointer flex flex-col items-center gap-1.5 ${
                        selected
                          ? 'border-[#8A6418] dark:border-[#D9B45A] bg-[#F4ECDA]/80 dark:bg-slate-800/80 ring-1 ring-[#D9B45A]'
                          : 'border-[#D9B45A]/25 dark:border-slate-800 bg-white dark:bg-slate-950/60 hover:border-[#D9B45A]/50'
                      }`}
                    >
                      <span className={`w-7 h-7 rounded-lg border ${opt.swatchClass}`} />
                      <span className="text-[11px] font-bold leading-tight">
                        {isEnglish ? opt.labelEn : opt.labelAr}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Optional schedule note */}
            <div className="space-y-1.5">
              <label
                htmlFor="invite-schedule-note"
                className="block text-xs font-bold text-[#1B1A17] dark:text-[#F6EFDD]"
              >
                {isEnglish ? 'Schedule / Note (Optional)' : 'موعد الحلقة أو ملاحظة قصيرة (اختياري)'}
              </label>
              <input
                id="invite-schedule-note"
                type="text"
                maxLength={80}
                value={scheduleNote}
                onChange={(e) => setScheduleNote(e.target.value)}
                placeholder={
                  isEnglish
                    ? 'e.g. Daily review after Asr prayer'
                    : 'مثلاً: مراجعة يومية بعد صلاة العصر'
                }
                className="w-full min-h-[42px] px-3.5 py-2 rounded-xl bg-white dark:bg-slate-950 border border-[#D9B45A]/30 dark:border-slate-700 text-xs text-[#1B1A17] dark:text-[#F6EFDD] focus:border-[#D9B45A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
              />
            </div>

            {/* Action Buttons */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-2.5 pt-1">
              <button
                type="button"
                onClick={handleDownloadPng}
                className="min-h-[44px] px-4 rounded-xl bg-[#D9B45A] hover:bg-[#c9a349] text-[#1B1A17] text-xs font-bold flex items-center justify-center gap-2 cursor-pointer"
              >
                <Download className="w-4 h-4" />
                <span>{isEnglish ? 'Download Poster (PNG)' : 'تنزيل البطاقة (صورة عالية الدقة)'}</span>
              </button>

              <button
                type="button"
                onClick={handlePrintPoster}
                className="min-h-[44px] px-4 rounded-xl bg-[#1F3A6E] hover:bg-[#192f59] text-[#F6EFDD] text-xs font-bold flex items-center justify-center gap-2 cursor-pointer"
              >
                <Printer className="w-4 h-4 text-[#D9B45A]" />
                <span>{isEnglish ? 'Print Mosque Poster' : 'طباعة البطاقة للمسجد / الفصل'}</span>
              </button>

              <button
                type="button"
                onClick={() => void handleCopyShareMessage()}
                className="min-h-[44px] px-4 rounded-xl bg-white dark:bg-slate-950 hover:bg-[#F4ECDA]/70 dark:hover:bg-slate-900 border border-[#D9B45A]/35 text-[#1B1A17] dark:text-[#F6EFDD] text-xs font-bold flex items-center justify-center gap-2 cursor-pointer"
              >
                {copiedText ? (
                  <>
                    <Check className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                    <span>{isEnglish ? 'WhatsApp Text Copied' : 'تم نسخ نص الدعوة لواتساب'}</span>
                  </>
                ) : (
                  <>
                    <MessageCircle className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                    <span>{isEnglish ? 'Copy WhatsApp Invite Text' : 'نسخ نص الدعوة لمجموعات واتساب'}</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => void handleShareNative()}
                className="min-h-[42px] px-4 rounded-xl bg-white dark:bg-slate-950 hover:bg-[#F4ECDA]/70 dark:hover:bg-slate-900 border border-[#D9B45A]/25 text-[#5C5549] dark:text-slate-300 text-xs font-bold flex items-center justify-center gap-2 cursor-pointer"
              >
                <Share2 className="w-4 h-4" />
                <span>{isEnglish ? 'Share Image' : 'مشاركة مباشرة'}</span>
              </button>
            </div>

            {notice && (
              <div
                role="status"
                className="p-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/35 text-emerald-800 dark:text-emerald-200 text-xs font-semibold flex items-center gap-2"
              >
                <Copy className="w-3.5 h-3.5 shrink-0" />
                <span>{notice}</span>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
