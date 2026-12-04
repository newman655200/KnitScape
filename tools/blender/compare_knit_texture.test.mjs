import assert from 'node:assert/strict';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { existsSync } from 'node:fs';
import { mkdir, mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { encodePng } from '../../src/fabricTexture/png.js';
import { decodePng } from '../../scripts/lib/fabric-texture-png.mjs';
import { createReviewImage } from '../../src/fabricTexture/review.js';

const implementation = new URL('./compare_knit_texture.mjs', import.meta.url);
assert.ok(existsSync(fileURLToPath(implementation)), 'BL-0 comparison implementation must exist');
const { faceStatistics, compareShifted, comparisonImage } = await import(implementation);
const map = (width, height, data, channels = 1, bitDepth = 8) => ({ width, height, channels, bitDepth,
  data: bitDepth === 16 ? Uint16Array.from(data) : Uint8Array.from(data) });
const structure = { yarns: [{ role: 'main' }, { role: 'plating' }],
  sampleClassIds: { background: 0, leg: 1, head: 2, sinker: 3, tuck: 4, float: 5, unknown: 6 } };

test('FT-2 statistics count plating independently and divide classes by covered pixels', () => {
  const result = faceStatistics(map(3, 2, [0, 1, 1, 2, 2, 1]), map(3, 2, [0, 1, 2, 1, 4, 6]), structure);
  assert.equal(result.coverageFraction, 5 / 6);
  assert.equal(result.platingFraction, 2 / 5);
  assert.equal(result.legFraction, 2 / 5);
  assert.equal(result.tuckFraction, 1 / 5);
  assert.deepEqual(result.yarnPixelCounts, [3, 2]);
  assert.deepEqual(result.counts, { covered: 5, plating: 2, leg: 2, head: 1, sinker: 0, tuck: 1, float: 0, unknown: 1 });
});

test('unknown foreground IDs and missing foreground categories are rejected', () => {
  assert.throws(() => faceStatistics(map(1, 1, [3]), map(1, 1, [1]), structure), /yarnId/);
  assert.throws(() => faceStatistics(map(1, 1, [1]), map(1, 1, [0]), structure), /classId/);
  assert.throws(() => faceStatistics(map(1, 1, [0]), map(1, 1, [1]), structure), /background/);
});

test('camera sample offset respects row-down coordinates, negative offsets and odd dimensions', () => {
  const original = map(3, 3, [0, 1, 2, 3, 4, 5, 6, 7, 8]);
  // shifted(x,y) = original(x+1,y-1), modulo the image dimensions.
  const shifted = map(3, 3, [7, 8, 6, 1, 2, 0, 4, 5, 3]);
  const result = compareShifted(original, shifted, [1, -1]);
  assert.equal(result.differentPixels, 0);
  assert.equal(result.maxAbsoluteDifference, 0);
  assert.equal(compareShifted(original, shifted, [-1, 1]).differentPixels, 9);
});

test('16-bit height uses full integer differences without 8-bit truncation', () => {
  const result = compareShifted(map(2, 1, [0, 65535], 1, 16), map(2, 1, [0, 256], 1, 16), [0, 0]);
  assert.equal(result.differentPixelFraction, 0.5);
  assert.equal(result.maxAbsoluteDifference, 65279);
  assert.equal(result.meanAbsoluteDifference, 65279 / 2);
});

test('RGB differences report changed pixels separately from channel mean', () => {
  const result = compareShifted(map(2, 1, [0, 10, 20, 30, 40, 50], 3), map(2, 1, [0, 14, 20, 30, 40, 50], 3), [0, 0]);
  assert.equal(result.differentPixels, 1);
  assert.equal(result.maxAbsoluteDifference, 4);
  assert.equal(result.meanAbsoluteDifference, 4 / 6);
  assert.deepEqual(Array.from(result.absoluteDifference.data), [0, 4, 0, 0, 0, 0]);
  assert.throws(() => compareShifted(map(1, 1, [1]), map(2, 1, [1, 2]), [0, 0]), /dimensions/);
  assert.throws(() => compareShifted(map(1, 1, [1]), map(1, 1, [1]), [0.5, 0]), /integer/);
});

test('side-by-side comparison retains both measured image panels without resampling at native size', () => {
  const a = map(2, 1, [10, 20, 30, 40, 50, 60], 3);
  const b = map(2, 1, [70, 80, 90, 100, 110, 120], 3);
  const image = comparisonImage(a, b, { panelWidth: 2, gap: 1, header: 0 });
  assert.equal(image.width, 5);
  assert.equal(image.height, 1);
  assert.deepEqual(Array.from(image.data), [10, 20, 30, 40, 50, 60, 30, 30, 30, 70, 80, 90, 100, 110, 120]);
});

test('standalone CLI checks provenance, compares PNGs and creates report/review artifacts', async () => {
  // Synthetic-only evidence has its own archive directory; it is never a formal BL-0 render.
  const parent = path.join(process.env.USERPROFILE, 'Documents/KnitScape/archives/bl0-blender-bake-2026-12-03/comparison-selftest');
  await mkdir(parent, { recursive: true });
  const directory = await mkdtemp(path.join(parent, 'fixture-'));
  const dirs = Object.fromEntries(['base', 'shift', 'js', 'output'].map(name => [name, path.join(directory, name)]));
  await Promise.all(Object.values(dirs).map(name => mkdir(name)));
  const width = 6, height = 5;
  const yarnId = map(width, height, Array.from({ length: width * height }, (_, i) => i === 0 ? 0 : i % 2 + 1));
  const classId = map(width, height, Array.from(yarnId.data, id => id === 0 ? 0 : id === 1 ? 1 : 4));
  const scalarMap = value => map(width, height, Array(width * height).fill(value));
  const rgbMap = values => map(width, height, Array.from({ length: width * height }, () => values).flat(), 3);
  const maps = { yarnId, classId, baseColor: rgbMap([80, 120, 160]), normal: rgbMap([128, 128, 255]),
    roughness: scalarMap(180), ao: scalarMap(240), opacity: scalarMap(255),
    height: map(width, height, Array.from({ length: width * height }, (_, i) => i * 1700), 1, 16) };
  const shiftPixels = [3, -3];
  const shiftImage = original => {
    const shifted = { ...original, data: original.data.slice() };
    for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
      const source = ((y + shiftPixels[1] + height) % height) * width + (x + shiftPixels[0]) % width;
      for (let c = 0; c < original.channels; c++) shifted.data[(y * width + x) * original.channels + c] = original.data[source * original.channels + c];
    }
    return shifted;
  };
  const source = { ...structure, format: 'knitscape-structure-centerlines', version: 1, cell: { W: 0.3, H: 0.25 } };
  const sourceBytes = JSON.stringify(source), sourceFile = path.join(directory, 'structure.json');
  await writeFile(sourceFile, sourceBytes);
  const structureSha256 = createHash('sha256').update(sourceBytes).digest('hex');
  const faces = ['technicalFace', 'technicalBack'];
  const metadata = { width, height, structureSha256,
    faces: Object.fromEntries(faces.map(face => [face, { heightRangeMm: [-2, 3], cameraShiftSamplePixels: [0, 0] }])) };
  await writeFile(path.join(dirs.base, 'metadata.json'), JSON.stringify(metadata));
  await writeFile(path.join(dirs.shift, 'metadata.json'), JSON.stringify({ ...metadata,
    faces: Object.fromEntries(faces.map(face => [face, { heightRangeMm: [-2, 3], cameraShiftSamplePixels: shiftPixels }])) }));
  await writeFile(path.join(dirs.js, 'structure_metadata.json'), JSON.stringify({ structure: source.cell,
    texture: { repeat: [1, 1], unitPixelSize: [width, height] },
    faces: Object.fromEntries(faces.map(face => [face, { ...faceStatistics(yarnId, classId, source), heightMinMm: -1, heightMaxMm: 2 }])) }));
  for (const face of faces) {
    for (const [name, image] of Object.entries(maps)) {
      await writeFile(path.join(dirs.base, `${face}_${name}.png`), await encodePng(image));
      if (['baseColor', 'height', 'yarnId'].includes(name)) await writeFile(path.join(dirs.shift, `${face}_${name}.png`), await encodePng(shiftImage(image)));
    }
    await writeFile(path.join(dirs.js, `structure_${face}_review2x2.png`), await encodePng(createReviewImage({ ...maps, ambientOcclusion: maps.ao }, [2, 2])));
  }
  const args = [fileURLToPath(implementation), '--structure', sourceFile, '--base', dirs.base, '--shift', dirs.shift, '--js', dirs.js, '--out', dirs.output];
  const run = spawnSync(process.execPath, args, { encoding: 'utf8' });
  assert.equal(run.status, 0, run.stderr);
  const result = JSON.parse(await readFile(path.join(dirs.output, 'comparison.json'), 'utf8'));
  assert.equal(result.files.length, 10);
  for (const face of faces) {
    assert.equal(result.faces[face].tiling.height.maxAbsoluteDifference, 0);
    assert.equal(result.faces[face].tiling.yarnId.differentPixels, 0);
    assert.equal(result.faces[face].blenderMinusJs.legFraction, 0);
    const comparison = decodePng(await readFile(path.join(dirs.output, `${face}_comparison2x2.png`)));
    assert.equal(comparison.width, 40);
    assert.equal(comparison.height, 50);
  }
  await writeFile(path.join(dirs.base, 'metadata.json'), JSON.stringify({ ...metadata, structureSha256: 'wrong-source' }));
  const invalid = spawnSync(process.execPath, args, { encoding: 'utf8' });
  assert.notEqual(invalid.status, 0);
  assert.match(invalid.stderr, /different structure.json provenance/);
  // Restore the fixture so the archive is directly inspectable after the negative test.
  await writeFile(path.join(dirs.base, 'metadata.json'), JSON.stringify(metadata));
});
