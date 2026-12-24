import { router } from 'expo-router';
import { Alert, Pressable, StyleSheet, Text } from 'react-native';
import { ArrowLeft } from 'lucide-react-native';
import { AppScreen } from '../shared/ui/AppScreen';
import { SettingSegmentedRow, SettingToggleRow, ThemeSelector } from '../shared/ui/SettingsComponents';
import { SurfaceCard } from '../shared/ui/SurfaceCard';
import { useGameStore } from '../shared/state/gameStore';
import { spacing, sizes, themes, typography } from '../shared/theme/tokens';

export default function SettingsRoute() {
  const themeId = useGameStore((state) => state.theme);
  const mistakeLimitEnabled = useGameStore((state) => state.mistakeLimitEnabled);
  const mistakeLimit = useGameStore((state) => state.mistakeLimit);
  const soundEffectsEnabled = useGameStore((state) => state.soundEffectsEnabled);
  const inputMode = useGameStore((state) => state.inputMode);
  const activeSession = useGameStore((state) => state.activeSession);
  const setMistakeLimitEnabled = useGameStore((state) => state.setMistakeLimitEnabled);
  const setSoundEffectsEnabled = useGameStore((state) => state.setSoundEffectsEnabled);
  const setInputMode = useGameStore((state) => state.setInputMode);
  const setTheme = useGameStore((state) => state.setTheme);
  const theme = themes[themeId];

  function handleMistakeLimitChange(nextEnabled: boolean) {
    if (
      nextEnabled &&
      !mistakeLimitEnabled &&
      activeSession?.state.completion.status === 'in-progress' &&
      activeSession.state.mistakes >= mistakeLimit
    ) {
      Alert.alert(
        'Enable mistake limit?',
        `Your current puzzle already has ${activeSession.state.mistakes} mistakes. Re-enabling the ${mistakeLimit}-mistake limit will end this puzzle as Game Over.`,
        [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Enable Limit', style: 'destructive', onPress: () => setMistakeLimitEnabled(true) },
        ],
      );
      return;
    }

    setMistakeLimitEnabled(nextEnabled);
  }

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

      <SurfaceCard title="Gameplay & Audio" colors={theme}>
        <SettingToggleRow
          title="Mistake Limit"
          description={`End game after ${mistakeLimit} mistakes`}
          value={mistakeLimitEnabled}
          onValueChange={handleMistakeLimitChange}
          colors={theme}
        />
        <SettingToggleRow
          title="Sound Effects"
          description="Play a congratulatory sound on puzzle wins"
          value={soundEffectsEnabled}
          onValueChange={setSoundEffectsEnabled}
          colors={theme}
          showDivider
        />
        <SettingSegmentedRow
          title="Input Mode"
          description="Choose whether to select a cell or digit first"
          mode={inputMode}
          onChange={setInputMode}
          colors={theme}
          showDivider
        />
      </SurfaceCard>

      <SurfaceCard title="Theme" colors={theme}>
        <ThemeSelector selectedTheme={themeId} colors={theme} onSelectTheme={setTheme} />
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
});
