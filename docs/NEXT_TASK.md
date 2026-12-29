# KnitScape 下一任务：重新设计“纱线组织 → 面料形态”算法

阶段核对日期：2026-11-23（Asia/Shanghai）。本轮接手仓库 C:/Users/liuchen/Desktop/KnitScape，分支 main，接手工作区干净；本轮代码与文档修改尚未提交。历史接手状态不沿用为本轮状态。

## 已关闭的关口 — FACT

1. **工艺确认（2026-10-20）**：SOP-001 主纱 23 cm/100机针、氨纶 8 cm/100机针 均为拆纱放松实测；实际牵伸倍率 3.0（正常 2.8–3.2）；氨纶织造态参考 24 cm/100机针 = 8 × 3.0；张力 5/4 cN 只记录、不进几何；抽样 QC ±2%。见 [YARN_LENGTH_CONTRACT](YARN_LENGTH_CONTRACT.md) 顶部“SOP-001 生产确认补充”。
2. **纱长闭合**：指定 SOP 包 8 路双纱共 16 槽收敛；越界、清空、批量原子预检、结构 revision 均有回归保护。

## 2026-11-21 决定：三维代码全部移除

用户决定删除所有三维几何代码，重新讨论从纱线组织到最终面料样式的算法。已移除：

- SOP 三维样布（“三维样布”按钮、`swatch.html`、`sopInterlockSwatch` / `sopInterlockCurve` / `sopSwatchForm`、桌面模板 `sopSpatialHypothesis`、`sopTopologyAdapter`、`yarnGeometryAudit`）；
- PBR 2.5D 页里的 TEST_ONLY 人工 XYZ 三维实验（`yarnSpatial*`、`yarnTubeGeometry`、`yarnParallelTransport`、三维渲染器与相机）；
- 纱线松弛工作台（`yarnRelaxation*`、`yarnSpatialRelaxation`）；
- 对应的 29 个 validator 与只被它们使用的夹具/helper。

保留：二维纱线仿真、PBR 2.5D 平面贴图预览、纱长求解与全部相关 validator（移除时记录为 46/46，不充当本轮结果）。`public/current-SOP.knitscape` 作为样例数据保留。

旧实现可从 git 历史取回：`fc56f2b`（含条件 1 mm 统一、条件 2 整布 48×60 `SURFACE_CROSSING`=0 的未完成工作）。旧实现留下的经验：中心线弧长对 23/24 偏大约 +50~75%；courseStep 是显示常量，不由纱长驱动；整布构建约 22 分钟，不能作 app 预览。

## 当前任务

2026-11-23 后续收尾：默认网格已改为 **N48**，N32 仅作预览。N32 纵密误差 0.49–0.71%，与 Hossain 计数标准误 0.2–0.5% 同量级；memorySize 规则仍为 ≤32→60、≤64→180、其余→384，N48 取 180。四工况 N48 对归档 N128 的实际比较见 [N48 验收](archive/t1-slope-closeout-2026-11-23/STEP4_N48.md)。以下 N32 冷启动时间与旧运行记录为当时设置，不能当作当前 N48 性能。

同轮已补充停滞乘子更新保护、检查点显式 memorySize 一致性校验，以及只读接触诊断；三个 Hossain N64 工况诊断前后密度相对差均为 0，见 [方向诊断](archive/t1-slope-closeout-2026-11-23/STEP3_DIAGNOSTICS.md)。接触采用软势能，没有接触约束乘子；不把段长等式乘子解释为接触乘子，未调整物性或模型。

Hossain 趋势口径已更正：l 增加 4.69% 时，实测横密 −9.0%、kw −4.7%；纵密 −8.4%、kc −4.1%。横密偏差增量 8.4 个百分点不能由给定计数噪声解释；纵密偏差不单调，暂不作为可靠趋势信号。统计来源和适用状态见 [计数分辨率与趋势显著性](archive/t1-convergence-2026-11-23/REFERENCE_DATA_HOSSAIN2025.md#计数分辨率与趋势显著性)。本轮未据此修改模型。

2026-11-23：本轮 T1 收敛修复与实测对照已完成，停止于 T1。已复现并修复内层截断时过早更新 AL/丢弃曲率历史，以及舍入窗口内按最大梯度分量拒绝有效步的问题；复用既有平滑延拓和 L-BFGS 设置，未改变物理模型、材料假设、收敛容差或 B 类区间。

2.6 / 3.0 / 3.5 / 4.0 mm 的 N64、N128 均已收敛，全部终态经最终代码与 Q24 复核。本轮指定的 N64→N128 双方向密度变化均 ≤0.5%（最大横密 0.0907%、纵密 0.1077%）。N32 相对 N128 的纵密误差依次为 +0.5221%、+0.5465%、+0.4891%、+0.7084%，不能把细网格通过等同于 N32 全域达到 0.5%。

tex=19.78、l=2.77 / 2.84 / 2.90 mm 的 Hossain 正常样对应工况均以 N128 收敛，并完成逐点横密、纵密、kw、kc、GSM 偏差比较。数据由用户提供，未调参；干放松实测与无摩擦平衡分开解释，给纱设定长度的放松后复测仍未知。

本轮 npm run validate（47/47）与 npm run build 均通过。默认 3 mm/N32 单次冷启动 24.56 s；N128 延拓仍需 240.75–974.87 s，不宣称性能普遍达标。简要结果见 [T1_RESULT](T1_RESULT.md)，原始输入、终态、失败/中止记录及验证日志位于 C:/Users/liuchen/Documents/KnitScape/archives/t1-convergence-2026-11-23。

- [ALGORITHM_DESIGN](ALGORITHM_DESIGN.md)：上位定义、模型边界、数据来源与公开参考；第 10 节汇总本轮 T1 的实际结果、限制与停止条件。
- [LAYER3_STEP1_TASK](LAYER3_STEP1_TASK.md)：本轮 T1 普通纬平针周期求解器的详细任务书。
- [TECH_VALIDATION_PLAN](TECH_VALIDATION_PLAN.md)：T0–T8、D/C 数据及条件任务、依赖与验收；T0 当轮记录写在其中。

未来顺序保留为单纱全成圈 → 加氨纶 → 加集圈 → 未标定预测与质量核对 → 单参数标定 → 未参与开发工况验证。模型平衡不预设等同于真实干燥放松状态。数值检查、经验对照和实物验收分别报告，后续实现须另行获得用户确认。

## 仍未知 — UNKNOWN

真实纱径、主纱实际 tex、原料比是否独立测量、氨纶曲线有效范围及自然长度适用状态、摩擦、压缩、静置与后整理条件；M1 与 M3 测量窗口差异。D2 工艺路密、D5 展开幅宽口径与 D11 容差等前置见总计划。约 8 tex 与 44.5 路/cm 保留推断标签，不得用默认值冒充实测。

## 2026-11-25：R1 结构重构完成

本节记录 R1 的交接状态；上文 2026-11-23 的验收次数、耗时和接手工作区描述保留为历史记录。任务依据为 [R1_REFACTOR_TASK](R1_REFACTOR_TASK.md)，当前模块结构与扩展边界见 [ARCHITECTURE](ARCHITECTURE.md)。

R1 保持 T1 物理模型、数值算法、默认值及完整结果结构，拆分了自由度布局、能量/约束组合与组织拓扑：

| 步骤 | 内容 | 提交 |
|---|---|---|
| R1-0 | 两轮可复现基线、求值与求解金标准、冻结旧拓扑对照 | `8b99c38` |
| R1-1 | DofLayout 与命名自由度定位 | `630229b` |
| R1-2 | EnergyTerm / Constraint / Model 组合 | `9fc58a3` |
| R1-3 | KnitGraph、离散化、StitchTemplate 与真实 SOP 图验证 | `78ecf8f` |
| R1-4 | 当前架构和本节交接记录 | 本节所在提交 |

每步的详细回报位于相应提交信息正文。R1-0 至 R1-3 各步已完成 `npm run validate` 49/49、`npm run build` 退出 0 和七组完整求解逐位一致。R1-4 本轮重新执行后同样得到 49/49、build 退出 0、七组求解全部 CONVERGED 且完整结果逐位一致；本节使用本轮实际结果。

真实 SOP 包经解包和 Machine Domain 得到 24K/8T，图层已验证双集圈后的三项穿套及跨周期引用。当前几何离散仍只接受全成圈、每路单纱；T/M 和多纱继续拒绝。本轮没有实现 T2 氨纶、T3 集圈或罗纹几何。

新增能量项和约束通过 model 登记；新自由度块仍须先迁移 periodicCell / periodicContact 的末尾 W/H/S 假设。`solveFabricCell` 的兼容结果和诊断仍要求 T1 bending/contact details，初始几何仍选用 stockinette-sabetta 模板。详细限制见当前架构。

性能实测及运行环境波动按各阶段提交正文报告。R1-3 首轮九次中位数相对 R1-0 历史记录增加 24.63%；补充同期九对交替测量得到增幅 1.12%，两者不能混写为同一次对照。R1-4 仅改文档、求解代码与 R1-3 相同；按原固定九个独立 Node 进程串行口径，本轮中位数为 0.697615 秒，相对 R1-0 的 0.696269 秒增加 0.19%，满足最终 5% 门槛。前述波动样本全部保留。

完整日志、性能样本和求解结果归档于 `C:\Users\liuchen\Documents\KnitScape\archives\r1-refactor-2026-11-25\R1-0\` 至 `R1-4\`。下一项功能开发须由架构师另行提供任务书，并由用户确定方向和优先级；R1 的结构扩展点不构成自动开始 T2/T3 或继续调整 T1 物理模型的授权。

## 2026-11-25：R2 横密斜率机制诊断完成

任务依据：[R2_SLOPE_SENSITIVITY_TASK](R2_SLOPE_SENSITIVITY_TASK.md)。结果与来源见 [R2 REPORT](archive/t1-slope-r2-2026-11-25/REPORT.md)，对原推测的更新见 [STEP3 的 R2 结果](archive/t1-slope-closeout-2026-11-23/STEP3_DIAGNOSTICS.md#r2-结果2026-11-25)。R2-0 至 R2-4 已完成；每步按任务流程单独提交推送，两次触发停止 #6 后的记录与架构师原文裁定均保留。

| 步骤 | 结果 | 提交 |
| --- | --- | --- |
| R2-0 | 新增 lockedLattice 分量锁定诊断入口 | 22764b6 |
| R2-1 | Q2 四点 CONVERGED，主 ε_W=0.7064728928841619，与推测一致 | 690b323 |
| R2-2 | 十点 CONVERGED，补充 S/shearBranch；最终不确定（步长敏感） | 2c06d54；此前停止记录 47b7980、505afda |
| R2-3 | QC 六目标直接 CONVERGED，三基准复用，无重试 | 12a508d |
| R2-4 | 总表、综合判读与交接文档 | 本节所在提交 |

Q3 的 l=2.84、1% 主点 s_c=0.48770722688527285；0.5% / 1% / 2% 三步长跨区间，原因按第二次裁定记录为压缩侧剪切分岔。0.5% 的 s_c=0.8334884558106854 作为“对称分支内的描述性数据”单列，单侧压缩差分带剪切提示，均不替代主判读。整体状态继续为“推测，待验证”。

QC 的 K×0.5 / 1 / 2 横密斜率为 −0.5341490071719582 / −0.39727588110117334 / −0.27395945466485117，db_wale/dlnK=0.18768708854656097。所有自由解记录 S；本步没有材料标定、参数建议或外推。

R2-0 的完整金标准和入口检查属于当步历史验收。后续按用户裁定采用简化验证：研究分析/监测自检、语法、存档结果核对与 npm run build；不运行金标准、性能基准或文件哈希，全量 validate 含金标准因此未运行。R2-4 本轮检查与 build 的实际记录位于归档 R2-4/verification.json，不沿用旧的 50/50。原始证据与全部日志位于 C:/Users/liuchen/Documents/KnitScape/archives/r2-slope-2026-11-25/。

本研究在 R2 任务范围内结束。未继续改 T1 物理模型或数值设置，未进入 T2/T3，也未将模型诊断升级为真实干放松验证；后续方向由用户决定并由架构师另行提供任务书。

验证口径更正：全量 validate 不含完整求解金标准；`validate:fabric-form-golden-eval` 只比对求值输出，应每步运行。R2-2 至 R2-4 未跑全量 validate，已在 R2-4b 补跑（50/50）。

2026-11-26：R3-a 刚度比延伸扫描已立项，依据 [R3A_STIFFNESS_RATIO_EXTENSION_TASK](R3A_STIFFNESS_RATIO_EXTENSION_TASK.md)，从 main @ 72435ba 按 R3a-0 → R3a-3 执行；仅作诊断，不标定或推荐参数。

## 2026-11-26：R3-a 刚度比延伸扫描结果与交接

任务依据：[R3A_STIFFNESS_RATIO_EXTENSION_TASK](R3A_STIFFNESS_RATIO_EXTENSION_TASK.md)。完整结果、来源、残差及局限见 [R3-a REPORT](archive/t1-slope-r3a-2026-11-26/REPORT.md)、[等价性汇总](archive/t1-slope-r3a-2026-11-26/equivalence-summary.json) 和 [延续链汇总](archive/t1-slope-r3a-2026-11-26/r3a-summary.json)。

| 步骤 | 内容 | 提交 |
| --- | --- | --- |
| R3a-0 | 原文核对更正、放松状态与验证口径收尾 | 52699ef |
| R3a-1 | 研究脚本与同初值等价性检查 | 7bd38cc |
| R3a-2 | 三条延续链、外部中断记录及用户授权恢复 | 4bf2022 |
| R3a-3 | 总表、固定阈值判读与本节交接 | 本节所在提交 |

等价性检查通过：l=2.84、K×1/4 与 K不变/B×4 两解的 W/H 相对差、|ΔS|/W、两方向密度相对差均为0；total/bending/contact 能量恰为4倍，barrier 双零。12个目标均 CONVERGED，无剪切标记，未进入势垒支撑区，完成结果的能量分项和相对差均0。

K×{2,1,0.5,1/4,1/8,1/16,1/44} 的 b_wale 依次为 −0.273959、−0.397276、−0.534149、−0.669361、−0.790145、−1.249721、−1.169506。K×1/44 的完整值为 −1.1695062585885128，b_course=−0.8471710745652153；三点无剪切标记，按预登记阈值判为 **“一致”**。与外推 −1.1 的差为 −0.06950625858851267。横密斜率非单调，1/16→1/44 的局部导数为 −0.07929481889865535；只报告，不新增通过或失败标准。

全任务累计14/37次实际尝试：12个目标与1个B×4点收敛，另有1次外部进程中断未留下终态。用户指示“继续”后，以原保存输入另起运行编号恢复；旧第11次输入/RUNNING manifest、无终态记录及快照保留，已完成点未重算。中断原因、其迭代数和完整耗时未知。没有数值中点重试。

本结果只说明固定无摩擦模型在登记工况内能到达约 −1，与“模型段可由 B 口径解释”一致；充分放松态约 −1 的前提仍须 D0 检验，不说明真实面料斜率，不构成 K/B 或其他参数建议。Hossain 干放松原始计数仍作独立标注的参照，HATRA 数值、19.68/19.78 tex 差异待 S1 File 等原资料核对；未知物性不升级为实测。

没有修改 src、默认值、R1金标准或R2汇总JSON，未进入新的模型开发。完整证据根目录为 C:/Users/liuchen/Documents/KnitScape/archives/r3a-stiffness-2026-11-26/；恢复后的R3a-2验收在 R3a-2/resumption-2026-11-26/，中断快照在 R3a-2/interruption-2026-11-26/。后续方向由用户决定，并由架构师另立任务书。

R3a-0、R3a-1、恢复变更后的R3a-2及本轮R3a-3均实际运行全量 validate 50/50（各含 golden-eval 7/7）和 build 退出0；本轮R3a-3日志在归档 R3a-3/。完整求解金标准、额外性能测量和额外文件哈希均未运行。R3-a在本任务范围内完成。

R3-a 机制限定见 R3-a REPORT 审查补注；R3-b 已立项

## 2026-11-26：R3-b 接触脱开平台与迟滞检查完成

任务依据：[R3-b任务书](R3B_CONTACT_TRANSITION_TASK.md)；完整逐点结果、来源、拟合残差、正反向能量比较与局限见[R3-b REPORT](archive/t1-slope-r3b-2026-11-26/REPORT.md)及[r3b-summary.json](archive/t1-slope-r3b-2026-11-26/r3b-summary.json)。

- R3b-0：06ea441，保留任务书原文并追加R3-a机制限定；R3b-1：7d375c7，正向9点；R3b-2：4a73575，反向6点；R3b-3：本节所在提交，最终判读与交接。
- 15个目标全部直接CONVERGED，累计15/45次，无中点重试、中断或恢复，无剪切标记。原始输入、参数和数值设置沿用，仅在研究输入中覆盖K。
- Q-平台：不确定。正向1/32、1/44、1/64三档签名均为courseSpacing+diagonal，状态一致且无纵行接触；b_wale分别为−1.2625218904325766、−1.1695062585885128、−1.0999133875640617，Δb=0.16260850286851491，处于0.15与0.30之间。未报告平台平均值。
- Q-迟滞：无迟滞（同一平衡）。六对签名全部相同，max|ΔW|/W=1.2528862372022645e-6，max|ΔH|/H=2.3570487280864132e-6，均低于1e-4；该结论限于登记路径与判据，不排除未探索分支。
- 正向首次脱开区间：l=2.77/2.84为1/16→1/24；l=2.90为1/8→1/16。正反向1/16均状态混合，斜率只描述。K×1/64的l=2.77/2.84进入势垒支撑区，按任务书只记录。
- 未修改src、默认物性、容差、网格、数值设置、金标准或R2/R3-a汇总；不标定或推荐参数，不把无摩擦模型结果升级为真实放松面料验证。本任务在此结束，后续方向与任务书由用户及架构师决定。
- 完整结果、日志、manifest和各步验证证据位于C:/Users/liuchen/Documents/KnitScape/archives/r3b-transition-2026-11-26/。每步实际验证数字写入相应提交正文；完整求解金标准、额外性能测量及额外文件哈希未运行。

R3b-0、R3b-1、R3b-2、R3b-3各步本轮均实际完成全量validate 50/50（各含golden-eval 7/7）及build退出0；汇总核对证据位于归档R3b-3/verification.json，逐步日志保留在各自R3b-x目录。

R3-b 架构师审查补注见 R3-b REPORT §5；后续方向由用户决定。

R4 立项：R1 遗留 1、2 的不改行为重构（自由度布局与求解结果解耦），见 R4_DOF_DECOUPLING_TASK。

## 2026-11-28：R4 自由度布局与求解结果解耦完成与交接

任务依据：[R4_DOF_DECOUPLING_TASK](R4_DOF_DECOUPLING_TASK.md) 及其 §10 架构师裁定；架构职责与扩展约定见 [ARCHITECTURE 的 Layer 3](ARCHITECTURE.md#layer-3fabricform)。基线为 main @ b852cf2，各步独立提交并推送：

| 步骤 | 内容 | 提交 |
| --- | --- | --- |
| R4-0 | 保留任务书原文，登记不改行为的重构 | f5eaeb2 |
| R4-1 | 块声明、DofLayout、内核视图和 (a)–(e) 检查 | 963c034 |
| R4-2 | 通用求解核心、T1 结果适配器和 (f)–(h) 检查 | 82dcce7 |
| R4-3 | 架构与交接文档 | 本节所在提交 |

- R1 遗留第 1、2 项由 R4 关闭：模型按名字声明自由度块及其缩放和平衡判据；物理内核保留局部 `[positions(3N), W, H, S]`，包装层通过内核视图映射到全局布局；通用核心按块处理求解，T1 结果格式由可配置项 id 的报告适配器提供。新增块的残差同时参与优化器收敛和终态判定。
- T1 生产布局仍为 positions、lattice 两块；原入口、错误、结果键序、物理公式、默认值、数值设置保持不变。三个物理内核只补注释，优化器、金标准基线、R2/R3 研究脚本与汇总未改；没有实现截面模型或 T2/T3 新物理。
- R4-0、R4-1、R4-2 各步实际完成全量 validate 50/50（均含 golden-eval 7/7）及 build 退出 0。R4-1、R4-2 各有一次完整标准 golden-solve 7/7 逐位一致；新增 (a)–(h) 全部通过，旧检查无删减或放宽。R2、R3-a、R3-b 的脚本语法与公共导入确认通过，未运行研究求解。R4-3 为纯文档步骤，按用户 2026-11-28 最新指示直接提交推送，本步未运行 validate、build 或完整求解金标准；不沿用前步结果冒称本步验证。
- R4-1 首次金标准被外部中断，停止记录已提交为 5fbbc59；收到裁定后保留原记录并完整重跑，裁定原文与实现同在 963c034 提交。原目录 R4-1/golden-solve/、中断副本 R4-1/interruption-2026-11-27/、完整重跑 R4-1/golden-solve-rerun-1/ 均保留。R4-2 无中断或重跑。
- R4-2 标准运行七组合计 390.4283526 s，基线输出合计 443.0628754 s，变化 −11.879696%；未触发 +15% 的待处理耗时记录。只读取本次标准输出，不作性能改进结论，没有额外测量、额外文件哈希或同机双跑。
- R1 遗留第 3 项（金标准绑定 Node v20.17 / win32 及重建基线流程）和第 4 项（金标准脚本默认归档路径写死）仍未处理。后续方向由用户决定，并由架构师另立任务书。

完整逐步日志、退出码、原始结果和验收记录位于 C:/Users/liuchen/Documents/KnitScape/archives/r4-dof-decoupling-2026-11-27/；R4-1 最终验收在 R4-1/ruling-verification/，R4-2 在 R4-2/，本步在 R4-3/。

用户随后于 2026-11-28 指示恢复全量验证；收到指示时 R4-3 已推送为 4a0de1e。原未运行记录保留，补跑全量 validate/build 的实际结果见后续补验提交和任务书 §10；仍不运行完整求解金标准。


R4-3 补验完成：按用户随后恢复全量验证的指示，本轮实际运行 validate 50/50（含 golden-eval 7/7）及 build 退出 0；完整求解金标准未运行（纯文档）。R4-0 至 R4-3 的每步全量 validate/build 均已完成，R4 在任务书范围内结束。先前 R4-3 未运行记录属于当时执行快照，最新结果以本段、任务书 §10 末尾和归档 R4-3/full-verification/ 为准。

T6a 立项：面料纹理第一版（普通纬平针；纱线 PBR 贴图上身；纱线毛羽与单根纱线 PBR 贴图导出；命令行与界面），见 T6A_FABRIC_TEXTURE_TASK。


## 2026-11-29：T6a 面料纹理第一版完成

任务依据：[T6A_FABRIC_TEXTURE_TASK](T6A_FABRIC_TEXTURE_TASK.md) §6 与 §10 的 T6a-3d 架构师审查。当前 Layer 4 数据流、贴图约定、Worker 分工、工作台任务生命周期及网页端 iOS v1 风格见 [ARCHITECTURE](ARCHITECTURE.md)。

| 步骤 | 内容 | 提交 |
|---|---|---|
| T6a-0 | 原样登记任务书 | `713f8a3` |
| T6a-1 停止记录 | Yarn A 法线检查失败，按停止条件等待裁定 | `5b754e1` |
| T6a-1 | 两面纱芯烘焙、纱线 PBR 贴图上身与命令行 | `3b8f2c1` |
| T6a-2 | 毛羽、单根纱线导出与贴图预滤波 | `67ecf6f` |
| T6a-3 第 0 部分 | AO 基准与毛羽经过去重修正 | `1e9c69f` |
| T6a-3 | 面料纹理工作台与 Worker 预览导出 | `8d6e24e` |
| T6a-3b | 外观合成与单根纱线移入可取消 Worker | `b13cd24` |
| T6a-3c | 工作台交互与 iOS 界面 | `378846d` |
| T6a-3d | 取消语义、模态居中与进度显示修正 | `e2174be` |
| T6a-4 | 架构、生命周期、界面风格与交接文档 | 本节所在提交 |

T6a 实际共 10 个提交，含 1 个停止记录与 T6a-3 的四次修正（第 0 部分、3b、3c、3d），因此多于原任务书 §7 的 5 个；§7 原文保留。各改代码步骤的历史验收为 validate 51/51（含 golden-eval 7/7、fabric-texture），build 退出 0，详见各提交正文。最新代码步 `e2174be` 已由架构师于 2026-11-29 在云端浏览器复核通过；审查原文逐字节追加于任务书 §10。T6a-4 本轮为纯文档，按任务书 §5 不运行 validate/build，不将这些历史结果称作本轮验证。

第一版提供普通纬平针的两面面料 PBR 贴图、单根纱线 PBR 贴图、外观毛羽、命令行及工作台预览和导出。它消费 Layer 3 平衡结果，不交付三角网格或截面模型，不改变物理求解器；毛羽与扫描纹理属于外观层，未经实物标定，不能当作真实物性或生产预测。求解/几何、面料合成、单纱分别使用 Worker，主线程负责读图、预览与打包下载。

只记录的界面细节：单纱停止后胶囊“重新合成”和空状态“生成”共享恢复入口，略有重复；本轮按审查要求保留。2026-11-29 界面风格决定（下一批任务栏和 Classic 2D 花型编辑页一起迁移，先效果图再任务书）属于当时记录；随后用户本轮明确执行顺序为 T6a-4 → C1-0 清点 → M1-1 纯规则，前两步推送后继续，M1-1 一个 feat 提交推送后等架构师审查，后续范围依新任务书与用户决定。

本步归档：`C:/Users/liuchen/Documents/KnitScape/archives/t6a-fabric-texture-2026-11-28/T6a-4/`，含 41 行、SHA-256 `d044f479205f892d3fcd194c8f545505e25b2b8473a1c8a2de5f6f9c1fda2a2d` 的原附件及字节追加核对记录。只改本任务书、ARCHITECTURE 与 NEXT_TASK，T6a 到此结束。

C1 立项：删除花型编辑、图库与组织图相关功能，C1-0 清点。

M1 立项：三角 / 排针可织性检查（单面），M1-1 算法与检查，见 M1_KNITTABILITY_CHECK_TASK。

2026-11-30：C1-2 完成 Classic 未配置机器空状态、四语提示、禁用演示勾选框及毛羽架构说明更正；全量 validate 50/50（含 golden-eval 7/7、SOP 基准）、build 退出 0，按 C1_PATTERN_REMOVAL_TASK §5 审查要求停下等架构师复核。

U1+U2 立项：任务栏与 Classic 2D iOS 改版，见 U1U2_CLASSIC2D_IOS_TASK。

2026-11-30：U1+U2 任务栏与 Classic 2D iOS 改版完成；U-3（`73135ef`，ui-preview `7f42e15`）已获架构师复核通过，U-4 完成架构、样式指南与交接文档收尾，本轮纯文档未跑 validate/build、未更新 ui-preview；仅记录的界面遗留问题及复核原文见 [U1U2_CLASSIC2D_IOS_TASK](U1U2_CLASSIC2D_IOS_TASK.md) §10，后续工作须另行批准。

2026-11-30：W1-1 已开始实现，因 §3.4 保留旧求解数值显示需要修改 §4 白名单外的显示层文件而停止；任务书原文见 [W1_YARN_SIMULATION_WORKER_TASK](W1_YARN_SIMULATION_WORKER_TASK.md)，证据与裁定事项见 [W1_1_STOP_REPORT](W1_1_STOP_REPORT.md)。草稿已归档，未交付功能、未跑全量 validate/build、未更新 ui-preview，等待架构师裁定。

2026-11-30：W1-1 按裁定继续实现，草稿全量 validate 53/53（golden-eval 7/7）及 build 通过，但 500 × 500 连续计算触发 Chrome V8 4 GB 地址区 OOM；按范围边界再次停止，见 [W1_1_MEMORY_STOP_REPORT](W1_1_MEMORY_STOP_REPORT.md)。草稿与测量证据已归档，功能未交付、ui-preview 未更新，等待架构师裁定传输/快照所有权，不开始后续任务。

2026-11-30：W1-1 按第二次裁定完成每任务独立 Worker、旧织物待更新保留和面料纹理范围说明；本轮 validate 53/53（golden-eval 7/7）、build、300×300 范围及连续三次纱长修改、500×500 单次范围计算全部通过，未启用条件性快照包装。详细耗时与现有大范围内存/绘制限制见 [W1_1_RESULT](W1_1_RESULT.md)；按任务书以同一 feat 提交交付，更新 ui-preview 后停下等待架构师复核，不自动开始后续任务。

2026-11-30：W2-1 完成预览针数/行数编辑上限 500→300，四语说明同步更新；旧项目尺寸原值导入，编辑时再夹取，默认与新建 48×60 不变。本轮 validate 53/53（golden-eval 7/7）、build 退出 0，输入/步进器/四语/400×400 导入浏览器验收通过；详见 [W2_PREVIEW_RANGE_300_TASK](W2_PREVIEW_RANGE_300_TASK.md) §6。按任务书更新 ui-preview 后停下等架构师复核，不自动开始后续任务。

2026-12-01：SA-1 冻结中心线截面一阶估计完成，七输入核对通过；主判读效应 1 占主导，但只在 k_s=1e-3 的共同有效采样点达到阈值，幅值上限 0.2 时不显著。summary/方法、敏感性与局限见 [SA REPORT](archive/section-stage-a-2026-11-30/REPORT.md)；本轮 validate 53/53（golden-eval 7/7）、build 退出 0，不改 src、不重新求中心线平衡、不作参数建议、不更新 ui-preview；study 提交推送后停下等架构师审查。

2026-12-01：FT-1 触发 §8.3，SOP 交叉不变量在步长上限减半后仍有 8/112 对改变；已归档实现草稿并提交停止证据，等待架构师裁定，未更新 ui-preview。见 docs/archive/ft1-structure-geometry-2026-12-01/STOP_REPORT.md。

2026-12-01：FT-1 按停止裁定完成结构模板、给定尺寸几何松弛及审查图；默认刚度三组验收通过，高刚度两组应变超限按规定报告；本轮 validate 54/54、build 通过，18 张图待架构师看图审查，不改界面、不更新 ui-preview。见 docs/archive/ft1-structure-geometry-2026-12-01/REPORT.md。

2026-12-01：FT-1b 因 §2.4 精确 QP 与 §5(g) 1×1 模板镜像验收冲突暂停交付；原文 A/B 已入库，草稿和独立 KKT 证据已归档，只提交文档回报，等待架构师裁定，未运行全量 validate/build 或更新 ui-preview。见 [FT-1b 停止回报](archive/ft1b-crossing-order-2026-12-01/STOP_REPORT.md)。

2026-12-01：FT-1b 按裁定完成。五组松弛全程零翻转、终态 UOOU，低刚度三组通过，参考高刚度短段应变振荡已记录。本轮 validate 54/54、build 通过，待架构师审查 [五组结果与审查图](archive/ft1b-crossing-order-2026-12-01/REPORT.md)。

2026-12-02：FT-1c 每点稳定步长与主档 k_b=2e-3 完成，六组验收、主档确定性、FT-1b逐位回归通过；本轮 validate 54/54（golden-eval 7/7）、build通过，提交后等待架构师审查 [六组结果与20张图](archive/ft1c-stable-step-2026-12-01/REPORT.md)。

2026-12-02：FT-2 结构几何多纱两面贴图与命令行导出完成，T1 的 82 项 PNG/metadata 哈希逐字节不变，参考两面朝向与平移验收通过；本轮 validate 55/55（golden-eval 7/7）、build 通过。两处内存保留问题已修复，六行统计、逐纱数据、计时和四张审查图见 [FT-2 REPORT](archive/ft2-structure-texture-2026-12-02/REPORT.md)；推送后停下等架构师看图审查，不更新 ui-preview。

2026-12-03：FT-1d段对段接触与可解释交叉跟踪完成，六组验收、全部负对照和主档确定性通过；本轮validate 55/55（golden-eval 7/7）、build通过，贴图validator原样通过；六摘要与20图保真归档共11546750 bytes，见[FT-1d REPORT](archive/ft1d-segment-contact-2026-12-02/REPORT.md)。一个feat推送main后停止等架构师审查，不更新ui-preview。

2026-12-03：FT-2b结构几何与贴图性能任务完成；六组66根中心线+6完整摘要、generated 26项及T1 82项哈希一致，候选删减检查通过，参考主档几何4.241倍提速，宽松400默认毛羽关闭组合峰值0.974 GiB（整个命令1.044 GiB）；本轮validate 55/55（含golden-eval）、build通过，见[FT-2b REPORT](archive/ft2b-performance-2026-12-03/REPORT.md)。一个feat推送main后等待架构师审查，不更新ui-preview。
2026-12-04：FT-2b审查通过；BL-0几何导出与Blender两面烘焙试验完成，400/200、面统计、平移对照及CLO贴图组已交付，本轮validate:fabric-geometry与build通过；见[BL-0 REPORT](archive/bl0-blender-bake-2026-12-03/REPORT.md)，一个feat推送main后停止等架构师看图审查，不更新ui-preview。

C2 立项：删除 PBR + 2.5D 页及不用的功能，C2-0 清点，见 C2_CLEANUP_TASK。

2026-12-05：C2-1按第4修订启动器裁定完成验收；旧baseline-1b-1无效保留，冻结修正启动器自检通过，正式基准3次/删除后3次共30点全部字段一致，未触发代码级替代路径；本轮从第1项完整validate 52/52、build退出0。batch/structure因基准不确定不作门槛，采用静态清点、1b、误启动单次、烘焙/导出逐字节及92状态交互证据。按任务书以一个feat提交交付，推送main并更新ui-preview后停下等架构师浏览器复核；详见C2_1_DELETE_TASK.md §6。C2后另查aba身份差异并按现行契约更新四脚本至同源码连续3次一致，不自动进入C2-2。
2026-12-05：Y1 aba只定位完成；按逐步DOM判据为B（R1正确20/20、R2身份错误20/20），定位即时DOM更新滞后，旧持续Batch B异常仍未复现、原因未知；证据与边界见 [Y1任务书 §7](Y1_ABA_DIAGNOSIS_TASK.md#7-执行记录codex-填写架构师审查意见原文追加在此)。仅docs提交推送main后停下等架构师审查，不进入C2-2。
C2-2：文档正文按 C2 后现状更新，见 C2_2_DOCS_TASK。
C2-2 审查通过，C2 结束；fabricTextureWorkbench.js:534 的旧页面文字并入下一个改该文件的任务，见 C2_2_DOCS_TASK §7.6。
FT-3-0：Blender 出图接入面料纹理页的清点与两项验证，见 FT3_0_INVENTORY。
FT-3-0 审查通过；FT-3-1 的等价口径、项目格式等裁定见 FT3_0_INVENTORY_TASK §8.4，FT-3-1 任务书另发。
FT-3-1a：Blender 面料预览样图（8 张），见 FT3_1A_FABRIC_PREVIEW_TASK，等用户挑画面。
FT-3-1a 审查通过；用户选定面料预览为斜视 20 mm，并要求调亮，见 FT3_1A_FABRIC_PREVIEW_TASK §8.3。
FT-3-1b：项目格式（出图结果）、纱线物性、默认 40 × 40，见 FT3_1B_FORMAT_YARN_PROPS_TASK。
FT-3-1b 审查通过；剩余两项浏览器验收由架构师在 ui-preview 上完成，见 FT3_1B_FORMAT_YARN_PROPS_TASK §9.10。
2026-12-06：FT-3-1c 在本机等价比较触发 §10.3 停止：18 张贴图与结构数据通过，metadata 仅两个 renderGroup.seconds 耗时字段不同；实现草稿与全部证据已归档，工作区草稿保留未提交，仅提交停止文档，等待架构师裁定，见 docs/archive/ft3-1c-bake-service-2026-12-06/STOP_REPORT.md。

2026-12-06：FT-3-1c 按 §12.6 继续，compare、cancel×2、loose、not-found 与四面色差校准通过；第 7 步正面审查 PNG 超过 1 MB，正常反面未启动，按 §10.6 提交文档停止回报，工作区草稿保留，等待架构师裁定归档方式与恢复口径，见 docs/archive/ft3-1c-bake-service-2026-12-06/IMAGE_SIZE_STOP_REPORT.md。

FT-3-1c：本机服务（出图接口、项目存取接口）、等价对照、面料预览调亮，见 FT3_1C_BAKE_SERVICE_TASK。

FT-3-1c 审查通过，见 FT3_1C_BAKE_SERVICE_TASK §12.10。
Y2-0：公共纱线库的清点，见 Y2_0_INVENTORY。
Y2-0 审查通过，裁定见 Y2_0_INVENTORY_TASK §8.6；下一步 Y2-1。
Y2-1：纱线 ID 统一为字符串、单纱文件格式、公共纱线库接口，见 Y2_1_YARN_IDENTITY_TASK。
Y2-1 审查通过，见 Y2_1_YARN_IDENTITY_TASK §11.8；下一步 FT-3-2a。

FT-3-2a：前置核验通过；删除 showDownload 涉及范围外事件文件，按 §13.4 停止，待架构师补充范围，见 FT3_2A_TOPBAR_PROJECTS_TASK §15.1。

FT-3-2a：顶栏一级导航、保存对话框、项目管理，见 FT3_2A_TOPBAR_PROJECTS_TASK。

FT-3-2a-1：修正保存后继续打开其他文件时项目管理卡住，见 FT3_2A_TOPBAR_PROJECTS_TASK §15.4。

FT-3-2a 结案，见 FT3_2A_TOPBAR_PROJECTS_TASK §15.6；下一步 FT-3-1d（任务书另发）。

FT-3-1d 在 §10 第 2 条停止。仅加入项目包校验即引起 3 个生产构建文件变化，待架构师裁定构建比较基线，见 FT3_1D_YARN_LENGTH_SIZE_TASK §12.1。

FT-3-1d：出图尺寸由纱长推出、逐纱长度约束，见 FT3_1D_YARN_LENGTH_SIZE_TASK。

FT-3-1d 结案（§12.4）；FT-3-1e 在 §6 第 3 条停止，待裁定几何替身的进度上限改动范围，见 FT3_1E_CROSSING_NUDGE_TASK §8.1。

FT-3-1d 结案（§12.4）；FT-3-1e：交叉事件的尺寸微调重试，见 FT3_1E_CROSSING_NUDGE_TASK。

FT-3-1e 修订：收敛但带交叉事件时再正常迭代一步，见 FT3_1E_CROSSING_NUDGE_TASK §9。

FT-3-1e 结案（§9.9）；FT-3-2b 在 §8 第 3 条停止：静态 favicon 404 不符验收，修复涉及范围外入口；实现草稿保留，见 FT3_2B_FABRIC_PAGE_TASK §10.1。

FT-3-2b-1：没有布、没填物性也能出图（§11），待审查。

FT-3-2c：项目存成文件夹、直接保存、图片缩放与试用问题，见 FT3_2C_PROJECT_FOLDER_TASK。
M2-1：组织图推导排针与三角（单面），见 M2_PATTERN_DERIVATION_TASK。
FT-3-3 在 §8 第 2 条停止，reference-kb-0.002 中心线通过但完整摘要哈希不符，待架构师裁定，见 FT3_3_GREIGE_TASK §10.1。
FT-3-3：坯布出图（工艺单换算横密纵密 + 按纱长），见 FT3_3_GREIGE_TASK。
M2-2a：组织图卡片、推导方案与应用，见 M2_2A_PATTERN_CHART_TASK。
M2-2a 回退：删掉组织图卡片，保留本布概要，见 M2_2A_ROLLBACK_TASK。
FT-3-4：面料纹理外观优化（纱线展宽、PBR 毛羽带、PBR 染色），见 FT3_4_APPEARANCE_TASK。
FT-3-4 审查通过，结案（见 FT3_4_APPEARANCE_TASK §9.5）。
FT-3-4a 在 §5 第 3 条停止，G 正面添纱蓝通道偏差 10.483 超过上限 8，待架构师裁定，见 FT3_4A_FABRIC_COLOR_TASK §7.1。
FT-3-4a：外观染色改为统一面料颜色，见 FT3_4A_FABRIC_COLOR_TASK。
FT-3-4a 审查通过，结案（见 FT3_4A_FABRIC_COLOR_TASK §7.4）。
FT-3-4b：面料颜色加调色板，见 FT3_4B_COLOR_PICKER_TASK。
FT-3-4b 审查通过，结案（见 FT3_4B_COLOR_PICKER_TASK §6.2）。
M2-2c 在 §6 第 3 条停止，待裁定是否将依赖待删反馈模块的浏览器输入检查纳入修改范围，见 [M2_2C_FINAL_FABRIC_TASK §8.1](M2_2C_FINAL_FABRIC_TASK.md#81-2026-12-14-按-6-第-3-条停止待裁定浏览器输入检查的修改范围)。
M2-2c：最终织物只看组织（去掉纱长求解），界面坯布改为胚布，见 M2_2C_FINAL_FABRIC_TASK。
M2-2c 审查通过，结案（见 M2_2C_FINAL_FABRIC_TASK §8.4）。
SV-1：改名后保存不再静默覆盖别处的保存，见 SV1_RENAME_OVERWRITE_TASK。
SV-1 审查通过，结案（见 SV1_RENAME_OVERWRITE_TASK §8.2）。
