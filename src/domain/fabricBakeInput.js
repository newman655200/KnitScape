import { resolveYarnPhysicalProperties } from './yarnPhysicalProperties.js';
import { resolveYarnLengthInput } from './yarnLengthInput.js';
import { canonicalJson } from './canonicalJson.js';

// Increment when bake/preview script settings that affect pixels change.
export const FABRIC_BAKE_RECIPE_VERSION = 1;

// 暂定，依据 SOP 参考值（主纱 N6/W(6040) 由质量比推得约 8 tex；
// 添纱 20D 裸氨纶 2.22 tex；密度同 FT-1 参考）；未经实测。
// tex 单位 tex，fiberDensity 单位 g/cm³；仅用于出图假设，不代表成品实测物性。
// packingFraction 无量纲，按 §11.9 沿用 FT-3-1d 主纱/实心添纱参考，未经实测。
export const ROLE_DEFAULTS = Object.freeze({
  main: Object.freeze({ tex: 8, fiberDensity: 1.2, packingFraction: 0.5 }),
  companion: Object.freeze({ tex: 2.22, fiberDensity: 1.21, packingFraction: 1 }),
});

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
  const mainIds = new Set((project.singleJerseyCamProgram?.feeds ?? [])
    .filter(feed => feed?.yarns?.length).map(feed => String(feed.yarns[0].yarnId)));
  const yarnParameters = Object.create(null), materialColors = Object.create(null), problems = [];
  for (const yarnId of assignedIds(project)) {
    const yarn = library.get(yarnId);
    if (!yarn) {
      problems.push({ yarnId, name: null, missing: ['notInLibrary'] });
      continue;
    }
    const resolved = resolveYarnPhysicalProperties(yarn);
    const role = mainIds.has(yarnId) ? 'main' : 'companion';
    for (const key of ['tex', 'fiberDensity']) {
      if (resolved[key].source === 'missing') resolved[key] = { value: ROLE_DEFAULTS[role][key], source: 'roleDefault' };
    }
    if (resolved.tex.source === 'roleDefault' && resolved.packingFraction.source !== 'user') {
      resolved.packingFraction = { value: ROLE_DEFAULTS[role].packingFraction, source: 'roleDefault' };
    }
    const parameter = record => ({ value: record.value, source: `yarnLibrary.${record.source}`,
      description: record.source === 'user' ? 'Entered in yarn library; measurement method not recorded'
        : record.source === 'assumedDefault'
          ? `Assumed value for category ${yarn.category} (FT3_1B §3.2); not measured`
          : `Assumed ${role} yarn default (FT3_2B §11.2); not measured` });
    yarnParameters[yarnId] = { tex: parameter(resolved.tex),
      densityGPerCm3: parameter(resolved.fiberDensity), phi0: parameter(resolved.packingFraction) };
    materialColors[yarnId] = yarn.color ?? null;
  }
  return { size: { wpc: sizeRecord(size.wpc), cpc: sizeRecord(size.cpc) },
    yarnParameters, materialColors, problems };
}

/**
 * Process-card estimate for open-width greige fabric (FT-3-3 §1.2).
 * Width in inches, weight in g/yard. Use relaxed length for mass, before
 * draft. Tex may be a role assumption from prepareFabricBakeParameters.
 * Missing feed indices are zero-based. Partial form inputs yield nulls.
 */
export function computeGreigeDensity({ project, needleCount, widthIn, yardWeightG }) {
  const widthCm = widthIn * 2.54;
  const wpc = widthCm > 0 && needleCount > 0 ? needleCount / widthCm : null;
  const gsm = widthCm > 0 && yardWeightG > 0 ? yardWeightG / (0.9144 * widthCm / 100) : null;
  const { yarnParameters } = prepareFabricBakeParameters({ project, size: { source: 'processCard' } });
  const cam = project.singleJerseyCamProgram;
  const feeds = cam?.feeds ?? [];
  const feedCount = cam?.tracks?.[0]?.length ?? feeds.length;
  const missing = [], masses = new Map();
  let total = 0;
  for (let feed = 0; feed < feedCount; feed++) {
    const yarns = feeds[feed]?.yarns ?? [];
    if (!yarns.length) missing.push({ feed, yarnId: null });
    for (const yarn of yarns) {
      const yarnId = String(yarn.yarnId);
      const tex = yarnParameters[yarnId]?.tex.value;
      const input = resolveYarnLengthInput(yarn);
      const length = input.relaxedLengthCmPer100Needles ?? input.directTargetLengthCmPer100Needles;
      if (!(length > 0 && tex > 0)) {
        missing.push({ feed, yarnId });
        continue;
      }
      // cm/100 needles → m/needle, tex → g/m.
      const grams = length * 1e-4 * tex / 1000;
      masses.set(yarnId, (masses.get(yarnId) ?? 0) + grams);
      total += grams;
    }
  }
  if (missing.length || !total) return { wpc, cpc: null, gsm, massShare: null, missing };
  const cpc = wpc && gsm ? gsm / (total / feedCount * wpc * 1e4) : null;
  const massShare = Object.fromEntries(Array.from(masses, ([id, grams]) => [id, grams / total]));
  return { wpc, cpc, gsm, massShare, missing };
}

async function sha256(bytes) {
  const digest = await globalThis.crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('');
}

/** Registry references are session-local; signatures use actual asset content.
 * Saved-project checks use the bake's settings. Live controls pass {} for all off. */
export async function computeFabricBakeSignature({ project, registry, size, pxPerMm,
  appearance = project.fabricTextureBake?.appearance }) {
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
  if (size.sizing === 'yarnLength') input.sizing = 'yarnLength';
  if (size.greige) {
    const { needleCount, widthIn, yardWeightG } = size.greige;
    input.greige = { needleCount, widthIn, yardWeightG };
  }
  if (appearance?.coreWidth || appearance?.hairBand || appearance?.fabricColor || appearance?.tint) {
    input.appearance = {
      ...(appearance.coreWidth && { coreWidth: appearance.coreWidth }),
      ...(appearance.hairBand && { hairBand: true }),
      ...(appearance.fabricColor && { fabricColor: appearance.fabricColor.toLowerCase() }),
      // Only FT-3-4 saved results can still carry the per-yarn tint flag.
      ...(appearance.tint && { tint: true }),
    };
  }
  return `fb1-${await sha256(new TextEncoder().encode(canonicalJson(input)))}`;
}
