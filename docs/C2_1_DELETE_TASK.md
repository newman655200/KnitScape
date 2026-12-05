
# C2-1 执行文件：按批准清单删除

- 起草：架构师（Claude），2026-12-04；依据 `main @ d01d0ef` 的 `docs/C2_CLEANUP_INVENTORY.md`（下称“清点报告”）与本文件原文 A 的更正和裁定。
- 授权：按本文件删除，**一个 `feat` 提交**；全量 validate（52 项）与 build 通过；给出 §3 的保留功能证据；更新 ui-preview；停下等架构师浏览器复核。文档正文（ARCHITECTURE、当前功能与算法、README、UI_STYLE_GUIDE、AGENTS）留给 C2-2，本次不改，只改本文件执行记录和 `NEXT_TASK.md` 一行。

## 1. 删除清单

1. **清点报告 §1.1、§1.2 中标“整文件删除”“部分删除”的条目全部批准**，范围、行号、保留边界照报告执行，包括 17 个根目录贴图文件、`electron/main.cjs`、`一键打包安装程序.bat`、`vite.config.js` 的 code-guide 段、`package.json` 所列各行与顶层 Electron `build` 对象。`package-lock.json` 用 `npm uninstall electron electron-builder` 更新，不手改，不动其他依赖。
2. **样式与文案**：清点报告 §5.1 的 38 键（四语 152 条）、§5.2 的 74 条完整规则与 1 个混合选择器；另加 U4 的 5 键（20 条）与 `styles.css:537–557` 5 条规则。`styles.css:1163` 失真注释一并改正。
3. **VRange 迁移**：新建 `src/yarnTexture/yarnTextureVRange.js`，内容为基准 `yarnUvWebglRenderer.js` 第 82–115 行逐字节切片（82 行说明注释 + 83–115 函数）；三处加载入口改到新路径（视图两处、`fabric-texture-material-input.mjs:30` 一处）；旧文件删除。不复制第二份算法。
4. **研究脚本与 lib**：清点报告 §7.1 的 8 个研究入口与 4 条 `study:*`；§7.2 标“整文件删除”的 11 个 lib；`generate-code-guide-lines.mjs` 与其命令。另按 U1、U2 删除原文 A 第 5 条所列文件。`fabricFormCloseoutSettings.mjs` 等标“保留”的照旧保留。
5. **原文 A 补充的删除**：U3 的 `createTintedTextureCanvas`；U4 的旧模板与 `failureMessage`；`needleArrangementOverlay.js:59–70 getNeedleTypeAtPosition`（只为演示服务）。
6. **函数级孤儿扫描**（删除后、提交前）：对保留的 `src/` 模块逐个导出名，查删除后在 `src/` 里是否还有使用者。新出现的孤儿只要不在本文件里，**不删**，列进报告等裁定。基准里本来就没有使用者的导出不算（只报告数量）。
7. **U5**：“更多”菜单没有可见项时不渲染按钮；开发模式下结构线试验与 Alt+Shift+L 照旧。
8. **不删**：清点报告标“保留”“保留（待定）”的一切（U1、U2 所列文件除外），`gh-pages`，`.gitignore`，`docs/` 正文与 `docs/archive/`，`public/` 素材与 SOP fixture，`tools/blender/` 六个文件，`export:structure-centerlines`。

## 2. 检查（55 → 52）

1. **整项退役 3 项**：`validate:operation-demo`、`validate:code-guide`、`validate:pbr-preview-lifecycle`。退役 pbr-preview-lifecycle 之前，先把 179–184 两条 `deepEqual` 与 149–168 的 snapshot fixture 原样迁入 `validate:multi-yarn-renderer`，把 360–362 的无 signal 扫描加载断言（含 Image fixture）迁入 `validate:yarn-library`。
2. **其余受影响的检查**按清点报告 §4 表中“建议”一栏执行，均批准，但以下面几条为准：
   - `validate:needle-arrangement`（原文 A 漏项）：226–230 改为恰好 0 次，说明改为“协调器之外，最终织物视图不读排针”；231–234 退役；随 `getNeedleTypeAtPosition` 删除，85–92 的循环映射断言退役；其余不动。
   - `validate:classic2d-ios-ui:117–118` 工作区单选 3 → 2（只剩 Classic 2D / 面料纹理）；任务栏 5 个操作数不变，改用按钮 id / aria-label 识别。
   - `validate:i18n:83–85` 改为精确断言“设置面板只有语言一行”。
   - `validate:yarn-simulation-worker` 只去掉 `pbrView` / `texturePerformanceMode` 两个刺激，不新增刺激。
   - `validate:preview-mode-isolation` 把切页刺激从 Classic ↔ PBR 改为 Classic ↔ 面料纹理，原有零计算、pending、代次、合帧计数断言的期望值不变。
3. **共用观测入口**：新建 `scripts/lib/yarn-simulation-observation.mjs`，导出 `observeYarnSimulation(server, args)`。它只复刻基准 `yarnSimulation.js` 中 `simulate()` 的数据部分：画布尺寸公式（容器尺寸 × scale × DPR）、`computeYarnSimulation` 的全部参数与默认值、`visibleYarnId` 归一、`resolveYarnRenderItems`、`copySolverResults`，不建渲染器。原来调用 `simulate()` 或截获 `drawYarnSimulation` 参数的检查（spandex-process-contract、two-ply-yarn、yarn-material-authority、renderer-material-boundary、multi-yarn-renderer、yarn-simulation-characterization、feed-yarn-pbr-renderer 等）一律改用它，不在各检查里另写一套。旧绘制参数里的 `yarnStrands` 是渲染器加过 UV 字段的副本；路径、点、顺序、计数类断言改对 `snapshot.yarnStrands`，只对 UV 字段的断言属于退役块。需要看 Classic 绘制时，沿用 `validate-classic-preview.mjs` 的桩画布做法。
4. **更名 3 项**（项数不变，脚本文件同步 `git mv`）：`path-uv-yarn-texture` → `validate:yarn-scan-texture`；`texture-cache-lifecycle` → `validate:yarn-texture-v-range`；`feed-yarn-pbr-renderer` → `validate:feed-yarn-material-assets`。其他名字不改。
5. **先在基准上跑通改写后的检查**：
   - (a) 先只加新文件（`yarnTextureVRange.js`、观测入口）、改检查，`src/` 其余不动；逐个运行全部改写、迁入的检查，必须通过。
   - (b) 基准上允许失败的只有“删除后才成立”的断言：工作区 2 个、设置只有语言、`needleArrangement` 读取 0 次、被删文件 / 状态 / 键 / 选择器不存在。报告里逐条列出这些断言和它们在基准上的失败信息。
   - (c) 然后删代码，再跑全量。
6. **禁止**：改任何期望值、容差、计数、顺序、错误类型或文案（上面 (b) 列出的行为变化除外）；重新录制基线；为让检查通过而放宽。改写后某个保留断言得不到原值，就停下回报（见 §5）。

## 3. 保留功能不变的证据

按清点报告 §3 执行，补充：

1. **Classic 2D 像素**：删除前在 `d01d0ef` 抓基准，删除后在同一环境复测（外部 SOP 包按 SHA-256 `5ff940f1…0b4d` 绑定；1600×1000、DPR 1）。三层画布原始 RGBA 逐字节相同是硬门槛。视口截图逐像素相同也是门槛；如果因“更多”按钮隐藏导致织物区域尺寸变化，不算失败，报告尺寸差并给出同尺寸裁剪的比较结果。场景：全部纱线正面 / 反面、每支纱单独可见、缩放拖动后。开发模式下结构线试验开和关各一张（基准与删除后对比）。
2. **T1 与结构贴图**：`validate:fabric-structure-texture`（T1 82 项哈希、结构贴图基线）在全量里通过；另在删除前后各跑一次 `bake:structure-texture`（SOP 参考、200 px/mm、默认参数），全部 PNG 逐字节相同，元数据除 `generatedAt` 外相同；`export:structure-centerlines` 的 `structure.json` 删除前后 SHA-256 相同。
3. **交互**：清点报告 §3 第三张表全部场景；滚轮缩放固定为原 `reverseScroll = false` 的方向。
4. **浏览器**：纱线库导入扫描 / PBR 贴图 → 面料纹理页生成纱线条带并导出（证明 VRange 新路径可用）；四个 `browser-yarn-length-*` 脚本通过；控制台无报错。

## 4. 执行步骤

1. 按随附指令核对 HEAD 与附件。
2. 抓 §3 的删除前基准（像素、烘焙、导出），存外部归档 `C2-1/baseline/`。
3. §2 第 5 条 (a)(b)。
4. §1 删除；§1.6 孤儿扫描。
5. 全量 `npm run validate`（52 项）与 `npm run build`；§3 删除后证据。
6. 执行记录写在本文件 §6；`NEXT_TASK.md` 追加一行。一个 `feat` 提交推送 `main`；更新 ui-preview；停下。
7. 提交信息写：整删 / 部分删文件数、删除行数（`git diff --shortstat`）、validate 55 → 52 与更名三项、基准上允许失败的断言条数、像素 / 贴图 / 导出三项是否逐字节相同、孤儿扫描新发现数。

## 5. 停止条件

1. 改写后的检查有任何保留断言在基准上不通过（§2 第 5 条 (b) 以外），或删除后得不到原值：停下，回报检查名、断言行、期望与实际，不提交。
2. Classic 画布 RGBA、结构贴图或导出有任何字节差：停下，回报首个差异位置和对应的删除段。
3. 发现删除某项会影响清点报告 §1.4 / 本文件 §1.8 的保留功能，而本文件没有处理办法：停下回报。
4. HEAD 或附件哈希不符：停下回报。

## 6. 执行记录（Codex 填写；架构师审查意见原文追加在此）

### 2026-12-04 C2-1 执行中止记录（未提交，待架构师裁定）

**状态：批准删除已落到工作区，Classic 视口截图未达到 §3.1 零差异门槛，停止后续验收、提交与发布。不能将本轮称为 C2-1 完成。**

#### 收件与基准

- 收件时为 `main @ d01d0ef64380f2fe6ebeaee8a52504457b91c7b2`，已跟踪文件无改动；保留工作区原有未跟踪交接附件。删除前再次核对 HEAD 相同。
- 指定附件为 96 行，SHA-256 `714b5cf383ec7f8f355cb95daeabeabe7bad43947bb9871cbc1c9fe4d7827ea0`。原件存入 `C:/Users/liuchen/Documents/KnitScape/archives/c2-cleanup-2026-12-03/C2-1/` 后核对同哈希；原文 A 原样追加至 C2_CLEANUP_TASK §6，原文 B 原样写入本文件。早先失去格式的粘贴未作为执行依据。
- 删除前基准位于上述归档的 `baseline/`，包含 Classic 三层 RGBA/视口截图、交互、200 px/mm 默认结构烘焙和结构导出。外部 SOP SHA-256 为 `5ff940f1c643618609974a4f8b1d97323b9dce39edee812e3bb312f74fb40b4d`，Classic 环境为 Edge 158.0.4370.45、1600×1000、DPR 1。
- CLI 使用项目默认 SOP；为保证 structure.json 的原始 SHA 可比较，归档 preloader 仅固定零参数 new Date 的 generatedAt，Date.now/有参数 Date/性能计时保持原样，未改写产物。删除前 structure.json SHA-256 为 `8c1be222d1435812384b8f73d782986f10be7d9711a5db7a39436ab03174d93a`。删除后 CLI 尚未执行，不能声称前后相同。

#### 检查迁移与删除前运行

- 29 个直接调整的保留检查，加 2 个受 VRange helper 间接影响的检查，共 31 个：最终 28 个通过，3 个只触发 §2.5(b) 允许的删除前断言。运行时其余原有生产源码未改，仅新增精确 VRange 文件及观测 helper、改检查和第三处 helper 导入。
- 三项允许失败如下（行号为迁移后的检查）：

| 检查 | 断言行 / 信息 | 期望 | 基准实际 |
|---|---|---|---|
| validate:classic2d-ios-ui | scripts/validate-classic2d-ios-ui.mjs:391，工作区选项数 | 2 | 3 |
| validate:i18n | scripts/validate-language-switching.mjs:83，settings must contain exactly one row: language. | 仅语言 1 行 | 3 行 |
| validate:needle-arrangement | scripts/validate-needle-arrangement.mjs:260，协调器之外，最终织物视图不读排针 | 0 次 | 1 次 |

- Classic UI 检查首次迁移运行出现测试夹具 `domainLibrary` 导入遗漏的 ReferenceError，恢复原导入后重新运行，全部保留断言通过，只剩上表允许的 3→2 断言；首次失败与第二次日志均保留，不掩盖为首次通过。没有修改保留期望值或容差。
- 最后结束的 validate:fabric-structure-texture 用时 2505.141 秒，reference/loose/all-k 三工况、T1 82 项哈希、重复 12 PNG/metadata 字节一致及平移比较均通过。此为删除前结果，不冒称删除后全量验证。
- 独立静态审查确认保留断言/fixture 未遗漏或放宽；扫描、VRange、无 signal Image fixture 与 strandLinks 精确断言均按批准迁移。证据在 `checks-baseline/`，含逐项日志、初次失败、最终结果和两份独立审查。

#### 已落地的批准变更

- 70 个获批 tracked 整文件逐个删除（包括旧 VRange 路径文件），没有递归删除目录或删除未跟踪附件；清单在 `approved-whole-file-deletions.json`。
- VRange 新文件为旧文件 82–115 行逐字节切片，三处入口迁移；旧渲染链退役。局部源码按清点边界删除，生产空“更多”菜单条件隐藏，DEV 结构线试验与热键保留。
- CSS 恰删 79 条规则（74+U4 的 5），混合选择器仅剪 code-guide 项、保留 .modal 声明，清除两个空 PBR media 容器并纠正失真注释；43 键×四语共 172 条翻译移除。保留 CSS 声明/顺序和翻译内容逐项核对一致，base.css 未改。
- npm 配置 55→52，三项脚本用 git mv 更名：path-uv-yarn-texture→yarn-scan-texture、texture-cache-lifecycle→yarn-texture-v-range、feed-yarn-pbr-renderer→feed-yarn-material-assets。其余名称不变。
- 实际运行 `npm uninstall electron electron-builder --ignore-scripts --no-audit --no-fund`，原生移除 290 个 Electron 独占依赖，未手改 lock、未新增包，123 个保留节点仍在。保留包版本/来源/完整性/依赖声明不变；npm 仅将 @types/node 与 undici-types 各重标 optional:true / peer:true，保留路径为 Vite optional peer。精确记录在 `npm-lock-metadata-review/`。
- 变更后 48 个已有 JS/MJS 文件 node --check 通过；这只是语法检查，不代表运行验收通过。

#### Classic 删除后对照与停止原因

- 同一浏览器版本、SOP、窗口尺寸和 DPR；前后捕获均完整，捕获过程中 console/page errors 为空。
- 全部 7 个场景 × 3 层画布，**21 份原始 RGBA 全部逐字节相同**。7 张视口截图中 6 张逐像素相同，`yarn-1-front-viewport.png` 不同。
- 该图前后均为 **539×844**；差异 **347 个像素**，最大单通道差 **2**。按行扫描首个不同像素为 **(529, 0)**，原 `[198,198,199,255]`，后 `[198,198,198,255]`。对应 RGBA 字节偏移为 2118（蓝通道）。比较期望为 0 个差异像素，实际为 347，外部 compare-classic.py 返回 1。
- 前后 DOM rect 同为 x=1045.5、y=114、width=538.5、height=844，transform、画布尺寸/层级、所选纱线和缩放均一致。因此不属于 §3.1 的“更多按钮隐藏造成尺寸变化”例外。
- 差异尚不能归因于某个删除段；不能据此断言渲染算法变化或已查明浏览器原因。删除前另一次只读重复捕获已出现 trial-on 截图 698 个像素、最大通道差 2，同时 21 份 RGBA 仍相同；原始基准未被替换，该旁证也不用于豁免零差异门槛。
- 对照总表：`post/pixel-comparison.json`；首差与布局明细：`post/pixel-difference-detail.json`；原图：`baseline/classic/yarn-1-front-viewport.png`、`post/classic/yarn-1-front-viewport.png`。
- 没有重新录制基线、增加容差、改期望、重复捕获以挑选通过结果，或用画布一致替代截图验收。

#### 范围审计与孤儿扫描

- 只读范围审计原始结果为 559 项中 57 项 raw Git 字节比较失败，原 FAIL 报告保留。诊断确认均是 Git LF 与现有工作区 CRLF 表示差：56 个未改文件 Git diff 为空；另一项 workbench 反向替换两处获批导入后与删除前 raw hash 相同。保护文件中命中旧 276 项清单的 112 项原始哈希全部相同。没有重录基准或重写审计结果。说明见 `post/scope-audit/line-ending-diagnostics.md`。
- 新 VRange 逐字节、52 项/三更名、直接依赖及 lock 图在原审计中均通过。public、tools/blender 六文件、export 入口、机器/纱长/Classic 核心、C2-2 禁改正文保持；当前 C2 任务书与 NEXT_TASK 一行按任务要求更新。
- 孤儿扫描覆盖保留的 119 个 JS 模块/367 个导出；新出现完全无 src 消费者的导出 **1 个**：`src/simulation/yarnLengthSolver.js:11` 的常量 `NOT_SET`，原消费者是本次获批删除的旧反馈模板。**保留不删，等裁定。** 新出现无消费者函数 0 个。
- `cubicArcLength` 失去外部消费者但同模块仍调用，不是死函数；VRange 两个 src 动态入口有效。基准原有无外部消费者 108 个、含同模块引用也无消费者 36 个，只报数量，不列为新增。详见 `orphans/ORPHAN_REPORT.md`。

#### 未完成项与交接

- 因 §3.1 截图门槛未通过，**未运行删除后全量 52 项 validate、build、200 px/mm 烘焙/结构导出对照、四个 browser-yarn-length 检查，以及删除后完整交互/素材 UI 复验**。前期已有基线和准备脚本不计为这些项目通过。
- **没有创建 C2-1 提交，没有 push main，没有更新 ui-preview。** HEAD 仍为 d01d0ef，批准删除与检查迁移保持为工作区未提交改动。git mv 产生的暂存重命名也保留；没有覆盖用户其他未跟踪附件。
- 停止等待架构师/用户裁定截图证据及后续处理；没有进入 C2-2，也没有自行修复、豁免门槛或提交未验收代码。


### 架构师裁定（2026-12-04，C2-1 截图差异停止）

1. **停得对**，按任务书字面执行，没有替换基线、放宽容差或挑选结果。
2. **事实**：7 个场景 × 3 层画布原始 RGBA 共 21 份逐字节相同；7 张视口截图尺寸、位置、缩放都相同，其中 6 张逐像素相同。1 张（第 1 支纱单独可见、正面）有 347 个像素不同，最大单通道差 2，首个差异在 `(529, 0)`，是灰色区域 199 → 198。删除前源码未改时，你独立重复截图也出现过同类小差异。
3. **判断**：差异不来自删除。织物是画在这三层画布上的，画布字节完全相同，说明绘制结果没变。截图多出来的是浏览器把画布合成到页面时的结果（缩放、CSS 变换、抗锯齿），同一份代码重复截图本来就有这种噪声。如果是删掉的样式改变了合成方式，7 个场景应该都受影响，而且差值不会只有 1～2 级灰度。
4. **任务书的错（架构师）**：§3.1 把视口截图逐像素相同定为门槛之前，没有先要求在基准上重复截图，确认截图本身是否确定。这一条改为：
   - 三层画布原始 RGBA 逐字节相同：仍是硬门槛（已满足）。
   - 视口截图：尺寸、位置相同，且每张差异最大单通道 ≤ 2；超过就停。差异像素数和位置照实记录。
   - 停止报告里补一张小表：删除前同源码重复截图的差异像素数与最大差（你已有的数据，照实填，不再补拍）。
   本次 347 像素、最大差 2 的结果**接受**，不重拍。
5. **孤儿扫描 `NOT_SET`**：保留，不在 C2 处理。它是求解器状态值的常量；`feedYarnTable.js:150`、`domain/yarnLengthInput.js:45` 用的是同名字面字符串，统一引用属于另一类整理，不属于“删除不用的功能”。
6. **继续**：删除后全量 `npm run validate`（52 项）与 `npm run build`；结构贴图烘焙与 `structure.json` 删除前后对照；剩余浏览器验收（任务书 §3.3、§3.4）。全部通过后一个 `feat` 提交推送 `main`，更新 ui-preview，停下等架构师浏览器复核。提交信息加一行：视口截图 6/7 逐像素相同，1 张 347 像素、最大差 2，按本裁定接受。

### 2026-12-04 裁定后继续执行：已有截图证据复核

附件22行、SHA-256 `13fe43de06eaef922f4e1ef60505bea0f97db70dc00006d0b9534316ea1a7d6e` 核对一致；HEAD仍为d01d0ef，119个当前源码模块的SHA与停止时快照全部相同，Git diff统计也与停止记录相同。以上架构师裁定原文追加；原附件移出工作区、归档保存。

以下小表来自已保存的删除前同源码重复截图，未补拍，也未替换原始基准：

| 场景 | 差异像素数 | 最大单通道差 |
|---|---:|---:|
| all-front | 0 | 0 |
| all-back | 0 | 0 |
| yarn-1-front | 0 | 0 |
| yarn-2-front | 0 | 0 |
| zoom-pan | 0 | 0 |
| trial-off | 0 | 0 |
| trial-on | 698 | 2 |

原删除后截图按本次裁定复核：7张尺寸与位置均相同、最大通道差均≤2；6张差异0，第1支纱正面347像素、最大差2，接受。21份原始画布RGBA全同的硬门槛保持。NOT_SET继续保留。本轮继续运行尚未完成的全量验证、构建、CLI和浏览器验收；旧停止记录保留为当时状态，不将恢复执行写成已完成。

### 2026-12-04 截图裁定后恢复验收：浏览器反馈检查停止记录

**截图裁定已执行；现停在另一处保留断言。未修改仓库中的四个 browser-yarn-length 脚本、断言、期望或产品代码，没有提交、推送或更新 ui-preview。**

1. 附件22行与SHA-256 `13fe43de06eaef922f4e1ef60505bea0f97db70dc00006d0b9534316ea1a7d6e`一致，原文已原样追加；停止时119个src模块SHA与恢复前快照全部一致，Git变更统计核对一致。已有截图按新裁定接受，不重拍；上表为既有同源码重复截图数据。NOT_SET继续保留。
2. 执行四个原样浏览器检查的外部启动器 `run-post-browser.mjs`，第一项 `browser-yarn-length-feedback` 在 **scripts/browser-yarn-length-feedback.mjs:89** 失败：`D: model-only qualification missing`。原断言为 `reading.text.includes("未经实机验证")`，期望 true、实际 false；进程exit 1，后续input/batch/structure均未进入。启动器错误日志位于 `post/browser-yarn-length/failure.json`，console/page errors为0。
3. 只读定位：该脚本第87行仅等待 `[data-preview-validity="DESIGN_PREVIEW"]` 可见，第88行马上读取Feed card.innerText。独立诊断按相同可见控件流程记录：即时 `data-pending="true"`，页脚为“正在求解；没有新结果的格显示‘—’。”，断言子串不存在；等待既有DOM `data-pending="false"` 后，同一页脚为“只按模型几何求解，未经实机验证。点‘模型求解’一格看可解范围和详情。”，子串存在。实际精确文字及完整DOM读取见 `post/browser-yarn-length/pending-diagnosis.json`。诊断未改应用状态、生产代码、原检查、期望或截图。
4. 代码证据：`feedYarnTable.js`、`yarnLengthDetailsSheet.js`、四个浏览器检查相对d01d0ef无修改；feedYarnTable页脚原逻辑按pending选择 `iosFeed.pendingFooter` / `iosFeed.footer`，两个翻译键保留。故失败观察发生于pending期间，并非“未经实机验证”文案被删除。等待条件不足已定位，但**没有自行向原检查或外部回放器增加新的等待语义，也没有将诊断中的稳定结果算作原检查通过**。原§5.1保留断言停止要求仍有效；后续等待条件应由架构师裁定。
5. 并行的92状态交互复测在停止通知前已完成，原脚本exit0、complete=true，console/page errors均0。逐字段比较有3个即时DOM transform差异，全部状态字段和对应后续稳定DOM一致；该观察如实保留，不把整份逐字段比较冒称完全一致：

| 记录点 | 删除前 transform | 删除后 transform | 后续对应记录 |
|---|---|---|---|
| desktop / wheel-coalesced-before120ms | translate(-16.7543px,-17.0435px) scale(1.089) | translate(-18.825px,-19.15px) scale(1.1) | after120ms相同 |
| desktop / pending-wheel-resize-before | translate(0px,0px) scale(1) | translate(-18.825px,-19.15px) scale(1.1) | settled相同 |
| touch / touchend-active | translate(0px,0px) scale(1) | translate(31px,19px) scale(1) | ended相同 |

完整证据在 `post/interactions/manifest.json`、`comparison.json`、`transform-differences.json`。

6. 独立只读审查指定8个生产模块与observe helper，未发现可行动的范围越界/正确性问题，14项保留文本块比较一致。报告 `post/final-independent-review.md`；该审查不替代未通过的运行验收。
7. 本轮尚未启动删除后全量validate、build、CLI烘焙/结构导出、小屏交互及素材UI验收；CLI前置核对与外部脚本准备完成但运行次数为0。四个纱长browser脚本只执行了第一项的初始D阶段，不能声称四项通过。所有子任务已暂停，没有进行中的验收进程。
8. HEAD仍为 `main @ d01d0ef`，原批准删除及检查迁移留在工作区。本次仅追加裁定/证据/停止记录，未改生产源码；未创建提交、未push、未发布。等待架构师明确浏览器检查应在何种完成条件下观察结果，再继续剩余验收及原计划的单个feat提交。


### 架构师裁定（2026-12-04，C2-1 浏览器反馈检查停止）

1. **停得对**：没有改断言、没有改等待、没有把诊断结果算作通过。
2. **判断：检查脚本的等待条件有缺陷，不是删除造成的功能变化。**
   - `browser-yarn-length-feedback.mjs:87` 的 `observe()` 只等 `#feed-yarn-table [data-preview-validity="DESIGN_PREVIEW"]` 出现。`DESIGN_PREVIEW` 是 `GLOBAL_STATE.previewValidity` 的初始值（`state.js:32`），计算开始前就已经满足，所以这个等待对用例 D、E 实际上什么都没等。能不能读到最终文案取决于计算比读取快还是慢，属于竞态。
   - 同一个元素上本来就有计算状态：`feedYarnTable.js:109` 的 `data-pending=${pending}`。你的诊断显示 `pending=false` 后页脚文案正确，“未经实机验证”这条文案和 Feed 页源码都没变。
   - 删除后读得更早，可以由页面变轻、加载变快解释；只要计算能正常结束、结束后的文案与状态正确，就不是保留功能的回归。
3. **处理（批准改等待条件，不改期望）**：
   - 下面 4 处等待都加上 `[data-pending="false"]`，即等“这个有效性状态 + 计算已结束”：`browser-yarn-length-feedback.mjs:87` 与 `:122`、`browser-yarn-length-batch.mjs:25`、`browser-yarn-length-input.mjs:18`。断言、期望文案、超时 30 s、读取内容一概不改。
   - **先在基准上验证**：在 `d01d0ef` 的独立工作树（源码未改）上，用改过等待的四个 `browser-yarn-length-*` 脚本各跑 3 次，必须全部通过；再在删除后的工作区各跑 3 次，必须全部通过。所有运行结果照实记录，不挑选。
   - 另在 `d01d0ef` 上用**原脚本**（未改等待）跑 `browser-yarn-length-feedback.mjs` 3 次，只记录通过 / 失败次数，不作门槛，用来说明竞态在基准上是否也存在。
   - 改后任一次失败：停下回报（检查名、断言行、期望与实际、当时 `data-pending` 与页脚文字）。
4. **交互复测里 3 处瞬时 DOM `transform` 差异**：状态字段和稳定后的 DOM 都相同，接受，照实记录即可。
5. **继续**：全量 `npm run validate`（52 项）、`npm run build`、删除后烘焙 / 导出对照、剩余浏览器验收；全部通过后一个 `feat` 提交推送 `main`，更新 ui-preview，停下等架构师浏览器复核。提交信息加一行：四个浏览器纱长脚本的等待条件改为“有效性状态 + data-pending=false”，基准与删除后各 3 次全部通过；原脚本在基准上 x/3 通过（填实际数）。

### 2026-12-04 浏览器等待条件裁定执行：基准输入草稿断言停止

**按最新裁定第3条“改后任一次失败：停下回报”停止。等待修改后的基准第一次运行在输入草稿断言失败，没有继续第二/三轮或删除后轮次；没有提交、推送或更新ui-preview。**

- 新附件为24行，SHA-256 `fe02ebf80d11c81a2f7137e98bbe8f82da2cdfcf7822fc35d1d3969c9285b4dd`，与用户先前转达值一致。原文已原样追加，附件存入外部C2-1归档；没有使用同名旧截图附件替代。开工HEAD为main d01d0ef，119个已保留src模块SHA与停止快照一致。
- 用受管工作树工具创建独立基准 `C:/Users/liuchen/.codex/worktrees/c21-browser-baseline/KnitScape`，detached HEAD为d01d0ef，初始tracked状态干净。复用现有网页依赖的junction，Vite使用独立外部cache及5181端口；未修改基准生产源码、package或lock。
- 先在此基准使用原feedback脚本各跑一次，共3次；**通过0/3，失败3/3**，均为第89行D:model-only qualification missing，现场pending=true、页脚为“正在求解；没有新结果的格显示‘—’。”。按裁定只记录、不作门槛；三份原始结果全部保留。
- 然后仅在独立树的feedback两处、batch一处、input一处追加 `[data-pending="false"]`。静态复核为3文件、4行选择器修改，断言/期望文案/读取内容/30秒超时逐字未变，基准src diff为空。structure脚本未改。主工作区尚未同步这4处修改。

| 改后基准第1轮步骤 | 实际结果 |
|---|---|
| browser-yarn-length-feedback 完整入口 | PASS（此前D/E等待问题未再触发） |
| browser-yarn-length-input.setup | PASS，四路目标23已收敛应用 |
| input.rejectCase("A-zero", "0") | FAIL，第44行，raw draft/custom validity |
| 后续input / batch / structure，第2/3轮，删除后各轮 | 未运行；按首次失败即停 |

首个改后失败：

- 文件/行：`scripts/browser-yarn-length-input.mjs:44`，基准工作树路径见上。
- 断言：`draft.inputs[0].value === value && !draft.inputs[0].valid`；报错 `A-zero: raw draft/custom validity`。
- 期望：输入值字符串`"0"`且浏览器`validity.valid === false`。
- 实际：`{ feed: 0, yarn: 0, value: "0", valid: true, notice: "" }`。读取值正确，浏览器validity为true。
- 当时`data-pending="false"`、`data-preview-validity="VALIDATED"`；页脚为“只按模型几何求解，未经实机验证。点“模型求解”一格看可解范围和详情。”。console/page errors均为0，进程exit 1。
- 失败发生于输入草稿读取，尚未执行后面的blur/Enter提交；不能据此断言0已被保存为目标纱长。

只读源码证据：基准`feedYarnTable.js:68`为`type="text" inputmode="decimal"`，没有pattern/required等原生有效性约束；71–73行的@input只清notice并dispatch，没有设置非空customValidity。74–84行在blur/Enter时调用领域setter，失败恢复原值，79行清空customValidity。该文件在主工作区相对d01d0ef也没有修改。因此当前停止点是原检查对“输入尚未提交时应valid=false”的期望与基准UI处理不匹配，不是C2删除引起；未自行修复产品、删断言、改期望、延长等待或继续跑以挑选结果。

独立静态审查还确认外部runner覆盖四脚本全部导出用例及setup/pair依赖，完整计划为每轮36步骤，没有添加额外等待/重试。原来的3处瞬时transform差异按最新裁定第4条接受并保留原始记录，没有重跑交互或截图。

证据统一在外部`C2-1/browser-wait-ruling/`：`REPORT.md`、`baseline-original-1/2/3`、`baseline-patched-1/failure.json`、`wait-patch.diff`、`STOP-state.json`、`independent-review.md`。完整报告SHA-256为`2b1234c1945502890c51428ec289e915c144aab79ff75069df31fbb0f18caef0`。runner早期元数据为LF规范化文本hash，实际文件CRLF raw hash另有说明，原始记录未被改写，见`runner-hash-encoding-note.json`。

基准Vite服务已核对PID/命令行后停止；独立工作树与4处等待补丁保留以供审查，没有基准提交。主区四个浏览器脚本相对HEAD仍无差异，原C2删除改动保持。尚未启动删除后全量52项validate/build、CLI烘焙/结构导出、小屏和素材UI验收。等待架构师裁定输入草稿validity契约或检查处理范围，再恢复原计划。


### 架构师裁定（2026-12-04，C2-1 浏览器输入检查停止）

1. **停得对**，判断也对：失败发生在未删代码的基准上，与 C2 删除无关。
2. **根因：四个 `browser-yarn-length-*` 脚本在 U-2 之后就没有真正跑过。**
   - U-2（`e13a136`）把纱长输入改成 `type="text" inputmode="decimal"`，打字时不做校验，失焦或回车时调领域校验，不通过就恢复原值并显示“未保存”提示（`feedYarnTable.js:68–85`）。`input-44` 期望“打字中途的 0 已经是无效状态”，那是 U-2 之前数字输入框的行为。
   - U-3（`73135ef`）只改了这四个脚本的选择器，提交信息写明“仅检查语法和迁移差异，未执行浏览器回放”。
   - 原反馈脚本在基准上 0/3 通过，也说明等待竞态一直存在。
3. **任务书的错（架构师）**：C2-1 §3.4 要求“四个 `browser-yarn-length-*` 脚本通过”，起草前没有核实它们在基准上是绿的。与第 8 次错误同类，这是第 9 次。
4. **C2-1 内的处理**：不在 C2 里修改这些脚本的期望（那是界面契约问题，另行处理）；C2 只需证明删除前后行为一致。§3.4 中这四个脚本的要求改为：
   - 主工作区同样应用四处等待修改（与基准工作树相同的 4 处，断言、读取内容、30 s 超时不改）。
   - 四个脚本各在基准工作树跑 3 次、删除后跑 3 次，共 6 次。门槛：同一脚本 6 次的结果完全相同，即同为通过，或同在同一断言、同一报错信息处停止；到停止点为止记录的读数（行、输入、有效性、页脚文字，不含截图字节与时间戳）6 次相同。
   - `browser-yarn-length-feedback.mjs` 已在基准完整通过，6 次必须全部通过。
   - 基准自己的 3 次结果不一致（脚本本身不确定），或删除后与基准不同：停下回报。
5. **记入待办（C2 之后另立小任务，不在本次做）**：按 U-2 现行界面更新这四个浏览器回放脚本，契约按现行界面定为：打字中途不标无效；失焦或回车时校验，不通过则恢复原值、显示“未保存”、求解结果不变。更新后必须真正跑通才算完成。
6. **继续**：上面 6 次对照通过后，删除后全量 `npm run validate`（52 项）、`npm run build`、烘焙 / 导出对照、其余浏览器验收；全部通过后一个 `feat` 提交推送 `main`，更新 ui-preview，停下等架构师浏览器复核。提交信息加一行：四个浏览器纱长脚本按“删除前后各 3 次结果一致”验收，各脚本的结果（通过，或停在哪条断言）；脚本已过期，契约更新另立任务。

### 2026-12-04 过期脚本裁定执行与后续待办

- 本次按最新裁定同步四处等待，不修改四个浏览器脚本的断言、读取或30秒超时；逐脚本分别执行基准3次与删除后3次，以结果、停止断言/报错及停止点前读数一致为门槛。feedback必须6次全部通过。原截图和3处瞬时transform差异继续按既有裁定接受，不补拍。
- **C2之后另立小任务（本次不实现）**：按U-2现行界面更新四个browser-yarn-length回放脚本。契约为打字中途不标无效；失焦或回车时校验，无效则恢复原值、显示“未保存”，求解结果不变。更新后必须真正运行通过，不能以语法检查或迁移差异审查代替浏览器验收。
- 用户中断后重复发送同25行附件，已再次核对与归档逐字节相同；裁定原文仅追加一次，未覆盖原始运行证据。

### 2026-12-04 过期脚本裁定执行：batch基准自身不一致，停止

**已触发最新裁定第4条“基准自己的3次结果不一致（脚本本身不确定），或删除后与基准不同：停下回报”。batch基准前两次已在不同断言停止且原读数不同，因此未继续第3次、batch删除后或structure。没有重试、修改断言或增加等待。**

1. 本次25行附件SHA-256 `163fc0fa4e0ca01504c57b09ffbad1a688906a1140f720596613bc8780765c4b`已核对并归档，原文原样追加一次；用户中断后重复发来的同内容副本也已核对，不重复追加。main和基准HEAD仍为d01d0ef，主区119个保留src模块SHA与停止快照一致，独立基准src diff为空。
2. 主工作区已应用批准的4处等待，与基准三个文件逐字节相同；唯一差异是feedback两处、batch/input各一处选择器追加[data-pending="false"]。structure未修改；断言、期望、读取内容及30秒超时均未改。
3. 使用新外部runner按脚本分别启动独立浏览器，每脚本计划基准3次+删除后3次；structure保留batch.setup/pair前置。原读取的before/draft等evaluate结果、count/getAttribute、capture、失败现场均完整记录。整页domSnapshot另存，截图字节/执行耗时不进入指定读数比较。没有增加等待或重试。

| 脚本 | 基准 | 删除后 | 前后对照结论 |
|---|---|---|---|
| feedback | 3/3完整PASS | 3/3完整PASS | 六次所有原始trace完全一致，门槛通过 |
| input | 3次均第44行A-zero: raw draft/custom validity | 3次均同一断言/错误 | 六次到停止点的原始trace完全一致，按裁定对照通过；脚本本身仍FAIL |
| batch | 第1次停155行；第2次停88行 | 未运行 | 基准自身不一致，停止 |
| structure | 未运行 | 未运行 | 停止后不再启动 |

已执行14次（feedback6、input6、batch2）；其余10次未执行。14次浏览器版本一致、检查脚本hash一致、console/page errors均为空。独立审查另行解析原始JSON，未调用执行agent的比较器，复算同样结论。

#### batch两次失败的精确差异

| 项目 | baseline-batch-1 | baseline-batch-2 |
|---|---|---|
| 已完成步骤 | 8 | 1（setup） |
| 停止步骤 | stale | filters / even |
| 断言文件/行 | browser-yarn-length-batch.mjs:155 | browser-yarn-length-batch.mjs:88 |
| 错误 | D: actual slot replaced | even: R10 selects exactly the requested feeds |
| 原断言期望 | replacement.selections[0].yarnId != selected.selections[0].yarnId | 双数路选中零基索引[1,3]，即界面第2/4路 |
| 原断言实际 | replacement和selected的首路yarnId均为"0" | 原readings读到[0,2]，即界面第1/3路 |

两个运行在共同的第4次读取就已有首个非时间差异：`$.reads[3].result.selections[0].checked`，首轮false、次轮true；这对应even筛选后首轮已读到[1,3]、次轮仍读到[0,2]。全trace首个结构差异为`$.steps`长度8与1。详见`browser-obsolete-ruling/baseline-batch-differences.json`。

**原断言读取与稍后失败诊断分开记录，不互相替代：**

- 第1轮D-replaced的原reading仍是旧yarnId"0"，所以第155行失败。capture/catch稍后的DOM已出现Batch B新ID；catch诊断为pending=true、DESIGN_PREVIEW，页脚“正在求解；没有新结果的格显示‘—’。”。后来的新ID不能拿来替换失败时的旧reading。
- 第2轮even原reading仍选[0,2]，所以第88行失败；catch稍后只读已变成[1,3]，pending=false、VALIDATED，页脚“只按模型几何求解，未经实机验证。点‘模型求解’一格看可解范围和详情。”。后来的正确选择也不计为原断言通过。
- 这些都是同一个未删代码基准在不同运行的读取结果；没有归因于C2删除，也没有据此自行调整脚本时序。

#### 时间戳处理和证据范围

- 裁定允许排除时间戳。`src/actions/yarnLibrary.js:23`明确生成`yarn-${Date.now()}`；只对完整yarn-13位时间戳[-碰撞后缀]的时间部分建立逐run双射，保留前缀、碰撞后缀、资产唯一性与跨行/跨记录引用同一性；不修改浏览器时钟、不改变原始读数。
- 独立复算证实实际归一仅在baseline-batch-1的57个yarnId字段命中同一Batch B时间ID，其余13轮无归一；所有非时间值、字段、类型和数组顺序保持。本次不一致是checked布尔值和停止断言，不属于时间戳例外。
- 原始及比较数据均在外部 `C2-1/browser-obsolete-ruling/`；包括各run的trace/failure/manifest/result、time-id-map、comparison-trace、runner、环境hash，以及`independent-review.md`。此前原脚本0/3和上次失败记录全部保留，未重录。

#### 当前交接状态

- 基准5181与主区5179的本轮Vite进程（26748/6244）均核对命令行后停止；独立工作树和4处等待补丁保留供审查，没有基准提交。
- 已把C2之后按U-2契约更新四个浏览器脚本、并真正运行通过的独立任务记入待办，本次未实现。
- 未启动后续全量52项validate、build、删除后CLI烘焙/结构导出、小屏与素材UI验收；CLI本轮只做只读前置核对，运行次数仍0。此前92状态交互和截图的裁定接受结果保持，不重新拍摄。
- 主区C2删除及批准的等待补丁保持为未提交改动；没有commit、push或ui-preview发布。等待架构师裁定基准batch脚本的不确定性及后续验收处理。

# C2-1 停止④裁定：browser-yarn-length-batch 基准自身不一致

接《C2-1浏览器脚本过期裁定_给Codex.md》（25 行，SHA-256 163fc0fa…765c4b）。本文件只改 batch、structure 两个脚本的验收方式，其余条款不变。

## 0. 认定
- 停止正确。feedback、input 两项 3 + 3 对照通过，接受。
- batch 在未删代码 d01d0ef 上两次停在不同断言（:88 读到第 1、3 路；:155 替换前后纱线 ID 都是 "0"），随后的诊断读到正确值。判断：断言在界面动作生效之前读取，与停止②同类的竞态，与 C2 删除无关。
- 架构师错误（第 10 次）：裁定③用“删除前后一致”作门槛，却没先要求确认 batch / structure 在基准上可重复。

## 1. batch 不进 C2 验收门槛
- 仓库里的 batch 脚本保持现状（只含已批准的 :25 等待），C2 内不再修改。
- 两次基准原始读数保留在归档；报告写明“batch 基准不确定，不作 C2 门槛”。

## 2. batch 覆盖范围的替代证据（两项都做）
- 2a 静态清点：列出 batch 脚本用到的选择器、data-* 属性、界面文本 / i18n 键，以及批量纱长编辑界面所在源文件引用的 i18n 键和 CSS 类；逐项确认删除后树里仍存在，且定义与基准逐字节相同。清单与结果写进报告。任一项缺失 → 停止。
- 2b 测量副本（只放归档目录，不进仓库）：复制 batch 脚本，只做一种改动——每个界面动作之后的断言改为“轮询读数，直到等于期望值或 5 秒超时，再用最后一次读数断言”。不改期望值、不加重试、不改步骤。副本与原脚本的 diff 附在报告里。
  - 基准跑 3 次。3 次结果（通过 / 停止行号 + 报错 + 读数）完全一致 → 删除后跑 3 次，须与基准完全一致。
  - 基准 3 次仍不一致 → 放弃 2b，不再改副本，不停止；报告记录读数，C2 以 2a 为准继续。

## 3. structure
- 先在基准跑 3 次。一致 → 删除后 3 次须完全一致（原裁定）。
- 不一致 → 不停止，按 §1、§2 同样处理（静态清点 + 一次测量副本）。

## 4. 后续
- 按任务书继续：删除后全量 52 项 validate、build、烘焙 / 导出对照 → feat 提交 + 更新 ui-preview。
- 仍须停止的情况：2a 有缺失项；2b 或 structure 在基准一致而删除后不一致；任务书其他门槛不满足。
- C2 之后的脚本更新任务加一条：四个脚本里“动作后立即读取”的断言改为等待到期望状态（或超时）；更新后须在同一源码上连续 3 次结果一致。


# 2026-12-04 批量脚本裁定执行：structure 测量基准稳定、删除后最终读数不同，停止

**状态：触发本次裁定 §4 的停止条件。没有提交、推送或更新 ui-preview。主区 C2 删除保持未提交，等待架构师裁定。以下记录取代此前“batch 基准不一致即停”的当前状态；历史原始记录全部保留。**

## 收件与范围

- 附件 `C2-1批量脚本基准不一致裁定_给Codex.md` 为27行，SHA-256 `e32854ac25e47b823c9199fbddcb16fefbb26ccfe8b66cdb9a9fcec0a1573679`，与用户指定值一致。原件已归档；文件没有单独“原文”区，全文原样追加到本任务 §6 一次。收件凭证为 `batch-ruling-receipt.json`。
- 主区 `C:/Users/liuchen/Desktop/KnitScape` 仍为 `main @ d01d0ef64380f2fe6ebeaee8a52504457b91c7b2`。独立基准工作树仍为同一 HEAD；本轮前后主区119个保留源模块hash全同、基准src diff为0。四个仓库浏览器脚本主区/基准逐字节相同，仍仅含此前批准的4处pending等待；本次没有新改生产代码或仓库浏览器脚本。
- 本轮完整证据根目录为 `C:/Users/liuchen/Documents/KnitScape/archives/c2-cleanup-2026-12-03/C2-1/`；以下路径均相对此目录。

## §2a 静态替代证据

**batch和structure均无缺失项、无相关定义正文变化。**

| 范围 | 逐项清点结果 |
|---|---|
| batch脚本使用 | 41条CSS/DOM选择器、11条role/text定位、23次dataset读取对应21个data属性、16个UI文本映射 |
| 批量编辑共享UI | 97个i18n键、388个四语定义；63个CSS类、148条相关规则，原始定义字节一致 |
| structure扩展覆盖 | 75个使用项、120个定义片段/12个源文件；22个i18n键、88个四语定义，全部保留且原始定义字节一致 |

逐项位置、原文、散列和判定见 `batch-ruling/static/REPORT.md`、`batch-usage.md/json`、`ui-i18n-css.json`、`structure-usage.md/json`、`summary.json`。动态i18n分支、状态颜色和共享控件类另经独立复核。4个标记类在基准也无独立CSS规则，不误报为删除后缺失；既有换行差异与实际定义片段的字节核对分开记录。

## §2b / §3 实际运行

| 脚本 | 基准3次 | 删除后 | 裁定处理 |
|---|---|---|---|
| structure原脚本 | 第1次在原:59 `Deletion invalidates selection before any new batch` 失败；第2、3次全部通过 | 未运行 | 基准不确定，按§3转静态清点和一次测量副本，不以此停工 |
| batch测量副本 | 原:160 `D: reject whole batch including earlier target` 失败、相同失败、全9步骤通过 | 未运行 | **batch 基准不确定，不作 C2 门槛**；按§2b放弃测量，以通过的§2a继续，不再调整副本 |
| structure测量副本 | 3次均全5步骤通过；21条最终断言样本及原batch.setup/pair前置读数完全一致 | 第1次全5步骤通过，但4个非时间最终读数字段不同；第2、3次未运行 | **基准一致而删除后不同，触发§4停止** |

本轮共10次浏览器运行，console error/pageerror均为0。先前已获接受的feedback六次PASS及input六次同旧断言/读数保持原结论，不重新运行。

测量副本只在归档目录，batch保留26条原谓词、structure保留10条原谓词及报错；动作、步骤、原等待和截图调用保持，新增内容仅为最多5秒的读数轮询，无动作重试。首跑前独立审查补齐了runner的固定对照读数与真实失败frame记录；batch的 `invalid.before` 和 `stale.selected` 均原样记录，未重新读取或重写固定对照。7次测量的副本/runner/loader冻结hash一致。完整diff为 `batch-measurement.diff`、`structure-measurement.diff`，审查见 `measurement-independent-review.md`。

batch前两轮原:155/156已满足ID变化/选路清空，但固定replacement读数仍pending=true、DESIGN_PREVIEW、模型结果为“—”；原:160最终读到VALIDATED与22.9999，因此与固定对照不等。第三轮固定replacement已VALIDATED而通过。按裁定保留这一不确定性，不修改副本来消除它。

## structure停止的精确证据

差异均发生在原 `browser-yarn-length-structure.mjs:29` 的 `Explicit feed count` 断言最终样本。该谓词检查selectedCount，达到期望时记录了同次完整读数；没有把轮询中间样本计入比较。

| 最终样本 | 基准3次 | 删除后第1次 |
|---|---|---|
| `assertions[0]`，aba选路 | selectedCount=2、勾选[0,2]；整卡text含“批量设置纱长（2 路）…” | selectedCount=2、勾选[0,2]；整卡text含“批量设置纱长（1 路）…” |
| `assertions[14]`，occupiedOldSlot选路 | selectedCount=1、勾选[0]；text含1路、disabled=false、feedback为空 | selectedCount=1、勾选[0]；text为未选择呈现、disabled=true、feedback为“先勾选路” |

共4个差异字段：两处text、第二处disabled、第二处feedback。双方这两处均pending=false、VALIDATED，页脚相同；所有rows、inputs及其他比较字段一致。只排除了原有Date.now资产ID的时间部分，未排除或归一这些非时间字段。

独立审查从原始 `sample-end` / `assert-final` 事件重建四次运行各21个最终样本，逐项等于保存的measurement-trace，复算出相同4项差异。因此“原断言全部PASS”不能替代本次要求的最终读数一致门槛。尚不能仅据这些读数判定C2删除是根因，也没有自行放宽门槛或改等待条件。

证据：`batch-ruling/structure-post-stop-details.json`、`structure-measurement-independent-differences.json`、`structure-measurement-final-sample-proof.json`、`structure-measurement-stop-independent-review.md`；逐次结果与环境指纹见 `batch-ruling/REPORT.md` / `summary.json`。

## 已完成的其他验收与中止范围

- `npm run build` 本轮退出0，耗时6.119秒。实际打开dist产物，最终织物区空“更多”菜单及DEV试验菜单均不存在，三层画布存在，console/page errors为0；见 `post/npm-final/build-run.json`、`post/production-menu/manifest.json`。DEV结构线开/关仍沿用此前已接受的像素证据。
- 默认SOP、200px/mm的 `bake:structure-texture` 本轮退出0：12张PNG及元数据共13个文件与删除前原始字节全部相同。元数据SHA-256为 `3eec67bcc4dcbf396c3a2b1694d1d2c71bbe34822573294cbc3b60d2bc5fce7c`。
- `export:structure-centerlines` 本轮退出0：9个文件原始字节全部相同；`structure.json` SHA-256保持 `8c1be222d1435812384b8f73d782986f10be7d9711a5db7a39436ab03174d93a`。两CLI均使用与基准相同的原始日期preloader、Node/npm、默认SOP和d01d0ef-dirty generatorVersion，没有事后改写产物。见 `post-cli/bake-comparison.json` / `export-comparison.json`。
- 小屏390×844补充交互11状态完成，业务/控件/尺寸一致、无控制台错误。滚轮两侧均+450和−600；原生touchEnd后350ms采样scrollTop为基准1051、post885，后续451/285及rect.y延续166偏移，共9个状态字段差异。脚本未等待惯性滚动终止，不能把采样位置称为稳定终点；按批准U7记录原有页面滚动和触摸控件行为，不重录基准。见 `post/interactions-small-screen/independent-review.md`。
- 素材UI诊断副本已在终止操作生效前完成，原进程exit0：真实Library多文件入口导入public的alpha baseColor和roughness，面料页分别导出off、scan/fullScan、scan/vRange三份ZIP；CRC、PNG尺寸/数据、metadata来源/资产/裁剪范围核对通过，新VRange模块HTTP200、无旧模块请求，console/page/request errors为0。没有独立scan上传入口，不声称调用了processYarnScanFile；24节点/100px/mm仅为软件验证设置，不冒充物性实测。见 `post/materials-ui-observed/manifest.json` 及3份ZIP/metadata/file hash清单。
- 素材UI首次运行被操作者约7分钟时提前取消；真实stack处在480秒计算等待，不能判产品或harness失败。旧manifest没有实时保存进度，导致操作者误判为240秒等待已过；原记录和 `cancellation-correction.json` 保留。后续外部副本仅加只读进度/阶段保存及新输出路径，原操作、断言、超时不改，diff为 `materials-ui-observed.diff`，没有覆盖任何基准。
- 全量 `npm run validate` 已启动，但在本次structure停止后中止，**没有52/52结果**。日志显示前7项完整通过：fabric-geometry、yarn-simulation-worker、classic2d-ios-ui、u1u2-domain、sop-machine-preview-input、single-jersey-knittability、fabric-texture；第8项fabric-structure-texture运行中被停止，其余44项未启动。运行943.078秒，退出4294967295来自外部取消，不是保留断言失败。见 `post/npm-final/validate-run.json`、`validate-cancellation.json`、原始stdout/stderr。删除前的82哈希通过不得冒称本轮全量通过。
- 此前Classic三层21份RGBA逐字节一致、视口347像素/最大通道差2及92状态交互3处瞬时transform差异，继续沿用已获裁定接受的原始证据；本轮未补拍或重录。

## 后续与交接

- 等待架构师裁定structure“选中数量已满足，但按钮文本/禁用提示尚不同”的最终读数差异；不运行post2/3、不再调整测量副本，不自行视作可忽略。
- C2之后单独更新四个纱长浏览器脚本：按U-2契约，打字中途不标无效；失焦/回车校验，不通过则恢复原值、显示“未保存”、求解结果不变；动作后的断言等待期望状态或超时，更新后必须实际跑通，并在同一源码上连续3次结果一致。本次不实现。
- 主区HEAD仍为d01d0ef，所有批准删除及等待补丁保留为未提交改动；没有feat/docs提交、push或ui-preview更新。当前任务正文及NEXT_TASK唯一新增交接行记录本停止，原有未跟踪用户附件保留。

- 收尾核对：已停止本轮自建5179/5181服务，命令行/PID/时间见 `batch-ruling/server-stopped.json`；独立工作树保留供裁定。`source-integrity-final-handoff.json` 再次确认主区119源hash无变化、基准src diff为0、四个脚本前后相同。
- 只读 `git diff --check` 另报4处已有新增EOF空行（C2_CLEANUP_TASK:108、needleArrangementOverlay:58、yarnLengthSolverFeedback:20、yarnScanTexture:438），不冒称格式检查通过；停止后未改这些文件，日志为 `batch-ruling/final-diff-check.*`。


# C2-1 停止⑤裁定：structure 测量副本删除后读数不同

接《C2-1批量脚本基准不一致裁定_给Codex.md》（27 行，SHA-256 e32854ac…573679）。本文件只裁定 structure 差异的判别方式和后续，其余条款不变。

## 0. 认定
- 停止正确。静态清点、batch 处理、build、烘焙 12 PNG + 元数据、中心线 9 文件、ZIP 导出、VRange、小屏 11 状态、validate 前 7 项：接受。
- 两处差异是同一现象：批量按钮显示的是上一步的选择（选 2 路显示“1 路”；选 1 路仍禁用、提示“先勾选路”）。两种解释：
  - A 读得太早：测量副本只轮询 selectedCount，按钮可能在之后的帧才更新；快照里的按钮字段没被等待条件覆盖。这是我在停止④设计测量副本时的漏洞。
  - B 真回归：删除的代码里有东西顺带触发了按钮刷新，删除后按钮停在旧状态（选 1 路不能批量设置，用户可见）。
- 目前不能区分 A、B。不允许用“A 更可能”放行。

## 1. 判别试验（只在归档目录，不改仓库）
- 1a 静止读数：在 structure 测量副本每个断言点，轮询条件满足后，再等 pending=false 且批量卡片 DOM 连续 1000 ms 无变化（MutationObserver），最长 10 s；然后读：按钮文本、disabled、提示、整卡文本、selectedCount、勾选路。基准 3 次 + 删除后 3 次。
- 1b 最小复现（不经脚本流程）：两棵树各新开页面，勾第 1 路 → 静止后读；再勾第 2 路 → 读；取消第 1 路 → 读；取消全部 → 读。读数同 1a。各 3 次。
- 两项都记录每次读数原文和静止所用时间。

## 2. 按结果处理
- 情况 A：两棵树 1a、1b 静止读数全部一致，且按钮与选择一致（2 路显示“2 路”、选 1 路时可用）→ 差异属于测量副本读得太早。structure 的比较改用 1a 静止读数；从第 1 项重新跑删除后全量 52 项 → 继续任务书（提交、ui-preview）。
- 情况 B：基准按钮正确，删除后静止读数仍停在上一步 → 回归。停止，不修复。在删除改动里二分定位（按文件 / 按 CSS 规则 / 按翻译键分批恢复），报告：引起差异的最小改动、按钮刷新原本靠什么触发、删除后为什么不触发。修法另行裁定。
- 情况 C：基准静止读数本身也停在上一步，且两棵树一致 → 已有缺陷，与 C2 无关。按情况 A 继续，缺陷写进 C2 之后的待办，附 1b 复现步骤。
- 其他（基准 3 次不一致、删除后时对时错等）→ 停止，报告原始读数。

## 3. 其他
- 被中止的 validate 第 8 项不单独补跑；情况 A / C 时从第 1 项完整重跑 52 项。
- C2 之后的脚本更新任务加一条：比较快照时，等待条件要覆盖每个被比较的字段，否则等界面静止后再读。


# 2026-12-04 结构脚本静止读数裁定执行：基准第3次整卡文本不同，按“其他”停止

**当前状态：本次25行裁定 §2“其他（基准3次不一致、删除后时对时错等）→停止”成立。没有归入A/C，没有启动完整52项重跑，没有提交、推送或更新ui-preview。此前记录与基准全部保留。**

## 收件与执行边界

- `C2-1结构脚本读数差异裁定_给Codex.md` 核对为25行，SHA-256 `16143cb11f7e1125b36fd7b95b80ae527195dcc522cdd218db1bd0193e320b59`；归档原件同哈希，全文原样追加至任务书§6一次。收件凭证为 `structure-settled-ruling-receipt.json`。本次用户原件保留为未跟踪文件，不纳入提交。
- 主区仍为 `main @ d01d0ef64380f2fe6ebeaee8a52504457b91c7b2`；独立基准同HEAD。接手核对主区119个保留源模块hash无变化、基准src diff为空、四个仓库浏览器脚本主/基逐字节一致。没有修改仓库源码、断言、期望、旧测量副本、旧证据或构建产物。
- 新试验及原始读数仅在 `C:/Users/liuchen/Documents/KnitScape/archives/c2-cleanup-2026-12-03/C2-1/structure-settled-ruling/`。以下路径相对此目录，另注明者除外。

## 新观测器与首跑前审查

- 1a相对上轮冻结的structure测量副本仅增加一处hook：原谓词满足后，先静止观测，再执行原check。原10条谓词、动作、报错和21个实际断言点保持；原batch.setup/pair仍作前置。
- MutationObserver附着Document，过滤整张 `#feed-yarn-table` 的attributes、characterData、childList及整卡/祖先替换；明确要求pending=false且卡片连续1000ms无DOM变化，最多10秒。超时先于成功判定，不因迟到回调接受超过上限的结果。
- 按钮文本/disabled/提示/整卡文本/selectedCount/勾选路，以及pending、validity、页脚逐项读原文；等待耗时、quiet耗时和变更/替换次数独立保存。按钮正确性不作为等待条件，以免隐藏稳定错误状态。比较只去掉timing记录；本次静止字段不含生成资产ID，无需时间ID归一。
- 首跑前独立审查修正了10秒判定先后和暂缺节点读数的安全返回，随后冻结。原始副本不被覆盖。四个实际运行的runner/observer/loader/1a副本hash完全相同，差异见 `structure-settled-copy.diff`，冻结指纹在各 `.result.json`。
- 1b独立最小复现也已准备并审查：新页面通过真实UI创建三角，确认至少两路、无预选，然后勾第1路、勾第2路、取消第1路、取消全部；不用batch/structure工厂或直接修改业务状态。因1a基准先触发停止，1b没有执行，不能声称其通过。

## 实际执行数量与结果

| 运行 | 原断言 / 静止点 | 与基准第1次比较 | 按钮与选择一致 | 静止等待范围（ms） |
|---|---|---|---|---|
| baseline-1a-1 | PASS，21点 | 自身 | 全部一致 | 1000.1–1993.3 |
| baseline-1a-2 | PASS，21点 | 全部一致 | 全部一致 | 1002.0–1893.5 |
| baseline-1a-3 | PASS，21点 | **6处整卡文本不同** | 全部一致 | 1000.2–1601.2 |
| post-1a-1（停止门槛后误启动） | PASS，21点 | 与基准第1/2次一致，与第3次不同 | 全部一致 | 1001.3–1636.1 |

实际共4次1a、84个静止点；计划中的post-1a-2/3和全部6次1b未运行。所有84点ready=true、pending=false、quiet至少1000ms，最长总等待1993.3ms，没有达到10秒上限。逐点未舍入时间原文在每个运行的 `settled-readings.json`；原谓词采样、capture和读取在 `raw-original-evidence.json`。所有4次进程exit0，console/page errors为空。

**执行失误单列：**执行器把“比较第三次基准”和“启动post第1次”放进同一次工具编排，比较输出不一致后没有在依赖边界停住，误启动post-1a-1。发现后停止后续调度并尝试核对进程以中止，但这一轮已自行完成，实际没有执行kill；不能写成已中止或未执行。其完整证据保留且明确标为误运行，不用来放行，也没有继续post2/3或1b。

## 本次停止的精确差异

- 基准第1/2次的比较数据完全一致；第3次仅 `$.settled[2..7].reading.cardText` 共6个字段不同，每处都只是第1路首槽纱线名 **`Yarn 1` → `Batch B`**。没有数值舍入、时间戳、截图字节或耗时差异参与该结论。
- 首差为第3个静止点（零基索引2），aba阶段原:33 `Immediate invalidation; recreated/moved assignment must never inherit selection`。卡片原文中的其他纱线、22.9999/17.9994求解显示、选中路、按钮文字/禁用/提示、pending、validity和页脚保持相同。后续5个静止点延续同一名称差异。
- 静止前的原谓词样本也已读到第一槽的资产身份不同：第1/2次为Yarn 1、ID `"0"`，第3次为Batch B、ID `"yarn-1796395955300"`。差异不是同一生成ID的时间部分，不能按时间戳归一。第二个静止点仍一致；其后冻结源码依次执行重新分配Yarn 1、提交23，再分配/新增Batch B、提交18及原solver等待，之后读数分歧。`first-divergence-evidence.json` 保留此前与此后的原始样本。没有每个原生输入事件的独立时序日志，不能据此声称已定位某个点击失效或具体根因。
- 本轮三次基准的63个点中，选2路时按钮显示2路、选1路时按钮可用、未选时禁用并显示“先勾选路”。这说明已观察到的这些静止按钮读数正确；但不能据此排除裁定要求比较的整卡文本，更不能在1b未执行、基准整体不一致时判定A/C。
- 原始证据已经表明差异发生在同一未删除源码基准的不同运行中。没有据此宣称C2删除造成回归，也没有宣称已定位整卡纱线名不同的根因。此处不满足情况B的“基准正确、删除后静止按钮仍错”前提，因此没有进行恢复文件/CSS/i18n的二分或修复。
- 完整六处原文见 `baseline-1a-3.comparison.json`；原静止样本及未处理文本分别保留在三份基准目录。执行者与独立审查者逐字段复算，均确认停止成立。

## 后续状态

- 本次只准备了外部 `C2-1/run-validation-after-settled.py`，**没有运行**；`post/npm-final-settled/` 未创建。不会用前轮通过的7项或被中止的第8项拼接成52项全量通过。
- 本附件§0已接受的静态清点、batch处理、build、烘焙12PNG+元数据、中心线9文件、ZIP/VRange、小屏11状态、前轮validate前7项，保持其原有证据和限定；本轮没有重跑或重录。
- C2之后脚本待办补充：比较快照时，等待条件覆盖每一个被比较字段，否则等界面静止后再读。既有U-2输入契约、动作后等期望状态/超时、实际跑通和同源码连续3次结果一致要求仍保留，本次不实现。
- 更新任务书§6和NEXT_TASK唯一新增交接行。批准删除保持未提交，用户其他未跟踪附件保留；等待架构师对本次基准整卡文本不一致及未执行的1b作后续裁定。
- 本轮Vite 5179/5181进程经完整命令行核对后已关闭，两端口无监听；见 `server-stop-record.json`。独立工作树、资源junction、新旧证据全部保留。完整执行摘要为 `REPORT.md` / `summary.json`，不会用误启动post的通过结果改变OTHER停止分类。

# C2-1 停止⑥裁定：structure 静止读数基准第 3 次纱线身份不同（第 5 修订版，取代 SHA-256 366f2e4a…、c5a782a8…、2b5c6e5c…、7b98c8cb…、1dbd7edf… 五个版本）

接《C2-1结构脚本读数差异裁定_给Codex.md》（25 行，SHA-256 16143cb1…e320b59）。本文件裁定 structure 的去留和 C2 余下验收；停止⑤裁定的 §1a、§2 由本文件取代，1b 以本文件 §2 为准，其他文件的条款不变。

## 0. 认定
- 停止正确。
- 停止⑤的按钮问题：4 次运行（基准 3 + 删除后 1）共 84 个静止观测点，按钮文本、禁用、提示、选中的路全部正确 → 原差异是读得太早（测量副本只等 selectedCount，架构师第 11 次错误）。删除后只有 1 次，C2 是否影响按钮由 §2 的 1b（基准 3 + 删除后 3）最终确认。
- 误启动的删除后第 1 次：步骤与裁定相同，数据有效，保留为补充证据，不单独作放行依据；执行顺序的偏差已记录，接受。
- 新差异：基准第 3 次在 aba 阶段原 :33，第 1 路第一槽是 “Batch B” 新 ID 而不是 “Yarn 1”/0，延续 6 个观测点。发生在未删代码上，不是 C2 引起。原因未知，候选至少两种：① 运行之间状态没隔离（上一次运行建的 “Batch B” 留在浏览器存储里被读回）；② 批量设置作用到了上一步的选择。C2 内不定位、不修。

## 1. structure 不进 C2 验收门槛
- 与 batch 相同：仓库脚本不改，静止读数副本不再继续；报告写明“structure 基准不确定（纱线身份），不作 C2 门槛”，附基准三次与误启动一次的读数。
- 报告同时写明：纱线分配 / 批量设置路径删除后的行为证据只有误启动那 1 次（21 点与基准第 1、2 次一致），是单次证据。

## 2. 这一区域剩下的 C2 证据：1b 最小复现
- 两棵树用同一种方式提供页面（都用开发服务器，或都用 build 产物），报告写明。每次运行用全新浏览器上下文、存储为空；两棵树用同一种方式加载同一个起始项目（默认启动项目或同一份项目文件导入，至少 2 路，报告写明用哪种），起始状态须为没有路被选中；加载后若已有路被选中，先只点这些路的勾选框逐一取消，静止后的状态作为起始状态（第 0 步），读数记入报告，与后面四步按同样的规则比较。
- 每次读数（第 0 步和后面四步）读：按钮文本、禁用、提示、整卡文本、selectedCount、选中的路；每次运行的全部读数原文和每点静止用时都记入报告，不论通过与否。
- 步骤：勾第 1 路、勾第 2 路、取消第 1 路、取消第 2 路（此时没有路被选中），每步只点该路的勾选框，静止后读（静止判据同停止⑤ 1a）。不用“全选 / 全不选”类按钮，不点批量设置，不改纱线。
- 任一次运行没走完四步，或任一点 10 s 内没有静止 → 停止，报告原始读数。
- 基准 3 次全部判定完，才启动删除后运行：
  - 任一步（含第 0 步）的按钮文本 / 禁用 / 提示 / 选中的路 / selectedCount 在基准 3 次间有不一致 → 停止。
  - 基准 3 次所有字段（含整卡文本）一致 → 删除后比较所有字段；只有上述字段一致、其他文本不一致 → 删除后只比较上述字段。
  - 删除后 3 次逐次与基准比较，比较完一次再启动下一次；比较字段完全一致 → 通过，有任何不同 → 停止。

## 3. 之后
- 1b 通过后：从第 1 项完整跑删除后全量 52 项 → 任务书余下步骤（feat 提交 + ui-preview）。
- 报告列出不作门槛的检查：batch、structure（理由 + 读数），以及代替它们的证据：静态清点、1b、误启动那 1 次、烘焙 / 导出逐字节、92 状态交互复测。

## 4. C2 之后的待办加两条
- 查清 aba 纱线身份差异：先确认回放运行之间存储是否隔离，再查选择变化后马上点批量设置是否作用到上一步的选择；找到原因后附可重复复现，再定修法。
- 四个浏览器纱长脚本更新后，连续 3 次结果一致才能再进入任何验收门槛。


### 2026-12-04 第5修订身份裁定执行：1b首次基准准备失败，停止

**状态：按用户本轮第4步及新裁定§2“任一次运行没走完四步……停止”执行。只启动baseline-1b-1，准备阶段退出1；第0步和四个勾选步骤均未开始。不是1b通过，不是10秒静止超时，也不能据此判定C2产品回归。没有重试或修改启动器后重跑。**

#### 收件、范围与原文

- HEAD仍为`main @ d01d0ef64380f2fe6ebeaee8a52504457b91c7b2`。129条tracked状态与上次停止快照逐项一致；119个保留src模块原始SHA全部一致；附件移出后untracked仅本任务书、公共观测helper、VRange。独立复核未发现意外改动；四处pending等待、C2_CLEANUP_TASK原文A与NEXT_TASK一条交接均有既有授权。本轮未改生产代码、仓库检查或旧证据。
- 本次31行第5修订裁定已从docs移到`C:/Users/liuchen/Documents/KnitScape/archives/c2-cleanup-2026-12-03/C2-1/`；移前、移后SHA-256均为`f4ef0fbec5c0c335620cb53b6343a4897773f00f0620b9e4b28ec9b7ee1d7844`。全文在停止⑥记录之后空一行原样追加一次：原任务书64401字节不变，追加原文从字节偏移64402开始，4261字节，追加片段同哈希。
- 一并移出仓库的另外6份附件：`C2-1截图差异裁定_给Codex.md`、`C2-1结构脚本读数差异裁定_给Codex.md`、`FT-2b_任务书_给Codex.md`、`FT-2b审查与BL-0任务书_给Codex.md`、`T6a-3b_审查与T6a-3c任务_给Codex.md`、`T6a-3c_参考稿.zip`。全部移后复核同哈希；已有两份同名归档与移入原件逐字节一致。收据为`identity-ruling-attachment-move-receipt.json`、`identity-ruling-preflight.json`、`identity-ruling-append-receipt.json`。

#### 本轮1b环境与全部实际结果

- 基准使用既有独立工作树`C:/Users/liuchen/.codex/worktrees/c21-browser-baseline/KnitScape`，HEAD为d01d0ef，生产src/样式/依赖声明/public/tools相对HEAD无差异；四个仓库浏览器脚本与主工作区逐字节一致。计划两棵树均用开发服务器（5181/5179），实际只启动并使用了基准5181，删除后服务器未启动。
- 起始项目选择同一外部`SOP-restored-23-8x3-retest.knitscape`，来自`archives/knitscape-sop-retest-2026-10-29/browser-continuation/`，SHA-256为`5ff940f1c643618609974a4f8b1d97323b9dce39edee812e3bb312f74fb40b4d`。通过“导入”按钮和文件选择器加载；这记录了尝试导入的文件，不声称本轮已等待到导入完成。
- Edge 158.0.4370.45、Node v20.17.0、1600×1000、DPR1、zh-CN。显式新建browser/context，不传storageState；初始cookies/origins均空，页面初始localStorage/sessionStorage均0项。about:blank安全源访问存储报错单独原样记录，不与应用源空存储混淆。
- 旧静止观测器逐字节复用，SHA-256为`991a20871ac248f6f4745041346b14f8cbe4ef28483212dc4c3af3e0228354a0`；但本次尚未调用到它。新启动器冻结SHA-256为`44468cabac5ae548fba3bebacf47769c46289895cdc785c20eed3abac9d85bbb`，失败后未修改。

| 项目 | 原始结果 |
|---|---|
| 实际运行 | baseline-1b-1，exitCode=1，FAIL |
| 停止位置 | prepare:project-loaded；run-1b.mjs:159:37 |
| 错误原文 | `Error: Exactly one usable feed 0 is required` |
| generationBefore / generationAfter | `0` / `0` |
| importedChoices / steps | `[]` / `[]` |
| 第0步、四次checkbox动作、静止读数数量 | `0 / 0 / 0` |
| console/page errors | `[]` |
| 子进程用时（原始值） | 1.7969999999995707秒 |

全部原始记录在`identity-ruling-1b/baseline-1b-1/manifest.json`、`events.jsonl`（11条，从run-created到run-finished）；上级目录另有`baseline-1b-1.result.json`、stdout/stderr日志。manifest保留空存储、全部准备动作、原始卡片和页面文本/HTML及勾选集合。没有第0步或后续静止样本，因此不能填写按钮比较或每点静止耗时；catch中的DOM只是失败诊断，不冒称静止读数。停止摘要与证据散列为`STOP-summary.json`、`evidence-hashes.json`。独立审查确认记录相互一致、只存在这一个运行目录。

#### 本轮执行工具错误（由执行者负责）

只读源码确认：本轮启动器run-1b.mjs:149使用`page.waitForFunction(async before => ...)`。本机Playwright-core 1.60.0打包实现`D:/Anaconda3/envs/fedzlab-py312/Lib/site-packages/playwright/driver/package/lib/coreBundle.js:18371–18414`直接取得predicate结果，在18397–18400执行`if (success) { fulfill(success); return; }`。异步函数返回Promise对象，先被判为真；之后即使Promise最终得到false，也没有再次判断和轮询。启动器也未检查返回handle的值，因此导入就绪等待提前放行，随后在代次仍0且没有路时失败。这是本轮验收工具的错误，不是C2源码回归证据；也不能据此认定SOP导入本身失败。首跑前静态审查未识别该问题，责任在执行者。

#### 停止范围与既有证据

- 没有baseline第2/3次、任何post 1b、比较器运行、完整52项validate、build、提交、push或ui-preview更新。基准服务器PID4988经完整命令行核对后关闭，5179/5181无监听；见`identity-ruling-server-stop.json`。独立基准工作树保留，不回滚既有C2改动。
- 按新裁定：`batch基准不确定，不作C2门槛`；`structure基准不确定（纱线身份），不作C2门槛`。structure基准三次与误启动一次的全部读数继续保存在`structure-settled-ruling/baseline-1a-1/2/3`及`post-1a-1`各目录；删除后纱线分配/批量设置行为证据只有误启动那一次（21点与基准第1/2次一致），明确是单次证据。
- 替代证据中的静态清点、误启动单次、烘焙/导出逐字节一致、92状态交互复测沿用已有获裁定接受的原始记录，不冒称本轮重跑；1b尚未完成，替代证据链尚未闭合。旧52项中断日志和旧build结果均不计本轮通过。
- C2之后待办继续保留：先查aba运行间存储隔离，再查选择变化后立即批量设置的作用对象，附可重复复现后再定修法；四个纱长脚本按现行契约更新且同源码连续3次一致后才能重新进入验收门槛。本轮不实施。
- 按用户停止要求等待后续指示，不自行修补启动器后继续。不创建未验收feat提交；提交信息所需截图行、等待条件实际次数、排除项及替代证据仍为后续通过后提交要求，不能现在声称已经满足。

### 架构师裁定（2026-12-04，C2-1 1b 启动器停止）

本裁定补充《C2-1结构脚本基准身份差异裁定_给Codex.md》（第 5 修订版，31 行，SHA-256 `f4ef0fbe…7844`）§2、§3 的执行方式；只有第 6 条改变它 §2 中两处“→ 停止”的去处（第 6 条写明是哪两处），其他条款不变。此前各份裁定要求写进提交信息的内容照旧。

1. **停得对**：停在首次失败，没有修补后重跑，没有把失败现场当作第 0 步读数，没有启动其他运行。
2. **认定**：`baseline-1b-1` 在 `prepare:project-loaded` 失败（项目代次 0 → 0，可用路 `[]`），没有产生任何产品读数，判为**无效运行**：不计入基准 3 次，不算基准不一致；原始记录保留，报告照列。执行方判断原因是启动器的就绪等待把异步条件返回的 Promise 判为真、提前结束；这一判断还没有复现，本裁定按它处理，第 3 条的 30 s 加载条件同时用来检验：修正后仍加载不完，说明另有原因。
3. **修正（只改启动器；不改产品代码，不改停止⑥裁定的起始条件、读数清单、步骤和比较规则）**：
   - 启动器和运行产物放在仓库工作区以外（归档目录或临时目录），不进入 feat 提交。
   - 每个等待条件在每次轮询时先求出结果（需要异步读取的，先 `await` 得到值）再判断；轮询函数检查结果类型，不是 `boolean` 立即报错退出，按第 6 条处理；不得把 Promise、`undefined` 等当作真或假。
   - 项目加载完成的条件，三项全部满足才算：项目代次大于导入前的值；可用路列表包含停止⑥裁定 §2 要勾选的第 1、2 路；页面静止（判据同停止⑤ 1a）。从点击导入起 30 s 内不满足 → 记录当时三项的值，按第 6 条处理。
   - 报告附 `baseline-1b-1` 所用启动器的 SHA-256、修正后启动器的 SHA-256，以及两者之间的完整 diff。之后的自检和 6 次正式运行都用这一个修正后的启动器（自检用参数控制只做到第 0 步，不另写脚本），中途不得再改。
4. **自检（不计入）**：在基准树上跑一次，只做到第 0 步：全新上下文、空存储、用正式运行同样的方式提供页面并导入同一起始项目、等到加载完成、按停止⑥裁定 §2 取消已选的路（如有）、静止后读第 0 步，然后结束。全部读数和用时照记，不作基准，也不与正式运行比较。
   - “走到第 0 步”指：加载完成、没有路被选中、静止，并且第 0 步的读数清单全部读到。
   - 走到第 0 步 → 按第 5 条开始正式运行；没走到 → 按第 6 条处理。
5. **正式运行**：重新编号为 `baseline-1b-r2-1～3`、`after-1b-r2-1～3`，从基准第 1 次开始，`baseline-1b-1` 不计入。其余按停止⑥裁定 §2 执行（两树同一种方式提供页面、同一起始项目、读数清单、四步、10 s 静止、基准 3 次判完才启动删除后、比较规则、删除后逐次比较完再启动下一次）。
   - 删除后与基准比较的字段有任何不同 → 停止回报，等架构师裁定（这是可能的产品差异，不走第 6 条）。
   - 删除后 3 次全部一致 → 1b 通过，按第 7 条继续。
6. **工具问题或基准不一致的去处（预先写定，不再为 1b 另开一轮浏览器试验）**：出现下列任一种，不修启动器、不重跑，停止 1b，改做下面的代码级证据：自检没走到第 0 步；任一正式运行在第 0 步之前失败（含 30 s 加载不完、类型检查报错）、没走完四步、或任一点 10 s 内没有静止；基准 3 次之间按钮文本 / 禁用 / 提示 / 选中的路 / selectedCount 有不一致。本条改变的是停止⑥裁定 §2 中“没走完四步或 10 s 未静止 → 停止”“关键字段基准不一致 → 停止”这两处的去处。
   - 范围：1b 读数所在的卡片（各路勾选框和批量设置按钮所在的那张卡片）。报告写明它的渲染入口模块。
   - 依赖：在基准树上求入口模块的静态与动态 import 传递闭包，逐个文件列出 `d01d0ef` 与当前工作区之间的改动行数。闭包内被整文件删除的模块，说明卡片原先从它用到了什么、删除后由什么代替或为什么不再需要。有改动的保留文件，逐处说明只是删除对已删模块的引用，或删除该卡片用不到的函数、常量、翻译键、CSS 规则（附全仓引用搜索结果）。
   - 状态：卡片读取的全局状态字段，全仓搜索删除前后的写入点；被删掉的写入点逐个说明在 1b 的操作（导入项目、勾选、取消勾选）中不会执行。
   - 文本与样式：卡片用到的翻译键四语文本、CSS 类的规则与基准相同（可沿用停止④静态清点的数据）。
   - 以上全部说明清楚 → 通过，按第 7 条继续，报告写明 1b 未完成、触发第 6 条的原因和原始读数；任一处说明不了 → 停止回报。
7. **之后**：按停止⑥裁定 §3：删除后全量 `npm run validate`（52 项，从第 1 项跑）、`npm run build`。任一项失败 → 按 C2-1 任务书的停止条件停下回报。全部通过后一个 `feat` 提交推送 `main`（只含 C2-1 改动，包括 `docs/C2_1_DELETE_TASK.md` 的记录；不含启动器和运行产物），更新 ui-preview，停下等架构师浏览器复核。提交信息加一行：`baseline-1b-1` 因启动器就绪等待缺陷无效，不计入；启动器修正后哈希 <填实际值>；1b 结果（通过，或按第 6 条改用代码级证据及触发原因）。
8. **归档**：7 个文件移入 C2-1 归档目录、收据带移前移后哈希，接受。其中 FT-2b、T6a 两组原属其他任务，不再移动，在收据里注明原属任务即可。


### 2026-12-05 第4修订启动器裁定执行：1b通过，进入全量验证

本节为当前执行状态，前面的停止记录保留为历史。第6条代码级替代路径未触发；此前无效baseline-1b-1保留，不计入三次基准。本轮只修改外部启动器与本任务书记录，生产代码及仓库检查保持停止时状态。

#### 收件与冻结

- 附件为35行、第4修订，SHA-256 `11455651b78138f8f3faaa4ccc6915ba8fa2e6ac7ea2db883727089446944f19`，已移出仓库并在C2-1归档复核同哈希。仅“原文”标题之后的26行原始字节追加一次，原文片段SHA-256 `3e238d927ded069fa108ab4ecaf94e2fca106d482b001e7f33f31e04fd02edbd`。此前e00a4939、61082dbe、60469e47三版未作为本轮依据。
- 主区main与独立基准均为d01d0ef；129条tracked状态/路径与停止快照一致，119个保留src模块原始hash全部相同，附件归档后仅原3个本任务新增文件未跟踪。已有7文件收据已补注FT-2b/T6a原属任务，没有再次移动。
- 旧启动器SHA-256：`44468cabac5ae548fba3bebacf47769c46289895cdc785c20eed3abac9d85bbb`；修正后SHA-256：`933a6a931662801de629747e5cfc19f33cdbaf2a2d9b063f1f47a8544d191fdb`。完整diff在`readiness-ruling-r4/runner-full.diff`，SHA-256 `0bd6399d2480496dca1784f7c45330e0df81be461f7fde85f2e20b65ca1d580a`。原启动器/无效运行均未覆盖。
- 修正取消waitForFunction；每轮先await条件得到值，再验证typeof为boolean，非布尔立即报错。加载从点击导入前同一时间起算30秒，同时要求代次大于导入前、0/1路可用、pending=false且整卡DOM连续1000ms无变化；await之间相关DOM变化会作废该次静止样本。第0步及四个操作点仍各自10秒上限。首跑前执行者与独立审查通过，node --check通过；之后自检与六次正式运行均为上述同一hash，中途没有修改。

#### 运行方式、原始读数与顺序

- 两棵树均用Vite开发服务器，同一服务入口，基准5181、删除后5179。独立树为`C:/Users/liuchen/.codex/worktrees/c21-browser-baseline/KnitScape`，删除后为主工作区；基准生产源码未改，仅既有获准的四处浏览器等待补丁保留。
- 每次显式新建Edge浏览器和context（158.0.4370.45，1600×1000，DPR1，zh-CN），初始cookies/origins均空，应用脚本前localStorage/sessionStorage均0项。统一经真实“导入”按钮加载`archives/knitscape-sop-retest-2026-10-29/browser-continuation/SOP-restored-23-8x3-retest.knitscape`，原件SHA-256 `5ff940f1c643618609974a4f8b1d97323b9dce39edee812e3bb312f74fb40b4d`。
- 一次selfcheck只到第0步，不计基准，也未与正式运行比较。正式重新编号baseline-1b-r2-1～3、after-1b-r2-1～3；每次加载代次0→1、可用路0～7，无预选路，无须取消预选。第0步选中集合为空，之后仅逐一点击第1路、第2路、取消第1路、取消第2路，未点快速全选、批量设置或修改纱线。
- 三次基准完整结束并全字段判定一致后才启动after1；每次删除后比较在独立工具调用中完成，看到零差异后才在下一调用启动下次。没有将比较与下一次启动放在同一编排。
- 三次基准及三次删除后全部5点共30个正式读数，9个读取字段逐项原文完全一致：buttonText、disabled、notice、cardText、selectedCount、checkedFeeds，以及pending、validity、footer。未归一文本、数值、身份、顺序。自检另1点不计比较。所有点ready=true、pending=false、quiet>=1000ms、elapsed<10000ms，所有加载满足三项且<30000ms，console/page errors均为空。

| 运行 | 结果 | 加载用时ms | 第0步／四步各自静止用时ms |
|---|---|---:|---|
| selfcheck-1b-r2 | 自检，不计入 | 2360.400 | 1062.700 |
| baseline-1b-r2-1 | PASS，全字段一致 | 2296.900 | 1049.300 / 1051.100 / 1040.600 / 1051.400 / 1058.400 |
| baseline-1b-r2-2 | PASS，全字段一致 | 2334.900 | 1050.400 / 1056.800 / 1052.100 / 1060.200 / 1059.000 |
| baseline-1b-r2-3 | PASS，全字段一致 | 2282.300 | 1054.000 / 1047.300 / 1004.700 / 1044.000 / 1054.900 |
| after-1b-r2-1 | PASS，全字段一致 | 2355.000 | 1007.100 / 1060.300 / 1042.300 / 1056.000 / 1053.300 |
| after-1b-r2-2 | PASS，全字段一致 | 2237.000 | 1052.800 / 1054.500 / 1066.100 / 1059.500 / 1061.100 |
| after-1b-r2-3 | PASS，全字段一致 | 2316.200 | 1051.000 / 1051.500 / 1044.300 / 1055.900 / 1054.300 |

上表仅展示到0.001ms；全部未舍入用时、每点六项原文和附加状态在`readiness-ruling-r4/all-original-readings.json`，逐运行完整manifest/events仍在对应目录。`run-summary.json`为汇总，`baseline-comparison.json`及`post-1/2/3-comparison.json`为只比较不启动的判定结果。旧baseline-1b-1错误没有重新复现；本轮修正后实际加载完成及自检通过，不能把源码推断另说成旧错误的运行复现。

#### 不作门槛的检查与替代证据

- **batch基准不确定，不作C2门槛**：原脚本基准分别在155/88停止；测量副本三次为原160失败、同样失败、全9步骤通过。原始读数在`browser-obsolete-ruling/`及`batch-ruling/`，不再改副本或仓库脚本。
- **structure基准不确定（纱线身份），不作C2门槛**：静止读数基准第3次6处首槽Yarn 1/0变为Batch B新ID。基准三次及误启动删除后一次的完整原始读数继续在`structure-settled-ruling/baseline-1a-1`、`baseline-1a-2`、`baseline-1a-3`、`post-1a-1`。删除后纱线分配/批量设置路径证据只有误启动那一次：21点与基准第1/2次一致，明确是单次补充证据，不是三次稳定性证明。
- 替代证据为已接受的静态清点、本轮1b六次全字段一致、误启动单次、烘焙/导出逐字节一致、92状态交互复测。静态清点97键×4语、63类/148规则及structure补充定义清单保持；12PNG+元数据共13文件与中心线9文件逐字节一致沿用此前实际运行；92状态中3处瞬时transform差异及后续稳定一致按裁定保留，不冒称每个即时字段一致。详细历史结果在本任务书前文与C2-1归档，未冒称本轮重新烘焙/导出/交互。
- 既有等待条件结果仍为：原feedback基准0/3通过；追加pending=false后feedback基准3/3、删除后3/3及trace一致；input基准3次、删除后3次均同第44行A-zero断言失败、停止点前trace一致，按裁定对照通过，但脚本本身仍FAIL。不得写成四脚本全部通过。
- C2之后待办继续保留：按U-2现行契约更新四个脚本并在同源码连续3次一致后重新进入门槛；先查aba回放存储隔离，再查选择后立刻批量设置的作用对象，附可重复复现后另定修法。本轮不实施。

#### 最终验证状态

1b完成后才启动从第1项开始的完整`npm run validate`（52项），日志与产物在`post/npm-final-settled/`。此时运行尚未结束，不将前轮中断日志或旧build写作本轮通过；完成结果在下方补记。启动器、全部运行产物及附件原件均在外部归档，不进入feat提交。

五步关键字段原文如下（六次正式运行相同；路索引为0起，完整整卡文本仍保存在逐运行原始JSON中）：

| 步骤 | 按钮原文 | disabled | notice | selectedCount | checkedFeeds |
|---|---|---|---|---:|---|
| step0 | 批量设置纱长… | true | 先勾选路 | 0 | [] |
| check-first | 批量设置纱长（1 路）… | false |  | 1 | [0] |
| check-second | 批量设置纱长（2 路）… | false |  | 2 | [0, 1] |
| uncheck-first | 批量设置纱长（1 路）… | false |  | 1 | [1] |
| uncheck-second | 批量设置纱长… | true | 先勾选路 | 0 | [] |

独立审查未调用执行者比较器，按原值和类型对15个运行配对逐点逐字段复算675次，差异0；146条原始事件序号/时间/步骤完整，settled-reading与manifest完全相等。详见`readiness-ruling-r4/independent-review.json`。


#### 2026-12-05 最终验收与交付

**本轮1b、完整52项validate及build全部通过，C2-1验收完成。按已授权流程以一个feat提交交付，推送main并更新ui-preview后停止，等待架构师浏览器复核；不自动开始C2-2或其他功能。**

| 本轮命令 | 实际结果 | 用时 |
|---|---|---:|
| npm run validate | 52/52，exitCode=0；核对52个入口与package定义的顺序完全一致，从第1项到第52项一次完整运行 | 2786.280692秒 |
| npm run build | exitCode=0；dist共18文件、3601090字节 | 4.274028秒 |

全量开始于2026-12-05T00:18:52.586709+08:00，结束于2026-12-05T01:05:18.891223+08:00；build开始于2026-12-05T01:06:32.439724+08:00，结束于2026-12-05T01:06:36.745989+08:00。本轮日志、退出状态、参数及产物在`post/npm-final-settled/`：`started.json`、`run.json`、`validate.stdout.log`、`validate.stderr.log`、`build-run.json`、`build.stdout.log`、`build.stderr.log`。build-run包含全部dist文件SHA-256，构建没有错误输出。全量中的结构贴图包括T1 82哈希、reference/loose/all-k及重复和平移对照，未使用历史中断结果拼接。

验收结束后对接手时690个tracked/untracked路径的完整哈希快照核对，除本任务书及NEXT_TASK记录外没有本轮新增源码改动；119个保留src模块仍与最初停止快照一致。外部启动器及产物不在Git工作区。既有三处检查更名保留，原已记录的四处EOF空行未在本轮另作清理，不将diff --check写为通过。

提交正文包含：整删/保留路径修改/更名/新增与最终staged统计；55→52及三项更名；基准3条获准失败断言；截图6/7逐像素相同、1张347像素/最大差2；等待条件的实际次数与input仍FAIL的限定；batch/structure排除理由及原始读数；静态清点、1b、误启动单次、烘焙/导出逐字节、92状态交互证据；旧无效run、新启动器完整hash；1b开发服务器及同一SOP；本轮validate/build实际结果及归档路径。

### 架构师审查（2026-12-05，C2-1 @ e61e16a，ui-preview @ 244c8ab）

1. **结论：C2-1 通过。**
2. **云端复核过的**（浅克隆 main 与 ui-preview）：
   - 提交：从 `d01d0ef` 只有一个提交 `e61e16a`，132 个文件，+2,337 / −15,886；删 73、增 6、改 53。
   - 整文件删除：73 个删除与批准范围逐个对上。清点报告标“整文件删除”的 57 个全部删了；另外 16 个各有出处：U1 五个、U2 三个、`generate-code-guide-lines.mjs`（执行文件 §1.4）、退役的 3 个检查、更名前的 3 个旧检查名、迁移后删除的 `yarnUvWebglRenderer.js`（§1.3）。没有清点报告以外的删除。
   - 不许动的路径没有改动：`tools/`、`public/`、`docs/archive/`、`.gitignore`、`README.md`、`AGENTS.md`、`docs/ARCHITECTURE.md`、`docs/UI_STYLE_GUIDE.md`。docs 只改了 `C2_1_DELETE_TASK.md`（新增）、`C2_CLEANUP_TASK.md`（+23 行）、`NEXT_TASK.md`（+1 行）。
   - `package.json`：`validate:*` 52 项；`main`、Electron 依赖和顶层 `build` 对象已去掉；`bake:*`、`export:structure-centerlines`、`golden:*`、`review:*`、`dev`、`build`、`preview` 和 gh-pages 都在。`package-lock.json` 只有删除：414 个包减到 124 个，没有新增，留下的包版本和校验值都没变（只有 `@types/node`、`undici-types` 两个的 dev 标记变了）。
   - `src/yarnTexture/yarnTextureVRange.js` 与基准 `src/simulation/yarnUvWebglRenderer.js` 第 82–115 行逐字节相同。
   - §6 里停止⑥第 5 修订版的追加段 31 行，SHA-256 等于 `f4ef0fbe…7844`；停止⑦第 4 修订版原文与附件逐字相同。仓库里没有裁定附件、参考稿或 zip。
   - 提交说明：执行文件 §4.7 要求的各项，以及裁定①②③⑦要求写进提交的行都在；input 脚本照实写“前后同一断言失败、读数一致，脚本本身仍 FAIL”，没有写成通过。
3. **浏览器复核**（云端 Chrome，直接打开 ui-preview 的 18 个文件、3,601,090 字节；1600×1000 与 1280×800）：
   - 工作区只剩 Classic 2D / 面料纹理（实验）；任务栏新建、导入、导出、设置、全屏 5 个，正式构建没有“更多”按钮。设置面板只有语言一行。
   - 首次打开是“尚未配置织物”空状态；导入 `current-SOP.knitscape` 后纱长求解 16/16 收敛，最终织物正、反面都有内容；滚轮向上放大、向下还原，放大后拖动画面会动。
   - 每路勾选：勾 1 → “批量设置纱长（1 路）…”，勾 2 → “（2 路）”，取消 1 → “（1 路）”，取消 2 → 禁用；批量设置弹窗列出两支纱线。“模型求解”格子点开求解详情，字段齐全。
   - Classic 页切换四种语言后没有未翻译的键名（只查了 Classic 页）；1280 宽时任务栏只显示图标，布局正常。
   - 纱线库：给 N6/W(6040) 和 20D 裸氨纶换上新生成的纱线 PBR 贴图（`*_yarn_baseColor/normal/roughness/height/ambientOcclusion.png`），5 张都被识别，物理重复长度可填 2。
   - 面料纹理页：选 N6/W(6040)、毛羽“扫描 + 生成”，计算 45 s 完成（13.23 纵行/cm、20.01 横列/cm、150.3 g/m²）；单根纱线 10 s 生成；“导出纱线贴图”得到 6 个文件，“导出面料贴图”得到 13 个文件。把扫描毛羽范围改成“纱线主体”（vRange）后重导出，元数据里毛羽带为 [0.336, 0.660]，与我对这张图按同一规则手算的 [0.334, 0.664] 相符；网络请求里加载了 `yarnTextureVRange-*.js`。VRange 新路径在浏览器里可用。
   - 构建产物里搜不到 `pbr25d`、`operationDemo`、`codeGuide`、`yarnSolver.title`、`texturePerformanceMode`、`pbrView`、`createTintedTextureCanvas`、`getNeedleTypeAtPosition`、`invertScroll`、`electron`。
   - 控制台只有测试服务器的 `favicon.ico` 404，没有页面错误。
4. **没有复跑、以执行方归档为准的**（云端无法安装依赖）：全量 validate 52/52 与 build；Classic 三层画布 RGBA、结构贴图烘焙、中心线导出的删除前后逐字节对照；1b 的 3 + 3 次；92 状态交互复测；ui-preview 是否由 `e61e16a` 构建（只核对了文件数和总字节数与回报一致）；“部分删除”文件的逐行范围（由上述检查间接覆盖，没有逐行对照清点报告）；开发模式下的结构线试验（Alt+Shift+L），ui-preview 是正式构建看不到。
5. **之后**：下一步由用户定优先级。C2 之后的待办（四个浏览器纱长脚本按现行契约更新；aba 纱线身份差异）不变；其中 aba 的候选原因②“批量设置作用到上一步的选择”如果成立，是用户可见的产品缺陷（纱线会被设到没选的路上），不只是测试脚本问题。
