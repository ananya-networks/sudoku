import { fireEvent, render, screen } from '@testing-library/react-native';
import { Text } from 'react-native';
import * as Sentry from '@sentry/react-native';
import { isRunningInExpoGo } from 'expo';
import { themes } from '../theme/tokens';
import { DiagnosticErrorBoundary } from './DiagnosticErrorBoundary';
import {
  captureDiagnosticError,
  initializeSentry,
  isSentryInitialized,
  resetSentryForTests,
  sanitizeDiagnosticText,
  sanitizeTelemetryBreadcrumb,
  sanitizeTelemetryEvent,
} from './sentry';

const mockExpoRouterIntegration = jest.fn(() => ({ name: 'ExpoRouter' }));

jest.mock('@sentry/react-native', () => ({
  init: jest.fn(),
  captureException: jest.fn(),
  expoRouterIntegration: jest.fn(() => mockExpoRouterIntegration()),
}));

jest.mock('expo', () => ({
  isRunningInExpoGo: jest.fn(() => false),
}));

const mockInit = Sentry.init as jest.MockedFunction<typeof Sentry.init>;
const mockCaptureException = Sentry.captureException as jest.MockedFunction<typeof Sentry.captureException>;
const mockIsRunningInExpoGo = isRunningInExpoGo as jest.MockedFunction<typeof isRunningInExpoGo>;

describe('Sentry best-effort diagnostics', () => {
  const originalDsn = process.env.EXPO_PUBLIC_SENTRY_DSN;

  beforeEach(() => {
    resetSentryForTests();
    mockInit.mockReset();
    mockCaptureException.mockReset();
    mockExpoRouterIntegration.mockClear();
    (Sentry.expoRouterIntegration as jest.Mock).mockClear();
    mockIsRunningInExpoGo.mockReturnValue(false);
    delete process.env.EXPO_PUBLIC_SENTRY_DSN;
  });

  afterAll(() => {
    if (originalDsn === undefined) {
      delete process.env.EXPO_PUBLIC_SENTRY_DSN;
    } else {
      process.env.EXPO_PUBLIC_SENTRY_DSN = originalDsn;
    }
  });

  it('skips initialization when no DSN is configured', () => {
    expect(initializeSentry()).toBe(false);
    expect(initializeSentry('   ')).toBe(false);
    expect(isSentryInitialized()).toBe(false);
    expect(mockInit).not.toHaveBeenCalled();

    captureDiagnosticError(new Error('DB offline'), { area: 'hydration' });
    expect(mockCaptureException).not.toHaveBeenCalled();
  });

  it('initializes with privacy-hardened, diagnostics-only options (JS transport, tracing disabled)', () => {
    mockIsRunningInExpoGo.mockReturnValue(false);

    expect(initializeSentry('https://public@example.ingest.sentry.io/1')).toBe(true);
    expect(isSentryInitialized()).toBe(true);
    expect(mockInit).toHaveBeenCalledTimes(1);

    const options = mockInit.mock.calls[0]?.[0];
    expect(options).toBeDefined();
    expect(options?.enableNative).toBe(false);
    expect(options?.enableNativeCrashHandling).toBe(false);
    expect(options?.autoInitializeNativeSdk).toBe(false);
    expect(options?.enableNdk).toBe(false);
    expect(options?.enableWatchdogTerminationTracking).toBe(false);
    expect(options?.sendDefaultPii).toBe(false);
    expect(options?.attachScreenshot).toBe(false);
    expect(options?.attachViewHierarchy).toBe(false);
    expect(options?.enableCaptureFailedRequests).toBe(false);
    expect(options?.enableAutoSessionTracking).toBe(false);
    expect(options?.enableAutoPerformanceTracing).toBe(false);
    expect(options?.enableNativeFramesTracking).toBe(false);
    expect(options?.enableAppStartTracking).toBe(false);
    expect(options?.enableStallTracking).toBe(false);
    expect(options?.tracesSampleRate).toBeUndefined();
    expect(options?.integrations).toEqual([]);
    expect(Sentry.expoRouterIntegration).not.toHaveBeenCalled();

    // Calling again is idempotent.
    expect(initializeSentry('https://public@example.ingest.sentry.io/1')).toBe(true);
    expect(mockInit).toHaveBeenCalledTimes(1);
  });

  it('never throws or blocks gameplay when Sentry init or capture fails', () => {
    mockInit.mockImplementationOnce(() => {
      throw new Error('native module unavailable');
    });
    expect(initializeSentry('https://public@example.ingest.sentry.io/1')).toBe(false);
    expect(isSentryInitialized()).toBe(false);

    mockInit.mockImplementationOnce(() => undefined);
    expect(initializeSentry('https://public@example.ingest.sentry.io/1')).toBe(true);

    mockCaptureException.mockImplementationOnce(() => {
      throw new Error('transport offline');
    });
    expect(() =>
      captureDiagnosticError(new Error('Failed loading /game?mode=hard&start=123456789'), {
        area: 'persistence',
        code: 'SQLITE_BUSY',
      }),
    ).not.toThrow();

    expect(mockCaptureException).toHaveBeenCalledTimes(1);
    const [capturedError, captureContext] = mockCaptureException.mock.calls[0] ?? [];
    expect((capturedError as Error).message).toBe('Failed loading /game');
    expect((capturedError as Error).stack).not.toContain('mode=hard');
    expect((capturedError as Error).stack).not.toContain('123456789');
    expect(captureContext).toEqual({ tags: { area: 'persistence', code: 'SQLITE_BUSY' } });
  });

  it('redacts puzzle contents, player values, PII, and UI breadcrumbs from telemetry events', () => {
    const rawEvent: Sentry.ErrorEvent = {
      type: undefined,
      user: { id: 'player-1', email: 'player@example.com', ip_address: '127.0.0.1' },
      request: { url: 'https://example.com/game?mode=hard', headers: { Authorization: 'secret' } },
      message: 'Board error on /game?mode=hard&start=1700000000 with [[1,null,3,4],[5,6,7,8]] and 123456789',
      tags: {
        area: 'persistence',
        puzzleId: 'hard-0042',
        selectedDigit: '7',
        safeTag: 'ok',
      },
      extra: {
        givens: [[1, null, 3]],
        entries: [{ value: 9 }],
        notes: [1, 2, 3],
        referenceSolution: '534678912',
        rowIndex: 2,
        colIndex: 4,
        playerMistakes: 3,
        score: 1200,
        diagnosticStep: 'write-settings',
        items: ['secret-array'],
      },
      contexts: {
        os: { name: 'iOS', version: '19.0' },
        game: { puzzle: 'secret', board: [[1, 2]] },
      },
      exception: {
        values: [{ type: 'Error', value: 'Invalid grid [1, 2, null, 4, 5] at /game?mode=expert' }],
      },
      breadcrumbs: [
        { category: 'ui.click', message: 'Cell row 1 col 2 value 5' },
        { category: 'touch', message: 'Digit 9' },
        { category: 'console', message: 'debug puzzle payload' },
        { category: 'http', type: 'http', data: { url: 'https://example.com' } },
        { category: 'navigation', message: 'Moved to /game?mode=hard&start=999', data: { to: '/game?mode=hard' } },
      ],
      logentry: {
        message: 'Failed with board [[1,2,3]]',
        params: ['sensitive-value'],
      },
    };

    const sanitized = sanitizeTelemetryEvent(rawEvent);
    expect(sanitized).not.toBeNull();
    expect(sanitized?.user).toBeUndefined();
    expect(sanitized?.request).toBeUndefined();
    expect(sanitized?.message).toBe('Board error on /game with [redacted] and [redacted]');
    expect(sanitized?.tags).toEqual({ area: 'persistence', safeTag: 'ok' });
    expect(sanitized?.extra).toEqual({ diagnosticStep: 'write-settings' });
    expect(sanitized?.contexts).toEqual({ os: { name: 'iOS', version: '19.0' } });
    expect(sanitized?.exception?.values?.[0]?.value).toBe('Invalid grid [redacted] at /game');
    expect(sanitized?.breadcrumbs).toEqual([
      { category: 'navigation', message: 'Moved to /game', data: { to: '/game' } },
    ]);
    expect(sanitized?.logentry).toEqual({ message: 'Failed with board [redacted]' });
  });

  it('drops blocked breadcrumbs and sanitizes navigation strings', () => {
    expect(sanitizeTelemetryBreadcrumb({ category: 'ui.tap', message: '7' })).toBeNull();
    expect(sanitizeTelemetryBreadcrumb({ category: 'console', message: 'state dump' })).toBeNull();
    expect(sanitizeTelemetryBreadcrumb({ type: 'user', message: 'entered 4' })).toBeNull();
    expect(sanitizeDiagnosticText('/game?mode=medium&start=123')).toBe('/game');
    expect(sanitizeDiagnosticText('board=53..7.... next')).toBe('board=[redacted] next');
    expect(sanitizeDiagnosticText('entries=[{"value":5,"validity":"invalid","source":"player"}]')).toBe(
      'entries=[redacted]',
    );
    // SUDOKU-034 regressions: dotted URL paths, mixed/nested arrays, and JS-style objects.
    expect(sanitizeDiagnosticText('/game.html?mode=hard&puzzle=abc')).toBe('/game.html');
    expect(sanitizeDiagnosticText('/game.tsx?mode=hard&start=1')).toBe('/game.tsx');
    expect(sanitizeDiagnosticText('row=[null,{"value":5,"validity":"valid"},null,3]')).toBe('row=[redacted]');
    expect(sanitizeDiagnosticText('grid=[[[1,2,3],[4,5,6]],[[7,8,9]]]')).toBe('grid=[redacted]');
    expect(sanitizeDiagnosticText('cell={ value: 5, validity: "valid" }')).toBe('cell=[redacted]');
    expect(sanitizeDiagnosticText('meta={"row":0,"entry":[redacted]}')).toBe('meta=[redacted]');
    expect(sanitizeTelemetryBreadcrumb({ category: 'navigation', message: 'Route /game?mode=easy' })).toEqual({
      category: 'navigation',
      message: 'Route /game',
    });
  });

  it('captures render errors in DiagnosticErrorBoundary and recovers on retry', async () => {
    initializeSentry('https://public@example.ingest.sentry.io/1');
    const consoleErrorSpy = jest.spyOn(console, 'error').mockImplementation(() => undefined);

    let shouldThrow = true;
    function FlakyScreen() {
      if (shouldThrow) {
        throw new Error('Render failed for /game?mode=hard');
      }
      return <Text>Recovered screen</Text>;
    }

    await render(
      <DiagnosticErrorBoundary colors={themes.default}>
        <FlakyScreen />
      </DiagnosticErrorBoundary>,
    );

    expect(screen.getByText('Something went wrong')).toBeTruthy();
    expect(mockCaptureException).toHaveBeenCalledTimes(1);
    expect((mockCaptureException.mock.calls[0]?.[0] as Error).message).toBe('Render failed for /game');
    expect(mockCaptureException.mock.calls[0]?.[1]).toEqual({ tags: { area: 'render' } });

    shouldThrow = false;
    await fireEvent.press(screen.getByLabelText('Try again'));
    expect(screen.getByText('Recovered screen')).toBeTruthy();

    consoleErrorSpy.mockRestore();
  });
});
