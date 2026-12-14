import { Link } from 'expo-router';
import { StyleSheet, Text } from 'react-native';
import { AppScreen } from '../shared/ui/AppScreen';
import { BottomNavigation } from '../shared/ui/BottomNavigation';
import { SurfaceCard } from '../shared/ui/SurfaceCard';
import { colors } from '../shared/theme/tokens';

export default function ProfileRoute() {
  return (
    <AppScreen footer={<BottomNavigation />}>
      <Text style={styles.title}>Personal</Text>
      <SurfaceCard title="Your progress">
        <Text style={styles.body}>
          Your stats, achievements, and completed wins will appear here.
        </Text>
      </SurfaceCard>
      <Link href="/settings" style={styles.settingsLink}>
        Settings
      </Link>
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  title: { color: colors.textPrimary, fontSize: 30, fontWeight: '700' },
  body: { color: colors.textSecondary, fontSize: 16, lineHeight: 24 },
  settingsLink: { color: colors.accent, fontSize: 16, fontWeight: '600' },
});
