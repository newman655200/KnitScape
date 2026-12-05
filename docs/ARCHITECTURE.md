# KnitScape 当前架构与边界

核对日期：2026-11-30（Asia/Shanghai）。**FACT**：分支 `main`；W1-1 从停止记录 `577175d` 按架构师第二次裁定继续，机器预览 Worker 分工与生命周期见下文。任务栏与 Classic 2D 布局保留 U-3 提交 `73135efd4707e5179a8a1c4a63fe8e878b1bae76` 的核对记录；Layer 3 保留 R4 后的说明，Layer 4 与面料纹理工作台生命周期保留 T6a-3d 提交 `e2174be8f605ae5eabb97a385cde622a0db4f4a0` 的核对记录。历史报告的 HEAD、工作区状态和验收结果仍只代表各自记录时点；U-4 当时为纯文档，未运行 validate/build。

**当前阶段（2026-11-29）**：SOP-001 工艺已确认，纱长已闭合（16 槽收敛）。2026-11-21 移除了此前的三维试验实现；随后建立独立的 T1 普通纬平针周期求解器，完成 R1/R4 重构与 T6a 纹理链。当前实现与扩展边界见下文 Layer 3、Layer 4 和 [NEXT_TASK](NEXT_TASK.md)。T6a 只读第 3 层结果，交付两面面料贴图、带毛羽单根纱线贴图及独立工作台，不表示 T2 氨纶、T3 集圈或罗纹几何已经实现。证据分类与物理数据来源原则统一见 [PROCESS_VALIDATION.md](PROCESS_VALIDATION.md)。

## 工艺权威与消费者

**SUBJECTIVE / DESIGN DECISION — 目标边界**：

```text
Machine / Process Truth（有来源、单位、状态的工艺事实）
    ↓ 明确转录与待确认项
Machine Domain（排针、Cam、K/T/M）
    ↓
Yarn Topology
    ↓
Geometry
    ↓
Renderer
```

2D / Machine Domain 承担软件中的离散工艺规则权威；3D Renderer 是消费者，不得重新定义排针、Cam、Feed 或长度规则。这里的“2D”指工艺组织与机器动作表达，不是把二维外观预览提升为实机真值。软件内部 K/T/M 一致，也不自动证明机台针踵起点、Feed 方向或两纱路径已验证。

## 二维仿真执行链 — FACT

```text
Needle Arrangement + singleJerseyCamProgram.tracks + 预览范围
    ↓ createSingleJerseyExecutionInput() 调用
resolveSingleJerseyOperations()                 ← 唯一机器动作计算
    ↓ K/T/M 矩阵
createSingleJerseySimulationInput()             ← K/M/T → 0/2/3
    ↓
runSimulation 量取 referenceViewport；simulationCoordinator 生成机器输入（主线程）
    ↓ { id, args }，pattern 为 Bimp JSON
yarnSimulationWorker：Bimp.fromJSON → computeYarnSimulationData
    ↓
Pattern / ProcessModel / YarnModel → XY 路径模板
    ↓ 每 Feed × Yarn 的有界 loopHeight 求解、成功路径应用
    ↓ { id, data }
主线程：读取结果 → 立即终止本任务 Worker → createSimulationSnapshot → 共享只读机器快照
    ↓ simulationPreviewHost
Classic 2D 分层 stroke → front / mid / back → Canvas（主线程绘制）
```

入口与证据：[Machine Domain](../src/domain/singleJerseyMachine.js)、[调用包装](../src/components/singleJerseyExecutionInput.js)、[Adapter](../src/adapters/singleJerseySimulationInput.js)、[调度](../src/components/runSimulation.js)、[协调器](../src/components/simulationCoordinator.js)、[Worker](../src/simulation/yarnSimulationWorker.js)、[计算](../src/simulation/computeYarnSimulation.js)、[Classic 绘制](../src/simulation/classic2dRenderer.js)。调用包装先调用 Domain，再将其输出交给 Adapter；Worker 只消费机器动作输入，不另行解释三角或排针。

### 机器预览计算与生命周期（W1-1）

浏览器中，每次机器预览任务新建一个模块 Worker，几何与纱长求解在该 Worker 内执行；主线程负责机器配置错误判断、输入准备、收结果、只读快照包装、结果发布和绘制。主线程读取当前任务的结果或错误后立即终止该 Worker，成功结果在终止之后才包装快照；浏览器不跨任务保留 Worker 求解缓存。`computeYarnSimulationData` 返回可 structuredClone 的普通数据；同步入口 `computeYarnSimulation` 仅在其外包装同一 `createSimulationSnapshot`，没有第二套算法。Node/Vite SSR 无 Worker 时保持原同步调用、dispatch 时序和求解缓存行为。Worker 创建失败或收到结果前触发加载 error 时，本次任务警告一次并同步计算一次；后续任务重新尝试新 Worker。正常任务错误按原方式报告并保持 pending，不发布部分结果。

| 事件 | 协调器 / 预览行为 |
|---|---|
| 计算输入改变 | 立即 pending；正在运行的 Worker 立即终止，取消任务不发布；150 ms 防抖后按最新输入发新任务。 |
| 颜色、贴图、缩放、翻面、工作区、查看纱线等外观改变 | 不终止、不发计算任务；pending 时不重绘旧快照，结果到达后按最新外观绘制。 |
| 结果或错误到达 | 任务序号及 Worker 实例必须匹配；读取消息后立即终止 Worker。成功时再包装快照并发布，错误时报告且保持 pending。runner 另检查计算版本，覆盖 Promise 结果已完成但发布回调前又编辑输入的竞态。 |
| 下一次计算 | 新建 Worker，不复用已完成任务的 Worker 或其求解缓存；Node 同步路径缓存不变。 |
| stopSimulation / 重新挂载 | 终止 Worker，取消防抖，丢弃未完成结果，释放渲染。 |
| 等待期间画面 | invalidate 只挂起渲染，不清空旧图；[Classic](../src/components/runSimulation.js) 由已有 opacity 0.35 变淡。[纱线表](../src/views/feedYarnTable.js)仍显示待更新与 `—`，不保留上一份求解数值。 |
| 切换工作台 / projectGeneration 改变 / 无可用快照或机器配置错误 | 沿用释放与清空逻辑，旧图不会跨工作台或项目冒充当前结果。 |

计算参数 referenceViewport 在发任务时量取，不作为计算触发条件。绘制仍在主线程，接收大结果时的反序列化、快照包装和 Canvas 绘制也仍有主线程开销。完整输入清单、错误规则和裁定原文见 [W1 任务书 §3.3、§8](W1_YARN_SIMULATION_WORKER_TASK.md)。面料纹理实验页仍只按纬平针计算，不读取三角座 / 排针；本轮补充明确脚注，显示平铺默认 8×8，范围保持 2～8。

第二次裁定的大范围浏览器验收已完成：300×300 改范围后连续修改 3 次纱长，四次计算全部完成且页面不崩溃；500×500 改范围的单次计算完成。全量 validate 53/53（含 golden-eval 7/7）及 build 通过，独立 Worker 产物为 `yarnSimulationWorker-0fe4bb3a.js`（44,909 bytes）。架构师已在同步版本复现 500×500 连续计算的内存耗尽，因此该既有问题及大范围绘制的主线程卡顿仅记录，不在 W1 扩大处理范围；本机本轮 500×500 绘制为 27.1 s。实测环境、分段耗时和证据口径见 [W1-1 执行结果](W1_1_RESULT.md)。

当前仍使用 `createSimulationSnapshot` 的原复制边界。300×300 的上述流程没有崩溃，未触发第二次裁定的条件方案；`simulationSnapshot.js`、原只读包装函数及其他调用方均未修改。

Pattern / Repeat、Needle Arrangement、Cam Program 保持独立。排针不改 Pattern；Cam 不向 Pattern 写机器结果。Simulation 消费 Adapter 输出，不解释 Cam/排针规则。软件 Feed 是 Cam 列的循环角色，course 按 `row % feedCount` 对应；与 SOP 的 96 个生产口如何对应仍待工艺确认。

## Layer 3：fabricForm

**FACT — R4 后的当前实现（2026-11-28）**：`fabricForm` 是独立的 T1 普通纬平针周期求解链。Machine Domain 负责从 Cam 和排针计算动作；二维仿真与 Layer 3 分别消费机器动作。R4 已将自由度块布局、通用求解核心与 T1 结果适配器分开；本轮没有改变物理模型、数值算法、二维渲染或 UI，也没有实现截面自由度、T2 氨纶或其他新物理。

```text
K/T/M 动作矩阵：resolveSingleJerseyOperations()   唯一机器动作权威
    ↓
topology/knitGraph.js::compileKnitGraph()        纯拓扑，无几何坐标
KnitGraph
    ↓
topology/discretize.js::discretizeKnitGraph()    消费 StitchTemplate
兼容既有接口的 topology 对象
    ↓
fabricFormInitialGeometry.js                   按模板 ID 关联种子曲线
Cell { positions, W, H, S, topology }
    ↓
solveFabricCell.js                             T1 校验、锁定、初值及报告选择
    ├─ model/t1PlainJerseyModel.js             T1 各项、约束与默认报告
    │    ├─ model/fabricModel.js               按登记顺序组合，提供 createLayout
    │    ├─ model/dofLayout.js                 块声明、缩放、平衡判据及命名索引
    │    └─ model/kernelView.js                内核局部向量 ↔ 全局布局
    ├─ solve/solveFabricModel.js               通用核心 ↔ constrainedOptimizer.js
    └─ model/t1Reporting.js                    将核心原始结果格式化为 T1 兼容结果
```

| 模块 | 职责与边界 |
|---|---|
| [compileKnitGraph](../src/fabricForm/topology/knitGraph.js) | 记录每路纱线的材料次序、K/T/M 动作、成圈与集圈弧，以及带整数周期偏移 `(p, q)` 的穿套引用。不含坐标、离散节点数或长度。 |
| [discretizeKnitGraph](../src/fabricForm/topology/discretize.js) | 消费图中的穿套关系和模板交叉签名，建立节点、边、弯曲连接及既有 topology 结构。当前仅接受全 K、每路单纱；T、M 和同路多纱仍抛出兼容的 `UNSUPPORTED_IN_STEP1` 错误。 |
| [StitchTemplate](../src/fabricForm/topology/stitchTemplates.js) | 保存 `stockinette-sabetta` 的交叉字 `[-1,-1,1,1]`、方向、相邻针偏移、交叉约定及种子出处。这些属于初值嵌入签名。 |
| [初始几何](../src/fabricForm/fabricFormInitialGeometry.js) | 以模板 ID 关联既有参考曲线，执行原有重采样与材料长度归一化。参考曲线数值和返回结构保持不变；种子仍须通过接触可行性检查。 |
| [FabricModel](../src/fabricForm/model/fabricModel.js) | `createFabricModel({ id, terms, constraints, blocks })` 按登记顺序组合能量项、约束、步长上界和只读诊断；通过同一 `createLayout(cell)` 向各回调提供布局上下文。梯度及 Jacobian 行须匹配全局布局长度；所有项均可行时，组合结果才可行。 |
| [T1 model](../src/fabricForm/model/t1PlainJerseyModel.js) | 依次登记 `bending`、`contact` 和 `segmentLength`，挂载默认 T1 报告适配器。导出 `T1_DOF_BLOCKS`、`createT1Terms()`、`createT1Constraints()` 供组合；包装层映射向量，原有物理内核保持不变。 |
| [DofLayout](../src/fabricForm/model/dofLayout.js) | `createDofLayout(cell, blocks = T1_DOF_BLOCKS)` 按声明顺序建立连续、有名字的块，校验长度、`scaleKind` 和平衡判据，提供 `pack`、`unpack`、`index`、`freeIndices`。默认仍为 positions、lattice 两块及 W/H/S 顺序；positions 仍为数组的数组。`freeIndices({ locked })` 只按 lattice 块的分量名解析，这是为兼容 T1 保留的；新块如果需要锁定分量，要另行设计。 |
| [solveFabricCell](../src/fabricForm/solveFabricCell.js) | T1 入口保留输入校验、锁定处理、初值和精确锁值回写；用 `model.createLayout(initial)` 与通用核心连接，选择 `model.reporting ?? createT1Reporting()` 格式化结果。省略 model 时创建默认 T1 model。 |
| [通用求解核心](../src/fabricForm/solve/solveFabricModel.js) | `solveFabricModel()` 按块缩放并检查全部块的收敛，调用未改动的优化器，返回终态、约束反力、各块平衡结果、步长保护计数及观察器状态。核心不读取 T1 项详情或 W/H/S；T1 报告保留原判据，并将额外块结果纳入最终状态。 |
| [内核视图](../src/fabricForm/model/kernelView.js) | `createKernelView(layout, blockNames, componentOrders)` 按块名和分量顺序校验映射；`scatter(local)` 将局部梯度或 Jacobian 行散射到全局，`gather(global)` 将全局方向收集为局部。使用 `set/subarray` 整块复制，保留 −0 和 NaN 字节，其余全局分量为 +0。 |
| [T1 结果适配器](../src/fabricForm/model/t1Reporting.js) | `createT1Reporting({ bendingTermId, contactTermId })` 提供 `createObserver(params)`、`formatInfeasible(raw, context)`、`formatResult(raw, context)`。按配置 id 读取项详情及诊断，保留 T1 能量分项、间隙、势垒、轨迹保护、返回键序和原算式。观察器记录可行初值及所有优化器试算，不记录终态重新求值。 |

**组织拓扑只在 `compileKnitGraph` 中解释。** 每根针持有自上次成圈以来累积的线圈与集圈弧；K 穿过全部持有项后重置为新线圈，T 追加集圈弧，M 保持持有项不变。离散化、初值、求解器和渲染不得各自重算这套规则。Cam 与排针如何产生 K/T/M，仍由 Machine Domain 唯一决定。

`createPlainJerseyTopology()` 保留原入口，内部依次调用机器动作计算、图编译和离散化；`replicatePeriodicCell()` 继续使用该入口。`evaluateFabricCell()`、`packFabricCell()` 和 `unpackFabricCell()` 的旧接口也保留。`solveFabricCell()` 的可选 model 可以组合 T1 各项、新块及新项，并提供自己的报告适配器；没有 reporting 时使用默认 T1 格式。**入口的参数校验、初值和锁定仍属于 T1**，默认报告仍要求配置 id 对应的 T1 项详情；通用核心解耦不等于入口已经支持任意无关物理模型。

后续扩展须有独立任务书，并遵守物理数据来源要求：

- **新增自由度块**：向 model 的 blocks 传入块声明，给出唯一 name、`length(cell)`、`read/write`，以及必填的 `scaleKind` 和 equilibrium；需要时声明 components、translation。`scaleKind` 为 length 或 dimensionless，平衡判据为 maxAbs 或带命名共轭映射的 conjugateLength。构造时拒绝未声明平衡判据的块；全部块进入优化器收敛及终态平衡检查，无须修改求解器或优化器。生产 T1 当前仍只有 positions、lattice 两块。
- **新增读写新块的能量项**：实现 `EnergyTerm` 并在 model.terms 登记，声明内核视图所需块名和分量顺序。局部梯度通过 scatter 进入全局布局；需要步长保护时，将全局方向 gather 后交给内核。`evaluate(cell, ctx)` 返回能量、长度为 `ctx.layout.size` 的梯度及 details，feasible 省略时为 true；能量和梯度仍按登记顺序累加。需要时提供 safeStep 和 diagnose，不复制已有 T1 各项。
- **新增结果格式**：给 model.reporting 提供 `createObserver(params)`、`formatInfeasible(raw, context)` 和 `formatResult(raw, context)`；观察器通过 observe 接收求值、通过 snapshot 提供状态。格式化使用核心返回的原始结果及各块平衡结果，不遗漏新增块的残差。T1 项仅改名时，可复用 `createT1Reporting({ bendingTermId, contactTermId })`。
- **新增约束**：实现并登记 `Constraint`，返回 values、jacobian 和 maxStrain。残差与 Jacobian 行按登记顺序拼接，局部行经内核视图 scatter 后遵循全局布局；当前 maxStrain 仍表示材料应变，扩展须遵守这些语义。
- **新增针法模板**：把交叉签名、约定和种子出处登记为模板，并关联所需种子曲线及相应离散、几何支持。当前离散器可以显式接收模板，但兼容入口和初始几何仍固定选择 `stockinette-sabetta`。模板接口本身不表示 T/M、多纱或罗纹几何已经可用。

**内核局部布局与模型全局布局约定**：`periodicCell.js`、`rodBending.js`、`periodicContact.js`、`yarnContact.js` 保留原有物理逻辑。内核向量约定为 `[positions(3N)..., W, H, S]`；其中 `3N+3` 长度、末尾 W/H/S 偏移是内核自身的接口，不限制 model 的全局块顺序。T1 包装层使用 `["positions", "lattice"]` 内核视图，散射梯度和每行 Jacobian、收集步长方向。details 保留原始内核对象及局部数组；因此报告中的 barrierGradient 按局部布局索引，约束反力按全局布局索引。新增块无需迁移或修改这些内核。

**R1 遗留项状态**：第 1 项“自由度布局硬编码”和第 2 项“求解器依赖 T1 详情”已由 R4 关闭；第 3 项“金标准绑定 Node v20.17 / win32 及重建基线流程”、第 4 项“金标准脚本默认归档路径写死”仍未处理。R4 使用显式 `--archive-dir`，没有修改金标准基线或默认路径。

验证入口包括 `validate:fabric-form-solver-math` 的 dofLayout/model 检查组、`validate:fabric-form-golden-eval`、`validate:fabric-form-topology-equivalence` 和单独执行的 `golden:fabric-form-solve`。完整求解比较仅排除 `diagnostics.elapsedMs` 和归档 runner 的顶层 closeout，其余完整 JSON 必须相同；任务范围、固定新增检查与停止条件见 [R4_DOF_DECOUPLING_TASK](R4_DOF_DECOUPLING_TASK.md)，历史重构任务见 [R1_REFACTOR_TASK](R1_REFACTOR_TASK.md)。

## Layer 4：fabricTexture

**FACT — T6a-3d 后的实现**：该层消费 T1 结果，不改求解节点、材料物理参数或机器动作。命令行与浏览器共用 [fabricTexturePipeline.js](../src/fabricTexture/fabricTexturePipeline.js)。已于 C2（2026-12-05，`e61e16a`）删除：二维 PBR + 2.5D 页。任务范围和后续裁定见 [T6A_FABRIC_TEXTURE_TASK](T6A_FABRIC_TEXTURE_TASK.md) §3、§10。

```text
已有 T1 结果 /（solveTextureInput() → solveFabricCell()）
    ↓ result { cell, params, metrics, status, ... }
buildCenterline() → 两面 bakeGeometry() → computeAmbientOcclusion()
    ↓ 可复用 geometry { centerline, faces, ao, timings }
已解码纱线材料 → normalizeYarnMaterial() → 纱线贴图采样
    + normalizeFuzzParameters() → generateYarnFibers() → bakeYarnFuzz()
    ↓ composeMaps() → encodePng() + metadata
    ├─ CLI：文件输出，可附审查着色图
    └─ 工作台：Canvas 预览 + zip 下载

材料参数 + 同一套外观/毛羽设置
    → 直纱中心线 → bakeYarnStrip() → 单根纱线 PBR + metadata
```

浏览器实际分工为三个独立的模块 Worker 任务：`geometry` 做求解、中心线、两面纱芯烘焙与 AO；`fabric` 复用几何做纱线采样、毛羽、合成和 PNG 编码；`yarn` 按需生成单根纱线。每次任务新建 Worker，完成或停止后终止；同一控制器不并行运行这些 Worker。主线程负责材料解析/图片解码、原图 alpha 判别与既有 V 范围识别、状态调度、Canvas 预览、zip 打包下载。任务书 §3.12 最初“主线程做合成”的安排已由 §10 的 T6a-3b 裁定替代。

| 模块 | 职责与边界 |
|---|---|
| [centerline.js](../src/fabricTexture/centerline.js) | 按材料边序和 Layer 3 的 `actualEdgeVector` 展开周期节点；向心 Catmull–Rom 精确过节点，采样间距不超过 `r/12`；也构造直纱。 |
| [bakeGeometry.js](../src/fabricTexture/bakeGeometry.js) | 半径 `d_e/2` 的密采样线段胶囊体解析求交，取最高面；记录高度、去切向分量的几何法线、覆盖、弧长、横向坐标及节点归属；逐个处理周期像。 |
| [ambientOcclusion.js](../src/fabricTexture/ambientOcclusion.js) | 16 方向、半径 `2·d_e` 的高度场遮挡；当前按几何切平面计算相对地平线角，非最初 §3.4 的水平面版本；毛羽不参加几何 AO。 |
| [yarnMaterial.js](../src/fabricTexture/yarnMaterial.js)、[boxPrefilter.js](../src/fabricTexture/boxPrefilter.js) | 纯数据材料规范化，纱芯/毛羽带、物理重复长度、去截面轮廓后的 normal/AO 细节、双线性采样及按输出分辨率做盒式预过滤；报告源图边界、各向异性等诊断。 |
| [yarnFuzz.js](../src/fabricTexture/yarnFuzz.js) | 扫描毛羽、带种子的生成纤维和绒光晕；每根纤维对每个像素只合成一次；扫描层、光晕每段连续经过各取最近的一个，首尾按 `periodicLatticeOffset` 相接。 |
| [composeMaps.js](../src/fabricTexture/composeMaps.js) | 纱芯和其上方最多 8 个毛羽片段按深度 over 合成；高度只来自纱芯；最终法线约束到可见半球；整数复制单元贴图。 |
| [png.js](../src/fabricTexture/png.js)、[metadata.js](../src/fabricTexture/metadata.js) | PNG 编码（`CompressionStream`、8/16 位）与单位、来源、面约定、诊断、局限的元数据；耗时与可重复比较的元数据分开返回。 |
| [fabricTexturePipeline.js](../src/fabricTexture/fabricTexturePipeline.js) | 共用求解/几何入口、面料烘焙与 `bakeYarnStrip`；可接受已有结果及缓存几何，不复制求解规则。 |
| [fabricTextureJobs.js](../src/fabricTexture/fabricTextureJobs.js)、[fabricTextureWorker.js](../src/fabricTexture/fabricTextureWorker.js) | 外观与直纱任务只回传导出文件、预览图和诊断；Worker 分派 geometry/fabric/yarn，转移结果 buffers。 |
| [workbenchPreview.js](../src/fabricTexture/workbenchPreview.js)、[review.js](../src/fabricTexture/review.js) | 工作台缩放/平铺及共用着色；毫米比例尺由工作台绘制；只消费已合成贴图，不解释针法和机器动作。 |
| [sourceImageAlpha.js](../src/fabricTexture/sourceImageAlpha.js)、[textureExport.js](../src/fabricTexture/textureExport.js) | 原图 alpha 判别与 zip 导出辅助；浏览器调度由 [fabricTextureWorkbench.js](../src/views/fabricTextureWorkbench.js) 承担。 |

### FT-2 结构几何贴图

`structureCenterlines.js` 将 FT-1c 的逐纱中心线接入共用 Catmull–Rom、精确胶囊烘焙与贴图合成。`structureTexturePipeline.js` 按每根纱的直径和纱线库材质生成两面 PBR 图，主纱沿用 T1 毛羽，裸氨纶添纱默认关闭毛羽。结构几何 +z 对应工艺正面，反面绕 y 轴旋转 180°，面符号也用于毛羽。`bake:structure-texture` 从项目包读取扫描资源并导出图像与独立来源元数据，`validate:fabric-structure-texture` 核对修改前记录的 T1 文件哈希、多纱面朝向、整数像素平移及逐纱材质周期，任务与审查入口见 [FT-2](FT2_STRUCTURE_TEXTURE_TASK.md)。

### T1 面、Physical UV 与输出约定

`technicalBack` 保持坐标、从 +z 看；`technicalFace` 先作 `(x,y,z) → (−x,y,−z)` 再从 +z 看，即从原坐标 −z 看工艺正面。两面均 +y 向上，第 0 行在最大 y，因此各自视角下左右互为镜像。单元像素数为 `round(W·pxPerMm) × round(H·pxPerMm)`，实际像素密度由整数像素数反算。`|S| ≤ 1e−6·W` 按矩形周期处理并记录原 S，超过则拒绝烘焙。

纱线图横向 U 沿弧长，纵向 V 横跨纱线；纱芯带映射到模型 `d_e`，扫描毛羽带映射到纱芯之外。`L_rep` 优先取资产的 `physicalRepeatLengthMm`；缺省由图像宽高、纱芯带宽和模型直径推导，属于推导值。实际采样用 `L_rep′ = L_s / max(1, round(L_s/L_rep))`，使一圈整数重复；U 周期、V 截断。原图法线支持 +Y/−Y 输入，逐行移除平均截面法线后叠加到几何法线；AO 使用去除行平均轮廓的比值细节。源纱线 height 图不消费。图像宽度不反推真实纱径；横向压缩、重复长度调整与源图边界不连续写入诊断。

| 面料贴图 | 编码与约定 |
|---|---|
| baseColor | RGB 8 位、sRGB，无光照；空白黑色；毛羽颜色不预乘 opacity。 |
| opacity | 灰度 8 位；纱芯为 1，毛羽为 over 后覆盖率；纱芯边缘不做抗锯齿。 |
| normal | RGB 8 位、OpenGL +Y 向图像上方；`round((0.5·n+0.5)·255)`，最终单位法线 z 下限 `2/255`；空白 `(128,128,255)`。 |
| height | 灰度 16 位大端；0/65535 对应该面的 `heightMinMm`/`heightMaxMm`；只含纱芯，无纱芯为 0。 |
| ambientOcclusion | 灰度 8 位；几何 AO × 纱线 AO 细节，再合成毛羽（片段 AO=1）；空白 0。 |
| roughness | 灰度 8 位；无源图用 0.8（外观假设），空白 255。 |
| metallic | 灰度 8 位；仅源材料有 metallic 图时输出。 |

文件名为 `<prefix>_<technicalFace或technicalBack>_<map>.png`，另有 `<prefix>_metadata.json`。`repeat=[kx,ky]` 仅整数复制，物理尺寸为 `kx·W × ky·H`。CLI 支持已有结果、现场求解、只出直纱；非 CONVERGED 结果仍可导出，状态必须显示并写入元数据。

单根纱线沿 +x、从 +z 看，U 按 `L_strip` 周期、V 不周期；默认长度 4 mm。总图高为内容高度的 3 倍，上下透明留白。输出 `<prefix>_yarn_*.png`，其中 baseColor 为 RGBA、height 为 8 位，opacity 合入 baseColor alpha；其余约定共用。元数据要求导入纱线库后将“物理重复长度”手动填为 `L_strip`；工作台不会自动写回纱线库。长毛羽可能使既有 `findYarnTextureVRange` 回退整图高度，界面/元数据记录该情况。

### 工作台任务生命周期

下表按 [fabricTextureWorkbench.js](../src/views/fabricTextureWorkbench.js) 的任务身份、缓存键与 `jobSequence` 记录。结构输入为纱长、每圈节点数、六项材料参数、分辨率；外观输入为纱线材料、法线约定、毛羽设置。离开工作台或更换项目都会销毁控制器、终止 Worker、清缓存并作废未完成回调。过期结果由序号和输入键阻止发布。旧预览与旧数值保留时以低透明度标注，不可当作新输入结果导出。

| 任务 | 何时开始 | 哪些改动使它终止或作废 | 等待时的预览、状态行与主按钮 | 停止入口 | 停止后恢复 |
|---|---|---|---|---|---|
| 求解与几何（计算流程） | 点“计算面料/重新计算”，且结构键无可用几何缓存 | 任一结构输入变动立即终止；外观、单纱长度变动不终止本阶段，后续取最新设置 | 计算进度卡片显示当前阶段和总耗时；有旧图时保留并淡化；状态为求解或纱芯与阴影；主按钮“停止计算” | 主按钮 | 点计算按钮；结构已回到缓存对应输入且外观也匹配时，可直接恢复已有完成状态，无新 Worker |
| 计算流程内的面料合成 | 几何就绪且材料读取完成；可复用几何 | 结构改动终止整个计算身份；外观改动终止当前合成并以最新设置防抖重排，保留 `calculating`；单纱长度变动也可终止当前任务后重排 | 仍为计算进度卡片，当前为合成两面贴图；等图片时状态“正在读取纱线贴图…”；旧图淡化；主按钮仍“停止计算” | 主按钮 | 有结构变动用“重新计算”；仅合成停止可用“重新合成”或计算按钮（是否可用取决于缓存键），复用当前几何 |
| 改外观后的面料合成 | 有当前几何和材料，外观修改后 120 ms 防抖 | 新外观终止并重排；结构修改终止并等待计算；单纱长度变动也经过任务终止/重排 | 有旧图时显示“正在按新设置更新…”胶囊，旧图淡化；状态先等待最新外观、后合成；主按钮保持蓝色“计算面料”，结构未变时不可用 | 预览区胶囊“停止” | 胶囊“重新合成”；或再次改外观触发新合成，不重新求解 |
| 单根纱线 | 进入纱线视图、点“生成”或导出纱线，且缓存缺失/过期；面料发布后才清除计算身份再做单纱 | 结构、外观、单纱长度变动终止；离开纱线视图不终止已运行的 yarn Worker，仅可取消尚在 waiting 的单纱请求 | 单纱进度卡片及已用时间；有旧单纱则保留淡化；状态“正在生成单根纱线贴图…”；主按钮不变为停止 | 单纱进度卡片“停止” | “重新合成”与空状态“生成”共用 `resumeComposition`；重新进入纱线视图也可恢复；已有当前面料时导出可按需生成 |
| 打包下载 | 点导出且面料当前、材料读取完成、phase=idle；单纱可先生成，非 1×1 面料先另启 fabric Worker | 结构、外观、单纱长度等经 `stopWork` 使任务序号失效；离页/换项目同样作废；已开始的 zip Promise 本身不被取消 | 预览保留；状态“正在打包…”；无打包进度卡片；主按钮保持通常文案，导出按钮禁用 | packing 本身没有停止入口 | 打包失败或结果作废后，在输入/结果有效且空闲时重新点导出；失效的旧 zip 不触发下载 |

“完成”状态行列出求解、纱芯与阴影、合成及已完成单纱的分段耗时。停止单纱后的“重新合成”和“生成”目前可能同时显示，这是同一恢复入口的两处呈现。预览平铺、面选择及导出平铺数属于查看/导出设置，不修改几何输入；非 1×1 导出的额外 fabric Worker 复用当前几何和已完成外观快照，随后才进入 packing。

### 第 3 → 4 层接口与局限

与 [ALGORITHM_DESIGN](ALGORITHM_DESIGN.md) 的“第 3 → 4 层接口”相比，T6a 是只读中心线与有效直径的第一版消费者：没有构造可变形截面或交付三角网格，网格相交检查不适用。圆截面胶囊体仅用于俯视烘焙，相邻纱线轻微重叠在最高面高度场中合并。毛羽属于外观层，不进入第 3 层受力、接触或长度计算。

以下六条与代码 `FABRIC_TEXTURE_LIMITATIONS` 一致，同时进入界面与元数据：

1. 仅普通纬平针、单纱、全成圈（T1），无集圈、无氨纶。
2. 线圈尺寸是未标定预测：与 Hossain 2025 对照，横密偏高约 6%–14%、纵密偏高约 10%–12%；纱长变化时尺寸变化偏小。
3. 纱芯截面按直径 d_e 的圆处理，相邻纱线在模型里有轻微重叠，贴图按俯视最高面合并。
4. 纱线 PBR 贴图沿纱长的重复长度略作调整，使每个线圈恰好重复整数次；纱线 height 图未使用。
5. 毛羽是外观模型：生成毛羽的参数是假设值，不是实测；毛羽不改变高度图，也不参与受力。
6. 材料参数默认值是假设值，不是实测。

元数据保存输入及原 provenance、求解状态和密度/克重、毫米尺寸、像素密度、视角/法线/高度约定、纱线来源与 UV 诊断、毛羽参数/种子和覆盖诊断。工作台结构输入、毛羽设置与结果仅存运行时，不写入项目包或纱线库。

## 网页端界面与共享控件（iOS v1）

规范在 [UI_STYLE_GUIDE.md](UI_STYLE_GUIDE.md)；图标在 [iosIcons.js](../src/ui/iosIcons.js)，由 `iconTile`、`glyph` 提供。面料纹理页、任务栏、Classic 2D 的三角座 / 排针页与纱线库、设置面板及新建确认框已完成迁移；U-3 的架构师浏览器复核记录见 [U1U2_CLASSIC2D_IOS_TASK.md](U1U2_CLASSIC2D_IOS_TASK.md) §10。新样式在 [styles.css](../styles.css) 的 `[data-ui="ios"]` 作用域内启用；全局 `* { margin: 0 }` 会覆盖模态 `<dialog>` 的默认居中，须为 dialog 自己写 `margin: auto`。导出弹窗仍保留原样式。

[view.js](../src/views/view.js) 组合任务栏、全局面板与工作区。Classic 2D 机器页由左侧预览设置 / 排针 / 可织性检查、中间三角与每路纱线表、右侧最终织物组成；纱线库由列表与详情组成。两页的 `#site` 分别使用 `ios-classic-site`、`ios-library-site` 和 `data-ui="ios"`。视图消费现有状态与计算结果，通过 action 修改输入，不复制 Machine Domain 或求解规则。

[最终织物区](../src/components/runSimulation.js)的“更多”菜单在开发模式下只有“结构线试验”，该开关获得焦点时可按 Alt+Shift+L；正式构建里菜单没有项，不显示“更多”按钮。

| 视图 / 共享模块 | 职责与边界 |
|---|---|
| [feedYarnTable.js](../src/views/feedYarnTable.js) | 合并每路纱线分配、输入方式、纱长 / 牵伸与模型求解反馈；消费 `getYarnLengthFeedbackRows()` 的当前结果。维护勾选路的界面状态，结构 revision 改变时清空；显示待分配纱线提示，并打开批量或求解详情面板。 |
| [knittabilityPanel.js](../src/views/knittabilityPanel.js) | 按 Cam、排针、machine、limits 的对象引用缓存 `checkSingleJerseyKnittability()` 结果；三角缺失或排针为空时不检查。按 code / locations / details 组装四语文字、统计和定位高亮，不用界面逻辑重算机器动作。 |
| [knittabilitySettingsSheet.js](../src/views/knittabilitySettingsSheet.js) | 六项机台值与工艺上限的编辑面板，通过 `setKnittabilitySetting()` 保存；空值表示未填。逐键更新时保留聚焦前值，非法中间输入恢复该值；设置只影响可织性检查。 |
| [yarnLengthBatchSheet.js](../src/views/yarnLengthBatchSheet.js) | “选纱线 → 设置纱长”两步流程：从领域函数读取候选、共同值与逐槽修改预览，确认时调用 `applyYarnLengthBatchByFeeds()`。面板保留错误与草稿；过期的分配结构拒绝提交并通知表格清空勾选。 |
| [yarnLengthDetailsSheet.js](../src/views/yarnLengthDetailsSheet.js) | 从同一反馈行读取目标、求解值、状态、应用情况、原因与模型可解范围；仅展示，不再次求解或保存旧结果。 |
| [yarnLibrary.js](../src/views/yarnLibrary.js) | 重写为列表 / 详情，复用原查询、资产与材质 action。选中资产只存视图状态；详情承载改名、分类、纯色、PBR 导入 / 替换 / 清除、物理重复长度、用路汇总与受保护的删除。“分配到路…”设置既有 `pendingYarnId` 后回机器页；`openYarnLibraryForAsset(id = null)` 供三角座 / 排针页纱线表定位详情。 |
| [iosControls.js](../src/ui/iosControls.js) | 共享 `iosDialog`、`iosMenu`、`iosSegment`、`iosStepper` 及针型配色。原生 dialog / popover 承担显示与键盘生命周期；菜单触发按钮带 `popovertarget`，再次触发会关闭。dialog 关闭时仅在原触发节点仍连接的情况下恢复焦点；组件不拥有业务状态。 |

### 可织性设置与按路批量纱长

- [knittabilitySettings.js](../src/domain/knittabilitySettings.js) 是独立纯模块：`DEFAULT_KNITTABILITY_SETTINGS` 深度冻结，`normalizeKnittabilitySettings()` 返回新对象。machine 中 `trackCount / needleCount / feederCount`、limits 中 `maxConsecutiveTucks / maxHeldCourses / maxFloatNeedles` 均只接受 `null` 或正安全整数；缺省整个字段时返回六项全未填，未知键丢弃，不填入假定机台值或工艺上限。
- [yarnLengthBatch.js](../src/domain/yarnLengthBatch.js) 在原有批量校验函数之外提供 `listYarnLengthBatchChoices()` 与 `planYarnLengthBatchByFeeds()`。前者按所选路的纱线 id 汇总槽位与共同输入；后者核对结构 revision、选择和数值，给出 before / after 修改计划，不修改 Cam。混合输入方式可由本次选择统一；没有目标纱线的路不改，同一纱线的每个槽位均处理。[applyYarnLengthBatchByFeeds](../src/actions/singleJerseyCamProgram.js) 在提交时重新规划并一次 dispatch，界面与 action 共用同一校验规则。

### U1+U2 验证入口

[package.json](../package.json) 当前登记 52 个 `validate:*` 检查，由 [validate.mjs](../scripts/validate.mjs) 枚举纳入全量验证。下列为检查覆盖范围，U-4 纯文档步骤未运行它们：

- [validate:u1u2-domain](../scripts/validate-u1u2-domain.mjs)：设置规范化、可织性结构化详情、导出 / 包 / 导入往返、新建复位、按路批量选择与规划、原子提交 / 拒绝、输入不可变性。
- [validate:classic2d-ios-ui](../scripts/validate-classic2d-ios-ui.mjs)：通过 Vite SSR 加载实际 Lit 模板并调用事件处理器，覆盖任务栏、SOP / 问题状态、定位、四语显示、批量流程、菜单键盘导航、新建空态、可织性设置输入、求解失败反馈和纱线库材质 / 分配 / 删除保护；另检查模板节点所有权和窄屏滚动选择器。该脚本不开浏览器，不替代浏览器尺寸与交互复核。

## 状态与持久化 — FACT

| 层 | 当前内容 | 保存边界 |
|---|---|---|
| Project facts | 预览针数/行数、YarnAsset、Cam/Feed assignments/targets、排针、Gauge、`knittabilitySettings` | `getProjectData()` 与 package 字段白名单 |
| Derived | Machine operations、几何、SolverResult、PreviewValidity、可织性检查结果、统计与缓存 | 不作为项目事实保存 |
| UI / runtime | pending Yarn、搜索、纱线库选中项、批量选择/草稿、`feedYarnStructureRevision`、面板状态 | 不作为项目事实保存 |

上述数据部分仍共处 `GLOBAL_STATE`；逻辑 ownership 不等于已经物理拆分 State。项目包沿用既有 `format=knitscape`、版本及 capability 选择规则，机器字段已可保存/导入。C1-1 按已批准裁定忽略旧组织内容；包中旧组织字段只在导出时生成兼容壳。纯 Pattern-only JSON 提示后不导入。新建经确认后清空机器设置与可织性检查设置、恢复 Gauge 32 与预览 48×60，保留 Yarn Library 及资源；撤销暂时移除。

`knittabilitySettings` 通过 [projectPackage.js](../src/actions/projectPackage.js) 的 `OPTIONAL_PROJECT_FIELDS` 纳入保存，未加到旧包必填的 `PROJECT_FIELDS`。`prepareProjectForSave()` 保存规范化后的六项；导入旧文件缺少该字段时恢复全部未填，字段非法则拒绝且不更新项目状态，新建也恢复全部未填。这个可选字段不提升项目版本、不新增 `requiredCapabilities`；它只为可织性检查提供输入，不改变机器动作或几何求解。

证据：[export 白名单](../src/actions/exporters.js)、[package](../src/actions/projectPackage.js)、[import / newPattern](../src/actions/importers.js)、[State revision](../src/state.js)。完整含 Cam 项目替换会重建运行时 revision，不能从导入文件恢复旧批量选择身份。

## 材质是另一条输入链 — FACT

```text
Feed.yarns[slot].yarnId → 项目 YarnAsset
    ↓ resolveYarnMaterial({ yarnAsset, legacyContext })
Asset 字段 / C1 共享固定备用材质 / 软件默认值
    ↓ resolveFeedYarnPlies()
逐纱 diameter profile → 几何与 Solver
color / diameter → Classic 2D 绘制（线宽 = 每针宽度 × 直径）
扫描 / PBR 贴图与 physicalRepeatLengthMm → 面料纹理页与结构贴图
```

二维工作流已有 Asset 可选 color/diameter、Metallic 和逐纱直径解析；不能只依据旧报告宣称这些能力仍完全缺失，也不能据此宣称物理标定已验收。`source` 标记 `ASSET / LEGACY_FALLBACK / DEFAULT` 是运行时选择来源，不是物理测量 provenance。默认 `0.24` 是未标定模型单位，真实 yarn diameter 为 **UNKNOWN**。

证据：[resolver](../src/domain/yarnMaterial.js)、[资产规范化](../src/domain/yarnLibrary.js)、[逐纱几何](../src/simulation/computeYarnSimulation.js)、[Classic 绘制](../src/simulation/classic2dRenderer.js)、[面料纹理工作台](../src/views/fabricTextureWorkbench.js)、[结构贴图](../src/fabricTexture/structureTexturePipeline.js)。Classic 2D 不使用贴图。C1 保留共享 resolver 与归一化函数；UI、coordinator 使用同一处固定主纱备用值，旧包自定义双纱参数不再作为输入。历史 Legacy 条件见 [LEGACY_MAP.md](LEGACY_MAP.md)。

## 当前能力上限 — FACT / UNKNOWN

- **FACT**：二维工作台的中心线是 XY，以 Canvas 分层绘制；翻面是层序/镜像展示。该工作台是 2D layered preview。[Classic 绘制](../src/simulation/classic2dRenderer.js)、[翻面展示](../src/components/runSimulation.js)
- **FACT**：二维工作台中的 tensionCN 可记录/保存，placement 字符串不选择独立 topology。独立 T1 `fabricForm` 已有弯曲、周期接触、段长约束和周期平衡求解；T6a 通过独立面料纹理工作台调用它，未接入旧二维路径工作台，也未增加氨纶、集圈几何或摩擦模型。
- **FACT**：Solver/UI 的周期化有限窗口平均，与完整 repeat 独立复算存在差异；`VALIDATED` 只检查当前软件结果与应用条件。[长度契约](YARN_LENGTH_CONTRACT.md)
- **FACT**：SOP-001 的 23/8 cm/100机针已确认是拆纱放松实测，牵伸倍率为 3.0；见 [长度契约](YARN_LENGTH_CONTRACT.md) 顶部生产确认。**UNKNOWN**：真实纱径、材料曲线、两纱实际路径与尚未确认的 Feed/负载关系及实物标定数据。

## 后续边界 — SUBJECTIVE / DESIGN DECISION

上文 Layer 3 是当前已经实现的 T1 计算链，Layer 4 已交付该链的 Physical UV、PBR 与毛羽烘焙消费者。更完整的 YarnSegment / YarnPath、可变形截面与 Yarn Mesh 仍属于后续设计，不能把二维内部 ProcessModel/YarnModel 图、模板接口或 T6a 高度场等同于完整公共网格接口已经实现。后续方向以 [NEXT_TASK](NEXT_TASK.md) 和相应任务书为准。

**PREDICTION**：有来源的材料与实物测量可能要求扩展模型和几何表示；当前 T1 平衡不预设等同于真实干燥放松状态，也不能保证只改材质或增加一个能量项就能复现实物布面。

取值、单位、来源、测量/推导原理、置信度、适用状态六项要求适用于全部物理输入；未知项保持 UNKNOWN。2026-10-17 的文档审计属于历史快照，见 [历史提交中的报告](https://github.com/newman655200/KnitScape/blob/24c51b908b00f0386c61b068f4242e1f5898bc6a/reports/doc-alignment-2026-10-17/REPORT.md)。

## FT-1b：交叉顺序模板与交叉跟踪松弛（2026-12-01）

`src/fabricGeometry/index.js` 的纯计算入口 `buildStructureGeometry({ project | camProgram + needleArrangement, size, yarnParameters, options })` 返回周期单元、每路主纱/添纱中心线、检查、轨迹和来源元数据。机器动作仅由 `resolveSingleJerseyOperations` 产生，穿套引用仅来自 `compileKnitGraph`；每路支持一根主纱或主纱加添纱，K/T/M 均支持，整针无 K 明确报错。尺寸和纱线物性必须由调用者提供来源记录，工艺纱长经既有解析器取得后只用于对照报告。

这条计算链是**交叉顺序模板 + 交叉跟踪松弛；几何构造，不是力学平衡**：给定 W/H，不约束到工艺纱长，采用圆形参考纱径。保留 FT-1 的 XY 与每针 48 点采样，主纱 z 由严格凸 QP 满足穿套及层级交叉顺序，添纱由主纱向反面偏移。模板和松弛后均按完整针位材料区间的 UOOU 签名检查串套，并用原 FT-1 z0 的 OOOO 作负对照；带号和不再作为通过条件。松弛包含 1.1 倍段长余量和逐交叉 z 间隙项，每步按材料位置一一跟踪交叉，记录新生、消失和翻转，结束时用完整枚举核对候选集。每步保留组织平移对称性，1×1 全 K 另投影镜像对称。

`fabricForm` 继续负责既有力学模型和平衡计算，`fabricTexture` 继续负责既有纹理烘焙；FT-1b 不修改、替代或接入这两条运行路径。`scripts/run-fabric-geometry-review.mjs` 和新 `scripts/lib/fabric-geometry-review.mjs` 只生成审查用周期高度场 PNG，未接 UI 或产品贴图链。运行 `npm run review:fabric-geometry -- --out <外部归档目录>`；`--case reference|loose|all-k`、`--kb 0.0002|0.002`，以及 `--project`、`--size`、`--yarn-parameters` JSON 文件覆盖输入。全量 `validate` 自动包含新增的 `validate:fabric-geometry`。高刚度仍要求全程翻转为 0，其他松弛指标超限按任务书保留为报告；任务与验收口径见 [FT-1b](FT1B_CROSSING_ORDER_TASK.md)，审查产物在 `docs/archive/ft1b-crossing-order-2026-12-01/`。

FT-1c 按模板局部刚度计算每点步长并对对称轨道取保守值，主档 k_b = 2e-3、对照档 k_b = 2e-4，验收增加稳定性谱检查、末步位移以及峰值与局部厚度报告，当前标准见 [FT-1c](FT1C_STABLE_STEP_TASK.md)。

FT-1d 将接触与间距验收改为段对段，纳入本路主纱与添纱的远段交叉并按跨边界材料坐标继承编号，所有新生与消失须由同上下关系的成对事件或本路主纱在上的单事件解释，身份与区间签名及旧采样点间距仅报告，模板、每点步长、主档刚度和对称投影不变，当前标准见 [FT-1d](FT1D_SEGMENT_CONTACT_TASK.md)。

FT-2b 在保留几何累加顺序与完整枚举验收的前提下采用逐对候选边界、每步排除、整数网格键及数组复用；结构贴图主纱与添纱默认关闭毛羽，显式 generated 保留原输出，默认原因记录为锦纶长丝的用户决定，详见 [FT-2b](FT2B_PERFORMANCE_TASK.md)。

## BL-0：结构中心线导出与 Blender 烘焙（试验）

- [export:structure-centerlines](../scripts/export-structure-centerlines.mjs) 导出毫米单位的 `structure.json`，包括周期单元、逐纱中心线采样 / 切向 / 弧长、分类、每条曲线的材质周期参数和几何报告，并原样复制项目包内扫描 PNG。
- `tools/blender/` 的六个文件分工：[bake_knit_texture.py](../tools/blender/bake_knit_texture.py) 生成纱管并用无界面 Cycles 渲染两面贴图；[compare_knit_texture.mjs](../tools/blender/compare_knit_texture.mjs) 做面统计、平移比较和 JS 对照图；[test_export_structure_centerlines.mjs](../tools/blender/test_export_structure_centerlines.mjs)、[compare_knit_texture.test.mjs](../tools/blender/compare_knit_texture.test.mjs) 检查导出与比较契约，[validate_bake.py](../tools/blender/validate_bake.py)、[validate_render.py](../tools/blender/validate_render.py) 检查 Blender 几何 / 编码及真实渲染。
- 对照图、元数据和 CLO 贴图组在 [BL-0 归档](archive/bl0-blender-bake-2026-12-03/REPORT.md)，审查记录见 [BL-0 任务书 §9](BL0_BLENDER_BAKE_TASK.md#9-执行记录codex-填写架构师审查意见原文追加在此)；完整本地产物在 `C:/Users/liuchen/Documents/KnitScape/archives/bl0-blender-bake-2026-12-03`。该试验没有接入页面；页面出图属于后续 FT-3，形式待用户反馈后确定。
