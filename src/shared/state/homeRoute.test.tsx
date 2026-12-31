import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { Alert, type AlertButton } from 'react-native';
import HomeRoute from '../../app/index';
import { createHintInventory } from '../../domain/sudoku/hints';
import { createDifficultyProgress } from '../../domain/sudoku/progression';
import { createGameSession, enterValue } from '../../domain/sudoku/session';
import { createInitialGameStatusByMode } from '../../domain/sudoku/status';
import { DIFFICULTY_MODES, type DifficultyMode, type GridGeometry, type SudokuPuzzle } from '../../domain/sudoku/types';
import { getRandomQuote, INSPIRATIONAL_QUOTES } from '../data/quotes';
import { themes, type ThemeId } from '../theme/tokens';
import { setPersistenceRepository, useGameStore } from './gameStore';

const mockPush = jest.fn();
let mockFocusCallback: (() => void | (() => void)) | null = null;

jest.mock('expo-router', () => ({
  router: {
    push: (...args: unknown[]) => mockPush(...args),
  },
  Link: ({ children }: { children: React.ReactNode }) => children,
  useFocusEffect: (callback: () => void | (() => void)) => {
    const React = jest.requireActual<typeof import('react')>('react');
    mockFocusCallback = callback;
    React.useEffect(() => callback(), [callback]);
  },
  useIsFocused: () => true,
  usePathname: () => '/',
}));

jest.mock('../../../assets/default.webp', () => 'default.webp');
jest.mock('../../../assets/midnight.webp', () => 'midnight.webp');
jest.mock('../../../assets/warm-cream.webp', () => 'warm-cream.webp');
jest.mock('../../../assets/sage.webp', () => 'sage.webp');
jest.mock('../../../assets/rose.webp', () => 'rose.webp');
jest.mock('../../../assets/lavender.webp', () => 'lavender.webp');

const geometry4: GridGeometry = { size: 4, box: { rows: 2, columns: 2 } };
const activePuzzle: SudokuPuzzle = {
  id: 'home-active-4x4',
  geometry: geometry4,
  difficulty: 'hard',
  givens: [
    [1, null, 3, null],
    [3, 4, 1, 2],
    [2, 1, 4, null],
    [4, null, 2, 1],
  ],
};

function resetStore() {
  setPersistenceRepository(null);
  useGameStore.setState({
    hydrated: true,
    activeSession: null,
    levelsByMode: Object.fromEntries(DIFFICULTY_MODES.map((mode) => [mode, 1])) as Record<DifficultyMode, number>,
    progressByMode: Object.fromEntries(
      DIFFICULTY_MODES.map((mode) => [mode, createDifficultyProgress(mode)]),
    ) as ReturnType<typeof useGameStore.getState>['progressByMode'],
    gameStatusByMode: createInitialGameStatusByMode(),
    inputMode: 'cell-first',
    selectedDigit: null,
    inputTooltip: null,
    pencilEnabled: false,
    autoNotesEnabled: false,
    autoNotesGrid: null,
    mistakeLimitEnabled: true,
    mistakeLimit: 5,
    soundEffectsEnabled: true,
    hintInventory: createHintInventory(),
    availableHints: 5,
    theme: 'default',
  });
}

describe('HomeRoute screen behavior', () => {
  beforeEach(() => {
    mockPush.mockClear();
    resetStore();
  });

  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  it('renders time-of-day greeting, inspirational quote, Settings button, disabled Explore tab, and highlights Beginner when no game is active', async () => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date(2026, 11, 30, 9, 0, 0));

    await render(<HomeRoute />);

    expect(screen.getByText('Good morning')).toBeTruthy();
    expect(INSPIRATIONAL_QUOTES.some((candidate) => screen.queryByText(candidate) !== null)).toBe(true);
    expect(screen.queryByText('CONTINUE PUZZLE')).toBeNull();
    expect(screen.getByLabelText('Explore').props.accessibilityState).toEqual({ disabled: true });

    expect(screen.getByLabelText('Beginner, Lv 1').props.accessibilityState).toEqual({ selected: true });
    expect(screen.getByLabelText('Hard, Lv 1').props.accessibilityState).toEqual({ selected: false });

    await fireEvent.press(screen.getByLabelText('Settings'));
    expect(mockPush).toHaveBeenCalledWith('/settings');

    // Selecting a mode with no active game navigates directly without a confirmation dialog.
    const alertSpy = jest.spyOn(Alert, 'alert');
    await fireEvent.press(screen.getByLabelText('Medium, Lv 1'));
    expect(alertSpy).not.toHaveBeenCalled();
    expect(mockPush).toHaveBeenCalledWith(
      expect.objectContaining({ pathname: '/game', params: expect.objectContaining({ mode: 'medium' }) }),
    );
  });

  it('renders Continue card with filled/remaining counts, highlights active difficulty, and navigates on Resume', async () => {
    // 4 editable cells total; fill 1 valid entry -> 1 filled, 3 remaining.
    let session = createGameSession(activePuzzle);
    session = enterValue(session, { row: 0, column: 1 }, 2, 100);

    useGameStore.setState({
      activeSession: session,
      levelsByMode: { ...useGameStore.getState().levelsByMode, hard: 4 },
    });

    await render(<HomeRoute />);

    expect(screen.getByText('CONTINUE PUZZLE')).toBeTruthy();
    expect(screen.getByText('Hard · Level 4')).toBeTruthy();
    expect(screen.getByText('1 filled · 3 remaining')).toBeTruthy();
    expect(screen.getByLabelText('Hard, Lv 4').props.accessibilityState).toEqual({ selected: true });
    expect(screen.getByLabelText('Beginner, Lv 1').props.accessibilityState).toEqual({ selected: false });

    await fireEvent.press(screen.getByLabelText('Resume puzzle'));
    expect(mockPush).toHaveBeenCalledWith('/game');
  });

  it('confirms before replacing an in-progress puzzle and respects Cancel vs New Game', async () => {
    useGameStore.setState({ activeSession: createGameSession(activePuzzle) });

    let capturedButtons: AlertButton[] = [];
    const alertSpy = jest.spyOn(Alert, 'alert').mockImplementation((_title, _message, buttons) => {
      capturedButtons = buttons ?? [];
    });

    await render(<HomeRoute />);
    await fireEvent.press(screen.getByLabelText('Easy, Lv 1'));

    expect(alertSpy).toHaveBeenCalledWith(
      'Start a new game?',
      'Your current puzzle will be replaced.',
      expect.any(Array),
    );
    expect(mockPush).not.toHaveBeenCalled();

    // Cancel keeps the player on Home with no navigation.
    const cancelButton = capturedButtons.find((button) => button.text === 'Cancel');
    cancelButton?.onPress?.();
    expect(mockPush).not.toHaveBeenCalled();

    // Confirming New Game navigates to /game for the selected mode.
    const newGameButton = capturedButtons.find((button) => button.text === 'New Game');
    newGameButton?.onPress?.();
    expect(mockPush).toHaveBeenCalledWith(
      expect.objectContaining({ pathname: '/game', params: expect.objectContaining({ mode: 'easy' }) }),
    );
  });

  it.each(Object.keys(themes) as ThemeId[])('renders the matching logo asset for %s theme', async (themeId) => {
    useGameStore.setState({ theme: themeId });
    await render(<HomeRoute />);

    expect(screen.getByLabelText('Sudoku logo').props.source).toBe(`${themeId}.webp`);
  });

  it('picks a fresh random inspirational quote each time the user navigates back to Home', async () => {
    const randomSpy = jest.spyOn(Math, 'random');
    randomSpy.mockReturnValueOnce(0).mockReturnValueOnce(0);

    await render(<HomeRoute />);
    const firstQuote = INSPIRATIONAL_QUOTES[0]!;
    expect(screen.getByText(firstQuote)).toBeTruthy();

    // Even when Math.random returns 0 again, excluding the previous quote selects the next quote.
    await act(async () => {
      mockFocusCallback?.();
    });
    const secondQuote = INSPIRATIONAL_QUOTES[1]!;
    expect(secondQuote).not.toBe(firstQuote);
    expect(screen.getByText(secondQuote)).toBeTruthy();

    expect(INSPIRATIONAL_QUOTES).toHaveLength(58);
    expect(getRandomQuote(firstQuote)).not.toBe(firstQuote);
    expect(INSPIRATIONAL_QUOTES).toContain(getRandomQuote());
  });
});
