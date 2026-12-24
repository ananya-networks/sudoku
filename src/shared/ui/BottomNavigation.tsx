import { Link, usePathname } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Compass, House, UserRound, type LucideIcon } from 'lucide-react-native';
import {
  borderWidths,
  colors as defaultColors,
  radii,
  sizes,
  spacing,
  typography,
  type ThemeColors,
} from '../theme/tokens';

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

export interface BottomNavigationPalette {
  surface: string;
  border: string;
  accent: string;
  textSecondary: string;
  disabled: string;
}

export function BottomNavigation({
  colors = defaultColors,
  activeHref,
  onTabPress,
}: {
  colors?: ThemeColors | BottomNavigationPalette;
  activeHref?: '/' | '/profile';
  onTabPress?: (href: '/' | '/profile') => void;
}) {
  const pathname = usePathname();
  const currentHref = activeHref ?? pathname;

  return (
    <View style={[styles.container, { backgroundColor: colors.surface, borderTopColor: colors.border }]}>
      {tabs.map((tab) => {
        const selected = currentHref === tab.href;
        const Icon = tabIcons[tab.label];
        const color = 'disabled' in tab ? colors.disabled : selected ? colors.accent : colors.textSecondary;
        const label = (
          <View style={styles.labelGroup}>
            <Text style={[styles.label, { color }, selected && styles.selectedLabel]}>{tab.label}</Text>
            <View style={[styles.indicator, selected && { backgroundColor: colors.accent }]} />
          </View>
        );

        if ('disabled' in tab) {
          return (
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
          );
        }

        if (onTabPress) {
          return (
            <Pressable
              key={tab.label}
              onPress={() => onTabPress(tab.href)}
              style={styles.tab}
              accessibilityRole="tab"
              accessibilityLabel={tab.label}
              accessibilityState={{ selected }}
            >
              <Icon size={20} color={color} strokeWidth={2} />
              {label}
            </Pressable>
          );
        }

        if (selected && !onTabPress) {
          return (
            <Pressable
              key={tab.label}
              style={styles.tab}
              accessibilityRole="tab"
              accessibilityLabel={tab.label}
              accessibilityState={{ selected }}
            >
              <Icon size={20} color={color} strokeWidth={2} />
              {label}
            </Pressable>
          );
        }

        return (
          <Link key={tab.label} href={tab.href} dismissTo asChild>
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
    borderTopWidth: borderWidths.hairline,
    paddingTop: spacing.sm,
    paddingBottom: spacing.xs,
  },
  tab: {
    flex: 1,
    minHeight: sizes.tabBarItem,
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    paddingVertical: spacing.xs,
  },
  labelGroup: {
    alignItems: 'center',
    gap: spacing.xxs,
  },
  label: {
    ...typography.micro,
  },
  selectedLabel: { fontWeight: '700' },
  indicator: {
    width: 4,
    height: 4,
    borderRadius: radii.pill,
    backgroundColor: 'transparent',
  },
});
