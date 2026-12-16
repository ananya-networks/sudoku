import type { DifficultyMode, DifficultyProgress, SudokuPuzzle } from './types';

export type PuzzlePoolItem = Pick<SudokuPuzzle, 'id' | 'difficulty'>;

export type PuzzleOutcome = 'won' | 'lost' | 'abandoned';

export interface PuzzleAssignment {
  readonly progress: DifficultyProgress;
  readonly puzzleId: string;
}

export interface PuzzleOutcomeResult {
  readonly progress: DifficultyProgress;
  /** True only when this assigned puzzle is newly recorded as a win. */
  readonly winRecorded: boolean;
}

/** Each difficulty starts with an independent, empty no-repeat cycle. */
export function createDifficultyProgress(difficulty: DifficultyMode): DifficultyProgress {
  return {
    difficulty,
    usedPuzzleIds: [],
    assignedPuzzleId: null,
  };
}

/**
 * Choose a random unused puzzle from the selected mode. A puzzle stays assigned
 * through a loss for Restart; abandoning it consumes it for this pool cycle.
 */
export function assignNextPuzzle(
  progress: DifficultyProgress,
  puzzles: readonly PuzzlePoolItem[],
  random: () => number = Math.random,
): PuzzleAssignment | null {
  const pool = [...new Set(puzzles.filter((puzzle) => puzzle.difficulty === progress.difficulty).map(({ id }) => id))];
  if (pool.length === 0) {
    return null;
  }

  if (progress.assignedPuzzleId && pool.includes(progress.assignedPuzzleId)) {
    return { progress, puzzleId: progress.assignedPuzzleId };
  }

  const poolIds = new Set(pool);
  const usedPuzzleIds = progress.usedPuzzleIds.filter((id) => poolIds.has(id));
  const used = new Set(usedPuzzleIds);
  const unusedPuzzleIds = pool.filter((id) => !used.has(id));
  const selectionPool = unusedPuzzleIds.length > 0 ? unusedPuzzleIds : pool;
  const selectedIndex = getRandomIndex(selectionPool.length, random);
  const puzzleId = selectionPool[selectedIndex];

  if (!puzzleId) {
    return null;
  }

  const cycleUsedPuzzleIds = unusedPuzzleIds.length > 0 ? usedPuzzleIds : [];
  return {
    puzzleId,
    progress: {
      ...progress,
      usedPuzzleIds: [...cycleUsedPuzzleIds, puzzleId],
      assignedPuzzleId: puzzleId,
    },
  };
}

/** Record a result without changing win stats for losses or abandoned games. */
export function recordPuzzleOutcome(
  progress: DifficultyProgress,
  puzzleId: string,
  outcome: PuzzleOutcome,
): PuzzleOutcomeResult {
  if (progress.assignedPuzzleId !== puzzleId) {
    return { progress, winRecorded: false };
  }

  if (outcome === 'lost') {
    return { progress, winRecorded: false };
  }

  return {
    progress: { ...progress, assignedPuzzleId: null },
    winRecorded: outcome === 'won',
  };
}

function getRandomIndex(length: number, random: () => number): number {
  const randomValue = random();
  if (!Number.isFinite(randomValue)) {
    return 0;
  }
  return Math.min(length - 1, Math.max(0, Math.floor(randomValue * length)));
}
