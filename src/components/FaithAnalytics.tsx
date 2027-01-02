import React from 'react';
import { BayanUserBackup } from '../utils/userBackup';
import { useFaithAnalytics } from '../hooks/useFaithAnalytics';
import { AnalyticsSummaryAndHeatmap } from './analytics/AnalyticsSummaryAndHeatmap';
import { OfflineLibraryAndBackup } from './analytics/OfflineLibraryAndBackup';
import { AudioPacksAndReminders } from './analytics/AudioPacksAndReminders';

interface FaithAnalyticsProps {
  onClose?: () => void;
  onBackupRestored?: (backup: BayanUserBackup) => void;
  onNavigateView?: (
    view:
      | 'mushaf'
      | 'memorization'
      | 'kids'
      | 'translations'
      | 'ruqyah'
      | 'mood'
      | 'analytics'
      | 'khatma'
      | 'tajweed'
      | 'journal'
  ) => void;
  onNavigateToAyah?: (surahNumber: number, ayahNumber: number) => void;
  onStartHifzReview?: (surahNumber: number, ayahNumber: number) => void;
  onOpenKhatmaPlanner?: () => void;
}

export const FaithAnalytics: React.FC<FaithAnalyticsProps> = ({
  onBackupRestored,
  onNavigateView,
  onNavigateToAyah,
  onStartHifzReview,
  onOpenKhatmaPlanner,
}) => {
  const analytics = useFaithAnalytics(onBackupRestored);

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      <AnalyticsSummaryAndHeatmap
        stats={analytics.stats}
        heatmapData={analytics.heatmapData}
        hoveredDay={analytics.hoveredDay}
        setHoveredDay={analytics.setHoveredDay}
        journalNotesCount={analytics.journalNotesCount}
        personalPlan={analytics.personalPlan}
        onOpenJournal={onNavigateView ? () => onNavigateView('journal') : undefined}
        onNavigateToAyah={onNavigateToAyah}
      />

      <OfflineLibraryAndBackup
        offlineRiwayah={analytics.offlineRiwayah}
        setOfflineRiwayah={analytics.setOfflineRiwayah}
        librarySummary={analytics.librarySummary}
        cachedSurahsCount={analytics.cachedSurahsCount}
        isDownloadingQuran={analytics.isDownloadingQuran}
        downloadProgress={analytics.downloadProgress}
        quranDownloadAbortRef={analytics.quranDownloadAbortRef}
        onDownloadOfflineQuran={analytics.handleDownloadOfflineQuran}
        fileInputRef={analytics.fileInputRef}
        onExportBackup={analytics.handleExportBackup}
        onImportBackup={analytics.handleImportBackup}
        pendingBackup={analytics.pendingBackup}
        setPendingBackup={analytics.setPendingBackup}
        isRestoringBackup={analytics.isRestoringBackup}
        onConfirmRestore={analytics.handleConfirmRestore}
        backupMessage={analytics.backupMessage}
        cloudUser={analytics.cloudUser}
        isCloudSigningIn={analytics.isCloudSigningIn}
        cloudAuthError={analytics.cloudAuthError}
        onSignInWithGoogle={() => void analytics.signInWithGoogle()}
        onSignOutUser={() => void analytics.signOutUser()}
        cloudBackupSummary={analytics.cloudBackupSummary}
        isCloudSyncing={analytics.isCloudSyncing}
        isCloudLoadingRestore={analytics.isCloudLoadingRestore}
        autoCloudSync={analytics.autoCloudSync}
        setAutoCloudSync={analytics.setAutoCloudSync}
        lastAutoSyncAt={analytics.lastAutoSyncAt}
        onSaveToCloud={() => void analytics.handleSavePersonalBackupToCloud()}
        onFetchFromCloud={() => void analytics.handleFetchPersonalBackupFromCloud()}
      />

      <AudioPacksAndReminders
        audioReciterId={analytics.audioReciterId}
        setAudioReciterId={analytics.setAudioReciterId}
        audioInventory={analytics.audioInventory}
        isCachingAudioPack={analytics.isCachingAudioPack}
        activeAudioPackId={analytics.activeAudioPackId}
        audioBatchProgress={analytics.audioBatchProgress}
        audioAbortRef={analytics.audioAbortRef}
        audioNotice={analytics.audioNotice}
        onDownloadAudioPack={(preset) => void analytics.handleDownloadAudioPack(preset)}
        onClearAudioCache={() => void analytics.handleClearAudioCache()}
        reminderPrefs={analytics.reminderPrefs}
        setReminderPrefs={analytics.setReminderPrefs}
        dueSrsCount={analytics.dueSrsCount}
        srsSummary={analytics.srsSummary}
        notifPermission={analytics.notifPermission}
        onToggleBrowserNotifications={() => void analytics.handleToggleBrowserNotifications()}
        personalPlan={analytics.personalPlan}
        onStartHifzReview={onStartHifzReview}
        onOpenKhatmaPlanner={onOpenKhatmaPlanner}
      />
    </div>
  );
};
