import { createRequire } from 'node:module';
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const { DIFFICULTY_MODES } = require('../dist/src/domain/sudoku/types.js');
const { PUZZLES_PER_MODE, generatePuzzlePools } = require('../dist/tools/puzzle-generator/src/generator.js');
const { validateAndRatePools } = require('../dist/tools/puzzle-generator/src/rating.js');
const { exportPuzzleCatalog } = require('../dist/tools/puzzle-generator/src/export.js');

function parseArguments(args) {
  const values = { count: PUZZLES_PER_MODE, seed: 20_261_217, output: null, help: false };
  for (let index = 0; index < args.length; index += 1) {
    const argument = args[index];
    if (argument === '--help' || argument === '-h') {
      values.help = true;
      continue;
    }
    const value = args[index + 1];
    if (!value || value.startsWith('--')) throw new Error(`Missing value for ${argument}.`);
    if (argument === '--count') values.count = Number(value);
    else if (argument === '--seed') values.seed = Number(value);
    else if (argument === '--output') values.output = value;
    else throw new Error(`Unknown option: ${argument}`);
    index += 1;
  }
  if (!Number.isSafeInteger(values.count) || values.count < 1) throw new Error('--count must be a positive integer.');
  if (!Number.isSafeInteger(values.seed)) throw new Error('--seed must be a safe integer.');
  return values;
}

const options = parseArguments(process.argv.slice(2));
if (options.help) {
  console.log('Generate unique-solvable Sudoku puzzle pools.');
  console.log('Options: --count <per-mode count> --seed <integer> --output <file>');
  process.exit(0);
}

const generatedPools = generatePuzzlePools({
  countPerMode: options.count,
  seed: options.seed,
  onProgress: (completed, total, difficulty) => {
    if (completed % 100 === 0 || completed === total) {
      console.log(`Generated ${completed}/${total} puzzles (latest: ${difficulty}).`);
    }
  },
});
const { pools, summaries } = validateAndRatePools(generatedPools);
for (const summary of summaries) {
  console.log(
    `${summary.difficulty}: ${summary.count} validated, score ${summary.scoreRange.min}–${summary.scoreRange.max}, ` +
      `search nodes ${summary.searchNodeRange.min}–${summary.searchNodeRange.max}, ` +
      `${summary.distinctRatingCount} distinct ratings, ${summary.logicSolvedCount} solved by logic.`,
  );
}

const defaultOutputDir = resolve(dirname(fileURLToPath(import.meta.url)), '../../../src/shared/data/catalog');
const outputPath = options.output ? resolve(process.cwd(), options.output) : defaultOutputDir;
const catalog = exportPuzzleCatalog(options.seed, pools);

if (outputPath.endsWith('.json')) {
  await mkdir(dirname(outputPath), { recursive: true });
  await writeFile(outputPath, `${formatJson(catalog)}\n`, 'utf8');
} else {
  await mkdir(outputPath, { recursive: true });
  const manifest = {
    format: catalog.format,
    schemaVersion: catalog.schemaVersion,
    seed: catalog.seed,
    ratingMethod: catalog.ratingMethod,
    modes: DIFFICULTY_MODES,
  };
  await writeFile(resolve(outputPath, 'manifest.json'), `${JSON.stringify(manifest)}\n`, 'utf8');
  for (const mode of DIFFICULTY_MODES) {
    await writeFile(resolve(outputPath, `${mode}.json`), JSON.stringify(catalog.pools[mode]), 'utf8');
  }
}
console.log(`Exported ${DIFFICULTY_MODES.length * options.count} puzzles to ${outputPath}`);

function formatJson(value, depth = 0) {
  const indent = '  '.repeat(depth);
  if (Array.isArray(value)) {
    if (value.every((item) => item === null || typeof item !== 'object')) {
      return `[${value.map((item) => JSON.stringify(item)).join(', ')}]`;
    }
    const items = value.map((item) => `${'  '.repeat(depth + 1)}${formatJson(item, depth + 1)}`);
    return `[\n${items.join(',\n')}\n${indent}]`;
  }
  if (typeof value === 'object' && value !== null) {
    const properties = Object.entries(value).map(
      ([key, item]) => `${'  '.repeat(depth + 1)}${JSON.stringify(key)}: ${formatJson(item, depth + 1)}`,
    );
    return `{\n${properties.join(',\n')}\n${indent}}`;
  }
  return JSON.stringify(value);
}
