import React, { useRef } from 'react';
import { Keyboard, Hand, X, Sparkles } from 'lucide-react';
import { useLanguage } from '../utils/i18n';
import { useModalFocusTrap } from '../utils/phase3Helpers';

interface ReaderShortcutsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const ReaderShortcutsModal: React.FC<ReaderShortcutsModalProps> = ({
  isOpen,
  onClose,
}) => {
  const { t, dir } = useLanguage();
  const dialogCardRef = useRef<HTMLDivElement | null>(null);

  useModalFocusTrap(isOpen, dialogCardRef, onClose);

  if (!isOpen) return null;

  const keyboardShortcuts = [
    {
      keys: ['Space'],
      action: t('تشغيل أو إيقاف التلاوة الصوتية', 'Play or pause audio recitation'),
    },
    {
      keys: [dir === 'rtl' ? '←' : '→'],
      action: t('الانتقال إلى الصفحة أو الآية التالية', 'Next Mus’haf page or Ayah'),
    },
    {
      keys: [dir === 'rtl' ? '→' : '←'],
      action: t('العودة إلى الصفحة أو الآية السابقة', 'Previous Mus’haf page or Ayah'),
    },
    {
      keys: ['F'],
      action: t('تفعيل أو إلغاء القراءة الصافية (ملء الشاشة)', 'Toggle distraction-free fullscreen'),
    },
    {
      keys: ['?'],
      action: t('فتح دليل الاختصارات والإيماءات', 'Open shortcuts & gestures guide'),
    },
    {
      keys: ['Esc'],
      action: t('إغلاق القوائم المنبثقة أو الخروج من ملء الشاشة', 'Close overlays or exit fullscreen'),
    },
  ];

  const touchGestures = [
    {
      gesture: t('سحب أفقي يميناً أو يساراً', 'Horizontal Swipe Left / Right'),
      action: t('تقليب صفحات المصحف الشريف بسرعة', 'Flip between Mus’haf pages'),
    },
    {
      gesture: t('تكبير بإصبعين (Pinch)', 'Two-Finger Pinch'),
      action: t('ضبط حجم خط الآيات مباشرة أثناء القراءة', 'Adjust Quran text size live while reading'),
    },
    {
      gesture: t('نقرة واحدة في وسط الصفحة', 'Single Tap on Canvas'),
      action: t('إظهار أو إخفاء القوائم للقراءة الصافية', 'Toggle header & dock visibility'),
    },
    {
      gesture: t('ضغطة مطولة أو النقر على رقم الآية ﴿١﴾', 'Long-Press or Tap Verse Marker ﴿١﴾'),
      action: t('قائمة الآية السريعة (التفسير، الاستماع، النسخ، البطاقة)', 'Quick Ayah menu (Tafsir, Audio, Copy, Share)'),
    },
  ];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="reader-shortcuts-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/60 dark:bg-black/80 backdrop-blur-sm animate-in fade-in duration-150"
    >
      <div
        ref={dialogCardRef}
        className="relative w-full max-w-xl max-h-[88vh] bg-[#FBF7EE] dark:bg-[#10161f] border border-[#8A6418]/30 dark:border-[#D9B45A]/30 rounded-3xl shadow-2xl flex flex-col overflow-hidden"
      >
        <div className="p-4 sm:p-5 border-b border-[#E3D9C3] dark:border-slate-800 bg-[#EFE6D1]/70 dark:bg-[#0c1118] flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-[#1F3A6E]/10 dark:bg-[#1F3A6E]/50 border border-[#1F3A6E]/25 dark:border-[#648CD4]/40 flex items-center justify-center text-[#8A6418] dark:text-[#D9B45A] shrink-0">
              <Keyboard className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h3
                id="reader-shortcuts-title"
                className="font-bold text-[#1B1A17] dark:text-[#F6EFDD] text-base sm:text-lg truncate"
              >
                {t('دليل اختصارات القراءة والإيماءات', 'Reader Shortcuts & Touch Gestures')}
              </h3>
              <p className="text-xs text-[#5C5549] dark:text-slate-400 truncate">
                {t('لتحكم أسرع وأسلس بالمصحف على الحاسوب والجوال', 'Quick keyboard and touch navigation inside the Mus’haf')}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label={t('إغلاق الدليل', 'Close guide')}
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-[#5C5549] dark:text-slate-300 hover:text-[#1B1A17] dark:hover:text-white hover:bg-[#EFE6D1] dark:hover:bg-slate-800 transition-colors cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-4 sm:p-5 overflow-y-auto space-y-5">
          {/* Keyboard Shortcuts */}
          <section className="space-y-2.5">
            <div className="flex items-center gap-2 text-xs font-bold text-[#1F3A6E] dark:text-[#648CD4]">
              <Keyboard className="w-4 h-4 shrink-0" />
              <span>{t('اختصارات لوحة المفاتيح', 'Keyboard Shortcuts')}</span>
            </div>
            <div className="divide-y divide-[#E3D9C3] dark:divide-slate-800 rounded-2xl border border-[#E3D9C3] dark:border-slate-800 bg-[#F6EFDD]/70 dark:bg-slate-950/65">
              {keyboardShortcuts.map((item) => (
                <div
                  key={item.keys.join('+')}
                  className="px-3.5 py-2.5 flex items-center justify-between gap-3 text-xs"
                >
                  <span className="text-[#1B1A17] dark:text-slate-200 font-medium leading-relaxed">
                    {item.action}
                  </span>
                  <div className="flex items-center gap-1 shrink-0" dir="ltr">
                    {item.keys.map((k) => (
                      <kbd
                        key={k}
                        className="px-2.5 py-1 rounded-lg bg-[#FBF7EE] dark:bg-slate-900 border border-[#8A6418]/30 dark:border-slate-700 font-mono text-[11px] font-bold text-[#8A6418] dark:text-[#D9B45A] shadow-xs"
                      >
                        {k}
                      </kbd>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Touch Gestures */}
          <section className="space-y-2.5">
            <div className="flex items-center gap-2 text-xs font-bold text-[#8A6418] dark:text-[#D9B45A]">
              <Hand className="w-4 h-4 shrink-0" />
              <span>{t('إيماءات اللمس على الشاشات', 'Touch Gestures')}</span>
            </div>
            <div className="divide-y divide-[#E3D9C3] dark:divide-slate-800 rounded-2xl border border-[#E3D9C3] dark:border-slate-800 bg-[#F6EFDD]/70 dark:bg-slate-950/65">
              {touchGestures.map((item) => (
                <div
                  key={item.gesture}
                  className="px-3.5 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-xs"
                >
                  <span className="font-bold text-[#1B1A17] dark:text-[#F6EFDD]">
                    {item.gesture}
                  </span>
                  <span className="text-[#5C5549] dark:text-slate-300">
                    {item.action}
                  </span>
                </div>
              ))}
            </div>
          </section>
        </div>

        <div className="p-3.5 sm:p-4 border-t border-[#E3D9C3] dark:border-slate-800 bg-[#EFE6D1]/70 dark:bg-slate-950/90 flex items-center justify-between text-xs text-[#5C5549] dark:text-slate-400">
          <span className="flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-[#8A6418] dark:text-[#D9B45A]" />
            <span>{t('تعمل الاختصارات خارج حقول البحث', 'Shortcuts work outside text inputs')}</span>
          </span>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] px-4 py-2 rounded-xl bg-[#1F3A6E] hover:bg-[#2E5499] text-[#F6EFDD] font-bold transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
          >
            {t('حسناً', 'Got it')}
          </button>
        </div>
      </div>
    </div>
  );
};
