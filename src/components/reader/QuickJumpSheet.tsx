import React, { useRef } from 'react';
import { X } from 'lucide-react';
import { QUICK_JUMP_TABS } from '../../utils/phase11Helpers';
import { handleTabListKeyNavigation } from '../../utils/phase9Helpers';
import { formatLocalizedDigits, getJuzLabel, useLanguage } from '../../utils/i18n';
import { ReaderMode } from './readerPrefs';

interface QuickJumpSheetProps {
  dialogRef: React.RefObject<HTMLDivElement | null>;
  glassSheetClasses: string;
  quickJumpTab: 'page' | 'juz';
  setQuickJumpTab: React.Dispatch<React.SetStateAction<'page' | 'juz'>>;
  pageInputDraft: string;
  setPageInputDraft: (value: string) => void;
  headerJuzNumber: number;
  onSubmitPage: (e: React.FormEvent) => void;
  setReaderMode: React.Dispatch<React.SetStateAction<ReaderMode>>;
  jumpToMushafPage: (page: number) => void;
  onNavigateToJuz?: (juzNumber: number) => void;
  onClose: () => void;
}

const PRESET_PAGES = [1, 50, 100, 200, 300, 400, 500, 582];

export const QuickJumpSheet: React.FC<QuickJumpSheetProps> = ({
  dialogRef,
  glassSheetClasses,
  quickJumpTab,
  setQuickJumpTab,
  pageInputDraft,
  setPageInputDraft,
  headerJuzNumber,
  onSubmitPage,
  setReaderMode,
  jumpToMushafPage,
  onNavigateToJuz,
  onClose,
}) => {
  const { lang, dir, t } = useLanguage();
  const quickJumpTabRefs = useRef<Record<'page' | 'juz', HTMLButtonElement | null>>({
    page: null,
    juz: null,
  });

  return (
    <div
      ref={dialogRef}
      role="dialog"
      aria-modal="true"
      aria-label={t('الانتقال السريع للصفحة والجزء', 'Quick jump to Page or Juz')}
      className={`fixed dock-above-sheet left-1/2 -translate-x-1/2 z-[45] w-[min(94vw,520px)] overflow-y-auto rounded-3xl border backdrop-blur-xl p-4 space-y-3.5 animate-in fade-in slide-in-from-bottom-2 duration-150 ${glassSheetClasses}`}
    >
      <div className="flex items-center justify-between pb-2 border-b border-current/12">
        <div
          role="tablist"
          aria-label={t('طريقة الانتقال السريع', 'Quick jump mode')}
          className="flex items-center gap-1.5"
        >
          {QUICK_JUMP_TABS.map((tabId, idx) => {
            const isSelected = quickJumpTab === tabId;
            return (
              <button
                key={tabId}
                ref={(el) => {
                  quickJumpTabRefs.current[tabId] = el;
                }}
                type="button"
                role="tab"
                id={`quickjump-tab-${tabId}`}
                aria-selected={isSelected}
                aria-controls={`quickjump-panel-${tabId}`}
                tabIndex={isSelected ? 0 : -1}
                onClick={() => setQuickJumpTab(tabId)}
                onKeyDown={(e) => {
                  if (
                    handleTabListKeyNavigation(
                      idx,
                      e.key,
                      QUICK_JUMP_TABS,
                      dir === 'rtl',
                      setQuickJumpTab,
                      quickJumpTabRefs.current
                    )
                  ) {
                    e.preventDefault();
                  }
                }}
                className={`min-h-[40px] px-3 rounded-xl text-xs font-bold cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A] ${
                  isSelected ? 'bg-[#1F3A6E] text-[#F6EFDD]' : 'hover:bg-current/5 opacity-75'
                }`}
              >
                {tabId === 'page'
                  ? t('رقم الصفحة (١–٦٠٤)', 'Page (1–604)')
                  : t('الأجزاء (٣٠)', 'Juz (30)')}
              </button>
            );
          })}
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label={t('إغلاق', 'Close')}
          className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl hover:bg-current/5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div
        role="tabpanel"
        id={`quickjump-panel-${quickJumpTab}`}
        aria-labelledby={`quickjump-tab-${quickJumpTab}`}
      >
        {quickJumpTab === 'page' ? (
          <form onSubmit={onSubmitPage} className="space-y-3">
            <div className="flex items-center gap-2">
              <input
                type="number"
                min={1}
                max={604}
                value={pageInputDraft}
                onChange={(e) => setPageInputDraft(e.target.value)}
                placeholder={t('رقم الصفحة (١–٦٠٤)', 'Page number (1–604)')}
                aria-label={t('أدخل رقم الصفحة', 'Enter page number')}
                className="flex-1 min-h-[44px] px-3 rounded-xl bg-current/5 border border-current/20 text-sm font-bold text-center tabular-nums outline-none focus:border-[#D9B45A] focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
              />
              <button
                type="submit"
                className="min-h-[44px] px-5 rounded-xl bg-[#1F3A6E] hover:bg-[#2E5499] text-[#F6EFDD] text-xs font-bold cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
              >
                {t('انتقال', 'Go')}
              </button>
            </div>
            <div className="grid grid-cols-4 gap-1.5 text-xs">
              {PRESET_PAGES.map((pg) => (
                <button
                  key={pg}
                  type="button"
                  onClick={() => {
                    setReaderMode('page');
                    jumpToMushafPage(pg);
                    onClose();
                  }}
                  className="min-h-[40px] rounded-xl border border-current/15 hover:bg-current/5 font-bold tabular-nums cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
                >
                  {t(`ص ${formatLocalizedDigits(pg, lang)}`, `P ${pg}`)}
                </button>
              ))}
            </div>
          </form>
        ) : (
          <div className="grid grid-cols-5 sm:grid-cols-6 gap-1.5 text-xs">
            {Array.from({ length: 30 }, (_, idx) => idx + 1).map((juz) => {
              const isCurrent = juz === headerJuzNumber;
              return (
                <button
                  key={juz}
                  type="button"
                  onClick={() => {
                    onClose();
                    onNavigateToJuz?.(juz);
                  }}
                  className={`min-h-[40px] rounded-xl border font-bold tabular-nums cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A] ${
                    isCurrent
                      ? 'bg-[#1F3A6E] text-[#D9B45A] border-[#D9B45A]/60'
                      : 'border-current/15 hover:bg-current/5'
                  }`}
                  title={getJuzLabel(juz, lang)}
                >
                  {t(`جـ ${formatLocalizedDigits(juz, lang)}`, `Juz ${juz}`)}
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
