import { buildStructureCenterlines } from "./structureCenterlines.js";
import { bakeGeometry } from "./bakeGeometry.js";
import { computeAmbientOcclusion } from "./ambientOcclusion.js";
import { normalizeYarnMaterial } from "./yarnMaterial.js";
import { normalizeFuzzParameters, generateYarnFibers, bakeYarnFuzz, mergeYarnFuzz } from "./yarnFuzz.js";
import { composeMaps } from "./composeMaps.js";
import { encodePng } from "./png.js";
import { createStructureTextureMetadata } from "./structureTextureMetadata.js";

const FACES = ["technicalFace", "technicalBack"];
const FIBER_DIAMETER_MM = 0.021;

function validateGeometryInput(result, pxPerMm) {
  if (!result?.cell || !Array.isArray(result.yarns) || !result.yarns.length || !result.report) {
    throw new TypeError("A complete fabricGeometry result is required.");
  }
  if (result.report.stopCondition) throw new Error(`Structure geometry stopped: ${result.report.stopCondition}`);
  if (!(Number.isFinite(pxPerMm) && pxPerMm > 0)) throw new RangeError("pxPerMm must be positive and finite.");
  if (!(Math.round(result.cell.W * pxPerMm) > 0 && Math.round(result.cell.H * pxPerMm) > 0)) {
    throw new RangeError("Resolution gives an empty pixel grid.");
  }
}

function addStructureFaceStatistics(result, geometry) {
  const counts = { covered: 0, plating: 0, leg: 0, head: 0, sinker: 0, tuck: 0, float: 0, unknown: 0 };
  const yarnPixelCounts = result.yarns.map(() => 0);
  for (let i = 0; i < geometry.coverage.length; i++) {
    if (!geometry.coverage[i]) continue;
    counts.covered++;
    const yi = geometry.yarnIndices[i], yarn = result.yarns[yi];
    yarnPixelCounts[yi]++;
    if (yarn.role === "plating") counts.plating++;
    const label = yarn.pointLabels?.[geometry.nodeIndices[i]];
    const category = label?.operation === "T" ? "tuck" : label?.operation === "M" ? "float"
      : label?.operation === "K" && ["legLeft", "legRight"].includes(label.segment) ? "leg"
        : label?.operation === "K" && ["head", "sinker"].includes(label.segment) ? label.segment : "unknown";
    counts[category]++;
  }
  Object.assign(geometry.diagnostics, { counts, yarnPixelCounts,
    ...Object.fromEntries(["plating", "leg", "head", "sinker", "tuck", "float", "unknown"].map(key =>
      [`${key}Fraction`, counts.covered ? counts[key] / counts.covered : 0])) });
}

/** Read-only FT-1c geometry to two exact multi-yarn surfaces, with structural face signs. */
export function bakeStructureTextureGeometry(result, { pxPerMm = 400 } = {}) {
  validateGeometryInput(result, pxPerMm);
  const start = performance.now(), centerlines = buildStructureCenterlines(result);
  const timings = { centerlineMs: performance.now() - start }, faces = {}, ao = {};
  const diameter = Math.max(...result.yarns.map(yarn => yarn.diameterMm));
  for (const face of FACES) {
    const begin = performance.now();
    faces[face] = bakeGeometry(centerlines, { face, pxPerMm, faceSign: face === "technicalFace" ? 1 : -1 });
    addStructureFaceStatistics(result, faces[face]);
    timings[`${face}GeometryMs`] = performance.now() - begin;
    const aoStart = performance.now();
    ao[face] = computeAmbientOcclusion(faces[face], diameter);
    timings[`${face}AoMs`] = performance.now() - aoStart;
  }
  return { centerlines, faces, ao, timings };
}

/** Shared browser/Node pipeline. Read-only raw fuzz fragments are available only during onFaceBaked. */
export async function bakeStructureTexture({ result, yarnLibrary, materialsByYarnId = {}, textureGeometry,
  pxPerMm = 400, repeat = [1, 1], prefix = "structure", fuzzSource, fuzzOptions = {},
  generatorVersion = "app", generatedAt = new Date().toISOString(), sourceProjectFile = null, repositoryRoot,
  onFaceBaked }) {
  validateGeometryInput(result, pxPerMm);
  if (!Array.isArray(repeat) || repeat.length !== 2 || repeat.some(value => !Number.isSafeInteger(value) || value < 1)) {
    throw new RangeError("repeat must contain two positive integer counts.");
  }
  if (!/^[\w.-]+$/.test(prefix) || prefix === "." || prefix === "..") throw new RangeError("Invalid filename prefix.");
  if (!Array.isArray(yarnLibrary)) throw new TypeError("A yarnLibrary array is required.");
  const library = new Map(yarnLibrary.map(yarn => [yarn.id, yarn]));
  for (const yarn of result.yarns) if (!library.has(yarn.yarnId)) throw new Error(`Missing yarnLibrary record for ${yarn.yarnId}.`);
  const geometry = textureGeometry ?? bakeStructureTextureGeometry(result, { pxPerMm });
  const timings = { ...geometry.timings }, materialStart = performance.now();
  const sourceMaterials = result.yarns.map(yarn => ({ id: yarn.yarnId, name: library.get(yarn.yarnId).name,
    ...(Object.hasOwn(materialsByYarnId, yarn.yarnId) ? materialsByYarnId[yarn.yarnId] : {}) }));
  const materials = sourceMaterials.map((source, i) => normalizeYarnMaterial(source, {
    diameterMm: result.yarns[i].diameterMm, lengthMm: geometry.centerlines[i].lengthMm, pxPerMm }));
  const baseSeed = fuzzOptions.seed ?? 1;
  const requestedFuzzSource = fuzzSource ?? fuzzOptions.fuzzSource;
  const defaultFuzzSource = requestedFuzzSource == null;
  const fuzzParameters = sourceMaterials.map((source, i) => normalizeFuzzParameters(source, {
    ...fuzzOptions, seed: baseSeed + i,
    fuzzSource: result.yarns[i].role === "plating" ? "off" : requestedFuzzSource ?? "off",
  }));
  timings.materialMs = performance.now() - materialStart;
  const fiberStart = performance.now();
  const fibersByYarn = geometry.centerlines.map((centerline, i) => generateYarnFibers(centerline,
    fuzzParameters[i], { fiberDiameterMm: FIBER_DIAMETER_MM }));
  timings.fibersMs = performance.now() - fiberStart;
  const files = {}, composed = {}, fuzz = {}, fuzzByYarn = {};
  for (const face of FACES) {
    const fuzzStart = performance.now();
    // Disabled yarns share an empty grid only within this face. Each yarn still
    // owns its diagnostics; the read-only callback receives full-length arrays.
    const emptyFragments = fuzzParameters.some(value => value.fuzzSource === "off")
      ? new Array(geometry.faces[face].width * geometry.faces[face].height) : undefined;
    fuzzByYarn[face] = geometry.centerlines.map((centerline, i) => bakeYarnFuzz(centerline,
      geometry.faces[face], materials[i], { parameters: fuzzParameters[i], fibers: fibersByYarn[i],
        fiberDiameterMm: FIBER_DIAMETER_MM, emptyFragments }));
    fuzz[face] = mergeYarnFuzz(geometry.faces[face], fuzzByYarn[face], { emptyFragments });
    timings[`${face}FuzzMs`] = performance.now() - fuzzStart;
    const composeStart = performance.now();
    composed[face] = composeMaps(geometry.faces[face], materials, geometry.ao[face], { repeat, fuzz: fuzz[face] });
    Object.assign(fuzz[face].diagnostics, composed[face].diagnostics.fuzz);
    timings[`${face}ComposeMs`] = performance.now() - composeStart;
    const encodeStart = performance.now();
    for (const [name, map] of Object.entries(composed[face].maps)) files[`${prefix}_${face}_${name}.png`] = await encodePng(map);
    timings[`${face}EncodeMs`] = performance.now() - encodeStart;
    if (onFaceBaked) await onFaceBaked({ face, fuzzByYarn: fuzzByYarn[face], fuzz: fuzz[face] });
    // Diagnostics remain available for metadata; discard pixel fragments before baking the next face.
    for (const yarnFuzz of fuzzByYarn[face]) delete yarnFuzz.fragments;
    delete fuzz[face].fragments;
  }
  const metadata = createStructureTextureMetadata({ result, geometry, composed, materials, sourceMaterials,
    yarnLibrary, repeat, fuzz, fuzzByYarn, fuzzParameters, fibersByYarn, fiberDiameterMm: FIBER_DIAMETER_MM,
    generatorVersion, generatedAt, sourceProjectFile, repositoryRoot, defaultFuzzSource });
  return { files, metadata, result, geometry, composed, materials, sourceMaterials,
    fuzz, fuzzByYarn, fibersByYarn, fuzzParameters, timings };
}
