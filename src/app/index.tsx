import { Link } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { AppScreen } from '../shared/ui/AppScreen';
import { BottomNavigation } from '../shared/ui/BottomNavigation';
import { SurfaceCard } from '../shared/ui/SurfaceCard';
import { colors, radii, spacing } from '../shared/theme/tokens';

export default function HomeRoute() {
  return (
    <AppScreen footer={<BottomNavigation />}>
      <View style={styles.header}>
        <Text style={styles.brand}>Sudoku</Text>
        <Link href="/settings" style={styles.headerLink}>
          Settings
        </Link>
      </View>
      <View style={styles.greeting}>
        <Text style={styles.heading}>Welcome back</Text>
        <Text style={styles.subtitle}>A little focus goes a long way.</Text>
      </View>
      <SurfaceCard title="Ready for a puzzle?">
        <Text style={styles.body}>
          Start a relaxing Sudoku session at your own pace.
        </Text>
        <Link href="/game" style={styles.primaryAction}>
          Start playing
        </Link>
      </SurfaceCard>
      <SurfaceCard title="Weekly Play">
        <Text style={styles.body}>
          Your completed games and best times will appear here.
        </Text>
      </SurfaceCard>
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  header: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  brand: { color: colors.textPrimary, fontSize: 26, fontWeight: '700' },
  headerLink: { color: colors.textPrimary, fontSize: 15 },
  greeting: { gap: spacing.xs, paddingVertical: spacing.sm },
  heading: { color: colors.textPrimary, fontSize: 32, fontWeight: '700' },
  subtitle: { color: colors.textSecondary, fontSize: 17 },
  body: { color: colors.textSecondary, fontSize: 16, lineHeight: 24 },
  primaryAction: {
    overflow: 'hidden',
    alignSelf: 'stretch',
    textAlign: 'center',
    color: colors.surface,
    backgroundColor: colors.accent,
    borderRadius: radii.control,
    paddingVertical: spacing.md,
    fontSize: 17,
    fontWeight: '700',
  },
});
