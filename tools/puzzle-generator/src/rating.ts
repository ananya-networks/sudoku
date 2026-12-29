import { calculateCandidates, isWinningBoard, validateBoard } from '../../../src/domain/sudoku/engine';
import { DIFFICULTY_MODES } from '../../../src/domain/sudoku/types';
import type { DifficultyMode, SolvingTechnique, SudokuBoard } from '../../../src/domain/sudoku/types';
import {
  EMPTY_CELL_RANGE_BY_MODE,
  MIN_UNIT_CLUES_BY_MODE,
  candidateDigits,
  classifyTechniqueMode,
  hasMinCluesPerUnit,
  hasRotationalSymmetry,
  type GeneratedPuzzle,
} from './generator';
import { TECHNIQUE_ORDER, emptyTechniqueCounts, solveWithTechniques } from './techniques';

export const RATING_METHOD = 'solver-effort+techniques+candidate-pressure-v3' as const;

export interface PreRating {
  /** Deterministic score based on technique use, candidate pressure, and search effort. */
  readonly score: number;
  readonly emptyCells: number;
  readonly initialCandidateCount: number;
  readonly searchNodes: number;
  readonly branchDepth: number;
  readonly techniques: readonly SolvingTechnique[];
  readonly techniqueApplications: Readonly<Record<SolvingTechnique, number>>;
  readonly hardestTechnique: SolvingTechnique;
  readonly logicSolved: boolean;
  readonly method: typeof RATING_METHOD;
}

export type RatedPuzzle = GeneratedPuzzle & { readonly rating: PreRating };
export type RatedPools = Record<DifficultyMode, RatedPuzzle[]>;

export interface ModeRatingSummary {
  readonly difficulty: DifficultyMode;
  readonly count: number;
  readonly emptyRange: { readonly min: number; readonly max: number };
  readonly scoreRange: { readonly min: number; readonly median: number; readonly max: number };
  readonly searchNodeRange: { readonly min: number; readonly median: number; readonly max: number };
  readonly distinctRatingCount: number;
  readonly candidatePressureRange: { readonly min: number; readonly median: number; readonly max: number };
  readonly logicSolvedCount: number;
  readonly hardestTechniques: Readonly<Record<SolvingTechnique, number>>;
}

export interface ValidationOptions {
  readonly modes?: readonly DifficultyMode[];
  readonly allowRelaxedEmptyRange?: boolean;
  readonly extremeMinEmpty?: number;
}

/** Validate puzzle/reference data, symmetry, unit-clue floors, technique tier, and rating for every pool item. */
export function validateAndRatePools(
  pools: Record<DifficultyMode, GeneratedPuzzle[]>,
  options: ValidationOptions = {},
): { readonly pools: RatedPools; readonly summaries: readonly ModeRatingSummary[] } {
  const activeModes = options.modes ?? DIFFICULTY_MODES;
  const ratedPools: RatedPools = {
    beginner: [],
    easy: [],
    medium: [],
    hard: [],
    expert: [],
    extreme: [],
  };
  const summaries: ModeRatingSummary[] = [];

  for (const difficulty of activeModes) {
    const puzzles = pools[difficulty];
    if (!Array.isArray(puzzles) || puzzles.length === 0) {
      throw new Error(`The ${difficulty} pool is missing or empty.`);
    }
    const rated = puzzles.map((puzzle, index) => ratePuzzle(puzzle, difficulty, index, options));
    ratedPools[difficulty] = rated;
    summaries.push(summarizeMode(difficulty, rated));
  }

  return { pools: ratedPools, summaries };
}

export function rateSinglePuzzle(
  puzzle: GeneratedPuzzle,
  expectedMode: DifficultyMode,
  index: number,
  options: ValidationOptions = {},
): RatedPuzzle {
  return ratePuzzle(puzzle, expectedMode, index, options);
}

function ratePuzzle(
  puzzle: GeneratedPuzzle,
  expectedMode: DifficultyMode,
  index: number,
  options: ValidationOptions,
): RatedPuzzle {
  const location = `${expectedMode}[${index}]`;
  if (puzzle.difficulty !== expectedMode) throw new Error(`${location} has the wrong assigned mode.`);
  if (!validateBoard(puzzle.givens, { size: 9, box: { rows: 3, columns: 3 } }).isValid) {
    throw new Error(`${location} has conflicting or malformed givens.`);
  }
  if (!hasRotationalSymmetry(puzzle.givens)) {
    throw new Error(`${location} does not have 180-degree rotational symmetry.`);
  }
  if (!isWinningBoard(puzzle.referenceSolution, { size: 9, box: { rows: 3, columns: 3 } })) {
    throw new Error(`${location} has an invalid reference solution.`);
  }

  let emptyCells = 0;
  for (let row = 0; row < 9; row += 1) {
    for (let column = 0; column < 9; column += 1) {
      const given = puzzle.givens[row]?.[column];
      const solved = puzzle.referenceSolution[row]?.[column];
      if (given === null) emptyCells += 1;
      else if (given !== solved) throw new Error(`${location} reference solution conflicts with a given.`);
    }
  }

  if (!options.allowRelaxedEmptyRange) {
    const range = EMPTY_CELL_RANGE_BY_MODE[expectedMode];
    const min = expectedMode === 'extreme' ? (options.extremeMinEmpty ?? range.min) : range.min;
    if (emptyCells < min || emptyCells > range.max) {
      throw new Error(`${location} has ${emptyCells} empty cells; expected ${min}–${range.max} for ${expectedMode}.`);
    }
  }

  const minUnitClues = MIN_UNIT_CLUES_BY_MODE[expectedMode];
  if (minUnitClues !== undefined && !hasMinCluesPerUnit(puzzle.givens, minUnitClues)) {
    throw new Error(`${location} has a row, column, or box with fewer than ${minUnitClues} clues.`);
  }

  const effort = measureUniqueSolve(puzzle.givens);
  if (effort.solutionCount !== 1) {
    throw new Error(`${location} has ${effort.solutionCount === 0 ? 'no solution' : 'multiple solutions'}.`);
  }

  const techniqueResult = solveWithTechniques(puzzle.givens);
  const classifiedMode = classifyTechniqueMode(techniqueResult);
  if (classifiedMode !== expectedMode) {
    throw new Error(
      `${location} classifies as ${classifiedMode} (hardest=${techniqueResult.hardestTechnique}, logicSolved=${techniqueResult.logicSolved}), not ${expectedMode}.`,
    );
  }

  const techniqueScore = TECHNIQUE_ORDER.reduce(
    (score, technique) => score + TECHNIQUE_WEIGHTS[technique] * techniqueResult.techniqueApplications[technique],
    0,
  );
  const initialCandidateCount = calculateCandidates(puzzle.givens, { size: 9, box: { rows: 3, columns: 3 } })
    .flat()
    .reduce((count, candidates) => count + candidates.length, 0);
  const rating: PreRating = {
    score:
      MODE_BASE_RATING[expectedMode] +
      techniqueScore +
      initialCandidateCount * 3 +
      effort.forcedPlacements +
      effort.searchNodes * 2 +
      effort.branchDepth * 25,
    emptyCells,
    initialCandidateCount,
    searchNodes: effort.searchNodes,
    branchDepth: effort.branchDepth,
    techniques: techniqueResult.techniques,
    techniqueApplications: techniqueResult.techniqueApplications,
    hardestTechnique: techniqueResult.hardestTechnique,
    logicSolved: techniqueResult.logicSolved,
    method: RATING_METHOD,
  };
  return { ...puzzle, rating };
}

interface SolveEffort {
  readonly solutionCount: number;
  readonly searchNodes: number;
  readonly forcedPlacements: number;
  readonly branchDepth: number;
}

function measureUniqueSolve(givens: SudokuBoard): SolveEffort {
  let searchNodes = 0;
  let forcedPlacements = 0;
  let branchDepth = 0;
  const board = givens.map((row) => [...row]);

  const countSolutions = (depth: number): number => {
    let selected: { row: number; column: number; values: readonly number[] } | null = null;
    for (let row = 0; row < 9; row += 1) {
      for (let column = 0; column < 9; column += 1) {
        if (board[row]?.[column] !== null) continue;
        const values = candidateDigits(board, row, column);
        if (values.length === 0) return 0;
        if (selected === null || values.length < selected.values.length) {
          selected = { row, column, values };
          if (values.length === 1) break;
        }
      }
      if (selected?.values.length === 1) break;
    }

    if (selected === null) return 1;
    if (selected.values.length > 1) {
      searchNodes += 1;
      branchDepth = Math.max(branchDepth, depth + 1);
    } else {
      forcedPlacements += 1;
    }

    let count = 0;
    for (const value of selected.values) {
      board[selected.row]![selected.column] = value;
      count += countSolutions(depth + (selected.values.length > 1 ? 1 : 0));
      board[selected.row]![selected.column] = null;
      if (count > 1) return 2;
    }
    return count;
  };

  return {
    solutionCount: countSolutions(0),
    searchNodes,
    forcedPlacements,
    branchDepth,
  };
}

function summarizeMode(difficulty: DifficultyMode, puzzles: readonly RatedPuzzle[]): ModeRatingSummary {
  const empties = puzzles.map(({ rating }) => rating.emptyCells).sort((a, b) => a - b);
  const scores = puzzles.map(({ rating }) => rating.score).sort((a, b) => a - b);
  const nodes = puzzles.map(({ rating }) => rating.searchNodes).sort((a, b) => a - b);
  const candidatePressure = puzzles.map(({ rating }) => rating.initialCandidateCount).sort((a, b) => a - b);
  return {
    difficulty,
    count: puzzles.length,
    emptyRange: { min: empties[0] ?? 0, max: empties[empties.length - 1] ?? 0 },
    scoreRange: range(scores),
    searchNodeRange: range(nodes),
    distinctRatingCount: new Set(scores).size,
    candidatePressureRange: range(candidatePressure),
    logicSolvedCount: puzzles.filter(({ rating }) => rating.logicSolved).length,
    hardestTechniques: puzzles.reduce(
      (counts, { rating }) => ({ ...counts, [rating.hardestTechnique]: counts[rating.hardestTechnique] + 1 }),
      emptyTechniqueCounts(),
    ),
  };
}

const MODE_BASE_RATING: Readonly<Record<DifficultyMode, number>> = {
  beginner: 0,
  easy: 300,
  medium: 700,
  hard: 1200,
  expert: 1800,
  extreme: 2600,
};

const TECHNIQUE_WEIGHTS: Readonly<Record<SolvingTechnique, number>> = {
  'full-house': 1,
  'naked-single': 2,
  'hidden-single': 3,
  pointing: 5,
  claiming: 5,
  'naked-pair': 6,
  'naked-triple': 7,
  'hidden-pair': 8,
  'hidden-triple': 9,
  'x-wing': 10,
  skyscraper: 11,
  swordfish: 12,
  'xy-wing': 13,
  'xyz-wing': 14,
  'unique-rectangle': 14,
  jellyfish: 16,
  'w-wing': 16,
};

function range(sortedValues: readonly number[]): { readonly min: number; readonly median: number; readonly max: number } {
  const middle = Math.floor(sortedValues.length / 2);
  const median =
    sortedValues.length % 2 === 0
      ? ((sortedValues[middle - 1] ?? 0) + (sortedValues[middle] ?? 0)) / 2
      : (sortedValues[middle] ?? 0);
  return {
    min: sortedValues[0] ?? 0,
    median,
    max: sortedValues[sortedValues.length - 1] ?? 0,
  };
}
