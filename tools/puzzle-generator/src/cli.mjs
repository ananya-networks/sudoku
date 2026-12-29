import { createRequire } from 'node:module';
import { mkdir, readFile, stat, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const { DIFFICULTY_MODES } = require('../dist/src/domain/sudoku/types.js');
const {
  PUZZLES_PER_MODE,
  boardSignature,
  generatePuzzlePools,
} = require('../dist/tools/puzzle-generator/src/generator.js');
const { RATING_METHOD, validateAndRatePools, rateSinglePuzzle } = require('../dist/tools/puzzle-generator/src/rating.js');
const { exportPuzzleCatalog, exportSinglePuzzle } = require('../dist/tools/puzzle-generator/src/export.js');

function parseArguments(args) {
  const values = {
    count: PUZZLES_PER_MODE,
    seed: 20_261_217,
    output: null,
    exclude: [],
    append: false,
    idPrefix: null,
    flatCount: null,
    extremeMinEmpty: null,
    relaxRanges: false,
    maxAttempts: null,
    help: false,
  };
  for (let index = 0; index < args.length; index += 1) {
    const argument = args[index];
    if (argument === '--help' || argument === '-h') {
      values.help = true;
      continue;
    }
    if (argument === '--append') {
      values.append = true;
      continue;
    }
    if (argument === '--relax-ranges') {
      values.relaxRanges = true;
      continue;
    }
    const value = args[index + 1];
    if (!value || value.startsWith('--')) throw new Error(`Missing value for ${argument}.`);
    if (argument === '--count') values.count = Number(value);
    else if (argument === '--flat-count') values.flatCount = Number(value);
    else if (argument === '--seed') values.seed = Number(value);
    else if (argument === '--output') values.output = value;
    else if (argument === '--exclude') values.exclude.push(value);
    else if (argument === '--id-prefix') values.idPrefix = value;
    else if (argument === '--extreme-min-empty') values.extremeMinEmpty = Number(value);
    else if (argument === '--max-attempts') values.maxAttempts = Number(value);
    else throw new Error(`Unknown option: ${argument}`);
    index += 1;
  }
  if (!Number.isSafeInteger(values.count) || values.count < 1) throw new Error('--count must be a positive integer.');
  if (values.flatCount !== null && (!Number.isSafeInteger(values.flatCount) || values.flatCount < 1)) {
    throw new Error('--flat-count must be a positive integer.');
  }
  if (!Number.isSafeInteger(values.seed)) throw new Error('--seed must be a safe integer.');
  if (values.extremeMinEmpty !== null && (!Number.isSafeInteger(values.extremeMinEmpty) || values.extremeMinEmpty < 30 || values.extremeMinEmpty > 64)) {
    throw new Error('--extreme-min-empty must be an integer between 30 and 64.');
  }
  return values;
}

async function loadSignaturesFromPath(targetPath) {
  const signatures = new Set();
  const abs = resolve(process.cwd(), targetPath);
  if (!existsSync(abs)) {
    throw new Error(`Exclude path not found: ${abs}`);
  }
  if (abs.endsWith('.json')) {
    const data = JSON.parse(await readFile(abs, 'utf8'));
    const list = Array.isArray(data) ? data : Array.isArray(data.puzzles) ? data.puzzles : Object.values(data.pools ?? {}).flat();
    for (const puzzle of list) {
      if (puzzle?.givens) signatures.add(boardSignature(puzzle.givens));
    }
    return signatures;
  }
  for (const mode of DIFFICULTY_MODES) {
    const modeFile = resolve(abs, `${mode}.json`);
    if (!existsSync(modeFile)) continue;
    const list = JSON.parse(await readFile(modeFile, 'utf8'));
    for (const puzzle of list) {
      if (puzzle?.givens) signatures.add(boardSignature(puzzle.givens));
    }
  }
  return signatures;
}

async function loadExistingCatalogPools(dirPath, idPrefix) {
  const initialPools = {};
  const manifestPath = resolve(dirPath, 'manifest.json');
  let existingSeeds = [];
  if (existsSync(manifestPath)) {
    const manifest = JSON.parse(await readFile(manifestPath, 'utf8'));
    if (Array.isArray(manifest.seeds)) existingSeeds = manifest.seeds;
    else if (Number.isSafeInteger(manifest.seed)) existingSeeds = [manifest.seed];
  }
  for (const mode of DIFFICULTY_MODES) {
    const modeFile = resolve(dirPath, `${mode}.json`);
    if (!existsSync(modeFile)) continue;
    const list = JSON.parse(await readFile(modeFile, 'utf8'));
    initialPools[mode] = list.map((puzzle) => {
      if (puzzle.id && exportSinglePuzzle({ difficulty: puzzle.difficulty, givens: puzzle.givens, referenceSolution: puzzle.referenceSolution, rating: { score: 0, techniques: ['naked-single'], hardestTechnique: 'naked-single' } }, idPrefix).id !== puzzle.id) {
        throw new Error(`Existing puzzle ID mismatch for ${puzzle.id}; check --id-prefix when using --append.`);
      }
      return {
        difficulty: puzzle.difficulty,
        givens: puzzle.givens,
        referenceSolution: puzzle.referenceSolution,
      };
    });
  }
  return { initialPools, existingSeeds };
}

const options = parseArguments(process.argv.slice(2));
if (options.help) {
  console.log('Generate symmetric, uniquely solvable, technique-gated Sudoku puzzle pools.');
  console.log('Options:');
  console.log('  --count <per-mode count>         Default: 750 per mode');
  console.log('  --flat-count <total count>       Generate a single mixed-difficulty JSON array (for Daily/Tournament)');
  console.log('  --seed <integer>                 Deterministic PRNG seed');
  console.log('  --output <dir or .json file>     Default: src/shared/data/catalog');
  console.log('  --exclude <dir or .json file>    Exclude puzzle signatures (repeatable)');
  console.log('  --append                         Preserve existing puzzles/IDs in output dir and generate only missing');
  console.log('  --id-prefix <prefix>             Prefix puzzle IDs (e.g. daily, tournament)');
  console.log('  --extreme-min-empty <30..64>     Override minimum empty cells for Extreme');
  console.log('  --relax-ranges                   Classify strictly by technique without empty-cell range gating');
  console.log('  --max-attempts <integer>         Abort after N carved boards');
  process.exit(0);
}

const excludeSignatures = new Set();
for (const excludePath of options.exclude) {
  const found = await loadSignaturesFromPath(excludePath);
  for (const sig of found) excludeSignatures.add(sig);
  console.log(`Loaded ${found.size} excluded puzzle signatures from ${excludePath}.`);
}

const defaultOutputDir = resolve(dirname(fileURLToPath(import.meta.url)), '../../../src/shared/data/catalog');
const outputPath = options.output ? resolve(process.cwd(), options.output) : defaultOutputDir;
const startedAt = Date.now();

if (options.flatCount !== null) {
  if (options.append) {
    throw new Error('--append cannot be combined with --flat-count.');
  }
  if (!options.output || !outputPath.toLowerCase().endsWith('.json')) {
    throw new Error('--flat-count requires --output pointing to a .json file.');
  }
  try {
    if ((await stat(outputPath)).isDirectory()) {
      throw new Error(`--flat-count output path is a directory: ${outputPath}`);
    }
  } catch (error) {
    if (error?.code !== 'ENOENT') {
      throw error;
    }
  }
  // Distribute flat count evenly across modes (remainder goes to medium/hard/expert/extreme/easy/beginner).
  const targetCounts = {};
  const base = Math.floor(options.flatCount / DIFFICULTY_MODES.length);
  let remainder = options.flatCount % DIFFICULTY_MODES.length;
  const remainderOrder = ['medium', 'hard', 'expert', 'extreme', 'easy', 'beginner'];
  for (const mode of DIFFICULTY_MODES) targetCounts[mode] = base;
  for (const mode of remainderOrder) {
    if (remainder <= 0) break;
    targetCounts[mode] += 1;
    remainder -= 1;
  }

  const generatedPools = generatePuzzlePools({
    targetCounts,
    seed: options.seed,
    excludeSignatures,
    extremeMinEmpty: options.extremeMinEmpty ?? undefined,
    relaxEmptyRanges: options.relaxRanges,
    maxAttempts: options.maxAttempts ?? undefined,
    onProgress: (completed, total, difficulty) => {
      if (completed % 10 === 0 || completed === total) {
        console.log(`Generated ${completed}/${total} puzzles (latest: ${difficulty}, ${((Date.now() - startedAt) / 1000).toFixed(1)}s).`);
      }
    },
  });

  const exported = [];
  for (const mode of DIFFICULTY_MODES) {
    const puzzles = generatedPools[mode];
    for (let i = 0; i < puzzles.length; i += 1) {
      const rated = rateSinglePuzzle(puzzles[i], mode, i, {
        allowRelaxedEmptyRange: options.relaxRanges,
        extremeMinEmpty: options.extremeMinEmpty ?? undefined,
      });
      exported.push(exportSinglePuzzle(rated, options.idPrefix ?? undefined));
    }
  }

  await mkdir(dirname(outputPath), { recursive: true });
  await writeFile(
    outputPath,
    `${JSON.stringify({
      format: 'classic-sudoku-pool',
      schemaVersion: 1,
      seed: options.seed,
      ratingMethod: RATING_METHOD,
      idPrefix: options.idPrefix,
      count: exported.length,
      puzzles: exported,
    })}\n`,
    'utf8',
  );
  console.log(`Exported ${exported.length} puzzles to ${outputPath} in ${((Date.now() - startedAt) / 1000).toFixed(1)}s.`);
  process.exit(0);
}

if (options.append && outputPath.toLowerCase().endsWith('.json')) {
  throw new Error('--append is only supported for split catalog directories, not .json output files.');
}
const loadedExisting = options.append ? await loadExistingCatalogPools(outputPath, options.idPrefix ?? undefined) : null;
const initialPools = loadedExisting?.initialPools;
const manifestSeeds = loadedExisting ? [...new Set([...loadedExisting.existingSeeds, options.seed])] : [options.seed];
if (initialPools) {
  const existingCounts = DIFFICULTY_MODES.map((m) => `${m}=${initialPools[m]?.length ?? 0}`).join(', ');
  console.log(`Appending to existing pools (${existingCounts}).`);
}

const generatedPools = generatePuzzlePools({
  countPerMode: options.count,
  seed: options.seed,
  excludeSignatures,
  initialPools,
  extremeMinEmpty: options.extremeMinEmpty ?? undefined,
  relaxEmptyRanges: options.relaxRanges,
  maxAttempts: options.maxAttempts ?? undefined,
  onProgress: (completed, total, difficulty, counts) => {
    if (completed % 100 === 0 || completed === total) {
      const status = DIFFICULTY_MODES.map((m) => `${m[0]}:${counts[m]}`).join(' ');
      console.log(`Generated ${completed}/${total} (${difficulty}) [${status}] ${( (Date.now() - startedAt) / 1000).toFixed(1)}s`);
    }
  },
});

const { pools, summaries } = validateAndRatePools(generatedPools, {
  allowRelaxedEmptyRange: options.relaxRanges,
  extremeMinEmpty: options.extremeMinEmpty ?? undefined,
});
for (const summary of summaries) {
  console.log(
    `${summary.difficulty}: ${summary.count} validated, empty ${summary.emptyRange.min}–${summary.emptyRange.max}, ` +
      `score ${summary.scoreRange.min}–${summary.scoreRange.max}, ` +
      `${summary.distinctRatingCount} distinct ratings, ${summary.logicSolvedCount} solved by logic.`,
  );
  const nonZero = Object.entries(summary.hardestTechniques).filter(([, count]) => count > 0);
  console.log(`  hardest: ${nonZero.map(([tech, count]) => `${tech}=${count}`).join(', ')}`);
}

const catalog = exportPuzzleCatalog(options.seed, pools, { idPrefix: options.idPrefix ?? undefined });
const exportedTotal = DIFFICULTY_MODES.reduce((sum, mode) => sum + catalog.pools[mode].length, 0);
if (outputPath.endsWith('.json')) {
  await mkdir(dirname(outputPath), { recursive: true });
  await writeFile(outputPath, `${JSON.stringify(catalog)}\n`, 'utf8');
} else {
  await mkdir(outputPath, { recursive: true });
  const manifest = {
    format: catalog.format,
    schemaVersion: catalog.schemaVersion,
    seed: manifestSeeds[0],
    ...(manifestSeeds.length > 1 ? { seeds: manifestSeeds } : {}),
    ratingMethod: catalog.ratingMethod,
    modes: DIFFICULTY_MODES,
  };
  await writeFile(resolve(outputPath, 'manifest.json'), `${JSON.stringify(manifest)}\n`, 'utf8');
  for (const mode of DIFFICULTY_MODES) {
    await writeFile(resolve(outputPath, `${mode}.json`), JSON.stringify(catalog.pools[mode]), 'utf8');
  }
}
console.log(`Exported ${exportedTotal} puzzles to ${outputPath} in ${((Date.now() - startedAt) / 1000).toFixed(1)}s.`);
