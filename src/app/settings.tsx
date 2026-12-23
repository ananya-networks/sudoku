import { router } from 'expo-router';
import { Pressable, StyleSheet, Text } from 'react-native';
import { ArrowLeft } from 'lucide-react-native';
import { AppScreen } from '../shared/ui/AppScreen';
import { SurfaceCard } from '../shared/ui/SurfaceCard';
import { useGameStore } from '../shared/state/gameStore';
import { spacing, sizes, themes, typography } from '../shared/theme/tokens';

export default function SettingsRoute() {
  const themeId = useGameStore((state) => state.theme);
  const theme = themes[themeId];

  return (
    <AppScreen colors={theme}>
      <Pressable
        onPress={() => (router.canGoBack() ? router.back() : router.dismissTo('/'))}
        accessibilityRole="button"
        accessibilityLabel="Back"
        style={({ pressed }) => [styles.backButton, pressed && { opacity: 0.7 }]}
      >
        <ArrowLeft size={20} color={theme.textPrimary} strokeWidth={2} />
        <Text style={[styles.backLink, { color: theme.textPrimary }]}>Back</Text>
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
    minHeight: sizes.touchTarget,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingRight: spacing.sm,
  },
  backLink: { ...typography.controlLabel },
  title: { ...typography.pageTitle },
  body: { ...typography.body },
});
