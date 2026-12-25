# Puzzle Generator

This is a standalone TypeScript command-line app for authoring the mobile game's bundled Sudoku catalog. It is kept under `tools/` and does not run inside Expo or the mobile application.

## Run

From this directory, use `npm start`. By default, this generates 1,500 puzzles in each of the six difficulty pools, validates the givens and reference solutions, checks each puzzle has one solution, applies the canonical technique solver, calculates a deterministic rating, and exports the compact per-mode catalog to `src/shared/data/catalog/` (`manifest.json` and `<mode>.json`) for lazy bundling with the mobile app. TypeScript is provided by the repository's development dependencies.

The exported catalog has stable content-derived puzzle IDs and contains only the fields needed by the mobile game: geometry, mode, givens, reference solution, rating score, technique tags, and hardest technique. Full generation diagnostics such as search-node counts remain in the generator and are not bundled with the app.

See [`../../docs/puzzle-rating.md`](../../docs/puzzle-rating.md) for the rating formula and technique weights.

Use `npm start -- --count 2 --seed 42 --output /tmp/sample-puzzles.json` to generate a smaller deterministic sample at a chosen location. Every generated puzzle has the mode's target blank count, a stored reference solution, a unique solution, canonical technique tags in first-use order, and its hardest applied technique. `logicSolved` is used in generator summaries to identify puzzles requiring search fallback. The rating score combines weighted technique applications, initial candidate pressure, forced placements, search nodes, and branch depth.
