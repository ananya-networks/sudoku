import { useCallback, useEffect, useMemo, useRef } from 'react';
import { AppState } from 'react-native';
import { setAudioModeAsync, useAudioPlayer, type AudioPlayer } from 'expo-audio';
import { getRemainingDigitCounts } from '../../domain/sudoku/session';
import type { GameSession } from '../../domain/sudoku/session';
import type { NotesGrid } from '../../domain/sudoku/types';
import { useGameStore } from '../state/gameStore';

export type SoundEffectId =
  'place_valid' | 'mistake' | 'hint_used' | 'digit_complete' | 'puzzle_complete' | 'ui_toggle';

export const SOUND_EFFECT_SOURCES: Readonly<Record<SoundEffectId, number>> = {
  place_valid: require('../../../assets/audio/place-valid.wav'),
  mistake: require('../../../assets/audio/mistake.wav'),
  hint_used: require('../../../assets/audio/hint-used.wav'),
  digit_complete: require('../../../assets/audio/digit-complete.wav'),
  puzzle_complete: require('../../../assets/audio/puzzle-complete.wav'),
  ui_toggle: require('../../../assets/audio/ui-toggle.wav'),
};

export const SOUND_EFFECT_VOLUMES: Readonly<Record<SoundEffectId, number>> = {
  ui_toggle: 0.45,
  place_valid: 0.7,
  mistake: 0.65,
  hint_used: 0.75,
  digit_complete: 0.8,
  puzzle_complete: 0.85,
};

let audioModeConfigured = false;
let lastPlayedWinKey: string | null = null;

/** Configure foreground-only, silent-switch-respecting, non-interrupting audio mode once. */
export async function configureGameAudioMode(): Promise<void> {
  if (audioModeConfigured) {
    return;
  }
  try {
    await setAudioModeAsync({
      playsInSilentMode: false,
      interruptionMode: 'mixWithOthers',
      allowsRecording: false,
      shouldPlayInBackground: false,
      shouldRouteThroughEarpiece: false,
    });
    audioModeConfigured = true;
  } catch {
    // Audio setup is best-effort and must never block gameplay.
  }
}

export interface EntrySoundParams {
  readonly completedWin: boolean;
  readonly isMistake: boolean;
  readonly digitCompleted: boolean;
  readonly usedHint: boolean;
  readonly placedValid: boolean;
}

/**
 * Pure precedence resolver ensuring only one outcome sound fires per move:
 * puzzle_complete > mistake > digit_complete > hint_used > place_valid.
 */
export function resolveEntrySoundEffect(params: EntrySoundParams): SoundEffectId | null {
  if (params.completedWin) return 'puzzle_complete';
  if (params.isMistake) return 'mistake';
  if (params.digitCompleted) return 'digit_complete';
  if (params.usedHint) return 'hint_used';
  if (params.placedValid) return 'place_valid';
  return null;
}

export interface SessionSnapshotForSound {
  readonly activeSession: GameSession | null;
  readonly selectedDigit: number | null;
  readonly autoNotesEnabled: boolean;
  readonly autoNotesGrid: NotesGrid | null;
}

function getWinKey(session: GameSession | null): string | null {
  if (!session || session.state.completion.status !== 'won') {
    return null;
  }
  return `${session.state.puzzle.id}:${session.state.completion.completedAt}`;
}

function findNewlyPlacedValidDigit(prev: GameSession, next: GameSession): number | null {
  const size = next.state.puzzle.geometry.size;
  for (let row = 0; row < size; row += 1) {
    for (let col = 0; col < size; col += 1) {
      const prevEntry = prev.state.entries[row]?.[col];
      const nextEntry = next.state.entries[row]?.[col];
      if (nextEntry?.validity === 'valid' && (prevEntry?.validity !== 'valid' || prevEntry.value !== nextEntry.value)) {
        return nextEntry.value;
      }
    }
  }
  return null;
}

/** Determine the single sound effect to play for a cell/digit/hint action transition. */
export function resolveMoveSoundEffect(
  prev: SessionSnapshotForSound,
  next: SessionSnapshotForSound,
  usedHint: boolean,
): SoundEffectId | null {
  const prevSession = prev.activeSession;
  const nextSession = next.activeSession;
  if (!prevSession || !nextSession) {
    return null;
  }

  const completedWin = prevSession.state.completion.status !== 'won' && nextSession.state.completion.status === 'won';
  const mistakeAdded = nextSession.state.mistakes > prevSession.state.mistakes;
  const conflictTriggered =
    (nextSession.lastConflict?.id ?? null) !== (prevSession.lastConflict?.id ?? null) &&
    nextSession.lastConflict !== null;
  const placedValidDigit = findNewlyPlacedValidDigit(prevSession, nextSession);
  const digitCompleted =
    placedValidDigit !== null &&
    getRemainingDigitCounts(nextSession.state).some((item) => item.digit === placedValidDigit && item.remaining === 0);

  return resolveEntrySoundEffect({
    completedWin,
    isMistake: mistakeAdded || conflictTriggered,
    digitCompleted,
    usedHint: usedHint && nextSession.state.hintsUsed > prevSession.state.hintsUsed,
    placedValid: placedValidDigit !== null,
  });
}

/** Safely seek to 0 and replay a short sound effect when enabled and foregrounded. */
export function playAudioPlayerEffect(
  player: Pick<AudioPlayer, 'seekTo' | 'play' | 'volume'> | null | undefined,
  effectId: SoundEffectId,
  enabled: boolean,
  appState: string | null | undefined = AppState.currentState,
): boolean {
  if (!enabled || appState !== 'active' || !player) {
    return false;
  }
  try {
    player.volume = SOUND_EFFECT_VOLUMES[effectId];
    const seekResult = player.seekTo(0);
    if (seekResult && typeof seekResult.then === 'function') {
      void seekResult
        .then(() => {
          try {
            player.play();
          } catch {
            // Best-effort playback; never block gameplay.
          }
        })
        .catch(() => undefined);
    } else {
      player.play();
    }
    return true;
  } catch {
    return false;
  }
}

/** Reset module-level audio guards (for unit tests only). */
export function resetAudioStateForTests(): void {
  audioModeConfigured = false;
  lastPlayedWinKey = null;
}

/** Lifecycle-managed gameplay sound effects controller for GameRoute. */
export function useGameSoundEffects(activeSession: GameSession | null) {
  const placeValid = useAudioPlayer(SOUND_EFFECT_SOURCES.place_valid);
  const mistake = useAudioPlayer(SOUND_EFFECT_SOURCES.mistake);
  const hintUsed = useAudioPlayer(SOUND_EFFECT_SOURCES.hint_used);
  const digitComplete = useAudioPlayer(SOUND_EFFECT_SOURCES.digit_complete);
  const puzzleComplete = useAudioPlayer(SOUND_EFFECT_SOURCES.puzzle_complete);
  const uiToggle = useAudioPlayer(SOUND_EFFECT_SOURCES.ui_toggle);

  const players = useMemo<Record<SoundEffectId, AudioPlayer>>(
    () => ({
      place_valid: placeValid,
      mistake,
      hint_used: hintUsed,
      digit_complete: digitComplete,
      puzzle_complete: puzzleComplete,
      ui_toggle: uiToggle,
    }),
    [placeValid, mistake, hintUsed, digitComplete, puzzleComplete, uiToggle],
  );

  const mountedRef = useRef(true);
  useEffect(() => {
    mountedRef.current = true;
    void configureGameAudioMode();
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const playSound = useCallback(
    (effectId: SoundEffectId, winKey?: string | null) => {
      if (!mountedRef.current) {
        return false;
      }
      if (effectId === 'puzzle_complete') {
        const key = winKey ?? getWinKey(useGameStore.getState().activeSession);
        if (!key || lastPlayedWinKey === key) {
          return false;
        }
        // Record even when muted so toggling Sound Effects ON later on the same Win screen won't replay.
        lastPlayedWinKey = key;
      }
      const enabled = useGameStore.getState().soundEffectsEnabled;
      return playAudioPlayerEffect(players[effectId], effectId, enabled, AppState.currentState);
    },
    [players],
  );

  // Guard wins triggered outside direct tap handlers (e.g., future Auto Complete UI).
  const winKey = getWinKey(activeSession);
  useEffect(() => {
    if (winKey) {
      playSound('puzzle_complete', winKey);
    }
  }, [winKey, playSound]);

  return { playSound };
}
