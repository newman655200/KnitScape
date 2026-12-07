import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { readProjectPackage, createProjectPackage } from '../../../src/actions/projectPackage.js';
import { computeFabricBakeSignature } from '../../../src/domain/fabricBakeInput.js';
import { encodePng } from '../../../src/fabricTexture/png.js';

// Synthetic preview pixels exercise software persistence only; no Blender or measured material values.
export async function prepareProjects(directory, root) {
  await mkdir(directory, { recursive: true });
  const loaded = await readProjectPackage(new Blob([await readFile(join(root, 'public/current-SOP.knitscape'))]));
  try {
    const { project, registry } = loaded;
    const save = async (name, value) => writeFile(join(directory, name + '.knitscape'),
      new Uint8Array(await (await createProjectPackage(value, registry)).arrayBuffer()));
    await save('SOP', project);
    const png = new Blob([await encodePng({ width: 8, height: 8, channels: 4, data: new Uint8Array(256).fill(210) })], { type: 'image/png' });
    const cell = { wpc: 22.6, cpc: 44.5, source: 'processCard' }, pxPerMm = 200;
    // Values above are explicit fixture inputs for signature equality, not physical measurement claims.
    project.fabricTextureBake = { signature: await computeFabricBakeSignature({ project, registry, size: cell, pxPerMm }),
      cell, pxPerMm, generatedAt: '2026-12-05T01:02:03.000Z', generator: { name: 'synthetic-ui-fixture' },
      faces: { technicalFace: {}, technicalBack: {} }, geometrySummary: {},
      assets: { preview_technicalFace: { assetRef: registry.register(png), mimeType: 'image/png', byteLength: png.size } } };
    await save('Current preview', project);
    const changed = structuredClone(project);
    const id = changed.singleJerseyCamProgram.feeds[0].yarns[0].yarnId;
    changed.yarnLibrary.find(yarn => yarn.id === id).color = '#010203';
    await save('Stale preview', changed);
    await writeFile(join(directory, 'Unreadable.knitscape'), 'not a project package');
    return { sop: 'SOP', current: 'Current preview', stale: 'Stale preview', unreadable: 'Unreadable' };
  } finally { loaded.registry.clear(); }
}
