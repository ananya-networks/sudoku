import { create } from 'zustand';
import catalogData from '../data/puzzle-catalog.json';
import type { InputMode, SudokuPersistenceRepository } from '../data/persistence';
import {
  applyFastPencil,
  createGameSession,
  DEFAULT_MISTAKE_LIMIT,
  enterValue,
  eraseCell,
  getRemainingDigitCounts,
  resolveNextSelectedDigit,
  selectCell,
  setMistakeLimit as applyMistakeLimit,
  togglePencilNote,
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
  type SudokuPuzzle,
} from '../../domain/sudoku/types';
import type { ThemeId } from '../theme/tokens';

type Catalog = { readonly pools: Record<DifficultyMode, readonly SudokuPuzzle[]> };

const catalog = catalogData as Catalog;
const initialProgress = Object.fromEntries(
  DIFFICULTY_MODES.map((mode) => [mode, createDifficultyProgress(mode)]),
) as Record<DifficultyMode, DifficultyProgress>;
const initialLevels = Object.fromEntries(DIFFICULTY_MODES.map((mode) => [mode, 1])) as Record<DifficultyMode, number>;
const themeIds: ThemeId[] = ['default', 'midnight', 'warm-cream', 'sage'];
const ELAPSED_PERSIST_INTERVAL_SECONDS = 15;

let persistenceRepository: SudokuPersistenceRepository | null = null;

export function setPersistenceRepository(repository: SudokuPersistenceRepository | null): void {
  persistenceRepository = repository;
}

export async function hydrateFromPersistence(repository: SudokuPersistenceRepository): Promise<void> {
  persistenceRepository = repository;
  const snapshot = await repository.loadSnapshot(catalog.pools);
  useGameStore.setState({
    activeSession: snapshot.activeSession,
    levelsByMode: snapshot.levelsByMode,
    progressByMode: snapshot.progressByMode,
    gameStatusByMode: snapshot.gameStatusByMode,
    inputMode: snapshot.settings.inputMode,
    selectedDigit: null,
    inputTooltip: null,
    pencilEnabled: snapshot.pencilEnabled,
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
  tick: () => void;
  persistElapsedTime: () => void;
  setTheme: (theme: ThemeId) => void;
  cycleTheme: () => void;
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

function findMatchingValidCell(session: GameSession, digit: number | null): CellPosition | null {
  if (digit === null) return null;
  const { puzzle, entries, selectedCell } = session.state;
  if (selectedCell) {
    const selectedGiven = puzzle.givens[selectedCell.row]?.[selectedCell.column] ?? null;
    const selectedEntry = entries[selectedCell.row]?.[selectedCell.column] ?? null;
    const selectedValid = selectedGiven ?? (selectedEntry?.validity === 'valid' ? selectedEntry.value : null);
    if (selectedValid === digit) {
      return selectedCell;
    }
  }
  const size = puzzle.geometry.size;
  for (let row = 0; row < size; row += 1) {
    for (let column = 0; column < size; column += 1) {
      const given = puzzle.givens[row]?.[column] ?? null;
      const entry = entries[row]?.[column] ?? null;
      const validDigit = given ?? (entry?.validity === 'valid' ? entry.value : null);
      if (validDigit === digit) {
        return { row, column };
      }
    }
  }
  return null;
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
  mistakeLimitEnabled: true,
  mistakeLimit: DEFAULT_MISTAKE_LIMIT,
  soundEffectsEnabled: true,
  hintInventory: initialHintInventory,
  availableHints: initialHintInventory.balance,
  theme: 'default',

  markHydrated: () => set({ hydrated: true }),
  clearInputTooltip: () => set({ inputTooltip: null }),

  startNewGame: (difficulty) => {
    const pool = catalog.pools[difficulty] ?? [];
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

    set({
      activeSession: nextSession,
      progressByMode: nextProgressByMode,
      selectedDigit: null,
      inputTooltip: null,
      pencilEnabled: false,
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
    set({
      activeSession: nextSession,
      selectedDigit: null,
      inputTooltip: null,
      pencilEnabled: false,
    });
    enqueuePersist((repo) => repo.saveActiveGame(nextSession, state.inputMode, false));
  },

  abandonActiveGame: () => {
    const previousSession = get().activeSession;
    const nextProgress = releaseAssignedPuzzle(previousSession, get().progressByMode);
    set({
      activeSession: null,
      selectedDigit: null,
      inputTooltip: null,
      pencilEnabled: false,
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

  setMistakeLimitEnabled: (mistakeLimitEnabled) => {
    set((state) => {
      const limit = mistakeLimitEnabled ? state.mistakeLimit : null;
      return {
        mistakeLimitEnabled,
        activeSession: state.activeSession ? applyMistakeLimit(state.activeSession, limit) : null,
      };
    });
    const nextState = get();
    const lostByToggle = nextState.activeSession?.state.completion.status === 'lost';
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
    set({ inputMode, selectedDigit: null, inputTooltip: null });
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
    const session = get().activeSession;
    if (!session) return;
    const { inputMode, selectedDigit, pencilEnabled } = get();
    const given = session.state.puzzle.givens[cell.row]?.[cell.column];
    const entry = session.state.entries[cell.row]?.[cell.column];
    const editable = given === null;

    if (inputMode === 'digit-first' && editable && entry === null && selectedDigit !== null) {
      if (pencilEnabled) {
        const nextSession = togglePencilNote(session, cell, selectedDigit);
        set({ activeSession: nextSession, inputTooltip: null });
        persistSessionTransition(get());
      } else {
        const enteredSession = enterValue(session, cell, selectedDigit);
        const nextSelectedDigit = resolveNextSelectedDigit(enteredSession, selectedDigit);
        const nextSession =
          nextSelectedDigit !== selectedDigit
            ? selectCell(enteredSession, findMatchingValidCell(enteredSession, nextSelectedDigit))
            : enteredSession;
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
      }
      return;
    }

    const nextSession = selectCell(session, cell);
    if (inputMode === 'digit-first') {
      const validDigit = given ?? (entry?.validity === 'valid' ? entry.value : null);
      if (validDigit !== null) {
        const remaining = getRemainingDigitCounts(nextSession.state)[validDigit - 1]?.remaining ?? 0;
        set({
          activeSession: nextSession,
          selectedDigit: remaining > 0 ? validDigit : null,
          inputTooltip: null,
        });
        persistSessionTransition(get());
        return;
      }
    }

    set({ activeSession: nextSession, inputTooltip: null });
    persistSessionTransition(get());
  },

  tapDigit: (digit) => {
    const session = get().activeSession;
    if (!session) return;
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

      if (pencilEnabled) {
        if (isGiven || existingEntry !== null) {
          set((state) => ({
            selectedDigit: null,
            inputTooltip: {
              id: (state.inputTooltip?.id ?? 0) + 1,
              message: 'Select an empty cell first',
            },
          }));
          return;
        }
        const nextSession = togglePencilNote(session, selectedCell, digit);
        set({ activeSession: nextSession, selectedDigit: null, inputTooltip: null });
        persistSessionTransition(get());
        return;
      }

      if (isGiven) {
        set((state) => ({
          selectedDigit: null,
          inputTooltip: {
            id: (state.inputTooltip?.id ?? 0) + 1,
            message: 'Select an empty cell first',
          },
        }));
        return;
      }

      const nextSession = enterValue(session, selectedCell, digit);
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

    const nextSelectedDigit = get().selectedDigit === digit ? null : digit;
    const nextSession = selectCell(session, findMatchingValidCell(session, nextSelectedDigit));
    set({
      activeSession: nextSession,
      selectedDigit: nextSelectedDigit,
      inputTooltip: null,
    });
    persistSessionTransition(get());
  },

  togglePencil: () => {
    set((state) => ({
      pencilEnabled: !state.pencilEnabled,
      selectedDigit: state.inputMode === 'cell-first' ? null : state.selectedDigit,
      inputTooltip: null,
    }));
    persistSessionTransition(get());
  },

  autoNotes: () => {
    const session = get().activeSession;
    if (session) {
      set({ activeSession: applyFastPencil(session) });
      persistSessionTransition(get());
    }
  },

  eraseSelected: () => {
    const session = get().activeSession;
    const cell = session?.state.selectedCell;
    if (session && cell) {
      set({ activeSession: eraseCell(session, cell) });
      persistSessionTransition(get());
    }
  },

  undo: () => {
    const session = get().activeSession;
    if (session) {
      set({ activeSession: undoLastAction(session) });
      persistSessionTransition(get());
    }
  },

  smartHint: () => {
    const state = get();
    const session = state.activeSession;
    if (!session) return;
    const result = applySmartHint(
      { ...session, availableHints: state.hintInventory.balance },
      session.state.selectedCell,
    );
    if (!result.hint) return;

    const spentInventory = spendHint(state.hintInventory);
    const nextSelectedDigit = resolveNextSelectedDigit(result.session, state.selectedDigit);
    set((current) => ({
      activeSession: result.session,
      selectedDigit: nextSelectedDigit,
      ...updateWinOutcome(
        result.session,
        current.progressByMode,
        current.levelsByMode,
        spentInventory,
        current.gameStatusByMode,
      ),
    }));
    persistSessionTransition(get(), { hintInventoryChanged: true });
  },

  tick: () => {
    const session = get().activeSession;
    if (!session || session.state.completion.status !== 'in-progress') return;
    const nextElapsedSeconds = session.state.elapsedSeconds + 1;
    const puzzleId = session.state.puzzle.id;
    set({
      activeSession: { ...session, state: { ...session.state, elapsedSeconds: nextElapsedSeconds } },
    });
    if (nextElapsedSeconds % ELAPSED_PERSIST_INTERVAL_SECONDS === 0) {
      enqueuePersist((repo) => repo.saveActiveGameElapsedSeconds(puzzleId, nextElapsedSeconds));
    }
  },

  persistElapsedTime: () => {
    const session = get().activeSession;
    if (!session || session.state.completion.status !== 'in-progress') return;
    const puzzleId = session.state.puzzle.id;
    const elapsedSeconds = session.state.elapsedSeconds;
    enqueuePersist((repo) => repo.saveActiveGameElapsedSeconds(puzzleId, elapsedSeconds));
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
