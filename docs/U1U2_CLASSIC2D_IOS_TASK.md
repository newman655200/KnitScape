# U1+U2 任务书：任务栏与 Classic 2D（三角座 / 排针、纱线库）iOS 改版

- 起草：架构师（Claude），2026-11-30；依据仓库 `main @ 77967eb`（C1-2）、`ui-preview @ 5d75246`。
- 状态：**U-0 授权**（入库 + 清点报告，纯文档，停下等审查）。U-1～U-4 的内容写在本文件：清点获架构师书面批准后连续做 U-1、U-2；U-3、U-4 各自要等前一步复核通过的书面批准（见 §6）。
- 效果图：设计画布 https://claude.ai/artifact/GomEXnMVePJzm1uiJ3Lus4（用户 2026-11-30 确认）。随本文件转交的 `U1U2_参考稿.zip` 是画布的静态导出（`html/*.html` + `png/*.png`，11 个画板），**不入仓库**。参考稿用来核对结构、尺寸、颜色和中文文字；代码按 `docs/UI_STYLE_GUIDE.md` 用 lit-html 和 `ios-` 类名重写，不照搬参考稿的写法。
- 参考稿里的图（最终织物、纱线库的贴图缩略图）是截图或示意色块；`Issues` 画板的问题是构造的例子（针型 3 第 5、6 路改为不织、总路数 90），界面按真实数据显示。

---

## 0. 一句话目标

把任务栏和 Classic 2D 两个子页面（三角座 / 排针、纱线库）改成 iOS 风格；三角座 / 排针页加上可织性检查（M1-2）和“勾路 → 选纱线 → 设纱长”的批量设置；纱线材质编辑从 PBR 页搬到纱线库；可织性检查设置随项目文件保存。机器预览、纱长求解、渲染的计算一律不改。

## 1. 用户决定（2026-11-30，以本节为准）

1. 排针**保留 4 个输入框**，用户手输；4 个框按顺序连成一个循环（例如 11、22、33、44 → 11223344，每个数字是一根针的针型号）。输入规则沿用 `parseNeedleArrangementInputs`，不改。
2. 纱线材质（纯色 / 回退颜色、PBR 导入 / 替换 / 清除、物理重复长度）**搬到纱线库详情**，PBR 页只留预览和一个跳转入口。
3. 可织性检查的机台值（针道数、总针数、总路数）和工艺上限（连续集圈、连续不脱圈、最长浮线）**存进项目文件**。
4. 目标纱长求解大表**并入“每路纱线与纱长”表**，右侧只留最终织物。**必须有批量设置纱长**：勾选若干路前面的选择框 → 点“批量设置纱长” → 选纱线 → 进入设置纱长 → 一次设好全部勾选的路。
5. 以前的决定照旧：语言在设置第一行；任务栏窄于 1400 px 只留图标；新建清空三角、排针、机号、预览范围（本任务再加上可织性检查设置），保留纱线库；撤销等“真撤销”任务完成后再放回任务栏。

架构师补充（用户未反对即执行）：
- A1 勾选的路里，同一支纱线的输入方式不同时，在设置纱长那一步选一种，应用后这几路统一为它（现有 `MIXED_LENGTH_INPUT_MODES` 是拒绝，见 §3.3）。
- A2 新建时把可织性检查设置恢复为全部未填，新建确认文字相应改写（§4.6）。
- A3 窄于 1100 px 时三栏改为上下排列（左栏 → 中间 → 最终织物），页面整体滚动。

## 2. 范围总表

| 步骤 | 内容 | validate 项数 | 停下 |
|---|---|---|---|
| U-0 | 本文件入库；附录 A 追加到 C1 任务书；清点报告 | 50（纯文档不跑） | 是，等清点批准 |
| U-1 | 领域与状态：检查设置、检查结果结构化、按路批量设纱长 | 50 → 51 | 否，接着 U-2 |
| U-2 | 任务栏 + 三角座 / 排针页 + 最终织物 + 设置面板 + 新建框 | 51 → 52 | 是，等浏览器复核 |
| U-3 | 纱线库页 + 纱线材质搬家 + PBR 页入口 | 52 | 是，等浏览器复核 |
| U-4 | 文档 | 52（纯文档不跑） | 是 |

**全程禁止修改**：`src/fabricForm/`、`src/fabricTexture/`、`src/simulation/`、`src/adapters/`、`src/domain/singleJerseyMachine.js`、`src/components/simulationCoordinator.js`、`src/components/simulationPreviewHost.js`、`src/views/fabricTextureWorkbench.js`、`public/current-SOP.knitscape`、`scripts/fixtures/`、`docs/archive/`（本任务新建的归档目录除外）、全部金标准基线；`package.json` 只许新增本文件写明的两个检查脚本并接进 `validate`；不新增依赖；不升项目格式版本。

## 3. 领域与状态（U-1）

### 3.1 可织性检查设置

- 新文件 `src/domain/knittabilitySettings.js`（纯函数，不 import 本仓库其他模块）：
  - `DEFAULT_KNITTABILITY_SETTINGS`：`{ machine: { trackCount: null, needleCount: null, feederCount: null }, limits: { maxConsecutiveTucks: null, maxHeldCourses: null, maxFloatNeedles: null } }`（深度冻结）。
  - `normalizeKnittabilitySettings(value)`：`undefined` → 默认值的新副本；否则必须是对象，`machine`、`limits` 各为对象且只认上面 6 个键（其他键丢弃），每个值为 `null` 或正安全整数；不满足时抛 `TypeError`（文字说明哪个字段）。返回新对象，不修改输入。
- `src/state.js`：新增 `knittabilitySettings: DEFAULT_KNITTABILITY_SETTINGS 的副本`。
- `src/actions/projectPackage.js`：`PROJECT_FIELDS` 加 `"knittabilitySettings"`；保存时写 `normalizeKnittabilitySettings` 的结果。**不升 `version`、不加 `requiredCapabilities`**（这是可选字段，旧版软件读到会忽略）。
- `src/actions/importers.js`：`loadJSON` 读取 `knittabilitySettings`（缺失 → 默认值；不合法 → 与其他不合法字段同样拒绝导入，状态不变）；`newPattern` 把它恢复为默认值。
- 修改检查设置的 action：`setKnittabilitySetting(group, key, value)`（`group` 为 `machine` / `limits`），值经 `normalizeKnittabilitySettings` 校验后 dispatch；不合法返回 `{ ok: false, reason }`，状态不变。

### 3.2 可织性检查结果结构化

`src/domain/singleJerseyKnittability.js` 只做**增补**，现有字段、`message` 文字和全部现有断言不变：

- `MACHINE_CONFIG_INVALID` 的 issue 增加 `details`：
  - 三角为 null 或没有针道 → `{ kind: "CAM_MISSING" }`；
  - 排针为空 → `{ kind: "ARRANGEMENT_EMPTY" }`；
  - 排针里有针型号大于针道数 → `{ kind: "NEEDLE_TYPE_EXCEEDS_TRACKS", needleType: 最大的超出针型号, trackCount }`；
  - 其他 → `{ kind: "OTHER" }`（界面显示通用中文说明，原英文错误只放进“技术详情”）。
  判断在调用 `resolveSingleJerseyOperations` 之前做，只为分类；是否出错仍以原调用为准。
- `*_OVER_LIMIT` 三类 issue 增加 `details: { value, limit }`。
- 仍只允许 `import "./singleJerseyMachine.js"`。

### 3.3 按路批量设置纱长

新增纯函数（放在 `src/domain/yarnLengthBatch.js`，现有导出不删不改）：

```text
listYarnLengthBatchChoices(camProgram, feedIndices)
  → [{ yarnId, feedIndices: [...], slots: [{ feedIndex, yarnIndex }],
       lengthInputMode: "directTarget" | "relaxedWithDraft" | "MIXED",
       current: { directTarget, relaxedLength, draftRatio } 各为相同值或 null }]
  // 按 yarnId 分组，按第一次出现的（路，纱线位）排序；同一路里同一 yarnId 出现多次时每处都算

planYarnLengthBatchByFeeds(camProgram, request, currentStructureRevision)
  request = { structureRevision, feedIndices, yarnId, lengthInputMode,
              targetLength?          // directTarget 时必填
              relaxedLength?, draftRatio? }   // relaxedWithDraft 时两个都必填
  → { ok: true, changes: [{ feedIndex, yarnIndex, before, after }] }
     before / after = { lengthInputMode, directTarget, relaxedLength, draftRatio, effectiveTarget }
  → { ok: false, reason }，reason ∈ STALE_ASSIGNMENT_STRUCTURE、NO_FEEDS、INVALID_FEED、
     YARN_NOT_IN_FEEDS、INVALID_LENGTH_INPUT_MODE、INVALID_YARN_LENGTH、INVALID_DRAFT_RATIO、
     INVALID_EFFECTIVE_YARN_LENGTH
```

- 改动的是勾选路里所有 `yarnId` 相同的纱线位；没有这支纱线的路不改。
- 应用后每个被改的纱线位：`lengthInputMode` 设为请求的方式；`directTarget` 时写 `yarnLengthCmPer100Needles`、删除 `relaxedLengthCmPer100Needles` 和 `draftRatio`；`relaxedWithDraft` 时写这两个字段、删除 `yarnLengthCmPer100Needles`。其他字段（`yarnId`、`tensionCN`、`placement` 等）原样保留。数值校验沿用 `validateYarnLengthInput`，结果用 `resolveYarnLengthInput` 复核（与单格编辑同一规则）。
- action `applyYarnLengthBatchByFeeds(request)`（放在 `src/actions/singleJerseyCamProgram.js`）：调 plan，成功则一次 dispatch 新三角，同时清空 `yarnLengthSolverResults`、`previewValidity` 置 `DESIGN_PREVIEW`（与现有 `setSingleJerseyFeedYarnLengths` 相同）；返回 `{ ok, updatedCount }` 或 `{ ok: false, reason }`。
- 现有 `setSingleJerseyFeedYarnLengths`、`validateYarnLengthBatch*`、`preflightYarnLengthBatch`、`getSingleJerseyFeedIndices` 保留（现有检查在用），新界面不再调用前三个。

### 3.4 新检查 `validate:u1u2-domain`（U-1，50 → 51）

脚本 `scripts/validate-u1u2-domain.mjs`，纯 Node，至少覆盖：
- (a) `normalizeKnittabilitySettings`：默认值；6 个键各自的 null / 正整数 / 0 / 负数 / 小数 / 字符串；未知键丢弃；输入不被修改。
- (b) 项目往返：SOP 包（`public/current-SOP.knitscape`）经 `readProjectPackage → loadJSON` 后 `knittabilitySettings` 为默认值；设一组值后 `createProjectPackage → readProjectPackage → loadJSON` 逐键相同；包的 `version` 与改前相同；含不合法 `knittabilitySettings` 的 JSON 导入被拒且状态不变；`newPattern` 后为默认值。
- (c) `details`：CAM_MISSING、ARRANGEMENT_EMPTY、NEEDLE_TYPE_EXCEEDS_TRACKS（排针 `[1,2,3,5]`、4 针道 → `needleType 5, trackCount 4`）、三类 OVER_LIMIT 的 `value / limit`；现有 `message` 逐字不变。
- (d) 批量：SOP 三角勾选第 1–3 路，`listYarnLengthBatchChoices` 给出两支纱线（N6 3 路 directTarget、20D 3 路 relaxedWithDraft，current 值正确）；N6 设 23.5 → 改 3 处、其他 13 处逐字段不变；20D 设 8.5 × 3.0 → effectiveTarget 25.5；对 20D 用 directTarget 24 → 3 处统一为直接给目标且放松字段被删除；混合方式的构造例统一后正确；结构版本不符、路号越界、纱线不在勾选路、0 / 负数 / 非数字、牵伸使目标无效，各返回对应 reason 且三角不变。
- (e) 纯度：输入深度冻结后调用不报错；同输入两次结果深度相等。

## 4. 界面（U-2、U-3）

### 4.1 通用

- 迁移后的根元素带 `data-ui="ios"`：任务栏、三角座 / 排针工作区、最终织物区、纱线库工作区、设置面板、新建确认框、本任务新增的全部面板与菜单。PBR 页只做 §4.5 的改动，不迁移。
- 新样式写在 `styles.css` 的 iOS 段，选择器以 `[data-ui="ios"]` 开头。旧规则只有在 U-0 清点里列出并获批准后才能删除。
- 颜色、字号、间距、圆角、阴影、分组列表、分段控件、步进器、胶囊按钮、面板、空状态一律按 `docs/UI_STYLE_GUIDE.md`；规范没写到的按参考稿。新增图标写进 `src/ui/iosIcons.js`（图案取自参考稿）。
- 模态框用原生 `<dialog>` + `showModal()`，并写明 `margin: auto`（全局 `* { margin: 0 }` 会让它贴在左上角）；点遮罩、Esc、“完成”关闭，焦点回到触发控件。菜单（⋯、快速勾选、输入方式）用可键盘操作的弹出菜单（`role="menu"` / `menuitem` / `menuitemcheckbox`），Esc 关闭。
- **文字**：中文以参考稿为准（本文件另有写明的除外）；全部新文字走 i18n，四种语言（zh-CN、zh-TW、en、vi）都要有。zh-TW 按台湾用词，en、vi 参照现有词条的用词。回报列出全部新增、修改、删除的键及四语文字。界面上不出现 `Feed`、`Yarn`、`Cam Program`、`CONVERGED`、`VALIDATED` 等内部名称（技术详情除外）。
- **code-guide**：现有 20 个 `data-code-guide-key` 全部保留，挂在新界面上功能相同的控件上（U-0 清点给出对应表）；行号变化用现有生成脚本重新生成 `generatedLines.json`。
- 预览、求解、渲染的触发与结果不变：`#sim-after-container` 及其中画布的 id、类名、层次保持原样，只改外层布局和控件；预览尺寸仍由“预览针数 / 行数”决定。

### 4.2 任务栏（U1，参考稿 `Taskbar`）

一行：logo + 标题；工作区分段（Classic 2D / PBR + 2.5D / 面料纹理（实验））；Classic 2D 时第二个分段（三角座 / 排针、纱线库，带小图）；右侧新建、导入、导出（绿字）、设置、全屏。窗口宽 ≥ 1400 px 时按钮带文字，窄于 1400 px 只留图标（`aria-label` 与 `title` 为按钮名）。窄于 1100 px 两个分段换到第二行。行为与现在相同。

### 4.3 三角座 / 排针页（U2，参考稿 `Main`、`Issues`、`Empty`、`Laptop`、`Assign`、`Batch`、`BatchSheets`、`Sheets`）

布局：左栏 320 px（窄于 1400 px 为 300）；右侧最终织物 36%（窄于 1400 px 为 34%）；中间自适应；窄于 1100 px 按 A3 上下排列。左栏与中间的“每路纱线与纱长”卡片各自滚动。

**左栏**
1. 标题与说明。
2. “机器与预览”（标签“右侧预览随即更新”）：机号、预览针数、预览行数（带步进器，范围与现在相同）；脚注写针距与“5～500，越大求解越慢”。
3. “排针”：4 个等宽输入框（宽度足够完整显示 `1234`）；下一行“循环”+ 合成结果（`combineNeedleArrangementInputs`）+“撤回”（红字，即现在的撤回排针）+“确认排针”（不能应用时不可用）；再下一行是已应用排针的针型色块（每个针型一种颜色，与三角格子行首色块一致）和“循环 n 针，用到针型 …”。
4. “可织性检查”（标签“只检查，不改织物”），见 §4.4。

**中间 · 三角卡片**
- 标题“三角”、针道数与路数（带步进器，调用现有 resize）、⋯ 菜单（“删除三角…”，确认后调用现有删除）。
- 格子：行 = 针型，列 = 路；格子底色区分成圈 / 集圈 / 不织，下方图例；点击按现有顺序循环（成圈 → 集圈 → 不织）。
- 三角为 null 时显示说明 +“新建三角”（调用现有 create）。

**中间 · 每路纱线与纱长卡片**（一行一支纱线，按路分组）

| 列 | 内容 | 操作 |
|---|---|---|
| 勾选 | 每一路只在第一行有一个勾选框；表头勾选框 = 全选 / 全不选 | 勾选状态是界面状态，`feedYarnStructureRevision` 变化或三角变为 null 时清空 |
| 路 | “第 n 路”+ 小“+” | “+”：有待分配纱线时加到这一路末尾（`assignYarnToFeed`），否则打开纱线库 |
| 纱线 | 色点 + 名称胶囊 | 有待分配纱线时替换为它；否则打开纱线库并选中这支纱线 |
| 输入方式 | “直接给目标 / 实测 × 牵伸”菜单 | 现有 `setSingleJerseyFeedYarnLengthInputMode` |
| 纱长 → 目标 | 直接给目标：一个数字框；实测 × 牵伸：两个数字框 +“= 目标” | 就地编辑，Enter / 失焦提交，沿用现有单格 action 与错误提示 |
| 模型求解 | 状态圆点 + 4 位小数 | 点击打开“求解详情”小面板 |
| ⋯ | 清除纱长、清除牵伸倍率（仅实测 × 牵伸）、移除纱线（只剩一支时不可用） | 现有 action |

- 标题行：求解状态胶囊（§4.4.3）、“快速勾选”菜单（全部路 / 单数路 / 双数路 / 清除勾选）、批量按钮。没有勾选时按钮灰色并在左侧写“先勾选路”；勾选后按钮为蓝色“批量设置纱长（n 路）…”。
- “求解详情”小面板显示：路与纱线、输入方式、放松实测长度、牵伸倍率、目标、模型求解值、状态、是否应用、原因、模型可解范围（文字沿用现有 `yarnSolver.*` 词条）。
- 有待分配纱线（`pendingYarnId`）时，表格上方显示蓝色提示条“正在分配 {纱线}。点表格里的纱线名，换成这支纱线；点“+”加到这一路。”+“完成”（清除待分配）。
- 卡片底部脚注：VALIDATED 等完成状态写“只按模型几何求解，未经实机验证。点“模型求解”一格看可解范围和详情。”；等待中写“正在求解；没有新结果的格显示“—”。”（参考稿 `Issues` 画板把旧数值画成灰色并写“修改三角前的结果”，以本条为准：表格只显示 `getYarnLengthFeedbackRows` 给出的当前结果，不为等待期另存旧值。）

**批量设置纱长（两步面板）**
1. “选纱线”：标题下写“已勾选第 …… 路，这几路用到的纱线”；每支纱线一行（单选）：色点、“纱线 · 名称”、第二行“几路 · 输入方式（不同时写“输入方式不同”）· 现在 值（不同时写“多个值”）”；脚注“一次设置一支纱线；没有它的路不改。”；按钮“下一步：设置纱长”。数据来自 `listYarnLengthBatchChoices`。
2. “设置纱长”：顶部“‹ 选纱线”返回；摘要行“第 …… 路 · 名称 · 共 n 处”；输入方式分段（相同时预选，不同时都不选、必须选一个）；数值框（相同时预填）；“应用后”逐路列“旧目标 → 新目标”（来自 `planYarnLengthBatchByFeeds` 的预览，输入不合法时这一组显示错误说明并禁用应用）；主按钮“应用到 n 路”。
3. 应用成功：关闭面板，保留勾选，标题行左侧短暂显示“已更新 n 处”；失败：面板内显示 reason 对应的中文说明，不关闭。结构版本过期时说明为“纱线分配已改变，请重新勾选”，并清空勾选。

**最终织物区**
- 标题“最终织物”；“全部纱线”菜单（现有查看纱线，没有机器结果时不可用）；正面 / 反面分段（现有翻面）；⋯ 菜单：“机器动作演示”（`menuitemcheckbox`）、“结构线试验”（仅开发版）。
- 深色预览底（`#2C2C2E`）；底部浮动缩放胶囊（缩小、滑杆、放大、适配，沿用现有缩放 action）；预览下方脚注“中心线路径预览；纱线之间的相对位置尚未标定。”
- 机器动作演示打开后，步进控件显示在预览下方（沿用现有 `operationControls`）。**新建、导入、三角变为 null、排针变为空时演示自动关闭**（修正 C1-2 复核遗留：现在勾选会残留）。
- 没有机器结果、不在等待、没有配置错误时显示空状态（C1-2 的条件与 `simulation.machineNotConfigured` 文字保留，样式改为规范的空状态：线框图标 + 标题 + 说明）。等待中：如果现有预览在等待时保留旧图层，旧图变淡（不透明度 0.35）并在顶部显示提示胶囊“正在按新设置更新…（下方为修改前的预览）”；如果不保留，只显示胶囊，不另做缓存。

### 4.4 可织性检查（M1-2）

#### 4.4.1 计算
- 在视图里调用 `checkSingleJerseyKnittability({ camProgram, needleArrangement, machine, limits })`，后两项取自 `knittabilitySettings`；按输入对象引用缓存，输入不变不重算。
- 三角为 null 或排针为空时不调用，显示“未检查”。

#### 4.4.2 显示

| 情形 | 结论行 | 列表 | 统计 |
|---|---|---|---|
| 未检查 | 灰色“未检查”+“填好排针、新建三角后自动检查。” | 无 | 无 |
| 没有 issue 或只有 info | 绿色“可以织”+“没有发现问题 · 循环 L 针 × F 路，用到 k 个针道” | info 灰色列出 | 三项 |
| 只有 warning（可含 info） | 橙色“可以织，有 m 个提醒” | 提醒在前，info 在后 | 三项 |
| 有 error | 红色“有 n 个错误、m 个提醒” | 错误 → 提醒 → info | 三项（配置不合法时无） |

m = 0 时结论行省略“、m 个提醒”，“可以织，有 m 个提醒”只在 m ≥ 1 时出现。

- 每条：级别字（错误 / 提醒 / 说明）+ 说明文字 + 次要说明（如有）+ 动作链接：涉及针型 / 路的写“在三角里定位”，涉及机台值或上限的写“改……”并打开“机台与工艺上限”面板，涉及排针的写“改排针”并聚焦第一个排针框。
- 说明文字按 `code` + `locations` + `details` 在界面里用 i18n 组装，不显示领域函数的 `message`（它只有中文）。zh-CN 文字取 `docs/M1_KNITTABILITY_CHECK_TASK.md` §3.2 与 §3.4 表里的说明文字；`*_OVER_LIMIT` 用“针型 {t} 从第 {f} 路起连续 {value} 路集圈 / 不脱圈，超过上限 {limit} 路。”与“第 {f} 路从第 {p} 针起连续 {value} 针不织，超过上限 {limit} 针。”；`MACHINE_CONFIG_INVALID` 按 `details.kind`：`NEEDLE_TYPE_EXCEEDS_TRACKS` →“排针用到针型 {needleType}，但三角只有 {trackCount} 个针道。”，`OTHER` →“三角或排针设置不完整，暂时不能检查。”（原英文错误放在“技术详情”展开里）；`CAM_MISSING` / `ARRANGEMENT_EMPTY` 不会出现（按“未检查”处理）。
- **定位**：点“在三角里定位”时，三角卡片滚到可见处，相关格子加 2 px 外框（error 用 `#C4130A`，warning 用 `#C75F00`），再点别处或改动三角后取消。格子范围：`FEED_WITHOUT_LOOPS` → 该列；`NEEDLE_TUCKS_WITHOUT_KNIT`、`NEEDLE_OUT_OF_WORK` → 该行；`CONSECUTIVE_TUCKS_OVER_LIMIT`、`HELD_COURSES_OVER_LIMIT` → 该针型行从起始路起连续 value 格（跨过最后一路接回第 1 路）；`IDENTICAL_TRACKS` → 两行；`UNUSED_TRACKS` 不定位（三角里没有这些行时不显示链接）。`FLOAT_OVER_LIMIT` 涉及排针位置，不在三角里定位，链接为“改排针”。
- **统计**：三格“连续集圈 n 路”“连续不脱圈 n 路”“最长浮线 n 针”；下方写“上限 x”或“上限未填”，超出时数值与文字用 `#8A4B00` 并写“上限 x · 超出”；统计为 null 时写“—”。
- 底部一行“机台与工艺上限”（第二行写“k 针道 · N 针 · M 路”，未填的项写“未填”，全部未填写“未填”）→ 打开面板；脚注“软件检查，不是工艺批准。”+“使用范围与局限”（展开显示 `KNITTABILITY_LIMITATIONS` 的五条，四语）。

#### 4.4.3 求解状态胶囊（每路纱线与纱长卡片标题旁）

| 条件 | 胶囊 |
|---|---|
| 等待中（`pending`） | 蓝点“正在求解…” |
| 机器配置错误 | 红点“机器配置错误，未求解” |
| `VALIDATED` | 绿点“纱长求解已收敛 a / r” |
| `PARTIAL` | 橙点“部分目标未应用 a / r” |
| `INVALID` | 红点“目标未应用” |
| `DESIGN_PREVIEW` | 灰点“尚无求解结果” |

a / r：r = 设了目标的纱线位数（`getYarnLengthFeedbackRows` 中 `target !== null` 的行），a = 其中 `result.appliedToSimulation` 为真的行数。

每行“模型求解”圆点：已收敛且已应用为绿；有结果但未应用为橙；失败为红；未设置目标、输入不完整、尚无结果为灰（数值处写“—”）。

#### 4.4.4 机台与工艺上限面板（参考稿 `Sheets` 第一个）
六个数字框，空 = 未填；输入非正整数时框内提示并不保存；修改立即生效（`setKnittabilitySetting`），面板顶部标签“只影响可织性检查，不改织物”，脚注照参考稿（含“机台值和上限随项目文件保存”）。

### 4.5 纱线库（U-3，参考稿 `Yarns`）与 PBR 页

- 左栏 380 px：标题“纱线库”+“新增纱线”；搜索框；“分类”“排序”两个菜单按钮（选项与现在相同）；列表行：色块（有颜色贴图时用 `previewDataUrl`，否则纯色）、名称、第二行“分类 · PBR 已设置 / 纯色 · n 路在用 / 未使用”。点行在右侧显示详情（选中项是界面状态，不存进项目；没有选中项或选中的纱线被删除时，显示列表第一支）。
- “新增纱线”：用默认名“新纱线”（已存在时加序号）和分类 OTHER 调用 `addYarnAsset`，然后选中它。
- 右侧详情：标题行（色块、名称、“分类 · 更新于 · 在用路”、蓝色“分配到路…”、⋯ 菜单里“删除纱线…”）；“基本信息”（名称、分类，就地修改，调用 `updateYarnAsset`，名称为空时提示不保存）；“外观”（标签“各页预览随即更新”）：纯色 / 回退颜色（现有颜色输入与校验）、PBR 贴图（替换 / 导入、清除；有 `previewDataUrl` 时显示颜色贴图缩略图，其余贴图列出名称和文件名，不另生成缩略图）、物理重复长度（现有校验）；“在哪些路使用”（按纱线 id 汇总“第 …… 路 · 纱线 n”，每行可跳到三角座 / 排针页）。
- “分配到路…”：调用 `selectYarnForAssignment` 后切到三角座 / 排针页，表格上方出现提示条（§4.3）。
- 删除：在用时菜单项不可用并在脚注说明“正在使用的纱线不能删除，先在三角座 / 排针页换掉或移除。”；不在用时弹确认框后调用 `deleteYarnAsset`。
- 现有 `yarnLibraryError` 提示照常显示在详情顶部。
- PBR 页：删除 `yarnAppearanceEditor` 的那块，改为一行说明“纱线材质在 Classic 2D 的纱线库里修改。”+ 按钮“去纱线库”（切到 Classic 2D 的纱线库并选中当前 PBR 页所选的纱线，没有则不选）。`yarnAppearanceEditor` 的逻辑搬进纱线库，不复制两份。

### 4.6 设置面板与新建确认框（U-2）

- 设置改为 iOS 面板（参考稿 `Sheets` 第二个）：界面组（语言、反转滚轮），开发组（调试面板）。行为不变。
- 新建确认框改为 iOS 样式，按钮“取消”“新建”，行为不变；`newProject.confirmation` 改为“新建会清空三角座、排针、机号、预览范围和可织性检查设置，纱线库保留。未导出的设置将丢失。”（四语同步）。
- 导出弹窗、调试面板、code-guide 覆盖层本任务不改样式。

## 5. 检查与验证

### 5.1 现有检查的迁移规则（U-2、U-3 适用）

1. 只因读取的元素、选择器、DOM 位置、文案位置或 i18n 键改变而失败的断言，可以改为读取新位置，断言的含义（检查的是哪种行为或事实）不变。
2. 数值、容差、计数、顺序、错误类型与文字、状态转换、计算结果类断言不得修改或放宽。
3. 删除断言、退役整个检查，必须事先在 U-0 清点里列出理由并获批准；未列出的一律不删。
4. 每处迁移在回报里逐条列出：脚本、旧断言（行号与原文）、新断言、属于第 1 条的理由。

### 5.2 新检查 `validate:classic2d-ios-ui`（U-2 新增，51 → 52；U-3 增补）

脚本 `scripts/validate-classic2d-ios-ui.mjs`，沿用现有界面检查的写法（Vite `ssrLoadModule` 渲染 lit 模板，不开浏览器），至少覆盖：
- (a) 任务栏：五个按钮的 `aria-label`；宽度标志切换后只留图标；工作区与子页面分段的选中状态。
- (b) 三角座 / 排针页三种状态：SOP（有结论“可以织”、三项统计 2 / 2 / 0、16 行纱线、胶囊为已收敛）；新建后（“未检查”、三角空状态、织物空状态、演示不可用）；构造问题例（与参考稿 `Issues` 相同输入，1 个错误、1 个提醒、定位格子为针型 3 第 3–6 路）。
- (c) 可织性文字：每个 issue code 至少一例，四语都有非空文字且含正确的针型 / 路号；`MACHINE_CONFIG_INVALID` 不出现英文原错误（技术详情除外）。
- (d) 批量流程：勾选第 1–3 路 → 选纱线列表两项 → 设置 N6 为 23.5 → 三角里恰好 3 处改变；未勾选时按钮不可用；结构版本变化后勾选清空。
- (e) 演示：开启后新建、导入、清空排针，演示都关闭。
- (f) 检查设置面板：输入、清空、非法值不保存；新建后恢复未填。
- (g) U-3 增补：纱线库详情的材质控件存在且 PBR 页不再渲染材质编辑器；“分配到路…”后 `pendingYarnId` 设置且切到三角座 / 排针页；在用纱线删除不可用。
- (h) 内部名称：三角座 / 排针页与纱线库的可见文字里不出现 `Feed`、`Yarn `、`Cam Program`、`CONVERGED`、`VALIDATED`、`DESIGN_PREVIEW`（技术详情和求解详情的原值区除外）。

### 5.3 每步验证

- 改代码的步骤：全量 `npm run validate`（含 golden-eval 7/7、`sop-machine-preview-input`）全部通过、`npm run build` 退出 0。不跑 `golden:fabric-form-solve`；不做额外哈希、双跑或性能测量。
- 纯文档步骤（U-0、U-4）不跑 validate / build，但不得改动 `docs/KnitScape_当前功能与算法.md` 的章节标题、不得在仓库根目录新增文件或目录。
- 改界面的步骤（U-2、U-3）在 main 推送后更新 `ui-preview`（`npm run build` 产物，不带 CNAME），然后停下。

## 6. 执行步骤

**U-0（本次授权）**
1. 核对 HEAD 为 `77967eb`、`git status` 干净。本次两个附件：本文件、`U1U2_参考稿.zip`，存到 `archives\u1u2-classic2d-ios-2026-11-30\U-0\`，不放进仓库工作区。计算两者的 SHA-256 与用户转达的值比较；不一致就停下，回报第一处不同（本文件给行号）。
2. 本文件原样放到 `docs/U1U2_CLASSIC2D_IOS_TASK.md`；`docs/NEXT_TASK.md` 末尾追加一行“U1+U2 立项：任务栏与 Classic 2D iOS 改版，见 U1U2_CLASSIC2D_IOS_TASK。”；把附录 A 的正文（从“### 架构师审查”一行起，到“## 10”之前的最后一个非空行止）原样追加到 `docs/C1_PATTERN_REMOVAL_TASK.md` §5 末尾（先空一行）。
3. 写清点报告 `docs/archive/u1u2-classic2d-ios-2026-11-30/U-0_INVENTORY.md`：
   - ① 每个会受影响的检查脚本（至少核对：读取 `src/views/`、`src/components/runSimulation.js`、`styles.css`、`src/i18n/translations.js`、`src/codeGuide/` 的全部脚本）：读了什么、U-1～U-3 后哪些断言会失败、按 §5.1 的哪一条迁移；需要删除或退役的断言单列并写理由。用 grep 已删或改名的 id / 类名 / 键名核对，不能只看脚本名。
   - ② 20 个 `data-code-guide-key` 的新位置。
   - ③ 拟新增、修改、删除的 i18n 键（只列键名与 zh-CN）。
   - ④ 拟删除的 `styles.css` 旧规则（行号范围与选择器）及读取它们的检查。
   - ⑤ 每个视图文件的处理（重写 / 拆分 / 删除 / 不动）与新文件名。
   - ⑥ 本文件与代码不符、写得不清或互相矛盾之处，以及需要架构师裁定的问题。
4. 以一个 `docs` 提交推送，然后**停下**，等架构师对清点的书面批准（批准文件会列出允许的迁移和裁定）。

**U-1**（清点获批后开始）：按 §3 实现，新增 `validate:u1u2-domain`；一个 `feat` 提交推送。不停，接着 U-2。

**U-2**：按 §4.1–§4.4、§4.6 实现，新增 `validate:classic2d-ios-ui`，按批准的清单迁移现有检查；一个 `feat` 提交推送，更新 ui-preview，**停下**等架构师浏览器复核。

**U-3**：复核通过（书面）后按 §4.5 实现并增补 §5.2 (g)；一个 `feat` 提交推送，更新 ui-preview，**停下**。

**U-4**：复核通过后改文档：`docs/ARCHITECTURE.md`（视图层结构、新模块与新检查）、`docs/UI_STYLE_GUIDE.md`（§6.2“顶栏最后统一迁移”改为已随 U1 迁移；补表格、弹出菜单、两步面板三种组件）、`docs/NEXT_TASK.md` 一行；一个 `docs` 提交推送，停下。

## 7. 完成定义

- [ ] U-0：入库、附录 A 追加逐字节相同、清点报告六项齐全
- [ ] U-1：validate 51/51、build 0；§3.4 (a)–(e) 通过
- [ ] U-2：validate 52/52、build 0；§5.2 (a)–(f)、(h) 通过；迁移逐条列出；ui-preview 已更新
- [ ] U-3：validate 52/52、build 0；§5.2 (g) 通过；ui-preview 已更新
- [ ] U-4：文档完成
- [ ] 全程 §2 禁止范围无改动（`git diff --stat 77967eb..HEAD -- <禁止路径>` 为空）

## 8. 停止条件

1. 需要修改 §2 禁止的内容才能完成。
2. 现有检查失败，且只能按 §5.1 第 2、3 条（修改或删除未获批准的断言）才能通过。
3. 新检查任一项不通过：报告第一个不通过的项和数据，不调整断言。
4. 发现机器预览、纱长求解或渲染的输出因界面改动而变化（`sop-machine-preview-input` 或任何数值检查失败）。
5. validate 或 build 出现与本步无关的失败（在开工时的 HEAD 上同样失败）：只记录，不修。
6. 本文件与代码或参考稿矛盾且影响行为：按本文件做并在回报中列出；影响无法判断时停下。

本文件没写到的细节由执行者自定，在回报中逐条列出。

## 9. 回报格式（写进每个提交的正文）

```text
<type>(<scope>): U-n <一句话>

状态：完成 / 停止（停止条件 #n）
基线：<开工时 HEAD>
附件核对：<文件名、行数、SHA-256>（仅 U-0）
validate：n/n（含 golden-eval 7/7、sop-machine-preview-input），build：退出 0（纯文档步骤写“未跑”）
范围：<改动文件列表与行数>；禁止路径 diff：空 / 非空
新增检查：<各项结果与关键数值>
检查迁移：<逐条：脚本、旧断言、新断言、理由>（U-2、U-3）
i18n：<新增 / 修改 / 删除的键与四语文字>
code-guide：<是否重新生成，变化的键>
公开接口变化：<新增函数及签名、常量>
自定细节：<逐条>
偏离任务书：<没有就写“无”>
ui-preview：<提交 SHA、文件数、无 CNAME>（U-2、U-3）
本地归档：C:\Users\liuchen\Documents\KnitScape\archives\u1u2-classic2d-ios-2026-11-30\U-n\
```

## 附录 A　C1-2 架构师审查原文（U-0 第 2 步原样追加到 C1 任务书 §5）

### 架构师审查（2026-11-30，C1-2 @ 77967eb，ui-preview @ 5d75246）

1. 结论：C1-2 通过，C1 全部完成。
2. 核对：
   - 提交 `77967eb`，8 个文件 +143 / −26，全在第 5.4 条允许范围内；§5 追加 46 行，用附件头部 12 行拼回得 57 行，SHA-256 `368925303d45432aa0b44b5d40c1002a8485ccb2f7f67b73f1f5301c8d646748`，与附件一致。
   - 代码：空状态判断 `!machine && !pending && !machineExecutionError` 与 `pbrWorkbench.js` 相同；`<p class="simulation-empty-state">` 在 `#sim-after-container` 内；空态不调用 `yarnLengthSolverFeedback()`；演示模板只在空态时外包 `<fieldset disabled>`；四语文字与要求逐字相同；CSS 只把选择器加进 `.pbr-empty-state` 规则；ARCHITECTURE 第 131 行已改；code-guide 6 个 simulation 行号重新生成。
   - 检查：`validate:single-jersey-execution-integration` 去掉反馈与 i18n 空桩、改用真实组件；新增空排针、null 三角两种情况 × 四语，配置错误仍为 INVALID，真实 SOP 导入后无空状态；旧断言未删未放宽。
3. 浏览器验收（云端 headless Chrome，1600×1000 与 1280×800，ui-preview `5d75246`）：首次打开空状态位于最终织物区正中、无纱长求解反馈、演示勾选框不可用（强制点击仍未勾选）、查看纱线不可用；设置中切换四种语言文字均正确；导入 SOP 后空状态消失、反馈 VALIDATED、三层画布有内容；新建后回到空状态，PBR 页同样为空状态；1280 宽仍居中；页面无报错（只有测试服务器的 favicon 404）。
4. 只记录：先勾选“机器动作演示”再新建时，勾选框保持“已勾选 + 不可用”，并显示“当前没有可用的机器预览……”，最终织物区因此变矮（817 → 775 px）；再导入 SOP 后演示自动恢复勾选。原因是 `operationDemoEnabled` 为模块变量，新建不重置。已列入 U1+U2 任务书 §4.3（新建、导入、三角变为 null、排针变为空时自动关闭演示）。

## 10. 执行记录（Codex 填写；架构师的批准、裁定和审查意见也原文追加在此）

### 架构师审查与批准（2026-11-30，U-0 @ 05f4a54）

1. 结论：U-0 通过。任务书 318 行与附件逐字节相同；附录 A 9 行追加到 C1 任务书 §5，原前缀不变；NEXT_TASK 只追加一行；提交只含 4 个文档。清点报告六项齐全，检查影响按读取对象逐条核对、断言原文完整。**批准清点，授权 U-1、U-2**（U-3、U-4 仍按任务书 §6 等书面批准）。首次 status 中 24 个已跟踪文档的删除复查时已不存在，不影响本步。
2. **用户决定（2026-11-30）：K / T / M 沿用现有叫法“成圈（下）/ 半针 / 平针”**（en、vi 沿用现有 `Knit K / Tuck T / Miss M`）。三角格子、图例、批量面板、演示读数、可织性检查说明一律用这一套；参考稿与任务书里的“成圈 / 集圈 / 不织”作废。`camProgram.knit / tuck / miss` 与 `camProgram.cycleHint` 四语现值不改，相关断言保留。可织性检查的 zh-CN 说明按下表（其余 code 沿用 M1 任务书 §3.2、§3.4 的文字，把其中的“集圈 / 不织”改成“半针 / 平针”）：

   | code | zh-CN |
   |---|---|
   | `FEED_WITHOUT_LOOPS` | 第 {f} 路所有针都是平针，这一路的纱线不会被任何针钩住。 |
   | `NEEDLE_TUCKS_WITHOUT_KNIT` | 针型 {t} 在整个循环里只有半针、没有成圈，半针线圈会一直累积。 |
   | `NEEDLE_OUT_OF_WORK` | 针型 {t} 在所有路都是平针，等于抽针，请确认是否有意。 |
   | `CONSECUTIVE_TUCKS_OVER_LIMIT` | 针型 {t} 从第 {f} 路起连续 {value} 路半针，超过上限 {limit} 路。 |
   | `HELD_COURSES_OVER_LIMIT` | 针型 {t} 从第 {f} 路起连续 {value} 路不脱圈，超过上限 {limit} 路。 |
   | `FLOAT_OVER_LIMIT` | 第 {f} 路从第 {p} 针起连续 {value} 针平针（浮线），超过上限 {limit} 针。 |
   | `TRACKS_EXCEEDED` | 排针用到针型 {maxNeedleType}，机器只有 {trackCount} 个针道。 |

   统计三格写“连续半针 n 路”“连续不脱圈 n 路”“最长浮线 n 针”。
3. 裁定（编号同清点报告 §6）：
   - **R1** 批准 `validate-single-jersey-cam-editor.mjs:519` 的 dispatch 行数由 7 改为 8，作用域保护同时覆盖新 action；不得用一行多次 dispatch 等写法规避。§5.1 的迁移规则对本条和 R2 在 U-1 适用。
   - **R2** 批准 `getProjectData()` 透传 `knittabilitySettings`，`validate-project-load-lifecycle.mjs:376–378` 的完整白名单只增这一个键；§3.4 (b) 的往返必须走真实的 `getProjectData → createProjectPackage → readProjectPackage → loadJSON`。
   - **R3** 见第 2 条：标签键值不改。图例顺序断言（cam-editor 588–592，`["K", "M", "T"]`）批准改为与点击循环一致的 `["K", "T", "M"]`（原理由“保持花型工具栏顺序”已随 C1 失效）。`camProgram.empty` 四语改为不含 `Cam Program` 的新文字，648–651、659–662 两处精确断言批准替换为新文字（zh-CN 见 D1）。
   - **R4 / Q2** 格子与图例**继续用现有 `knit.svg / tuck.svg / slip.svg`**（参考稿里的线条图案只是示意），保留图标统一、不缩放变形、`object-fit: contain`、资源哈希等断言。cam-editor 785–798 的旧 rem 尺寸断言批准替换为新实现的具体数值（同样的属性，写新值；参考稿：格子高 34 px、图例块 26×22 px、图标 14 px），不得只删不补。旧全局颜色 token 保留，central-stitch-toolbar 40–50 不动。
   - **R5 / Q1** **保留可拖动分隔条**：Split 仍分隔 `#chart-pane`（左栏 + 中间）与 `#sim-pane`；初始比例 ≥ 1400 px 为 [64, 36]，1100–1399 px 为 [66, 34]；`minSize` 为 [720, 360]；窄于 1100 px 销毁 Split 并上下排列，回到 ≥ 1100 px 时按默认比例重建（拖动比例不持久化，与现在相同）。`layout.split` 仍挂在 gutter 上，gutter 样式保留。任务书 §4.3 的“36% / 34%”按此理解为初始比例。
   - **R6 / D3** 原则：每条 issue 的界面文字只由 `code + locations + details` 组装，不解析 `message`，不在界面里重算检查规则。为此 §3.2 增补 details（只增不改）：`TRACKS_EXCEEDED { maxNeedleType, trackCount }`、`NEEDLE_COUNT_NOT_DIVISIBLE { needleCount, cycleNeedles }`、`FEEDER_COUNT_NOT_DIVISIBLE { feederCount, cycleFeeds }`、`MACHINE_VALUE_UNKNOWN { missing: [字段名…] }`；其他 code 若 locations 不够组装文字，同样补进 details 并在回报列出。§3.4 (c) 覆盖这些 details。左栏“机台与工艺上限”摘要行直接读 `knittabilitySettings`（这是设置的显示，不是检查结果）。
   - **R7 / D2** 按当前实现的“最大针型号”语义，文字见第 2 条表。
   - **R8 / Q3** 跳转纱线库时选中 PBR 页的 `pbrView.visibleYarnId`；为“全部”或无效时不指定，纱线库按 §4.5 默认第一支。旧 `appearanceYarnId` 随材质编辑器移除，纱线库详情的对象就是列表选中项。
   - **R9 / D4** 内部名称禁令只针对软件生成的文字（标签、状态、说明），用户数据（纱线名、文件名）原样显示、不受限；检查用不含禁词的资产名，另断言资产名原样显示。禁词：zh-CN、zh-TW 禁 `Feed`、`Yarn`、`Cam Program` 和状态码；en、vi 只禁 `Cam Program` 和状态码（`CONVERGED`、`VALIDATED`、`DESIGN_PREVIEW`、`PARTIAL`、`INVALID`、`UNREACHABLE_TARGET`、`MAX_ITERATIONS`、`NOT_SET`、`INCOMPLETE`），英文自然用词 feed、yarn 可以出现。技术详情、求解详情里的原值区除外。
   - **R10** 批准替换 npm 外浏览器脚本里与新流程冲突的断言：成功后清空勾选 → 成功后保留勾选；筛选不勾选 → 快速勾选会勾选；任意多支纱线一次提交 → 一次一支纱线。非法输入、失败原子性、结构过期拒绝与清空勾选等保护保留并迁移到新入口。
   - **Q4** 确认最小解释：PBR 页只替换材质块（并按 D9 去掉错误的直径提示），长度摘要、纹理性能控件、`yarn.performance` 锚点、共享 `yarnLengthSolverFeedback` 都保留。
   - **Q5** 批准 `machineOperationDemo.js` 的模板文字改用四语用户词（路、针型、成圈（下）/ 半针 / 平针），步进算法、映射、overlay 输出不变。
   - **Q6** 自身带 `data-ui="ios"` 的顶层 dialog，选择器可写成 `[data-ui="ios"].ios-sheet`、`[data-ui="ios"]#settings-modal` 等形式；不得改动面料纹理页消费的现有 iOS 规则。
   - **D1** 保持 create 默认 4×4。`camProgram.empty` zh-CN：“还没有三角。新建后得到 4 个针道 × 4 路、全部成圈（下）的草稿，再按工艺改格子和尺寸。”
   - **D5** 同意：有 location 的 code 含正确针型 / 路号 / 针位；机台 code 含对应的机台值、循环值或未填项，不编造位置。
   - **D6** 同意清点的处理。
   - **D7** 计数口径：“已勾选 n 路”= 勾选路数；“应用到 n 路”= changes 去重后的路数；“共 n 处 / 已更新 n 处”= changes 条数；同一路有多处时预览行写“第 n 路 · 纱线 k”。`listYarnLengthBatchChoices` 的 `current` 每个字段改为 `{ state: "same" | "mixed" | "unset", value }`（`value` 只在 same 时有），界面按 state 显示数值、“多个值”或“未设置”。§3.3 与 §3.4 (d) 按此修订。
   - **D8** 删除三角确认：标题“删除三角？”，正文“三角里的针型动作，以及每一路的纱线和纱长都会被删除。未导出的设置将丢失。”，按钮“取消 / 删除”。删除纱线确认：标题“删除纱线“{name}”？”，正文“这支纱线和它的贴图会从纱线库里删除。未导出的设置将丢失。”。在用信息按纱线位分组：“第 {路列表} 路 · 纱线 {n}”，路列表连续时写 1–8，不连续时用顿号。
   - **D9** 同意：用 `pbr.materialLocation` 文字和“去纱线库”按钮替换材质块，同时去掉“纱线直径在纱线库中修改”这条错误提示。
   - **D10** 圆点优先级：未设置目标、输入不完整、尚无结果 → 灰；结果状态不是 `CONVERGED`（`UNREACHABLE_TARGET`、`MAX_ITERATIONS`、求解出错）→ 红；`CONVERGED` 且已应用 → 绿；`CONVERGED` 但未应用 → 橙。状态文字复用现有 `yarnSolver.*` 词条。
4. 批准的迁移与清单：清点 §1.2（按 R1、R2）、§1.3 标 **M** 的各项、§1.5（按 R10）、§1.6 第 1–7 条（按本节裁定）；§2 的 20 个锚点位置（`layout.split` 按 R5）；§3 的 i18n 提案（按第 2 条和 D1、D7、D8 修改文字）；§4 的 U-2、U-3 两张删除表及“保留”表；§5 的文件方案（新增 5 个视图、不删现有视图）。清单之外的断言修改或删除仍按任务书 §5.1、§8 处理。
5. 回报补充：U-1 回报写明新增 details 的完整字段表和 `current` 新结构；U-2 回报写明 Split 断点行为的实测（≥ 1400、1100–1399、< 1100 三档）以及第 2 条术语在四语中的最终文字。

### Codex 执行记录（2026-11-30，U-1 停止）

- 批准附件 51 行，SHA-256 `6425cc24da053ab2934f596027fba4efeedf9b3402f362f09d76629155e667ee` 与用户提供值完全一致；原件存入项目外 `archives\u1u2-classic2d-ios-2026-11-30\U-1\`。以上批准正文 39 行逐字节追加，原任务书 318 行前缀不变。
- 状态：停止，触发 §8 第 3 条。新 `validate:u1u2-domain` 在读取真实 `public/current-SOP.knitscape` 时失败：`TypeError: Project is missing knittabilitySettings.`，退出 1；旧包缺省设置被新增必填白名单错误拒绝。未调整断言，未自行修复后继续。
- 实现与新检查草稿已完整保存到 U-1 外档并从工作区恢复，只提交批准原文和停止报告。全量 validate / build 未跑，U-1 未完成；U-2 未开始，ui-preview 未更新。
- 详见 [U-1 停止报告](archive/u1u2-classic2d-ios-2026-11-30/U-1_STOP_REPORT.md)。等待架构师或用户的继续指令。

### 架构师裁定（2026-11-30，U-1 停止 @ c21e65e）

1. 停止正确：新检查 (b) 在读取真实 SOP 包时失败，没有调整断言。原因是任务书 §3.1 只写了“加入 `PROJECT_FIELDS`”和“缺失 → 默认值”，没有注意到 `PROJECT_FIELDS` 同时是 `validateProjectFields` 的必填清单（架构师疏漏），草稿按字面实现后旧包在 `loadJSON` 之前被拒。
2. 修正（以本条为准，取代 §3.1 中 `projectPackage.js` 的写法）：
   - `src/actions/projectPackage.js` 新增 `OPTIONAL_PROJECT_FIELDS = ["knittabilitySettings"]`。`PROJECT_FIELDS` 不变，仍是必填清单，`validateProjectFields` 只检查它。
   - 保存时捕获 `PROJECT_FIELDS` 与 `OPTIONAL_PROJECT_FIELDS` 中存在的键；`knittabilitySettings` 写入 `normalizeKnittabilitySettings` 的结果。读取时可选字段缺失照常放行；存在时用 `normalizeKnittabilitySettings` 校验，不合法与其他非法字段同样拒绝。`loadJSON` 缺失时取默认值（与 §3.1 相同）。
   - 不升 `version`、不加 `requiredCapabilities`；R2 的导出白名单断言按批准只增这一个键。
   - §3.4 (b) 增补两条断言：SOP 包 `readProjectPackage` 成功且读出的 project 不含该键；不含该键的旧版纯 JSON 经 `loadJSON` 得到默认值。其余 (b) 断言不变。
3. 双份模块实例：同一进程里 `.../knitscape/src/state.js` 与 `.../KnitScape/src/state.js` 被当成两个模块，是工作目录大小写与磁盘不一致造成的。所有命令在大小写与磁盘一致的仓库路径下运行（以 `git rev-parse --show-toplevel` 的输出为准）；新检查对 `src/` 的模块统一经同一个 Vite `ssrLoadModule` 加载，不与直接 `import` 混用。处理后仍出现两份实例时停下回报。
4. 停止条件 §8 第 3 条补充（本任务 U-1～U-4 适用）：新检查失败时，如果原因是本步自己写的实现有错，并且不改断言、不碰 §2 禁止范围、与任务书和批准文件不冲突就能修好，直接修复后重跑，在回报“偏离任务书”下逐条写明失败现象、原因和修法；只有需要改断言、碰禁止范围，或任务书 / 批准文件本身有矛盾时才停下。现有检查的失败仍按 §8 第 2 条处理。
5. 回报补充：U-1 回报写明本次失败的修法、修正后 (b) 全部断言的结果，以及全量 validate 51/51、build 退出 0 的实测输出。

### 架构师审查（2026-11-30，U-1 @ d9753cc、U-2 @ e13a136，ui-preview @ e5c3152）

1. 结论：U-1 通过。U-2 通过，有 5 处必修和 2 处小修，作为 U-2b 修正（第 4 条）。U-3 要等 U-2b 复核通过后的书面批准。
2. 核对：
   - §10 续作裁定：用附件头部拼回得 23 行，SHA-256 `7ff688ca…ab746b`，与附件一致；原 365 行前缀不变。
   - `77967eb..e13a136` 禁止路径 diff 为空；`package.json` 只新增两个检查脚本；`scripts/validate.mjs` 汇总后共 52 项。
   - U-1 代码：`OPTIONAL_PROJECT_FIELDS` 按续作裁定实现：读包时缺失放行、存在则校验；`prepareProjectForSave` 写入规范化结果，`loadJSON` 缺失时取默认值，`newPattern` 恢复默认值；`setKnittabilitySetting` 不合法时不 dispatch；`planYarnLengthBatchByFeeds` 与 `applyYarnLengthBatchByFeeds` 按 §3.3 和 D7 实现；details 只增不改。
   - U-2 检查迁移：抽查 cam-editor 的 R1、R3、R4 等处，与批准一致。
3. 云端浏览器验收（headless Chrome，ui-preview `e5c3152`；主要尺寸 1600×1000，另测 1440×900、1400、1399、1366×768、1280×800、1100、1099、1000×800）。以下各项通过：
   - 生产构建中导入真实的 `public/current-SOP.knitscape` 正常，约 2 s 求解完成，三层画布都有内容。Codex 遇到的 `@zip.js` 动态加载失败只出现在开发服务里，构建产物不受影响。
   - Split：1600 px 时为 1018.5 / 11 / 570.5（64/36），拖动 +100 px 生效；1400 px 左栏 320、按钮带文字；1399 px 左栏 300、只留图标；1280 px 为 66/34；1100 px 仍分栏；1099、1000 px 销毁 Split，上下排列，两个分段换到第二行；回到 1600 px 重建为 64/36。
   - 对话框：设置、新建、删除三角三个对话框都水平居中（x 580）、为 `:modal`；Esc、点遮罩、“完成 / 取消”都能关闭，焦点回到触发按钮。新建框默认焦点在“取消”，按 Enter 不会新建；确认新建后三角、排针清空，纱线库 3 支保留，检查设置恢复为“未填”。
   - 弹出菜单（最终织物 ⋯、快速勾选、输入方式、行 ⋯、三角 ⋯）：点触发器打开，再点关闭（最后那次 popover 修正有效）；Esc 关闭并回焦；点外面关闭；方向键打开并聚焦第一项；菜单位置贴在触发器右下方。
   - 四语：任务栏、左栏、中间区、最终织物的可见文字和 aria-label / title 中没有 R9 禁词；en、vi 的软件文字里没有中文；三角图例和统计用词与批准第 2 条一致。
   - 可织性检查：SOP 显示“可以织”，统计 2 / 2 / 0。`Issues` 例（针型 3 第 5、6 路改为平针、总路数 90、不脱圈上限 3）显示“有 1 个错误、1 个提醒”，文字与批准表一致；统计“连续不脱圈 4 路 · 上限 3 · 超出”为 #8A4B00。“在三角里定位”给针型 3 第 3–6 路加 2 px #C75F00 外框，点别处或改三角后取消。“改总路数”打开面板并聚焦总路数框。局限共 5 条。
   - 检查设置随项目保存：导出包中 `knittabilitySettings` 为所填的值，`version` 3，能力列表不变；新建后显示“未填”；重新导入后恢复。
   - 批量设置纱长：
     - 勾选：勾第 1–3 路后按钮为“批量设置纱长（3 路）…”，表头勾选框半选；快速勾选四项正确；改路数后勾选清空。
     - 选纱线：列出两项，N6 为“3 路 · 直接给目标 · 现在 23”，20D 为“3 路 · 实测 × 牵伸 · 现在 8 × 3”。
     - 设置纱长：预选输入方式并预填数值；输入 0 或 abc 时显示错误并禁用应用；输入 23.5 时逐路显示“23 → 23.5”，按钮为“应用到 3 路”。
     - 应用：面板关闭，“已更新 3 处”约 4 s 后消失，勾选保留，三处改为 23.5 并重新求解。
     - 20D：8.5 × 3 得目标 25.5；牵伸填 0 时报错；改为直接给目标 24 后，三处统一为这一方式。
     - 输入方式不同：勾第 3、4 路时，20D 显示“输入方式不同 · 多个值”，两种方式都不预选，必须选一种。
   - 求解状态：等待中胶囊为蓝点“正在求解…”，表格显示“—”，脚注换成等待文字，预览不透明度 0.35 并显示“正在按新设置更新…”（降低 CPU 速度后截到）。目标填 200 时显示红点，胶囊为“部分目标未应用 15 / 16”，求解详情写明超出模型范围，可解范围 13.5026–60.7754。
   - 机器动作演示：从 ⋯ 菜单开启后出现步进控件；新建、导入、撤回排针后都自动关闭；空状态时菜单项不可用。
   - PBR 页、纱线库（仍是旧样式）、面料纹理页照常显示。
4. U-2b 修正（以本条为准）：
   - 4.1 **必修 · 渲染中断**：`src/views/feedYarnTable.js` 数字框的 `@input` 直接改写 `.ios-row-notice` 的 `textContent`，删掉了 lit 放在该元素里的标记节点。之后只要这一格需要显示提示（输入不合法，或“清除纱长”后的“目标已清除”），每次渲染都会抛出 `Cannot read properties of null (reading 'insertBefore')`。整页模板在这里中断，后面的批量面板、求解详情、最终织物标题区（点“反面”后选中状态不变）、纱线库、PBR 页、面料纹理页都不再更新，直到刷新页面。复现步骤：导入 SOP → 在第 2 路纱线 1 的框里输入“-3”并回车 → 出现 2 个页面错误，提示不显示；再点任意一格“模型求解”，求解详情面板打不开。只用菜单“清除纱长”、事先没在框里输入过时，不会出错。修法：视图代码一律不直接改写 lit 模板管理的节点；`@input` 里只更新 `rowNotices` 并 `dispatch({})`。
   - 4.2 **必修 · 窄于 1100 px 时页面不能滚动**（任务书 A3）：`#site { overflow: hidden }` 是 ID 选择器，优先级高于 `[data-ui="ios"].ios-classic-site { overflow-y: auto }`。1000×800 时 `#site` 内容高 2499、可见 709，滚轮无效，最终织物（y≈1950）和表格的大半部分看不到。注入 `[data-ui="ios"]#site.ios-classic-site { overflow-y: auto; }` 后，滚轮可以滚动 1600 px，最终织物可见。按此修改，规则写在 1099 px 媒体查询里。
   - 4.3 **必修 · 每路纱线表在参考稿尺寸下被截断**：表格宽 610 px，在 1440×900（`Main`）只有 540 px 可见，1366×768（`Laptop`）只有 548 px，“模型求解”列被截断（显示“22.999”），⋯ 列看不到，必须横向滚动。参考稿这两个尺寸都完整显示（`Laptop` 把“第 1 路”缩成“1”）。要求：在 Split 默认比例下，窗口为 1366×768、1440×900、1600×1000 时，表格各列和 ⋯ 都不需要横向滚动（`scrollWidth ≤ clientWidth`）。做法自定，例如窄档路号只写数字、收窄数字框和列间距；表格文字不小于 12 px。其他宽度允许横向滚动。
   - 4.4 **必修 · 检查设置面板会保存输入过程中的中间值**：在总针数框输入“1.5”时，按下“1”就保存了 1。框里显示“1.5”和错误，但左栏摘要已经是“1 针”；关闭面板后框里会显示 1。输入“1e”时同样。要求：框里内容不合法时，这一项恢复为本次聚焦前的值，不留下输入过程中的中间值；内容合法时照旧立即生效。
   - 4.5 **必修 · 任务栏分段文字重叠**：`.ios-seg button { flex: 1 }` 让各段等分宽度，文字长的段会溢出。en 1600 px 时“PBR + 2.5D”与“Fabric texture (experimenta…”重叠，并被“Cam / Needle”盖住；zh-CN 纱线库页的“三角座 / 排针”被选中的“纱线库”盖住；PBR 页的“PBR + 2.5D”贴住“面料纹理（实验）”。要求：任务栏两个分段的每段宽度随文字变化，选中加粗后也不溢出；四种语言在 1600、1280、1000 px 下都不重叠、不截断。选择器限定在任务栏内，不改动面料纹理页使用的 `.ios-seg` 规则。
   - 4.6 小修：新建确认框和删除三角确认框统一为同一形式：标题栏右侧放“取消”，底部只放“新建”或“删除”。现在新建框标题栏是“完成”、底部又有“取消”，共三个按钮。默认焦点仍在“取消”。
   - 4.7 小修：空状态时最终织物的“全部纱线”不可用，但仍是蓝字（只是不透明度降到 0.7），改为规范的不可用灰色。
   - 4.8 检查：增补 `validate:classic2d-ios-ui`，项数不变，仍为 52。
     - (i) `src/views/*.js`、`src/ui/*.js` 中不得出现匹配 `/\.(textContent|innerHTML|innerText)\s*=/` 的写法。
     - (j) `styles.css` 的 `@media (max-width: 1099px)` 块内，要有匹配 `/\[data-ui="ios"\]#site\.ios-classic-site\s*\{[^}]*overflow-y:\s*auto/` 的规则。
     - (f) 增补：经真实 handler 在总针数框依次输入“1”“1.5”后，状态里的总针数仍为输入前的值（null），并显示错误；再输入“12”后为 12。
     - 4.6 引起的 (a)–(h) 断言调整按 4.6 执行，在回报中逐条列出。4.1、4.3、4.5、4.6、4.7 的效果由架构师在 ui-preview 上复核，不要求新增浏览器检查。
   - 4.9 范围：只改 `src/views/feedYarnTable.js`、`src/views/knittabilitySettingsSheet.js`、`src/views/taskbar.js`、`styles.css`、`scripts/validate-classic2d-ios-ui.mjs`；`src/i18n/translations.js` 只在 4.3 需要新词条时改（四种语言都写）；`src/codeGuide/generatedLines.json` 在行号变化时重新生成。现有检查如果只因位置变化而失败，按 §5.1 第 1 条迁移并逐条列出。validate 52/52、build 退出 0；做成一个 `feat` 提交推送，更新 ui-preview，然后停下。
5. 只记录：
   - en 的“1 errors, 1 warnings”单复数不对。i18n 目前没有复数形式，留到以后处理。
   - 批量设置页的值为“多个值 / 未设置”，或刚切换输入方式时，空框会立即显示“请输入有限正数纱长”，用户还没输入就看到错误。可以接受，以后可改为输入后再提示。
   - 这次的 ui-preview 带历史提交（父提交 `5d75246`），以前用的是 `--no-history`；不影响复核。
   - Codex 的 4 个浏览器回放脚本没有运行，本次由架构师在云端浏览器复核代替。4.1、4.2 这类问题（直接改 DOM 破坏 lit 标记、CSS 选择器优先级）SSR 检查测不出来，以后界面任务的浏览器复核照常由架构师做。

### 架构师复核与 U-3 批准（2026-11-30，U-2b @ 3b3b9a0，ui-preview @ 977ca21）

1. 结论：U-2b 通过，U-2 完成。**批准 U-3**（任务书 §4.5、§5.2 (g)，以及本节之前 U-0 批准中的 R8、Q4、D8、D9）。U-4 要等 U-3 复核通过后的书面批准。
2. 核对：§10 用附件头部拼回得 57 行，SHA-256 `71a43db7…`，与附件一致；原 377 行前缀不变。提交只改 6 个文件，都在 U-2b 第 4.9 条的范围内。
3. 云端浏览器复核（headless Chrome，ui-preview `977ca21`）：
   - 4.1：在第 2 路纱线 1 的框里输入“-3”并回车，没有页面错误，显示“未保存：请输入有限正数，或清除目标。原目标保持不变。”；之后求解详情能打开，正面 / 反面切换正常。先在框里输入、再用菜单“清除纱长”，显示“目标已清除”，没有错误。批量设置的全套流程与 U-2 复核结果相同，全程没有页面错误；等待状态也能截到。
   - 4.2：1000×800 时 `#site` 为 `overflow-y: auto`，滚轮滚动 1600 px 后最终织物可见。
   - 4.3：表格 `scrollWidth / clientWidth` 分别为：1600 px 643 / 643，1440 px 540 / 540，1366 px 548 / 548（窄档路号只写数字，行高 45 px，不换行）；1400 px 520 / 515、1280 px 520 / 491 时需要横向滚动，这是允许的。
   - 4.4：总针数输入“1”立即生效；接着输入成“1.5”时恢复为未填，并显示错误；改为“12”后保存为 12；再改成“12e”时恢复为 12；关闭面板再打开，框里是 12。
   - 4.5：四种语言 × 1600 / 1280 / 1000 px × 三角座 / 纱线库 / PBR / 面料纹理四页，任务栏分段都没有截断或重叠，导航区也不与右侧按钮重叠。
   - 4.6：新建框标题栏为“取消”、底部为“新建”，默认焦点在“取消”，按回车不会新建；删除三角框形式相同。
   - 4.7：空状态时“全部纱线”为灰色 rgb(108, 108, 112)、不透明度 1；有结果后恢复为蓝色。
   - 回归：Split 各档、弹出菜单、对话框，结果与 U-2 复核相同。
4. U-3 补充要求（任务书 §4.5 之外，以本条为准）：
   - 4.1 不直接改写 lit 模板管理的节点，这条规则适用于 U-3 的全部视图；§5.2 (i) 的检查照常覆盖。
   - 删除纱线确认框采用 U-2b 第 4.6 条的形式：标题栏“取消”，底部只放“删除”，默认焦点在“取消”；标题和正文按 D8。
   - 纱线库页也要带 `data-ui="ios"`。现在 `#site` 只在三角座 / 排针页带 `data-ui="ios"` 和 `ios-classic-site`。纱线库页窄于 1100 px 时，列表和详情上下排列，页面整体可以滚动；规则要用含 ID 的选择器，避免再次出现 U-2b 第 4.2 条的优先级问题。
   - 尺寸：窗口为 1366×768、1440×900、1600×1000 时，纱线库的列表和详情都不需要横向滚动。纱线名过长时可以用省略号，但要有 title 显示全名。
   - 任务栏和三角座 / 排针页不再改动；U-3 功能确实需要时（例如“分配到路…”之后的提示条）可以改，并在回报中逐条列出。
   - 完成后更新 ui-preview，然后停下。架构师会在浏览器里复核：列表、搜索、分类、排序；新增纱线；详情里改名、改分类；纯色颜色；PBR 导入与清除（用 `public/materials/white-gray-yarn/` 的贴图）；物理重复长度；在用路汇总与跳转；“分配到路…”→ 提示条 → 在表格里分配；在用纱线不能删除；删除确认；PBR 页“去纱线库”带上选中的纱线；四种语言；三个尺寸和窄屏。

### 架构师复核与 U-4 批准（2026-11-30，U-3 @ 73135ef，ui-preview @ 7f42e15）

1. 结论：U-3 通过。**批准 U-4**（纯文档）。U1+U2 在 U-4 完成后结束。
2. 核对：§10 用附件头部拼回得 32 行，SHA-256 `ac4b66b8…`，与附件一致；原 423 行前缀不变。提交 13 个文件，没有改动禁止路径；`view.js` 只为纱线库页加 `data-ui="ios"` 和 `ios-library-site`；`pbrWorkbench.js` 用“去纱线库”入口替换材质块，并去掉了错误的直径提示（D9、Q4）。
3. 云端浏览器复核（headless Chrome，ui-preview `7f42e15`）。以下各项通过：
   - 列表：导入 SOP 后列出 3 支纱线，第二行如“OTHER · PBR 已设置 · 8 路在用”；默认选中第一支；新项目只有 Yarn 1。
   - 搜索“N6”只剩 1 支；搜索无结果时显示“没有匹配的纱线。”；分类菜单 6 项，选 CD 后列表为空、按钮显示“分类 · CD”；两种排序都能切换。
   - 新增：依次得到“新纱线”“新纱线 2”，分类为 OTHER，新增后自动选中。
   - 基本信息：名称清空后提示“请输入纱线名称。”，不保存；改名、改分类后列表和标题同步更新。
   - 外观：输入不合法的颜色时提示，不保存；改为 #d04020 后色块同步。用 `public/materials/white-gray-yarn/` 的两张图导入 PBR：显示颜色贴图缩略图和两条贴图记录，列表显示“PBR 已设置”，按钮变为“替换贴图… / 清除”；导入文件名无法识别的图片时显示错误，原贴图保留；物理重复长度填 -1 时提示，填 6.5 后切换纱线再回来仍是 6.5；清除后贴图和重复长度行都消失。
   - 在用路：N6 显示“第 1–8 路 · 纱线 1”，点击后跳到三角座 / 排针页；在用纱线的“删除纱线…”不可用，并有脚注说明。
   - 分配：“分配到路…”后跳到三角座 / 排针页并显示提示条；点第 2 路的“+”后，这一路多出这支纱线；点第 3 路纱线 2 的名称，替换为这支纱线；点“完成”后提示条消失；回到纱线库后显示“第 3 路 · 纱线 2”“第 2 路 · 纱线 3”和“2 路在用”。没有待分配纱线时，点表格里的纱线名会跳到纱线库并选中这支纱线。
   - 删除：未使用纱线的确认框居中、为 `:modal`，标题“删除纱线“新纱线”？”，正文按 D8；标题栏“取消”、底部“删除”，默认焦点在“取消”，按回车不删除；确认后删除，详情转到列表第一支。
   - PBR 页：材质编辑块已移除，显示“纱线材质在 Classic 2D 的纱线库里修改。”和“去纱线库”。选 N6 后跳转，纱线库选中 N6；选“全部纱线”时选中列表第一支（R8）。
   - 尺寸：1600、1440、1366、1280、1100 px 下，列表和详情都不需要横向滚动，没有被截断的文字；超长纱线名在列表、标题、名称框里显示省略号，并有 title 显示全名。窄于 1100 px 时 `#site` 可以滚动，列表在上、详情在下。
   - 四语：纱线库可见文字和 aria-label / title 中没有 R9 禁词；en、vi 的软件文字里没有中文。
   - 回归：三角座 / 排针页的 U-2b 复核脚本全部重跑通过（输入不合法后的提示、表格宽度、检查设置面板中间值、确认框、窄屏滚动、四语任务栏）；全程没有页面错误。
4. U-4 文档要求（任务书 §6 U-4 之外，以本条为准）：
   - `docs/UI_STYLE_GUIDE.md` 除任务书写明的内容外，再加一节“实现约束”，写入本任务中发现的规则：① 视图代码不直接改写 lit 模板管理的节点（`textContent`、`innerHTML`、`innerText` 赋值），提示文字只经状态和模板更新；② 带 ID 的旧规则（如 `#site { overflow: hidden }`）要用含同一 ID 的选择器覆盖；③ 确认框统一为标题栏“取消”、底部只放操作按钮，默认焦点在“取消”；④ 逐键立即生效的输入框，内容不合法时恢复为聚焦前的值；⑤ 表格和列表在 1366×768、1440×900、1600×1000 下不需要横向滚动，过长文字用省略号并带 title；⑥ 菜单触发按钮带 `popovertarget`，再点一次触发按钮时关闭菜单。每条一两句即可。
   - `docs/ARCHITECTURE.md` 写明新的视图模块（`feedYarnTable`、`knittabilityPanel`、`knittabilitySettingsSheet`、`yarnLengthBatchSheet`、`yarnLengthDetailsSheet`、重写后的 `yarnLibrary`）、共享控件 `src/ui/iosControls.js`、领域模块 `knittabilitySettings.js` 与 `yarnLengthBatch.js`、项目文件中的可选字段 `knittabilitySettings`（`OPTIONAL_PROJECT_FIELDS`），以及两个新检查。
   - 不改 `docs/KnitScape_当前功能与算法.md` 的章节标题；不在仓库根目录新增文件或目录。
5. 只记录（留给以后的界面任务，U-4 不处理）：
   - 窄于 1100 px 时，纱线库页滚到底后还有约 860 px 空白（隐藏的三角座 / 排针区和最终织物区仍占着滚动高度），内容本身都能看到。
   - 删除纱线后，焦点回不到原来的 ⋯ 按钮（按钮已随详情重建），焦点落到页面上。
   - 物理重复长度为空时，输入框没有可见边框或占位文字，不容易看出可以填写。
   - 4 个 `browser-yarn-length-*.mjs` 回放脚本只迁移了代码，从未在浏览器中运行过。
   - 此前记录的 en 单复数、批量设置页空框立即报错，仍未处理。
