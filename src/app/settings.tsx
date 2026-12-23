import { router } from 'expo-router';
import { Pressable, StyleSheet, Text } from 'react-native';
import { ArrowLeft } from 'lucide-react-native';
import { AppScreen } from '../shared/ui/AppScreen';
import { SurfaceCard } from '../shared/ui/SurfaceCard';
import { useGameStore } from '../shared/state/gameStore';
import { spacing, themes } from '../shared/theme/tokens';

export default function SettingsRoute() {
  const themeId = useGameStore((state) => state.theme);
  const theme = themes[themeId];

  return (
    <AppScreen backgroundColor={theme.background} backgroundGradient={theme.pageGradient}>
      <Pressable
        onPress={() => (router.canGoBack() ? router.back() : router.dismissTo('/'))}
        accessibilityRole="button"
        accessibilityLabel="Back"
        style={({ pressed }) => [styles.backButton, pressed && { opacity: 0.7 }]}
      >
        <ArrowLeft size={20} color={theme.accent} strokeWidth={2} />
        <Text style={[styles.backLink, { color: theme.accent }]}>Back</Text>
      </Pressable>
      <Text style={[styles.title, { color: theme.textPrimary }]}>Settings</Text>
      <SurfaceCard title="Preferences" colors={theme}>
        <Text style={[styles.body, { color: theme.textSecondary }]}>
          Game, sound, and appearance preferences will be available here.
        </Text>
      </SurfaceCard>
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  backButton: {
    alignSelf: 'flex-start',
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingRight: spacing.sm,
  },
  backLink: { fontSize: 15, fontWeight: '600' },
  title: { fontSize: 30, fontWeight: '700' },
  body: { fontSize: 16, lineHeight: 24 },
});
