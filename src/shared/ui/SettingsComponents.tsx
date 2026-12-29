import { Pressable, StyleSheet, Switch, Text, View } from 'react-native';
import { Check, Settings } from 'lucide-react-native';
import type { InputMode } from '../data/persistence';
import {
  borderWidths,
  colors as defaultColors,
  radii,
  sizes,
  spacing,
  themes,
  typography,
  type ThemeColors,
  type ThemeId,
} from '../theme/tokens';

interface ThemeOption {
  id: ThemeId;
  label: string;
  subtitle: string;
}

export const THEME_OPTIONS: readonly ThemeOption[] = [
  { id: 'default', label: 'Default', subtitle: 'Light & Blue' },
  { id: 'midnight', label: 'Midnight', subtitle: 'Charcoal & Blue' },
  { id: 'warm-cream', label: 'Warm Cream', subtitle: 'Cream & Amber' },
  { id: 'sage', label: 'Sage', subtitle: 'Sage & Forest' },
  { id: 'rose', label: 'Rose', subtitle: 'Blush & Berry' },
  { id: 'lavender', label: 'Lavender', subtitle: 'Lilac & Violet' },
];

export function SettingsIconButton({
  colors = defaultColors,
  onPress,
  accessibilityLabel = 'Settings',
}: {
  colors?: ThemeColors;
  onPress: () => void;
  accessibilityLabel?: string;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      style={({ pressed }) => [styles.iconAction, pressed && { opacity: 0.65 }]}
    >
      <View style={[styles.settingsCircle, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        <Settings size={20} color={colors.textPrimary} strokeWidth={1.9} />
      </View>
    </Pressable>
  );
}

export function SettingToggleRow({
  title,
  description,
  value,
  onValueChange,
  colors = defaultColors,
  showDivider = false,
}: {
  title: string;
  description: string;
  value: boolean;
  onValueChange: (value: boolean) => void;
  colors?: ThemeColors;
  showDivider?: boolean;
}) {
  return (
    <View
      style={[styles.toggleRow, showDivider && { borderTopWidth: borderWidths.thin, borderTopColor: colors.border }]}
    >
      <View style={styles.toggleTextColumn}>
        <Text style={[styles.toggleTitle, { color: colors.textPrimary }]}>{title}</Text>
        <Text style={[styles.toggleDescription, { color: colors.textSecondary }]}>{description}</Text>
      </View>
      <Switch
        value={value}
        onValueChange={onValueChange}
        trackColor={{ false: colors.border, true: colors.accent }}
        thumbColor={colors.surface}
        ios_backgroundColor={colors.border}
        accessibilityLabel={title}
        accessibilityState={{ checked: value }}
      />
    </View>
  );
}

export function SettingSegmentedRow({
  title,
  description,
  mode,
  onChange,
  colors = defaultColors,
  showDivider = false,
}: {
  title: string;
  description: string;
  mode: InputMode;
  onChange: (mode: InputMode) => void;
  colors?: ThemeColors;
  showDivider?: boolean;
}) {
  return (
    <View
      style={[
        styles.toggleRow,
        styles.segmentedRow,
        showDivider && { borderTopWidth: borderWidths.thin, borderTopColor: colors.border },
      ]}
    >
      <View style={styles.toggleTextColumn}>
        <Text style={[styles.toggleTitle, { color: colors.textPrimary }]}>{title}</Text>
        <Text style={[styles.toggleDescription, { color: colors.textSecondary }]}>{description}</Text>
      </View>
      <View style={styles.modeGroup} accessibilityRole="radiogroup" accessibilityLabel={title}>
        {(['cell-first', 'digit-first'] as const).map((choice) => {
          const selected = mode === choice;
          const label = choice === 'cell-first' ? 'Cell First' : 'Digit First';
          return (
            <Pressable
              key={choice}
              onPress={() => onChange(choice)}
              accessibilityRole="radio"
              accessibilityLabel={label}
              accessibilityState={{ selected }}
              style={styles.modeButton}
            >
              {({ pressed }) => (
                <View
                  style={[
                    styles.modeButtonVisual,
                    selected && { backgroundColor: colors.accent },
                    pressed && !selected && { backgroundColor: colors.selectedCell },
                  ]}
                >
                  <Text
                    style={[
                      styles.modeButtonText,
                      selected && styles.modeButtonTextSelected,
                      { color: selected ? colors.onAccent : colors.textSecondary },
                    ]}
                  >
                    {label}
                  </Text>
                </View>
              )}
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

export function ThemeSelector({
  selectedTheme,
  colors = defaultColors,
  onSelectTheme,
}: {
  selectedTheme: ThemeId;
  colors?: ThemeColors;
  onSelectTheme: (themeId: ThemeId) => void;
}) {
  return (
    <View style={styles.themeGrid} accessibilityRole="radiogroup" accessibilityLabel="Theme selection">
      {THEME_OPTIONS.map((option) => {
        const optionColors = themes[option.id];
        const selected = selectedTheme === option.id;

        return (
          <Pressable
            key={option.id}
            onPress={() => onSelectTheme(option.id)}
            accessibilityRole="radio"
            accessibilityLabel={`${option.label} theme`}
            accessibilityState={{ selected }}
            style={({ pressed }) => [
              styles.themeCard,
              {
                backgroundColor: optionColors.surface,
                borderColor: selected ? colors.accent : optionColors.border,
                borderWidth: selected ? borderWidths.medium : borderWidths.thin,
              },
              pressed && { opacity: 0.82 },
            ]}
          >
            <View style={styles.themeCardHeader}>
              <View style={styles.swatchRow}>
                <View
                  style={[
                    styles.swatchDot,
                    { backgroundColor: optionColors.pageGradient[0], borderColor: optionColors.border },
                  ]}
                />
                <View
                  style={[
                    styles.swatchDot,
                    { backgroundColor: optionColors.background, borderColor: optionColors.border },
                  ]}
                />
                <View
                  style={[styles.swatchDot, { backgroundColor: optionColors.accent, borderColor: optionColors.accent }]}
                />
              </View>
              <View
                style={[
                  styles.selectedBadge,
                  selected
                    ? { backgroundColor: colors.accent, borderColor: colors.accent }
                    : { backgroundColor: 'transparent', borderColor: optionColors.border },
                ]}
              >
                {selected && <Check size={12} color={colors.onAccent} strokeWidth={2.8} />}
              </View>
            </View>
            <View style={styles.themeTextColumn}>
              <Text style={[styles.themeTitle, { color: optionColors.textPrimary }]}>{option.label}</Text>
              <Text style={[styles.themeSubtitle, { color: optionColors.textSecondary }]}>{option.subtitle}</Text>
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  iconAction: {
    minWidth: sizes.touchTarget,
    minHeight: sizes.touchTarget,
    alignItems: 'center',
    justifyContent: 'center',
  },
  settingsCircle: {
    width: 38,
    height: 38,
    borderRadius: radii.pill,
    borderWidth: borderWidths.thin,
    alignItems: 'center',
    justifyContent: 'center',
  },
  toggleRow: {
    minHeight: sizes.touchTarget,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
    paddingTop: spacing.xs,
    paddingBottom: spacing.xs,
  },
  toggleTextColumn: {
    flex: 1,
    minWidth: 0,
    gap: spacing.xxs,
  },
  toggleTitle: {
    ...typography.bodyStrong,
  },
  toggleDescription: {
    ...typography.caption,
    fontWeight: '400',
  },
  segmentedRow: {
    flexWrap: 'wrap',
  },
  modeGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  modeButton: {
    minHeight: sizes.touchTarget,
    justifyContent: 'center',
    alignItems: 'center',
  },
  modeButtonVisual: {
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs + spacing.xxs,
    borderRadius: radii.pill,
    overflow: 'hidden',
  },
  modeButtonText: {
    fontSize: 12,
    lineHeight: 15,
    fontWeight: '600',
  },
  modeButtonTextSelected: {
    fontWeight: '700',
  },
  themeGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  themeCard: {
    flexBasis: '48%',
    flexGrow: 1,
    minHeight: sizes.touchTarget,
    borderRadius: radii.control,
    padding: spacing.sm,
    gap: spacing.sm,
  },
  themeCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.xs,
  },
  swatchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  swatchDot: {
    width: 16,
    height: 16,
    borderRadius: radii.pill,
    borderWidth: borderWidths.thin,
  },
  selectedBadge: {
    width: 20,
    height: 20,
    borderRadius: radii.pill,
    borderWidth: borderWidths.thin,
    alignItems: 'center',
    justifyContent: 'center',
  },
  themeTextColumn: {
    gap: spacing.xxs,
  },
  themeTitle: {
    ...typography.controlLabel,
  },
  themeSubtitle: {
    ...typography.meta,
  },
});
