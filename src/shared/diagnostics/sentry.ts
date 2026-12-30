import * as Sentry from '@sentry/react-native';

export type DiagnosticArea = 'hydration' | 'persistence' | 'render' | 'runtime';

export interface DiagnosticContext {
  readonly area: DiagnosticArea;
  readonly code?: string;
}

const SENSITIVE_KEY_PATTERN =
  /puzzle|given|entr|note|solution|board|grid|cell|digit|value|undo|conflict|hint|session|mistake|score|answer|candidate|player|(?:^|[_-])(?:row|col|column)(?:$|[_-]|index)|rowIndex|colIndex|columnIndex/i;

const BLOCKED_BREADCRUMB_CATEGORIES = new Set(['ui', 'touch', 'console', 'http', 'xhr', 'fetch', 'user']);

const SENSITIVE_KEY_NAME =
  'value|validity|source|entries|notes|givens|referenceSolution|puzzle|board|grid|row|column|col';
const SENSITIVE_JSON_OBJECT_PATTERN = new RegExp(
  `\\{[^{}]*(?:["'](?:${SENSITIVE_KEY_NAME})["']|\\b(?:${SENSITIVE_KEY_NAME}))\\s*:[^{}]*\\}`,
  'gi',
);
const MIXED_REDACTED_ARRAY_PATTERN =
  /\[\s*(?:(?:null|\d+|"[^"]*")\s*,\s*)*\[redacted\](?:\s*,\s*(?:null|\d+|"[^"]*"|\[redacted\]))*\s*\]/gi;
const GRID_OR_ARRAY_PAYLOAD_PATTERN = /\[\s*(?:\[[\d,\snull"]*\](?:\s*,\s*\[[\d,\snull"]*\])*|[\d,\snull"]{5,})\s*\]/gi;
const DIGIT_RUN_PATTERN = /(?<![0-9.])[0-9.]{9,}(?![0-9.])/g;
const QUERY_STRING_PATTERN = /(\/[a-zA-Z0-9/._-]*)\?[^\s"']*/g;
const MAX_SANITIZE_PASSES = 8;

const SAFE_CONTEXT_KEYS = new Set(['app', 'device', 'os', 'runtime', 'culture', 'trace']);

let initialized = false;

export function getConfiguredSentryDsn(): string | undefined {
  const raw = process.env.EXPO_PUBLIC_SENTRY_DSN?.trim();
  return raw ? raw : undefined;
}

export function isSentryInitialized(): boolean {
  return initialized;
}

/** Redact puzzle-like payloads, JSON/JS entries, nested/mixed arrays, long digit runs, and route query parameters from diagnostic text. */
export function sanitizeDiagnosticText(input: string): string {
  let result = input.replace(QUERY_STRING_PATTERN, '$1');
  for (let pass = 0; pass < MAX_SANITIZE_PASSES; pass += 1) {
    const next = result
      .replace(SENSITIVE_JSON_OBJECT_PATTERN, '[redacted]')
      .replace(GRID_OR_ARRAY_PAYLOAD_PATTERN, '[redacted]')
      .replace(MIXED_REDACTED_ARRAY_PATTERN, '[redacted]');
    if (next === result) {
      break;
    }
    result = next;
  }
  return result.replace(DIGIT_RUN_PATTERN, '[redacted]');
}

function sanitizeRecord(record: Record<string, unknown>, depth = 0): Record<string, unknown> {
  if (depth > 3) {
    return {};
  }

  const sanitized: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(record)) {
    if (SENSITIVE_KEY_PATTERN.test(key)) {
      continue;
    }

    if (typeof value === 'string') {
      sanitized[key] = sanitizeDiagnosticText(value);
    } else if (typeof value === 'number' || typeof value === 'boolean' || value === null) {
      sanitized[key] = value;
    } else if (Array.isArray(value)) {
      // Omit arrays from diagnostic metadata so board rows/notes/entries can never leak.
      continue;
    } else if (typeof value === 'object') {
      const nested = sanitizeRecord(value as Record<string, unknown>, depth + 1);
      if (Object.keys(nested).length > 0) {
        sanitized[key] = nested;
      }
    }
  }
  return sanitized;
}

function isBlockedBreadcrumb(breadcrumb: Sentry.Breadcrumb): boolean {
  const category = (breadcrumb.category ?? '').toLowerCase();
  const type = (breadcrumb.type ?? '').toLowerCase();
  const rootCategory = category.split('.')[0] ?? '';
  return (
    BLOCKED_BREADCRUMB_CATEGORIES.has(category) ||
    BLOCKED_BREADCRUMB_CATEGORIES.has(rootCategory) ||
    type === 'http' ||
    type === 'user'
  );
}

/** Strip UI/input breadcrumbs and sanitize navigation/diagnostic breadcrumb fields. */
export function sanitizeTelemetryBreadcrumb(breadcrumb: Sentry.Breadcrumb): Sentry.Breadcrumb | null {
  try {
    if (isBlockedBreadcrumb(breadcrumb)) {
      return null;
    }

    const next: Sentry.Breadcrumb = { ...breadcrumb };
    if (typeof next.message === 'string') {
      next.message = sanitizeDiagnosticText(next.message);
    }
    if (next.data && typeof next.data === 'object') {
      next.data = sanitizeRecord(next.data as Record<string, unknown>);
    }
    return next;
  } catch {
    return null;
  }
}

/**
 * Strip PII, request data, UI/input breadcrumbs, and any Sudoku puzzle contents
 * or player-entered values before an error event can leave the device.
 */
export function sanitizeTelemetryEvent(event: Sentry.ErrorEvent): Sentry.ErrorEvent | null {
  try {
    const sanitized: Sentry.ErrorEvent = { ...event };

    delete sanitized.user;
    delete sanitized.request;

    if (typeof sanitized.message === 'string') {
      sanitized.message = sanitizeDiagnosticText(sanitized.message);
    }

    if (sanitized.extra) {
      sanitized.extra = sanitizeRecord(sanitized.extra as Record<string, unknown>);
    }

    if (sanitized.tags) {
      const safeTags: Record<string, string | number | boolean | bigint | null | undefined> = {};
      for (const [key, value] of Object.entries(sanitized.tags)) {
        if (SENSITIVE_KEY_PATTERN.test(key) || typeof value === 'symbol') {
          continue;
        }
        safeTags[key] = typeof value === 'string' ? sanitizeDiagnosticText(value) : value;
      }
      sanitized.tags = safeTags;
    }

    if (sanitized.contexts) {
      const safeContexts: Record<string, Record<string, unknown> | undefined> = {};
      for (const [contextKey, contextValue] of Object.entries(sanitized.contexts)) {
        if (!SAFE_CONTEXT_KEYS.has(contextKey) || !contextValue || typeof contextValue !== 'object') {
          continue;
        }
        safeContexts[contextKey] = sanitizeRecord(contextValue as Record<string, unknown>);
      }
      sanitized.contexts = safeContexts;
    }

    if (sanitized.exception?.values) {
      sanitized.exception = {
        ...sanitized.exception,
        values: sanitized.exception.values.map((entry) => ({
          ...entry,
          value: typeof entry.value === 'string' ? sanitizeDiagnosticText(entry.value) : entry.value,
        })),
      };
    }

    if (Array.isArray(sanitized.breadcrumbs)) {
      sanitized.breadcrumbs = sanitized.breadcrumbs
        .map((breadcrumb) => sanitizeTelemetryBreadcrumb(breadcrumb))
        .filter((breadcrumb): breadcrumb is Sentry.Breadcrumb => breadcrumb !== null);
    }

    if (sanitized.logentry?.message) {
      sanitized.logentry = {
        ...sanitized.logentry,
        message: sanitizeDiagnosticText(sanitized.logentry.message),
      };
      if (Array.isArray(sanitized.logentry.params)) {
        delete sanitized.logentry.params;
      }
    }

    return sanitized;
  } catch {
    return null;
  }
}

/**
 * Initialize Sentry on a best-effort basis when a DSN is configured.
 * Returns `false` cleanly when disabled or if initialization fails so gameplay is never blocked.
 */
export function initializeSentry(dsnOverride?: string): boolean {
  if (initialized) {
    return true;
  }

  const dsn = dsnOverride?.trim() || getConfiguredSentryDsn();
  if (!dsn) {
    return false;
  }

  try {
    Sentry.init({
      dsn,
      enabled: true,
      // Use JS transport exclusively so every event/breadcrumb runs through
      // beforeSend/beforeBreadcrumb privacy scrubbing across Expo Go, iOS, Android, and web.
      enableNative: false,
      enableNativeCrashHandling: false,
      autoInitializeNativeSdk: false,
      enableNdk: false,
      enableWatchdogTerminationTracking: false,
      sendDefaultPii: false,
      attachScreenshot: false,
      attachViewHierarchy: false,
      attachStacktrace: true,
      enableCaptureFailedRequests: false,
      enableAutoSessionTracking: false,
      enableAutoPerformanceTracing: false,
      enableNativeFramesTracking: false,
      enableAppStartTracking: false,
      enableStallTracking: false,
      integrations: [],
      beforeSend: (event) => sanitizeTelemetryEvent(event),
      beforeBreadcrumb: (breadcrumb) => sanitizeTelemetryBreadcrumb(breadcrumb),
    });
    initialized = true;
    return true;
  } catch {
    initialized = false;
    return false;
  }
}

/** Capture an error for diagnostics only; never throws and omits puzzle or player data. */
export function captureDiagnosticError(error: unknown, context: DiagnosticContext): void {
  if (!initialized) {
    return;
  }

  try {
    const tags: Record<string, string> = { area: context.area };
    if (context.code) {
      tags.code = context.code;
    }

    const normalized =
      error instanceof Error
        ? new Error(sanitizeDiagnosticText(error.message))
        : new Error(sanitizeDiagnosticText(String(error)));
    if (error instanceof Error) {
      normalized.name = error.name;
      normalized.stack = error.stack ? sanitizeDiagnosticText(error.stack) : undefined;
    }

    Sentry.captureException(normalized, { tags });
  } catch {
    // Telemetry is best-effort and must never interrupt gameplay.
  }
}

/** Reset internal initialization state (for unit tests only). */
export function resetSentryForTests(): void {
  initialized = false;
}
