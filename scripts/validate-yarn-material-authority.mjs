import assert from 'node:assert/strict';
import { createServer } from 'vite';
import { observeYarnSimulation } from './lib/yarn-simulation-observation.mjs';

// Browser drawing surfaces are doubles; domain, actions, geometry and
// renderer execute production code. Browser E2E is recorded separately.
globalThis.devicePixelRatio = 1;
globalThis.Path2D = class { constructor(data) { this.data = data; } };
const timers = new Map();
let timer = 0;
globalThis.window = { location: { search: '' },
  setTimeout(fn) { timers.set(++timer, fn); return timer; },
  clearTimeout(id) { timers.delete(id); } };
const flush = () => { const jobs = [...timers.values()]; timers.clear(); jobs.forEach(fn => fn()); };
const observation = { draws: [] };
const server = await createServer({ appType: 'custom', logLevel: 'silent', server: { middlewareMode: true } });
const pixel = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=', 'base64');
globalThis.Image = class { naturalWidth = 1; naturalHeight = 1;
  set src(url) { fetch(url).then(r => r.arrayBuffer()).then(() => this.onload()); } };
function canvas() {
  const context = { clearRect() {}, save() {}, restore() {}, stroke() {}, drawImage() {}, createPattern: () => ({}), globalAlpha: 1 };
  const c = { width: 320, height: 240, style: {}, toDataURL: () => 'data:image/png;base64,' + pixel.toString('base64'),
    getContext(type) {
      if (type === '2d') return context;
      return null;
    } };
  return c;
}
const canvases = new Map(['back', 'mid', 'front', 'back-arranged', 'mid-arranged', 'front-arranged'].map(id => [id, canvas()]));
let desktopMeasurements = 0;
globalThis.document = { createTreeWalker: () => ({}), createElement: canvas,
  getElementById(id) { return canvases.get(id) || (id === 'desktop' || id.includes('container')
    ? { getBoundingClientRect() {
      if (id === 'desktop') desktopMeasurements++;
      return { width: 320, height: 240 };
    } } : { hidden: true, textContent: '' }); } };

try {
  const [library, materialDomain, texture, { yarnAssetRegistry }, { createClassic2dRenderer }, { Bimp }, state, actions, runner, codec, exporters, importers] = await Promise.all([
    '/src/domain/yarnLibrary.js', '/src/domain/yarnMaterial.js', '/src/yarnTexture/yarnScanTexture.js',
    '/src/yarnTexture/yarnAssetRegistry.js', '/src/simulation/classic2dRenderer.js', '/src/lib/Bimp.js',
    '/src/state.js', '/src/actions/yarnLibrary.js', '/src/components/runSimulation.js',
    '/src/actions/projectPackage.js', '/src/actions/exporters.js', '/src/actions/importers.js',
  ].map(path => server.ssrLoadModule(path)));
  const { FIXED_PREVIEW_YARN_PLIES, FIXED_PREVIEW_YARN_PALETTE } = await server.ssrLoadModule('/src/domain/yarnMaterial.js');
  assert.deepEqual(FIXED_PREVIEW_YARN_PLIES.map(({ diameter, lengthScaleY, enabled, texture }) => ({ diameter, lengthScaleY, enabled, texture })),
    [{ diameter: .24, lengthScaleY: 1, enabled: true, texture: null }]);
  assert.equal(FIXED_PREVIEW_YARN_PALETTE[0], FIXED_PREVIEW_YARN_PLIES[0].color);
  const map = () => ({ assetRef: yarnAssetRegistry.register(new Blob([pixel], { type: 'image/png' })),
    mimeType: 'image/png', byteLength: pixel.length, fileName: 'fixture.png' });
  const asset = (id, color, diameter, repeat) => ({ ...library.createYarnAsset(id, id), color, diameter,
    pbr: { baseColor: map(), normal: map(), roughness: map(), ambientOcclusion: map(), metallic: map(), physicalRepeatLengthMm: repeat } });
  const A = asset('A', '#0000ff', 0.20, 42), B = asset('B', '#ff8800', 0.32, 65);
  const legacy = { color: '#ff0000', diameter: 0.40, enabled: true, lengthScaleY: 1, texture: null };
  const feed = (...ids) => ({ yarns: ids.map(yarnId => ({ yarnId, yarnLengthCmPer100Needles: 23, tensionCN: null, placement: 'parallel' })) });
  const plies = materialDomain.resolveFeedYarnPlies([feed('A'), feed('B'), feed('A', 'B')], [A, B], legacy);
  assert.equal(plies.get(0)[0].color, A.color, 'CASE A: Asset color must override red Legacy');
  assert.equal(plies.get(0)[0].diameter, .20);
  assert.equal(plies.get(1)[0].color, B.color, 'CASE B');
  assert.equal(plies.get(1)[0].diameter, .32);
  for (const [index, item] of [A, B].entries()) {
    const ply = plies.get(2)[index];
    assert.equal(ply.color, item.color, 'CASE C: independent slot color');
    assert.equal(ply.diameter, item.diameter);
    assert.equal(ply.texture.pbr.baseColor.assetRef, item.pbr.baseColor.assetRef);
    assert.equal(ply.texture.pbr.metallic.assetRef, item.pbr.metallic.assetRef);
    assert.equal(ply.texture.pbr.physicalRepeatLengthMm, item.pbr.physicalRepeatLengthMm);
  }
  const { resolveYarnMaterial } = await server.ssrLoadModule('/src/domain/yarnMaterial.js');
  assert.equal(resolveYarnMaterial({ yarnAsset: A, legacyContext: legacy }).source.color, 'ASSET');
  assert.equal(resolveYarnMaterial({}).source.diameter, 'DEFAULT');
  const old = library.createYarnAsset('old', 'old');
  const fallback = resolveYarnMaterial({ yarnAsset: old, legacyContext: legacy });
  assert.equal(fallback.color, legacy.color, 'CASE D'); assert.equal(fallback.diameter, legacy.diameter);
  assert.equal(fallback.source.color, 'LEGACY_FALLBACK');
  // Diameter contract: source is software provenance, never evidence of measurement.
  const explicit = resolveYarnMaterial({ yarnAsset: A, legacyContext: legacy });
  assert.equal(explicit.diameterSource, 'ASSET_EXPLICIT');
  assert.equal(explicit.diameterUnit, 'MODEL_NEEDLE_PITCH');
  assert.equal(fallback.diameterSource, 'LEGACY_PRIMARY');
  const defaultMaterial = resolveYarnMaterial({ yarnAsset: old });
  assert.equal(defaultMaterial.diameter, .24);
  assert.equal(defaultMaterial.diameterSource, 'DEFAULT_COMPATIBILITY');
  for (const diameter of [.28, .36]) {
    const primary = { ...legacy, diameter };
    assert.equal(resolveYarnMaterial({ yarnAsset: old, legacyContext: primary }).diameter, diameter);
    assert.equal(resolveYarnMaterial({ yarnAsset: A, legacyContext: primary }).diameter, A.diameter);
    const pair = materialDomain.resolveFeedYarnPlies([feed('A', 'old')], [A, old], primary).get(0);
    assert.deepEqual(pair.map(ply => ply.diameter), [A.diameter, diameter],
      'Current compatibility: second missing Asset diameter uses primary, not first Asset or companion');
    assert.equal(pair[1], primary, 'Preserve historical no-field adapter identity');
  }
  for (const diameter of [0, -1, NaN, Infinity, -Infinity, '0.2']) {
    assert.throws(() => library.normalizeYarnLibrary([{ ...old, diameter }]), /diameter/);
    const resolved = resolveYarnMaterial({ yarnAsset: { ...old, diameter }, legacyContext: legacy });
    assert.equal(resolved.diameter, legacy.diameter);
    assert.equal(resolved.diameterSource, 'LEGACY_PRIMARY');
    assert.equal(resolveYarnMaterial({ legacyContext: { diameter } }).diameter, .24);
  }
  for (const diameter of [null, undefined]) {
    assert.equal(Object.hasOwn(library.normalizeYarnLibrary([{ ...old, diameter }])[0], 'diameter'), false);
  }
  const legacyPbr = { ...legacy, texture: { pbr: { baseColor: map(), normal: map(), physicalRepeatLengthMm: 90 } } };
  const colorOnly = resolveYarnMaterial({ yarnAsset: { ...old, color: '#123456' }, legacyContext: legacyPbr });
  assert.equal(colorOnly.color, '#123456', 'CASE E');
  assert.equal(colorOnly.pbr.baseColor.assetRef, legacyPbr.texture.pbr.baseColor.assetRef);
  const partial = resolveYarnMaterial({ yarnAsset: { ...A, pbr: { normal: A.pbr.normal, physicalRepeatLengthMm: 42 } }, legacyContext: legacyPbr });
  assert.equal(partial.color, A.color);
  assert.equal(partial.pbr.normal.assetRef, A.pbr.normal.assetRef);
  assert.equal(partial.pbr.metallic, null, 'missing map uses neutral default without discarding other Asset fields');
  assert.equal(partial.pbr.baseColor, null);
  const full = resolveYarnMaterial({ yarnAsset: A, legacyContext: legacyPbr });
  assert.equal(full.pbr.baseColor.assetRef, A.pbr.baseColor.assetRef, 'CASE F');
  assert.equal(full.texture.textureStrength, 1, 'Asset Albedo replaces fallback color without accidental tint');
  assert.equal(texture.identifyPbrMap('Metallic.png'), 'metallic');
  const normalized = library.normalizeYarnLibrary([A, B]);
  assert.equal(normalized[0].color, A.color); assert.equal(normalized[1].diameter, B.diameter);
  assert.throws(() => library.normalizeYarnLibrary([{ ...A, diameter: -1 }]), /diameter/);
  assert.throws(() => library.normalizeYarnLibrary([{ ...A, color: {} }]), /color/);
  const repeatOnly = library.normalizeYarnLibrary([{ ...old, pbr: { physicalRepeatLengthMm: 42 } }])[0];
  assert.equal(repeatOnly.pbr?.physicalRepeatLengthMm, 42, 'Asset repeat is independent of map presence');
  assert.equal(resolveYarnMaterial({ yarnAsset: repeatOnly, legacyContext: legacyPbr }).texture.pbr.physicalRepeatLengthMm, 42);

  const chart = Bimp.empty(4, 8, 0), sequence = Bimp.empty(1, 8, 0);
  async function render(feeds, assets = [A, B], second = false, primary = legacy) {
    observation.draws.length = 0;
    const result = await observeYarnSimulation(server, [chart, sequence, [legacy.color], 1,
      [primary, { ...legacy, diameter: .14, color: '#00ff00', enabled: second }],
      { machineGauge: 32, feeds, yarnLibrary: assets }]);
    observation.draws.push(...result.renderItems.items);
    const renderer = createClassic2dRenderer().mount({
      backCanvas: canvases.get('back'), midCanvas: canvases.get('mid'), frontCanvas: canvases.get('front'),
    });
    await renderer.update({ ...result, stitchWidth: result.snapshot.stitchWidth });
    renderer.dispose();
    return result;
  }
  const separate = await render([feed('A'), feed('B')]);
  assert.deepEqual(separate.snapshot.diameterProfiles, [[A.diameter, B.diameter]]);
  assert.ok(observation.draws.some(d => d.material.color === A.color && d.material.diameter === .20));
  assert.ok(observation.draws.some(d => d.material.color === B.color && d.material.diameter === .32));
  const mixed = await render([feed('A', 'B')]);
  assert.deepEqual(mixed.snapshot.diameterProfiles, [[A.diameter], [B.diameter]]);
  const frame = observation.draws;
  for (const item of [A, B]) {
    const draws = frame.filter(d => d.material.color === item.color);
    assert.ok(draws.length);
    assert.ok(draws.every(d => d.material.diameter === item.diameter));
  }
  const modelPaths = result => result.snapshot.yarnStrands.map(strand => [...strand.modelPathByLink]);
  assert.notDeepEqual(modelPaths(mixed)[0], modelPaths(mixed)[1],
    'different diameters must affect centerline geometry, not only ribbon width');
  const noSecondCount = observation.draws.length;
  await render([feed('A', 'B')], [A, B], true);
  assert.equal(observation.draws.length, noSecondCount, 'Legacy toggle cannot add/disable explicit assignment slots');
  assert.ok(observation.draws.every(d => [A.color, B.color].includes(d.material.color)));
  const recolored = await render([feed('A', 'B')], [{ ...A, color: '#112233', pbr: { ...A.pbr, physicalRepeatLengthMm: 55 } }, B]);
  assert.deepEqual(modelPaths(recolored), modelPaths(mixed), 'color/repeat preserve geometry');
  const changedDiameter = await render([feed('A', 'B')], [{ ...A, diameter: .22 }, B]);
  assert.notDeepEqual(modelPaths(changedDiameter)[0], modelPaths(mixed)[0], 'Changed diameter must produce new geometry');
  const missingB = { ...B }; delete missingB.diameter;
  const missingResult = await render([feed('A', 'B')], [A, missingB], true);
  assert.ok(observation.draws.some(d => d.material.color === B.color && d.material.diameter === legacy.diameter));
  const changedPrimary = await render([feed('A', 'B')], [A, missingB], true, { ...legacy, diameter: .30 });
  assert.deepEqual(modelPaths(changedPrimary)[0], modelPaths(missingResult)[0], 'Explicit Asset geometry is independent of primary');
  assert.notDeepEqual(modelPaths(changedPrimary)[1], modelPaths(missingResult)[1], 'Missing second diameter follows primary geometry');
  // Same effective value with a different source produces the same paths.
  const explicitSameValue = await render([feed('A', 'B')], [A, { ...B, diameter: .30 }]);
  assert.deepEqual(modelPaths(explicitSameValue), modelPaths(changedPrimary));
  const invalidFallback = await render([feed('A', 'B')], [A, { ...B, diameter: Infinity }], false,
    { ...legacy, diameter: -1 });
  const defaultEquivalent = await render([feed('A', 'B')], [A, { ...B, diameter: .24 }]);
  assert.deepEqual(modelPaths(invalidFallback), modelPaths(defaultEquivalent),
    'Bypassed invalid Asset/primary inputs still use the existing finite compatibility geometry');
  for (const strand of invalidFallback.snapshot.yarnStrands) {
    assert.ok(strand.modelPathByLink.size > 0);
    for (const data of strand.modelPathByLink.values()) assert.doesNotMatch(data, /NaN|Infinity/);
  }


  state.dispatch({ previewNeedleCount: 4, previewCourseCount: 8, machineGauge: 32,
    yarnLibrary: [A, B], needleArrangement: [1], singleJerseyCamProgram: { tracks: [['K']], feeds: [feed('A')] } });
  state.StateMonitor.register([runner.runSimulation()]);
  const preview = runner.getCurrentSimulationSnapshots;
  assert.ok(preview().machine);
  const revision = state.GLOBAL_STATE.feedYarnStructureRevision;
  actions.assignYarnToFeed(0, 0, 'B');
  assert.equal(state.GLOBAL_STATE.feedYarnStructureRevision, revision + 1, 'CASE G P0 structure revision');
  assert.equal(preview().pending, true); flush();
  const assigned = preview().machine;
  assert.equal(assigned.feedYarnIds.get(0)[0], 'B');
  state.dispatch({ yarnLibrary: [A, { ...B, color: '#abcdef', pbr: { ...B.pbr, physicalRepeatLengthMm: 66 } }] });
  assert.equal(preview().machine, assigned, 'material edit preserves geometry during debounce');
  assert.equal(preview().pending, false); flush();
  state.dispatch({ yarnLibrary: [A, { ...B, diameter: .30 }] });
  assert.equal(preview().pending, true); flush();
  assert.notEqual(preview().machine, assigned);
  assert.equal(preview().machine.diameterProfiles[0][0], .30);
  state.dispatch({ yarnLibrary: [A, B] }); flush();
  const blob = await codec.createProjectPackage(exporters.getProjectData());
  const saved = (await codec.readProjectPackage(blob)).project;
  assert.doesNotMatch(JSON.stringify(saved), /diameterSource|diameterUnit/,
    'Derived diameter provenance must not enter the project package');
  assert.doesNotMatch(JSON.stringify(state.GLOBAL_STATE.yarnLibrary), /diameterSource|diameterUnit/,
    'Resolver views must not mutate persisted Asset facts');
  const measurementsBeforeLoad = desktopMeasurements;
  assert.equal(await importers.loadProjectFile(new File([blob], 'authority.knitscape')), true); flush();
  assert.equal(desktopMeasurements, measurementsBeforeLoad, 'CASE H: package load must not call the retired chart measurement');
  assert.deepEqual([state.GLOBAL_STATE.previewNeedleCount, state.GLOBAL_STATE.previewCourseCount], [4, 8]);
  const restored = state.GLOBAL_STATE.yarnLibrary.find(a => a.id === 'B');
  assert.equal(restored.color, B.color, 'CASE H'); assert.equal(restored.diameter, B.diameter);
  assert.ok(restored.pbr.metallic.assetRef);
  assert.equal(restored.pbr.physicalRepeatLengthMm, 65);
  const restoredPly = materialDomain.resolveFeedYarnPlies(state.GLOBAL_STATE.singleJerseyCamProgram.feeds, state.GLOBAL_STATE.yarnLibrary, legacy).get(0)[0];
  assert.equal(restoredPly.color, B.color); assert.equal(restoredPly.diameter, B.diameter);
  const beforePbr = preview().machine;
  await actions.importYarnPbr('B', [new File([pixel], 'Albedo.png', { type: 'image/png' })]);
  assert.equal(preview().machine, beforePbr,
    'real PBR import action also writes yarnLibraryError; this UI field must not invalidate geometry');
  flush();
  const fixedFallback = materialDomain.resolveFeedYarnPlies([feed('old')], [old], FIXED_PREVIEW_YARN_PLIES[0]).get(0)[0];
  assert.equal(fixedFallback.color, FIXED_PREVIEW_YARN_PALETTE[0]);
  assert.equal(fixedFallback.diameter, .24);
  assert.equal(fixedFallback.lengthScaleY, 1);
  const oldNormalized = library.normalizeYarnLibrary([old]);
  assert.equal(Object.hasOwn(oldNormalized[0], 'color'), false, 'CASE I absence survives normalize');
  assert.equal(Object.hasOwn(oldNormalized[0], 'diameter'), false);
  assert.equal(materialDomain.resolveFeedYarnPlies([feed('old')], oldNormalized, legacy).get(0)[0].color, legacy.color);
  runner.stopSimulation(); timers.clear();
  console.log('PASS: material authority CASE A–I and diameter contract; explicit/fallback provenance, units, invalid inputs, primary/second-yarn geometry, preview reuse/invalidation and package exclusion.');
} finally { await server.close(); }
