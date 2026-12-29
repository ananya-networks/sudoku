import { calculateCandidates } from '../../../src/domain/sudoku/engine';
import type { SolvingTechnique, SudokuBoard } from '../../../src/domain/sudoku/types';

type Cell = { readonly row: number; readonly column: number };
type Unit = { readonly kind: 'row' | 'column' | 'box'; readonly cells: readonly Cell[] };
type CandidateBoard = number[][][];

const DIGITS = Array.from({ length: 9 }, (_, index) => index + 1);
const GEOMETRY = { size: 9 as const, box: { rows: 3, columns: 3 } };
export const TECHNIQUE_ORDER: readonly SolvingTechnique[] = [
  'full-house',
  'naked-single',
  'hidden-single',
  'pointing',
  'claiming',
  'naked-pair',
  'naked-triple',
  'hidden-pair',
  'hidden-triple',
  'x-wing',
  'skyscraper',
  'swordfish',
  'xy-wing',
  'xyz-wing',
  'unique-rectangle',
  'jellyfish',
  'w-wing',
];

const ALL_UNITS: readonly Unit[] = createUnits();
const PEER_MAP: ReadonlyMap<string, readonly Cell[]> = createPeerMap(ALL_UNITS);
const PEER_KEY_SETS: ReadonlyMap<string, ReadonlySet<string>> = new Map(
  [...PEER_MAP.entries()].map(([key, peerCells]) => [key, new Set(peerCells.map(cellKey))]),
);
const BOX_UNITS: readonly Unit[] = ALL_UNITS.filter(({ kind }) => kind === 'box');
const LINE_UNITS: readonly Unit[] = ALL_UNITS.filter(({ kind }) => kind === 'row' || kind === 'column');

export interface TechniqueSolveResult {
  /** Unique tags in first-use order along the deterministic solving path. */
  readonly techniques: readonly SolvingTechnique[];
  readonly hardestTechnique: SolvingTechnique;
  readonly logicSolved: boolean;
  readonly techniqueApplications: Readonly<Record<SolvingTechnique, number>>;
}

export interface SolveWithTechniquesOptions {
  /** Optional hook invoked after each candidate elimination (used by soundness tests). */
  readonly onCandidateRemoved?: (cell: Cell, digit: number, technique: SolvingTechnique) => void;
}

export function solveWithTechniques(
  givens: SudokuBoard,
  options: SolveWithTechniquesOptions = {},
): TechniqueSolveResult {
  const board = givens.map((row) => [...row]);
  const candidates = calculateCandidates(givens, GEOMETRY).map((row) => row.map((values) => [...values]));
  const usedTechniques: SolvingTechnique[] = [];
  const techniqueSet = new Set<SolvingTechnique>();
  const techniqueApplications = emptyTechniqueCounts();
  const units = ALL_UNITS;
  const peers = PEER_MAP;
  const peerKeySets = PEER_KEY_SETS;

  const place = (cell: Cell, digit: number): void => {
    board[cell.row]![cell.column] = digit;
    candidates[cell.row]![cell.column] = [];
    for (const peer of peers.get(cellKey(cell)) ?? []) {
      if (board[peer.row]?.[peer.column] !== null) continue;
      removeCandidate(peer, digit);
    }
  };

  const removeCandidate = (cell: Cell, digit: number, activeTechnique?: SolvingTechnique): boolean => {
    const values = candidates[cell.row]?.[cell.column];
    if (!values) return false;
    const index = values.indexOf(digit);
    if (index < 0) return false;
    values.splice(index, 1);
    if (values.length === 0) throw new Error('A valid technique produced an empty candidate set.');
    if (activeTechnique && options.onCandidateRemoved) {
      options.onCandidateRemoved(cell, digit, activeTechnique);
    }
    return true;
  };

  const restrictCandidates = (cell: Cell, allowed: ReadonlySet<number>, activeTechnique?: SolvingTechnique): boolean => {
    let changed = false;
    for (const digit of [...(candidates[cell.row]?.[cell.column] ?? [])]) {
      if (!allowed.has(digit)) changed = removeCandidate(cell, digit, activeTechnique) || changed;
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
      const boundRemove = (cell: Cell, digit: number): boolean => removeCandidate(cell, digit, technique);
      const boundRestrict = (cell: Cell, allowed: ReadonlySet<number>): boolean =>
        restrictCandidates(cell, allowed, technique);
      const applied = apply(technique, () => {
        switch (technique) {
          case 'full-house':
            return applyFullHouse(board, candidates, units, place);
          case 'naked-single':
            return applyNakedSingle(board, candidates, place);
          case 'hidden-single':
            return applyHiddenSingle(board, candidates, units, place);
          case 'naked-pair':
            return applyNakedPair(board, candidates, units, boundRemove);
          case 'hidden-pair':
            return applyHiddenPair(board, candidates, units, boundRestrict);
          case 'naked-triple':
            return applyNakedTriple(board, candidates, units, boundRemove);
          case 'hidden-triple':
            return applyHiddenTriple(board, candidates, units, boundRestrict);
          case 'pointing':
            return applyPointing(board, candidates, units, boundRemove);
          case 'claiming':
            return applyClaiming(board, candidates, units, boundRemove);
          case 'x-wing':
            return applyXWing(board, candidates, boundRemove);
          case 'skyscraper':
            return applySkyscraper(board, candidates, peerKeySets, boundRemove);
          case 'swordfish':
            return applySwordfish(board, candidates, boundRemove);
          case 'xy-wing':
            return applyXYWing(board, candidates, peers, peerKeySets, boundRemove);
          case 'xyz-wing':
            return applyXYZWing(board, candidates, peers, peerKeySets, boundRemove);
          case 'unique-rectangle':
            return applyUniqueRectangleType1(board, candidates, boundRemove);
          case 'jellyfish':
            return applyJellyfish(board, candidates, boundRemove);
          case 'w-wing':
            return applyWWing(board, candidates, units, peers, peerKeySets, boundRemove);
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

export function emptyTechniqueCounts(): Record<SolvingTechnique, number> {
  return {
    'full-house': 0,
    'naked-single': 0,
    'hidden-single': 0,
    pointing: 0,
    claiming: 0,
    'naked-pair': 0,
    'naked-triple': 0,
    'hidden-pair': 0,
    'hidden-triple': 0,
    'x-wing': 0,
    skyscraper: 0,
    swordfish: 0,
    'xy-wing': 0,
    'xyz-wing': 0,
    'unique-rectangle': 0,
    jellyfish: 0,
    'w-wing': 0,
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
  for (const box of BOX_UNITS) {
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
  for (const line of LINE_UNITS) {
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
  return applyFish(board, candidates, 3, remove);
}

function applyJellyfish(
  board: (number | null)[][],
  candidates: CandidateBoard,
  remove: (cell: Cell, digit: number) => boolean,
): boolean {
  return applyFish(board, candidates, 4, remove);
}

function applyFish(
  board: (number | null)[][],
  candidates: CandidateBoard,
  fishSize: 3 | 4,
  remove: (cell: Cell, digit: number) => boolean,
): boolean {
  for (const digit of DIGITS) {
    for (const orientation of ['row', 'column'] as const) {
      const lines = Array.from({ length: 9 }, (_, line) => ({
        line,
        covers: Array.from({ length: 9 }, (_, cross) => (orientation === 'row' ? { row: line, column: cross } : { row: cross, column: line }))
          .filter((cell) => candidates[cell.row]?.[cell.column]?.includes(digit))
          .map((cell) => (orientation === 'row' ? cell.column : cell.row)),
      })).filter(({ covers }) => covers.length >= 2 && covers.length <= fishSize);
      for (const tuple of combinations(lines, fishSize)) {
        const covers = new Set(tuple.flatMap(({ covers: lineCovers }) => lineCovers));
        if (covers.size !== fishSize) continue;
        for (const cover of covers) {
          for (let line = 0; line < 9; line += 1) {
            if (tuple.some(({ line: selected }) => selected === line)) continue;
            const cell = orientation === 'row' ? { row: line, column: cover } : { row: cover, column: line };
            if (board[cell.row]?.[cell.column] === null && remove(cell, digit)) return true;
          }
        }
      }
    }
  }
  return false;
}

function applySkyscraper(
  board: (number | null)[][],
  candidates: CandidateBoard,
  peerKeySets: ReadonlyMap<string, ReadonlySet<string>>,
  remove: (cell: Cell, digit: number) => boolean,
): boolean {
  for (const digit of DIGITS) {
    for (const orientation of ['row', 'column'] as const) {
      const eligible = Array.from({ length: 9 }, (_, line) => {
        const covers: number[] = [];
        for (let cross = 0; cross < 9; cross += 1) {
          const row = orientation === 'row' ? line : cross;
          const column = orientation === 'row' ? cross : line;
          if (board[row]?.[column] === null && candidates[row]?.[column]?.includes(digit)) {
            covers.push(cross);
          }
        }
        return { line, covers };
      }).filter(({ covers }) => covers.length === 2);

      for (const [first, second] of combinations(eligible, 2)) {
        const [a1, b1] = first.covers as [number, number];
        const [a2, b2] = second.covers as [number, number];
        let roofFirst: number | null = null;
        let roofSecond: number | null = null;
        if (a1 === a2 && b1 !== b2) {
          roofFirst = b1;
          roofSecond = b2;
        } else if (a1 === b2 && b1 !== a2) {
          roofFirst = b1;
          roofSecond = a2;
        } else if (b1 === a2 && a1 !== b2) {
          roofFirst = a1;
          roofSecond = b2;
        } else if (b1 === b2 && a1 !== a2) {
          roofFirst = a1;
          roofSecond = a2;
        }
        if (roofFirst === null || roofSecond === null) continue;

        const r1: Cell = orientation === 'row' ? { row: first.line, column: roofFirst } : { row: roofFirst, column: first.line };
        const r2: Cell = orientation === 'row' ? { row: second.line, column: roofSecond } : { row: roofSecond, column: second.line };
        const r1Peers = peerKeySets.get(cellKey(r1));
        const r2Peers = peerKeySets.get(cellKey(r2));
        if (!r1Peers || !r2Peers) continue;

        for (let row = 0; row < 9; row += 1) {
          for (let column = 0; column < 9; column += 1) {
            if (board[row]?.[column] !== null) continue;
            const key = `${row}:${column}`;
            if (r1Peers.has(key) && r2Peers.has(key) && remove({ row, column }, digit)) return true;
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
  peerKeySets: ReadonlyMap<string, ReadonlySet<string>>,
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
      const firstKey = cellKey(first);
      for (const second of wings) {
        if (sameCell(first, second)) continue;
        const secondValues = candidates[second.row]![second.column]!;
        if (!secondValues.includes(otherPivot) || !secondValues.includes(z)) continue;
        const secondOnlyPeers = peerKeySets.get(cellKey(second));
        if (!secondOnlyPeers) continue;
        for (const target of peers.get(firstKey) ?? []) {
          if (!secondOnlyPeers.has(cellKey(target))) continue;
          if (sameCell(target, pivot) || sameCell(target, first) || sameCell(target, second)) continue;
          if (board[target.row]?.[target.column] === null && remove(target, z)) return true;
        }
      }
    }
  }
  return false;
}

function applyXYZWing(
  board: (number | null)[][],
  candidates: CandidateBoard,
  peers: ReadonlyMap<string, readonly Cell[]>,
  peerKeySets: ReadonlyMap<string, ReadonlySet<string>>,
  remove: (cell: Cell, digit: number) => boolean,
): boolean {
  for (let row = 0; row < 9; row += 1) {
    for (let column = 0; column < 9; column += 1) {
      const pivotValues = candidates[row]?.[column];
      if (board[row]?.[column] !== null || !pivotValues || pivotValues.length !== 3) continue;
      const pivot: Cell = { row, column };
      const pivotKey = cellKey(pivot);
      const pivotPeers = peers.get(pivotKey) ?? [];

      const wings = pivotPeers.filter((cell) => {
        const vals = candidates[cell.row]?.[cell.column];
        return (
          board[cell.row]?.[cell.column] === null &&
          vals !== undefined &&
          vals.length === 2 &&
          vals.every((digit) => pivotValues.includes(digit))
        );
      });

      for (const [first, second] of combinations(wings, 2)) {
        const firstVals = candidates[first.row]![first.column]!;
        const secondVals = candidates[second.row]![second.column]!;
        const union = new Set([...firstVals, ...secondVals]);
        if (union.size !== 3) continue;
        const shared = firstVals.find((digit) => secondVals.includes(digit));
        if (shared === undefined) continue;
        const firstPeerSet = peerKeySets.get(cellKey(first));
        const secondPeerSet = peerKeySets.get(cellKey(second));
        if (!firstPeerSet || !secondPeerSet) continue;

        for (const target of pivotPeers) {
          if (sameCell(target, first) || sameCell(target, second)) continue;
          const targetKey = cellKey(target);
          if (!firstPeerSet.has(targetKey) || !secondPeerSet.has(targetKey)) continue;
          if (board[target.row]?.[target.column] === null && remove(target, shared)) return true;
        }
      }
    }
  }
  return false;
}

function applyUniqueRectangleType1(
  board: (number | null)[][],
  candidates: CandidateBoard,
  remove: (cell: Cell, digit: number) => boolean,
): boolean {
  for (let r1 = 0; r1 < 8; r1 += 1) {
    for (let r2 = r1 + 1; r2 < 9; r2 += 1) {
      for (let c1 = 0; c1 < 8; c1 += 1) {
        for (let c2 = c1 + 1; c2 < 9; c2 += 1) {
          const boxes = new Set([
            Math.floor(r1 / 3) * 3 + Math.floor(c1 / 3),
            Math.floor(r1 / 3) * 3 + Math.floor(c2 / 3),
            Math.floor(r2 / 3) * 3 + Math.floor(c1 / 3),
            Math.floor(r2 / 3) * 3 + Math.floor(c2 / 3),
          ]);
          if (boxes.size !== 2) continue;

          const corners: Cell[] = [
            { row: r1, column: c1 },
            { row: r1, column: c2 },
            { row: r2, column: c1 },
            { row: r2, column: c2 },
          ];
          if (corners.some((cell) => board[cell.row]?.[cell.column] !== null)) continue;

          const bivalueCorners = corners.filter((cell) => candidates[cell.row]?.[cell.column]?.length === 2);
          if (bivalueCorners.length !== 3) continue;

          const baseDigits = candidates[bivalueCorners[0]!.row]![bivalueCorners[0]!.column]!;
          if (!bivalueCorners.every((cell) => sameNumbers(candidates[cell.row]![cell.column]!, baseDigits))) continue;

          const target = corners.find((cell) => (candidates[cell.row]?.[cell.column]?.length ?? 0) > 2);
          if (!target) continue;
          const targetDigits = candidates[target.row]![target.column]!;
          if (!baseDigits.every((digit) => targetDigits.includes(digit))) continue;

          let changed = false;
          for (const digit of baseDigits) {
            if (remove(target, digit)) changed = true;
          }
          if (changed) return true;
        }
      }
    }
  }
  return false;
}

function applyWWing(
  board: (number | null)[][],
  candidates: CandidateBoard,
  units: readonly Unit[],
  peers: ReadonlyMap<string, readonly Cell[]>,
  peerKeySets: ReadonlyMap<string, ReadonlySet<string>>,
  remove: (cell: Cell, digit: number) => boolean,
): boolean {
  const bivalue: Cell[] = [];
  for (let row = 0; row < 9; row += 1) {
    for (let column = 0; column < 9; column += 1) {
      if (board[row]?.[column] === null && candidates[row]?.[column]?.length === 2) bivalue.push({ row, column });
    }
  }

  // Precompute strong links (exact 2 cells for a digit in any unit).
  const strongLinksByDigit = new Map<number, [Cell, Cell][]>();
  for (const unit of units) {
    for (const digit of DIGITS) {
      const cells: Cell[] = [];
      for (const cell of unit.cells) {
        if (board[cell.row]?.[cell.column] === null && candidates[cell.row]?.[cell.column]?.includes(digit)) {
          cells.push(cell);
        }
      }
      if (cells.length === 2) {
        const list = strongLinksByDigit.get(digit) ?? [];
        list.push([cells[0]!, cells[1]!]);
        strongLinksByDigit.set(digit, list);
      }
    }
  }

  for (const [first, second] of combinations(bivalue, 2)) {
    const pair = candidates[first.row]![first.column]!;
    if (!sameNumbers(pair, candidates[second.row]![second.column]!)) continue;
    const firstKey = cellKey(first);
    const secondKey = cellKey(second);
    const firstPeers = peerKeySets.get(firstKey);
    const secondPeers = peerKeySets.get(secondKey);
    if (!firstPeers || !secondPeers) continue;

    for (const [linkDigit, elimDigit] of [
      [pair[0]!, pair[1]!],
      [pair[1]!, pair[0]!],
    ] as [number, number][]) {
      const links = strongLinksByDigit.get(linkDigit);
      if (!links) continue;
      const hasStrongLink = links.some(([s1, s2]) => {
        const k1 = cellKey(s1);
        const k2 = cellKey(s2);
        if (k1 === firstKey || k1 === secondKey || k2 === firstKey || k2 === secondKey) return false;
        return (firstPeers.has(k1) && secondPeers.has(k2)) || (firstPeers.has(k2) && secondPeers.has(k1));
      });
      if (!hasStrongLink) continue;

      for (const target of peers.get(firstKey) ?? []) {
        const targetKey = cellKey(target);
        if (targetKey === secondKey || !secondPeers.has(targetKey)) continue;
        if (board[target.row]?.[target.column] === null && remove(target, elimDigit)) return true;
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
