# M2-2c 任务书：最终织物只看组织；界面“坯布”改为“胚布”

- 起草：架构师（Claude），2026-12-14；依据 `main @ f3fca5c`。
- 用户决定：
  - 2026-12-12 12:17～12:22：三角座 / 排针负责编辑；**最终织物只用来看组织**；面料纹理负责外观、尺寸、密度，纱长只在那里起作用。线圈大小统一，不受纱长影响；按纱线区分颜色，粗细只按 D 数大致区分；正 / 反面、“全部纱线”选单、缩放保留；纱线表里每路的纱长求解结果去掉，纱长输入保留。
  - 2026-12-14 02:36（看过效果图）：①用“清空纱长后”的画法（即现在不求解时的基础几何）；②线圈高度不调，主要是让人看组织；③纱长输入框保留，面料纹理出图和原料比例要用。
  - 2026-12-14 00:49：界面上的“坯布”改为“胚布”。
- 交付：一个 `feat` 提交推送 `main`，再更新 ui-preview；停下等架构师审查。不出图、不跑 Blender。

## 1. 最终织物不再按纱长求解

1. `src/simulation/computeYarnSimulation.js`：删掉整段纱长求解（`solveFeedYarnLengths` 调用、`solverResultCache`、`requiredTargets`、`solverInputKey` 及相关变量），每根纱一律用基础几何（`strandGeometry.modelPathByLink` / `resolvedPathByLink`）。快照里不再有 `originalSolverResults`、`previewValidity`。其余字段（含 `yarnLengthMetrics`、`diameterProfiles`、`feedYarnPlies`）不变。
2. **画法不改**：`yarnPathGeometry.js`、`rowLengthLoopModel.js`、`yarnLengthMetrics.js`、渲染器都不改。纱长清空时的 SOP 画面，改后在纱长填满时也必须逐像素相同（§5 第 3 条）。
3. 删除文件：`src/simulation/yarnLengthSolver.js`、`src/simulation/previewValidity.js`、`src/views/yarnLengthSolverFeedback.js`、`src/views/yarnLengthDetailsSheet.js`。
4. 删除引用：`src/state.js` 的 `yarnLengthSolverResults`、`previewValidity`；`src/components/runSimulation.js` 里写这两个字段与 `copySolverResults` 的部分；`src/actions/singleJerseyCamProgram.js` 四处清空这两个字段的写法；`src/simulation/simulationSnapshot.js` 里读 `originalSolverResults` 的部分；Worker 里只为求解存在的代码（如有）。
5. **纱线表**（`src/views/feedYarnTable.js`）：去掉“模型求解”一列、表头上方的求解状态胶囊（“纱长求解已收敛 n / m”等）和点开的详情表。纱线、输入方式、纱长输入（含“实测 × 牵伸”）、勾选、快速勾选、批量设置纱长都保留，行为不变。表下说明 `iosFeed.footer` 改为：“纱长用于面料纹理出图和原料比例；最终织物只表示组织，线圈大小统一。”（四种语言同步改写）
6. 翻译：删掉只被上面删除的代码用到的键（`yarnSolver.*`、`iosFeed.solved`、`iosFeed.validated` 等），四种语言一起删；仍有人用的键不删。
7. 最终织物面板下方的说明文字、正 / 反面、“全部纱线”选单、缩放都不动。面料纹理页、`src/fabricGeometry/**`、`src/domain/fabricBakeInput.js`（含原料比例与胚布换算）不动。

## 2. 界面“坯布”改为“胚布”

1. `src/i18n/translations.js` 简体与繁体里含“坯”的 18 处文字（`fabricBake.greige`、`widthIn`、`yardWeight`、`greigeHelp`、`sizeHelp1`、`sizeHelp2`、`sizeHelp4`、`hint.YARN_LENGTH_MISSING`、`YARN_LENGTH_DENSITY_MISMATCH`，各两种语言）把“坯”改成“胚”，其他字不动。
2. `src/domain/fabricBakeExport.js` 第 8 行 CLO 贴图包说明里的两个“坯布”改成“胚布”。
3. **不改**：`src/fabricGeometry/lengthSizing.js` 第 131 行的 `lengthUsage`（`scripts/fixtures/fabric-yarn-length-size/sizing.mjs` 第 204 行断言它，且它进几何摘要）；代码里的 `greige` 等标识符；英文、越南语；`docs/`。
4. 改完 `grep -rn "坯" src` 只应剩 `lengthSizing.js` 第 131 行。

## 3. 检查脚本的处理

`grep -rln` 求解相关名字（`yarnLengthSolver`、`solveFeedYarnLengths`、`previewValidity`、`yarnLengthSolverResults`、`originalSolverResults`、`yarnLengthSolverFeedback`、`yarnLengthDetailsSheet`、`ios-solver`、`data-solver`、`yarnSolver.`）在 `f3fca5c` 的 `scripts/` 下命中 32 个文件。按下面三类处理：

1. **整个删除**（只测求解，求解没了就没有对象），并从 `package.json` 删掉对应的 `validate:*` 行，validate 由 59 项变为 56 项：
   - `scripts/validate-yarn-length-solver.mjs`
   - `scripts/validate-yarn-length-failure-integration.mjs`
   - `scripts/validate-yarn-length-result-integration.mjs`
   - 另删不在 validate 里的 `scripts/browser-yarn-length-feedback.mjs`。
2. **只删改求解相关的断言**，其余断言一字不动：命中的其余 `validate-*.mjs`、`scripts/lib/yarn-simulation-observation.mjs`、`scripts/browser-yarn-length-batch.mjs`、`scripts/browser-yarn-length-structure.mjs`。
   - 原来断言“填了纱长就会求解 / 路径改变 / 状态为 VALIDATED 等”的地方，改为断言新行为：**填不填纱长，最终织物的路径都相同**；纱长输入本身的校验、保存、批量设置照旧断言。
   - 原来统计求解调用次数的（如 `validate-preview-mode-isolation`、`validate-yarn-simulation-characterization`），改为断言调用次数为 0 或删掉这一项。
   - 两个夹具 `scripts/fixtures/root-cause-regression.json`、`spandex-length-semantics-results.json`：还有检查用到就留，只删其中求解结果字段的比较；没人用了就删除。
3. **新增断言**（放进 `validate-yarn-simulation-characterization.mjs`，不新增脚本）：
   - SOP：纱长全填与全部清空，两次 `computeYarnSimulation` 的 `yarnStrands` 各路径逐项相同；
   - `src/` 下不再出现 `yarnLengthSolver`、`solveFeedYarnLengths`、`previewValidity`、`originalSolverResults`；
   - 纱线表渲染结果里没有“模型求解”列和求解状态胶囊，纱长输入框仍在。
- 每一处断言的删改都在执行记录里列成表：文件、原断言（摘要）、处理（删 / 改成什么）、理由。**不在本节范围内的断言要改才能通过时，停下回报**（§6）。

## 4. 范围

- 允许改：§1、§2 列出的源文件；`styles.css`（只删求解胶囊、求解按钮、详情表专用的规则）；§3 列出的脚本与夹具；`package.json`（只删 §3 第 1 条的 3 行）；本任务文档、`docs/FT3_4B_COLOR_PICKER_TASK.md`（只追加原文一）、`docs/NEXT_TASK.md`。
- 允许删除：§1 第 3 条的 4 个源文件、§3 第 1 条的 4 个脚本、§3 第 2 条中没人用的夹具。
- 不改：`src/fabricGeometry/**`、`src/fabricTexture/**`、`tools/**`、面料纹理页、项目文件格式、纱线库。

## 5. 验证

1. 全量 `npm run validate`（56 项）与 `npm run build` 通过。
2. `grep` 残留检查：§3 第 3 条第 2 项；§2 第 4 条。
3. **画面不变的对照**（浏览器，Chrome，开发服务器）：
   - 在 `f3fca5c` 上打开“把 SOP 各路纱长清空”的项目包（`public/current-SOP.knitscape` 的复制件，`feeds[].yarns[]` 去掉 `lengthInputMode`、`relaxedLengthCmPer100Needles`、`draftRatio`，`yarnLengthCmPer100Needles` 设 0），最终织物默认视图截面板区域图 X0。
   - 在本任务代码上打开**原样的** SOP（纱长都在），同样截图 X1。X1 与 X0 逐像素相同（或解码后各通道最大差 ≤ 1、不同像素 ≤ 0.1%，按 FT-3-0 §8.4 的 8 位口径）。
   - 本任务代码上，改第 1 路主纱纱长 23 → 25：最终织物不变；左侧“本布概要”的原料比例跟着变；面料纹理页的结果标为过期。
4. 浏览器验收截图（每张 ≤ 500 KB，放 `docs/archive/m2-2c-final-fabric-2026-12-14/`）：
   - `01-sop.jpg`：SOP 三角座 / 排针页全页，纱线表没有“模型求解”列和求解胶囊，最终织物为统一线圈；
   - `02-feed-table.jpg`：纱线表局部，主纱“直接给目标”、氨纶“实测 × 牵伸”输入都在，批量设置纱长能打开；
   - `03-greige.jpg`：面料纹理页尺寸依据选“胚布”，三个输入框标题为“胚布幅宽”“胚布码重”。

## 6. 停止条件

1. HEAD、附件哈希不符；工作区有未提交改动。
2. §5 第 3 条画面对照超出口径。
3. 需要改 §4 以外的文件；或 §3 第 2 条以外的断言要改才能通过。
4. 删掉求解后，面料纹理页或 `src/fabricGeometry/**` 的任何检查失败。
5. 以上之外的问题按最接近本文件意图的方式处理，在执行记录里逐条列为“偏离任务书”。

## 7. 停下点

一个 `feat: M2-2c 最终织物只看组织，界面坯布改为胚布` 提交推送 `main`（含原文一的追加、本文件与执行记录、截图、`NEXT_TASK.md` 末尾一行：“M2-2c：最终织物只看组织（去掉纱长求解），界面坯布改为胚布，见 M2_2C_FINAL_FABRIC_TASK。”），然后更新 ui-preview，停下等架构师审查。提交信息写：validate 项数与结果、build、删除的文件清单、§3 的断言处理表摘要（每类多少处）、§5 第 3 条对照结果、偏离之处。

## 8. 执行记录（Codex 填写；架构师审查意见原文追加在此）

### 8.1 2026-12-14 按 §6 第 3 条停止，待裁定浏览器输入检查的修改范围

§3 第 1 条要求删除 `scripts/browser-yarn-length-feedback.mjs`。保留的 [输入检查第 4 行](../scripts/browser-yarn-length-input.mjs#L4) 从该文件静态导入三个函数。删除后，输入检查在执行任何浏览器操作前就会加载失败。修复需要改动 §4 以外的文件和 §3 第 2 条以外的断言。

接手时 `main` 和 `origin/main` 均为 `f3fca5c3005b9f10246e9a6d95287824b785cbf2`，已跟踪文件无改动。未跟踪项为已有的 `PBR/` 和本次附件。附件移入归档前后 SHA-256 均与用户提供的 `1506c7cc277e097e73b9705fe896c570040812341e4bd24063fa2761c1003c03` 一致。原文一已追加到 FT-3-4b §6.2，原文二保留至本节标题。

#### 范围核对与复现

- 在接手提交上按 §3 的关键词检索，确实命中 32 个文件。按模块路径反查另见三个导入方，分别是 `batch.mjs`、`structure.mjs` 和 `input.mjs`（文件名前缀均为 `browser-yarn-length-`）。前两个在 §3 第 2 条内。第三个使用带连字符的文件名和 `data-preview-validity`，未命中该组关键词，也未单独列入。
- `scope-01` 在仓库外原样复制接手提交的输入脚本，逐字节核对一致，目录中不放待删模块。Node v20.17.0 加载一次，退出 1，报 `ERR_MODULE_NOT_FOUND`，缺失模块为 `browser-yarn-length-feedback.mjs`。这是隔离复现，仓库中的两个文件均未改动。该脚本不在 `npm run validate` 中，全量检查无法检出这处断链。
- 仅迁移导入仍会遇到[第 18 行](../scripts/browser-yarn-length-input.mjs#L18)等待已删除的状态胶囊，以及[第 34～36 行](../scripts/browser-yarn-length-input.mjs#L34)要求目标已收敛并应用、[第 86～89 行](../scripts/browser-yarn-length-input.mjs#L86)比较 27 的求解值等问题。

#### 请架构师裁定

建议将 `scripts/browser-yarn-length-input.mjs` 补入 §3 第 2 条和 §4。允许把仍需使用的读表、行菜单和输入模式操作集中放在该脚本中，供批量与结构检查复用。只调整相应导入、求解状态等待和求解断言，保留输入校验、清空、切换模式及牵伸换算等检查。仍按原要求删除反馈脚本，无需新增文件。

本次只提交三份文档。未改源码、脚本、夹具或断言，未采集 X0/X1 或验收截图，未跑 `npm run validate`、`npm run build`、出图或 Blender，未更新 `ui-preview`。等待裁定。

本机归档位于 `C:/Users/liuchen/Documents/KnitScape/archives/m2-pattern-derivation-2026-12-09/M2-2c/`。其中 `scope-01/` 保存命中清单、导入关系、脚本副本、输出、退出码和判定。
