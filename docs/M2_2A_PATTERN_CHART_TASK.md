
# M2-2a 任务书：组织图卡片、推导方案与应用

- 起草：架构师（Claude），2026-12-13；依据 `main @ 7b885e9`。
- **用户决定**：
  - 2026-12-09：开发拆样布后先画组织图，由软件带出排针和三角，再照常出图；先做单面。
  - 2026-12-13 04:10：“根据用户第一性原则设计 UI 界面和功能，保证用户的操作便捷和展示的信息完全”。04:18 确认架构师的效果图 v2（Design 画布“M2-2 组织图绘制页效果图”，主画板可操作），第 1 路默认画在最下面。
- **分步**：
  - **M2-2a（本次授权）**：组织图卡片（画图、找循环、和当前三角座对照）、推导方案面板（两个方案、推荐、改动、可织性）、应用与撤销、组织图存进项目、侧栏“本布概要”。
  - M2-2b（未授权）：“最终织物”只看组织（去掉纱长求解，线圈统一）、最终织物里看“组织图（未应用）”、悬停时在最终织物里标出线圈。去掉纱长求解会牵动 20 多个检查脚本，架构师另写任务书，先请执行方清点。
- **效果图与本任务的差别**（以本任务为准）：
  - 页面名仍是“三角座 / 排针”（改名会牵动多个检查的断言，本次不改）；
  - 侧栏原有的“机器与预览”“排针”“可织性检查”三组都保留（排针手动输入是照工艺单录入的入口），只在最上面加“本布概要”；
  - 最终织物的切换与悬停标线圈、纱线表去掉“模型求解”列，都在 M2-2b。
- **授权**：一个 `feat` 提交，改动限于 §7；运行 §8.1 的检查与 `npm run build`；按 §8.2 在浏览器里验收并截图；推送后更新 ui-preview；停下等审查与用户试用。执行约定见 `AGENTS.md` §9。
- **精简要求**：推导只调用 M2-1 的 `deriveSingleJerseyMachineSettings`，不另写推导；可织性文字复用 `formatKnittabilityIssue`；方案的生成、比较、写入排针的规则都放在一个纯函数模块里，页面只取它的结果。

## 1. 现状（核对 `7b885e9`）

- 项目里没有组织图状态（C1 已删）。机器设置是 `needleArrangement`、`needleArrangementInputs`（四段输入，`parseNeedleArrangementInputs` 连成一个循环）、`singleJerseyCamProgram`（`tracks` 为针道 × 路的 `K`/`T`/`M` 字符数组，`feeds` 为每路纱线）。
- 页面：`src/views/view.js` 的 `#machine-workspace`。侧栏依次是 `machinePreviewSettings()`、`needleArrangementBar()`、`knittabilityPanel()`；主栏是 `singleJerseyCamProgramEditor()` 与 `feedYarnTable(...)`；右侧是 `simulationView()`（最终织物）。
- 三角的写入都在 `src/actions/singleJerseyCamProgram.js`。`resizeSingleJerseyCamProgram` 改路数时，多出来的路用默认纱线，不会沿用已有的路。改纱线的动作同时清空 `yarnLengthSolverResults` 与 `previewValidity`（例：第 182、210 行）。
- 可织性：`getKnittabilityResult` 用 `knittabilitySettings.machine` 与 `.limits` 调用 `checkSingleJerseyKnittability`；`formatKnittabilityIssue(issue, language)` 返回 `{ text, secondaryText, technicalText }`；每条 issue 有 `severity`（`error` / `warning` / `info`）。
- 推导：`src/domain/singleJerseyDerivation.js`（M2-1）。返回 `{ periodNeedles, periodFeeds, tile, feedCount, feedCountChanged, feedSource, plans }`；每个方案有 `id`、`needleArrangement`、`tracks`、`shift`、`changedCamCells`、`reasons`、`knittability`、`feasible`、`alsoMatches`。
- 项目文件：
  - `projectPackage.js` 的 `PROJECT_FIELDS` 与 `OPTIONAL_PROJECT_FIELDS`（现有 `knittabilitySettings`）；
  - `exporters.js` 的 `getProjectData()`；
  - `importers.js` 打开项目时（第 76 行附近）与新建项目时（第 136 行附近）设置字段；
  - `projectSession.js` 的 `PROJECT_FIELDS` 决定“是否有未保存的改动”。
  - `validate-project-load-lifecycle.mjs` 第 376 行断言新建项目导出的字段清单，所以**组织图为空时不能写进项目**。
- 没有撤销栈。

## 2. 组织图数据（新模块 `src/domain/patternChart.js`）

- 项目字段 `patternChart`：`null`，或 `{ rows: string[], firstFeedAtBottom: boolean }`。
  - `rows[r]` 是第 r 路（从 0 起）在各针的动作，只含 `K` / `T` / `M`；
  - 各行等长；宽、高都在 1～48；
  - `firstFeedAtBottom` 只影响显示方向，默认 `true`。
- `normalizePatternChart(value)`：`undefined` / `null` → `null`；合法时返回新对象；不合法抛 `TypeError`（打开项目时作为“项目文件无效”报出）。
- 保存：
  - 加进 `OPTIONAL_PROJECT_FIELDS`。`prepareProjectForSave` 只在不为 `null` 时写入；
  - 不加 capability，版本号规则不变（旧版本打开会忽略这个字段）。
- 打开、新建与未保存判断：
  - 打开项目时用 `normalizePatternChart` 读入（没有就是 `null`），新建项目时设为 `null`；
  - `getProjectData()` 带上 `patternChart`；
  - `projectSession.js` 的 `PROJECT_FIELDS` 加 `patternChart`。
- 只在页面运行时存在、不进项目的：画图的撤销 / 重做、选中的方案、鼠标悬停位置、应用后的“撤销”记录。

## 3. 方案的计算（`src/domain/patternChart.js`，纯函数）

```js
export function planPatternChart({ chart, needleArrangement, camProgram, knittabilitySettings })
// → { periodNeedles, periodFeeds, feedCount, feedCountChanged, feedSource,
//     comparison: { sameAsMachine, differentCells, shift } | null,
//     plans: [{ id, needleArrangement, writtenArrangement, tracks, shift, changedCamCells,
//               reasons, issues, feasible, recommended, alsoMatches }] }
```

1. 调用 `deriveSingleJerseyMachineSettings({ pattern: chart.rows, current: { needleArrangement, camProgram: camProgram && { tracks: camProgram.tracks } }, machine, limits })`，`machine` / `limits` 取自 `knittabilitySettings`。方案的顺序、合并、`feedSource` 都照 M2-1 的结果。
2. **写入用的排针** `writtenArrangement`：
   - 方案排针只有 1 针时，重复成 4 针（`[a] → [a, a, a, a]`），三角不变；
   - 其他情况与方案排针相同。
   - 原因：12-12 试算，“排针 1、1 路”在面料纹理几何的模板一步失败，“排针 1111”可以通过。重复后织出的组织不变。
3. **推荐**：`keepArrangement` 可行就推荐它（不用重新上针）；否则 `newArrangement` 可行就推荐它；都不可行就不推荐。只有一个方案为 `recommended: true`。
4. `issues`：可行方案为 `knittability.issues`；推导失败的方案为空数组，原因看 `reasons`。
5. **和当前机器设置对照** `comparison`：
   - 没有三角或排针时为 `null`。
   - 否则对 `s = 0 … L − 1`，数组织图每一格与 `tracks[A[(c + s) mod L] − 1][r mod F0]` 不同的格数，取最少的那个 s。
   - 返回 `{ sameAsMachine: 格数 === 0, differentCells, shift: s }`。
6. 纯函数：不修改输入；输出可 JSON 往返；`import` 只允许 `./singleJerseyDerivation.js`、`./singleJerseyMachine.js`。

## 4. 应用与撤销（`src/actions/singleJerseyCamProgram.js` 新增一个动作）

- `applyPatternChartPlan(plan, { feedCount, feedSource })` 一次 `dispatch`：
  - `singleJerseyCamProgram`：
    - `tracks = plan.tracks`；
    - `feeds`：有现有三角时为 `feedSource.map(i => structuredClone(现有 feeds[i]))`，没有时每路用默认纱线（同 `buildCamProgram`）；
  - `needleArrangement = plan.writtenArrangement`；
  - `needleArrangementInputs = [formatNeedleArrangement(plan.writtenArrangement), "", "", ""]`；
  - `yarnLibrary` 照现有写法用 `normalizeYarnLibrary` 更新；
  - 同其他改纱线的动作，一起清空 `yarnLengthSolverResults` 与 `previewValidity`；
  - 原来没有三角时，传 `{ replaceFeedYarnStructure: true }`（同 `createSingleJerseyCamProgram`）；其余情况交给 `hasFeedYarnStructureChanged` 判断。
- **撤销**：
  - 应用前把三项（`singleJerseyCamProgram`、`needleArrangement`、`needleArrangementInputs`）存为“应用前”，应用后的三项存为“应用后”。
  - 只要当前三项与“应用后”深度相等，就显示“撤销”；点它用一次 `dispatch` 写回“应用前”。
  - 手动改过排针或三角、再次应用、打开或新建项目（`projectGeneration` 变了）后，“撤销”消失。
  - 只保留最近一次应用。
- 应用不改 `patternChart`。

## 5. 页面

### 5.1 组织图卡片（新文件 `src/views/patternChartCard.js`，放在 `singleJerseyCamProgramEditor()` 之前）

1. **空状态**（`patternChart` 为 `null`）：
   - 一句说明；
   - 两个按钮：“从当前三角座生成”（有三角和排针时可用；生成 `lcm(排针长度, 8)` 针 × 路数，最多 48）、“新建 8 针 × 8 路”（全部成圈）。
2. **工具行**：
   - 画笔分段（成圈 ∧ / 半针 ⊓ / 平针 —，符号与三角表相同），默认“成圈”；
   - 撤销、重做（只对组织图，最多 50 步）；
   - 针数、路数步进器（1～48；改尺寸时按原图循环平铺填满）；
   - “第 1 路画在：最下面 / 最上面”；
   - “从当前三角座生成”“全部成圈”。
   - 每次改动都写回 `patternChart`（会算进未保存改动）。
3. **格子**：
   - 每格是 `<button>`，至少 28 × 28 px，`aria-label` 写“第 r 路第 c 针：成圈”。按住拖动连续画（一次拖动算一步撤销）；键盘回车 / 空格画当前格。
   - 表头有针号、路号，并多一行“针型”：所选方案下每一列的针型色块（推导失败时显示“–”）。
   - 最小循环内的格子加灰框，循环内的针号、路号加粗。
   - 某一路没有“成圈”时，这一行的路号变红，行尾写“这一路不成圈”。
4. **卡片底部的状态**：
   - “最小循环 a 针 × b 路”；
   - 和当前三角座 / 排针对照：一样（绿点）或“不同：n 格”（橙点）；
   - 鼠标停在格子上时，写“第 r 路第 c 针：半针 → 针型 t，三角第 t 针道 · 第 f 路”。其中针型按所选方案与 `shift` 取，f = r mod 方案路数。
5. **推出的排针和三角**（同一卡片右侧；卡片宽度不够时排到下面）：
   - 方案分段：“沿用现有排针”“新排针”，推荐的加 ★。两者合并时只显示一个，名为“沿用现有排针（与新排针相同）”。用户没选过时显示推荐的方案。
   - 一句说明：
     - 推荐理由；
     - 沿用排针且 `shift > 0` 时写“组织图第 1 针对排针第 shift+1 针”；
     - 推导失败时用人话写原因。`ARRANGEMENT_CONFLICT` 用第一组冲突，写成“针型 t 在第 x 针和第 y 针，组织图第 f 路这两针要做不同的动作”；`CURRENT_MACHINE_INVALID` 写“现在的排针或三角本身有问题”，并附原错误。
   - 排针色块：显示 `writtenArrangement`，旁边写“不用重新上针”或“要重新上针”。
   - 三角表：与三角卡片同样的符号与颜色。`changedCamCells` 不为 `null` 时，和现有三角不同的格子加橙框，并写“三角改 n 格”。尺寸不同时，写“排针 A → B，针道 m → n”。鼠标停在组织图格子上时，对应的三角格加蓝框。
   - 只有 1 针一循环时，加一条提示：“单元太小，应用时把排针 a 写成 aaaa，织出来的组织不变”。
   - 路数变了（`feedCountChanged`）时，加一条提示：“路数 F0 → F：新第 k 路沿用现在第 feedSource[k]+1 路的纱线和纱长，应用前请核对纱线表”。
   - 可织性：
     - `feasible` 时显示绿点“可以织”；
     - 每条 issue 用 `formatKnittabilityIssue` 的文字：`error` 红字，`warning` 橙字，`info` 灰字。
   - 主按钮“应用这个方案”：方案不可行时不可用，文字改为“这个方案不能应用”；与当前完全相同时不可用，文字改为“已经一样，不用应用”。
   - 按钮下一句脚注：“应用后替换下面的三角和排针，可以撤销。面料纹理已有的图会标‘出图后已修改’。”
6. **应用后**：卡片顶部显示绿色提示条：“已应用‘沿用现有排针’：三角改 16 格。”或“已应用‘新排针’：排针 12，2 个针道。”，条上有“撤销”按钮（按 §4 规则显示）。

### 5.2 侧栏“本布概要”（同一文件导出 `patternChartSummary()`，放在侧栏标题之后、`machinePreviewSettings()` 之前）

- 分组卡片，一行一项：
  - 组织循环：有组织图时为“a 针 × b 路”，否则“—”；
  - 排针：当前的循环，如 1234；
  - 三角：“m 针道 × n 路”；
  - 每路纱线：第 1 路的纱线名，用“ + ”连起来；各路不同时加“（各路不同）”；
  - 原料比例：用 `computeGreigeDensity({ project, needleCount: null, widthIn: null, yardWeightG: null })` 的 `massShare`，按纱线名列出百分比，一位小数；为 `null` 时写“缺纱长，算不出”。
- 只读，不放按钮。

### 5.3 文字与样式

- 所有界面文字走 i18n，四种语言的键集合一致。zh-CN 用本节和 §5.1、§5.2 里的写法，其余三种语言由执行方翻译。
- 样式写在 `styles.css` 的 iOS 段，最多新增 16 条规则；颜色与尺寸用 `UI_STYLE_GUIDE` 的变量。

## 6. 本步不做

M2-2b 的内容（见开头）；页面改名；删除组织图；键盘快捷键；从组织图直接改纱线。

## 7. 改动范围

- **新增**：
  - `src/domain/patternChart.js`、`src/views/patternChartCard.js`；
  - `scripts/validate-pattern-chart.mjs`，`package.json` 只加一行 `"validate:pattern-chart": "node scripts/validate-pattern-chart.mjs"`（validate 58 → 59）；
  - `docs/M2_2A_PATTERN_CHART_TASK.md`；
  - 截图放 `docs/archive/m2-2a-pattern-chart-2026-12-13/`。
- **修改**：
  - `src/state.js`（加 `patternChart: null`）；
  - `src/actions/projectPackage.js`、`src/actions/exporters.js`、`src/actions/importers.js`、`src/actions/projectSession.js`（§2）；
  - `src/actions/singleJerseyCamProgram.js`（§4，只新增）；
  - `src/views/view.js`（放卡片与概要）；
  - `src/i18n/translations.js`、`styles.css`；
  - `docs/NEXT_TASK.md`（末尾一行）。
- **不改**：其他文件；`singleJerseyDerivation.js`；现有检查的断言。

## 8. 验证

### 8.1 检查（各跑一次）

- 新检查 `validate:pattern-chart`。期望值都由架构师用 `7b885e9` 的 `deriveSingleJerseyMachineSettings` 跑出来。“SOP”指三角 `KKKKKKTT / KKKKTTKK / KKTTKKKK / TTKKKKKK`、排针 `[1, 2, 3, 4]`，`knittabilitySettings` 为默认值（机台值都未填）。“珠地”指 `TKTK / KKKK / KTKT / KKKK` 平铺成 8 × 8。
  - (a) **规范化**：合法组织图原样返回；不等长、含 `P`、宽 49、`firstFeedAtBottom` 不是布尔值，都抛 `TypeError`；`undefined` → `null`。
  - (b) **项目往返**：
    - 有组织图时 `prepareProjectForSave` 写入，打包再打开后深度相等；
    - 组织图为 `null` 时导出不含 `patternChart`；
    - 打开没有这个字段的项目得到 `null`；
    - 改组织图后 `projectSession` 判为有未保存改动。
  - (c) **对照**：SOP 的三角排针生成 8 × 8 组织图 → `sameAsMachine`、0 格；珠地对 SOP → 16 格。
  - (d) **珠地在 SOP 上的方案**：
    - 循环 2 × 4，路数 8 不变；
    - 两个方案都可行，推荐 `keepArrangement`；
    - `keepArrangement`：三角 `TKKKTKKK / KKTKKKTK / TKKKTKKK / KKTKKKTK`，改 16 格；issues 为 2 个 `IDENTICAL_TRACKS` 和 1 个 `MACHINE_VALUE_UNKNOWN`；
    - `newArrangement`：排针 `[1, 2]`，三角两行同上。
  - (e) **应用沿用方案**：
    - 三角等于方案；
    - 8 路纱线与应用前深度相等；
    - 排针仍为 `[1, 2, 3, 4]`，输入为 `["1234", "", "", ""]`；
    - 之后对照为 0 格，“撤销”可用；撤销后三项与应用前深度相等。
  - (f) **应用新排针**：排针 `[1, 2]`，输入 `["12", "", "", ""]`，三角 2 × 8。
  - (g) **路数变化**：SOP 三角只取前 6 路，配珠地 → 路数 4，`feedSource [0, 1, 2, 3]`；应用后 4 路纱线依次等于原第 1～4 路（纱线、纱长、输入方式都相同）。
  - (h) **单元太小**：全成圈 8 × 8 配 SOP → `newArrangement` 排针 `[1]`，`writtenArrangement [1, 1, 1, 1]`；应用后 `resolveSingleJerseyOperations` 在 8 × 8 上全为 `K`。
  - (i) **不能织**：全成圈 8 × 8、第 3 路改全 `M`，配 SOP：
    - 循环 1 × 6，路数 6，`feedCountChanged`；
    - 两个方案都不可行，都含 `FEED_WITHOUT_LOOPS`（`error`），没有推荐；
    - 页面“应用”不可用。
  - (j) **没有三角**：珠地配 `camProgram: null`、排针为空 → 只有 `newArrangement`，路数 4，`feedSource` 为 `null`，对照为 `null`；应用后建出 2 针道 × 4 路的三角，每路是默认纱线。
  - (k) **撤销失效**：应用后手动改一格三角 → “撤销”消失；应用后新建项目 → “撤销”消失。
  - (l) **页面**：
    - 卡片格子数为宽 × 高；
    - `firstFeedAtBottom` 为 `true` 时第一行是最后一路，切到 `false` 时第一行是第 1 路；
    - 第 (i) 例的第 3 路行尾有“这一路不成圈”；
    - 方案面板的文字、★、按钮状态与 (d)、(i) 一致；
    - 侧栏概要对 SOP 写“4 针 × 8 路”“1234”“4 针道 × 8 路”。
  - (m) **依赖**：`patternChart.js` 的 `import` 只有 §3.6 允许的两个模块。
- 现有检查：`validate:single-jersey-derivation`、`validate:single-jersey-cam-editor`、`validate:classic2d-ios-ui`、`validate:project-load-lifecycle`、`validate:project-session-ui`、`validate:u1u2-domain`、`validate:workspace-mode`、`validate:pbr-persistence`、`validate:i18n`；然后 `npm run build`。

### 8.2 浏览器验收（本机，用 SOP，各截一张，每张不超过 500 KB）

1. 打开 SOP，点“从当前三角座生成”：对照显示一致，方案为“沿用现有排针（与新排针相同）”，按钮显示“已经一样，不用应用”。
2. 点“全部成圈”，在第 1、3 路画出珠地：方案面板显示 ★ 沿用现有排针、三角改 16 格、两条“针型相同”提示。鼠标停在一个半针格上，截一张。
3. 应用沿用方案：三角卡片更新，提示条出现“撤销”；点“撤销”恢复。
4. 切到“新排针”并应用：排针条显示 12；最终织物随之更新（截一张）。
5. 把第 3 路画成全平针：红字行尾提示，两个方案都不能应用（截一张）。
6. 保存项目、关闭、重新打开：组织图和“第 1 路画在”的选择都在。

## 9. 停下点

- 一个 `feat` 提交推送 `main`，包含：§7 的代码与检查、本文件与 §10、FT-3-3 §10.7、截图、`NEXT_TASK.md` 末尾一行“M2-2a：组织图卡片、推导方案与应用，见 M2_2A_PATTERN_CHART_TASK。”。
- 逐个文件显式暂存。推送后用本提交构建并更新 ui-preview，记录提交号。
- 停下等架构师审查和用户试用，不开始 M2-2b。
- 提交信息写：§8.1 各项结果、§8.2 的截图清单、公开接口、自定细节、偏离之处。

## 10. 执行记录（Codex 填写；架构师审查意见原文追加在此）

### 10.1 开始条件与原文

- 2026-12-13 在 `main` 接手，本地及 GitHub `main` 均为 `7b885e9478b7d74a4ba166a70b9052695a56596a`。第一次直连 `ls-remote` 被重置，先经 GitHub 读取远端提交，再用本机代理核对两条远端引用，`ui-preview` 基点为 `8a6ebbe`。已跟踪文件无改动，未跟踪项为 `PBR/` 和用户附件。
- 原附件 `M2-2a-task.md` 共 24578 字节，SHA-256 为 `f445bfcc374f5582d4f35074ac41d13c91457f0316f2cfb08f5ba9ba6281564f`，与用户转达的值一致。移至下方归档根目录后复核一致。去掉标记行，原文一去掉末尾空行后追加到 [FT-3-3 §10.7](FT3_3_GREIGE_TASK.md)，原文二保留至本节执行记录标题。没有碰 `PBR/`。
- 归档根目录为 `C:/Users/liuchen/Documents/KnitScape/archives/m2-pattern-derivation-2026-12-09/M2-2a/`。含附件、核对记录、裁定、检查日志、逐次判定、启动器、浏览器数据与隔离测试项目。只将下列六张截图随代码入库。

### 10.2 接口与实现选择

- [patternChart.js](../src/domain/patternChart.js) 导出 `normalizePatternChart(value)`、`patternChartFromMachine({camProgram, needleArrangement, firstFeedAtBottom})`、`planPatternChart({chart, needleArrangement, camProgram, knittabilitySettings})` 和 `comparePatternChartPlan(plan, needleArrangement)`。只依赖 M2-1 和现有机器执行函数。生成、对照取机器执行结果，最小差异并列时选最小偏移。机器缺失或无效时不生成、对照为 null，沿用方案有错误时展示 M2-1 的原因。对照允许偏移，禁用重复应用则要求写入排针逐针相同且三角改动为零。
- [patternChartActions.js](../src/actions/patternChartActions.js) 导出 `applyPatternChartPlan(plan, {feedCount, feedSource})`、`getAppliedPatternChartPlan()`、`undoPatternChartPlan()`。应用和撤销各一次 dispatch，均不改图。无三角时由现有规范化函数创建默认纱线。页面在三项机器字段或项目代次变化时即时核对应用记录，防止同帧改回后恢复已失效的撤销。
- [patternChartCard.js](../src/views/patternChartCard.js) 导出 `patternChartCard()`、`patternChartSummary()`。按项目代次隔离 50 步编辑历史和选择，初次建图不加入撤销栈。采样点间补齐拖动经过的格子，键盘使用按钮原生回车和空格。两栏随可用宽度换行，大表在卡片内滚动。四语各增加 50 个键，iOS 段新增 16 条规则。
- 概要按每路纱线 ID 及次序判定是否相同。比例沿用 [FT-3-3 的 computeGreigeDensity](../src/domain/fabricBakeInput.js)，按质量占比降序显示百分数，保留一位小数。SOP 页面读数为 N6/W(6040) 91.2%、20D裸氨纶 8.8%。这是按所分配纱长和线密度估算的坯布原料比例，实测 × 牵伸模式取放松长度，线密度可含原算法假设，未经成品实测标定。没有增加物性值或变更求解器。

### 10.3 §8.1 检查

Node v20.17.0、npm 10.8.2。下列命令各一次，全部退出 0，无中断或重跑。逐项输出在 `checks/<名称>.log`，命令、时间和退出码在 `runs.ndjson`。本次按指定清单运行，未跑全量 59 项。

| npm run | 本次结果 |
|---|---|
| validate:pattern-chart | (a)–(m) 13/13。含项目往返、空图省略、两方案、撤销及失效、页面与依赖。6→4 路保留前四路，为检查顺序给 6 路主纱设不同的测试值。全成圈写入 1111 后 64 格全 K。全 K 图的第 3 路改全 M 后为 1 × 6，两方案均报 FEED_WITHOUT_LOOPS。 |
| validate:single-jersey-derivation | 10/10，含 300 例随机往返 |
| validate:single-jersey-cam-editor | 通过，原动作与断言不变 |
| validate:classic2d-ios-ui | 12/12 |
| validate:project-load-lifecycle | 54/54 |
| validate:project-session-ui | 17/17 |
| validate:u1u2-domain | 8/8 |
| validate:workspace-mode | 通过 |
| validate:pbr-persistence | 三组通过 |
| validate:i18n | 四语键集合和非空文案通过 |
| build | 715 模块，产物在 `build-01/site/`。Vite 提示 yarnLibrary.js 兼有静态、动态导入，不会拆成独立块。 |

### 10.4 §8.2 本机浏览器验收

Chrome 158.0.8127.108，简体中文，1920 × 1080，1 次完整验收，无中断或重跑。通过项目管理打开 `public/current-SOP.knitscape`，SHA-256 为 `5d63412da9ca4b8e95961d713af41beb614f27b6cc3647030861968b62cb6fb4`。读数等目标状态、纱线表计算结束且 DOM 静止后再等两帧。对比织物前还检查三角逐格、排针输入、16 槽目标与结果状态、更新提示消失及画布恢复显示。六次机器读数均为 VALIDATED。

| 步骤与截图 | 字节 | 操作与结果 |
|---|---:|---|
| [1 从 SOP 生成](archive/m2-2a-pattern-chart-2026-12-13/01-sop.jpg) | 255640 | 图为 8 × 8，首路在下，最小循环 4 × 8，对照一致。两个方案合并，应用禁用。 |
| [2 珠地与悬停](archive/m2-2a-pattern-chart-2026-12-13/02-pique.jpg) | 263065 | 全部成圈后将路数设为 4，用回车、空格和点按在第 1、3 路画半针，再扩回 8 路平铺。循环 2 × 4，推荐沿用，改 16 格，两条相同针型提示。第 1 路第 1 针对应的三角格有蓝框。 |
| [3 应用沿用方案](archive/m2-2a-pattern-chart-2026-12-13/03-keep.jpg) | 275139 | 提示条显示改 16 格，排针 1234。三角更新，8 路保留。撤销后排针、三角和三层预览画布哈希恢复到初始 SOP。 |
| [4 应用新排针](archive/m2-2a-pattern-chart-2026-12-13/04-new.jpg) | 267852 | 排针栏与概要为 12，三角 2 针道 × 8 路，三层画布均不同于初始 SOP，与步骤 3 应用时一致。 |
| [5 第 3 路全平针](archive/m2-2a-pattern-chart-2026-12-13/05-no-loops.jpg) | 261973 | 一次拖过 8 针，绘图撤销一步恢复整行，重做后合并方案禁用。撤销步骤 4 的机器应用保留图，再分别切换两方案确认都不能应用。行号和行尾提示为红色。此处底图是珠地，得到 2 × 8，和 (i) 的输入不同。 |
| [6 关闭后重开](archive/m2-2a-pattern-chart-2026-12-13/06-reopened.jpg) | 261786 | 切换首路在上，保存到隔离目录，关闭页面并在新页面打开项目。64 格及方向保留，无未保存标志、历史或应用撤销。实际包为版本 3，仅原有放松长度能力。 |

每个格子至少 28 × 28 px。六张截图中两表均无横向溢出。未另测其他浏览器或所有窗口宽度。浏览器记录见 `browser-01/acceptance.json`，含三层哈希、逐槽结果、截图哈希和控制台信息。仅有 Lit 开发模式提示和 favicon.ico 404，无页面脚本异常。

### 10.5 偏离任务书

用户于 2026-12-13 转达架构师裁定（归档 `ruling.txt`）。原检查 `scripts/validate-single-jersey-cam-editor.mjs` 第 492–526 行限制了旧三角模块的排针引用及 dispatch 数量。按裁定，§4 的应用、撤销改放新增文件 `src/actions/patternChartActions.js`，§7 去掉对 `src/actions/singleJerseyCamProgram.js` 的修改，后者与接手 HEAD 字节相同。新动作由 `validate:pattern-chart` 单独验证。所有现有检查保持原样，无其他检查因写排针位置失败。

其余按任务书执行。§9 要求推送 main 后用同一提交构建、核对并更新 ui-preview，两个提交号及远端核对记录另存归档根目录 `publication.json`。到此等待架构师审查和用户试用，不开始 M2-2b。

### 10.6 架构师审查（2026-12-13）

- 依据 `main @ a708d16`、`ui-preview @ 4c6c10c`。**结论：M2-2a 实现通过。**
- **架构师自己核对的**：
  - 范围：`git diff 7b885e9 a708d16` 共 22 个文件，都在 §7 和应用动作位置的裁定之内。`singleJerseyCamProgram.js` 没有改；`git diff --check` 干净。
  - 原文：用附件开头的执行说明、FT-3-3 §10.7 追加段和本文件 §10 之前的部分，拼回附件，SHA-256 为 `f445bfcc…`，与发出的一致。
  - 云端（Node 22.23.5，不经 vite，直接调用新模块）独立重跑 §8.1 的 (a)、(c)～(k)，全部通过。
  - 云端 Chrome 打开 ui-preview `4c6c10c` 的 SOP 实际操作：生成、画珠地、悬停、应用、撤销都对，页面没有脚本错误。
- **以执行方为准**：(b) 项目往返与 (l) 页面；其余 9 项现有检查；两次构建；§8.2 第 6 条保存后重开。
- **偏离**：应用动作放进 `patternChartActions.js`，是按架构师裁定，认可。
- **只记录**：没有三角时，“本布概要”的原料比例显示“缺纱长，算不出”，应显示“—”（回退任务里一起改）。
- **后续**：用户 2026-12-13 11:23 决定删掉组织图卡片（人工输入组织），保留“本布概要”与单面布的其余功能。见 `M2_2A_ROLLBACK_TASK.md`。
