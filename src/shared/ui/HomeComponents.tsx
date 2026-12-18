import type { PropsWithChildren } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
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
  onPress: () => void;
}

export function DifficultyModeCard({ colors, mode, onPress }: DifficultyModeCardProps) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.modeCard,
        { backgroundColor: colors.surface, borderColor: colors.border },
        pressed && { borderColor: colors.accent, backgroundColor: colors.selectedCell },
      ]}
    >
      <Text style={[styles.modeLabel, { color: colors.textPrimary }]}>{difficultyLabels[mode]}</Text>
      <Text style={[styles.modeHint, { color: colors.textSecondary }]}>Start a new puzzle</Text>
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
  modeCard: {
    flexGrow: 1,
    flexBasis: '47%',
    minHeight: 112,
    justifyContent: 'center',
    gap: spacing.xs,
    padding: spacing.md,
    borderRadius: radii.card,
    borderWidth: 1,
  },
  modeLabel: { fontSize: 18, lineHeight: 24, fontWeight: '700' },
  modeHint: { fontSize: 14, lineHeight: 20 },
});
