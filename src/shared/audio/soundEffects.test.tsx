import { act, render } from '@testing-library/react-native';
import { AppState } from 'react-native';
import { setAudioModeAsync, useAudioPlayer, type AudioPlayer } from 'expo-audio';
import appConfig from '../../../app.json';
import { createGameSession, enterValue, selectCell, useSmartHint } from '../../domain/sudoku/session';
import type { GridGeometry, SudokuPuzzle } from '../../domain/sudoku/types';
import { useGameStore } from '../state/gameStore';
import {
  configureGameAudioMode,
  playAudioPlayerEffect,
  resetAudioStateForTests,
  resolveEntrySoundEffect,
  resolveMoveSoundEffect,
  SOUND_EFFECT_SOURCES,
  SOUND_EFFECT_VOLUMES,
  useGameSoundEffects,
  type SoundEffectId,
} from './soundEffects';

jest.mock('expo-audio', () => ({
  setAudioModeAsync: jest.fn(async () => undefined),
  useAudioPlayer: jest.fn((source: number) => ({
    source,
    volume: 1,
    seekTo: jest.fn(async () => undefined),
    play: jest.fn(),
  })),
}));

const mockSetAudioModeAsync = setAudioModeAsync as jest.MockedFunction<typeof setAudioModeAsync>;
const mockUseAudioPlayer = useAudioPlayer as jest.MockedFunction<typeof useAudioPlayer>;

const geometry4: GridGeometry = { size: 4, box: { rows: 2, columns: 2 } };
const puzzle4: SudokuPuzzle = {
  id: 'audio-test-4x4',
  geometry: geometry4,
  difficulty: 'beginner',
  givens: [
    [1, null, 3, 4],
    [3, 4, null, null],
    [2, 1, 4, 3],
    [4, 3, 2, 1],
  ],
};

function makeSnapshot(activeSession: ReturnType<typeof createGameSession>, selectedDigit: number | null = null) {
  return {
    activeSession,
    selectedDigit,
    autoNotesEnabled: false,
    autoNotesGrid: null,
  };
}

describe('soundEffects audio subsystem', () => {
  beforeEach(() => {
    resetAudioStateForTests();
    mockSetAudioModeAsync.mockClear();
    mockUseAudioPlayer.mockClear();
    useGameStore.setState({ soundEffectsEnabled: true, activeSession: null });
    Object.defineProperty(AppState, 'currentState', { value: 'active', configurable: true });
  });

  it('configures expo-audio plugin with no microphone or background playback permissions', () => {
    const audioPlugin = appConfig.expo.plugins.find((plugin) => Array.isArray(plugin) && plugin[0] === 'expo-audio');
    expect(audioPlugin).toEqual([
      'expo-audio',
      {
        microphonePermission: false,
        recordAudioAndroid: false,
        enableBackgroundPlayback: false,
        enableBackgroundRecording: false,
      },
    ]);
  });

  it('configures audio mode once for silent-switch respect and mixing, and swallows errors', async () => {
    mockSetAudioModeAsync.mockRejectedValueOnce(new Error('Audio unavailable'));
    await expect(configureGameAudioMode()).resolves.toBeUndefined();

    // Failed setup may retry on next call and succeeds once.
    await configureGameAudioMode();
    await configureGameAudioMode();

    expect(mockSetAudioModeAsync).toHaveBeenCalledTimes(2);
    expect(mockSetAudioModeAsync).toHaveBeenLastCalledWith({
      playsInSilentMode: false,
      interruptionMode: 'mixWithOthers',
      allowsRecording: false,
      shouldPlayInBackground: false,
      shouldRouteThroughEarpiece: false,
    });
  });

  it('enforces single-sound precedence rules for move outcomes', () => {
    expect(
      resolveEntrySoundEffect({
        completedWin: true,
        isMistake: true,
        digitCompleted: true,
        usedHint: true,
        placedValid: true,
      }),
    ).toBe('puzzle_complete');
    expect(
      resolveEntrySoundEffect({
        completedWin: false,
        isMistake: true,
        digitCompleted: true,
        usedHint: true,
        placedValid: true,
      }),
    ).toBe('mistake');
    expect(
      resolveEntrySoundEffect({
        completedWin: false,
        isMistake: false,
        digitCompleted: true,
        usedHint: true,
        placedValid: true,
      }),
    ).toBe('digit_complete');
    expect(
      resolveEntrySoundEffect({
        completedWin: false,
        isMistake: false,
        digitCompleted: false,
        usedHint: true,
        placedValid: true,
      }),
    ).toBe('hint_used');
    expect(
      resolveEntrySoundEffect({
        completedWin: false,
        isMistake: false,
        digitCompleted: false,
        usedHint: false,
        placedValid: true,
      }),
    ).toBe('place_valid');
    expect(
      resolveEntrySoundEffect({
        completedWin: false,
        isMistake: false,
        digitCompleted: false,
        usedHint: false,
        placedValid: false,
      }),
    ).toBeNull();
  });

  it('maps real session transitions to expected sound effects without double-firing cell_select', () => {
    const start = createGameSession(puzzle4, { availableHints: 2 });

    // Plain cell select stays silent (returns null).
    const selected = selectCell(start, { row: 0, column: 1 });
    expect(resolveMoveSoundEffect(makeSnapshot(start), makeSnapshot(selected), false)).toBeNull();

    // Valid digit placement (remaining > 0) -> place_valid.
    // On puzzle4, digit 2 has 2 givens; placing 2 at (0,1) leaves 1 remaining at (1,3).
    const placedValid = enterValue(selected, { row: 0, column: 1 }, 2, 100);
    expect(resolveMoveSoundEffect(makeSnapshot(selected), makeSnapshot(placedValid), false)).toBe('place_valid');

    // Mistake -> mistake (never cell_select).
    const mistake = enterValue(selected, { row: 1, column: 2 }, 3, 101);
    expect(resolveMoveSoundEffect(makeSnapshot(selected), makeSnapshot(mistake), false)).toBe('mistake');

    // Smart Hint placing a digit when remaining > 0 (digit 1 at (1,2) completes 1s -> digit_complete!).
    const hintedDigitComplete = useSmartHint(placedValid, { row: 1, column: 2 }, 102).session;
    expect(resolveMoveSoundEffect(makeSnapshot(placedValid), makeSnapshot(hintedDigitComplete), true)).toBe(
      'digit_complete',
    );

    // Final cell win -> puzzle_complete (overrides digit_complete & place_valid).
    const won = enterValue(hintedDigitComplete, { row: 1, column: 3 }, 2, 103);
    expect(resolveMoveSoundEffect(makeSnapshot(hintedDigitComplete), makeSnapshot(won), false)).toBe('puzzle_complete');

    // Hint on a non-completing cell -> hint_used.
    const twoBlankPuzzle: SudokuPuzzle = {
      id: 'two-blank-hint-4x4',
      geometry: geometry4,
      difficulty: 'beginner',
      givens: [
        [1, null, 3, 4],
        [3, 4, 1, null],
        [2, 1, 4, 3],
        [4, 3, 2, 1],
      ],
    };
    const twoBlankStart = createGameSession(twoBlankPuzzle, { availableHints: 2 });
    const twoBlankHinted = useSmartHint(twoBlankStart, { row: 0, column: 1 }, 104).session;
    // Note: digit 2 reaches 0 remaining? No, (1,3) also needs 2!
    expect(resolveMoveSoundEffect(makeSnapshot(twoBlankStart), makeSnapshot(twoBlankHinted), true)).toBe('hint_used');
  });

  it('respects enabled flag, background AppState, seekTo(0) replay, and swallows playback errors', async () => {
    const seekTo = jest.fn(async () => undefined);
    const play = jest.fn();
    const player = { seekTo, play, volume: 1 };

    // Disabled suppresses playback.
    expect(playAudioPlayerEffect(player, 'place_valid', false, 'active')).toBe(false);
    expect(seekTo).not.toHaveBeenCalled();

    // Background suppresses playback.
    expect(playAudioPlayerEffect(player, 'place_valid', true, 'background')).toBe(false);
    expect(seekTo).not.toHaveBeenCalled();

    // Enabled + active seeks to 0 and plays at configured volume.
    expect(playAudioPlayerEffect(player, 'place_valid', true, 'active')).toBe(true);
    await Promise.resolve();
    expect(player.volume).toBe(SOUND_EFFECT_VOLUMES.place_valid);
    expect(seekTo).toHaveBeenCalledWith(0);
    expect(play).toHaveBeenCalledTimes(1);

    // Sync throw and rejected seekTo never propagate.
    const throwingPlayer = {
      volume: 1,
      seekTo: () => {
        throw new Error('seek failed');
      },
      play: jest.fn(),
    };
    expect(() => playAudioPlayerEffect(throwingPlayer, 'mistake', true, 'active')).not.toThrow();

    const rejectingPlayer = {
      volume: 1,
      seekTo: () => Promise.reject(new Error('rejected')),
      play: jest.fn(),
    };
    expect(playAudioPlayerEffect(rejectingPlayer, 'mistake', true, 'active')).toBe(true);
    await Promise.resolve();
    expect(rejectingPlayer.play).not.toHaveBeenCalled();
  });

  it('plays puzzle_complete once per win and does not replay on remount or unmute on the same Win screen', async () => {
    const playersBySource = new Map<number, { seekTo: jest.Mock; play: jest.Mock; volume: number }>();
    mockUseAudioPlayer.mockImplementation((source) => {
      const key = typeof source === 'number' ? source : -1;
      let instance = playersBySource.get(key);
      if (!instance) {
        instance = { seekTo: jest.fn(async () => undefined), play: jest.fn(), volume: 1 };
        playersBySource.set(key, instance);
      }
      return instance as unknown as AudioPlayer;
    });

    const oneBlank: SudokuPuzzle = {
      id: 'win-once-4x4',
      geometry: geometry4,
      difficulty: 'beginner',
      givens: [
        [1, null, 3, 4],
        [3, 4, 1, 2],
        [2, 1, 4, 3],
        [4, 3, 2, 1],
      ],
    };
    const wonFirst = enterValue(createGameSession(oneBlank), { row: 0, column: 1 }, 2, 1000);
    const wonReplay = enterValue(createGameSession(oneBlank), { row: 0, column: 1 }, 2, 2000);
    const winPlayerKey = SOUND_EFFECT_SOURCES.puzzle_complete;

    function TestHarness({ session }: { session: ReturnType<typeof createGameSession> | null }) {
      useGameSoundEffects(session);
      return null;
    }

    // Muted win records winKey without playing.
    useGameStore.setState({ soundEffectsEnabled: false, activeSession: wonFirst });
    const mutedView = await render(<TestHarness session={wonFirst} />);
    await act(async () => {
      await Promise.resolve();
    });
    expect(playersBySource.get(winPlayerKey)?.play).not.toHaveBeenCalled();

    // Turning sound ON while still viewing the same Win screen does NOT replay it.
    useGameStore.setState({ soundEffectsEnabled: true });
    await mutedView.rerender(<TestHarness session={wonFirst} />);
    await mutedView.unmount();
    await render(<TestHarness session={wonFirst} />);
    await act(async () => {
      await Promise.resolve();
    });
    expect(playersBySource.get(winPlayerKey)?.play).not.toHaveBeenCalled();

    // A new win (new completedAt) plays once.
    useGameStore.setState({ soundEffectsEnabled: true, activeSession: wonReplay });
    const secondView = await render(<TestHarness session={wonReplay} />);
    await act(async () => {
      await Promise.resolve();
    });
    expect(playersBySource.get(winPlayerKey)?.play).toHaveBeenCalledTimes(1);

    // Remounting the second Win screen does NOT replay.
    await secondView.unmount();
    await render(<TestHarness session={wonReplay} />);
    await act(async () => {
      await Promise.resolve();
    });
    expect(playersBySource.get(winPlayerKey)?.play).toHaveBeenCalledTimes(1);

    // Every SoundEffectId maps to a bundled source and valid volume in (0, 1].
    for (const id of Object.keys(SOUND_EFFECT_SOURCES) as SoundEffectId[]) {
      expect(SOUND_EFFECT_SOURCES[id]).toBeDefined();
      expect(SOUND_EFFECT_VOLUMES[id]).toBeGreaterThan(0);
      expect(SOUND_EFFECT_VOLUMES[id]).toBeLessThanOrEqual(1);
    }
  });
});
