import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { performance } from 'node:perf_hooks';
import { buildStructureGeometry } from '../src/fabricGeometry/index.js';
import {
  readGeometryProject, sopGeometryParameters, referenceGeometrySize,
  allKGeometryInput, renderGeometryReview,
} from './lib/fabric-geometry-review.mjs';

export const geometryJson = value => JSON.stringify(value, null, 2) + '\n';

export function geometryReviewAccepted(result) {
  const checks = result.checks;
  if (result.report.stopCondition || !checks.templateIntent.pass || !checks.templatePeriodicity.pass ||
      !checks.templateSymmetry.pass || !checks.periodicity.pass || !checks.symmetry.pass) return false;
  if (result.report.crossingTracking.maxFlips !== 0 || !result.report.crossingTracking.finalVerification.pass) return false;
  const events = result.report.crossingTracking.eventExplanation;
  if (!events || events.births.unexplainedCount !== 0 || events.deaths.unexplainedCount !== 0) return false;
  if (!(result.report.final.maxPointDisplacementMm <= 1e-4) ||
      !(result.report.stability.scaledLambdaMax <= 1)) return false;
  return checks.pass;
}

export function geometryArtifacts(result) {
  return {
    summary: {
      format: 'FT-1d segment-contact geometry review v1', cell: result.cell,
      operations: result.operations, symmetryGroup: result.symmetryGroup,
      metadata: result.metadata, checks: result.checks, report: result.report,
      yarns: result.yarns.map(({ id, yarnId, feed, role, diameterMm, targetLengthMmPerNeedle, relaxedLengthMmPerNeedle }) =>
        ({ id, yarnId, feed, role, diameterMm, targetLengthMmPerNeedle, relaxedLengthMmPerNeedle })),
      timingPolicy: 'Wall time is recorded separately in timing.json and execution logs; summary/centerlines contain deterministic data only.',
    },
    centerlines: {
      cell: result.cell,
      yarns: result.yarns.map(({ id, yarnId, feed, role, diameterMm, points, periodicEndpoint }) =>
        ({ id, yarnId, feed, role, diameterMm, points, periodicEndpoint })),
      template: result.template.yarns.map(({ id, points, periodicEndpoint }) => ({ id, points, periodicEndpoint })),
    },
  };
}

export async function geometryReviewArtifacts(result, { includeTemplateImages = true } = {}) {
  const artifacts = geometryArtifacts(result);
  const images = [], pngs = [];
  for (const [stage, geometry] of [['template', result.template], ['relaxed', result]]) {
    if (stage === 'template' && !includeTemplateImages) continue;
    if (stage === 'relaxed' && result.report.stopCondition === 'TEMPLATE_INTENT_FAILED') continue;
    for (const back of [false, true]) {
      const image = await renderGeometryReview(geometry, { back });
      const name = `${stage}-${back ? 'back' : 'front'}.png`;
      pngs.push({ file: name, data: image.png });
      images.push({ file: name, ...image.resolution, seam: image.seam });
    }
  }
  artifacts.summary.images = images;
  return { ...artifacts, pngs };
}

export async function writeGeometryReview(input, output, options = {}) {
  await mkdir(output, { recursive: true });
  const started = performance.now();
  const result = buildStructureGeometry(input);
  const calculationMilliseconds = performance.now() - started;
  const artifacts = await geometryReviewArtifacts(result, options);
  for (const png of artifacts.pngs) await writeFile(path.join(output, png.file), png.data);
  await writeFile(path.join(output, 'summary.json'), geometryJson(artifacts.summary));
  await writeFile(path.join(output, 'centerlines.json'), geometryJson(artifacts.centerlines));
  await writeFile(path.join(output, 'timing.json'), geometryJson({ calculationMilliseconds,
    totalMilliseconds: performance.now() - started, node: process.version, platform: process.platform }));
  console.log(geometryJson({ output, calculationMilliseconds, iterations: result.report.iterations,
    final: result.report.final, templateRhoMin: result.report.templateContact.rhoMin,
    contactModel: result.report.contactModel, segmentContacts: result.report.segmentContacts,
    crossingTracking: result.report.crossingTracking,
    identitySignatures: result.report.crossingTracking.identitySignatures,
    intervalSignatures: result.checks.currentIntent.interlocks,
    checksPass: result.checks.pass, stopCondition: result.report.stopCondition,
    imageSeams: artifacts.summary.images.every(image => image.seam.passed) }));
  return { ...result, reviewImagesPass: artifacts.summary.images.every(image => image.seam.passed) };
}

async function main() {
  const argv = process.argv.slice(2), flags = {};
  for (let i = 0; i < argv.length; i += 2) {
    if (!argv[i].startsWith('--') || argv[i + 1] === undefined) throw new Error('Expected --option value pairs.');
    flags[argv[i].slice(2)] = argv[i + 1];
  }
  if (!flags.out) throw new Error('Supply --out <external archive directory>. Options: --case reference|loose|all-k, --project file, --size file, --yarn-parameters file, --kb 0.0002|0.002.');
  const known = new Set(['out', 'case', 'project', 'size', 'yarn-parameters', 'kb']);
  for (const name of Object.keys(flags)) if (!known.has(name)) throw new Error(`Unknown option --${name}`);
  const caseName = flags.case ?? 'reference';
  if (!['reference', 'loose', 'all-k'].includes(caseName)) throw new Error(`Unknown case ${caseName}`);
  if (caseName === 'all-k' && flags.project) throw new Error('--case all-k uses the fixed task fixture and cannot be combined with --project.');
  let input;
  if (caseName === 'all-k') input = allKGeometryInput();
  else {
    const project = await readGeometryProject(flags.project ?? new URL('../public/current-SOP.knitscape', import.meta.url));
    if (flags.project && !flags['yarn-parameters']) throw new Error('Custom projects require --yarn-parameters with explicit source records.');
    input = { project, size: referenceGeometrySize(caseName === 'loose'), yarnParameters: sopGeometryParameters(project) };
  }
  if (flags.size) input.size = JSON.parse(await readFile(flags.size, 'utf8'));
  if (flags['yarn-parameters']) input.yarnParameters = JSON.parse(await readFile(flags['yarn-parameters'], 'utf8'));
  input.options = { kb: Number(flags.kb ?? 2e-3) };
  if (![2e-4, 2e-3].includes(input.options.kb)) throw new Error('FT-1 review uses kb 0.0002 or 0.002.');
  const result = await writeGeometryReview(input, path.resolve(flags.out), { includeTemplateImages: caseName !== 'all-k' });
  if (!geometryReviewAccepted(result) || !result.reviewImagesPass) process.exitCode = 2;
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  main().catch(error => { console.error(error); process.exitCode = 1; });
}
