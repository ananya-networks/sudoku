import { DIFFICULTY_MODES, type DifficultyMode, type ModeGameStatus, type SudokuSessionState } from './types';

/** Create empty per-mode statistics matching the initial v1_game_status row. */
export function createModeGameStatus(mode: DifficultyMode): ModeGameStatus {
  return {
    mode,
    gamesWon: 0,
    perfectWins: 0,
    bestTimeSeconds: null,
  };
}

/** Initialize empty statistics for every supported Version 1 difficulty mode. */
export function createInitialGameStatusByMode(): Record<DifficultyMode, ModeGameStatus> {
  return Object.fromEntries(DIFFICULTY_MODES.map((mode) => [mode, createModeGameStatus(mode)])) as Record<
    DifficultyMode,
    ModeGameStatus
  >;
}

/** A win is perfect only when solved with zero mistakes and zero Smart Hints. */
export function isPerfectWin(state: Pick<SudokuSessionState, 'mistakes' | 'hintsUsed' | 'completion'>): boolean {
  return state.completion.status === 'won' && state.mistakes === 0 && state.hintsUsed === 0;
}

/**
 * Update per-mode statistics for a completed attempt. Lost and abandoned
 * attempts are intentionally ignored per Section 4.10.
 */
export function recordGameOutcomeStatus(
  current: ModeGameStatus,
  sessionState: Pick<SudokuSessionState, 'mistakes' | 'hintsUsed' | 'completion'>,
): ModeGameStatus {
  if (sessionState.completion.status !== 'won') {
    return current;
  }

  const elapsedSeconds = Number.isFinite(sessionState.completion.elapsedSeconds)
    ? Math.max(0, Math.trunc(sessionState.completion.elapsedSeconds))
    : 0;

  return {
    ...current,
    gamesWon: current.gamesWon + 1,
    perfectWins: current.perfectWins + (isPerfectWin(sessionState) ? 1 : 0),
    bestTimeSeconds:
      current.bestTimeSeconds === null ? elapsedSeconds : Math.min(current.bestTimeSeconds, elapsedSeconds),
  };
}
