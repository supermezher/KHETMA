import React, { useRef, useState, useEffect, useCallback } from 'react';
import QRCode from 'qrcode';
import { Ayah } from '../data/quranService';
import {
  Reciter,
  RECITERS_LIST,
  getAyahAudioUrl,
  getReciterDisplayName,
} from '../data/reciters';
import { SURAHS_LIST, getSurahDisplayName, getSurahFullTitle } from '../data/quranMetadata';
import { MushafFontId } from '../data/quranEditions';
import { useLanguage } from '../utils/i18n';
import {
  CardAspectRatio,
  getCanvasDimensions,
  getVideoExportDimensions,
  buildAyahDeepLink,
  detectSupportedVideoFormat,
} from '../utils/ayahCardHelpers';
import { useModalFocusTrap } from '../utils/phase3Helpers';
import {
  CardBackdropTheme,
  NATURE_IMAGE_SOURCES,
  renderSocialShareCardFrame,
} from '../utils/socialShareCanvas';

export interface UseSocialShareStudioParams {
  isOpen: boolean;
  onClose: () => void;
  ayah: Ayah | null;
  surahName: string;
  surahNumber: number;
  selectedReciter?: Reciter;
  mushafFont?: MushafFontId;
  initialReflectionText?: string;
  initialReflectionDir: 'rtl' | 'ltr';
}

export function useSocialShareStudio({
  isOpen,
  onClose,
  ayah,
  surahName,
  surahNumber,
  selectedReciter,
  mushafFont,
  initialReflectionText,
  initialReflectionDir,
}: UseSocialShareStudioParams) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const qrCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const imageCacheRef = useRef<Record<string, HTMLImageElement>>({});
  const customImageRef = useRef<HTMLImageElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const dialogCardRef = useRef<HTMLDivElement | null>(null);

  // Audio preview & video export cleanup refs
  const previewAudioRef = useRef<HTMLAudioElement | null>(null);
  const exportAbortRef = useRef<AbortController | null>(null);
  const exportRafRef = useRef<number | null>(null);
  const activeRecorderRef = useRef<MediaRecorder | null>(null);
  const activeAudioCtxRef = useRef<AudioContext | null>(null);

  // Design state
  const [aspectRatio, setAspectRatio] = useState<CardAspectRatio>('post');
  const [theme, setTheme] = useState<CardBackdropTheme>('dawn');
  const [customImageDataUrl, setCustomImageDataUrl] = useState<string | null>(null);
  const [overlayOpacity, setOverlayOpacity] = useState<number>(50);
  const [showGlassPanel, setShowGlassPanel] = useState<boolean>(true);
  const [showOrnament, setShowOrnament] = useState<boolean>(true);

  // Typography & content state
  const [autoFitFont, setAutoFitFont] = useState<boolean>(true);
  const [manualFontSize, setManualFontSize] = useState<number>(42);
  const [highlightAllah, setHighlightAllah] = useState<boolean>(true);
  const [includeTafsir, setIncludeTafsir] = useState<boolean>(true);
  const [customReflection, setCustomReflection] = useState<string>('');
  const [showQr, setShowQr] = useState<boolean>(true);
  const [showReciterCredit, setShowReciterCredit] = useState<boolean>(true);
  const [reciterId, setReciterId] = useState<string>(selectedReciter?.id || RECITERS_LIST[0].id);

  // Reactive triggers & export/audio states
  const [assetLoadTick, setAssetLoadTick] = useState<number>(0);
  const [isCopied, setIsCopied] = useState<boolean>(false);
  const [isDownloadingPng, setIsDownloadingPng] = useState<boolean>(false);
  const [isPreviewPlaying, setIsPreviewPlaying] = useState<boolean>(false);
  const [isLoadingPreview, setIsLoadingPreview] = useState<boolean>(false);
  const [previewError, setPreviewError] = useState<string | null>(null);

  const { lang, isEnglish } = useLanguage();
  const [isExportingVideo, setIsExportingVideo] = useState<boolean>(false);
  const [videoProgress, setVideoProgress] = useState<number>(0);
  const [videoError, setVideoError] = useState<string | null>(null);

  const activeReciter = RECITERS_LIST.find((r) => r.id === reciterId) || selectedReciter || RECITERS_LIST[0];
  const resolvedSurahMeta = SURAHS_LIST.find((s) => s.number === surahNumber);
  const displaySurahName = resolvedSurahMeta ? getSurahDisplayName(resolvedSurahMeta, lang) : surahName;
  const displaySurahFull = resolvedSurahMeta
    ? getSurahFullTitle(resolvedSurahMeta, lang)
    : isEnglish
    ? `Surah ${surahName}`
    : `سورة ${surahName}`;
  const displayReciterName = getReciterDisplayName(activeReciter, lang);

  // Keep reciter synced with main reader selection when modal opens
  useEffect(() => {
    if (isOpen && selectedReciter?.id) {
      setReciterId(selectedReciter.id);
    }
  }, [isOpen, selectedReciter?.id]);

  // Sync reflection text whenever ayah or custom translation reflection changes
  useEffect(() => {
    if (ayah) {
      setCustomReflection(initialReflectionText !== undefined ? initialReflectionText : ayah.tafsir || '');
    }
  }, [ayah?.overallNumber, ayah?.numberInSurah, initialReflectionText]);

  // Preload nature image assets once cleanly
  useEffect(() => {
    Object.entries(NATURE_IMAGE_SOURCES).forEach(([key, src]) => {
      if (imageCacheRef.current[key]) return;
      const img = new Image();
      img.onload = () => {
        imageCacheRef.current[key] = img;
        setAssetLoadTick((t) => t + 1);
      };
      img.src = src;
    });
  }, []);

  // Pre-generate crisp QR code canvas whenever Ayah/Surah/QR toggle changes
  useEffect(() => {
    if (!isOpen || !ayah || !showQr) {
      qrCanvasRef.current = null;
      return;
    }

    let cancelled = false;
    const origin = typeof window !== 'undefined' ? window.location.origin : 'https://bayan-quran.app';
    const url = buildAyahDeepLink(origin, surahNumber, ayah.numberInSurah);
    const offscreen = document.createElement('canvas');

    QRCode.toCanvas(offscreen, url, {
      width: 512,
      margin: 2,
      errorCorrectionLevel: 'M',
      color: {
        dark: '#0f172a',
        light: '#ffffff',
      },
    })
      .then(() => {
        if (!cancelled) {
          qrCanvasRef.current = offscreen;
          setAssetLoadTick((t) => t + 1);
        }
      })
      .catch(() => {
        if (!cancelled) {
          qrCanvasRef.current = null;
        }
      });

    return () => {
      cancelled = true;
    };
  }, [isOpen, ayah?.numberInSurah, surahNumber, showQr]);

  // Stop any audio preview & video export helper
  const stopAudioPreview = useCallback(() => {
    if (previewAudioRef.current) {
      previewAudioRef.current.pause();
      previewAudioRef.current.src = '';
      previewAudioRef.current = null;
    }
    setIsPreviewPlaying(false);
    setIsLoadingPreview(false);
  }, []);

  const cancelVideoExport = useCallback(() => {
    if (exportAbortRef.current) {
      exportAbortRef.current.abort();
      exportAbortRef.current = null;
    }
    if (exportRafRef.current !== null) {
      cancelAnimationFrame(exportRafRef.current);
      exportRafRef.current = null;
    }
    if (activeRecorderRef.current && activeRecorderRef.current.state !== 'inactive') {
      try {
        activeRecorderRef.current.stop();
      } catch {
        // ignore stop errors during cleanup
      }
      activeRecorderRef.current = null;
    }
    if (activeAudioCtxRef.current) {
      activeAudioCtxRef.current.close().catch(() => {});
      activeAudioCtxRef.current = null;
    }
    setIsExportingVideo(false);
    setVideoProgress(0);
  }, []);

  // Cleanup when modal closes or unmounts
  useEffect(() => {
    if (!isOpen) {
      stopAudioPreview();
      cancelVideoExport();
      setPreviewError(null);
      setVideoError(null);
    }
    return () => {
      stopAudioPreview();
      cancelVideoExport();
    };
  }, [isOpen, stopAudioPreview, cancelVideoExport]);

  // Stop audio preview if reciter or ayah changes
  useEffect(() => {
    stopAudioPreview();
    setPreviewError(null);
  }, [reciterId, ayah?.overallNumber, surahNumber, stopAudioPreview]);

  // Trap keyboard focus inside card studio & restore trigger focus on close
  useModalFocusTrap(isOpen && Boolean(ayah), dialogCardRef, onClose);

  const drawCardFrame = useCallback(
    (
      ctx: CanvasRenderingContext2D,
      width: number,
      height: number,
      options?: { zoomFactor?: number; playbackProgress?: number; isVideoMode?: boolean }
    ) => {
      if (!ayah) return;
      const bgImage = theme === 'custom' ? customImageRef.current : imageCacheRef.current[theme] ?? null;
      renderSocialShareCardFrame({
        ctx,
        width,
        height,
        ayah,
        aspectRatio,
        theme,
        overlayOpacity,
        showGlassPanel,
        showOrnament,
        lang,
        isEnglish,
        displaySurahFull,
        displaySurahName,
        displayReciterName,
        includeTafsir,
        customReflection,
        initialReflectionDir,
        autoFitFont,
        manualFontSize,
        highlightAllah,
        showQr,
        showReciterCredit,
        mushafFont,
        bgImage,
        qrCanvas: qrCanvasRef.current,
        options,
      });
    },
    [
      ayah,
      aspectRatio,
      theme,
      overlayOpacity,
      showGlassPanel,
      showOrnament,
      lang,
      isEnglish,
      displaySurahFull,
      displaySurahName,
      displayReciterName,
      includeTafsir,
      customReflection,
      initialReflectionDir,
      autoFitFont,
      manualFontSize,
      highlightAllah,
      showQr,
      showReciterCredit,
      mushafFont,
    ]
  );

  // Trigger live canvas redraw when any dependency or asset updates
  useEffect(() => {
    if (!isOpen || !ayah) return;
    let cancelled = false;

    const paint = async () => {
      if (typeof document !== 'undefined' && 'fonts' in document) {
        try {
          await document.fonts.ready;
        } catch {
          // Ignore if fonts API unavailable
        }
      }
      if (cancelled) return;
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const { width, height } = getCanvasDimensions(aspectRatio);
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
      }
      drawCardFrame(ctx, width, height);
    };

    paint();
    return () => {
      cancelled = true;
    };
  }, [isOpen, ayah, aspectRatio, assetLoadTick, drawCardFrame]);

  const handleUploadCustomImage = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !file.type.startsWith('image/')) return;

    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : null;
      if (!dataUrl) return;
      const img = new Image();
      img.onload = () => {
        customImageRef.current = img;
        setCustomImageDataUrl(dataUrl);
        setTheme('custom');
        setOverlayOpacity((prev) => (prev < 35 ? 50 : prev));
        setAssetLoadTick((t) => t + 1);
      };
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleClearCustomImage = () => {
    customImageRef.current = null;
    setCustomImageDataUrl(null);
    if (theme === 'custom') {
      setTheme('dawn');
    }
    setAssetLoadTick((t) => t + 1);
  };

  const handleToggleAudioPreview = async () => {
    if (!ayah) return;
    setPreviewError(null);
    if (isPreviewPlaying && previewAudioRef.current) {
      stopAudioPreview();
      return;
    }

    stopAudioPreview();
    setIsLoadingPreview(true);
    const audioUrl = getAyahAudioUrl(activeReciter.serverKey, surahNumber, ayah.numberInSurah);
    const audio = new Audio(audioUrl);
    previewAudioRef.current = audio;

    audio.onplaying = () => {
      setIsLoadingPreview(false);
      setIsPreviewPlaying(true);
    };
    audio.onended = () => {
      setIsPreviewPlaying(false);
      setIsLoadingPreview(false);
    };
    audio.onerror = () => {
      setIsLoadingPreview(false);
      setIsPreviewPlaying(false);
      setPreviewError(
        isEnglish
          ? 'Unable to play recitation right now; please check your internet connection.'
          : 'تعذر تشغيل التلاوة الآن، تحقق من الاتصال بالإنترنت.'
      );
    };

    try {
      await audio.play();
    } catch {
      setIsLoadingPreview(false);
      setIsPreviewPlaying(false);
      setPreviewError(
        isEnglish
          ? 'Unable to start audio playback. Please try again.'
          : 'تعذر بدء الصوت، يرجى المحاولة مرة أخرى.'
      );
    }
  };

  const handleDownloadPng = () => {
    const canvas = canvasRef.current;
    if (!canvas || !ayah) return;
    setIsDownloadingPng(true);
    const link = document.createElement('a');
    link.download = `Bayan_Ayah_${displaySurahName}_${ayah.numberInSurah}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
    setIsDownloadingPng(false);
  };

  const handleCopyPng = async () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    try {
      canvas.toBlob(async (blob) => {
        if (!blob) return;
        await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
        setIsCopied(true);
        setTimeout(() => setIsCopied(false), 2500);
      });
    } catch {
      handleDownloadPng();
    }
  };

  const handleSharePng = async () => {
    const canvas = canvasRef.current;
    if (!canvas || !ayah) return;
    if (navigator.share) {
      canvas.toBlob(async (blob) => {
        if (!blob) return;
        const file = new File([blob], `Ayah_${displaySurahName}_${ayah.numberInSurah}.png`, { type: 'image/png' });
        try {
          await navigator.share({
            title: isEnglish ? `Ayah from ${displaySurahFull}` : `آية من سورة ${displaySurahName}`,
            text: isEnglish
              ? `﴿ ${ayah.text} ﴾ [${displaySurahFull}: ${ayah.numberInSurah}]`
              : `﴿ ${ayah.text} ﴾ [سورة ${displaySurahName}: ${ayah.numberInSurah}]`,
            files: [file],
          });
        } catch {
          // user cancelled native share
        }
      });
    } else {
      handleDownloadPng();
    }
  };

  const handleExportVideo = async () => {
    if (!ayah) return;
    setVideoError(null);
    stopAudioPreview();

    const format = detectSupportedVideoFormat();
    if (!format) {
      setVideoError(
        isEnglish
          ? 'Your current browser does not support direct video export; you can download the card as a high-resolution PNG.'
          : 'متصفحك الحالي لا يدعم تصدير الفيديو المباشر؛ يمكنك تحميل البطاقة كصورة عالية الدقة.'
      );
      return;
    }

    const abortController = new AbortController();
    exportAbortRef.current = abortController;
    setIsExportingVideo(true);
    setVideoProgress(2);

    try {
      if (typeof document !== 'undefined' && 'fonts' in document) {
        await document.fonts.ready;
      }

      const audioUrl = getAyahAudioUrl(activeReciter.serverKey, surahNumber, ayah.numberInSurah);
      const response = await fetch(audioUrl, { mode: 'cors', signal: abortController.signal });
      if (!response.ok) {
        throw new Error('HTTP audio fetch failed');
      }

      const arrayBuffer = await response.arrayBuffer();
      if (abortController.signal.aborted) return;

      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const audioCtx = new AudioCtx();
      activeAudioCtxRef.current = audioCtx;
      if (audioCtx.state === 'suspended') {
        await audioCtx.resume();
      }

      const audioBuffer = await audioCtx.decodeAudioData(arrayBuffer);
      if (abortController.signal.aborted) return;

      const { width, height } = getVideoExportDimensions(aspectRatio);
      const exportCanvas = document.createElement('canvas');
      exportCanvas.width = width;
      exportCanvas.height = height;
      const exportCtx = exportCanvas.getContext('2d');
      if (!exportCtx) {
        throw new Error('Canvas 2D unavailable');
      }
      if (typeof exportCanvas.captureStream !== 'function') {
        throw new Error('captureStream unsupported');
      }

      // Draw initial frame before capture starts
      drawCardFrame(exportCtx, width, height, { zoomFactor: 1, playbackProgress: 0, isVideoMode: true });

      const videoStream = exportCanvas.captureStream(30);
      const audioDest = audioCtx.createMediaStreamDestination();
      const sourceNode = audioCtx.createBufferSource();
      sourceNode.buffer = audioBuffer;
      sourceNode.connect(audioDest);

      const combinedStream = new MediaStream([
        ...videoStream.getVideoTracks(),
        ...audioDest.stream.getAudioTracks(),
      ]);

      const chunks: BlobPart[] = [];
      const recorder = new MediaRecorder(combinedStream, {
        mimeType: format.mimeType,
        videoBitsPerSecond: 4_500_000,
      });
      activeRecorderRef.current = recorder;

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) {
          chunks.push(ev.data);
        }
      };

      const totalDurationSec = Math.max(2.2, audioBuffer.duration + 0.55);

      recorder.onstop = () => {
        videoStream.getTracks().forEach((t) => t.stop());
        audioDest.stream.getTracks().forEach((t) => t.stop());
        audioCtx.close().catch(() => {});
        activeAudioCtxRef.current = null;
        activeRecorderRef.current = null;

        if (!abortController.signal.aborted && chunks.length > 0) {
          const blob = new Blob(chunks, { type: format.mimeType });
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = `Bayan_Video_${surahName}_${ayah.numberInSurah}.${format.extension}`;
          a.click();
          setTimeout(() => URL.revokeObjectURL(url), 4000);
        }
        setIsExportingVideo(false);
        setVideoProgress(0);
      };

      recorder.start(200);
      sourceNode.start(0);
      const startPerf = performance.now();

      const stepAnimation = () => {
        if (abortController.signal.aborted) return;
        const elapsedSec = (performance.now() - startPerf) / 1000;
        const progress = Math.min(1, elapsedSec / totalDurationSec);
        const zoomFactor = 1 + 0.065 * progress;

        drawCardFrame(exportCtx, width, height, {
          zoomFactor,
          playbackProgress: progress,
          isVideoMode: true,
        });
        setVideoProgress(Math.min(99, Math.max(5, Math.round(progress * 100))));

        if (elapsedSec < totalDurationSec) {
          exportRafRef.current = requestAnimationFrame(stepAnimation);
        } else {
          if (recorder.state !== 'inactive') {
            recorder.stop();
          }
        }
      };

      exportRafRef.current = requestAnimationFrame(stepAnimation);
    } catch (err) {
      if (abortController.signal.aborted) return;
      console.error('Spoken video export error:', err);
      cancelVideoExport();
      setVideoError(
        isEnglish
          ? 'Unable to fetch the recitation audio for video export (a direct connection to the recitation server may be needed). You can download the high-resolution image instead.'
          : 'تعذر سحب صوت القارئ لتوليد الفيديو (قد يتطلب اتصالاً مباشراً بخادم التلاوات). يمكنك تحميل البطاقة كصورة فائقة الدقة الآن.'
      );
    }
  };

  return {
    canvasRef,
    fileInputRef,
    dialogCardRef,
    lang,
    isEnglish,
    aspectRatio,
    setAspectRatio,
    theme,
    setTheme,
    customImageDataUrl,
    overlayOpacity,
    setOverlayOpacity,
    showGlassPanel,
    setShowGlassPanel,
    showOrnament,
    setShowOrnament,
    autoFitFont,
    setAutoFitFont,
    manualFontSize,
    setManualFontSize,
    highlightAllah,
    setHighlightAllah,
    includeTafsir,
    setIncludeTafsir,
    customReflection,
    setCustomReflection,
    showQr,
    setShowQr,
    showReciterCredit,
    setShowReciterCredit,
    activeReciter,
    setReciterId,
    isCopied,
    isDownloadingPng,
    isPreviewPlaying,
    isLoadingPreview,
    previewError,
    isExportingVideo,
    videoProgress,
    videoError,
    cancelVideoExport,
    handleUploadCustomImage,
    handleClearCustomImage,
    handleToggleAudioPreview,
    handleDownloadPng,
    handleCopyPng,
    handleSharePng,
    handleExportVideo,
  };
}
