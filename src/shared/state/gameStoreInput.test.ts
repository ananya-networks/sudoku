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

  it('keeps selectedDigit while placements remain and clears it to null once the final occurrence is placed in digit-first mode', () => {
    const midGamePuzzle: SudokuPuzzle = {
      id: 'digit-first-clear-4x4',
      geometry: geometry4,
      difficulty: 'beginner',
      givens: [
        [1, null, 3, 4],
        [null, 4, 1, null],
        [2, 1, 4, null],
        [4, 3, 2, 1],
      ],
    };
    useGameStore.setState({ activeSession: createGameSession(midGamePuzzle), selectedDigit: null });
    useGameStore.getState().setInputMode('digit-first');
    useGameStore.getState().tapDigit(2);
    expect(useGameStore.getState().selectedDigit).toBe(2);

    // Placing the first 2 keeps 2 selected since one 2 still remains at (1,3).
    useGameStore.getState().tapCell({ row: 0, column: 1 });
    expect(useGameStore.getState().activeSession?.state.entries[0]?.[1]?.value).toBe(2);
    expect(useGameStore.getState().selectedDigit).toBe(2);

    // Completing all valid 2s clears selectedDigit to null while keeping selectedCell on (1,3) for board match highlights.
    useGameStore.getState().tapCell({ row: 1, column: 3 });
    const state = useGameStore.getState();
    expect(state.activeSession?.state.completion.status).toBe('in-progress');
    expect(state.activeSession?.state.entries[1]?.[3]?.value).toBe(2);
    expect(state.selectedDigit).toBeNull();
    expect(state.activeSession?.state.selectedCell).toEqual({ row: 1, column: 3 });
  });

  it('updates selectedDigit in digit-first mode when tapping a cell with a valid digit that still has remaining placements', () => {
    useGameStore.getState().setInputMode('digit-first');

    // Cell (0,0) is given=1, and digit 1 already has all 4 valid placements on puzzle4 (remaining = 0):
    // selectedDigit stays/becomes null instead of selecting a disabled keypad digit.
    // Tapping keypad digit 2 selects digit 2 without setting selectedCell (leaving Erase harmless).
    useGameStore.getState().tapDigit(2);
    expect(useGameStore.getState().selectedDigit).toBe(2);
    expect(useGameStore.getState().activeSession?.state.selectedCell).toBeNull();

    useGameStore.getState().tapCell({ row: 0, column: 0 });
    expect(useGameStore.getState().selectedDigit).toBeNull();
    expect(useGameStore.getState().activeSession?.state.selectedCell).toEqual({ row: 0, column: 0 });

    // Place valid 2 at (0,1), then tap (0,1): digit 2 still has 1 placement left (1,3), so selectedDigit updates to 2.
    useGameStore.getState().tapDigit(2);
    useGameStore.getState().tapCell({ row: 0, column: 1 });
    useGameStore.getState().tapDigit(2); // deselect 2 and clears selectedCell
    expect(useGameStore.getState().selectedDigit).toBeNull();
    expect(useGameStore.getState().activeSession?.state.selectedCell).toBeNull();

    useGameStore.getState().tapCell({ row: 0, column: 1 });
    expect(useGameStore.getState().selectedDigit).toBe(2);
    expect(useGameStore.getState().activeSession?.state.selectedCell).toEqual({ row: 0, column: 1 });
  });

  it('removes an invalid cell value on tap unless Digit First has a different selectedDigit to replace it', () => {
    const partialPuzzle: SudokuPuzzle = {
      id: 'partial-4x4',
      geometry: geometry4,
      difficulty: 'beginner',
      givens: [
        [1, null, 3, 4],
        [3, 4, null, null],
        [2, 1, 4, 3],
        [4, 3, 2, 1],
      ],
    };
    useGameStore.setState({ activeSession: createGameSession(partialPuzzle), selectedDigit: null });

    // Cell First: enter invalid 3 at (0,1), then tap (0,1) -> invalid value is removed and cell stays selected.
    useGameStore.getState().tapCell({ row: 0, column: 1 });
    useGameStore.getState().tapDigit(3);
    expect(useGameStore.getState().activeSession?.state.entries[0]?.[1]?.validity).toBe('invalid');
    useGameStore.getState().tapCell({ row: 0, column: 1 });
    expect(useGameStore.getState().activeSession?.state.entries[0]?.[1]).toBeNull();
    expect(useGameStore.getState().activeSession?.state.selectedCell).toEqual({ row: 0, column: 1 });

    // Digit First: enter invalid 1 at (0,1) (selectedDigit stays 1 since 1 still has remaining placements);
    // tapping again with the same selectedDigit=1 removes it without double-penalizing.
    useGameStore.getState().setInputMode('digit-first');
    useGameStore.getState().tapDigit(1);
    useGameStore.getState().tapCell({ row: 0, column: 1 });
    expect(useGameStore.getState().activeSession?.state.entries[0]?.[1]).toEqual({
      value: 1,
      validity: 'invalid',
      source: 'player',
    });
    expect(useGameStore.getState().selectedDigit).toBe(1);
    const mistakesAfterInvalid = useGameStore.getState().activeSession?.state.mistakes;
    useGameStore.getState().tapCell({ row: 0, column: 1 });
    expect(useGameStore.getState().activeSession?.state.entries[0]?.[1]).toBeNull();
    expect(useGameStore.getState().activeSession?.state.mistakes).toBe(mistakesAfterInvalid);

    // Enter invalid 1 again, then select valid digit 2 and tap invalid cell (0,1) -> replaces invalid 1 directly with valid 2.
    useGameStore.getState().tapCell({ row: 0, column: 1 });
    expect(useGameStore.getState().activeSession?.state.entries[0]?.[1]?.validity).toBe('invalid');
    useGameStore.getState().tapDigit(2);
    useGameStore.getState().tapCell({ row: 0, column: 1 });
    expect(useGameStore.getState().activeSession?.state.entries[0]?.[1]).toEqual({
      value: 2,
      validity: 'valid',
      source: 'player',
    });
    expect(useGameStore.getState().selectedDigit).toBe(2);

    // With no selectedDigit, tapping an invalid cell in Digit First removes the invalid value.
    // selectedDigit is still 2; entering 2 at (1,2) conflicts with col 2 (2 at (3,2)).
    useGameStore.getState().tapCell({ row: 1, column: 2 });
    expect(useGameStore.getState().activeSession?.state.entries[1]?.[2]?.validity).toBe('invalid');
    useGameStore.getState().tapDigit(2); // toggle off -> selectedDigit = null
    expect(useGameStore.getState().selectedDigit).toBeNull();
    useGameStore.getState().tapCell({ row: 1, column: 2 });
    expect(useGameStore.getState().activeSession?.state.entries[1]?.[2]).toBeNull();
    expect(useGameStore.getState().activeSession?.state.selectedCell).toEqual({ row: 1, column: 2 });
  });

  it('uses Cell First selection and tooltip for Pencil mode even when Digit First is selected', () => {
    useGameStore.getState().setInputMode('digit-first');
    useGameStore.getState().tapDigit(2);
    expect(useGameStore.getState().selectedDigit).toBe(2);

    // Turning Pencil ON clears selectedDigit to null.
    useGameStore.getState().togglePencil();
    expect(useGameStore.getState().pencilEnabled).toBe(true);
    expect(useGameStore.getState().selectedDigit).toBeNull();

    // Tapping keypad digit without an empty selected cell shows tooltip and keeps selectedDigit null.
    useGameStore.getState().tapDigit(2);
    expect(useGameStore.getState().selectedDigit).toBeNull();
    expect(useGameStore.getState().inputTooltip?.message).toBe('Select an empty cell first');

    // Tapping a given cell selects it without setting selectedDigit, and keypad still prompts for an empty cell.
    useGameStore.getState().tapCell({ row: 0, column: 0 });
    expect(useGameStore.getState().selectedDigit).toBeNull();
    expect(useGameStore.getState().activeSession?.state.selectedCell).toEqual({ row: 0, column: 0 });
    useGameStore.getState().tapDigit(2);
    expect(useGameStore.getState().inputTooltip?.message).toBe('Select an empty cell first');

    // Tapping an empty cell selects it, then tapping non-conflicting digits toggles notes without highlighting selectedDigit.
    useGameStore.getState().tapCell({ row: 0, column: 1 });
    expect(useGameStore.getState().inputTooltip).toBeNull();
    expect(useGameStore.getState().activeSession?.state.selectedCell).toEqual({ row: 0, column: 1 });

    useGameStore.getState().tapDigit(2);
    expect(useGameStore.getState().activeSession?.state.notes[0]?.[1]).toEqual([2]);
    expect(useGameStore.getState().selectedDigit).toBeNull();

    // Tapping a conflicting digit (3 is a given in row 0, box 0, and col 1) rejects the note and animates conflicting peers without adding a mistake.
    useGameStore.getState().tapDigit(3);
    expect(useGameStore.getState().activeSession?.state.notes[0]?.[1]).toEqual([2]);
    expect(useGameStore.getState().activeSession?.state.mistakes).toBe(0);
    expect(useGameStore.getState().activeSession?.lastConflict).toEqual({
      id: 1,
      kind: 'duplicate-conflict',
      enteredCell: { row: 0, column: 1 },
      animatedCells: [
        { row: 0, column: 2 },
        { row: 1, column: 0 },
        { row: 3, column: 1 },
      ],
    });
    expect(useGameStore.getState().selectedDigit).toBeNull();

    // Turning Pencil OFF keeps selectedDigit null and resumes Digit First entry.
    useGameStore.getState().togglePencil();
    expect(useGameStore.getState().pencilEnabled).toBe(false);
    expect(useGameStore.getState().selectedDigit).toBeNull();
  });

  it('erases an invalid cell when Erase is pressed in digit-first mode even if no cell is selected', () => {
    const partialPuzzle: SudokuPuzzle = {
      id: 'erase-invalid-digit-first-4x4',
      geometry: geometry4,
      difficulty: 'beginner',
      givens: [
        [1, null, 3, 4],
        [3, 4, null, null],
        [2, 1, 4, 3],
        [4, 3, 2, 1],
      ],
    };
    useGameStore.setState({ activeSession: createGameSession(partialPuzzle), selectedDigit: null });
    useGameStore.getState().setInputMode('digit-first');

    useGameStore.getState().tapDigit(1);
    useGameStore.getState().tapCell({ row: 0, column: 1 });
    expect(useGameStore.getState().activeSession?.state.entries[0]?.[1]?.validity).toBe('invalid');
    expect(useGameStore.getState().selectedDigit).toBe(1);

    // Selecting another keypad digit clears selectedCell to null while the invalid entry remains on the board.
    useGameStore.getState().tapDigit(2);
    expect(useGameStore.getState().selectedDigit).toBe(2);
    expect(useGameStore.getState().activeSession?.state.selectedCell).toBeNull();

    // Pressing Erase removes the invalid entry, selects that cell, and preserves selectedDigit.
    useGameStore.getState().eraseSelected();
    const state = useGameStore.getState();
    expect(state.activeSession?.state.entries[0]?.[1]).toBeNull();
    expect(state.activeSession?.state.selectedCell).toEqual({ row: 0, column: 1 });
    expect(state.selectedDigit).toBe(2);
  });

  it('clears selectedDigit and selectedCell when smartHint finishes the active digit in digit-first mode', () => {
    const partialPuzzle: SudokuPuzzle = {
      id: 'smart-hint-sync-4x4',
      geometry: geometry4,
      difficulty: 'beginner',
      givens: [
        [1, null, 3, 4],
        [3, 4, null, null],
        [2, 1, 4, 3],
        [4, 3, 2, 1],
      ],
    };
    useGameStore.setState({ activeSession: createGameSession(partialPuzzle), selectedDigit: null });
    useGameStore.getState().setInputMode('digit-first');

    // Fill (0, 1) with valid 2 so (1, 2) (needing the last 1) is the first empty cell for Smart Hint.
    useGameStore.getState().tapDigit(2);
    useGameStore.getState().tapCell({ row: 0, column: 1 });
    useGameStore.getState().tapDigit(1);
    expect(useGameStore.getState().selectedDigit).toBe(1);

    useGameStore.getState().smartHint();
    const state = useGameStore.getState();
    // Digit 1 reached 0 remaining, so selectedDigit clears to null while selectedCell stays on the hinted cell (1, 2).
    expect(state.selectedDigit).toBeNull();
    expect(state.activeSession?.state.selectedCell).toEqual({ row: 1, column: 2 });
  });

  it('clears inputTooltip when autoNotes, eraseSelected, undo, or smartHint is invoked', () => {
    const triggerTooltip = () => {
      useGameStore.getState().tapDigit(2);
      expect(useGameStore.getState().inputTooltip?.message).toBe('Select an empty cell first');
    };

    // autoNotes clears tooltip
    triggerTooltip();
    useGameStore.getState().autoNotes();
    expect(useGameStore.getState().inputTooltip).toBeNull();

    // undo clears tooltip
    triggerTooltip();
    useGameStore.getState().undo();
    expect(useGameStore.getState().inputTooltip).toBeNull();

    // eraseSelected clears tooltip (both when no cell is erasable and when erasing)
    triggerTooltip();
    useGameStore.getState().eraseSelected();
    expect(useGameStore.getState().inputTooltip).toBeNull();

    // smartHint clears tooltip
    triggerTooltip();
    useGameStore.getState().smartHint();
    expect(useGameStore.getState().inputTooltip).toBeNull();
  });

  it('protects valid player entries from accidental overwrite in both cell-first and digit-first modes', () => {
    // Enter valid 2 at (0,1) in cell-first mode.
    useGameStore.getState().tapCell({ row: 0, column: 1 });
    useGameStore.getState().tapDigit(2);
    expect(useGameStore.getState().activeSession?.state.entries[0]?.[1]).toEqual({
      value: 2,
      validity: 'valid',
      source: 'player',
    });

    // Cell First: tapping keypad digit while valid (0,1) is selected ignores silently without overwriting or tooltip.
    useGameStore.getState().tapDigit(4);
    let state = useGameStore.getState();
    expect(state.activeSession?.state.entries[0]?.[1]).toEqual({
      value: 2,
      validity: 'valid',
      source: 'player',
    });
    expect(state.activeSession?.state.mistakes).toBe(0);
    expect(state.selectedDigit).toBeNull();
    expect(state.inputTooltip).toBeNull();

    // Digit First: selecting digit 4 and tapping valid player cell (0,1) does not overwrite (0,1).
    // Instead it keeps 2 intact, selects (0,1), and updates selectedDigit to 2.
    useGameStore.getState().setInputMode('digit-first');
    useGameStore.getState().tapDigit(4);
    useGameStore.getState().tapCell({ row: 0, column: 1 });
    state = useGameStore.getState();
    expect(state.activeSession?.state.entries[0]?.[1]).toEqual({
      value: 2,
      validity: 'valid',
      source: 'player',
    });
    expect(state.activeSession?.state.mistakes).toBe(0);
    expect(state.activeSession?.state.selectedCell).toEqual({ row: 0, column: 1 });
    expect(state.selectedDigit).toBe(2);
  });

  it('toggles autoNotesEnabled in memory without modifying undoStack or manual session notes', () => {
    // Add one manual pencil note at (0, 1).
    useGameStore.getState().togglePencil();
    useGameStore.getState().tapCell({ row: 0, column: 1 });
    useGameStore.getState().tapDigit(2);
    useGameStore.getState().togglePencil();
    expect(useGameStore.getState().activeSession?.state.notes[0]?.[1]).toEqual([2]);
    expect(useGameStore.getState().activeSession?.undoStack.length).toBe(1);

    // Toggle Auto Notes ON: sets flag only, does not alter session.state.notes or undoStack.
    useGameStore.getState().autoNotes();
    expect(useGameStore.getState().autoNotesEnabled).toBe(true);
    expect(useGameStore.getState().activeSession?.state.notes[0]?.[1]).toEqual([2]);
    expect(useGameStore.getState().activeSession?.state.notes[1]?.[3]).toEqual([]);
    expect(useGameStore.getState().activeSession?.undoStack.length).toBe(1);

    // Toggle Auto Notes OFF: clears flag, undoStack still unchanged.
    useGameStore.getState().autoNotes();
    expect(useGameStore.getState().autoNotesEnabled).toBe(false);
    expect(useGameStore.getState().activeSession?.undoStack.length).toBe(1);

    // Turning Pencil ON automatically turns Auto Notes OFF.
    useGameStore.getState().autoNotes();
    expect(useGameStore.getState().autoNotesEnabled).toBe(true);
    useGameStore.getState().togglePencil();
    expect(useGameStore.getState().pencilEnabled).toBe(true);
    expect(useGameStore.getState().autoNotesEnabled).toBe(false);

    // Restart / abandon resets autoNotesEnabled.
    useGameStore.getState().togglePencil();
    useGameStore.getState().autoNotes();
    expect(useGameStore.getState().autoNotesEnabled).toBe(true);
    useGameStore.getState().restartActiveGame();
    expect(useGameStore.getState().autoNotesEnabled).toBe(false);
  });
});
