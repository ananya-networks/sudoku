import type {
  BoardValidationResult,
  CandidateGrid,
  CellPosition,
  CompatibleCompletionResult,
  EntriesGrid,
  GridGeometry,
  SudokuBoard,
  SudokuConflict,
  SudokuUnitKind,
} from './types';

/**
 * Validate all populated cells in a board against its row, column, and box rules.
 * Empty cells are allowed. The board and geometry are checked at runtime so
 * persisted or generated data cannot silently bypass the domain boundary.
 */
export function validateBoard(board: SudokuBoard, geometry: GridGeometry): BoardValidationResult {
  const size = geometry.size;
  const expectedBox = getSupportedBoxDimensions(size);
  const hasValidGeometry =
    expectedBox !== null && geometry.box.rows === expectedBox.rows && geometry.box.columns === expectedBox.columns;

  if (!hasValidGeometry || board.length !== size) {
    return { isValid: false, conflicts: [], invalidCells: [] };
  }

  const invalidCells: CellPosition[] = [];
  const conflicts: SudokuConflict[] = [];

  for (let row = 0; row < size; row += 1) {
    const boardRow = board[row];
    if (!boardRow || boardRow.length !== size) {
      return { isValid: false, conflicts: [], invalidCells: [] };
    }

    for (let column = 0; column < size; column += 1) {
      const value = boardRow[column];
      if (value !== null && (!Number.isInteger(value) || value < 1 || value > size)) {
        invalidCells.push({ row, column });
      }
    }
  }

  const addUnitConflicts = (unit: SudokuUnitKind, cells: readonly CellPosition[]): void => {
    const cellsByDigit = new Map<number, CellPosition[]>();
    for (const cell of cells) {
      const value = board[cell.row]?.[cell.column];
      if (value === null || value === undefined || !Number.isInteger(value) || value < 1 || value > size) {
        continue;
      }
      const digitCells = cellsByDigit.get(value) ?? [];
      digitCells.push(cell);
      cellsByDigit.set(value, digitCells);
    }

    for (const [digit, digitCells] of cellsByDigit) {
      if (digitCells.length > 1) {
        conflicts.push({ digit, unit, cells: digitCells });
        invalidCells.push(...digitCells);
      }
    }
  };

  for (let row = 0; row < size; row += 1) {
    addUnitConflicts(
      'row',
      Array.from({ length: size }, (_, column) => ({ row, column })),
    );
  }

  for (let column = 0; column < size; column += 1) {
    addUnitConflicts(
      'column',
      Array.from({ length: size }, (_, row) => ({ row, column })),
    );
  }

  for (let boxRow = 0; boxRow < size; boxRow += geometry.box.rows) {
    for (let boxColumn = 0; boxColumn < size; boxColumn += geometry.box.columns) {
      const boxCells: CellPosition[] = [];
      for (let rowOffset = 0; rowOffset < geometry.box.rows; rowOffset += 1) {
        for (let columnOffset = 0; columnOffset < geometry.box.columns; columnOffset += 1) {
          boxCells.push({
            row: boxRow + rowOffset,
            column: boxColumn + columnOffset,
          });
        }
      }
      addUnitConflicts('box', boxCells);
    }
  }

  const uniqueInvalidCells = new Map<string, CellPosition>();
  for (const cell of invalidCells) {
    uniqueInvalidCells.set(`${cell.row}:${cell.column}`, cell);
  }
  const sortedInvalidCells = [...uniqueInvalidCells.values()].sort((a, b) => a.row - b.row || a.column - b.column);

  return {
    isValid: sortedInvalidCells.length === 0,
    conflicts,
    invalidCells: sortedInvalidCells,
  };
}

/** A win is any complete board that follows the rules for its geometry. */
export function isWinningBoard(board: SudokuBoard, geometry: GridGeometry): boolean {
  if (!validateBoard(board, geometry).isValid) {
    return false;
  }

  return board.every((row) => row.every((value) => value !== null));
}

/** Calculate Fast Fill candidates for each empty cell; filled cells have no candidates. */
export function calculateCandidates(board: SudokuBoard, geometry: GridGeometry): CandidateGrid {
  return board.map((row, rowIndex) =>
    row.map((value, columnIndex) =>
      value === null ? getCellCandidates(board, geometry, { row: rowIndex, column: columnIndex }) : [],
    ),
  );
}

export interface AutoCompleteEligibilityOptions {
  readonly referenceSolution?: SudokuBoard;
  readonly solutionCount?: number;
}

/** Return true when `referenceSolution` is a complete valid board matching every given in `givens`. */
export function isValidReferenceForGivens(
  givens: SudokuBoard,
  referenceSolution: SudokuBoard | undefined,
  geometry: GridGeometry,
): referenceSolution is SudokuBoard {
  if (
    !referenceSolution ||
    referenceSolution.length !== geometry.size ||
    !isWinningBoard(referenceSolution, geometry)
  ) {
    return false;
  }

  for (let row = 0; row < geometry.size; row += 1) {
    const givenRow = givens[row];
    const refRow = referenceSolution[row];
    if (!givenRow || !refRow || givenRow.length !== geometry.size || refRow.length !== geometry.size) {
      return false;
    }
    for (let column = 0; column < geometry.size; column += 1) {
      const given = givenRow[column];
      if (given !== null && given !== refRow[column]) {
        return false;
      }
    }
  }

  return true;
}

/** Return true when every populated cell on `board` matches `referenceSolution` (same geometry assumed). */
export function boardMatchesReference(
  board: SudokuBoard,
  referenceSolution: SudokuBoard,
  size: GridGeometry['size'],
): boolean {
  for (let row = 0; row < size; row += 1) {
    const boardRow = board[row];
    const refRow = referenceSolution[row];
    if (!boardRow || !refRow) {
      return false;
    }
    for (let column = 0; column < size; column += 1) {
      const value = boardRow[column];
      if (value !== null && value !== refRow[column]) {
        return false;
      }
    }
  }
  return true;
}

/**
 * Check Auto Complete's separate correctness threshold. Invalid entries are
 * ignored; valid entries must still admit a shared compatible completion.
 * When `options.solutionCount === 1` with a valid `referenceSolution`, checks
 * directly against `referenceSolution` instead of running `findCompatibleCompletion`.
 */
export function isAutoCompleteEligible(
  givens: SudokuBoard,
  entries: EntriesGrid,
  geometry: GridGeometry,
  options?: AutoCompleteEligibilityOptions,
): boolean {
  if (!validateBoard(givens, geometry).isValid || entries.length !== geometry.size) {
    return false;
  }

  if (entries.some((row) => row.length !== geometry.size)) {
    return false;
  }

  let editableCellCount = 0;
  let correctEntryCount = 0;
  const boardWithValidEntries = givens.map((row, rowIndex) =>
    row.map((given, columnIndex) => {
      if (given !== null) {
        return given;
      }

      editableCellCount += 1;
      const entry = entries[rowIndex]?.[columnIndex];
      if (entry?.validity === 'valid') {
        correctEntryCount += 1;
        return entry.value;
      }
      return null;
    }),
  );

  if (editableCellCount === 0 || correctEntryCount * 100 < editableCellCount * 95) {
    return false;
  }

  if (options?.solutionCount === 1 && isValidReferenceForGivens(givens, options.referenceSolution, geometry)) {
    return boardMatchesReference(boardWithValidEntries, options.referenceSolution, geometry.size);
  }

  return findCompatibleCompletion(boardWithValidEntries, geometry).hasCompletion;
}

/**
 * Find one valid completion compatible with every value already on the board.
 * To check a proposed entry, pass a copy of the current board with that entry
 * applied. The input board is never mutated.
 */
export function findCompatibleCompletion(board: SudokuBoard, geometry: GridGeometry): CompatibleCompletionResult {
  if (!validateBoard(board, geometry).isValid) {
    return { hasCompletion: false };
  }

  const workingBoard: (number | null)[][] = board.map((row) => [...row]);
  const completion = solveBoard(workingBoard, geometry);

  return completion ? { hasCompletion: true, completion } : { hasCompletion: false };
}

function solveBoard(board: (number | null)[][], geometry: GridGeometry): SudokuBoard | null {
  let nextCell: CellPosition | null = null;
  let nextCandidates: number[] | null = null;

  outer: for (let row = 0; row < geometry.size; row += 1) {
    for (let column = 0; column < geometry.size; column += 1) {
      if (board[row]?.[column] !== null) {
        continue;
      }

      const candidates = getCellCandidates(board, geometry, { row, column });
      if (candidates.length === 0) {
        return null;
      }
      if (nextCandidates === null || candidates.length < nextCandidates.length) {
        nextCell = { row, column };
        nextCandidates = candidates;
        if (candidates.length === 1) {
          break outer;
        }
      }
    }
  }

  if (nextCell === null || nextCandidates === null) {
    return board.map((row) => [...row]);
  }

  for (const candidate of nextCandidates) {
    board[nextCell.row]![nextCell.column] = candidate;
    const completion = solveBoard(board, geometry);
    if (completion !== null) {
      board[nextCell.row]![nextCell.column] = null;
      return completion;
    }
    board[nextCell.row]![nextCell.column] = null;
  }

  return null;
}

function getCellCandidates(board: SudokuBoard, geometry: GridGeometry, cell: CellPosition): number[] {
  let usedMask = 0;

  for (let index = 0; index < geometry.size; index += 1) {
    const rowValue = board[cell.row]?.[index];
    const columnValue = board[index]?.[cell.column];
    if (rowValue !== null && rowValue !== undefined) {
      usedMask |= 1 << (rowValue - 1);
    }
    if (columnValue !== null && columnValue !== undefined) {
      usedMask |= 1 << (columnValue - 1);
    }
  }

  const firstBoxRow = Math.floor(cell.row / geometry.box.rows) * geometry.box.rows;
  const firstBoxColumn = Math.floor(cell.column / geometry.box.columns) * geometry.box.columns;
  for (let rowOffset = 0; rowOffset < geometry.box.rows; rowOffset += 1) {
    for (let columnOffset = 0; columnOffset < geometry.box.columns; columnOffset += 1) {
      const boxValue = board[firstBoxRow + rowOffset]?.[firstBoxColumn + columnOffset];
      if (boxValue !== null && boxValue !== undefined) {
        usedMask |= 1 << (boxValue - 1);
      }
    }
  }

  const candidates: number[] = [];
  for (let digit = 1; digit <= geometry.size; digit += 1) {
    if ((usedMask & (1 << (digit - 1))) === 0) {
      candidates.push(digit);
    }
  }
  return candidates;
}

function getSupportedBoxDimensions(size: GridGeometry['size']): GridGeometry['box'] | null {
  switch (size) {
    case 4:
      return { rows: 2, columns: 2 };
    case 6:
      return { rows: 2, columns: 3 };
    case 8:
      return { rows: 2, columns: 4 };
    case 9:
      return { rows: 3, columns: 3 };
  }
}
