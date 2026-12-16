import { findCompatibleCompletion, isWinningBoard } from './engine';
import type { CellPosition, GridGeometry, SudokuBoard } from './types';

const geometry: GridGeometry = {
  size: 9,
  box: { rows: 3, columns: 3 },
};

function printGridWithFastFill(label: string, board: (number | null)[][], geometry: GridGeometry): void {
  const rows = board.map((row, rowIndex) =>
    row
      .map((value, columnIndex) =>
        value === null
          ? `{${getCellCandidates(board, geometry, { row: rowIndex, column: columnIndex }).join('')}}`
          : String(value),
      )
      .join(' '),
  );
  console.log(`${label}\n${rows.join('\n')}`);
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
        printGridWithFastFill(`Dead end at r${row + 1}c${column + 1}`, board, geometry);
        return null;
      }
      if (nextCandidates === null || candidates.length < nextCandidates.length) {
        nextCell = { row, column };
        // Reverse the choices here to exercise the r1c2=6 dead-end branch.
        nextCandidates = candidates.sort((a, b) => b - a);
      }
    }
  }

  if (nextCell === null || nextCandidates === null) {
    printGridWithFastFill('Solution', board, geometry);
    return board.map((row) => [...row]);
  }

  for (const candidate of nextCandidates) {
    board[nextCell.row]![nextCell.column] = candidate;
    printGridWithFastFill(
      `Try r${nextCell.row + 1}c${nextCell.column + 1} = ${candidate} (candidates: ${nextCandidates.join(', ')})`,
      board,
      geometry,
    );
    const completion = solveBoard(board, geometry);
    if (completion !== null) {
      board[nextCell.row]![nextCell.column] = null;
      return completion;
    }
    board[nextCell.row]![nextCell.column] = null;
    printGridWithFastFill(`Backtrack r${nextCell.row + 1}c${nextCell.column + 1} = ${candidate}`, board, geometry);
  }

  return null;
}

describe('findCompatibleCompletion', () => {
  it('solves the screenshot puzzle without mutating its input board', () => {
    const board: SudokuBoard = [
      [2, null, null, null, null, 9, null, null, null],
      [null, 9, null, 5, null, null, null, 6, null],
      [8, 1, 5, null, 7, null, 9, null, null],
      [1, null, null, null, 6, 7, null, 9, null],
      [9, null, null, 4, 5, null, null, null, 2],
      [null, 3, null, null, null, null, null, null, 8],
      [null, 5, null, null, null, null, 8, 2, null],
      [4, null, null, null, null, null, null, 1, 6],
      [3, null, null, 2, null, null, null, null, 7],
    ];
    const originalBoard = board.map((row) => [...row]);
    const testCompletion = solveBoard(
      board.map((row) => [...row]),
      geometry,
    );

    const result = findCompatibleCompletion(board, geometry);

    expect(testCompletion).toEqual(result.hasCompletion ? result.completion : null);
    expect(result).toEqual({
      hasCompletion: true,
      completion: [
        [2, 4, 6, 1, 3, 9, 7, 8, 5],
        [7, 9, 3, 5, 8, 4, 2, 6, 1],
        [8, 1, 5, 6, 7, 2, 9, 4, 3],
        [1, 2, 8, 3, 6, 7, 5, 9, 4],
        [9, 6, 7, 4, 5, 8, 1, 3, 2],
        [5, 3, 4, 9, 2, 1, 6, 7, 8],
        [6, 5, 1, 7, 4, 3, 8, 2, 9],
        [4, 7, 2, 8, 9, 5, 3, 1, 6],
        [3, 8, 9, 2, 1, 6, 4, 5, 7],
      ],
    });
    expect(board).toEqual(originalBoard);
  });
});

describe('isWinningBoard', () => {
  const smallGeometry: GridGeometry = {
    size: 4,
    box: { rows: 2, columns: 2 },
  };

  it('accepts alternate complete solutions and rejects incomplete or invalid boards', () => {
    const firstSolution: SudokuBoard = [
      [1, 2, 3, 4],
      [3, 4, 1, 2],
      [2, 1, 4, 3],
      [4, 3, 2, 1],
    ];
    const alternateSolution: SudokuBoard = [
      [2, 1, 3, 4],
      [3, 4, 2, 1],
      [1, 2, 4, 3],
      [4, 3, 1, 2],
    ];
    const incompleteBoard: SudokuBoard = [
      [1, 2, 3, null],
      [3, 4, 1, 2],
      [2, 1, 4, 3],
      [4, 3, 2, 1],
    ];
    const invalidBoard: SudokuBoard = [
      [1, 1, 3, 4],
      [3, 4, 1, 2],
      [2, 1, 4, 3],
      [4, 3, 2, 1],
    ];

    expect(isWinningBoard(firstSolution, smallGeometry)).toBe(true);
    expect(isWinningBoard(alternateSolution, smallGeometry)).toBe(true);
    expect(isWinningBoard(incompleteBoard, smallGeometry)).toBe(false);
    expect(isWinningBoard(invalidBoard, smallGeometry)).toBe(false);
  });
});
