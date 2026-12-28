import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { mkdir, writeFile, readFile, utimes } from 'node:fs/promises';
import { homedir, tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';
import { rendered } from './fixtures/project-session-ui/render.mjs';
import { prepareProjects } from './fixtures/project-session-ui/projects.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const archive = process.env.KNITSCAPE_TEST_CACHE_DIR ?? (process.platform === 'win32'
  ? join(homedir(), 'Documents/KnitScape/archives/ft3-blender-page-2026-12-05/FT-3-2a') : join(tmpdir(), 'knitscape-ft3-2a'));
const out = join(archive, `validator-${new Date().toISOString().replace(/[:.]/g, '-')}-${process.pid}`);
await mkdir(out, { recursive: true });
const results = [], timers = new Map(), listeners = new Map(), downloads = [], alerts = [], requests = [], fileInputs = [];
const listenerOptions = new Map();
let timerId = 0, unavailable = false, holdPut = null;
const realFetch = globalThis.fetch;
globalThis.Path2D = class {};
globalThis.devicePixelRatio = 1;
const node = () => ({ style: {}, getBoundingClientRect: () => ({ width: 640, height: 480 }),
  getContext: () => ({ clearRect() {}, save() {}, restore() {}, stroke() {} }),
  focus() {}, select() {}, scrollIntoView() {}, querySelector: () => null, close() {}, hidePopover() {}, matches: () => false });
const nodes = new Map();
globalThis.window = { innerWidth: 1600, location: { search: '' }, alert: text => alerts.push(text),
  btoa: value => Buffer.from(value, 'binary').toString('base64'),
  setTimeout(fn) { timers.set(++timerId, fn); return timerId; }, clearTimeout(id) { timers.delete(id); },
  addEventListener(type, fn, options) { if (!listeners.has(type)) listeners.set(type, new Set()); listeners.get(type).add(fn); listenerOptions.set(fn, options); },
  removeEventListener(type, fn) { listeners.get(type)?.delete(fn); } };
globalThis.document = { createTreeWalker: () => ({}), documentElement: { lang: '', style: { setProperty() {} } },
  addEventListener() {}, removeEventListener() {}, querySelector: () => null, querySelectorAll: () => [],
  getElementById(id) { if (!nodes.has(id)) nodes.set(id, node()); return nodes.get(id); },
  body: { appendChild() {} }, createElement(tag) { const attrs = {}; const element = { style: {}, clicks: 0, setAttribute(k,v) { attrs[k] = v; },
    click() { this.clicks++; if (tag === 'a') downloads.push(attrs); }, remove() {} };
    if (tag === 'input') fileInputs.push(element); return element; } };
const read = file => readFileSync(join(root, file), 'utf8');
const sleep = ms => new Promise(done => setTimeout(done, ms));
async function waitFor(predicate, label) {
  const started = Date.now();
  while (!await predicate()) { assert.ok(Date.now() - started < 15000, `Timed out: ${label}`); await sleep(10); }
}
async function flush() {
  for (let round = 0; round < 30; round++) {
    const jobs = [...timers.values()]; timers.clear(); jobs.forEach(fn => fn());
    await Promise.resolve(); await sleep(0);
    if (!timers.size) return;
  }
  assert.fail('Application timers did not settle');
}
async function check(name, run) {
  const item = { name, startedAt: new Date().toISOString() }; results.push(item);
  try { await run(); item.pass = true; console.log('PASS: ' + name); }
  catch (error) { item.pass = false; item.error = error.stack; console.error('FAIL: ' + name + '\n' + error.stack); }
  await writeFile(join(out, 'results.json'), JSON.stringify(results, null, 2));
}
const projectsDirectory = join(out, 'Projects');
const previousDirectory = process.env.KNITSCAPE_PROJECTS_DIR;
process.env.KNITSCAPE_PROJECTS_DIR = projectsDirectory;
let server, runtime;
try {
  await prepareProjects(projectsDirectory, root);
  server = await createServer({ root, cacheDir: join(out, 'vite-cache'), logLevel: 'silent',
    server: { host: '127.0.0.1', port: 0, strictPort: true } });
  await server.listen();
  const base = `http://127.0.0.1:${server.httpServer.address().port}`;
  globalThis.fetch = async (url, options = {}) => {
    if (unavailable && String(url).startsWith('/api/')) throw new TypeError('Injected offline service');
    if (String(url).startsWith('/api/')) {
      assert.equal(new Headers(options.headers).get('X-KnitScape-Api'), '1');
      requests.push({ url: String(url), method: options.method ?? 'GET' });
      if (options.method === 'PUT' && holdPut) await holdPut;
    }
    return realFetch(new URL(url, base), options);
  };
  const [state, session, importers, exporters, codec, taskbar, save, projects, unsaved, client, names, translations] = await Promise.all([
    '/src/state.js', '/src/actions/projectSession.js', '/src/actions/importers.js', '/src/actions/exporters.js',
    '/src/actions/projectPackage.js', '/src/views/taskbar.js', '/src/views/saveProjectDialog.js',
    '/src/views/projectsDialog.js', '/src/views/unsavedChangesDialog.js', '/src/actions/localServiceClient.js',
    '/src/domain/projectName.js', '/src/i18n/translations.js',
  ].map(file => server.ssrLoadModule(file)));
  const current = () => state.GLOBAL_STATE;
  let serializations = 0;
  session.initializeProjectSession({ getProjectData: () => { serializations++; return exporters.getProjectData(); }, getState: current, dispatch: state.dispatch,
    subscribe: syncState => state.StateMonitor.register([() => ({ syncState })]) });
  const bar = () => rendered(taskbar.taskbar());
  const saving = () => rendered(save.saveProjectDialog());
  const listing = () => rendered(projects.projectsDialog());
  const unsavedView = () => rendered(unsaved.unsavedChangesDialog());
  const inputName = value => saving().find('save-project-name').fire('input', { value });
  const saveNow = () => saving().find('save-project-submit').fire('click');
  const saveReady = () => waitFor(() => saving().controls.some(item => item.attrs.id === 'save-project-submit' &&
    !Object.hasOwn(item.attrs, 'disabled')), 'save listing and validation completed');
  const putCount = () => requests.filter(row => row.method === 'PUT').length;
  const openSave = async () => { await save.openSaveProjectDialog(); };
  const closeSave = () => saving().find('save-project-dialog').fire('close');
  const closeProjects = () => listing().find('projects-dialog').fire('close');
  const menu = (name, action) => {
    const cards = [...listing().markup.matchAll(/data-project-name="([^"]+)"/g)].map(match => match[1]);
    const index = cards.indexOf(name); assert.ok(index >= 0, `card ${name}`);
    return listing().find(`projects-${action}-${index}`).fire('click');
  };
  const openCard = name => {
    const control = listing().controls.find(item => item.attrs['data-project-open'] === name);
    assert.ok(control, `open card ${name}`); return control.fire('click');
  };

  await check('topbar: one three-option navigation, five labeled actions, compact labels, project capsule', () => {
    const source = read('src/views/taskbar.js');
    assert.match(source, /id:\s*"workspace-navigation"/);
    assert.doesNotMatch(source, /(?:workbench-mode-controls|fabric-mode-controls)/);
    assert.match(bar().markup, /未命名项目/);
    for (const compact of [false, true]) {
      const view = rendered(taskbar.taskbar({ compact }));
      const labels = ['projects','new','save','settings','fullscreen'].map(key => translations.translations['zh-CN'][`taskbar.${key}`]);
      const actions = view.controls.filter(item => item.tag === 'button' && labels.includes(item.attrs['aria-label']));
      assert.equal(actions.length, 5);
      for (const [index, action] of actions.entries()) {
        assert.equal(action.attrs['aria-label'], labels[index]); assert.equal(action.attrs.title, labels[index]);
        assert.equal(action.text, compact ? '' : labels[index]);
      }
    }
    let writes = [];
    state.StateMonitor.register([() => ({ syncState: (_, keys) => writes.push(keys) })]);
    for (const workbenchMode of ['classic2d','fabricTexture']) for (const workspaceMode of ['machine','yarns']) {
      state.dispatch({ workbenchMode, workspaceMode });
      const radios = bar().controls.filter(item => item.attrs.role === 'radio');
      assert.equal(radios.length, 3);
      assert.deepEqual(radios.filter(item => item.attrs['aria-checked'] === 'true').map(item => item.text),
        [translations.translations['zh-CN'][`workspace.${workbenchMode === 'fabricTexture' ? 'fabricTexture' : workspaceMode}`]]);
      for (const [index, target] of ['machine','yarns','fabricTexture'].entries()) {
        const before = current(); writes = []; const calls = requests.length;
        radios[index].fire('click');
        assert.equal(requests.length, calls, 'switching performs no service action');
        assert.equal(writes.length, 1, 'switching dispatches exactly once');
        assert.deepEqual(writes[0].sort(), target === 'fabricTexture' ? ['workbenchMode'] : ['workbenchMode','workspaceMode']);
        assert.equal(current().workbenchMode, target === 'fabricTexture' ? target : 'classic2d');
        assert.equal(current().workspaceMode, target === 'fabricTexture' ? before.workspaceMode : target);
        for (const key of Object.keys(before).filter(key => !['workbenchMode','workspaceMode'].includes(key)))
          assert.equal(current()[key], before[key], `navigation preserves ${key}`);
      }
    }
    state.dispatch({ workbenchMode: 'classic2d', workspaceMode: 'machine' });
    session.completeProjectSession({ name: 'Named project', location: 'external' });
    assert.match(bar().markup, /Named project/);
    state.dispatch({ previewNeedleCount: 41 });
    assert.match(bar().markup, /未保存/); assert.match(bar().markup, /class="ios-project-dirty-dot"/);
    assert.match(read('styles.css'), /#FF9500/i);
    importers.newPattern();
  });

  await check('session: startup/new/value equality, snapshot during save, null baseline and beforeunload', () => {
    session.resetProjectSession(); assert.equal(session.isProjectDirty(), false);
    const count = serializations;
    session.isProjectDirty(); session.captureProjectSnapshot(); state.dispatch({ simScale: 2 }); session.isProjectDirty();
    assert.equal(serializations, count, 'unchanged saved references reuse canonical comparison even across UI changes');
    assert.equal(listeners.get('beforeunload')?.size ?? 0, 0);
    const original = current().previewNeedleCount;
    state.dispatch({ previewNeedleCount: original + 1 }); session.isProjectDirty();
    assert.equal(session.isProjectDirty(), true); assert.equal(listeners.get('beforeunload')?.size, 1);
    const event = { prevented: false, preventDefault() { this.prevented = true; } };
    [...listeners.get('beforeunload')][0](event); assert.equal(event.prevented, true);
    state.dispatch({ previewNeedleCount: original }); assert.equal(session.isProjectDirty(), false);
    state.dispatch({ previewNeedleCount: original }); assert.equal(session.isProjectDirty(), false);
    state.dispatch({ needleArrangementInputs: [...current().needleArrangementInputs] }); assert.equal(session.isProjectDirty(), false);
    assert.equal(listeners.get('beforeunload')?.size ?? 0, 0);
    const snapshot = session.captureProjectSnapshot(); state.dispatch({ previewNeedleCount: original + 1 });
    session.completeProjectSession({ name: 'snapshot', location: 'external' }, snapshot.text);
    assert.equal(session.isProjectDirty(), true, 'edits while writing remain unsaved');
    session.invalidateProjectSession(); assert.equal(session.isProjectDirty(), true);
    importers.newPattern(); assert.equal(session.isProjectDirty(), false); assert.equal(current().projectName, null);
  });

  await check('real SOP load remains clean after queued simulation and import timers finish', async () => {
    runtime = await server.ssrLoadModule('/src/components/runSimulation.js');
    state.StateMonitor.register([runtime.runSimulation()]);
    const bytes = await readFile(join(root, 'public/current-SOP.knitscape'));
    assert.equal(await importers.loadProjectFile(new File([bytes], 'SOP.knitscape')), true);
    assert.equal(session.isProjectDirty(), false);
    await flush();
    assert.equal(timers.size, 0); assert.equal(session.isProjectDirty(), false);
    assert.equal(current().projectName, 'SOP'); assert.equal(current().projectLocation, 'external');
    assert.ok(runtime.getCurrentSimulationSnapshots().machine?.yarnPathLinks.length > 0, 'actual deferred computation completed');
  });

  await check('shared pure project-name rules, encoding, service errors', () => {
    for (const value of ['中文项目','valid name','a.b','A'.repeat(120)]) assert.equal(names.validateProjectName(value).ok, true, value);
    for (const value of ['', '..','a/b','CON','con.txt','end.','x'.repeat(130),'已删除']) {
      const result = names.validateProjectName(value); assert.equal(result.ok, false, value); assert.ok(result.reason);
    }
    assert.equal(names.sameProjectName('AbC','aBc'), true);
    assert.match(read('tools/local-service/projects.mjs'), /from ['"]\.\.\/\.\.\/src\/domain\/projectName.js['"]/);
    for (const code of ['INVALID_NAME','PROJECT_EXISTS','PROJECT_NOT_FOUND','PAYLOAD_TOO_LARGE','INVALID_PROJECT'])
      assert.doesNotMatch(client.serviceErrorText({ code }), /projectService\./);
    assert.match(client.serviceErrorText({ code: 'NETWORK_ERROR' }), /NETWORK_ERROR/);
    assert.equal(client.serviceErrorText({ code: 'INVALID_PROJECT', details: { code: 'PROJECT_NEEDS_NEWER_VERSION' } }),
      translations.translations['zh-CN']['alerts.projectNeedsNewerVersion']);
  });

  await check('save: new file, ordinary current-file overwrite=1, changed file, explicit overwrite, invalid name', async () => {
    await save.saveCurrentProject(); inputName('新 项目'); await saveNow();
    await waitFor(() => current().projectName === '新 项目', 'saved session');
    assert.equal(current().projectLocation, 'projects'); assert.ok(current().projectFileModifiedAt);
    assert.equal(session.isProjectDirty(), false);
    const file = join(projectsDirectory, '新 项目', '新 项目.knitscape'), first = await readFile(file);
    state.dispatch({ previewNeedleCount: 43 });
    const expectedModifiedAt = current().projectFileModifiedAt;
    await save.saveCurrentProject(); await waitFor(() => !current().projectExporting, 'ordinary save finish');
    assert.equal(saving().controls.some(item => item.attrs.id === 'save-project-submit'), false);
    const directQuery = new URL(requests.filter(row => row.method === 'PUT').at(-1).url, base).searchParams;
    assert.equal(directQuery.get('overwrite'), '1'); assert.equal(directQuery.get('expectedModifiedAt'), expectedModifiedAt);
    assert.notDeepEqual(await readFile(file), first, 'ordinary save must update actual file');
    const opened = await codec.readProjectPackage(new Blob([await readFile(file)]));
    try { assert.equal(opened.project.width, 43); } finally { opened.registry.clear(); }
    const externalDate = new Date(Date.now() + 60000); await utimes(file, externalDate, externalDate);
    await save.saveCurrentProject(); assert.match(saving().markup, /id="save-project-overwrite-warning"/);
    assert.ok(saving().markup.includes(externalDate.toLocaleString('zh-CN'))); closeSave();
    await openSave(); inputName('SOP');
    assert.match(saving().markup, /id="save-project-overwrite-warning"/);
    assert.equal(saving().find('save-project-submit').text, '覆盖保存');
    const sopItem = (await client.listProjects()).find(item => item.name === 'SOP');
    assert.ok(saving().markup.includes(new Date(sopItem.modifiedAt).toLocaleString('zh-CN')),
      'overwrite warning includes existing modification time');
    await saveNow(); await waitFor(() => current().projectName === 'SOP', 'explicit overwrite');
    assert.ok(requests.filter(row => row.method === 'PUT').at(-1).url.endsWith('?overwrite=1'));
    await projects.openProjectsDialog(); listing().find('projects-save-as').fire('click'); await saveReady();
    assert.equal(saving().find('save-project-name').attrs.value, 'SOP');
    inputName('CON'); assert.ok(Object.hasOwn(saving().find('save-project-submit').attrs, 'disabled')); closeSave();
  });

  await check('save: post-list race returns 409 without overwriting and double click sends one PUT', async () => {
    await openSave(); inputName('Race');
    const blob = await codec.createProjectPackage(exporters.getProjectData());
    await client.saveProject('Race', blob); const file = join(projectsDirectory,'Race','Race.knitscape'), before = await readFile(file);
    const count = putCount(); await saveNow();
    assert.equal(putCount(), count + 1); assert.deepEqual(await readFile(file), before);
    assert.match(saving().markup, /id="save-project-overwrite-warning"/); closeSave();
    await openSave(); inputName('Single request');
    let release; holdPut = new Promise(resolve => { release = resolve; });
    const count2 = putCount(), first = saveNow(); let second;
    try {
      await waitFor(() => putCount() === count2 + 1, 'held request');
      assert.ok(Object.hasOwn(saving().find('save-project-submit').attrs, 'disabled'));
      assert.match(saving().find('save-project-submit').text, /正在保存/);
      second = saveNow(); await Promise.resolve();
      assert.equal(putCount(), count2 + 1);
      state.dispatch({ previewNeedleCount: current().previewNeedleCount + 1 });
    } finally { holdPut = null; release(); await Promise.allSettled([first, second]); }
    assert.equal(putCount(), count2 + 1, 'the second click cannot send a delayed duplicate request either');
    assert.equal(session.isProjectDirty(), true, 'an edit made during a real pending write remains unsaved');
  });

  await check('other location: picker result filename, AbortError, download fallback and offline-only UI', async () => {
    let written = null, closed = false;
    window.showSaveFilePicker = async () => ({ name: 'Picker result.knitscape', createWritable: async () => ({
      write: async blob => { written = blob; }, close: async () => { closed = true; } }) });
    await openSave(); inputName('Suggested'); await saving().find('save-project-other-location').fire('click');
    assert.ok(written instanceof Blob); assert.equal(closed, true); assert.equal(current().projectName, 'Picker result');
    assert.equal(current().projectLocation, 'external'); assert.equal(session.isProjectDirty(), false);
    const before = current().projectName;
    window.showSaveFilePicker = async () => { throw Object.assign(new Error('cancel'), { name: 'AbortError' }); };
    await openSave(); await saving().find('save-project-other-location').fire('click');
    assert.equal(current().projectName, before); assert.doesNotMatch(saving().markup, /role="alert"|AbortError/); closeSave();
    delete window.showSaveFilePicker;
    await openSave(); inputName('Download'); await saving().find('save-project-other-location').fire('click');
    assert.equal(downloads.at(-1).download, 'Download.knitscape'); assert.equal(current().projectName, 'Download');
    unavailable = true; await openSave();
    assert.match(saving().markup, /只能用|只能使用/); assert.ok(saving().find('save-project-other-location'));
    assert.equal(saving().controls.some(control => control.attrs.id === 'save-project-submit'), false); closeSave();
    let offlineNew = 0;
    await projects.openProjectsDialog({ onNew: () => { offlineNew++; } });
    assert.match(listing().markup, /项目管理需要用一键启动打开/);
    for (const id of ['projects-new','projects-open-file']) assert.equal(Object.hasOwn(listing().find(id).attrs, 'disabled'), false);
    const generation = current().projectGeneration;
    listing().find('projects-new').fire('click');
    assert.equal(offlineNew, 1); assert.equal(current().projectGeneration, generation);
    await projects.openProjectsDialog(); listing().find('projects-open-file').fire('click');
    const offlinePicker = fileInputs.at(-1); assert.ok(offlinePicker);
    offlinePicker.files = [new File([await readFile(join(root,'public/current-SOP.knitscape'))], 'Offline SOP.knitscape')];
    await offlinePicker.onchange({ target: offlinePicker });
    await waitFor(() => current().projectName === 'Offline SOP', 'offline upload'); await flush();
    assert.equal(current().projectLocation, 'external'); assert.equal(session.isProjectDirty(), false);
    unavailable = false;
  });

  await check('project cards: preview/cam/unreadable/stale/current; dates and sizes', async () => {
    // Inject observable dates and a large corrupt file: these are UI fixtures, not real project facts.
    const now = new Date(2026,11,7,15,30);
    const dates = [['Current preview',new Date(2026,11,7,8,9),'今天 08:09'],
      ['Stale preview',new Date(2026,11,6,8,9),'昨天 08:09'],
      ['SOP',new Date(2026,5,3,8,9),'06-03 08:09'],['Unreadable',new Date(2025,5,3,8,9),'2025-06-03']];
    await writeFile(join(projectsDirectory,'Unreadable.knitscape'), Buffer.alloc(1.5 * 1024 ** 2));
    const camFixture = await codec.readProjectPackage(await client.readProject('SOP'));
    try {
      camFixture.project.singleJerseyCamProgram.tracks[0][0] = 'M';
      await client.saveProject('SOP', await codec.createProjectPackage(camFixture.project, camFixture.registry), { overwrite: true });
    } finally { camFixture.registry.clear(); }
    for (const [name,date] of dates) await utimes(name === 'SOP' ? join(projectsDirectory,name,name+'.knitscape') : join(projectsDirectory,name+'.knitscape'),date,date);
    await projects.openProjectsDialog();
    const list = await client.listProjects();
    assert.equal(list.find(item => item.name === 'Current preview').thumbnail, 'preview');
    assert.equal(list.find(item => item.name === 'Current preview').bakeStale, false);
    assert.equal(list.find(item => item.name === 'Stale preview').bakeStale, true);
    assert.equal(list.find(item => item.name === 'SOP').thumbnail, 'cam');
    assert.equal(list.find(item => item.name === 'Unreadable').readable, false);
    const cardMarkup = (name, view = listing()) => {
      const marker = view.markup.indexOf(`data-project-name="${name}"`);
      assert.ok(marker >= 0, `rendered article ${name}`);
      return view.markup.slice(view.markup.lastIndexOf('<article',marker),view.markup.indexOf('</article>',marker)+10);
    };
    await waitFor(() => ['Current preview','Stale preview'].every(name => /<img\b[^>]*src="blob:/.test(cardMarkup(name))), 'actual preview image elements');
    const camCard = cardMarkup('SOP'), operations = list.find(item => item.name === 'SOP').camPreview.flat();
    assert.equal((camCard.match(/data-operation=/g) ?? []).length, operations.length);
    for (const [operation,color] of [['K','#FFFFFF'],['T','#FF9500'],['M','#C7C7CC']]) {
      assert.ok(operations.includes(operation), `fixture must render ${operation}`);
      assert.match(camCard,new RegExp(`style="background:${color}"\\s+data-operation="${operation}"`));
    }
    assert.match(camCard, /未出图/);
    assert.ok(cardMarkup('Unreadable').includes(list.find(item => item.name === 'Unreadable').error.code));
    const dated = rendered(projects.projectsDialog({ now }));
    for (const [name,,expectedDate] of dates) {
      const item = list.find(item => item.name === name), content = cardMarkup(name,dated);
      const expectedSize = item.size >= 1024 ** 2 ? `${(item.size / 1024 ** 2).toFixed(1)} MB` : `${Math.round(item.size / 1024)} KB`;
      assert.ok(content.includes(`${expectedDate} · ${expectedSize}`), `${name} rendered date and size`);
    }
    assert.match(cardMarkup('Unreadable',dated), /1\.5 MB/);
    assert.match(listing().markup, /面料预览/); assert.match(listing().markup, /已过期/); assert.match(listing().markup, /无法读取/);
    const cards = [...listing().markup.matchAll(/data-project-name="([^"]+)"/g)].map(match => match[1]);
    assert.deepEqual(cards, list.map(item => item.name), 'cards preserve service modification sort');
    const bad = cards.indexOf('Unreadable');
    assert.equal(listing().controls.some(item => item.attrs.id === `projects-rename-${bad}`), false);
    assert.equal(listing().controls.some(item => item.attrs.id === `projects-copy-${bad}`), false);
    assert.ok(listing().find(`projects-delete-${bad}`));
    assert.ok(Object.hasOwn(listing().controls.find(item => item.attrs['data-project-open'] === 'Unreadable').attrs, 'disabled'));
    const currentCard = list.find(item => item.name === 'Current preview');
    session.completeProjectSession({ name: currentCard.name, location: 'projects', modifiedAt: 'stale-time' });
    assert.match(listing().markup, /project-card-current/); assert.match(listing().markup, /project-badge-current/);
    assert.equal(session.isCurrentProject(currentCard), false);
    assert.equal(session.isCurrentProject(currentCard, { checkModifiedAt: false }), true);
    for (const [date, expected] of [[new Date(2026,11,7,8,9),'今天 08:09'],[new Date(2026,11,6,8,9),'昨天 08:09'],
      [new Date(2026,5,3,8,9),'06-03 08:09'],[new Date(2025,5,3,8,9),'2025-06-03']])
      assert.equal(projects.formatProjectModifiedAt(date.toISOString(),'zh-CN',now), expected);
    assert.equal(projects.formatProjectSize(2 * 1024), '2 KB'); assert.equal(projects.formatProjectSize(1.5 * 1024 ** 2), '1.5 MB');
    closeProjects();
  });

  await check('open other file uses actual upload callback and new retains its confirmation flow', async () => {
    session.resetProjectSession(); await projects.openProjectsDialog();
    listing().find('projects-open-file').fire('click');
    const picker = fileInputs.at(-1); assert.ok(picker, 'actual upload input created');
    picker.files = [new File([await readFile(join(root,'public/current-SOP.knitscape'))], 'External SOP.knitscape')];
    await picker.onchange({ target: picker });
    await waitFor(() => current().projectName === 'External SOP', 'external file session');
    await flush(); assert.equal(session.isProjectDirty(), false); assert.equal(current().projectLocation, 'external');
    let newConfirmations = 0;
    await projects.openProjectsDialog({ onNew: () => { newConfirmations++; } });
    const previous = current().projectGeneration;
    listing().find('projects-new').fire('click');
    assert.equal(newConfirmations, 1); assert.equal(current().projectGeneration, previous, 'manager invokes confirmation without directly clearing project');
    const keyboard = await server.ssrLoadModule('/src/events/keypressEvents.js');
    keyboard.addKeypressListeners();
    assert.ok([...listeners.get('keydown')].every(listener => listenerOptions.get(listener)?.capture === true),
      'save shortcut must capture input/dialog events before their stopPropagation handlers');
    for (const modifier of ['ctrlKey','metaKey']) {
      let prevented = 0;
      for (const listener of listeners.get('keydown')) listener({ key: 's', [modifier]: true, target: { tagName: 'INPUT' }, preventDefault() { prevented++; } });
      assert.equal(prevented,1);
      await waitFor(() => saving().controls.some(item => item.attrs.id === 'save-project-submit' && !Object.hasOwn(item.attrs,'disabled')), 'keyboard save dialog ready');
      closeSave();
    }
    state.dispatch({ showSettings: true });
    let nativeDialogCloses = 0, escapePrevented = 0;
    const nativeDialog = { open: true, close() { nativeDialogCloses++; } };
    for (const listener of listeners.get('keydown')) listener({ key: 'Escape', target: { closest: () => nativeDialog },
      preventDefault() { escapePrevented++; } });
    assert.equal(current().showSettings, false, 'Escape retains settings close behavior even with a native dialog');
    assert.equal(nativeDialogCloses, 0, 'global Escape does not duplicate native dialog closing');
    assert.equal(escapePrevented, 0, 'global Escape leaves the native dialog default action available');
    for (const listener of listeners.get('keydown')) listener({ key: 'Escape', target: { closest: () => null } });
    assert.equal(current().showSettings, false, 'Escape outside a dialog still closes settings');
  });

  await check('unsaved open: cancel/discard/direct save, landing state and session identity', async () => {
    const edited = current().previewNeedleCount + 1;
    state.dispatch({ previewNeedleCount: edited }); await projects.openProjectsDialog(); openCard('Current preview');
    unsavedView().find('unsaved-changes-dialog').fire('close');
    assert.equal(current().previewNeedleCount, edited);
    const beforeOpen = current().projectGeneration;
    openCard('Current preview'); unsavedView().find('unsaved-discard').fire('click');
    await waitFor(() => current().projectGeneration > beforeOpen && current().projectName === 'Current preview', 'discard then open');
    assert.deepEqual([current().workbenchMode,current().workspaceMode,current().projectLocation], ['classic2d','machine','projects']);
    await flush(); assert.equal(session.isProjectDirty(), false);
    state.dispatch({ previewNeedleCount: current().previewNeedleCount + 1 }); await projects.openProjectsDialog(); openCard('SOP');
    await unsavedView().find('unsaved-save').fire('click');
    await waitFor(() => current().projectName === 'SOP', 'direct save then open');
    assert.equal(saving().controls.some(item => item.attrs.id === 'save-project-submit'), false);
    await flush(); assert.equal(session.isProjectDirty(), false);
  });

  await check('management: case-only/current rename, repeated copies, delete-current invalidates baseline', async () => {
    await projects.openProjectsDialog(); menu('SOP','rename');
    listing().find('project-rename-name').fire('input', { value: 'sop' }); await listing().find('project-rename-submit').fire('click');
    await waitFor(() => current().projectName === 'sop', 'case rename');
    assert.ok(current().projectFileModifiedAt); assert.equal(session.isProjectDirty(), false);
    menu('sop','copy'); await waitFor(async () => (await client.listProjects()).some(item => item.name === 'sop 副本'), 'first copy');
    await waitFor(() => listing().markup.includes('sop 副本'), 'first copy refresh');
    menu('sop','copy'); await waitFor(async () => (await client.listProjects()).some(item => item.name === 'sop 副本 2'), 'second copy');
    await waitFor(() => listing().markup.includes('sop 副本 2'), 'second copy refresh');
    menu('sop','delete'); await listing().find('project-delete-submit').fire('click');
    await waitFor(() => current().projectLocation === null, 'delete current');
    assert.equal(current().projectFileModifiedAt, null); assert.equal(session.isProjectDirty(), true);
    assert.match(bar().markup, /未保存/);
    assert.equal((await client.listProjects()).some(item => item.name === 'sop'), false);
    closeProjects();
  });

  await check('unsaved continuation: picker abort preserves continuation, actual save failure cancels it', async () => {
    let continued = 0;
    unsaved.requestUnsavedChanges(() => { continued++; });
    unsavedView().find('unsaved-save').fire('click'); await saveReady();
    window.showSaveFilePicker = async () => { throw Object.assign(new Error('picker cancelled'), { name: 'AbortError' }); };
    await saving().find('save-project-other-location').fire('click');
    assert.equal(continued, 0); assert.doesNotMatch(saving().markup, /role="alert"/);
    await saveNow(); assert.equal(continued, 1, 'system picker cancellation keeps the still-open save dialog continuation');
    delete window.showSaveFilePicker;
    state.dispatch({ previewNeedleCount: current().previewNeedleCount + 1 });
    unsaved.requestUnsavedChanges(() => { continued++; });
    const alertCount = alerts.length;
    unavailable = true; unsavedView().find('unsaved-save').fire('click');
    await waitFor(() => !current().projectExporting, 'direct save failure'); unavailable = false;
    assert.equal(continued, 1); assert.equal(alerts.length, alertCount + 1);
    await openSave(); inputName('Recovered save'); await saveNow();
    assert.equal(current().projectName, 'Recovered save');
    assert.equal(continued, 1, 'saving after a prior real failure does not revive the cancelled open operation');
  });

  // FT-3-2a-1: control the browser activation boundary and the actual file-read
  // promise; no timeout approximates activation expiry and uploadFile is not mocked.
  const replaceNavigator = value => {
    const previous = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
    Object.defineProperty(globalThis, 'navigator', { configurable: true, value });
    return () => {
      if (previous) Object.defineProperty(globalThis, 'navigator', previous);
      else delete globalThis.navigator;
    };
  };
  const assertManagerBusy = busy => {
    const view = listing();
    assert.match(view.markup, new RegExp(`id="projects-list"[^>]*aria-busy="${busy}"`));
    for (const id of ['projects-new', 'projects-open-file'])
      assert.equal(Object.hasOwn(view.find(id).attrs, 'disabled'), busy, `${id}: busy=${busy}`);
    const done = view.controls.find(control => control.attrs['aria-label'] === translations.translations['zh-CN']['projects.done']);
    assert.ok(done, 'manager completion button is rendered');
    assert.equal(Object.hasOwn(done.attrs, 'disabled'), busy, `completion button: busy=${busy}`);
    let cancelled = 0;
    view.find('projects-dialog').fire('cancel', { event: { preventDefault() { cancelled++; } } });
    assert.equal(cancelled, busy ? 1 : 0, `native Escape prevention: busy=${busy}`);
  };

  await check('FT-3-2a-1: real delayed save continuation checks expired activation before creating a file chooser', async () => {
    const activation = { isActive: true }, restoreNavigator = replaceNavigator({ userActivation: activation });
    const inputCount = fileInputs.length;
    let releaseSave, savingTask;
    try {
      session.resetProjectSession();
      state.dispatch({ previewNeedleCount: current().previewNeedleCount + 1 });
      await projects.openProjectsDialog();
      listing().find('projects-open-file').fire('click');
      assert.equal(fileInputs.length, inputCount, 'dirty project first asks whether to save');
      const beforePut = putCount(), savedName = current().projectName;
      holdPut = new Promise(resolve => { releaseSave = resolve; });
      savingTask = unsavedView().find('unsaved-save').fire('click');
      await waitFor(() => putCount() === beforePut + 1, 'real save request is waiting');
      assert.equal(fileInputs.length, inputCount, 'file chooser cannot start before save completion');
      activation.isActive = false;
      holdPut = null; releaseSave(); await savingTask;
      await waitFor(() => fileInputs.length > inputCount || listing().markup.includes('已保存。请再点一次'), 'post-save open continuation ran');
      assert.equal(current().projectName, savedName);
      assert.equal(session.isProjectDirty(), false, 'save succeeded before activation is checked');
      assert.equal(fileInputs.length, inputCount, 'expired activation must not even create a chooser input');
      assert.match(listing().markup, /已保存。请再点一次/);
      assertManagerBusy(false);
    } finally {
      holdPut = null; releaseSave?.(); await Promise.allSettled([savingTask]);
      for (const input of fileInputs.slice(inputCount)) input.oncancel?.();
      closeSave(); closeProjects(); restoreNavigator();
    }
  });

  await check('FT-3-2a-1: active or unavailable activation API allows chooser without locking while no event arrives', async () => {
    for (const supported of [true, false]) {
      const restoreNavigator = replaceNavigator(supported ? { userActivation: { isActive: true } } : {});
      const inputCount = fileInputs.length;
      let opening;
      try {
        session.resetProjectSession(); await projects.openProjectsDialog();
        opening = listing().find('projects-open-file').fire('click');
        assert.equal(fileInputs.length, inputCount + 1, supported ? 'active gesture opens chooser' : 'missing activation API preserves chooser behavior');
        assert.equal(fileInputs.at(-1).clicks, 1, 'actual uploadFile clicks the chooser exactly once');
        assertManagerBusy(false);
        // Deliberately do not dispatch change or cancel. Browsers without the
        // cancel event must still let the user close the manager at this point.
        await Promise.resolve(); assertManagerBusy(false);
        closeProjects();
        assert.equal(listing().controls.some(control => control.attrs.id === 'projects-open-file'), false,
          'manager closes even though the picker promise has not settled');
      } finally {
        for (const input of fileInputs.slice(inputCount)) input.oncancel?.();
        await Promise.allSettled([opening]); closeProjects(); restoreNavigator();
      }
    }
  });

  await check('FT-3-2a-1: selected file locks synchronously until its real asynchronous import finishes', async () => {
    const restoreNavigator = replaceNavigator({ userActivation: { isActive: true } });
    const inputCount = fileInputs.length, beforeAlerts = alerts.length;
    let releaseRead, readingTask, opening;
    const source = JSON.stringify({ width: 7, height: 9, yarnLibrary: [], singleJerseyCamProgram: null,
      needleArrangement: [], needleArrangementInputs: ['', '', '', ''], machineGauge: 32 });
    const deferredRead = new Promise(resolve => { releaseRead = resolve; });
    try {
      session.resetProjectSession(); await projects.openProjectsDialog();
      opening = listing().find('projects-open-file').fire('click');
      assert.equal(fileInputs.length, inputCount + 1); assertManagerBusy(false);
      let reads = 0;
      const file = new File([source], 'Selected deferred.json', { type: 'application/json' });
      Object.defineProperty(file, 'text', { value() { reads++; return deferredRead; } });
      const picker = fileInputs.at(-1); picker.files = [file];
      const previousGeneration = current().projectGeneration;
      readingTask = picker.onchange({ target: picker });
      assert.equal(reads, 1, 'real loadProjectFile has started reading the selected file');
      assertManagerBusy(true);
      assert.equal(current().projectGeneration, previousGeneration, 'held read has not loaded a project yet');
      await Promise.resolve(); assertManagerBusy(true);
      releaseRead(source); await readingTask; await opening; await flush();
      assert.equal(alerts.length, beforeAlerts, 'controlled valid JSON imported without an alert');
      assert.equal(current().projectName, 'Selected deferred');
      assert.equal(current().projectLocation, 'external');
      assert.deepEqual([current().previewNeedleCount, current().previewCourseCount], [7,9]);
      assert.equal(session.isProjectDirty(), false);
      assert.equal(listing().controls.some(control => control.attrs.id === 'projects-open-file'), false, 'successful import closes the manager');
      await projects.openProjectsDialog(); assertManagerBusy(false);
    } finally {
      releaseRead(source); await Promise.allSettled([readingTask]);
      for (const input of fileInputs.slice(inputCount)) input.oncancel?.();
      await Promise.allSettled([opening]); closeProjects(); restoreNavigator();
    }
  });

  await check('FT-3-2a-1: empty offline save name has no error and downloads untitled; online validation remains', async () => {
    try {
      importers.newPattern(); unavailable = true; await openSave();
      assert.equal(saving().find('save-project-name').attrs.value, '');
      assert.doesNotMatch(saving().markup, /id="save-project-name-error"/);
      assert.equal(saving().find('save-project-name').attrs['aria-invalid'], 'false');
      assert.notEqual(saving().find('save-project-name').attrs['aria-describedby'], 'save-project-name-error');
      assert.equal(Object.hasOwn(saving().find('save-project-other-location').attrs, 'disabled'), false);
      inputName('CON');
      assert.match(saving().markup, /id="save-project-name-error"/);
      assert.equal(saving().find('save-project-name').attrs['aria-invalid'], 'true');
      assert.equal(Object.hasOwn(saving().find('save-project-other-location').attrs, 'disabled'), true);
      inputName(''); assert.doesNotMatch(saving().markup, /id="save-project-name-error"/);
      await saving().find('save-project-other-location').fire('click');
      assert.equal(downloads.at(-1).download, '未命名项目.knitscape');
      assert.equal(current().projectName, '未命名项目'); assert.equal(current().projectLocation, 'external');
      unavailable = false; await openSave(); inputName('');
      assert.match(saving().markup, /id="save-project-name-error"/);
      assert.match(saving().markup, /请输入项目名称/);
      assert.equal(saving().find('save-project-name').attrs['aria-invalid'], 'true');
      assert.equal(saving().find('save-project-name').attrs['aria-describedby'], 'save-project-name-error');
      assert.equal(Object.hasOwn(saving().find('save-project-submit').attrs, 'disabled'), true);
    } finally { unavailable = false; closeSave(); }
  });

  await check('rename keeps the version of the content this window holds, so another save is not overwritten', async () => {
    const widthOf = async name => {
      const opened = await codec.readProjectPackage(await client.readProject(name));
      try { return opened.project.width; } finally { opened.registry.clear(); }
    };
    const modifiedAtOf = async name => (await client.listProjects()).find(item => item.name === name)?.modifiedAt;
    const rename = async (from, to) => {
      await projects.openProjectsDialog(); menu(from, 'rename');
      listing().find('project-rename-name').fire('input', { value: to });
      await listing().find('project-rename-submit').fire('click');
      await waitFor(() => current().projectName === to, `rename to ${to}`); closeProjects();
    };
    const saveAs = async (name, width) => {
      state.dispatch({ previewNeedleCount: width });
      await openSave(); inputName(name); await saveNow();
      await waitFor(() => current().projectName === name, `save ${name}`);
    };
    // No conflict: rename, then an ordinary save needs no confirmation.
    await saveAs('Rename clean', 48);
    const before = await modifiedAtOf('Rename clean');
    state.dispatch({ previewNeedleCount: 45 }); await rename('Rename clean', 'Rename clean 2');
    assert.equal(await modifiedAtOf('Rename clean 2'), before, 'renaming must not change the file modification time');
    assert.equal(session.isProjectDirty(), true);
    await save.saveCurrentProject();
    assert.equal(await widthOf('Rename clean 2'), 45); assert.equal(session.isProjectDirty(), false);
    // Conflict: another window saves 57 while this one holds an unsaved 43, then this one renames.
    await saveAs('Rename conflict', 48);
    const held = current().projectFileModifiedAt;
    state.dispatch({ previewNeedleCount: 57 });
    await client.saveProject('Rename conflict', await codec.createProjectPackage(exporters.getProjectData()), { overwrite: true });
    state.dispatch({ previewNeedleCount: 43 });
    await rename('Rename conflict', 'Rename conflict 2');
    assert.equal(current().projectFileModifiedAt, held, 'rename must not adopt a version this window never read');
    await save.saveCurrentProject();
    assert.equal(new URL(requests.filter(row => row.method === 'PUT').at(-1).url, base).searchParams.get('expectedModifiedAt'), held);
    assert.equal(await widthOf('Rename conflict 2'), 57, 'the other window\'s save survives');
    assert.match(saving().markup, /id="save-project-overwrite-warning"/);
    assert.equal(current().previewNeedleCount, 43); assert.equal(session.isProjectDirty(), true);
    inputName('Rename conflict 3'); await saveNow();
    await waitFor(() => current().projectName === 'Rename conflict 3', 'save under another name');
    assert.equal(await widthOf('Rename conflict 2'), 57); assert.equal(await widthOf('Rename conflict 3'), 43);
    assert.equal(session.isProjectDirty(), false);
  });

  await check('Vite service initialization retries after one injected import failure', async () => {
    let attempts = 0, handler;
    const configSource = read('vite.config.js').replace(/import \{ defineConfig \} from "vite";/, '')
      .replace('export default defineConfig', 'return defineConfig').replace('import("./tools/local-service/service.mjs")', 'loadService()');
    const config = new Function('defineConfig','loadService',configSource)(value => value, async () => {
      if (++attempts === 1) throw new Error('Injected first-load failure');
      return { createLocalService: () => ({ handle(req,res) { res.writeHead(200); res.end('ready'); } }) };
    });
    config.plugins[0].configureServer({ config: { root }, httpServer: null,
      middlewares: { use(fn) { handler = fn; } } });
    const request = () => new Promise(resolve => {
      let status; handler({ url: '/api/service' }, { writeHead(value) { status = value; }, end(body) { resolve({ status, body }); } }, () => assert.fail('unexpected next'));
    });
    const originalError = console.error; console.error = () => {};
    try { assert.equal((await request()).status, 500); assert.equal((await request()).status, 200); assert.equal(attempts,2); }
    finally { console.error = originalError; }
  });
} catch (error) {
  results.push({ name: 'validator setup', pass: false, error: error.stack }); console.error(error.stack);
} finally {
  runtime?.stopSimulation(); await server?.close(); globalThis.fetch = realFetch;
  if (previousDirectory === undefined) delete process.env.KNITSCAPE_PROJECTS_DIR; else process.env.KNITSCAPE_PROJECTS_DIR = previousDirectory;
  await writeFile(join(out,'results.json'), JSON.stringify(results,null,2));
  await writeFile(join(out,'requests.json'), JSON.stringify(requests,null,2));
}
console.log(`Project session UI: ${results.filter(item => item.pass).length}/${results.length}; evidence ${out}`);
if (results.some(item => !item.pass)) process.exitCode = 1;
