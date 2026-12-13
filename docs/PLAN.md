# Classic Sudoku — Phased Development Plan

**Source of requirements:** [design-document.MD](./design-document.MD)  
**Scope:** Plan and track development only. This file does not implement the app.  
**Current status:** All features are not started.

## How to track progress

- Mark a feature complete by changing its box from `[ ]` to `[x]`.
- Use the phase completion box only after every in-scope feature in that phase is checked and the exit criteria are satisfied.
- Deferred items are not release blockers and should remain unchecked until explicitly brought into scope.
- If a requirement changes, update the design document first, then revise this plan.

## Scope guardrails

- Deliver an offline-first 9×9 Sudoku app for iOS and Android. Phones are portrait-only; tablets support portrait and landscape. Do not build web.
- Include exactly the six listed difficulties: Beginner, Easy, Medium, Hard, Expert and Extreme. Do not add Fast or 16×16.
- Each difficulty mode starts at Level 1 and has sequential levels of 20 games each. Advance after 20 wins; puzzle difficulty increases as levels rise without changing the selected named mode.
- Use Home and Personal/Profile as primary tabs. Battle and Explore are deferred.
- Support both input modes, defaulting to Cell First.
- Default mistake limit is five. Default score is 200, reduced by 10 per invalid-entry mistake with a floor of 50.
- Keep all core play and local records on-device. Sentry error reporting is optional and must never block offline play.
- Do not add ads, premium purchases, online gameplay services, backend accounts or cross-device sync in the current scope.
- Do not add screen-reader support, as specified in the source design document.

---

## Phase 0 — Project review and implementation readiness

**Status:** Not started  
**Depends on:** None

- [ ] Inspect the existing repository, package versions, app structure and current navigation.
- [ ] Read the Expo major version and consult its matching versioned documentation before using Expo/React Native APIs.
- [ ] Confirm the Expo Router route structure and native-generation constraints.
- [ ] Define the puzzle data format and validation rules, including support for multiple valid solutions.
- [ ] Define how pre-rated puzzle difficulty maps to levels within each mode and how puzzle difficulty increases as levels rise.

**Exit criteria**

- [ ] Repository constraints and SDK documentation are recorded for implementation.
- [ ] Puzzle data schema is agreed.
- [ ] Level progression and per-level difficulty mapping are agreed.
- [ ] Phase 1 work can begin without unresolved architecture choices.

**Phase complete:** [ ]

## Phase 1 — App shell, routes and navigation

**Status:** Not started  
**Depends on:** Phase 0

- [ ] Set up Expo Router routes under `src/app/`; keep reusable code outside route files.
- [ ] Install the runtime and development dependencies required for Phase 1, using versions compatible with the project's Expo SDK.
- [ ] Configure ESLint for the project and add a lint script.
- [ ] Add Prettier configuration, ignore rules and formatting scripts.
- [ ] Build the Home and Personal/Profile primary-tab shell.
- [ ] Add routes or screen containers for game, settings, stats, achievements, results history, How to Play, congrats and mistake-limit loss.
- [ ] Add Settings entry points from the game board and Personal/Profile.
- [ ] Implement Home New Game and Continue states.
- [ ] Add confirmation before replacing an unfinished game with a new one.
- [ ] Apply phone portrait-only and tablet portrait/landscape layout behavior.
- [ ] Add neutral structural layouts for the routes; defer polished screen composition and styling to the UI/UX phase.

**Exit criteria**

- [ ] All current-scope screens are reachable through the defined navigation.
- [ ] Phone and tablet navigation containers respect safe areas and orientation rules.
- [ ] Required Phase 1 dependencies are installed, and lint and formatting commands are configured.
- [ ] No deferred destinations are presented as active features.

**Phase complete:** [ ]

## Phase 2 — UI/UX design generation

**Status:** Not started  
**Depends on:** Phase 1

- [ ] Generate reviewable screen designs or annotated wireframes for Home, Personal/Profile, New Game, gameplay, Settings, Stats, achievements, results history, congrats, mistake-limit loss and How to Play.
- [ ] Define the visual system: colors, typography, spacing, icons, surfaces, grid lines, cell states, keypad and reusable component styles.
- [ ] Specify gameplay states for selection, peer/matching highlights, clues, user values, notes, invalid entries, disabled digits and both input modes.
- [ ] Show level progress as wins completed out of 20 and document the level-up transition after the twentieth win.
- [ ] Specify empty, loading, confirmation, restart, no-hint, win and loss states.
- [ ] Define phone portrait and tablet portrait/landscape responsive layouts.
- [ ] Review the designs against the source design document and resolve visual/interaction questions before building the polished UI.

This phase creates design artifacts only; it does not implement screens or game behavior.

**Exit criteria**

- [ ] Every current-scope screen and key interaction state has a reviewable design.
- [ ] Colors, type, spacing and board/control measurements are documented as reusable tokens.
- [ ] Phone and tablet layouts are specified.

**Phase complete:** [ ]

## Phase 3 — Sudoku engine (domain logic)

**Status:** Not started  
**Depends on:** Phase 0

- [ ] Define typed, UI-independent puzzle and game-state models for a 9×9 board.
- [ ] Implement row, column and 3×3 duplicate checks.
- [ ] Implement the “allowed by at least one valid completion” check for entered values.
- [ ] Support multiple valid solutions; any fully completed legal board is a win.
- [ ] Implement candidate calculation for Fast Pencil.
- [ ] Create difficulty metadata for Beginner, Easy, Medium, Hard, Expert and Extreme, including a progressive puzzle-rating target for levels within each mode.
- [ ] Define level progression as Level 1 upward, with 20 wins required per level and no upper level limit in the progression model.
- [ ] Keep all Sudoku rules and state transitions in the engine/domain layer; do not put rule logic in UI components.

**Exit criteria**

- [ ] Engine operations are deterministic and have no UI-layer dependency.
- [ ] Engine exposes clear inputs/outputs for puzzle validation, candidate calculation, moves and completion.
- [ ] Progression advances a mode by one level only after 20 wins in the current level; losses and abandoned games do not count.

**Phase complete:** [ ]

## Phase 4 — Generate and bundle the puzzle catalog

**Status:** Not started  
**Depends on:** Phase 3

- [ ] Generate and pre-rate 10,000 or more solvable puzzles across the six difficulties, validate the catalog, and save the complete catalog in one bundled human-readable text file.

The single catalog feature is complete only when the text file contains stable puzzle IDs, mode, puzzle-rating metadata and puzzle data; every record parses and is solvable; rating metadata supports increasing difficulty as levels rise within each mode; repeats are avoided within each difficulty until that pool is exhausted; and all six pools load offline. A text-based JSON Lines file is a candidate format; confirm the format during Phase 0.

**Exit criteria**

- [ ] The bundled text file contains at least 10,000 validated, pre-rated puzzles across all six difficulties.
- [ ] The app can load each difficulty’s pool offline and track usage without repeating a puzzle before that pool is exhausted.

**Phase complete:** [ ]

## Phase 5 — Game UI and number-entry modes

**Status:** Not started  
**Depends on:** Phases 1–4

- [ ] Keep the game UI separate from the Sudoku engine: UI components render state and dispatch actions; engine/domain modules own Sudoku rules and validation.
- [ ] Render a responsive square 9×9 board with clear 3×3 boundaries.
- [ ] Visually distinguish fixed clues, player values, empty cells, notes, invalid values and selected cells.
- [ ] Add a keypad for digits 1–9 and remove a digit when all nine correct occurrences are placed.
- [ ] Implement Cell First input: select an editable cell, then a keypad digit. Make this the default mode.
- [ ] Implement Number First input: choose a keypad digit, then tap empty cells to enter it; with no digit selected, tapping an empty cell selects it.
- [ ] Add a visible input-mode toggle below the board.
- [ ] For either mode, selecting an empty cell highlights its row, column and 3×3 box; do not apply peer highlighting to a selected filled cell.
- [ ] Selecting a filled cell with a valid digit highlights all matching digits across the board.
- [ ] Implement Pencil notes: choose a keypad digit and tap cells to add/remove that note; notes are not validated.
- [ ] Implement Fast Pencil candidates in smaller text across empty cells; skip filled cells.
- [ ] Implement Erase for the selected editable cell and its notes.
- [ ] Add progress display as filled editable cells / total editable cells.
- [ ] Add board header/status fields: title, theme control, Home route, timer, score, difficulty, mistakes and progress.
- [ ] Add the game-board Settings control and keypad/tool layout.

**Exit criteria**

- [ ] Both input modes work as specified, and Cell First is selected on a new install.
- [ ] Board selection, same-number highlighting, notes and keypad remain legible on supported phone/tablet layouts.
- [ ] Given clues cannot be edited.

**Phase complete:** [ ]

## Phase 6 — Validation, notes, mistakes, score and time

**Status:** Not started  
**Depends on:** Phases 3 and 5

- [ ] Keep invalid entries visible and style them with a clear warning/error treatment.
- [ ] Flash all conflicting values for row/column/box duplicate errors.
- [ ] Flash only the entered cell for a cell-only invalid value.
- [ ] Treat a value as invalid when it duplicates a peer or cannot occur in any valid completion compatible with the board.
- [ ] Keep legal values in default/success/info styling even when they differ from a stored canonical solution.
- [ ] When Pencil is off and a value is committed, clear notes in the selected cell.
- [ ] For a valid entry, remove the matching candidate from peer notes in the same row, column or box.
- [ ] For an invalid entry, keep that digit in peer-cell notes.
- [ ] Set mistake limit to five by default; allow disabling it in Settings.
- [ ] At five mistakes with the limit enabled, end the attempt and offer Restart (same puzzle reset) or Home.
- [ ] Start each puzzle at 200 points; subtract 10 for each invalid-entry mistake, with a floor of 50.
- [ ] Do not reduce score for elapsed time.
- [ ] Display elapsed time and pause it while the app is backgrounded.

**Exit criteria**

- [ ] Valid/invalid entry feedback follows the design document exactly.
- [ ] Mistake-limit enabled and disabled flows work without losing the active record.
- [ ] Timer and score remain consistent through background/foreground transitions.

**Phase complete:** [ ]

## Phase 7 — Hints, Auto Complete, undo and win/loss flows

**Status:** Not started  
**Depends on:** Phases 3 and 6

- [ ] Implement unlimited Undo, one action at a time, for moves, mistakes and Smart Hints.
- [ ] Do not refund a hint when its move is undone.
- [ ] Disable Undo while Auto Complete is running.
- [ ] Implement Smart Hint: reveal a digit from a compatible valid completion and explain why it works.
- [ ] Award one hint per three total wins, counting Auto Completed wins.
- [ ] Cap hint earning at ten per local calendar day; allow carryover up to a balance of 25.
- [ ] Allow spending existing hints after the daily earn limit is reached.
- [ ] Make Auto Complete available at 95% or more correct editable cells; fill the remaining cells from a compatible valid completion and end as a win.
- [ ] Count Auto Completed wins toward completion stats, milestones, streaks and hint earning.
- [ ] Define Perfect Win as no mistakes and no Smart Hints; apply it to Auto Complete wins when eligible.
- [ ] Disqualify Smart Hint users from Perfect Win and hint-free achievements.
- [ ] Open the congrats page for every win.
- [ ] Show an achievement animation only when a new achievement is earned.
- [ ] Implement loss actions: Restart same puzzle from scratch or return Home.

**Exit criteria**

- [ ] Hint inventory, Auto Complete and undo behavior match all specified limits and edge cases.
- [ ] Legal completion wins even when the solution differs from the stored canonical solution.
- [ ] Win and loss states are distinct and update records exactly once.

**Phase complete:** [ ]

## Phase 8 — Local persistence, Profile, stats and achievements

**Status:** Not started  
**Depends on:** Phases 1, 4, 6 and 7

- [ ] Persist active puzzle, entries, notes, selected settings, hint balance, achievements, stats and results locally.
- [ ] Restore the unfinished game and its state after backgrounding/relaunch.
- [ ] Keep records indefinitely until reset or app data removal.
- [ ] Add Reset Progress with confirmation; clear progress-related local data.
- [ ] Track per-difficulty games started/completed, wins, Perfect Wins, best/average time, best score, mistake-free wins, hint-free wins and best win streak.
- [ ] Persist the current level and wins completed within that level separately for each difficulty mode.
- [ ] Show wins only in Profile’s results history while retaining failed attempts locally.
- [ ] Save failed attempts locally, but exclude losses from Profile results history.
- [ ] Add global milestones: first value/cell, first completed row, first completed box and first puzzle win.
- [ ] Add difficulty-specific completion, time, mistake-free, hint-free and consecutive-win achievements.
- [ ] Implement win-streak milestones at 3, 5, 10, 20 and each 10 wins thereafter.
- [ ] Add Personal/Profile statistics and results-history views.
- [ ] Persist theme, number size and input-mode preferences locally.

**Exit criteria**

- [ ] A saved game resumes without losing moves, notes, timer, mistakes, score or hints.
- [ ] Stats and achievements reconcile with completed and failed attempts.
- [ ] Reset Progress requires confirmation and clears only intended local progress.

**Phase complete:** [ ]

## Phase 9 — Settings, help and visual polish

**Status:** Not started  
**Depends on:** Phases 1–8

- [ ] Build Settings controls for theme, board number size and mistake-limit enablement.
- [ ] Provide access to How to Play without requiring a tutorial before play.
- [ ] Polish the congrats page and conditional achievement animation.
- [ ] Add clear empty, confirmation, restart and no-hint-available states.
- [ ] Verify visual distinction for clues, user values and invalid entries across themes.
- [ ] Respect the 7+ age guidance in user-facing content.

**Exit criteria**

- [ ] All current-scope settings persist and affect the game.
- [ ] Help is reachable from the app, and play can begin without completing a tutorial.
- [ ] Core screens have consistent, readable visual hierarchy.

**Phase complete:** [ ]

## Phase 10 — Error monitoring, review and release verification

**Status:** Not started  
**Depends on:** Phases 1–9

- [ ] Integrate Sentry using setup supported by this project’s Expo SDK version.
- [ ] Limit telemetry to error diagnostics; do not send puzzle contents or player-entered values.
- [ ] Ensure Sentry reporting is best-effort and core gameplay works with no network.
- [ ] Verify an error event is captured in the intended release environment.
- [ ] Use CodeRabbit for automated code review of implementation changes/pull requests.
- [ ] Resolve actionable CodeRabbit findings or document accepted exceptions.
- [ ] Run required lint and typecheck commands and record actual results.
- [ ] Verify all six difficulties launch offline puzzles.
- [ ] Verify phone portrait and tablet portrait/landscape layouts.
- [ ] Confirm no deferred feature was added.

**Exit criteria**

- [ ] Offline gameplay, persistence and error handling meet the completion checklist in the design document.
- [ ] CodeRabbit review and required repository checks are complete and reported truthfully.

**Phase complete:** [ ]

---

## Deferred backlog — not part of current release

These items are listed for future planning only. Do not implement them as part of the phases above unless scope is updated.

- [ ] Full results/rewards experience: detailed performance, technique unlocks, weekly best, progress bonuses and coin/rank rewards.
- [ ] Home featured carousel, resource counters, event cards and promotional modules.
- [ ] Daily challenges and unique daily trophies.
- [ ] Explore destination and alternate modes such as Ice Sudoku and Killer Sudoku.
- [ ] Battle destination, invitations and multiplayer.
- [ ] Seasonal events and medals.
- [ ] Daily check-in, daily-play streaks, tournament ranking and global rank.
- [ ] Currency, progress bonuses, weekly-best features and technique proficiency.
- [ ] Strategy lesson catalog with technique explanations, illustrated examples and proficiency progress.
- [ ] Additional settings: audio, vibration, notifications, dark mode, timer/remaining-number visibility, highlight options, score/tournament display and gameplay/celebration animations.
- [ ] Premium entry/purchases.
- [ ] Ads, ad SDK, consent and audience configuration.
- [ ] Google cloud save and other cross-device sync.

## Phase status summary

| Phase | Name | Status |
|---|---|---|
| 0 | Project review and implementation readiness | Not started |
| 1 | App shell, routes and navigation | Not started |
| 2 | UI/UX design generation | Not started |
| 3 | Sudoku engine (domain logic) | Not started |
| 4 | Generate and bundle the puzzle catalog | Not started |
| 5 | Game UI and number-entry modes | Not started |
| 6 | Validation, notes, mistakes, score and time | Not started |
| 7 | Hints, Auto Complete, undo and win/loss flows | Not started |
| 8 | Local persistence, Profile, stats and achievements | Not started |
| 9 | Settings, help and visual polish | Not started |
| 10 | Error monitoring, review and release verification | Not started |
