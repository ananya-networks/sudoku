import {
  calculateCandidates,
  findCompatibleCompletion,
  isAutoCompleteEligible,
  isWinningBoard,
  validateBoard,
} from './engine';
import type { CellPosition, EntriesGrid, GridGeometry, SudokuBoard } from './types';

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
  if (process.env.DEBUG_SUDOKU === '1') {
    console.log(`${label}\n${rows.join('\n')}`);
  }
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

  it('rejects a locally legal entry that leaves no compatible completion', () => {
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
    const candidates = calculateCandidates(board, geometry);
    const impossibleEntry = board.some((row, rowIndex) =>
      row.some((value, columnIndex) => {
        if (value !== null) {
          return false;
        }

        return (candidates[rowIndex]?.[columnIndex] ?? []).some((candidate) => {
          const boardWithEntry = board.map((candidateRow, candidateRowIndex) =>
            candidateRow.map((cell, candidateColumnIndex) =>
              candidateRowIndex === rowIndex && candidateColumnIndex === columnIndex ? candidate : cell,
            ),
          );
          return !findCompatibleCompletion(boardWithEntry, geometry).hasCompletion;
        });
      }),
    );

    expect(impossibleEntry).toBe(true);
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

describe('engine behavior across supported grid sizes', () => {
  const geometries: GridGeometry[] = [
    { size: 4, box: { rows: 2, columns: 2 } },
    { size: 6, box: { rows: 2, columns: 3 } },
    { size: 8, box: { rows: 2, columns: 4 } },
    { size: 9, box: { rows: 3, columns: 3 } },
  ];

  it.each(geometries)('validates, calculates candidates, and detects wins for a $size×$size grid', (gridGeometry) => {
    const { size, box } = gridGeometry;
    const solution: SudokuBoard = Array.from({ length: size }, (_, row) =>
      Array.from(
        { length: size },
        (_, column) => ((row * box.columns + Math.floor(row / box.rows) + column) % size) + 1,
      ),
    );
    const partialBoard = solution.map((row) => [...row]);
    partialBoard[0]![0] = null;

    expect(validateBoard(solution, gridGeometry)).toEqual({ isValid: true, conflicts: [], invalidCells: [] });
    expect(isWinningBoard(solution, gridGeometry)).toBe(true);
    expect(isWinningBoard(partialBoard, gridGeometry)).toBe(false);
    expect(calculateCandidates(partialBoard, gridGeometry)[0]?.[0]).toEqual([solution[0]?.[0]]);

    const duplicateBoard = solution.map((row) => [...row]);
    duplicateBoard[0]![1] = duplicateBoard[0]![0]!;
    expect(validateBoard(duplicateBoard, gridGeometry).isValid).toBe(false);
    expect(isWinningBoard(duplicateBoard, gridGeometry)).toBe(false);
  });
});

describe('calculateCandidates', () => {
  it('returns possible digits for empty cells and no candidates for filled cells', () => {
    const board: SudokuBoard = [
      [1, null, 3, 4],
      [3, 4, 1, null],
      [2, 1, 4, 3],
      [4, 3, 2, 1],
    ];
    const smallGeometry: GridGeometry = {
      size: 4,
      box: { rows: 2, columns: 2 },
    };

    expect(calculateCandidates(board, smallGeometry)).toEqual([
      [[], [2], [], []],
      [[], [], [], [2]],
      [[], [], [], []],
      [[], [], [], []],
    ]);
  });
});

describe('isAutoCompleteEligible', () => {
  const largeGeometry: GridGeometry = {
    size: 6,
    box: { rows: 2, columns: 3 },
  };
  const solution: SudokuBoard = [
    [1, 2, 3, 4, 5, 6],
    [4, 5, 6, 1, 2, 3],
    [2, 3, 4, 5, 6, 1],
    [5, 6, 1, 2, 3, 4],
    [3, 4, 5, 6, 1, 2],
    [6, 1, 2, 3, 4, 5],
  ];
  const givens: SudokuBoard = solution.map((row, rowIndex) =>
    row.map((value, columnIndex) => (rowIndex * 6 + columnIndex < 16 ? value : null)),
  );

  function createEntries(correctEntryCount: number, includeIncorrectEntry: boolean): EntriesGrid {
    let editableIndex = 0;
    return solution.map((row, rowIndex) =>
      row.map((value, columnIndex) => {
        if (givens[rowIndex]?.[columnIndex] !== null) {
          return null;
        }
        if (value === null) {
          return null;
        }

        const index = editableIndex;
        editableIndex += 1;
        if (index < correctEntryCount) {
          return { value, validity: 'valid', source: 'player' };
        }
        if (includeIncorrectEntry && index === correctEntryCount) {
          return { value: (value % 6) + 1, validity: 'invalid', source: 'player' };
        }
        return null;
      }),
    );
  }

  it('requires 95% correct editable cells, not merely filled cells', () => {
    expect(isAutoCompleteEligible(givens, createEntries(19, false), largeGeometry)).toBe(true);
    expect(isAutoCompleteEligible(givens, createEntries(18, true), largeGeometry)).toBe(false);
  });

  it('uses referenceSolution when solutionCount is 1 and falls back otherwise', () => {
    const geometry9: GridGeometry = { size: 9, box: { rows: 3, columns: 3 } };
    const referenceSolution: SudokuBoard = Array.from({ length: 9 }, (_, row) =>
      Array.from({ length: 9 }, (_, column) => ((row * 3 + Math.floor(row / 3) + column) % 9) + 1),
    );
    // Global 1 <-> 2 swap produces a distinct valid completion.
    const alternateSolution: SudokuBoard = referenceSolution.map((row) =>
      row.map((value) => (value === 1 ? 2 : value === 2 ? 1 : value)),
    );
    // Single given not equal to 1 or 2 so both solutions match givens (80 editable cells; 76/80 = 95%).
    const nineGivens: SudokuBoard = referenceSolution.map((row, rowIndex) =>
      row.map((value, columnIndex) => (rowIndex === 0 && columnIndex === 2 ? value : null)),
    );

    const buildEntries = (source: SudokuBoard, filledCount: number): EntriesGrid => {
      let editableIndex = 0;
      return source.map((row, rowIndex) =>
        row.map((value, columnIndex) => {
          if (nineGivens[rowIndex]?.[columnIndex] !== null || value === null) {
            return null;
          }
          const index = editableIndex;
          editableIndex += 1;
          return index < filledCount ? { value, validity: 'valid', source: 'player' } : null;
        }),
      );
    };

    const matchingEntries = buildEntries(referenceSolution, 76);
    const alternateEntries = buildEntries(alternateSolution, 76);
    const invalidReference: SudokuBoard = referenceSolution.map((row, rowIndex) =>
      row.map((value, columnIndex) => (rowIndex === 0 && columnIndex === 2 ? 9 : value)),
    );

    // Unique fast-path: accepts entries matching referenceSolution and rejects divergent entries even though an alternate completion exists.
    expect(
      isAutoCompleteEligible(nineGivens, matchingEntries, geometry9, { referenceSolution, solutionCount: 1 }),
    ).toBe(true);
    expect(
      isAutoCompleteEligible(nineGivens, alternateEntries, geometry9, { referenceSolution, solutionCount: 1 }),
    ).toBe(false);

    // Fallback: when solutionCount !== 1 or referenceSolution is missing/invalid, alternate valid completions are still eligible.
    expect(
      isAutoCompleteEligible(nineGivens, alternateEntries, geometry9, { referenceSolution, solutionCount: 2 }),
    ).toBe(true);
    expect(isAutoCompleteEligible(nineGivens, alternateEntries, geometry9, { referenceSolution })).toBe(true);
    expect(isAutoCompleteEligible(nineGivens, alternateEntries, geometry9, { solutionCount: 1 })).toBe(true);
    expect(
      isAutoCompleteEligible(nineGivens, alternateEntries, geometry9, {
        referenceSolution: invalidReference,
        solutionCount: 1,
      }),
    ).toBe(true);
  });
});
