export type KidRecitationTier = 'mastered' | 'close' | 'retry';

export interface KidRecitationFeedback {
  tier: KidRecitationTier;
  stars: 1 | 2 | 3;
  clampedAccuracy: number;
  headline: string;
  hint: string;
}

export function resolveKidRecitationTier(accuracyPercent: number): KidRecitationTier {
  const safe = Number.isFinite(accuracyPercent) ? accuracyPercent : 0;
  if (safe >= 85) return 'mastered';
  if (safe >= 50) return 'close';
  return 'retry';
}

export function buildKidRecitationFeedback(
  accuracyPercent: number,
  isEnglish: boolean
): KidRecitationFeedback {
  const clamped = Math.max(
    0,
    Math.min(100, Math.round(Number.isFinite(accuracyPercent) ? accuracyPercent : 0))
  );
  const tier = resolveKidRecitationTier(clamped);

  if (tier === 'mastered') {
    return {
      tier,
      stars: 3,
      clampedAccuracy: clamped,
      headline: isEnglish ? 'MashaAllah, champion!' : 'ما شاء الله يا بطل!',
      hint: isEnglish ? 'You earned 3 bright stars.' : 'حصلت على ٣ نجوم ذهبية!',
    };
  }

  if (tier === 'close') {
    return {
      tier,
      stars: 2,
      clampedAccuracy: clamped,
      headline: isEnglish ? 'So close! Great try' : 'اقتربت كثيراً يا بطل!',
      hint: isEnglish ? 'Listen once and try again for 3 stars.' : 'اسمع الآية مرة ثم جرّب لتنال ٣ نجوم.',
    };
  }

  return {
    tier,
    stars: 1,
    clampedAccuracy: clamped,
    headline: isEnglish ? 'Let us listen together' : 'هيا نسمعها معاً ثم نجرب',
    hint: isEnglish ? 'Tap Listen, then repeat calmly.' : 'اضغط «اسمع الآية» ثم رددها بهدوء.',
  };
}
