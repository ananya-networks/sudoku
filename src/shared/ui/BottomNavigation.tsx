import { Link, usePathname } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Compass, House, UserRound, type LucideIcon } from 'lucide-react-native';
import { colors as defaultColors, spacing, type ThemeColors } from '../theme/tokens';

type ActiveTab = { href: '/' | '/profile'; label: 'Home' | 'Personal' };
type DisabledTab = { href: '/explore'; label: 'Explore'; disabled: true };

const tabs: (ActiveTab | DisabledTab)[] = [
  { href: '/', label: 'Home' },
  { href: '/explore', label: 'Explore', disabled: true },
  { href: '/profile', label: 'Personal' },
] as const;

const tabIcons: Record<ActiveTab['label'] | DisabledTab['label'], LucideIcon> = {
  Home: House,
  Explore: Compass,
  Personal: UserRound,
};

export function BottomNavigation({ colors = defaultColors }: { colors?: ThemeColors }) {
  const pathname = usePathname();

  return (
    <View style={[styles.container, { backgroundColor: colors.surface, borderTopColor: colors.border }]}>
      {tabs.map((tab) => {
        const selected = pathname === tab.href;
        const Icon = tabIcons[tab.label];
        const color = 'disabled' in tab ? colors.disabled : selected ? colors.accent : colors.textSecondary;
        const label = (
          <View style={styles.labelGroup}>
            <Text style={[styles.label, { color }, selected && styles.selectedLabel]}>{tab.label}</Text>
            <View style={[styles.indicator, selected && { backgroundColor: colors.accent }]} />
          </View>
        );

        return 'disabled' in tab ? (
          <View
            key={tab.label}
            style={styles.tab}
            accessible
            accessibilityRole="tab"
            accessibilityLabel={tab.label}
            accessibilityState={{ disabled: true }}
          >
            <Icon size={20} color={color} strokeWidth={2} />
            {label}
          </View>
        ) : (
          <Link key={tab.label} href={tab.href} asChild>
            <Pressable
              style={styles.tab}
              accessibilityRole="tab"
              accessibilityLabel={tab.label}
              accessibilityState={{ selected }}
            >
              <Icon size={20} color={color} strokeWidth={2} />
              {label}
            </Pressable>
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
    paddingTop: spacing.sm,
    paddingBottom: spacing.xs,
  },
  tab: {
    flex: 1,
    minHeight: 52,
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    paddingVertical: spacing.xs,
  },
  labelGroup: {
    alignItems: 'center',
    gap: 3,
  },
  label: {
    fontSize: 11,
    fontWeight: '500',
  },
  selectedLabel: { fontWeight: '700' },
  indicator: {
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: 'transparent',
  },
});
