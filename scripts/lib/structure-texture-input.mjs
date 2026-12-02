import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { ZipReader, Uint8ArrayReader, Uint8ArrayWriter, TextWriter } from '@zip.js/zip.js';
import { decodePng } from './fabric-texture-png.mjs';
import { findTextureVRange } from './fabric-texture-material-input.mjs';
import { allKGeometryInput, referenceGeometrySize, sopGeometryParameters } from './fabric-geometry-review.mjs';

const MAPS = ['baseColor', 'normal', 'roughness', 'ambientOcclusion', 'metallic'];
const DEFAULT_PROJECT = new URL('../../public/current-SOP.knitscape', import.meta.url);

/** Read project-owned PNG bytes by their ZIP asset references. */
export async function readStructureTextureProject(file = DEFAULT_PROJECT) {
  const zip = new ZipReader(new Uint8ArrayReader(await readFile(file)), { useWebWorkers: false });
  try {
    const entries = new Map((await zip.getEntries()).map(entry => [entry.filename, entry]));
    const projectEntry = entries.get('project.json');
    if (!projectEntry) throw new Error('Project package is missing project.json.');
    const project = JSON.parse(await projectEntry.getData(new TextWriter()));
    if (!Array.isArray(project.yarnLibrary)) throw new TypeError('Project requires yarnLibrary.');
    const materialsByYarnId = Object.create(null);
    for (const yarn of project.yarnLibrary) {
      const pbr = yarn.pbr ?? {};
      const material = { id: yarn.id, name: yarn.name, color: '#C08A5A',
        normalGreen: pbr.normalGreen ?? '+Y', physicalRepeatLengthMm: pbr.physicalRepeatLengthMm,
        fuzzBand: pbr.fuzzBand ?? 'fullScan', fuzzStrength: pbr.fuzzStrength, files: {} };
      for (const map of MAPS) {
        const record = pbr[map];
        if (!record) continue;
        const entry = entries.get(record.assetRef);
        if (!entry) throw new Error(`Missing yarn ${yarn.id} asset ${record.assetRef}.`);
        const decoded = decodePng(await entry.getData(new Uint8ArrayWriter()));
        if (decoded.bitDepth !== 8) throw new RangeError(`Yarn ${yarn.id} ${map} requires an 8-bit PNG.`);
        material[map] = decoded;
        material.files[map] = record.assetRef;
      }
      if ([2, 4].includes(material.baseColor?.channels)) material.vRange = await findTextureVRange(material.baseColor);
      materialsByYarnId[yarn.id] = material;
    }
    return { project, yarnLibrary: project.yarnLibrary, materialsByYarnId };
  } finally {
    await zip.close();
  }
}

/** Shared CLI/validator fixture preparation. Geometry is calculated by the caller. */
export async function loadStructureTextureInput({ caseName = 'reference', kb = 0.002, projectFile = DEFAULT_PROJECT } = {}) {
  if (!['reference', 'loose', 'all-k'].includes(caseName)) throw new RangeError(`Unknown case ${caseName}.`);
  if (![0.002, 0.0002].includes(kb)) throw new RangeError('kb must be 0.002 or 0.0002.');
  if (caseName === 'all-k') {
    return { input: { ...allKGeometryInput(), options: { kb } },
      yarnLibrary: [{ id: 'all-k-main', name: '全成圈检查纱', pbr: {} }],
      materialsByYarnId: { 'all-k-main': { id: 'all-k-main', name: '全成圈检查纱', color: '#C08A5A' } }, sourceProjectFile: null };
  }
  const loaded = await readStructureTextureProject(projectFile);
  return { input: { project: loaded.project, size: referenceGeometrySize(caseName === 'loose'),
    yarnParameters: sopGeometryParameters(loaded.project), options: { kb } },
    yarnLibrary: loaded.yarnLibrary, materialsByYarnId: loaded.materialsByYarnId,
    sourceProjectFile: projectFile instanceof URL ? fileURLToPath(projectFile) : String(projectFile) };
}
