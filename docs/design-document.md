# Classic Sudoku — Product and Game Architecture

**Status:** Version 1 requirements baseline and source of truth
**Design system & stack:** [`design-system.md`](./design-system.md)  
**Implementation plan:** [`plan.md`](./plan.md)
**Product:** Offline-first Sudoku for iOS and Android  
**Platforms:** Phones and tablets (portrait-only in Version 1; tablet landscape layout tracked in TODO)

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
- Local bundled gameplay sound effects (valid entry, mistake, Smart Hint, 9th-digit completion, puzzle win, and UI toggles), controlled by the global **Sound Effects** setting — specified in [`audio.md`](./audio.md) *(tracked in Workstream 13 of [`plan.md`](./plan.md))*.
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
- A win opens the congrats page, displays the completed puzzle's difficulty/level badge, Time, Score, Accuracy, Mistakes, and Hints Used without page animation, and plays `puzzle_complete` when sound effects are enabled and system audio policy allows it — full SFX inventory and precedence rules live in [`audio.md`](./audio.md) *(tracked in Workstream 13 of [`plan.md`](./plan.md))*. Provide a **Next Puzzle** primary action to immediately start the next unused puzzle in the same difficulty mode alongside the primary bottom tab navigation (`Home`, disabled `Explore`, and `Personal`).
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

- Provide a separate app, distinct from the mobile game, that generates 750 solvable Sudoku puzzles for each of the six difficulty modes (4,500 puzzles total).
- Validate and pre-rate the puzzles for their assigned difficulty mode.
- Keep each mode's 750 puzzles as one pool. Rate each puzzle for its assigned mode and include a suitable range of ratings within that mode; do not divide a mode's pool into levels or sequential batches.
- Record the solving techniques applied by the puzzle-rating solver, the hardest technique used, and `solutionCount: 1` (when uniqueness is verified by the generator) for each puzzle; technique tags describe the rated solve path and do not restrict other valid solve paths.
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
- **Skyscraper:** for one digit, two rows (or columns) each have two candidates sharing one aligned cross-line; remove that digit from cells seeing both roof cells.
- **Swordfish:** for one digit, three rows (or columns) confine its candidates to the same three columns (or rows); remove it from other cells in those columns (or rows).
- **XY-Wing:** a two-candidate pivot sees two wings with candidate pairs XY, XZ, and YZ; remove Z from cells that see both wings.
- **XYZ-Wing:** a three-candidate pivot sees two two-candidate wings sharing Z (XZ and YZ); remove Z from cells seeing the pivot and both wings.
- **Unique Rectangle (Type 1):** among four empty corners spanning two boxes, if three corners hold the same candidate pair XY, remove X and Y from the fourth corner.
- **Jellyfish:** for one digit, four rows (or columns) confine its candidates to the same four columns (or rows); remove it from other cells in those columns (or rows).
- **W-Wing:** two identical bivalue cells XY linked by a strong link on X eliminate Y from any cell seeing both bivalue cells.

“Applying a naked pair” and “discovering a naked pair” refer to the same technique; use one canonical Naked Pair tag. Pointing and claiming are the two directions of locked candidates.

### 3.6 Design system and themes

Version 1 supports six visual themes across all in-scope screens and outcome states: **Default** (light gray and blue), **Midnight** (matte charcoal and cobalt blue), **Warm Cream** (`warm-cream`, warm cream and amber-orange), **Sage** (pale sage and forest green), **Rose** (blush and berry), and **Lavender** (lilac and violet). Use [`docs/layout/`](./layout/README.md) as visual inspiration; this document takes precedence where reference content conflicts with Version 1 requirements.

Detailed semantic color tokens, typography and spacing scales, reusable UI component inventory/contracts, and stack/tooling notes live in [`design-system.md`](./design-system.md), with remaining open UI/TODO work tracked in [`plan.md`](./plan.md). Keep the Explore navigation item visible but disabled.

## 4. Game rules and domain requirements

This section defines gameplay behavior independently from the presentation of the board. Sudoku rules and game-session decisions must not depend on rendered UI state. The implementation responsibilities are defined in Section 4.11.

### 4.1 Board validity and solutions

- The Version 1 game board and bundled puzzle catalog use a 9×9 grid. The UI-independent Sudoku engine must also support 4×4, 6×6, and 8×8 grids.
- A grid of size N uses digits 1–N, with no repeats in a row, column, or box. Use 2×2 boxes for 4×4, 2×3 boxes for 6×6, 2×4 boxes for 8×8, and 3×3 boxes for 9×9. Represent grid size and box dimensions as puzzle/domain data so engine rules do not hardcode 9×9 dimensions.
- Multiple valid solutions are allowed. Any completely filled board that obeys Sudoku rules is a win, including a valid solution different from the puzzle's stored canonical solution. When a catalog puzzle declares `solutionCount: 1` and includes a valid `referenceSolution`, entry validation, Smart Hints, and Auto Complete may check `referenceSolution` directly without running `findCompatibleCompletion` backtracking (falling back to `findCompatibleCompletion` if `solutionCount !== 1` or `referenceSolution` is missing/invalid).
- Puzzle selection must avoid repeats within a mode's pool until that pool is exhausted. On exhaustion, reshuffle and reuse from the pool.


### 4.2 Difficulty modes and puzzle rotation

- Keep the six difficulty modes as the player's way to choose a comfortable challenge. Do not use levels or fixed win thresholds to gate mode access or puzzle selection. The active puzzle's current level is display information on the Home Continue card; it does not alter pool rotation.
- Maintain a separate shuffled puzzle pool for each mode. Assign the next unused puzzle from the selected mode; avoid repeats until that mode's pool is exhausted, then reshuffle and start a new cycle.
- Mark a puzzle as used when it is assigned so abandoning it does not cause the same puzzle to appear immediately again. Resume restores the active puzzle. Restart after a loss replays that same puzzle from the beginning.
- Keep the selected mode fixed for the puzzle. Variation in puzzle ratings may provide variety within that mode, but the app does not present that variation as a sequence the player must climb.
- Use the existing Games Won stat to show progress. A win increments the selected mode's win count; a loss or abandonment does not. Do not keep a win-by-win history.

### 4.3 Board input and entry validation

- **Cell First** (default, configurable in Settings or via the gameplay toggle):
  - **Keypad availability:** Digits with `remaining === 0` are disabled in both Pencil off and Pencil on.
  - **Tap cell (Pencil off or on):**
    - Empty or notes: selects the cell and highlights its row, column, and 3×3 box peers.
    - Valid value (clue or valid player entry): selects the cell and highlights its peers and all matching valid digits on the board without overwriting it.
    - Invalid value: keeps the invalid value in place (does not auto-erase; use Erase, Undo, or enter a replacement digit to clear it), selects the cell with a distinct selected cue alongside the error state, highlights its peers and matching valid digits, and animates the selected invalid cell together with any conflicting peer(s).
  - **Tap keypad digit (when `remaining > 0`):**
    - No cell selected (`selectedCell === null`): shows the `"Select an empty cell first"` tooltip without selecting a keypad digit.
    - Valid filled cell selected (clue or valid player entry): silently ignored (no tooltip, no change).
    - Empty or notes cell selected (Pencil off): enters the digit without keeping `selectedDigit` selected.
    - Invalid cell selected (Pencil off): if the tapped digit differs from the cell's invalid value, replaces the invalid value with the tapped digit without keeping `selectedDigit` selected; if the tapped digit equals the cell's invalid value, does not charge another mistake or penalty and instead re-triggers the conflict animation.
    - *(When Pencil is on, see Section 4.4.)*
- **Digit First:**
  - **Keypad availability & Pencil toggle:** Digits with `remaining === 0` are disabled in both Pencil off and Pencil on; toggling Pencil on or off keeps any active `selectedDigit`.
  - **Tap keypad digit (when `remaining > 0`):** Sets `selectedDigit` to the tapped digit (does not toggle off when tapping the already-selected digit), clears `selectedCell`, and highlights all valid cells matching `selectedDigit` on the board.
  - **Tap cell with no digit selected (`selectedDigit === null`):**
    - Empty or notes: selects the cell and highlights its peers (`selectedDigit` stays `null`).
    - Valid value (clue or valid player entry): selects the cell, highlights its peers and matching valid digits, and sets `selectedDigit` to that cell's digit when placements remain (`remaining > 0`), or leaves `selectedDigit` `null` when `remaining === 0` (Pencil off or on).
    - Invalid value: erases the invalid value directly without refunding the mistake or score penalty and keeps `selectedDigit` `null`.
  - **Tap cell with a digit selected (`selectedDigit !== null`):**
    - Empty or notes (Pencil off): enters `selectedDigit` (clears `selectedDigit` to `null` if that places the 9th valid occurrence, otherwise keeps `selectedDigit` selected).
    - Empty or notes (Pencil on): toggles `selectedDigit` in the cell's notes (subject to Pencil duplicate rules in Section 4.4).
    - Valid value (clue or valid player entry): never overwrites it; selects that cell (highlighting its peers and matching valid digits) and sets `selectedDigit` to that cell's digit when placements remain (`remaining > 0`), or sets `selectedDigit` to `null` when `remaining === 0` (Pencil off or on).
    - Invalid value (`selectedDigit === invalidValue`, Pencil off): erases the invalid value directly and sets `selectedDigit` to `null`.
    - Invalid value (`selectedDigit !== invalidValue`, Pencil off): replaces the invalid value directly with `selectedDigit` (clears `selectedDigit` to `null` only if its 9th valid occurrence was placed).
    - Invalid value (Pencil on, for any `selectedDigit`): runs Pencil duplicate validation first; if conflict-free, clears the invalid entry and adds `selectedDigit` as a note in one atomic undo step while keeping `selectedDigit` selected (see Section 4.4); if a conflict exists, leaves the invalid value untouched and animates the conflict.
- **Highlighting, colors, and validity rules:**
  - Selecting any cell (empty, valid filled, or invalid) highlights its row, column, and 3×3 box peers.
  - Selecting a filled cell (valid or invalid) highlights all matching valid digits on the board (including matches outside the selected row and column), while other invalid cells retain error styling.
  - Show givens in the primary text color and valid entered digits in the theme accent color. Show an incorrect or duplicate entry in an error/warning color (preserving a distinct selected cue when that invalid cell is selected) and animate the entered/selected invalid cell together with any matching conflicting digits in its row, column, or 3×3 box. For a cell-only invalid entry, animate the entered/selected invalid cell.
  - An entered value is invalid if it duplicates a value in the same row, column, or 3×3 box, or if it cannot appear in that cell in any valid completion compatible with the current board.
  - A value with no duplicate that is allowed by at least one compatible valid completion is valid, even when it differs from the stored canonical solution.
  - Invalid values count as mistakes. Score effects are specified in [`scoring-streak.md`](./scoring-streak.md); mistake-limit effects are specified in Section 4.7.

### 4.4 Pencil notes and candidate behavior

- **Cell First + Pencil on:** Select an editable cell (empty, notes, or invalid) and tap a keypad digit to toggle that digit as a note without keeping `selectedDigit` selected (`selectedCell === null` shows `"Select an empty cell first"`; a valid filled cell is silently ignored).
- **Digit First + Pencil on:** Select a keypad digit (`selectedDigit`), then tap editable cells without a valid digit (empty, notes, or invalid) to toggle that digit as a note.
- **Duplicate validation on add:**
  - Adding a pencil digit checks for duplicates against givens and valid player entries in the same row, column, or 3×3 box.
  - If a conflict exists: the note is not added, any existing invalid entry on that cell is left untouched, and the target cell plus conflicting peer cell(s) animate without counting a mistake, resetting streak, or pushing an undo step.
  - If conflict-free on a cell holding an invalid entry: clearing the invalid entry and adding the note are recorded together as one single undo step.
- **Removing an existing note:** Always allowed.
- **Keypad disabled state:** Digits with `remaining === 0` remain disabled on the keypad even when Pencil is on.
- **Note cleanup on value entry:**
  - When a value is committed with Pencil off, clear notes from that cell.
  - After a valid entry, remove that digit from notes in peer cells in the same row, column, or 3×3 box. After an invalid entry, retain the digit in peer notes.
- **Auto Notes:**
  - **Lifecycle (in-memory only):** Off by default, not persisted across app relaunches, and excluded from Undo (never pushes onto `undoStack`).
  - **Toggle ON:** Computes a fresh in-memory Auto Notes grid from the current valid board candidates for every empty editable cell without modifying manual Pencil notes; toggles from previous Auto Notes sessions are not saved.
  - **Toggle OFF:** Discards the Auto Notes grid and restores the player's manual Pencil notes.
  - **Separate from manual notes:** Manual Pencil notes (`state.notes`) remain untouched while Auto Notes is active (except when a cell with an entry is erased or overwritten).
  - **Pencil + Auto Notes:** Turning Pencil on keeps Auto Notes active. In both Cell First and Digit First, toggling a digit edits the Auto Notes grid instead of manual Pencil notes (no Undo step, no SQLite write for note toggles).
  - **Duplicate validation on add:** Checks givens and valid player entries in the same row, column, or 3×3 box. Conflicts block the note, leave any invalid entry untouched, and trigger the conflict animation.
  - **Invalid cell + Pencil + Auto Notes:** Adding a conflict-free note clears the invalid entry and adds the note to the Auto Notes grid without modifying manual Pencil notes or pushing an undo step.
  - **Valid entry / Smart Hint:** Clears the placed cell's auto notes and removes only the placed digit from its row, column, and 3×3 box peers in the active Auto Notes grid (preserving other manual toggles made while Auto Notes stays on).
  - **Invalid entry:** Clears only the target cell's auto notes; peer auto notes remain untouched.
  - **Matching-digit highlight:** When a digit or filled cell is selected, matching digits inside Auto Notes highlight the same way as manual Pencil notes.
  - **Erase:** While Auto Notes is on, erasing an empty cell clears only that cell's Auto Notes (manual Pencil notes untouched, no Undo step, no SQLite write). Hidden manual notes on empty cells with empty Auto Notes are protected from accidental erase. Erasing a valid entry recomputes the active Auto Notes grid from the current valid board so the erased cell and its peers recover the removed candidate.
  - **Undo:** While Auto Notes is on, undoing an action that changes valid entries recomputes the active Auto Notes grid from the current valid board (undoing actions that do not change valid entries leaves unrelated manual Auto Notes toggles intact).
  - **Auto Complete:** Auto Notes and Pencil are disabled while Auto Complete is running.
  - **Game finish / reset:** Winning, losing, restarting, abandoning, or starting a new game turns Auto Notes off and discards the Auto Notes grid.

### 4.5 Erase

- **Selected cell (Cell First or Digit First, Pencil off or on):** Clears any non-given selected cell — removing valid player entries, invalid entries, and manual notes. While Auto Notes is on, erasing an empty cell clears that cell's in-memory Auto Notes without modifying manual Pencil notes or pushing an undo step. Given clues cannot be erased.
- **Digit First fallback (Pencil off or on):** When no erasable cell is selected and at least one editable cell has an invalid entry, Erase remains enabled and clears the last invalid cell (most recently entered invalid cell, falling back to board order if entry order is unavailable).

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

All scoring rules—including starting at `0`, difficulty-scaled points per valid cell, Smart Hint (`+0`) and Auto Complete cell-point rules, invalid-entry penalties, minimum score floor (`0`), mode-scaled Perfect Win bonuses, difficulty-scaled Streak / Combo bonuses, and the floating score popup animation—are defined in [`scoring-streak.md`](./scoring-streak.md).

## 6. Local data and privacy requirements

- The device is the source of truth. Save and restore the active puzzle, settings (including mistake limit, sound effects, input mode, and theme), hint balance, game status, and per-mode puzzle progress locally.
- Do not retain records for lost, abandoned, or won games. The active game is saved only while it is in progress. On relaunch, resuming an in-progress puzzle restores the board and resumes the timer without restoring a temporary Digit First keypad selection (`selectedDigit`) or in-memory undo history *(persisting the last 10 undo steps is tracked in TODO in [`plan.md`](./plan.md))*.
- Persist the sound-effects setting locally and apply it to all gameplay sound effects defined in [`audio.md`](./audio.md) (respecting device silent mode and mixing with other audio).
- Uninstalling may erase local data. Do not add accounts, a backend, or cross-device sync.
- Do not save lost or abandoned attempts or build a win-by-win results history.
- Do not include puzzle contents or player-entered values in Sentry telemetry. Error reporting is optional and must not block play or require connectivity.
- Interactive controls, navigation tabs, Sudoku cells, and keypad keys expose accessible roles, labels, and states (`accessibilityRole`, `accessibilityLabel`, `accessibilityState`, and `accessibilityValue` where applicable), alongside theme contrast, scalable text, ≥48pt touch targets, and reduced-motion support (`AccessibilityInfo.isReduceMotionEnabled`).
