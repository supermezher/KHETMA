import React, { useRef } from 'react';
import { Award, BookOpen, Check, Compass, FlaskConical, HelpCircle } from 'lucide-react';
import { formatLocalizedDigits } from '../../utils/i18n';
import { handleTabListKeyNavigation } from '../../utils/phase9Helpers';
import { TAJWEED_ENCYCLOPEDIA_TABS } from '../../utils/phase10Helpers';

export type EncyclopediaTab = 'rules' | 'makharij' | 'lab' | 'quiz';

interface TajweedHeaderAndTabsProps {
  lang: 'ar' | 'en';
  isEnglish: boolean;
  activeTab: EncyclopediaTab;
  setActiveTab: (tab: EncyclopediaTab) => void;
  masteredCount: number;
  totalRulesCount: number;
  masteredPercent: number;
  currentGuideStep: 1 | 2 | 3;
}

export const TajweedHeaderAndTabs: React.FC<TajweedHeaderAndTabsProps> = ({
  lang,
  isEnglish,
  activeTab,
  setActiveTab,
  masteredCount,
  totalRulesCount,
  masteredPercent,
  currentGuideStep,
}) => {
  const pillarTabRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  return (
    <div
      className={`p-5 sm:p-6 rounded-2xl ${
        isEnglish ? 'bg-gradient-to-r' : 'bg-gradient-to-l'
      } from-[#1F3A6E]/10 via-[#FBF7EE] to-[#F6EFDD] dark:from-[#1F3A6E]/45 dark:via-[#10161f] dark:to-[#0b1018] border border-[#D9B45A]/30 shadow-xl space-y-5`}
    >
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1.5">
          <h2 className="text-xl sm:text-2xl font-bold text-[#1B1A17] dark:text-[#F6EFDD] font-kufi">
            {isEnglish ? 'Interactive Tajweed Encyclopedia' : 'موسوعة التجويد التفاعلية الشاملة'}
          </h2>
          <p className="text-xs sm:text-sm text-[#5C5549] dark:text-slate-300 max-w-2xl leading-relaxed">
            {isEnglish
              ? 'A complete practical curriculum combining classified recitation rules, an articulation points atlas, a live ayah dissection lab, and graded quizzes.'
              : 'منهج عملي متكامل يجمع أحكام التلاوة المصنّفة، وأطلس مخارج الحروف، ومختبر تشريح الآيات بالصوت، واختبارات متدرجة.'}
          </p>
        </div>

        {/* Mastery Progress Summary (Emerald kept strictly for completion) */}
        <div className="min-w-[210px] p-3.5 rounded-xl bg-white dark:bg-slate-950/90 border border-[#D9B45A]/25 dark:border-slate-800 space-y-2">
          <div className="flex items-center justify-between text-xs tabular-nums">
            <span className="text-[#3F3A32] dark:text-slate-300 font-semibold flex items-center gap-1.5">
              <Award className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
              <span>{isEnglish ? 'Mastery Progress' : 'تقدّم الإتقان'}</span>
            </span>
            <span className="font-bold text-emerald-700 dark:text-emerald-300">
              {formatLocalizedDigits(masteredCount, lang)} / {formatLocalizedDigits(totalRulesCount, lang)} ({formatLocalizedDigits(masteredPercent, lang)}%)
            </span>
          </div>
          <div className="h-1.5 w-full rounded-full bg-[#EFE6D1] dark:bg-slate-900 overflow-hidden">
            <div
              className="h-full bg-emerald-500 transition-all duration-300"
              style={{ width: `${masteredPercent}%` }}
            />
          </div>
        </div>
      </div>

      {/* 4-Pillar Segmented Navigation */}
      <div
        role="tablist"
        aria-label={isEnglish ? 'Tajweed Encyclopedia Pillars' : 'أقسام موسوعة التجويد'}
        className="flex flex-wrap items-center gap-1.5 bg-[#EFE6D1]/80 dark:bg-slate-950 p-1.5 rounded-xl border border-[#D9B45A]/25 dark:border-slate-800"
      >
        {[
          { id: 'rules' as const, label: isEnglish ? 'Rules Library' : 'مكتبة الأحكام', icon: BookOpen },
          { id: 'makharij' as const, label: isEnglish ? 'Makharij & Sifat Atlas' : 'أطلس المخارج والصفات', icon: Compass },
          { id: 'lab' as const, label: isEnglish ? 'Ayah Dissection Lab' : 'مختبر حلّل الآية', icon: FlaskConical },
          { id: 'quiz' as const, label: isEnglish ? 'Quizzes & Practice' : 'منظومة الاختبارات', icon: HelpCircle },
        ].map((tab, tabIdx) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              id={`tajweed-pillar-tab-${tab.id}`}
              ref={(el) => {
                pillarTabRefs.current[tab.id] = el;
              }}
              type="button"
              role="tab"
              aria-selected={isActive}
              aria-controls={`tajweed-pillar-panel-${tab.id}`}
              tabIndex={isActive ? 0 : -1}
              onClick={() => setActiveTab(tab.id)}
              onKeyDown={(e) => {
                if (
                  handleTabListKeyNavigation(
                    tabIdx,
                    e.key,
                    TAJWEED_ENCYCLOPEDIA_TABS,
                    !isEnglish,
                    (next) => setActiveTab(next),
                    pillarTabRefs.current
                  )
                ) {
                  e.preventDefault();
                }
              }}
              className={`min-h-[40px] flex-1 sm:flex-initial py-2 px-3.5 rounded-lg text-xs font-bold transition-colors flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A] ${
                isActive
                  ? 'bg-[#1F3A6E] text-[#F6EFDD] border border-[#648CD4]/45 shadow-sm'
                  : 'text-[#4A4338] dark:text-slate-400 hover:text-[#1B1A17] dark:hover:text-white hover:bg-white/60 dark:hover:bg-slate-900'
              }`}
            >
              <Icon className={`w-3.5 h-3.5 shrink-0 ${isActive ? 'text-[#D9B45A]' : ''}`} />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Guided 3-Step Progressive Learning Path Ribbon */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1">
        {[
          {
            step: 1 as const,
            title: isEnglish ? '1. Pick Rule & Makhraj' : '١. اختر الحكم والمخرج',
            desc: isEnglish
              ? 'Explore its definition, timing scale, and letters'
              : 'تعرّف على التعريف والميزان وحروف الحكم',
            onClick: () => setActiveTab('rules'),
          },
          {
            step: 2 as const,
            title: isEnglish ? '2. Listen & Recite Aloud' : '٢. استمع وطبّق بصوتك',
            desc: isEnglish
              ? 'Compare your recitation or inspect ayah words'
              : 'قارن تلاوتك أو حلّل الكلمات داخل الآية',
            onClick: () => setActiveTab('rules'),
          },
          {
            step: 3 as const,
            title: isEnglish ? '3. Test & Master' : '٣. اختبر وأتقِن',
            desc: isEnglish
              ? 'Reinforce mastery with the graded quiz'
              : 'ثبّت إتقانك عبر الاختبار المتدرج',
            onClick: () => setActiveTab('quiz'),
          },
        ].map((item) => {
          const isCurrent = currentGuideStep === item.step;
          const isPassed = currentGuideStep > item.step;
          return (
            <button
              key={item.step}
              type="button"
              onClick={item.onClick}
              className={`min-h-[44px] p-2.5 rounded-xl border text-start transition-all flex items-start gap-2.5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A] ${
                isCurrent
                  ? 'bg-[#1F3A6E] text-[#F6EFDD] border-[#D9B45A]/60 shadow-sm'
                  : isPassed
                  ? 'bg-emerald-500/10 dark:bg-emerald-950/30 border-emerald-500/40 text-[#1B1A17] dark:text-emerald-200'
                  : 'bg-white/80 dark:bg-slate-950/70 border-[#D9B45A]/20 dark:border-slate-800 text-[#3F3A32] dark:text-slate-300 hover:border-[#D9B45A]/45'
              }`}
            >
              <span
                className={`w-6 h-6 rounded-lg text-xs font-bold flex items-center justify-center shrink-0 tabular-nums ${
                  isCurrent
                    ? 'bg-[#D9B45A] text-[#1B1A17]'
                    : isPassed
                    ? 'bg-emerald-600 text-white'
                    : 'bg-[#EFE6D1] dark:bg-slate-900 text-[#8A6418] dark:text-[#D9B45A]'
                }`}
              >
                {isPassed ? <Check className="w-3.5 h-3.5" /> : formatLocalizedDigits(item.step, lang)}
              </span>
              <span className="min-w-0">
                <span className="block text-xs font-bold">{item.title}</span>
                <span className={`block text-[11px] leading-snug ${isCurrent ? 'text-[#E9E3D3]/85' : 'text-[#5C5549] dark:text-slate-400'}`}>
                  {item.desc}
                </span>
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
};
