# Classic Sudoku — Product and Game Architecture

**Status:** Version 1 requirements baseline and source of truth
**Implementation plan:** [`plan.md`](./plan.md)
**Product:** Offline-first Sudoku for iOS and Android  
**Platforms:** Phones (portrait), tablets (portrait and landscape)

## 1. Purpose

This document defines the Version 1 product behavior, Sudoku rules, game-board experience, local data, dependencies, and implementation boundaries. It is the source of truth for requirements. Track implementation work in [`plan.md`](./plan.md).

### Requirement language

- **Must** denotes a current-scope requirement.
- **Deferred** denotes an explicitly excluded feature for this release.
- **Open decision** denotes a source requirement that needs a product or architecture decision before the dependent implementation can be considered complete.

## 2. Product scope

### 2.1 In scope

- The app must work on iOS and Android phones and tablets.
- Age guidance is 7+ for now. Review store-specific labels and ad-audience requirements if advertising is added in a later scope.
- Six named difficulty modes: Beginner, Easy, Medium, Hard, Expert, and Extreme.
- A bundled, offline puzzle catalog; its allocation is defined in Section 3.5.2.
- Player-facing scope is grouped into the four page requirements in Section 3.
- A short congratulatory sound effect on puzzle wins, with a player setting to turn sound effects on or off.
- Optional Sentry error/crash reporting. Telemetry must be best-effort, limited to diagnostics, and must not include puzzle contents or player-entered values.

### 2.2 Out of scope

Do not add ads or an ad SDK, ad placeholders or consent/configuration, premium purchases, currency or rank rewards, online gameplay dependencies, user accounts, backend services, or cross-device sync.

**Planned for the next version:** Daily Challenges, Tournaments, and Daily Streak. These features are not part of the current release.

## 3. High-level page requirements for planning

This is the Version 1 plan-level feature inventory: four page requirements—Home, Gameplay, Profile, and Settings—and two shared system requirements—Sudoku Engine/Puzzle Generator and Rewards/Achievements. Detailed rules are cross-referenced below.

### 3.1 Home Page Requirements

#### 3.1.1 Primary navigation

- The primary tabs are Home, Explore, and Personal/Profile.
- Show Explore as disabled. It has no active route or implemented content in this release.

#### 3.1.2 Home actions and content

- Show **Continue** when an active puzzle exists; it restores that puzzle.
- Show **New Game** to start a new attempt.
- If a puzzle is in progress, require confirmation before replacing it with a new game.
- Before gameplay, allow the player to choose one of the six difficulty modes.
- When a mode is selected, pick the next puzzle in that mode's current level; if no puzzle has been started in that level, pick its first puzzle in that level.
- Show a greeting message with an inspirational quote directly below it.
- Show a **Weekly Play** summary with the total wins across all difficulty modes for the current week and the best completion time across those wins.
- Show the Weekly Play card only when at least one win exists in the current week.

### 3.2 Gameplay Page Requirements

#### 3.2.1 Page header and status

- Show the game title with the selected difficulty alongside it, plus a theme control, route back to Home, and Settings entry point.
- Show timer, score, mistake count, and filled-cell progress.

#### 3.2.2 Gameplay, controls, and outcomes

- Render a responsive square 9×9 grid with visually clear 3×3 boundaries.
- Show notes in smaller text than entered values.
- Keep digits 1–9 visible on the keypad. Disable a digit once all nine correct occurrences are placed.
- Show below each digit how many more correct occurrences the player needs to place. Count clues and valid player entries as placed; invalid entries do not reduce the count.
- Place a Cell First / Number First input-mode toggle below the board.
- Provide Pencil, Fast Pencil, Erase, Undo, Smart Hint, and Auto Complete controls. Control behavior and availability follow Section 4.
- Support multiple themes and adjustable number size.
- A win opens the congrats page, shows a celebration animation, and plays a short congratulatory sound when sound effects are enabled and system audio policy allows it. Display any newly earned achievements and other in-scope rewards when applicable, then return the player to Home.
- Reaching the enabled mistake limit ends the attempt and offers **Restart** or **Home**.
- Restart behavior follows Sections 4.2 and 4.7. Failed-attempt storage and history visibility follow Sections 4.10 and 6.

### 3.3 Profile Page Requirements

#### 3.3.1 Profile destinations

- Provide access to Stats, achievements, and results history.
- Provide a Settings entry point.

#### 3.3.2 Stats, achievements, and results

- Show statistics and achievements defined in Section 4.10.
- Results history lists wins only. Failed attempts remain local but are not shown in this history.

### 3.4 Settings Page Requirements

#### 3.4.1 Gameplay and appearance settings

- Provide a control to enable or disable the mistake limit, as specified in Section 4.7.
- Provide a sound-effects on/off control; sound effects are on by default.
- Allow theme selection and board-number size adjustment.
- Make Settings reachable from both the Gameplay page and Profile.

#### 3.4.2 Progress reset

- Provide Reset Progress and require confirmation before clearing progress-related local data, as specified in Section 6.

### 3.5 Sudoku Engine and Puzzle Generator Requirements

#### 3.5.1 Sudoku engine

- Implement Sudoku validation, candidate calculation, compatible-solution reasoning, win detection, and game-session rules independently from the page UI, as detailed in Section 4.

#### 3.5.2 Separate puzzle-generator app

- Provide a separate app, distinct from the mobile game, that generates 1,500 solvable Sudoku puzzles for each of the six difficulty modes (9,000 puzzles total).
- Validate and pre-rate the puzzles for their assigned difficulty mode.
- For each mode, group its 1,500 puzzles into 75 sequential level batches, with 20 distinct puzzles in each batch.
- Set Level 1's batch to the entry difficulty for its selected mode, then increase puzzle difficulty progressively across that mode's batches without changing its mode.
- Export the validated, rated, and batched puzzle data in a format the mobile game can bundle for offline play.

### 3.6 Rewards and Achievements Requirements

- Track achievements and statistics according to Section 4.10 and display them in Profile.
- On a win, show the celebration animation and any newly earned achievement or other in-scope reward on the congrats page, as specified in Section 3.2.2.
- Currency and rank rewards are excluded from the current release.

### 3.7 Reusable UI component inventory

Build shared components from semantic theme tokens so they work across all supported themes, phone/tablet layouts, and light/dark or color variations defined by the selected theme. Components expose only the states and behavior relevant to their role.

| Component group | Components | Reusable states / behavior |
| --- | --- | --- |
| Typography | Screen title, section title, subtitle, body text, caption, value label | Semantic text styles, theme colors, adjustable board-number size where applicable |
| Surfaces | Card, stat card, achievement/reward card | Default, emphasized, empty, earned |
| Actions | Button, icon button, game control, toggle/switch | Primary/secondary, pressed, selected, disabled, loading where needed |
| Navigation | Tab item, segmented control | Active, inactive, disabled; Cell First / Number First selection |
| Feedback | Dialog, confirmation sheet, feedback banner, progress indicator | Confirmation, error, hint, win/loss, progress states |
| Sudoku board | Sudoku grid, board cell, digit keypad, digit key | Clue/value/note, selected, peer, matching digit, invalid, disabled and remaining count |
| Game status | Timer, score, mistake count, filled-cell progress | Current value and progress updates |
| Results | Result-history row, achievement item, congrats summary | Win record, newly earned state, applicable reward |

Use React Native `StyleSheet` with shared typed theme tokens for visual styling. Use the animation dependency in Section 7 for interaction motion and the win celebration. Keep game state and Sudoku rules outside these presentation components.

## 4. Game rules and domain requirements

This section defines behavior independently from the presentation of the board. Sudoku validation, progression, scoring, hints, and outcome decisions belong to game/domain logic and must not depend on rendered UI state.

### 4.1 Board validity and solutions

- A puzzle is a 9×9 grid. Digits 1–9 cannot repeat in a row, column, or 3×3 box.
- Multiple valid solutions are allowed. Any completely filled board that obeys Sudoku rules is a win, including a valid solution different from the puzzle's stored canonical solution.
- Puzzle selection must avoid repeats within a mode's pool until that pool is exhausted. On exhaustion, reshuffle and reuse from the pool.


### 4.2 Difficulty modes and level progression

- Each mode has its own level sequence, beginning at Level 1. The level batch structure is defined by the puzzle-generator requirements in Section 3.5.2.
- The player works through the current level's batch; completing all 20 puzzles as wins advances that mode to the next level and presents its next batch.
- Continue restores the assigned active puzzle. Restart after a loss replays that same assigned puzzle from the beginning.
- Only a win completes a batch slot. A lost or abandoned attempt leaves the slot incomplete and does not advance the level.
- Keep per-mode level progress independent.

### 4.3 Board input and entry validation

- **Cell First** is the default. Select an editable cell, empty or filled, then select a keypad digit to enter it.
- **Number First:** select a keypad digit, then tap an empty cell to enter it. With no keypad digit selected, tapping an empty cell selects it.
- Selecting an empty cell highlights its row, column, and 3×3 box. Do not apply this peer highlight to a selected filled cell.
- Selecting a filled cell containing a valid digit highlights every matching digit on the board, including matches outside the selected row and column.
- Show a valid entered digit in the normal text color. Show an incorrect or duplicate entry in an error/warning color and animate matching conflicting digits in its row, column, or 3×3 box when present. For a cell-only invalid entry, animate the entered cell.
- An entered value is invalid if it duplicates a value in the same row, column, or 3×3 box, or if it cannot appear in that cell in any valid completion compatible with the current board.
- A value with no duplicate that is allowed by at least one compatible valid completion is valid, even when it differs from the stored canonical solution.
- Invalid values count as mistakes. Score effects are specified in Section 5; mistake-limit effects are specified in Section 4.7.

### 4.4 Pencil notes and candidate behavior

- Pencil notes are not validated. With Pencil active, choose a keypad digit and tap cells to add or remove that digit as a note.
- Fast Pencil fills possible candidate notes in every empty cell using smaller text. It skips cells that already contain a value.
- When Pencil is turned off and a value is committed, clear notes from the selected cell.
- After a valid entry, remove that digit from notes in peer cells in the same row, column, or box. After an invalid entry, retain the digit in peer notes.

### 4.5 Erase

- Erase clears the selected editable cell and its notes.

### 4.6 Undo

- Undo is unlimited and reverses one action at a time, including mistakes and Smart Hints.
- Undoing a Smart Hint does not refund the spent hint.
- Disable Undo while Auto Complete is running.

### 4.7 Mistake limit, timer, and progress values

- The mistake limit is enabled by default at five mistakes. Settings can disable it.
- With the limit enabled, reaching the limit ends the attempt. Restart replays the same puzzle from scratch; Home exits the attempt.
- The timer pauses while the app is backgrounded.
- Board progress is the count of player-filled editable cells divided by the total editable cells, from `0/N` to `N/N`. It counts filled cells, not correct cells.
- Auto Complete eligibility uses a separate correctness check; displayed fill progress must not be treated as proof of correctness.

### 4.8 Smart Hint and hint inventory

- Smart Hint reveals a digit from a valid completion compatible with current entries and explains why the choice works.
- Earn one hint per three total wins. Auto Complete wins count toward earning.
- Earn at most ten hints per local calendar day. Unused hints carry forward, with a maximum balance of 25.
- Reaching the daily earning cap does not prevent spending hints already held.
- Using a Smart Hint disqualifies the attempt from Perfect Win and hint-free achievements.

### 4.9 Auto Complete and wins

- Auto Complete becomes available when at least 95% of editable cells contain correct values.
- It fills all remaining cells using a compatible valid completion and ends the puzzle as a win.
- Auto Complete wins count toward completion stats, milestones, win streaks, and hint earning.
- A Perfect Win has no mistakes and uses no Smart Hints. Auto Complete may still qualify if both conditions hold.

### 4.10 Stats, history, and achievements

- Track per difficulty: games started, games completed, wins, Perfect Wins, best time, average time, best score, mistake-free wins, hint-free wins, and best win streak.
- Profile's results history contains wins only. Keep failed-attempt records locally but do not show them in this history.
- Include global milestones for the first cell/value entered, first row completed, first box completed, and first puzzle won.
- Include difficulty-specific achievements for wins/completions, best times, mistake-free solves, hint-free solves, and consecutive wins.
- Win-streak achievement milestones are 3, 5, 10, and 20 wins, then every 10 wins thereafter, without a maximum.
- Do not award currency or rank rewards.

## 5. Scores

Determine the starting score from the selected difficulty and the number of empty cells in the puzzle.

| Difficulty | Base score |
| --- | ---: |
| Beginner | 100 |
| Easy | 200 |
| Medium | 300 |
| Hard | 400 |
| Expert | 500 |
| Extreme | 600 |

**Starting score = Base score + (Empty cells × 5).** Empty cells are the editable blanks in the puzzle before the player enters any values.

| Difficulty | Empty cells | Starting score |
| --- | ---: | ---: |
| Beginner | 25 | 225 |
| Easy | 30 | 350 |
| Medium | 35 | 475 |
| Hard | 40 | 600 |
| Expert | 45 | 725 |
| Extreme | 50 | 850 |

For example, a Hard puzzle with 40 empty cells starts at `400 + (40 × 5) = 600` points.

- Subtract 10 points for each invalid-entry mistake, with a minimum score of 50.
- Elapsed time does not reduce score.

## 6. Local data and privacy requirements

- The device is the source of truth. Save and restore the active puzzle, settings, hint balance, achievements, stats, and results locally.
- Keep records indefinitely unless the player resets progress or removes app data.
- Reset Progress clears progress-related local data only after confirmation.
- Persist the sound-effects setting locally and apply it to the congratulatory sound on wins.
- Uninstalling may erase local data. Do not add accounts, a backend, or cross-device sync.
- Save failed attempts locally, even though they are not included in the visible results history.
- Do not include puzzle contents or player-entered values in Sentry telemetry. Error reporting is optional and must not block play or require connectivity.
- The source explicitly says not to add screen-reader support. This is retained as a product constraint here, but requires explicit review before release because it excludes a core mobile accessibility capability. Other accessibility behavior (for example, contrast, scalable text, and touch target sizing) is not specified in the source.

## 7. Stack and development tooling

The following table distinguishes the declared project stack from requirements that are planned but not yet installed or selected. Recheck package versions before implementation; the Expo SDK and compatible package versions can change.

| Area | Baseline / plan | Current repository evidence |
| --- | --- | --- |
| Mobile framework | Expo SDK with React Native; iOS and Android targets. | `package.json` declares `expo ~58.1.2`, `react-native 0.88.2`, and `expo-status-bar ~58.0.6`. |
| UI runtime | React Native with React. | `package.json` declares `react 19.3.0`. |
| Language | TypeScript for app, UI, and domain code. | `typescript ~6.0.3` and `@types/react` are declared; `tsconfig.json` exists. |
| Navigation | Expo Router with its Expo SDK-compatible peers: `expo-router`, `react-native-safe-area-context`, `react-native-screens`, `expo-linking`, `expo-constants`, and `expo-status-bar`. Install with `npx expo install`. | `expo-status-bar` is declared; the other packages are not currently listed in `package.json`. |
| Styling and themes | React Native `StyleSheet` plus shared typed semantic theme tokens. No external styling library is planned. | `StyleSheet` is built into React Native; no theme library is selected or needed. |
| Animation | `react-native-reanimated` and its `react-native-worklets` dependency for board feedback, transitions, and win/reward celebration. Install with `npx expo install react-native-reanimated react-native-worklets`. | Neither package is currently declared. Expo SDK 58 docs recommend Reanimated `4.7.1`; verify SDK compatibility during installation. |
| Sound effects | `expo-audio` for the local congratulatory win sound. Install with `npx expo install expo-audio`. | `expo-audio` is not currently declared. Expo SDK 58 docs recommend `~58.0.12`; verify during installation. |
| Linting | ESLint with Expo's config; run `npx expo lint` and `npx tsc --noEmit` before implementation is considered complete. | `eslint ^9.0.0` and `eslint-config-expo ~58.0.4` are declared. `package.json` currently has no lint script. |
| Formatting | **Recommended:** adopt Prettier with a shared config and format/check scripts. | Prettier is not currently declared or configured. This is a tooling recommendation, not a runtime dependency or product requirement. |
| Package manager | npm / `npx` unless the repository adopts Bun. | `package-lock.json` exists; no Bun lockfile was found. |
| Local persistence | `expo-sqlite` for active saves, settings, achievements, stats, win history, and per-mode puzzle progress. Keep the generated puzzle catalog as a bundled offline data asset. Install with `npx expo install expo-sqlite`. | No persistence library is currently declared. Expo SDK 58 docs recommend `~58.0.18`. |
| Client state | Zustand for in-memory shared game/session state, with narrow selectors. SQLite remains the durable source of truth; do not duplicate persistent ownership in a Zustand persistence adapter. Install with `npm install zustand`. | Zustand is not currently declared. Use a stable version compatible with the installed React version. |
| Sudoku rules and puzzle generation | Implement the engine and generator as project-owned TypeScript modules; do not add a third-party Sudoku rules package. | No Sudoku engine package is declared or planned. |
| Error diagnostics | Sentry for error/crash diagnostics only, best-effort and privacy-limited. | No Sentry package is currently declared. Select the SDK/integration supported by the verified Expo version. |
| Builds and distribution | Use EAS Build/Submit/Update for cloud builds, signing, submission, and OTA updates where applicable. | EAS project/profile configuration was not established by this requirements review. |
| Automated tests | Use Jest 30 with `jest-expo` for unit tests and React Native Testing Library 14 or later for component tests. Use Maestro for critical device flows if E2E coverage is implemented. | Test packages are not currently declared. Expo SDK 58 requires Jest 30 for `jest-expo`; install versions compatible with SDK 58. |

Use the Expo version declared in `package.json` to consult matching Expo documentation before adding packages or using Expo, EAS, or React Native APIs. Prefer Expo-compatible modules, install them through `npx expo install`, and use config plugins for native configuration in a Continuous Native Generation project. Planned runtime dependencies for this release are Expo Router, Expo SQLite, Zustand, Reanimated with Worklets, and Expo Audio in addition to the existing Expo/React Native stack. Use React Native `StyleSheet` for styling; game rules and puzzle generation remain project-owned TypeScript. Install non-Expo packages with the project package manager and verify peer compatibility before adding them.
