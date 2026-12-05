# KnitScape 当前功能与算法

核对日期：2026-12-05（Asia/Shanghai）；下方 10-17 HEAD 及软件审计为历史快照。本次更新范围见 [C2-2 任务书](C2_2_DOCS_TASK.md)。

2026-10-17 核对的 main HEAD：`7ababf264d495f6b96d4d66652c529424938ac4d`
当前主线：`main`

**FACT**：`2a1efc1`是历史主线起点，当前HEAD包含它；工作区另有已有未提交材料解析修改。以下当前行为以源码为准，历史实验另标报告来源。旧路线不属于当前主线。

**历史阶段记录（2026-11-20）**：10-20 SOP-001 工艺已确认，纱长已闭合（16 槽收敛）；当前关口是**三维算法重新设计**（2026-11-21 三维代码已全部移除，旧实现见 `fc56f2b`），见 [NEXT_TASK](NEXT_TASK.md)。旧的 `P0-C0` 阶段已过时。证据分类、物理数据来源六项原则和工艺七问见 [PROCESS_VALIDATION](PROCESS_VALIDATION.md)；当前路线以 [ROADMAP](ROADMAP.md) 为准。未知物性与测量方法不得猜默认值。

## 1. 项目当前定位

KnitScape 当前是一套面向 **单面纬编 / Single Jersey** 的浏览器端开发工具。

C1 已删除花型编辑，当前机器预览工作流如下，入口见 [runSimulation.js](../src/components/runSimulation.js)：

```text
排针
→ 三角座 Cam Program
→ Needle Type × Feed 机器动作
→ K/T/M 执行结果
→ 最终织物（Classic 2D）
```

另有面料纹理页，见 [§2.8](#28-面料纹理页)。

当前仍属于数字开发与机器逻辑模拟工具，不是 PLC 控制系统，也不是完整物理数字孪生。

## 2. 当前已实现功能

### 2.1 Pattern / Repeat 编辑

已于 C1 删除（2026-11-29）。花型编辑页、图库、组织图画布与编辑工具均已移除；机器执行继续使用独立的 K/T/M 数据，底层 Bimp 类型保留。

### 2.2 工作区

Classic 2D 只保留两个子页面：

- `machine`：三角座 / 排针，启动和导入后默认进入。
- `yarns`：纱线库。

任务栏工作区只有 Classic 2D 与面料纹理（实验）。左栏已取消，机器设置与最终织物占满 Classic 2D 宽度。设置面板只有语言；滚轮缩放方向固定，`deltaY < 0` 时放大，否则缩小。证据：[taskbar.js](../src/views/taskbar.js)、[settingsModal.js](../src/views/settingsModal.js)、[simulationPointerInteraction.js](../src/events/simulationPointerInteraction.js)。

最终织物区的“更多”菜单在开发模式下只有“结构线试验”；该开关获得焦点且机器预览存在时可按 Alt+Shift+L 切换。正式构建里菜单没有项，不显示“更多”按钮。证据：[runSimulation.js](../src/components/runSimulation.js)。

“机器与预览”在四个排针输入框之前，提供机号 G、预览针数、预览行数。启动与新建默认 48 × 60，编辑范围 5～300 整数（2026-11-30 起；500 × 500 会耗尽浏览器内存）；旧包的任意正整数范围原值导入。机号的数值、范围和统一校验不变。

新建先模态确认：确认后清空 Cam、排针和四个输入框，机号恢复 32，预览恢复 48 × 60，返回机器页；保留纱线库及资源。取消和 Esc 不改变项目。撤销已暂时移除，将另立任务实现。

### 2.3 Needle Arrangement

运行时字段：

```text
needleArrangementInputs: [string, string, string, string]
needleArrangement: number[]
```

输入规则：

- 无逗号/空格时按单字符 Needle Type 解析，例如 `1234 -> [1,2,3,4]`；
- 含逗号/空格时按完整正整数解析，例如 `1,12,3 -> [1,12,3]`；
- 四个输入框分别解析后按顺序拼接；
- 只允许正整数 Needle Type；
- 应用后写入 `needleArrangement`；
- 撤回只清空已应用 arrangement，不改 Cam Program。

针位取值使用循环：

```text
needleType = arrangement[position % arrangement.length]
```

### 2.4 Single Jersey Cam Program

运行时字段：

```text
singleJerseyCamProgram = {
  tracks: MachineOperation[][]
}
```

其中：

- 行 = Needle Type / Track；
- 列 = Feed；
- 单元格 = `K / T / M`；
- 第一次创建默认 `4 Track × 4 Feed`；
- 默认所有格为 `K`；
- Track、Feed 数量可动态调整；
- 点击格子循环切换操作。

Cam Program 允许任意正整数 Track/Feed 尺寸，不锁死 4×4。

### 2.5 Single Jersey Machine Domain

核心文件：

`src/domain/singleJerseyMachine.js`

核心函数：

```text
resolveSingleJerseyOperations(
  camProgram,
  needleArrangement,
  width,
  feeds
)
```

算法：

```text
for each feed
  for each needle position
    needleType = arrangement[position % arrangement.length]
    operation = camProgram.tracks[needleType - 1][feed % camFeedCount]
```

输出：

```text
MachineOperation[feed][position]
```

其中 MachineOperation 当前只允许：

```text
K / T / M
```

Domain 会拒绝：

- 空 Cam；
- 非矩形 Cam；
- 非 K/T/M；
- 空排针；
- 非正整数 Needle Type；
- Needle Type 超过 Track 数；
- 非法输出宽度或 Feed 数。

### 2.6 Machine → Simulation Adapter

`src/adapters/singleJerseySimulationInput.js` 将：

```text
K -> 0
M -> 2
T -> 3
```

转换为现有 `Bimp` simulation 输入。

当前机器执行结果不产生 Purl。

### 2.7 最终织物

已于 C1 删除（2026-11-29）：设计原稿预览与比较开关已移除。保留的“最终织物”由唯一机器链产生：

```text
singleJerseyCamProgram + needleArrangement
+ previewNeedleCount + previewCourseCount
→ createSingleJerseyExecutionInput()
→ resolveSingleJerseyOperations()
→ createSingleJerseySimulationInput()
→ 机器预览共享快照
```

Classic 2D 消费唯一机器快照。Cam 或排针未设置时预览为空；机器配置非法时继续显示配置错误。证据：[runSimulation.js](../src/components/runSimulation.js)、[simulationCoordinator.js](../src/components/simulationCoordinator.js)。

### 2.8 面料纹理页

面料纹理（实验）页使用 T1 求解结果生成正反面面料贴图；单根纱线贴图采用结果中的模型参数和当前材质，另行生成直纱贴图。两者均提供预览和 zip 导出。证据：[fabricTextureWorkbench.js](../src/views/fabricTextureWorkbench.js)、[fabricTexturePipeline.js](../src/fabricTexture/fabricTexturePipeline.js)。

材质使用纱线库的颜色、扫描 / PBR 图（颜色、法线、粗糙度、AO、金属度）、`physicalRepeatLengthMm` 与毛羽强度；高度图未参与合成。证据：[fabricTextureWorkbench.js](../src/views/fabricTextureWorkbench.js)。

结构几何（FT-1～FT-2b）、结构贴图和 Blender 烘焙目前只有命令行入口，尚未接入页面；页面导入链见 [view.js](../src/views/view.js) 与 [index.js](../src/index.js)，命令见 [package.json](../package.json)。详细链路见 [Layer 3](ARCHITECTURE.md#layer-3fabricform)、[Layer 4](ARCHITECTURE.md#layer-4fabrictexture) 与 [FT-2](ARCHITECTURE.md#ft-2-结构几何贴图)。

## 3. 实际运行架构

```text
needleArrangement + singleJerseyCamProgram + 预览范围
→ resolveSingleJerseyOperations()
→ K/T/M matrix
→ createSingleJerseySimulationInput()
→ simulationCoordinator
→ Classic 2D 消费机器计算结果
```

Machine Domain 与 Simulation 之间通过 adapter 连接；Simulation 不自行解释 Cam / Needle 规则。预览范围变化沿现有结果作废与重算路径处理。证据：[singleJerseySimulationInput.js](../src/adapters/singleJerseySimulationInput.js)、[simulationCoordinator.js](../src/components/simulationCoordinator.js)、[runSimulation.js](../src/components/runSimulation.js)。

## 4. 核心数据结构

```text
needleArrangementInputs: [string, string, string, string]
needleArrangement: number[]

singleJerseyCamProgram = {
  tracks: MachineOperation[][]
}
```

预览范围是项目事实 `previewNeedleCount / previewCourseCount`；旧 `chart/repeats/yarnPalette/yarnSequence/yarnPlies` 编辑状态已删除。包内 width/height 保存预览范围，其余旧组织字段仅为写出时生成的兼容壳。

## 5. 已实现算法

- Needle Arrangement：按针位循环取 Needle Type；
- Cam Program：按 Feed 循环取对应 Cam 动作；
- Machine Domain：`Needle Type × Feed → K/T/M`；
- Adapter：`K -> 0`、`M -> 2`、`T -> 3`，转换成现有 Bimp simulation 输入；
- 纱线路径计算与二维纱长估算算法继续保留，材质资源与面料纹理链仍保留。证据：[computeYarnSimulation.js](../src/simulation/computeYarnSimulation.js)、[fabricTextureWorkbench.js](../src/views/fabricTextureWorkbench.js)。

已于 C2（2026-12-05，`e61e16a`）删除：二维路径 UV ribbon 渲染链。Repeat 编辑与组织图生成已于 C1 删除。见 [C2 删除任务](C2_1_DELETE_TASK.md)、[C1 删除任务](C1_PATTERN_REMOVAL_TASK.md)。

## 6. 技术栈与开发方式

- 浏览器端 JavaScript；
- Vite；
- lit-html；
- D3；
- Canvas；
- Node 脚本做结构、领域和回归验证。证据：[package.json](../package.json)、[classic2dRenderer.js](../src/simulation/classic2dRenderer.js)。

开发必须从 `main` 继续，并遵守 `AGENTS.md`。

## 7. 软件基线与验证边界

**FACT**：P0已建立SolverResult、PreviewValidity、合法/非法输入保护、明确Clear、UNREACHABLE_TARGET、Feed×Yarn独立目标、批量目标原子预检及feedYarnStructureRevision保护。当前仓库有相应regression validators。

历史 [P0 Final Audit](../reports/p0-final-audit/FINAL_REPORT.md) 为CONDITIONAL PASS，[baseline报告](../reports/p0-baseline-20261007-210704/BASELINE_REPORT.md) 指向当前HEAD，记录36/36；后续 [geometry gap审计](../reports/real-sop-geometry-gap-audit-2026-10-16/REPORT.md) 记录37/37及build通过。本轮文档工作没有重跑npm或浏览器，不把历史结果称为本轮PASS。

**UNKNOWN / PENDING PROCESS CONFIRMATION**：这些软件验证没有证明真实工厂23/8与当前Solver测量定义一致，没有完成真实机台精度标定。当前VALIDATED仅是模型窗口数值目标成功并应用。[四类验证](PROCESS_VALIDATION.md)

## 8. 当前明确未实现

- 双面机 / 罗纹 / 双罗纹机器 Domain；
- PLC 或设备控制；
- 真实三维材料力学、碰撞和织造动力学；
- 经过实物标定的生产级送纱量模型。

**FACT**：机器配置持久化已有实现，不能继续列为未开发。当前优先缺口是测量契约与工艺确认；当前模型内部窗口与完整repeat存在差异，不能跳到生产级校准。

## 9. 理论与使用边界

当前机器执行层是离散 K/T/M 逻辑模型；当前机器预览是 Classic 2D 分层纱线路径预览。证据：[singleJerseyMachine.js](../src/domain/singleJerseyMachine.js)、[classic2dRenderer.js](../src/simulation/classic2dRenderer.js)。

因此：

- 可以用于验证排针与 Cam Program 的逻辑关系；
- 可以查看三角与排针对应的机器组织结果；
- 不能把当前预览当作真实机台动力学结果；
- 当前纱长读数属于几何估算，未经实物标定不能直接用于生产设定。

## 10. 外观与纱线模拟

色纱 / 逐行配色、双纱参数、左栏“当前纱长”基础读数已于 C1 删除（2026-11-29）。见 [C1 删除任务](C1_PATTERN_REMOVAL_TASK.md)。

保留：纱线库及 Feed 分配、扫描 / PBR 资源、Classic 2D Canvas 绘制、正反面、缩放/平移、机号及目标纱长求解。证据：[yarnLibrary.js](../src/views/yarnLibrary.js)、[feedYarnTable.js](../src/views/feedYarnTable.js)、[runSimulation.js](../src/components/runSimulation.js)、[classic2dRenderer.js](../src/simulation/classic2dRenderer.js)。

已于 C2（2026-12-05，`e61e16a`）删除：PBR + 2.5D 页、纹理性能模式、调试面板、代码定位模式（`?codeGuide=1`）、机器动作演示、反向滚动设置、Electron 桌面安装包、deploy 发布脚本。见 [C2 删除任务](C2_1_DELETE_TASK.md)。

机器预览每路采用分配纱线库资产的颜色与直径，贴图只由面料纹理页和结构贴图使用。未分配或资产缺色/直径时，最终织物、面料纹理和纱线库预览共用固定备用主纱：`DEFAULT_YARN_COLOR`、直径 0.24 模型单位（不是毫米）、`lengthScaleY=1`、`enabled=true`、`texture=null`。这是软件显示默认值，来源为既有默认常量，无实测依据；适用于预览备用材质，不能作为真实纱径测量值。证据：[yarnMaterial.js](../src/domain/yarnMaterial.js)、[classic2dRenderer.js](../src/simulation/classic2dRenderer.js)、[fabricTextureWorkbench.js](../src/views/fabricTextureWorkbench.js)、[structureTexturePipeline.js](../src/fabricTexture/structureTexturePipeline.js)。

非 SOP 旧项目中自定义双纱外观、行配色及倍数被忽略，打开后外观可能改变，不迁入纱线库。指定 `public/current-SOP.knitscape` 机器预览输入由删除前冻结的精确基准保护。

当前 Classic 2D 分层路径预览不代表真实三维受力、碰撞或织造动力学。证据：[classic2dRenderer.js](../src/simulation/classic2dRenderer.js)。

## 11. 当前数据主线

```text
needleArrangement ────────┐
singleJerseyCamProgram ───┼→ resolveSingleJerseyOperations()
预览针数 / 预览行数 ──────┘             ↓
                                 K/T/M matrix
                                      ↓
                          createSingleJerseySimulationInput()
                                      ↓
                          机器计算快照 / Classic 2D
Feed.yarns → YarnAsset → 共享材质解析 ───┘
```

面料纹理实验使用独立已批准的 T1 算法链；C1 仅将其备用材质来源改为上述共享固定值。机器链与独立纹理链见 [runSimulation.js](../src/components/runSimulation.js)、[yarnMaterial.js](../src/domain/yarnMaterial.js)、[fabricTextureWorkbench.js](../src/views/fabricTextureWorkbench.js)。

## 12. JSON 当前边界

**FACT**：当前实际导出为 `getProjectData()` → `createProjectPackage()` → `.knitscape` 项目包，支持读取包或JSON。导出白名单保存：

```text
width
height
repeats
yarnPalette
yarnSequence
yarnPlies
yarnLibrary
singleJerseyCamProgram
needleArrangement
needleArrangementInputs
machineGauge
```

不保存运行时派生/交互数据：

```text
yarnLengthSolverResults
previewValidity
feedYarnStructureRevision
batch selection / pending / draft
```

源码证据：[exporters](../src/actions/exporters.js)、[package](../src/actions/projectPackage.js)、[importers](../src/actions/importers.js)。格式 version 2 / 3 与纱长 capability 分流不变。旧包照常校验结构、资源、机器与纱长；width/height 映射为预览范围，旧 repeats / palette / sequence / plies 内容被忽略，不再归档旧设计。

新版输出 width/height 为预览范围，旧组织字段写入全 K 的 1×1 repeat（pos=[0,0]，area=[width,height]）、单色调色板、height 个全零行序列和 DEFAULT_YARN_PLIES 副本，供旧版读取；这些字段不作为运行时权威。既无 Cam 字段也无 yarnLibrary 的纯花型 JSON 不导入，显示提示且保持状态不变。

## 13. 当前明确不采用的旧方向

以下方向已废弃，不允许重新引入：

- 用排针直接改 Pattern；
- 旧 `Needle Execution` / `arrangedChart` 并行层；
- 将 Needle Type 当作针法；
- 将 Repeat 尺寸绑定为排针长度；
- 在 Simulation 内重新实现 Cam / Needle 业务规则；
- KnitScape V2 的 L0–L6 另一套主线。

## 14. 核心源码位置

| 文件 | 当前职责 |
|---|---|
| `src/state.js` | 全局运行时状态 |
| `src/views/needleArrangementBar.js` | 机号 / 预览范围与四框排针 UI |
| `src/simulation/needleArrangementOverlay.js` | 排针解析/格式化/循环取值 |
| `src/actions/singleJerseyCamProgram.js` | Cam 创建、尺寸、编辑、删除 |
| `src/views/singleJerseyCamProgramEditor.js` | Cam UI |
| `src/domain/singleJerseyMachine.js` | Cam + Needle → K/T/M 纯领域逻辑 |
| `src/components/singleJerseyExecutionInput.js` | 机器 Domain 调用入口 |
| `src/adapters/singleJerseySimulationInput.js` | K/T/M → Bimp |
| [src/components/runSimulation.js](../src/components/runSimulation.js) | 唯一机器快照与 Classic 2D 预览调度 |
| [src/simulation/classic2dRenderer.js](../src/simulation/classic2dRenderer.js) | 按解析后的颜色、直径与层序绘制 Classic 2D Canvas 路径 |
| [src/views/fabricTextureWorkbench.js](../src/views/fabricTextureWorkbench.js) | 面料纹理页的 T1 计算、材质加载、贴图预览与 zip 导出 |
| `src/actions/exporters.js` | 当前项目导出 |
| `src/actions/importers.js` | 当前项目导入 |

## 15. 后续顺序

**SUBJECTIVE / DESIGN DECISION**：替代旧“持久化P0→差异P1→机器参数P2”顺序，当前统一路线：

```text
P0软件基线 ✓ → PROCESS CONFIRMATION GATE ✓（10-20）→ P0-C1 纱长 ✓（16 槽收敛）
→ 三维几何（xyz Centerline / Yarn Mesh；2026-11-21 代码已移除，算法重新设计中）
→ Physical UV/PBR → Real Fabric Calibration
→ Conditional Relaxation/Contact → Fuzz/High Fidelity
```

详细允许项、禁令及答案分支见 [NEXT_TASK](NEXT_TASK.md) / [ROADMAP](ROADMAP.md)。本轮不进入下一阶段开发。

## 16. 当前纱长、材质与真实SOP

**FACT**：SOP资料为Single Jersey、32英寸、32G、3216针、1234、4×8 Cam、N6/W(6040)23cm/100针、20D LOW 8cm/100针、张力记录5/4cN。保存项目是30×40主纱版，没有20D assignment，张力仍null；张力字段可记录但不作用于geometry。[SOP证据与七问](PROCESS_VALIDATION.md)

**FACT**：当前Solver测量横向周期化窗口、平均同Feed全部有限course，含顶边。原30×40主纱Feed8软件值22.999733873，内部完整4针循环独立诊断约24.077277996cm/100针；23.7016属于32×40 comparison。二者不是同一数学口径，full-repeat也不是已确认生产authority。[完整定义](YARN_LENGTH_CONTRACT.md)

**FACT**：当前工作区有Asset可选color/diameter、统一resolveYarnMaterial、逐纱diameter profile及Metallic通路；旧报告“Asset没有字段/Metallic不支持”描述的是较早快照。本轮不续做或验收该未提交功能。[ownership](DOMAIN_AUTHORITY.md)、[Legacy条件](LEGACY_MAP.md)

**FACT / UNKNOWN**：PBR原图有五张2172×724 PNG，无内嵌pHYs；2400DPI来自用户扫描说明。仅在原图未重采样且DPI为真实采集DPI时，横向纹理physicalRepeat=2172/2400×25.4=22.987mm。真实yarn diameter仍UNKNOWN，不能由图高、透明区域、20D或肉眼推出。
