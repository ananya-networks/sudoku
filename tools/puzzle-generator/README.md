# Puzzle Generator

This is a standalone TypeScript command-line app for authoring the mobile game's bundled Sudoku catalog and separate Daily Challenge / Tournament pools. It is kept under `tools/` and does not run inside Expo or the mobile application.

## Run

From this directory, use `npm run build` followed by `node src/cli.mjs` (or `npm start`). By default, it generates **750 puzzles in each of the six Classic Mode pools (4,500 total)** with:
- **180° rotational symmetry** on every puzzle
- **Unique solution** enforcement (`countSolutions === 1`)
- **Minimum 2 clues per row, column, and 3×3 box** on Beginner and Easy
- **Technique-gated classification** across 17 canonical techniques (with `logicSolved === true` required for Beginner–Expert, and `logicSolved === false` allowed for Extreme)
- Export to `src/shared/data/catalog/` (`manifest.json` and `<mode>.json`) for lazy bundling with the mobile app

See [`../../docs/puzzle-rating.md`](../../docs/puzzle-rating.md) for the rating formula, technique order, and weights, and [`../../docs/sudoku_generation_rules.md`](../../docs/sudoku_generation_rules.md) for the generation rules, supported techniques, and current catalog breakdown.

## Common Commands

```bash
# Regenerate Classic Mode catalog (750 per mode, technique-gated)
node src/cli.mjs --count 750 --seed 20261217 --relax-ranges

# Grow Classic Mode pools later without changing existing puzzles/IDs (e.g. 750 -> 1,000)
node src/cli.mjs --count 1000 --seed 20261218 --relax-ranges --append

# Generate 100 Daily Challenge puzzles excluded from Classic Mode
node src/cli.mjs --flat-count 100 --seed 20261229 --relax-ranges --id-prefix daily \
  --exclude ../../src/shared/data/catalog --output catalog-extra/daily-puzzles.json

# Generate 50 Tournament puzzles excluded from Classic Mode and Daily
node src/cli.mjs --flat-count 50 --seed 20261230 --relax-ranges --id-prefix tournament \
  --exclude ../../src/shared/data/catalog --exclude catalog-extra/daily-puzzles.json \
  --output catalog-extra/tournament-puzzles.json
```

## Notes

- IDs are deterministic 64-bit FNV-1a hashes of `<difficulty>:<81-char givens>` (optionally prefixed with `--id-prefix`, e.g. `daily-` / `tournament-`).
- Omit `--relax-ranges` to enforce strict empty-cell range cutoffs per mode from `docs/sudoku_generation_rules.md` (note: strict `60–64` empty symmetric Expert/Extreme pools take significantly longer to generate).
- Daily Challenge and Tournament pools under `tools/puzzle-generator/catalog-extra/` are **not** bundled into the Version 1 mobile app.
