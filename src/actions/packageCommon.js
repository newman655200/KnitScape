import { normalizeYarnLibrary } from "../domain/yarnLibrary.js";
import { YARN_PBR_MAP_KEYS } from "../yarnTexture/yarnScanTexture.js";

export const MAX_PACKAGE_ENTRIES = 20000;
export const MAX_PACKAGE_BYTES = 2 * 1024 ** 3;
export const MAX_MAP_BYTES = 256 * 1024 ** 2;
export const MAX_MANIFEST_BYTES = 16 * 1024 ** 2;

export async function openPackageReader(blob, label) {
  if (!(blob instanceof Blob) || blob.size > MAX_PACKAGE_BYTES) {
    throw new TypeError(`Invalid ${label} package size.`);
  }
  const { ZipReader, BlobReader, BlobWriter, TextWriter } = await import("@zip.js/zip.js");
  const reader = new ZipReader(new BlobReader(blob), {
    strictness: "strict", checkSignature: true, useWebWorkers: false,
  });
  return { reader, BlobWriter, TextWriter };
}

export function collectPackageFiles(entries, manifestName, label, { checkDirectories = false } = {}) {
  if (entries.length > MAX_PACKAGE_ENTRIES) throw new RangeError(`Too many ${label} assets.`);
  const files = new Map();
  const names = new Set();
  let totalSize = 0;
  for (const entry of entries) {
    // Project packages historically ignore directory entries. Single-yarn
    // packages also reject duplicate or encrypted directories.
    if (entry.directory && !checkDirectories) continue;
    if (entry.encrypted || names.has(entry.filename)) {
      throw new TypeError(`Invalid ${label} asset entry.`);
    }
    names.add(entry.filename);
    if (entry.directory) {
      if (entry.uncompressedSize !== 0) throw new RangeError(`Invalid ${label} asset size.`);
      continue;
    }
    totalSize += entry.uncompressedSize;
    if (!Number.isSafeInteger(entry.uncompressedSize) || entry.uncompressedSize <= 0 ||
      entry.uncompressedSize > (entry.filename === manifestName ? MAX_MANIFEST_BYTES : MAX_MAP_BYTES) ||
      totalSize > MAX_PACKAGE_BYTES) throw new RangeError(`Invalid ${label} asset size.`);
    files.set(entry.filename, entry);
  }
  return files;
}

export function registerPackageAsset(map, path, files, registry, BlobWriter, label) {
  const title = label[0].toUpperCase() + label.slice(1);
  if (!map.assetRef || map.assetRef !== path) {
    throw new TypeError(`Invalid ${label} asset reference.`);
  }
  const entry = files.get(map.assetRef);
  if (!entry) throw new TypeError(`${title} asset is missing.`);
  if (entry.uncompressedSize !== map.byteLength) throw new TypeError(`${title} asset size mismatch.`);
  return { ...map, assetRef: registry.register(async () => {
    const data = await entry.getData(new BlobWriter(map.mimeType), {
      checkSignature: true, useWebWorkers: false,
    });
    if (data.size !== map.byteLength) throw new TypeError(`${title} asset size mismatch.`);
    return data;
  }) };
}

export function mapAssets(library, transform) {
  return normalizeYarnLibrary(library).map(asset => {
    if (!asset.pbr) return asset;
    const pbr = { ...asset.pbr };
    for (const slot of YARN_PBR_MAP_KEYS) {
      if (!pbr[slot]) continue;
      const { original, ...map } = pbr[slot];
      pbr[slot] = { ...transform(map, asset.id, slot),
        ...(original ? { original: transform(original, asset.id, slot + ".original") } : {}) };
    }
    return { ...asset, pbr };
  });
}

function embeddedImageBlob(dataUrl) {
  const match = /^data:(image\/(?:png|jpeg|webp));base64,([\s\S]+)$/i.exec(dataUrl);
  if (!match) throw new TypeError("Invalid legacy PBR image.");
  const binary = atob(match[2].replace(/\s/g, ""));
  const blob = new Blob([Uint8Array.from(binary, character => character.charCodeAt(0))],
    { type: match[1].toLowerCase() });
  if (!blob.size || blob.size > MAX_MAP_BYTES) throw new RangeError("Invalid PBR image size.");
  return blob;
}

function registerBlob(blob, registry) {
  return { assetRef: registry.register(blob), mimeType: blob.type, byteLength: blob.size };
}

export function migrateYarnLibraryAssets(library, registry) {
  return mapAssets(library, map => {
    if (map.assetRef) {
      if (!registry.has(map.assetRef)) throw new Error("Yarn PBR asset is missing.");
      return map;
    }
    const effective = map.processedDataUrl || map.dataUrl;
    return { fileName: map.fileName, ...registerBlob(embeddedImageBlob(effective), registry),
      // V1 duplicates collapse to one map. Preserve distinct legacy originals.
      ...(map.dataUrl !== effective
        ? { original: registerBlob(embeddedImageBlob(map.dataUrl), registry) } : {}) };
  });
}
