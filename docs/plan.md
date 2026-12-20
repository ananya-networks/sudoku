# Classic Sudoku — Version 1 Delivery Plan

**Source of requirements:** [design-document.md](./design-document.md)

**Purpose:** Track implementation work by feature area. Detailed product behavior remains in the design document.

**Status:** Complete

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
| 3   | Layout and design system                   | 0          |
| 4   | Home page                                  | 0, 2, 3    |
| 5   | Game board — basic                         | 1, 2, 3    |
| 6   | Game board — gameplay features             | 5          |
| 7   | Settings                                   | 3, 6       |
| 8   | Profile / Personal Stats                   | 4, 6, 7    |
| 9   | Local persistence and release verification | 4–8        |

---

## Workstream 0 — App foundation

**Status:** Complete

### Tasks

- [x] Inspect the repository and confirm the Expo, React Native, React, and TypeScript versions.
- [x] Read the matching Expo versioned documentation before using Expo, EAS, or React Native APIs.
- [x] Add Expo Router and its required SDK-compatible peer packages using `npx expo install`; establish routes under `src/app/`.
- [x] Keep domain modules and reusable UI outside route files.
- [x] Establish the app shell for Home, Gameplay, Settings, and Profile.
- [x] Add Reanimated with Worklets and Expo Audio through `npx expo install`, using versions compatible with the verified Expo SDK.
- [x] Add Expo SQLite through `npx expo install` and Zustand through npm; use SQLite for durable local data and Zustand for in-memory shared game/session state.
- [x] Define the Version 1 SQLite schema for active game state, settings, hint balance, achievements, game status, and per-mode puzzle progress. Keep the schema at version 1 until production.
- [x] Add Jest 30 with `jest-expo` and React Native Testing Library 14 or later as the unit/component test stack.
- [x] Configure ESLint and the repository's lint/typecheck commands. Adopt the formatting tooling specified by the design document.
- [x] Confirm phone portrait and tablet portrait/landscape behavior without adding web support.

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
- [x] Session scoring, undo, hints, outcomes, and level-free puzzle rotation match Sections 4–5 of the design document.
- [x] The engine accepts alternate valid solutions and rejects entries that make every compatible completion impossible.

---

## Workstream 2 — Separate puzzle-generator app and catalog

**Status:** In progress
**Depends on:** Workstream 1

### Tasks

- [x] Build the puzzle-generator app separately from the mobile game.
- [x] Generate 1,500 solvable puzzles for each of the six difficulty modes, for 9,000 puzzles total.
- [x] Validate and pre-rate the puzzles for their assigned mode.
- [x] Use the canonical technique tags in Section 3.5.3; record techniques applied by the rating solver and the hardest technique used for each puzzle.
- [x] Keep each mode's puzzles in one pool with a suitable range of ratings; do not divide pools into levels or batches.
- [x] Export stable puzzle IDs, givens, solution/reference data, mode, rating, and technique tags in a format the mobile game can bundle.
- [ ] Verify that the mobile game can load all six pools without network access and avoid repeats until a mode's pool is exhausted.

### Exit criteria

- [x] The generator produces the required per-mode puzzle pools and metadata without level batches.
- [x] Every exported puzzle parses and is solvable under the engine's rules.
- [x] Every exported puzzle includes technique tags and its hardest technique from the rating solver's solve path.

---

## Workstream 3 — Layout and design system

**Status:** In progress

### Tasks

- [x] Review the visual references under `docs/layout/` against the requirements in the design document.
- [x] Define shared color, typography, spacing, sizing, and baseline component guidance for Version 1 at the start of Section 3.8 of the design document.
- [x] Create the Home and Game Board component inventory in Section 3.7, including data/actions, states and precedence, theme behavior, sizing, and motion triggers.
- [ ] Extend the reusable-component inventory to Settings, Profile, and outcome screens after those layouts are designed.
- [ ] Design Home, Gameplay, Settings, Profile, and outcome layouts for phone portrait and tablet portrait/landscape in Default, Midnight, Rose, and Sage. Define content width/gutters, responsive breakpoints, safe-area/system-bar handling, scrolling with enlarged text, touch targets, narrow-phone control wrapping, and board/control placement in tablet landscape.
- [ ] Specify the Sudoku grid, 3×3 boundaries, keypad, per-digit remaining counts, and a board state sheet for clues, empty/valid/invalid entries, notes, selection and peers, matching digits, conflicts, selected keypad digit, disabled digits, Auto Notes, Undo, Smart Hint, Auto Complete eligibility/running feedback, and both input choices. Define overlap precedence and non-color warning cues.
- [ ] Define semantic theme tokens for Default, Midnight, Rose, and Sage, including page and difficulty-card gradient stops plus background/surface, text, border, accent, clue/value/note, selected/peer/matching, success/warning/error, and disabled roles. Require all in-scope screens and outcomes to consume the active theme and review contrast/state distinction in every variant.
- [ ] Define adjustable board-number size choices/ranges, note scaling, fit in the smallest supported cell, immediate preview behavior, persistence, and verify across all themes and layouts.
- [ ] Specify shared motion triggers, duration/range, easing, distance/scale, interruption handling, and reduced-motion alternatives for press/selection, valid/invalid/conflict feedback, keypad/progress changes, transitions, and win/reward celebrations. Motion must not obscure values or delay input.
- [ ] Specify the short local congratulatory sound asset, playback trigger, duplicate-trigger handling, failure/background behavior, and how the enabled-by-default Settings toggle controls playback.
- [ ] Design Home active/empty states, difficulty selection, replacement/restart confirmations, congrats, and mistake-limit loss states, following Sections 3.1, 3.2.2, and 3.8 of the design document.
- [ ] Keep designs focused on the current Version 1 scope; Explore remains visible but disabled.

### Reusable component inventory

| Component                     | Reusable states / behavior                                                    | Planned motion                                                       |
| ----------------------------- | ----------------------------------------------------------------------------- | -------------------------------------------------------------------- |
| Button and icon button        | Primary, secondary, pressed, disabled                                         | Short press feedback                                                 |
| Card and stat card            | Default, emphasized, empty                                                    | Subtle appear/update transition                                      |
| Sudoku board cell             | Clue, entered value, note, selected, peer, matching digit, invalid            | Selection feedback, invalid/conflict animation, value-entry feedback |
| Digit key                     | Available, selected, disabled, remaining-count label                          | Selection feedback; count update                                     |
| Grouped buttons               | Cell First / Digit First, selected, unselected                                | Selection indicator transition                                       |
| Game control                  | Pencil, Auto Notes, Erase, Undo, Smart Hint; enabled/disabled                 | Press feedback and state change                                      |
| Progress and status indicator | Fill progress, mistakes, timer, score                                         | Progress/status update                                               |
| Dialog and feedback banner    | Confirm, error, hint explanation, loss                                        | Enter/exit transition                                                |
| Achievement/reward item       | Newly earned, already earned, unavailable                                     | Earned-state emphasis on congrats                                    |
| Tab item                      | Active, inactive, disabled Explore                                            | Active indicator transition                                          |
| Typography                    | Screen title, section title, subtitle, body, caption                          | Theme-aware text styles; adjustable board-number size                |

### Visual reference review

Reviewed the Home and Game Board references in `docs/layout/` as the visual direction, with Personal/Profile treated as a placeholder for this pass. The default theme is the representative layout; midnight, sage, and rose provide color variants of the same screen concepts. Section 3.8 of [`design-document.md`](./design-document.md) now contains the updated design direction and open design TODOs, and takes precedence over conflicting labels or content in the PNG references.

- **Home direction to retain:** greeting with quote directly below, a prominent active-puzzle Continue card, six difficulty choices, clear card hierarchy, and persistent Home/Personal navigation.
- **Updated Home design:** remove the separate Home header and place the theme logo mark inline immediately before the smaller greeting, with the quote directly below, left-aligned to the content, and separated by an `xs` gap. Show an active-puzzle Continue card with difficulty mode, current level, and filled/remaining editable-cell counts in the left column, and a theme-gradient Resume Pressable with Lucide play icon in the right column. Follow the **Start a New Game** heading with six compact difficulty cards in a two-column grid. Each card shows a theme-colored Lucide icon and mode name on the first line, with its smaller level badge directly below the mode name; every mode starts at Lv 1 and cards have no chevron. Highlight the active puzzle's difficulty, or the initial difficulty mode when no puzzle is active; use the theme's default card surface for other modes. Omit the section subtitle. Use the theme-specific page gradient and match card shadows and typography weights to the Default, Midnight, Rose, and Sage references. Show an icon above a small label for each bottom tab. Confirm before replacing an active puzzle; keep Explore visible but disabled. Displayed levels do not gate puzzle selection or change pool rotation.
- **Game Board direction to retain:** a square 9×9 grid with strong 3×3 boundaries, smaller pencil notes, selected-cell treatment, digit keys with remaining counts, status information, and Cell First / Digit First grouped buttons above the keypad.
- **Updated Game Board design:** show score with timer, mistakes, and filled-cell progress. Use “Digit First” and “Auto Notes.” Do not show a separate Auto Complete button. Define cell/keypad states, conflict feedback, and controls in the Workstream 3 board-state task above.
- **Shared gaps:** phone/tablet responsive behavior, Settings and Profile layouts, component contracts, detailed board-state precedence, theme tokens, number-size options, motion parameters, sound playback details, and Home/outcome state designs remain open. Section 3.8 of the design document describes the needed decisions; this workstream tracks their completion.

Settings and Profile layouts remain TODOs. Profile is intentionally treated as a placeholder in this visual reference review; its stats and achievements layout belongs to this workstream before page implementation.

### Exit criteria

- [ ] The four page layouts and required interaction states are reviewable before page implementation.
- [ ] Grid and controls remain legible and usable across supported phone/tablet orientations.
- [ ] All in-scope screens and outcome states are reviewed in Default, Midnight, Rose, and Sage.
- [ ] Reusable components, their states, theme behavior, and motion are documented for page workstreams.
- [ ] Theme changes preserve clear board and control states, and adjustable board-number size works across themes.

---

## Workstream 4 — Home page

**Status:** In progress
**Depends on:** Workstreams 0, 2, and 3

### Tasks

- [x] Implement the Home, disabled Explore, and Personal/Profile primary tabs.
- [x] Show a greeting and place an inspirational quote directly beneath it.
- [x] Show active-puzzle difficulty, current level, filled/remaining editable-cell counts, and a Resume action in the second column of the Continue card.
- [x] Provide New Game as six compact difficulty pills in a two-column grid with theme-aware Lucide icons, mode names, and display-only level badges below the mode name starting at Lv 1; highlight the active puzzle's difficulty or the initial mode when no puzzle is active; omit chevrons and the section subtitle.
- [x] Confirm before replacing an in-progress puzzle.
- [x] On mode selection, request the next unused puzzle from that mode's shuffled pool through the progression domain; keep pool rotation out of the Home screen.

### Exit criteria

- [ ] Home content and navigation match Section 3.1 of the design document.
- [ ] Resume restores the active game; Restart replays the same puzzle from the beginning. Each New Game mode card uses that mode's next unused puzzle; relaunch restoration is verified in Workstream 9.
- [ ] Explore is visible and cannot navigate to an implemented Explore experience.

---

## Workstream 5 — Game board: basic

**Status:** In progress
**Depends on:** Workstreams 1, 2, and 3

### Tasks

- [x] Render the responsive 9×9 board with clear 3×3 box boundaries.
- [x] Add the game title with selected difficulty alongside it, plus Home and Settings navigation.
- [x] Show timer, score, mistakes, and filled-cell progress.
- [x] Render the 1–9 keypad; keep each digit visible, disable it when all nine correct occurrences are placed, and show the remaining count below it.
- [x] Implement clue rendering and basic cell selection.
- [x] Implement Cell First as the default choice in the Cell First / Digit First grouped buttons above the keypad.
- [x] Connect cell and keypad interactions to the game-session domain and render its returned state; do not validate entries in the screen or board components.
- [x] Build the board, keypad, status, and game-control UI from the reusable themed components defined in Workstream 3.
- [ ] Apply theme selection and board-number size settings.

### Exit criteria

- [ ] A player can start a catalog puzzle and enter digits using Cell First.
- [ ] The board and keypad fit the supported phone/tablet layouts.
- [ ] The header, progress, digit counts, and navigation show the correct game state.
- [ ] Game screens render domain state and dispatch actions without implementing game rules or puzzle progression.

---

## Workstream 6 — Game board: gameplay features

**Status:** Not started  
**Depends on:** Workstream 5

### Tasks

- [ ] Add Digit First input and its no-digit-selected cell-selection behavior through the grouped buttons above the keypad.
- [ ] Add row/column/box peer highlights for empty-cell selection and same-digit board highlights for valid filled-cell selection.
- [ ] Add Pencil notes, Auto Notes candidates, and Erase.
- [ ] Add valid/invalid entry feedback: normal color for valid entries; error/warning color and conflict animation for invalid or duplicate entries.
- [ ] Implement the specified reusable motion patterns for cell selection, entry feedback, progress updates, screen transitions, and win/reward celebration.
- [ ] Play the short congratulatory sound when a win occurs and sound effects are enabled.
- [ ] Remove matching candidate notes from peer cells after valid entries; retain them after invalid entries.
- [ ] Add unlimited Undo, including mistakes and hints, without refunding hints; disable it during Auto Complete.
- [ ] Implement the five-mistake default limit and its Settings override.
- [ ] Apply the difficulty-based starting score formula, invalid-entry penalties, score floor, and time-independent scoring.
- [ ] Pause the timer while the app is backgrounded.
- [ ] Add Smart Hint, hint earning/spending limits, and its explanation.
- [ ] Add Auto Complete at the specified correctness threshold using its designed activation path; do not add a standalone game-control button.
- [ ] Implement win/loss outcomes: congrats and celebration for every win, applicable earned achievements/rewards, Restart, and Home.
- [ ] Connect controls and outcome screens to the game-session domain; keep rule validation, scoring, undo, hint, and progression decisions outside the UI.

### Exit criteria

- [ ] Gameplay controls and outcomes match Sections 4–5 of the design document.
- [ ] Hints, score, mistakes, timer, and progress remain consistent through undo, loss, restart, and app backgrounding.
- [ ] Valid alternate solutions still win; Auto Complete uses a compatible completion.

---

## Workstream 7 — Settings

**Status:** Not started  
**Depends on:** Workstreams 3 and 6

### Tasks

- [ ] Add the mistake-limit on/off setting, enabled by default at five mistakes.
- [ ] Add the sound-effects on/off setting, enabled by default.
- [ ] Add theme selection and adjustable board-number size.
- [ ] Add Reset Progress with confirmation.
- [ ] Provide Settings entry points on Gameplay and Profile.
- [ ] Connect settings and Reset Progress to the local data boundary established in Workstream 0.

### Exit criteria

- [ ] Settings are reachable from both required pages and affect gameplay.
- [ ] Settings affect the active app session; relaunch persistence and reset behavior are verified in Workstream 9.

---

## Workstream 8 — Profile / Personal Stats

**Status:** Not started  
**Depends on:** Workstreams 4, 6, and 7

### Tasks

- [ ] Add Profile access to Stats and achievements.
- [ ] Store Games Won, Perfect Wins, and Best Time per mode in `v1_game_status` as defined in Section 4.10. Defer Best Win Streak to the next version.
- [ ] Implement global milestones and difficulty-specific achievements, including unbounded win-streak milestones.
- [ ] Do not retain win-by-win history or lost and abandoned attempts.
- [ ] Show newly earned achievements and applicable rewards on the congrats page.
- [ ] Add the Settings entry point to Profile.

### Exit criteria

- [ ] Profile metrics and achievements reconcile with game outcomes.
- [ ] Games Won, Perfect Wins, and Best Time match game outcomes; lost and abandoned attempts are not stored.
- [ ] Profile exposes the required statistics and achievements; persistence is verified in Workstream 9.

---

## Workstream 9 — Local persistence, integration, and release checks

**Status:** Not started  
**Depends on:** Workstreams 4–8

### Tasks

- [ ] Complete SQLite persistence for the active puzzle, entries, notes, game state, settings (including sound effects), hint balance, achievements, game status, and per-mode used-pool state on-device. Preserve or derive the active puzzle's displayed current level from a defined source; do not add level gates or level-based pool rotation. Remove obsolete level-batch progress fields.
- [ ] Pause elapsed time when the app is backgrounded and restore it correctly on return.
- [ ] Verify offline gameplay and local catalog loading with network access unavailable.
- [ ] Integrate Sentry using the project's Expo-compatible setup; keep it best-effort and exclude puzzle/player values.
- [ ] Use CodeRabbit to review implementation changes and resolve or document actionable findings.
- [ ] Run the repository's lint and typecheck commands; record their actual results.
- [ ] Verify phone portrait and tablet portrait/landscape layouts.
- [ ] Prepare and verify the EAS build configuration used for Version 1 distribution.

### Exit criteria

- [ ] Persistence, privacy, offline behavior, and supported layouts meet the design document.
- [ ] Sentry failure cannot block gameplay.
- [ ] Code review, lint, and typecheck outcomes are recorded truthfully.

---

## Deferred from Version 1

Daily Challenges, Tournaments, and Daily Streak are planned for the next version. Other deferred work is listed in Section 2.2 of the design document. Do not add deferred features to the workstreams above unless the source requirements are updated.
