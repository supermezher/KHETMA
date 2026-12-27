import React, { useEffect, useRef, useState } from 'react';
import {
  Award,
  BookOpen,
  Calendar,
  ChevronDown,
  Compass,
  Flame,
  Globe,
  Heart,
  HelpCircle,
  Languages,
  Moon,
  PenLine,
  Settings,
  ShieldCheck,
  Sparkles,
  Sprout,
  Sun,
} from 'lucide-react';
import { AmbientAudioBar } from '../AmbientAudioBar';
import { PWAInstallButton } from '../PWAInstallButton';
import { AppTheme } from '../../utils/appTheme';
import { formatLocalizedDigits, useLanguage } from '../../utils/i18n';
import { getDailyWirdSummary, KhatmaPlan } from '../../utils/personalKhatma';
import type { ActiveView } from './navigationTypes';

interface AppHeaderProps {
  activeView: ActiveView;
  appTheme: AppTheme;
  personalKhatmaPlan: KhatmaPlan | null;
  onSelectView: (view: ActiveView) => void;
  onToggleTheme: () => void;
  onOpenKhatmaPlanner: () => void;
  onOpenDockCustomize: () => void;
  onOpenPrivacyCenter: () => void;
  onOpenOnboarding?: () => void;
}

export const AppHeader: React.FC<AppHeaderProps> = ({
  activeView,
  appTheme,
  personalKhatmaPlan,
  onSelectView,
  onToggleTheme,
  onOpenKhatmaPlanner,
  onOpenDockCustomize,
  onOpenPrivacyCenter,
  onOpenOnboarding,
}) => {
  const { lang, toggleLang, t } = useLanguage();
  const [isDesktopMoreOpen, setIsDesktopMoreOpen] = useState<boolean>(false);
  const desktopMoreRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!isDesktopMoreOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsDesktopMoreOpen(false);
    };
    const handleMouseDown = (e: MouseEvent) => {
      if (desktopMoreRef.current && !desktopMoreRef.current.contains(e.target as Node)) {
        setIsDesktopMoreOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    document.addEventListener('mousedown', handleMouseDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('mousedown', handleMouseDown);
    };
  }, [isDesktopMoreOpen]);

  const learningTabs: { id: ActiveView; label: string; sub: string; icon: typeof Heart }[] = [
    {
      id: 'translations',
      label: t('ترجمات المعاني', 'Translations'),
      sub: t('السويدية والإنجليزية ولغات أخرى', 'Swedish, English & more'),
      icon: Globe,
    },
    {
      id: 'tajweed',
      label: t('موسوعة التجويد', 'Tajweed Guide'),
      sub: t('أحكام التلاوة والأمثلة والتطبيق', 'Rules, examples & practice'),
      icon: HelpCircle,
    },
    {
      id: 'kids',
      label: t('تحفيظ الصغار', 'Kids Hifz'),
      sub: t('تلقين صوتي ونجوم للأطفال', 'Audio prompting & rewards'),
      icon: Sprout,
    },
    {
      id: 'mood',
      label: t('القرآن حياتي', 'Quran & Mood'),
      sub: t('آيات بحسب المشاعر والحال', 'Verses for your heart & state'),
      icon: Heart,
    },
  ];

  const trackingTabs: { id: ActiveView; label: string; sub: string; icon: typeof Heart }[] = [
    {
      id: 'analytics',
      label: t('سجل الختمات', 'Reading Log'),
      sub: t('إحصاءات القراءة والنسخ الاحتياطي', 'Stats & local backups'),
      icon: Calendar,
    },
    {
      id: 'journal',
      label: t('مفكرتي والعلامات', 'Notes & Bookmarks'),
      sub: t('الخواطر وعلامات الوقف المحفوظة', 'Reflections & saved bookmarks'),
      icon: PenLine,
    },
  ];

  const activeSecondary = [...learningTabs, ...trackingTabs].find(
    (tItem) => tItem.id === activeView
  );
  const wirdSummary = getDailyWirdSummary(personalKhatmaPlan);

  return (
    <header
      className={`sticky top-0 z-30 bayan-header-glass backdrop-blur-md transition-colors ${
        activeView === 'mushaf' ? 'hidden lg:block' : ''
      }`}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3 sm:gap-5">
        {/* Zone 1: Brand Wordmark */}
        <button
          type="button"
          onClick={() => {
            onSelectView('mushaf');
            setIsDesktopMoreOpen(false);
          }}
          className="flex items-center gap-2.5 cursor-pointer group whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A] rounded-xl p-1 -ms-1"
        >
          <span className="w-9 h-9 rounded-xl overflow-hidden bg-[#07213a] border border-[#D9B45A]/50 flex items-center justify-center shadow-md group-hover:scale-105 transition-transform shrink-0">
            <img
              src="/bayan-logo-mark.png?v=2"
              alt=""
              width={36}
              height={36}
              className="w-full h-full object-cover"
              decoding="async"
            />
          </span>
          <span className="font-bold text-lg text-[#1B1A17] dark:text-[#F6EFDD] font-kufi tracking-tight">
            {t('بَيَان', 'Bayan')}
          </span>
        </button>

        {/* Zone 2: Primary Desktop Navigation + Organized 2-Group Overflow Menu */}
        <nav
          aria-label={t('التنقل الرئيسي', 'Main navigation')}
          className="hidden lg:flex items-center gap-1 h-full"
        >
          {[
            { id: 'mushaf', label: t('المصحف الشريف', "Mus'haf"), icon: BookOpen },
            { id: 'memorization', label: t('حلقة الحفظ', 'Hifz Circle'), icon: Award },
            { id: 'ruqyah', label: t('الرقية الشرعية', 'Ruqyah'), icon: ShieldCheck },
            { id: 'khatma', label: t('الختمات', 'Khatmas'), icon: Sparkles },
          ].map((tab) => {
            const Icon = tab.icon;
            const isActive = activeView === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                aria-current={isActive ? 'page' : undefined}
                onClick={() => {
                  onSelectView(tab.id as ActiveView);
                  setIsDesktopMoreOpen(false);
                }}
                className={`relative h-full px-3.5 text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A] ${
                  isActive
                    ? 'text-[#8A6418] dark:text-[#D9B45A] font-bold'
                    : 'text-[#4A4338] dark:text-slate-300 hover:text-[#1B1A17] dark:hover:text-[#F6EFDD]'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span>{tab.label}</span>
                {isActive && (
                  <span className="absolute bottom-0 inset-x-2 h-0.5 bg-[#8A6418] dark:bg-[#D9B45A] rounded-full" />
                )}
              </button>
            );
          })}

          {/* Secondary Destinations Dropdown ("More") — 2 Logical Groups */}
          <div ref={desktopMoreRef} className="relative h-full flex items-center">
            <button
              type="button"
              onClick={() => setIsDesktopMoreOpen((o) => !o)}
              aria-expanded={isDesktopMoreOpen}
              aria-haspopup="menu"
              className={`relative h-full px-3.5 text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A] ${
                activeSecondary
                  ? 'text-[#8A6418] dark:text-[#D9B45A] font-bold'
                  : isDesktopMoreOpen
                  ? 'text-[#1B1A17] dark:text-[#F6EFDD]'
                  : 'text-[#4A4338] dark:text-slate-300 hover:text-[#1B1A17] dark:hover:text-[#F6EFDD]'
              }`}
            >
              <span>{activeSecondary ? activeSecondary.label : t('المزيد', 'More')}</span>
              <ChevronDown
                className={`w-3.5 h-3.5 transition-transform ${
                  isDesktopMoreOpen ? 'rotate-180' : ''
                }`}
              />
              {activeSecondary && (
                <span className="absolute bottom-0 inset-x-2 h-0.5 bg-[#8A6418] dark:bg-[#D9B45A] rounded-full" />
              )}
            </button>

            {isDesktopMoreOpen && (
              <div
                role="menu"
                className="absolute top-full end-0 mt-1.5 w-72 rounded-2xl bg-[#FBF7EE] dark:bg-[#10161f] border border-[#D9B45A]/35 shadow-2xl p-2 z-50 space-y-2"
              >
                <div className="space-y-0.5">
                  <div className="px-2.5 pt-1 pb-0.5 text-[10px] font-bold text-[#8A6418] dark:text-[#D9B45A]/90">
                    {t('التعلّم والتدبّر', 'Learning & Reflection')}
                  </div>
                  {learningTabs.map((item) => {
                    const Icon = item.icon;
                    const isSelected = activeView === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        role="menuitem"
                        aria-current={isSelected ? 'page' : undefined}
                        onClick={() => {
                          onSelectView(item.id);
                          setIsDesktopMoreOpen(false);
                        }}
                        className={`w-full min-h-[44px] text-start p-2 rounded-xl flex items-center gap-3 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A] ${
                          isSelected
                            ? 'bg-[#1F3A6E] dark:bg-[#1F3A6E]/60 text-[#F6EFDD] dark:text-[#D9B45A] border border-[#648CD4]/45'
                            : 'text-[#1B1A17] dark:text-[#E9E3D3] hover:bg-[#EFE6D1] dark:hover:bg-slate-800/80 border border-transparent'
                        }`}
                      >
                        <span
                          className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                            isSelected
                              ? 'bg-[#D9B45A]/20 text-[#D9B45A]'
                              : 'bg-white dark:bg-slate-950 border border-[#D9B45A]/20 dark:border-slate-800 text-[#1F3A6E] dark:text-slate-300'
                          }`}
                        >
                          <Icon className="w-4 h-4" />
                        </span>
                        <span className="min-w-0">
                          <span className="block text-xs font-bold">{item.label}</span>
                          <span
                            className={`block text-[10px] truncate ${
                              isSelected ? 'text-[#E9E3D3]/80' : 'text-[#5C5549] dark:text-slate-400'
                            }`}
                          >
                            {item.sub}
                          </span>
                        </span>
                      </button>
                    );
                  })}
                </div>

                <div className="border-t border-[#D9B45A]/20 dark:border-slate-800 pt-1.5 space-y-0.5">
                  <div className="px-2.5 pt-0.5 pb-0.5 text-[10px] font-bold text-[#1F3A6E] dark:text-[#648CD4]">
                    {t('المتابعة الشخصية', 'Personal Tracking')}
                  </div>
                  {trackingTabs.map((item) => {
                    const Icon = item.icon;
                    const isSelected = activeView === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        role="menuitem"
                        aria-current={isSelected ? 'page' : undefined}
                        onClick={() => {
                          onSelectView(item.id);
                          setIsDesktopMoreOpen(false);
                        }}
                        className={`w-full min-h-[44px] text-start p-2 rounded-xl flex items-center gap-3 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A] ${
                          isSelected
                            ? 'bg-[#1F3A6E] dark:bg-[#1F3A6E]/60 text-[#F6EFDD] dark:text-[#D9B45A] border border-[#648CD4]/45'
                            : 'text-[#1B1A17] dark:text-[#E9E3D3] hover:bg-[#EFE6D1] dark:hover:bg-slate-800/80 border border-transparent'
                        }`}
                      >
                        <span
                          className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                            isSelected
                              ? 'bg-[#D9B45A]/20 text-[#D9B45A]'
                              : 'bg-white dark:bg-slate-950 border border-[#D9B45A]/20 dark:border-slate-800 text-[#1F3A6E] dark:text-slate-300'
                          }`}
                        >
                          <Icon className="w-4 h-4" />
                        </span>
                        <span className="min-w-0">
                          <span className="block text-xs font-bold">{item.label}</span>
                          <span
                            className={`block text-[10px] truncate ${
                              isSelected ? 'text-[#E9E3D3]/80' : 'text-[#5C5549] dark:text-slate-400'
                            }`}
                          >
                            {item.sub}
                          </span>
                        </span>
                      </button>
                    );
                  })}
                </div>

                <div className="pt-1.5 mt-1 border-t border-[#D9B45A]/20 dark:border-slate-800">
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setIsDesktopMoreOpen(false);
                      onOpenDockCustomize();
                    }}
                    className="w-full min-h-[44px] text-start p-2 rounded-xl flex items-center gap-2.5 text-[#1B1A17] dark:text-[#E9E3D3] hover:bg-[#EFE6D1] dark:hover:bg-slate-800/80 transition-colors cursor-pointer text-xs font-bold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
                  >
                    <span className="w-8 h-8 rounded-lg bg-amber-500/10 text-amber-700 dark:text-amber-400 flex items-center justify-center shrink-0 border border-amber-500/20">
                      <Settings className="w-4 h-4" />
                    </span>
                    <div>
                      <div>{t('ترتيب وتخصيص الشريط الدائري', 'Customize Circular Dock')}</div>
                      <div className="text-[10px] text-[#5C5549] dark:text-slate-400 font-normal">
                        {t('رتّب الأقسام المفضلة لتظهر في المقدمة', 'Arrange favorite sections upfront')}
                      </div>
                    </div>
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setIsDesktopMoreOpen(false);
                      onOpenPrivacyCenter();
                    }}
                    className="w-full min-h-[44px] mt-1 text-start p-2 rounded-xl flex items-center gap-2.5 text-[#1B1A17] dark:text-[#E9E3D3] hover:bg-[#EFE6D1] dark:hover:bg-slate-800/80 transition-colors cursor-pointer text-xs font-bold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
                  >
                    <span className="w-8 h-8 rounded-lg bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 flex items-center justify-center shrink-0 border border-emerald-500/20">
                      <ShieldCheck className="w-4 h-4" />
                    </span>
                    <div>
                      <div>{t('الخصوصية والتحكم بالبيانات', 'Privacy & Data Center')}</div>
                      <div className="text-[10px] text-[#5C5549] dark:text-slate-400 font-normal">
                        {t('موافقة الصوت والتصدير وحذف البيانات', 'Consent, export & deletion')}
                      </div>
                    </div>
                  </button>
                  {onOpenOnboarding && (
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setIsDesktopMoreOpen(false);
                        onOpenOnboarding();
                      }}
                      className="w-full min-h-[44px] mt-1 text-start p-2 rounded-xl flex items-center gap-2.5 text-[#1B1A17] dark:text-[#E9E3D3] hover:bg-[#EFE6D1] dark:hover:bg-slate-800/80 transition-colors cursor-pointer text-xs font-bold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
                    >
                      <span className="w-8 h-8 rounded-lg bg-[#1F3A6E]/10 dark:bg-[#D9B45A]/15 text-[#1F3A6E] dark:text-[#D9B45A] flex items-center justify-center shrink-0 border border-[#D9B45A]/25">
                        <Compass className="w-4 h-4" />
                      </span>
                      <div>
                        <div>{t('إعادة فتح دليل البدء', 'Reopen Setup Guide')}</div>
                        <div className="text-[10px] text-[#5C5549] dark:text-slate-400 font-normal">
                          {t('الهدف والرواية والقارئ والمظهر', 'Goal, Riwayah, reciter & theme')}
                        </div>
                      </div>
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        </nav>

        {/* Zone 3: Utilities, Language Switcher, Day/Night Theme Toggle & Daily Wird */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <PWAInstallButton />
          <AmbientAudioBar />

          <button
            type="button"
            onClick={toggleLang}
            aria-label={t('Switch interface to English', 'التبديل إلى الواجهة العربية')}
            title={t('Switch to English', 'التبديل إلى العربية')}
            className="min-w-[40px] min-h-[40px] flex items-center justify-center gap-1.5 px-2.5 rounded-xl bg-white/90 dark:bg-slate-900 hover:bg-[#EFE6D1] dark:hover:bg-slate-800 border border-[#D9B45A]/30 dark:border-slate-800 text-[#1B1A17] dark:text-[#F6EFDD] text-xs font-bold transition-colors cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
          >
            <Languages className="w-3.5 h-3.5 text-[#8A6418] dark:text-[#D9B45A] shrink-0" />
            <span>{lang === 'ar' ? 'EN' : 'عربي'}</span>
          </button>

          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={
              appTheme === 'dark'
                ? t('التبديل إلى الوضع النهاري', 'Switch to light mode')
                : t('التبديل إلى الوضع الليلي', 'Switch to dark mode')
            }
            title={
              appTheme === 'dark'
                ? t('الوضع النهاري الدافئ', 'Warm Day Mode')
                : t('الوضع الليلي الهادي', 'Calm Night Mode')
            }
            className="min-w-[40px] min-h-[40px] flex items-center justify-center gap-1.5 px-2.5 rounded-xl bg-white/90 dark:bg-slate-900 hover:bg-[#EFE6D1] dark:hover:bg-slate-800 border border-[#D9B45A]/30 dark:border-slate-800 text-[#1B1A17] dark:text-[#F6EFDD] text-xs font-semibold transition-colors cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
          >
            {appTheme === 'dark' ? (
              <Sun className="w-4 h-4 text-[#D9B45A] shrink-0" />
            ) : (
              <Moon className="w-4 h-4 text-[#1F3A6E] shrink-0" />
            )}
            <span className="hidden xl:inline">
              {appTheme === 'dark' ? t('نهاري', 'Day') : t('ليلي', 'Night')}
            </span>
          </button>

          <button
            type="button"
            onClick={onOpenKhatmaPlanner}
            className={`min-h-[40px] flex items-center gap-1.5 py-2 px-3 sm:px-3.5 rounded-xl border text-xs font-bold whitespace-nowrap shrink-0 shadow-sm transition-colors cursor-pointer tabular-nums focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A] ${
              wirdSummary.hasPlan && wirdSummary.isTodayComplete
                ? 'bg-emerald-700 dark:bg-emerald-950/80 hover:bg-emerald-800 dark:hover:bg-emerald-900 border-emerald-500/50 text-white dark:text-emerald-200'
                : 'bg-[#1F3A6E] hover:bg-[#2E5499] border-[#648CD4]/45 text-[#F6EFDD]'
            }`}
            title={
              wirdSummary.hasPlan
                ? t(
                    `وِرد اليوم: ${formatLocalizedDigits(wirdSummary.todayPagesRead, lang)} من ${formatLocalizedDigits(wirdSummary.dailyTargetPages, lang)} صفحة`,
                    `Today's Wird: ${wirdSummary.todayPagesRead} of ${wirdSummary.dailyTargetPages} pages`
                  )
                : t('مخطط الورد والختمة الذكية', 'Smart Daily Wird & Khatma Planner')
            }
          >
            <Flame
              className={`w-3.5 h-3.5 shrink-0 ${
                wirdSummary.hasPlan && wirdSummary.isTodayComplete
                  ? 'text-emerald-300 dark:text-emerald-400'
                  : 'text-[#D9B45A]'
              }`}
            />
            {wirdSummary.hasPlan ? (
              <>
                <span className="sm:hidden">
                  {formatLocalizedDigits(wirdSummary.todayPagesRead, lang)}/
                  {formatLocalizedDigits(wirdSummary.dailyTargetPages, lang)}
                </span>
                <span className="hidden sm:inline">
                  {wirdSummary.isTodayComplete
                    ? t('✓ اكتمل الورد', '✓ Wird Done')
                    : t(
                        `الورد (${formatLocalizedDigits(wirdSummary.todayPagesRead, lang)}/${formatLocalizedDigits(wirdSummary.dailyTargetPages, lang)})`,
                        `Wird (${wirdSummary.todayPagesRead}/${wirdSummary.dailyTargetPages})`
                      )}
                </span>
              </>
            ) : (
              <>
                <span className="sm:hidden">{t('الورد', 'Wird')}</span>
                <span className="hidden sm:inline">{t('مخطط الورد', 'Daily Wird')}</span>
              </>
            )}
          </button>
        </div>
      </div>
    </header>
  );
};
