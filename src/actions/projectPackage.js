import { normalizeYarnId } from "../domain/yarnIdentity.js";
import { normalizeYarnLengthFields } from "../domain/yarnLengthInput.js";
import { normalizeKnittabilitySettings } from "../domain/knittabilitySettings.js";
import { YARN_PBR_MAP_KEYS } from "../yarnTexture/yarnScanTexture.js";
import { YarnAssetRegistry, yarnAssetRegistry } from "../yarnTexture/yarnAssetRegistry.js";
import { MAX_PACKAGE_ENTRIES as MAX_PROJECT_ENTRIES, MAX_PACKAGE_BYTES as MAX_PROJECT_BYTES,
  MAX_MAP_BYTES, MAX_MANIFEST_BYTES, openPackageReader, collectPackageFiles,
  registerPackageAsset, mapAssets, migrateYarnLibraryAssets } from "./packageCommon.js";

export { migrateYarnLibraryAssets } from "./packageCommon.js";

const PROJECT_FIELDS = ["width", "height", "repeats", "yarnPalette", "yarnSequence",
  "yarnPlies", "yarnLibrary", "singleJerseyCamProgram", "needleArrangement",
  "needleArrangementInputs", "machineGauge"];
const OPTIONAL_PROJECT_FIELDS = ["knittabilitySettings"];
const RELAXED_LENGTH_CAPABILITY = "relaxed-yarn-length-with-draft-v1";
const FABRIC_BAKE_CAPABILITY = "fabric-texture-bake-v1";
const KNOWN_CAPABILITIES = [RELAXED_LENGTH_CAPABILITY, FABRIC_BAKE_CAPABILITY];
const FABRIC_FACES = ["technicalFace", "technicalBack"];
const FABRIC_MAPS = ["baseColor", "normal", "normalDirectX", "height", "roughness",
  "ambientOcclusion", "opacity", "metallic"];
const FABRIC_ASSET_KEYS = new Set(FABRIC_FACES.flatMap(face =>
  [...FABRIC_MAPS.map(map => `${face}_${map}`), `preview_${face}`]));
const MAX_BAKE_METADATA_BYTES = 256 * 1024;

function newerVersionError(message) {
  return Object.assign(new TypeError(message), { code: "PROJECT_NEEDS_NEWER_VERSION" });
}

function isPlainObject(value) {
  return value !== null && typeof value === "object" &&
    [Object.prototype, null].includes(Object.getPrototypeOf(value));
}

function jsonMetadataBytes(value) {
  if (!isPlainObject(value)) throw new TypeError("Invalid fabric bake metadata object.");
  const text = JSON.stringify(value, (key, item) => {
    if (item === undefined || typeof item === "function" || typeof item === "symbol" ||
      typeof item === "bigint" || (typeof item === "number" && !Number.isFinite(item))) {
      throw new TypeError("Invalid fabric bake JSON metadata.");
    }
    return item;
  });
  return new TextEncoder().encode(text).byteLength;
}

function validateFabricTextureBake(bake) {
  if (!isPlainObject(bake) || typeof bake.signature !== "string" || !bake.signature.trim() ||
    bake.signature.length > 256 || !isPlainObject(bake.cell) ||
    ![bake.cell.wpc, bake.cell.cpc, bake.pxPerMm].every(value => Number.isFinite(value) && value > 0) ||
    !["measured", "processCard", "estimate"].includes(bake.cell.source) ||
    (Object.hasOwn(bake.cell, "greige") && (!isPlainObject(bake.cell.greige) ||
      !Number.isInteger(bake.cell.greige.needleCount) || bake.cell.greige.needleCount <= 0 ||
      ![bake.cell.greige.widthIn, bake.cell.greige.yardWeightG, bake.cell.greige.gsm]
        .every(value => Number.isFinite(value) && value > 0))) ||
    (Object.hasOwn(bake.cell, "sizing") && (bake.cell.sizing !== "yarnLength" ||
      !isPlainObject(bake.cell.derived) ||
      ![bake.cell.derived.wpc, bake.cell.derived.cpc].every(value => Number.isFinite(value) && value > 0))) ||
    typeof bake.generatedAt !== "string" || !Number.isFinite(Date.parse(bake.generatedAt)) ||
    !isPlainObject(bake.faces) || Object.entries(bake.faces).some(([face, data]) =>
      !FABRIC_FACES.includes(face) || !isPlainObject(data))) {
    throw new TypeError("Invalid fabric bake metadata.");
  }
  if (Object.hasOwn(bake, "appearance")) {
    const { appearance } = bake;
    if (!isPlainObject(appearance) || !Object.keys(appearance).length ||
      !Object.entries(appearance).every(([key, value]) => {
        if (key === "coreWidth") return [1.15, 1.25, 1.35].includes(value);
        if (key === "fabricColor") return typeof value === "string" && /^#[0-9a-f]{6}$/.test(value);
        return (key === "hairBand" || key === "tint") && value === true;
      })) {
      throw new TypeError("Invalid fabric bake appearance.");
    }
  }
  if ([bake.generator, bake.faces, bake.geometrySummary].reduce((size, value) =>
    size + jsonMetadataBytes(value), 0) > MAX_BAKE_METADATA_BYTES) {
    throw new RangeError("Fabric bake metadata is too large.");
  }
  if (!isPlainObject(bake.assets) || !Object.keys(bake.assets).length) {
    throw new TypeError("Invalid fabric bake assets.");
  }
  for (const [key, map] of Object.entries(bake.assets)) {
    if (!FABRIC_ASSET_KEYS.has(key) || !isPlainObject(map) ||
      typeof map.assetRef !== "string" || !map.assetRef || map.mimeType !== "image/png") {
      throw new TypeError("Invalid fabric bake asset reference or type.");
    }
    if (!Number.isSafeInteger(map.byteLength) || map.byteLength <= 0 || map.byteLength > MAX_MAP_BYTES) {
      throw new RangeError("Invalid fabric bake asset size.");
    }
  }
}

function mapBakeAssets(bake, transform) {
  validateFabricTextureBake(bake);
  return { ...bake, assets: Object.fromEntries(Object.entries(bake.assets).map(([key, map]) =>
    [key, transform(map, `fabricTexture/${key}.png`)])) };
}

function projectYarns(project) {
  return (project.singleJerseyCamProgram?.feeds ?? []).flatMap(feed => feed?.yarns ?? []);
}

export function assertProjectCompatibility(project, {
  packageRequired = false, allowBake = false, hasBakeAssets = false,
} = {}) {
  if (!project || typeof project !== "object" || Array.isArray(project)) {
    throw new TypeError("Invalid project JSON.");
  }
  if (packageRequired || Object.hasOwn(project, "format") || Object.hasOwn(project, "version")) {
    if (project.format !== "knitscape" || ![2, 3].includes(project.version)) {
      if (Number.isInteger(project.version) && project.version > 3) {
        throw newerVersionError("Unsupported project format or version.");
      }
      throw new TypeError("Unsupported project format or version.");
    }
  }
  const capabilities = project.requiredCapabilities ?? [];
  if (Object.hasOwn(project, "requiredCapabilities") && !Array.isArray(project.requiredCapabilities)) {
    throw new TypeError("Unsupported project capability.");
  }
  if (capabilities.some(capability => !KNOWN_CAPABILITIES.includes(capability))) {
    throw newerVersionError("Unsupported project capability.");
  }
  if (new Set(capabilities).size !== capabilities.length ||
    (project.version === 3 ? capabilities.length === 0 : capabilities.length !== 0)) {
    throw new TypeError("Invalid project version or capabilities.");
  }
  const yarns = projectYarns(project);
  const needsRelaxedLength = yarns.some(yarn => yarn?.lengthInputMode === "relaxedWithDraft");
  if (needsRelaxedLength &&
    (project.version !== 3 || !capabilities.includes(RELAXED_LENGTH_CAPABILITY))) {
    throw new TypeError("Project requires version 3 and the relaxed yarn length capability.");
  }
  const hasBake = Object.hasOwn(project, "fabricTextureBake");
  const declaresBake = capabilities.includes(FABRIC_BAKE_CAPABILITY);
  if ((hasBake || hasBakeAssets) && (project.version !== 3 || !declaresBake)) {
    throw new TypeError("Project requires version 3 and the fabric bake capability.");
  }
  if ((hasBake || declaresBake) && !allowBake) {
    throw new TypeError("Fabric bake results require a .knitscape package.");
  }
  if (declaresBake) validateFabricTextureBake(project.fabricTextureBake);
  yarns.forEach(normalizeYarnLengthFields);
}

export function prepareProjectForSave(project) {
  // Use the same fact whitelist for JSON and direct package callers.
  const captured = structuredClone(Object.fromEntries([...PROJECT_FIELDS, ...OPTIONAL_PROJECT_FIELDS]
    .filter(key => Object.hasOwn(project, key)).map(key => [key, project[key]])));
  captured.knittabilitySettings = normalizeKnittabilitySettings(project.knittabilitySettings);
  const cam = captured.singleJerseyCamProgram;
  if (cam) captured.singleJerseyCamProgram = {
    tracks: cam.tracks,
    ...(cam.feeds ? { feeds: cam.feeds.map(feed => ({ yarns: feed.yarns.map(yarn => ({
      yarnId: normalizeYarnId(yarn.yarnId), ...normalizeYarnLengthFields(yarn),
      tensionCN: yarn.tensionCN, placement: yarn.placement,
    })) })) } : {}),
  };
  const capabilities = [];
  if (projectYarns(captured).some(yarn => yarn.lengthInputMode === "relaxedWithDraft")) {
    capabilities.push(RELAXED_LENGTH_CAPABILITY);
  }
  if (project.fabricTextureBake != null) {
    validateFabricTextureBake(project.fabricTextureBake);
    captured.fabricTextureBake = structuredClone(project.fabricTextureBake);
    capabilities.push(FABRIC_BAKE_CAPABILITY);
  }
  if (capabilities.length) {
    Object.assign(captured, { format: "knitscape", version: 3,
      requiredCapabilities: capabilities });
  }
  return captured;
}

function assetPath(id, slot) {
  const segment = encodeURIComponent(String(id)).replace(/\./g, "%2E");
  return `assets/yarn/${segment}/${slot}`;
}

function validateProjectFields(project) {
  for (const key of PROJECT_FIELDS) {
    if (!Object.hasOwn(project, key)) throw new TypeError(`Project is missing ${key}.`);
  }
}

export async function createProjectPackage(project, registry = yarnAssetRegistry) {
  const snapshot = registry.fork();
  let writer;
  try {
    const captured = prepareProjectForSave(project);
    validateProjectFields(captured);
    const pending = [];
    captured.yarnLibrary = mapAssets(migrateYarnLibraryAssets(captured.yarnLibrary, snapshot),
      (map, id, slot) => {
        if (map.byteLength > MAX_MAP_BYTES) throw new RangeError("Invalid PBR image size.");
        const path = assetPath(id, slot);
        pending.push({ path, map });
        return { ...map, assetRef: path };
      });
    if (captured.fabricTextureBake) captured.fabricTextureBake = mapBakeAssets(captured.fabricTextureBake,
      (map, path) => {
        if (!snapshot.has(map.assetRef)) throw new Error("Fabric bake asset is missing.");
        pending.push({ path, map });
        return { ...map, assetRef: path };
      });
    if (pending.length + 1 > MAX_PROJECT_ENTRIES) throw new RangeError("Too many project assets.");
    const manifest = JSON.stringify({ ...captured, format: "knitscape", version: captured.version ?? 2 });
    const manifestBlob = new Blob([manifest], { type: "application/json" });
    if (manifestBlob.size > MAX_MANIFEST_BYTES ||
      pending.reduce((size, item) => size + item.map.byteLength, manifestBlob.size) > MAX_PROJECT_BYTES) {
      throw new RangeError("Project package is too large.");
    }
    const { ZipWriter, BlobWriter, BlobReader } = await import("@zip.js/zip.js");
    // PNG/JPEG/WebP are already compressed; STORE avoids extra copies and work.
    writer = new ZipWriter(new BlobWriter("application/zip"), { level: 0, useWebWorkers: false });
    await writer.add("project.json", new BlobReader(manifestBlob));
    for (const { path, map } of pending) {
      const blob = await snapshot.getBlob(map.assetRef);
      if (blob.size !== map.byteLength) throw new Error("Yarn PBR asset size mismatch.");
      if (path.startsWith("fabricTexture/") && blob.type !== "image/png") {
        throw new TypeError("Invalid fabric bake asset type.");
      }
      await writer.add(path, new BlobReader(blob));
    }
    const output = await writer.close();
    writer = null;
    if (output.size > MAX_PROJECT_BYTES) throw new RangeError("Project package is too large.");
    return output;
  } catch (error) {
    if (writer) await writer.close().catch(() => {});
    throw error;
  } finally {
    snapshot.clear();
  }
}

export async function readProjectPackage(blob) {
  const { reader, BlobWriter, TextWriter } = await openPackageReader(blob, "project");
  const registry = new YarnAssetRegistry();
  try {
    const entries = await reader.getEntries();
    const files = collectPackageFiles(entries, "project.json", "project");
    const mapPath = new RegExp(`^assets/yarn/[^/]+/(${YARN_PBR_MAP_KEYS.join("|")})(\\.original)?$`);
    const manifest = files.get("project.json");
    if (!manifest) throw new TypeError("Project is missing project.json.");
    const project = JSON.parse(await manifest.getData(new TextWriter(), { checkSignature: true }));
    assertProjectCompatibility(project, { packageRequired: true, allowBake: true,
      hasBakeAssets: entries.some(entry => entry.filename.startsWith("fabricTexture/")) });
    const bakePaths = new Set(Object.keys(project.fabricTextureBake?.assets ?? {})
      .map(key => `fabricTexture/${key}.png`));
    for (const entry of entries) {
      if (entry.filename.startsWith("fabricTexture/")) {
        if (entry.directory || !bakePaths.has(entry.filename)) throw new TypeError("Invalid project asset entry.");
      } else if (!entry.directory && entry.filename !== "project.json" && !mapPath.test(entry.filename)) {
        throw new TypeError("Invalid project asset entry.");
      }
    }
    validateProjectFields(project);
    if (Object.hasOwn(project, "knittabilitySettings")) {
      project.knittabilitySettings = normalizeKnittabilitySettings(project.knittabilitySettings);
    }
    project.yarnLibrary = mapAssets(project.yarnLibrary, (map, id, slot) =>
      registerPackageAsset(map, assetPath(id, slot), files, registry, BlobWriter, "project"));
    if (project.fabricTextureBake) project.fabricTextureBake = mapBakeAssets(project.fabricTextureBake,
      (map, path) => registerPackageAsset(map, path, files, registry, BlobWriter, "project"));
    for (const yarn of projectYarns(project)) yarn.yarnId = normalizeYarnId(yarn.yarnId);
    return { project, registry };
  } catch (error) {
    registry.clear();
    throw error;
  } finally {
    // zip.js entries retain their Blob reader and remain readable after close().
    await reader.close();
  }
}
