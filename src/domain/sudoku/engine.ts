import type {
  BoardValidationResult,
  CellPosition,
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
export function validateBoard(
  board: SudokuBoard,
  geometry: GridGeometry,
): BoardValidationResult {
  const size = geometry.size;
  const expectedBox = getSupportedBoxDimensions(size);
  const hasValidGeometry =
    expectedBox !== null &&
    geometry.box.rows === expectedBox.rows &&
    geometry.box.columns === expectedBox.columns;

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

  const addUnitConflicts = (
    unit: SudokuUnitKind,
    cells: readonly CellPosition[],
  ): void => {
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
          boxCells.push({ row: boxRow + rowOffset, column: boxColumn + columnOffset });
        }
      }
      addUnitConflicts('box', boxCells);
    }
  }

  const uniqueInvalidCells = new Map<string, CellPosition>();
  for (const cell of invalidCells) {
    uniqueInvalidCells.set(`${cell.row}:${cell.column}`, cell);
  }
  const sortedInvalidCells = [...uniqueInvalidCells.values()].sort(
    (a, b) => a.row - b.row || a.column - b.column,
  );

  return {
    isValid: sortedInvalidCells.length === 0,
    conflicts,
    invalidCells: sortedInvalidCells,
  };
}

function getSupportedBoxDimensions(
  size: GridGeometry['size'],
): GridGeometry['box'] | null {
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
