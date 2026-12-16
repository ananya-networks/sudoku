import type {
  BoardValidationResult,
  CellPosition,
  CompatibleCompletionResult,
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

  for (let row = 0; row < geometry.size; row += 1) {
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

function getCellCandidates(board: (number | null)[][], geometry: GridGeometry, cell: CellPosition): number[] {
  const usedDigits = new Set<number>();

  for (let index = 0; index < geometry.size; index += 1) {
    const rowValue = board[cell.row]?.[index];
    const columnValue = board[index]?.[cell.column];
    if (rowValue !== null && rowValue !== undefined) {
      usedDigits.add(rowValue);
    }
    if (columnValue !== null && columnValue !== undefined) {
      usedDigits.add(columnValue);
    }
  }

  const firstBoxRow = Math.floor(cell.row / geometry.box.rows) * geometry.box.rows;
  const firstBoxColumn = Math.floor(cell.column / geometry.box.columns) * geometry.box.columns;
  for (let rowOffset = 0; rowOffset < geometry.box.rows; rowOffset += 1) {
    for (let columnOffset = 0; columnOffset < geometry.box.columns; columnOffset += 1) {
      const boxValue = board[firstBoxRow + rowOffset]?.[firstBoxColumn + columnOffset];
      if (boxValue !== null && boxValue !== undefined) {
        usedDigits.add(boxValue);
      }
    }
  }

  return Array.from({ length: geometry.size }, (_, index) => index + 1).filter((digit) => !usedDigits.has(digit));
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
