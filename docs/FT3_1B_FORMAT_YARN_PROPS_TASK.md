
# FT-3-1b 任务书：项目格式（出图结果）、纱线物性与默认预览 40 × 40

- 起草：架构师（Claude），2026-12-05；依据 `main @ e8a050a`。
- 依据的裁定：`docs/FT3_0_INVENTORY_TASK.md` §8.4 第 2、4 条；用户 2026-12-05 13:35 要求新建与启动默认预览 40 × 40。
- 授权：一个 `feat` 提交，改动限于 §6 所列范围；全量 `npm run validate`（52 → 53）与 `npm run build` 通过；更新 ui-preview；停下等架构师浏览器复核。执行约定见 `AGENTS.md` §9。
- 本步**不做**：本机服务、出图、页面上的出图结果显示、顶栏、保存对话框、项目管理、公共纱线库（Y2）。

## 1. 要达到的结果

1. 项目文件能装下出图结果（§2），读写规则改成按“能力”判断；**没有出图结果、没有新物性的项目，保存出来的包里 `project.json` 与各条目和 `e8a050a` 的代码逐字节相同**（zip 本身含时间戳，不比较整个 zip 文件）。
2. 纱线库每支纱可以填线密度、纤维密度、填充率，并能按纱线算出出图要用的物性（§3）。
3. 新建项目与启动时的默认预览针数 × 行数为 40 × 40（§4）。

## 2. 项目格式

### 2.1 能力与版本规则（读包与读 JSON 共用，取代 `projectPackage.js:20–40` 的现行规则）

- 已知能力两个：`relaxed-yarn-length-with-draft-v1`（下称 relaxed）、`fabric-texture-bake-v1`（下称 bake）。
- `format` 为 `knitscape`、`version` 为 2 或 3 的规则不变。
- version 2（以及没有 `format` / `version` 的旧 JSON）：`requiredCapabilities` 缺省或为空数组。version 3：`requiredCapabilities` 必须是非空数组，元素都是已知能力、不重复。
- 有任一纱线槽 `lengthInputMode === "relaxedWithDraft"` → 必须 version 3 且含 relaxed（与现在相同）。
- 有 `fabricTextureBake` 字段或任何 `fabricTexture/` 条目 → 必须 version 3 且含 bake；声明了 bake → 必须有合法的 `fabricTextureBake`（§2.3）。出图结果只能存在 `.knitscape` 包里：直接导入的 JSON 文件带 `fabricTextureBake` 或 bake 能力时拒绝。
- 声明了 relaxed 但没有 relaxed 输入：照现在一样允许。
- 出现未知能力，或 `version` 为大于 3 的整数 → 抛错，错误对象带 `code = "PROJECT_NEEDS_NEWER_VERSION"`；`message` 保持现有文本（分别为 “Unsupported project capability.” 与 “Unsupported project format or version.”，现有检查按正则匹配）。
- 现有检查里关于格式、版本、能力的全部断言（例如 `validate-project-load-lifecycle.mjs:458–475`、`validate-pbr-persistence.mjs:198–226`）期望值不改，必须照样通过。

### 2.2 保存

- 有 relaxed 输入或有出图结果时：version 3，`requiredCapabilities` 只列实际需要的能力，顺序固定为 [relaxed, bake]；否则 version 2、不写 `requiredCapabilities`。
- `fabricTextureBake` 只在有出图结果时写出；没有时 `project.json` 的键集合与现在相同（`validate-project-load-lifecycle.mjs:376–378` 照样通过）。
- 出图资产写到 `fabricTexture/<key>.png`，`<key>` 见 §2.3；沿用现有单图与整包大小上限、STORE 方式。

### 2.3 `fabricTextureBake` 的结构与校验

- 字段：`signature`（非空字符串，≤ 256 字符）；`cell`（`wpc`、`cpc` 正有限数，`source` ∈ `measured | processCard | estimate`）；`pxPerMm`（正有限数）；`generatedAt`（合法日期字符串）；`generator`（对象）；`faces`（对象，键只能是 `technicalFace`、`technicalBack`，值为对象）；`geometrySummary`（对象）；`assets`（对象，键为 §2.3 末尾的资产键，值为 `{ assetRef, mimeType: "image/png", byteLength }`，与纱线贴图同一格式）。
- `generator`、`faces` 的值、`geometrySummary` 只要求是可 JSON 序列化的普通对象，三者序列化后合计 ≤ 256 KB；本步不规定内部字段（FT-3-1c 定）。
- 资产键：`<face>_<map>`，`face` ∈ `technicalFace | technicalBack`，`map` ∈ `baseColor | normal | normalDirectX | height | roughness | ambientOcclusion | opacity | metallic`；另有 `preview_technicalFace`、`preview_technicalBack`。`assets` 至少一项，其他键一律拒绝；包里的 `fabricTexture/` 条目必须与 `assets` 一一对应，多或少都拒绝；条目内容的类型与大小校验沿用纱线贴图的做法。
- 读包顺序：先查条目数量与大小（现有上限）→ 读 `project.json` 并按 §2.1 校验 → 再按已声明的能力校验条目路径（`assets/yarn/...` 照旧；`fabricTexture/...` 只在声明 bake 时允许）。

### 2.4 运行时

- `GLOBAL_STATE.fabricTextureBake`：默认 `null`。导入时从项目读入（资产登记进现有的 `yarnAssetRegistry`，与纱线贴图同一生命周期：导入失败整体回退、换项目时释放）；导出与 `createProjectPackage` 原样写回；“新建”清为 `null`。本步任何界面操作都不产生、不修改它。
- 读到带 `PROJECT_NEEDS_NEWER_VERSION` 的错误时，导入提示改为四语文案“这个项目需要更新版本的 KnitScape 才能打开。”（各语言译法与现有词条风格一致）；其他导入错误的提示不变。

## 3. 纱线物性

### 3.1 字段（加在纱线库每支纱上，都是可选）

- `linearDensity`：`{ value, unit }`，`value` 为正有限数，`unit` ∈ `tex | denier`。
- `fiberDensity`：g/cm³，正有限数。
- `packingFraction`：(0, 1] 内的有限数。
- 缺省时不写出；旧包读入后再保存逐字节不变。`normalizeYarnLibrary` 校验并保留它们；非法值整体拒绝导入（与现有纱线字段同一做法）。

### 3.2 生效值（新纯函数，例如 `src/domain/yarnPhysicalProperties.js` 的 `resolveYarnPhysicalProperties(yarn)`）

- 返回 `tex`、`fiberDensity`、`packingFraction`，以及每项的来源 `user | assumedDefault | missing`。旦换算 tex：tex = D / 9。
- 用户没填时的默认值（来源记 `assumedDefault`），按纱线分类：

  | 分类 | 纤维密度 g/cm³ | 填充率 |
  |---|---|---|
  | N（锦纶） | 1.14 | 0.5 |
  | T（涤纶） | 1.38 | 0.5 |
  | CD（阳离子涤纶） | 1.38 | 0.5 |
  | OP（氨纶） | 1.21 | 1.0 |
  | OTHER | 无（`missing`） | 0.5 |

- 线密度没有默认值，没填就是 `missing`。
- 本步只有这个函数和它的检查用到这些值；命令行与检查用的 SOP 固定参数（`scripts/lib/fabric-geometry-review.mjs:19–34`）不改、不接入。

### 3.3 界面（纱线库详情）

- 在“外观”分组之后新增一组“物性”，标签写“出图用，改了要重新出图”（类别：需重算，`UI_STYLE_GUIDE.md` §1 的橙色标签）。三行：
  - 线密度：数字框 + 单位分段（tex / D）；
  - 纤维密度：数字框，单位 g/cm³；
  - 填充率：数字框。
- 没填时，框内以占位文字显示生效值与“假设值”（例如“1.14（假设值）”）；线密度没填显示“未填”。分组脚注写“没填的项按分类取假设值，未经实测。出图前必须填线密度；分类为 OTHER 的纱线还要填纤维密度。”
- 编辑规则按 `UI_STYLE_GUIDE.md` §7 第 4 条：失焦或回车提交，非法值恢复聚焦前的值并提示原因；清空表示改回“没填”。
- 文字走 i18n 四语。
- 改这三项不改变三角座页的求解结果与预览像素（允许触发重算，但结果必须相同）。

## 4. 默认预览 40 × 40

- `src/state.js:14–15` 与 `src/actions/importers.js:123–124`（“新建”）由 48 × 60 改为 40 × 40；范围 5～300 与提示文字不变；导入旧项目时仍用项目自带的值。
- 只改直接断言默认值的检查：`validate-needle-arrangement.mjs:42`、`validate-workspace-mode.mjs:24、47`、`validate-project-load-lifecycle.mjs:96、383、520`。另在全仓检索其他依赖默认值的检查（包括像素、哈希、截图基线）：能在检查里显式设定 48 × 60 保住原基线的，就显式设定，不重录基线；每一处都列进 §9。

## 5. 检查

1. 新增 `validate:fabric-bake-format`（`package.json` 一行，52 → 53），至少覆盖：
   - §2.1 每条规则的通过与拒绝各一例；未知能力的错误带 `PROJECT_NEEDS_NEWER_VERSION`。
   - 带出图结果的包：保存 → 读取 → 再保存，`project.json` 文本与全部条目逐字节相同；`assets` 与条目多一、少一、键非法、尺寸超限各拒绝一例。
   - 读包顺序：一个声明了未知能力、同时含 `fabricTexture/` 条目的包，报能力错误（不是条目错误）。
   - **不变性**：对 SOP 包、一个含 relaxed 输入的项目、一个空白新项目，用本提交代码与 `e8a050a` 代码（仓库外独立工作树）分别生成包，`project.json` 文本与条目逐字节相同。
   - 界面往返：导入带出图结果的包，经 `getProjectData` / `createProjectPackage` 写回后 `project.json` 文本与各条目和原包逐字节相同；“新建”后 `fabricTextureBake` 为 `null`。
   - §3.1 字段的合法、非法值；§3.2 每个分类的生效值与来源；旦换算。
2. `validate:yarn-library` 增加物性编辑的断言（提交、非法恢复、清空），以及“只改物性时三角座页求解结果不变”的断言；已有断言不改。
3. 除 §4 列出的默认值断言外，任何现有检查的期望值都不改。
4. 全量 `npm run validate`（53 项）与 `npm run build` 通过。
5. 浏览器（开发服务器）：纱线库填写、清空、非法值三种情况；填了物性的项目保存后再导入值仍在；新建与刷新后为 40 × 40；把一个包的能力改成未知值后导入，看到新提示；控制台无报错。截图存归档。

## 6. 改动范围

- 允许改：`src/actions/projectPackage.js`、`src/actions/importers.js`、`src/actions/exporters.js`、`src/state.js`、`src/domain/yarnLibrary.js`、新的物性纯函数文件、`src/actions/yarnLibrary.js`、`src/views/yarnLibrary.js`、`src/i18n/translations.js`、`styles.css`（iOS 段，物性分组需要时）、§4 与 §5 所列检查、新检查文件、`package.json`（只加一行）、`docs/FT3_1B_FORMAT_YARN_PROPS_TASK.md`、`docs/NEXT_TASK.md`（末尾一行）。
- 不改：`tools/`、`scripts/lib/`、`scripts/export-structure-centerlines.mjs`、`public/`、`vite.config.js`、其他 `src/` 文件。真需要改别处才能完成时，停下回报（§7）。

## 7. 停止条件

1. HEAD 或附件哈希不符。
2. 某条现有断言（§4 列出的默认值断言除外）要改期望值才能通过。
3. §5 第 1 条的不变性比较有任何字节不同。
4. 需要改 §6 范围以外的文件。
5. 以上之外的问题按最接近本文件意图的方式处理，在 §9 逐条列出“偏离任务书”。

## 8. 停下点

一个 `feat` 提交推送 `main`（含本文件 §9 与 `NEXT_TASK.md` 末尾一行：“FT-3-1b：项目格式（出图结果）、纱线物性、默认 40 × 40，见 FT3_1B_FORMAT_YARN_PROPS_TASK。”）；更新 ui-preview；停下等架构师复核，不开始 FT-3-1c。提交信息写：validate 项数与结果、build、不变性比较结果、改了哪些默认值断言与基线处理、偏离之处。

## 9. 执行记录（Codex 填写；架构师审查意见原文追加在此）

### 9.1 基线、范围与现场

- 开工及 2026-12-06 恢复时均为 `main @ e8a050ab00f707a2ad4bb12e9109c078062c42d6`。归档附件 127 行，SHA-256 为 `6422224d96da345be7177b90d4d36041a2d58c1d252e72f56a64504d2e3cfcae`；本文件 §9 之前保留附件“原文”内容，原文 SHA-256 为 `a4ebc671293d945071fb192fb409381946d4cf7faf1bf386ea75974c37f42260`。
- 证据根目录：`C:\Users\liuchen\Documents\KnitScape\archives\ft3-blender-page-2026-12-05\FT-3-1b\`。附件、临时启动器、日志、测试项目、截图和发布构建均归档于此；附件原件不进入仓库。
- 恢复审查确认当时的 14 个已跟踪改动、3 个任务新增文件均在 §6 白名单内，无半截编辑或冲突标记，相关 JS/MJS 解析检查及 `git diff --check` 通过。后续仅补本节和 `NEXT_TASK.md` 指定末行。
- 未修改、移动或提交用户 `PBR/`。对照 `FT-3-1a/input-manifest.json`，Nylon6 与 Spandex 共 10 张 PNG 的 SHA-256 全部一致；目录仍为 10 PNG + 2 JSON。两份 JSON 没有历史 SHA 记录，不把它们写成已做历史字节比对。

### 9.2 实现与默认值检查

- 项目包共用能力校验，保留 relaxed 规则，增加 bake 元数据、PNG 资源与路径一一对应校验；未知能力或未来整数版本带 `PROJECT_NEEDS_NEWER_VERSION`。直接 JSON 拒绝 bake，保存只写实际需要的能力，顺序为 relaxed、bake。
- `fabricTextureBake` 默认和新建为 `null`，导入经暂存资源登记；验证失败保留旧项目，换项目和新建释放旧 bake 资源。`getProjectData` 与包写入保留出图结果；本步没有生成或展示出图结果的界面。
- 纱线可选物性严格校验，来源区分 `user / assumedDefault / missing`，D 换算 tex 为 D/9；分类值仅为任务书假设，未标成实测，未接入 Machine、Simulation 或 SOP 固定参数。物性组四语、失焦/回车提交、非法恢复和清空已实现。
- 启动与新建默认 40 × 40，导入保留项目自身尺寸，5～300 范围不变。既有期望值只改 §4 的六处：`validate-needle-arrangement.mjs:42`；`validate-workspace-mode.mjs:24、47`；`validate-project-load-lifecycle.mjs:96、383、520`（行号按开工 HEAD）。
- 全仓默认依赖审查未发现其他需要改动的检查：yarn-length batch/failure/input/result/structure 已显式设置尺寸，two-ply 与 worker 已显式设置 48 × 60，SOP/contract/classic/render-boundary 使用自身显式输入，texture N48 属几何夹具。没有重录像素、哈希或截图基线，没有修改其他既有断言。

### 9.3 中断前专项证据

- `format-05-integrated-invariance.log`：17/17 通过。旧代码来自仓库外独立工作树 `C:\Users\liuchen\.codex\worktrees\ft31b-format-baseline\KnitScape`，HEAD 为 e8a050a。SOP：11 条目 / 1,327,098 字节；relaxed：1 条目 / 776 字节；空白项目：1 条目 / 852 字节；三组 `project.json` 与所有资源条目逐字节相同。两套 codec 输入相同事实，空白项目显式使用当前新建的 40 × 40，以隔离 §4 授权的默认值变化；不比较 zip 时间戳。
- `yarn-properties-green-04.log`：原有纱线库断言未改，新增物性提交、回车、非法恢复（含 number input badInput）、清空、单位与往返通过；实际求解结果和完整预览 render items 均与修改前相同。
- 全部尝试保留于 `format-runs.md` 与 `yarn-properties-runs.md`：格式 red-01、runtime-red 为新功能未实现时的预期失败；物性 green-01 的新增测试浮点输入错误已修正为实际输入字符串，没有改变原有期望；外部浏览器夹具启动器第一次失败、第二次成功也分别记录。
- 浏览器中已填写合成验收值 18 D、1.2 g/cm³、0.6；填充率 1.2 恢复 0.6 并提示原因，清空纤维密度后显示“未填”。保存再导入保留三项值与 D 单位，刷新后为 40 × 40；截图见 `browser-invalid-restored.jpg`、`browser-cleared.jpg`、`browser-physical-reimported.jpg`、`browser-refresh-40x40.jpg`。这些数字仅为测试输入，不是材料实测。
- 导出时下载事件等待超时，但实际下载文件已生成，保存为 `browser-physical-saved.knitscape` 后再导入验收，没有重复导出。未知能力包已显示“这个项目需要更新版本的 KnitScape 才能打开。”，原始 AX 记录见 `browser-needs-newer-version-ax.txt`。

### 9.4 中断与恢复

- 用户按实体 Escape 中断电脑操作；这是用户中断，不是测试失败。中断前 alert 关闭工具曾超时，随后已停止操作。`full-validate-01.log` 因此次中断不完整，原样保留，不作为全量验证结果。
- 用户恢复指令要求清理残留、全量从头重跑、同一浏览器操作工具连续失败两次即停下。恢复时结束第一轮验证进程树（根 PID 8644）及开发服务器（PID 12596，含其 esbuild 子进程）；完整 PID 清单见 `resume-stopped-processes.json`。复查无匹配的 validate/Vite 残留。浏览器清单中没有本任务遗留页面，用户其他页面未关闭。
- 恢复时 CUA 首次调用提示内核因闲置重置、未执行，第二次初始化成功；没有连续两次同一操作失败。已通过专项按用户要求引用既有记录，不单独重跑；全量 `npm run validate` 从第 1 项重跑，日志另存 `full-validate-02.log`。

### 9.5 偏离任务书与处理

- 开发阶段新验证器一度沿用 Vite 默认缓存路径；独立审查发现后，在允许新增的验证器内改为仓库外独立 current/baseline 缓存及 `configFile:false`。原运行记录保留，恢复后的全量验证使用修正版本；未修改 `vite.config.js` 或扩大文件范围。
- 用户中断与恢复后的重跑以本次明确指令为准，前一全量运行不计结果。下载事件等待及 alert 截图/关闭工具异常按实际记录，未将工具异常或中断计成产品测试失败。

### 9.6 恢复期间的浏览器工具停止点

- 恢复后启动外部开发服务器 PID 1852，准备补验新建与控制台。创建标签工具超时，但清单确认页面实际已打开（任务标签 673789691，127.0.0.1:5173）。按 ID、按 URL 连接该页连续两次返回 Debugger unattached；已依用户恢复指令第 3 条停下，不再调用浏览器工具。没有把这一工具阻塞或先前 Escape 中断写成产品失败。
- 已结束恢复时的开发服务器及子进程；任务标签因停止规则未继续调用工具关闭，留待用户或下次恢复处理。第二轮全量验证继续运行，未取到完整结论前不作为通过结果；原启动命令仅在全量通过后执行 build。截至该次停止时，尚未完成剩余浏览器验收、最终执行记录、feat 提交、main 推送与 ui-preview 更新。

### 9.7 用户再次恢复的执行口径（2026-12-06）

- 用户明确要求继续到 §8；保留第二轮全量验证，确认退出码、53 项结论和 build；只有进程已结束而日志不完整时才另启 `full-validate-03.log`。再次恢复时第二轮进程仍在结构纹理验证中正常运行，因此没有重启或创建第三轮日志。
- 用户明确授权剩余两项浏览器验收改用仓库外的一次性无界面脚本，采用全新浏览器上下文和当前代码的开发服务器，等计算结束及界面静止后读数并截图；脚本不提交。若这一次也跑不通，记录“未完成，交架构师在 ui-preview 上复核”，不阻塞提交。此授权取代 §9.6 的交互式工具阻塞；没有再调用交互式浏览器工具。

### 9.8 单次无界面补验结果

- **未完成，交架构师在 ui-preview 上复核**：待复核项为“新建”后 40 × 40，以及整个验收过程控制台无报错。按用户明确授权，这两项不阻塞本次提交。
- 外部临时脚本 `headless-acceptance-once.mjs` 只实际运行一次，日志 `headless-acceptance-01.log`，退出码 1。使用当前工作区开发服务器（独立端口 5187）、全新 Playwright context 与无界面 Edge 158.0.4370.61，沿用现有 `browser-*` 的控件操作、只读 DOM 约定和 C2-1 外部启动器的驱动路径；没有安装依赖或修改仓库脚本。
- 启动就绪等待在 60 秒超时：外部脚本错误地要求空项目的 `#feed-yarn-table` 节点不存在，而现有实现始终挂载该节点，无三角时仅隐藏。静态定位表明这是本次外部启动器的等待条件错误，不构成产品回归证据。遵照仅一次的要求，没有修正后重跑。
- `headless-acceptance-01/incomplete.png` 显示启动时 40 × 40，但未执行修改尺寸或点击“新建”，因此不作为新建验收结果。捕获的启动阶段 console.error=0、pageerror=0（另有 Lit 开发模式 warning），不等于整个未执行流程通过。
- 详细结果、DOM 文本和清理记录在 `headless-acceptance-01/result.json`、`incomplete-dom.txt` 与 `browser-runs.md`。finally 已关闭自建 context、browser、开发服务器；独立复查 5187 无监听者、无该临时 profile 的 Edge 残留。临时脚本、日志与截图均不提交。

### 9.9 最终验证与交付

- 第二轮从头执行的 `npm run validate` 已正常结束，**53/53 通过，退出码 0**；完整日志为 `full-validate-02.log`，起止时刻与退出码见 `integration-runs.md`。本轮包含新格式与三组旧 HEAD 不变性比较、纱线物性及其求解/渲染不变性检查。没有启动 `full-validate-03.log`，第一轮不计入结果。
- 随后执行 `npm run build -- --outDir <证据根目录>build`，**退出码 0**，构建耗时 3.85 秒；完整日志 `build-01.log`，发布文件及 SHA-256 清单 `build-manifest.json`。收取会话 14621 的最终退出码为 0，结束后复查无本轮 validate、临时开发服务器或 headless 脚本残留进程。
- 最终产品和检查改动仍限于 §6 白名单；本文件保留原任务正文，`NEXT_TASK.md` 只补 §8 指定末行。未改变其他既有断言或基线，未触发 §7 的代码/字节不变性停止条件。浏览器两项未完成按用户 §9.7 授权交架构师复核，不阻塞交付。
- 按 §8 以一个 `feat` 提交推送 `origin main`，再将本次归档构建发布到 `ui-preview`，完成后停止，等待架构师复核，不开始 FT-3-1c。最终提交与发布 SHA 见本提交和交付回报；发布命令、远端核对及产物核对记录保存在证据根目录。

### 9.10 架构师审查（2026-12-06）：通过

- 依据 `main @ 9472d77`、`ui-preview @ e5be698`。
- **架构师自己核对的**：
  - 一个 `feat` 提交，18 个文件都在 §6 允许范围内；`tools/`、`scripts/lib/`、`public/`、`vite.config.js` 未动；本文件 §9 之前与附件原文逐字一致。
  - 检查改动：现有检查只改了 §4 列出的 6 处默认值断言（48 × 60 → 40 × 40）；`validate-yarn-library.mjs` 只增不删。
  - 读码：`projectPackage.js` 的能力规则、读包顺序（先收条目、再校验 manifest 与能力、再按能力校验路径）、出图资产键白名单与一一对应、JSON 入口拒绝出图结果、`version > 3` 与未知能力带 `PROJECT_NEEDS_NEWER_VERSION` 且 message 不变，均与 §2 一致；`getProjectData` 经 `prepareProjectForSave` 过滤，没有出图结果时键集合不变；`yarnPhysicalProperties.js` 的默认值表、旦换算、来源与 §3.2 一致。
  - 浏览器（ui-preview `e5be698`，本机静态服务，Chrome 无界面，全新上下文，`zh-CN`）：启动 40 × 40；导入 SOP 后 48 × 60；“新建”确认后 40 × 40；纱线库详情“外观”之后出现“物性”组，橙色标签、三行、占位“未填 / 0.5（假设值）”、脚注与 §3.3 一致；导入在 SOP 能力列表后追加未知能力的包，弹出“这个项目需要更新版本的 KnitScape 才能打开。”，当前项目保持 48 × 60 不变；整个过程控制台只有 `favicon.ico` 404。**§9 交给架构师的两项（“新建”后 40 × 40、控制台无报错）由此完成。**
- **以执行方归档为准、架构师没有复核的**：全量 53 项与 build 的运行结果；`validate:fabric-bake-format` 的 17 项结果与 `e8a050a` 逐字节不变性比较；§9.2 末条“全仓没有其他依赖默认值的检查”的检索结论（佐证是只改 6 处断言而 53 项全过）；§9.3 的浏览器验收（填写、非法恢复、清空、保存再导入、刷新后 40 × 40）及其截图。
- **§9.5 两处偏离：接受。** 验证器缓存改到仓库外、`configFile:false`，没有扩大文件范围；中断后以用户恢复指令为准。
- 执行：中断恢复的处理（保留不完整日志并注明不计结果、从头重跑、工具连续失败即停、无界面补验只跑一次失败即交架构师）符合要求。§9.8 的失败原因是外部脚本的等待条件写错（要求一个始终挂载的节点不存在），不是产品问题；以后写等待条件先确认节点在空项目下是否挂载。

**1. 提醒用户（不是缺陷）**：SOP 各路实际分配的两支纱“N6/W(6040)”“20D裸氨纶”分类都是 OTHER，按 §3.2 没有纤维密度默认值。以后出图前需要把分类改成 N、OP，或直接填纤维密度，并填线密度。FT-3-1c 任务书将规定：出图所需的线密度或纤维密度为 `missing` 时拒绝出图，并列出是哪几支纱。

**2. 现场遗留（不是缺陷）**：§9.6 留下的任务标签（`127.0.0.1:5173`，开发服务器已结束）由用户手动关闭；Codex 不为此再调用浏览器工具。

**3. 结论：通过。** 下一步 FT-3-1c（本机服务：出图接口、与命令行等价对照、项目存取接口、面料预览调亮），任务书另发。
