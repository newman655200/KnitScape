# FT-1 任务书：按三角 / 排针 / 每路纱线生成三维模板几何并松弛

- 起草：架构师（Claude），2026-12-01；依据仓库 `main @ 04df268`；设计依据项目《FT 面料纹理按组织计算设计稿》（路线 C，§4、§5、§8 原型结果）。
- 状态：**授权 FT-1**（一个 `feat` 提交），完成后停下等架构师看图审查。不改界面，不更新 ui-preview。
- 用户决定（2026-12-01）：走路线 C（模板几何 + 给定尺寸）；第一版单面、K / T / M、每路最多 2 根纱；添纱氨纶画出来；SOP 尺寸先用工艺卡推导值（横密 22.6 纵行 / cm、路密 44.5 路 / cm，都不是实测）。
- 仓库位置：`docs/FT1_STRUCTURE_GEOMETRY_TASK.md`（由 Codex 原样放入）；架构师后续意见原文追加到 §9。

## 0. 一句话目标

新增一个纯计算模块：读入三角、排针、每路纱线，按给定的单元尺寸为每根纱线生成三维中心线（成圈、持有线圈、集圈弧、浮线、添纱），再做几何松弛消除穿透，输出中心线、检查结果和看图用的高度场图。贴图链（FT-2）和界面（FT-3）不在本步。

**这是几何构造，不是力学预测**：形状来自模板加松弛，尺寸来自输入；结果和元数据里都要写明。

**整齐原则（用户 2026-12-01：“机器织出来是很整齐的”）**：组织相同的地方几何必须完全相同。结构上等价的线圈（由组织的平移对称性联系起来）在输出里逐点相同，只差一个平移；松弛不得把它们推得各不相同。集圈附近的线圈会变形，但变形本身要按组织循环整齐地重复。

## 1. 输入

### 1.1 组织

- 来源：项目数据中的 `singleJerseyCamProgram`、`needleArrangement`。单元 m = 排针循环长度，n = 三角路数（`tracks[0].length`）。动作一律由 `resolveSingleJerseyOperations(cam, arrangement, m, n)` 得到，拓扑一律由 `compileKnitGraph({ operations, m, n })` 得到（ARCHITECTURE：组织拓扑只在 `compileKnitGraph` 中解释）。只导入，不修改这两个函数。
- 每路纱线：`camProgram.feeds[f].yarns`。只有 1 根纱：主纱。2 根纱：**第 1 根为主纱、第 2 根为添纱，添纱放在工艺反面一侧**（当前 `placement` 只有 `"parallel"`，这条是本任务的假设，写进元数据）。3 根及以上、或某路没有纱线：报错 `UNSUPPORTED_FEED_YARNS`，说明哪一路。
- K / T / M 都支持。某针在整个循环里没有 K：报错 `NEEDLE_WITHOUT_KNIT`（compileKnitGraph 对这种针不产生穿套引用）。

### 1.2 尺寸

- 横密 wpc（纵行 / cm）、路密 cpc（路 / cm），正有限数。横距 w = 10 / wpc mm，路距 c = 10 / cpc mm，单元 W = m·w、H = n·c，剪切 S = 0。
- 每个尺寸带来源标签（`measured` / `processCardDerived` / `machineEstimate` / `userEntered`）和说明文字，原样写进元数据。本步不实现机上估计公式。

### 1.3 纱线直径

- 每个纱线 id 一组参数：`tex`、`densityGPerCm3`、`phi0`（0 < phi0 ≤ 1），各带来源标签。直径 d = √(4·tex / (π·ρ·1000)) / √phi0（与 `createFabricFormParams` 的 d_e 同式，但允许 phi0 = 1）。
- SOP 用例取值（全部写明来源）：主纱 N6/W(6040) tex 8（INFERRED，质量比反推）、ρ 1.202415459（ASSUMPTION，ALGORITHM_DESIGN §10.4 的 SOP 参考值）、phi0 0.5（ASSUMPTION）→ d ≈ 0.130 mm；氨纶 20D tex 2.22（FACT：20D）、ρ 1.21（ASSUMPTION）、phi0 1（ASSUMPTION）→ d ≈ 0.048 mm。

### 1.4 工艺纱长（只用于报告）

每根纱用 `resolveYarnLengthInput(assignment).effectiveTargetLengthCmPer100Needles` 得到每针目标（cm / 100 针 ÷ 10 = mm / 针）；氨纶另报 `relaxedLengthCmPer100Needles / 10`。**不用来约束几何**（原型：强行对齐会皱成蛇形）。

## 2. 模板中心线

记号：针 i 的中心 x_c = (i + 0.5)·w；第 f 路沉降线 y0 = f·c；d、r 为该路主纱直径、半径，d_p、r_p 为该路添纱的（没有添纱时取 0）；a = 0.62·d；e = 0.45·c + 0.5·d；Δ = d + d_p。f_next(f, i) = 第 f 路之后该针下一个 K 所在的路（可以超出 n，表示下一个循环，几何上 y 照算）；y_H = f_next·c + e。z 正方向为工艺正面。

每根主纱沿针 0…m−1 依次取锚点，每针先放一个沉降点 (x_c − 0.5w, y0, −0.2a)，再按动作放：

| 动作 | 锚点（左到右） |
|---|---|
| K | (x_c − 0.17w, y0 + e, +a)，(x_c − 0.34w, y_H − 0.55e, −a)，(x_c − 0.18w, y_H + 0.15c, −a)，(x_c + 0.18w, y_H + 0.15c, −a)，(x_c + 0.34w, y_H − 0.55e, −a)，(x_c + 0.17w, y0 + e, +a) |
| T | z_t = −a − Δ·(k + 1)，k = 该集圈是持有线圈之后的第几个集圈（0 起）；(x_c − 0.30w, (y0 + y_H)/2, z_t)，(x_c − 0.18w, y_H + 0.10c, z_t)，(x_c + 0.18w, y_H + 0.10c, z_t)，(x_c + 0.30w, (y0 + y_H)/2, z_t) |
| M | (x_c, y0, −a − Δ) |

- 添纱：同一组锚点，z 全部减去 (r + r_p)。
- 曲线：过全部锚点的周期插值样条（建议向心 Catmull–Rom，与 `src/fabricTexture/centerline.js` 相同做法；原型用的是周期三次样条，形状允许不同），x 方向以 W 为周期（末点 + W 接回首点）。按弧长等距重采样为每针 48 个点。
- 上述常数是 FT-0 原型的取值（`claude/FT-0_架构师原型脚本.md`）。如果为通过 §5 检查必须改动，可以改，但在提交信息里逐项写出改了什么、为什么；不得改 §5 的阈值。

## 3. 几何松弛

点集：所有纱线的重采样点 x_k，纱线首尾周期相接（末点的下一点是首点 + W）。单元尺寸 W、H 固定不变。

- 段长项：E_s = k_s·Σ L0_j·((l_j − L0_j)/L0_j)²，L0 为模板重采样后的段长。
- 弯曲项：E_b = k_b·Σ |x_{k−1} − 2x_k + x_{k+1}|² / L0_k²。
- 重叠项：E_c = (k_c / 2)·Σ_{无序点对} max(0, r_a + r_b − |x_a − x_b|)²；点对包括 3 × 3 周期像；排除同一根纱、沿纱线材料距离 < 6·r（r 取该纱线所在路主纱半径）的点对（跨周期接缝按材料坐标算）。
- 参数：k_s = 1，k_b = 2e-4，k_c = 4。迭代 x ← x − clip(η·∇E, ±0.002 mm)，η = 2e-3（逐分量截断）。
- 停止：最小间距比 ρ_min = min |x_a − x_b| / (r_a + r_b)（同上排除规则）≥ 0.95 且连续 100 步总能量相对变化 < 1e-6，或达到 8,000 步。报告步数、耗时、每 500 步的 E、ρ_min、ρ < 0.95 的点对数、最大段长应变。
- **对称性**：先求组织的平移对称群：所有 (Δi, Δf)（0 ≤ Δi < m，0 ≤ Δf < n，不含 (0, 0)），使得对全部 f、i 有 ops[(f + Δf) mod n][(i + Δi) mod m] = ops[f][i]，且第 f 路与第 f + Δf 路的纱线 id、顺序及 `resolveYarnLengthInput` 的结果相同。SOP 应得到 (3, 2)、(2, 4)、(1, 6)（即每右移 3 针等价于上移 2 路；等价地左移 1 针、上移 2 路）。每一步更新后，把位置投影到对称子空间：对每个轨道，把各成员按对应平移变换到同一代表上取平均，再写回全部成员（纱线首尾、x 方向跨周期的点下标按材料坐标对应）。模板本身应已对称，(g) 检查。
- **弯曲刚度两档**：k_b = 2e-4（原型取值）和 k_b = 2e-3（更平滑；原型 3,000 步时 ρ_min 0.81、应变 5.5%，尚未收敛）都要跑，各自出图与报告；两档都满足 §5 (c) 时由架构师与用户看图选默认值；k_b = 2e-3 在 8,000 步内达不到 (c) 时只报告，不算失败。
- 近邻查找用网格分桶（参照 `periodicContact.js` 的做法），不要 O(N²) 全对。
- 结果必须确定：同一输入两次运行输出逐字节相同。

## 4. 输出

- 模块：新建 `src/fabricGeometry/`（例如 `structureInput.js`、`templateCenterlines.js`、`relaxGeometry.js`、`geometryChecks.js`），纯函数，不依赖 DOM、Worker、Vite 专有功能，可在 Node 直接导入。公开入口建议 `buildStructureGeometry({ project | camProgram + needleArrangement, size, yarnParameters, options })` → `{ cell: { W, H, S, m, n }, yarns: [{ id, feed, role, diameterMm, points }], checks, report, metadata }`。
- 命令行：`scripts/run-fabric-geometry-review.mjs`（命令 `review:fabric-geometry`），读仓库 `public/current-SOP.knitscape`（用仓库现有的读包方式）或 project.json，参数可指定尺寸与纱线参数文件；输出到指定目录：`summary.json`（不放全部点坐标，只放每根纱长度、检查结果、报告）、`centerlines.json`（全部点坐标）、看图 PNG。
- 看图 PNG：只用于审查（不是产品贴图）。每像素取各纱管（球的并近似）最高面，按纱线着色（主纱一种颜色、添纱一种颜色），简单光照；工艺正面（从 +z 看）与工艺反面（从 −z 看、左右镜像）各一张，单元平铺 2 × 2，200 px / mm。PNG 编码可直接用 `src/fabricTexture/png.js` 的 `encodePng`（只导入，不修改）。看图渲染代码放 `scripts/lib/`。
- 审查产物提交到 `docs/archive/ft1-structure-geometry-2026-12-01/`：SOP 参考尺寸（22.6 / 44.5）与宽松尺寸（横距 0.794 mm、路距 0.45 mm，即 wpc 12.594、cpc 22.222）两组，每组 `summary.json` + 模板与松弛后正反面 4 张 PNG；两档 k_b 各一套（共 8 张）；另加一个全成圈单纱 1 × 1 用例（排针 [1]、三角 [["K"]]，wpc 13.23、cpc 20.01，主纱 tex 20、ρ 1.31、phi0 0.5，与 T1 默认参数一致）的 summary 与 2 张松弛后 PNG。`centerlines.json` 不提交。总体积不超过 12 MB。

## 5. 检查（新增 `validate:fabric-geometry`，validate 53 → 54）

纯 Node。SOP 一项若超过约 2 分钟，可以改为只在 SOP 参考尺寸上跑松弛、其余用小用例，但 (c)(d) 必须在 SOP 参考尺寸上跑。

- (a) 输入：SOP 得到 m = 4、n = 8、24 个 K、8 个 T、16 根纱（8 主 + 8 添纱）；三根纱的路、没有纱的路、整循环无 K 的针分别报指定错误码；含 M 的小用例能生成几何。
- (b) 模板意图（松弛前）：对每个成圈线圈 L 与它 `passesThrough` 中的每一项 h（持有线圈或集圈弧），在 XY 投影上找 L 的线圈腿与 h 的头部的交叉点（含周期像），要求每对至少 2 个交叉点，且每个交叉点上 L 的 z 大于 h 的 z（新线圈腿在工艺正面一侧）。另外每个添纱点在其主纱最近点的工艺反面一侧（z 更小）。
- (c) 松弛后（SOP 参考尺寸）：ρ_min ≥ 0.90；最大段长应变 ≤ 0.03；(b) 的全部交叉关系仍成立；添纱在反面一侧的点占比 ≥ 0.90；**交叉不变量**：对每一对不同纱线（主纱与其同路添纱这一对除外），XY 投影上全部交叉点的带号和 Σ sign((t_A × t_B)·ẑ)·sign(z_A − z_B)（A 取单元内、B 取 3 × 3 周期像）松弛前后相等。
- (d) 确定性：SOP 参考尺寸跑两次，`summary.json` 与 `centerlines.json` 逐字节相同。
- (e) 宽松尺寸与全成圈 1 × 1 用例同样满足 (b)(c)。
- (f) 周期性：每根纱末点 + W 与首点的距离 ≤ 1e-9 mm（重采样后）；单元内全部点的 x、y 都在 [0, W)、[0, H) 之外的部分按周期折回后，看图 PNG 左右、上下边缘无接缝（拼两份后边界两侧像素的高度差不超过内部相邻像素差的最大值）。

- (g) 整齐：SOP 求得的对称群如上；模板与松弛后，每个对称元素下纱线逐点对应的位置差 ≤ 1e-9 mm；全成圈 1 × 1 用例的线圈左右镜像对称（以针中心为轴，x 镜像、材料方向反转后逐点差 ≤ 1e-6 mm）。
- (h) 平滑度报告（不判通过）：每根主纱的离散曲率（相邻段夹角 / 平均段长）最大值与 99 分位，模板与松弛后、两档 k_b 分别报告。

**纱长报告（不判通过）**：每根纱的几何长度 / m（mm / 针），与 §1.4 的工艺值并列，给出比值。原型参考：SOP 参考尺寸下主纱约 1.5～1.7 mm / 针，工艺 2.3。

## 6. 范围

**允许新增或修改**：`src/fabricGeometry/`（新目录）、`scripts/run-fabric-geometry-review.mjs`、`scripts/validate-fabric-geometry.mjs`、`scripts/lib/` 下新增的看图模块、`package.json` 的 `scripts`（只加 `review:fabric-geometry` 与 `validate:fabric-geometry` 两行，以及 validate 总入口加这一项）、`docs/archive/ft1-structure-geometry-2026-12-01/`、本任务书、`docs/ARCHITECTURE.md`（新增一小节：fabricGeometry 的职责、输入输出、“模板 + 松弛，不是力学平衡”、与 fabricForm / fabricTexture 的边界）、`docs/NEXT_TASK.md`（追加一行）。

**另外**：把下面这段原样追加到 `docs/SA_SECTION_FIRST_ORDER_TASK.md` §8 末尾（先空一行），与本步同一提交：

> 架构师审查（2026-12-01，SA-1 @ 04df268）：通过。8 个文件只新增，src 无改动；云端复跑 summary 除时间、基线、环境外逐字节相同；架构师原型独立复算三个 Hossain 工况 × avg / in / out，共同网格点 Δb 逐位一致（k_s = 1e-3：−0.142544 / −0.137560 / −0.138469）。结论：一阶有效范围内截面形状自由度最多使斜率再陡约 0.14（占 −0.39 → −1 差距的 23%），截面模型阶段 B 暂不立项，待 D0 实测后再定。

**禁止**：改 `src/fabricForm/`、`src/fabricTexture/`、`src/domain/`、`src/views/`、`src/components/`、`styles.css` 和其他已有文件（除上面列出的）；新增依赖；运行 `golden:fabric-form-solve`；更新 ui-preview。

## 7. 执行步骤

1. 核对 HEAD 为 `04df268`、已跟踪文件无改动。附件存 `archives\ft1-structure-geometry-2026-12-01\FT-1\`（不放进仓库工作区），核对 SHA-256 与用户转达的值，不一致就停下，回报第一处不同的行号。
2. 把本文件原样放到 `docs/FT1_STRUCTURE_GEOMETRY_TASK.md`。
3. 按 §1～§5 实现与检查，生成 §4 的审查产物；全量 `npm run validate`（54 项，含 golden-eval）和 `npm run build` 通过。
4. 一个 `feat(fabric-geometry): FT-1 …` 提交推送 `main`，停下。提交信息写：validate / build 结果；(a)～(h) 每项结果；求得的对称群；SOP 两组尺寸的松弛步数、耗时、ρ_min、最大应变、添纱反面占比、交叉不变量对数；纱长报告表；改动过的模板常数（没有写“无”）；偏离任务书之处；发现的问题。

## 8. 停止条件

1. 附件哈希不一致，或 HEAD 不符。
2. SOP 参考尺寸下 (b) 模板意图检查不通过，且不改 §2 常数就无法通过、改了常数仍不通过：停下，报告失败的线圈与交叉点。
3. (c) 的交叉不变量在松弛后改变：先把步长上限减半重试一次（写进回报）；仍改变则停下，报告哪几对纱线、变化量。
4. 必须改 §6 禁止的文件才能继续。
5. 执行者自己的实现错误不必停下，修复后继续，并在提交信息里写明。

## 9. 执行记录（Codex 填写；架构师后续意见原文追加在此）

### FT-1（2026-12-01）：触发 §8.3，停止等待裁定

起始 main 为 04df26877b44cea3ee4b902f8364ab880e5b9e52，已跟踪文件无改动；附件 116 行、SHA-256 94917f7e0c8a0e93ee346e247e46192cdbb95dcbd03edb4e2e43742e62a43026，与用户值一致。原件存于 C:/Users/liuchen/Documents/KnitScape/archives/ft1-structure-geometry-2026-12-01/FT-1/。

已实际实现并运行输入、模板、松弛、几何检查及审查图草稿。参考/宽松 SOP 模板各 32/32 穿套对通过，全 K 1×1 模板 1/1 通过，模板常数无改动。SOP 参考尺寸 k_b=2e-4，步长上限 0.002 mm 跑 8000 步后，112 对中 8 对交叉不变量改变；按 §8.3 从相同模板以 0.001 mm 重试 8000 步，相同 8 对仍改变，已停止。两次计算与检查合计 50.0393796 秒。减半重试 ρ_min=0.978909855867109、最大应变=0.011107193506326272、添纱反面占比=100%，不能据此判为通过；材料腿/头穿套关系另有 24/32 对失败。

独立相交算法对全部 112 对复算一致，微扰、5×5 周期像与材料切点变换后 8 对变化仍一致；独立点对穷举、能量及梯度检查未发现实现差异。具体纱线对、变化量、审查图与 (a)–(h) 状态见 [停止回报](archive/ft1-structure-geometry-2026-12-01/STOP_REPORT.md)。

按 AGENTS.md §8 的停止流程，草稿和完整坐标归档到上述目录的 implementation-draft/ 与 reference-kb-0.0002/；本轮只提交文档和已有诊断证据，不交付未验收功能。未运行高 k_b、宽松完整松弛、全量 validate 或 build，未增加第 54 项 validator；不把局部自检当作全量验收。未改已有 src、依赖和界面，未更新 ui-preview。SA-1 架构师审查原文已按 §6 追加。推送停止回报后等待架构师裁定，不自动开始后续任务。
