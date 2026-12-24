import { describe, expect, it } from 'vitest';
import {
  buildCircleInviteShareText,
  buildCircleInviteShareUrl,
  getInvitePosterDimensions,
  sanitizeInviteFileName,
} from '../utils/kidsCircleInviteBuilder';

describe('kidsCircleInviteBuilder', () => {
  it('returns portrait print-ready dimensions', () => {
    expect(getInvitePosterDimensions()).toEqual({ width: 1080, height: 1350 });
  });

  it('builds strictly public child join URLs without any secret keys', () => {
    const url = buildCircleInviteShareUrl('https://bayan.example.com/', '482910');
    expect(url).toBe('https://bayan.example.com/?tab=kids&circle=482910');
    expect(url).not.toContain('adminKey');

    const cleaned = buildCircleInviteShareUrl('https://bayan.example.com', '48-29-10');
    expect(cleaned).toBe('https://bayan.example.com/?tab=kids&circle=482910');

    const invalid = buildCircleInviteShareUrl('https://bayan.example.com', 'abc');
    expect(invalid).toBe('https://bayan.example.com');
  });

  it('generates Arabic and English WhatsApp invitation messages with public link', () => {
    const url = 'https://bayan.example.com/?tab=kids&circle=482910';
    const ar = buildCircleInviteShareText(
      {
        circleCode: '482910',
        circleTitle: 'حلقة النور',
        supervisorName: 'الأستاذ أحمد',
        scheduleNote: 'بعد صلاة العصر',
      },
      url,
      'ar'
    );
    expect(ar).toContain('حلقة النور');
    expect(ar).toContain('الأستاذ أحمد');
    expect(ar).toContain('بعد صلاة العصر');
    expect(ar).toContain('482910');
    expect(ar).toContain(url);
    expect(ar).not.toContain('adminKey');

    const en = buildCircleInviteShareText(
      {
        circleCode: '482910',
        circleTitle: 'Al-Noor Circle',
        supervisorName: 'Teacher Ahmad',
      },
      url,
      'en'
    );
    expect(en).toContain('Al-Noor Circle');
    expect(en).toContain('Teacher Ahmad');
    expect(en).toContain('482910');
    expect(en).toContain(url);
  });

  it('sanitizes invite poster file names safely', () => {
    expect(sanitizeInviteFileName('حلقة / النور:*?', '482910')).toBe(
      'Bayan-Circle-Invite-482910-حلقة-النور.png'
    );
    expect(sanitizeInviteFileName('', '482910')).toBe('Bayan-Circle-Invite-482910.png');
  });
});
