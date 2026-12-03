import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildStructureGeometry } from '../src/fabricGeometry/index.js';
import { evaluateCenterlineSegment } from '../src/fabricTexture/centerline.js';
import { bakeStructureTexture } from '../src/fabricTexture/structureTexturePipeline.js';
import { normalizeYarnMaterial } from '../src/fabricTexture/yarnMaterial.js';
import { composeMaps } from '../src/fabricTexture/composeMaps.js';
import { mergeYarnFuzz } from '../src/fabricTexture/yarnFuzz.js';
import { createReviewImage } from '../src/fabricTexture/review.js';
import { encodePng } from '../src/fabricTexture/png.js';
import { assertNormalPng } from './lib/fabric-texture-normal-checks.mjs';
import { loadStructureTextureInput } from './lib/structure-texture-input.mjs';
import { captureT1Baseline, sha256 } from './lib/structure-texture-t1-baseline.mjs';
import { checkStructureTextureBaseline } from './lib/structure-texture-ft2b-baseline.mjs';
import { checkDefaultStructureFuzz } from './lib/structure-texture-default-checks.mjs';

const repositoryRoot = fileURLToPath(new URL('../', import.meta.url));
const outputDirectory = process.env.KNITSCAPE_STRUCTURE_TEXTURE_VALIDATION_OUT;
const fixedGeneratedAt = '2026-12-02T00:00:00.000Z';
const faces = ['technicalFace', 'technicalBack'];
const distance = (a, b) => Math.hypot(...a.map((v, k) => v - b[k]));
const mod = (v, n) => ((v % n) + n) % n;
const near = (actual, expected, tolerance, label) => assert.ok(Math.abs(actual - expected) <= tolerance,
  `${label}: actual=${actual}, expected=${expected}, tolerance=${tolerance}`);
const report = (item, values = {}) => console.log(JSON.stringify({ item, status: 'PASS', ...values }));

// Captured before any FT-2 code change, HEAD 18f132e3f00fbf1e29a25c04eb449c6e6a48724f.
// Original harness/source digests and every byte are retained in the external FT-2 t1-baseline archive.
const T1_BASELINE_HASHES = {
  "step3-hossain-2.84-after/default/fabric/baseline_technicalFace_baseColor.png": "541957051286b5cf753ac3f25e5995c147957d33b580561c8c697a9cf50e1174",
  "step3-hossain-2.84-after/default/fabric/baseline_technicalFace_opacity.png": "21bdade71b91a65c609f51c46e32c739b8e38ff0220f1bf9f34cd726b12dbdfb",
  "step3-hossain-2.84-after/default/fabric/baseline_technicalFace_normal.png": "74355a9c02a55135f8710181a0109246014ddea550b193255d05ba7d1989e70a",
  "step3-hossain-2.84-after/default/fabric/baseline_technicalFace_height.png": "fdc824e8c1ece79f08515cf8c805b2b753be034cbca5df4320d141a3842c49a8",
  "step3-hossain-2.84-after/default/fabric/baseline_technicalFace_ambientOcclusion.png": "6d4a1fed52fa93ae01148503eee3ec3ae959343e006c03b728919d98262ce2ab",
  "step3-hossain-2.84-after/default/fabric/baseline_technicalFace_roughness.png": "2bb6105e18c90a58e80e9084e80a01db23bd2d882b96de45298583457cc7d7a5",
  "step3-hossain-2.84-after/default/fabric/baseline_technicalBack_baseColor.png": "cd52b55aed98331cdf458b78a137dc9d332656c83cbc7ee4707ab9f8182a339b",
  "step3-hossain-2.84-after/default/fabric/baseline_technicalBack_opacity.png": "d3bf8c36033052f79bac726385afa3cc4c4d9ea86e2ae89dbbf9c9cd58d3fdf6",
  "step3-hossain-2.84-after/default/fabric/baseline_technicalBack_normal.png": "200c325f4c12287217f261af98c6ad68aee70983493621ae400d8415198ba652",
  "step3-hossain-2.84-after/default/fabric/baseline_technicalBack_height.png": "06a7f06e6ef63b35322662bc2a19c6ca3c58e8da096c73adb43427f519db782b",
  "step3-hossain-2.84-after/default/fabric/baseline_technicalBack_ambientOcclusion.png": "d5e548e935d99cd60967ea98933ed38d7ed8b472503ba405b768ba07dd9c0453",
  "step3-hossain-2.84-after/default/fabric/baseline_technicalBack_roughness.png": "2bb6105e18c90a58e80e9084e80a01db23bd2d882b96de45298583457cc7d7a5",
  "step3-hossain-2.84-after/default/fabric/metadata.json": "f7a759859b00dc2b54c44cd01d4de68193bb00ed3217a3bd8bb677a7f1a9fc1d",
  "step3-hossain-2.84-after/default/strip/baseline_yarn_baseColor.png": "dc018d6e962d6357486d6f9c97dea24e6476c2cfb190f8dc72635dc9ed159de5",
  "step3-hossain-2.84-after/default/strip/baseline_yarn_normal.png": "57cfe2ffe54ffef444c4d4a0d03fd1fa2a0cde1c21642c7dad769729c9797d22",
  "step3-hossain-2.84-after/default/strip/baseline_yarn_height.png": "68bd5ee89039b19f10a08533c92f9dda27db686ca6cbe96353b6567662c6cae3",
  "step3-hossain-2.84-after/default/strip/baseline_yarn_ambientOcclusion.png": "bb69cd1b978b827ed91e06015e6b6e96683c60ed0e137de3416f2695bd26beac",
  "step3-hossain-2.84-after/default/strip/baseline_yarn_roughness.png": "65c5a3bb0a5f120d853b4408ec8c297d905339e55d9e8388276aa2cdf12b0862",
  "step3-hossain-2.84-after/default/strip/metadata.json": "eb2d8fb3c333f9ee3dd0f5d80327ba87cff84fab3fffc5cd226b8f881f514632",
  "step3-hossain-2.84-after/test-material/fabric/baseline_technicalFace_baseColor.png": "f74dcbfbc15cbc5ec444494067a1cc87b1c580de67cb137348c4bdaddb02528f",
  "step3-hossain-2.84-after/test-material/fabric/baseline_technicalFace_opacity.png": "8b34b77efc0910c99497753d37e2a4b2f7acb6b4b030fa6a3d70ae0671f569c7",
  "step3-hossain-2.84-after/test-material/fabric/baseline_technicalFace_normal.png": "0bcb0c391b40acb00cbc26f4b58bc2cdd456fc7c4c9b27ec1aaa6cdc71fea430",
  "step3-hossain-2.84-after/test-material/fabric/baseline_technicalFace_height.png": "fdc824e8c1ece79f08515cf8c805b2b753be034cbca5df4320d141a3842c49a8",
  "step3-hossain-2.84-after/test-material/fabric/baseline_technicalFace_ambientOcclusion.png": "d30cde6a8e833178916e28266e2393c74e461cc220d69a1d1b717219357ce2b6",
  "step3-hossain-2.84-after/test-material/fabric/baseline_technicalFace_roughness.png": "015f91974db5a2e3c6d98066f3ba0dbd77aaffbd635ea086bd1fe53146c02b07",
  "step3-hossain-2.84-after/test-material/fabric/baseline_technicalFace_metallic.png": "9a0d9b1e552c30eac6c977c11478693f19a0fffd5fa272d0e93438f4a15449ef",
  "step3-hossain-2.84-after/test-material/fabric/baseline_technicalBack_baseColor.png": "1c3b402244a66f5c519947cf207c2d5db9068cf711dc74751400ccfbecc8b894",
  "step3-hossain-2.84-after/test-material/fabric/baseline_technicalBack_opacity.png": "5ba4c23bc4b97dcaa5f769db55720ec8e6651ac651e564625e0ad906b8dad01c",
  "step3-hossain-2.84-after/test-material/fabric/baseline_technicalBack_normal.png": "3bdde7f2df7aab5ba10d6b8b54bc1a00996eff4d7560b4d088fadd8365118967",
  "step3-hossain-2.84-after/test-material/fabric/baseline_technicalBack_height.png": "06a7f06e6ef63b35322662bc2a19c6ca3c58e8da096c73adb43427f519db782b",
  "step3-hossain-2.84-after/test-material/fabric/baseline_technicalBack_ambientOcclusion.png": "ca9f5946113e758dd565cd2e2764ab5390f9d5fe6510a261d2842c9d577fe776",
  "step3-hossain-2.84-after/test-material/fabric/baseline_technicalBack_roughness.png": "2f1423798f92af820c5a19044abb4614b42b4a40279f3027c3ae27a605fd2047",
  "step3-hossain-2.84-after/test-material/fabric/baseline_technicalBack_metallic.png": "ba097c8f32535ba779b3be22946a86f5673dce7404a73b66d48f00eb7a3b824b",
  "step3-hossain-2.84-after/test-material/fabric/metadata.json": "4a3fe1e3b4b6f635ea28d15ae92a2fe00f733df4f8334a0c9c4f6d59432575d0",
  "step3-hossain-2.84-after/test-material/strip/baseline_yarn_baseColor.png": "7e52195c20f759991b08e8742f6f25510fee36a5894b93f649421971f1ac4d11",
  "step3-hossain-2.84-after/test-material/strip/baseline_yarn_normal.png": "303dc13a0b8a25f35b02e4eb6d44c69132c5a654fccbafc6f4c61b3a317ccba1",
  "step3-hossain-2.84-after/test-material/strip/baseline_yarn_height.png": "68bd5ee89039b19f10a08533c92f9dda27db686ca6cbe96353b6567662c6cae3",
  "step3-hossain-2.84-after/test-material/strip/baseline_yarn_ambientOcclusion.png": "1d331cc31f9805783b58e05545182420f0171b545c1b386b921f73b998d99d87",
  "step3-hossain-2.84-after/test-material/strip/baseline_yarn_roughness.png": "e2c66caed71e2868d1380998e0977e783475d4f361272d3f17ad4d261eaae93d",
  "step3-hossain-2.84-after/test-material/strip/baseline_yarn_metallic.png": "7453a0106ab549ffdfa82eb20a1be05cf2ea26bf2404846a26eac30576a5a25e",
  "step3-hossain-2.84-after/test-material/strip/metadata.json": "98257d32556f48550691d0a13201c9a2aa13ae1145ee6d560e9db2593bdab33e",
  "step4-case-4-N48/default/fabric/baseline_technicalFace_baseColor.png": "a778d157d5f63242449440eb42756b33ca57ca40c1cb92300c39d55767c2ecb3",
  "step4-case-4-N48/default/fabric/baseline_technicalFace_opacity.png": "3a2f404cd917e2a273a02d41e2ad9cfc1379ab0e716d959b51bde063b3e6816a",
  "step4-case-4-N48/default/fabric/baseline_technicalFace_normal.png": "d2201bbc3c6481eba5ffd978715659f3e16798a5027cdb906c204bacfc6fe4dd",
  "step4-case-4-N48/default/fabric/baseline_technicalFace_height.png": "e00b5184c2525f2e0be5606c2d69109dd80d30385f128b0f80a906a6db782218",
  "step4-case-4-N48/default/fabric/baseline_technicalFace_ambientOcclusion.png": "65bd7b33e8fb5e32d2967da39aa4b276514935740937333ad3a4c8e241529f41",
  "step4-case-4-N48/default/fabric/baseline_technicalFace_roughness.png": "11f797a99fe7522cef598ffc38cffc46d81cf587eed3772adfdbbaa0a81990e3",
  "step4-case-4-N48/default/fabric/baseline_technicalBack_baseColor.png": "f283db72f993264c1d1388c44f4b29596792ff30bf7c77c962a8aa9b08026553",
  "step4-case-4-N48/default/fabric/baseline_technicalBack_opacity.png": "3c17fb8be14cccbdd08fc98ef936fadce91139a2b787e123106c3460d87e9f12",
  "step4-case-4-N48/default/fabric/baseline_technicalBack_normal.png": "044a9da9987b6d060b750eca3270e026eb73b20f88babbca565575da3306d428",
  "step4-case-4-N48/default/fabric/baseline_technicalBack_height.png": "d463ce07235643f4b6d73ea751eb5eede6905fd84855e4e1575df458f5613fbc",
  "step4-case-4-N48/default/fabric/baseline_technicalBack_ambientOcclusion.png": "eca0735e6a715330863dfba9955c947634d51e05fe10579da124b61f919cd80c",
  "step4-case-4-N48/default/fabric/baseline_technicalBack_roughness.png": "11f797a99fe7522cef598ffc38cffc46d81cf587eed3772adfdbbaa0a81990e3",
  "step4-case-4-N48/default/fabric/metadata.json": "e645668660e6a045a226dca1770ae976d9319bfcddae347de35ccb92bc8160c5",
  "step4-case-4-N48/default/strip/baseline_yarn_baseColor.png": "71225f5f3e004fa8a00adcdd1e0eec62d25633fc9bd045fc92c930bce96fdf37",
  "step4-case-4-N48/default/strip/baseline_yarn_normal.png": "ad3669af2d8ad4ff3abcce2ba77ca9eef3f439b40df392c0b9d04475f25d5703",
  "step4-case-4-N48/default/strip/baseline_yarn_height.png": "29f59e610e2f79d71893e6038e68c5ea16bb27270b21d78e08967a2bd1a9cb1d",
  "step4-case-4-N48/default/strip/baseline_yarn_ambientOcclusion.png": "036c1f3c3125ea76fce35b98b9607d3a9c3145c2c627dd9f2f31de3aeff1635e",
  "step4-case-4-N48/default/strip/baseline_yarn_roughness.png": "daa411b70720a99d3baa86a37989278395ec141606c4816c3e5a98aad15ccbbd",
  "step4-case-4-N48/default/strip/metadata.json": "6d4cdf715fb1fc794c714c3e5a1a66b77cea72ef6d330f9ef9e51193bce8fd30",
  "step4-case-4-N48/test-material/fabric/baseline_technicalFace_baseColor.png": "3cba64208821657a6e696b0b4797ca6debde399f8d1e972de7f8b0969615d226",
  "step4-case-4-N48/test-material/fabric/baseline_technicalFace_opacity.png": "ef944e837bc79dca7329d8f7f1b6573a4050992c4aaf0a20614ce365dd0fb468",
  "step4-case-4-N48/test-material/fabric/baseline_technicalFace_normal.png": "a734438485e22c362dd5c03c52d3bccdd2994dbba54392d7ef3afc82653e4fcb",
  "step4-case-4-N48/test-material/fabric/baseline_technicalFace_height.png": "e00b5184c2525f2e0be5606c2d69109dd80d30385f128b0f80a906a6db782218",
  "step4-case-4-N48/test-material/fabric/baseline_technicalFace_ambientOcclusion.png": "b03ffc2a725c0db3f1857c72034ce23df6f4e18af5932917378cc4e9470af9a1",
  "step4-case-4-N48/test-material/fabric/baseline_technicalFace_roughness.png": "dcfd3ba10a02f62f2af5c7b3e0d6bf0b3b18385a5c649eddc8150f4e87707b91",
  "step4-case-4-N48/test-material/fabric/baseline_technicalFace_metallic.png": "0f2585752f59f6a1875014aaef33c9960992f0d2d999b862df67435d22b04284",
  "step4-case-4-N48/test-material/fabric/baseline_technicalBack_baseColor.png": "81f7380f8b7df7e3b30ffe18dc29b540f80beb77541c7b9c3070aee3813a7e8b",
  "step4-case-4-N48/test-material/fabric/baseline_technicalBack_opacity.png": "b8b5df00a8d872a6b1853b1998a8eba0fb3e57d90e2c168833f3b5c29cf0b7cf",
  "step4-case-4-N48/test-material/fabric/baseline_technicalBack_normal.png": "019e93889d3df41cf56cf3ddb7163ba40601ca9463c8c121e7ecf5437277a2f7",
  "step4-case-4-N48/test-material/fabric/baseline_technicalBack_height.png": "d463ce07235643f4b6d73ea751eb5eede6905fd84855e4e1575df458f5613fbc",
  "step4-case-4-N48/test-material/fabric/baseline_technicalBack_ambientOcclusion.png": "0aa1cd5de98f398ae679a7069aa9009fa910973f813f6799380e62ba2056fecc",
  "step4-case-4-N48/test-material/fabric/baseline_technicalBack_roughness.png": "7eff7a67623420ac6c88da3f9fab9b5d7321a05514440ee9800ddcfe583682d3",
  "step4-case-4-N48/test-material/fabric/baseline_technicalBack_metallic.png": "c334a0a9021cf0c729ea7efc51ce09fcf1592289c1e6d29515153445953fbcc4",
  "step4-case-4-N48/test-material/fabric/metadata.json": "748f9d47d5aaa2c036f9385b917f0fa68a828acd4b1335371121e20149f85e18",
  "step4-case-4-N48/test-material/strip/baseline_yarn_baseColor.png": "2844e1d96f69c63841db1367054cc1403dd240a6441cdd035687e1a60d1a4dfe",
  "step4-case-4-N48/test-material/strip/baseline_yarn_normal.png": "a25f91192c9efd7ef1a4bef9d9588e41260b604a3a321872d156121c31f64795",
  "step4-case-4-N48/test-material/strip/baseline_yarn_height.png": "29f59e610e2f79d71893e6038e68c5ea16bb27270b21d78e08967a2bd1a9cb1d",
  "step4-case-4-N48/test-material/strip/baseline_yarn_ambientOcclusion.png": "2a6da39d7ea57bacdcab6d67e9c21536105bd5e4ccdf0e9ce61f1f88364cad2a",
  "step4-case-4-N48/test-material/strip/baseline_yarn_roughness.png": "314830f21578b5b159d192859c928c482092a3debdbffec89c5ecac7c6b1a26d",
  "step4-case-4-N48/test-material/strip/baseline_yarn_metallic.png": "04712ecb9744091eece0b7f3bd1db76654da5f43385248b0747d6f04646bdf26",
  "step4-case-4-N48/test-material/strip/metadata.json": "c3982f4c69133d9863edaee1497c0916c7d5aa8ed9b286c63f59285c1802f5f7"
};
const PROTOTYPE = {
  reference: { technicalFace: [.978, .007, .690, .150, .131, .029], technicalBack: [.978, .398, .033, .292, .398, .278] },
  loose: { technicalFace: [.710, 0, .467, .197, .192, .144], technicalBack: [.710, .359, .128, .298, .337, .237] },
  'all-k': { technicalFace: [.933, 0, .540, .202, .258, 0], technicalBack: [.933, 0, .012, .469, .519, 0] },
};
const summary = { task: 'FT-2 structure texture', baselineHead: '18f132e3f00fbf1e29a25c04eb449c6e6a48724f',
  generatedAt: fixedGeneratedAt, cases: {}, items: {} };

function checkCenterlines(result, curves, caseName) {
  assert.equal(curves.length, caseName === 'all-k' ? 1 : 16, '(b) yarn count');
  return curves.map((curve, yarnIndex) => {
    const yarn = result.yarns[yarnIndex];
    assert.equal(curve.yarnIndex, yarnIndex, '(b) stable yarn order');
    assert.equal(curve.yarnId, yarn.yarnId, '(b) yarn identity');
    assert.equal(curve.radiusMm, yarn.diameterMm / 2, '(b) per-yarn radius');
    near(distance(curve.D, [result.cell.W, 0, 0]), 0, 1e-12, '(b) periodic displacement');
    assert.deepEqual(curve.diagnostics.periodicLatticeOffset, [1, 0], '(b) lattice offset');
    assert.equal(curve.nodes.length, yarn.points.length, '(b) all geometry nodes retained');
    let nodeErrorMm = 0, maximumSampleSpacingMm = 0;
    for (let i = 0; i < curve.nodes.length; i++) {
      assert.deepEqual(curve.nodes[i], yarn.points[i], '(b) input node retained');
      nodeErrorMm = Math.max(nodeErrorMm, distance(evaluateCenterlineSegment(curve, i, 0), yarn.points[i]));
      const label = yarn.pointLabels[i];
      assert.equal(Boolean(curve.legNodes[i]), label.operation === 'K' && ['legLeft', 'legRight'].includes(label.segment), '(b) exact K-leg mask');
    }
    for (let i = 1; i < curve.points.length; i++) maximumSampleSpacingMm = Math.max(maximumSampleSpacingMm, distance(curve.points[i], curve.points[i - 1]));
    near(nodeErrorMm, 0, 1e-12, '(b) interpolates all nodes');
    assert.ok(maximumSampleSpacingMm <= curve.radiusMm / 12, `(b) sample spacing ${maximumSampleSpacingMm} > ${curve.radiusMm / 12}`);
    return { yarnIndex, yarnId: yarn.yarnId, role: yarn.role, feed: yarn.feed, diameterMm: yarn.diameterMm,
      nodes: curve.nodes.length, samples: curve.points.length, D: curve.D, nodeErrorMm, maximumSampleSpacingMm,
      splineLengthMm: curve.lengthMm, polygonLengthMm: curve.diagnostics.polygonLengthMm,
      splinePolygonRelativeDifference: curve.lengthMm / curve.diagnostics.polygonLengthMm - 1,
      maxSplinePolylineDistanceMm: curve.diagnostics.maxSplinePolylineDistanceMm };
  });
}

function orientation(geometry, curves, caseName, face) {
  const counts = { covered: 0, plating: 0, leg: 0, head: 0, sinker: 0, tuck: 0, other: 0 };
  for (let i = 0; i < geometry.coverage.length; i++) {
    if (!geometry.coverage[i]) { assert.equal(geometry.yarnIndices[i], -1, '(c) empty yarn index'); continue; }
    const yarnIndex = geometry.yarnIndices[i], curve = curves[yarnIndex];
    assert.ok(curve, `(c) valid covered yarn index at pixel ${i}`);
    const nodeIndex = geometry.nodeIndices[i], label = curve.pointLabels[nodeIndex];
    assert.ok(label, `(c) valid nearest local node at pixel ${i}`);
    counts.covered++;
    counts.plating += Number(curve.role === 'plating');
    if (label.operation === 'T') counts.tuck++;
    else if (label.operation === 'K' && ['legLeft', 'legRight'].includes(label.segment)) counts.leg++;
    else if (label.segment === 'head') counts.head++;
    else if (label.segment === 'sinker') counts.sinker++;
    else counts.other++;
  }
  const actual = { coverage: counts.covered / geometry.coverage.length,
    ...Object.fromEntries(['plating', 'leg', 'head', 'sinker', 'tuck', 'other'].map(key => [key, counts[key] / counts.covered])) };
  assert.equal(geometry.diagnostics.legFraction, actual.leg, '(c) geometry reports its highest-yarn K-leg fraction');
  assert.equal(geometry.diagnostics.platingFraction, actual.plating, '(c) geometry reports its highest-yarn plating fraction');
  const keys = ['coverage', 'plating', 'leg', 'head', 'sinker', 'tuck'];
  return { face, faceSign: geometry.faceSign, ...actual, counts,
    prototype: Object.fromEntries(keys.map((key, i) => [key, PROTOTYPE[caseName][face][i]])),
    differenceFromPrototype: Object.fromEntries(keys.map((key, i) => [key, actual[key] - PROTOTYPE[caseName][face][i]])) };
}

function checkOrientation(records, caseName) {
  if (caseName !== 'reference') return;
  const face = records.technicalFace, back = records.technicalBack;
  assert.ok(face.plating <= .02, `(c) technicalFace plating=${face.plating} > .02`);
  assert.ok(face.leg >= .60, `(c) technicalFace leg=${face.leg} < .60`);
  assert.ok(back.plating >= .30, `(c) technicalBack plating=${back.plating} < .30`);
  assert.ok(back.leg <= .10, `(c) technicalBack leg=${back.leg} > .10`);
}

function compareTranslation(original, translated, caseName) {
  const results = {};
  for (const face of faces) {
    const a = original.geometry.faces[face], b = translated.geometry.faces[face];
    const columns = Math.round(a.width / 2), rows = Math.round(a.height / 2);
    const shiftX = (face === 'technicalFace' ? 1 : -1) * columns, shiftY = -rows;
    const maps = original.composed[face].unitMaps, shiftedMaps = translated.composed[face].unitMaps;
    assert.deepEqual(Object.keys(maps), Object.keys(shiftedMaps), '(d) map inventory');
    let maximumHeightDifferenceMm = 0;
    const maximumMapDifferences = Object.fromEntries(Object.keys(maps).map(name => [name, 0]));
    for (let y = 0; y < a.height; y++) for (let x = 0; x < a.width; x++) {
      const i = y * a.width + x, xx = mod(x + shiftX, a.width), yy = mod(y + shiftY, a.height), j = yy * a.width + xx;
      const context = `${caseName}/${face} pixel (${x},${y})->(${xx},${yy}), yarn ${a.yarnIndices[i]}->${b.yarnIndices[j]}`;
      assert.equal(b.coverage[j], a.coverage[i], `(d) first differing coverage: ${context}`);
      assert.equal(b.yarnIndices[j], a.yarnIndices[i], `(d) first differing yarn index: ${context}`);
      if (a.coverage[i]) {
        const difference = Math.abs(b.heights[j] - a.heights[i]);
        assert.ok(difference <= 1e-9, `(d) first differing height: ${context}; difference=${difference} mm`);
        maximumHeightDifferenceMm = Math.max(maximumHeightDifferenceMm, difference);
      }
      for (const [name, map] of Object.entries(maps)) for (let channel = 0; channel < map.channels; channel++) {
        const difference = Math.abs(map.data[i * map.channels + channel] - shiftedMaps[name].data[j * map.channels + channel]);
        assert.ok(difference <= 1, `(d) first differing map: ${context}; ${name}[${channel}] difference=${difference}`);
        maximumMapDifferences[name] = Math.max(maximumMapDifferences[name], difference);
      }
    }
    results[face] = { physicalPixelShift: [columns, rows], imagePixelShift: [shiftX, shiftY],
      translationMm: [columns * a.dx, rows * a.dy], coverageExact: true, yarnIndicesExact: true,
      maximumHeightDifferenceMm, maximumMapDifferences };
  }
  return results;
}

function checkDeterminism(a, b, caseName) {
  assert.deepEqual(Object.keys(a.files).sort(), Object.keys(b.files).sort(), '(e) complete output inventory');
  for (const name of Object.keys(a.files)) assert.deepEqual(a.files[name], b.files[name], `(e) ${caseName}/${name} bytes`);
  const deterministicMetadata = metadata => { const { generatedAt: _time, ...rest } = metadata; return JSON.stringify(rest); };
  assert.equal(deterministicMetadata(a.metadata), deterministicMetadata(b.metadata), '(e) metadata bytes except generatedAt');
  return { pngCount: Object.keys(a.files).length, pngByteIdentical: true, metadataByteIdentical: true };
}

// Comparisons need final pixels, not millions of per-yarn/merged fuzz fragments.
// Explicitly release those references before another full bake in this async test.
function retainComparisonData(output) {
  const snapshot = { files: output.files, metadata: output.metadata,
    geometry: { faces: Object.fromEntries(faces.map(face => {
      const { width, height, dx, dy, coverage, yarnIndices, heights } = output.geometry.faces[face];
      return [face, { width, height, dx, dy, coverage, yarnIndices, heights }];
    })) },
    composed: Object.fromEntries(faces.map(face => [face, { unitMaps: output.composed[face].unitMaps }])) };
  for (const key of Object.keys(output)) delete output[key];
  Object.assign(output, snapshot);
}

async function checkRepeatedBake(reference, options, caseName) {
  const repeated = await bakeStructureTexture(options);
  const result = checkDeterminism(reference, repeated, caseName);
  retainComparisonData(repeated);
  return result;
}

async function checkTranslatedBake(reference, options, caseName) {
  const shifted = await bakeStructureTexture(options);
  const result = compareTranslation(reference, shifted, caseName);
  retainComparisonData(shifted);
  return result;
}

function smallCompositionChecks() {
  const image = value => ({ width: 1, height: 1, channels: 1, data: Uint8Array.of(value) });
  const materials = [normalizeYarnMaterial({ color: '#ff0000' }, { diameterMm: .2, lengthMm: 1, pxPerMm: 20 }),
    normalizeYarnMaterial({ color: '#0000ff', metallic: image(173) }, { diameterMm: .1, lengthMm: 1, pxPerMm: 20 })];
  const geometry = { width: 3, height: 1, coverage: Uint8Array.of(1, 1, 0), heights: Float64Array.of(0, 0, -Infinity),
    yarnIndices: Int16Array.of(0, 1, -1), arcLengths: new Float64Array(3), transverse: new Float64Array(3),
    normals: Float64Array.of(0, 0, 1, 0, 0, 1, 0, 0, 1), tangents: Float64Array.of(1, 0, 0, 1, 0, 0, 1, 0, 0) };
  const output = composeMaps(geometry, materials, Float64Array.of(1, 1, 1));
  assert.deepEqual([...output.maps.baseColor.data], [255, 0, 0, 0, 0, 255, 0, 0, 0], '(g) selects per-pixel material');
  assert.deepEqual([...output.maps.metallic.data], [0, 173, 0], '(g) optional metallic with zero on other yarns');
  const fragment = (z, alpha = .5) => ({ z, alpha, color: [1, 0, 0], normal: [0, 0, 1], roughness: .7, metallic: 0 });
  const candidateLists = [Array.from({ length: 10 }, (_, i) => fragment(i + 1)), [fragment(-1), fragment(20, 0), fragment(11), fragment(11)]];
  const perYarn = candidateLists.map(list => ({ fragments: [list, undefined, undefined], diagnostics: {} }));
  const before = JSON.stringify(perYarn), merged = mergeYarnFuzz(geometry, perYarn);
  assert.equal(JSON.stringify(perYarn), before, '(h) fragment inputs remain unmodified');
  assert.equal(merged.fragments[0].length, 8, '(h) top-eight limit');
  assert.deepEqual(merged.fragments[0].map(value => value.z), [11, 11, 10, 9, 8, 7, 6, 5], '(h) occlusion/alpha removal and descending z');
  return { perPixelMaterial: true, metallicAnyMaterial: true, topEight: true, occlusion: true, alpha: true, inputUnchanged: true };
}

async function saveOutput(caseName, output, extra = {}) {
  if (!outputDirectory) return;
  const directory = path.join(outputDirectory, caseName);
  fs.mkdirSync(directory, { recursive: true });
  for (const [name, bytes] of Object.entries(output.files)) fs.writeFileSync(path.join(directory, name), bytes);
  fs.writeFileSync(path.join(directory, `${caseName}_metadata.json`), JSON.stringify(output.metadata, null, 2) + '\n');
  for (const face of faces) fs.writeFileSync(path.join(directory, `${caseName}_${face}_review2x2.png`),
    await encodePng(createReviewImage(output.composed[face].unitMaps, [2, 2])));
  fs.writeFileSync(path.join(directory, 'timing.json'), JSON.stringify({ ...extra, ...output.timings }, null, 2) + '\n');
}

async function main() {
  console.log('FT-2 (a): checking immutable T1 PNG and metadata baseline.');
  const baseline = await captureT1Baseline({ repositoryRoot, expectedHashes: T1_BASELINE_HASHES,
    outputDirectory: outputDirectory && path.join(outputDirectory, 't1-regression'), onCase: values => report('a-case', values) });
  summary.items.a = { files: Object.keys(baseline.hashes).length, cases: baseline.cases.length, sha256Exact: true };
  report('a', summary.items.a);
  summary.smallCompositionChecks = smallCompositionChecks();
  report('material-and-fuzz-unit', summary.smallCompositionChecks);

  for (const caseName of ['reference', 'loose', 'all-k']) {
    console.log(`FT-2 ${caseName}: building current FT-1c geometry, then baking 400 px/mm.`);
    const loaded = await loadStructureTextureInput({ caseName, kb: .002 });
    const solveStart = performance.now(), result = buildStructureGeometry(loaded.input), geometrySolveMs = performance.now() - solveStart;
    assert.equal(result.report.stopCondition, null, `(j) ${caseName} geometry solver accepted`);
    const observedFaceFuzz = {};
    const options = { result, yarnLibrary: loaded.yarnLibrary, materialsByYarnId: loaded.materialsByYarnId,
      sourceProjectFile: loaded.sourceProjectFile, pxPerMm: 400, repeat: [1, 1], prefix: caseName,
      fuzzSource: 'generated',
      generatorVersion: 'FT-2 validation', generatedAt: fixedGeneratedAt, repositoryRoot,
      onFaceBaked: ({ face, fuzzByYarn, fuzz }) => {
        // Check the actual fragment arrays before the pipeline releases this face.
        assert.equal(fuzzByYarn.length, result.yarns.length, '(h) every yarn inspected');
        result.yarns.forEach((yarn, i) => {
          if (yarn.role === 'plating') assert.ok(fuzzByYarn[i].fragments.every(list => !list?.length), '(h) bare plating has no fragments');
        });
        let maximumFragmentsPerPixel = 0;
        for (const list of fuzz.fragments) maximumFragmentsPerPixel = Math.max(maximumFragmentsPerPixel, list?.length ?? 0);
        assert.ok(maximumFragmentsPerPixel <= 8, '(h) merged fragment limit');
        observedFaceFuzz[face] = { maximumFragmentsPerPixel, platingEmpty: true };
        console.log(`FT-2 ${caseName}/${face}: encoded output and checked raw per-yarn/merged fuzz fragments.`);
      } };
    const output = await bakeStructureTexture(options);
    if (caseName === 'reference') {
      summary.items.l = { reference: checkStructureTextureBaseline(output, caseName) };
      report('l', { caseName, ...summary.items.l.reference });
    }
    await saveOutput(caseName, output, { geometrySolveMs });
    const curves = output.geometry.centerlines;
    const record = summary.cases[caseName] = { geometrySolveMs, centerlines: checkCenterlines(result, curves, caseName),
      orientation: Object.fromEntries(faces.map(face => [face, orientation(output.geometry.faces[face], curves, caseName, face)])),
      timings: output.timings, pngHashes: Object.fromEntries(Object.entries(output.files).map(([name, bytes]) => [name, sha256(bytes)])) };
    report('b', { caseName, yarns: record.centerlines });
    report('c-statistics', { caseName, faces: record.orientation });
    checkOrientation(record.orientation, caseName);
    assert.deepEqual(output.metadata.geometrySource.parameters, result.report.parameters, '(k) geometry parameters retained');
    assert.equal(output.metadata.geometrySource.iterations, result.report.iterations, '(k) actual solver iterations retained');
    assert.equal(output.metadata.geometrySource.stopCondition, null, '(j) successful geometry status in metadata');
    for (const name of ['centerlineMs', 'materialMs', 'fibersMs', ...faces.flatMap(face =>
      ['GeometryMs', 'AoMs', 'FuzzMs', 'ComposeMs', 'EncodeMs'].map(stage => face + stage))]) {
      assert.ok(Number.isFinite(record.timings[name]) && record.timings[name] >= 0, `(k) finite stage timing ${name}`);
    }
    record.dimensions = Object.fromEntries(faces.map(face => {
      const geometry = output.geometry.faces[face];
      assert.equal(geometry.width, Math.round(result.cell.W * 400), '(f) rounded output width');
      assert.equal(geometry.height, Math.round(result.cell.H * 400), '(f) rounded output height');
      near(geometry.dx, result.cell.W / geometry.width, 0, '(f) actual dx');
      near(geometry.dy, result.cell.H / geometry.height, 0, '(f) actual dy');
      assert.equal(output.metadata.texture.dx, geometry.dx, '(f) metadata dx');
      assert.equal(output.metadata.texture.dy, geometry.dy, '(f) metadata dy');
      assert.equal(output.metadata.texture.pixelAspectRelativeError, Math.abs(geometry.dx / geometry.dy - 1), '(f) metadata anisotropy');
      assert.equal(geometry.faceSign, face === 'technicalFace' ? 1 : -1, '(c) structure face sign');
      for (const [name, map] of Object.entries(output.composed[face].maps)) {
        assert.equal(map.width, geometry.width, `(f) ${face}/${name} width`);
        assert.equal(map.height, geometry.height, `(f) ${face}/${name} height`);
        assert.equal(map.bitDepth, name === 'height' ? 16 : 8, `(f) ${face}/${name} bit depth`);
      }
      return [face, { width: geometry.width, height: geometry.height, dx: geometry.dx, dy: geometry.dy,
        pixelAnisotropy: Math.abs(geometry.dx / geometry.dy - 1) }];
    }));
    record.materials = output.materials.map((material, yarnIndex) => {
      const curve = curves[yarnIndex];
      assert.ok(Number.isInteger(material.repeatCount) && material.repeatCount > 0, '(g) positive integer material repeats');
      const relativeError = Math.abs(material.adjustedRepeatLengthMm * material.repeatCount / curve.lengthMm - 1);
      assert.ok(relativeError <= 1e-12, `(g) periodic material error=${relativeError}`);
      assert.equal(output.metadata.yarns[yarnIndex].material.repeatCount, material.repeatCount, '(g) metadata repeat count');
      assert.equal(output.metadata.yarns[yarnIndex].centerlineLengthMm, curve.lengthMm, '(g) metadata centerline length');
      return { yarnIndex, yarnId: curve.yarnId, repeatCount: material.repeatCount, repeatLengthMm: material.repeatLengthMm,
        adjustedRepeatLengthMm: material.adjustedRepeatLengthMm, centerlineLengthMm: curve.lengthMm, relativeError };
    });
    record.fuzz = { yarns: curves.map((curve, yarnIndex) => {
      const fibers = output.fibersByYarn[yarnIndex], perFace = Object.fromEntries(faces.map(face => [face, output.fuzzByYarn[face][yarnIndex].diagnostics]));
      assert.equal(output.fuzzParameters[yarnIndex].seed, 1 + yarnIndex, '(h) per-yarn seed');
      assert.equal(output.metadata.yarns[yarnIndex].fuzz.fiberDiameterMm, .021, '(h) declared appearance fiber diameter');
      assert.equal(output.metadata.yarns[yarnIndex].fuzz.fiberDiameterProvenance.confidence, 'ASSUMPTION', '(h) fiber diameter is not a measurement');
      if (curve.role === 'plating') {
        assert.equal(output.fuzzParameters[yarnIndex].fuzzSource, 'off', '(h) bare plating fuzz disabled');
        assert.equal(fibers.length, 0, '(h) bare plating has zero fibers');
        for (const face of faces) assert.equal(observedFaceFuzz[face]?.platingEmpty, true, '(h) raw plating fragments inspected before release');
      }
      return { yarnIndex, yarnId: curve.yarnId, role: curve.role, fiberCount: fibers.length, faces: perFace };
    }), merged: Object.fromEntries(faces.map(face => {
      const maximumFragmentsPerPixel = observedFaceFuzz[face].maximumFragmentsPerPixel;
      return [face, { maximumFragmentsPerPixel, ...output.fuzz[face].diagnostics }];
    })) };
    record.normals = Object.fromEntries(faces.map(face => [face, { ...assertNormalPng(output.files[`${caseName}_${face}_normal.png`], `(i) ${caseName}/${face}`),
      visibleHemisphere: output.composed[face].diagnostics.visibleHemisphere }]));
    report('f', { caseName, ...record.dimensions }); report('g', { caseName, yarns: record.materials });
    report('h', { caseName, ...record.fuzz }); report('i', { caseName, ...record.normals }); report('k', { caseName, geometrySolveMs, ...record.timings });

    if (caseName === 'reference') {
      retainComparisonData(output);
      console.log('FT-2 reference: repeating all texture stages for determinism.');
      record.determinism = await checkRepeatedBake(output, options, caseName);
      report('e', record.determinism);
      console.log('FT-2 reference: translating input nodes and repeating both-face raster/material/fuzz stages.');
      const grid = output.geometry.faces.technicalFace;
      const translation = [Math.round(grid.width / 2) * grid.dx, Math.round(grid.height / 2) * grid.dy, 0];
      const shiftPoint = point => point.map((value, axis) => value + translation[axis]);
      const shiftedResult = { ...result, yarns: result.yarns.map(yarn => ({ ...yarn,
        points: yarn.points.map(shiftPoint), periodicEndpoint: shiftPoint(yarn.periodicEndpoint) })) };
      record.translation = await checkTranslatedBake(output, { ...options, result: shiftedResult }, caseName);
      report('d', record.translation);
      await assert.rejects(() => bakeStructureTexture({ ...options, result: { ...result, report: { ...result.report, stopCondition: 'TEST_REJECTED_GEOMETRY' } } }), /stop|geometry|reject/i, '(j) failed solver rejected');
      await assert.rejects(() => bakeStructureTexture({ ...options, yarnLibrary: [] }), /yarn|library|missing/i, '(j) missing yarn library record rejected');
      await assert.rejects(() => bakeStructureTexture({ ...options, pxPerMm: .00001 }), /empty|pixel|resolution/i, '(j) empty pixel grid rejected');
      record.inputErrors = { stopCondition: true, missingYarnId: true, emptyPixelGrid: true };
      report('j', record.inputErrors);
    }
    if (caseName === 'all-k') {
      assert.ok(output.metadata.yarns[0].material.solidColorFallback, '(j) absent scan metadata explicitly identifies fallback color');
      record.fallback = output.metadata.yarns[0].material;
      report('j-fallback', record.fallback);
    }
    // No later comparison needs the full-resolution maps; release them before
    // the supplemental SOP-material all-K bake and the default-off checks.
    for (const key of Object.keys(output)) delete output[key];
    if (caseName === 'all-k') {
      const sop = await loadStructureTextureInput({ caseName: 'reference', kb: .002 });
      const mainId = sop.input.project.singleJerseyCamProgram.feeds[0].yarns[0].yarnId;
      const canonical = await bakeStructureTexture({ ...options, materialsByYarnId: {
        'all-k-main': { ...sop.materialsByYarnId[mainId], id: 'all-k-main' } } });
      summary.items.l['all-k'] = checkStructureTextureBaseline(canonical, caseName);
      report('l', { caseName, ...summary.items.l['all-k'] });
      for (const key of Object.keys(canonical)) delete canonical[key];
    }
    // Counts and raw fragments are resolution-independent invariants; this
    // small grid checks every yarn and face without retaining a second 400px bake.
    record.defaultFuzz = await checkDefaultStructureFuzz({ ...options, pxPerMm: 20, fuzzSource: undefined });
    report('m', { caseName, ...record.defaultFuzz });
    if (caseName === 'all-k') {
      record.nullDefaultFuzz = await checkDefaultStructureFuzz({ ...options, pxPerMm: 20,
        fuzzSource: null, fuzzOptions: { fuzzSource: null } });
      report('m-null', { caseName, ...record.nullDefaultFuzz });
    }
    if (outputDirectory) fs.writeFileSync(path.join(outputDirectory, caseName, 'checks.json'), JSON.stringify(record, null, 2) + '\n');
  }
  summary.items.m = { status: 'PASS', everyYarnAndFaceInspected: true };
  for (const item of 'bcdefghijk') summary.items[item] = { status: 'PASS' };
  summary.status = 'PASS';
  if (outputDirectory) fs.writeFileSync(path.join(outputDirectory, 'validation-summary.json'), JSON.stringify(summary, null, 2) + '\n');
  report('all', { groups: Object.keys(summary.cases), t1HashCount: Object.keys(T1_BASELINE_HASHES).length, items: Object.keys(summary.items) });
}

main().catch(error => {
  summary.status = 'FAIL'; summary.error = { message: error.message, stack: error.stack };
  if (outputDirectory) {
    fs.mkdirSync(outputDirectory, { recursive: true });
    fs.writeFileSync(path.join(outputDirectory, 'validation-summary.json'), JSON.stringify(summary, null, 2) + '\n');
  }
  console.error(error); process.exitCode = 1;
});
