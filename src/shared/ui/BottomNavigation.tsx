import { Link, usePathname } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { colors as defaultColors, spacing, type ThemeColors } from '../theme/tokens';

type ActiveTab = { href: '/' | '/profile'; label: 'Home' | 'Personal' };
type DisabledTab = { href: '/explore'; label: 'Explore'; disabled: true };

const tabs: (ActiveTab | DisabledTab)[] = [
  { href: '/', label: 'Home' },
  { href: '/explore', label: 'Explore', disabled: true },
  { href: '/profile', label: 'Personal' },
] as const;

export function BottomNavigation({ colors = defaultColors }: { colors?: ThemeColors }) {
  const pathname = usePathname();

  return (
    <View style={[styles.container, { backgroundColor: colors.surface, borderTopColor: colors.border }]}>
      {tabs.map((tab) => {
        const selected = pathname === tab.href;
        const label = (
          <Text style={[styles.label, { color: colors.textSecondary }, selected && { color: colors.accent, fontWeight: '700' }, 'disabled' in tab && { color: colors.disabled }]}>
            {tab.label}
          </Text>
        );

        return 'disabled' in tab ? (
          <View key={tab.label} style={styles.tab} accessibilityRole="tab" accessibilityState={{ disabled: true }}>
            {label}
          </View>
        ) : (
          <Link
            key={tab.label}
            href={tab.href}
            style={styles.tab}
            accessibilityRole="tab"
            accessibilityState={{ selected }}
          >
            {label}
          </Link>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingVertical: spacing.md,
  },
  tab: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: spacing.sm,
  },
  label: {
    fontSize: 15,
    fontWeight: '500',
  },
});
