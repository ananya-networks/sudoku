import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { buildTheme, validateThemeContrast } from '../dist/buildTheme.js';
import { THEME_SEEDS } from '../dist/presets.js';

function readArg(flag) {
  const index = process.argv.indexOf(flag);
  if (index === -1 || index + 1 >= process.argv.length) {
    return null;
  }
  return process.argv[index + 1];
}

function hasFlag(flag) {
  return process.argv.includes(flag);
}

function loadRequestedSeeds() {
  const seedFile = readArg('--seed-json');
  const customName = readArg('--name');

  if (seedFile) {
    const parsed = JSON.parse(readFileSync(resolve(seedFile), 'utf8'));
    if (customName) {
      return { [customName]: parsed };
    }
    return parsed;
  }

  if (customName) {
    const mode = readArg('--mode') ?? 'light';
    const background = readArg('--background');
    const surface = readArg('--surface');
    const accent = readArg('--accent');
    if (!background || !surface || !accent) {
      throw new Error('Custom theme requires --name, --background, --surface, and --accent.');
    }
    return {
      [customName]: {
        mode,
        background,
        surface,
        accent,
        textPrimary: readArg('--text-primary') ?? undefined,
        error: readArg('--error') ?? undefined,
        success: readArg('--success') ?? undefined,
      },
    };
  }

  const themeFilter = readArg('--theme');
  if (themeFilter) {
    const seed = THEME_SEEDS[themeFilter];
    if (!seed) {
      const available = Object.keys(THEME_SEEDS).join(', ');
      throw new Error(`Unknown theme "${themeFilter}". Available presets: ${available}.`);
    }
    return { [themeFilter]: seed };
  }

  return THEME_SEEDS;
}

const seeds = loadRequestedSeeds();
const generated = {};
let failedChecks = 0;

for (const [themeId, seed] of Object.entries(seeds)) {
  const theme = buildTheme(seed);
  generated[themeId] = theme;

  const checks = validateThemeContrast(theme);
  console.log(`\nTheme: ${themeId} (${seed.mode})`);
  for (const check of checks) {
    const status = check.passed ? 'PASS' : 'FAIL';
    if (!check.passed) failedChecks += 1;
    console.log(`  [${status}] ${check.label}: ${check.ratio}:1 (min ${check.minRatio}:1)`);
  }
}

const outPath = readArg('--out');
const outputJson = `${JSON.stringify(generated, null, 2)}\n`;

if (outPath) {
  const resolvedOut = resolve(outPath);
  mkdirSync(dirname(resolvedOut), { recursive: true });
  writeFileSync(resolvedOut, outputJson, 'utf8');
  console.log(`\nWrote generated theme palette(s) to ${resolvedOut}`);
} else if (!hasFlag('--check-only')) {
  console.log(`\n${outputJson}`);
}

if (failedChecks > 0) {
  process.exitCode = 1;
}
