import { useEffect, useState } from 'react';
import { act, fireEvent, render, screen, within } from '@testing-library/react-native';
import { AccessibilityInfo, Animated, Text, View } from 'react-native';
import {
  createGameSession,
  enterValue,
  getAutoNotesGrid,
  selectCell,
  togglePencilNote,
} from '../../domain/sudoku/session';
import type { GridGeometry, SudokuPuzzle } from '../../domain/sudoku/types';
import { useGameStore } from '../state/gameStore';
import { themes } from '../theme/tokens';
import {
  DigitKeypad,
  GameControls,
  GamePausedOverlay,
  GameStatus,
  InputModeGroup,
  InputTooltipBanner,
  SudokuBoard9x9,
} from './GameComponents';

const geometry9: GridGeometry = { size: 9, box: { rows: 3, columns: 3 } };

const puzzle9: SudokuPuzzle = {
  id: 'board-a11y-9x9',
  geometry: geometry9,
  difficulty: 'beginner',
  givens: [
    [5, 3, null, null, 7, null, null, null, null],
    [6, null, null, 1, 9, 5, null, null, null],
    [null, 9, 8, null, null, null, null, 6, null],
    [8, null, null, null, 6, null, null, null, 3],
    [4, null, null, 8, null, 3, null, null, 1],
    [7, null, null, null, 2, null, null, null, 6],
    [null, 6, null, null, null, null, 2, 8, null],
    [null, null, null, 4, 1, 9, null, null, 5],
    [null, null, null, null, 8, null, null, 7, 9],
  ],
};

describe('GameComponents accessibility and invalid non-color cues', () => {
  it('exposes accessible cell labels/states and underlines invalid entries', async () => {
    let session = createGameSession(puzzle9);
    session = togglePencilNote(session, { row: 0, column: 3 }, 2);
    session = togglePencilNote(session, { row: 0, column: 3 }, 6);
    session = enterValue(session, { row: 0, column: 2 }, 5, 100); // duplicate 5 in row 1 -> invalid
    session = selectCell(session, { row: 0, column: 2 });

    const onCellPress = jest.fn();
    await render(
      <SudokuBoard9x9
        session={session}
        boardWidth={360}
        numberScale={1}
        selectedDigit={null}
        colors={themes.default}
        onCellPress={onCellPress}
      />,
    );

    expect(screen.getByLabelText('Row 1 Column 1, given 5')).toBeTruthy();
    const invalidCell = screen.getByLabelText('Row 1 Column 3, invalid 5');
    expect(invalidCell.props.accessibilityState).toEqual({ selected: true });
    expect(screen.getByLabelText('Row 1 Column 4, notes 2 6')).toBeTruthy();
    expect(screen.getByLabelText('Row 1 Column 6, empty')).toBeTruthy();

    const invalidDigitText = screen.getAllByText('5').find((node) => {
      const flatStyle = Array.isArray(node.props.style) ? Object.assign({}, ...node.props.style) : node.props.style;
      return flatStyle?.textDecorationLine === 'underline';
    });
    expect(invalidDigitText).toBeTruthy();

    await fireEvent.press(screen.getByLabelText('Row 1 Column 6, empty'));
    expect(onCellPress).toHaveBeenCalledWith({ row: 0, column: 5 });
  });

  it('exposes accessible labels and states on DigitKeypad keys', async () => {
    const session = createGameSession(puzzle9);
    const onDigitPress = jest.fn();

    await render(
      <DigitKeypad session={session} selectedDigit={4} colors={themes.default} onDigitPress={onDigitPress} />,
    );

    const key4 = screen.getByLabelText('Digit 4, 7 remaining');
    expect(key4.props.accessibilityState).toEqual({ selected: true, disabled: false });

    await fireEvent.press(screen.getByLabelText('Digit 8, 4 remaining'));
    expect(onDigitPress).toHaveBeenCalledWith(8);

    // A digit with 0 remaining is disabled and never reported selected even if selectedDigit equals it.
    const completedDigitSession = createGameSession({
      id: 'zero-remaining-4x4',
      geometry: { size: 4, box: { rows: 2, columns: 2 } },
      difficulty: 'beginner',
      givens: [
        [1, null, 3, 4],
        [3, 4, 1, 2],
        [2, 1, 4, 3],
        [4, 3, 2, 1],
      ],
    });
    await render(
      <DigitKeypad
        session={completedDigitSession}
        selectedDigit={1}
        colors={themes.default}
        onDigitPress={onDigitPress}
      />,
    );
    const completedKey1 = screen.getByLabelText('Digit 1, 0 remaining');
    expect(completedKey1.props.accessibilityState).toEqual({ selected: false, disabled: true });
    onDigitPress.mockClear();
    await fireEvent.press(completedKey1);
    expect(onDigitPress).not.toHaveBeenCalled();
  });

  it('renders InputTooltipBanner with alert role and message', async () => {
    await render(<InputTooltipBanner message="Select an empty cell first" colors={themes.midnight} />);

    const alert = screen.getByRole('alert');
    expect(alert).toBeTruthy();
    expect(screen.getByText('Select an empty cell first')).toBeTruthy();
  });

  it('highlights valid cells matching selectedDigit and distinguishes selected vs unselected invalid cells', async () => {
    let session = createGameSession(puzzle9);
    // Enter invalid 5 at (0,2) — enterValue leaves selectedCell on (0,2).
    session = enterValue(session, { row: 0, column: 2 }, 5, 100);

    const { rerender } = await render(
      <SudokuBoard9x9
        session={session}
        boardWidth={360}
        numberScale={1}
        selectedDigit={5}
        colors={themes.default}
        onCellPress={jest.fn()}
      />,
    );

    const validMatchCell = screen.getByLabelText('Row 1 Column 1, given 5');
    const validMatchStyle = Array.isArray(validMatchCell.props.style)
      ? Object.assign({}, ...validMatchCell.props.style)
      : validMatchCell.props.style;
    expect(validMatchStyle.backgroundColor).toBe(themes.default.matchingCell);

    const selectedInvalidCell = screen.getByLabelText('Row 1 Column 3, invalid 5');
    const selectedInvalidStyle = Array.isArray(selectedInvalidCell.props.style)
      ? Object.assign({}, ...selectedInvalidCell.props.style)
      : selectedInvalidCell.props.style;
    expect(selectedInvalidStyle.backgroundColor).toBe(`${themes.default.error}2E`);

    // Deselecting (0,2) shows unselected error tint while selecting invalid (0,2) without selectedDigit matches valid 5s.
    await rerender(
      <SudokuBoard9x9
        session={selectCell(session, null)}
        boardWidth={360}
        numberScale={1}
        selectedDigit={5}
        colors={themes.default}
        onCellPress={jest.fn()}
      />,
    );
    const unselectedInvalidCell = screen.getByLabelText('Row 1 Column 3, invalid 5');
    const unselectedInvalidStyle = Array.isArray(unselectedInvalidCell.props.style)
      ? Object.assign({}, ...unselectedInvalidCell.props.style)
      : unselectedInvalidCell.props.style;
    expect(unselectedInvalidStyle.backgroundColor).toBe(`${themes.default.error}18`);

    await rerender(
      <SudokuBoard9x9
        session={selectCell(session, { row: 0, column: 2 })}
        boardWidth={360}
        numberScale={1}
        selectedDigit={null}
        colors={themes.default}
        onCellPress={jest.fn()}
      />,
    );
    const valid5FromInvalidSelection = screen.getByLabelText('Row 1 Column 1, given 5');
    const valid5Style = Array.isArray(valid5FromInvalidSelection.props.style)
      ? Object.assign({}, ...valid5FromInvalidSelection.props.style)
      : valid5FromInvalidSelection.props.style;
    expect(valid5Style.backgroundColor).toBe(themes.default.matchingCell);
  });

  it('disables Erase in GameControls when eraseEnabled is false and enables it when true', async () => {
    const onAction = jest.fn();
    const { rerender } = await render(
      <GameControls
        colors={themes.default}
        pencilEnabled={false}
        eraseEnabled={false}
        undoEnabled={false}
        hintEnabled={true}
        hintCount={5}
        onAction={onAction}
      />,
    );

    const eraseDisabled = screen.getByRole('button', { name: 'Erase' });
    expect(eraseDisabled.props.accessibilityState).toEqual({ selected: false, disabled: true });
    await fireEvent.press(eraseDisabled);
    expect(onAction).not.toHaveBeenCalled();

    await rerender(
      <GameControls
        colors={themes.default}
        pencilEnabled={false}
        eraseEnabled={true}
        undoEnabled={false}
        hintEnabled={true}
        hintCount={5}
        onAction={onAction}
      />,
    );

    const eraseEnabled = screen.getByRole('button', { name: 'Erase' });
    expect(eraseEnabled.props.accessibilityState).toEqual({ selected: false, disabled: false });
    await fireEvent.press(eraseEnabled);
    expect(onAction).toHaveBeenCalledWith('erase');
  });

  it('disables Pencil and Auto Notes in GameControls when marked unavailable', async () => {
    const onAction = jest.fn();
    await render(
      <GameControls
        colors={themes.default}
        pencilEnabled={true}
        pencilDisabled={true}
        eraseEnabled={false}
        undoEnabled={false}
        autoNotesEnabled={false}
        hintEnabled={true}
        hintCount={5}
        onAction={onAction}
      />,
    );

    const pencilButton = screen.getByRole('button', { name: 'Pencil' });
    expect(pencilButton.props.accessibilityState).toEqual({ selected: true, disabled: true });
    const autoNotesButton = screen.getByRole('button', { name: 'Auto Notes' });
    expect(autoNotesButton.props.accessibilityState).toEqual({ selected: false, disabled: true });

    await fireEvent.press(pencilButton);
    await fireEvent.press(autoNotesButton);
    expect(onAction).not.toHaveBeenCalled();
  });

  it('renders GamePausedOverlay and triggers onResume when Resume is pressed', async () => {
    const onResume = jest.fn();
    await render(<GamePausedOverlay boardWidth={320} colors={themes['warm-cream']} onResume={onResume} />);

    expect(screen.getByText('Game Paused')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Resume game' }));
    expect(onResume).toHaveBeenCalledTimes(1);
  });

  it('disables DigitKeypad buttons when keypad disabled prop is true', async () => {
    const session = createGameSession(puzzle9);
    const onDigitPress = jest.fn();

    await render(
      <DigitKeypad
        session={session}
        selectedDigit={null}
        colors={themes.sage}
        disabled={true}
        onDigitPress={onDigitPress}
      />,
    );

    const digit4 = screen.getByLabelText('Digit 4, 7 remaining');
    expect(digit4.props.accessibilityState).toEqual({ selected: false, disabled: true });
    await fireEvent.press(digit4);
    expect(onDigitPress).not.toHaveBeenCalled();
  });

  it('does not re-render board consumers on 1-second timer updates while keeping elapsed time accurate across pause/resume', async () => {
    jest.useFakeTimers();
    try {
      const onBoardRender = jest.fn();
      useGameStore.setState({ activeSession: createGameSession(puzzle9) });

      function TimerPanel() {
        const liveSession = useGameStore((state) => state.activeSession);
        const resumeTimer = useGameStore((state) => state.resumeTimer);
        const getElapsedSeconds = useGameStore((state) => state.getElapsedSeconds);
        const [displayedSeconds, setDisplayedSeconds] = useState(0);

        useEffect(() => {
          resumeTimer();
          const interval = setInterval(() => {
            setDisplayedSeconds(getElapsedSeconds());
          }, 1000);
          return () => clearInterval(interval);
        }, [resumeTimer, getElapsedSeconds]);

        return liveSession ? (
          <GameStatus session={liveSession} elapsedSeconds={displayedSeconds} colors={themes.default} />
        ) : null;
      }

      function BoardPanel() {
        const session = useGameStore((state) => state.activeSession);
        onBoardRender();
        return session ? (
          <View>
            <Text testID="selected-flag">{session.state.selectedCell ? 'selected' : 'none'}</Text>
            <SudokuBoard9x9
              session={session}
              boardWidth={360}
              numberScale={1}
              selectedDigit={null}
              colors={themes.default}
              onCellPress={jest.fn()}
            />
          </View>
        ) : null;
      }

      await render(
        <View>
          <TimerPanel />
          <BoardPanel />
        </View>,
      );

      expect(onBoardRender).toHaveBeenCalledTimes(1);
      expect(screen.getByText('00:00')).toBeTruthy();

      await act(async () => {
        jest.advanceTimersByTime(3_000);
      });

      // Only TimerPanel re-renders for elapsed time ticks; BoardPanel render count stays 1.
      expect(screen.getByText('00:03')).toBeTruthy();
      expect(onBoardRender).toHaveBeenCalledTimes(1);

      // Pausing stops accumulation; resuming continues from accumulated time.
      await act(async () => {
        useGameStore.getState().pauseTimer();
        jest.advanceTimersByTime(5_000);
      });
      expect(useGameStore.getState().getElapsedSeconds()).toBe(3);

      await act(async () => {
        useGameStore.getState().resumeTimer();
        jest.advanceTimersByTime(2_000);
      });
      expect(screen.getByText('00:05')).toBeTruthy();

      // Selecting a cell updates BoardPanel immediately.
      await act(async () => {
        useGameStore.getState().tapCell({ row: 0, column: 2 });
      });
      expect(screen.getByTestId('selected-flag').props.children).toBe('selected');
      expect(onBoardRender).toHaveBeenCalledTimes(3);
    } finally {
      jest.useRealTimers();
    }
  });

  it('sizes pencil note digits crisply within the 2pt-inset 3x3 grid and omits selectedBorder', async () => {
    let session = togglePencilNote(createGameSession(puzzle9), { row: 0, column: 3 }, 2);
    session = selectCell(session, { row: 0, column: 3 });

    await render(
      <SudokuBoard9x9
        session={session}
        boardWidth={360}
        numberScale={1}
        selectedDigit={null}
        colors={themes.default}
        onCellPress={jest.fn()}
      />,
    );

    const noteCell = screen.getByLabelText('Row 1 Column 4, notes 2');
    const noteNode = within(noteCell).getByText('2');
    expect(noteNode.props.style).toEqual(
      expect.arrayContaining([expect.objectContaining({ fontSize: 11, lineHeight: 11 })]),
    );
    expect(screen.queryByTestId('selected-cell-border')).toBeNull();
  });

  it('highlights row, column, and box peers whether the selected cell is empty or filled', async () => {
    // Row 1 Col 1 in puzzle9 is given 5; Row 1 Col 2 is given 3 (peer), Row 2 Col 6 is given 5 (matching), Row 4 Col 7 is empty (non-peer).
    const session = selectCell(createGameSession(puzzle9), { row: 0, column: 0 });

    await render(
      <SudokuBoard9x9
        session={session}
        boardWidth={360}
        numberScale={1}
        selectedDigit={null}
        colors={themes.default}
        onCellPress={jest.fn()}
      />,
    );

    const peerCell = screen.getByLabelText('Row 1 Column 2, given 3');
    const matchingCell = screen.getByLabelText('Row 2 Column 6, given 5');
    const unrelatedCell = screen.getByLabelText('Row 4 Column 7, empty');

    const flattenStyle = (styleProp: unknown) => {
      const resolved = typeof styleProp === 'function' ? styleProp({ pressed: false }) : styleProp;
      const list = Array.isArray(resolved) ? resolved.flat(Infinity) : [resolved];
      return Object.assign({}, ...list);
    };

    expect(flattenStyle(peerCell.props.style).backgroundColor).toBe(themes.default.peerCell);
    expect(flattenStyle(matchingCell.props.style).backgroundColor).toBe(themes.default.matchingCell);
    expect(flattenStyle(unrelatedCell.props.style).backgroundColor).toBe(themes.default.surface);
  });

  it('renders selected Auto Notes control state and overlays live candidates only while autoNotesEnabled is true', async () => {
    const onAction = jest.fn();
    const { rerender } = await render(
      <GameControls
        colors={themes.default}
        pencilEnabled={false}
        eraseEnabled={false}
        undoEnabled={false}
        autoNotesSelected={true}
        autoNotesEnabled={true}
        hintEnabled={true}
        hintCount={5}
        onAction={onAction}
      />,
    );

    const autoNotesButton = screen.getByRole('button', { name: 'Auto Notes' });
    expect(autoNotesButton.props.accessibilityState).toEqual({ selected: true, disabled: false });
    await fireEvent.press(autoNotesButton);
    expect(onAction).toHaveBeenCalledWith('auto-notes');

    // Manual note [1] at (0, 2); candidate overlay computes [1, 2, 4] for (0, 2) in puzzle9.
    const manualSession = togglePencilNote(createGameSession(puzzle9), { row: 0, column: 2 }, 1);
    const autoNotesGrid = getAutoNotesGrid(manualSession.state.puzzle, manualSession.state.entries);
    await rerender(
      <SudokuBoard9x9
        session={manualSession}
        boardWidth={360}
        numberScale={1}
        selectedDigit={4}
        autoNotesGrid={autoNotesGrid}
        colors={themes.default}
        onCellPress={jest.fn()}
      />,
    );

    const autoNoteCell = screen.getByLabelText('Row 1 Column 3, notes 1 2 4');
    expect(autoNoteCell).toBeTruthy();
    expect(manualSession.state.notes[0]?.[2]).toEqual([1]);

    // Matching digit 4 inside Auto Notes is highlighted with the accent background.
    const matchedNoteText = within(autoNoteCell).getByText('4');
    const matchedNoteWrapper = matchedNoteText.parent;
    const flatWrapperStyle = Array.isArray(matchedNoteWrapper?.props.style)
      ? Object.assign({}, ...matchedNoteWrapper.props.style)
      : matchedNoteWrapper?.props.style;
    expect(flatWrapperStyle?.backgroundColor).toBe(themes.default.accent);

    await rerender(
      <SudokuBoard9x9
        session={manualSession}
        boardWidth={360}
        numberScale={1}
        selectedDigit={null}
        autoNotesGrid={null}
        colors={themes.default}
        onCellPress={jest.fn()}
      />,
    );

    expect(screen.getByLabelText('Row 1 Column 3, notes 1')).toBeTruthy();
  });

  it('uses onSelectedCell foreground tokens for digits and notes on highlighted Midnight cells', async () => {
    let session = createGameSession(puzzle9);
    // Enter valid 4 at (0,2), select matching given 4 at (4,0), and add note 2 at empty (0,3).
    session = enterValue(session, { row: 0, column: 2 }, 4, 100);
    session = togglePencilNote(session, { row: 0, column: 3 }, 2);
    session = selectCell(session, { row: 4, column: 0 });

    const { rerender } = await render(
      <SudokuBoard9x9
        session={session}
        boardWidth={360}
        numberScale={1}
        selectedDigit={null}
        colors={themes.midnight}
        onCellPress={jest.fn()}
      />,
    );

    const flattenStyle = (styleProp: unknown) => {
      const resolved = typeof styleProp === 'function' ? styleProp({ pressed: false }) : styleProp;
      const list = Array.isArray(resolved) ? resolved.flat(Infinity) : [resolved];
      return Object.assign({}, ...list);
    };

    const selectedGivenText = within(screen.getByLabelText('Row 5 Column 1, given 4')).getByText('4');
    const matchingEnteredText = within(screen.getByLabelText('Row 1 Column 3, 4')).getByText('4');
    expect(flattenStyle(selectedGivenText.props.style).color).toBe(themes.midnight.onSelectedCell.given);
    expect(flattenStyle(matchingEnteredText.props.style).color).toBe(themes.midnight.onSelectedCell.entered);

    await rerender(
      <SudokuBoard9x9
        session={selectCell(session, { row: 0, column: 3 })}
        boardWidth={360}
        numberScale={1}
        selectedDigit={null}
        colors={themes.midnight}
        onCellPress={jest.fn()}
      />,
    );
    const selectedNoteText = within(screen.getByLabelText('Row 1 Column 4, notes 2')).getByText('2');
    expect(flattenStyle(selectedNoteText.props.style).color).toBe(themes.midnight.onSelectedCell.note);
  });

  it('highlights matching note digits with a badge background in both Cell First and Digit First modes', async () => {
    let session = createGameSession(puzzle9);
    // Add notes 2 and 6 at empty (0, 3). Cell (0, 4) is given 7, cell (1, 0) is given 6.
    session = togglePencilNote(session, { row: 0, column: 3 }, 2);
    session = togglePencilNote(session, { row: 0, column: 3 }, 6);

    const flattenStyle = (styleProp: unknown) => {
      const resolved = typeof styleProp === 'function' ? styleProp({ pressed: false }) : styleProp;
      const list = Array.isArray(resolved) ? resolved.flat(Infinity) : [resolved];
      return Object.assign({}, ...list);
    };

    // Digit First: selectedDigit={6}, no cell selected.
    const { rerender } = await render(
      <SudokuBoard9x9
        session={session}
        boardWidth={360}
        numberScale={1}
        selectedDigit={6}
        colors={themes.default}
        onCellPress={jest.fn()}
      />,
    );

    const noteCell = screen.getByLabelText('Row 1 Column 4, notes 2 6');
    const matchedNote6 = within(noteCell).getByText('6');
    const unmatchedNote2 = within(noteCell).getByText('2');
    expect(flattenStyle(matchedNote6.props.style).color).toBe(themes.default.onAccent);
    expect(flattenStyle(matchedNote6.parent?.props.style).backgroundColor).toBe(themes.default.accent);
    expect(flattenStyle(unmatchedNote2.props.style).color).toBe(themes.default.textSecondary);
    expect(flattenStyle(unmatchedNote2.parent?.props.style).backgroundColor).toBeUndefined();

    // Cell First: selectedDigit={null}, select filled cell (1, 0) containing given 6.
    await rerender(
      <SudokuBoard9x9
        session={selectCell(session, { row: 1, column: 0 })}
        boardWidth={360}
        numberScale={1}
        selectedDigit={null}
        colors={themes.midnight}
        onCellPress={jest.fn()}
      />,
    );

    const noteCellFirst = screen.getByLabelText('Row 1 Column 4, notes 2 6');
    const matchedNote6CellFirst = within(noteCellFirst).getByText('6');
    const validGiven6 = screen.getByLabelText('Row 3 Column 8, given 6');
    expect(flattenStyle(validGiven6.props.style).backgroundColor).toBe(themes.midnight.matchingCell);
    expect(flattenStyle(matchedNote6CellFirst.props.style).color).toBe(themes.midnight.onAccent);
    expect(flattenStyle(matchedNote6CellFirst.parent?.props.style).backgroundColor).toBe(themes.midnight.accent);
  });

  it('renders a non-interactive floating score popup overlay when lastScoreFeedback is emitted', async () => {
    const initial = createGameSession(puzzle9);
    const withScore = {
      ...enterValue(initial, { row: 0, column: 2 }, 4, 100),
      lastScoreFeedback: {
        id: 1,
        cell: { row: 0, column: 2 },
        amount: 70,
      },
    };

    const { rerender, unmount } = await render(
      <SudokuBoard9x9
        session={initial}
        boardWidth={360}
        numberScale={1}
        selectedDigit={null}
        colors={themes.default}
        onCellPress={jest.fn()}
      />,
    );
    expect(screen.queryByText('+70', { includeHiddenElements: true })).toBeNull();

    await rerender(
      <SudokuBoard9x9
        session={withScore}
        boardWidth={360}
        numberScale={1}
        selectedDigit={null}
        colors={themes.default}
        onCellPress={jest.fn()}
      />,
    );

    // Single compact pill text node inside a non-interactive wrapper.
    const popupNode = screen.getByText('+70', { includeHiddenElements: true });
    expect(popupNode).toBeTruthy();
    expect(popupNode.parent?.parent?.props.pointerEvents).toBe('none');

    // Remounting with the same pre-existing lastScoreFeedback does not replay the popup.
    await unmount();
    await render(
      <SudokuBoard9x9
        session={withScore}
        boardWidth={360}
        numberScale={1}
        selectedDigit={null}
        colors={themes.default}
        onCellPress={jest.fn()}
      />,
    );
    expect(screen.queryByText('+70', { includeHiddenElements: true })).toBeNull();
  });

  it('renders Smart Hint count badge, dispatches smart-hint, and disables at 0 hints', async () => {
    const onAction = jest.fn();
    const { rerender } = await render(
      <GameControls
        colors={themes.default}
        pencilEnabled={false}
        eraseEnabled={false}
        undoEnabled={false}
        hintEnabled={true}
        hintCount={5}
        onAction={onAction}
      />,
    );

    const hintButton = screen.getByLabelText('Smart Hint, 5 remaining');
    expect(within(hintButton).getByText('5')).toBeTruthy();
    expect(hintButton.props.accessibilityState).toEqual({ selected: false, disabled: false });
    await fireEvent.press(hintButton);
    expect(onAction).toHaveBeenCalledWith('smart-hint');

    onAction.mockClear();
    await rerender(
      <GameControls
        colors={themes.default}
        pencilEnabled={false}
        eraseEnabled={false}
        undoEnabled={false}
        hintEnabled={false}
        hintCount={0}
        onAction={onAction}
      />,
    );

    const disabledHintButton = screen.getByLabelText('Smart Hint, 0 remaining');
    expect(within(disabledHintButton).getByText('0')).toBeTruthy();
    expect(disabledHintButton.props.accessibilityState).toEqual({ selected: false, disabled: true });
    await fireEvent.press(disabledHintButton);
    expect(onAction).not.toHaveBeenCalled();
  });

  it('renders InputModeGroup toggle, respects disabled state, and formats GameStatus with or without mistake limit', async () => {
    const onChange = jest.fn();
    const { rerender } = await render(<InputModeGroup mode="cell-first" colors={themes.default} onChange={onChange} />);

    expect(screen.getByText('Remaining')).toBeTruthy();
    expect(screen.getByLabelText('Cell First').props.accessibilityState).toEqual({ selected: true, disabled: false });
    expect(screen.getByLabelText('Digit First').props.accessibilityState).toEqual({ selected: false, disabled: false });
    await fireEvent.press(screen.getByLabelText('Digit First'));
    expect(onChange).toHaveBeenCalledWith('digit-first');

    onChange.mockClear();
    await rerender(<InputModeGroup mode="digit-first" colors={themes.default} disabled={true} onChange={onChange} />);
    await fireEvent.press(screen.getByLabelText('Cell First'));
    expect(onChange).not.toHaveBeenCalled();

    const limitedSession = enterValue(createGameSession(puzzle9, { mistakeLimit: 5 }), { row: 0, column: 2 }, 5, 100);
    const unlimitedSession = enterValue(
      createGameSession(puzzle9, { mistakeLimit: null }),
      { row: 0, column: 2 },
      5,
      100,
    );
    const { rerender: rerenderStatus } = await render(
      <GameStatus session={limitedSession} elapsedSeconds={65} colors={themes.default} />,
    );
    expect(screen.getByText('1/5')).toBeTruthy();
    expect(screen.getByText('01:05')).toBeTruthy();

    await rerenderStatus(<GameStatus session={unlimitedSession} elapsedSeconds={65} colors={themes.default} />);
    expect(screen.getByText('1')).toBeTruthy();
    expect(screen.queryByText('1/5')).toBeNull();
  });

  it('respects AccessibilityInfo.isReduceMotionEnabled on conflict feedback animations', async () => {
    jest.useFakeTimers();
    const reduceMotionSpy = jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled');
    const sequenceSpy = jest.spyOn(Animated, 'sequence');
    try {
      const conflictSession = enterValue(createGameSession(puzzle9), { row: 0, column: 2 }, 5, 100);

      // Reduced motion enabled: omits Animated.sequence (uses static pulse fallback and no shake wrapper).
      reduceMotionSpy.mockResolvedValue(true);
      const reducedView = await render(
        <SudokuBoard9x9
          session={conflictSession}
          boardWidth={360}
          numberScale={1}
          selectedDigit={null}
          colors={themes.default}
          onCellPress={jest.fn()}
        />,
      );
      await act(async () => {
        await Promise.resolve();
      });
      sequenceSpy.mockClear();
      await reducedView.rerender(
        <SudokuBoard9x9
          session={enterValue(conflictSession, { row: 0, column: 2 }, 3, 101)}
          boardWidth={360}
          numberScale={1}
          selectedDigit={null}
          colors={themes.default}
          onCellPress={jest.fn()}
        />,
      );
      expect(sequenceSpy).not.toHaveBeenCalled();
      await reducedView.unmount();

      // Reduced motion disabled: runs Animated.sequence for conflict pulse and shake.
      reduceMotionSpy.mockResolvedValue(false);
      sequenceSpy.mockClear();
      const motionView = await render(
        <SudokuBoard9x9
          session={conflictSession}
          boardWidth={360}
          numberScale={1}
          selectedDigit={null}
          colors={themes.default}
          onCellPress={jest.fn()}
        />,
      );
      await act(async () => {
        await Promise.resolve();
      });
      expect(sequenceSpy).toHaveBeenCalled();
      await motionView.unmount();
    } finally {
      sequenceSpy.mockRestore();
      reduceMotionSpy.mockRestore();
      jest.useRealTimers();
    }
  });
});
