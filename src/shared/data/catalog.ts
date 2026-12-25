import type { DifficultyMode, SudokuPuzzle } from '../../domain/sudoku/types';
import manifestData from './catalog/manifest.json';

export interface CatalogManifest {
  readonly format: string;
  readonly schemaVersion: number;
  readonly seed: number;
  readonly ratingMethod: string;
  readonly modes: readonly DifficultyMode[];
}

export const catalogManifest = manifestData as CatalogManifest;

const poolCache: Partial<Record<DifficultyMode, readonly SudokuPuzzle[]>> = {};

function loadModePoolFromBundle(mode: DifficultyMode): readonly SudokuPuzzle[] {
  switch (mode) {
    case 'beginner':
      return require('./catalog/beginner.json') as readonly SudokuPuzzle[];
    case 'easy':
      return require('./catalog/easy.json') as readonly SudokuPuzzle[];
    case 'medium':
      return require('./catalog/medium.json') as readonly SudokuPuzzle[];
    case 'hard':
      return require('./catalog/hard.json') as readonly SudokuPuzzle[];
    case 'expert':
      return require('./catalog/expert.json') as readonly SudokuPuzzle[];
    case 'extreme':
      return require('./catalog/extreme.json') as readonly SudokuPuzzle[];
  }
}

/** Lazily load and cache the bundled puzzle pool for one difficulty mode. */
export function getModePool(mode: DifficultyMode): readonly SudokuPuzzle[] {
  const cached = poolCache[mode];
  if (cached) {
    return cached;
  }
  const pool = loadModePoolFromBundle(mode);
  poolCache[mode] = pool;
  return pool;
}

/** Return the difficulty modes whose bundled puzzle pools have been loaded into memory. */
export function getLoadedCatalogModes(): DifficultyMode[] {
  return (Object.keys(poolCache) as DifficultyMode[]).filter((mode) => poolCache[mode] !== undefined);
}
