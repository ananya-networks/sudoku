import { isWinningBoard, validateBoard } from '../../domain/sudoku/engine';
import { createHintInventory } from '../../domain/sudoku/hints';
import { createDifficultyProgress } from '../../domain/sudoku/progression';
import { DEFAULT_MISTAKE_LIMIT } from '../../domain/sudoku/session';
import { DIFFICULTY_MODES, type DifficultyMode } from '../../domain/sudoku/types';
import { catalogManifest, getModePool } from '../data/catalog';
import { useGameStore } from './gameStore';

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

  it('bundles 750 valid symmetric puzzles for each of the six difficulty modes without network access', () => {
    expect(catalogManifest.format).toBe('classic-sudoku-catalog');
    expect(catalogManifest.schemaVersion).toBe(1);

    const seenIds = new Set<string>();
    for (const mode of DIFFICULTY_MODES) {
      const pool = getModePool(mode);
      expect(pool).toHaveLength(750);

      for (const puzzle of pool) {
        expect(puzzle.difficulty).toBe(mode);
        expect(puzzle.geometry).toEqual({ size: 9, box: { rows: 3, columns: 3 } });
        expect(seenIds.has(puzzle.id)).toBe(false);
        seenIds.add(puzzle.id);

        expect(validateBoard(puzzle.givens, puzzle.geometry).isValid).toBe(true);
        expect(puzzle.solutionCount).toBe(1);
        expect(puzzle.referenceSolution).toBeDefined();
        if (puzzle.referenceSolution) {
          expect(isWinningBoard(puzzle.referenceSolution, puzzle.geometry)).toBe(true);
        }
        // Verify 180-degree rotational symmetry.
        for (let r = 0; r < 9; r += 1) {
          for (let c = 0; c < 9; c += 1) {
            expect(puzzle.givens[r]?.[c] === null).toBe(puzzle.givens[8 - r]?.[8 - c] === null);
          }
        }
      }
    }

    expect(seenIds.size).toBe(4_500);
    expect(globalThis.fetch).not.toHaveBeenCalled();
  });

  it('loads puzzles from all six pools offline and avoids repeats until a pool is exhausted', () => {
    for (const mode of DIFFICULTY_MODES) {
      const pool = getModePool(mode);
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

  it('defers loading per-mode puzzle JSON files until the requested mode is accessed', () => {
    jest.isolateModules(() => {
      /* eslint-disable @typescript-eslint/no-require-imports */
      const { getLoadedCatalogModes, getModePool: loadIsolatedPool } =
        require('../data/catalog') as typeof import('../data/catalog');
      const { useGameStore: isolatedStore } = require('./gameStore') as typeof import('./gameStore');
      /* eslint-enable @typescript-eslint/no-require-imports */

      // Importing gameStore at startup does not load any difficulty pool.
      expect(getLoadedCatalogModes()).toEqual([]);

      expect(isolatedStore.getState().startNewGame('hard')).toBe(true);
      expect(getLoadedCatalogModes()).toEqual(['hard']);

      loadIsolatedPool('easy');
      expect(getLoadedCatalogModes()).toEqual(['hard', 'easy']);
    });
  });
});
