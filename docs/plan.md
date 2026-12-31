# Classic Sudoku — Version 1 Delivery Plan

**Source of requirements:** [design-document.md](./design-document.md)

**Purpose:** Track implementation work by feature area. Detailed product behavior remains in the design document.

**Status:** In progress

## Planning approach

- Keep each workstream below independently trackable, with its own dependencies and exit criteria.
- Use the design document as the source of truth. If requirements change, update it first, then revise this plan.
- Shared layout, domain, and persistence work should be implemented once and reused by the relevant pages.
- Do not implement features listed as deferred in the design document during Version 1.

## Workstream overview

| #   | Workstream                                 | Depends on |
| --- | ------------------------------------------ | ---------- |
| 0   | App foundation                             | —          |
| 1   | Sudoku engine and game-session domain      | 0          |
| 2   | Separate puzzle-generator app and catalog  | 1          |
| 3   | Home page                                  | 0, 2       |
| 4   | Game board — basic                         | 1, 2       |
| 5   | Game board — gameplay features             | 4          |
| 6   | Win/loss outcomes and themes               | 5          |
| 7   | Settings                                   | 5, 6       |
| 8   | Profile / Personal Stats                   | 3, 5, 6, 7 |
| 9   | Local persistence                          | 3–8        |
| 10  | Technique-gated puzzle generator & catalog | 2          |
| 11  | Integration                                | 3–10       |
| 12  | UI and integration tests                   | 3–11       |
| 13  | Sound effects and audio                    | 0, 5, 6, 7 |
| 14  | Release checks                             | 9–13       |

---

## Workstream 0 — App foundation

**Status:** Complete

### Tasks

- [x] Inspect the repository and confirm the Expo, React Native, React, and TypeScript versions.
- [x] Read the matching Expo versioned documentation before using Expo, EAS, or React Native APIs.
- [x] Add Expo Router and its required SDK-compatible peer packages using `npx expo install`; establish routes under `src/app/`.
- [x] Keep domain modules and reusable UI outside route files.
- [x] Establish the app shell for Home, Gameplay, Settings, and Profile.
- *(Tracked in Workstream 13)* Install and configure `expo-audio` (`app.json` plugin and playback) per [`audio.md`](./audio.md) (`expo-audio`, `react-native-reanimated`, and `react-native-worklets` removed earlier).
- [x] Add Expo SQLite through `npx expo install` and Zustand through npm; use SQLite for durable local data and Zustand for in-memory shared game/session state.
- [x] Define the Version 1 SQLite schema for active game state, settings, hint balance, game status, and per-mode puzzle progress. Keep the schema at version 1 until production.
- [x] Add Jest 30 with `jest-expo` and React Native Testing Library 14 or later as the unit/component test stack.
- [x] Configure ESLint and the repository's lint/typecheck commands. Adopt the formatting tooling specified by the design document.
- [x] Confirm phone portrait layout, lock app orientation to portrait (`"orientation": "portrait"` and `"ios.requireFullScreen": true` in `app.json`), and add `react-native-web` / `react-dom` for browser development preview *(tablet portrait/landscape layout moved to TODO)*.

### Exit criteria

- [x] The app starts with the agreed route structure and project conventions.
- [x] The Expo SDK requirements and native-generation constraints are documented for implementation.
- [x] Phone and tablet orientation behavior is established.

---

## Workstream 1 — Sudoku engine and game-session domain

**Status:** Complete

**Boundary:** This workstream contains UI-independent Sudoku rules, game-session transitions, and progression logic. It does not contain React Native screens or components.

### Tasks

#### Sudoku engine core

- [x] Define UI-independent types for puzzles, grid size, box dimensions, givens, entries, notes, difficulty modes, per-mode pool selection, and completion state; remove level-specific types.
- [x] Implement generic row, column, and box validation for 4×4 (2×2 boxes), 6×6 (2×3 boxes), 8×8 (2×4 boxes), and 9×9 (3×3 boxes). The Version 1 game UI and catalog use 9×9 only.
- [x] Implement compatible-solution reasoning so entries are accepted when allowed by at least one valid completion.
- [x] Support multiple valid solutions; any fully completed, rule-valid board is a win.
- [x] Implement candidate calculation for Auto Notes and Auto Complete eligibility.

#### Game-session and progression domain

- [x] Implement UI-independent session transitions for entries, mistakes, score, undo, hints, Auto Complete, win, and loss, using the Sudoku engine for rule results.
- [x] Replace level-based progress with independent shuffled puzzle pools per mode, no repeats until pool exhaustion, and cumulative win counts without level gates.
- [x] Keep puzzle assignment, restart behavior, and progression decisions in the domain/data layers; do not put them in React Native page components.

### Exit criteria

- [x] Engine, session, and progression functions can be used without rendering UI.
- [x] Sudoku validation, candidate calculation, and win detection match Sections 4 and 4.11 for every supported grid size; the Version 1 game UI and catalog remain 9×9.
- [x] Session scoring, undo, hints, outcomes, and level-free puzzle rotation match Section 4 of the design document and [`scoring-streak.md`](./scoring-streak.md).
- [x] The engine accepts alternate valid solutions and rejects entries that make every compatible completion impossible.

---

## Workstream 2 — Separate puzzle-generator app and catalog

**Status:** Complete
**Depends on:** Workstream 1

### Tasks

- [x] Build the puzzle-generator app separately from the mobile game.
- [x] Generate 1,500 solvable puzzles for each of the six difficulty modes, for 9,000 puzzles total.
- [x] Validate and pre-rate the puzzles for their assigned mode.
- [x] Use the canonical technique tags in Section 3.5.3; record techniques applied by the rating solver and the hardest technique used for each puzzle.
- [x] Keep each mode's puzzles in one pool with a suitable range of ratings; do not divide pools into levels or batches.
- [x] Export stable puzzle IDs, givens, solution/reference data, mode, rating, and technique tags in a format the mobile game can bundle.
- [x] Verify that the mobile game can load all six pools without network access and avoid repeats until a mode's pool is exhausted.

### Exit criteria

- [x] The generator produces the required per-mode puzzle pools and metadata without level batches.
- [x] Every exported puzzle parses and is solvable under the engine's rules.
- [x] Every exported puzzle includes technique tags and its hardest technique from the rating solver's solve path.

---

## Workstream 3 — Home page

**Status:** Complete
**Depends on:** Workstreams 0 and 2

### Tasks

- [x] Implement the Home, disabled Explore, and Personal/Profile primary tabs.
- [x] Show a greeting and place an inspirational quote directly beneath it.
- [x] Show active-puzzle difficulty, current level, filled/remaining editable-cell counts, and a Resume action in the second column of the Continue card.
- [x] Provide New Game as six compact difficulty pills in a two-column grid with theme-aware Lucide icons, mode names, and display-only level badges below the mode name starting at Lv 1; highlight the active puzzle's difficulty or the initial mode when no puzzle is active.
- [x] Confirm before replacing an in-progress puzzle.
- [x] On mode selection, request the next unused puzzle from that mode's shuffled pool through the progression domain; keep pool rotation out of the Home screen.

### Exit criteria

- [x] Home content and navigation match Section 3.1 of the design document.
- [x] Resume restores the active game. Each New Game mode card uses that mode's next unused puzzle; relaunch restoration is verified in Workstream 9.
- [x] Explore is visible and cannot navigate to an implemented Explore experience.

---

## Workstream 4 — Game board: basic

**Status:** Complete
**Depends on:** Workstreams 1 and 2

### Tasks

- [x] Render the responsive 9×9 board with clear 3×3 box boundaries.
- [x] Show the selected difficulty and current level in the header, with a left-arrow Home button and Settings icon button.
- [x] Group the status row directly above the board with mistakes on the left, accent-colored score in the middle, and timer with a pause/resume toggle at the end *(cell-count progress moved to TODO)*.
- [x] Render the single-row 1–9 keypad; keep each digit visible, disable it when all nine correct occurrences are placed, and show the remaining count below it.
- [x] Implement clue rendering and basic cell selection.
- [x] Implement the bottom-anchored lower play UI: single-row circular icon + label game controls (`Undo`, `Erase`, `Pencil`, `Auto Notes`, `Smart Hint`) directly below the board, `Remaining` label with a compact `Cell First` / `Digit First` toggle above the keypad (`Cell First` default), and centered status + board spacing above.
- [x] Connect cell and keypad interactions to the game-session domain and render its returned state; do not validate entries in the screen or board components.
- [x] Build the board, keypad, status, and game-control UI from the reusable themed components defined in [`design-system.md`](./design-system.md).

### Exit criteria

- [x] A player can start a catalog puzzle and enter digits using Cell First.
- [x] The board and keypad fit the supported phone portrait layout (tablet layout moved to TODO).
- [x] The header, status row, digit counts, and navigation show the correct game state.
- [x] Game screens render domain state and dispatch actions without implementing game rules or puzzle progression.

---

## Workstream 5 — Game board: gameplay features

**Status:** Complete  
**Depends on:** Workstream 4

### Tasks

- [x] Add Digit First input and its no-digit-selected cell-selection behavior through the grouped buttons above the keypad *(clears `selectedDigit` to `null` when its 9th valid digit is placed; UI/store tests tracked in Workstream 12)*.
- [x] Add row/column/box peer highlights for selected cells (empty or filled) and same-digit board highlights for valid filled-cell selection.
- [x] Add Pencil notes, in-memory Auto Notes toggle overlay, and Erase.
- [x] Add valid/invalid entry feedback: normal color for valid entries; error/warning color, non-color overlap precedence, and non-blocking conflict animation (using React Native `Animated`, respecting reduced motion) for duplicate conflicts or cell-only invalid entries *(valid entries use accent color per Section 4.3; invalid entries take error precedence without `!` or blended selection colors, animate conflicting peers or cell-only invalid entries once via `Animated` with reduced-motion fallback, and UI tests are tracked in Workstream 12)*.
- [x] Remove matching candidate notes from peer cells after valid entries; retain them after invalid entries.
- [x] Add bounded Undo (last 10 actions), including mistakes and hints, without refunding hints; disable it during Auto Complete.
- [x] Implement the five-mistake default limit and its Settings override *(default 5-mistake limit and `gameStore` Settings override wiring are implemented; Settings UI toggle is in Workstream 7; UI/store tests in Workstream 12)*.
- [x] Apply score starting at `0` with difficulty-scaled per-cell points, invalid-entry penalties, `0`-point score floor, and time-independent scoring.
- [x] Pause the timer while the app is backgrounded.
- [x] Add Smart Hint, default 5-hint balance, hint earning/spending limits, auto-picking a solvable empty cell when no editable cell is selected, and a count badge on the Smart Hint button *(explanation detail & banner placement moved to TODO; SQLite persistence in Workstream 9; UI tests in Workstream 12)*.
- [x] Connect controls and outcome screens to the game-session domain; keep rule validation, scoring, undo, hint, and progression decisions outside the UI *(controls, Smart Hint, Settings mistake-limit override, and basic `OutcomeNotice` are connected via `gameStore` without rule validation in UI; full win/loss outcome screens moved to Workstream 6)*.

### Exit criteria

- [x] Gameplay controls and basic outcomes match Sections 4–5 of the design document *(full win/loss outcome screens moved to Workstream 6)*.
- [x] Hints, score, mistakes, timer, and progress remain consistent through undo, loss, restart, and app backgrounding *(UI/store integration tests tracked in Workstream 12; relaunch persistence in Workstream 9)*.
- [x] Valid alternate solutions still win; domain Auto Complete uses a compatible completion.

---

## Workstream 6 — Win/loss outcomes and themes

**Status:** Complete  
**Depends on:** Workstream 5

### Tasks

- [x] Design and implement the full win congratulatory outcome screen across Default, Midnight, Warm Cream, and Sage using static `assets/gold-cup.png` (without top corner laurel branches or animations), Time card, full-width Score card (Weekly Best omitted as unsupported by engine/database), Accuracy / Mistakes / Hints Used row, `NEXT PUZZLE →` action, and `BottomNavigation` *(replaces `OutcomeNotice` win state)*.
- [x] Design and implement the Game Over (mistake-limit loss) popup over the game board across Default, Midnight, Warm Cream, and Sage (`docs/layout/*/lost.png`) with `Game Over` title, `Current Progress` bar/percentage, encouraging message, `RESTART →`, `NEW GAME →`, and `← Back to Home` actions.
- [x] Apply active theme tokens consistently across all routes and components (including Settings, Profile, `SurfaceCard`, Win/Loss outcomes, and theme switching via `gameStore`; Settings theme-selector UI moved to Workstream 7), and audit contrast and non-color state distinction across Default, Midnight, Warm Cream, and Sage.
- [x] Extend [`design-system.md`](./design-system.md) component contracts and semantic tokens for Win/Loss outcome screens and theme contrast audit.

### Exit criteria

- [x] Every win displays the congrats outcome screen with Time/Score/Accuracy/Mistakes/Hints Used summary, `Next Puzzle` action, and `BottomNavigation` (no animation); every mistake-limit loss shows the `Game Over` popup over the board with `Current Progress`, encouraging message, `Restart`, `New Game`, and `Back to Home`.
- [x] All four themes (Default, Midnight, Warm Cream, and Sage) render consistently across every screen and the Win/Loss outcome states with verified contrast and non-color state distinction.

---

## Workstream 7 — Settings

**Status:** Complete  
**Depends on:** Workstreams 5 and 6

### Tasks

- [x] Add the mistake-limit on/off setting, enabled by default at five mistakes.
- [x] Add the sound-effects on/off setting, enabled by default.
- [x] Add the input-mode (`Cell First` / `Digit First`) setting in Settings, defaulting to `Cell First` and synchronized with Gameplay and `v1_settings`.
- [x] Add theme-selector UI in Settings across Default, Midnight, Warm Cream, Sage, Rose, and Lavender *(connected to `gameStore` theme state)*.
- [x] Provide Settings entry points on Home, Gameplay, and Profile.

### Exit criteria

- [x] Settings are reachable from Home, Gameplay, and Profile and affect gameplay.
- [x] Settings affect the active app session; relaunch persistence is verified in Workstream 9.

---

## Workstream 8 — Profile / Personal Stats

**Status:** Complete
**Depends on:** Workstreams 3, 5, 6, and 7

### Tasks

- [x] Add Profile access to Stats *(Classic Mode difficulty-pill stats layout from `docs/layout/*/stats.png` across Default, Midnight, Warm Cream, and Sage, excluding sign-in/sync, profile avatar, total time, `Daily Challenge`, and `Daily League`; `design-system.md` Section 2.1 extended with `ClassicModeStats`)*.
- [x] Store Games Won, Perfect Wins, and Best Time per mode in `v1_game_status` as defined in Section 4.10 *(implemented via `src/domain/sudoku/status.ts` and `gameStore.gameStatusByMode`; SQLite persistence in Workstream 9)*.
- [x] Add the Settings entry point to Profile *(completed in Workstream 7)*.

### Exit criteria

- [x] Profile metrics reconcile with game outcomes *(verified by `status.test.ts`, `gameStoreStats.test.ts`, and `ProfileComponents.test.tsx`; UI/SQLite integration tests in Workstreams 9 and 12)*.
- [x] Games Won, Perfect Wins, and Best Time match game outcomes; lost and abandoned attempts are not stored.
- [x] Profile exposes the required statistics; persistence is verified in Workstream 9.

---

## Workstream 9 — Local persistence

**Status:** Complete  
**Depends on:** Workstreams 3–8

### Tasks

- [x] Complete SQLite persistence for the active puzzle, entries, notes, game state, settings (including sound effects, mistake limit, input mode in `v1_settings`, and theme), hint balance, game status (`v1_game_status`), and per-mode used-pool state on-device, plus `expo-sqlite` support on web via `metro.config.js` (`.wasm` + COOP/COEP headers). Preserve or derive the active puzzle's displayed current level from `gameStore` / `v1_game_status` (`gamesWon + 1`).
- [x] Hydrate persisted local state into `gameStore` on app launch (ignoring `selectedDigit`; undo stays in-memory only for Version 1) and clear `v1_active_game` cleanly when a puzzle is won, lost, or abandoned (keeping `assigned_puzzle_id` on loss for Restart and clearing it on New Game or Back to Home).
- [x] Pause elapsed time when the app is backgrounded and persist/restore it correctly on return, Continue/Resume, and relaunch.

### Exit criteria

- [x] Active session, settings, hint balance, `v1_game_status` stats, and per-mode pool state persist and restore cleanly across relaunches.
- [x] Persistence and privacy rules meet Section 6 of the design document (lost and abandoned attempts are not stored).

---

## Workstream 10 — Technique-gated puzzle generator & catalog

**Status:** Complete  
**Depends on:** Workstream 2

**Purpose:** Align `tools/puzzle-generator/` and the bundled catalog under `src/shared/data/catalog/` with [sudoku_generation_rules.md](./sudoku_generation_rules.md) before production launch (so real players do not have in-progress `v1_active_game` puzzle IDs invalidated by regeneration).

### Tasks

- [x] Confirm generator scope before coding: **750 puzzles per mode (4,500 total)**, existing 12 techniques + 5 additions (**Skyscraper**, **XYZ-Wing**, **Jellyfish**, **W-Wing**, **Unique Rectangle Type 1**) with **Nishio / AIC / Forcing Chains** deferred to TODO (`logicSolved === true` required for Beginner–Expert; `logicSolved === false` allowed for Extreme), 180° rotational symmetry, empty-cell ranges from [sudoku_generation_rules.md](./sudoku_generation_rules.md), and `>= 2` clues per row/column/box for Beginner and Easy.
- [x] Update `PUZZLES_PER_MODE` in `tools/puzzle-generator/src/generator.ts` to `750` (4,500 total) and carve cells in 180° rotational symmetry pairs while enforcing uniqueness (`countSolutions === 1`).
- [x] Enforce minimum clues per row, column, and 3×3 box (at least 2 clues per unit) for Beginner and Easy modes.
- [x] Replace fixed `EMPTY_CELLS_BY_MODE` assignment with mode empty-cell ranges (`--relax-ranges` used for the generated catalog so every puzzle is gated strictly by `hardestTechnique` / `logicSolved` without discarding rare symmetric boards) and classify/gate puzzles by solved `hardestTechnique` (and `logicSolved === false` for Extreme) in `generator.ts` and `rating.ts`.
- [x] Review and update `TECHNIQUE_ORDER` in `tools/puzzle-generator/src/techniques.ts`, and implement **Skyscraper**, **XYZ-Wing**, **Jellyfish**, **W-Wing**, and **Unique Rectangle Type 1**.
- [x] Regenerate and export the bundled catalog under `src/shared/data/catalog/` (`manifest.json` and `<mode>.json`, 4,500 puzzles in 144.5s), verify uniqueness, symmetry, clue floors, and per-mode technique distributions, and update `src/shared/state/catalogLoading.test.ts` (`750` per mode / `4,500` total) and `tools/puzzle-generator/README.md`.
- [x] Add exclusion-set support (`--exclude <catalogDir>`) and generate separate pools guaranteed disjoint from the 4,500 Classic Mode puzzles: **100 Daily Challenge puzzles** (`tools/puzzle-generator/catalog-extra/daily-puzzles.json`, `daily-` prefix) and **50 Tournament puzzles** (`tools/puzzle-generator/catalog-extra/tournament-puzzles.json`, `tournament-` prefix), not bundled into the Version 1 app UI.
- [x] Support append mode (`--append` / existing-pool loading) so future pool expansions (e.g., `750 → 1,000`) preserve existing puzzles and IDs verbatim.
- [x] Keep [sudoku_generation_rules.md](./sudoku_generation_rules.md), [puzzle-rating.md](./puzzle-rating.md), [scoring-streak.md](./scoring-streak.md), and [design-document.md](./design-document.md) (`750` per mode / `4,500` total) aligned with the finalized rules and pool sizes.
- [x] Document `solutionCount: 1` uniqueness metadata and the `referenceSolution`-only fast-path in [sudoku_generation_rules.md](./sudoku_generation_rules.md), [design-document.md](./design-document.md), and this plan.
- [x] Add optional `solutionCount?: number` to `SudokuPuzzle` in `src/domain/sudoku/types.ts` and emit `solutionCount: 1` in `tools/puzzle-generator/src/export.ts` (and verify it in `tools/puzzle-generator/src/verify.mjs`).
- [x] Update domain checks (`enterValue`, `useSmartHint`, `isAutoCompleteEligible`, `finishAutoComplete`) to skip `findCompatibleCompletion` when `puzzle.solutionCount === 1` and `referenceSolution` is valid (falling back to `findCompatibleCompletion` otherwise).
- [x] Backfill `solutionCount: 1` into the existing bundled catalog (`src/shared/data/catalog/<mode>.json`) and extra Daily/Tournament pools after verifying `countSolutions === 1`, preserving all puzzle IDs, `givens`, and ratings verbatim.
- [x] Add unit and catalog tests confirming `solutionCount === 1` is present across all 4,500 bundled puzzles and that invalid moves, Smart Hints, and Auto Complete skip `findCompatibleCompletion` on unique puzzles while still falling back on non-unique puzzles.

### Exit criteria

- [x] Every exported puzzle is uniquely solvable, meets the agreed symmetry and unit-clue rules, and matches its mode's required technique tier.
- [x] Regenerated Classic catalog (4,500 puzzles) loads offline in the mobile app with updated tests and aligned docs passing.
- [x] Separate Daily Challenge (100 puzzles) and Tournament (50 puzzles) pools are generated with zero overlap against the 4,500 Classic Mode puzzles.
- [x] Unique catalog puzzles carry `solutionCount: 1` and bypass `findCompatibleCompletion` backtracking during normal gameplay with tests passing.

---

## Workstream 11 — Integration

**Status:** Complete  
**Depends on:** Workstreams 3–10

### Tasks

- [x] Verify offline gameplay and local catalog loading with network access unavailable across Home, Gameplay, Win/Loss outcomes, Settings, and Profile *(audited zero remote URIs/network calls; verified with `fetch` disabled in `src/shared/state/catalogLoading.test.ts` and `src/shared/state/appIntegration.test.tsx`)*.
- [x] Integrate Sentry using the project's Expo-compatible setup; keep it best-effort and exclude puzzle contents and player-entered values *(`@sentry/react-native ~8.28.1` plugin in `app.json`, `getSentryExpoConfig` in `metro.config.js` preserving `.wasm` and COOP/COEP headers, privacy-scrubbing `src/shared/diagnostics/sentry.ts` + `DiagnosticErrorBoundary.tsx` wired into `_layout.tsx` and `gameStore.ts`, no-op when `EXPO_PUBLIC_SENTRY_DSN` is unset; verified by `src/shared/diagnostics/sentry.test.tsx`)*.
- [x] Verify end-to-end app integration across navigation, hydrated store/SQLite lifecycle, and phone portrait layout *(TODO later: tablet portrait/landscape)* *(verified portrait lock in `app.json` and end-to-end SQLite-hydrated routes at 390×844 and narrow 320×568 portrait widths in `src/shared/state/appIntegration.test.tsx`)*.

### Exit criteria

- [x] Offline gameplay, bundled catalog loading, and hydrated end-to-end navigation flows work without network access.
- [x] Sentry failure cannot block gameplay and telemetry excludes puzzle contents and player values.
- [x] Phone portrait layout is verified across all integrated screens and outcome states *(automated render/layout checks complete; visual device check remains part of Workstream 14 release verification / dev build)*.

---

## Workstream 12 — UI and integration tests

**Status:** Complete  
**Depends on:** Workstreams 3–11

### Tasks

- [x] Add React Native Testing Library component and screen tests for Home (greeting, Continue card, Resume navigation, active-puzzle replacement confirmation, disabled Explore tab, and difficulty mode selection) *(`src/shared/state/homeRoute.test.tsx`, `src/shared/state/appIntegration.test.tsx`)*.
- [x] Add UI and store integration tests for Game Board gameplay features (Cell First and Digit First input including clearing `selectedDigit` on the 9th valid digit, row/column/box peer highlights for selected cells, valid-cell same-digit highlights, Pencil notes, in-memory Auto Notes toggle, Erase, conflict/invalid feedback and `Animated` reduced-motion fallback, Smart Hint auto-selection, count badge, and earning/daily cap/balance limits, bounded Undo (last 10 actions), five-mistake limit and Settings override, and `AppState` background timer pause) *(`src/shared/ui/GameComponents.test.tsx`, `src/shared/state/gameRouteIntegration.test.tsx`, `src/shared/state/gameRouteExit.test.tsx`, `src/shared/state/gameStoreInput.test.ts`, `src/domain/sudoku/hints.test.ts`)*.
- [x] Add UI and store tests for Settings, Profile / Personal Stats, and win/loss outcome screens (mistake-limit toggle, theme switching across Default, Midnight, Warm Cream, Sage, Rose, and Lavender, stats reconciliation, and congrats/loss flows) *(`src/shared/state/settingsRoute.test.tsx`, `src/shared/ui/SettingsComponents.test.tsx`, `src/shared/ui/ProfileComponents.test.tsx`, `src/shared/ui/WinOutcome.test.tsx`, `src/shared/ui/LostOutcome.test.tsx`, `src/shared/state/gameStoreStats.test.ts`)*.
- [x] Add integration tests for SQLite persistence and relaunch restoration (active puzzle, entries, notes, elapsed time, hint inventory, `v1_game_status`, and per-mode pool state) *(`src/shared/data/persistence.test.ts`, `src/shared/state/gameRouteIntegration.test.tsx`, `src/shared/state/appIntegration.test.tsx`; uses `node:sqlite` in Jest, with real `expo-sqlite` device/web verification tracked under Workstream 14 and TODO Maestro E2E)*.

### Exit criteria

- [x] All UI, store, and persistence integration tests pass via `npm test` using `jest-expo` and `@testing-library/react-native` *(verified: 21/21 suites, 157/157 tests passed via `npm test -- --no-coverage --runInBand`, `npx tsc --noEmit` 0 errors, `npm run format:check` clean)*.
- [x] User-visible interactions, edge cases, and non-color states are verified without relying on private component internals. *(Real device/native SQLite/E2E verification tracked under TODO Maestro E2E and Workstream 14.)*

---

## Workstream 13 — Sound effects and audio

**Status:** In progress  
**Depends on:** Workstreams 0, 5, 6, and 7  
**Specification:** [`audio.md`](./audio.md)

### Tasks

- [x] Install SDK-compatible `expo-audio` via `npx expo install expo-audio` and configure its `app.json` plugin with `microphonePermission: false`, `recordAudioAndroid: false`, `enableBackgroundPlayback: false`, and `enableBackgroundRecording: false`.
- [x] Add normalized, bundled local audio assets under `assets/audio/` (target ≤ 250 KB total) for the 6 core effects (`place_valid`, `mistake`, `hint_used`, `digit_complete`, `puzzle_complete`, `ui_toggle`), with license notes in `assets/audio/README.md` *(mono 22.05 kHz 16-bit PCM `.wav`, 153.4 KB total; `cell_select`, `erase`, and `undo` removed; `place_valid`/`digit_complete`/`puzzle_complete` use Zen palette and `mistake` uses Warm Kalimba palette)*.
- [x] Implement a centralized, non-blocking audio playback helper under `src/shared/audio/` using `useAudioPlayer` and SDK-matched `setAudioModeAsync` (`playsInSilentMode: false`, mix with other apps' audio, foreground-only via `AppState === 'active'`, `seekTo(0)` before replay, silent `try/catch` fallback).
- [x] Wire gameplay triggers and precedence rules (`puzzle_complete` > `mistake` > `digit_complete` > `hint_used` > `place_valid`; no replay on remount/re-render) in the UI layer while keeping `src/domain/sudoku/*` audio-free and respecting the global **Sound Effects** toggle (`v1_settings.sound_effects_enabled`).
- [x] Add Jest / RNTL tests with mocked `expo-audio` covering enabled/disabled toggle, event mapping, precedence, remount deduplication, background suppression, and playback-error safety *(`src/shared/audio/soundEffects.test.tsx` 6/6, `gameRouteExit.test.tsx` 4/4, `gameRouteIntegration.test.tsx` 4/4; `homeRoute.test.tsx` and `appIntegration.test.tsx` currently blocked by missing `assets/logo.webp`)*.
- [ ] Verify audio behavior on real iOS and Android devices in a new dev/preview build (no microphone permission, iOS silent switch mutes effects, mixes with background music/podcasts, rapid-tap latency, interruptions).

### Exit criteria

- [x] Core sound effects (and any included optional effects) play once per action with correct precedence and zero impact on gameplay or persistence if playback fails *(verified in Jest with mocked `expo-audio`)*.
- [x] Disabled **Sound Effects** setting, device silent mode, and backgrounded `AppState` suppress all playback; no microphone or background-audio permissions are added *(config & unit-tested; device check pending)*.
- [ ] Automated Jest tests pass and real-device verification outcomes are recorded *(real-device verification pending; restore `assets/logo.webp` & `assets/icon.png` before running full suite/build)*.

---

## Workstream 14 — Release checks

**Status:** Complete *(re-run `npx expo-doctor`, checks, and native build after Workstream 13 installs `expo-audio`)*  
**Depends on:** Workstreams 9–13

### Tasks

- [x] Use Antigravity to review implementation changes and resolve or document actionable findings *(findings recorded 2026-12-30; no High-severity blockers in app code; `SUDOKU-002`, `SUDOKU-004`, `SUDOKU-034`, and `SUDOKU-035` resolved; `SUDOKU-008` ignored on browser preview; remaining Medium findings documented in [tickets.md](./tickets.md) — `SUDOKU-005` `toggleAutoNote` flag and `SUDOKU-006` duplicate reference validation)*.
- [x] Run the repository's lint (`npx expo lint`), typecheck (`npx tsc --noEmit`), formatting (`npm run format:check`), and `npx expo-doctor` checks; record their actual results *(verified 2026-12-30: `npx expo lint` 0 errors/warnings, `npx tsc --noEmit` 0 errors, `npm run format:check` passed, `npx expo-doctor` 20/20 checks passed)*.
- [x] Prepare and verify the EAS build configuration used for Version 1 distribution *(added `ios.bundleIdentifier` / `android.package` = `com.ananyanetworks.sudoku` in [app.json](../app.json) and created [eas.json](../eas.json) with `development`, `preview`, and `production` profiles + `autoIncrement: true` and `appVersionSource: "remote"`; install `expo-dev-client` before running `--profile development` and run `npx eas-cli@latest build` / `eas init` when ready to link an Expo project and credentials)*.

### Exit criteria

- [x] Code review, lint, typecheck, formatting, and Expo config check outcomes are recorded truthfully.
- [x] EAS build configuration is verified for Version 1 distribution.

---

## TODO (design and implement later)

- [ ] **Auto Complete UI:** Specify and implement the Auto Complete activation path and running feedback/animation in the game board UI (without adding a standalone game-control button), connected to the existing engine and session-domain Auto Complete transitions.
- [ ] **Smart Hint explanation detail & banner placement:** Compute the applied solving technique dynamically at runtime (do not pre-bake step hints into the bundled catalog) by extracting the single-step technique finder from `tools/puzzle-generator/src/techniques.ts` into `src/domain/sudoku/` so the generator and app share one solver; keep `findCompatibleCompletion` as fallback for stalled `logicSolved === false` Extreme puzzles or directly selected cells without a single-step deduction; specify UX for elimination techniques (step-by-step tutor vs. run-until-placement chain), already-selected cell behavior, and the explanation banner placement/dismissal in the game board UI.
- [ ] **Game status cell count:** Add filled/remaining editable-cell progress display back to `GameStatus` when needed.
- [ ] **Tablet layouts:** Design phone-to-tablet breakpoints, content width/gutters, and tablet portrait/landscape placement (including tablet landscape split board/control layout) across Default, Midnight, Warm Cream, and Sage.
- [ ] **Achievements:** Define and implement difficulty-specific achievements (wins/completions, best times, mistake-free solves, hint-free solves; Auto Complete wins count toward completion stats and achievements; using a Smart Hint disqualifies hint-free achievements; no currency or rank rewards), Profile achievement display, `v1_achievements` persistence, and newly earned achievements on the Win congrats screen.
- [ ] **Global milestones:** Implement global milestones for the first cell/value entered, first row completed, first box completed, and first puzzle won.
- [ ] **Streaks:** Implement consecutive win-streak milestones (3, 5, 10, and 20 wins, then every 10 wins thereafter without a maximum), per-mode `Best Win Streak`, and `Daily Streak` (Auto Complete wins count toward win streaks).
- [ ] **Undo persistence:** Store the last 10 undo steps in the database (`v1_active_game`) so undo history survives app relaunch.
- [ ] **Combo `bonusScore` persistence:** Persist `bonusScore` in `v1_active_game` alongside `score` so combo bonus points earned before an app relaunch are retained in the Win screen `+N PTS` / `Added to Score` breakdown rather than resetting to `0` on hydration.
- [ ] **Maestro E2E UI testing:** Set up Maestro flows for critical on-device journeys (Home Continue/New Game confirmation, Game Board Cell First/Digit First play, pause/background timer resume, Smart Hint, Undo/Erase, Win/Game Over outcomes, Settings/theme persistence, Profile stats, and real `expo-sqlite` relaunch restoration) once a development build / simulator environment is ready.
- [x] **Auto Complete board tap guard:** Updated `SudokuBoard9x9` `onCellPress`, `gameControl`, and `InputModeGroup` `onChange` in `GameRoute` to check `!controlsLocked` (`!paused && !isAutoCompleteRunning`) instead of `!paused`.
- [x] **Win screen bottom navigation active state:** Omitted `activeHref="/"` on `BottomNavigation` in `WinOutcomeView` so the `Home` tab does not display a selected indicator while viewing `/game` win results.
- [x] **Uniform `isInProgress` / `autoComplete === 'running'` guard:** Exported `isInProgress` and `isSessionStateInProgress` in `src/domain/sudoku/session.ts` and applied them uniformly across `canEraseSelectedCell`, `canEraseAction`, and `gameStore.ts` (`tapCell`, `tapDigit`, `togglePencil`, `autoNotes`, `eraseSelected`, `undo`, `smartHint`, and `persistElapsedTime`).

---

## Deferred from Version 1

Daily Challenges and Tournaments (app UI and gameplay) are planned for the next version (Daily Streak, Best Win Streak, and win-streak milestones are tracked in TODO above; standalone generator pool authoring for 100 Daily and 50 Tournament puzzles is tracked in Workstream 10). Other deferred work is listed in Section 2.2 of the design document. Do not add deferred features to the workstreams above unless the source requirements are updated.
