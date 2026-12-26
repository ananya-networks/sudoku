import { act, fireEvent, render, screen } from '@testing-library/react-native';
import * as Haptics from 'expo-haptics';
import { useReducedMotion } from 'react-native-reanimated';
import { createGameSession, enterValue } from '../../domain/sudoku/session';
import type { GridGeometry, SudokuPuzzle } from '../../domain/sudoku/types';
import { themes, type ThemeId } from '../theme/tokens';
import { WinOutcomeView } from './WinOutcome';

let latestLottieProps: {
  loop?: boolean;
  autoPlay?: boolean;
  onAnimationFinish?: (isCancelled: boolean) => void;
  onAnimationFailure?: (error: string) => void;
} | null = null;

jest.mock('expo-router', () => ({
  usePathname: () => '/game',
  Link: ({ children }: { children: React.ReactNode }) => children,
}));

jest.mock('expo-haptics', () => ({
  NotificationFeedbackType: {
    Success: 'success',
    Warning: 'warning',
    Error: 'error',
  },
  notificationAsync: jest.fn(() => Promise.resolve()),
}));

jest.mock('lottie-react-native', () => {
  const { View } = jest.requireActual<typeof import('react-native')>('react-native');
  return function MockLottieView(props: {
    testID?: string;
    loop?: boolean;
    autoPlay?: boolean;
    onAnimationFinish?: (isCancelled: boolean) => void;
    onAnimationFailure?: (error: string) => void;
  }) {
    latestLottieProps = props;
    return <View testID={props.testID ?? 'lottie-view'} />;
  };
});

jest.mock('react-native-reanimated', () => {
  const { View } = jest.requireActual<typeof import('react-native')>('react-native');
  return {
    __esModule: true,
    default: {
      View,
    },
    Easing: {
      in: (fn: (v: number) => number) => fn,
      out: (fn: (v: number) => number) => fn,
      cubic: (v: number) => v,
    },
    cancelAnimation: jest.fn(),
    useAnimatedStyle: (updater: () => Record<string, unknown>) => updater(),
    useReducedMotion: jest.fn(() => false),
    useSharedValue: (initial: number) => {
      let current = initial;
      return {
        value: initial,
        get: () => current,
        set: (next: number | ((prev: number) => number)) => {
          current = typeof next === 'function' ? next(current) : next;
        },
      };
    },
    withSpring: (toValue: number) => toValue,
    withTiming: (toValue: number) => toValue,
  };
});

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
  const themeIds: ThemeId[] = ['default', 'midnight', 'warm-cream', 'sage'];

  beforeEach(() => {
    jest.useFakeTimers();
    jest.clearAllMocks();
    latestLottieProps = null;
    (useReducedMotion as jest.Mock).mockReturnValue(false);
  });

  afterEach(() => {
    jest.useRealTimers();
  });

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
    expect(screen.getByText('155')).toBeTruthy();
    expect(screen.getByText('Bonus +50')).toBeTruthy();
    expect(screen.getByTestId('bonus-celebration-overlay')).toBeTruthy();
    expect(screen.getByTestId('bonus-lottie-animation')).toBeTruthy();
    expect(screen.getByText('+50 PTS')).toBeTruthy();
    expect(screen.getByText('Added to Score')).toBeTruthy();
    expect(latestLottieProps?.loop).toBe(false);
    expect(latestLottieProps?.autoPlay).toBe(true);
    expect(Haptics.notificationAsync).toHaveBeenCalledTimes(1);
    expect(Haptics.notificationAsync).toHaveBeenCalledWith(Haptics.NotificationFeedbackType.Success);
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

    await fireEvent.press(screen.getByLabelText('Home'));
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
    expect(screen.getByText('95')).toBeTruthy();
    expect(screen.queryByText(/Bonus \+/)).toBeNull();
    expect(screen.queryByTestId('bonus-celebration-overlay')).toBeNull();
    expect(Haptics.notificationAsync).not.toHaveBeenCalled();
    expect(screen.getByText('50%')).toBeTruthy();
    expect(screen.getByText('1')).toBeTruthy();
    expect(screen.getByText('2')).toBeTruthy();
  });

  it('auto-removes the bonus animation and PTS overlay once the Lottie animation finishes', async () => {
    const session = createWonSession({ elapsedSeconds: 63, mistakes: 0, hintsUsed: 0 });

    await render(
      <WinOutcomeView
        session={session}
        level={1}
        colors={themes.default}
        onNextPuzzle={jest.fn()}
        onNavigateTab={jest.fn()}
      />,
    );

    expect(screen.getByTestId('bonus-celebration-overlay')).toBeTruthy();
    expect(screen.getByText('+50 PTS')).toBeTruthy();
    expect(screen.getByText('Added to Score')).toBeTruthy();

    await act(async () => {
      latestLottieProps?.onAnimationFinish?.(false);
    });

    await act(async () => {
      jest.advanceTimersByTime(250);
    });

    expect(screen.queryByTestId('bonus-celebration-overlay')).toBeNull();
    expect(screen.queryByText('+50 PTS')).toBeNull();
    expect(screen.queryByText('Added to Score')).toBeNull();
    expect(screen.getByText('Bonus +50')).toBeTruthy();
  });

  it('auto-removes the bonus overlay via fallback timer when reduced motion is enabled', async () => {
    (useReducedMotion as jest.Mock).mockReturnValue(true);
    const session = createWonSession({ elapsedSeconds: 63, mistakes: 0, hintsUsed: 0 });

    await render(
      <WinOutcomeView
        session={session}
        level={1}
        colors={themes.midnight}
        onNextPuzzle={jest.fn()}
        onNavigateTab={jest.fn()}
      />,
    );

    expect(screen.getByTestId('bonus-celebration-overlay')).toBeTruthy();
    expect(screen.queryByTestId('bonus-lottie-animation')).toBeNull();
    expect(screen.getByText('+50 PTS')).toBeTruthy();

    await act(async () => {
      jest.advanceTimersByTime(1400);
    });

    expect(screen.queryByTestId('bonus-celebration-overlay')).toBeNull();
    expect(screen.getByText('Bonus +50')).toBeTruthy();
  });
});
