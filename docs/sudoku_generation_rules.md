# Sudoku Difficulty Modes & Generation Rules

The number of empty cells in a standard 9x9 Sudoku puzzle (81 total cells) gives a rough starting point for difficulty, **though empty cell count alone does not determine difficulty**. A puzzle with 50 empty cells can be much easier than one with 45 empty cells if the harder one requires advanced logical deductions instead of simple elimination.

---

## Difficulty Modes: Empty Cells & Required Techniques

*Note: Cell counts vary slightly across different Sudoku apps and websites; the ranges below reflect typical industry standards. In Version 1, `tools/puzzle-generator/` gates modes primarily by solved technique tier (with `--relax-ranges` enabled by default when regenerating the 750-per-mode symmetric catalog) so empty-cell counts serve as guidance rather than hard cutoffs.*

| Difficulty Mode | Empty Cells (out of 81) | Given Clues | Solving Techniques Required |
| :--- | :--- | :--- | :--- |
| **Beginner** | ~30 – 36 | 45 – 51 | **Full House / Last Digit** (only one empty cell in a row, column, or 3x3 box), **Naked Singles** (a cell has only one possible number left). |
| **Easy** | ~36 – 43 | 38 – 45 | Beginner rules + **Hidden Singles** (a number can only go in one specific cell within a row, column, or box, even if that cell has other candidates). |
| **Medium** | ~43 – 49 | 32 – 38 | Easy rules + **Locked Candidates** (Pointing Pairs/Box-Line Reduction) and **Naked Pairs** (two cells share the exact same two candidates). |
| **Hard** | ~48 – 54 | 27 – 33 | Medium rules + **Naked Triples**, **Hidden Pairs/Triples**, and basic **X-Wing**. |
| **Expert** | ~52 – 57 | 24 – 29 | Hard rules + **Skyscraper**, **Swordfish**, and **XY-Wing (Y-Wing)**. |
| **Extreme** | ~55 – 61 | 20 – 26 | Expert rules + **XYZ-Wing**, **Unique Rectangles**, **Jellyfish**, **W-Wing**, **Alternating Inference Chains (AIC)**, **Forcing Chains**, or **Nishio** (trial and error/bifurcation). |

---

## Core Rules to Apply When Generating Each Mode

To build a reliable Sudoku generator, simply removing random cells won't guarantee the right difficulty. Apply these rules during generation:

### 1. Enforce a Unique Solution (All Modes)
* Every valid Sudoku puzzle must have **exactly one solution**.
* After removing each cell (or pair of symmetrical cells), run a fast backtracking solver to confirm the puzzle cannot be solved in two different ways. If it creates a second solution, restore that cell and try another.
* Record `solutionCount: 1` on every exported puzzle whose uniqueness has been verified so the mobile app can validate entries, hints, and Auto Complete directly against `referenceSolution` in O(1) without running `findCompatibleCompletion` backtracking (falling back to `findCompatibleCompletion` when `solutionCount` is absent or not `1`, or when `referenceSolution` is missing/invalid).
* *Note: The mathematical minimum number of clues required for a unique 9x9 Sudoku is **17**, meaning the maximum possible empty cells is **64**.*

### 2. Grade by Solver Technique, Not Just Empty Cells
Write a rule-based human solver (separate from your backtracking solver) that tries techniques in order of difficulty—from *Naked Singles* up to *Forcing Chains*.
* **Beginner / Easy:** The puzzle is valid for this mode only if your human solver can finish it **using only Singles** (no pairs, triples, or wings required).
* **Medium:** The puzzle must require **at least one** Locked Candidate (Pointing/Claiming) or Naked Pair to solve, and must not require anything harder.
* **Hard / Expert / Extreme:** The generator keeps removing cells until the puzzle **cannot** be solved by lower-tier techniques and strictly forces the player to use that mode's signature logic (e.g., Naked Triple / Hidden Pair / X-Wing for Hard; Skyscraper / Swordfish / XY-Wing for Expert; XYZ-Wing / Unique Rectangle / W-Wing / Jellyfish / chains for Extreme).

### 3. Apply Symmetry (Visual Quality)
* Most high-quality Sudoku generators remove cells in **180-degree rotational symmetry** (if you remove cell `(r, c)`, you also remove `(8-r, 8-c)`).
* This makes the generated grid look balanced and intentional to the player.

### 4. Restrict Minimum Clues per Row/Column/Box (Beginner–Easy)
* For Beginner and Easy modes, avoid leaving an entire 3x3 box, row, or column completely empty (or with only 1 clue), as it tends to frustrate newer players even if the puzzle is technically solvable.

---

## TODO — Heavy / Fallback Techniques

These advanced Extreme-tier techniques are deferred to TODO; until implemented, puzzles where the logical solver stalls (while still passing uniqueness) can be classified via fallback (`logicSolved === false`):

* [ ] **Nishio:** Treat logical-solver stall (`logicSolved === false` with a verified unique solution) as the fallback representation until an explicit Nishio solver step is added.
* [ ] **Alternating Inference Chains (AIC):** Deferred; requires a general strong/weak-link graph engine.
* [ ] **Forcing Chains:** Deferred; multi-branch propagation adds complexity and slows batch generation.