# Bundled Sound Effects

All audio files in this directory are original, procedurally synthesized mono 22.05 kHz 16-bit PCM `.wav` sound effects created specifically for Classic Sudoku (no third-party attribution required; free for commercial use).

## Included Effects

- **Core (6 effects, 153.4 KB total):**
  - `place-valid.wav` — Zen / Minimal: Place Number (`432 Hz` sine, `0.31s`)
  - `mistake.wav` — Warm Kalimba: Mistake (`196 → 164 Hz`, `146.8 → 120 Hz` triangle glide, `0.35s`)
  - `hint-used.wav` — Gentle bright sparkle chime (`0.28s`)
  - `digit-complete.wav` — Zen / Minimal: Row / Box Done (`432, 540, 648 Hz` sine, `0.90s`)
  - `puzzle-complete.wav` — Zen / Minimal: Puzzle Complete (`432, 540, 648, 864 Hz` sine, `1.65s`)
  - `ui-toggle.wav` — Light toggle click (`0.065s`)

See [`docs/audio.md`](../../docs/audio.md) for event triggers, precedence rules, silent-mode/mixing policy, and `expo-audio` configuration.
