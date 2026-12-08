
# FT-3-1d 任务书：由纱长推出单元尺寸、逐纱长度约束

- 起草：架构师（Claude），2026-12-08；依据 `main @ 98d1d52`。
- 依据：用户 2026-12-07 13:57 的决定“渲染图要按纱长来”；14:03 授权按架构师建议做（做法 1：纱长决定单元尺寸；保持横密与路密的比例，整体缩放到主纱几何纱长等于工艺纱长；松弛里再加逐纱长度约束，补齐各路之间的差）。架构师原型的数据见 §2。
- 授权：一个 `feat` 提交，改动限于 §9；全量 `npm run validate`（56 → 57）与 `npm run build` 通过；在本机（有 Blender 的那台电脑）完成 §8 的验证，把小体积结果提交进归档；停下等架构师审查，并由用户看实际面料预览。执行约定见 `AGENTS.md` §9。
- 本步**不做**：任何页面改动（面料纹理页在 FT-3-2b）；氨纶回缩模型；力学求解；`scripts/export-structure-centerlines.mjs` 命令行不加纱长模式；不更新 ui-preview；不做浏览器验收。

## 1. 要达到的结果

1. 出图接口多一种尺寸模式 `sizing=yarnLength`：请求里的横密 / 路密只提供**比例**和起点，服务按主纱工艺纱长推出单元尺寸，并按每根纱的工艺纱长修正各路差异（§3、§4）。
2. 原有模式（不带 `sizing`，或 `sizing=density`）的行为、几何、出图结果、签名都与改动前**逐位相同**（§7 第 1、6 条，§8 第 1 步）。
3. 纱太短、纱线放不下时不出图，返回专门的错误码（§4.5）。
4. 结果里写明：尺寸由纱长推出、推出的横密 / 路密、各纱残差与系数、请求的横密 / 路密与推出值的偏差（作“实测对照”），以及“不含氨纶回缩”（§5）。
5. 用户电脑上用 SOP 实际出 2.3 与 2.6 mm/针两组两面面料预览，交用户看（§8）。

## 2. 架构师原型（云端，Node 22，2 核；数值仅供对照，不作门槛）

输入：`public/current-SOP.knitscape`，8 路，每路主纱工艺纱长 23 cm/100 针（2.3 mm/针）、添纱氨纶；纱线参数同 `scripts/lib/fabric-geometry-review.mjs` 的 `sopGeometryParameters`；`kb = 0.002`。比例 22.6 : 44.5（工艺卡推导）。

| 主纱纱长 | 运行 | 缩放 s | 横密 / 路密 | 主纱各路残差 | rhoSeg / rhoOwn | 最大段应变 | stopCondition |
|---|---|---|---|---|---|---|---|
| 2.3 | 1（统一 1.1） | 1 | 22.6 / 44.5 | −10.0% ～ −1.7% | 0.955 / 0.962 | 0.064 | 无 |
| 2.3 | 2（逐纱系数） | 1.1055 | 20.44 / 40.25 | −0.44% ～ +0.15% | 0.965 / 0.977 | 0.067 | 无 |
| 2.6 | 1（统一 1.1） | 1 | 22.6 / 44.5 | −20.4% ～ −13.0% | 0.955 / 0.962 | 0.064 | 无 |
| 2.6 | 2（逐纱系数） | 1.3562 | 16.66 / 32.81 | −1.8% ～ −0.4% | 0.967 / 0.991 | 0.072 | **UNEXPLAINED_CROSSING_EVENT** |
| 2.6 | 3（逐纱系数） | 1.3832 | 16.34 / 32.17 | −0.12% ～ +0.28% | 0.968 / 0.992 | 0.071 | 无 |

- 原型第一次更新用指数 0.6；本任务改用 0.57（§4.3），按原型数据 2.6 也应两次左右收敛。
- 系数在单数路、双数路之间交替（2.3 时为 1.0516 / 1.1484），与平移对称一致。
- 另一组原型（12-07）：只做整体缩放、不加逐纱系数时，2.1 mm/针推出 24.5 / 48.3；加逐纱系数后 rhoSeg 0.882 < 0.90，**放不下**。SOP 的下限约在 2.1～2.3 mm/针之间，以实际运行判定，不写死数字（§4.5）。
- 每次几何都跑到 8000 次迭代上限，与原参考尺寸的运行相同，不是新问题。
- 本机 FT-3-1c 的服务几何阶段一次约 128 s，按纱长定尺寸要 2～3 次（最多 4 次）。

## 3. 接口

### 3.1 建任务参数

- `POST /api/fabric-bake/jobs` 新增可选参数 `sizing`，取值 `density` 或 `yarnLength`；没有这个参数等同 `density`。其他取值回 400 `INVALID_BAKE_OPTIONS`。
- `wpc`、`cpc`、`source`、`pxPerMm` 的校验不变。在 `yarnLength` 模式下：
  - `wpc`、`cpc` 提供比例（`wpc : cpc`）和起始尺寸；
  - `source` 照旧表示这组横密 / 路密的来历（实测、工艺卡推导、估计），结果里拿它们当“实测对照”（§5.2）。
- `density` 模式的流程、阶段、结果与改动前完全相同。

### 3.2 同步检查（在 FT-3-1c §3.2 原有顺序上增加）

- 第 6 条 `prepareStructureInput` 预检之后，`yarnLength` 模式再查：每一路主纱（`feeds[k].yarns[0]`）都要有工艺纱长（`targetLengthMmPerNeedle` 是有限正数）。不满足时回 400 `YARN_LENGTH_MISSING`，`details.feeds = [{ feed, yarnId }]`（路号从 0 起）。添纱不要求有纱长。
- 第 7 条像素估算在 `yarnLength` 模式下照旧用请求的 `wpc`、`cpc` 算，作为预检；几何完成后再按推出的尺寸查一次（§3.4）。

### 3.3 进度

- 几何阶段进度增加 `geometryRun: { index, max }`（`index` 从 1 起，`max = 4`），只在 `yarnLength` 模式的 `geometry` 阶段出现。取值来自结构导出入口每次几何运行开始时打印的一行 `FT3_GEOMETRY_RUN <index> <max>`（照 `BL0_FACE_COMPLETE` 的做法解析）。
- `density` 模式的进度对象不变（不出现这个字段）。

### 3.4 几何之后的像素复查

- `yarnLength` 模式在 `geometry` 阶段校验通过后，按 `structure.json` 的单元 `W`、`H` 与 `pxPerMm` 估算单面像素（同 FT-3-1c §3.2 第 7 条的算法），超过 4,000,000 时任务失败，错误码 `BAKE_IMAGE_TOO_LARGE`，`details` 给出估算宽高与推出的 `wpc`、`cpc`；不启动 Blender。

## 4. 几何：逐纱系数与按纱长定尺寸

### 4.1 逐纱长度系数（`src/fabricGeometry/relaxGeometry.js`、`stableStep.js`、`geometryChecks.js`、`index.js`）

- 松弛选项增加 `yarnLengthAllowance`：普通对象，键为模板纱线 `id`（如 `feed-0:main:<yarnId>`），值为该纱的拉伸静止长度系数（替代统一的 `lengthAllowance`）。
- 校验：必须是普通对象；键集合与模板纱线 `id` 集合**完全相同**（缺键、多键都不行）；每个值都是有限正数。不合格抛 `RangeError`。不传这个选项时一切照旧。
- 在 `context` 里按段建一个系数数组（有映射时取该段所属纱的系数，否则取 `params.lengthAllowance`），以下各处一律改用它：能量的拉伸项（`energy`）、步长（`pointStepSizes` 的拉伸刚度）、稳定性（`yarnHessian` 的静止长度）、`checkGeometry` 的最大应变位置（`maximumStrainLocation`）。所有建 `context` 的导出函数（`evaluateGeometryEnergy`、`evaluateGeometryStepSizes`、`evaluateGeometryStability`、`relaxGeometry`）都要把参数传进去。
- `parameters()` 现有的逐键数值校验不能套到这个对象上；它要随 `report.parameters` 一起保留，这样 `index.js` 里以 `{ ...result.report.parameters, kx: 400 }` 重跑时也带着它，`checkGeometry` 用 `report.parameters` 重新算能量时也一致。
- 不传映射时，系数数组的每个值就是 `params.lengthAllowance`，乘积与原写法逐位相同。现有检查的期望值一律不改。
- `index.js`：
  - 传了 `yarnLengthAllowance` 时，**不做**参考尺寸下改用 `lengthAllowance: 1.15` 的重跑（按纱长定尺寸时由 §4.3 的循环负责）；
  - `metadata` 增加 `yarnLengthAllowance`（原样），`lengthAllowance` 照旧。

### 4.2 尺寸来源（`src/fabricGeometry/structureInput.js`）

- `SIZE_SOURCES` 增加 `yarnLengthDerived`。其他不变。

### 4.3 按纱长定尺寸（新文件 `src/fabricGeometry/lengthSizing.js`）

导出 `buildLengthSizedGeometry({ project, ratio, yarnParameters, options, build = buildStructureGeometry, onRun })`。纯函数：不用 Node 专有 API；`build` 与 `onRun` 只为检查注入和进度回调。

- `ratio`：`{ wpc, cpc, source, description }`，即请求的横密 / 路密及其来历（`source` 用 FT-3-1c `SIZE_SOURCES` 映射后的值）。
- 常量（写成文件内导出常量，注明“暂定，依据 FT-3-1d 原型”）：`BASE_ALLOWANCE = 1.1`、`LENGTH_TOLERANCE = 0.01`、`MAX_RUNS = 4`、`FIRST_STEP_EXPONENT = 0.57`、`ALLOWANCE_RANGE = [0.88, 1.32]`。
- 第 k 次运行（k 从 1 起）的尺寸：`size.wpc = { value: ratio.wpc / s, source: "yarnLengthDerived", description }`，`cpc` 同理，`description` 写明 “Derived from process yarn length: <ratio.source> density ratio scaled so assigned main yarn geometric length matches the process target”。第 1 次 `s = 1`。尺寸**必须**由 `ratio.wpc / s` 这个数传入，不能直接传单元宽度，保证 §8 第 4 步能用记录的数复现。
- 每次运行都传 `options.yarnLengthAllowance`（第 1 次所有纱都是 `BASE_ALLOWANCE`），`options` 的其他键原样透传（`kb` 等）。
- 每次运行后用 `yarnLengthReport` 取每根纱的几何纱长与工艺纱长：
  - 主纱残差 `r_i = 几何 / 工艺 − 1`；
  - 主纱平均几何纱长 `Lg`、平均工艺纱长 `Lt`（按主纱逐根平均）。
- **结束判断**（按以下顺序）：
  1. 这次的 `report.stopCondition` 为 `TEMPLATE_INTENT_FAILED`（没有松弛结果）：立即结束，`GEOMETRY_FAILED`。
  2. 这次的质量不达标（`rhoSeg < 0.90`、`rhoOwn < 0.90` 或 `maxSegmentStrain > 0.08` 之一），而且按下面的规则算出的下一步 `s` 比这次小：立即结束，`YARN_LENGTH_TOO_SHORT`（再缩小只会更挤）。
  3. 这次所有主纱 `|r_i| ≤ LENGTH_TOLERANCE`：结束。这次就是最终结果：`stopCondition` 为空且质量达标才算成功；`stopCondition` 不为空时 `GEOMETRY_FAILED`（带上 `stopCondition`）；质量不达标时 `YARN_LENGTH_TOO_SHORT`。
  4. 已经跑满 `MAX_RUNS` 次：结束，质量不达标时 `YARN_LENGTH_TOO_SHORT`，否则 `YARN_LENGTH_NOT_CONVERGED`。
  5. 否则继续。**中间运行的其他 `stopCondition`（如 `UNEXPLAINED_CROSSING_EVENT`、`CROSSING_FLIPPED`）只记录，不中止**：它们的纱长照样用于下一步（原型中 2.6 的第 2 次就是这样，第 3 次恢复正常）。
- **下一步尺寸**：第 1 次之后 `s ← s · (Lt / Lg)^(1 / FIRST_STEP_EXPONENT)`；之后按最近两次运行在 (ln s, ln Lg) 上的割线斜率 `p`，`s ← s · (Lt / Lg)^(1 / p)`；`p` 不在 [0.2, 1.5] 内（或两次 `s` 相同）时改用 `FIRST_STEP_EXPONENT`。
- **下一步系数**：
  1. 把主纱按平移对称归类：用 `prepareStructureInput` 返回的 `symmetryGroup`，路 f 与路 (f + deltaFeed) mod n 同类（取传递闭包）。同类各路的工艺纱长相同（对称性的前提）。
  2. 每类取该类主纱几何纱长的平均 `Lg_c` 与工艺纱长 `Lt_c`，新系数 `a_c ← a_c · Lt_c / Lg_c`（`a_c` 是该类上一次的系数）；
  3. 对所有主纱（逐根计）把系数按平均值归一到 `BASE_ALLOWANCE`（整体长短由 `s` 管，系数只在各路之间重新分配）；
  4. 添纱用本路主纱的系数（添纱的工艺纱长是牵伸后的供纱长度，几何上跟着主纱走，不单独约束）；
  5. 任何系数超出 `ALLOWANCE_RANGE`：结束，`YARN_LENGTH_NOT_CONVERGED`，`details.reason = "allowanceOutOfRange"`。
- 每次运行开始前调用 `onRun({ index, max })`。
- 返回最终几何（`buildStructureGeometry` 的结果）加 `sizing` 记录；失败时抛带 `code` 的错误（`YARN_LENGTH_TOO_SHORT`、`YARN_LENGTH_NOT_CONVERGED`、`GEOMETRY_FAILED`），`details` 见 §4.5。

### 4.4 `sizing` 记录（写进几何的 `metadata.sizing`，随 `structure.json` 的 `geometryMetadata` 输出）

```
{ mode: "yarnLength",
  ratio: { wpc, cpc, source },                     // 请求原值
  derived: { wpc, cpc, scale },                    // 最终运行
  target: { mainMeanMmPerNeedle },                 // Lt
  tolerance, maxRuns, firstStepExponent, baseAllowance,
  runs: [{ index, scale, wpc, cpc, stopCondition, rhoSeg, rhoOwn, maxSegmentStrain,
           mainMeanMmPerNeedle, residualMin, residualMax, allowanceMin, allowanceMax }],
  yarns: [{ id, yarnId, feed, role, processMmPerNeedle, geometricMmPerNeedle, residual, allowance }],  // 最终运行，residual 只对主纱有值，添纱为 null
  excludes: "Spandex retraction after knitting is not modelled; derived densities may be looser than finished fabric." }
```

- 同时把 `metadata.lengthUsage` 换成 “Main-yarn process lengths are imposed: cell scale fitted to the mean and per-yarn rest-length allowances fitted per feed (FT-3-1d); plating yarns follow their feed's main yarn.”（`density` 模式不变）。

### 4.5 错误与 `details`

- `YARN_LENGTH_TOO_SHORT`：`{ run, targetMainMeanMmPerNeedle, wpc, cpc, rhoSeg, rhoOwn, maxSegmentStrain, residualMin, residualMax }`（取导致结束的那次运行）。
- `YARN_LENGTH_NOT_CONVERGED`：同上字段，加 `reason`（`maxRuns` 或 `allowanceOutOfRange`）。
- `GEOMETRY_FAILED`：在 FT-3-1c 的 `details` 上加 `run`。
- 结构导出入口失败时，在 `error.json` 里加 `code`；服务按 `code` 为这两个新码时用它作任务错误码，否则仍为 `GEOMETRY_FAILED`（现有行为）。

## 5. 结构导出与出图结果

### 5.1 结构导出入口（`tools/local-service/structure-export.mjs`）

- `job.json` 增加 `sizing`（`"density"` 或 `"yarnLength"`）与 `ratio`（`yarnLength` 时为 §4.3 的 `ratio`）。`yarnLength` 时调用 `buildLengthSizedGeometry`，`onRun` 打印 `FT3_GEOMETRY_RUN <index> <max>`；`density` 时照旧直接调用 `buildStructureGeometry`。
- 失败时 `error.json` 按 §4.5 写；`summary.json` 只在 `yarnLength` 时增加 `sizing`：`{ derived, runs: 次数, residualMin, residualMax, allowanceMin, allowanceMax }` 与每次运行的耗时 `timings.runMs: [...]`。`density` 模式下 `structure.json`、`summary.json` 的键与改动前相同（不出现值为空的新键）。
- `buildStructureExport` 的三个门槛照旧在最后把关。

### 5.2 `fabricTextureBake`（`tools/local-service/service.mjs`、`src/actions/projectPackage.js`）

- `yarnLength` 模式下：
  - `cell = { wpc, cpc, source, sizing: "yarnLength", derived: { wpc, cpc } }`，其中 `wpc`、`cpc`、`source` 是请求原值，`derived` 是推出值；
  - `geometrySummary.sizing = { derived, targetMainMeanMmPerNeedle, runs, residualMin, residualMax, allowanceMin, allowanceMax, deviation: { wpc, cpc }, excludes }`，`deviation.wpc = 请求 wpc / 推出 wpc − 1`（`cpc` 同理），`excludes` 同 §4.4；逐纱明细只留在 `structure.json`，不进这里。
- `density` 模式：`cell` 与 `geometrySummary` 与改动前逐字段相同（不出现 `sizing` 键）。
- `validateFabricTextureBake`：`cell.sizing` 可以没有；有时必须是 `"yarnLength"`，且 `cell.derived` 为普通对象、`wpc`、`cpc` 为有限正数；否则按现有方式抛 `TypeError`。不加 `requiredCapabilities`（旧版本读到多出的键照常读入；旧版按旧口径算签名只会把它判为“已过期”）。

### 5.3 签名（`src/domain/fabricBakeInput.js`）

- `computeFabricBakeSignature` 的 `size` 参数可带 `sizing`。为 `"yarnLength"` 时，被哈希的对象增加顶层键 `sizing: "yarnLength"`；没有或为 `"density"` 时被哈希的对象与改动前**完全相同**。
- `FABRIC_BAKE_RECIPE_VERSION` 不变（`density` 模式出图不变）。
- `tools/local-service/projects.mjs` 的“已过期”判断已经把 `bake.cell` 原样传进去，核对它在两种模式下都对（§7 第 6 条）。
- 服务建任务时把 `sizing` 并进算签名用的 `size`。

## 6. 范围外的已知情况（只记录）

1. **太紧的下限**（架构师定、可推翻）：按现有纱径（圆截面、不压扁）SOP 约在 2.1～2.3 mm/针之间放不下。本任务只报错，不调纱径、不放宽质量门槛。
2. **氨纶回缩**：推出的尺寸不含下机后氨纶回缩，会比成品疏（工艺卡推导 22.6 / 44.5 比按 2.3 mm/针推出的约 20.4 / 40.3 密约 10%）。结果里写明，偏差作对照显示（FT-3-2b）。
3. **中间运行的交叉事件**：原型中 2.6 的第 2 次出现 `UNEXPLAINED_CROSSING_EVENT`。§8 照实统计每次运行的 `stopCondition`。
4. **迭代上限**：每次几何都到 8000 次，与原参考运行相同，本任务不改。

## 7. 检查（新增 `validate:fabric-yarn-length-size`，56 → 57；不需要 Blender，Windows 与 Linux 都能跑）

1. **不传映射逐位不变**：用 `validate-fabric-geometry.mjs` 的小模板（全 K），不传映射与传一个所有值都是 1.1 的映射，分别算 `evaluateGeometryEnergy`、`evaluateGeometryStepSizes`、`evaluateGeometryStability`：所有数值逐位相同；`relaxGeometry`（`maxIterations` 取小值，如 50）两种写法的点坐标与 `report.final` 逐位相同。
2. **映射生效**：把某根纱的系数设为 1.0、其余 1.1，在模板位置上该纱的最大应变为 0、其余为 1/11；该纱拉伸项的有限差分梯度与解析梯度一致（照现有写法）；`checkGeometry` 的最大应变位置用的是该纱自己的系数。
3. **映射校验**：缺键、多键、值为 0、负数、`NaN`、`Infinity`、非对象，各抛 `RangeError`。
4. **`index.js`**：传映射时参考尺寸下不发生 1.15 重跑（用注入或很小的迭代数构造质量不达标的情况）；`metadata.yarnLengthAllowance` 原样带出；`kx: 400` 重跑后的 `report.parameters` 仍含映射。
5. **循环（注入 `build` 替身）**：组织用 SOP 的 `project.json`（只取组织与纱线分配，`prepareStructureInput` 很快）；替身按 `L_i = c_i · s^0.57 · (a_i / 1.1)^0.95` 生成每根主纱几何纱长（`c_i` 按单双数路不同，差约 9%），质量指标与 `stopCondition` 可按次数配置，验证：
   - 三次内收敛；每次传入的 `size.wpc.value === ratio.wpc / s`、来源为 `yarnLengthDerived`；第 1 次所有系数为 1.1；主纱系数平均值为 1.1（误差 ≤ 1e-12）；添纱系数等于本路主纱；同一对称类的系数完全相等；
   - 中间一次给 `UNEXPLAINED_CROSSING_EVENT` 时继续，最终干净时成功；最终那次带 `stopCondition` 时为 `GEOMETRY_FAILED`；
   - `TEMPLATE_INTENT_FAILED` 立即结束；质量不达标且下一步 `s` 变小时 `YARN_LENGTH_TOO_SHORT`；质量不达标但下一步 `s` 变大时继续；四次不收敛为 `YARN_LENGTH_NOT_CONVERGED`（`reason: "maxRuns"`）；系数越界为 `reason: "allowanceOutOfRange"`；
   - 割线斜率越界时退回 0.57；`onRun` 次序正确；`sizing` 记录字段齐全。
6. **签名与格式**：
   - `density` 模式：对 FT-3-1c 检查里用的同一组输入，签名与起点提交 `98d1d52` 算出的值相同（在起点提交上算出写进检查里作常量，并注明来历）；
   - `yarnLength` 与 `density` 的签名不同；`size.sizing` 为 `"density"` 与没有这个键签名相同；
   - 带 `yarnLength` 出图结果的包：`validateFabricTextureBake` 通过，经 `createProjectPackage` / `readProjectPackage` 往返；`/api/projects` 列表中 `bakeStale = false`，改一支已分配纱线的线密度后另存为 `true`；
   - `cell.sizing` 为其他值、`derived` 缺失或非正数时被拒绝。
7. **服务（注入替身）**：`sizing` 取值校验；`YARN_LENGTH_MISSING`（某一路主纱没有纱长）且没有启动几何子进程、任务目录已删除；几何替身打印 `FT3_GEOMETRY_RUN` 时进度出现 `geometryRun`；`error.json` 带两个新 `code` 时任务错误码随之；几何后像素超限时 `BAKE_IMAGE_TOO_LARGE` 且没有启动 Blender；`yarnLength` 的结果对象 `cell` 与 `geometrySummary.sizing` 字段齐全；`density` 模式结果的键集合与改动前相同。替身可以在 `scripts/fixtures/fabric-bake-service/process.mjs` 里加新模式，现有模式的行为不变。
8. **现有检查**的期望值一律不改；全量 `npm run validate`（57 项）与 `npm run build` 通过。
9. **构建不变**：同 FT-3-1c §7 第 10 条，起点提交与本提交的 `dist/` 逐字节相同（本任务不改页面）。

## 8. 本机验证（需要 Blender；在 `scripts/verify-fabric-bake-service.mjs` 里加步骤）

### 8.1 做法

- 环境、端口、`KNITSCAPE_BLENDER`、`KNITSCAPE_PROJECTS_DIR`、`KNITSCAPE_BAKE_KEEP_DIR`、输入项目的准备（SOP 两支纱填物性）都同 FT-3-1c §8.1。
- 各步分开运行，每步结果先写盘、判定写下来后再启动下一步（`AGENTS.md` §9 第 2 条）。全部依次进行，不同时运行。
- 改主纱纱长的输入：在准备好的 SOP 项目上，把 8 路主纱的 `yarnLengthCmPer100Needles` 都改成目标值（`lengthInputMode` 保持原样），另存到临时目录。这段准备代码放在验证脚本里，可重复。

### 8.2 步骤与判据

1. **density-regression**：在仓库外用 `git worktree` 检出 `98d1d52`（依赖可链接同一份 `node_modules`），两边各跑 `npm run export:structure-centerlines -- --case reference --kb 0.002 --out <目录>` 与 `--case all-k --kb 0.002`。`structure.json` 去掉整个 `source` 后，两边逐字节相同。
2. **FT-3-1c 回归**：重跑现有的 `cli`、`service`、`compare` 三步（`density` 模式，判据不变）。
3. **yarn-length**：SOP（2.3 mm/针）经 HTTP 建任务：`sizing=yarnLength`、`wpc=22.6`、`cpc=44.5`、`source=processCard`、`pxPerMm=400`，轮询到完成，取回 16 个资产，从保留目录取完整输出。判据：成功；所有主纱残差在 ±1% 内；运行次数 ≤ 4；最终 `stopCondition` 为空，rhoSeg、rhoOwn ≥ 0.90，最大段应变 ≤ 0.08。记录每次运行的 `scale`、尺寸、`stopCondition`、质量、残差范围、系数范围、耗时，以及各阶段用时、峰值内存、实际设备。**对照**：推出的 `wpc`、`cpc` 与原型（20.44 / 40.25）相差超过 3% 时停下回报（不算失败，但先不往下做）。
4. **yarn-length-replay**：用第 3 步 `structure.json` 记录的推出 `wpc`、`cpc`（`yarnLengthDerived`）与最终系数映射，直接调用 `buildStructureGeometry`（同样的纱线参数与 `kb`）再算一次，所有纱线点坐标与第 3 步逐位相同。
5. **yarn-length-long**：主纱改为 2.6 mm/针，其余同第 3 步。判据同第 3 步；对照值为 16.34 / 32.17，相差超过 3% 时停下回报。
6. **yarn-length-short**：主纱改为 2.0 mm/针。判据：任务失败，错误码 `YARN_LENGTH_TOO_SHORT`；`details` 字段齐全；没有启动 Blender；任务目录已删除。
7. **yarn-length-2.1**（只记录，不作门槛）：主纱 2.1 mm/针，照实记录结果（成功或错误码、每次运行的数据）。

全部 `yarnLength` 运行（第 3、5、6、7 步）中，每次几何运行的 `stopCondition` 汇总成一张表（第几步、第几次、`scale`、`stopCondition`），写进提交信息。

### 8.3 归档（提交进 `docs/archive/ft3-1d-yarn-length-size-2026-12-08/`，合计 ≤ 8 MB）

- `summary.json`：§8.2 每一步的命令、起止时间、退出码、判定与数值（含每次几何运行的记录、`stopCondition` 汇总表、对照差值、回归比较的结论）。
- 第 3、5 步的正反两面预览：各一张缩到 800 × 600 的全图（共 4 张，每张 ≤ 1.5 MB）。
- 原分辨率的中央 800 × 600 裁切（看线圈大小与孔）只放本机归档 `archives\ft3-blender-page-2026-12-05\FT-3-1d\`，并在提交信息里写出路径，供用户在本机看。
- 不提交贴图、EXR、日志原文、结构 JSON。

## 9. 改动范围

- 允许改：`src/fabricGeometry/relaxGeometry.js`、`src/fabricGeometry/stableStep.js`、`src/fabricGeometry/geometryChecks.js`、`src/fabricGeometry/index.js`、`src/fabricGeometry/structureInput.js`（只加一个来源值）、`src/domain/fabricBakeInput.js`、`src/actions/projectPackage.js`（只改 `validateFabricTextureBake`）、`tools/local-service/service.mjs`、`tools/local-service/structure-export.mjs`、`tools/local-service/process.mjs`（只加 `FT3_GEOMETRY_RUN` 的解析，写法同第 37 行 `BL0_FACE_COMPLETE`）、`tools/local-service/projects.mjs`（只在 §7 第 6 条需要时）、`scripts/verify-fabric-bake-service.mjs`、`scripts/fixtures/fabric-bake-service/process.mjs`（只加新模式）、`package.json`（加一行 `validate:fabric-yarn-length-size`）、`docs/FT3_1D_YARN_LENGTH_SIZE_TASK.md`、`docs/NEXT_TASK.md`（末尾一行）。
- 允许新增：`src/fabricGeometry/lengthSizing.js`、`scripts/validate-fabric-yarn-length-size.mjs`、`scripts/fixtures/fabric-yarn-length-size/**`、`docs/archive/ft3-1d-yarn-length-size-2026-12-08/**`。
- 不改：页面代码（`src/views/**`、`src/index.js` 等）、`scripts/export-structure-centerlines.mjs`、`scripts/lib/*`、`tools/blender/**`、`public/`、`vite.config.js`、两个 `.bat`、任何现有检查脚本（`validate-*.mjs`）的断言。真需要改别处才能完成时，停下回报（§10）。

## 10. 停止条件与中断

1. HEAD 或附件哈希不符。
2. 某条现有检查要改期望值才能通过；§7 第 1 条或第 6 条第一项有任何不同；§7 第 9 条构建产物有任何字节不同；§8.2 第 1 步有任何不同。
3. §8.2 第 2 步超出 FT-3-1c 的口径；第 3、5 步不成功或对照相差超过 3%；第 4 步不逐位相同；第 6 步不是 `YARN_LENGTH_TOO_SHORT`；出现 GPU 退回 CPU。停下回报，不放宽、不重跑（确定性失败不重试）。
4. 需要改 §9 范围以外的文件。
5. **中断**：同 FT-3-1c §10 第 5 条。
6. 以上之外的问题按最接近本文件意图的方式处理，在 §12 逐条列出“偏离任务书”。

## 11. 停下点

一个 `feat` 提交推送 `main`（含本文件 §12、归档、`NEXT_TASK.md` 末尾一行：“FT-3-1d：出图尺寸由纱长推出、逐纱长度约束，见 FT3_1D_YARN_LENGTH_SIZE_TASK。”）；不更新 ui-preview；停下等架构师审查，并请用户看 2.3 与 2.6 的面料预览；不开始 FT-3-2b。提交信息写：validate 项数与结果、build 与构建不变性、density 回归与 FT-3-1c compare 结论、第 3 / 5 步推出的横密 / 路密与运行次数和残差范围、对照差值、replay 结论、第 6 步错误码、第 7 步结果、`stopCondition` 汇总表、几何阶段总耗时、本机裁切图路径、偏离之处。

## 12. 执行记录（Codex 填写；架构师审查意见原文追加在此）

先列出本任务新增或改变含义的错误 `code` 与 HTTP 状态（任务失败的码注明“任务错误”），再写执行记录。

### 12.1 2026-12-08 构建不变性停止回报

**本次没有新增或改变任何 HTTP 错误码、状态或任务错误。** 只提交任务书、停止证据和交接记录。§5.2 的校验草稿使用现有的 `TypeError`，已外部归档，未进入提交。

**停止依据为 §10 第 2 条。** §5.2 要求项目包在读写时拒绝非法的 `cell.sizing` 和 `cell.derived`。仅加入这项校验后，§7 第 9 条规定的生产构建比较已出现字节差异。两次构建本身均成功。未绕过正式版校验，未放宽比较标准，未重跑。

#### 接收与复现范围

- 接手时 `main` 与本地 `origin/main` 均为 `98d1d52b675378d49b6fdaafa9ca6045576ce783`，已跟踪文件无改动。未跟踪的 `PBR/` 保持原状。
- 附件原件共 233 行，SHA-256 为 `20621ca9067712386bacdbf8d639da28193a6783a5147273c92b2e96660785f7`，接收和归档后均与用户给定值一致。本文件保留“## 原文”行之后的原文，原文部分 SHA-256 为 `03c707a7976ec726af206587eab043f303bf01703cc65b6e1bf8f2f8921c2815`。
- 因项目打开、保存共用校验器，先用最小改动验证 §5.2 和 §7 第 9 条能否同时满足。基线为独立工作树 `C:/Users/liuchen/.codex/worktrees/ft3-1d-baseline/KnitScape`，与主工作区共用依赖。Node v20.17.0、npm 10.8.2、Vite 4.4.7。候选构建相对起点仅改动 `src/actions/projectPackage.js` 的 `validateFabricTextureBake`，新增三行。未改页面或构建配置。

#### 实际运行与判定

| 顺序 | 本轮运行 | 退出码 | 结果 |
| --- | --- | ---: | --- |
| 1 | 基线 `npm run build -- --outDir <归档>/baseline/dist` | 0 | 18 个文件，编辑器脚本含现有项目包校验 |
| 2 | 基线 `node <归档>/check-cell.mjs before` | 1 | 按新要求 4/20，通过两种合法输入，另 8 种非法输入在两个入口均被接受 |
| 3 | 三行草稿 `node <归档>/check-cell.mjs after` | 0 | 20/20，合法数据保持可读写，16 个非法用例均抛出既有的元数据 TypeError |
| 4 | 草稿 `npm run build -- --outDir <归档>/candidate/dist` | 0 | 18 个文件 |
| 5 | `node <归档>/compare.mjs` | 1 | 15 个文件路径和字节均相同，3 个文件不同，触发停止 |

上述 20 项是归档中的定向检查，每种输入分别通过 `assertProjectCompatibility` 和 `prepareProjectForSave` 调用校验器。覆盖旧格式、有效推出值、非法模式、缺失或非普通对象的推出值及非有限、非正或非数字的密度。没有运行完整项目包往返或全量验证。

| 基线文件 | 草稿文件 | 字节数变化 | 差异 |
| --- | --- | ---: | --- |
| `assets/editor-eb749f2f.js` | `assets/editor-8cdb2064.js` | 376076 → 376237 | 新校验进入正式包，压缩后的部分局部标识符也发生变化 |
| `assets/index-135bbd40.js` | `assets/index-8bf9eed9.js` | 219672 → 219672 | 仅编辑器脚本引用变化 |
| `index.html` | `index.html` | 375 → 375 | 仅编辑器脚本引用变化 |

`src/index.js` 加载 `src/views/view.js`。保存对话框经 `createProjectPackage`、`prepareProjectForSave` 调用校验，打开项目经 `readProjectPackage`、`assertProjectCompatibility` 调用同一校验。生产包可直接定位新增的 `Object.hasOwn(e.cell,"sizing")` 检查。另两项仅替换对编辑器脚本的引用后即可逐字节匹配，此项只说明差异来源，未用于放宽判定。

#### 交接与待裁定事项

建议保留 §5.2 的读写校验，并将 §7 第 9 条的对照基线改为“起点仅叠加经审查的 §5.2 校验补丁”。完整实现须与该对照构建逐文件逐字节一致，另保留起点到对照的三处差异记录。请架构师裁定后再继续。

[比较与运行摘要](archive/ft3-1d-yarn-length-size-2026-12-08/summary.json) 含时间、命令、退出码和文件哈希。原件、`section-5.2.patch`、定向用例及明细、构建日志、两份产物和比较脚本均在 `C:/Users/liuchen/Documents/KnitScape/archives/ft3-blender-page-2026-12-05/FT-3-1d/`。仅撤去本次三行草稿，已核对源码与起点 Git blob 一致。

偏离任务书仅为提前验证构建限制，触发停止后按 AGENTS.md §8 提交文档回报，未作功能提交。无中断或续跑。未实施其余功能，未运行全量 `npm run validate` 或 §8 实机步骤，无 Blender 预览，未更新 ui-preview，未进入 FT-3-2b。
