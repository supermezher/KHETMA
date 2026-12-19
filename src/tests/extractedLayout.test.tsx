import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { AppHeader } from '../components/app/AppHeader';
import { DockCustomizeModal } from '../components/app/DockCustomizeModal';
import {
  LazySectionErrorCard,
  SectionLoadingFallback,
} from '../components/app/LazySectionShell';
import { MobileMoreDrawer } from '../components/app/MobileMoreDrawer';
import { SurahPickerModal } from '../components/app/SurahPickerModal';
import { LanguageProvider } from '../utils/i18n';

describe('Modular App Shell Components SSR & Accessibility Parity', () => {
  it('renders AppHeader navigation tabs, active page state, and Wird summary', () => {
    const html = renderToStaticMarkup(
      <LanguageProvider>
        <AppHeader
          activeView="khatma"
          appTheme="dark"
          personalKhatmaPlan={null}
          onSelectView={() => {}}
          onToggleTheme={() => {}}
          onOpenKhatmaPlanner={() => {}}
          onOpenDockCustomize={() => {}}
          onOpenPrivacyCenter={() => {}}
        />
      </LanguageProvider>
    );

    expect(html).toContain('aria-label="التنقل الرئيسي"');
    expect(html).toContain('aria-current="page"');
    expect(html).toContain('بَيَان');
    expect(html).toContain('الختمات');
    expect(html).toContain('مخطط الورد');
  });

  it('renders SurahPickerModal with accessible dialog, tabs, and Surah cards', () => {
    const html = renderToStaticMarkup(
      <LanguageProvider>
        <SurahPickerModal
          isOpen
          pickerTab="surahs"
          currentSurahNumber={1}
          activeAyahNumber={1}
          isPlayingAudio={false}
          riwayah="hafs"
          onChangeTab={() => {}}
          onClose={() => {}}
          onSelectSurah={() => {}}
          onNavigateToAyah={() => {}}
          onPlayAyahAudio={() => {}}
          onPauseAudio={() => {}}
        />
      </LanguageProvider>
    );

    expect(html).toContain('role="dialog"');
    expect(html).toContain('aria-modal="true"');
    expect(html).toContain('role="tablist"');
    expect(html).toContain('الفاتحة');
    expect(html).toContain('البقرة');
  });

  it('renders DockCustomizeModal with upfront badges and accessible move controls', () => {
    const items = ['mushaf', 'audio', 'khatma', 'memorization', 'journal'].map((id) => ({
      id,
      label: `Section ${id}`,
      title: `Open ${id}`,
      isActive: id === 'mushaf',
      icon: <span />,
      onClick: () => {},
    }));

    const html = renderToStaticMarkup(
      <LanguageProvider>
        <DockCustomizeModal
          isOpen
          items={items}
          onUpdateOrder={() => {}}
          onClose={() => {}}
        />
      </LanguageProvider>
    );

    expect(html).toContain('role="dialog"');
    expect(html).toContain('Section mushaf');
    expect(html).toContain('في المقدمة');
    expect(html).toContain('إعادة ضبط الافتراضي');
  });

  it('renders MobileMoreDrawer bottom nav and LazySectionShell states cleanly', () => {
    const drawerHtml = renderToStaticMarkup(
      <LanguageProvider>
        <MobileMoreDrawer
          activeView="memorization"
          isFullScreenReading={false}
          dockMode="hidden"
          isMobileMoreOpen
          appTheme="dark"
          onSetMobileMoreOpen={() => {}}
          onSelectView={() => {}}
          onToggleTheme={() => {}}
          onEnterFullScreen={() => {}}
          onOpenKhatmaPlanner={() => {}}
          onOpenDockCustomize={() => {}}
          onOpenPrivacyCenter={() => {}}
        />
      </LanguageProvider>
    );

    expect(drawerHtml).toContain('aria-label="التنقل السفلي"');
    expect(drawerHtml).toContain('aria-label="أقسام بيان القرآنية"');
    expect(drawerHtml).toContain('تحفيظ الصغار');

    const fallbackHtml = renderToStaticMarkup(
      <LanguageProvider>
        <SectionLoadingFallback />
        <LazySectionErrorCard onRetry={() => {}} />
      </LanguageProvider>
    );
    expect(fallbackHtml).toContain('جارٍ تجهيز القسم');
    expect(fallbackHtml).toContain('إعادة المحاولة');
  });
});
