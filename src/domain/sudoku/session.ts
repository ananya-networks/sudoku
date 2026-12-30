import {
  boardMatchesReference,
  calculateCandidates,
  findCompatibleCompletion,
  isAutoCompleteEligible,
  isValidReferenceForGivens,
  isWinningBoard,
  validateBoard,
} from './engine';
import { isPerfectWin } from './status';
import type {
  CellPosition,
  ConflictFeedback,
  DifficultyMode,
  EntriesGrid,
  GridGeometry,
  NotesGrid,
  PlayerEntry,
  ScoreFeedback,
  SudokuBoard,
  SudokuPuzzle,
  SudokuSessionState,
} from './types';

interface UndoFrame {
  readonly entries: EntriesGrid;
  readonly notes: NotesGrid;
  readonly mistakes: number;
  readonly selectedCell: CellPosition | null;
}

export interface GameSession {
  readonly state: SudokuSessionState;
  readonly availableHints: number;
  readonly undoStack: readonly UndoFrame[];
  readonly lastConflict?: ConflictFeedback | null;
  readonly lastScoreFeedback?: ScoreFeedback | null;
  /** In-memory cell keys (`row:column`) already credited or hinted so Undo/Erase cannot farm combo points. */
  readonly creditedStreakCellKeys?: readonly string[];
}

export interface CreateGameSessionOptions {
  readonly mistakeLimit?: number | null;
  readonly availableHints?: number;
}

export interface SmartHint {
  readonly cell: CellPosition;
  readonly digit: number;
  readonly explanation: string;
}

export interface SmartHintResult {
  readonly session: GameSession;
  readonly hint: SmartHint | null;
}

export interface AutoNoteToggleResult {
  readonly session: GameSession;
  readonly autoNotesGrid: NotesGrid;
  readonly sessionMutated: boolean;
  readonly autoNotesMutated: boolean;
}

export const DEFAULT_MISTAKE_LIMIT = 5;
export const MAX_UNDO_STEPS = 10;
export const COMBO_STEP_BONUS = 20;
export const MAX_COMBO_STEP_BONUS = 100;

export const CELL_SCORE: Readonly<Record<DifficultyMode, number>> = {
  beginner: 50,
  easy: 100,
  medium: 150,
  hard: 200,
  expert: 250,
  extreme: 300,
};

/** Return the base points awarded for each newly credited valid cell in a difficulty mode. */
export function getCellScore(difficulty: DifficultyMode): number {
  return CELL_SCORE[difficulty];
}

export const STREAK_WINDOW_SECONDS: Readonly<Record<DifficultyMode, number>> = {
  beginner: 15,
  easy: 30,
  medium: 60,
  hard: 90,
  expert: 120,
  extreme: 180,
};

/** Return the active-play combo time window (in seconds) for a difficulty mode. */
export function getStreakWindowSeconds(difficulty: DifficultyMode): number {
  return STREAK_WINDOW_SECONDS[difficulty];
}

export const PERFECT_WIN_BONUS: Readonly<Record<DifficultyMode, number>> = {
  beginner: 50,
  easy: 100,
  medium: 150,
  hard: 200,
  expert: 250,
  extreme: 300,
};

/** Return the constant Perfect Win score bonus for a difficulty mode. */
export function getPerfectWinBonus(difficulty: DifficultyMode): number {
  return PERFECT_WIN_BONUS[difficulty];
}

/** Create an in-progress session starting at a score of 0. */
export function createGameSession(puzzle: SudokuPuzzle, options: CreateGameSessionOptions = {}): GameSession {
  if (!validateBoard(puzzle.givens, puzzle.geometry).isValid) {
    throw new Error('Cannot start a session with an invalid puzzle board.');
  }

  const size = puzzle.geometry.size;
  const entries: EntriesGrid = Array.from({ length: size }, () => Array.from({ length: size }, () => null));
  const notes: NotesGrid = Array.from({ length: size }, () => Array.from({ length: size }, () => []));
  const mistakeLimit = normalizeMistakeLimit(options.mistakeLimit);

  return {
    state: {
      puzzle,
      entries,
      notes,
      selectedCell: null,
      mistakes: 0,
      mistakeLimit,
      score: 0,
      bonusScore: 0,
      streakCount: 0,
      lastCorrectElapsedSeconds: null,
      elapsedSeconds: 0,
      hintsUsed: 0,
      undoDepth: 0,
      autoComplete: 'idle',
      completion: { status: 'in-progress' },
    },
    availableHints: normalizeHintBalance(options.availableHints),
    undoStack: [],
    lastConflict: null,
    lastScoreFeedback: null,
    creditedStreakCellKeys: [],
  };
}

/** Update the mistake limit for an active session, ending in loss if already exceeded. */
export function setMistakeLimit(
  session: GameSession,
  mistakeLimit: number | null,
  completedAt = Date.now(),
): GameSession {
  if (!isInProgress(session)) {
    return session;
  }

  const normalizedLimit = normalizeMistakeLimit(mistakeLimit);
  if (normalizedLimit !== null && session.state.mistakes >= normalizedLimit) {
    return {
      ...session,
      lastScoreFeedback: null,
      state: {
        ...session.state,
        mistakeLimit: normalizedLimit,
        completion: { status: 'lost', completedAt, reason: 'mistake-limit' },
      },
    };
  }

  return {
    ...session,
    lastScoreFeedback: null,
    state: {
      ...session.state,
      mistakeLimit: normalizedLimit,
    },
  };
}

/** Update the selection without adding an undo step. Selecting an invalid cell emits conflict feedback. */
export function selectCell(session: GameSession, cell: CellPosition | null): GameSession {
  if (!isInProgress(session) || (cell !== null && !isInBounds(cell, session.state.puzzle.geometry))) {
    return session;
  }
  const entry = cell ? (session.state.entries[cell.row]?.[cell.column] ?? null) : null;
  const lastConflict =
    cell && entry?.validity === 'invalid' ? createConflictFeedback(session, cell, entry.value) : null;
  return { ...session, lastConflict, lastScoreFeedback: null, state: { ...session.state, selectedCell: cell } };
}

/** Re-trigger conflict feedback for a cell without charging a mistake or pushing an undo frame. */
export function triggerInvalidCellConflict(session: GameSession, cell: CellPosition): GameSession {
  if (!isInProgress(session) || !isEditable(session.state, cell)) {
    return session;
  }
  const entry = session.state.entries[cell.row]?.[cell.column];
  if (entry?.validity !== 'invalid') {
    return session;
  }
  return {
    ...session,
    lastConflict: createConflictFeedback(session, cell, entry.value),
    lastScoreFeedback: null,
  };
}

/** Enter a player digit and apply validity, mistake, score, and outcome rules. */
export function enterValue(
  session: GameSession,
  cell: CellPosition,
  digit: number,
  completedAt = Date.now(),
): GameSession {
  if (
    !isInProgress(session) ||
    !isEditable(session.state, cell) ||
    !isValidDigit(digit, session.state.puzzle.geometry)
  ) {
    return session;
  }

  const currentEntry = session.state.entries[cell.row]?.[cell.column];
  if (currentEntry?.validity === 'valid') {
    return session;
  }

  const boardWithAttempt = getBoardWithValidEntries(session.state, cell);
  boardWithAttempt[cell.row]![cell.column] = digit;
  let isValidEntry: boolean;
  if (matchesReferenceSolution(boardWithAttempt, session.state.puzzle)) {
    isValidEntry = true;
  } else if (hasTrustedUniqueReference(session.state.puzzle)) {
    // Unique-solution puzzle: any digit disagreeing with the valid referenceSolution is invalid.
    isValidEntry = false;
  } else {
    isValidEntry = findCompatibleCompletion(boardWithAttempt, session.state.puzzle.geometry).hasCompletion;
  }
  const entry: PlayerEntry = {
    value: digit,
    validity: isValidEntry ? 'valid' : 'invalid',
    source: 'player',
  };
  const entries = setEntry(session.state.entries, cell, entry);
  const notes = clearCellNotes(session.state.notes, cell);
  const withoutCellNotes = isValidEntry
    ? removeDigitFromPeerNotes(notes, session.state.puzzle.geometry, cell, digit)
    : notes;
  const mistakes = session.state.mistakes + (isValidEntry ? 0 : 1);
  const cellKey = `${cell.row}:${cell.column}`;
  const existingCreditedKeys = session.creditedStreakCellKeys ?? [];
  const alreadyCredited = existingCreditedKeys.includes(cellKey);
  const { score, bonusScore, streakCount, lastCorrectElapsedSeconds } =
    isValidEntry && alreadyCredited
      ? {
          score: session.state.score,
          bonusScore: session.state.bonusScore,
          streakCount: session.state.streakCount,
          lastCorrectElapsedSeconds: session.state.lastCorrectElapsedSeconds,
        }
      : resolveStreakScoring(session.state, isValidEntry);
  const nextCreditedKeys = isValidEntry && !alreadyCredited ? [...existingCreditedKeys, cellKey] : existingCreditedKeys;
  const nextState: SudokuSessionState = {
    ...session.state,
    entries,
    notes: withoutCellNotes,
    selectedCell: cell,
    mistakes,
    score,
    bonusScore,
    streakCount,
    lastCorrectElapsedSeconds,
  };
  const conflict = isValidEntry ? null : createConflictFeedback(session, cell, digit);
  const updatedSession: GameSession =
    nextCreditedKeys === session.creditedStreakCellKeys
      ? session
      : { ...session, creditedStreakCellKeys: nextCreditedKeys };

  if (!isValidEntry && nextState.mistakeLimit !== null && mistakes >= nextState.mistakeLimit) {
    return pushUndoFrame(
      updatedSession,
      {
        ...nextState,
        completion: { status: 'lost', completedAt, reason: 'mistake-limit' },
      },
      conflict,
    );
  } else {
    const completedState = markWinIfComplete(nextState, completedAt);
    const totalPointsEarned = isValidEntry ? completedState.score - session.state.score : 0;
    const scoreFeedback: ScoreFeedback | null =
      totalPointsEarned > 0
        ? {
            id: (session.lastScoreFeedback?.id ?? 0) + 1,
            cell,
            amount: totalPointsEarned,
          }
        : null;
    const nextSession = pushUndoFrame(updatedSession, completedState, conflict);
    return scoreFeedback ? { ...nextSession, lastScoreFeedback: scoreFeedback } : nextSession;
  }
}

/**
 * Toggle a pencil note in an editable cell without a valid entry (empty, notes, or invalid).
 * Rejects adding a digit that duplicates a given or valid player entry in the same row, column, or box,
 * emitting conflict feedback without removing an invalid entry, pushing an undo frame, counting a mistake, or resetting streak.
 * When a conflict-free note is added on an invalid cell, clears the invalid entry and adds the note in one undo frame.
 */
export function togglePencilNote(session: GameSession, cell: CellPosition, digit: number): GameSession {
  const geometry = session.state.puzzle.geometry;
  if (!isInProgress(session) || !isEditable(session.state, cell) || !isValidDigit(digit, geometry)) {
    return session;
  }
  const existingEntry = session.state.entries[cell.row]?.[cell.column] ?? null;
  if (existingEntry?.validity === 'valid') {
    return session;
  }

  const notes: number[][][] = session.state.notes.map((row) => row.map((cellNotes) => [...cellNotes]));
  const cellNotes = [...(notes[cell.row]?.[cell.column] ?? [])];
  const noteIndex = cellNotes.indexOf(digit);
  if (noteIndex >= 0) {
    cellNotes.splice(noteIndex, 1);
  } else {
    const conflictingPeers = getConflictingPeerCells(session.state, cell, digit, true);
    if (conflictingPeers.length > 0) {
      return {
        ...session,
        lastConflict: createDuplicateConflictFeedback(session, cell, conflictingPeers),
      };
    }
    cellNotes.push(digit);
    cellNotes.sort((a, b) => a - b);
  }
  notes[cell.row]![cell.column] = cellNotes;
  const entries = existingEntry ? setEntry(session.state.entries, cell, null) : session.state.entries;

  return pushUndoFrame(session, { ...session.state, entries, notes });
}

/** Compute live candidate notes for every empty editable cell without mutating session state. */
export function getAutoNotesGrid(puzzle: SudokuPuzzle, entries: EntriesGrid): NotesGrid {
  const validBoard = puzzle.givens.map((row, rowIndex) =>
    row.map((given, columnIndex) => {
      if (given !== null) {
        return given;
      }
      const entry = entries[rowIndex]?.[columnIndex];
      return entry?.validity === 'valid' ? entry.value : null;
    }),
  );
  const candidates = calculateCandidates(validBoard, puzzle.geometry);
  return puzzle.givens.map((row, rowIndex) =>
    row.map((given, columnIndex) => {
      if (given !== null || entries[rowIndex]?.[columnIndex] !== null) {
        return [];
      }
      return [...(candidates[rowIndex]?.[columnIndex] ?? [])];
    }),
  );
}

/**
 * Toggle a digit inside the separate in-memory Auto Notes grid without modifying manual `session.state.notes`.
 * Auto Notes changes are never pushed to the undo stack.
 * Rejects adding a digit that duplicates a given or valid player entry in the same row, column, or box.
 * When a conflict-free note is added on an invalid cell, clears the invalid entry and adds the note
 * to the returned Auto Notes grid without pushing an undo frame.
 */
export function toggleAutoNote(
  session: GameSession,
  autoNotesGrid: NotesGrid,
  cell: CellPosition,
  digit: number,
): AutoNoteToggleResult {
  const geometry = session.state.puzzle.geometry;
  // Guard: ignore when game is not playable, cell is a given/out of bounds, or digit is invalid.
  if (!isInProgress(session) || !isEditable(session.state, cell) || !isValidDigit(digit, geometry)) {
    return { session, autoNotesGrid, sessionMutated: false, autoNotesMutated: false };
  }
  const existingEntry = session.state.entries[cell.row]?.[cell.column] ?? null;
  // Valid player entry: never overwrite or attach auto notes to a solved cell.
  if (existingEntry?.validity === 'valid') {
    return { session, autoNotesGrid, sessionMutated: false, autoNotesMutated: false };
  }

  const nextGrid: number[][][] = autoNotesGrid.map((row) => row.map((cellNotes) => [...cellNotes]));
  const cellNotes = [...(nextGrid[cell.row]?.[cell.column] ?? [])];
  const noteIndex = cellNotes.indexOf(digit);

  // Invalid cell: validate conflicts first; if conflict-free, clear the invalid entry and add the auto note (no undo frame).
  if (existingEntry?.validity === 'invalid') {
    const conflictingPeers = getConflictingPeerCells(session.state, cell, digit, true);
    // Conflict against a given or valid peer: leave the invalid entry and auto notes untouched and animate conflict.
    if (conflictingPeers.length > 0) {
      return {
        session: {
          ...session,
          lastConflict: createDuplicateConflictFeedback(session, cell, conflictingPeers),
        },
        autoNotesGrid,
        sessionMutated: false,
        autoNotesMutated: false,
      };
    }
    // Conflict-free: add digit if missing (sorted) and clear the invalid entry without modifying manual notes or undoStack.
    if (noteIndex < 0) {
      cellNotes.push(digit);
      cellNotes.sort((a, b) => a - b);
    }
    nextGrid[cell.row]![cell.column] = cellNotes;
    const entries = setEntry(session.state.entries, cell, null);
    const nextSession: GameSession = {
      ...session,
      lastConflict: null,
      lastScoreFeedback: null,
      state: { ...session.state, entries, selectedCell: cell },
    };
    return { session: nextSession, autoNotesGrid: nextGrid, sessionMutated: true, autoNotesMutated: true };
  }

  // Empty cell: removing an existing auto note is always allowed.
  if (noteIndex >= 0) {
    cellNotes.splice(noteIndex, 1);
  } else {
    // Empty cell, adding a new auto note: reject duplicates against givens or valid peer entries.
    const conflictingPeers = getConflictingPeerCells(session.state, cell, digit, true);
    if (conflictingPeers.length > 0) {
      return {
        session: {
          ...session,
          lastConflict: createDuplicateConflictFeedback(session, cell, conflictingPeers),
        },
        autoNotesGrid,
        sessionMutated: false,
        autoNotesMutated: false,
      };
    }
    cellNotes.push(digit);
    cellNotes.sort((a, b) => a - b);
  }

  // Return updated Auto Notes grid only; session.state and undoStack remain unchanged.
  nextGrid[cell.row]![cell.column] = cellNotes;
  return { session, autoNotesGrid: nextGrid, sessionMutated: false, autoNotesMutated: true };
}

/** Clear auto notes on the placed cell and remove only the placed digit from row, column, and box peers. */
export function syncAutoNotesAfterValidEntry(
  autoNotesGrid: NotesGrid,
  geometry: GridGeometry,
  cell: CellPosition,
  digit: number,
): NotesGrid {
  return removeDigitFromPeerNotes(clearCellNotes(autoNotesGrid, cell), geometry, cell, digit);
}

/** Clear auto notes on a single cell while leaving all other cells untouched. */
export function clearAutoNotesForCell(autoNotesGrid: NotesGrid, cell: CellPosition): NotesGrid {
  return clearCellNotes(autoNotesGrid, cell);
}

/** Return true when the currently selected cell can be erased. */
export function canEraseSelectedCell(state: SudokuSessionState, autoNotesGrid: NotesGrid | null = null): boolean {
  const cell = state.selectedCell;
  if (!isSessionStateInProgress(state) || !cell || !isEditable(state, cell)) {
    return false;
  }
  const activeNotes = autoNotesGrid ?? state.notes;
  return state.entries[cell.row]?.[cell.column] !== null || (activeNotes[cell.row]?.[cell.column]?.length ?? 0) > 0;
}

/** Return the last editable cell containing an invalid entry in board order, if any. */
export function findInvalidEntryCell(state: SudokuSessionState): CellPosition | null {
  const size = state.puzzle.geometry.size;
  for (let row = size - 1; row >= 0; row -= 1) {
    for (let column = size - 1; column >= 0; column -= 1) {
      if (state.puzzle.givens[row]?.[column] === null && state.entries[row]?.[column]?.validity === 'invalid') {
        return { row, column };
      }
    }
  }
  return null;
}

/** Return the most recently entered still-invalid editable cell (falling back to last in board order). */
export function findLastInvalidEntryCell(session: GameSession): CellPosition | null {
  const { state, undoStack } = session;
  const size = state.puzzle.geometry.size;

  for (let index = undoStack.length - 1; index >= 0; index -= 1) {
    const prevEntries = undoStack[index]?.entries;
    const nextEntries = index === undoStack.length - 1 ? state.entries : undoStack[index + 1]?.entries;
    if (!prevEntries || !nextEntries) {
      continue;
    }

    for (let row = 0; row < size; row += 1) {
      for (let column = 0; column < size; column += 1) {
        if (state.puzzle.givens[row]?.[column] !== null) {
          continue;
        }
        const currentEntry = state.entries[row]?.[column];
        if (currentEntry?.validity !== 'invalid') {
          continue;
        }
        const nextEntry = nextEntries[row]?.[column];
        const prevEntry = prevEntries[row]?.[column];
        if (
          nextEntry?.validity === 'invalid' &&
          (prevEntry === null || prevEntry?.validity !== 'invalid' || prevEntry.value !== nextEntry.value)
        ) {
          return { row, column };
        }
      }
    }
  }

  return findInvalidEntryCell(state);
}

/** Return true when Erase can clear the selected cell or (when enabled) an invalid board cell. */
export function canEraseAction(
  state: SudokuSessionState,
  allowInvalidFallback = false,
  autoNotesGrid: NotesGrid | null = null,
): boolean {
  if (!isSessionStateInProgress(state)) {
    return false;
  }
  if (canEraseSelectedCell(state, autoNotesGrid)) {
    return true;
  }
  return allowInvalidFallback && findInvalidEntryCell(state) !== null;
}

/** Clear an editable value and its notes. */
export function eraseCell(session: GameSession, cell: CellPosition): GameSession {
  if (!isInProgress(session) || !isEditable(session.state, cell)) {
    return session;
  }
  if (
    session.state.entries[cell.row]?.[cell.column] === null &&
    (session.state.notes[cell.row]?.[cell.column]?.length ?? 0) === 0
  ) {
    return session;
  }

  const entries = setEntry(session.state.entries, cell, null);
  const notes = clearCellNotes(session.state.notes, cell);
  return pushUndoFrame(session, { ...session.state, entries, notes, selectedCell: cell });
}

/** Undo one action. Hint inventory is intentionally not restored. */
export function undoLastAction(session: GameSession): GameSession {
  if (!isInProgress(session) || session.state.autoComplete === 'running' || session.undoStack.length === 0) {
    return session;
  }

  const frame = session.undoStack[session.undoStack.length - 1];
  if (!frame) {
    return session;
  }
  const undoStack = session.undoStack.slice(0, -1);
  return {
    ...session,
    undoStack,
    lastConflict: null,
    lastScoreFeedback: null,
    state: {
      ...session.state,
      entries: frame.entries,
      notes: frame.notes,
      mistakes: frame.mistakes,
      selectedCell: frame.selectedCell,
      undoDepth: undoStack.length,
    },
  };
}

/** Reveal a compatible digit in an editable cell (or auto-pick a solvable empty cell) and spend one held hint. */
export function useSmartHint(
  session: GameSession,
  cell?: CellPosition | null,
  completedAt = Date.now(),
): SmartHintResult {
  if (!isInProgress(session) || session.availableHints <= 0) {
    return { session, hint: null };
  }

  const targetCell = resolveSmartHintCell(session.state, cell ?? null);
  if (!targetCell) {
    return { session, hint: null };
  }

  const boardWithValidEntries = getBoardWithValidEntries(session.state, targetCell);
  let digit: number | null | undefined;
  if (matchesReferenceSolution(boardWithValidEntries, session.state.puzzle)) {
    digit = session.state.puzzle.referenceSolution?.[targetCell.row]?.[targetCell.column];
  } else if (hasTrustedUniqueReference(session.state.puzzle)) {
    // Unique-solution puzzle whose valid entries conflict with referenceSolution cannot be completed.
    return { session, hint: null };
  } else {
    const completion = findCompatibleCompletion(boardWithValidEntries, session.state.puzzle.geometry);
    if (!completion.hasCompletion) {
      return { session, hint: null };
    }
    digit = completion.completion[targetCell.row]?.[targetCell.column];
  }
  if (digit === null || digit === undefined) {
    return { session, hint: null };
  }

  const entry: PlayerEntry = { value: digit, validity: 'valid', source: 'hint' };
  const entries = setEntry(session.state.entries, targetCell, entry);
  const notes = removeDigitFromPeerNotes(
    clearCellNotes(session.state.notes, targetCell),
    session.state.puzzle.geometry,
    targetCell,
    digit,
  );
  const nextState: SudokuSessionState = {
    ...session.state,
    entries,
    notes,
    selectedCell: targetCell,
    hintsUsed: session.state.hintsUsed + 1,
  };
  const completedState = markWinIfComplete(nextState, completedAt);
  const hintCellKey = `${targetCell.row}:${targetCell.column}`;
  const existingCreditedKeys = session.creditedStreakCellKeys ?? [];
  const nextCreditedKeys = existingCreditedKeys.includes(hintCellKey)
    ? existingCreditedKeys
    : [...existingCreditedKeys, hintCellKey];

  return {
    session: {
      ...pushUndoFrame(session, completedState),
      availableHints: session.availableHints - 1,
      creditedStreakCellKeys: nextCreditedKeys,
    },
    hint: {
      cell: targetCell,
      digit,
      explanation: 'This value fits the row, column, and box and preserves a valid completion.',
    },
  };
}

function resolveSmartHintCell(state: SudokuSessionState, cell: CellPosition | null): CellPosition | null {
  if (cell && isEditable(state, cell) && state.entries[cell.row]?.[cell.column]?.validity !== 'valid') {
    return cell;
  }

  const validBoard = getBoardWithValidEntries(state);
  const candidates = calculateCandidates(validBoard, state.puzzle.geometry);
  let bestEmptyCell: CellPosition | null = null;
  let fewestCandidates = Number.POSITIVE_INFINITY;
  let firstInvalidCell: CellPosition | null = null;
  const size = state.puzzle.geometry.size;

  for (let row = 0; row < size; row += 1) {
    for (let column = 0; column < size; column += 1) {
      if (state.puzzle.givens[row]?.[column] !== null) {
        continue;
      }
      const entry = state.entries[row]?.[column];
      if (entry?.validity === 'valid') {
        continue;
      }
      if (entry?.validity === 'invalid') {
        if (!firstInvalidCell) {
          firstInvalidCell = { row, column };
        }
        continue;
      }

      const candidateCount = candidates[row]?.[column]?.length ?? 0;
      if (candidateCount > 0 && candidateCount < fewestCandidates) {
        fewestCandidates = candidateCount;
        bestEmptyCell = { row, column };
      }
    }
  }

  return bestEmptyCell ?? firstInvalidCell;
}

/** Begin Auto Complete only when its correctness threshold is met. */
export function startAutoComplete(session: GameSession): GameSession {
  const { puzzle, entries } = session.state;
  if (
    !isInProgress(session) ||
    session.state.autoComplete !== 'idle' ||
    !isAutoCompleteEligible(puzzle.givens, entries, puzzle.geometry, {
      referenceSolution: puzzle.referenceSolution,
      solutionCount: puzzle.solutionCount,
    })
  ) {
    return session;
  }

  return { ...session, state: { ...session.state, autoComplete: 'running' } };
}

/** Fill every editable cell from a compatible completion and win the session. */
export function finishAutoComplete(session: GameSession, completedAt = Date.now()): GameSession {
  if (session.state.completion.status !== 'in-progress' || session.state.autoComplete !== 'running') {
    return session;
  }

  const { state } = session;
  const boardWithValidEntries = getBoardWithValidEntries(state);
  let solutionBoard: SudokuBoard;
  if (matchesReferenceSolution(boardWithValidEntries, state.puzzle)) {
    solutionBoard = state.puzzle.referenceSolution!;
  } else if (hasTrustedUniqueReference(state.puzzle)) {
    return { ...session, state: { ...state, autoComplete: 'idle' } };
  } else {
    const completion = findCompatibleCompletion(boardWithValidEntries, state.puzzle.geometry);
    if (!completion.hasCompletion) {
      return { ...session, state: { ...state, autoComplete: 'idle' } };
    }
    solutionBoard = completion.completion;
  }

  const existingCreditedKeys = session.creditedStreakCellKeys ?? [];
  const nextCreditedKeys = [...existingCreditedKeys];
  let newlySolvedCells = 0;
  const entries: EntriesGrid = state.entries.map((row, rowIndex) =>
    row.map((entry, columnIndex) => {
      if (state.puzzle.givens[rowIndex]?.[columnIndex] !== null) {
        return null;
      }
      if (entry?.validity === 'valid') {
        return entry;
      }
      const value = solutionBoard[rowIndex]?.[columnIndex];
      if (value === null || value === undefined) {
        return null;
      }
      const cellKey = `${rowIndex}:${columnIndex}`;
      if (!existingCreditedKeys.includes(cellKey)) {
        newlySolvedCells += 1;
        nextCreditedKeys.push(cellKey);
      }
      return { value, validity: 'valid', source: 'auto-complete' };
    }),
  );
  const notes: NotesGrid = state.notes.map((row) => row.map(() => []));
  const autoCompletePoints = newlySolvedCells * getCellScore(state.puzzle.difficulty);

  return {
    ...session,
    lastConflict: null,
    lastScoreFeedback: null,
    creditedStreakCellKeys: newlySolvedCells > 0 ? nextCreditedKeys : existingCreditedKeys,
    state: finalizeWinState(
      {
        ...state,
        entries,
        notes,
        score: state.score + autoCompletePoints,
        autoComplete: 'idle',
      },
      completedAt,
    ),
  };
}

/** Count remaining valid placements needed for each digit 1..size. */
export function getRemainingDigitCounts(state: SudokuSessionState): { digit: number; remaining: number }[] {
  const size = state.puzzle.geometry.size;
  const counts = Array.from({ length: size }, () => 0);

  for (let row = 0; row < size; row += 1) {
    for (let column = 0; column < size; column += 1) {
      const given = state.puzzle.givens[row]?.[column] ?? null;
      const entry = state.entries[row]?.[column] ?? null;
      const digit = given ?? (entry?.validity === 'valid' ? entry.value : null);
      if (digit !== null && digit >= 1 && digit <= size) {
        counts[digit - 1] = (counts[digit - 1] ?? 0) + 1;
      }
    }
  }

  return counts.map((placed, index) => ({
    digit: index + 1,
    remaining: Math.max(0, size - placed),
  }));
}

/** Calculate whole-percentage move accuracy from valid placements and recorded mistakes. */
export function getSessionAccuracy(state: SudokuSessionState): number {
  const size = state.puzzle.geometry.size;
  let validEntries = 0;

  for (let row = 0; row < size; row += 1) {
    for (let column = 0; column < size; column += 1) {
      if (state.puzzle.givens[row]?.[column] === null && state.entries[row]?.[column]?.validity === 'valid') {
        validEntries += 1;
      }
    }
  }

  const totalAttempts = validEntries + state.mistakes;
  if (totalAttempts <= 0) {
    return 100;
  }

  return Math.max(0, Math.min(100, Math.round((validEntries / totalAttempts) * 100)));
}

/** Calculate whole-percentage puzzle completion progress from valid filled cells. */
export function getSessionProgressPercent(state: SudokuSessionState): number {
  const size = state.puzzle.geometry.size;
  let editableCells = 0;
  let validEntries = 0;

  for (let row = 0; row < size; row += 1) {
    for (let column = 0; column < size; column += 1) {
      if (state.puzzle.givens[row]?.[column] === null) {
        editableCells += 1;
        if (state.entries[row]?.[column]?.validity === 'valid') {
          validEntries += 1;
        }
      }
    }
  }

  if (editableCells <= 0) {
    return 100;
  }

  return Math.max(0, Math.min(100, Math.round((validEntries / editableCells) * 100)));
}

function resolveStreakScoring(
  state: SudokuSessionState,
  isValidEntry: boolean,
): Pick<SudokuSessionState, 'score' | 'bonusScore' | 'streakCount' | 'lastCorrectElapsedSeconds'> {
  if (!isValidEntry) {
    return {
      score: Math.max(0, state.score - 10),
      bonusScore: state.bonusScore,
      streakCount: 0,
      lastCorrectElapsedSeconds: null,
    };
  }

  const comboWindowSeconds = getStreakWindowSeconds(state.puzzle.difficulty);
  const withinComboWindow =
    state.lastCorrectElapsedSeconds !== null &&
    state.streakCount > 0 &&
    state.elapsedSeconds >= state.lastCorrectElapsedSeconds &&
    state.elapsedSeconds - state.lastCorrectElapsedSeconds <= comboWindowSeconds;

  const streakCount = withinComboWindow ? state.streakCount + 1 : 1;
  const comboBonus = withinComboWindow ? Math.min(MAX_COMBO_STEP_BONUS, (streakCount - 1) * COMBO_STEP_BONUS) : 0;

  return {
    score: state.score + getCellScore(state.puzzle.difficulty) + comboBonus,
    bonusScore: state.bonusScore + comboBonus,
    streakCount,
    lastCorrectElapsedSeconds: state.elapsedSeconds,
  };
}

function finalizeWinState(state: SudokuSessionState, completedAt: number): SudokuSessionState {
  const wonState: SudokuSessionState = {
    ...state,
    completion: { status: 'won', completedAt, elapsedSeconds: state.elapsedSeconds },
  };
  const bonus = isPerfectWin(wonState) ? getPerfectWinBonus(wonState.puzzle.difficulty) : 0;
  return bonus > 0 ? { ...wonState, score: wonState.score + bonus, bonusScore: wonState.bonusScore + bonus } : wonState;
}

function markWinIfComplete(state: SudokuSessionState, completedAt: number): SudokuSessionState {
  const board = getBoardWithValidEntries(state);
  if (isWinningBoard(board, state.puzzle.geometry)) {
    return finalizeWinState(state, completedAt);
  }
  return state;
}

function hasTrustedUniqueReference(puzzle: SudokuPuzzle): boolean {
  return (
    puzzle.solutionCount === 1 && isValidReferenceForGivens(puzzle.givens, puzzle.referenceSolution, puzzle.geometry)
  );
}

function matchesReferenceSolution(board: (number | null)[][], puzzle: SudokuPuzzle): boolean {
  if (!isValidReferenceForGivens(puzzle.givens, puzzle.referenceSolution, puzzle.geometry)) {
    return false;
  }
  return boardMatchesReference(board, puzzle.referenceSolution, puzzle.geometry.size);
}

function getBoardWithValidEntries(state: SudokuSessionState, omitCell?: CellPosition): (number | null)[][] {
  return state.puzzle.givens.map((row, rowIndex) =>
    row.map((given, columnIndex) => {
      if (given !== null) {
        return given;
      }
      if (omitCell?.row === rowIndex && omitCell.column === columnIndex) {
        return null;
      }
      const entry = state.entries[rowIndex]?.[columnIndex];
      return entry?.validity === 'valid' ? entry.value : null;
    }),
  );
}

function pushUndoFrame(
  session: GameSession,
  state: SudokuSessionState,
  lastConflict: ConflictFeedback | null = null,
): GameSession {
  const frame: UndoFrame = {
    entries: cloneEntries(session.state.entries),
    notes: cloneNotes(session.state.notes),
    mistakes: session.state.mistakes,
    selectedCell: session.state.selectedCell,
  };
  const nextUndoStack = [...session.undoStack, frame];
  const undoStack = nextUndoStack.length > MAX_UNDO_STEPS ? nextUndoStack.slice(-MAX_UNDO_STEPS) : nextUndoStack;
  return {
    ...session,
    undoStack,
    lastConflict,
    lastScoreFeedback: null,
    state: { ...state, undoDepth: undoStack.length },
  };
}

function createDuplicateConflictFeedback(
  session: GameSession,
  cell: CellPosition,
  conflictingPeers: readonly CellPosition[],
): ConflictFeedback {
  return {
    id: (session.lastConflict?.id ?? 0) + 1,
    kind: 'duplicate-conflict',
    enteredCell: cell,
    animatedCells: [cell, ...conflictingPeers],
  };
}

function createConflictFeedback(session: GameSession, cell: CellPosition, digit: number): ConflictFeedback {
  const conflictingPeers = getConflictingPeerCells(session.state, cell, digit);
  if (conflictingPeers.length > 0) {
    return createDuplicateConflictFeedback(session, cell, conflictingPeers);
  }
  return {
    id: (session.lastConflict?.id ?? 0) + 1,
    kind: 'cell-invalid',
    enteredCell: cell,
    animatedCells: [cell],
  };
}

function getConflictingPeerCells(
  state: SudokuSessionState,
  cell: CellPosition,
  digit: number,
  validOnly = false,
): CellPosition[] {
  const size = state.puzzle.geometry.size;
  const box = state.puzzle.geometry.box;
  const firstBoxRow = Math.floor(cell.row / box.rows) * box.rows;
  const firstBoxColumn = Math.floor(cell.column / box.columns) * box.columns;
  const conflicts: CellPosition[] = [];

  for (let row = 0; row < size; row += 1) {
    for (let column = 0; column < size; column += 1) {
      if (row === cell.row && column === cell.column) {
        continue;
      }
      const isPeer =
        row === cell.row ||
        column === cell.column ||
        (row >= firstBoxRow &&
          row < firstBoxRow + box.rows &&
          column >= firstBoxColumn &&
          column < firstBoxColumn + box.columns);
      if (!isPeer) {
        continue;
      }
      const given = state.puzzle.givens[row]?.[column] ?? null;
      const entry = state.entries[row]?.[column] ?? null;
      const value = given ?? (validOnly && entry?.validity !== 'valid' ? null : (entry?.value ?? null));
      if (value === digit) {
        conflicts.push({ row, column });
      }
    }
  }

  return conflicts;
}

function setEntry(entries: EntriesGrid, cell: CellPosition, entry: PlayerEntry | null): EntriesGrid {
  return entries.map((row, rowIndex) =>
    row.map((current, columnIndex) => (rowIndex === cell.row && columnIndex === cell.column ? entry : current)),
  );
}

function clearCellNotes(notes: NotesGrid, cell: CellPosition): NotesGrid {
  return notes.map((row, rowIndex) =>
    row.map((cellNotes, columnIndex) => (rowIndex === cell.row && columnIndex === cell.column ? [] : [...cellNotes])),
  );
}

function removeDigitFromPeerNotes(
  notes: NotesGrid,
  geometry: GridGeometry,
  cell: CellPosition,
  digit: number,
): NotesGrid {
  return notes.map((row, rowIndex) =>
    row.map((cellNotes, columnIndex) => {
      const sharesRowOrColumn = rowIndex === cell.row || columnIndex === cell.column;
      const sharesBox =
        Math.floor(rowIndex / geometry.box.rows) === Math.floor(cell.row / geometry.box.rows) &&
        Math.floor(columnIndex / geometry.box.columns) === Math.floor(cell.column / geometry.box.columns);
      return sharesRowOrColumn || sharesBox ? cellNotes.filter((note) => note !== digit) : [...cellNotes];
    }),
  );
}

function cloneEntries(entries: EntriesGrid): EntriesGrid {
  return entries.map((row) => row.map((entry) => (entry === null ? null : { ...entry })));
}

function cloneNotes(notes: NotesGrid): NotesGrid {
  return notes.map((row) => row.map((cellNotes) => [...cellNotes]));
}

function isEditable(state: SudokuSessionState, cell: CellPosition): boolean {
  return isInBounds(cell, state.puzzle.geometry) && state.puzzle.givens[cell.row]?.[cell.column] === null;
}

function isInBounds(cell: CellPosition, geometry: GridGeometry): boolean {
  return (
    Number.isInteger(cell.row) &&
    Number.isInteger(cell.column) &&
    cell.row >= 0 &&
    cell.column >= 0 &&
    cell.row < geometry.size &&
    cell.column < geometry.size
  );
}

function isValidDigit(digit: number, geometry: GridGeometry): boolean {
  return Number.isInteger(digit) && digit >= 1 && digit <= geometry.size;
}

/** Return true when the session is actively playable and Auto Complete is not running. */
export function isInProgress(session: GameSession): boolean {
  return isSessionStateInProgress(session.state);
}

/** Return true when a session state is actively playable and Auto Complete is not running. */
export function isSessionStateInProgress(state: SudokuSessionState): boolean {
  return state.completion.status === 'in-progress' && state.autoComplete === 'idle';
}

function normalizeMistakeLimit(limit: number | null | undefined): number | null {
  if (limit === null) {
    return null;
  }
  return limit === undefined || !Number.isInteger(limit) || limit < 1 ? DEFAULT_MISTAKE_LIMIT : limit;
}

function normalizeHintBalance(balance: number | undefined): number {
  return balance === undefined || !Number.isInteger(balance) || balance < 0 ? 0 : Math.min(balance, 25);
}
