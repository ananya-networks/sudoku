import { Link } from 'expo-router';
import { StyleSheet, Text } from 'react-native';
import { AppScreen } from '../shared/ui/AppScreen';
import { BottomNavigation } from '../shared/ui/BottomNavigation';
import { SurfaceCard } from '../shared/ui/SurfaceCard';
import { useGameStore } from '../shared/state/gameStore';
import { themes } from '../shared/theme/tokens';

export default function ProfileRoute() {
  const themeId = useGameStore((state) => state.theme);
  const theme = themes[themeId];

  return (
    <AppScreen
      footer={<BottomNavigation colors={theme} />}
      backgroundColor={theme.background}
      backgroundGradient={theme.pageGradient}
    >
      <Text style={[styles.title, { color: theme.textPrimary }]}>Personal</Text>
      <SurfaceCard title="Your progress" colors={theme}>
        <Text style={[styles.body, { color: theme.textSecondary }]}>
          Your stats, achievements, and completed wins will appear here.
        </Text>
      </SurfaceCard>
      <Link href="/settings" style={[styles.settingsLink, { color: theme.accent }]}>
        Settings
      </Link>
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: 30, fontWeight: '700' },
  body: { fontSize: 16, lineHeight: 24 },
  settingsLink: { fontSize: 16, fontWeight: '600' },
});
