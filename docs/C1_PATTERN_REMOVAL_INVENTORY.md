# C1-0 删除花型编辑、图库与组织图相关功能：清点与方案

日期：2026-11-29（Asia/Shanghai）。源码基线：`main @ 922ea51f3ef716d4ecce7683e77999d7b0655720`（T6a-4 文档提交；功能代码仍为 `e2174be`）。依据：[C1_PATTERN_REMOVAL_TASK](C1_PATTERN_REMOVAL_TASK.md)。用户本轮顺序为 T6a-4 → C1-0 → M1-1，因此本报告推送后继续 M1-1，不进入 C1-1。

**本轮结果为静态清点和删除方案；没有删除功能、修改代码或检查脚本，没有运行 validate/build 或浏览器像素对照。** 本文所有“删除/改写/退役”均为 C1-1 待架构师逐项批准的建议。源码行号均指上述基线；表中范围用来定位多个相关断言，不表示必须整段删除。

原附件已先原样归档，核对 60 行，SHA-256 `58f36490078e1319f52c19516b149c93fecf53680f15a604cdc7adcab5e53c06`；仓库任务书副本逐字节一致。接手无已跟踪改动，docs 内三份用户原附件为未跟踪文件，保留且不纳入提交，不把该状态称作全空工作区。

删除边界包含花型页、图案库、组织图专用导出、色纱、设计原稿对比、左栏双纱参数及基础预览纱长读数；保留三角/排针、纱线库、最终织物、PBR、面料纹理与项目操作。组织图导出、色纱、对比原稿和旧组织忽略方案在任务书中仍标为架构师建议；C1-0 先清点，实际删除以 C1-1 批准清单为准。旧“M1 组织图推导排针三角”任务作废，本次后续为新 M1 可织性检查。

源码最需要保护的边界：机器执行只由 `resolveSingleJerseyOperations` 计算；组织编辑删除不等于机器几何输入结构和 Bimp 类可删除；旧 palette/plies 仍参与部分 fallback，不能承诺所有项目像素不变；项目包格式 2/3 与兼容字段须在读写边界处理，不能直接缩短白名单。

## 1. 源码清单（C1-1 候选处理，不是本轮代码改动）

行号以 `main @ 922ea51` 的本轮工作区为准。以下覆盖指定目录中的每个源码文件；“保留”不代表保留所有组织图语义，需迁移的依赖明确列为“部分删除 / 改写”。`Pattern` 是模拟内部数据模型，不能按名称批量删除；`yarnLibrary` 是必须保留的纱线资产库，不是要删除的图案图库。

### views

| 文件 | 建议 | 具体段落、理由 |
|---|---|---|
| `src/views/chartEditorToolbar.js` | 整文件删除 | 1–81：针法选择、`updateChartWidth/Height`、组织图尺寸栏；5～500 的预览范围另接机器状态，不再调用 `resizeChartArea`。 |
| `src/views/chartTools.js` | 整文件删除 | 1–82：`chartExtent`、`setChartBlock`、`chartTools`，只服务组织图缩放/行列滑杆。 |
| `src/views/repeatCanvas.js` | 整文件删除 | 1–69：重复单元定位、选中格、画布和覆盖区拖动点。 |
| `src/views/repeatTools.js` | 整文件删除 | 1–73：位图宽高、画笔、退出重复编辑。 |
| `src/views/libraryModal.js` | 整文件删除 | 1–24：遍历 `patternLibrary`、载入图案；不涉及 yarnLibrary。 |
| `src/views/leftBar.js` | 整文件删除 | 1–38：`addRepeat`、左栏模板；机号必须先迁出。 |
| `src/views/yarnPicker.js` | 整文件删除 | 1–163：`deleteColor`、`editColor`、`yarnPicker`，只有旧色板/色纱编辑。 |
| `src/views/yarnPlyPanel.js` | 部分删除 | 删 19–107、115–353 的双纱及旧扫描纹理 helper 和 386–457 `yarnPlyPanel`。**保留/迁出** 108–113 `updateTexturePerformanceMode`、355–384 `texturePerformanceControls` 及必要 import；PBR 页 7、67 行直接使用它们。旧 `yarnScanTextureControls` 当前未在 `yarnPlyPanel` 模板调用，不可误称当前可见功能。 |
| `src/views/yarnLengthReadout.js` | 部分删除 / 迁移 | 删 9、12、45–52 基础预览纱长读数；保留/迁出 10–11、15–44 的机号输入、统一校验及针距读数到机器页。 |
| `src/views/taskbar.js` | 部分删除 | 删 49–54 图库按钮、80–86 花型编辑按钮及失效 import；保留撤销/新建/导入/项目导出/设置/全屏/语言、机器与纱线库按钮、三个工作台切换。 |
| `src/views/view.js` | 部分删除 | 删组织图/左栏 import，24–33 `selectedChartCell`、37–38 pattern workspace 判断、44 图库弹窗、50 左栏、52–74 组织图 DOM。保留机器页 75–80、最终织物 84、纱线库 85–90、PBR/面料纹理 91–92、调试及源码导览。`chart-pane/layout/workspace` 容器名称仍承载机器页，不能全删；分栏布局按新内容调整。 |
| `src/views/settingsModal.js` | 部分删除 | 删 21–29 网格、39–50 针法线宽控件；保留 12–19 反转滚轮（最终织物也读）、31–37 调试与设置弹窗。 |
| `src/views/downloadModal.js` | 部分删除 | 删 3–4、6–9、12 旧导出 import、36–73 旧/注释导出按钮及打孔预览。保留 18–35 项目包导出、保存中禁用状态和弹窗。标题改为“导出项目”。 |
| `src/views/debugPane.js` | 部分删除 | 删 103–115 组织图缩放/位置/工具/activeColor、121–130 旧色板、142–161 网格/编辑色板显示；保留设备像素比、历史数量、按键状态、弹窗状态和关闭按钮。 |
| `src/views/uiButton.js` | 部分删除 | 保留通用 `buttonIcon`；清理专用图标 brush(10)、dice(13)、library(20)、pen(23)、shuffle(27) 和只由 yarnPicker 使用的 `buttonIconSrc`(41–43)。通用 close/add/zoom/fit/flip 等保留；其他本来未使用图标不借 C1 扩大清理。 |
| `src/views/needleArrangementBar.js` | 保留 | 1–75 排针域与确认/撤回；承载/邻接新增机号和预览范围即可，不改排针解释规则。 |
| `src/views/singleJerseyCamProgramEditor.js` | 保留 | 1–495：Cam、Feed×Yarn、批量纱长、分配纱线库。18–20 的 knit/slip/tuck SVG 也必须保留。 |
| `src/views/yarnLibrary.js` | 保留 | 1–202：纱线资产库、PBR 贴图、外观编辑，与图案图库独立。 |
| `src/views/yarnLengthSolverFeedback.js` | 保留 | 1–77：机器目标纱长状态/摘要，不等于要删除的“当前纱长”旧读数。 |
| `src/views/machineOperationDemo.js` | 保留 | 1–128：机器动作演示；其输入范围由 runSimulation 的新预览尺寸提供。 |
| `src/views/pbrWorkbench.js` | 部分删除 / 改写 | 保留整页及材质/缩放/翻面/反馈；22 行删无 machine 时回退 pattern，49 行替换 Pattern 状态文案；7、67 行改接迁出的性能控件；69 行输入位置说明指向机器页和纱线库。无机器配置的显示见未决。 |
| `src/views/fabricTextureWorkbench.js` | 部分删除 / 改写 | 保留实验工作台全部几何/材质/贴图/export 功能；125–147 的观察与 `materialDescription` 目前依赖旧 `yarnPalette/yarnPlies`，换成明确的固定 fallback 或裁定后的旧材质兼容数据，不能直接删除此逻辑而改变未分配/无 PBR 的外观。 |

### components

| 文件 | 建议 | 具体段落、理由 |
|---|---|---|
| `src/components/drawGrid.js` | 整文件删除 | 1–62 组织图网格。 |
| `src/components/drawRepeats.js` | 整文件删除 | 1–215 重复单元画布/符号/边界。 |
| `src/components/drawSymbolPicker.js` | 整文件删除 | 1–37 编辑针法按钮绘制。 |
| `src/components/drawSymbols.js` | 整文件删除 | 1–78 组织图符号层。 |
| `src/components/drawYarnColors.js` | 整文件删除 | 1–68 组织图按行颜色层。 |
| `src/components/yarnSequenceCanvas.js` | 整文件删除 | 1–84 左侧色纱序列画布。 |
| `src/components/generateChart.js` | 整文件删除 | 1–26 从 repeats 合成编辑 chart 的状态订阅器；机器执行不经此处。 |
| `src/components/resizeCanvases.js` | 整文件删除 | 1–38 只有 index 的组织图画布使用。模拟 viewport 自有尺寸逻辑。 |
| `src/components/renderApp.js` | 保留 | 1–23 通用 rAF 合并渲染，不属于花型域。 |
| `src/components/singleJerseyExecutionInput.js` | 保留 | 1–19 唯一机器域适配入口；仍以新预览针数/行数调用。 |
| `src/components/simulationCoordinator.js` | 部分删除 / 改写 | 8–23 inputKeys 删 chart.pixels/pattern key，尺寸改读机器预览范围；35–56 删 pattern snapshot/计算；48–49 改为固定旧材质 fallback/序列输入；61–62 换尺寸来源；保留唯一 machine 执行、异常分类、generation/revision 与失效/发布契约，不复制另一套计算。 |
| `src/components/simulationPreviewHost.js` | 部分删除 / 改写 | 删 9 pattern target；98 行改材质/序列来源；114、124–126 删 pattern 回退/绘制；保留 Classic machine/PBR 渲染实例、生命周期、交互清理、viewport 与 ready 状态。 |
| `src/components/runSimulation.js` | 部分删除 / 改写 | 84–85 动作光标范围改新预览尺寸；113、121–145、213–221 删设计对比变量/面板/开关；271 返回结构移除 pattern（同步所有读方）；350 删旧 pattern `yarnLengthMetrics` 发布；365–382 清理 chart/repeats/色纱/旧双纱监听，加入新范围字段。保留 machine snapshot、查看纱线、求解反馈、动作演示、翻面/缩放、开发结构线快捷键、生命周期与性能交互。 |

### actions / events / lib

| 文件 | 建议 | 具体段落、理由 |
|---|---|---|
| `src/actions/repeatEditingTools.js` | 整文件删除 | 1–32 旧花型画笔。 |
| `src/actions/repeatDimensions.js` | 整文件删除 | 1–87 旧重复单元/组织图伸缩；新预览尺寸不得继续修改 repeats。 |
| `src/actions/selectedCell.js` | 整文件删除 | 1–65 组织图/重复单元选择及刷针法。 |
| `src/actions/yarnPaletteEditing.js` | 整文件删除 | 1–61 旧色板修改和序列重映射。 |
| `src/actions/yarnSequenceRows.js` | 部分删除，保留共享适配 | 删 68–104 `resizeYarnSequenceToChartHeight/resizeYarnSequenceRows` 编辑 helper；保留 19–66 的标准化/行索引，`computeYarnSimulation` 和 `yarnRenderItems` 仍调用。3–17 索引校验由兼容项目方案决定是否保留（不能先删后让旧导入/导出悬空）。 |
| `src/actions/zoomFit.js` | 部分删除 | 删 37–41 `centerZoom`、66–115 `zoomAtPoint/fitChart/sizeCanvasToBitmap` 及 MIN/MAX_SCALE、devicePixelBoundingBox import；保留 10–34 全屏与 43–64 模拟缩放。 |
| `src/actions/exporters.js` | 部分删除 / 改写 | 删 34–59 `downloadPunchcard`、61–66 `downloadPNG`、68–77 `downloadBMP`、78–97 Silver Knit、99–134 Kniterate；136–151 `getProjectData` 改项目兼容输出；154–170 `downloadProject` 保留。7–32 注释入口引用的 `downloadSVG` 为模拟 SVG 遗留，非本次明确组织图导出，列未决，不擅自删。 |
| `src/actions/importers.js` | 部分删除 / 改写 | 删 174–186 `loadLibraryPattern`、129/171 `fitChart` 调用及旧编辑字段初始化；70–86 `validatePattern`、98–117 数据还原改成“读旧项目、忽略组织图”的兼容路径；155–172 `newPattern` 改为新项目语义但重置范围待裁定。保留 38–67 机器/库字段处理、133–153 包读入与取消隔离、188–204 文件选择、资产 staging/失败回滚/请求代次机制。 |
| `src/actions/projectPackage.js` | 部分删除 / 改写 | 10–12 PROJECT_FIELDS 和 108–112 字段白名单按项目兼容方案更新；42–59 输出兼容桥。保留 format/capability 校验、资源路径/限额/压缩包/素材打包和读取（114–211）。 |
| `src/actions/yarnLibrary.js` | 保留 | 1–142 纱线资产新增/更新/删除、PBR 导入取消，与旧色板无关。 |
| `src/actions/singleJerseyCamProgram.js` | 保留 | 1–300 Cam/Feed×Yarn 操作和目标输入，不改 Machine Domain。 |
| `src/actions/texturePerformance.js` | 保留 | 1–32 保留预览性能交互状态。 |
| `src/events/desktopPointerPanZoom.js` | 整文件删除 | 1–90 组织图桌面平移、缩放、格子选择。 |
| `src/events/desktopTouchPanZoom.js` | 整文件删除 | 1–132 组织图触控。 |
| `src/events/repeatPointerInteraction.js` | 整文件删除 | 1–166 重复单元编辑/拖动。 |
| `src/events/repeatTouchInteraction.js` | 整文件删除 | 1–161 重复单元触控。 |
| `src/events/colorSequencePointerInteraction.js` | 整文件删除 | 1–55 旧色纱行涂色。 |
| `src/events/colorSequenceTouchInteraction.js` | 整文件删除 | 1–56 旧色纱触控。 |
| `src/events/keypressEvents.js` | 部分删除 | 删 2 toolData import、11–19 画笔热键、22 网格、27/30–31 旧图库/编辑 escape 字段、38–40 `symbolSwitch`、54 数字切针法；其他详见 §6。 |
| `src/events/closeModals.js` | 部分删除 | 删 7 行 `showLibrary:false`，保留点击站点外区关闭设置/项目导出。 |
| `src/events/simulationPointerInteraction.js` | 保留 | 1–82 最终织物/PBR 指针缩放平移；36 行还使用 reverseScroll。 |
| `src/events/simulationTouchInteraction.js` | 保留 | 1–46 最终织物触控及销毁清理。 |
| `src/lib/buildChartFromRepeats.js` | 整文件删除 | 1–21 只服务组织图合成（脚本引用另表处理）。 |
| `src/lib/bmp.js` | 整文件删除 | 1–402 仅 utils.makeBMP → 已停用组织图 BMP 导出链；不是面料纹理 PNG/ZIP 导出库。 |
| `src/lib/Bimp.js` | 保留 | 1–200 是共享位图数据类型：机器适配器 `singleJerseySimulationInput.js:1,42`、`simulation/yarnPathGeometry.js:2,54` 仍用。不能随 chart UI 整删/变更其数据语义。 |

### 启动、状态、常量与公共工具

| 文件 | 建议 | 具体段落、理由 |
|---|---|---|
| `src/index.js` | 部分删除 | 删 7、11–17、21–23、27–29、32–33、36 组织图 import，42–47 旧 canvas/desktop 变量，57–59、67–69 旧事件挂载，90–95 旧 DOM 查询，116–124、126 旧绘制/合成订阅，130 fitChart。保留 StateMonitor、renderer、唯一 runSimulation、键盘/模拟触控、源码导览、measureWindow；98–102 Split 保留机器/织物分栏（容器改名时同步）。 |
| `src/state.js` | 部分删除 / 改写 | 21–26 的 editingPalette/transforming/activeTool/activeSymbol/workspaceMode、32–39 旧符号/图库/组织图位置、45 对比开关、63–97 色纱/重复/组织图、100–101 网格线宽、104–109 打孔状态、112/116 图库状态按状态表处理（26 workspaceMode 保留并改默认值，27–30 工作台状态保留）；26 workspace 默认改 machine；机号、机器、库、工作台、模拟视图保留。119–120、134–183 撤销机制保留但内容策略必须重定；185–197 校验/revision/generation 必须保留。 |
| `src/constants.js` | 部分删除 | 删除 1–2 组织图缩放、22 LAYERS、26 旧扫描尺寸（只有被删 panel helper 使用）、58–70 Path2D/SYMBOL_BITS、78 图库 glob、80–82 画笔配置。15–20 快照字段需裁定；72–76 默认 stitch 常量若兼容输出仍用则保留。保留模拟缩放、机号、纹理 UV/性能、DEFAULT_YARN_COLOR 和 fixed fallback 所需 DEFAULT_YARN_PLIES；它们是显示默认值，不是实测。 |
| `src/utils.js` | 部分删除 | 删 1 bmp import、4–52 组织图合成/坐标/随机色（devicePixelBoundingBox 仅 fitChart 使用）、64–77 旧符号图像辅助、96–145 BMP/色板 helper；保留 54–62 `download` 和79–94 `isMobile`。 |
| `src/punchcard.js` | 整文件删除 | 1–119 全为打孔卡机型/punch/pattern/belt/loop/SVG。 |

### codeGuide / i18n

| 文件 | 建议 | 具体段落、理由 |
|---|---|---|
| `src/codeGuide/codeGuideDefinitions.json` | 部分删除 / 更新 | 删 4–5 taskbar.width/height（或替换为机器预览范围的新键）、11 taskbar.library、14 left.add-repeat、17 yarn.length-current、18–29 yarn.ply/旧扫描纹理、31–55 stitch/palette/repeat/chart 条目；保留 15–16 machine.gauge/needle-pitch 并改迁移位置，保留 30 yarn.performance 并改位置，保留 taskbar 和56–62 split/simulation。新建/导入/导出文案改“项目”，split 改“机器设置/最终织物”。 |
| `src/codeGuide/generatedLines.json` | 部分删除 / 更新 | 与 definitions 同键清理；C1-1 移动控件后用现有行号生成器更新，C1-0 不执行生成。不能沿用失效行号。 |
| `src/codeGuide/codeGuideOverlay.js` | 部分删除 | 删 15–20 CHART_LAYER_OPTIONS、29–31 isChartLayerKey、171–195 组织图重叠图层选择器及不再需要的 setActiveCodeGuideKey import；保留通用源码抽屉、复制、焦点和 Esc 行为。 |
| `src/codeGuide/codeGuideMap.js` | 保留 | 1–27 通用条目/行号合并、路径与编辑器链接。 |
| `src/codeGuide/codeGuideEvents.js` | 保留 | 1–48 通用导览模式拦截，不是花型快捷键。 |
| `src/codeGuide/codeGuideState.js` | 保留 | 1–13 通用当前导览项状态。 |
| `src/codeGuide/mode.js` | 保留 | 1–5 源码导览模式判断。 |
| `src/i18n/translations.js` | 部分删除 / 改写 | 四种语言同步处理，见下方键清单；不删除整个语言或 yarnLibrary/camProgram/yarnSolver。 |
| `src/i18n/index.js` | 保留 | 1–58 通用翻译/语言持久化。 |
| `src/i18n/languages.js` | 保留 | 1–20 语言定义。 |

翻译候选删除以中文首块行号为定位，同名键在其余三个语言块一并处理：`taskbar.library`(11)、`workspace.pattern`(16)、`left.*`(52–53)、`yarnLength.current`(56)、`yarnSolver.legacyMetric/yarnLength.cmPer100`(78–79)、`yarnPly.*`(81–89)、只属被删旧扫描面板的 `yarnTexture.*`(91–107)、`symbols.*`(114–118)、`motifs.* / yarns.* / yarnSequence.*`(120–133)、`repeatTools.* / repeatCanvas.* / chartTools.*`(135–145)、`settings.grid/settings.symbolLineWidth`(149/151)、`download.silverKnit/kniterate/punchcard/verticalRepeats/punchcardSvg`(156–160)、`library.*`(162–163)、`needleArrangement.before`(170)、`simulation.compareDesign`(234)、`debug.scale/pixelsPerPixel/xPos/yPos/activeTool/activeColor/colorPalette/grid/editingPalette`(256–261,264,268–269)、`alerts.textureReprocessFailed/textureImportFailed/needOneColor`(276–278)。`taskbar.width/height`(5–6)改为预览尺寸专用键/文字；`download.title`(153)改为导出项目。`texturePerformance.*`(109–112)、`machine.*`、`yarnLibrary.*`、`camProgram.*`、机器求解状态与其它 `simulation.*` 必须保留。删除 `symbols.*` 文案不等于删除机器 K/T/M 图标：机器页用自己的 `camProgram.knit/tuck/miss`。

### styles.css（部分删除，不能按 chart/yarn/repeat 字符串批量删）

- 删除组织图专用 selector：354–369 `#desktop-container/#desktop`、374–388 画布变换/符号/网格、398–551 repeat/选格/色纱画布、558–614 左栏/加花型/符号选择器、629–645 双纱面板、678–759 旧纱长及双纱卡片、893–994 色板、1002–1010 chart-size-controls、1042–1053 chart-block-slider、1060–1073 图案库、1080–1169 旧背景/重复图库、1206–1215 打孔预览。
- 646–676 中保留/迁出机号与针距样式，去掉 `.current-yarn-length` selector；`yarn-length-readout` 改作机器参数容器时重命名。761–787 混合选择器保留 `.yarn-performance-control`，去掉已删除扫描纹理控件的另一半；789–885 旧扫描控件/旧 `.yarn-pbr-map-*` 仅被旧 panel 使用，可删，不触及库使用的 `.yarn-pbr-controls/maps/preview`(269–276)。
- 删除覆盖规则：1461–1484 左栏；1486–1493 只去掉 `#left-bar input/select`，保留 `.modal input/select`；1525–1536 只去掉 `#pattern-workspace`，保留 machine；1545–1610 针法工具；1611–1618 只删 `.chart-stitch-button .symbol-preview-image`，**保留 `.cam-program-cell .symbol-preview-image`**；1620–1650 组织图尺寸；2001–2057 组织图工具/desktop；2079–2081、2091–2101 comparison-active/hidden；2195–2231 媒体查询内仅左栏/组织图部分。
- 1297–1315 源码导览图层 selector 随 overlay 专用层选择器删除，保留其它导览样式。
- 明确保留：通用 canvas(370–372)、symbol-preview-image(615–620，机器 legend/cell 仍用)、chart-pane/layout/workspace(341–352,1457–1460,1516–1532) 中承载机器设置的部分，任务栏、机号、最终织物/反馈/动作演示、Split gutter、纱线库(143–154,203–281)、PBR(156–200)、面料纹理和 iOS 样式(2321–2548)。其中 `.ios-repeat` 是面料纹理导出重复设置，不是 Pattern Repeat。

### 其余必要边界

- `src/domain/yarnMaterial.js` 保留 `normalizeYarnPlies/resolveFeedYarnPlies` 等共享材质规则；107–117 几何 key 和 fallback 接入改为新的固定输入，不再读可编辑全局双纱状态。不能删掉库纱线到 Feed 的规则。
- `src/simulation/computeYarnSimulation.js`、`yarnRenderItems.js`、`yarnSimulation.js` 保留计算/渲染核心；其旧序列/双纱入口是否保留为固定适配层见依赖方案，不能连同 UI 全删。`Pattern.js`、`ProcessModel.js`、`YarnModel.js`、`yarnPathGeometry.js` 和渲染器不是花型编辑器，保留。
- `src/domain/singleJerseyMachine.js`、`src/adapters/singleJerseySimulationInput.js`、`src/domain/machineGauge.js` 保留，继续使用唯一机器执行和统一机号校验。
- `src/yarnTexture/yarnScanTexture.js`、`yarnAssetRegistry.js` 与 `src/fabricTexture/*` 保留；前者也服务纱线库 PBR/包兼容，不能因删除旧双纱扫描控件而删除纹理实现。
- `src/assets/symbols/knit.svg/slip.svg/tuck.svg` 保留机器 K/T/M 图标；`purl.svg` 只有被删工具栏导入，可候选删。`examples/*.json` 属图案图库来源，删除图库 glob 后不再打包；是否物理删除全部样例由 C1-1 文件范围裁定，SOP 工程 `public/current-SOP.knitscape` 必须保留。

## 2. 状态与项目文件方案（待 C1-1 逐项批准）

以下“删除”指后续候选，不表示本轮已执行。依据 `src/state.js:18`、`src/constants.js:15`、`src/actions/importers.js:88`、`src/actions/exporters.js:136`、`src/actions/projectPackage.js:10`。

| 状态字段 | 建议处置 | 边界与迁移 |
|---|---|---|
| `chart` | 删除设计图运行时；不把它改成第二个机器权威 | 机器输入宽高改取独立预览字段；Machine Domain 输出仍由 adapter 转成 Bimp，保留 Bimp 类及机器预览的 pattern 参数语义。 |
| `repeats` | 删除运行时编辑状态 | 旧包读取后忽略组织内容；仅导出兼容壳生成一个全 K repeat，不在运行时维护旧/新双路径。 |
| `editingRepeat/repeatPos/selectedChartCell/selectedRepeatCell` | 删除 | 仅编辑工具与选中态；相应导入重置项和撤销引用一并移除。 |
| `activeTool/activeSymbol/symbolMap/symbolPalette/chartBackground` | 删除组织图编辑状态 | 删除专用使用点；针法常量和 Machine adapter 的 K/M/T 编码保留，不把所有 symbol 常量一并删掉。 |
| `scale/pos/chartPan/transforming/grid/symbolLineWidth` | 删除组织图视口状态 | `simScale/simPan/simPreviewScale/simPreviewPan` 独立保留；如共享组件尚有读者需先拆边界。 |
| `yarnSequence` | 删除可编辑行色与运行时权威 | 机器预览仍需行索引输入时，由一个适配入口提供高度匹配、全 0 的只读序列；先核对路径分组语义，不简单传 null。 |
| `yarnPalette/activeYarn/editingPalette` | 删除可编辑状态 | 所有仍需颜色 fallback 的消费者改取同一软件默认值；兼容导出写单色 palette。面料纹理与 PBR 的具体影响见 §3。 |
| `yarnPlies` | 删除全局可编辑双纱状态 | 机器 Feed 的真实分配继续走 resolveFeedYarnPlies；未分配及 Legacy fallback 改固定软件默认材质，lengthScaleY=1；保留/改造 normalizeYarnPlies、resolveFeedYarnPlies 和共享 renderer 的 ply 材质模型；单数 normalizeYarnPly 的旧导入用途按引用闭包裁定。 |
| `showLibrary/patternLibrary/repeatLibrary/showRepeatLibrary` | 删除 | 图案库与纱线库是两套功能；`yarnLibrary` 与其 query/error/pending 状态保留。 |
| `workspaceMode` | 改作仅 `machine/yarns` | 启动与项目导入都默认 machine；`workbenchMode` 保留 classic2d/pbr25d/fabricTexture。 |
| `showDesignComparison` | 删除 | 删除 design preview 调度与显示，不改变机器结果来源。 |
| `punchcardMode/machine/punchVerticalRepeats/rows/numSides` | 删除打孔卡状态 | 此处 `machine` 是 th860 打孔卡型号，不是 Cam Domain。 |
| `machineGauge` | 保留、移 UI | 同一来源、同一 validator、仍写包；不是默认值替换。 |
| `previewNeedleCount/previewCourseCount` | 建议新增项目事实 | 独立范围，不承载设计组织；界面设置范围 5–500；导入映射旧 width/height。 |
| `singleJerseyCamProgram/needleArrangement/needleArrangementInputs` | 保留 | Cam、排针仍互不改写 Pattern；本清理不改 Machine Domain 算法。 |
| `yarnLibrary`、求解结果、PreviewValidity、revision/generation、pbrView/fabricTextureView、模拟翻面/缩放 | 保留 | 延续项目事实/派生/UI边界；运行时结果和身份代数仍不保存。 |
| `snapshots/lastSnapshot/heldKeys` | 保留基础机制，历史字段需另裁定 | 现有快照只有将删除的 4 个字段；不能假称已有 Cam 撤销。见 §6 与 §7。 |
| `showSettings/showDownload/projectExporting/language/reverseScroll/debug` | 保留 | 仍有保留页面/操作依赖；设置弹窗的组织专属选项局部删除。 |

### 项目包双向兼容建议

**FACT**：`projectPackage.js:19–39` 接受包格式 version 2/3；version 3 专供 `relaxed-yarn-length-with-draft-v1` 能力。`PROJECT_FIELDS` 中 11 个字段全部被 `validateProjectFields` 要求存在（108–111），旧版本不能直接打开删除 repeats/palette/sequence/plies 的新包。`loadJSON` 目前还先校验并加载 Pattern（`importers.js:70–122`）。因此“删 UI”不等于“可立即删包字段”。

**建议**：C1 不提升格式版本号，保留现有 version 2 / 带拆纱牵伸能力的 version 3 分流；在项目读写边界保留兼容字段，运行时只维护机器项目与预览范围：

- 旧包 → 新版：仍校验包结构、资源安全、机器字段与纱长能力，读取 width/height 为预览范围；忽略组织 repeats 与旧行配色/双纱外观设置。避免调用图案生成和 fitChart；资产加载代数、暂存注册表、并发导入拒绝过期结果保持。
- 新版 → 当前旧版基线 `922ea51`：导出 `width/height` 为预览范围；生成一个全 K 的合法 repeat（如 1×1 bitmap、pos=[0,0]、area=预览尺寸），单色默认 palette、高度匹配的全 0 sequence、固定 DEFAULT_YARN_PLIES（lengthScaleY=1）；同时原样保存机器、资产、Gauge 和纱长事实。这些是明确的软件兼容壳，不代表恢复原设计图。旧版本可解析且机器预览范围相同，但花型页只显示占位全 K，不能恢复被忽略的历史设计。
- 建议运行时用 `previewNeedleCount/previewCourseCount`，线格式继续用 width/height 以减少版本分叉；无需两个运行时维度权威。若架构师要求线格式新增字段，必须同时保留旧字段并指定冲突优先级。
- 不能承诺任意历史版本都可打开：不认识 version 3 能力的更旧软件仍会拒绝当前已存在的拆纱模式，这是现有兼容边界。Pattern-only JSON 目前保留现有 Cam/Library（`importers.js:38–46`）；清理后如何处理纯花型文件，以及“新建”是否清空机器项目，需裁定，不能顺便改现有保留行为。
- 仅为清点方案，尚未实现读写或重导入测试；旧数据不能作为实测物性重新解释。固定直径 0.24 等为模型单位软件默认，来源 `constants.js:39`，置信度仅软件行为确定，适用未分配/Legacy外观，绝非真实纱径 mm。

## 3. 最终织物依赖与具体工程对照

### 3.1 机器预览字段依赖

| 字段 | scope=machine 当前用途 | 删除后影响 / 方案 |
|---|---|---|
| `chart.pixels` | **不读取设计组织图的 pixels 作为 machine 运算输入**。`simulationCoordinator.js:11-12,61-71` 仅把 chart.width/height 和 Cam、排针传给 `createSingleJerseyExecutionInput`。`singleJerseyExecutionInput.js:12-18` 通过唯一机器函数和适配器生成 bitmap。`computeYarnSimulation.js:89,256` 虽读名为 pattern.pixels 的值，machine 分支中的 pattern 已是机器输出，不能误认作 state.chart.pixels。 | 删除设计 pixels 不应改变机器 K/T/M；须以独立预览范围保存并保持原 width/height。组织图 scope 仍在 coordinator:55-56 独立计算，可随功能删除。 |
| `chart.width/height` | machine execution 键、输出针数/行数（coordinator:11-12,61-62）。 | 改为新 preview 字段；导入旧 width/height。不得删除后无条件改成默认范围。 |
| `yarnSequence` | coordinator:9-10,18 把它放入 machine 缓存键；48 行传给 compute。compute:28-31 计算非零色罩标记。`yarnRenderItems.js:19-23,51-54` 对**没有 `assetMaterial`** 的材质按行取色罩。不是所有机器预览都忽略它。 | 删除色纱应移除 machine 对 sequence 的缓存/渲染依赖；已有非零色纱且使用 legacy fallback 的工程会失去按行色罩，属于确定的行为变化。 |
| `yarnPalette` | `normalizeYarnPlies` 的首色 fallback（`yarnMaterial.js:49-66`），以及色罩取色（`yarnRenderItems.js:53`）。 | 不能只删除状态而不替换 fallback。固定颜色建议沿用 `rgba(190,190,190,1)`；已有 fallback 色与此不同的工程会变色。 |
| `yarnPlies` 的第一支/首个启用项颜色 | `normalizeYarnPlies` 先过滤 enabled=false（yarnMaterial:63-72），`resolveFeedYarnPlies` 用首个启用项作为所有 Feed 槽的 legacyContext（86-99）。Asset 的显式 color 优先，缺字段才 fallback（10-19）。 | 固定 fallback 后，Asset 显式 color 不变；缺 color（即使已分配 Asset）仍会受固定 fallback 影响。不能把 fallback 范围描述成仅“未分配纱线的路”。 |
| `yarnPlies` 的直径 | Asset 显式 diameter 优先，否则首个启用项。`computeYarnSimulation.js:37-60` 构建每一路每槽 diameter profile；`yarnPathGeometry.js:202-207` 用 diameter/2 偏移路径。`classic2dRenderer.js:83` 用其设线宽。 | 是几何和求解输入，不只是外观粗细。固定 0.24 后，缺 Asset diameter 且原第一支不是 0.24 的工程会改变路径/线宽/纱长求解输入。 |
| `yarnPlies[0].lengthScaleY` | **原始第 0 项**取值，并不采用过滤后的首个启用项。compute:32-35 夹在 0.9～1.1；yarnMaterial:111 放进几何键。`yarnPathGeometry.js:77-80` 基础 loopHeight=(3/5)×scale；273-278 也作用于支持行的颈部系数；`simulationViewport.js:9-13` 影响布局。compute:91 纳入求解缓存键。 | 按任务固定 1。原值不为 1 的工程可能改变基础高度、形状、布局和求解结果；有目标纱长时最终路径还由目标求解、diameter、Gauge、机器动作决定，不能把最终高度概括成恒定 0.6。 |
| `yarnPlies.enabled` 与第二支颜色/直径/纹理 | normalizeYarnPlies 过滤显示开关。`yarnRenderItems.js:43-44` 在某 Feed 具有 Asset 材质或多个槽时抑制 legacy companion，否则额外启用项仍会绘制（62-85）。 | 删除 legacy 第二支会影响只用 fallback、单槽、且第二支原已启用的工程。**不能删三角座每路的双槽 yarns**：真正多纱数量来自 feeds 的槽数（compute:39），和左栏第二支不是同一概念。 |
| `yarnPlies.texture` | `resolveYarnMaterial` 在 Asset 有任一 PBR map 时使用 Asset map；没有 Asset maps 时保留 legacy texture（yarnMaterial:26-42）。 | 取消第一支后，若固定 fallback.texture=null，则依赖 legacy 扫描/PBR 的工程会改变 PBR 外观。保留 Asset 贴图管理及公共纹理计算。 |

色罩不改变机器 K/T/M。Classic 通过 `classic2dRenderer.js:85-91` 绘制色罩，PBR 经共用 renderItems 同样接收该依赖。Asset 只要有一项显式材质字段（包括 PBR）就会得到 assetMaterial=true（yarnMaterial:97-99），因而不套用色罩（yarnRenderItems:51）。

`yarnPlies` 的物理意义须准确记录：0.24 的单位是 `MODEL_NEEDLE_PITCH`，不是毫米；代码用针距=1 和半径偏移。其来源是历史显示兼容常量，不是实测纱径。`DEFAULT_YARN_MODEL_GEOMETRY.calibrated=false`（yarnPathGeometry:29-34）明确标记基础几何未校准。

### 3.2 PBR + 2.5D 与面料纹理

- **PBR + 2.5D 共享机器快照、路径、材质和查看纱线筛选**。`simulationPreviewHost.js:97-101` 把当前 palette/plies/sequence/library/feeds 交给共用 `resolveYarnRenderItems`；`pbrPreviewRenderer.js:65-78,99-113` 使用这些材质并附加 UV。直径和 physicalRepeatLengthMm 影响 UV key（27-29,68-70），Gauge 也参与。不能把 PBR 视为已与双纱/色纱状态脱离。
- `simulationPreviewHost.js:114` 当前是 machine 快照优先，未配置机器且无机器错误时 fallback 到 pattern。删除 pattern 后，**未配置机器的 PBR 空态 / 默认机器方案需架构师裁定**。
- **面料纹理页读取 yarnPalette 的用途是材质 fallback，不是按行上色**。`fabricTextureWorkbench.js:140-146` 取得当前选中的库 Asset，并用 normalizeYarnPlies(yarnPlies,yarnPalette)[0] 做 legacyContext；resolved.color 在 196 行进入合成材质，在 626 行作为色样。`fabricTexture/yarnMaterial.js:225,247,299-305` 将其作为无 baseColor 图时的颜色与空图平均色 fallback。
- 面料纹理页在 `fabricTextureWorkbench.js:132-135` 监听 yarnLibrary/yarnPalette/yarnPlies 并清缓存、重载材质；取消旧字段后需改为保留库依赖和固定 fallback，不能直接删去整个材质读取流程。
- 面料纹理页**未读取 yarnSequence、chart.pixels 或 lengthScaleY**。虽然 materialDescription 的 resolved 包含 legacy diameter，它在 196-198 构造传给合成器的 material 时没有传该 diameter。其几何 key 来自独立表单 loopLengthMm、nodesPerLoop、PARAM_FIELDS、pxPerMm（224-225），管线使用 `result.params.d_e` / `params.d_e`（`fabricTexturePipeline.js:67,104,125`），不从 Classic 第一支直径取几何。
- Asset PBR 仍是面料纹理的外观来源；旧主纱纹理是 Asset 缺 maps 时的兼容来源。当前页把 height 显示为“未使用”（31 行）且 201 行跳过 decode，不能将 height map 误报为该页的几何高度输入。
- 纱线库页 `yarnLibrary.js:70-73` 本身也把 legacy primary 用作 Asset 材质展示 fallback。删旧状态时应同步改为公共固定 fallback，不复制另一套规则。

### 3.3 具体工程 public/current-SOP.knitscape

已通过 Python zipfile/json **只读解析**，只把精简字段证据写入归档 `current-SOP-dependency-summary.json`。SOP SHA-256：`5d63412da9ca4b8e95961d713af41beb614f27b6cc3647030861968b62cb6fb4`。

| 字段 | 工程实际值 |
|---|---|
| format / version | knitscape / 3；requiredCapabilities 含 relaxed-yarn-length-with-draft-v1 |
| 预览范围 | 顶层 width=48，height=60；文件没有 chart 字段（导入另行重建） |
| Gauge / 排针 | machineGauge=32；needleArrangement=[1,2,3,4] |
| Cam | 4 条 Needle Type 轨 × 8 Feed，含 K/T；8 Feed 各两个 yarn 槽 |
| 第一支 | 灰色 rgba(190,190,190,1)，diameter=0.24，lengthScaleY=1，enabled=true，texture=null |
| 第二支 | 蓝色 rgba(80,140,220,1)，diameter=0.14，lengthScaleY=1，enabled=false，texture=null |
| 色纱 | yarnPalette 仅灰色；yarnSequence=1×60，60 个值全部为 0（无色罩） |
| 库 | 共 3 个 Asset：未分配的 id=0 / Yarn 1，以及两个分配至全部 8 Feed 的 yarn-1793283489150、yarn-1793283489292 |
| 库 color/diameter | **3 个 Asset 都未存 color 和 diameter 字段**；两个已分配 Asset 也不例外 |
| 贴图 | 两个已分配 Asset 各存 baseColor/normal/roughness/height/ambientOcclusion，共 10 个实际 zip asset 条目；metallic=null；未存 physicalRepeatLengthMm |
| 纱长目标 | 每路第 1 槽 23 cm/100机针；第 2 槽 relaxed=8 cm/100机针 × draft=3 → effectiveTarget=24 cm/100机针；共 16 槽。第 1 槽第一路显式 directTarget，其他路省略 mode 使用当前兼容解释。 |

**删除前来源**：两个已分配 Asset 具有 PBR，因此 assetMaterial=true，但其纯颜色与直径是第一支 fallback（灰色、0.24），不是 Asset 显式值；PBR 图则来自 Asset。Classic 纯色预览按此灰色绘制，PBR 可使用两套库贴图。

**删除后建议固定值**：颜色 `rgba(190,190,190,1)`，直径 `0.24`，纹理 `null`，只保留一个常开 fallback 项，lengthScaleY=`1`；继续通过现有 resolveFeedYarnPlies/resolveYarnMaterial 解析库材质，8×2 个 Feed 槽全部保留。任务书仅明确倍数=1，其余固定值需在 C1-1 执行文件中明确采用本建议。

| 对照 | 静态预期 |
|---|---|
| 机器 K/T/M 与拓扑 | 范围保留 48×60、Cam 与排针不变，则输入相同。 |
| 颜色 / 色罩 | 原无色罩；灰色 fallback 与建议固定值相同。两个 Asset 的 PBR 仍保留。 |
| 粗细 / 几何 | 两个槽原都 fallback 到 0.24，建议固定值相同；原第一支 scale 已是 1。Gauge、目标和范围不变，几何/求解数值输入应保持一致。 |
| 纱线数量 | 左栏第二支原禁用；8 Feed×2 个真实槽保持，因此不是从双纱变单纱。 |
| Classic/PBR 像素 | 在**相同画布大小、DPR、缩放/平移、翻面、可见纱线、性能模式、贴图资源与渲染器**下，按静态路径应保持渲染输入一致；本轮未做像素测量，不能写“已逐像素相同”。 |
| 页面整体截图 | 左栏删除和布局改动可能改变最终织物容器宽高。`simulationPreviewHost.js:57-62,89-100` 和 `simulationViewport.js:4-13,18-33` 由容器尺寸重新投影，**整页截图或同窗口下画布像素不承诺相同**，即使领域输入不变。 |
| 面料纹理 | 相同所选 Asset/表单下 fallback 与贴图输入相同；几何本来来自独立表单，预计不受本 SOP 的旧色纱/plies 删除影响。新进入时默认选库首项 id=0（fabricTextureWorkbench:47），其灰色 fallback 也相同。 |

固定 fallback 的数据出处必须注明：Value=灰色/0.24/1；Unit=CSS sRGB / MODEL_NEEDLE_PITCH / 无量纲；Source=`constants.js:24,39-46` 与 `yarnMaterial.js:18-25` 的历史兼容值；Measurement/derivation principle=软件显示兼容常量，非物性实测；Confidence=代码取值可确定，但无真实物性校准依据；Applicable state=未提供显式 Asset 字段的预览兼容路径。23、8、3 是包中输入事实；24 是 8×3 的计算值，不能据这些输入推导未知真实纱径。

## 4. 机号与预览范围方案

建议在三角座 / 排针页面顶部、四框排针之前放“机器与预览”区域：机号 G 在前，同一行或紧接一行放“预览针数 / 预览行数”，随后原排针与三角座。这里只定文字位置，不设计 iOS 新样式。

- 机号保留 `machineGauge`，单位 needles/inch（G）；当前默认 32、软件范围 1–120，沿用 `domain/machineGauge.js:1–17` 的有限数校验和现有输入行为；针距 25.4/G mm，不将软件范围称为已验证机台极限。
- 预览范围建议独立字段 `previewNeedleCount/previewCourseCount`，启动默认 48×60，来自现有 `state.js` 初始图尺寸；单位分别为针/行，来源为软件预览窗口配置，非实测/整机针数。UI沿用 `chartEditorToolbar.js:20–27,65–77` 的整数5–500范围。
- 导入合法项目优先使用其 width/height（当前 SOP 是48×60，见 §3），不强制改成48×60；写包仍映射到 width/height。新建目前是30×40且保留机器项目，建议本次仍沿用，除非架构师明确统一启动/新建默认。对旧文件中超出 UI 5–500 但旧校验接受的正整数，保留尺寸还是拒绝/截断需先裁定，不能静默裁剪。
- `simulationCoordinator.js:11,61–62` 的机器执行与缓存键统一改取上述字段；最终织物和 PBR 共用 coordinator，禁止在 PBR 内另算。预览范围变更须沿用现有求解结果失效/重算机制。面料纹理的 T1 单元与此预览窗口相互独立。


## 5. 检查脚本清点（只读建议，未执行测试）

静态检查基准为 `main @ 922ea51`。当前 `package.json` 注册 **51 个 `validate:*` 项，对应 51 个不同检查入口文件**；`scripts/validate.mjs:4–17` 动态枚举这些项，裸 `validate` 是总入口，不能额外计成第 52 项。下表覆盖全部 51 项，避免把未命中搜索的存活保护遗漏。

下表主建议：**整项退役 3 项、改写 31 项、不受影响 17 项**。均须架构师逐项批准，C1-0 未修改任何检查或阈值。若 C1-1 原样批准本表且新验收纳入现有检查文件，`npm run validate` 注册项数为 **51 → 48（51 − 3）**；本轮真实注册数仍为 51。新增独立 validate 项必须另行计数，不能把本方案预测写成已实施事实。建议退役项只有 `validate:repeat-dimensions`、`validate:yarn-sequence-editor`、`validate:left-sidebar-modules`。

“改写”包括迁移旧状态夹具但保留原断言意图；“不受影响”不表示已经运行通过。以下行号指本基准下的 `scripts/<文件>`，范围用于给出同一组断言，夹具/导入行已单独标明；不得机械删除整段混合检查。

| 检查项（validate: 后缀） | scripts/ 文件 | 涉及的断言/入口准确行号 | 主建议及具体验收替代 |
|---|---|---|---|
| `fabric-texture` | `validate-fabric-texture.mjs` | 132；180–185（材质纹理周期断言） | **不受影响**：命中的是面料纹理 repeat / physicalRepeatLengthMm 与局部 pattern 图像变量；不是组织图编辑。保留纹理与物理周期检查。 |
| `fabric-form-locked-lattice` | `validate-fabric-form-locked-lattice.mjs` | 13–19、35–41、47–72 | **不受影响**：无删除项断言；锁定晶格输入、能量/反力与自由度数值保护保留。 |
| `fabric-form-golden-eval` | `validate-fabric-form-golden-eval.mjs` | 11–13（依赖）、18–39（哈希函数） | **不受影响**：无组织图状态依赖；保留 golden 物理结果/字节保护，不能因 UI 删除重写阈值或基线。 |
| `fabric-form-topology-equivalence` | `validate-fabric-form-topology-equivalence.mjs` | 13–38、111–150、163–186 | **不受影响**：repeated Cam 指机器周期；SOP 从 Cam + 排针编译拓扑的断言保留，不把它误删为 Pattern 编辑检查。 |
| `fabric-form-solver-math` | `validate-fabric-form-solver-math.mjs` | 1–15（检查库导入及执行） | **不受影响**：无删除项断言；保留 scripts/lib 数学检查，不计辅助文件为独立 validate 项。 |
| `operation-demo` | `validate-operation-demo.mjs` | 23–36、42–43、56–58 | **不受影响**：机器动作路径选择、Feed 纱线与焦点/DPR 断言保留；不是组织图编辑。 |
| `spandex-process-contract` | `validate-spandex-process-contract.mjs` | 46；62–63（夹具入口）；82–96、123–136 | **改写**：保留 16 槽收敛、23/8×3、原有容差与不可变历史夹具；诊断入口改以机器预览范围、批准的固定 fallback 构造输入，不再从项目 yarnSequence/yarnPalette/yarnPlies 驱动。旧包宽高迁移与导入后结果一致仍验收。 |
| `gauge-authority` | `validate-gauge-authority.mjs` | 26（旧 UI 导入）；58–59、72–98、137–142、163–173 | **改写**：UI 取值断言从 yarnLengthReadout 移到三角座/排针页 Gauge；继续验证同一 machineGauge 权威、32/64/小数范围、保存/打开/撤销、物理换算，删除当前基础纱长读数依赖。 |
| `project-load-lifecycle` | `validate-project-load-lifecycle.mjs` | 101、125、145、221、249、381–383；496–632；655–663、680、706、715–761、773–790 | **改写**：宽高改验预览范围迁移；项目白名单与旧包兼容按批准协议；退去色纱选中/绘制/删色及 repeat/chart 同步断言，改验旧字段被忽略、导入原子性、异步竞态、registry/错误/撤销、新建机器默认值。不能整项退役生命周期保护。 |
| `yarn-material-authority` | `validate-yarn-material-authority.mjs` | 84–108、115–124、165–193、224、228、243 | **改写**：把可编辑 legacy primary / 旧 texture fallback 的期望改为批准的固定默认材质；旧 yarnPlies 与颜色序列变化不影响机器结果，缺字段源标记明确为默认而非实测。保留 Asset 各槽颜色/直径/PBR 权威、缓存失效与包回读；228 的 fitChart 测量改为存活预览适配。 |
| `renderer-material-boundary` | `validate-renderer-material-boundary.mjs` | 85–110；136–143 | **改写**：移除机器颜色序列 mask 的正向依赖（109），改验无组织图 mask、Feed 材质和固定 fallback 决定颜色；保留 Canvas/UV 决策一致、输入不变、拓扑与几何一致断言。 |
| `single-only` | `validate-single-only.mjs` | 18–24、41–50 | **不受影响**：仅禁止已移除双面/旧依赖和临时目录；扫描目标均为保留文件，C1 不触发断言改写。 |
| `code-guide` | `validate-code-guide.mjs` | 9–60（必需键）；207–214、241–268（图层/选择器）；283–403（源码/样式契约） | **改写**：删除花型/图库/色纱/双纱/组织图缩放等必需键与图层选择器断言；保留现有入口键、定义指向有效源码、弹窗可读性；Gauge 键迁移到机器页，增加预览针数/行数键，批准后重生成定位索引。 |
| `intranet` | `validate-intranet-build.mjs` | 10–41 | **不受影响**：本地 FontAwesome 与相对构建资源路径检查保留；与删除项无关。 |
| `single-ui` | `validate-single-face-ui-labels.mjs` | 28–35（文件列表）；90–129、316、333–344 | **改写**：移除 chartEditorToolbar/leftBar/yarnPlyPanel/yarnPicker/chartTools 读取及针法图标、扫描纱线、activeSymbol、blank chart 断言；保留单面机器/最终织物文字规范，验证新预览范围/Gauge 文案与删除项无入口。 |
| `i18n` | `validate-language-switching.mjs` | 61–62、70、99–112 | **改写**：去掉 repeatTools/chartTools/chartEditorToolbar 等必需文件与键；保留语言选择、存储、非撤销状态、保留功能翻译完整性，增加机器页预览针数/行数翻译。 |
| `repeat-dimensions` | `validate-repeat-dimension-sync.mjs` | 22–65、94–152 | **整项退役**：只验证 repeat 工具、repeat 尺寸与 chart 联动，所属功能删除。预览范围的 5～500 限制及旧项目尺寸迁移改由 workspace-mode/project-load-lifecycle 等保留检查覆盖，不能通过保留隐藏组织图满足旧测试。 |
| `two-ply-yarn` | `validate-two-ply-yarn.mjs` | 19–81、98–147、159–309；469–557；589–608、642–652、679–779 | **改写**：不整项退役：退去双纱面板、长度控件、可编辑 yarnPlies 保存/撤销和旧两根绘制期望；改验每 Feed 的库材质/多槽渲染、无分配固定默认、lengthScaleY=1、无隐式第二根。保留仍服务 PBR 的纹理/UV/Canvas 保护；数值变化必须按输入变化解释。 |
| `sim-wheel-performance` | `validate-simulation-wheel-performance.mjs` | 21–56 | **不受影响**：最终织物滚轮防抖、CSS transform 与坐标原点保留。 |
| `no-yarn-length-simulation` | `validate-no-yarn-length-simulation.mjs` | 8–15（删文件读取）；34–58；76–98 | **改写**：把“双纱长度滑块/导览/旧 yarnPlies 持久化必须存在”改为“UI 无双纱参数、机器固定倍数 1”；继续禁止已经删除的旧纱长模拟路径与脚本，保留当前目标纱长求解链。 |
| `row-length-loop-model` | `validate-row-length-loop-model.mjs` | 288；293–298 | **改写**：去掉 yarnPlies[0].lengthScaleY 作为运行时可变来源的源码断言，改验固定倍数 1 和唯一 coordinator；其余行长积分、连续性、物理/软件验证边界保留，不改容差。 |
| `yarn-length-gauge` | `validate-yarn-length-gauge.mjs` | 386–387、425–448 | **改写**：Gauge UI/翻译断言改指机器页，删除基础当前纱长读数键；保留 Gauge 换算、统一机针数、几何窗口与 Feed 诊断数值断言。 |
| `yarn-length-solver` | `validate-yarn-length-solver.mjs` | 77（machineGauge 夹具） | **不受影响**：只命中保留的 Gauge，直接算法夹具的 Pattern/Bimp 是模拟输入数据结构，不是花型 UI。保留全部求解器数值断言/容差。 |
| `yarn-length-result-integration` | `validate-yarn-length-result-integration.mjs` | 88–91（旧状态夹具）；121、136、200–202 | **改写**：夹具改用预览范围；把“chart 不变”改验 Cam/排针/库事实与预览范围不被求解改写；保留结果应用、项目不保存运行时结果与有效性保护。 |
| `yarn-length-failure-integration` | `validate-yarn-length-failure-integration.mjs` | 51–54（旧状态夹具）；147–149 | **改写**：改用预览范围、固定 fallback；chart 不变断言替换为机器事实不变，继续验证失败诊断、不可达目标与结果不持久化。 |
| `yarn-length-input-integration` | `validate-yarn-length-input-integration.mjs` | 43–45（旧状态夹具）；191–193、347–351 | **改写**：chart 尺寸/像素期望改为预览范围/机器事实不变；保留目标输入模式、原子编辑、旧 SOP 30×40/32G 与牵伸推导检查。 |
| `yarn-length-batch-integration` | `validate-yarn-length-batch-integration.mjs` | 30–32（旧状态夹具）；80–82、172–174 | **改写**：批量改纱长不变字段列表换成预览范围、Cam tracks、排针、Gauge、库；去除 chart/yarnPlies/yarnSequence 身份要求，其余批量原子性与旧结果失效检查保留。 |
| `yarn-length-structure-integration` | `validate-yarn-length-structure-integration.mjs` | 37–38（受影响夹具，结构 revision 断言本意不变） | **改写**：初始化改用机器预览范围与固定默认；保留 Feed 槽结构 revision、选中目标/失效目标及结果提交保护，不因夹具迁移放宽断言。 |
| `yarn-length-parameters` | `validate-yarn-length-parameters.mjs` | 17–67、90–112、187–225 | **改写**：把双纱可编辑长度、0.90～1.10 clamp、持久化/撤销期望改成机器倍数固定 1、导入旧倍数不参与计算；Gauge UI 改指机器页。保留参数来源边界，不再验证删掉的控件。 |
| `yarn-sequence-editor` | `validate-yarn-sequence-editor.mjs` | 57–205、215–323、368–409 | **整项退役**：色纱编辑/行涂色/尺寸同步/颜色迁移整套被删除。旧色纱数据忽略及机器预览不受旧数据影响的兼容检查迁入保留的项目/材质检查。 |
| `central-stitch-toolbar` | `validate-central-stitch-toolbar.mjs` | 21–80、82–83、97–138；85–95（保留样式） | **改写**：去掉针法图标、画笔、chart 工具栏、尺寸/compact grid 等旧正向断言，改验相关入口与快捷键不存在、机器页预览范围可设置；保留全局背景/强调色断言，故不建议整项退役。 |
| `needle-arrangement` | `validate-needle-arrangement.mjs` | 42–47；179；191–203；253–256 | **改写**：新建不再要求 repeats/editingRepeat/showDesignComparison；coordinator 不再要求设计原稿 scope/两条路径，尺寸来自预览范围；改验最终织物唯一机器入口、比较开关不存在，排针解析/领域纯函数保护保留。 |
| `single-jersey-machine` | `validate-single-jersey-machine.mjs` | 全文件（纯 Machine Domain 测例） | **不受影响**：不命中被删状态；K/T/M、Feed×Needle Type 与排针纯计算检查完整保留。 |
| `single-jersey-simulation-input` | `validate-single-jersey-simulation-input.mjs` | 105–156 | **不受影响**：repeats[0]/Repeat 仅在禁止依赖列表（108–124）；独立 Bimp adapter、唯一执行入口及不在调度/渲染复制 Domain 的断言继续成立。 |
| `single-jersey-cam-editor` | `validate-single-jersey-cam-editor.mjs` | 7（删工具栏读取）；151–153；496–498；738–742 | **改写**：去除旧花型工具栏读取；把色纱/双纱状态不变断言换成机器预览范围/库事实边界；执行输入尺寸断言改读预览字段。Cam 控件、Feed targets、K/T/M 及不写 Pattern 的领域边界保留。 |
| `single-jersey-execution-integration` | `validate-single-jersey-execution-integration.mjs` | 399–413、431–432、507–528；709–719 | **改写**：双 simulation 调用/Pattern scope/前后 Canvas 改为单机器执行；preview 范围来源更新；保留查看纱线、结构线、无重算、机器错误清屏/释放及唯一域适配链保护；机器缺失时不得暗退回组织图预览。 |
| `workspace-mode` | `validate-workspace-mode.mjs` | 85–102、128–140；157–170、186–219、235–251 | **改写**：改验 Classic 只有 machine/yarns 两页、默认 machine；移除图库装载、pattern workspace/canvas/左栏正向断言，保留切换不改机器事实/库/结果与新建/导入落点。 |
| `yarn-library` | `validate-yarn-library.mjs` | 99、115–117、212、233、248–255、278–282、337–340 | **改写**：移除 chart/yarnPlies 引用稳定性与用 yarnPalette 制造撤销的夹具，改用保留机器字段/预览范围；保留 yarns 页、Asset CRUD/PBR/包保存和旧项目不覆盖缺省库的明确兼容约定。文件名 pattern.knitscape 是否改名另由架构师裁定，不推导为必须删。 |
| `pbr-persistence` | `validate-pbr-persistence.mjs` | 86–89（历史项目形状夹具）；124–139、180–200、228–260 | **不受影响**：旧 repeats/yarnPalette/yarnSequence/yarnPlies 是旧包兼容夹具，继续可读取；断言关注二进制 PBR、懒读/一致性、v3 能力与坏包拒绝，均保留。若最终格式方案增加字段，只补兼容覆盖，不据此抬高格式版本。 |
| `path-uv-yarn-texture` | `validate-path-uv-yarn-texture.mjs` | 265–276（纯几何夹具）；346–376 | **不受影响**：Pattern 是底层图结构；primaryLengthScaleY=1 与 Gauge/物理 repeat UV 已符合固定倍数意图，保留数值检查。 |
| `feed-yarn-pbr-renderer` | `validate-feed-yarn-pbr-renderer.mjs` | 508–535（场景构造/触发）；538–546（stale-task 断言） | **改写**：把 chart 改动触发改成预览针数/行数变更，legacyPattern/newPattern 场景改为旧包/新建机器状态；保留 Feed 材质、异步贴图取消、缓存复用、旧任务不得覆盖新预览。 |
| `multi-yarn-renderer` | `validate-multi-yarn-renderer.mjs` | 407–422；474 | **改写**：去掉 patternPreview/legacy 双纱正向场景，改验仅机器 Feed 多槽、固定默认且无额外第二根；无有效目标的 DESIGN_PREVIEW 状态若仍表示“未求解机器预览”应继续保留，不能按名字误删。 |
| `event-driven-render` | `validate-event-driven-render.mjs` | 34–40 | **改写**：把 chart/yarnPalette 测试事件名换成预览范围/机器状态；仍验证合并一帧、非同步渲染与后续语言事件，避免保留已删除状态作为测试契约。 |
| `texture-cache-lifecycle` | `validate-texture-cache-lifecycle.mjs` | 9–24、88–115、152–200、222–245 | **不受影响**：局部 createPattern/重复纹理采样不是花型编辑；保留图像/GPU 缓存、PBR/扫描资产兼容与释放断言。 |
| `yarn-simulation-characterization` | `validate-yarn-simulation-characterization.mjs` | 234、252–255；273–277、313–317；331–347 | **改写**：设计原稿/双纱参数驱动基线改为机器快照、固定倍数/无分配默认的基线；保留目标纱长、失败回退到同一机器基础几何、缓存语义与路径数值，旧自定义倍数引起变化必须显式说明而非重录吞差异。 |
| `yarn-simulation-modules` | `validate-yarn-simulation-modules.mjs` | 7–28、31–53 | **不受影响**：计算、路径、绘图和材质分层责任仍保留；rowYarnPly 是通用材质解析入口，不能仅因名字把模块边界测试删除。 |
| `left-sidebar-modules` | `validate-left-sidebar-modules.mjs` | 7–23、26–55 | **整项退役**：左栏和其三个专属模块取消；Gauge 检查由 gauge-authority/yarn-length-gauge 承接，纹理性能入口若迁移由保留 PBR 检查承接，不能为过测试留下空左栏。 |
| `shared-yarn-computation` | `validate-shared-yarn-computation.mjs` | 65–67（旧输入）；106、144–156 | **改写**：去掉 scope=pattern 双纱/颜色 mask/legacy 精确数值期望，改验机器场景固定默认、Feed 来源和旧组织图字段不参与；保留不可变共享快照、统一槽/路径/有效结果与材质变更复用几何。 |
| `pbr-preview-lifecycle` | `validate-pbr-preview-lifecycle.mjs` | 157–169（固定渲染夹具）；181–206、255–293、301–366 | **不受影响**：activeYarnPlies/palette 是渲染快照形状、hasYarnSequenceMask=false，不读取 GLOBAL_STATE 旧编辑项；生命周期、UV 缓存、GPU 释放/失败/回退断言保留。 |
| `classic-preview` | `validate-classic-preview.mjs` | 252–278（旧包/输入夹具）；360–389（pattern/legacy 场景）；433 | **改写**：把独立 pattern/双纱/行色 mask 场景改为机器 Feed/固定默认；旧包夹具仍验可打开且旧数据忽略；保留 Classic/PBR 共用路径、原始路径一致、独立绘制和释放保护。 |
| `preview-mode-isolation` | `validate-preview-mode-isolation.mjs` | 74、128–134、160–178、203–205、264–289；301–306（旧夹具） | **改写**：默认 workspace 改 machine；去掉 Pattern 对照/旧色纱事件，改验机器页/纱线库与 Classic/PBR 切换共享机器快照，缺机器清空/提示且不回退到 Pattern；保留无重算/项目代际/调度合并和缩放投影检查。 |

#### 5.1 非独立 validate 项的辅助文件

扩展检索命中以下 **21 个非 validate 入口的 .mjs 与 1 个历史 JSON**。它们不增加注册项数，也不是建议退役 3 项的一部分。没有发现它们直接读取本次删除的全局编辑状态；命中主要来自物理纹理周期、晶胞复制与数值 compare。同名概念必须保留原语义。

| scripts/ 文件 | 命中/相关断言行号 | 建议 |
|---|---|---|
| `bake-fabric-texture.mjs` | 12–13、26、37、53 | **不受影响**：CLI 的纹理重复与物理纹理长度；不是组织图导出，保留。 |
| `compare-fabric-form-literature.mjs` | 65、186–189 | **不受影响**：文献数据对比/自检；不是“对比设计原稿”，保留。 |
| `golden-fabric-form-solve.mjs` | 9、18 | **不受影响**：golden 输出对比模式，保留。 |
| `run-fabric-form-plain-jersey.mjs` | 74–75、185–188 | **不受影响**：求解重复运行可复现断言，保留。 |
| `run-t1-slope-diagnostics.mjs` | 40、87、110 | **不受影响**：文献/离散尺度诊断对比模式，保留。 |
| `run-fabric-form-a14-closeout.mjs` | 206、255–256、317 | **不受影响**：接触积分/形态变化量对比与关闭检查，保留。 |
| `lib/fabric-texture-fuzz-checks.mjs` | 30、135、156、181、253 | **不受影响**：物理纹理周期、平移/毛羽贴图比较，保留。 |
| `lib/fabric-texture-material-input.mjs` | 8–9 | **不受影响**：离线材质输入 physicalRepeatLengthMm；没有 GLOBAL_STATE 色纱来源，保留。 |
| `lib/fabric-texture-job-checks.mjs` | 8、60、67 | **不受影响**：纹理任务输出与直接计算比较，保留。 |
| `lib/fabric-texture-workbench-trial.mjs` | 38、73 | **不受影响**：面料贴图平铺参数 repeat，保留。 |
| `lib/fabric-texture-tangent-passage-checks.mjs` | 79、142、206、222、248 | **不受影响**：纹理位移/AO/历史 PNG 结果比较，保留。 |
| `lib/fabricFormAcceptanceChecks.mjs` | 74–98 | **不受影响**：周期晶胞复制、能量/梯度/长度等价检查，保留。 |
| `lib/fabricFormDofLayoutChecks.mjs` | 63 | **不受影响**：Compare 仅指 IEEE-754 自由度字节比较，保留。 |
| `lib/fabricFormInitialChecks.mjs` | 110–112 | **不受影响**：周期晶胞复制后的穿越关系断言，保留。 |
| `fixtures/independent-auditor.mjs` | 48、52、65–66 | **不受影响**：跨结构周期边界的长度贡献审计，repeat 不是编辑 Repeat，保留。 |
| `lib/fabricFormPeriodicContactChecks.mjs` | 107–114、282–284 | **不受影响**：复制晶胞的接触力/诊断一致性，保留。 |
| `lib/fabricFormR3aSelfCheck.mjs` | 7、18、25、28 | **不受影响**：研究数据等价自检，保留。 |
| `lib/fabricFormR3aStudy.mjs` | 47、334 | **不受影响**：研究数据等价比较，保留。 |
| `lib/fabricFormR3bStudy.mjs` | 105、136、182 | **不受影响**：不重复已有求解成果的恢复检查，保留。 |
| `lib/fabricFormReport.mjs` | 5 | **不受影响**：repeat 仅出现在不重新运行检查的注释，保留。 |
| `lib/fabricFormTopologyChecks.mjs` | 137–151、162–166 | **不受影响**：周期拓扑复制及向量/长度断言，保留。 |
| `fixtures/spandex-length-semantics-results.json` | 7、28、75–76、123–125、153 | **不受影响**：历史审计状态/路径/哈希快照，含旧组织图文件名；这是数据，不是检查入口。原样保留，不修改历史来源。 |

另 `scripts/generate-code-guide-lines.mjs` 是生成工具，不是检查注册项；C1-1 删除导览定义后需按现有流程更新生成索引。它不在以上关键字命中 22 文件中，不能误算为第 52 个 validate。

#### 5.2 计数与机器核对依据

1. 用字段/模块精确搜索检查入口，命中 **39 文件**；扩大到 `Pattern/repeat/compare` 等泛词后命中 **44 个 validate 文件**，另有 **7 个未命中**。44 不是受影响数量，因为包含底层 Pattern、物理 repeat 和禁止依赖名单。完整 51 项表经人工分类，需处理 **34 项 = 3 退役 + 31 改写**，**17 项不受影响**。不能把任务书的“约 41”当作验收目标凑数。
2. `validation-inventory.json` 保存本表 51 个精确注册名与主建议，位于本任务归档目录。只读脚本比较其 name 集合与 `package.json` 的 `validate:*` 集合，输出为 `Registered=51, UniqueFiles=51, ReportRows=51, NameDifference=0, Retire=3, Rewrite=31, Unaffected=17, ProposedAfter=48`。
3. 搜索命中使用以下命令复核；它们只做文本搜索，不执行 validate 或 build：

```powershell
$precise = 'chart|repeats|yarnPalette|yarnSequence|editingRepeat|activeYarn|editingPalette|showLibrary|workspaceMode|activeSymbol|symbolMap|yarnPlies|lengthScaleY|punchcard|kniterate|Silver|machineGauge|showDesign|design.original|designOriginal|leftBar|yarnPlyPanel|yarnPicker'
$broad = 'chart|repeat|pattern|yarnPalette|yarnSequence|activeYarn|editingPalette|showLibrary|workspaceMode|activeSymbol|symbolMap|yarnPlies|lengthScaleY|punchcard|kniterate|silver.?knit|machineGauge|showDesign|compare'
@(rg -l -g 'validate-*.mjs' $precise scripts).Count
@(rg -l -i -g 'validate-*.mjs' $broad scripts).Count
@(rg -l -i -g '*.mjs' -g '!validate-*.mjs' $broad scripts).Count
@(rg -l -i -g '*.json' $broad scripts).Count
# 输出依次 39、44、21、1
```

4. 计数复核用 PowerShell 解析 JSON 并按脚本注册前缀统计，没有执行项目代码。`validation-inventory-counts.json` 保存实际核对值。C1-1 的新入口缺失检查、旧包兼容、固定 fallback、预览范围/Gauge 迁移须放入上述保留检查或另经批准增加注册项，不能只删除会失败的检查。

## 6. 撤销与快捷键

现状：`constants.js:15–20` 的 SNAPSHOT_FIELDS **只有 yarnPalette、yarnSequence、yarnPlies、repeats**。`state.js:134–158` 仅这些字段在距上次快照超过1000ms时触发快照，每个快照保存全部四项；`undo()`(171–183)直接恢复旧值并通知订阅器，不经过 `prepareAction`。因此当前机器三角、排针、库纱线、机号不进入此历史。C1 删除四个可编辑域后，不能声称“保留按钮就已保留可用撤销”。

建议保留 `snapshots/lastSnapshot`、Undo 按钮与 Ctrl+Z，但由架构师明确新撤销范围（机器、排针、库、机号、预览尺寸是否包含）、事务边界与资产生命周期。若将 Cam/库加入快照，还必须解决恢复时 `feedYarnStructureRevision` 的原子递增和资源引用恢复；当前 `undo` 绕过 prepareAction 不能原样套用。旧四域快照不应向新历史迁移，项目替换/新建应继续清空历史；不把这份建议当成本轮实现授权。

| 输入 | 当前实现 | 删除后的建议 |
|---|---|---|
| Ctrl+Z | keypressEvents 6 → undo | 保留；作用范围由上述撤销裁定决定。 |
| Ctrl+S | 7 → 打开导出 | 保留，导出面板仅项目包。 |
| Ctrl+A | 5，仅 console.log 却 preventDefault | 删除此无业务效果的旧占位绑定，恢复浏览器/输入框默认行为。 |
| b | 11–19/toolData → activeTool=brush | 删除。 |
| g | 22 → grid | 删除。 |
| 0–9 | 38–40、54 → activeSymbol | 删除（含现有 0→-1 路径），输入预览尺寸不应再触发旧针法。 |
| Esc | 25–32 | 保留关闭 Settings/Download；删 showLibrary/editingRepeat/showRepeatLibrary 更新。源码导览自身 Esc 仍保留。 |
| d | 33–36 → debug | 保留；调试页移除失效旧域展示。 |
| keydown/keyup heldKeys | 56–64 | 若保留调试按键展示则保留，已无组织图交互依赖。 |
| 模拟/PBR 滚轮与触控 | simulationPointer/TouchInteraction | 保留，包括 reverseScroll、平移缩放与清理。 |
| Alt+Shift+L | runSimulation 35–41、174–181 开发结构线按钮 | 保留；仅按钮获得焦点且 DEV/machinePreview 有效时触发，不是花型快捷键。 |

原全局 keydown 没有统一输入框/弹窗守卫（keypressEvents:43–55 的守卫已注释）；多个保留页面自己 stopPropagation。新预览范围输入需沿用机器表单的事件边界，不能借本次删除把机器快捷键或原生数字输入误拦截。没有现成 redo，C1 不自行新增 redo。

## 7. 风险与待架构师裁定（9 项）

以下是待裁定事项，不是执行授权。若清理影响保留功能，按任务书 §4.1 记录而不停止清点；本轮未为验证依赖修改代码。

1. **撤销的实际作用域**：当前仅四个旧领域快照，删除后不能留下永久无效的撤销按钮。需决定 Cam/排针/Library/Gauge/预览范围中的哪些支持撤销，以及如何经 prepareAction 保持 revision/generation 与资产注册表安全；不得直接把全部状态塞入 SNAPSHOT_FIELDS。
2. **旧包兼容壳与忽略旧组织**：请批准 §2 的宽高映射与全 K / 单色 / 固定 plies 导出兼容壳，确认忽略意味着不保留历史设计供旧版恢复；若要求原样往返旧设计，则需独立只读归档策略，不能自建运行时旧版路径。
3. **无机器数据的旧 Pattern-only JSON 与新建语义**：现状导入纯花型保留当前机器/库，新建也不清空它们；需明确删除花型后这类文件给提示、只更新范围还是保留现有部分导入行为，以及新建默认30×40是否改为48×60。未批准前不改这些行为。
4. **旧范围超出5–500**：当前导入只要求正整数，UI限制5–500；如何对旧文件超范围尺寸兼容、报错或提供迁移提示需裁定，不能静默截断并称像素一致。
5. **固定备用材质与非SOP项目变化**：建议沿用软件主纱默认灰色、直径0.24（模型单位）、lengthScaleY=1、enabled=true、texture=null；旧自定义颜色/直径/scale、行配色、Legacy纹理和第二支显示状态将不再作为输入。备用值也用于已经分配但缺 color/diameter 的 Asset，面料纹理和库预览同样要使用公共 fallback；左栏取消还会改变容器投影，见 §3。需明确接受哪些变化、是否需要一次性迁移到资产字段；不能把默认值说成实测，也不能自动将旧直径写成毫米物性。
6. **共享双纱/序列工具的边界**：PBR仍使用 texturePerformanceControls，机器 renderer仍使用 ply、Bimp和序列规范化结构；请批准仅移除编辑/旧权威入口，保留或迁出共用函数。专用文件退役前以全库引用闭包确认，不能按文件名删除。
7. **检查退役与改写批准**：§5 每个建议都需 C1-1 逐项确认；不得降低保留功能断言或为了过关删除历史保护。后续M1会新增独立检查，因此本文51项为C1-0快照，C1-1实际项数必须按届时main重新计算。
8. **导出/文档与界面迁移范围**：组织图TXT/打孔卡、色纱、对比原稿是任务书列出的待用户反对建议；未使用的SVG/PNG/BMP入口与examples资产是否一并退役，以及旧操作文档/代码导览如何同步，需列入C1-1批准表。此前T6a审查中的“下一批迁移花型编辑页”是历史决定，删除方案获批后应更新相应路线；本轮不自行改T6a审查原文或实施iOS改版。

9. **未配置机器时的 PBR**：当前 `simulationPreviewHost.js:114` 会从 machine 回退到 pattern（机器配置错误时不回退）。删除 pattern 后需明确显示未配置空状态还是另给示例；建议只显示明确空状态，不生成一套隐含默认组织。此为保留页可见行为变化，不能默认为已经批准。

## 8. 本轮验收与范围

附件行数和SHA-256匹配，仓库任务书副本逐字节一致；源码与项目包只读，方案和检查表均为静态审阅。未运行 validate/build，未运行浏览器像素对照，不沿用T6a历史51/51作为本步测试结果。提交仅包含 C1_PATTERN_REMOVAL_TASK、本文、NEXT_TASK 的一行立项记录；未开始 C1-1。

归档：`C:/Users/liuchen/Documents/KnitScape/archives/c1-pattern-removal-2026-11-29/C1-0/`，包含原附件、校验记录、分项清点、报告副本及提交信息。用户明确本步推送后继续新 M1-1；C1实际删除仍等待单独执行文件。

## 9. C1-1 执行记录

本节以删除前基准提交 `c1311015dcf1475fa0cc8538b30c2fd0ddbe1301` 与本轮最终工作区差异为依据。基准 test 提交先完成53项全过并推送main，之后才删除业务功能。以下仅记录本轮实施和实际已取得的证据；此前§5仍是C1-0清点快照，不改写其历史计数。

### 9.1 实施范围与31/33项说明

Classic 2D保留三角座/排针与纱线库，启动、导入、新建落在machine。新增previewNeedleCount/previewCourseCount，默认48×60；机器执行/缓存/最终织物/PBR共用唯一coordinator与领域适配入口。Gauge迁至机器页；旧尺寸正整数原值导入，编辑时沿原工具栏行为限制5～500并取整。新建使用模态确认，确认后一次replaceProject dispatch清空三角和排针、复位Gauge为32与预览范围为48×60，库及资源保留。旧Pattern-only JSON提示并拒绝、状态不变；旧机器项目忽略组织/色纱/双纱外观，导出仍构造批准的全K/单色/默认plies兼容壳，version2/3能力分流不变。PBR未配置机器显示空态，不回退组织图。

**C1-0批准改写31项，补充裁定明确增加2项，当前实际改写33项，即31 + sim-wheel-performance + path-uv-yarn-texture。** C1-0将后两项误列为“不受影响”：sim-wheel第46–55行仍指向已删除原稿预览的id/选择器；path-uv第452–480行读取已删除的yarnPlyPanel并检查旧左栏控件/翻译。2026-11-29检查迁移补充裁定第1、2条已明确批准迁移，均继续保留为检查，没有新增退役。本轮全量完成后，补充裁定第3条没有额外迁移项，最终改写总数为33。

退役仍严格只有3项；注册计数为**52 → 53（新增SOP基准）→ 50（减3）**。当前33项改写中，包括少量只增加固定机器备用场景、继续保留原参数化底层测试的文件，不能为凑删除行数删掉存活保护。实际参数化`Bimp`、`Pattern`图结构、ply/sequence、`scope="pattern"`纯函数用例不等于应用仍有花型页或第二条运行时机器路径。

### 9.2 检查脚本逐项记录（33项）

| 检查（validate:后缀） | 脚本 | 删除或迁移的旧断言 | 替代及保留保护 |
|---|---|---|---|
| `spandex-process-contract` | `scripts/validate-spandex-process-contract.mjs` | 项目行色/双纱直接作为机器材质输入 | 尺寸取包宽高，固定材质/全0序列；16槽、23/8×3、精确历史M1/M3和容差原样保留。 |
| `gauge-authority` | `scripts/validate-gauge-authority.mjs` | yarnLengthReadout UI读取 | 改machinePreviewSettings；Gauge全范围、小数、非法值原子拒绝、保存打开、转换、求解、UV和针距原样保留。 |
| `project-load-lifecycle` | `scripts/validate-project-load-lifecycle.mjs` | 图库请求入口、色纱编辑/缩放/删色与撤销全段；fitChart错误注入 | 请求竞态用真实文件入口保留；改预览范围，提交后错误改StateMonitor订阅器注入，资源转移/错误原样传播不变；新增旧外观忽略、固定兼容壳深副本、纯花型零写入拒绝、新建一次dispatch/库资源保留。原机器能力与所有纱长坏输入拒绝保留。 |
| `yarn-material-authority` | `scripts/validate-yarn-material-authority.mjs` | runtime chart/sequence/plies夹具、持久化旧ply元数据断言、fitChart调用计数 | 改预览范围/Library事实；不再调用chart测量，核对新范围；补固定默认和资产缺字段；所有显式纯材质参数、直径/槽几何、缓存、source/unit和包回读保持。 |
| `renderer-material-boundary` | `scripts/validate-renderer-material-boundary.mjs` | 无存活断言删除 | 扩展fixed参数场景，固定备用单根、无mask；原48场景Canvas/UV/输入不可变/同直径几何哈希全保留，总49场景。 |
| `code-guide` | `scripts/validate-code-guide.mjs` | 已删除花型、图库、左栏、撤销和对照图层required-key/selector断言 | 检查20个现存/新增key；通用导览、剪贴板、焦点、样式、弹窗可读性、真实源码路径/定位索引保留。已定向验证通过。 |
| `single-ui` | `scripts/validate-single-face-ui-labels.mjs` | 已退役Pattern/左栏/扫描面板/Path2D图标/Purl UI契约 | 存活单面机器命名、品牌、FontAwesome排除、KTM SVG路径/文本、平移缩放、无旋转、字体保护保留。已定向验证通过。 |
| `i18n` | `scripts/validate-language-switching.mjs` | 旧编辑翻译/undo要求；任务栏语言入口 | 设置首行语言与新增机器/确认/空态键，四语同键完整性；语言存储和业务状态不变保留。已定向验证通过。 |
| `two-ply-yarn` | `scripts/validate-two-ply-yarn.mjs` | 旧state/快照/导入外观权威、左栏双纱控件/扫描选项、纹理尺寸UI预设 | 改固定runtime材质与兼容输出深副本、旧外观忽略、无隐式第二根；原纹理/UV/Canvas、normalize和显式多ply纯绘图保护完整保留。 |
| `no-yarn-length-simulation` | `scripts/validate-no-yarn-length-simulation.mjs` | 双纱滑块/旧导览/旧ply保存和导入要求 | 检查固定机器材质、默认兼容输出且无编辑入口；原已退役纱长模拟路径/脚本禁用全部保留。 |
| `row-length-loop-model` | `scripts/validate-row-length-loop-model.mjs` | 无纯数值断言删除 | 新增coordinator固定备用且不读state.yarnPlies；原参数化路径、行长积分、连续性和误差阈值保留。 |
| `yarn-length-gauge` | `scripts/validate-yarn-length-gauge.mjs` | 旧当前读数全局/发布/UI；全K Repeat夹具构造器 | Gauge迁机器页；4/8针全K机器周期编译同一8×1窗口，保留原窗口分母/积分相等断言及全部物理换算数值。 |
| `yarn-length-result-integration` | `scripts/validate-yarn-length-result-integration.mjs` | chart/sequence运行时夹具与旧chart像素不变 | 改预览范围和排针不被求解改写；结果应用、错误恢复、唯一机器执行、运行时结果不入包保护保留。 |
| `yarn-length-failure-integration` | `scripts/validate-yarn-length-failure-integration.mjs` | chart/sequence夹具与chart不变 | 改预览范围与显式编辑后的排针不变；A–G失败、不可达、同机基础路径回退、诊断、恢复和结果不持久化全部保留。 |
| `yarn-length-input-integration` | `scripts/validate-yarn-length-input-integration.mjs` | chart/sequence夹具与旧宽高引用 | 改范围/排针事实；模式输入、原子性、SOP30×40/32G及牵伸推导完整保留。 |
| `yarn-length-batch-integration` | `scripts/validate-yarn-length-batch-integration.mjs` | chart/plies/sequence身份列表 | 改范围、排针、Gauge、Library与Cam tracks事实；原整批预检、一次提交、无局部修改、结果失效保护保留。 |
| `yarn-length-structure-integration` | `scripts/validate-yarn-length-structure-integration.mjs` | chart/sequence初始化 | 仅改预览字段；Feed槽结构revision、陈旧目标拒绝与结果提交保护不变。 |
| `yarn-length-parameters` | `scripts/validate-yarn-length-parameters.mjs` | 旧长度UI/导览/undo/可编辑旧包ply要求 | 固定倍数1、旧倍数忽略、兼容输出默认；纯normalizeYarnPly 0.9/1.1边界原样保留。 |
| `central-stitch-toolbar` | `scripts/validate-central-stitch-toolbar.mjs` | 旧画笔/图案宽高/compact4图标契约 | 保留KTM原hash和全部背景/强调色tokens；补无旧入口/快捷键、机器范围和居中dialog。已定向验证通过。 |
| `needle-arrangement` | `scripts/validate-needle-arrangement.mjs` | repeats初值/对照scope/前预览/比较开关及对应样式翻译 | 单机器scope/唯一适配入口/预览范围、翻面一处；排针纯解析、错误范围与禁止复制域逻辑保护保留。 |
| `single-jersey-cam-editor` | `scripts/validate-single-jersey-cam-editor.mjs` | 旧花型工具栏读取及其图标所有权、旧色纱/ply身份 | 改范围不变、现存资产事实不变与新执行尺寸来源；原Cam K/T/M图标、控件、Feed targets/输入规则/领域边界保留。 |
| `single-jersey-execution-integration` | `scripts/validate-single-jersey-execution-integration.mjs` | Pattern前预览、对应renderer及双scope次数 | 单机器scope/新尺寸与无Pattern回退；像素、错误清屏恢复、查看纱线、结构线快捷键、无重算/释放保留。已定向验证通过。 |
| `workspace-mode` | `scripts/validate-workspace-mode.mjs` | Pattern/图库/左栏显隐、旧图库成功加载 | 只machine/yarns，切页所有保留事实/结果内容和身份不变，核心DOM独立且唯一；旧纯花型拒绝、导入/新建落machine、501原值和48×60默认。 |
| `yarn-library` | `scripts/validate-yarn-library.mjs` | chart/ply身份及通过palette制造撤销历史 | 改预览范围事实；纯花型拒绝但库身份不变；原100资产CRUD、N槽引用、PBR二进制/懒读取/并发导入/包回读与释放全部保留。 |
| `feed-yarn-pbr-renderer` | `scripts/validate-feed-yarn-pbr-renderer.mjs` | runner尾段chart夹具、纯花型加载作任务取消事件 | 改预览字段和机器项目重导入；原读取/解码/上传次数、异步陈旧任务、缓存和资源释放保留。已定向验证通过。 |
| `multi-yarn-renderer` | `scripts/validate-multi-yarn-renderer.mjs` | 无共享纯函数断言删除 | 增固定备用机器、单根、未求解DESIGN_PREVIEW和路径绘制；所有原显式材质/多槽/过滤/无重算/UV缓存测试保留。 |
| `event-driven-render` | `scripts/validate-event-driven-render.mjs` | chart/palette事件名 | 改预览针/行事件；首帧一次、突发合帧、异步非立即和后续语言排帧完全保留。 |
| `yarn-simulation-characterization` | `scripts/validate-yarn-simulation-characterization.mjs` | 四个已退役编辑图标混入的Path2D计数；“设计原稿”描述 | 显式扣4图标，保留191纱线路径与全部精确标量/缓存/连续性/失败回退；增固定机器备用与原默认路径/求解结果严格相等。 |
| `shared-yarn-computation` | `scripts/validate-shared-yarn-computation.mjs` | 无共享纯函数断言删除 | 增固定机器备用单根/无mask/倍数1；原只读Map、Bimp图结构、各槽身份/路径/结果、显式纯参数数值保持。 |
| `classic-preview` | `scripts/validate-classic-preview.mjs` | 无共享纯函数断言删除 | 增固定机器备用单根/无mask，与旧SOLID绘图oracle精确对照；原独立绘制、路径hash、PBR零资源工作、释放和输入不变保护保留。 |
| `preview-mode-isolation` | `scripts/validate-preview-mode-isolation.mjs` | Pattern快照/基础读数/比较按钮/旧全局色纱双纱入口 | 新空态null+empty；预览针数6→7→6替代编辑撤回，精确复用同snapshot/solver结果；GPU生命周期、DPR/viewport/缓存/错误/动态帧保留。已定向验证通过。 |
| `path-uv-yarn-texture` | `scripts/validate-path-uv-yarn-texture.mjs` | 补充裁定第2条：旧452–480行左栏pbrMap-*和其翻译 | 改纱线库PBR入口/清除/元数据及存活翻译；静态assert调用73→73，前451行71个调用点及全部UV/数值/渲染内容不变；旧UI段2→2。完整分区与循环项区别见下文及path-uv-assertion-audit.md。 |
| `sim-wheel-performance` | `scripts/validate-simulation-wheel-performance.mjs` | 补充裁定第1条：旧46–50行要求原稿id=sim-transform-group，旧51–55行要求#sim-transform-group选择器 | 当前46–54行限定同一机器wrapper的id=sim-after-transform-group、class含sim-transform-group，并要求其中有back/mid/front-arranged三层canvas；55–59行限定同一.sim-transform-group规则含transform-origin:0 0。其余滚轮断言不变。 |

两项补充迁移的逐段证据：

- `sim-wheel-performance`：原第46–50行的全文件id匹配，现迁为当前第46–54行对同一机器预览wrapper及其三层canvas的归属检查；原第51–55行的旧id选择器匹配，现迁为第55–59行对`.sim-transform-group`同一CSS规则中`transform-origin: 0 0`的检查，不能由文件其他位置的origin声明充数。`styles.css`中仅删除已无对应元素的`#sim-transform-group`选择器，存活class规则仍在当前第306行。原第21–45行“不立即重绘、防抖、CSS预览变换、提交缩放、阻止页面滚动”五处断言原样保留，原第56–60行全局origin检查也原样保留于当前第60–64行；总计静态assert调用9→9。滚轮按`simPreviewScale/simPreviewPan`状态生效，未改为按id查找元素。
- `path-uv-yarn-texture`：全文件静态`assert.*(...)`调用**73→73**，前451行文本完全相同，其71个调用点分为采样/UV strip/几何求解54、UV常量1、PBR规范化3、渲染12、检查注册1。旧UI段的两个调用点替换为纱线库对应检查，2→2；只按末尾固定数组字面项展开则旧5个贴图按钮+5个翻译为10项，新4个Library入口/元数据token+5个翻译为9项。该变化只发生在已退役UI覆盖对象中，不把静态调用数冒称运行时总断言次数，也没有减少UV、渲染、数值或五类PBR数据规范化保护。分区行号、方法计数与原样区域SHA-256见归档`path-uv-assertion-audit.md`。

三项退役及覆盖承接：

| 退役检查 | 删除文件 | 理由及存活覆盖 |
|---|---|---|
| repeat-dimensions | `scripts/validate-repeat-dimension-sync.mjs` | Repeat编辑/尺寸联动已删除；预览范围与旧宽高迁移由workspace-mode、project-load-lifecycle、机器设置检查承接。 |
| yarn-sequence-editor | `scripts/validate-yarn-sequence-editor.mjs` | 色纱编辑/行涂色/删色已删除；旧色纱忽略与固定机器材质由project-load-lifecycle、yarn-material-authority等承接。 |
| left-sidebar-modules | `scripts/validate-left-sidebar-modules.mjs` | 左栏整体删除；Gauge由gauge-authority/yarn-length-gauge承接，纹理性能控件迁PBR且继续检查。 |

characterization的历史Path2D计数195混入了删除前`src/constants.js:59–62`初始化的knit/purl/slip/tuck四个编辑图标。现明确写`195 - retiredEditingGlyphs(4)`，保护191条真实纱线路径；其余精确路径/纱长标量、历史SOP数值和误差阈值原样保留。没有重录几何基线。

### 9.3 整文件删除清单

实际删除30个JavaScript源码模块、1个已不用的Purl图标、15个仅图库使用的示例JSON；另有上表3个退役检查。下表按所属模块列出原有命名函数/局部回调；`draw`、`move`、`end`等同名项只表示所属文件的局部声明，不声称项目所有同名函数均删除。BMP库采用对象属性函数，逐项单列。迁出的共享函数另见9.5，不算删除。

| 删除源码文件 | 随所属模块删除的函数/局部回调 |
|---|---|
| `src/actions/repeatDimensions.js` | `fitAreaDimension`、`fitRepeatAreaToUnit`、`scaledAreaDimension`、`scaleRepeatAreaToUnit`、`chartResizeForRepeat`、`resizeChartArea`、`resizeRepeatBitmap` |
| `src/actions/repeatEditingTools.js` | `dispatchRepeatBitmap`、`brush`、`onMove` |
| `src/actions/selectedCell.js` | `mod`、`chartCellToRepeatCell`、`selectChartCell`、`selectRepeatCell`、`applySelectedSymbol` |
| `src/actions/yarnPaletteEditing.js` | `normalizedPaletteIndex`、`paletteIndexIsUsed`、`preservedColorIndex`、`updateYarnPaletteColor` |
| `src/components/drawGrid.js` | `drawGrid`、`draw` |
| `src/components/drawRepeats.js` | `clearLastDrawn`、`sizeCanvasToBitmap`、`drawRepeats`、`scaleAll`、`drawGrid`、`draw`、`drawAll` |
| `src/components/drawSymbolPicker.js` | `drawSymbolPicker`、`draw` |
| `src/components/drawSymbols.js` | `drawSymbols`、`draw` |
| `src/components/drawYarnColors.js` | `drawYarnColors`、`draw` |
| `src/components/generateChart.js` | `generateChart`、`regen` |
| `src/components/resizeCanvases.js` | `sizeCanvasToBitmap`、`resizeCanvases`、`syncCanvases` |
| `src/components/yarnSequenceCanvas.js` | `yarnSequenceCanvas`、`drawYarnSequenceGrid`、`draw` |
| `src/events/colorSequencePointerInteraction.js` | `brushColor`、`move`、`end`、`colorSequencePointerInteraction` |
| `src/events/colorSequenceTouchInteraction.js` | `brushColor`、`move`、`end`、`colorSequenceTouchInteraction` |
| `src/events/desktopPointerPanZoom.js` | `pan`、`move`、`end`、`desktopPointerPanZoom` |
| `src/events/desktopTouchPanZoom.js` | `desktopTouchPanZoom`、`pan`、`move`、`end` |
| `src/events/repeatPointerInteraction.js` | `getRepeatIndex`、`editRepeat`、`move`、`end`、`editRepeatArea`、`repeatPointerInteraction`、`onmove` |
| `src/events/repeatTouchInteraction.js` | `getRepeatIndex`、`editRepeat`、`move`、`end`、`calcRepeatCoords`、`editRepeatArea`、`repeatTouchInteraction`、`onmove` |
| `src/lib/bmp.js` | `bmp_lib.render`、`bmp_lib.imageSource`、`bmp_lib.tableBody`、`bmp_lib.normalize_`、`bmp_lib.createBmp_`、`bmp_lib.multiByteEncode_`、`bmp_lib.arrayArrayToArrayStr_`、`bmp_lib.depalette_`、`bmp_lib.dec2hex_`、`bmp_lib.encode64_`、`bmp_lib.encode64_` |
| `src/lib/buildChartFromRepeats.js` | `buildChartFromRepeats` |
| `src/punchcard.js` | `punch`、`overlap`、`pattern`、`belt`、`loop`、`cardHeight`、`cardWidth`、`punchCardSVG` |
| `src/views/chartEditorToolbar.js` | `updateChartWidth`、`updateChartHeight`、`chartEditorToolbar` |
| `src/views/chartTools.js` | `chartExtent`、`setChartBlock`、`chartTools` |
| `src/views/leftBar.js` | `addRepeat`、`leftBar` |
| `src/views/libraryModal.js` | `libraryModal` |
| `src/views/repeatCanvas.js` | `xPos`、`yPos`、`selectedRepeatCell`、`repeatCanvas` |
| `src/views/repeatTools.js` | `repeatTools` |
| `src/views/yarnLengthReadout.js` | `yarnLengthReadout` |
| `src/views/yarnPicker.js` | `deleteColor`、`editColor`、`yarnPicker` |
| `src/views/yarnPlyPanel.js` | `updateYarnPly`、`editYarnPlyColor`、`updateYarnPlyTexture`、`reprocessYarnScanTexture`、`clearYarnScanTexture`、`defaultYarnTextureOptions`、`importYarnScanTexture`、`importPbrMap`、`yarnScanTextureControls`、`yarnPlyPanel`；texturePerformanceControls/updateTexturePerformanceMode迁出保留，未删除 |

其他删除文件：`src/assets/symbols/purl.svg`；图库示例为`examples/basketweave.json`、`examples/beetles.json`、`examples/birds.json`、`examples/ells.json`、`examples/hat mosaic.json`、`examples/hex quilt.json`、`examples/hourglass.json`、`examples/interblocks.json`、`examples/pseudoweave.json`、`examples/pseudoweave_wool.json`、`examples/pyramids (slip).json`、`examples/pyramids (tuck).json`、`examples/scrunched ovals.json`、`examples/squargets.json`、`examples/sunset dots.json`。`public/current-SOP.knitscape`保留原样，纯花型兼容检查所用旧示例先按任务书复制到项目外归档。

### 9.4 保留文件内删除的函数与分支

| 保留文件 | 删除的旧功能函数 |
|---|---|
| `src/actions/exporters.js` | `downloadSVG`、`downloadPunchcard`、`downloadPNG`、`downloadBMP`、`downloadSilverKnitTxt`、`downloadKniterate` |
| `src/actions/importers.js` | `cloneYarnPlies`、`validatePattern`、`loadLibraryPattern` |
| `src/actions/yarnSequenceRows.js` | `resizeYarnSequenceToChartHeight`、`resizeYarnSequenceRows` |
| `src/actions/zoomFit.js` | `centerZoom`、`zoomAtPoint`、`fitChart`、`sizeCanvasToBitmap` |
| `src/codeGuide/codeGuideOverlay.js` | `isChartLayerKey` |
| `src/events/keypressEvents.js` | `symbolSwitch` |
| `src/state.js` | `shouldSnapshot`、`snapshotUpdate`、`normalUpdate`、`updateState`、`undo` |
| `src/utils.js` | `generateChart`、`devicePixelBoundingBox`、`colorSequencePosAtCoords`、`posAtCoords`、`getRandomColor`、`buildImagePalette`、`leastCommonMultiple`、`hexToRgb`、`shuffle`、`makeBMP` |
| `src/views/uiButton.js` | `buttonIconSrc` |
| `src/views/view.js` | `selectedChartCell` |

此外，`simulationCoordinator.js`删除Pattern计算分支、对应缓存key/快照字段与patternChanged，`simulationPreviewHost.js`删除Pattern渲染目标和PBR回退，`runSimulation.js`删除原稿Canvas/比较开关与旧基础纱长发布；这些是在存活函数内去掉分支，不能误报为整函数删除。`state.js`移除snapshots/lastSnapshot与旧编辑字段，保留prepareAction/dispatch的机器revision、projectGeneration事务边界；`constants.js`删除SNAPSHOT_FIELDS/INTERVAL、旧编辑缩放/图层/图库/图标及双纱扫描UI尺寸预设。键盘删除b/g/数字/Ctrl+A/Ctrl+Z，保留Ctrl+S/Esc/d与模拟自身Alt+Shift+L。设置删除网格/针法线宽，语言迁第一行。

**机器画布尺寸来源已迁到存活的`sim-after-container`。** 删除前`runSimulation.js:336`调用`document.getElementById("sim-before-container")?.getBoundingClientRect()`；当前第303行改为`document.getElementById("sim-after-container")?.getBoundingClientRect()`，再按原DPR及下限逻辑传入coordinator。第159行保留该机器预览容器，第165–166行是它包含的`sim-after-transform-group`。这满足补充裁定第4条，避免继续测量已删除的原稿容器而落入1像素兜底；计算方式与数值下限没有为此改动。`rg -n 'sim-after-container|sim-before-container|sim-after-transform-group|sim-transform-group' src/components/runSimulation.js styles.css scripts/validate-simulation-wheel-performance.mjs`可直接核对当前引用。

### 9.5 保留或迁移的共享函数

| 共享函数/结构 | 当前实际消费者与处理 |
|---|---|
| `normalizeYarnPlies` | 保留`src/domain/yarnMaterial.js`；computeYarnSimulation、yarnRenderItems、yarnMaterialGeometryKey及纱线库预览使用，仍支持显式纯函数参数。 |
| `resolveFeedYarnPlies` | 保留domain定义，yarnTextureBrush再导出；computeYarnSimulation/yarnRenderItems按Feed与资产解析，未在UI复制业务规则。 |
| `resolveYarnMaterial` / `yarnMaterialGeometryKey` | 保留材质来源与数值缓存边界；固定备用统一由`FIXED_PREVIEW_YARN_PLIES/PALETTE`提供，最终织物/PBR/纹理/库预览使用同一来源。 |
| `Bimp` | 保留`src/lib/Bimp.js`；singleJerseySimulationInput仍生成机器Bimp，底层Pattern/路径/纹理消费者与纯函数测试继续使用。 |
| `normalizeYarnSequence` / `yarnIndexForSequenceRow` | 保留`src/actions/yarnSequenceRows.js`，computeYarnSimulation与yarnRenderItems真实调用；仅删除resizeYarnSequenceToChartHeight/resizeYarnSequenceRows两条旧编辑尺寸联动。 |
| `normalizeYarnPly`（单数） | 保留`src/yarnTexture/yarnScanTexture.js:128`；当前实际调用为`validate-yarn-length-parameters.mjs:118/154/158`的纯函数0.9/1.1规范化边界，不能写成仍由新版导入或运行时使用。 |
| `isValidYarnPaletteIndex` / `assertValidYarnPaletteIndex` / `assertValidYarnSequence` | 诚实单列：当前仅三者内部调用，没有src/scripts外部消费者。本轮保留此通用纯校验链；“无引用才可删”是删除前提，不要求扩大收尾改动删除所有无调用导出。没有伪称测试仍使用它们。 |
| `texturePerformanceControls` / `updateTexturePerformanceMode` | 从被删yarnPlyPanel迁到新增`src/views/texturePerformanceControls.js`，由pbrWorkbench调用；不是退役。 |
| Gauge输入/针距换算 | 原输入行为迁为`needleArrangementBar.js:machinePreviewSettings`；继续用validateMachineGauge/gaugeToNeedlePitchMm，未改范围、单位或算法。 |
| 模拟交互与机器入口 | simulationPointerInteraction、simulationTouchInteraction、centerZoomSimulation、zoomSimulationAtPoint、resolveSingleJerseyOperations与singleJerseyExecutionInput/adaptor继续使用，未建立第二套执行规则。 |

固定备用六项口径：Value=DEFAULT_YARN_COLOR、diameter0.24、lengthScaleY1、enabledtrue、texturenull；Unit=颜色为显示色、直径为MODEL_NEEDLE_PITCH模型单位（非毫米）、倍数无量纲；Source=现有软件主纱默认值与本轮裁定；Principle=路未分配或资产缺字段时使用同一确定性备用；Confidence=软件默认已知，实物测量未知；Applicable state=预览/兼容输出，不赋予真实纱径或物性含义。

### 9.6 删除后的引用核对与SOP不变证据

只读依据存于`C:/Users/liuchen/Documents/KnitScape/archives/c1-pattern-removal-2026-11-29/C1-1/`：

- `inventory-deletion-evidence.json`：从`git diff c131101 --name-status`与每个被删文件的`git show c131101:<file>`提取清单，再与UI专项`ui/ui-migration-report.json`核对。
- `inventory-grep-evidence.json`和`deleted-module-imports.txt`：对30个删除模块名执行`rg -n '(?:/|[引号])(?:模块名集合)(?:\.js)?[引号]' src`，退出1、无匹配；src无指向这些已删除模块的字符串引用。
- `deleted-module-repository-references.txt`：同一模块集合全库搜索仍命中不可变历史`spandex-length-semantics-results.json`的旧文件名/哈希，以及验证脚本中“文件不存在/禁止依赖”断言；这些不是运行时import或函数调用，未为清零文本而改历史材料。
- `retired-exported-helpers.txt`：删除的导出/独有helper名搜索仅命中runSimulation一条英文注释中的undo，未命中调用；局部draw/move等不作跨模块同名判断。
- `preserved-shared-functions.txt`：列出9.5真实生产/纯函数测试消费者；`orphan-sequence-validation.txt`如实记录仅内部调用的三项校验链。
- `inventory-sop-no-diff.json`：`git diff --exit-code c131101 -- public/current-SOP.knitscape scripts/validate-sop-machine-preview-input.mjs scripts/fixtures/sop-machine-preview-input.json`实际退出0且stdout为空。SOP项目、新validator与基准fixture均无差异；没有通过改基准让比较通过。
- `path-uv-assertion-audit.md`：补充裁定要求的73→73静态调用计数、分区行号和前451行同哈希证据。此次收尾只读复核再次执行上述三文件SOP diff，仍退出0、无差异输出；该次只读复核未运行validator，最终全量结果见9.7。
- `supplement-append-verification.json`：补充裁定附件28行、SHA-256为`3e148d37bb66fe456d4ebd7cb60de7e6557fd8ec4377f5b027497d028f376520`；记录原任务书前缀不变、原文追加字节完全一致。补充裁定已明确授权本节所列两项检查迁移及501问题暂不修复。

### 9.7 最终验证、兼容核对与交付回报

**本轮全量 `npm run validate` 实际为50/50，退出码0；随后 `npm run build` 实际退出码0，Vite构建721个模块、耗时2.40秒。** 其中 `fabric-form-golden-eval` 为7/7，`single-jersey-knittability` 的(a)～(h)及300组独立随机对照通过，`sop-machine-preview-input` 与8869698冻结基准逐项相等：48×60、8 Feeds、16份渲染器材质、像素/Gauge/长度倍数/分配及按内容识别的PBR资源一致。基准fixture、基准validator和 `public/current-SOP.knitscape` 均未改动。日志及退出码在 `final-after-ruling/validate-50.log`、`validate-50.exitcode.txt`、`build.log`、`build.exitcode.txt`。

补充裁定之前的迁移阶段有32项定向通过；完整旧记录保留在 `tests/` 和 `ui/ui-migration-report.json`。上一次全量停止于旧 `sim-wheel-performance` 断言，失败日志和停止报告保留在 `final/`，不覆盖也不冒称旧轮次通过。收到本次28行补充裁定并核对SHA-256后，按第1条迁移该检查，定向通过，再完成上述新的50项全量验证。最终没有使用第3条增加其他迁移，没有追加退役、放宽数值阈值或重录基准。

一次性兼容核对使用归档 `compatibility/check-compatibility.mjs`，结果见 `compatibility/compatibility-results.json` 与日志；脚本和临时包均在项目外，没有加入validate：

| 核对 | 实际结果与覆盖边界 |
|---|---|
| 新版导出SOP由8869698读取 | PASS。新包version3、1,328,952 bytes、SHA-256 `3020b04f12a624d7e5b839327c73b253d021c3b64a16b7534b22a37aacb85755`。旧版实际 `readProjectPackage` 检查ZIP路径/字段/格式能力/资源，`assertProjectCompatibility` 通过，10个二进制map实际读取；继续运行真实 `loadJSON` 的Pattern/repeat/行序列/Gauge/Cam校验、资源registry提交、dispatch和fitChart。不是只读JSON字段，也不声称旧版浏览器完成渲染。 |
| 新版导入原SOP | PASS，48×60，机器与库数据保留；另有此前真实页面导入后的32个Cam格、16槽求解结果及VALIDATED状态。 |
| 新版导入纯花型旧JSON | 使用删除前复制的basketweave.json；返回false，GLOBAL_STATE对象身份不变，提示“此文件只含花型，没有三角和排针设置，未导入。” |
| 新版导入超范围旧包 | 归档临时构造的501×60包通过实际导入，previewNeedleCount=501，未截断。该项在Node中核对，未触发页面StateMonitor渲染或大范围同步求解。 |

下列界面记录来自用户禁止继续控制浏览器之前已经执行的验收；本次收尾未重新控制浏览器，最终ui-preview界面验收交架构师：

- 1600×900时，中间区从x=0、宽954.5开始，11px分隔条后最终织物从x=965.5到1600；1280×800时分别为x=0/宽762.5、分隔条11、最终织物x=773.5/宽506.5，均无左侧空栏。
- 使用真实键盘编辑预览范围并提交更改：2→5、501→500、19.9→19、清空→5。旧包导入501的保留结论来自上表Node核对，不能将手工输入夹限与导入混为一谈。
- 新建为居中模态dialog，在1280×800时矩形约x400/y309.1/w480/h181.8，默认焦点为取消；取消与Esc均保留原32个Cam格，确认后清空Cam，保留库中的20D裸氨纶、N6/W(6040)、Yarn 1及前两项已设置PBR。此前用自动fill进行额外非默认G/范围案例时未触发原生change，不能把该案例写成完整界面通过；G32、48×60、空排针、一次replaceProject与库/资源不变的精确重置由本轮 `project-load-lifecycle` 检查覆盖。
- 设置第一行为语言，网格/针法线宽入口已删除；未配置机器的PBR显示裁定规定的空状态。曾进行的501完整SOP页面试验进入长时间同步求解，未取得完成结果，不宣称501页面显示或完整求解已验收通过；只读结论见9.8。

交付关联：已推送且经架构师通过的docs提交 `b8b694d04bb561dd87cd3648799bf7c99812ff64` 和test提交 `c1311015dcf1475fa0cc8538b30c2fd0ddbe1301` 均保持原样。本体为承载本节的一个feat提交（自身SHA以Git提交头为准）；对应ui-preview提交为 `ce0eccbc76faccdec647451f8167d23968f672de`，由本轮 `npm run build` 的18个产物文件原字节生成，包含无CNAME核对及逐文件SHA-256，证据为 `final-after-ruling/ui-preview-artifact.json`。发布顺序为feat推送main后再推送该ui-preview；最终远端SHA核对记录随归档交付，不借文档中的计划代替远端确认。

偏离原文A的事项：最初32项改写比批准31项多出的正是 `path-uv-yarn-texture`，它依赖被删yarnPlyPanel且保护存活UV/PBR能力，属于漏列改写项，不是应退役项；本补充裁定第2条已明确批准。全量另暴露 `sim-wheel-performance` 同类漏列项，依停止要求停下后由补充裁定第1条批准，最终33项。除上述已获补充批准的两项外，无未获批准的实施偏离。未开始M1-2、U1、U2或真撤销；发布后停下等待架构师审查。

强制停止后现场已清理：任务遗留npm/Vite/esbuild后台进程已结束；临时副本、测试包、日志及旧Vite测试缓存均移入指定归档，仓库无临时测试文件。没有另起Node求解后台进程；浏览器主线程问题按9.8如实记录，未通过控制或关闭浏览器处理。

### 9.8 发现未处理的问题：501针预览的同步求解

补充裁定第6条采纳归档`solver-thread-analysis.md`的只读结论：机器纱长求解在浏览器主线程同步执行，历史`8869698`同样如此。`window.setTimeout(run, 150)`只是输入变化后的防抖调度，没有建立Worker；初始化还会同步调用一次`run()`。本步仅将机器范围来源从`chart.width/height`迁到`previewNeedleCount/previewCourseCount`，没有改变求解线程、同步循环、缓存、容差或采样设置。

完整SOP的四针横向周期在48针宽度可取精确周期4；旧版已有的周期测量规则要求候选周期整除宽度，501针时需取周期501并构造宽1503的三周期测量位图。在60行下，测量位图格数由`12×60=720`增为`1503×60=90180`。这是相同源码和冻结输入支持的静态工作量推导，不是耗时、内存峰值或完成状态的实测，也不能据此声称新旧501完整求解已实测一致。

该问题作为既存性能问题留待单独立项，候选方向为纱长求解移入Worker或对大预览范围给出提示，**C1-1不修复**。本步仍按批准规则保留旧包合法正整数501原值，UI后续编辑沿原5～500范围处理，不通过偷偷缩小导入尺寸规避问题。详细调用链、两版行号、未变化的求解/几何文件及结论限制见`solver-thread-analysis.md`；本次文档收尾未重新运行大尺寸求解或浏览器。
