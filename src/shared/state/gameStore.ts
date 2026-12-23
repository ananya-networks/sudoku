import { create } from 'zustand';
import catalogData from '../data/puzzle-catalog.json';
import {
  applyFastPencil,
  createGameSession,
  DEFAULT_MISTAKE_LIMIT,
  enterValue,
  eraseCell,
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

type InputMode = 'cell-first' | 'digit-first';
type Catalog = { readonly pools: Record<DifficultyMode, readonly SudokuPuzzle[]> };

const catalog = catalogData as Catalog;
const initialProgress = Object.fromEntries(
  DIFFICULTY_MODES.map((mode) => [mode, createDifficultyProgress(mode)]),
) as Record<DifficultyMode, DifficultyProgress>;
const initialLevels = Object.fromEntries(DIFFICULTY_MODES.map((mode) => [mode, 1])) as Record<DifficultyMode, number>;
const themeIds: ThemeId[] = ['default', 'midnight', 'warm-cream', 'sage'];

interface GameStore {
  activeSession: GameSession | null;
  levelsByMode: Record<DifficultyMode, number>;
  progressByMode: Record<DifficultyMode, DifficultyProgress>;
  gameStatusByMode: Record<DifficultyMode, ModeGameStatus>;
  inputMode: InputMode;
  selectedDigit: number | null;
  pencilEnabled: boolean;
  mistakeLimitEnabled: boolean;
  mistakeLimit: number;
  soundEffectsEnabled: boolean;
  hintInventory: HintInventory;
  availableHints: number;
  theme: ThemeId;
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

const initialHintInventory = createHintInventory();

export const useGameStore = create<GameStore>()((set, get) => ({
  activeSession: null,
  levelsByMode: initialLevels,
  progressByMode: initialProgress,
  gameStatusByMode: createInitialGameStatusByMode(),
  inputMode: 'cell-first',
  selectedDigit: null,
  pencilEnabled: false,
  mistakeLimitEnabled: true,
  mistakeLimit: DEFAULT_MISTAKE_LIMIT,
  soundEffectsEnabled: true,
  hintInventory: initialHintInventory,
  availableHints: initialHintInventory.balance,
  theme: 'default',

  startNewGame: (difficulty) => {
    const pool = catalog.pools[difficulty] ?? [];
    const state = get();
    const releasedProgress = releaseAssignedPuzzle(state.activeSession, state.progressByMode);
    const currentProgress = releasedProgress[difficulty];
    const assignment = assignNextPuzzle(currentProgress, pool);
    if (!assignment) return false;

    const puzzle = pool.find((item) => item.id === assignment.puzzleId);
    if (!puzzle) return false;

    set({
      activeSession: createGameSession(puzzle, {
        mistakeLimit: state.mistakeLimitEnabled ? state.mistakeLimit : null,
        availableHints: state.availableHints,
      }),
      progressByMode: { ...releasedProgress, [difficulty]: assignment.progress },
      inputMode: 'cell-first',
      selectedDigit: null,
      pencilEnabled: false,
    });
    return true;
  },

  restartActiveGame: () => {
    const state = get();
    const session = state.activeSession;
    if (!session) return;
    set({
      activeSession: createGameSession(session.state.puzzle, {
        mistakeLimit: state.mistakeLimitEnabled ? state.mistakeLimit : null,
        availableHints: state.availableHints,
      }),
      inputMode: 'cell-first',
      selectedDigit: null,
      pencilEnabled: false,
    });
  },

  abandonActiveGame: () =>
    set((state) => ({
      activeSession: null,
      selectedDigit: null,
      pencilEnabled: false,
      progressByMode: releaseAssignedPuzzle(state.activeSession, state.progressByMode),
    })),
  setMistakeLimitEnabled: (mistakeLimitEnabled) =>
    set((state) => {
      const limit = mistakeLimitEnabled ? state.mistakeLimit : null;
      return {
        mistakeLimitEnabled,
        activeSession: state.activeSession ? applyMistakeLimit(state.activeSession, limit) : null,
      };
    }),
  setSoundEffectsEnabled: (soundEffectsEnabled) => set({ soundEffectsEnabled }),
  setInputMode: (inputMode) => set({ inputMode, selectedDigit: null }),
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
        set({ activeSession: togglePencilNote(session, cell, selectedDigit) });
      } else {
        const nextSession = enterValue(session, cell, selectedDigit);
        const nextSelectedDigit = resolveNextSelectedDigit(nextSession, selectedDigit);
        set((state) => ({
          activeSession: nextSession,
          selectedDigit: nextSelectedDigit,
          ...updateWinOutcome(
            nextSession,
            state.progressByMode,
            state.levelsByMode,
            state.hintInventory,
            state.gameStatusByMode,
          ),
        }));
      }
      return;
    }

    set({ activeSession: selectCell(session, cell) });
  },

  tapDigit: (digit) => {
    const session = get().activeSession;
    if (!session) return;
    const { inputMode, pencilEnabled } = get();
    const selectedCell = session.state.selectedCell;
    if (inputMode === 'cell-first' && selectedCell) {
      if (pencilEnabled) {
        set({ activeSession: togglePencilNote(session, selectedCell, digit), selectedDigit: digit });
      } else {
        const nextSession = enterValue(session, selectedCell, digit);
        const nextSelectedDigit = resolveNextSelectedDigit(nextSession, digit);
        set((state) => ({
          activeSession: nextSession,
          selectedDigit: nextSelectedDigit,
          ...updateWinOutcome(
            nextSession,
            state.progressByMode,
            state.levelsByMode,
            state.hintInventory,
            state.gameStatusByMode,
          ),
        }));
      }
      return;
    }
    set({ selectedDigit: get().selectedDigit === digit ? null : digit });
  },

  togglePencil: () => set((state) => ({ pencilEnabled: !state.pencilEnabled })),
  autoNotes: () => {
    const session = get().activeSession;
    if (session) set({ activeSession: applyFastPencil(session) });
  },
  eraseSelected: () => {
    const session = get().activeSession;
    const cell = session?.state.selectedCell;
    if (session && cell) set({ activeSession: eraseCell(session, cell) });
  },
  undo: () => {
    const session = get().activeSession;
    if (session) set({ activeSession: undoLastAction(session) });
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
  },
  tick: () => {
    const session = get().activeSession;
    if (!session || session.state.completion.status !== 'in-progress') return;
    set({
      activeSession: { ...session, state: { ...session.state, elapsedSeconds: session.state.elapsedSeconds + 1 } },
    });
  },
  setTheme: (theme) => set({ theme }),
  cycleTheme: () => {
    const index = themeIds.indexOf(get().theme);
    set({ theme: themeIds[(index + 1) % themeIds.length] ?? 'default' });
  },
}));
