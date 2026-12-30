import { isWinningBoard } from '../../domain/sudoku/engine';
import {
  createHintInventory,
  MAX_DAILY_EARNED_HINTS,
  MAX_HINT_BALANCE,
  WINS_PER_HINT,
  type HintInventory,
} from '../../domain/sudoku/hints';
import { createDifficultyProgress } from '../../domain/sudoku/progression';
import { DEFAULT_MISTAKE_LIMIT, type GameSession } from '../../domain/sudoku/session';
import { createModeGameStatus } from '../../domain/sudoku/status';
import {
  DIFFICULTY_MODES,
  type CellPosition,
  type DifficultyMode,
  type DifficultyProgress,
  type EntriesGrid,
  type EntrySource,
  type EntryValidity,
  type ModeGameStatus,
  type NotesGrid,
  type PlayerEntry,
  type SudokuPuzzle,
} from '../../domain/sudoku/types';
import type { ThemeId } from '../theme/tokens';

export type InputMode = 'cell-first' | 'digit-first';
export type PersistedInputMode = 'cell_first' | 'number_first';

export interface PersistedSettings {
  readonly mistakeLimitEnabled: boolean;
  readonly mistakeLimit: number;
  readonly soundEffectsEnabled: boolean;
  readonly inputMode: InputMode;
  readonly theme: ThemeId;
}

export interface PersistedSnapshot {
  readonly settings: PersistedSettings;
  readonly hintInventory: HintInventory;
  readonly progressByMode: Record<DifficultyMode, DifficultyProgress>;
  readonly gameStatusByMode: Record<DifficultyMode, ModeGameStatus>;
  readonly levelsByMode: Record<DifficultyMode, number>;
  readonly activeSession: GameSession | null;
  readonly pencilEnabled: boolean;
}

export interface SQLiteRunParams {
  readonly [index: number]: string | number | null;
}

/** Narrow structural subset of Expo SQLiteDatabase used for persistence and tests. */
export interface PersistenceDatabase {
  execAsync(source: string): Promise<void>;
  runAsync(source: string, ...params: (string | number | null)[]): Promise<unknown>;
  getFirstAsync<T>(source: string, ...params: (string | number | null)[]): Promise<T | null>;
  getAllAsync<T>(source: string, ...params: (string | number | null)[]): Promise<T[]>;
  withTransactionAsync(task: () => Promise<void>): Promise<void>;
}

interface SettingsRow {
  mistake_limit_enabled: number;
  mistake_limit: number;
  sound_effects_enabled: number;
  input_mode: string | null;
  theme_id: string;
}

interface HintInventoryRow {
  balance: number;
  wins_toward_next_hint: number;
  daily_earned: number;
  daily_earned_on: string | null;
}

interface ModeProgressRow {
  mode: string;
  used_puzzle_ids_json: string;
  assigned_puzzle_id: string | null;
}

interface GameStatusRow {
  mode: string;
  games_won: number;
  perfect_wins: number;
  best_time_seconds: number | null;
}

interface ActiveGameRow {
  puzzle_id: string;
  mode: string;
  entries_json: string;
  notes_json: string;
  selected_cell_index: number | null;
  pencil_enabled: number;
  elapsed_seconds: number;
  score: number;
  bonus_score: number;
  streak_count: number;
  last_correct_elapsed_seconds: number | null;
  credited_streak_cell_keys_json: string;
  mistakes: number;
  hints_used: number;
}

const VALID_THEMES: readonly ThemeId[] = ['default', 'midnight', 'warm-cream', 'sage', 'rose', 'lavender'];

export function toPersistedInputMode(mode: InputMode): PersistedInputMode {
  return mode === 'digit-first' ? 'number_first' : 'cell_first';
}

export function fromPersistedInputMode(value: unknown): InputMode {
  return value === 'number_first' ? 'digit-first' : 'cell-first';
}

export type CatalogPoolSource =
  Record<DifficultyMode, readonly SudokuPuzzle[]> | ((mode: DifficultyMode) => readonly SudokuPuzzle[]);

function resolveModePool(source: CatalogPoolSource, mode: DifficultyMode): readonly SudokuPuzzle[] {
  return typeof source === 'function' ? source(mode) : (source[mode] ?? []);
}

export interface SudokuPersistenceRepository {
  loadSnapshot(pools: CatalogPoolSource): Promise<PersistedSnapshot>;
  saveSettings(settings: PersistedSettings): Promise<void>;
  saveHintInventory(inventory: HintInventory): Promise<void>;
  saveModeProgress(progress: DifficultyProgress): Promise<void>;
  saveGameStatus(status: ModeGameStatus): Promise<void>;
  saveActiveGame(session: GameSession, pencilEnabled: boolean): Promise<void>;
  saveActiveGameElapsedSeconds(puzzleId: string, elapsedSeconds: number): Promise<void>;
  clearActiveGame(): Promise<void>;
  runInTransaction(task: () => Promise<void>): Promise<void>;
  enqueue(task: () => Promise<void>): Promise<void>;
  flush(): Promise<void>;
}

/** Create a SQLite-backed persistence repository with serialized async writes. */
export function createSqlitePersistenceRepository(database: PersistenceDatabase): SudokuPersistenceRepository {
  let queue: Promise<void> = Promise.resolve();

  const enqueue = (task: () => Promise<void>): Promise<void> => {
    const next = queue.then(task, task);
    queue = next.catch(() => undefined);
    return next;
  };

  const saveSettings = async (settings: PersistedSettings): Promise<void> => {
    await database.runAsync(
      `UPDATE v1_settings
       SET mistake_limit_enabled = ?,
           mistake_limit = ?,
           sound_effects_enabled = ?,
           input_mode = ?,
           theme_id = ?
       WHERE id = 1`,
      settings.mistakeLimitEnabled ? 1 : 0,
      normalizeMistakeLimit(settings.mistakeLimit),
      settings.soundEffectsEnabled ? 1 : 0,
      toPersistedInputMode(settings.inputMode),
      normalizeTheme(settings.theme),
    );
  };

  const saveHintInventory = async (inventory: HintInventory): Promise<void> => {
    await database.runAsync(
      `UPDATE v1_hint_inventory
       SET balance = ?,
           wins_toward_next_hint = ?,
           daily_earned = ?,
           daily_earned_on = ?
       WHERE id = 1`,
      clampInt(inventory.balance, 0, MAX_HINT_BALANCE),
      clampInt(inventory.winsTowardNextHint, 0, WINS_PER_HINT - 1),
      clampInt(inventory.dailyEarned, 0, MAX_DAILY_EARNED_HINTS),
      inventory.dailyEarnedOn,
    );
  };

  const saveModeProgress = async (progress: DifficultyProgress): Promise<void> => {
    await database.runAsync(
      `UPDATE v1_mode_progress
       SET used_puzzle_ids_json = ?,
           assigned_puzzle_id = ?
       WHERE mode = ?`,
      JSON.stringify(progress.usedPuzzleIds),
      progress.assignedPuzzleId,
      progress.difficulty,
    );
  };

  const saveGameStatus = async (status: ModeGameStatus): Promise<void> => {
    const gamesWon = clampNonNegativeInt(status.gamesWon);
    const perfectWins = Math.min(gamesWon, clampNonNegativeInt(status.perfectWins));
    const bestTimeSeconds = status.bestTimeSeconds === null ? null : clampNonNegativeInt(status.bestTimeSeconds);

    await database.runAsync(
      `UPDATE v1_game_status
       SET games_won = ?,
           perfect_wins = ?,
           best_time_seconds = ?
       WHERE mode = ?`,
      gamesWon,
      perfectWins,
      bestTimeSeconds,
      status.mode,
    );
  };

  const saveActiveGame = async (session: GameSession, pencilEnabled: boolean): Promise<void> => {
    if (session.state.completion.status !== 'in-progress') {
      return;
    }

    const size = session.state.puzzle.geometry.size;
    const selectedCellIndex = session.state.selectedCell
      ? session.state.selectedCell.row * size + session.state.selectedCell.column
      : null;

    await database.runAsync(
      `INSERT OR REPLACE INTO v1_active_game (
         id,
         puzzle_id,
         mode,
         entries_json,
         notes_json,
         selected_cell_index,
         pencil_enabled,
         elapsed_seconds,
         score,
         bonus_score,
         streak_count,
         last_correct_elapsed_seconds,
         credited_streak_cell_keys_json,
         mistakes,
         hints_used,
         updated_at
       ) VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      session.state.puzzle.id,
      session.state.puzzle.difficulty,
      JSON.stringify(session.state.entries),
      JSON.stringify(session.state.notes),
      selectedCellIndex,
      pencilEnabled ? 1 : 0,
      clampNonNegativeInt(session.state.elapsedSeconds),
      clampNonNegativeInt(session.state.score),
      clampNonNegativeInt(session.state.bonusScore),
      clampNonNegativeInt(session.state.streakCount),
      session.state.lastCorrectElapsedSeconds === null
        ? null
        : clampNonNegativeInt(session.state.lastCorrectElapsedSeconds),
      JSON.stringify(session.creditedStreakCellKeys ?? []),
      clampNonNegativeInt(session.state.mistakes),
      clampNonNegativeInt(session.state.hintsUsed),
      new Date().toISOString(),
    );
  };

  const saveActiveGameElapsedSeconds = async (puzzleId: string, elapsedSeconds: number): Promise<void> => {
    await database.runAsync(
      `UPDATE v1_active_game
       SET elapsed_seconds = ?,
           updated_at = ?
       WHERE id = 1 AND puzzle_id = ?`,
      clampNonNegativeInt(elapsedSeconds),
      new Date().toISOString(),
      puzzleId,
    );
  };

  const clearActiveGame = async (): Promise<void> => {
    await database.runAsync('DELETE FROM v1_active_game WHERE id = 1');
  };

  const loadSnapshot = async (poolSource: CatalogPoolSource): Promise<PersistedSnapshot> => {
    let snapshot!: PersistedSnapshot;
    await enqueue(async () => {
      const settingsRow = await database.getFirstAsync<SettingsRow>(
        'SELECT mistake_limit_enabled, mistake_limit, sound_effects_enabled, input_mode, theme_id FROM v1_settings WHERE id = 1',
      );
      const settings: PersistedSettings = {
        mistakeLimitEnabled: settingsRow ? settingsRow.mistake_limit_enabled !== 0 : true,
        mistakeLimit: settingsRow ? normalizeMistakeLimit(settingsRow.mistake_limit) : DEFAULT_MISTAKE_LIMIT,
        soundEffectsEnabled: settingsRow ? settingsRow.sound_effects_enabled !== 0 : true,
        inputMode: fromPersistedInputMode(settingsRow?.input_mode),
        theme: normalizeTheme(settingsRow?.theme_id),
      };

      const hintRow = await database.getFirstAsync<HintInventoryRow>(
        'SELECT balance, wins_toward_next_hint, daily_earned, daily_earned_on FROM v1_hint_inventory WHERE id = 1',
      );
      const defaults = createHintInventory();
      const hintInventory: HintInventory = hintRow
        ? {
            balance: clampInt(hintRow.balance, 0, MAX_HINT_BALANCE),
            winsTowardNextHint: clampInt(hintRow.wins_toward_next_hint, 0, WINS_PER_HINT - 1),
            dailyEarned: clampInt(hintRow.daily_earned, 0, MAX_DAILY_EARNED_HINTS),
            dailyEarnedOn: typeof hintRow.daily_earned_on === 'string' ? hintRow.daily_earned_on : null,
          }
        : defaults;

      const activeRow = await database.getFirstAsync<ActiveGameRow>(
        `SELECT puzzle_id, mode, entries_json, notes_json, selected_cell_index, pencil_enabled, elapsed_seconds, score, bonus_score, streak_count, last_correct_elapsed_seconds, credited_streak_cell_keys_json, mistakes, hints_used
         FROM v1_active_game WHERE id = 1`,
      );

      const activeMode = activeRow && isDifficultyMode(activeRow.mode) ? activeRow.mode : null;
      const loadedActivePool = activeMode ? resolveModePool(poolSource, activeMode) : null;
      const activeSession = activeRow
        ? restoreActiveSession(activeRow, poolSource, settings, hintInventory.balance, loadedActivePool)
        : null;
      const shouldClearActiveGame = Boolean(activeRow && !activeSession);

      const progressRows = await database.getAllAsync<ModeProgressRow>(
        'SELECT mode, used_puzzle_ids_json, assigned_puzzle_id FROM v1_mode_progress',
      );
      const progressByMode = Object.fromEntries(
        DIFFICULTY_MODES.map((mode) => [mode, createDifficultyProgress(mode)]),
      ) as Record<DifficultyMode, DifficultyProgress>;

      for (const row of progressRows) {
        if (!isDifficultyMode(row.mode)) {
          continue;
        }
        const hasUsedIds = row.used_puzzle_ids_json.trim() !== '[]';
        const hasAssignedId = typeof row.assigned_puzzle_id === 'string' && row.assigned_puzzle_id.length > 0;
        if (!hasUsedIds && !hasAssignedId) {
          progressByMode[row.mode] = createDifficultyProgress(row.mode);
          continue;
        }

        // Only validate against the catalog when that mode's pool is already loaded
        // for the active game; assignNextPuzzle prunes stale IDs lazily for other modes.
        const validIds =
          activeMode === row.mode && loadedActivePool ? new Set(loadedActivePool.map((puzzle) => puzzle.id)) : null;
        const usedPuzzleIds = parseUsedPuzzleIds(row.used_puzzle_ids_json, validIds);
        const assignedPuzzleId =
          typeof row.assigned_puzzle_id === 'string' && (validIds === null || validIds.has(row.assigned_puzzle_id))
            ? row.assigned_puzzle_id
            : null;
        progressByMode[row.mode] = {
          difficulty: row.mode,
          usedPuzzleIds,
          assignedPuzzleId,
        };
      }

      const statusRows = await database.getAllAsync<GameStatusRow>(
        'SELECT mode, games_won, perfect_wins, best_time_seconds FROM v1_game_status',
      );
      const gameStatusByMode = Object.fromEntries(
        DIFFICULTY_MODES.map((mode) => [mode, createModeGameStatus(mode)]),
      ) as Record<DifficultyMode, ModeGameStatus>;
      const levelsByMode = Object.fromEntries(DIFFICULTY_MODES.map((mode) => [mode, 1])) as Record<
        DifficultyMode,
        number
      >;

      for (const row of statusRows) {
        if (!isDifficultyMode(row.mode)) {
          continue;
        }
        const gamesWon = clampNonNegativeInt(row.games_won);
        const perfectWins = Math.min(gamesWon, clampNonNegativeInt(row.perfect_wins));
        const bestTimeSeconds = row.best_time_seconds === null ? null : clampNonNegativeInt(row.best_time_seconds);
        gameStatusByMode[row.mode] = {
          mode: row.mode,
          gamesWon,
          perfectWins,
          bestTimeSeconds,
        };
        levelsByMode[row.mode] = gamesWon + 1;
      }

      // Keep v1_mode_progress.assigned_puzzle_id consistent with the restored in-progress game.
      const reconciledProgresses: DifficultyProgress[] = [];
      for (const mode of DIFFICULTY_MODES) {
        const expectedAssignedId =
          activeSession && activeSession.state.puzzle.difficulty === mode ? activeSession.state.puzzle.id : null;
        const currentProgress = progressByMode[mode];
        if (currentProgress.assignedPuzzleId !== expectedAssignedId) {
          const nextUsed =
            expectedAssignedId && !currentProgress.usedPuzzleIds.includes(expectedAssignedId)
              ? [...currentProgress.usedPuzzleIds, expectedAssignedId]
              : currentProgress.usedPuzzleIds;
          const reconciled: DifficultyProgress = {
            difficulty: mode,
            usedPuzzleIds: nextUsed,
            assignedPuzzleId: expectedAssignedId,
          };
          progressByMode[mode] = reconciled;
          reconciledProgresses.push(reconciled);
        }
      }

      if (shouldClearActiveGame || reconciledProgresses.length > 0) {
        await database.withTransactionAsync(async () => {
          if (shouldClearActiveGame) {
            await clearActiveGame();
          }
          for (const reconciled of reconciledProgresses) {
            await saveModeProgress(reconciled);
          }
        });
      }

      snapshot = {
        settings,
        hintInventory,
        progressByMode,
        gameStatusByMode,
        levelsByMode,
        activeSession,
        pencilEnabled: activeSession !== null && activeRow !== null ? activeRow.pencil_enabled !== 0 : false,
      };
    });
    return snapshot;
  };

  return {
    loadSnapshot,
    saveSettings,
    saveHintInventory,
    saveModeProgress,
    saveGameStatus,
    saveActiveGame,
    saveActiveGameElapsedSeconds,
    clearActiveGame,
    runInTransaction: (task) => database.withTransactionAsync(task),
    enqueue,
    flush: () => queue,
  };
}

function restoreActiveSession(
  row: ActiveGameRow,
  poolSource: CatalogPoolSource,
  settings: PersistedSettings,
  availableHints: number,
  preloadedPool?: readonly SudokuPuzzle[] | null,
): GameSession | null {
  if (!isDifficultyMode(row.mode)) {
    return null;
  }

  const modePool = preloadedPool ?? resolveModePool(poolSource, row.mode);
  const puzzle = modePool.find((candidate) => candidate.id === row.puzzle_id);
  if (!puzzle) {
    return null;
  }

  const entries = parseEntriesGrid(row.entries_json, puzzle);
  if (!entries) {
    return null;
  }

  const notes = parseNotesGrid(row.notes_json, puzzle, entries);
  if (!notes) {
    return null;
  }

  const mistakes = clampNonNegativeInt(row.mistakes);
  const mistakeLimit = settings.mistakeLimitEnabled ? settings.mistakeLimit : null;
  if (mistakeLimit !== null && mistakes >= mistakeLimit) {
    return null;
  }

  const boardWithValid = puzzle.givens.map((puzzleRow, r) =>
    puzzleRow.map((given, c) => {
      if (given !== null) {
        return given;
      }
      const entry = entries[r]?.[c];
      return entry?.validity === 'valid' ? entry.value : null;
    }),
  );
  if (isWinningBoard(boardWithValid, puzzle.geometry)) {
    return null;
  }

  const size = puzzle.geometry.size;
  const selectedCell: CellPosition | null =
    typeof row.selected_cell_index === 'number' &&
    Number.isInteger(row.selected_cell_index) &&
    row.selected_cell_index >= 0 &&
    row.selected_cell_index < size * size
      ? {
          row: Math.floor(row.selected_cell_index / size),
          column: row.selected_cell_index % size,
        }
      : null;

  return {
    state: {
      puzzle,
      entries,
      notes,
      selectedCell,
      mistakes,
      mistakeLimit,
      score: clampNonNegativeInt(row.score),
      bonusScore: clampNonNegativeInt(row.bonus_score),
      streakCount: clampNonNegativeInt(row.streak_count),
      lastCorrectElapsedSeconds:
        typeof row.last_correct_elapsed_seconds === 'number' &&
        Number.isInteger(row.last_correct_elapsed_seconds) &&
        row.last_correct_elapsed_seconds >= 0
          ? row.last_correct_elapsed_seconds
          : null,
      elapsedSeconds: clampNonNegativeInt(row.elapsed_seconds),
      hintsUsed: clampNonNegativeInt(row.hints_used),
      undoDepth: 0,
      autoComplete: 'idle',
      completion: { status: 'in-progress' },
    },
    availableHints: clampInt(availableHints, 0, MAX_HINT_BALANCE),
    undoStack: [],
    lastConflict: null,
    lastScoreFeedback: null,
    creditedStreakCellKeys: parseCreditedStreakCellKeys(row.credited_streak_cell_keys_json, puzzle),
  };
}

function parseCreditedStreakCellKeys(raw: string, puzzle: SudokuPuzzle): string[] {
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return [];
    }
    const size = puzzle.geometry.size;
    const seen = new Set<string>();
    const result: string[] = [];
    for (const item of parsed) {
      if (typeof item !== 'string') {
        continue;
      }
      const parts = item.split(':');
      if (parts.length !== 2) {
        continue;
      }
      const row = Number(parts[0]);
      const column = Number(parts[1]);
      if (
        !Number.isInteger(row) ||
        !Number.isInteger(column) ||
        row < 0 ||
        column < 0 ||
        row >= size ||
        column >= size ||
        puzzle.givens[row]?.[column] !== null
      ) {
        continue;
      }
      const canonical = `${row}:${column}`;
      if (!seen.has(canonical)) {
        seen.add(canonical);
        result.push(canonical);
      }
    }
    return result;
  } catch {
    return [];
  }
}

function parseUsedPuzzleIds(raw: string, validIds: Set<string> | null): string[] {
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return [];
    }
    const seen = new Set<string>();
    const result: string[] = [];
    for (const item of parsed) {
      if (typeof item === 'string' && item.length > 0 && (validIds === null || validIds.has(item)) && !seen.has(item)) {
        seen.add(item);
        result.push(item);
      }
    }
    return result;
  } catch {
    return [];
  }
}

function parseEntriesGrid(raw: string, puzzle: SudokuPuzzle): EntriesGrid | null {
  try {
    const parsed: unknown = JSON.parse(raw);
    const size = puzzle.geometry.size;
    if (!Array.isArray(parsed) || parsed.length !== size) {
      return null;
    }

    const grid: (PlayerEntry | null)[][] = [];
    for (let rowIndex = 0; rowIndex < size; rowIndex += 1) {
      const row = parsed[rowIndex];
      if (!Array.isArray(row) || row.length !== size) {
        return null;
      }
      const nextRow: (PlayerEntry | null)[] = [];
      for (let colIndex = 0; colIndex < size; colIndex += 1) {
        if (puzzle.givens[rowIndex]?.[colIndex] !== null) {
          nextRow.push(null);
          continue;
        }
        const cell = row[colIndex];
        if (cell === null) {
          nextRow.push(null);
          continue;
        }
        if (!isValidPlayerEntry(cell, size)) {
          return null;
        }
        nextRow.push({
          value: cell.value,
          validity: cell.validity,
          source: cell.source,
        });
      }
      grid.push(nextRow);
    }
    return grid;
  } catch {
    return null;
  }
}

function isValidPlayerEntry(value: unknown, size: number): value is PlayerEntry {
  if (typeof value !== 'object' || value === null) {
    return false;
  }
  const candidate = value as Record<string, unknown>;
  const digit = candidate.value;
  const validity = candidate.validity;
  const source = candidate.source;
  return (
    typeof digit === 'number' &&
    Number.isInteger(digit) &&
    digit >= 1 &&
    digit <= size &&
    isEntryValidity(validity) &&
    isEntrySource(source)
  );
}

function parseNotesGrid(raw: string, puzzle: SudokuPuzzle, entries: EntriesGrid): NotesGrid | null {
  try {
    const parsed: unknown = JSON.parse(raw);
    const size = puzzle.geometry.size;
    if (!Array.isArray(parsed) || parsed.length !== size) {
      return null;
    }

    const grid: number[][][] = [];
    for (let rowIndex = 0; rowIndex < size; rowIndex += 1) {
      const row = parsed[rowIndex];
      if (!Array.isArray(row) || row.length !== size) {
        return null;
      }
      const nextRow: number[][] = [];
      for (let colIndex = 0; colIndex < size; colIndex += 1) {
        const cell = row[colIndex];
        if (!Array.isArray(cell)) {
          return null;
        }
        if (puzzle.givens[rowIndex]?.[colIndex] !== null || entries[rowIndex]?.[colIndex] !== null) {
          nextRow.push([]);
          continue;
        }
        const uniqueDigits = new Set<number>();
        for (const item of cell) {
          if (typeof item === 'number' && Number.isInteger(item) && item >= 1 && item <= size) {
            uniqueDigits.add(item);
          }
        }
        nextRow.push([...uniqueDigits].sort((a, b) => a - b));
      }
      grid.push(nextRow);
    }
    return grid;
  } catch {
    return null;
  }
}

function isDifficultyMode(value: unknown): value is DifficultyMode {
  return typeof value === 'string' && DIFFICULTY_MODES.includes(value as DifficultyMode);
}

function isEntryValidity(value: unknown): value is EntryValidity {
  return value === 'valid' || value === 'invalid';
}

function isEntrySource(value: unknown): value is EntrySource {
  return value === 'player' || value === 'hint' || value === 'auto-complete';
}

function normalizeTheme(value: unknown): ThemeId {
  return typeof value === 'string' && VALID_THEMES.includes(value as ThemeId) ? (value as ThemeId) : 'default';
}

function normalizeMistakeLimit(value: unknown): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return DEFAULT_MISTAKE_LIMIT;
  }
  const truncated = Math.trunc(value);
  return truncated >= 1 ? truncated : DEFAULT_MISTAKE_LIMIT;
}

function clampNonNegativeInt(value: unknown): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return 0;
  }
  return Math.max(0, Math.trunc(value));
}

function clampInt(value: unknown, min: number, max: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return min;
  }
  return Math.min(max, Math.max(min, Math.trunc(value)));
}
