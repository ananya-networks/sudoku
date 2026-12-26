import { useCallback, useState } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { ArrowRight, Lightbulb, Target, Timer, Trophy, X } from 'lucide-react-native';
import { getSessionAccuracy, type GameSession } from '../../domain/sudoku/session';
import type { DifficultyMode } from '../../domain/sudoku/types';
import type { ThemeColors } from '../theme/tokens';
import { borderWidths, radii, shadows, sizes, spacing, typography } from '../theme/tokens';
import { AppScreen } from './AppScreen';
import { BonusCelebrationOverlay } from './BonusCelebrationOverlay';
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
  const completedAt = state.completion?.status === 'won' ? state.completion.completedAt : 0;
  const celebrationKey = `${state.puzzle.id}:${completedAt}:${state.bonusScore}`;
  const [dismissedKey, setDismissedKey] = useState<string | null>(null);
  const showBonusOverlay = state.bonusScore > 0 && dismissedKey !== celebrationKey;

  const handleDismissBonus = useCallback(() => {
    setDismissedKey(celebrationKey);
  }, [celebrationKey]);

  const cardSurfaceStyle = {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    shadowColor: colors.shadow,
  };

  return (
    <View style={styles.screenRoot}>
      <AppScreen
        colors={colors}
        contentGap={spacing.md}
        footer={<BottomNavigation colors={colors} activeHref="/" onTabPress={onNavigateTab} />}
      >
        <View style={styles.heroSection}>
          <View style={styles.trophyWrap}>
            <Image
              source={goldCupImage}
              style={styles.trophyImage}
              resizeMode="contain"
              accessibilityLabel="Gold trophy cup"
            />
          </View>

          <Text style={[styles.headline, { color: winColors.headline }]}>{title}</Text>
          <Text style={[styles.subtitle, { color: colors.textSecondary }]}>{subtitle}</Text>
          <View style={[styles.modePill, { backgroundColor: winColors.pillBg }]}>
            <Text style={[styles.modePillText, { color: colors.textPrimary }]}>
              {difficultyLabel} • Lv {level}
            </Text>
          </View>
        </View>

        <View style={styles.cardsStack}>
          <View style={[styles.primaryStatCard, cardSurfaceStyle]}>
            <View style={styles.statTextColumn}>
              <Text style={[styles.cardEyebrow, { color: colors.textSecondary }]}>TIME</Text>
              <Text style={[styles.primaryStatValue, styles.tabularText, { color: colors.textPrimary }]}>
                {formatTime(state.elapsedSeconds)}
              </Text>
            </View>
            <View style={[styles.statBadgeCircle, { backgroundColor: winColors.pillBg }]}>
              <Timer size={26} color={winColors.headline} strokeWidth={2} />
            </View>
          </View>

          <View style={[styles.primaryStatCard, cardSurfaceStyle]}>
            <View style={styles.statTextColumn}>
              <Text style={[styles.cardEyebrow, { color: colors.textSecondary }]}>SCORE</Text>
              <Text style={[styles.primaryStatValue, styles.tabularText, { color: colors.textPrimary }]}>
                {state.score.toLocaleString()}
              </Text>
              {state.bonusScore > 0 && (
                <Text style={[styles.bonusCaption, styles.tabularText, { color: winColors.headline }]}>
                  Bonus +{state.bonusScore.toLocaleString()}
                </Text>
              )}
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
                <Text style={[styles.metricValue, styles.tabularText, { color: colors.textPrimary }]}>{accuracy}%</Text>
                <Text style={[styles.metricLabel, { color: colors.textSecondary }]} numberOfLines={1}>
                  Accuracy
                </Text>
              </View>
            </View>

            <View style={[styles.metricDivider, { backgroundColor: colors.border }]} />

            <View style={styles.metricColumn}>
              <View style={[styles.metricIconCircle, { backgroundColor: `${colors.error}1A` }]}>
                <X size={16} color={colors.error} strokeWidth={2.5} />
              </View>
              <View style={styles.metricTextGroup}>
                <Text style={[styles.metricValue, styles.tabularText, { color: colors.textPrimary }]}>
                  {state.mistakes}
                </Text>
                <Text style={[styles.metricLabel, { color: colors.textSecondary }]} numberOfLines={1}>
                  Mistakes
                </Text>
              </View>
            </View>

            <View style={[styles.metricDivider, { backgroundColor: colors.border }]} />

            <View style={styles.metricColumn}>
              <View style={[styles.metricIconCircle, { backgroundColor: `${colors.difficultyAccents.medium}22` }]}>
                <Lightbulb size={16} color={colors.difficultyAccents.medium} strokeWidth={2.2} />
              </View>
              <View style={styles.metricTextGroup}>
                <Text style={[styles.metricValue, styles.tabularText, { color: colors.textPrimary }]}>
                  {state.hintsUsed}
                </Text>
                <Text style={[styles.metricLabel, { color: colors.textSecondary }]} numberOfLines={1}>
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
              colors={colors.primaryGradient}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={styles.ctaGradient}
            >
              <Text style={[styles.ctaLabel, { color: colors.onAccent }]}>NEXT PUZZLE</Text>
              <ArrowRight size={18} color={colors.onAccent} strokeWidth={2.5} />
            </LinearGradient>
          </Pressable>
        </View>
      </AppScreen>
      {showBonusOverlay && (
        <BonusCelebrationOverlay
          key={celebrationKey}
          bonusScore={state.bonusScore}
          colors={colors}
          onDismiss={handleDismissBonus}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screenRoot: {
    flex: 1,
  },
  heroSection: {
    alignItems: 'center',
    paddingTop: spacing.xs,
    gap: spacing.xs,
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
  headline: {
    ...typography.heroTitle,
    letterSpacing: 0.6,
    textAlign: 'center',
  },
  subtitle: {
    ...typography.controlLabel,
    fontWeight: '500',
    textAlign: 'center',
  },
  modePill: {
    marginTop: spacing.xs,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: radii.pill,
  },
  modePillText: {
    ...typography.caption,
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
    padding: spacing.md,
    borderWidth: borderWidths.thin,
    borderRadius: radii.card,
    ...shadows.card,
  },
  statTextColumn: {
    gap: spacing.xxs,
  },
  cardEyebrow: {
    ...typography.eyebrow,
    letterSpacing: 0.7,
  },
  primaryStatValue: {
    ...typography.statValue,
  },
  bonusCaption: {
    ...typography.caption,
    fontWeight: '600',
  },
  statBadgeCircle: {
    width: sizes.touchTarget,
    height: sizes.touchTarget,
    borderRadius: radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  metricsCard: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.md,
    borderWidth: borderWidths.thin,
    borderRadius: radii.card,
    ...shadows.card,
  },
  metricColumn: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.xxs,
  },
  metricIconCircle: {
    width: 30,
    height: 30,
    borderRadius: radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  metricTextGroup: {
    minWidth: 0,
    flexShrink: 1,
  },
  metricValue: {
    ...typography.metricValue,
  },
  metricLabel: {
    ...typography.micro,
  },
  metricDivider: {
    width: borderWidths.thin,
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
    borderRadius: radii.button,
    overflow: 'hidden',
  },
  ctaGradient: {
    minHeight: sizes.button,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    borderRadius: radii.button,
  },
  ctaLabel: {
    ...typography.button,
    letterSpacing: 0.6,
  },
});
