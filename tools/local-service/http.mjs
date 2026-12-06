import { openAsBlob } from 'node:fs';
import { open, rm, mkdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { randomBytes } from 'node:crypto';
import { readProjectPackage } from '../../src/actions/projectPackage.js';

export class ApiError extends Error {
  constructor(status, code, message, details) {
    super(message); Object.assign(this, { status, code, ...(details === undefined ? {} : { details }) });
  }
}
export function sendJson(res, status, data) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(data));
}
export function sendError(res, error) {
  if (res.headersSent) { res.destroy(); return; }
  sendJson(res, error instanceof ApiError ? error.status : 500, { error: { code: error instanceof ApiError ? error.code : 'INTERNAL_ERROR',
    message: error instanceof ApiError ? error.message : 'Local service request failed.',
    ...(error.details === undefined ? {} : { details: error.details }) } });
}
export const isLocalAddress = address => ['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(address);
export function isAllowedRequest(req, port) {
  return isLocalAddress(req.socket.remoteAddress) &&
    [`localhost:${port}`, `127.0.0.1:${port}`].includes(req.headers.host) &&
    (req.headers.origin === undefined || [`http://localhost:${port}`, `http://127.0.0.1:${port}`].includes(req.headers.origin)) &&
    req.headers['x-knitscape-api'] === '1';
}
export async function streamBody(req, file, limit = 2 * 1024 ** 3) {
  let handle;
  try {
    if (Number(req.headers['content-length']) > limit) throw new ApiError(413, 'PAYLOAD_TOO_LARGE', 'Request body exceeds the size limit.');
    handle = await open(file, 'wx');
    let size = 0;
    for await (const chunk of req.iterator({ destroyOnReturn: false })) {
      size += chunk.length;
      if (size > limit) throw new ApiError(413, 'PAYLOAD_TOO_LARGE', 'Request body exceeds the size limit.');
      await handle.writeFile(chunk);
    }
    return size;
  } catch (error) {
    req.resume();
    await handle?.close(); handle = null;
    await rm(file, { force: true });
    throw error;
  } finally { await handle?.close(); }
}
export async function readJson(req, directory) {
  await mkdir(directory, { recursive: true });
  const file = path.join(directory, `.request-${randomBytes(16).toString('hex')}`);
  try {
    await streamBody(req, file, 2 * 1024 ** 3);
    try { return JSON.parse(await readFile(file, 'utf8')); }
    catch { throw new ApiError(400, 'INVALID_REQUEST', 'Request body must be valid JSON.'); }
  } finally { await rm(file, { force: true }); }
}
export async function readPackage(file) {
  try { return await readProjectPackage(await openAsBlob(file)); }
  catch (error) { throw new ApiError(400, 'INVALID_PROJECT', 'Invalid project package.', error.code ? { code: error.code } : undefined); }
}
