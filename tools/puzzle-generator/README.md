# Puzzle Generator

This is a standalone TypeScript command-line app for authoring the mobile game's bundled Sudoku catalog. It is kept under `tools/` and does not run inside Expo or the mobile application.

## Run

From this directory, use `npm run build` followed by `node src/cli.mjs` (or `npm start`). By default, it generates **750 puzzles in each of the six Classic Mode pools (4,500 total)** with:
- **180° rotational symmetry** on every puzzle
- **Unique solution** enforcement (`countSolutions === 1`)
- **Minimum 2 clues per row, column, and 3×3 box** on Beginner and Easy
- **Technique-gated classification** across 17 canonical techniques (`logicSolved === true` required across all 6 modes, with strict empty-cell and score ranges by default)
- Export to `src/shared/data/catalog/` (`manifest.json` and `<mode>.json`) for lazy bundling with the mobile app

See [`../../docs/puzzle-rating.md`](../../docs/puzzle-rating.md) for the rating formula, technique order, and weights, and [`../../docs/sudoku_generation_rules.md`](../../docs/sudoku_generation_rules.md) for the generation rules, supported techniques, and current catalog breakdown.

## Common Commands

```bash
# Regenerate Classic Mode catalog (750 per mode, strict logicSolved + empty/score ranges)
node src/cli.mjs --count 750 --seed 20261217

# Grow Classic Mode pools later without changing existing puzzles/IDs (e.g. 750 -> 1,000)
node src/cli.mjs --count 1000 --seed 20261218 --append
```

## Notes

- IDs are deterministic 64-bit FNV-1a hashes of `<difficulty>:<81-char givens>` (optionally prefixed with `--id-prefix`).
- Pass `--relax-ranges` only when you want relaxed upper empty-cell cutoffs and to skip score-range gating during generation (`logicSolved === true` is still always required).
