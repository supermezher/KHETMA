import { describe, expect, it } from 'vitest';
import {
  buildCertificateShareText,
  computeCertificateSerial,
  formatCertificateDate,
  getCertificateDimensions,
  sanitizeCertificateFileName,
} from '../utils/kidsCertificateBuilder';

const resolveSurahName = (num: number) => {
  const map: Record<number, string> = {
    1: 'سورة الفاتحة',
    112: 'سورة الإخلاص',
    114: 'سورة الناس',
  };
  return map[num] || `سورة ${num}`;
};

describe('kidsCertificateBuilder', () => {
  it('returns landscape dimensions for certificate and portrait 4:5 for progress report', () => {
    expect(getCertificateDimensions('certificate')).toEqual({ width: 1200, height: 850 });
    expect(getCertificateDimensions('progress_report')).toEqual({ width: 1080, height: 1350 });
  });

  it('sanitizes unsafe characters in exported certificate file names', () => {
    expect(sanitizeCertificateFileName('Omar / Ali:*?"<>|', 'certificate')).toBe(
      'Bayan-Certificate-Omar-Ali.png'
    );
    expect(sanitizeCertificateFileName('   ', 'progress_report')).toBe(
      'Bayan-Progress-Report-champion.png'
    );
  });

  it('produces deterministic verification serial codes matching BYN-XXXX-XXXX format', () => {
    const a = computeCertificateSerial({
      childName: 'يوسف',
      stars: 24,
      masteredCount: 18,
      issueDateIso: '2026-12-18T12:00:00.000Z',
    });
    const b = computeCertificateSerial({
      childName: 'يوسف',
      stars: 24,
      masteredCount: 18,
      issueDateIso: '2026-12-18T12:00:00.000Z',
    });
    const c = computeCertificateSerial({
      childName: 'يوسف',
      stars: 25,
      masteredCount: 18,
      issueDateIso: '2026-12-18T12:00:00.000Z',
    });
    expect(a).toBe(b);
    expect(a).not.toBe(c);
    expect(a).toMatch(/^BYN-\d{4}-[0-9A-F]{4}$/);
  });

  it('formats dates cleanly and falls back safely for invalid dates', () => {
    expect(formatCertificateDate('2026-12-18T12:00:00.000Z', 'en')).toContain('2026');
    expect(formatCertificateDate('not-a-date', 'en').length).toBeGreaterThan(4);
  });

  it('builds Arabic certificate summary with completed surah and omits null accuracy', () => {
    const text = buildCertificateShareText(
      {
        childName: 'سارة',
        stars: 16,
        masteredCount: 11,
        completedSurahs: [1, 112],
        circleTitle: 'حلقة النور',
        submissionsCount: 4,
        approvedCount: 3,
        avgAutoAccuracyPercent: null,
      },
      {
        mode: 'certificate',
        featuredSurahNumber: 112,
        supervisorName: 'أ. فاطمة',
        customNote: 'بارك الله في همتك',
      },
      'ar',
      resolveSurahName,
      'https://bayan.app/?circle=ABC123'
    );

    expect(text).toContain('شهادة إتقان');
    expect(text).toContain('سارة');
    expect(text).toContain('سورة الإخلاص');
    expect(text).toContain('أ. فاطمة');
    expect(text).toContain('بارك الله في همتك');
    expect(text).not.toContain('null');
    expect(text).not.toContain('متوسط الدقة');
  });

  it('builds English parent progress report including accuracy when available', () => {
    const text = buildCertificateShareText(
      {
        childName: 'Adam',
        stars: 30,
        masteredCount: 22,
        completedSurahs: [112, 114],
        circleTitle: 'Al-Bayan Youth',
        submissionsCount: 6,
        approvedCount: 5,
        avgAutoAccuracyPercent: 94,
      },
      {
        mode: 'progress_report',
        supervisorName: 'Ustadh Karim',
      },
      'en',
      (n) => (n === 112 ? 'Surah Al-Ikhlas' : n === 114 ? 'Surah An-Nas' : `Surah ${n}`),
      'https://bayan.app'
    );

    expect(text).toContain('Weekly Progress Report');
    expect(text).toContain('Adam');
    expect(text).toContain('Al-Bayan Youth');
    expect(text).toContain('Approved Recitations: 5 of 6');
    expect(text).toContain('Avg Auto Accuracy: 94%');
    expect(text).toContain('Surah Al-Ikhlas, Surah An-Nas');
    expect(text).toContain('Ustadh Karim');
  });
});
