# Puzzle Generator

This is a standalone TypeScript command-line app for authoring the mobile game's bundled Sudoku catalog. It is kept under `tools/` and does not run inside Expo or the mobile application.

## Run

From this directory, use `npm start`. By default, this generates 1,500 puzzles in each of the six difficulty pools, validates the givens and reference solutions, checks each puzzle has one solution, applies the canonical technique solver, calculates a deterministic rating, and writes `output/generated-puzzles.json`. TypeScript is provided by the repository's development dependencies.

Use `npm start -- --count 2 --seed 42 --output /tmp/sample-puzzles.json` to generate a smaller deterministic sample at a chosen location. Every generated puzzle has the mode's target blank count, a stored reference solution, a unique solution, canonical technique tags in first-use order, and its hardest applied technique. `logicSolved` indicates whether the technique solver completed the board without search fallback. The rating score combines weighted technique applications, initial candidate pressure, forced placements, search nodes, and branch depth. The mobile catalog export format is tracked as a subsequent Workstream 2 task in [`../../docs/plan.md`](../../docs/plan.md).
