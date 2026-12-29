import { create } from 'zustand';
import { getModePool } from '../data/catalog';
import type { InputMode, SudokuPersistenceRepository } from '../data/persistence';
import {
  canEraseSelectedCell,
  createGameSession,
  DEFAULT_MISTAKE_LIMIT,
  enterValue,
  eraseCell,
  findLastInvalidEntryCell,
  getRemainingDigitCounts,
  isInProgress,
  selectCell,
  setMistakeLimit as applyMistakeLimit,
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
  type ModeGameStatus,
} from '../../domain/sudoku/types';
import type { ThemeId } from '../theme/tokens';

const initialProgress = Object.fromEntries(
  DIFFICULTY_MODES.map((mode) => [mode, createDifficultyProgress(mode)]),
) as Record<DifficultyMode, DifficultyProgress>;
const initialLevels = Object.fromEntries(DIFFICULTY_MODES.map((mode) => [mode, 1])) as Record<DifficultyMode, number>;
const themeIds: ThemeId[] = ['default', 'midnight', 'warm-cream', 'sage', 'rose', 'lavender'];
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
  persistenceRepository = repository;
  const snapshot = await repository.loadSnapshot(getModePool);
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
  pauseTimer: () => void;
  getElapsedSeconds: () => number;
  persistElapsedTime: () => void;
  setTheme: (theme: ThemeId) => void;
  cycleTheme: () => void;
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

  const inputMode = nextState.inputMode;
  const pencilEnabled = nextState.pencilEnabled;
  if (options?.hintInventoryChanged) {
    const hintInventory = nextState.hintInventory;
    enqueuePersist((repo) =>
      repo.runInTransaction(async () => {
        await repo.saveHintInventory(hintInventory);
        await repo.saveActiveGame(session, inputMode, pencilEnabled);
      }),
    );
    return;
  }

  enqueuePersist((repo) => repo.saveActiveGame(session, inputMode, pencilEnabled));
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
    });

    const previousMode =
      previousSession && previousSession.state.completion.status !== 'won'
        ? previousSession.state.puzzle.difficulty
        : null;
    const releasedModeProgress = previousMode && previousMode !== difficulty ? nextProgressByMode[previousMode] : null;
    const assignedModeProgress = nextProgressByMode[difficulty];
    const inputMode = state.inputMode;

    enqueuePersist((repo) =>
      repo.runInTransaction(async () => {
        if (releasedModeProgress) {
          await repo.saveModeProgress(releasedModeProgress);
        }
        await repo.saveModeProgress(assignedModeProgress);
        await repo.saveActiveGame(nextSession, inputMode, false);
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
    });
    enqueuePersist((repo) => repo.saveActiveGame(nextSession, state.inputMode, false));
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
      return {
        mistakeLimitEnabled,
        activeSession: timedSession ? applyMistakeLimit(timedSession, limit, now) : null,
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
    const active = nextState.activeSession;
    enqueuePersist((repo) =>
      repo.runInTransaction(async () => {
        await persistSettingsState(repo, nextState);
        if (active && active.state.completion.status === 'in-progress') {
          await repo.saveActiveGame(active, nextState.inputMode, nextState.pencilEnabled);
        }
      }),
    );
  },

  setSelectedDigit: (selectedDigit) => set({ selectedDigit }),

  tapCell: (cell) => {
    const now = Date.now();
    const session = getTimedSession(get, now);
    if (!session || !isInProgress(session)) return;
    const { inputMode, selectedDigit, pencilEnabled } = get();
    const given = session.state.puzzle.givens[cell.row]?.[cell.column] ?? null;
    const entry = session.state.entries[cell.row]?.[cell.column] ?? null;
    const editable = given === null;

    if (inputMode === 'cell-first') {
      const nextSession = selectCell(session, cell);
      set({
        activeSession: nextSession,
        selectedDigit: null,
        inputTooltip: null,
      });
      return;
    }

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

    if (selectedDigit === null) {
      if (editable && entry?.validity === 'invalid') {
        const nextSession = eraseCell(session, cell);
        set({
          activeSession: nextSession,
          selectedDigit: null,
          inputTooltip: null,
        });
        persistSessionTransition(get());
        return;
      }

      const nextSession = selectCell(session, cell);
      set({
        activeSession: nextSession,
        selectedDigit: null,
        inputTooltip: null,
      });
      return;
    }

    if (!pencilEnabled) {
      if (editable && entry?.validity === 'invalid' && entry.value === selectedDigit) {
        const nextSession = eraseCell(session, cell);
        set({
          activeSession: nextSession,
          selectedDigit: null,
          inputTooltip: null,
        });
        persistSessionTransition(get());
        return;
      }

      const nextSession = enterValue(session, cell, selectedDigit, now);
      const nextSelectedDigit = clearDigitIfCompleted(nextSession, selectedDigit);
      if (nextSession.state.completion.status !== 'in-progress') {
        stopTimerTracking(now);
      }
      set((state) => ({
        activeSession: nextSession,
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

    const toggledSession = togglePencilNote(session, cell, selectedDigit);
    const didMutate = toggledSession.state !== session.state;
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

  tapDigit: (digit) => {
    const now = Date.now();
    const session = getTimedSession(get, now);
    if (!session || !isInProgress(session)) return;
    const { inputMode, pencilEnabled } = get();
    const selectedCell = session.state.selectedCell;

    if (inputMode === 'cell-first') {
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

      if (isGiven || existingEntry?.validity === 'valid') {
        set({ selectedDigit: null, inputTooltip: null });
        return;
      }

      if (pencilEnabled) {
        const nextSession = togglePencilNote(session, selectedCell, digit);
        set({ activeSession: nextSession, selectedDigit: null, inputTooltip: null });
        if (nextSession.state !== session.state) {
          persistSessionTransition(get());
        }
        return;
      }

      if (existingEntry?.validity === 'invalid' && existingEntry.value === digit) {
        const nextSession = triggerInvalidCellConflict(session, selectedCell);
        set({ activeSession: nextSession, selectedDigit: null, inputTooltip: null });
        return;
      }

      const nextSession = enterValue(session, selectedCell, digit, now);
      if (nextSession.state.completion.status !== 'in-progress') {
        stopTimerTracking(now);
      }
      set((state) => ({
        activeSession: nextSession,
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

    if (clearDigitIfCompleted(session, digit) === null) {
      if (get().inputTooltip) {
        set({ inputTooltip: null });
      }
      return;
    }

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
        autoNotesEnabled: nextPencilEnabled ? false : state.autoNotesEnabled,
        selectedDigit: nextSelectedDigit,
        inputTooltip: null,
        activeSession: timedSession,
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
    set((state) => ({
      autoNotesEnabled: !state.autoNotesEnabled,
      inputTooltip: null,
    }));
  },

  eraseSelected: () => {
    const session = getTimedSession(get);
    if (!session || !isInProgress(session)) return;
    const { inputMode } = get();
    const targetCell = canEraseSelectedCell(session.state)
      ? session.state.selectedCell
      : inputMode === 'digit-first'
        ? findLastInvalidEntryCell(session)
        : null;
    if (targetCell) {
      set({ activeSession: eraseCell(session, targetCell), inputTooltip: null });
      persistSessionTransition(get());
    } else if (get().inputTooltip) {
      set({ inputTooltip: null });
    }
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
    set({ activeSession: nextSession, inputTooltip: null });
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
    if (nextSession.state.completion.status !== 'in-progress') {
      stopTimerTracking(now);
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

  pauseTimer: () => {
    const session = get().activeSession;
    if (!session || session.state.completion.status !== 'in-progress') {
      sessionStartTimeMs = 0;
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
        activeSession: { ...session, state: { ...session.state, elapsedSeconds: nextElapsedSeconds } },
      });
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

  cycleTheme: () => {
    const index = themeIds.indexOf(get().theme);
    set({ theme: themeIds[(index + 1) % themeIds.length] ?? 'default' });
    const nextState = get();
    enqueuePersist((repo) => persistSettingsState(repo, nextState));
  },
}));

useGameStore.subscribe((state, previousState) => {
  if (!state.activeSession && previousState.activeSession) {
    resetTimerTracking(0, false);
  }
});
