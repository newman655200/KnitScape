# W1 任务书：机器预览计算移入 Worker，面料纹理页注明计算范围

- 起草：架构师（Claude），2026-11-30；依据仓库 `main @ 286bc8d`（U-4），ui-preview `7f42e15`。
- 状态：**授权 W1-1**（代码 + 检查 + 文档，同一个 `feat` 提交），完成后更新 ui-preview 并停下等架构师复核。
- 用户决定（2026-11-30）：U1+U2 之后先做本任务；面料纹理页按用户组织计算的大改另行立项，本任务只把现有范围写清楚。

---

## 1. 背景（架构师在 ui-preview `7f42e15` 实测，headless Chrome，导入仓库 `public/current-SOP.knitscape`）

最终织物的计算（`computeYarnSimulation`：机器动作 → 纱线路径几何 → 纱长求解）在主线程同步运行。改预览针数 × 行数后，主线程被一次性占住：

| 预览范围 | 主线程最长一次卡顿 |
|---|---|
| 48 × 60（默认） | 未超过 60 ms |
| 96 × 120 | 3.6 s |
| 200 × 200 | 13.1 s |
| 300 × 300 | 32.9 s |
| 500 × 500 | 89.6 s |

在 200 × 200 下只改一个纱长（CPU 采样）：`compute` 共 9.3 s，其中纱长求解约 5.3 s、几何约 4 s；绘制最终织物约 1.5 s。卡顿期间页面不能点、不能滚动，也看不到“正在更新”的提示。

## 2. 范围

**做**

1. 浏览器里，机器预览的计算（几何 + 纱长求解）放进一个 Worker。主线程只做：量画布尺寸、生成机器动作输入（`createSingleJerseyExecutionInput`，含配置错误的判断）、发出任务、收结果、包成快照、绘制。
2. 没有 `Worker` 的环境（Node 里的检查脚本经 Vite SSR 运行 `runSimulation`）沿用现在的同步路径，行为不变。
3. 面料纹理（实验）页：写明“只按纬平针计算”，平铺默认改为 8 × 8（§3.6）。

**不做**

- 不改计算结果：同样的输入，Worker 路径与同步路径的快照必须逐项相同（§4 检查）。
- 不改求解与几何算法：`src/simulation/yarnLengthSolver.js`、`yarnPathGeometry.js`、`ProcessModel.js`、`YarnModel.js`、`Pattern.js`、`src/domain/`、`src/fabricForm/`、`src/fabricTexture/` 不改。
- 不改绘制：绘制仍在主线程（200 × 200 约 1.5 s 的绘制卡顿保留，只记录）。
- 不新增界面元素（不加“停止”按钮）；等待期间的显示沿用 U-2 已有的待更新状态（最终织物变淡 + “正在更新”提示、每路纱线表的待更新显示、机器动作演示在待更新时不显示操作预览）。
- 不改项目文件格式，不加 i18n 键。

## 3. 设计要求

### 3.1 拆出纯数据函数

`src/simulation/computeYarnSimulation.js` 新增导出 `computeYarnSimulationData(args)`：参数与 `computeYarnSimulation` 相同，返回现在传给 `createSimulationSnapshot` 的那个对象（不经只读包装）。`computeYarnSimulation(args)` 改为 `createSimulationSnapshot(computeYarnSimulationData(args))`，其余代码逐字不动。返回对象必须能被 `structuredClone`（不含函数、Proxy、类实例方法依赖）；如果发现某个字段不能复制，停下报告（停止条件 3），不要自行改字段。

### 3.2 Worker 模块

新增 `src/simulation/yarnSimulationWorker.js`（模块 Worker，写法同 `fabricTextureWorkbench.js` 的 `new Worker(new URL(...), { type: "module" })`）。

- 消息 `{ id, args }`，其中 `args.pattern` 以 `{ width, height, pixels }` 传入，Worker 内用 `Bimp.fromJSON` 还原后调用 `computeYarnSimulationData`。其余参数是普通数据，原样传。
- 成功回 `{ id, data }`；失败回 `{ id, error: { name, message, stack } }`。
- 处理函数单独导出为纯函数（例如 `handleYarnSimulationJob(message)`），检查脚本在 Node 里直接调用它。

### 3.3 协调器与生命周期

只有一类后台任务：**机器预览计算**。规则如下（同一条规则只写在这里）：

| 事件 | 处理 |
|---|---|
| 计算输入改变（现有清单：预览针数 / 行数、纱线库中影响几何的部分、机号、排针、三角、`projectGeneration`、`feedYarnStructureRevision`，即 `coordinator.invalidate()` 返回 true） | 立即进入待更新状态（现有行为）；若有任务在算，**立即终止该 Worker**；沿用现有 150 ms 防抖后发新任务 |
| 外观改变（纱线颜色与贴图、缩放、翻面、`simScale`、`pbrView`、工作区切换、查看纱线、纹理性能档位） | 不终止、不发任务（现有行为） |
| 任务结果到达 | 只有与当前最新输入对应的结果才发布：包快照、更新 `yarnLengthSolverResults` / `previewValidity`、退出待更新、绘制。被取代的任务结果一律丢弃（用任务序号判断，终止与消息竞争时也不能发布旧结果） |
| `stopSimulation()`（离开 Classic / 重新挂载） | 终止 Worker，丢弃未完成任务 |
| 任务出错 | 与同步路径抛错时的状态一致：错误照常报告（`reportError` 或等价方式），协调器保持待更新，不发布部分结果 |
| Worker 无法创建或加载失败（`error` 事件早于任何结果） | 本次任务改用同步路径计算一次，`console.warn` 一次说明原因；之后的任务继续尝试 Worker |

- 空闲的 Worker 复用（模块内的求解结果缓存因此保留）；只有被终止时才重建。
- 画布尺寸在发任务时量取，作为参数传入（现有 `referenceViewport`），不是计算触发条件（现有行为）。
- 同步路径（无 `Worker`）的调用顺序、发布时机、`dispatch` 内容保持现状，现有 52 项检查不得改动断言。

### 3.4 待更新期间

沿用现有显示，不新增文字。要求：待更新期间旧的最终织物和旧的求解结果保留显示（变淡）；`getOperationPreview` 在待更新时返回 `null`（现有行为）；导出项目文件不受影响（只读项目数据）；PBR + 2.5D 页在待更新时显示其现有的待更新状态。

### 3.5 主线程开销（只报告）

在 200 × 200 和 500 × 500 两种范围下，分别对“改预览范围”和“改一个纱长”报告：发任务前主线程准备耗时（含 `createSingleJerseyExecutionInput`）、Worker 内计算耗时、结果到达后主线程反序列化 + 包快照耗时、绘制耗时，以及从发任务到收到结果之间主线程最长间隔。

### 3.6 面料纹理（实验）页

`src/views/fabricTextureWorkbench.js` 与 `src/state.js`：

1. 左栏“组织：纬平针（单面）”所在分组加脚注（`ios-section-footer`，中文，沿用本页只写中文的约定）：**“目前只按纬平针计算，不读取三角座 / 排针设置。”**
2. `fabricTextureView.tileCount` 默认值 4 → 8；步进器范围仍为 2～8。
3. 不改其他文字、计算、导出。

## 4. 验收

新增检查 `validate:yarn-simulation-worker`（validate 52 → 53），纯 Node，至少包含：

- (a) 对 `public/current-SOP.knitscape` 的机器预览输入，在 48 × 60 与 96 × 120 两种范围下：`handleYarnSimulationJob` 的结果经 `structuredClone` 再 `createSimulationSnapshot`，与同步 `computeYarnSimulation` 的快照逐项相同（自写序列化：对象按键顺序、Map 按插入顺序、TypedArray 按元素，比较完整结构）；`copySolverResults` 结果也逐项相同。
- (b) 至少一个含“目标未应用”或“达不到”的纱长输入，同样逐项相同。
- (c) 一个使计算抛错的输入：返回 `error`，`name` 与 `message` 与同步路径抛出的相同。
- (d) 生命周期用假 Worker（注入构造函数）测：连续两次输入改变时第一个 Worker 被终止且其结果不发布；结果晚到（序号旧）不发布；`stopSimulation` 终止 Worker；Worker `error` 事件时回落同步路径且结果与同步一致；外观改变不终止、不发任务。注入方式由执行者定，但生产代码默认使用真实 `Worker`。
- (e) 面料纹理页：SSR 渲染含 §3.6 第 1 条脚注原文；`tileCount` 默认 8。

全量 `npm run validate`（53 项，含 golden-eval）和 `npm run build` 都通过；`golden:fabric-form-solve` 不跑（未改求解路径）。build 报告新增的 Worker 产物文件名与体积。

**范围检查**：§2“不做”中列出的路径无改动；改动文件限于 `computeYarnSimulation.js`（只做 §3.1）、新 Worker 模块、`runSimulation.js` / `simulationCoordinator.js`（及必要时 `simulationPreviewHost.js`）、`fabricTextureWorkbench.js`、`state.js`（只改 tileCount 默认值）、新检查脚本、`package.json`（只加一行 validate 入口）、文档。其他文件需要改时先停下报告。

**浏览器自测（执行者）**：导入 SOP，预览改为 200 × 200 与 500 × 500，计算期间可以滚动、打开菜单，最终织物变淡并显示“正在更新”；计算中再改范围，旧任务被终止、只出最新结果；回报 §3.5 数字。架构师之后在 ui-preview 复核。

## 5. 文档

同一提交里：

- `docs/ARCHITECTURE.md`：在机器预览 / 协调器处写明计算在 Worker 中进行、§3.3 的生命周期表（可引用本任务书）、同步回落路径、绘制仍在主线程。
- `docs/NEXT_TASK.md` 追加一行。
- 不改 `docs/KnitScape_当前功能与算法.md` 的章节标题；不在仓库根目录新增文件或目录。

## 6. 执行步骤

1. 核对 HEAD 为 `286bc8d`、已跟踪文件无改动。附件存 `archives\w1-yarn-simulation-worker-2026-11-30\W1-1\`（不放进仓库工作区），核对 SHA-256 与用户转达的值，不一致就停下，回报第一处不同的行号。
2. 把本文件原样放到 `docs/W1_YARN_SIMULATION_WORKER_TASK.md`，与代码同一提交。
3. 按 §3 实现，按 §4 验收，按 §5 写文档；以一个 `feat` 提交推送 `main`。
4. 用 `npx gh-pages -d dist -b ui-preview --no-history -m "ui-preview <main SHA>"` 更新 ui-preview（不运行 deploy、不写 CNAME、不发布 gh-pages），然后停下等架构师复核。
5. 提交信息写：validate 项数与结果、build 产物（含 Worker）、§3.5 数字、§4 (a)–(e) 结果、改动文件与行数、自定细节、偏离任务书之处。

## 7. 停止条件

1. 附件哈希不一致。
2. 现有检查的断言（含读取源码文本的正则）与本设计冲突、必须改动才能通过：停下，列出检查名、行号和冲突原因，不要放宽或删除断言。
3. 快照数据含不能 `structuredClone` 的内容，或 §4 (a)(b) 不能逐项相同且原因不在执行者自己的实现里：停下报告第一处差异的路径。
4. 执行者自己实现中的错误（检查没过、浏览器自测发现问题）不必停下，修复后继续，并在提交信息里写明。

## 8. 执行记录（Codex 填写；架构师后续裁定和审查意见也原文追加在此）

### 架构师裁定（2026-11-30，W1-1 停止记录 @ df0a940）

1. 结论：停止正确。§3.4 中“旧的求解结果保留显示（变淡）”把一个不存在的行为当成了现有行为，是任务书错误。核对属实：纱长编辑时 action 立即清空 `yarnLengthSolverResults`，表格按当前目标和输入签名匹配结果，`validate-preview-mode-isolation` 要求待更新时结果为 `[]`；另外 `simulationPreviewHost.js` 的 `invalidate()` 会清空画布，最终织物现在也没有被保留。
2. **每路纱线表：沿用现状，不保留旧数值。** 待更新期间表格照旧显示“待更新”提示和待更新脚注，求解值列显示 `—`。§3.4 第一句改为：“待更新期间旧的最终织物保留显示（变淡）；每路纱线表沿用现有的待更新显示，不显示上一份求解数值。”不改 `singleJerseyCamProgram.js`、`feedYarnTable.js`、`yarnLengthSolverFeedback.js`，不改现有断言。
3. **最终织物：保留上一张图。** 计算放进 Worker 后，待更新会持续几秒到一分半钟，画布一直是空白不可接受。修改 `simulationPreviewHost.js`：`invalidate()` 只挂起渲染并把状态设为 pending，**不清空画布**；待更新期间保留最后一次绘制的画面，由现有的 `opacity: 0.35` 变淡；新结果到达后照常重绘。以下情况仍清空：切换工作台模式、`projectGeneration` 改变（现有 `releaseAll`）、计算出错导致没有可用快照、机器配置错误。待更新期间的外观改动（缩放、翻面、查看纱线等）不重绘旧快照，新结果到达后按最新外观绘制。PBR + 2.5D 页同理：保留上一张图，状态行照旧显示等待文字。如果有现有检查要求 `invalidate()` 清空画布，按停止条件 2 停下报告。
4. 文件范围在任务书 §4 的基础上只增加 `simulationPreviewHost.js` 中上一条所需的改动（任务书已列为“必要时”）。其他显示层文件不改。
5. 浏览器自测增加：200 × 200 下改一个纱长后，到结果到达前，最终织物显示旧图（变淡，不是空白）；表格显示待更新、求解值 `—`；结果到达后图和数值一起更新。
6. Worker 的创建在生产代码里必须写成 Vite 能识别的字面形式 `new Worker(new URL("./yarnSimulationWorker.js", import.meta.url), { type: "module" })`；检查脚本的假 Worker 通过注入工厂函数替换，不要让 `Worker` 变成变量。build 后在提交信息里写出 Worker 产物的文件名与体积，确认它是独立文件。
7. 其余要求不变：§3.5 的数字、§4 (a)–(e)、全量 validate 53 项与 build、ui-preview 更新后停下。

### 第二次执行记录（Codex，2026-11-30）

已核对 `main @ df0a940`、已跟踪文件干净和裁定 SHA-256，并从草稿继续实现。§4(a)–(e)、全量 validate 53/53（golden-eval 7/7）和 build 均通过；独立 Worker 为 `yarnSimulationWorker-0fe4bb3a.js`，44,909 bytes。500 × 500 连续计算发生 Chrome renderer OOM，实际浏览器验收未通过；完整耗时、Crashpad 证据和需要调整的传输/快照所有权边界见 [W1_1_MEMORY_STOP_REPORT](W1_1_MEMORY_STOP_REPORT.md)。按 §4 范围限制停止，草稿存 W1-1 归档 `implementation-draft-after-ruling/`，本次只交付文档记录，不交付功能、不更新 ui-preview，等待架构师裁定，不开始后续任务。
