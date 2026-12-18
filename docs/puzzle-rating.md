# Puzzle Rating Method

The bundled catalog stores a deterministic rating for each puzzle. Its method identifier is `solver-effort+techniques+candidate-pressure-v2`. The score combines three signals: the rating solver's applied techniques, the number of candidates available at the start, and the work needed to prove that the puzzle has exactly one solution.

## Score formula

```text
score = techniqueScore
      + (initialCandidateCount × 5)
      + forcedPlacements
      + (searchNodes × 10)
      + (branchDepth × 100)
```

`initialCandidateCount` is the sum of candidate digits across all empty cells before any player entries. More initial possibilities add more candidate-pressure points.

The technique component is calculated as:

```text
techniqueScore = Σ (technique weight × number of times applied)
```

| Technique | Weight |
| --- | ---: |
| Full House | 1 |
| Naked Single | 2 |
| Hidden Single | 3 |
| Hidden Pair | 5 |
| Naked Pair | 5 |
| Pointing | 6 |
| Claiming | 6 |
| Naked Triple | 7 |
| Hidden Triple | 8 |
| X-Wing | 9 |
| XY-Wing | 10 |
| Swordfish | 11 |

Each successful application of a technique adds one to its application count. For placements, that is one placed value. For elimination techniques, an application is one successful candidate-elimination step made by the solver.

## Search effort

The uniqueness checker uses a recursive solver that selects an empty cell with the fewest candidates:

- **Forced placements** count visits where the selected cell has one candidate. Placements encountered on explored branches are counted too.
- **Search nodes** count decision points where the selected cell has multiple candidates and the solver must try alternatives. Failed branches count because they are part of the proof.
- **Branch depth** is the greatest number of nested guess decisions reached on one route. Deductions between guesses do not increase depth.

The checker stops after finding two solutions. A catalog puzzle is accepted only when it finds exactly one. Dead ends do not add a search node or increase branch depth on their own, though the guess decisions that led to them remain counted.

The technique solver applies the canonical techniques in this order: Full House, Naked Single, Hidden Single, Hidden Pair, Naked Pair, Naked Triple, Hidden Triple, Pointing, Claiming, X-Wing, Swordfish, and XY-Wing. The `techniques` array stores each technique ID once, in its first-use order. `hardestTechnique` is the highest-ranked technique used from that ordered list. If the technique solver stalls, `logicSolved` is false in generator diagnostics; the uniqueness checker still validates the puzzle and measures its search effort.

## Difficulty modes and interpretation

The difficulty mode is assigned separately from the score using the catalog's target number of empty cells: Beginner 25, Easy 30, Medium 35, Hard 40, Expert 45, and Extreme 50. Puzzles in each mode remain in one pool, and the score provides variation within that pool.

The score is a repeatable generator estimate, not a predicted solving time. It is useful for comparing puzzles produced by this version of the solver. The exported mobile catalog keeps `score`, `techniques`, and `hardestTechnique`; detailed diagnostics such as candidate counts, individual technique counts, logic-solver completion, search-node count, and branch depth stay in the generator.
