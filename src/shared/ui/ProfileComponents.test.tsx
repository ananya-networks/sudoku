import { fireEvent, render, screen } from '@testing-library/react-native';
import { createInitialGameStatusByMode } from '../../domain/sudoku/status';
import type { DifficultyMode } from '../../domain/sudoku/types';
import { themes, type ThemeId } from '../theme/tokens';
import { ClassicModeStats } from './ProfileComponents';

describe('ClassicModeStats', () => {
  const themeIds: ThemeId[] = ['default', 'midnight', 'warm-cream', 'sage'];

  it.each(themeIds)('renders Classic Mode stats and excludes deferred items for %s theme', async (themeId) => {
    const statusByMode = createInitialGameStatusByMode();
    statusByMode.beginner = {
      mode: 'beginner',
      gamesWon: 7,
      perfectWins: 5,
      bestTimeSeconds: 63,
    };

    const onSelectMode = jest.fn();
    await render(
      <ClassicModeStats
        selectedMode="beginner"
        onSelectMode={onSelectMode}
        statusByMode={statusByMode}
        colors={themes[themeId]}
      />,
    );

    expect(screen.getByText('Classic Mode')).toBeTruthy();
    expect(screen.getByText('Games Won')).toBeTruthy();
    expect(screen.getByText('7')).toBeTruthy();
    expect(screen.getByText('Perfect Wins')).toBeTruthy();
    expect(screen.getByText('5')).toBeTruthy();
    expect(screen.getByText('Best Time')).toBeTruthy();
    expect(screen.getByText('01:03')).toBeTruthy();

    // Excluded items from stats.png
    expect(screen.queryByText(/Sign in to Sync Data/i)).toBeNull();
    expect(screen.queryByText(/Sudoku Time/i)).toBeNull();
    expect(screen.queryByText(/Daily Challenge/i)).toBeNull();
    expect(screen.queryByText(/Daily League/i)).toBeNull();

    // All six Version 1 modes are selectable
    const modes: { label: string; value: DifficultyMode }[] = [
      { label: 'Beginner', value: 'beginner' },
      { label: 'Easy', value: 'easy' },
      { label: 'Medium', value: 'medium' },
      { label: 'Hard', value: 'hard' },
      { label: 'Expert', value: 'expert' },
      { label: 'Extreme', value: 'extreme' },
    ];
    for (const { label } of modes) {
      expect(screen.getByRole('tab', { name: label })).toBeTruthy();
    }

    await fireEvent.press(screen.getByRole('tab', { name: 'Hard' }));
    expect(onSelectMode).toHaveBeenCalledWith('hard');
  });

  it('shows zero counts, --:-- best time, and empty message when selected mode has no wins', async () => {
    const statusByMode = createInitialGameStatusByMode();

    await render(
      <ClassicModeStats
        selectedMode="expert"
        onSelectMode={jest.fn()}
        statusByMode={statusByMode}
        colors={themes.default}
      />,
    );

    expect(screen.getAllByText('0')).toHaveLength(2);
    expect(screen.getByText('--:--')).toBeTruthy();
    expect(screen.getByText('No wins recorded for Expert yet.')).toBeTruthy();
  });
});
