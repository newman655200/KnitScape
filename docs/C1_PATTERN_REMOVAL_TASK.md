# C1 任务书：删除花型编辑、图库与组织图相关功能

- 起草：架构师（Claude），2026-11-29；依据仓库 `main @ e2174be`。
- 状态：**只授权 C1-0（清点与方案，纯文档）**。C1-1（实际删除）在架构师审查 C1-0 报告、逐项批准后另发执行文件。
- 用户决定（2026-11-29）：删除“花型编辑”页和“图库”。用户的工作流程是在三角座 / 排针页直接输入三角和排针，花型编辑是早期测试用的，和三角座 / 排针没有联系；花型需要保存时导出项目文件即可。
- 架构师按建议补充、用户未回答（用户可以反对，执行前以用户最新答复为准）：组织图专用的导出（Silver Knit TXT、Kniterate TXT、打孔卡）、色纱（按行给组织图涂色）和“对比设计原稿”一起删除；以前保存的 `.knitscape` 项目文件照样能打开，其中的组织图数据被忽略。
- 同时作废：《M1 组织图推导排针三角任务书》（`4629b0e6…`），由《M1 三角 / 排针可织性检查任务书》取代。

---

## 1. 删除与保留

**删除（界面入口和只为它们服务的代码）**

| 项 | 现在的位置 |
|---|---|
| 花型编辑页 | 任务栏“花型编辑”；中间的针法按钮、横向针数 / 纵向行数、花型编辑条（宽 × 高、画笔、退出）、组织图画布（符号、网格、色条、花型拖动圆点）、组织图缩放与列 / 行滑杆；左栏“添加花型” |
| 图库 | 任务栏“图库”及图案库弹窗 |
| 组织图专用导出 | 导出弹窗里的 Silver Knit TXT、Kniterate TXT、打孔卡（含纵向重复次数和打孔卡预览） |
| 色纱 | 左栏“色纱”（编辑色纱、添加颜色、颜色列表、打乱颜色、随机颜色）与组织图左侧色条 |
| 对比设计原稿 | 最终织物底部的开关及“设计原稿”预览 |
| 双纱参数（用户 2026-11-29 决定） | 左栏第一支纱线（颜色、直径、纱长倍数）、第二支纱线（颜色、显示开关、直径）、“线圈形状跟随第一支纱线”说明，以及“当前纱长 … cm / 100 线圈（基础预览统计）”读数。删除后左栏整个取消 |
| 相关快捷键、代码导览条目、i18n 键 | 只为以上功能服务的部分 |

**保留**：三角座 / 排针页、纱线库、右侧“最终织物”（查看纱线、目标纱长求解、机器动作演示、翻面、缩放）、PBR + 2.5D、面料纹理（实验）、任务栏的撤销 / 新建 / 导入 / 导出（`.knitscape` 项目文件）/ 设置 / 全屏 / 语言。

**需要换位置**：

- 机号 G（`machineGauge`）：它决定针距，最终织物预览、PBR 预览和纱长换算都要用。从左栏移到三角座 / 排针页，数值、范围和校验不变。
- “最终织物”的预览范围现在等于组织图的横向针数 × 纵向行数（`simulationCoordinator.js` 用 `state.chart.width / height` 调用 `createSingleJerseyExecutionInput`）。删除后改为在三角座 / 排针页设置“预览针数 / 预览行数”（范围仍为 5～500）。
- 双纱参数删除后的取值：机器预览中每一路的纱线颜色与直径取自三角座里为该路分配的纱线库纱线（`resolveFeedYarnPlies`）；原来由第一支纱线提供的备用值（某路没有分配纱线时）和纱长倍数（`lengthScaleY`）改为固定默认值（倍数 = 1）。

**删除后 Classic 2D 只剩两个子页面**：三角座 / 排针、纱线库（默认进入三角座 / 排针）。

## 2. C1-0：清点与方案（本次授权，纯文档）

不改任何代码和检查脚本，只写一份报告 `docs/C1_PATTERN_REMOVAL_INVENTORY.md`，内容如下：

1. **源码清单**：§1 删除各项涉及的全部文件，逐个标“整文件删除 / 部分删除（写出函数或段落）/ 保留”。至少覆盖 `src/views/`、`src/components/`、`src/actions/`、`src/events/`、`src/lib/`、`src/codeGuide/`、`src/i18n/`、`src/punchcard.js`、`src/state.js`、`styles.css`。
2. **状态与项目文件**：`GLOBAL_STATE` 中 `chart`、`repeats`、`editingRepeat`、`activeSymbol`、`symbolMap`、`yarnSequence`、`yarnPalette`、`activeYarn`、`editingPalette`、`showLibrary`、`workspaceMode` 等字段逐个说明：删除、保留但不可编辑、还是改作他用。`.knitscape` 读写（`projectPackage.js`）怎样保证旧文件能打开、新文件旧版本能打开；是否需要改格式版本号。
3. **最终织物依赖**：机器预览（`scope: "machine"`）是否用到 `yarnSequence`、`yarnPalette`、`chart.pixels`、`yarnPlies`（颜色、直径、`lengthScaleY`、显示开关）；删除色纱和双纱参数后，预览的纱线颜色、粗细和线圈高度从哪里来，会不会变；PBR + 2.5D 和面料纹理页是否读取这些字段（面料纹理页读 `yarnPalette`，要写清用途）。用一个具体工程（仓库 `public/current-SOP.knitscape`）说明删除前后预览应当逐像素相同、或在哪里不同、为什么。
4. **机号与预览范围**：机号移到三角座 / 排针页后的位置（文字说明）；“预览针数 / 预览行数”的状态字段、默认值（建议沿用组织图现在的默认 48 × 60 或项目里保存的值）、存进项目文件的方式、放在三角座 / 排针页的位置（文字说明即可，界面样式等 iOS 改版再定）。
5. **检查脚本**：列出 `scripts/` 中引用以上内容的全部检查（架构师统计约 41 个文件），对每个写：检查项名称、涉及的断言（引用行号）、建议处理（整项退役 / 改写断言为… / 不受影响），以及处理后 `npm run validate` 的项数。“整项退役”和“改写断言”都只是建议，C1-1 由架构师逐项批准。
6. **撤销与快捷键**：删除后撤销历史、键盘快捷键（`keypressEvents.js` 等）的变化。
7. **风险与未决**：任何拿不准是否“只为删除项服务”的代码，单独列出，不要自行决定。

C1-0 是纯文档步骤：不跑 validate 和 build；提交只含 `docs/C1_PATTERN_REMOVAL_TASK.md`（本文件原样）、`docs/C1_PATTERN_REMOVAL_INVENTORY.md`、`docs/NEXT_TASK.md`（追加一行“C1 立项：删除花型编辑、图库与组织图相关功能，C1-0 清点”）。

## 3. 执行步骤（C1-0）

1. 核对 `git status` 干净。收到的附件存到 `archives\c1-pattern-removal-2026-11-29\C1-0\`（不放进仓库工作区），核对它的 SHA-256 与用户转达的值，不一致就停下，回报第一处不同的行号。
2. 把本文件原样放到 `docs/C1_PATTERN_REMOVAL_TASK.md`；写 §2 的报告；`docs/NEXT_TASK.md` 追加一行。
3. 以一个 `docs` 提交推送，然后停下等架构师审查。提交信息写：报告行数、检查脚本条目数、建议退役项数与建议改写项数、validate 项数的前后对照、未决事项条数。

## 4. 停止条件

1. 清点中发现删除某项会影响“保留”清单里的功能（例如最终织物预览会变），在报告里写清楚，不停下。
2. 需要修改代码才能弄清某个依赖时：不改，写成未决事项。

## 5. 执行记录（Codex 填写；架构师后续裁定和审查意见也原文追加在此）

### 架构师审查与 C1-1 裁定（2026-11-29，C1-0 @ c1eacc6，main @ 8869698）

1. 审查结论：C1-0 通过。报告逐文件、逐状态字段、逐检查脚本列出了处理建议，依据都带行号；抽查 `constants.js` 的 SNAPSHOT_FIELDS、`simulationPreviewHost.js:114` 的 PBR 回退、`importers.js` 的 `newPattern()`，与报告一致。任务书副本与附件逐字节相同。报告最重要的发现是：撤销只覆盖四个将被删除的字段，“新建”从不重置机器设置——两件都已交用户决定。
2. 用户决定（2026-11-29）：
   - 撤销：C1-1 去掉撤销按钮和 Ctrl+Z；三角、排针、纱线库、机号、预览范围的真正撤销另立任务，不在 C1 内做。
   - 新建：清空机器设置，保留纱线库；点击后先弹出确认。
3. §7 九项裁定：
   1. **撤销**：删除任务栏撤销按钮、Ctrl+Z 绑定、`undo()`、`SNAPSHOT_FIELDS`、`snapshots/lastSnapshot` 与 `state.js` 中的快照判断和快照更新路径，以及对应的代码导览条目和 i18n 键。现有 `undo()` 绕过 `prepareAction`，以后的真撤销要重新设计，不保留它作为基础。`heldKeys` 只在调试页仍读取时保留。`docs/KnitScape_当前功能与算法.md` 写明“撤销已暂时移除，将另立任务实现”。
   2. **兼容壳**：批准报告 §2 方案。不提升格式版本号，version 2 / 3 分流不变。读旧包：照常校验包结构、资源、机器字段和纱长能力，`width/height` 读作预览范围，`repeats`、行配色、色纱、双纱外观全部忽略，不调用图案生成和 `fitChart`。写新包：`width/height` = 预览范围；一个全 K 的 1×1 repeat（`pos=[0,0]`，`area=[width,height]`）、单色 `[DEFAULT_YARN_COLOR]` 调色板、长度等于 height 的全 0 行序列、`DEFAULT_YARN_PLIES` 的副本；机器、资源、机号和纱长原样写。旧设计被忽略后不再保留，不做只读归档。
   3. **只有花型的旧 JSON**（既无 `singleJerseyCamProgram` 也无 `yarnLibrary`）：不导入，状态不变，显示提示“此文件只含花型，没有三角和排针设置，未导入。”（加 i18n 键，英文同义）。含机器字段的文件照常导入。**新建**：按用户决定，见第 5 条。新建和启动的预览范围都用 48 × 60。
   4. **超出 5～500 的旧尺寸**：导入时接受任意正整数（与旧版校验一致），原值保留，不截断，输入框显示原值。之后在输入框里改值时只接受 5～500 的整数，沿用 `chartEditorToolbar.js` 现有输入行为；回报写明超范围输入的实际表现。
   5. **固定备用材质**：批准颜色 `DEFAULT_YARN_COLOR`、直径 0.24（模型单位，不是毫米）、`lengthScaleY = 1`、`enabled = true`、`texture = null`。用于：某路未分配纱线；已分配的纱线库纱线缺颜色或直径。最终织物、面料纹理、纱线库预览都从同一处取这组值，不各自写一份。不把旧包里的双纱颜色、直径、倍数迁移进纱线库。接受的变化：用过自定义双纱参数或行配色的非 SOP 旧项目，打开后外观会变；文档写明这一点。不接受的变化：`public/current-SOP.knitscape` 的机器预览输入，见第 4 条 4.2。
   6. **共享函数**：批准只删编辑入口和旧数据源，保留 `normalizeYarnPlies`、`resolveFeedYarnPlies`、`Bimp`、机器渲染器用到的行序列规范化、`texturePerformanceControls`。一个文件或函数只有在删除后全库再无引用时才删（以 grep 结果为准，在回报中列出）。单数 `normalizeYarnPly` 若只剩旧包导入在用，保留；无引用则删。
   7. **检查脚本**：批准退役 `repeat-dimensions`、`yarn-sequence-editor`、`left-sidebar-modules` 三项，批准按报告 §5 改写 31 项。改写原则：只删关于已删除功能的断言；保留功能的断言一条不删、阈值不放宽；撤销相关断言属于已删除功能。每项改写在回报里写一行：检查名、删了哪些断言、改了什么。另新增一项（见第 4 条 4.2）。validate 项数：52 + 1 − 3 = 50。
   8. **导出、示例与文档**：导出弹窗只留项目包（`.knitscape`）。Silver Knit TXT、Kniterate TXT、打孔卡（含 `src/punchcard.js` 及打孔卡状态）、组织图 SVG / PNG / BMP 的导出函数，删除后无引用即删；仍有其他调用者的保留并列出。`examples/` 下只供图库用的 JSON 删除；`public/current-SOP.knitscape` 保留。`docs/KnitScape_当前功能与算法.md`：只改正文，**任何章节标题都不改**（validate 读取标题）；整章都是已删功能的，保留标题，正文改为“已于 C1 删除（2026-11-29）”加一句说明。`docs/ARCHITECTURE.md` 中“下一批迁移任务栏与花型编辑页”一句改为“下一批：任务栏（U1）与 Classic 2D 的三角座 / 排针、纱线库（U2）”。代码导览删去已删功能的条目。
   9. **PBR 未设置机器时**：去掉 `simulationPreviewHost.js:114` 回退到花型的分支。三角或排针未设置时，PBR 预览区显示空状态：“还没有三角和排针设置。请先在 Classic 2D 的“三角座 / 排针”页设置。”（加 i18n 键）。机器设置有错时，现有错误显示不变。
4. C1-1 范围与提交顺序：
   1. **删除**：任务书 §1 删除表全部内容（花型编辑页、图库、组织图专用导出、色纱、对比设计原稿、双纱参数与“当前纱长”读数、整个左栏），以及第 3 条裁定里的撤销。设置弹窗删去网格和针法线宽两项。快捷键删去 `b`、`g`、`0～9`、`Ctrl+A`、`Ctrl+Z`；保留 `Ctrl+S`、`Esc`、`d`、`Alt+Shift+L`。
   2. **提交 1（`test`，删除之前做）**：用当前 `8869698` 的代码，对 `public/current-SOP.knitscape` 生成一份机器预览输入的基准文件，放在 `scripts/fixtures/`（内容至少包括 `createSingleJerseyExecutionInput` 的结果，以及每一路解析后传给渲染器的纱线材质）；新增 `validate:sop-machine-preview-input`，读同一个项目文件、按当前代码算出同样的数据、与基准逐项相等。生成方法写进提交信息。此提交 validate 应为 53 项全过。
   3. **提交 2（`feat`，C1-1 本体）**：
      - 状态：新增项目字段 `previewNeedleCount / previewCourseCount`（针 / 行，默认 48 × 60），`simulationCoordinator.js` 的机器执行和缓存键改用它们，改值走现有的结果作废与重算路径；最终织物和 PBR 共用这一处。`workspaceMode` 只剩 `machine / yarns`，启动和导入都进 `machine`。报告 §2 表中标“删除”的字段删除。
      - 三角座 / 排针页顶部、排针四个输入框之前，加“机器与预览”一行：机号 G、预览针数、预览行数。机号的数值、范围、校验和写包方式不变。只做位置迁移，样式沿用当前 Classic 2D，iOS 样式等 U2。
      - Classic 2D 只剩两个子页面：三角座 / 排针（默认）、纱线库。左栏取消后，中间区和右侧最终织物占满宽度，1600 px 和 1280 px 窗口下都不留空白栏。
      - 任务栏：删去花型编辑、图库、撤销；语言按钮删去，语言选择移进设置弹窗（放第一行）。保留新建、导入、导出、设置、全屏。
      - 新建：点击后弹出 `<dialog>` 确认框（模态，注意全局 `* { margin: 0 }`，对话框要 `margin: auto` 居中），文字“新建会清空三角座、排针、机号和预览范围，纱线库保留。未导出的设置将丢失。”，按钮“取消”“新建”；Esc 和“取消”什么都不做。确认后：递增 `projectLoadRequest`，以 `replaceProject: true` 一次 dispatch：`singleJerseyCamProgram = null`、`needleArrangement = []`、`needleArrangementInputs = ["", "", "", ""]`、`machineGauge = 32`、预览 48 × 60、`workspaceMode = "machine"`；`yarnLibrary` 及其资源不动（三角清空后各路分配随之消失，库里的纱线本身保留）。正在进行的纱线贴图导入沿用现有处理，不额外取消。
      - 第 3 条裁定 1～9 全部落实；检查脚本按第 7 项退役与改写；文档按第 8 项更新；`docs/C1_PATTERN_REMOVAL_INVENTORY.md` 末尾追加“§9 C1-1 执行记录”，写每项改写检查的说明、删除的文件与函数清单（含 grep 依据）、保留的共享函数清单。
      - 完成后 `npm run validate` 50 项全过（含新增的 SOP 基准项），`npm run build` 退出码 0。
   4. 两个提交依次推送 main，再更新 ui-preview。
5. 一次性兼容核对（不进仓库、不进 validate，结果写进回报）：
   - 新版导出 SOP 项目，用 `git worktree` 检出 `8869698`，以旧代码的项目包读取与字段校验函数读这个文件，确认通过；能在 node 中跑到的旧版 `loadJSON` Pattern 校验也跑一遍，写明覆盖到哪一步。
   - 新版导入：`public/current-SOP.knitscape`、一个只有花型的旧 JSON（用被删的某个 `examples/` 文件，删除前先复制到临时目录）、一个宽或高超出 500 的旧包（临时构造），写明各自结果。
6. 停止条件：
   1. 新增的 SOP 基准检查在提交 2 后不相等：停下，回报第一处不同的字段，不要改基准。
   2. 某项改写必须删掉保留功能的断言才能通过，或报告 §5 之外还有检查需要退役：停下，列出。
   3. 第 5 条旧版读取新包失败：停下，回报失败位置和错误。
   4. 删除某项会改变保留功能的行为，而本裁定没有写到（例如最终织物的翻面、缩放、目标纱长求解、机器动作演示，PBR，面料纹理，纱线库）：停下，写清现象和依据。
   停下时不推送提交 2；提交 1 已推送不要回退。
7. 回报（写进提交 2 的提交信息正文，并推送）：提交号与 ui-preview 提交号；删除 / 修改 / 新增文件数和行数增减；validate 前后项数（52 → 53 → 50）与 build 结果；SOP 基准检查结果；第 5 条三项核对结果；超范围尺寸输入的实际表现；新建确认框的行为；偏离本裁定之处及原因（没有就写“无”）。

### 架构师裁定：检查迁移补充（2026-11-29，C1-1 工作区 @ c131101）

1. `validate:sim-wheel-performance` 改写，不退役。失败原因是 C1-0 报告 §5 把它误归为“不受影响”：第 46～55 行要求的 `id="sim-transform-group"` 是已删除的原稿预览那一组；保留的机器预览用 `id="sim-after-transform-group"`、`class="sim-transform-group"`。滚轮缩放按状态（`simPreviewScale` / `simPreviewPan`）生效，不按 id 查找元素，所以功能不受影响。改法：
   - 第 46 行断言改为 `runSimulation.js` 中机器预览画布包在 `id="sim-after-transform-group"` 且 class 含 `sim-transform-group` 的元素里；
   - 第 51 行断言改为 `styles.css` 中有 `.sim-transform-group` 规则，并且该规则带 `transform-origin: 0 0`（同一条规则内，不是全文件任意位置）；
   - `styles.css` 里只剩已删元素在用的 `#sim-transform-group` 选择器可以删掉；
   - 其余断言（不立即重绘、防抖、CSS 预览变换、提交缩放、阻止页面滚动）不改。
2. `validate:path-uv-yarn-texture` 的改写批准（C1-0 同样误归为“不受影响”；它读取被删的 `yarnPlyPanel`）。UV、渲染与数值断言不得减少，回报写出迁移前后的断言条数。
3. 同类情况的处理规则（只在 C1-1 内有效）：如果全量 validate 中还有检查只因引用已删除的文件、元素 id、选择器、状态字段或 i18n 键而失败，可以不停下，直接迁移。条件是三条同时满足：
   - (i) 失败断言针对的对象确属 C1 删除范围；
   - (ii) 迁移后的断言对保留功能做同样的保护，指向保留的元素、文件或字段；
   - (iii) 不改任何数值、容差、基准，不减少保留功能的断言条数。
   不满足任一条，或者需要退役某项检查：停下，回报。按本条迁移的每一项，在回报中单列：检查名、失败的原断言（行号）、迁移后的断言、对应的保留功能。
4. 审查时会单独核对：旧 `runSimulation.js:336` 用 `sim-before-container` 的尺寸算机器画布大小；删除后必须改为机器预览容器，否则画布尺寸退化为 1。回报写明现在用哪个容器。
5. 改写项数：C1-0 批准 31 项，加本裁定第 1、2 条的 2 项，再加按第 3 条迁移的项。回报写出最终总数，validate 项数仍应为 50。
6. 预览宽度 501 时的同步求解：采纳 Codex 的只读结论。求解在主线程运行，8869698 也是这样，宽度 501 时测量位图宽 1503，本步没有改变求解方式。这是旧问题，记入 §9 的“发现未处理的问题”，以后单独立项（纱长求解移入 Worker，或给大预览范围提示），C1-1 不修。

### 架构师审查（2026-11-29，C1-1 @ 23c05fb，ui-preview @ ce0eccb）

1. 结论：C1-1 通过。花型编辑、图库、组织图导出、色纱、对比设计原稿、双纱参数、左栏和撤销都已删除；SOP 机器预览与删除前的基准逐项相同；新建、导入、导出符合裁定。按第 5 条做 C1-2 小修。
2. 核对：
   - 提交：`b8b694d`（原文 A、B 逐字节追加）、`c131101`（基准）、`23c05fb`（本体；§5 追加的检查迁移补充裁定与附件逐字节相同，原有前缀不变）。118 个文件，+1,306 / −8,175。
   - 范围：`src/domain/singleJerseyMachine.js`、`singleJerseyKnittability.js`、`src/adapters/`、`src/fabricForm/`、`src/fabricTexture/`、`scripts/fixtures/`、`public/current-SOP.knitscape`、`docs/archive/` 都未改。
   - 代码：`loadJSON` 对既无 `singleJerseyCamProgram` 也无 `yarnLibrary` 的文件提示后返回 false，状态不变；`width/height` 只校验正整数、不截断；`newPattern()` 一次 dispatch 清空三角、排针、输入框，机号 32、预览 48 × 60，纱线库不动。导出兼容壳与裁定逐项相同。备用纱线只在 `yarnMaterial.js` 的 `FIXED_PREVIEW_YARN_PLIES` / `FIXED_PREVIEW_YARN_PALETTE` 定义，机器预览、PBR、纱线库、面料纹理页四处引用它。机器画布尺寸取 `sim-after-container`。PBR 未设置时显示空状态。
   - 检查：被删断言里没有数值、容差改动；`project-load-lifecycle` 唯一删掉的机器断言是“新建后三角不变”，按用户决定改为“新建后三角为 null”，并新增纱线库对象与资源保留的断言。
3. 浏览器验收（云端 headless Chrome，1600×1000 与 1280×800，ui-preview `ce0eccb`）：

   | 场景 | 结果 |
   |---|---|
   | 首次打开 | 任务栏：新建、导入、导出、设置、全屏；Classic 2D 只有“三角座 / 排针”“纱线库”；“机器与预览”一行：机号 32、预览 48 × 60、针距 0.794 mm |
   | 设置 | 第一行是语言（四种）；另有反转滚轮、调试 |
   | PBR 未设置 | “还没有三角和排针设置。请先在 Classic 2D 的“三角座 / 排针”页设置。” |
   | 导入 SOP | 三角 4 × 8、排针 1234；目标纱长 VALIDATED（Feed 1 · Yarn 1 目标 23.00、求解 22.9993）；机器画布 633 × 487，三层都有内容；纱线库 3 条；PBR 出图，`Machine · VALIDATED` |
   | 导出 | 弹窗只有“KnitScape 项目 (.knitscape)”；包内 width 48、height 60，repeats 为 1×1 全 K、`area [48, 60]`，调色板 1 色，行序列 60 个 0，第一支纱线 `rgba(190,190,190,1)` / 0.24 / 1，三角、排针、机号、3 条纱线原样 |
   | 新建 | 模态 `<dialog>`，中心在视口中心；文字与裁定相同；Esc 和“取消”后排针仍为 1234；确认后三角与排针清空、机号 32、预览 48 × 60，纱线库仍是 3 条 |
   | 布局 | 1600 与 1280 宽都没有空白左栏 |
   | 面料纹理页 | 正常进入 |
   | 报错 | 页面无报错（只有测试服务器的 favicon 404） |

4. 发现：
   - 4.1（C1-2 修）Classic 未设置三角或排针时（首次打开、新建之后），右侧“最终织物”是一片空白，没有提示；同时仍显示“目标纱长求解 · DESIGN_PREVIEW 基础设计预览，尚无完整目标验证结果”，“机器动作演示”的勾选框也可以勾选。用户决定的是 Classic 和 PBR 都显示空状态（C1-1 执行文件只写了 PBR，这是架构师的疏漏）。
   - 4.2（C1-2 修）`docs/ARCHITECTURE.md` 第 131 行 `yarnFuzz.js` 写“扫描层、光晕各保留最高片段”，这是 T6a-2 的旧规则。T6a-3 第 0 部分起，代码是“每段连续经过各取最近的一个，首尾按 `periodicLatticeOffset` 相接”（`yarnFuzz.js`）。
   - 4.3（只记录）排针第一个输入框太窄，导入 SOP 后只显示“123”（值为 1234），C1 之前就是这样，留给 U2。
   - 4.4（只记录）预览宽度 501 时的同步求解：采纳 Codex 的结论，是旧问题，另行立项。
5. C1-2 要求：
   - 5.1 Classic 空状态：判断条件与 PBR 相同——没有机器结果、不在等待中、也没有机器配置错误。此时：
     - 在 `#sim-after-container` 内显示 `<p class="simulation-empty-state">`，文字用新键 `simulation.machineNotConfigured`：
       - zh-CN：还没有三角和排针设置。在左侧“三角座 / 排针”页设置后，这里显示最终织物。
       - zh-TW：還沒有三角和排針設定。在左側「三角座 / 排針」頁設定後，這裡顯示最終織物。
       - en：No cam program and needle arrangement yet. Set them on the “Cam / Needles” page on the left to show the final fabric here.
       - vi：Chưa có thiết lập cam và bố trí kim. Hãy thiết lập ở trang “Cam / Kim” bên trái để hiển thị vải hoàn chỉnh tại đây.
     - 样式：把 `.simulation-empty-state` 加进现有 `.pbr-empty-state` 规则的选择器，不新增颜色。
     - 不渲染 `yarnLengthSolverFeedback()`；“机器动作演示”的勾选框不可用。“查看纱线”已经是不可用状态，保持不变。
     - 机器配置错误时保持现有 invalid 显示，不显示空状态。
   - 5.2 检查：在 `validate:preview-mode-isolation` 或 `validate:single-jersey-execution-integration` 里加断言，二者选一：
     - 三角为 null、排针为空两种情况，Classic 都有空状态元素和新键文字，没有纱长求解反馈，演示勾选框不可用；
     - 导入 SOP 后没有空状态元素。
     不新增 validate 项（仍为 50）。如果 `validate:code-guide` 因行号变化失败，用现有生成脚本重新生成 `generatedLines.json`，回报写明。
   - 5.3 文档：按 4.2 改正 `docs/ARCHITECTURE.md` 那一行；`docs/NEXT_TASK.md` 追加一行 C1-2 完成记录。
   - 5.4 范围：只改 `src/components/runSimulation.js`、`src/i18n/translations.js`、`styles.css`（一个选择器）、上面选中的一个检查脚本、必要时 `src/codeGuide/generatedLines.json`、`docs/ARCHITECTURE.md`、`docs/NEXT_TASK.md`，以及 §5 的原文追加。其他文件一律不改；需要改其他文件才能完成时，停下回报。
   - 5.5 验证：全量 `npm run validate` 50/50（含 golden-eval 7/7、sop-machine-preview-input）、`npm run build` 退出 0。不跑 `golden:fabric-form-solve`。
   - 5.6 回报写进提交信息：validate / build 结果、范围、选了哪个检查脚本以及新增断言条数、code-guide 是否重新生成、偏离（没有就写“无”）。

### 架构师审查（2026-11-30，C1-2 @ 77967eb，ui-preview @ 5d75246）

1. 结论：C1-2 通过，C1 全部完成。
2. 核对：
   - 提交 `77967eb`，8 个文件 +143 / −26，全在第 5.4 条允许范围内；§5 追加 46 行，用附件头部 12 行拼回得 57 行，SHA-256 `368925303d45432aa0b44b5d40c1002a8485ccb2f7f67b73f1f5301c8d646748`，与附件一致。
   - 代码：空状态判断 `!machine && !pending && !machineExecutionError` 与 `pbrWorkbench.js` 相同；`<p class="simulation-empty-state">` 在 `#sim-after-container` 内；空态不调用 `yarnLengthSolverFeedback()`；演示模板只在空态时外包 `<fieldset disabled>`；四语文字与要求逐字相同；CSS 只把选择器加进 `.pbr-empty-state` 规则；ARCHITECTURE 第 131 行已改；code-guide 6 个 simulation 行号重新生成。
   - 检查：`validate:single-jersey-execution-integration` 去掉反馈与 i18n 空桩、改用真实组件；新增空排针、null 三角两种情况 × 四语，配置错误仍为 INVALID，真实 SOP 导入后无空状态；旧断言未删未放宽。
3. 浏览器验收（云端 headless Chrome，1600×1000 与 1280×800，ui-preview `5d75246`）：首次打开空状态位于最终织物区正中、无纱长求解反馈、演示勾选框不可用（强制点击仍未勾选）、查看纱线不可用；设置中切换四种语言文字均正确；导入 SOP 后空状态消失、反馈 VALIDATED、三层画布有内容；新建后回到空状态，PBR 页同样为空状态；1280 宽仍居中；页面无报错（只有测试服务器的 favicon 404）。
4. 只记录：先勾选“机器动作演示”再新建时，勾选框保持“已勾选 + 不可用”，并显示“当前没有可用的机器预览……”，最终织物区因此变矮（817 → 775 px）；再导入 SOP 后演示自动恢复勾选。原因是 `operationDemoEnabled` 为模块变量，新建不重置。已列入 U1+U2 任务书 §4.3（新建、导入、三角变为 null、排针变为空时自动关闭演示）。
