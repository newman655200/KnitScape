# C2-0 删除范围清点与保留功能验证方案

2026-12-04（Asia/Shanghai）。供架构师审查；**只完成清点与方案，没有执行删除**。任务依据为 [C2_CLEANUP_TASK.md](C2_CLEANUP_TASK.md) §2、§4，附件中的 BL-0 审查结论已原样追加到 [BL0_BLENDER_BAKE_TASK.md](BL0_BLENDER_BAKE_TASK.md)。C2-1须另发批准文件，本文不是删除授权。

建议把 PBR + 2.5D 页及二维路径贴图渲染链、调试面板、代码定位、机器演示、反向滚动设置和指定仓库杂项按边界退役；Classic 2D、纱线库/素材持久化、面料纹理/T1/结构贴图、结构几何、Blender与导出链保留。需要同时迁移的共享VRange函数和保留断言已明确列出。另有7项未决，批准前保留。

| 统计口径 | 本次清点与建议 |
|---|---|
| 源码/根配置唯一条目 | 155：21整文件删除 / 19部分删除 / 115保留；其中src全部142条为19 / 15 / 108，根文件13条为2 / 4 / 7 |
| 指定根目录贴图资产 | 17个文件单列，不混入源码155条 |
| 检查与辅助脚本条目 | 第4节79条：55个npm聚合检查 + 24个npm外/浏览器/检查辅助条目；脚本与第7节lib有交叉，不重复累加为删除总数 |
| npm检查建议 | 3整项退役；30保留并调整（28直接修改/迁移、2仅间接helper）；22不受影响；推荐55→52，未获批准 |
| 研究与lib | 9个研究入口（8明确拟删、1待裁定）；46个lib（11拟删、1迁移导入、28保留、6保留待裁定） |
| i18n与样式 | 38逻辑键×四语=152词条；74条完整CSS规则+1个混合选择器拟删；待批扩展另计 |
| 未决事项 | U1–U7共7项，见§8.2 |

## 0. 基准、证据与计数约定

- 开工本地分支 `main`，HEAD `5770450c94b9b875a0828a69b21f8bf73145ba66`；已跟踪文件无改动。远端main核对相同。工作区有用户提供的未跟踪交接附件，不将其称为“工作区完全干净”，不覆盖其他附件。
- 本次附件106行，SHA-256 `7c7bff5513a366f6bfe691c833611bbe69772ec20af782f9720eaf0e7d58de2f`，与用户提供值完全相同。
- 行号均指该代码基准。全src文件、所有55个validate:*及46个lib做唯一条目校验；按文件名、导出名、状态字段、类名、i18n键和锚点检索直接/间接调用，不按名字含pbr就删。
- 源码155条包含任务书要求核对的README/AGENTS与根配置；scripts在§4/§7独立计数。`yarnUvWebglRenderer.js`因为保留纯函数迁移按“部分删除”计，实施时旧路径文件会移除；拟新增纯函数文件不计入基准文件数。
- 外部证据目录：`C:/Users/liuchen/Documents/KnitScape/archives/c2-cleanup-2026-12-03/C2-0/`。其中source/checks/lib/root JSON为结构化清单，i18n-keys/styles-rules JSON为静态解析结果；正文已包含审批所需行号和摘要，架构师无需读取外部归档才能审范围。
- 这是静态事实与待批准方案，**没有运行validate/build，也没有更新ui-preview**；后续逐像素/字节/交互验证仅列方法，不冒称通过。

## 1. 源码清单

### 1.1 源码 A–F（基准行号）

基准为 `main @ 5770450c94b9b875a0828a69b21f8bf73145ba66`。本节仅静态清点；没有修改源码、运行 validate/build 或执行浏览器行为验收。`git ls-files src` 的 **142 个文件**每个计一次，含资源与 JSON；新迁移文件尚不存在，不纳入基准计数。行号均是该基准原文件行号。

源码唯一条目统计：保留 108 / 整文件删除 19 / 部分删除 15。其中 `yarnUvWebglRenderer.js` 以“部分删除”计数，是因为纯函数保留迁移；C2-1落地时旧路径文件会移除。

#### 涉及删除或局部编辑的源文件

| 文件 | 建议 | 函数、行号和保留边界 |
|---|---|---|
| `src/actions/texturePerformance.js` | 整文件删除 | B：交互计时器、setTexturePreviewInteractionActive 及 begin/end/cancelTexturePreviewInteraction；必须同步裁剪保留模块的调用。 |
| `src/codeGuide/codeGuideDefinitions.json` | 整文件删除 | D：整个 codeGuide 目录退役；包括模式判定、捕获事件、overlay/state、定义及生成行号 JSON；无保留应用入口。 |
| `src/codeGuide/codeGuideEvents.js` | 整文件删除 | D：整个 codeGuide 目录退役；包括模式判定、捕获事件、overlay/state、定义及生成行号 JSON；无保留应用入口。 |
| `src/codeGuide/codeGuideMap.js` | 整文件删除 | D：整个 codeGuide 目录退役；包括模式判定、捕获事件、overlay/state、定义及生成行号 JSON；无保留应用入口。 |
| `src/codeGuide/codeGuideOverlay.js` | 整文件删除 | D：整个 codeGuide 目录退役；包括模式判定、捕获事件、overlay/state、定义及生成行号 JSON；无保留应用入口。 |
| `src/codeGuide/codeGuideState.js` | 整文件删除 | D：整个 codeGuide 目录退役；包括模式判定、捕获事件、overlay/state、定义及生成行号 JSON；无保留应用入口。 |
| `src/codeGuide/generatedLines.json` | 整文件删除 | D：整个 codeGuide 目录退役；包括模式判定、捕获事件、overlay/state、定义及生成行号 JSON；无保留应用入口。 |
| `src/codeGuide/mode.js` | 整文件删除 | D：整个 codeGuide 目录退役；包括模式判定、捕获事件、overlay/state、定义及生成行号 JSON；无保留应用入口。 |
| `src/components/runSimulation.js` | 部分删除 | A/B/D/E：删除4/11–14/18 imports；24–25演示状态；43–90 focusOperationPreview/changeOperationDemo；102–106 runPreviewInteraction包装，189/193/196/199 改为直接执行原 action；117–121 演示模板参数、123–125 演示菜单项；144演示聚焦、182覆盖层、206控制区；245–259 getOperationPreview；279演示 onViewportChange 参数；317/324–330 演示聚焦及光标重置；345的pbrView、348的两纹理状态监听项。只去132/150/187/190/194/197的data-code-guide-key属性，保留控件与容器。生产空菜单呈现、DEV structureLineTrial 范围另列未决。保留计算调度、求解结果/反馈、可见纱线、翻面、缩放拖动、错误呈现及 Classic 渲染。 |
| `src/components/simulationPreviewHost.js` | 部分删除 | A/B/E：删 6 cancel import、11 pbr target、16 loading/pbrFactory/interactionCleanup、37/45 PBR cleanup、46 cancel 调用、58 pbrView 选择、83 PBR factory 选择、86–87 PBR pointer 注册、104–105 纹理设置、113–125 PBR 异步分支、155 ready 中 await loading；14/131 的 onViewportChange 仅给演示重绘可删；148–153 projection 公有入口仅演示消费可删（64–70 私有 project 投影保留）。去掉4的 simulationPointerInteraction import但保留 endSimulationPointerInteractions；epoch 在42仅给异步 PBR 作失效门可一并裁剪。保留其余 request/flush/sync/invalidate/ready/status/dispose、Classic project/draw、ResizeObserver 和两种交互收尾，保持工作区/项目代次切换清理。 |
| `src/constants.js` | 部分删除 | B：删除 12–15 的 YARN_UV_TEXTURE_REPEAT_LENGTH/YARN_UV_SAMPLE_SPACING/YARN_UV_MAX_POINTS_PER_PATH（唯一 src 消费者为 drawYarnSimulation）及 17–21 TEXTURE_PERFORMANCE_MODES；保留缩放上下界、Gauge 再导出、DEFAULT_YARN_COLOR/DEFAULT_YARN_PLIES/DEFAULT_SYMBOLS/DEFAULT_STITCH_SYMBOL(_INDEX)，兼容项目导出和计算仍用。 |
| `src/events/keypressEvents.js` | 部分删除 | C：删除14–17 d热键、26–28 heldKeys更新、31–35整个keyup监听；GLOBAL_STATE在本文件随之无用途，删除1中该导入，只保留dispatch。保留keydown中Ctrl+S与Escape。 |
| `src/events/simulationPointerInteraction.js` | 部分删除 | B/F：删除3 import、27/32/37/55/67 begin/end 调用；36改为 zoomIn ? 1.1 : .9（即原reverseScroll=false）。A：9–18/25–26 的 viewKey泛化分支及39的PBR divisor=1分支仅供PBR，可随清理移除；保留默认Classic分支、指针锚点除数2、120ms提交、边界0.6/6、pan/capture/监听收尾。不要把全部轮缩放preview机制误当texturePreview删掉。 |
| `src/events/simulationTouchInteraction.js` | 部分删除 | B：删除2–5 import与12/30 begin/end调用；保留pan、GLOBAL_STATE.simPan、touchstart/move/end/cancel处理、interactions集合和endSimulationTouchInteractions清理。 |
| `src/i18n/translations.js` | 部分删除 | A–F：按另附逐键清单四语同步移除不用的workspace.pbr25d、pbr.*三键、texturePerformance.*、debug.*、operationDemo.*及settings相关键；纱线库使用的是yarnLibrary.pbr*等保留键，不因pbr字样删除。本表仅计文件一次。 |
| `src/index.js` | 部分删除 | D：删除 19–20 的 codeGuide imports、72–73 给 Split gutter 注入的锚点、85–89 模式分支外壳，始终执行现有 isMobile() ? initTouch() : initKeyboard()；保留 Split 断点/尺寸、渲染刷新和普通键鼠/触摸初始化。 |
| `src/simulation/drawYarnSimulation.js` | 整文件删除 | B：drawYarnSimulation、UV strip 绘制与纹理画笔/纯色回退；保留 Classic 使用独立 classic2dRenderer。 |
| `src/simulation/operationPreview.js` | 整文件删除 | E：selectOperationPaths；src 调用来自 runSimulation 与拟删 yarnSimulation。 |
| `src/simulation/pbrPreviewRenderer.js` | 整文件删除 | B：createPbrPreviewRenderer 及纹理准备、UV 缓存、生命周期；应用唯一调用入口为 simulationPreviewHost 的 PBR 动态导入，兼容 yarnSimulation 同时退役。 |
| `src/simulation/yarnPathSampler.js` | 整文件删除 | B：lerp、cubicPoint、quadraticPoint、samplePathData；本模块 src 调用只在 yarnPathUvStrip。注意 rowLengthLoopModel 同名 samplePathData 不在本次删除范围。 |
| `src/simulation/yarnPathUvStrip.js` | 整文件删除 | B：buildYarnUvPathOffsets、buildYarnUvStrip；src 调用仅拟删 pbrPreviewRenderer/drawYarnSimulation。 |
| `src/simulation/yarnSimulation.js` | 整文件删除 | B：simulate 兼容包装、previewRenderers/getOperationPreview 及 yarnMaterialGeometryKey 再导出；src 无 import 消费者，现有检查必须迁移到 computeYarnSimulation/Classic 与 domain 原导出。 |
| `src/simulation/yarnTextureBrush.js` | 整文件删除 | B：图像/着色/持有者缓存、getYarnPbrMapSource、getYarnTextureSourceKey、getReadyYarnTextureImage、collectYarnTextureSources、retainYarnAssetTextureImages、releaseYarnTextureImages、prepareYarnTextureImages、drawYarnSequenceMaskPath、drawYarnTexturePath；应用消费者均在 B 删除链。其 resolveFeedYarnPlies 再导出删掉，domain/yarnMaterial.js 原实现及直接消费者保留。 |
| `src/simulation/yarnUvWebglRenderer.js` | 部分删除 | B 例外：仅 83–115 findYarnTextureVRange 原样迁入 src/yarnTexture/yarnTextureVRange.js（建议路径，C2-1 批准后执行）；其余 shader/WebGL/cache/materialMaps/YarnUvWebglRenderer/get/retain/dispose 全删，旧路径文件最终移除。以逻辑部分保留计本条，不重复计为整删。所有读取者一并迁移，含 scripts/lib/fabric-texture-material-input.mjs:30。 |
| `src/state.js` | 部分删除 | 删除 2 的 TEXTURE_PERFORMANCE_MODES import、19 pbrView、26–27 texturePerformanceMode/texturePreviewInteractionActive、43 reverseScroll、50 debug、52 heldKeys；保留 workbenchMode/classic2d 默认值、fabricTextureView、simScale/simPan/simPreviewScale/simPreviewPan、flipped 与全部机器/项目状态。 |
| `src/views/debugPane.js` | 整文件删除 | C：debugPane 与内联 styles 全删，含 #debug-pane/#debug-header/#debug-content、.chip/.chip-container/.number-field/.bool-field 的该内联定义。 |
| `src/views/fabricTextureWorkbench.js` | 部分删除 | B保留例外：仅204、295两处findYarnTextureVRange动态导入改到 ../yarnTexture/yarnTextureVRange.js；205/297调用与全部T1/结构贴图/UI/状态/Worker逻辑原样保留。 |
| `src/views/machineOperationDemo.js` | 整文件删除 | E：machineOperationDemo、operationPreviewOverlay 及 readout/步进/聚焦控件；只从 runSimulation 被使用。 |
| `src/views/needleArrangementBar.js` | 部分删除 | D：只删除35/50/56/63的四个data-code-guide-key属性；机号、针距、预览针数/行数及排针编辑实现保留。 |
| `src/views/pbrWorkbench.js` | 整文件删除 | A：PBR 页面、updateView/zoom、纱线筛选、画布、去纱线库入口全部退役；全文件 1–78。 |
| `src/views/settingsModal.js` | 部分删除 | C/D/F：删15的语言锚点属性、22–25反向滚动行、29–34开发分组（保留模板闭合）；语言选择/持久化/弹窗关闭保留，设置只余语言。 |
| `src/views/taskbar.js` | 部分删除 | A/D：删除25 pbr25d工作区选项；移除18/20/35/39/42/45/48的七个data-code-guide-key属性。保留Classic/面料纹理切换、Classic子页、新建/导入/导出/设置/全屏与确认流程。 |
| `src/views/texturePerformanceControls.js` | 整文件删除 | B：updateTexturePerformanceMode、texturePerformanceControls、yarn.performance 锚点一并删除；应用只在 PBR 页挂载。 |
| `src/views/view.js` | 部分删除 | A/C/D：删除8 debugPane、15 pbrWorkbench、19 codeGuideOverlay imports，33的pbr25d/pbr-workbench-active类片段，58 PBR挂载，61–62 debug/codeGuide挂载；保留when（download仍用）、所有Classic/Library/面料页布局与挂载。 |

#### 逐文件保留附录

这些是当前源码文件的保留条目，不是仅按目录名推测的遗漏。跨边界共享项在备注中点明，所有目录均覆盖。

| 文件 | 建议 | 依据 / 边界 |
|---|---|---|
| `src/actions/exporters.js` | 保留 | 保留：getProjectData白名单与兼容壳、项目包下载；不是整GLOBAL_STATE持久化。 |
| `src/actions/importers.js` | 保留 | 保留：loadJSON/loadProjectFile新建项目/资产代次机制；不接受拟删视图字段进入状态。 |
| `src/actions/knittabilitySettings.js` | 保留 | 保留：getYarnLengthFeedbackRows仍被feedYarnTable/yarnLengthDetailsSheet使用。旧yarnLengthSolverFeedback模板及私有failureMessage只给PBR页，删除后成为待批准扩展裁剪候选；当前计保留，不把整文件退役。 |
| `src/actions/projectPackage.js` | 保留 | 保留：PROJECT_FIELDS/OPTIONAL_PROJECT_FIELDS/format/version/capabilities和纱线贴图包读写不变；拟删状态未进入白名单。 |
| `src/actions/singleJerseyCamProgram.js` | 保留 | 保留：getYarnLengthFeedbackRows仍被feedYarnTable/yarnLengthDetailsSheet使用。旧yarnLengthSolverFeedback模板及私有failureMessage只给PBR页，删除后成为待批准扩展裁剪候选；当前计保留，不把整文件退役。 |
| `src/actions/yarnLibrary.js` | 保留 | 保留：getYarnLengthFeedbackRows仍被feedYarnTable/yarnLengthDetailsSheet使用。旧yarnLengthSolverFeedback模板及私有failureMessage只给PBR页，删除后成为待批准扩展裁剪候选；当前计保留，不把整文件退役。 |
| `src/actions/yarnSequenceRows.js` | 保留 | 保留：getYarnLengthFeedbackRows仍被feedYarnTable/yarnLengthDetailsSheet使用。旧yarnLengthSolverFeedback模板及私有failureMessage只给PBR页，删除后成为待批准扩展裁剪候选；当前计保留，不把整文件退役。 |
| `src/actions/zoomFit.js` | 保留 | 保留：最终织物centerZoomSimulation/zoomSimulationAtPoint与全屏，删除纹理交互包装后直接调用同一实现。 |
| `src/adapters/singleJerseySimulationInput.js` | 保留 | 保留：机器/针位/材质/纱长/可织性独立领域或适配；删除项不改变业务运算。 |
| `src/assets/company-logo.jpg` | 保留 | 保留：logo和K/T/M现用符号资产；无删除项专属引用。 |
| `src/assets/symbols/knit.svg` | 保留 | 保留：logo和K/T/M现用符号资产；无删除项专属引用。 |
| `src/assets/symbols/slip.svg` | 保留 | 保留：logo和K/T/M现用符号资产；无删除项专属引用。 |
| `src/assets/symbols/tuck.svg` | 保留 | 保留：logo和K/T/M现用符号资产；无删除项专属引用。 |
| `src/components/renderApp.js` | 保留 | 保留：getYarnLengthFeedbackRows仍被feedYarnTable/yarnLengthDetailsSheet使用。旧yarnLengthSolverFeedback模板及私有failureMessage只给PBR页，删除后成为待批准扩展裁剪候选；当前计保留，不把整文件退役。 |
| `src/components/simulationCoordinator.js` | 保留 | 保留：共享计算调度、代次/签名隔离、Worker结果；不复制机器执行逻辑。 |
| `src/components/singleJerseyExecutionInput.js` | 保留 | 保留：getYarnLengthFeedbackRows仍被feedYarnTable/yarnLengthDetailsSheet使用。旧yarnLengthSolverFeedback模板及私有failureMessage只给PBR页，删除后成为待批准扩展裁剪候选；当前计保留，不把整文件退役。 |
| `src/domain/feedYarnStructure.js` | 保留 | 保留：机器/针位/材质/纱长/可织性独立领域或适配；删除项不改变业务运算。 |
| `src/domain/knittabilitySettings.js` | 保留 | 保留：机器/针位/材质/纱长/可织性独立领域或适配；删除项不改变业务运算。 |
| `src/domain/machineGauge.js` | 保留 | 保留：机器/针位/材质/纱长/可织性独立领域或适配；删除项不改变业务运算。 |
| `src/domain/singleJerseyKnittability.js` | 保留 | 保留：机器/针位/材质/纱长/可织性独立领域或适配；删除项不改变业务运算。 |
| `src/domain/singleJerseyMachine.js` | 保留 | 保留：机器/针位/材质/纱长/可织性独立领域或适配；删除项不改变业务运算。 |
| `src/domain/yarnLengthBatch.js` | 保留 | 保留：机器/针位/材质/纱长/可织性独立领域或适配；删除项不改变业务运算。 |
| `src/domain/yarnLengthInput.js` | 保留 | 保留：机器/针位/材质/纱长/可织性独立领域或适配；删除项不改变业务运算。 |
| `src/domain/yarnLibrary.js` | 保留 | 保留：机器/针位/材质/纱长/可织性独立领域或适配；删除项不改变业务运算。 |
| `src/domain/yarnMaterial.js` | 保留 | 保留：resolveFeedYarnPlies、normalizeYarnPlies、resolveYarnMaterial、yarnMaterialGeometryKey服务真实计算/Classic/纱线库/面料页；删包装再导出不删原实现。 |
| `src/events/closeModals.js` | 保留 | 保留：getYarnLengthFeedbackRows仍被feedYarnTable/yarnLengthDetailsSheet使用。旧yarnLengthSolverFeedback模板及私有failureMessage只给PBR页，删除后成为待批准扩展裁剪候选；当前计保留，不把整文件退役。 |
| `src/fabricForm/constrainedOptimizer.js` | 保留 | 保留：§1.4明确保留T1/fabricForm及其model/solve/topology子目录；删除项无运行时反向依赖。 |
| `src/fabricForm/fabricFormInitialGeometry.js` | 保留 | 保留：§1.4明确保留T1/fabricForm及其model/solve/topology子目录；删除项无运行时反向依赖。 |
| `src/fabricForm/fabricFormMetrics.js` | 保留 | 保留：§1.4明确保留T1/fabricForm及其model/solve/topology子目录；删除项无运行时反向依赖。 |
| `src/fabricForm/fabricFormParams.js` | 保留 | 保留：§1.4明确保留T1/fabricForm及其model/solve/topology子目录；删除项无运行时反向依赖。 |
| `src/fabricForm/fabricFormTopology.js` | 保留 | 保留：§1.4明确保留T1/fabricForm及其model/solve/topology子目录；删除项无运行时反向依赖。 |
| `src/fabricForm/model/dofLayout.js` | 保留 | 保留：§1.4明确保留T1/fabricForm及其model/solve/topology子目录；删除项无运行时反向依赖。 |
| `src/fabricForm/model/fabricModel.js` | 保留 | 保留：§1.4明确保留T1/fabricForm及其model/solve/topology子目录；删除项无运行时反向依赖。 |
| `src/fabricForm/model/kernelView.js` | 保留 | 保留：§1.4明确保留T1/fabricForm及其model/solve/topology子目录；删除项无运行时反向依赖。 |
| `src/fabricForm/model/t1PlainJerseyModel.js` | 保留 | 保留：§1.4明确保留T1/fabricForm及其model/solve/topology子目录；删除项无运行时反向依赖。 |
| `src/fabricForm/model/t1Reporting.js` | 保留 | 保留：§1.4明确保留T1/fabricForm及其model/solve/topology子目录；删除项无运行时反向依赖。 |
| `src/fabricForm/periodicCell.js` | 保留 | 保留：§1.4明确保留T1/fabricForm及其model/solve/topology子目录；删除项无运行时反向依赖。 |
| `src/fabricForm/periodicContact.js` | 保留 | 保留：§1.4明确保留T1/fabricForm及其model/solve/topology子目录；删除项无运行时反向依赖。 |
| `src/fabricForm/rodBending.js` | 保留 | 保留：§1.4明确保留T1/fabricForm及其model/solve/topology子目录；删除项无运行时反向依赖。 |
| `src/fabricForm/solve/solveFabricModel.js` | 保留 | 保留：§1.4明确保留T1/fabricForm及其model/solve/topology子目录；删除项无运行时反向依赖。 |
| `src/fabricForm/solveFabricCell.js` | 保留 | 保留：§1.4明确保留T1/fabricForm及其model/solve/topology子目录；删除项无运行时反向依赖。 |
| `src/fabricForm/topology/discretize.js` | 保留 | 保留：§1.4明确保留T1/fabricForm及其model/solve/topology子目录；删除项无运行时反向依赖。 |
| `src/fabricForm/topology/knitGraph.js` | 保留 | 保留：§1.4明确保留T1/fabricForm及其model/solve/topology子目录；删除项无运行时反向依赖。 |
| `src/fabricForm/topology/stitchTemplates.js` | 保留 | 保留：§1.4明确保留T1/fabricForm及其model/solve/topology子目录；删除项无运行时反向依赖。 |
| `src/fabricForm/yarnContact.js` | 保留 | 保留：§1.4明确保留T1/fabricForm及其model/solve/topology子目录；删除项无运行时反向依赖。 |
| `src/fabricGeometry/crossingEvents.js` | 保留 | 保留：§1.4明确保留结构几何和BL-0同源中心线；不因历史3D文字误删。 |
| `src/fabricGeometry/crossingOrderTemplate.js` | 保留 | 保留：§1.4明确保留结构几何和BL-0同源中心线；不因历史3D文字误删。 |
| `src/fabricGeometry/crossingTracking.js` | 保留 | 保留：§1.4明确保留结构几何和BL-0同源中心线；不因历史3D文字误删。 |
| `src/fabricGeometry/geometryChecks.js` | 保留 | 保留：§1.4明确保留结构几何和BL-0同源中心线；不因历史3D文字误删。 |
| `src/fabricGeometry/index.js` | 保留 | 保留：§1.4明确保留结构几何和BL-0同源中心线；不因历史3D文字误删。 |
| `src/fabricGeometry/relaxGeometry.js` | 保留 | 保留：§1.4明确保留结构几何和BL-0同源中心线；不因历史3D文字误删。 |
| `src/fabricGeometry/segmentContact.js` | 保留 | 保留：§1.4明确保留结构几何和BL-0同源中心线；不因历史3D文字误删。 |
| `src/fabricGeometry/segmentScratch.js` | 保留 | 保留：§1.4明确保留结构几何和BL-0同源中心线；不因历史3D文字误删。 |
| `src/fabricGeometry/stableStep.js` | 保留 | 保留：§1.4明确保留结构几何和BL-0同源中心线；不因历史3D文字误删。 |
| `src/fabricGeometry/structureInput.js` | 保留 | 保留：§1.4明确保留结构几何和BL-0同源中心线；不因历史3D文字误删。 |
| `src/fabricGeometry/templateCenterlines.js` | 保留 | 保留：§1.4明确保留结构几何和BL-0同源中心线；不因历史3D文字误删。 |
| `src/fabricTexture/ambientOcclusion.js` | 保留 | 保留：§1.4明确保留面料纹理/结构贴图、导出和Worker管线；未发现对拟删B链的源码导入。 |
| `src/fabricTexture/bakeGeometry.js` | 保留 | 保留：§1.4明确保留面料纹理/结构贴图、导出和Worker管线；未发现对拟删B链的源码导入。 |
| `src/fabricTexture/boxPrefilter.js` | 保留 | 保留：§1.4明确保留面料纹理/结构贴图、导出和Worker管线；未发现对拟删B链的源码导入。 |
| `src/fabricTexture/centerline.js` | 保留 | 保留：§1.4明确保留面料纹理/结构贴图、导出和Worker管线；未发现对拟删B链的源码导入。 |
| `src/fabricTexture/composeMaps.js` | 保留 | 保留：§1.4明确保留面料纹理/结构贴图、导出和Worker管线；未发现对拟删B链的源码导入。 |
| `src/fabricTexture/fabricTextureJobs.js` | 保留 | 保留：§1.4明确保留面料纹理/结构贴图、导出和Worker管线；未发现对拟删B链的源码导入。 |
| `src/fabricTexture/fabricTexturePipeline.js` | 保留 | 保留：§1.4明确保留面料纹理/结构贴图、导出和Worker管线；未发现对拟删B链的源码导入。 |
| `src/fabricTexture/fabricTextureWorker.js` | 保留 | 保留：§1.4明确保留面料纹理/结构贴图、导出和Worker管线；未发现对拟删B链的源码导入。 |
| `src/fabricTexture/metadata.js` | 保留 | 保留：§1.4明确保留面料纹理/结构贴图、导出和Worker管线；未发现对拟删B链的源码导入。 |
| `src/fabricTexture/png.js` | 保留 | 保留：§1.4明确保留面料纹理/结构贴图、导出和Worker管线；未发现对拟删B链的源码导入。 |
| `src/fabricTexture/review.js` | 保留 | 保留：§1.4明确保留面料纹理/结构贴图、导出和Worker管线；未发现对拟删B链的源码导入。 |
| `src/fabricTexture/sourceImageAlpha.js` | 保留 | 保留：§1.4明确保留面料纹理/结构贴图、导出和Worker管线；未发现对拟删B链的源码导入。 |
| `src/fabricTexture/structureCenterlines.js` | 保留 | 保留：§1.4明确保留面料纹理/结构贴图、导出和Worker管线；未发现对拟删B链的源码导入。 |
| `src/fabricTexture/structureTextureMetadata.js` | 保留 | 保留：§1.4明确保留面料纹理/结构贴图、导出和Worker管线；未发现对拟删B链的源码导入。 |
| `src/fabricTexture/structureTexturePipeline.js` | 保留 | 保留：§1.4明确保留面料纹理/结构贴图、导出和Worker管线；未发现对拟删B链的源码导入。 |
| `src/fabricTexture/textureExport.js` | 保留 | 保留：§1.4明确保留面料纹理/结构贴图、导出和Worker管线；未发现对拟删B链的源码导入。 |
| `src/fabricTexture/workbenchPreview.js` | 保留 | 保留：§1.4明确保留面料纹理/结构贴图、导出和Worker管线；未发现对拟删B链的源码导入。 |
| `src/fabricTexture/yarnFuzz.js` | 保留 | 保留：§1.4明确保留面料纹理/结构贴图、导出和Worker管线；未发现对拟删B链的源码导入。 |
| `src/fabricTexture/yarnMaterial.js` | 保留 | 保留：§1.4明确保留面料纹理/结构贴图、导出和Worker管线；未发现对拟删B链的源码导入。 |
| `src/i18n/index.js` | 保留 | 保留：仅knitscape-language持久化与翻译API。 |
| `src/i18n/languages.js` | 保留 | 保留：四语元信息和knitscape-language键。 |
| `src/lib/Bimp.js` | 保留 | 保留：getYarnLengthFeedbackRows仍被feedYarnTable/yarnLengthDetailsSheet使用。旧yarnLengthSolverFeedback模板及私有failureMessage只给PBR页，删除后成为待批准扩展裁剪候选；当前计保留，不把整文件退役。 |
| `src/simulation/Pattern.js` | 保留 | 保留：getYarnLengthFeedbackRows仍被feedYarnTable/yarnLengthDetailsSheet使用。旧yarnLengthSolverFeedback模板及私有failureMessage只给PBR页，删除后成为待批准扩展裁剪候选；当前计保留，不把整文件退役。 |
| `src/simulation/ProcessModel.js` | 保留 | 保留：getYarnLengthFeedbackRows仍被feedYarnTable/yarnLengthDetailsSheet使用。旧yarnLengthSolverFeedback模板及私有failureMessage只给PBR页，删除后成为待批准扩展裁剪候选；当前计保留，不把整文件退役。 |
| `src/simulation/YarnModel.js` | 保留 | 保留：getYarnLengthFeedbackRows仍被feedYarnTable/yarnLengthDetailsSheet使用。旧yarnLengthSolverFeedback模板及私有failureMessage只给PBR页，删除后成为待批准扩展裁剪候选；当前计保留，不把整文件退役。 |
| `src/simulation/classic2dRenderer.js` | 保留 | 保留：最终织物纯色三层Canvas绘制，不读取texturePerformanceMode；不改数值或路径。 |
| `src/simulation/computeYarnSimulation.js` | 保留 | 保留：getYarnLengthFeedbackRows仍被feedYarnTable/yarnLengthDetailsSheet使用。旧yarnLengthSolverFeedback模板及私有failureMessage只给PBR页，删除后成为待批准扩展裁剪候选；当前计保留，不把整文件退役。 |
| `src/simulation/needleArrangementOverlay.js` | 保留 | 保留：getYarnLengthFeedbackRows仍被feedYarnTable/yarnLengthDetailsSheet使用。旧yarnLengthSolverFeedback模板及私有failureMessage只给PBR页，删除后成为待批准扩展裁剪候选；当前计保留，不把整文件退役。 |
| `src/simulation/previewValidity.js` | 保留 | 保留：getYarnLengthFeedbackRows仍被feedYarnTable/yarnLengthDetailsSheet使用。旧yarnLengthSolverFeedback模板及私有failureMessage只给PBR页，删除后成为待批准扩展裁剪候选；当前计保留，不把整文件退役。 |
| `src/simulation/rowLengthLoopModel.js` | 保留 | 保留：纱长模型、弧长、pathEndpoints/samplePathData，虽被B调用，仍为求解及路径几何依赖。与yarnPathSampler同名导出须按模块辨认。 |
| `src/simulation/simulationSnapshot.js` | 保留 | 保留：getYarnLengthFeedbackRows仍被feedYarnTable/yarnLengthDetailsSheet使用。旧yarnLengthSolverFeedback模板及私有failureMessage只给PBR页，删除后成为待批准扩展裁剪候选；当前计保留，不把整文件退役。 |
| `src/simulation/simulationViewport.js` | 保留 | 保留：Classic投影及缩放/尺寸计算；不能因host删除公有projection入口而删共享实现。 |
| `src/simulation/yarnLengthMetrics.js` | 保留 | 保留：getYarnLengthFeedbackRows仍被feedYarnTable/yarnLengthDetailsSheet使用。旧yarnLengthSolverFeedback模板及私有failureMessage只给PBR页，删除后成为待批准扩展裁剪候选；当前计保留，不把整文件退役。 |
| `src/simulation/yarnLengthSolver.js` | 保留 | 保留：getYarnLengthFeedbackRows仍被feedYarnTable/yarnLengthDetailsSheet使用。旧yarnLengthSolverFeedback模板及私有failureMessage只给PBR页，删除后成为待批准扩展裁剪候选；当前计保留，不把整文件退役。 |
| `src/simulation/yarnPathGeometry.js` | 保留 | 保留：computeYarnSimulation及投影的中心线路径，不是仅服务PBR的UV strip。 |
| `src/simulation/yarnRenderItems.js` | 保留 | 保留：Classic renderer所消费的解析绘制项；PBR共享不能成为删除理由。 |
| `src/simulation/yarnSimulationWorker.js` | 保留 | 保留：getYarnLengthFeedbackRows仍被feedYarnTable/yarnLengthDetailsSheet使用。旧yarnLengthSolverFeedback模板及私有failureMessage只给PBR页，删除后成为待批准扩展裁剪候选；当前计保留，不把整文件退役。 |
| `src/ui/iosControls.js` | 保留 | 保留：getYarnLengthFeedbackRows仍被feedYarnTable/yarnLengthDetailsSheet使用。旧yarnLengthSolverFeedback模板及私有failureMessage只给PBR页，删除后成为待批准扩展裁剪候选；当前计保留，不把整文件退役。 |
| `src/ui/iosIcons.js` | 保留 | 保留：getYarnLengthFeedbackRows仍被feedYarnTable/yarnLengthDetailsSheet使用。旧yarnLengthSolverFeedback模板及私有failureMessage只给PBR页，删除后成为待批准扩展裁剪候选；当前计保留，不把整文件退役。 |
| `src/utils.js` | 保留 | 保留：getYarnLengthFeedbackRows仍被feedYarnTable/yarnLengthDetailsSheet使用。旧yarnLengthSolverFeedback模板及私有failureMessage只给PBR页，删除后成为待批准扩展裁剪候选；当前计保留，不把整文件退役。 |
| `src/views/downloadModal.js` | 保留 | 保留：getYarnLengthFeedbackRows仍被feedYarnTable/yarnLengthDetailsSheet使用。旧yarnLengthSolverFeedback模板及私有failureMessage只给PBR页，删除后成为待批准扩展裁剪候选；当前计保留，不把整文件退役。 |
| `src/views/feedYarnTable.js` | 保留 | 保留：openYarnLibraryForAsset(yarnId)沿用；无pbrView选中状态依赖，R8作废不要求改此表。 |
| `src/views/knittabilityPanel.js` | 保留 | 保留：getYarnLengthFeedbackRows仍被feedYarnTable/yarnLengthDetailsSheet使用。旧yarnLengthSolverFeedback模板及私有failureMessage只给PBR页，删除后成为待批准扩展裁剪候选；当前计保留，不把整文件退役。 |
| `src/views/knittabilitySettingsSheet.js` | 保留 | 保留：getYarnLengthFeedbackRows仍被feedYarnTable/yarnLengthDetailsSheet使用。旧yarnLengthSolverFeedback模板及私有failureMessage只给PBR页，删除后成为待批准扩展裁剪候选；当前计保留，不把整文件退役。 |
| `src/views/singleJerseyCamProgramEditor.js` | 保留 | 保留：getYarnLengthFeedbackRows仍被feedYarnTable/yarnLengthDetailsSheet使用。旧yarnLengthSolverFeedback模板及私有failureMessage只给PBR页，删除后成为待批准扩展裁剪候选；当前计保留，不把整文件退役。 |
| `src/views/uiButton.js` | 保留 | 保留：downloadModal仍调用buttonIcon("download")，不能随debugPane整删；既有未使用图标不扩大本次范围。 |
| `src/views/yarnLengthBatchSheet.js` | 保留 | 保留：getYarnLengthFeedbackRows仍被feedYarnTable/yarnLengthDetailsSheet使用。旧yarnLengthSolverFeedback模板及私有failureMessage只给PBR页，删除后成为待批准扩展裁剪候选；当前计保留，不把整文件退役。 |
| `src/views/yarnLengthDetailsSheet.js` | 保留 | 保留：getYarnLengthFeedbackRows仍被feedYarnTable/yarnLengthDetailsSheet使用。旧yarnLengthSolverFeedback模板及私有failureMessage只给PBR页，删除后成为待批准扩展裁剪候选；当前计保留，不把整文件退役。 |
| `src/views/yarnLengthSolverFeedback.js` | 保留 | 保留：getYarnLengthFeedbackRows仍被feedYarnTable/yarnLengthDetailsSheet使用。旧yarnLengthSolverFeedback模板及私有failureMessage只给PBR页，删除后成为待批准扩展裁剪候选；当前计保留，不把整文件退役。 |
| `src/views/yarnLibrary.js` | 保留 | 保留：扫描/PBR导入、清除、物理重复长度、颜色、分配/跳转；使用pbr相关i18n不代表PBR页。 |
| `src/yarnTexture/yarnAssetRegistry.js` | 保留 | 保留：资产Blob/objectURL持有及导入/项目包依赖；不是PBR页面专用缓存。 |
| `src/yarnTexture/yarnScanTexture.js` | 保留 | 保留：纱线库扫描/PBR导入、规范化、图像加载共享实现。439–462 createTintedTextureCanvas在B退役后仅为遗留画笔使用，因§1.4显式保留本模块及现有检查覆盖，本轮不擅删，交架构师裁定。 |

#### 目录覆盖与引用核对

| 目录 | 当前跟踪文件数 |
|---|---|
| `src` | 4 |
| `src/actions` | 9 |
| `src/adapters` | 1 |
| `src/assets` | 1 |
| `src/assets/symbols` | 3 |
| `src/codeGuide` | 7 |
| `src/components` | 5 |
| `src/domain` | 9 |
| `src/events` | 4 |
| `src/fabricForm` | 10 |
| `src/fabricForm/model` | 5 |
| `src/fabricForm/solve` | 1 |
| `src/fabricForm/topology` | 3 |
| `src/fabricGeometry` | 11 |
| `src/fabricTexture` | 19 |
| `src/i18n` | 3 |
| `src/lib` | 1 |
| `src/simulation` | 23 |
| `src/ui` | 2 |
| `src/views` | 19 |
| `src/yarnTexture` | 2 |

引用检索覆盖：文件名 / import路径、整删模块全部命名导出、GLOBAL_STATE字段与监听changes、`pbr25d` / `pbr-workbench-active` / `operation-*` / `debug-*` / `texturePerformance`、`data-code-guide-key` 和 `code-guide-ui`。含 `src/`、`scripts/`、`tools/` 调用者；脚本断言逐项处理由检查清单记录。不同模块的同名 `samplePathData` 未混为一体。没有用字符串含 `pbr` 作为整删依据。

锚点共 **20 个逻辑键**：taskbar七个（brand/title/new/import/export/settings/fullscreen），needleArrangementBar四个（gauge/needle-pitch/preview-needles/preview-courses），runSimulation六个（canvas/flip/zoom-out/zoom-range/zoom-in/fit），settings.language、yarn.performance、layout.split各一个。index.js:73的注释重复写了layout.split字符串，不重复计键。只除属性/注入，不除原控件。

所有源代码保留模块的导入边界补充：`findYarnTextureVRange` 三处有效导入（fabricTextureWorkbench:204/295、scripts/lib/fabric-texture-material-input.mjs:30）必须一起迁移；新增 `src/yarnTexture/yarnTextureVRange.js` 保存旧函数83–115逐字节切片，建议连同82的说明注释保留。不移动 shader/cache/materialMaps，不新建第二份算法。该函数使用参数与内建数组/Math，无外部模块依赖。


### 1.2 根目录、构建配置与仓库杂项

| 文件 | 建议 | 范围／理由 |
|---|---|---|
| `styles.css` | 部分删除 | 按第5节逐选择器清单删除 PBR/定位/演示/性能专属规则（调试样式位于debugPane内联）；混合 .modal,.code-guide-drawer 与其他共享规则只剪选择器，保留 iOS 与面料纹理样式。 |
| `base.css` | 保留 | 与删除链无专属选择器；通用字体/重置保留。 |
| `index.html` | 保留 | 通用应用根与脚本加载；无 PBR/调试/定位/演示入口。 |
| `vite.config.js` | 部分删除 | 第1–2行移除仅 code-guide 用的 fileURLToPath/normalizePath；第4行不再需 command；第7–16行 define.CODE_GUIDE_ROOT 整段移除；保留 base="./" 与 index.html build input。 |
| `package.json` | 部分删除 | 移除 main、4条study:*、generate:code-guide-lines、deploy、app、dist:win、Electron顶层build配置、electron/electron-builder；validate:*删除/改写以第4节逐项审批表为准。保留 scripts.build、bake/review/export/golden、gh-pages、dev/host/preview及保留validate。准确行号见下表。 |
| `package-lock.json` | 部分删除 | C2-1 同步删除根 electron/electron-builder devDependency 和仅由它们可达的依赖记录；由 lock 依赖图/npm 原生更新产生，保留所有其他直接/共享依赖。C2-0 不修改lock、不安装卸载依赖。 |
| `README.md` | 保留 | C2-0/C2-1保留正文，C2-2才按第6节改 WebGL UV 预览等现状说明；未发现桌面/代码定位当前命令说明。 |
| `AGENTS.md` | 保留 | C2-2只处理任务相关现状；约束与历史证据不凭清理任务改写。 |
| `一键启动.bat` | 保留 | 用户明确保留的网页启动入口。 |
| `start-dev.bat` | 保留 | 用户明确保留的网页开发启动入口。 |
| `一键打包安装程序.bat` | 整文件删除 | 整个脚本仅安装Electron依赖并调用dist:win（19–20镜像、35打包命令），无网页入口。 |
| `electron/main.cjs` | 整文件删除 | Electron独占主进程，全文件删除；不影响Vite/浏览器运行。 |
| `.gitignore` | 保留 | release/ 忽略项继续保护本地已有安装产物，不需要为了删除Electron入口而清空用户本地产物。 |

`package.json` 的对应位置（仅用于C2-1方案，C2-0不改）：

| 基准行号 | 原文 | 处理 |
|---|---|---|
| 6 | `"main": "electron/main.cjs",` | 拟删除；validate项须按第4节批准 |
| 13 | `"study:fabric-form-section-a": "node scripts/run-fabric-form-section-stage-a.mjs",` | 拟删除；validate项须按第4节批准 |
| 22 | `"export:structure-centerlines": "node scripts/export-structure-centerlines.mjs",` | 保留 |
| 24 | `"study:fabric-form-r3b": "node scripts/run-fabric-form-r3b-study.mjs",` | 拟删除；validate项须按第4节批准 |
| 25 | `"study:fabric-form-r3a": "node scripts/run-fabric-form-r3a-study.mjs",` | 拟删除；validate项须按第4节批准 |
| 26 | `"study:fabric-form-r2": "node scripts/run-fabric-form-r2-study.mjs",` | 拟删除；validate项须按第4节批准 |
| 32 | `"validate:operation-demo": "node scripts/validate-operation-demo.mjs",` | 拟删除；validate项须按第4节批准 |
| 41 | `"build": "vite build",` | 保留 |
| 42 | `"generate:code-guide-lines": "node scripts/generate-code-guide-lines.mjs",` | 拟删除；validate项须按第4节批准 |
| 44 | `"validate:code-guide": "node scripts/validate-code-guide.mjs",` | 拟删除；validate项须按第4节批准 |
| 77 | `"deploy": "vite build && echo knitscape.net > ./dist/CNAME && gh-pages -d dist",` | 拟删除；validate项须按第4节批准 |
| 82 | `"app": "vite build && electron .",` | 拟删除；validate项须按第4节批准 |
| 83 | `"dist:win": "vite build && electron-builder --win"` | 拟删除；validate项须按第4节批准 |
| 95 | `"electron": "^45.4.1",` | 拟删除；validate项须按第4节批准 |
| 96 | `"electron-builder": "^26.18.0",` | 拟删除；validate项须按第4节批准 |
| 97 | `"gh-pages": "^5.0.0",` | 保留 |
| 100 | `"build": {` | 拟删除；validate项须按第4节批准 |

顶层 Electron `build` 对象为 package.json:100–138；其中嵌套 win/nsis 配置随对象移除，绝不能误删 scripts.build。依赖只处理 Electron 及其独占传递依赖；未在任务书列出的其他 devDependency/dependency 即使看似未用也不借此顺手移除。

下表列出两个指定贴图目录的全部17个已跟踪文件；它们是仓库杂项资产，不计入“源码文件155条”的口径。两个目录名无运行时路径引用。逐个 basename 检索得到182处匹配：160处为 SOP fixture 的包内 fileName 元数据；12处实际读的是保留目录 public/materials/white-gray-yarn/；10处是结构贴图哈希表中输出文件名的子串，并不读取拟删目录。保留 Yarn Library 的导入、资源注册与 .knitscape 包内 assets；不把这17个文件的删除扩大为贴图功能删除。

| 资产路径 | 建议 | 文件字节数 |
|---|---|---|
| `KnitScape_PBR_Test_Assets/Yarn_A_Cotton_Blue/Yarn_A_Cotton_Blue_AO.png` | 整文件删除 | 101847 |
| `KnitScape_PBR_Test_Assets/Yarn_A_Cotton_Blue/Yarn_A_Cotton_Blue_BaseColor.png` | 整文件删除 | 127270 |
| `KnitScape_PBR_Test_Assets/Yarn_A_Cotton_Blue/Yarn_A_Cotton_Blue_Height.png` | 整文件删除 | 91530 |
| `KnitScape_PBR_Test_Assets/Yarn_A_Cotton_Blue/Yarn_A_Cotton_Blue_Normal.png` | 整文件删除 | 326066 |
| `KnitScape_PBR_Test_Assets/Yarn_A_Cotton_Blue/Yarn_A_Cotton_Blue_Roughness.png` | 整文件删除 | 48066 |
| `KnitScape_PBR_Test_Assets/Yarn_B_Polyester_Orange/Yarn_B_Polyester_Orange_AO.png` | 整文件删除 | 94928 |
| `KnitScape_PBR_Test_Assets/Yarn_B_Polyester_Orange/Yarn_B_Polyester_Orange_BaseColor.png` | 整文件删除 | 119625 |
| `KnitScape_PBR_Test_Assets/Yarn_B_Polyester_Orange/Yarn_B_Polyester_Orange_Height.png` | 整文件删除 | 79103 |
| `KnitScape_PBR_Test_Assets/Yarn_B_Polyester_Orange/Yarn_B_Polyester_Orange_Normal.png` | 整文件删除 | 277148 |
| `KnitScape_PBR_Test_Assets/Yarn_B_Polyester_Orange/Yarn_B_Polyester_Orange_Roughness.png` | 整文件删除 | 43753 |
| `PBR/white_gray_yarn_PBR/yarn_basecolor_alpha.png` | 整文件删除 | 875988 |
| `PBR/white_gray_yarn_PBR/yarn_height.png` | 整文件删除 | 187334 |
| `PBR/white_gray_yarn_PBR/yarn_metallic.png` | 整文件删除 | 1604 |
| `PBR/white_gray_yarn_PBR/yarn_normal_directx.png` | 整文件删除 | 482965 |
| `PBR/white_gray_yarn_PBR/yarn_normal_opengl.png` | 整文件删除 | 482847 |
| `PBR/white_gray_yarn_PBR/yarn_opacity.png` | 整文件删除 | 112145 |
| `PBR/white_gray_yarn_PBR/yarn_roughness.png` | 整文件删除 | 97465 |

资产合计：`PBR/` 7个、2,240,348 bytes；`KnitScape_PBR_Test_Assets/` 10个、1,309,336 bytes。这里只列 git 已跟踪内容；不删除工作区外资料、`.git` 历史、用户已生成安装包或归档。

**BL-0 保留核对**：`scripts/export-structure-centerlines.mjs` 与 npm `export:structure-centerlines` 保留；`tools/blender/` 全部6个文件保留：

- `tools/blender/bake_knit_texture.py`。
- `tools/blender/compare_knit_texture.mjs`。
- `tools/blender/compare_knit_texture.test.mjs`。
- `tools/blender/test_export_structure_centerlines.mjs`。
- `tools/blender/validate_bake.py`。
- `tools/blender/validate_render.py`。

其他保留入口：`scripts/bake-fabric-texture.mjs`、`bake-structure-texture.mjs`、`run-fabric-geometry-review.mjs`、`golden-fabric-form-solve.mjs` 与四个 `browser-yarn-length-*`。浏览器检查的具体迁移见第4节；lib依赖见第7节。

资产路径核对证据：`scripts/lib/fabric-texture-png-checks.mjs:159–162`、`fabric-texture-fuzz-checks.mjs:207–208`、`fabric-texture-job-checks.mjs:52–53`、`fabric-texture-review.mjs:39–40`、`fabric-texture-part0-review.mjs:25–26`、`fabric-texture-tangent-passage-checks.mjs:231–232` 全部使用 `public/materials/white-gray-yarn/`；`structure-texture-input.mjs:12–41` 按 ZIP `assetRef` 读取材料。上述 public 素材、SOP 包和 fixture 全部保留。

## 2. 状态、项目包与 localStorage

### GLOBAL_STATE 删除与保留方式

| 状态 | 定义 / 运行时引用 | C2-1 方式 | 当前持久化结论 |
|---|---|---|---|
| `pbrView`（scale/pan/flipped/visibleYarnId；交互还写 previewScale/previewPan） | state:19；pbrWorkbench、host:58/87、runSimulation:345 | 删初始化、整个PBR页面读写、host目标/指针及监听；U-0 R8去纱线库选中行为随入口作废 | 不在项目白名单、不在导入action、不写localStorage |
| `texturePerformanceMode` | state:26；纹理控件/actions/PBR renderer/兼容simulate；host:104及runSimulation:348透传 | 删字段和常量；控件、相关actions整体退役；不动Classic渲染 | 同上 |
| `texturePreviewInteractionActive` | state:27；texturePerformance actions、host:105、runSimulation:348与PBR读取 | 删字段和begin/end/cancel相关调用；仅删除纹理性能状态，不删除simPreviewScale/Pan | 同上 |
| `debug` | state:50；settingsModal:31–32、keypressEvents:14–17、view:61、debugPane | 删初值、开关、d热键、挂载和面板 | 同上 |
| `heldKeys` | state:52；keypressEvents:26–34维护；debugPane:110–115读取 | 唯一真实UI读取者是拟删面板；删除集合和keydown/keyup中的维护，Ctrl+S/Escape保留 | 同上；Set没有被整个state序列化 |
| `reverseScroll` | state:43；settingsModal:22–25；simulationPointerInteraction:36 | 删开关和字段；轮缩放固定负deltaY ×1.1、非负deltaY ×0.9，与原false分支逐表达式相同 | 同上 |

`operationDemoEnabled` / `operationCursor` 是 runSimulation:24–25 的模块局部变量，**不是 GLOBAL_STATE**；删其全部读写/聚焦/状态文字即可，不加项目迁移。codeGuide 的 activeCodeGuideKey 是独立模块局部变量，`?codeGuide=1` 是 URL 查询，无项目存储；删除后普通初始化不再被查询参数截断。

以下状态不能误删：`workbenchMode` 仍在 Classic/面料纹理之间切换；`workspaceMode` 仍在三角座/纱线库之间切换；`fabricTextureView` 仍控制面料页；`simScale` / `simPan`、`simPreviewScale` / `simPreviewPan` 和 `flipped` 仍为 Classic 显示状态；`projectGeneration` / `feedYarnStructureRevision` 是项目替换与异步失效隔离的基础。`visibleYarnId` 是 runSimulation 中保留的局部状态，不等于 PBR 页面字段。

### 持久化证据与旧文件兼容范围

1. `actions/exporters.js:7–24 getProjectData` 构造明确的项目对象，并不序列化 GLOBAL_STATE。`actions/projectPackage.js:11–14` 的白名单只含 width/height/repeats/yarnPalette/yarnSequence/yarnPlies/yarnLibrary/singleJerseyCamProgram/needleArrangement/needleArrangementInputs/machineGauge，另有可选 knittabilitySettings。上述待删六字段均不在其中。`prepareProjectForSave:44–61` 再次过滤字段；`createProjectPackage:117–150` 只将过滤结果写进project.json和纱线资源。
2. `projectPackage.js:21–41` 的 format/version/requiredCapabilities不涉及页面；当前允许v2/v3，放松纱长能力仍遵守现有规则。`importers.js:58–90 loadJSON` 通过 `yarnProjectFields:20–49` 显式取机器/纱线字段，再写knittabilitySettings、workspaceMode及预览尺寸。它不把输入JSON直接spread进状态，因此即使旧文件顶层附带pbrView/debug/reverseScroll等额外字段，仍不读它们。`state.js:55–63 loadWorkspace` 虽可合并对象，但当前生产导入链不调用它；不以此泛用函数臆造项目持久化路径，也不在C2扩大删除它。
3. `rg localStorage/sessionStorage/indexedDB/getItem/setItem` 对全部src检索，仅 i18n/index.js:4–25 使用localStorage；键名由i18n/languages.js:2给出 `knitscape-language`。没有待删字段对应的存取代码，没有需清理的应用存储键，不主动清空用户localStorage。只能证明本次基准与下面实物，不能宣称核对过用户所有历史版本/全部项目。
4. 本次只读解压核对了两份真实包（没有运行验证脚本）：均为format=knitscape、version=3、48×60，manifest含requiredCapabilities；上述六字段及workbenchMode/fabricTextureView均不存在。`public/current-SOP.knitscape` SHA-256为 `5d63412da9ca4b8e95961d713af41beb614f27b6cc3647030861968b62cb6fb4`；AGENTS §6指定外部包 `C:/Users/liuchen/Documents/KnitScape/archives/knitscape-sop-retest-2026-10-29/browser-continuation/SOP-restored-23-8x3-retest.knitscape` SHA-256为 `5ff940f1c643618609974a4f8b1d97323b9dce39edee812e3bb312f74fb40b4d`。两文件字节不同，不能互换并声称同一输入。
5. 结论是 **C2不改项目格式/白名单/version/capability/资产路径，现有有效v2/v3包和原本支持的JSON导入不应新增兼容门槛**；不承诺原本不支持的格式突然能打开。C2-1复用保留的pbr-persistence、u1u2-domain及实际导入/导出检查确认；按原断言检验机器、排针、Gauge、Feed targets、纱线贴图/原图、物理重复长度、knittabilitySettings，不能因PBR页删除删掉资产持久化保护。

## 3. 保留功能不变的证据方案（C2-1执行，本轮未执行）

### Classic 2D：指定 SOP 的逐像素对照

- **先固定输入和环境**：删除代码前在基准main抓取对照；执行后在同一机器、同一浏览器二进制/版本、同一GPU/Canvas后端、同一DPR、视口、语言、字体、浏览器缩放100%下复测。输入绑定上述外部SOP完整SHA-256，另将public包用于兼容回归。建议首套固定1600×1000、DPR=1；同时记录实际`#sim-after-container`的bounding rect、三层Canvas width/height和CSS尺寸。不得通过事后缩放图片或改变容差掩盖尺寸差异。
- **走真实入口**：新页面导入指定包，进入Classic三角座页，等共享计算pending=false、solver结果完整和previewHost ready/渲染帧完成。记录快照签名、16槽纱长结果/previewValidity、当前针数/行数/Gauge、可见纱线、simScale/pan、flipped；不把DEV细线或机器演示叠层混入正常最终织物。
- **分层数据与最终合成两层验收**：抓back-arranged、mid-arranged、front-arranged三张Canvas的尺寸与`getImageData(...).data`原始RGBA，逐字节比较并存SHA-256；另截取实际最终织物视口区域，解码后比较像素（排除任务栏、标题、已删演示菜单等非织物区域）。前者定位绘制变化，后者验证Canvas层顺序、翻面CSS、pan/scale以及样式。只比较Canvas原图不足以覆盖翻面；只比整页截图会混入被批准删除的UI。
- **场景**：全部纱线正面/反面；每支实际参与纱线分别可见（不假定库中未用资产有路径）；默认1倍与既有缩放/拖动后的位置。每个场景先记录并复用同一状态；不同环境的抗锯齿差异不得放宽为“近似相同”。验收为相同尺寸、逐通道差异像素数0、最大绝对差0；失败则保留diff图/首个坐标、两边RGBA和状态，定位影响保留功能的删除段。
- **额外行为**：空机器错误/新建/撤回排针/导入在原语义下处理；查看纱线、翻面、目标纱长求解反馈继续走现有纯函数与协调器。保留`classic2dRenderer`、`yarnRenderItems`、`projectSimulationViewport`和求解器，不复制第二套计算。固定视口下若删菜单导致织物可视尺寸变化，本轮不把变化称为逐像素通过；先回报并保持原有织物区域尺寸。

### T1 与结构贴图：逐字节不变

- 保留 `validate:fabric-structure-texture`；其 `scripts/validate-fabric-structure-texture.mjs:31–114` 保存 **82项T1预期哈希**，287处调用 `captureT1Baseline`。复用 `scripts/lib/structure-texture-t1-baseline.mjs:30–63`；两份T1 fixture、default/test-material、fabric/strip、固定generatedAt/prefix/generatorVersion、pxPerMm=200和repeat均原样，逐项SHA-256比较，并比较文件键集合相等（不能少跑后宣称通过）。PNG与metadata均包含，不修改金标准。
- 同一保留validator仍检查结构贴图的几何/贴图、确定性、平移、材质、尺寸、法线、失败输入和FT-2b哈希。`structure-texture-ft2b-baseline.mjs`在318/416两处被调用，不把旧PBR preview断言与结构贴图混退役。对reference/all-k在删除前后用相同case、源文件/材质、seed、pxPerMm、generatedAt/generatorVersion生成，输出文件名集合相同，每个PNG与确定化metadata逐字节相等；既有阈值、计数、顺序、错误类型保持原值。
- `findYarnTextureVRange`迁移是唯一触及面料页共享算法路径的变动：先以基准文件83–115切片与新文件函数逐字比较（函数体不能改）；迁移两个应用import和CLI material helper import；原 `validate-texture-cache-lifecycle.mjs:52–74` 中VRange全部精确结果保护（六种全范围fixture、窄条/噪点、两个非法尺寸输入）须迁到保留检查，仍含 `[.18,.32]` 与各 `[0,1]` fallback，不删除数值保护。随后真实浏览器纱线库导入扫描/PBR贴图，面料页读取原材质、生成纱线条带并导出，证明新动态导入不报错、VRange一致。
- 两层证据不可相互替代：82项canonical材质哈希本身已预设vRange，不能单独证明浏览器扫描素材仍经正确crop函数；必须保留函数精确案例和真实材质导入链。仅看到T1页截图也不能证明导出字节相同。
- 证据目录建议 `C:/Users/liuchen/Documents/KnitScape/archives/c2-cleanup-2026-12-03/C2-1/` 下分 baseline/post/pixels/textures/logs；使用既有 `KNITSCAPE_STRUCTURE_TEXTURE_VALIDATION_OUT` 指向该目录保存原始日志/输出。C2-0没有运行这些检查，历史报告通过不能当本轮结果。

### 指针、滚轮与触摸：按当前真实入口回放

| 入口 / 场景 | 当前实现与应保持事实 | C2-1证据 |
|---|---|---|
| Classic左键拖动 | pointer:49–72只接受button=0；起点pan+client差值；capture；up/cancel/leave或buttons=0结束 | 同一事件序列前后pan逐值相同，拖动后图像相同；右键不拖；取消后不再移动；监听/捕获释放 |
| Classic滚轮 | pointer:30–47；负deltaY×1.1、其余×0.9；0.6/6上下界；**锚点除数2**；120ms合并，simPreviewScale/Pan暂态，结束才提交 | 在中心及偏心点回放同一delta序列，提交前/后分别记录scale/pan/preview字段，数值逐值相等；越界不提交；idle后无残留preview；无需纹理性能state也仍能缩放 |
| Classic缩放按钮/滑条/适配 | runSimulation:185–201；actions/zoomFit不改 | 移除runPreviewInteraction外壳后直接执行原action；正负按钮、range和fit对应的scale/pan及图片保持；控件不冒泡为织物拖动 |
| Classic移动触摸 | index:38–42手机入口；touch:9–45单指pan，touchend/cancel清理 | 真正touch-capable浏览器或等效触摸事件回放，与基准相同的pan轨迹/停止行为；不因删除begin/end丢掉touch监听。当前没有自定义双指pinch，不新增或声称已验收该功能 |
| 工作区切换/项目替换/resize | host保留releaseAll、endSimulationPointerInteractions、endSimulationTouchInteractions及projectGeneration失效隔离 | 在拖动/轮缩放尚未结束时切Classic↔面料页、导入/新建，再回Classic，旧事件不写入新场景；resize/DPR匹配时尺寸和状态与基准相同 |
| 面料纹理页 | fabricTextureWorkbench:574–583仅注册resize重绘；652–653预览Canvas无pointer/wheel/touch handler；workbenchPreview只生成显示像素 | 先在基准确认真实行为，保持页面/侧栏滚动、触摸操作选择器/步进器/按钮、正反面/单根纱线切换、平铺次数以及resize重绘。它不使用simulationPointerInteraction，也没有pbrView依赖 |

**验收口径需架构师确认**：任务书要求“Classic与面料纹理页的拖动、滚轮缩放、触摸行为不变”，静态源码表明当前面料Canvas没有自定义拖动/轮缩放/触摸手势。方案按“保持当前已有行为”验收（包括不新增这些画布手势），不把不存在的功能写成已通过。C2-1基准浏览器若显示有未发现的实际交互，先定位来源并补报告，不根据静态推断贸然改动。

## 4. 检查脚本清点

基准 `main @ 5770450c94b9b875a0828a69b21f8bf73145ba66`。本轮只读源码，没有运行 validate、build 或浏览器回放；以下均为建议，必须由架构师批准后进入 C2-1。行号均指基准，补充原文见外部归档 `checks-entries.json`。

`scripts/validate.mjs:4–6` 从 `package.json` 动态选出所有 `validate:*`；当前恰为 **55 项**，没有固定清单。下表55项各出现一次。计数包含“需要间接helper修改”和“只清除废fixture字段”，不把这些误报为算法断言改变。

| 类别 | 项数 |
|---|---:|
| 整项退役（待批准） | 3 |
| 改写/部分退役（待批准） | 18 |
| 按U1U2 §5.1(1)迁移 | 1 |
| 改写：仅去顺带读取 | 4 |
| 改写：仅去fixture字段 | 5 |
| 改写：间接导入迁移 | 2 |
| 不受影响 | 22 |

推荐保持混合检查独立，整项退役3项，**55 → 52**；保留的两个混合检查可更名但数量不变。若获准把 `path-uv-yarn-texture` 的扫描/Library块完整并入 `yarn-library`，则51；若再把 `texture-cache-lifecycle` 的纯V范围块完整并入 `fabric-texture`，则50。合并前不得先删旧项。本清点不将50或52宣称为已批准。

约束：数值、容差、计数、顺序、错误类型/文字、状态转换与计算结果的**保留断言不得放宽**。删除功能专属断言是逐块退役申请；不是U1U2位置迁移。compute/Classic测试观测入口改写也须批准，若无法维持原期望须停下列审，不能重新录基线或改值让检查通过。

### 55项逐条对照

| # | 检查 / 脚本 | 涉及行号与原文摘要 | 建议及理由 |
|---:|---|---|---|
| 1 | `validate:fabric-geometry`<br>`scripts/validate-fabric-geometry.mjs` | 5–26、52–69、81起：结构几何、接触梯度、SOP/基线/候选及性能单位；保留src/fabricGeometry和review脚本。 | **不受影响**。不受影响，保留原脚本与全部断言。 |
| 2 | `validate:yarn-simulation-worker`<br>`scripts/validate-yarn-simulation-worker.mjs` | 234–244：外观更新用例包含 pbrView / texturePerformanceMode；原文 “appearance update preserves active Worker / sends no task”、timers.size === 0。 | **改写/部分退役（待批准）**。去掉已删功能的两种刺激及 fixture 性能字段；保留 simScale、flipped、workspaceMode、颜色的全部相等/计数断言，补用 fabricTexture 切页刺激须经批准，不能减少 Worker 次数、终止、pending 等保护。 |
| 3 | `validate:classic2d-ios-ui`<br>`scripts/validate-classic2d-ios-ui.mjs` | 100–119；203–225；298–334；397–409：按钮按 data-code-guide-key 查找并要求 actions.length === 5；PBR 单选后 mode === pbr25d、radios().length === 3；演示启停/空态；PBR 去纱线库与 yarn.performance 锚点。 | **改写/部分退役（待批准）**。103–107 按 U1U2 §5.1(1) 用按钮 id/aria-label 映射同五项；117–118 工作区数量是行为变更，需明确批准由3改2并验证 Classic/面料纹理，绝非位置迁移。203–218 仅退役演示开启/重置断言，210–212 普通键盘导航及219–224新建空态必须保留；225演示不可用退役。298加载及319–334 R8/PBR页断言退役；304–318、337以后纱线库PBR、分配、删除与数值原样保留。 |
| 4 | `validate:u1u2-domain`<br>`scripts/validate-u1u2-domain.mjs` | 21–59、101起：可织性设置TypeError/冻结默认、真实项目往返、批量纯函数/版本与issue details；没有删除功能断言。 | **不受影响**。不受影响，保留原脚本与全部断言。 |
| 5 | `validate:sop-machine-preview-input`<br>`scripts/validate-sop-machine-preview-input.mjs` | 76、86、134–187：单机器入口次数1、真实Classic材料、fixture逐字段精确比较；PBR maps是纱线库材料资产，保留。 | **不受影响**。不受影响，保留原脚本与全部断言。 |
| 6 | `validate:single-jersey-knittability`<br>`scripts/validate-single-jersey-knittability.mjs` | 23–26、31–50及其余用例：保留机器操作→可织性纯规则、issue位置/顺序/统计，禁止以演示删除影响本项。 | **不受影响**。不受影响，保留原脚本与全部断言。 |
| 7 | `validate:fabric-texture`<br>`scripts/validate-fabric-texture.mjs` | 14–16；220–259：加载 validateFuzzTexture / validateTangentPassageTexture / validateFabricTextureJobs；这些 helper 间接调用 findTextureVRange。 | **改写：间接导入迁移**。仅把 scripts/lib/fabric-texture-material-input.mjs:30 的 SSR 导入改到 findYarnTextureVRange 新位置；原 detector 函数体、所有像素/数值/容差/异常原样。此脚本正文原则上不改。 |
| 8 | `validate:fabric-structure-texture`<br>`scripts/validate-fabric-structure-texture.mjs` | 14–17；124–129；397–399；412–427：loadStructureTextureInput 间接读检测函数；结构纱线数1/16、纱序、半径、错误拒绝及默认毛羽；T1基线 captureT1Baseline。 | **改写：间接导入迁移**。与 fabric-texture 共用 helper 导入迁移；T1 82项哈希、结构贴图确定性/平移/阈值/FT2b基线/默认毛羽原样，不能因删除PBR页重新录制基线。 |
| 9 | `validate:fabric-form-locked-lattice`<br>`scripts/validate-fabric-form-locked-lattice.mjs` | 13–19、28–53：锁定晶格错误类型、能量1e-8、反力1e-6、锁定值和与原模式精确等价；保留算法。 | **不受影响**。不受影响，保留原脚本与全部断言。 |
| 10 | `validate:fabric-form-golden-eval`<br>`scripts/validate-fabric-form-golden-eval.mjs` | 全文件116行：保留fabricForm/黄金评估；研究入口删除不授权删除其被validate/golden直接或间接使用的helper。 | **不受影响**。不受影响，保留原脚本与全部断言。 |
| 11 | `validate:fabric-form-topology-equivalence`<br>`scripts/validate-fabric-form-topology-equivalence.mjs` | 全文件：保留拓扑等价；legacyPlainJerseyTopology是验证oracle，不能按legacy名字删除。 | **不受影响**。不受影响，保留原脚本与全部断言。 |
| 12 | `validate:fabric-form-solver-math`<br>`scripts/validate-fabric-form-solver-math.mjs` | 全文件：聚合数学/模型/contact/rod等helper的自检均为保留fabricForm服务；lib须按反向依赖保留。 | **不受影响**。不受影响，保留原脚本与全部断言。 |
| 13 | `validate:operation-demo`<br>`scripts/validate-operation-demo.mjs` | 5–83：operationPreview 与 machineOperationDemo 的步骤、边界、映射、overlay、四语文字全部服务机器动作演示。 | **整项退役（待批准）**。整项及npm入口退役（待架构师批准）；对应整项功能删除。机器执行纯函数/可织性检查不受此退役授权影响。 |
| 14 | `validate:spandex-process-contract`<br>`scripts/validate-spandex-process-contract.mjs` | 26–36；60–80；84–100；109–137：旧 simulate + draw hook 抓最终 yarnStrands；要求16槽、VALIDATED、全CONVERGED、tolerance === 0.00079375、历史M1/M3/误差/圈高完全相等。 | **改写/部分退役（待批准）**。改为真实 computeYarnSimulation/保留几何与 snapshot 的观测入口，独立 auditor 不改；所有16槽、8×3=24、历史zero drift、UNREACHABLE_TARGET、v3与requiredCapabilities、重导入等断言逐字保留，只适配结果来源。不是U1U2位置迁移，需批准 harness 改写。 |
| 15 | `validate:gauge-authority`<br>`scripts/validate-gauge-authority.mjs` | 30；70–96：Gauge 经 State/UI/geometry/Solver/UV/export；UV断言 near(uv.uvs.at(-2), 25.4/gauge, 1e-6) 与有限性。 | **改写/部分退役（待批准）**。仅退役88–91的旧UV strip片段与30加载，并更新用例标题；其余Gauge1/32/32.5/120、非法输入原子拒绝、导入导出、求解转换及1e-8精度原样。UV数值片段作为删除功能的整块退役列审，不降低容差。 |
| 16 | `validate:project-load-lifecycle`<br>`scripts/validate-project-load-lifecycle.mjs` | 67起、219–248、376–378：项目代次、Registry、失败原子性和getProjectData白名单；其PBR含义是保留二进制资产。 | **不受影响**。不受影响，保留原脚本与全部断言。 |
| 17 | `validate:yarn-material-authority`<br>`scripts/validate-yarn-material-authority.mjs` | 18–21；54–55；70–136；138–185；208–252：brush 仅重导出 resolveFeedYarnPlies；Asset颜色/直径/贴图/重复长度优先级，默认.24及来源，非法输入；PBR ribbon宽度比 .20/.32 容差1e-5；材质改变不得重求解，直径必须更新几何。 | **改写/部分退役（待批准）**。解析器直接从 domain/yarnMaterial.js 导入，保留71–136、状态与持久化约束；simulate改真实compute+Classic观测。仅UV ribbon宽度/GPU专属观察退役；保留不同直径中心线路径、槽位/材质身份、求解计数、原图色与直径事实。不可把1e-5放宽以迁就Classic线宽。 |
| 18 | `validate:renderer-material-boundary`<br>`scripts/validate-renderer-material-boundary.mjs` | 19–29；58–60；89–114；133–149：真实旧Canvas/UV绘制特征；每link显式槽顺序、resolved.length、strand数、inputs不变、拓扑/几何hash、固定兼容draw次数。 | **改写/部分退役（待批准）**。保留compute、resolveYarnMaterial、resolveYarnRenderItems与Classic的槽数/顺序/几何/输入不变证据；只退役旧Canvas/UV一致性以及删除绘制器的调用细节。原有renderer双重初始/ready帧计数不能静默改成新值；需逐项批准对应旧帧生命周期退役。 |
| 19 | `validate:single-only`<br>`scripts/validate-single-only.mjs` | 35–36及全文件：扫描translations/styles等保留表面，禁止旧双面概念；删除无关源文本不使其预期失效。 | **不受影响**。不受影响，保留原脚本与全部断言。 |
| 20 | `validate:code-guide`<br>`scripts/validate-code-guide.mjs` | 29–83；191–364；378–676：codeGuide文件、定义/generatedLines、anchors、覆盖层键盘/焦点/剪贴板、初始化分支、.code-guide-* CSS。 | **整项退役（待批准）**。整项与生成器入口退役；全部对象为代码定位模式。不能因本项退役删除其他脚本借锚点定位的保留控件行为保护。 |
| 21 | `validate:intranet`<br>`scripts/validate-intranet-build.mjs` | 全文件：检查构建产物内网/本地资源；不是Electron或deploy检查，不因删除打包入口退役。C2-0不执行本项。 | **不受影响**。不受影响，保留原脚本与全部断言。 |
| 22 | `validate:single-ui`<br>`scripts/validate-single-face-ui-labels.mjs` | 26–38；62–69；98–136：sourceFiles读取将删 texturePerformanceControls/debugPane；要求 texturePerformance 四词；保留二维拖动/reset/字体样式。 | **改写/部分退役（待批准）**。sourceFiles只移除两处顺带读取；62–69性能控件专属块退役。其余字体、按钮、K/T/M路径、禁止3D、左键拖动等原样；不扩大删除到共用simulation/iOS CSS。 |
| 23 | `validate:i18n`<br>`scripts/validate-language-switching.mjs` | 46–68；75–100；109–120：要求 pbr.machineNotConfigured；语言控件通过 settings.language code-guide锚点定位；语言要早于 settings.invertScroll；读取性能/PBR视图；四语键集合完全一致且非空。 | **改写/部分退役（待批准）**。77定位改为真实语言select/标签属于U1U2迁移；83–85顺序断言因第二行删除须批准改为设置只含语言。59的pbr.machineNotConfigured必需键和92、97两删除视图要求退役；该键只供pbrWorkbench.js:52/55，面料纹理页不使用。四语键集合完全一致及非空保护保留。 |
| 24 | `validate:two-ply-yarn`<br>`scripts/validate-two-ply-yarn.mjs` | 27–31；52–71；141–204；362–367；473–475；503–697：要求性能常量、runner性能状态、brush/UV/fallback；旧simulate；兼容导出双ply、固定Machine单ply、颜色/直径/长度/路径计数等。 | **改写/部分退役（待批准）**。27–31、52–60、141–204旧纹理性能/画笔专属块待批准退役；读取列表去将删文件。103–139扫描处理、206–219兼容/去旧UI约束保留；simulate观测改compute+Classic，export两ply/固定一ply、路径长度/顺序/颜色/直径断言不放宽。逐个区分旧预加载双帧计数与保留几何数量，禁止整项删除。 |
| 25 | `validate:sim-wheel-performance`<br>`scripts/validate-simulation-wheel-performance.mjs` | 21–64：固定sim-after-transform-group三层Canvas、CSS transform-origin 0 0、wheel idle与轻量CSS transform；与reverseScroll开关无直接断言依赖，全部原样。 | **不受影响**。不受影响，保留原脚本与全部断言。 |
| 26 | `validate:no-yarn-length-simulation`<br>`scripts/validate-no-yarn-length-simulation.mjs` | 13–21；31–32；46–56：读取 yarnSimulation/drawYarnSimulation/codeGuideDefinitions 只用于禁止旧纱长开关/快照路径；assert.doesNotMatch(machineSettings + codeGuideDefinitions, ...)。 | **改写：仅去顺带读取**。优先仅去三处已删文件读取与其扫描项；保留其余源文件所有禁止词断言、旧模块不存在与兼容默认值断言。必要时补compute/Classic作为同类扫描面，不借机改禁词。 |
| 27 | `validate:row-length-loop-model`<br>`scripts/validate-row-length-loop-model.mjs` | 259–281；340–352：simulationSource数组顺带读yarnSimulation、drawYarnSimulation；检查runtime仍有弧长/连续性/行模型符号，文档禁用过时入口。 | **改写：仅去顺带读取**。只去260、263两读取；符号已在computeYarnSimulation/yarnPathGeometry等保留模块，所有模型数值/连续性/文档禁词断言不改。 |
| 28 | `validate:yarn-length-gauge`<br>`scripts/validate-yarn-length-gauge.mjs` | 378–408；411–433：读取已删旧编排/绘制器；Gauge、有效针数、模型到Canvas坐标、不得在绘制器解释目标纱长；needleArrangementBar/i18n文字。 | **改写：仅去顺带读取**。只从source数组和for-file列表去旧文件；不得去任一数值/坐标/计数断言。保留绘制器不得解释目标的约束可等义指向classic2dRenderer，列为额外获批迁移；Gauge单位和显示仍保留。 |
| 29 | `validate:yarn-length-solver`<br>`scripts/validate-yarn-length-solver.mjs` | 459–466：runtimeSources读drawYarnSimulation和runSimulation，assert.doesNotMatch(source, /yarnLengthSolver\|solveFeedYarnLengths/) 禁止UI/绘制层求解。 | **改写：仅去顺带读取**。优先去459–462中已删draw读取，保留runner禁止调用与全套4096采样参照/误差/状态/次数；可等义增加Classic绘制器的同一隔离保护，不能改求解结果。 |
| 30 | `validate:yarn-length-result-integration`<br>`scripts/validate-yarn-length-result-integration.mjs` | 91：测试状态初始化仅顺带 texturePerformanceMode: solid，后续检查真实runner的求解反馈、实际应用及显示。 | **改写：仅去fixture字段**。仅去初始化中已删字段；全部结果、计数、状态转换、文字和ui入口原样；无需重写求解检查。 |
| 31 | `validate:yarn-length-failure-integration`<br>`scripts/validate-yarn-length-failure-integration.mjs` | 54：初始化仅顺带 texturePerformanceMode: solid，失败/成功混合、失败反馈和回退保护与PBR无关。 | **改写：仅去fixture字段**。仅去该fixture字段；UNREACHABLE_TARGET/MAX_ITERATIONS等错误、原子性、零漂移断言不改。 |
| 32 | `validate:yarn-length-input-integration`<br>`scripts/validate-yarn-length-input-integration.mjs` | 45：初始化仅顺带 texturePerformanceMode: solid，实际Feed纱长输入/保存/拒绝/派生输入由保留页面承载。 | **改写：仅去fixture字段**。仅去fixture性能字段；非法输入、draft不污染状态、兄弟纱线、输入模式、8×3派生、精确文字与状态全部不改。 |
| 33 | `validate:yarn-length-batch-integration`<br>`scripts/validate-yarn-length-batch-integration.mjs` | 32：初始化仅顺带 texturePerformanceMode: solid，批量目标计算、选择、原子更新由保留入口承载。 | **改写：仅去fixture字段**。仅去fixture性能字段；计数、选择集合/顺序、失败原子性、结构版本拒绝、兄弟槽不变全部不改。 |
| 34 | `validate:yarn-length-structure-integration`<br>`scripts/validate-yarn-length-structure-integration.mjs` | 38：初始化仅顺带 texturePerformanceMode: solid；结构变化撤销过期选择/结果。 | **改写：仅去fixture字段**。仅去fixture性能字段；旧请求失效、删除/替换/移动槽之后状态转换和目标保持原样。 |
| 35 | `validate:yarn-length-parameters`<br>`scripts/validate-yarn-length-parameters.mjs` | 17–50及其余动态用例：兼容DEFAULT_YARN_PLIES、lengthScaleY默认1和归一界限0.9/1.1、Gauge、固定Machine材料及兼容导出；不依赖删除页面。 | **不受影响**。不受影响，保留原脚本与全部断言。 |
| 36 | `validate:central-stitch-toolbar`<br>`scripts/validate-central-stitch-toolbar.mjs` | 59–61：machine.gauge / machine.preview-needles / machine.preview-courses 通过 data-code-guide-key 判断控件存在。 | **按U1U2 §5.1(1)迁移**。按U1U2 §5.1(1)改读现存Gauge的aria-label与.value绑定，以及#preview-needle-count、#preview-course-count；“三个控件必须存在”含义不变。5–300整数归一、原SVG哈希、共用颜色token、居中对话框断言全保留。 |
| 37 | `validate:needle-arrangement`<br>`scripts/validate-needle-arrangement.mjs` | 240–263及全文件：排针数据/循环映射、styles排针规则和四语词条仍保留。 | **不受影响**。不受影响，保留原脚本与全部断言。 |
| 38 | `validate:single-jersey-machine`<br>`scripts/validate-single-jersey-machine.mjs` | 157、193–212及全文件：核心纯函数K/T/M错误/循环顺序/唯一适配入口；runSimulation只持有coordinator，计算规则不可迁UI。 | **不受影响**。不受影响，保留原脚本与全部断言。 |
| 39 | `validate:single-jersey-simulation-input`<br>`scripts/validate-single-jersey-simulation-input.mjs` | 25–83、105–151：Bimp转换尺寸/像素/错误、domain不导入simulation、单入口与import数，全部保留。 | **不受影响**。不受影响，保留原脚本与全部断言。 |
| 40 | `validate:single-jersey-cam-editor`<br>`scripts/validate-single-jersey-cam-editor.mjs` | 519–523、579–603、648–710、755–799：真实Cam动作dispatch数量、Feed/纱线控件、K/T/M图例顺序、i18n与图标尺寸CSS不删除；精确原文见JSON证据。 | **不受影响**。不受影响，保留原脚本与全部断言。 |
| 41 | `validate:single-jersey-execution-integration`<br>`scripts/validate-single-jersey-execution-integration.mjs` | 189；285–298；341–348：空态四语段落+无反馈之外，要求operation-demo-toggle禁用；virtualModules中texturePerformance stub。 | **改写/部分退役（待批准）**。仅退役294–296演示禁用断言、341–348废stub和189fixture；四语空态、单机器入口、取消/代次、缓存、异常、渲染顺序和计算次数全部保留，不整项删。 |
| 42 | `validate:workspace-mode`<br>`scripts/validate-workspace-mode.mjs` | 18、31–33、51–74：间接加载view，但只断言Classic的machine/yarns子页数据身份、DOM保留和CSS、四语键；生产view清除PBR import后无需改本项。 | **不受影响**。不受影响，保留原脚本与全部断言。 |
| 43 | `validate:yarn-library`<br>`scripts/validate-yarn-library.mjs` | 120–236；261–297：现有CRUD/PBR导入/清除/独立repeat/拒绝错误与二进制往返全部保留；另接收pbr-preview-lifecycle:360–362的无signal扫描加载断言。 | **改写/部分退役（待批准）**。现有断言不变；在现有Image fixture环境原样迁入 const importImage = await scan.loadImageFromDataUrl("data:image/png;base64,fixture"); assert.ok(importImage instanceof Image); 保留省略signal的调用方式，确认迁入后才退役pbr-preview-lifecycle。此项因接收保留契约计为改写，不再计不受影响。 |
| 44 | `validate:pbr-persistence`<br>`scripts/validate-pbr-persistence.mjs` | 15–53、128–157、193–260、299–312：必须保留：Registry lazy read次数、blob/URL生命周期、v3/旧包往返、非法路径/缺图/大小损坏拒绝、压力用例。名字含pbr不是PBR页面检查。 | **不受影响**。不受影响，保留原脚本与全部断言。 |
| 45 | `validate:path-uv-yarn-texture`<br>`scripts/validate-path-uv-yarn-texture.mjs` | 17–39；42–379；381–449；452–468：Path采样点计数/哈希/端点、UV物理比例/连续性、shader/性能分支属于被删二维贴图链；17–39扫描贴图规范和452–468 Library PBR UI/词条属于保留功能。 | **改写/部分退役（待批准）**。建议保留npm一项并改写为扫描贴图/纱线库材料契约（名称可更名但计数仍1）；42–449整个旧链断言申请退役，原数值/容差不可放宽。17–39与452–468逐项保留。备选：这两保留块原样合并到validate:yarn-library后才整项退役，总数再减1。 |
| 46 | `validate:feed-yarn-pbr-renderer`<br>`scripts/validate-feed-yarn-pbr-renderer.mjs` | 39–53；213–224；235–270；281–284；388–399；469–497；508–542：brush重导出材质解析器；5+1+3/20/30贴图读/解码/上传精确次数和异步停止；独立repeat、Library替换/清除/重开Registry身份与URL释放。 | **改写/部分退役（待批准）**。resolveFeedYarnPlies改直接domain导入，213–218/223–224/281–284/388–392及469–497的Registry/持久化部分保留；旧PBR读取/解码/上传/刷图时序专属块申请退役。不可用整项退役顺带丢失未分配资产/材质身份/独立repeat/导入导出保护。保留条目若改名仍计1。 |
| 47 | `validate:multi-yarn-renderer`<br>`scripts/validate-multi-yarn-renderer.mjs` | 88–108；190–232；235–277；365–447；451–489：UV offset/投影、1/2/3/N槽、筛选现有对象不重求解、trial、读贴图缓存、Legacy/显式赋值、8×3=24与不完整输入。 | **改写/部分退役（待批准）**。先接收pbr-preview-lifecycle:179–184两条deepEqual及149–168最小snapshot fixture，原样保留[[0,1,2],[1]]及筛选B后strandLinks相等；然后改真实compute + resolveYarnRenderItems + Classic观测保留槽数/顺序/身份/自己的路径/过滤/零重算/归一ID/solver targets/零漂移；只退役UV buffer/offset、GPU缓存和已删画笔预加载专属帧。不可把三槽/五槽、[23,21,25]、[23,24]与状态值改松；旧双帧次数若无等义入口，单列退役并请求批准，不伪装位置迁移。 |
| 48 | `validate:event-driven-render`<br>`scripts/validate-event-driven-render.mjs` | 5–13、32–43：index.js仍须createAppRenderer；初始1次、批量一帧、后续2次等精确计数不改。 | **不受影响**。不受影响，保留原脚本与全部断言。 |
| 49 | `validate:texture-cache-lifecycle`<br>`scripts/validate-texture-cache-lifecycle.mjs` | 37–74；88–115；152–245：PBR图像/GPU缓存生命周期；52–74是保留findYarnTextureVRange纯函数，含[0,1]、[.18,.32]、加入孤立噪点后结果不变与无效尺寸回退。 | **改写/部分退役（待批准）**。保留52–74全部原断言和fixture，导入移到src/yarnTexture新文件；可改名为validate:yarn-texture-v-range但仍1项。仅旧WebGL/brush/缓存块退役；备选原样并入validate:fabric-texture后才整项退役，总数再减1。 |
| 50 | `validate:yarn-simulation-characterization`<br>`scripts/validate-yarn-simulation-characterization.mjs` | 89–129；163–183；209–287；311–414：旧simulate运行器；195-retiredEditingGlyphs路径计数、Gauge7、32圈；Solver缓存/几何、三档目标、每槽路径/次序、失败回退、固定Machine兼容。 | **改写/部分退役（待批准）**。改computeYarnSimulation+Classic观测与现有缓存生命周期；除AUTO/quality删功能刺激外，全部数值/路径计数/精确字符串/不变性/错误状态/solver调用计数保持。旧PBR facade固有帧/生命周期若与保留入口不同须停下逐项列审，不自动改期望值。 |
| 51 | `validate:yarn-simulation-modules`<br>`scripts/validate-yarn-simulation-modules.mjs` | 7–28；30–52：要求旧draw文件、旧orchestrator调compute/createPbrPreviewRenderer、PBR不求解；geometry符号、renderItems单一职责。 | **改写/部分退役（待批准）**。将编排检查指向保留coordinator→compute、Classic→renderItems职责；退役旧PBR facade/画笔/UV专属文件/符号要求；保留compute无DOM、geometry弧长/布局职责、材质解析不复制与renderer不求解保护。 |
| 52 | `validate:shared-yarn-computation`<br>`scripts/validate-shared-yarn-computation.mjs` | 11、36–62、69起：headless不可变snapshot/材质身份/共享缓存、求解纯边界全部保留。 | **不受影响**。不受影响，保留原脚本与全部断言。 |
| 53 | `validate:pbr-preview-lifecycle`<br>`scripts/validate-pbr-preview-lifecycle.mjs` | 12–27；98–143；179–227；255–293；301–366：独立PBR渲染器、shader哈希、WebGL资源恰好释放一次、纹理生命周期、UV缓存、异步中断、30张图工作集服务删除渲染器；例外179–184检查保留shared resolver的[[0,1,2],[1]]和筛选不变，360–362检查省略signal的扫描加载返回Image。 | **整项退役（待批准）**。先将179–184两条deepEqual及原snapshot fixture迁入validate:multi-yarn-renderer，将360–362调用与 instanceof Image 断言迁入validate:yarn-library（含所需Image fixture），再整项退役（待批准）；所有期望原样。其余删除渲染器计数/哈希整体退役而非放宽。Registry二进制持久化继续由pbr-persistence等保护；两处迁移未完成不得删本项。 |
| 54 | `validate:classic-preview`<br>`scripts/validate-classic-preview.mjs` | 12–15、51–63、437、456–461：禁止PBR模块资源工作的transform陷阱只匹配加载名，并不读取那些文件；保留此负向守卫和zeroCounters、Classic图形及项目资产往返，勿误以为导入失败而删除。 | **不受影响**。不受影响，保留原脚本与全部断言。 |
| 55 | `validate:preview-mode-isolation`<br>`scripts/validate-preview-mode-isolation.mjs` | 55–60；167–174；192–206；278–291；304–337：Classic↔PBR切页不计算，pbrView/性能更新不重算，pending切页，帧合并次数1；pbrView不序列化；PBR页input键盘隔离。 | **改写/部分退役（待批准）**。将真实切页刺激改为Classic↔fabricTexture保留共享快照/零compute与pending、代次、合帧计数（需批准harness）；去pbrView/性能专属刺激、315–325 PBR控件块。192–193 pbrView不进项目断言可以继续作为旧字段不持久化的负向守卫。保留Classic缩放翻面、Library键盘/ctrl+z、0.000004投影容差与全部状态/次数。 |

### npm聚合外、浏览器与lib内自检

这张表不计入55项；研究自检随其研究闭包裁定，不能重复从 npm validate 项数中扣除。4个 browser-yarn-length 脚本均保留，本轮未执行。

| 文件/入口 | 行号与建议 | 原文摘要及理由 |
|---|---|---|
| `scripts/browser-yarn-length-feedback.mjs` | 89、101–139、146；**不受影响** | 保留NOT_SET/CONVERGED/UNREACHABLE_TARGET/PARTIAL的精确行数、四位小数、应用状态、model-only资格及设置关闭；设置只留语言不改变这条关闭检查。 |
| `scripts/browser-yarn-length-input.mjs` | 4；35–92、104–180；**不受影响** | 直接导入feedback helper；保留非法输入不污染结果/恢复旧值/兄弟目标、清除、模式切换与8×3=24等全部精确结果。 |
| `scripts/browser-yarn-length-batch.mjs` | 3；29–67、80–160；**不受影响** | 直接导入feedback；保留显式选择数量/范围/顺序、一次一纱、精确成功计数、失败原子性、结构过期拒绝；没有删除页面选择器。 |
| `scripts/browser-yarn-length-structure.mjs` | 4–5；29–78；**不受影响** | 直接导入feedback及batch；保留槽删除/替换/重建后过期选择清空、目标不得串槽及禁止创建旧请求。 |
| `scripts/validate-fabric-form-plain-jersey.mjs` | 6–24、27–34；**未决：随plain-jersey研究入口裁定** | 未注册validate:*，故不在55项。唯一代码导入者是run-fabric-form-plain-jersey.mjs:13/163；要求恰好4组2.6/3/3.5/4 mm、同参、kw 3.4–4.3、kc 4.4–5.8、比值1.15–1.5、spread≤.15及密度递减。若研究入口获批删除且无保留消费者，本检查整项退役；否则原样保留，不能以“经验”理由放宽阈值。 |
| `scripts/fixtures/independent-auditor.mjs` | 全文件；spandex-process-contract:7、79；**不受影响** | 保留M3独立几何积分审计；它不是独立npm项，不能随研究文件清理删除。 |
| `scripts/golden-fabric-form-solve.mjs` | 12、22–27、48–63；**不受影响** | golden:*显式保留，当前不在validate聚合；CONVERGED、sameMachineReproducible、goldenMatches及禁止覆盖原基线原样。 |
| `scripts/lib/fabric-texture-material-input.mjs` | 8–14、20–32；**改写：仅间接导入** | 保留8-bit拒绝、像素格式展开和findTextureVRange返回；30行移到纯函数新路径。不要复制detector算法，不因Vite SSR旧入口删除而清掉断言。 |
| `scripts/lib/fabric-texture-fuzz-checks.mjs` | 14及findTextureVRange的调用；**改写：仅间接依赖** | 通过material-input消费V范围；全部fuzz/alpha/normal/像素/导出检查保持，仅共用helper迁移。 |
| `scripts/lib/fabric-texture-tangent-passage-checks.mjs` | 14、230及全文件；**改写：仅间接依赖** | 通过loadTextureMaterial读取扫描；切线、法线、重投影、容差均保持。 |
| `scripts/lib/fabric-texture-job-checks.mjs` | 5、51及全文件；**改写：仅间接依赖** | 通过loadTextureMaterial；worker/job字节一致、默认值和请求处理契约保留。 |
| `scripts/lib/structure-texture-input.mjs` | 5及findTextureVRange调用；**改写：仅间接依赖** | structure validate、bake与export输入经此到检测helper；Registry/PBR图像语义保留。 |
| `scripts/lib/fabric-texture-review.mjs` | 8、9、25、30、121；**改写：仅间接依赖；保留review入口** | 材料/SOP完整性、法线与每图1,500,000/总15,000,000字节限值原样；不能因无上级import删除可直接执行的review入口。 |
| `scripts/lib/fabric-texture-part0-review.mjs` | 6–7、18、90；**改写：仅间接依赖；保留review入口** | t/u完成前拒绝、法线和相同体积限制保留；通过material-input迁移。 |
| `scripts/lib/fabric-texture-workbench-trial.mjs` | 9–10、15–19、65；**改写：仅间接依赖；用途保留待最终lib表裁定** | 实际面料纹理默认输入试验、外档限制和导出文件列表完全一致仍有价值；不属于C2 §1.3明确点名研究。通过material-input迁移。 |
| `scripts/run-fabric-form-a14-closeout.mjs` | 39–73、466–506；**整项退役（研究）** | 任务书明确删除；包含细化边对应、2e-15长度守恒、输入不变、恢复/中断和1e-10/1e-12等旧研究自检，连同研究入口退役，不修改这些数值。 |
| `scripts/run-fabric-form-refinement.mjs` | 12–35、40–49；**整项退役（研究）** | 任务书明确删除；32节点、1e-12长度/应变、能量比0.8–1.2和拓扑、输入不变属于该研究。 |
| `scripts/compare-fabric-form-literature.mjs` | 10–41、134–143、175–189；**整项退役（研究）** | 任务书明确删除；文献单位、来源、唯一点、1e-14转换及错误类型自检与研究一起退役，历史报告仍保留。 |
| `scripts/run-t1-slope-diagnostics.mjs` | 15、44–47、76、91–93；**整项退役（研究）** | 任务书明确删除；CONVERGED、1e-9密度不变、32节点、memorySize180与同参数是旧诊断自检。T1贴图本身及82哈希不删。 |
| `scripts/run-fabric-form-section-stage-a.mjs` | 37、187、214；**整项退役（研究）** | 任务书明确删除；截面未收敛stopCondition3、输入不变、摘要禁止positions一起退役；study:*不是validate:*，不会再次扣55。 |
| `scripts/lib/fabricFormR3aSelfCheck.mjs` | 6–41、75–92、119–175、192–262；**有条件整项退役（研究自检）** | 保护R3a独占runner：参数、预算/停止/续跑、日志、输入和产物不变、近似1e-10。仅在反向依赖确认没有保留消费者后删；所有阈值随整项研究退役，不放宽。 |
| `scripts/lib/fabricFormR3bSelfCheck.mjs` | 45–67、78–88及其余停/续跑用例；**有条件整项退役（研究自检）** | 保护R3b独占研究：.15/.30平台阈值、六对迟滞、预算44/45、9/15次求解、停止恢复；与55无关。引用的通用Golden/helper不能随该文件一起误删。 |
| `scripts/lib/fabricFormR2Analysis.mjs` | 18–39、109–114、184–245；**有条件整项退役（研究自检）** | 独占R2分析/Q2四组/QC六组、阈值与错误自检；同研究消费者闭包获批后退役。 |
| `scripts/lib/fabricFormAcceptanceChecks.mjs` | 21–22、52–96、134、166；**有条件整项退役（研究验收）** | 参考输入不变、可行性、A1–A9及1e-10应变，只在不存在保留validate/golden/bake/review/export/tools/blender/browser直接或间接消费者时删除；以主报告lib反向依赖表为准。 |

`run-fabric-form-r2-study.mjs`、`run-fabric-form-r3a-study.mjs`、`run-fabric-form-r3b-study.mjs` 为明确删除的研究命令入口，以上对应lib自检单列；`generate-code-guide-lines.mjs:7–9` 是生成器（非独立验证），随代码定位模式删除。`validate.mjs`聚合器保留；`bake:*`、`review:fabric-geometry`、`export:structure-centerlines`及Blender链保持，不能按“不是validate”归入研究删除。

### 文本读取与间接加载交叉核对

以下列出检查对 styles / translations / code-guide 的直接文本依赖。未出现删除词不代表可以删被检查的共用规则。对同一路径的SSR动态加载也列出；取值断言见55项表。

**`styles.css`**

- `scripts/validate-central-stitch-toolbar.mjs:34`。
- `scripts/validate-classic2d-ios-ui.mjs:403`。
- `scripts/validate-code-guide.mjs:187, 340, 341, 342, 345, 359`。
- `scripts/validate-needle-arrangement.mjs:240`。
- `scripts/validate-simulation-wheel-performance.mjs:19`。
- `scripts/validate-single-face-ui-labels.mjs:8, 11`。
- `scripts/validate-single-jersey-cam-editor.mjs:8`。
- `scripts/validate-single-only.mjs:36`。
- `scripts/validate-workspace-mode.mjs:52`。

**`src/i18n/translations.js`**

- `scripts/validate-central-stitch-toolbar.mjs:35`。
- `scripts/validate-classic2d-ios-ui.mjs:86`。
- `scripts/validate-language-switching.mjs:19`。
- `scripts/validate-needle-arrangement.mjs:249`。
- `scripts/validate-no-yarn-length-simulation.mjs:20`。
- `scripts/validate-path-uv-yarn-texture.mjs:456`。
- `scripts/validate-single-face-ui-labels.mjs:9`。
- `scripts/validate-single-jersey-cam-editor.mjs:77, 648`。
- `scripts/validate-single-only.mjs:35`。
- `scripts/validate-workspace-mode.mjs:71`。
- `scripts/validate-yarn-length-gauge.mjs:428`。
- `scripts/validate-yarn-library.mjs:33`。

**`codeGuide/`**

- `scripts/validate-code-guide.mjs:29, 30, 31, 32, 33, 34, 35, 59, 60, 191, 198, 200, 207, 212, 217, 222, 227, 232, 237, 242, 247, 252, 257, 262, 267, 272, 277, 282, 287, 292, 297, 302, 307, 312, 317, 322, 327, 328, 337, 378, 379, 380, 382, 385`。
- `scripts/validate-no-yarn-length-simulation.mjs:21`。

**`data-code-guide-key`**

- `scripts/validate-central-stitch-toolbar.mjs:60`。
- `scripts/validate-classic2d-ios-ui.mjs:103, 106, 323`。
- `scripts/validate-code-guide.mjs:303, 309, 329, 483`。
- `scripts/validate-language-switching.mjs:77`。

间接链：`validate:fabric-texture` → fuzz / tangent-passage / job checks → `fabric-texture-material-input:30` → 被删WebGL模块中的纯V范围函数；`validate:fabric-structure-texture` → `structure-texture-input:5` → 同helper。`bake:fabric-texture`、`bake:structure-texture`、结构导出和三个面料纹理review/trial入口也沿相同helper，必须同步迁移。

`validate:workspace-mode`、`validate:yarn-library`通过真实 `view.js` 间接加载PBR/调试/code-guide；C2-1生产view删除对应imports后，这两检查自身无需删除行为断言。`classic-preview:51–63`是禁止加载陷阱，不是必须加载；删除模块后保留零资源计数断言。

物料名搜索例外：fixture中的 PBR 文件名和 `public/materials/white-gray-yarn/` 的扫描样本是保留资产，不是根目录 `PBR/` 或 `KnitScape_PBR_Test_Assets/` 的路径依赖。不可删除Library的 `yarnLibrary.pbr*` 词条或样本读取。

### 必须在C2-1批准中说清的断言边界

1. 批准3个整项退役，及上表每个混合检查中删除功能专属的块；尚未批准。保留块不得“因为旧渲染器不存在”整项放弃。
2. `classic2d-ios-ui:118` 的3→2是用户要求删除工作区的计数变化，须单独授权；任务栏5按钮数保持5。`i18n:83–85` 原语言/反向滚动排序应改为唯一语言设置的精确断言，也须列审。
3. compute/Classic迁移涉及旧预加载双帧计数、draw顺序/方法、snapshot映射；所有仍适用的数值/顺序须不变。专属PBR观测确无保留对象时只能申请整块退役，不能改低计数、宽容差或弱化深比较。
4. 纯函数 `findYarnTextureVRange` 的函数体及 `[.18,.32]`、`[0,1]` 全部fixture原样迁移，三个实际入口（视图两处+脚本helper一处）都覆盖；材料repeat和scan转换独立于PBR页面。
5. `run-fabric-form-plain-jersey`及其npm外validator、研究lib自检的去留以依赖闭包和架构师明确裁定为准；保持研究结论、docs/archive、golden/T1/结构基线不变。
6. 本表提出33项受影响（其中5项仅废fixture清理），28项存在导入/读取/定位/断言层面的实质影响。上述是静态清点数量，不是本轮通过数量。

## 5. i18n 与样式

### 5.1 i18n：明确拟删 38 个逻辑键，四语共 152 条

文件均为 `src/i18n/translations.js`。四语顺序为 `zh-CN / zh-TW / en / vi`。下表逐键核对四语存在；外部归档 i18n-keys.json 另含四语原文。

| 键 | zh-CN 原文 | 四语行号（zh-CN / zh-TW / en / vi） |
|---|---|---|
| `pbr.machineNotConfigured` | 还没有三角和排针设置。请先在 Classic 2D 的“三角座 / 排针”页设置。 | 9 / 406 / 803 / 1200 |
| `pbr.materialLocation` | 纱线材质在 Classic 2D 的纱线库里修改。 | 85 / 482 / 879 / 1276 |
| `pbr.goToYarnLibrary` | 去纱线库 | 86 / 483 / 880 / 1277 |
| `texturePerformance.label` | 预览性能 | 114 / 511 / 908 / 1305 |
| `texturePerformance.auto` | 自动 | 115 / 512 / 909 / 1306 |
| `texturePerformance.quality` | 质量 | 116 / 513 / 910 / 1307 |
| `texturePerformance.solid` | 纯色 | 117 / 514 / 911 / 1308 |
| `settings.invertScroll` | 反转滚轮 | 126 / 523 / 920 / 1317 |
| `settings.debug` | 调试面板 | 127 / 524 / 921 / 1318 |
| `operationDemo.outsideCanvas` | 关联路径超出当前画布范围，无法定位；请查看其他预览行。 | 202 / 599 / 996 / 1393 |
| `operationDemo.title` | 机器动作演示 | 205 / 602 / 999 / 1396 |
| `operationDemo.row` | 预览行 | 206 / 603 / 1000 / 1397 |
| `operationDemo.needle` | 针位 | 207 / 604 / 1001 / 1398 |
| `operationDemo.previous` | 上一步 | 208 / 605 / 1002 / 1399 |
| `operationDemo.next` | 下一步 | 209 / 606 / 1003 / 1400 |
| `operationDemo.focus` | 定位当前针位 | 210 / 607 / 1004 / 1401 |
| `operationDemo.current` | 第 {row} 行 · 针位 {needle} · 针型 {type} | 211 / 608 / 1005 / 1402 |
| `operationDemo.cam` | 第 {feed} 路的三角 | 212 / 609 / 1006 / 1403 |
| `operationDemo.neighbors` | 针位 / 针型 / 动作 | 213 / 610 / 1007 / 1404 |
| `operationDemo.neighbor` | 针位 {needle}，针型 {type}，动作 {operation} | 214 / 611 / 1008 / 1405 |
| `operationDemo.logicalHint` | 按预览行、针位递增逐步读取 K/T/M；此为逻辑顺序，不表示圆机转动或针的物理运动。 | 215 / 612 / 1009 / 1406 |
| `operationDemo.pathHint` | 青色：当前行路径；琥珀色：端点关联当前针位的路径段，并非该动作的独占路径。高亮遵循当前纱线筛选。 | 216 / 613 / 1010 / 1407 |
| `operationDemo.pathCount` | 当前纱线筛选：本行 {total} 段，关联针位 {selected} 段。 | 217 / 614 / 1011 / 1408 |
| `operationDemo.noAssociatedPath` | 没有端点关联此针位的可见路径段；K/T/M 逻辑动作仍然有效。 | 218 / 615 / 1012 / 1409 |
| `operationDemo.unavailable` | 当前没有可用的机器预览。请设置有效的三角与排针；预览更新时演示暂不可用。 | 219 / 616 / 1013 / 1410 |
| `debug.title` | 调试 | 221 / 618 / 1015 / 1412 |
| `debug.close` | 关闭 | 222 / 619 / 1016 / 1413 |
| `debug.devicePixelRatio` | 设备像素比 | 223 / 620 / 1017 / 1414 |
| `debug.devicePixelsPerCssPixel` | 设备像素 / CSS 像素 | 224 / 621 / 1018 / 1415 |
| `debug.heldKeys` | 按住的按键 | 225 / 622 / 1019 / 1416 |
| `debug.none` | 无 | 226 / 623 / 1020 / 1417 |
| `debug.showSettings` | 设置弹窗 | 227 / 624 / 1021 / 1418 |
| `debug.showDownload` | 导出弹窗 | 228 / 625 / 1022 / 1419 |
| `debug.showDebug` | 调试弹窗 | 229 / 626 / 1023 / 1420 |
| `workspace.pbr25d` | PBR + 2.5D | 242 / 639 / 1036 / 1433 |
| `settings.development` | 开发 | 246 / 643 / 1040 / 1437 |
| `operationDemo.feed` | 路 | 265 / 662 / 1059 / 1456 |
| `operationDemo.type` | 针型 {type} | 266 / 663 / 1060 / 1457 |

核对依据：

- `pbr.*` 只有 3 个键：`pbrWorkbench.js:52,55` 使用 `machineNotConfigured`，`:72` 使用 `materialLocation`，`:74` 使用 `goToYarnLibrary`。搜索 `src/` 全部 JS 后，未发现保留页面引用任何 `pbr.*` i18n 键。`fabricTextureWorkbench.js` 等处的 `pbr.baseColor` 是对象字段，不是语言键。
- `workspace.pbr25d` 的唯一运行时入口是 `src/views/taskbar.js:25`；删除对应选项后四语一起删。
- `texturePerformance.*` 唯一视图调用在 `src/views/texturePerformanceControls.js:18,27,33,39`。
- `settings.invertScroll` 在 `src/views/settingsModal.js:22`；`settings.debug/development` 在 `:29–30`。`settings.language/title/interface/languageHelp` 继续服务语言设置，保留。
- `debug.*` 的运行时调用在 `src/views/debugPane.js:97–137`；`operationDemo.*` 在 `src/views/machineOperationDemo.js:28–109` 与 `src/components/runSimulation.js:63,123`。它们随对应功能退役。
- `src/codeGuide/` 的界面为自身中文文案，未发现 `codeGuide.*` 语言字典；`data-code-guide-key="settings.language"` 是代码定位锚点，不能将同名语言键一起删。
- `yarnLibrary.pbrUnset/pbrSet/pbrImport/pbrRepeatLength/pbrRepeatInvalid/pbrReplace/pbrClear/pbrHelp/pbrImportFailed/pbrUnrecognized/pbrAmbiguous/pbrMaps`（zh-CN 行 43–53、73）以及 `yarnLibrary.map.*`（zh-CN 行 74–79）全部保留：纱线库仍负责 PBR 导入、清除、重复长度和 map 列表，`src/views/yarnLibrary.js:100–135`、`src/actions/yarnLibrary.js` 仍使用。
- `classic.more`（257 / 654 / 1051 / 1448）保留：`runSimulation.js:126–129,156–157` 的 DEV 结构线试验仍使用更多菜单。正式构建删除演示后没有菜单项的问题单列未决。

与本次语言删除相关的检查定位：

| 检查脚本 | 行号与现有要求 | 建议 |
|---|---|---|
| `scripts/validate-language-switching.mjs` | 45–48 四语存在；50–68 必需键，59 为 `pbr.machineNotConfigured`；77–78 语言选择器依赖 code-guide 属性；83–85 以 invertScroll 相对位置判断语言第一行；92、97 读取拟删视图 | 保留四语/存储/实际语言行为断言；移除 PBR/性能视图专属键与文件读取；以实际设置语言控件及“设置仅语言”的语义代替 code-guide 与已删滚轮行定位。 |
| `scripts/validate-single-face-ui-labels.mjs` | 62–69 读取 `texturePerformanceControls.js` 并逐项匹配四个中文键/标签 | 仅退役此专属块；其余标签、字体与二维预览约束保留。 |
| `scripts/validate-classic2d-ios-ui.mjs` | 103–108 借 taskbar 的 code-guide 属性识别 5 个操作；319–334 PBR 跳转与材质编辑去重；323 断言性能锚点 | 5 个任务栏操作继续逐项核对，只更换控件识别方式；PBR 跳转/性能锚点专属断言退役；纱线库材质本身的断言保留。 |
| `scripts/validate-central-stitch-toolbar.mjs` | 59–60 借 code-guide 属性证明机器设置存在 | 改用保留控件的稳定 ID/label 验证同样设置，不删除机器设置断言。 |

### 旧求解反馈模板：明确待批扩展，未计入上述 38 键

`src/views/yarnLengthSolverFeedback.js:37–77` 的旧表格模板 `yarnLengthSolverFeedback()` 仅在 `pbrWorkbench.js:69` 作为应用界面调用，模板可随 PBR 页退役的扩展需批准。`getYarnLengthFeedbackRows()`（9–23）仍服务 `feedYarnTable.js:12,175` 与 `yarnLengthDetailsSheet.js:5,44`，文件不能整删。现有 failure integration 检查仍直接调用旧模板（158、174、186、196），必须先将同样错误文案验证迁移到保留的表格/详情页，不能降格成只检查数据。

只有下面 5 键在保留页面没有引用（`yarnSolver.preview.*` 已核对动态前缀）；若模板扩展获批，四语一起删，共额外 20 条。其余 `yarnSolver.*` 包括动态 `reason.*`、`modelOnly` 均保留；`yarnLengthDetailsSheet.js:23,33` 仍动态调用 reason。

| 待批键 | zh-CN | 四语行号 |
|---|---|---|
| `yarnSolver.title` | 目标纱长求解 | 90 / 487 / 884 / 1281 |
| `yarnSolver.preview.VALIDATED` | 全部参与求解的目标已收敛并应用。 | 107 / 504 / 901 / 1298 |
| `yarnSolver.preview.PARTIAL` | 部分目标未应用；对应纱线显示基础路径。 | 108 / 505 / 902 / 1299 |
| `yarnSolver.preview.INVALID` | 目标未应用；基础预览不能用于确认目标纱长。 | 109 / 506 / 903 / 1300 |
| `yarnSolver.preview.DESIGN_PREVIEW` | 基础设计预览，尚无完整目标验证结果。 | 110 / 507 / 904 / 1301 |

### 5.2 styles.css：逐条规则清单

使用已安装 PostCSS 对当前 CSS 做只读解析，以完整规则为计数单位，不把逗号分隔的选择器或媒体容器重复计数。明确拟删 **74 条完整规则**（PBR 页 22、性能 3、code-guide 20、动作演示 25、两个设置开关 4）；另 **1 条混合规则只删一个选择器**。因此不是按字面 `pbr` 全删。下表均为 `styles.css` 行号。

`@media (max-width:760px)` 的 93–97 与 `(max-width:1000px)` 的 98–100 完全服务 PBR 页，内部规则删除后连同空媒体容器删除。`styles.css:1163` 注释称共享 PBR preview/solver 样式留在上方，C2-1 删除相关样式后应同步改掉失真注释。

| 功能 | 行号 | 完整选择器 | 外层条件 / 处理 |
|---|---|---|---|
| PBR页面 | 67–75 | `.pbr-workbench-active > #chart-pane, .pbr-workbench-active > #sim-pane, .pbr-workbench-active > #yarn-library-workspace` | 无 |
| PBR页面 | 76 | `.pbr-workbench-active > #chart-pane` | 无 |
| PBR页面 | 77 | `.pbr-workbench-active > #sim-pane` | 无 |
| PBR页面 | 78 | `.pbr-workbench-active > .gutter` | 无 |
| PBR页面 | 79 | `#pbr-workbench` | 无 |
| PBR页面 | 80 | `.pbr-preview-main` | 无 |
| PBR页面 | 81 | `.pbr-preview-main > *` | 无 |
| PBR页面 | 82 | `.pbr-workbench-heading h2` | 无 |
| PBR页面 | 83 | `.pbr-workbench-heading p, .pbr-source-status` | 无 |
| PBR页面 | 84 | `.pbr-workbench-heading p, .pbr-input-location` | 无 |
| PBR页面 | 85 | `.pbr-preview-toolbar` | 无 |
| PBR页面 | 86 | `.pbr-preview-toolbar input[type="range"]` | 无 |
| PBR页面 | 87 | `#pbr-preview-container` | 无 |
| PBR页面 | 88–89 | `.pbr-workbench-sidebar` | 无 |
| PBR页面 | 90 | `.pbr-development-status` | 无 |
| PBR页面 | 91 | `.pbr-development-status p` | 无 |
| PBR页面 | 92 | `.pbr-length-summary` | 无 |
| PBR页面 | 94 | `#pbr-workbench` | media (max-width: 760px) |
| PBR页面 | 95 | `#pbr-workbench .pbr-preview-main` | media (max-width: 760px) |
| PBR页面 | 96 | `#pbr-workbench .pbr-workbench-sidebar` | media (max-width: 760px) |
| PBR页面 | 99 | `.pbr-workbench-sidebar` | media (max-width: 1000px) |
| 纹理性能 | 181–189 | `.yarn-performance-control` | 无 |
| 纹理性能 | 191–200 | `.yarn-performance-control select` | 无 |
| 纹理性能 | 202–204 | `.yarn-performance-control select:disabled` | 无 |
| 代码定位 | 266–281 | `.code-guide-badge` | 无 |
| 代码定位 | 283–288 | `.code-guide-backdrop` | 无 |
| 代码定位 | 290–301 | `.code-guide-drawer` | 无 |
| 代码定位 | 303–309 | `.code-guide-drawer-header, .code-guide-actions` | 无 |
| 代码定位 | 311–314 | `.code-guide-drawer-header, .code-guide-drawer-body` | 无 |
| 代码定位 | 316–318 | `.code-guide-drawer-header` | 无 |
| 代码定位 | 320–323 | `.code-guide-drawer-header h2` | 无 |
| 代码定位 | 325–334 | `.code-guide-drawer button, .code-guide-drawer a` | 无 |
| 代码定位 | 336–339 | `.code-guide-drawer-body` | 无 |
| 代码定位 | 341–348 | `.code-guide-drawer dl` | 无 |
| 代码定位 | 350–354 | `.code-guide-drawer dt, .code-guide-drawer dd` | 无 |
| 代码定位 | 356–359 | `.code-guide-drawer dt:nth-last-of-type(1), .code-guide-drawer dd:nth-last-of-type(1)` | 无 |
| 代码定位 | 361–364 | `.code-guide-drawer dt` | 无 |
| 代码定位 | 366–370 | `.code-guide-drawer dd` | 无 |
| 代码定位 | 372–376 | `.code-guide-hint` | 无 |
| 代码定位 | 378–381 | `.code-guide-status` | 无 |
| 代码定位 | 383–385 | `.code-guide-status.implemented` | 无 |
| 代码定位 | 387–389 | `.code-guide-status.missing` | 无 |
| 代码定位 | 391–394 | `.code-guide-actions` | 无 |
| 代码定位 | 396–402 | `.code-guide-copy-source` | 无 |
| 代码定位 | 560–564 | `.modal, .code-guide-drawer` | 无；仅移除 .code-guide-drawer 选择器，保留 .modal 声明 |
| 机器动作演示 | 566–576 | `#machine-operation-demo` | 无 |
| 机器动作演示 | 579–589 | `.operation-demo-controls, .operation-demo-step, .operation-demo-readout, .operation-demo-cam, .operation-demo-neighbors` | 无 |
| 机器动作演示 | 591–595 | `.operation-demo-controls label` | 无 |
| 机器动作演示 | 597–602 | `.operation-demo-controls select, .operation-demo-controls input` | 无 |
| 机器动作演示 | 604 | `.operation-demo-step` | 无 |
| 机器动作演示 | 605 | `.operation-demo-step .btn` | 无 |
| 机器动作演示 | 606 | `.operation-demo-action` | 无 |
| 机器动作演示 | 607–608 | `.operation-demo-cam > span:first-child, .operation-demo-neighbors > span:first-child` | 无 |
| 机器动作演示 | 610–620 | `.operation-demo-chip` | 无 |
| 机器动作演示 | 622 | `button.operation-demo-chip` | 无 |
| 机器动作演示 | 623 | `.operation-demo-chip.is-current` | 无 |
| 机器动作演示 | 624 | `.operation-demo-chip:focus-visible` | 无 |
| 机器动作演示 | 625–626 | `.operation-demo-hint, .operation-demo-unavailable` | 无 |
| 机器动作演示 | 627 | `.operation-demo-hint` | 无 |
| 机器动作演示 | 628 | `.operation-demo-unavailable` | 无 |
| 机器动作演示 | 630–639 | `.operation-preview-overlay` | 无 |
| 机器动作演示 | 641 | `.mirrored > .operation-preview-overlay` | 无 |
| 机器动作演示 | 642 | `.operation-preview-row` | 无 |
| 机器动作演示 | 643 | `.operation-preview-selected` | 无 |
| PBR页面 | 876 | `.pbr-empty-state` | 无 |
| 两个设置开关 | 929 | `[data-ui="ios"] .ios-switch` | 无 |
| 两个设置开关 | 930 | `[data-ui="ios"] .ios-switch::after` | 无 |
| 两个设置开关 | 931 | `[data-ui="ios"] .ios-switch:checked` | 无 |
| 两个设置开关 | 932 | `[data-ui="ios"] .ios-switch:checked::after` | 无 |
| 机器动作演示 | 1063 | `[data-ui="ios"] #machine-operation-demo` | 无 |
| 机器动作演示 | 1064–1065 | `[data-ui="ios"] .operation-demo-controls input, [data-ui="ios"] .operation-demo-controls select` | 无 |
| 机器动作演示 | 1066–1067 | `[data-ui="ios"] .operation-demo-step .btn, [data-ui="ios"] .operation-demo-chip` | 无 |
| 机器动作演示 | 1068 | `[data-ui="ios"] .operation-demo-chip.is-current` | 无 |
| 机器动作演示 | 1069 | `[data-ui="ios"] .operation-demo-action` | 无 |
| 机器动作演示 | 1070–1071 | `[data-ui="ios"] .operation-demo-hint, [data-ui="ios"] .operation-demo-unavailable` | 无 |

删除归属证据：PBR 页的类名/ID 在 `src/views/pbrWorkbench.js:29–76`；代码定位样式的消费者在 `src/codeGuide/`；性能控件在 `texturePerformanceControls.js:17`；动作演示模板与 SVG overlay 在 `machineOperationDemo.js`；`ios-switch` 仅有 `settingsModal.js:23,31` 两个使用者，分别是已明确删除的反向滚轮与调试开关。未发现保留页面使用 `ios-switch`。

### 必须保留或待批的相邻规则

| 行号 | 选择器或范围 | 决定与证据 |
|---|---|---|
| 42–52 | `.workspace-hidden`、`.workspace-panel.workspace-hidden` | 保留：工作区/纱线库切换仍在用；workspace-mode 检查 68–69 保护。 |
| 55–65 | `.yarn-library-active > …` | 保留：纱线库页面隐藏其他区域。 |
| 127–153 | `.sim-transform-group`、`.top/.mid/.bottom`、`.mirrored > canvas` 与子 canvas 规则 | 保留：Classic `runSimulation.js:172–181` 仍用分层画布和翻面，不随 PBR 去掉。 |
| 526–535 | `.machine-execution-error` | 保留：Classic `runSimulation.js:209` 使用。 |
| 537–557 | `.yarn-solver-feedback`、其 `table/th/td/caption`、`.yarn-solver-summary`（共 5 条规则） | 待批扩展：仅旧 PBR 求解反馈模板渲染这些类；是否删除与模板迁移一起批准，暂不计入 74。 |
| 560–564 | `.modal` 的颜色/背景声明 | 必须保留；`downloadModal.js:9` 继续使用 `.modal`，只删 `.code-guide-drawer` 选择器。 |
| 645 以后 | `.fabric-texture-*` 与 iOS 面料纹理规则 | 保留：T1/结构贴图页仍在范围内。 |
| 933–940 | `ios-popup-menu` / `ios-popup-item` 等 | 保留：除最终织物菜单外，`feedYarnTable.js:134,162,184`、`yarnLibrary.js:174,246,251`、`singleJerseyCamProgramEditor.js:85` 仍用共享菜单。 |
| 1203–1206、1209–1213 | `.ios-yarn-pbr-controls`、`.ios-library-pbr-actions`、`.ios-yarn-pbr-maps`（9 条） | 保留：纱线库 PBR 资源编辑，与被删的 PBR 工作台是不同功能。 |

调试面板没有 `styles.css` 专属规则；其 `#debug-pane/#debug-header/#debug-content/.chip-container/.chip/.number-field/.bool-field` 全部在 `src/views/debugPane.js:8–90` 内联 `<style>`，随整文件删除。

### 读取 styles.css 的全部检查及处理

对 `scripts/` 全部 `.mjs` 搜索 `styles.css`、CSS 局部变量与目标选择器。共 9 个检查脚本直接读取 CSS；只有 code-guide 检查读到拟删专属 CSS 规则，另外 8 个仍验证保留样式。下列“保留”只针对 CSS 断言，该脚本其他功能断言是否需改由主报告逐项处理。

| 检查 | 读取/断言行号 | CSS 断言摘要与处理 |
|---|---|---|
| `validate-code-guide.mjs` | 340–365 | `.code-guide-drawer` 存在；badge fixed/top/left 50%/translateX(-50%)/pointer-events:none/z-index:1200；禁止 right/bottom；dd margin:0。随 code-guide 整项退役。 |
| `validate-classic2d-ios-ui.mjs` | 403–415 | `max-width:1099px` 下 `[data-ui="ios"]#site.ios-classic-site` 必须 `overflow-y:auto`；保留。 |
| `validate-central-stitch-toolbar.mjs` | 34、41–50、77–81 | 原批准颜色 token（#4a5055/#a96882）和原生 modal 居中 margin:auto；保留。 |
| `validate-needle-arrangement.mjs` | 240–246 | 排针栏、旧 message 类消失、单列 simulation-preview-grid；保留。 |
| `validate-single-jersey-cam-editor.mjs` | 8、495、751–799 | Classic 主栏滚动、cam 卡不限制高度、图例26×22与图标14×14不缩放、单元高34；全部保留数值与约束。 |
| `validate-single-face-ui-labels.mjs` | 8–12、130–142 | 微软雅黑字体；无 perspective/preserve-3d/rotateXY/resize-repeat；保留。 |
| `validate-simulation-wheel-performance.mjs` | 19、55–64 | `.sim-transform-group` 同规则 transform-origin:0 0；保留。 |
| `validate-single-only.mjs` | 29–40 | CSS 作为 runtime 扫描列表的一部分，禁止 doubleFace/double-face/FABRIC_MODES/fabricMode/renderDoubleFace/three import；保留。 |
| `validate-workspace-mode.mjs` | 52、68–70 | workspace-hidden 保持隐藏、workspace-panel 布局保留、machine-workspace 存在；保留。 |

除上述 code-guide 规则外，没有检查直接读取 `.pbr-*` / `#pbr-*`、`.yarn-performance-control`、`.operation-demo-*` / `.operation-preview-*` 或 `.ios-switch` 的 CSS 声明。仍有模板或 DOM 检查引用这些名字，它们不能误算成 CSS 读取；例如 classic2d-ios-ui 322–323 是 PBR 模板断言。

### base.css 与 index.html

- `index.html:1–17` 全文核对：7–8 引入 base/styles，12–15 引入 `src/index.js`；没有 PBR、code-guide、Electron 或其他待删入口，整文件保留。
- `base.css:1–491` 全文核对：没有 PBR、code-guide、调试、机器演示的专属规则，颜色变量、reset、input、button、`.modal` 和 `.input` 继续服务保留 UI，默认保留整文件。
- 边界项：`base.css:145–147` 通用 `.form-control` 的现存唯一显式使用是被删 `texturePerformanceControls.js:17`；149–165 的 `.form-control.toggle/.range/--disabled` 与 `styles.css:206–209` `.range-value` 当前全 `src/` 无使用。这是通用/既有闲置样式，不能据此扩大成整个 base.css 清理；单列待批，不计入 74。即使批准删 `.form-control`，也不能删通用 input/button/modal 规则。

## 6. 现行文档位置与 C2-2 建议

以下均为 C2-2 再修改，C2-0 不碰这些正文。历史研究结论、任务书执行记录、`docs/archive/` 不做追溯改写；含“PBR”且属于保留材质/烘焙链的文字不删除。

| 文件与基准行号 | 现在写法 / 命中 | C2-2 建议 |
|---|---|---|
| `docs/ARCHITECTURE.md:43` | 分层 ribbon / stroke → Canvas / WebGL | 当前机器预览改为 Classic 2D 分层 stroke / Canvas；不要删面料纹理独立的烘焙能力。 |
| `docs/ARCHITECTURE.md:59` | 等待期间 Classic 变淡、PBR 保留旧图 | 删 PBR 分句，保留 Classic 等待/纱线表待更新行为。 |
| `docs/ARCHITECTURE.md:129` | “二维 PBR + 2.5D 页仍是原有二维路径渲染” | 改为 C2 删除该页，面料纹理继续独立消费 T1；共用 pipeline 描述保留。 |
| `docs/ARCHITECTURE.md:217` | PBR 材质编辑入口迁移、调试与 code-guide 仍旧样式 | 删这些当前存在描述；导出弹窗旧样式仍保留，不能整体删尾句。 |
| `docs/ARCHITECTURE.md:228` | `openYarnLibraryForAsset` 供表格和 PBR 页定位 | 改为供三角座/排针页表格定位，保留 PBR 资源导入/替换/清除。 |
| `docs/ARCHITECTURE.md:231` | `pbrWorkbench.js` 保留预览/旧长度摘要/性能与跳转 | 删除这段现状与文件链接；必要时一句记 C2 退役，不保留断链。 |
| `docs/ARCHITECTURE.md:243` | UI validator 覆盖演示复位、PBR跳转、设置输入 | 按 C2-1 批准后实际断言改为语言设置、保留交互，移除退役演示与 PBR跳转描述；保留 CSS 窄屏检查。 |
| `docs/ARCHITECTURE.md:267` | color / PBR / physicalRepeatLengthMm → 绘制与 UV | 将消费者分清：Classic 用颜色绘制，PBR与物理重复长度仍由纱线库、面料纹理/结构贴图消费，避免称 Classic 使用 PBR。 |
| `docs/ARCHITECTURE.md:272` | 证据链接 yarnTextureBrush.js / yarnSimulation.js | 换成实际保留的 yarnMaterial.js、yarnLibrary.js、yarnScanTexture.js、computeYarnSimulation.js / 面料纹理消费者；不留下已删链接，不改材质来源事实。 |
| `docs/ARCHITECTURE.md:276` | WebGL vec2/Z=0 与 shader 链接 | 改用 classic2dRenderer.js 证明 XY 分层 Canvas；保留“翻面层序/镜像、非真实动力学”的边界。 |
| `docs/KnitScape_当前功能与算法.md:41` | PBR + 2.5D 与面料纹理继续保留；语言为设置第一行 | 改成工作区仅 Classic 2D / 面料纹理，设置仅语言。 |
| `docs/KnitScape_当前功能与算法.md:168,178` | Classic/PBR 共用机器快照；PBR 未配置提示 | 改为 Classic 消费唯一机器快照、保留空态与非法配置错误；移除 PBR 提示。 |
| `docs/KnitScape_当前功能与算法.md:202` | 保留路径、UV ribbon、纹理与二维纱长 | 保留路径计算和二维纱长，注明二维路径 UV ribbon 渲染链已退役；材质资源与面料纹理链仍保留。 |
| `docs/KnitScape_当前功能与算法.md:210` | Canvas / WebGL 技术栈 | 针对应用二维预览改为 Canvas；若保留代码另有 WebGL 消费者，以实际依赖核对结果注明，不凭历史写保留。 |
| `docs/KnitScape_当前功能与算法.md:234,251` | 当前 2D/2.5D 路径可视化 | 改成 Classic 2D 分层路径预览；保留非真实三维受力/碰撞/织造动力学边界。 |
| `docs/KnitScape_当前功能与算法.md:245` | 保留 WebGL UV ribbon、性能模式、机器动作演示 | 删除这三项，保留纱线库/Feed、扫描PBR资源、Classic正反面/缩放平移、Gauge与求解；记录删除PBR页、调试、代码定位、反向滚动。 |
| `docs/KnitScape_当前功能与算法.md:247` | 机器预览每路用颜色、直径与纹理 | 明确 Classic 只以颜色画中心线、直径用于已有计算，扫描/PBR材质由保留面料纹理消费者使用；软件备用值/未知物理量说明不变。 |
| `docs/KnitScape_当前功能与算法.md:263` | 图中“机器计算快照 / Classic 2D / PBR” | 图中删 PBR 分支，保持唯一机器快照。 |
| `docs/KnitScape_当前功能与算法.md:323` | runSimulation.js 唯一机器快照与 Classic/PBR 调度 | 改为机器快照与 Classic 2D 调度。 |
| `README.md:41` | WebGL UV 纹理预览 | 改成 Classic 2D 最终织物与纱线库扫描/PBR资源、面料纹理输出；此前色纱/双纱等旧描述已失真，可随现行入口整条校正，不恢复 C1 功能。 |
| `docs/UI_STYLE_GUIDE.md:151–158` | §6 旧样式逐页迁移、不得随意删除检查、最终才清旧规则 | 没有直接声称 PBR/调试/代码定位/演示功能仍存在的文字；保留通用迁移约束，可追加“C2 已明确批准的退役规则和检查按C2清单处理，保留页面与其断言继续受本规范约束”，避免将本次定向删除误读成全局主题清理。 |
| `AGENTS.md:1–100` | 无 PBR页、性能、code-guide、调试、动作演示、反向滚动、Electron/deploy 的当前入口描述 | 无直接 C2 必改行；保留开发约束。59–63 的历史三维删除/后续算法讨论已滞后，但属于历史交接背景，不能当成当前 C2 删除对象；如更新当前阶段，应以 C2-1 实际交付及NEXT_TASK为依据另写补充，不覆盖历史事实。 |

明确无需因本次删除而删改的相关命中：`ARCHITECTURE.md:143,164,209,283` 的纱线/结构 PBR 烘焙；`KnitScape_当前功能与算法.md:334,348` 的 Physical UV/PBR 路线与原图物理来源；`README.md:43` 的 Yarn Library/PBR 项目持久化。`README.md:9,14` 与 `AGENTS.md:61` 的旧三维样布/实验移除是历史事实，不是本次机器动作演示。

五个指定文档没有 Electron、`dist:win`、`一键打包安装程序.bat`、deploy/knitscape.net 或 §1.3 八个待删研究脚本的当前命令说明；不凭任务书补造命中。`README.md:66–73` 的 npm dev 与一键启动仍保留。

## 7. 研究脚本与 scripts/lib 依赖

### 7.1 九个研究入口

以下为代码直接导入/运行入口；历史 docs 引用是证据记录，保留且不当作运行依赖。除 plain-jersey 待裁定外，其余八个按任务书拟整文件删除。四条 study:* 命令位于 package.json:13、24–26，一并拟删除。

| 文件 | 调用者／入口与用途 | 建议 |
|---|---|---|
| `scripts/run-fabric-form-a14-closeout.mjs` | 无代码导入者；独立 CLI，A14 收敛收尾；依赖 Refinement、CloseoutSettings。 | 整文件删除 |
| `scripts/run-fabric-form-r2-study.mjs` | package.json:26 study:fabric-form-r2；Q2/Q3/QC 斜率诊断。 | 整文件删除 |
| `scripts/run-fabric-form-r3a-study.mjs` | package.json:25 study:fabric-form-r3a；刚度比延伸扫描。 | 整文件删除 |
| `scripts/run-fabric-form-r3b-study.mjs` | package.json:24 study:fabric-form-r3b；横密斜率延伸研究。 | 整文件删除 |
| `scripts/run-fabric-form-refinement.mjs` | 无代码导入者；独立 CLI/--self-check；平滑周期细化研究。 | 整文件删除 |
| `scripts/run-fabric-form-section-stage-a.mjs` | package.json:13 study:fabric-form-section-a；冻结中心线截面阶段A研究。 | 整文件删除 |
| `scripts/compare-fabric-form-literature.mjs` | 无代码导入者；独立 CLI，文献单位转换和密度对照，内含自检。 | 整文件删除 |
| `scripts/run-t1-slope-diagnostics.mjs` | 无代码导入者；独立 CLI，旧 T1 横密斜率诊断。 | 整文件删除 |
| `scripts/run-fabric-form-plain-jersey.mjs` | 无代码导入者、无 npm 命令；独立 CLI，原始 T1 多阶段求解与报告；详见下段。 | 保留（未决 U2） |

`run-fabric-form-plain-jersey.mjs` 的用途：第15–16行定义旧 T1 输出目录和 phase；43–139行有 reference、五个 seed 分支、2×2/4×8 周期扩展、尺度协变和锁定反力；140–141行固定几何验收；142–183行四个圈长与 SOP 反事实普通平针求解；184–202行逐位复跑及积分稳定性；203–205行报告。它读取旧 refinement/fixed-acceptance/branches 文件，写 JSON/SVG，不是产品面料纹理入口，也不属于 npm run validate。`validate-fabric-form-plain-jersey.mjs` 是它导入的独立检查/比较函数，不能因 runner 同名而默认删。建议保留 runner 及三项专属 lib 到架构师裁定；C2-0 不决定其退役。

### 7.2 全部 46 个 lib 文件

直接引用表含静态 import、动态 import 以及 URL 构造后加载；间接保留从 validate、golden、bake、review、export、Blender、browser 入口递归追踪。字符串只出现在 docs/archive 的情况不算导入者。表中“未发现”也不意味着可删：独立 CLI 已单列。

| 文件 | 直接导入者（基准行号） | 建议及理由 |
|---|---|---|
| `scripts/lib/fabric-geometry-baseline.mjs` | `scripts/validate-fabric-geometry.mjs:24` | **保留**：保留检查、烘焙、review、export 或其依赖可到达。 |
| `scripts/lib/fabric-geometry-candidate-validation.mjs` | `scripts/validate-fabric-geometry.mjs:25` | **保留**：保留检查、烘焙、review、export 或其依赖可到达。 |
| `scripts/lib/fabric-geometry-frozen-candidates.mjs` | `scripts/lib/fabric-geometry-candidate-validation.mjs:5`；`scripts/lib/fabric-geometry-performance-units.mjs:5` | **保留**：保留检查、烘焙、review、export 或其依赖可到达。 |
| `scripts/lib/fabric-geometry-performance-units.mjs` | `scripts/lib/fabric-geometry-candidate-validation.mjs:6`；`scripts/validate-fabric-geometry.mjs:23` | **保留**：保留检查、烘焙、review、export 或其依赖可到达。 |
| `scripts/lib/fabric-geometry-review.mjs` | `scripts/lib/fabric-geometry-performance-units.mjs:7`；`scripts/lib/structure-texture-input.mjs:6`；`scripts/run-fabric-geometry-review.mjs:9`；`scripts/validate-fabric-geometry.mjs:17` | **保留**：保留检查、烘焙、review、export 或其依赖可到达。 |
| `scripts/lib/fabric-texture-fuzz-checks.mjs` | `scripts/validate-fabric-texture.mjs:14` | **保留**：保留检查、烘焙、review、export 或其依赖可到达。 |
| `scripts/lib/fabric-texture-job-checks.mjs` | `scripts/validate-fabric-texture.mjs:16` | **保留**：保留检查、烘焙、review、export 或其依赖可到达。 |
| `scripts/lib/fabric-texture-material-input.mjs` | `scripts/bake-fabric-texture.mjs:7`；`scripts/lib/fabric-texture-fuzz-checks.mjs:14`；`scripts/lib/fabric-texture-job-checks.mjs:5`；`scripts/lib/fabric-texture-part0-review.mjs:6`；`scripts/lib/fabric-texture-review.mjs:8`；`scripts/lib/fabric-texture-tangent-passage-checks.mjs:14`；`scripts/lib/fabric-texture-workbench-trial.mjs:9`；`scripts/lib/structure-texture-input.mjs:5` | **部分删除／迁移导入**：保留全部函数与算法；第30行 SSR 加载路径改到迁出后的纯函数。此处是任务书两处 view import 之外的第三入口，影响 T1/结构烘焙与 BL-0 export。 |
| `scripts/lib/fabric-texture-normal-checks.mjs` | `scripts/bake-fabric-texture.mjs:8`；`scripts/bake-structure-texture.mjs:9`；`scripts/lib/fabric-texture-fuzz-checks.mjs:13`；`scripts/lib/fabric-texture-job-checks.mjs:6`；`scripts/lib/fabric-texture-part0-review.mjs:7`；`scripts/lib/fabric-texture-review.mjs:9`；`scripts/lib/fabric-texture-tangent-passage-checks.mjs:13`；`scripts/lib/fabric-texture-workbench-trial.mjs:10`；`scripts/validate-fabric-structure-texture.mjs:13`；`scripts/validate-fabric-texture.mjs:13` | **保留**：保留检查、烘焙、review、export 或其依赖可到达。 |
| `scripts/lib/fabric-texture-part0-review.mjs` | 未发现代码导入者（核对其独立 CLI） | **保留（待定）**：独立 CLI，无仓库内导入者；服务保留的面料纹理审查/工作台证据，不能用零导入认定无用，待架构师确认。 |
| `scripts/lib/fabric-texture-png-checks.mjs` | `scripts/validate-fabric-texture.mjs:12` | **保留**：保留检查、烘焙、review、export 或其依赖可到达。 |
| `scripts/lib/fabric-texture-png.mjs` | `scripts/lib/fabric-texture-fuzz-checks.mjs:12`；`scripts/lib/fabric-texture-material-input.mjs:3`；`scripts/lib/fabric-texture-normal-checks.mjs:2`；`scripts/lib/fabric-texture-png-checks.mjs:5`；`scripts/lib/fabric-texture-tangent-passage-checks.mjs:12`；`scripts/lib/structure-texture-input.mjs:4`；`scripts/validate-fabric-texture.mjs:11`；`tools/blender/compare_knit_texture.mjs:6`；`tools/blender/compare_knit_texture.test.mjs:10`；`tools/blender/test_export_structure_centerlines.mjs:94` | **保留**：保留检查、烘焙、review、export 或其依赖可到达。 |
| `scripts/lib/fabric-texture-provenance.mjs` | `scripts/bake-fabric-texture.mjs:9`；`scripts/bake-structure-texture.mjs:10`；`scripts/export-structure-centerlines.mjs:11`；`scripts/lib/fabric-texture-part0-review.mjs:8`；`scripts/lib/fabric-texture-review.mjs:3`；`scripts/lib/fabric-texture-workbench-trial.mjs:11` | **保留**：保留检查、烘焙、review、export 或其依赖可到达。 |
| `scripts/lib/fabric-texture-review.mjs` | 未发现代码导入者（核对其独立 CLI） | **保留（待定）**：独立 CLI，无仓库内导入者；服务保留的面料纹理审查/工作台证据，不能用零导入认定无用，待架构师确认。 |
| `scripts/lib/fabric-texture-tangent-passage-checks.mjs` | `scripts/validate-fabric-texture.mjs:15` | **保留**：保留检查、烘焙、review、export 或其依赖可到达。 |
| `scripts/lib/fabric-texture-workbench-trial.mjs` | 未发现代码导入者（核对其独立 CLI） | **保留（待定）**：独立 CLI，无仓库内导入者；服务保留的面料纹理审查/工作台证据，不能用零导入认定无用，待架构师确认。 |
| `scripts/lib/fabricFormAcceptanceChecks.mjs` | `scripts/run-fabric-form-plain-jersey.mjs:140` | **保留（待定）**：随 run-fabric-form-plain-jersey.mjs 裁定，批准前保留。 |
| `scripts/lib/fabricFormCloseoutSettings.mjs` | `scripts/lib/fabricFormInitialChecks.mjs:56`；`scripts/run-fabric-form-a14-closeout.mjs:14` | **保留**：虽然 closeout runner 删除，fabricFormInitialChecks.mjs:56 仍加载并检查，不能随研究脚本删除。 |
| `scripts/lib/fabricFormContactChecks.mjs` | `scripts/validate-fabric-form-solver-math.mjs:3` | **保留**：保留检查、烘焙、review、export 或其依赖可到达。 |
| `scripts/lib/fabricFormDofLayoutChecks.mjs` | `scripts/lib/fabricFormModelChecks.mjs:10`；`scripts/validate-fabric-form-golden-eval.mjs:11`；`scripts/validate-fabric-form-solver-math.mjs:8` | **保留**：保留检查、烘焙、review、export 或其依赖可到达。 |
| `scripts/lib/fabricFormGolden.mjs` | `scripts/golden-fabric-form-solve.mjs:7`；`scripts/lib/fabricFormR3aStudy.mjs:4`；`scripts/lib/fabricFormR3bSelfCheck.mjs:7`；`scripts/lib/fabricFormR3bStudy.mjs:4`；`scripts/run-fabric-form-r2-study.mjs:9`；`scripts/run-fabric-form-r3a-study.mjs:5`；`scripts/run-fabric-form-r3b-study.mjs:6`；`scripts/validate-fabric-form-golden-eval.mjs:13` | **保留**：保留检查、烘焙、review、export 或其依赖可到达。 |
| `scripts/lib/fabricFormInitialChecks.mjs` | `scripts/validate-fabric-form-solver-math.mjs:5` | **保留**：保留检查、烘焙、review、export 或其依赖可到达。 |
| `scripts/lib/fabricFormMetricsChecks.mjs` | `scripts/validate-fabric-form-solver-math.mjs:7` | **保留**：保留检查、烘焙、review、export 或其依赖可到达。 |
| `scripts/lib/fabricFormModelChecks.mjs` | `scripts/validate-fabric-form-solver-math.mjs:9` | **保留**：保留检查、烘焙、review、export 或其依赖可到达。 |
| `scripts/lib/fabricFormOptimizerChecks.mjs` | `scripts/validate-fabric-form-solver-math.mjs:6` | **保留**：保留检查、烘焙、review、export 或其依赖可到达。 |
| `scripts/lib/fabricFormPeriodicContactChecks.mjs` | `scripts/lib/fabricFormAcceptanceChecks.mjs:6`；`scripts/validate-fabric-form-solver-math.mjs:4` | **保留**：保留检查、烘焙、review、export 或其依赖可到达。 |
| `scripts/lib/fabricFormPlots.mjs` | `scripts/lib/fabricFormReport.mjs:3`；`scripts/run-fabric-form-plain-jersey.mjs:12` | **保留（待定）**：随 run-fabric-form-plain-jersey.mjs 裁定，批准前保留。 |
| `scripts/lib/fabricFormR2Analysis.mjs` | `scripts/lib/fabricFormR2Continuation.mjs:3`；`scripts/lib/fabricFormR3aStudy.mjs:5`；`scripts/lib/fabricFormR3bAnalysis.mjs:2`；`scripts/run-fabric-form-r2-study.mjs:10` | **整文件删除**：仅在拟退役研究链及其自检之间引用；没有保留入口直接或间接到达。 |
| `scripts/lib/fabricFormR2Continuation.mjs` | `scripts/lib/fabricFormR3aStudy.mjs:6`；`scripts/lib/fabricFormR3bSelfCheck.mjs:9`；`scripts/run-fabric-form-r2-study.mjs:11` | **整文件删除**：仅在拟退役研究链及其自检之间引用；没有保留入口直接或间接到达。 |
| `scripts/lib/fabricFormR3aSelfCheck.mjs` | 未发现代码导入者（核对其独立 CLI） | **整文件删除**：仅在拟退役研究链及其自检之间引用；没有保留入口直接或间接到达。 |
| `scripts/lib/fabricFormR3aStudy.mjs` | `scripts/lib/fabricFormR3aSelfCheck.mjs:5`；`scripts/lib/fabricFormR3bSelfCheck.mjs:8`；`scripts/lib/fabricFormR3bStudy.mjs:5`；`scripts/run-fabric-form-r3a-study.mjs:6`；`scripts/run-fabric-form-r3b-study.mjs:7` | **整文件删除**：仅在拟退役研究链及其自检之间引用；没有保留入口直接或间接到达。 |
| `scripts/lib/fabricFormR3bAnalysis.mjs` | `scripts/lib/fabricFormR3bReport.mjs:2`；`scripts/lib/fabricFormR3bSelfCheck.mjs:11`；`scripts/lib/fabricFormR3bStudy.mjs:6`；`scripts/run-fabric-form-r3b-study.mjs:8` | **整文件删除**：仅在拟退役研究链及其自检之间引用；没有保留入口直接或间接到达。 |
| `scripts/lib/fabricFormR3bReport.mjs` | `scripts/lib/fabricFormR3bSelfCheck.mjs:13` | **整文件删除**：仅在拟退役研究链及其自检之间引用；没有保留入口直接或间接到达。 |
| `scripts/lib/fabricFormR3bSelfCheck.mjs` | 未发现代码导入者（核对其独立 CLI） | **整文件删除**：仅在拟退役研究链及其自检之间引用；没有保留入口直接或间接到达。 |
| `scripts/lib/fabricFormR3bStudy.mjs` | `scripts/lib/fabricFormR3bSelfCheck.mjs:12`；`scripts/run-fabric-form-r3b-study.mjs:9` | **整文件删除**：仅在拟退役研究链及其自检之间引用；没有保留入口直接或间接到达。 |
| `scripts/lib/fabricFormRefinement.mjs` | `scripts/run-fabric-form-a14-closeout.mjs:13`；`scripts/run-fabric-form-refinement.mjs:11`；`scripts/run-t1-slope-diagnostics.mjs:4` | **整文件删除**：仅在拟退役研究链及其自检之间引用；没有保留入口直接或间接到达。 |
| `scripts/lib/fabricFormReport.mjs` | `scripts/run-fabric-form-plain-jersey.mjs:204` | **保留（待定）**：随 run-fabric-form-plain-jersey.mjs 裁定，批准前保留。 |
| `scripts/lib/fabricFormRodChecks.mjs` | `scripts/validate-fabric-form-solver-math.mjs:2` | **保留**：保留检查、烘焙、review、export 或其依赖可到达。 |
| `scripts/lib/fabricFormTopologyChecks.mjs` | `scripts/validate-fabric-form-solver-math.mjs:1` | **保留**：保留检查、烘焙、review、export 或其依赖可到达。 |
| `scripts/lib/legacyPlainJerseyTopology.mjs` | `scripts/validate-fabric-form-topology-equivalence.mjs:7` | **保留**：保留检查、烘焙、review、export 或其依赖可到达。 |
| `scripts/lib/sectionStageAContact.mjs` | `scripts/run-fabric-form-section-stage-a.mjs:7` | **整文件删除**：仅在拟退役研究链及其自检之间引用；没有保留入口直接或间接到达。 |
| `scripts/lib/sectionStageAResponse.mjs` | `scripts/run-fabric-form-section-stage-a.mjs:8` | **整文件删除**：仅在拟退役研究链及其自检之间引用；没有保留入口直接或间接到达。 |
| `scripts/lib/structure-texture-default-checks.mjs` | `scripts/validate-fabric-structure-texture.mjs:17` | **保留**：保留检查、烘焙、review、export 或其依赖可到达。 |
| `scripts/lib/structure-texture-ft2b-baseline.mjs` | `scripts/validate-fabric-structure-texture.mjs:16` | **保留**：保留检查、烘焙、review、export 或其依赖可到达。 |
| `scripts/lib/structure-texture-input.mjs` | `scripts/bake-structure-texture.mjs:8`；`scripts/export-structure-centerlines.mjs:10`；`scripts/validate-fabric-structure-texture.mjs:14` | **保留**：保留检查、烘焙、review、export 或其依赖可到达。 |
| `scripts/lib/structure-texture-t1-baseline.mjs` | `scripts/lib/structure-texture-ft2b-baseline.mjs:2`；`scripts/validate-fabric-structure-texture.mjs:15` | **保留**：保留检查、烘焙、review、export 或其依赖可到达。 |

lib 口径：11 个拟整删、1 个仅迁移导入、28 个确定保留、6 个保留待裁定（plain-jersey 专属3个、独立纹理 CLI 3个），共46个。没有建议删除 retained validate/golden 的专属检查。

关键间接链：`export-structure-centerlines.mjs:10` / `bake-structure-texture.mjs:8` → `structure-texture-input.mjs:5` → `fabric-texture-material-input.mjs:30` → `findYarnTextureVRange`；`tools/blender/compare_knit_texture.mjs:6`、`compare_knit_texture.test.mjs:10`、`test_export_structure_centerlines.mjs:94` → `fabric-texture-png.mjs`；`validate-fabric-form-solver-math.mjs:5` → `fabricFormInitialChecks.mjs:56` → `fabricFormCloseoutSettings.mjs`。这些是不得随删除链丢失的实际引用。

## 8. 风险与未决事项

### 8.1 已查明的影响保留功能风险

- **VRange 不是PBR页私有算法**：除两处面料工作台导入，还存在 `scripts/lib/fabric-texture-material-input.mjs:30` 第三处 SSR 加载，bake/review/export/结构输入均可间接到达；三处必须一起迁移，函数83–115原样，原精确fixture保留。仅删除旧文件会破坏§1.4保留功能。
- **拟退役检查仍可能含保留契约**：`validate-pbr-preview-lifecycle.mjs:179–184` 的共享 strandLinks 原fixture/精确期望迁入 `validate:multi-yarn-renderer`；360–362的无signal扫描加载行为迁入 `validate:yarn-library`，之后才能整项退役。其他混合检查按第4节逐块迁移，不能把源文件名含PBR视为充分依据。
- **素材文件名不等于目录依赖**：`public/materials/white-gray-yarn/`、SOP包内资产和SOP精确fixture全部保留；只删第1.2节逐文件列出的两个根目录。Blender六文件与结构导出命令保留；物料读取的公共helper不能随研究脚本删除。
- **运行时与项目事实分开**：六个字段是视图/交互状态，当前项目白名单和两份SOP中不存在；不需要版本升级、清localStorage或修改机器/纱长业务。显示的默认材质也不升级为真实物性。
- **删除范围是算法不变任务**：只移除界面和其专属代码；Classic结果像素与T1/结构输出的字节证据尚需C2-1按第3节实跑。本轮静态清点、附件核对不是这些运行验收。

### 8.2 七项未决，批准前按保留处理

| 编号 | 事项 | 当前证据与建议 | 需要架构师裁定的具体问题 |
|---|---|---|---|
| U1 | `run-fabric-form-plain-jersey.mjs` 与其专属材料 | 旧T1多阶段研究CLI，不是产品入口；其3个专属lib（AcceptanceChecks/Plots/Report）及npm外 `validate-fabric-form-plain-jersey.mjs` 当前保留。详见§7。 | 是否整体退役这条研究入口及专属检查/报告依赖；确认前不删。 |
| U2 | 三个无上级import的面料纹理CLI | `fabric-texture-review.mjs`、`fabric-texture-part0-review.mjs`、`fabric-texture-workbench-trial.mjs` 可独立运行，服务保留的面料输出审查/试验且未列在§1.3点名删除表；默认保留。 | 是否继续保留全部三个，或另行明确哪些已结束；无import不能自动证明无用。 |
| U3 | `yarnScanTexture.createTintedTextureCanvas` | 439–462只有拟删画笔应用消费者，但扫描模块在明确保留清单，two-ply检查仍覆盖；默认保留函数。 | 是否准许精确裁剪此函数及它专属的检查块；不得扩及扫描处理、规范化、导入和资产。 |
| U4 | 旧 `yarnLengthSolverFeedback()` 模板 | PBR页唯一应用消费者；数据函数仍供Feed表格/详情页。默认保留文件及旧模板，另列5个i18n键/5条CSS候选。 | 是否批准仅退役模板/专属辅助与语言样式；失败文案断言先迁入保留实际页面，不能仅剩数据断言。 |
| U5 | 生产环境最终织物空“更多”菜单 | 演示删除后只剩DEV细线试验项。结构线试验与共享菜单组件保留。 | 是否批准无项时隐藏生产按钮、DEV有项时保持；不得顺带删除结构线试验。 |
| U6 | 通用闲置样式范围 | base.css:145–165 form-control家族、styles.css:206–209 range-value 部分已闲置；默认保留，不纳入74条。 | 是否纳入精确清理，或留待独立样式任务。 |
| U7 | 面料预览交互的验收口径 | 当前Canvas无自定义pointer/wheel/touch，现有的是页面滚动、触摸控件、切面/平铺/resize。Classic有既有拖动/滚轮/单指平移。 | 是否按“保持现有行为，包括不新增画布手势”验收；C2不借机新增交互。 |

第4节的52项为推荐审批方案；51/50是完整搬迁两个混合检查保留块后的备选计数，不把这些备选当作已获批准。各混合检查的观察入口迁移和删除功能专属断言块仍须逐项批准。遇到必须改源码才能确认的行为，不在C2-0尝试修复；留给C2-1基准验收及裁定。

## 9. 本轮交付与验证边界

本轮只改四份文档：BL-0任务书末尾原样追加审查结论，原文B生成C2任务书，本清点报告，以及NEXT_TASK末尾的指定立项行。原附件保存在 `C:/Users/liuchen/Documents/KnitScape/archives/c2-cleanup-2026-12-03/C2-0/BL-0审查与C2-0任务书_给Codex.md`，不提交交接附件原件。

本轮只进行git基准/跟踪状态核对、源码和脚本引用检索、CSS与i18n静态解析、两份SOP的只读ZIP/哈希检查、清单覆盖/计数复核和附件原文逐字节比对；**未执行任何validate、build、浏览器回放或ui-preview发布**。所有前后像素/字节/交互方案均待C2-1实际执行，不将历史PASS算作本轮结果。

一个docs提交推送origin main后停止，等待架构师审查C2-0并另发C2-1执行文件。外部原始片段、引用证据、JSON清单、附件核对和提交前文档检查记录位于上述C2-0归档目录。
