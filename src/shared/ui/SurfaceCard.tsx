import type { PropsWithChildren } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import {
  borderWidths,
  colors as defaultColors,
  radii,
  shadows,
  spacing,
  typography,
  type ThemeColors,
} from '../theme/tokens';

type SurfaceCardProps = PropsWithChildren<{
  title: string;
  colors?: ThemeColors;
}>;

export function SurfaceCard({ title, colors = defaultColors, children }: SurfaceCardProps) {
  return (
    <View
      style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border, shadowColor: colors.shadow }]}
    >
      <Text style={[styles.title, { color: colors.textPrimary }]}>{title}</Text>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: spacing.md,
    padding: spacing.md,
    borderWidth: borderWidths.thin,
    borderRadius: radii.card,
    ...shadows.card,
  },
  title: {
    ...typography.sectionTitle,
  },
});
