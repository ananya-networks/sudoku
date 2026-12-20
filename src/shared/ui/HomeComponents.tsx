import type { PropsWithChildren } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Brain, ChevronRight, CircleDot, Flame, Smile, Sprout, Zap, type LucideIcon } from 'lucide-react-native';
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

type CardProps = PropsWithChildren<{ title: string; colors: ThemeColors }>;

export function ThemedCard({ title, colors, children }: CardProps) {
  return (
    <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
      <Text style={[styles.cardTitle, { color: colors.textPrimary }]}>{title}</Text>
      {children}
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
  onRestart: () => void;
}

export function ContinuePuzzleCard({
  colors,
  difficulty,
  currentLevel,
  filledCells,
  remainingCells,
  onResume,
  onRestart,
}: ContinuePuzzleCardProps) {
  return (
    <ThemedCard title="Continue puzzle" colors={colors}>
      <Text style={[styles.puzzleMode, { color: colors.accent }]}>
        {difficultyLabels[difficulty]} · Level {currentLevel}
      </Text>
      <Text style={[styles.supporting, { color: colors.textSecondary }]}>
        {filledCells} filled · {remainingCells} remaining
      </Text>
      <View style={styles.actions}>
        <CardAction label="Resume" primary colors={colors} onPress={onResume} />
        <CardAction label="Restart" colors={colors} onPress={onRestart} />
      </View>
    </ThemedCard>
  );
}

interface DifficultyModeCardProps {
  colors: ThemeColors;
  mode: DifficultyMode;
  level: number;
  onPress: () => void;
}

export function DifficultyModeCard({ colors, mode, level, onPress }: DifficultyModeCardProps) {
  const ModeIcon = difficultyIcons[mode];
  const label = difficultyLabels[mode];

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${label}, level ${level}`}
      style={({ pressed }) => [styles.modeRow, { borderColor: colors.border, shadowColor: colors.shadow }, pressed && { borderColor: colors.difficultyAccents[mode], opacity: 0.82 }]}
    >
      <LinearGradient
        colors={colors.difficultyCardGradients[mode]}
        style={[StyleSheet.absoluteFill, styles.modeRowGradient]}
      />
      <ModeIcon size={20} color={colors.difficultyAccents[mode]} strokeWidth={2} />
      <Text style={[styles.modeLabel, { color: colors.textPrimary }]}>{label}</Text>
      <Text style={[styles.levelLabel, { color: colors.difficultyAccents[mode], backgroundColor: colors.difficultyBadgeBackgrounds[mode] }]}>Lv {level}</Text>
      <ChevronRight size={18} color={colors.disabled} strokeWidth={2} />
    </Pressable>
  );
}

interface CardActionProps {
  colors: ThemeColors;
  label: string;
  onPress: () => void;
  primary?: boolean;
}

function CardAction({ colors, label, onPress, primary = false }: CardActionProps) {
  const backgroundColor = primary ? colors.accent : colors.surface;
  const foregroundColor = primary ? colors.surface : colors.accent;
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.action,
        { backgroundColor, borderColor: colors.accent },
        !primary && styles.secondaryAction,
        pressed && { opacity: 0.78 },
      ]}
    >
      <Text style={[styles.actionLabel, { color: foregroundColor }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: spacing.md,
    padding: spacing.lg,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: radii.card,
  },
  cardTitle: { fontSize: 20, lineHeight: 26, fontWeight: '700' },
  puzzleMode: { fontSize: 20, lineHeight: 26, fontWeight: '700' },
  supporting: { fontSize: 16, lineHeight: 24 },
  actions: { flexDirection: 'row', gap: spacing.sm, flexWrap: 'wrap' },
  action: {
    minHeight: 48,
    flexGrow: 1,
    flexBasis: 120,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: spacing.md,
    borderRadius: radii.control,
    borderWidth: 1,
  },
  secondaryAction: { borderWidth: StyleSheet.hairlineWidth },
  actionLabel: { fontSize: 16, lineHeight: 22, fontWeight: '700' },
  modeRow: {
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radii.control,
    borderWidth: 1,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 3,
    elevation: 1,
  },
  modeRowGradient: { top: 1, right: 1, bottom: 1, left: 1, borderRadius: radii.control - 1 },
  modeLabel: { flex: 1, minWidth: 0, fontSize: 16, lineHeight: 22, fontWeight: '600' },
  levelLabel: { overflow: 'hidden', borderRadius: 12, paddingHorizontal: spacing.sm, paddingVertical: 4, fontSize: 12, lineHeight: 16, fontWeight: '700' },
});
