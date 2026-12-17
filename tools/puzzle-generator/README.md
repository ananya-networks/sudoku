# Puzzle Generator

This is a standalone TypeScript command-line app for authoring the mobile game's bundled Sudoku catalog. It is kept under `tools/` and does not run inside Expo or the mobile application.

## Run

From this directory, use `npm start`. By default, this generates 1,500 puzzles in each of the six difficulty pools, validates the givens and reference solutions, checks each puzzle has one solution, calculates a deterministic search-effort rating, and writes `output/generated-puzzles.json`. TypeScript is provided by the repository's development dependencies.

Use `npm start -- --count 2 --seed 42 --output /tmp/sample-puzzles.json` to generate a smaller deterministic sample at a chosen location. Every generated puzzle has the mode's target blank count, a stored reference solution, and a unique solution. The pre-rating uses forced placements, search nodes, and branch depth; technique-specific tags and the mobile catalog export format are tracked as subsequent Workstream 2 tasks in [`../../docs/plan.md`](../../docs/plan.md).
