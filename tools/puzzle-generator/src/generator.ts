import type { DifficultyMode, SudokuBoard } from '../../../src/domain/sudoku/types';
import { DIFFICULTY_MODES } from '../../../src/domain/sudoku/types';

export const PUZZLES_PER_MODE = 1_500;

export const EMPTY_CELLS_BY_MODE: Readonly<Record<DifficultyMode, number>> = {
  beginner: 25,
  easy: 30,
  medium: 35,
  hard: 40,
  expert: 45,
  extreme: 50,
};

export interface GeneratedPuzzle {
  readonly difficulty: DifficultyMode;
  readonly givens: SudokuBoard;
  readonly referenceSolution: SudokuBoard;
}

export interface GenerationOptions {
  readonly countPerMode?: number;
  readonly seed?: number;
  readonly onProgress?: (completed: number, total: number, difficulty: DifficultyMode) => void;
}

const GRID_SIZE = 9;
const BOX_SIZE = 3;
const ALL_DIGITS_MASK = (1 << GRID_SIZE) - 1;

/** Generate deterministic, uniquely solvable puzzles with mode-based blank counts. */
export function generatePuzzlePools(options: GenerationOptions = {}): Record<DifficultyMode, GeneratedPuzzle[]> {
  const countPerMode = options.countPerMode ?? PUZZLES_PER_MODE;
  if (!Number.isInteger(countPerMode) || countPerMode < 1) {
    throw new Error('countPerMode must be a positive integer.');
  }

  const random = createRandom(options.seed ?? 20_261_217);
  const pools: Record<DifficultyMode, GeneratedPuzzle[]> = {
    beginner: [],
    easy: [],
    medium: [],
    hard: [],
    expert: [],
    extreme: [],
  };
  const signatures = new Set<string>();
  const total = countPerMode * DIFFICULTY_MODES.length;
  let completed = 0;

  for (const difficulty of DIFFICULTY_MODES) {
    const pool = pools[difficulty];
    const emptyCount = EMPTY_CELLS_BY_MODE[difficulty];
    while (pool.length < countPerMode) {
      const solution = createSolvedBoard(random);
      const givens = carveUniquePuzzle(solution, emptyCount, random);
      const signature = givens.map((row) => row.map((digit) => digit ?? '.').join('')).join('');
      if (signatures.has(signature)) continue;

      signatures.add(signature);
      pool.push({ difficulty, givens, referenceSolution: solution });
      completed += 1;
      options.onProgress?.(completed, total, difficulty);
    }
  }

  return pools;
}

function carveUniquePuzzle(solution: SudokuBoard, emptyCount: number, random: () => number): SudokuBoard {
  const board = solution.map((row) => [...row]);
  const positions = shuffled(Array.from({ length: GRID_SIZE * GRID_SIZE }, (_, index) => index), random);
  let removed = 0;

  for (const index of positions) {
    if (removed === emptyCount) break;
    const row = Math.floor(index / GRID_SIZE);
    const column = index % GRID_SIZE;
    const digit = board[row]?.[column];
    if (digit === null || digit === undefined) continue;

    board[row]![column] = null;
    if (countSolutions(board) === 1) {
      removed += 1;
    } else {
      board[row]![column] = digit;
    }
  }

  if (removed !== emptyCount) {
    throw new Error(`Could not remove ${emptyCount} cells while preserving a unique solution.`);
  }
  return board;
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

function findMostConstrainedCell(
  board: (number | null)[][],
): { readonly row: number; readonly column: number } | null {
  let selected: { row: number; column: number } | null = null;
  let fewestCandidates = GRID_SIZE + 1;
  for (let row = 0; row < GRID_SIZE; row += 1) {
    for (let column = 0; column < GRID_SIZE; column += 1) {
      if (board[row]?.[column] !== null) continue;
      const count = candidateDigits(board, row, column).length;
      if (count < fewestCandidates) {
        selected = { row, column };
        fewestCandidates = count;
        if (count <= 1) return selected;
      }
    }
  }
  return selected;
}

function candidateDigits(board: (number | null)[][], row: number, column: number): number[] {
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
  const availableMask = ALL_DIGITS_MASK & ~usedMask;
  const candidates: number[] = [];
  for (let digit = 1; digit <= GRID_SIZE; digit += 1) {
    if ((availableMask & (1 << (digit - 1))) !== 0) candidates.push(digit);
  }
  return candidates;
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
