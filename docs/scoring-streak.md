# Sudoku Earned-Points & Streak Scoring System

## Overview

The Sudoku scoring system is designed to reward **difficulty, accuracy, and momentum** while staying fair and stress-free. Players earn points from the puzzle itself, build extra points through fast consecutive correct moves, and **never lose points they have already banked** when they pause to think.

---

## How Points Are Earned

1. **Starting Score:** Every puzzle starts at **`0` points** and climbs as you solve cells and build streaks.
2. **Points per Valid Cell (by Difficulty):** Each time you place a valid digit in an editable cell not yet credited or hinted (`creditedStreakCellKeys`), you earn a difficulty-scaled cell score (`50 × difficulty tier`): **50 points** on Beginner up to **300 points** on Extreme. Harder modes award more points per cell.
3. **Smart Hint:** Placing a digit with Smart Hint awards **`+0` points** and marks that cell in `creditedStreakCellKeys` so erasing and re-entering it later earns `+0` points and `+0` combo bonus.
4. **Auto Complete *(UI out of scope in Version 1)*:** When domain `finishAutoComplete` solves the remaining board, it awards **Points per Valid Cell** for each remaining uncredited empty/invalid cell (no streak bonus).
5. **Perfect Win Bonus:** Completing the entire board with **zero mistakes and zero Smart Hints used** (`mistakes === 0 && hintsUsed === 0`, including qualifying Auto Complete wins) awards a constant mode-based bonus.
6. **Mistake Penalty:** Every invalid digit entry subtracts **10 points** from the score.
7. **Minimum Score Floor:** A puzzle score can never drop below **0 points**.
8. **Elapsed Time:** Elapsed time does **not** reduce score.

| Difficulty | Multiplier | Points / Valid Cell | Target Empty Cells | Example Base Total | Streak Time Window | Perfect Win Bonus |
| :--- | :---: | ---: | ---: | ---: | ---: | ---: |
| **Beginner** | `1×` | **`50`** | `25` | `1,250` | `15 seconds` | `+50` |
| **Easy** | `2×` | **`100`** | `30` | `3,000` | `30 seconds` | `+100` |
| **Medium** | `3×` | **`150`** | `35` | `5,250` | `60 seconds` | `+150` |
| **Hard** | `4×` | **`200`** | `40` | `8,000` | `90 seconds` | `+200` |
| **Expert** | `5×` | **`250`** | `45` | `11,250` | `120 seconds` | `+250` |
| **Extreme** | `6×` | **`300`** | `50` | `15,000` | `180 seconds` | `+300` |

---

## How the Streak / Combo Bonus Works

The streak system rewards quick, accurate bursts without punishing slower, thoughtful play:

* **Tracked Session State:** Track `bonusScore` (total bonus points earned from Streak / Combo moves and Perfect Win bonus; starts at `0`), `streakCount` (starts at `0`), `lastCorrectElapsedSeconds` (starts at `null`), and the set of cells already credited/hinted for cell & streak scoring (`creditedStreakCellKeys`) inside the active session (persisted in SQLite `v1_active_game` so relaunching mid-puzzle preserves bonus totals, streak window continuity, and anti-farming protection; `undoStack` remains in-memory only). `bonusScore` is preserved on Undo and shown on the Win screen below the metrics card (`+N PTS` / `Added to Score`) when greater than `0`.
* **Building a Streak (`elapsedSeconds` delta):** Each time a player places a valid digit in a cell not yet credited or hinted (`creditedStreakCellKeys`) within `elapsedSeconds - lastCorrectElapsedSeconds <= Streak Time Window` after the previous valid move, `streakCount` increments by `1`. Move 1 starts the streak (`+0`), move 2 adds `+20`, move 3 adds `+40`, move 4 adds `+60`, move 5 adds `+80`, and move 6+ caps at **`+100`** per move (`min(100, (streakCount - 1) * 20)`). Each cell can contribute to cell and combo scoring only once per session, preventing Undo/Erase or Smart Hint/Erase farming while preserving `streakCount` across legitimate fixes.
* **Difficulty-Scaled Time Windows:** Because harder grids take longer to deduce, players get **15 seconds** per move on Beginner, **30 seconds** on Easy, **60 seconds** on Medium, **90 seconds** on Hard, **120 seconds** on Expert, and **180 seconds** on Extreme.
* **Banked Points Are Always Safe:** If you take longer than the time window (`> window`), `streakCount` resets to `1` (`+0` combo) while still earning the cell's base points. If you make an invalid move (mistake), `streakCount` resets to `0`, `lastCorrectElapsedSeconds` clears to `null`, and `-10` applies (subject to the `0`-point floor). Every combo point already earned stays locked in `score`.
* **Non-Streak Actions (`Undo`, `Erase`, `Smart Hint`, and `Auto Complete`):** Leave `streakCount` and `lastCorrectElapsedSeconds` unchanged without adding combo points (`Undo` restores board/entries, notes, mistakes, and selected cell from its undo frame without altering `score`, `bonusScore`, `streakCount`, `lastCorrectElapsedSeconds`, or `creditedStreakCellKeys`, so previously earned points are never lost and re-entering an undone cell earns `+0`; `Smart Hint` awards `+0` cell points and marks the hinted cell in `creditedStreakCellKeys` so erasing and re-entering it earns `+0` cell/combo points; `Auto Complete` awards `Points / Valid Cell` for remaining uncredited cells without combo points).
* **Floating Score Popup Animation:** When a player places a valid digit in a cell not yet credited or hinted (`creditedStreakCellKeys`) and earns points (`totalPoints > 0`), show a compact floating popup anchored just below the placed digit (e.g., `+200`, `+220`, `+400`):
  * **Visual style:** Compact bold `14px` (`800`), tabular numerals, readable theme blue (`colors.highlightText`), inside a crisp `colors.surface` rounded pill backing (`borderRadius: 6`) so it stays legible over grid lines and pencil notes across light and dark themes, `pointerEvents: 'none'`, rendered above the board (`zIndex: 30`, unclipped even on row 0).
  * **Motion (`750ms`, ease-out cubic):** Appears sharply just below the placed digit (`0%` opacity `0.9`, scale `0.85`), settles to full opacity & scale `1.0` (`15%`–`60%` hold so the player can read it comfortably), then gently lifts (`-12px`), shrinks slightly (`0.85`), and fades out (`100%` opacity `0`).
  * **Non-scoring actions:** No popup for already-credited cells, Smart Hint (`+0`), mistakes, Undo, Erase, Pencil/Auto Notes toggles, or cell selection.
  * **Accessibility / Reduced Motion:** When reduced motion is enabled, display the popup briefly without scaling or vertical travel.
  * **In-memory only:** Score popups are transient UI feedback (never persisted to SQLite or stored inside `undoStack`).
  * **Streak ring decay *(planned UI polish)*:** If the streak timer runs out, gently fading a streak ring remains future polish.

---

## Fairness & Tournament Integrity

* **Pausing the App:** If you switch apps or pause the game, both your elapsed timer and your streak window pause with you so you never lose a streak by stepping away.
* **Tie-Breaking:** Elapsed time does **not** reduce your score—it is only used as a tie-breaker on Global, National, and Group leaderboards when two players share the exact same score.
* **Server Verification:** When a tournament puzzle is finished, the server verifies the completed grid against the official solution, ensures the puzzle hasn't already been scored for that player, caps the bonus at the maximum possible for that board, and adds the verified score to the player's cumulative season total.

---

## Example: Hard Mode Puzzle

### Game Setup
* **Difficulty:** `Hard` (`4×` multiplier → **`+200 points`** per valid cell)
* **Starting Score:** `0`
* **Empty Cells:** `50` (`50 × 200 = +10,000 points` base)
* **Streak Time Window:** `90 seconds`

### First 10 Moves

| Move # | Action | Time Since Last Move | Streak Status | Cell + Combo | Running Score | Banked Combo Total | What Happens |
| :--- | :--- | :--- | :--- | :--- | ---: | ---: | :--- |
| **1** | Placed `3` (Correct) | — (First move) | 1 in a row | `+200` + `+0` | **200** | **0** | Streak ring starts gently at 90s |
| **2** | Placed `8` (Correct) | `12s` (within 90s) | 2 in a row | `+200` + **`+20`** | **420** | **20** | Floating `+20` badge flies to score |
| **3** | Placed `1` (Correct) | `18s` (within 90s) | 3 in a row | `+200` + **`+40`** | **660** | **60** | Floating `+40` badge flies to score |
| **4** | Placed `6` (Correct) | `9s` (within 90s) | 4 in a row | `+200` + **`+60`** | **920** | **120** | Floating `+60` badge flies to score |
| **5** | Placed `4` (Correct) | `105s` (over 90s) | Resets to 1 | `+200` + `+0` | **1,120** | **120** *(kept!)* | Ring fades softly; **120 pts stay safe** |
| **6** | Placed `9` (Correct) | `15s` (within 90s) | 2 in a row | `+200` + **`+20`** | **1,340** | **140** | Fresh streak builds; floating `+20` badge |
| **7** | Placed `2` (**Wrong**) | `7s` | Resets to 0 | **`-10` penalty** | **1,330** | **140** *(kept!)* | Mistake recorded; **140 pts stay safe** |
| **8** | Placed `2` (Correct) | `5s` | 1 in a row | `+200` + `+0` | **1,530** | **140** | Fresh streak starts |
| **9** | Placed `7` (Correct) | `11s` (within 90s) | 2 in a row | `+200` + **`+20`** | **1,750** | **160** | Floating `+20` badge |
| **10** | Placed `5` (Correct) | `14s` (within 90s) | 3 in a row | `+200` + **`+40`** | **1,990** | **200** | Floating `+40` badge |

### Final Score Calculation

Suppose the player completes the remaining **41 empty cells** calmly with no additional streaks or mistakes (finishing with **1 mistake** and **200 banked combo points**):

* **Valid Cells (`50 × 200`):** `10,000`
* **Mistake Penalty (`1 × -10`):** `-10`
* **Banked Combo Bonus:** `+200`
* **Perfect Win Bonus:** `+0` *(since 1 mistake was made)*
* **Final Verified Score:** **`10,190 points`**