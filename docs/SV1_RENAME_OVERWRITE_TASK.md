# SV-1 任务书：改名后保存，不得静默覆盖别处的保存

- 起草：架构师（Claude），2026-12-28；依据 `main @ 5d60ee1`。
- 来源：[代码审查](CODE_REVIEW_2026_12_27.md) 第 1 项。用户 2026-12-28 同意按架构师建议的顺序先做这一项。
- 交付：一个 `fix` 提交推送 `main`，再更新 `ui-preview`；停下等架构师审查。

## 1. 问题与原因

同一项目开在两个窗口：A 有未保存的改动，B 保存了新内容，A 在项目管理里改名，再点顶栏“保存”。B 的内容被 A 的旧内容覆盖，没有任何提示。架构师已在 `5d60ee1` 上复现（见附录 B）。

`projectFileModifiedAt` 的含义是“本窗口最近一次读入或存下的那份内容的版本”。改名没有读入内容，现有的 `renameProjectSession` 却把服务返回的磁盘修改时间写进会话，于是 A 拿着 B 的版本号通过了服务的检查。

这一行为来自架构师自己的规定（[FT-3-2a](FT3_2A_TOPBAR_PROJECTS_TASK.md) §3 第 4 条：“名称与修改时间随之更新”），不是实现错误。本任务书更正该规定。

## 2. 裁定

1. **改名只更新名称，不更新版本。** 文件系统改名不改变文件的修改时间，所以没有冲突时会话里的版本仍等于磁盘版本，照常保存；有冲突时两者不同，服务回 409，进入现有的覆盖提示。
2. **不改服务。** 不给改名接口加版本检查：有冲突时改名本身不丢内容，应当允许。
3. **不改保存对话框，不加新提示和新文字。** 现有对话框已能满足要求：取消（保留未保存的改动）、换名字另存、明确点“覆盖保存”；想要别处的版本，从项目管理重新打开。
4. **Ctrl+S 的时间窗不在本任务内。** 保存对话框打开后、点“保存”前，别处存了新内容，仍会被覆盖。这条沿用 FT-3-2a §15.4 的裁定（单人单机可以接受）：它要求别处的保存正好落在对话框打开的那段时间里；改名这条路径没有时间限制，所以单独修。不要把这个旧行为当成本任务失败，也不要顺手修。

## 3. 要做的

1. `src/actions/projectSession.js` 的 `renameProjectSession`：参数只取 `name`，只派发 `projectName`。加一句注释说明版本为什么不变。
2. `src/views/projectsDialog.js` 不用改。它仍把服务返回值整个传入，多出的字段被忽略。
3. `scripts/validate-project-session-ui.mjs`：加附录 A 的检查，放在最后一项 `Vite service initialization retries…` 之前。不要放在 `management: …` 之后，下一项 `unsaved continuation` 依赖它留下的状态。现有检查的断言一条都不改。
4. `docs/FT3_2A_TOPBAR_PROJECTS_TASK.md` §3 第 4 条，把“当前项目在项目管理里被改名：名称与修改时间随之更新。”改为：

   > 当前项目在项目管理里被改名：名称随之更新，修改时间保持不变（2026-12-28 由 [SV-1](SV1_RENAME_OVERWRITE_TASK.md) 更正；原规定连修改时间一起更新，会让旧窗口覆盖别处的保存）。

5. `docs/NEXT_TASK.md` 末尾加一行：“SV-1：改名后保存不再静默覆盖别处的保存，见 SV1_RENAME_OVERWRITE_TASK。”

## 4. 范围

- 允许改：`src/actions/projectSession.js`（只改 `renameProjectSession`）、`scripts/validate-project-session-ui.mjs`（只加一项）、上面两份文档、本文件（放入 `docs/`，填 §8）、§7 的截图目录。
- 其他文件都不改，包括 `tools/local-service/`、`saveProjectDialog.js`、`projectsDialog.js`、翻译表。
- 不处理代码审查里的其他各项，包括同在这个文件里的 `configureProjectSession` 别名。
- 工作区里已有的未提交改动和未跟踪文件（如纹理页改动、`PBR/`）保持原样，不提交、不回滚。只逐个暂存本任务的文件。

## 5. 验收

检查、浏览器验收和构建都在只含本任务改动的干净副本里运行，副本放在 `AGENTS.md` §6 的归档目录，不要用带有其他未提交改动的工作区。

1. **先证明检查有效**：只加检查、不改 `projectSession.js`，运行一次 `npm run validate:project-session-ui`。预期只有新检查失败，信息为 `rename must not adopt a version this window never read`，其余 17 项通过。
2. **改完再运行**：18/18 通过。
3. 以下各运行一次，全部退出 0：`validate:fabric-bake-service`、`validate:project-load-lifecycle`、`validate:fabric-summary`、`validate:event-driven-render`、`npm run build`。不跑全量 validate。
4. **浏览器验收**（Windows、Chrome、开发服务器）。`KNITSCAPE_PROJECTS_DIR` 指向归档目录里的临时文件夹（绝对路径），放入 `public/current-SOP.knitscape` 的副本，命名为 Demo。用两个独立的浏览器上下文 A、B。读数前等纱线表 `data-pending="false"` 且请求已返回；磁盘针数从项目包重新读出。

   | 步骤 | 操作 | 预期 | 磁盘预览针数 |
   |---|---|---|---|
   | 1 | A、B 都打开 Demo；A 把预览针数改为 43，不保存 | A 显示未保存 | Demo 48 |
   | 2 | B 改为 57，点顶栏保存 | 200 | Demo 57 |
   | 3 | A 把 Demo 改名为 Demo2，关闭项目管理 | 改名成功，A 仍为 43、未保存 | Demo2 57 |
   | 4 | A 点顶栏保存 | **409**，出现覆盖提示，按钮为“覆盖保存” | Demo2 **57** |
   | 5 | A 点取消 | A 仍为 43、未保存 | Demo2 57 |
   | 6 | A 再点保存，把名称改为 Demo3 后保存 | 200，A 不再显示未保存 | Demo2 57，Demo3 43 |
   | 7 | A 改为 44，点顶栏保存 | 200，不弹对话框 | Demo3 44 |
   | 8 | A 把 Demo3 改名为 demo3（只改大小写），改为 45，点顶栏保存 | 200，不弹对话框 | demo3 45 |

   第 4 步截一张图。

## 6. 停止条件

遇到以下情况，停下，用文档提交回报，不自行变通：

1. 接手时 `origin/main` 不是 `5d60ee1`，且新提交改过 §4 的任何文件；或本文件的 SHA-256 与用户给出的不符。
2. §4 列出的文件在工作区里已有未提交的改动。
3. 在 Windows 上，改名前后服务返回的 `modifiedAt` 不同（新检查里 `renaming must not change the file modification time` 失败）。裁定 1 以“改名不改变修改时间”为前提，架构师只在 Linux 上验证过。
4. 需要改 §4 以外的文件，或改现有检查的断言。
5. §5 任何一项与预期不符。

## 7. 停下点与回报

一个提交：`fix(projects): SV-1 改名后保存不再覆盖别处的保存`，推送 `origin main`。然后从该提交构建并更新 `ui-preview`。不开始下一项任务。

提交正文写明：

- 接手时的 HEAD、本文件的 SHA-256；
- §5 第 1、2 步的通过数和失败信息；
- 第 3 步各项的退出码；
- 第 4 步各步的请求状态和磁盘针数；
- 归档路径；失败、无效和中断的运行也照实列出。

截图缩到宽 800 以内，放 `docs/archive/sv1-rename-overwrite-2026-12-28/`。

## 8. 执行记录（Codex 填写；架构师审查意见追加在此）

### 8.1 2026-12-28 执行与验收

接手时 `main` 与拉取后的 `origin/main` 均为 `5d60ee14417630f3a0fe19f5d56454e2a3718476`。填写本节前，附件 SHA-256 为 `f333dacb0a32ff0c93830bbecbfa2c788edd88fe449d679b2c077583e3648168`。原有 `src/views/fabricTextureWorkbench.js` 改动和 `PBR/` 保留在工作区，未带入验收副本或提交。

`renameProjectSession` 现在只更新名称，保留本窗口上次打开或保存内容的版本。附录 A 的检查放在最后一项 Vite 检查之前。原有断言、服务、对话框和 Ctrl+S 行为均未改动。

在归档内从上述起点建立独立副本，用 Windows、Node.js 20.17.0 和 npm 10.8.2 按 §5 顺序各运行一次，逐项判定后继续。

| 检查 | 本轮结果 | 退出码 |
|---|---|---|
| `validate:project-session-ui`，只加检查 | 17/18，仅新增项失败，`rename must not adopt a version this window never read`。改名不改变文件修改时间的断言已通过 | 1 |
| `validate:project-session-ui`，修复后 | 18/18 | 0 |
| `validate:fabric-bake-service` | 23/23 | 0 |
| `validate:project-load-lifecycle` | 54/54 | 0 |
| `validate:fabric-summary` | (a)–(e) 通过 | 0 |
| `validate:event-driven-render` | 通过 | 0 |
| `npm run build` | 15 个文件，共 3,431,458 字节 | 0 |

Windows Chrome 159.0.8154.113 的两个独立上下文连接同一 Vite 开发服务器。`KNITSCAPE_PROJECTS_DIR` 指向下述归档内的 `08-browser/Projects` 绝对路径，初始文件为 `public/current-SOP.knitscape` 的逐字节副本 `Demo.knitscape`。每次读数前等待相关请求完成、纱线表 `data-pending="false"`、目标界面字段就绪和 DOM 静止，逐步从磁盘重新解包读取 `project.width`。

| 步骤 | 请求与界面 | 磁盘预览针数 |
|---|---|---|
| 1 | A、B 各自探测服务、列出并打开 Demo，GET 均为 200。A 改为 43，显示未保存，未发写请求 | Demo 48 |
| 2 | B 顶栏保存，PUT Demo 200 | Demo 57 |
| 3 | A 改名，POST Demo/rename 200，列表刷新成功，关闭后仍为 43、未保存 | Demo2 57 |
| 4 | A 顶栏保存，PUT Demo2 409 `PROJECT_CHANGED`，显示覆盖提示和“覆盖保存”按钮，见[截图](archive/sv1-rename-overwrite-2026-12-28/step-4-overwrite.png) | Demo2 57 |
| 5 | A 取消，无请求，仍为 43、未保存 | Demo2 57 |
| 6 | A 再点保存，PUT Demo2 409，改名另存 PUT Demo3 200，未保存标记消失 | Demo2 57，Demo3 43 |
| 7 | A 顶栏保存，PUT Demo3 200，未弹窗 | Demo2 57，Demo3 44 |
| 8 | A 仅改大小写，POST Demo3/rename 200，再保存 PUT demo3 200，未弹窗。目录和包名均为小写开头 | Demo2 57，demo3 45 |

上述服务探测和列表 GET 均为 200。A 两次冲突请求携带初次打开时的 `2026-12-28T14:00:18.903Z`。两次改名前后服务返回的 `modifiedAt` 分别保持为 `2026-12-28T14:05:57.384Z` 和 `2026-12-28T14:06:02.882Z`。第 2 步 B 保存的包与第 3 至 8 步 Demo2 的 SHA-256 均为 `32f64de5e19eef197706c86bd804ee8fa72c84965f49fea84b71d55eabfc70b8`。

除 §5.1 预期失败外，验收没有失败、无效、中断或重跑。未运行全量 validate。浏览器记录了 Lit 开发模式提示、一次 `/favicon.ico` 404 和上述两次预期 409，构建提示 `yarnLibrary.js` 同时被静态和动态导入。未触发 §6，按 §7 更新 `ui-preview` 后停下等架构师审查。

原附件、隔离副本、逐项日志、`decisions.txt`、浏览器请求与读数（`08-browser/summary.json`）及原图归档于 `C:/Users/liuchen/Documents/KnitScape/archives/sv1-rename-overwrite-2026-12-28/`。提交后构建和发布记录也写入该目录。

### 8.2 架构师审查（2026-12-29）：通过，结案

- 依据 `main @ de650cf`、`ui-preview @ 6e42205`。
- **架构师自己核对的**：改动 6 个文件，都在 §4 范围内；`renameProjectSession` 只派发 `projectName`；现有断言未动，新增检查与附录 A 一致；§1～§7 与附录同原文一致。云端 Linux 重跑 `project-session-ui` 18/18；双窗口操作中改名后保存得到 409，磁盘保持 57，另存、明确覆盖、只改大小写均正常；从 `de650cf` 构建的产物与 `ui-preview` 逐字节一致；看过第 4 步截图。
- **以执行方为准**：Windows 浏览器验收，改名前后 `modifiedAt` 不变，其余四项检查。
- **保留**：Ctrl+S 保存框打开期间的时间窗沿用 §2 第 4 条裁定，未修。

---

## 附录 A　新增检查

架构师已在隔离副本中运行：`5d60ee1` 原代码上仅此项失败；按 §3 修改后 18/18 通过。可直接使用。

```js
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
```

## 附录 B　架构师的核对记录

环境：云端 Linux，Chrome，Vite 开发服务器，`5d60ee1` 的隔离副本。安装依赖时只把锁文件里一处镜像地址换成 npm 官方源，未进入仓库。

| 操作 | 原代码 | 按 §3 修改后 |
|---|---|---|
| A 改名后点顶栏保存（文件夹项目） | 200，磁盘 57 → **43**，无提示 | 409，磁盘保持 57，出现覆盖提示 |
| 同上（旧式单个 `.knitscape` 文件） | 200，磁盘 57 → **43**，无提示 | 409，磁盘保持 57，出现覆盖提示 |
| 取消后换名另存 | 不会走到这一步 | 两份内容都在，之后普通保存正常 |
| 明确点“覆盖保存” | 不会走到这一步 | 200，磁盘 43 |
| 从项目管理重新打开，选“不保存” | 未测 | 读入 57，之后普通保存正常 |
| 无冲突时只改大小写、连续改名两次，再保存 | 200，不弹对话框 | 200，不弹对话框 |
| Ctrl+S 时间窗（裁定 4，不修） | 磁盘 57 → 43 | 磁盘 57 → 43 |

- 修改后的副本：`project-session-ui` 18/18，`fabric-bake-service` 23/23，`project-load-lifecycle` 54/54，`fabric-summary`、`event-driven-render` 和构建均退出 0。
- 未核对：Windows 上的行为；全量 validate。
- 顺带观察，不处理：A 改名后，仍用旧名的 B 再保存会得到 409；此时对话框没有覆盖提示，直接点“保存”会以旧名新建一个项目。没有内容丢失。
