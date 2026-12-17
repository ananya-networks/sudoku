import { calculateCandidates } from '../../../src/domain/sudoku/engine';
import type { SolvingTechnique, SudokuBoard } from '../../../src/domain/sudoku/types';

type Cell = { readonly row: number; readonly column: number };
type Unit = { readonly kind: 'row' | 'column' | 'box'; readonly cells: readonly Cell[] };
type CandidateBoard = number[][][];

const DIGITS = Array.from({ length: 9 }, (_, index) => index + 1);
const GEOMETRY = { size: 9 as const, box: { rows: 3, columns: 3 } };
const TECHNIQUE_ORDER: readonly SolvingTechnique[] = [
  'full-house',
  'naked-single',
  'hidden-single',
  'hidden-pair',
  'naked-pair',
  'naked-triple',
  'hidden-triple',
  'pointing',
  'claiming',
  'x-wing',
  'swordfish',
  'xy-wing',
];

export interface TechniqueSolveResult {
  /** Unique tags in first-use order along the deterministic solving path. */
  readonly techniques: readonly SolvingTechnique[];
  readonly hardestTechnique: SolvingTechnique;
  readonly logicSolved: boolean;
  readonly techniqueApplications: Readonly<Record<SolvingTechnique, number>>;
}

export function solveWithTechniques(givens: SudokuBoard): TechniqueSolveResult {
  const board = givens.map((row) => [...row]);
  const candidates = calculateCandidates(givens, GEOMETRY).map((row) => row.map((values) => [...values]));
  const usedTechniques: SolvingTechnique[] = [];
  const techniqueSet = new Set<SolvingTechnique>();
  const techniqueApplications = emptyTechniqueCounts();
  const units = createUnits();
  const peers = createPeerMap(units);

  const place = (cell: Cell, digit: number): void => {
    board[cell.row]![cell.column] = digit;
    candidates[cell.row]![cell.column] = [];
    for (const peer of peers.get(cellKey(cell)) ?? []) {
      if (board[peer.row]?.[peer.column] !== null) continue;
      removeCandidate(peer, digit);
    }
  };

  const removeCandidate = (cell: Cell, digit: number): boolean => {
    const values = candidates[cell.row]?.[cell.column];
    if (!values) return false;
    const index = values.indexOf(digit);
    if (index < 0) return false;
    values.splice(index, 1);
    if (values.length === 0) throw new Error('A valid technique produced an empty candidate set.');
    return true;
  };

  const restrictCandidates = (cell: Cell, allowed: ReadonlySet<number>): boolean => {
    let changed = false;
    for (const digit of [...(candidates[cell.row]?.[cell.column] ?? [])]) {
      if (!allowed.has(digit)) changed = removeCandidate(cell, digit) || changed;
    }
    return changed;
  };

  const apply = (technique: SolvingTechnique, operation: () => boolean): boolean => {
    if (!operation()) return false;
    techniqueApplications[technique] += 1;
    if (!techniqueSet.has(technique)) {
      techniqueSet.add(technique);
      usedTechniques.push(technique);
    }
    return true;
  };

  let changed = true;
  while (changed && board.some((row) => row.some((value) => value === null))) {
    changed = false;
    for (const technique of TECHNIQUE_ORDER) {
      const applied = apply(technique, () => {
        switch (technique) {
          case 'full-house':
            return applyFullHouse(board, candidates, units, place);
          case 'naked-single':
            return applyNakedSingle(board, candidates, place);
          case 'hidden-single':
            return applyHiddenSingle(board, candidates, units, place);
          case 'naked-pair':
            return applyNakedPair(board, candidates, units, removeCandidate);
          case 'hidden-pair':
            return applyHiddenPair(board, candidates, units, restrictCandidates);
          case 'naked-triple':
            return applyNakedTriple(board, candidates, units, removeCandidate);
          case 'hidden-triple':
            return applyHiddenTriple(board, candidates, units, restrictCandidates);
          case 'pointing':
            return applyPointing(board, candidates, units, removeCandidate);
          case 'claiming':
            return applyClaiming(board, candidates, units, removeCandidate);
          case 'x-wing':
            return applyXWing(board, candidates, removeCandidate);
          case 'swordfish':
            return applySwordfish(board, candidates, removeCandidate);
          case 'xy-wing':
            return applyXYWing(board, candidates, peers, removeCandidate);
        }
      });
      if (applied) {
        changed = true;
        break;
      }
    }
  }

  if (usedTechniques.length === 0) {
    throw new Error('The rating solver did not apply a canonical technique.');
  }
  const hardestTechnique = usedTechniques.reduce((hardest, current) =>
    TECHNIQUE_ORDER.indexOf(current) > TECHNIQUE_ORDER.indexOf(hardest) ? current : hardest,
  );
  return {
    techniques: usedTechniques,
    hardestTechnique,
    logicSolved: board.every((row) => row.every((value) => value !== null)),
    techniqueApplications,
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

function applyFullHouse(
  board: (number | null)[][],
  candidates: CandidateBoard,
  units: readonly Unit[],
  place: (cell: Cell, digit: number) => void,
): boolean {
  for (const unit of units) {
    const empty = unit.cells.filter((cell) => board[cell.row]?.[cell.column] === null);
    if (empty.length !== 1) continue;
    const missing = DIGITS.find((digit) => !unit.cells.some((cell) => board[cell.row]?.[cell.column] === digit));
    if (missing === undefined || !candidates[empty[0]!.row]?.[empty[0]!.column]?.includes(missing)) continue;
    place(empty[0]!, missing);
    return true;
  }
  return false;
}

function applyNakedSingle(
  board: (number | null)[][],
  candidates: CandidateBoard,
  place: (cell: Cell, digit: number) => void,
): boolean {
  for (let row = 0; row < 9; row += 1) {
    for (let column = 0; column < 9; column += 1) {
      const values = candidates[row]?.[column] ?? [];
      if (board[row]?.[column] === null && values.length === 1) {
        place({ row, column }, values[0]!);
        return true;
      }
    }
  }
  return false;
}

function applyHiddenSingle(
  board: (number | null)[][],
  candidates: CandidateBoard,
  units: readonly Unit[],
  place: (cell: Cell, digit: number) => void,
): boolean {
  for (const unit of units) {
    for (const digit of DIGITS) {
      if (unit.cells.some((cell) => board[cell.row]?.[cell.column] === digit)) continue;
      const possible = unit.cells.filter((cell) => candidates[cell.row]?.[cell.column]?.includes(digit));
      if (possible.length === 1) {
        place(possible[0]!, digit);
        return true;
      }
    }
  }
  return false;
}

function applyNakedPair(
  board: (number | null)[][],
  candidates: CandidateBoard,
  units: readonly Unit[],
  remove: (cell: Cell, digit: number) => boolean,
): boolean {
  for (const unit of units) {
    const pairCells = unit.cells.filter((cell) => board[cell.row]?.[cell.column] === null && candidates[cell.row]?.[cell.column]?.length === 2);
    for (const [first, second] of combinations(pairCells, 2)) {
      const values = candidates[first.row]![first.column]!;
      if (!sameNumbers(values, candidates[second.row]![second.column]!)) continue;
      for (const cell of unit.cells) {
        if (sameCell(cell, first) || sameCell(cell, second)) continue;
        for (const digit of values) if (remove(cell, digit)) return true;
      }
    }
  }
  return false;
}

function applyHiddenPair(
  board: (number | null)[][],
  candidates: CandidateBoard,
  units: readonly Unit[],
  restrict: (cell: Cell, allowed: ReadonlySet<number>) => boolean,
): boolean {
  for (const unit of units) {
    const available = DIGITS.filter((digit) => !unit.cells.some((cell) => board[cell.row]?.[cell.column] === digit));
    for (const [firstDigit, secondDigit] of combinations(available, 2)) {
      const firstCells = unit.cells.filter((cell) => candidates[cell.row]?.[cell.column]?.includes(firstDigit));
      const secondCells = unit.cells.filter((cell) => candidates[cell.row]?.[cell.column]?.includes(secondDigit));
      if (firstCells.length !== 2 || !sameCells(firstCells, secondCells)) continue;
      const allowed = new Set([firstDigit, secondDigit]);
      for (const cell of firstCells) if (restrict(cell, allowed)) return true;
    }
  }
  return false;
}

function applyNakedTriple(
  board: (number | null)[][],
  candidates: CandidateBoard,
  units: readonly Unit[],
  remove: (cell: Cell, digit: number) => boolean,
): boolean {
  for (const unit of units) {
    const eligible = unit.cells.filter((cell) => {
      const length = candidates[cell.row]?.[cell.column]?.length ?? 0;
      return board[cell.row]?.[cell.column] === null && length >= 2 && length <= 3;
    });
    for (const triple of combinations(eligible, 3)) {
      const digits = new Set(triple.flatMap((cell) => candidates[cell.row]?.[cell.column] ?? []));
      if (digits.size !== 3) continue;
      for (const cell of unit.cells) {
        if (triple.some((tripleCell) => sameCell(tripleCell, cell))) continue;
        for (const digit of digits) if (remove(cell, digit)) return true;
      }
    }
  }
  return false;
}

function applyHiddenTriple(
  board: (number | null)[][],
  candidates: CandidateBoard,
  units: readonly Unit[],
  restrict: (cell: Cell, allowed: ReadonlySet<number>) => boolean,
): boolean {
  for (const unit of units) {
    const available = DIGITS.filter((digit) => !unit.cells.some((cell) => board[cell.row]?.[cell.column] === digit));
    for (const tripleDigits of combinations(available, 3)) {
      const cells = unit.cells.filter((cell) => tripleDigits.some((digit) => candidates[cell.row]?.[cell.column]?.includes(digit)));
      if (cells.length !== 3) continue;
      const allowed = new Set(tripleDigits);
      for (const cell of cells) if (restrict(cell, allowed)) return true;
    }
  }
  return false;
}

function applyPointing(
  board: (number | null)[][],
  candidates: CandidateBoard,
  units: readonly Unit[],
  remove: (cell: Cell, digit: number) => boolean,
): boolean {
  for (const box of units.filter(({ kind }) => kind === 'box')) {
    for (const digit of DIGITS) {
      const locations = box.cells.filter((cell) => candidates[cell.row]?.[cell.column]?.includes(digit));
      if (locations.length < 2) continue;
      const sameRow = locations.every(({ row }) => row === locations[0]!.row);
      const sameColumn = locations.every(({ column }) => column === locations[0]!.column);
      const targets = sameRow
        ? units.find((unit) => unit.kind === 'row' && unit.cells[0]?.row === locations[0]!.row)?.cells ?? []
        : sameColumn
          ? units.find((unit) => unit.kind === 'column' && unit.cells[0]?.column === locations[0]!.column)?.cells ?? []
          : [];
      for (const cell of targets) {
        if (box.cells.some((boxCell) => sameCell(boxCell, cell))) continue;
        if (board[cell.row]?.[cell.column] === null && remove(cell, digit)) return true;
      }
    }
  }
  return false;
}

function applyClaiming(
  board: (number | null)[][],
  candidates: CandidateBoard,
  units: readonly Unit[],
  remove: (cell: Cell, digit: number) => boolean,
): boolean {
  for (const line of units.filter(({ kind }) => kind === 'row' || kind === 'column')) {
    for (const digit of DIGITS) {
      const locations = line.cells.filter((cell) => candidates[cell.row]?.[cell.column]?.includes(digit));
      if (locations.length < 2) continue;
      const boxRow = Math.floor(locations[0]!.row / 3);
      const boxColumn = Math.floor(locations[0]!.column / 3);
      if (!locations.every((cell) => Math.floor(cell.row / 3) === boxRow && Math.floor(cell.column / 3) === boxColumn)) continue;
      const box = units.find((unit) => unit.kind === 'box' && unit.cells.some((cell) => sameCell(cell, locations[0]!)));
      for (const cell of box?.cells ?? []) {
        if (line.cells.some((lineCell) => sameCell(lineCell, cell))) continue;
        if (board[cell.row]?.[cell.column] === null && remove(cell, digit)) return true;
      }
    }
  }
  return false;
}

function applyXWing(
  board: (number | null)[][],
  candidates: CandidateBoard,
  remove: (cell: Cell, digit: number) => boolean,
): boolean {
  for (const digit of DIGITS) {
    for (const orientation of ['row', 'column'] as const) {
      const lineCandidates = Array.from({ length: 9 }, (_, line) =>
        Array.from({ length: 9 }, (_, cross) => orientation === 'row' ? { row: line, column: cross } : { row: cross, column: line })
          .filter((cell) => candidates[cell.row]?.[cell.column]?.includes(digit)),
      );
      const eligible = lineCandidates.map((cells, line) => ({ line, covers: cells.map((cell) => orientation === 'row' ? cell.column : cell.row) }))
        .filter(({ covers }) => covers.length === 2);
      for (const [first, second] of combinations(eligible, 2)) {
        if (!sameNumbers(first.covers, second.covers)) continue;
        for (const cover of first.covers) {
          for (let line = 0; line < 9; line += 1) {
            if (line === first.line || line === second.line) continue;
            const cell = orientation === 'row' ? { row: line, column: cover } : { row: cover, column: line };
            if (board[cell.row]?.[cell.column] === null && remove(cell, digit)) return true;
          }
        }
      }
    }
  }
  return false;
}

function applySwordfish(
  board: (number | null)[][],
  candidates: CandidateBoard,
  remove: (cell: Cell, digit: number) => boolean,
): boolean {
  for (const digit of DIGITS) {
    for (const orientation of ['row', 'column'] as const) {
      const lines = Array.from({ length: 9 }, (_, line) => ({
        line,
        covers: Array.from({ length: 9 }, (_, cross) => orientation === 'row' ? { row: line, column: cross } : { row: cross, column: line })
          .filter((cell) => candidates[cell.row]?.[cell.column]?.includes(digit))
          .map((cell) => orientation === 'row' ? cell.column : cell.row),
      })).filter(({ covers }) => covers.length >= 2 && covers.length <= 3);
      for (const triple of combinations(lines, 3)) {
        const covers = new Set(triple.flatMap(({ covers: lineCovers }) => lineCovers));
        if (covers.size !== 3) continue;
        for (const cover of covers) {
          for (let line = 0; line < 9; line += 1) {
            if (triple.some(({ line: selected }) => selected === line)) continue;
            const cell = orientation === 'row' ? { row: line, column: cover } : { row: cover, column: line };
            if (board[cell.row]?.[cell.column] === null && remove(cell, digit)) return true;
          }
        }
      }
    }
  }
  return false;
}

function applyXYWing(
  board: (number | null)[][],
  candidates: CandidateBoard,
  peers: ReadonlyMap<string, readonly Cell[]>,
  remove: (cell: Cell, digit: number) => boolean,
): boolean {
  const bivalue: Cell[] = [];
  for (let row = 0; row < 9; row += 1) {
    for (let column = 0; column < 9; column += 1) {
      if (board[row]?.[column] === null && candidates[row]?.[column]?.length === 2) bivalue.push({ row, column });
    }
  }
  for (const pivot of bivalue) {
    const [x, y] = candidates[pivot.row]![pivot.column]!;
    const pivotPeers = peers.get(cellKey(pivot)) ?? [];
    const wings = pivotPeers.filter((cell) => candidates[cell.row]?.[cell.column]?.length === 2);
    for (const first of wings) {
      const firstValues = candidates[first.row]![first.column]!;
      const z = firstValues.find((digit) => digit !== x && digit !== y);
      const sharedPivot = firstValues.find((digit) => digit === x || digit === y);
      if (z === undefined || sharedPivot === undefined) continue;
      const otherPivot = sharedPivot === x ? y : x;
      for (const second of wings) {
        if (sameCell(first, second)) continue;
        const secondValues = candidates[second.row]![second.column]!;
        if (!secondValues.includes(otherPivot) || !secondValues.includes(z)) continue;
        const secondOnlyPeers = new Set((peers.get(cellKey(second)) ?? []).map(cellKey));
        for (const target of peers.get(cellKey(first)) ?? []) {
          if (!secondOnlyPeers.has(cellKey(target))) continue;
          if (sameCell(target, pivot) || sameCell(target, first) || sameCell(target, second)) continue;
          if (board[target.row]?.[target.column] === null && remove(target, z)) return true;
        }
      }
    }
  }
  return false;
}

function createUnits(): Unit[] {
  const units: Unit[] = [];
  for (let row = 0; row < 9; row += 1) units.push({ kind: 'row', cells: Array.from({ length: 9 }, (_, column) => ({ row, column })) });
  for (let column = 0; column < 9; column += 1) units.push({ kind: 'column', cells: Array.from({ length: 9 }, (_, row) => ({ row, column })) });
  for (let boxRow = 0; boxRow < 9; boxRow += 3) {
    for (let boxColumn = 0; boxColumn < 9; boxColumn += 3) {
      const cells: Cell[] = [];
      for (let rowOffset = 0; rowOffset < 3; rowOffset += 1) {
        for (let columnOffset = 0; columnOffset < 3; columnOffset += 1) cells.push({ row: boxRow + rowOffset, column: boxColumn + columnOffset });
      }
      units.push({ kind: 'box', cells });
    }
  }
  return units;
}

function createPeerMap(units: readonly Unit[]): Map<string, Cell[]> {
  const peers = new Map<string, Cell[]>();
  for (const unit of units) {
    for (const cell of unit.cells) {
      const key = cellKey(cell);
      const existing = peers.get(key) ?? [];
      for (const peer of unit.cells) if (!sameCell(cell, peer) && !existing.some((candidate) => sameCell(candidate, peer))) existing.push(peer);
      peers.set(key, existing);
    }
  }
  return peers;
}

function combinations<T>(items: readonly T[], count: number): T[][] {
  const result: T[][] = [];
  const visit = (start: number, selected: T[]): void => {
    if (selected.length === count) {
      result.push([...selected]);
      return;
    }
    for (let index = start; index <= items.length - (count - selected.length); index += 1) {
      selected.push(items[index]!);
      visit(index + 1, selected);
      selected.pop();
    }
  };
  visit(0, []);
  return result;
}

function sameNumbers(first: readonly number[], second: readonly number[]): boolean {
  return first.length === second.length && first.every((value) => second.includes(value));
}

function sameCells(first: readonly Cell[], second: readonly Cell[]): boolean {
  return first.length === second.length && first.every((cell) => second.some((candidate) => sameCell(cell, candidate)));
}

function sameCell(first: Cell, second: Cell): boolean {
  return first.row === second.row && first.column === second.column;
}

function cellKey(cell: Cell): string {
  return `${cell.row}:${cell.column}`;
}
