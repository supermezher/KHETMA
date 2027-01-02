import React, { useEffect, useMemo, useState } from 'react';
import {
  TAJWEED_CHAPTERS,
  TAJWEED_RULES,
  TajweedChapterId,
  TajweedRule,
} from '../data/tajweedRules';
import { RECITERS_LIST, Reciter } from '../data/reciters';
import { normalizeArabicText } from '../utils/arabicNormalize';
import { safeLocalStorage } from '../utils/safeStorage';
import { alignUthmaniWithTajweed } from '../utils/tajweedParser';
import { useLanguage } from '../utils/i18n';
import { useTajweedPractice } from '../hooks/useTajweedPractice';
import { EncyclopediaTab, TajweedHeaderAndTabs } from './tajweed/TajweedHeaderAndTabs';
import { TajweedRulesFilterBar, TajweedRulesSidebar } from './tajweed/TajweedRulesSidebar';
import { TajweedRuleDetailStage } from './tajweed/TajweedRuleDetailStage';
import { MakharijAtlas } from './tajweed/MakharijAtlas';
import { AyahTajweedLab } from './tajweed/AyahTajweedLab';
import { TajweedQuizHub } from './tajweed/TajweedQuizHub';

interface TajweedEncyclopediaProps {
  selectedReciter?: Reciter;
  onNavigateToAyah?: (surahNumber: number, ayahNumber: number) => void;
  onPauseAudio?: () => void;
}

const MASTERED_STORAGE_KEY = 'bayan_tajweed_mastered_v1';

export const TajweedEncyclopedia: React.FC<TajweedEncyclopediaProps> = ({
  selectedReciter,
  onNavigateToAyah,
  onPauseAudio,
}) => {
  const { lang, isEnglish } = useLanguage();
  const [activeTab, setActiveTab] = useState<EncyclopediaTab>('rules');
  const [selectedChapter, setSelectedChapter] = useState<TajweedChapterId | 'all'>('all');
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [selectedRuleId, setSelectedRuleId] = useState<string>(TAJWEED_RULES[0].id);

  // Mastery tracking per rule
  const [masteredIds, setMasteredIds] = useState<string[]>(() =>
    safeLocalStorage.getJSON<string[]>(MASTERED_STORAGE_KEY, [])
  );

  // Interactive example controls
  const [isolateRuleColors, setIsolateRuleColors] = useState<boolean>(false);
  const [inspectedWord, setInspectedWord] = useState<{
    exampleIndex: number;
    wordIndex: number;
  } | null>(null);

  const activeReciter = selectedReciter || RECITERS_LIST[0];

  const selectedRule: TajweedRule = useMemo(
    () => TAJWEED_RULES.find((r) => r.id === selectedRuleId) || TAJWEED_RULES[0],
    [selectedRuleId]
  );

  const filteredRules = useMemo(() => {
    const q = normalizeArabicText(searchTerm);
    return TAJWEED_RULES.filter((rule) => {
      if (selectedChapter !== 'all' && rule.chapter !== selectedChapter) return false;
      if (!q) return true;
      const haystack = normalizeArabicText(
        `${rule.name} ${rule.nameEn} ${rule.definition} ${rule.definitionEn || ''} ${rule.letters.join(' ')} ${rule.mizan} ${rule.mizanEn || ''} ${rule.level} ${rule.levelEn || ''}`
      );
      return haystack.includes(q);
    });
  }, [selectedChapter, searchTerm]);

  const practice = useTajweedPractice({
    activeTab,
    selectedRule,
    activeReciter,
    isEnglish,
    onPauseAudio,
  });

  // Reset word inspection when rule switches
  useEffect(() => {
    setInspectedWord(null);
  }, [selectedRule.id]);

  // Auto-switch selected rule if filtered list no longer includes it
  useEffect(() => {
    if (
      filteredRules.length > 0 &&
      !filteredRules.some((r) => r.id === selectedRuleId)
    ) {
      setSelectedRuleId(filteredRules[0].id);
    }
  }, [filteredRules, selectedRuleId]);

  const handleToggleMastered = (ruleId: string) => {
    setMasteredIds((prev) => {
      const next = prev.includes(ruleId)
        ? prev.filter((id) => id !== ruleId)
        : [...prev, ruleId];
      safeLocalStorage.setJSON(MASTERED_STORAGE_KEY, next);
      return next;
    });
  };

  const parsedExamples = useMemo(() => {
    return selectedRule.examples.map((ex) => ({
      ...ex,
      words: alignUthmaniWithTajweed(ex.uthmani, ex.tajweedText),
    }));
  }, [selectedRule]);

  const masteredPercent = Math.round(
    (masteredIds.length / Math.max(1, TAJWEED_RULES.length)) * 100
  );

  const chapterMeta = useMemo(
    () => TAJWEED_CHAPTERS.find((c) => c.id === selectedRule.chapter) || TAJWEED_CHAPTERS[0],
    [selectedRule.chapter]
  );

  const currentGuideStep: 1 | 2 | 3 =
    activeTab === 'quiz' || masteredIds.includes(selectedRule.id)
      ? 3
      : practice.practicingExampleKey ||
        practice.recordingExampleKey ||
        practice.playingExampleKey ||
        activeTab === 'lab'
      ? 2
      : 1;

  return (
    <div className="space-y-6">
      <TajweedHeaderAndTabs
        lang={lang}
        isEnglish={isEnglish}
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        masteredCount={masteredIds.length}
        totalRulesCount={TAJWEED_RULES.length}
        masteredPercent={masteredPercent}
        currentGuideStep={currentGuideStep}
      />

      {/* SECTION 1: PHASE 1 — ORDERED INTERACTIVE RULES LIBRARY */}
      {activeTab === 'rules' && (
        <div
          id="tajweed-pillar-panel-rules"
          role="tabpanel"
          aria-labelledby="tajweed-pillar-tab-rules"
          className="space-y-5"
        >
          <TajweedRulesFilterBar
            lang={lang}
            isEnglish={isEnglish}
            searchTerm={searchTerm}
            setSearchTerm={setSearchTerm}
            selectedChapter={selectedChapter}
            setSelectedChapter={setSelectedChapter}
          />

          <div
            id="tajweed-rules-tabpanel"
            role="tabpanel"
            aria-labelledby={`tajweed-chapter-tab-${selectedChapter}`}
            className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start"
          >
            <TajweedRulesSidebar
              lang={lang}
              isEnglish={isEnglish}
              searchTerm={searchTerm}
              selectedChapter={selectedChapter}
              filteredRules={filteredRules}
              selectedRuleId={selectedRule.id}
              masteredIds={masteredIds}
              onSelectRule={setSelectedRuleId}
              onResetFilters={() => {
                setSearchTerm('');
                setSelectedChapter('all');
              }}
            />

            <TajweedRuleDetailStage
              lang={lang}
              isEnglish={isEnglish}
              selectedRule={selectedRule}
              chapterMeta={chapterMeta}
              isMastered={masteredIds.includes(selectedRule.id)}
              onToggleMastered={handleToggleMastered}
              parsedExamples={parsedExamples}
              isolateRuleColors={isolateRuleColors}
              setIsolateRuleColors={setIsolateRuleColors}
              inspectedWord={inspectedWord}
              setInspectedWord={setInspectedWord}
              selectedBeatCount={practice.selectedBeatCount}
              setSelectedBeatCount={practice.setSelectedBeatCount}
              activeBeatStep={practice.activeBeatStep}
              isBeatRunning={practice.isBeatRunning}
              stopBeatSimulator={practice.stopBeatSimulator}
              onToggleBeatSimulator={practice.handleToggleBeatSimulator}
              playingExampleKey={practice.playingExampleKey}
              playbackRate={practice.playbackRate}
              setPlaybackRate={practice.setPlaybackRate}
              audioError={practice.audioError}
              onToggleExampleAudio={practice.handleToggleExampleAudio}
              isSpeechSupported={practice.isSpeechSupported}
              isMicSupported={practice.isMicSupported}
              practicingExampleKey={practice.practicingExampleKey}
              isAnalyzingVoice={practice.isAnalyzingVoice}
              isSpeechDetected={practice.isSpeechDetected}
              voiceMediaStream={practice.voiceMediaStream}
              practiceEvalByKey={practice.practiceEvalByKey}
              transcriptByKey={practice.transcriptByKey}
              voiceErrorByKey={practice.voiceErrorByKey}
              onToggleVoicePractice={practice.handleToggleVoicePractice}
              activeMediaStream={practice.activeMediaStream}
              recordingExampleKey={practice.recordingExampleKey}
              recordedAudioByKey={practice.recordedAudioByKey}
              playingSelfRecKey={practice.playingSelfRecKey}
              onToggleSelfRecording={practice.handleToggleSelfRecording}
              onTogglePlaySelfRecording={practice.handleTogglePlaySelfRecording}
              onNavigateToAyah={onNavigateToAyah}
            />
          </div>
        </div>
      )}

      {/* SECTION 2: PHASE 2A — INTERACTIVE MAKHARIJ & QUALITIES ATLAS */}
      {activeTab === 'makharij' && (
        <div
          id="tajweed-pillar-panel-makharij"
          role="tabpanel"
          aria-labelledby="tajweed-pillar-tab-makharij"
        >
          <MakharijAtlas />
        </div>
      )}

      {/* SECTION 3: PHASE 2B — LIVE AYAH TAJWEED DISSECTION LAB */}
      {activeTab === 'lab' && (
        <div
          id="tajweed-pillar-panel-lab"
          role="tabpanel"
          aria-labelledby="tajweed-pillar-tab-lab"
        >
          <AyahTajweedLab
            selectedReciter={selectedReciter}
            onNavigateToAyah={onNavigateToAyah}
          />
        </div>
      )}

      {/* SECTION 4: PHASE 3 — MULTI-MODE GRADED QUIZ HUB */}
      {activeTab === 'quiz' && (
        <div
          id="tajweed-pillar-panel-quiz"
          role="tabpanel"
          aria-labelledby="tajweed-pillar-tab-quiz"
        >
          <TajweedQuizHub selectedReciter={selectedReciter} onPauseAudio={onPauseAudio} />
        </div>
      )}
    </div>
  );
};
