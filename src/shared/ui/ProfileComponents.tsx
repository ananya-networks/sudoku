import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Star, Timer, Trophy, type LucideIcon } from 'lucide-react-native';
import { DIFFICULTY_MODES, type DifficultyMode, type ModeGameStatus } from '../../domain/sudoku/types';
import type { ThemeColors } from '../theme/tokens';
import { borderWidths, colors as defaultColors, radii, shadows, sizes, spacing, typography } from '../theme/tokens';
import { formatTime } from './GameComponents';

const difficultyLabels: Record<DifficultyMode, string> = {
  beginner: 'Beginner',
  easy: 'Easy',
  medium: 'Medium',
  hard: 'Hard',
  expert: 'Expert',
  extreme: 'Extreme',
};

interface StatCardRowProps {
  icon: LucideIcon;
  iconColor: string;
  iconBackgroundColor: string;
  label: string;
  value: string;
  colors: ThemeColors;
}

function StatCardRow({ icon: Icon, iconColor, iconBackgroundColor, label, value, colors }: StatCardRowProps) {
  return (
    <View
      style={[
        styles.statCard,
        { backgroundColor: colors.surface, borderColor: colors.border, shadowColor: colors.shadow },
      ]}
    >
      <View style={[styles.iconBadge, { backgroundColor: iconBackgroundColor }]}>
        <Icon size={24} color={iconColor} strokeWidth={2} />
      </View>
      <Text style={[styles.statLabel, { color: colors.textPrimary }]}>{label}</Text>
      <Text style={[styles.statValue, styles.tabularText, { color: colors.textPrimary }]}>{value}</Text>
    </View>
  );
}

export interface ClassicModeStatsProps {
  selectedMode: DifficultyMode;
  onSelectMode: (mode: DifficultyMode) => void;
  statusByMode: Record<DifficultyMode, ModeGameStatus>;
  colors?: ThemeColors;
}

export function ClassicModeStats({
  selectedMode,
  onSelectMode,
  statusByMode,
  colors = defaultColors,
}: ClassicModeStatsProps) {
  const activeStatus = statusByMode[selectedMode];
  const bestTimeText = activeStatus.bestTimeSeconds === null ? '--:--' : formatTime(activeStatus.bestTimeSeconds);

  return (
    <View style={styles.container}>
      <View style={[styles.modeTabBar, { borderBottomColor: colors.border }]}>
        <View style={styles.modeTabItem}>
          <Text style={[styles.modeTabLabel, { color: colors.highlightText }]}>Classic Mode</Text>
          <View style={[styles.modeTabUnderline, { backgroundColor: colors.accent }]} />
        </View>
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.difficultyPillRow}
        accessibilityRole="tablist"
        accessibilityLabel="Classic Mode difficulty stats"
      >
        {DIFFICULTY_MODES.map((mode) => {
          const selected = mode === selectedMode;
          const label = difficultyLabels[mode];

          return (
            <Pressable
              key={mode}
              onPress={() => onSelectMode(mode)}
              accessibilityRole="tab"
              accessibilityLabel={label}
              accessibilityState={{ selected }}
              style={styles.difficultyPill}
            >
              {({ pressed }) => (
                <View
                  style={[
                    styles.difficultyPillVisual,
                    selected
                      ? { backgroundColor: colors.accent, borderColor: colors.accent }
                      : { backgroundColor: colors.surface, borderColor: colors.border },
                    pressed && { opacity: 0.78 },
                  ]}
                >
                  <Text
                    style={[
                      styles.difficultyPillText,
                      { color: selected ? colors.onAccent : colors.textPrimary },
                      selected && styles.difficultyPillTextSelected,
                    ]}
                  >
                    {label}
                  </Text>
                </View>
              )}
            </Pressable>
          );
        })}
      </ScrollView>

      <View style={styles.cardsColumn}>
        <StatCardRow
          icon={Trophy}
          iconColor={colors.highlightText}
          iconBackgroundColor={colors.win.pillBg}
          label="Games Won"
          value={String(activeStatus.gamesWon)}
          colors={colors}
        />
        <StatCardRow
          icon={Star}
          iconColor={colors.difficultyAccents.medium}
          iconBackgroundColor={`${colors.difficultyAccents.medium}22`}
          label="Perfect Wins"
          value={String(activeStatus.perfectWins)}
          colors={colors}
        />
        <StatCardRow
          icon={Timer}
          iconColor={colors.onSelectedCell.entered}
          iconBackgroundColor={colors.selectedCell}
          label="Best Time"
          value={bestTimeText}
          colors={colors}
        />
      </View>

      {activeStatus.gamesWon === 0 && (
        <Text style={[styles.emptyHint, { color: colors.textSecondary }]}>
          No wins recorded for {difficultyLabels[selectedMode]} yet.
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: spacing.md,
  },
  modeTabBar: {
    flexDirection: 'row',
    borderBottomWidth: borderWidths.thin,
  },
  modeTabItem: {
    alignSelf: 'flex-start',
    paddingBottom: spacing.sm,
    position: 'relative',
  },
  modeTabLabel: {
    ...typography.bodyStrong,
  },
  modeTabUnderline: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: -borderWidths.thin,
    height: borderWidths.thick,
    borderRadius: radii.pill,
  },
  difficultyPillRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingTop: 0,
    paddingBottom: spacing.xxs,
  },
  difficultyPill: {
    minHeight: sizes.touchTarget,
    alignItems: 'center',
    justifyContent: 'center',
  },
  difficultyPillVisual: {
    minHeight: 34,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: radii.pill,
    borderWidth: borderWidths.thin,
    alignItems: 'center',
    justifyContent: 'center',
  },
  difficultyPillText: {
    ...typography.caption,
  },
  difficultyPillTextSelected: {
    fontWeight: '600',
  },
  cardsColumn: {
    gap: spacing.md,
  },
  statCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md + spacing.xs,
    borderWidth: borderWidths.thin,
    borderRadius: radii.card,
    ...shadows.card,
  },
  iconBadge: {
    width: sizes.touchTarget,
    height: sizes.touchTarget,
    borderRadius: radii.control,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statLabel: {
    flex: 1,
    minWidth: 0,
    ...typography.bodyStrong,
  },
  statValue: {
    ...typography.statValue,
  },
  tabularText: {
    fontVariant: ['tabular-nums'],
  },
  emptyHint: {
    ...typography.caption,
    textAlign: 'center',
    paddingTop: spacing.xs,
  },
});
