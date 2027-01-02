import React from 'react';
import {
  BookOpen,
  CheckCircle2,
  Compass,
  Heart,
  Plus,
  Search,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import { RUQYAH_ETIQUETTES } from '../data/ruqyahData';
import { formatLocalizedDigits, useLanguage } from '../utils/i18n';
import { resolveNextTabIndex } from '../utils/phase8Helpers';
import { RuqyahTabType, useRuqyahAudioAndState } from '../hooks/useRuqyahAudioAndState';
import { RuqyahHeroAndControls } from './ruqyah/RuqyahHeroAndControls';
import { RuqyahEtiquetteView } from './ruqyah/RuqyahEtiquetteView';
import { RuqyahItemCard } from './ruqyah/RuqyahItemCard';
import { RuqyahModals } from './ruqyah/RuqyahModals';

interface RuqyahSectionProps {
  onNavigateToAyah?: (surahNumber: number, ayahNumber: number) => void;
  onPlayAyahAudio?: (ayahNumber: number, surahNumber?: number) => void;
}

export const RuqyahSection: React.FC<RuqyahSectionProps> = ({
  onNavigateToAyah,
}) => {
  const { lang, isEnglish } = useLanguage();
  const s = useRuqyahAudioAndState();

  const tabItems = [
    { id: 'all' as RuqyahTabType, label: isEnglish ? 'All Ruqyah' : 'الرقية الشاملة', count: s.allItems.length, icon: Sparkles },
    ...(s.customItems.length > 0
      ? [{ id: 'custom' as RuqyahTabType, label: isEnglish ? 'My Custom Items' : 'أورادي المضافة', count: s.customItems.length, icon: Plus }]
      : []),
    { id: 'quranic' as RuqyahTabType, label: isEnglish ? 'Quranic Healing' : 'آيات الشفاء والحفظ', count: s.allItems.filter((i) => i.category === 'quranic').length, icon: BookOpen },
    { id: 'prophetic' as RuqyahTabType, label: isEnglish ? 'Prophetic Duas' : 'الأدعية النبوية', count: s.allItems.filter((i) => i.category === 'prophetic').length, icon: ShieldCheck },
    { id: 'sakina' as RuqyahTabType, label: isEnglish ? 'Serenity & Calm' : 'سكينة وطرد القلق', count: s.allItems.filter((i) => i.category === 'sakina').length, icon: Heart },
    { id: 'etiquette' as RuqyahTabType, label: isEnglish ? 'Etiquette & Sunnah' : 'آداب وسنن الرقية', count: RUQYAH_ETIQUETTES.length, icon: Compass },
  ];

  return (
    <div className="space-y-6 pb-24 animate-in fade-in duration-200">
      <RuqyahHeroAndControls
        allItems={s.allItems}
        customItemsCount={s.customItems.length}
        completedCount={s.completedCount}
        selectedReciter={s.selectedReciter}
        setSelectedReciter={s.setSelectedReciter}
        isReciterMenuOpen={s.isReciterMenuOpen}
        setIsReciterMenuOpen={s.setIsReciterMenuOpen}
        playingItemId={s.playingItemId}
        playingAyahIndex={s.playingAyahIndex}
        isPlayingAudio={s.isPlayingAudio}
        isSpeakingDua={s.isSpeakingDua}
        playbackSpeed={s.playbackSpeed}
        setPlaybackSpeed={s.setPlaybackSpeed}
        autoLoopUntilTarget={s.autoLoopUntilTarget}
        setAutoLoopUntilTarget={s.setAutoLoopUntilTarget}
        ruqyahAudioRefsCount={s.ruqyahAudioRefs.length}
        isRuqyahAudioCached={s.isRuqyahAudioCached}
        isCachingRuqyahAudio={s.isCachingRuqyahAudio}
        ruqyahCacheProgress={s.ruqyahCacheProgress}
        onOpenAddModal={s.handleOpenAddModal}
        onResetAll={s.handleResetAll}
        onToggleCacheRuqyahAudio={s.handleToggleCacheRuqyahAudio}
        onRestoreDefaults={s.handleRestoreDefaults}
        onStopAllAudio={s.stopAllAudio}
        onPlayAyah={s.playAyah}
      />

      {/* Tabs Filter Bar + Search + Pending Filter */}
      <div className="space-y-3 pb-1">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div
            role="tablist"
            aria-label={isEnglish ? 'Ruqyah categories' : 'أقسام الرقية الشرعية'}
            className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none select-none"
          >
            {tabItems.map((tab, idx) => {
              const Icon = tab.icon;
              const isActive = s.activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  id={`ruqyah-tab-${tab.id}`}
                  ref={(el) => {
                    s.tabButtonRefs.current[tab.id] = el;
                  }}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  aria-controls={tab.id === 'etiquette' ? 'ruqyah-panel-etiquette' : 'ruqyah-panel-items'}
                  tabIndex={isActive ? 0 : -1}
                  onClick={() => s.setActiveTab(tab.id)}
                  onKeyDown={(e) => {
                    const nextIdx = resolveNextTabIndex(idx, e.key, tabItems.length, !isEnglish);
                    if (nextIdx === null) return;
                    e.preventDefault();
                    const nextTab = tabItems[nextIdx];
                    if (nextTab) {
                      s.setActiveTab(nextTab.id);
                      s.tabButtonRefs.current[nextTab.id]?.focus();
                    }
                  }}
                  className={`min-h-[42px] flex items-center gap-2 py-2 px-4 rounded-xl text-xs font-bold whitespace-nowrap transition-all cursor-pointer tabular-nums focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A] ${
                    isActive
                      ? 'bg-[#1F3A6E] text-[#F6EFDD] shadow-lg ring-1 ring-[#D9B45A]/60'
                      : 'bg-[#FBF7EE] dark:bg-slate-900/80 text-[#5C5549] dark:text-slate-300 hover:text-[#1B1A17] dark:hover:text-white hover:bg-[#EFE6D1] dark:hover:bg-slate-800 border border-[#8A6418]/20 dark:border-slate-800'
                  }`}
                >
                  <Icon className={`w-3.5 h-3.5 shrink-0 ${isActive ? 'text-[#D9B45A]' : ''}`} />
                  <span>{tab.label}</span>
                  <span className={`text-[11px] font-semibold ${isActive ? 'text-[#D9B45A]' : 'text-[#8A6418] dark:text-[#D9B45A]'}`}>
                    ({formatLocalizedDigits(tab.count, lang)})
                  </span>
                </button>
              );
            })}
          </div>

          {s.activeTab !== 'etiquette' && s.completedCount > 0 && (
            <button
              type="button"
              onClick={() => s.setOnlyPending((prev) => !prev)}
              aria-pressed={s.onlyPending}
              className={`min-h-[42px] py-2 px-3.5 rounded-xl border text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors tabular-nums focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A] ${
                s.onlyPending
                  ? 'bg-[#D9B45A]/20 border-[#D9B45A] text-[#8A6418] dark:text-[#D9B45A]'
                  : 'bg-[#FBF7EE] dark:bg-slate-900 border-[#8A6418]/25 dark:border-slate-800 text-[#5C5549] dark:text-slate-300'
              }`}
            >
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
              <span>
                {s.onlyPending
                  ? isEnglish
                    ? `Showing Remaining (${formatLocalizedDigits(s.dailySummary.pendingCount, lang)})`
                    : `المتبقي فقط (${formatLocalizedDigits(s.dailySummary.pendingCount, lang)})`
                  : isEnglish
                  ? 'Hide Completed'
                  : 'إخفاء المكتمل'}
              </span>
            </button>
          )}
        </div>

        {s.activeTab !== 'etiquette' && (
          <div className="relative">
            <Search className="w-4 h-4 text-[#8A6418] dark:text-[#D9B45A] absolute start-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={s.searchQuery}
              onChange={(e) => s.setSearchQuery(e.target.value)}
              placeholder={
                isEnglish
                  ? 'Search Ruqyah verses, prophetic duas, sources, or virtues…'
                  : 'ابحث في آيات الرقية أو الأدعية النبوية أو المصادر والفضائل…'
              }
              aria-label={isEnglish ? 'Search Ruqyah entries' : 'البحث في أوراد الرقية الشرعية'}
              className="w-full min-h-[42px] ps-10 pe-11 py-2 rounded-2xl bg-[#FBF7EE] dark:bg-slate-900/90 border border-[#8A6418]/25 dark:border-slate-800 text-xs sm:text-sm text-[#1B1A17] dark:text-[#F6EFDD] placeholder-[#5C5549]/70 dark:placeholder-slate-500 focus:border-[#D9B45A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
            />
            {s.searchQuery && (
              <button
                type="button"
                onClick={() => s.setSearchQuery('')}
                aria-label={isEnglish ? 'Clear Ruqyah search' : 'مسح البحث'}
                className="absolute end-1.5 top-1/2 -translate-y-1/2 min-w-[40px] min-h-[40px] rounded-xl flex items-center justify-center text-[#5C5549] dark:text-slate-400 hover:text-[#1B1A17] dark:hover:text-white hover:bg-[#EFE6D1] dark:hover:bg-slate-800 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        )}
      </div>

      {/* VIEW 1: ETIQUETTE & SUNNAH GUIDE */}
      {s.activeTab === 'etiquette' ? (
        <RuqyahEtiquetteView />
      ) : (
        /* VIEW 2: RUQYAH ITEMS LIST */
        <div
          id="ruqyah-panel-items"
          role="tabpanel"
          aria-labelledby={`ruqyah-tab-${s.activeTab}`}
          className="space-y-4"
        >
          {s.filteredItems.length === 0 ? (
            <div className="p-10 rounded-3xl bg-[#FBF7EE] dark:bg-slate-900/90 border border-[#8A6418]/25 dark:border-slate-800 text-center space-y-3">
              <p className="text-sm font-bold text-[#1B1A17] dark:text-[#F6EFDD]">
                {isEnglish
                  ? 'No Ruqyah entries match your current filter or search.'
                  : 'لا توجد أوراد مطابقة للبحث أو التصنيف المحدد.'}
              </p>
              <button
                type="button"
                onClick={() => {
                  s.setSearchQuery('');
                  s.setOnlyPending(false);
                  s.setActiveTab('all');
                }}
                className="min-h-[42px] px-5 py-2 rounded-xl bg-[#1F3A6E] hover:bg-[#2E5499] text-[#F6EFDD] text-xs font-bold cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A]"
              >
                {isEnglish ? 'Reset Filters' : 'إظهار جميع الأوراد'}
              </button>
            </div>
          ) : (
            s.filteredItems.map((item, index) => (
              <RuqyahItemCard
                key={item.id}
                item={item}
                index={index}
                count={s.counters[item.id] || 0}
                copiedId={s.copiedId}
                selectedReciter={s.selectedReciter}
                playingItemId={s.playingItemId}
                playingAyahIndex={s.playingAyahIndex}
                isPlayingAudio={s.isPlayingAudio}
                isAudioLoading={s.isAudioLoading}
                isSpeakingDua={s.isSpeakingDua}
                onNavigateToAyah={onNavigateToAyah}
                onToggleQuranAudio={s.handleToggleQuranAudio}
                onTogglePropheticAudio={s.handleTogglePropheticAudio}
                onPlayAyah={s.playAyah}
                onStopAllAudio={s.stopAllAudio}
                onCopy={s.handleCopy}
                onDeleteCustomItem={s.handleDeleteCustomItem}
                onIncrement={s.handleIncrement}
                onReset={s.handleReset}
              />
            ))
          )}
        </div>
      )}

      <RuqyahModals
        isAddModalOpen={s.isAddModalOpen}
        setIsAddModalOpen={s.setIsAddModalOpen}
        addModalRef={s.addModalRef}
        formError={s.formError}
        newItemCategory={s.newItemCategory}
        setNewItemCategory={s.setNewItemCategory}
        newItemTitle={s.newItemTitle}
        setNewItemTitle={s.setNewItemTitle}
        newItemSource={s.newItemSource}
        setNewItemSource={s.setNewItemSource}
        newItemArabicText={s.newItemArabicText}
        setNewItemArabicText={s.setNewItemArabicText}
        newItemRepeatTarget={s.newItemRepeatTarget}
        setNewItemRepeatTarget={s.setNewItemRepeatTarget}
        newItemVirtue={s.newItemVirtue}
        setNewItemVirtue={s.setNewItemVirtue}
        newItemInstruction={s.newItemInstruction}
        setNewItemInstruction={s.setNewItemInstruction}
        selectedSurahNumber={s.selectedSurahNumber}
        currentSelectedSurah={s.currentSelectedSurah}
        fromAyah={s.fromAyah}
        toAyah={s.toAyah}
        onSurahChange={s.handleSurahChange}
        onAyahRangeChange={s.handleAyahRangeChange}
        onSubmitNewItem={s.handleSubmitNewItem}
        isRestoreConfirmOpen={s.isRestoreConfirmOpen}
        setIsRestoreConfirmOpen={s.setIsRestoreConfirmOpen}
        restoreModalRef={s.restoreModalRef}
        customItemsCount={s.customItems.length}
        onConfirmRestoreDefaults={s.confirmRestoreDefaults}
        statusToast={s.statusToast}
      />
    </div>
  );
};
