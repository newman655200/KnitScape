# U1+U2 / U-0 清点报告

日期：2026-11-30。依据：[U1U2_CLASSIC2D_IOS_TASK.md](../../U1U2_CLASSIC2D_IOS_TASK.md) §6，仅执行 U-0。本文中的文件、行号、选择器与断言均对应 `main @ 77967eb1a29f2d718f90ba6724106662eb97ad11`，不是未来实现后的行号。

**状态：U-0 文档清点完成，等待架构师书面批准；未开始 U-1。** 本文登记拟迁移内容及需要裁定的冲突，不构成执行批准。没有改动代码、检查脚本、i18n、样式或金标准，也没有运行 validate、build、完整求解、性能测试或浏览器验收。下文“预计失败”来自静态读取，不能当作本轮运行失败。

## 0. 基线、附件与本轮文档核对

- 本地分支为 `main`，HEAD 与任务书指定的 `77967eb` 一致；通过 GitHub 连接器读取远端 main，得到相同完整提交号。Git HTTPS 直连出现连接重置/超时，GitHub 连接器写 blob 返回 403（未创建提交）。随后发现本机已启用系统代理 `127.0.0.1:7890`；使用仅当前命令生效的 `git -c http.proxy=http://127.0.0.1:7890` 成功读取远端 main，发布使用这一路径，不改全局配置、不强推。
- 首次检查存在 24 个已跟踪文档的本地删除。用户回复“你再看看”后复查，这 24 项删除全部消失，已跟踪文件的工作树和暂存区 diff 均为空；本轮没有执行恢复/回滚命令。初始状态和复查状态都已存档。
- 复查时另有 `docs/T6a-3b_审查与T6a-3c任务_给Codex.md`、`docs/T6a-3c_参考稿.zip` 两个未跟踪附件，保留原处，不纳入本次提交。因此不声称整个工作区 `git status` 干净；任务书要求的干净工作区与现场有这一差异，已跟踪源码基线无差异。
- 本次两个原附件存放在 `C:/Users/liuchen/Documents/KnitScape/archives/u1u2-classic2d-ios-2026-11-30/U-0/`；参考 zip 不入库。用户消息提供的是哈希前缀，已比对前缀并记录完整实测 SHA-256，不声称得到用户未提供的完整期望值。

| 附件 | 大小 | 行数 | 完整实测 SHA-256 | 核对 |
|---|---:|---:|---|---|
| `U1U2_Classic2D_iOS改版任务书.md` | 36,191 bytes | 318 | `c800e3493d1c1f70293a21974b64ad2d2ad16838b3e4f99f8f60748d8219eeaa` | 与 `c800e349…` 一致，归档副本逐字节一致 |
| `U1U2_参考稿.zip` | 4,973,832 bytes | 不适用 | `a7793b994bbab6a622e2b01d08a9bb853b3c775d93b6d22f8c76f8a82af04b2f` | 与 `a7793b99…` 一致，归档副本逐字节一致，ZIP CRC 全部通过 |

参考包包含 11 对 HTML / PNG：Main、Sheets、BatchSheets、Yarns、Issues、Controls、Laptop、Batch、Empty、Assign、Taskbar，以及 3 张 HTML 引用图片；共 25 个文件、3 个目录条目。仅作只读清点，未执行其中代码。解压内容位于项目外 `U-0/reference/`，目录清单在 `zip-manifest.json`。

任务书规范入库路径为 `docs/U1U2_CLASSIC2D_IOS_TASK.md`，保留附件全部 318 行原始字节，不填写或修改原文 §10。附录 A 从附件第 308 行独立的 `### 架构师审查` 标题到第 316 行最后非空行，共 9 行、2,047 bytes，前空一行追加到 C1 任务书 §5 末尾；不是抽取 §6 中对该标题的文字引用。C1 原有字节前缀保持不变。NEXT_TASK 原前缀保持不变，末尾追加任务书规定的立项行。

证据根目录同上：`initial-git-status.txt`、`rechecked-git-status.txt`、`attachment-verification.json`、`attachment-sha256.json`、`appendix-A-body.md`、`document-append-verification.json`、三份分项清点、`document-verification.json`、提交正文及发布回执。本报告的提案会在批准后按实际实施逐项更新提交回报；U-0 不改变任何生产接口。

## 1. 检查脚本、预计影响与迁移分类

### 1.1. 数量及清点方法

- 当前 package.json 的 `validate:*` **50 项**；`validate` 本身另算，不是第 51 个检查。`scripts/validate.mjs:5` 原文 `const validators = Object.entries(scripts).filter(([name]) => name.startsWith("validate:"));`。新增两个命名项后自然成为 51、52，无额外手写执行清单。当前与任务书 50→51→52 **无计数差异**。
- 按源码路径检索命中 **32 个 validate 脚本 + 1 个生成脚本**。额外按源界面的 id/class/i18n 键交叉检索，发现 **4 个 browser-yarn-length-*.mjs**（均不在 50 项中）。又检查 U-1 的状态/序列化影响，补入 `validate-project-load-lifecycle.mjs` 与 `validate-single-jersey-knittability.mjs`。
- 搜索不是按脚本名猜测。先执行 `rg -n --glob '*.{mjs,js,cjs}' 'src/views|src/components/runSimulation|styles\.css|src/i18n/translations|src/codeGuide|views/|codeGuide/' scripts`，再从当前 view、runSimulation 提取 id/class/字面 i18n 键，使用 `rg -n -F -f - scripts -g '*.mjs' -g '*.js' -g '*.cjs'` 逐字交叉检索。历史 `scripts/fixtures/*.json` 只是文件路径/哈希记录，不是可执行断言，未作为检查脚本计数。
- 下表列出断言起始行及原文的关键表达式；附录给出需要迁移/裁定的完整连续原文。未列为迁移的数值、错误、状态、排序、领域边界、生命周期断言全部保留。
- 分类：**M** = §5.1.1 仅迁移读取位置/选择器/DOM/键，语义不变；**K** = 保留；**A** = §5.1.2 数值/计数/顺序/错误/状态或实质行为变化，不可自行改；若删除旧断言必须按 §5.1.3 书面批准；**C** = 是否失效依赖最终拆分方案，目前只能条件列出。

### 1.2. U-1 必须先裁定的非 DOM 变更

| 脚本 / 原文证据 | 必然或条件影响 | 处理建议与批准边界 |
|---|---|---|
| `validate-single-jersey-cam-editor.mjs:516–522`：从 actionSource 筛 `dispatch(`；519 `assert.equal(dispatchLines.length, 7);` | §3.3 在同一 action 文件新增 `applyYarnLengthBatchByFeeds` 并“一次 dispatch”，常规实现会把 7 增为 8。属于 action 源码计数，非界面迁移。 | **A**。请架构师明确允许将计数及作用域保护增补为包含新 action，保持旧 action 所有行为测试。不得用同一行塞两次 dispatch 等写法规避。§5.1 标注只适用于 U-2/U-3，还需明确 U-1 适用的批准依据。 |
| `validate-project-load-lifecycle.mjs:376–378`：`assert.deepEqual(Object.keys(data).sort(), ["width", "height", "repeats", "yarnPalette", "yarnSequence", "yarnPlies", "yarnLibrary", "singleJerseyCamProgram", "needleArrangement", "needleArrangementInputs", "machineGauge"].sort());` | 实际导出必须增加 knittabilitySettings，完整白名单必变；381 比较 opened.project 与 data 的字段集合，要求两端同步。 | **A**。批准白名单只增加 knittabilitySettings；381–385 的包字段一致、version=2、预览范围与纱线库断言保留。任务书只提 projectPackage 白名单不足，`getProjectData()` 显式返回字段也须增加。 |
| `validate-single-jersey-knittability.mjs:99–107、122、172–175、187–211` | 增加 details 本身不破坏这些既有断言：错误测试读 code/severity/message，随机 oracle 经 projectIssues 仅投影 code/severity/locations/count；确定性比较仍可包含新增 details。 | **K**。现有全部断言保留，禁止为新增 details 放宽机器错误、300 例独立 oracle、统计和 import 边界。新的 details 覆盖加在新增 u1u2-domain 脚本。 |

### 1.3. U-2 / U-3 有界面耦合的脚本逐项清单

| 脚本；读取对象 | 旧断言（行号 / 关键原文） | U-1～U-3 影响及分类 |
|---|---|---|
| `validate-central-stitch-toolbar.mjs`；taskbar/view/needleArrangementBar/camEditor/styles/translations，另读图标与键盘事件 | 40 `styles.includes("--preview-background: #4a5055")`；43 `--accent: #a96882`；46–50 三个全局背景变量；52–54 仍含 knit/slip/tuck.svg；58–64 code-guide、`chart-workspace` 与 machinePreviewSettings 在 needleArrangementBar 之前；69–75 预览文字/5–500；76–79 `<dialog id="new-project-dialog"`/showModal/margin:auto | U-2：控件位置/文件拆分、dialog 选择器可 **M**；左栏机器参数在排针之前、5–500 归一化和 code-guide 保留。旧全局 token 可保留供未迁移页面使用，iOS 局部覆盖不会自动使40–50失败；若要删除/改值则 **A**（颜色语义变化），不可冒称 selector 迁移。原 SVG 哈希 K；不建议退役整脚本。 |
| `validate-single-face-ui-labels.mjs`；styles/translations 与 taskbar/settings/needleArrangement/texturePerformance/camEditor/debug/download/view/runSimulation/uiButton | 10 `/Microsoft YaHei/`；33–37 FontAwesome-only 禁用；40–59 logo/标题/五按钮键；71 `class="symbol-preview-image"`；72–74 固定“成圈（下）/半针/平针”；89–92 `data:image/svg+xml`；100–137 平面预览/复位/左键平移 | U-2：文件搬迁/图标 class 可 **M**；按钮键保留则无需改。72–74 精确文字与新词“成圈/集圈/不织”矛盾 **A**，须批准替换旧文字断言；字体旧全局仍存在时可 K，若彻底删除需审批。复位 pan={0,0}/scale=1 与平面规则 K，不能为“适配”之名擅改行为。 |
| `validate-language-switching.mjs`；languages/translations/i18n/state，taskbar/settings 及 sourceExpectations 里的7个来源 | 77–85 `LANGUAGES`、`language-select`、setStoredLanguage/dispatch，语言行在 invertScroll 前；87–105 taskbar.title 与各文件既定键；111–120 四语言键集完全相同且非空 | U-2/3：拆分后来源路径/旧键改名 **M**；只读新视图对应控件，语言第一行、持久化、四语言全键一致保持。新建正文变更不触及本脚本精确文字（只检查键）。 |
| `validate-needle-arrangement.mjs`；needleArrangementBar/view/runSimulation/machineOperationDemo/styles/translations，领域/状态/协调器/host/importers | 143 `needleArrangementBar()`；149–165 input class恰1个源码模板、map、readonly、解析、disabled、dispatch；226–229 `GLOBAL_STATE.needleArrangement`恰1次；232–238 演示只读/固定canvas/flip；241–246旧CSS；252–266六键各4次与“最终织物” | U-2：class、DOM、只读合成结果的新元素与挂载可 **M**；4输入/解析/撤回语义 K。`readonly` 原先检查合成结果 input，改为文本时要迁移为只读合成展示的事实，不可简单删。输入模板计数、arrangement读取计数属 **A**；优先保留一个map模板、复用已有读取做演示重置，若真需增加必须审批。CSS selector 可 M，删除原 `grid-template-columns:minmax(0,1fr)` 布局事实需 A。 |
| `validate-single-jersey-cam-editor.mjs`；action、camEditor、view、styles、translations、runSimulation/协调器/host | 525–557 tracks→tr、track→td、commitYarnLength、blur、selected-feed、batch键/form；560–617图标映射/图例K-M-T/编号；619–636 null分支创建与禁止事件累积；648–708四语精确文案与旧键；712–715主视图挂载；750–803固定旧flex/尺寸CSS | U-2：表格、分离每路卡片/批量dialog等仅路径/DOM变化 **M**，保持行=针型、列=路、1-based编号、blur/Enter提交保护。旧 inline 输入迁入面板不等于删掉非法输入/求解保护。图例K-M-T固定顺序与新的设计是否冲突须 **A/C**（循环实际一直K→T→M，不能把图例顺序当动作顺序）。648–682精确空态与K/T/M文字 **A**；旧flex布局/6.25rem、2rem、1.25rem等尺寸变化 **A**。U-1 action计数见上节。旧批量纯函数/旧action行为测试 K。 |
| `validate-workspace-mode.mjs`；ssrLoad view/state/actions/importers，读 view/taskbar/styles/translations | 30–33切页后事实、结果与对象identity不变；53–60 workspaceMode和两个workspace id各1；63–64禁止conditional when拆DOM；66–68 hidden CSS；70–71三键各4次 | U-2：workspace id/class、源文件位置可以 **M**，但两个工作区唯一性、事实和DOM保留、切换不计算/不清数据均 **K**；隐藏样式从flex转grid若改具体布局值需 **A/C**，不准直接删除DOM身份测试。 |
| `validate-gauge-authority.mjs`；ssrLoad machinePreviewSettings 与完整Gauge链 | 49–54 templateValue只找根模板`.value=`；161取第一个`@change=`；163–170拒240、接受32.5；174 `machinePreviewSettings().values.includes("0.794")` | U-2若步进器/卡片嵌套模板，会使旧提取方法失效，**M**改为在机号控件与针距显示的新位置找值/handler；不能改240拒绝、32.5接受、0.794或任何Gauge数值/导入/solver/UV断言。 |
| `validate-path-uv-yarn-texture.mjs`；yarnLibrary/translations，UV/renderer等 | 452–455 yarnLibrary含`importYarnPbr`、`clearYarnPbr`、`yarn-pbr-controls`、`yarn-pbr-maps`；457–468 pbrImport/Replace/Clear/RepeatLength/Help键 | U-3外观编辑逻辑移入详情后 **M/C**：保持导入/替换/清除/重复长度帮助和贴图metadata事实，若拆组件则改读新组件；UV数值/纹理路径/性能规则全部 K。删除实际帮助内容不是单纯 key迁移，须列审批。 |
| `validate-yarn-library.mjs`；ssrLoad view/translations、领域/action/import/export/package，读 yarnLibrary/taskbar/view/download | 249–262渲染不改变cam、library workspace id、workspaceMode、queryYarnLibrary、五个四语键；340 downloadProject | U-3文件/控件/key迁移 **M/C**；名称/分类/查询/CRUD/在用保护/assignment/二进制PBR/往返与生命周期数值全 **K**，新“默认新纱线”只改视图调用，不改 addYarnAsset 旧合同。 |
| `validate-single-jersey-execution-integration.mjs`；runSimulation真实模板与反馈，注入state/renderer等桩；源码读执行适配、协调器、host | 286匹配sim-after-container直接子`p.simulation-empty-state`；288精确四语文字；289无`class="yarn-solver-feedback"`；290–293要求input#operation-demo-toggle或fieldset disabled；768–786机器错误容器imperative唯一owner | U-2必需 **M**：空态改图标+标题+说明时把文字提取定位到说明；菜单checkbox改role=menuitemcheckbox后按新元素disabled/aria-disabled事实检查。288四语说明保持；289语义保持“无机器结果时不渲染求解反馈”而非只搜不存在的旧class。整个运行链/错误类型文字/数值/固定canvas合同 K。内部名称禁令与英文错误容器实际输出需主任务裁定，不得直接改错误原文或owner合同。 |
| `validate-yarn-length-failure-integration.mjs`；runSimulation与getYarnLengthFeedbackRows/yarnLengthSolverFeedback | 158–161结果5行/失败未应用；174 `templateText(yarnLengthSolverFeedback()).includes("求解失败：solver integration fault")`；186“达到迭代上限，未在容差内收敛”；196“求解路径未能应用到当前预览” | **K**：`pbrWorkbench.js:68–69` 仍真实调用共享 `yarnLengthSolverFeedback()`；任务只把 Classic 大表并入每路表，PBR 真实消费者仍需这3条错误显示保护。Classic 新详情在新增 classic2d-ios-ui 中增补等价展示检查。若未来决定迁移共享函数文件，仅import路径可M；若改旧错误文字或删除PBR保护则需A。 |
| `validate-preview-mode-isolation.mjs`；runSimulation真实渲染，view源码，pbrWorkbench真实模板 | 149–152找`id="structure-line-trial-toggle"`后取`@click`；313 `yarnLibraryWorkspace()`；316–323 PBR根模板键盘handler输入隔离 | U-2结构线试验变菜单项，handler位置/事件迁移 **M**，几何不重算、只影响Classic和旧snapshot保护 K。U-3颜色/重复长度控件搬到library，316–323应移到新的实际编辑器控件边界，PBR仍有其他原生输入则原断言也保留；若要求删除旧测试请 **A** 单列，不能因为搬家就取消键盘原生行为保护。 |
| `validate-operation-demo.mjs`；machineOperationDemo/operationPreviewOverlay | 42 `overlay.values.slice(0,2)`须为[400,300]；54–57按operation-focus定位disabled绑定；66–80恢复原模板/路径顺序/细线样式 | U-2现有operationControls沿用时 **K**；若仅嵌套模板或重命名定位发生变化可 **M**。DPR尺寸、选中路径、恢复规则与线宽不可改。 |
| `validate-code-guide.mjs`；7个codeGuide文件、definitions每个file动态读源、index/view/styles、真实mode/state/map/overlay/events | 99–148严格20键与源anchor/生成行；326–330 index含layout.split；336–338 view挂载overlay；343–364固定badge/drawer样式；655–660 map键集与生成行一致 | U-2/3更新definitions文件/anchor并运行现有generator后应继续通过，**K/M**。layout.split当前是src/index.js真实拖动分隔条；新三栏若取消拖拽就不能把它贴静态线冒充等效控件，需 **A** 裁定。overlay样式任务明令不改，全部 K。sampleEntry的taskbar.js:11只是路径序列化fixture，不是现有控件行号，不应跟着改。 |
| `generate-code-guide-lines.mjs`（非validate）；definitions指向全部source | 15–16缺文件抛错；23–26缺anchor抛错；29用line+1 | **K**：生成器本体不改；U-2/3按新位置更新definitions再调用它。它会写generatedLines；U-0没有运行。 |
| `validate-simulation-wheel-performance.mjs`；runSimulation/styles/pointer | 47–53匹配sim-after-transform-group内back/mid/front-arranged顺序；57 `.sim-transform-group`中transform-origin:0 0 | U-2 **K**，任务已要求这些id/class/层次完全保留；外层iOS布局不需改断言。若仅因CSS scoped selector读取失配可以 M，但原transform-origin值不变，不应删除共享画布规则。 |
| `validate-yarn-length-gauge.mjs`；runSimulation、needleArrangementBar、translations、协调器与几何 | 412禁止退役readout；414 `ownedCoordinator.compute(GLOBAL_STATE,`；419–431 machine.gauge/needlePitch来源键 | U-2若预览设置拆文件，仅419–423读取位置 **M/C**；键不变则无迁移。所有几何单位、舍入、周期计数、Gauge值 K。 |
| `validate-yarn-length-parameters.mjs`；needleArrangementBar、constants/coordinator/import/export/scan/state | 23–25 machine.gauge且无yarn-ply-length/updateYarnPly；26–27固定物料；后续长度边界/兼容往返 | U-2仅机号控件拆分时23–25 **M/C**；不得把已删除的全局ply编辑带回来，其余 **K**。 |

### 1.4. 直接读取指定范围但预计不需改的脚本（不可遗漏）

| 脚本；读取对象 | 具体断言证据 | 保留理由 |
|---|---|---|
| `validate-single-only.mjs`；view/taskbar/runSimulation/translations/styles等 | 28–44 runtimePattern=`/doubleFace\|double-face\|FABRIC_MODES\|fabricMode\|renderDoubleFace\|from\s+["']three["']/i`；47–50无three/双面检查 | U-1～U-3不引入双面，K。 |
| `validate-no-yarn-length-simulation.mjs`；needleArrangementBar/runSimulation/translations/codeGuideDefinitions等 | 32 `assert.doesNotMatch(machineSettings + codeGuideDefinitions, /yarn-ply-length\|yarn\.ply-length/);`；35–57各旧纱长模拟名称禁止 | K；如拆新文件应保持禁止规则覆盖实际新界面，但无需删除旧禁令。 |
| `validate-row-length-loop-model.mjs`；runSimulation/coordinator/技术文档等 | 292–301禁止relax、唯一coordinator、150ms debounce；305–350技术文档章节/合同 | K。任务明确不改计算/触发、文档标题，不借改版放宽。U-0未跑，不推断历史删除状态下测试结果。 |
| `validate-yarn-length-solver.mjs`；runSimulation/drawYarnSimulation等 | 459–465 `assert.doesNotMatch(source, /\byarnLengthSolver\b\|\bsolveFeedYarnLengths\b/);` | K；UI消费既有结果，不拥有求解器。 |
| `validate-single-jersey-machine.mjs`；runSimulation/执行适配/协调器/host/领域 | 188–215不能绕过domain；203协调器1次，208入口1次 | K；iOS不改机器执行入口。 |
| `validate-single-jersey-simulation-input.mjs`；runSimulation/state/适配/协调器/host等 | 130初始cam null；131–153入口/计数/禁止复制；154直接适配machineOperations | K；U-1新增可织性分类不改执行适配。 |
| `validate-two-ply-yarn.mjs`；runSimulation/view/settings，状态/兼容导出等 | 40–50固定preview物料；212无yarnPlyPanel；213无leftBar；216–219设置不得再含全局双ply编辑 | K；纱线资产外观搬到library，不搬进settings。数值/渲染/耗时阈值保留。 |
| `validate-yarn-length-result-integration.mjs`；runSimulation及getYarnLengthFeedbackRows | 51–77 source-aware当前反馈；94–127结果计数/VALIDATED/容差/项目不导出结果；186–188机器错误INVALID | K；保留getYarnLengthFeedbackRows公开入口，若仅搬文件，import路径可M，其结果不可改变。 |
| `validate-yarn-length-input-integration.mjs`；runSimulation及getYarnLengthFeedbackRows | 164–192非法导入原子性/不导出previewValidity；321起读取反馈；355 assignment所有yarnId来自library | K；所有单格数值、模式切换、拒绝、结果不污染要求继续成立。U-2文字/DOM不被这些断言读取。 |
| `validate-yarn-length-batch-integration.mjs`；runSimulation、旧batch函数/action | 174–175项目不导出结果；其余旧目标原子性、MIXED_LENGTH_INPUT_MODES、revision保护 | K；任务书明确旧函数/action不删不改，新按路批量另增测试。旧API拒绝混合模式与新API允许统一不矛盾。 |
| `validate-yarn-length-structure-integration.mjs`；runSimulation、cam/library actions、package | 111导入使旧选择失效；149–152导出/包不含瞬态结构状态 | K；旧API结构身份、ABA与移位保护保持，新UI勾路也必须复用revision事实。 |
| `validate-feed-yarn-pbr-renderer.mjs`；runSimulation与renderer/物料/库/action/package | 235–236首次9次读/解码；253–254共享6次；265–266增量3次；后续生命周期/preview缓存保护 | K；U-3只移编辑入口，不改渲染/读取/缓存计数；固定sim-after-container仍可用。 |
| `validate-yarn-material-authority.mjs`；runSimulation和物料/renderer/库/action | 173颜色/重复长度不重跑solver；175直径导致重算；213revision+1；218保留validated results；231–237包往返 | K；外观新位置必须仍调用原action，不能以改UI为由改几何、材质或计数。 |
| `validate-sop-machine-preview-input.mjs`；真实SOP、runSimulation及状态/loader等 | 任务fixture真实载入与实际solver输入/输出断言（附录摘录） | K；指定全量验收保护，不改SOP、fixture、容差或校验输入。 |
| `validate-fabric-texture.mjs`；fabricTextureWorkbench及worker/pipeline | 233–254读取工作台：主线程不得重算、必须worker、不得复制算法；其余全部纹理数值 | K；工作台与fabricTexture是本任务禁止修改路径。 |

### 1.5. 旧 id/class/key 交叉检索找到的 npm 外浏览器脚本

这四个文件是当前仓库内仍在的验收脚本，不能因为不在50项中就漏报。建议保留仍适用的数值与拒绝测试、迁移真实交互入口；旧批量流程已被明确替换的行为断言须单独批准退役，不建议不经审批删除整个文件。

| 脚本 | 旧读取 / 断言与行号 | 预测与处理 |
|---|---|---|
| `browser-yarn-length-batch.mjs` | 8 `input[name="selected-yarn"][data-batch-feed][data-batch-yarn]`；10筛选Feed/12批量textbox；21–36 cam-batch*/solver-*；56计数“根纱线”；72成功文案；73成功清空selection；97–106候选筛选不勾选；139同时选两支纱线；177–181 stale原文/原子拒绝 | U-2 **M**迁移选择器和数值详情读取；**A**：旧任意槽位多纱线一次提交、成功清选择、筛选不选择行为与新“勾路→选一种纱线”/保留勾选/快速勾选不符。须批准以新验收替换这组旧交互断言，保留数值隔离、非法输入、过期拒绝原子性。U-3新增纱线和选择待分配步骤也要M。 |
| `browser-yarn-length-structure.mjs` | 5–16 slot checkbox/cam-batch*/solver行；35旧明确slot计数；39、46–49过期提示/清选择/无错误写入；53–55移除槽/取消待分配/+Yarn按钮；59、74、80旧slot选择 | U-2/3 **M**迁移界面入口，**A**旧slot选择交互换成路选择+纱线；ABA/移位/旧槽被占导致revision过期、清勾选、不改目标/结果的语义必须保留。精确过期文字若替换须批准。 |
| `browser-yarn-length-input.mjs` | 8起单格input/mode/draftRatio入口；32、37 `.cam-feed-yarn-slot .cam-yarn-length-feedback`；95–109清除/NOT_SET；117–122数值23.14不舍入；139–157 relaxed来源8×3=24；173–180非法编辑不污染；190等积更新 | U-2 **M**迁移到设置纱长/详情面板，状态英文原值从详情读取；数值、容差、错误拒绝、清除、模式切换不偷偷复制事实全部 K。不要把显示状态从CONVERGED换中文同时放宽“收敛且已应用”的事实。 |
| `browser-yarn-length-feedback.mjs` | 10单格data-feed/data-yarn；14旧Cam标题；22起solver详情读取；87、90设置modal存在/关闭；后续INVALID/PARTIAL反馈检查 | U-2 **M**迁移单格面板/合并表格/设置dialog/详情显示位置；原数值结果与对应状态K。U-3库入口变化照实际迁移。 |

### 1.6. 删除、退役与未决事项（应放入架构师批准清单）

1. **不申请退役任何完整 npm validate 脚本。** 固定旧表现的局部断言替换必须明确审批：central-stitch-toolbar:40–50（仅当改/删旧全局token）；single-face-ui-labels:72–74；single-jersey-cam-editor:648–682（旧文案）、771–803（旧布局尺寸）；必要时588–592（图例顺序，待参考稿核对）。不能让废弃CSS或不渲染的旧视图残留来“满足”旧检查；PBR仍使用的共享反馈视图不属于废弃视图。
2. **U-1 action计数与导出白名单**是现有断言必须增补的实质合同，不在§5.1.1；请书面授权后才进入U-1。它们不是退役整项，旧行为保护仍保留。
3. **旧批量浏览器语义**与新流程相冲突部分逐项批准替换；当前报告只提出申请，没有删断言。旧纯函数/API检查按任务书继续K。
4. **layout.split**：20个code-guide要求包含可拖动分栏，当前定义/`src/index.js`/validate-code-guide要求真实Split控件。新固定三栏与窄屏堆叠如何保留同功能尚待裁定；不可挂到无交互分隔线。
5. **机器错误英文**：任务禁止可见Feed/Yarn/Cam Program等内部名称；旧机器错误原文由imperative容器输出。若需把原错移进技术详情，必须保留原文、错误状态与sole owner，并仅迁移DOM位置；是否可实现而不改现有错误合同由主任务列方案裁定。
6. **反馈文件**：`getYarnLengthFeedbackRows` 被多个数值检查直接引用，保留其导出和数据逻辑。PBR 工作台仍真实渲染共享 `yarnLengthSolverFeedback()`，所以3个旧错误展示断言保留；Classic 新表/详情另补相同事实的展示覆盖，不能误以为共享反馈函数已无消费者。
7. **readonly合成排针、PBR键盘隔离**属于仍需保留的行为事实；旧元素改成文字/控件搬家可迁移读取。不能因为原DOM不见而把这些断言直接退役。
8. **U-0不做测试**。本文列出预计影响而不声称50项通过；实现阶段任何非批准迁移、计算结果差异或原有无关失败须按任务书停止条件处理。

## 2. 20 个 code-guide 键的新位置

`src/codeGuide/codeGuideDefinitions.json` 共 20 项；`generatedLines.json` 与源码锚点当前行号一致。表中“拟位置”是同功能控件位置；保留键名，不新增一个替代键掩盖原键丢失。新行号须在实施后运行已有 `scripts/generate-code-guide-lines.mjs` 生成。

| 键 | 当前源码位置 | 当前控件 / 行为 | 拟位置与文件 |
|---|---|---|---|
| `taskbar.brand` | `src/views/taskbar.js:13` | 包含 logo 与标题的品牌容器 | 同文件 iOS 任务栏左端 logo / 品牌容器 |
| `taskbar.title` | `src/views/taskbar.js:15` | h1 标题 | 同文件 iOS 任务栏标题 h1 |
| `taskbar.new` | `src/views/taskbar.js:18` | 打开 new-project-dialog | 同文件右侧“新建”按钮；窄屏仍在同一个图标按钮上 |
| `taskbar.import` | `src/views/taskbar.js:21` | uploadFile | 同文件右侧“导入”按钮 |
| `taskbar.export` | `src/views/taskbar.js:24` | showDownload=true | 同文件右侧绿色“导出”按钮 |
| `taskbar.settings` | `src/views/taskbar.js:28` | 切换 showSettings | 同文件右侧“设置”按钮 |
| `taskbar.fullscreen` | `src/views/taskbar.js:33` | toggleFullscreen | 同文件右侧“全屏”按钮 |
| `machine.gauge` | `src/views/needleArrangementBar.js:27` | 机号输入和 validateMachineGauge | 同文件 machinePreviewSettings，左栏“机器与预览”的机号行 |
| `machine.needle-pitch` | `src/views/needleArrangementBar.js:51` | gaugeToNeedlePitchMm 显示毫米针距 | 同文件“机器与预览”脚注的针距读数 |
| `yarn.performance` | `src/views/texturePerformanceControls.js:17` | 纹理性能 AUTO / QUALITY / SOLID | **原位保留**：PBR 页调用点 `src/views/pbrWorkbench.js:71`；本任务未要求把性能控件移入 Classic 或材质详情 |
| `layout.split` | `src/index.js:68` | code-guide 模式下给 Split 动态 gutter 加锚点 | **待裁定**：必须仍对应机器设置与最终织物间的可拖动分隔条；不能未经批准挂到静态三栏容器。保留 Split 时仍在初始化生成的分隔条；若裁定取消拖动，须同时批准该键语义与检查变化，见 Q1 |
| `simulation.canvas` | `src/components/runSimulation.js:124` | #sim-container，画布平移缩放事件宿主 | 同文件最终织物区的 #sim-container；保留现有事件宿主和内层画布层次 |
| `simulation.flip` | `src/components/runSimulation.js:197` | flipped 布尔切换 | 同文件最终织物标题行的正面 / 反面分段容器（一个锚点包含两项，避免重复键） |
| `simulation.zoom-out` | `src/components/runSimulation.js:203` | centerZoomSimulation(scale*0.9) | 同文件预览底部缩放胶囊“缩小”按钮 |
| `simulation.zoom-range` | `src/components/runSimulation.js:212` | MIN_SIM_SCALE～MAX_SIM_SCALE，step=0.1 | 同文件缩放胶囊滑杆，保持既有值与交互动作 |
| `simulation.zoom-in` | `src/components/runSimulation.js:223` | centerZoomSimulation(scale*1.1) | 同文件缩放胶囊“放大”按钮 |
| `simulation.fit` | `src/components/runSimulation.js:232` | simPan={0,0}, simScale=1 | 同文件缩放胶囊“适配”按钮；保持现有重置语义，不擅自实现新适配算法 |
| `settings.language` | `src/views/settingsModal.js:14` | LANGUAGES 下拉框 / setStoredLanguage | 同文件 iOS 设置 dialog 第一行“语言”控件 |
| `machine.preview-needles` | `src/views/needleArrangementBar.js:41` | 预览针数，5～500 整数规范化 | 同文件左栏“机器与预览”的预览针数行，数字框与步进器共用该锚点 |
| `machine.preview-courses` | `src/views/needleArrangementBar.js:46` | 预览行数，同范围 | 同文件左栏“机器与预览”的预览行数行 |

除 layout.split 待裁定外，上述方案保留定义文件中的原 `file` 路径；`description` / `changeHint` 若描述旧布局须同步改准确，并生成行号。不能仅保证 JSON 有 20 项，却让实际控件不再可访问。`validate-code-guide.mjs:326–330` 还硬编码要求 `src/index.js` 包含 layout.split 字面值；它不是仅靠 generatedLines 就能搬走的锚点。

## 3. i18n 键清单（键名与 zh-CN）

- **所有“拟新增”键名及表内目标文案都是提案，不是已经存在的实现。** 没有把构造示例中的 3216 针、96 路、23/8/3 或贴图名写成运行时默认值；占位符从当前数据读取。本轮只列 zh-CN；U-2/U-3 实现时还须交付 zh-TW/en/vi。
- 相同语义优先复用现有键；通用按钮“取消”可直接复用 `newProject.cancel`，删除确认主按钮可复用 `yarnLibrary.delete`（现值“删除”）。不会为了命名整齐另建一套同义键。

本清点计数：拟修改 **51** 个现有键；拟新增 **190** 个键；明确复用 **98** 个现有键；拟删除 **0** 个键。

### 3.1. 拟修改的现有键

每项列出目标 zh-CN；“基线行”证明键已存在，而非推测。`camProgram.empty` 的 4×4 和 `knittability.issue.TRACKS_EXCEEDED` 的措辞涉及下文裁定 D1/D2；批准前不得当作定稿。

| 键名 | 拟改为的 zh-CN | 基线行 |
|---|---|---|
| `newProject.confirmation` | 新建会清空三角座、排针、机号、预览范围和可织性检查设置，纱线库保留。未导出的设置将丢失。 | 6 |
| `settings.debug` | 调试面板 | 94 |
| `machine.gauge` | 机号 | 55 |
| `needleArrangement.title` | 排针 | 101 |
| `needleArrangement.input` | 排针第 {number} 段 | 102 |
| `needleArrangement.combined` | 循环 | 103 |
| `needleArrangement.withdraw` | 撤回 | 105 |
| `camProgram.title` | 三角 | 108 |
| `camProgram.empty` | 还没有三角。新建后得到 4 个针道 × 4 路、全部成圈的草稿，再按工艺改格子和尺寸。 | 109 |
| `camProgram.create` | 新建三角 | 110 |
| `camProgram.tracks` | 针道 | 111 |
| `camProgram.feeds` | 路数 | 112 |
| `camProgram.mapping` | 每行是一种针型，每列是一路。 | 113 |
| `camProgram.type` | 针型 {number} | 114 |
| `camProgram.feed` | 第 {number} 路 | 115 |
| `camProgram.selectFeed` | 勾选第 {number} 路 | 116 |
| `camProgram.yarnLengthUnit` | cm / 100 针 | 118 |
| `camProgram.clearYarnLength` | 清除纱长 | 120 |
| `camProgram.clearYarnLengthForYarn` | 清除第 {feed} 路纱线 {yarn} 的目标纱长 | 121 |
| `camProgram.lengthInputMode` | 输入方式 | 123 |
| `camProgram.lengthMode.directTarget` | 直接给目标 | 124 |
| `camProgram.lengthMode.relaxedWithDraft` | 实测 × 牵伸 | 125 |
| `camProgram.directTargetLength` | 目标纱长 | 126 |
| `camProgram.yarn` | 纱线 {number} | 141 |
| `camProgram.batchUpdated` | 已更新 {count} 处 | 148 |
| `camProgram.batchStructureChanged` | 纱线分配已改变，请重新勾选 | 151 |
| `camProgram.batchAll` | 全部路 | 152 |
| `camProgram.batchOdd` | 单数路 | 153 |
| `camProgram.batchEven` | 双数路 | 154 |
| `camProgram.knit` | 成圈 | 158 |
| `camProgram.tuck` | 集圈 | 159 |
| `camProgram.miss` | 不织 | 160 |
| `camProgram.cycleHint` | 点格子依次切换：成圈 → 集圈 → 不织。每行是一种针型，每列是一路。 | 161 |
| `camProgram.delete` | 删除三角… | 162 |
| `camProgram.cell` | 针型 {type} 第 {feed} 路：{operation} | 163 |
| `yarnLibrary.pending` | 正在分配 {name}。 | 35 |
| `yarnLibrary.assignHelp` | 点表格里的纱线名，换成这支纱线；点“+”加到这一路。 | 36 |
| `yarnLibrary.cancel` | 完成 | 37 |
| `yarnLibrary.rendererLimit` | 中心线路径预览；纱线之间的相对位置尚未标定。 | 38 |
| `yarnLibrary.addSlot` | 添加纱线 | 39 |
| `yarnLibrary.removeSlot` | 移除纱线 {number} | 40 |
| `yarnLibrary.pbrUnset` | 纯色 | 43 |
| `yarnLibrary.pbrSet` | PBR 已设置 | 44 |
| `yarnLibrary.pbrImport` | 导入贴图… | 45 |
| `yarnLibrary.pbrRepeatLength` | 物理重复长度 | 46 |
| `yarnLibrary.pbrReplace` | 替换贴图… | 48 |
| `yarnLibrary.pbrClear` | 清除 | 49 |
| `operationDemo.current` | 第 {row} 行 · 针位 {needle} · 针型 {type} | 178 |
| `operationDemo.cam` | 第 {feed} 路的三角 | 179 |
| `operationDemo.neighbor` | 针位 {needle}，针型 {type}，动作 {operation} | 181 |
| `operationDemo.unavailable` | 当前没有可用的机器预览。请设置有效的三角与排针；预览更新时演示暂不可用。 | 186 |

修改来源：任务书 §4.2–4.6（108–214 行）与参考 Main/Sheets/Yarns；旧机器词汇见 `translations.js:108–163`，旧分配提示见 35–40 行，演示旧字样见 178–186 行。新增菜单虽然只显示“+”，其 title/aria-label 仍需文字。`yarnLibrary.cancel` 从取消待分配改“完成”仍执行 `pendingYarnId: null`，行为不变。

`camProgram.clearRelaxedLength` 暂不改现值（清除放松长度）：新行菜单统一项使用 `camProgram.clearYarnLength`（清除纱长），依据输入模式调用对应现有 action。避免将已有明确区分的清除事件/反馈键混为一个。

### 3.2. 拟新增键（全部为提案）

来源映射：公共/任务栏/设置/机器与排针 = 任务书 §4.1–4.3/4.6、Main/Sheets；表格/批量 = §4.3、Main/Batch/BatchSheets；可织性 = §3.2/§4.4、M1 §3.2/§3.4、Sheets；求解/预览 = §4.3–4.4；纱线库 = §4.5、Yarns。所有计数、列表、日期、名称、目标长度均为动态占位符。

#### 公共、任务栏、设置、机器与排针

| 提案键名 | zh-CN |
|---|---|
| `common.done` | 完成 |
| `common.more` | 更多 |
| `common.unset` | 未填 |
| `common.increase` | 增加{label} |
| `common.decrease` | 减少{label} |
| `workspace.workbench` | 工作区 |
| `workspace.classic2d` | Classic 2D |
| `workspace.pbr25d` | PBR + 2.5D |
| `workspace.fabricTexture` | 面料纹理（实验） |
| `workspace.machineDescription` | 排针、三角、每路纱线和纱长；右侧是织成后的样子。 |
| `settings.interface` | 界面 |
| `settings.development` | 开发 |
| `settings.languageHelp` | 语言可选简体中文、繁體中文、English、Tiếng Việt。 |
| `machine.previewImmediate` | 右侧预览随即更新 |
| `machine.previewHelp` | 针距 {pitch} mm。针数、行数可填 5～500，越大求解越慢。 |
| `machine.invalidGauge` | 请输入 {min}～{max} 之间的有限数值（当前软件支持的机号范围）。 |
| `needleArrangement.summary` | 循环 {count} 针，用到针型 {types} |
| `needleArrangement.empty` | 还没有排针 |
| `needleArrangement.help` | 四段按顺序连成一个循环，如 11、22、33、44 → 11223344；每个数字是一根针的针型。改完点“确认排针”才生效，“撤回”清空排针。 |

#### 三角、每路纱线与纱长、批量面板

| 提案键名 | zh-CN |
|---|---|
| `camProgram.trackCount` | 针道数 |
| `camProgram.more` | 三角的更多操作 |
| `camProgram.deleteConfirmation` | 删除三角后，将清空三角及每路纱线分配和纱长设置。确定删除？ |
| `camProgram.feedYarnsTitle` | 每路纱线与纱长 |
| `camProgram.feedYarnsEmpty` | 新建三角后，这里按路列出纱线和目标纱长；纱线从“纱线库”选。 |
| `camProgram.feedColumn` | 路 |
| `camProgram.yarnColumn` | 纱线 |
| `camProgram.lengthTargetColumn` | 纱长 → 目标（{unit}） |
| `camProgram.modelSolvedColumn` | 模型求解 |
| `camProgram.addYarnToFeed` | 给第 {feed} 路加纱线 |
| `camProgram.assignmentMore` | 第 {feed} 路纱线 {yarn} 的更多操作 |
| `camProgram.removeYarn` | 移除纱线 |
| `camProgram.lastYarnCannotRemove` | 每路至少保留一支纱线。 |
| `camProgram.selectAllFeeds` | 勾选全部路 |
| `camProgram.quickSelect` | 快速勾选 |
| `camProgram.clearSelection` | 清除勾选 |
| `camProgram.selectFeedsFirst` | 先勾选路 |
| `camProgram.selectedFeeds` | 已勾选第 {feeds} 路 |
| `camProgram.batchButton` | 批量设置纱长… |
| `camProgram.batchButtonCount` | 批量设置纱长（{count} 路）… |
| `camProgram.solverDetail` | 求解详情 |
| `camProgram.assignmentLabel` | 第 {feed} 路 · 纱线 {yarn} · {name} |
| `camProgram.batchChooseYarn` | 选纱线 |
| `camProgram.batchChooseIntro` | 已勾选第 {feeds} 路，这几路用到的纱线 |
| `camProgram.batchChoiceLabel` | 纱线 · {name} |
| `camProgram.batchChoiceSummary` | {count} 路 · {mode} · 现在 {value} |
| `camProgram.batchMixedModeLabel` | 输入方式不同 |
| `camProgram.batchMultipleValues` | 多个值 |
| `camProgram.batchNoValue` | 未设置 |
| `camProgram.batchChooseHelp` | 一次设置一支纱线；没有它的路不改。 |
| `camProgram.batchNext` | 下一步：设置纱长 |
| `camProgram.batchSetLength` | 设置纱长 |
| `camProgram.batchBack` | ‹ 选纱线 |
| `camProgram.batchSummary` | 第 {feeds} 路 · {name} · 共 {count} 处 |
| `camProgram.batchNewLength` | 新纱长 |
| `camProgram.batchAfter` | 应用后 |
| `camProgram.batchTargetChange` | 第 {feed} 路 · 纱线 {yarn}：{before} → {after} |
| `camProgram.batchApplyFeeds` | 应用到 {count} 路 |
| `camProgram.batchModeHelp` | 只改纱长，不换纱线。勾选的路里输入方式不同时，在这里选一种，应用后这几路统一为它。 |
| `camProgram.batchResolveNotice` | 改了要重新求解纱长 |
| `camProgram.batchStep` | {step} / {total} |
| `camProgram.batchReason.NO_FEEDS` | 请先勾选要设置纱长的路。 |
| `camProgram.batchReason.INVALID_FEED` | 勾选的路已不存在，请重新勾选。 |
| `camProgram.batchReason.YARN_NOT_IN_FEEDS` | 这支纱线不在勾选的路中，请重新选纱线。 |
| `camProgram.batchReason.INVALID_LENGTH_INPUT_MODE` | 请选择一种输入方式。 |
| `camProgram.batchReason.INVALID_YARN_LENGTH` | 请输入有限正数的纱长。 |
| `camProgram.batchReason.INVALID_DRAFT_RATIO` | 请输入有限正数的牵伸倍率。 |
| `camProgram.batchReason.INVALID_EFFECTIVE_YARN_LENGTH` | 纱长与牵伸倍率得到的目标必须是有限正数，请检查输入。 |

#### 可织性检查、机台与工艺上限

| 提案键名 | zh-CN |
|---|---|
| `knittability.title` | 可织性检查 |
| `knittability.readOnly` | 只检查，不改织物 |
| `knittability.notChecked` | 未检查 |
| `knittability.notCheckedHelp` | 填好排针、新建三角后自动检查。 |
| `knittability.canKnit` | 可以织 |
| `knittability.noIssuesSummary` | 没有发现问题 · 循环 {needles} 针 × {feeds} 路，用到 {tracks} 个针道 |
| `knittability.warningsSummary` | 可以织，有 {warnings} 个提醒 |
| `knittability.errorsSummary` | 有 {errors} 个错误 |
| `knittability.errorsWarningsSummary` | 有 {errors} 个错误、{warnings} 个提醒 |
| `knittability.errorsHelp` | 循环 {needles} 针 × {feeds} 路。错误要先处理；提醒请确认是否有意。 |
| `knittability.highlighted.error` | 已在中间的三角里用红框标出。 |
| `knittability.highlighted.warning` | 已在中间的三角里用橙框标出。 |
| `knittability.severity.error` | 错误 |
| `knittability.severity.warning` | 提醒 |
| `knittability.severity.info` | 说明 |
| `knittability.locateCam` | 在三角里定位 |
| `knittability.editArrangement` | 改排针 |
| `knittability.editTrackCount` | 改针道数 |
| `knittability.editNeedleCount` | 改总针数 |
| `knittability.editFeederCount` | 改总路数 |
| `knittability.editMachineValues` | 改机台值 |
| `knittability.editLimits` | 改工艺上限 |
| `knittability.technicalDetails` | 技术详情 |
| `knittability.stat.maxConsecutiveTucks` | 连续集圈 |
| `knittability.stat.maxHeldCourses` | 连续不脱圈 |
| `knittability.stat.maxFloatNeedles` | 最长浮线 |
| `knittability.unit.feeds` | 路 |
| `knittability.unit.needles` | 针 |
| `knittability.limit` | 上限 {value} |
| `knittability.limitUnset` | 上限未填 |
| `knittability.limitExceeded` | 上限 {value} · 超出 |
| `knittability.settingsTitle` | 机台与工艺上限 |
| `knittability.settingsScope` | 只影响可织性检查，不改织物 |
| `knittability.machineGroup` | 机台 |
| `knittability.limitsGroup` | 工艺上限 |
| `knittability.machine.trackCount` | 针道数 |
| `knittability.machine.needleCount` | 总针数 |
| `knittability.machine.feederCount` | 总路数 |
| `knittability.limits.maxConsecutiveTucks` | 连续集圈最多 |
| `knittability.limits.maxHeldCourses` | 连续不脱圈最多 |
| `knittability.limits.maxFloatNeedles` | 最长浮线 |
| `knittability.limitLabel.maxConsecutiveTucks` | 连续集圈上限（路） |
| `knittability.limitLabel.maxHeldCourses` | 连续不脱圈上限（路） |
| `knittability.limitLabel.maxFloatNeedles` | 最长浮线上限（针） |
| `knittability.tracksSummary` | {count} 针道 |
| `knittability.needlesSummary` | {count} 针 |
| `knittability.feedsSummary` | {count} 路 |
| `knittability.positiveIntegerRequired` | 请输入正安全整数，或留空表示未填。 |
| `knittability.machineHelp` | 不填的项不检查。总路数检查假设三角配置沿各路依次循环，软件的路与生产口如何对应仍待工艺确认。 |
| `knittability.limitsHelp` | 按工艺要求填写。不填时只显示数值，不提醒；软件不设默认上限。机台值和上限随项目文件保存。 |
| `knittability.disclaimer` | 软件检查，不是工艺批准。 |
| `knittability.limitationsTitle` | 使用范围与局限 |
| `knittability.limitations.1` | 只检查单面针筒（没有针盘），只认 K、T、M。 |
| `knittability.limitations.2` | 机台只检查针道数、总针数整除和总路数整除；三角座实际能装哪些三角、每一路能否集圈、送纱方式等都没有检查。 |
| `knittability.limitations.3` | 总路数整除检查假设三角配置沿机器各路依次循环；软件的路与生产口如何对应仍待工艺确认。 |
| `knittability.limitations.4` | 连续集圈、连续不脱圈和浮线长度的工艺上限需要用户填写；不填时只报告数值。 |
| `knittability.limitations.5` | 检查不涉及纱线分配和目标纱长。 |
| `knittability.issue.MACHINE_CONFIG_INVALID.NEEDLE_TYPE_EXCEEDS_TRACKS` | 排针用到针型 {needleType}，但三角只有 {trackCount} 个针道。 |
| `knittability.issue.MACHINE_CONFIG_INVALID.OTHER` | 三角或排针设置不完整，暂时不能检查。 |
| `knittability.issue.FEED_WITHOUT_LOOPS` | 第 {feed} 路所有针都不织，这一路的纱线不会被任何针钩住。 |
| `knittability.issue.NEEDLE_TUCKS_WITHOUT_KNIT` | 针型 {needleType} 在整个循环里只集圈不成圈，集圈线圈会一直累积。 |
| `knittability.issue.NEEDLE_OUT_OF_WORK` | 针型 {needleType} 始终不升起，等于抽针，请确认是否有意。 |
| `knittability.issue.UNUSED_TRACKS` | 第 {tracks} 针道没有被排针用到，修改它们不会影响织物。 |
| `knittability.issue.IDENTICAL_TRACKS` | 针型 {first} 和针型 {second} 的三角完全相同，可以合成一个针型。 |
| `knittability.issue.CONSECUTIVE_TUCKS_OVER_LIMIT` | 针型 {needleType} 从第 {feed} 路起连续 {value} 路集圈，超过上限 {limit} 路。 |
| `knittability.issue.HELD_COURSES_OVER_LIMIT` | 针型 {needleType} 从第 {feed} 路起连续 {value} 路不脱圈，超过上限 {limit} 路。 |
| `knittability.issue.FLOAT_OVER_LIMIT` | 第 {feed} 路从第 {needle} 针起连续 {value} 针不织，超过上限 {limit} 针。 |
| `knittability.issue.TRACKS_EXCEEDED` | 排针用到最大针型号 {needleType}，需要至少 {needleType} 个针道，机器只有 {trackCount} 个。 |
| `knittability.issue.NEEDLE_COUNT_NOT_DIVISIBLE` | 总针数 {needleCount} 不能被排针循环 {cycleNeedles} 整除，针筒一圈会有一处接缝。 |
| `knittability.issue.FEEDER_COUNT_NOT_DIVISIBLE` | 总路数 {feederCount} 不能被三角循环 {cycleFeeds} 整除。这项检查假设三角配置沿机器各路依次循环；软件的路与生产口如何对应仍待工艺确认。 |
| `knittability.issue.MACHINE_VALUE_UNKNOWN` | 未检查：{fields}。 |

#### 求解状态、最终织物与演示

| 提案键名 | zh-CN |
|---|---|
| `yarnSolver.summary.pending` | 正在求解… |
| `yarnSolver.summary.machineError` | 机器配置错误，未求解 |
| `yarnSolver.summary.VALIDATED` | 纱长求解已收敛 {applied} / {required} |
| `yarnSolver.summary.PARTIAL` | 部分目标未应用 {applied} / {required} |
| `yarnSolver.summary.INVALID` | 目标未应用 |
| `yarnSolver.summary.DESIGN_PREVIEW` | 尚无求解结果 |
| `yarnSolver.tableHelp` | 只按模型几何求解，未经实机验证。点“模型求解”一格看可解范围和详情。 |
| `yarnSolver.pendingHelp` | 正在求解；没有新结果的格显示“—”。 |
| `yarnSolver.row.convergedApplied` | 已收敛且已应用 |
| `yarnSolver.row.unapplied` | 有求解结果，未应用 |
| `yarnSolver.row.failed` | 求解失败 |
| `simulation.front` | 正面 |
| `simulation.back` | 反面 |
| `simulation.zoom` | 缩放 |
| `simulation.structureLineTrial` | 结构线试验 |
| `simulation.structureLineTrialEnabled` | 结构线试验已开启 |
| `simulation.developmentOnly` | 开发版 |
| `simulation.more` | 最终织物的更多操作 |
| `simulation.emptyTitle` | 还没有三角和排针 |
| `simulation.updatingWithPrevious` | 正在按新设置更新…（下方为修改前的预览） |
| `simulation.updating` | 正在按新设置更新… |

#### 纱线库、材质迁移、PBR 跳转

| 提案键名 | zh-CN |
|---|---|
| `yarnLibrary.newName` | 新纱线 |
| `yarnLibrary.newNameNumbered` | 新纱线 {number} |
| `yarnLibrary.inUseFeeds` | {count} 路在用 |
| `yarnLibrary.unused` | 未使用 |
| `yarnLibrary.listHelp` | {count} 支纱线。点一支查看和修改；“分配到路”后回到三角座 / 排针页选位置。 |
| `yarnLibrary.detailSummary` | 分类 {category} · 更新于 {time} · {usage} |
| `yarnLibrary.usedAtFeeds` | 第 {feeds} 路在用 |
| `yarnLibrary.assignToFeeds` | 分配到路… |
| `yarnLibrary.more` | 纱线的更多操作 |
| `yarnLibrary.deleteMenu` | 删除纱线… |
| `yarnLibrary.deleteConfirmation` | 确定删除纱线“{name}”？ |
| `yarnLibrary.deleteInUseHelp` | 正在使用的纱线不能删除，先在三角座 / 排针页换掉或移除。 |
| `yarnLibrary.basicInfo` | 基本信息 |
| `yarnLibrary.categoryHelp` | 分类可选 T、CD、N、OP、OTHER。 |
| `yarnLibrary.appearance` | 外观 |
| `yarnLibrary.previewImmediate` | 各页预览随即更新 |
| `yarnLibrary.fallbackColor` | 纯色 / 回退颜色 |
| `yarnLibrary.colorInvalid` | 请输入有效的 CSS 颜色 |
| `yarnLibrary.pbrMaps` | PBR 贴图 |
| `yarnLibrary.map.baseColor` | 颜色 |
| `yarnLibrary.map.normal` | 法线 |
| `yarnLibrary.map.roughness` | 粗糙度 |
| `yarnLibrary.map.height` | 高度 |
| `yarnLibrary.map.ambientOcclusion` | 遮蔽 |
| `yarnLibrary.map.metallic` | 金属度 |
| `yarnLibrary.appearanceHelp` | 有颜色贴图时贴图优先；纯色同时用于 Classic 2D 的纯色显示。物理重复长度是贴图沿纱线方向重复一次的实际长度。 |
| `yarnLibrary.usageTitle` | 在哪些路使用 |
| `yarnLibrary.usageRow` | 第 {feeds} 路 · 纱线 {number} |
| `yarnLibrary.goToMachine` | 去三角座 / 排针 |
| `pbr.materialLocation` | 纱线材质在 Classic 2D 的纱线库里修改。 |
| `pbr.goToYarnLibrary` | 去纱线库 |

#### 新增键的使用界限

- `STALE_ASSIGNMENT_STRUCTURE` 不另加同义键，映射到拟修改的 `camProgram.batchStructureChanged`。其余七个失败码逐项列在 `camProgram.batchReason.*`；不会把错误码原样放进界面。
- `MACHINE_CONFIG_INVALID` 的 `CAM_MISSING` / `ARRANGEMENT_EMPTY` 走“未检查”，不新增不可到达的错误文案。`OTHER` 的原始错误仅进入 `knittability.technicalDetails` 展开区。
- 演示控件硬编码 `Feed`（`machineOperationDemo.js:28`）复用提案 `camProgram.feedColumn`；硬编码 `Type`（78、90 行）复用拟修改的 `camProgram.type`。已翻译动作标签继续复用 `camProgram.knit/tuck/miss`，不复制域逻辑。
- `simulation.updating` 与 `simulation.updatingWithPrevious` 分别对应没有旧图、保留旧图的真实状态；无旧图时不宣称“下方为修改前的预览”。
- 六类 PBR 贴图名称来自 `src/yarnTexture/yarnScanTexture.js:91–96`，参考只画出五类也不能遗漏现有 metallic。图片文件名与用户纱线名原样显示，不做词条。
- `yarnLibrary.newNameNumbered` 的序号/空格为执行提案；默认名已存在时依任务书加序号。不翻译或重命名已有资产。
- `common.increase/decrease` 的 `{label}` 接已翻译字段名；机号校验文案只在 UI 层本地化，`domain/machineGauge.js:8–9` 的原错误不改。
- `camProgram.batchTargetChange` 为同一路同一纱线 id 重复出现的多槽情形保留槽序号；脚注/按钮中的“路”按受影响去重路数，“处”按 changes 个数，见 D7 待裁定。

### 3.3. 可复用而不改的现有键

下表列出本任务仍会使用的主要现有键及完整 zh-CN。保留键，不为相同功能另起名称；这些不是“新增”。

| 现有键 | zh-CN | 基线行 |
|---|---|---|
| `machine.previewSettings` | 机器与预览 | 3 |
| `machine.previewNeedles` | 预览针数 | 4 |
| `machine.previewCourses` | 预览行数 | 5 |
| `machine.needlePitch` | 针距 | 56 |
| `newProject.cancel` | 取消 | 7 |
| `simulation.machineNotConfigured` | 还没有三角和排针设置。在左侧“三角座 / 排针”页设置后，这里显示最终织物。 | 8 |
| `pbr.machineNotConfigured` | 还没有三角和排针设置。请先在 Classic 2D 的“三角座 / 排针”页设置。 | 9 |
| `taskbar.title` | 针织实验室（单面布） | 11 |
| `taskbar.logoAlt` | 公司 logo | 12 |
| `taskbar.new` | 新建 | 13 |
| `taskbar.import` | 导入 | 14 |
| `taskbar.export` | 导出 | 15 |
| `taskbar.settings` | 设置 | 16 |
| `taskbar.fullscreen` | 全屏 | 17 |
| `settings.language` | 语言 | 18 |
| `settings.title` | 设置 | 92 |
| `settings.invertScroll` | 反转滚轮 | 93 |
| `workspace.navigation` | 工作区入口 | 19 |
| `workspace.machine` | 三角座 / 排针 | 20 |
| `workspace.yarns` | 纱线库 | 21 |
| `yarnLibrary.search` | 搜索纱线名称 | 22 |
| `yarnLibrary.category` | 分类 | 23 |
| `yarnLibrary.all` | 全部分类 | 24 |
| `yarnLibrary.name` | 名称 | 25 |
| `yarnLibrary.sort` | 排序 | 26 |
| `yarnLibrary.sortName` | 名称 A–Z | 27 |
| `yarnLibrary.sortUpdated` | 更新时间（新→旧） | 28 |
| `yarnLibrary.updated` | 更新时间 | 29 |
| `yarnLibrary.add` | 新增纱线 | 30 |
| `yarnLibrary.delete` | 删除 | 33 |
| `yarnLibrary.empty` | 没有匹配的纱线。 | 34 |
| `yarnLibrary.nameRequired` | 请输入纱线名称。 | 41 |
| `yarnLibrary.inUse` | 该纱线正在被使用，无法删除。 | 42 |
| `yarnLibrary.pbrRepeatInvalid` | 请输入大于 0 的毫米数，或留空。 | 47 |
| `yarnLibrary.pbrHelp` | 一次选择一组 PNG / JPG / WebP；按 BaseColor / Albedo / Diffuse、Normal、Roughness、Height / Displacement、AO、Metallic / Metalness 识别，允许缺图。 | 50 |
| `yarnLibrary.pbrImportFailed` | PBR 导入失败，请选择有效图片。原材质已保留。 | 51 |
| `yarnLibrary.pbrUnrecognized` | 未识别到 PBR 图片，请检查文件名。原材质已保留。 | 52 |
| `yarnLibrary.pbrAmbiguous` | 同一贴图类型包含多个文件，请每种类型只选择一张。原材质已保留。 | 53 |
| `needleArrangement.apply` | 确认排针 | 104 |
| `needleArrangement.after` | 最终织物 | 106 |
| `camProgram.yarnLength` | 纱长 | 117 |
| `camProgram.invalidYarnLength` | 未保存：请输入有限正数，或清除目标。原目标保持不变。 | 119 |
| `camProgram.yarnLengthCleared` | 目标已清除 | 122 |
| `camProgram.relaxedLength` | 放松实测长度 | 127 |
| `camProgram.draftRatio` | 牵伸倍率 | 128 |
| `camProgram.draftRatioUnit` | 倍 | 129 |
| `camProgram.weavingReferenceLength` | 织造状态参考长度 | 130 |
| `camProgram.lengthInputIncomplete` | 长度输入未完成 | 131 |
| `camProgram.invalidLengthFact` | 未保存：请输入有限正数，或使用对应的清除按钮。原值保持不变。 | 132 |
| `camProgram.clearRelaxedLength` | 清除放松长度 | 133 |
| `camProgram.clearRelaxedLengthForYarn` | 清除第 {feed} 路第 {yarn} 根纱线的放松实测长度 | 134 |
| `camProgram.relaxedLengthCleared` | 放松实测长度已清除 | 135 |
| `camProgram.clearDraftRatio` | 清除牵伸倍率 | 136 |
| `camProgram.clearDraftRatioForYarn` | 清除第 {feed} 路第 {yarn} 根纱线的牵伸倍率 | 137 |
| `camProgram.draftRatioCleared` | 牵伸倍率已清除 | 138 |
| `camProgram.batchYarnLength` | 批量设置纱长 | 142 |
| `camProgram.batchInvalidValue` | 未修改任何纱线：请输入有限正数。 | 149 |
| `camProgram.batchApply` | 应用 | 156 |
| `camProgram.operations` | 机器动作 | 157 |
| `yarnSolver.title` | 目标纱长求解 | 57 |
| `yarnSolver.target` | 目标 | 58 |
| `yarnSolver.solved` | 模型求解值 | 59 |
| `yarnSolver.status` | 求解状态 | 60 |
| `yarnSolver.applied` | 是否应用 | 61 |
| `yarnSolver.reason` | 原因 / 模型范围 | 62 |
| `yarnSolver.yes` | 已应用 | 63 |
| `yarnSolver.no` | 未应用 | 64 |
| `yarnSolver.notSet` | 未设置目标 | 65 |
| `yarnSolver.noResult` | 当前参数尚无求解结果，目标未应用 | 66 |
| `yarnSolver.noCurrentStatus` | 尚无当前结果 | 67 |
| `yarnSolver.error` | 求解失败：{message} | 68 |
| `yarnSolver.reason.UNREACHABLE_TARGET` | 目标超出当前模型可解范围 | 69 |
| `yarnSolver.reason.MAX_ITERATIONS` | 达到迭代上限，未在容差内收敛 | 70 |
| `yarnSolver.reason.PATH_NOT_APPLIED` | 求解路径未能应用到当前预览 | 71 |
| `yarnSolver.range` | 模型可解范围（非实际工艺范围） | 72 |
| `yarnSolver.modelOnly` | 仅模型几何求解，未经实机验证。未应用的求解值为候选值，不是当前模拟纱长。 | 73 |
| `yarnSolver.preview.VALIDATED` | 全部参与求解的目标已收敛并应用。 | 74 |
| `yarnSolver.preview.PARTIAL` | 部分目标未应用；对应纱线显示基础路径。 | 75 |
| `yarnSolver.preview.INVALID` | 目标未应用；基础预览不能用于确认目标纱长。 | 76 |
| `yarnSolver.preview.DESIGN_PREVIEW` | 基础设计预览，尚无完整目标验证结果。 | 77 |
| `simulation.flip` | 翻面 | 165 |
| `simulation.zoomOut` | 缩小 | 166 |
| `simulation.zoomIn` | 放大 | 167 |
| `simulation.fit` | 适配 | 168 |
| `simulation.yarnView` | 查看纱线 | 170 |
| `simulation.allYarns` | 全部纱线 | 171 |
| `operationDemo.outsideCanvas` | 关联路径超出当前画布范围，无法定位；请查看其他预览行。 | 169 |
| `operationDemo.title` | 机器动作演示 | 172 |
| `operationDemo.row` | 预览行 | 173 |
| `operationDemo.needle` | 针位 | 174 |
| `operationDemo.previous` | 上一步 | 175 |
| `operationDemo.next` | 下一步 | 176 |
| `operationDemo.focus` | 定位当前针位 | 177 |
| `operationDemo.neighbors` | 针位 / 针型 / 动作 | 180 |
| `operationDemo.logicalHint` | 按预览行、针位递增逐步读取 K/T/M；此为逻辑顺序，不表示圆机转动或针的物理运动。 | 182 |
| `operationDemo.pathHint` | 青色：当前行路径；琥珀色：端点关联当前针位的路径段，并非该动作的独占路径。高亮遵循当前纱线筛选。 | 183 |
| `operationDemo.pathCount` | 当前纱线筛选：本行 {total} 段，关联针位 {selected} 段。 | 184 |
| `operationDemo.noAssociatedPath` | 没有端点关联此针位的可见路径段；K/T/M 逻辑动作仍然有效。 | 185 |

尤其：

- 求解详情复用 `yarnSolver.*` 的原说明；新的状态胶囊另有计数，不能直接复用旧 `yarnSolver.preview.*` 句子。原反馈组件目前还由 `pbrWorkbench.js:68–69` 使用，不因 Classic 表格搬迁而删除词条。
- 主表“模型求解”与详情“模型求解值”有明确文字差别，因此新列名 `camProgram.modelSolvedColumn`，保留 `yarnSolver.solved`。
- `simulation.machineNotConfigured` 原文保留（任务书明确要求），空态另加标题而不把说明替换为 Empty 画板的简写。
- `KNITTABILITY_LIMITATIONS` 五条原文（`singleJerseyKnittability.js:21–26`）进入四语键；zh-CN 逐句保留，不抄 Sheets 的缩写。
- 分类代码 `T/CD/N/OP/OTHER` 是现存选项值（`domain/yarnLibrary.js:3`，`views/yarnLibrary.js:116–118`），四语页面均保留代码，未另造中文分类含义。

### 3.4. 拟删除键

**无。** 本轮不申请删除任何现存 i18n 键。旧批量输入方式拒绝路径、旧批量 API 与相应验证按任务书保留；Classic 界面不再调用不代表可以顺手删除词条。旧界面退出后不再显示但保留定义的键包括 `yarnLibrary.edit/save`、`camProgram.batchFilter/batchSelect/batchSelectAssignment/batchCount/batchNoTargets/batchTargetsChanged/batchSelected/batchMixedLengthModes/batchLengthModeChanged`。不得因为这些保留定义含 Feed 而误判为“可见文字”违规，检查应渲染新 UI 再断言。

## 4. 拟删除 CSS 规则与共享规则保留边界

### CSS 清点口径

只删除下表明列且经批准的旧规则；新规则在现有 iOS 段增加，以 `[data-ui="ios"]` 开头。专属旧规则须在对应页面迁移完成、旧模板不再消费后删除；U-2 不提前删 U-3 仍在使用的纱线库 / PBR 材质样式。保留 ID 与锚点不等于必须保留旧皮肤。组合选择器按说明拆除单个分支，不能删除同一行的共享分支。

表中检查代号：

- C = `scripts/validate-central-stitch-toolbar.mjs`，直接读 CSS 于34行；40–49 检查旧全局颜色，76–78 检查新建 dialog 的 margin:auto。
- N = `scripts/validate-needle-arrangement.mjs`，240行读 CSS；241检查排针根选择器，242禁止已删 message，243–246检查预览单栏 grid。
- E = `scripts/validate-single-jersey-cam-editor.mjs`，492行读 CSS；750–804检查 machine/cam/grid/legend 样式。
- W = `scripts/validate-workspace-mode.mjs`，52行读 CSS；66–68检查 workspace 隐藏规则及 machine 根样式。
- Z = `scripts/validate-simulation-wheel-performance.mjs`，19行读 CSS；55–63检查共享 transform-origin:0 0。
- G = `scripts/validate-code-guide.mjs`，340–365检查 guide 样式。
- F = `scripts/validate-single-face-ui-labels.mjs`，8行读 CSS；10–12 字体，131–135 禁止伪3D，142 禁止已删 resize-repeat。
- S = `scripts/validate-single-only.mjs:31–43`，CSS 是 legacy runtime token 扫描对象。

`rg -n 'styles\\.css' scripts` 找到的直接读取者就是以上 8 份；不存在“只核对名字含 UI 的脚本”的假设。下面“无专属直接断言”不表示可绕过 F/S 的全文件扫描，也不表示相关 DOM 检查可删除。

### U-2 拟删除专属规则

| 基线行号范围 | 选择器（完整规则；逗号项均列出） | 读取 / 迁移限制 |
|---|---|---|
| 39–81 | `#taskbar`、`#taskbar button`、`.site-brand`、`.site-logo`、`.site-title`、`.taskbar-buttons` | 旧任务栏皮肤；无专属直接 CSS 断言 |
| 83–100 | `.language-control`、`.language-select` | 设置面板旧皮肤；language-switching:77 对模板 `language-select` 字面值的读取另需迁移或保留 |
| 102–129 | `.taskbar-buttons > button`、`.taskbar-buttons button.open`、`.fabric-mode-controls`、`.fabric-mode-controls .btn`、`.fabric-mode-controls .btn.selected` | 全部归任务栏分段/按钮 |
| 168–169 | `.workbench-mode-controls`、`.workbench-mode-controls .selected` | 全部归任务栏工作区分段 |
| 199，仅此行 | `#taskbar`（位于 max-width:1000px 媒体规则） | **保留198、200–201**：同一媒体块仍给 PBR sidebar 290px，不得整块删除 |
| 359–378 | `.machine-gauge-control`、`.machine-gauge-control input`、`.machine-needle-pitch` | machinePreviewSettings 旧皮肤，保留输入动作与锚点 |
| 416–441 | `.panzoom-controls`、`.panzoom-controls button`、`.panzoom-controls .yarn-length-sim-action`、`.panzoom-controls input[type="range"]` | 搜索 src 仅 Classic 缩放条使用；动作与比例不改 |
| 449–451 | `#settings-modal` | 用 scoped 原生 dialog 样式替换 |
| 667–700 | `#taskbar`、`#taskbar .site-brand`、`#taskbar .site-logo`、`#taskbar .site-title`、`#taskbar .taskbar-buttons > button`、`#taskbar .btn:hover`、`#taskbar .btn:focus-visible` | 旧任务栏第二层覆盖，须和39–81一起清理 |
| 729–732 | `#taskbar .button-image`、`#sim-controls .button-image` | 两处均改用 iosIcons；全局 `.button-image` 725–727保留给下载和调试 |
| 757–763 | `.cam-program-cell .symbol-preview-image` | 仅 Cam 格图标；不代表删除 knit/slip/tuck 资源 |
| 765–829 | `#needle-arrangement-bar`、`#needle-arrangement-bar h2`、`.needle-arrangement-inputs`、`.needle-arrangement-input`、`.needle-arrangement-combined`、`#needle-arrangement-bar .btn`、`#needle-arrangement-bar .btn:disabled` | N:241，新 scoped 根规则可保留同 id；N 模板检查另迁移；输入四框行为不改 |
| 831–902 | `#single-jersey-cam-editor`、`.cam-program-header`、`.cam-program-header h2`、`.cam-program-header p`、`.cam-program-cycle-hint`、`.cam-program-empty .cam-program-header`、`.cam-program-dimensions`、`.cam-program-legend`、`.cam-program-dimensions label`、`.cam-program-dimensions input` | E:754–780；新壳仍须无旧固定高度 cap，滚动职责跟三栏布局核对 |
| 904–936 | `.cam-yarn-length-batch`、`.cam-batch-feedback`、`.cam-feed-yarn-lengths input[type="checkbox"]`、`.cam-yarn-length-batch input`、`.cam-yarn-length-batch select` | 旧单步批量表单及逐槽选择退场；其行为断言需按已批准清单迁至新的按路两步流程 |
| 938–970 | `.cam-program-legend > span`、`.cam-program-legend .symbol-preview-image`、`.cam-program-delete` | E:760–804，含**固定数值断言**；见 Q2，不得自行放宽 |
| 972–1011 | `.cam-program-grid-scroller`、`.cam-program-grid`、`.cam-program-grid th`、`.cam-program-grid .cam-feed-header`、`.cam-feed-select`、`.cam-feed-select input` | E:757–784；路选择移到每路表，Cam格滚动约束保留等价检查 |
| 1013–1044 | `.cam-feed-yarn-lengths`、`.cam-feed-yarn-lengths label`、`.cam-feed-yarn-slot`、`.cam-feed-yarn-lengths .cam-yarn-length-mode`、`.cam-yarn-length-mode select`、`.cam-yarn-derived-length`、`.cam-yarn-derived-length output`、`.cam-yarn-solver-status`、`.cam-feed-yarn-assignment` | 旧表头内嵌纱线位编辑搬入独立表；DOM依赖包括旧组件自己的 closest/querySelector，必须一起迁走 |
| 1045–1059 | `.cam-feed-yarn-name`、`.cam-feed-yarn-remove`、`.cam-feed-yarn-add`、`.cam-feed-yarn-remove:disabled` | 每路纱线表替换 |
| 1061–1078 | `.cam-feed-yarn-lengths input`、`.cam-yarn-length-unit` | 每路纱线表替换 |
| 1080–1111 | `.cam-program-cell`、`.cam-operation-k`、`.cam-operation-t`、`.cam-operation-m`、`.cam-program-cell:hover`、`.cam-program-cell:focus-visible` | 保留 K/T/M 行为、顺序、原图标资源，仅皮肤和错误定位外框更新 |
| 1113–1122 | `#sim-pane`、`#sim-container`（后段颜色/边框覆盖） | 以 scoped 新预览皮肤接替；289–304原结构/鼠标规则保留；不改 host id |
| 1140–1151 | `.simulation-preview-panel h2` | 原深色标题条改标题+分段+菜单 |
| 1160–1172 | `.simulation-yarn-view`、`.simulation-yarn-view select`、`.simulation-yarn-view p` | 查看纱线菜单与脚注重新布局；读取真实结果、不可用条件不变 |
| 1207–1224 | `#sim-controls`、`#sim-controls button.btn`、`#sim-controls button.btn.solid`、`#sim-controls button.btn:hover` | 用浮动缩放胶囊替换，维持既有缩放 action |
| 1244–1249 | `.operation-demo-toggle` | 顶部复选框变 ⋯ 菜单的 menuitemcheckbox；演示控件和 overlay 样式另保留 |
| 1548–1571 | `#machine-preview-settings`、`#machine-preview-settings h2`、`#machine-preview-settings label`、`#machine-preview-settings input`、`#machine-preview-settings .machine-needle-pitch` | 左栏机器卡片替换，参数验证不动 |
| 1572–1585 | `#new-project-dialog`、`#new-project-dialog::backdrop`、`#new-project-dialog h2`、`#new-project-dialog p`、`.new-project-actions` | C:76–78；新 scoped dialog 规则仍须明确 margin:auto，保留 id |
| 1586，只有一个选择器分支 | `.simulation-empty-state` | 原行 `.simulation-empty-state, .pbr-empty-state { … }` 只去前一分支，完整保留 `.pbr-empty-state { … }` 声明给未迁移 PBR；Classic 空状态用新 scoped 规则 |

以上各区间内空行无功能意义；未列在区间内的规则不因“邻近”自动删除。声明重写必须在同一步添加对应 scoped 新规则，避免先删皮肤后补样式的中间提交。

### U-3 拟删除专属规则

| 基线行号范围 | 选择器 | 限制与依赖 |
|---|---|---|
| 184–192 | `.pbr-material-editor`、`.pbr-material-editor h3`、`.pbr-material-editor select`、`.pbr-fallback-color`、`.pbr-fallback-color input`、`.pbr-workbench-sidebar .yarn-pbr-controls`、`.pbr-workbench-sidebar .yarn-pbr-controls > *`、`.pbr-workbench-sidebar .yarn-pbr-help`、`.pbr-workbench-sidebar .yarn-pbr-repeat-length` | U-3 材质编辑器迁到纱线库后才删；PBR预览/摘要/性能控件样式不删 |
| 203–217 | `#yarn-library-workspace`、`#yarn-library-workspace h2` | 列表+详情布局重新建立，保留 workspace id 与隐藏语义 |
| 218–235 | `.yarn-library-toolbar`、`.yarn-asset-form`、`.yarn-assignment-notice`（组合容器规则）；`.yarn-library-toolbar input`、`.yarn-asset-form input`、`.yarn-library-toolbar select`、`.yarn-asset-form select` | U-2后旧纱线库仍用 yarnAssignmentNotice，所以整体延后到U-3 |
| 236–247 | `.yarn-library-list`、`.yarn-library-table`、`.yarn-library-table th`、`.yarn-library-table td`、`.yarn-library-table th:nth-child(2)`、`th:nth-child(3)`、`th:nth-child(4)` | 旧表改380px列表与详情 |
| 248–268 | `.yarn-asset-name`、`.yarn-pending`、`.yarn-asset-actions details`、`.yarn-asset-actions summary`、`.yarn-asset-actions .yarn-asset-form`、`.yarn-asset-actions .yarn-asset-form input`、`.yarn-asset-title`、`.yarn-asset-title .yarn-asset-name` | 选择详情与待分配状态分离；点击列表不再直接分配 |
| 269–276 | `.yarn-pbr-status`、`.yarn-pbr-controls`、`.yarn-pbr-repeat-length`、`.yarn-pbr-repeat-length input`、`.yarn-pbr-preview`、`.yarn-pbr-help`、`.yarn-pbr-maps`、`.yarn-pbr-maps li` | 无专属直接CSS断言；`validate-path-uv-yarn-texture.mjs:452–455` 读模板 `yarn-pbr-controls`、`yarn-pbr-maps` 字面值，迁至新位置/类名的同义断言 |
| 277–281 | `.yarn-assignment-notice`、`.yarn-assignment-notice > span`、`.yarn-assignment-notice .btn`、`.yarn-library-hint`、`.yarn-library-error` | 同时确认 U-2 每路表和 U-3 纱线库均不再消费旧类；错误仍显示在详情顶部 |

### 保留的共享 / 行为规则，不列入删除白名单

| 基线位置 | 必须保留的内容 | 实际依赖与原因 |
|---|---|---|
| 8–31、638–665 | body / #site 基础布局与旧全局变量 | 未迁移 PBR、下载、调试和 guide 继续消费；C:40–49仍读旧颜色。新增 iOS 页面用 scoped tokens，不改全局配色冒充迁移 |
| 131–167、1318–1329 | workspace-hidden、workspace-panel.workspace-hidden、yarn-library-active / pbr-workbench-active / fabric-texture-active 的隐藏与定位规则 | 隐藏的 Classic 画布仍需 mounted/measurable；W:66–68。布局改造须保留该事实。不得删除 display:flex + position:absolute + visibility:hidden + pointer-events:none 的行为而只写 display:none |
| 170–183、193–197、200 | PBR 根/工具栏/预览/侧栏/状态/摘要和响应式 | §4.5只改材质入口，不迁移整个PBR；198–201媒体块不可整体删 |
| 289–304、334–349、734–755 | sim/chart/machine容器的基本结构和鼠标语义 | 采用保留既有壳并在ios范围覆盖的方案；E/W检查 machine 结构；如日后要删这些结构规则，须新增具体批准条目，不自动包含在本表 |
| 306–332、1153–1158 | `.sim-transform-group`、`.top`、`.mid`、`.bottom`、`.mirrored > canvas`、`.sim-transform-group > canvas`、`.simulation-preview-canvas` | Classic与PBR共用，Z:55–63；PBR模板54–61实际使用。变换原点、canvas定位与层叠影响渲染，不属于可删旧皮肤 |
| 351–357 | `.symbol-preview-image` 基础规则 | 原K/T/M SVG继续复用；专属尺寸规则仅按批准迁移，不为删除旧UI误删资源/显示基础 |
| 380–403 | `.yarn-performance-control` 及 select / disabled | texturePerformanceControls 仍在PBR，锚点 yarn.performance保留 |
| 405–408、480–486 | `.range-value`、`.grabbing`、`.grab` | 非本次专属迁移清单；不因暂时未发现使用而扩大清理范围 |
| 458–472 | `.gutter`、`.gutter.gutter-horizontal`、`.gutter.gutter-vertical` | Q1待裁定，保留现有Split可拖动语义前不得删 |
| 494–630、1226–1230 | code-guide覆盖层全部规则，以及 `.modal, .code-guide-drawer` 的共享颜色 | §4.6不迁移guide/导出；G:340–365直接保护guide |
| 706–727 | `.modal input/select`、`button.btn.solid`、`button.btn:hover`、`.button-image` | 下载/调试仍使用 uiButton；base.css 中btn/modal基础同样不能顺手删 |
| 1124–1138 | `.simulation-preview-grid`、`.simulation-preview-panel` | 新布局可保留这一层；N:243–246直接保护单栏预览，画布层次不改 |
| 1174–1183 | `.machine-execution-error` | `runSimulation.js:186–191` 与既有host错误容器协议保留；可新增scoped外观覆盖 |
| 1185–1205 | `.yarn-solver-feedback` 及 table/th/td/caption、`.yarn-solver-summary` | **PBR仍调用旧反馈模板**，pbrWorkbench.js:68–69；Classic不显示旧大表不等于可删共享文件/样式 |
| 1232–1242、1251–1300 | 演示面板、步进、读数、cam/neighbor chips与提示（排除拟删1244–1249 toggle） | §4.3要求沿用operationControls；可给控件补ios类并scoped覆盖，步进含义不改 |
| 1302–1315 | operation-preview-overlay与路径 stroke / opacity / mirrored规则 | 位于受保护画布层次内，属于显示结果；不能当旧控件皮肤删 |
| 1332–1545 | 现有iOS token/组件/响应式/动效 | 被禁止改动的fabricTextureWorkbench实际消费；新增规则须限定新页面，不改变这些共享规则从而间接破坏纹理页 |
| 1586的PBR分支 | `.pbr-empty-state` | PBR空状态仍需居中显示；只可拆掉Classic分支 |

### 旧检查不能一概当选择器改名

1. E:750–804中，750–784主要是布局/滚动位置检查；新布局若仍检查同样的无固定高度、可滚动、min-height:0，可按 §5.1①迁移读取位置。**785–798存在旧尺寸具体数值**，不是仅改选择器，见Q2。
2. C:40–49仍对未迁移页面的全局色 token 有效。本方案保留它们，并由新增classic2d-ios-ui检查新scoped配色；不要把保留旧全局变量误报为新UI仍深灰。若要修改这些旧颜色断言，须先确认其保护对象，不在本分工中批准。
3. N:241可迁移到scoped排针根规则；243–246保留单栏预览格，与外部三栏不是同一层。Z的transform-origin断言不迁移、不削弱。
4. G的guide badge固定定位与drawer margin断言保留。F的中文字体/无伪3D与S的退役路径扫描保留。

## 5. 每个视图文件的处理及新文件名

下列是拟实施结构，避免将UI表格、批量面板和机器规则揉到一个文件；原入口能保留即保留。文件名是待批准的计划，U-0没有创建这些文件。

| 现文件与实际入口 | 处理 | 拟文件与边界 |
|---|---|---|
| `src/views/view.js:18` | 重写布局壳，保留路由组合 | 原文件；Classic机器区分左栏与中间，右侧仍挂simulationView；yarnLibraryWorkspace、PBR、fabricTexture与guide调用保留。暂不新增另一个顶层视图入口 |
| `src/views/taskbar.js:9,69` | 重写 | 原文件继续导出 taskbar/newProjectDialog；分段、五按钮、原生新建框迁iOS，现有动作不复制 |
| `src/views/needleArrangementBar.js:20,65` | 重写模板 | 原文件保留 machinePreviewSettings/needleArrangementBar；4输入框、合成、确认/撤回与已应用标记；复用解析/机号验证/5–500规范化 |
| `src/views/singleJerseyCamProgramEditor.js:421` | 拆分 | 原文件仅Cam尺寸、K/T/M网格、空态、图例和菜单；现210–336逐纱线位编辑/旧批量表单移出。新增 `src/views/feedYarnTable.js` 做每路表；新增 `src/views/yarnLengthBatchSheet.js` 做两步批量面板。旧逐槽Map选择机制随新按路机制替换，不并行留下第二套UI |
| `src/views/settingsModal.js:7` | 重写 | 原文件原生dialog，第一行语言、反转滚轮、调试；close/cancel同步showSettings并返焦，不复制新状态字段 |
| `src/views/yarnLibrary.js:151` | 重写，内部材质编辑复用 | 原文件列表+详情+选择态；现22–94的importPbr/yarnPbrControls/yarnAppearanceEditor逻辑在同文件内部改为所选asset详情调用，不再由PBR渲染，避免两份导入/颜色验证。yarnAssignmentNotice改为每路表提示条可复用出口；无需新建第二个材质编辑器文件 |
| `src/views/pbrWorkbench.js:20` | 局部修改，其余不动 | 原文件仅按§4.5移除yarnAppearanceEditor调用与import，加入说明+跳转入口；texturePerformanceControls、长度摘要、预览canvas和事件隔离保持 |
| `src/views/yarnLengthSolverFeedback.js:9,37` | 不动（保留共享模块） | 原文件getYarnLengthFeedbackRows供新表/详情复用；旧yarnLengthSolverFeedback仍供PBR的二维长度摘要。Classic调用点在runSimulation删除；不得删整个文件 |
| `src/views/machineOperationDemo.js:10,97,114` | 局部重写壳/文案 | 原文件保留operationControls步进算法、operationPreviewOverlay输出；开启项移最终织物菜单，控件移预览下方；Feed/Type/KTM可见展示按任务书国际化，不变更操作数据与SVG路径 |
| `src/views/texturePerformanceControls.js:14` | 不动 | PBR现用控件，保留性能action与yarn.performance锚点 |
| `src/views/uiButton.js:28` | 不动 | 下载、调试仍import；任务栏/Classic改用已有 `src/ui/iosIcons.js` 扩充的图标，不删除这个旧公共模块 |
| `src/views/downloadModal.js:7` | 不动 | 任务书明确不改导出弹窗样式；继续使用旧modal/btn和uiButton |
| `src/views/debugPane.js:91` | 不动 | 任务书明确不改调试面板样式；继续使用uiButton |
| `src/views/fabricTextureWorkbench.js:575` | 不动，禁止修改 | §2禁止路径；共用iOS CSS不能因新页面而改变它的布局/组件 |

拟新增视图还包括：

| 新文件 | 唯一职责与复用约束 |
|---|---|
| `src/views/knittabilityPanel.js` | 输入引用缓存、调用既有checkSingleJerseyKnittability、结论/问题/统计/局限、触发定位；不复制机器执行判定 |
| `src/views/knittabilitySettingsSheet.js` | 六个可空正整数控件的原生dialog，调用新settings action；空/非法规则来自领域校验 |
| `src/views/yarnLengthDetailsSheet.js` | 单个路/纱线位的目标、当前求解结果、可解范围和技术详情；结果来自getYarnLengthFeedbackRows，不另算或缓存旧结果 |

以上合计拟新建5个视图：feedYarnTable、yarnLengthBatchSheet、knittabilityPanel、knittabilitySettingsSheet、yarnLengthDetailsSheet；不拟删除任何现有src/views文件。具体helper可留在这些职责文件内，不引入新并行入口。

视图目录之外仍必须处理：`src/components/runSimulation.js:108–241` 的最终织物外层模板与演示局部UI状态；`src/index.js:59–68` 的Split仅在Q1裁定后动；`src/ui/iosIcons.js`按任务书扩图标。`src/events/closeModals.js:3–10`当前只在#site指针事件时把showSettings/showDownload设false，新原生settings dialog须接cancel/close正确同步状态，不能把旧导出关闭行为一起删除。

## 6. 行为差异与提请架构师裁定

以下事项留待 U-0 书面批准文件明确，U-1 尚未授权。细节证据另见前述检查、视图及 i18n 清单；对检查的删除/替换不能默认为普通选择器迁移。

| 编号 | 任务书与当前证据 | 请求裁定 / 执行边界 |
|---|---|---|
| R1 | §3.3 要在 `singleJerseyCamProgram.js` 新增一次 dispatch 的 action；`validate-single-jersey-cam-editor.mjs:516–522` 固定该文件 dispatch 行数为 7；§5.1.2 不许改计数，且 §5.1 标为 U-2/U-3 适用。 | U-1 批准该结构性计数断言的具体修订，或明确可保持原断言的实现方式。不得通过把 dispatch 藏到别处来绕过计数；旧单格、旧批量及新 action 的原子性保护都应保留。 |
| R2 | `src/actions/exporters.js:7–23` 的 `getProjectData()` 显式列字段，§3.1 只写包白名单和规范化不足以让真实导出带上设置；`validate-project-load-lifecycle.mjs:376–378` 对实际导出字段做完整白名单深等。 | 批准 U-1 在真实导出入口透传 `knittabilitySettings`，对应完整白名单只增该键，并验证实际 `getProjectData → createProjectPackage → readProjectPackage → loadJSON` 往返。不能只用人工拼出的含设置对象来宣称界面导出保存成功。 |
| R3 | §4.3 用“成圈 / 集圈 / 不织”，旧四语 K/T/M 文案与检查锁定文字不同；旧图例顺序与新参考图例也有差异。 | 按检查清单逐条批准标签/i18n 迁移；动作的 K→T→M 循环顺序不变。需要更改既有文字或图例顺序断言的部分须列入批准范围，不能作为普通 DOM 迁移默许。 |
| R4 | 旧检查固定图例 rem 宽高/间距/图标尺寸、布局 flex 值，而 §4 要采用 iOS 规范与参考稿。旧全局颜色 token 拟保留供未迁移页面使用，不列为必需删除。 | 逐条批准旧外观专用断言替换为哪项新外观事实，保留业务断言；数值不靠换选择器偷换含义；保留旧全局颜色不能替代新 iOS 范围配色验收。相关原文、行号见第 1、4 项清单。 |
| R5 | `src/index.js:59–68` 用 Split 60/40、gutter 11，`layout.split` 对应真正的可拖动分隔条；任务书规定 36%/34% 与 <1100 纵排，同时要求全部 20 个锚点保持同功能。 | 明确拖动是否保留、哪些断点启用、固定宽度是否为初始比例；若取消，须明确批准功能与 code-guide/检查变化。不能把 `layout.split` 挂在普通容器上冒充拖动功能。 |
| R6 | 三类机台 issue 和 MACHINE_VALUE_UNKNOWN 现 `locations` 为空、没有 `details`（`singleJerseyKnittability.js:238–255`）；§3.2 仅给 invalid/over-limit 增 details，§4.4.2 又要求 code + locations + details 组装文字。 | 批准 UI 同时读取输入的 `knittabilitySettings`、排针及返回的 cycle 来填入文字，或明确增补哪些 details。不得从中文 message 反向解析业务事实，也不得复制 Machine 执行规则。 |
| R7 | M1 任务书 TRACKS_EXCEEDED 说明中的“用到 k 个针道”与当前实现按最大针型号判定不等价；稀疏针型会暴露差异。 | 建议四语文字维持当前代码“最大针型号 / 至少需要”的语义，指定 zh-CN 文案；算法与原 message 不改。 |
| R8 | §4.5“当前 PBR 页所选纱线”可能指 `pbrView.visibleYarnId`（`pbrWorkbench.js:24–26`）或材质编辑器私有 `appearanceYarnId`（`yarnLibrary.js:13,71,76`），两者可不同。 | 明确跳转选中来源。建议使用当前预览的 visibleYarnId；“全部”时不指定，库页按规则选第一支。旧编辑器选择是否继续保留亦需与最终来源一致。 |
| R9 | §5.2(h) 禁止可见 `Yarn `，但用户/兼容资产名称可为 `Yarn 1`；参考 Yarns 画板也含该名称。 | 建议禁令仅针对系统标签、枚举和说明文字，用户资产名按数据原样显示；允许验收排除用户数据字段，不能重命名用户资产来通过断言。 |
| R10 | npm 外的旧批量浏览器脚本包含成功后清空选择、快速筛选不勾选等旧行为断言；新任务明确应用成功保留勾选、快速勾选。 | 对第 1 项清单中相应精确断言批准局部替换/退役；脚本其余输入错误、失败原子性及结构过期保护保留，不退役整项检查。 |

以下差异已有任务书优先级可解释，登记而不扩大本轮范围：

- 参考 Empty 画板写新建 4×8；现 `singleJerseyCamProgram.js:7–8,113–115` 默认 create 为 4×4。按 §4.3“调用现有 create”保持 4×4，新界面文字应反映实际默认值，不改变默认行为。
- Issues 参考稿有灰色旧求解数值，§4.3 已明确只显示 `getYarnLengthFeedbackRows` 的当前结果；不新增旧值缓存。预览旧图淡化也只能使用现有保留图层，不改 coordinator 或 host。
- PBR 仍使用 `yarnLengthSolverFeedback()`，§4.5 只迁材质编辑器。Classic 大表并入中栏不能删除 PBR 共用反馈函数及全部样式；技术详情/求解详情中的原始状态按任务书例外保留。
- `runSimulation` 已监听 `projectGeneration`、排针与三角变化（约 337–345 行），可在允许的视图/交互边界关闭演示；不改禁止的 coordinator、host、领域执行或渲染器。若触及固定读取次数断言，优先复用已有读取，不能自行改计数。
- 新增设置 action 的文件名、视图拆分和新 i18n 键属于本报告提案，不是已实现接口；书面批准后再落实。所有物理参数、实测来源、求解数值和默认物性均未变更。

### 6.1 视图与布局裁定的详细证据（Q1–Q6）

#### Q1 固定三栏、响应式与layout.split的同功能保留冲突

当前 `src/index.js:59–63` 用Split创建#chart-pane/#sim-pane的60/40可拖动分栏，68行将锚点挂到gutter；codeGuideDefinitions的描述是“拖动机器设置与最终织物之间的分隔条”。任务书§4.3要求左320/300、右36%/34%、1100以下上下排列；§4.1又要求20锚点均挂同功能控件。固定比例是否只表示初始尺寸、是否仍允许拖动、1100以下是否销毁并在恢复宽屏后重建Split，均未规定。

请求裁定：保留可拖动分隔条并指定初始尺寸/断点行为；或明确批准取消拖动及layout.split的语义变更和相关检查迁移。批准前本报告不选择后者，也不拟删除gutter CSS。

#### Q2 图例旧尺寸断言与iOS规范

E:785–798锁定图例6.25rem宽、2rem高、gap0.3rem、padding0.28rem 0.42rem、图标1.25rem。任务书要求规范的px间距与参考稿尺寸。只改class不保证能兼容，改变尺寸也不属于§5.1①的原含义迁移。

请求裁定：是否保留这些旧尺寸，或准许逐条替换/退役具体旧尺寸断言并新增iOS尺寸检查。拟保留的行为断言包括图标统一、不scale、object-fit:contain、图例存在、K/T/M资源及顺序；不提出退役整份cam-editor检查。

#### Q3 PBR“当前所选纱线”有两个现存来源

`pbrWorkbench.js:24–26,37–40` 用 `pbrView.visibleYarnId` 选择预览过滤纱线（可为“全部”）；`yarnLibrary.js:13,71,76–77`另有模块私有 `appearanceYarnId`选择材质编辑对象。两者可不同。§4.5跳纱线库时“选中当前PBR页所选纱线”没有明确取谁。

建议架构师指定用预览筛选 `pbrView.visibleYarnId`，无有效选择则走纱线库默认第一支；若本意为材质选择，则需在移除旧编辑器前明示其选择值交接方式。这里没有直接改行为。

#### Q4 “PBR页只留预览和入口”与细则只替换材质块

§0/§1.2概括为PBR页只留预览与跳转入口，§4.5的实际操作只说删除yarnAppearanceEditor那块。现PBR另有长度摘要、纹理性能控件、空间功能状态。尤其性能控件拥有20锚点中的yarn.performance，且长度摘要调用共享yarnLengthSolverFeedback。

本清点按具体§4.5做最小解释：保留PBR其他块，只替换材质块；请求确认该解释。若要删摘要/性能，须明确新增批准范围及yarn.performance去向，不能本次擅删共享文件和样式。

#### Q5 沿用operationControls与可见内部名称

现 `machineOperationDemo.js:28` 硬编码Feed，74和85行附近为Type；操作读数还显示K/T/M。任务书要求沿用operationControls，同时§4.1/§5.2(h)不显示内部名称。这里可按“沿用行为，迁移文案”处理：保留row/needle/feed映射与步进，只把标签/选项和操作读数改成四语用户词；无须改底层算法。请求清点批准时明确允许此模板改动，以免将“沿用”误读为整个函数逐字不动。

#### Q6 dialog和共享CSS的范围边界

新增dialog根若自身带data-ui=ios，选择器不能仅写 `[data-ui="ios"] .ios-sheet` 来匹配自身；应允许以 `[data-ui="ios"].ios-sheet` 或 `[data-ui="ios"]#settings-modal` 开头。现面料纹理dialog有外层ios根，当前规则1501适用它，但不自动适用新顶层dialog。属于可自定的实现细节，必须在后续回报列明；不可为复用而修改禁止的fabricTextureWorkbench。

### 6.2 文字与数据展示裁定的详细证据（D1–D10）

#### D1：新建三角的默认尺寸

- `src/actions/singleJerseyCamProgram.js:7–8,113–115` 默认 4 针道 × 4 路；现 `translations.js:109` 也写 4×4。
- 参考 `Empty.html:132` 写 4 个针道 × 8 路。
- 任务书 129 行要求调用现有 create，禁止因展示变更机器计算。建议按任务书/现行为，保持 4×4，文案采用本清点提案；在批准里明确 4×8 示意不落实现。不应静默把 create 参数改成 8。

#### D2：TRACKS_EXCEEDED 的 k 是数量还是最大针型号

- M1 §3.4 文案写“排针用到 {k} 个针道，机器只有 {trackCount} 个”；当前实现 `singleJerseyKnittability.js:238–241` 正确地按最大针型号比较，原文为“排针用到最大针型号 …，需要至少 … 个针道”。
- 排针 `[1,5]` 的 distinct 数是 2，而需要至少 5 针道。U1U2 177 行要求取 M1 表文字，会有歧义。
- 建议批准本表沿用现代码语义的最大针型号文案；不改领域条件、message 或现有断言。此处不是单纯同义改写。

#### D3：部分 issue 不提供可翻译所需 details

- `singleJerseyKnittability.js:238–255` 的 `TRACKS_EXCEEDED`、两项 NOT_DIVISIBLE、`MACHINE_VALUE_UNKNOWN` 均默认 `locations: []`，无 details；U1U2 §3.2 只要求给 MACHINE_CONFIG_INVALID 与三类 OVER_LIMIT 补 details。
- U1U2 177 行又要求按 code + locations + details 组装。严格只用三者，无法取得总针数、总路数、未填项和最大针型号。
- 建议裁定允许 UI 同时读取此次检查的 `knittabilitySettings`、`cycle`、排针最大针型，只做已存在数据的显示投影，不重算检查规则、不解析 message。备选是明确追加这些 issue 的 details 范围。批准前不自行扩大 §3.2。

#### D4：内部名称禁令与用户资产名冲突

- 任务书 235 行禁止 Classic 可见 `Yarn `；参考 `Yarns.html:83` 直接出现资产名 `Yarn 1`；`domain/yarnLibrary.js:38–43` 兼容旧分配时自动生成 `Yarn …` 名称。
- `views/yarnLibrary.js:183–184` 与各预览显示真实 asset.name；用户也可能自主命名包含 Feed/Yarn。
- 建议禁令限定软件生成的控件标签/状态文字，明确豁免用户资产名及文件名，不改导入数据/用户名称。测试采用不会与禁词冲突的资产名，另断言资产名原样保留。英语术语同样需要确认是禁内部标识还是禁所有含该串的自然语言。

#### D5：机台问题的“每个 code 都含正确针型/路号”不可一概应用

- 任务书 230 行字面要求每个 issue code 四语含正确针型/路号；`MACHINE_VALUE_UNKNOWN`、`NEEDLE_COUNT_NOT_DIVISIBLE` 等没有具体针型/路的 location（源证据同 D3）。
- 建议裁定为“有对应 location 的 code 含正确位置；机台 code 含对应机台值/循环值/未填字段”，不为没有位置的问题编造针型或路号。

#### D6：限制说明与等待期参考稿已有明确优先级

- `Sheets.html:72–76` 是五条缩写，首条写“只认成圈、集圈、不织”；`singleJerseyKnittability.js:21–26` 的五条更完整，首条为 K/T/M。任务书 180 行明确显示常量，故本清点使用常量全文，不需要新裁定。
- `Issues.html:571` 写“修改三角前的结果”，任务书 146 行明确当前数据无结果显示 —；不为照抄文案新存旧结果。最终织物图层等待胶囊与主表的数值等待规则分别处理。
- `Empty.html:169–170` 的织物说明比 `simulation.machineNotConfigured` 短，任务书 157 行已要求保留现文字，故复用现键。

#### D7：批量操作中的“n 路 / n 处”和旧目标多值

- U1U2 77–95 行允许同一路同 yarnId 多个槽均改变，且缺这支纱线的勾选路不改；149–151 行按钮“应用到 n 路”、摘要“共 n 处”、成功“已更新 n 处”需要三种计数明确区分。
- 建议 `勾选 n 路` = selection 数；`应用到 n 路` = changes 的去重 feed 数；`共 n 处 / 已更新 n 处` = changes.length。预览同一路多个槽时加“纱线 n”，否则相同路名两行无法辨认。
- `listYarnLengthBatchChoices.current` 对多值和全部未填都用 null，无法仅凭它区分“多个值”与“未设置”。建议确认 UI 可从返回 slots 对应的现 cam 数据判断这些显示状态，或文案统一展示“多个值 / 未设置”；本表先分别列两个显示提案。不能将 null 强填成默认实测或目标。

#### D8：删除确认和在用信息的具体文本尚未给定

- U1U2 127、206 行只要求确认，没有确认正文；本表 `camProgram.deleteConfirmation`、`yarnLibrary.deleteConfirmation` 是执行提案，须随批准明确。
- 任务书 204 行要求“第 …… 路 · 纱线 n”，同资产在不同路位于不同槽时应按槽序号分组，不可统称纱线 1。`usageRow` 提案保留对应 number。

#### D9：PBR 页还存在错误的直径编辑引导

- `pbrWorkbench.js:73` 当前写“纱线直径在纱线库中修改”；本轮 §4.5 的详情字段没有直径编辑，现 `yarnLibrary.js:69–94` 材质编辑也没有直径输入。
- 新任务 208 行要求改为材质位置说明 + 跳转。建议明确用新 `pbr.materialLocation` 替换原 editor 块及这条错误提示，避免保留一个无法操作的直径指引；其余 PBR 既有说明/摘要不在本轮扩改。

#### D10：求解失败与未应用的状态优先级

- 任务书 195 行“有结果但未应用为橙；失败为红”存在重叠：失败结果通常也未应用。当前 `yarnLengthSolverFeedback.js:26–32,63–67` 可读 status/failureReason，主表不能继续原样显示 CONVERGED 等。
- 建议明确优先级：未设置/输入未完成/无结果灰 → 明确失败红 → 收敛且已应用绿 → 其余有结果未应用橙。具体把哪些非 CONVERGED 结果视为“失败”须与求解状态定义核对并获批准；本清点仅列显示键，不创建第二套求解规则。

## 7. 本轮验证与交接

本轮只验证文档：两个附件哈希前缀、归档副本字节、ZIP CRC/条目清单；规范入库任务书逐字节一致；C1 原前缀与附录正文逐字节一致；NEXT_TASK 仅追加指定行；提交仅含四个允许文档，禁止路径无差异，仓库根目录无新增内容。具体结果存于项目外 `document-verification.json`。

`validate`：未跑。`build`：未跑。`golden:fabric-form-solve`：未跑。当前 50 项 validate 来自 package/scripts 静态清点，不是本轮 50/50 通过。未更新 ui-preview，未重新生成 code-guide，未实现任何 U-1/U-2/U-3 变更。

提交范围仅：`docs/U1U2_CLASSIC2D_IOS_TASK.md`、`docs/C1_PATTERN_REMOVAL_TASK.md`、`docs/NEXT_TASK.md`、本报告。发布一个 docs 提交到 origin main 后停止，等待架构师批准本清点及上述裁定事项。

## 附录 A：路径检索完整命中清单（本地源文件读取记录）

- `scripts/generate-code-guide-lines.mjs`（39行）；路径命中行：7, 9。
- `scripts/validate-central-stitch-toolbar.mjs`（85行）；路径命中行：32, 33, 34, 35, 36, 38, 55。
- `scripts/validate-code-guide.mjs`（676行）；路径命中行：29, 30, 31, 32, 33, 34, 35, 59, 60, 187, 191, 198, 200, 207, 212, 217, 222, 227, 232, 237, 242, 247, 252, 257, 262, 267, 272, 277, 282, 287, 292, 297, 302, 307, 312, 317, 322, 327, 328, 336, 337, 340, 341, 342, 345, 359, 378, 379, 380, 382, 385, 632, 636, 641, 643, 644, 645, 646, 647, 648, 649, 650。
- `scripts/validate-fabric-texture.mjs`（259行）；路径命中行：233。
- `scripts/validate-feed-yarn-pbr-renderer.mjs`（552行）；路径命中行：50。
- `scripts/validate-gauge-authority.mjs`（179行）；路径命中行：26。
- `scripts/validate-language-switching.mjs`（128行）；路径命中行：19, 75, 76, 92, 93, 94, 95, 96, 97, 98。
- `scripts/validate-needle-arrangement.mjs`（282行）；路径命中行：116, 117, 119, 127, 129, 132, 231, 240, 249。
- `scripts/validate-no-yarn-length-simulation.mjs`（74行）；路径命中行：8, 12, 20, 21。
- `scripts/validate-operation-demo.mjs`（83行）；路径命中行：37。
- `scripts/validate-path-uv-yarn-texture.mjs`（471行）；路径命中行：452, 456。
- `scripts/validate-preview-mode-isolation.mjs`（326行）；路径命中行：75, 309, 312, 314。
- `scripts/validate-row-length-loop-model.mjs`（354行）；路径命中行：290。
- `scripts/validate-simulation-wheel-performance.mjs`（66行）；路径命中行：16, 19。
- `scripts/validate-single-face-ui-labels.mjs`（153行）；路径命中行：8, 9, 11, 27, 28, 29, 30, 40, 62, 70, 89, 94, 100。
- `scripts/validate-single-jersey-cam-editor.mjs`（811行）；路径命中行：6, 8, 77, 647, 711, 719。
- `scripts/validate-single-jersey-execution-integration.mjs`（816行）；路径命中行：9, 347, 370, 386。
- `scripts/validate-single-jersey-machine.mjs`（220行）；路径命中行：179。
- `scripts/validate-single-jersey-simulation-input.mjs`（170行）；路径命中行：95。
- `scripts/validate-single-only.mjs`（58行）；路径命中行：11, 31, 32, 33, 35, 36。
- `scripts/validate-sop-machine-preview-input.mjs`（188行）；路径命中行：95。
- `scripts/validate-two-ply-yarn.mjs`（705行）；路径命中行：38, 212, 213, 215。
- `scripts/validate-workspace-mode.mjs`（74行）；路径命中行：18, 51, 52, 69。
- `scripts/validate-yarn-length-batch-integration.mjs`（221行）；路径命中行：26。
- `scripts/validate-yarn-length-failure-integration.mjs`（224行）；路径命中行：48, 158。
- `scripts/validate-yarn-length-gauge.mjs`（436行）；路径命中行：411, 418, 426。
- `scripts/validate-yarn-length-input-integration.mjs`（475行）；路径命中行：39, 321。
- `scripts/validate-yarn-length-parameters.mjs`（175行）；路径命中行：23。
- `scripts/validate-yarn-length-result-integration.mjs`（230行）；路径命中行：44, 83。
- `scripts/validate-yarn-length-solver.mjs`（485行）；路径命中行：461。
- `scripts/validate-yarn-length-structure-integration.mjs`（166行）；路径命中行：26。
- `scripts/validate-yarn-library.mjs`（345行）；路径命中行：32, 33, 251, 252, 253, 340。
- `scripts/validate-yarn-material-authority.mjs`（255行）；路径命中行：56。

## 附录 B：id/class/key 逐字交叉检索结果

从实际source提取 351 个静态字面token（id、长度≥8的class、t字面键）。动态拼装键再按camProgram/solverFeedback等前缀手工补查；本列表不是“这些脚本都要改”的结论。

- `scripts/browser-yarn-length-batch.mjs`：21, 22, 23, 33, 34, 35, 36。
- `scripts/browser-yarn-length-feedback.mjs`：23, 26, 27, 28, 29, 30, 82, 87, 88, 90。
- `scripts/browser-yarn-length-input.mjs`：8, 21, 22, 23, 24, 25, 26, 27, 32, 37。
- `scripts/browser-yarn-length-structure.mjs`：10, 11, 12, 60。
- `scripts/lib/fabricFormAcceptanceChecks.mjs`：170。
- `scripts/lib/fabricFormModelChecks.mjs`：61, 68。
- `scripts/lib/legacyPlainJerseyTopology.mjs`：29。
- `scripts/validate-central-stitch-toolbar.mjs`：32, 58, 61, 69, 76, 77。
- `scripts/validate-classic-preview.mjs`：76, 82, 194, 196, 198, 366, 402。
- `scripts/validate-code-guide.mjs`：7, 8, 9, 10, 11, 12, 13, 14, 19, 23, 24, 632, 636, 641, 643, 644, 645, 646, 647, 648, 649, 650。
- `scripts/validate-feed-yarn-pbr-renderer.mjs`：137, 150, 153。
- `scripts/validate-language-switching.mjs`：51, 52, 53, 54, 55, 56, 57, 58, 59, 61, 62, 63, 75, 77, 83, 86, 87, 88, 92, 93, 94, 95, 96, 97, 98。
- `scripts/validate-multi-yarn-renderer.mjs`：128, 129, 146。
- `scripts/validate-needle-arrangement.mjs`：150, 194, 236, 241, 245, 253, 254, 255, 256, 257, 258。
- `scripts/validate-operation-demo.mjs`：54, 55。
- `scripts/validate-path-uv-yarn-texture.mjs`：453, 458, 460, 461, 462。
- `scripts/validate-pbr-preview-lifecycle.mjs`：66。
- `scripts/validate-preview-mode-isolation.mjs`：31, 32, 33, 36, 149, 156, 158, 205, 227。
- `scripts/validate-renderer-material-boundary.mjs`：35, 37。
- `scripts/validate-simulation-wheel-performance.mjs`：48, 52, 53。
- `scripts/validate-single-face-ui-labels.mjs`：27, 40, 41, 42, 44, 45, 46, 48, 49, 52, 53, 54, 55, 56, 58, 64, 65, 71。
- `scripts/validate-single-jersey-cam-editor.mjs`：40, 600, 649, 656, 660, 667, 674, 681, 685, 686, 687, 688, 689, 693, 694, 695, 696, 697, 698, 699, 700, 701, 702, 751, 755, 758, 761, 764。
- `scripts/validate-single-jersey-execution-integration.mjs`：125, 247, 286, 289, 290, 291, 401, 443, 469, 504, 549, 550, 551, 555, 641, 655, 656, 664, 683, 766, 768, 771, 785, 794。
- `scripts/validate-single-jersey-knittability.mjs`：126, 151。
- `scripts/validate-single-only.mjs`：32。
- `scripts/validate-sop-machine-preview-input.mjs`：88。
- `scripts/validate-two-ply-yarn.mjs`：330。
- `scripts/validate-workspace-mode.mjs`：52, 54, 55, 58, 59, 60, 62, 63, 68, 70。
- `scripts/validate-yarn-length-batch-integration.mjs`：11, 19。
- `scripts/validate-yarn-length-failure-integration.mjs`：20, 39。
- `scripts/validate-yarn-length-gauge.mjs`：420, 421, 428, 429。
- `scripts/validate-yarn-length-input-integration.mjs`：20, 31。
- `scripts/validate-yarn-length-result-integration.mjs`：21, 35。
- `scripts/validate-yarn-length-structure-integration.mjs`：11, 19。
- `scripts/validate-yarn-library.mjs`：252, 254, 255, 258, 260, 261, 262。
- `scripts/validate-yarn-material-authority.mjs`：43。
- `scripts/validate-yarn-simulation-characterization.mjs`：24, 48。

## 附录 C：其余 npm validate 脚本及覆盖边界

以下不是漏项：其直接读取范围没有上述view/runSimulation/styles/translations/codeGuide目标。project-load-lifecycle与single-jersey-knittability已单独说明U-1影响；其余全部保留，不授权改数值或退役。

- `validate:single-jersey-knittability` → `scripts/validate-single-jersey-knittability.mjs`：U-1新增details不改既有断言。
- `validate:fabric-form-locked-lattice` → `scripts/validate-fabric-form-locked-lattice.mjs`：K，保留；未发现本任务要求改动它的断言。
- `validate:fabric-form-golden-eval` → `scripts/validate-fabric-form-golden-eval.mjs`：K，保留；未发现本任务要求改动它的断言。
- `validate:fabric-form-topology-equivalence` → `scripts/validate-fabric-form-topology-equivalence.mjs`：K，保留；未发现本任务要求改动它的断言。
- `validate:fabric-form-solver-math` → `scripts/validate-fabric-form-solver-math.mjs`：K，保留；未发现本任务要求改动它的断言。
- `validate:spandex-process-contract` → `scripts/validate-spandex-process-contract.mjs`：K，保留；未发现本任务要求改动它的断言。
- `validate:project-load-lifecycle` → `scripts/validate-project-load-lifecycle.mjs`：U-1需审批导出字段白名单增补。
- `validate:renderer-material-boundary` → `scripts/validate-renderer-material-boundary.mjs`：K，保留；未发现本任务要求改动它的断言。
- `validate:intranet` → `scripts/validate-intranet-build.mjs`：K，保留；未发现本任务要求改动它的断言。
- `validate:pbr-persistence` → `scripts/validate-pbr-persistence.mjs`：K，保留；未发现本任务要求改动它的断言。
- `validate:multi-yarn-renderer` → `scripts/validate-multi-yarn-renderer.mjs`：K，保留；未发现本任务要求改动它的断言。
- `validate:event-driven-render` → `scripts/validate-event-driven-render.mjs`：K，保留；未发现本任务要求改动它的断言。
- `validate:texture-cache-lifecycle` → `scripts/validate-texture-cache-lifecycle.mjs`：K，保留；未发现本任务要求改动它的断言。
- `validate:yarn-simulation-characterization` → `scripts/validate-yarn-simulation-characterization.mjs`：K，保留；未发现本任务要求改动它的断言。
- `validate:yarn-simulation-modules` → `scripts/validate-yarn-simulation-modules.mjs`：K，保留；未发现本任务要求改动它的断言。
- `validate:shared-yarn-computation` → `scripts/validate-shared-yarn-computation.mjs`：K，保留；未发现本任务要求改动它的断言。
- `validate:pbr-preview-lifecycle` → `scripts/validate-pbr-preview-lifecycle.mjs`：K，保留；未发现本任务要求改动它的断言。
- `validate:classic-preview` → `scripts/validate-classic-preview.mjs`：K，保留；未发现本任务要求改动它的断言。

## 附录 D：关键旧断言原文（以当前实际文件行号为准）

### scripts/validate-central-stitch-toolbar.mjs:40–79

```js
40: if (!styles.includes("--preview-background: #4a5055")) {
41:   failures.push("the yarn preview must use the approved darker #4A5055 background token.");
42: }
43: if (!styles.includes("--accent: #a96882")) {
44:   failures.push("the redesigned interface must use the approved #A96882 accent.");
45: }
46: for (const token of ["--app-background", "--panel-background", "--toolbar-background"]) {
47:   if (!new RegExp(`${token}:\\s*#4a5055`).test(styles)) {
48:     failures.push(`${token} must match the darker preview background.`);
49:   }
50: }
51:
52: for (const asset of ["knit.svg", "slip.svg", "tuck.svg"]) {
53:   if (!camEditor.includes(asset)) failures.push(`machine editor must retain ${asset}.`);
54: }
55: for (const file of ["src/views/chartEditorToolbar.js", "src/views/leftBar.js", "src/views/repeatTools.js", "src/actions/selectedCell.js"]) {
56:   if (fs.existsSync(path.join(root, file))) failures.push(`${file} must be deleted.`);
57: }
58: for (const key of ["machine.gauge", "machine.preview-needles", "machine.preview-courses"]) {
59:   if (!preview.includes(`data-code-guide-key="${key}"`)) failures.push(`machine settings are missing ${key}.`);
60: }
61: if (!view.includes("chart-workspace") || !view.includes("machinePreviewSettings()") ||
62:   view.indexOf("${machinePreviewSettings()}") > view.indexOf("${needleArrangementBar()}")) {
63:   failures.push("machine parameters must precede needle inputs in the central workspace.");
64: }
65: for (const removed of ["pattern-workspace", "chartEditorToolbar", "leftBar()", "repeatCanvas()"])
66:   if (view.includes(removed)) failures.push(`removed UI remains: ${removed}`);
67: for (const removed of ["activeSymbol", "activeTool", "symbolSwitch", "toolData", "undo"])
68:   if (keyboard.includes(removed)) failures.push(`removed shortcut remains: ${removed}`);
69: for (const label of ['"machine.previewNeedles": "预览针数"', '"machine.previewCourses": "预览行数"']) {
70:   if (!translations.includes(label)) failures.push(`Simplified Chinese preview label missing: ${label}.`);
71: }
72: if (!preview.includes('min="5" max="500" step="1"') ||
73:   !preview.includes('Math.max(5, Math.min(500, Math.floor(Number(value) || 5)))')) {
74:   failures.push("preview edits must retain the previous 5–500 integer normalization.");
75: }
76: if (!taskbar.includes('<dialog id="new-project-dialog"') || !taskbar.includes('.showModal()') ||
77:   !/\#new-project-dialog\s*\{[^}]*margin:\s*auto;/.test(styles)) {
78:   failures.push("new project must use a centered native modal dialog.");
79: }
```

### scripts/validate-single-face-ui-labels.mjs:70–75

```js
70: const camEditor = read("src/views/singleJerseyCamProgramEditor.js");
71: if (!camEditor.includes('class="symbol-preview-image"')) failures.push("machine K/T/M controls must use image icons.");
72: for (const [key, label] of [["camProgram.knit", "成圈（下）"], ["camProgram.tuck", "半针"], ["camProgram.miss", "平针"]]) {
73:   if (!translations.includes(`"${key}": "${label}"`)) failures.push(`translation label mismatch for ${key}: ${label}`);
74: }
75: for (const [asset, pathSignature] of [
```

### scripts/validate-single-face-ui-labels.mjs:89–92

```js
89: const uiButton = read("src/views/uiButton.js");
90: if (!uiButton.includes("data:image/svg+xml")) {
91:   failures.push("uiButton helper must provide local SVG image assets.");
92: }
```

### scripts/validate-single-face-ui-labels.mjs:110–113

```js
110:   failures.push("simulation preview must render as a flat 2D plane without rotation transform.");
111: }
112: if (!/dispatch\(\{\s*simPan:\s*\{\s*x:\s*0,\s*y:\s*0\s*\},\s*simScale:\s*1\s*\}\)/s.test(simulationViewSource)) {
113:   failures.push("simulation preview reset must only clear pan and zoom.");
```

### scripts/validate-language-switching.mjs:75–105

```js
75: const taskbarSource = read("src/views/taskbar.js");
76: const settingsSource = read("src/views/settingsModal.js");
77: if (!settingsSource.includes("LANGUAGES") || !settingsSource.includes("language-select")) {
78:   failures.push("settings must render a language selector from LANGUAGES.");
79: }
80: if (!settingsSource.includes("setStoredLanguage") || !settingsSource.includes("dispatch({ language")) {
81:   failures.push("settings language selector must persist and dispatch language changes.");
82: }
83: if (settingsSource.indexOf('settings.language') > settingsSource.indexOf('settings.invertScroll')) {
84:   failures.push("language must be the first settings row.");
85: }
86: if (taskbarSource.includes("language-select")) failures.push("language selector must move out of the taskbar.");
87: if (!taskbarSource.includes('t("taskbar.title"')) {
88:   failures.push("taskbar title must use the i18n translation helper.");
89: }
90:
91: const sourceExpectations = [
92:   ["src/views/texturePerformanceControls.js", ["texturePerformance.label"]],
93:   ["src/views/needleArrangementBar.js", ["machine.gauge", "machine.needlePitch", "machine.previewNeedles", "machine.previewCourses"]],
94:   ["src/views/settingsModal.js", ["settings.title", "settings.language"]],
95:   ["src/views/downloadModal.js", ["download.title", "download.projectPackage", "download.saving"]],
96:   ["src/views/taskbar.js", ["newProject.confirmation", "newProject.cancel"]],
97:   ["src/views/pbrWorkbench.js", ["pbr.machineNotConfigured"]],
98:   ["src/components/runSimulation.js", ["simulation.flip", "simulation.fit"]],
99: ];
100:
101: for (const [file, keys] of sourceExpectations) {
102:   const source = read(file);
103:   for (const key of keys) {
104:     if (!source.includes(key) || !source.includes("t(")) {
105:       failures.push(`${file} must use translation key ${key}.`);
```

### scripts/validate-needle-arrangement.mjs:143–166

```js
143: assert.match(viewSource, /needleArrangementBar\(\)/);
144: assert.match(
145:   stateSource,
146:   /needleArrangementInputs:\s*\["",\s*"",\s*"",\s*""\]/
147: );
148: assert.match(stateSource, /needleArrangement:\s*\[\]/);
149: assert.equal(
150:   (barSource.match(/class="needle-arrangement-input"/g) || []).length,
151:   1,
152:   "the four inputs must be rendered from one mapped template."
153: );
154: assert.match(barSource, /GLOBAL_STATE\.needleArrangementInputs\.map/);
155: assert.match(barSource, /readonly/);
156: assert.match(barSource, /parseNeedleArrangementInputs/);
157: assert.match(barSource, /isValidNeedleArrangement\(parsedArrangement\)/);
158: assert.match(barSource, /disabled=\$\{!canApplyArrangement\}/);
159: assert.match(
160:   barSource,
161:   /dispatch\(\{\s*needleArrangement:\s*parsedArrangement\s*\}\)/s
162: );
163: assert.match(
164:   barSource,
165:   /dispatch\(\{\s*needleArrangement:\s*\[\]\s*\}\)/s
166: );
```

### scripts/validate-needle-arrangement.mjs:226–266

```js
226: assert.equal(
227:   (simulationSource.match(/GLOBAL_STATE\.needleArrangement/g) || []).length,
228:   1,
229:   "outside the coordinator, only the read-only operation display may read needleArrangement."
230: );
231: const operationViewSource = fs.readFileSync("src/views/machineOperationDemo.js", "utf8");
232: assert.match(operationViewSource, /getNeedleTypeAtPosition/);
233: assert.doesNotMatch(operationViewSource, /resolveSingleJerseyOperations|createSingleJerseySimulationInput|buildYarnPathGeometry|simulate\(/,
234:   "The operation display must consume execution results, never create another execution or path authority.");
235: assert.doesNotMatch(simulationSource, /sim-before-container|showDesignComparison|simulation\.compareDesign/);
236: assert.match(simulationSource, /id="sim-after-container"/);
237: assert.equal((simulationSource.match(/GLOBAL_STATE\.flipped \? "mirrored" : ""/g) || []).length, 1,
238:   "the machine preview retains flip projection");
239:
240: const stylesSource = fs.readFileSync("styles.css", "utf8");
241: assert.match(stylesSource, /#needle-arrangement-bar\s*\{/);
242: assert.doesNotMatch(stylesSource, /\.needle-arrangement-message\s*\{/);
243: assert.match(
244:   stylesSource,
245:   /\.simulation-preview-grid\s*\{[^}]*grid-template-columns:\s*minmax\(0,\s*1fr\)/s
246: );
247:
248: const translationsSource = fs.readFileSync(
249:   "src/i18n/translations.js",
250:   "utf8"
251: );
252: for (const key of [
253:   "needleArrangement.title",
254:   "needleArrangement.input",
255:   "needleArrangement.combined",
256:   "needleArrangement.apply",
257:   "needleArrangement.withdraw",
258:   "needleArrangement.after",
259: ]) {
260:   assert.equal(
261:     (translationsSource.match(new RegExp(`"${key}"`, "g")) || []).length,
262:     4,
263:     `${key} must be translated for every existing language.`
264:   );
265: }
266: assert.match(translationsSource, /"needleArrangement\.after":\s*"最终织物"/);
```

### scripts/validate-single-jersey-cam-editor.mjs:516–557

```js
516:   const dispatchLines = actionSource
517:     .split(/\r?\n/)
518:     .filter((line) => line.includes("dispatch("));
519:   assert.equal(dispatchLines.length, 7);
520:   assert.ok(
521:     dispatchLines.every((line) => line.includes("singleJerseyCamProgram")),
522:     "every Cam action dispatch must update only singleJerseyCamProgram."
523:   );
524:
525:   assert.match(
526:     viewSource,
527:     /camProgram\.tracks\.map\(\s*\(track,\s*trackIndex\)\s*=>\s*html`<tr>/s,
528:     "outer UI iteration must create Type rows from tracks."
529:   );
530:   assert.match(viewSource, /@change=\$\{commitYarnLength\}/);
531:   assert.match(viewSource, /event\.currentTarget\.blur\(\)/);
532:   assert.doesNotMatch(
533:     viewSource,
534:     /@input=\$\{[^}]*setSingleJerseyFeedYarnLength/,
535:     "typing a partial number must not run the Solver before blur or Enter."
536:   );
537:   assert.match(viewSource, /name="selected-feed"/);
538:   assert.match(viewSource, /camProgram\.batchAll/);
539:   assert.match(viewSource, /camProgram\.batchOdd/);
540:   assert.match(viewSource, /camProgram\.batchEven/);
541:   assert.match(viewSource, /camProgram\.batchSelected/);
542:   assert.match(viewSource, /name="yarnLength"/);
543:   assert.match(viewSource, /form\.elements\.yarnLength\.value/);
544:   assert.doesNotMatch(
545:     viewSource,
546:     /form\.elements\.length\.value/,
547:     "the batch input name must not collide with form.elements.length."
548:   );
549:   assert.match(
550:     viewSource,
551:     /track\.map\(\s*\(operation,\s*feedIndex\)\s*=>\s*html`<td>/s,
552:     "inner UI iteration must create Feed cells from each track."
553:   );
554:   assert.match(
555:     viewSource,
556:     /cycleSingleJerseyCamOperation\(trackIndex,\s*feedIndex\)/s,
557:     "cell clicks must preserve the tracks[typeIndex][feedIndex] order."
```

### scripts/validate-single-jersey-cam-editor.mjs:588–617

```js
588:   assert.match(
589:     viewSource,
590:     /const OPERATION_ORDER = \["K", "M", "T"\];/,
591:     "the Cam legend must preserve the Pattern toolbar's remaining K/M/T visual order."
592:   );
593:   assert.match(
594:     viewSource,
595:     /function operationLegend[\s\S]*?OPERATION_ORDER\.map[\s\S]*?src=\$\{OPERATION_ICON_URLS\[operation\]\}/,
596:     "the Cam legend must show the same mapped SVGs as the cells."
597:   );
598:   assert.match(
599:     viewSource,
600:     /class="symbol-preview-image"[\s\S]*?src=\$\{OPERATION_ICON_URLS\[operation\]\}/,
601:     "each Cam cell must render the mapped toolbar symbol image."
602:   );
603:   assert.doesNotMatch(
604:     viewSource,
605:     /\$\{operation\}\s*<\/button>/,
606:     "Cam cells must show the mapped icon instead of the raw K/T/M letter."
607:   );
608:   assert.match(
609:     viewSource,
610:     /camProgram\.type[\s\S]*?number:\s*trackIndex\s*\+\s*1/,
611:     "Type labels must display the zero-based track index plus one."
612:   );
613:   assert.match(
614:     viewSource,
615:     /camProgram\.feed[\s\S]*?number:\s*feed\s*\+\s*1/,
616:     "Feed labels must display the zero-based feed index plus one."
617:   );
```

### scripts/validate-single-jersey-cam-editor.mjs:648–708

```js
648:   assert.equal(
649:     translations["zh-CN"]["camProgram.empty"],
650:     "尚未创建 Cam Program。创建后得到可调整尺寸的 4×4 全成圈（下）草稿；4×4 不是固定机器标准。"
651:   );
652:   assert.equal(translations["zh-CN"]["camProgram.knit"], "成圈（下）");
653:   assert.equal(translations["zh-CN"]["camProgram.miss"], "平针");
654:   assert.equal(translations["zh-CN"]["camProgram.tuck"], "半针");
655:   assert.equal(
656:     translations["zh-CN"]["camProgram.cycleHint"],
657:     "点击格子循环 成圈（下） → 半针 → 平针"
658:   );
659:   assert.equal(
660:     translations["zh-TW"]["camProgram.empty"],
661:     "尚未建立 Cam Program。建立後得到可調整尺寸的 4×4 全成圈（下）草稿；4×4 不是固定機器標準。"
662:   );
663:   assert.equal(translations["zh-TW"]["camProgram.knit"], "成圈（下）");
664:   assert.equal(translations["zh-TW"]["camProgram.miss"], "平針");
665:   assert.equal(translations["zh-TW"]["camProgram.tuck"], "半針");
666:   assert.equal(
667:     translations["zh-TW"]["camProgram.cycleHint"],
668:     "點擊格子循環 成圈（下） → 半針 → 平針"
669:   );
670:   assert.equal(translations.en["camProgram.knit"], "Knit K");
671:   assert.equal(translations.en["camProgram.miss"], "Miss M");
672:   assert.equal(translations.en["camProgram.tuck"], "Tuck T");
673:   assert.equal(
674:     translations.en["camProgram.cycleHint"],
675:     "Click a cell to cycle K → T → M"
676:   );
677:   assert.equal(translations.vi["camProgram.knit"], "Knit K");
678:   assert.equal(translations.vi["camProgram.miss"], "Miss M");
679:   assert.equal(translations.vi["camProgram.tuck"], "Tuck T");
680:   assert.equal(
681:     translations.vi["camProgram.cycleHint"],
682:     "Nhấp ô để chuyển K → T → M"
683:   );
684:   for (const key of [
685:     "camProgram.create",
686:     "camProgram.tracks",
687:     "camProgram.feeds",
688:     "camProgram.type",
689:     "camProgram.feed",
690:     "camProgram.knit",
691:     "camProgram.tuck",
692:     "camProgram.miss",
693:     "camProgram.delete",
694:     "camProgram.yarnLength",
695:     "camProgram.yarnLengthUnit",
696:     "camProgram.yarn",
697:     "camProgram.batchYarnLength",
698:     "camProgram.batchAll",
699:     "camProgram.batchOdd",
700:     "camProgram.batchEven",
701:     "camProgram.batchSelected",
702:     "camProgram.batchApply",
703:   ]) {
704:     assert.equal(
705:       translationsSource.split(`\"${key}\"`).length - 1,
706:       4,
707:       `${key} must be defined for every supported language.`
708:     );
```

### scripts/validate-single-jersey-cam-editor.mjs:750–804

```js
750:   const machineWorkspaceMatches = [
751:     ...stylesSource.matchAll(/#machine-workspace\s*\{([^}]*)\}/g),
752:   ];
753:   const machineWorkspaceStyles = machineWorkspaceMatches.at(-1)?.[1];
754:   const camEditorStyles = stylesSource.match(
755:     /#single-jersey-cam-editor\s*\{([^}]*)\}/
756:   )?.[1];
757:   const camGridScrollerStyles = stylesSource.match(
758:     /\.cam-program-grid-scroller\s*\{([^}]*)\}/
759:   )?.[1];
760:   const camLegendItemStyles = stylesSource.match(
761:     /\.cam-program-legend\s*>\s*span\s*\{([^}]*)\}/
762:   )?.[1];
763:   const camLegendIconStyles = stylesSource.match(
764:     /\.cam-program-legend\s+\.symbol-preview-image\s*\{([^}]*)\}/
765:   )?.[1];
766:   assert.ok(machineWorkspaceStyles, "Machine workspace styles must exist.");
767:   assert.ok(camEditorStyles, "Cam editor styles must exist.");
768:   assert.ok(camGridScrollerStyles, "Cam grid scroller styles must exist.");
769:   assert.ok(camLegendItemStyles, "Cam legend item styles must exist.");
770:   assert.ok(camLegendIconStyles, "Cam legend icon styles must exist.");
771:   assert.match(machineWorkspaceStyles, /display:\s*flex/);
772:   assert.match(machineWorkspaceStyles, /flex-direction:\s*column/);
773:   assert.match(machineWorkspaceStyles, /overflow:\s*hidden/);
774:   assert.match(camEditorStyles, /flex:\s*1 1 auto/);
775:   assert.match(camEditorStyles, /min-height:\s*0/);
776:   assert.match(camEditorStyles, /overflow:\s*hidden/);
777:   assert.doesNotMatch(
778:     camEditorStyles,
779:     /max-height/,
780:     "Cam editor must not keep the legacy fixed-height cap."
781:   );
782:   assert.match(camGridScrollerStyles, /flex:\s*1 1 auto/);
783:   assert.match(camGridScrollerStyles, /min-height:\s*0/);
784:   assert.match(camGridScrollerStyles, /overflow:\s*auto/);
785:   assert.match(camLegendItemStyles, /box-sizing:\s*border-box/);
786:   assert.match(camLegendItemStyles, /flex:\s*0 0 6\.25rem/);
787:   assert.match(camLegendItemStyles, /width:\s*6\.25rem/);
788:   assert.match(camLegendItemStyles, /height:\s*2rem/);
789:   assert.match(camLegendItemStyles, /justify-content:\s*flex-start/);
790:   assert.match(camLegendItemStyles, /align-items:\s*center/);
791:   assert.match(camLegendItemStyles, /gap:\s*0\.3rem/);
792:   assert.match(camLegendItemStyles, /padding:\s*0\.28rem 0\.42rem/);
793:   assert.match(camLegendItemStyles, /border:\s*1px solid/);
794:   assert.match(camLegendIconStyles, /display:\s*block/);
795:   assert.match(camLegendIconStyles, /flex:\s*0 0 1\.25rem/);
796:   assert.match(camLegendIconStyles, /width:\s*1\.25rem/);
797:   assert.match(camLegendIconStyles, /height:\s*1\.25rem/);
798:   assert.match(camLegendIconStyles, /padding:\s*0/);
799:   assert.match(camLegendIconStyles, /object-fit:\s*contain/);
800:   assert.doesNotMatch(
801:     camLegendIconStyles,
802:     /transform|scale/,
803:     "Cam legend icons must share one unscaled display rule."
804:   );
```

### scripts/validate-workspace-mode.mjs:51–72

```js
51:   const stateSource = read("src/state.js"), viewSource = read("src/views/view.js");
52:   const taskbarSource = read("src/views/taskbar.js"), stylesSource = read("styles.css");
53:   assert.match(stateSource, /workspaceMode:\s*"machine"/);
54:   for (const mode of ["machine", "yarns"]) assert.match(taskbarSource, new RegExp(`workspaceMode:\\s*"${mode}"`));
55:   assert.doesNotMatch(taskbarSource + viewSource, /workspaceMode:\s*"pattern"|showLibrary|repeatCanvas|id="pattern-workspace"/);
56:   for (const forbidden of ["generateChart", "resolveSingleJerseyOperations", "createSingleJerseySimulationInput",
57:     "createSingleJerseyCamProgram", "deleteSingleJerseyCamProgram", "needleArrangement: []"])
58:     assert.equal(taskbarSource.includes(forbidden), false, `taskbar switching cannot call ${forbidden}`);
59:   assert.match(viewSource, /id="machine-workspace"/);
60:   assert.match(viewSource, /id="yarn-library-workspace"/);
61:   assert.match(viewSource, /workspace-hidden/);
62:   assert.equal((viewSource.match(/id="machine-workspace"/g) || []).length, 1);
63:   assert.equal((viewSource.match(/id="yarn-library-workspace"/g) || []).length, 1);
64:   assert.doesNotMatch(viewSource, /when\(\s*GLOBAL_STATE\.workspaceMode/,
65:     "switching pages preserves the core DOM surfaces");
66:   assert.match(stylesSource, /\.workspace-hidden\s*\{[^}]*display:\s*none\s*!important;/s);
67:   assert.match(stylesSource, /\.workspace-panel\.workspace-hidden\s*\{[^}]*display:\s*flex\s*!important;[^}]*position:\s*absolute\s*!important;[^}]*visibility:\s*hidden;[^}]*pointer-events:\s*none;/s);
68:   assert.match(stylesSource, /#machine-workspace\s*\{/);
69:   const translationsSource = read("src/i18n/translations.js");
70:   for (const key of ["workspace.navigation", "workspace.machine", "workspace.yarns"])
71:     assert.equal((translationsSource.match(new RegExp(`"${key}"`, "g")) || []).length, 4, `${key} is translated in every supported language`);
72:   assert.equal(JSON.parse(read("package.json")).scripts["validate:workspace-mode"], "node scripts/validate-workspace-mode.mjs");
```

### scripts/validate-gauge-authority.mjs:49–54

```js
49:   function templateValue(template, marker) {
50:     const index = template.strings.findIndex(text => text.endsWith(marker));
51:     assert.notEqual(index, -1, `Template binding ${marker}`);
52:     return template.values[index];
53:   }
54:   function uiGauge() { return Number(templateValue(machinePreviewSettings(), ".value=")); }
```

### scripts/validate-gauge-authority.mjs:156–175

```js
156:     await check("UI rejects 240 visibly, keeps canonical 32, accepts correction and decimals", () => {
157:       loadJSON(project(32));
158:       const input = { value: "240", message: "", reports: 0,
159:         setCustomValidity(message) { this.message = message; },
160:         reportValidity() { this.reports++; } };
161:       const change = templateValue(machinePreviewSettings(), "@change=");
162:       change({ target: input });
163:       assert.equal(state.GLOBAL_STATE.machineGauge, 32);
164:       assert.match(input.message, /Gauge/i);
165:       assert.equal(input.reports, 1);
166:       input.value = "32.5";
167:       change({ target: input });
168:       assert.equal(input.message, "");
169:       assert.equal(state.GLOBAL_STATE.machineGauge, 32.5);
170:       assert.equal(uiGauge(), 32.5);
171:     });
172:     await check("UI pitch follows current canonical Gauge even with stale preview metrics", () => {
173:       state.dispatch({ machineGauge: 32, yarnLengthMetrics: { needlePitchMm: 25.4 / 64 } });
174:       assert.ok(machinePreviewSettings().values.includes("0.794"));
175:     });
```

### scripts/validate-path-uv-yarn-texture.mjs:452–469

```js
452: const librarySource = read("src/views/yarnLibrary.js");
453: for (const token of ["importYarnPbr", "clearYarnPbr", "yarn-pbr-controls", "yarn-pbr-maps"]) {
454:   assert.match(librarySource, new RegExp(token), "the retained Library exposes PBR import/clear and map metadata");
455: }
456: const translationsSource = read("src/i18n/translations.js");
457: for (const key of [
458:   "yarnLibrary.pbrImport",
459:   "yarnLibrary.pbrReplace",
460:   "yarnLibrary.pbrClear",
461:   "yarnLibrary.pbrRepeatLength",
462:   "yarnLibrary.pbrHelp",
463: ]) {
464:   assert.match(
465:     translationsSource,
466:     new RegExp(`"${key}"`),
467:     `translations must include ${key}.`
468:   );
469: }
```

### scripts/validate-yarn-library.mjs:247–263

```js
247:   const camReference = state().singleJerseyCamProgram;
248:   stateModule.dispatch({ workspaceMode: "yarns" });
249:   assert.ok(view());
250:   assert.equal(state().singleJerseyCamProgram, camReference);
251:   const viewSource = fs.readFileSync("src/views/view.js", "utf8");
252:   const taskbar = fs.readFileSync("src/views/taskbar.js", "utf8");
253:   const yarnView = fs.readFileSync("src/views/yarnLibrary.js", "utf8");
254:   assert.match(viewSource, /id="yarn-library-workspace"/);
255:   assert.match(taskbar, /workspaceMode:\s*"yarns"/);
256:   assert.match(yarnView, /queryYarnLibrary/);
257:   for (const language of Object.values(translations)) {
258:     assert.ok(language["workspace.yarns"]);
259:     assert.ok(language["yarnLibrary.inUse"]);
260:     assert.ok(language["yarnLibrary.pbrImport"]);
261:     assert.ok(language["yarnLibrary.pbrRepeatLength"]);
262:     assert.ok(language["yarnLibrary.pbrRepeatInvalid"]);
263:   }
```

### scripts/validate-single-jersey-execution-integration.mjs:275–295

```js
275: const emptyStateText = {
276:   "zh-CN": "还没有三角和排针设置。在左侧“三角座 / 排针”页设置后，这里显示最终织物。",
277:   "zh-TW": "還沒有三角和排針設定。在左側「三角座 / 排針」頁設定後，這裡顯示最終織物。",
278:   en: "No cam program and needle arrangement yet. Set them on the “Cam / Needles” page on the left to show the final fabric here.",
279:   vi: "Chưa có thiết lập cam và bố trí kim. Hãy thiết lập ở trang “Cam / Kim” bên trái để hiển thị vải hoàn chỉnh tại đây.",
280: };
281: function assertClassicEmptyState(simulationView, reason) {
282:   const originalLanguage = runtimeState.language;
283:   for (const [language, text] of Object.entries(emptyStateText)) {
284:     runtimeState.language = language;
285:     const markup = renderedMarkup(simulationView());
286:     const emptyState = markup.match(/<div\b[^>]*\bid="sim-after-container"[^>]*>\s*<p\b[^>]*\bclass="simulation-empty-state"[^>]*>([\s\S]*?)<\/p>/);
287:     assert.ok(emptyState, `${reason} (${language}): Classic must render an empty-state paragraph inside the final-fabric viewport.`);
288:     assert.equal(emptyState[1].trim(), text, `${reason} (${language}): show the machineNotConfigured translation.`);
289:     assert.doesNotMatch(markup, /class="yarn-solver-feedback"/, `${reason} (${language}): do not render solver feedback.`);
290:     const checkbox = markup.match(/<input\b[^>]*\bid="operation-demo-toggle"[^>]*>/)?.[0];
291:     const disabledFieldset = markup.match(/<fieldset\b[^>]*\bdisabled(?=\s|>)[^>]*>(?:(?!<\/fieldset>)[\s\S])*?<input\b[^>]*\bid="operation-demo-toggle"[^>]*>/);
292:     assert.ok(checkbox && (/\bdisabled(?:\s|>|\/)/.test(checkbox) || disabledFieldset),
293:       `${reason} (${language}): the demo checkbox must be disabled, directly or by its fieldset.`);
294:   }
295:   runtimeState.language = originalLanguage;
```

### scripts/validate-single-jersey-execution-integration.mjs:768–786

```js
768: assert.match(runSimulationSource, /id="machine-execution-error"/);
769: assert.match(runSimulationSource, /role="alert"/);
770: const machineExecutionErrorTemplate = runSimulationSource.match(
771:   /<div\s+id="machine-execution-error"[\s\S]*?<\/div>/
772: )?.[0];
773: assert.ok(
774:   machineExecutionErrorTemplate,
775:   "the machine execution error must be rendered as a dedicated DOM-owned container."
776: );
777: assert.match(machineExecutionErrorTemplate, /aria-live="polite"/);
778: assert.doesNotMatch(
779:   machineExecutionErrorTemplate,
780:   /\$\{/,
781:   "Lit must not own child content inside the imperative machine error container."
782: );
783: assert.match(
784:   runSimulationSource,
785:   /function setMachineExecutionError\(message\)[\s\S]*?document\.getElementById\("machine-execution-error"\)[\s\S]*?errorElement\.hidden\s*=\s*message\s*===\s*null;[\s\S]*?errorElement\.textContent\s*=\s*message\s*\?\?\s*"";/,
786:   "setMachineExecutionError must remain the sole content owner for the machine error container."
```

### scripts/validate-yarn-length-failure-integration.mjs:158–161

```js
158:   const { getYarnLengthFeedbackRows, yarnLengthSolverFeedback } = await server.ssrLoadModule("/src/views/yarnLengthSolverFeedback.js");
159:   const rows = getYarnLengthFeedbackRows(current);
160:   assert.equal(rows.length, 5);
161:   assert.equal(rows.find(row => row.feedIndex === 0 && row.yarnIndex === 1).result.appliedToSimulation, false);
```

### scripts/validate-yarn-length-failure-integration.mjs:167–196

```js
167:   assert.equal(current.previewValidity, "INVALID", "Unexpected solver errors are visible, never validated");
168:   current.yarnLengthSolverResults.forEach(result => {
169:     assert.equal(result.status, "ERROR");
170:     assert.equal(result.appliedToSimulation, false);
171:     assert.equal(result.failureReason, "ERROR");
172:     assert.equal(result.errorMessage, "solver integration fault");
173:   });
174:   assert.ok(templateText(yarnLengthSolverFeedback()).includes("求解失败：solver integration fault"));
175:   globalThis.solverFaultForTest = null;
176:   actions.setSingleJerseyFeedYarnLength(0, 0, 23); flushTimers();
177:   assert.equal(current.previewValidity, "PARTIAL", "Solver error -> normal computation recovers");
178:   globalThis.solverOptionsForTest = { maxIterations: 1 };
179:   setLengths([24, 24, 24, 24]);
180:   assert.equal(current.previewValidity, "INVALID", "Iteration limit cannot validate targets");
181:   current.yarnLengthSolverResults.filter(result => result.yarnIndex === 0).forEach(result => {
182:     assert.equal(result.status, "MAX_ITERATIONS");
183:     assert.equal(result.appliedToSimulation, false);
184:     assert.equal(result.failureReason, "MAX_ITERATIONS");
185:   });
186:   assert.ok(templateText(yarnLengthSolverFeedback()).includes("达到迭代上限，未在容差内收敛"));
187:   delete globalThis.solverOptionsForTest;
188:   globalThis.pathNotAppliedForTest = true;
189:   setLengths([23, 23, 23, 23]);
190:   assert.equal(current.previewValidity, "INVALID", "Convergence alone cannot prove path application");
191:   current.yarnLengthSolverResults.filter(result => result.yarnIndex === 0).forEach(result => {
192:     assert.equal(result.status, "CONVERGED");
193:     assert.equal(result.appliedToSimulation, false);
194:     assert.equal(result.failureReason, "PATH_NOT_APPLIED");
195:   });
196:   assert.ok(templateText(yarnLengthSolverFeedback()).includes("求解路径未能应用到当前预览"));
```

### scripts/validate-preview-mode-isolation.mjs:142–156

```js
142:   function findTemplate(value, id) {
143:     if (value?.strings?.join("").includes(id)) return value;
144:     for (const child of Array.isArray(value) ? value : value?.values ?? []) {
145:       const found = findTemplate(child, id); if (found) return found;
146:     }
147:     return null;
148:   }
149:   const trialTemplate = findTemplate(runner.simulationView(), 'id="structure-line-trial-toggle"');
150:   assert.ok(trialTemplate);
151:   const trialClick = trialTemplate.values[trialTemplate.strings.findIndex(text => text.trimEnd().endsWith("@click="))];
152:   assert.equal(typeof trialClick, "function");
153:   const sceneStart = globalThis.__previewScenes.length;
154:   trialClick();
155:   const trialScenes = globalThis.__previewScenes.slice(sceneStart);
156:   const machineTrial = trialScenes.find(scene => scene.target === "front-arranged");
```

### scripts/validate-preview-mode-isolation.mjs:309–324

```js
309:   const source = fs.readFileSync("src/components/runSimulation.js", "utf8");
310:   assert.doesNotMatch(source, /from\s+["'][^"']*(?:yarnSimulation|yarnTextureBrush|yarnUvWebglRenderer)/,
311:     "The app runner never imports the legacy PBR facade.");
312:   const classicLibrary = fs.readFileSync("src/views/view.js", "utf8");
313:   assert.match(classicLibrary, /yarnLibraryWorkspace\(\)/, "Classic keeps its metadata library.");
314:   const { pbrWorkbench } = await server.ssrLoadModule("/src/views/pbrWorkbench.js");
315:   const pbrTemplate = pbrWorkbench();
316:   for (const eventName of ["keydown", "keyup"]) {
317:     const index = pbrTemplate.strings.findIndex(text => text.trimEnd().endsWith(`@${eventName}=`));
318:     const handler = pbrTemplate.values[index];
319:     assert.equal(typeof handler, "function", `Advanced native controls must isolate ${eventName} from Classic shortcuts.`);
320:     const prior = current(); let stopped = 0;
321:     handler({ target: { tagName: "INPUT" }, stopPropagation() { stopped++; },
322:       preventDefault() { assert.fail("Native color/repeat editing and Ctrl+Z must keep their default action."); } });
323:     assert.equal(stopped, 1); assert.equal(current(), prior);
324:   }
```

### scripts/validate-operation-demo.mjs:37–58

```js
37: const { operationPreviewOverlay, machineOperationDemo } = await import("../src/views/machineOperationDemo.js");
38: for (const dpr of [1, 1.25, 2, 3]) {
39:   globalThis.devicePixelRatio = dpr;
40:   const overlay = operationPreviewOverlay({ canvasWidth: 800, canvasHeight: 600,
41:     displayWidth: 400, displayHeight: 300, paths: all });
42:   assert.deepEqual(overlay.values.slice(0, 2), [400, 300],
43:     "Overlay CSS dimensions must stay matched to the rendered Canvas after DPR changes");
44: }
45: function* templates(value) {
46:   if (Array.isArray(value)) { for (const item of value) yield* templates(item); }
47:   else if (value?.strings) { yield value; yield* templates(value.values); }
48: }
49: for (const paths of [[], [{ ...all[0], selected: true }]]) {
50:   const view = machineOperationDemo({ enabled: true,
51:     preview: { row: 0, needle: 0, width: 1, height: 1, operation: "M", operations: ["M"], paths },
52:     camProgram: { tracks: [["M"]] }, arrangement: [1], language: "zh-CN",
53:     onChange() {}, onFocus() {} });
54:   const controls = [...templates(view)].find(template => template.strings.some(s => s.includes('id="operation-focus"')));
55:   const binding = controls.strings.findIndex(s => s.includes('id="operation-focus"'));
56:   assert.equal(controls.values[binding], paths.length === 0,
57:     "No endpoint association must disable focus instead of panning to unrelated row paths");
58: }
```

### scripts/validate-code-guide.mjs:119–131

```js
119:       const sourcePath = path.join(root, entry.file);
120:       if (!fs.existsSync(sourcePath)) {
121:         failures.push(`${key}.file does not exist: ${entry.file}`);
122:       } else if (typeof entry.anchor === "string" && entry.anchor.trim()) {
123:         const sourceLines = fs.readFileSync(sourcePath, "utf8").split(/\r?\n/);
124:         const actualLine =
125:           sourceLines.findIndex((line) => line.includes(entry.anchor)) + 1;
126:         if (actualLine === 0) {
127:           failures.push(`${key}.anchor not found in ${entry.file}: ${entry.anchor}`);
128:         } else if (generatedLines[key] !== actualLine) {
129:           failures.push(
130:             `${key} generated line must equal ${actualLine}, received ${generatedLines[key]}`
131:           );
```

### scripts/validate-code-guide.mjs:326–340

```js
326: requireSourceTokens("src/index.js", [
327:   'import { isCodeGuideMode } from "./codeGuide/mode"',
328:   'import { initCodeGuideEvents } from "./codeGuide/codeGuideEvents"',
329:   'data-code-guide-key="layout.split"',
330: ]);
331: requireSourcePattern(
332:   "src/index.js",
333:   /if\s*\(\s*isCodeGuideMode\(\)\s*\)\s*\{\s*initCodeGuideEvents\(\)\s*;?\s*\}\s*else\s*\{\s*isMobile\(\)\s*\?\s*initTouch\(\)\s*:\s*initKeyboard\(\)\s*;?\s*\}/,
334:   "must initialize guide interception instead of keyboard or touch business listeners in guide mode"
335: );
336: requireSourceTokens("src/views/view.js", [
337:   'import { codeGuideOverlay } from "../codeGuide/codeGuideOverlay"',
338:   "codeGuideOverlay()",
339: ]);
340: requireSourceTokens("styles.css", [".code-guide-drawer"]);
```

### scripts/validate-code-guide.mjs:655–660

```js
655:     assert.deepEqual(Object.keys(map.CODE_GUIDE_MAP).sort(), [...REQUIRED_KEYS].sort());
656:     for (const key of REQUIRED_KEYS) {
657:       const entry = map.getCodeGuideEntry(key);
658:       assert.deepEqual(entry, { ...definitions[key], line: generatedLines[key] });
659:       assert.equal(map.createVSCodeHref(entry, "C:/TEST/knitscape"),
660:         `vscode://file/C:/TEST/knitscape/${entry.file}:${generatedLines[key]}`);
```

### scripts/validate-project-load-lifecycle.mjs:372–385

```js
372:   await check("formal export and package retain the existing schema without lifecycle state", async () => {
373:     loadJSON(project("Round trip"));
374:     newPattern();
375:     const data = getProjectData();
376:     assert.deepEqual(Object.keys(data).sort(), ["width", "height", "repeats", "yarnPalette",
377:       "yarnSequence", "yarnPlies", "yarnLibrary", "singleJerseyCamProgram",
378:       "needleArrangement", "needleArrangementInputs", "machineGauge"].sort());
379:     const opened = await readProjectPackage(await createProjectPackage(data));
380:     try {
381:       assert.deepEqual(Object.keys(opened.project).sort(), [...Object.keys(data), "format", "version"].sort());
382:       assert.equal(opened.project.version, 2);
383:       assert.deepEqual([opened.project.width, opened.project.height], [48, 60]);
384:       assert.equal(opened.project.yarnLibrary[0].name, "Round trip");
385:     } finally { opened.registry.clear(); }
```

### scripts/validate-sop-machine-preview-input.mjs:115–185

```js
115:             `${stored.assetRef}#sha256=${sha256(Buffer.from(await asset.arrayBuffer()))}`);
116:         }
117:       }
118:     }
119:     function stableData(value, key = "") {
120:       if (key === "assetRef") {
121:         assert.ok(assetIdentities.has(value), `Unmapped runtime asset reference ${value}`);
122:         return assetIdentities.get(value);
123:       }
124:       if (Array.isArray(value)) return value.map(item => stableData(item));
125:       if (value !== null && typeof value === "object")
126:         return Object.fromEntries(Object.entries(value).map(([name, child]) => [name, stableData(child, name)]));
127:       assert.notEqual(value, undefined, "Captured material fields must not silently disappear during JSON serialization");
128:       if (typeof value === "number") assert.ok(Number.isFinite(value), "Captured values must be finite JSON numbers");
129:       return value;
130:     }
131:
132:     state.StateMonitor.register([runner.runSimulation()]);
133:     runner.flushSimulationPreviews();
134:     assert.equal(observation.executions.length, 1, "Import must reach the sole Machine execution entry once");
135:     const execution = observation.executions[0];
136:     assert.ok(execution, "SOP must produce a Machine execution input");
137:     const snapshot = runner.getCurrentSimulationSnapshots().machine;
138:     assert.ok(snapshot && observation.scenes.length, "SOP must reach the real Classic machine renderer");
139:     const scene = observation.scenes.at(-1);
140:     const materials = new Map();
141:     for (const item of scene.renderItems.items) {
142:       const key = `${item.feedIndex}:${item.yarnIndex}:${item.plyIndex}`;
143:       const material = stableData({ yarnIndex: item.yarnIndex, plyIndex: item.plyIndex,
144:         yarnId: item.yarnId, assignmentId: item.assignmentId, legacyCompanion: item.legacyCompanion,
145:         material: item.material, color: item.color, diameter: item.diameter,
146:         ...(Object.hasOwn(item.material, "sequenceMaskColor") ? { sequenceMaskColor: item.sequenceMaskColor } : {}),
147:       });
148:       if (materials.has(key)) assert.equal(firstDifference(materials.get(key).value, material), null,
149:         `SOP renderer material must be uniform within Feed/slot ${key}`);
150:       else materials.set(key, { value: material, itemCount: 0 });
151:       materials.get(key).itemCount++;
152:     }
153:     const feeds = state.GLOBAL_STATE.singleJerseyCamProgram.feeds.map((feed, feedIndex) => {
154:       const plies = [...materials].filter(([key]) => Number(key.split(":")[0]) === feedIndex)
155:         .map(([, entry]) => ({ ...entry.value, itemCount: entry.itemCount }))
156:         .sort((a, b) => a.yarnIndex - b.yarnIndex || a.plyIndex - b.plyIndex);
157:       assert.ok(plies.length, `Feed ${feedIndex} must have renderer material coverage`);
158:       return { feedIndex, yarns: stableData(feed.yarns), plies };
159:     });
160:     return {
161:       packagePath, packageSha256: sha256(bytes),
162:       executionInput: execution.toJSON(),
163:       machineGauge: snapshot.machineGauge,
164:       primaryLengthScaleY: snapshot.primaryLengthScaleY,
165:       primaryYarnDiameter: snapshot.primaryYarnDiameter,
166:       feeds,
167:     };
168:   } finally {
169:     runner?.stopSimulation();
170:     registry?.clear();
171:     await server.close();
172:     for (const [key, descriptor] of savedGlobals) {
173:       if (descriptor) Object.defineProperty(globalThis, key, descriptor);
174:       else delete globalThis[key];
175:     }
176:   }
177: }
178:
179: if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
180:   const fixture = JSON.parse(await fs.readFile(fixturePath, "utf8"));
181:   assert.equal(fixture.provenance.baselineCommit, "8869698");
182:   assert.equal(fixture.provenance.packagePath, packagePath);
183:   const actual = await captureSopMachinePreviewInput();
184:   const difference = firstDifference(fixture.input, actual);
185:   assert.equal(difference, null, `SOP machine preview input changed; do not regenerate the baseline. First mismatch: ${difference}`);
```

### scripts/browser-yarn-length-batch.mjs:53–78

```js
53:   async function select(targets) {
54:     for (const [feed, yarn = 0] of targets) await choice(feed, yarn).check();
55:     const reading = await read();
56:     check(reading.count === `将修改 ${targets.length} 根纱线`, "Exact target count before Apply");
57:     check(reading.selections.filter(item => item.checked).length === targets.length, "Only explicit assignments selected");
58:   }
59:   async function batch(targets, value, name, validity) {
60:     await select(targets);
61:     const selected = await read();
62:     await capture(`${name}-selected`, selected, await tab.screenshot({ fullPage: true }));
63:     await draft().fill(""); await draft().pressSequentially(String(value));
64:     await apply().click();
65:     for (const [feed, yarn = 0] of targets) {
66:       await tab.playwright.locator(`[data-solver-feed="${feed}"][data-solver-yarn="${yarn}"]`)
67:         .filter({ hasText: Number(value).toFixed(4) })
68:         .filter({ hasText: validity === "VALIDATED" ? "CONVERGED" : "UNREACHABLE_TARGET" })
69:         .waitFor({ state: "visible", timeoutMs: 30000 });
70:     }
71:     const reading = await observe(name, validity);
72:     check(reading.feedback === `已更新 ${targets.length} 根纱线`, `${name}: success count`);
73:     check(reading.count === "将修改 0 根纱线" && reading.disabled, `${name}: selection cleared after success`);
74:     return reading;
75:   }
76:   const values = reading => reading.inputs.map(item => Number(item.value));
77:   const solved = (reading, expected) => check(reading.rows.every(row => row.status === "CONVERGED" &&
78:     row.applied === "已应用" && Math.abs(Number(row.solved) - expected(row)) <= 0.00079375), "Applied convergence");
```

### scripts/browser-yarn-length-batch.mjs:96–108

```js
96:     async filters() {
97:       for (const [filter, enabled] of [["odd", [0, 2]], ["even", [1, 3]], ["all", [0, 1, 2, 3]]]) {
98:         await scope().selectOption(filter);
99:         const reading = await read();
100:         check(reading.selections.every(item => !item.checked && item.disabled === !enabled.includes(item.feed)), `${filter}: candidate filter only`);
101:         check(reading.count === "将修改 0 根纱线", `${filter}: must not select assignments implicitly`);
102:       }
103:       await tab.playwright.getByRole("checkbox", { name: "选择 Feed 1", exact: true }).check();
104:       await scope().selectOption("selected");
105:       const filtered = await read();
106:       check(filtered.selections.every(item => !item.checked && item.disabled === (item.feed !== 0)), "Selected Feed is only a filter");
107:       await scope().selectOption("all");
108:       return observe("filters", "VALIDATED");
```

### scripts/browser-yarn-length-batch.mjs:137–146

```js
137:     async invalid() {
138:       await commit(0, 0, 23); await observe("E-before", "VALIDATED");
139:       await select([[0], [0, 1]]);
140:       const before = await read();
141:       for (const value of ["-1", "0", "", "NaN", "Infinity", "abc"]) {
142:         await draft().fill(""); if (value) await draft().pressSequentially(value);
143:         await apply().click();
144:         const rejected = await observe(value === "-1" ? "E" : `E-reject-${value || "empty"}`, "VALIDATED");
145:         check(rejected.feedback.includes("未修改任何纱线") && rejected.feedback.includes("有限正数"), "E: reject notice");
146:         check(JSON.stringify(rejected.rows) === JSON.stringify(before.rows) && JSON.stringify(rejected.inputs) === JSON.stringify(before.inputs), "E: reject keeps every target/result");
```

### scripts/browser-yarn-length-batch.mjs:175–181

```js
175:       const replacement = await observe("D-replaced", "VALIDATED");
176:       check(replacement.selections[0].yarnId !== selected.selections[0].yarnId, "D: actual slot replaced");
177:       check(replacement.feedback.includes("纱线配置已变化"), "D: pre-submit stale warning");
178:       await draft().fill(""); await draft().pressSequentially("27"); await apply().click();
179:       const rejected = await observe("D", "VALIDATED");
180:       check(rejected.feedback === "纱线配置已变化，请重新选择。未修改任何纱线。", "D: stale failure feedback");
181:       check(JSON.stringify(rejected.rows) === JSON.stringify(replacement.rows) && JSON.stringify(rejected.inputs) === JSON.stringify(replacement.inputs), "D: reject whole batch including earlier target");
```

### scripts/browser-yarn-length-structure.mjs:33–49

```js
33:   async function selected(targets) {
34:     for (const [feed, slot = 0] of targets) await choice(feed, slot).press('Space');
35:     check((await read()).count === `将修改 ${targets.length} 根纱线`, 'Explicit assignment count');
36:   }
37:   async function stale(name) {
38:     const before = await read();
39:     check(before.feedback.includes('纱线配置已变化') && before.checked.every(value => !value),
40:       'Immediate stale warning; recreated/moved assignment must never be checked');
41:     await capture(`${name}-stale`, before, await tab.screenshot({ fullPage: true }));
42:     const draft = tab.playwright.getByRole('textbox', { name: '批量设置纱长', exact: true });
43:     await draft.fill(''); await draft.pressSequentially('27');
44:     await tab.playwright.getByRole('button', { name: '应用', exact: true }).press('Enter');
45:     const after = await read();
46:     check(after.feedback === '纱线配置已变化，请重新选择。未修改任何纱线。', 'Clear failure feedback');
47:     check(after.count === '将修改 0 根纱线' && after.disabled && after.checked.every(value => !value), 'Old selection cleared');
48:     check(after.validity === before.validity && JSON.stringify(after.inputs) === JSON.stringify(before.inputs) &&
49:       JSON.stringify(after.rows) === JSON.stringify(before.rows), 'No wrong target/result mutation on rejected batch');
```
