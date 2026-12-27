# KnitScape 代码冗余与重复审查

2026-12-27 · 审查基线 [main · 7fdb5b4](https://github.com/newman655200/KnitScape/commit/7fdb5b49313fe32eef1872ec960372873467a989) · **待 Claude 审查并出任务书**

## 给架构师的交接

请 Claude 先审第 1 项。旧窗口重命名后会拿到另一窗口保存的版本号，随后用旧内容覆盖新文件。建议把这个问题单独立项。请另行裁定是否同时收紧历史上接受过的保存框覆盖行为。第 2 项涉及项目包兼容，建议独立处理。

以下均为审查建议，优先级由用户决定。请按 [AGENTS.md §8](https://github.com/newman655200/KnitScape/blob/7fdb5b49313fe32eef1872ec960372873467a989/AGENTS.md?plain=1#L94-L100) 在 `docs/` 下为获准的工作编写任务书，明确范围、禁止事项、验收、停止条件和回报格式。本报告只交接证据和待裁定事项，未启动功能开发，也未变更 [当前任务记录](NEXT_TASK.md)。

| 建议顺序 | 对应发现 | 决策依据 |
|---|---|---|
| P0 数据与兼容性 | 1、2 | 已复现旧窗口覆盖新文件、合法部分预览包进不了面料页 |
| P1 重复计算 | 3、4、5 | 先处理隐藏绘制。几何复用涉及现有刷新约定，需另行裁定 |
| P2 清理候选 | 6、7、8 | 先核对 139 行和 1 项依赖。Font Awesome 受内网验证约束，另 203 行有保留背景 |
| P3 维护成本 | 9 至 13 | 结合后续相关改动合并重复逻辑、校准交接文档 |

本次审查以单人单机为主要场景，额外检查多个窗口同时打开同一文件时的行为。独立审核智能体只读复核了源码、任务书和证据，提出了重命名风险并缩小了清理范围。Codex 在隔离副本中完成复现，复核方随后校对了操作顺序、计时边界和清单。

## 一、已复现的功能问题

### 1. 重命名后，旧窗口可无警告地覆盖新文件

**复现方法**　用本机服务在独立 Projects 目录内放入仓库 [SOP 样例](https://github.com/newman655200/KnitScape/blob/7fdb5b49313fe32eef1872ec960372873467a989/public/current-SOP.knitscape) 的副本，命名为 Demo。三个独立浏览器上下文 A、B、C 从项目管理打开同一文件。表中针数均取自每步后重新读出的磁盘项目包。

| 步骤 | 操作 | 请求结果 | 磁盘预览针数 |
|---|---|---|---:|
| 1 | 三个窗口打开 Demo。A 将预览针数改为 43，保留未保存状态 | 无写入 | 48 |
| 2 | B 改为 57，点顶栏保存 | 200，带打开时的版本 | 57 |
| 3 | C 改为 43，点顶栏保存，作为对照 | 409，旧版本被拦截 | 57 |
| 4 | A 在项目管理中将 Demo 改名为 Demo2，关闭管理窗口 | 200，A 的界面仍显示 43 | 57 |
| 5 | A 点顶栏保存 | 200，未警告，使用了 B 的版本 | **43** |

**原因**　[项目管理](https://github.com/newman655200/KnitScape/blob/7fdb5b49313fe32eef1872ec960372873467a989/src/views/projectsDialog.js#L206-L209) 在重命名前后都以 `checkModifiedAt: false` 识别当前项目。[会话更新](https://github.com/newman655200/KnitScape/blob/7fdb5b49313fe32eef1872ec960372873467a989/src/actions/projectSession.js#L77-L94) 把 [服务返回的磁盘时间](https://github.com/newman655200/KnitScape/blob/7fdb5b49313fe32eef1872ec960372873467a989/tools/local-service/projects.mjs#L313-L314) 写入会话。A 没有读入 B 的内容，却带着 B 的 `expectedModifiedAt` 发出保存请求，因此通过了 [服务版本检查](https://github.com/newman655200/KnitScape/blob/7fdb5b49313fe32eef1872ec960372873467a989/tools/local-service/projects.mjs#L247-L252)。

**另一个已知时间窗**　A 按 Ctrl+S 打开保存框，B 在 A 确认前保存 57，A 随后确认会将 43 写回。[顶栏直接保存](https://github.com/newman655200/KnitScape/blob/7fdb5b49313fe32eef1872ec960372873467a989/src/views/saveProjectDialog.js#L19-L43) 发送预期版本，[保存对话框](https://github.com/newman655200/KnitScape/blob/7fdb5b49313fe32eef1872ec960372873467a989/src/views/saveProjectDialog.js#L73-L104) 可以仅发送 `overwrite=1`。[FT-3-2a 的裁定](https://github.com/newman655200/KnitScape/blob/7fdb5b49313fe32eef1872ec960372873467a989/docs/FT3_2A_TOPBAR_PROJECTS_TASK.md?plain=1#L518) 曾按单人单机场景接受这个时间窗。上表重命名路径全程使用顶栏保存，独立于这项裁定。

**建议 Claude 裁定**　重命名时，预期版本应当与实际读入或成功保存的内容保持一致。若版本不同，保护磁盘上的 57 和 A 未保存的 43，允许用户另存或重新加载。保留无冲突时的正常保存、仅改大小写的重命名及现有入口。若一并修改对话框策略，需明确用户确认覆盖的是哪个版本。

**验证缺口**　现有 [保存与同名冲突检查](https://github.com/newman655200/KnitScape/blob/7fdb5b49313fe32eef1872ec960372873467a989/scripts/validate-project-session-ui.mjs#L200-L239) 和 [重命名检查](https://github.com/newman655200/KnitScape/blob/7fdb5b49313fe32eef1872ec960372873467a989/scripts/validate-project-session-ui.mjs#L400-L407) 分别覆盖了部分步骤。建议补上表的连续操作，核对请求、磁盘内容、警告与未保存状态。若沿用保存框历史裁定，不能把该路径的旧行为当成重命名修复失败。

### 2. 项目包可合法只含一张预览图，面料页却要求完整出图字段

使用仓库 [项目会话夹具](https://github.com/newman655200/KnitScape/blob/7fdb5b49313fe32eef1872ec960372873467a989/scripts/fixtures/project-session-ui/projects.mjs#L6-L29) 的 `prepareProjects` 生成项目，从项目管理分别打开，再切换到面料页。

| 项目 | 打开项目 | 切到面料页 |
|---|---|---|
| SOP，无烘焙结果 | 成功 | 正常进入 |
| Current preview，只有正面预览 | 成功 | 抛出读取 `type` 的异常，仍停留在机器页 |
| Stale preview，上述样例的改色变体 | 成功 | 同一处报错 |

[项目包契约](https://github.com/newman655200/KnitScape/blob/7fdb5b49313fe32eef1872ec960372873467a989/docs/FT3_1B_FORMAT_YARN_PROPS_TASK.md?plain=1#L36-L38) 与 [读包校验](https://github.com/newman655200/KnitScape/blob/7fdb5b49313fe32eef1872ec960372873467a989/src/actions/projectPackage.js#L47-L91) 允许简化元数据及至少一项资产。[出图成功响应](https://github.com/newman655200/KnitScape/blob/7fdb5b49313fe32eef1872ec960372873467a989/docs/FT3_1C_BAKE_SERVICE_TASK.md?plain=1#L89-L95) 则包含设备、双面尺寸和高度等字段。即使用户没展开技术信息，[面料页](https://github.com/newman655200/KnitScape/blob/7fdb5b49313fe32eef1872ec960372873467a989/src/views/fabricTextureWorkbench.js#L558-L563) 也会生成 [详情模板](https://github.com/newman655200/KnitScape/blob/7fdb5b49313fe32eef1872ec960372873467a989/src/views/fabricTextureWorkbench.js#L436-L453)，在第 448 行读取缺失的 `generator.device.type`。

**建议 Claude 裁定**　部分包保留能显示的图和已有数值，缺项标明数据不可用。分别判断双面预览、CLO 贴图与高度元数据是否齐备，保持完整包和无出图包的行为。[导出逻辑](https://github.com/newman655200/KnitScape/blob/7fdb5b49313fe32eef1872ec960372873467a989/src/domain/fabricBakeExport.js#L32-L44) 对缺项的处理还需验证。当前只复现了合成包及其变体的切页失败，未实测导出失败或真实完整 Blender 包异常。

## 二、重复计算与隐藏绘制

### 3. 机器页不可见时，预览仍在描边

在 48 针 × 60 行的 SOP 上完成第 4 项的纱长编辑后，统计三层机器画布的 `stroke()` 调用增量。每步等计算结束和页面稳定后读取。返回机器页的绘制另计。

| 操作 | 机器预览可见性 | 新增模拟 Worker | 新增描边 |
|---|---|---:|---:|
| 机器页 → 纱线库 | 隐藏 | 0 | 42,236 |
| 纱线库 → 面料页 | 隐藏 | 0 | 84,472 |
| 两步合计 | 隐藏 | 0 | **126,708** |

[状态监听](https://github.com/newman655200/KnitScape/blob/7fdb5b49313fe32eef1872ec960372873467a989/src/components/runSimulation.js#L237-L241) 在工作区切换时同步预览，[预览绘制入口](https://github.com/newman655200/KnitScape/blob/7fdb5b49313fe32eef1872ec960372873467a989/src/components/simulationPreviewHost.js#L99-L119) 在快照就绪后直接绘制。建议仅暂停隐藏时的投影和绘制，保留最新快照、任务取消和项目切换清理。回到机器页时应能看到最新配色、尺寸、缩放及纱线筛选。

### 4. 仅改纱长会重新生成相同路径，测量诊断也随任务执行

**浏览器观察**　只将第 1 路主纱输入从 23 改到 25 cm/100 机针，新增 1 次模拟 Worker、42,236 次描边。两根纱共 21,118 条路径，[普通模式下每条路径描边两次](https://github.com/newman655200/KnitScape/blob/7fdb5b49313fe32eef1872ec960372873467a989/src/simulation/classic2dRenderer.js#L20-L21)。编辑前后模型路径、显示路径、几何指标摘要和预览截图分别一致。原料比例从 91.2% / 8.8% 变为 91.3% / 8.7%，另一次同输入探针的示例出图签名也发生变化。25 是对照试验输入，未新增物理实测数据。

**已有约束**　[预览调度](https://github.com/newman655200/KnitScape/blob/7fdb5b49313fe32eef1872ec960372873467a989/src/components/simulationCoordinator.js#L8-L22) 已复用机器执行结果，纱长仍参与快照更新。[M2-2c](https://github.com/newman655200/KnitScape/blob/7fdb5b49313fe32eef1872ec960372873467a989/docs/M2_2C_FINAL_FABRIC_TASK.md?plain=1#L115) 和 [隔离验证](https://github.com/newman655200/KnitScape/blob/7fdb5b49313fe32eef1872ec960372873467a989/scripts/validate-preview-mode-isolation.mjs#L185-L209) 明确保留刷新。若复用几何，应继续更新当前输入、原料比例、未保存状态和出图过期判定。改变刷新约定需先裁定相应验收范围。

**测量开销**　一次 SOP 任务构造了主几何和测量用周期几何，共进入几何函数 2 次，逐行测量 180 次。[周期几何与弧长计算](https://github.com/newman655200/KnitScape/blob/7fdb5b49313fe32eef1872ec960372873467a989/src/simulation/yarnPathGeometry.js#L514-L556) 的额外诊断未进入 [预览返回值](https://github.com/newman655200/KnitScape/blob/7fdb5b49313fe32eef1872ec960372873467a989/src/simulation/computeYarnSimulation.js#L97-L120)。须保留的 [yarnLengthMetrics](https://github.com/newman655200/KnitScape/blob/7fdb5b49313fe32eef1872ec960372873467a989/src/simulation/yarnPathGeometry.js#L333-L351) 直接使用显示路径。建议单独评估额外诊断能否按需计算，保留数值验证所需接口。

| Node 同输入计时 | 9 次预热后样本的中位数 |
|---|---:|
| 同步调用 Worker 处理函数 | 289.1 ms |
| 测量专用周期几何及弧长相关计算合计 | 162.3 ms |
| 每个样本内两段计时合计占总时长的比例 | 56.6% |

共记录 11 次，前 2 次为预热。外层计时覆盖第 514–528 行和第 532–539 行，未重复累加子调用。11 次路径和指标摘要与同一实现另一次同输入记录一致。Node 模拟 640 × 480 容器，设备像素比 1。同期另有数值验证，计时不含浏览器启动 Worker、传输和绘制。此比例不能外推为整页提速。

### 5. 在面料页展开帮助也会重算隐藏的概要和纱线库

选择“胚布”，仅展开一次尺寸帮助。一次 `view()` 内，隐藏的机器概要执行 1 次，纱线库的 3 条记录各扫描 16 个槽位，共 48 次访问。另计胚布密度计算 2 次、面料参数准备 3 次、物性解析 6 次。这些是调用次数。

[页面组合](https://github.com/newman655200/KnitScape/blob/7fdb5b49313fe32eef1872ec960372873467a989/src/views/view.js#L53-L66) 每次生成隐藏内容。[纱线库](https://github.com/newman655200/KnitScape/blob/7fdb5b49313fe32eef1872ec960372873467a989/src/views/yarnLibrary.js#L307-L318) 为每支纱 [重扫槽位](https://github.com/newman655200/KnitScape/blob/7fdb5b49313fe32eef1872ec960372873467a989/src/views/yarnLibrary.js#L64-L74)，[机器概要](https://github.com/newman655200/KnitScape/blob/7fdb5b49313fe32eef1872ec960372873467a989/src/views/fabricSummary.js#L10-L18) 和 [面料页](https://github.com/newman655200/KnitScape/blob/7fdb5b49313fe32eef1872ec960372873467a989/src/views/fabricTextureWorkbench.js#L465-L476) 分别准备参数。可评估复用未改变的结果、一次遍历汇总用量，同时保持尺寸来源、草稿、搜索、选择和滚动位置。

## 三、清理候选和保留依据

### 6. 首批候选为 139 行和一项依赖

| 位置 | 物理行数 | 仓库内检查结果 |
|---|---:|---|
| [Bimp](https://github.com/newman655200/KnitScape/blob/7fdb5b49313fe32eef1872ec960372873467a989/src/lib/Bimp.js#L17-L199) | 135 | 找不到下列 11 个方法的外部调用。`vMirror` 与 `vFlip` 实现相同 |
| [项目会话](https://github.com/newman655200/KnitScape/blob/7fdb5b49313fe32eef1872ec960372873467a989/src/actions/projectSession.js#L50) | 1 | `configureProjectSession` 仅为别名，页面调用 `initializeProjectSession` |
| [状态初始化](https://github.com/newman655200/KnitScape/blob/7fdb5b49313fe32eef1872ec960372873467a989/src/state.js#L54) | 1 | `updateSim` 只有赋值，未找到读取者 |
| [样式表](https://github.com/newman655200/KnitScape/blob/7fdb5b49313fe32eef1872ec960372873467a989/styles.css#L565-L566) | 2 | `ft-appearance-sheet` 和 `ft-export-sheet` 已无对应界面元素 |
| [依赖清单](https://github.com/newman655200/KnitScape/blob/7fdb5b49313fe32eef1872ec960372873467a989/package.json#L80) | 单列 | `@eastdesire/jscolor` 仅见清单和锁文件，精简副本也排除了安装目录并验证无法解析 |

**Bimp 方法范围**　按基线中的方法体逐个计数，含方法内空行，排除方法间空行。清单和锁文件改动不计入 139 行。

| 方法 | 行号 | 方法 | 行号 |
|---|---|---|---|
| `fromTile` | 17–29 | `overlay` | 31–44 |
| `resize` | 70–82 | `vMirror` | 91–93 |
| `vFlip` | 95–97 | `draw` | 106–113 |
| `brush` | 115–118 | `flood` | 120–148 |
| `shift` | 150–164 | `rect` | 166–179 |
| `line` | 181–199 | | |

[C1 盘点](https://github.com/newman655200/KnitScape/blob/7fdb5b49313fe32eef1872ec960372873467a989/docs/C1_PATTERN_REMOVAL_INVENTORY.md?plain=1#L90) 明确保留共享位图类型。保留构造器、数据格式、`fromJSON`、`empty`、`toJSON`、`pad`、`make2d` 和 `pixel`。仓库外的调用仍需确认。该试验的构建产物仅减少 3,955 字节，主要收益是减少维护量。

### 7. Font Awesome 单独占用约 313 KiB 的分发空间

[浏览器入口](https://github.com/newman655200/KnitScape/blob/7fdb5b49313fe32eef1872ec960372873467a989/src/index.js#L1) 全量导入 Font Awesome CSS。三个主页面使用 SVG，浏览器未观察到 Font Awesome 类或 WOFF2 请求。仅将样式入口置空，构建目录减少 **320,959 字节**，其中字体文件 243,752 字节、CSS 77,207 字节。固定时钟后，三页可见文字与截图均一致。

[内网验证](https://github.com/newman655200/KnitScape/blob/7fdb5b49313fe32eef1872ec960372873467a989/scripts/validate-intranet-build.mjs#L15-L22) 仍要求该依赖和导入语句。若考虑移除，建议先裁定如何验证离线图标和无外部请求，覆盖对话框、异常状态和窄屏。上述磁盘差额不代表网络节省量。此实验单独进行，未和第 6 项叠加。

### 8. 另外 203 行有保留背景

初次隔离实验排除 342 行和 `jscolor`，构建与基本页面对照通过。独立复核后将以下 203 行单列，再对余下 139 行单独构建和验证。通过副本测试不能推翻历史裁定。

| 项目 | 行数 | 请保留或另行裁定的原因 |
|---|---:|---|
| [旧纹理 Worker](https://github.com/newman655200/KnitScape/blob/7fdb5b49313fe32eef1872ec960372873467a989/src/fabricTexture/fabricTextureWorker.js) 和 [预览工具](https://github.com/newman655200/KnitScape/blob/7fdb5b49313fe32eef1872ec960372873467a989/src/fabricTexture/workbenchPreview.js) | 69 | 两个文件均未找到入口。[FT-3-2b](https://github.com/newman655200/KnitScape/blob/7fdb5b49313fe32eef1872ec960372873467a989/docs/FT3_2B_FABRIC_PAGE_TASK.md?plain=1#L12) 将旧贴图链清理留给 C3。[现有面料页](https://github.com/newman655200/KnitScape/blob/7fdb5b49313fe32eef1872ec960372873467a989/src/views/fabricTextureWorkbench.js#L11-L16) 仍使用同目录的材质、透明度和导出工具 |
| [SVG 图块](https://github.com/newman655200/KnitScape/blob/7fdb5b49313fe32eef1872ec960372873467a989/src/ui/iosIcons.js#L5-L46) | 35 | 42 个图块只找到 7 个当前调用，其余仍进入产物。[设计规范](https://github.com/newman655200/KnitScape/blob/7fdb5b49313fe32eef1872ec960372873467a989/docs/UI_STYLE_GUIDE.md?plain=1#L149) 还记录了图块用法 |
| [四语翻译](https://github.com/newman655200/KnitScape/blob/7fdb5b49313fe32eef1872ec960372873467a989/src/i18n/translations.js#L263-L379) | 84 | 21 个键 × 4 种语言，含 [旧批量操作保留文案](https://github.com/newman655200/KnitScape/blob/7fdb5b49313fe32eef1872ec960372873467a989/docs/archive/u1u2-classic2d-ios-2026-11-30/U-0_INVENTORY.md?plain=1#L551)。不能仅凭字符串检索删除动态词条 |
| [纱线索引校验](https://github.com/newman655200/KnitScape/blob/7fdb5b49313fe32eef1872ec960372873467a989/src/actions/yarnSequenceRows.js#L3-L17) | 15 | 三个函数只在链内调用。[C1 的决定](https://github.com/newman655200/KnitScape/blob/7fdb5b49313fe32eef1872ec960372873467a989/docs/C1_PATTERN_REMOVAL_INVENTORY.md?plain=1#L533) 为保留通用校验，后续序列规范化仍在使用 |

<details>
<summary>展开查看扩大实验中的 35 个图块和 21 个翻译键</summary>

图块名如下。

```text
o_struct, o_loop, o_more, o_prec, o_res, o_diameter
o_modulus, o_compress, o_calc, o_recalc
b_fuzz, b_src, b_dice, b_more, b_hairiness, b_hairlen
b_angle, b_curl, b_opacity, b_halo, b_halowidth, b_normal
b_band
g_face, g_back, g_strand, g_tile, g_info, g_warn
e_fabric, e_yarn, e_repeat, e_len
r_stop, r_reset
```

翻译键按前缀分组列出。

```text
yarnLibrary.
  assignHelp, rendererLimit, addSlot
  removeSlot

camProgram.
  clearYarnLength, clearYarnLengthForYarn, weavingReferenceLength
  clearRelaxedLength, clearRelaxedLengthForYarn, clearDraftRatioForYarn
  batchMixedLengthModes, batchLengthModeChanged, batchFilter
  batchSelect, batchSelectAssignment, batchCount
  batchNoTargets, batchUpdated, batchInvalidValue
  batchTargetsChanged, batchStructureChanged
```

</details>

## 四、可随相关任务处理的重复和文档偏差

### 9. 项目包和纱线包重复维护 ZIP 写入流程

[项目包](https://github.com/newman655200/KnitScape/blob/7fdb5b49313fe32eef1872ec960372873467a989/src/actions/projectPackage.js#L206-L234) 和 [纱线包](https://github.com/newman655200/KnitScape/blob/7fdb5b49313fe32eef1872ec960372873467a989/src/actions/yarnPackage.js#L45-L68) 都做容量预检、STORE 写入、大小复核、关闭和异常清理。改动其中一处时容易遗漏另一处。可以沿用 [现有包工具](https://github.com/newman655200/KnitScape/blob/7fdb5b49313fe32eef1872ec960372873467a989/src/actions/packageCommon.js#L9-L73) 共享写入步骤，保留各自的清单、路径、错误类型和面料 PNG 约束。

### 10. 资产摘要和本机文件工具各有两份实现

[出图签名](https://github.com/newman655200/KnitScape/blob/7fdb5b49313fe32eef1872ec960372873467a989/src/domain/fabricBakeInput.js#L104-L132) 和 [纱线身份](https://github.com/newman655200/KnitScape/blob/7fdb5b49313fe32eef1872ec960372873467a989/src/domain/yarnIdentity.js#L19-L49) 都在一次调用中按引用缓存资产的字节摘要。可只共享读取与摘要步骤，保留字段筛选、预览图处理及结果格式的差异。[项目服务](https://github.com/newman655200/KnitScape/blob/7fdb5b49313fe32eef1872ec960372873467a989/tools/local-service/projects.mjs#L31-L39) 和 [纱线服务](https://github.com/newman655200/KnitScape/blob/7fdb5b49313fe32eef1872ec960372873467a989/tools/local-service/yarns.mjs#L19-L27) 的 `statOrNull`、`localTimestamp` 实现相同，两个目录的保存策略仍需分开。

### 11. 预览重复遍历绘制链接并组织多个索引

[模拟计算](https://github.com/newman655200/KnitScape/blob/7fdb5b49313fe32eef1872ec960372873467a989/src/simulation/computeYarnSimulation.js#L70-L85) 与 [绘制准备](https://github.com/newman655200/KnitScape/blob/7fdb5b49313fe32eef1872ec960372873467a989/src/simulation/yarnRenderItems.js#L14-L38) 都统计实际绘制的纱线。SOP 的 [绘制结果](https://github.com/newman655200/KnitScape/blob/7fdb5b49313fe32eef1872ec960372873467a989/src/simulation/yarnRenderItems.js#L59-L89) 包含 21,118 个扁平条目、分组中的同一批引用和两组共 21,118 个链接引用。这些数量统计的是条目和引用，不能按三份完整几何对象估算内存。[Classic 渲染器](https://github.com/newman655200/KnitScape/blob/7fdb5b49313fe32eef1872ec960372873467a989/src/simulation/classic2dRenderer.js#L69-L99) 主要消费分组。可评估按需准备额外索引，保留可见性过滤、即时配色和测试接口。

### 12. 同一纱芯宽度选项在三处维护

[视图](https://github.com/newman655200/KnitScape/blob/7fdb5b49313fe32eef1872ec960372873467a989/src/views/fabricTextureWorkbench.js#L29)、[读包校验](https://github.com/newman655200/KnitScape/blob/7fdb5b49313fe32eef1872ec960372873467a989/src/actions/projectPackage.js#L68)、[服务查询参数](https://github.com/newman655200/KnitScape/blob/7fdb5b49313fe32eef1872ec960372873467a989/tools/local-service/service.mjs#L29) 各列出 1.15、1.25、1.35。只改一处可能导致界面可选却无法保存或出图。若共享数值列表，需保留界面标签、包内数值类型和服务的严格字符串检查。项目包允许的图种、服务产出和 CLO 导出子集也应继续区分。

### 13. 交接文档仍描述已下线的功能

[README](https://github.com/newman655200/KnitScape/blob/7fdb5b49313fe32eef1872ec960372873467a989/README.md?plain=1#L38-L42) 链到已不存在的 `src/views/yarnLengthDetailsSheet.js`，并称 Blender 烘焙无页面入口。[架构说明](https://github.com/newman655200/KnitScape/blob/7fdb5b49313fe32eef1872ec960372873467a989/docs/ARCHITECTURE.md?plain=1#L50) 仍描述旧求解流程。[当前功能与算法](https://github.com/newman655200/KnitScape/blob/7fdb5b49313fe32eef1872ec960372873467a989/docs/KnitScape_%E5%BD%93%E5%89%8D%E5%8A%9F%E8%83%BD%E4%B8%8E%E7%AE%97%E6%B3%95.md?plain=1#L47) 写默认 48 × 60，[启动状态](https://github.com/newman655200/KnitScape/blob/7fdb5b49313fe32eef1872ec960372873467a989/src/state.js#L13-L14) 和 [新建项目](https://github.com/newman655200/KnitScape/blob/7fdb5b49313fe32eef1872ec960372873467a989/src/actions/importers.js#L127-L139) 均为 40 × 40，审查用 SOP 才是 48 × 60。建议校准现行说明，保留历史验收记录。

## 五、审查范围、验证与证据

**以下数字来自 2026-12-27 此前完成的隔离审查。此次整理与提交文档未重新运行 npm 验证或构建。** 源文件链接固定至审查基线。文档交接时工作区已有 `src/views/fabricTextureWorkbench.js` 的未提交换行改动和未跟踪的 `PBR/`，两者均未纳入提交。

### 文件级调用范围

基线含 756 个跟踪文件。静态分析覆盖 245 个非文档 JS/MJS 模块，跟踪静态与动态导入、Worker、本机服务子进程、命令入口以及测试中的路径引用。文件级可达性不能代替逐行覆盖率或打包体积分析。

| `src/` 中的 JS 模块 | 文件数 | 物理行数 | 说明 |
|---|---:|---:|---|
| 浏览器或本机服务能到达 | 103 | 14,807 | 浏览器 80，本机服务 39，共用 16 |
| 命令行与验证可到达，应用入口未到达 | 22 | 2,881 | 仍服务于离线求解、贴图和评估 |
| 只从验证入口到达 | 3 | 280 | `singleJerseyDerivation.js`、`fabricTextureJobs.js`、`uiButton.js`，含测试读取源码 |
| 未找到入口 | 2 | 69 | 见第 8 项 |
| 合计 | 130 | 18,037 | 不建议按目录整体删除 |

**保留边界**　机器动作继续由 [resolveSingleJerseyOperations](https://github.com/newman655200/KnitScape/blob/7fdb5b49313fe32eef1872ec960372873467a989/src/domain/singleJerseyMachine.js) 统一计算。保留仿真适配、纱长与牵伸输入、胚布原料比例、项目包兼容字段、材质持久化、离线命令和数值基准。[通用闲置表单样式](https://github.com/newman655200/KnitScape/blob/7fdb5b49313fe32eef1872ec960372873467a989/docs/C2_CLEANUP_TASK.md?plain=1#L105) 已另留给样式任务。对照算法、许可证文字和用户素材未列入清理。

### 实验对照

| 隔离副本 | 构建目录字节 | 审查时的验证范围 |
|---|---:|---|
| 原版 | 3,431,495 | `npm run build` 及 `npm run validate` 通过，56/56，含 7/7 评估基准和三组结构纹理用例 |
| 仅排除 139 行及 `jscolor` | 3,427,540 | 构建通过，所选原有命令 53/53 通过。两份 SOP 各 14 个界面状态与落盘结果均与原版一致，三页截图一致 |
| 排除 342 行及 `jscolor` | 3,417,633 | 构建、仓库 SOP 和三个页面对照，未跑整套验证 |
| 仅让 Font Awesome 样式入口为空 | 3,110,536 | 构建和三个页面对照。未将其计作通过内网检查 |

- 139 行副本执行的 53 项包含静态分析能追到候选文件或样式的全部 43 项。`validate:fabric-geometry`、`validate:fabric-texture` 和 `validate:fabric-structure-texture` 仅在原版运行。第 1、2 项为额外浏览器操作，现有验证通过时仍可复现。
- 两份 SOP 均为 48 针 × 60 行、4 针道 × 8 路、16 个纱线槽位。三角程序、排针和机号一致。仓库样例包含两条带 PBR 的纱线，AGENTS 指定的归档包不含 PBR。两份包分别在独立副本中验证。
- Windows、Node 20.17.0、Chrome 159.0.8154.113、1600 × 1000、简体中文。浏览器等正确项目、目标状态和 `data-pending="false"`，再等字体就绪、DOM 静止和多帧渲染，成对捕获截图。生产构建对照固定时钟以排除新建纱线更新时间差异。
- 未执行真实 Blender 生产烘焙、物性校准或全部语言、窄屏、对话框与仓库外插件的穷举检查。清理候选的通过范围限于表中场景。

### 归档索引

完整日志、截图、临时副本和测试启动器按 AGENTS §6 保留在本机 `%USERPROFILE%/Documents/KnitScape/archives/code-review-20261227-103621/`。下列文件名供本机追溯，GitHub 审查可直接使用正文复现步骤、数值与固定版本源码。

| 内容 | 归档内文件 |
|---|---|
| 原报告、文件清单、运行判定 | `REPORT.md`、`inventory.json`、`graph.json`、`decisions.txt`、`integrity-02.log` |
| 保存与重命名 | `browser-rename-01/results.json`、`browser-02/results.json`、`save-test-01/results.json` |
| 部分预览包 | `fixture-ui-01/report.json` |
| 预览、计时和隐藏模板 | `preview-02.json`、`timing-01.json`、`browser-view-cost-01/results.json` |
| 清单与体积 | `omission-03.json`、`omission-02.json`、`bundle-sizes.json` |
| 验证与对照 | `validate-01.log`、`selected-01-results.json`、`coverage-paths.json`、`compare-sop-01.json`、`comparison-audit.json` |

**异常记录**　首次几何探针完成后有 Vite 预打包取消信息，使用禁用预打包后的复核结果。第一次直接读取画布不稳定，改用可见预览双截图。第一次排除实验未去掉依赖目录，预检查中止后新建副本。首次生产构建对照出现时间戳差异，固定时钟后重测。另一次静态截图因临时目录缺失未启动浏览器，重建目录后重新运行完成。两次辅助日志读取错误已复核，验证进程未中断。原始记录均留在归档。
