import React, { useRef } from 'react';
import {
  BookOpen,
  Check,
  CheckCircle2,
  Edit2,
  MessageCircle,
  Plus,
  UserCheck,
  UserMinus,
  X,
} from 'lucide-react';
import { PartClaim } from '../../data/khatmaApiService';
import { KhatmaConfirmActionType } from '../../hooks/useCollectiveKhatma';
import { DEFAULT_JUZ_SURAS_EN, formatRelativeTime } from '../../utils/khatmaJuzData';
import { formatLocalizedDigits, getJuzLabel, useLanguage } from '../../utils/i18n';
import { handleTabListKeyNavigation } from '../../utils/phase9Helpers';

interface KhatmaJuzGridProps {
  filteredParts: PartClaim[];
  claimedCount: number;
  completedCount: number;
  filter: 'all' | 'available' | 'claimed' | 'completed';
  setFilter: (next: 'all' | 'available' | 'claimed' | 'completed') => void;
  layoutMode: 'grid' | 'list';
  setLayoutMode: (next: 'grid' | 'list') => void;
  claimTokens: Record<string, string>;
  isAdminMode: boolean;
  editingJuz: number | null;
  setEditingJuz: (juz: number | null) => void;
  editingNameInput: string;
  setEditingNameInput: (val: string) => void;
  onSaveEditName: (juzNumber: number) => void;
  onSelectClaimJuz: (juzNumber: number) => void;
  onToggleComplete: (juzNumber: number) => void;
  onOpenConfirmModal: (actionType: KhatmaConfirmActionType, targetJuz?: number) => void;
  onOpenWhatsAppReminder: (part: PartClaim) => void;
  onNavigateToJuz?: (juzNumber: number) => void;
}

export const KhatmaJuzGrid: React.FC<KhatmaJuzGridProps> = ({
  filteredParts,
  claimedCount,
  completedCount,
  filter,
  setFilter,
  layoutMode,
  setLayoutMode,
  claimTokens,
  isAdminMode,
  editingJuz,
  setEditingJuz,
  editingNameInput,
  setEditingNameInput,
  onSaveEditName,
  onSelectClaimJuz,
  onToggleComplete,
  onOpenConfirmModal,
  onOpenWhatsAppReminder,
  onNavigateToJuz,
}) => {
  const { lang, isEnglish, t } = useLanguage();
  const filterTabRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  return (
    <>
      {/* Filter Tabs & Layout Mode Toggle */}
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div
          role="tablist"
          aria-label={t('تصفية الأجزاء', 'Filter Khatma parts')}
          className="flex items-center gap-1 bg-[#EFE6D1] dark:bg-slate-900/90 p-1 rounded-2xl border border-[#8A6418]/20 dark:border-slate-800 overflow-x-auto max-w-full"
        >
          {(
            [
              { id: 'all' as const, label: t('كافة الأجزاء (30)', 'All Parts (30)') },
              {
                id: 'available' as const,
                label: t(`المتاحة (${30 - claimedCount})`, `Available (${30 - claimedCount})`),
              },
              {
                id: 'claimed' as const,
                label: t(
                  `قيد القراءة (${claimedCount - completedCount})`,
                  `Reading (${claimedCount - completedCount})`
                ),
              },
              {
                id: 'completed' as const,
                label: t(`المكتملة (${completedCount})`, `Completed (${completedCount})`),
              },
            ]
          ).map((tabItem, idx, arr) => {
            const isSelected = filter === tabItem.id;
            const orderedIds = arr.map((item) => item.id);
            return (
              <button
                key={tabItem.id}
                id={`khatma-filter-tab-${tabItem.id}`}
                ref={(el) => {
                  filterTabRefs.current[tabItem.id] = el;
                }}
                type="button"
                role="tab"
                aria-selected={isSelected}
                aria-controls="khatma-parts-tabpanel"
                tabIndex={isSelected ? 0 : -1}
                onClick={() => setFilter(tabItem.id)}
                onKeyDown={(e) => {
                  if (
                    handleTabListKeyNavigation(
                      idx,
                      e.key,
                      orderedIds,
                      !isEnglish,
                      setFilter,
                      filterTabRefs.current
                    )
                  ) {
                    e.preventDefault();
                  }
                }}
                className={`min-h-[40px] py-1.5 px-3 rounded-xl text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A] ${
                  isSelected
                    ? 'bg-[#1f3a6e] text-white'
                    : 'text-[#5C5549] hover:text-[#1B1A17] hover:bg-[#E4D7BA] dark:text-slate-300 dark:hover:text-white dark:hover:bg-slate-800'
                }`}
              >
                {tabItem.label}
              </button>
            );
          })}
        </div>

        {/* Grid vs List View Mode Toggle */}
        <div className="inline-flex items-center p-1 rounded-2xl bg-[#EFE6D1] dark:bg-slate-900/90 border border-[#8A6418]/20 dark:border-slate-800">
          <button
            type="button"
            onClick={() => setLayoutMode('grid')}
            title={t('عرض شبكي', 'Grid View')}
            aria-label={t('عرض شبكي للبطاقات', 'Grid view')}
            aria-pressed={layoutMode === 'grid'}
            className={`min-h-[40px] min-w-[40px] px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A] ${
              layoutMode === 'grid'
                ? 'bg-[#1f3a6e] text-white'
                : 'text-[#5C5549] dark:text-slate-300 hover:text-[#1B1A17] dark:hover:text-white'
            }`}
          >
            <span className="font-mono">⊞</span>
            <span className="hidden sm:inline">{t('شبكة', 'Grid')}</span>
          </button>
          <button
            type="button"
            onClick={() => setLayoutMode('list')}
            title={t('عرض قائمة مدمجة', 'Compact List View')}
            aria-label={t('عرض قائمة مدمجة للجوال', 'Compact list view')}
            aria-pressed={layoutMode === 'list'}
            className={`min-h-[40px] min-w-[40px] px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A] ${
              layoutMode === 'list'
                ? 'bg-[#1f3a6e] text-white'
                : 'text-[#5C5549] dark:text-slate-300 hover:text-[#1B1A17] dark:hover:text-white'
            }`}
          >
            <span className="font-mono">☰</span>
            <span className="hidden sm:inline">{t('قائمة', 'List')}</span>
          </button>
        </div>
      </div>

      {/* 30 Juz Render: List Mode vs Optimized Grid Mode */}
      <div
        role="tabpanel"
        id="khatma-parts-tabpanel"
        aria-labelledby={`khatma-filter-tab-${filter}`}
      >
        {layoutMode === 'list' ? (
          <div className="rounded-2xl bg-[#FBF7EE] dark:bg-slate-900/90 border border-[#8A6418]/25 dark:border-slate-800 overflow-hidden shadow-sm divide-y divide-[#8A6418]/15 dark:divide-slate-800">
            {filteredParts.map((part) => {
              const isClaimed = part.claimedBy !== null;
              const isDone = part.isCompleted;
              const canManageThisPart = Boolean(claimTokens[String(part.juzNumber)] || isAdminMode);
              const displayJuzTitle = getJuzLabel(part.juzNumber, lang);
              const displaySurahsCovered = isEnglish
                ? DEFAULT_JUZ_SURAS_EN[part.juzNumber] || part.surahsCovered
                : part.surahsCovered;

              return (
                <div
                  key={part.juzNumber}
                  className={`p-3 sm:px-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors ${
                    isDone
                      ? 'bg-[#EFE6D1]/60 dark:bg-[#1b1a14]/60'
                      : isClaimed
                      ? 'bg-[#FBF7EE] dark:bg-slate-900/60'
                      : 'bg-white dark:bg-slate-950/70 hover:bg-[#F6EFDD]/40 dark:hover:bg-slate-800/40'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="w-8 h-8 rounded-xl bg-[#1F3A6E]/10 dark:bg-[#1f3a6e]/40 text-[#1F3A6E] dark:text-[#f6efdd] font-bold text-xs flex items-center justify-center font-mono tabular-nums border border-[#1F3A6E]/25 dark:border-[#2e5499]/50 shrink-0">
                      {formatLocalizedDigits(part.juzNumber, lang)}
                    </span>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h4 className="font-bold text-xs sm:text-sm text-[#1B1A17] dark:text-white truncate">
                          {displayJuzTitle}
                        </h4>
                        <span
                          className={`text-[11px] font-semibold px-2 py-0.5 rounded-md ${
                            isDone
                              ? 'bg-[#D9B45A]/20 text-[#8A6418] dark:text-[#D9B45A]'
                              : isClaimed
                              ? 'bg-[#1F3A6E]/10 text-[#1F3A6E] dark:text-[#648CD4]'
                              : 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                          }`}
                        >
                          {isDone
                            ? t('مكتمل ✓', 'Completed ✓')
                            : isClaimed
                            ? part.claimedBy
                            : t('شاغر للحجز', 'Available')}
                        </span>
                      </div>
                      <p className="text-[11px] text-[#5C5549] dark:text-slate-400 truncate mt-0.5">
                        {displaySurahsCovered}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-end gap-2 shrink-0 pt-1 sm:pt-0 border-t sm:border-t-0 border-[#8A6418]/10 dark:border-slate-800">
                    {!isClaimed ? (
                      <button
                        type="button"
                        onClick={() => onSelectClaimJuz(part.juzNumber)}
                        className="min-h-[40px] py-2 px-3.5 rounded-xl bg-[#1f3a6e] hover:bg-[#274888] text-white font-semibold text-xs flex items-center gap-1.5 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>{t('احجز الجزء', 'Claim')}</span>
                      </button>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() => onToggleComplete(part.juzNumber)}
                          disabled={!canManageThisPart}
                          className={`min-h-[40px] py-2 px-3 rounded-xl font-semibold text-xs flex items-center gap-1.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A] ${
                            !canManageThisPart
                              ? 'bg-[#EFE6D1] dark:bg-slate-800/60 text-[#5C5549] dark:text-slate-400 cursor-not-allowed'
                              : isDone
                              ? 'bg-[#E4D7BA] hover:bg-[#d8c7a3] dark:bg-slate-800 text-[#1B1A17] dark:text-slate-200 cursor-pointer'
                              : 'bg-[#d9b45a] hover:bg-[#e3c270] text-[#1b1a17] cursor-pointer'
                          }`}
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>
                            {isDone ? t('إلغاء الإتمام', 'Undo') : t('تمت القراءة', 'Mark Read')}
                          </span>
                        </button>

                        {canManageThisPart && (
                          <button
                            type="button"
                            onClick={() => onOpenConfirmModal('withdraw', part.juzNumber)}
                            aria-label={t('اعتذار عن الجزء', 'Withdraw from Juz')}
                            className="min-h-[40px] min-w-[40px] p-2 rounded-xl bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/40 dark:hover:bg-rose-900/60 border border-rose-400/40 text-rose-700 dark:text-rose-300 flex items-center justify-center transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
                          >
                            <UserMinus className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </>
                    )}

                    {onNavigateToJuz && (
                      <button
                        type="button"
                        onClick={() => onNavigateToJuz(part.juzNumber)}
                        aria-label={t('فتح الجزء في المصحف', "Open Juz in Mus'haf")}
                        title={t('فتح الجزء في المصحف الشريف', "Open Juz in Mus'haf")}
                        className="min-h-[40px] min-w-[40px] p-2 rounded-xl bg-[#EFE6D1] hover:bg-[#E4D7BA] dark:bg-slate-800 dark:hover:bg-slate-700 text-[#1B1A17] dark:text-slate-200 flex items-center justify-center transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
                      >
                        <BookOpen className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5">
            {filteredParts.map((part) => {
              const isClaimed = part.claimedBy !== null;
              const isDone = part.isCompleted;
              const canManageThisPart = Boolean(claimTokens[String(part.juzNumber)] || isAdminMode);
              const displayJuzTitle = getJuzLabel(part.juzNumber, lang);
              const displaySurahsCovered = isEnglish
                ? DEFAULT_JUZ_SURAS_EN[part.juzNumber] || part.surahsCovered
                : part.surahsCovered;

              return (
                <div
                  key={part.juzNumber}
                  className={`p-4 rounded-2xl border transition-colors ${
                    isDone
                      ? 'bg-[#EFE6D1] dark:bg-[#1b1a14] border-[#8A6418]/45 dark:border-[#d9b45a]/45'
                      : isClaimed
                      ? 'bg-[#FBF7EE] dark:bg-slate-900/95 border-[#1F3A6E]/35 dark:border-[#2e5499]/50'
                      : 'bg-[#FBF7EE] dark:bg-slate-900/75 border-[#8A6418]/20 dark:border-slate-800 hover:border-[#8A6418]/45 dark:hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="w-7 h-7 rounded-lg bg-[#1F3A6E]/10 dark:bg-[#1f3a6e]/40 text-[#1F3A6E] dark:text-[#f6efdd] font-semibold text-xs flex items-center justify-center font-mono tabular-nums border border-[#1F3A6E]/25 dark:border-[#2e5499]/50">
                          {formatLocalizedDigits(part.juzNumber, lang)}
                        </span>
                        <h3 className="font-bold text-sm text-[#1B1A17] dark:text-white">
                          {displayJuzTitle}
                        </h3>
                      </div>
                      <p className="text-xs text-[#5C5549] dark:text-slate-400 mt-1 line-clamp-1">
                        {displaySurahsCovered}
                      </p>
                    </div>

                    <span
                      className={`text-xs font-semibold shrink-0 ${
                        isDone
                          ? 'text-[#8A6418] dark:text-[#d9b45a]'
                          : isClaimed
                          ? 'text-[#1F3A6E] dark:text-[#648cd4]'
                          : 'text-[#5C5549] dark:text-slate-400'
                      }`}
                    >
                      {isDone
                        ? t('مكتمل ✓', 'Completed ✓')
                        : isClaimed
                        ? t('محجوز', 'Claimed')
                        : t('شاغر', 'Available')}
                    </span>
                  </div>

                  <div className="my-3 pt-2.5 border-t border-[#8A6418]/15 dark:border-slate-800/80 flex items-center justify-between text-xs min-h-[32px]">
                    {isClaimed ? (
                      editingJuz === part.juzNumber ? (
                        <div className="flex items-center gap-1.5 w-full">
                          <input
                            type="text"
                            value={editingNameInput}
                            onChange={(e) => setEditingNameInput(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') onSaveEditName(part.juzNumber);
                            }}
                            className="w-full min-h-[40px] px-2.5 py-1.5 bg-white dark:bg-slate-950 border border-[#8A6418] dark:border-[#d9b45a] rounded-lg text-xs text-[#1B1A17] dark:text-white outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
                            autoFocus
                          />
                          <button
                            type="button"
                            aria-label={t('حفظ اسم القارئ', 'Save reader name')}
                            onClick={() => onSaveEditName(part.juzNumber)}
                            className="min-h-[40px] min-w-[40px] p-2 bg-[#1f3a6e] hover:bg-[#274888] text-white rounded-lg flex items-center justify-center cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
                          >
                            <Check className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ) : (
                        <div className="flex items-center justify-between w-full gap-2">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <UserCheck className="w-3.5 h-3.5 text-[#8A6418] dark:text-[#d9b45a] shrink-0" />
                            <span className="font-semibold text-[#1B1A17] dark:text-slate-100 truncate">
                              {part.claimedBy}
                            </span>
                            {part.claimedAt && (
                              <span className="text-[11px] text-[#5C5549] dark:text-slate-400 shrink-0">
                                · {formatRelativeTime(part.claimedAt, lang)}
                              </span>
                            )}
                          </div>

                          {isAdminMode && (
                            <button
                              type="button"
                              onClick={() => {
                                setEditingJuz(part.juzNumber);
                                setEditingNameInput(part.claimedBy || '');
                              }}
                              aria-label={t('تعديل اسم القارئ', 'Edit reader name')}
                              className="min-h-[40px] min-w-[40px] p-2 text-[#5C5549] dark:text-slate-400 hover:text-[#8A6418] dark:hover:text-[#d9b45a] flex items-center justify-center cursor-pointer rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      )
                    ) : (
                      <span className="text-[#5C5549] dark:text-slate-400 text-xs">
                        {t('لا يوجد قارئ مسجل بعد', 'No reader registered yet')}
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5 pt-2 border-t border-[#8A6418]/15 dark:border-slate-800/60">
                    {!isClaimed ? (
                      <button
                        type="button"
                        onClick={() => onSelectClaimJuz(part.juzNumber)}
                        className="flex-1 min-h-[40px] py-2 px-3 rounded-xl bg-[#1f3a6e] hover:bg-[#274888] text-white font-semibold text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>{t('احجز هذا الجزء', 'Claim This Juz')}</span>
                      </button>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() => onToggleComplete(part.juzNumber)}
                          disabled={!canManageThisPart}
                          title={
                            canManageThisPart
                              ? t('تحديث حالة الإتمام', 'Toggle completion status')
                              : t(
                                  'متاح لصاحب الحجز (من متصفحه) أو المشرف',
                                  'Only available to the claimer (same browser) or admin'
                                )
                          }
                          className={`flex-1 min-h-[40px] py-2 px-3 rounded-xl font-semibold text-xs flex items-center justify-center gap-1.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A] ${
                            !canManageThisPart
                              ? 'bg-[#EFE6D1] dark:bg-slate-800/60 text-[#5C5549] dark:text-slate-400 cursor-not-allowed'
                              : isDone
                              ? 'bg-[#E4D7BA] hover:bg-[#d8c7a3] dark:bg-slate-800 dark:hover:bg-slate-700 text-[#1B1A17] dark:text-slate-200 cursor-pointer'
                              : 'bg-[#d9b45a] hover:bg-[#e3c270] text-[#1b1a17] cursor-pointer'
                          }`}
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>
                            {isDone ? t('إلغاء الإتمام', 'Undo Done') : t('تمت القراءة', 'Mark Read')}
                          </span>
                        </button>

                        {canManageThisPart && (
                          <button
                            type="button"
                            onClick={() =>
                              onOpenConfirmModal(
                                isAdminMode ? 'admin-release' : 'withdraw',
                                part.juzNumber
                              )
                            }
                            aria-label={t(
                              `إخلاء الجزء ${part.juzNumber}`,
                              `Release Juz ${part.juzNumber}`
                            )}
                            title={
                              isAdminMode
                                ? t('إخلاء الجزء (المشرف)', 'Release Juz (Admin)')
                                : t('الاعتذار والانسحاب', 'Release Reservation')
                            }
                            className="min-h-[40px] min-w-[40px] p-2 rounded-xl bg-[#EFE6D1] dark:bg-slate-950 border border-[#8A6418]/20 dark:border-slate-800 text-[#5C5549] dark:text-slate-300 hover:text-rose-600 dark:hover:text-rose-400 hover:border-rose-500/40 transition-colors flex items-center justify-center cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
                          >
                            {isAdminMode ? (
                              <X className="w-4 h-4" />
                            ) : (
                              <UserMinus className="w-4 h-4" />
                            )}
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => onOpenWhatsAppReminder(part)}
                          aria-label={t(
                            `تذكير قارئ الجزء ${part.juzNumber} عبر واتساب`,
                            `Remind Juz ${part.juzNumber} reader on WhatsApp`
                          )}
                          className="min-h-[40px] min-w-[40px] p-2 rounded-xl bg-[#EFE6D1] dark:bg-slate-950 border border-[#8A6418]/20 dark:border-slate-800 text-[#5C5549] dark:text-slate-300 hover:text-[#1B1A17] dark:hover:text-white hover:border-[#8A6418]/45 dark:hover:border-slate-600 transition-colors flex items-center justify-center cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
                        >
                          <MessageCircle className="w-4 h-4" />
                        </button>
                      </>
                    )}

                    {onNavigateToJuz && (
                      <button
                        type="button"
                        onClick={() => onNavigateToJuz(part.juzNumber)}
                        aria-label={t(
                          `قراءة الجزء ${part.juzNumber} في المصحف`,
                          `Read Juz ${part.juzNumber} in the Mus'haf`
                        )}
                        className="min-h-[40px] min-w-[40px] p-2 rounded-xl bg-[#EFE6D1] dark:bg-slate-950 border border-[#8A6418]/20 dark:border-slate-800 text-[#5C5549] dark:text-slate-300 hover:text-[#1B1A17] dark:hover:text-white hover:border-[#8A6418]/45 dark:hover:border-slate-600 transition-colors flex items-center justify-center cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
                      >
                        <BookOpen className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </>
  );
};
