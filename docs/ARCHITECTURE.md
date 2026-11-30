# KnitScape 当前架构与边界

核对日期：2026-11-29（Asia/Shanghai）。**FACT**：分支 `main`；本次 Layer 4 与界面生命周期代码核对基线为 T6a-3d 提交 `e2174be8f605ae5eabb97a385cde622a0db4f4a0`。Layer 3 保留 R4 后的说明；历史报告的 HEAD、工作区状态和验收结果仍只代表各自记录时点。本轮 T6a-4 为纯文档，不运行 validate/build。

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
Pattern / Repeat → generateChart() → chart → 排针前 simulate()

Needle Arrangement + singleJerseyCamProgram.tracks
    ↓ createSingleJerseyExecutionInput() 调用
resolveSingleJerseyOperations()                 ← 唯一机器动作计算
    ↓ K/T/M 矩阵
createSingleJerseySimulationInput()             ← K/M/T → 0/2/3
    ↓
runSimulation() 调度排针后 simulate()
    ↓
Pattern / ProcessModel / YarnModel → XY 路径模板
    ↓ 每 Feed × Yarn 的有界 loopHeight 求解、成功路径应用
分层 ribbon / stroke → front / mid / back → Canvas / WebGL
```

入口与证据：[Machine Domain](../src/domain/singleJerseyMachine.js)、[调用包装](../src/components/singleJerseyExecutionInput.js)、[Adapter](../src/adapters/singleJerseySimulationInput.js)、[调度](../src/components/runSimulation.js)、[Simulation](../src/simulation/yarnSimulation.js)。调用包装先调用 Domain，再将其输出交给 Adapter；不能把文件依赖列表误读为第二套执行逻辑。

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

**FACT — T6a-3d 后的实现**：该层消费 T1 结果，不改求解节点、材料物理参数或机器动作。命令行与浏览器共用 [fabricTexturePipeline.js](../src/fabricTexture/fabricTexturePipeline.js)；二维 PBR + 2.5D 页仍是原有二维路径渲染。任务范围和后续裁定见 [T6A_FABRIC_TEXTURE_TASK](T6A_FABRIC_TEXTURE_TASK.md) §3、§10。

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

### 面、Physical UV 与输出约定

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

## 网页端界面风格（iOS v1，逐页迁移）

规范在 [UI_STYLE_GUIDE.md](UI_STYLE_GUIDE.md)；图标在 [iosIcons.js](../src/ui/iosIcons.js)，由 `iconTile`、`glyph` 提供。新样式只写在 [styles.css](../styles.css) 末尾以 `[data-ui="ios"]` 开头的一段，页面根元素加 `data-ui="ios"` 后启用。目前只有面料纹理页迁移。全局 `* { margin: 0 }` 会覆盖模态 `<dialog>` 的默认居中，须为 dialog 自己写 `margin: auto`。用户于 2026-11-29 决定：下一批：任务栏（U1）与 Classic 2D 的三角座 / 排针、纱线库（U2）。先出效果图，再写任务书；本文不表示该批已实现。

## 状态与持久化 — FACT

| 层 | 当前内容 | 保存边界 |
|---|---|---|
| Project facts | 预览针数/行数、YarnAsset、Cam/Feed assignments/targets、排针、Gauge | `getProjectData()` 与 package 字段白名单 |
| Derived | Machine operations、几何、SolverResult、PreviewValidity、统计与缓存 | 不作为项目事实保存 |
| UI / runtime | pending Yarn、搜索、批量选择/草稿、`feedYarnStructureRevision`、面板状态 | 不作为项目事实保存 |

上述数据部分仍共处 `GLOBAL_STATE`；逻辑 ownership 不等于已经物理拆分 State。项目包已有 `format=knitscape, version=2`，机器字段已可保存/导入。C1-1 按已批准裁定忽略旧组织内容；包中旧组织字段只在导出时生成兼容壳。纯 Pattern-only JSON 提示后不导入。新建经确认后清空机器设置、恢复 Gauge 32 与预览 48×60，保留 Yarn Library 及资源；撤销暂时移除。

证据：[export 白名单](../src/actions/exporters.js)、[package](../src/actions/projectPackage.js)、[import / newPattern](../src/actions/importers.js)、[State revision](../src/state.js)。完整含 Cam 项目替换会重建运行时 revision，不能从导入文件恢复旧批量选择身份。

## 材质是另一条输入链 — FACT

```text
Feed.yarns[slot].yarnId → 项目 YarnAsset
    ↓ resolveYarnMaterial({ yarnAsset, legacyContext })
Asset 字段 / C1 共享固定备用材质 / 软件默认值
    ↓ resolveFeedYarnPlies()
逐纱 diameter profile → 几何与 Solver
color / PBR / physicalRepeatLengthMm → 绘制与 UV
```

二维工作流已有 Asset 可选 color/diameter、Metallic 和逐纱直径解析；不能只依据旧报告宣称这些能力仍完全缺失，也不能据此宣称物理标定已验收。`source` 标记 `ASSET / LEGACY_FALLBACK / DEFAULT` 是运行时选择来源，不是物理测量 provenance。默认 `0.24` 是未标定模型单位，真实 yarn diameter 为 **UNKNOWN**。

证据：[resolver](../src/domain/yarnMaterial.js)、[资产规范化](../src/domain/yarnLibrary.js)、[材质适配](../src/simulation/yarnTextureBrush.js)、[逐纱几何](../src/simulation/yarnSimulation.js)。C1 保留共享 resolver 与归一化函数；UI、coordinator 使用同一处固定主纱备用值，旧包自定义双纱参数不再作为输入。历史 Legacy 条件见 [LEGACY_MAP.md](LEGACY_MAP.md)。

## 当前能力上限 — FACT / UNKNOWN

- **FACT**：二维工作台的中心线是 XY，WebGL 顶点为 `vec2` 且 Z=0；翻面是层序/镜像展示。该工作台是 2D layered preview。[shader](../src/simulation/yarnUvWebglRenderer.js)
- **FACT**：二维工作台中的 tensionCN 可记录/保存，placement 字符串不选择独立 topology。独立 T1 `fabricForm` 已有弯曲、周期接触、段长约束和周期平衡求解；T6a 通过独立面料纹理工作台调用它，未接入旧二维路径工作台，也未增加氨纶、集圈几何或摩擦模型。
- **FACT**：Solver/UI 的周期化有限窗口平均，与完整 repeat 独立复算存在差异；`VALIDATED` 只检查当前软件结果与应用条件。[长度契约](YARN_LENGTH_CONTRACT.md)
- **FACT**：SOP-001 的 23/8 cm/100机针已确认是拆纱放松实测，牵伸倍率为 3.0；见 [长度契约](YARN_LENGTH_CONTRACT.md) 顶部生产确认。**UNKNOWN**：真实纱径、材料曲线、两纱实际路径与尚未确认的 Feed/负载关系及实物标定数据。

## 后续边界 — SUBJECTIVE / DESIGN DECISION

上文 Layer 3 是当前已经实现的 T1 计算链，Layer 4 已交付该链的 Physical UV、PBR 与毛羽烘焙消费者。更完整的 YarnSegment / YarnPath、可变形截面与 Yarn Mesh 仍属于后续设计，不能把二维内部 ProcessModel/YarnModel 图、模板接口或 T6a 高度场等同于完整公共网格接口已经实现。后续方向以 [NEXT_TASK](NEXT_TASK.md) 和相应任务书为准。

**PREDICTION**：有来源的材料与实物测量可能要求扩展模型和几何表示；当前 T1 平衡不预设等同于真实干燥放松状态，也不能保证只改材质或增加一个能量项就能复现实物布面。

取值、单位、来源、测量/推导原理、置信度、适用状态六项要求适用于全部物理输入；未知项保持 UNKNOWN。2026-10-17 的文档审计属于历史快照，见 [历史提交中的报告](https://github.com/newman655200/KnitScape/blob/24c51b908b00f0386c61b068f4242e1f5898bc6a/reports/doc-alignment-2026-10-17/REPORT.md)。
