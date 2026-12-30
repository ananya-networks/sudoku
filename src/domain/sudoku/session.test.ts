import * as engine from './engine';
import {
  canEraseAction,
  canEraseSelectedCell,
  CELL_SCORE,
  clearAutoNotesForCell,
  createGameSession,
  DEFAULT_MISTAKE_LIMIT,
  eraseCell,
  findInvalidEntryCell,
  findLastInvalidEntryCell,
  enterValue,
  finishAutoComplete,
  getAutoNotesGrid,
  getCellScore,
  getPerfectWinBonus,
  getSessionAccuracy,
  getSessionProgressPercent,
  getStreakWindowSeconds,
  MAX_UNDO_STEPS,
  PERFECT_WIN_BONUS,
  selectCell,
  setMistakeLimit,
  startAutoComplete,
  STREAK_WINDOW_SECONDS,
  syncAutoNotesAfterValidEntry,
  toggleAutoNote,
  togglePencilNote,
  undoLastAction,
  useSmartHint,
} from './session';
import type { GridGeometry, SudokuBoard, SudokuPuzzle } from './types';

const geometry4: GridGeometry = { size: 4, box: { rows: 2, columns: 2 } };
const twoBlankPuzzle: SudokuPuzzle = {
  id: 'two-blank-4x4',
  geometry: geometry4,
  givens: [
    [1, null, 3, 4],
    [3, 4, 1, null],
    [2, 1, 4, 3],
    [4, 3, 2, 1],
  ],
  difficulty: 'easy',
};

describe('game session transitions', () => {
  it('scores entries from 0, records mistakes, and undoes the mistake without mutating the puzzle', () => {
    const session = createGameSession(twoBlankPuzzle);
    expect(session.state.score).toBe(0);

    // First valid cell on easy (+100) lets us verify -10 penalty and undo restore.
    const valid = enterValue(session, { row: 1, column: 3 }, 2, 99);
    expect(valid.state.score).toBe(CELL_SCORE.easy);

    const mistaken = enterValue(valid, { row: 0, column: 1 }, 4, 100);
    expect(mistaken.state.entries[0]?.[1]).toEqual({
      value: 4,
      validity: 'invalid',
      source: 'player',
    });
    expect(mistaken.state.mistakes).toBe(1);
    expect(mistaken.state.score).toBe(CELL_SCORE.easy - 10);

    const undone = undoLastAction(mistaken);
    expect(undone.state.entries[0]?.[1]).toBeNull();
    expect(undone.state.mistakes).toBe(0);
    // Score is not stored in UndoFrame, so -10 penalty is not refunded on undo.
    expect(undone.state.score).toBe(CELL_SCORE.easy - 10);
    expect(undone.lastConflict).toBeNull();
    expect(undone.lastScoreFeedback).toBeNull();
    expect(twoBlankPuzzle.givens[0]?.[1]).toBeNull();
  });

  it('records duplicate peer conflicts vs cell-only invalid metadata and clears on valid move', () => {
    const session = createGameSession(twoBlankPuzzle);
    const duplicate = enterValue(session, { row: 0, column: 1 }, 4, 100);
    expect(duplicate.lastConflict).toEqual({
      id: 1,
      kind: 'duplicate-conflict',
      enteredCell: { row: 0, column: 1 },
      animatedCells: [
        { row: 0, column: 1 },
        { row: 0, column: 3 },
        { row: 1, column: 1 },
      ],
    });

    const repeatDuplicate = enterValue(duplicate, { row: 0, column: 1 }, 3, 101);
    expect(repeatDuplicate.lastConflict).toEqual({
      id: 2,
      kind: 'duplicate-conflict',
      enteredCell: { row: 0, column: 1 },
      animatedCells: [
        { row: 0, column: 1 },
        { row: 0, column: 2 },
        { row: 1, column: 0 },
        { row: 3, column: 1 },
      ],
    });

    const cellOnlyPuzzle: SudokuPuzzle = {
      id: 'cell-only-4x4',
      geometry: geometry4,
      givens: [
        [null, null, 3, 4],
        [null, null, 1, 2],
        [null, 1, 4, 3],
        [4, 3, 2, 1],
      ],
      difficulty: 'easy',
    };
    const cellOnlyInvalid = enterValue(createGameSession(cellOnlyPuzzle), { row: 0, column: 0 }, 2, 102);
    expect(cellOnlyInvalid.lastConflict).toEqual({
      id: 1,
      kind: 'cell-invalid',
      enteredCell: { row: 0, column: 0 },
      animatedCells: [{ row: 0, column: 0 }],
    });

    const validEntry = enterValue(duplicate, { row: 0, column: 1 }, 2, 103);
    expect(validEntry.lastConflict).toBeNull();
  });

  it('ends the attempt at the default five-mistake limit and supports disabling/re-enabling the override', () => {
    let defaultSession = createGameSession(twoBlankPuzzle);
    expect(defaultSession.state.mistakeLimit).toBe(DEFAULT_MISTAKE_LIMIT);

    for (let attempt = 0; attempt < 5; attempt += 1) {
      defaultSession = enterValue(defaultSession, { row: 0, column: 1 }, 4, 1000 + attempt);
    }
    expect(defaultSession.state.mistakes).toBe(5);
    expect(defaultSession.state.completion).toEqual({
      status: 'lost',
      completedAt: 1004,
      reason: 'mistake-limit',
    });

    let activeSession = createGameSession(twoBlankPuzzle);
    for (let attempt = 0; attempt < 4; attempt += 1) {
      activeSession = enterValue(activeSession, { row: 0, column: 1 }, 4, 2000 + attempt);
    }
    const unlimitedSession = setMistakeLimit(activeSession, null);
    expect(unlimitedSession.state.mistakeLimit).toBeNull();

    const sixMistakes = enterValue(
      enterValue(unlimitedSession, { row: 0, column: 1 }, 4, 2010),
      { row: 0, column: 1 },
      4,
      2011,
    );
    expect(sixMistakes.state.mistakes).toBe(6);
    expect(sixMistakes.state.completion.status).toBe('in-progress');

    const reEnabledLost = setMistakeLimit(sixMistakes, DEFAULT_MISTAKE_LIMIT, 2020);
    expect(reEnabledLost.state.mistakeLimit).toBe(5);
    expect(reEnabledLost.state.completion).toEqual({
      status: 'lost',
      completedAt: 2020,
      reason: 'mistake-limit',
    });
  });

  it('ends the attempt at the configured mistake limit', () => {
    const session = createGameSession(twoBlankPuzzle, { mistakeLimit: 1 });
    const lost = enterValue(session, { row: 0, column: 1 }, 4, 1234);

    expect(lost.state.completion).toEqual({
      status: 'lost',
      completedAt: 1234,
      reason: 'mistake-limit',
    });
    expect(enterValue(lost, { row: 0, column: 1 }, 2)).toBe(lost);
  });

  it('keeps the score floor at 0 after repeated mistakes', () => {
    let session = createGameSession(twoBlankPuzzle, { mistakeLimit: null });
    for (let attempt = 0; attempt < 20; attempt += 1) {
      session = enterValue(session, { row: 0, column: 1 }, 4, 200 + attempt);
    }

    expect(session.state.score).toBe(0);
    expect(session.state.mistakes).toBe(20);
  });

  it('clears notes on entry and removes a valid digit from peer notes', () => {
    let session = createGameSession(twoBlankPuzzle);
    session = togglePencilNote(session, { row: 0, column: 2 }, 2);
    session = togglePencilNote(session, { row: 1, column: 3 }, 2);
    session = enterValue(session, { row: 0, column: 1 }, 2, 200);

    expect(session.state.notes[0]?.[2]).toEqual([]);
    expect(session.state.notes[1]?.[3]).toEqual([2]);
    expect(session.state.entries[0]?.[1]?.validity).toBe('valid');
  });

  it('erases an editable cell and its notes, with undo restoring the notes', () => {
    const withNote = togglePencilNote(createGameSession(twoBlankPuzzle), { row: 0, column: 1 }, 2);
    expect(canEraseSelectedCell(withNote.state)).toBe(false); // no selectedCell yet

    const selectedGiven = { ...withNote.state, selectedCell: { row: 0, column: 0 } };
    expect(canEraseSelectedCell(selectedGiven)).toBe(false);

    const selectedEmptyWithoutNotes = { ...withNote.state, selectedCell: { row: 1, column: 3 } };
    expect(canEraseSelectedCell(selectedEmptyWithoutNotes)).toBe(false);

    const selectedWithNote = { ...withNote.state, selectedCell: { row: 0, column: 1 } };
    expect(canEraseSelectedCell(selectedWithNote)).toBe(true);

    const erased = eraseCell(withNote, { row: 0, column: 1 });

    expect(erased.state.entries[0]?.[1]).toBeNull();
    expect(erased.state.notes[0]?.[1]).toEqual([]);
    expect(canEraseSelectedCell(erased.state)).toBe(false);
    expect(undoLastAction(erased).state.notes[0]?.[1]).toEqual([2]);
  });

  it('does not refund a Smart Hint when the action is undone', () => {
    const session = createGameSession(twoBlankPuzzle, { availableHints: 1 });
    const hinted = useSmartHint(session, { row: 0, column: 1 }, 300);
    expect(hinted.hint).toEqual({
      cell: { row: 0, column: 1 },
      digit: 2,
      explanation: 'This value fits the row, column, and box and preserves a valid completion.',
    });
    expect(hinted.session.availableHints).toBe(0);
    expect(hinted.session.state.hintsUsed).toBe(1);

    const undone = undoLastAction(hinted.session);
    expect(undone.state.entries[0]?.[1]).toBeNull();
    expect(undone.state.hintsUsed).toBe(1);
    expect(undone.availableHints).toBe(0);
  });

  it('auto-picks a solvable empty cell when no editable cell is selected', () => {
    const session = createGameSession(twoBlankPuzzle, { availableHints: 2 });

    const fromNoSelection = useSmartHint(session, null, 310);
    expect(fromNoSelection.hint?.cell).toEqual({ row: 0, column: 1 });
    expect(fromNoSelection.hint?.digit).toBe(2);
    expect(fromNoSelection.session.state.selectedCell).toEqual({ row: 0, column: 1 });
    expect(fromNoSelection.session.availableHints).toBe(1);

    const fromGivenSelection = useSmartHint(fromNoSelection.session, { row: 0, column: 0 }, 320);
    expect(fromGivenSelection.hint?.cell).toEqual({ row: 1, column: 3 });
    expect(fromGivenSelection.hint?.digit).toBe(2);
    expect(fromGivenSelection.session.state.completion.status).toBe('won');
  });

  it('runs Auto Complete at 95% correct editable cells and prevents undo while running', () => {
    const geometry: GridGeometry = { size: 6, box: { rows: 2, columns: 3 } };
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
    const puzzle: SudokuPuzzle = {
      id: 'nineteen-of-twenty-correct',
      geometry,
      givens,
      difficulty: 'medium',
    };
    let session = createGameSession(puzzle);
    let editableCells = 0;

    for (let row = 0; row < 6; row += 1) {
      for (let column = 0; column < 6; column += 1) {
        if (givens[row]?.[column] === null) {
          if (editableCells < 19) {
            const value = solution[row]?.[column];
            if (value !== undefined && value !== null) {
              session = enterValue(session, { row, column }, value, 400);
            }
          }
          editableCells += 1;
        }
      }
    }

    const running = startAutoComplete(session);
    expect(running.state.autoComplete).toBe('running');
    expect(undoLastAction(running)).toBe(running);

    const completed = finishAutoComplete(running, 500);
    expect(completed.state.completion).toEqual({
      status: 'won',
      completedAt: 500,
      elapsedSeconds: 0,
    });
    expect(completed.state.entries[5]?.[5]).toEqual({
      value: 5,
      validity: 'valid',
      source: 'auto-complete',
    });
  });

  it('computes whole-percentage accuracy from valid entries and mistakes', () => {
    const accuracyPuzzle: SudokuPuzzle = {
      id: 'accuracy-4x4',
      geometry: geometry4,
      givens: [
        [1, null, 3, null],
        [3, 4, 1, 2],
        [2, 1, 4, null],
        [4, null, 2, 1],
      ],
      difficulty: 'beginner',
    };

    const initial = createGameSession(accuracyPuzzle);
    expect(getSessionAccuracy(initial.state)).toBe(100);

    // 1 mistake + 4 valid entries = 4 / 5 = 80%
    const withMistake = enterValue(initial, { row: 0, column: 1 }, 1, 100);
    let solved = enterValue(withMistake, { row: 0, column: 1 }, 2, 101);
    solved = enterValue(solved, { row: 0, column: 3 }, 4, 102);
    solved = enterValue(solved, { row: 2, column: 3 }, 3, 103);
    solved = enterValue(solved, { row: 3, column: 1 }, 3, 104);

    expect(solved.state.completion.status).toBe('won');
    expect(solved.state.mistakes).toBe(1);
    expect(getSessionAccuracy(solved.state)).toBe(80);
  });

  it('computes whole-percentage completion progress from valid entries only', () => {
    const progressPuzzle: SudokuPuzzle = {
      id: 'progress-4x4',
      geometry: geometry4,
      givens: [
        [1, null, 3, null],
        [3, 4, 1, 2],
        [2, 1, 4, null],
        [4, null, 2, 1],
      ],
      difficulty: 'beginner',
    };

    const initial = createGameSession(progressPuzzle);
    expect(getSessionProgressPercent(initial.state)).toBe(0);

    // Invalid entry does not increase completion progress.
    const withMistake = enterValue(initial, { row: 0, column: 1 }, 1, 100);
    expect(getSessionProgressPercent(withMistake.state)).toBe(0);

    // 1 of 4 editable cells validly filled = 25%.
    const withValid = enterValue(withMistake, { row: 0, column: 1 }, 2, 101);
    expect(getSessionProgressPercent(withValid.state)).toBe(25);
  });

  it('uses referenceSolution fast-path for matching valid entries and falls back for alternate solutions', () => {
    const referenceSolution: SudokuBoard = [
      [1, 2, 3, 4],
      [3, 4, 1, 2],
      [2, 1, 4, 3],
      [4, 3, 2, 1],
    ];
    const puzzleWithRef: SudokuPuzzle = {
      id: 'ref-fast-path-4x4',
      geometry: geometry4,
      difficulty: 'beginner',
      givens: [
        [null, null, 3, 4],
        [3, 4, 1, 2],
        [null, null, 4, 3],
        [4, 3, 2, 1],
      ],
      referenceSolution,
    };

    const completionSpy = jest.spyOn(engine, 'findCompatibleCompletion');
    try {
      // Entry matching referenceSolution skips backtracking completely.
      const afterRefMove = enterValue(createGameSession(puzzleWithRef), { row: 0, column: 0 }, 1, 100);
      expect(afterRefMove.state.entries[0]?.[0]?.validity).toBe('valid');
      expect(completionSpy).not.toHaveBeenCalled();

      // Alternate valid solution (swap 1 and 2 in rows 0 and 2) falls back and is still accepted.
      const afterAltMove = enterValue(createGameSession(puzzleWithRef), { row: 0, column: 0 }, 2, 101);
      expect(afterAltMove.state.entries[0]?.[0]?.validity).toBe('valid');
      expect(completionSpy).toHaveBeenCalledTimes(1);
    } finally {
      completionSpy.mockRestore();
    }
  });

  it('finds an invalid cell and allows erase fallback when enabled', () => {
    const initial = createGameSession(twoBlankPuzzle);
    expect(findInvalidEntryCell(initial.state)).toBeNull();
    expect(canEraseAction(initial.state, true)).toBe(false);

    const mistaken = enterValue(initial, { row: 0, column: 1 }, 4, 100);
    const deselected = selectCell(mistaken, null);
    expect(canEraseSelectedCell(deselected.state)).toBe(false);
    expect(findInvalidEntryCell(deselected.state)).toEqual({ row: 0, column: 1 });
    expect(canEraseAction(deselected.state, false)).toBe(false);
    expect(canEraseAction(deselected.state, true)).toBe(true);
  });

  it('protects valid player entries from being overwritten by enterValue', () => {
    const initial = createGameSession(twoBlankPuzzle);
    const validSession = enterValue(initial, { row: 0, column: 1 }, 2, 100);
    expect(validSession.state.entries[0]?.[1]).toEqual({ value: 2, validity: 'valid', source: 'player' });

    const attemptedOverwrite = enterValue(validSession, { row: 0, column: 1 }, 4, 101);
    expect(attemptedOverwrite).toBe(validSession);
    expect(attemptedOverwrite.state.entries[0]?.[1]).toEqual({ value: 2, validity: 'valid', source: 'player' });
    expect(attemptedOverwrite.state.mistakes).toBe(0);
  });

  it('retains only the last 10 actions in undoStack', () => {
    let session = createGameSession(twoBlankPuzzle);

    // Move 1: enter an invalid digit (which increases mistakes to 1).
    session = enterValue(session, { row: 0, column: 1 }, 4, 100);
    // Moves 2..11: erase and toggle notes repeatedly (10 additional undo frames -> 11 total actions).
    session = eraseCell(session, { row: 0, column: 1 });
    for (let step = 0; step < MAX_UNDO_STEPS - 1; step += 1) {
      session = togglePencilNote(session, { row: 0, column: 1 }, 2);
    }

    expect(session.undoStack).toHaveLength(MAX_UNDO_STEPS);
    expect(session.state.undoDepth).toBe(MAX_UNDO_STEPS);

    // Undoing 10 times stops at the state right before Move 2 (keeps Move 1's mistake), and an 11th undo is a no-op.
    for (let step = 0; step < MAX_UNDO_STEPS; step += 1) {
      session = undoLastAction(session);
    }
    expect(session.undoStack).toHaveLength(0);
    expect(session.state.undoDepth).toBe(0);
    expect(session.state.mistakes).toBe(1);
    expect(session.state.entries[0]?.[1]?.value).toBe(4);
    expect(undoLastAction(session)).toBe(session);
  });

  it('awards a strictly increasing per-mode Perfect Win bonus only when mistakes and hints are both zero', () => {
    const bonuses = (['beginner', 'easy', 'medium', 'hard', 'expert', 'extreme'] as const).map((mode) =>
      getPerfectWinBonus(mode),
    );
    expect(bonuses).toEqual([50, 100, 150, 200, 250, 300]);
    for (let index = 1; index < bonuses.length; index += 1) {
      expect(bonuses[index]!).toBeGreaterThan(bonuses[index - 1]!);
    }

    const singleBlankEasy: SudokuPuzzle = {
      id: 'perfect-bonus-easy',
      geometry: geometry4,
      difficulty: 'easy',
      givens: [
        [1, null, 3, 4],
        [3, 4, 1, 2],
        [2, 1, 4, 3],
        [4, 3, 2, 1],
      ],
    };

    // Perfect solve: easy cell score (100) + easy perfect bonus (100) = 200.
    const perfectWin = enterValue(createGameSession(singleBlankEasy), { row: 0, column: 1 }, 2, 100);
    expect(perfectWin.state.completion.status).toBe('won');
    expect(perfectWin.state.score).toBe(CELL_SCORE.easy + PERFECT_WIN_BONUS.easy);

    // Solving after a mistake (floor 0) loses the Perfect Win bonus: 0 + 100 = 100.
    let mistakeSession = enterValue(createGameSession(singleBlankEasy), { row: 0, column: 1 }, 4, 100);
    expect(mistakeSession.state.score).toBe(0);
    mistakeSession = enterValue(mistakeSession, { row: 0, column: 1 }, 2, 101);
    expect(mistakeSession.state.completion.status).toBe('won');
    expect(mistakeSession.state.score).toBe(CELL_SCORE.easy);

    // Winning via Smart Hint awards +0 cell points and disqualifies the Perfect Win bonus: score remains 0.
    const hintSession = createGameSession(singleBlankEasy, { availableHints: 1 });
    const hintedWin = useSmartHint(hintSession, { row: 0, column: 1 }, 100).session;
    expect(hintedWin.state.completion.status).toBe('won');
    expect(hintedWin.state.hintsUsed).toBe(1);
    expect(hintedWin.state.score).toBe(0);

    // Auto Complete with 0 mistakes and 0 hints awards the mode's Perfect Win bonus.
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
    let acSession = createGameSession({
      id: 'perfect-auto-complete-hard',
      geometry: { size: 6, box: { rows: 2, columns: 3 } },
      givens,
      difficulty: 'hard',
    });
    let filled = 0;
    for (let row = 0; row < 6; row += 1) {
      for (let column = 0; column < 6; column += 1) {
        if (givens[row]?.[column] === null) {
          if (filled < 19) {
            acSession = {
              ...acSession,
              state: { ...acSession.state, elapsedSeconds: filled * 91 },
            };
            acSession = enterValue(acSession, { row, column }, solution[row]![column]!, 200);
          }
          filled += 1;
        }
      }
    }
    const acWin = finishAutoComplete(startAutoComplete(acSession), 300);
    expect(acWin.state.completion.status).toBe('won');
    // 19 player cells + 1 auto-completed cell on hard (200 each) + hard perfect bonus (200).
    expect(acWin.state.score).toBe(20 * CELL_SCORE.hard + PERFECT_WIN_BONUS.hard);
    // Auto Complete leaves streakCount and lastCorrectElapsedSeconds unchanged.
    expect(acWin.state.streakCount).toBe(1);
    expect(acWin.state.lastCorrectElapsedSeconds).toBe(18 * 91);
  });

  it('uses scoring-streak.md per-cell scores and difficulty-scaled streak windows while leaving streak unchanged on Undo, Erase, Smart Hint, and Auto Complete', () => {
    expect(CELL_SCORE).toEqual({
      beginner: 50,
      easy: 100,
      medium: 150,
      hard: 200,
      expert: 250,
      extreme: 300,
    });
    expect(getCellScore('beginner')).toBe(50);
    expect(getCellScore('hard')).toBe(200);
    expect(getCellScore('extreme')).toBe(300);
    expect(STREAK_WINDOW_SECONDS).toEqual({
      beginner: 15,
      easy: 30,
      medium: 60,
      hard: 90,
      expert: 120,
      extreme: 180,
    });
    expect(getStreakWindowSeconds('medium')).toBe(60);
    expect(getStreakWindowSeconds('hard')).toBe(90);
    expect(getStreakWindowSeconds('extreme')).toBe(180);

    const geometry6: GridGeometry = { size: 6, box: { rows: 2, columns: 3 } };
    const solution: SudokuBoard = [
      [1, 2, 3, 4, 5, 6],
      [4, 5, 6, 1, 2, 3],
      [2, 3, 4, 5, 6, 1],
      [5, 6, 1, 2, 3, 4],
      [3, 4, 5, 6, 1, 2],
      [6, 1, 2, 3, 4, 5],
    ];
    // Leave row 0, row 1, and (2, 0..3) blank (16 blanks) -> hard starts at 0, +200 per newly credited valid cell.
    const givens: SudokuBoard = solution.map((row, rowIndex) =>
      row.map((value, columnIndex) => (rowIndex < 2 || (rowIndex === 2 && columnIndex < 4) ? null : value)),
    );
    const puzzle: SudokuPuzzle = {
      id: 'streak-combo-6x6',
      geometry: geometry6,
      givens,
      difficulty: 'hard',
    };

    const advanceTime = (session: ReturnType<typeof createGameSession>, elapsedSeconds: number) => ({
      ...session,
      state: { ...session.state, elapsedSeconds },
    });

    let session = createGameSession(puzzle, { availableHints: 2 });
    expect(session.state.streakCount).toBe(0);
    expect(session.state.lastCorrectElapsedSeconds).toBeNull();
    expect(session.state.score).toBe(0);

    // Move 1 at 0s -> streak 1, +200 cell + 0 combo = 200
    session = enterValue(session, { row: 0, column: 0 }, 1, 100);
    expect(session.state.streakCount).toBe(1);
    expect(session.state.lastCorrectElapsedSeconds).toBe(0);
    expect(session.state.score).toBe(200);

    // Move 2 at +12s (within Hard 90s window) -> streak 2, +200 cell + 20 combo = 420
    session = advanceTime(session, 12);
    session = enterValue(session, { row: 0, column: 1 }, 2, 101);
    expect(session.state.streakCount).toBe(2);
    expect(session.state.score).toBe(420);

    // Move 3 at +18s (t=30, within 90s) -> streak 3, +200 cell + 40 combo = 660
    session = advanceTime(session, 30);
    session = enterValue(session, { row: 0, column: 2 }, 3, 102);
    expect(session.state.streakCount).toBe(3);
    expect(session.state.score).toBe(660);

    // Move 4 at +9s (t=39, within 90s) -> streak 4, +200 cell + 60 combo = 920
    session = advanceTime(session, 39);
    session = enterValue(session, { row: 0, column: 3 }, 4, 103);
    expect(session.state.streakCount).toBe(4);
    expect(session.state.score).toBe(920);

    // Move 5 at +90s exact boundary (t=129, within 90s) -> streak 5, +200 cell + 80 combo = 1200
    session = advanceTime(session, 129);
    session = enterValue(session, { row: 0, column: 4 }, 5, 104);
    expect(session.state.streakCount).toBe(5);
    expect(session.state.score).toBe(1200);

    // Move 6 at +10s (t=139, within 90s) -> streak 6, +200 cell + 100 cap = 1500
    session = advanceTime(session, 139);
    session = enterValue(session, { row: 0, column: 5 }, 6, 105);
    expect(session.state.streakCount).toBe(6);
    expect(session.state.lastCorrectElapsedSeconds).toBe(139);
    expect(session.state.score).toBe(1500);
    expect(session.state.bonusScore).toBe(300);

    // Move 7 at +5s (t=144) -> streak 7, +200 cell + 100 cap = 1800
    session = advanceTime(session, 144);
    session = enterValue(session, { row: 1, column: 0 }, 4, 106);
    expect(session.state.streakCount).toBe(7);
    expect(session.state.score).toBe(1800);
    expect(session.state.bonusScore).toBe(400);

    // Smart Hint awards +0 and leaves streakCount and lastCorrectElapsedSeconds unchanged.
    const afterHint = useSmartHint(advanceTime(session, 150), { row: 1, column: 1 }, 107).session;
    expect(afterHint.state.streakCount).toBe(7);
    expect(afterHint.state.lastCorrectElapsedSeconds).toBe(144);
    expect(afterHint.state.score).toBe(1800);
    expect(afterHint.state.bonusScore).toBe(400);

    // Erase and Undo restore bonusScore/score with the undone frame while leaving streak unchanged.
    const afterErase = eraseCell(afterHint, { row: 1, column: 0 });
    expect(afterErase.state.streakCount).toBe(7);
    expect(afterErase.state.lastCorrectElapsedSeconds).toBe(144);
    expect(afterErase.state.bonusScore).toBe(400);

    const afterUndo = undoLastAction(afterErase);
    expect(afterUndo.state.streakCount).toBe(7);
    expect(afterUndo.state.lastCorrectElapsedSeconds).toBe(144);
    expect(afterUndo.state.bonusScore).toBe(400);

    // Undoing a combo move keeps score/bonusScore intact while leaving streak unchanged (no lost points on re-entry).
    const afterMove7Undo = undoLastAction(session);
    expect(afterMove7Undo.state.score).toBe(1800);
    expect(afterMove7Undo.state.bonusScore).toBe(400);

    // Move 8 invalid at t=151 -> resets streak to 0 and applies -10 mistake penalty (banked bonusScore remains).
    const afterMistake = enterValue(advanceTime(afterUndo, 151), { row: 1, column: 2 }, 1, 108);
    expect(afterMistake.state.streakCount).toBe(0);
    expect(afterMistake.state.lastCorrectElapsedSeconds).toBeNull();
    expect(afterMistake.state.score).toBe(1790);
    expect(afterMistake.state.bonusScore).toBe(400);

    // Move 9 valid at t=155 -> rebuilds streak from 1 (+200 cell + 0 combo = 1990).
    let rebuilt = enterValue(advanceTime(afterMistake, 155), { row: 1, column: 2 }, 6, 109);
    expect(rebuilt.state.streakCount).toBe(1);
    expect(rebuilt.state.lastCorrectElapsedSeconds).toBe(155);
    expect(rebuilt.state.score).toBe(1990);

    // Move 10 at +91s (t=246, > 90s Hard window) -> resets streak to 1 (+200 cell + 0 combo = 2190), keeping banked points.
    rebuilt = enterValue(advanceTime(rebuilt, 246), { row: 1, column: 3 }, 1, 110);
    expect(rebuilt.state.streakCount).toBe(1);
    expect(rebuilt.state.lastCorrectElapsedSeconds).toBe(246);
    expect(rebuilt.state.score).toBe(2190);
  });

  it('rejects duplicate pencil notes against givens/valid peers, animates conflicting peers, ignores invalid peers, and preserves streak', () => {
    const multiBlankPuzzle: SudokuPuzzle = {
      id: 'pencil-conflict-4x4',
      geometry: geometry4,
      difficulty: 'easy',
      givens: [
        [1, null, null, 4],
        [null, 4, 1, null],
        [2, 1, 4, 3],
        [4, 3, 2, 1],
      ],
    };

    let streakSession = createGameSession(multiBlankPuzzle);
    streakSession = enterValue(
      { ...streakSession, state: { ...streakSession.state, elapsedSeconds: 10 } },
      { row: 1, column: 0 },
      3,
      100,
    );
    streakSession = enterValue(
      { ...streakSession, state: { ...streakSession.state, elapsedSeconds: 14 } },
      { row: 0, column: 1 },
      2,
      110,
    );
    expect(streakSession.state.streakCount).toBe(2);
    expect(streakSession.state.mistakes).toBe(0);

    // Adding note 2 at (0, 2) conflicts with valid player entry 2 at (0, 1) and given 2 at (3, 2).
    const dupRowValid = togglePencilNote(streakSession, { row: 0, column: 2 }, 2);
    expect(dupRowValid.state.notes[0]?.[2]).toEqual([]);
    expect(dupRowValid.state.mistakes).toBe(0);
    expect(dupRowValid.state.streakCount).toBe(2);
    expect(dupRowValid.state.lastCorrectElapsedSeconds).toBe(14);
    expect(dupRowValid.undoStack).toHaveLength(streakSession.undoStack.length);
    expect(dupRowValid.lastConflict).toEqual({
      id: 1,
      kind: 'duplicate-conflict',
      enteredCell: { row: 0, column: 2 },
      animatedCells: [
        { row: 0, column: 2 },
        { row: 0, column: 1 },
        { row: 3, column: 2 },
      ],
    });

    // Adding note 4 at (0, 2) conflicts with given 4 at (0, 3) (row/box) and (2, 2) (column).
    const dupGivenPeers = togglePencilNote(dupRowValid, { row: 0, column: 2 }, 4);
    expect(dupGivenPeers.state.notes[0]?.[2]).toEqual([]);
    expect(dupGivenPeers.lastConflict).toEqual({
      id: 2,
      kind: 'duplicate-conflict',
      enteredCell: { row: 0, column: 2 },
      animatedCells: [
        { row: 0, column: 2 },
        { row: 0, column: 3 },
        { row: 2, column: 2 },
      ],
    });

    // Invalid peer entries do not block valid pencil candidate notes.
    const withInvalidPeer = enterValue(createGameSession(multiBlankPuzzle), { row: 0, column: 2 }, 2, 120);
    expect(withInvalidPeer.state.entries[0]?.[2]?.validity).toBe('invalid');
    const noteWithInvalidPeer = togglePencilNote(withInvalidPeer, { row: 1, column: 3 }, 2);
    expect(noteWithInvalidPeer.state.notes[1]?.[3]).toEqual([2]);
    expect(noteWithInvalidPeer.lastConflict).toBeNull();
  });

  it('triggers conflict feedback when selecting an invalid cell, atomically replaces invalid entries with conflict-free notes, and finds the last invalid cell', () => {
    const session = createGameSession(twoBlankPuzzle);
    const invalidAt01 = enterValue(session, { row: 0, column: 1 }, 4, 100);
    const selectedEmpty = selectCell(invalidAt01, { row: 1, column: 3 });
    expect(selectedEmpty.lastConflict).toBeNull();

    // Selecting an invalid cell re-triggers conflict feedback without changing mistakes or undo depth.
    const reselectedInvalid = selectCell(selectedEmpty, { row: 0, column: 1 });
    expect(reselectedInvalid.state.mistakes).toBe(1);
    expect(reselectedInvalid.undoStack).toHaveLength(invalidAt01.undoStack.length);
    expect(reselectedInvalid.lastConflict).toEqual({
      id: 1,
      kind: 'duplicate-conflict',
      enteredCell: { row: 0, column: 1 },
      animatedCells: [
        { row: 0, column: 1 },
        { row: 0, column: 3 },
        { row: 1, column: 1 },
      ],
    });

    // Adding a conflicting pencil note (3) onto invalid (0,1) keeps invalid 4 untouched and animates conflict.
    const conflictingNoteOnInvalid = togglePencilNote(reselectedInvalid, { row: 0, column: 1 }, 3);
    expect(conflictingNoteOnInvalid.state.entries[0]?.[1]).toEqual({
      value: 4,
      validity: 'invalid',
      source: 'player',
    });
    expect(conflictingNoteOnInvalid.state.notes[0]?.[1]).toEqual([]);
    expect(conflictingNoteOnInvalid.undoStack).toHaveLength(reselectedInvalid.undoStack.length);
    expect(conflictingNoteOnInvalid.lastConflict?.id).toBe(2);

    // Adding a conflict-free note (2) onto invalid (0,1) clears the invalid entry and adds the note in one undo frame.
    const noteOnInvalid = togglePencilNote(conflictingNoteOnInvalid, { row: 0, column: 1 }, 2);
    expect(noteOnInvalid.state.entries[0]?.[1]).toBeNull();
    expect(noteOnInvalid.state.notes[0]?.[1]).toEqual([2]);
    expect(noteOnInvalid.undoStack).toHaveLength(reselectedInvalid.undoStack.length + 1);
    const undoneNote = undoLastAction(noteOnInvalid);
    expect(undoneNote.state.entries[0]?.[1]).toEqual({
      value: 4,
      validity: 'invalid',
      source: 'player',
    });
    expect(undoneNote.state.notes[0]?.[1]).toEqual([]);

    // Most recently entered invalid cell is returned before earlier invalid cells; falls back to bottom-right board scan after relaunch.
    let multiInvalid = enterValue(session, { row: 1, column: 3 }, 1, 100); // later cell in board order entered first
    multiInvalid = enterValue(multiInvalid, { row: 0, column: 1 }, 4, 110); // earlier cell in board order entered last
    expect(findLastInvalidEntryCell(multiInvalid)).toEqual({ row: 0, column: 1 });
    const withoutUndo: typeof multiInvalid = { ...multiInvalid, undoStack: [] };
    expect(findLastInvalidEntryCell(withoutUndo)).toEqual({ row: 1, column: 3 });
  });

  it('toggles, syncs, and clears editable Auto Notes without mutating manual notes', () => {
    const partialPuzzle: SudokuPuzzle = {
      id: 'auto-notes-helpers-4x4',
      geometry: geometry4,
      difficulty: 'beginner',
      givens: [
        [1, null, 3, null],
        [3, 4, null, null],
        [2, 1, 4, null],
        [4, 3, null, null],
      ],
    };
    let session = createGameSession(partialPuzzle);
    session = togglePencilNote(session, { row: 0, column: 1 }, 2);
    const initialUndoDepth = session.undoStack.length;
    const autoGrid = getAutoNotesGrid(session.state.puzzle, session.state.entries);
    expect(autoGrid[0]?.[1]).toEqual([2]);
    expect(autoGrid[0]?.[3]).toEqual([2, 4]);

    // Remove existing candidate 2 from (0, 3) -> no session/undo mutation, manual notes untouched.
    const removed = toggleAutoNote(session, autoGrid, { row: 0, column: 3 }, 2);
    expect(removed.autoNotesMutated).toBe(true);
    expect(removed.sessionMutated).toBe(false);
    expect(removed.autoNotesGrid[0]?.[3]).toEqual([4]);
    expect(removed.session.undoStack).toHaveLength(initialUndoDepth);
    expect(removed.session.state.notes[0]?.[1]).toEqual([2]);

    // Adding conflicting peer digit 1 to (0, 3) is blocked with conflict feedback.
    const blocked = toggleAutoNote(removed.session, removed.autoNotesGrid, { row: 0, column: 3 }, 1);
    expect(blocked.autoNotesMutated).toBe(false);
    expect(blocked.sessionMutated).toBe(false);
    expect(blocked.autoNotesGrid[0]?.[3]).toEqual([4]);
    expect(blocked.session.lastConflict?.kind).toBe('duplicate-conflict');

    // Syncing valid entry 4 at (0, 3) clears (0, 3) and removes only 4 from peers.
    const synced = syncAutoNotesAfterValidEntry(
      [
        [[], [2, 4], [], [2, 4]],
        [[], [], [1, 2], [2, 4]],
        [[], [], [], [1, 4]],
        [[], [], [1, 2], [2]],
      ],
      geometry4,
      { row: 0, column: 3 },
      4,
    );
    expect(synced[0]?.[3]).toEqual([]);
    expect(synced[0]?.[1]).toEqual([2]);
    expect(synced[1]?.[3]).toEqual([2]);
    expect(synced[2]?.[3]).toEqual([1]);

    // clearAutoNotesForCell clears only the target cell.
    const cleared = clearAutoNotesForCell(synced, { row: 0, column: 1 });
    expect(cleared[0]?.[1]).toEqual([]);
    expect(cleared[1]?.[3]).toEqual([2]);

    // canEraseSelectedCell / canEraseAction recognize active Auto Notes on an empty cell.
    const emptySelected = selectCell(session, { row: 0, column: 3 });
    expect(canEraseSelectedCell(emptySelected.state)).toBe(false);
    expect(canEraseSelectedCell(emptySelected.state, autoGrid)).toBe(true);
    expect(canEraseAction(emptySelected.state, false, autoGrid)).toBe(true);

    // Invalid cell + conflict-free note clears the invalid entry and adds to Auto Notes only (no undo frame).
    const invalidSession = enterValue(session, { row: 0, column: 1 }, 4, 100);
    const invalidAutoGrid = getAutoNotesGrid(invalidSession.state.puzzle, invalidSession.state.entries);
    expect(invalidAutoGrid[0]?.[1]).toEqual([]);
    const clearedInvalidWithNote = toggleAutoNote(invalidSession, invalidAutoGrid, { row: 0, column: 1 }, 2);
    expect(clearedInvalidWithNote.sessionMutated).toBe(true);
    expect(clearedInvalidWithNote.autoNotesMutated).toBe(true);
    expect(clearedInvalidWithNote.session.state.entries[0]?.[1]).toBeNull();
    expect(clearedInvalidWithNote.autoNotesGrid[0]?.[1]).toEqual([2]);
    expect(clearedInvalidWithNote.session.undoStack).toHaveLength(invalidSession.undoStack.length);
  });

  it('rejects out-of-range, non-integer, and NaN digits in enterValue without mutating session state', () => {
    const puzzle: SudokuPuzzle = {
      id: 'enter-value-guard-4x4',
      geometry: geometry4,
      difficulty: 'beginner',
      givens: [
        [1, null, 3, 4],
        [3, 4, 1, 2],
        [2, 1, 4, 3],
        [4, 3, 2, 1],
      ],
    };
    const session = createGameSession(puzzle);
    for (const badDigit of [0, -1, 5, 1.5, Number.NaN]) {
      expect(enterValue(session, { row: 0, column: 1 }, badDigit, 100)).toBe(session);
    }
  });

  it('uses referenceSolution fast-path in useSmartHint and falls back on alternate valid solutions', () => {
    const puzzle: SudokuPuzzle = {
      id: 'hint-fast-path-4x4',
      geometry: geometry4,
      difficulty: 'beginner',
      givens: [
        [null, null, 3, 4],
        [3, 4, 1, 2],
        [null, null, 4, 3],
        [4, 3, 2, 1],
      ],
      referenceSolution: [
        [1, 2, 3, 4],
        [3, 4, 1, 2],
        [2, 1, 4, 3],
        [4, 3, 2, 1],
      ],
    };
    const spy = jest.spyOn(engine, 'findCompatibleCompletion');
    try {
      const matchingSession = createGameSession(puzzle, { availableHints: 2 });
      const fastHint = useSmartHint(matchingSession, { row: 0, column: 0 }, 100);
      expect(fastHint.hint?.digit).toBe(1);
      expect(spy).not.toHaveBeenCalled();

      // Diverge onto alternate valid solution at (0, 0) = 2 (reference has 1).
      const alternateSession = enterValue(matchingSession, { row: 0, column: 0 }, 2, 110);
      spy.mockClear();
      const fallbackHint = useSmartHint(alternateSession, { row: 0, column: 1 }, 120);
      expect(spy).toHaveBeenCalled();
      expect(fallbackHint.hint?.digit).toBe(1);
    } finally {
      spy.mockRestore();
    }
  });

  it('prevents combo-score farming via Undo, Erase, or Smart Hint + Erase while keeping streak alive for new cells (SUDOKU-001)', () => {
    const puzzle: SudokuPuzzle = {
      id: 'streak-no-farm-4x4',
      geometry: geometry4,
      difficulty: 'beginner',
      givens: [
        [null, null, 3, 4],
        [3, 4, 1, 2],
        [2, 1, null, null],
        [4, 3, 2, 1],
      ],
      referenceSolution: [
        [1, 2, 3, 4],
        [3, 4, 1, 2],
        [2, 1, 4, 3],
        [4, 3, 2, 1],
      ],
    };
    const atTime = (s: ReturnType<typeof createGameSession>, elapsedSeconds: number) => ({
      ...s,
      state: { ...s.state, elapsedSeconds },
    });

    // Move 1 at (0,0)=1 (t=0s): streak 1, +50 beginner cell + 0 combo
    let session = createGameSession(puzzle, { availableHints: 1 });
    session = enterValue(session, { row: 0, column: 0 }, 1, 100);
    expect(session.state.streakCount).toBe(1);
    const startScore = session.state.score;
    expect(startScore).toBe(CELL_SCORE.beginner);

    // Move 2 at (0,1)=2 (t=2s): streak 2, +50 beginner cell + 20 combo
    session = enterValue(atTime(session, 2), { row: 0, column: 1 }, 2, 101);
    expect(session.state.streakCount).toBe(2);
    expect(session.state.score).toBe(startScore + CELL_SCORE.beginner + 20);
    expect(session.state.bonusScore).toBe(20);
    const scoreAfterMove2 = session.state.score;

    // Undo (0,1) keeps earned score/bonusScore, and re-entering (0,1)=2 at t=5s earns +0 (no lost points, no farming).
    session = undoLastAction(session);
    expect(session.state.score).toBe(scoreAfterMove2);
    expect(session.state.bonusScore).toBe(20);
    session = enterValue(atTime(session, 5), { row: 0, column: 1 }, 2, 102);
    expect(session.state.streakCount).toBe(2);
    expect(session.state.lastCorrectElapsedSeconds).toBe(2);
    expect(session.state.score).toBe(scoreAfterMove2);
    expect(session.state.bonusScore).toBe(20);

    // Erase (0,1) and re-enter (0,1)=2 at t=6s -> still no cell points or combo bonus, streak unchanged.
    session = eraseCell(session, { row: 0, column: 1 });
    session = enterValue(atTime(session, 6), { row: 0, column: 1 }, 2, 103);
    expect(session.state.streakCount).toBe(2);
    expect(session.state.lastCorrectElapsedSeconds).toBe(2);
    expect(session.state.score).toBe(scoreAfterMove2);

    // Smart Hint (2,2)=4 (+0), erase it, and re-enter (2,2)=4 at t=7s -> no cell points or combo bonus, streak unchanged.
    session = useSmartHint(atTime(session, 7), { row: 2, column: 2 }, 104).session;
    session = eraseCell(session, { row: 2, column: 2 });
    session = enterValue(atTime(session, 8), { row: 2, column: 2 }, 4, 105);
    expect(session.state.streakCount).toBe(2);
    expect(session.state.lastCorrectElapsedSeconds).toBe(2);
    expect(session.state.score).toBe(scoreAfterMove2);

    // Entering a new uncredited cell (2,3)=3 at t=9s (within 15s of t=2s) continues the streak -> +50 beginner cell + 40 combo (no Perfect bonus since hint was used).
    session = enterValue(atTime(session, 9), { row: 2, column: 3 }, 3, 106);
    expect(session.state.completion.status).toBe('won');
    expect(session.state.streakCount).toBe(3);
    expect(session.state.score).toBe(scoreAfterMove2 + CELL_SCORE.beginner + 40);
    expect(session.state.bonusScore).toBe(60);
  });

  it('emits transient lastScoreFeedback only when a move earns positive points', () => {
    const puzzle: SudokuPuzzle = {
      id: 'score-feedback-4x4',
      geometry: geometry4,
      difficulty: 'beginner',
      givens: [
        [null, null, 3, 4],
        [3, 4, 1, 2],
        [2, 1, null, null],
        [4, 3, 2, 1],
      ],
      referenceSolution: [
        [1, 2, 3, 4],
        [3, 4, 1, 2],
        [2, 1, 4, 3],
        [4, 3, 2, 1],
      ],
    };

    const atTime = (s: ReturnType<typeof createGameSession>, elapsedSeconds: number) => ({
      ...s,
      state: { ...s.state, elapsedSeconds },
    });

    const initial = createGameSession(puzzle, { availableHints: 1 });
    expect(initial.lastScoreFeedback).toBeNull();

    // First valid entry -> total score added (+50).
    const move1 = enterValue(initial, { row: 0, column: 0 }, 1, 100);
    expect(move1.lastScoreFeedback).toEqual({
      id: 1,
      cell: { row: 0, column: 0 },
      amount: CELL_SCORE.beginner,
    });

    // Second valid entry within window -> total score added (+50 cell + 20 combo = +70).
    const move2 = enterValue(atTime(move1, 5), { row: 0, column: 1 }, 2, 101);
    expect(move2.lastScoreFeedback).toEqual({
      id: 2,
      cell: { row: 0, column: 1 },
      amount: CELL_SCORE.beginner + 20,
    });

    // Undo, Erase, and re-entering an already-credited cell emit null.
    const undone = undoLastAction(move2);
    expect(undone.lastScoreFeedback).toBeNull();
    const reentered = enterValue(atTime(undone, 6), { row: 0, column: 1 }, 2, 102);
    expect(reentered.lastScoreFeedback).toBeNull();
    const erased = eraseCell(reentered, { row: 0, column: 1 });
    expect(erased.lastScoreFeedback).toBeNull();

    // Invalid entry and Smart Hint emit null.
    const invalid = enterValue(atTime(erased, 7), { row: 2, column: 2 }, 2, 103);
    expect(invalid.lastScoreFeedback).toBeNull();
    const hinted = useSmartHint(atTime(erased, 8), { row: 2, column: 2 }, 104).session;
    expect(hinted.lastScoreFeedback).toBeNull();

    // Selecting a cell clears any lingering score feedback.
    const selected = selectCell(move1, { row: 0, column: 0 });
    expect(selected.lastScoreFeedback).toBeNull();
  });

  it('skips findCompatibleCompletion on unique puzzles (solutionCount === 1) and falls back otherwise', () => {
    const geometry9: GridGeometry = { size: 9, box: { rows: 3, columns: 3 } };
    const referenceSolution: SudokuBoard = Array.from({ length: 9 }, (_, row) =>
      Array.from({ length: 9 }, (_, column) => ((row * 3 + Math.floor(row / 3) + column) % 9) + 1),
    );
    const alternateSolution: SudokuBoard = referenceSolution.map((row) =>
      row.map((value) => (value === 1 ? 2 : value === 2 ? 1 : value)),
    );
    // Keep only (0, 2) = 3 as a given so both referenceSolution and alternateSolution satisfy givens.
    const nineGivens: SudokuBoard = referenceSolution.map((row, rowIndex) =>
      row.map((value, columnIndex) => (rowIndex === 0 && columnIndex === 2 ? value : null)),
    );
    const invalidReference: SudokuBoard = referenceSolution.map((row, rowIndex) =>
      row.map((value, columnIndex) => (rowIndex === 0 && columnIndex === 2 ? 9 : value)),
    );

    const makePuzzle = (overrides: Partial<SudokuPuzzle> = {}): SudokuPuzzle => ({
      id: 'uniqueness-fast-path-9x9',
      geometry: geometry9,
      difficulty: 'medium',
      givens: nineGivens,
      referenceSolution,
      solutionCount: 1,
      ...overrides,
    });

    const fillCells = (
      session: ReturnType<typeof createGameSession>,
      source: SudokuBoard,
      count: number,
    ): ReturnType<typeof createGameSession> => {
      let filled = 0;
      const entries = session.state.entries.map((row, rowIndex) =>
        row.map((entry, columnIndex) => {
          if (nineGivens[rowIndex]?.[columnIndex] !== null || filled >= count) {
            return entry;
          }
          const value = source[rowIndex]?.[columnIndex];
          if (value === null || value === undefined) {
            return entry;
          }
          filled += 1;
          return { value, validity: 'valid' as const, source: 'player' as const };
        }),
      );
      return { ...session, state: { ...session.state, entries } };
    };

    const spy = jest.spyOn(engine, 'findCompatibleCompletion');
    try {
      // 1. enterValue: invalid move (alternate digit at (0, 0) where ref is 1, alt is 2) skips backtracking when solutionCount === 1.
      const uniquePuzzle = makePuzzle();
      const uniqueSession = createGameSession(uniquePuzzle, { availableHints: 2 });
      const invalidUniqueMove = enterValue(uniqueSession, { row: 0, column: 0 }, 2, 100);
      expect(invalidUniqueMove.state.entries[0]?.[0]).toEqual({
        value: 2,
        validity: 'invalid',
        source: 'player',
      });
      expect(invalidUniqueMove.state.mistakes).toBe(1);
      expect(spy).not.toHaveBeenCalled();

      // 2. enterValue: non-unique or missing/invalid reference falls back to findCompatibleCompletion.
      for (const fallbackPuzzle of [
        makePuzzle({ solutionCount: 2 }),
        makePuzzle({ solutionCount: undefined }),
        makePuzzle({ referenceSolution: undefined }),
        makePuzzle({ referenceSolution: invalidReference }),
      ]) {
        spy.mockClear();
        const fallbackMove = enterValue(createGameSession(fallbackPuzzle), { row: 0, column: 0 }, 2, 101);
        expect(fallbackMove.state.entries[0]?.[0]?.validity).toBe('valid');
        expect(spy).toHaveBeenCalled();
      }

      // 3. useSmartHint: unique puzzle skips backtracking both when matching and when diverged (returns null).
      spy.mockClear();
      const fastHint = useSmartHint(uniqueSession, { row: 0, column: 0 }, 102);
      expect(fastHint.hint?.digit).toBe(1);
      expect(spy).not.toHaveBeenCalled();

      spy.mockClear();
      const divergedUnique = fillCells(uniqueSession, alternateSolution, 1);
      const blockedHint = useSmartHint(divergedUnique, { row: 0, column: 1 }, 103);
      expect(blockedHint.hint).toBeNull();
      expect(spy).not.toHaveBeenCalled();

      // useSmartHint fallback when solutionCount !== 1 or referenceSolution is invalid/missing.
      const assertHintFallback = (fallbackHint: ReturnType<typeof useSmartHint>) => {
        expect(fallbackHint.hint).not.toBeNull();
        expect(fallbackHint.hint?.cell).toEqual({ row: 0, column: 1 });
        expect([1, 4, 5, 6, 7, 8, 9]).toContain(fallbackHint.hint?.digit);
        expect(spy).toHaveBeenCalled();
      };

      const nonUniqueHintPuzzle = makePuzzle({ solutionCount: 2 });
      spy.mockClear();
      assertHintFallback(
        useSmartHint(
          fillCells(createGameSession(nonUniqueHintPuzzle, { availableHints: 1 }), alternateSolution, 1),
          { row: 0, column: 1 },
          104,
        ),
      );

      const missingRefHintPuzzle = makePuzzle({ referenceSolution: undefined });
      spy.mockClear();
      assertHintFallback(
        useSmartHint(
          fillCells(createGameSession(missingRefHintPuzzle, { availableHints: 1 }), alternateSolution, 1),
          { row: 0, column: 1 },
          104,
        ),
      );

      const invalidRefHintPuzzle = makePuzzle({ referenceSolution: invalidReference });
      spy.mockClear();
      assertHintFallback(
        useSmartHint(
          fillCells(createGameSession(invalidRefHintPuzzle, { availableHints: 1 }), alternateSolution, 1),
          { row: 0, column: 1 },
          104,
        ),
      );

      // 4. Auto Complete: unique puzzle matching reference wins without backtracking; diverged unique puzzle refuses/aborts without backtracking.
      spy.mockClear();
      const uniqueReady = fillCells(uniqueSession, referenceSolution, 76);
      const uniqueRunning = startAutoComplete(uniqueReady);
      expect(uniqueRunning.state.autoComplete).toBe('running');
      const uniqueWon = finishAutoComplete(uniqueRunning, 105);
      expect(uniqueWon.state.completion.status).toBe('won');
      expect(spy).not.toHaveBeenCalled();

      spy.mockClear();
      const divergedUniqueReady = fillCells(uniqueSession, alternateSolution, 76);
      expect(startAutoComplete(divergedUniqueReady)).toBe(divergedUniqueReady);
      const forcedRunningUnique = {
        ...divergedUniqueReady,
        state: { ...divergedUniqueReady.state, autoComplete: 'running' as const },
      };
      const abortedUnique = finishAutoComplete(forcedRunningUnique, 106);
      expect(abortedUnique.state.completion.status).toBe('in-progress');
      expect(abortedUnique.state.autoComplete).toBe('idle');
      expect(spy).not.toHaveBeenCalled();

      // Auto Complete fallback: non-unique or missing/invalid reference falls back to findCompatibleCompletion and wins with alternate completion.
      for (const fallbackPuzzle of [
        makePuzzle({ solutionCount: 2 }),
        makePuzzle({ solutionCount: undefined }),
        makePuzzle({ referenceSolution: undefined }),
        makePuzzle({ referenceSolution: invalidReference }),
      ]) {
        spy.mockClear();
        const fallbackReady = fillCells(createGameSession(fallbackPuzzle), alternateSolution, 76);
        const fallbackRunning = startAutoComplete(fallbackReady);
        expect(fallbackRunning.state.autoComplete).toBe('running');
        const fallbackWon = finishAutoComplete(fallbackRunning, 107);
        expect(fallbackWon.state.completion.status).toBe('won');
        expect(spy).toHaveBeenCalled();
      }
    } finally {
      spy.mockRestore();
    }
  });
});
