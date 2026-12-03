import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { buildStructureGeometry } from '../src/fabricGeometry/index.js';
import { bakeStructureTexture } from '../src/fabricTexture/structureTexturePipeline.js';
import { createReviewImage } from '../src/fabricTexture/review.js';
import { encodePng } from '../src/fabricTexture/png.js';
import { loadStructureTextureInput } from './lib/structure-texture-input.mjs';
import { assertNormalPng } from './lib/fabric-texture-normal-checks.mjs';
import { textureGeneratorVersion } from './lib/fabric-texture-provenance.mjs';

const FUZZ_OPTIONS = { '--fuzz-strength': 'fuzzStrength', '--hairiness': 'hairinessIndex',
  '--hair-length-mm': 'meanHairLengthMm', '--hair-angle-deg': 'hairAngleDeg',
  '--max-curvature': 'maxCurvaturePerMm', '--fiber-opacity': 'fiberOpacity',
  '--halo-strength': 'haloStrength', '--halo-width-r': 'haloWidthR', '--seed': 'seed' };

export async function main(argv = process.argv.slice(2)) {
  const values = new Set(['--project', '--case', '--kb', '--px-per-mm', '--repeat', '--prefix', '--out',
    '--fuzz', '--fuzz-band', ...Object.keys(FUZZ_OPTIONS)]);
  const options = {};
  for (let index = 0; index < argv.length; index++) {
    const key = argv[index];
    if (Object.hasOwn(options, key)) throw new Error(`Duplicate option ${key}.`);
    if (key === '--review' || key === '--help') options[key] = true;
    else if (values.has(key) && argv[index + 1] && !argv[index + 1].startsWith('--')) options[key] = argv[++index];
    else throw new Error(`Unknown option or missing value ${key}.`);
  }
  if (options['--help']) {
    console.log('bake:structure-texture --out directory [--project file.knitscape] [--case reference|loose|all-k] [--kb 0.002|0.0002] [--px-per-mm 400] [--repeat 1,1] [--prefix structure] [--review]\nMain-yarn fuzz defaults to off (锦纶长丝，用户决定2026-12-02); --fuzz generated enables it. Explicit controls: --fuzz off|scan|generated|both --fuzz-band fullScan|vRange --fuzz-strength --hairiness --hair-length-mm --hair-angle-deg --max-curvature --fiber-opacity --halo-strength --halo-width-r --seed');
    return;
  }
  if (!options['--out']) throw new Error('--out is required.');
  const caseName = options['--case'] ?? 'reference';
  if (caseName === 'all-k' && options['--project']) throw new Error('--case all-k uses the fixed task fixture.');
  const loaded = await loadStructureTextureInput({ caseName, kb: Number(options['--kb'] ?? 0.002),
    projectFile: options['--project'] ? path.resolve(options['--project']) : undefined });
  const geometryStarted = performance.now();
  const result = buildStructureGeometry(loaded.input);
  const structureGeometryMs = performance.now() - geometryStarted;
  const geometryPeakRssKiB = process.resourceUsage().maxRSS;
  if (options['--fuzz-band']) {
    if (!['fullScan', 'vRange'].includes(options['--fuzz-band'])) throw new RangeError('Unknown fuzz band.');
    for (const yarn of result.yarns.filter(yarn => yarn.role === 'main')) {
      loaded.materialsByYarnId[yarn.yarnId].fuzzBand = options['--fuzz-band'];
    }
  }
  const prefix = options['--prefix'] ?? 'structure';
  const texture = await bakeStructureTexture({ result, yarnLibrary: loaded.yarnLibrary,
    materialsByYarnId: loaded.materialsByYarnId, pxPerMm: Number(options['--px-per-mm'] ?? 400),
    repeat: options['--repeat'] ? options['--repeat'].split(',').map(Number) : [1, 1], prefix,
    fuzzSource: options['--fuzz'], fuzzOptions: Object.fromEntries(Object.entries(FUZZ_OPTIONS)
      .filter(([flag]) => options[flag] !== undefined).map(([flag, name]) => [name, Number(options[flag])])),
    generatorVersion: textureGeneratorVersion(), generatedAt: new Date().toISOString(),
    sourceProjectFile: loaded.sourceProjectFile, repositoryRoot: path.resolve('.') });
  const geometryAndTexturePeakRssKiB = process.resourceUsage().maxRSS;
  const files = { ...texture.files, [`${prefix}_metadata.json`]: JSON.stringify(texture.metadata, null, 2) + '\n' };
  if (options['--review']) for (const [face, composed] of Object.entries(texture.composed)) {
    files[`${prefix}_${face}_review2x2.png`] = await encodePng(createReviewImage(composed.unitMaps, [2, 2]));
  }
  for (const [name, bytes] of Object.entries(files)) if (name.endsWith('_normal.png')) assertNormalPng(bytes, name);
  await mkdir(options['--out'], { recursive: true });
  for (const [name, bytes] of Object.entries(files)) await writeFile(path.join(options['--out'], name), bytes);
  console.log(JSON.stringify({ output: path.resolve(options['--out']), files: Object.keys(files),
    timings: { structureGeometryMs, ...texture.timings },
    memory: { geometryPeakRssKiB, geometryAndTexturePeakRssKiB, processPeakRssKiB: process.resourceUsage().maxRSS } }, null, 2));
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  main().catch(error => { console.error(error.stack); process.exitCode = 1; });
}
