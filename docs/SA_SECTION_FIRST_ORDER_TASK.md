# SA 任务书：截面模型阶段 A——冻结中心线的一阶估计

- 起草：架构师（Claude），2026-11-30；依据仓库 `main @ 058c12e`；设计依据项目 `截面模型设计稿`（§1.3、§3.2–§3.4、§4、§6 阶段 A）。
- 执行：Codex。授权：用户 2026-11-28 决定“阶段 A 在 M1 之后由 Codex 做”，2026-11-30 同意排在 W2 之后。
- 状态：**授权 SA-1**（一个 `study` 提交），完成后停下等架构师审查。
- 仓库位置：`docs/SA_SECTION_FIRST_ORDER_TASK.md`（SA-1 时由 Codex 原样放入）。本文件是架构师意见的唯一版本，后续裁定原文追加到 §8。

## 0. 一句话目标

只读 7 组 K×1 平衡解，在中心线不动、接触力不变的前提下，估计椭圆截面（S2）的形状自由度会让 Hossain 范围的横密斜率变陡（效应 1）还是变平（效应 2），在什么 k_s 范围内，幅度多大。

**这是诊断，不是标定。** 不跑求解，不改 `src/`，结果不得用来选择、推荐或调整 k_s、K 或其他参数。

## 1. 背景（只读）

- T1 在 l ≤ 3.0 mm 时相邻纵行“卡紧”，纵行间接触法向几乎纯 x（截面宽度轴），W 由纱线横向有效宽度决定，斜率 −0.39（设计稿 §1.3）。
- S2 给截面加面积 u 和长短轴比 β 两个自由度。效应 1：纵行间挤压使纱线变窄变高，W 下降更多，斜率变陡；效应 2：串套处沿厚度轴挤压使纱线变宽，撑开纵行，斜率变平（设计稿 §4）。
- 冻结中心线时，中心线的力平衡不变，所以每处接触传递的力仍是 T1 平衡解里的值。本任务把它们当作作用在截面外廓上的定值载荷（一阶近似；真实平衡会重新调整，结论只能定性）。

## 2. 研究问题与判读规则（运行前登记）

### 2.1 登记说明

架构师在起草前用独立原型（Node，直接调用仓库内核）按本任务 §3 的口径算过一遍，参考值见 §4.3。**下列阈值是看过原型之后定的**，理由写在各条后面；原型显示判读在有效范围上限 0.2 与 0.3 之间翻转，所以 §2.4 的敏感性两档是必报项，审查时三档一起读。Codex 运行后不得改阈值、工况、k_s 网格和口径。

### 2.2 一阶有效范围

某个 k_s 点在三个 Hossain 工况、三种切向变体（§3.3）下**全部**满足以下条件时，才算“一阶有效”：

- 所有节点 |β| ≤ 0.3 且 |u| ≤ 0.3（单个半轴变化约 ±16% 以内）；
- 纵行宽度修正 m·|δ̄_x| / W ≤ 0.05；
- 没有节点触到 u 下界或 β 搜索边界。

不满足的点标“超出一阶范围”，只描述，不参与判读。

### 2.3 判读

- 每个有效 k_s 点：Δb（§3.6）在三种切向变体下都 ≤ −0.10 → “效应 1”；都 ≥ +0.10 → “效应 2”；否则 → “不显著”。0.10 约为 T1 斜率 |−0.39| 的四分之一，是与“−0.39 对 −1 / −2.05”这一差距相关的最小量。
- 总判读（四选一）：
  - **效应 1 占主导**：至少一个有效点为“效应 1”，没有“效应 2”；
  - **效应 2 占主导**：与上相反；
  - **方向随 k_s 改变**：两者都出现；
  - **一阶范围内不显著**：两者都没有。
- 同时报告：有效范围内 Δb 的最小值与最大值及其 k_s，被判为“效应 1 / 效应 2”的 k_s 区间，以及 max|Δb| 占两段差距的比例：|Δb| / 0.61（−0.39 → −1，充分放松估计）和 |Δb| / 1.66（−0.39 → −2.05，干放松实测）。

### 2.4 敏感性（必报，不改变 §2.3 的总判读）

1. 有效范围上限改为 0.2 和 0.5（|β|、|u| 同时改，其余条件不变）时的总判读。
2. 载荷只取 contact、不含 barrier 时的总判读。
3. 三种切向变体各自单独判读的结果。

## 3. 方法（口径固定）

### 3.1 输入

`docs/archive/t1-slope-closeout-2026-11-23/` 中 7 个文件：`step3-hossain-2.77-after.json`、`step3-hossain-2.84-after.json`、`step3-hossain-2.9-after.json`（判读用）；`step4-case-2.6-N48.json`、`step4-case-3-N48.json`、`step4-case-3.5-N48.json`、`step4-case-4-N48.json`（只描述）。`cell` 与 `params` 原样使用，`quadratureOrder = 12`。

### 3.2 接触段对与节点载荷

- 只用以下导出函数：`periodicContact.js` 的 `evaluatePeriodicContact`、`diagnosePeriodicContact`；`yarnContact.js` 的 `integrateSegmentContact`、`integrateSegmentBarrier`、`segmentDistance`；`periodicCell.js` 的 `edgeEndpoints`、`actualEdgeVector`；`fabricFormTopology.js` 的 `isLocalMaterialPair`。不导入 `constrainedOptimizer.js`、`solveFabricCell.js` 和 `ml-matrix`。
- 段对枚举与内核同规则：周期像 |p| ≤ pMax、|q| ≤ qMax（取 `evaluatePeriodicContact` 返回的 `imageBounds`）；origin 下标 ≤ target 下标，相同时只取 q > 0 或 (q = 0 且 p > 0)；排除 `isLocalMaterialPair(topology, A, B, p, q, 2·d_e)`；`segmentDistance` < d_e 为激活。分组按 `diagnosePeriodicContact` 的 `grouping` 公式（waleSpacing / courseSpacing / diagonal / sameLoop）。
- 每对的四个端点梯度 g_k = contact.gradient[k] + barrier.gradient[k]；作用在端点节点上的力 F = −g_k（origin 的 from、to，target 的 from、to）。每对另记：最近点参数 s、t，中心距 r，单位法向 n（从 origin 最近点指向 target 最近点），对力 F_pair = |g_0 + g_1|（同 `diagnosePeriodicContact` 的 forceDefinition）。
- **核对（不通过即停止条件 #2）**：激活对数等于 `evaluatePeriodicContact(...).activePairs`；各组对数等于 `diagnosePeriodicContact(...).groups[*].activePairs`；全部 g_k 按节点累加后与 `evaluatePeriodicContact(...).gradient` 的位置部分逐项比较，max|差| / max|梯度| ≤ 1e-10。

### 3.3 节点截面框架

- 节点 i 的切向 t：`avg` = 入边、出边单位向量（`actualEdgeVector`）之和再归一化；变体 `in` = 入边单位向量；`out` = 出边单位向量。判读要求三种都算。
- 厚度轴 e_t = z − (z·t)t 归一化；宽度轴 e_w = t × e_t。报告 |z − (z·t)t| 的最小值。
- 节点分担长度 ℓ_i = （入边 restLength + 出边 restLength）/ 2。

### 3.4 节点截面响应

常数：A0 = π·d_e²/4，A_s = φ0·A0，c_n = 2/π，φ_max = π/(2√3)，u_min = ln(φ0/φ_max)。

- 面积项 e_A(u) = c_n·K·E_f·A_s·[(φ² − φ0²)/2 + φ0³·(1/φ − 1/φ0)]，φ = φ0·e^(−u)。
- 形状项 e_β(β) = ½·k_s·E_f·A_s·β²；k_s = ∞ 时 β ≡ 0（S1 极限）。
- 半轴 a = √(A0·e^u/π)·e^(−β/2)（厚度），b = √(A0·e^u/π)·e^(β/2)（宽度）；支撑函数 h(n) = √(a²(n·e_t)² + b²(n·e_w)²)。
- 节点 i 上每个载荷 F：F⊥ = F − (F·t)t，w = |F⊥|，n_c = −F⊥ / w（指向接触对方）；w = 0 的载荷略去。
- 求 Π_i(u, β) = ℓ_i·[e_A(u) + e_β(β)] + Σ w·h(n_c) 的极小，约束 u ≥ u_min、|β| ≤ 6。Π 在 (u, β) 上是凸的，方法不限；收敛判据：自由分量的 |∂Π/∂u|、|∂Π/∂β| ≤ 1e-9·ℓ_i·E_f·A_s。没有载荷的节点 u = β = 0。
- 触到 u_min 或 |β| = 6 时记录（计数），不算不收敛。

### 3.5 纵行宽度修正

- 每对的 S2 所需中心距 d_req = h_A(n) + h_B(−n)，其中 h_A = (1 − s)·h_from(n) + s·h_to(n)（各端点节点用自己的框架和截面，按 h 值线性插值），h_B 同理用 t。δ = d_req − r。
- δ̄_x = Σ_waleSpacing F_pair·δ·|n_x| / Σ_waleSpacing F_pair；W_est = W + m·δ̄_x。没有 waleSpacing 对时 W_est = W。
- 另报告全部激活对 δ/d_e 的最小、中位、最大值（S1 极限下即“定值载荷图景与 T1 几何的差距”）。

### 3.6 斜率

- b_T1：三个 Hossain 工况 ln(10·m/W) 对 ln l 的等权最小二乘斜率。
- b_est(k_s)：同法用 W_est。Δb(k_s) = b_est(k_s) − b_est(∞)（与同变体的 S1 极限比，单独分离形状自由度的作用）。同时报告 b_est(∞) − b_T1。
- N48 的 2.6、3.0 两点斜率只描述；3.5、4.0 没有纵行间接触，只报告载荷分解与截面响应。

### 3.7 载荷分解

每个工况、每组：厚度轴份额 Σ w·(n_c·e_t)² / Σ w（`avg` 框架，按 (段对, 节点) 求和），以及组内 Σ w。

### 3.8 k_s 网格

k_s = 10^(−6 + k/4)，k = 0…32（33 个），另加 ∞。k_s 与面积项在 u = 0 处的刚度 c_n·K·3φ0²（K×1 时约 4.8×10⁻³）相当处只作参考，不作取值建议。

## 4. 范围、产出与参考值

### 4.1 允许修改或新增

- `scripts/run-fabric-form-section-stage-a.mjs`（命令 `study:fabric-form-section-a`，不以 `validate:` 开头），需要时可新增 `scripts/lib/` 模块；已有 lib 不改。
- `package.json` 的 `scripts` 只新增这一条。
- 新建 `docs/archive/section-stage-a-2026-11-30/`，只放 `stage-a-summary.json` 和 `REPORT.md`。
- `docs/NEXT_TASK.md` 追加一行；本任务书（含 §8）。

### 4.2 禁止

不改 `src/` 任何文件；不跑任何求解；不改其他归档、金标准和默认参数；不新增依赖；REPORT 不写 k_s 或其他参数的取值建议；不按结果改阈值、网格或口径。

### 4.3 架构师原型参考值（`avg` 框架、含 barrier；Codex 结果与之相差超过 Δb 0.005，或 δ̄_x 超过 2% 与 0.0002 mm 中较大者时在回报里逐项列出，不停止）

- hossain-2.84：激活 146 对（courseSpacing 109、waleSpacing 14、sameLoop 14、diagonal 9）；梯度核对差 9e-19（max|梯度| 5.6e-3）；barrier 对力的贡献为 0（contact-only 结果相同）。
- 厚度轴份额 courseSpacing 0.371 / 0.398 / 0.414，waleSpacing 0.008 / 0.006 / 0.005（l = 2.77 / 2.84 / 2.90）；|z − (z·t)t| 最小 0.797 / 0.813 / 0.825。
- b_T1 = −0.397；b_est(∞) = −0.377；δ̄_x(∞) = +0.0061 / +0.0058 / +0.0055 mm。
- k_s = 1e-3：Δb = −0.143（`in` −0.138、`out` −0.138），β 最小 −0.24 / −0.20 / −0.16；k_s = 10^(−3.5)：Δb ≈ −0.21，β 最小约 −0.56（超出一阶范围）；k_s = 1e-6：Δb ≈ +0.49，β 最小约 −2.7（超出）。
- 原型只算了半个数量级的网格：按 §2.3，上限 0.3 与 0.5 时总判读为“效应 1 占主导”（只有 k_s = 1e-3 一点），上限 0.2 时为“一阶范围内不显著”。

### 4.4 产出

- `stage-a-summary.json`：输入文件名与 SHA-256（只哈希输入，不做其他哈希）、运行环境、全部阈值、k_s 网格；每工况的核对结果、分组载荷分解、框架最小值；每工况 × 变体（avg / in / out，各含 total 与 contactOnly）× k_s 的 δ̄_x、W_est、β 最小 / 最大、u 最小、触界计数、δ/d_e 统计、有效标记；斜率、Δb、逐点分类、总判读与 §2.4 敏感性。不放坐标数组。
- `REPORT.md`：方法、核对、载荷分解、截面响应、斜率估计与判读、敏感性、局限七节；开头一张总表和不超过 10 行的综合说明，只陈述数据支持或不支持什么。局限至少写：定值载荷与冻结中心线、按 h 值插值、框架按节点取、只有 K×1、只有普通纬平针。

## 5. 执行步骤（SA-1，一个提交）

1. 核对：HEAD 应为 W2-1 的 `feat` 提交（父提交 `058c12e`）；如果 HEAD 仍是 `058c12e`（W2 未完成），停下回报。已跟踪文件无改动。附件存 `archives\sa-section-first-order-2026-11-30\SA-1\`（不放进仓库工作区），核对 SHA-256 与用户转达的值，不一致就停下，回报第一处不同的行号。
2. 把本文件原样放到 `docs/SA_SECTION_FIRST_ORDER_TASK.md`。
3. 写脚本，运行，生成 summary 与 REPORT，`docs/NEXT_TASK.md` 追加一行。
4. 全量 `npm run validate`（含 golden-eval，项数不变）和 `npm run build`；`golden:fabric-form-solve` 不跑（不改 `src/`）。
5. 一个 `study(fabric-form): SA-1 …` 提交，推送 `main`，停下。不更新 ui-preview。

## 6. 停止条件

1. 必须改 `src/` 或 §4.2 禁止的内容才能继续。
2. §3.2 的核对任何一项不通过。
3. 任一节点按 §3.4 的判据不收敛（触界不算）。
4. 附件哈希不一致，或 HEAD 不符合 §5 第 1 条。
5. validate 或 build 失败：记录，不修，停下。
6. 发现现有代码疑似缺陷：记录，不修，继续。

执行者自己的实现错误不必停下，修复后继续，并在提交信息里写明。

## 7. 回报格式（写进提交信息正文）

```text
study(fabric-form): SA-1 section stage A first-order estimate

状态：完成 / 停止（停止条件 #n）
基线：<父提交>
validate：xx/xx（含 golden-eval x/x），build：退出 0
golden:fabric-form-solve：未运行（不改 src）
核对：<7 个工况的激活对数 / 分组对数 / 梯度相对差>
关键数字：<b_T1、b_est(∞)；各变体 Δb 最小值及 k_s；有效范围边界 k_s>
总判读：<四选一及 k_s 区间；max|Δb| 及占两段差距的比例>
敏感性：<上限 0.2 / 0.5、contactOnly、三种切向各自的判读>
与原型参考值的差异：<逐项，没有写“无”>
偏离任务书：<没有写“无”>
发现未处理的问题：<没有写“无”>
本地归档：C:\Users\liuchen\Documents\KnitScape\archives\sa-section-first-order-2026-11-30\SA-1\
```

停止且没有可提交的代码时，把停止记录写进本文件 §8，单独提交推送。

## 8. 执行记录（Codex 填写；架构师后续裁定也原文追加在此）

### SA-1 执行记录（Codex，2026-12-01）

开工核对 main @ fc1e405fef0f821d650e5d932a48364a6158c51e（W2-1，父提交 058c12e），已跟踪文件无改动；附件 168 行，SHA-256 f316edf2077a38fae9d03a7343a7c43ffbce2dfc6f9a013e027edbec1e98b18f 与用户给定值一致，原件移至指定外部归档，本文先逐字节复制原文再追加记录。

已完成 study:fabric-form-section-a、两个新增 scripts/lib 模块及 docs/archive/section-stage-a-2026-11-30/ 的 stage-a-summary.json、REPORT.md。只读七份 K×1 平衡解，研究脚本未调用中心线平衡求解器。七工况激活对数依次为 170、146、126、156、84、34、22，分组均匹配，位置梯度逐项差为 0；全部 1428 条截面汇总收敛，最大归一化 KKT 残差 9.979940600484931e-10。节点响应解析/导数/边界自检 7/7 通过；独立斜率复算最大差 1.39e-14。

主判读“效应 1 占主导”：共同有效有限网格为 1e-3～100（21 点），效应 1 仅在 1e-3 这一个已采样点，效应 2 无。b_T1=-0.39727588110117334，avg 的 b_est(∞)=-0.3770707666826642；有效最小 Δb=-0.14254439310680117（avg，1e-3），最大 Δb=-0.0000021110756040498835（in，100）。max|Δb| 占固定差距 0.61/1.66 的比例为 23.3679%/8.5870%。

敏感性：幅值上限 0.2 时一阶范围内不显著；0.5 时效应 1 占主导，包含 10^(-3.25) 与 1e-3 两个采样点。contactOnly 与 total 完全一致（七工况 barrier 均为零）；三种切向单独判读均为效应 1 占主导。原型规定容差超差项为 0；0.5 档多出的采样点来自任务书规定的四分之一数量级网格，原型半数量级网格未采样此点。完整逐项差异见 REPORT 第 5 节。结果不用于选择、推荐或调整参数。

本轮实际运行全量 validate 53/53（golden-eval 7/7）及 build，均退出 0；golden:fabric-form-solve 未运行。未改 src、已有 lib、其他归档、金标准或默认参数；未新增依赖/validate 入口；未发现需记录的现有代码疑似缺陷，未触发停止条件。外部合成载荷自检脚本首次有 JavaScript 一元负号与幂运算括号语法错误，修正后 3000/3000 通过，研究模块和结论不受影响。

完整日志、节点自检与独立方法审查证据在 C:/Users/liuchen/Documents/KnitScape/archives/sa-section-first-order-2026-11-30/SA-1/；按 §7 回报以一个 study 提交推送 main 后停下等架构师审查，不更新 ui-preview。

> 架构师审查（2026-12-01，SA-1 @ 04df268）：通过。8 个文件只新增，src 无改动；云端复跑 summary 除时间、基线、环境外逐字节相同；架构师原型独立复算三个 Hossain 工况 × avg / in / out，共同网格点 Δb 逐位一致（k_s = 1e-3：−0.142544 / −0.137560 / −0.138469）。结论：一阶有效范围内截面形状自由度最多使斜率再陡约 0.14（占 −0.39 → −1 差距的 23%），截面模型阶段 B 暂不立项，待 D0 实测后再定。
