import { useCallback, useEffect, useMemo, useRef } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import LottieView from 'lottie-react-native';
import Animated, {
  Easing,
  cancelAnimation,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import type { ThemeColors } from '../theme/tokens';
import { borderWidths, radii, shadows, spacing, typography } from '../theme/tokens';

const bonusAnimation = require('../../../assets/bonus-animation.json');

const DEFAULT_LOTTIE_SIZE = 210;
const BONUS_EXIT_DURATION_MS = 220;
const BONUS_REDUCED_MOTION_DURATION_MS = 1400;
const BONUS_FALLBACK_DISMISS_MS = 2600;
const bonusBadgeGradient = ['#FDE047', '#F59E0B', '#D97706'] as const;

export interface BonusCelebrationOverlayProps {
  /** Bonus points awarded; displayed as `+{bonusScore} PTS`. */
  bonusScore: number;
  /** Active theme palette for subtitle pill contrast and drop shadows. */
  colors: ThemeColors;
  /** Called once the one-shot celebration finishes (or times out) so the parent can unmount it. */
  onDismiss: () => void;
  /** Caption displayed below the points pill. Defaults to `'Added to Score'`. */
  subtitle?: string;
  /** Square width and height in points for the Lottie animation. Defaults to `210`. */
  size?: number;
  /** Whether to trigger celebratory haptic feedback when mounted. Defaults to `true`. */
  hapticsEnabled?: boolean;
}

/**
 * Non-blocking centered bonus celebration overlay that plays the gift Lottie once,
 * displays the awarded bonus points, triggers optional haptic feedback, and dismisses itself.
 */
export function BonusCelebrationOverlay({
  bonusScore,
  colors,
  onDismiss,
  subtitle = 'Added to Score',
  size = DEFAULT_LOTTIE_SIZE,
  hapticsEnabled = true,
}: BonusCelebrationOverlayProps) {
  const reduceMotion = useReducedMotion();
  const opacity = useSharedValue(reduceMotion ? 1 : 0);
  const scale = useSharedValue(reduceMotion ? 1 : 0.84);
  const translateY = useSharedValue(reduceMotion ? 0 : 12);

  const isDismissingRef = useRef(false);
  const exitTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const fallbackTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const lottieStyle = useMemo(() => ({ width: size, height: size }), [size]);

  const triggerDismiss = useCallback(() => {
    if (isDismissingRef.current) {
      return;
    }
    isDismissingRef.current = true;
    if (fallbackTimerRef.current !== null) {
      clearTimeout(fallbackTimerRef.current);
      fallbackTimerRef.current = null;
    }

    if (reduceMotion) {
      onDismiss();
      return;
    }

    opacity.set(
      withTiming(0, {
        duration: BONUS_EXIT_DURATION_MS,
        easing: Easing.in(Easing.cubic),
      }),
    );
    scale.set(
      withTiming(0.94, {
        duration: BONUS_EXIT_DURATION_MS,
        easing: Easing.in(Easing.cubic),
      }),
    );
    exitTimerRef.current = setTimeout(onDismiss, BONUS_EXIT_DURATION_MS);
  }, [onDismiss, opacity, reduceMotion, scale]);

  useEffect(() => {
    if (!hapticsEnabled) {
      return;
    }
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
  }, [hapticsEnabled]);

  useEffect(() => {
    if (!reduceMotion) {
      opacity.set(
        withTiming(1, {
          duration: 200,
          easing: Easing.out(Easing.cubic),
        }),
      );
      scale.set(
        withSpring(1, {
          damping: 14,
          stiffness: 180,
        }),
      );
      translateY.set(
        withTiming(0, {
          duration: 240,
          easing: Easing.out(Easing.cubic),
        }),
      );
    }

    const timeoutMs = reduceMotion ? BONUS_REDUCED_MOTION_DURATION_MS : BONUS_FALLBACK_DISMISS_MS;
    fallbackTimerRef.current = setTimeout(triggerDismiss, timeoutMs);

    return () => {
      if (fallbackTimerRef.current !== null) {
        clearTimeout(fallbackTimerRef.current);
        fallbackTimerRef.current = null;
      }
      if (exitTimerRef.current !== null) {
        clearTimeout(exitTimerRef.current);
        exitTimerRef.current = null;
      }
      cancelAnimation(opacity);
      cancelAnimation(scale);
      cancelAnimation(translateY);
    };
  }, [opacity, reduceMotion, scale, translateY, triggerDismiss]);

  const animatedStyle = useAnimatedStyle(() => ({
    opacity: opacity.get(),
    transform: [{ translateY: translateY.get() }, { scale: scale.get() }],
  }));

  const bonusLabel = `+${bonusScore.toLocaleString()} PTS`;

  return (
    <View
      style={[StyleSheet.absoluteFill, styles.overlay]}
      pointerEvents="none"
      testID="bonus-celebration-overlay"
      accessibilityLabel={`Bonus ${bonusLabel} ${subtitle.toLowerCase()}`}
      accessibilityLiveRegion="polite"
    >
      <Animated.View style={[styles.content, animatedStyle]}>
        {!reduceMotion && (
          <LottieView
            testID="bonus-lottie-animation"
            source={bonusAnimation}
            autoPlay
            loop={false}
            resizeMode="contain"
            onAnimationFinish={triggerDismiss}
            onAnimationFailure={triggerDismiss}
            style={lottieStyle}
            webStyle={lottieStyle}
          />
        )}
        <LinearGradient
          colors={bonusBadgeGradient}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={[styles.pointsPill, { shadowColor: colors.shadow }]}
        >
          <Text style={[styles.pointsText, styles.tabularText]}>{bonusLabel}</Text>
        </LinearGradient>
        <View
          style={[
            styles.subtitlePill,
            {
              backgroundColor: colors.surface,
              borderColor: colors.border,
              shadowColor: colors.shadow,
            },
          ]}
        >
          <Text style={[styles.subtitleText, { color: colors.textPrimary }]}>{subtitle}</Text>
        </View>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 10,
  },
  content: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
  },
  pointsPill: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.xs + 2,
    borderRadius: radii.pill,
    ...shadows.modal,
  },
  pointsText: {
    ...typography.heroTitle,
    color: '#3B1700',
    letterSpacing: 0.6,
  },
  subtitlePill: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: radii.pill,
    borderWidth: borderWidths.thin,
    ...shadows.card,
  },
  subtitleText: {
    ...typography.caption,
    fontWeight: '700',
  },
  tabularText: {
    fontVariant: ['tabular-nums'],
  },
});
