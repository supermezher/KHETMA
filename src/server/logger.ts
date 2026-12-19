export type LogLevel = 'info' | 'warn' | 'error';

const SENSITIVE_KEY_PATTERN = /(secret|token|adminkey|password|authorization|cookie|apikey|audiodataurl|audiobase64)/i;

export function sanitizeLogMeta(meta?: Record<string, unknown>): Record<string, unknown> | undefined {
  if (!meta) return undefined;
  const clean: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(meta)) {
    if (SENSITIVE_KEY_PATTERN.test(key)) {
      clean[key] = '[REDACTED]';
      continue;
    }
    if (typeof value === 'string') {
      clean[key] = value.length > 240 ? `${value.slice(0, 240)}…` : value;
    } else if (typeof value === 'number' || typeof value === 'boolean' || value === null) {
      clean[key] = value;
    } else if (value instanceof Error) {
      clean[key] = value.message;
    } else if (Array.isArray(value)) {
      clean[key] = `[Array(${value.length})]`;
    } else if (typeof value === 'object') {
      clean[key] = '[Object]';
    }
  }
  return clean;
}

export function formatStructuredLog(
  level: LogLevel,
  event: string,
  meta?: Record<string, unknown>
): string {
  const payload = {
    ts: new Date().toISOString(),
    level,
    service: 'bayan-quran',
    event,
    ...(meta ? { meta: sanitizeLogMeta(meta) } : {}),
  };
  return JSON.stringify(payload);
}

export function logServerEvent(
  level: LogLevel,
  event: string,
  meta?: Record<string, unknown>
): void {
  if (process.env.VITEST && level === 'info') {
    return;
  }
  const line = formatStructuredLog(level, event, meta);
  if (level === 'error') {
    console.error(line);
  } else if (level === 'warn') {
    console.warn(line);
  } else {
    console.log(line);
  }
}
