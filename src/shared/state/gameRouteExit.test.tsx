import { act, fireEvent, render, screen } from '@testing-library/react-native';
import GameRoute from '../../app/game';
import { createGameSession, enterValue } from '../../domain/sudoku/session';
import { createDifficultyProgress } from '../../domain/sudoku/progression';
import { createInitialGameStatusByMode } from '../../domain/sudoku/status';
import { DIFFICULTY_MODES, type GridGeometry, type SudokuPuzzle } from '../../domain/sudoku/types';
import { useGameStore } from './gameStore';

const mockDismissTo = jest.fn();
const mockPush = jest.fn();
const mockReplace = jest.fn();

type RemovedListener = () => void;
let mockRemovedListeners: RemovedListener[] = [];

jest.mock('expo-audio', () => ({
  setAudioModeAsync: jest.fn(async () => undefined),
  useAudioPlayer: jest.fn((source: number) => ({
    source,
    volume: 1,
    seekTo: jest.fn(async () => undefined),
    play: jest.fn(),
  })),
}));

jest.mock('expo-router', () => ({
  router: {
    dismissTo: (...args: unknown[]) => mockDismissTo(...args),
    push: (...args: unknown[]) => mockPush(...args),
    replace: (...args: unknown[]) => mockReplace(...args),
  },
  useIsFocused: () => true,
  useLocalSearchParams: () => ({}),
  usePathname: () => '/game',
  Link: ({ children }: { children: React.ReactNode }) => children,
  useNavigation: () => ({
    addListener: jest.fn((event: string, listener: RemovedListener) => {
      if (event === 'removed') {
        mockRemovedListeners.push(listener);
      }
      return () => {
        mockRemovedListeners = mockRemovedListeners.filter((item) => item !== listener);
      };
    }),
  }),
}));

const geometry4: GridGeometry = { size: 4, box: { rows: 2, columns: 2 } };

function makePuzzle(id: string): SudokuPuzzle {
  return {
    id,
    geometry: geometry4,
    difficulty: 'beginner',
    givens: [
      [1, null, 3, 4],
      [3, 4, 1, 2],
      [2, 1, 4, 3],
      [4, 3, 2, 1],
    ],
  };
}

async function emitRouteRemovedAfterUnmount(unmount: () => Promise<void> | void) {
  const listenersSnapshot = [...mockRemovedListeners];
  await unmount();
  // Mirror React Navigation's `removed` event firing in the commit after unmount,
  // before the microtask unsubscribes the listener.
  for (const listener of listenersSnapshot) {
    listener();
  }
  await Promise.resolve();
}

function resetStore() {
  useGameStore.setState({
    activeSession: null,
    gameStatusByMode: createInitialGameStatusByMode(),
    progressByMode: Object.fromEntries(
      DIFFICULTY_MODES.map((mode) => [mode, createDifficultyProgress(mode)]),
    ) as ReturnType<typeof useGameStore.getState>['progressByMode'],
    levelsByMode: Object.fromEntries(DIFFICULTY_MODES.map((mode) => [mode, 1])) as ReturnType<
      typeof useGameStore.getState
    >['levelsByMode'],
    inputMode: 'cell-first',
    selectedDigit: null,
    inputTooltip: null,
    pencilEnabled: false,
    mistakeLimitEnabled: true,
    mistakeLimit: 5,
    theme: 'default',
  });
}

describe('GameRoute outcome exit cleanup', () => {
  beforeEach(() => {
    mockRemovedListeners = [];
    mockDismissTo.mockClear();
    mockPush.mockClear();
    mockReplace.mockClear();
    resetStore();
  });

  it('clears activeSession and releases assignedPuzzleId when Game Over is popped via system Back or swipe', async () => {
    const puzzle = makePuzzle('lost-back-exit');
    let session = createGameSession(puzzle, { mistakeLimit: 1 });
    session = enterValue(session, { row: 0, column: 1 }, 1, 100);

    useGameStore.setState({
      activeSession: session,
      progressByMode: {
        ...useGameStore.getState().progressByMode,
        beginner: { difficulty: 'beginner', usedPuzzleIds: ['lost-back-exit'], assignedPuzzleId: 'lost-back-exit' },
      },
    });

    const { unmount } = await render(<GameRoute />);
    expect(screen.getByText('Game Over')).toBeTruthy();

    await act(async () => {
      await emitRouteRemovedAfterUnmount(unmount);
    });

    expect(useGameStore.getState().activeSession).toBeNull();
    expect(useGameStore.getState().progressByMode.beginner.assignedPuzzleId).toBeNull();
  });

  it('clears activeSession when Win outcome is popped via system Back or swipe', async () => {
    const puzzle = makePuzzle('won-back-exit');
    let session = createGameSession(puzzle);
    session = enterValue(session, { row: 0, column: 1 }, 2, 100);

    useGameStore.setState({
      activeSession: session,
      progressByMode: {
        ...useGameStore.getState().progressByMode,
        beginner: { difficulty: 'beginner', usedPuzzleIds: ['won-back-exit'], assignedPuzzleId: null },
      },
    });

    const { unmount } = await render(<GameRoute />);
    expect(screen.getByText('NEXT PUZZLE')).toBeTruthy();

    await act(async () => {
      await emitRouteRemovedAfterUnmount(unmount);
    });

    expect(useGameStore.getState().activeSession).toBeNull();
  });

  it('preserves activeSession and assignedPuzzleId when an in-progress game is exited', async () => {
    const puzzle = makePuzzle('active-back-exit');
    useGameStore.setState({
      activeSession: createGameSession(puzzle),
      progressByMode: {
        ...useGameStore.getState().progressByMode,
        beginner: { difficulty: 'beginner', usedPuzzleIds: ['active-back-exit'], assignedPuzzleId: 'active-back-exit' },
      },
    });

    const { unmount } = await render(<GameRoute />);

    await act(async () => {
      await emitRouteRemovedAfterUnmount(unmount);
    });

    expect(useGameStore.getState().activeSession?.state.puzzle.id).toBe('active-back-exit');
    expect(useGameStore.getState().progressByMode.beginner.assignedPuzzleId).toBe('active-back-exit');
  });

  it('skips duplicate cleanup when exiting Game Over via the Back to Home button', async () => {
    const puzzle = makePuzzle('lost-button-exit');
    let session = createGameSession(puzzle, { mistakeLimit: 1 });
    session = enterValue(session, { row: 0, column: 1 }, 1, 100);

    useGameStore.setState({
      activeSession: session,
      progressByMode: {
        ...useGameStore.getState().progressByMode,
        beginner: { difficulty: 'beginner', usedPuzzleIds: ['lost-button-exit'], assignedPuzzleId: 'lost-button-exit' },
      },
    });

    const abandonSpy = jest.spyOn(useGameStore.getState(), 'abandonActiveGame');
    const { unmount } = await render(<GameRoute />);

    await fireEvent.press(screen.getByText('Back to Home'));
    expect(mockDismissTo).toHaveBeenCalledWith('/');
    expect(abandonSpy).toHaveBeenCalledTimes(1);

    await act(async () => {
      await emitRouteRemovedAfterUnmount(unmount);
    });

    expect(abandonSpy).toHaveBeenCalledTimes(1);
    abandonSpy.mockRestore();
  });
});
