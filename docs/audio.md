# Classic Sudoku — Sound Effects & Audio Specification

**Status:** Planned (documentation only — not yet implemented)  
**Source of requirements:** [`design-document.md`](./design-document.md)  
**Implementation tracking:** [`plan.md`](./plan.md) (Workstream 13 — Sound effects and audio)  
**Target library:** `expo-audio` (install via `npx expo install expo-audio` to match the installed Expo SDK major version)

---

## 1. Purpose & Principles

Add subtle, crisp, offline sound feedback across Classic Sudoku gameplay to make interactions feel tactile and rewarding without distracting players or bloating the app bundle.

- **Offline-first:** All sound effects must be short, bundled local assets under `assets/audio/`. Never fetch audio over the network.
- **Minimal & calm:** Favor soft, short acoustic/marimba-style chimes and light ticks suitable for a puzzle game.
- **Non-blocking:** Any missing asset, playback failure, audio-session error, or unavailable output device must fail silently and never block input, win/loss transitions, timer updates, or SQLite persistence.
- **Playback only:** No microphone access, recording, background playback, or lock-screen media controls.
- **Single setting:** Respect the existing global **Sound Effects** toggle in Settings (`v1_settings.sound_effects_enabled`, default **ON**).

---

## 2. Sound Effect Inventory

### Core sound effects (Version 1 audio scope)

| # | Event ID | Player Action / Trigger | Character & Target Duration | Notes |
| --- | --- | --- | --- | --- |
| 1 | `place_valid` | Entering a valid digit (excluding 9th-of-a-digit and puzzle win) | Zen / Minimal — Place Number (`432 Hz` sine, `0.31s`) | Triggers only after the domain marks the entry `validity === 'valid'`. |
| 2 | `mistake` | Entering an invalid digit or duplicate conflict | Warm Kalimba — Mistake (`196→164 Hz` + `146.8→120 Hz` triangle, `0.35s`) | Distinct from `place_valid` without sounding harsh. Do not double-play on simple selection unless explicitly desired *(trigger on invalid entry submission / re-triggered conflict only)*. |
| 3 | `hint_used` | Using **Smart Hint** to reveal a digit | Gentle bright sparkle/chime (~200–350 ms) | Plays instead of `place_valid`. If the hint completes the last cell of a digit or wins the puzzle, follow the Precedence Rules below. |
| 4 | `digit_complete` | Placing all 9 valid occurrences of a digit (`remaining` reaches `0`) | Zen / Minimal — Row / Box Done (`432, 540, 648 Hz` sine, `0.90s`) | Plays instead of `place_valid` (or `hint_used` when Smart Hint places the 9th digit). |
| 5 | `puzzle_complete` | Completing the puzzle (normal win, Smart Hint win, or Auto Complete win) | Zen / Minimal — Puzzle Complete (`432, 540, 648, 864 Hz` sine, `1.65s`) | Plays **once** per win transition (guard against remount/re-render replays). Plays instead of `place_valid`, `hint_used`, and `digit_complete`. |
| 6 | `ui_toggle` | Toggling UI controls (e.g., **Pencil** on/off, **Auto Notes** on/off, **Input Mode** switch, **Pause/Resume**) | Soft light click/pop (~50–100 ms) | Use one shared toggle clip (or slight pitch/variant later) to keep asset count small. |

---

## 3. Precedence & Deduplication Rules

Only **one** gameplay outcome sound should fire per player move so effects never stack awkwardly:

1. **`puzzle_complete`** overrides `digit_complete`, `hint_used`, and `place_valid`.
2. **`digit_complete`** overrides `hint_used` and `place_valid`.
3. **`hint_used`** overrides `place_valid`.
4. **No replay on re-render or remount:** Track the last played event/outcome ID (e.g., per puzzle win or per transition) so React StrictMode double-renders, returning from Settings, or re-opening the Win screen never replay `puzzle_complete`.
5. **Rapid tapping:** Reset playback position to `0` (`seekTo(0)`) before replaying a short clip so rapid entries remain responsive without overlapping endlessly or getting stuck silently at the end of a clip.

---

## 4. Settings, OS Audio Behavior & Permissions

### Global Settings Control
- Controlled by the existing **Sound Effects** switch in Settings (`Gameplay & Audio` card, [settings.tsx](../src/app/settings.tsx#L65-L71)).
- Default: **ON** (`soundEffectsEnabled: true`).
- Persisted locally in `v1_settings.sound_effects_enabled`.
- When **OFF**, suppress **all** core and optional sound effects immediately.

### Silent Mode & Audio Mixing
- **Respect the iOS silent switch:** Configure the audio session so sound effects stay silent when the device mute/ring switch is on (`playsInSilentMode: false`).
- **Mix with other audio:** Do **not** pause or interrupt the user's music, podcasts, or audiobooks (verify the exact SDK-matched `interruptionMode` option in `setAudioModeAsync` from `https://docs.expo.dev/versions/v58.0.0/sdk/audio/` before coding).
- **Foreground only:** Suppress playback when the app is backgrounded or inactive (`AppState !== 'active'`).
- **Zero extra permissions:** Never request microphone permission, audio recording, or background audio modes.

---

## 5. `expo-audio` Configuration (`app.json`)

Install using Expo's version resolver so it matches the project's Expo SDK major version (`~58` in `package.json`):

```bash
npx expo install expo-audio
```

Configure the plugin explicitly in `app.json` (important: `enableBackgroundPlayback` and `recordAudioAndroid` default to `true` in `expo-audio` and must be disabled for playback-only SFX to avoid unnecessary permissions and App Store / Google Play review flags):

```json
[
  "expo-audio",
  {
    "microphonePermission": false,
    "recordAudioAndroid": false,
    "enableBackgroundPlayback": false,
    "enableBackgroundRecording": false
  }
]
```

> **Note:** Adding `expo-audio` adds native code, so a new development/preview build (`eas build --profile development` or `--profile preview`) is required after installation. Confirm the exact plugin schema and `setAudioModeAsync` / `useAudioPlayer` APIs against `https://docs.expo.dev/versions/v58.0.0/sdk/audio/` before implementation.

---

## 6. Asset Guidelines & Placement

- **Location:** `assets/audio/` (not excluded by `.easignore`).
- **Format:** Procedurally synthesized mono 22.05 kHz 16-bit PCM `.wav` (cross-platform iOS, Android, and web preview; zero decode delay).
- **Size budget:** Keep total bundled audio assets **≤ 250 KB** (current 6 effects total **153.4 KB**).
- **Volume normalization:** Match relative loudness across clips so `ui_toggle` is noticeably softer than `place_valid` / `digit_complete` / `puzzle_complete`.
- **Licensing:** All 6 effects are original procedurally synthesized assets with license notes in [`assets/audio/README.md`](../assets/audio/README.md).

Bundled filenames:
- `assets/audio/place-valid.wav`
- `assets/audio/mistake.wav`
- `assets/audio/hint-used.wav`
- `assets/audio/digit-complete.wav`
- `assets/audio/puzzle-complete.wav`
- `assets/audio/ui-toggle.wav`

---

## 7. Architecture & Lifecycle Plan (for Implementation)

- Keep domain modules (`src/domain/sudoku/*`) pure and **audio-free** — audio is a UI/feedback concern triggered from app/UI layers or a small dedicated audio helper under `src/shared/audio/`.
- Use `useAudioPlayer` (from `expo-audio`) for lifecycle-managed playback, with players created/preloaded once at the appropriate root or gameplay scope so taps have minimal latency and players are cleaned up on unmount.
- Centralize `playSound(effectId)` behind a single helper that:
  1. Checks `useGameStore.getState().soundEffectsEnabled` and `AppState.currentState === 'active'`.
  2. Seeks to `0` (`player.seekTo(0)`) and plays inside a `try/catch` (never throwing or blocking).
  3. Supports clean Jest mocking without native dependencies.
- Never use deprecated `expo-av` APIs.

---

## 8. Testing & Verification Checklist

### Automated (Jest / RNTL with mocked `expo-audio`)
- Enabled **Sound Effects** setting triggers the right `effectId` for each core action (`cell_select`, `place_valid`, `mistake`, `hint_used`, `digit_complete`, `puzzle_complete`, `ui_toggle`) and optional actions if enabled (`erase`, `undo`).
- Disabled **Sound Effects** setting suppresses all playback.
- Precedence rules: final cell win triggers **only** `puzzle_complete`; 9th valid occurrence triggers **only** `digit_complete`; Smart Hint triggers `hint_used` (not `place_valid`).
- Re-render / StrictMode remount on Win screen does not replay `puzzle_complete`.
- Playback errors/rejections do not interrupt gameplay, win navigation, or SQLite persistence.
- Background `AppState` suppresses playback.

### Real Device Verification (iOS & Android)
- Confirm **no microphone permission** is requested or present in generated manifests / `Info.plist`.
- Verify iOS **silent switch ON** mutes all effects.
- Verify effects **mix smoothly** with background music/podcasts (e.g., Spotify) without pausing them.
- Check latency on rapid taps, Pencil/Auto Notes toggles, Undo/Erase, and repeated wins.
- Check phone interruptions (incoming call / notification) and resume behavior.

---

## 9. Out of Scope (Not Planned for This Change)

- Background music or ambient loops
- Haptics / vibration feedback *(separate feature if added later)*
- Separate per-category audio toggles or in-app volume slider
- Custom sound packs or theme-specific audio
- Audio recording or microphone permissions
- Network-streamed or downloadable audio assets
- Game Over / loss sound effect *(not selected in current audio scope)*
