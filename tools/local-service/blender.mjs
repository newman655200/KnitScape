import { spawn } from 'node:child_process';
import { readdir } from 'node:fs/promises';
import path from 'node:path';

async function probe(file) {
  if (/\.(cmd|bat)$/i.test(file)) return { ok: false, reason: 'Batch executables are not supported.' };
  return new Promise(resolve => {
    let output = '', settled = false;
    const child = spawn(file, ['--version'], { shell: false, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] });
    const finish = result => { if (!settled) { settled = true; clearTimeout(timer); resolve(result); } };
    const timer = setTimeout(() => { child.kill(); finish({ ok: false, reason: 'Version check timed out after 15 seconds.' }); }, 15000);
    child.stdout.on('data', data => { if (output.length < 65536) output += data.toString(); });
    child.stderr.resume();
    child.on('error', error => finish({ ok: false, reason: error.code ?? error.message }));
    child.on('close', code => {
      const firstLine = output.split(/\r?\n/, 1)[0], match = /^Blender (\d+)\.(\d+)/.exec(firstLine);
      const ok = code === 0 && match && (Number(match[1]) > 4 || Number(match[1]) === 4 && Number(match[2]) >= 2);
      finish(ok ? { ok: true, version: firstLine.slice(8).trim(), reason: 'Supported Blender version.' }
        : { ok: false, reason: `Unsupported version or unsuccessful version check (exit ${code}): ${firstLine}` });
    });
  });
}
export async function findBlender({ env = process.env, platform = process.platform, configuredPath } = {}) {
  const candidates = [], seen = new Set(), paths = [];
  const add = (file, source) => { const key = platform === 'win32' ? file.toLowerCase() : file;
    if (!seen.has(key)) { seen.add(key); paths.push({ path: file, source }); } };
  if (configuredPath) add(configuredPath, 'configured');
  if (env.KNITSCAPE_BLENDER) add(env.KNITSCAPE_BLENDER, 'KNITSCAPE_BLENDER');
  const filename = platform === 'win32' ? 'blender.exe' : 'blender';
  for (const directory of (env.PATH ?? '').split(path.delimiter).filter(Boolean)) add(path.join(directory.replace(/^"|"$/g, ''), filename), 'PATH');
  if (platform === 'win32') {
    const roots = [env.ProgramFiles && path.join(env.ProgramFiles, 'Blender Foundation'),
      env['ProgramFiles(x86)'] && path.join(env['ProgramFiles(x86)'], 'Blender Foundation'),
      env.LOCALAPPDATA && path.join(env.LOCALAPPDATA, 'Programs', 'Blender Foundation')].filter(Boolean);
    for (const root of roots) {
      const entries = await readdir(root, { withFileTypes: true }).catch(() => []);
      entries.filter(entry => entry.isDirectory()).sort((a, b) => b.name.localeCompare(a.name, 'en', { numeric: true }))
        .forEach(entry => add(path.join(root, entry.name, filename), 'commonInstallation'));
    }
  } else {
    for (const file of ['/usr/bin/blender', '/usr/local/bin/blender', '/opt/blender/blender', '/Applications/Blender.app/Contents/MacOS/Blender']) add(file, 'commonInstallation');
  }
  for (const candidate of paths) {
    const result = await probe(candidate.path); candidates.push({ ...candidate, ok: Boolean(result.ok), reason: result.reason });
    if (result.ok) return { available: true, blender: { path: candidate.path, version: result.version }, candidates };
  }
  return { available: false, blender: null, candidates };
}
