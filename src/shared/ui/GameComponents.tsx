import { Pressable, StyleSheet, Text, View } from 'react-native';
import { ArrowLeft, Pause, Play, Settings } from 'lucide-react-native';
import type { GameSession } from '../../domain/sudoku/session';
import type { CellPosition, DifficultyMode, GridGeometry } from '../../domain/sudoku/types';
import type { ThemeColors } from '../theme/tokens';
import { radii, spacing } from '../theme/tokens';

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
      <Pressable
        onPress={onSettings}
        accessibilityRole="button"
        accessibilityLabel="Settings"
        style={({ pressed }) => [styles.headerIconAction, pressed && { opacity: 0.65 }]}
      >
        <Settings size={22} color={colors.textPrimary} strokeWidth={2} />
      </Pressable>
    </View>
  );
}

export function GameStatus({
  session,
  colors,
  paused = false,
  onTogglePause,
}: {
  session: GameSession;
  colors: ThemeColors;
  paused?: boolean;
  onTogglePause?: () => void;
}) {
  const { state } = session;
  const hasMistake = state.mistakes > 0;
  const PauseIcon = paused ? Play : Pause;

  return (
    <View style={styles.statusBar}>
      <View style={styles.statusLeft}>
        <Text style={[styles.statusMistakes, styles.tabularText, { color: colors.textSecondary }]}>
          Mistakes{' '}
          <Text style={[hasMistake && styles.statusMetaStrong, { color: hasMistake ? colors.error : colors.textSecondary }]}>
            {state.mistakeLimit === null ? `${state.mistakes}` : `${state.mistakes}/${state.mistakeLimit}`}
          </Text>
        </Text>
      </View>

      <View style={styles.statusMiddle}>
        <Text style={[styles.statusScore, styles.tabularText, { color: colors.highlightText }]}>
          Score: <Text style={styles.statusMetaStrong}>{state.score}</Text>
        </Text>
      </View>

      <View style={styles.statusEnd}>
        <Text style={[styles.statusSubtle, styles.tabularText, { color: colors.textSecondary }]}>
          {formatTime(state.elapsedSeconds)}
        </Text>
        <Pressable
          onPress={onTogglePause}
          disabled={!onTogglePause}
          hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
          accessibilityRole="button"
          accessibilityLabel={paused ? 'Resume timer' : 'Pause timer'}
          style={({ pressed }) => [
            styles.pauseButton,
            { backgroundColor: colors.peerCell, borderColor: colors.border },
            pressed && onTogglePause && { opacity: 0.7 },
          ]}
        >
          <PauseIcon size={12} color={colors.textSecondary} strokeWidth={2} fill={colors.textSecondary} />
        </Pressable>
      </View>
    </View>
  );
}

export function SudokuBoard({
  session,
  boardWidth,
  numberScale,
  selectedDigit,
  colors,
  onCellPress,
  invalidCells,
}: {
  session: GameSession;
  boardWidth: number;
  numberScale: number;
  selectedDigit: number | null;
  colors: ThemeColors;
  onCellPress: (cell: CellPosition) => void;
  invalidCells?: ReadonlySet<string>;
}) {
  const { state } = session;
  const selectedCell = state.selectedCell;
  const selectedGiven = selectedCell ? state.puzzle.givens[selectedCell.row]?.[selectedCell.column] : null;
  const selectedEntry = selectedCell ? state.entries[selectedCell.row]?.[selectedCell.column] : null;
  const selectedValue = selectedGiven ?? (selectedEntry?.validity === 'valid' ? selectedEntry.value : null);
  const selectedCellIsEmpty = Boolean(selectedCell && selectedGiven === null && selectedEntry === null);
  const { geometry } = state.puzzle;
  const boxRowCount = geometry.size / geometry.box.rows;
  const boxColumnCount = geometry.size / geometry.box.columns;
  const cellSize = boardWidth / geometry.size;
  const numberSize = Math.min(36, cellSize * 0.62 * numberScale);
  const noteSize = Math.max(7, cellSize * 0.2);

  return (
    <View style={[styles.board, { width: boardWidth, height: boardWidth, borderColor: colors.boxLine, backgroundColor: colors.boxLine }]}>
      <View style={[styles.boardInner, { backgroundColor: colors.boxLine }]}>
        {Array.from({ length: boxRowCount }, (_, boxRowIndex) => (
          <View key={boxRowIndex} style={styles.boxRow}>
            {Array.from({ length: boxColumnCount }, (__, boxColIndex) => (
              <View key={boxColIndex} style={[styles.box, { backgroundColor: colors.gridLine }]}>
                {Array.from({ length: geometry.box.rows }, (___, innerRow) => {
                  const rowIndex = boxRowIndex * geometry.box.rows + innerRow;
                  return (
                    <View key={rowIndex} style={styles.cellRow}>
                      {Array.from({ length: geometry.box.columns }, (____, innerCol) => {
                        const columnIndex = boxColIndex * geometry.box.columns + innerCol;
                        const position = { row: rowIndex, column: columnIndex };
                        const given = state.puzzle.givens[rowIndex]?.[columnIndex] ?? null;
                        const entry = state.entries[rowIndex]?.[columnIndex] ?? null;
                        const isSelected = selectedCell?.row === rowIndex && selectedCell.column === columnIndex;
                        const value = given ?? entry?.value ?? null;
                        const isPeer = selectedCellIsEmpty && !isSelected && isPeerOf(position, selectedCell, geometry);
                        const isMatching = selectedValue !== null && value === selectedValue && !isSelected;
                        const isInvalid = entry?.validity === 'invalid' || invalidCells?.has(`${rowIndex}-${columnIndex}`) === true;
                        const hasNote = given === null && entry === null;
                        let backgroundColor: string = colors.surface;
                        if (isPeer) backgroundColor = colors.peerCell;
                        if (isMatching) backgroundColor = colors.matchingCell;
                        if (isSelected) backgroundColor = colors.selectedCell;
                        if (isInvalid && !isSelected) backgroundColor = `${colors.error}18`;

                        return (
                          <Pressable
                            key={`${rowIndex}-${columnIndex}`}
                            onPress={() => onCellPress(position)}
                            style={({ pressed }) => [
                              styles.cell,
                              { backgroundColor },
                              isInvalid && !isSelected && { borderColor: colors.error, borderWidth: 1.5 },
                              isSelected && { borderColor: isInvalid ? colors.error : colors.accent, borderWidth: 2 },
                              pressed && { opacity: 0.82 },
                            ]}
                          >
                            {value !== null ? (
                              <Text
                                style={[
                                  styles.cellValue,
                                  {
                                    fontSize: numberSize,
                                    color: isInvalid ? colors.error : given !== null ? colors.textPrimary : colors.accent,
                                  },
                                ]}
                              >
                                {value}
                              </Text>
                            ) : hasNote ? (
                              <View style={styles.notesGrid}>
                                {Array.from({ length: geometry.size }, (_____, noteIndex) => {
                                  const note = state.notes[rowIndex]?.[columnIndex]?.includes(noteIndex + 1) ?? false;
                                  return (
                                    <Text
                                      key={noteIndex}
                                      style={[
                                        styles.note,
                                        {
                                          width: `${100 / geometry.box.columns}%`,
                                          height: `${100 / geometry.box.rows}%`,
                                          color: colors.textSecondary,
                                          fontSize: noteSize,
                                        },
                                      ]}
                                    >
                                      {note ? noteIndex + 1 : ''}
                                    </Text>
                                  );
                                })}
                              </View>
                            ) : null}
                            {isInvalid && <Text style={[styles.invalidMarker, { color: colors.error }]}>!</Text>}
                            {selectedDigit !== null && value === selectedDigit && !isSelected && (
                              <View style={[styles.digitMarker, { backgroundColor: colors.accent }]} />
                            )}
                          </Pressable>
                        );
                      })}
                    </View>
                  );
                })}
              </View>
            ))}
          </View>
        ))}
      </View>
    </View>
  );
}

function isPeerOf(cell: CellPosition, selected: CellPosition | null, geometry: GridGeometry): boolean {
  if (!selected) return false;
  const sameBox =
    Math.floor(cell.row / geometry.box.rows) === Math.floor(selected.row / geometry.box.rows) &&
    Math.floor(cell.column / geometry.box.columns) === Math.floor(selected.column / geometry.box.columns);
  return cell.row === selected.row || cell.column === selected.column || sameBox;
}

export function InputModeGroup({
  mode,
  colors,
  onChange,
}: {
  mode: 'cell-first' | 'digit-first';
  colors: ThemeColors;
  onChange: (mode: 'cell-first' | 'digit-first') => void;
}) {
  return (
    <View style={[styles.modeGroup, { backgroundColor: colors.surface, borderColor: colors.border }]}>
      {(['cell-first', 'digit-first'] as const).map((choice) => {
        const selected = mode === choice;
        const label = choice === 'cell-first' ? 'Cell First' : 'Digit First';
        return (
          <Pressable
            key={choice}
            onPress={() => onChange(choice)}
            style={({ pressed }) => [
              styles.modeButton,
              selected && { backgroundColor: colors.accent },
              pressed && !selected && { backgroundColor: colors.selectedCell },
            ]}
          >
            <Text style={[styles.modeButtonText, { color: selected ? colors.surface : colors.textSecondary }]}>{label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function DigitKeypad({
  session,
  selectedDigit,
  colors,
  onDigitPress,
}: {
  session: GameSession;
  selectedDigit: number | null;
  colors: ThemeColors;
  onDigitPress: (digit: number) => void;
}) {
  const size = session.state.puzzle.geometry.size;
  const placed = Array.from({ length: size }, (_, index) => {
    const digit = index + 1;
    let count = 0;
    session.state.puzzle.givens.forEach((row, rowIndex) => row.forEach((given, columnIndex) => {
      const entry = session.state.entries[rowIndex]?.[columnIndex];
      if (given === digit || (entry?.validity === 'valid' && entry.value === digit)) count += 1;
    }));
    return { digit, remaining: Math.max(0, size - count) };
  });

  return (
    <View style={styles.keypad}>
      {placed.map(({ digit, remaining }) => {
        const disabled = remaining === 0;
        const selected = selectedDigit === digit;
        return (
          <Pressable
            key={digit}
            disabled={disabled}
            onPress={() => onDigitPress(digit)}
            style={({ pressed }) => [
              styles.digitKey,
              { backgroundColor: selected ? colors.selectedCell : colors.surface, borderColor: selected ? colors.accent : colors.border },
              disabled && { backgroundColor: colors.background, borderColor: colors.border },
              pressed && !disabled && { opacity: 0.7 },
            ]}
          >
            <Text style={[styles.digitText, { color: disabled ? colors.disabled : colors.accent }]}>{digit}</Text>
            <Text style={[styles.remainingText, { color: disabled ? colors.disabled : colors.textSecondary }]}>{remaining}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export type GameControlAction = 'pencil' | 'auto-notes' | 'erase' | 'undo' | 'smart-hint';

export function GameControls({
  colors,
  pencilEnabled,
  undoEnabled,
  hintEnabled,
  onAction,
}: {
  colors: ThemeColors;
  pencilEnabled: boolean;
  undoEnabled: boolean;
  hintEnabled: boolean;
  onAction: (action: GameControlAction) => void;
}) {
  const controls: { action: GameControlAction; label: string; selected?: boolean; disabled?: boolean }[] = [
    { action: 'pencil', label: 'Pencil', selected: pencilEnabled },
    { action: 'auto-notes', label: 'Auto Notes' },
    { action: 'erase', label: 'Erase' },
    { action: 'undo', label: 'Undo', disabled: !undoEnabled },
    { action: 'smart-hint', label: 'Smart Hint', disabled: !hintEnabled },
  ];
  return (
    <View style={styles.controls}>
      {controls.map((control) => (
        <Pressable
          key={control.action}
          disabled={control.disabled}
          onPress={() => onAction(control.action)}
          style={({ pressed }) => [
            styles.controlButton,
            { backgroundColor: control.selected ? colors.selectedCell : colors.surface, borderColor: control.selected ? colors.accent : colors.border },
            control.disabled && { opacity: 0.5 },
            pressed && !control.disabled && { opacity: 0.75 },
          ]}
        >
          <Text style={[styles.controlText, { color: control.disabled ? colors.disabled : control.selected ? colors.accent : colors.textPrimary }]}>
            {control.label}
          </Text>
        </Pressable>
      ))}
    </View>
  );
}

export function OutcomeNotice({
  status,
  colors,
  onRestart,
  onHome,
}: {
  status: 'won' | 'lost';
  colors: ThemeColors;
  onRestart: () => void;
  onHome: () => void;
}) {
  return (
    <View style={[styles.outcome, { backgroundColor: colors.surface, borderColor: colors.border }]}>
      <Text style={[styles.outcomeTitle, { color: colors.textPrimary }]}>{status === 'won' ? 'Puzzle complete' : 'Mistake limit reached'}</Text>
      <View style={styles.outcomeActions}>
        {status === 'lost' && <SimpleAction label="Restart" colors={colors} onPress={onRestart} />}
        <SimpleAction label="Home" colors={colors} onPress={onHome} primary />
      </View>
    </View>
  );
}

function SimpleAction({ label, colors, onPress, primary = false }: { label: string; colors: ThemeColors; onPress: () => void; primary?: boolean }) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.simpleAction, { backgroundColor: primary ? colors.accent : colors.surface, borderColor: colors.accent }, pressed && { opacity: 0.75 }]}
    >
      <Text style={{ color: primary ? colors.surface : colors.accent, fontWeight: '700' }}>{label}</Text>
    </Pressable>
  );
}

export function formatTime(seconds: number): string {
  const minutes = Math.floor(seconds / 60).toString().padStart(2, '0');
  const remainingSeconds = (seconds % 60).toString().padStart(2, '0');
  return `${minutes}:${remainingSeconds}`;
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  headerTitleWrap: { flex: 1, minWidth: 0 },
  headerTitle: { fontSize: 20, lineHeight: 26, fontWeight: '700', textAlign: 'center' },
  headerIconAction: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  statusBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm, paddingHorizontal: spacing.xs },
  statusLeft: { flex: 1, minWidth: 0, alignItems: 'flex-start', justifyContent: 'center' },
  statusMiddle: { alignItems: 'center', justifyContent: 'center' },
  statusEnd: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', gap: spacing.xs },
  statusMistakes: { fontSize: 12, lineHeight: 16, fontWeight: '500' },
  statusScore: { fontSize: 15, lineHeight: 20, fontWeight: '500' },
  statusSubtle: { fontSize: 12, lineHeight: 16, fontWeight: '500' },
  pauseButton: { width: 24, height: 24, borderRadius: 12, borderWidth: StyleSheet.hairlineWidth, alignItems: 'center', justifyContent: 'center' },
  statusMetaStrong: { fontWeight: '700' },
  tabularText: { fontVariant: ['tabular-nums'] },
  board: { alignSelf: 'center', borderRadius: 10, borderWidth: 2, overflow: 'hidden' },
  boardInner: { flex: 1, flexDirection: 'column', borderRadius: 8, overflow: 'hidden', gap: 2 },
  boxRow: { flex: 1, flexDirection: 'row', gap: 2 },
  box: { flex: 1, flexDirection: 'column', gap: 1 },
  cellRow: { flex: 1, flexDirection: 'row', gap: 1 },
  cell: { flex: 1, height: '100%', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  cellValue: { fontWeight: '500', textAlign: 'center' },
  notesGrid: { position: 'absolute', top: 1, right: 1, bottom: 1, left: 1, flexDirection: 'row', flexWrap: 'wrap', alignContent: 'stretch' },
  note: { textAlign: 'center', textAlignVertical: 'center', fontWeight: '500' },
  invalidMarker: { position: 'absolute', top: 0, right: 2, fontSize: 9, lineHeight: 12, fontWeight: '800' },
  digitMarker: { position: 'absolute', width: 4, height: 4, borderRadius: 2, right: 2, bottom: 2 },
  modeGroup: { alignSelf: 'center', flexDirection: 'row', gap: 4, padding: 4, borderWidth: StyleSheet.hairlineWidth, borderRadius: radii.control },
  modeButton: { minHeight: 48, minWidth: 124, justifyContent: 'center', alignItems: 'center', paddingHorizontal: spacing.md, borderRadius: radii.control - 4 },
  modeButtonText: { fontSize: 15, lineHeight: 20, fontWeight: '700' },
  keypad: { flexDirection: 'row', gap: spacing.xs, justifyContent: 'center', flexWrap: 'wrap' },
  digitKey: { flexGrow: 1, flexBasis: '9%', minWidth: 34, minHeight: 64, alignItems: 'center', justifyContent: 'center', paddingVertical: spacing.xs, borderWidth: 1, borderRadius: radii.control - 2 },
  digitText: { fontSize: 22, lineHeight: 28, fontWeight: '700' },
  remainingText: { fontSize: 12, lineHeight: 16 },
  controls: { flexDirection: 'row', gap: spacing.xs, flexWrap: 'wrap', justifyContent: 'center' },
  controlButton: { minHeight: 48, flexGrow: 1, flexBasis: '30%', alignItems: 'center', justifyContent: 'center', paddingHorizontal: spacing.sm, borderWidth: 1, borderRadius: radii.control },
  controlText: { fontSize: 14, lineHeight: 18, fontWeight: '600' },
  outcome: { gap: spacing.md, padding: spacing.lg, borderWidth: StyleSheet.hairlineWidth, borderRadius: radii.card },
  outcomeTitle: { fontSize: 20, lineHeight: 26, fontWeight: '700' },
  outcomeActions: { flexDirection: 'row', gap: spacing.sm, flexWrap: 'wrap' },
  simpleAction: { minHeight: 48, flexGrow: 1, flexBasis: 120, justifyContent: 'center', alignItems: 'center', padding: spacing.md, borderRadius: radii.control, borderWidth: 1 },
});
