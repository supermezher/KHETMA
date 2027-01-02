import React, { useRef } from 'react';
import { AlertCircle, BookOpen, Check, Users } from 'lucide-react';
import { PersonalKhatmaTracker } from './khatma/PersonalKhatmaTracker';
import { KhatmaHeroAndRooms } from './khatma/KhatmaHeroAndRooms';
import { KhatmaJuzGrid } from './khatma/KhatmaJuzGrid';
import { KhatmaModals } from './khatma/KhatmaModals';
import { useCollectiveKhatma } from '../hooks/useCollectiveKhatma';
import { useLanguage } from '../utils/i18n';
import { handleTabListKeyNavigation } from '../utils/phase9Helpers';

interface CollectiveKhatmaProps {
  onNavigateToJuz?: (juzNumber: number) => void;
  onNavigateToAyah?: (surahNumber: number, ayahNumber: number) => void;
  onOpenPersonalPlanner?: () => void;
}

export const CollectiveKhatma: React.FC<CollectiveKhatmaProps> = ({
  onNavigateToJuz,
  onNavigateToAyah,
  onOpenPersonalPlanner,
}) => {
  const { isEnglish, t } = useLanguage();
  const subTabRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  const k = useCollectiveKhatma();

  const handleSelectClaimJuz = (juzNumber: number) => {
    k.setClaimModalJuz(juzNumber);
    k.setClaimNameInput('');
  };

  return (
    <div className="space-y-6 pb-20 animate-in fade-in duration-200">
      {/* Toast Notification */}
      {k.toastMessage && (
        <div
          role="status"
          className={`fixed bottom-20 lg:bottom-6 left-1/2 -translate-x-1/2 z-50 px-5 py-3 rounded-2xl shadow-2xl flex items-center gap-2.5 text-xs sm:text-sm border ${
            k.toastMessage.type === 'err'
              ? 'bg-rose-50 border-rose-500/50 text-rose-900 dark:bg-rose-950 dark:text-rose-100'
              : 'bg-[#FBF7EE] border-[#8A6418]/45 text-[#1B1A17] dark:bg-[#10161f] dark:border-[#d9b45a]/50 dark:text-[#f6efdd]'
          }`}
        >
          {k.toastMessage.type === 'err' ? (
            <AlertCircle className="w-4 h-4 text-rose-500 dark:text-rose-400 shrink-0" />
          ) : (
            <Check className="w-4 h-4 text-[#8A6418] dark:text-[#d9b45a] shrink-0" />
          )}
          <span>{k.toastMessage.text}</span>
        </div>
      )}

      {/* Sub-view Switcher: Personal Khatma (Local) vs Collective Khatma (Rooms) */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div
          role="tablist"
          aria-label={t('نوع الختمة', 'Khatma Type')}
          className="inline-flex items-center p-1 rounded-2xl bg-[#EFE6D1] dark:bg-[#10161f] border border-[#8A6418]/25 dark:border-slate-800"
        >
          {(
            [
              {
                id: 'personal' as const,
                label: t('ختمتي الفردية', 'My Personal Khatma'),
                icon: <BookOpen className="w-4 h-4 text-[#D9B45A]" />,
              },
              {
                id: 'collective' as const,
                label: t('الختمات الجماعية', 'Collective Khatmas'),
                icon: <Users className="w-4 h-4 text-[#1F3A6E] dark:text-[#648cd4]" />,
              },
            ]
          ).map((subTabItem, idx) => {
            const isSelected = k.khatmaSubTab === subTabItem.id;
            return (
              <button
                key={subTabItem.id}
                id={`khatma-subtab-${subTabItem.id}`}
                ref={(el) => {
                  subTabRefs.current[subTabItem.id] = el;
                }}
                type="button"
                role="tab"
                aria-selected={isSelected}
                aria-controls={`khatma-subpanel-${subTabItem.id}`}
                tabIndex={isSelected ? 0 : -1}
                onClick={() => k.setKhatmaSubTab(subTabItem.id)}
                onKeyDown={(e) => {
                  if (
                    handleTabListKeyNavigation(
                      idx,
                      e.key,
                      ['personal', 'collective'],
                      !isEnglish,
                      k.setKhatmaSubTab,
                      subTabRefs.current
                    )
                  ) {
                    e.preventDefault();
                  }
                }}
                className={`min-h-[42px] px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B45A] ${
                  isSelected
                    ? 'bg-[#1f3a6e] text-white border border-[#D9B45A]/50'
                    : 'text-[#5C5549] hover:text-[#1B1A17] dark:text-slate-300 dark:hover:text-white border border-transparent'
                }`}
              >
                {subTabItem.icon}
                <span>{subTabItem.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {k.khatmaSubTab === 'personal' ? (
        <div
          role="tabpanel"
          id="khatma-subpanel-personal"
          aria-labelledby="khatma-subtab-personal"
        >
          <PersonalKhatmaTracker
            onOpenPlanner={() => onOpenPersonalPlanner?.()}
            onNavigateToJuz={onNavigateToJuz}
            onNavigateToAyah={onNavigateToAyah}
          />
        </div>
      ) : (
        <div
          role="tabpanel"
          id="khatma-subpanel-collective"
          aria-labelledby="khatma-subtab-collective"
          className="space-y-6"
        >
          <KhatmaHeroAndRooms
            activeRoomId={k.activeRoomId}
            roomsList={k.roomsList}
            isPublicRoom={k.isPublicRoom}
            parts={k.parts}
            completedCount={k.completedCount}
            claimedCount={k.claimedCount}
            progressPercent={k.progressPercent}
            displayDedicationTitle={k.displayDedicationTitle}
            displayCreatorName={k.displayCreatorName}
            deadlineDays={k.deadlineDays}
            isAdminMode={k.isAdminMode}
            isSyncing={k.isSyncing}
            isOnline={k.isOnline}
            roomLoadError={k.roomLoadError}
            copiedLink={k.copiedLink}
            cloudUser={k.cloudUser}
            isCloudSigningIn={k.isCloudSigningIn}
            cloudRooms={k.cloudRooms}
            isCloudSavingRoom={k.isCloudSavingRoom}
            restoringCloudRoomId={k.restoringCloudRoomId}
            onSelectRoom={k.handleSelectRoom}
            onOpenCreateRoom={() => {
              k.setCreateRoomError(null);
              k.setIsCreateRoomOpen(true);
            }}
            onSaveToCloud={() => void k.handleSaveKhatmaRoomToCloud()}
            onOpenCloudRoom={(cr) => void k.handleOpenCloudKhatmaRoom(cr)}
            onSignInGoogle={() => void k.signInWithGoogle()}
            onSignOut={() => void k.signOutUser()}
            onOpenDedicationEditor={k.handleOpenDedicationEditor}
            onOpenWhatsAppBroadcast={k.handleOpenWhatsAppBroadcastModal}
            onCopyLink={k.handleCopyLink}
            onCopyJuzSummary={k.handleCopyJuzSummary}
            onToggleAdmin={k.handleOpenAdminToggle}
            onRotateAdminKey={k.handleRotateAdminKey}
            onOpenConfirmModal={k.handleOpenConfirmModal}
            onSelectClaimJuz={handleSelectClaimJuz}
            onNavigateToJuz={onNavigateToJuz}
          />

          <KhatmaJuzGrid
            filteredParts={k.filteredParts}
            claimedCount={k.claimedCount}
            completedCount={k.completedCount}
            filter={k.filter}
            setFilter={k.setFilter}
            layoutMode={k.layoutMode}
            setLayoutMode={k.setLayoutMode}
            claimTokens={k.claimTokens}
            isAdminMode={k.isAdminMode}
            editingJuz={k.editingJuz}
            setEditingJuz={k.setEditingJuz}
            editingNameInput={k.editingNameInput}
            setEditingNameInput={k.setEditingNameInput}
            onSaveEditName={k.handleSaveEditName}
            onSelectClaimJuz={handleSelectClaimJuz}
            onToggleComplete={k.handleToggleComplete}
            onOpenConfirmModal={k.handleOpenConfirmModal}
            onOpenWhatsAppReminder={k.handleOpenWhatsAppReminderModal}
            onNavigateToJuz={onNavigateToJuz}
          />

          <KhatmaModals
            claimModalJuz={k.claimModalJuz}
            setClaimModalJuz={k.setClaimModalJuz}
            claimNameInput={k.claimNameInput}
            setClaimNameInput={k.setClaimNameInput}
            onConfirmClaim={k.handleConfirmClaim}
            confirmModalConfig={k.confirmModalConfig}
            setConfirmModalConfig={k.setConfirmModalConfig}
            onExecuteConfirm={k.handleExecuteConfirm}
            whatsAppModalConfig={k.whatsAppModalConfig}
            setWhatsAppModalConfig={k.setWhatsAppModalConfig}
            isDedicationModalOpen={k.isDedicationModalOpen}
            setIsDedicationModalOpen={k.setIsDedicationModalOpen}
            tempTitleInput={k.tempTitleInput}
            setTempTitleInput={k.setTempTitleInput}
            tempCreatorInput={k.tempCreatorInput}
            setTempCreatorInput={k.setTempCreatorInput}
            tempDeadlineInput={k.tempDeadlineInput}
            setTempDeadlineInput={k.setTempDeadlineInput}
            onSaveDedication={k.handleSaveDedication}
            isAdminUnlockOpen={k.isAdminUnlockOpen}
            setIsAdminUnlockOpen={k.setIsAdminUnlockOpen}
            adminKeyInput={k.adminKeyInput}
            setAdminKeyInput={k.setAdminKeyInput}
            adminUnlockError={k.adminUnlockError}
            setAdminUnlockError={k.setAdminUnlockError}
            onVerifyAdminKey={k.handleVerifyAdminKey}
            createdAdminInfo={k.createdAdminInfo}
            setCreatedAdminInfo={k.setCreatedAdminInfo}
            getKhatmaShareUrl={k.getKhatmaShareUrl}
            getKhatmaAdminSecretUrl={k.getKhatmaAdminSecretUrl}
            onCopyLink={k.handleCopyLink}
            isCreateRoomOpen={k.isCreateRoomOpen}
            setIsCreateRoomOpen={k.setIsCreateRoomOpen}
            newRoomTitle={k.newRoomTitle}
            setNewRoomTitle={k.setNewRoomTitle}
            newRoomCreator={k.newRoomCreator}
            setNewRoomCreator={k.setNewRoomCreator}
            newRoomDays={k.newRoomDays}
            setNewRoomDays={k.setNewRoomDays}
            newRoomSlug={k.newRoomSlug}
            setNewRoomSlug={k.setNewRoomSlug}
            createRoomError={k.createRoomError}
            isCreatingRoom={k.isCreatingRoom}
            onCreateRoom={k.handleCreateRoom}
            showToast={k.showToast}
          />
        </div>
      )}
    </div>
  );
};
