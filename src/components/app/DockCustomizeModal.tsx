import React, { useRef } from 'react';
import { Settings, X } from 'lucide-react';
import { CircularDockItem } from '../CircularGlassDock';
import { formatLocalizedDigits, useLanguage } from '../../utils/i18n';
import { useModalFocusTrap } from '../../utils/phase3Helpers';
import { DEFAULT_CUSTOM_DOCK_ORDER } from '../../utils/userBackup';

interface DockCustomizeModalProps {
  isOpen: boolean;
  items: CircularDockItem[];
  onUpdateOrder: (nextOrder: string[]) => void;
  onClose: () => void;
}

export const DockCustomizeModal: React.FC<DockCustomizeModalProps> = ({
  isOpen,
  items,
  onUpdateOrder,
  onClose,
}) => {
  const { lang, t } = useLanguage();
  const dialogRef = useRef<HTMLDivElement | null>(null);

  useModalFocusTrap(isOpen, dialogRef, onClose);

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t('تخصيص الشريط الدائري', 'Customize Circular Dock')}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm"
    >
      <div
        ref={dialogRef}
        className="relative w-full max-w-lg bg-[#FBF7EE] dark:bg-slate-900 border border-[#8A6418]/30 dark:border-slate-800 rounded-3xl shadow-2xl p-5 sm:p-6 space-y-4"
      >
        <div className="flex items-center justify-between pb-3 border-b border-[#8A6418]/15 dark:border-slate-800">
          <div className="flex items-center gap-2 text-[#8A6418] dark:text-[#d9b45a] font-bold">
            <Settings className="w-5 h-5" />
            <h3 className="text-base sm:text-lg text-[#1B1A17] dark:text-white">
              {t('تخصيص وترتيب الشريط الدائري السفلي', 'Customize & Reorder Circular Dock')}
            </h3>
          </div>
          <button
            type="button"
            aria-label={t('إغلاق', 'Close')}
            onClick={onClose}
            className="min-h-[40px] min-w-[40px] p-1 text-[#5C5549] dark:text-slate-400 hover:text-[#1B1A17] dark:hover:text-white rounded-xl hover:bg-[#EFE6D1] dark:hover:bg-slate-800 flex items-center justify-center cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="text-xs text-[#5C5549] dark:text-slate-300 leading-relaxed">
          {t(
            'رتّب الأقسام بحسب أولوياتك. الأقسام الـ 4 الأولى تظهر مباشرة في الشريط عند فتح التطبيق دون الحاجة للسحب، ويمكنك تدوير باقي الأقسام بالسحب يميناً ويساراً.',
            'Arrange sections by your priority. The first 4 sections appear upfront when opening the app, and you can rotate the rest by swiping left and right.'
          )}
        </p>

        <div className="space-y-2 max-h-[52vh] overflow-y-auto pr-1">
          {items.map((item, idx) => {
            const isUpfrontSlot = idx < 4;
            return (
              <div
                key={item.id}
                className={`flex items-center justify-between p-3 rounded-2xl border transition-all ${
                  isUpfrontSlot
                    ? 'bg-[#EFE6D1]/70 dark:bg-slate-900/90 border-[#8A6418]/35 dark:border-[#D9B45A]/35 shadow-xs'
                    : 'bg-white dark:bg-slate-950 border-[#8A6418]/15 dark:border-slate-800'
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className={`w-7 h-7 rounded-xl font-bold text-xs flex items-center justify-center font-mono tabular-nums shrink-0 ${
                      isUpfrontSlot
                        ? 'bg-[#1F3A6E] text-white dark:bg-[#D9B45A] dark:text-[#1B1A17]'
                        : 'bg-[#1F3A6E]/10 dark:bg-[#1f3a6e]/40 text-[#1F3A6E] dark:text-[#f6efdd] border border-[#1F3A6E]/20'
                    }`}
                  >
                    {formatLocalizedDigits(idx + 1, lang)}
                  </span>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-[#1B1A17] dark:text-slate-100 font-bold text-xs sm:text-sm truncate">
                        {item.label}
                      </span>
                      {isUpfrontSlot && (
                        <span className="text-[10px] px-2 py-0.5 rounded-full font-bold bg-[#D9B45A]/25 text-[#8A6418] dark:text-[#D9B45A] shrink-0">
                          {t('في المقدمة', 'Upfront')}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  {idx > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        const newOrder = [...items.map((i) => i.id)];
                        const [moved] = newOrder.splice(idx, 1);
                        newOrder.unshift(moved);
                        onUpdateOrder(newOrder);
                      }}
                      aria-label={t('نقل للمقدمة الأولى', 'Move to top')}
                      title={t('نقل للمركز الأول فوراً', 'Move to first slot')}
                      className="min-h-[40px] px-2.5 rounded-xl bg-white dark:bg-slate-800 border border-[#8A6418]/20 dark:border-slate-700 text-[#1F3A6E] dark:text-[#D9B45A] hover:bg-[#EFE6D1] dark:hover:bg-slate-700 text-xs font-bold flex items-center justify-center cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
                    >
                      {t('الأول', 'Top')}
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={() => {
                      const newOrder = [...items.map((i) => i.id)];
                      const temp = newOrder[idx];
                      newOrder[idx] = newOrder[idx - 1];
                      newOrder[idx - 1] = temp;
                      onUpdateOrder(newOrder);
                    }}
                    aria-label={t('تحريك لأعلى', 'Move Up')}
                    className="min-h-[40px] min-w-[40px] p-1.5 rounded-xl bg-[#EFE6D1] dark:bg-slate-800 disabled:opacity-30 text-[#1B1A17] dark:text-slate-200 hover:bg-[#E4D7BA] dark:hover:bg-slate-700 flex items-center justify-center cursor-pointer font-bold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
                  >
                    ↑
                  </button>
                  <button
                    type="button"
                    disabled={idx === items.length - 1}
                    onClick={() => {
                      const newOrder = [...items.map((i) => i.id)];
                      const temp = newOrder[idx];
                      newOrder[idx] = newOrder[idx + 1];
                      newOrder[idx + 1] = temp;
                      onUpdateOrder(newOrder);
                    }}
                    aria-label={t('تحريك لأسفل', 'Move Down')}
                    className="min-h-[40px] min-w-[40px] p-1.5 rounded-xl bg-[#EFE6D1] dark:bg-slate-800 disabled:opacity-30 text-[#1B1A17] dark:text-slate-200 hover:bg-[#E4D7BA] dark:hover:bg-slate-700 flex items-center justify-center cursor-pointer font-bold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
                  >
                    ↓
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        <div className="pt-2 border-t border-[#8A6418]/15 dark:border-slate-800 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => onUpdateOrder([...DEFAULT_CUSTOM_DOCK_ORDER])}
            className="min-h-[40px] py-2 px-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-200 font-semibold text-xs border border-amber-400/40 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
          >
            {t('إعادة ضبط الافتراضي', 'Reset Default')}
          </button>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] py-2 px-5 rounded-xl bg-[#1f3a6e] hover:bg-[#274888] text-white font-semibold text-xs cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
          >
            {t('تم', 'Done')}
          </button>
        </div>
      </div>
    </div>
  );
};
