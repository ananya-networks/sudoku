/** Supported Sudoku board sizes for the UI-independent engine. */
export type GridSize = 4 | 6 | 8 | 9;

/** The dimensions of one rectangular box in a Sudoku grid. */
export interface BoxDimensions {
  readonly rows: number;
  readonly columns: number;
}

/** A supported board shape, including its box geometry. */
export interface GridGeometry {
  readonly size: GridSize;
  readonly box: BoxDimensions;
}

/** A value on the board. Runtime inputs still need range and shape validation. */
export type SudokuDigit = number;
export type CellValue = SudokuDigit | null;
export type SudokuGrid<T> = readonly (readonly T[])[];
export type SudokuBoard = SudokuGrid<CellValue>;
export type CandidateGrid = SudokuGrid<readonly SudokuDigit[]>;

/** Zero-based coordinates used by engine operations and session actions. */
export interface CellPosition {
  readonly row: number;
  readonly column: number;
}

export type SudokuUnitKind = 'row' | 'column' | 'box';

export interface SudokuConflict {
  readonly digit: SudokuDigit;
  readonly unit: SudokuUnitKind;
  readonly cells: readonly CellPosition[];
}

export interface BoardValidationResult {
  readonly isValid: boolean;
  readonly conflicts: readonly SudokuConflict[];
  readonly invalidCells: readonly CellPosition[];
}

/** Result of checking whether the current entries admit any valid completion. */
export type CompatibleCompletionResult =
  { readonly hasCompletion: false } | { readonly hasCompletion: true; readonly completion: SudokuBoard };

/** Notes are kept per cell and do not participate in Sudoku validation. */
export type NotesGrid = SudokuGrid<readonly SudokuDigit[]>;

export const DIFFICULTY_MODES = ['beginner', 'easy', 'medium', 'hard', 'expert', 'extreme'] as const;

export type DifficultyMode = (typeof DIFFICULTY_MODES)[number];

/** Canonical solver tags used by the bundled puzzle catalog. */
export type SolvingTechnique =
  | 'full-house'
  | 'naked-single'
  | 'hidden-single'
  | 'pointing'
  | 'claiming'
  | 'naked-pair'
  | 'naked-triple'
  | 'hidden-pair'
  | 'hidden-triple'
  | 'x-wing'
  | 'skyscraper'
  | 'swordfish'
  | 'xy-wing'
  | 'xyz-wing'
  | 'unique-rectangle'
  | 'jellyfish'
  | 'w-wing';

export interface PuzzleRating {
  readonly score: number;
  /** Techniques encountered by the rating solver, in solve order. */
  readonly techniques: readonly SolvingTechnique[];
  readonly hardestTechnique: SolvingTechnique;
}

/** Immutable catalog data. The solution is reference metadata, not the win rule. */
export interface SudokuPuzzle {
  readonly id: string;
  readonly geometry: GridGeometry;
  readonly givens: SudokuBoard;
  readonly difficulty: DifficultyMode;
  readonly rating?: PuzzleRating;
  /** Optional canonical solution for catalog integrity checks and hints. */
  readonly referenceSolution?: SudokuBoard;
  /** Verified solution count when proven by the generator (1 = unique solution). */
  readonly solutionCount?: number;
}

export type EntryValidity = 'valid' | 'invalid';
export type EntrySource = 'player' | 'hint' | 'auto-complete';

export interface PlayerEntry {
  readonly value: SudokuDigit;
  readonly validity: EntryValidity;
  readonly source: EntrySource;
}

/** Entries align with the puzzle grid; null means no player value in that cell. */
export type EntriesGrid = SudokuGrid<PlayerEntry | null>;

export type CompletionState =
  | { readonly status: 'in-progress' }
  | { readonly status: 'won'; readonly completedAt: number; readonly elapsedSeconds: number }
  | { readonly status: 'lost'; readonly completedAt: number; readonly reason: 'mistake-limit' }
  | { readonly status: 'abandoned'; readonly completedAt: number };

export type AutoCompleteState = 'idle' | 'running';

export type ConflictFeedbackKind = 'duplicate-conflict' | 'cell-invalid';

/** Transient move-level conflict target data for one-shot UI feedback. */
export interface ConflictFeedback {
  readonly id: number;
  readonly kind: ConflictFeedbackKind;
  readonly enteredCell: CellPosition;
  readonly animatedCells: readonly CellPosition[];
}

/** Transient move-level score gain data for floating popup feedback. */
export interface ScoreFeedback {
  readonly id: number;
  readonly cell: CellPosition;
  readonly amount: number;
}

/** UI-independent snapshot consumed by screens and persistence. */
export interface SudokuSessionState {
  readonly puzzle: SudokuPuzzle;
  readonly entries: EntriesGrid;
  readonly notes: NotesGrid;
  readonly selectedCell: CellPosition | null;
  readonly mistakes: number;
  readonly mistakeLimit: number | null;
  readonly score: number;
  readonly bonusScore: number;
  readonly streakCount: number;
  readonly lastCorrectElapsedSeconds: number | null;
  readonly elapsedSeconds: number;
  readonly hintsUsed: number;
  readonly undoDepth: number;
  readonly autoComplete: AutoCompleteState;
  readonly completion: CompletionState;
}

/** Puzzle rotation is independent for each difficulty. */
export interface DifficultyProgress {
  readonly difficulty: DifficultyMode;
  /** Puzzle IDs already assigned during the current no-repeat cycle. */
  readonly usedPuzzleIds: readonly string[];
  /** Kept assigned through a loss so Restart can replay the same puzzle. */
  readonly assignedPuzzleId: string | null;
}

/** Per-difficulty summary stats matching the Version 1 v1_game_status table. */
export interface ModeGameStatus {
  readonly mode: DifficultyMode;
  readonly gamesWon: number;
  readonly perfectWins: number;
  readonly bestTimeSeconds: number | null;
}
