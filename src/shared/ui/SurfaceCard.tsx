import type { PropsWithChildren } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { colors as defaultColors, radii, spacing, typography, type ThemeColors } from '../theme/tokens';

type SurfaceCardProps = PropsWithChildren<{
  title: string;
  colors?: ThemeColors;
}>;

export function SurfaceCard({ title, colors = defaultColors, children }: SurfaceCardProps) {
  return (
    <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
      <Text style={[styles.title, { color: colors.textPrimary }]}>{title}</Text>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: spacing.md,
    padding: spacing.lg,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: radii.card,
  },
  title: {
    ...typography.sectionTitle,
  },
});
