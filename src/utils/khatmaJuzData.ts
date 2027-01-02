import { PartClaim } from '../data/khatmaApiService';
import { AppLanguage } from './i18n';

export const DEFAULT_JUZ_SURAS: Record<number, string> = {
  1: 'من الفاتحة 1 إلى البقرة 141',
  2: 'من البقرة 142 إلى البقرة 252',
  3: 'من البقرة 253 إلى آل عمران 92',
  4: 'من آل عمران 93 إلى النساء 23',
  5: 'من النساء 24 إلى النساء 147',
  6: 'من النساء 148 إلى المائدة 81',
  7: 'من المائدة 82 إلى الأنعام 110',
  8: 'من الأنعام 111 إلى الأعراف 87',
  9: 'من الأعراف 88 إلى الأنفال 40',
  10: 'من الأنفال 41 إلى التوبة 92',
  11: 'من التوبة 93 إلى هود 5',
  12: 'من هود 6 إلى يوسف 52',
  13: 'من يوسف 53 إلى إبراهيم 52',
  14: 'من الحجر 1 إلى النحل 128',
  15: 'من الإسراء 1 إلى الكهف 74',
  16: 'من الكهف 75 إلى طه 135',
  17: 'من الأنبياء 1 إلى الحج 78',
  18: 'من المؤمنون 1 إلى الفرقان 20',
  19: 'من الفرقان 21 إلى النمل 55',
  20: 'من النمل 56 إلى العنكبوت 45',
  21: 'من العنكبوت 46 إلى الأحزاب 30',
  22: 'من الأحزاب 31 إلى يس 27',
  23: 'من يس 28 إلى الزمر 31',
  24: 'من الزمر 32 إلى فصلت 46',
  25: 'من فصلت 47 إلى الجاثية 37',
  26: 'من الأحقاف 1 إلى الذاريات 30',
  27: 'من الذاريات 31 إلى الحديد 29',
  28: 'من المجادلة 1 إلى التحريم 12',
  29: 'من الملك 1 إلى المرسلات 50',
  30: 'من النبأ 1 إلى الناس 6 (جزء عم)',
};

export const DEFAULT_JUZ_SURAS_EN: Record<number, string> = {
  1: 'Al-Fatihah 1 – Al-Baqarah 141',
  2: 'Al-Baqarah 142 – Al-Baqarah 252',
  3: 'Al-Baqarah 253 – Aal-Imran 92',
  4: 'Aal-Imran 93 – An-Nisa 23',
  5: 'An-Nisa 24 – An-Nisa 147',
  6: "An-Nisa 148 – Al-Ma'idah 81",
  7: "Al-Ma'idah 82 – Al-An'am 110",
  8: "Al-An'am 111 – Al-A'raf 87",
  9: "Al-A'raf 88 – Al-Anfal 40",
  10: 'Al-Anfal 41 – At-Tawbah 92',
  11: 'At-Tawbah 93 – Hud 5',
  12: 'Hud 6 – Yusuf 52',
  13: 'Yusuf 53 – Ibrahim 52',
  14: 'Al-Hijr 1 – An-Nahl 128',
  15: 'Al-Isra 1 – Al-Kahf 74',
  16: 'Al-Kahf 75 – Ta-Ha 135',
  17: 'Al-Anbiya 1 – Al-Hajj 78',
  18: "Al-Mu'minun 1 – Al-Furqan 20",
  19: 'Al-Furqan 21 – An-Naml 55',
  20: 'An-Naml 56 – Al-Ankabut 45',
  21: 'Al-Ankabut 46 – Al-Ahzab 30',
  22: 'Al-Ahzab 31 – Ya-Sin 27',
  23: 'Ya-Sin 28 – Az-Zumar 31',
  24: 'Az-Zumar 32 – Fussilat 46',
  25: 'Fussilat 47 – Al-Jathiyah 37',
  26: 'Al-Ahqaf 1 – Adh-Dhariyat 30',
  27: 'Adh-Dhariyat 31 – Al-Hadid 29',
  28: 'Al-Mujadila 1 – At-Tahrim 12',
  29: 'Al-Mulk 1 – Al-Mursalat 50',
  30: "An-Naba' 1 – An-Nas 6 (Juz 'Amma)",
};

export function formatRelativeTime(dateStr?: string, lang: AppLanguage = 'ar'): string {
  if (!dateStr) return '';
  const date = new Date(dateStr);
  if (isNaN(date.getTime())) return dateStr;
  const diffMinutes = Math.floor((Date.now() - date.getTime()) / (1000 * 60));
  const diffHours = Math.floor(diffMinutes / 60);
  const diffDays = Math.floor(diffHours / 24);

  if (lang === 'en') {
    if (diffMinutes < 1) return 'Just now';
    if (diffMinutes < 60) return `${diffMinutes}m ago`;
    if (diffHours < 24) return `${diffHours}h ago`;
    if (diffDays === 1) return 'Yesterday';
    return `${diffDays}d ago`;
  }

  if (diffMinutes < 1) return 'الآن';
  if (diffMinutes < 60) return `منذ ${diffMinutes} د`;
  if (diffHours < 24) return `منذ ${diffHours} س`;
  if (diffDays === 1) return 'أمس';
  if (diffDays === 2) return 'منذ يومين';
  if (diffDays <= 10) return `منذ ${diffDays} أيام`;
  return `منذ ${diffDays} يوم`;
}

export function extractAdminKeyInput(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  try {
    if (trimmed.includes('adminKey=')) {
      const url = new URL(
        trimmed.startsWith('http') ? trimmed : `https://bayan.app/${trimmed.replace(/^\/+/, '')}`
      );
      const fromQuery = url.searchParams.get('adminKey');
      if (fromQuery) return fromQuery.trim();
    }
  } catch {
    // fallback to raw token
  }
  return trimmed;
}

export function generateInitialParts(): PartClaim[] {
  return Array.from({ length: 30 }, (_, i) => {
    const num = i + 1;
    return {
      juzNumber: num,
      juzName: `الجزء ${num}`,
      claimedBy: null,
      claimedAt: undefined,
      isCompleted: false,
      surahsCovered: DEFAULT_JUZ_SURAS[num],
    };
  });
}

export async function copyKhatmaText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // fallback
  }
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.focus();
    ta.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(ta);
    return ok;
  } catch {
    return false;
  }
}
