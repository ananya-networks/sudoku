import { create } from 'zustand';
import { getModePool } from '../data/catalog';
import type { InputMode, SudokuPersistenceRepository } from '../data/persistence';
import { captureDiagnosticError } from '../diagnostics/sentry';
import {
  canEraseSelectedCell,
  clearAutoNotesForCell,
  createGameSession,
  DEFAULT_MISTAKE_LIMIT,
  enterValue,
  eraseCell,
  findLastInvalidEntryCell,
  getAutoNotesGrid,
  getRemainingDigitCounts,
  isInProgress,
  selectCell,
  setMistakeLimit as applyMistakeLimit,
  syncAutoNotesAfterValidEntry,
  toggleAutoNote,
  togglePencilNote,
  triggerInvalidCellConflict,
  undoLastAction,
  useSmartHint as applySmartHint,
  type GameSession,
} from '../../domain/sudoku/session';
import { assignNextPuzzle, createDifficultyProgress, recordPuzzleOutcome } from '../../domain/sudoku/progression';
import { createInitialGameStatusByMode, recordGameOutcomeStatus } from '../../domain/sudoku/status';
import { createHintInventory, recordWinForHints, spendHint, type HintInventory } from '../../domain/sudoku/hints';
import {
  DIFFICULTY_MODES,
  type CellPosition,
  type DifficultyMode,
  type DifficultyProgress,
  type EntriesGrid,
  type ModeGameStatus,
  type NotesGrid,
} from '../../domain/sudoku/types';
import type { ThemeId } from '../theme/tokens';

const initialProgress = Object.fromEntries(
  DIFFICULTY_MODES.map((mode) => [mode, createDifficultyProgress(mode)]),
) as Record<DifficultyMode, DifficultyProgress>;
const initialLevels = Object.fromEntries(DIFFICULTY_MODES.map((mode) => [mode, 1])) as Record<DifficultyMode, number>;
export const ELAPSED_PERSIST_INTERVAL_SECONDS = 15;

let accumulatedTimeMs = 0;
let sessionStartTimeMs = 0;

function computeElapsedMs(now = Date.now()): number {
  if (sessionStartTimeMs <= 0) {
    return accumulatedTimeMs;
  }
  return accumulatedTimeMs + Math.max(0, now - sessionStartTimeMs);
}

function getElapsedSecondsNow(now = Date.now()): number {
  return Math.max(0, Math.floor(computeElapsedMs(now) / 1000));
}

function resetTimerTracking(initialSeconds = 0, running = false): void {
  accumulatedTimeMs = Math.max(0, Math.trunc(initialSeconds)) * 1000;
  sessionStartTimeMs = running ? Date.now() : 0;
}

function stopTimerTracking(now = Date.now()): void {
  accumulatedTimeMs = computeElapsedMs(now);
  sessionStartTimeMs = 0;
}

function withCurrentElapsedSeconds(session: GameSession, now = Date.now()): GameSession {
  if (session.state.completion.status !== 'in-progress') {
    return session;
  }
  const elapsedSeconds = Math.max(session.state.elapsedSeconds, getElapsedSecondsNow(now));
  if (elapsedSeconds === session.state.elapsedSeconds) {
    return session;
  }
  return {
    ...session,
    state: {
      ...session.state,
      elapsedSeconds,
    },
  };
}

function getTimedSession(get: () => GameStore, now = Date.now()): GameSession | null {
  const session = get().activeSession;
  return session ? withCurrentElapsedSeconds(session, now) : null;
}

let persistenceRepository: SudokuPersistenceRepository | null = null;

export function setPersistenceRepository(repository: SudokuPersistenceRepository | null): void {
  persistenceRepository = repository;
}

export async function hydrateFromPersistence(repository: SudokuPersistenceRepository): Promise<void> {
  const snapshot = await repository.loadSnapshot(getModePool);
  persistenceRepository = repository;
  resetTimerTracking(snapshot.activeSession?.state.elapsedSeconds ?? 0, false);
  useGameStore.setState({
    activeSession: snapshot.activeSession,
    levelsByMode: snapshot.levelsByMode,
    progressByMode: snapshot.progressByMode,
    gameStatusByMode: snapshot.gameStatusByMode,
    inputMode: snapshot.settings.inputMode,
    selectedDigit: null,
    inputTooltip: null,
    pencilEnabled: snapshot.pencilEnabled,
    autoNotesEnabled: false,
    autoNotesGrid: null,
    mistakeLimitEnabled: snapshot.settings.mistakeLimitEnabled,
    mistakeLimit: snapshot.settings.mistakeLimit,
    soundEffectsEnabled: snapshot.settings.soundEffectsEnabled,
    hintInventory: snapshot.hintInventory,
    availableHints: snapshot.hintInventory.balance,
    theme: snapshot.settings.theme,
    hydrated: true,
  });
}

export function flushPersistence(): Promise<void> {
  return persistenceRepository ? persistenceRepository.flush() : Promise.resolve();
}

function enqueuePersist(task: (repo: SudokuPersistenceRepository) => Promise<void>): void {
  const repo = persistenceRepository;
  if (!repo) return;
  void repo
    .enqueue(() => task(repo))
    .catch((error) => {
      captureDiagnosticError(error, { area: 'persistence' });
      console.warn('Local persistence write failed:', error);
    });
}

export type InputTooltip = {
  readonly id: number;
  readonly message: string;
};

interface GameStore {
  hydrated: boolean;
  activeSession: GameSession | null;
  levelsByMode: Record<DifficultyMode, number>;
  progressByMode: Record<DifficultyMode, DifficultyProgress>;
  gameStatusByMode: Record<DifficultyMode, ModeGameStatus>;
  inputMode: InputMode;
  selectedDigit: number | null;
  inputTooltip: InputTooltip | null;
  pencilEnabled: boolean;
  autoNotesEnabled: boolean;
  autoNotesGrid: NotesGrid | null;
  mistakeLimitEnabled: boolean;
  mistakeLimit: number;
  soundEffectsEnabled: boolean;
  hintInventory: HintInventory;
  availableHints: number;
  theme: ThemeId;
  markHydrated: () => void;
  clearInputTooltip: () => void;
  startNewGame: (difficulty: DifficultyMode) => boolean;
  restartActiveGame: () => void;
  abandonActiveGame: () => void;
  abandonOutcomeSession: (puzzleId: string) => void;
  setMistakeLimitEnabled: (enabled: boolean) => void;
  setSoundEffectsEnabled: (enabled: boolean) => void;
  setInputMode: (mode: InputMode) => void;
  setSelectedDigit: (digit: number | null) => void;
  tapCell: (cell: CellPosition) => void;
  tapDigit: (digit: number) => void;
  togglePencil: () => void;
  autoNotes: () => void;
  eraseSelected: () => void;
  undo: () => void;
  smartHint: () => void;
  resumeTimer: () => void;
  pauseTimer: (expectedPuzzleId?: string) => void;
  getElapsedSeconds: () => number;
  persistElapsedTime: () => void;
  setTheme: (theme: ThemeId) => void;
}

function hasValidEntriesChanged(prev: EntriesGrid, next: EntriesGrid): boolean {
  for (let row = 0; row < prev.length; row += 1) {
    const prevRow = prev[row] ?? [];
    const nextRow = next[row] ?? [];
    for (let col = 0; col < prevRow.length; col += 1) {
      const prevValid = prevRow[col]?.validity === 'valid' ? prevRow[col]!.value : null;
      const nextValid = nextRow[col]?.validity === 'valid' ? nextRow[col]!.value : null;
      if (prevValid !== nextValid) {
        return true;
      }
    }
  }
  return false;
}

function clearDigitIfCompleted(session: GameSession, digit: number | null): number | null {
  if (digit === null || session.state.completion.status !== 'in-progress') {
    return null;
  }
  const remaining = getRemainingDigitCounts(session.state)[digit - 1]?.remaining ?? 0;
  return remaining > 0 ? digit : null;
}

function updateWinOutcome(
  session: GameSession,
  progress: Record<DifficultyMode, DifficultyProgress>,
  levelsByMode: Record<DifficultyMode, number>,
  hintInventory: HintInventory,
  gameStatusByMode: Record<DifficultyMode, ModeGameStatus>,
) {
  if (session.state.completion.status !== 'won') {
    return {
      progressByMode: progress,
      levelsByMode,
      hintInventory,
      availableHints: hintInventory.balance,
      gameStatusByMode,
    };
  }
  const mode = session.state.puzzle.difficulty;
  const outcome = recordPuzzleOutcome(progress[mode], session.state.puzzle.id, 'won');
  const nextHintInventory = outcome.winRecorded ? recordWinForHints(hintInventory) : hintInventory;
  const nextGameStatusByMode = outcome.winRecorded
    ? { ...gameStatusByMode, [mode]: recordGameOutcomeStatus(gameStatusByMode[mode], session.state) }
    : gameStatusByMode;
  return {
    progressByMode: { ...progress, [mode]: outcome.progress },
    levelsByMode: outcome.winRecorded ? { ...levelsByMode, [mode]: levelsByMode[mode] + 1 } : levelsByMode,
    hintInventory: nextHintInventory,
    availableHints: nextHintInventory.balance,
    gameStatusByMode: nextGameStatusByMode,
  };
}

function releaseAssignedPuzzle(session: GameSession | null, progress: Record<DifficultyMode, DifficultyProgress>) {
  if (!session || session.state.completion.status === 'won') return progress;
  const mode = session.state.puzzle.difficulty;
  const outcome = recordPuzzleOutcome(progress[mode], session.state.puzzle.id, 'abandoned');
  return { ...progress, [mode]: outcome.progress };
}

function persistSettingsState(repo: SudokuPersistenceRepository, state: GameStore): Promise<void> {
  return repo.saveSettings({
    mistakeLimitEnabled: state.mistakeLimitEnabled,
    mistakeLimit: state.mistakeLimit,
    soundEffectsEnabled: state.soundEffectsEnabled,
    inputMode: state.inputMode,
    theme: state.theme,
  });
}

function persistSessionTransition(nextState: GameStore, options?: { readonly hintInventoryChanged?: boolean }): void {
  const session = nextState.activeSession;
  if (!session) return;

  const status = session.state.completion.status;
  const mode = session.state.puzzle.difficulty;

  if (status === 'won') {
    const modeProgress = nextState.progressByMode[mode];
    const gameStatus = nextState.gameStatusByMode[mode];
    const hintInventory = nextState.hintInventory;
    enqueuePersist((repo) =>
      repo.runInTransaction(async () => {
        await repo.clearActiveGame();
        await repo.saveModeProgress(modeProgress);
        await repo.saveGameStatus(gameStatus);
        await repo.saveHintInventory(hintInventory);
      }),
    );
    return;
  }

  if (status === 'lost') {
    if (options?.hintInventoryChanged) {
      const hintInventory = nextState.hintInventory;
      enqueuePersist((repo) =>
        repo.runInTransaction(async () => {
          await repo.clearActiveGame();
          await repo.saveHintInventory(hintInventory);
        }),
      );
    } else {
      enqueuePersist((repo) => repo.clearActiveGame());
    }
    return;
  }

  const pencilEnabled = nextState.pencilEnabled;
  if (options?.hintInventoryChanged) {
    const hintInventory = nextState.hintInventory;
    enqueuePersist((repo) =>
      repo.runInTransaction(async () => {
        await repo.saveHintInventory(hintInventory);
        await repo.saveActiveGame(session, pencilEnabled);
      }),
    );
    return;
  }

  enqueuePersist((repo) => repo.saveActiveGame(session, pencilEnabled));
}

const initialHintInventory = createHintInventory();

export const useGameStore = create<GameStore>()((set, get) => ({
  hydrated: false,
  activeSession: null,
  levelsByMode: initialLevels,
  progressByMode: initialProgress,
  gameStatusByMode: createInitialGameStatusByMode(),
  inputMode: 'cell-first',
  selectedDigit: null,
  inputTooltip: null,
  pencilEnabled: false,
  autoNotesEnabled: false,
  autoNotesGrid: null,
  mistakeLimitEnabled: true,
  mistakeLimit: DEFAULT_MISTAKE_LIMIT,
  soundEffectsEnabled: true,
  hintInventory: initialHintInventory,
  availableHints: initialHintInventory.balance,
  theme: 'default',

  markHydrated: () => set({ hydrated: true }),
  clearInputTooltip: () => set({ inputTooltip: null }),

  startNewGame: (difficulty) => {
    const pool = getModePool(difficulty);
    const state = get();
    const previousSession = state.activeSession;
    const releasedProgress = releaseAssignedPuzzle(previousSession, state.progressByMode);
    const currentProgress = releasedProgress[difficulty];
    const assignment = assignNextPuzzle(currentProgress, pool);
    if (!assignment) return false;

    const puzzle = pool.find((item) => item.id === assignment.puzzleId);
    if (!puzzle) return false;

    const nextSession = createGameSession(puzzle, {
      mistakeLimit: state.mistakeLimitEnabled ? state.mistakeLimit : null,
      availableHints: state.availableHints,
    });
    const nextProgressByMode = { ...releasedProgress, [difficulty]: assignment.progress };
    resetTimerTracking(0, true);

    set({
      activeSession: nextSession,
      progressByMode: nextProgressByMode,
      selectedDigit: null,
      inputTooltip: null,
      pencilEnabled: false,
      autoNotesEnabled: false,
      autoNotesGrid: null,
    });

    const previousMode =
      previousSession && previousSession.state.completion.status !== 'won'
        ? previousSession.state.puzzle.difficulty
        : null;
    const releasedModeProgress = previousMode && previousMode !== difficulty ? nextProgressByMode[previousMode] : null;
    const assignedModeProgress = nextProgressByMode[difficulty];

    enqueuePersist((repo) =>
      repo.runInTransaction(async () => {
        if (releasedModeProgress) {
          await repo.saveModeProgress(releasedModeProgress);
        }
        await repo.saveModeProgress(assignedModeProgress);
        await repo.saveActiveGame(nextSession, false);
      }),
    );

    return true;
  },

  restartActiveGame: () => {
    const state = get();
    const session = state.activeSession;
    if (!session) return;
    const nextSession = createGameSession(session.state.puzzle, {
      mistakeLimit: state.mistakeLimitEnabled ? state.mistakeLimit : null,
      availableHints: state.availableHints,
    });
    resetTimerTracking(0, true);
    set({
      activeSession: nextSession,
      selectedDigit: null,
      inputTooltip: null,
      pencilEnabled: false,
      autoNotesEnabled: false,
      autoNotesGrid: null,
    });
    enqueuePersist((repo) => repo.saveActiveGame(nextSession, false));
  },

  abandonActiveGame: () => {
    const previousSession = get().activeSession;
    const nextProgress = releaseAssignedPuzzle(previousSession, get().progressByMode);
    resetTimerTracking(0, false);
    set({
      activeSession: null,
      selectedDigit: null,
      inputTooltip: null,
      pencilEnabled: false,
      autoNotesEnabled: false,
      autoNotesGrid: null,
      progressByMode: nextProgress,
    });

    const releasedMode =
      previousSession && previousSession.state.completion.status !== 'won'
        ? previousSession.state.puzzle.difficulty
        : null;

    if (releasedMode) {
      const releasedProgress = nextProgress[releasedMode];
      enqueuePersist((repo) =>
        repo.runInTransaction(async () => {
          await repo.clearActiveGame();
          await repo.saveModeProgress(releasedProgress);
        }),
      );
    } else {
      enqueuePersist((repo) => repo.clearActiveGame());
    }
  },

  abandonOutcomeSession: (puzzleId) => {
    const previousSession = get().activeSession;
    if (!previousSession || previousSession.state.puzzle.id !== puzzleId) {
      return;
    }
    const status = previousSession.state.completion.status;
    if (status !== 'won' && status !== 'lost') {
      return;
    }
    get().abandonActiveGame();
  },

  setMistakeLimitEnabled: (mistakeLimitEnabled) => {
    const now = Date.now();
    const timedSession = getTimedSession(get, now);
    set((state) => {
      const limit = mistakeLimitEnabled ? state.mistakeLimit : null;
      const nextSession = timedSession ? applyMistakeLimit(timedSession, limit, now) : null;
      const lostByToggle = nextSession?.state.completion.status === 'lost';
      return {
        mistakeLimitEnabled,
        activeSession: nextSession,
        autoNotesEnabled: lostByToggle ? false : state.autoNotesEnabled,
        autoNotesGrid: lostByToggle ? null : state.autoNotesGrid,
        selectedDigit: lostByToggle ? null : state.selectedDigit,
        inputTooltip: lostByToggle ? null : state.inputTooltip,
      };
    });
    const nextState = get();
    const lostByToggle = nextState.activeSession?.state.completion.status === 'lost';
    if (lostByToggle) {
      stopTimerTracking(now);
    }
    enqueuePersist((repo) =>
      repo.runInTransaction(async () => {
        await persistSettingsState(repo, nextState);
        if (lostByToggle) {
          await repo.clearActiveGame();
        }
      }),
    );
  },

  setSoundEffectsEnabled: (soundEffectsEnabled) => {
    set({ soundEffectsEnabled });
    const nextState = get();
    enqueuePersist((repo) => persistSettingsState(repo, nextState));
  },

  setInputMode: (inputMode) => {
    set({
      inputMode,
      selectedDigit: null,
      inputTooltip: null,
      activeSession: getTimedSession(get),
    });
    const nextState = get();
    enqueuePersist((repo) => persistSettingsState(repo, nextState));
  },

  setSelectedDigit: (selectedDigit) => set({ selectedDigit }),

  /**
   * Handle tapping a board cell.
   * - Cell First (any Pencil / Auto Notes): select cell and clear selectedDigit.
   * - Digit First, given or valid entry: select cell; set selectedDigit if remaining > 0 (else null).
   * - Digit First, selectedDigit === null: empty/notes selects cell; invalid erases entry (clears cell autoNotesGrid if ON).
   * - Digit First, selectedDigit !== null, Pencil OFF: same invalid value erases it; otherwise enterValue
   *   (syncs peers on valid, clears cell only on invalid, clears auto notes on finish, clears selectedDigit at 9/9).
   * - Digit First, selectedDigit !== null, Pencil ON: keeps selectedDigit; toggles in autoNotesGrid when Auto Notes ON
   *   (no Undo/SQLite for note toggle; conflict-free note on invalid clears invalid entry + persists) or in manual notes.
   */
  tapCell: (cell) => {
    const now = Date.now();
    const session = getTimedSession(get, now);
    // Guard: ignore taps when there is no playable session (or Auto Complete is running).
    if (!session || !isInProgress(session)) return;
    const { inputMode, selectedDigit, pencilEnabled, autoNotesEnabled, autoNotesGrid } = get();
    const given = session.state.puzzle.givens[cell.row]?.[cell.column] ?? null;
    const entry = session.state.entries[cell.row]?.[cell.column] ?? null;
    const editable = given === null;

    // Cell First (any Pencil / Auto Notes): select cell and clear selectedDigit.
    if (inputMode === 'cell-first') {
      const nextSession = selectCell(session, cell);
      set({
        activeSession: nextSession,
        selectedDigit: null,
        inputTooltip: null,
      });
      return;
    }

    // Digit First, given or valid entry: never overwrite; select cell and keep its digit if remaining > 0.
    if (given !== null || entry?.validity === 'valid') {
      const validDigit = given ?? entry!.value;
      const nextSession = selectCell(session, cell);
      set({
        activeSession: nextSession,
        selectedDigit: clearDigitIfCompleted(nextSession, validDigit),
        inputTooltip: null,
      });
      return;
    }

    // Digit First, no keypad digit selected.
    if (selectedDigit === null) {
      // Invalid cell: erase the invalid entry directly (clear cell autoNotesGrid if ON).
      if (editable && entry?.validity === 'invalid') {
        const nextSession = eraseCell(session, cell);
        set({
          activeSession: nextSession,
          autoNotesGrid: autoNotesEnabled && autoNotesGrid ? clearAutoNotesForCell(autoNotesGrid, cell) : autoNotesGrid,
          selectedDigit: null,
          inputTooltip: null,
        });
        persistSessionTransition(get());
        return;
      }

      // Empty/notes cell: select cell and keep selectedDigit null.
      const nextSession = selectCell(session, cell);
      set({
        activeSession: nextSession,
        selectedDigit: null,
        inputTooltip: null,
      });
      return;
    }

    // Digit First, keypad digit selected, Pencil OFF.
    if (!pencilEnabled) {
      // Same invalid value: erase it directly and clear selectedDigit.
      if (editable && entry?.validity === 'invalid' && entry.value === selectedDigit) {
        const nextSession = eraseCell(session, cell);
        set({
          activeSession: nextSession,
          autoNotesGrid: autoNotesEnabled && autoNotesGrid ? clearAutoNotesForCell(autoNotesGrid, cell) : autoNotesGrid,
          selectedDigit: null,
          inputTooltip: null,
        });
        persistSessionTransition(get());
        return;
      }

      // Empty/notes or different invalid value: enter digit, update autoNotesGrid (peers on valid, cell only on invalid, null on finish), and clear selectedDigit at 9/9.
      const nextSession = enterValue(session, cell, selectedDigit, now);
      const nextSelectedDigit = clearDigitIfCompleted(nextSession, selectedDigit);
      const isFinished = nextSession.state.completion.status !== 'in-progress';
      if (isFinished) {
        stopTimerTracking(now);
      }
      const enteredValid = nextSession.state.entries[cell.row]?.[cell.column]?.validity === 'valid';
      let nextAutoNotesGrid = autoNotesGrid;
      if (isFinished) {
        // Game is won or lost -> discard auto notes.
        nextAutoNotesGrid = null;
      } else if (autoNotesEnabled && autoNotesGrid) {
        if (enteredValid) {
          // Valid digit -> clear this cell and remove that digit from row/col/box peers.
          nextAutoNotesGrid = syncAutoNotesAfterValidEntry(
            autoNotesGrid,
            nextSession.state.puzzle.geometry,
            cell,
            selectedDigit,
          );
        } else {
          // Invalid digit -> clear only this cell; peer auto notes stay untouched.
          nextAutoNotesGrid = clearAutoNotesForCell(autoNotesGrid, cell);
        }
      }
      set((state) => ({
        activeSession: nextSession,
        autoNotesEnabled: isFinished ? false : state.autoNotesEnabled,
        autoNotesGrid: nextAutoNotesGrid,
        selectedDigit: nextSelectedDigit,
        inputTooltip: null,
        ...updateWinOutcome(
          nextSession,
          state.progressByMode,
          state.levelsByMode,
          state.hintInventory,
          state.gameStatusByMode,
        ),
      }));
      persistSessionTransition(get());
      return;
    }

    // Digit First, Pencil ON, Auto Notes ON: toggle in autoNotesGrid (no Undo/SQLite for note toggle; conflict-free note on invalid clears invalid entry and persists).
    if (autoNotesEnabled && autoNotesGrid) {
      const result = toggleAutoNote(session, autoNotesGrid, cell, selectedDigit);
      const didMutate = result.sessionMutated || result.autoNotesMutated;
      // Only re-select when mutated so duplicate-conflict animation is preserved.
      const nextSession = didMutate ? selectCell(result.session, cell) : result.session;
      set({
        activeSession: nextSession,
        autoNotesGrid: result.autoNotesGrid,
        selectedDigit,
        inputTooltip: null,
      });
      if (result.sessionMutated) {
        persistSessionTransition(get());
      }
      return;
    }

    // Digit First, Pencil ON, Auto Notes OFF: toggle in manual state.notes (keep selectedDigit).
    const toggledSession = togglePencilNote(session, cell, selectedDigit);
    const didMutate = toggledSession.state !== session.state;
    // Only re-select when mutated so duplicate-conflict animation is preserved.
    const nextSession = didMutate ? selectCell(toggledSession, cell) : toggledSession;
    set({
      activeSession: nextSession,
      selectedDigit,
      inputTooltip: null,
    });
    if (didMutate) {
      persistSessionTransition(get());
    }
  },

  /**
   * Handle tapping a keypad digit.
   * - Cell First, no selectedCell: show "Select an empty cell first" tooltip and clear selectedDigit.
   * - Cell First, given or valid entry selected: silently ignored; clear selectedDigit.
   * - Cell First, Pencil ON: toggles in autoNotesGrid when Auto Notes ON (no Undo/SQLite for note toggle;
   *   conflict-free note on invalid clears invalid entry + persists) or in manual state.notes.
   * - Cell First, Pencil OFF: same invalid value re-triggers conflict animation (no mistake/penalty);
   *   otherwise enterValue (syncs peers on valid, clears cell only on invalid, clears auto notes on finish).
   * - Digit First: ignored if remaining === 0; otherwise clears selectedCell and sets selectedDigit.
   */
  tapDigit: (digit) => {
    const now = Date.now();
    const session = getTimedSession(get, now);
    // Guard: ignore keypad taps when there is no playable session (or Auto Complete is running).
    if (!session || !isInProgress(session)) return;
    const { inputMode, pencilEnabled, autoNotesEnabled, autoNotesGrid } = get();
    const selectedCell = session.state.selectedCell;

    // Cell First input mode.
    if (inputMode === 'cell-first') {
      // No cell selected: prompt player and keep selectedDigit null.
      if (!selectedCell) {
        set((state) => ({
          selectedDigit: null,
          inputTooltip: {
            id: (state.inputTooltip?.id ?? 0) + 1,
            message: 'Select an empty cell first',
          },
        }));
        return;
      }

      const isGiven = session.state.puzzle.givens[selectedCell.row]?.[selectedCell.column] !== null;
      const existingEntry = session.state.entries[selectedCell.row]?.[selectedCell.column] ?? null;

      // Given or valid entry selected: silently ignore without overwriting.
      if (isGiven || existingEntry?.validity === 'valid') {
        set({ selectedDigit: null, inputTooltip: null });
        return;
      }

      // Cell First, Pencil ON.
      if (pencilEnabled) {
        // Auto Notes ON: toggle in autoNotesGrid (no Undo/SQLite for note toggle; conflict-free note on invalid clears invalid entry and persists).
        if (autoNotesEnabled && autoNotesGrid) {
          const result = toggleAutoNote(session, autoNotesGrid, selectedCell, digit);
          set({
            activeSession: result.session,
            autoNotesGrid: result.autoNotesGrid,
            selectedDigit: null,
            inputTooltip: null,
          });
          if (result.sessionMutated) {
            persistSessionTransition(get());
          }
          return;
        }

        // Auto Notes OFF: toggle in manual state.notes and persist if mutated.
        const nextSession = togglePencilNote(session, selectedCell, digit);
        set({ activeSession: nextSession, selectedDigit: null, inputTooltip: null });
        if (nextSession.state !== session.state) {
          persistSessionTransition(get());
        }
        return;
      }

      // Cell First, Pencil OFF, same invalid value: re-trigger conflict animation with no new mistake/penalty.
      if (existingEntry?.validity === 'invalid' && existingEntry.value === digit) {
        const nextSession = triggerInvalidCellConflict(session, selectedCell);
        set({ activeSession: nextSession, selectedDigit: null, inputTooltip: null });
        return;
      }

      // Cell First, Pencil OFF, empty/notes or different invalid value: enter digit and update autoNotesGrid (peers on valid, cell only on invalid, null on finish).
      const nextSession = enterValue(session, selectedCell, digit, now);
      const isFinished = nextSession.state.completion.status !== 'in-progress';
      if (isFinished) {
        stopTimerTracking(now);
      }
      const enteredValid = nextSession.state.entries[selectedCell.row]?.[selectedCell.column]?.validity === 'valid';
      let nextAutoNotesGrid = autoNotesGrid;
      if (isFinished) {
        // Game is won or lost -> discard auto notes.
        nextAutoNotesGrid = null;
      } else if (autoNotesEnabled && autoNotesGrid) {
        if (enteredValid) {
          // Valid digit -> clear this cell and remove that digit from row/col/box peers.
          nextAutoNotesGrid = syncAutoNotesAfterValidEntry(
            autoNotesGrid,
            nextSession.state.puzzle.geometry,
            selectedCell,
            digit,
          );
        } else {
          // Invalid digit -> clear only this cell; peer auto notes stay untouched.
          nextAutoNotesGrid = clearAutoNotesForCell(autoNotesGrid, selectedCell);
        }
      }
      set((state) => ({
        activeSession: nextSession,
        autoNotesEnabled: isFinished ? false : state.autoNotesEnabled,
        autoNotesGrid: nextAutoNotesGrid,
        selectedDigit: null,
        inputTooltip: null,
        ...updateWinOutcome(
          nextSession,
          state.progressByMode,
          state.levelsByMode,
          state.hintInventory,
          state.gameStatusByMode,
        ),
      }));
      persistSessionTransition(get());
      return;
    }

    // Digit First, completed digit (remaining === 0): ignore tap and clear any tooltip.
    if (clearDigitIfCompleted(session, digit) === null) {
      if (get().inputTooltip) {
        set({ inputTooltip: null });
      }
      return;
    }

    // Digit First, remaining > 0: clear selectedCell and select tapped digit.
    const nextSession = selectCell(session, null);
    set({
      activeSession: nextSession,
      selectedDigit: digit,
      inputTooltip: null,
    });
  },

  togglePencil: () => {
    const timedSession = getTimedSession(get);
    if (!timedSession || !isInProgress(timedSession)) return;
    set((state) => {
      const nextPencilEnabled = !state.pencilEnabled;
      const nextSelectedDigit =
        state.inputMode === 'digit-first' ? clearDigitIfCompleted(timedSession, state.selectedDigit) : null;
      return {
        pencilEnabled: nextPencilEnabled,
        selectedDigit: nextSelectedDigit,
        inputTooltip: null,
        activeSession: timedSession.lastScoreFeedback ? { ...timedSession, lastScoreFeedback: null } : timedSession,
      };
    });
    persistSessionTransition(get());
  },

  autoNotes: () => {
    const session = get().activeSession;
    if (!session || !isInProgress(session)) {
      if (get().inputTooltip) set({ inputTooltip: null });
      return;
    }
    set((state) => {
      const nextEnabled = !state.autoNotesEnabled;
      return {
        activeSession: session.lastScoreFeedback ? { ...session, lastScoreFeedback: null } : session,
        autoNotesEnabled: nextEnabled,
        autoNotesGrid: nextEnabled ? getAutoNotesGrid(session.state.puzzle, session.state.entries) : null,
        inputTooltip: null,
      };
    });
  },

  /**
   * Erase the active target cell.
   * - Target: selectedCell if editable and erasable via canEraseSelectedCell(state, activeAutoNotes);
   *   otherwise in Digit First, falls back to findLastInvalidEntryCell(session).
   * - Auto Notes ON + empty cell (entry === null): clears cell in autoNotesGrid only (manual notes untouched, no Undo/SQLite).
   * - Cell with entry (Auto Notes ON or OFF) or Auto Notes OFF with manual notes: calls eraseCell (clears entry + manual notes,
   *   pushes Undo, persists) and clears cell in autoNotesGrid when Auto Notes is ON.
   * - Empty cell with empty autoNotesGrid protects hidden manual notes from accidental erase.
   */
  eraseSelected: () => {
    const session = getTimedSession(get);
    // Guard: ignore erase when there is no playable session (or Auto Complete is running).
    if (!session || !isInProgress(session)) return;
    const { inputMode, autoNotesEnabled, autoNotesGrid } = get();
    const activeAutoNotes = autoNotesEnabled ? autoNotesGrid : null;
    // Prefer the selected editable cell (checking activeAutoNotes when ON so hidden manual notes stay protected);
    // otherwise in Digit First fall back to the most recently entered invalid cell.
    const targetCell = canEraseSelectedCell(session.state, activeAutoNotes)
      ? session.state.selectedCell
      : inputMode === 'digit-first'
        ? findLastInvalidEntryCell(session)
        : null;
    // No erasable target cell: no-op (clear any active tooltip).
    if (!targetCell) {
      if (get().inputTooltip) {
        set({ inputTooltip: null });
      }
      return;
    }

    const entry = session.state.entries[targetCell.row]?.[targetCell.column] ?? null;
    // Auto Notes ON + empty cell: clear that cell's autoNotesGrid only (manual notes untouched, no Undo/SQLite).
    if (activeAutoNotes && entry === null) {
      set({
        autoNotesGrid: clearAutoNotesForCell(activeAutoNotes, targetCell),
        inputTooltip: null,
      });
      return;
    }

    // Cell has an entry (Auto Notes ON or OFF) or Auto Notes OFF with manual notes: erase entry/manual notes (Undo + SQLite).
    // When erasing a valid entry while Auto Notes is ON, recompute candidates so peer cells recover the removed digit.
    const nextSession = eraseCell(session, targetCell);
    const nextAutoNotesGrid = activeAutoNotes
      ? entry?.validity === 'valid'
        ? getAutoNotesGrid(nextSession.state.puzzle, nextSession.state.entries)
        : clearAutoNotesForCell(activeAutoNotes, targetCell)
      : autoNotesGrid;
    set({
      activeSession: nextSession,
      autoNotesGrid: nextAutoNotesGrid,
      inputTooltip: null,
    });
    persistSessionTransition(get());
  },

  undo: () => {
    const session = getTimedSession(get);
    if (!session || !isInProgress(session)) {
      if (get().inputTooltip) set({ inputTooltip: null });
      return;
    }
    const nextSession = undoLastAction(session);
    if (nextSession === session) {
      if (get().inputTooltip) set({ inputTooltip: null });
      return;
    }
    const { autoNotesEnabled, autoNotesGrid } = get();
    const nextAutoNotesGrid =
      autoNotesEnabled && autoNotesGrid && hasValidEntriesChanged(session.state.entries, nextSession.state.entries)
        ? getAutoNotesGrid(nextSession.state.puzzle, nextSession.state.entries)
        : autoNotesGrid;
    set({ activeSession: nextSession, autoNotesGrid: nextAutoNotesGrid, inputTooltip: null });
    persistSessionTransition(get());
  },

  smartHint: () => {
    const now = Date.now();
    const session = getTimedSession(get, now);
    if (!session || !isInProgress(session)) return;
    const state = get();
    const result = applySmartHint(
      { ...session, availableHints: state.hintInventory.balance },
      session.state.selectedCell,
      now,
    );
    if (!result.hint) {
      if (state.inputTooltip) set({ inputTooltip: null });
      return;
    }

    const spentInventory = spendHint(state.hintInventory);
    const nextSession = result.session;
    const nextSelectedDigit = clearDigitIfCompleted(nextSession, state.selectedDigit);
    const isFinished = nextSession.state.completion.status !== 'in-progress';
    if (isFinished) {
      stopTimerTracking(now);
    }
    let nextAutoNotesGrid = state.autoNotesGrid;
    if (isFinished) {
      // Game is won or lost -> discard auto notes.
      nextAutoNotesGrid = null;
    } else if (state.autoNotesEnabled && state.autoNotesGrid) {
      // Smart Hint always places a valid digit -> clear this cell and remove it from row/col/box peers.
      nextAutoNotesGrid = syncAutoNotesAfterValidEntry(
        state.autoNotesGrid,
        nextSession.state.puzzle.geometry,
        result.hint.cell,
        result.hint.digit,
      );
    }
    set((current) => {
      const outcomeUpdate = updateWinOutcome(
        nextSession,
        current.progressByMode,
        current.levelsByMode,
        spentInventory,
        current.gameStatusByMode,
      );
      return {
        activeSession:
          nextSession.availableHints === outcomeUpdate.availableHints
            ? nextSession
            : { ...nextSession, availableHints: outcomeUpdate.availableHints },
        autoNotesEnabled: isFinished ? false : current.autoNotesEnabled,
        autoNotesGrid: nextAutoNotesGrid,
        selectedDigit: nextSelectedDigit,
        inputTooltip: null,
        ...outcomeUpdate,
      };
    });
    persistSessionTransition(get(), { hintInventoryChanged: true });
  },

  resumeTimer: () => {
    const session = get().activeSession;
    if (!session || session.state.completion.status !== 'in-progress') return;
    if (sessionStartTimeMs <= 0) {
      const floorMs = Math.max(0, Math.trunc(session.state.elapsedSeconds)) * 1000;
      if (accumulatedTimeMs < floorMs) {
        accumulatedTimeMs = floorMs;
      }
      sessionStartTimeMs = Date.now();
    }
  },

  pauseTimer: (expectedPuzzleId) => {
    const session = get().activeSession;
    if (!session || session.state.completion.status !== 'in-progress') {
      if (!expectedPuzzleId) {
        sessionStartTimeMs = 0;
      }
      return;
    }
    if (expectedPuzzleId && session.state.puzzle.id !== expectedPuzzleId) {
      return;
    }
    const wasRunning = sessionStartTimeMs > 0;
    if (wasRunning) {
      accumulatedTimeMs = computeElapsedMs(Date.now());
      sessionStartTimeMs = 0;
    }
    const nextElapsedSeconds = Math.max(session.state.elapsedSeconds, Math.floor(accumulatedTimeMs / 1000));
    if (nextElapsedSeconds !== session.state.elapsedSeconds) {
      set({
        activeSession: {
          ...session,
          lastScoreFeedback: null,
          state: { ...session.state, elapsedSeconds: nextElapsedSeconds },
        },
      });
    } else if (session.lastScoreFeedback) {
      set({ activeSession: { ...session, lastScoreFeedback: null } });
    }
    if (wasRunning || nextElapsedSeconds !== session.state.elapsedSeconds) {
      enqueuePersist((repo) => repo.saveActiveGameElapsedSeconds(session.state.puzzle.id, nextElapsedSeconds));
    }
  },

  getElapsedSeconds: () => {
    const session = get().activeSession;
    if (!session) return 0;
    if (session.state.completion.status !== 'in-progress') {
      return session.state.elapsedSeconds;
    }
    return Math.max(session.state.elapsedSeconds, getElapsedSecondsNow());
  },

  persistElapsedTime: () => {
    const session = get().activeSession;
    if (!session || !isInProgress(session)) return;
    const elapsedSeconds = Math.max(session.state.elapsedSeconds, getElapsedSecondsNow());
    enqueuePersist((repo) => repo.saveActiveGameElapsedSeconds(session.state.puzzle.id, elapsedSeconds));
  },

  setTheme: (theme) => {
    set({ theme });
    const nextState = get();
    enqueuePersist((repo) => persistSettingsState(repo, nextState));
  },
}));

useGameStore.subscribe((state, previousState) => {
  if (!state.activeSession && previousState.activeSession) {
    resetTimerTracking(0, false);
  }
});
