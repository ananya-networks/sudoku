import { act, fireEvent, render, screen } from '@testing-library/react-native';
import type { SQLiteDatabase } from 'expo-sqlite';
import { AppState, type AppStateStatus } from 'react-native';
import GameRoute from '../../app/game';
import {
  createHintInventory,
  MAX_DAILY_EARNED_HINTS,
  MAX_HINT_BALANCE,
  recordWinForHints,
} from '../../domain/sudoku/hints';
import { createDifficultyProgress } from '../../domain/sudoku/progression';
import { createGameSession, MAX_UNDO_STEPS } from '../../domain/sudoku/session';
import { createInitialGameStatusByMode } from '../../domain/sudoku/status';
import { DIFFICULTY_MODES, type DifficultyMode, type GridGeometry, type SudokuPuzzle } from '../../domain/sudoku/types';
import { initializeDatabase } from '../data/database';
import { createSqlitePersistenceRepository, type PersistenceDatabase } from '../data/persistence';
import { flushPersistence, hydrateFromPersistence, setPersistenceRepository, useGameStore } from './gameStore';

const mockDismissTo = jest.fn();
const mockPush = jest.fn();
const mockReplace = jest.fn();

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
    dismissTo: (...args: unknown[]) => mockDismissTo(...args),
    push: (...args: unknown[]) => mockPush(...args),
    replace: (...args: unknown[]) => mockReplace(...args),
  },
  useIsFocused: () => true,
  useLocalSearchParams: () => ({}),
  usePathname: () => '/game',
  Link: ({ children }: { children: React.ReactNode }) => children,
  useNavigation: () => ({ addListener: () => () => undefined }),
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

const geometry9: GridGeometry = { size: 9, box: { rows: 3, columns: 3 } };
const reference9 = [
  [5, 3, 4, 6, 7, 8, 9, 1, 2],
  [6, 7, 2, 1, 9, 5, 3, 4, 8],
  [1, 9, 8, 3, 4, 2, 5, 6, 7],
  [8, 5, 9, 7, 6, 1, 4, 2, 3],
  [4, 2, 6, 8, 5, 3, 7, 9, 1],
  [7, 1, 3, 9, 2, 4, 8, 5, 6],
  [9, 6, 1, 5, 3, 7, 2, 8, 4],
  [2, 8, 7, 4, 1, 9, 6, 3, 5],
  [3, 4, 5, 2, 8, 6, 1, 7, 9],
] as const;

const puzzle9: SudokuPuzzle = {
  id: 'game-route-9x9',
  geometry: geometry9,
  difficulty: 'beginner',
  givens: [
    [5, 3, null, null, 7, null, null, null, null],
    [6, null, null, 1, 9, 5, null, null, null],
    [null, 9, 8, null, null, null, null, 6, null],
    [8, null, null, null, 6, null, null, null, 3],
    [4, null, null, 8, null, 3, null, null, 1],
    [7, null, null, null, 2, null, null, null, 6],
    [null, 6, null, null, null, null, 2, 8, null],
    [null, null, null, 4, 1, 9, null, null, 5],
    [null, null, null, null, 8, null, null, 7, 9],
  ],
  referenceSolution: reference9.map((row) => [...row]),
  solutionCount: 1,
};

function resetStore() {
  setPersistenceRepository(null);
  useGameStore.setState({
    hydrated: true,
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

describe('GameRoute interactive UI and integration', () => {
  let appStateListener: ((state: AppStateStatus) => void) | null = null;
  let originalAddEventListener: typeof AppState.addEventListener;

  beforeEach(() => {
    mockDismissTo.mockClear();
    mockPush.mockClear();
    mockReplace.mockClear();
    resetStore();
    appStateListener = null;
    originalAddEventListener = AppState.addEventListener;
    AppState.addEventListener = jest.fn((event, handler) => {
      if (event === 'change') {
        appStateListener = handler as (state: AppStateStatus) => void;
      }
      return { remove: jest.fn() };
    }) as typeof AppState.addEventListener;
  });

  afterEach(() => {
    AppState.addEventListener = originalAddEventListener;
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  it('pauses the timer when AppState leaves active and resumes when returning', async () => {
    jest.useFakeTimers();
    const originalState = AppState.currentState;
    Object.defineProperty(AppState, 'currentState', { value: 'active', configurable: true });

    try {
      useGameStore.setState({ activeSession: createGameSession(puzzle9) });
      await render(<GameRoute />);
      expect(screen.getByText('00:00')).toBeTruthy();

      await act(async () => {
        jest.advanceTimersByTime(3_000);
      });
      expect(screen.getByText('00:03')).toBeTruthy();

      await act(async () => {
        appStateListener?.('background');
        jest.advanceTimersByTime(10_000);
      });
      expect(useGameStore.getState().getElapsedSeconds()).toBe(3);
      expect(screen.getByText('00:03')).toBeTruthy();

      await act(async () => {
        appStateListener?.('active');
        jest.advanceTimersByTime(2_000);
      });
      expect(screen.getByText('00:05')).toBeTruthy();
    } finally {
      Object.defineProperty(AppState, 'currentState', { value: originalState, configurable: true });
    }
  });

  it('toggles GamePausedOverlay and locks controls and keypad while paused or auto-completing', async () => {
    useGameStore.setState({ activeSession: createGameSession(puzzle9) });
    await render(<GameRoute />);

    // Pause hides board behind Game Paused overlay and disables controls & keypad.
    await fireEvent.press(screen.getByLabelText('Pause timer'));
    expect(screen.getByText('Game Paused')).toBeTruthy();
    expect(screen.getByLabelText('Undo').props.accessibilityState.disabled).toBe(true);
    expect(screen.getByLabelText('Pencil').props.accessibilityState.disabled).toBe(true);
    expect(screen.getByLabelText('Auto Notes').props.accessibilityState.disabled).toBe(true);
    expect(screen.getByLabelText('Smart Hint, 5 remaining').props.accessibilityState.disabled).toBe(true);
    expect(screen.getByLabelText('Digit First').props.accessibilityState.disabled).toBe(true);

    // Resume restores board and enables controls.
    await fireEvent.press(screen.getByLabelText('Resume game'));
    expect(screen.queryByText('Game Paused')).toBeNull();
    expect(screen.getByLabelText('Row 1 Column 3, empty')).toBeTruthy();
    expect(screen.getByLabelText('Smart Hint, 5 remaining').props.accessibilityState.disabled).toBe(false);

    // When Auto Complete is running, controls and board interactions stay locked.
    const runningSession = {
      ...createGameSession(puzzle9),
      state: { ...createGameSession(puzzle9).state, autoComplete: 'running' as const },
    };
    await act(async () => {
      useGameStore.setState({ activeSession: runningSession });
    });
    expect(screen.getByLabelText('Undo').props.accessibilityState.disabled).toBe(true);
    expect(screen.getByLabelText('Pencil').props.accessibilityState.disabled).toBe(true);
    expect(screen.getByLabelText('Auto Notes').props.accessibilityState.disabled).toBe(true);
    expect(screen.getByLabelText('Digit First').props.accessibilityState.disabled).toBe(true);

    await fireEvent.press(screen.getByLabelText('Row 1 Column 3, empty'));
    expect(useGameStore.getState().activeSession?.state.selectedCell).toBeNull();
  });

  it('drives Cell First, Digit First, Smart Hint badge, Undo cap, and Game Over through GameRoute UI', async () => {
    useGameStore.setState({ activeSession: createGameSession(puzzle9) });
    await render(<GameRoute />);

    // Enter a valid digit via Cell First UI.
    expect(screen.getByLabelText('Undo').props.accessibilityState.disabled).toBe(true);
    await fireEvent.press(screen.getByLabelText('Row 1 Column 3, empty'));
    await fireEvent.press(screen.getByLabelText('Digit 4, 7 remaining'));
    expect(screen.getByLabelText('Row 1 Column 3, 4')).toBeTruthy();
    expect(screen.getByLabelText('Undo').props.accessibilityState.disabled).toBe(false);

    // Toggle Digit First and select a keypad digit.
    await fireEvent.press(screen.getByLabelText('Digit First'));
    expect(useGameStore.getState().inputMode).toBe('digit-first');

    // Toggle Auto Notes overlay ON and back OFF.
    await fireEvent.press(screen.getByLabelText('Auto Notes'));
    expect(useGameStore.getState().autoNotesEnabled).toBe(true);
    await fireEvent.press(screen.getByLabelText('Auto Notes'));
    expect(useGameStore.getState().autoNotesEnabled).toBe(false);

    // Smart Hint auto-picks a solvable empty cell and decrements the badge from 5 to 4.
    await fireEvent.press(screen.getByLabelText('Smart Hint, 5 remaining'));
    expect(screen.getByLabelText('Smart Hint, 4 remaining')).toBeTruthy();

    // Perform 11 more reversible valid moves to verify Undo stays capped at MAX_UNDO_STEPS (10).
    await fireEvent.press(screen.getByLabelText('Cell First'));
    let entered = 0;
    for (let row = 0; row < 9 && entered < 11; row += 1) {
      for (let column = 0; column < 9 && entered < 11; column += 1) {
        if (puzzle9.givens[row]?.[column] !== null) continue;
        if (useGameStore.getState().activeSession?.state.entries[row]?.[column] !== null) continue;
        await fireEvent.press(screen.getByLabelText(`Row ${row + 1} Column ${column + 1}, empty`));
        const digit = reference9[row]![column]!;
        const remaining = useGameStore
          .getState()
          .activeSession!.state.puzzle.givens.flat()
          .filter((value) => value === digit).length;
        const enteredCount = useGameStore
          .getState()
          .activeSession!.state.entries.flat()
          .filter((entry) => entry?.validity === 'valid' && entry.value === digit).length;
        await fireEvent.press(screen.getByLabelText(`Digit ${digit}, ${9 - remaining - enteredCount} remaining`));
        entered += 1;
      }
    }
    expect(useGameStore.getState().activeSession?.undoStack).toHaveLength(MAX_UNDO_STEPS);

    // Pressing Undo 10 times empties the stack and disables the Undo button again (hint is not refunded).
    for (let i = 0; i < MAX_UNDO_STEPS; i += 1) {
      await fireEvent.press(screen.getByLabelText('Undo'));
    }
    expect(screen.getByLabelText('Undo').props.accessibilityState.disabled).toBe(true);
    expect(useGameStore.getState().availableHints).toBe(4);

    // Trigger 5 mistakes via UI on a remaining empty cell in the same row as a given to open Game Over modal.
    let targetRow = -1;
    let targetCol = -1;
    let duplicateDigit = -1;
    const activeAfterUndo = useGameStore.getState().activeSession!;
    for (let row = 0; row < 9 && targetRow === -1; row += 1) {
      const rowGiven = puzzle9.givens[row]?.find((value) => value !== null) ?? null;
      if (rowGiven === null) continue;
      for (let column = 0; column < 9; column += 1) {
        if (puzzle9.givens[row]?.[column] === null && activeAfterUndo.state.entries[row]?.[column] === null) {
          targetRow = row;
          targetCol = column;
          duplicateDigit = rowGiven;
          break;
        }
      }
    }
    expect(targetRow).toBeGreaterThanOrEqual(0);
    for (let i = 0; i < 5; i += 1) {
      await fireEvent.press(screen.getByLabelText(`Row ${targetRow + 1} Column ${targetCol + 1}, empty`));
      const enteredDup = useGameStore
        .getState()
        .activeSession!.state.entries.flat()
        .filter((entry) => entry?.validity === 'valid' && entry.value === duplicateDigit).length;
      const givenDup = puzzle9.givens.flat().filter((value) => value === duplicateDigit).length;
      await fireEvent.press(screen.getByLabelText(`Digit ${duplicateDigit}, ${9 - givenDup - enteredDup} remaining`));
      if (i < 4) {
        await fireEvent.press(screen.getByLabelText('Erase'));
      }
    }
    expect(screen.getByText('Game Over')).toBeTruthy();
  });

  it('persists hint earning (1 per 3 wins), daily cap (10), and max balance (25) through SQLite hydration', async () => {
    const sqlite = new DatabaseSync(':memory:');
    const adapter = createNodeSqliteAdapter(sqlite);
    await initializeDatabase(adapter as unknown as SQLiteDatabase);
    const repo = createSqlitePersistenceRepository(adapter);

    try {
      await hydrateFromPersistence(repo);

      const oneBlank: SudokuPuzzle = {
        ...puzzle9,
        id: 'one-blank-hints-9x9',
        givens: reference9.map((row, rowIndex) =>
          row.map((value, columnIndex) => (rowIndex === 0 && columnIndex === 0 ? null : value)),
        ),
      };

      // Win 3 puzzles -> earns 1 hint (5 -> 6).
      for (let i = 0; i < 3; i += 1) {
        const winId = `win-${i}`;
        useGameStore.setState({
          activeSession: createGameSession({ ...oneBlank, id: winId }),
          progressByMode: {
            ...useGameStore.getState().progressByMode,
            beginner: { difficulty: 'beginner', usedPuzzleIds: [winId], assignedPuzzleId: winId },
          },
        });
        useGameStore.getState().tapCell({ row: 0, column: 0 });
        useGameStore.getState().tapDigit(5);
      }
      await flushPersistence();
      expect(useGameStore.getState().hintInventory.balance).toBe(6);
      expect(useGameStore.getState().hintInventory.dailyEarned).toBe(1);

      // Relaunch restores earned hint balance.
      resetStore();
      await hydrateFromPersistence(repo);
      expect(useGameStore.getState().availableHints).toBe(6);
      expect(useGameStore.getState().hintInventory.dailyEarned).toBe(1);

      // Verify daily cap (10) and balance cap (25) persist accurately.
      let capped = createHintInventory(24);
      for (let win = 0; win < 33; win += 1) {
        capped = recordWinForHints(capped, new Date());
      }
      expect(capped.balance).toBe(MAX_HINT_BALANCE);
      expect(capped.dailyEarned).toBe(1);

      let dailyCapped = createHintInventory(0);
      for (let win = 0; win < 33; win += 1) {
        dailyCapped = recordWinForHints(dailyCapped, new Date());
      }
      expect(dailyCapped.dailyEarned).toBe(MAX_DAILY_EARNED_HINTS);
      expect(dailyCapped.balance).toBe(MAX_DAILY_EARNED_HINTS);

      await repo.saveHintInventory(dailyCapped);
      resetStore();
      await hydrateFromPersistence(repo);
      expect(useGameStore.getState().availableHints).toBe(MAX_DAILY_EARNED_HINTS);
      expect(useGameStore.getState().hintInventory.dailyEarned).toBe(MAX_DAILY_EARNED_HINTS);
    } finally {
      setPersistenceRepository(null);
      sqlite.close();
    }
  });
});
