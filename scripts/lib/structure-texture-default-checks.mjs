import assert from 'node:assert/strict';
import { bakeStructureTexture } from '../../src/fabricTexture/structureTexturePipeline.js';

/** Inspect raw fragments while they exist, before the pipeline releases each face. */
export async function checkDefaultStructureFuzz(options) {
  const observedFaces = [];
  const output = await bakeStructureTexture({ ...options, onFaceBaked: ({ face, fuzzByYarn, fuzz }) => {
    assert.equal(fuzzByYarn.length, options.result.yarns.length, '(m) every default yarn inspected');
    for (const value of [...fuzzByYarn, fuzz]) {
      assert.equal(value.fragments.length, Math.round(options.result.cell.W * options.pxPerMm) *
        Math.round(options.result.cell.H * options.pxPerMm), '(m) complete raw fragment grid');
      assert.ok(value.fragments.every(list => !list?.length), '(m) default raw fragments empty');
      assert.equal(value.diagnostics.fiberCount, 0, '(m) default face has zero fibers');
      assert.equal(value.diagnostics.fuzzPixelCount, 0, '(m) default face has zero fuzz pixels');
    }
    observedFaces.push(face);
  } });
  assert.deepEqual(observedFaces, ['technicalFace', 'technicalBack'], '(m) inspected both faces before release');
  output.fibersByYarn.forEach((fibers, i) => {
    assert.equal(fibers.length, 0, '(m) every default yarn has zero fibers');
    assert.equal(output.fuzzParameters[i].fuzzSource, 'off', '(m) every default yarn disables fuzz');
    assert.equal(output.metadata.yarns[i].fuzz.fuzzSource, 'off', '(m) metadata records default off');
    if (options.result.yarns[i].role === 'main') {
      assert.equal(output.metadata.yarns[i].fuzz.defaultReason, '锦纶长丝，用户决定（2026-12-02）', '(m) default main-yarn reason');
    }
  });
  return { yarns: output.fibersByYarn.length, faces: observedFaces, fiberCount: 0, fragmentsEmpty: true,
    defaultReason: '锦纶长丝，用户决定（2026-12-02）' };
}
