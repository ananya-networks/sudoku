# Sudoku Earned-Points & Streak Scoring System

## Overview

The Sudoku scoring system is designed to reward **difficulty, accuracy, and momentum** while staying fair and stress-free. Players earn points from the puzzle itself, build extra points through fast consecutive correct moves, and **never lose points they have already banked** when they pause to think.

---

## How Points Are Earned

1. **Base Score (by Difficulty):** Every puzzle starts with a fixed foundation based on how hard it is—ranging from **100 points** on Beginner up to **1,200 points** on Extreme.
2. **Empty Cells Bonus:** Each blank cell you have to solve adds **5 points**, so puzzles with fewer starting clues naturally pay out more.
3. **Perfect Win Bonus:** Finishing the entire board with **zero mistakes** awards an extra **100 points**.
4. **Mistake Penalty:** Every invalid digit entry subtracts **10 points** from the final total.
5. **Minimum Score Guarantee:** Even on a rough game with many mistakes, a completed puzzle can never drop below **50 points**.

| Difficulty | Base Score | Streak Time Window |
| :--- | :--- | :--- |
| **Beginner** | `100` | `10 seconds` |
| **Easy** | `200` | `10 seconds` |
| **Medium** | `400` | `15 seconds` |
| **Hard** | `650` | `25 seconds` |
| **Expert** | `900` | `30 seconds` |
| **Extreme** | `1200` | `30 seconds` |

---

## How the Streak / Combo Bonus Works

The streak system rewards quick, accurate bursts without punishing slower, thoughtful play:

* **Building a Streak:** Each time you place a correct digit within the difficulty's time window after your previous correct move, your streak grows. The first move starts the streak (`+0`), the second adds `+20`, the third adds `+40`, the fourth adds `+60`, the fifth adds `+80`, and every move after that caps at **`+100`**.
* **Difficulty-Scaled Time Windows:** Because harder grids take longer to deduce, players get **10 seconds** per move on Beginner/Easy, **15 seconds** on Medium, **25 seconds** on Hard, and **30 seconds** on Expert/Extreme.
* **Banked Points Are Always Safe:** If you take longer than the time window—or make a mistake—your streak multiplier simply resets back to the start for your *next* move. Every combo point you already earned stays locked into your total.
* **Calm Visual Feedback:** Each bonus move floats a small `+20`, `+40`, etc. badge up into your score counter, and if the timer runs out, the streak ring fades out gently rather than flashing a warning.

---

## Fairness & Tournament Integrity

* **Pausing the App:** If you switch apps or pause the game, both your elapsed timer and your streak window pause with you so you never lose a streak by stepping away.
* **Tie-Breaking:** Elapsed time does **not** reduce your score—it is only used as a tie-breaker on Global, National, and Group leaderboards when two players share the exact same score.
* **Server Verification:** When a tournament puzzle is finished, the server verifies the completed grid against the official solution, ensures the puzzle hasn't already been scored for that player, caps the bonus at the maximum possible for that board, and adds the verified score to the player's cumulative season total.

---

## Example: Hard Mode Puzzle

### Game Setup
* **Difficulty:** `Hard`
* **Base Score:** `650 points`
* **Empty Cells:** `50` (`50 × 5 = +250 points`)
* **Streak Time Window:** `25 seconds`

### First 10 Moves

| Move # | Action | Time Since Last Move | Streak Status | Move Bonus | Banked Combo Total | What Happens |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **1** | Placed `3` (Correct) | — (First move) | 1 in a row | `+0` | **0** | Streak ring starts gently at 25s |
| **2** | Placed `8` (Correct) | `12s` (within 25s) | 2 in a row | **`+20`** | **20** | Floating `+20` badge flies to score |
| **3** | Placed `1` (Correct) | `18s` (within 25s) | 3 in a row | **`+40`** | **60** | Floating `+40` badge flies to score |
| **4** | Placed `6` (Correct) | `9s` (within 25s) | 4 in a row | **`+60`** | **120** | Floating `+60` badge flies to score |
| **5** | Placed `4` (Correct) | `40s` (over 25s) | Resets to 1 | `+0` | **120** *(kept!)* | Ring fades softly; **120 pts stay safe** |
| **6** | Placed `9` (Correct) | `15s` (within 25s) | 2 in a row | **`+20`** | **140** | Fresh streak builds; floating `+20` badge |
| **7** | Placed `2` (**Wrong**) | `7s` | Resets to 0 | **`-10` penalty** | **140** *(kept!)* | Mistake recorded; **140 pts stay safe** |
| **8** | Placed `2` (Correct) | `5s` | 1 in a row | `+0` | **140** | Fresh streak starts |
| **9** | Placed `7` (Correct) | `11s` (within 25s) | 2 in a row | **`+20`** | **160** | Floating `+20` badge |
| **10** | Placed `5` (Correct) | `14s` (within 25s) | 3 in a row | **`+40`** | **200** | Floating `+40` badge |

### Final Score Calculation

Suppose the player completes the remaining **40 empty cells** calmly with no additional streaks or mistakes (finishing with **1 mistake** and **200 banked combo points**):

* **Base Score (Hard):** `650`
* **Empty Cells Bonus (`50 × 5`):** `+250`
* **Mistake Penalty (`1 × -10`):** `-10`
* **Banked Combo Bonus:** `+200`
* **Perfect Win Bonus:** `+0` *(since 1 mistake was made)*
* **Final Verified Score:** **`1,090 points`**