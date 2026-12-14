import { Link } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { AppScreen } from '../shared/ui/AppScreen';
import { SurfaceCard } from '../shared/ui/SurfaceCard';
import { colors, spacing } from '../shared/theme/tokens';

export default function GameRoute() {
  return (
    <AppScreen>
      <View style={styles.header}>
        <Link href="/" style={styles.headerLink}>
          Home
        </Link>
        <Text style={styles.title}>Sudoku · Beginner</Text>
        <Link href="/settings" style={styles.headerLink}>
          Settings
        </Link>
      </View>
      <SurfaceCard title="Your game">
        <Text style={styles.body}>
          The puzzle board and game controls will be shown here.
        </Text>
      </SurfaceCard>
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  title: {
    flexShrink: 1,
    color: colors.textPrimary,
    fontSize: 20,
    fontWeight: '700',
  },
  headerLink: { color: colors.accent, fontSize: 15 },
  body: { color: colors.textSecondary, fontSize: 16, lineHeight: 24 },
});
