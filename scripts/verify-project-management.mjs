import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { spawn } from 'node:child_process';
import { createWriteStream, existsSync } from 'node:fs';
import { mkdir, readFile, writeFile, stat } from 'node:fs/promises';
import path from 'node:path';
import { homedir } from 'node:os';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { prepareProjects } from './fixtures/project-session-ui/projects.mjs';
import { killTree } from '../tools/local-service/process.mjs';

// A formal acceptance run: the first failing step ends the run. No automatic retry.
const root = fileURLToPath(new URL('..', import.meta.url));
const args = Object.fromEntries(process.argv.slice(2).reduce((pairs, value, index, values) => {
  if (index % 2 === 0) pairs.push([value, values[index + 1]]); return pairs;
}, []));
const out = path.resolve(args['--out'] ?? '');
const build = path.resolve(args['--build-dir'] ?? '');
function external(directory) {
  const relative = path.relative(root, directory);
  return relative === '..' || relative.startsWith('..' + path.sep) || path.isAbsolute(relative);
}
assert.ok(args['--out'] && path.isAbsolute(args['--out']) && external(out), '--out must be outside the repository');
assert.ok(args['--build-dir'] && existsSync(path.join(build, 'index.html')), '--build-dir must contain npm run build output');
assert.ok(!existsSync(out), 'Preserve old runs; use a new output directory only after recording a decision');
await mkdir(out, { recursive: true });
const summary = { startedAt: new Date().toISOString(), steps: [], screenshots: [], console: [], allConsole: [], passed: false };
const flush = () => writeFile(path.join(out, 'summary.json'), JSON.stringify(summary, null, 2) + '\n');
let browser, dev, staticServer, currentPage;
const streams = [];
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
async function ready(url) {
  const deadline = Date.now() + 30000;
  while (Date.now() < deadline) {
    if (dev?.exitCode !== null && dev?.exitCode !== undefined) throw new Error('Development server exited');
    try { if ((await fetch(url)).ok) return; } catch {}
    await sleep(100);
  }
  throw new Error('Server readiness timed out');
}
async function settled(page) {
  await page.waitForSelector('#feed-yarn-table [data-pending]', { state: 'attached' });
  await page.waitForFunction(() => document.querySelector('#feed-yarn-table [data-pending]')?.dataset.pending === 'false');
  await page.evaluate(() => new Promise((resolve, reject) => {
    let idle;
    const limit = setTimeout(() => { observer.disconnect(); clearTimeout(idle); reject(new Error('DOM did not settle')); }, 15000);
    const finish = () => { observer.disconnect(); clearTimeout(limit); requestAnimationFrame(() => requestAnimationFrame(resolve)); };
    const reset = () => { clearTimeout(idle); idle = setTimeout(finish, 350); };
    const observer = new MutationObserver(reset);
    observer.observe(document.body, { subtree: true, childList: true, attributes: true, characterData: true }); reset();
  }));
  assert.equal(await page.locator('#feed-yarn-table [data-pending]').getAttribute('data-pending'), 'false');
}
async function reading(page) {
  return page.evaluate(() => ({
    navigation: [...document.querySelectorAll('#workspace-navigation [role="radio"]')].map(node => ({ text: node.textContent.trim(), selected: node.getAttribute('aria-checked') })),
    project: document.querySelector('.ios-project-name')?.textContent.trim(), dirty: document.querySelector('.ios-project-name')?.dataset.dirty,
    pending: document.querySelector('#feed-yarn-table [data-pending]')?.dataset.pending,
    dialogs: [...document.querySelectorAll('dialog[open]')].map(node => node.id),
    cards: [...document.querySelectorAll('.project-card')].map(node => ({ name: node.dataset.projectName, text: node.textContent.trim() })),
    saveButton: document.querySelector('#save-project-submit')?.textContent.trim(),
    warning: document.querySelector('#save-project-overwrite-warning')?.textContent.trim() ?? null,
  }));
}
async function step(label, page, operation) {
  currentPage = page;
  const entry = { label, startedAt: new Date().toISOString(), passed: false };
  summary.steps.push(entry); await flush();
  try { await operation(); await settled(page); entry.reading = await reading(page); entry.passed = true; }
  catch (error) {
    entry.error = error.stack; entry.reading = await reading(page).catch(() => null);
    await page.screenshot({ path: path.join(out, 'failure.png') }).catch(() => {});
    throw error;
  } finally { entry.finishedAt = new Date().toISOString(); await flush(); }
}
async function screenshot(page, name) {
  await settled(page);
  await page.waitForFunction(() => [...document.querySelectorAll('dialog[open] img')].every(image => image.complete && image.naturalWidth > 0));
  await page.screenshot({ path: path.join(out, name) }); summary.screenshots.push(name);
}
async function manager(page) {
  await page.locator('#taskbar-projects').click();
  await page.locator('#projects-dialog[open]').waitFor();
  await page.waitForFunction(() => document.querySelector('#projects-list')?.dataset.loading === 'false');
  await page.waitForFunction(() => [...document.querySelectorAll('.project-card[data-thumbnail="preview"]')].every(card => {
    const image = card.querySelector('img'); return image?.complete && image.naturalWidth > 0;
  }));
  await settled(page);
}
async function saveDialogReady(page, available) {
  await page.locator('#save-project-dialog[open]').waitFor();
  await page.waitForFunction(() => document.querySelector('#save-project-content')?.dataset.loading === 'false');
  if (available) await page.locator('#save-project-submit').waitFor();
  await settled(page);
}
async function cardMenu(page, name, action) {
  const item = page.locator(`.project-card[data-project-name=${JSON.stringify(name)}]`);
  await item.locator('[aria-haspopup="menu"]').click();
  await page.locator(`[id^="projects-${action}-"][role="menuitem"]`).filter({ visible: true }).click();
}
async function closeDialog(page, id, text = '取消') {
  await page.locator(`#${id} button`).filter({ hasText: new RegExp(`^${text}$`) }).first().click();
  await page.locator(`#${id}[open]`).waitFor({ state: 'hidden' });
}
try {
  const projectsDirectory = path.join(out, 'Projects');
  const names = await prepareProjects(projectsDirectory, root);
  const playwrightPath = process.env.KNITSCAPE_PLAYWRIGHT ?? path.join(homedir(), 'Documents/KnitScape/archives/pelican-cycle-2026-12-06/browser-tools/node_modules/playwright-core/index.mjs');
  const { chromium } = await import(pathToFileURL(playwrightPath).href);
  const executablePath = process.env.KNITSCAPE_BROWSER ?? (process.platform === 'win32' ? 'C:/Program Files/Google/Chrome/Application/chrome.exe' : undefined);
  browser = await chromium.launch({ headless: true, ...(executablePath ? { executablePath } : {}) });
  const devArgs = [path.join(root, 'node_modules/vite/bin/vite.js'), '--host', '127.0.0.1', '--port', '5180', '--strictPort'];
  summary.command = { executable: process.execPath, args: devArgs, projectsDirectory, equivalentTo: 'npm run dev -- --host 127.0.0.1 --port 5180 --strictPort' };
  dev = spawn(process.execPath, devArgs, { cwd: root, windowsHide: true, detached: process.platform !== 'win32', stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, KNITSCAPE_PROJECTS_DIR: projectsDirectory } });
  for (const [name, pipe] of [['dev.stdout.log', dev.stdout], ['dev.stderr.log', dev.stderr]]) { const stream = createWriteStream(path.join(out, name)); streams.push(stream); pipe.pipe(stream); }
  await ready('http://127.0.0.1:5180');
  const serviceInfo = await (await fetch('http://127.0.0.1:5180/api/service', { headers: { 'X-KnitScape-Api': '1' } })).json();
  assert.equal(path.resolve(serviceInfo.projectsDirectory), projectsDirectory, 'Verification must use its own Projects directory');
  const contexts = [];
  async function pageFor(viewport, url) {
    const context = await browser.newContext({ viewport, locale: 'zh-CN' }); contexts.push(context);
    await context.addInitScript(() => localStorage.setItem('knitscape-language', 'zh-CN'));
    const page = await context.newPage(); currentPage = page;
    page.on('console', message => {
      const entry = { type: message.type(), text: message.text(), url: message.location().url };
      summary.allConsole.push(entry);
      if (['error', 'warning'].includes(entry.type)) summary.console.push(entry);
    });
    page.on('pageerror', error => summary.console.push({ type: 'pageerror', text: error.message }));
    await page.goto(url, { waitUntil: 'networkidle' }); await settled(page); return page;
  }
  for (const viewport of [{ width: 1600, height: 1000 }, { width: 1280, height: 800 }]) {
    // Reset fixtures for the second independent browser context without erasing run evidence.
    if (viewport.width === 1280) await prepareProjects(projectsDirectory, root);
    const page = await pageFor(viewport, 'http://127.0.0.1:5180'); const tag = String(viewport.width);
    await step(`${tag}/1 topbar`, page, async () => {
      assert.equal(await page.locator('#workspace-navigation [role="radio"]').count(), 3);
      assert.equal(await page.locator('.ios-project-name').getAttribute('data-dirty'), 'false');
      await screenshot(page, `${tag}-topbar.png`);
    });
    await step(`${tag}/2 return to machine`, page, async () => {
      await page.locator('#workspace-navigation [role="radio"]').nth(2).click();
      await page.waitForFunction(() => document.querySelectorAll('#workspace-navigation [role="radio"]')[2]?.getAttribute('aria-checked') === 'true');
      await page.locator('#workspace-navigation [role="radio"]').nth(0).click();
      await settled(page);
      assert.equal(await page.locator('#workspace-navigation [role="radio"]').first().getAttribute('aria-checked'), 'true');
    });
    await step(`${tag}/3 projects`, page, async () => { await manager(page); assert.equal(await page.locator('.project-card').count(), 4); await screenshot(page, `${tag}-projects.png`); });
    await step(`${tag}/4 open SOP clean`, page, async () => {
      await page.locator(`.project-card[data-project-name="${names.sop}"] [data-project-open]`).click();
      await page.locator('#projects-dialog[open]').waitFor({ state: 'hidden' }); await settled(page);
      assert.equal(await page.locator('.ios-project-name').getAttribute('data-dirty'), 'false');
      assert.equal(await page.locator('#workspace-navigation [role="radio"]').first().getAttribute('aria-checked'), 'true');
    });
    await step(`${tag}/5 dirty and cancel open`, page, async () => {
      await page.locator('.ios-cam-cell').first().click(); await settled(page);
      assert.equal(await page.locator('.ios-project-name').getAttribute('data-dirty'), 'true');
      await manager(page); await page.locator(`.project-card[data-project-name="${names.current}"] [data-project-open]`).click();
      await page.locator('#unsaved-changes-dialog[open]').waitFor(); await closeDialog(page, 'unsaved-changes-dialog');
      assert.match(await page.locator('.ios-project-name').textContent(), /SOP/); await closeDialog(page, 'projects-dialog', '完成');
    });
    await step(`${tag}/6 ordinary and overwrite save`, page, async () => {
      await page.locator('#taskbar-save').click(); await saveDialogReady(page, true);
      assert.ok(await page.locator('#save-project-submit').isEnabled());
      assert.equal(await page.locator('#save-project-overwrite-warning').count(), 0); await screenshot(page, `${tag}-save.png`);
      await page.locator('#save-project-name').fill(names.current); await settled(page);
      assert.equal(await page.locator('#save-project-submit').innerText(), '覆盖保存'); await screenshot(page, `${tag}-overwrite.png`);
      await closeDialog(page, 'save-project-dialog');
    });
    await step(`${tag}/7 rename copy delete`, page, async () => {
      await manager(page); await cardMenu(page, names.current, 'rename');
      await page.locator('#project-rename-name').fill('Renamed preview'); await page.locator('#project-rename-submit').click();
      await page.locator('.project-card[data-project-name="Renamed preview"]').waitFor();
      await cardMenu(page, 'Renamed preview', 'copy'); await page.locator('.project-card[data-project-name="Renamed preview 副本"]').waitFor();
      await cardMenu(page, 'Renamed preview 副本', 'delete'); await page.locator('#project-delete-submit').click();
      await page.locator('.project-card[data-project-name="Renamed preview 副本"]').waitFor({ state: 'hidden' });
      // Restore the name so the next context starts with exactly the original four cards.
      await cardMenu(page, 'Renamed preview', 'rename'); await page.locator('#project-rename-name').fill(names.current); await page.locator('#project-rename-submit').click();
      await page.locator(`.project-card[data-project-name="${names.current}"]`).waitFor();
    });
    await page.context().close();
  }
  staticServer = createServer(async (req, res) => {
    const pathname = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
    let file = path.resolve(build, '.' + pathname);
    if (path.relative(build, file).startsWith('..')) { res.writeHead(403); res.end(); return; }
    if (!existsSync(file) || (await stat(file)).isDirectory()) file = path.join(build, 'index.html');
    const type = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' }[path.extname(file)] ?? 'application/octet-stream';
    res.writeHead(200, { 'Content-Type': type }); res.end(await readFile(file));
  });
  await new Promise(resolve => staticServer.listen(0, '127.0.0.1', resolve));
  const page = await pageFor({ width: 1600, height: 1000 }, `http://127.0.0.1:${staticServer.address().port}`);
  await step('8 static service unavailable', page, async () => {
    await page.locator('#taskbar-save').click(); await saveDialogReady(page, false);
    assert.equal(await page.locator('#save-project-submit').count(), 0); assert.ok(await page.locator('#save-project-other-location').isVisible());
    await screenshot(page, 'static-save.png'); await closeDialog(page, 'save-project-dialog');
    await manager(page); assert.match(await page.locator('#projects-dialog').innerText(), /需要用一键启动打开/);
    assert.ok(await page.locator('#projects-new').isEnabled()); assert.ok(await page.locator('#projects-open-file').isEnabled());
    await screenshot(page, 'static-projects.png');
  });
  const allowedDeveloperMessage = item =>
    (item.type === 'debug' && ['[vite] connecting...', '[vite] connected.'].includes(item.text) && item.url?.endsWith('/@vite/client')) ||
    (item.type === 'warning' && item.text === 'Lit is in dev mode. Not recommended for production! See https://lit.dev/msg/dev-mode for more information.' &&
      item.url?.startsWith('http://127.0.0.1:5180/node_modules/'));
  // User-approved clarification: retain these development notices in full.
  summary.allowedDevelopmentConsole = summary.allConsole.filter(allowedDeveloperMessage);
  summary.unexpectedConsole = summary.console.filter(item =>
    !(item.url?.endsWith('/favicon.ico') && /404/.test(item.text)) && !allowedDeveloperMessage(item));
  assert.deepEqual(summary.unexpectedConsole, [], 'No application errors or other warnings are allowed');
  // All screenshot constraints are evaluated after every screenshot has been generated.
  const sizes = await Promise.all(summary.screenshots.map(async name => ({ name, bytes: (await stat(path.join(out, name))).size })));
  assert.ok(sizes.length <= 10); for (const image of sizes) assert.ok(image.bytes <= 1500000, image.name);
  assert.ok(sizes.reduce((sum, image) => sum + image.bytes, 0) <= 12000000); summary.imageSizes = sizes;
  summary.passed = true;
} catch (error) {
  summary.error = error.stack; console.error(error); process.exitCode = 1;
  if (currentPage) await currentPage.screenshot({ path: path.join(out, 'failure.png') }).catch(() => {});
} finally {
  await browser?.close(); if (dev) await killTree(dev); if (staticServer) await new Promise(resolve => staticServer.close(resolve));
  for (const stream of streams) stream.end(); summary.finishedAt = new Date().toISOString(); await flush();
  await writeFile(path.join(out, 'exit-code.txt'), String(process.exitCode ?? 0) + '\n');
  console.log(`Project-management verification: ${summary.passed ? 'PASS' : 'STOP'}; ${out}`);
}
