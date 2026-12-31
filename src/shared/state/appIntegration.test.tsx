import { act, fireEvent, render, screen } from '@testing-library/react-native';
import type { SQLiteDatabase } from 'expo-sqlite';
import { Alert, useWindowDimensions } from 'react-native';
import HomeRoute from '../../app/index';
import GameRoute from '../../app/game';
import ProfileRoute from '../../app/profile';
import SettingsRoute from '../../app/settings';
import { createHintInventory } from '../../domain/sudoku/hints';
import { createDifficultyProgress } from '../../domain/sudoku/progression';
import { createInitialGameStatusByMode } from '../../domain/sudoku/status';
import { DIFFICULTY_MODES, type DifficultyMode } from '../../domain/sudoku/types';
import appConfig from '../../../app.json';
import { getModePool } from '../data/catalog';
import { initializeDatabase } from '../data/database';
import { createSqlitePersistenceRepository, type PersistenceDatabase } from '../data/persistence';
import { flushPersistence, hydrateFromPersistence, setPersistenceRepository, useGameStore } from './gameStore';

const mockPush = jest.fn();
const mockReplace = jest.fn();
const mockBack = jest.fn();
const mockDismissTo = jest.fn();
let mockPathname = '/';

jest.mock('@sentry/react-native', () => ({
  init: jest.fn(),
  captureException: jest.fn(),
  expoRouterIntegration: jest.fn(() => ({ name: 'ExpoRouter' })),
}));

jest.mock('expo', () => ({
  ...jest.requireActual('expo'),
  isRunningInExpoGo: jest.fn(() => false),
}));

jest.mock('expo-audio', () => ({
  setAudioModeAsync: jest.fn(async () => undefined),
  useAudioPlayer: jest.fn((source: number) => ({
    source,
    volume: 1,
    seekTo: jest.fn(async () => undefined),
    play: jest.fn(),
  })),
}));

jest.mock('expo-router', () => ({
  router: {
    push: (...args: unknown[]) => mockPush(...args),
    replace: (...args: unknown[]) => mockReplace(...args),
    back: (...args: unknown[]) => mockBack(...args),
    dismissTo: (...args: unknown[]) => mockDismissTo(...args),
    canGoBack: () => true,
  },
  Link: ({ children }: { children: React.ReactNode }) => children,
  useFocusEffect: (callback: () => void | (() => void)) => {
    const React = jest.requireActual<typeof import('react')>('react');
    React.useEffect(() => callback(), [callback]);
  },
  useIsFocused: () => true,
  useLocalSearchParams: () => ({}),
  useNavigation: () => ({ addListener: () => () => undefined }),
  usePathname: () => mockPathname,
}));

jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({
  default: jest.fn(() => ({ width: 390, height: 844, scale: 3, fontScale: 1 })),
}));

interface NodeSqliteStatement {
  run(...params: (string | number | null)[]): unknown;
  get(...params: (string | number | null)[]): unknown;
  all(...params: (string | number | null)[]): unknown[];
}

interface NodeSqliteDatabase {
  exec(sql: string): void;
  prepare(sql: string): NodeSqliteStatement;
  close(): void;
}

const { DatabaseSync } = jest.requireActual<{
  DatabaseSync: new (path: string) => NodeSqliteDatabase;
}>('node:sqlite');

function createNodeSqliteAdapter(sqlite: NodeSqliteDatabase): PersistenceDatabase {
  return {
    async execAsync(source: string) {
      sqlite.exec(source);
    },
    async runAsync(source: string, ...params: (string | number | null)[]) {
      return sqlite.prepare(source).run(...params);
    },
    async getFirstAsync<T>(source: string, ...params: (string | number | null)[]) {
      const row = sqlite.prepare(source).get(...params) as T | undefined;
      return row ?? null;
    },
    async getAllAsync<T>(source: string, ...params: (string | number | null)[]) {
      return sqlite.prepare(source).all(...params) as T[];
    },
    async withTransactionAsync(task: () => Promise<void>) {
      sqlite.exec('BEGIN');
      try {
        await task();
        sqlite.exec('COMMIT');
      } catch (error) {
        sqlite.exec('ROLLBACK');
        throw error;
      }
    },
  };
}

function resetStore() {
  setPersistenceRepository(null);
  useGameStore.setState({
    hydrated: false,
    activeSession: null,
    levelsByMode: Object.fromEntries(DIFFICULTY_MODES.map((mode) => [mode, 1])) as Record<DifficultyMode, number>,
    progressByMode: Object.fromEntries(
      DIFFICULTY_MODES.map((mode) => [mode, createDifficultyProgress(mode)]),
    ) as ReturnType<typeof useGameStore.getState>['progressByMode'],
    gameStatusByMode: createInitialGameStatusByMode(),
    inputMode: 'cell-first',
    selectedDigit: null,
    inputTooltip: null,
    pencilEnabled: false,
    autoNotesEnabled: false,
    autoNotesGrid: null,
    mistakeLimitEnabled: true,
    mistakeLimit: 5,
    soundEffectsEnabled: true,
    hintInventory: createHintInventory(),
    availableHints: 5,
    theme: 'default',
  });
}

function findEmptyCell(givens: readonly (readonly (number | null)[])[]) {
  for (let row = 0; row < givens.length; row += 1) {
    for (let column = 0; column < (givens[row]?.length ?? 0); column += 1) {
      if (givens[row]?.[column] === null) {
        return { row, column };
      }
    }
  }
  throw new Error('Expected at least one empty cell in puzzle');
}

describe('offline end-to-end app integration', () => {
  const originalFetch = globalThis.fetch;
  let sqlite: NodeSqliteDatabase;
  let repo: ReturnType<typeof createSqlitePersistenceRepository>;
  const mockUseWindowDimensions = useWindowDimensions as jest.MockedFunction<typeof useWindowDimensions>;

  beforeEach(async () => {
    mockPush.mockClear();
    mockReplace.mockClear();
    mockBack.mockClear();
    mockDismissTo.mockClear();
    mockPathname = '/';
    mockUseWindowDimensions.mockReturnValue({ width: 390, height: 844, scale: 3, fontScale: 1 });
    globalThis.fetch = jest.fn(() => {
      throw new Error('Network disabled in offline integration verification');
    }) as typeof fetch;

    resetStore();
    sqlite = new DatabaseSync(':memory:');
    const adapter = createNodeSqliteAdapter(sqlite);
    await initializeDatabase(adapter as unknown as SQLiteDatabase);
    repo = createSqlitePersistenceRepository(adapter);
    await hydrateFromPersistence(repo);
  });

  afterEach(() => {
    setPersistenceRepository(null);
    sqlite.close();
    globalThis.fetch = originalFetch;
  });

  it('locks Version 1 app orientation to portrait', () => {
    expect(appConfig.expo.orientation).toBe('portrait');
    expect(appConfig.expo.ios.requireFullScreen).toBe(true);
    expect(
      appConfig.expo.plugins.some(
        (plugin) =>
          plugin === '@sentry/react-native' || (Array.isArray(plugin) && plugin[0] === '@sentry/react-native'),
      ),
    ).toBe(true);
  });

  it('runs hydrated offline flow across Home, Gameplay, Win outcome, Settings, and Profile', async () => {
    // Home: renders greeting, disabled Explore tab, six modes, and Settings entry point.
    const homeView = await render(<HomeRoute />);
    expect(screen.getByText('Start a New Game')).toBeTruthy();
    expect(screen.getByLabelText('Explore').props.accessibilityState).toEqual({ disabled: true });
    for (const label of ['Beginner', 'Easy', 'Medium', 'Hard', 'Expert', 'Extreme']) {
      expect(screen.getByText(label)).toBeTruthy();
    }

    // Start a real puzzle from the bundled offline catalog.
    await fireEvent.press(screen.getByLabelText('Beginner, Lv 1'));
    expect(mockPush).toHaveBeenCalledWith(
      expect.objectContaining({ pathname: '/game', params: expect.objectContaining({ mode: 'beginner' }) }),
    );
    await homeView.unmount();

    await act(async () => {
      expect(useGameStore.getState().startNewGame('beginner')).toBe(true);
    });
    const activePuzzle = useGameStore.getState().activeSession?.state.puzzle;
    expect(activePuzzle).toBeDefined();
    expect(getModePool('beginner').some((item) => item.id === activePuzzle?.id)).toBe(true);
    await flushPersistence();

    // Home now shows Continue card and asks for confirmation before replacing the active puzzle.
    const continueHomeView = await render(<HomeRoute />);
    expect(screen.getByText('CONTINUE PUZZLE')).toBeTruthy();
    expect(screen.getByLabelText('Resume puzzle')).toBeTruthy();
    const alertSpy = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
    await fireEvent.press(screen.getByLabelText('Easy, Lv 1'));
    expect(alertSpy).toHaveBeenCalledWith(
      'Start a new game?',
      'Your current puzzle will be replaced.',
      expect.any(Array),
    );
    alertSpy.mockRestore();
    await continueHomeView.unmount();

    // Enter a valid move on Gameplay and verify SQLite persistence + relaunch restoration.
    const emptyCell = findEmptyCell(activePuzzle!.givens);
    const validDigit = activePuzzle!.referenceSolution![emptyCell.row]![emptyCell.column]!;
    await act(async () => {
      useGameStore.getState().tapCell(emptyCell);
      useGameStore.getState().tapDigit(validDigit);
    });
    await flushPersistence();

    mockPathname = '/game';
    const gameView = await render(<GameRoute />);
    expect(screen.getByLabelText('Back to Home')).toBeTruthy();
    expect(screen.getByLabelText('Settings')).toBeTruthy();
    await gameView.unmount();

    // Relaunch hydration restores the in-progress puzzle and clears temporary Digit First selection.
    await act(async () => {
      useGameStore.getState().setSelectedDigit(validDigit);
      resetStore();
      await hydrateFromPersistence(repo);
    });
    expect(useGameStore.getState().activeSession?.state.puzzle.id).toBe(activePuzzle!.id);
    expect(useGameStore.getState().activeSession?.state.entries[emptyCell.row]?.[emptyCell.column]?.value).toBe(
      validDigit,
    );
    expect(useGameStore.getState().selectedDigit).toBeNull();

    // Settings updates persist to SQLite offline.
    mockPathname = '/settings';
    const settingsView = await render(<SettingsRoute />);
    await fireEvent.press(screen.getByLabelText('Midnight theme'));
    await flushPersistence();
    expect(useGameStore.getState().theme).toBe('midnight');
    await settingsView.unmount();

    // Complete the puzzle and verify Win outcome updates Profile stats and clears active game.
    const currentPuzzle = useGameStore.getState().activeSession!.state.puzzle;
    await act(async () => {
      for (let row = 0; row < 9; row += 1) {
        for (let column = 0; column < 9; column += 1) {
          if (currentPuzzle.givens[row]?.[column] !== null) continue;
          if (useGameStore.getState().activeSession?.state.entries[row]?.[column]?.validity === 'valid') continue;
          useGameStore.getState().tapCell({ row, column });
          useGameStore.getState().tapDigit(currentPuzzle.referenceSolution![row]![column]!);
        }
      }
    });
    await flushPersistence();

    expect(useGameStore.getState().activeSession?.state.completion.status).toBe('won');
    mockPathname = '/game';
    const winView = await render(<GameRoute />);
    expect(screen.getByText('NEXT PUZZLE')).toBeTruthy();
    await winView.unmount();

    // Relaunch after win restores reconciled stats and no active game.
    await act(async () => {
      resetStore();
      await hydrateFromPersistence(repo);
    });
    expect(useGameStore.getState().activeSession).toBeNull();
    expect(useGameStore.getState().gameStatusByMode.beginner.gamesWon).toBe(1);
    expect(useGameStore.getState().gameStatusByMode.beginner.perfectWins).toBe(1);
    expect(useGameStore.getState().theme).toBe('midnight');

    mockPathname = '/profile';
    const profileView = await render(<ProfileRoute />);
    expect(screen.getAllByText('Personal').length).toBeGreaterThanOrEqual(1);
    expect(screen.getByLabelText('Personal').props.accessibilityState).toEqual({ selected: true });
    expect(screen.getByText('Games Won')).toBeTruthy();
    expect(screen.getByLabelText('Settings')).toBeTruthy();
    await profileView.unmount();
    expect(globalThis.fetch).not.toHaveBeenCalled();
  });

  it('renders cleanly at narrow phone portrait width (320×568) across all routes', async () => {
    mockUseWindowDimensions.mockReturnValue({ width: 320, height: 568, scale: 2, fontScale: 1 });
    useGameStore.getState().startNewGame('easy');
    await flushPersistence();

    for (const [path, element] of [
      ['/', <HomeRoute key="home" />],
      ['/game', <GameRoute key="game" />],
      ['/settings', <SettingsRoute key="settings" />],
      ['/profile', <ProfileRoute key="profile" />],
    ] as const) {
      mockPathname = path;
      const { unmount } = await render(element);
      await unmount();
    }

    expect(globalThis.fetch).not.toHaveBeenCalled();
  });

  it('keeps gameplay running when persistence write fails', async () => {
    const warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    const failingRepo = {
      ...repo,
      enqueue: () => Promise.reject(new Error('SQLite disk full')),
    };
    setPersistenceRepository(failingRepo);

    expect(() => useGameStore.getState().setSoundEffectsEnabled(false)).not.toThrow();
    await Promise.resolve();
    expect(useGameStore.getState().soundEffectsEnabled).toBe(false);
    expect(warnSpy).toHaveBeenCalledWith('Local persistence write failed:', expect.any(Error));
    warnSpy.mockRestore();
  });
});
