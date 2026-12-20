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

- When an active puzzle exists, show a **Continue** card with its difficulty mode, current level, and filled/remaining editable-cell counts in the first column, and a theme-gradient Lucide **Resume** button in the second column. Resume restores the active puzzle.
- Show **Start a New Game** as a section heading followed by six compact difficulty cards in a two-column grid. In each card, show the theme-colored Lucide mode icon and difficulty name on the first line, with the theme-colored level badge directly below the difficulty name. Every mode starts at **Lv 1**. Highlight the active puzzle's difficulty; when there is no active puzzle, highlight the initial difficulty mode. Keep each touch target at least 48 points high. The level is informational only; it does not gate a mode or change puzzle-pool selection. Do not show a chevron, a subtitle under the heading, or a “Start a new puzzle” subtitle on the cards.
- If a puzzle is in progress, require confirmation before replacing it with a new game.
- Before gameplay, allow the player to choose one of the six difficulty modes.
- When a mode is selected, pick the next unused puzzle from that mode's shuffled pool. Do not gate puzzle selection on level or require a set number of wins before offering another puzzle.
- Show a greeting message with an inspirational quote directly below it.

### 3.2 Gameplay Page Requirements

#### 3.2.1 Page header and status

- Show the game title with the selected difficulty alongside it, plus a theme control, route back to Home, and Settings entry point.
- Show timer, score, mistake count, and filled-cell progress.

#### 3.2.2 Gameplay, controls, and outcomes

- Render a responsive square 9×9 grid with visually clear 3×3 boundaries.
- Show notes in smaller text than entered values.
- Keep digits 1–9 visible on the keypad. Disable a digit once all nine correct occurrences are placed.
- Show below each digit how many more correct occurrences the player needs to place. Count clues and valid player entries as placed; invalid entries do not reduce the count.
- Place a Cell First / Digit First grouped button control above the keypad, with Cell First selected by default. Do not show a separate input-mode toggle below the board.
- Provide Pencil, Auto Notes, Erase, Undo, and Smart Hint controls. Control behavior and availability follow Section 4. Auto Complete is a game behavior, not a separate game-control button; its activation path is specified in Section 4.9.
- Support multiple themes and adjustable number size.
- A win opens the congrats page, shows a celebration animation, and plays a short congratulatory sound when sound effects are enabled and system audio policy allows it. Display any newly earned achievements and other in-scope rewards when applicable, then return the player to Home.
- Reaching the enabled mistake limit ends the attempt and offers **Restart** or **Home**.
- Restart behavior follows Sections 4.2 and 4.7. Attempts that end in a loss or abandonment are not stored.

### 3.3 Profile Page Requirements

#### 3.3.1 Profile destinations

- Provide access to Stats and achievements.
- Provide a Settings entry point.

#### 3.3.2 Stats and achievements

- Show the statistics and achievements defined in Section 4.10.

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
| Navigation | Tab item, grouped buttons | Active, inactive, disabled; Cell First / Digit First selection |
| Feedback | Dialog, confirmation sheet, feedback banner, progress indicator | Confirmation, error, hint, win/loss, progress states |
| Sudoku board | Sudoku grid, board cell, digit keypad, digit key | Clue/value/note, selected, peer, matching digit, invalid, disabled and remaining count |
| Game status | Timer, score, mistake count, filled-cell progress | Current value and progress updates |
| Results | Result-history row, achievement item, congrats summary | Win record, newly earned state, applicable reward |

#### Home and Game Board component contracts

This pass defines the reusable component inventory for Home and Game Board only. Settings, Profile, and separate outcome screens remain out of scope until their layouts are designed. Interactive components dispatch actions; game rules and puzzle assignment remain in the domain/data layers.

| Component | Inputs and actions | States and behavior | Theme, sizing, and motion |
| --- | --- | --- | --- |
| Home branding and greeting | Brand mark, time-based greeting, quote | No separate Home header; place the logo mark inline immediately before the greeting on the same row, with the quote left-aligned to the content below and separated by an `xs` gap | Uses semantic text/surface tokens and shared display/body styles |
| Continue puzzle card | Active puzzle difficulty, current level, filled/remaining editable-cell counts; Resume action | Hidden without an active puzzle. Displays difficulty and level, and filled/remaining counts in the left column, with a theme-gradient Resume Pressable and play Lucide icon in the right column. Resume restores state. | Compact 16-point card padding and 4-point detail gaps; 44-point action face with hit slop to preserve a 48-point touch target; theme-gradient Resume button; subtle card appearance/update motion |
| Difficulty mode card | One of Beginner, Easy, Medium, Hard, Expert, or Extreme; theme-aware Lucide icon; displayed level; select action | Six cards in a two-column grid; mode icon and name share the first line and the level badge sits directly below the mode name; no chevron. Highlight the active puzzle's difficulty, or the initial difficulty mode when no puzzle is active. Start every mode at “Lv 1”; level is informational only, with no gate or unlock state. | Unselected cards use the theme's default card surface; emphasize the selected mode with its theme-specific gradient/accent. Use a clear mode icon, smaller level text, compact padding, a clear 1-point theme border, subtle platform shadow/elevation, and a minimum 48-point touch target. |
| Primary navigation | Home, Explore, Personal destinations; selected destination | Home or Personal selected; Explore disabled and non-navigable | Active/inactive/disabled semantic colors; 48-point minimum tab area; selected indicator transition |
| Game header | Selected difficulty, Home action, theme action, Settings action | Stable while puzzle is in progress; actions remain distinct | Uses active theme tokens; 48-point icon/action targets; press feedback |
| Game status | Timer, score, mistakes, filled/total editable cells | Values update from session state; progress counts filled editable cells, not correctness | Semantic text and progress tokens; wrap or reflow on narrow screens; brief value/progress update |
| Sudoku grid and cell | 9×9 givens, entries, notes, selected cell, peer/matching/conflict data; cell selection action | Clue, empty, valid entry, invalid entry, note, selected, peer, matching digit, conflict. Selected empty cells show peers; selected filled cells show matching digits without peer wash. A clue is never editable. When selected and invalid overlap, preserve the selected outline and add a distinct error marker. | Square grid, equal cells, clear 3×3 boundaries; theme tokens distinguish cell roles; number size follows the board-size setting. Selection and entry feedback are brief; invalid feedback must not rely on color. |
| Digit keypad and key | Digits 1–9, remaining correct placements, selected digit; digit selection action | Available, selected, and disabled at zero remaining. Disabled state takes precedence and invalid entries do not reduce remaining count. | Nine keys remain visible; layout fits the available width; minimum 48-point key target where layout permits; selection/count feedback |
| Cell First / Digit First group | Current choice and choice-change action | Cell First selected by default. In Digit First, no selected digit means tapping an empty cell selects it. Positioned above the keypad. | Uses grouped selected/unselected button tokens; short selection-indicator transition |
| Game control | Pencil, Auto Notes, Erase, Undo, Smart Hint; action callback and availability from session state | Enabled/disabled and selected states as appropriate. Auto Notes fills candidates and skips valued cells. There is no separate Auto Complete button. | Shared game-control tokens; 48-point minimum target; press/state feedback. Exact motion timing is defined in the Workstream 3 motion task. |

All Home and Game Board components use the active Default, Midnight, Rose, or Sage theme through semantic tokens. Maintain readable text scaling and contrast. The design document's current screen-reader constraint remains in force; do not add screen-reader support in this component pass.

Use React Native `StyleSheet` with shared typed theme tokens for visual styling. Use the animation dependency in Section 7 for interaction motion and the win celebration. Keep game state and Sudoku rules outside these presentation components.

### 3.8 Screen design foundations and open design work

Use the references under `docs/layout/` as visual inspiration; this document takes precedence where reference content conflicts with Version 1 requirements. Version 1 supports four themes across all in-scope screens and outcome states: Default (light gray and blue), Midnight (navy and cyan), Rose (blush and muted rose), and Sage (pale sage and forest green). Use the default Home and Game Board compositions as the visual starting point, applying each theme's palette consistently.

The following details are not settled by the reference images or product requirements. Workstream 3 in [`plan.md`](./plan.md) tracks their design and review:

#### 3.8.1 Visual foundations

Use the existing default palette and shared token scales as the Version 1 baseline. Keep styles semantic and consume shared tokens rather than repeating raw values in screen and component styles. All four themes are in Version 1 scope; remaining theme-token details and component-specific contracts are tracked in Workstream 3 of [`plan.md`](./plan.md).

For Home, place the theme logo mark immediately to the left of the greeting on the same row, with no separate page header. Put the quote on the next line, aligned with the page content's left edge and separated from the greeting by an `xs` gap. Use the theme-specific page background gradient shown in `docs/layout/{default,midnight,rose,sage}/home.png`. Give unselected difficulty cards the theme's default card surface and use the mode-specific gradient/accent to highlight the active mode. Keep gradient stops, card borders, subtle elevation, and per-mode icon/badge accents in theme tokens so changing the active theme updates the page and selected difficulty card together. Match the reference Continue bar and button treatments: use a theme-gradient Resume button and a bordered Restart button with a soft shadow. The persistent bottom navigation remains a solid theme surface, with an icon above a small label for each tab.

##### 3.8.1.1 Default color roles

| Semantic role | Baseline value | Use |
| --- | --- | --- |
| `background` | `#F2F4FA` | Screen background |
| `surface` | `#FFFFFF` | Cards, sheets, and keypad surfaces |
| `textPrimary` | `#28303E` | Main content and entered values |
| `textSecondary` | `#697386` | Supporting copy and secondary labels |
| `accent` | `#075CE5` | Primary actions and selected emphasis |
| `border` | `#CCD3E0` | Card edges and board separators |
| `disabled` | `#A8AFBC` | Disabled controls and labels |

The following reference-derived values extend the same semantic roles to Midnight, Rose, and Sage. Apply them consistently across screens; define the additional board-state roles in the Workstream 3 theme-token task in [`plan.md`](./plan.md).

| Theme | `background` | `surface` | `textPrimary` | `textSecondary` | `accent` | `border` | `disabled` |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Midnight | `#131725` | `#222D49` | `#E8EAED` | `#9A9EA7` | `#265EE8` | `#222D49` | `#788598` |
| Rose | `#FFF5F6` | `#FFFFFF` | `#2C0B13` | `#6F5058` | `#C45A71` | `#EBD5DA` | `#AB989D` |
| Sage | `#EAF2E9` | `#FFFFFF` | `#182A1F` | `#566D61` | `#306B56` | `#D9E4D9` | `#98A99D` |

Add semantic success, warning/error, selected-cell, peer-cell, and matching-digit roles when defining the board-state palette. Distinguish errors and selection with more than color alone.

##### 3.8.1.2 Typography

Use the platform system font stack. Use this scale for general app text; board digits use a separate adjustable size that must fit within their cells.

| Role | Size / line height | Weight |
| --- | --- | --- |
| Greeting / display | 32 / 38 | 700 |
| Page title | 30 / 36 | 700 |
| Section title / card title | 20 / 26 | 700 |
| Body | 16 / 24 | 400 |
| Control label | 15 / 20 | 600 |
| Caption | 13 / 18 | 500 |

Keep text scalable. Do not fix container heights around text; allow labels to wrap or layouts to scroll when system text size increases.
Use the listed weights consistently for greeting, section/card titles, controls, and supporting copy; match the visual emphasis shown in the Home references.

##### 3.8.1.3 Spacing, shape, and sizing

Use the shared spacing scale: `xs = 4`, `sm = 8`, `md = 16`, `lg = 24`, and `xl = 32` points. Use `md` for compact control/content gaps and standard card padding, `lg` for section separation, and `xl` for larger page-section breaks. Keep the Home Continue card compact with `md` padding and `xs` detail gaps. Use a 20-point card radius and 14-point control radius. Match the Home cards' soft, low-contrast shadows to the references, keeping elevation consistent across the Continue and difficulty cards in every theme.

Center page content and cap its width at 920 points, matching the current app shell. Let cards and primary actions fill the available content width. Use a minimum 48-point height for buttons and grouped mode controls. Keep the board square and size its cells evenly within the available board width; exact phone/tablet placement and board constraints are defined in the Workstream 3 layout task in [`plan.md`](./plan.md).

##### 3.8.1.4 Shared component guidance

- Use cards for grouped content with consistent padding, border, corner radius, and soft shadow; reserve accent emphasis for the primary action or selected state.
- Make primary and secondary actions visually distinct, with visible pressed, selected, and disabled states. Keep labels explicit: Resume, Restart, Auto Notes, Cell First, and Digit First.
- Use shared typography roles and semantic color tokens. Do not style component states by embedding one theme's raw colors in the component.
- Keep game rules out of presentation components. Components render supplied state and dispatch user actions.
- Provide accessible labels and state semantics for interactive controls. Preserve readable contrast and communicate warning/selection states with a non-color cue.

Detailed component props, state precedence, theme variants, and animations remain Workstream 3 TODOs in [`plan.md`](./plan.md).

#### 3.8.2 Other page design TODOs

- **Settings:** design controls for mistake-limit enable/disable, sound-effects enable/disable, theme, board-number size, and Reset Progress. Show the required defaults (mistake limit enabled at five; sound effects enabled) and design the reset confirmation. Specify whether theme and number-size previews apply immediately and how the selected values are shown while editing.
- **Personal/Profile:** keep a placeholder in the current pass. Later design Stats and Achievements destinations, Games Won / Perfect Wins / Best Time per mode, global and difficulty achievements, empty states, and the Settings entry point. Do not add a win-history list.
- Do not design an Explore page; its navigation item is disabled.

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
- Mark a puzzle as used when it is assigned so abandoning it does not cause the same puzzle to appear immediately again. Resume restores the active puzzle. Restart from the Home Continue card or after a loss replays that same puzzle from the beginning.
- Keep the selected mode fixed for the puzzle. Variation in puzzle ratings may provide variety within that mode, but the app does not present that variation as a sequence the player must climb.
- Use the existing Games Won stat and achievements to show progress. A win increments the selected mode's win count; a loss or abandonment does not. Do not keep a win-by-win history.

### 4.3 Board input and entry validation

- **Cell First** is the default. Select an editable cell, empty or filled, then select a keypad digit to enter it.
- **Digit First:** select a keypad digit, then tap an empty cell to enter it. With no keypad digit selected, tapping an empty cell selects it.
- Selecting an empty cell highlights its row, column, and 3×3 box. Do not apply this peer highlight to a selected filled cell.
- Selecting a filled cell containing a valid digit highlights every matching digit on the board, including matches outside the selected row and column.
- Show a valid entered digit in the normal text color. Show an incorrect or duplicate entry in an error/warning color and animate matching conflicting digits in its row, column, or 3×3 box when present. For a cell-only invalid entry, animate the entered cell.
- An entered value is invalid if it duplicates a value in the same row, column, or 3×3 box, or if it cannot appear in that cell in any valid completion compatible with the current board.
- A value with no duplicate that is allowed by at least one compatible valid completion is valid, even when it differs from the stored canonical solution.
- Invalid values count as mistakes. Score effects are specified in Section 5; mistake-limit effects are specified in Section 4.7.

### 4.4 Pencil notes and candidate behavior

- Pencil notes are not validated. With Pencil active, choose a keypad digit and tap cells to add or remove that digit as a note.
- Auto Notes fills possible candidate notes in every empty cell using smaller text. It skips cells that already contain a value.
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
- Auto Complete is not a separate game-control button. The activation path for eligible Auto Complete must be defined without adding a standalone button; do not assume it triggers automatically unless that behavior is explicitly selected in the design.
- Auto Complete wins count toward completion stats, milestones, win streaks, and hint earning.
- A Perfect Win has no mistakes and uses no Smart Hints. Auto Complete may still qualify if both conditions hold.

### 4.10 Stats and achievements

- Store these per-difficulty stats in `v1_game_status`: Games Won, Perfect Wins, and Best Time.
- Defer Best Win Streak to the next version. Do not add other per-difficulty summary stats in Version 1.
- Do not keep win-by-win history or store lost and abandoned attempts. Update the per-mode stats when a game is won, then clear the active game.
- Include global milestones for the first cell/value entered, first row completed, first box completed, and first puzzle won.
- Include difficulty-specific achievements for wins/completions, best times, mistake-free solves, hint-free solves, and consecutive wins.
- Win-streak achievement milestones are 3, 5, 10, and 20 wins, then every 10 wins thereafter, without a maximum.
- Do not award currency or rank rewards.

### 4.11 Gameplay architecture responsibilities

- **Sudoku engine:** Keep board-rule operations UI-independent. It validates rows, columns, and boxes; calculates candidates; checks compatible completions; and determines whether a completed board is a valid win. It receives game data and returns results without rendering screens or updating React state.
- **Game-session domain:** Keep player-action transitions outside both the engine core and UI. It applies entries, mistakes, score changes, undo, hints, Auto Complete, and win/loss outcomes by calling the Sudoku engine where needed.
- **Progression domain:** Keep per-mode shuffled pool assignment and puzzle-cycle state outside the UI. Puzzle assignment avoids repeats until the selected mode's pool is exhausted; wins update existing per-mode stats. This logic reads and updates persisted progress through the data layer.
- **Domain types:** Define puzzles, grid size and box dimensions, player entries, notes, session state, difficulty modes, pool-selection state, and completion state in UI-independent domain modules. These are shared data types, not screen components or Sudoku algorithms.
- **UI:** Render the current domain state, collect player actions, and send those actions to the game-session domain. Screens and components do not decide validity, score, outcomes, or puzzle assignment.
- **Persistence:** Store the active session and durable per-mode progress. Do not store a history of completed, lost, or abandoned attempts in Version 1, as specified in Sections 4.10 and 6.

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

- The device is the source of truth. Save and restore the active puzzle, settings, hint balance, achievements, game status, and per-mode puzzle progress locally.
- Do not retain records for lost, abandoned, or won games. The active game is saved only while it is in progress.
- Reset Progress clears progress-related local data only after confirmation.
- Persist the sound-effects setting locally and apply it to the congratulatory sound on wins.
- Uninstalling may erase local data. Do not add accounts, a backend, or cross-device sync.
- Do not save lost or abandoned attempts or build a win-by-win results history.
- Do not include puzzle contents or player-entered values in Sentry telemetry. Error reporting is optional and must not block play or require connectivity.
- The source explicitly says not to add screen-reader support. This is retained as a product constraint here, but requires explicit review before release because it excludes a core mobile accessibility capability. Other accessibility behavior (for example, contrast, scalable text, and touch target sizing) is not specified in the source.

## 7. Stack and development tooling

The following table records the Version 1 stack requirements and current repository evidence. Recheck versions before implementation because the Expo SDK and compatible package versions can change.

| Area | Baseline / plan | Current repository evidence |
| --- | --- | --- |
| Mobile framework | Expo SDK with React Native; iOS and Android targets. | `expo ~58.1.2`, `react-native 0.88.2`, and `expo-status-bar ~58.0.6` are declared. `app.json` enables iPad support and leaves orientation unlocked for responsive layouts. Expo config resolves native targets to iOS and Android. |
| UI runtime | React Native with React. | `react 19.3.0` is declared. |
| Language | TypeScript for app, UI, and domain code. | `typescript ~6.0.3`, `@types/react ~19.3.0`, and a strict `tsconfig.json` are declared. |
| Navigation | Expo Router with its Expo SDK-compatible peers: `expo-router`, `react-native-safe-area-context`, `react-native-screens`, `expo-linking`, `expo-constants`, and `expo-status-bar`. Install with `npx expo install`. | Dependencies are installed; `package.json` uses `expo-router/entry`, `app.json` configures the Router plugin and typed routes, and route files live in `src/app/`. |
| Styling and themes | React Native `StyleSheet` plus shared typed semantic theme tokens. No external styling library is planned. | Shared tokens are in `src/shared/theme/tokens.ts`; reusable UI is outside the route directory. |
| Animation | `react-native-reanimated` and its `react-native-worklets` dependency for board feedback, transitions, and win/reward celebration. Install with `npx expo install react-native-reanimated react-native-worklets`. | Reanimated `4.7.1` and Worklets `0.13.0` are installed. |
| Sound effects | `expo-audio` for the local congratulatory win sound. Install with `npx expo install expo-audio`. | Expo Audio `~58.0.12` is installed. Its config disables microphone permissions and background recording/playback. |
| Linting | ESLint with Expo's config; run `npx expo lint` and `npx tsc --noEmit` before implementation is considered complete. | `npm run lint` runs Expo lint and `npm run typecheck` runs TypeScript. ESLint 9 and Expo's config are installed. |
| Formatting | **Recommended:** adopt Prettier with a shared config and format/check scripts. | Prettier `3.10.2` is installed with `.prettierrc.json`, `npm run format`, and `npm run format:check`. |
| Package manager | npm / `npx` unless the repository adopts Bun. | `package-lock.json` exists; no Bun lockfile was found. |
| Local persistence | `expo-sqlite` for active saves, settings, achievements, game status, and per-mode puzzle progress. Keep the generated puzzle catalog as a bundled offline data asset. Install with `npx expo install expo-sqlite`. | Expo SQLite `~58.0.19` is installed. Keep the database schema at version 1 and use the `v1_` prefix for all Version 1 tables and indexes until a production release; introduce schema versions 2 and later after production. |
| Client state | Zustand for in-memory shared game/session state, with narrow selectors. SQLite remains the durable source of truth; do not duplicate persistent ownership in a Zustand persistence adapter. Install with `npm install zustand`. | Zustand `^5.1.0` is installed; feature stores are not implemented yet. |
| Sudoku rules and puzzle generation | Implement the engine and generator as project-owned TypeScript modules; do not add a third-party Sudoku rules package. | No Sudoku engine package is declared or planned. |
| Error diagnostics | Sentry for error/crash diagnostics only, best-effort and privacy-limited. | No Sentry package is currently declared. Select the SDK/integration supported by the verified Expo version. |
| Builds and distribution | Use EAS Build/Submit/Update for cloud builds, signing, submission, and OTA updates where applicable. | EAS project/profile configuration was not established by this requirements review. |
| Automated tests | Use Jest 30 with `jest-expo` for unit tests and React Native Testing Library 14 or later for component tests. Use Maestro for critical device flows if E2E coverage is implemented. | Jest `~30.5.2`, `jest-expo ~58.0.16`, React Native Testing Library `^14.1.1`, and `@react-native/jest-preset ^0.88.2` are installed. The Jest preset and TypeScript globals are configured; no tests have been added yet. |

Use the Expo version declared in `package.json` to consult matching Expo documentation before adding packages or using Expo, EAS, or React Native APIs. Prefer Expo-compatible modules, install them through `npx expo install`, and use config plugins for native configuration in this Continuous Native Generation project. The `ios/` and `android/` directories are absent and generated by Expo; do not create or edit them manually. Configure native behavior in `app.json` or config plugins. Installed runtime dependencies for this release include Expo Router, Expo SQLite, Zustand, Reanimated with Worklets, and Expo Audio. Use React Native `StyleSheet` for styling; game rules and puzzle generation remain project-owned TypeScript. Install non-Expo packages with npm and verify peer compatibility before adding them. The current Expo config targets iOS and Android only.
