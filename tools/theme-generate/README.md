# Theme Generator (`tools/theme-generate`)

Standalone tool for generating Classic Sudoku theme palettes matching [`src/shared/theme/tokens.ts`](../../src/shared/theme/tokens.ts) and verifying WCAG contrast ratios.

Includes presets matching the 6 app themes in `tokens.ts`:
- `default`, `midnight`, `warm-cream`, `sage`, `rose`, `lavender`

## Commands

Run from `tools/theme-generate/`:

```bash
# Build, run contrast checks, and print generated palettes for default, warm-cream, and sage
npm start

# Run contrast checks only
npm run check

# Generate a single preset
npm run build && node src/cli.mjs --theme sage

# Generate and save to a JSON file
npm run build && node src/cli.mjs --out output/themes.json

# Generate a custom theme from CLI flags
npm run build && node src/cli.mjs \
  --name ocean \
  --mode light \
  --background "#F2F7FA" \
  --surface "#FFFFFF" \
  --accent "#0E6BA8"
```
