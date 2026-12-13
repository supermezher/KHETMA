import type { AppLanguage } from '../utils/i18n';
import type { RiwayahId } from './quranEditions';

export interface Reciter {
  id: string;
  name: string;
  englishName?: string;
  style: string;
  englishStyle?: string;
  country: string;
  englishCountry?: string;
  serverKey: string;
  riwayahId: 'hafs' | 'warsh';
  quranComRecitationId?: number;
}

export const RECITERS_LIST: Reciter[] = [
  {
    id: 'alafasy',
    name: 'مشاري راشد العفاسي',
    englishName: 'Mishary Rashid Alafasy',
    style: 'مرتل · حفص',
    englishStyle: 'Murattal · Hafs',
    country: 'الكويت',
    englishCountry: 'Kuwait',
    serverKey: 'Alafasy_128kbps',
    riwayahId: 'hafs',
    quranComRecitationId: 7,
  },
  {
    id: 'husary',
    name: 'محمود خليل الحصري (المعلم)',
    englishName: 'Mahmoud Khalil Al-Husary (Muallim)',
    style: 'مرتل تعليمي · حفص',
    englishStyle: 'Teaching · Hafs',
    country: 'مصر',
    englishCountry: 'Egypt',
    serverKey: 'Husary_128kbps',
    riwayahId: 'hafs',
    quranComRecitationId: 6,
  },
  {
    id: 'minshawi',
    name: 'محمد صديق المنشاوي',
    englishName: 'Muhammad Siddiq Al-Minshawi',
    style: 'مرتل · حفص',
    englishStyle: 'Murattal · Hafs',
    country: 'مصر',
    englishCountry: 'Egypt',
    serverKey: 'Minshawy_Murattal_128kbps',
    riwayahId: 'hafs',
    quranComRecitationId: 9,
  },
  {
    id: 'abdulbasit',
    name: 'عبد الباسط عبد الصمد',
    englishName: 'Abdul Basit Abdul Samad',
    style: 'مرتل · حفص',
    englishStyle: 'Murattal · Hafs',
    country: 'مصر',
    englishCountry: 'Egypt',
    serverKey: 'Abdul_Basit_Murattal_192kbps',
    riwayahId: 'hafs',
    quranComRecitationId: 2,
  },
  {
    id: 'sudais',
    name: 'عبد الرحمن السديس',
    englishName: 'Abdur-Rahman As-Sudais',
    style: 'مرتل · حفص',
    englishStyle: 'Murattal · Hafs',
    country: 'السعودية',
    englishCountry: 'Saudi Arabia',
    serverKey: 'Abdurrahmaan_As-Sudais_192kbps',
    riwayahId: 'hafs',
    quranComRecitationId: 3,
  },
  {
    id: 'shuraim',
    name: 'سعود الشريم',
    englishName: "Sa'ud Ash-Shuraim",
    style: 'مرتل · حفص',
    englishStyle: 'Murattal · Hafs',
    country: 'السعودية',
    englishCountry: 'Saudi Arabia',
    serverKey: 'Saood_ash-Shuraym_128kbps',
    riwayahId: 'hafs',
    quranComRecitationId: 10,
  },
  {
    id: 'ghamdi',
    name: 'سعد الغامدي',
    englishName: "Sa'd Al-Ghamdi",
    style: 'مرتل · حفص',
    englishStyle: 'Murattal · Hafs',
    country: 'السعودية',
    englishCountry: 'Saudi Arabia',
    serverKey: 'Ghamadi_40kbps',
    riwayahId: 'hafs',
  },
  {
    id: 'ajamy',
    name: 'أحمد بن علي العجمي',
    englishName: 'Ahmad bin Ali Al-Ajamy',
    style: 'مرتل · حفص',
    englishStyle: 'Murattal · Hafs',
    country: 'السعودية',
    englishCountry: 'Saudi Arabia',
    serverKey: 'Ahmed_ibn_Ali_al-Ajamy_128kbps_ketaballah.net',
    riwayahId: 'hafs',
  },
  {
    id: 'maher',
    name: 'ماهر المعيقلي',
    englishName: 'Maher Al-Muaiqly',
    style: 'مرتل · حفص',
    englishStyle: 'Murattal · Hafs',
    country: 'السعودية',
    englishCountry: 'Saudi Arabia',
    serverKey: 'MaherAlMuaiqly128kbps',
    riwayahId: 'hafs',
  },
  // Verified Warsh 'an Nafi' per-Ayah audio reciters
  {
    id: 'warsh-abdulbasit',
    name: 'عبد الباسط عبد الصمد (ورش)',
    englishName: 'Abdul Basit Abdul Samad (Warsh)',
    style: 'مرتل · ورش عن نافع',
    englishStyle: 'Murattal · Warsh',
    country: 'مصر',
    englishCountry: 'Egypt',
    serverKey: 'warsh/warsh_Abdul_Basit_128kbps',
    riwayahId: 'warsh',
  },
  {
    id: 'warsh-aldosary',
    name: 'إبراهيم الدوسري (ورش)',
    englishName: 'Ibrahim Al-Dosary (Warsh)',
    style: 'مرتل · ورش عن نافع',
    englishStyle: 'Murattal · Warsh',
    country: 'السعودية',
    englishCountry: 'Saudi Arabia',
    serverKey: 'warsh/warsh_ibrahim_aldosary_128kbps',
    riwayahId: 'warsh',
  },
  {
    id: 'warsh-yassin',
    name: 'ياسين الجزائري (ورش)',
    englishName: 'Yassin Al-Jazaery (Warsh)',
    style: 'مرتل · ورش عن نافع',
    englishStyle: 'Murattal · Warsh',
    country: 'الجزائر',
    englishCountry: 'Algeria',
    serverKey: 'warsh/warsh_yassin_al_jazaery_64kbps',
    riwayahId: 'warsh',
  },
];

export function getRecitersByRiwayah(riwayah: 'hafs' | 'warsh'): Reciter[] {
  return RECITERS_LIST.filter((r) => r.riwayahId === riwayah);
}

export function getDefaultReciterForRiwayah(riwayahId: RiwayahId): Reciter {
  if (riwayahId === 'warsh') {
    return RECITERS_LIST.find((r) => r.id === 'warsh-abdulbasit') || RECITERS_LIST[0];
  }
  return RECITERS_LIST[0];
}

export function getReciterDisplayName(reciter: Reciter, lang: AppLanguage): string {
  return lang === 'en' ? reciter.englishName || reciter.name : reciter.name;
}

export function getReciterDisplayStyle(reciter: Reciter, lang: AppLanguage): string {
  return lang === 'en' ? reciter.englishStyle || reciter.style : reciter.style;
}

export function getReciterDisplayCountry(reciter: Reciter, lang: AppLanguage): string {
  return lang === 'en' ? reciter.englishCountry || reciter.country : reciter.country;
}

export function getAyahAudioUrl(
  serverKey: string,
  surahNumber: number,
  ayahNumber: number
): string {
  const s = String(Math.max(1, Math.min(114, Math.floor(surahNumber)))).padStart(3, '0');
  const a = String(Math.max(1, Math.floor(ayahNumber))).padStart(3, '0');
  return `https://everyayah.com/data/${serverKey}/${s}${a}.mp3`;
}
