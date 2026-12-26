import { createGameSession } from '../../domain/sudoku/session';
import { createInitialGameStatusByMode } from '../../domain/sudoku/status';
import { createDifficultyProgress } from '../../domain/sudoku/progression';
import { DIFFICULTY_MODES, type GridGeometry, type SudokuPuzzle } from '../../domain/sudoku/types';
import { useGameStore } from './gameStore';

const geometry4: GridGeometry = { size: 4, box: { rows: 2, columns: 2 } };

function makeNearlySolvedPuzzle(id: string, difficulty: (typeof DIFFICULTY_MODES)[number]): SudokuPuzzle {
  return {
    id,
    geometry: geometry4,
    difficulty,
    givens: [
      [1, null, 3, 4],
      [3, 4, 1, 2],
      [2, 1, 4, 3],
      [4, 3, 2, 1],
    ],
  };
}

function resetStore() {
  useGameStore.setState({
    activeSession: null,
    gameStatusByMode: createInitialGameStatusByMode(),
    progressByMode: Object.fromEntries(
      DIFFICULTY_MODES.map((mode) => [mode, createDifficultyProgress(mode)]),
    ) as ReturnType<typeof useGameStore.getState>['progressByMode'],
    levelsByMode: Object.fromEntries(DIFFICULTY_MODES.map((mode) => [mode, 1])) as ReturnType<
      typeof useGameStore.getState
    >['levelsByMode'],
    inputMode: 'cell-first',
    selectedDigit: null,
    pencilEnabled: false,
    mistakeLimitEnabled: true,
    mistakeLimit: 5,
  });
}

describe('gameStore stats reconciliation', () => {
  beforeEach(() => {
    resetStore();
  });

  it('records gamesWon, perfectWins, and bestTimeSeconds on a clean win', () => {
    const puzzle = makeNearlySolvedPuzzle('p1', 'easy');
    useGameStore.setState({
      activeSession: {
        ...createGameSession(puzzle),
        state: {
          ...createGameSession(puzzle).state,
          elapsedSeconds: 42,
        },
      },
      progressByMode: {
        ...useGameStore.getState().progressByMode,
        easy: { difficulty: 'easy', usedPuzzleIds: ['p1'], assignedPuzzleId: 'p1' },
      },
    });

    useGameStore.getState().tapCell({ row: 0, column: 1 });
    useGameStore.getState().tapDigit(2);

    expect(useGameStore.getState().gameStatusByMode.easy).toEqual({
      mode: 'easy',
      gamesWon: 1,
      perfectWins: 1,
      bestTimeSeconds: 42,
    });
    expect(useGameStore.getState().gameStatusByMode.beginner.gamesWon).toBe(0);
  });

  it('does not count wins using Smart Hint or mistakes as perfectWins', () => {
    const puzzle = makeNearlySolvedPuzzle('p2', 'medium');
    useGameStore.setState({
      activeSession: {
        ...createGameSession(puzzle),
        state: {
          ...createGameSession(puzzle).state,
          elapsedSeconds: 75,
        },
      },
      progressByMode: {
        ...useGameStore.getState().progressByMode,
        medium: { difficulty: 'medium', usedPuzzleIds: ['p2'], assignedPuzzleId: 'p2' },
      },
    });

    useGameStore.getState().tapCell({ row: 0, column: 1 });
    useGameStore.getState().smartHint();

    expect(useGameStore.getState().gameStatusByMode.medium).toEqual({
      mode: 'medium',
      gamesWon: 1,
      perfectWins: 0,
      bestTimeSeconds: 75,
    });
  });

  it('does not record lost or abandoned attempts', () => {
    useGameStore.getState().startNewGame('hard');
    const started = useGameStore.getState().activeSession;
    expect(started).not.toBeNull();
    if (!started) return;

    // Abandon active puzzle
    useGameStore.getState().abandonActiveGame();
    expect(useGameStore.getState().gameStatusByMode.hard).toEqual({
      mode: 'hard',
      gamesWon: 0,
      perfectWins: 0,
      bestTimeSeconds: null,
    });

    // Lose a puzzle by hitting mistake limit
    const puzzle = makeNearlySolvedPuzzle('p3', 'hard');
    useGameStore.setState({
      activeSession: createGameSession(puzzle, { mistakeLimit: 1 }),
      progressByMode: {
        ...useGameStore.getState().progressByMode,
        hard: { difficulty: 'hard', usedPuzzleIds: ['p3'], assignedPuzzleId: 'p3' },
      },
    });

    useGameStore.getState().tapCell({ row: 0, column: 1 });
    useGameStore.getState().tapDigit(1); // invalid: duplicates row/col 1

    expect(useGameStore.getState().activeSession?.state.completion.status).toBe('lost');
    expect(useGameStore.getState().gameStatusByMode.hard).toEqual({
      mode: 'hard',
      gamesWon: 0,
      perfectWins: 0,
      bestTimeSeconds: null,
    });
  });

  it('abandonOutcomeSession clears finished outcomes and releases lost assignments without affecting in-progress sessions', () => {
    // Lost session clears activeSession and releases assignedPuzzleId
    const lostPuzzle = makeNearlySolvedPuzzle('p-lost', 'hard');
    useGameStore.setState({
      activeSession: createGameSession(lostPuzzle, { mistakeLimit: 1 }),
      progressByMode: {
        ...useGameStore.getState().progressByMode,
        hard: { difficulty: 'hard', usedPuzzleIds: ['p-lost'], assignedPuzzleId: 'p-lost' },
      },
    });
    useGameStore.getState().tapCell({ row: 0, column: 1 });
    useGameStore.getState().tapDigit(1);
    expect(useGameStore.getState().activeSession?.state.completion.status).toBe('lost');

    useGameStore.getState().abandonOutcomeSession('p-lost');
    expect(useGameStore.getState().activeSession).toBeNull();
    expect(useGameStore.getState().progressByMode.hard.assignedPuzzleId).toBeNull();

    // Won session clears activeSession
    const wonPuzzle = makeNearlySolvedPuzzle('p-won', 'easy');
    useGameStore.setState({
      activeSession: createGameSession(wonPuzzle),
      progressByMode: {
        ...useGameStore.getState().progressByMode,
        easy: { difficulty: 'easy', usedPuzzleIds: ['p-won'], assignedPuzzleId: 'p-won' },
      },
    });
    useGameStore.getState().tapCell({ row: 0, column: 1 });
    useGameStore.getState().tapDigit(2);
    expect(useGameStore.getState().activeSession?.state.completion.status).toBe('won');

    useGameStore.getState().abandonOutcomeSession('p-won');
    expect(useGameStore.getState().activeSession).toBeNull();

    // In-progress or mismatched puzzleId is preserved
    const activePuzzle = makeNearlySolvedPuzzle('p-active', 'beginner');
    useGameStore.setState({
      activeSession: createGameSession(activePuzzle),
      progressByMode: {
        ...useGameStore.getState().progressByMode,
        beginner: { difficulty: 'beginner', usedPuzzleIds: ['p-active'], assignedPuzzleId: 'p-active' },
      },
    });
    useGameStore.getState().abandonOutcomeSession('p-active');
    useGameStore.getState().abandonOutcomeSession('other-puzzle');
    expect(useGameStore.getState().activeSession?.state.puzzle.id).toBe('p-active');
    expect(useGameStore.getState().progressByMode.beginner.assignedPuzzleId).toBe('p-active');
  });
});
