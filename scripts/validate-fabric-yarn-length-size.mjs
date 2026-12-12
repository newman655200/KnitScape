import assert from 'node:assert/strict';
import { assertProjectCompatibility, prepareProjectForSave } from '../src/actions/projectPackage.js';

// FT-3-1d §12.1: exercise the same metadata check at both package boundaries.
const sizing = 'yarnLength', derived = { wpc: 20, cpc: 40 };
const greige = { needleCount: 3216, widthIn: 56, yardWeightG: 264, gsm: 202.97659642938333 };
const cases = [
  ['legacy', {}, true], ['valid', { sizing, derived }, true],
  ['greige', { greige }, true],
  ['fractional needle count', { greige: { ...greige, needleCount: 1.5 } }],
  ['wrong mode', { sizing: 'density', derived }], ['null mode', { sizing: null, derived }],
  ['missing densities', { sizing }], ['array', { sizing, derived: [] }],
  ['zero', { sizing, derived: { ...derived, wpc: 0 } }],
  ['negative', { sizing, derived: { ...derived, cpc: -1 } }],
  ['non-finite', { sizing, derived: { ...derived, wpc: Infinity } }],
  ['string', { sizing, derived: { ...derived, cpc: '40' } }],
];
for (const [name, fields, valid] of cases) {
  const project = { format: 'knitscape', version: 3, requiredCapabilities: ['fabric-texture-bake-v1'],
    fabricTextureBake: { signature: 'fixture', cell: { wpc: 22.6, cpc: 44.5, source: 'processCard', ...fields },
      pxPerMm: 400, generatedAt: '2026-12-08T01:00:00Z', generator: {}, faces: {}, geometrySummary: {},
      assets: { technicalFace_baseColor: { assetRef: 'test.png', mimeType: 'image/png', byteLength: 4 } } } };
  for (const check of [() => assertProjectCompatibility(project, { allowBake: true, packageRequired: true }),
    () => prepareProjectForSave(project)]) {
    if (valid) assert.doesNotThrow(check, name);
    else assert.throws(check, { name: 'TypeError', message: 'Invalid fabric bake metadata.' }, name);
  }
}
console.log('PASS: fabric bake sizing metadata at load and save (24/24)');

await import('./fixtures/fabric-yarn-length-size/geometry.mjs');
await import('./fixtures/fabric-yarn-length-size/sizing.mjs');
await import('./fixtures/fabric-yarn-length-size/service.mjs');
