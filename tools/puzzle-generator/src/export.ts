import type { DifficultyMode, GridGeometry, PuzzleRating, SudokuBoard, SudokuPuzzle } from '../../../src/domain/sudoku/types';
import { RATING_METHOD, type RatedPools, type RatedPuzzle } from './rating';

const GRID_GEOMETRY: GridGeometry = { size: 9, box: { rows: 3, columns: 3 } };

export interface BundledPuzzle extends Omit<SudokuPuzzle, 'rating'> {
  readonly id: string;
  readonly rating: PuzzleRating;
}

export interface BundledPuzzleCatalog {
  readonly format: 'classic-sudoku-catalog';
  readonly schemaVersion: 1;
  readonly seed: number;
  readonly ratingMethod: typeof RATING_METHOD;
  readonly pools: Readonly<Record<DifficultyMode, readonly BundledPuzzle[]>>;
}

export interface ExportOptions {
  readonly idPrefix?: string;
}

/** Convert a rated puzzle into the compact, mobile-bundleable puzzle contract. */
export function exportSinglePuzzle(puzzle: RatedPuzzle, idPrefix?: string): BundledPuzzle {
  if (!Number.isFinite(puzzle.rating.score) || !puzzle.rating.techniques.includes(puzzle.rating.hardestTechnique)) {
    throw new Error(`Cannot export ${puzzle.difficulty} puzzle with incomplete rating metadata.`);
  }
  const id = createStablePuzzleId(puzzle.difficulty, puzzle.givens, idPrefix);
  const rating: PuzzleRating = {
    score: puzzle.rating.score,
    techniques: [...puzzle.rating.techniques],
    hardestTechnique: puzzle.rating.hardestTechnique,
  };
  return {
    id,
    geometry: GRID_GEOMETRY,
    givens: puzzle.givens,
    difficulty: puzzle.difficulty,
    rating,
    referenceSolution: puzzle.referenceSolution,
    solutionCount: 1,
  };
}

/** Convert full generator diagnostics into the compact, mobile-bundleable catalog contract. */
export function exportPuzzleCatalog(seed: number, pools: RatedPools, options: ExportOptions = {}): BundledPuzzleCatalog {
  const usedIds = new Set<string>();
  const exportMode = (difficulty: DifficultyMode): BundledPuzzle[] => {
    const pool = pools[difficulty];
    if (!Array.isArray(pool) || pool.length === 0) throw new Error(`Cannot export an empty ${difficulty} pool.`);
    return pool.map((puzzle): BundledPuzzle => {
      if (puzzle.difficulty !== difficulty) {
        throw new Error(`Cannot export a puzzle from the wrong ${difficulty} pool.`);
      }
      const exported = exportSinglePuzzle(puzzle, options.idPrefix);
      if (usedIds.has(exported.id)) throw new Error(`Stable puzzle ID collision: ${exported.id}`);
      usedIds.add(exported.id);
      return exported;
    });
  };
  const catalogPools: Record<DifficultyMode, BundledPuzzle[]> = {
    beginner: exportMode('beginner'),
    easy: exportMode('easy'),
    medium: exportMode('medium'),
    hard: exportMode('hard'),
    expert: exportMode('expert'),
    extreme: exportMode('extreme'),
  };

  return {
    format: 'classic-sudoku-catalog',
    schemaVersion: 1,
    seed,
    ratingMethod: RATING_METHOD,
    pools: catalogPools,
  };
}

/** Content-derived ID: stable if the same mode and givens are regenerated in a different order. */
export function createStablePuzzleId(difficulty: DifficultyMode, givens: SudokuBoard, prefix?: string): string {
  const text = `${difficulty}:${givens.map((row) => row.map((digit) => digit ?? '.').join('')).join('')}`;
  const mask = 0xffff_ffff_ffff_ffffn;
  let hash = 0xcbf2_9ce4_8422_2325n;
  for (let index = 0; index < text.length; index += 1) {
    hash ^= BigInt(text.charCodeAt(index));
    hash = (hash * 0x0000_0100_0000_01b3n) & mask;
  }
  const head = prefix ? `${prefix}-${difficulty}` : difficulty;
  return `${head}-${hash.toString(16).padStart(16, '0')}`;
}
