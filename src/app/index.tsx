import { router } from 'expo-router';
import { Alert, StyleSheet, Text, View } from 'react-native';
import { AppScreen } from '../shared/ui/AppScreen';
import { BottomNavigation } from '../shared/ui/BottomNavigation';
import { BrandLogoMark, ContinuePuzzleCard, DifficultyModeCard } from '../shared/ui/HomeComponents';
import { DIFFICULTY_MODES, type DifficultyMode } from '../domain/sudoku/types';
import { useGameStore } from '../shared/state/gameStore';
import { themes, spacing } from '../shared/theme/tokens';

function getGreeting() {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 18) return 'Good afternoon';
  return 'Good evening';
}

export default function HomeRoute() {
  const themeId = useGameStore((state) => state.theme);
  const activeSession = useGameStore((state) => state.activeSession);
  const levelsByMode = useGameStore((state) => state.levelsByMode);
  const startNewGame = useGameStore((state) => state.startNewGame);
  const theme = themes[themeId];
  const activePuzzle = activeSession?.state.completion.status === 'in-progress' ? activeSession : null;
  const editableCount = activePuzzle?.state.puzzle.givens.flat().filter((value) => value === null).length ?? 0;
  const filledCount = activePuzzle?.state.entries.flat().filter((entry) => entry !== null).length ?? 0;
  const remainingCount = Math.max(0, editableCount - filledCount);
  const selectedMode = activePuzzle?.state.puzzle.difficulty ?? DIFFICULTY_MODES[0];

  function beginMode(mode: DifficultyMode) {
    const confirmStart = () => {
      if (startNewGame(mode)) router.push('/game');
      else Alert.alert('Puzzle unavailable', 'There is no puzzle available for this difficulty.');
    };

    if (activePuzzle) {
      Alert.alert(
        'Start a new game?',
        'Your current puzzle will be replaced.',
        [
          { text: 'Cancel', style: 'cancel' },
          { text: 'New Game', style: 'destructive', onPress: confirmStart },
        ],
      );
      return;
    }
    confirmStart();
  }

  return (
    <AppScreen footer={<BottomNavigation colors={theme} />} backgroundColor={theme.background} backgroundGradient={theme.pageGradient} contentGap={spacing.lg}>
      <View style={styles.greetingBlock}>
        <View style={styles.brandGreetingRow}>
          <BrandLogoMark colors={theme} />
          <Text style={[styles.heading, { color: theme.textPrimary }]}>{getGreeting()}</Text>
        </View>
        <Text style={[styles.subtitle, { color: theme.textSecondary }]}>A little focus goes a long way.</Text>
      </View>

      <View style={styles.bottomSection}>
        {activePuzzle && (
          <ContinuePuzzleCard
            colors={theme}
            difficulty={activePuzzle.state.puzzle.difficulty}
            currentLevel={levelsByMode[activePuzzle.state.puzzle.difficulty]}
            filledCells={filledCount}
            remainingCells={remainingCount}
            onResume={() => router.push('/game')}
          />
        )}

        <View style={styles.newGameSection}>
          <Text style={[styles.sectionTitle, { color: theme.textPrimary }]}>Start a New Game</Text>
          <View style={styles.modeGrid}>
            {DIFFICULTY_MODES.map((mode) => (
              <DifficultyModeCard
                key={mode}
                colors={theme}
                mode={mode}
                level={levelsByMode[mode]}
                selected={mode === selectedMode}
                onPress={() => beginMode(mode)}
              />
            ))}
          </View>
        </View>
      </View>
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  greetingBlock: { gap: spacing.xs },
  brandGreetingRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  heading: { flexShrink: 1, fontSize: 32, lineHeight: 38, fontWeight: '700' },
  subtitle: { fontSize: 16, lineHeight: 24, fontWeight: '400' },
  bottomSection: { marginTop: 'auto', gap: spacing.lg },
  newGameSection: { gap: spacing.sm },
  sectionTitle: { fontSize: 20, lineHeight: 26, fontWeight: '700' },
  modeGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
});
