import type { DifficultyMode, SolvingTechnique, SudokuBoard } from '../../../src/domain/sudoku/types';
import { DIFFICULTY_MODES } from '../../../src/domain/sudoku/types';
import { solveWithTechniques, type TechniqueSolveResult } from './techniques';

export const PUZZLES_PER_MODE = 750;

export interface EmptyCellRange {
  readonly min: number;
  readonly max: number;
}

export const EMPTY_CELL_RANGE_BY_MODE: Readonly<Record<DifficultyMode, EmptyCellRange>> = {
  beginner: { min: 30, max: 36 },
  easy: { min: 36, max: 43 },
  medium: { min: 43, max: 49 },
  hard: { min: 48, max: 54 },
  expert: { min: 52, max: 57 },
  extreme: { min: 55, max: 61 },
};

export const MIN_UNIT_CLUES_BY_MODE: Partial<Readonly<Record<DifficultyMode, number>>> = {
  beginner: 2,
  easy: 2,
};

/** Soft upper empty-cell caps used under --relax-ranges so progression stays smooth visually. */
export const RELAXED_MAX_EMPTY_BY_MODE: Readonly<Record<DifficultyMode, number>> = {
  beginner: 36,
  easy: 43,
  medium: 49,
  hard: 54,
  expert: 57,
  extreme: 61,
};

export const TECHNIQUE_MODE: Readonly<Record<SolvingTechnique, DifficultyMode>> = {
  'full-house': 'beginner',
  'naked-single': 'beginner',
  'hidden-single': 'easy',
  pointing: 'medium',
  claiming: 'medium',
  'naked-pair': 'medium',
  'naked-triple': 'hard',
  'hidden-pair': 'hard',
  'hidden-triple': 'hard',
  'x-wing': 'hard',
  skyscraper: 'expert',
  swordfish: 'expert',
  'xy-wing': 'expert',
  'xyz-wing': 'extreme',
  'unique-rectangle': 'extreme',
  jellyfish: 'extreme',
  'w-wing': 'extreme',
};

export interface GeneratedPuzzle {
  readonly difficulty: DifficultyMode;
  readonly givens: SudokuBoard;
  readonly referenceSolution: SudokuBoard;
}

export interface GenerationOptions {
  readonly countPerMode?: number;
  readonly targetCounts?: Partial<Readonly<Record<DifficultyMode, number>>>;
  readonly modes?: readonly DifficultyMode[];
  readonly seed?: number;
  readonly excludeSignatures?: ReadonlySet<string>;
  readonly initialPools?: Partial<Readonly<Record<DifficultyMode, readonly GeneratedPuzzle[]>>>;
  readonly onProgress?: (completed: number, total: number, difficulty: DifficultyMode, counts: Readonly<Record<DifficultyMode, number>>) => void;
  readonly maxAttempts?: number;
  readonly extremeMinEmpty?: number;
  readonly relaxEmptyRanges?: boolean;
}

const GRID_SIZE = 9;
const BOX_SIZE = 3;
const ALL_DIGITS_MASK = (1 << GRID_SIZE) - 1;
const SYMMETRIC_PAIRS: readonly (readonly [number] | readonly [number, number])[] = buildSymmetricPairs();

/** Classify a solved puzzle's technique tier (logicSolved=false routes to extreme). */
export function classifyTechniqueMode(result: TechniqueSolveResult): DifficultyMode {
  if (!result.logicSolved) return 'extreme';
  return TECHNIQUE_MODE[result.hardestTechnique];
}

/** Return true when the board has exact 180-degree rotational clue symmetry. */
export function hasRotationalSymmetry(board: SudokuBoard): boolean {
  for (let row = 0; row < GRID_SIZE; row += 1) {
    for (let column = 0; column < GRID_SIZE; column += 1) {
      const empty = board[row]?.[column] === null;
      const oppositeEmpty = board[GRID_SIZE - 1 - row]?.[GRID_SIZE - 1 - column] === null;
      if (empty !== oppositeEmpty) return false;
    }
  }
  return true;
}

/** Return true when every row, column, and 3x3 box contains at least minClues givens. */
export function hasMinCluesPerUnit(board: SudokuBoard, minClues: number): boolean {
  for (let i = 0; i < GRID_SIZE; i += 1) {
    let rowCount = 0;
    let colCount = 0;
    for (let j = 0; j < GRID_SIZE; j += 1) {
      if (board[i]?.[j] !== null) rowCount += 1;
      if (board[j]?.[i] !== null) colCount += 1;
    }
    if (rowCount < minClues || colCount < minClues) return false;
  }
  for (let boxRow = 0; boxRow < GRID_SIZE; boxRow += BOX_SIZE) {
    for (let boxCol = 0; boxCol < GRID_SIZE; boxCol += BOX_SIZE) {
      let boxCount = 0;
      for (let dr = 0; dr < BOX_SIZE; dr += 1) {
        for (let dc = 0; dc < BOX_SIZE; dc += 1) {
          if (board[boxRow + dr]?.[boxCol + dc] !== null) boxCount += 1;
        }
      }
      if (boxCount < minClues) return false;
    }
  }
  return true;
}

export function boardSignature(board: SudokuBoard): string {
  return board.map((row) => row.map((digit) => digit ?? '.').join('')).join('');
}

export function countEmptyCells(board: SudokuBoard): number {
  let empty = 0;
  for (let row = 0; row < GRID_SIZE; row += 1) {
    for (let column = 0; column < GRID_SIZE; column += 1) {
      if (board[row]?.[column] === null) empty += 1;
    }
  }
  return empty;
}

/** Generate deterministic, 180-degree symmetric, uniquely solvable, technique-gated puzzle pools. */
export function generatePuzzlePools(options: GenerationOptions = {}): Record<DifficultyMode, GeneratedPuzzle[]> {
  const defaultCount = options.countPerMode ?? PUZZLES_PER_MODE;
  const activeModes = options.modes ?? DIFFICULTY_MODES;
  const targets: Record<DifficultyMode, number> = {
    beginner: 0,
    easy: 0,
    medium: 0,
    hard: 0,
    expert: 0,
    extreme: 0,
  };
  for (const mode of activeModes) {
    const target = options.targetCounts?.[mode] ?? defaultCount;
    if (!Number.isInteger(target) || target < 0) {
      throw new Error(`Target count for ${mode} must be a non-negative integer.`);
    }
    targets[mode] = target;
  }

  const random = createRandom(options.seed ?? 20_261_217);
  const pools: Record<DifficultyMode, GeneratedPuzzle[]> = {
    beginner: [...(options.initialPools?.beginner ?? [])],
    easy: [...(options.initialPools?.easy ?? [])],
    medium: [...(options.initialPools?.medium ?? [])],
    hard: [...(options.initialPools?.hard ?? [])],
    expert: [...(options.initialPools?.expert ?? [])],
    extreme: [...(options.initialPools?.extreme ?? [])],
  };

  const signatures = new Set<string>(options.excludeSignatures ?? []);
  const harvestedCounts: Record<DifficultyMode, Partial<Record<SolvingTechnique, number>>> = {
    beginner: {},
    easy: {},
    medium: {},
    hard: {},
    expert: {},
    extreme: {},
  };
  for (const mode of DIFFICULTY_MODES) {
    for (const puzzle of pools[mode]) {
      signatures.add(boardSignature(puzzle.givens));
    }
  }
  const expertSkyscraperCap = targets.expert >= 50 ? Math.ceil(targets.expert * 0.55) : Number.POSITIVE_INFINITY;

  const countSnapshot = (): Record<DifficultyMode, number> => ({
    beginner: pools.beginner.length,
    easy: pools.easy.length,
    medium: pools.medium.length,
    hard: pools.hard.length,
    expert: pools.expert.length,
    extreme: pools.extreme.length,
  });

  const totalTarget = DIFFICULTY_MODES.reduce((sum, mode) => sum + targets[mode], 0);
  let completed = DIFFICULTY_MODES.reduce((sum, mode) => sum + Math.min(pools[mode].length, targets[mode]), 0);
  const stillNeeds = (mode: DifficultyMode): boolean => pools[mode].length < targets[mode];
  const anyNeeds = (): boolean => activeModes.some(stillNeeds);
  const maxAttempts = options.maxAttempts ?? Number.POSITIVE_INFINITY;
  const extremeMin = options.extremeMinEmpty ?? EMPTY_CELL_RANGE_BY_MODE.extreme.min;
  const relaxRanges = options.relaxEmptyRanges ?? false;

  let attempts = 0;
  while (anyNeeds() && attempts < maxAttempts) {
    attempts += 1;
    const solution = createSolvedBoard(random);
    const board: (number | null)[][] = solution.map((row) => [...row]);
    const pairOrder = shuffled([...SYMMETRIC_PAIRS], random);
    let emptyCount = 0;

    // Determine the deepest empty-cell count any still-needed mode requires.
    let maxUsefulEmpty = 0;
    for (const mode of activeModes) {
      if (!stillNeeds(mode)) continue;
      const rangeMax = relaxRanges ? RELAXED_MAX_EMPTY_BY_MODE[mode] : EMPTY_CELL_RANGE_BY_MODE[mode].max;
      if (rangeMax > maxUsefulEmpty) maxUsefulEmpty = rangeMax;
    }

    const harvestedThisBoard = new Set<DifficultyMode>();
    // Spread Beginner puzzles across 30–36 empty cells instead of always harvesting at 30–31.
    const beginnerTargetEmpty =
      EMPTY_CELL_RANGE_BY_MODE.beginner.min +
      Math.floor(random() * (EMPTY_CELL_RANGE_BY_MODE.beginner.max - EMPTY_CELL_RANGE_BY_MODE.beginner.min + 1));

    for (const pair of pairOrder) {
      if (!anyNeeds() || emptyCount >= maxUsefulEmpty) break;
      if (emptyCount + pair.length > maxUsefulEmpty) continue;

      const saved: { row: number; col: number; digit: number }[] = [];
      let canRemove = true;
      for (const index of pair) {
        const row = Math.floor(index / GRID_SIZE);
        const col = index % GRID_SIZE;
        const digit = board[row]?.[col];
        if (digit === null || digit === undefined) {
          canRemove = false;
          break;
        }
        saved.push({ row, col, digit });
      }
      if (!canRemove) continue;

      for (const { row, col } of saved) {
        board[row]![col] = null;
      }

      if (countSolutions(board) !== 1) {
        for (const { row, col, digit } of saved) {
          board[row]![col] = digit;
        }
        continue;
      }

      emptyCount += saved.length;
      if (emptyCount < EMPTY_CELL_RANGE_BY_MODE.beginner.min) continue;

      // Skip calling the technique solver if no unfilled mode can accept this empty count.
      const candidateModes = activeModes.filter((mode) => {
        if (!stillNeeds(mode) || harvestedThisBoard.has(mode)) return false;
        if (relaxRanges) {
          if (mode === 'beginner') return emptyCount >= beginnerTargetEmpty && emptyCount <= RELAXED_MAX_EMPTY_BY_MODE.beginner;
          return emptyCount <= RELAXED_MAX_EMPTY_BY_MODE[mode];
        }
        const min = mode === 'extreme' ? extremeMin : EMPTY_CELL_RANGE_BY_MODE[mode].min;
        const max = EMPTY_CELL_RANGE_BY_MODE[mode].max;
        return emptyCount >= min && emptyCount <= max;
      });
      if (candidateModes.length === 0) continue;

      const solveResult = solveWithTechniques(board);
      const mode = classifyTechniqueMode(solveResult);
      if (!candidateModes.includes(mode)) continue;
      if (
        mode === 'expert' &&
        solveResult.hardestTechnique === 'skyscraper' &&
        (harvestedCounts.expert.skyscraper ?? 0) >= expertSkyscraperCap
      ) {
        continue;
      }

      const minUnitClues = MIN_UNIT_CLUES_BY_MODE[mode];
      if (minUnitClues !== undefined && !hasMinCluesPerUnit(board, minUnitClues)) continue;

      const signature = boardSignature(board);
      if (signatures.has(signature)) continue;

      signatures.add(signature);
      harvestedThisBoard.add(mode);
      harvestedCounts[mode][solveResult.hardestTechnique] =
        (harvestedCounts[mode][solveResult.hardestTechnique] ?? 0) + 1;
      pools[mode].push({
        difficulty: mode,
        givens: board.map((row) => [...row]),
        referenceSolution: solution,
      });
      completed += 1;
      options.onProgress?.(completed, totalTarget, mode, countSnapshot());
    }
  }

  if (anyNeeds()) {
    const remaining = activeModes
      .filter(stillNeeds)
      .map((mode) => `${mode}: ${pools[mode].length}/${targets[mode]}`)
      .join(', ');
    throw new Error(`Stopped after ${attempts} attempts with incomplete pools (${remaining}).`);
  }

  return pools;
}

function buildSymmetricPairs(): (readonly [number] | readonly [number, number])[] {
  const pairs: (readonly [number] | readonly [number, number])[] = [];
  for (let index = 0; index <= 40; index += 1) {
    const opposite = 80 - index;
    pairs.push(index === opposite ? [index] : [index, opposite]);
  }
  return pairs;
}

function createSolvedBoard(random: () => number): SudokuBoard {
  const board: (number | null)[][] = Array.from({ length: GRID_SIZE }, () => Array(GRID_SIZE).fill(null));
  if (!solveRandomized(board, random)) throw new Error('Unable to construct a completed Sudoku board.');
  return board;
}

function solveRandomized(board: (number | null)[][], random: () => number): boolean {
  const next = findMostConstrainedCell(board);
  if (next === null) return true;
  const candidates = shuffled(candidateDigits(board, next.row, next.column), random);
  for (const digit of candidates) {
    board[next.row]![next.column] = digit;
    if (solveRandomized(board, random)) return true;
    board[next.row]![next.column] = null;
  }
  return false;
}

function countSolutions(board: (number | null)[][]): number {
  const next = findMostConstrainedCell(board);
  if (next === null) return 1;
  const candidates = candidateDigits(board, next.row, next.column);
  if (candidates.length === 0) return 0;
  let count = 0;
  for (const digit of candidates) {
    board[next.row]![next.column] = digit;
    count += countSolutions(board);
    board[next.row]![next.column] = null;
    if (count > 1) return 2;
  }
  return count;
}

function findMostConstrainedCell(board: (number | null)[][]): { readonly row: number; readonly column: number } | null {
  let selected: { row: number; column: number } | null = null;
  let fewestCandidates = GRID_SIZE + 1;
  for (let row = 0; row < GRID_SIZE; row += 1) {
    for (let column = 0; column < GRID_SIZE; column += 1) {
      if (board[row]?.[column] !== null) continue;
      const count = candidateDigitsCount(board, row, column);
      if (count < fewestCandidates) {
        selected = { row, column };
        fewestCandidates = count;
        if (count <= 1) return selected;
      }
    }
  }
  return selected;
}

export function candidateDigitsCount(board: (number | null)[][], row: number, column: number): number {
  const available = ALL_DIGITS_MASK & ~getUsedMask(board, row, column);
  let count = 0;
  let bits = available;
  while (bits !== 0) {
    bits &= bits - 1;
    count += 1;
  }
  return count;
}

export function candidateDigits(board: (number | null)[][], row: number, column: number): number[] {
  const availableMask = ALL_DIGITS_MASK & ~getUsedMask(board, row, column);
  const candidates: number[] = [];
  for (let digit = 1; digit <= GRID_SIZE; digit += 1) {
    if ((availableMask & (1 << (digit - 1))) !== 0) candidates.push(digit);
  }
  return candidates;
}

export function getUsedMask(board: (number | null)[][], row: number, column: number): number {
  let usedMask = 0;
  for (let index = 0; index < GRID_SIZE; index += 1) {
    const rowDigit = board[row]?.[index];
    const columnDigit = board[index]?.[column];
    if (rowDigit !== null && rowDigit !== undefined) usedMask |= 1 << (rowDigit - 1);
    if (columnDigit !== null && columnDigit !== undefined) usedMask |= 1 << (columnDigit - 1);
  }
  const startRow = Math.floor(row / BOX_SIZE) * BOX_SIZE;
  const startColumn = Math.floor(column / BOX_SIZE) * BOX_SIZE;
  for (let rowOffset = 0; rowOffset < BOX_SIZE; rowOffset += 1) {
    for (let columnOffset = 0; columnOffset < BOX_SIZE; columnOffset += 1) {
      const digit = board[startRow + rowOffset]?.[startColumn + columnOffset];
      if (digit !== null && digit !== undefined) usedMask |= 1 << (digit - 1);
    }
  }
  return usedMask;
}

function shuffled<T>(items: T[], random: () => number): T[] {
  const result = [...items];
  for (let index = result.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(random() * (index + 1));
    [result[index], result[swapIndex]] = [result[swapIndex]!, result[index]!];
  }
  return result;
}

function createRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state += 0x6d2b79f5;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4_294_967_296;
  };
}
