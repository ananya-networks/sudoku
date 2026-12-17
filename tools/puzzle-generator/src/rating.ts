import { calculateCandidates, isWinningBoard, validateBoard } from '../../../src/domain/sudoku/engine';
import { DIFFICULTY_MODES } from '../../../src/domain/sudoku/types';
import type { DifficultyMode, SolvingTechnique, SudokuBoard } from '../../../src/domain/sudoku/types';
import { EMPTY_CELLS_BY_MODE, type GeneratedPuzzle } from './generator';
import { solveWithTechniques } from './techniques';

export interface PreRating {
  /** Deterministic score based on forced placements and search effort. */
  readonly score: number;
  readonly emptyCells: number;
  readonly searchNodes: number;
  readonly branchDepth: number;
  readonly techniques: readonly SolvingTechnique[];
  readonly hardestTechnique: SolvingTechnique;
  readonly logicSolved: boolean;
  readonly method: 'search-effort-v1';
}

export type RatedPuzzle = GeneratedPuzzle & { readonly rating: PreRating };
export type RatedPools = Record<DifficultyMode, RatedPuzzle[]>;

export interface ModeRatingSummary {
  readonly difficulty: DifficultyMode;
  readonly count: number;
  readonly scoreRange: { readonly min: number; readonly median: number; readonly max: number };
  readonly searchNodeRange: { readonly min: number; readonly median: number; readonly max: number };
  readonly logicSolvedCount: number;
  readonly hardestTechniques: Readonly<Record<SolvingTechnique, number>>;
}

/** Validate puzzle/reference data and measure repeatable solver effort for every pool item. */
export function validateAndRatePools(
  pools: Record<DifficultyMode, GeneratedPuzzle[]>,
): { readonly pools: RatedPools; readonly summaries: readonly ModeRatingSummary[] } {
  const ratedPools: RatedPools = {
    beginner: [],
    easy: [],
    medium: [],
    hard: [],
    expert: [],
    extreme: [],
  };
  const summaries: ModeRatingSummary[] = [];

  for (const difficulty of DIFFICULTY_MODES) {
    const puzzles = pools[difficulty];
    if (!Array.isArray(puzzles) || puzzles.length === 0) {
      throw new Error(`The ${difficulty} pool is missing or empty.`);
    }
    const rated = puzzles.map((puzzle, index) => ratePuzzle(puzzle, difficulty, index));
    ratedPools[difficulty] = rated;
    summaries.push(summarizeMode(difficulty, rated));
  }

  return { pools: ratedPools, summaries };
}

function ratePuzzle(puzzle: GeneratedPuzzle, expectedMode: DifficultyMode, index: number): RatedPuzzle {
  const location = `${expectedMode}[${index}]`;
  if (puzzle.difficulty !== expectedMode) throw new Error(`${location} has the wrong assigned mode.`);
  if (!validateBoard(puzzle.givens, { size: 9, box: { rows: 3, columns: 3 } }).isValid) {
    throw new Error(`${location} has conflicting or malformed givens.`);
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
  const target = EMPTY_CELLS_BY_MODE[expectedMode];
  if (emptyCells !== target) {
    throw new Error(`${location} has ${emptyCells} empty cells; ${target} are required for ${expectedMode}.`);
  }

  const effort = measureUniqueSolve(puzzle.givens);
  if (effort.solutionCount !== 1) {
    throw new Error(`${location} has ${effort.solutionCount === 0 ? 'no solution' : 'multiple solutions'}.`);
  }
  const techniqueResult = solveWithTechniques(puzzle.givens);
  const rating: PreRating = {
    score: emptyCells + effort.forcedPlacements + effort.searchNodes * 10 + effort.branchDepth * 100,
    emptyCells,
    searchNodes: effort.searchNodes,
    branchDepth: effort.branchDepth,
    techniques: techniqueResult.techniques,
    hardestTechnique: techniqueResult.hardestTechnique,
    logicSolved: techniqueResult.logicSolved,
    method: 'search-effort-v1',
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
    const candidates = calculateCandidates(board, { size: 9, box: { rows: 3, columns: 3 } });
    let selected: { row: number; column: number; values: readonly number[] } | null = null;
    for (let row = 0; row < 9; row += 1) {
      for (let column = 0; column < 9; column += 1) {
        if (board[row]?.[column] !== null) continue;
        const values = candidates[row]?.[column] ?? [];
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
  const scores = puzzles.map(({ rating }) => rating.score).sort((a, b) => a - b);
  const nodes = puzzles.map(({ rating }) => rating.searchNodes).sort((a, b) => a - b);
  return {
    difficulty,
    count: puzzles.length,
    scoreRange: range(scores),
    searchNodeRange: range(nodes),
    logicSolvedCount: puzzles.filter(({ rating }) => rating.logicSolved).length,
    hardestTechniques: puzzles.reduce(
      (counts, { rating }) => ({ ...counts, [rating.hardestTechnique]: counts[rating.hardestTechnique] + 1 }),
      emptyTechniqueCounts(),
    ),
  };
}

function emptyTechniqueCounts(): Record<SolvingTechnique, number> {
  return {
    'full-house': 0,
    'naked-single': 0,
    'hidden-single': 0,
    'hidden-pair': 0,
    'naked-pair': 0,
    'naked-triple': 0,
    'hidden-triple': 0,
    pointing: 0,
    claiming: 0,
    'x-wing': 0,
    swordfish: 0,
    'xy-wing': 0,
  };
}

function range(sortedValues: readonly number[]): { readonly min: number; readonly median: number; readonly max: number } {
  const middle = Math.floor(sortedValues.length / 2);
  const median = sortedValues.length % 2 === 0
    ? ((sortedValues[middle - 1] ?? 0) + (sortedValues[middle] ?? 0)) / 2
    : (sortedValues[middle] ?? 0);
  return {
    min: sortedValues[0] ?? 0,
    median,
    max: sortedValues[sortedValues.length - 1] ?? 0,
  };
}
