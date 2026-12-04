
# C2 任务书：删除 PBR + 2.5D 页及不用的功能

- 起草：架构师（Claude），2026-12-03；依据仓库 `main @ 49a1d57`（架构师云端只读清点）；2026-12-04 BL-0 审查通过后定稿，执行依据 `main @ 5770450`（FT-2b、BL-0 只改了 `src/fabricGeometry/`、`src/fabricTexture/`、`scripts/`、`tools/blender/`，不影响下面的清点结论）。
- 状态：**只授权 C2-0（清点与方案，纯文档）**。C2-1（实际删除）在架构师审查 C2-0 报告、逐项批准后另发执行文件。
- 执行时机：BL-0 审查通过之后、FT-3 之前。
- 用户决定（2026-12-03）：13:21“PBR + 2.5D 页不用了，删除”；13:23“不用的功能都删除”，并逐项确认删除：调试面板、代码定位模式、机器动作演示、反向滚动设置；仓库里的两个贴图文件夹、已结束的研究脚本、Electron 桌面安装包、deploy 发布脚本。
- 本文件取代进度补记里 2026-12-03 13:21 那条“随 FT-3 一起删”的安排：删除单独作为 C2 来做，FT-3 不再包含删除。那一条里“纱线贴图画笔、纹理性能控件保留”“6 个检查”两处说错了，以本文件 §1 为准（见 §1.2 说明）。

---

## 1. 删除与保留

### 1.1 删除（界面入口和只为它们服务的代码）

| 项 | 现在的位置（架构师清点，C2-0 须逐项核对、补全） |
|---|---|
| A. PBR + 2.5D 页 | 任务栏工作区分段的 `pbr25d` 选项；`src/views/pbrWorkbench.js`；`view.js` 中的挂载和 `pbr-workbench-active` 类；`GLOBAL_STATE.pbrView`；`simulationPreviewHost.js` 中 `pbr` 目标、`pbr25d` 分支、按需加载 PBR 渲染器、`viewKey: "pbrView"` 的指针交互；`runSimulation.js` 中监听 `pbrView` 的部分；`styles.css` 中 `.pbr-*`、`#pbr-*` 规则（约 33 处）；i18n `workspace.pbr25d`、`pbr.*`（仍被保留页面使用的键不删，C2-0 逐键核对） |
| B. 二维路径贴图渲染链（只服务 PBR 页） | `src/simulation/pbrPreviewRenderer.js`、`drawYarnSimulation.js`、`yarnPathUvStrip.js`、`yarnPathSampler.js`、`yarnTextureBrush.js`、`yarnUvWebglRenderer.js`（见下方例外）、`yarnSimulation.js`（应用不引用，只有检查脚本引用）；`src/views/texturePerformanceControls.js`；`src/actions/texturePerformance.js`；状态 `texturePerformanceMode`、`texturePreviewInteractionActive`；`constants.js` 的 `TEXTURE_PERFORMANCE_MODES`；指针 / 触摸交互里对 `begin/end/cancelTexturePreviewInteraction` 的调用；code-guide 锚点 `yarn.performance`；i18n `texturePerformance.*` |
| C. 调试面板 | `src/views/debugPane.js`；设置里的“开发”分组（调试面板开关）；`keypressEvents.js` 的 `d` 热键；状态 `debug`、`heldKeys`（及 keydown / keyup 里维护它的代码，前提是 C2-0 确认没有别处读）；i18n `debug.*`、`settings.debug`、`settings.development` |
| D. 代码定位模式（`?codeGuide=1`） | `src/codeGuide/` 整个目录；`index.js` 中 `isCodeGuideMode` / `initCodeGuideEvents` 分支（删除后始终走普通的键盘 / 触摸初始化）；各视图里的 `data-code-guide-key` 属性；`scripts/generate-code-guide-lines.mjs`、`npm run generate:code-guide-lines`、`validate:code-guide` |
| E. 机器动作演示 | `src/views/machineOperationDemo.js`；`src/simulation/operationPreview.js`；`runSimulation.js` 中 `operationDemoEnabled` 相关的菜单项、覆盖层、聚焦与状态文字；i18n `operationDemo.*`；`validate:operation-demo` |
| F. 反向滚动设置 | 设置里的开关；状态 `reverseScroll`；`simulationPointerInteraction.js` 中按它反向的分支（删除后固定为现在的默认方向，即 `reverseScroll = false` 时的行为） |
| G. 仓库杂项 | 根目录 `PBR/`、`KnitScape_PBR_Test_Assets/`（代码里无引用）；已结束的研究脚本（§1.3）；Electron：`electron/`、`package.json` 的 `main`、`app`、`dist:win`、`build` 段、devDependencies `electron` 与 `electron-builder`、`一键打包安装程序.bat`；`deploy` 脚本（发布到 knitscape.net） |

**例外（B 中保留）**：`yarnUvWebglRenderer.js` 的 `findYarnTextureVRange` 是纯函数，面料纹理页在用（`fabricTextureWorkbench.js` 两处动态导入）。把它原样挪到 `src/yarnTexture/` 下的新文件（函数体逐字不变），面料纹理页改为从新位置导入；原文件其余部分删除。

### 1.2 对进度补记 13:21 条目的更正

- **纹理性能控件**（自动 / 画质 / 纯色）只渲染在 PBR 页上，`texturePerformanceMode` 也只被 PBR 渲染器（和应用不引用的 `yarnSimulation.js`）读取。Classic 2D 的最终织物用 `classic2dRenderer.js`，画的是纯色线条，不读这个设置。所以删，不保留。
- **纱线贴图画笔** `yarnTextureBrush.js` 只被 `pbrPreviewRenderer.js`、`drawYarnSimulation.js`、`yarnUvWebglRenderer.js` 引用；Classic 2D 和面料纹理页（含结构贴图）都不用。所以删，不保留。
- **受影响的检查**按架构师统计约 28 项（55 项中），不是 6 项；以 C2-0 逐条清点为准。

### 1.3 研究脚本

删除：`run-fabric-form-a14-closeout.mjs`、`run-fabric-form-r2-study.mjs`、`run-fabric-form-r3a-study.mjs`、`run-fabric-form-r3b-study.mjs`、`run-fabric-form-refinement.mjs`、`run-fabric-form-section-stage-a.mjs`（`study:fabric-form-section-a`）、`compare-fabric-form-literature.mjs`、`run-t1-slope-diagnostics.mjs`，以及对应的 `study:*` 命令。`run-fabric-form-plain-jersey.mjs` 由 C2-0 说明用途后再定。

`scripts/lib/` 里的文件：**只有在没有任何保留脚本（validate、golden、bake、review、export、`tools/blender/`、browser-*）直接或间接导入时**才删除；C2-0 列出每个 lib 文件的导入者。`docs/` 里的研究结论、`docs/archive/` 不动。

### 1.4 保留

三角座 / 排针页；纱线库（含扫描贴图 / PBR 贴图导入，`yarnScanTexture.js`、`yarnAssetRegistry.js`，`validate:pbr-persistence` 测的是纱线库贴图持久化，不因名字含 pbr 而删）；最终织物（Classic 2D 渲染、查看纱线、目标纱长求解与反馈、翻面、缩放、拖动）；面料纹理页（含 T1 路径、`src/fabricForm/`、结构贴图）；`src/fabricGeometry/`；`bake:*`、`review:fabric-geometry`、`golden:fabric-form-solve`、`export:structure-centerlines` 与 `tools/blender/`（BL-0）、`browser-yarn-length-*` 浏览器脚本；`一键启动.bat`、`start-dev.bat`；任务栏的新建 / 导入 / 导出 / 设置 / 全屏，设置里的语言，Ctrl+S；devDependency `gh-pages`（ui-preview 要用）。

**删除后**：工作区分段只剩 Classic 2D / 面料纹理；设置面板只剩语言；U-0 R8“跳转纱线库时选中 `pbrView.visibleYarnId`”作废（三角座 / 排针页纱线表跳转纱线库，沿用 `feedYarnTable.js` 里 `openYarnLibraryForAsset(yarnId)` 的现有行为）。

## 2. C2-0：清点与方案（本次授权，纯文档）

不改任何代码和检查脚本，只写一份报告 `docs/C2_CLEANUP_INVENTORY.md`：

1. **源码清单**：§1.1 A～G 涉及的全部文件，逐个标“整文件删除 / 部分删除（写出函数、段落或行号范围）/ 保留”。至少覆盖 `src/` 全部子目录、`styles.css`、`base.css`、`index.html`、`vite.config.js`、`package.json`、`README.md`。用 grep 被删的文件名、导出名、状态字段、i18n 键、类名、`data-code-guide-key` 核对，不能只看文件名。
2. **状态与持久化**：§1.1 涉及的 `GLOBAL_STATE` 字段逐个说明删除方式；`.knitscape` 项目文件、`localStorage` 是否存过这些字段；旧项目文件能否照常打开（预期：视图状态不进项目文件，格式不变——请核实）。
3. **保留功能不变的证据方案**：说明删除后 (a) Classic 2D 最终织物在 SOP 工程上逐像素相同的验证办法；(b) 面料纹理页 T1 输出与结构贴图逐字节相同（T1 82 项哈希、`validate:fabric-structure-texture`）；(c) 指针拖动、滚轮缩放、触摸在 Classic 2D 与面料纹理页行为不变。拿不准的写成未决。
4. **检查脚本**：列出 `scripts/` 中引用 §1.1 内容的全部检查（含 npm 外的浏览器脚本），每个写：检查项名称、涉及的断言（行号与原文摘要）、建议处理（整项退役 / 按 `docs/U1U2_CLASSIC2D_IOS_TASK.md` §5.1 第 1 条迁移 / 改写为… / 不受影响）、理由；最后给出 `npm run validate` 项数的前后对照。数值、容差、计数、顺序、错误类型类断言不得建议放宽；只因被删模块被顺带加载而失败的，优先建议去掉那一处加载。
5. **i18n 与样式**：拟删除的 i18n 键（键名与 zh-CN），四语一起删；拟删除的 `styles.css` 规则（行号范围与选择器）及读取它们的检查。
6. **文档**：`docs/ARCHITECTURE.md`、`docs/KnitScape_当前功能与算法.md`、`docs/UI_STYLE_GUIDE.md`、`README.md`、`AGENTS.md` 中提到被删功能的位置（文件与行号），以及建议的改法（C2-2 再改）。
7. **研究脚本与 lib**：§1.3 每个脚本和 `scripts/lib/` 每个文件的导入者；`run-fabric-form-plain-jersey.mjs` 的用途。
8. **风险与未决**：任何拿不准是否“只为删除项服务”的代码，单独列出，不要自行决定。

## 3. 后续步骤（预告，C2-0 批准后另发执行文件）

- **C2-1**：按批准清单删除，一个 `feat` 提交；全量 `npm run validate`（项数按批准值）与 `npm run build` 通过；按 §2 第 3 条的方案给出保留功能不变的证据；更新 ui-preview；停下等架构师浏览器复核。
- **C2-2**：按批准的改法更新文档，一个 `docs` 提交。
- 之后 FT-3（面料纹理页界面）在 C2 之后的 HEAD 上起草。

## 4. 执行步骤（C2-0）

1. 按随附指令核对 HEAD 与附件（见附件开头）。
2. 写 §2 的报告；`docs/NEXT_TASK.md` 末尾追加一行“C2 立项：删除 PBR + 2.5D 页及不用的功能，C2-0 清点，见 C2_CLEANUP_TASK。”
3. 不跑 validate 和 build。以一个 `docs` 提交推送，然后停下等架构师审查。提交信息写：报告行数、源码文件条目数（整删 / 部分删 / 保留）、检查脚本条目数、建议退役项数与建议改写项数、validate 项数前后对照、未决事项条数。

## 5. 停止条件

1. 清点中发现删除某项会影响 §1.4 保留清单里的功能：在报告里写清楚，不停下。
2. 需要修改代码才能弄清某个依赖时：不改，写成未决事项。
3. HEAD 或附件哈希不符：停下回报（见附件开头）。

## 6. 执行记录（Codex 填写；架构师后续裁定和审查意见也原文追加在此）

### C2-0 执行记录（2026-12-04，基准5770450）

- 附件106行、SHA-256 `7c7bff5513a366f6bfe691c833611bbe69772ec20af782f9720eaf0e7d58de2f` 与用户转达值一致；开工main HEAD正确，已跟踪文件无改动；原文A/B逐字节复制，原件归档于外部C2-0目录。
- 完成 [C2_CLEANUP_INVENTORY](C2_CLEANUP_INVENTORY.md)，874行。源码/根配置155条：整删21、部分19、保留115；其中src142条为19/15/108。17个贴图资产、9个研究入口和46个lib分表说明，不与源码条目混计。
- 检查及辅助脚本79条（55个npm聚合+24个npm外/浏览器/helper）；建议npm整项退役3、保留并调整30（28直接、2间接helper）、原样保留22，55→52待批准。PBR lifecycle中共享映射及扫描加载断言先迁移，VRange三个加载入口一起迁移，任何保留数值/容差/计数/顺序/错误类型不放宽。
- 38个逻辑i18n键四语152条、74条完整CSS规则及1个混合选择器列入拟删；7项未决U1–U7批准前保留。Classic像素、T1的82项哈希、结构字节和交互验收只列方案。
- 本轮仅文档；没有运行validate、build或浏览器回放，没有更新ui-preview。外部证据：`C:/Users/liuchen/Documents/KnitScape/archives/c2-cleanup-2026-12-03/C2-0/`。一个docs提交推送main后停止，等待架构师审查，不执行C2-1/C2-2。


### 架构师审查（2026-12-04，C2-0 @ d01d0ef）

1. 核对：从 `5770450` 只有一个 `docs` 提交，只改 4 份文档，src、scripts、package.json 未动。原文 A 逐字追加在 BL-0 执行记录末尾，原文 B 逐字在 C2 任务书（开头多一个空行，无妨）：云端用仓库里的两段加上附件指令头重建附件，SHA-256 等于 `7c7bff55…de2f`、106 行。
2. 云端独立复核（d01d0ef）：
   - `validate:*` 55 项。`findYarnTextureVRange` 的三处加载入口（`fabricTextureWorkbench.js:204/295`、`scripts/lib/fabric-texture-material-input.mjs:30`）与报告一致。
   - 导入图可达性（从 `src/index.js` 与两个 Worker 入口出发，含动态 import 与 `new URL`）：删掉报告列出的 18 个整删模块后，新变为不可达的只有 `src/codeGuide/` 的两个 JSON（本来就删），没有遗漏的整文件。结构几何与结构贴图模块在基准就只由命令行到达，与 C2 无关。
   - i18n：只被删除文件字面引用的键 32 个，加上保留文件里被删行用到的 6 个（`workspace.pbr25d`、`settings.invertScroll/debug/development`、`operationDemo.title/outsideCanvas`），共 38 个，与报告一致。`ios-switch` 只有设置里两个开关用；`pbr.*` 三个键只在 `pbrWorkbench.js`；旧求解反馈模板 `yarnLengthSolverFeedback()` 只在 `pbrWorkbench.js:69`。
3. 发现的问题：
   - **漏项**：`validate:needle-arrangement` 标为“不受影响”，实际会失败。226–230 行断言 `runSimulation.js` 里 `GLOBAL_STATE.needleArrangement` 恰好出现 1 次（就是演示模板参数 `runSimulation.js:120`，C2-1 删除）；231–234 行直接读 `src/views/machineOperationDemo.js`。另外 `needleArrangementOverlay.js:59` 的 `getNeedleTypeAtPosition` 唯一应用使用者是 `machineOperationDemo.js`，属于函数级孤儿，报告没有列出。更正后：不受影响 21 项，受影响 34 项；55 → 52 不变。
   - **保留附录有 28 行“依据”是复制粘贴的同一句**（“getYarnLengthFeedbackRows 仍被 feedYarnTable/yarnLengthDetailsSheet 使用……”），出现在 `Bimp.js`、`utils.js`、`iosIcons.js`、`needleArrangementOverlay.js` 等无关文件上，这些行的理由不可信。按导入图复核，这 28 个文件整文件保留的结论正确；函数级问题就是上面那一处。不返工，C2-1 加函数级孤儿扫描（原文 B §1.6）。
4. 结论：**通过**。清点范围、VRange 第三入口、两处检查迁移前置、状态与项目格式结论均采纳；按上面的更正执行。
5. 未决裁定：
   - **U1 删除**：`run-fabric-form-plain-jersey.mjs`、npm 外的 `validate-fabric-form-plain-jersey.mjs`、专属 lib `fabricFormAcceptanceChecks.mjs`、`fabricFormPlots.mjs`、`fabricFormReport.mjs`。它是 T1 早期研究入口，T1 由 `validate:fabric-form-*`、golden 与 82 项哈希覆盖；研究结论文档不动。
   - **U2 删除**三个独立 CLI：`fabric-texture-review.mjs`、`fabric-texture-part0-review.mjs`、`fabric-texture-workbench-trial.mjs`。它们是 T6a-2 / T6a-3 一次性审查与试验脚本，产物已归档，没有命令和导入者。
   - **U3 删除** `yarnScanTexture.js:439–462 createTintedTextureCanvas` 及 two-ply 检查里只测它的块；扫描处理、规范化、导入不动。
   - **U4 删除**旧模板 `yarnLengthSolverFeedback()`（37–77）与私有 `failureMessage`，四语删 5 键（`yarnSolver.title`、`yarnSolver.preview.*` 四个，共 20 条），`styles.css:537–557` 五条规则；`getYarnLengthFeedbackRows` 保留。`validate-yarn-length-failure-integration.mjs:174/186/196` 的三条文案断言改为对 `yarnLengthDetailsSheet` 渲染结果断言，期望子串逐字不变；对不上就停下。三角座页纱线表的 `data-preview-validity` 状态标记保留，用户仍能看到预览有效性。
   - **U5**：用户 2026-12-04 决定**保留结构线试验**（开发模式）。“更多”菜单没有项时（正式构建）隐藏按钮；开发模式只剩结构线试验一项。
   - **U6 不纳入 C2**：`base.css` 的 `.form-control` 系列和 `.range-value` 留给以后的样式任务。
   - **U7 采纳**：面料纹理页按“保持现有行为”验收，不新增画布手势。
6. 检查方案采纳 55 → 52（不合并），见原文 B §2。

