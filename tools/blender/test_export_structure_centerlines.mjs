import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mkdtemp, readFile } from 'node:fs/promises';
import path from 'node:path';
import { ZipWriter, Uint8ArrayWriter, Uint8ArrayReader } from '@zip.js/zip.js';
import { buildStructureCenterlines } from '../../src/fabricTexture/structureCenterlines.js';
import { normalizeYarnMaterial } from '../../src/fabricTexture/yarnMaterial.js';
import { encodePng } from '../../src/fabricTexture/png.js';
import { buildStructureExport, writeStructureExport } from '../../scripts/export-structure-centerlines.mjs';

const archive = process.env.BL0_TEST_ARCHIVE ?? 'C:/Users/liuchen/Documents/KnitScape/archives/bl0-blender-bake-2026-12-03';
const labels = [
  { operation: 'K', segment: 'legLeft' }, { operation: 'K', segment: 'head' },
  { operation: 'K', segment: 'legRight' }, { operation: 'K', segment: 'sinker' },
  { operation: 'T' }, { operation: 'M' }, {},
];
function fixture() {
  const points = labels.map((_, i) => [i / labels.length, 0.05 * Math.sin(i), 0.01 * Math.cos(i)]);
  return {
    cell: { W: 1, H: 1, S: 0, m: 1, n: 2 },
    yarns: [0, 1].map(i => ({ id: `feed-${i}:shared`, yarnId: 'shared', role: i ? 'plating' : 'main', feed: i,
      diameterMm: 0.1, points: points.map(p => [p[0], p[1] * (i + 1), p[2]]),
      periodicEndpoint: [1, 0, 0.01], pointLabels: labels })),
    report: { stopCondition: null, segmentContacts: { relaxed: { rhoSeg: 0.95, rhoOwn: Infinity } },
      final: { maxSegmentStrain: 0.01 }, crossingTracking: { maxFlips: 0 } },
    metadata: { model: 'synthetic export contract fixture, not a physical result' },
  };
}
const loaded = { yarnLibrary: [{ id: 'shared', name: 'Shared scan' }],
  materialsByYarnId: { shared: { color: '#abcdef' } }, sourceProjectFile: null };
const source = { repositoryCommit: 'test', generatorVersion: 'test', case: 'fixture', kb: 0.002,
  generatedAt: '2026-12-04T00:00:00.000Z' };

test('exports original sampler values and independent FT-2 structural classes without changing geometry', () => {
  const result = fixture(), before = structuredClone(result);
  const expected = buildStructureCenterlines(result), doc = buildStructureExport(result, loaded, source);
  assert.deepEqual(result, before);
  assert.equal(doc.format, 'knitscape-structure-centerlines');
  assert.equal(doc.version, 1);
  doc.yarns.forEach((yarn, i) => {
    assert.deepEqual(yarn.samples.points, expected[i].points);
    assert.deepEqual(yarn.samples.tangents, expected[i].tangents);
    assert.deepEqual(yarn.samples.arcLengths, Array.from(expected[i].arcLengths));
    assert.deepEqual(yarn.samples.nodeIndices, Array.from(expected[i].nodeIndices));
    assert.deepEqual(yarn.periodicDisplacement, [1, 0, 0]);
    assert.equal(yarn.lengthMm, expected[i].lengthMm);
    assert.equal(yarn.sampleClasses.length, yarn.samples.points.length);
    // Original node order is leg, head, leg, sinker, tuck, float, unknown.
    const classes = [1, 2, 1, 3, 4, 5, 6];
    assert.deepEqual(yarn.sampleClasses, yarn.samples.nodeIndices.map(index => classes[index]));
  });
  assert.equal(doc.yarns[1].role, 'plating');
  assert.ok(doc.yarns[1].sampleClasses.includes(doc.sampleClassIds.leg));
});

test('preserves each feed repeat from the same FT-2 material function', () => {
  const result = fixture(), lines = buildStructureCenterlines(result), doc = buildStructureExport(result, loaded, source);
  doc.yarns.forEach((yarn, i) => {
    const expected = normalizeYarnMaterial(loaded.materialsByYarnId.shared, {
      diameterMm: result.yarns[i].diameterMm, lengthMm: lines[i].lengthMm,
    });
    assert.equal(yarn.materialParameters.adjustedRepeatLengthMm, expected.adjustedRepeatLengthMm);
    assert.equal(yarn.materialParameters.repeatCount, expected.repeatCount);
    assert.deepEqual(yarn.materialParameters.fallbackColor, expected.fallbackColor);
    assert.equal(yarn.materialParameters.roughnessFallback, 0.8);
    assert.equal(yarn.materialParameters.roughnessSource, 'ASSUMPTION');
  });
  assert.notEqual(doc.yarns[0].lengthMm, doc.yarns[1].lengthMm);
  assert.equal(doc.materials.shared.adjustedRepeatLengthMm, null);
  assert.equal(doc.materials.shared.curveParametersSource, 'yarns[].materialParameters');
});

test('rejects stopped, under-separated, or sheared geometry before any output', () => {
  for (const [modify, expected] of [
    [r => { r.report.stopCondition = 'TEST_STOP'; }, /TEST_STOP/],
    [r => { r.report.segmentContacts.relaxed.rhoSeg = 0.899; }, /rhoSeg/],
    [r => { r.cell.S = 0.001; }, /S.*0/],
  ]) {
    const result = fixture(); modify(result);
    assert.throws(() => buildStructureExport(result, loaded, source), expected);
  }
});

test('copies ZIP PNG bytes exactly and records finite-safe JSON without losing Infinity', async () => {
  const { mkdir, writeFile } = await import('node:fs/promises');
  await mkdir(archive, { recursive: true });
  const directory = await mkdtemp(path.join(archive, 'export-contract-'));
  const png = await encodePng({ width: 2, height: 2, channels: 4,
    data: Uint8Array.from([50, 100, 150, 255, 10, 20, 30, 0, 80, 90, 100, 255, 2, 3, 4, 255]) });
  const writer = new ZipWriter(new Uint8ArrayWriter());
  await writer.add('assets/unchanged.png', new Uint8ArrayReader(png));
  const projectFile = path.join(directory, 'source.knitscape');
  await writeFile(projectFile, await writer.close());
  const { decodePng } = await import('../../scripts/lib/fabric-texture-png.mjs');
  const withMap = structuredClone(loaded);
  withMap.materialsByYarnId.shared.baseColor = decodePng(png);
  withMap.materialsByYarnId.shared.files = { baseColor: 'assets/unchanged.png' };
  const doc = buildStructureExport(fixture(), withMap, source);
  const output = path.join(directory, 'output');
  const summary = await writeStructureExport(output, doc, projectFile);
  assert.deepEqual(await readFile(path.join(output, doc.materials.shared.files.baseColor)), Buffer.from(png));
  const json = JSON.parse(await readFile(path.join(output, 'structure.json'), 'utf8'));
  assert.equal(json.geometryReport.segmentContacts.relaxed.rhoOwn, 'Infinity');
  assert.equal(json.materials.shared.maps.baseColor.sha256.length, 64);
  const { createHash } = await import('node:crypto');
  assert.equal(summary.structureSha256, createHash('sha256').update(await readFile(path.join(output, 'structure.json'))).digest('hex'));
});
