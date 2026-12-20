import { router } from 'expo-router';
import { Alert, Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { Settings as SettingsIcon } from 'lucide-react-native';
import { AppScreen } from '../shared/ui/AppScreen';
import { BottomNavigation } from '../shared/ui/BottomNavigation';
import { ContinuePuzzleCard, DifficultyModeCard } from '../shared/ui/HomeComponents';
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
  const levelsByMode = useGameStore((state) => state.levelsByMode);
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
    <AppScreen footer={<BottomNavigation colors={theme} />} backgroundColor={theme.background} backgroundGradient={theme.pageGradient} contentGap={spacing.md}>
      <View style={[styles.header, { borderBottomColor: theme.border }]}>
        <Image
          source={require('../../assets/brand/primary.png')}
          resizeMode="contain"
          style={[styles.brandImage, themeId === 'midnight' && { tintColor: theme.textPrimary }]}
        />
        <Pressable onPress={() => router.push('/settings')} style={styles.settingsButton}>
          <SettingsIcon size={28} color={theme.textPrimary} strokeWidth={2} />
        </Pressable>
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

      <View style={styles.newGameSection}>
        <Text style={[styles.sectionTitle, { color: theme.textPrimary }]}>Start a New Game</Text>
        <View style={styles.modeList}>
          {DIFFICULTY_MODES.map((mode) => (
            <DifficultyModeCard
              key={mode}
              colors={theme}
              mode={mode}
              level={levelsByMode[mode] + 1}
              onPress={() => beginMode(mode)}
            />
          ))}
        </View>
      </View>
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  header: {
    minHeight: 48,
    marginHorizontal: -spacing.md,
    paddingHorizontal: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: 1,
  },
  brandImage: { width: 132, height: 44 },
  settingsButton: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  greeting: { gap: spacing.xs },
  heading: { fontSize: 36, lineHeight: 44, fontWeight: '700' },
  subtitle: { fontSize: 18, lineHeight: 26 },
  newGameSection: { gap: spacing.sm },
  sectionTitle: { fontSize: 20, lineHeight: 26, fontWeight: '700' },
  modeList: { gap: spacing.sm },
});
