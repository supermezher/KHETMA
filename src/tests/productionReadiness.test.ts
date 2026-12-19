import fs from 'fs';
import http from 'http';
import os from 'os';
import path from 'path';
import { afterEach, describe, expect, it } from 'vitest';
import { createServerApp } from '../../server';
import { formatStructuredLog, sanitizeLogMeta } from '../server/logger';
import {
  clearCapturedClientErrors,
  getCapturedClientErrors,
  recordClientError,
} from '../utils/errorTelemetry';
import {
  ensureMushafFontLoaded,
  getOptionalMushafFontUrl,
  resetFontLoaderCacheForTests,
} from '../utils/fontLoader';
import { buildSeoMetadataDescriptor } from '../utils/seoMetadata';

const tempDirs: string[] = [];
const activeServers: http.Server[] = [];

async function startHealthTestServer(isProduction: boolean) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bayan-prod-test-'));
  tempDirs.push(dir);
  const app = createServerApp({
    khatmaDataDir: path.join(dir, 'khatma'),
    kidsCircleFilePath: path.join(dir, 'kids_circles.json'),
    isProduction,
  });
  const server = http.createServer(app);
  activeServers.push(server);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
  const address = server.address();
  const port = typeof address === 'object' && address ? address.port : 0;
  return `http://127.0.0.1:${port}`;
}

afterEach(async () => {
  clearCapturedClientErrors();
  resetFontLoaderCacheForTests();
  while (activeServers.length > 0) {
    const s = activeServers.pop();
    if (s) {
      await new Promise<void>((resolve) => s.close(() => resolve()));
    }
  }
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop();
    if (dir && fs.existsSync(dir)) {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  }
});

describe('Production hardening: health endpoint, CSP media origins & structured logging', () => {
  it('exposes GET /api/health with non-cacheable healthy status and zero secret leakage', async () => {
    const baseUrl = await startHealthTestServer(true);
    const res = await fetch(`${baseUrl}/api/health`);
    expect(res.status).toBe(200);
    expect(res.headers.get('cache-control')).toBe('no-store');
    const body = (await res.json()) as {
      ok: boolean;
      status: string;
      service: string;
      mode: string;
      uptimeSec: number;
      timestamp: string;
    };
    expect(body.ok).toBe(true);
    expect(body.status).toBe('healthy');
    expect(body.service).toBe('bayan-quran');
    expect(body.mode).toBe('production');
    expect(typeof body.uptimeSec).toBe('number');
    expect(Date.parse(body.timestamp)).not.toBeNaN();
  });

  it('allows https://audio.qurancdn.com in production CSP media-src and connect-src', async () => {
    const baseUrl = await startHealthTestServer(true);
    const res = await fetch(`${baseUrl}/api/health`);
    const csp = res.headers.get('content-security-policy') || '';
    const directives = csp.split(';').map((d) => d.trim());
    const mediaSrc = directives.find((d) => d.startsWith('media-src ')) || '';
    const connectSrc = directives.find((d) => d.startsWith('connect-src ')) || '';

    expect(mediaSrc).toContain('https://everyayah.com');
    expect(mediaSrc).toContain('https://audio.qurancdn.com');
    expect(connectSrc).toContain('https://audio.qurancdn.com');
  });

  it('redacts sensitive fields in structured JSON logs', () => {
    const clean = sanitizeLogMeta({
      roomId: 'public',
      adminKey: 'secret-123',
      kidToken: 'tok-xyz',
      audioDataUrl: 'data:audio/webm;base64,AAA',
      authorization: 'Bearer abc',
      status: 200,
    });
    expect(clean?.roomId).toBe('public');
    expect(clean?.status).toBe(200);
    expect(clean?.adminKey).toBe('[REDACTED]');
    expect(clean?.kidToken).toBe('[REDACTED]');
    expect(clean?.audioDataUrl).toBe('[REDACTED]');
    expect(clean?.authorization).toBe('[REDACTED]');

    const jsonLine = formatStructuredLog('warn', 'api.slow_request', { durationMs: 1850 });
    const parsed = JSON.parse(jsonLine) as { level: string; event: string; meta: { durationMs: number } };
    expect(parsed.level).toBe('warn');
    expect(parsed.event).toBe('api.slow_request');
    expect(parsed.meta.durationMs).toBe(1850);
  });
});

describe('Font lazy-loading, SEO metadata & silent client error telemetry', () => {
  it('resolves optional Mushaf Google Font URLs and idempotently injects link tags', () => {
    expect(getOptionalMushafFontUrl('amiri-quran')).toBeNull();
    expect(getOptionalMushafFontUrl('noto-naskh')).toBeNull();
    expect(getOptionalMushafFontUrl('scheherazade')).toContain('Scheherazade+New');
    expect(getOptionalMushafFontUrl('lateef')).toContain('Lateef');
    expect(getOptionalMushafFontUrl('harmattan')).toContain('Harmattan');

    // Mock minimal document.head in Node test environment
    const appended: Array<{ rel: string; href: string; fontAttr: string | null }> = [];
    const origDoc = globalThis.document;
    try {
      (globalThis as { document?: unknown }).document = {
        head: {
          querySelector: (selector: string) =>
            appended.find((el) => selector.includes(`"${el.fontAttr}"`)) || null,
          appendChild: (node: { rel: string; href: string; _fontAttr: string | null }) => {
            appended.push({ rel: node.rel, href: node.href, fontAttr: node._fontAttr });
          },
        },
        createElement: () => ({
          rel: '',
          href: '',
          _fontAttr: null as string | null,
          setAttribute(name: string, value: string) {
            if (name === 'data-bayan-font') this._fontAttr = value;
          },
        }),
      };

      expect(ensureMushafFontLoaded('amiri-quran')).toBe(false);
      expect(ensureMushafFontLoaded('scheherazade')).toBe(true);
      expect(ensureMushafFontLoaded('scheherazade')).toBe(false);
      expect(appended).toHaveLength(1);
      expect(appended[0].rel).toBe('stylesheet');
      expect(appended[0].fontAttr).toBe('scheherazade');
    } finally {
      (globalThis as { document?: unknown }).document = origDoc;
    }
  });

  it('builds localized SEO titles, canonical URLs, and absolute OG image URLs', () => {
    const arMushaf = buildSeoMetadataDescriptor({
      activeView: 'mushaf',
      lang: 'ar',
      origin: 'https://bayan.example.com/',
      pathname: '/',
      surahName: 'البقرة',
      surahEnglishName: 'Al-Baqara',
    });
    expect(arMushaf.title).toContain('سورة البقرة');
    expect(arMushaf.canonicalUrl).toBe('https://bayan.example.com/');
    expect(arMushaf.ogImageUrl).toBe('https://bayan.example.com/og-image.jpg');

    const enKhatma = buildSeoMetadataDescriptor({
      activeView: 'khatma',
      lang: 'en',
      origin: 'https://bayan.example.com',
      pathname: '/',
    });
    expect(enKhatma.title).toContain('Collective Khatma');
    expect(enKhatma.canonicalUrl).toBe('https://bayan.example.com/?tab=khatma');
  });

  it('caps silent client error ring buffer at 25 sanitized entries', () => {
    for (let i = 1; i <= 30; i++) {
      recordClientError('window-error', new Error(`Err-${i}`));
    }
    const entries = getCapturedClientErrors();
    expect(entries).toHaveLength(25);
    expect(entries[0].message).toBe('Err-6');
    expect(entries[24].message).toBe('Err-30');
  });
});
