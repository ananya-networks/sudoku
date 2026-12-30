import { fireEvent, render, screen } from '@testing-library/react-native';
import { CELL_SCORE, createGameSession, enterValue, PERFECT_WIN_BONUS } from '../../domain/sudoku/session';
import type { GridGeometry, SudokuPuzzle } from '../../domain/sudoku/types';
import { themes, type ThemeId } from '../theme/tokens';
import { WinOutcomeView } from './WinOutcome';

jest.mock('expo-router', () => ({
  usePathname: () => '/game',
  Link: ({ children }: { children: React.ReactNode }) => children,
}));

const geometry4: GridGeometry = { size: 4, box: { rows: 2, columns: 2 } };
const puzzle: SudokuPuzzle = {
  id: 'win-test-4x4',
  geometry: geometry4,
  givens: [
    [1, null, 3, 4],
    [3, 4, 1, 2],
    [2, 1, 4, 3],
    [4, 3, 2, 1],
  ],
  difficulty: 'beginner',
};

function createWonSession({
  elapsedSeconds = 63,
  mistakes = 0,
  hintsUsed = 0,
}: {
  elapsedSeconds?: number;
  mistakes?: number;
  hintsUsed?: number;
} = {}) {
  let session = createGameSession(puzzle);
  if (mistakes > 0) {
    session = enterValue(session, { row: 0, column: 1 }, 1, 100);
  }
  session = enterValue(session, { row: 0, column: 1 }, 2, 200);
  return {
    ...session,
    state: {
      ...session.state,
      elapsedSeconds,
      hintsUsed,
      completion: { status: 'won' as const, completedAt: 200, elapsedSeconds },
    },
  };
}

describe('WinOutcomeView', () => {
  const themeIds: ThemeId[] = Object.keys(themes) as ThemeId[];

  it.each(themeIds)('renders win summary, Next Puzzle, and bottom tabs for %s theme', async (themeId) => {
    const onNextPuzzle = jest.fn();
    const onNavigateTab = jest.fn();
    const session = createWonSession({ elapsedSeconds: 63, mistakes: 0, hintsUsed: 0 });

    await render(
      <WinOutcomeView
        session={session}
        level={1}
        colors={themes[themeId]}
        onNextPuzzle={onNextPuzzle}
        onNavigateTab={onNavigateTab}
      />,
    );

    expect(screen.getByLabelText('Gold trophy cup')).toBeTruthy();
    expect(screen.getByText('LIGHTNING FAST!')).toBeTruthy();
    expect(screen.getByText('Beginner • Lv 1')).toBeTruthy();
    expect(screen.getByText('TIME')).toBeTruthy();
    expect(screen.getByText('01:03')).toBeTruthy();
    expect(screen.getByText('SCORE')).toBeTruthy();
    expect(screen.getByText(String(CELL_SCORE.beginner + PERFECT_WIN_BONUS.beginner))).toBeTruthy();
    expect(screen.getByText(`Bonus: +${PERFECT_WIN_BONUS.beginner} pts`)).toBeTruthy();
    expect(screen.getByText(/added to score/i)).toBeTruthy();
    expect(screen.getByText('100%')).toBeTruthy();
    expect(screen.getByText('Accuracy')).toBeTruthy();
    expect(screen.getByText('Mistakes')).toBeTruthy();
    expect(screen.getByText('Hints Used')).toBeTruthy();

    // Excluded items from win.png
    expect(screen.queryByText(/WEEKLY BEST/i)).toBeNull();
    expect(screen.queryByText(/TOP 30% WORLDWIDE/i)).toBeNull();
    expect(screen.queryByText(/Global Tournament Ranking/i)).toBeNull();
    expect(screen.queryByText(/CHALLENGE REWARDS/i)).toBeNull();

    await fireEvent.press(screen.getByLabelText('Next Puzzle'));
    expect(onNextPuzzle).toHaveBeenCalledTimes(1);

    const homeTab = screen.getByLabelText('Home');
    expect(homeTab.props.accessibilityState?.selected).toBe(false);
    await fireEvent.press(homeTab);
    expect(onNavigateTab).toHaveBeenCalledWith('/');

    await fireEvent.press(screen.getByLabelText('Personal'));
    expect(onNavigateTab).toHaveBeenCalledWith('/profile');

    const exploreTab = screen.getByLabelText('Explore');
    expect(exploreTab.props.accessibilityState?.disabled).toBe(true);
  });

  it('displays computed accuracy, mistakes, and hints used when mistakes or hints occur', async () => {
    const session = createWonSession({ elapsedSeconds: 245, mistakes: 1, hintsUsed: 2 });

    await render(
      <WinOutcomeView
        session={session}
        level={3}
        colors={themes['warm-cream']}
        onNextPuzzle={jest.fn()}
        onNavigateTab={jest.fn()}
      />,
    );

    expect(screen.getByText('WELL PLAYED!')).toBeTruthy();
    expect(screen.getByText('Beginner • Lv 3')).toBeTruthy();
    expect(screen.getByText('04:05')).toBeTruthy();
    expect(screen.getByText(String(CELL_SCORE.beginner))).toBeTruthy();
    expect(screen.queryByText(/Bonus:/i)).toBeNull();
    expect(screen.queryByText(/added to score/i)).toBeNull();
    expect(screen.getByText('50%')).toBeTruthy();
    expect(screen.getByText('1')).toBeTruthy();
    expect(screen.getByText('2')).toBeTruthy();
  });
});
