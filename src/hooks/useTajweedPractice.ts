import { useEffect, useRef, useState } from 'react';
import { TajweedRule } from '../data/tajweedRules';
import { Reciter, getAyahAudioUrl } from '../data/reciters';
import {
  evaluateRecitationAgainstAyah,
  RecitationEvaluationResult,
} from '../utils/recitationMatcher';
import {
  isSmartVoiceSupported,
  startVoiceRecitationSession,
  VoiceRecitationSessionHandle,
} from '../utils/voiceRecitationSession';

interface UseTajweedPracticeParams {
  activeTab: string;
  selectedRule: TajweedRule;
  activeReciter: Reciter;
  isEnglish: boolean;
  onPauseAudio?: () => void;
}

export function useTajweedPractice({
  activeTab,
  selectedRule,
  activeReciter,
  isEnglish,
  onPauseAudio,
}: UseTajweedPracticeParams) {
  const isEnglishRef = useRef<boolean>(isEnglish);
  isEnglishRef.current = isEnglish;

  // Visual Harakat Beat Simulator
  const [selectedBeatCount, setSelectedBeatCount] = useState<number>(2);
  const [activeBeatStep, setActiveBeatStep] = useState<number>(0); // 0 = stopped, 1..N = active beat
  const [isBeatRunning, setIsBeatRunning] = useState<boolean>(false);
  const beatTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Local audio player for rule examples
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [playingExampleKey, setPlayingExampleKey] = useState<string | null>(null);
  const [playbackRate, setPlaybackRate] = useState<0.75 | 1>(1);
  const playbackRateRef = useRef<0.75 | 1>(playbackRate);
  playbackRateRef.current = playbackRate;
  const [audioError, setAudioError] = useState<string | null>(null);

  // Live Voice Pronunciation Practice & Self-Recording for rule examples
  const [isSpeechSupported] = useState<boolean>(() => isSmartVoiceSupported());
  const [isMicSupported] = useState<boolean>(() =>
    typeof navigator !== 'undefined' &&
    Boolean(navigator.mediaDevices?.getUserMedia) &&
    typeof MediaRecorder !== 'undefined'
  );
  const voiceSessionRef = useRef<VoiceRecitationSessionHandle | null>(null);
  const [practicingExampleKey, setPracticingExampleKey] = useState<string | null>(null);
  const [isAnalyzingVoice, setIsAnalyzingVoice] = useState<boolean>(false);
  const [isSpeechDetected, setIsSpeechDetected] = useState<boolean>(false);
  const [voiceMediaStream, setVoiceMediaStream] = useState<MediaStream | null>(null);
  const [practiceEvalByKey, setPracticeEvalByKey] = useState<Record<string, RecitationEvaluationResult>>({});
  const [transcriptByKey, setTranscriptByKey] = useState<Record<string, string>>({});
  const [voiceErrorByKey, setVoiceErrorByKey] = useState<Record<string, string | null>>({});

  // MediaRecorder self-recording comparison
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const [activeMediaStream, setActiveMediaStream] = useState<MediaStream | null>(null);
  const recordingChunksRef = useRef<Blob[]>([]);
  const selfAudioRef = useRef<HTMLAudioElement | null>(null);
  const [recordingExampleKey, setRecordingExampleKey] = useState<string | null>(null);
  const [recordedAudioByKey, setRecordedAudioByKey] = useState<Record<string, string>>({});
  const recordedAudioByKeyRef = useRef<Record<string, string>>({});
  recordedAudioByKeyRef.current = recordedAudioByKey;
  const [playingSelfRecKey, setPlayingSelfRecKey] = useState<string | null>(null);

  const stopBeatSimulator = () => {
    if (beatTimerRef.current) {
      clearInterval(beatTimerRef.current);
      beatTimerRef.current = null;
    }
    setIsBeatRunning(false);
    setActiveBeatStep(0);
  };

  const stopVoicePractice = (silent = true) => {
    if (voiceSessionRef.current) {
      const session = voiceSessionRef.current;
      voiceSessionRef.current = null;
      session.stop(silent);
    }
    if (silent) {
      setPracticingExampleKey(null);
      setIsAnalyzingVoice(false);
      setIsSpeechDetected(false);
      setVoiceMediaStream(null);
    }
  };

  const stopSelfRecording = () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      try {
        mediaRecorderRef.current.stop();
      } catch {
        // Ignore stop errors
      }
    }
    mediaRecorderRef.current = null;
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((track) => track.stop());
      mediaStreamRef.current = null;
    }
    setActiveMediaStream(null);
    if (selfAudioRef.current) {
      selfAudioRef.current.pause();
    }
    setRecordingExampleKey(null);
    setPlayingSelfRecKey(null);
  };

  // Reset media state when rule changes
  useEffect(() => {
    setAudioError(null);
    setVoiceErrorByKey({});
    stopVoicePractice();
    stopSelfRecording();
    stopBeatSimulator();
    if (selectedRule.beats.options.length > 0) {
      setSelectedBeatCount(selectedRule.beats.options[0]);
    }
  }, [selectedRule.id]);

  // Stop voice/recording when leaving rules tab
  useEffect(() => {
    if (activeTab !== 'rules') {
      stopVoicePractice();
      stopSelfRecording();
    }
  }, [activeTab]);

  // Keep audio element playbackRate synced
  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.playbackRate = playbackRate;
    }
  }, [playbackRate]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (beatTimerRef.current) clearInterval(beatTimerRef.current);
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
      stopVoicePractice();
      stopSelfRecording();
      Object.values(recordedAudioByKeyRef.current).forEach((url) => {
        URL.revokeObjectURL(url);
      });
    };
  }, []);

  const handleToggleBeatSimulator = () => {
    if (isBeatRunning) {
      stopBeatSimulator();
      return;
    }

    const total = Math.max(1, selectedBeatCount);
    setIsBeatRunning(true);
    setActiveBeatStep(1);
    let step = 1;

    beatTimerRef.current = setInterval(() => {
      step += 1;
      if (step > total) {
        stopBeatSimulator();
      } else {
        setActiveBeatStep(step);
      }
    }, 460);
  };

  const handleToggleExampleAudio = (
    key: string,
    surahNumber: number,
    ayahNumber: number
  ) => {
    stopVoicePractice();
    stopSelfRecording();
    onPauseAudio?.();
    setAudioError(null);
    const url = getAyahAudioUrl(activeReciter.serverKey, surahNumber, ayahNumber);

    if (!audioRef.current) {
      audioRef.current = new Audio();
      audioRef.current.onended = () => setPlayingExampleKey(null);
      audioRef.current.onloadedmetadata = () => {
        if (audioRef.current) {
          audioRef.current.playbackRate = playbackRateRef.current;
        }
      };
      audioRef.current.onerror = () => {
        setPlayingExampleKey(null);
        setAudioError(
          isEnglishRef.current
            ? 'Unable to play audio recitation right now.'
            : 'تعذر تشغيل التلاوة الصوتية حالياً.'
        );
      };
    }

    const audio = audioRef.current;
    if (playingExampleKey === key) {
      audio.pause();
      setPlayingExampleKey(null);
      return;
    }

    if (audio.src !== url) {
      audio.src = url;
    }
    audio.playbackRate = playbackRate;
    audio
      .play()
      .then(() => setPlayingExampleKey(key))
      .catch(() => {
        setPlayingExampleKey(null);
        setAudioError(
          isEnglishRef.current
            ? 'Unable to start audio in this browser.'
            : 'تعذر بدء الصوت في المتصفح.'
        );
      });
  };

  const handleToggleVoicePractice = (key: string, uthmaniText: string) => {
    if (practicingExampleKey === key) {
      stopVoicePractice(false);
      return;
    }

    if (!isSmartVoiceSupported()) {
      setVoiceErrorByKey((prev) => ({
        ...prev,
        [key]: isEnglishRef.current
          ? 'Live voice evaluation is not supported in this browser; try “Record & Compare” beside it.'
          : 'المتصفح الحالي لا يدعم التسميع الذكي المباشر؛ يمكنك استخدام زر «سجّل وقارن» بجانبه.',
      }));
      return;
    }

    onPauseAudio?.();
    stopVoicePractice(true);
    stopSelfRecording();
    if (audioRef.current) {
      audioRef.current.pause();
      setPlayingExampleKey(null);
    }

    setVoiceErrorByKey((prev) => ({ ...prev, [key]: null }));
    setTranscriptByKey((prev) => ({ ...prev, [key]: '' }));
    setIsAnalyzingVoice(false);
    setIsSpeechDetected(false);
    setVoiceMediaStream(null);

    const expectedWords = uthmaniText.trim().split(/\s+/).filter(Boolean);
    setPracticeEvalByKey((prev) => ({
      ...prev,
      [key]: evaluateRecitationAgainstAyah(expectedWords, ''),
    }));
    setPracticingExampleKey(key);

    const session = startVoiceRecitationSession({
      isEnglish: isEnglishRef.current,
      onAnalyzingChange: (analyzing) => setIsAnalyzingVoice(analyzing),
      onSpeechDetected: (detected) => setIsSpeechDetected(detected),
      onMediaStream: (stream) => setVoiceMediaStream(stream),
      onTranscript: ({ liveTranscript }) => {
        setTranscriptByKey((prev) => ({ ...prev, [key]: liveTranscript }));

        const evaluation = evaluateRecitationAgainstAyah(expectedWords, liveTranscript);
        setPracticeEvalByKey((prev) => ({ ...prev, [key]: evaluation }));

        if (evaluation.isComplete && voiceSessionRef.current) {
          const activeSession = voiceSessionRef.current;
          voiceSessionRef.current = null;
          activeSession.completeAndStop();
        }
      },
      onError: (msg) => {
        setVoiceErrorByKey((prev) => ({ ...prev, [key]: msg }));
      },
      onEnd: () => {
        voiceSessionRef.current = null;
        setPracticingExampleKey((cur) => (cur === key ? null : cur));
        setIsAnalyzingVoice(false);
        setIsSpeechDetected(false);
        setVoiceMediaStream(null);
      },
    });

    voiceSessionRef.current = session;
  };

  const handleToggleSelfRecording = async (key: string) => {
    if (recordingExampleKey === key) {
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        mediaRecorderRef.current.stop();
      }
      return;
    }

    if (!isMicSupported) {
      setVoiceErrorByKey((prev) => ({
        ...prev,
        [key]: isEnglishRef.current
          ? 'Local audio recording is not supported in this browser.'
          : 'المتصفح الحالي لا يدعم التسجيل الصوتي المحلي.',
      }));
      return;
    }

    try {
      onPauseAudio?.();
      stopVoicePractice();
      stopSelfRecording();
      if (audioRef.current) {
        audioRef.current.pause();
        setPlayingExampleKey(null);
      }
      setVoiceErrorByKey((prev) => ({ ...prev, [key]: null }));

      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaStreamRef.current = stream;
      setActiveMediaStream(stream);
      recordingChunksRef.current = [];

      const recorder = new MediaRecorder(stream);
      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) {
          recordingChunksRef.current.push(event.data);
        }
      };

      recorder.onstop = () => {
        if (mediaStreamRef.current) {
          mediaStreamRef.current.getTracks().forEach((t) => t.stop());
          mediaStreamRef.current = null;
        }
        setActiveMediaStream(null);
        setRecordingExampleKey((cur) => (cur === key ? null : cur));
        const chunks = recordingChunksRef.current;
        if (chunks.length > 0) {
          const blob = new Blob(chunks, { type: recorder.mimeType || 'audio/webm' });
          const nextUrl = URL.createObjectURL(blob);
          setRecordedAudioByKey((prev) => {
            if (prev[key]) URL.revokeObjectURL(prev[key]);
            return { ...prev, [key]: nextUrl };
          });
        }
        recordingChunksRef.current = [];
      };

      recorder.start();
      setRecordingExampleKey(key);
    } catch {
      stopSelfRecording();
      setVoiceErrorByKey((prev) => ({
        ...prev,
        [key]: isEnglishRef.current
          ? 'Could not access microphone; please allow audio permission in your browser.'
          : 'تعذر الوصول للميكروفون؛ يرجى السماح بصلاحية الصوت في المتصفح.',
      }));
    }
  };

  const handleTogglePlaySelfRecording = (key: string) => {
    const recUrl = recordedAudioByKey[key];
    if (!recUrl) return;
    onPauseAudio?.();
    if (audioRef.current) {
      audioRef.current.pause();
      setPlayingExampleKey(null);
    }

    if (!selfAudioRef.current) {
      selfAudioRef.current = new Audio();
      selfAudioRef.current.onended = () => setPlayingSelfRecKey(null);
    }

    const player = selfAudioRef.current;
    if (playingSelfRecKey === key) {
      player.pause();
      setPlayingSelfRecKey(null);
      return;
    }

    if (player.src !== recUrl) {
      player.src = recUrl;
    }
    player.currentTime = 0;
    player
      .play()
      .then(() => setPlayingSelfRecKey(key))
      .catch(() => setPlayingSelfRecKey(null));
  };

  return {
    selectedBeatCount,
    setSelectedBeatCount,
    activeBeatStep,
    isBeatRunning,
    stopBeatSimulator,
    handleToggleBeatSimulator,
    playingExampleKey,
    playbackRate,
    setPlaybackRate,
    audioError,
    handleToggleExampleAudio,
    isSpeechSupported,
    isMicSupported,
    practicingExampleKey,
    isAnalyzingVoice,
    isSpeechDetected,
    voiceMediaStream,
    practiceEvalByKey,
    transcriptByKey,
    voiceErrorByKey,
    handleToggleVoicePractice,
    activeMediaStream,
    recordingExampleKey,
    recordedAudioByKey,
    playingSelfRecKey,
    handleToggleSelfRecording,
    handleTogglePlaySelfRecording,
  };
}
