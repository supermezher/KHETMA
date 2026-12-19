export interface CapturedClientError {
  id: string;
  source: 'window-error' | 'unhandled-rejection' | 'boundary';
  message: string;
  timestampIso: string;
}

const MAX_CAPTURED_ERRORS = 25;
const capturedErrorsBuffer: CapturedClientError[] = [];
let globalCaptureInstalled = false;

function sanitizeErrorMessage(raw: unknown): string {
  const text =
    raw instanceof Error
      ? raw.message
      : typeof raw === 'string'
      ? raw
      : typeof raw === 'object' && raw !== null && 'message' in raw
      ? String((raw as { message?: unknown }).message)
      : String(raw ?? 'Unknown error');
  return text.trim().slice(0, 300) || 'Unknown error';
}

export function recordClientError(
  source: CapturedClientError['source'],
  rawError: unknown
): CapturedClientError {
  const entry: CapturedClientError = {
    id: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
    source,
    message: sanitizeErrorMessage(rawError),
    timestampIso: new Date().toISOString(),
  };
  capturedErrorsBuffer.push(entry);
  if (capturedErrorsBuffer.length > MAX_CAPTURED_ERRORS) {
    capturedErrorsBuffer.shift();
  }
  return entry;
}

export function getCapturedClientErrors(): readonly CapturedClientError[] {
  return [...capturedErrorsBuffer];
}

export function clearCapturedClientErrors(): void {
  capturedErrorsBuffer.length = 0;
}

export function installGlobalErrorCapture(): () => void {
  if (typeof window === 'undefined' || globalCaptureInstalled) {
    return () => {};
  }
  globalCaptureInstalled = true;

  const onWindowError = (event: ErrorEvent) => {
    const msg = event.message || event.error?.message || '';
    if (!msg || msg.includes('ResizeObserver loop')) return;
    recordClientError('window-error', event.error || msg);
  };

  const onUnhandledRejection = (event: PromiseRejectionEvent) => {
    recordClientError('unhandled-rejection', event.reason);
  };

  window.addEventListener('error', onWindowError);
  window.addEventListener('unhandledrejection', onUnhandledRejection);

  return () => {
    window.removeEventListener('error', onWindowError);
    window.removeEventListener('unhandledrejection', onUnhandledRejection);
    globalCaptureInstalled = false;
  };
}
