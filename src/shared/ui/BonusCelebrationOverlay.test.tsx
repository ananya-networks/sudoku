import { act, render, screen } from '@testing-library/react-native';
import * as Haptics from 'expo-haptics';
import { useReducedMotion } from 'react-native-reanimated';
import { themes } from '../theme/tokens';
import { BonusCelebrationOverlay } from './BonusCelebrationOverlay';

let latestLottieProps: {
  loop?: boolean;
  autoPlay?: boolean;
  style?: { width: number; height: number };
  webStyle?: { width: number; height: number };
  onAnimationFinish?: (isCancelled: boolean) => void;
  onAnimationFailure?: (error: string) => void;
} | null = null;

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
    style?: { width: number; height: number };
    webStyle?: { width: number; height: number };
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

describe('BonusCelebrationOverlay', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    jest.clearAllMocks();
    latestLottieProps = null;
    (useReducedMotion as jest.Mock).mockReturnValue(false);
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('plays once, triggers success haptic, and dismisses after onAnimationFinish', async () => {
    const onDismiss = jest.fn();

    await render(<BonusCelebrationOverlay bonusScore={125} colors={themes.default} onDismiss={onDismiss} />);

    expect(screen.getByTestId('bonus-celebration-overlay')).toBeTruthy();
    expect(screen.getByTestId('bonus-lottie-animation')).toBeTruthy();
    expect(screen.getByText('+125 PTS')).toBeTruthy();
    expect(screen.getByText('Added to Score')).toBeTruthy();
    expect(latestLottieProps?.loop).toBe(false);
    expect(latestLottieProps?.autoPlay).toBe(true);
    expect(Haptics.notificationAsync).toHaveBeenCalledTimes(1);

    await act(async () => {
      latestLottieProps?.onAnimationFinish?.(false);
    });
    expect(onDismiss).not.toHaveBeenCalled();

    await act(async () => {
      jest.advanceTimersByTime(220);
    });
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });

  it('supports custom subtitle, size, and disabling haptics', async () => {
    const onDismiss = jest.fn();

    await render(
      <BonusCelebrationOverlay
        bonusScore={1000}
        colors={themes.sage}
        subtitle="Streak Bonus!"
        size={160}
        hapticsEnabled={false}
        onDismiss={onDismiss}
      />,
    );

    expect(screen.getByText('+1,000 PTS')).toBeTruthy();
    expect(screen.getByText('Streak Bonus!')).toBeTruthy();
    expect(latestLottieProps?.style).toEqual({ width: 160, height: 160 });
    expect(latestLottieProps?.webStyle).toEqual({ width: 160, height: 160 });
    expect(Haptics.notificationAsync).not.toHaveBeenCalled();

    await act(async () => {
      latestLottieProps?.onAnimationFailure?.('load-failed');
      jest.advanceTimersByTime(220);
    });
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });

  it('auto-dismisses cleanly via fallback timer when reduced motion is enabled', async () => {
    (useReducedMotion as jest.Mock).mockReturnValue(true);
    const onDismiss = jest.fn();

    await render(<BonusCelebrationOverlay bonusScore={75} colors={themes.midnight} onDismiss={onDismiss} />);

    expect(screen.queryByTestId('bonus-lottie-animation')).toBeNull();
    expect(screen.getByText('+75 PTS')).toBeTruthy();

    await act(async () => {
      jest.advanceTimersByTime(1400);
    });
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });
});
