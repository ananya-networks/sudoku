import { useEffect, useState } from 'react';
import { AccessibilityInfo, Animated, Image, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { ArrowRight, Lightbulb, Target, Timer, Trophy, X } from 'lucide-react-native';
import { getSessionAccuracy, type GameSession } from '../../domain/sudoku/session';
import type { DifficultyMode } from '../../domain/sudoku/types';
import type { ThemeColors } from '../theme/tokens';
import { radii, spacing } from '../theme/tokens';
import { AppScreen } from './AppScreen';
import { BottomNavigation } from './BottomNavigation';
import { formatTime } from './GameComponents';

const goldCupImage = require('../../../assets/gold-cup.png');

const difficultyLabels: Record<DifficultyMode, string> = {
  beginner: 'Beginner',
  easy: 'Easy',
  medium: 'Medium',
  hard: 'Hard',
  expert: 'Expert',
  extreme: 'Extreme',
};

interface ConfettiSpec {
  readonly dx: number;
  readonly dy: number;
  readonly size: number;
  readonly rotate: string;
  readonly colorIndex: number;
}

const confettiSpecs: readonly ConfettiSpec[] = [
  { dx: -82, dy: -46, size: 8, rotate: '-20deg', colorIndex: 0 },
  { dx: -66, dy: 20, size: 7, rotate: '18deg', colorIndex: 1 },
  { dx: -94, dy: -6, size: 6, rotate: '35deg', colorIndex: 2 },
  { dx: 82, dy: -44, size: 8, rotate: '24deg', colorIndex: 1 },
  { dx: 68, dy: 24, size: 7, rotate: '-18deg', colorIndex: 3 },
  { dx: 96, dy: -4, size: 6, rotate: '-32deg', colorIndex: 0 },
  { dx: -34, dy: -74, size: 6, rotate: '12deg', colorIndex: 3 },
  { dx: 38, dy: -72, size: 6, rotate: '-14deg', colorIndex: 2 },
];

function getWinHeadline(elapsedSeconds: number, mistakes: number, hintsUsed: number) {
  if (mistakes === 0 && hintsUsed === 0 && elapsedSeconds <= 180) {
    return {
      title: 'LIGHTNING FAST!',
      subtitle: 'Skilled and flawless — well played!',
    };
  }
  if (mistakes === 0 && hintsUsed === 0) {
    return {
      title: 'FLAWLESS VICTORY!',
      subtitle: 'Solved without a single mistake or hint.',
    };
  }
  if (mistakes === 0) {
    return {
      title: 'CLEAN SOLVE!',
      subtitle: 'Steady focus from start to finish.',
    };
  }
  return {
    title: 'WELL PLAYED!',
    subtitle: 'Puzzle solved — ready for the next one?',
  };
}

export interface WinOutcomeViewProps {
  session: GameSession;
  level: number;
  colors: ThemeColors;
  onNextPuzzle: () => void;
  onNavigateTab: (href: '/' | '/profile') => void;
}

export function WinOutcomeView({ session, level, colors, onNextPuzzle, onNavigateTab }: WinOutcomeViewProps) {
  const { state } = session;
  const winColors = colors.win;
  const accuracy = getSessionAccuracy(state);
  const { title, subtitle } = getWinHeadline(state.elapsedSeconds, state.mistakes, state.hintsUsed);
  const difficultyLabel = difficultyLabels[state.puzzle.difficulty];
  const [reduceMotion, setReduceMotion] = useState(false);
  const [heroScale] = useState(() => new Animated.Value(0.75));
  const [heroOpacity] = useState(() => new Animated.Value(0));
  const [confettiProgress] = useState(() => new Animated.Value(0));

  useEffect(() => {
    let mounted = true;
    AccessibilityInfo.isReduceMotionEnabled?.()
      .then((enabled) => {
        if (mounted) setReduceMotion(Boolean(enabled));
      })
      .catch(() => {});
    const subscription = AccessibilityInfo.addEventListener?.('reduceMotionChanged', (enabled) => {
      setReduceMotion(Boolean(enabled));
    });
    return () => {
      mounted = false;
      subscription?.remove?.();
    };
  }, []);

  useEffect(() => {
    if (reduceMotion) {
      heroScale.setValue(1);
      heroOpacity.setValue(1);
      confettiProgress.setValue(1);
      return;
    }

    const useNativeDriver = Platform.OS !== 'web';
    heroScale.setValue(0.72);
    heroOpacity.setValue(0);
    confettiProgress.setValue(0);

    const animation = Animated.parallel([
      Animated.timing(heroOpacity, {
        toValue: 1,
        duration: 280,
        useNativeDriver,
      }),
      Animated.spring(heroScale, {
        toValue: 1,
        friction: 6,
        tension: 70,
        useNativeDriver,
      }),
      Animated.timing(confettiProgress, {
        toValue: 1,
        duration: 550,
        useNativeDriver,
      }),
    ]);
    animation.start();

    return () => {
      animation.stop();
    };
  }, [confettiProgress, heroOpacity, heroScale, reduceMotion, state.puzzle.id]);

  const cardSurfaceStyle = {
    backgroundColor: winColors.cardBg,
    borderColor: winColors.cardBorder,
    shadowColor: colors.shadow,
  };

  return (
    <AppScreen
      backgroundColor={winColors.heroGradient[2]}
      backgroundGradient={winColors.heroGradient}
      contentGap={spacing.md}
      footer={
        <BottomNavigation
          activeHref="/"
          onTabPress={onNavigateTab}
          colors={{
            surface: winColors.navBg,
            border: winColors.navBorder,
            accent: winColors.navActive,
            textSecondary: winColors.navInactive,
            disabled: winColors.navDisabled,
          }}
        />
      }
    >
      <View style={styles.heroSection}>
        <View style={styles.trophyStage}>
          {confettiSpecs.map((piece, index) => {
            const confettiColor = winColors.confettiColors[piece.colorIndex % winColors.confettiColors.length];
            const translateX = confettiProgress.interpolate({
              inputRange: [0, 1],
              outputRange: [0, piece.dx],
            });
            const translateY = confettiProgress.interpolate({
              inputRange: [0, 1],
              outputRange: [0, piece.dy],
            });
            const opacity = confettiProgress.interpolate({
              inputRange: [0, 0.25, 1],
              outputRange: [0, 1, 0.85],
            });
            return (
              <Animated.View
                key={index}
                pointerEvents="none"
                style={[
                  styles.confettiPiece,
                  {
                    width: piece.size,
                    height: piece.size * 1.4,
                    backgroundColor: confettiColor,
                    opacity,
                    transform: [{ translateX }, { translateY }, { rotate: piece.rotate }],
                  },
                ]}
              />
            );
          })}

          <Animated.View
            style={[
              styles.trophyWrap,
              {
                opacity: heroOpacity,
                transform: [{ scale: heroScale }],
              },
            ]}
          >
            <Image
              source={goldCupImage}
              style={styles.trophyImage}
              resizeMode="contain"
              accessibilityLabel="Gold trophy cup"
            />
          </Animated.View>
        </View>

        <Text style={[styles.headline, { color: winColors.headline }]}>{title}</Text>
        <Text style={[styles.subtitle, { color: winColors.subtitle }]}>{subtitle}</Text>
        <View style={[styles.modePill, { backgroundColor: winColors.pillBg }]}>
          <Text style={[styles.modePillText, { color: winColors.pillText }]}>
            {difficultyLabel} • Lv {level}
          </Text>
        </View>
      </View>

      <View style={styles.cardsStack}>
        <View style={[styles.primaryStatCard, cardSurfaceStyle]}>
          <View style={styles.statTextColumn}>
            <Text style={[styles.cardEyebrow, { color: winColors.textSecondary }]}>TIME</Text>
            <Text style={[styles.primaryStatValue, styles.tabularText, { color: winColors.textPrimary }]}>
              {formatTime(state.elapsedSeconds)}
            </Text>
          </View>
          <View style={[styles.statBadgeCircle, { backgroundColor: winColors.pillBg }]}>
            <Timer size={26} color={winColors.headline} strokeWidth={2} />
          </View>
        </View>

        <View style={[styles.primaryStatCard, cardSurfaceStyle]}>
          <View style={styles.statTextColumn}>
            <Text style={[styles.cardEyebrow, { color: winColors.textSecondary }]}>SCORE</Text>
            <Text style={[styles.primaryStatValue, styles.tabularText, { color: winColors.textPrimary }]}>
              {state.score.toLocaleString()}
            </Text>
          </View>
          <View style={[styles.statBadgeCircle, { backgroundColor: `${colors.difficultyAccents.medium}22` }]}>
            <Trophy size={24} color={colors.difficultyAccents.medium} strokeWidth={2} />
          </View>
        </View>

        <View style={[styles.metricsCard, cardSurfaceStyle]}>
          <View style={styles.metricColumn}>
            <View style={[styles.metricIconCircle, { backgroundColor: winColors.pillBg }]}>
              <Target size={16} color={winColors.headline} strokeWidth={2.2} />
            </View>
            <View style={styles.metricTextGroup}>
              <Text style={[styles.metricValue, styles.tabularText, { color: winColors.textPrimary }]}>
                {accuracy}%
              </Text>
              <Text style={[styles.metricLabel, { color: winColors.textSecondary }]} numberOfLines={1}>
                Accuracy
              </Text>
            </View>
          </View>

          <View style={[styles.metricDivider, { backgroundColor: winColors.cardBorder }]} />

          <View style={styles.metricColumn}>
            <View style={[styles.metricIconCircle, { backgroundColor: `${colors.error}1A` }]}>
              <X size={16} color={colors.error} strokeWidth={2.5} />
            </View>
            <View style={styles.metricTextGroup}>
              <Text style={[styles.metricValue, styles.tabularText, { color: winColors.textPrimary }]}>
                {state.mistakes}
              </Text>
              <Text style={[styles.metricLabel, { color: winColors.textSecondary }]} numberOfLines={1}>
                Mistakes
              </Text>
            </View>
          </View>

          <View style={[styles.metricDivider, { backgroundColor: winColors.cardBorder }]} />

          <View style={styles.metricColumn}>
            <View style={[styles.metricIconCircle, { backgroundColor: `${colors.difficultyAccents.medium}22` }]}>
              <Lightbulb size={16} color={colors.difficultyAccents.medium} strokeWidth={2.2} />
            </View>
            <View style={styles.metricTextGroup}>
              <Text style={[styles.metricValue, styles.tabularText, { color: winColors.textPrimary }]}>
                {state.hintsUsed}
              </Text>
              <Text style={[styles.metricLabel, { color: winColors.textSecondary }]} numberOfLines={1}>
                Hints Used
              </Text>
            </View>
          </View>
        </View>
      </View>

      <View style={styles.ctaWrap}>
        <Pressable
          onPress={onNextPuzzle}
          accessibilityRole="button"
          accessibilityLabel="Next Puzzle"
          style={({ pressed }) => [styles.ctaPress, pressed && { opacity: 0.85 }]}
        >
          <LinearGradient
            colors={winColors.ctaGradient}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={styles.ctaGradient}
          >
            <Text style={[styles.ctaLabel, { color: winColors.ctaText }]}>NEXT PUZZLE</Text>
            <ArrowRight size={18} color={winColors.ctaText} strokeWidth={2.5} />
          </LinearGradient>
        </Pressable>
      </View>
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  heroSection: {
    alignItems: 'center',
    paddingTop: spacing.xs,
    gap: spacing.xs,
  },
  trophyStage: {
    width: 210,
    height: 156,
    alignItems: 'center',
    justifyContent: 'center',
  },
  trophyWrap: {
    width: 152,
    height: 152,
    alignItems: 'center',
    justifyContent: 'center',
  },
  trophyImage: {
    width: 152,
    height: 152,
  },
  confettiPiece: {
    position: 'absolute',
    borderRadius: 2,
  },
  headline: {
    fontSize: 28,
    lineHeight: 34,
    fontWeight: '800',
    letterSpacing: 0.6,
    textAlign: 'center',
  },
  subtitle: {
    fontSize: 15,
    lineHeight: 22,
    fontWeight: '500',
    textAlign: 'center',
  },
  modePill: {
    marginTop: spacing.xs,
    paddingHorizontal: 14,
    paddingVertical: 5,
    borderRadius: 999,
  },
  modePillText: {
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '600',
  },
  cardsStack: {
    gap: spacing.sm,
    marginTop: spacing.xs,
  },
  primaryStatCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.md,
    paddingVertical: 14,
    borderWidth: 1,
    borderRadius: radii.card,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 6,
    elevation: 2,
  },
  statTextColumn: {
    gap: 2,
  },
  cardEyebrow: {
    fontSize: 12,
    lineHeight: 16,
    fontWeight: '600',
    letterSpacing: 0.7,
  },
  primaryStatValue: {
    fontSize: 28,
    lineHeight: 34,
    fontWeight: '700',
  },
  statBadgeCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  metricsCard: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.sm,
    paddingVertical: 14,
    borderWidth: 1,
    borderRadius: radii.card,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 6,
    elevation: 2,
  },
  metricColumn: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    paddingHorizontal: 2,
  },
  metricIconCircle: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  metricTextGroup: {
    minWidth: 0,
    flexShrink: 1,
  },
  metricValue: {
    fontSize: 16,
    lineHeight: 20,
    fontWeight: '700',
  },
  metricLabel: {
    fontSize: 11,
    lineHeight: 14,
    fontWeight: '500',
  },
  metricDivider: {
    width: 1,
    height: 30,
  },
  tabularText: {
    fontVariant: ['tabular-nums'],
  },
  ctaWrap: {
    marginTop: 'auto',
    paddingTop: spacing.xs,
  },
  ctaPress: {
    borderRadius: radii.control + 2,
    overflow: 'hidden',
  },
  ctaGradient: {
    minHeight: 54,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    borderRadius: radii.control + 2,
  },
  ctaLabel: {
    fontSize: 16,
    lineHeight: 20,
    fontWeight: '700',
    letterSpacing: 0.6,
  },
});
