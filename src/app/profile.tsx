import { useState } from 'react';
import { router } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { DIFFICULTY_MODES, type DifficultyMode } from '../domain/sudoku/types';
import { useGameStore } from '../shared/state/gameStore';
import { spacing, themes, typography } from '../shared/theme/tokens';
import { AppScreen } from '../shared/ui/AppScreen';
import { BottomNavigation } from '../shared/ui/BottomNavigation';
import { ClassicModeStats } from '../shared/ui/ProfileComponents';
import { SettingsIconButton } from '../shared/ui/SettingsComponents';

export default function ProfileRoute() {
  const themeId = useGameStore((state) => state.theme);
  const gameStatusByMode = useGameStore((state) => state.gameStatusByMode);
  const activeMode = useGameStore((state) => state.activeSession?.state.puzzle.difficulty);
  const [selectedMode, setSelectedMode] = useState<DifficultyMode>(activeMode ?? DIFFICULTY_MODES[0]);
  const theme = themes[themeId];

  return (
    <AppScreen footer={<BottomNavigation colors={theme} />} colors={theme} contentGap={spacing.lg}>
      <View style={styles.headerRow}>
        <Text style={[styles.title, { color: theme.textPrimary }]}>Personal</Text>
        <SettingsIconButton colors={theme} onPress={() => router.push('/settings')} />
      </View>

      <ClassicModeStats
        selectedMode={selectedMode}
        onSelectMode={setSelectedMode}
        statusByMode={gameStatusByMode}
        colors={theme}
      />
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
});
