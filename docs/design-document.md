# Classic Sudoku — Product and Game Architecture

**Status:** Version 1 requirements baseline and source of truth
**Design system & stack:** [`design-system.md`](./design-system.md)  
**Implementation plan:** [`plan.md`](./plan.md)
**Product:** Offline-first Sudoku for iOS and Android  
**Platforms:** Phones (portrait), tablets (portrait and landscape)

## 1. Purpose

This document defines the Version 1 product behavior, Sudoku rules, game-board experience, local data, and implementation boundaries. It is the source of truth for product requirements. Track implementation work in [`plan.md`](./plan.md) and UI/stack specifications in [`design-system.md`](./design-system.md).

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
- A short congratulatory sound effect on puzzle wins, with a player setting to turn sound effects on or off *(moved to TODO in [`plan.md`](./plan.md))*.
- Optional Sentry error/crash reporting. Telemetry must be best-effort, limited to diagnostics, and must not include puzzle contents or player-entered values.

### 2.2 Out of scope

Do not add ads or an ad SDK, ad placeholders or consent/configuration, premium purchases, currency or rank rewards, online gameplay dependencies, user accounts, backend services, or cross-device sync.

**Planned for the next version:** Daily Challenges and Tournaments. These features are not part of the current release.

## 3. High-level page requirements for planning

This is the Version 1 plan-level feature inventory: four page requirements—Home, Gameplay, Profile, and Settings—and one shared system requirement—Sudoku Engine/Puzzle Generator. Detailed rules are cross-referenced below.

### 3.1 Home Page Requirements

#### 3.1.1 Primary navigation

- The primary tabs are Home, Explore, and Personal/Profile.
- Show Explore as disabled. It has no active route or implemented content in this release.

#### 3.1.2 Home actions and content

- When an active puzzle exists, show a **Continue** card with its difficulty mode, current level, and filled/remaining editable-cell counts in the first column, and a theme-gradient Lucide **Resume** button in the second column. Resume restores the active puzzle.
- Show **Start a New Game** as a section heading followed by six compact difficulty cards in a two-column grid. In each card, show the centered theme-colored Lucide mode icon on the left alongside the difficulty name and theme-colored level badge stacked on the right. Every mode starts at **Lv 1**. Highlight the active puzzle's difficulty; when there is no active puzzle, highlight the initial difficulty mode. Keep each touch target at least 48 points high. The level is informational only; it does not gate a mode or change puzzle-pool selection.
- If a puzzle is in progress, require confirmation before replacing it with a new game.
- Before gameplay, allow the player to choose one of the six difficulty modes.
- When a mode is selected, pick the next unused puzzle from that mode's shuffled pool. Do not gate puzzle selection on level or require a set number of wins before offering another puzzle.
- Show a greeting message with an inspirational quote directly below it, and provide a Settings icon entry point at the top right.

### 3.2 Gameplay Page Requirements

#### 3.2.1 Page header and status

- Show the selected difficulty and current level in the header, with a left-arrow back action to Home and a Settings icon entry point.
- Directly above the Sudoku board, show mistakes on the left, score in the middle, and the timer paired with a pause/resume toggle at the end *(remaining/total editable-cell count display is deferred to TODO in [`plan.md`](./plan.md))*. When paused, hide the Sudoku board behind a `Game Paused` overlay with a `Resume` action and disable board, control, and keypad actions until resumed.

#### 3.2.2 Gameplay, controls, and outcomes

- Render a responsive square 9×9 grid with visually clear 3×3 boundaries, paired directly beneath the status bar inside the centered play area above the bottom-anchored controls.
- Show notes in smaller text than entered values.
- Directly below the board, provide Undo, Erase, Pencil, Auto Notes, and Smart Hint as a single horizontal row of circular icon buttons with text labels underneath. Control behavior and availability follow Section 4.
- Above the keypad, show a `Remaining` label on the left and a compact Cell First / Digit First pill toggle on the right, with Cell First selected by default.
- Keep digits 1–9 visible in a single horizontal row on the keypad. Disable a digit once all nine correct occurrences are placed.
- Show below each digit how many more correct occurrences the player needs to place. Count clues and valid player entries as placed; invalid entries do not reduce the count.
- Support multiple themes. Keep interactive controls at least 48 points high where layout permits, keep text scalable, and distinguish selected/invalid overlap with more than color alone.
- A win opens the congrats page, displays the completed puzzle's difficulty/level badge, Time, Score, Accuracy, Mistakes, and Hints Used without page animation, and plays a short congratulatory sound when sound effects are enabled and system audio policy allows it *(congratulatory sound and `expo-audio` playback moved to TODO in [`plan.md`](./plan.md))*. Provide a **Next Puzzle** primary action to immediately start the next unused puzzle in the same difficulty mode alongside the primary bottom tab navigation (`Home`, disabled `Explore`, and `Personal`).
- Reaching the enabled mistake limit ends the attempt and displays a Game Over popup over the game board showing Current Progress, an encouraging message, and **Restart**, **New Game**, and **Back to Home** actions.
- Restart behavior follows Sections 4.2 and 4.7. Attempts that end in a loss or abandonment are not stored.

### 3.3 Profile Page Requirements

#### 3.3.1 Profile destinations

- Provide access to Stats.
- Provide a Settings entry point.

#### 3.3.2 Stats

- Show the statistics defined in Section 4.10.

### 3.4 Settings Page Requirements

#### 3.4.1 Gameplay and appearance settings

- Provide a control to enable or disable the mistake limit, as specified in Section 4.7.
- Provide a sound-effects on/off control; sound effects are on by default.
- Provide an input-mode control (`Cell First` or `Digit First`); `Cell First` is selected by default and stays synchronized with the gameplay toggle.
- Allow theme selection.
- Make Settings reachable from Home, Gameplay, and Profile.

### 3.5 Sudoku Engine and Puzzle Generator Requirements

#### 3.5.1 Sudoku engine

- The UI-independent Sudoku engine must support 4×4, 6×6, 8×8, and 9×9 boards using the box dimensions in Section 4.1. Version 1 gameplay and its bundled catalog use 9×9 only.
- Implement board validation, candidate calculation, compatible-solution reasoning, and valid-board win detection in the Sudoku engine, independently from the page UI.
- Implement game-session transitions and per-mode progression in separate UI-independent domain logic, as detailed in Section 4.11.

#### 3.5.2 Separate puzzle-generator app

- Provide a separate app, distinct from the mobile game, that generates 1,500 solvable Sudoku puzzles for each of the six difficulty modes (9,000 puzzles total).
- Validate and pre-rate the puzzles for their assigned difficulty mode.
- Keep each mode's 1,500 puzzles as one pool. Rate each puzzle for its assigned mode and include a suitable range of ratings within that mode; do not divide a mode's pool into levels or sequential batches.
- Record the solving techniques applied by the puzzle-rating solver and the hardest technique used for each puzzle; technique tags describe the rated solve path and do not restrict other valid solve paths.
- Export the validated, rated, technique-tagged puzzle data in a format the mobile game can bundle for offline play.

#### 3.5.3 Puzzle technique tags

Use canonical technique IDs for puzzle metadata, with player-friendly descriptions:

- **Full House (last missing value):** a row, column, or box has one empty cell.
- **Naked Single:** one candidate remains in a cell.
- **Hidden Single:** a digit has only one possible cell in a row, column, or box.
- **Hidden Pair:** two digits can occupy only the same two cells within a unit.
- **Naked Pair:** two cells in a unit contain the same two candidates and no others.
- **Naked Triple:** three cells in a unit contain only three candidate digits between them; those digits can be removed from other cells in the unit.
- **Hidden Triple:** three digits occur as candidates only in the same three cells of a unit; other candidates can be removed from those cells.
- **Pointing (box to line):** a candidate in a box is confined to one row or column, so it can be removed from the rest of that line.
- **Claiming (line to box):** a candidate in a row or column is confined to one box, so it can be removed from the rest of that box.
- **X-Wing:** for one digit, two rows (or columns) each have candidates in the same two columns (or rows); remove that digit from other cells in those columns (or rows).
- **Swordfish:** for one digit, three rows (or columns) confine its candidates to the same three columns (or rows); remove it from other cells in those columns (or rows).
- **XY-Wing:** a two-candidate pivot sees two wings with candidate pairs XY, XZ, and YZ; remove Z from cells that see both wings.

“Applying a naked pair” and “discovering a naked pair” refer to the same technique; use one canonical Naked Pair tag. Pointing and claiming are the two directions of locked candidates.

### 3.6 Design system and themes

Version 1 supports four visual themes across all in-scope screens and outcome states: **Default** (light gray and blue), **Midnight** (deep navy and cyan), **Warm Cream** (`warm-cream`, warm cream and amber-orange), and **Sage** (pale sage and forest green). Use [`docs/layout/`](./layout/README.md) as visual inspiration; this document takes precedence where reference content conflicts with Version 1 requirements.

Detailed semantic color tokens, typography and spacing scales, reusable UI component inventory/contracts, and stack/tooling notes live in [`design-system.md`](./design-system.md), with remaining open UI/TODO work tracked in [`plan.md`](./plan.md). Keep the Explore navigation item visible but disabled.

## 4. Game rules and domain requirements

This section defines gameplay behavior independently from the presentation of the board. Sudoku rules and game-session decisions must not depend on rendered UI state. The implementation responsibilities are defined in Section 4.11.

### 4.1 Board validity and solutions

- The Version 1 game board and bundled puzzle catalog use a 9×9 grid. The UI-independent Sudoku engine must also support 4×4, 6×6, and 8×8 grids.
- A grid of size N uses digits 1–N, with no repeats in a row, column, or box. Use 2×2 boxes for 4×4, 2×3 boxes for 6×6, 2×4 boxes for 8×8, and 3×3 boxes for 9×9. Represent grid size and box dimensions as puzzle/domain data so engine rules do not hardcode 9×9 dimensions.
- Multiple valid solutions are allowed. Any completely filled board that obeys Sudoku rules is a win, including a valid solution different from the puzzle's stored canonical solution.
- Puzzle selection must avoid repeats within a mode's pool until that pool is exhausted. On exhaustion, reshuffle and reuse from the pool.


### 4.2 Difficulty modes and puzzle rotation

- Keep the six difficulty modes as the player's way to choose a comfortable challenge. Do not use levels or fixed win thresholds to gate mode access or puzzle selection. The active puzzle's current level is display information on the Home Continue card; it does not alter pool rotation.
- Maintain a separate shuffled puzzle pool for each mode. Assign the next unused puzzle from the selected mode; avoid repeats until that mode's pool is exhausted, then reshuffle and start a new cycle.
- Mark a puzzle as used when it is assigned so abandoning it does not cause the same puzzle to appear immediately again. Resume restores the active puzzle. Restart after a loss replays that same puzzle from the beginning.
- Keep the selected mode fixed for the puzzle. Variation in puzzle ratings may provide variety within that mode, but the app does not present that variation as a sequence the player must climb.
- Use the existing Games Won stat to show progress. A win increments the selected mode's win count; a loss or abandonment does not. Do not keep a win-by-win history.

### 4.3 Board input and entry validation

- **Cell First** is the default (configurable in Settings or via the gameplay toggle). Select an empty editable cell, then select a keypad digit to enter it; clues and valid player entries cannot be overwritten directly (erase or undo first), and after entering a digit or toggling a pencil note in Cell First, no keypad digit remains highlighted/selected. Tapping a keypad digit with no cell or a clue selected shows a `"Select an empty cell first"` tooltip without selecting a keypad digit; tapping a keypad digit while a valid player entry is selected is ignored silently without showing a tooltip.
- **Digit First:** when Pencil is off, select a keypad digit, then tap an empty cell to enter it. With no keypad digit selected, tapping an empty cell selects it. Tapping a cell that contains a valid digit (clue or valid entry) does not overwrite it; instead it selects that cell and updates the selected keypad digit to that digit when placements remain for it (otherwise clears keypad selection). Tapping a keypad digit highlights all valid cells matching that digit without setting a selected cell.
- Tapping a cell that contains an invalid entry (in either Cell First or Digit First) removes the invalid value and selects that cell without refunding the mistake or score penalty.
- Selecting an empty cell highlights its row, column, and 3×3 box. Do not apply this peer highlight to a selected filled cell.
- Selecting a filled cell containing a valid digit highlights every matching digit on the board, including matches outside the selected row and column.
- Show givens in the primary text color and valid entered digits in the theme accent color. Show an incorrect or duplicate entry in an error/warning color and animate matching conflicting digits in its row, column, or 3×3 box when present. For a cell-only invalid entry, animate the entered cell.
- An entered value is invalid if it duplicates a value in the same row, column, or 3×3 box, or if it cannot appear in that cell in any valid completion compatible with the current board.
- A value with no duplicate that is allowed by at least one compatible valid completion is valid, even when it differs from the stored canonical solution.
- Invalid values count as mistakes. Score effects are specified in Section 5; mistake-limit effects are specified in Section 4.7.

### 4.4 Pencil notes and candidate behavior

- Pencil notes are not validated. When Pencil is active (in either Cell First or Digit First), input uses Cell First selection: select an editable empty cell, then tap a keypad digit to add or remove that digit as a note without keeping the keypad digit selected. Tapping a keypad digit with no eligible empty/editable cell selected shows a `"Select an empty cell first"` tooltip without selecting a keypad digit.
- Auto Notes fills possible candidate notes in every empty cell using smaller text. It skips cells that already contain a value. Auto Notes is disabled when no candidate notes would change (or no empty cells remain) or while Auto Complete is running; Pencil is also disabled while Auto Complete is running.
- When Pencil is turned off and a value is committed, clear notes from the selected cell.
- After a valid entry, remove that digit from notes in peer cells in the same row, column, or box. After an invalid entry, retain the digit in peer notes.

### 4.5 Erase

- Erase clears the selected editable cell and its notes.
- In Digit First (when Pencil is off), if no erasable cell is selected and at least one editable cell has an invalid entry, Erase stays enabled and removes the value from an invalid cell.

### 4.6 Undo

- Undo keeps up to the last 10 actions and reverses one action at a time, including mistakes and Smart Hints.
- Undoing a Smart Hint does not refund the spent hint.
- Disable Undo while Auto Complete is running.

### 4.7 Mistake limit, timer, and progress values

- The mistake limit is enabled by default at five mistakes. Settings can disable it.
- With the limit enabled, reaching the limit ends the attempt. Restart replays the same puzzle from scratch; Home exits the attempt.
- The timer pauses while the app is backgrounded.
- Board progress tracks remaining editable cells over total editable cells, from `N/N` down to `0/N` (based on filled cells, not correctness).
- Auto Complete eligibility uses a separate correctness check; displayed fill progress must not be treated as proof of correctness.

### 4.8 Smart Hint and hint inventory

- Smart Hint reveals a digit from a valid completion compatible with current entries *(detailed technique explanations and the explanation banner placement are moved to TODO in [`plan.md`](./plan.md))*. If no editable empty or invalid cell is selected, Smart Hint automatically picks a solvable empty cell.
- Start with a default balance of 5 hints, and display the available hint count badge on the Smart Hint button.
- Earn one hint per three total wins. Auto Complete wins count toward earning.
- Earn at most ten hints per local calendar day. Unused hints carry forward, with a maximum balance of 25.
- Reaching the daily earning cap does not prevent spending hints already held.
- Using a Smart Hint disqualifies the attempt from a Perfect Win.

### 4.9 Auto Complete and wins

- Auto Complete becomes available when at least 95% of editable cells contain correct values.
- It fills all remaining cells using a compatible valid completion and ends the puzzle as a win.
- Auto Complete UI activation and running feedback are moved to TODO in [`plan.md`](./plan.md) (engine and session-domain support remain intact).
- Auto Complete wins count toward completion stats and hint earning.
- A Perfect Win has no mistakes and uses no Smart Hints. Auto Complete may still qualify if both conditions hold.

### 4.10 Stats

- Store these per-difficulty stats in `v1_game_status`: Games Won, Perfect Wins, and Best Time.
- Do not add other per-difficulty summary stats in Version 1.
- Do not keep win-by-win history or store lost and abandoned attempts. Update the per-mode stats when a game is won, then clear the active game.

### 4.11 Gameplay architecture responsibilities

- **Sudoku engine:** Keep board-rule operations UI-independent. It validates rows, columns, and boxes; calculates candidates; checks compatible completions; and determines whether a completed board is a valid win. It receives game data and returns results without rendering screens or updating React state.
- **Game-session domain:** Keep player-action transitions outside both the engine core and UI. It applies entries, mistakes, score changes, undo, hints, Auto Complete, and win/loss outcomes by calling the Sudoku engine where needed.
- **Progression domain:** Keep per-mode shuffled pool assignment and puzzle-cycle state outside the UI. Puzzle assignment avoids repeats until the selected mode's pool is exhausted; wins update existing per-mode stats. This logic reads and updates persisted progress through the data layer.
- **Domain types:** Define puzzles, grid size and box dimensions, player entries, notes, session state, difficulty modes, pool-selection state, and completion state in UI-independent domain modules. These are shared data types, not screen components or Sudoku algorithms.
- **UI:** Render the current domain state, collect player actions, and send those actions to the game-session domain. Screens and components do not decide validity, score, outcomes, or puzzle assignment.
- **Persistence:** Store the active session and durable per-mode progress. Do not store a history of completed, lost, or abandoned attempts in Version 1, as specified in Sections 4.10 and 6.

## 5. Scores

Determine the starting score from the selected difficulty and the number of empty cells in the puzzle.

| Difficulty | Base score | Streak window |
| --- | ---: | ---: |
| Beginner | 100 | 10 seconds |
| Easy | 200 | 10 seconds |
| Medium | 400 | 15 seconds |
| Hard | 650 | 25 seconds |
| Expert | 900 | 30 seconds |
| Extreme | 1200 | 30 seconds |

**Starting score = Base score + (Empty cells × 5).** Empty cells are the editable blanks in the puzzle before the player enters any values.

| Difficulty | Empty cells | Starting score |
| --- | ---: | ---: |
| Beginner | 25 | 225 |
| Easy | 30 | 350 |
| Medium | 35 | 575 |
| Hard | 40 | 850 |
| Expert | 45 | 1,125 |
| Extreme | 50 | 1,450 |

For example, a Hard puzzle with 40 empty cells starts at `650 + (40 × 5) = 850` points (and a 50-blank Hard puzzle starts at `650 + 250 = 900` points).

- Subtract 10 points for each invalid-entry mistake, with a minimum score of 50.
- Elapsed time does not reduce score.
- **Perfect Win bonus:** Completing a puzzle with 0 mistakes and 0 Smart Hints used (`mistakes === 0 && hintsUsed === 0`, including eligible Auto Complete wins) awards a fixed mode bonus added to the final score:

| Difficulty | Perfect Win bonus |
| --- | ---: |
| Beginner | +50 |
| Easy | +100 |
| Medium | +150 |
| Hard | +200 |
| Expert | +250 |
| Extreme | +300 |

### 5.1 Streak / Combo Bonus

Reward consecutive valid digit placements made within the difficulty's active-play time window (see [`scoring-streak.md`](./scoring-streak.md)):

- Track `streakCount` (starts at `0`) and `lastCorrectElapsedSeconds` (starts at `null`) in-memory inside `SudokuSessionState` (resetting to `0` and `null` on app relaunch like `undoStack`).
- **Rules per player move (difficulty-scaled `elapsedSeconds` window so paused/backgrounded time is excluded: `10s` Beginner/Easy, `15s` Medium, `25s` Hard, `30s` Expert/Extreme; `+20` bonus per streak step starting on the 2nd consecutive move, capped at `+100` per move):**
  - **Valid move within window (`elapsedSeconds - lastCorrectElapsedSeconds <= windowSeconds`):** Increment `streakCount` by 1, add `min(100, (streakCount - 1) * 20)` combo points, and update `lastCorrectElapsedSeconds` to `elapsedSeconds`.
  - **Valid move after window (`> windowSeconds` elapsed) or first valid move:** Set `streakCount` to `1`, award `+0` combo bonus, and update `lastCorrectElapsedSeconds` to `elapsedSeconds`.
  - **Invalid move (mistake):** Reset `streakCount` to `0`, clear `lastCorrectElapsedSeconds` to `null`, and apply the standard `-10` mistake penalty (subject to the `50`-point score floor). Banked combo points remain locked in `score`.
  - **Other actions (`Undo`, `Erase`, `Smart Hint`, and `Auto Complete`):** Leave `streakCount` and `lastCorrectElapsedSeconds` unchanged (no combo bonus added; `Undo` restores board/score/mistakes from its undo frame without altering streak state).
- **Example first 10 moves on Hard (`Base = 650`, `Empty cells = 50`, `windowSeconds = 25s`):**

| Move | Action | Time since last valid move | `streakCount` | Score delta | Banked combo total | Reason |
| ---: | --- | --- | ---: | ---: | ---: | --- |
| 1 | `3` (Valid) | — (First move) | 1 | `+0` | 0 | Starts the streak |
| 2 | `8` (Valid) | 12s (`<= 25s`) | 2 | `+20` | 20 | 2 in a row within 25s |
| 3 | `1` (Valid) | 18s (`<= 25s`) | 3 | `+40` | 60 | 3 in a row within 25s |
| 4 | `6` (Valid) | 9s (`<= 25s`) | 4 | `+60` | 120 | 4 in a row within 25s |
| 5 | `4` (Valid) | 40s (`> 25s`) | 1 | `+0` | 120 | Over 25s; banked 120 pts stay safe |
| 6 | `9` (Valid) | 15s (`<= 25s`) | 2 | `+20` | 140 | Fresh streak builds |
| 7 | `2` (Invalid) | 7s | 0 | `-10` | 140 | Mistake resets streak; banked pts stay safe |
| 8 | `2` (Valid) | 5s | 1 | `+0` | 140 | Rebuilds streak from `1` |
| 9 | `7` (Valid) | 11s (`<= 25s`) | 2 | `+20` | 160 | 2 in a row within 25s |
| 10 | `5` (Valid) | 14s (`<= 25s`) | 3 | `+40` | 200 | 3 in a row within 25s |

- **Example full puzzle calculation (remaining 40 blanks solved calmly with no further streaks/mistakes):**
  - Starting score: `650 + (50 × 5) = 900`
  - Mistake penalty (`1 × -10`): `-10`
  - Banked combo bonus: `+200`
  - Perfect Win bonus: `+0` *(since 1 mistake occurred)*
  - Total puzzle score: `900 - 10 + 200 = 1,090` points

## 6. Local data and privacy requirements

- The device is the source of truth. Save and restore the active puzzle, settings (including mistake limit, sound effects, input mode, and theme), hint balance, game status, and per-mode puzzle progress locally.
- Do not retain records for lost, abandoned, or won games. The active game is saved only while it is in progress. On relaunch, resuming an in-progress puzzle restores the board and resumes the timer without restoring a temporary Digit First keypad selection (`selectedDigit`) or in-memory undo history *(persisting the last 10 undo steps is tracked in TODO in [`plan.md`](./plan.md))*.
- Persist the sound-effects setting locally and apply it to the congratulatory sound on wins.
- Uninstalling may erase local data. Do not add accounts, a backend, or cross-device sync.
- Do not save lost or abandoned attempts or build a win-by-win results history.
- Do not include puzzle contents or player-entered values in Sentry telemetry. Error reporting is optional and must not block play or require connectivity.
- Interactive controls, navigation tabs, Sudoku cells, and keypad keys expose accessible roles, labels, and states (`accessibilityRole`, `accessibilityLabel`, `accessibilityState`, and `accessibilityValue` where applicable), alongside theme contrast, scalable text, ≥48pt touch targets, and reduced-motion support (`AccessibilityInfo.isReduceMotionEnabled`).
