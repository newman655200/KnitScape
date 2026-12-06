import { constants, createReadStream } from 'node:fs';
import { copyFile, link, lstat, mkdir, readdir, realpath, rename, rm } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { pipeline } from 'node:stream/promises';
import os from 'node:os';
import path from 'node:path';
import { ApiError, readJson, readPackage, sendJson, streamBody } from './http.mjs';
import { computeFabricBakeSignature } from '../../src/domain/fabricBakeInput.js';
import { resolveSingleJerseyOperations } from '../../src/domain/singleJerseyMachine.js';
import { decodePng } from '../../scripts/lib/fabric-texture-png.mjs';
import { encodePng } from '../../src/fabricTexture/png.js';

const EXTENSION = '.knitscape';
const folded = value => value.toLowerCase();
const notFound = () => new ApiError(404, 'PROJECT_NOT_FOUND', 'Project was not found.');

export function validateProjectName(value) {
  if (typeof value !== 'string' || !value.trim() || [...value].length > 120 ||
      /[<>:"/\\|?*\u0000-\u001f]/u.test(value) || /^[.]|[. ]$/u.test(value) ||
      /^(CON|PRN|AUX|NUL|COM[1-9]|LPT[1-9])(?:\.|$)/i.test(value) || value === '已删除') {
    throw new ApiError(400, 'INVALID_NAME', 'Invalid project name.');
  }
  return value;
}

async function statOrNull(file) {
  try { return await lstat(file); }
  catch (error) { if (error.code === 'ENOENT') return null; throw error; }
}

function localTimestamp() {
  const date = new Date(), pad = value => String(value).padStart(2, '0');
  return `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}-${pad(date.getHours())}${pad(date.getMinutes())}${pad(date.getSeconds())}`;
}

function camPreview(project) {
  try {
    return resolveSingleJerseyOperations(project.singleJerseyCamProgram, project.needleArrangement,
      Math.min(64, project.needleArrangement?.length), Math.min(64, project.singleJerseyCamProgram?.tracks?.[0]?.length));
  } catch { return null; }
}

/** Area-weighted box average, centered on a transparent 320 x 240 canvas. */
async function thumbnailPng(blob) {
  const source = decodePng(new Uint8Array(await blob.arrayBuffer()));
  const { width, height, channels, bitDepth, data } = source;
  const scale = Math.min(1, 320 / width, 240 / height);
  const outWidth = Math.max(1, Math.round(width * scale)), outHeight = Math.max(1, Math.round(height * scale));
  const left = Math.floor((320 - outWidth) / 2), top = Math.floor((240 - outHeight) / 2);
  const pixels = new Uint8Array(320 * 240 * 4), divisor = bitDepth === 16 ? 257 : 1;
  for (let y = 0; y < outHeight; y++) for (let x = 0; x < outWidth; x++) {
    const x0 = x * width / outWidth, x1 = (x + 1) * width / outWidth;
    const y0 = y * height / outHeight, y1 = (y + 1) * height / outHeight;
    const sums = [0, 0, 0, 0];
    let total = 0;
    for (let sy = Math.floor(y0); sy < Math.ceil(y1); sy++) for (let sx = Math.floor(x0); sx < Math.ceil(x1); sx++) {
      const weight = (Math.min(x1, sx + 1) - Math.max(x0, sx)) * (Math.min(y1, sy + 1) - Math.max(y0, sy));
      const index = (sy * width + sx) * channels;
      const alpha = channels === 2 || channels === 4 ? data[index + channels - 1] / divisor : 255;
      for (let channel = 0; channel < 3; channel++) {
        sums[channel] += data[index + (channels < 3 ? 0 : channel)] / divisor * alpha * weight;
      }
      sums[3] += alpha * weight;
      total += weight;
    }
    const destination = ((y + top) * 320 + x + left) * 4;
    for (let channel = 0; channel < 3; channel++) pixels[destination + channel] = sums[3] ? Math.round(sums[channel] / sums[3]) : 0;
    pixels[destination + 3] = Math.round(sums[3] / total);
  }
  return encodePng({ width: 320, height: 240, channels: 4, data: pixels });
}

export function createProjectStore({ directory }) {
  if (!path.isAbsolute(directory)) throw new TypeError('Projects directory must be absolute.');
  directory = path.resolve(directory);
  let canonicalDirectory = null, writes = Promise.resolve();
  const cache = new Map();
  const serialize = operation => {
    const pending = writes.then(operation);
    writes = pending.catch(() => {});
    return pending;
  };
  const fileFor = name => {
    const file = path.resolve(directory, `${validateProjectName(name)}${EXTENSION}`);
    if (path.dirname(file) !== directory) throw new ApiError(400, 'INVALID_NAME', 'Invalid project path.');
    return file;
  };
  async function ensureDirectory(create = false) {
    if (create) await mkdir(directory, { recursive: true });
    const stat = await statOrNull(directory);
    if (!stat) return false;
    if (!stat.isDirectory() || stat.isSymbolicLink()) throw new ApiError(403, 'FORBIDDEN', 'Projects directory must be a real directory.');
    const canonical = await realpath(directory);
    if (canonicalDirectory !== null && canonicalDirectory !== canonical) throw new ApiError(403, 'FORBIDDEN', 'Projects directory changed its target.');
    canonicalDirectory = canonical;
    return true;
  }
  async function entries() {
    if (!await ensureDirectory()) return [];
    return readdir(directory, { withFileTypes: true });
  }
  async function find(name) {
    fileFor(name);
    const target = folded(`${name}${EXTENSION}`);
    const entry = (await entries()).find(item => folded(item.name) === target);
    if (!entry) return null;
    const file = path.join(directory, entry.name), stat = await statOrNull(file);
    if (!stat) return null;
    return { name: entry.name.slice(0, -EXTENSION.length), file, stat };
  }
  async function requireProject(name) {
    const entry = await find(name);
    if (!entry || !entry.stat.isFile() || entry.stat.isSymbolicLink()) throw notFound();
    return entry;
  }
  const metadata = entry => ({ name: entry.name, modifiedAt: entry.stat.mtime.toISOString(), size: entry.stat.size });
  const existsError = entry => new ApiError(409, 'PROJECT_EXISTS', 'A project with this name already exists.', metadata(entry));
  const invalidate = () => cache.clear();
  async function inspect(entry) {
    const key = `${entry.file}\0${entry.stat.mtimeMs}\0${entry.stat.size}`;
    if (cache.has(key)) return cache.get(key);
    const pending = (async () => {
      let loaded;
      try {
        loaded = await readPackage(entry.file);
        const { project, registry } = loaded, bake = project.fabricTextureBake;
        const cam = camPreview(project), hasBake = !!bake;
        const bakeStale = hasBake ? await computeFabricBakeSignature({ project, registry, size: bake.cell, pxPerMm: bake.pxPerMm }) !== bake.signature : null;
        let thumbnailBytes = null;
        const preview = bake?.assets?.preview_technicalFace;
        if (preview) {
          try { thumbnailBytes = await thumbnailPng(await registry.getBlob(preview.assetRef)); }
          catch { /* The project remains readable when its optional preview cannot be decoded. */ }
        }
        return { info: { ...metadata(entry), readable: true, hasBake, bakeStale,
          thumbnail: thumbnailBytes ? 'preview' : cam ? 'cam' : null, camPreview: cam }, thumbnailBytes };
      } catch (error) {
        return { info: { ...metadata(entry), readable: false, error: { code: error.details?.code ?? error.code ?? 'INVALID_PROJECT' },
          hasBake: null, bakeStale: null, thumbnail: null, camPreview: null }, thumbnailBytes: null };
      } finally { loaded?.registry.clear(); }
    })();
    // Cache only summaries and small thumbnails, never package registries or assets.
    cache.set(key, pending);
    if (cache.size > 128) cache.delete(cache.keys().next().value);
    return pending;
  }
  async function list(res) {
    const projects = [], seen = new Set();
    let ignoredCount = 0;
    for (const entry of await entries()) {
      if (!entry.isFile() || entry.isSymbolicLink() || entry.name.startsWith('.') || !folded(entry.name).endsWith(EXTENSION)) { ignoredCount++; continue; }
      const name = entry.name.slice(0, -EXTENSION.length);
      try { validateProjectName(name); }
      catch { ignoredCount++; continue; }
      if (seen.has(folded(name))) { ignoredCount++; continue; }
      seen.add(folded(name));
      const file = path.join(directory, entry.name), stat = await statOrNull(file);
      if (!stat?.isFile() || stat.isSymbolicLink()) { ignoredCount++; continue; }
      projects.push((await inspect({ name, file, stat })).info);
    }
    projects.sort((a, b) => Date.parse(b.modifiedAt) - Date.parse(a.modifiedAt) || a.name.localeCompare(b.name));
    sendJson(res, 200, { projects, ignoredCount });
  }
  async function put(req, res, name, url) {
    await ensureDirectory(true);
    const temporary = path.join(directory, `.${randomUUID()}.knitscape`);
    try {
      await streamBody(req, temporary);
      const loaded = await readPackage(temporary);
      loaded.registry.clear();
      const existing = await find(name);
      if (existing && (url.searchParams.get('overwrite') !== '1' || !existing.stat.isFile() || existing.stat.isSymbolicLink())) throw existsError(existing);
      const destination = existing?.file ?? fileFor(name);
      if (existing) await rename(temporary, destination);
      else {
        // Same-volume hard link installs the validated package without clobbering a racing file.
        try { await link(temporary, destination); }
        catch (error) { if (error.code === 'EEXIST') throw existsError(await find(name)); throw error; }
      }
      invalidate();
      sendJson(res, 200, metadata(await requireProject(name)));
    } finally { await rm(temporary, { force: true }); }
  }
  async function renameOrCopy(req, res, name, action) {
    const body = await readJson(req, os.tmpdir());
    const newName = validateProjectName(body?.newName), source = await requireProject(name);
    const existing = await find(newName), destination = fileFor(newName);
    if (existing && (action === 'copy' || existing.file !== source.file)) throw existsError(existing);
    if (action === 'rename') {
      if (source.file !== destination) await rename(source.file, destination);
    } else {
      const temporary = path.join(directory, `.${randomUUID()}.knitscape`);
      try {
        await copyFile(source.file, temporary, constants.COPYFILE_EXCL);
        try { await link(temporary, destination); }
        catch (error) { if (error.code === 'EEXIST') throw existsError(await find(newName)); throw error; }
      } finally { await rm(temporary, { force: true }); }
    }
    invalidate();
    sendJson(res, 200, metadata(await requireProject(newName)));
  }
  async function remove(res, name) {
    const source = await requireProject(name), trash = path.join(directory, '已删除');
    await mkdir(trash, { recursive: true });
    const stat = await lstat(trash);
    if (!stat.isDirectory() || stat.isSymbolicLink() || path.dirname(await realpath(trash)) !== canonicalDirectory) {
      throw new ApiError(403, 'FORBIDDEN', 'Deleted projects directory must be a real child directory.');
    }
    const names = new Set((await readdir(trash)).map(folded));
    let targetName = `${source.name}${EXTENSION}`;
    if (names.has(folded(targetName))) {
      const base = `${source.name} ${localTimestamp()}`;
      targetName = `${base}${EXTENSION}`;
      for (let suffix = 2; names.has(folded(targetName)); suffix++) targetName = `${base}-${suffix}${EXTENSION}`;
    }
    const destination = path.join(trash, targetName);
    // Link-before-unlink keeps an externally created destination from being overwritten.
    await link(source.file, destination);
    await rm(source.file);
    invalidate();
    sendJson(res, 200, { name: source.name, deleted: true });
  }
  async function handle(req, res, url) {
    if (url.pathname === '/api/projects' && req.method === 'GET') { await list(res); return true; }
    const match = /^\/api\/projects\/([^/]+)(?:\/(rename|copy|thumbnail))?$/.exec(url.pathname);
    if (!match) return false;
    let name;
    try { name = decodeURIComponent(match[1]); }
    catch { throw new ApiError(400, 'INVALID_NAME', 'Invalid project name encoding.'); }
    fileFor(name);
    const action = match[2];
    if (!action && req.method === 'PUT') await serialize(() => put(req, res, name, url));
    else if (!action && req.method === 'DELETE') await serialize(() => remove(res, name));
    else if (['rename', 'copy'].includes(action) && req.method === 'POST') await serialize(() => renameOrCopy(req, res, name, action));
    else if (req.method === 'GET' && (!action || action === 'thumbnail')) {
      const entry = await requireProject(name);
      if (action) {
        const bytes = (await inspect(entry)).thumbnailBytes;
        if (!bytes) throw new ApiError(404, 'THUMBNAIL_NOT_AVAILABLE', 'Project preview thumbnail is not available.');
        res.writeHead(200, { 'Content-Type': 'image/png', 'Content-Length': bytes.byteLength });
        res.end(bytes);
      } else {
        res.writeHead(200, { 'Content-Type': 'application/octet-stream', 'Content-Length': entry.stat.size });
        await pipeline(createReadStream(entry.file, { flags: constants.O_RDONLY | (constants.O_NOFOLLOW ?? 0) }), res);
      }
    } else return false;
    return true;
  }
  return { directory, handle };
}
