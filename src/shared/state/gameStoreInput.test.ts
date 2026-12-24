import { createHintInventory } from '../../domain/sudoku/hints';
import { createDifficultyProgress } from '../../domain/sudoku/progression';
import { createGameSession } from '../../domain/sudoku/session';
import { createInitialGameStatusByMode } from '../../domain/sudoku/status';
import { DIFFICULTY_MODES, type DifficultyMode, type GridGeometry, type SudokuPuzzle } from '../../domain/sudoku/types';
import { setPersistenceRepository, useGameStore } from './gameStore';

const geometry4: GridGeometry = { size: 4, box: { rows: 2, columns: 2 } };

const puzzle4: SudokuPuzzle = {
  id: 'input-test-4x4',
  geometry: geometry4,
  difficulty: 'beginner',
  givens: [
    [1, null, 3, 4],
    [3, 4, 1, null],
    [2, 1, 4, 3],
    [4, 3, 2, 1],
  ],
};

function resetStore() {
  setPersistenceRepository(null);
  useGameStore.setState({
    hydrated: true,
    activeSession: createGameSession(puzzle4),
    levelsByMode: Object.fromEntries(DIFFICULTY_MODES.map((mode) => [mode, 1])) as Record<DifficultyMode, number>,
    progressByMode: Object.fromEntries(
      DIFFICULTY_MODES.map((mode) => [mode, createDifficultyProgress(mode)]),
    ) as ReturnType<typeof useGameStore.getState>['progressByMode'],
    gameStatusByMode: createInitialGameStatusByMode(),
    inputMode: 'cell-first',
    selectedDigit: null,
    inputTooltip: null,
    pencilEnabled: false,
    mistakeLimitEnabled: true,
    mistakeLimit: 5,
    soundEffectsEnabled: true,
    hintInventory: createHintInventory(),
    availableHints: 5,
    theme: 'default',
  });
}

describe('gameStore cell-first and digit-first input behavior', () => {
  beforeEach(() => {
    resetStore();
  });

  it('clears selectedDigit after entering a digit in cell-first mode', () => {
    useGameStore.getState().tapCell({ row: 0, column: 1 });
    useGameStore.getState().tapDigit(2);

    const state = useGameStore.getState();
    expect(state.activeSession?.state.entries[0]?.[1]?.value).toBe(2);
    expect(state.selectedDigit).toBeNull();
    expect(state.inputTooltip).toBeNull();
  });

  it('shows tooltip and does not set selectedDigit when tapping keypad without a selected cell in cell-first mode', () => {
    useGameStore.getState().tapDigit(2);

    let state = useGameStore.getState();
    expect(state.selectedDigit).toBeNull();
    expect(state.inputTooltip?.message).toBe('Select an empty cell first');

    // Same applies when pencil is on and no cell is selected.
    useGameStore.getState().togglePencil();
    useGameStore.getState().tapDigit(3);
    state = useGameStore.getState();
    expect(state.selectedDigit).toBeNull();
    expect(state.inputTooltip?.message).toBe('Select an empty cell first');
  });

  it('shows tooltip when tapping keypad on a given cell in cell-first mode, and keeps selectedDigit null in pencil mode', () => {
    // Given cell selected -> tooltip shown, selectedDigit stays null
    useGameStore.getState().tapCell({ row: 0, column: 0 });
    useGameStore.getState().tapDigit(2);
    expect(useGameStore.getState().selectedDigit).toBeNull();
    expect(useGameStore.getState().inputTooltip?.message).toBe('Select an empty cell first');

    // Editable empty cell selected with pencil on -> toggles note without setting selectedDigit
    useGameStore.getState().tapCell({ row: 0, column: 1 });
    expect(useGameStore.getState().inputTooltip).toBeNull();

    useGameStore.getState().togglePencil();
    useGameStore.getState().tapDigit(2);

    const state = useGameStore.getState();
    expect(state.activeSession?.state.notes[0]?.[1]).toEqual([2]);
    expect(state.selectedDigit).toBeNull();
    expect(state.inputTooltip).toBeNull();
  });

  it('still selects and auto-advances selectedDigit in digit-first mode', () => {
    useGameStore.getState().setInputMode('digit-first');
    useGameStore.getState().tapDigit(2);
    expect(useGameStore.getState().selectedDigit).toBe(2);

    // Placing the last remaining 2 advances selectedDigit to null when none remain, or next digit when remaining > 0.
    // Here digit 2 needs two placements (0,1 and 1,3): after placing (0,1), digit 2 stays selected.
    useGameStore.getState().tapCell({ row: 0, column: 1 });
    expect(useGameStore.getState().activeSession?.state.entries[0]?.[1]?.value).toBe(2);
    expect(useGameStore.getState().selectedDigit).toBe(2);
  });
});
