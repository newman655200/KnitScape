// Keep the filesystem contract identical in the browser and local service.
export function validateProjectName(name) {
  if (typeof name !== 'string' || !name.trim()) return { ok: false, reason: 'projectName.required' };
  if ([...name].length > 120) return { ok: false, reason: 'projectName.tooLong' };
  if (/[<>:"/\\|?*\u0000-\u001f]/u.test(name) || /^[.]|[. ]$/u.test(name)) {
    return { ok: false, reason: 'projectName.invalid' };
  }
  if (/^(CON|PRN|AUX|NUL|COM[1-9]|LPT[1-9])(?:\.|$)/i.test(name) || name === '已删除') {
    return { ok: false, reason: 'projectName.reserved' };
  }
  return { ok: true, reason: null };
}

export function sameProjectName(a, b) {
  return typeof a === 'string' && typeof b === 'string' && a.toLowerCase() === b.toLowerCase();
}
