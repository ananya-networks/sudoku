import { Link, usePathname } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { colors, spacing } from '../theme/tokens';

type ActiveTab = { href: '/' | '/profile'; label: 'Home' | 'Personal' };
type DisabledTab = { href: '/explore'; label: 'Explore'; disabled: true };

const tabs: (ActiveTab | DisabledTab)[] = [
  { href: '/', label: 'Home' },
  { href: '/explore', label: 'Explore', disabled: true },
  { href: '/profile', label: 'Personal' },
] as const;

export function BottomNavigation() {
  const pathname = usePathname();

  return (
    <View style={styles.container}>
      {tabs.map((tab) => {
        const selected = pathname === tab.href;
        const label = (
          <Text
            style={[
              styles.label,
              selected && styles.selectedLabel,
              'disabled' in tab && styles.disabledLabel,
            ]}
          >
            {tab.label}
          </Text>
        );

        return 'disabled' in tab ? (
          <View
            key={tab.label}
            style={styles.tab}
            accessibilityRole="tab"
            accessibilityState={{ disabled: true }}
          >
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
    backgroundColor: colors.surface,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
    paddingVertical: spacing.md,
  },
  tab: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: spacing.sm,
  },
  label: {
    color: colors.textSecondary,
    fontSize: 15,
    fontWeight: '500',
  },
  selectedLabel: {
    color: colors.accent,
    fontWeight: '700',
  },
  disabledLabel: {
    color: colors.disabled,
  },
});
