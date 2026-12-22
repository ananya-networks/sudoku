import { Pressable, StyleSheet, Text, View } from 'react-native';
import {
  Brain,
  CircleDot,
  Flame,
  PlayIcon,
  Smile,
  Sprout,
  Zap,
  type LucideIcon,
} from 'lucide-react-native';
import { LinearGradient } from 'expo-linear-gradient';
import type { DifficultyMode } from '../../domain/sudoku/types';
import type { ThemeColors } from '../theme/tokens';
import { radii, spacing } from '../theme/tokens';

const difficultyLabels: Record<DifficultyMode, string> = {
  beginner: 'Beginner',
  easy: 'Easy',
  medium: 'Medium',
  hard: 'Hard',
  expert: 'Expert',
  extreme: 'Extreme',
};

const difficultyIcons: Record<DifficultyMode, LucideIcon> = {
  beginner: Sprout,
  easy: Smile,
  medium: CircleDot,
  hard: Flame,
  expert: Brain,
  extreme: Zap,
};

const logoGridIndices = [0, 1, 2, 3, 4, 5, 6, 7, 8] as const;

export function BrandLogoMark({ colors }: { colors: ThemeColors }) {
  return (
    <View style={styles.logoMark} accessibilityLabel="Sudoku logo">
      {logoGridIndices.map((index) => {
        const isDiagonal = index === 0 || index === 4 || index === 8;
        return (
          <View
            key={index}
            style={[
              styles.logoCell,
              isDiagonal
                ? { backgroundColor: colors.accent }
                : { borderWidth: 1.5, borderColor: colors.boxLine },
            ]}
          />
        );
      })}
    </View>
  );
}

interface ContinuePuzzleCardProps {
  colors: ThemeColors;
  difficulty: DifficultyMode;
  currentLevel: number;
  filledCells: number;
  remainingCells: number;
  onResume: () => void;
}

export function ContinuePuzzleCard({
  colors,
  difficulty,
  currentLevel,
  filledCells,
  remainingCells,
  onResume,
}: ContinuePuzzleCardProps) {
  return (
    <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border, shadowColor: colors.shadow }]}>
      <View style={styles.continueDetails}>
        <Text style={[styles.cardTitle, { color: colors.textSecondary }]}>CONTINUE PUZZLE</Text>
        <Text style={[styles.puzzleMode, { color: colors.textPrimary }]}>
          {difficultyLabels[difficulty]} · Level {currentLevel}
        </Text>
        <Text style={[styles.supporting, { color: colors.textSecondary }]}>
          {filledCells} filled · {remainingCells} remaining
        </Text>
      </View>
      <Pressable
        onPress={onResume}
        hitSlop={{ top: 2, bottom: 2, left: 2, right: 2 }}
        accessibilityRole="button"
        accessibilityLabel="Resume puzzle"
        style={({ pressed }) => [styles.actionPress, pressed && { opacity: 0.78 }]}
      >
        <LinearGradient
          colors={colors.resumeGradient}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.action}
        >
          <PlayIcon size={16} color={colors.onAccent} strokeWidth={2.2} fill={colors.onAccent} />
          <Text style={[styles.actionLabel, { color: colors.onAccent }]}>Resume</Text>
        </LinearGradient>
      </Pressable>
    </View>
  );
}

interface DifficultyModeCardProps {
  colors: ThemeColors;
  mode: DifficultyMode;
  level: number;
  selected: boolean;
  onPress: () => void;
}

export function DifficultyModeCard({ colors, mode, level, selected, onPress }: DifficultyModeCardProps) {
  const ModeIcon = difficultyIcons[mode];
  const label = difficultyLabels[mode];
  const modeAccent = colors.difficultyAccents[mode];

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${label}, Lv ${level}`}
      accessibilityState={{ selected }}
      style={({ pressed }) => [
        styles.modeRow,
        {
          backgroundColor: colors.surface,
          borderColor: selected ? modeAccent : `${modeAccent}4D`,
          borderWidth: selected ? 1.5 : 1,
          shadowColor: colors.shadow,
        },
        pressed && { opacity: 0.82 },
      ]}
    >
      <LinearGradient
        colors={colors.difficultyCardGradients[mode]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={[StyleSheet.absoluteFill, styles.modeRowGradient]}
      />
      <View style={styles.modeContentRow}>
        <View style={styles.modeIconSlot}>
          <ModeIcon size={28} color={modeAccent} strokeWidth={2} />
        </View>
        <View style={styles.modeTextColumn}>
          <Text style={[styles.modeLabel, { color: colors.textPrimary }]}>{label}</Text>
          <Text
            style={[
              styles.levelLabel,
              { color: modeAccent, backgroundColor: colors.difficultyBadgeBackgrounds[mode] },
            ]}
          >
            Lv {level}
          </Text>
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  logoMark: {
    width: 34,
    height: 34,
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 2,
    alignContent: 'center',
    justifyContent: 'center',
  },
  logoCell: {
    width: 9.5,
    height: 9.5,
    borderRadius: 2.5,
  },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    padding: spacing.md,
    borderWidth: 1,
    borderRadius: radii.card,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 4,
    elevation: 1,
  },
  continueDetails: {
    flex: 1,
    minWidth: 0,
    gap: spacing.xs,
  },
  cardTitle: {
    fontSize: 12,
    lineHeight: 16,
    fontWeight: '600',
    letterSpacing: 0.6,
  },
  puzzleMode: {
    fontSize: 20,
    lineHeight: 26,
    fontWeight: '700',
  },
  supporting: {
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '400',
  },
  actionPress: {
    flexShrink: 0,
    borderRadius: radii.control,
    overflow: 'hidden',
  },
  action: {
    minHeight: 44,
    flexDirection: 'row',
    gap: spacing.xs,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: spacing.xs,
    borderRadius: radii.control,
  },
  actionLabel: {
    fontSize: 14,
    lineHeight: 18,
    fontWeight: '600',
  },
  modeRow: {
    minHeight: 72,
    flexGrow: 1,
    flexBasis: '48%',
    justifyContent: 'center',
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: radii.control,
    borderWidth: 1,
    overflow: 'hidden',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 3,
    elevation: 1,
  },
  modeRowGradient: {
    borderRadius: radii.control - 1,
  },
  modeContentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  modeIconSlot: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  modeTextColumn: {
    flex: 1,
    minWidth: 0,
    alignItems: 'flex-start',
    gap: 6,
  },
  modeLabel: {
    fontSize: 16,
    lineHeight: 24,
    fontWeight: '600',
  },
  levelLabel: {
    alignSelf: 'flex-start',
    overflow: 'hidden',
    borderRadius: 999,
    paddingHorizontal: 9,
    paddingVertical: 2,
    fontSize: 11,
    lineHeight: 15,
    fontWeight: '700',
  },
});
