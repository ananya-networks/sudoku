import { createRequire } from 'node:module';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';

const require = createRequire(import.meta.url);
const { DIFFICULTY_MODES } = require('../dist/src/domain/sudoku/types.js');
const {
  EMPTY_CELL_RANGE_BY_MODE,
  MIN_UNIT_CLUES_BY_MODE,
  SCORE_RANGE_BY_MODE,
  boardSignature,
  classifyTechniqueMode,
  countEmptyCells,
  hasMinCluesPerUnit,
  hasRotationalSymmetry,
} = require('../dist/tools/puzzle-generator/src/generator.js');
const { solveWithTechniques } = require('../dist/tools/puzzle-generator/src/techniques.js');

const repoRoot = resolve(import.meta.dirname, '../../..');
const catalogDir = resolve(repoRoot, 'src/shared/data/catalog');

const classicSigs = new Set();
const allIds = new Set();
let totalChecked = 0;
let eliminationChecks = 0;
const eliminationsByTech = {};

function verifyPuzzle(puzzle, expectedMode) {
  const { id, givens, referenceSolution, difficulty, rating, solutionCount } = puzzle;
  if (difficulty !== expectedMode) {
    throw new Error(`${id}: expected mode ${expectedMode}, got ${difficulty}`);
  }
  if (solutionCount !== 1) {
    throw new Error(`${id}: expected solutionCount 1, got ${solutionCount}`);
  }
  if (allIds.has(id)) {
    throw new Error(`Duplicate puzzle ID: ${id}`);
  }
  allIds.add(id);

  if (!hasRotationalSymmetry(givens)) {
    throw new Error(`${id}: missing 180-degree rotational symmetry`);
  }

  const minUnitClues = MIN_UNIT_CLUES_BY_MODE[expectedMode];
  if (minUnitClues !== undefined && !hasMinCluesPerUnit(givens, minUnitClues)) {
    throw new Error(`${id}: unit with fewer than ${minUnitClues} clues`);
  }

  for (let r = 0; r < 9; r += 1) {
    for (let c = 0; c < 9; c += 1) {
      if (givens[r][c] !== null && givens[r][c] !== referenceSolution[r][c]) {
        throw new Error(`${id}: given disagrees with referenceSolution at (${r},${c})`);
      }
    }
  }

  const result = solveWithTechniques(givens, {
    onCandidateRemoved(cell, digit, technique) {
      eliminationChecks += 1;
      eliminationsByTech[technique] = (eliminationsByTech[technique] ?? 0) + 1;
      if (referenceSolution[cell.row][cell.column] === digit) {
        throw new Error(
          `${id}: FALSE ELIMINATION by ${technique} — removed true solution digit ${digit} at (${cell.row},${cell.column})`,
        );
      }
    },
  });

  if (!result.logicSolved) {
    throw new Error(`${id}: expected logicSolved=true`);
  }
  const classified = classifyTechniqueMode(result);
  if (classified !== expectedMode) {
    throw new Error(`${id}: expected classified mode ${expectedMode}, got ${classified}`);
  }
  if (result.hardestTechnique !== rating.hardestTechnique) {
    throw new Error(`${id}: hardestTechnique mismatch (${result.hardestTechnique} vs ${rating.hardestTechnique})`);
  }
  const empties = countEmptyCells(givens);
  const eRange = EMPTY_CELL_RANGE_BY_MODE[expectedMode];
  if (empties < eRange.min || empties > eRange.max) {
    throw new Error(`${id}: emptyCells ${empties} outside ${eRange.min}–${eRange.max} for ${expectedMode}`);
  }
  const sRange = SCORE_RANGE_BY_MODE[expectedMode];
  if (rating.score < sRange.min || rating.score > sRange.max) {
    throw new Error(`${id}: score ${rating.score} outside ${sRange.min}–${sRange.max} for ${expectedMode}`);
  }
  totalChecked += 1;
}

for (const mode of DIFFICULTY_MODES) {
  const list = JSON.parse(await readFile(resolve(catalogDir, `${mode}.json`), 'utf8'));
  const empties = [];
  for (const puzzle of list) {
    const sig = boardSignature(puzzle.givens);
    if (classicSigs.has(sig)) throw new Error(`Duplicate Classic signature in ${mode}`);
    classicSigs.add(sig);
    verifyPuzzle(puzzle, mode);
    empties.push(countEmptyCells(puzzle.givens));
  }
  const avg = (empties.reduce((s, n) => s + n, 0) / empties.length).toFixed(1);
  console.log(`${mode.padEnd(9)} count=${list.length} empty=${Math.min(...empties)}..${Math.max(...empties)} (avg ${avg})`);
}

console.log(`VERIFIED ${totalChecked} classic puzzles.`);
console.log(`SOUNDNESS PASSED: ${eliminationChecks} intermediate candidate eliminations checked, 0 false eliminations.`);
console.log('Eliminations by technique:', JSON.stringify(eliminationsByTech));
