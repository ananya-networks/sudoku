import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { Alert, type AlertButton } from 'react-native';
import SettingsRoute from '../../app/settings';
import { createHintInventory } from '../../domain/sudoku/hints';
import { createDifficultyProgress } from '../../domain/sudoku/progression';
import { createGameSession, enterValue } from '../../domain/sudoku/session';
import { createInitialGameStatusByMode } from '../../domain/sudoku/status';
import { DIFFICULTY_MODES, type DifficultyMode, type GridGeometry, type SudokuPuzzle } from '../../domain/sudoku/types';
import { themes, type ThemeId } from '../theme/tokens';
import { setPersistenceRepository, useGameStore } from './gameStore';

const mockBack = jest.fn();
const mockDismissTo = jest.fn();

jest.mock('expo-router', () => ({
  router: {
    back: (...args: unknown[]) => mockBack(...args),
    dismissTo: (...args: unknown[]) => mockDismissTo(...args),
    canGoBack: () => true,
  },
}));

const geometry4: GridGeometry = { size: 4, box: { rows: 2, columns: 2 } };
const puzzle4: SudokuPuzzle = {
  id: 'settings-mistake-4x4',
  geometry: geometry4,
  difficulty: 'beginner',
  givens: [
    [1, null, 3, 4],
    [3, 4, 1, 2],
    [2, 1, 4, 3],
    [4, 3, 2, 1],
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

describe('SettingsRoute integration', () => {
  beforeEach(() => {
    mockBack.mockClear();
    mockDismissTo.mockClear();
    resetStore();
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('updates mistake limit, sound effects, input mode, and all six themes in gameStore', async () => {
    await render(<SettingsRoute />);

    await fireEvent(screen.getByLabelText('Mistake Limit'), 'valueChange', false);
    expect(useGameStore.getState().mistakeLimitEnabled).toBe(false);

    await fireEvent(screen.getByLabelText('Sound Effects'), 'valueChange', false);
    expect(useGameStore.getState().soundEffectsEnabled).toBe(false);

    await fireEvent.press(screen.getByLabelText('Digit First'));
    expect(useGameStore.getState().inputMode).toBe('digit-first');

    const themeLabels: Record<ThemeId, string> = {
      default: 'Default theme',
      midnight: 'Midnight theme',
      'warm-cream': 'Warm Cream theme',
      sage: 'Sage theme',
      rose: 'Rose theme',
      lavender: 'Lavender theme',
    };
    for (const themeId of Object.keys(themes) as ThemeId[]) {
      await fireEvent.press(screen.getByLabelText(themeLabels[themeId]));
      expect(useGameStore.getState().theme).toBe(themeId);
    }

    await fireEvent.press(screen.getByLabelText('Back'));
    expect(mockBack).toHaveBeenCalledTimes(1);
  });

  it('confirms before re-enabling mistake limit when active game already has >= 5 mistakes', async () => {
    let session = createGameSession(puzzle4, { mistakeLimit: null });
    for (let i = 0; i < 5; i += 1) {
      session = enterValue(session, { row: 0, column: 1 }, 1, 100 + i);
    }
    useGameStore.setState({ activeSession: session, mistakeLimitEnabled: false, mistakeLimit: 5 });

    let capturedButtons: AlertButton[] = [];
    const alertSpy = jest.spyOn(Alert, 'alert').mockImplementation((_title, _message, buttons) => {
      capturedButtons = buttons ?? [];
    });

    await render(<SettingsRoute />);
    await fireEvent(screen.getByLabelText('Mistake Limit'), 'valueChange', true);

    expect(alertSpy).toHaveBeenCalledWith(
      'Enable mistake limit?',
      expect.stringContaining('already has 5 mistakes'),
      expect.any(Array),
    );
    expect(useGameStore.getState().mistakeLimitEnabled).toBe(false);
    expect(useGameStore.getState().activeSession?.state.completion.status).toBe('in-progress');

    // Cancel keeps the puzzle active.
    capturedButtons.find((button) => button.text === 'Cancel')?.onPress?.();
    expect(useGameStore.getState().mistakeLimitEnabled).toBe(false);

    // Confirming Enable Limit enables the limit and ends the game as lost.
    await act(async () => {
      capturedButtons.find((button) => button.text === 'Enable Limit')?.onPress?.();
    });
    expect(useGameStore.getState().mistakeLimitEnabled).toBe(true);
    expect(useGameStore.getState().activeSession?.state.completion.status).toBe('lost');
  });
});
