import React, { useRef } from 'react';
import { Check, Search, X } from 'lucide-react';
import {
  TAJWEED_CHAPTERS,
  TAJWEED_RULES,
  TajweedChapterId,
  TajweedRule,
  getTajweedChapterTitle,
  getTajweedRuleDisplayName,
  getTajweedRuleLevel,
  getTajweedRuleMizan,
} from '../../data/tajweedRules';
import { formatLocalizedDigits } from '../../utils/i18n';
import { handleTabListKeyNavigation } from '../../utils/phase9Helpers';

interface TajweedRulesFilterBarProps {
  lang: 'ar' | 'en';
  isEnglish: boolean;
  searchTerm: string;
  setSearchTerm: (val: string) => void;
  selectedChapter: TajweedChapterId | 'all';
  setSelectedChapter: (chap: TajweedChapterId | 'all') => void;
}

export const TajweedRulesFilterBar: React.FC<TajweedRulesFilterBarProps> = ({
  lang,
  isEnglish,
  searchTerm,
  setSearchTerm,
  selectedChapter,
  setSelectedChapter,
}) => {
  const chapterTabRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const orderedChapterTabs = ['all', ...TAJWEED_CHAPTERS.map((c) => c.id)] as const;

  return (
    <div className="p-4 rounded-2xl bg-[#FBF7EE] dark:bg-slate-900 border border-[#D9B45A]/25 dark:border-slate-800 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
      <div className="relative flex-1 max-w-md">
        <Search className="w-4 h-4 text-[#5C5549] dark:text-slate-400 absolute start-3 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          type="text"
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          placeholder={
            isEnglish
              ? 'Search by rule name or letter (e.g. ق, ب, Madd, Iqlab)...'
              : 'ابحث باسم الحكم أو الحرف (مثل: ق، ب، مد، إقلاب)...'
          }
          aria-label={isEnglish ? 'Search Tajweed rules' : 'البحث في أحكام التجويد'}
          className="w-full min-h-[42px] py-2 ps-9 pe-11 rounded-xl bg-white dark:bg-slate-950 border border-[#D9B45A]/30 dark:border-slate-800 text-xs sm:text-sm text-[#1B1A17] dark:text-white placeholder:text-[#7D7466] dark:placeholder:text-slate-500 focus:outline-none focus:border-[#D9B45A] focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
        />
        {searchTerm && (
          <button
            type="button"
            onClick={() => setSearchTerm('')}
            aria-label={isEnglish ? 'Clear search' : 'مسح البحث'}
            className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg text-[#5C5549] dark:text-slate-400 hover:text-[#1B1A17] dark:hover:text-white absolute end-1 top-1/2 -translate-y-1/2 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      <div
        role="tablist"
        aria-label={isEnglish ? 'Tajweed Rule Chapters' : 'أبواب أحكام التجويد'}
        className="flex flex-wrap items-center gap-1.5"
      >
        <button
          id="tajweed-chapter-tab-all"
          ref={(el) => {
            chapterTabRefs.current.all = el;
          }}
          type="button"
          role="tab"
          aria-selected={selectedChapter === 'all'}
          aria-controls="tajweed-rules-tabpanel"
          tabIndex={selectedChapter === 'all' ? 0 : -1}
          onClick={() => setSelectedChapter('all')}
          onKeyDown={(e) => {
            if (
              handleTabListKeyNavigation(
                0,
                e.key,
                orderedChapterTabs,
                !isEnglish,
                (next) => setSelectedChapter(next as TajweedChapterId | 'all'),
                chapterTabRefs.current
              )
            ) {
              e.preventDefault();
            }
          }}
          className={`min-h-[40px] py-1.5 px-3 rounded-lg border text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A] ${
            selectedChapter === 'all'
              ? 'bg-[#1F3A6E] border-[#648CD4]/60 text-[#F6EFDD]'
              : 'bg-white dark:bg-slate-950 border-[#D9B45A]/25 dark:border-slate-800 text-[#3F3A32] dark:text-slate-300 hover:text-[#1B1A17] dark:hover:text-white'
          }`}
        >
          {isEnglish
            ? `All Chapters (${formatLocalizedDigits(TAJWEED_RULES.length, lang)})`
            : `جميع الأبواب (${TAJWEED_RULES.length})`}
        </button>
        {TAJWEED_CHAPTERS.map((chap, chapIdx) => {
          const isSelected = selectedChapter === chap.id;
          return (
            <button
              key={chap.id}
              id={`tajweed-chapter-tab-${chap.id}`}
              ref={(el) => {
                chapterTabRefs.current[chap.id] = el;
              }}
              type="button"
              role="tab"
              aria-selected={isSelected}
              aria-controls="tajweed-rules-tabpanel"
              tabIndex={isSelected ? 0 : -1}
              onClick={() => setSelectedChapter(chap.id)}
              onKeyDown={(e) => {
                if (
                  handleTabListKeyNavigation(
                    chapIdx + 1,
                    e.key,
                    orderedChapterTabs,
                    !isEnglish,
                    (next) => setSelectedChapter(next as TajweedChapterId | 'all'),
                    chapterTabRefs.current
                  )
                ) {
                  e.preventDefault();
                }
              }}
              className={`min-h-[40px] py-1.5 px-3 rounded-lg border text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A] ${
                isSelected
                  ? 'bg-[#D9B45A]/20 border-[#D9B45A] text-[#8A6418] dark:text-[#D9B45A] font-bold'
                  : 'bg-white dark:bg-slate-950 border-[#D9B45A]/25 dark:border-slate-800 text-[#5C5549] dark:text-slate-400 hover:text-[#1B1A17] dark:hover:text-white'
              }`}
            >
              {getTajweedChapterTitle(chap, lang)}
            </button>
          );
        })}
      </div>
    </div>
  );
};

interface TajweedRulesSidebarProps {
  lang: 'ar' | 'en';
  isEnglish: boolean;
  searchTerm: string;
  selectedChapter: TajweedChapterId | 'all';
  filteredRules: TajweedRule[];
  selectedRuleId: string;
  masteredIds: string[];
  onSelectRule: (ruleId: string) => void;
  onResetFilters: () => void;
}

export const TajweedRulesSidebar: React.FC<TajweedRulesSidebarProps> = ({
  lang,
  isEnglish,
  searchTerm,
  selectedChapter,
  filteredRules,
  selectedRuleId,
  masteredIds,
  onSelectRule,
  onResetFilters,
}) => {
  return (
    <div className="lg:col-span-4 space-y-4">
      {filteredRules.length === 0 ? (
        <div className="p-6 rounded-2xl bg-[#FBF7EE] dark:bg-slate-900 border border-[#D9B45A]/25 dark:border-slate-800 text-center space-y-3">
          <p className="text-xs text-[#5C5549] dark:text-slate-300">
            {isEnglish
              ? `No rules match “${searchTerm}”.`
              : `لا توجد أحكام مطابقة لبحثك «${searchTerm}».`}
          </p>
          <button
            type="button"
            onClick={onResetFilters}
            className="min-h-[40px] py-2 px-4 rounded-xl bg-[#1F3A6E] text-[#F6EFDD] text-xs font-bold cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
          >
            {isEnglish ? 'Show All Rules' : 'عرض كل الأحكام'}
          </button>
        </div>
      ) : (
        TAJWEED_CHAPTERS.filter(
          (chap) =>
            (selectedChapter === 'all' || selectedChapter === chap.id) &&
            filteredRules.some((r) => r.chapter === chap.id)
        ).map((chap) => {
          const chapRules = filteredRules.filter((r) => r.chapter === chap.id);
          return (
            <div key={chap.id} className="space-y-2">
              <div className="px-1 flex items-center justify-between text-xs">
                <h3 className="font-bold text-[#3F3A32] dark:text-slate-300">
                  {getTajweedChapterTitle(chap, lang)}
                </h3>
                <span className="text-[#5C5549] dark:text-slate-500 tabular-nums">
                  {formatLocalizedDigits(chapRules.length, lang)}
                </span>
              </div>

              <div className="space-y-1.5">
                {chapRules.map((rule) => {
                  const isSelected = selectedRuleId === rule.id;
                  const isMastered = masteredIds.includes(rule.id);
                  return (
                    <button
                      key={rule.id}
                      type="button"
                      aria-pressed={isSelected}
                      onClick={() => onSelectRule(rule.id)}
                      className={`w-full min-h-[44px] text-start p-3.5 rounded-xl border transition-colors flex items-center justify-between gap-2 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A] ${
                        isSelected
                          ? 'bg-[#1F3A6E] dark:bg-[#1F3A6E]/55 border-[#D9B45A] ring-1 ring-[#D9B45A]/45 text-[#F6EFDD]'
                          : 'bg-[#FBF7EE] dark:bg-slate-900/60 border-[#D9B45A]/25 dark:border-slate-800 hover:border-[#D9B45A]/55 dark:hover:border-slate-700 text-[#1B1A17] dark:text-white'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span
                          className="w-3.5 h-3.5 rounded-full shrink-0 border border-black/15 dark:border-white/15"
                          style={{ backgroundColor: rule.colorHex }}
                        />
                        <div className="min-w-0">
                          <div className={`font-bold text-sm truncate ${isSelected ? 'text-[#F6EFDD]' : 'text-[#1B1A17] dark:text-white'}`}>
                            {getTajweedRuleDisplayName(rule, lang)}
                          </div>
                          <div className={`text-[11px] truncate ${isSelected ? 'text-[#E9E3D3]/80' : 'text-[#5C5549] dark:text-slate-400'}`}>
                            {getTajweedRuleLevel(rule, lang)} · {getTajweedRuleMizan(rule, lang)}
                          </div>
                        </div>
                      </div>

                      {isMastered && (
                        <span
                          title={isEnglish ? 'Rule mastered' : 'تم إتقان الحكم'}
                          className="w-5 h-5 rounded-full bg-emerald-500/20 text-emerald-500 dark:text-emerald-400 flex items-center justify-center shrink-0"
                        >
                          <Check className="w-3 h-3" />
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })
      )}
    </div>
  );
};
