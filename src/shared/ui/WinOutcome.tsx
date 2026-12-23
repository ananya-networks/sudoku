import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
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
    backgroundColor: winColors.cardBg,
    borderColor: winColors.cardBorder,
    shadowColor: colors.shadow,
  };

  return (
    <AppScreen
      backgroundColor={winColors.heroGradient[3]}
      backgroundGradient={winColors.heroGradient}
      backgroundGradientLocations={[0, 0.25, 0.55, 1]}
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
        <View style={styles.trophyWrap}>
          <Image
            source={goldCupImage}
            style={styles.trophyImage}
            resizeMode="contain"
            accessibilityLabel="Gold trophy cup"
          />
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
