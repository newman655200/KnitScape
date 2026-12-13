import { dispatch, GLOBAL_STATE } from '../state.js';
import { t } from '../i18n/index.js';

async function request(path, { method = 'GET', body, json = false, blob = false } = {}) {
  let response;
  try {
    response = await fetch(path, {
      method, credentials: 'same-origin', cache: 'no-store',
      headers: { 'X-KnitScape-Api': '1', ...(json ? { 'Content-Type': 'application/json' } : {}) },
      ...(body === undefined ? {} : { body: json ? JSON.stringify(body) : body }),
    });
  } catch (cause) {
    throw Object.assign(new Error('Local service request failed.', { cause }), { code: 'NETWORK_ERROR' });
  }
  if (!response.ok) {
    const payload = await response.json().catch(() => null);
    const error = payload?.error ?? {};
    throw Object.assign(new Error(error.message ?? `HTTP ${response.status}`), {
      code: error.code ?? `HTTP_${response.status}`, status: response.status, details: error.details,
    });
  }
  if (blob) return response.blob();
  try { return await response.json(); }
  catch (cause) { throw Object.assign(new Error('Invalid local service response.', { cause }), { code: 'INVALID_RESPONSE' }); }
}

export async function probeLocalService() {
  let localService;
  try {
    const result = await request('/api/service');
    if (typeof result.projectsDirectory !== 'string') throw new Error('Missing projects directory.');
    localService = { available: true, projectsDirectory: result.projectsDirectory };
  } catch {
    localService = { available: false, projectsDirectory: null };
  }
  dispatch({ localService });
  return localService;
}

const projectPath = name => `/api/projects/${encodeURIComponent(name)}`;
export async function listProjects() { return (await request('/api/projects')).projects; }
export function readProject(name) { return request(projectPath(name), { blob: true }); }
export function projectThumbnail(name) { return request(`${projectPath(name)}/thumbnail`, { blob: true }); }
export function saveProject(name, blob, { overwrite = false, expectedModifiedAt } = {}) {
  const query = new URLSearchParams();
  if (overwrite) query.set('overwrite', '1');
  if (expectedModifiedAt != null) query.set('expectedModifiedAt', expectedModifiedAt);
  return request(`${projectPath(name)}${query.size ? `?${query}` : ''}`, { method: 'PUT', body: blob });
}
export function renameProject(name, newName) {
  return request(`${projectPath(name)}/rename`, { method: 'POST', body: { newName }, json: true });
}
export function copyProject(name, newName) {
  return request(`${projectPath(name)}/copy`, { method: 'POST', body: { newName }, json: true });
}
export function deleteProject(name) { return request(projectPath(name), { method: 'DELETE' }); }

export function fabricBakeEnvironment() { return request('/api/fabric-bake/environment'); }
export function setBlenderPath(path) {
  return request('/api/fabric-bake/blender-path', { method: 'PUT', body: { path }, json: true });
}
export function startFabricBake(blob, { appearance, ...query }) {
  const params = new URLSearchParams(query);
  if (appearance?.coreWidth) params.set('coreWidth', appearance.coreWidth);
  if (appearance?.hairBand) params.set('hairBand', '1');
  if (appearance?.fabricColor) params.set('fabricColor', appearance.fabricColor.slice(1));
  return request(`/api/fabric-bake/jobs?${params}`, { method: 'POST', body: blob });
}
export function fabricBakeJob(id) { return request(`/api/fabric-bake/jobs/${encodeURIComponent(id)}`); }
export function cancelFabricBake(id) {
  return request(`/api/fabric-bake/jobs/${encodeURIComponent(id)}`, { method: 'DELETE' });
}
export function fabricBakeAsset(url) { return request(url, { blob: true }); }

export function serviceErrorText(error, language = GLOBAL_STATE.language) {
  const code = error?.code ?? 'UNKNOWN_ERROR';
  if (code === 'INVALID_PROJECT' && error?.details?.code === 'PROJECT_NEEDS_NEWER_VERSION') {
    return t('alerts.projectNeedsNewerVersion', language);
  }
  const keys = {
    INVALID_NAME: 'projectService.invalidName', PROJECT_EXISTS: 'projectService.exists',
    PROJECT_NOT_FOUND: 'projectService.notFound', PAYLOAD_TOO_LARGE: 'projectService.tooLarge',
    INVALID_PROJECT: 'projectService.invalidProject',
    PROJECT_CHANGED: 'projectService.changed', PROJECT_FILE_BUSY: 'projectService.fileBusy',
  };
  return keys[code] ? t(keys[code], language) : `${t('projectService.error', language)} (${code})`;
}
