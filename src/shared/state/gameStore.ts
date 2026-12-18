import { create } from 'zustand';
import catalogData from '../data/puzzle-catalog.json';
import {
  applyFastPencil,
  createGameSession,
  enterValue,
  eraseCell,
  selectCell,
  togglePencilNote,
  undoLastAction,
  useSmartHint as applySmartHint,
  type GameSession,
} from '../../domain/sudoku/session';
import { assignNextPuzzle, createDifficultyProgress, recordPuzzleOutcome } from '../../domain/sudoku/progression';
import { DIFFICULTY_MODES, type CellPosition, type DifficultyMode, type DifficultyProgress, type SudokuPuzzle } from '../../domain/sudoku/types';
import type { ThemeId } from '../theme/tokens';

type InputMode = 'cell-first' | 'digit-first';
type Catalog = { readonly pools: Record<DifficultyMode, readonly SudokuPuzzle[]> };

const catalog = catalogData as Catalog;
const initialProgress = Object.fromEntries(
  DIFFICULTY_MODES.map((mode) => [mode, createDifficultyProgress(mode)]),
) as Record<DifficultyMode, DifficultyProgress>;
const initialLevels = Object.fromEntries(DIFFICULTY_MODES.map((mode) => [mode, 0])) as Record<DifficultyMode, number>;
const themeIds: ThemeId[] = ['default', 'midnight', 'rose', 'sage'];

interface GameStore {
  activeSession: GameSession | null;
  activeLevel: number | null;
  levelsByMode: Record<DifficultyMode, number>;
  progressByMode: Record<DifficultyMode, DifficultyProgress>;
  inputMode: InputMode;
  selectedDigit: number | null;
  pencilEnabled: boolean;
  availableHints: number;
  theme: ThemeId;
  startNewGame: (difficulty: DifficultyMode) => boolean;
  restartActiveGame: () => void;
  abandonActiveGame: () => void;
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
  cycleTheme: () => void;
}

function updateAfterAction(session: GameSession, progress: Record<DifficultyMode, DifficultyProgress>) {
  if (session.state.completion.status !== 'won') return progress;
  const mode = session.state.puzzle.difficulty;
  const outcome = recordPuzzleOutcome(progress[mode], session.state.puzzle.id, 'won');
  return { ...progress, [mode]: outcome.progress };
}

function releaseAssignedPuzzle(session: GameSession | null, progress: Record<DifficultyMode, DifficultyProgress>) {
  if (!session || session.state.completion.status === 'won') return progress;
  const mode = session.state.puzzle.difficulty;
  const outcome = recordPuzzleOutcome(progress[mode], session.state.puzzle.id, 'abandoned');
  return { ...progress, [mode]: outcome.progress };
}

export const useGameStore = create<GameStore>()((set, get) => ({
  activeSession: null,
  activeLevel: null,
  levelsByMode: initialLevels,
  progressByMode: initialProgress,
  inputMode: 'cell-first',
  selectedDigit: null,
  pencilEnabled: false,
  availableHints: 0,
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

    const nextLevel = state.levelsByMode[difficulty] + 1;
    set((currentState) => ({
      activeSession: createGameSession(puzzle, { availableHints: state.availableHints }),
      activeLevel: nextLevel,
      levelsByMode: { ...currentState.levelsByMode, [difficulty]: nextLevel },
      progressByMode: { ...releasedProgress, [difficulty]: assignment.progress },
      inputMode: 'cell-first',
      selectedDigit: null,
      pencilEnabled: false,
    }));
    return true;
  },

  restartActiveGame: () => {
    const session = get().activeSession;
    if (!session) return;
    set({
      activeSession: createGameSession(session.state.puzzle, {
        mistakeLimit: session.state.mistakeLimit,
        availableHints: get().availableHints,
      }),
      inputMode: 'cell-first',
      selectedDigit: null,
      pencilEnabled: false,
    });
  },

  abandonActiveGame: () => set((state) => ({
    activeSession: null,
    activeLevel: null,
    selectedDigit: null,
    pencilEnabled: false,
    progressByMode: releaseAssignedPuzzle(state.activeSession, state.progressByMode),
  })),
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
        set((state) => ({
          activeSession: nextSession,
          progressByMode: updateAfterAction(nextSession, state.progressByMode),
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
        set((state) => ({
          activeSession: nextSession,
          selectedDigit: digit,
          progressByMode: updateAfterAction(nextSession, state.progressByMode),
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
    const session = get().activeSession;
    const cell = session?.state.selectedCell;
    if (!session || !cell) return;
    const result = applySmartHint({ ...session, availableHints: get().availableHints }, cell);
    set((state) => ({
      activeSession: result.session,
      availableHints: result.session.availableHints,
      progressByMode: updateAfterAction(result.session, state.progressByMode),
    }));
  },
  tick: () => {
    const session = get().activeSession;
    if (!session || session.state.completion.status !== 'in-progress') return;
    set({ activeSession: { ...session, state: { ...session.state, elapsedSeconds: session.state.elapsedSeconds + 1 } } });
  },
  cycleTheme: () => {
    const index = themeIds.indexOf(get().theme);
    set({ theme: themeIds[(index + 1) % themeIds.length] ?? 'default' });
  },
}));
