import { canonicalJson } from './canonicalJson.js';

export const LIBRARY_YARN_ID_PATTERN = /^yarn-[a-z0-9-]{1,59}$/;

export function isLibraryYarnId(id) {
  return typeof id === 'string' && LIBRARY_YARN_ID_PATTERN.test(id);
}

export function createLibraryYarnId() {
  return `yarn-${globalThis.crypto.randomUUID()}`;
}

export function normalizeYarnId(value) {
  if (!((typeof value === 'string' && value.trim()) ||
    (Number.isInteger(value) && value >= 0))) throw new TypeError('Yarn id is required.');
  return String(value);
}

async function sha256(bytes) {
  const digest = await globalThis.crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('');
}

/** Asset references identify session-local storage; content uses the asset bytes. */
export async function yarnContentRecord(yarn, registry) {
  // ID normalization is used while the library module is initialized. Load the
  // reverse dependency only for content work, avoiding an SSR import cycle.
  const { normalizeYarnLibrary } = await import('./yarnLibrary.js');
  const { id, createdAt, updatedAt, ...record } = normalizeYarnLibrary([yarn])[0];
  const hashes = new Map();
  const assetHash = ref => {
    if (!hashes.has(ref)) hashes.set(ref, (async () => {
      const blob = await registry.getBlob(ref);
      return sha256(await blob.arrayBuffer());
    })());
    return hashes.get(ref);
  };
  async function content(value) {
    if (Array.isArray(value)) return Promise.all(value.map(content));
    if (!value || typeof value !== 'object') return value;
    const hasAsset = Object.hasOwn(value, 'assetRef');
    const result = {};
    for (const [key, item] of Object.entries(value)) {
      if (hasAsset && ['assetRef', 'fileName', 'byteLength'].includes(key)) continue;
      result[key] = await content(item);
    }
    if (hasAsset) result.sha256 = await assetHash(value.assetRef);
    return result;
  }
  if (record.pbr) {
    const { previewDataUrl, ...pbr } = record.pbr;
    record.pbr = await content(pbr);
  }
  return record;
}

export async function computeYarnContentHash(yarn, registry) {
  const record = await yarnContentRecord(yarn, registry);
  return `yc1-${await sha256(new TextEncoder().encode(canonicalJson(record)))}`;
}

export async function computeYarnMaterialHash(yarn, registry) {
  const { name, ...record } = await yarnContentRecord(yarn, registry);
  return `ym1-${await sha256(new TextEncoder().encode(canonicalJson(record)))}`;
}

/** Compare object leaves; arrays are single values. Missing sides stay absent. */
export function diffYarnContent(a, b) {
  const differences = [];
  const isRecord = value => value !== null && typeof value === 'object' && !Array.isArray(value);
  function visit(left, right, path, hasLeft, hasRight) {
    if ((!hasLeft || isRecord(left)) && (!hasRight || isRecord(right))) {
      const keys = new Set([...Object.keys(left ?? {}), ...Object.keys(right ?? {})]);
      if (keys.size) {
        for (const key of keys) visit(left?.[key], right?.[key], path ? `${path}.${key}` : key,
          hasLeft && Object.hasOwn(left, key), hasRight && Object.hasOwn(right, key));
        return;
      }
    }
    if (hasLeft && hasRight && canonicalJson(left) === canonicalJson(right)) return;
    differences.push({ path, kind: !hasLeft ? 'added' : !hasRight ? 'removed' : 'changed',
      ...(hasLeft ? { a: left } : {}), ...(hasRight ? { b: right } : {}) });
  }
  visit(a, b, '', true, true);
  return differences.sort((left, right) => left.path < right.path ? -1 : left.path > right.path ? 1 : 0);
}
