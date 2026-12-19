import type { ActiveView } from '../components/app/navigationTypes';
import type { AppLanguage } from './i18n';

export interface SeoMetadataDescriptor {
  title: string;
  description: string;
  canonicalUrl: string;
  ogImageUrl: string;
}

const VIEW_SEO_TITLES: Record<ActiveView, { ar: string; en: string; descAr: string; descEn: string }> = {
  mushaf: {
    ar: 'بيان — مصحف وقف بالرسم العثماني',
    en: "Bayan — Waqf Uthmani Mus'haf",
    descAr: 'مصحف رقمي وقفي مجاني بالرسم العثماني وألوان التجويد والتفسير الميسر والحفظ والختمات.',
    descEn: 'Free charitable Uthmani Quran reader with Tajweed highlighting, Tafsir, Hifz memorization, and Khatma tracking.',
  },
  memorization: {
    ar: 'حلقة الحفظ والتسميع الذكي | بيان',
    en: 'Smart Hifz & Memorization Studio | Bayan',
    descAr: 'تسميع ذكي، تكرار صوتي، وبطاقات مراجعة متباعدة لحفظ القرآن الكريم بإتقان.',
    descEn: 'Audio repetition loops, spaced repetition flashcards, and voice recitation check for Quran memorization.',
  },
  kids: {
    ar: 'تحفيظ الصغار التفاعلي | بيان',
    en: 'Kids Interactive Hifz Circle | Bayan',
    descAr: 'تلقين صوتي مبهج، نجوم ومكافآت، ومتابعة المشرفين لحفظ القرآن الكريم للأطفال.',
    descEn: 'Audio-guided Quran memorization circle with rewards and supervisor review for children.',
  },
  translations: {
    ar: 'ترجمات معاني القرآن الكريم | بيان',
    en: 'Quran Meanings & Translations | Bayan',
    descAr: 'تصفح وقارن ترجمات معاني القرآن الكريم بالسويدية والإنجليزية ولغات متعددة مع التلاوة.',
    descEn: 'Read and listen to Quran translations in Swedish, English, and more languages alongside the Arabic text.',
  },
  ruqyah: {
    ar: 'الرقية الشرعية والأذكار القرآنية | بيان',
    en: 'Quranic Ruqyah & Supplications | Bayan',
    descAr: 'آيات السكينة والحفظ والشفاء من القرآن الكريم بتلاوة هادئة وميسرة.',
    descEn: 'Authentic Quranic verses for tranquility, protection, and healing with calm recitation.',
  },
  mood: {
    ar: 'القرآن حياتي — آيات لقلبك | بيان',
    en: 'Quran & Mood Explorer | Bayan',
    descAr: 'استكشف آيات قرآنية تناسب حالتك الشعورية وخواطرك مع التدبر والمشاركة.',
    descEn: 'Discover Quranic verses matched to your emotional state with guided reflection.',
  },
  analytics: {
    ar: 'سجل الختمات والنسخ الاحتياطي | بيان',
    en: 'Reading Log & Cloud Backups | Bayan',
    descAr: 'إحصاءات الورد القرآني ومكتبة القراءة دون اتصال والمزامنة السحابية الآمنة.',
    descEn: 'Track Quran reading progress, offline cache readiness, and encrypted-transport cloud backups.',
  },
  khatma: {
    ar: 'الختمة الجماعية والورد اليومي | بيان',
    en: 'Collective Khatma & Daily Wird | Bayan',
    descAr: 'شارك في ختمات القرآن الجماعية أو نظّم وردك اليومي على ٣٠ جزءاً بسهولة.',
    descEn: 'Join collaborative 30-Juz Khatma rooms or plan your personal daily Quran Wird.',
  },
  tajweed: {
    ar: 'موسوعة التجويد التفاعلية | بيان',
    en: 'Interactive Tajweed Encyclopedia | Bayan',
    descAr: 'دليل مرئي ومسموع لأحكام التجويد ومخارج الحروف ومختبر التدريب العملي.',
    descEn: 'Visual and audio guide to Tajweed rules, Makharij atlas, and interactive practice.',
  },
  journal: {
    ar: 'مفكرتي القرآنية وعلامات الوقف | بيان',
    en: 'Tadabbur Journal & Bookmarks | Bayan',
    descAr: 'احفظ خواطرك التدبرية وعلامات الوقف المفضلة عبر سور القرآن الكريم.',
    descEn: 'Save your personal Quran reflections and reading bookmarks across devices.',
  },
};

export function buildSeoMetadataDescriptor(params: {
  activeView: ActiveView;
  lang: AppLanguage;
  origin: string;
  pathname?: string;
  surahName?: string | null;
  surahEnglishName?: string | null;
}): SeoMetadataDescriptor {
  const entry = VIEW_SEO_TITLES[params.activeView] || VIEW_SEO_TITLES.mushaf;
  const cleanOrigin = params.origin.replace(/\/+$/, '');
  const cleanPath = params.pathname || '/';

  let title = params.lang === 'en' ? entry.en : entry.ar;
  if (params.activeView === 'mushaf' && params.surahName) {
    title =
      params.lang === 'en' && params.surahEnglishName
        ? `Surah ${params.surahEnglishName} | ${entry.en}`
        : `سورة ${params.surahName} | ${entry.ar}`;
  }

  const description = params.lang === 'en' ? entry.descEn : entry.descAr;
  const canonicalUrl =
    params.activeView === 'mushaf'
      ? `${cleanOrigin}${cleanPath}`
      : `${cleanOrigin}${cleanPath}?tab=${encodeURIComponent(params.activeView)}`;

  return {
    title,
    description,
    canonicalUrl,
    ogImageUrl: `${cleanOrigin}/og-image.jpg`,
  };
}

function upsertMetaTag(attr: 'name' | 'property', key: string, content: string): void {
  if (typeof document === 'undefined' || !document.head) return;
  let el = document.head.querySelector(`meta[${attr}="${key}"]`);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function upsertCanonicalLink(href: string): void {
  if (typeof document === 'undefined' || !document.head) return;
  let el = document.head.querySelector('link[rel="canonical"]');
  if (!el) {
    el = document.createElement('link');
    el.setAttribute('rel', 'canonical');
    document.head.appendChild(el);
  }
  el.setAttribute('href', href);
}

export function syncDocumentSeoMetadata(params: {
  activeView: ActiveView;
  lang: AppLanguage;
  surahName?: string | null;
  surahEnglishName?: string | null;
}): SeoMetadataDescriptor | null {
  if (typeof window === 'undefined' || typeof document === 'undefined') return null;

  const descriptor = buildSeoMetadataDescriptor({
    activeView: params.activeView,
    lang: params.lang,
    origin: window.location.origin,
    pathname: window.location.pathname,
    surahName: params.surahName,
    surahEnglishName: params.surahEnglishName,
  });

  document.title = descriptor.title;
  upsertMetaTag('name', 'description', descriptor.description);
  upsertMetaTag('property', 'og:title', descriptor.title);
  upsertMetaTag('property', 'og:description', descriptor.description);
  upsertMetaTag('property', 'og:url', descriptor.canonicalUrl);
  upsertMetaTag('property', 'og:image', descriptor.ogImageUrl);
  upsertMetaTag('name', 'twitter:title', descriptor.title);
  upsertMetaTag('name', 'twitter:description', descriptor.description);
  upsertMetaTag('name', 'twitter:image', descriptor.ogImageUrl);
  upsertCanonicalLink(descriptor.canonicalUrl);

  return descriptor;
}
