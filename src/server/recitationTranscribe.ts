import { GoogleGenAI } from '@google/genai';

export const MAX_TRANSCRIBE_AUDIO_BYTES = 1_500_000;
export const MIN_TRANSCRIBE_AUDIO_BYTES = 64;

const ALLOWED_AUDIO_MIME_TYPES = new Set([
  'audio/webm',
  'audio/ogg',
  'audio/mp4',
  'audio/mpeg',
  'audio/mp3',
  'audio/wav',
  'audio/x-wav',
  'audio/aac',
  'audio/flac',
]);

const STATIC_QURAN_TRANSCRIBE_PROMPT =
  'Transcribe only the exact spoken Arabic words of the Quranic recitation in this audio clip into plain standard Arabic script without diacritics, punctuation, commentary, or extra words. If there is only silence or non-speech noise, return an empty string.';

let cachedAudioAiClient: GoogleGenAI | null = null;
let cachedApiKey: string | null = null;

// Audio transcription (gemini-3.5-transcribe) requires v1beta; @google/genai >= 3.0 defaults to v1.
function getAudioGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;
  if (!cachedAudioAiClient || cachedApiKey !== apiKey) {
    cachedAudioAiClient = new GoogleGenAI({
      apiKey,
      apiVersion: 'v1beta',
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
    cachedApiKey = apiKey;
  }
  return cachedAudioAiClient;
}

export function normalizeAllowedAudioMimeType(rawMime: unknown): string | null {
  if (typeof rawMime !== 'string') return null;
  const base = rawMime.split(';')[0].trim().toLowerCase();
  if (!ALLOWED_AUDIO_MIME_TYPES.has(base)) return null;
  if (base === 'audio/mp3') return 'audio/mpeg';
  if (base === 'audio/x-wav') return 'audio/wav';
  return base;
}

export function parseValidatedAudioBase64(
  rawAudioBase64: unknown
): { ok: true; base64: string; byteLength: number } | { ok: false; status: number; error: string } {
  if (typeof rawAudioBase64 !== 'string' || !rawAudioBase64.trim()) {
    return { ok: false, status: 400, error: 'البيانات الصوتية غير صالحة أو فارغة.' };
  }

  let cleaned = rawAudioBase64.trim();
  const commaIdx = cleaned.indexOf(',');
  if (cleaned.startsWith('data:') && commaIdx !== -1) {
    cleaned = cleaned.slice(commaIdx + 1).trim();
  }
  cleaned = cleaned.replace(/\s+/g, '');

  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(cleaned) || cleaned.length % 4 === 1) {
    return { ok: false, status: 400, error: 'صيغة الصوت المرسلة غير صالحة.' };
  }

  const padding = cleaned.endsWith('==') ? 2 : cleaned.endsWith('=') ? 1 : 0;
  const estimatedBytes = Math.floor((cleaned.length * 3) / 4) - padding;

  if (estimatedBytes > MAX_TRANSCRIBE_AUDIO_BYTES) {
    return { ok: false, status: 413, error: 'حجم المقطع الصوتي يتجاوز الحد المسموح.' };
  }
  if (estimatedBytes < MIN_TRANSCRIBE_AUDIO_BYTES) {
    return { ok: false, status: 400, error: 'المقطع الصوتي قصير جداً أو فارغ.' };
  }

  const decoded = Buffer.from(cleaned, 'base64');
  if (decoded.byteLength < MIN_TRANSCRIBE_AUDIO_BYTES) {
    return { ok: false, status: 400, error: 'المقطع الصوتي قصير جداً أو فارغ.' };
  }
  if (decoded.byteLength > MAX_TRANSCRIBE_AUDIO_BYTES) {
    return { ok: false, status: 413, error: 'حجم المقطع الصوتي يتجاوز الحد المسموح.' };
  }

  return { ok: true, base64: cleaned, byteLength: decoded.byteLength };
}

export type TranscribeAudioResult =
  | { ok: true; transcript: string }
  | { ok: false; status: number; error: string; code?: string };

export async function transcribeQuranRecitationAudio(params: {
  audioBase64: unknown;
  mimeType: unknown;
}): Promise<TranscribeAudioResult> {
  const mime = normalizeAllowedAudioMimeType(params.mimeType);
  if (!mime) {
    return {
      ok: false,
      status: 400,
      error: 'نوع الملف الصوتي غير مدعوم.',
      code: 'INVALID_MIME',
    };
  }

  const parsed = parseValidatedAudioBase64(params.audioBase64);
  if (!parsed.ok) {
    return { ok: false, status: parsed.status, error: parsed.error, code: 'INVALID_AUDIO' };
  }

  const audioAi = getAudioGeminiClient();
  if (!audioAi) {
    return {
      ok: false,
      status: 503,
      error: 'خدمة التعرف الصوتي على الخادم غير مفعّلة حالياً؛ استخدم زر «سجّل تسميعك وقارن».',
      code: 'TRANSCRIBE_UNAVAILABLE',
    };
  }

  try {
    const interaction = await audioAi.interactions.create({
      model: 'gemini-3.5-transcribe',
      input: [
        {
          type: 'audio',
          mime_type: mime,
          data: parsed.base64,
        },
        {
          type: 'text',
          text: STATIC_QURAN_TRANSCRIBE_PROMPT,
        },
      ],
      store: false,
    });

    const transcript = (interaction.output_text ?? '').replace(/\s+/g, ' ').trim();
    return { ok: true, transcript };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    const statusCode =
      typeof (err as { status?: unknown })?.status === 'number'
        ? ((err as { status: number }).status)
        : 0;

    if (statusCode === 429 || message.includes('RESOURCE_EXHAUSTED') || message.includes('429')) {
      return {
        ok: false,
        status: 429,
        error: 'تم بلوغ الحد المؤقت لخدمة التعرف الصوتي؛ انتظر قليلاً ثم حاول مجدداً.',
        code: 'RATE_LIMITED',
      };
    }

    if (
      statusCode === 401 ||
      statusCode === 403 ||
      message.includes('API_KEY_INVALID') ||
      message.includes('PERMISSION_DENIED')
    ) {
      return {
        ok: false,
        status: 502,
        error: 'تعذر التحقق من صلاحية خدمة التحويل الصوتي على الخادم.',
        code: 'UPSTREAM_AUTH_ERROR',
      };
    }

    console.error('[recitationTranscribe] Gemini transcription error:', message);
    return {
      ok: false,
      status: 502,
      error: 'تعذر تحليل المقطع الصوتي حالياً؛ حاول مرة أخرى أو استخدم التسجيل المحلي.',
      code: 'TRANSCRIBE_FAILED',
    };
  }
}
