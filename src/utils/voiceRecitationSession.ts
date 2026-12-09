import {
  getSpeechRecognitionConstructor,
  SpeechRecognitionLike,
  SpeechRecognitionLikeEvent,
} from './recitationMatcher';

export type VoiceRecitationEngine = 'speech' | 'mic-transcribe';

export interface VoiceTranscriptPayload {
  liveTranscript: string;
  finalTranscript: string;
  isFinalSnapshot: boolean;
}

export interface VoiceRecitationCallbacks {
  isEnglish?: boolean;
  onEngineReady?: (engine: VoiceRecitationEngine) => void;
  onAnalyzingChange?: (analyzing: boolean) => void;
  onSpeechDetected?: (detected: boolean) => void;
  onMediaStream?: (stream: MediaStream | null) => void;
  onTranscript: (payload: VoiceTranscriptPayload) => void;
  onError: (message: string) => void;
  onEnd?: () => void;
}

export interface VoiceRecitationSessionHandle {
  stop: (silent?: boolean) => void;
  completeAndStop: () => void;
  getEngine: () => VoiceRecitationEngine;
}

export function isMicCaptureSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof navigator !== 'undefined' &&
    Boolean(navigator.mediaDevices?.getUserMedia) &&
    typeof MediaRecorder !== 'undefined'
  );
}

export function isSmartVoiceSupported(): boolean {
  return Boolean(getSpeechRecognitionConstructor()) || isMicCaptureSupported();
}

/**
 * Extracts both full live transcript (interim + final) and strictly contiguous finalized
 * prefix transcript so interim recognizer guesses stay reversible until `isFinal`.
 */
export function splitSpeechRecognitionResults(
  results: SpeechRecognitionLikeEvent['results']
): { liveTranscript: string; finalTranscript: string } {
  const allParts: string[] = [];
  const contiguousFinalParts: string[] = [];
  let seenInterim = false;

  for (let i = 0; i < results.length; i++) {
    const item = results[i];
    const textPart = item?.[0]?.transcript;
    if (!textPart) continue;
    allParts.push(textPart);
    if (item.isFinal && !seenInterim) {
      contiguousFinalParts.push(textPart);
    } else {
      seenInterim = true;
    }
  }

  return {
    liveTranscript: allParts.join(' ').trim(),
    finalTranscript: contiguousFinalParts.join(' ').trim(),
  };
}

function blobToBase64Payload(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const commaIdx = result.indexOf(',');
      if (!result || commaIdx === -1) {
        reject(new Error('Invalid audio encoding'));
        return;
      }
      resolve(result.slice(commaIdx + 1));
    };
    reader.onerror = () => reject(new Error('Failed to read audio blob'));
    reader.readAsDataURL(blob);
  });
}

async function requestServerTranscription(
  blob: Blob,
  mimeType: string,
  signal: AbortSignal
): Promise<{ ok: true; transcript: string } | { ok: false; error: string; code?: string }> {
  const audioBase64 = await blobToBase64Payload(blob);
  const res = await fetch('/api/recitation/transcribe', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ audioBase64, mimeType }),
    signal,
  });

  const data = (await res.json().catch(() => null)) as {
    success?: boolean;
    transcript?: string;
    error?: string;
    code?: string;
  } | null;

  if (!res.ok || !data?.success) {
    return {
      ok: false,
      error: data?.error || 'تعذر تحليل التلاوة صوتياً.',
      code: data?.code,
    };
  }

  return {
    ok: true,
    transcript: typeof data.transcript === 'string' ? data.transcript.trim() : '',
  };
}

const MAX_FALLBACK_AUDIO_BYTES = 1_400_000;
const FALLBACK_POLL_INTERVAL_MS = 3800;
const FALLBACK_MIN_DELTA_BYTES = 2800;

/**
 * Starts a unified Smart Voice Recitation session:
 * - Uses native Web SpeechRecognition (`ar-SA`) when available.
 * - Automatically falls back to MediaRecorder + `/api/recitation/transcribe` in browsers without
 *   SpeechRecognition (Firefox, iOS WebViews) or when Brave/privacy browsers block Google Speech (`network`).
 */
export function startVoiceRecitationSession(
  callbacks: VoiceRecitationCallbacks
): VoiceRecitationSessionHandle {
  const isEnglish = Boolean(callbacks.isEnglish);
  let activeEngine: VoiceRecitationEngine = getSpeechRecognitionConstructor()
    ? 'speech'
    : 'mic-transcribe';
  let stopped = false;
  let silentAbort = false;
  let completed = false;
  let recognition: SpeechRecognitionLike | null = null;
  let receivedSpeechResult = false;

  // Fallback mic-transcribe resources
  let micStream: MediaStream | null = null;
  let mediaRecorder: MediaRecorder | null = null;
  let audioChunks: Blob[] = [];
  let recordedMimeType = 'audio/webm';
  let pollIntervalId: number | null = null;
  let activeFetchController: AbortController | null = null;
  let lastTranscribedBytes = 0;
  let lastTranscript = '';
  let transcribeInFlight = false;

  const stopMicResources = () => {
    if (pollIntervalId !== null) {
      window.clearInterval(pollIntervalId);
      pollIntervalId = null;
    }
    if (activeFetchController) {
      activeFetchController.abort();
      activeFetchController = null;
    }
    if (mediaRecorder && mediaRecorder.state !== 'inactive') {
      try {
        mediaRecorder.ondataavailable = null;
        mediaRecorder.onstop = null;
        mediaRecorder.stop();
      } catch {
        // Ignore already-stopped recorder
      }
    }
    mediaRecorder = null;
    if (micStream) {
      micStream.getTracks().forEach((track) => track.stop());
      micStream = null;
    }
    callbacks.onMediaStream?.(null);
    callbacks.onSpeechDetected?.(false);
    callbacks.onAnalyzingChange?.(false);
  };

  const stopSpeechResources = () => {
    if (recognition) {
      try {
        recognition.onresult = null;
        recognition.onerror = null;
        recognition.onend = null;
        recognition.onsoundstart = null;
        recognition.onsoundend = null;
        recognition.onspeechstart = null;
        recognition.onspeechend = null;
        recognition.stop();
      } catch {
        // Ignore stop race
      }
      recognition = null;
    }
    callbacks.onSpeechDetected?.(false);
  };

  const runFallbackTranscription = async (isFinalSnapshot: boolean): Promise<void> => {
    if (stopped && (!isFinalSnapshot || silentAbort || completed)) return;
    if (audioChunks.length === 0) return;

    const fullBlob = new Blob(audioChunks, { type: recordedMimeType });
    if (fullBlob.size < 1200 || fullBlob.size > MAX_FALLBACK_AUDIO_BYTES) {
      return;
    }
    if (!isFinalSnapshot && (transcribeInFlight || fullBlob.size - lastTranscribedBytes < FALLBACK_MIN_DELTA_BYTES)) {
      return;
    }

    transcribeInFlight = true;
    lastTranscribedBytes = fullBlob.size;
    activeFetchController = new AbortController();
    callbacks.onAnalyzingChange?.(true);

    try {
      const result = await requestServerTranscription(
        fullBlob,
        recordedMimeType,
        activeFetchController.signal
      );

      if (silentAbort || (completed && !isFinalSnapshot)) return;

      if (!result.ok) {
        // Surface clear actionable error and stop if service unavailable or rate limited
        callbacks.onError(result.error);
        if (!stopped) {
          stopped = true;
          stopMicResources();
          callbacks.onEnd?.();
        }
        return;
      }

      if (result.transcript) {
        lastTranscript = result.transcript;
        callbacks.onTranscript({
          liveTranscript: result.transcript,
          finalTranscript: result.transcript,
          isFinalSnapshot,
        });
      } else if (isFinalSnapshot && lastTranscript) {
        callbacks.onTranscript({
          liveTranscript: lastTranscript,
          finalTranscript: lastTranscript,
          isFinalSnapshot: true,
        });
      }
    } catch (err: unknown) {
      if ((err as { name?: string })?.name === 'AbortError') return;
      if (!silentAbort) {
        callbacks.onError(
          isEnglish
            ? 'Could not reach audio analysis service; try "Record & Compare" locally.'
            : 'تعذر الوصول إلى خدمة تحليل الصوت حالياً؛ يمكنك استخدام «سجّل تسميعك وقارن».'
        );
        if (!stopped) {
          stopped = true;
          stopMicResources();
          callbacks.onEnd?.();
        }
      }
    } finally {
      transcribeInFlight = false;
      activeFetchController = null;
      callbacks.onAnalyzingChange?.(false);
    }
  };

  const startMicTranscribeFallback = async () => {
    if (stopped || silentAbort) return;
    activeEngine = 'mic-transcribe';
    callbacks.onEngineReady?.('mic-transcribe');

    if (!isMicCaptureSupported()) {
      callbacks.onError(
        isEnglish
          ? 'Live voice check is not supported in this browser; use "Record & Compare" instead.'
          : 'المتصفح الحالي لا يدعم التسميع الصوتي المباشر؛ يمكنك استخدام زر «سجّل تسميعك وقارن».'
      );
      stopped = true;
      callbacks.onEnd?.();
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (stopped || silentAbort) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }

      micStream = stream;
      callbacks.onMediaStream?.(stream);
      callbacks.onSpeechDetected?.(true);

      let recorder: MediaRecorder;
      try {
        recorder = new MediaRecorder(stream, { audioBitsPerSecond: 32000 });
      } catch {
        recorder = new MediaRecorder(stream);
      }

      recordedMimeType = recorder.mimeType || 'audio/webm';
      audioChunks = [];
      lastTranscribedBytes = 0;
      lastTranscript = '';
      mediaRecorder = recorder;

      recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) {
          audioChunks.push(e.data);
          const totalBytes = audioChunks.reduce((sum, c) => sum + c.size, 0);
          if (totalBytes >= MAX_FALLBACK_AUDIO_BYTES && !stopped) {
            // Auto-finalize cleanly right before hitting server 1.5MB ceiling
            stopped = true;
            if (pollIntervalId !== null) {
              window.clearInterval(pollIntervalId);
              pollIntervalId = null;
            }
            try {
              recorder.stop();
            } catch {
              // Ignore
            }
          }
        }
      };

      recorder.onstop = async () => {
        if (pollIntervalId !== null) {
          window.clearInterval(pollIntervalId);
          pollIntervalId = null;
        }
        if (micStream) {
          micStream.getTracks().forEach((track) => track.stop());
          micStream = null;
        }
        callbacks.onMediaStream?.(null);
        callbacks.onSpeechDetected?.(false);

        if (!silentAbort && !completed && audioChunks.length > 0) {
          await runFallbackTranscription(true);
        }
        callbacks.onAnalyzingChange?.(false);
        if (!silentAbort) {
          callbacks.onEnd?.();
        }
      };

      recorder.start(1000);

      pollIntervalId = window.setInterval(() => {
        if (stopped || silentAbort || completed) return;
        void runFallbackTranscription(false);
      }, FALLBACK_POLL_INTERVAL_MS);
    } catch {
      stopMicResources();
      if (!silentAbort) {
        callbacks.onError(
          isEnglish
            ? 'Please allow microphone access for live voice check.'
            : 'يرجى السماح بصلاحية الميكروفون للتسميع الصوتي الذكي.'
        );
        stopped = true;
        callbacks.onEnd?.();
      }
    }
  };

  const RecognitionCtor = getSpeechRecognitionConstructor();
  if (!RecognitionCtor) {
    void startMicTranscribeFallback();
  } else {
    try {
      activeEngine = 'speech';
      callbacks.onEngineReady?.('speech');

      const rec = new RecognitionCtor();
      rec.lang = 'ar-SA';
      rec.continuous = true;
      rec.interimResults = true;
      rec.maxAlternatives = 1;

      rec.onsoundstart = () => callbacks.onSpeechDetected?.(true);
      rec.onspeechstart = () => callbacks.onSpeechDetected?.(true);
      rec.onspeechend = () => callbacks.onSpeechDetected?.(false);
      rec.onsoundend = () => callbacks.onSpeechDetected?.(false);

      rec.onresult = (event) => {
        if (stopped || completed) return;
        receivedSpeechResult = true;
        const { liveTranscript, finalTranscript } = splitSpeechRecognitionResults(event.results);
        callbacks.onTranscript({
          liveTranscript,
          finalTranscript,
          isFinalSnapshot: false,
        });
      };

      rec.onerror = (event) => {
        callbacks.onSpeechDetected?.(false);
        const code = event?.error || '';
        if (stopped || completed || silentAbort || code === 'aborted') {
          return;
        }

        // Brave & restricted Chromium engines expose webkitSpeechRecognition but immediately fail with
        // `network` / `service-not-allowed` / `language-not-supported`. Transparently switch to mic fallback!
        if (
          !receivedSpeechResult &&
          (code === 'network' || code === 'service-not-allowed' || code === 'language-not-supported') &&
          isMicCaptureSupported()
        ) {
          stopSpeechResources();
          void startMicTranscribeFallback();
          return;
        }

        if (code === 'not-allowed' || code === 'service-not-allowed') {
          callbacks.onError(
            isEnglish
              ? 'Please allow microphone access for live voice check.'
              : 'يرجى السماح بصلاحية الميكروفون للتسميع الصوتي الذكي.'
          );
        } else if (code === 'no-speech') {
          callbacks.onError(
            isEnglish
              ? 'No clear speech detected; move closer to the mic and recite.'
              : 'لم يُلتقط صوت واضح؛ اقترب من الميكروفون وابدأ القراءة.'
          );
        } else if (code === 'network') {
          callbacks.onError(
            isEnglish
              ? 'Speech recognition requires an internet connection; use "Record & Compare" instead.'
              : 'تتعذر خدمة التعرف الصوتي دون إنترنت؛ استخدم «سجّل تسميعك وقارن».'
          );
        } else {
          callbacks.onError(
            isEnglish
              ? 'Could not continue voice check; please try again.'
              : 'تعذر متابعة التسميع الصوتي؛ حاول مرة أخرى.'
          );
        }

        stopped = true;
        stopSpeechResources();
        callbacks.onEnd?.();
      };

      rec.onend = () => {
        callbacks.onSpeechDetected?.(false);
        if (!stopped && !completed && !silentAbort && activeEngine === 'speech') {
          stopped = true;
          recognition = null;
          callbacks.onEnd?.();
        }
      };

      recognition = rec;
      rec.start();
    } catch {
      stopSpeechResources();
      if (isMicCaptureSupported()) {
        void startMicTranscribeFallback();
      } else {
        callbacks.onError(
          isEnglish
            ? 'Unable to start live voice check in this browser.'
            : 'تعذر تشغيل التسميع الصوتي المباشر في هذا المتصفح.'
        );
        stopped = true;
        callbacks.onEnd?.();
      }
    }
  }

  return {
    stop(silent = false) {
      if (stopped) return;
      stopped = true;
      silentAbort = silent;
      if (activeEngine === 'speech') {
        stopSpeechResources();
        if (!silent) {
          callbacks.onEnd?.();
        }
        return;
      }

      if (silent) {
        stopMicResources();
        return;
      }

      // User pressed Stop during mic-transcribe: stop MediaRecorder cleanly so `onstop` runs final analysis
      if (pollIntervalId !== null) {
        window.clearInterval(pollIntervalId);
        pollIntervalId = null;
      }
      if (mediaRecorder && mediaRecorder.state !== 'inactive') {
        try {
          mediaRecorder.stop();
        } catch {
          stopMicResources();
          callbacks.onEnd?.();
        }
      } else {
        stopMicResources();
        callbacks.onEnd?.();
      }
    },
    completeAndStop() {
      completed = true;
      stopped = true;
      silentAbort = false;
      if (activeEngine === 'speech') {
        stopSpeechResources();
      } else {
        stopMicResources();
      }
      callbacks.onEnd?.();
    },
    getEngine() {
      return activeEngine;
    },
  };
}
