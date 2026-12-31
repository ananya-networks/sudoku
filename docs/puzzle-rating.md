# Puzzle Rating Method

The bundled catalog stores a deterministic rating for each puzzle. Its method identifier is `solver-effort+techniques+candidate-pressure-v3`. The score combines three signals: the rating solver's applied techniques, the number of candidates available at the start, and the work needed to prove that the puzzle has exactly one solution.

## Score formula

```text
score = modeBase
      + techniqueScore
      + (initialCandidateCount × 3)
      + forcedPlacements
      + (searchNodes × 2)
      + (branchDepth × 25)
```

`modeBase` keeps mode tiers monotonic (`Beginner: 0`, `Easy: 300`, `Medium: 700`, `Hard: 1200`, `Expert: 1800`, `Extreme: 2600`). `initialCandidateCount` is the sum of candidate digits across all empty cells before any player entries. More initial possibilities add more candidate-pressure points.

The technique component is calculated as:

```text
techniqueScore = Σ (technique weight × number of times applied)
```

| Technique | Weight | Mode Tier |
| --- | ---: | --- |
| Full House | 1 | Beginner |
| Naked Single | 2 | Beginner |
| Hidden Single | 3 | Easy |
| Pointing | 5 | Medium |
| Claiming | 5 | Medium |
| Naked Pair | 6 | Medium |
| Naked Triple | 7 | Hard |
| Hidden Pair | 8 | Hard |
| Hidden Triple | 9 | Hard |
| X-Wing | 10 | Expert |
| Skyscraper | 11 | Expert |
| Swordfish | 12 | Extreme |
| XY-Wing | 13 | Expert |
| XYZ-Wing | 14 | Extreme |
| Unique Rectangle (Type 1) | 14 | Expert |
| Jellyfish | 16 | Extreme |
| W-Wing | 16 | Extreme |

Each successful application of a technique adds one to its application count. For placements, that is one placed value. For elimination techniques, an application is one successful candidate-elimination step made by the solver.

## Search effort

The uniqueness checker uses a recursive solver that selects an empty cell with the fewest candidates:

- **Forced placements** count visits where the selected cell has one candidate. Placements encountered on explored branches are counted too.
- **Search nodes** count decision points where the selected cell has multiple candidates and the solver must try alternatives. Failed branches count because they are part of the proof.
- **Branch depth** is the greatest number of nested guess decisions reached on one route. Deductions between guesses do not increase depth.

The checker stops after finding two solutions. A catalog puzzle is accepted only when it finds exactly one.

The technique solver applies the 17 canonical techniques in the exact table order above. The `techniques` array stores each technique ID once, in its first-use order. `hardestTechnique` is the highest-ranked technique used from that ordered list. All Classic Mode puzzles must satisfy `logicSolved === true`; stalled boards (including step-0 stalls where no canonical technique applies) are discarded by the generator.

## Difficulty modes and interpretation

Every generated puzzle has **180° rotational symmetry** and **exactly one unique solution**. Beginner and Easy puzzles also require at least **2 clues in every row, column, and 3×3 box**.

Difficulty modes are assigned by **technique tier** and bounded by strict empty-cell and score ranges (`Beginner: 30–36 / 180–400`, `Easy: 30–43 / 550–1,200`, `Medium: 36–49 / 1,150–2,600`, `Hard: 44–51 / 1,800–3,300`, `Expert: 47–54 / 2,600–4,800`, `Extreme: 50–57 / 3,500–7,500`) so difficulty climbs smoothly without excessive overlap:
- **All six modes (Beginner–Extreme):** require `logicSolved === true`, a matching `hardestTechnique` tier, and an empty count and score within the mode's configured bounds.

Classic Mode stores **750 puzzles per mode (4,500 total)** under `src/shared/data/catalog/`. See [`sudoku_generation_rules.md`](./sudoku_generation_rules.md) for the current catalog breakdown.

The score is a repeatable generator estimate, not a predicted solving time. The exported mobile catalog keeps `rating.score`, `rating.techniques`, `rating.hardestTechnique`, and `solutionCount: 1`; detailed diagnostics such as candidate counts, individual technique counts, logic-solver completion, search-node count, and branch depth stay in the generator.
