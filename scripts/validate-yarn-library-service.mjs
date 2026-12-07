import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { mkdir, readFile, writeFile, readdir, stat } from 'node:fs/promises';
import { homedir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { request } from 'node:http';
import { createServer } from 'vite';
import { ZipReader, ZipWriter, BlobReader, BlobWriter, Uint8ArrayReader, Uint8ArrayWriter } from '@zip.js/zip.js';
import { createYarnAsset, normalizeYarnLibrary } from '../src/domain/yarnLibrary.js';
import { YarnAssetRegistry } from '../src/yarnTexture/yarnAssetRegistry.js';
import { YARN_PBR_MAP_KEYS } from '../src/yarnTexture/yarnScanTexture.js';
import { prepareStructureInput } from '../src/fabricGeometry/structureInput.js';
import { prepareFabricBakeParameters } from '../src/domain/fabricBakeInput.js';
import { readStructureTextureProject } from './lib/structure-texture-input.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const archive = process.env.KNITSCAPE_TEST_CACHE_DIR ?? path.join(homedir(), 'Documents', 'KnitScape', 'archives', 'y2-public-yarn-library-2026-12-06', 'Y2-1');
const run = path.join(archive, `yarn-library-${new Date().toISOString().replace(/[:.]/g, '-')}-${process.pid}`);
await mkdir(run, { recursive: true });
const results = [];
async function check(name, fn) {
  const row = { name, startedAt: new Date().toISOString() };
  try { await fn(); row.passed = true; console.log(`PASS: ${name}`); }
  catch (error) { row.passed = false; row.error = error.stack; console.error(`FAIL: ${name}\n${error.stack}`); }
  row.finishedAt = new Date().toISOString(); results.push(row);
  await writeFile(path.join(run, 'results.json'), JSON.stringify(results, null, 2) + '\n');
}
const identity = await import('../src/domain/yarnIdentity.js');
const { isLibraryYarnId, createLibraryYarnId, normalizeYarnId, yarnContentRecord, computeYarnContentHash, computeYarnMaterialHash, diffYarnContent } = identity;
const { createYarnPackage, readYarnPackage } = await import('../src/actions/yarnPackage.js');
const { createProjectPackage, readProjectPackage } = await import('../src/actions/projectPackage.js');
const stamp = '2026-12-07T00:00:00.000Z';
const pixel = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=', 'base64');
const registry = new YarnAssetRegistry();
const ref = bytes => ({ assetRef: registry.register(new Blob([bytes], { type: 'image/png' })), mimeType: 'image/png', byteLength: bytes.length });
const yarn = normalizeYarnLibrary([{ ...createYarnAsset('yarn-test-1', 'Yarn 2', 'N', stamp), color: '#123456',
  linearDensity: { value: 8, unit: 'tex' }, fiberDensity: 1.14, packingFraction: .5,
  pbr: { baseColor: { ...ref(pixel), fileName: 'sample.png' }, physicalRepeatLengthMm: 12 } }])[0];
async function entries(blob) {
  const reader = new ZipReader(new BlobReader(blob), { useWebWorkers: false });
  try { const result = new Map(); for (const e of await reader.getEntries()) if (!e.directory) result.set(e.filename, Buffer.from(await e.getData(new Uint8ArrayWriter()))); return result; }
  finally { await reader.close(); }
}
async function zip(entries) {
  const writer = new ZipWriter(new BlobWriter('application/octet-stream'), { useWebWorkers: false, level: 0 });
  for (const [name, bytes] of entries) await writer.add(name, new Uint8ArrayReader(Buffer.from(bytes)));
  return writer.close();
}
function assertStringIds(project) {
  const visit = (value, context) => {
    if (!value || typeof value !== 'object') return;
    for (const [key, item] of Object.entries(value)) {
      if (key === 'yarnId' || (context === 'yarnLibrary' && key === 'id')) assert.equal(typeof item, 'string', `${context}.${key}`);
      if (Array.isArray(item)) item.forEach(v => visit(v, key)); else visit(item, context);
    }
  };
  visit({ yarnLibrary: project.yarnLibrary, singleJerseyCamProgram: project.singleJerseyCamProgram }, 'project');
}

await check('ID normalization and library identity rules', () => {
  assert.equal(createYarnAsset(0, 'Yarn 1').id, '0');
  for (const n of [0, 1, 123]) assert.equal(normalizeYarnId(n), String(n));
  for (const id of ['0', 'legacy-string', '  retained  ']) assert.equal(normalizeYarnId(id), id);
  for (const bad of [-1, 1.1, NaN, Infinity, null, undefined, {}, '', ' ']) assert.throws(() => normalizeYarnId(bad), TypeError);
  for (const id of ['yarn-1793283489150', 'yarn-1793283489150-1', createLibraryYarnId(), 'yarn-' + 'x'.repeat(59)]) assert.ok(isLibraryYarnId(id));
  for (const id of ['0', 'sop001-bare-spandex', 'yarn-UPPER', 'yarn-', 'yarn-' + 'x'.repeat(60), 'con', 1, null]) assert.equal(isLibraryYarnId(id), false);
  assert.throws(() => normalizeYarnLibrary([{ ...createYarnAsset(0, 'A'), id: 0 }, createYarnAsset('0', 'B')]), { message: 'Yarn ids must be unique.' });
  assert.deepEqual(normalizeYarnLibrary([], [{ yarns: [{ yarnId: 5 }, { yarnId: '6' }, { yarnId: 'other' }] }]).map(y => [y.id, y.name]), [['5', 'Yarn 6'], ['6', 'Yarn 7'], ['other', 'Yarn other']]);
});

await check('content hashes and leaf differences', async () => {
  const original = await yarnContentRecord(yarn, registry);
  const hash = await computeYarnContentHash(yarn, registry), material = await computeYarnMaterialHash(yarn, registry);
  assert.match(hash, /^yc1-[a-f0-9]{64}$/); assert.match(material, /^ym1-[a-f0-9]{64}$/);
  const metadata = structuredClone(yarn);
  Object.assign(metadata, { id: 'yarn-different', createdAt: '2020-01-01T00:00:00.000Z', updatedAt: '2026-12-06T23:00:00.000Z' });
  metadata.pbr.previewDataUrl = 'data:image/png;base64,' + pixel.toString('base64');
  metadata.pbr.baseColor = { ...ref(pixel), fileName: 'renamed.png' };
  assert.equal(await computeYarnContentHash(metadata, registry), hash); assert.equal(await computeYarnMaterialHash(metadata, registry), material);
  assert.deepEqual(diffYarnContent(original, await yarnContentRecord(metadata, registry)), []);
  const renamed = { ...yarn, name: 'Renamed' };
  assert.notEqual(await computeYarnContentHash(renamed, registry), hash); assert.equal(await computeYarnMaterialHash(renamed, registry), material);
  assert.deepEqual(diffYarnContent(original, await yarnContentRecord(renamed, registry)), [{ path: 'name', kind: 'changed', a: yarn.name, b: 'Renamed' }]);
  const changed = structuredClone(yarn), changedBytes = Buffer.from(pixel); changedBytes[changedBytes.length - 1] ^= 1;
  changed.pbr.baseColor = { ...ref(changedBytes), fileName: 'sample.png' };
  assert.deepEqual(diffYarnContent(original, await yarnContentRecord(changed, registry)).map(d => [d.path, d.kind]), [['pbr.baseColor.sha256', 'changed']]);
  const withOriginal = structuredClone(yarn); withOriginal.pbr.baseColor.original = ref(pixel);
  const extra = await yarnContentRecord(withOriginal, registry);
  const additions = diffYarnContent(original, extra);
  assert.ok(additions.length); assert.ok(additions.every(d => d.path.startsWith('pbr.baseColor.original.') && d.kind === 'added' && !Object.hasOwn(d, 'a')));
  assert.ok(diffYarnContent(extra, original).every(d => d.kind === 'removed' && !Object.hasOwn(d, 'b')));
  const physical = structuredClone(yarn); physical.linearDensity.value = 9; physical.category = 'T'; physical.pbr.physicalRepeatLengthMm = 13;
  assert.deepEqual(diffYarnContent(original, await yarnContentRecord(physical, registry)).map(d => [d.path, d.kind]), [['category', 'changed'], ['linearDensity.value', 'changed'], ['pbr.physicalRepeatLengthMm', 'changed']]);
  assert.deepEqual(diffYarnContent({ z: 1, arr: [1, 2], absent: 2 }, { z: 2, arr: [1, 3], new: null }).map(d => [d.path, d.kind]), [['absent', 'removed'], ['arr', 'changed'], ['new', 'added'], ['z', 'changed']]);
  for (const file of ['yarnIdentity.js', 'canonicalJson.js']) assert.doesNotMatch(await readFile(path.join(root, 'src/domain', file), 'utf8'), /(?:from\s*['"]node:|import\s*\(['"]node:|process\.|\bBuffer\b|require\()/);
});

await check('single-yarn package round trip, validation and lazy sources', async () => {
  const withOriginal = structuredClone(yarn); withOriginal.pbr.baseColor.original = ref(pixel);
  const first = await createYarnPackage(withOriginal, registry), firstEntries = await entries(first);
  assert.deepEqual([...firstEntries.keys()], ['yarn.json', 'assets/baseColor', 'assets/baseColor.original']);
  const opened = await readYarnPackage(first);
  try {
    const secondEntries = await entries(await createYarnPackage(opened.yarn, opened.registry));
    assert.deepEqual(secondEntries, firstEntries);
    assert.equal(await computeYarnContentHash(opened.yarn, opened.registry), await computeYarnContentHash(withOriginal, registry));
  } finally { opened.registry.clear(); }
  const manifest = JSON.parse(firstEntries.get('yarn.json'));
  const rejected = async (change, code) => {
    const e = new Map(firstEntries), m = structuredClone(manifest); change(m, e); e.set('yarn.json', Buffer.from(JSON.stringify(m)));
    await assert.rejects(readYarnPackage(await zip(e)), error => code ? error.code === code : error instanceof TypeError || error instanceof RangeError);
  };
  await assert.rejects(readYarnPackage(await zip([['assets/baseColor', pixel]])));
  await rejected(m => { m.format = 'wrong'; });
  await rejected(m => { m.version = 2; }, 'YARN_NEEDS_NEWER_VERSION');
  await rejected(m => { m.extra = true; });
  await rejected(m => { m.yarn.unknown = 1; });
  await rejected(m => { m.yarn.linearDensity.unknown = 1; });
  await rejected(m => { m.yarn.pbr.baseColor.unknown = 1; });
  await rejected(m => { m.yarn.pbr.baseColor.original.unknown = 1; });
  await rejected(m => { delete m.yarn.createdAt; });
  await rejected(m => { m.yarn.id = '0'; });
  await rejected((_m, e) => { e.set('extra', Buffer.from('x')); });
  await rejected(m => { m.yarn.pbr.baseColor.assetRef = 'assets/normal'; });
  await rejected(m => { m.yarn.pbr.baseColor.byteLength++; });
  await rejected((_m, e) => { e.set('assets/normal', pixel); });
  const encrypted = new ZipWriter(new BlobWriter(), { useWebWorkers: false, password: 'test-password' });
  await encrypted.add('yarn.json', new Uint8ArrayReader(firstEntries.get('yarn.json')));
  await assert.rejects(readYarnPackage(await encrypted.close()));
  // Duplicate central-directory names are constructed without bypassing the reader.
  const duplicate = Buffer.from(await (await zip([['yarn.json', firstEntries.get('yarn.json')], ['xxxx.json', firstEntries.get('yarn.json')]])).arrayBuffer());
  for (let i = 0; (i = duplicate.indexOf('xxxx.json', i)) !== -1; i += 9) duplicate.write('yarn.json', i);
  await assert.rejects(readYarnPackage(new Blob([duplicate])));
  const directoryBytes = Buffer.from(await (await zip([...firstEntries, ['assets/', Buffer.alloc(0)]])).arrayBuffer());
  const directoryReader = await readYarnPackage(new Blob([directoryBytes])); directoryReader.registry.clear();
  let directoryPatched = false;
  for (let i = 0; (i = directoryBytes.indexOf(Buffer.from([0x50, 0x4b, 0x01, 0x02]), i)) !== -1; i += 4) {
    const nameLength = directoryBytes.readUInt16LE(i + 28);
    if (directoryBytes.subarray(i + 46, i + 46 + nameLength).toString() === 'assets/') {
      directoryBytes.writeUInt32LE(1, i + 24); directoryPatched = true;
    }
  }
  assert.ok(directoryPatched);
  await assert.rejects(readYarnPackage(new Blob([directoryBytes])), 'Directory entries cannot hide uncounted payloads');
  // A corrupt stored image can be registered lazily; only requesting its bytes
  // performs CRC validation. This distinguishes registration from eager decode.
  const corrupt = Buffer.from(await first.arrayBuffer()), offset = corrupt.indexOf(pixel); assert.ok(offset >= 0);
  corrupt[offset + pixel.length - 1] ^= 1;
  const lazy = await readYarnPackage(new Blob([corrupt]));
  try { await assert.rejects(lazy.registry.getBlob(lazy.yarn.pbr.baseColor.assetRef)); }
  finally { lazy.registry.clear(); }
});

await check('SOP assigned yarns retain content through single-yarn packages', async () => {
  const opened = await readProjectPackage(new Blob([await readFile(path.join(root, 'public/current-SOP.knitscape'))]));
  try {
    const assigned = new Set(opened.project.singleJerseyCamProgram.feeds.flatMap(f => f.yarns.map(y => y.yarnId)));
    assert.equal(assigned.size, 2);
    for (const original of opened.project.yarnLibrary.filter(y => assigned.has(y.id))) {
      const single = await readYarnPackage(await createYarnPackage(original, opened.registry));
      try { assert.equal(await computeYarnContentHash(single.yarn, single.registry), await computeYarnContentHash(original, opened.registry)); }
      finally { single.registry.clear(); }
    }
  } finally { opened.registry.clear(); }
});

await check('state, legacy package imports, save and structure-export boundaries', async () => {
  globalThis.Path2D ??= class Path2D {}; globalThis.devicePixelRatio = 1;
  globalThis.window ??= { clearTimeout, setTimeout, alert() {}, location: { search: '' } };
  const server = await createServer({ appType: 'custom', logLevel: 'silent', server: { middlewareMode: true } });
  try {
    const [state, cam, actions, importer, codec] = await Promise.all(['/src/state.js', '/src/actions/singleJerseyCamProgram.js',
      '/src/actions/yarnLibrary.js', '/src/actions/importers.js', '/src/actions/projectPackage.js'].map(file => server.ssrLoadModule(file)));
    assertStringIds(state.GLOBAL_STATE); cam.createSingleJerseyCamProgram(1, 1); assertStringIds(state.GLOBAL_STATE);
    const ids = Array.from({ length: 100 }, (_, i) => actions.addYarnAsset(`Added ${i}`));
    assert.equal(new Set(ids).size, 100); assert.ok(ids.every(isLibraryYarnId));
    let numericFixtures = 0;
    for (const name of await readdir(path.join(root, 'scripts/fixtures'))) {
      if (!name.endsWith('.knitscape')) continue;
      const blob = new Blob([await readFile(path.join(root, 'scripts/fixtures', name))]);
      const raw = JSON.parse((await entries(blob)).get('project.json'));
      if (!raw.yarnLibrary?.some(y => typeof y.id === 'number') && !raw.singleJerseyCamProgram?.feeds?.some(f => f.yarns.some(y => typeof y.yarnId === 'number'))) continue;
      numericFixtures++;
      const opened = await codec.readProjectPackage(blob); assertStringIds(opened.project);
      const numericAgain = structuredClone(opened.project);
      for (const y of numericAgain.yarnLibrary) y.id = raw.yarnLibrary.find(v => String(v.id) === y.id)?.id ?? y.id;
      numericAgain.singleJerseyCamProgram = raw.singleJerseyCamProgram;
      assert.equal(importer.loadJSON(numericAgain, opened.registry), true); assertStringIds(state.GLOBAL_STATE);
      const saved = JSON.parse((await entries(await codec.createProjectPackage(numericAgain))).get('project.json')); assertStringIds(saved);
    }
    assert.ok(numericFixtures > 0, 'At least one preexisting numeric-ID fixture must be tested');
    const numeric = { format: 'knitscape', version: 2, width: 4, height: 4, repeats: [], yarnPalette: ['#123456'], yarnSequence: [0, 0, 0, 0], yarnPlies: [], needleArrangementInputs: ['1', '', '', ''], machineGauge: 32,
      yarnLibrary: [{ ...createYarnAsset(0, 'Numeric', 'N', stamp), id: 0, linearDensity: { value: 8, unit: 'tex' }, fiberDensity: 1.14, packingFraction: .5 }],
      singleJerseyCamProgram: { tracks: [['K']], feeds: [{ yarns: [{ yarnId: 0, yarnLengthCmPer100Needles: 23, tensionCN: null, placement: 'parallel' }] }] }, needleArrangement: [1] };
    const blob = await zip([['project.json', Buffer.from(JSON.stringify(numeric))]]), file = path.join(run, 'numeric-small.knitscape');
    await writeFile(file, Buffer.from(await blob.arrayBuffer()));
    const loaded = await readProjectPackage(blob); assertStringIds(loaded.project);
    const prepared = prepareFabricBakeParameters({ project: loaded.project, size: { wpc: 22.6, cpc: 44.5, source: 'processCard' } });
    assert.doesNotThrow(() => prepareStructureInput({ project: loaded.project, size: prepared.size, yarnParameters: prepared.yarnParameters }));
    loaded.registry.clear();
    const rawLoaded = await readStructureTextureProject(file);
    const { normalizeStructureYarnIds } = await import('../tools/local-service/structure-export.mjs');
    const converted = normalizeStructureYarnIds(rawLoaded);
    assertStringIds(converted.project); assert.ok(converted.yarnLibrary.every(y => typeof y.id === 'string'));
    assert.ok(Object.values(converted.materialsByYarnId).every(y => typeof y.id === 'string'));
  } finally { await server.close(); }
});

await check('HTTP yarn library lifecycle, isolation, conflicts and unreadable entries', async () => {
  const directory = path.join(run, 'Yarns');
  const previous = { yarns: process.env.KNITSCAPE_YARNS_DIR, projects: process.env.KNITSCAPE_PROJECTS_DIR };
  process.env.KNITSCAPE_YARNS_DIR = directory; process.env.KNITSCAPE_PROJECTS_DIR = path.join(run, 'Projects');
  const server = await createServer({ root, logLevel: 'silent', server: { host: '127.0.0.1', port: 0, strictPort: true } });
  await server.listen();
  const port = server.httpServer.address().port;
  const api = (endpoint, { method = 'GET', body, guard = true } = {}) => new Promise((resolve, reject) => {
    const req = request({ hostname: '127.0.0.1', port, path: endpoint, method, headers: { ...(guard ? { 'X-KnitScape-Api': '1' } : {}), ...(body ? { 'Content-Length': body.length } : {}) } }, res => {
      const chunks = []; res.on('data', c => chunks.push(c)); res.on('end', () => { const bytes = Buffer.concat(chunks); let json; try { json = JSON.parse(bytes); } catch {} resolve({ status: res.statusCode, bytes, json }); });
    }); req.on('error', reject); req.end(body);
  });
  const errorIs = (r, status, code) => { assert.equal(r.status, status, JSON.stringify(r.json)); assert.equal(r.json?.error.code, code); };
  const bytes = async y => Buffer.from(await (await createYarnPackage(y, registry)).arrayBuffer());
  try {
    assert.equal(existsSync(directory), false);
    errorIs(await api('/api/yarns', { guard: false }), 403, 'FORBIDDEN');
    for (const endpoint of ['/Yarns/x.knityarn', '/@fs/' + directory.replace(/\\/g, '/') + '/x.knityarn']) assert.equal((await api(endpoint)).status, 404);
    const empty = await api('/api/yarns'); assert.deepEqual(empty.json, { yarns: [], ignoredCount: 0 }); assert.equal(existsSync(directory), false);
    const service = await api('/api/service'); assert.equal(service.json.yarnsDirectory, directory);
    for (const method of ['GET', 'PUT', 'DELETE']) errorIs(await api('/api/yarns/0', { method, body: method === 'PUT' ? Buffer.from('bad') : undefined }), 400, 'INVALID_YARN_ID');
    errorIs(await api('/api/yarns/yarn-missing'), 404, 'YARN_NOT_FOUND');
    const body = await bytes(yarn), put = await api('/api/yarns/' + yarn.id, { method: 'PUT', body });
    assert.equal(put.status, 200, JSON.stringify(put.json)); assert.equal(put.json.contentHash, await computeYarnContentHash(yarn, registry));
    const conflict = await api('/api/yarns/' + yarn.id, { method: 'PUT', body }); errorIs(conflict, 409, 'YARN_EXISTS');
    assert.deepEqual(conflict.json.error.details, { id: yarn.id, modifiedAt: put.json.modifiedAt, size: body.length, contentHash: put.json.contentHash });
    assert.deepEqual((await api('/api/yarns/' + yarn.id)).bytes, body);
    errorIs(await api('/api/yarns/yarn-other', { method: 'PUT', body }), 400, 'YARN_ID_MISMATCH');
    errorIs(await api('/api/yarns/yarn-bad', { method: 'PUT', body: Buffer.from('invalid') }), 400, 'INVALID_YARN');
    assert.equal(existsSync(path.join(directory, 'yarn-bad.knityarn')), false);
    const corrupt = Buffer.from(body), pixelOffset = corrupt.indexOf(pixel); assert.ok(pixelOffset >= 0);
    corrupt[pixelOffset + pixel.length - 1] ^= 1;
    errorIs(await api('/api/yarns/' + yarn.id + '?overwrite=1', { method: 'PUT', body: corrupt }), 400, 'INVALID_YARN');
    const newerEntries = await entries(new Blob([body])), newerManifest = JSON.parse(newerEntries.get('yarn.json')); newerManifest.version = 2; newerEntries.set('yarn.json', Buffer.from(JSON.stringify(newerManifest)));
    const newer = await api('/api/yarns/' + yarn.id + '?overwrite=1', { method: 'PUT', body: Buffer.from(await (await zip(newerEntries)).arrayBuffer()) });
    errorIs(newer, 400, 'INVALID_YARN'); assert.equal(newer.json.error.details.code, 'YARN_NEEDS_NEWER_VERSION');
    assert.deepEqual((await api('/api/yarns/' + yarn.id)).bytes, body, 'Invalid replacement preserves existing file');
    const changed = { ...yarn, name: 'Yarn 10' }, changedBody = await bytes(changed);
    const overwrite = await api('/api/yarns/' + yarn.id + '?overwrite=1', { method: 'PUT', body: changedBody }); assert.equal(overwrite.status, 200);
    assert.notEqual(overwrite.json.contentHash, put.json.contentHash);
    const second = { ...yarn, id: 'yarn-second', name: 'Yarn 2' }; assert.equal((await api('/api/yarns/yarn-second', { method: 'PUT', body: await bytes(second) })).status, 200);
    await writeFile(path.join(directory, 'ignored.txt'), 'x'); await writeFile(path.join(directory, '.incomplete'), 'x');
    await writeFile(path.join(directory, 'yarn-broken.knityarn'), 'broken'); await writeFile(path.join(directory, 'yarn-mismatch.knityarn'), body);
    const list = (await api('/api/yarns')).json; assert.equal(list.ignoredCount, 1);
    assert.deepEqual(list.yarns.filter(y => y.readable).map(y => y.id), ['yarn-second', yarn.id]);
    const item = list.yarns.find(y => y.id === yarn.id); assert.equal(item.hasPbr, true); assert.equal(item.contentHash, overwrite.json.contentHash);
    assert.equal(list.yarns.find(y => y.id === 'yarn-broken').readable, false);
    assert.equal(list.yarns.find(y => y.id === 'yarn-mismatch').error.code, 'YARN_ID_MISMATCH');
    assert.deepEqual((await api('/api/yarns')).json, list, 'Cached list retains complete metadata');
    for (let i = 0; i < 3; i++) {
      assert.equal((await api('/api/yarns/' + yarn.id, { method: 'DELETE' })).status, 200);
      if (i < 2) assert.equal((await api('/api/yarns/' + yarn.id, { method: 'PUT', body })).status, 200);
    }
    const deleted = await readdir(path.join(directory, '已删除'));
    assert.equal(deleted.length, 3); assert.ok(deleted.includes(yarn.id + '.knityarn'));
    assert.ok(deleted.filter(n => n !== yarn.id + '.knityarn').every(n => /^yarn-test-1 \d{8}-\d{6}(?:-\d+)?\.knityarn$/.test(n)));
    errorIs(await api('/api/yarns/' + yarn.id, { method: 'DELETE' }), 404, 'YARN_NOT_FOUND');
    assert.equal((await api('/api/yarns')).json.ignoredCount, 1);
    assert.deepEqual((await readdir(directory)).filter(n => n.startsWith('.') && n !== '.incomplete'), [], 'No staged upload survives a failed request');
  } finally {
    await server.close();
    for (const [key, value] of [['KNITSCAPE_YARNS_DIR', previous.yarns], ['KNITSCAPE_PROJECTS_DIR', previous.projects]]) if (value === undefined) delete process.env[key]; else process.env[key] = value;
  }
});
registry.clear();
const failed = results.filter(r => !r.passed);
console.log(`${results.length - failed.length}/${results.length} yarn-library groups passed. Evidence: ${run}`);
if (failed.length) process.exitCode = 1;
