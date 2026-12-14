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

### 8.2 架构师裁定原文

架构师裁定（2026-12-14）：`scripts/browser-yarn-length-input.mjs` 补入 §3 第 2 条和 §4。

1. 原来从 `browser-yarn-length-feedback.mjs` 导入、现在还要用的读表、行菜单、输入模式操作，可以搬进 `browser-yarn-length-input.mjs`；`browser-yarn-length-batch.mjs`、`browser-yarn-length-structure.mjs` 改为从这里导入。
2. 只调整这些导入、对求解状态胶囊的等待、以及要求“收敛 / 已应用 / 求解值”的断言（如第 18、34～36、86～89 行）。输入校验、清空、切换输入方式、牵伸换算等检查全部保留。
3. `browser-yarn-length-feedback.mjs` 照原要求删除；不新增文件。
4. 这个脚本里每一处断言的删改，同样列进 §3 的处理表。
5. 其余照原任务书执行。本段由 Codex 原文追加为 §8.2，随 `feat` 提交。

### 8.3 2026-12-14 按裁定继续执行

收到 §8.2 裁定时本地和远端 `main` 均为 `1ad5fee`，仅有原有未跟踪目录 `PBR/`。首次查询远端时连接重置，使用本机代理核对成功。`f3fca5c..1ad5fee` 只改了 §8.1 所列三份文档。复核归档附件 SHA-256 与 §8.1 相同，§8.2 来自用户本次消息。FT-3-4b 审查原文和本任务书已随停止回报推送，本次接续追加。

#### 实现与边界

- 最终织物按各纱线的原有直径配置直接使用基础模型路径和显示路径。去掉按纱长反求圈高、求解缓存、快照与状态中的求解结果和有效性。保留几何指标、只读快照、Worker 和现有预览刷新机制。改纱长仍可能触发一次机器快照刷新，最终路径不变。
- 纱线表直接调用原有 `resolveYarnLengthInput`。去掉求解列、状态胶囊与详情，把计算中标记 `data-pending` 保留在表头。四语脚注已更新。`yarnSolver.target` 仍用于目标输入的辅助标签和批量对话框，四语保留。
- 简繁体共 18 条界面文字以及 CLO 说明两处改用“胚布”。`src/` 唯一保留的“坯”在 `fabricGeometry/lengthSizing.js:131`。§3 指定的四个求解标识在 `src/` 文件名与内容中均为零。未修改机器执行规则、几何算法、渲染器、面料纹理页、原料比例与尺寸换算、项目格式、纱线库或工具。
- 移除 §1 的四个源文件、§3 的四个脚本和不再引用的 `scripts/fixtures/root-cause-regression.json`。保留 `spandex-length-semantics-results.json`，仍用 A-old8 未应用旧解的八个氨纶槽核对基础路径独立积分值。项目包排除历史字段的检查和禁止渲染器调用求解器的检查仍适用，`validate-pbr-persistence.mjs`、`validate-yarn-simulation-modules.mjs` 无须修改。

#### Chrome 158 开发服务器验收

五次独立启动的 `capture.json` 均为 `success=true`，`errors` 为空。使用 1600 × 1080 视口、设备像素比 1、中文界面。通过项目对话框打开文件，等 16 槽输入值、计算结束、正面及全部纱线、画布绘制、字体和 DOM 静止后截图。切换面料纹理时另等签名、图像加载和提示，切换胚布时核对选中项和三个输入标签。各组按 8 位 RGBA 比较整个默认面板，含标题、控制区与说明。每次结果和判定分别归档。

| 运行 | 操作 | 观察结果 |
| --- | --- | --- |
| `baseline-01` | 在改源码前打开清空 SOP 的副本 | 八路双纱全部清空，得到 X0 |
| `sop-01` | 新代码打开未修改的 `public/current-SOP.knitscape` | 8 个直接目标 23、8 个实测 8、8 个牵伸 3。无求解列或状态胶囊。X1 与 X0 的 PNG 字节相同 |
| `edit-01` | 勾选第 1 路，打开批量设置，取消后将第 1 路主纱 23 改为 25 | 对话框列出两支纱和原输入。最终织物不变，主纱 / 氨纶显示比例从 91.2% / 8.8% 变为 91.3% / 8.7%。尺寸依据选“胚布”，三个标题为“总针数”“胚布幅宽”“胚布码重” |
| `signature-01` | 在已有结果的 G 包上重复第 1 路主纱编辑 | 结果签名由 `current` 变为 `stale`，页面提示下方是修改前的出图结果。比例变化同上，面板不变 |
| `helpers-01` | 加载裁定后的三个浏览器模块，在真实页面使用迁移后的读表、行菜单、输入方式和快速勾选函数 | 快速勾选单数路并批量填 27，只改 1、3、5、7 路主纱。显示更新 4 处，其他主纱及全部氨纶不变，面板不变。再清空第 1 路主纱，切到实测模式，空值显示“—”，填 8 × 3 显示 24 |

X0 与 X1、第 1 路编辑前后（原 SOP 和 G 各一组）、批量设置前后共四组，每组均为 539 × 996，最大通道差 0，不同像素 0。X0 与 X1 的 SHA-256 均为 `14b90ab8dd3dfe6e36f00f45d5563257177576e420aefbfeac0c2b65e4588089`。

`baseline-01/decision.txt` 初记宽度为 540，复核原始 PNG 与逐像素比较记录后更正为 539。G 包的主纱颜色另设为 `#3d5a88`，只比较 G 自身修改前后，未拿它与原 SOP 作画面对照。

原料比例为现有程序按各路放松长度与线密度加权的界面估计。23 和 8 cm/100 机针来自 SOP，3 为牵伸倍率，25、27 和主纱换算仅作软件编辑测试。原 SOP 未填线密度，主纱 8 tex、氨纶 2.22 tex 为既有角色假设，未实测。这次只核对软件响应，不能据此验证实际面料配比。

[三角座 / 排针全页](archive/m2-2c-final-fabric-2026-12-14/01-sop.jpg) · [勾选后的纱线表](archive/m2-2c-final-fabric-2026-12-14/02-feed-table.jpg) · [胚布尺寸依据](archive/m2-2c-final-fabric-2026-12-14/03-greige.jpg)。分别为 263031、87891、120592 字节。批量弹窗另存于 `edit-01/open-batch.jpg`。

#### 偏离任务书与验证边界

1. X0 使用停止回报提交 `1ad5fee` 下与 `f3fca5c` 完全相同的应用代码。原 SOP 不含已出图结果，无法从有效状态切到过期。面板对照及比例验收仍用指定 SOP，另用 `FT-3-4a/G.knitscape` 验证过期。两包三角程序、八路分纱及纱长相同。
2. 为避免启动 Blender，仅在验收服务进程中隔离 Blender 搜索路径，截图中可能显示未找到 Blender。没有发送出图请求，没有运行 Blender。浏览器记录 Lit 开发模式提示、favicon.ico 404 和验收读取画布时的 Canvas2D 性能提示，无页面脚本异常。
3. §8.2 的三个脚本做了模块加载和部分真实交互验收，未逐条重放三个脚本的全部历史场景。原输入脚本中要求无效草稿触发原生校验的断言按裁定保留，该行为未在本轮单独验收。
4. 范围外的 `README.md` 与 `docs/` 下的 `ARCHITECTURE.md`、`DOMAIN_AUTHORITY.md`、`PROCESS_VALIDATION.md`、`YARN_LENGTH_CONTRACT.md` 留有旧求解说明和指向已删除模块的链接。本次按 §4 保持原文。

#### 验证、提交与发布

- `validate-01` 第一次运行 `npm run validate`，日志有前 42 项完整输出，在第 43 项 `single-jersey-execution-integration` 中断，无总结果和退出码，不计为全量通过。运行中只清理了三角程序操作文件里一行过时的清空状态注释，未更改执行逻辑、验证脚本或预期。中断判定见 `validate-01/interruption.json`。
- `validate-02` 再次核对 HEAD、工作区和附件哈希后，从第 1 项独立重跑 `npm run validate`，56/56 通过，退出 0。面料纱长尺寸、出图格式、面料几何和两项纹理检查均通过，未拼接前次结果。
- 独立检查另计。`characterization-01` 单跑纱线仿真表征检查一次通过。第一次全量检查执行到结构纹理时，`focus-01` 单独执行 16 项相关检查，各一次，16/16 通过。包括纱长输入、批量、分配结构、工艺、机号、材质、经典预览与切换等，逐项清单见归档结果。这些运行不计入全量的 56 项。
- `build-01` 执行一次 `npm run build`，输出目录指定为归档中的 `build-01/site`，退出 0。转换 711 个模块，输出 15 个文件。保留 Vite 对 `yarnLibrary.js` 同时静态与动态导入的提示。
- 仓库外范围检查第一次在读取二进制 logo 时因 UTF-8 解码失败退出 1，未作通过判定。调整外部检查器读取非文本字节的方式后，复查附件原文、翻译、脚本数量、删除清单、截图字节与变更范围通过。未改项目资源。
- 本轮证据与完整日志位于 `C:/Users/liuchen/Documents/KnitScape/archives/m2-pattern-derivation-2026-12-09/M2-2c/`。按 §7 推送 main 后再构建，逐文件核对发布内容，远端结果记录在同目录 `publication.json`。随后停下等架构师审查。

#### 断言处理表

行号以 `f3fca5c` 为准。同一目的的断言、测试准备和观察字段合并列出，按表中每行的主要处理方式计数，共 118 组，删 40 组、改 75 组、增 3 组。整删脚本的检查也在表内。未列为改动的历史字段排除、禁止依赖、输入、保存和批量规则断言继续保留。

| 文件及原行号 | 原断言或检查摘要 | 处理 | 理由 |
| --- | --- | --- | --- |
| `scripts/browser-yarn-length-batch.mjs` 22–29, 78–79, 94, 97, 101, 115, 120, 127, 135, 139, 142, 147, 154, 158 | 等待并核对当前求解状态 | 改，复用输入检查的计算结束与 DOM 稳定等待 | 已无有效性胶囊 |
| `scripts/browser-yarn-length-batch.mjs` 57–61 | 批量写入后逐槽等待四位目标与收敛或不可达状态 | 改，按路和槽等待所有指定输入均为目标值 | 保留批量逐槽核对 |
| `scripts/browser-yarn-length-batch.mjs` 67–68, 78 | 检查初始 23 收敛、已应用且误差达标 | 改，核对四个目标均为 23 | 保留批量操作前的输入基准 |
| `scripts/browser-yarn-length-batch.mjs` 102 | 四路目标 27 另检查收敛并应用 | 删，仅去掉求解检查，保留四路目标检查 | 求解值不再产生 |
| `scripts/browser-yarn-length-batch.mjs` 81, 129, 160 | 零勾选、非法值或选择失效时目标及结果不变 | 改，读表字段改为行身份、模式与参考值，同时比较输入 | 拒绝操作仍须保持各槽不变 |
| `scripts/browser-yarn-length-batch.mjs` 117 | 同路第二槽结果 18 且收敛 | 改，按第 1 路第 2 槽检查输入 18 | 保留未选槽隔离检查 |
| `scripts/browser-yarn-length-batch.mjs` 140–143 | 100 不可达且未应用，未选槽 18 已应用，随后全部不可达 | 改，查指定目标均为 100、未选槽保持 18，补写后全部为 100 | 100 是合法输入，无求解可达性状态 |
| `scripts/browser-yarn-length-feedback.mjs` 65, 87–89, 122 | 等待详情、求解状态并检查未实机验证提示 | 删，随反馈脚本移除 | 详情和状态胶囊已移除，表下注释改写 |
| `scripts/browser-yarn-length-feedback.mjs` 100–105, 115–116, 118–120 | 检查空目标、全收敛、恢复与撤回后无旧结果 | 删，随反馈脚本移除 | 不再产生或保留求解结果 |
| `scripts/browser-yarn-length-feedback.mjs` 107–110, 112–113, 129–132 | 100 不可达但保留输入、部分应用、同路多纱分别反馈 | 删，随反馈脚本移除 | 不再有可达性或应用状态，批量检查仍覆盖 100 与同路隔离 |
| `scripts/browser-yarn-length-feedback.mjs` 133, 136–140, 142, 146–147 | 检查预览说明、详情内容与关闭后状态、设置弹窗点击外部关闭 | 删，随反馈脚本移除 | §3 第 1 条整删，含脚本附带的说明与弹窗断言 |
| `scripts/browser-yarn-length-input.mjs` 17–18, 34, 48, 64, 71, 77, 84, 86, 91, 103, 111, 117, 123, 148, 159, 167, 172, 179 | 逐例等待胶囊显示预期状态及计算结束 | 改，共用读表函数等待 `data-pending="false"` 且全部读数连续两次一致 | 状态胶囊已移除，仍需等待计算和 DOM 稳定 |
| `scripts/browser-yarn-length-input.mjs` 35–36 | 四行目标 23，均收敛且应用 | 改，核对四行、四个输入值均为 23 | 目标由输入框显示 |
| `scripts/browser-yarn-length-input.mjs` 45, 50, 61, 66 | 非法与空草稿、拒绝后原有求解状态及结果不变 | 改，保留行身份、输入方式、换算参考值及拒绝后各目标比较 | 草稿与已提交值分开观察，原有效性、恢复及提示检查保留 |
| `scripts/browser-yarn-length-input.mjs` 72–73, 78–79 | 单个和全部清除后未设置、未应用且无求解值 | 改，查单个输入清空与原提示，全部清除后四框均空 | 清除直接反映在输入框 |
| `scripts/browser-yarn-length-input.mjs` 87–89, 92 | 27 收敛且误差达标，23.14 与四位目标一致 | 改，保留提交值 27 和小数 23.14 不舍入检查 | 求解列已移除 |
| `scripts/browser-yarn-length-input.mjs` 115, 118–119 | 刚切换或仅输入实测值时反馈未完成、无目标 | 改，检查换算输出为 `—` 及缺失倍率为空 | 未完成时输入区显示占位符 |
| `scripts/browser-yarn-length-input.mjs` 126–128 | 反馈列另外显示 8、3、24 且收敛 | 删，保留第 124–125 行原有的 8 × 3 = 24 检查 | 换算输入与输出仍在，重复的反馈列已移除 |
| `scripts/browser-yarn-length-input.mjs` 144–145, 151 | 无效实测或倍率草稿及拒绝后求解反馈不变 | 改，保留草稿无效及行信息比较，拒绝后核对原始输入与参考值 | 读表信息来自输入区和行标识 |
| `scripts/browser-yarn-length-input.mjs` 160–162 | 等积修改后反馈显示 10、2.4、24 的四位数值 | 改，从对应行输入框和换算输出核对 10 × 2.4 = 24 | 等积换算保留，已无四位求解列 |
| `scripts/browser-yarn-length-input.mjs` 180–183 | 切回直接目标后输入空、无倍率且未设置 | 改，仍查输入空且无倍率，核对 `directTarget` 模式 | 旧未设置状态已移除 |
| `scripts/browser-yarn-length-structure.mjs` 16–18, 57, 62, 68–69, 75–76 | 重建、移位、占位时逐槽等待四位目标且收敛 | 改，等待对应路和槽的输入值、计算结束与 DOM 稳定 | 已无求解按钮，保留逐槽目标核对 |
| `scripts/browser-yarn-length-structure.mjs` 40–41 | 拒绝过期批量请求后目标、结果和求解有效性不变 | 改，比较所有输入及行身份、模式和参考值 | 求解有效性已移除，保留防错写检查 |
| `scripts/lib/yarn-simulation-observation.mjs` 5–8, 47–48 | 观察结果包含可变求解副本及有效性 | 改，移除这两个观察字段和导入 | 与实际快照字段一致 |
| `scripts/validate-classic-preview.mjs` 282, 287–290 | 四个求解结果中主纱与氨纶目标为 23、24 | 改，从四个分配逐个解析实际输入并保留原目标比较 | 继续保护包内目标与纱线身份 |
| `scripts/validate-classic-preview.mjs` 355–356 | 快照摘要包含求解与有效性 | 改，仅同步断言说明，仍比较整个快照摘要 | 快照结构去掉两个字段 |
| `scripts/validate-classic2d-ios-ui.mjs` 5–6 | 详情表也参与界面源码检查 | 改，从待检文件中去掉详情表 | 原断言保留，文件已删除 |
| `scripts/validate-classic2d-ios-ui.mjs` 126, 133 | SOP 有效且胶囊显示 16 / 16 | 改，反查渲染内容无模型求解、胶囊或按钮 | 表内 16 行照常检查 |
| `scripts/validate-classic2d-ios-ui.mjs` 262–264 | 拒绝批量操作后结果引用不变 | 删，只移除求解结果引用检查 | 保留三角程序引用不变的检查 |
| `scripts/validate-classic2d-ios-ui.mjs` 267–285 | 错误、迭代上限、路径未应用及无结果时的详情和圆点 | 删，移除该组模拟状态与详情检查 | 相关界面已移除 |
| `scripts/validate-gauge-authority.mjs` 29, 69, 78–86 | 按机号反推求解目标及单位，要求收敛 | 删，去掉求解器调用、收敛和两个换算比较 | 机号、针距、几何量和项目往返检查仍在 |
| `scripts/validate-gauge-authority.mjs` 147–148 | 求解器在计算几何前拒绝非法机号 | 删，去掉求解器入口的异常检查 | 规范化、针距和几何入口的拒绝断言仍在 |
| `scripts/validate-multi-yarn-renderer.mjs` 175–178, 204–208, 216, 224–227, 258–259, 267 | 切纱和结构线开关不求解，不修改结果、状态和其他字段 | 改，去掉求解计数与结果字段，保留路径、材质、输入、指标和几何构建次数 | 显示切换仍需复用原路径 |
| `scripts/validate-multi-yarn-renderer.mjs` 271–274 | 同目标求解一次，两槽各有独立结果 | 改，检查两槽纱线序号 | 相同直径可共用基础几何，槽位仍独立 |
| `scripts/validate-multi-yarn-renderer.mjs` 282–289 | 一至三纱按不同目标收敛到不同高度，模型采纳求解路径 | 改，各例逐项比较全填和全空的模型及绘制路径 | 槽数与颜色保留，纱长不改路径 |
| `scripts/validate-multi-yarn-renderer.mjs` 310–311, 314–315, 318–321 | 23 与 8 交换顺序后，仅收敛槽偏离基础几何 | 改，两个顺序下两槽都等于清空时的模型路径 | 没有单槽应用或失败分支 |
| `scripts/validate-multi-yarn-renderer.mjs` 331, 344 | 缩放命中缓存，五槽合并三种求解输入 | 改，缩放时模型路径不变，五槽逐条检查绘制中心线 | 不再按纱长分组 |
| `scripts/validate-multi-yarn-renderer.mjs` 360, 366–367 | 备用纱和无路输入的求解结果为空，状态为设计预览 | 删，移除空结果与状态检查 | 保留备用材质、槽数、显示和绘制检查 |
| `scripts/validate-multi-yarn-renderer.mjs` 393–407 | 牵伸输入传给求解器，收敛、缓存复用及等积来源切换 | 改，直接解析快照的输入，保留 8 × 3、10 × 2.4 与签名断言，核对模型或显示路径相同 | 牵伸换算由输入层负责 |
| `scripts/validate-multi-yarn-renderer.mjs` 410–412, 418 | 部分和全部缺牵伸时的求解输入、状态与结果数 | 改，检查输入不完整、目标为空及对应基础路径 | 缺牵伸仍保留纱线 |
| `scripts/validate-multi-yarn-renderer.mjs` 423–425 | 直接目标 24 与牵伸目标的求解值相同 | 改，比较所有模型路径 | 两种输入都不改变线圈 |
| `scripts/validate-preview-mode-isolation.mjs` 41, 48, 62, 101, 186 | 计数器要求首次真实求解，随后不再调用 | 删，移除求解插桩和计数，保留其余计算计数 | 已删除求解入口 |
| `scripts/validate-preview-mode-isolation.mjs` 103–109, 133–134 | 切换显示或撤回范围编辑时保持或恢复求解结果及状态 | 删，移除结果与状态引用检查 | 原有快照身份、结构版本和渲染检查仍在 |
| `scripts/validate-preview-mode-isolation.mjs` 195, 198, 206, 210, 214–215 | 改目标、切工作台和撤回编辑时清空与恢复求解结果 | 改，检查逐纱模型路径不变，显示路径等于新视口下的基础路径 | 前面已改变缩放、视口和 DPR |
| `scripts/validate-preview-mode-isolation.mjs` 245, 250, 255 | 装载、错误和空排针时的求解结果与有效性 | 删，移除状态字段检查 | 保留代际、错误与空场景检查 |
| `scripts/validate-project-load-lifecycle.mjs` 406–407, 413–415 | 保存前注入已收敛结果，要求导出排除运行时字段 | 改，取消注入，原导出排除断言不变 | 运行时不再发布求解结果，继续保护项目白名单 |
| `scripts/validate-project-session-ui.mjs` 183 | 以求解结果非空判断延迟计算完成 | 改，核对机器快照中存在路径链接 | 仍需确认 SOP 预览实际完成 |
| `scripts/validate-renderer-material-boundary.mjs` 104 | 材质观察行中记录求解结果 | 改，删除观测字段，未动断言 | 该结果不再返回 |
| `scripts/validate-shared-yarn-computation.mjs` 16–21, 108–120 | 注入路径未应用，断言失败原因与缓存命中后恢复 | 删，移除插桩及应用失败用例 | 基础路径无需求解应用步骤 |
| `scripts/validate-shared-yarn-computation.mjs` 85–89, 95–96 | 双槽分别收敛、不可达、部分有效，仅第二槽保持基础路径 | 改，两槽模型和显示路径均逐项等于基础路径 | 纱长不再影响预览 |
| `scripts/validate-shared-yarn-computation.mjs` 97–102 | 可变求解副本与只读快照隔离 | 删，移除求解副本检查 | 保留快照 Map 的独立防写检查 |
| `scripts/validate-shared-yarn-computation.mjs` 156 | 无 Feed 时状态为设计预览且结果为空 | 删，移除两项求解断言 | 独立指标与分层绘制仍检查 |
| `scripts/validate-single-jersey-cam-editor.mjs` 494–496, 512–516 | 在编辑器源码合集内检查详情表等文件的禁用依赖 | 改，仅从检查输入中去掉详情表，禁用依赖断言不变 | 该文件按 §1 删除 |
| `scripts/validate-single-jersey-execution-integration.mjs` 214–215, 439, 448, 512 | 选择纱线及切换结构线试验保持求解结果引用 | 改，去除替身中的求解字段，验证快照纱线路径集合引用不变 | 仍需保证显示操作不改变计算结果 |
| `scripts/validate-single-jersey-execution-integration.mjs` 361, 550–551 | 机器错误在纱线表显示 INVALID | 改，移除已删模块的替身匹配，检查表中没有求解胶囊和状态属性 | 机器错误仍由最终织物面板报告 |
| `scripts/validate-spandex-process-contract.mjs` 71–77, 82, 84–90 | 16 槽验证、收敛、应用、求解容差及历史 M1、M3、误差、圈高、状态 | 改，按实际输入取值，全填和全空的各纱模型与显示路径逐项比较 | 历史已应用路径不再适用，保留独立积分和工艺输入校验 |
| `scripts/validate-spandex-process-contract.mjs` 93 | 主纱与单纱对照的求解长度、M3、圈高一致 | 改，保留独立积分 M3 比较 | 其余为求解结果 |
| `scripts/validate-spandex-process-contract.mjs` 107 | 逐路变更实测值和牵伸倍率后全收敛 | 改，逐项对照空纱长路径 | 八个换算目标照旧检查 |
| `scripts/validate-spandex-process-contract.mjs` 113, 115–117 | 旧直填 8 不可达，历史求解值、M3 和状态一致 | 改，对照空纱长路径，另比对 A-old8 氨纶槽的原 M3 | 八个原氨纶槽均未应用求解，基础路径仍可与历史独立积分逐项核对 |
| `scripts/validate-u1u2-domain.mjs` 198, 236 | 预置旧结果并检查清空、有效性复位 | 删，取消注入与两项状态检查 | 已无这两个状态字段 |
| `scripts/validate-workspace-mode.mjs` 21, 32–33 | 页面切换时比较结果和有效性 | 改，从引用和内容比较中去掉两项 | 其他机器、纱线数据继续逐项核对 |
| `scripts/validate-yarn-length-batch-integration.mjs` 44 | 初始化已收敛 | 改，检查机器快照有纱线 | 验证预览就绪 |
| `scripts/validate-yarn-length-batch-integration.mjs` 59–60 | 预检拒绝后求解结果和有效性不变 | 删，去掉两字段比较 | 仍检查状态对象、提交数、定时器及画布路径不变 |
| `scripts/validate-yarn-length-batch-integration.mjs` 73–76 | 提交时观察者和当前状态的求解字段即时清空 | 删，去掉求解状态比较 | 保留单次原子提交、选择及未选槽检查 |
| `scripts/validate-yarn-length-batch-integration.mjs` 89, 92–98, 114, 120, 170 | A、B、H 批改后指定槽或同路纱线求解值、状态、应用和容差 | 改，所有成功批改均比较前后模型和显示路径，保留原目标及兄弟槽检查 | 批改不应改变任何纱线路径 |
| `scripts/validate-yarn-length-batch-integration.mjs` 157–158, 161–166 | 四路 27 全收敛，100 分别部分失败或全失败 | 改，逐项比对 27、100 和保留的 18，复用批改路径检查 | 合法正数均可保存且组织不变 |
| `scripts/validate-yarn-length-failure-integration.mjs` 73–115 | 正常、不可达、部分成功、无目标、失败路径回退 | 删，随脚本移除 | 所有输入统一走基础几何 |
| `scripts/validate-yarn-length-failure-integration.mjs` 119–150 | 编辑即时失效、恢复、同路部分失败、项目与排针在求解前后不变 | 删，随脚本移除 | 不再发布求解结果，输入、项目及机器另有专门检查 |
| `scripts/validate-yarn-length-failure-integration.mjs` 154–200 | 可达范围、反馈行、异常、超迭代、路径未应用和详情文案 | 删，随脚本移除 | 已删除反馈和详情表 |
| `scripts/validate-yarn-length-failure-integration.mjs` 206–218 | 缩放或更换项目代际后复用缓存、重新应用 | 删，随脚本移除 | 求解缓存已移除 |
| `scripts/validate-yarn-length-input-integration.mjs` 54–63, 76, 79, 88, 182 | 填 23 或拒绝非法单项和批量草稿后结果仍收敛、应用并满足容差 | 改，四路输入均为 23，模型及显示路径与未填写时一致 | 原输入拒绝及不提交检查仍在 |
| `scripts/validate-yarn-length-input-integration.mjs` 100, 102–104, 107–108 | 单路清空后只剩三路收敛，全清空后恢复设计预览 | 改，逐路检查 0 与 23 的分布及路径一致 | 清空保留原存储语义 |
| `scripts/validate-yarn-length-input-integration.mjs` 118–119, 121–125, 131, 134 | 改为 27、0.5、23.14 的求解状态与数值 | 改，核对四路实际值，均与初始空纱长路径一致 | 有效正数与组织预览独立 |
| `scripts/validate-yarn-length-input-integration.mjs` 145–146 | 双纱拒绝非法值后仍有五个有效求解结果 | 改，比较拒绝前后两纱路径 | 保留原 23 与 18 及状态对象断言 |
| `scripts/validate-yarn-length-input-integration.mjs` 184–185, 187, 190 | 全填 100、混合 23 和 100、清空的无效、部分及设计预览状态 | 改，逐路核对值与全空路径 | 不再按目标可达性分级 |
| `scripts/validate-yarn-length-input-integration.mjs` 244–247, 254–255, 275, 286, 311–312, 421 | 切换模式、参数提交或清空后撤销结果，非法输入保留结果 | 删，移除结果观察器和状态检查 | 保留输入完整性、拒绝、结构版本和清空检查 |
| `scripts/validate-yarn-length-input-integration.mjs` 261–265, 288–293 | 8 × 3 和 10 × 2.4 均收敛到 24，来源签名不同 | 改，从输入解析器取实测值、倍率和签名，两次均与空纱长路径一致 | 24 的有效目标和不同工艺来源仍需验证 |
| `scripts/validate-yarn-length-input-integration.mjs` 320, 343–344, 347 | 缺少目标时无失败、残留结果或反馈行，状态为设计预览 | 改，缺少有效输入时比对 SOP 的空纱长路径 | 保留目标为空和机器无错误的断言 |
| `scripts/validate-yarn-length-input-integration.mjs` 375–377, 381–382, 385–386 | 仅主纱完整时状态为部分成功，八槽收敛 | 改，三次均按槽比对主纱 23、氨纶空目标和 SOP 路径 | 不完整输入不能产生额外目标 |
| `scripts/validate-yarn-length-input-integration.mjs` 390–401 | 16 槽求解结果及历史数值完全一致，输入目标为 23 和 24 | 改，逐项核对 16 槽有效输入及空纱长路径，去掉历史求解值比较 | root-cause-regression.json 仅用于该求解对照 |
| `scripts/validate-yarn-length-input-integration.mjs` 429–431 | 0.5 导致八槽不可达且未应用 | 改，逐槽核对 0.5 和未设目标，比较基础路径 | 合法短纱长不改变组织 |
| `scripts/validate-yarn-length-input-integration.mjs` 437, 440 | 机器错误时无求解结果且状态无效 | 改，检查机器快照为空 | 原错误可见性与 Needle Type 4 提示检查仍在 |
| `scripts/validate-yarn-length-input-integration.mjs` 449–451, 456–457 | 补齐倍率后八个氨纶槽收敛，重载完整 SOP 后 16 槽收敛 | 改，核对空和 24、23 和 24 两组逐槽有效输入及空纱长路径 | 覆盖模式切换与重载后的输入和几何 |
| `scripts/validate-yarn-length-input-integration.mjs` 465–466 | 第 48 路未参与预览时目标不产生求解结果 | 改，在相同 48 路结构下比较填入前后的模型和显示路径 | 隔离扩路造成的结构变化 |
| `scripts/validate-yarn-length-result-integration.mjs` 51–78 | 牵伸换算、等积旧结果失效、不完整输入及旧反馈匹配 | 删，随脚本移除 | 反馈关联消失，输入换算另有覆盖 |
| `scripts/validate-yarn-length-result-integration.mjs` 93–148 | 初始状态、四路解与误差、项目导出和分层绘制采纳求解路径 | 删，随脚本移除 | 预览改用基础路径，保留独立导出和渲染检查 |
| `scripts/validate-yarn-length-result-integration.mjs` 158–203 | 编辑、机号、机器错误、清空及重置后的失效与重算 | 删，随脚本移除 | 机器错误与编辑行为仍有独立检查 |
| `scripts/validate-yarn-length-result-integration.mjs` 212–224 | 重复、缺失、失败、未应用、错目标和非有限结果的有效性分类 | 删，随脚本移除 | 已删除有效性模块 |
| `scripts/validate-yarn-length-solver.mjs` 12–15, 113–149 | npm 注册、逐行长度与独立周期积分、弧长累计及拓扑 | 删，随脚本移除 | §3 第 1 条指定整删，含求解器的几何参考检查 |
| `scripts/validate-yarn-length-solver.mjs` 170–212, 227–231 | 候选高度的惰性求值、复用、逐项几何对照、不变性和单调性 | 删，随脚本移除 | 已无按纱长搜索高度的入口 |
| `scripts/validate-yarn-length-solver.mjs` 253–314 | 目标序列的解、误差、独立积分、单位、圈高和路径 | 删，随脚本移除 | 不再产生数值解 |
| `scripts/validate-yarn-length-solver.mjs` 353–415 | 多路和同路多纱的求解归属、可达性、输入保护 | 删，随脚本移除 | 逐槽输入与路径由集成检查覆盖 |
| `scripts/validate-yarn-length-solver.mjs` 436–465 | 越界、非法参数、运行入口禁止自行求解 | 删，随脚本移除 | 不可达分支已移除，新增源码残留扫描 |
| `scripts/validate-yarn-length-structure-integration.mjs` 46, 59 | 初始化、沿用有效选择批改后都已收敛 | 改，检查初始纱线及批改前后两种路径一致 | 保留结构版本不变的断言 |
| `scripts/validate-yarn-length-structure-integration.mjs` 108 | 替换纱线后求解结果清空 | 删，去掉结果清空检查 | 保留换纱后不继承测量、倍率或目标的断言 |
| `scripts/validate-yarn-length-structure-integration.mjs` 133 | 派发求解结果与状态不增加结构版本 | 删，去掉此类派发 | 已无对应运行时操作 |
| `scripts/validate-yarn-library.mjs` 385, 419–420 | 物性编辑前有实际收敛目标，编辑后求解结果不变 | 改，检查非空模型路径及编辑前后逐纱路径集合完全一致 | 保留渲染项与材质不变的检查 |
| `scripts/validate-yarn-material-authority.mjs` 145, 149, 156–157 | 分路和同路双纱均收敛，不同直径的求解路径不同 | 改，检查直径数组和逐纱基础模型路径差异 | 直径仍影响中心线 |
| `scripts/validate-yarn-material-authority.mjs` 162–169 | 颜色与重复长度不触发求解，直径变化使缓存失效并改变求解路径 | 改，检查颜色与重复长度保持模型路径、改变直径则路径改变 | 保留几何依赖检查 |
| `scripts/validate-yarn-material-authority.mjs` 173–184 | 备用直径、显式直径及同值异源的求解计数和路径 | 改，比较相应槽的模型路径 | 继续区分显式值与备用值 |
| `scripts/validate-yarn-material-authority.mjs` 188–193 | 非法直径备用值与默认求解等价、收敛且数值有限 | 改，模型路径等价、非空且无非有限值 | 不再生成收敛状态和求解长度 |
| `scripts/validate-yarn-material-authority.mjs` 200, 204–212 | 更换纱线、编辑材质与直径时重置或保持求解状态和结果 | 改，检查快照存在、待更新状态、纱线身份、材质复用及新直径 | 按真实机器快照判定更新 |
| `scripts/validate-yarn-material-authority.mjs` 230–233 | 导入 PBR 时求解结果引用保持 | 改，检查机器快照引用保持 | 贴图不改变基础几何 |
| `scripts/validate-yarn-simulation-characterization.mjs` 56–82, 187–188, 220–226, 435 | 首次按纱长调用求解器，重建和缩放命中缓存 | 改，移除求解插桩，核对重建路径并保留一次完整几何构建检查 | 不再缓存求解值 |
| `scripts/validate-yarn-simulation-characterization.mjs` 227–251, 335–342 | 21、23、27 收敛，应用求解路径且高度和测量值递增 | 改，核对模型和分层显示路径与基础几何逐项相同，保留针位和链路检查 | 不同目标沿用同一基础画法 |
| `scripts/validate-yarn-simulation-characterization.mjs` 253–262, 274–283 | 精确求解高度、长度、误差及修改返回结果不污染缓存 | 删，移除标量金标准及可变副本污染检查 | 求解结果和缓存均已删除 |
| `scripts/validate-yarn-simulation-characterization.mjs` 263–271, 285–299 | 无目标预览、外观和尺寸变化时保持求解结果及调用数 | 改，比较重建绘制路径、外观或尺寸变化后的模型路径，保留尺寸变化重绘 | 显示可缩放，模型不随纱长变化 |
| `scripts/validate-yarn-simulation-characterization.mjs` 302–334 | 机号、拓扑、配置、纱长与双槽次序变化时的缓存失效及结果位置 | 改，比较不同条件下有无纱长的路径和归一化机号的模型路径 | 移除求解缓存，保留各类输入的覆盖 |
| `scripts/validate-yarn-simulation-characterization.mjs` 343–355 | 非法输入不求解，100 不可达并复用诊断 | 删，移除结果、调用数及诊断断言 | 仍逐例检查使用基础路径 |
| `scripts/validate-yarn-simulation-characterization.mjs` 359–368 | 双纱、只填第二槽和未覆盖路的结果序号、收敛情况 | 改，双槽与全空路径相同，保留绘制数量和未覆盖路的路径比较 | 路径不依赖有效目标数 |
| `scripts/validate-yarn-simulation-characterization.mjs` 372–377, 403–420 | 多路独立求解并缓存，异拓扑等目标得到不同圈高和分路测量值 | 改，普通多路及含集圈的组织分别比较全填和全空路径 | 跨行端点连续性与链路数量检查仍在 |
| `scripts/validate-yarn-simulation-characterization.mjs` 426 | 固定备用材质求解结果与默认值相同 | 改，比较逐项模型路径 | 继续保护备用几何 |
| `scripts/validate-yarn-simulation-characterization.mjs` §3 新增 | 无 | 增，SOP 真实包全填和清空后分别调用 computeYarnSimulation，核对每根纱的四张路径表非空且逐项相同 | 验证模型与显示路径不随纱长变化 |
| `scripts/validate-yarn-simulation-characterization.mjs` §3 新增 | 无 | 增，遍历 src 的文件名和内容，禁止四个求解标识 | 防止求解结果和调用回流 |
| `scripts/validate-yarn-simulation-characterization.mjs` §3 新增 | 无 | 增，检查实际纱线表模板无求解列、按钮、胶囊，直接目标、放松纱长、牵伸倍率各 8 个输入框 | 确保表格只移除求解反馈 |
| `scripts/validate-yarn-simulation-worker.mjs` 127 | Worker 和同步计算的可变求解副本完全相同 | 删，移除副本比较 | 仍逐字段比较完整快照 |
| `scripts/validate-yarn-simulation-worker.mjs` 134–139 | 主纱改成 100 时至少一个求解不可达 | 改，Worker 与同步快照完全一致，并与修改前比较所有纱线路径 | 目标长度不改变几何 |
| `scripts/validate-yarn-simulation-worker.mjs` 252, 265, 272 | 待更新、失效回调和最新 Worker 完成时的结果清空与发布 | 删，移除旧结果字段检查 | 保留待更新、画布与最新快照宽度检查 |

### 8.4 架构师审查（2026-12-14）：通过，结案

- 依据 `main @ 983f480`、`ui-preview @ d8252c8`。
- **架构师自己核对的**：
  - 相对 `1ad5fee` 改了 49 个文件，都在 §4 与 §8.2 的范围内；`src/fabricGeometry/**`、`src/fabricTexture/**`、`tools/**`、面料纹理页没有改动。§8.2 与裁定原文一致。
  - 残留：`src/` 下 `yarnLengthSolver`、`solveFeedYarnLengths`、`previewValidity`、`originalSolverResults` 为 0 处；“坯”只剩 `lengthSizing.js:131`；被删的 4 个源文件、4 个脚本和 `root-cause-regression.json` 已无引用；`package.json` 的 validate 为 56 项。
  - 读码：`computeYarnSimulation` 每根纱直接用 `strandGeometry` 的基础路径，求解、缓存与输入键整段删除；快照不再带求解结果，`copyData` 改为总是只读；`runSimulation` 在机器结果变化或等待结束时 `dispatch({})` 触发重绘；`state` 去掉两个字段。
  - **独立画面对照**：云端用 ui-preview `d8252c8` 打开原样 SOP（纱长都在），最终织物放大 14 档后截面板，与 12-14 02:1x 架构师在 `59a712b` 上用“纱长清空”的 SOP 截的同一区域逐像素比较：**0 个像素不同**。全页截图里纱线表没有“模型求解”列和求解胶囊，表下说明为新文字，输入方式与“8 × 3 = 24”都在。
- **以执行方为准**（云端缺 npm 依赖）：全量 validate 56/56、build、发布 15 个文件逐字节一致、改纱长 23 → 25 与批量设置、原料比例变化、面料纹理结果过期、118 组断言处理表、三张截图。
- **偏离接受**：§8.3 所列执行边界（X0 在 `1ad5fee` 采集、过期状态改用 G 包验证、浏览器脚本只做相关场景）都接受。
- **记录（下次顺手改）**：左侧“机器与预览”下的说明 `machine.previewHelp` 仍写“针数、行数可填 5～300，越大求解越慢”（简繁两处），最终织物已不求解，应改为“越大越慢”。不影响功能，放到下一次改界面的任务里。
