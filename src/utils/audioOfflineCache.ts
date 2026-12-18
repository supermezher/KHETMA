import { getAyahAudioUrl } from '../data/reciters';
import { SURAHS_LIST } from '../data/quranMetadata';

const CACHE_NAME = 'bayan-recitation-cache-v1';

export interface AudioPackPreset {
  id: 'juz-amma' | 'juz-tabarak' | 'friday-essentials';
  titleAr: string;
  titleEn: string;
  subtitleAr: string;
  subtitleEn: string;
  surahNumbers: number[];
}

export const AUDIO_PACK_PRESETS: AudioPackPreset[] = [
  {
    id: 'juz-amma',
    titleAr: 'جزء عمّ كاملاً (٧٨–١١٤)',
    titleEn: "Full Juz 'Amma (78–114)",
    subtitleAr: '٣٧ سورة · مثالي للحفظ والمراجعة اليومية',
    subtitleEn: '37 Surahs · Ideal for daily Hifz & review',
    surahNumbers: Array.from({ length: 37 }, (_, idx) => 78 + idx),
  },
  {
    id: 'juz-tabarak',
    titleAr: 'جزء تبارك كاملاً (٦٧–٧٧)',
    titleEn: 'Full Juz Tabarak (67–77)',
    subtitleAr: '١١ سورة · الملك حتى المرسلات',
    subtitleEn: '11 Surahs · Al-Mulk to Al-Mursalat',
    surahNumbers: Array.from({ length: 11 }, (_, idx) => 67 + idx),
  },
  {
    id: 'friday-essentials',
    titleAr: 'سور الجمعة والوقاية',
    titleEn: 'Friday & Daily Essentials',
    subtitleAr: 'الكهف، السجدة، يس، الرحمن، الملك، المعوذات',
    subtitleEn: 'Al-Kahf, As-Sajdah, Ya-Sin, Ar-Rahman, Al-Mulk & Mu’awwidhat',
    surahNumbers: [18, 32, 36, 55, 67, 112, 113, 114],
  },
];

export interface CachedAudioInventory {
  totalFiles: number;
  reciterFiles: number;
  cachedSurahsCountForReciter: number;
}

/**
 * Inspects browser CacheStorage to count cached recitation audio files without network calls.
 */
export async function getCachedAudioInventory(reciterKey?: string): Promise<CachedAudioInventory> {
  if (typeof window === 'undefined' || !('caches' in window)) {
    return { totalFiles: 0, reciterFiles: 0, cachedSurahsCountForReciter: 0 };
  }
  try {
    const cache = await caches.open(CACHE_NAME);
    const keys = await cache.keys();
    let reciterFiles = 0;
    const surahAyahCounts = new Map<number, number>();
    const reciterNeedle = reciterKey ? `/${reciterKey}/` : null;

    for (const req of keys) {
      const url = typeof req === 'string' ? req : req.url;
      if (reciterNeedle && url.includes(reciterNeedle)) {
        reciterFiles += 1;
        const match = /\/(\d{3})(\d{3})\.mp3(?:\?.*)?$/i.exec(url);
        if (match) {
          const surahNum = Number(match[1]);
          surahAyahCounts.set(surahNum, (surahAyahCounts.get(surahNum) || 0) + 1);
        }
      }
    }

    let cachedSurahsCountForReciter = 0;
    for (const [surahNum, count] of surahAyahCounts.entries()) {
      const meta = SURAHS_LIST[surahNum - 1];
      if (meta && count >= meta.numberOfAyahs) {
        cachedSurahsCountForReciter += 1;
      }
    }

    return {
      totalFiles: keys.length,
      reciterFiles,
      cachedSurahsCountForReciter,
    };
  } catch (err) {
    console.warn('Failed to inspect audio cache:', err);
    return { totalFiles: 0, reciterFiles: 0, cachedSurahsCountForReciter: 0 };
  }
}

/**
 * Checks if all verses of a Surah are cached offline for a specific reciter.
 */
export async function isSurahCached(
  reciterKey: string,
  surahNumber: number,
  totalAyahs: number
): Promise<boolean> {
  if (typeof window === 'undefined' || !('caches' in window) || totalAyahs <= 0) return false;
  try {
    const cache = await caches.open(CACHE_NAME);
    const checks = Array.from({ length: totalAyahs }, (_, idx) => {
      const url = getAyahAudioUrl(reciterKey, surahNumber, idx + 1);
      return cache.match(url);
    });
    const matches = await Promise.all(checks);
    return matches.every(Boolean);
  } catch (err) {
    console.warn('Failed to check audio cache:', err);
    return false;
  }
}

/**
 * Downloads and caches all verse audio files for a Surah and reciter into browser CacheStorage.
 */
export async function cacheSurahAudio(
  reciterKey: string,
  surahNumber: number,
  totalAyahs: number,
  onProgress?: (completed: number, total: number) => void,
  signal?: AbortSignal
): Promise<boolean> {
  if (typeof window === 'undefined' || !('caches' in window)) {
    throw new Error('متصفحك لا يدعم واجهة التخزين المؤقت دون اتصال (Cache API)');
  }

  const cache = await caches.open(CACHE_NAME);
  let completed = 0;
  let failedCount = 0;
  const CHUNK_SIZE = 4;

  for (let i = 1; i <= totalAyahs; i += CHUNK_SIZE) {
    if (signal?.aborted) {
      throw new DOMException('Aborted', 'AbortError');
    }
    const chunkAyahs: number[] = [];
    for (let j = i; j < i + CHUNK_SIZE && j <= totalAyahs; j++) {
      chunkAyahs.push(j);
    }

    await Promise.all(
      chunkAyahs.map(async (ayahNum) => {
        if (signal?.aborted) return;
        const url = getAyahAudioUrl(reciterKey, surahNumber, ayahNum);
        try {
          const existing = await cache.match(url);
          if (!existing) {
            const res = await fetch(url, { mode: 'cors', signal });
            if (res.ok) {
              await cache.put(url, res.clone());
            } else {
              failedCount++;
            }
          }
        } catch (fetchErr) {
          if ((fetchErr as { name?: string })?.name === 'AbortError') {
            throw fetchErr;
          }
          failedCount++;
          console.warn(`Failed to cache ayah ${ayahNum} of surah ${surahNumber}:`, fetchErr);
        } finally {
          completed++;
          onProgress?.(completed, totalAyahs);
        }
      })
    );
  }

  if (signal?.aborted) {
    throw new DOMException('Aborted', 'AbortError');
  }

  if (failedCount > 0) {
    throw new Error(`تعذر تحميل ${failedCount} آية. يرجى التحقق من اتصال الإنترنت والمحاولة مجدداً.`);
  }

  return true;
}

/**
 * Batch-downloads audio for a list of Surahs (e.g., Juz 'Amma) with aggregate progress & cancellation.
 */
export async function cacheSurahsAudioBatch(
  reciterKey: string,
  surahNumbers: number[],
  options?: {
    signal?: AbortSignal;
    onProgress?: (progress: {
      completedAyahs: number;
      totalAyahs: number;
      completedSurahs: number;
      totalSurahs: number;
      failedSurahs: number;
    }) => void;
  }
): Promise<{ completedSurahs: number; failedSurahs: number; aborted: boolean }> {
  const validSurahs = surahNumbers
    .map((num) => SURAHS_LIST[num - 1])
    .filter((m): m is NonNullable<typeof m> => Boolean(m));

  const totalAyahs = validSurahs.reduce((sum, m) => sum + m.numberOfAyahs, 0);
  const totalSurahs = validSurahs.length;
  let ayahsBeforeCurrentSurah = 0;
  let completedSurahs = 0;
  let failedSurahs = 0;

  for (const meta of validSurahs) {
    if (options?.signal?.aborted) {
      return { completedSurahs, failedSurahs, aborted: true };
    }
    try {
      await cacheSurahAudio(
        reciterKey,
        meta.number,
        meta.numberOfAyahs,
        (completedInSurah) => {
          options?.onProgress?.({
            completedAyahs: Math.min(totalAyahs, ayahsBeforeCurrentSurah + completedInSurah),
            totalAyahs,
            completedSurahs,
            totalSurahs,
            failedSurahs,
          });
        },
        options?.signal
      );
      completedSurahs += 1;
    } catch (err) {
      if ((err as { name?: string })?.name === 'AbortError' || options?.signal?.aborted) {
        return { completedSurahs, failedSurahs, aborted: true };
      }
      failedSurahs += 1;
    }
    ayahsBeforeCurrentSurah += meta.numberOfAyahs;
    options?.onProgress?.({
      completedAyahs: ayahsBeforeCurrentSurah,
      totalAyahs,
      completedSurahs,
      totalSurahs,
      failedSurahs,
    });
  }

  return { completedSurahs, failedSurahs, aborted: false };
}

/**
 * Removes cached audio for a specific surah and reciter to free space if requested.
 */
export async function clearSurahAudioCache(
  reciterKey: string,
  surahNumber: number,
  totalAyahs: number
): Promise<void> {
  if (typeof window === 'undefined' || !('caches' in window)) return;
  try {
    const cache = await caches.open(CACHE_NAME);
    for (let i = 1; i <= totalAyahs; i++) {
      const url = getAyahAudioUrl(reciterKey, surahNumber, i);
      await cache.delete(url);
    }
  } catch (err) {
    console.warn('Failed to clear surah audio cache:', err);
  }
}

/**
 * Clears all locally cached recitation audio across reciters to reclaim device storage.
 */
export async function clearAllCachedAudio(): Promise<boolean> {
  if (typeof window === 'undefined' || !('caches' in window)) return false;
  try {
    return await caches.delete(CACHE_NAME);
  } catch (err) {
    console.warn('Failed to clear all audio cache:', err);
    return false;
  }
}

/**
 * Attempts to retrieve a cached audio blob URL for zero-latency or offline playback.
 */
export async function getCachedAudioBlobUrl(url: string): Promise<string | null> {
  if (typeof window === 'undefined' || !('caches' in window)) return null;
  try {
    const cache = await caches.open(CACHE_NAME);
    const res = await cache.match(url);
    if (res) {
      const blob = await res.blob();
      return URL.createObjectURL(blob);
    }
  } catch (err) {
    console.warn('Error reading audio from cache:', err);
  }
  return null;
}

export interface AyahAudioTarget {
  surah: number;
  ayah: number;
}

function deduplicateAyahTargets(refs: AyahAudioTarget[]): AyahAudioTarget[] {
  const seen = new Set<string>();
  const out: AyahAudioTarget[] = [];
  for (const ref of refs) {
    if (!ref || !Number.isInteger(ref.surah) || !Number.isInteger(ref.ayah)) continue;
    const meta = SURAHS_LIST[ref.surah - 1];
    if (!meta || ref.ayah < 1 || ref.ayah > meta.numberOfAyahs) continue;
    const key = `${ref.surah}:${ref.ayah}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ surah: ref.surah, ayah: ref.ayah });
  }
  return out;
}

/**
 * Checks if all specified Ayah references are already stored in the offline audio cache.
 */
export async function areAyahRefsCached(
  reciterKey: string,
  refs: AyahAudioTarget[]
): Promise<boolean> {
  const targets = deduplicateAyahTargets(refs);
  if (typeof window === 'undefined' || !('caches' in window) || targets.length === 0) {
    return false;
  }
  try {
    const cache = await caches.open(CACHE_NAME);
    const matches = await Promise.all(
      targets.map((ref) => cache.match(getAyahAudioUrl(reciterKey, ref.surah, ref.ayah)))
    );
    return matches.every(Boolean);
  } catch (err) {
    console.warn('Failed to inspect targeted Ayah cache:', err);
    return false;
  }
}

/**
 * Downloads and caches an arbitrary list of Ayah audio clips (e.g. Ruqyah verses or Kids Wird).
 */
export async function cacheAyahRefsBatch(
  reciterKey: string,
  refs: AyahAudioTarget[],
  options?: {
    signal?: AbortSignal;
    onProgress?: (completed: number, total: number) => void;
  }
): Promise<{ total: number; cached: number; failed: number; aborted: boolean }> {
  const targets = deduplicateAyahTargets(refs);
  if (targets.length === 0) {
    return { total: 0, cached: 0, failed: 0, aborted: false };
  }
  if (typeof window === 'undefined' || !('caches' in window)) {
    throw new Error('متصفحك لا يدعم واجهة التخزين المؤقت دون اتصال (Cache API)');
  }

  const cache = await caches.open(CACHE_NAME);
  let completed = 0;
  let cached = 0;
  let failed = 0;
  const CHUNK_SIZE = 4;

  for (let i = 0; i < targets.length; i += CHUNK_SIZE) {
    if (options?.signal?.aborted) {
      return { total: targets.length, cached, failed, aborted: true };
    }
    const chunk = targets.slice(i, i + CHUNK_SIZE);
    await Promise.all(
      chunk.map(async (ref) => {
        if (options?.signal?.aborted) return;
        const url = getAyahAudioUrl(reciterKey, ref.surah, ref.ayah);
        try {
          const existing = await cache.match(url);
          if (existing) {
            cached += 1;
          } else {
            const res = await fetch(url, { mode: 'cors', signal: options?.signal });
            if (res.ok) {
              await cache.put(url, res.clone());
              cached += 1;
            } else {
              failed += 1;
            }
          }
        } catch (err) {
          if ((err as { name?: string })?.name === 'AbortError' || options?.signal?.aborted) {
            return;
          }
          failed += 1;
        } finally {
          completed += 1;
          options?.onProgress?.(completed, targets.length);
        }
      })
    );
  }

  if (options?.signal?.aborted) {
    return { total: targets.length, cached, failed, aborted: true };
  }

  return { total: targets.length, cached, failed, aborted: false };
}

