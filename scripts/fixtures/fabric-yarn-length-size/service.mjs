import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { mkdir, mkdtemp, readFile, readdir, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { homedir, tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import { createProjectPackage as pack, readProjectPackage as read } from '../../../src/actions/projectPackage.js';
import { computeFabricBakeSignature } from '../../../src/domain/fabricBakeInput.js';
import { createLocalService } from '../../../tools/local-service/service.mjs';

const root = fileURLToPath(new URL('../../../', import.meta.url));
const { project, registry } = await read(new Blob([await readFile(join(root, 'public/current-SOP.knitscape'))]));
const assigned = [...new Set(project.singleJerseyCamProgram.feeds.flatMap(feed => feed.yarns.map(y => y.yarnId)))];
// FT-3-1c validator's SOP reference inputs, not physical measurements.
for (const [index, id] of assigned.entries()) {
  Object.assign(project.yarnLibrary.find(y => y.id === id), { linearDensity: { value: index ? 2.22 : 8, unit: 'tex' },
    fiberDensity: index ? 1.21 : 1.202415459, packingFraction: index ? 1 : 0.5 });
}
const input = await pack(project, registry);
const size = { wpc: 22.6, cpc: 44.5, source: 'processCard' }, pxPerMm = 200;
const signature = fields => computeFabricBakeSignature({ project, registry, size: { ...size, ...fields }, pxPerMm });
// Computed in the unmodified 98d1d52 worktree with scripts/validate-fabric-bake-service.mjs inputs.
const original = 'fb1-2cc25bb29d1114000a1aa91dc917065357d62c61abe680a4a81132325c222c0b';
assert.equal(await signature(), original);
assert.equal(await signature({ sizing: 'density' }), original);
const byLength = await signature({ sizing: 'yarnLength' });
assert.notEqual(byLength, original);
console.log('PASS: FT-3-1c signature preserved for implicit and explicit density, yarnLength distinct');

const archive = resolve(process.env.KNITSCAPE_TEST_CACHE_DIR ?? join(homedir(), 'Documents', 'KnitScape', 'archives',
  'ft3-blender-page-2026-12-05', 'FT-3-1d', 'validator'));
await mkdir(archive, { recursive: true });
const run = await mkdtemp(join(archive, 'length-service-')), kept = join(run, 'kept');
console.log('Service fixtures:', run);
// Isolate os.tmpdir() for synchronous cleanup checks, even with other local services running.
const tempKey = process.platform === 'win32' ? 'TEMP' : 'TMPDIR', previous = process.env[tempKey];
process.env[tempKey] = join(run, 'tmp');
await mkdir(tmpdir());
const fixture = join(root, 'scripts/fixtures/fabric-bake-service/process.mjs');
const server = createServer();
let mode = 'success', starts = 0;
const service = createLocalService({ repositoryRoot: root, httpServer: server, projectsDirectory: join(run, 'Projects'),
  keepDirectory: kept,
  findBlender: async () => ({ available: true, blender: { path: process.execPath, commandPrefix: [fixture, '--fixture-mode', mode] } }),
  geometryCommand: ({ jobFile }) => {
    starts++;
    return { executable: process.execPath, args: [fixture, '--fixture-mode', mode, '--job', jobFile] };
  } });
server.on('request', service.handle);
await new Promise(done => server.listen(0, '127.0.0.1', done));
const api = (path, method = 'GET', body) => fetch(`http://127.0.0.1:${server.address().port}/api/${path}`,
  { method, body, headers: { 'X-KnitScape-Api': '1' } });
const submit = (sizing, blob = input) => api('fabric-bake/jobs?' + new URLSearchParams({ ...size, pxPerMm, sizing }), 'POST', blob);
const jobDir = id => join(tmpdir(), 'knitscape-bake-' + id);
async function bake(testMode, sizing, blob) {
  mode = testMode;
  const accepted = await submit(sizing, blob);
  const { id, error } = await accepted.json();
  assert.equal(accepted.status, 202, JSON.stringify(error));
  const seen = [];
  for (const deadline = Date.now() + 20000; Date.now() < deadline; await delay(25)) {
    const current = await (await api('fabric-bake/jobs/' + id)).json();
    if (sizing === 'density' || current.stage !== 'geometry') assert.ok(!Object.hasOwn(current, 'geometryRun'));
    if (current.geometryRun && testMode === 'length-success' && current.geometryRun.index !== seen.at(-1)) {
      assert.deepEqual(current.geometryRun, { index: seen.length + 1, max: 4 });
      seen.push(current.geometryRun.index);
      await writeFile(join(jobDir(id), 'seen-' + seen.length), 'seen');
    }
    if (current.state !== 'running') {
      if (testMode === 'length-success') assert.deepEqual(seen, [1, 2]);
      return current;
    }
  }
  throw new Error('Timed out waiting for fixture job ' + id);
}

async function roundtrip(bake, name) {
  const result = structuredClone(bake);
  for (const asset of Object.values(result.assets)) {
    const response = await api(asset.url.slice('/api/'.length));
    assert.equal(response.status, 200);
    asset.assetRef = registry.register(await response.blob());
    delete asset.url;
  }
  const packed = await pack({ ...project, fabricTextureBake: result }, registry);
  const restored = await read(packed);
  try {
    const saved = restored.project.fabricTextureBake;
    assert.deepEqual(saved.cell, result.cell);
    assert.deepEqual(saved.geometrySummary, result.geometrySummary);
    assert.equal((await api('projects/' + name, 'PUT', packed)).status, 200);
    restored.project.yarnLibrary.find(y => y.id === assigned[0]).linearDensity.value++;
    const changed = await pack(restored.project, restored.registry);
    assert.equal((await api('projects/' + name + '-edited', 'PUT', changed)).status, 200);
    const { projects } = await (await api('projects')).json();
    assert.equal(projects.find(p => p.name === name).bakeStale, false);
    assert.equal(projects.find(p => p.name === name + '-edited').bakeStale, true);
  } finally { restored.registry.clear(); }
}

try {
  const invalid = await submit('other');
  assert.equal(invalid.status, 400);
  assert.equal((await invalid.json()).error.code, 'INVALID_BAKE_OPTIONS');
  const missing = structuredClone(project);
  missing.singleJerseyCamProgram.feeds[3].yarns[0].yarnLengthCmPer100Needles = 0;
  delete missing.singleJerseyCamProgram.feeds[1].yarns[1].relaxedLengthCmPer100Needles;
  const absent = await submit('yarnLength', await pack(missing, registry));
  assert.equal(absent.status, 400);
  const { error } = await absent.json();
  assert.equal(error.code, 'YARN_LENGTH_MISSING');
  assert.deepEqual(error.details.feeds, [{ feed: 3, yarnId: assigned[0] }]);
  assert.equal(starts, 0);
  assert.deepEqual(await readdir(tmpdir()), []);
  console.log('PASS: invalid sizing and missing main length rejected before geometry, no job directories left');

  const density = await bake('success', 'density');
  assert.equal(density.state, 'done');
  const old = density.result.fabricTextureBake;
  assert.equal(old.signature, original);
  assert.deepEqual(old.cell, size);
  assert.deepEqual(Object.keys(old.geometrySummary), ['W', 'H', 'm', 'n', 'S', 'kb', 'stopCondition', 'rhoSeg',
    'rhoOwn', 'maxSegmentStrain', 'yarnCount', 'sampleCount', 'yarns']);
  await roundtrip(old, 'density');
  console.log('PASS: density result keys, package roundtrip and project freshness');

  const success = await bake('length-success', 'yarnLength');
  assert.equal(success.state, 'done', JSON.stringify(success.error));
  const result = success.result.fabricTextureBake;
  assert.equal(result.signature, byLength);
  const job = JSON.parse(await readFile(join(kept, success.id, 'job.json')));
  assert.equal(job.sizing, 'yarnLength');
  assert.deepEqual(job.ratio, { wpc: 22.6, cpc: 44.5, source: 'processCardDerived', description: job.size.wpc.description });
  assert.deepEqual(result.cell, { ...size, sizing: 'yarnLength', derived: { wpc: 20, cpc: 40 } });
  assert.deepEqual(result.geometrySummary.sizing, { derived: { wpc: 20, cpc: 40, scale: 1.13 },
    targetMainMeanMmPerNeedle: 2.3, runs: 2, residualMin: -0.003, residualMax: 0.002,
    allowanceMin: 1.05, allowanceMax: 1.15, deviation: { wpc: 22.6 / 20 - 1, cpc: 44.5 / 40 - 1 },
    excludes: 'Fixture excludes spandex retraction.' });
  await roundtrip(result, 'length');
  console.log('PASS: yarnLength progress, density provenance, result summary, package roundtrip and project freshness');

  for (const [testMode, code] of [['length-short', 'YARN_LENGTH_TOO_SHORT'], ['length-unconverged', 'YARN_LENGTH_NOT_CONVERGED'],
    ['length-large', 'BAKE_IMAGE_TOO_LARGE'], ['length-abort', 'GEOMETRY_FAILED']]) {
    const failed = await bake(testMode, 'yarnLength');
    assert.equal(failed.state, 'failed');
    assert.equal(failed.error.code, code);
    if (testMode === 'length-large') assert.deepEqual(failed.error.details, { width: 2001, height: 2000, wpc: 20, cpc: 40 });
    else if (testMode === 'length-abort') {
      assert.deepEqual(failed.error.details, { stopCondition: null, rhoSeg: null, S: null, run: 2 });
    } else {
      const archived = JSON.parse(await readFile(join(kept, failed.id, 'error.json')));
      const { code: archivedCode, runs, timings, memory, ...details } = archived;
      assert.equal(archivedCode, code);
      assert.deepEqual(failed.error.details, details);
    }
    const calls = (await readFile(join(kept, failed.id, 'fixture-calls.jsonl'), 'utf8')).trim().split('\n').map(JSON.parse);
    assert.deepEqual(calls.map(call => call.geometry), [true]);
    assert.ok(!existsSync(jobDir(failed.id)));
    console.log('PASS:', code, 'before Blender, job directory removed');
  }
} finally {
  await service.close();
  await new Promise(done => server.close(done));
  registry.clear();
  if (previous === undefined) delete process.env[tempKey];
  else process.env[tempKey] = previous;
}
