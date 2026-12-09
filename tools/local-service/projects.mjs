import { constants, createReadStream } from 'node:fs';
import { copyFile, link, lstat, mkdir, readdir, readFile, realpath, rename, rm, rmdir, writeFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { pipeline } from 'node:stream/promises';
import os from 'node:os';
import path from 'node:path';
import { ApiError, readJson, readPackage, sendJson, streamBody } from './http.mjs';
import { computeFabricBakeSignature } from '../../src/domain/fabricBakeInput.js';
import { FACES, fabricBakeExportFiles } from '../../src/domain/fabricBakeExport.js';
import { resolveSingleJerseyOperations } from '../../src/domain/singleJerseyMachine.js';
import { decodePng } from '../../scripts/lib/fabric-texture-png.mjs';
import { encodePng } from '../../src/fabricTexture/png.js';
import { validateProjectName as checkProjectName, sameProjectName } from '../../src/domain/projectName.js';

const EXTENSION = '.knitscape';
const EXPORTS = [
  { directory: '面料预览', preview: true, maps: ['preview'] },
  { directory: 'CLO贴图', preview: false, maps: ['baseColor', 'normal', 'height', 'roughness', 'opacity'] },
].map(group => ({ ...group, filenames: [...FACES.flatMap(face => group.maps.map(map => `${face}_${map}.png`)),
  ...(!group.preview ? ['README.md'] : []), 'metadata.json'] }));
const folded = value => value.toLowerCase();
const notFound = () => new ApiError(404, 'PROJECT_NOT_FOUND', 'Project was not found.');

export function validateProjectName(value) {
  if (!checkProjectName(value).ok) {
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
    const pending = writes.then(operation).catch(error => {
      if (['EBUSY', 'EPERM', 'EACCES'].includes(error.code)) {
        throw new ApiError(409, 'PROJECT_FILE_BUSY', 'A project file is in use by another application.');
      }
      throw error;
    });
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
    return (await readdir(directory, { withFileTypes: true }))
      .sort((a, b) => Number(b.isDirectory()) - Number(a.isDirectory()));
  }
  async function projectEntry(entry) {
    if (entry.name.startsWith('.') || entry.isSymbolicLink()) return null;
    const folder = entry.isDirectory() ? path.join(directory, entry.name) : null;
    if (!folder && (!entry.isFile() || !folded(entry.name).endsWith(EXTENSION))) return null;
    const name = folder ? entry.name : entry.name.slice(0, -EXTENSION.length);
    if (!checkProjectName(name).ok) return null;
    let file = path.join(directory, entry.name);
    if (folder) {
      const folderStat = await statOrNull(folder);
      if (!folderStat?.isDirectory() || folderStat.isSymbolicLink()) return null;
      const child = (await readdir(folder, { withFileTypes: true }))
        .find(item => sameProjectName(item.name, `${name}${EXTENSION}`) && item.isFile() && !item.isSymbolicLink());
      if (!child) return null;
      file = path.join(folder, child.name);
    }
    const stat = await statOrNull(file);
    return stat?.isFile() && !stat.isSymbolicLink() ? { name, file, folder, stat } : null;
  }
  async function find(name) {
    fileFor(name);
    for (const entry of await entries()) {
      if (sameProjectName(entry.name, entry.isDirectory() ? name : `${name}${EXTENSION}`)) {
        const found = await projectEntry(entry);
        if (found) return found;
      }
    }
    return null;
  }
  async function requireProject(name) {
    const entry = await find(name);
    if (!entry || !entry.stat.isFile() || entry.stat.isSymbolicLink()) throw notFound();
    return entry;
  }
  const metadata = entry => ({ name: entry.name, modifiedAt: entry.stat.mtime.toISOString(), size: entry.stat.size });
  const existsError = entry => new ApiError(409, 'PROJECT_EXISTS', 'A project with this name already exists.', entry ? metadata(entry) : undefined);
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
      const project = await projectEntry(entry);
      if (!project || seen.has(folded(project.name))) { ignoredCount++; continue; }
      seen.add(folded(project.name));
      projects.push((await inspect(project)).info);
    }
    projects.sort((a, b) => Date.parse(b.modifiedAt) - Date.parse(a.modifiedAt) || a.name.localeCompare(b.name));
    sendJson(res, 200, { projects, ignoredCount });
  }
  async function realDirectory(folder, create = false) {
    if (create) {
      try { await mkdir(folder); }
      catch (error) { if (error.code !== 'EEXIST') throw error; }
    }
    const stat = await statOrNull(folder);
    if (!stat) return false;
    if (!stat.isDirectory() || stat.isSymbolicLink() || path.dirname(await realpath(folder)) !== await realpath(path.dirname(folder))) {
      throw new ApiError(403, 'FORBIDDEN', 'Project folders must be real child directories.');
    }
    return true;
  }
  async function exportFiles({ project, registry }) {
    const bake = project.fabricTextureBake;
    const complete = EXPORTS.every(group => FACES.every(face => group.maps.every(map =>
      bake?.assets?.[map === 'preview' ? `preview_${face}` : `${face}_${map}`]?.assetRef)));
    if (!complete) return null;
    const stale = await computeFabricBakeSignature({ project, registry, size: bake.cell, pxPerMm: bake.pxPerMm }) !== bake.signature;
    const result = {};
    for (const group of EXPORTS) {
      const { files, metadata } = await fabricBakeExportFiles(bake,
        async assetRef => new Uint8Array(await (await registry.getBlob(assetRef)).arrayBuffer()), { preview: group.preview, stale });
      result[group.directory] = { ...files, 'metadata.json': Buffer.from(JSON.stringify(metadata, null, 2) + '\n') };
    }
    return result;
  }
  async function writeExports(folder, exports) {
    const filesFailed = [];
    for (const group of EXPORTS) {
      const target = path.join(folder, group.directory);
      try { if (!await realDirectory(target, !!exports)) continue; }
      catch { filesFailed.push(...group.filenames.map(name => `${group.directory}/${name}`)); continue; }
      for (const name of group.filenames) {
        const file = path.join(target, name), temporary = path.join(target, `.${randomUUID()}.tmp`);
        try {
          const stat = await statOrNull(file);
          if (stat && (!stat.isFile() || stat.isSymbolicLink())) throw new Error('Managed file is not a regular file.');
          if (!exports) { if (stat) await rm(file); continue; }
          const bytes = exports[group.directory][name];
          if (stat && (await readFile(file)).equals(Buffer.from(bytes))) continue;
          try { await writeFile(temporary, bytes, { flag: 'wx' }); await rename(temporary, file); }
          finally { await rm(temporary, { force: true }); }
        } catch { filesFailed.push(`${group.directory}/${name}`); }
      }
      if (!exports) {
        try { await rmdir(target); }
        catch (error) { if (!['ENOENT', 'ENOTEMPTY', 'EEXIST'].includes(error.code)) filesFailed.push(group.directory); }
      }
    }
    return filesFailed;
  }
  async function put(req, res, name, url) {
    await ensureDirectory(true);
    const temporary = path.join(directory, `.${randomUUID()}.knitscape`);
    let loaded;
    try {
      await streamBody(req, temporary);
      loaded = await readPackage(temporary);
      const existing = await find(name);
      if (existing && url.searchParams.get('overwrite') !== '1') throw existsError(existing);
      const modifiedAt = existing?.stat.mtime.toISOString() ?? null;
      if (url.searchParams.has('expectedModifiedAt') && url.searchParams.get('expectedModifiedAt') !== modifiedAt) {
        throw new ApiError(409, 'PROJECT_CHANGED', 'The project has changed since it was opened.', { modifiedAt });
      }
      const exports = await exportFiles(loaded);
      loaded.registry.clear();
      const folder = existing?.folder ?? path.join(directory, existing?.name ?? name);
      const destination = existing?.folder ? existing.file : path.join(folder, `${existing?.name ?? name}${EXTENSION}`);
      if (existing?.folder) await rename(temporary, destination);
      else {
        await realDirectory(folder, true);
        // Same-volume hard link installs the validated package without clobbering a racing file.
        try { await link(temporary, destination); }
        catch (error) { if (error.code === 'EEXIST') throw existsError(await find(name)); throw error; }
      }
      if (existing && !existing.folder) {
        try { await trashProject(existing); }
        catch { /* The folder project is saved; a legacy file that is busy may remain hidden by it. */ }
      }
      const filesFailed = await writeExports(folder, exports);
      invalidate();
      sendJson(res, 200, { ...metadata(await requireProject(name)), ...(filesFailed.length ? { filesFailed } : {}) });
    } finally { loaded?.registry.clear(); await rm(temporary, { force: true }); }
  }
  async function renameOrCopy(req, res, name, action) {
    const body = await readJson(req, os.tmpdir());
    const newName = validateProjectName(body?.newName), source = await requireProject(name);
    const existing = await find(newName), destination = source.folder ? path.join(directory, newName) : fileFor(newName);
    if (existing && (action === 'copy' || existing.file !== source.file)) throw existsError(existing);
    if (action === 'rename') {
      if (source.folder) {
        const filename = `${newName}${EXTENSION}`, original = path.basename(source.file);
        if ((await readdir(source.folder)).some(item => item !== original && sameProjectName(item, filename))) throw existsError();
        if (source.folder !== destination) await rename(source.folder, destination);
        try {
          const previous = path.join(destination, original), next = path.join(destination, filename);
          if (previous !== next) await rename(previous, next);
        } catch (error) {
          if (source.folder !== destination) await rename(destination, source.folder);
          throw error;
        }
      } else if (source.file !== destination) await rename(source.file, destination);
    } else if (source.folder) {
      try { await mkdir(destination); }
      catch (error) { if (error.code === 'EEXIST') throw existsError(await find(newName)); throw error; }
      await copyFile(source.file, path.join(destination, `${newName}${EXTENSION}`), constants.COPYFILE_EXCL);
      for (const group of EXPORTS) {
        const from = path.join(source.folder, group.directory), to = path.join(destination, group.directory);
        if (!await realDirectory(from)) continue;
        for (const name of group.filenames) {
          const file = path.join(from, name), stat = await statOrNull(file);
          if (!stat?.isFile() || stat.isSymbolicLink()) continue;
          await realDirectory(to, true);
          await copyFile(file, path.join(to, name), constants.COPYFILE_EXCL);
        }
      }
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
  async function trashProject(source) {
    const trash = path.join(directory, '已删除');
    await mkdir(trash, { recursive: true });
    const stat = await lstat(trash);
    if (!stat.isDirectory() || stat.isSymbolicLink() || path.dirname(await realpath(trash)) !== canonicalDirectory) {
      throw new ApiError(403, 'FORBIDDEN', 'Deleted projects directory must be a real child directory.');
    }
    const names = new Set((await readdir(trash)).map(folded));
    const extension = source.folder ? '' : EXTENSION;
    let targetName = `${source.name}${extension}`;
    if (names.has(folded(targetName))) {
      const base = `${source.name} ${localTimestamp()}`;
      targetName = `${base}${extension}`;
      for (let suffix = 2; names.has(folded(targetName)); suffix++) targetName = `${base}-${suffix}${extension}`;
    }
    const destination = path.join(trash, targetName);
    if (source.folder) await rename(source.folder, destination);
    else {
      // Link-before-unlink keeps an externally created destination from being overwritten.
      await link(source.file, destination);
      await rm(source.file);
    }
  }
  async function remove(res, name) {
    const source = await requireProject(name);
    await trashProject(source);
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
