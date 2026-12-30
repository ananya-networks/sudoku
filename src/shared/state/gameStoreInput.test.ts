import { createHintInventory } from '../../domain/sudoku/hints';
import { createDifficultyProgress } from '../../domain/sudoku/progression';
import { createGameSession, getRemainingDigitCounts } from '../../domain/sudoku/session';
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
    autoNotesEnabled: false,
    autoNotesGrid: null,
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

  it('silently ignores tapping keypad on a given cell in cell-first mode, and keeps selectedDigit null in pencil mode', () => {
    // Given cell selected -> silently ignored (no tooltip, selectedDigit stays null)
    useGameStore.getState().tapCell({ row: 0, column: 0 });
    useGameStore.getState().tapDigit(2);
    expect(useGameStore.getState().selectedDigit).toBeNull();
    expect(useGameStore.getState().inputTooltip).toBeNull();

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

  it('does not toggle off selectedDigit on keypad re-tap and updates selectedDigit when tapping a valid cell with remaining placements', () => {
    useGameStore.getState().setInputMode('digit-first');

    // Tapping keypad digit 2 selects digit 2 without setting selectedCell, and tapping 2 again keeps 2 selected.
    useGameStore.getState().tapDigit(2);
    expect(useGameStore.getState().selectedDigit).toBe(2);
    expect(useGameStore.getState().activeSession?.state.selectedCell).toBeNull();
    useGameStore.getState().tapDigit(2);
    expect(useGameStore.getState().selectedDigit).toBe(2);

    // Cell (0,0) is given=1, and digit 1 already has all 4 valid placements on puzzle4 (remaining = 0):
    // selectedDigit clears to null instead of selecting a completed digit; tapping keypad 1 is ignored.
    useGameStore.getState().tapDigit(1);
    expect(useGameStore.getState().selectedDigit).toBe(2);
    useGameStore.getState().tapCell({ row: 0, column: 0 });
    expect(useGameStore.getState().selectedDigit).toBeNull();
    expect(useGameStore.getState().activeSession?.state.selectedCell).toEqual({ row: 0, column: 0 });

    // Place valid 2 at (0,1) while another 2 remains at (1,3); tap (0,0) to clear selectedDigit to null,
    // then tap valid (0,1): selectedDigit updates to 2 because 1 placement remains.
    useGameStore.getState().tapDigit(2);
    useGameStore.getState().tapCell({ row: 0, column: 1 });
    useGameStore.getState().tapCell({ row: 0, column: 0 });
    expect(useGameStore.getState().selectedDigit).toBeNull();

    useGameStore.getState().tapCell({ row: 0, column: 1 });
    expect(useGameStore.getState().selectedDigit).toBe(2);
    expect(useGameStore.getState().activeSession?.state.selectedCell).toEqual({ row: 0, column: 1 });
  });

  it('keeps invalid cell values on tap in Cell First and handles direct replace / 1-tap erase in Digit First', () => {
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

    // Cell First: enter invalid 3 at (0,1), then tap (0,1) -> invalid value is kept, cell stays selected, conflict animates.
    useGameStore.getState().tapCell({ row: 0, column: 1 });
    useGameStore.getState().tapDigit(3);
    expect(useGameStore.getState().activeSession?.state.entries[0]?.[1]?.validity).toBe('invalid');
    const firstConflictId = useGameStore.getState().activeSession?.lastConflict?.id ?? 0;
    useGameStore.getState().tapCell({ row: 0, column: 1 });
    expect(useGameStore.getState().activeSession?.state.entries[0]?.[1]).toEqual({
      value: 3,
      validity: 'invalid',
      source: 'player',
    });
    expect(useGameStore.getState().activeSession?.state.selectedCell).toEqual({ row: 0, column: 1 });
    expect(useGameStore.getState().activeSession?.lastConflict?.id).toBe(firstConflictId + 1);

    // Cell First: tapping the same invalid digit (3) again re-triggers conflict without charging another mistake.
    const mistakesAfterInvalid = useGameStore.getState().activeSession?.state.mistakes;
    const scoreAfterInvalid = useGameStore.getState().activeSession?.state.score;
    useGameStore.getState().tapDigit(3);
    expect(useGameStore.getState().activeSession?.state.mistakes).toBe(mistakesAfterInvalid);
    expect(useGameStore.getState().activeSession?.state.score).toBe(scoreAfterInvalid);
    expect(useGameStore.getState().activeSession?.lastConflict?.id).toBe(firstConflictId + 2);

    // Cell First: tapping Erase clears the invalid cell.
    useGameStore.getState().eraseSelected();
    expect(useGameStore.getState().activeSession?.state.entries[0]?.[1]).toBeNull();

    // Digit First: enter invalid 1 at (0,1); tapping again with the same selectedDigit=1 erases it and clears selectedDigit to null.
    useGameStore.getState().setInputMode('digit-first');
    useGameStore.getState().tapDigit(1);
    useGameStore.getState().tapCell({ row: 0, column: 1 });
    expect(useGameStore.getState().activeSession?.state.entries[0]?.[1]).toEqual({
      value: 1,
      validity: 'invalid',
      source: 'player',
    });
    expect(useGameStore.getState().selectedDigit).toBe(1);
    const mistakesInDigitFirst = useGameStore.getState().activeSession?.state.mistakes;
    useGameStore.getState().tapCell({ row: 0, column: 1 });
    expect(useGameStore.getState().activeSession?.state.entries[0]?.[1]).toBeNull();
    expect(useGameStore.getState().selectedDigit).toBeNull();
    expect(useGameStore.getState().activeSession?.state.mistakes).toBe(mistakesInDigitFirst);

    // Enter invalid 1 again, then select valid digit 2 and tap invalid cell (0,1) -> replaces invalid 1 directly with valid 2.
    useGameStore.getState().tapDigit(1);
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

    // With selectedDigit=null, tapping an invalid cell in Digit First erases it directly.
    useGameStore.getState().tapCell({ row: 1, column: 2 }); // enters invalid 2 (col 2 already has 2 at (3,2)); 2 remains selected
    expect(useGameStore.getState().activeSession?.state.entries[1]?.[2]?.validity).toBe('invalid');
    // Tap completed given 3 at (0,2) to clear selectedDigit to null, then tap invalid (1,2) -> erases directly.
    useGameStore.getState().tapCell({ row: 0, column: 2 });
    expect(useGameStore.getState().selectedDigit).toBeNull();
    useGameStore.getState().tapCell({ row: 1, column: 2 });
    expect(useGameStore.getState().activeSession?.state.entries[1]?.[2]).toBeNull();
    expect(useGameStore.getState().activeSession?.state.selectedCell).toEqual({ row: 1, column: 2 });
  });

  it('keeps Digit First behavior in Pencil mode, preserves selectedDigit on Pencil toggle, and validates notes against conflicts on invalid cells', () => {
    const partialPuzzle: SudokuPuzzle = {
      id: 'digit-first-pencil-4x4',
      geometry: geometry4,
      difficulty: 'beginner',
      givens: [
        [1, null, 3, 4],
        [3, 4, null, null],
        [2, 1, 4, null],
        [4, 3, 2, 1],
      ],
    };
    useGameStore.setState({ activeSession: createGameSession(partialPuzzle), selectedDigit: null });

    useGameStore.getState().setInputMode('digit-first');
    useGameStore.getState().tapDigit(2);
    expect(useGameStore.getState().selectedDigit).toBe(2);

    // Turning Pencil ON preserves selectedDigit=2 in Digit First.
    useGameStore.getState().togglePencil();
    expect(useGameStore.getState().pencilEnabled).toBe(true);
    expect(useGameStore.getState().selectedDigit).toBe(2);

    // Tapping an empty cell with selectedDigit=2 stamps note 2 and keeps selectedDigit=2.
    useGameStore.getState().tapCell({ row: 0, column: 1 });
    expect(useGameStore.getState().activeSession?.state.notes[0]?.[1]).toEqual([2]);
    expect(useGameStore.getState().selectedDigit).toBe(2);

    // Create an invalid entry (2) at (1,2), then try stamping conflicting note 3 with Pencil ON:
    // conflict animates and invalid entry 2 stays untouched.
    useGameStore.getState().togglePencil();
    useGameStore.getState().tapDigit(2);
    useGameStore.getState().tapCell({ row: 1, column: 2 });
    expect(useGameStore.getState().activeSession?.state.entries[1]?.[2]?.validity).toBe('invalid');
    useGameStore.getState().togglePencil();
    useGameStore.getState().tapDigit(3);
    useGameStore.getState().tapCell({ row: 1, column: 2 });
    expect(useGameStore.getState().activeSession?.state.entries[1]?.[2]?.validity).toBe('invalid');
    expect(useGameStore.getState().activeSession?.state.notes[1]?.[2]).toEqual([]);
    expect(useGameStore.getState().activeSession?.lastConflict?.animatedCells).toContainEqual({ row: 1, column: 2 });

    // Stamping conflicting note 2 (equal to invalid value 2) also runs duplicate check when Pencil is ON.
    useGameStore.getState().tapDigit(2);
    useGameStore.getState().tapCell({ row: 1, column: 2 });
    expect(useGameStore.getState().activeSession?.state.entries[1]?.[2]?.validity).toBe('invalid');

    // Stamping conflict-free note 1 onto invalid (1,2) atomically clears invalid 2 and adds note 1, preserving selectedDigit=1.
    useGameStore.getState().tapDigit(1);
    useGameStore.getState().tapCell({ row: 1, column: 2 });
    expect(useGameStore.getState().activeSession?.state.entries[1]?.[2]).toBeNull();
    expect(useGameStore.getState().activeSession?.state.notes[1]?.[2]).toEqual([1]);
    expect(useGameStore.getState().selectedDigit).toBe(1);

    // Tapping a valid clue (e.g. 2 at (2,0)) selects it and sets selectedDigit=2 instead of overwriting.
    useGameStore.getState().tapCell({ row: 2, column: 0 });
    expect(useGameStore.getState().activeSession?.state.selectedCell).toEqual({ row: 2, column: 0 });
    expect(useGameStore.getState().selectedDigit).toBe(2);

    // Turning Pencil OFF keeps selectedDigit=2.
    useGameStore.getState().togglePencil();
    expect(useGameStore.getState().pencilEnabled).toBe(false);
    expect(useGameStore.getState().selectedDigit).toBe(2);
  });

  it('erases the most recently entered invalid cell when Erase is pressed in digit-first mode (Pencil off or on) with no erasable cell selected', () => {
    const partialPuzzle: SudokuPuzzle = {
      id: 'erase-invalid-digit-first-4x4',
      geometry: geometry4,
      difficulty: 'beginner',
      givens: [
        [1, null, 3, 4],
        [3, 4, null, null],
        [2, 1, 4, null],
        [4, 3, 2, 1],
      ],
    };
    useGameStore.setState({ activeSession: createGameSession(partialPuzzle), selectedDigit: null });
    useGameStore.getState().setInputMode('digit-first');

    // Enter two invalid entries: first at (1,2), then at (0,1).
    useGameStore.getState().tapDigit(2);
    useGameStore.getState().tapCell({ row: 1, column: 2 });
    useGameStore.getState().tapDigit(1);
    useGameStore.getState().tapCell({ row: 0, column: 1 });
    expect(useGameStore.getState().activeSession?.state.entries[1]?.[2]?.validity).toBe('invalid');
    expect(useGameStore.getState().activeSession?.state.entries[0]?.[1]?.validity).toBe('invalid');

    // Selecting a keypad digit clears selectedCell; pressing Erase removes the last entered invalid cell (0,1) first.
    useGameStore.getState().tapDigit(3);
    expect(useGameStore.getState().activeSession?.state.selectedCell).toBeNull();
    useGameStore.getState().eraseSelected();
    expect(useGameStore.getState().activeSession?.state.entries[0]?.[1]).toBeNull();
    expect(useGameStore.getState().activeSession?.state.entries[1]?.[2]?.validity).toBe('invalid');

    // Turn Pencil ON and clear selectedCell; Erase fallback still works and removes the remaining invalid cell (1,2).
    useGameStore.getState().togglePencil();
    useGameStore.getState().tapDigit(3);
    useGameStore.getState().eraseSelected();
    expect(useGameStore.getState().activeSession?.state.entries[1]?.[2]).toBeNull();
    expect(useGameStore.getState().selectedDigit).toBe(3);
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

  it('keeps Auto Notes and Pencil active together, toggles digits separately in memory, syncs board moves, and recomputes fresh on re-enable', () => {
    const partialPuzzle: SudokuPuzzle = {
      id: 'auto-notes-store-4x4',
      geometry: geometry4,
      difficulty: 'beginner',
      givens: [
        [1, null, 3, null],
        [3, 4, null, null],
        [2, 1, 4, null],
        [4, 3, null, null],
      ],
    };
    useGameStore.setState({ activeSession: createGameSession(partialPuzzle) });

    // Add one manual pencil note at (0, 1).
    useGameStore.getState().togglePencil();
    useGameStore.getState().tapCell({ row: 0, column: 1 });
    useGameStore.getState().tapDigit(2);
    useGameStore.getState().togglePencil();
    expect(useGameStore.getState().activeSession?.state.notes[0]?.[1]).toEqual([2]);
    expect(useGameStore.getState().activeSession?.undoStack.length).toBe(1);

    // Toggle Auto Notes ON: creates separate autoNotesGrid without altering session.state.notes or undoStack.
    useGameStore.getState().autoNotes();
    expect(useGameStore.getState().autoNotesEnabled).toBe(true);
    expect(useGameStore.getState().autoNotesGrid?.[0]?.[3]).toEqual([2, 4]);
    expect(useGameStore.getState().activeSession?.state.notes[0]?.[1]).toEqual([2]);
    expect(useGameStore.getState().activeSession?.state.notes[0]?.[3]).toEqual([]);
    expect(useGameStore.getState().activeSession?.undoStack.length).toBe(1);

    // Turning Pencil ON keeps Auto Notes active.
    useGameStore.getState().togglePencil();
    expect(useGameStore.getState().pencilEnabled).toBe(true);
    expect(useGameStore.getState().autoNotesEnabled).toBe(true);

    // Cell First + Pencil ON + Auto Notes ON: toggle digit 2 OFF in (0, 3) -> autoNotesGrid only, excluded from Undo.
    useGameStore.getState().tapCell({ row: 0, column: 3 });
    useGameStore.getState().tapDigit(2);
    expect(useGameStore.getState().autoNotesGrid?.[0]?.[3]).toEqual([4]);
    expect(useGameStore.getState().activeSession?.state.notes[0]?.[3]).toEqual([]);
    expect(useGameStore.getState().activeSession?.undoStack.length).toBe(1);

    // Digit First + Pencil ON + Auto Notes ON: toggle digit 2 back ON, then OFF again at (0, 3).
    useGameStore.getState().setInputMode('digit-first');
    useGameStore.getState().tapDigit(2);
    useGameStore.getState().tapCell({ row: 0, column: 3 });
    expect(useGameStore.getState().autoNotesGrid?.[0]?.[3]).toEqual([2, 4]);
    useGameStore.getState().tapCell({ row: 0, column: 3 });
    expect(useGameStore.getState().autoNotesGrid?.[0]?.[3]).toEqual([4]);
    expect(useGameStore.getState().activeSession?.undoStack.length).toBe(1);

    // Valid entry clears placed cell and removes only placed digit from peers in autoNotesGrid.
    useGameStore.getState().togglePencil(); // Pencil OFF
    useGameStore.getState().setInputMode('cell-first');
    useGameStore.getState().tapCell({ row: 1, column: 3 });
    // Before placing 2 at (1, 3), ensure peer (0, 3) stays [4] (does not re-add 2) and (1, 2) loses 2 only.
    const beforePeer = useGameStore.getState().autoNotesGrid?.[1]?.[2];
    expect(beforePeer).toEqual([1, 2]);
    useGameStore.getState().tapDigit(2);
    expect(useGameStore.getState().autoNotesGrid?.[1]?.[3]).toEqual([]);
    expect(useGameStore.getState().autoNotesGrid?.[1]?.[2]).toEqual([1]);

    // Invalid entry clears only target cell in autoNotesGrid; peer auto notes remain untouched.
    useGameStore.getState().tapCell({ row: 3, column: 2 });
    const peerBeforeInvalid = [...(useGameStore.getState().autoNotesGrid?.[3]?.[3] ?? [])];
    useGameStore.getState().tapDigit(4); // invalid (duplicate 4 in row 4)
    expect(useGameStore.getState().autoNotesGrid?.[3]?.[2]).toEqual([]);
    expect(useGameStore.getState().autoNotesGrid?.[3]?.[3]).toEqual(peerBeforeInvalid);

    // Invalid cell + Pencil ON + Auto Notes ON: conflict-free note clears invalid entry and adds to autoNotesGrid (no undo frame).
    const undoBeforeInvalidNote = useGameStore.getState().activeSession?.undoStack.length ?? 0;
    useGameStore.getState().togglePencil();
    useGameStore.getState().tapCell({ row: 3, column: 2 });
    useGameStore.getState().tapDigit(1);
    expect(useGameStore.getState().activeSession?.state.entries[3]?.[2]).toBeNull();
    expect(useGameStore.getState().autoNotesGrid?.[3]?.[2]).toEqual([1]);
    expect(useGameStore.getState().activeSession?.state.notes[3]?.[2]).toEqual([]);
    expect(useGameStore.getState().activeSession?.undoStack.length).toBe(undoBeforeInvalidNote);

    // Erase on an empty cell with Auto Notes clears that cell's autoNotesGrid without touching manual notes.
    useGameStore.getState().tapCell({ row: 0, column: 1 });
    useGameStore.getState().eraseSelected();
    expect(useGameStore.getState().autoNotesGrid?.[0]?.[1]).toEqual([]);
    expect(useGameStore.getState().activeSession?.state.notes[0]?.[1]).toEqual([2]);

    // Turning Auto Notes OFF restores manual notes; turning back ON recomputes fresh candidates.
    useGameStore.getState().autoNotes();
    expect(useGameStore.getState().autoNotesEnabled).toBe(false);
    expect(useGameStore.getState().autoNotesGrid).toBeNull();
    expect(useGameStore.getState().activeSession?.state.notes[0]?.[1]).toEqual([2]);

    useGameStore.getState().autoNotes();
    expect(useGameStore.getState().autoNotesEnabled).toBe(true);
    expect(useGameStore.getState().autoNotesGrid?.[0]?.[1]).toEqual([2]);
    expect(useGameStore.getState().autoNotesGrid?.[0]?.[3]).toEqual([4]);

    // Restart resets autoNotesEnabled and autoNotesGrid.
    useGameStore.getState().restartActiveGame();
    expect(useGameStore.getState().autoNotesEnabled).toBe(false);
    expect(useGameStore.getState().autoNotesGrid).toBeNull();
  });

  it('clears own/peer notes and decrements remaining on valid entry while retaining peer notes on invalid duplicate in Cell First (CF-03, CF-04, CF-05)', () => {
    const partialPuzzle: SudokuPuzzle = {
      id: 'cf-notes-4x4',
      geometry: geometry4,
      difficulty: 'beginner',
      givens: [
        [1, null, 3, 4],
        [3, 4, null, null],
        [2, 1, 4, null],
        [4, 3, 2, 1],
      ],
    };
    useGameStore.setState({ activeSession: createGameSession(partialPuzzle), selectedDigit: null });

    // Add manual notes: 2 at (0,1) and (1,3). (1,2) and (1,3) are in row 1; (0,1) and (1,2) are in top-right/top-left? (0,1) and (1,2) are NOT same box on 2x2; (0,1) and (1,0) are.
    // On 2x2 boxes, (0,1) is in row 0, col 1, box 0; (1,3) is in row 1, col 3, box 1.
    // Peer of (1,2) in row 1 is (1,3). Add note 2 at (0,1) and (1,3).
    useGameStore.getState().togglePencil();
    useGameStore.getState().tapCell({ row: 0, column: 1 });
    useGameStore.getState().tapDigit(2);
    useGameStore.getState().tapCell({ row: 1, column: 3 });
    useGameStore.getState().tapDigit(2);
    useGameStore.getState().togglePencil();

    const beforeRemaining2 = getRemainingDigitCounts(useGameStore.getState().activeSession!.state)[1]!.remaining;
    const beforeScore = useGameStore.getState().activeSession!.state.score;

    // CF-05: invalid duplicate 2 at (1,2) (conflicts with given 2 at (3,2)) retains peer note [2] at (1,3),
    // charges +1 mistake & -10 score (floored at 0), leaves remaining unchanged, and keeps selectedDigit null.
    useGameStore.getState().tapCell({ row: 1, column: 2 });
    useGameStore.getState().tapDigit(2);
    let state = useGameStore.getState();
    expect(state.activeSession?.state.entries[1]?.[2]).toEqual({ value: 2, validity: 'invalid', source: 'player' });
    expect(state.activeSession?.state.mistakes).toBe(1);
    expect(state.activeSession?.state.score).toBe(Math.max(0, beforeScore - 10));
    expect(state.activeSession?.state.notes[1]?.[3]).toEqual([2]);
    expect(getRemainingDigitCounts(state.activeSession!.state)[1]!.remaining).toBe(beforeRemaining2);
    expect(state.selectedDigit).toBeNull();

    // CF-03 & CF-04: valid 2 at (0,1) clears own note [2] and decrements remaining;
    // valid 2 at (1,3) clears peer note [2] at (1,2) once added in same row.
    useGameStore.getState().eraseSelected(); // clear invalid 2 at (1,2)
    useGameStore.getState().togglePencil();
    useGameStore.getState().tapCell({ row: 1, column: 2 });
    useGameStore.getState().tapDigit(2);
    useGameStore.getState().togglePencil();

    useGameStore.getState().tapCell({ row: 0, column: 1 });
    useGameStore.getState().tapDigit(2);
    state = useGameStore.getState();
    expect(state.activeSession?.state.entries[0]?.[1]).toEqual({ value: 2, validity: 'valid', source: 'player' });
    expect(state.activeSession?.state.notes[0]?.[1]).toEqual([]);
    expect(getRemainingDigitCounts(state.activeSession!.state)[1]!.remaining).toBe(beforeRemaining2 - 1);
    expect(state.selectedDigit).toBeNull();

    useGameStore.getState().tapCell({ row: 1, column: 3 });
    useGameStore.getState().tapDigit(2);
    state = useGameStore.getState();
    expect(state.activeSession?.state.entries[1]?.[3]).toEqual({ value: 2, validity: 'valid', source: 'player' });
    expect(state.activeSession?.state.notes[1]?.[3]).toEqual([]);
    expect(state.activeSession?.state.notes[1]?.[2]).toEqual([]);
    expect(getRemainingDigitCounts(state.activeSession!.state)[1]!.remaining).toBe(beforeRemaining2 - 2);
    expect(state.selectedDigit).toBeNull();
  });

  it('replaces invalid cells with valid or different invalid digits and avoids pushing undo on same-digit tap in Cell First (CF-10, CF-11, CF-12)', () => {
    const partialPuzzle: SudokuPuzzle = {
      id: 'cf-replace-4x4',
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
    // Score starts at 0 with floor 0.
    expect(useGameStore.getState().activeSession?.state.score).toBe(0);

    // Enter invalid 3 at (0,1).
    useGameStore.getState().tapCell({ row: 0, column: 1 });
    useGameStore.getState().tapDigit(3);
    const undoDepthAfterFirst = useGameStore.getState().activeSession!.undoStack.length;

    // CF-10: tapping same invalid digit 3 does not push an undo frame or charge mistake/score.
    useGameStore.getState().tapDigit(3);
    expect(useGameStore.getState().activeSession?.undoStack.length).toBe(undoDepthAfterFirst);
    expect(useGameStore.getState().activeSession?.state.mistakes).toBe(1);
    expect(useGameStore.getState().activeSession?.state.score).toBe(0);

    // CF-12: tapping a different invalid digit 4 replaces value, charges +1 mistake (score stays floored at 0), emits conflict.
    const conflictIdBefore = useGameStore.getState().activeSession?.lastConflict?.id ?? 0;
    useGameStore.getState().tapDigit(4);
    expect(useGameStore.getState().activeSession?.state.entries[0]?.[1]).toEqual({
      value: 4,
      validity: 'invalid',
      source: 'player',
    });
    expect(useGameStore.getState().activeSession?.state.mistakes).toBe(2);
    expect(useGameStore.getState().activeSession?.state.score).toBe(0);
    expect(useGameStore.getState().activeSession?.lastConflict?.id).toBe(conflictIdBefore + 1);

    // CF-11: tapping valid digit 2 replaces invalid 4 without refunding mistakes and keeps selectedDigit null.
    const mistakesBeforeValid = useGameStore.getState().activeSession!.state.mistakes;
    useGameStore.getState().tapDigit(2);
    const state = useGameStore.getState();
    expect(state.activeSession?.state.entries[0]?.[1]).toEqual({ value: 2, validity: 'valid', source: 'player' });
    expect(state.activeSession?.state.mistakes).toBe(mistakesBeforeValid);
    expect(state.selectedDigit).toBeNull();
  });

  it('handles Cell First Pencil mode ignore, removal, conflict rejection, and atomic invalid-to-note undo (CFP-02, CFP-04, CFP-05, CFP-06, CFP-07)', () => {
    const partialPuzzle: SudokuPuzzle = {
      id: 'cfp-notes-4x4',
      geometry: geometry4,
      difficulty: 'beginner',
      givens: [
        [1, null, 3, 4],
        [3, 4, null, null],
        [2, 1, 4, null],
        [4, 3, 2, 1],
      ],
    };
    useGameStore.setState({ activeSession: createGameSession(partialPuzzle), selectedDigit: null });
    useGameStore.getState().togglePencil();

    // CFP-02: valid filled cell selected -> silently ignored.
    useGameStore.getState().tapCell({ row: 0, column: 0 });
    useGameStore.getState().tapDigit(2);
    expect(useGameStore.getState().activeSession?.state.notes[0]?.[0]).toEqual([]);
    expect(useGameStore.getState().inputTooltip).toBeNull();

    // CFP-04: adding then removing an existing note is always allowed.
    useGameStore.getState().tapCell({ row: 0, column: 1 });
    useGameStore.getState().tapDigit(2);
    expect(useGameStore.getState().activeSession?.state.notes[0]?.[1]).toEqual([2]);
    useGameStore.getState().tapDigit(2);
    expect(useGameStore.getState().activeSession?.state.notes[0]?.[1]).toEqual([]);

    // CFP-05: conflicting peer note (3 duplicates given 3 in row 0) on empty cell rejected with no mistake/undo.
    const undoBeforeConflict = useGameStore.getState().activeSession!.undoStack.length;
    const conflictIdBefore = useGameStore.getState().activeSession?.lastConflict?.id ?? 0;
    useGameStore.getState().tapDigit(3);
    expect(useGameStore.getState().activeSession?.state.notes[0]?.[1]).toEqual([]);
    expect(useGameStore.getState().activeSession?.state.mistakes).toBe(0);
    expect(useGameStore.getState().activeSession?.undoStack.length).toBe(undoBeforeConflict);
    expect(useGameStore.getState().activeSession?.lastConflict?.id).toBe(conflictIdBefore + 1);

    // Put invalid 2 at (1,2), turn Pencil back ON.
    useGameStore.getState().togglePencil();
    useGameStore.getState().tapCell({ row: 1, column: 2 });
    useGameStore.getState().tapDigit(2);
    expect(useGameStore.getState().activeSession?.state.entries[1]?.[2]?.validity).toBe('invalid');
    useGameStore.getState().togglePencil();

    // CFP-06: conflicting note 3 leaves invalid 2 untouched, no extra mistake, no new undo frame.
    const undoWithInvalid = useGameStore.getState().activeSession!.undoStack.length;
    const mistakesWithInvalid = useGameStore.getState().activeSession!.state.mistakes;
    useGameStore.getState().tapDigit(3);
    expect(useGameStore.getState().activeSession?.state.entries[1]?.[2]).toEqual({
      value: 2,
      validity: 'invalid',
      source: 'player',
    });
    expect(useGameStore.getState().activeSession?.state.notes[1]?.[2]).toEqual([]);
    expect(useGameStore.getState().activeSession?.state.mistakes).toBe(mistakesWithInvalid);
    expect(useGameStore.getState().activeSession?.undoStack.length).toBe(undoWithInvalid);

    // CFP-07: conflict-free note 1 clears invalid 2 and adds note 1 in ONE undo step.
    useGameStore.getState().tapDigit(1);
    expect(useGameStore.getState().activeSession?.state.entries[1]?.[2]).toBeNull();
    expect(useGameStore.getState().activeSession?.state.notes[1]?.[2]).toEqual([1]);
    expect(useGameStore.getState().activeSession?.undoStack.length).toBe(undoWithInvalid + 1);
    expect(useGameStore.getState().activeSession?.state.mistakes).toBe(mistakesWithInvalid);

    useGameStore.getState().undo();
    expect(useGameStore.getState().activeSession?.state.entries[1]?.[2]).toEqual({
      value: 2,
      validity: 'invalid',
      source: 'player',
    });
    expect(useGameStore.getState().activeSession?.state.notes[1]?.[2]).toEqual([]);
  });

  it('covers Digit First empty selection, invalid-to-final replacement, and Pencil note conflict/undo edge cases (DF-03, DF-12, DFP-03, DFP-04, DFP-05, DFP-06, DFP-07)', () => {
    const partialPuzzle: SudokuPuzzle = {
      id: 'df-edge-4x4',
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

    // DF-03: selectedDigit=null, tap empty cell -> selects cell, keeps selectedDigit=null.
    useGameStore.getState().tapCell({ row: 0, column: 1 });
    expect(useGameStore.getState().activeSession?.state.selectedCell).toEqual({ row: 0, column: 1 });
    expect(useGameStore.getState().selectedDigit).toBeNull();

    // DFP-03, DFP-04, DFP-05, DFP-06, DFP-07 in Digit First + Pencil ON.
    useGameStore.getState().togglePencil();
    useGameStore.getState().tapDigit(2);
    useGameStore.getState().tapCell({ row: 0, column: 1 }); // add note 2
    expect(useGameStore.getState().activeSession?.state.notes[0]?.[1]).toEqual([2]);
    useGameStore.getState().tapCell({ row: 0, column: 1 }); // DFP-03: remove note 2
    expect(useGameStore.getState().activeSession?.state.notes[0]?.[1]).toEqual([]);
    expect(useGameStore.getState().selectedDigit).toBe(2);

    // DFP-04: digit 1 (remaining = 1) conflicts with given 1 at (0,0) when tapped on empty (0,1).
    // Leaves selectedCell null, no note, no mistake, no undo step, keeps selectedDigit=1.
    useGameStore.getState().tapDigit(1);
    expect(useGameStore.getState().activeSession?.state.selectedCell).toBeNull();
    const undoBeforeDfp04 = useGameStore.getState().activeSession!.undoStack.length;
    useGameStore.getState().tapCell({ row: 0, column: 1 });
    expect(useGameStore.getState().activeSession?.state.notes[0]?.[1]).toEqual([]);
    expect(useGameStore.getState().activeSession?.state.selectedCell).toBeNull();
    expect(useGameStore.getState().activeSession?.state.mistakes).toBe(0);
    expect(useGameStore.getState().activeSession?.undoStack.length).toBe(undoBeforeDfp04);
    expect(useGameStore.getState().selectedDigit).toBe(1);

    // Put invalid 2 at (1,2), switch back to Pencil ON.
    useGameStore.getState().togglePencil();
    useGameStore.getState().tapDigit(2);
    useGameStore.getState().tapCell({ row: 1, column: 2 });
    useGameStore.getState().togglePencil();

    // DFP-05: conflicting note 2 on invalid (1,2) (conflicts with given 2 at (3,2)) keeps invalid 2,
    // leaves selectedCell null, no mistake/undo, keeps selectedDigit=2.
    useGameStore.getState().tapDigit(2);
    const undoBeforeDfp05 = useGameStore.getState().activeSession!.undoStack.length;
    const mistakesBeforeDfp05 = useGameStore.getState().activeSession!.state.mistakes;
    useGameStore.getState().tapCell({ row: 1, column: 2 });
    expect(useGameStore.getState().activeSession?.state.entries[1]?.[2]?.validity).toBe('invalid');
    expect(useGameStore.getState().activeSession?.state.selectedCell).toBeNull();
    expect(useGameStore.getState().activeSession?.state.mistakes).toBe(mistakesBeforeDfp05);
    expect(useGameStore.getState().activeSession?.undoStack.length).toBe(undoBeforeDfp05);
    expect(useGameStore.getState().selectedDigit).toBe(2);

    // DFP-06: conflict-free note 1 on invalid (1,2) clears invalid and adds note in ONE undo step, selects (1,2).
    useGameStore.getState().tapDigit(1);
    useGameStore.getState().tapCell({ row: 1, column: 2 });
    expect(useGameStore.getState().activeSession?.state.entries[1]?.[2]).toBeNull();
    expect(useGameStore.getState().activeSession?.state.notes[1]?.[2]).toEqual([1]);
    expect(useGameStore.getState().activeSession?.state.selectedCell).toEqual({ row: 1, column: 2 });
    expect(useGameStore.getState().selectedDigit).toBe(1);
    useGameStore.getState().undo();
    expect(useGameStore.getState().activeSession?.state.entries[1]?.[2]?.validity).toBe('invalid');
    expect(useGameStore.getState().activeSession?.state.notes[1]?.[2]).toEqual([]);

    // DFP-07: tapping completed valid clue 3 at (0,2) selects cell and clears selectedDigit to null.
    useGameStore.getState().tapCell({ row: 0, column: 2 });
    expect(useGameStore.getState().activeSession?.state.selectedCell).toEqual({ row: 0, column: 2 });
    expect(useGameStore.getState().selectedDigit).toBeNull();

    // DF-12 (last occurrence): fill (0,1) with valid 2, then replace invalid 2 at (1,2) with last valid 1 -> clears selectedDigit.
    useGameStore.getState().togglePencil();
    useGameStore.getState().tapDigit(2);
    useGameStore.getState().tapCell({ row: 0, column: 1 });
    useGameStore.getState().tapDigit(1);
    useGameStore.getState().tapCell({ row: 1, column: 2 });
    expect(useGameStore.getState().activeSession?.state.entries[1]?.[2]).toEqual({
      value: 1,
      validity: 'valid',
      source: 'player',
    });
    expect(useGameStore.getState().selectedDigit).toBeNull();
  });

  it('covers Erase rules for valid, invalid, notes, givens, Cell First non-fallback, and Digit First board-order fallback (ER-01..ER-08)', () => {
    const partialPuzzle: SudokuPuzzle = {
      id: 'erase-rules-4x4',
      geometry: geometry4,
      difficulty: 'beginner',
      givens: [
        [1, null, 3, 4],
        [3, 4, null, null],
        [2, 1, 4, null],
        [4, 3, 2, 1],
      ],
    };
    useGameStore.setState({ activeSession: createGameSession(partialPuzzle), selectedDigit: null });

    // ER-01: valid player entry erased increments remaining and undo restores it.
    const initialRemaining2 = getRemainingDigitCounts(useGameStore.getState().activeSession!.state)[1]!.remaining;
    useGameStore.getState().tapCell({ row: 0, column: 1 });
    useGameStore.getState().tapDigit(2);
    expect(getRemainingDigitCounts(useGameStore.getState().activeSession!.state)[1]!.remaining).toBe(
      initialRemaining2 - 1,
    );
    useGameStore.getState().eraseSelected();
    expect(useGameStore.getState().activeSession?.state.entries[0]?.[1]).toBeNull();
    expect(getRemainingDigitCounts(useGameStore.getState().activeSession!.state)[1]!.remaining).toBe(initialRemaining2);
    useGameStore.getState().undo();
    expect(useGameStore.getState().activeSession?.state.entries[0]?.[1]?.value).toBe(2);

    // ER-03: manual notes erased and restored by undo.
    useGameStore.getState().togglePencil();
    useGameStore.getState().tapCell({ row: 1, column: 2 });
    useGameStore.getState().tapDigit(1);
    useGameStore.getState().togglePencil();
    useGameStore.getState().eraseSelected();
    expect(useGameStore.getState().activeSession?.state.notes[1]?.[2]).toEqual([]);
    useGameStore.getState().undo();
    expect(useGameStore.getState().activeSession?.state.notes[1]?.[2]).toEqual([1]);

    // ER-04: given cell cannot be erased.
    useGameStore.getState().tapCell({ row: 0, column: 0 });
    useGameStore.getState().eraseSelected();
    expect(useGameStore.getState().activeSession?.state.puzzle.givens[0]?.[0]).toBe(1);

    // ER-02 & ER-05: invalid entry erased without refunding mistakes/score; Cell First has NO fallback when empty cell selected.
    useGameStore.getState().tapCell({ row: 1, column: 2 });
    useGameStore.getState().tapDigit(2); // invalid
    const mistakesAfter = useGameStore.getState().activeSession!.state.mistakes;
    const scoreAfter = useGameStore.getState().activeSession!.state.score;
    useGameStore.getState().tapCell({ row: 1, column: 3 }); // empty, no notes
    useGameStore.getState().eraseSelected(); // ER-05: no-op in Cell First
    expect(useGameStore.getState().activeSession?.state.entries[1]?.[2]?.validity).toBe('invalid');
    useGameStore.getState().tapCell({ row: 1, column: 2 });
    useGameStore.getState().eraseSelected(); // ER-02
    expect(useGameStore.getState().activeSession?.state.entries[1]?.[2]).toBeNull();
    expect(useGameStore.getState().activeSession?.state.mistakes).toBe(mistakesAfter);
    expect(useGameStore.getState().activeSession?.state.score).toBe(scoreAfter);
    useGameStore.getState().undo();
    expect(useGameStore.getState().activeSession?.state.entries[1]?.[2]?.validity).toBe('invalid');

    // ER-06/ER-08: Digit First with empty undoStack falls back to bottom-rightmost invalid cell and selects it.
    useGameStore.getState().setInputMode('digit-first');
    useGameStore.getState().tapDigit(2);
    useGameStore.getState().tapCell({ row: 1, column: 3 }); // valid 2
    // Clear valid 2 at (0,1) (restored during ER-01) so we can enter invalid 1 at (0,1).
    useGameStore.getState().tapCell({ row: 0, column: 1 });
    useGameStore.getState().eraseSelected();
    useGameStore.getState().tapDigit(1);
    useGameStore.getState().tapCell({ row: 0, column: 1 }); // invalid 1 (above/left of invalid (1,2))
    const currentSession = useGameStore.getState().activeSession!;
    useGameStore.setState({
      activeSession: { ...currentSession, undoStack: [], state: { ...currentSession.state, selectedCell: null } },
      selectedDigit: null,
    });
    useGameStore.getState().eraseSelected();
    expect(useGameStore.getState().activeSession?.state.entries[1]?.[2]).toBeNull();
    expect(useGameStore.getState().activeSession?.state.selectedCell).toEqual({ row: 1, column: 2 });
    expect(useGameStore.getState().activeSession?.state.entries[0]?.[1]?.validity).toBe('invalid');
  });

  it('clears selectedDigit and tooltip when switching modes and handles winning moves in both modes (EC-01, EC-03)', () => {
    // EC-01: tooltip & selectedDigit clear on switching from Digit First to Cell First.
    useGameStore.getState().setInputMode('digit-first');
    useGameStore.getState().tapDigit(2);
    expect(useGameStore.getState().selectedDigit).toBe(2);
    useGameStore.getState().setInputMode('cell-first');
    expect(useGameStore.getState().selectedDigit).toBeNull();
    expect(useGameStore.getState().inputTooltip).toBeNull();

    // EC-03 (Cell First): finish last blank cell -> status becomes 'won', selectedDigit null.
    const oneBlankPuzzle: SudokuPuzzle = {
      id: 'win-cf-4x4',
      geometry: geometry4,
      difficulty: 'beginner',
      givens: [
        [1, null, 3, 4],
        [3, 4, 1, 2],
        [2, 1, 4, 3],
        [4, 3, 2, 1],
      ],
    };
    useGameStore.setState({ activeSession: createGameSession(oneBlankPuzzle), selectedDigit: null });
    useGameStore.getState().tapCell({ row: 0, column: 1 });
    useGameStore.getState().tapDigit(2);
    expect(useGameStore.getState().activeSession?.state.completion.status).toBe('won');
    expect(useGameStore.getState().selectedDigit).toBeNull();

    // EC-03 (Digit First): finish last blank cell -> status becomes 'won', selectedDigit clears to null.
    useGameStore.setState({
      activeSession: createGameSession({ ...oneBlankPuzzle, id: 'win-df-4x4' }),
      selectedDigit: null,
    });
    useGameStore.getState().setInputMode('digit-first');
    useGameStore.getState().tapDigit(2);
    useGameStore.getState().tapCell({ row: 0, column: 1 });
    expect(useGameStore.getState().activeSession?.state.completion.status).toBe('won');
    expect(useGameStore.getState().selectedDigit).toBeNull();
  });

  it('recomputes autoNotesGrid when undoing or erasing a valid entry while keeping manual auto-note toggles on non-valid undo (SUDOKU-035)', () => {
    const partialPuzzle: SudokuPuzzle = {
      id: 'auto-notes-undo-erase-4x4',
      geometry: geometry4,
      difficulty: 'beginner',
      givens: [
        [1, null, 3, null],
        [3, 4, null, null],
        [2, 1, 4, null],
        [4, 3, null, null],
      ],
    };
    useGameStore.setState({ activeSession: createGameSession(partialPuzzle), selectedDigit: null });

    // Enable Auto Notes: (1,3) has [1,2], (1,2) has [1,2], (0,3) has [2,4].
    useGameStore.getState().autoNotes();
    expect(useGameStore.getState().autoNotesGrid?.[1]?.[3]).toEqual([1, 2]);
    expect(useGameStore.getState().autoNotesGrid?.[1]?.[2]).toEqual([1, 2]);
    expect(useGameStore.getState().autoNotesGrid?.[0]?.[3]).toEqual([2, 4]);

    // Place valid 2 at (1,3) -> removes 2 from (1,3) and peers (1,2) and (0,3).
    useGameStore.getState().tapCell({ row: 1, column: 3 });
    useGameStore.getState().tapDigit(2);
    expect(useGameStore.getState().autoNotesGrid?.[1]?.[3]).toEqual([]);
    expect(useGameStore.getState().autoNotesGrid?.[1]?.[2]).toEqual([1]);
    expect(useGameStore.getState().autoNotesGrid?.[0]?.[3]).toEqual([4]);

    // Undo restores valid candidates on (1,3) and peers (1,2) and (0,3).
    useGameStore.getState().undo();
    expect(useGameStore.getState().autoNotesGrid?.[1]?.[3]).toEqual([1, 2]);
    expect(useGameStore.getState().autoNotesGrid?.[1]?.[2]).toEqual([1, 2]);
    expect(useGameStore.getState().autoNotesGrid?.[0]?.[3]).toEqual([2, 4]);

    // Re-place valid 2 at (1,3), then erase it -> candidates restored on (1,3) and peers.
    useGameStore.getState().tapCell({ row: 1, column: 3 });
    useGameStore.getState().tapDigit(2);
    expect(useGameStore.getState().autoNotesGrid?.[1]?.[2]).toEqual([1]);
    useGameStore.getState().eraseSelected();
    expect(useGameStore.getState().autoNotesGrid?.[1]?.[3]).toEqual([1, 2]);
    expect(useGameStore.getState().autoNotesGrid?.[1]?.[2]).toEqual([1, 2]);
    expect(useGameStore.getState().autoNotesGrid?.[0]?.[3]).toEqual([2, 4]);

    // Manually hide candidate 4 at (0,3), then enter & undo an invalid entry at (3,2):
    // because no valid entry changed, the manual Auto Notes edit at (0,3) is preserved.
    useGameStore.getState().togglePencil();
    useGameStore.getState().tapCell({ row: 0, column: 3 });
    useGameStore.getState().tapDigit(4);
    expect(useGameStore.getState().autoNotesGrid?.[0]?.[3]).toEqual([2]);
    useGameStore.getState().togglePencil();

    useGameStore.getState().tapCell({ row: 3, column: 2 });
    useGameStore.getState().tapDigit(4); // invalid duplicate
    useGameStore.getState().undo();
    expect(useGameStore.getState().autoNotesGrid?.[0]?.[3]).toEqual([2]);
  });
});
