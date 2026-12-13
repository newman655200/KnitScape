import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { ZipReader, Uint8ArrayReader, Uint8ArrayWriter } from '@zip.js/zip.js';
import { buildStructureGeometry } from '../src/fabricGeometry/index.js';
import { buildStructureCenterlines } from '../src/fabricTexture/structureCenterlines.js';
import { normalizeYarnMaterial } from '../src/fabricTexture/yarnMaterial.js';
import { metadataPath } from '../src/fabricTexture/metadata.js';
import { loadStructureTextureInput } from './lib/structure-texture-input.mjs';
import { textureGeneratorVersion } from './lib/fabric-texture-provenance.mjs';

const MAP_KEYS = ['baseColor', 'normal', 'roughness', 'ambientOcclusion', 'metallic'];
const CLASS_IDS = { background: 0, leg: 1, head: 2, sinker: 3, tuck: 4, float: 5, unknown: 6 };
const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');

// The private FT-2 addStructureFaceStatistics categorization is transcribed here
// because BL-0 forbids src edits. Plating is an independent role, never a class.
function sampleClass(label) {
  const category = label?.operation === 'T' ? 'tuck' : label?.operation === 'M' ? 'float'
    : label?.operation === 'K' && ['legLeft', 'legRight'].includes(label.segment) ? 'leg'
      : label?.operation === 'K' && ['head', 'sinker'].includes(label.segment) ? label.segment : 'unknown';
  return CLASS_IDS[category];
}

function materialParameters(material, input, yarnId) {
  const files = Object.fromEntries(material.diagnostics.usedMaps.map(key => {
    if (!input.files?.[key]) throw new Error(`Yarn ${yarnId} ${key} has no original project asset reference.`);
    return [key, `${encodeURIComponent(yarnId)}_${key}.png`];
  }));
  return {
    adjustedRepeatLengthMm: material.adjustedRepeatLengthMm, repeatCount: material.repeatCount,
    repeatLengthMm: material.repeatLengthMm, repeatSource: material.repeatSource,
    coreBand: [material.cMin, material.cMax], normalGreen: material.normalGreen,
    roughnessSource: material.roughnessSource, roughnessFallback: 0.8,
    roughnessFallbackProvenance: { value: 0.8, unit: '1', source: 'normalizeYarnMaterial / sampleYarnMaterial',
      principle: 'Existing FT-2 fallback when no roughness scan is supplied', confidence: 'ASSUMPTION',
      applicableState: 'appearance only; not measured' },
    color: material.color, fallbackColor: material.fallbackColor, averageColor: material.averageColor,
    solidColorFallback: !material.images.baseColor, colorEncoding: 'sRGB; numeric RGB arrays in [0,1]',
    files, maps: Object.fromEntries(Object.entries(files).map(([key, file]) => [key, {
      file, sourceAssetRef: input.files[key], ...material.diagnostics.imageSizes[key], bitDepth: 8,
      encoding: key === 'baseColor' ? 'sRGB' : 'non-color data',
    }])),
  };
}

/** Convert existing FT-2 samples and normalized materials; never solve or resample here. */
export function buildStructureExport(result, loaded, source, appearance) {
  if (result?.report?.stopCondition) throw new Error(`Structure geometry stopped: ${result.report.stopCondition}`);
  const rhoSeg = result?.report?.segmentContacts?.relaxed?.rhoSeg;
  if (!(rhoSeg >= 0.90)) throw new Error(`BL-0 stop: rhoSeg ${rhoSeg} is below 0.90 or missing.`);
  if (result?.cell?.S !== 0) throw new Error('BL-0 requires cell.S = 0.');
  const centerlines = buildStructureCenterlines(result);
  const library = new Map(loaded.yarnLibrary.map(yarn => [yarn.id, yarn]));
  const { coreWidth, hairBand, fabricColor } = appearance ?? {};
  const tintColor = fabricColor && [1, 3, 5].map(i => parseInt(fabricColor.slice(i, i + 2), 16) / 255);
  const yarns = centerlines.map((line, index) => {
    const yarn = result.yarns[index];
    if (!library.has(yarn.yarnId)) throw new Error(`Missing yarnLibrary record for ${yarn.yarnId}.`);
    const input = { id: yarn.yarnId, name: library.get(yarn.yarnId).name,
      ...(Object.hasOwn(loaded.materialsByYarnId, yarn.yarnId) ? loaded.materialsByYarnId[yarn.yarnId] : {}) };
    if (fabricColor && !input.baseColor) input.color = fabricColor;
    // pxPerMm is deliberately omitted: export original PNG bytes, not FT-2's
    // output-resolution-dependent box-filter tables. Scalar UV values are identical.
    const material = normalizeYarnMaterial(input, { diameterMm: yarn.diameterMm, lengthMm: line.lengthMm });
    const parameters = materialParameters(material, input, yarn.yarnId);
    if (appearance?.hairBand && material.diagnostics.hasAlpha && material.rho >= 1.05) {
      parameters.hairBand = [material.hMin, material.hMax];
      parameters.hairRho = material.rho;
    }
    if (tintColor && parameters.files.baseColor) parameters.tintColor = tintColor;
    return { id: yarn.id, yarnId: yarn.yarnId, role: yarn.role, feed: yarn.feed, diameterMm: yarn.diameterMm,
      diameterProvenance: result.metadata?.yarnParameters?.[yarn.yarnId]?.diameter ?? null,
      samples: { points: line.points, tangents: line.tangents, arcLengths: Array.from(line.arcLengths),
        nodeIndices: Array.from(line.nodeIndices) },
      sampleClasses: Array.from(line.nodeIndices, node => sampleClass(yarn.pointLabels?.[node])),
      periodicDisplacement: [...line.D], lengthMm: line.lengthMm, materialLengthMm: line.materialLengthMm,
      centerlineDiagnostics: line.diagnostics, materialParameters: parameters };
  });
  const materials = Object.create(null), names = new Map();
  for (const yarn of yarns) {
    if (Object.hasOwn(materials, yarn.yarnId)) continue;
    const curves = yarns.filter(candidate => candidate.yarnId === yarn.yarnId);
    const parameters = { ...yarn.materialParameters };
    // A scan is shared by yarnId, but integer repetition is fitted to each
    // curve's length. Never silently let the last feed overwrite another feed.
    for (const key of ['adjustedRepeatLengthMm', 'repeatCount', 'repeatLengthMm']) {
      if (!curves.every(curve => curve.materialParameters[key] === parameters[key])) parameters[key] = null;
    }
    materials[yarn.yarnId] = { ...parameters, curveIds: curves.map(curve => curve.id),
      curveParametersSource: 'yarns[].materialParameters' };
    for (const file of Object.values(parameters.files)) {
      const previous = names.get(file.toLowerCase());
      if (previous) throw new Error(`Output filename collision between yarns ${previous} and ${yarn.yarnId}: ${file}`);
      names.set(file.toLowerCase(), yarn.yarnId);
    }
  }
  const { W, H, m, n } = result.cell;
  return { format: 'knitscape-structure-centerlines', version: 1, units: 'mm', source,
    ...((coreWidth || hairBand || fabricColor) && { appearance: {
      ...(coreWidth && { coreWidth }), ...(hairBand && { hairBand }), ...(fabricColor && { fabricColor }),
      ...(coreWidth && { coreThickness: 1 / Math.sqrt(coreWidth) }),
    } }),
    cell: { W, H, m, n, S: 0 },
    conventions: {
      technicalFace: 'Unchanged coordinates, view from +z; +z is the technical face',
      technicalBack: 'Rotate (x,y,z) to (-x,y,-z), view from +z',
      image: 'Row 0 is maximum y; +y points up',
      samples: 'points/tangents are arrays of xyz triples; arcLengths and nodeIndices are flat numeric arrays; final sample is the periodic endpoint',
      sampling: 'Direct buildStructureCenterlines output; no Blender interpolation; units mm except unit tangents and integer node indices',
      sampleClasses: 'FT-2 pointLabels at sampled nodeIndices; plating is independently role=plating; other = head+sinker+float+unknown',
      yarnIdImage: '0 is background; yarns array index + 1 identifies a curve (not a library yarnId)',
      scanCoordinates: 'Raw PNG x goes along arc length; PNG row goes across yarn. Blender UV v=arcLength/adjustedRepeatLengthMm requires image coordinate swap: image horizontal=v, image vertical=1-u, where u is the cross-band coordinate',
      json: 'UTF-8 JSON; IEEE-754 numbers round-trip; non-finite report numbers encoded as strings Infinity, -Infinity, NaN',
      roughness: 'Absent scan uses FT-2 appearance assumption 0.8; no measured roughness inferred',
    }, sampleClassIds: { ...CLASS_IDS }, yarns, materials, geometryReport: result.report,
    geometryMetadata: result.metadata ?? null,
    exportNotes: [
      'materials[yarnId] contains common scan settings; null repeat values mean feeds differ. Always use each yarn.materialParameters for its effective UV repeat.',
      'FT-2 face-statistics helper is private; its exact point-label conditional is transcribed without changing src. Structural classes and plating overlap.',
      'Original project PNG bytes are copied without resampling or encoding; Blender performs its own texture filtering. FT-2 box-prefilter tables and normal-profile removal are not exported.',
    ],
  };
}

/** Copy ZIP assets as bytes, then write JSON with explicit non-finite encoding. */
export async function writeStructureExport(outputDirectory, structure, projectFile) {
  const assets = new Map();
  const required = Object.values(structure.materials).flatMap(material => Object.values(material.maps));
  if (required.length) {
    if (!projectFile) throw new Error('Original project package is required to copy scan PNGs.');
    const zip = new ZipReader(new Uint8ArrayReader(await readFile(projectFile)), { useWebWorkers: false });
    try {
      const entries = new Map((await zip.getEntries()).map(entry => [entry.filename, entry]));
      for (const map of required) {
        const entry = entries.get(map.sourceAssetRef);
        if (!entry) throw new Error(`Missing original PNG asset ${map.sourceAssetRef}.`);
        const bytes = await entry.getData(new Uint8ArrayWriter(), { checkSignature: true });
        map.sha256 = sha256(bytes);
        map.bytes = bytes.length;
        assets.set(map.file, bytes);
      }
    } finally { await zip.close(); }
  }
  // Repeat these byte-level asset records on each curve's effective material.
  for (const yarn of structure.yarns) yarn.materialParameters.maps = structure.materials[yarn.yarnId].maps;
  const json = JSON.stringify(structure, (_key, value) => typeof value === 'number' && !Number.isFinite(value)
    ? String(value) : value, 2) + '\n';
  await mkdir(outputDirectory, { recursive: true });
  for (const [name, bytes] of assets) await writeFile(path.join(outputDirectory, name), bytes);
  await writeFile(path.join(outputDirectory, 'structure.json'), json, 'utf8');
  return { output: path.resolve(outputDirectory), structureSha256: sha256(json),
    files: ['structure.json', ...assets.keys()] };
}

export async function main(argv = process.argv.slice(2)) {
  const started = performance.now(), values = new Set(['--out', '--project', '--case', '--kb']), options = {};
  for (let i = 0; i < argv.length; i++) {
    const key = argv[i];
    if (Object.hasOwn(options, key)) throw new Error(`Duplicate option ${key}.`);
    if (key === '--help') options[key] = true;
    else if (values.has(key) && argv[i + 1] && !argv[i + 1].startsWith('--')) options[key] = argv[++i];
    else throw new Error(`Unknown option or missing value ${key}.`);
  }
  if (options['--help']) {
    console.log('export:structure-centerlines --out directory [--project file.knitscape] [--case reference|loose|all-k] [--kb 0.002|0.0002]');
    return;
  }
  if (!options['--out']) throw new Error('--out is required.');
  const caseName = options['--case'] ?? 'reference', kb = Number(options['--kb'] ?? 0.002);
  if (caseName === 'all-k' && options['--project']) throw new Error('--case all-k uses the fixed task fixture.');
  const loaded = await loadStructureTextureInput({ caseName, kb,
    projectFile: options['--project'] ? path.resolve(options['--project']) : undefined });
  const inputMs = performance.now() - started, geometryStarted = performance.now();
  const result = buildStructureGeometry(loaded.input), structureGeometryMs = performance.now() - geometryStarted;
  const exportStarted = performance.now(), generatorVersion = textureGeneratorVersion();
  const structure = buildStructureExport(result, loaded, {
    repositoryCommit: generatorVersion.replace(/-dirty$/, ''), case: caseName, kb,
    projectFile: metadataPath(loaded.sourceProjectFile, path.resolve('.')),
    generatedAt: new Date().toISOString(), generator: 'KnitScape BL-0 structure centerlines exporter',
    generatorVersion, formatVersion: 1,
  });
  const summary = await writeStructureExport(options['--out'], structure, loaded.sourceProjectFile);
  Object.assign(summary, { yarnCount: structure.yarns.length,
    sampleCount: structure.yarns.reduce((sum, yarn) => sum + yarn.samples.points.length, 0),
    geometry: { stopCondition: result.report.stopCondition, rhoSeg: result.report.segmentContacts.relaxed.rhoSeg,
      rhoOwn: result.report.segmentContacts.relaxed.rhoOwn, maxSegmentStrain: result.report.final.maxSegmentStrain },
    timings: { inputMs, structureGeometryMs, exportMs: performance.now() - exportStarted, totalMs: performance.now() - started },
    memory: { processPeakRssKiB: process.resourceUsage().maxRSS } });
  console.log(JSON.stringify(summary, (_key, value) => typeof value === 'number' && !Number.isFinite(value) ? String(value) : value, 2));
  return summary;
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  main().catch(error => { console.error(error.stack); process.exitCode = 1; });
}
