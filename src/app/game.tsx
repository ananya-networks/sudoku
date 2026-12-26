import { router, useIsFocused, useLocalSearchParams, useNavigation } from 'expo-router';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Alert, AppState, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { canApplyAutoNotes, canEraseAction } from '../domain/sudoku/session';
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
import { useActiveSessionWithoutTimer, useGameStore } from '../shared/state/gameStore';

function ConnectedGameStatus({
  paused,
  colors,
  onTogglePause,
}: {
  paused: boolean;
  colors: ThemeColors;
  onTogglePause: () => void;
}) {
  const session = useGameStore((state) => state.activeSession);
  if (!session) return null;
  return <GameStatus session={session} colors={colors} paused={paused} onTogglePause={onTogglePause} />;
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
  const session = useActiveSessionWithoutTimer();
  const levelsByMode = useGameStore((state) => state.levelsByMode);
  const inputMode = useGameStore((state) => state.inputMode);
  const selectedDigit = useGameStore((state) => state.selectedDigit);
  const inputTooltip = useGameStore((state) => state.inputTooltip);
  const pencilEnabled = useGameStore((state) => state.pencilEnabled);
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
  const tick = useGameStore((state) => state.tick);
  const persistElapsedTime = useGameStore((state) => state.persistElapsedTime);
  const restartActiveGame = useGameStore((state) => state.restartActiveGame);
  const abandonActiveGame = useGameStore((state) => state.abandonActiveGame);
  const abandonOutcomeSession = useGameStore((state) => state.abandonOutcomeSession);
  const theme = themes[themeId];
  const completion = session?.state.completion.status ?? 'in-progress';
  const activePuzzleId = session?.state.puzzle.id;
  const paused = Boolean(activePuzzleId && pausedPuzzleId === activePuzzleId);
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
    if (!activePuzzleId || completion !== 'in-progress' || paused || !isFocused) return;
    let interval: ReturnType<typeof setInterval> | undefined;
    const startTimer = () => {
      if (!interval) interval = setInterval(tick, 1000);
    };
    const stopTimer = () => {
      if (interval) clearInterval(interval);
      interval = undefined;
    };

    if (AppState.currentState === 'active') startTimer();
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        startTimer();
      } else {
        stopTimer();
        persistElapsedTime();
      }
    });
    return () => {
      stopTimer();
      subscription.remove();
      persistElapsedTime();
    };
  }, [activePuzzleId, completion, paused, isFocused, tick, persistElapsedTime]);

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

  const hasAutoNotes = useMemo(() => (session ? canApplyAutoNotes(session) : false), [session]);

  const handleCellPress = useCallback(
    (cell: CellPosition) => {
      if (!paused) tapCell(cell);
    },
    [paused, tapCell],
  );

  const handleDigitPress = useCallback(
    (digit: number) => {
      if (!paused) tapDigit(digit);
    },
    [paused, tapDigit],
  );

  const handleTogglePause = useCallback(() => {
    setPausedPuzzleId((current) => (current === activePuzzleId ? null : (activePuzzleId ?? null)));
  }, [activePuzzleId]);

  if (!session) {
    return (
      <AppScreen colors={theme}>
        <Text style={{ color: theme.textSecondary }}>Preparing a puzzle…</Text>
      </AppScreen>
    );
  }

  const isAutoCompleteRunning = session.state.autoComplete === 'running';
  const controlsLocked = paused || isAutoCompleteRunning;
  const hasUndo = session.undoStack.length > 0 && !controlsLocked;
  const hasErase = canEraseAction(session.state, inputMode === 'digit-first' && !pencilEnabled);
  const gameControl = (action: GameControlAction) => {
    if (paused) return;
    switch (action) {
      case 'pencil':
        togglePencil();
        break;
      case 'auto-notes':
        autoNotes();
        break;
      case 'erase':
        eraseSelected();
        break;
      case 'undo':
        undo();
        break;
      case 'smart-hint':
        smartHint();
        break;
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

  const boardWidth = Math.max(280, Math.min(width - spacing.md * 2, 620));
  const boardElement = (
    <SudokuBoard9x9
      session={session}
      boardWidth={boardWidth}
      numberScale={1}
      selectedDigit={selectedDigit}
      colors={theme}
      onCellPress={handleCellPress}
    />
  );

  return (
    <View style={styles.screenRoot}>
      <AppScreen colors={theme} contentGap={spacing.xs}>
        <GameHeader
          difficulty={session.state.puzzle.difficulty}
          level={levelsByMode[session.state.puzzle.difficulty]}
          colors={theme}
          onHome={() => router.dismissTo('/')}
          onSettings={() => router.push('/settings')}
        />
        <View style={styles.boardArea}>
          <ConnectedGameStatus paused={paused} colors={theme} onTogglePause={handleTogglePause} />
          {paused ? (
            <GamePausedOverlay boardWidth={boardWidth} colors={theme} onResume={() => setPausedPuzzleId(null)} />
          ) : width < 344 ? (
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
            eraseEnabled={hasErase && !paused}
            undoEnabled={hasUndo}
            autoNotesEnabled={hasAutoNotes && !controlsLocked}
            hintEnabled={availableHints > 0 && !controlsLocked}
            hintCount={availableHints}
            onAction={gameControl}
          />
          <InputModeGroup
            mode={inputMode}
            colors={theme}
            disabled={controlsLocked}
            onChange={(nextMode) => {
              if (!paused) setInputMode(nextMode);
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
