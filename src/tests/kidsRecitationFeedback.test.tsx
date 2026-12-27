import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import {
  buildKidRecitationFeedback,
  resolveKidRecitationTier,
} from '../utils/kidsRecitationFeedback';
import {
  BUILTIN_FEEDBACK_CLIPS,
  FEEDBACK_VOICE_SLOTS,
  pickBuiltinFeedbackClipUrl,
} from '../utils/kidsFeedbackAudioStore';
import { KidsRecitationResultCard } from '../components/KidsRecitationResultCard';
import { KidsFeedbackVoiceStudio } from '../components/KidsFeedbackVoiceStudio';

describe('kidsRecitationFeedback helpers', () => {
  it('maps accuracy percentages into 3-star, 2-star, and 1-star tiers', () => {
    expect(resolveKidRecitationTier(100)).toBe('mastered');
    expect(resolveKidRecitationTier(85)).toBe('mastered');
    expect(resolveKidRecitationTier(84)).toBe('close');
    expect(resolveKidRecitationTier(50)).toBe('close');
    expect(resolveKidRecitationTier(49)).toBe('retry');
    expect(resolveKidRecitationTier(0)).toBe('retry');
  });

  it('builds localized visual feedback and clamps values', () => {
    const arMastered = buildKidRecitationFeedback(110, false);
    expect(arMastered.stars).toBe(3);
    expect(arMastered.clampedAccuracy).toBe(100);
    expect(arMastered.headline).toContain('بطل');

    const enClose = buildKidRecitationFeedback(65, true);
    expect(enClose.stars).toBe(2);
    expect(enClose.tier).toBe('close');
    expect(enClose.headline).toContain('close');

    const arRetry = buildKidRecitationFeedback(-10, false);
    expect(arRetry.stars).toBe(1);
    expect(arRetry.clampedAccuracy).toBe(0);
    expect(arRetry.tier).toBe('retry');
  });

  it('rotates built-in short Arabic clips cleanly without repetition', () => {
    expect(BUILTIN_FEEDBACK_CLIPS.ar.mastered.length).toBe(3);
    expect(BUILTIN_FEEDBACK_CLIPS.ar.close.length).toBe(2);
    expect(BUILTIN_FEEDBACK_CLIPS.ar.retry.length).toBe(1);
    expect(FEEDBACK_VOICE_SLOTS.map((s) => s.tier)).toEqual(['mastered', 'close', 'retry']);

    const first = pickBuiltinFeedbackClipUrl('mastered', 'ar');
    const second = pickBuiltinFeedbackClipUrl('mastered', 'ar');
    const third = pickBuiltinFeedbackClipUrl('mastered', 'ar');
    const fourth = pickBuiltinFeedbackClipUrl('mastered', 'ar');

    expect(first).toBe('/audio/kids-feedback/ar-mastered-1.wav');
    expect(second).toBe('/audio/kids-feedback/ar-mastered-2.wav');
    expect(third).toBe('/audio/kids-feedback/ar-mastered-3.wav');
    expect(fourth).toBe('/audio/kids-feedback/ar-mastered-1.wav');
  });
});

describe('KidsRecitationResultCard & KidsFeedbackVoiceStudio', () => {
  it('renders nothing when idle and no accuracy exists', () => {
    const html = renderToStaticMarkup(
      <KidsRecitationResultCard
        isEnglish={false}
        isChecking={false}
        isAnalyzing={false}
        isSpeechDetected={false}
        mediaStream={null}
        accuracyPercent={null}
        transcript=""
        onListenAyah={() => {}}
        onRetryCheck={() => {}}
      />
    );
    expect(html).toBe('');
  });

  it('renders visual stars with mute toggle and hides transcript/percentage by default', () => {
    const html = renderToStaticMarkup(
      <KidsRecitationResultCard
        isEnglish={false}
        isChecking={false}
        isAnalyzing={false}
        isSpeechDetected={false}
        mediaStream={null}
        accuracyPercent={68}
        transcript="قل هو الله"
        onListenAyah={() => {}}
        onRetryCheck={() => {}}
      />
    );

    expect(html).toContain('٢ من ٣ نجوم');
    expect(html).toContain('اسمع الآية');
    expect(html).toContain('جرّب مرة ثانية');
    expect(html).toContain('تفاصيل لولي الأمر');
    expect(html).toContain('كتم الصوت المختصر للنتيجة');
    expect(html).toContain('aria-expanded="false"');
    expect(html).not.toContain('قل هو الله');
    expect(html).not.toContain('نسبة التطابق');
  });

  it('renders KidsFeedbackVoiceStudio with all 3 custom recording slots in Arabic', () => {
    const html = renderToStaticMarkup(<KidsFeedbackVoiceStudio isEnglish={false} />);
    expect(html).toContain('أصوات نتيجة التسميع المختصرة');
    expect(html).toContain('قراءة صحيحة (٣ نجوم)');
    expect(html).toContain('قراءة متوسطة (نجمتان)');
    expect(html).toContain('تحتاج إعادة (نجمة واحدة)');
    expect(html).toContain('سجّل بصوتك');
    expect(html).toContain('مفعّل');
  });
});
