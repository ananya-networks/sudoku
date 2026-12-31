# Sudoku Difficulty Modes & Generation Rules

The number of empty cells in a standard 9x9 Sudoku puzzle (81 total cells) gives a rough starting point for difficulty, **though empty cell count alone does not determine difficulty**. A puzzle with 50 empty cells can be much easier than one with 45 empty cells if the harder one requires advanced logical deductions instead of simple elimination.

---

## Difficulty Modes: Empty Cells & Required Techniques

*Note: Strict mode enforcement is enabled by default in `tools/puzzle-generator/` (both `generator.ts` and `rating.ts` reject `logicSolved === false` and enforce per-mode empty-cell and score ranges).*

| Difficulty Mode | Empty Cells (out of 81) | Given Clues | Score Range | Solving Techniques Required |
| :--- | :--- | :--- | :--- | :--- |
| **Beginner** | `30 – 36` | `45 – 51` | `180 – 400` | **Full House / Last Digit**, **Naked Singles** (cell has only one possible number left). |
| **Easy** | `30 – 43` | `38 – 51` | `550 – 1,200` | Beginner rules + **Hidden Singles** (number can only go in one cell within a row, column, or box). |
| **Medium** | `36 – 49` | `32 – 45` | `1,150 – 2,600` | Easy rules + **Locked Candidates** (Pointing/Claiming) and **Naked Pairs**. |
| **Hard** | `44 – 51` | `30 – 37` | `1,800 – 3,300` | Medium rules + **Naked Triples**, **Hidden Pairs**, and **Hidden Triples**. |
| **Expert** | `47 – 54` | `27 – 34` | `2,600 – 4,800` | Hard rules + **X-Wing**, **Skyscraper**, **XY-Wing**, and **Unique Rectangle (Type 1)**. |
| **Extreme** | `50 – 57` | `24 – 31` | `3,500 – 7,500` | Expert rules + **W-Wing**, **XYZ-Wing**, **Swordfish**, and **Jellyfish** (`logicSolved: true` only). |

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
* **Hard / Expert / Extreme:** The generator keeps removing cells until the puzzle **cannot** be solved by lower-tier techniques and strictly forces the player to use that mode's signature logic (e.g., Naked Triple / Hidden Pair / Hidden Triple for Hard; X-Wing / Skyscraper / XY-Wing / Unique Rectangle for Expert; W-Wing / XYZ-Wing / Swordfish / Jellyfish for Extreme). **Stalled puzzles (`logicSolved: false`) are discarded** across all modes, including Extreme.

### 3. Apply Symmetry (Visual Quality)
* Most high-quality Sudoku generators remove cells in **180-degree rotational symmetry** (if you remove cell `(r, c)`, you also remove `(8-r, 8-c)`).
* This makes the generated grid look balanced and intentional to the player.

### 4. Restrict Minimum Clues per Row/Column/Box (Beginner–Easy)
* For Beginner and Easy modes, avoid leaving an entire 3x3 box, row, or column completely empty (or with only 1 clue), as it tends to frustrate newer players even if the puzzle is technically solvable.

---

## Supported Techniques (Tag & Mode)

The offline solver in `tools/puzzle-generator/src/techniques.ts` applies these **17 canonical techniques** in exact order:

| Technique | Tag | Mode |
| :--- | :--- | :--- |
| Full House | `full-house` | Beginner |
| Naked Single | `naked-single` | Beginner |
| Hidden Single | `hidden-single` | Easy |
| Pointing Pair / Triple | `pointing` | Medium |
| Box/Line Reduction | `claiming` | Medium |
| Naked Pair | `naked-pair` | Medium |
| Naked Triple | `naked-triple` | Hard |
| Hidden Pair | `hidden-pair` | Hard |
| Hidden Triple | `hidden-triple` | Hard |
| X-Wing | `x-wing` | Expert |
| Skyscraper | `skyscraper` | Expert |
| Swordfish | `swordfish` | Extreme |
| XY-Wing | `xy-wing` | Expert |
| XYZ-Wing | `xyz-wing` | Extreme |
| Unique Rectangle (Type 1) | `unique-rectangle` | Expert |
| Jellyfish | `jellyfish` | Extreme |
| W-Wing | `w-wing` | Extreme |

---

## Technique Caps (750-Puzzle Bank)

Configured in `TECHNIQUE_CAPS_AT_750` inside `tools/puzzle-generator/src/generator.ts` to prevent repetition:

- **Hard (`750`):** `naked-triple` `410` (~55%), `hidden-pair` `265` (~35%), `hidden-triple` `75` (~10%)
- **Expert (`750`):** `x-wing` `265` (~35%), `skyscraper` `225` (30%, lowered from 55%), `xy-wing` `190` (~25%), `unique-rectangle` `75` (~10%)
- **Extreme (`750`, `logicSolved: true` only):** `w-wing` `320` (scaled from 35%), `xyz-wing` `270` (scaled from 30%), `swordfish` `160` (scaled from 20%), `jellyfish` `15` (≤ 2% hard cap)

*Note: During the 2026-12-31 migration/backfill from the previous catalog, strict `logicSolved: true`, empty-cell ranges, score ranges, and hard caps on `hidden-triple` (`75`), `x-wing` (`265`), `skyscraper` (`225`), `xy-wing` (`190`), `unique-rectangle` (`75`), `swordfish` (`160`), and `jellyfish` (`15`) were enforced while rare caps (`naked-triple`, `hidden-pair`, `w-wing`, `xyz-wing`) were relaxed so all 4,500 puzzles completed cleanly.*

---

## Current Classic Catalog Breakdown

Latest migration & backfill (verified with `tools/puzzle-generator/src/verify.mjs`, manifest seeds `[20261217, 20261231, 20271231]`): **4,500 Classic puzzles** (`solutionCount: 1`, `logicSolved: true` across all 6 modes). Soundness check passed: **25,660** intermediate candidate eliminations checked, **0** false eliminations.

| Mode | Count | Empty Range *(Avg)* | Score Range *(Median)* | Logic-Solved | Hardest Technique Breakdown |
| :--- | ---: | :--- | :--- | ---: | :--- |
| **Beginner** | `750` | `30–36` *(33.2)* | `187–367` *(262)* | `750` | `naked-single`: 750 |
| **Easy** | `750` | `30–43` *(41.2)* | `587–1,157` *(782)* | `750` | `hidden-single`: 750 |
| **Medium** | `750` | `36–49` *(47.7)* | `1,174–2,331` *(1,450)* | `750` | `pointing`: 494, `naked-pair`: 142, `claiming`: 114 |
| **Hard** | `750` | `44–51` *(49.9)* | `1,810–3,278` *(2,107.5)* | `750` | `naked-triple`: 635, `hidden-pair`: 102, `hidden-triple`: 13 |
| **Expert** | `750` | `47–54` *(51.7)* | `2,600–4,623` *(2,805.5)* | `750` | `x-wing`: 260, `skyscraper`: 225, `xy-wing`: 190, `unique-rectangle`: 75 |
| **Extreme** | `750` | `50–57` *(52.8)* | `3,500–6,654` *(3,779.5)* | `750` | `w-wing`: 615, `xyz-wing`: 123, `swordfish`: 12 |

---

## TODO — Heavy / Fallback Techniques

These advanced techniques are not yet implemented. The Classic catalog currently rejects stalled puzzles (`logicSolved === false`); adding these techniques later will enable even harder fully logic-solved Extreme puzzles:

* [ ] **2-String Kite:** Single-digit strong-link pattern not yet implemented.
* [ ] **XY-Chain:** Multi-cell bivalue chain not yet implemented.
* [ ] **Nishio:** Treat logical-solver stall (`logicSolved === false` with a verified unique solution) as the fallback representation until an explicit Nishio solver step is added.
* [ ] **Alternating Inference Chains (AIC):** Deferred; requires a general strong/weak-link graph engine.
* [ ] **Forcing Chains:** Deferred; multi-branch propagation adds complexity and slows batch generation.