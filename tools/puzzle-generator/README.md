# Puzzle Generator

This is a standalone TypeScript command-line app for authoring the mobile game's bundled Sudoku catalog. It is kept under `tools/` and does not run inside Expo or the mobile application.

## Run

From this directory, use `npm start`. The command compiles the generator and its shared Sudoku domain types, then launches the CLI with Node.js. TypeScript is provided by the repository's development dependencies.

The CLI currently reports the supported difficulty pools. Puzzle creation, rating, validation, and catalog export are tracked as subsequent Workstream 2 tasks in [`../../docs/plan.md`](../../docs/plan.md).
