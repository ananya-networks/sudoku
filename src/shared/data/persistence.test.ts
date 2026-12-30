import type { SQLiteDatabase } from 'expo-sqlite';
import { createHintInventory } from '../../domain/sudoku/hints';
import { createDifficultyProgress } from '../../domain/sudoku/progression';
import { createInitialGameStatusByMode } from '../../domain/sudoku/status';
import { DIFFICULTY_MODES, type DifficultyMode } from '../../domain/sudoku/types';
import { flushPersistence, hydrateFromPersistence, setPersistenceRepository, useGameStore } from '../state/gameStore';
import { initializeDatabase } from './database';
import { createSqlitePersistenceRepository, type PersistenceDatabase } from './persistence';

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

function resetInMemoryStore() {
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

function findFirstEditableEmptyCell(givens: readonly (readonly (number | null)[])[]) {
  for (let row = 0; row < givens.length; row += 1) {
    for (let column = 0; column < (givens[row]?.length ?? 0); column += 1) {
      if (givens[row]?.[column] === null) {
        return { row, column };
      }
    }
  }
  throw new Error('Expected an editable empty cell');
}

function findAnyWrongDigit(givens: readonly (readonly (number | null)[])[], cell: { row: number; column: number }) {
  for (let digit = 1; digit <= 9; digit += 1) {
    if (givens[cell.row]?.includes(digit)) {
      return digit;
    }
  }
  return 1;
}

describe('SQLite local persistence and store hydration', () => {
  let sqlite: NodeSqliteDatabase;
  let dbAdapter: PersistenceDatabase;

  beforeEach(async () => {
    resetInMemoryStore();
    sqlite = new DatabaseSync(':memory:');
    dbAdapter = createNodeSqliteAdapter(sqlite);
    await initializeDatabase(dbAdapter as unknown as SQLiteDatabase);
  });

  afterEach(() => {
    setPersistenceRepository(null);
    sqlite.close();
  });

  it('persists settings including input_mode and restores them on relaunch', async () => {
    const repo = createSqlitePersistenceRepository(dbAdapter);
    await hydrateFromPersistence(repo);

    useGameStore.getState().setTheme('midnight');
    useGameStore.getState().setMistakeLimitEnabled(false);
    useGameStore.getState().setSoundEffectsEnabled(false);
    useGameStore.getState().setInputMode('digit-first');
    await flushPersistence();

    resetInMemoryStore();
    const relaunchedRepo = createSqlitePersistenceRepository(dbAdapter);
    await hydrateFromPersistence(relaunchedRepo);

    const restored = useGameStore.getState();
    expect(restored.hydrated).toBe(true);
    expect(restored.theme).toBe('midnight');
    expect(restored.mistakeLimitEnabled).toBe(false);
    expect(restored.soundEffectsEnabled).toBe(false);
    expect(restored.inputMode).toBe('digit-first');

    // Starting a new game preserves the user's configured inputMode setting.
    expect(restored.startNewGame('beginner')).toBe(true);
    expect(useGameStore.getState().inputMode).toBe('digit-first');
    await flushPersistence();
  });

  it('persists an in-progress game, notes, smart hint, and elapsed time while ignoring selectedDigit and undo history', async () => {
    const repo = createSqlitePersistenceRepository(dbAdapter);
    await hydrateFromPersistence(repo);

    expect(useGameStore.getState().startNewGame('easy')).toBe(true);
    const started = useGameStore.getState().activeSession!;
    const puzzleId = started.state.puzzle.id;
    const emptyCell = findFirstEditableEmptyCell(started.state.puzzle.givens);

    useGameStore.getState().setSelectedDigit(7);
    useGameStore.getState().tapCell(emptyCell);
    useGameStore.getState().togglePencil();
    useGameStore.getState().tapDigit(4);
    useGameStore.getState().togglePencil();
    useGameStore.getState().smartHint();

    let fakeNow = Date.now();
    const nowSpy = jest.spyOn(Date, 'now').mockImplementation(() => fakeNow);
    try {
      // Restart timer from known baseline after initial setup actions
      useGameStore.getState().pauseTimer();
      fakeNow += 6_000;
      await flushPersistence();
      // Paused duration does not advance elapsed time
      expect(useGameStore.getState().getElapsedSeconds()).toBe(0);

      useGameStore.getState().resumeTimer();
      fakeNow += 15_000;
      expect(useGameStore.getState().getElapsedSeconds()).toBe(15);
      useGameStore.getState().persistElapsedTime();
      await flushPersistence();
      const rowAtInterval = sqlite.prepare('SELECT elapsed_seconds FROM v1_active_game WHERE id = 1').get() as {
        elapsed_seconds: number;
      };
      expect(rowAtInterval.elapsed_seconds).toBe(15);

      fakeNow += 1_000;
      useGameStore.getState().pauseTimer();
      await flushPersistence();
    } finally {
      nowSpy.mockRestore();
    }

    const beforeRelaunch = useGameStore.getState().activeSession!;
    expect(beforeRelaunch.undoStack.length).toBeGreaterThan(0);
    expect(beforeRelaunch.state.elapsedSeconds).toBe(16);
    expect(beforeRelaunch.state.hintsUsed).toBe(1);

    resetInMemoryStore();
    await hydrateFromPersistence(createSqlitePersistenceRepository(dbAdapter));

    const restored = useGameStore.getState();
    expect(restored.activeSession).not.toBeNull();
    expect(restored.activeSession?.state.puzzle.id).toBe(puzzleId);
    expect(restored.activeSession?.state.completion.status).toBe('in-progress');
    expect(restored.activeSession?.state.elapsedSeconds).toBe(16);
    expect(restored.activeSession?.state.hintsUsed).toBe(1);
    expect(restored.activeSession?.state.entries[emptyCell.row]?.[emptyCell.column]?.source).toBe('hint');
    expect(restored.availableHints).toBe(4);
    expect(restored.selectedDigit).toBeNull();
    expect(restored.activeSession?.undoStack).toEqual([]);
    expect(restored.activeSession?.state.undoDepth).toBe(0);
    expect(restored.progressByMode.easy.assignedPuzzleId).toBe(puzzleId);
    expect(restored.progressByMode.easy.usedPuzzleIds).toContain(puzzleId);
  });

  it('records wins to v1_game_status, increments level, clears active game, and restores stats on relaunch', async () => {
    const repo = createSqlitePersistenceRepository(dbAdapter);
    await hydrateFromPersistence(repo);

    let fakeNow = Date.now();
    let puzzleId = '';
    const nowSpy = jest.spyOn(Date, 'now').mockImplementation(() => fakeNow);
    try {
      expect(useGameStore.getState().startNewGame('beginner')).toBe(true);
      const session = useGameStore.getState().activeSession!;
      const puzzle = session.state.puzzle;
      puzzleId = puzzle.id;
      const solution = puzzle.referenceSolution!;

      fakeNow += 3_000;

      for (let row = 0; row < 9; row += 1) {
        for (let column = 0; column < 9; column += 1) {
          if (puzzle.givens[row]?.[column] === null) {
            useGameStore.getState().tapCell({ row, column });
            useGameStore.getState().tapDigit(solution[row]![column]!);
          }
        }
      }

      expect(useGameStore.getState().activeSession?.state.completion.status).toBe('won');
      expect(useGameStore.getState().activeSession?.state.elapsedSeconds).toBe(3);
      expect(useGameStore.getState().gameStatusByMode.beginner.bestTimeSeconds).toBe(3);
      expect(useGameStore.getState().levelsByMode.beginner).toBe(2);
    } finally {
      nowSpy.mockRestore();
    }
    await flushPersistence();

    resetInMemoryStore();
    await hydrateFromPersistence(createSqlitePersistenceRepository(dbAdapter));

    const restored = useGameStore.getState();
    expect(restored.activeSession).toBeNull();
    expect(restored.levelsByMode.beginner).toBe(2);
    expect(restored.gameStatusByMode.beginner).toEqual({
      mode: 'beginner',
      gamesWon: 1,
      perfectWins: 1,
      bestTimeSeconds: 3,
    });
    expect(restored.progressByMode.beginner.assignedPuzzleId).toBeNull();
    expect(restored.progressByMode.beginner.usedPuzzleIds).toEqual([puzzleId]);
  });

  it('does not persist lost attempts, keeps puzzle for Restart, and clears assignedPuzzleId on New Game or Back to Home', async () => {
    const repo = createSqlitePersistenceRepository(dbAdapter);
    await hydrateFromPersistence(repo);

    expect(useGameStore.getState().startNewGame('medium')).toBe(true);
    const firstPuzzleId = useGameStore.getState().activeSession!.state.puzzle.id;
    const givens = useGameStore.getState().activeSession!.state.puzzle.givens;
    const emptyCell = findFirstEditableEmptyCell(givens);
    const wrongDigit = findAnyWrongDigit(givens, emptyCell);

    for (let i = 0; i < 5; i += 1) {
      useGameStore.getState().tapCell(emptyCell);
      useGameStore.getState().tapDigit(wrongDigit);
      if (i < 4) {
        useGameStore.getState().eraseSelected();
      }
    }

    expect(useGameStore.getState().activeSession?.state.completion.status).toBe('lost');
    await flushPersistence();

    const activeRow = sqlite.prepare('SELECT id FROM v1_active_game WHERE id = 1').get();
    expect(activeRow).toBeUndefined();

    // Restart keeps the same puzzle ID and creates a fresh in-progress save.
    useGameStore.getState().restartActiveGame();
    expect(useGameStore.getState().activeSession?.state.puzzle.id).toBe(firstPuzzleId);
    expect(useGameStore.getState().activeSession?.state.completion.status).toBe('in-progress');
    await flushPersistence();

    // Back to Home (abandonActiveGame) clears both v1_active_game and assigned_puzzle_id.
    useGameStore.getState().abandonActiveGame();
    expect(useGameStore.getState().progressByMode.medium.assignedPuzzleId).toBeNull();
    await flushPersistence();

    resetInMemoryStore();
    await hydrateFromPersistence(createSqlitePersistenceRepository(dbAdapter));

    expect(useGameStore.getState().activeSession).toBeNull();
    expect(useGameStore.getState().gameStatusByMode.medium.gamesWon).toBe(0);
    expect(useGameStore.getState().progressByMode.medium.assignedPuzzleId).toBeNull();
    expect(useGameStore.getState().progressByMode.medium.usedPuzzleIds).toEqual([firstPuzzleId]);

    // Starting a new game picks a different puzzle from the pool.
    expect(useGameStore.getState().startNewGame('medium')).toBe(true);
    expect(useGameStore.getState().activeSession?.state.puzzle.id).not.toBe(firstPuzzleId);
    await flushPersistence();
  });

  it('ignores corrupted active_game rows and cleans up unknown puzzle IDs on hydration', async () => {
    sqlite.exec(`
      UPDATE v1_settings SET theme_id = 'sage' WHERE id = 1;
      UPDATE v1_mode_progress SET used_puzzle_ids_json = '["nonexistent"]', assigned_puzzle_id = 'nonexistent' WHERE mode = 'hard';
      INSERT INTO v1_active_game (id, puzzle_id, mode, entries_json, notes_json, selected_cell_index, pencil_enabled, elapsed_seconds, score, mistakes, hints_used, updated_at) VALUES (1, 'missing-id', 'hard', 'bad-json', '[]', NULL, 0, 12, 500, 0, 0, '2026-12-24T00:00:00.000Z');
    `);

    await initializeDatabase(dbAdapter as unknown as SQLiteDatabase);
    await hydrateFromPersistence(createSqlitePersistenceRepository(dbAdapter));

    expect(useGameStore.getState().theme).toBe('sage');
    expect(useGameStore.getState().inputMode).toBe('cell-first');
    expect(useGameStore.getState().activeSession).toBeNull();
    expect(useGameStore.getState().progressByMode.hard.assignedPuzzleId).toBeNull();
    expect(useGameStore.getState().progressByMode.hard.usedPuzzleIds).toEqual([]);
    expect(sqlite.prepare('SELECT id FROM v1_active_game WHERE id = 1').get()).toBeUndefined();
  });

  it('does not load any puzzle pool during hydration when no active or used mode progress exists', async () => {
    const isolatedDb = new DatabaseSync(':memory:');
    const isolatedAdapter = createNodeSqliteAdapter(isolatedDb);
    await initializeDatabase(isolatedAdapter as unknown as SQLiteDatabase);

    try {
      await jest.isolateModulesAsync(async () => {
        /* eslint-disable @typescript-eslint/no-require-imports */
        const { getLoadedCatalogModes } = require('./catalog') as typeof import('./catalog');
        const { hydrateFromPersistence: hydrateIsolated, setPersistenceRepository: setIsolatedRepo } =
          require('../state/gameStore') as typeof import('../state/gameStore');
        const { createSqlitePersistenceRepository: createIsolatedRepo } =
          require('./persistence') as typeof import('./persistence');
        /* eslint-enable @typescript-eslint/no-require-imports */

        await hydrateIsolated(createIsolatedRepo(isolatedAdapter));
        expect(getLoadedCatalogModes()).toEqual([]);
        setIsolatedRepo(null);
      });
    } finally {
      isolatedDb.close();
    }
  });

  it('loads only the active mode catalog pool during hydration when multiple modes have used progress', async () => {
    const isolatedDb = new DatabaseSync(':memory:');
    const isolatedAdapter = createNodeSqliteAdapter(isolatedDb);
    await initializeDatabase(isolatedAdapter as unknown as SQLiteDatabase);

    const fs = jest.requireActual<{ readFileSync(path: string, encoding: string): string }>('node:fs');
    const easyPool = JSON.parse(fs.readFileSync('src/shared/data/catalog/easy.json', 'utf8')) as {
      id: string;
      difficulty: string;
    }[];
    const sampleEasyId = easyPool[0]!.id;

    isolatedDb.exec(`
      UPDATE v1_mode_progress SET used_puzzle_ids_json = '["some-hard-id"]' WHERE mode = 'hard';
      UPDATE v1_mode_progress SET used_puzzle_ids_json = '["some-expert-id"]' WHERE mode = 'expert';
      UPDATE v1_mode_progress SET used_puzzle_ids_json = '["${sampleEasyId}"]', assigned_puzzle_id = '${sampleEasyId}' WHERE mode = 'easy';
      INSERT INTO v1_active_game (id, puzzle_id, mode, entries_json, notes_json, selected_cell_index, pencil_enabled, elapsed_seconds, score, mistakes, hints_used, updated_at) VALUES (1, '${sampleEasyId}', 'easy', '${JSON.stringify(Array.from({ length: 9 }, () => Array(9).fill(null)))}', '${JSON.stringify(Array.from({ length: 9 }, () => Array.from({ length: 9 }, () => [])))}', NULL, 0, 5, 350, 0, 0, '2026-12-24T00:00:00.000Z');
    `);

    try {
      await jest.isolateModulesAsync(async () => {
        /* eslint-disable @typescript-eslint/no-require-imports */
        const { getLoadedCatalogModes } = require('./catalog') as typeof import('./catalog');
        const {
          hydrateFromPersistence: hydrateIsolated,
          setPersistenceRepository: setIsolatedRepo,
          useGameStore: isolatedStore,
        } = require('../state/gameStore') as typeof import('../state/gameStore');
        const { createSqlitePersistenceRepository: createIsolatedRepo } =
          require('./persistence') as typeof import('./persistence');
        /* eslint-enable @typescript-eslint/no-require-imports */

        await hydrateIsolated(createIsolatedRepo(isolatedAdapter));
        expect(getLoadedCatalogModes()).toEqual(['easy']);
        expect(isolatedStore.getState().activeSession?.state.puzzle.id).toBe(sampleEasyId);
        expect(isolatedStore.getState().progressByMode.hard.usedPuzzleIds).toEqual(['some-hard-id']);
        expect(isolatedStore.getState().progressByMode.expert.usedPuzzleIds).toEqual(['some-expert-id']);
        setIsolatedRepo(null);
      });
    } finally {
      isolatedDb.close();
    }
  });

  it('syncs elapsedSeconds on non-entry saveActiveGame actions and mistake-limit loss toggle', async () => {
    const repo = createSqlitePersistenceRepository(dbAdapter);
    await hydrateFromPersistence(repo);

    let fakeNow = Date.now();
    const nowSpy = jest.spyOn(Date, 'now').mockImplementation(() => fakeNow);
    try {
      expect(useGameStore.getState().startNewGame('easy')).toBe(true);
      const givens = useGameStore.getState().activeSession!.state.puzzle.givens;
      const emptyCell = findFirstEditableEmptyCell(givens);
      const wrongDigit = findAnyWrongDigit(givens, emptyCell);

      // 15s checkpoint saves 15; subsequent togglePencil at 18s must keep SQLite at 18 (not revert to 0/15).
      fakeNow += 15_000;
      useGameStore.getState().persistElapsedTime();
      await flushPersistence();

      fakeNow += 3_000;
      useGameStore.getState().togglePencil();
      await flushPersistence();

      expect(useGameStore.getState().activeSession?.state.elapsedSeconds).toBe(18);
      const rowAfterToggle = sqlite.prepare('SELECT elapsed_seconds FROM v1_active_game WHERE id = 1').get() as {
        elapsed_seconds: number;
      };
      expect(rowAfterToggle.elapsed_seconds).toBe(18);

      // Disable mistake limit, accumulate 5 mistakes, advance 4s to 22s, and trigger loss via setMistakeLimitEnabled(true).
      useGameStore.getState().togglePencil();
      useGameStore.getState().setMistakeLimitEnabled(false);
      for (let i = 0; i < 5; i += 1) {
        useGameStore.getState().tapCell(emptyCell);
        useGameStore.getState().tapDigit(wrongDigit);
        if (i < 4) {
          useGameStore.getState().eraseSelected();
        }
      }
      expect(useGameStore.getState().activeSession?.state.completion.status).toBe('in-progress');

      // Enable Auto Notes and a temporary selectedDigit before triggering loss via setMistakeLimitEnabled(true).
      useGameStore.getState().autoNotes();
      useGameStore.getState().setSelectedDigit(1);
      expect(useGameStore.getState().autoNotesEnabled).toBe(true);
      expect(useGameStore.getState().autoNotesGrid).not.toBeNull();
      expect(useGameStore.getState().selectedDigit).toBe(1);

      fakeNow += 4_000;
      useGameStore.getState().setMistakeLimitEnabled(true);
      await flushPersistence();

      const lostSession = useGameStore.getState().activeSession;
      expect(lostSession?.state.completion.status).toBe('lost');
      expect(lostSession?.state.elapsedSeconds).toBe(22);
      expect(useGameStore.getState().autoNotesEnabled).toBe(false);
      expect(useGameStore.getState().autoNotesGrid).toBeNull();
      expect(useGameStore.getState().selectedDigit).toBeNull();
      expect(useGameStore.getState().inputTooltip).toBeNull();

      // Timer stops on loss.
      fakeNow += 10_000;
      expect(useGameStore.getState().getElapsedSeconds()).toBe(22);
    } finally {
      nowSpy.mockRestore();
    }
  });

  it('does not queue SQLite writes on pure cell or digit-first keypad selection taps', async () => {
    const repo = createSqlitePersistenceRepository(dbAdapter);
    const saveActiveGameSpy = jest.spyOn(repo, 'saveActiveGame');
    const saveSettingsSpy = jest.spyOn(repo, 'saveSettings');
    await hydrateFromPersistence(repo);

    expect(useGameStore.getState().startNewGame('easy')).toBe(true);
    await flushPersistence();
    saveActiveGameSpy.mockClear();

    const givens = useGameStore.getState().activeSession!.state.puzzle.givens;
    const emptyCell = findFirstEditableEmptyCell(givens);
    let givenCell: { row: number; column: number } | null = null;
    for (let row = 0; row < 9 && !givenCell; row += 1) {
      for (let column = 0; column < 9; column += 1) {
        if (givens[row]?.[column] !== null) {
          givenCell = { row, column };
          break;
        }
      }
    }

    // Cell-first selection tap should not write to SQLite.
    useGameStore.getState().tapCell(emptyCell);
    await flushPersistence();
    expect(saveActiveGameSpy).not.toHaveBeenCalled();

    // Switch to digit-first (persists v1_settings only, not v1_active_game), then verify pure keypad/given selection taps do not write.
    useGameStore.getState().setInputMode('digit-first');
    await flushPersistence();
    expect(saveSettingsSpy).toHaveBeenCalledTimes(1);
    expect(saveActiveGameSpy).not.toHaveBeenCalled();
    saveActiveGameSpy.mockClear();

    useGameStore.getState().tapDigit(1);
    useGameStore.getState().tapDigit(1);
    if (givenCell) {
      useGameStore.getState().tapCell(givenCell);
    }
    await flushPersistence();
    expect(saveActiveGameSpy).not.toHaveBeenCalled();

    // Toggling Auto Notes ON and editing a candidate digit stays in memory only: does not write to SQLite and resets on relaunch.
    useGameStore.getState().autoNotes();
    expect(useGameStore.getState().autoNotesEnabled).toBe(true);
    expect(useGameStore.getState().autoNotesGrid).not.toBeNull();
    const activePuzzle = useGameStore.getState().activeSession?.state.puzzle;
    const autoNotesCell = activePuzzle ? findFirstEditableEmptyCell(activePuzzle.givens) : null;
    if (autoNotesCell) {
      const candidate = useGameStore.getState().autoNotesGrid?.[autoNotesCell.row]?.[autoNotesCell.column]?.[0];
      if (candidate !== undefined) {
        useGameStore.getState().togglePencil();
        await flushPersistence();
        saveActiveGameSpy.mockClear();
        // Currently in digit-first mode: tap digit first, then tap cell.
        useGameStore.getState().tapDigit(candidate);
        useGameStore.getState().tapCell(autoNotesCell);
        expect(useGameStore.getState().autoNotesGrid?.[autoNotesCell.row]?.[autoNotesCell.column]).not.toContain(
          candidate,
        );
      }
    }
    await flushPersistence();
    expect(saveActiveGameSpy).not.toHaveBeenCalled();

    resetInMemoryStore();
    await hydrateFromPersistence(createSqlitePersistenceRepository(dbAdapter));
    expect(useGameStore.getState().autoNotesEnabled).toBe(false);
    expect(useGameStore.getState().autoNotesGrid).toBeNull();
  });

  it('does not bind persistenceRepository when loadSnapshot fails during hydration', async () => {
    const saveSettingsSpy = jest.fn(async () => undefined);
    const failingRepo = {
      ...createSqlitePersistenceRepository(dbAdapter),
      loadSnapshot: jest.fn(async () => {
        throw new Error('Transient SQLite read error');
      }),
      saveSettings: saveSettingsSpy,
    };

    await expect(hydrateFromPersistence(failingRepo)).rejects.toThrow('Transient SQLite read error');
    useGameStore.getState().setTheme('midnight');
    await flushPersistence();
    expect(saveSettingsSpy).not.toHaveBeenCalled();
  });

  it('persists bonusScore, streakCount, lastCorrectElapsedSeconds, and creditedStreakCellKeys across relaunch', async () => {
    const repo = createSqlitePersistenceRepository(dbAdapter);
    await hydrateFromPersistence(repo);

    expect(useGameStore.getState().startNewGame('beginner')).toBe(true);
    const puzzle = useGameStore.getState().activeSession!.state.puzzle;
    const emptyCells: { row: number; column: number; digit: number }[] = [];
    for (let row = 0; row < 9 && emptyCells.length < 2; row += 1) {
      for (let column = 0; column < 9 && emptyCells.length < 2; column += 1) {
        if (puzzle.givens[row]?.[column] === null) {
          const digit = puzzle.referenceSolution?.[row]?.[column];
          if (typeof digit === 'number') {
            emptyCells.push({ row, column, digit });
          }
        }
      }
    }
    expect(emptyCells).toHaveLength(2);

    const [first, second] = emptyCells as [
      { row: number; column: number; digit: number },
      { row: number; column: number; digit: number },
    ];
    useGameStore.getState().tapCell({ row: first.row, column: first.column });
    useGameStore.getState().tapDigit(first.digit);
    useGameStore.getState().tapCell({ row: second.row, column: second.column });
    useGameStore.getState().tapDigit(second.digit);
    await flushPersistence();

    const beforeRelaunch = useGameStore.getState().activeSession!;
    expect(beforeRelaunch.state.bonusScore).toBe(20);
    expect(beforeRelaunch.state.streakCount).toBe(2);
    expect(beforeRelaunch.creditedStreakCellKeys).toEqual([
      `${first.row}:${first.column}`,
      `${second.row}:${second.column}`,
    ]);

    resetInMemoryStore();
    await hydrateFromPersistence(createSqlitePersistenceRepository(dbAdapter));

    const restored = useGameStore.getState().activeSession!;
    expect(restored.state.score).toBe(beforeRelaunch.state.score);
    expect(restored.state.bonusScore).toBe(20);
    expect(restored.state.streakCount).toBe(2);
    expect(restored.state.lastCorrectElapsedSeconds).toBe(beforeRelaunch.state.lastCorrectElapsedSeconds);
    expect(restored.creditedStreakCellKeys).toEqual([`${first.row}:${first.column}`, `${second.row}:${second.column}`]);
    expect(restored.lastScoreFeedback).toBeNull();

    // Erasing and re-entering a previously credited cell after relaunch awards +0.
    useGameStore.getState().tapCell({ row: second.row, column: second.column });
    useGameStore.getState().eraseSelected();
    useGameStore.getState().tapDigit(second.digit);
    await flushPersistence();
    const afterReenter = useGameStore.getState().activeSession!;
    expect(afterReenter.state.score).toBe(beforeRelaunch.state.score);
    expect(afterReenter.state.bonusScore).toBe(20);
    expect(afterReenter.lastScoreFeedback).toBeNull();
  });

  it('runs loadSnapshot cleanup writes atomically inside a single transaction and serializes via enqueue (SUDOKU-004)', async () => {
    sqlite.exec(`
      UPDATE v1_mode_progress SET used_puzzle_ids_json = '["orphan-id"]', assigned_puzzle_id = 'orphan-id' WHERE mode = 'easy';
      INSERT INTO v1_active_game (id, puzzle_id, mode, entries_json, notes_json, selected_cell_index, pencil_enabled, elapsed_seconds, score, mistakes, hints_used, updated_at) VALUES (1, 'missing-id', 'hard', 'bad-json', '[]', NULL, 0, 12, 500, 0, 0, '2026-12-24T00:00:00.000Z');
    `);

    const txSpy = jest.spyOn(dbAdapter, 'withTransactionAsync');
    const origRunAsync = dbAdapter.runAsync.bind(dbAdapter);
    const runSpy = jest.spyOn(dbAdapter, 'runAsync').mockImplementation(async (sql, ...params) => {
      if (sql.includes('UPDATE v1_mode_progress')) {
        throw new Error('Simulated mid-cleanup failure');
      }
      return origRunAsync(sql, ...params);
    });

    const repo = createSqlitePersistenceRepository(dbAdapter);
    const emptyPools = () => [];

    // Failing saveModeProgress rolls back clearActiveGame too (both remain unchanged).
    await expect(repo.loadSnapshot(emptyPools)).rejects.toThrow('Simulated mid-cleanup failure');
    expect(txSpy).toHaveBeenCalledTimes(1);
    expect(sqlite.prepare('SELECT puzzle_id FROM v1_active_game WHERE id = 1').get()).toEqual({
      puzzle_id: 'missing-id',
    });
    expect(sqlite.prepare("SELECT assigned_puzzle_id FROM v1_mode_progress WHERE mode = 'easy'").get()).toEqual({
      assigned_puzzle_id: 'orphan-id',
    });

    // When cleanup succeeds, loadSnapshot serializes behind an already-queued write.
    runSpy.mockRestore();
    txSpy.mockClear();
    const order: string[] = [];
    let releaseQueuedWrite!: () => void;
    const queuedGate = new Promise<void>((resolve) => {
      releaseQueuedWrite = resolve;
    });
    const queuedPromise = repo.enqueue(async () => {
      order.push('queued-start');
      await queuedGate;
      await repo.saveSettings({
        mistakeLimitEnabled: true,
        mistakeLimit: 5,
        soundEffectsEnabled: false,
        inputMode: 'digit-first',
        theme: 'rose',
      });
      order.push('queued-end');
    });
    const loadPromise = repo.loadSnapshot(emptyPools).then((snapshot) => {
      order.push('load-end');
      return snapshot;
    });

    await Promise.resolve();
    expect(order).toEqual(['queued-start']);
    releaseQueuedWrite();
    await queuedPromise;
    const snapshot = await loadPromise;

    expect(order).toEqual(['queued-start', 'queued-end', 'load-end']);
    expect(snapshot.settings.theme).toBe('rose');
    expect(snapshot.settings.inputMode).toBe('digit-first');
    expect(txSpy).toHaveBeenCalledTimes(1);
    expect(sqlite.prepare('SELECT id FROM v1_active_game WHERE id = 1').get()).toBeUndefined();
    expect(sqlite.prepare("SELECT assigned_puzzle_id FROM v1_mode_progress WHERE mode = 'easy'").get()).toEqual({
      assigned_puzzle_id: null,
    });
  });
});
