import { router } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { AppScreen } from '../shared/ui/AppScreen';
import { BottomNavigation } from '../shared/ui/BottomNavigation';
import { SettingsIconButton } from '../shared/ui/SettingsComponents';
import { SurfaceCard } from '../shared/ui/SurfaceCard';
import { useGameStore } from '../shared/state/gameStore';
import { spacing, themes, typography } from '../shared/theme/tokens';

export default function ProfileRoute() {
  const themeId = useGameStore((state) => state.theme);
  const theme = themes[themeId];

  return (
    <AppScreen footer={<BottomNavigation colors={theme} />} colors={theme}>
      <View style={styles.headerRow}>
        <Text style={[styles.title, { color: theme.textPrimary }]}>Personal</Text>
        <SettingsIconButton colors={theme} onPress={() => router.push('/settings')} />
      </View>
      <SurfaceCard title="Your progress" colors={theme}>
        <Text style={[styles.body, { color: theme.textSecondary }]}>
          Your stats, achievements, and completed wins will appear here.
        </Text>
      </SurfaceCard>
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  title: { ...typography.pageTitle },
  body: { ...typography.body },
});
