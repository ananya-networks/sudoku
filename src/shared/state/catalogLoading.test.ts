import { isWinningBoard, validateBoard } from '../../domain/sudoku/engine';
import { createHintInventory } from '../../domain/sudoku/hints';
import { createDifficultyProgress } from '../../domain/sudoku/progression';
import { DEFAULT_MISTAKE_LIMIT } from '../../domain/sudoku/session';
import { DIFFICULTY_MODES, type DifficultyMode, type SudokuPuzzle } from '../../domain/sudoku/types';
import catalogData from '../data/puzzle-catalog.json';
import { useGameStore } from './gameStore';

type BundledCatalog = {
  readonly format: string;
  readonly schemaVersion: number;
  readonly pools: Record<DifficultyMode, readonly SudokuPuzzle[]>;
};

const catalog = catalogData as BundledCatalog;

function resetStore() {
  useGameStore.setState({
    activeSession: null,
    levelsByMode: Object.fromEntries(DIFFICULTY_MODES.map((mode) => [mode, 1])) as Record<DifficultyMode, number>,
    progressByMode: Object.fromEntries(
      DIFFICULTY_MODES.map((mode) => [mode, createDifficultyProgress(mode)]),
    ) as ReturnType<typeof useGameStore.getState>['progressByMode'],
    inputMode: 'cell-first',
    selectedDigit: null,
    pencilEnabled: false,
    mistakeLimitEnabled: true,
    mistakeLimit: DEFAULT_MISTAKE_LIMIT,
    hintInventory: createHintInventory(),
    availableHints: 5,
    theme: 'default',
  });
}

describe('offline puzzle catalog and pool rotation', () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    resetStore();
    globalThis.fetch = jest.fn(() => {
      throw new Error('Network access is disabled for offline catalog verification.');
    }) as typeof fetch;
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  it('bundles 1,500 valid puzzles for each of the six difficulty modes without network access', () => {
    expect(catalog.format).toBe('classic-sudoku-catalog');
    expect(catalog.schemaVersion).toBe(1);

    const seenIds = new Set<string>();
    for (const mode of DIFFICULTY_MODES) {
      const pool = catalog.pools[mode];
      expect(pool).toHaveLength(1_500);

      for (const puzzle of pool) {
        expect(puzzle.difficulty).toBe(mode);
        expect(puzzle.geometry).toEqual({ size: 9, box: { rows: 3, columns: 3 } });
        expect(seenIds.has(puzzle.id)).toBe(false);
        seenIds.add(puzzle.id);

        expect(validateBoard(puzzle.givens, puzzle.geometry).isValid).toBe(true);
        expect(puzzle.referenceSolution).toBeDefined();
        if (puzzle.referenceSolution) {
          expect(isWinningBoard(puzzle.referenceSolution, puzzle.geometry)).toBe(true);
        }
      }
    }

    expect(seenIds.size).toBe(9_000);
    expect(globalThis.fetch).not.toHaveBeenCalled();
  });

  it('loads puzzles from all six pools offline and avoids repeats until a pool is exhausted', () => {
    for (const mode of DIFFICULTY_MODES) {
      const pool = catalog.pools[mode];
      const drawnIds: string[] = [];

      for (let count = 0; count < pool.length; count += 1) {
        const started = useGameStore.getState().startNewGame(mode);
        expect(started).toBe(true);

        const active = useGameStore.getState().activeSession;
        expect(active).not.toBeNull();
        expect(active?.state.puzzle.difficulty).toBe(mode);
        if (active) {
          drawnIds.push(active.state.puzzle.id);
        }
      }

      expect(drawnIds).toHaveLength(pool.length);
      expect(new Set(drawnIds).size).toBe(pool.length);

      const nextCycleStarted = useGameStore.getState().startNewGame(mode);
      expect(nextCycleStarted).toBe(true);

      const recycledPuzzle = useGameStore.getState().activeSession?.state.puzzle;
      expect(recycledPuzzle).toBeDefined();
      expect(pool.some((item) => item.id === recycledPuzzle?.id)).toBe(true);
      expect(useGameStore.getState().progressByMode[mode].usedPuzzleIds).toEqual([recycledPuzzle?.id]);
    }

    expect(globalThis.fetch).not.toHaveBeenCalled();
  });
});
