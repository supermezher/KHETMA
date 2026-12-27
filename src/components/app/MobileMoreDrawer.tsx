import React, { useEffect, useRef } from 'react';
import {
  Award,
  BookOpen,
  Calendar,
  Compass,
  Flame,
  Globe,
  Heart,
  HelpCircle,
  Languages,
  Maximize2,
  Menu,
  Moon,
  PenLine,
  Settings,
  ShieldCheck,
  Sparkles,
  Sprout,
  Sun,
  X,
} from 'lucide-react';
import { AppTheme } from '../../utils/appTheme';
import { useLanguage } from '../../utils/i18n';
import { useModalFocusTrap } from '../../utils/phase3Helpers';
import type { ActiveView } from './navigationTypes';

interface MobileMoreDrawerProps {
  activeView: ActiveView;
  isFullScreenReading: boolean;
  dockMode: 'mushaf' | 'navigation' | 'hidden';
  isMobileMoreOpen: boolean;
  appTheme: AppTheme;
  onSetMobileMoreOpen: (open: boolean) => void;
  onSelectView: (view: ActiveView) => void;
  onToggleTheme: () => void;
  onEnterFullScreen: () => void;
  onOpenKhatmaPlanner: () => void;
  onOpenDockCustomize: () => void;
  onOpenPrivacyCenter: () => void;
  onOpenOnboarding?: () => void;
}

export const MobileMoreDrawer: React.FC<MobileMoreDrawerProps> = ({
  activeView,
  isFullScreenReading,
  dockMode,
  isMobileMoreOpen,
  appTheme,
  onSetMobileMoreOpen,
  onSelectView,
  onToggleTheme,
  onEnterFullScreen,
  onOpenKhatmaPlanner,
  onOpenDockCustomize,
  onOpenPrivacyCenter,
  onOpenOnboarding,
}) => {
  const { lang, toggleLang, t } = useLanguage();
  const mobileMoreDrawerRef = useRef<HTMLDivElement | null>(null);
  const bottomNavRef = useRef<HTMLElement | null>(null);
  const isBottomNavVisible = !isFullScreenReading && dockMode === 'hidden';

  useEffect(() => {
    if (typeof window === 'undefined' || typeof document === 'undefined') return;
    const node = bottomNavRef.current;
    const rootStyle = document.documentElement.style;
    if (!isBottomNavVisible || !node) {
      rootStyle.removeProperty('--bayan-bottom-nav-height');
      return;
    }

    const updateNavHeight = () => {
      const rect = node.getBoundingClientRect();
      if (rect.height > 0) {
        rootStyle.setProperty('--bayan-bottom-nav-height', `${Math.ceil(rect.height)}px`);
      } else {
        rootStyle.removeProperty('--bayan-bottom-nav-height');
      }
    };

    updateNavHeight();
    let observer: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(updateNavHeight);
      observer.observe(node);
    }
    window.addEventListener('resize', updateNavHeight);
    window.addEventListener('orientationchange', updateNavHeight);

    return () => {
      observer?.disconnect();
      window.removeEventListener('resize', updateNavHeight);
      window.removeEventListener('orientationchange', updateNavHeight);
      rootStyle.removeProperty('--bayan-bottom-nav-height');
    };
  }, [isBottomNavVisible]);

  useModalFocusTrap(isMobileMoreOpen, mobileMoreDrawerRef, () => onSetMobileMoreOpen(false));

  return (
    <>
      {/* Mobile Bottom Navigation Bar (Only active in protected studio/kids modes where Circular Dock is hidden) */}
      {isBottomNavVisible && (
        <nav
          ref={bottomNavRef}
          aria-label={t('التنقل السفلي', 'Bottom navigation')}
          className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-[#FBF7EE]/95 dark:bg-[#0d121a]/95 border-t border-[#D9B45A]/25 dark:border-slate-800 backdrop-blur-xl shadow-2xl flex items-center justify-around px-2 pt-1.5 pb-[max(0.375rem,env(safe-area-inset-bottom))] select-none"
        >
          {[
            { id: 'mushaf', label: t('المصحف', "Mus'haf"), icon: BookOpen },
            { id: 'memorization', label: t('الحفظ', 'Hifz'), icon: Award },
            { id: 'ruqyah', label: t('الرقية', 'Ruqyah'), icon: ShieldCheck },
            { id: 'khatma', label: t('الختمات', 'Khatma'), icon: Sparkles },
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
                  onSetMobileMoreOpen(false);
                }}
                className={`min-h-[44px] flex flex-col items-center justify-center flex-1 py-1 rounded-xl transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A] ${
                  isActive
                    ? 'text-[#8A6418] dark:text-[#D9B45A] font-bold'
                    : 'text-[#4A4338] dark:text-slate-300 hover:text-[#1B1A17] dark:hover:text-white'
                }`}
              >
                <div
                  className={`p-1 rounded-lg transition-colors ${
                    isActive ? 'bg-[#1F3A6E] dark:bg-[#1F3A6E]/60 text-[#D9B45A]' : ''
                  }`}
                >
                  <Icon className="w-5 h-5" />
                </div>
                <span className="text-[11px] mt-0.5 tracking-tight font-medium">{tab.label}</span>
              </button>
            );
          })}

          {/* More Drawer Button */}
          <button
            type="button"
            onClick={() => onSetMobileMoreOpen(!isMobileMoreOpen)}
            aria-expanded={isMobileMoreOpen}
            className={`min-h-[44px] flex flex-col items-center justify-center flex-1 py-1 rounded-xl transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A] ${
              isMobileMoreOpen ||
              ['kids', 'translations', 'mood', 'analytics', 'tajweed', 'journal'].includes(activeView)
                ? 'text-[#8A6418] dark:text-[#D9B45A] font-bold'
                : 'text-[#4A4338] dark:text-slate-300 hover:text-[#1B1A17] dark:hover:text-white'
            }`}
          >
            <div
              className={`p-1 rounded-lg transition-colors ${
                isMobileMoreOpen ||
                ['kids', 'translations', 'mood', 'analytics', 'tajweed', 'journal'].includes(activeView)
                  ? 'bg-[#1F3A6E] dark:bg-[#1F3A6E]/60 text-[#D9B45A]'
                  : ''
              }`}
            >
              <Menu className="w-5 h-5" />
            </div>
            <span className="text-[11px] mt-0.5 tracking-tight font-medium">
              {t('المزيد', 'More')}
            </span>
          </button>
        </nav>
      )}

      {/* Mobile "More" Bottom Sheet Drawer (2 Organized Groups) */}
      {isMobileMoreOpen && !isFullScreenReading && (
        <>
          <div
            className="lg:hidden fixed inset-0 z-50 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200"
            onClick={() => onSetMobileMoreOpen(false)}
          />

          <div
            ref={mobileMoreDrawerRef}
            role="dialog"
            aria-modal="true"
            aria-label={t('أقسام بيان القرآنية', 'Bayan Sections')}
            className="lg:hidden fixed bottom-0 left-0 right-0 z-50 max-h-[85vh] bg-[#FBF7EE] dark:bg-[#10161f] border-t border-[#D9B45A]/35 rounded-t-3xl shadow-2xl p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] overflow-y-auto animate-in slide-from-bottom duration-250 space-y-4"
          >
            <div className="w-12 h-1.5 bg-[#D9B45A]/40 dark:bg-slate-700 rounded-full mx-auto" />

            <div className="flex items-center justify-between pb-2 border-b border-[#D9B45A]/20 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-[#8A6418] dark:text-[#D9B45A]" />
                <h3 className="font-bold text-[#1B1A17] dark:text-[#F6EFDD] text-sm font-kufi">
                  {t('أقسام بيان القرآنية', 'Bayan Sections')}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => onSetMobileMoreOpen(false)}
                aria-label={t('إغلاق القائمة', 'Close menu')}
                className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg text-[#5C5549] dark:text-slate-400 hover:text-[#1B1A17] dark:hover:text-white hover:bg-[#EFE6D1] dark:hover:bg-slate-800 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-4">
              {/* Group 1: Learning & Tadabbur */}
              <div className="space-y-2">
                <div className="text-[11px] font-bold text-[#8A6418] dark:text-[#D9B45A] px-1">
                  {t('التعلّم والتدبّر', 'Learning & Reflection')}
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  {[
                    {
                      id: 'translations',
                      label: t('ترجمات المعاني', 'Translations'),
                      sub: t('السويدية والإنجليزية ولغات أخرى', 'Swedish, English & more'),
                      icon: Globe,
                      color:
                        'text-[#1F3A6E] dark:text-[#648CD4] bg-[#1F3A6E]/10 dark:bg-[#1F3A6E]/40 border-[#648CD4]/35',
                    },
                    {
                      id: 'tajweed',
                      label: t('موسوعة التجويد', 'Tajweed Guide'),
                      sub: t('أحكام التلاوة والتدريب الصوتي', 'Rules & audio practice'),
                      icon: HelpCircle,
                      color:
                        'text-[#8A6418] dark:text-[#D9B45A] bg-[#D9B45A]/15 border-[#D9B45A]/30',
                    },
                    {
                      id: 'kids',
                      label: t('تحفيظ الصغار', 'Kids Hifz'),
                      sub: t('تلقين صوتي ونجوم للأطفال', 'Audio prompting & rewards'),
                      icon: Sprout,
                      color:
                        'text-emerald-700 dark:text-emerald-300 bg-emerald-500/15 dark:bg-emerald-950/60 border-emerald-500/40',
                    },
                    {
                      id: 'mood',
                      label: t('القرآن حياتي', 'Quran & Mood'),
                      sub: t('آيات بحسب مشاعرك وحالك', 'Verses for your heart'),
                      icon: Heart,
                      color:
                        'text-[#1F3A6E] dark:text-[#648CD4] bg-[#1F3A6E]/10 dark:bg-[#1F3A6E]/40 border-[#648CD4]/35',
                    },
                  ].map((item) => {
                    const Icon = item.icon;
                    const isActive = activeView === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        aria-current={isActive ? 'page' : undefined}
                        onClick={() => {
                          onSelectView(item.id as ActiveView);
                          onSetMobileMoreOpen(false);
                        }}
                        className={`min-h-[44px] p-3 rounded-2xl border text-start transition-all flex flex-col gap-2 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A] ${
                          isActive
                            ? 'bg-[#1F3A6E] dark:bg-[#1F3A6E]/55 border-[#D9B45A] text-[#F6EFDD] shadow-md'
                            : 'bg-white dark:bg-slate-950/70 border-[#D9B45A]/25 dark:border-slate-800 text-[#1B1A17] dark:text-slate-200 hover:border-[#D9B45A]/50 dark:hover:border-slate-700'
                        }`}
                      >
                        <div
                          className={`w-8 h-8 rounded-xl border flex items-center justify-center ${
                            isActive
                              ? 'bg-[#D9B45A]/20 border-[#D9B45A]/45 text-[#D9B45A]'
                              : item.color
                          }`}
                        >
                          <Icon className="w-4 h-4" />
                        </div>
                        <div>
                          <div
                            className={`font-bold text-xs ${
                              isActive ? 'text-[#F6EFDD]' : 'text-[#1B1A17] dark:text-[#F6EFDD]'
                            }`}
                          >
                            {item.label}
                          </div>
                          <div
                            className={`text-[11px] leading-tight mt-0.5 ${
                              isActive ? 'text-[#E9E3D3]/80' : 'text-[#5C5549] dark:text-slate-400'
                            }`}
                          >
                            {item.sub}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Group 2: Personal Tracking */}
              <div className="space-y-2">
                <div className="text-[11px] font-bold text-[#1F3A6E] dark:text-[#648CD4] px-1">
                  {t('المتابعة الشخصية', 'Personal Tracking')}
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  {[
                    {
                      id: 'analytics',
                      label: t('سجل الختمات', 'Reading Log'),
                      sub: t('إحصاءات التدبر والنسخ الاحتياطي', 'Stats & local backups'),
                      icon: Calendar,
                      color:
                        'text-[#1F3A6E] dark:text-[#648CD4] bg-[#1F3A6E]/10 dark:bg-[#1F3A6E]/40 border-[#648CD4]/35',
                    },
                    {
                      id: 'journal',
                      label: t('مفكرتي والعلامات', 'Notes & Bookmarks'),
                      sub: t('خواطر التدبر وعلامات الوقف', 'Reflections & bookmarks'),
                      icon: PenLine,
                      color:
                        'text-[#1F3A6E] dark:text-[#648CD4] bg-[#1F3A6E]/10 dark:bg-[#1F3A6E]/40 border-[#648CD4]/35',
                    },
                    {
                      id: 'planner',
                      label: t('مخطط الورد', 'Daily Wird'),
                      sub: t('جدول الختمة الميسرة في ٣٠ يوماً', 'Guided 30-day Khatma plan'),
                      icon: Flame,
                      color:
                        'text-[#8A6418] dark:text-[#D9B45A] bg-[#D9B45A]/15 border-[#D9B45A]/30',
                      action: () => {
                        onSetMobileMoreOpen(false);
                        onOpenKhatmaPlanner();
                      },
                    },
                  ].map((item) => {
                    const Icon = item.icon;
                    const isActive = activeView === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        aria-current={isActive ? 'page' : undefined}
                        onClick={() => {
                          if (item.action) {
                            item.action();
                          } else {
                            onSelectView(item.id as ActiveView);
                            onSetMobileMoreOpen(false);
                          }
                        }}
                        className={`min-h-[44px] p-3 rounded-2xl border text-start transition-all flex flex-col gap-2 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A] ${
                          isActive
                            ? 'bg-[#1F3A6E] dark:bg-[#1F3A6E]/55 border-[#D9B45A] text-[#F6EFDD] shadow-md'
                            : 'bg-white dark:bg-slate-950/70 border-[#D9B45A]/25 dark:border-slate-800 text-[#1B1A17] dark:text-slate-200 hover:border-[#D9B45A]/50 dark:hover:border-slate-700'
                        }`}
                      >
                        <div
                          className={`w-8 h-8 rounded-xl border flex items-center justify-center ${
                            isActive
                              ? 'bg-[#D9B45A]/20 border-[#D9B45A]/45 text-[#D9B45A]'
                              : item.color
                          }`}
                        >
                          <Icon className="w-4 h-4" />
                        </div>
                        <div>
                          <div
                            className={`font-bold text-xs ${
                              isActive ? 'text-[#F6EFDD]' : 'text-[#1B1A17] dark:text-[#F6EFDD]'
                            }`}
                          >
                            {item.label}
                          </div>
                          <div
                            className={`text-[11px] leading-tight mt-0.5 ${
                              isActive ? 'text-[#E9E3D3]/80' : 'text-[#5C5549] dark:text-slate-400'
                            }`}
                          >
                            {item.sub}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="pt-2 border-t border-[#D9B45A]/20 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs text-[#5C5549] dark:text-slate-400">
              <div className="flex flex-col gap-0.5 text-[11px]">
                <span>
                  {t('وقف خيري لوجه الله تعالى', 'Charitable Sadaqah Jariyah project')}
                </span>
                <span className="text-[#8A6418] dark:text-[#D9B45A] font-semibold">
                  {t('تطوير: محمد مزهر', 'Developed by Mohammed Mezher')}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={toggleLang}
                  aria-label={t('Switch interface to English', 'التبديل إلى الواجهة العربية')}
                  className="min-h-[40px] py-1.5 px-3 rounded-xl bg-white dark:bg-slate-950 border border-[#D9B45A]/30 dark:border-slate-800 text-[#1B1A17] dark:text-[#F6EFDD] font-bold text-xs flex items-center gap-1.5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
                >
                  <Languages className="w-3.5 h-3.5 text-[#8A6418] dark:text-[#D9B45A]" />
                  <span>{lang === 'ar' ? 'EN' : 'عربي'}</span>
                </button>
                <button
                  type="button"
                  onClick={onToggleTheme}
                  className="min-h-[40px] py-1.5 px-3 rounded-xl bg-white dark:bg-slate-950 border border-[#D9B45A]/30 dark:border-slate-800 text-[#1B1A17] dark:text-[#F6EFDD] font-bold text-xs flex items-center gap-1.5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
                >
                  {appTheme === 'dark' ? (
                    <Sun className="w-3.5 h-3.5 text-[#D9B45A]" />
                  ) : (
                    <Moon className="w-3.5 h-3.5 text-[#1F3A6E]" />
                  )}
                  <span>{appTheme === 'dark' ? t('نهاري', 'Day') : t('ليلي', 'Night')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onSetMobileMoreOpen(false);
                    onEnterFullScreen();
                  }}
                  className="min-h-[40px] py-1.5 px-3 rounded-xl bg-[#D9B45A]/15 border border-[#D9B45A]/35 text-[#8A6418] dark:text-[#D9B45A] font-bold text-xs flex items-center gap-1 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
                >
                  <Maximize2 className="w-3.5 h-3.5" />
                  <span>{t('ملء الشاشة', 'Fullscreen')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onSetMobileMoreOpen(false);
                    onOpenDockCustomize();
                  }}
                  className="min-h-[40px] py-1.5 px-3 rounded-xl bg-[#EFE6D1] dark:bg-slate-800 border border-[#8A6418]/30 dark:border-slate-700 text-[#1B1A17] dark:text-[#F6EFDD] font-bold text-xs flex items-center gap-1.5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
                >
                  <Settings className="w-3.5 h-3.5 text-[#8A6418] dark:text-[#D9B45A]" />
                  <span>{t('ترتيب الشريط', 'Reorder Dock')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onSetMobileMoreOpen(false);
                    onOpenPrivacyCenter();
                  }}
                  className="min-h-[40px] py-1.5 px-3 rounded-xl bg-emerald-500/10 border border-emerald-500/35 text-emerald-800 dark:text-emerald-200 font-bold text-xs flex items-center gap-1.5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
                >
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>{t('الخصوصية', 'Privacy')}</span>
                </button>
                {onOpenOnboarding && (
                  <button
                    type="button"
                    onClick={() => {
                      onSetMobileMoreOpen(false);
                      onOpenOnboarding();
                    }}
                    className="min-h-[40px] py-1.5 px-3 rounded-xl bg-[#1F3A6E]/10 dark:bg-[#1F3A6E]/40 border border-[#648CD4]/35 text-[#1F3A6E] dark:text-[#93B4EB] font-bold text-xs flex items-center gap-1.5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
                  >
                    <Compass className="w-3.5 h-3.5" />
                    <span>{t('دليل البدء', 'Setup Guide')}</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        </>
      )}
    </>
  );
};
