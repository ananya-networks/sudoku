import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { ArrowRight, Lightbulb, Star, Target, Timer, Trophy, X } from 'lucide-react-native';
import { getSessionAccuracy, type GameSession } from '../../domain/sudoku/session';
import type { DifficultyMode } from '../../domain/sudoku/types';
import type { ThemeColors } from '../theme/tokens';
import { borderWidths, radii, shadows, sizes, spacing, typography } from '../theme/tokens';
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

  const cardSurfaceStyle = {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    shadowColor: colors.shadow,
  };

  return (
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
        <View style={[styles.primaryStatsCard, cardSurfaceStyle]}>
          <View style={styles.primaryStatHalf}>
            <View style={styles.statTextColumn}>
              <Text style={[styles.cardEyebrow, { color: colors.textSecondary }]}>TIME</Text>
              <Text
                style={[styles.primaryStatValue, styles.tabularText, { color: colors.textPrimary }]}
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.75}
              >
                {formatTime(state.elapsedSeconds)}
              </Text>
            </View>
            <View style={[styles.statBadgeCircle, { backgroundColor: winColors.pillBg }]}>
              <Timer size={22} color={winColors.headline} strokeWidth={2} />
            </View>
          </View>

          <View style={[styles.primaryStatDivider, { backgroundColor: colors.border }]} />

          <View style={styles.primaryStatHalf}>
            <View style={styles.statTextColumn}>
              <Text style={[styles.cardEyebrow, { color: colors.textSecondary }]}>SCORE</Text>
              <Text
                style={[styles.primaryStatValue, styles.tabularText, { color: colors.textPrimary }]}
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.75}
              >
                {state.score.toLocaleString()}
              </Text>
            </View>
            <View style={[styles.statBadgeCircle, { backgroundColor: `${colors.difficultyAccents.medium}22` }]}>
              <Trophy size={22} color={colors.difficultyAccents.medium} strokeWidth={2} />
            </View>
          </View>
        </View>

        <View style={[styles.metricsCard, cardSurfaceStyle]}>
          <View style={styles.metricColumn}>
            <View style={[styles.metricIconCircle, { backgroundColor: winColors.pillBg }]}>
              <Target size={18} color={winColors.headline} strokeWidth={2.2} />
            </View>
            <Text style={[styles.metricValue, styles.tabularText, { color: colors.textPrimary }]}>{accuracy}%</Text>
            <Text style={[styles.metricLabel, { color: colors.textSecondary }]} numberOfLines={1}>
              Accuracy
            </Text>
          </View>

          <View style={[styles.metricDivider, { backgroundColor: colors.border }]} />

          <View style={styles.metricColumn}>
            <View style={[styles.metricIconCircle, { backgroundColor: `${colors.error}1A` }]}>
              <X size={18} color={colors.error} strokeWidth={2.5} />
            </View>
            <Text style={[styles.metricValue, styles.tabularText, { color: colors.textPrimary }]}>
              {state.mistakes}
            </Text>
            <Text style={[styles.metricLabel, { color: colors.textSecondary }]} numberOfLines={1}>
              Mistakes
            </Text>
          </View>

          <View style={[styles.metricDivider, { backgroundColor: colors.border }]} />

          <View style={styles.metricColumn}>
            <View style={[styles.metricIconCircle, { backgroundColor: `${colors.difficultyAccents.medium}22` }]}>
              <Lightbulb size={18} color={colors.difficultyAccents.medium} strokeWidth={2.2} />
            </View>
            <Text style={[styles.metricValue, styles.tabularText, { color: colors.textPrimary }]}>
              {state.hintsUsed}
            </Text>
            <Text style={[styles.metricLabel, { color: colors.textSecondary }]} numberOfLines={1}>
              Hints Used
            </Text>
          </View>
        </View>
      </View>

      {state.bonusScore > 0 && (
        <View
          style={[
            styles.bonusBanner,
            {
              backgroundColor: `${colors.difficultyAccents.medium}1C`,
              borderColor: `${colors.difficultyAccents.medium}66`,
            },
          ]}
          accessibilityLabel={`Bonus: +${state.bonusScore.toLocaleString()} pts added to score`}
        >
          <Star
            size={20}
            color={colors.difficultyAccents.medium}
            fill={colors.difficultyAccents.medium}
            strokeWidth={1.8}
          />
          <Text style={[styles.bonusText, styles.tabularText, { color: colors.textPrimary }]}>
            <Text style={[styles.bonusHighlight, { color: colors.difficultyAccents.medium }]}>
              Bonus: +{state.bonusScore.toLocaleString()} pts
            </Text>{' '}
            added to score
          </Text>
        </View>
      )}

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
  );
}

const styles = StyleSheet.create({
  heroSection: {
    alignItems: 'center',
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
    gap: spacing.md,
  },
  primaryStatsCard: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.sm,
    borderWidth: borderWidths.thin,
    borderRadius: radii.card,
    ...shadows.card,
  },
  primaryStatHalf: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.xs,
    paddingHorizontal: spacing.xs,
  },
  primaryStatDivider: {
    width: borderWidths.thin,
    height: 44,
    marginHorizontal: spacing.xs,
  },
  statTextColumn: {
    gap: spacing.xxs,
    minWidth: 0,
    flexShrink: 1,
  },
  cardEyebrow: {
    ...typography.eyebrow,
    letterSpacing: 0.7,
  },
  primaryStatValue: {
    ...typography.statValue,
  },
  statBadgeCircle: {
    width: 44,
    height: 44,
    borderRadius: radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  metricsCard: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.sm,
    borderWidth: borderWidths.thin,
    borderRadius: radii.card,
    ...shadows.card,
  },
  metricColumn: {
    flex: 1,
    minWidth: 0,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.xxs,
  },
  metricIconCircle: {
    width: 38,
    height: 38,
    borderRadius: radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.xxs,
  },
  metricValue: {
    ...typography.metricValue,
    textAlign: 'center',
  },
  metricLabel: {
    ...typography.caption,
    textAlign: 'center',
  },
  metricDivider: {
    width: borderWidths.thin,
    height: 64,
  },
  tabularText: {
    fontVariant: ['tabular-nums'],
  },
  bonusBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-start',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radii.button,
    borderWidth: borderWidths.thin,
  },
  bonusText: {
    ...typography.body,
    flexShrink: 1,
  },
  bonusHighlight: {
    fontWeight: '700',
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
