import { constants, createReadStream, openAsBlob } from 'node:fs';
import { link, lstat, mkdir, readdir, realpath, rename, rm } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { pipeline } from 'node:stream/promises';
import path from 'node:path';
import { ApiError, sendJson, streamBody } from './http.mjs';
import { readYarnPackage } from '../../src/actions/yarnPackage.js';
import { isLibraryYarnId, computeYarnContentHash, computeYarnMaterialHash } from '../../src/domain/yarnIdentity.js';
import { YARN_PBR_MAP_KEYS } from '../../src/yarnTexture/yarnScanTexture.js';

const EXTENSION = '.knityarn';
const notFound = () => new ApiError(404, 'YARN_NOT_FOUND', 'Yarn was not found.');

function validateId(id) {
  if (!isLibraryYarnId(id)) throw new ApiError(400, 'INVALID_YARN_ID', 'Invalid yarn id.');
  return id;
}

async function statOrNull(file) {
  try { return await lstat(file); }
  catch (error) { if (error.code === 'ENOENT') return null; throw error; }
}

function localTimestamp() {
  const date = new Date(), pad = value => String(value).padStart(2, '0');
  return `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}-${pad(date.getHours())}${pad(date.getMinutes())}${pad(date.getSeconds())}`;
}

async function readPackage(file) {
  try { return await readYarnPackage(await openAsBlob(file)); }
  catch (error) { throw new ApiError(400, 'INVALID_YARN', 'Invalid yarn package.', error.code ? { code: error.code } : undefined); }
}

async function hashes(yarn, registry) {
  // Lazy ZIP assets are read here; a corrupt asset is also an invalid uploaded package.
  try {
    return { contentHash: await computeYarnContentHash(yarn, registry),
      materialHash: await computeYarnMaterialHash(yarn, registry) };
  } catch (error) { throw new ApiError(400, 'INVALID_YARN', 'Invalid yarn package.', error.code ? { code: error.code } : undefined); }
}

export function createYarnStore({ directory }) {
  if (!path.isAbsolute(directory)) throw new TypeError('Yarns directory must be absolute.');
  directory = path.resolve(directory);
  let canonicalDirectory = null, writes = Promise.resolve();
  const cache = new Map();
  const serialize = operation => {
    const pending = writes.then(operation);
    writes = pending.catch(() => {});
    return pending;
  };
  const fileFor = id => path.join(directory, `${validateId(id)}${EXTENSION}`);
  async function ensureDirectory(create = false) {
    if (create) await mkdir(directory, { recursive: true });
    const stat = await statOrNull(directory);
    if (!stat) return false;
    if (!stat.isDirectory() || stat.isSymbolicLink()) throw new ApiError(403, 'FORBIDDEN', 'Yarns directory must be a real directory.');
    const canonical = await realpath(directory);
    if (canonicalDirectory !== null && canonicalDirectory !== canonical) throw new ApiError(403, 'FORBIDDEN', 'Yarns directory changed its target.');
    canonicalDirectory = canonical;
    return true;
  }
  async function entries() {
    if (!await ensureDirectory()) return [];
    return readdir(directory, { withFileTypes: true });
  }
  async function find(id) {
    const file = fileFor(id);
    // Exact names also prevent Windows from treating an invalid uppercase filename as a valid ID.
    if (!(await entries()).some(entry => entry.name === `${id}${EXTENSION}`)) return null;
    const stat = await statOrNull(file);
    return stat ? { id, file, stat } : null;
  }
  async function requireYarn(id) {
    const entry = await find(id);
    if (!entry || !entry.stat.isFile() || entry.stat.isSymbolicLink()) throw notFound();
    return entry;
  }
  const metadata = entry => ({ id: entry.id, modifiedAt: entry.stat.mtime.toISOString(), size: entry.stat.size });
  async function inspect(entry) {
    const key = `${entry.file}\0${entry.stat.mtimeMs}\0${entry.stat.size}`;
    if (cache.has(key)) return cache.get(key);
    const pending = (async () => {
      let loaded;
      try {
        loaded = await readPackage(entry.file);
        const { yarn, registry } = loaded;
        if (yarn.id !== entry.id) throw new ApiError(400, 'YARN_ID_MISMATCH', 'Yarn id does not match its filename.');
        const { contentHash, materialHash } = await hashes(yarn, registry);
        return { ...metadata(entry), readable: true, name: yarn.name, category: yarn.category,
          color: yarn.color ?? null, updatedAt: yarn.updatedAt,
          hasPbr: YARN_PBR_MAP_KEYS.some(key => !!yarn.pbr?.[key]), previewDataUrl: yarn.pbr?.previewDataUrl ?? '',
          contentHash, materialHash };
      } catch (error) {
        return { ...metadata(entry), readable: false, error: { code: error.details?.code ?? error.code ?? 'INVALID_YARN' } };
      } finally { loaded?.registry.clear(); }
    })();
    // Retain summaries only: asset registries and lazy package blobs are released after inspection.
    cache.set(key, pending);
    if (cache.size > 128) cache.delete(cache.keys().next().value);
    return pending;
  }
  async function existsError(entry) {
    const info = entry.stat.isFile() && !entry.stat.isSymbolicLink() ? await inspect(entry) : null;
    return new ApiError(409, 'YARN_EXISTS', 'A yarn with this id already exists.',
      { ...metadata(entry), contentHash: info?.readable ? info.contentHash : null });
  }
  async function list(res) {
    const yarns = [];
    let ignoredCount = 0;
    for (const entry of await entries()) {
      if (entry.name.startsWith('.') || (entry.name === '已删除' && entry.isDirectory() && !entry.isSymbolicLink())) continue;
      const id = entry.name.endsWith(EXTENSION) ? entry.name.slice(0, -EXTENSION.length) : null;
      if (!entry.isFile() || entry.isSymbolicLink() || !isLibraryYarnId(id)) { ignoredCount++; continue; }
      const file = path.join(directory, entry.name), stat = await statOrNull(file);
      if (!stat?.isFile() || stat.isSymbolicLink()) { ignoredCount++; continue; }
      yarns.push(await inspect({ id, file, stat }));
    }
    yarns.sort((a, b) => (a.name ?? '').localeCompare(b.name ?? '', undefined,
      { numeric: true, sensitivity: 'base' }) || a.id.localeCompare(b.id));
    sendJson(res, 200, { yarns, ignoredCount });
  }
  async function put(req, res, id, url) {
    await ensureDirectory(true);
    const temporary = path.join(directory, `.${randomUUID()}${EXTENSION}`);
    let loaded;
    try {
      await streamBody(req, temporary);
      loaded = await readPackage(temporary);
      const { yarn, registry } = loaded;
      if (yarn.id !== id) throw new ApiError(400, 'YARN_ID_MISMATCH', 'Yarn id does not match the requested id.');
      const { contentHash, materialHash } = await hashes(yarn, registry);
      const destination = fileFor(id), existing = await find(id);
      // A case-insensitive filesystem may have a noncanonical filename at the destination.
      const occupied = existing ?? await statOrNull(destination).then(stat => stat ? { id, file: destination, stat } : null);
      if (occupied && (!existing || url.searchParams.get('overwrite') !== '1' || !occupied.stat.isFile() || occupied.stat.isSymbolicLink())) {
        throw await existsError(occupied);
      }
      registry.clear(); loaded = null;
      // The temporary file is on the same volume; serialized writes install it by atomic rename.
      await rename(temporary, destination);
      cache.clear();
      sendJson(res, 200, { ...metadata(await requireYarn(id)), contentHash, materialHash });
    } finally { loaded?.registry.clear(); await rm(temporary, { force: true }); }
  }
  async function remove(res, id) {
    const source = await requireYarn(id), trash = path.join(directory, '已删除');
    await mkdir(trash, { recursive: true });
    const stat = await lstat(trash);
    if (!stat.isDirectory() || stat.isSymbolicLink() || path.dirname(await realpath(trash)) !== canonicalDirectory) {
      throw new ApiError(403, 'FORBIDDEN', 'Deleted yarns directory must be a real child directory.');
    }
    const names = new Set((await readdir(trash)).map(name => name.toLowerCase()));
    let targetName = `${id}${EXTENSION}`;
    if (names.has(targetName.toLowerCase())) {
      const base = `${id} ${localTimestamp()}`;
      targetName = `${base}${EXTENSION}`;
      for (let suffix = 2; names.has(targetName.toLowerCase()); suffix++) targetName = `${base}-${suffix}${EXTENSION}`;
    }
    // As in project deletion, link-before-unlink preserves an externally created destination.
    await link(source.file, path.join(trash, targetName));
    await rm(source.file);
    cache.clear();
    sendJson(res, 200, { id, deleted: true });
  }
  async function handle(req, res, url) {
    if (url.pathname === '/api/yarns' && req.method === 'GET') { await list(res); return true; }
    const match = /^\/api\/yarns\/([^/]+)$/.exec(url.pathname);
    if (!match) return false;
    let id;
    try { id = validateId(decodeURIComponent(match[1])); }
    catch { req.resume(); throw new ApiError(400, 'INVALID_YARN_ID', 'Invalid yarn id.'); }
    if (req.method === 'PUT') await serialize(() => put(req, res, id, url));
    else if (req.method === 'DELETE') await serialize(() => remove(res, id));
    else if (req.method === 'GET') {
      const entry = await requireYarn(id);
      res.writeHead(200, { 'Content-Type': 'application/octet-stream', 'Content-Length': entry.stat.size, 'Cache-Control': 'no-store' });
      await pipeline(createReadStream(entry.file, { flags: constants.O_RDONLY | (constants.O_NOFOLLOW ?? 0) }), res);
    } else return false;
    return true;
  }
  return { directory, handle };
}
