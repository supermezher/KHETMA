import express from 'express';
import { createServer as createViteServer } from 'vite';
import path from 'path';
import { fileURLToPath } from 'url';
import {
  createKhatmaDatabase,
  DEFAULT_ROOM_ID,
  isValidJuzNumber,
  generateCapabilitySecret,
  hashSecret,
  verifySecretHash,
  SecretRateLimiter,
  normalizeRoomId,
  sanitizePartsForClient,
} from './src/server/khatmaStore';
import {
  createKidsCircleDatabase,
  normalizeCircleCode,
  sanitizeMemberForClient,
} from './src/server/kidsCircleStore';
import { verifySignedKidsAudioToken } from './src/server/kidsAudioStore';
import {
  createKidsPushStore,
  type PushSendAdapter,
} from './src/server/kidsPushStore';
import { SURAHS_LIST } from './src/data/quranMetadata';
import {
  TranscribeAudioResult,
  transcribeQuranRecitationAudio,
} from './src/server/recitationTranscribe';
import { evaluateKidSubmissionAudio } from './src/server/submissionEvaluator';
import { logServerEvent } from './src/server/logger';

function getSurahArabicLabel(surahNumber: number): string {
  const meta = SURAHS_LIST.find((s) => s.number === surahNumber);
  return meta ? `سورة ${meta.name}` : `سورة ${surahNumber}`;
}

function getClientIp(req: express.Request): string {
  return req.ip || req.socket?.remoteAddress || '127.0.0.1';
}

function resolveRoomId(req: express.Request): string | null {
  const raw = (req.body && req.body.roomId) ?? req.query.roomId ?? DEFAULT_ROOM_ID;
  return normalizeRoomId(raw);
}

function getCliArg(flag: string): string | undefined {
  const idx = process.argv.indexOf(flag);
  if (idx !== -1 && idx + 1 < process.argv.length) {
    return process.argv[idx + 1];
  }
  const eqArg = process.argv.find((a) => a.startsWith(`${flag}=`));
  if (eqArg) {
    return eqArg.slice(flag.length + 1);
  }
  return undefined;
}

export const jsonErrorHandler: express.ErrorRequestHandler = (err, _req, res, next) => {
  if (res.headersSent) return next(err);
  const status = Number(err?.status || err?.statusCode || 500);
  const isParseError = err?.type === 'entity.parse.failed' || (err instanceof SyntaxError && status === 400);
  const isTooLarge = err?.type === 'entity.too.large' || status === 413;
  const known = isParseError || isTooLarge || status === 400;
  const httpStatus = isTooLarge ? 413 : isParseError || status === 400 ? 400 : 500;
  if (!known) {
    logServerEvent('error', 'http.unhandled_error', {
      status: httpStatus,
      message: err instanceof Error ? err.message : String(err),
    });
  }
  res.status(httpStatus).json({
    success: false,
    error: isTooLarge
      ? 'حجم الطلب أكبر من المسموح'
      : isParseError || httpStatus === 400
      ? 'صيغة الطلب غير صالحة'
      : 'حدث خطأ داخلي في الخادم',
  });
};

export interface CreateServerAppOptions {
  khatmaDataDir?: string;
  kidsCircleFilePath?: string;
  isProduction?: boolean;
  mountErrorHandler?: boolean;
  transcribeAudio?: (params: {
    audioBase64: unknown;
    mimeType: unknown;
  }) => Promise<TranscribeAudioResult>;
  pushSendAdapter?: PushSendAdapter;
}

export function createServerApp(options: CreateServerAppOptions = {}) {
  const app = express();
  const isProduction = options.isProduction ?? process.env.NODE_ENV === 'production';
  const transcribeHandler = options.transcribeAudio ?? transcribeQuranRecitationAudio;

  const khatmaDb = createKhatmaDatabase(options.khatmaDataDir);
  const kidsCircleDb = createKidsCircleDatabase(options.kidsCircleFilePath);
  const pushDataDir = options.kidsCircleFilePath
    ? path.dirname(path.resolve(options.kidsCircleFilePath))
    : options.khatmaDataDir
    ? path.resolve(options.khatmaDataDir)
    : undefined;
  const kidsPushStore = createKidsPushStore(pushDataDir, {
    sendAdapter: options.pushSendAdapter,
  });
  const adminRateLimiter = new SecretRateLimiter(5, 5 * 60 * 1000);
  const roomCreateRateLimiter = new SecretRateLimiter(6, 60 * 60 * 1000);
  const claimLimiter = new SecretRateLimiter(10, 10 * 60 * 1000);
  const kidsCircleAdminLimiter = new SecretRateLimiter(6, 5 * 60 * 1000);
  const kidsCircleCreateLimiter = new SecretRateLimiter(8, 60 * 60 * 1000);
  const kidsJoinLimiter = new SecretRateLimiter(10, 60 * 60 * 1000);
  const kidsPreviewLimiter = new SecretRateLimiter(30, 60 * 1000);
  const kidsPushLimiter = new SecretRateLimiter(15, 5 * 60 * 1000);
  const reciteTranscribeLimiter = new SecretRateLimiter(24, 5 * 60 * 1000);

  app.disable('x-powered-by');
  app.set('trust proxy', 1);
  const json64kb = express.json({ limit: '64kb' });
  const json2mb = express.json({ limit: '2mb' });
  app.use((req, res, next) => {
    if (
      req.path.startsWith('/api/kids-circle') ||
      req.path === '/api/recitation/transcribe'
    ) {
      return json2mb(req, res, next);
    }
    return json64kb(req, res, next);
  });

  // Baseline Security Headers (+ strict CSP in production)
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'SAMEORIGIN');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(self), geolocation=()');
    if (isProduction) {
      res.setHeader(
        'Content-Security-Policy',
        [
          "default-src 'self'",
          "script-src 'self' https://apis.google.com",
          "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
          "font-src 'self' https://fonts.gstatic.com data:",
          "img-src 'self' data: blob: https://*.googleusercontent.com",
          "media-src 'self' blob: data: https://everyayah.com https://audio.qurancdn.com https://firebasestorage.googleapis.com https://*.firebasestorage.app",
          "connect-src 'self' https://api.alquran.cloud https://api.quran.com https://everyayah.com https://audio.qurancdn.com https://raw.githubusercontent.com https://firestore.googleapis.com https://firebasestorage.googleapis.com https://*.firebasestorage.app https://identitytoolkit.googleapis.com https://securetoken.googleapis.com https://*.googleapis.com",
          "frame-src 'self' https://famous-operative-5drm3.firebaseapp.com https://accounts.google.com",
          "worker-src 'self' blob:",
          "manifest-src 'self'",
          "object-src 'none'",
          "base-uri 'self'",
          "form-action 'self'",
          "frame-ancestors 'self'",
        ].join('; ')
      );
    }
    next();
  });

  // Structured API error/latency logging without leaking tokens or payloads
  app.use('/api', (req, res, next) => {
    const startedAt = Date.now();
    res.on('finish', () => {
      const durationMs = Date.now() - startedAt;
      if (res.statusCode >= 500) {
        logServerEvent('error', 'api.server_error', {
          method: req.method,
          path: req.path,
          status: res.statusCode,
          durationMs,
        });
      } else if (durationMs >= 1500) {
        logServerEvent('warn', 'api.slow_request', {
          method: req.method,
          path: req.path,
          status: res.statusCode,
          durationMs,
        });
      }
    });
    next();
  });

  // Never expose server code, .env, or persistent khatma database files
  app.use((req, res, next) => {
    const normalizedPath = path.posix.normalize('/' + req.path).toLowerCase();
    if (
      normalizedPath === '/data' ||
      normalizedPath.startsWith('/data/') ||
      normalizedPath.startsWith('/.env') ||
      normalizedPath === '/server.ts' ||
      normalizedPath === '/src/server' ||
      normalizedPath.startsWith('/src/server/')
    ) {
      return res.status(403).json({ success: false, error: 'غير مصرح بالوصول' });
    }
    next();
  });

  // ---------------------------------------------------------------------------
  // HEALTH & READINESS ENDPOINT
  // ---------------------------------------------------------------------------
  app.get('/api/health', (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.json({
      ok: true,
      status: 'healthy',
      service: 'bayan-quran',
      mode: isProduction ? 'production' : 'development',
      uptimeSec: Math.round(process.uptime()),
      timestamp: new Date().toISOString(),
    });
  });

  // ---------------------------------------------------------------------------
  // API ROUTES FOR MULTI-ROOM COLLECTIVE KHATMA (CAPABILITY TOKEN SECURITY)
  // ---------------------------------------------------------------------------

  // 0. List ONLY public room summaries (private rooms are strictly unlisted)
  app.get('/api/khatma/rooms', (_req, res) => {
    res.json({
      success: true,
      rooms: khatmaDb.listPublicRoomSummaries(),
    });
  });

  // 0b. Create a new unlisted private/shared Khatma room (issues 128-bit secret adminKey once)
  app.post('/api/khatma/rooms', (req, res) => {
    const clientIp = getClientIp(req);
    const rateKey = `create:${clientIp}`;
    const limitCheck = roomCreateRateLimiter.check(rateKey);
    if (!limitCheck.allowed) {
      return res.status(429).json({
        success: false,
        error: `تم تجاوز حد إنشاء الغرف مؤقتاً. يرجى المحاولة بعد ${limitCheck.retryAfterSec} ثانية`,
      });
    }

    const { requestedSlug, dedicationTitle, creatorName, deadlineDays, adminSecret } = req.body || {};
    const result = khatmaDb.createRoom({
      requestedSlug,
      dedicationTitle,
      creatorName,
      deadlineDays,
      adminSecret,
    });

    if (!result.ok) {
      return res.status(result.status).json({ success: false, error: result.error });
    }

    roomCreateRateLimiter.recordAttempt(rateKey);
    const { room, adminKey } = result;
    return res.status(201).json({
      success: true,
      roomId: room.roomId,
      isPublic: room.isPublic,
      dedicationTitle: room.dedicationTitle,
      creatorName: room.creatorName,
      deadlineDays: room.deadlineDays,
      parts: sanitizePartsForClient(room.parts),
      updatedAt: room.updatedAt,
      adminKey, // Returned ONCE upon creation so creator saves/shares the secret supervisor link
    });
  });

  // 0c. Restore an unlisted Khatma room from user's verified cloud snapshot (only if absent on server)
  app.post('/api/khatma/rooms/restore', (req, res) => {
    const clientIp = getClientIp(req);
    const rateKey = `create:${clientIp}`;
    const limitCheck = roomCreateRateLimiter.check(rateKey);
    if (!limitCheck.allowed) {
      return res.status(429).json({
        success: false,
        error: `تم تجاوز حد استعادة الغرف مؤقتاً. يرجى المحاولة بعد ${limitCheck.retryAfterSec} ثانية`,
      });
    }

    const { roomId, dedicationTitle, creatorName, deadlineDays, parts } = req.body || {};
    const result = khatmaDb.restoreRoomFromSnapshot({
      roomId,
      dedicationTitle,
      creatorName,
      deadlineDays,
      parts,
    });
    if (!result.ok) {
      return res.status(result.status).json({ success: false, error: result.error });
    }

    roomCreateRateLimiter.recordAttempt(rateKey);
    const { room, adminKey } = result;
    return res.status(201).json({
      success: true,
      roomId: room.roomId,
      isPublic: room.isPublic,
      dedicationTitle: room.dedicationTitle,
      creatorName: room.creatorName,
      deadlineDays: room.deadlineDays,
      parts: sanitizePartsForClient(room.parts),
      updatedAt: room.updatedAt,
      adminKey,
    });
  });

  // 1. Get Live Khatma State for a Room
  app.get('/api/khatma', (req, res) => {
    const roomId = resolveRoomId(req);
    if (!roomId) {
      return res.status(400).json({ success: false, error: 'معرف الغرفة غير صالح' });
    }
    const room = khatmaDb.getRoom(roomId);
    if (!room) {
      return res.status(404).json({ success: false, error: 'لم يتم العثور على الختمة المطلوبة' });
    }

    return res.json({
      success: true,
      roomId: room.roomId,
      isPublic: room.isPublic,
      dedicationTitle: room.dedicationTitle,
      creatorName: room.creatorName,
      deadlineDays: room.deadlineDays,
      parts: sanitizePartsForClient(room.parts),
      updatedAt: room.updatedAt,
    });
  });

  // 2. Claim a Juz (Issues a per-claim 128-bit secret claimToken once)
  app.post('/api/khatma/claim', (req, res) => {
    const roomId = resolveRoomId(req);
    if (!roomId) {
      return res.status(400).json({ success: false, error: 'معرف الغرفة غير صالح' });
    }
    const room = khatmaDb.getRoom(roomId);
    if (!room) {
      return res.status(404).json({ success: false, error: 'الختمة غير موجودة' });
    }

    const claimRateKey = `claim:${getClientIp(req)}:${room.roomId}`;
    const claimLimit = claimLimiter.check(claimRateKey);
    if (!claimLimit.allowed) {
      return res.status(429).json({
        success: false,
        error: `تم تجاوز حد محاولات الحجز مؤقتاً. يرجى المحاولة بعد ${claimLimit.retryAfterSec} ثانية`,
      });
    }
    claimLimiter.recordAttempt(claimRateKey);

    const { juzNumber, name } = req.body || {};
    if (!isValidJuzNumber(juzNumber)) {
      return res.status(400).json({ success: false, error: 'رقم الجزء غير صالح' });
    }
    const rawName = typeof name === 'string' ? name.trim() : '';
    const trimmedName = rawName.slice(0, 60) || 'قارئ محب للخير';

    const part = room.parts.find((p) => p.juzNumber === juzNumber);
    if (!part) {
      return res.status(404).json({ success: false, error: 'الجزء غير موجود' });
    }

    if (part.claimedBy !== null) {
      return res.status(409).json({
        success: false,
        error: `عذراً، تم حجز الجزء ${juzNumber} بالفعل باسم (${part.claimedBy})`,
        parts: sanitizePartsForClient(room.parts),
      });
    }

    const claimToken = generateCapabilitySecret(16);
    part.claimedBy = trimmedName;
    part.claimedAt = new Date().toISOString();
    part.isCompleted = false;
    part.claimTokenHash = hashSecret(claimToken);

    khatmaDb.saveRoom(room);
    const clientParts = sanitizePartsForClient(room.parts);
    return res.json({
      success: true,
      parts: clientParts,
      claimedPart: clientParts.find((p) => p.juzNumber === juzNumber),
      claimToken, // Returned once to the claimer's browser
    });
  });

  // 3. Toggle Part Completion (Requires matching claimToken OR room adminKey)
  app.post('/api/khatma/complete', (req, res) => {
    const roomId = resolveRoomId(req);
    if (!roomId) {
      return res.status(400).json({ success: false, error: 'معرف الغرفة غير صالح' });
    }
    const room = khatmaDb.getRoom(roomId);
    if (!room) {
      return res.status(404).json({ success: false, error: 'الختمة غير موجودة' });
    }

    const { juzNumber, claimToken, adminKey } = req.body || {};
    if (!isValidJuzNumber(juzNumber)) {
      return res.status(400).json({ success: false, error: 'رقم الجزء غير صالح' });
    }
    const part = room.parts.find((p) => p.juzNumber === juzNumber);
    if (!part) {
      return res.status(404).json({ success: false, error: 'الجزء غير موجود' });
    }
    if (part.claimedBy === null) {
      return res.status(400).json({
        success: false,
        error: 'لا يمكن إتمام جزء شاغر قبل حجزه',
        parts: sanitizePartsForClient(room.parts),
      });
    }

    const isClaimOwner = verifySecretHash(claimToken, part.claimTokenHash);
    const isAdmin = verifySecretHash(adminKey, room.adminKeyHash);
    if (!isClaimOwner && !isAdmin) {
      return res.status(403).json({
        success: false,
        error: 'غير مصرح: يمكن لصاحب الحجز (من المتصفح الذي حجز منه) أو مشرف الغرفة فقط تعديل حالة الإتمام',
        parts: sanitizePartsForClient(room.parts),
      });
    }

    part.isCompleted = !part.isCompleted;
    khatmaDb.saveRoom(room);
    const clientParts = sanitizePartsForClient(room.parts);
    return res.json({
      success: true,
      parts: clientParts,
      updatedPart: clientParts.find((p) => p.juzNumber === juzNumber),
    });
  });

  // 4. Release a Part (Requires matching claimToken OR room adminKey)
  app.post('/api/khatma/release', (req, res) => {
    const roomId = resolveRoomId(req);
    if (!roomId) {
      return res.status(400).json({ success: false, error: 'معرف الغرفة غير صالح' });
    }
    const room = khatmaDb.getRoom(roomId);
    if (!room) {
      return res.status(404).json({ success: false, error: 'الختمة غير موجودة' });
    }

    const { juzNumber, claimToken, adminKey } = req.body || {};
    if (!isValidJuzNumber(juzNumber)) {
      return res.status(400).json({ success: false, error: 'رقم الجزء غير صالح' });
    }
    const part = room.parts.find((p) => p.juzNumber === juzNumber);
    if (!part) {
      return res.status(404).json({ success: false, error: 'الجزء غير موجود' });
    }

    const isClaimOwner = verifySecretHash(claimToken, part.claimTokenHash);
    const isAdmin = verifySecretHash(adminKey, room.adminKeyHash);
    if (!isClaimOwner && !isAdmin) {
      return res.status(403).json({
        success: false,
        error: 'غير مصرح: تفريغ الجزء متاح فقط لصاحب الحجز من متصفحه أو لمشرف الغرفة',
        parts: sanitizePartsForClient(room.parts),
      });
    }

    part.claimedBy = null;
    part.claimedAt = undefined;
    part.isCompleted = false;
    part.claimTokenHash = undefined;

    khatmaDb.saveRoom(room);
    return res.json({ success: true, parts: sanitizePartsForClient(room.parts) });
  });

  // 5. Verify Room Supervisor Secret Key (Rate-Limited per real IP + room)
  app.post('/api/khatma/verify-admin', (req, res) => {
    const roomId = resolveRoomId(req);
    if (!roomId) {
      return res.status(400).json({ success: false, error: 'معرف الغرفة غير صالح' });
    }
    const room = khatmaDb.getRoom(roomId);
    if (!room) {
      return res.status(404).json({ success: false, error: 'الختمة غير موجودة' });
    }

    const { adminKey } = req.body || {};
    if (typeof adminKey !== 'string' || !adminKey.trim()) {
      return res.status(400).json({ success: false, error: 'مفتاح المشرف السري مطلوب' });
    }

    const rateKey = `${getClientIp(req)}:${room.roomId}`;
    const limitCheck = adminRateLimiter.check(rateKey);
    if (!limitCheck.allowed) {
      return res.status(429).json({
        success: false,
        verified: false,
        error: `تم تجاوز عدد المحاولات المسموح بها. يرجى الانتظار ${limitCheck.retryAfterSec} ثانية`,
      });
    }

    if (verifySecretHash(adminKey, room.adminKeyHash)) {
      adminRateLimiter.reset(rateKey);
      return res.json({ success: true, verified: true });
    }

    adminRateLimiter.recordFailure(rateKey);
    return res.status(401).json({ success: false, verified: false, error: 'مفتاح المشرف السري غير صحيح' });
  });

  // 6. Rotate Supervisor Secret Key (Generates a fresh 128-bit cryptographic secret key)
  app.post('/api/khatma/rotate-admin-key', (req, res) => {
    const roomId = resolveRoomId(req);
    if (!roomId) {
      return res.status(400).json({ success: false, error: 'معرف الغرفة غير صالح' });
    }
    const room = khatmaDb.getRoom(roomId);
    if (!room) {
      return res.status(404).json({ success: false, error: 'الختمة غير موجودة' });
    }

    const { currentAdminKey } = req.body || {};
    const rateKey = `${getClientIp(req)}:${room.roomId}`;
    const limitCheck = adminRateLimiter.check(rateKey);
    if (!limitCheck.allowed) {
      return res.status(429).json({
        success: false,
        error: `تم تجاوز عدد المحاولات المسموح بها. يرجى الانتظار ${limitCheck.retryAfterSec} ثانية`,
      });
    }

    if (!verifySecretHash(currentAdminKey, room.adminKeyHash)) {
      adminRateLimiter.recordFailure(rateKey);
      return res.status(401).json({ success: false, error: 'مفتاح المشرف الحالي غير صحيح' });
    }

    adminRateLimiter.reset(rateKey);
    const nextAdminKey = generateCapabilitySecret(16);
    room.adminKeyHash = hashSecret(nextAdminKey);
    khatmaDb.saveRoom(room);
    return res.json({
      success: true,
      adminKey: nextAdminKey,
      message: 'تم تدوير مفتاح المشرف السري بنجاح؛ يُرجى حفظ الرابط الجديد',
    });
  });

  // 7. Administrative Action (Guarded by Rate-Limited 128-bit Secret Key Verification)
  app.post('/api/khatma/admin-action', (req, res) => {
    const roomId = resolveRoomId(req);
    if (!roomId) {
      return res.status(400).json({ success: false, error: 'معرف الغرفة غير صالح' });
    }
    const room = khatmaDb.getRoom(roomId);
    if (!room) {
      return res.status(404).json({ success: false, error: 'الختمة غير موجودة' });
    }

    const { adminKey, action, targetJuz, newName, dedicationTitle, creatorName, deadlineDays } = req.body || {};
    const rateKey = `${getClientIp(req)}:${room.roomId}`;
    const limitCheck = adminRateLimiter.check(rateKey);
    if (!limitCheck.allowed) {
      return res.status(429).json({
        success: false,
        error: `تم تجاوز عدد المحاولات المسموح بها. يرجى الانتظار ${limitCheck.retryAfterSec} ثانية`,
      });
    }

    if (!verifySecretHash(adminKey, room.adminKeyHash)) {
      adminRateLimiter.recordFailure(rateKey);
      return res.status(403).json({ success: false, error: 'غير مصرح: مفتاح المشرف غير صحيح' });
    }
    adminRateLimiter.reset(rateKey);

    if (action === 'reset-all') {
      room.parts = room.parts.map((p) => ({
        ...p,
        claimedBy: null,
        claimedAt: undefined,
        isCompleted: false,
        claimTokenHash: undefined,
      }));
      khatmaDb.saveRoom(room);
      return res.json({
        success: true,
        parts: sanitizePartsForClient(room.parts),
        message: 'تمت إعادة ضبط الختمة وبدء دورة جديدة',
      });
    }

    if (action === 'release-part') {
      if (!isValidJuzNumber(targetJuz)) {
        return res.status(400).json({ success: false, error: 'رقم الجزء غير صالح' });
      }
      const part = room.parts.find((p) => p.juzNumber === targetJuz);
      if (!part) {
        return res.status(404).json({ success: false, error: 'الجزء غير موجود' });
      }
      part.claimedBy = null;
      part.claimedAt = undefined;
      part.isCompleted = false;
      part.claimTokenHash = undefined;
      khatmaDb.saveRoom(room);
      return res.json({ success: true, parts: sanitizePartsForClient(room.parts) });
    }

    if (action === 'edit-name') {
      if (!isValidJuzNumber(targetJuz) || typeof newName !== 'string' || !newName.trim()) {
        return res.status(400).json({ success: false, error: 'بيانات تعديل الاسم غير صالحة' });
      }
      const part = room.parts.find((p) => p.juzNumber === targetJuz);
      if (!part) {
        return res.status(404).json({ success: false, error: 'الجزء غير موجود' });
      }
      part.claimedBy = newName.trim().slice(0, 60);
      khatmaDb.saveRoom(room);
      return res.json({ success: true, parts: sanitizePartsForClient(room.parts) });
    }

    if (action === 'update-dedication') {
      if (typeof dedicationTitle === 'string' && dedicationTitle.trim()) {
        room.dedicationTitle = dedicationTitle.trim().slice(0, 160);
      }
      if (typeof creatorName === 'string' && creatorName.trim()) {
        room.creatorName = creatorName.trim().slice(0, 80);
      }
      if (deadlineDays !== undefined) {
        const parsedDays = Number(deadlineDays);
        if (Number.isFinite(parsedDays) && parsedDays >= 1 && parsedDays <= 365) {
          room.deadlineDays = Math.round(parsedDays);
        }
      }
      khatmaDb.saveRoom(room);
      return res.json({
        success: true,
        dedicationTitle: room.dedicationTitle,
        creatorName: room.creatorName,
        deadlineDays: room.deadlineDays,
      });
    }

    if (action === 'delete-room') {
      if (room.isPublic || room.roomId === DEFAULT_ROOM_ID) {
        return res.status(400).json({ success: false, error: 'لا يمكن حذف الختمة العامة' });
      }
      khatmaDb.deletePrivateRoom(room.roomId);
      return res.json({ success: true, deleted: true });
    }

    return res.status(400).json({ success: false, error: 'إجراء غير معروف' });
  });

  // ---------------------------------------------------------------------------
  // API ROUTES FOR KIDS HIFZ CIRCLES (REMOTE LINKING & ASYNC VOICE INBOX)
  // ---------------------------------------------------------------------------

  // 1. Create a Kids Hifz Circle (returns 6-digit circleCode & 128-bit adminKey once)
  app.post('/api/kids-circle/create', (req, res) => {
    const clientIp = getClientIp(req);
    const rateKey = `kids-create:${clientIp}`;
    const limitCheck = kidsCircleCreateLimiter.check(rateKey);
    if (!limitCheck.allowed) {
      return res.status(429).json({
        success: false,
        error: `تم تجاوز حد إنشاء حلقات الأطفال مؤقتاً. يرجى المحاولة بعد ${limitCheck.retryAfterSec} ثانية`,
      });
    }

    const { title, supervisorName } = req.body || {};
    const result = kidsCircleDb.createCircle({ title, supervisorName });
    if (!result.ok) {
      return res.status(result.status).json({ success: false, error: result.error });
    }

    kidsCircleCreateLimiter.recordAttempt(rateKey);
    const { circle, adminKey } = result;
    return res.status(201).json({
      success: true,
      circleCode: circle.circleCode,
      title: circle.title,
      supervisorName: circle.supervisorName,
      adminKey,
      kids: [],
      submissions: [],
      updatedAt: circle.updatedAt,
    });
  });

  // 1b. Restore a Kids Hifz Circle from user's verified cloud snapshot (only if absent on server)
  app.post('/api/kids-circle/restore', (req, res) => {
    const clientIp = getClientIp(req);
    const rateKey = `kids-create:${clientIp}`;
    const limitCheck = kidsCircleCreateLimiter.check(rateKey);
    if (!limitCheck.allowed) {
      return res.status(429).json({
        success: false,
        error: `تم تجاوز حد استعادة الحلقات مؤقتاً. يرجى المحاولة بعد ${limitCheck.retryAfterSec} ثانية`,
      });
    }

    const { circleCode, title, supervisorName, kids, submissions } = req.body || {};
    const result = kidsCircleDb.restoreCircleFromSnapshot({
      circleCode,
      title,
      supervisorName,
      kids,
      submissions,
    });
    if (!result.ok) {
      return res.status(result.status).json({ success: false, error: result.error });
    }

    kidsCircleCreateLimiter.recordAttempt(rateKey);
    const { circle, adminKey } = result;
    return res.status(201).json({
      success: true,
      circleCode: circle.circleCode,
      title: circle.title,
      supervisorName: circle.supervisorName,
      adminKey,
      kids: circle.kids.map(sanitizeMemberForClient),
      submissions: kidsCircleDb.decorateSubmissionsForClient(
        circle.circleCode,
        circle.submissions
      ),
      updatedAt: circle.updatedAt,
    });
  });

  // 2. Fetch Circle State (Admin sees all kids + voice inbox; authenticated kid sees own profile + own clips)
  app.get('/api/kids-circle/:code', (req, res) => {
    const code = normalizeCircleCode(req.params.code);
    if (!code) {
      return res.status(400).json({ success: false, error: 'كود الحلقة يجب أن يتكون من ٦ أرقام' });
    }

    const adminKey = req.get('x-admin-key');
    const kidToken = req.get('x-kid-token');
    const kidId = typeof req.query.kidId === 'string' ? req.query.kidId : '';

    if (!adminKey && !(kidId && kidToken)) {
      const previewKey = `kids-preview:${getClientIp(req)}`;
      const previewLimit = kidsPreviewLimiter.check(previewKey);
      if (!previewLimit.allowed) {
        return res.status(429).json({
          success: false,
          error: `تم تجاوز حد المعاينة المسموح به. يرجى المحاولة بعد ${previewLimit.retryAfterSec} ثانية`,
        });
      }
      kidsPreviewLimiter.recordAttempt(previewKey);
    }

    const circle = kidsCircleDb.getCircle(code);
    if (!circle) {
      return res.status(404).json({ success: false, error: 'لم يتم العثور على حلقة بهذا الكود' });
    }

    if (adminKey) {
      const rateKey = `kids-get-admin:${getClientIp(req)}:${circle.circleCode}`;
      const limitCheck = kidsCircleAdminLimiter.check(rateKey);
      if (!limitCheck.allowed) {
        return res.status(429).json({
          success: false,
          error: `تم تجاوز عدد المحاولات المسموح بها. يرجى الانتظار ${limitCheck.retryAfterSec} ثانية`,
        });
      }
      if (verifySecretHash(adminKey, circle.adminKeyHash)) {
        kidsCircleAdminLimiter.reset(rateKey);
        return res.json({
          success: true,
          role: 'admin',
          circleCode: circle.circleCode,
          title: circle.title,
          supervisorName: circle.supervisorName,
          kidsCount: circle.kids.length,
          kids: circle.kids.map(sanitizeMemberForClient),
          submissions: kidsCircleDb.decorateSubmissionsForClient(
            circle.circleCode,
            circle.submissions
          ),
          updatedAt: circle.updatedAt,
        });
      }
      kidsCircleAdminLimiter.recordFailure(rateKey);
      return res.status(403).json({ success: false, error: 'مفتاح المشرف غير صحيح' });
    }

    if (kidId && kidToken) {
      const member = circle.kids.find((k) => k.kidId === kidId);
      if (!member || !verifySecretHash(kidToken, member.kidTokenHash)) {
        return res.status(403).json({ success: false, error: 'تعذر التحقق من جلسة الطفل في الحلقة' });
      }
      const mySubmissions = kidsCircleDb.decorateSubmissionsForClient(
        circle.circleCode,
        circle.submissions.filter((s) => s.kidId === member.kidId)
      );
      return res.json({
        success: true,
        role: 'kid',
        circleCode: circle.circleCode,
        title: circle.title,
        supervisorName: circle.supervisorName,
        kidsCount: circle.kids.length,
        member: sanitizeMemberForClient(member),
        submissions: mySubmissions,
        updatedAt: circle.updatedAt,
      });
    }

    return res.json({
      success: true,
      role: 'preview',
      circleCode: circle.circleCode,
      title: circle.title,
      supervisorName: circle.supervisorName,
      kidsCount: circle.kids.length,
      updatedAt: circle.updatedAt,
    });
  });

  // 2b. Stream Persistent Binary Voice Clip (Signed capability URL, Admin Key, or Owner Kid Token)
  app.get('/api/kids-circle/:code/audio/:audioId', (req, res) => {
    const code = normalizeCircleCode(req.params.code);
    const audioId = typeof req.params.audioId === 'string' ? req.params.audioId : '';
    if (!code || !/^[a-zA-Z0-9_-]{8,64}$/.test(audioId)) {
      return res.status(400).json({ success: false, error: 'معرف الصوت أو الحلقة غير صالح' });
    }

    const circle = kidsCircleDb.getCircle(code);
    if (!circle) {
      return res.status(404).json({ success: false, error: 'الحلقة غير موجودة' });
    }

    const hasSignedCap = verifySignedKidsAudioToken(
      code,
      audioId,
      req.query.exp,
      req.query.sig
    );
    const adminKey = req.get('x-admin-key');
    const isAdminAuthorized = Boolean(adminKey && verifySecretHash(adminKey, circle.adminKeyHash));

    const kidToken = req.get('x-kid-token');
    const kidId = typeof req.query.kidId === 'string' ? req.query.kidId : req.get('x-kid-id') || '';
    const kidMember = kidId ? circle.kids.find((k) => k.kidId === kidId) : undefined;
    const isKidAuthorized = Boolean(
      kidMember &&
        kidToken &&
        verifySecretHash(kidToken, kidMember.kidTokenHash) &&
        kidsCircleDb.isAudioIdOwnedByKid(code, audioId, kidMember.kidId)
    );

    if (!hasSignedCap && !isAdminAuthorized && !isKidAuthorized) {
      return res.status(403).json({ success: false, error: 'غير مصرح بالوصول إلى هذا التسجيل الصوتي' });
    }

    const media = kidsCircleDb.readAudioBufferForCircle(code, audioId);
    if (!media) {
      return res.status(404).json({ success: false, error: 'ملف التسجيل الصوتي غير موجود' });
    }

    res.setHeader('Content-Type', media.mimeType);
    res.setHeader('Content-Disposition', 'inline');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Accept-Ranges', 'bytes');
    res.setHeader('Cache-Control', 'private, max-age=3600');

    const rangeHeader = req.get('range');
    if (rangeHeader && /^bytes=\d*-\d*$/.test(rangeHeader)) {
      const [startRaw, endRaw] = rangeHeader.replace(/^bytes=/, '').split('-');
      const total = media.buffer.length;
      const start = startRaw ? parseInt(startRaw, 10) : 0;
      const end = endRaw ? Math.min(total - 1, parseInt(endRaw, 10)) : total - 1;
      if (Number.isFinite(start) && Number.isFinite(end) && start >= 0 && start <= end && start < total) {
        const chunk = media.buffer.subarray(start, end + 1);
        res.status(206);
        res.setHeader('Content-Range', `bytes ${start}-${end}/${total}`);
        res.setHeader('Content-Length', String(chunk.length));
        return res.send(chunk);
      }
      return res.status(416).setHeader('Content-Range', `bytes */${total}`).end();
    }

    res.setHeader('Content-Length', String(media.buffer.length));
    return res.status(200).send(media.buffer);
  });

  // 3. Join a Circle as a Child (receives kidId & 128-bit kidToken once)
  app.post('/api/kids-circle/:code/join', (req, res) => {
    const code = normalizeCircleCode(req.params.code);
    if (!code) {
      return res.status(400).json({ success: false, error: 'كود الحلقة يجب أن يتكون من ٦ أرقام' });
    }

    const joinRateKey = `join:${getClientIp(req)}:${code}`;
    const joinLimit = kidsJoinLimiter.check(joinRateKey);
    if (!joinLimit.allowed) {
      return res.status(429).json({
        success: false,
        error: `تم تجاوز حد محاولات الانضمام للحلقة مؤقتاً. يرجى المحاولة بعد ${joinLimit.retryAfterSec} ثانية`,
      });
    }
    kidsJoinLimiter.recordAttempt(joinRateKey);

    const { name, avatarId, initialWird } = req.body || {};
    const result = kidsCircleDb.joinCircle(code, { name, avatarId, initialWird });
    if (!result.ok) {
      return res.status(result.status).json({ success: false, error: result.error });
    }
    return res.status(201).json({
      success: true,
      circleCode: result.circle.circleCode,
      title: result.circle.title,
      supervisorName: result.circle.supervisorName,
      member: result.member,
      kidToken: result.kidToken,
      updatedAt: result.circle.updatedAt,
    });
  });

  // 4. Verify Circle Supervisor Admin Key
  app.post('/api/kids-circle/:code/verify-admin', (req, res) => {
    const code = normalizeCircleCode(req.params.code);
    if (!code) {
      return res.status(400).json({ success: false, error: 'كود الحلقة غير صالح' });
    }
    const circle = kidsCircleDb.getCircle(code);
    if (!circle) {
      return res.status(404).json({ success: false, error: 'الحلقة غير موجودة' });
    }
    const adminKey = req.body?.adminKey ?? req.get('x-admin-key');
    if (typeof adminKey !== 'string' || !adminKey.trim()) {
      return res.status(400).json({ success: false, error: 'مفتاح المشرف مطلوب' });
    }

    const rateKey = `kids-verify:${getClientIp(req)}:${circle.circleCode}`;
    const limitCheck = kidsCircleAdminLimiter.check(rateKey);
    if (!limitCheck.allowed) {
      return res.status(429).json({
        success: false,
        verified: false,
        error: `تم تجاوز عدد المحاولات المسموح بها. يرجى الانتظار ${limitCheck.retryAfterSec} ثانية`,
      });
    }

    if (kidsCircleDb.verifyAdmin(circle.circleCode, adminKey)) {
      kidsCircleAdminLimiter.reset(rateKey);
      return res.json({
        success: true,
        verified: true,
        circleCode: circle.circleCode,
        title: circle.title,
        supervisorName: circle.supervisorName,
      });
    }

    kidsCircleAdminLimiter.recordFailure(rateKey);
    return res.status(401).json({ success: false, verified: false, error: 'مفتاح المشرف غير صحيح' });
  });

  // 5. Update Kid Daily Wird Remotely (Supervisor Admin Key Required)
  app.post('/api/kids-circle/:code/wird', (req, res) => {
    const code = normalizeCircleCode(req.params.code);
    if (!code) {
      return res.status(400).json({ success: false, error: 'كود الحلقة غير صالح' });
    }
    const { kidId, wird } = req.body || {};
    const adminKey = req.body?.adminKey ?? req.get('x-admin-key');
    if (typeof kidId !== 'string' || !kidId.trim()) {
      return res.status(400).json({ success: false, error: 'معرف الطفل مطلوب' });
    }

    const rateKey = `kids-wird:${getClientIp(req)}:${code}`;
    const limitCheck = kidsCircleAdminLimiter.check(rateKey);
    if (!limitCheck.allowed) {
      return res.status(429).json({
        success: false,
        error: `تم تجاوز عدد المحاولات المسموح بها. يرجى الانتظار ${limitCheck.retryAfterSec} ثانية`,
      });
    }

    const result = kidsCircleDb.updateKidWird(code, adminKey, kidId, wird || {});
    if (!result.ok) {
      if (result.status === 403) kidsCircleAdminLimiter.recordFailure(rateKey);
      return res.status(result.status).json({ success: false, error: result.error });
    }
    kidsCircleAdminLimiter.reset(rateKey);
    const assigned = result.member.dailyWird;
    void kidsPushStore
      .notifyTarget(
        code,
        { role: 'kid', kidId: result.member.kidId },
        {
          title: 'ورد جديد لك في بيان',
          body: `تم تحديث وردك اليومي إلى ${getSurahArabicLabel(assigned.surahNumber)} (الآيات ${assigned.startAyah}–${assigned.endAyah})`,
          url: `/?tab=kids&circle=${code}`,
          tag: `bayan-wird-${code}`,
        }
      )
      .catch(() => {});
    return res.json({ success: true, member: result.member });
  });

  // 6. Sync Kid Progress (Kid Token or Admin Key Required)
  app.post('/api/kids-circle/:code/progress', (req, res) => {
    const code = normalizeCircleCode(req.params.code);
    if (!code) {
      return res.status(400).json({ success: false, error: 'كود الحلقة غير صالح' });
    }
    const { kidId, stars, masteredAyahKeys, completedSurahs, ayahRepeatCounts } = req.body || {};
    const kidToken = req.body?.kidToken ?? req.get('x-kid-token');
    const adminKey = req.body?.adminKey ?? req.get('x-admin-key');

    if (typeof kidId !== 'string' || !kidId.trim()) {
      return res.status(400).json({ success: false, error: 'معرف الطفل مطلوب' });
    }

    const result = kidsCircleDb.syncKidProgress(
      code,
      kidId,
      { kidToken, adminKey },
      { stars, masteredAyahKeys, completedSurahs, ayahRepeatCounts }
    );
    if (!result.ok) {
      return res.status(result.status).json({ success: false, error: result.error });
    }
    return res.json({ success: true, member: result.member });
  });

  // 7. Submit Async Child Voice Recitation (Kid Token Required + Automatic Evaluation)
  app.post('/api/kids-circle/:code/submissions', async (req, res) => {
    const code = normalizeCircleCode(req.params.code);
    if (!code) {
      return res.status(400).json({ success: false, error: 'كود الحلقة غير صالح' });
    }
    const {
      kidId,
      surahNumber,
      ayahNumber,
      endAyahNumber,
      expectedAyahText,
      audioDataUrl,
      mimeType,
      durationSec,
    } = req.body || {};
    const kidToken = req.body?.kidToken ?? req.get('x-kid-token');

    if (typeof kidId !== 'string' || !kidId.trim()) {
      return res.status(400).json({ success: false, error: 'معرف الطفل مطلوب' });
    }

    const result = kidsCircleDb.addVoiceSubmission(code, kidId, kidToken, {
      surahNumber,
      ayahNumber,
      endAyahNumber,
      expectedAyahText,
      audioDataUrl,
      mimeType,
      durationSec,
    });
    if (!result.ok) {
      return res.status(result.status).json({ success: false, error: result.error });
    }

    let finalSubmission = result.submission;
    if (finalSubmission.expectedAyahText) {
      const rateKey = `recite-transcribe:${getClientIp(req)}`;
      const limitCheck = reciteTranscribeLimiter.check(rateKey);
      if (limitCheck.allowed) {
        reciteTranscribeLimiter.recordAttempt(rateKey);
        const audioDataUrlForEval =
          kidsCircleDb.readSubmissionAudioDataUrl(code, finalSubmission.id) || '';
        const autoEval = await evaluateKidSubmissionAudio({
          audioDataUrl: audioDataUrlForEval,
          mimeType: finalSubmission.mimeType,
          expectedAyahText: finalSubmission.expectedAyahText,
          transcribeAudio: transcribeHandler,
        });
        finalSubmission =
          kidsCircleDb.setSubmissionAutoEvaluation(code, finalSubmission.id, autoEval) ||
          finalSubmission;
      }
    }

    const circleForPush = kidsCircleDb.getCircle(code);
    const ayahLabel = finalSubmission.endAyahNumber && finalSubmission.endAyahNumber > finalSubmission.ayahNumber
      ? `الآيات ${finalSubmission.ayahNumber}–${finalSubmission.endAyahNumber}`
      : `الآية ${finalSubmission.ayahNumber}`;
    void kidsPushStore
      .notifyTarget(
        code,
        { role: 'supervisor' },
        {
          title: circleForPush ? `تسميع جديد في ${circleForPush.title}` : 'تسميع جديد في الحلقة',
          body: `أرسل ${finalSubmission.kidName} تسجيلاً صوتياً (${getSurahArabicLabel(finalSubmission.surahNumber)} · ${ayahLabel})`,
          url: `/?tab=kids&circle=${code}`,
          tag: `bayan-sub-${code}`,
        }
      )
      .catch(() => {});

    return res.status(201).json({ success: true, submission: finalSubmission });
  });

  // 7b. Trigger/Re-run Automatic Evaluation on a Child Submission (Supervisor Admin Key Required)
  app.post('/api/kids-circle/:code/submissions/:subId/evaluate', async (req, res) => {
    const code = normalizeCircleCode(req.params.code);
    if (!code) {
      return res.status(400).json({ success: false, error: 'كود الحلقة غير صالح' });
    }
    const subId = req.params.subId;
    const adminKey = req.body?.adminKey ?? req.get('x-admin-key');
    const expectedAyahTextInput =
      typeof req.body?.expectedAyahText === 'string' ? req.body.expectedAyahText.trim().slice(0, 1500) : '';

    const rateKey = `kids-eval:${getClientIp(req)}:${code}`;
    const limitCheck = kidsCircleAdminLimiter.check(rateKey);
    if (!limitCheck.allowed) {
      return res.status(429).json({
        success: false,
        error: `تم تجاوز عدد المحاولات المسموح بها. يرجى الانتظار ${limitCheck.retryAfterSec} ثانية`,
      });
    }

    const circle = kidsCircleDb.getCircle(code);
    if (!circle) {
      return res.status(404).json({ success: false, error: 'الحلقة غير موجودة' });
    }
    if (!kidsCircleDb.verifyAdmin(code, adminKey)) {
      kidsCircleAdminLimiter.recordFailure(rateKey);
      return res.status(403).json({ success: false, error: 'غير مصرح: مفتاح المشرف غير صحيح' });
    }
    kidsCircleAdminLimiter.reset(rateKey);

    const sub = circle.submissions.find((s) => s.id === subId);
    if (!sub) {
      return res.status(404).json({ success: false, error: 'التسجيل المطلوب غير موجود' });
    }

    const ayahTextToMatch = expectedAyahTextInput || sub.expectedAyahText || '';
    const audioDataUrlForEval = kidsCircleDb.readSubmissionAudioDataUrl(code, sub.id) || '';
    const autoEval = await evaluateKidSubmissionAudio({
      audioDataUrl: audioDataUrlForEval,
      mimeType: sub.mimeType,
      expectedAyahText: ayahTextToMatch,
      transcribeAudio: transcribeHandler,
    });
    const updated =
      kidsCircleDb.setSubmissionAutoEvaluation(code, sub.id, autoEval) ||
      kidsCircleDb.decorateSubmissionForClient(code, sub);
    return res.json({ success: true, submission: updated });
  });

  // 7c. Attach Durable Cloud Audio URLs to a Submission (Supervisor Admin Key Required)
  app.patch('/api/kids-circle/:code/submissions/:subId/media', (req, res) => {
    const code = normalizeCircleCode(req.params.code);
    if (!code) {
      return res.status(400).json({ success: false, error: 'كود الحلقة غير صالح' });
    }
    const subId = req.params.subId;
    const { cloudAudioUrl, supervisorCloudAudioUrl } = req.body || {};
    const adminKey = req.body?.adminKey ?? req.get('x-admin-key');

    const rateKey = `kids-media:${getClientIp(req)}:${code}`;
    const limitCheck = kidsCircleAdminLimiter.check(rateKey);
    if (!limitCheck.allowed) {
      return res.status(429).json({
        success: false,
        error: `تم تجاوز عدد المحاولات المسموح بها. يرجى الانتظار ${limitCheck.retryAfterSec} ثانية`,
      });
    }

    const result = kidsCircleDb.attachSubmissionMediaUrls(code, adminKey, subId, {
      cloudAudioUrl,
      supervisorCloudAudioUrl,
    });
    if (!result.ok) {
      if (result.status === 403) kidsCircleAdminLimiter.recordFailure(rateKey);
      return res.status(result.status).json({ success: false, error: result.error });
    }
    kidsCircleAdminLimiter.reset(rateKey);
    return res.json({ success: true, submission: result.submission });
  });

  // 8. Review Voice Submission (Supervisor Admin Key Required)
  app.post('/api/kids-circle/:code/submissions/:subId/review', (req, res) => {
    const code = normalizeCircleCode(req.params.code);
    if (!code) {
      return res.status(400).json({ success: false, error: 'كود الحلقة غير صالح' });
    }
    const subId = req.params.subId;
    const { decision, feedbackText, supervisorAudioDataUrl } = req.body || {};
    const adminKey = req.body?.adminKey ?? req.get('x-admin-key');

    const rateKey = `kids-review:${getClientIp(req)}:${code}`;
    const limitCheck = kidsCircleAdminLimiter.check(rateKey);
    if (!limitCheck.allowed) {
      return res.status(429).json({
        success: false,
        error: `تم تجاوز عدد المحاولات المسموح بها. يرجى الانتظار ${limitCheck.retryAfterSec} ثانية`,
      });
    }

    const result = kidsCircleDb.reviewSubmission(code, adminKey, subId, {
      decision: decision === 'approved' ? 'approved' : 'retry',
      feedbackText,
      supervisorAudioDataUrl,
    });
    if (!result.ok) {
      if (result.status === 403) kidsCircleAdminLimiter.recordFailure(rateKey);
      return res.status(result.status).json({ success: false, error: result.error });
    }
    kidsCircleAdminLimiter.reset(rateKey);
    const isApproved = decision === 'approved';
    const cleanNote =
      typeof feedbackText === 'string' && feedbackText.trim()
        ? feedbackText.trim().slice(0, 120)
        : '';
    void kidsPushStore
      .notifyTarget(
        code,
        { role: 'kid', kidId: result.submission.kidId },
        {
          title: isApproved ? 'أحسنت! تم اعتماد تلاوتك' : 'ملاحظة لطيفة من المشرف',
          body: isApproved
            ? cleanNote || `تم اعتماد تلاوتك في ${getSurahArabicLabel(result.submission.surahNumber)} وإضافة النجوم!`
            : cleanNote || `يمكنك إعادة تسميع ${getSurahArabicLabel(result.submission.surahNumber)} بهدوء.`,
          url: `/?tab=kids&circle=${code}`,
          tag: `bayan-review-${code}`,
        }
      )
      .catch(() => {});
    return res.json({
      success: true,
      submission: result.submission,
      member: result.member,
    });
  });

  app.delete('/api/kids-circle/:code/submissions/:subId', (req, res) => {
    const code = normalizeCircleCode(req.params.code);
    const subId = String(req.params.subId || '').trim();
    if (!code || !/^[a-zA-Z0-9_-]{1,64}$/.test(subId)) {
      return res.status(400).json({ success: false, error: 'بيانات الطلب غير صالحة' });
    }
    const rateKey = `kids-delete:${getClientIp(req)}:${code}`;
    const limitCheck = kidsCircleAdminLimiter.check(rateKey);
    if (!limitCheck.allowed) {
      return res.status(429).json({
        success: false,
        error: `تم تجاوز عدد المحاولات. يرجى الانتظار ${limitCheck.retryAfterSec} ثانية`,
      });
    }

    const adminKey = req.body?.adminKey ?? req.get('x-admin-key');
    const kidId = req.body?.kidId ?? req.query.kidId ?? req.get('x-kid-id');
    const kidToken = req.body?.kidToken ?? req.get('x-kid-token');

    const result = kidsCircleDb.deleteSubmission(code, subId, {
      adminKey,
      kidId,
      kidToken,
    });
    if (!result.ok) {
      if (result.status === 403) kidsCircleAdminLimiter.recordFailure(rateKey);
      return res.status(result.status).json({ success: false, error: result.error });
    }
    kidsCircleAdminLimiter.reset(rateKey);
    return res.json({
      success: true,
      deletedSubmissionId: result.deletedSubmissionId,
      audioFilesRemoved: result.audioFilesRemoved,
    });
  });

  app.delete('/api/kids-circle/:code/kids/:kidId/data', (req, res) => {
    const code = normalizeCircleCode(req.params.code);
    const kidId = String(req.params.kidId || '').trim();
    if (!code || !/^[a-zA-Z0-9_-]{1,64}$/.test(kidId)) {
      return res.status(400).json({ success: false, error: 'بيانات الطلب غير صالحة' });
    }
    const rateKey = `kids-delete:${getClientIp(req)}:${code}`;
    const limitCheck = kidsCircleAdminLimiter.check(rateKey);
    if (!limitCheck.allowed) {
      return res.status(429).json({
        success: false,
        error: `تم تجاوز عدد المحاولات. يرجى الانتظار ${limitCheck.retryAfterSec} ثانية`,
      });
    }

    const adminKey = req.body?.adminKey ?? req.get('x-admin-key');
    const kidToken = req.body?.kidToken ?? req.get('x-kid-token');
    const removeMember =
      req.query.removeMember === 'true' || req.body?.removeMember === true;

    const result = kidsCircleDb.deleteKidData(
      code,
      kidId,
      { adminKey, kidToken },
      { removeMember }
    );
    if (!result.ok) {
      if (result.status === 403) kidsCircleAdminLimiter.recordFailure(rateKey);
      return res.status(result.status).json({ success: false, error: result.error });
    }
    kidsCircleAdminLimiter.reset(rateKey);

    let pushSubscriptionsRemoved = 0;
    if (result.memberRemoved) {
      pushSubscriptionsRemoved = kidsPushStore.removeKidSubscriptions(code, kidId).removedCount;
    }

    return res.json({
      success: true,
      deletedSubmissions: result.deletedSubmissions,
      audioFilesRemoved: result.audioFilesRemoved,
      memberRemoved: result.memberRemoved,
      pushSubscriptionsRemoved,
    });
  });

  // 8b. Web Push VAPID Public Key & Role-Scoped Circle Subscriptions
  app.get('/api/kids-circle/push/vapid-public-key', (_req, res) => {
    return res.json({
      success: true,
      publicKey: kidsPushStore.getPublicKey(),
    });
  });

  app.post('/api/kids-circle/:code/push/subscribe', (req, res) => {
    const code = normalizeCircleCode(req.params.code);
    if (!code) {
      return res.status(400).json({ success: false, error: 'كود الحلقة غير صالح' });
    }
    const { role, kidId, subscription } = req.body || {};
    const adminKey = req.body?.adminKey ?? req.get('x-admin-key');
    const kidToken = req.body?.kidToken ?? req.get('x-kid-token');

    if (role !== 'supervisor' && role !== 'kid') {
      return res.status(400).json({ success: false, error: 'دور الاشتراك غير صالح' });
    }

    const rateKey = `kids-push-sub:${getClientIp(req)}:${code}`;
    const limitCheck = kidsPushLimiter.check(rateKey);
    if (!limitCheck.allowed) {
      return res.status(429).json({
        success: false,
        error: `تم تجاوز عدد المحاولات. يرجى الانتظار ${limitCheck.retryAfterSec} ثانية`,
      });
    }

    if (role === 'supervisor') {
      if (!kidsCircleDb.verifyAdmin(code, adminKey)) {
        kidsPushLimiter.recordFailure(rateKey);
        return res.status(403).json({ success: false, error: 'غير مصرح: مفتاح المشرف غير صحيح' });
      }
    } else {
      if (!kidsCircleDb.verifyKidToken(code, kidId, kidToken)) {
        kidsPushLimiter.recordFailure(rateKey);
        return res.status(403).json({ success: false, error: 'غير مصرح: رمز الطفل غير صحيح' });
      }
    }

    const saved = kidsPushStore.upsertSubscription({
      circleCode: code,
      role,
      kidId: role === 'kid' ? String(kidId || '').trim() : undefined,
      subscription,
    });
    if (!saved.ok) {
      return res.status(400).json({ success: false, error: saved.error });
    }
    kidsPushLimiter.reset(rateKey);
    return res.status(201).json({ success: true, count: saved.count });
  });

  app.post('/api/kids-circle/:code/push/unsubscribe', (req, res) => {
    const code = normalizeCircleCode(req.params.code);
    if (!code) {
      return res.status(400).json({ success: false, error: 'كود الحلقة غير صالح' });
    }
    const { role, kidId, endpoint } = req.body || {};
    const adminKey = req.body?.adminKey ?? req.get('x-admin-key');
    const kidToken = req.body?.kidToken ?? req.get('x-kid-token');

    if (role !== 'supervisor' && role !== 'kid') {
      return res.status(400).json({ success: false, error: 'دور الاشتراك غير صالح' });
    }

    if (role === 'supervisor') {
      if (!kidsCircleDb.verifyAdmin(code, adminKey)) {
        return res.status(403).json({ success: false, error: 'غير مصرح: مفتاح المشرف غير صحيح' });
      }
    } else {
      if (!kidsCircleDb.verifyKidToken(code, kidId, kidToken)) {
        return res.status(403).json({ success: false, error: 'غير مصرح: رمز الطفل غير صحيح' });
      }
    }

    const result = kidsPushStore.removeSubscription({
      circleCode: code,
      role,
      kidId: role === 'kid' ? String(kidId || '').trim() : undefined,
      endpoint,
    });
    return res.json({ success: true, removed: result.removed });
  });

  // ---------------------------------------------------------------------------
  // API ROUTE: CROSS-BROWSER SMART VOICE RECITATION AUDIO TRANSCRIPTION FALLBACK
  // ---------------------------------------------------------------------------
  app.post('/api/recitation/transcribe', async (req, res) => {
    const rateKey = `recite-transcribe:${getClientIp(req)}`;
    const limitCheck = reciteTranscribeLimiter.check(rateKey);
    if (!limitCheck.allowed) {
      return res.status(429).json({
        success: false,
        code: 'RATE_LIMITED',
        error: `تم تجاوز حد طلبات التعرف الصوتي مؤقتاً. يرجى المحاولة بعد ${limitCheck.retryAfterSec} ثانية`,
      });
    }
    reciteTranscribeLimiter.recordAttempt(rateKey);

    const { audioBase64, mimeType } = req.body || {};
    const result = await transcribeHandler({ audioBase64, mimeType });
    if (!result.ok) {
      return res.status(result.status).json({
        success: false,
        code: result.code,
        error: result.error,
      });
    }

    return res.json({
      success: true,
      transcript: result.transcript,
    });
  });

  // Unknown /api/* routes must return JSON 404 rather than SPA HTML fallback
  app.all('/api/*', (_req, res) => {
    res.status(404).json({ success: false, error: 'مسار API غير موجود' });
  });

  if (options.mountErrorHandler !== false) {
    app.use(jsonErrorHandler);
  }

  return app;
}

export async function startServer() {
  const cliPort = getCliArg('--port');
  const cliHost = getCliArg('--host');
  const parsedPort = cliPort ? parseInt(cliPort, 10) : process.env.PORT ? parseInt(process.env.PORT, 10) : 3000;
  const PORT = Number.isFinite(parsedPort) && parsedPort > 0 ? parsedPort : 3000;
  const HOST = cliHost || process.env.HOST || '0.0.0.0';
  const isProduction = process.env.NODE_ENV === 'production';

  const app = createServerApp({ isProduction, mountErrorHandler: false });

  // ---------------------------------------------------------------------------
  // VITE DEV MIDDLEWARE / STATIC ASSETS
  // ---------------------------------------------------------------------------
  if (!isProduction) {
    const hmrEnabled = process.env.DISABLE_HMR !== 'true';
    const vitePromise = createViteServer({
      server: {
        middlewareMode: true,
        hmr: hmrEnabled,
        ws: hmrEnabled ? undefined : false,
      },
      appType: 'spa',
    });

    if (!hmrEnabled) {
      app.get('/@vite/client', async (_req, res, next) => {
        try {
          const vite = await vitePromise;
          const result = await vite.transformRequest('/@vite/client');
          if (result && typeof result.code === 'string') {
            const safeCode = result.code.replace(
              /transport\.connect\([^;]*\);/g,
              '/* HMR disabled: WebSocket connection skipped */'
            );
            res.setHeader('Cache-Control', 'no-cache');
            res.status(200).type('application/javascript').send(safeCode);
            return;
          }
        } catch {
          // Fall back to default Vite middleware on unexpected errors
        }
        next();
      });
    }

    app.use(async (req, res, next) => {
      try {
        const vite = await vitePromise;
        vite.middlewares(req, res, next);
      } catch (err) {
        next(err);
      }
    });
  } else {
    app.use(express.static(path.resolve(process.cwd(), 'dist')));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(process.cwd(), 'dist', 'index.html'));
    });
  }

  app.use(jsonErrorHandler);

  const server = app.listen(PORT, HOST, () => {
    logServerEvent('info', 'server.started', {
      mode: isProduction ? 'production' : 'development',
      host: HOST,
      port: PORT,
    });
  });

  server.on('error', (err) => {
    logServerEvent('error', 'server.listen_error', {
      message: err instanceof Error ? err.message : String(err),
    });
    process.exit(1);
  });

  const shutdown = () => {
    server.close(() => process.exit(0));
  };
  process.on('SIGTERM', shutdown);
  process.on('SIGINT', shutdown);

  return server;
}

const isEntrypoint =
  !process.env.VITEST &&
  Boolean(process.argv[1]) &&
  path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));

if (isEntrypoint) {
  startServer();
}
