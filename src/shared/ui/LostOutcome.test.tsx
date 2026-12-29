import { fireEvent, render, screen } from '@testing-library/react-native';
import { createGameSession, enterValue } from '../../domain/sudoku/session';
import type { GridGeometry, SudokuPuzzle } from '../../domain/sudoku/types';
import { themes, type ThemeId } from '../theme/tokens';
import { LostOutcomeModal } from './LostOutcome';

const geometry4: GridGeometry = { size: 4, box: { rows: 2, columns: 2 } };
const puzzle: SudokuPuzzle = {
  id: 'lost-test-4x4',
  geometry: geometry4,
  givens: [
    [1, null, 3, null],
    [3, 4, 1, 2],
    [2, 1, 4, null],
    [4, null, 2, 1],
  ],
  difficulty: 'beginner',
};

function createLostSession() {
  let session = createGameSession(puzzle, { mistakeLimit: 1 });
  // 1 valid entry out of 4 editable cells (25%), then 1 invalid entry triggers loss.
  session = enterValue(session, { row: 0, column: 1 }, 2, 100);
  session = enterValue(session, { row: 0, column: 3 }, 1, 200);
  return session;
}

describe('LostOutcomeModal', () => {
  const themeIds: ThemeId[] = ['default', 'midnight', 'warm-cream', 'sage'];

  it.each(themeIds)(
    'renders Game Over popup, progress bar, encouraging message, and actions for %s theme',
    async (themeId) => {
      const onRestart = jest.fn();
      const onNewGame = jest.fn();
      const onBackToHome = jest.fn();
      const session = createLostSession();

      await render(
        <LostOutcomeModal
          session={session}
          colors={themes[themeId]}
          onRestart={onRestart}
          onNewGame={onNewGame}
          onBackToHome={onBackToHome}
        />,
      );

      expect(screen.getByText('MISTAKE LIMIT REACHED')).toBeTruthy();
      expect(screen.getByText('Game Over')).toBeTruthy();
      expect(screen.getByText('Current Progress')).toBeTruthy();
      expect(screen.getByText('25%')).toBeTruthy();
      expect(screen.getByRole('progressbar').props.accessibilityLabel).toBe('Current Progress');
      expect(screen.getByRole('progressbar').props.accessibilityValue).toEqual({
        min: 0,
        max: 100,
        now: 25,
      });
      expect(screen.getByText(themes[themeId].lost.message)).toBeTruthy();

      await fireEvent.press(screen.getByLabelText('Restart'));
      expect(onRestart).toHaveBeenCalledTimes(1);

      await fireEvent.press(screen.getByLabelText('New Game'));
      expect(onNewGame).toHaveBeenCalledTimes(1);

      await fireEvent.press(screen.getByLabelText('Back to Home'));
      expect(onBackToHome).toHaveBeenCalledTimes(1);
    },
  );
});
