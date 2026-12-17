import { DIFFICULTY_MODES } from '../../../src/domain/sudoku/types';

const modes = DIFFICULTY_MODES.join(', ');

console.log('Classic Sudoku Puzzle Generator');
console.log(`Configured difficulty pools: ${modes}`);
console.log('Standalone tooling app. Puzzle generation and catalog export are the next implementation tasks.');
