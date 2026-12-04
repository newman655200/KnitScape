import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { decodePng } from '../../scripts/lib/fabric-texture-png.mjs';
import { encodePng } from '../../src/fabricTexture/png.js';
import { createReviewImage } from '../../src/fabricTexture/review.js';

const FACES = ['technicalFace', 'technicalBack'];
const CLASSES = ['leg', 'head', 'sinker', 'tuck', 'float', 'unknown'];
const FRACTIONS = ['coverage', 'plating', ...CLASSES];
const mod = (value, size) => ((value % size) + size) % size;
const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');

function sameSize(a, b) {
  assert.equal(a.width, b.width, 'Image dimensions (width) must agree.');
  assert.equal(a.height, b.height, 'Image dimensions (height) must agree.');
}

/** Match FT-2: plating is a yarn role, independent of the structural point class. */
export function faceStatistics(yarnIds, classIds, structure) {
  sameSize(yarnIds, classIds);
  assert.ok([yarnIds, classIds].every(map => map.channels === 1 && map.bitDepth === 8),
    'yarnId/classId must be un-antialiased 8-bit grayscale IDs.');
  const byId = new Map(CLASSES.map(name => [structure.sampleClassIds[name], name]));
  assert.equal(byId.size, CLASSES.length, 'Exported FT-2 class mapping must contain six distinct categories.');
  assert.ok([...byId.keys()].every(id => Number.isInteger(id) && id > 0), 'Missing exported FT-2 category IDs.');
  const counts = Object.fromEntries(['covered', 'plating', ...CLASSES].map(name => [name, 0]));
  const yarnPixelCounts = structure.yarns.map(() => 0);
  for (let i = 0; i < yarnIds.data.length; i++) {
    const id = yarnIds.data[i], categoryId = classIds.data[i];
    if (id === 0) {
      assert.equal(categoryId, 0, `classId background mismatch at pixel ${i}.`);
      continue;
    }
    const yarn = structure.yarns[id - 1];
    assert.ok(yarn, `Unknown yarnId ${id} at pixel ${i}.`);
    const category = byId.get(categoryId);
    assert.ok(category, `Unknown foreground classId ${categoryId} at pixel ${i}.`);
    counts.covered++;
    yarnPixelCounts[id - 1]++;
    if (yarn.role === 'plating') counts.plating++;
    counts[category]++;
  }
  return { counts, yarnPixelCounts, coverageFraction: counts.covered / yarnIds.data.length,
    ...Object.fromEntries(['plating', ...CLASSES].map(name =>
      [`${name}Fraction`, counts.covered ? counts[name] / counts.covered : 0])) };
}

/** Offset means shifted(x,y) samples original(x+dx,y+dy); rows increase downward. */
export function compareShifted(original, shifted, sampleOffsetPixels) {
  sameSize(original, shifted);
  assert.equal(original.channels, shifted.channels, 'Image channels must agree.');
  assert.equal(original.bitDepth, shifted.bitDepth, 'Image bit depth must agree.');
  assert.ok(sampleOffsetPixels?.length === 2 && sampleOffsetPixels.every(Number.isInteger),
    'Camera sample offset must contain two integer pixels.');
  const { width, height, channels, bitDepth } = original;
  const data = bitDepth === 16 ? new Uint16Array(original.data.length) : new Uint8Array(original.data.length);
  const mismatch = new Uint8Array(width * height);
  let differentPixels = 0, maxAbsoluteDifference = 0, sumAbsoluteDifference = 0;
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const target = y * width + x;
    const source = mod(y + sampleOffsetPixels[1], height) * width + mod(x + sampleOffsetPixels[0], width);
    let changed = false;
    for (let c = 0; c < channels; c++) {
      const difference = Math.abs(original.data[source * channels + c] - shifted.data[target * channels + c]);
      data[target * channels + c] = difference;
      sumAbsoluteDifference += difference;
      maxAbsoluteDifference = Math.max(maxAbsoluteDifference, difference);
      changed ||= difference !== 0;
    }
    if (changed) { differentPixels++; mismatch[target] = 255; }
  }
  return { pixels: width * height, differentPixels, differentPixelFraction: differentPixels / (width * height),
    maxAbsoluteDifference, meanAbsoluteDifference: sumAbsoluteDifference / (width * height * channels),
    normalizedMeanAbsoluteDifference: sumAbsoluteDifference / (width * height * channels * (2 ** bitDepth - 1)),
    absoluteDifference: { width, height, channels, bitDepth, data },
    mismatch: { width, height, channels: 1, bitDepth: 8, data: mismatch } };
}

// Display reduction only; statistics always use the full-resolution decoded PNGs.
function resizeRgb(map, requestedWidth) {
  assert.equal(map.channels, 3, 'Display image must be RGB.');
  assert.equal(map.bitDepth, 8, 'Display image must be 8-bit.');
  const width = Math.min(map.width, requestedWidth), height = Math.max(1, Math.round(map.height * width / map.width));
  if (width === map.width) return map;
  const data = new Uint8Array(width * height * 3);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const x0 = Math.floor(x * map.width / width), x1 = Math.floor((x + 1) * map.width / width);
    const y0 = Math.floor(y * map.height / height), y1 = Math.floor((y + 1) * map.height / height);
    const sums = [0, 0, 0];
    for (let sy = y0; sy < y1; sy++) for (let sx = x0; sx < x1; sx++) {
      for (let c = 0; c < 3; c++) sums[c] += map.data[(sy * map.width + sx) * 3 + c];
    }
    for (let c = 0; c < 3; c++) data[(y * width + x) * 3 + c] = Math.round(sums[c] / ((x1 - x0) * (y1 - y0)));
  }
  return { width, height, channels: 3, bitDepth: 8, data };
}

const FONT = { B: ['110','101','110','101','110'], L: ['100','100','100','100','111'],
  E: ['111','100','110','100','111'], N: ['1001','1101','1011','1001','1001'],
  D: ['110','101','101','101','110'], R: ['110','101','110','101','101'],
  J: ['001','001','001','101','111'], S: ['111','100','111','001','111'],
  '2': ['111','001','111','100','111'], X: ['101','101','010','101','101'], ' ': ['0','0','0','0','0'] };

function label(image, text, left, top, scale = 3) {
  for (const char of text) {
    const glyph = FONT[char];
    for (let y = 0; y < glyph.length; y++) for (let x = 0; x < glyph[y].length; x++) if (glyph[y][x] === '1') {
      for (let dy = 0; dy < scale; dy++) for (let dx = 0; dx < scale; dx++) {
        const px = left + x * scale + dx, py = top + y * scale + dy;
        if (px < image.width && py < image.height) image.data.fill(235, (py * image.width + px) * 3, (py * image.width + px) * 3 + 3);
      }
    }
    left += (glyph[0].length + 1) * scale;
  }
}

export function comparisonImage(blender, js, { panelWidth = 720, gap = 16, header = 40 } = {}) {
  sameSize(blender, js);
  const left = resizeRgb(blender, panelWidth), right = resizeRgb(js, panelWidth);
  const width = left.width + gap + right.width, height = left.height + header;
  const image = { width, height, channels: 3, bitDepth: 8, data: new Uint8Array(width * height * 3).fill(30) };
  for (let y = 0; y < left.height; y++) {
    image.data.set(left.data.subarray(y * left.width * 3, (y + 1) * left.width * 3), ((y + header) * width) * 3);
    image.data.set(right.data.subarray(y * right.width * 3, (y + 1) * right.width * 3), ((y + header) * width + left.width + gap) * 3);
  }
  if (header) { label(image, 'BLENDER 2X2', 12, 12); label(image, 'JS 2X2', left.width + gap + 12, 12); }
  return image;
}

function scalar(map, name) {
  assert.ok(map.channels === 1, `${name} must be grayscale.`);
  return map;
}

function rgb(map, name) {
  assert.equal(map.bitDepth, 8, `${name} must be 8-bit.`);
  assert.ok([3, 4].includes(map.channels), `${name} must be RGB or RGBA.`);
  if (map.channels === 3) return map;
  const data = new Uint8Array(map.width * map.height * 3);
  for (let i = 0; i < map.width * map.height; i++) data.set(map.data.subarray(4 * i, 4 * i + 3), 3 * i);
  return { ...map, channels: 3, data };
}

function statsOnly({ absoluteDifference, mismatch, ...stats }) { return stats; }

function thresholds(statistics, face) {
  const tests = face === 'technicalFace' ? { platingFraction: ['<=', 0.02], legFraction: ['>=', 0.60] }
    : { platingFraction: ['>=', 0.30], legFraction: ['<=', 0.10] };
  return Object.fromEntries(Object.entries(tests).map(([name, [operator, limit]]) => [name,
    { value: statistics[name], operator, limit, pass: operator === '<=' ? statistics[name] <= limit : statistics[name] >= limit }]));
}

function checkHeightRange(range, label) {
  assert.ok(Array.isArray(range) && range.length === 2 && range.every(Number.isFinite) && range[1] > range[0],
    `${label} must contain finite increasing millimeter bounds.`);
}

export async function main(argv = process.argv.slice(2)) {
  const options = {};
  const flags = ['--structure', '--base', '--shift', '--js', '--out', '--js-prefix', '--panel-width'];
  for (let i = 0; i < argv.length; i++) {
    const flag = argv[i];
    if (flag === '--help') {
      console.log('node tools/blender/compare_knit_texture.mjs --structure structure.json --base blender400 --shift shifted400 --js js400 --out comparison [--js-prefix structure] [--panel-width 720]');
      return;
    }
    assert.ok(flags.includes(flag) && !Object.hasOwn(options, flag) && argv[i + 1] && !argv[i + 1].startsWith('--'), `Unknown, duplicate or valueless argument: ${flag}`);
    options[flag] = argv[++i];
  }
  for (const flag of flags.slice(0, 5)) assert.ok(options[flag], `${flag} is required.`);
  const panelWidth = Number(options['--panel-width'] ?? 720);
  assert.ok(Number.isInteger(panelWidth) && panelWidth >= 200, 'Panel width must be an integer >=200.');
  const output = path.resolve(options['--out']), prefix = options['--js-prefix'] ?? 'structure';
  const readJson = async file => JSON.parse(await readFile(file, 'utf8'));
  const structureBytes = await readFile(options['--structure']), structure = JSON.parse(structureBytes);
  const [base, shift, js] = await Promise.all([
    readJson(path.join(options['--base'], 'metadata.json')), readJson(path.join(options['--shift'], 'metadata.json')),
    readJson(path.join(options['--js'], `${prefix}_metadata.json`)),
  ]);
  assert.equal(structure.format, 'knitscape-structure-centerlines');
  for (const dimension of ['W', 'H']) assert.ok(Math.abs(structure.cell[dimension] - js.structure[dimension]) < 1e-12, 'JS / Blender physical cells differ.');
  assert.deepEqual(js.texture.repeat, [1, 1], 'JS baseline must have a single-cell export with --review.');
  assert.equal(base.width, shift.width); assert.equal(base.height, shift.height);
  assert.deepEqual([base.width, base.height], js.texture.unitPixelSize, 'JS / Blender pixel dimensions differ.');
  const sourceHash = sha256(structureBytes);
  assert.equal(base.structureSha256, sourceHash, 'Base render has different structure.json provenance.');
  assert.equal(shift.structureSha256, sourceHash, 'Shift render has different structure.json provenance.');
  const files = [];
  const writePng = async (name, image) => {
    const bytes = await encodePng(image);
    await writeFile(path.join(output, name), bytes);
    files.push({ name, bytes: bytes.length, width: image.width, height: image.height, sha256: sha256(bytes) });
  };
  await mkdir(output, { recursive: true });
  const result = { schemaVersion: 1, generatedAt: new Date().toISOString(), structureSha256: sourceHash,
    inputs: Object.fromEntries(['--structure', '--base', '--shift', '--js'].map(flag => [flag.slice(2), path.resolve(options[flag])])),
    physicalSizeMm: [structure.cell.W, structure.cell.H], pixelSize: [base.width, base.height],
    statisticsConvention: 'Coverage divides by all pixels; role plating and structural class fractions independently divide by yarnId != 0. No opacity weighting. Same denominator as FT-2.',
    translationConvention: 'shifted(x,y) compares original(x+sampleOffsetPixels[0],y+sampleOffsetPixels[1]) modulo dimensions; row 0 is maximum y.',
    differenceConvention: 'Raw decoded integer sample differences, no tolerance. Means average absolute RGB channel difference, including background. yarnId numeric max is an encoding diagnostic, not physical distance.',
    previewConvention: 'Actual Blender PBR maps use the existing FT-2 createReviewImage fixed lighting; JS panel is the actual --review output. Display-only area reduction; statistics remain full resolution. Blender left / JS right.',
    faces: {}, files };
  const readMap = async (directory, face, name) => {
    const map = decodePng(await readFile(path.join(directory, `${face}_${name}.png`)));
    assert.deepEqual([map.width, map.height], [base.width, base.height], `${face}_${name} dimensions disagree with metadata.`);
    return ['baseColor', 'normal'].includes(name) ? rgb(map, name) : scalar(map, name);
  };
  for (const face of FACES) {
    const names = ['baseColor', 'normal', 'roughness', 'ao', 'opacity', 'height', 'yarnId', 'classId'];
    const maps = Object.fromEntries(await Promise.all(names.map(async name => [name, await readMap(options['--base'], face, name)])));
    assert.equal(maps.height.bitDepth, 16, 'Height must retain 16-bit grayscale precision.');
    const statistics = faceStatistics(maps.yarnId, maps.classId, structure);
    const shifted = Object.fromEntries(await Promise.all(['baseColor', 'height', 'yarnId'].map(async name => [name, await readMap(options['--shift'], face, name)])));
    const offset = shift.faces[face].cameraShiftSamplePixels;
    assert.deepEqual(base.faces[face].cameraShiftSamplePixels, [0, 0], 'Base camera must be unshifted.');
    const comparisons = Object.fromEntries(['baseColor', 'height', 'yarnId'].map(name => [name, compareShifted(maps[name], shifted[name], offset)]));
    const baseRange = base.faces[face].heightRangeMm, shiftRange = shift.faces[face].heightRangeMm;
    checkHeightRange(baseRange, `${face} base height range`); checkHeightRange(shiftRange, `${face} shift height range`);
    assert.deepEqual(baseRange, shiftRange, 'Base/shift height normalization bounds must match for raw height comparison.');
    const jsStatistics = js.faces[face];
    const faceResult = { blender: statistics, js: Object.fromEntries(['counts', 'yarnPixelCounts', ...FRACTIONS.map(name => `${name}Fraction`)].map(name => [name, jsStatistics[name]])),
      blenderMinusJs: Object.fromEntries(FRACTIONS.map(name => [`${name}Fraction`, statistics[`${name}Fraction`] - jsStatistics[`${name}Fraction`]])),
      referenceThresholds: { blender: thresholds(statistics, face), js: thresholds(jsStatistics, face) },
      heightRangeMm: { blender: baseRange, js: [jsStatistics.heightMinMm, jsStatistics.heightMaxMm] },
      tiling: { sampleOffsetPixels: offset, ...Object.fromEntries(Object.entries(comparisons).map(([name, diff]) => [name, statsOnly(diff)])),
        heightMaxAbsoluteDifferenceMm: comparisons.height.maxAbsoluteDifference * (baseRange[1] - baseRange[0]) / 65535,
        yarnIdDifferenceAboveOnePercent: comparisons.yarnId.differentPixelFraction > 0.01 } };
    result.faces[face] = faceResult;
    await writePng(`${face}_yarnId_shift_mismatch.png`, comparisons.yarnId.mismatch);
    await writePng(`${face}_height_shift_difference.png`, comparisons.height.absoluteDifference);
    await writePng(`${face}_baseColor_shift_difference.png`, comparisons.baseColor.absoluteDifference);
    const reviewMaps = { ...maps, ambientOcclusion: maps.ao };
    const blenderReview = createReviewImage(reviewMaps, [2, 2]);
    const jsReviewFile = path.join(options['--js'], `${prefix}_${face}_review2x2.png`);
    const jsReviewBytes = await readFile(jsReviewFile), jsReview = rgb(decodePng(jsReviewBytes), 'JS review');
    faceResult.jsReviewSha256 = sha256(jsReviewBytes);
    await writePng(`${face}_comparison2x2.png`, comparisonImage(blenderReview, jsReview, { panelWidth }));
    await writePng(`${face}_tile3x3.png`, resizeRgb(createReviewImage(reviewMaps, [3, 3]), Math.round(panelWidth * 1.5)));
  }
  await writeFile(path.join(output, 'comparison.json'), JSON.stringify(result, null, 2) + '\n');
  console.log(JSON.stringify({ output, statistics: result.faces, files }, null, 2));
  return result;
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  main().catch(error => { console.error(error.stack); process.exitCode = 1; });
}
