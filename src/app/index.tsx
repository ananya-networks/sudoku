import { router, Link } from 'expo-router';
import { Alert, StyleSheet, Text, View } from 'react-native';
import { AppScreen } from '../shared/ui/AppScreen';
import { BottomNavigation } from '../shared/ui/BottomNavigation';
import { ContinuePuzzleCard, DifficultyModeCard, ThemedCard } from '../shared/ui/HomeComponents';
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
  const activeLevel = useGameStore((state) => state.activeLevel);
  const startNewGame = useGameStore((state) => state.startNewGame);
  const restartActiveGame = useGameStore((state) => state.restartActiveGame);
  const theme = themes[themeId];
  const activePuzzle = activeSession?.state.completion.status === 'in-progress' ? activeSession : null;
  const editableCount = activePuzzle?.state.puzzle.givens.flat().filter((value) => value === null).length ?? 0;
  const filledCount = activePuzzle?.state.entries.flat().filter((entry) => entry !== null).length ?? 0;
  const remainingCount = Math.max(0, editableCount - filledCount);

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

  function confirmRestart() {
    Alert.alert('Restart this puzzle?', 'Your current entries and notes will be cleared.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Restart', style: 'destructive', onPress: () => { restartActiveGame(); router.push('/game'); } },
    ]);
  }

  return (
    <AppScreen footer={<BottomNavigation colors={theme} />} backgroundColor={theme.background}>
      <View style={styles.header}>
        <Text style={[styles.brand, { color: theme.textPrimary }]}>Sudoku</Text>
        <Link href="/settings" style={[styles.headerLink, { color: theme.accent }]}>Settings</Link>
      </View>

      <View style={styles.greeting}>
        <Text style={[styles.heading, { color: theme.textPrimary }]}>{getGreeting()}</Text>
        <Text style={[styles.subtitle, { color: theme.textSecondary }]}>A little focus goes a long way.</Text>
      </View>

      {activePuzzle && activeLevel !== null && (
        <ContinuePuzzleCard
          colors={theme}
          difficulty={activePuzzle.state.puzzle.difficulty}
          currentLevel={activeLevel}
          filledCells={filledCount}
          remainingCells={remainingCount}
          onResume={() => router.push('/game')}
          onRestart={confirmRestart}
        />
      )}

      <ThemedCard title="Start a New Game" colors={theme}>
        <Text style={[styles.body, { color: theme.textSecondary }]}>Choose a difficulty to begin.</Text>
        <View style={styles.modeGrid}>
          {DIFFICULTY_MODES.map((mode) => (
            <DifficultyModeCard key={mode} colors={theme} mode={mode} onPress={() => beginMode(mode)} />
          ))}
        </View>
      </ThemedCard>
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  header: { minHeight: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  brand: { fontSize: 26, lineHeight: 32, fontWeight: '700' },
  headerLink: { fontSize: 15, lineHeight: 20, fontWeight: '600', padding: spacing.sm },
  greeting: { gap: spacing.xs, paddingVertical: spacing.sm },
  heading: { fontSize: 32, lineHeight: 38, fontWeight: '700' },
  subtitle: { fontSize: 17, lineHeight: 24 },
  body: { fontSize: 16, lineHeight: 24 },
  modeGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, justifyContent: 'space-between' },
});
