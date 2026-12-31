import { router, useIsFocused, useLocalSearchParams, useNavigation } from 'expo-router';
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Alert, AppState, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { canEraseAction } from '../domain/sudoku/session';
import { DIFFICULTY_MODES, type CellPosition, type DifficultyMode } from '../domain/sudoku/types';
import { AppScreen } from '../shared/ui/AppScreen';
import {
  DigitKeypad,
  GameControls,
  GameHeader,
  GamePausedOverlay,
  GameStatus,
  InputModeGroup,
  InputTooltipBanner,
  SudokuBoard9x9,
  type GameControlAction,
} from '../shared/ui/GameComponents';
import { LostOutcomeModal } from '../shared/ui/LostOutcome';
import { WinOutcomeView } from '../shared/ui/WinOutcome';
import { themes, spacing, type ThemeColors } from '../shared/theme/tokens';
import { resolveMoveSoundEffect, useGameSoundEffects } from '../shared/audio/soundEffects';
import { ELAPSED_PERSIST_INTERVAL_SECONDS, useGameStore } from '../shared/state/gameStore';

function ConnectedGameStatus({
  paused,
  isFocused,
  colors,
  onTogglePause,
}: {
  paused: boolean;
  isFocused: boolean;
  colors: ThemeColors;
  onTogglePause: () => void;
}) {
  const session = useGameStore((state) => state.activeSession);
  const resumeTimer = useGameStore((state) => state.resumeTimer);
  const pauseTimer = useGameStore((state) => state.pauseTimer);
  const persistElapsedTime = useGameStore((state) => state.persistElapsedTime);
  const getElapsedSeconds = useGameStore((state) => state.getElapsedSeconds);
  const [timerDisplay, setTimerDisplay] = useState<{ puzzleId: string | null; seconds: number }>(() => ({
    puzzleId: session?.state.puzzle.id ?? null,
    seconds: getElapsedSeconds(),
  }));

  const activePuzzleId = session?.state.puzzle.id ?? null;
  const completion = session?.state.completion.status ?? 'in-progress';
  const isTimerRunning = Boolean(activePuzzleId && completion === 'in-progress' && !paused && isFocused);

  useEffect(() => {
    if (!isTimerRunning) {
      pauseTimer(activePuzzleId ?? undefined);
      return;
    }

    let interval: ReturnType<typeof setInterval> | undefined;
    let lastPersistedCheckpoint = getElapsedSeconds();

    const syncTick = () => {
      const nextSeconds = getElapsedSeconds();
      setTimerDisplay({ puzzleId: activePuzzleId, seconds: nextSeconds });
      if (nextSeconds - lastPersistedCheckpoint >= ELAPSED_PERSIST_INTERVAL_SECONDS) {
        lastPersistedCheckpoint = nextSeconds;
        persistElapsedTime();
      }
    };

    const startInterval = () => {
      resumeTimer();
      setTimerDisplay({ puzzleId: activePuzzleId, seconds: getElapsedSeconds() });
      if (!interval) {
        interval = setInterval(syncTick, 1000);
      }
    };

    const stopInterval = () => {
      if (interval) {
        clearInterval(interval);
        interval = undefined;
      }
      pauseTimer(activePuzzleId ?? undefined);
    };

    if (AppState.currentState === 'active') {
      startInterval();
    }

    const subscription = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active') {
        startInterval();
      } else {
        stopInterval();
        setTimerDisplay({ puzzleId: activePuzzleId, seconds: getElapsedSeconds() });
      }
    });

    return () => {
      subscription.remove();
      stopInterval();
    };
  }, [activePuzzleId, isTimerRunning, resumeTimer, pauseTimer, persistElapsedTime, getElapsedSeconds]);

  if (!session) return null;
  const displayedSeconds =
    isTimerRunning && timerDisplay.puzzleId === activePuzzleId ? timerDisplay.seconds : getElapsedSeconds();

  return (
    <GameStatus
      session={session}
      elapsedSeconds={displayedSeconds}
      colors={colors}
      paused={paused}
      onTogglePause={onTogglePause}
    />
  );
}

export default function GameRoute() {
  const { width } = useWindowDimensions();
  const isFocused = useIsFocused();
  const navigation = useNavigation();
  const { mode, start } = useLocalSearchParams<{ mode?: string; start?: string }>();
  const handledStartRef = useRef<string | null>(null);
  const exitingRef = useRef(false);
  const [pausedPuzzleId, setPausedPuzzleId] = useState<string | null>(null);
  const themeId = useGameStore((state) => state.theme);
  const session = useGameStore((state) => state.activeSession);
  const levelsByMode = useGameStore((state) => state.levelsByMode);
  const inputMode = useGameStore((state) => state.inputMode);
  const selectedDigit = useGameStore((state) => state.selectedDigit);
  const inputTooltip = useGameStore((state) => state.inputTooltip);
  const pencilEnabled = useGameStore((state) => state.pencilEnabled);
  const autoNotesEnabled = useGameStore((state) => state.autoNotesEnabled);
  const autoNotesGrid = useGameStore((state) => state.autoNotesGrid);
  const availableHints = useGameStore((state) => state.availableHints);
  const startNewGame = useGameStore((state) => state.startNewGame);
  const tapCell = useGameStore((state) => state.tapCell);
  const tapDigit = useGameStore((state) => state.tapDigit);
  const clearInputTooltip = useGameStore((state) => state.clearInputTooltip);
  const setInputMode = useGameStore((state) => state.setInputMode);
  const togglePencil = useGameStore((state) => state.togglePencil);
  const autoNotes = useGameStore((state) => state.autoNotes);
  const eraseSelected = useGameStore((state) => state.eraseSelected);
  const undo = useGameStore((state) => state.undo);
  const smartHint = useGameStore((state) => state.smartHint);
  const restartActiveGame = useGameStore((state) => state.restartActiveGame);
  const abandonActiveGame = useGameStore((state) => state.abandonActiveGame);
  const abandonOutcomeSession = useGameStore((state) => state.abandonOutcomeSession);
  const { playSound } = useGameSoundEffects(session);
  const theme = themes[themeId];
  const completion = session?.state.completion.status ?? 'in-progress';
  const activePuzzleId = session?.state.puzzle.id;
  const paused = Boolean(activePuzzleId && pausedPuzzleId === activePuzzleId);
  const isAutoCompleteRunning = session?.state.autoComplete === 'running';
  const controlsLocked = paused || isAutoCompleteRunning;
  const outcomePuzzleId = activePuzzleId && (completion === 'won' || completion === 'lost') ? activePuzzleId : null;

  useLayoutEffect(() => {
    if (exitingRef.current) return;
    if (start && handledStartRef.current !== start) {
      handledStartRef.current = start;
      const requestedMode = DIFFICULTY_MODES.includes(mode as DifficultyMode) ? (mode as DifficultyMode) : 'beginner';
      if (!startNewGame(requestedMode)) {
        exitingRef.current = true;
        Alert.alert('Puzzle unavailable', 'There is no puzzle available for this difficulty.', [
          { text: 'OK', onPress: () => router.dismissTo('/') },
        ]);
      }
      return;
    }
    if (!session && !start) {
      startNewGame('beginner');
    }
  }, [mode, start, session, startNewGame]);

  useEffect(() => {
    if (!outcomePuzzleId) return;
    const unsubscribe = navigation.addListener('removed', () => {
      if (!exitingRef.current) {
        abandonOutcomeSession(outcomePuzzleId);
      }
    });
    return () => queueMicrotask(unsubscribe);
  }, [navigation, outcomePuzzleId, abandonOutcomeSession]);

  useEffect(() => {
    if (!inputTooltip) return;
    const timer = setTimeout(() => {
      clearInputTooltip();
    }, 2200);
    return () => clearTimeout(timer);
  }, [inputTooltip, clearInputTooltip]);

  const handleCellPress = useCallback(
    (cell: CellPosition) => {
      if (controlsLocked) return;
      const prev = useGameStore.getState();
      tapCell(cell);
      const sound = resolveMoveSoundEffect(prev, useGameStore.getState(), false);
      if (sound) playSound(sound);
    },
    [controlsLocked, tapCell, playSound],
  );

  const handleDigitPress = useCallback(
    (digit: number) => {
      if (controlsLocked) return;
      const prev = useGameStore.getState();
      tapDigit(digit);
      const sound = resolveMoveSoundEffect(prev, useGameStore.getState(), false);
      if (sound) playSound(sound);
    },
    [controlsLocked, tapDigit, playSound],
  );

  const handleTogglePause = useCallback(() => {
    playSound('ui_toggle');
    setPausedPuzzleId((current) => (current === activePuzzleId ? null : (activePuzzleId ?? null)));
  }, [activePuzzleId, playSound]);

  if (!session) {
    return (
      <AppScreen colors={theme}>
        <Text style={{ color: theme.textSecondary }}>Preparing a puzzle…</Text>
      </AppScreen>
    );
  }

  const hasUndo = session.undoStack.length > 0 && !controlsLocked;
  const activeAutoNotesGrid = autoNotesEnabled ? autoNotesGrid : null;
  const hasErase = canEraseAction(session.state, inputMode === 'digit-first', activeAutoNotesGrid);
  const gameControl = (action: GameControlAction) => {
    if (controlsLocked) return;
    switch (action) {
      case 'pencil':
        togglePencil();
        playSound('ui_toggle');
        break;
      case 'auto-notes':
        autoNotes();
        playSound('ui_toggle');
        break;
      case 'erase':
        eraseSelected();
        break;
      case 'undo':
        undo();
        break;
      case 'smart-hint': {
        const prev = useGameStore.getState();
        smartHint();
        const sound = resolveMoveSoundEffect(prev, useGameStore.getState(), true);
        if (sound) playSound(sound);
        break;
      }
    }
  };

  function restartAfterLoss() {
    setPausedPuzzleId(null);
    restartActiveGame();
  }

  function homeFromOutcome() {
    exitingRef.current = true;
    abandonActiveGame();
    router.dismissTo('/');
  }

  function navigateFromWin(href: '/' | '/profile') {
    exitingRef.current = true;
    abandonActiveGame();
    if (href === '/') {
      router.dismissTo('/');
    } else {
      router.replace('/profile');
    }
  }

  function startNextPuzzle() {
    if (!session) return;
    setPausedPuzzleId(null);
    const difficulty = session.state.puzzle.difficulty;
    if (!startNewGame(difficulty)) {
      exitingRef.current = true;
      abandonActiveGame();
      Alert.alert('Puzzle unavailable', 'There is no puzzle available for this difficulty.', [
        { text: 'OK', onPress: () => router.dismissTo('/') },
      ]);
    }
  }

  if (completion === 'won') {
    const completedLevel = Math.max(1, levelsByMode[session.state.puzzle.difficulty] - 1);
    return (
      <WinOutcomeView
        session={session}
        level={completedLevel}
        colors={theme}
        onNextPuzzle={startNextPuzzle}
        onNavigateTab={navigateFromWin}
      />
    );
  }

  const boardWidth = Math.max(280, Math.min(width - spacing.xs * 2, 620));
  const boardElement = (
    <SudokuBoard9x9
      session={session}
      boardWidth={boardWidth}
      numberScale={1}
      selectedDigit={selectedDigit}
      autoNotesGrid={activeAutoNotesGrid}
      colors={theme}
      onCellPress={handleCellPress}
    />
  );

  return (
    <View style={styles.screenRoot}>
      <View
        style={styles.screenRoot}
        accessibilityElementsHidden={completion === 'lost'}
        importantForAccessibility={completion === 'lost' ? 'no-hide-descendants' : 'auto'}
      >
        <AppScreen colors={theme} contentGap={spacing.xs} contentPaddingHorizontal={spacing.xs}>
          <GameHeader
            difficulty={session.state.puzzle.difficulty}
            level={levelsByMode[session.state.puzzle.difficulty]}
            colors={theme}
            onHome={() => router.dismissTo('/')}
            onSettings={() => router.push('/settings')}
          />
          <View style={styles.boardArea}>
            <ConnectedGameStatus
              paused={paused}
              isFocused={isFocused}
              colors={theme}
              onTogglePause={handleTogglePause}
            />
            {paused ? (
              <GamePausedOverlay
                boardWidth={boardWidth}
                colors={theme}
                onResume={() => {
                  playSound('ui_toggle');
                  setPausedPuzzleId(null);
                }}
              />
            ) : width < 288 ? (
              <ScrollView
                horizontal
                style={styles.horizontalBoardScroll}
                contentContainerStyle={styles.horizontalBoardContent}
                showsHorizontalScrollIndicator={false}
              >
                {boardElement}
              </ScrollView>
            ) : (
              boardElement
            )}
          </View>
          <View style={styles.bottomControls}>
            <GameControls
              colors={theme}
              pencilEnabled={pencilEnabled}
              pencilDisabled={controlsLocked}
              eraseEnabled={hasErase && !controlsLocked}
              undoEnabled={hasUndo}
              autoNotesSelected={autoNotesEnabled}
              autoNotesEnabled={!controlsLocked}
              hintEnabled={availableHints > 0 && !controlsLocked}
              hintCount={availableHints}
              onAction={gameControl}
            />
            <InputModeGroup
              mode={inputMode}
              colors={theme}
              disabled={controlsLocked}
              onChange={(nextMode) => {
                if (!controlsLocked) {
                  if (nextMode !== inputMode) playSound('ui_toggle');
                  setInputMode(nextMode);
                }
              }}
            />
            <View style={styles.keypadWrap}>
              {inputTooltip && <InputTooltipBanner message={inputTooltip.message} colors={theme} />}
              <DigitKeypad
                session={session}
                selectedDigit={selectedDigit}
                colors={theme}
                disabled={controlsLocked}
                onDigitPress={handleDigitPress}
              />
            </View>
          </View>
        </AppScreen>
      </View>
      {completion === 'lost' && (
        <LostOutcomeModal
          session={session}
          colors={theme}
          onRestart={restartAfterLoss}
          onNewGame={startNextPuzzle}
          onBackToHome={homeFromOutcome}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screenRoot: { flex: 1 },
  boardArea: { flexGrow: 1, justifyContent: 'center', gap: spacing.sm, paddingVertical: spacing.xs },
  horizontalBoardScroll: { flexGrow: 0, width: '100%' },
  horizontalBoardContent: { flexGrow: 1, alignItems: 'center', justifyContent: 'center' },
  bottomControls: { marginTop: 'auto', paddingTop: spacing.xs, gap: spacing.xs },
  keypadWrap: { position: 'relative' },
});
