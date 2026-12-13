# Classic Sudoku Project

Implement the mobile Sudoku game described in this document. Inspect the repository before editing, preserve its conventions, keep the app runnable, and report changes and verification results. This document is the project source of truth.

## Requirements

### Product and platforms

- Build a polished classic Sudoku game for iOS and Android phones and tablets. Do not build a web version.
- Phones are portrait-only. Tablets support portrait and landscape.
- Age guidance is 7+ for now. Review store-specific age labels and ad-audience settings when ads are implemented later.
- Offer Beginner, Easy, Medium, Hard, Expert, and Extreme difficulties.
- Bundle more than 10,000 puzzles prepared and pre-rated before release. Distribute them across all six difficulties; exact counts per difficulty are not fixed.
- Support beginners through advanced players.
- Provide multiple color themes and adjustable number size on the game board.
- Do not require a tutorial before play; provide access to How to Play.

### Screens and navigation

- Use Home and Personal/Profile as the two primary tabs.
- Home offers Continue when a puzzle is in progress and New Game. Starting a new game while one is in progress requires confirmation.
- Provide difficulty selection, the game board, Settings, Stats, achievements, and a win-only results history in Personal/Profile.
- Show a Settings icon at the top of the game board and Personal/Profile.
- The game board includes a title, theme control, route back to Home, timer, score, difficulty, mistake count, progress, board, controls, and keypad.
- A win opens a congrats page, then returns Home. Show an achievement animation there only when a new achievement is earned.
- A mistake-limit loss offers Restart or Home. Restart begins the same puzzle from scratch. Save the failed attempt locally, but do not show losses in Profile's results history.

### Persistence and privacy

- The device is the source of truth. Save and restore the active puzzle, settings, hint balance, achievements, stats, and results locally.
- Keep records indefinitely unless the player resets progress or removes app data. Reset Progress clears progress-related local data after confirmation.
- Uninstalling may erase local data. Do not add accounts, a backend, or cross-device sync.
- Do not add screen-reader support.

## Rules

### Board and puzzle validity

- Use a 9×9 Sudoku grid. Digits 1–9 cannot repeat in a row, column, or 3×3 box. Clues are immutable; player entries are editable.
- Distinguish clues and player entries visually. Use dark clue numbers and blue player numbers unless the selected theme provides an equally clear distinction.
- Multiple valid solutions are allowed. Any fully completed board that follows Sudoku rules is a win, including a valid solution different from a canonical solution stored with the puzzle.
- The bundled puzzle catalog must contain at least 10,000 solvable, pre-rated puzzles and work offline. Avoid repeats within a difficulty until its catalog is exhausted, then reshuffle and reuse puzzles.

### Difficulty progression

- Treat Beginner, Easy, Medium, Hard, Expert, and Extreme as separate difficulty modes. Each mode has sequential levels numbered from Level 1 and can continue to higher levels.
- Each level contains 20 games. A player advances to the next level in that mode after winning all 20 games in the current level. A lost or abandoned game does not count toward the 20 wins.
- Level 1 begins at the entry difficulty for the selected mode. Increase the puzzle difficulty progressively as the level number rises, while keeping the selected difficulty mode unchanged. Difficulty metadata and puzzle selection must preserve this progression within each mode.

### Input and board controls

- Provide Cell First and Number First input modes, with Cell First as the default. Include an input-mode toggle below the board.
- Cell First: select an editable cell, whether empty or already containing a digit, then select a keypad digit to enter it in that cell.
- Number First: select a keypad digit, then tap an empty cell to enter it. When no keypad digit is selected, tapping an empty cell selects it.
- In either input mode, selecting an empty cell highlights its row, column, and 3×3 box. Selecting a filled cell does not apply this peer highlight.
- In either mode, selecting a cell containing a valid digit highlights every cell containing that same digit across the whole board, including cells in other rows and columns.
- Pencil: select a keypad digit, then tap cells to add or remove that digit as a note. Notes are not validated.
- Fast Pencil fills possible candidate notes in all empty cells in smaller text. Skip cells that already contain a value.
- Treat an entered value as invalid if it duplicates another value in its row, column, or 3×3 box, or if that digit is not allowed in the cell by any valid completion consistent with the current board. Keep an invalid value visible and show it in an error or warning color. Flash conflicting values for duplicate errors; for a cell-only invalid value, flash the entered cell.
- If an entered value creates no duplicate and is allowed by at least one valid completion, show it in the default, success, or info color, even if it differs from a canonical stored solution.
- When Pencil is turned off and a value is committed, clear notes in the selected cell. If the entry is valid, also remove matching candidate notes from peer cells in the same row, column, or box. If the entry is invalid, keep that digit in peer-cell notes.
- Erase clears the selected editable cell and its notes.
- Undo is unlimited and reverses actions one at a time, including mistakes and Smart Hints. Undoing a hint does not refund the hint. Disable Undo while Auto Complete is running.
- Remove a digit from the keypad once all nine correct occurrences are placed.

### Mistake limit, score, and time
- The mistake limit is enabled by default at five mistakes and can be disabled in Settings. When enabled, reaching the limit ends the attempt and offers Restart (same puzzle, reset) or Home. When disabled, play continues.
- Start each puzzle at 200 points. Subtract 10 points for each invalid-entry mistake, with a floor of 50. Time does not reduce the score.
- Pause the timer while the app is backgrounded.
- Progress displays player-filled editable cells divided by total editable cells (for example, 0/53 through 53/53). This display counts filled cells; Auto Complete eligibility separately checks correctness.

### Smart Hint, Auto Complete, and wins

- Smart Hint reveals a digit from a valid completion compatible with the current entries and explains why that choice works.
- Award one hint per three total wins. Auto Completed wins count. Limit hints earned to ten per local calendar day. Unused hints carry forward; the balance cannot exceed 25. The daily earning limit does not prevent spending hints already in the balance.
- Auto Complete becomes available when at least 95% of editable cells contain correct values. It fills all remaining cells and ends the puzzle as a win. Choose a compatible valid completion.
- Count Auto Complete wins toward completion stats, milestones, win streaks, and hint earning. Auto Complete can count as a Perfect Win if the player made no mistakes and used no Smart Hints.
- A Perfect Win has no mistakes and no Smart Hints. Smart Hint use disqualifies the puzzle from Perfect Win and hint-free achievements.
- Every win opens the congrats page. Show its achievement animation only when a new achievement is earned.

### Stats and achievements

- Track stats by difficulty: games started/completed, wins, Perfect Wins, best and average time, best score, mistake-free wins, hint-free wins, and best win streak.
- Profile's results history lists wins only. Store failed attempts locally even though they are hidden from that history.
- Include global milestones such as first cell/value entered, first row completed, first box completed, and first puzzle won.
- Include difficulty-specific achievements for wins/completions, best times, mistake-free and hint-free solves, and consecutive wins.
- Win-streak achievement milestones are 3, 5, 10, and 20 wins, then every 10 wins after that, with no maximum.
- Do not add currency or rank rewards.

## TODO

### Current scope

- Implement Home/Profile navigation and the screens listed under Requirements.
- Build the responsive Sudoku board and controls, including both input modes and all Rules above.
- Implement sequential levels beginning at Level 1, with 20 games per level in each difficulty mode. Advance after 20 wins and increase puzzle difficulty as levels rise within the selected mode, as described in Rules.
- Prepare, pre-rate, and bundle the puzzle catalog.
- Implement local saves, stats, achievements, hint limits, themes, number sizing, and Reset Progress.
- Keep core gameplay fully offline.
- Add Sentry for app error and crash tracking. Error reporting must be best-effort and must not block offline play.
- Use CodeRabbit to review implementation changes and pull requests; address actionable findings before merge.
- Do not add ads, an ad SDK, an ad placeholder, ad consent/configuration, premium purchases, or online gameplay dependencies. Sentry is allowed only for optional error telemetry; core play must remain fully functional offline.

### Deferred

- The fuller win experience and rewards shown in the reference: a dedicated results page with performance details, technique unlocks, weekly-best information, progress bonuses, and coin/rank rewards. Define the final result flow and reward rules in a later scope update.
- Home’s featured-content carousel, resource counters, event cards, and promotional modules.
- Daily challenges and unique daily trophies.
- Explore content and alternate Sudoku modes, including Ice Sudoku and Killer Sudoku.
- Battle destination, invitations, and multiplayer behavior.
- Seasonal events and medals.
- Daily check-ins, daily-play streaks, tournament ranking, and global rank.
- Currency, progress bonuses, weekly-best features, and technique proficiency.
- Strategy lessons/catalog with technique explanations, illustrated examples, and proficiency progress.
- Additional Settings options beyond the current core scope, including audio effects, vibration, notifications, dark mode selection, timer/remaining-number visibility, highlight controls, score/tournament display, and gameplay/celebration animations.
- Premium entry or purchases.
- Ads and their provider, audience, and consent setup.
- Google cloud saving and any other cross-device sync.

Local consecutive-win statistics and achievements remain in the current scope; daily-play streaks and tournament systems are deferred.

## Technical constraints

- Preserve the existing Expo/React Native stack and conventions. Inspect package.json before changing dependencies or app configuration.
- Before using Expo, EAS, or React Native APIs, read the Expo major version from package.json and consult its matching documentation at https://docs.expo.dev/versions/v<major>.0.0/. For other Expo topics, fetch https://docs.expo.dev/llms.txt and follow its links.
- Integrate Sentry using the setup supported by the project's Expo SDK version. Keep telemetry limited to error diagnostics; do not send puzzle contents or player-entered values.
- Use CodeRabbit for automated code review. Treat its findings as review input alongside the repository's lint and typecheck results.
- Use Expo Router for navigation. Routes belong in src/app/; keep components, hooks, and utilities outside route files.
- Use npx expo install for Expo-compatible dependencies, or bunx if the project uses Bun.
- If ios/ and android/ are generated by Continuous Native Generation, do not create or edit them by hand. Configure native behavior in app config and config plugins.
- Prefer recommended Expo modules and avoid adding dependencies unless needed.
- Use mobile-first layouts; keep the board responsive and support tablet landscape.
- Do not require network access for core gameplay.
- Run the repository's required lint and typecheck commands before declaring implementation complete. Do not claim checks were run unless they actually were.

## Completion checklist

- All requirements and rules in this document are implemented.
- Sentry error reporting is verified and does not block offline gameplay.
- CodeRabbit has reviewed implementation changes; actionable findings are resolved or documented.
- All six difficulties start playable offline puzzles.
- Each difficulty mode starts at Level 1, has sequential 20-game levels, advances after 20 wins, and increases puzzle difficulty as levels rise within that mode.
- Local progress survives backgrounding and relaunch; the timer pauses in the background.
- Profile, stats, achievements, history, hint balance, and Reset Progress work as specified.
- Phone portrait and tablet portrait/landscape layouts work.
- No deferred feature has been added.
- At completion, summarize changes, list changed files, report checks and results, and note remaining limitations or assumptions.
