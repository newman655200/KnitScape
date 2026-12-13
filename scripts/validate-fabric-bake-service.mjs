import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { mkdir, readFile, writeFile, readdir } from 'node:fs/promises';
import { homedir, tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer as httpServer, request } from 'node:http';
import { createHash } from 'node:crypto';
import { Readable } from 'node:stream';
import { createServer } from 'vite';
import { ZipReader, BlobReader, Uint8ArrayWriter } from '@zip.js/zip.js';
import { createProjectPackage as pack, readProjectPackage as read } from '../src/actions/projectPackage.js';
import { decodePng } from './lib/fabric-texture-png.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const archiveRoot = process.env.KNITSCAPE_TEST_CACHE_DIR ?? join(homedir(), 'Documents', 'KnitScape', 'archives',
  'ft3-blender-page-2026-12-05', 'FT-3-1c', 'validator');
const runDirectory = join(archiveRoot, `run-${new Date().toISOString().replace(/[:.]/g, '-')}-${process.pid}`);
await mkdir(runDirectory, { recursive: true });
const results = [], resources = [];
let mode = 'success', available = true, geometryStarts = 0;
const size = { wpc: 22.6, cpc: 44.5, source: 'processCard' };
const query = '?wpc=22.6&cpc=44.5&source=processCard&pxPerMm=200';
const sleep = ms => new Promise(done => setTimeout(done, ms));
async function check(name, run) {
  const startedAt = new Date().toISOString();
  try { await run(); results.push({ name, startedAt, endedAt: new Date().toISOString(), passed: true }); console.log(`PASS: ${name}`); }
  catch (error) { results.push({ name, startedAt, endedAt: new Date().toISOString(), passed: false, error: error.stack }); console.error(`FAIL: ${name}\n${error.stack}`); }
  await writeFile(join(runDirectory, 'results.json'), JSON.stringify(results, null, 2));
}
async function entries(blob) {
  const zip = new ZipReader(new BlobReader(blob), { useWebWorkers: false });
  try { return Object.fromEntries(await Promise.all((await zip.getEntries()).filter(e => !e.directory)
    .map(async entry => [entry.filename, Buffer.from(await entry.getData(new Uint8ArrayWriter()))]))); }
  finally { await zip.close(); }
}
function alive(pid) { try { process.kill(pid, 0); return true; } catch (e) { if (e.code === 'ESRCH') return false; throw e; } }
async function waitFor(readValue, predicate, timeout = 15000) {
  const started = Date.now(); let value;
  do { value = await readValue(); if (predicate(value)) return value; await sleep(30); } while (Date.now() - started < timeout);
  throw new Error(`Timed out: ${JSON.stringify(value)}`);
}

try {
  assert.ok(existsSync(join(root, 'tools/local-service/service.mjs')), 'FT-3-1c service factory must exist');
  const { createLocalService } = await import('../tools/local-service/service.mjs');
  const { isLocalAddress, streamBody } = await import('../tools/local-service/http.mjs');
  const { validateProjectName } = await import('../tools/local-service/projects.mjs');
  const { prepareFabricBakeParameters: prepare, computeFabricBakeSignature: signature } = await import('../src/domain/fabricBakeInput.js');
  const opened = await read(new Blob([await readFile(join(root, 'public/current-SOP.knitscape'))]));
  resources.push(() => opened.registry.clear());
  const project = opened.project, registry = opened.registry;
  const assigned = [...new Set(project.singleJerseyCamProgram.feeds.flatMap(feed => feed.yarns.map(y => y.yarnId)))];
  for (const yarn of project.yarnLibrary) if (assigned.includes(yarn.id)) {
    const first = assigned.indexOf(yarn.id) === 0;
    Object.assign(yarn, { linearDensity: { value: first ? 8 : 2.22, unit: 'tex' }, fiberDensity: first ? 1.202415459 : 1.21, packingFraction: first ? .5 : 1 });
  }
  const bytes = Buffer.from(await (await pack(project, registry)).arrayBuffer());
  const sig = (p = project, s = size, px = 200, r = registry) => signature({ project: p, registry: r, size: s, pxPerMm: px });
  const packageBytes = async p => Buffer.from(await (await pack(p, registry)).arrayBuffer());
  const projectDir = join(runDirectory, 'Projects'), keepDirectory = join(runDirectory, 'kept');
  const fixture = join(root, 'scripts/fixtures/fabric-bake-service/process.mjs');
  const server = httpServer();
  const service = createLocalService({ repositoryRoot: root, httpServer: server, projectsDirectory: projectDir, keepDirectory,
    findBlender: async () => ({ available, blender: available ? { path: process.execPath, version: '5.0.0', commandPrefix: [fixture, '--fixture-mode', mode] } : null, candidates: [] }),
    geometryCommand: ({ jobFile }) => { geometryStarts++; return { executable: process.execPath, args: [fixture, '--fixture-mode', mode, '--job', jobFile] }; },
    stageTimeouts: { geometry: 2500, bake: 2500, previewFace: 2500, previewBack: 2500 } });
  server.on('request', (req, res) => service.handle(req, res, () => { res.writeHead(404); res.end(); }));
  await new Promise(done => server.listen(0, '127.0.0.1', done));
  resources.push(async () => { await service.close(); await new Promise(done => server.close(done)); });
  const port = server.address().port;
  async function api(path, { method = 'GET', body, headers = {} } = {}) {
    return new Promise((resolveResponse, reject) => {
      const req = request({ hostname: '127.0.0.1', port, path, method,
        headers: { 'X-KnitScape-Api': '1', ...(body === undefined ? {} : { 'Content-Length': Buffer.byteLength(body) }), ...headers } }, res => {
        const chunks = []; res.on('data', c => chunks.push(c)); res.on('end', () => {
          const data = Buffer.concat(chunks); let json; try { json = JSON.parse(data); } catch {}
          resolveResponse({ status: res.statusCode, data, json });
        });
      }); req.on('error', reject); req.end(body);
    });
  }
  const errorIs = (response, status, code) => { assert.equal(response.status, status, JSON.stringify(response.json)); assert.equal(response.json?.error.code, code); };
  const submit = (body = bytes, suffix = query) => api('/api/fabric-bake/jobs' + suffix, { method: 'POST', body });
  const poll = id => waitFor(async () => (await api(`/api/fabric-bake/jobs/${id}`)).json, value => value?.state !== 'running');
  const list = async () => (await api('/api/projects')).json;
  const save = (name, body = bytes, overwrite = '') => api('/api/projects/' + encodeURIComponent(name) + overwrite, { method: 'PUT', body });
  const mutate = (name, action, newName) => api(`/api/projects/${encodeURIComponent(name)}/${action}`, { method: 'POST', body: JSON.stringify({ newName }) });

  await check('plugin load has no project, job or subprocess side effects', async () => {
    const directory = join(runDirectory, 'must-not-exist'), previous = process.env.KNITSCAPE_PROJECTS_DIR;
    process.env.KNITSCAPE_PROJECTS_DIR = directory;
    const before = (await readdir(tmpdir())).filter(name => name.startsWith('knitscape-bake-')).sort();
    try {
      const vite = await createServer({ root, cacheDir: join(runDirectory, 'vite-cache'), logLevel: 'silent', server: { middlewareMode: true } });
      await vite.close(); assert.equal(existsSync(directory), false);
      assert.deepEqual((await readdir(tmpdir())).filter(name => name.startsWith('knitscape-bake-')).sort(), before);
    } finally { if (previous === undefined) delete process.env.KNITSCAPE_PROJECTS_DIR; else process.env.KNITSCAPE_PROJECTS_DIR = previous; }
  });
  await check('HTTP guards and pure source-address table', async () => {
    for (const headers of [{ 'X-KnitScape-Api': '' }, { Origin: 'https://evil.example' }, { Host: 'evil.example' }, { Host: `localhost:${port + 1}` }])
      errorIs(await api('/api/service', { headers }), 403, 'FORBIDDEN');
    errorIs(await api('/api/service', { method: 'OPTIONS', headers: { Origin: 'https://evil.example' } }), 403, 'FORBIDDEN');
    assert.equal((await api('/Projects/x.knitscape')).status, 404);
    for (const address of ['127.0.0.1','::1','::ffff:127.0.0.1']) assert.equal(isLocalAddress(address), true);
    for (const address of ['192.168.1.1','127.0.0.2','::ffff:192.168.1.1',undefined,'localhost']) assert.equal(isLocalAddress(address), false);
    const response = await api('/api/service'); assert.equal(response.status, 200); assert.equal(response.json.service, 'knitscape-local');
    assert.equal(response.json.apiVersion, 1); assert.equal(response.json.projectsDirectory, projectDir);
  });
  await check('actual Vite middleware enforces origin guard and blocks Projects before static serving', async () => {
    const previous = process.env.KNITSCAPE_PROJECTS_DIR;
    process.env.KNITSCAPE_PROJECTS_DIR = join(runDirectory, 'vite-projects');
    const vite = await createServer({ root, cacheDir: join(runDirectory, 'vite-http-cache'), logLevel: 'silent',
      server: { host: '127.0.0.1', port: 0, strictPort: true } });
    try {
      await vite.listen(); const base = `http://127.0.0.1:${vite.httpServer.address().port}`;
      const wire = (pathname, { headers = {}, method = 'GET' } = {}) => new Promise((done, reject) => {
        const req = request(base + pathname, { headers, method }, response => {
          const chunks = []; response.on('data', chunk => chunks.push(chunk));
          response.on('end', () => done({ status: response.statusCode, text: Buffer.concat(chunks).toString() }));
        }); req.on('error', reject); req.end();
      });
      for (const headers of [{}, { 'X-KnitScape-Api': '1', Origin: 'https://foreign.invalid' },
        { 'X-KnitScape-Api': '1', Host: 'foreign.invalid' }]) assert.equal((await wire('/api/service', { headers })).status, 403, JSON.stringify(headers));
      assert.equal((await wire('/api/service', { method: 'OPTIONS', headers: { Origin: 'https://foreign.invalid' } })).status, 403);
      assert.equal((await wire('/Projects/x.knitscape')).status, 404);
      const response = await wire('/api/service', { headers: { 'X-KnitScape-Api': '1' } });
      assert.equal(response.status, 200); assert.equal(JSON.parse(response.text).service, 'knitscape-local');
    } finally {
      await vite.close();
      if (previous === undefined) delete process.env.KNITSCAPE_PROJECTS_DIR; else process.env.KNITSCAPE_PROJECTS_DIR = previous;
    }
  });
  await check('stream size limit removes partial writes', async () => {
    const file = join(runDirectory, 'oversized.part'), req = Readable.from([Buffer.alloc(4), Buffer.alloc(4)]); req.headers = {};
    await assert.rejects(streamBody(req, file, 5), e => e.status === 413 && e.code === 'PAYLOAD_TOO_LARGE'); assert.equal(existsSync(file), false);
  });
  await check('project names cover Unicode, devices, traversal, punctuation, whitespace and length', () => {
    for (const name of ['中文项目','plain name','A'.repeat(120),'a.b','com10']) assert.equal(validateProjectName(name), name);
    for (const name of ['', ' ', '..','a/b','a\\b','CON','con.txt','PRN','aux','nul','COM9','LPT1.txt','tail.','tail ','.hidden','已删除','A'.repeat(130),
      ...['<','>',':','"','|','?','*','\u0000','\u001f'].map(c => 'a'+c+'b')]) assert.throws(() => validateProjectName(name), e => e.code === 'INVALID_NAME');
  });
  await check('five physical categories, explicit user values, provenance and missing facts', () => {
    for (const [category,density,phi] of [['N',1.14,.5],['T',1.38,.5],['CD',1.38,.5],['OP',1.21,1],['OTHER',1.2,.5]]) {
      const p = { yarnLibrary: [{ id: 'a', name: 'A', category, linearDensity: { value: 18, unit: 'denier' } }], singleJerseyCamProgram: { feeds: [{ yarns: [{ yarnId: 'a' }] }] } };
      const result = prepare({ project: p, size }); assert.equal(result.yarnParameters.a.tex.value, 2); assert.equal(result.yarnParameters.a.tex.source, 'yarnLibrary.user');
      assert.equal(result.yarnParameters.a.densityGPerCm3.value, density); assert.equal(result.yarnParameters.a.phi0.value, phi);
      if (category === 'OTHER') assert.equal(result.yarnParameters.a.phi0.source, 'yarnLibrary.assumedDefault');
      assert.equal(result.yarnParameters.a.densityGPerCm3.source, category === 'OTHER' ? 'yarnLibrary.roleDefault' : 'yarnLibrary.assumedDefault');
      assert.deepEqual(result.problems, []);
      delete p.yarnLibrary[0].linearDensity;
      const defaults = prepare({ project: p, size }); assert.deepEqual(defaults.problems, []);
      assert.equal(defaults.yarnParameters.a.tex.value, 8); assert.equal(defaults.yarnParameters.a.tex.source, 'yarnLibrary.roleDefault');
      Object.assign(p.yarnLibrary[0], { linearDensity: { value: 3, unit: 'tex' }, fiberDensity: 1.3, packingFraction: .7 });
      const user = prepare({ project: p, size }); assert.deepEqual(user.problems, []); assert.equal(user.yarnParameters.a.densityGPerCm3.source, 'yarnLibrary.user'); assert.equal(user.yarnParameters.a.phi0.value, .7);
    }
    const companion = prepare({ project: { yarnLibrary: [{ id: 'a', category: 'OTHER' }, { id: 'b', category: 'OTHER' }],
      singleJerseyCamProgram: { feeds: [{ yarns: [{ yarnId: 'a' }, { yarnId: 'b' }] }] } }, size });
    assert.deepEqual(companion.problems, []);
    assert.equal(companion.yarnParameters.b.tex.value, 2.22); assert.equal(companion.yarnParameters.b.densityGPerCm3.value, 1.21);
    assert.equal(companion.yarnParameters.b.tex.source, 'yarnLibrary.roleDefault'); assert.equal(companion.yarnParameters.b.densityGPerCm3.source, 'yarnLibrary.roleDefault');
    assert.equal(companion.yarnParameters.b.phi0.value, 1); assert.equal(companion.yarnParameters.b.phi0.source, 'yarnLibrary.roleDefault');
    assert.equal(companion.yarnParameters.a.phi0.value, .5); assert.equal(companion.yarnParameters.a.phi0.source, 'yarnLibrary.roleDefault');
    assert.deepEqual(prepare({ project: { singleJerseyCamProgram: { feeds: [{ yarns: [{ yarnId: 'lost' }] }] } }, size }).problems[0].missing, ['notInLibrary']);
    for (const [source, expected] of [['measured','measured'],['processCard','processCardDerived'],['estimate','userEntered']]) assert.equal(prepare({ project, size: { ...size, source } }).size.wpc.source, expected);
  });
  await check('signatures depend on asset bytes, assigned physical values and density; ignore names and source', async () => {
    const original = await sig(); assert.match(original, /^fb1-[a-f0-9]{64}$/);
    const reread = await read(new Blob([bytes])); try { assert.equal(await sig(reread.project, size, 200, reread.registry), original); } finally { reread.registry.clear(); }
    const changed = structuredClone(project); changed.yarnLibrary.find(y => y.id === assigned[0]).linearDensity.value++; assert.notEqual(await sig(changed), original);
    assert.notEqual(await sig(project, { ...size, wpc: 22.7 }), original); assert.notEqual(await sig(project, size, 400), original);
    const renamed = structuredClone(project); renamed.yarnLibrary[0].name += ' renamed'; renamed.yarnLibrary.push({ id: 'unassigned', name: 'ignored', category: 'OTHER' });
    assert.equal(await sig(renamed, { ...size, source: 'measured' }), original);
    const edited = structuredClone(project), map = Object.values(edited.yarnLibrary.find(y => y.id === assigned[0]).pbr).find(v => v?.assetRef);
    const data = new Uint8Array(await (await registry.getBlob(map.assetRef)).arrayBuffer()); data[data.length - 1] ^= 1;
    map.assetRef = registry.register(new Blob([data], { type: 'image/png' })); assert.notEqual(await sig(edited), original);
    assert.doesNotMatch(await readFile(join(root,'src/domain/fabricBakeInput.js'),'utf8'), /(?:from\s*|import\s*\()['"]node:|\bprocess\.|\bBuffer\b|\brequire\s*\(/);
  });
  await check('project CRUD, conflicts, invalid packages, case rename, copy and trash collisions', async () => {
    assert.deepEqual((await list()).projects, []); assert.equal(existsSync(projectDir), false);
    assert.equal((await save('中文')).status, 200); const collision = await save('中文'); errorIs(collision,409,'PROJECT_EXISTS'); assert.ok(collision.json.error.details.modifiedAt);
    assert.deepEqual(await readdir(join(projectDir,'中文')),['中文.knitscape']);
    const before = await readFile(join(projectDir,'中文','中文.knitscape'));
    const changed = await save('中文',bytes,'?overwrite=1&expectedModifiedAt=wrong'); errorIs(changed,409,'PROJECT_CHANGED');
    assert.equal(changed.json.error.details.modifiedAt,collision.json.error.details.modifiedAt);
    assert.deepEqual(await readFile(join(projectDir,'中文','中文.knitscape')),before);
    const gone=await save('Gone',bytes,'?overwrite=1&expectedModifiedAt=wrong');errorIs(gone,409,'PROJECT_CHANGED');
    assert.equal(gone.json.error.details.modifiedAt,null);
    assert.equal(existsSync(join(projectDir,'Gone')),false);
    assert.equal((await save('中文',bytes,'?overwrite=1&expectedModifiedAt='+encodeURIComponent(collision.json.error.details.modifiedAt))).status,200);
    errorIs(await save('broken',Buffer.from('bad package')),400,'INVALID_PROJECT');
    assert.equal(existsSync(join(projectDir,'broken')),false); assert.equal(existsSync(join(projectDir,'broken.knitscape')),false);
    assert.deepEqual((await api('/api/projects/'+encodeURIComponent('中文'))).data,bytes);
    await writeFile(join(projectDir,'Legacy.knitscape'),bytes);
    assert.ok((await list()).projects.some(p=>p.name==='Legacy'));
    assert.equal((await save('Legacy',bytes,'?overwrite=1')).status,200);
    assert.deepEqual(await readFile(join(projectDir,'Legacy','Legacy.knitscape')),bytes);
    assert.equal(existsSync(join(projectDir,'Legacy.knitscape')),false);
    assert.deepEqual(await readFile(join(projectDir,'已删除','Legacy.knitscape')),bytes);
    const ignoredBefore=(await list()).ignoredCount; await writeFile(join(projectDir,'Legacy.knitscape'),bytes);
    const duplicates=await list(); assert.equal(duplicates.projects.filter(p=>p.name==='Legacy').length,1); assert.equal(duplicates.ignoredCount,ignoredBefore+1);
    assert.equal((await mutate('中文','rename','Case')).status,200); assert.equal((await mutate('Case','rename','case')).status,200);
    assert.deepEqual(await readdir(join(projectDir,'case')),['case.knitscape']);
    await writeFile(join(projectDir,'case','user.txt'),'keep me');
    await writeFile(join(projectDir,'case','Taken.KNITSCAPE'),'user-owned project file');
    errorIs(await mutate('case','rename','taken'),409,'PROJECT_EXISTS');
    assert.deepEqual(await readFile(join(projectDir,'case','case.knitscape')),bytes);
    assert.equal(await readFile(join(projectDir,'case','Taken.KNITSCAPE'),'utf8'),'user-owned project file');
    assert.equal(existsSync(join(projectDir,'taken')),false);
    assert.equal((await mutate('case','copy','Copy')).status,200); errorIs(await mutate('case','copy','COPY'),409,'PROJECT_EXISTS');
    assert.deepEqual(await readdir(join(projectDir,'Copy')),['Copy.knitscape']);
    for (let i=0;i<2;i++) { assert.equal((await api('/api/projects/case',{method:'DELETE'})).status,200); if(!i) await save('case'); }
    assert.equal((await readdir(join(projectDir,'已删除'))).length,3); assert.equal(await readFile(join(projectDir,'已删除','case','user.txt'),'utf8'),'keep me');
    await writeFile(join(projectDir,'.hidden.knitscape'),bytes); await writeFile(join(projectDir,'corrupt.knitscape'),'corrupt');
    const listing=await list(); assert.ok(listing.projects.some(p=>p.name==='corrupt'&&p.readable===false&&p.error.code)); assert.ok(!listing.projects.some(p=>p.name.startsWith('.')||p.name==='已删除'));
  });
  let completed,bakedBytes;
  await check('successful job stages, 200 px/mm, sixteen downloadable assets and byte-exact package roundtrip', async () => {
    const accepted=await submit(); assert.equal(accepted.status,202,JSON.stringify(accepted.json)); assert.match(accepted.json.id,/^[a-f0-9]{32}$/);
    const done=await poll(accepted.json.id); assert.equal(done.state,'done',JSON.stringify(done)); completed=done;
    assert.deepEqual(done.stages.map(s=>s.name),['geometry','bake','previewFace','previewBack','packaging']); assert.ok(done.stages.every(s=>s.state==='done'&&s.seconds>=0));
    const result=structuredClone(done.result.fabricTextureBake); assert.equal(Object.keys(result.assets).length,16);
    const job = JSON.parse(await readFile(join(keepDirectory, done.id, 'job.json'), 'utf8'));
    assert.equal(Object.hasOwn(job, 'appearance'), false);
    assert.equal(Object.hasOwn(result, 'appearance'), false);
    assert.equal(result.signature, await sig());
    assert.equal(result.signature, await signature({ project, registry, size, pxPerMm: 200, appearance: {} }));
    for(const asset of Object.values(result.assets)){ const response=await api(asset.url); assert.equal(response.status,200); decodePng(response.data);
      assert.equal(response.data.length,asset.byteLength); assert.equal(createHash('sha256').update(response.data).digest('hex'),asset.sha256);
      asset.assetRef=registry.register(new Blob([response.data],{type:'image/png'})); delete asset.url; }
    const packed=await pack({...project,fabricTextureBake:result},registry); bakedBytes=Buffer.from(await packed.arrayBuffer()); const restored=await read(packed);
    try{assert.deepEqual(await entries(await pack(restored.project,restored.registry)),await entries(packed));}finally{restored.registry.clear();}
    const calls=(await readFile(join(keepDirectory,done.id,'fixture-calls.jsonl'),'utf8')).trim().split('\n').map(JSON.parse);
    const bakeCall=calls.find(c=>c.args.some(a=>a.endsWith('bake_knit_texture.py'))); assert.equal(bakeCall.args[bakeCall.args.indexOf('--px-per-mm')+1],'200');
  });
  await check('synchronous rejections start no geometry, clean temporary directories and retain last result', async () => {
    assert.ok(completed); const before=geometryStarts, tempBefore=(await readdir(tmpdir())).filter(x=>x.startsWith('knitscape-bake-')).sort();
    errorIs(await submit(bytes,'?wpc=0&cpc=20&source=estimate&pxPerMm=200'),400,'INVALID_BAKE_OPTIONS'); errorIs(await submit(Buffer.from('bad package')),400,'INVALID_PROJECT');
    errorIs(await submit(bakedBytes),400,'BAKE_INPUT_HAS_RESULT'); const missing=structuredClone(project);
    for (const feed of missing.singleJerseyCamProgram.feeds) feed.yarns[0].yarnId = 'not-in-library';
    errorIs(await submit(await packageBytes(missing)),400,'YARN_PROPERTIES_MISSING');
    const unsupported=structuredClone(project); unsupported.singleJerseyCamProgram.tracks=unsupported.singleJerseyCamProgram.tracks.map(row=>row.map(()=>'M'));
    errorIs(await submit(await packageBytes(unsupported)),400,'UNSUPPORTED_STRUCTURE'); errorIs(await submit(bytes,'?wpc=0.01&cpc=0.01&source=estimate&pxPerMm=400'),400,'BAKE_IMAGE_TOO_LARGE');
    available=false;try{errorIs(await submit(),503,'BLENDER_NOT_FOUND');}finally{available=true;}
    assert.equal(geometryStarts,before); assert.deepEqual((await readdir(tmpdir())).filter(x=>x.startsWith('knitscape-bake-')).sort(),tempBefore);
    assert.equal((await api(Object.values(completed.result.fabricTextureBake.assets)[0].url)).status,200);
  });
  async function checkFabricColorMaterials() {
    const { buildStructureExport } = await import('../scripts/export-structure-centerlines.mjs');
    const yarns = ['main', 'plating'].map((role, i) => ({
      id: role, yarnId: role, role, feed: 0, diameterMm: .2,
      points: [[0, i, 0], [.25, i, 0], [.75, i, 0]], periodicEndpoint: [1, i, 0],
    }));
    const geometry = { yarns, cell: { W: 1, H: 2, S: 0, m: 1, n: 1 },
      report: { segmentContacts: { relaxed: { rhoSeg: 1 } } } };
    const loaded = {
      yarnLibrary: [{ id: 'main', name: 'Scan' }, { id: 'plating', name: 'Solid', color: '#ff0000' }],
      materialsByYarnId: {
        main: { files: { baseColor: 'scan.png' },
          baseColor: { width: 1, height: 1, channels: 3, data: Uint8Array.of(25, 50, 75) } },
        plating: { color: '#ff0000' },
      },
    };
    const before = buildStructureExport(geometry, loaded, {});
    const colored = buildStructureExport(geometry, loaded, {}, { fabricColor: '#3d5a88' });
    const target = [61, 90, 136].map(channel => channel / 255);
    assert.deepEqual(colored.appearance, { fabricColor: '#3d5a88' });
    assert.deepEqual(colored.materials.main.tintColor, target);
    assert.deepEqual(colored.materials.main.averageColor, before.materials.main.averageColor);
    assert.deepEqual(colored.yarns[0].materialParameters.tintColor, target);
    assert.deepEqual(colored.materials.plating.fallbackColor, target);
    assert.deepEqual(colored.yarns[1].materialParameters.fallbackColor, target);
    assert.equal(Object.hasOwn(colored.materials.plating, 'tintColor'), false);
    assert.deepEqual(before.materials.plating.fallbackColor, [1, 0, 0]);
    assert.deepEqual(buildStructureExport(geometry, loaded, {}), before);
  }
  await check('appearance query, job, result and saved-project signature use only enabled settings', async () => {
    await checkFabricColorMaterials();
    const before = geometryStarts;
    for (const invalid of ['coreWidth=', 'coreWidth=1', 'coreWidth=1.20', 'coreWidth=1.250', 'hairBand=0',
      'hairBand=true', 'tint=', 'tint=2', 'coreWidth=1.15&coreWidth=1.25', 'hairBand=1&hairBand=1',
      'tint=1&tint=1', 'pxPerMm=400', 'tint=1', 'tint=1&fabricColor=3d5a88', 'fabricColor=3d5a8',
      'fabricColor=%233d5a88', 'fabricColor=3d5a8g', 'fabricColor=3d5a88&fabricColor=3d5a88']) {
      errorIs(await submit(Buffer.alloc(0), query + '&' + invalid), 400, 'INVALID_BAKE_OPTIONS');
    }
    assert.equal(geometryStarts, before);
    const original = await sig(), inputs = { project, registry, size, pxPerMm: 200 };
    // 21dd437, same SOP fixture at 200 px/mm. Replace only the two absolute
    // paths containing the random job id, retaining all other job.json bytes.
    const baseline = {
      off: ['6cd3fa4269e53c971a5a13c4d86b5ac561f291ab8ca3aa3bf91cc9b4815b8b69',
        'fb1-2cc25bb29d1114000a1aa91dc917065357d62c61abe680a4a81132325c222c0b'],
      'coreWidth=1.15': ['db501e9d3d3c3d7f5791ab5fe0a75e6209c0a35acb3de2da417cb42508644206',
        'fb1-1812d988180a78340dee6f023f819f1858838577f45a5d8c5fb137a7c6f07c5b'],
      'hairBand=1': ['af676a553c8b94d49b0bd8e433b18dcc91f325e178a4e2d5cbb10b73c2af1907',
        'fb1-aa08f5bdd5aade0dd01a05b5f25e65b8797a614674c1a5bc7b09d003936488c0'],
      'coreWidth=1.35&hairBand=1': ['79b1cf58eeb73895f3978acc06d856dc4f97435b43b952a24403ad3b493654f0',
        'fb1-4789ba863f4631e82e39a71d2b2019cd4098274a0f0b25640bf7df86de37b3b7'],
    };
    async function compareBaseline(done, key) {
      const raw = await readFile(join(keepDirectory, done.id, 'job.json'), 'utf8');
      const dir = join(tmpdir(), `knitscape-bake-${done.id}`);
      const portable = raw.replace(JSON.stringify(join(dir, 'input.knitscape')), '"input.knitscape"')
        .replace(JSON.stringify(join(dir, 'structure')), '"structure"');
      const [jobHash, expectedSignature] = baseline[key];
      assert.equal(createHash('sha256').update(portable).digest('hex'), jobHash, key);
      assert.equal(done.result.fabricTextureBake.signature, expectedSignature, key);
    }
    await compareBaseline(completed, 'off');
    const colorSignature = fabricColor => signature({ ...inputs, appearance: { fabricColor } });
    assert.equal(await colorSignature('#3D5A88'), await colorSignature('#3d5a88'));
    assert.notEqual(await colorSignature('#3d5a88'), await colorSignature('#3d5a89'));

    // A saved FT-3-4 tint remains current in the list, but its page opens with color off.
    const legacy = { ...project, fabricTextureBake: { ...completed.result.fabricTextureBake,
      appearance: { tint: true }, signature: 'fb1-7892cf86e876b4bbb004e1a52610d5b5c9e866808b90123f29d1b254a75e059d' } };
    assert.equal(await sig(legacy), legacy.fabricTextureBake.signature);
    assert.equal(await signature({ ...inputs, project: legacy, appearance: {} }), original);
    assert.notEqual(original, legacy.fabricTextureBake.signature);
    const signatures = new Set([original]);
    for (const [params, appearance] of [
      ['coreWidth=1.15', { coreWidth: 1.15 }], ['hairBand=1', { hairBand: true }],
      ['fabricColor=3D5A88', { fabricColor: '#3d5a88' }],
      ['coreWidth=1.35&hairBand=1', { coreWidth: 1.35, hairBand: true }],
      ['coreWidth=1.25&hairBand=1&fabricColor=3d5a88', { coreWidth: 1.25, hairBand: true, fabricColor: '#3d5a88' }],
    ]) {
      const accepted = await submit(bytes, query + '&' + params);
      assert.equal(accepted.status, 202, JSON.stringify(accepted.json));
      const done = await poll(accepted.json.id);
      assert.equal(done.state, 'done', JSON.stringify(done.error));
      if (!appearance.fabricColor) await compareBaseline(done, params);
      const job = JSON.parse(await readFile(join(keepDirectory, done.id, 'job.json'), 'utf8'));
      const result = done.result.fabricTextureBake;
      assert.deepEqual(job.appearance, appearance);
      assert.deepEqual(result.appearance, appearance);
      assert.equal(result.signature, accepted.json.signature);
      assert.equal(result.signature, await signature({ ...inputs, appearance }));
      assert.ok(!signatures.has(result.signature));
      signatures.add(result.signature);
      const saved = { ...project, fabricTextureBake: result };
      assert.equal(await sig(saved), result.signature);
      assert.equal(await signature({ ...inputs, project: saved, appearance: {} }), original);
      assert.notEqual(await signature({ ...inputs, project: saved, appearance: { coreWidth: 1.25 } }), result.signature);
    }
    const updated = structuredClone(project);
    const yarn = updated.yarnLibrary.find(y => y.id === assigned[0]);
    yarn.color = yarn.color === '#3d5a88' ? '#112233' : '#3d5a88';
    assert.notEqual(await sig(updated), original);
  });
  await check('greige options, companion length, process-card densities and result signature', async () => {
    const greige = { needleCount: 3216, widthIn: 56, yardWeightG: 264 };
    const params = new URLSearchParams({ sizing: 'greige', source: 'processCard', pxPerMm: 200, ...greige });
    for (const key of ['needleCount', 'widthIn', 'yardWeightG', 'source', 'pxPerMm']) {
      const incomplete = new URLSearchParams(params);
      incomplete.delete(key);
      errorIs(await submit(Buffer.alloc(0), '?' + incomplete), 400, 'INVALID_BAKE_OPTIONS');
    }
    for (const [key, value] of [['needleCount', 1.5], ['needleCount', 0], ['needleCount', 100001],
      ['widthIn', 0], ['widthIn', 401], ['yardWeightG', 0], ['yardWeightG', 10001]]) {
      const invalid = new URLSearchParams(params);
      invalid.set(key, value);
      errorIs(await submit(Buffer.alloc(0), '?' + invalid), 400, 'INVALID_BAKE_OPTIONS');
    }
    const missing = structuredClone(project), companion = missing.singleJerseyCamProgram.feeds[1].yarns[1];
    delete companion.relaxedLengthCmPer100Needles;
    const rejected = await submit(await packageBytes(missing), '?' + params);
    errorIs(rejected, 400, 'YARN_LENGTH_MISSING');
    assert.deepEqual(rejected.json.error.details.feeds, [{ feed: 1, yarnId: companion.yarnId }]);

    // Use the existing length-* geometry fixture without its length-success progress handshake.
    mode = 'length-greige';
    try {
      const accepted = await submit(bytes, '?' + params);
      assert.equal(accepted.status, 202, JSON.stringify(accepted.json));
      const done = await poll(accepted.json.id);
      assert.equal(done.state, 'done', JSON.stringify(done.error));
      const result = done.result.fabricTextureBake;
      const { greige: saved, ...density } = result.cell;
      const { gsm, ...inputs } = saved;
      assert.deepEqual(inputs, greige);
      assert.equal(Object.hasOwn(result.cell, 'sizing'), false);
      assert.equal(density.source, 'processCard');
      for (const [actual, expected] of [[density.wpc, 22.609673790776153], [density.cpc, 44.49555213270528],
        [gsm, 202.97659642938333]]) assert.ok(Math.abs(actual / expected - 1) <= 1e-12, String(actual));
      assert.equal(result.geometrySummary.sizing.targetMainMeanMmPerNeedle, 2.3);
      assert.equal(Object.hasOwn(result.geometrySummary.sizing, 'deviation'), false);
      assert.equal(Object.hasOwn(result.geometrySummary.sizing, 'derived'), false);
      assert.equal(result.signature, await sig(project, result.cell));
      assert.notEqual(result.signature, await sig(project, density));
    } finally { mode = 'success'; }
  });
  await check('project freshness and 320x240 thumbnail preserve names and detect physical edits', async () => {
    assert.ok(bakedBytes); assert.equal((await save('Baked',bakedBytes)).status,200); const fresh=(await list()).projects.find(p=>p.name==='Baked'); assert.equal(fresh.hasBake,true); assert.equal(fresh.bakeStale,false);
    const thumb=await api('/api/projects/Baked/thumbnail'); assert.equal(thumb.status,200); const png=decodePng(thumb.data); assert.equal(png.width,320); assert.equal(png.height,240);
    const loaded=await read(new Blob([bakedBytes]));try{loaded.project.yarnLibrary.find(y=>y.id===assigned[0]).name+=' rename';
      await save('Renamed',Buffer.from(await(await pack(loaded.project,loaded.registry)).arrayBuffer())); assert.equal((await list()).projects.find(p=>p.name==='Renamed').bakeStale,false);
      loaded.project.yarnLibrary.find(y=>y.id===assigned[0]).linearDensity.value++;
      await save('Stale',Buffer.from(await(await pack(loaded.project,loaded.registry)).arrayBuffer())); assert.equal((await list()).projects.find(p=>p.name==='Stale').bakeStale,true);
    }finally{loaded.registry.clear();}
  });
  await check('project folders export exact bake assets and remove only managed files', async () => {
    assert.equal((await save('Exports',bakedBytes)).status,200);
    const loaded=await read(new Blob([bakedBytes]));
    try {
      for(const [folder,maps] of [['面料预览',['preview']],['CLO贴图',['baseColor','normal','height','roughness','opacity']]]) {
        const expected=['metadata.json',...(folder==='CLO贴图'?['README.md']:[])];
        for(const face of ['technicalFace','technicalBack']) for(const map of maps) {
          const name=`${face}_${map}.png`;expected.push(name);
          const asset=loaded.project.fabricTextureBake.assets[map==='preview'?`preview_${face}`:`${face}_${map}`];
          assert.equal(createHash('sha256').update(await readFile(join(projectDir,'Exports',folder,name))).digest('hex'),asset.sha256);
        }
        assert.deepEqual((await readdir(join(projectDir,'Exports',folder))).sort(),expected.sort());
      }
      await writeFile(join(projectDir,'Exports','面料预览','user.txt'),'keep me');
      await writeFile(join(projectDir,'Exports','user.txt'),'also keep me');
      assert.equal((await mutate('Exports','copy','ExportCopy')).status,200);
      assert.equal(existsSync(join(projectDir,'ExportCopy','user.txt')),false);
      assert.equal(existsSync(join(projectDir,'ExportCopy','面料预览','user.txt')),false);
      assert.deepEqual(await readFile(join(projectDir,'ExportCopy','CLO贴图','technicalFace_height.png')),
        await readFile(join(projectDir,'Exports','CLO贴图','technicalFace_height.png')));
      delete loaded.project.fabricTextureBake;
      assert.equal((await save('Exports',Buffer.from(await(await pack(loaded.project,loaded.registry)).arrayBuffer()),'?overwrite=1')).status,200);
      assert.deepEqual(await readdir(join(projectDir,'Exports','面料预览')),['user.txt']);
      assert.equal(existsSync(join(projectDir,'Exports','CLO贴图')),false);
      assert.equal(await readFile(join(projectDir,'Exports','user.txt'),'utf8'),'also keep me');
    } finally { loaded.registry.clear(); }
  });
  await check('configured Blender path is validated, persisted, used by jobs and cleared', async () => {
    const configuredCalls=[],configuredDirectory=join(runDirectory,'configured-projects'),configuredServer=httpServer();
    const configuredService=createLocalService({repositoryRoot:root,httpServer:configuredServer,projectsDirectory:configuredDirectory,
      findBlender:async({configuredPath}={})=>{
        configuredCalls.push(configuredPath);
        const ok=configuredPath==='fixture-blender';
        return {available:ok,blender:ok?{path:process.execPath,version:'5.0.0',commandPrefix:[fixture,'--fixture-mode','success']}:null,
          candidates:configuredPath?[{path:configuredPath,source:'configured',ok,reason:ok?'Supported Blender version.':'not usable'}]:[]};
      },geometryCommand:({jobFile})=>({executable:process.execPath,args:[fixture,'--fixture-mode','success','--job',jobFile]})});
    configuredServer.on('request',(req,res)=>configuredService.handle(req,res));
    await new Promise(done=>configuredServer.listen(0,'127.0.0.1',done));
    const base=`http://127.0.0.1:${configuredServer.address().port}`;
    const configuredApi=async(path,method='GET',body)=>{
      const response=await fetch(base+path,{method,body,headers:{'X-KnitScape-Api':'1'}});
      return {status:response.status,json:await response.json()};
    };
    try {
      assert.equal((await configuredApi('/api/fabric-bake/environment')).json.configuredPath,'');
      const invalid=await configuredApi('/api/fabric-bake/blender-path','PUT',JSON.stringify({path:'bad'}));
      errorIs(invalid,400,'BLENDER_PATH_INVALID');assert.equal(invalid.json.error.details.reason,'not usable');
      assert.equal(existsSync(join(configuredDirectory,'.local-settings.json')),false);
      const saved=await configuredApi('/api/fabric-bake/blender-path','PUT',JSON.stringify({path:'fixture-blender'}));
      assert.equal(saved.status,200);assert.equal(saved.json.configuredPath,'fixture-blender');assert.equal(saved.json.available,true);
      assert.deepEqual(JSON.parse(await readFile(join(configuredDirectory,'.local-settings.json'),'utf8')),{blenderPath:'fixture-blender'});
      configuredCalls.length=0;assert.equal((await configuredApi('/api/fabric-bake/environment')).json.configuredPath,'fixture-blender');
      const accepted=await configuredApi('/api/fabric-bake/jobs'+query,'POST',bytes);assert.equal(accepted.status,202,JSON.stringify(accepted.json));
      assert.deepEqual(configuredCalls,['fixture-blender','fixture-blender']);
      await configuredApi(`/api/fabric-bake/jobs/${accepted.json.id}`,'DELETE');
      errorIs(await configuredApi('/api/fabric-bake/blender-path','PUT',JSON.stringify({path:'bad'})),400,'BLENDER_PATH_INVALID');
      assert.equal((await configuredApi('/api/fabric-bake/environment')).json.configuredPath,'fixture-blender');
      const cleared=await configuredApi('/api/fabric-bake/blender-path','PUT',JSON.stringify({path:''}));
      assert.equal(cleared.status,200);assert.equal(cleared.json.configuredPath,'');
      assert.deepEqual(JSON.parse(await readFile(join(configuredDirectory,'.local-settings.json'),'utf8')),{blenderPath:''});
      configuredCalls.length=0;await configuredApi('/api/fabric-bake/environment');assert.deepEqual(configuredCalls,['']);
    } finally { await configuredService.close(); await new Promise(done=>configuredServer.close(done)); }
  });
  for(const [fixtureMode,code] of [['blender-fail','BLENDER_FAILED'],['missing-metadata','OUTPUT_INVALID'],['wrong-dimensions','OUTPUT_INVALID'],['geometry-fail','GEOMETRY_FAILED'],['hang','TIMEOUT']])
    await check(`failure ${fixtureMode} reports ${code} and cleans directory`,async()=>{mode=fixtureMode;const accepted=await submit();assert.equal(accepted.status,202,JSON.stringify(accepted.json));
      const done=await poll(accepted.json.id);assert.equal(done.state,'failed',JSON.stringify(done));assert.equal(done.error.code,code);assert.equal(existsSync(join(tmpdir(),`knitscape-bake-${done.id}`)),false);
      if(code==='GEOMETRY_FAILED'){assert.equal(done.error.details.stopCondition,'fixture-rejected');assert.equal(done.error.details.rhoSeg,.4);}});
  await check('GPU fallback retries once and keeps all subsequent stages on CPU',async()=>{mode='gpu-fallback';const accepted=await submit(),done=await poll(accepted.json.id);
    assert.equal(done.state,'done',JSON.stringify(done));assert.equal(done.result.fabricTextureBake.generator.deviceFallback,true);
    const calls=(await readFile(join(keepDirectory,done.id,'fixture-calls.jsonl'),'utf8')).trim().split('\n').map(JSON.parse).filter(c=>!c.geometry);
    assert.deepEqual(calls.map(c=>c.args[c.args.indexOf('--device')+1]),['GPU','CPU','CPU','CPU']);});
  await check('memory-limit preview is accepted and reported',async()=>{mode='memory-limit';const accepted=await submit(),done=await poll(accepted.json.id);assert.equal(done.state,'done',JSON.stringify(done));assert.equal(done.result.fabricTextureBake.faces.technicalFace.preview.memoryWithinLimit,false);});
  await check('busy and cancellation terminate child and grandchild in ten seconds',async()=>{mode='cancel';const accepted=await submit();assert.equal(accepted.status,202);
    const directory=join(tmpdir(),`knitscape-bake-${accepted.json.id}`);const pids=await waitFor(async()=>{try{return JSON.parse(await readFile(join(directory,'fixture-pids.json'),'utf8'));}catch{return null;}},Boolean);
    const before=geometryStarts;errorIs(await submit(),409,'BAKE_BUSY');assert.equal(geometryStarts,before);
    const started=Date.now();assert.equal((await api(`/api/fabric-bake/jobs/${accepted.json.id}`,{method:'DELETE'})).status,200);
    await waitFor(()=>pids.map(alive),values=>values.every(v=>!v),10000);assert.ok(Date.now()-started<10000);assert.equal(existsSync(directory),false);assert.equal((await api(`/api/fabric-bake/jobs/${accepted.json.id}`)).json.state,'cancelled');});
}catch(error){results.push({name:'validator setup',passed:false,error:error.stack});console.error(error.stack);}
finally{for(const close of resources.reverse()){try{await close();}catch(error){results.push({name:'cleanup',passed:false,error:error.stack});}}await writeFile(join(runDirectory,'results.json'),JSON.stringify(results,null,2));}
const failed=results.filter(r=>!r.passed);console.log(`Fabric bake service: ${results.length-failed.length}/${results.length} passed. Evidence: ${runDirectory}`);process.exitCode=failed.length?1:0;
