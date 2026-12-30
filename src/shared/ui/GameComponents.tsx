import { memo, useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { AccessibilityInfo, Animated, Easing, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { ArrowLeft, Eraser, Lightbulb, Pause, Pencil, PencilSparkles, Play, RotateCcw } from 'lucide-react-native';
import { SettingsIconButton } from './SettingsComponents';
import { getRemainingDigitCounts, type GameSession } from '../../domain/sudoku/session';
import type { CellPosition, DifficultyMode, NotesGrid, PlayerEntry, ScoreFeedback } from '../../domain/sudoku/types';
import type { ThemeColors } from '../theme/tokens';
import { borderWidths, radii, shadows, sizes, spacing, typography } from '../theme/tokens';

const EMPTY_NOTES: readonly number[] = [];
const NOTE_GRID_INSET = 2;
const SCORE_POPUP_WIDTH = 64;
const SCORE_POPUP_HEIGHT = 22;
const SCORE_POPUP_DURATION_MS = 750;

const difficultyLabels: Record<DifficultyMode, string> = {
  beginner: 'Beginner',
  easy: 'Easy',
  medium: 'Medium',
  hard: 'Hard',
  expert: 'Expert',
  extreme: 'Extreme',
};

export function GameHeader({
  difficulty,
  level,
  colors,
  onHome,
  onSettings,
}: {
  difficulty: DifficultyMode;
  level: number;
  colors: ThemeColors;
  onHome: () => void;
  onSettings: () => void;
}) {
  return (
    <View style={styles.header}>
      <Pressable
        onPress={onHome}
        accessibilityRole="button"
        accessibilityLabel="Back to Home"
        style={({ pressed }) => [styles.headerIconAction, pressed && { opacity: 0.65 }]}
      >
        <ArrowLeft size={22} color={colors.textPrimary} strokeWidth={2} />
      </Pressable>
      <View style={styles.headerTitleWrap}>
        <Text style={[styles.headerTitle, { color: colors.textPrimary }]} numberOfLines={1}>
          {difficultyLabels[difficulty]} · Lv {level}
        </Text>
      </View>
      <SettingsIconButton colors={colors} onPress={onSettings} />
    </View>
  );
}

export function GameStatus({
  session,
  elapsedSeconds,
  colors,
  paused = false,
  onTogglePause,
}: {
  session: GameSession;
  elapsedSeconds?: number;
  colors: ThemeColors;
  paused?: boolean;
  onTogglePause?: () => void;
}) {
  const { state } = session;
  const shownSeconds = elapsedSeconds ?? state.elapsedSeconds;
  const hasMistake = state.mistakes > 0;
  const PauseIcon = paused ? Play : Pause;

  return (
    <View style={styles.statusBar}>
      <View style={styles.statusLeft}>
        <Text style={[styles.statusMistakes, styles.tabularText, { color: colors.textSecondary }]}>
          Mistakes{' '}
          <Text
            style={[hasMistake && styles.statusMetaStrong, { color: hasMistake ? colors.error : colors.textSecondary }]}
          >
            {state.mistakeLimit === null ? `${state.mistakes}` : `${state.mistakes}/${state.mistakeLimit}`}
          </Text>
        </Text>
      </View>

      <View style={styles.statusMiddle}>
        <Text style={[styles.statusScore, styles.tabularText, { color: colors.highlightText }]}>
          Score: <Text style={styles.statusMetaStrong}>{state.score.toLocaleString()}</Text>
        </Text>
      </View>

      <View style={styles.statusEnd}>
        <Text style={[styles.statusSubtle, styles.tabularText, { color: colors.textSecondary }]}>
          {formatTime(shownSeconds)}
        </Text>
        <Pressable
          onPress={onTogglePause}
          disabled={!onTogglePause}
          accessibilityRole="button"
          accessibilityLabel={paused ? 'Resume timer' : 'Pause timer'}
          style={({ pressed }) => [styles.pauseTouchTarget, pressed && onTogglePause && { opacity: 0.7 }]}
        >
          <View style={[styles.pauseButton, { backgroundColor: colors.peerCell, borderColor: colors.border }]}>
            <PauseIcon size={12} color={colors.textSecondary} strokeWidth={2} fill={colors.textSecondary} />
          </View>
        </Pressable>
      </View>
    </View>
  );
}

const CELL_POSITIONS_9X9: readonly (readonly CellPosition[])[] = Array.from({ length: 9 }, (_, row) =>
  Array.from({ length: 9 }, (_, column) => ({ row, column })),
);

interface ActiveScorePopup {
  readonly key: number;
  readonly feedback: ScoreFeedback;
}

export const SudokuBoard9x9 = memo(function SudokuBoard9x9({
  session,
  boardWidth,
  numberScale,
  selectedDigit,
  autoNotesGrid = null,
  colors,
  onCellPress,
}: {
  session: GameSession;
  boardWidth: number;
  numberScale: number;
  selectedDigit: number | null;
  autoNotesGrid?: NotesGrid | null;
  colors: ThemeColors;
  onCellPress: (cell: CellPosition) => void;
}) {
  const { state } = session;
  const selectedCell = state.selectedCell;
  const selectedGiven = selectedCell ? state.puzzle.givens[selectedCell.row]?.[selectedCell.column] : null;
  const selectedEntry = selectedCell ? state.entries[selectedCell.row]?.[selectedCell.column] : null;
  const selectedValue = selectedGiven ?? selectedEntry?.value ?? null;
  const displayNotes = autoNotesGrid ?? state.notes;
  const innerCellSize = (boardWidth - 14) / 9;
  const numberSize = Math.min(40, Math.ceil(innerCellSize * 0.7 * numberScale));
  const noteSlotSize = (innerCellSize - NOTE_GRID_INSET * 2) / 3;
  const noteSize = Math.max(9, Math.min(15, Math.floor(noteSlotSize)));
  const noteLineHeight = Math.max(noteSize, Math.floor(noteSlotSize));
  const [reduceMotion, setReduceMotion] = useState(false);
  const [activeScorePopups, setActiveScorePopups] = useState<readonly ActiveScorePopup[]>([]);
  const popupKeyRef = useRef(0);
  const lastScoreFeedback = session.lastScoreFeedback ?? null;
  const initialScoreFeedbackRef = useRef<ScoreFeedback | null>(lastScoreFeedback);

  useEffect(() => {
    if (!lastScoreFeedback) {
      initialScoreFeedbackRef.current = null;
      return;
    }
    // Skip replaying a pre-existing feedback object if the board remounts (e.g., StrictMode).
    if (lastScoreFeedback === initialScoreFeedbackRef.current) {
      return;
    }
    initialScoreFeedbackRef.current = null;
    popupKeyRef.current += 1;
    const key = popupKeyRef.current;
    setActiveScorePopups((current) => [...current, { key, feedback: lastScoreFeedback }]);
  }, [lastScoreFeedback]);

  const handleScorePopupDone = useCallback((key: number) => {
    setActiveScorePopups((current) => current.filter((item) => item.key !== key));
  }, []);

  useEffect(() => {
    let mounted = true;
    AccessibilityInfo.isReduceMotionEnabled?.()
      .then((enabled) => {
        if (mounted) setReduceMotion(Boolean(enabled));
      })
      .catch(() => {});
    const subscription = AccessibilityInfo.addEventListener?.('reduceMotionChanged', (enabled) => {
      setReduceMotion(Boolean(enabled));
    });
    return () => {
      mounted = false;
      subscription?.remove?.();
    };
  }, []);

  const activeConflict = session.lastConflict ?? null;
  const conflictKeys = new Set((activeConflict?.animatedCells ?? []).map(({ row, column }) => `${row}-${column}`));

  return (
    <View style={[styles.boardWrapper, { width: boardWidth }]}>
      <View style={[styles.board, { width: boardWidth, backgroundColor: colors.surface, borderColor: colors.boxLine }]}>
        {state.puzzle.givens.map((row, rowIndex) => (
          <View key={rowIndex} style={styles.boardRow}>
            {row.map((given, columnIndex) => {
              const position = CELL_POSITIONS_9X9[rowIndex]?.[columnIndex] ?? { row: rowIndex, column: columnIndex };
              const entry = state.entries[rowIndex]?.[columnIndex] ?? null;
              const isSelected = selectedCell?.row === rowIndex && selectedCell.column === columnIndex;
              const value = given ?? entry?.value ?? null;
              const isPeer = !isSelected && isPeerOf9x9(position, selectedCell);
              const isInvalid = entry?.validity === 'invalid';
              const matchingDigit = selectedDigit ?? selectedValue;
              const isMatching = matchingDigit !== null && value === matchingDigit && !isSelected && !isInvalid;
              const conflictId = conflictKeys.has(`${rowIndex}-${columnIndex}`) ? (activeConflict?.id ?? null) : null;

              return (
                <SudokuBoardCell
                  key={`${rowIndex}-${columnIndex}`}
                  position={position}
                  given={given}
                  entry={entry}
                  notes={displayNotes[rowIndex]?.[columnIndex] ?? EMPTY_NOTES}
                  value={value}
                  matchingDigit={matchingDigit}
                  isSelected={isSelected}
                  isPeer={isPeer}
                  isMatching={isMatching}
                  isInvalid={isInvalid}
                  conflictId={conflictId}
                  reduceMotion={reduceMotion}
                  numberSize={numberSize}
                  noteSize={noteSize}
                  noteLineHeight={noteLineHeight}
                  colors={colors}
                  onPress={onCellPress}
                />
              );
            })}
          </View>
        ))}
      </View>
      {activeScorePopups.map((popup) => (
        <ScorePopupItem
          key={popup.key}
          popupKey={popup.key}
          feedback={popup.feedback}
          innerCellSize={innerCellSize}
          reduceMotion={reduceMotion}
          colors={colors}
          onDone={handleScorePopupDone}
        />
      ))}
    </View>
  );
});

function ScorePopupItem({
  popupKey,
  feedback,
  innerCellSize,
  reduceMotion,
  colors,
  onDone,
}: {
  popupKey: number;
  feedback: ScoreFeedback;
  innerCellSize: number;
  reduceMotion: boolean;
  colors: ThemeColors;
  onDone: (key: number) => void;
}) {
  const [progress] = useState(() => new Animated.Value(0));

  useEffect(() => {
    if (reduceMotion) {
      progress.setValue(0.5);
      const timer = setTimeout(() => {
        onDone(popupKey);
      }, 650);
      return () => clearTimeout(timer);
    }

    const useNativeDriver = Platform.OS !== 'web';
    progress.setValue(0);
    const animation = Animated.timing(progress, {
      toValue: 1,
      duration: SCORE_POPUP_DURATION_MS,
      easing: Easing.out(Easing.cubic),
      useNativeDriver,
    });
    animation.start(({ finished }) => {
      if (finished) {
        onDone(popupKey);
      }
    });

    return () => {
      animation.stop();
    };
  }, [onDone, popupKey, progress, reduceMotion]);

  const { row, column } = feedback.cell;
  const centerX = borderWidths.thick + column * innerCellSize + column + Math.floor(column / 3) + innerCellSize / 2;
  const centerY = borderWidths.thick + row * innerCellSize + row + Math.floor(row / 3) + innerCellSize / 2;
  // Anchor just below the placed digit so the value stays readable while the popup shows.
  const anchorTop = centerY + innerCellSize * 0.24 - SCORE_POPUP_HEIGHT / 2;
  const label = `+${feedback.amount}`;

  const opacity = reduceMotion
    ? 1
    : progress.interpolate({
        inputRange: [0, 0.15, 0.6, 1],
        outputRange: [0.9, 1, 1, 0],
      });
  const scale = reduceMotion
    ? 1
    : progress.interpolate({
        inputRange: [0, 0.15, 0.6, 1],
        outputRange: [0.85, 1, 1, 0.85],
      });
  const translateY = reduceMotion
    ? 0
    : progress.interpolate({
        inputRange: [0, 0.15, 0.6, 1],
        outputRange: [0, -2, -3, -12],
      });

  return (
    <Animated.View
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[
        styles.scorePopup,
        {
          left: centerX - SCORE_POPUP_WIDTH / 2,
          top: anchorTop,
          opacity,
          transform: [{ translateY }, { scale }],
        },
      ]}
    >
      <View
        style={[
          styles.scorePopupPill,
          {
            backgroundColor: colors.surface,
            shadowColor: colors.shadow,
          },
        ]}
      >
        <Text style={[styles.scorePopupText, { color: colors.highlightText }]}>{label}</Text>
      </View>
    </Animated.View>
  );
}

function ConflictPulseOverlay({
  conflictId,
  reduceMotion,
  errorColor,
}: {
  conflictId: number;
  reduceMotion: boolean;
  errorColor: string;
}) {
  const [pulseAnim] = useState(() => new Animated.Value(0));

  useEffect(() => {
    if (reduceMotion) {
      pulseAnim.setValue(1);
      const timer = setTimeout(() => {
        pulseAnim.setValue(0);
      }, 450);
      return () => {
        clearTimeout(timer);
        pulseAnim.setValue(0);
      };
    }

    const useNativeDriver = Platform.OS !== 'web';
    pulseAnim.setValue(0);
    const animation = Animated.sequence([
      Animated.timing(pulseAnim, { toValue: 1, duration: 120, useNativeDriver }),
      Animated.delay(180),
      Animated.timing(pulseAnim, { toValue: 0, duration: 220, useNativeDriver }),
    ]);
    animation.start();

    return () => {
      animation.stop();
      pulseAnim.setValue(0);
    };
  }, [conflictId, pulseAnim, reduceMotion]);

  return (
    <Animated.View
      pointerEvents="none"
      style={[
        StyleSheet.absoluteFill,
        {
          backgroundColor: `${errorColor}26`,
          opacity: pulseAnim,
        },
      ]}
    />
  );
}

function ConflictShakeDigit({ conflictId, children }: { conflictId: number; children: ReactNode }) {
  const [shakeAnim] = useState(() => new Animated.Value(0));

  useEffect(() => {
    const useNativeDriver = Platform.OS !== 'web';
    shakeAnim.setValue(0);
    const animation = Animated.sequence([
      Animated.timing(shakeAnim, { toValue: -4, duration: 55, useNativeDriver }),
      Animated.timing(shakeAnim, { toValue: 4, duration: 55, useNativeDriver }),
      Animated.timing(shakeAnim, { toValue: -3, duration: 50, useNativeDriver }),
      Animated.timing(shakeAnim, { toValue: 2, duration: 50, useNativeDriver }),
      Animated.timing(shakeAnim, { toValue: 0, duration: 50, useNativeDriver }),
    ]);
    animation.start();

    return () => {
      animation.stop();
      shakeAnim.setValue(0);
    };
  }, [conflictId, shakeAnim]);

  return <Animated.View style={{ transform: [{ translateX: shakeAnim }] }}>{children}</Animated.View>;
}

const SudokuBoardCell = memo(function SudokuBoardCell({
  position,
  given,
  entry,
  notes,
  value,
  matchingDigit,
  isSelected,
  isPeer,
  isMatching,
  isInvalid,
  conflictId,
  reduceMotion,
  numberSize,
  noteSize,
  noteLineHeight,
  colors,
  onPress,
}: {
  position: CellPosition;
  given: number | null;
  entry: PlayerEntry | null;
  notes: readonly number[];
  value: number | null;
  matchingDigit: number | null;
  isSelected: boolean;
  isPeer: boolean;
  isMatching: boolean;
  isInvalid: boolean;
  conflictId: number | null;
  reduceMotion: boolean;
  numberSize: number;
  noteSize: number;
  noteLineHeight: number;
  colors: ThemeColors;
  onPress: (cell: CellPosition) => void;
}) {
  const { row: rowIndex, column: columnIndex } = position;
  const hasNote = given === null && entry === null && notes.length > 0;
  let backgroundColor: string = colors.surface;
  if (isPeer) backgroundColor = colors.peerCell;
  if (isMatching) backgroundColor = colors.matchingCell;
  if (isSelected) backgroundColor = colors.selectedCell;
  if (isInvalid) backgroundColor = isSelected ? `${colors.error}2E` : `${colors.error}18`;

  const isBoxRight = columnIndex % 3 === 2 && columnIndex < 8;
  const isBoxBottom = rowIndex % 3 === 2 && rowIndex < 8;
  const cellCoords = `Row ${rowIndex + 1} Column ${columnIndex + 1}`;
  let cellLabel = `${cellCoords}, empty`;
  if (given !== null) {
    cellLabel = `${cellCoords}, given ${given}`;
  } else if (isInvalid && value !== null) {
    cellLabel = `${cellCoords}, invalid ${value}`;
  } else if (value !== null) {
    cellLabel = `${cellCoords}, ${value}`;
  } else if (notes.length > 0) {
    cellLabel = `${cellCoords}, notes ${notes.join(' ')}`;
  }

  const digitColor = isInvalid
    ? colors.error
    : isSelected || isMatching
      ? given !== null
        ? colors.onSelectedCell.given
        : colors.onSelectedCell.entered
      : given !== null
        ? colors.textPrimary
        : colors.highlightText;
  const noteColor = isSelected ? colors.onSelectedCell.note : colors.textSecondary;

  const digitText =
    value !== null ? (
      <Text
        style={[
          styles.cellValue,
          {
            fontSize: numberSize,
            color: digitColor,
            textDecorationLine: isInvalid ? 'underline' : 'none',
          },
        ]}
      >
        {value}
      </Text>
    ) : null;

  return (
    <Pressable
      onPress={() => onPress(position)}
      accessibilityRole="button"
      accessibilityLabel={cellLabel}
      accessibilityState={{ selected: isSelected }}
      style={({ pressed }) => [
        styles.cell,
        {
          backgroundColor,
          borderRightWidth: columnIndex === 8 ? 0 : isBoxRight ? 2 : 1,
          borderBottomWidth: rowIndex === 8 ? 0 : isBoxBottom ? 2 : 1,
          borderRightColor: isBoxRight ? colors.boxLine : colors.gridLine,
          borderBottomColor: isBoxBottom ? colors.boxLine : colors.gridLine,
        },
        pressed && { opacity: 0.82 },
      ]}
    >
      {isInvalid && isSelected && (
        <View
          pointerEvents="none"
          style={[StyleSheet.absoluteFill, { borderWidth: borderWidths.medium, borderColor: colors.error }]}
        />
      )}
      {conflictId !== null && (
        <ConflictPulseOverlay conflictId={conflictId} reduceMotion={reduceMotion} errorColor={colors.error} />
      )}
      {digitText !== null ? (
        conflictId !== null && !reduceMotion ? (
          <ConflictShakeDigit conflictId={conflictId}>{digitText}</ConflictShakeDigit>
        ) : (
          digitText
        )
      ) : hasNote ? (
        <View style={styles.notesGrid}>
          {Array.from({ length: 9 }, (_, noteIndex) => {
            const noteDigit = noteIndex + 1;
            const note = notes.includes(noteDigit);
            const isMatchedNote = note && matchingDigit !== null && noteDigit === matchingDigit;
            return (
              <View key={noteIndex} style={styles.noteSlot}>
                {note ? (
                  <View
                    style={
                      isMatchedNote
                        ? [
                            styles.noteHighlight,
                            { backgroundColor: colors.accent, minWidth: noteLineHeight, height: noteLineHeight },
                          ]
                        : undefined
                    }
                  >
                    <Text
                      style={[
                        styles.note,
                        isMatchedNote && styles.noteMatched,
                        {
                          color: isMatchedNote ? colors.onAccent : noteColor,
                          fontSize: noteSize,
                          lineHeight: noteLineHeight,
                        },
                      ]}
                    >
                      {noteDigit}
                    </Text>
                  </View>
                ) : null}
              </View>
            );
          })}
        </View>
      ) : null}
    </Pressable>
  );
});

function isPeerOf9x9(cell: CellPosition, selected: CellPosition | null): boolean {
  if (!selected) return false;
  const sameBox =
    Math.floor(cell.row / 3) === Math.floor(selected.row / 3) &&
    Math.floor(cell.column / 3) === Math.floor(selected.column / 3);
  return cell.row === selected.row || cell.column === selected.column || sameBox;
}

export function InputModeGroup({
  mode,
  colors,
  disabled = false,
  onChange,
}: {
  mode: 'cell-first' | 'digit-first';
  colors: ThemeColors;
  disabled?: boolean;
  onChange: (mode: 'cell-first' | 'digit-first') => void;
}) {
  return (
    <View style={styles.modeRow}>
      <Text style={[styles.remainingLabel, { color: colors.textSecondary }]}>Remaining</Text>
      <View style={[styles.modeGroup, disabled && styles.controlDisabled]}>
        {(['cell-first', 'digit-first'] as const).map((choice) => {
          const selected = mode === choice;
          const label = choice === 'cell-first' ? 'Cell First' : 'Digit First';
          return (
            <Pressable
              key={choice}
              disabled={disabled}
              onPress={() => onChange(choice)}
              accessibilityRole="button"
              accessibilityLabel={label}
              accessibilityState={{ selected, disabled }}
              style={styles.modeButton}
            >
              {({ pressed }) => (
                <View
                  style={[
                    styles.modeButtonVisual,
                    selected && { backgroundColor: colors.accent },
                    pressed && !selected && !disabled && { backgroundColor: colors.selectedCell },
                  ]}
                >
                  <Text
                    style={[
                      styles.modeButtonText,
                      selected && styles.modeButtonTextSelected,
                      { color: selected ? colors.onAccent : colors.textSecondary },
                    ]}
                  >
                    {label}
                  </Text>
                </View>
              )}
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

export const DigitKeypad = memo(function DigitKeypad({
  session,
  selectedDigit,
  colors,
  disabled: keypadDisabled = false,
  onDigitPress,
}: {
  session: GameSession;
  selectedDigit: number | null;
  colors: ThemeColors;
  disabled?: boolean;
  onDigitPress: (digit: number) => void;
}) {
  const placed = getRemainingDigitCounts(session.state);

  return (
    <View style={styles.keypad}>
      {placed.map(({ digit, remaining }) => {
        const disabled = keypadDisabled || remaining === 0;
        const selected = !disabled && selectedDigit === digit;
        return (
          <Pressable
            key={digit}
            disabled={disabled}
            onPress={() => onDigitPress(digit)}
            accessibilityRole="button"
            accessibilityLabel={`Digit ${digit}, ${remaining} remaining`}
            accessibilityState={{ selected, disabled }}
            style={({ pressed }) => [
              styles.digitKey,
              {
                backgroundColor: selected ? colors.selectedKey.background : colors.surface,
                borderColor: selected ? colors.selectedKey.border : colors.border,
              },
              disabled && { backgroundColor: colors.background, borderColor: colors.border },
              pressed && !disabled && { opacity: 0.7 },
            ]}
          >
            <View style={styles.digitWrap}>
              <Text
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.75}
                style={[
                  styles.digitText,
                  { color: disabled ? colors.disabled : selected ? colors.selectedKey.text : colors.highlightText },
                ]}
              >
                {digit}
              </Text>
            </View>
            <Text
              numberOfLines={1}
              adjustsFontSizeToFit
              style={[
                styles.remainingText,
                { color: disabled ? colors.disabled : selected ? colors.selectedKey.text : colors.textSecondary },
              ]}
            >
              {remaining}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
});

export function InputTooltipBanner({ message, colors }: { message: string; colors: ThemeColors }) {
  return (
    <View
      accessible
      pointerEvents="none"
      accessibilityRole="alert"
      accessibilityLiveRegion="polite"
      style={[
        styles.tooltipContainer,
        {
          backgroundColor: colors.textPrimary,
          borderColor: colors.border,
          shadowColor: colors.shadow,
        },
      ]}
    >
      <Text style={[styles.tooltipText, { color: colors.surface }]}>{message}</Text>
    </View>
  );
}

export type GameControlAction = 'pencil' | 'auto-notes' | 'erase' | 'undo' | 'smart-hint';

export function GameControls({
  colors,
  pencilEnabled,
  pencilDisabled = false,
  eraseEnabled = false,
  undoEnabled,
  autoNotesSelected = false,
  autoNotesEnabled = true,
  hintEnabled,
  hintCount,
  onAction,
}: {
  colors: ThemeColors;
  pencilEnabled: boolean;
  pencilDisabled?: boolean;
  eraseEnabled?: boolean;
  undoEnabled: boolean;
  autoNotesSelected?: boolean;
  autoNotesEnabled?: boolean;
  hintEnabled: boolean;
  hintCount: number;
  onAction: (action: GameControlAction) => void;
}) {
  const controls: { action: GameControlAction; label: string; selected?: boolean; disabled?: boolean }[] = [
    { action: 'undo', label: 'Undo', disabled: !undoEnabled },
    { action: 'erase', label: 'Erase', disabled: !eraseEnabled },
    { action: 'pencil', label: 'Pencil', selected: pencilEnabled, disabled: pencilDisabled },
    { action: 'auto-notes', label: 'Auto Notes', selected: autoNotesSelected, disabled: !autoNotesEnabled },
    { action: 'smart-hint', label: 'Smart Hint', disabled: !hintEnabled },
  ];

  return (
    <View style={styles.controls}>
      {controls.map((control) => {
        const selected = Boolean(control.selected);
        const disabled = Boolean(control.disabled);
        const iconCircleBg = selected ? colors.selectedCell : colors.surface;
        const iconTintColor = disabled
          ? colors.disabled
          : selected
            ? colors.onSelectedCell.entered
            : colors.textPrimary;
        const labelTintColor = disabled ? colors.disabled : selected ? colors.highlightText : colors.textPrimary;
        const isSmartHint = control.action === 'smart-hint';

        return (
          <Pressable
            key={control.action}
            disabled={disabled}
            onPress={() => onAction(control.action)}
            accessibilityRole="button"
            accessibilityLabel={isSmartHint ? `${control.label}, ${hintCount} remaining` : control.label}
            accessibilityState={{ selected, disabled }}
            style={({ pressed }) => [
              styles.controlItem,
              disabled && styles.controlDisabled,
              pressed && !disabled && styles.controlPressed,
            ]}
          >
            <View
              style={[
                styles.controlIconCircle,
                {
                  backgroundColor: iconCircleBg,
                  borderColor: selected ? colors.selectedCell : colors.border,
                },
              ]}
            >
              <ControlIcon action={control.action} color={iconTintColor} />
              {isSmartHint && (
                <View
                  style={[
                    styles.hintBadge,
                    {
                      backgroundColor: hintCount > 0 ? colors.accent : colors.disabled,
                      borderColor: colors.surface,
                    },
                  ]}
                >
                  <Text style={[styles.hintBadgeText, { color: colors.onAccent }]}>{hintCount}</Text>
                </View>
              )}
            </View>
            <Text
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.8}
              style={[styles.controlText, selected && styles.controlTextSelected, { color: labelTintColor }]}
            >
              {control.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

function ControlIcon({ action, color }: { action: GameControlAction; color: string }) {
  switch (action) {
    case 'undo':
      return <RotateCcw size={21} color={color} strokeWidth={1.9} />;
    case 'erase':
      return <Eraser size={21} color={color} strokeWidth={1.9} />;
    case 'pencil':
      return <Pencil size={21} color={color} strokeWidth={1.9} />;
    case 'auto-notes':
      return <PencilSparkles size={21} color={color} strokeWidth={1.9} />;
    case 'smart-hint':
      return <Lightbulb size={21} color={color} strokeWidth={1.9} />;
  }
}

export function GamePausedOverlay({
  boardWidth,
  colors,
  onResume,
}: {
  boardWidth: number;
  colors: ThemeColors;
  onResume: () => void;
}) {
  return (
    <View
      style={[
        styles.pausedBoard,
        {
          width: boardWidth,
          height: boardWidth,
          backgroundColor: colors.surface,
          borderColor: colors.boxLine,
          shadowColor: colors.shadow,
        },
      ]}
    >
      <View
        style={[
          styles.pausedBadge,
          {
            backgroundColor: colors.selectedCell,
            borderColor: colors.border,
          },
        ]}
      >
        <Pause size={24} color={colors.onSelectedCell.entered} strokeWidth={2} />
      </View>
      <Text style={[styles.pausedTitle, { color: colors.textPrimary }]}>Game Paused</Text>
      <Text style={[styles.pausedSubtitle, { color: colors.textSecondary }]}>
        The board is hidden while the timer is stopped.
      </Text>
      <Pressable
        onPress={onResume}
        accessibilityRole="button"
        accessibilityLabel="Resume game"
        style={({ pressed }) => [styles.pausedButtonWrap, pressed && { opacity: 0.85 }]}
      >
        <LinearGradient
          colors={colors.primaryGradient}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 0 }}
          style={styles.pausedButton}
        >
          <Play size={16} color={colors.onAccent} strokeWidth={2.3} />
          <Text style={[styles.pausedButtonText, { color: colors.onAccent }]}>Resume</Text>
        </LinearGradient>
      </Pressable>
    </View>
  );
}

export function formatTime(seconds: number): string {
  const minutes = Math.floor(seconds / 60)
    .toString()
    .padStart(2, '0');
  const remainingSeconds = (seconds % 60).toString().padStart(2, '0');
  return `${minutes}:${remainingSeconds}`;
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  headerTitleWrap: { flex: 1, minWidth: 0 },
  headerTitle: { ...typography.sectionTitle, textAlign: 'center' },
  headerIconAction: {
    width: sizes.touchTarget,
    height: sizes.touchTarget,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statusBar: {
    minHeight: sizes.touchTarget,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    paddingHorizontal: spacing.xs,
  },
  statusLeft: { flex: 1, minWidth: 0, alignItems: 'flex-start', justifyContent: 'center' },
  statusMiddle: { alignItems: 'center', justifyContent: 'center' },
  statusEnd: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: spacing.xxs,
  },
  statusMistakes: { ...typography.meta },
  statusScore: { ...typography.controlLabel, fontWeight: '500' },
  statusSubtle: { ...typography.meta },
  pauseTouchTarget: {
    width: sizes.touchTarget,
    height: sizes.touchTarget,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pauseButton: {
    width: 24,
    height: 24,
    borderRadius: radii.pill,
    borderWidth: borderWidths.hairline,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statusMetaStrong: { fontWeight: '700' },
  tabularText: { fontVariant: ['tabular-nums'] },
  boardWrapper: {
    alignSelf: 'center',
    position: 'relative',
  },
  board: {
    alignSelf: 'center',
    aspectRatio: 1,
    flexDirection: 'column',
    borderRadius: radii.board,
    borderWidth: borderWidths.thick,
    overflow: 'hidden',
  },
  scorePopup: {
    position: 'absolute',
    width: SCORE_POPUP_WIDTH,
    height: SCORE_POPUP_HEIGHT,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 30,
  },
  scorePopupPill: {
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderRadius: 6,
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.12,
    shadowRadius: 2,
    elevation: 2,
  },
  scorePopupText: {
    fontSize: 14,
    fontWeight: '800',
    lineHeight: 17,
    textAlign: 'center',
    fontVariant: ['tabular-nums'],
  },
  boardRow: { flex: 1, flexDirection: 'row' },
  cell: { flex: 1, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  cellValue: { fontWeight: '500', textAlign: 'center', fontVariant: ['tabular-nums'] },
  notesGrid: {
    position: 'absolute',
    top: NOTE_GRID_INSET,
    right: NOTE_GRID_INSET,
    bottom: NOTE_GRID_INSET,
    left: NOTE_GRID_INSET,
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignContent: 'stretch',
  },
  noteSlot: {
    width: '33.333%',
    height: '33.333%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  noteHighlight: {
    borderRadius: spacing.xxs,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 1,
  },
  note: {
    textAlign: 'center',
    textAlignVertical: 'center',
    includeFontPadding: false,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  noteMatched: {
    fontWeight: '700',
  },
  modeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: spacing.xs,
    paddingHorizontal: spacing.xxs,
  },
  remainingLabel: { ...typography.caption },
  modeGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  modeButton: {
    minHeight: sizes.touchTarget,
    justifyContent: 'center',
    alignItems: 'center',
  },
  modeButtonVisual: {
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: spacing.sm + spacing.xs,
    paddingVertical: spacing.xs + spacing.xxs,
    borderRadius: radii.pill,
    overflow: 'hidden',
  },
  modeButtonText: { ...typography.meta, lineHeight: 15 },
  modeButtonTextSelected: { fontWeight: '600' },
  keypad: { flexDirection: 'row', gap: spacing.xs, alignItems: 'stretch' },
  digitKey: {
    flex: 1,
    minWidth: 0,
    minHeight: 62,
    alignItems: 'center',
    justifyContent: 'flex-end',
    paddingTop: spacing.xxs,
    paddingBottom: spacing.xs,
    paddingHorizontal: 1,
    borderWidth: borderWidths.thin,
    borderRadius: radii.key,
  },
  digitWrap: { flex: 1, width: '100%', alignItems: 'center', justifyContent: 'center' },
  digitText: { ...typography.keypadDigit, textAlign: 'center', fontVariant: ['tabular-nums'] },
  remainingText: { ...typography.micro, fontWeight: '400', textAlign: 'center', fontVariant: ['tabular-nums'] },
  controls: { flexDirection: 'row', gap: spacing.xs, alignItems: 'flex-start' },
  controlItem: { flex: 1, minWidth: 0, alignItems: 'center', gap: spacing.xs },
  controlIconCircle: {
    width: sizes.touchTarget,
    height: sizes.touchTarget,
    borderRadius: radii.pill,
    borderWidth: borderWidths.thin,
    alignItems: 'center',
    justifyContent: 'center',
  },
  hintBadge: {
    position: 'absolute',
    top: -4,
    right: -4,
    minWidth: 20,
    height: 20,
    borderRadius: radii.pill,
    borderWidth: borderWidths.medium,
    paddingHorizontal: spacing.xs,
    alignItems: 'center',
    justifyContent: 'center',
  },
  hintBadgeText: { ...typography.badge, lineHeight: 13, fontVariant: ['tabular-nums'] },
  controlDisabled: { opacity: 0.5 },
  controlPressed: { opacity: 0.7 },
  controlText: { ...typography.meta, textAlign: 'center' },
  controlTextSelected: { fontWeight: '700' },
  tooltipContainer: {
    position: 'absolute',
    bottom: '100%',
    alignSelf: 'center',
    marginBottom: spacing.xs,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + spacing.xxs,
    borderRadius: radii.pill,
    borderWidth: borderWidths.thin,
    zIndex: 10,
    ...shadows.card,
  },
  tooltipText: {
    ...typography.caption,
    fontWeight: '600',
    textAlign: 'center',
  },
  pausedBoard: {
    alignSelf: 'center',
    borderRadius: radii.board,
    borderWidth: borderWidths.thick,
    padding: spacing.xl,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.md,
    ...shadows.card,
  },
  pausedBadge: {
    width: sizes.button,
    height: sizes.button,
    borderRadius: radii.pill,
    borderWidth: borderWidths.thin,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pausedTitle: {
    ...typography.sectionTitle,
    textAlign: 'center',
  },
  pausedSubtitle: {
    ...typography.caption,
    textAlign: 'center',
    maxWidth: 240,
  },
  pausedButtonWrap: {
    borderRadius: radii.button,
    overflow: 'hidden',
    marginTop: spacing.xs,
  },
  pausedButton: {
    minHeight: sizes.touchTarget,
    paddingHorizontal: spacing.xl,
    borderRadius: radii.button,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
  },
  pausedButtonText: {
    ...typography.button,
  },
});
