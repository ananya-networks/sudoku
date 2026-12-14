import { Link } from 'expo-router';
import { StyleSheet, Text } from 'react-native';
import { AppScreen } from '../shared/ui/AppScreen';
import { SurfaceCard } from '../shared/ui/SurfaceCard';
import { colors } from '../shared/theme/tokens';

export default function SettingsRoute() {
  return (
    <AppScreen>
      <Link href="/" style={styles.backLink}>
        Home
      </Link>
      <Text style={styles.title}>Settings</Text>
      <SurfaceCard title="Preferences">
        <Text style={styles.body}>
          Game, sound, and appearance preferences will be available here.
        </Text>
      </SurfaceCard>
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  backLink: { color: colors.accent, fontSize: 15 },
  title: { color: colors.textPrimary, fontSize: 30, fontWeight: '700' },
  body: { color: colors.textSecondary, fontSize: 16, lineHeight: 24 },
});
