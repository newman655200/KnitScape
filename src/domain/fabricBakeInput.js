import { resolveYarnPhysicalProperties } from './yarnPhysicalProperties.js';

// Increment when bake/preview script settings that affect pixels change.
export const FABRIC_BAKE_RECIPE_VERSION = 1;

const SIZE_SOURCES = {
  measured: ['measured', 'Measured density entered by user'],
  processCard: ['processCardDerived', 'Process-card-derived density entered by user; not measured'],
  estimate: ['userEntered', 'User estimate; not measured'],
};

function assignedIds(project) {
  return [...new Set((project.singleJerseyCamProgram?.feeds ?? [])
    .flatMap(feed => (feed?.yarns ?? []).map(yarn => String(yarn.yarnId))))];
}

/** Only assigned yarns contribute; library defaults retain their assumption label. */
export function prepareFabricBakeParameters({ project, size }) {
  const provenance = SIZE_SOURCES[size?.source];
  if (!provenance) throw new RangeError('Unknown fabric bake size source.');
  const sizeRecord = value => ({ value, source: provenance[0], description: provenance[1] });
  const library = new Map((project.yarnLibrary ?? []).map(yarn => [String(yarn.id), yarn]));
  const yarnParameters = Object.create(null), materialColors = Object.create(null), problems = [];
  for (const yarnId of assignedIds(project)) {
    const yarn = library.get(yarnId);
    if (!yarn) {
      problems.push({ yarnId, name: null, missing: ['notInLibrary'] });
      continue;
    }
    const resolved = resolveYarnPhysicalProperties(yarn);
    const missing = [];
    if (resolved.tex.source === 'missing') missing.push('linearDensity');
    if (resolved.fiberDensity.source === 'missing') missing.push('fiberDensity');
    if (missing.length) problems.push({ yarnId, name: yarn.name, missing });
    const parameter = record => ({ value: record.value, source: `yarnLibrary.${record.source}`,
      description: record.source === 'user' ? 'Entered in yarn library; measurement method not recorded'
        : record.source === 'assumedDefault'
          ? `Assumed value for category ${yarn.category} (FT3_1B §3.2); not measured`
          : 'Missing yarn library property; no value assumed' });
    yarnParameters[yarnId] = { tex: parameter(resolved.tex),
      densityGPerCm3: parameter(resolved.fiberDensity), phi0: parameter(resolved.packingFraction) };
    materialColors[yarnId] = yarn.color ?? null;
  }
  return { size: { wpc: sizeRecord(size.wpc), cpc: sizeRecord(size.cpc) },
    yarnParameters, materialColors, problems };
}

// Build the JSON text directly: JSON.stringify(object) reorders integer-like keys.
function canonicalJson(value) {
  if (Array.isArray(value)) return `[${value.map(item => canonicalJson(item) ?? 'null').join(',')}]`;
  if (value && typeof value === 'object') return `{${Object.keys(value).sort()
    .filter(key => value[key] !== undefined).map(key => `${JSON.stringify(key)}:${canonicalJson(value[key])}`).join(',')}}`;
  return JSON.stringify(value);
}

async function sha256(bytes) {
  const digest = await globalThis.crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('');
}

/** Registry references are session-local; signatures use actual asset content. */
export async function computeFabricBakeSignature({ project, registry, size, pxPerMm }) {
  const hashes = new Map();
  const assetHash = ref => {
    if (!hashes.has(ref)) hashes.set(ref, (async () => {
      const blob = await registry.getBlob(ref);
      return sha256(await blob.arrayBuffer());
    })());
    return hashes.get(ref);
  };
  async function pbrRecord(value) {
    if (Array.isArray(value)) return Promise.all(value.map(pbrRecord));
    if (!value || typeof value !== 'object') return value;
    const hasAsset = Object.hasOwn(value, 'assetRef');
    const result = Object.create(null);
    for (const [key, item] of Object.entries(value)) {
      if (key === 'previewDataUrl' || (hasAsset && ['assetRef', 'fileName', 'byteLength'].includes(key))) continue;
      result[key] = await pbrRecord(item);
    }
    if (hasAsset) result.sha256 = await assetHash(value.assetRef);
    return result;
  }
  const library = new Map((project.yarnLibrary ?? []).map(yarn => [String(yarn.id), yarn]));
  const yarns = [];
  for (const id of assignedIds(project).sort()) {
    const yarn = library.get(id);
    if (!yarn) throw new TypeError(`Assigned yarn ${id} is not in the yarn library.`);
    const record = Object.fromEntries(Object.entries(yarn)
      .filter(([key]) => !['name', 'createdAt', 'updatedAt', 'pbr'].includes(key)));
    if (Object.hasOwn(yarn, 'pbr')) record.pbr = await pbrRecord(yarn.pbr);
    yarns.push(record);
  }
  const input = { recipe: FABRIC_BAKE_RECIPE_VERSION, pxPerMm,
    size: { wpc: size.wpc, cpc: size.cpc }, needleArrangement: project.needleArrangement,
    singleJerseyCamProgram: project.singleJerseyCamProgram, yarns };
  return `fb1-${await sha256(new TextEncoder().encode(canonicalJson(input)))}`;
}
