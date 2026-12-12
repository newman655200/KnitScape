
# FT-3-3 任务书：坯布出图

- 起草：架构师（Claude），2026-12-12；依据 `main @ 8715f98`（§7 的文件在 M2-1 中不变）。
- **用户决定（2026-12-12）**：
  - 12:37：现在的面料预览像“把布拉开看到的组织”，要直接看到下机坯布。
  - 13:11～13:14：横密纵密不要让用户自己算；用工艺单上的坯布幅宽、码重由软件换算，并与“坯布出图”合成一个任务，排在 M2-1 之后、M2-2 之前。目标是架构师给的对比图右边的样子（下文 §1.3）。
- **授权**：一个 `feat` 提交，改动限于 §7；运行 §6.1 的检查与 `npm run build`；本机做 §6.2 的一次真实出图；推送后更新 ui-preview；停下等审查与用户试用。执行约定见 `AGENTS.md` §9。
- **精简要求**：不新增模块、不新增检查脚本；几何只给现有 `buildLengthSizedGeometry` 加一个固定单元的分支，不另写一套循环；换算函数只写一个，页面和服务共用。
- **本步不做**：成品（定型后）尺寸；氨纶回缩的经验标定；弹性；“最终织物”改为只显示组织（M2-2）；第 3 张工艺单的混纱几何问题。

## 1. 现状与依据

### 1.1 现在的两种尺寸依据（核对 `8715f98`）

- **按纱长**（默认）：`buildLengthSizedGeometry` 缩放单元，使各路主纱几何长度等于工艺纱长；不含氨纶回缩。SOP 推出 20.35 / 40.07，比坯布 22.6 / 44.5 每个方向松约 10%。
- **按横密纵密**：单元由横密纵密决定，纱长不强加。SOP 在 22.6 / 44.5 下主纱几何长度 2.167 mm/针，比工艺 2.30 短 5.8%，线圈比真布规整。
- 横密纵密现在要用户自己按公式算（“怎么填”说明里的公式）。总针数只在“可织性设置”里，可为空。
- 出图只用每路第 1 根纱（主纱）的纱长；添纱沿主纱的线圈走（`lengthSizing.js` 的 `lengthUsage`）。本任务不改这一点。

### 1.2 换算公式（架构师已核对）

- 横密（纵行/cm）= 总针数 ÷（坯布幅宽英寸 × 2.54）。坯布幅宽是剖幅后的全幅宽：工艺单第 1 张 58″ 对 32″ 针筒展开 100.5″ 为 0.58，若是筒状平放宽会大于 1，不可能。
- 克重（g/m²）= 码重（g/码）÷（0.9144 ×（幅宽英寸 × 2.54）÷ 100）。
- 每根纱每针的用纱质量（g）= 用纱长度（cm/100 针）× 10⁻⁴ × tex ÷ 1000。**用纱长度**：“实测 × 牵伸”的纱用放松实测长度（工艺单上氨纶就是放松状态下量的），“直接纱长”的纱用填写的纱长。
- 纵密（横列/cm）= 克重 ÷（各路各纱用纱质量之和 ÷ 路数 × 横密 × 10⁴）。
- 原料比例：每种纱的用纱质量之和 ÷ 全部之和。
- 核对：SOP（总针数 3216、幅宽 56″、码重 264 g/码、主纱 23、20D 放松 8，tex 用 FT-3-2b-1 的用途默认 8 / 2.22）得到横密 **22.609673790776153**、纵密 **44.49555213270528**、克重 **202.97659642938333**，原料比例 **0.9119746233148296 / 0.0880253766851705**；与 SOP 工艺单的 91.20% / 8.80% 一致。

### 1.3 固定单元并强加纱长（架构师云端试验）

- 做法：单元固定为坯布横密纵密，不缩放；只用 `yarnLengthAllowance` 迭代各路余量，使各路主纱几何长度等于工艺纱长。
- SOP，单元 22.6097 / 44.4956，用途默认物性：
  - 第 1 轮（余量 1.1）：主纱平均 2.1665 mm/针，残差 −9.95% ～ −1.65%，ρseg 0.9543、ρown 0.9619，应变 0.0643；
  - 第 2 轮（余量 1.1185 ～ 1.2216）：主纱平均 **2.29328**，残差 **−0.362% ～ −0.222%**（在 1% 容差内，收敛），ρseg **0.94879**、ρown **0.96262**，应变 **0.07032**；
  - 云端 2 核共 277 s。效果见对比图：线圈更挤、孔眼基本合上。
- **发现的问题**：不改别处时，第 2～4 轮都报 `UNEXPLAINED_CROSSING_EVENT`，重试用完后 `GEOMETRY_FAILED`。
  - 原因：坯布状态下，相邻两路的添纱几乎平行、贴在一起，投影交叉在前 30 步里成对地反复出现和消失（同一组纱、同一 `sigma`）。
  - `explainCrossingEvents` 按时间顺序贪心配对，有时把同一步的两个消失分别配给了别的步，剩下两个相距超过 3 个点（`crossingMaterialDistance` 的窗口），就判成“无法解释”。
  - 例：第 2 轮纱 1 与纱 3 的消失事件在第 13、16、18、21、28 步各有两个，`sigma` 都是 1。按“同一步先配对”就能全部配上；没有 `sigma` 相反的消失（真正穿过对方的特征）。
  - 改成“先在同一步内配对，再按原来的 10 步窗口配对”后：第 2 轮 8 个无法解释的消失都能配上；整数 22.6 / 44.5 两轮的原有事件仍全部配上；SOP 坯布 2 轮收敛（上面的数字就是改后的结果）。按纱长等其他情况没有在云端复核，由 §6.1 的 `validate-fabric-geometry` 核对。
  - `validate-fabric-geometry.mjs` 里“倾斜 V、`sigma` 相反”的对照仍应得到 2 个无法解释（配对仍要求 `sigma` 相同），见 §6.1。

## 2. 几何（`src/fabricGeometry/`）

1. **`crossingEvents.js` 的 `explainCrossingEvents`**：配对分两遍，第一遍只配同一步（`b.step === a.step`）的事件，第二遍照原样按 10 步窗口配剩下的。其余规则（同 `key`、同 `sigma`、`crossingMaterialDistance`、一一配对、自身添纱例外）不变。它只影响“无法解释”的判定和 `evaluateIdentitySignatures` 里“消失是否有解释”，不改变纱线位置，所以按纱长、按横密纵密出图的几何坐标不变，只可能由失败变为通过（若有反过来的情况，§6.1 的检查会暴露，按 §8 停下）。
2. **`lengthSizing.js` 的 `buildLengthSizedGeometry`** 多一个参数 `fixedSize`（与 `buildStructureGeometry` 的 `size` 同格式）。有它时：
   - 每轮都用 `fixedSize`，`scale` 恒为 1，不调用 `nextScale`；
   - `nextAllowances` 不做“平均余量归一到 1.1”这一步（按纱长时照旧归一）；
   - 循环、容差、轮数上限、交叉重试、模板失败的处理都不变；
   - 失败码：模板失败与交叉重试用完照旧为 `GEOMETRY_FAILED`；其他（质量不过、余量超出范围、轮数用完）一律为 **`YARN_LENGTH_DENSITY_MISMATCH`**，`details.reason` 为 `quality` / `allowanceOutOfRange` / `maxRuns`，其余 `details` 字段同现在；
   - 成功时 `metadata.sizing` 为 `{ mode: 'greige', target, tolerance, maxRuns, maxCrossingRetries, baseAllowance, runs, yarns }`（没有 `ratio`、`derived`），`lengthUsage` 写明“单元固定为坯布密度，各路主纱余量拟合工艺纱长；添纱沿主纱”。
   - 不带 `fixedSize` 时，行为与现在逐位相同。

## 3. 换算（`src/domain/fabricBakeInput.js`）

```js
export function computeGreigeDensity({ project, needleCount, widthIn, yardWeightG })
// → { wpc, cpc, gsm, massShare: { [yarnId]: number } | null, missing: [{ feed, yarnId }] }
```

- 按 §1.2 计算。tex 取 `prepareFabricBakeParameters` 解析出的值（含用途默认），保证与出图用的一致。
- 任一路任一根纱没有用纱长度或 tex 时，`cpc` 与 `massShare` 为 `null`，`missing` 列出（`feed` 从 0 起）。`wpc`、`gsm` 照算。
- 纯函数，规则同本文件其他导出。
- 某一路没有任何纱时，也记入 `missing`（`yarnId` 为 `null`）。
- `computeFabricBakeSignature`：`size.greige` 存在时，签名输入加 `greige: { needleCount, widthIn, yardWeightG }`，只取这三项（`cell.greige` 里的 `gsm` 不进签名，这样 `inspect` 用 `bake.cell` 算出的签名与出图时一致）。其余不变，所以现有出图结果的签名不变。

## 4. 本机服务（`tools/local-service/`）

1. `optionsFrom`：`sizing` 可为 `greige`。这时要 `needleCount`（整数 1～100000）、`widthIn`（0～400）、`yardWeightG`（0～10000）、`source`、`pxPerMm`，不要 `wpc` / `cpc`；不合法时照旧 400 `INVALID_BAKE_OPTIONS`。
2. 开始出图时，`greige` 由服务用 `computeGreigeDensity` 算横密纵密（页面只显示同一函数的结果，不传）：
   - `missing` 非空 → 400 `YARN_LENGTH_MISSING`，`details.feeds` 为 `missing`；
   - 之后的单元尺寸、图片大小检查、签名都用算出的 `{ wpc, cpc, source, greige: { needleCount, widthIn, yardWeightG } }`。
3. `structure-export.mjs`：`sizing === 'greige'` 时调用 `buildLengthSizedGeometry({ ...input, fixedSize: size, onRun })`。进度、`error.json` 的 `runs` / `timings` 与 `summary.sizing`（不含 `derived`）照按纱长的写法。`service.mjs` 里只对按纱长做的轮次处理（如失败时补 `details.run`）坯布同样做；几何后的图片大小复查（第 106 行，用 `derived`）坯布不需要，单元在开始时已查过。
4. 失败码映射加上 `YARN_LENGTH_DENSITY_MISMATCH`（与 `YARN_LENGTH_TOO_SHORT` 同等对待）。
5. 打包：`cell = { wpc, cpc, source, greige: { needleCount, widthIn, yardWeightG, gsm } }`，**不加 `sizing` 键**，这样旧版本也能打开。`geometrySummary.sizing` 照按纱长的写法（含 `targetMainMeanMmPerNeedle`，不含 `deviation`）。
6. `src/actions/projectPackage.js` 的出图元数据校验：`cell.greige` 可选；有时必须是普通对象，`needleCount` 为正整数，`widthIn`、`yardWeightG`、`gsm` 为正的有限数。

## 5. 页面（`src/views/fabricTextureWorkbench.js`、`src/domain/fabricBakeExport.js`、`src/i18n/translations.js`）

1. **尺寸依据**分段改为三项：按纱长 / 按横密纵密 / **坯布**。新项目默认仍是“按纱长”（没有工艺单也能出图）。
2. **选“坯布”时**，“尺寸”分组显示：
   - 三个输入：总针数、坯布幅宽（″）、坯布码重（g/码）。总针数初值取出图结果里的值，没有就取 `knittabilitySettings.machine.needleCount`，再没有就空着；幅宽、码重初值取出图结果，没有就空着。
   - 下面几行只读结果，用 `computeGreigeDensity` 实时算：横密、纵密、克重 g/m²、原料比例（按纱线名称列出百分比，一位小数）。
   - `missing` 非空时不显示纵密与原料比例，改显示 `greigeMissing`（列出路号与纱名），“出图”按钮不可用。
   - “来源”下拉照旧。
3. 坯布时，发请求只传 `sizing=greige` 与三个输入（不传 `wpc` / `cpc`，见 §4.1）；判断过期用当前输入算出的 `{ wpc, cpc, greige: {…} }`。
4. 读已有结果时，`bake.cell.greige` 存在就把尺寸依据设为“坯布”。技术详情里已有的“几何次数 · 纱长残差”一行对坯布也显示。
5. **README**（`fabricBakeExport.js` 的 `readme()`）：`cell.greige` 存在时，尺寸一句改为“尺寸由坯布幅宽 {widthIn}″、码重 {yardWeightG} g/码、总针数 {needleCount} 算出（横密 {wpc} 纵行/cm，纵密 {cpc} 横列/cm），并按各路主纱工艺纱长出图（下机坯布状态）。”其余不变。
6. **文字**（四种语言，键集合一致；下表为 zh-CN）：

| 键 | zh-CN |
|---|---|
| `fabricBake.greige` | 坯布 |
| `fabricBake.needleCount` | 总针数 |
| `fabricBake.widthIn` | 坯布幅宽 |
| `fabricBake.widthInUnit` | ″ |
| `fabricBake.yardWeight` | 坯布码重 |
| `fabricBake.yardWeightUnit` | g/码 |
| `fabricBake.gsm` | 克重 |
| `fabricBake.gsmUnit` | g/m² |
| `fabricBake.massShare` | 原料比例 |
| `fabricBake.greigeMissing` | 算纵密要每路每根纱的纱长（含氨纶），缺：{feeds}。 |
| `fabricBake.greigeHelp` | 用工艺单上的坯布幅宽、码重算出横密纵密，并按每路纱长出图，得到下机坯布的样子。对一下原料比例和工艺单是否一致。 |
| `fabricBake.YARN_LENGTH_DENSITY_MISMATCH` | 坯布密度和纱长对不上，几何没有通过。 |
| `fabricBake.YARN_LENGTH_MISSING`（改） | 出图需要这些路的工艺纱长，缺：{feeds}。 |
| `fabricBake.hint.YARN_LENGTH_DENSITY_MISMATCH` | 检查总针数、幅宽、码重、各路纱长和纱线粗细是否填对；或改用“按横密纵密”。 |
| `fabricBake.hint.YARN_LENGTH_MISSING`（改） | 在三角座页给每路纱填工艺纱长（“坯布”要包括氨纶），或改用“按横密纵密”。 |
| `fabricBake.sizeHelp1`（改） | 没有工艺单：用“按纱长”，比例用默认的 22.6 / 44.5。不含氨纶回缩，比下机坯布松约 10%。 |
| `fabricBake.sizeHelp2`（改） | 有工艺单：选“坯布”，填总针数、坯布幅宽、坯布码重，软件算出横密纵密，并出下机坯布的样子。每根纱（含氨纶）都要在三角座页填纱长，在纱线库填粗细。 |
| `fabricBake.sizeHelp4`（改） | “坯布”或“按纱长”出不了图时：改用“按横密纵密”。 |

   新错误码加进页面的 `ERRORS` 列表；`errorText` 现在只填 `{code}`、`{feeds}`，不扩展，`reason` 只留在技术详情 / 服务返回里。服务的 `YARN_LENGTH_MISSING` 对坯布也用 `details.feeds`（同一路缺两根时路号可能重复，不处理）。`sizeHelp3` 不改。

## 6. 验证

### 6.1 检查（各跑一次）

- `scripts/fixtures/fabric-yarn-length-size/`（可改、可加断言，不改已有断言）：
  - `computeGreigeDensity` 用 SOP 得到 §1.2 的 5 个数（相对误差 ≤ 1e-12）；去掉一路添纱的放松长度 → `missing` 为该路该纱，`cpc` 为 `null`。
  - 另写一个 `build` 替身走 `fixedSize`（现有的 `simulate` 里断言了平均余量 1.1，不能复用，也不改它）：每轮 `size` 都是 `fixedSize`；第 1 轮余量全为 1.1，之后不归一；收敛时 `mode === 'greige'`；质量不过、余量超范围、轮数用完各得 `YARN_LENGTH_DENSITY_MISMATCH` 和对应 `reason`；模板失败仍为 `GEOMETRY_FAILED`。
  - 现有的按纱长断言一条不改、全部通过（证明不带 `fixedSize` 时不变）。
- `scripts/validate-fabric-yarn-length-size.mjs`：元数据用例加两条：`greige` 合法；`greige.needleCount` 为 1.5 时报 `Invalid fabric bake metadata.`（计数随之改）。
- `scripts/validate-fabric-bake-service.mjs`：只新增一个检查，用现有的几何替身：
  - `sizing=greige` 的参数校验（缺字段、越界 → 400）；
  - 缺添纱纱长 → 400 `YARN_LENGTH_MISSING`；
  - 成功打包后 `cell.greige` 与算出的 `wpc` / `cpc` 正确、没有 `sizing` 键；签名与不带 `greige` 时不同。
  - 其余检查不改。
- `scripts/validate-fabric-geometry.mjs`：在 §4 的“直线 / V 消失对照”后加一个小例子：同一步两对同 `sigma` 的消失，交错排列，原写法会剩下未配对、新写法全部配对；原有断言（含 `sigma` 相反得 2 个无法解释、关闭边界匹配的阴性对照）一条不改、全部通过。
- 运行：`npm run validate:fabric-geometry`、`validate:fabric-yarn-length-size`、`validate:fabric-bake-service`、`validate:project-session-ui`、`validate:i18n`、`npm run build`。

### 6.2 本机真实出图（一次）

1. 打开 `public/current-SOP.knitscape`（或 FT-3-2c 的“FT3-2c SOP”另存一份），面料纹理页选“坯布”，填 3216、56、264：
   - 页面显示横密 22.61、纵密 44.50、克重 203.0、原料比例 91.2% / 8.8%；
   - 400 px/mm 出图成功。记录几何轮数、每轮的 ρseg / ρown / 应变 / 主纱平均长度 / 残差 / 余量范围、几何用时与总用时。
   - 期望与 §1.3 一致：2 轮收敛，第 2 轮 ρseg 0.9488、ρown 0.9626、应变 0.0703、平均 2.2933。小数第四位起的差别只记录、与 §1.3 对照，不算失败。
2. 把“坯布”的正面预览与同一 SOP“按纱长”的正面预览并排截一张图。“按纱长”的预览用 FT-3-2b-1 归档里本机出过的；找不到就用同一项目选“按纱长”再出一次（约 7 分钟）。另截“坯布”侧栏（三个输入、算出的几行）一张。
3. 删掉一路添纱的放松长度 → 显示 `greigeMissing`，“出图”不可用（截图一张，不保存项目）。
4. 截图共 3 张，放 `docs/archive/ft3-3-greige-2026-12-12/`，每张不超过 500 KB。

## 7. 改动范围

- 允许改：
  - `src/fabricGeometry/crossingEvents.js`、`src/fabricGeometry/lengthSizing.js`
  - `src/domain/fabricBakeInput.js`、`src/domain/fabricBakeExport.js`
  - `src/actions/projectPackage.js`
  - `tools/local-service/service.mjs`、`tools/local-service/structure-export.mjs`
  - `src/views/fabricTextureWorkbench.js`、`src/i18n/translations.js`、`styles.css`（最多新增 2 条规则）
  - §6.1 所列的检查与替身
  - `docs/FT3_3_GREIGE_TASK.md`（新增）、`docs/NEXT_TASK.md`（末尾一行）、截图
- 其他文件都不改。真需要改别处时停下回报。

## 8. 停止条件

1. 开始条件不满足，或附件哈希不符。
2. 现有检查要改已有断言或期望值才能通过（§6.1 明确允许的计数变化除外）；尤其是 `validate-fabric-geometry.mjs` 的任何已有断言因配对改动而失败。
3. 需要改 §7 以外的文件。
4. §6.2 第 1 条换算结果与 §1.2 不同（显示到两位小数）；或出图失败、几何轮数不是 2：回报实际数据（`error.json` 或 `summary.json`），不改代码重试。
5. 外部中断不算失败，从中断那一步重跑。其他问题按最接近本文件意图的方式处理，在 §10 列出“偏离任务书”。

## 9. 停下点

- 一个 `feat` 提交推送 `main`，包含代码、检查、本文件与 §10、截图、`NEXT_TASK.md` 末尾一行：“FT-3-3：坯布出图（工艺单换算横密纵密 + 按纱长），见 FT3_3_GREIGE_TASK。”
- 逐个文件显式暂存。
- 推送后用本提交构建并更新 ui-preview，记录发布后的提交号。
- 停下等架构师审查和用户试用，不开始 M2-2。
- 提交信息写：§6.1 各项结果、§6.2 的数据与用时、偏离之处。

## 10. 执行记录（Codex 填写；架构师审查意见原文追加在此）

### 10.1 FT-3-3 在 §8 第 2 条停止（2026-12-12）

**首个失败项**为 `validate:fabric-geometry` 的 `reference-kb-0.002` 整份 `summary.json` SHA-256 断言。按 §8 第 2 条停止，等待架构师裁定。未改基线、断言或期望值，未重跑。此处仅提交文档，坯布功能未交付。

| 对照 | SHA-256 |
|---|---|
| [既有基线](../scripts/lib/fabric-geometry-baseline.mjs#L284) | `d632c4f04ea723248786b2468c9f70e0b316f22e5bee23ab56016aa577ef24db` |
| 本次实际 | `610197cd0c8bd7dc5a9021ee0b7b2b1ee8e66ad024d20d4807de33a99e92804c` |

- Node v20.17.0，Windows。2026-12-12 22:37:56（Asia/Shanghai）启动 `npm run validate:fabric-geometry`，1 次，151.134 s，退出 1。没有外部中断。
- 直线 / V 对照仍为相反 sigma 的 2 个消失无法解释、同 sigma 为 0。新增交错例通过，第 13、16 步各自成对。后续完整回归未通过，不能将六组、确定性或关闭边界匹配的阴性对照记为通过。
- [逐根校验](../scripts/lib/fabric-geometry-baseline.mjs#L370) 先核对根数，再依次核对纱线 ID、点数与 xyz Float64LE 字节哈希，最后在第 382 行检查完整摘要。由失败位置可知，该组 16 根中心线均通过了前面的检查。这只说明该组中心线与基线一致。
- [摘要](../scripts/run-fabric-geometry-review.mjs#L25) 含完整 checks 和 report，其中含交叉事件解释。按同一步优先配对可能改变配对对象或列表顺序，这是待查假设。[检查脚本](../scripts/validate-fabric-geometry.mjs) 在本次草稿第 410 行先断言、其后才写文件。本次未落盘该组摘要，不能断言差异只在事件记录。没有通过改脚本或另跑求解来取得摘要。
- §6.1 的其余四项检查、FT-3-3 构建及 §6.2 未启动。真实出图请求 0 次，未验证页面轮次、换算读数、缺添纱提示或截图。未发布 ui-preview，未开始 M2-2。

#### 前置与原文

- 接手时本地与远端 `main` 均为 `e7eb35bc33b7293859376eade1607fa19f94a991`。附件从工作区移至归档，移前、移后 SHA-256 均为 `1c8e025b0ce01e496c6af48dec62d3d277a8f0770baa497535b01dc18d13f213`。归档后工作区仅有指定 Logo 四路径和未跟踪的 `PBR/`。Git 直连查询曾失败，临时使用系统已启用的代理核实远端，未改全局设置。
- `28024e9` 已单独提交并推送用户完成的 Logo 改动。该步 `npm run validate:single-ui` 和 `npm run build` 各 1 次，退出均为 0。构建提示 yarnLibrary 同时存在静态与动态导入。该步未发布预览，结果不计入 FT-3-3 验收。
- 按附件要求追加 [M2-1 审查原文 §9.2](M2_PATTERN_DERIVATION_TASK.md#92-架构师审查2026-12-12)，去掉原文一末尾空行。原文二保留至本节前。

#### 偏离任务书

1. 开始条件第 3 项初查发现 `docs/NEXT_TASK.md` 第 277 行有一条新增。架构师裁定：开始条件第 3 项只针对 §7 里的代码与检查文件；docs/NEXT_TASK.md 第 277 行是 M2-1 按要求加的交接记录，豁免。照原文继续执行到 §9，并在 §10“偏离任务书”里记下这条裁定。按裁定复核 §7 代码与检查文件相对 `8715f98` 无差异。
2. 发现几何进度解析在范围外，按 §8 第 3 条暂停后收到架构师 14:3x 裁定。改动前对 `src/`、`tools/`、`scripts/` 共 265 个文件搜索带单引号或双引号的完整 `yarnLength` 字面量，命中 32 次、31 行。§7 外共 2 次，全部如下。
   - `scripts/verify-fabric-bake-service.mjs:96` 为独立验证命令的按纱长请求参数，坯布不经过此入口，未改。
   - `tools/local-service/process.mjs:38` 为几何进度的唯一解析条件。按裁定仅将这一行扩为接受 `yarnLength` 与 `greige`，其余字节不变。该修改在草稿中，未进入本次文档提交。因 §8 第 2 条先触发，未到页面轮次确认步骤。

#### 归档与待裁定事项

- 归档根目录为 `C:\Users\liuchen\Documents\KnitScape\archives\ft3-blender-page-2026-12-05\FT-3-3\`。原件、两条裁定、前置核对、`yarnLength-search.json`、Logo 日志、`01-geometry.log`、`geometry/event-unit-controls.json` 和草稿均保留。浏览器启动器仅已准备，未执行。
- 工作区保留 15 个未暂存的代码、样式和检查文件。另存 `stopped-draft/` 与逐文件 SHA-256 清单 `stopped-draft.json`。`stopped-draft.patch` 的 SHA-256 为 `4a96fd8b9c1e3191934757f32abdd6b13f0cc0f3e013718bbb6d45d17c4b7746`。未改动 `PBR/`。
- 请架构师裁定是否允许单独留存该组新旧摘要并按字段比较，以及如何处理整份摘要的基线要求。当前未获准调整校验口径。
