
# FT-3-2a 任务书：顶栏一级导航、保存对话框、项目管理

- 起草：架构师（Claude），2026-12-07；依据 `main @ 3105206`。
- 依据：FT-3 设计稿 §7（原文见附录 A；用户 2026-12-05 13:35 提出、13:43 确认效果图，只把菜单项“复制一份”改为“复制”）；`docs/FT3_1C_BAKE_SERVICE_TASK.md` §6 与 §12.1（项目存取接口与错误码）、§12.10 第 2 条（服务首次加载失败后的重试）；`docs/Y2_0_INVENTORY_TASK.md` §8.6 第 8 条（本步在 Y2-2 之前）。
- 参考稿：效果图画板 `Main`、`SaveDialog`、`Projects` 的 HTML 与截图（附件 zip，存在外部归档）。参考稿是样式与布局的依据；文字、行为以本文件为准，两者不一致时按本文件。
- 授权：一个 `feat` 提交，改动限于 §12；全量 `npm run validate`（55 → 56）与 `npm run build` 通过；完成 §11.2 的本机浏览器验证；推送 `main` 后用本提交构建并更新 ui-preview；停下等架构师审查。执行约定见 `AGENTS.md` §9。
- 本步**不做**：纱线库页的任何改动、项目保存范围（仍保存整个纱线库）、打开项目时的纱线对比（都在 Y2-2）；面料纹理页内容（FT-3-2b）；CLO 贴图包导出。

## 1. 要达到的结果

1. 顶栏只有一层页面切换“三角座 / 排针 | 纱线库 | 面料纹理”，在任何页面都显示；去掉 “Classic 2D / 面料纹理” 这一层。
2. 顶栏显示当前项目名；有没保存的改动时显示橙点和“未保存”。
3. 右侧按钮为“项目、新建、保存 ｜ 设置、全屏”。原“导入”并入项目管理的“打开其他文件…”；原“导出”弹窗由“保存”取代。
4. “保存”默认存进 `Projects`，可改名、可覆盖；“其他位置…”用浏览器的另存为。
5. “项目”打开项目管理：列出 `Projects` 里的项目，可打开、重命名、复制、删除。
6. 用 ui-preview 这类没有本机服务的网页打开时，保存只能用“其他位置…”，项目管理提示“需要用一键启动打开”，“新建项目”和“打开其他文件…”仍可用。

## 2. 顶栏（参考稿 `Main`）

1. **左侧**：现有 logo 与标题（`taskbar.title`，文字不变；参考稿里的 “K KnitScape” 只是占位）；其后是项目名胶囊：
   - 文字为当前项目名（§3），没有名称时为“未命名项目”；
   - 有未保存改动时，名称后加橙点（`#FF9500`）和“未保存”；
   - 宽度不够时名称以省略号截断，`title` 属性给完整名称。
2. **中间**：一个 `iosSegment`，`id="workspace-navigation"`，三个选项沿用现有文字键：`workspace.machine`、`workspace.yarns`、`workspace.fabricTexture`，图标沿用 `machine`、`yarns`、`fabric`。
   - **状态字段不合并**：仍用现有 `workbenchMode` 与 `workspaceMode`。选项与状态的对应：三角座 / 排针 = `{ workbenchMode: "classic2d", workspaceMode: "machine" }`；纱线库 = `{ workbenchMode: "classic2d", workspaceMode: "yarns" }`；面料纹理 = `{ workbenchMode: "fabricTexture" }`（`workspaceMode` 保持原值）。
   - 当前选中项按以下规则推出：`workbenchMode === "fabricTexture"` 时为面料纹理，否则按 `workspaceMode`。
   - 切换只 `dispatch` 这两个字段，不调用其他动作。
   - 删去原 `#workbench-mode-controls` 与 `#fabric-mode-controls` 两个控件，以及只为它们存在的文字键 `workspace.workbench`、`workspace.classic2d`、`workspace.navigation`（§10）。
3. **右侧**：项目（图标：文件夹）、新建（`new`）、保存（图标：保存；绿色 `#248A3D` 的文字与图标）、分隔线、设置、全屏。宽度 < 1400 px 时只留图标（沿用现有 `compact`），每个按钮都有 `aria-label` 与 `title`。缺的图标在 `src/ui/iosIcons.js` 里新增（`folder`、`save`），线宽、尺寸与现有图标一致。
4. **快捷键**：`Ctrl+S` / `⌘S` 打开保存对话框（阻止浏览器默认的“另存网页”）；输入框里也生效。

## 3. 项目会话状态（新文件 `src/actions/projectSession.js`）

1. **状态字段**（加进 `GLOBAL_STATE`）：
   - `projectName`：字符串或 `null`；
   - `projectLocation`：`"projects"`（在 `Projects` 里）、`"external"`（来自或存到其他位置）或 `null`（新建、还没保存过）；
   - `projectFileModifiedAt`：在 `Projects` 里时为服务给出的修改时间，否则 `null`。
   - 这三个字段不写进项目文件。
2. **基准**：模块内保存一份“基准文本”，即 `getProjectData()` 的规范 JSON（`src/domain/canonicalJson.js`）。以下时刻更新基准：启动、新建完成、打开成功、保存成功（取打包前那一刻的文本，避免保存过程中的改动被误认为已保存）。
3. **未保存** = 基准为 `null`，或当前 `getProjectData()` 的规范 JSON 与基准不同。
   - 按 `getProjectData()` 用到的状态字段的对象引用做缓存，引用都不变时不重算。
   - 只是重新赋了相同的值，不算改动。
   - 打开项目后程序自己补算的字段如果写进了这些状态，会造成“刚打开就显示未保存”，这是缺陷，必须在验证里排除（§11.1 第 2 条）。
4. **何时更新会话字段**：
   - 新建：名称 `null`，位置 `null`。
   - 从项目管理打开：名称为该项目名，位置 `projects`，修改时间取列表里的值。
   - 打开其他文件：名称为文件名去掉 `.knitscape` / `.json`，位置 `external`。
   - 存进 `Projects`：名称为输入的名称，位置 `projects`，修改时间取服务返回值。
   - 存到其他位置：名称为另存窗口返回的文件名去掉扩展名（下载方式时为输入的名称），位置 `external`。
   - 当前项目在项目管理里被改名：名称随之更新，修改时间保持不变（2026-12-28 由 [SV-1](SV1_RENAME_OVERWRITE_TASK.md) 更正；原规定连修改时间一起更新，会让旧窗口覆盖别处的保存）。
   - 当前项目在项目管理里被删除：位置与修改时间改为 `null`，基准改为 `null`（因此显示未保存）。
5. **关闭网页前**：有未保存改动时注册 `beforeunload`，弹浏览器自带的离开确认；没有改动时不注册。

## 4. 本机服务客户端（新文件 `src/actions/localServiceClient.js`）

1. 所有请求同源，带请求头 `X-KnitScape-Api: 1`。
2. 启动时请求一次 `GET /api/service`，结果存进 `GLOBAL_STATE.localService`：`{ available, projectsDirectory }`。打开保存对话框、打开项目管理时再请求一次，更新这个字段。
3. 封装 `listProjects`、`readProject(name)`（返回 `Blob`）、`saveProject(name, blob, { overwrite })`、`renameProject`、`copyProject`、`deleteProject`、`projectThumbnail(name)`（返回 `Blob`；页面用对象 URL 显示，卡片移出或列表刷新时释放）。名称按 `encodeURIComponent` 放进路径。
4. **错误**：服务返回的错误按 `code` 显示对应文字（§9）：
   - `INVALID_NAME`、`PROJECT_EXISTS`、`PROJECT_NOT_FOUND`、`PAYLOAD_TOO_LARGE`；
   - `INVALID_PROJECT`，其中 `details.code === "PROJECT_NEEDS_NEWER_VERSION"` 时沿用 `alerts.projectNeedsNewerVersion`；
   - 网络失败或其他 `code` 显示“本机服务出错”，并附上 `code`。
5. **名称规则共用**：把 `tools/local-service/projects.mjs` 里的名称检查移到新文件 `src/domain/projectName.js`（纯函数：`validateProjectName(name)` 返回 `{ ok, reason }`，`sameProjectName(a, b)` 不区分大小写），服务与页面都用它；服务的行为与错误码不变（`validate:fabric-bake-service` 不改期望值即通过）。

## 5. 保存对话框（参考稿 `SaveDialog`）

1. 用现有 `iosDialog`，`id="save-project-dialog"`，标题“保存项目”，左上“取消”。
2. **名称**：
   - 输入框后缀固定显示 `.knitscape`；
   - 默认值为当前项目名，没有名称时为空并放占位文字“项目名称”；
   - 打开时聚焦并全选；
   - 输入时按 `validateProjectName` 即时检查，不合法时在框下显示原因、主按钮不可用。
3. **位置**：
   - 一行“KnitScape › Projects”，右侧链接“其他位置…”；
   - 下方说明文字照参考稿；
   - 没有本机服务时，这一行只显示“其他位置…”，并显示说明“没有用一键启动打开时（例如网页预览版），只能用‘其他位置…’。”。
4. **同名**：
   - 打开对话框时取一次项目列表，按 `sameProjectName` 查同名。
   - 同名且**不是**“当前打开的这个文件”时：显示黄色提示“Projects 里已有同名项目，保存会覆盖它（修改于 {时间}）。”，主按钮变为“覆盖保存”。
   - “当前打开的这个文件”指：`projectLocation === "projects"`、名称与 `projectName` 相同（不区分大小写）、且列表中的修改时间等于 `projectFileModifiedAt`。这时是普通保存，不提示，按钮为“保存”。
   - 这一条是架构师补的规则：效果图画的是覆盖提示的样子，但每次保存自己正在编辑的项目都弹覆盖提示会很烦。用户可以推翻。
5. **主按钮**（绿色，“保存” / “覆盖保存”）：
   - 打包 `createProjectPackage(getProjectData())`，然后 `saveProject`；显示了覆盖提示，或目标正是 §5.4 所说的“当前打开的这个文件”（名称、位置 `projects`、修改时间三项都与列表一致）时，请求带 `overwrite=1`；后一种情况界面仍是普通“保存”，不显示提示。其余情况不带 `overwrite=1`，服务回 409 时照本条显示覆盖提示、不自动覆盖。
   - 保存中按钮显示“正在保存…”且不可用。
   - 服务回 409（列表取完后才出现的同名）时，显示覆盖提示，不自动覆盖。
   - 成功后关闭对话框，按 §3 更新会话字段与基准。
   - 失败时在对话框内显示错误，不关闭。
6. **其他位置…**：
   - 有 `window.showSaveFilePicker` 时调用它：建议文件名为“名称.knitscape”，类型 `.knitscape`；写入后按 §3 更新。用户取消（`AbortError`）不算错误、不提示。
   - 没有时用现有 `download()` 下载“名称.knitscape”，然后按 §3 更新。
   - 名称为空时，建议文件名用“未命名项目”。
7. 删除原导出弹窗：`src/views/downloadModal.js`、状态 `showDownload`；`exporters.js` 里的 `downloadProject` 改为供“其他位置…”调用或删除，`getProjectData` 保留不变。

## 6. 项目管理（参考稿 `Projects`）

1. **外框**：大号 `iosDialog`，`id="projects-dialog"`，标题“项目”，右上“完成”。
2. **工具行**：“＋ 新建项目”“打开其他文件…”；右侧摘要“共 N 个项目 · KnitScape › Projects · 按修改时间排序”（读不了的也计入 N）。
3. **列表**：
   - 来自 `listProjects`，按服务返回的顺序（修改时间从新到旧）。
   - 加载中显示转圈；列表为空时显示空状态“还没有保存过项目。点‘保存’把当前项目存到这里。”；没有本机服务时整块换成“项目管理需要用一键启动打开。”，工具行的两个按钮仍可用。
4. **卡片**（网格，宽 ≥ 1100 px 三列，否则两列）：
   - **缩略图区**：
     - `thumbnail === "preview"` 时显示 `projectThumbnail`，左上角标“面料预览”；
     - `"cam"` 时用 `camPreview`（路 × 针，`K` / `T` / `M`）画格子：成圈白 `#FFFFFF`、集圈橙 `#FF9500`、不织灰 `#C7C7CC`，格线 `#E5E5EA`；
     - 为 `null` 时显示浅灰底加文件图标。
   - **角标**：`bakeStale === true` 时右上角标“已过期”（橙底）；当前项目（§5 第 4 条“当前打开的这个文件”的判定，不要求修改时间相同）卡片描蓝边，右上角标“当前”（与“已过期”同时出现时，“当前”在左）。
   - **文字**：
     - 名称；
     - 第二行：“修改时间 · 大小”，没有出图结果时再加“ · 未出图”；
     - 修改时间：今天写“今天 HH:mm”，昨天写“昨天 HH:mm”，同年写“MM-DD HH:mm”，否则“YYYY-MM-DD”，本地时区；
     - 大小：≥ 1 MB 写一位小数的 MB，否则写整数 KB。
   - **读不了的项目**（`readable === false`）：缩略图区显示“无法读取”和错误 `code`，点卡片不打开，菜单里只有“删除…”。
5. **打开**：点卡片 → 当前有未保存改动时先走 §7 → `readProject` → 现有 `loadProjectFile`（传入 `File`，文件名为“名称.knitscape”）。成功后：
   - 关闭项目管理；
   - `dispatch({ workbenchMode: "classic2d", workspaceMode: "machine" })`；
   - 按 §3 更新会话字段与基准。

   失败时沿用现有提示（`alerts.projectNeedsNewerVersion` / `alerts.projectImportFailed`），当前项目不变。
6. **⋯ 菜单**（`iosMenu`）：
   - **重命名**：小对话框，名称框默认原名、按 `validateProjectName` 检查，“取消 / 重命名”；只改大小写也允许。
   - **复制**：直接复制，新名称为“原名 副本”，已存在时依次试“原名 副本 2”“原名 副本 3”……（不区分大小写判断；“副本”按语言取词）。
   - **删除…**：确认框“删除‘名称’？它会移到 Projects 里的‘已删除’文件夹，不再出现在列表里。”，按钮“取消 / 删除”（红色）。
   - 三项完成后都刷新列表；失败时在项目管理顶部显示错误条。
7. **新建项目**：关闭项目管理，打开现有的新建确认框（§8）。
8. **打开其他文件…**：当前有未保存改动时先走 §7，再调用现有 `uploadFile()`。成功后关闭项目管理，切到三角座 / 排针，按 §3 更新。现有导入的失败提示不变。
9. 底部脚注照参考稿第一句与缩略图说明；“删除前再确认一次……”那句保留。

## 7. 未保存提示

1. `iosDialog`，`id="unsaved-changes-dialog"`，标题“当前项目有未保存的改动”，正文“要先保存吗？不保存的话，这些改动会丢失。”，按钮“取消 / 不保存 / 保存”。
2. 用在：从项目管理打开项目、打开其他文件。
   - “保存”打开保存对话框，保存成功后继续原操作；保存对话框被取消或保存失败时，原操作也取消。
   - “不保存”直接继续。
   - “取消”什么也不做。
3. “新建”不用这个提示，仍用现有新建确认框（§8）。

## 8. 新建

- 现有新建确认框（`new-project-dialog`、`confirm-new-project`）结构不变。`newProject.confirmation` 四种语言把“未导出的设置将丢失”改为“未保存的改动将丢失”（同义改写），其余不变。
- 新建完成后按 §3 更新会话字段与基准。

## 9. 文字（i18n）

- 新增的界面文字全部走 `t()`，四种语言（`zh-CN`、`zh-TW`、`en`、`vi`）都要有，沿用各语言现有用词（如繁体用“專案”“儲存”）。
- 中文原文以本文件 §2～§8 为准；英文、越南文由执行方翻译，在 §15 列出全部新增键与四种语言的文字。
- 时间、大小的格式化不另引入库。

## 10. 删除

- **文件**：`src/views/downloadModal.js`。
- **状态**：`showDownload`；`projectExporting` 改名或复用为保存中的标志（在 §15 写明）。
- **文字键**：`taskbar.import`、`taskbar.export`、`download.title`、`download.projectPackage`、`download.saving`、`workspace.workbench`、`workspace.classic2d`、`workspace.navigation`，四种语言一起删。
- **样式**：只为被删控件存在的 CSS 规则一起删。
- 删除前全仓检索引用，在 §15 列出。

## 11. 检查与验证

### 11.1 新检查 `validate:project-session-ui`（55 → 56；不需要 Blender，Windows 与 Linux 都能跑）

1. **顶栏**：
   - 渲染后有 `#workspace-navigation` 三个选项，没有 `#workbench-mode-controls` 与 `#fabric-mode-controls`；
   - 三个选项各自写入 §2 第 2 条的状态，当前选中项的推出规则逐例正确；
   - 切换不调用其他动作（替身计数）；
   - 宽屏与窄屏下五个按钮的 `aria-label` / `title` 正确，窄屏不出现文字；
   - 项目名胶囊在未命名、有名称、未保存三种情况下的文字与橙点。
2. **未保存**：
   - 启动、新建后不是未保存；改预览针数后是，改回原值后不是；只重新赋相同的值不是；
   - 用 `public/current-SOP.knitscape` 经 `loadProjectFile` 打开后不是，并在打开流程排下的异步工作与定时器都完成后仍不是（浏览器里的同类检查见 §11.2 第 4 步）；
   - 基准为 `null` 时是；
   - `beforeunload` 只在未保存时注册。
3. **名称规则**：`src/domain/projectName.js` 按 FT-3-1c §7 第 3 条的例子逐例（含中文名、`..`、`a/b`、`CON`、`con.txt`、尾随点、130 字符）；静态检查 `projects.mjs` 引用它而不是另写一份。
4. **保存**（真实开发服务器，`KNITSCAPE_PROJECTS_DIR` 指向临时目录）：
   - 新名称保存成功、文件出现、会话字段与基准更新；
   - 与另一个项目同名 → 覆盖提示带对方修改时间、按钮为“覆盖保存”、确认后覆盖；
   - 保存当前打开的文件 → 不提示，直接保存，断言请求带了 `overwrite=1`、文件确实被更新；该文件被外部改过（修改时间不同）→ 提示；
   - 列表取完后另一处写入同名文件 → 服务回 409，界面显示覆盖提示、不自动覆盖；
   - 不合法名称 → 按钮不可用；
   - 保存中再次点击 → 不重复请求；
   - `showSaveFilePicker` 的替身成功、`AbortError`、不存在三种情况（不存在时走下载）；
   - 没有本机服务时只有“其他位置…”。
5. **项目管理**（同上服务）：
   - 三个项目：一个带出图结果且签名一致、一个带出图结果但纱线改过（过期）、一个没有出图结果；外加一个读不了的文件。
   - 卡片的缩略图种类、角标、文字（用注入的“现在”时间检查今天 / 昨天 / 同年 / 往年四种写法与 MB / KB）、读不了的卡片只有删除。
   - 打开：有未保存改动时三种选择各自的结果；打开后在三角座 / 排针页、会话字段正确。
   - 重命名（含只改大小写、改当前项目）、复制（连续复制两次得到“副本”“副本 2”）、删除（含删除当前项目后显示未保存）。
   - 没有本机服务时的提示与两个按钮。
6. **服务首次加载失败后可重试**（§12 第 1 条）：注入一次加载失败后，下一次 `/api/` 请求能成功。
7. **现有检查**：除 §11.3 允许的改动外，期望值一律不改；全量 `npm run validate`（56 项）与 `npm run build` 通过。

### 11.2 本机浏览器验证（无界面脚本，`npm run verify:project-management`，不进 validate）

- **环境**：开发服务器用与一键启动相同的命令，端口换成 5180，`KNITSCAPE_PROJECTS_DIR` 指向仓库外临时目录（预先放入 §11.1 第 5 条的四个文件）。全新浏览器上下文，`zh-CN`，窗口 1600 × 1000 与 1280 × 800 各一次。等界面静止后读数与截图；等待条件先在空项目下确认节点确实挂载。
- **步骤**：
  1. 启动后顶栏截图（两种宽度）；
  2. 在面料纹理页点“三角座 / 排针”能回去；
  3. 打开项目管理截图；
  4. 打开 SOP 项目，确认不显示未保存；
  5. 改一个三角格后显示未保存，再点打开另一个项目，出现未保存提示后点“取消”；
  6. 保存对话框：普通保存截图、同名覆盖截图；
  7. 重命名、复制、删除各一次；
  8. 用 `npm run build` 的产物起一个静态服务（没有本机服务），截图保存对话框与项目管理。
- **判据**：每步的读数符合 §2～§8；控制台允许 `favicon.ico` 404，以及用户 2026-12-07 明确允许的 Vite 连接提示和 `Lit is in dev mode` 开发模式提示，以上均完整记录；应用错误及其他警告仍判失败（答复原文与既有记录复核见 §15.3）。
- **归档**：截图提交进 `docs/archive/ft3-2a-topbar-projects-2026-12-07/`，最多 10 张、每张 ≤ 1,500,000 字节、目录合计 ≤ 12,000,000 字节，连同 `summary.json`（每步读数与判定）；所有检查在截图都生成后统一做。

### 11.3 现有检查允许的改动（只限三类，逐处列进 §15，写明文件:行号、改前 / 改后与保留的含义）

1. **顶栏结构变化引起的**：读取原两个切换控件或原五个按钮（含按源码正则匹配 `taskbar.js` 的断言）的地方，改为读取 §2 的新控件与新按钮，断言的含义不变。已知：
   - `validate-workspace-mode.mjs:52–60`：切换只派发模式字段、不调用其他动作；
   - `validate-yarn-library.mjs:277–281`：纱线库可从顶栏进入；
   - `validate-classic2d-ios-ui.mjs:102–112`：按钮标签与单选项；
   - `validate-language-switching.mjs` 中涉及顶栏的部分。
2. **删除 §10 所列文件与文字键引起的**：去掉只检查这些键或文件存在的断言（已知 `validate-language-switching.mjs:53、61、93` 附近），逐条写明删了什么、为什么。
3. **`newProject.confirmation` 的文字按 §8 改动引起的**期望文字更新。

除这三类之外，任何现有检查要改期望值才能通过 → 停下（§13）。`workbenchMode` / `workspaceMode` 状态字段保留，读这两个字段的检查（`validate-preview-mode-isolation.mjs`、`validate-yarn-simulation-worker.mjs` 等）应当不改即通过。

## 12. 改动范围

1. `vite.config.js`：服务模块 `import()` 失败时把缓存清掉，下一次 `/api/` 请求重新加载（FT-3-1c §12.10 第 2 条）；不改其他。
2. **允许改**：
   - `src/views/taskbar.js`、`src/views/view.js`、`src/state.js`；
   - `src/events/keypressEvents.js`、`src/events/closeModals.js`（按 §15.2，仅迁移保存快捷键、保留设置关闭并删除旧状态引用；`src/index.js` 不改）；
   - `src/actions/exporters.js`、`src/actions/importers.js`（只为 §3、§6 的打开流程加回调或返回值，现有行为不变）；
   - `src/ui/iosIcons.js`（加图标）、`src/ui/iosControls.js`（只加对话框尺寸等新选项，现有调用的输出不变）、`src/i18n/translations.js`、`styles.css`；
   - `tools/local-service/projects.mjs`（只改为引用 `projectName.js`）；
   - `package.json`（加两行：`validate:project-session-ui`、`verify:project-management`）；
   - §11.3 允许的现有检查改动；
   - `docs/FT3_2A_TOPBAR_PROJECTS_TASK.md`、`docs/NEXT_TASK.md`（末尾一行）。
3. **允许新增**：
   - `src/actions/projectSession.js`、`src/actions/localServiceClient.js`、`src/domain/projectName.js`；
   - `src/views/saveProjectDialog.js`、`src/views/projectsDialog.js`、`src/views/unsavedChangesDialog.js`；
   - `scripts/validate-project-session-ui.mjs`、`scripts/verify-project-management.mjs`、`scripts/fixtures/project-session-ui/**`；
   - `docs/archive/ft3-2a-topbar-projects-2026-12-07/**`。
4. **允许删除**：§10 所列。
5. **不改**：
   - `src/views/yarnLibrary.js`、`src/views/fabricTextureWorkbench.js`；
   - `src/actions/projectPackage.js`、`src/actions/yarnPackage.js`、`src/actions/packageCommon.js`；
   - `src/domain/**`（除新增的 `projectName.js`）、`src/fabricGeometry/**`、`src/fabricForm/**`；
   - `tools/local-service/` 中除 `projects.mjs` 以外的文件、`tools/blender/**`、`scripts/lib/**`、`public/`、启动脚本。
6. 新模块不要反向静态引用调用它的模块（Y2-1 出现过 Vite 并发加载因循环依赖停住）。

## 13. 停止条件与中断

1. HEAD 或附件哈希不符。
2. 某条现有检查要做 §11.3 以外的改动才能通过。
3. §11.2 某一步的读数不符合本文件：停下回报截图与读数，不放宽、不重跑（确定性失败不重试）。
4. 需要改 §12 范围以外的文件。
5. **中断**：工具断开、用户中止等外部中断不算失败；保留不完整记录并注明不计结果，换新目录从该步开头完整重跑；同一步累计第 3 次中断时停下。长时运行用不依赖工具连接的后台进程并写退出码。浏览器验证一律用无界面脚本，不用交互式浏览器工具。
6. 以上之外的问题按最接近本文件意图的方式处理，在 §15 逐条列出“偏离任务书”。

## 14. 停下点

1. 一个 `feat` 提交推送 `main`。提交包含：本文件 §15、归档、`NEXT_TASK.md` 末尾一行：“FT-3-2a：顶栏一级导航、保存对话框、项目管理，见 FT3_2A_TOPBAR_PROJECTS_TASK。”。只用逐个文件显式暂存；`PBR/` 与附件不进入提交。
2. 推送后用本提交构建，发布到 `ui-preview`，并记录发布后的提交号。
3. 停下等架构师审查（架构师会在 ui-preview 上复核没有本机服务时的行为），不开始 Y2-2。
4. 提交信息写：validate 项数与结果、build、§11.3 改动的现有检查清单（文件与处数）、§11.2 各步结论、删除的文件与文字键、偏离之处。

## 15. 执行记录（Codex 填写；架构师审查意见原文追加在此）

先列出新增的 i18n 键与四种语言的文字，再写执行记录。

### 15.1 2026-12-07 前置核验与停止回报

**新增 i18n 键：无。功能尚未实现，本次仅提交任务书与停止记录。**

#### 前置核验

- 分支为 `main`；接手 HEAD 为 `310520686e3006768f5ff11db92b9358c4563584`，符合用户指定的 `3105206`。
- 已跟踪文件没有改动。接手时未跟踪的 `PBR/` 保留，未进入提交；两份任务附件按接收次序出现于 `docs/`，已移入指定外部归档，未作为原附件提交。
- 附件 1 原件为 288 行，SHA-256 为 `f0d60cb09ddbb501e582137d24f0cf26b08a903da06ce77b8b5cd4c8109d2bba`；附件 2 SHA-256 为 `b971c5eada40625531eee4eeeffd55850caec0027874a6b5c4e21d39eba32efb`。与用户提供值全部一致，归档后再次核对一致。
- 原件及参考稿归档：`C:/Users/liuchen/Documents/KnitScape/archives/ft3-blender-page-2026-12-05/FT-3-2a/`；参考稿解压在其 `reference/` 下，包含三个 HTML 和三个 PNG。
- 本文件先逐字提取附件“原文”一节，移除“## 原文”标记行并核对文本一致；之后仅按下述答复修正两处条款并追加本执行记录。附件原件保持不变。

#### 已收到的规则修正

**按架构师答复修正 §5.4 / §5.5 的冲突。** 用户本轮转达答复原文：

> 按最小修正执行。§5.5 改为：显示了覆盖提示，或目标正是 §5.4 所说的“当前打开的这个文件”（名称、位置 projects、修改时间三项都与列表一致）时，请求带 overwrite=1；后一种情况界面仍是普通“保存”，不显示提示。其余情况不带 overwrite=1，服务回 409 时照 §5.5 显示覆盖提示、不自动覆盖。在 §15 记为“按架构师答复修正 §5.4 / §5.5 的冲突”，并在 §11.1 第 4 条“保存当前打开的文件 → 不提示，直接保存”的检查里断言请求带了 overwrite=1、文件确实被更新。

本文件 §5.5 与 §11.1 第 4 条已据此修正；功能与对应检查尚未实现。

#### 停止原因：§13 第 4 条，需要修改 §12 范围外的文件

§10 要求删除 `showDownload` 状态。删除前检索发现两个实际注册的事件模块仍会写入该状态：

| 文件与行号（接手 HEAD） | 当前行为 | 为完成任务需要的调整 |
|---|---|---|
| `src/events/keypressEvents.js:4` | `Ctrl+S` 派发 `{ showDownload: true }`，打开旧导出入口 | 将旧快捷键迁移至保存入口，按 §2 支持 Ctrl/⌘S 及输入框焦点 |
| `src/events/keypressEvents.js:12` | Esc 派发 `showDownload: false` | 删除旧状态写入，保留设置面板关闭行为 |
| `src/events/closeModals.js:8` | 工作区 `pointerdown` 派发 `showDownload: false` | 删除旧状态写入，保留设置面板关闭行为 |

`src/index.js:10、17` 导入上述模块，启动流程实际注册其监听。仅在 `src/state.js` 删除初始字段不能完成删除：事件随后会经 `dispatch()` 将字段重新加入状态。两文件均不在 §12 允许改动列表；通过额外捕获监听屏蔽旧监听或在状态层过滤旧字段，会保留已经要求删除的路径。本轮没有采用这些变通。

**需要架构师裁定的最小范围补充**：将 `src/events/keypressEvents.js` 与 `src/events/closeModals.js` 纳入 §12，只允许迁移保存快捷键及移除 `showDownload` 引用，保持其他事件行为。收到裁定前停止功能开发，不自行扩大范围。

另已确认：`scripts/validate-yarn-library.mjs:304–305` 直接调用 `downloadProject()` 并检查 `projectExporting`。后续可按 §5.7 保留并改造下载 helper、复用保存中标志，不需要因此扩大既有检查的修改范围；本轮没有改动这些代码或期望值。

#### 本轮实际运行与保留产物

- 先行失败检查运行 **1 次**：新导航静态断言要求 `workspace-navigation`，当前实现仍为旧导航，Node 退出码 `1`，错误为 `FT-3-2a requires one persistent three-option workspace navigation`。这是功能实现前的检查，不是完整的 `validate:project-session-ui`，不计作 §11.1 或 §11.2 验收。
- 原始日志与退出码：外部归档 `validation-red-01/run.log`、`validation-red-01/exit-code.txt`。比较结果为预期缺少新导航；未启动第二次运行，没有中断或续跑。
- 该 7 行检查草稿从工作区移入外部归档 `validation-red-01/validate-project-session-ui.draft.mjs`，保留原内容，不进入提交。
- 会话检查草稿在外部归档 `session-core-tdd/session-core.mjs`，仅写入，**未执行**，没有结果。
- 未修改生产代码、旧验证、`package.json`；没有新增或删除功能文件、状态、文字键、样式；§11.3 既有检查改动为 **0 处**。
- **未运行**全量 `npm run validate`、`npm run build` 或 §11.2 本机浏览器验收，不引用历史通过结果。本轮没有验收截图，未发布 `ui-preview`。
- 按 `AGENTS.md` §8，以文档提交回报并推送 `origin main`，停下等待裁定；本次不是 §14 的完成 `feat` 提交，不开始 Y2-2。

#### 偏离任务书

- 上述保存规则为用户转达的架构师明确修正，已写入相应条款。
- 命中明确停止条件后按 `AGENTS.md` §8 提交文档回报，未执行 §14 的功能交付和预览发布。除此之外未作实现层面的变通。

## 附录 A：FT-3 设计稿 §7 原文（架构师设计稿，未入库；2026-12-05）

> ## 7. 顶栏、保存与项目管理（用户 2026-12-05 13:35 提出，13:43 确认效果图）
>
> **问题来源**：现在顶栏是两级（“Classic 2D / 面料纹理” + Classic 2D 下的“三角座 / 排针、纱线库”），进入面料纹理页后第二级隐藏（`src/views/taskbar.js` 的 `workbenchMode === "classic2d"` 条件），用户找不到回三角座的路。
>
> 效果图：Design 画布“KnitScape 顶栏与项目管理效果图”（https://claude.ai/artifact/XKj9UCTPfinZ68eoCjNxyg），画板 `Main`、`SaveDialog`、`Projects`；FT-3-2a 任务书随附其 HTML 与截图作参考稿。
>
> 1. **顶栏**（`Main`）：
>    - 左：logo、KnitScape、当前项目名胶囊（未保存时橙点 + “未保存”；新建为“未命名项目”）。
>    - 中：一级分段“三角座 / 排针 | 纱线库 | 面料纹理”，始终显示；去掉“Classic 2D”这一层（状态 `workbenchMode` / `workspaceMode` 合并由 FT-3-2a 任务书定，保证旧检查迁移有据）。
>    - 右：项目、新建、保存（绿色，生成文件类）｜设置、全屏。原“导入”并入项目管理的“打开其他文件…”；原“导出”弹窗（只有“KnitScape 项目”一项）由“保存”取代。宽 < 1400 px 只留图标。
> 2. **保存**（`SaveDialog`）：名称（默认当前项目名，后缀 `.knitscape` 固定）+ 位置（默认 `KnitScape › Projects`；“其他位置…”调用浏览器的系统另存为窗口，存到那里不进列表）；同名时提示覆盖并显示对方修改时间，按钮变“覆盖保存”。保存成功后当前项目名与“未保存”标记更新。没有本机服务时只能“其他位置…”。
> 3. **项目管理**（`Projects`）：只列 `Projects` 文件夹，按修改时间排序；卡片 = 缩略图（有出图结果用正面面料预览，否则画三角格子；过期标“已过期”）+ 名称 + 修改时间 · 大小（· 未出图）；点卡片直接打开并回到三角座 / 排针页；当前项目有未保存改动时先问“保存 / 不保存 / 取消”；⋯ 菜单：重命名、复制、删除…（确认后移到 `Projects/已删除/`，不在列表显示）。顶部：“新建项目”、“打开其他文件…”。
> 4. **默认预览 40 × 40**：新建与启动时的预览针数 / 行数由 48 × 60 改为 40 × 40，范围 5～300 不变，旧包原值导入不变（FT-3-1b）；涉及的检查期望值随之改，任务书逐条列出。
> 5. `Projects` 文件夹在仓库目录下，加进 `.gitignore`，不提交。

（第 1 条“合并由 FT-3-2a 任务书定”：本任务定为**不合并**，见原文 §2 第 2 条；第 4、5 条已在 FT-3-1b、FT-3-1c 完成。）

### 15.2 架构师裁定（2026-12-07）：补充改动范围，继续执行

- 依据 `main @ 3769f23`（停止回报）。**架构师自己核对的**：
  - `src/events/keypressEvents.js:4` 的 `Ctrl+S` 与 `:12` 的 Esc、`src/events/closeModals.js:8` 的点击工作区，都写 `showDownload`；两者经 `src/index.js` 注册。`src/`、`styles.css`、`index.html` 中，除这两个文件和 §12 已允许的文件外，没有其他地方引用 `showDownload`、`downloadModal`、两个旧切换控件的 ID 或 §10 要删的文字键（检查脚本里的引用按 §11.3 处理）。
  - `scripts/validate-central-stitch-toolbar.mjs:37、72` 只断言已删除的快捷键不再出现在 `keypressEvents.js` 里。
  - `scripts/validate-yarn-library.mjs:304–306` 无参数调用 `downloadProject()`，断言返回 `true`、`projectExporting` 回到 `false`、下载文件名为 `pattern.knitscape`。
  - 本文件 §5.5 与 §11.1 第 4 条已按用户转达的答复改写，与答复原文一致。
- 停止正确：任务书 §12 漏列了这两个事件文件，执行方没有用额外监听或状态过滤绕开，符合要求。

**1. 补充允许改动的文件**（加进 §12 第 2 条）：
- `src/events/keypressEvents.js`：
  - `Ctrl+S` 与 `⌘S`（`metaKey`）改为打开保存对话框，按 §2 第 4 条在输入框里也生效、阻止浏览器默认动作；
  - Esc 去掉 `showDownload`，保留关闭设置面板，另外关闭当前打开的 §5～§7 对话框（`iosDialog` 已自带 Esc 关闭的，不重复处理）；
  - 不加其他快捷键。
- `src/events/closeModals.js`：只去掉 `showDownload`，其余行为不变。
- `src/index.js` 不改。

**2. 预先说明，避免再次停止**：
- **`downloadProject()` 保持兼容**：无参数调用时，行为与现在相同——下载文件名 `pattern.knitscape`，用 `projectExporting` 防重入并在结束后复位。“其他位置…”在没有 `showSaveFilePicker` 时可以给它传名称参数，或另写函数共用打包代码。`validate-yarn-library.mjs:304–306` 不改即应通过；`projectExporting` 不改名，可以兼作保存中的标志（§10 第 2 项按此执行）。
- **图标**：`src/ui/iosIcons.js` 里的 `import`、`export` 图标可以保留不删。
- **再发现漏列的文件**时，判断标准如下：
  - 只因删除 §10 所列状态、文件或文字键而必须同步去掉的引用（除去引用之外不改行为），按本裁定同样处理：在 §15 逐个列出文件:行号与改动，不停下。
  - 其他需要改 §12 以外文件的情况，仍按 §13 第 4 条停下。

**3. 结论**：按补充后的范围继续执行 FT-3-2a。提交信息“偏离之处”里写明按 §15.2 补充了两个事件文件。

### 15.3 继续执行记录（2026-12-07）

#### 新增 i18n 键与四种语言文字（55 个）

| 新增键 | zh-CN | zh-TW | en | vi |
|---|---|---|---|---|
| taskbar.projects | 项目 | 專案 | Projects | Dự án |
| taskbar.save | 保存 | 儲存 | Save | Lưu |
| project.untitled | 未命名项目 | 未命名專案 | Untitled project | Dự án chưa đặt tên |
| project.unsaved | 未保存 | 未儲存 | Unsaved | Chưa lưu |
| project.workspace | 工作区 | 工作區 | Workspace | Vùng làm việc |
| project.name | 名称 | 名稱 | Name | Tên |
| project.unknownTime | 时间未知 | 時間未知 | Unknown time | Không rõ thời gian |
| projectName.required | 请输入项目名称。 | 請輸入專案名稱。 | Enter a project name. | Nhập tên dự án. |
| projectName.tooLong | 项目名称不能超过 120 个字符。 | 專案名稱不能超過 120 個字元。 | Project names must be 120 characters or fewer. | Tên dự án không được dài quá 120 ký tự. |
| projectName.invalid | 名称不能包含文件路径或非法字符，不能以点开头，或以点、空格结尾。 | 名稱不能包含檔案路徑或無效字元，不能以點開頭，或以點、空格結尾。 | Names cannot contain paths or invalid characters, start with a dot, or end with a dot or space. | Tên không được chứa đường dẫn hoặc ký tự không hợp lệ, bắt đầu bằng dấu chấm, hoặc kết thúc bằng dấu chấm hay khoảng trắng. |
| projectName.reserved | 此名称为系统保留名称，请换一个名称。 | 此名稱為系統保留名稱，請換一個名稱。 | This name is reserved. Choose another name. | Tên này được hệ thống dành riêng. Hãy chọn tên khác. |
| projectService.invalidName | 项目名称不合法。 | 專案名稱無效。 | Invalid project name. | Tên dự án không hợp lệ. |
| projectService.exists | Projects 里已有同名项目。 | Projects 裡已有同名專案。 | A project with this name already exists in Projects. | Đã có dự án cùng tên trong Projects. |
| projectService.notFound | 找不到这个项目。 | 找不到這個專案。 | Project not found. | Không tìm thấy dự án. |
| projectService.tooLarge | 项目文件太大，无法保存。 | 專案檔案太大，無法儲存。 | The project file is too large to save. | Tệp dự án quá lớn để lưu. |
| projectService.invalidProject | 项目文件无效或已损坏。 | 專案檔案無效或已損壞。 | The project file is invalid or damaged. | Tệp dự án không hợp lệ hoặc bị hỏng. |
| projectService.error | 本机服务出错 | 本機服務出錯 | Local service error | Lỗi dịch vụ cục bộ |
| saveProject.title | 保存项目 | 儲存專案 | Save project | Lưu dự án |
| saveProject.generatesFile | 生成文件 | 產生檔案 | Create file | Tạo tệp |
| saveProject.fileType | KnitScape 项目 | KnitScape 專案 | KnitScape project | Dự án KnitScape |
| saveProject.namePlaceholder | 项目名称 | 專案名稱 | Project name | Tên dự án |
| saveProject.location | 位置 | 位置 | Location | Vị trí |
| saveProject.otherLocation | 其他位置… | 其他位置… | Other location… | Vị trí khác… |
| saveProject.locationHelp | 默认存到 KnitScape 文件夹下的 Projects，会出现在“项目”列表里。“其他位置…”打开系统的另存为窗口，存到那里的文件不进列表，可在“项目 › 打开其他文件…”里打开。 | 預設儲存到 KnitScape 資料夾下的 Projects，會出現在「專案」清單裡。「其他位置…」開啟系統的另存新檔視窗，存到那裡的檔案不進清單，可在「專案 › 開啟其他檔案…」裡開啟。 | Saves to Projects in the KnitScape folder and appears in the project list. “Other location…” opens the system Save As window. Files saved elsewhere are not listed; open them through “Projects › Open other file…”. | Mặc định lưu vào Projects trong thư mục KnitScape và hiển thị trong danh sách dự án. “Vị trí khác…” mở cửa sổ Lưu thành của hệ thống. Tệp lưu ở nơi khác không nằm trong danh sách; mở qua “Dự án › Mở tệp khác…”. |
| saveProject.noService | 没有用一键启动打开时（例如网页预览版），只能用“其他位置…”。 | 沒有用一鍵啟動開啟時（例如網頁預覽版），只能用「其他位置…」。 | When opened without the one-click launcher (for example, a web preview), use “Other location…”. | Khi mở mà không dùng trình khởi chạy một lần nhấp (ví dụ bản xem trước trên web), chỉ có thể dùng “Vị trí khác…”. |
| saveProject.overwriteWarning | Projects 里已有同名项目，保存会覆盖它（修改于 {time}）。 | Projects 裡已有同名專案，儲存會覆寫它（修改於 {time}）。 | Projects already contains this name. Saving will overwrite it (modified {time}). | Projects đã có dự án cùng tên. Lưu sẽ ghi đè dự án đó (sửa đổi lúc {time}). |
| saveProject.overwrite | 覆盖保存 | 覆寫儲存 | Overwrite and save | Ghi đè và lưu |
| saveProject.saving | 正在保存… | 正在儲存… | Saving… | Đang lưu… |
| projects.done | 完成 | 完成 | Done | Xong |
| projects.new | 新建项目 | 新增專案 | New project | Dự án mới |
| projects.openFile | 打开其他文件… | 開啟其他檔案… | Open other file… | Mở tệp khác… |
| projects.summary | 共 {count} 个项目 · KnitScape › Projects · 按修改时间排序 | 共 {count} 個專案 · KnitScape › Projects · 按修改時間排序 | {count} projects · KnitScape › Projects · Sorted by modification time | {count} dự án · KnitScape › Projects · Sắp theo thời gian sửa đổi |
| projects.loading | 正在加载… | 正在載入… | Loading… | Đang tải… |
| projects.empty | 还没有保存过项目。点“保存”把当前项目存到这里。 | 還沒有儲存過專案。點「儲存」把目前專案存到這裡。 | No saved projects yet. Click “Save” to save the current project here. | Chưa có dự án đã lưu. Nhấn “Lưu” để lưu dự án hiện tại vào đây. |
| projects.noService | 项目管理需要用一键启动打开。 | 專案管理需要用一鍵啟動開啟。 | Project management requires the one-click launcher. | Quản lý dự án cần được mở bằng trình khởi chạy một lần nhấp. |
| projects.today | 今天 | 今天 | Today | Hôm nay |
| projects.yesterday | 昨天 | 昨天 | Yesterday | Hôm qua |
| projects.open | 打开 {name} | 開啟 {name} | Open {name} | Mở {name} |
| projects.more | {name} 的更多操作 | {name} 的更多操作 | More actions for {name} | Thao tác khác cho {name} |
| projects.unreadable | 无法读取 | 無法讀取 | Cannot read | Không thể đọc |
| projects.preview | 面料预览 | 布料預覽 | Fabric preview | Xem trước vải |
| projects.current | 当前 | 目前 | Current | Hiện tại |
| projects.stale | 已过期 | 已過期 | Out of date | Đã lỗi thời |
| projects.noBake | 未出图 | 未出圖 | No rendered image | Chưa kết xuất |
| projects.rename | 重命名 | 重新命名 | Rename | Đổi tên |
| projects.copy | 复制 | 複製 | Copy | Sao chép |
| projects.copySuffix | 副本 | 副本 | copy | bản sao |
| projects.deleteMenu | 删除… | 刪除… | Delete… | Xóa… |
| projects.delete | 删除 | 刪除 | Delete | Xóa |
| projects.deleteTitle | 删除“{name}”？ | 刪除「{name}」？ | Delete “{name}”? | Xóa “{name}”? |
| projects.deleteBody | 它会移到 Projects 里的“已删除”文件夹，不再出现在列表里。 | 它會移到 Projects 裡的「已删除」資料夾，不再出現在清單裡。 | It will move to the “已删除” folder in Projects and disappear from the list. | Dự án sẽ được chuyển vào thư mục “已删除” trong Projects và không còn trong danh sách. |
| projects.help | 点卡片直接打开项目并回到三角座 / 排针页。当前项目有未保存的改动时，先问“保存 / 不保存 / 取消”。缩略图：出过图的用正面面料预览，没出过的显示三角格子（白 = 成圈，橙 = 集圈，灰 = 不织）；出图结果过期时标“已过期”。删除前再确认一次；删除的项目移到 Projects 里的“已删除”文件夹，不再出现在列表里，需要时可以手动找回。 | 點卡片直接開啟專案並回到三角座 / 排針頁。目前專案有未儲存的改動時，先問「儲存 / 不儲存 / 取消」。縮圖：出過圖的用正面布料預覽，沒出過的顯示三角格子（白 = 成圈，橙 = 集圈，灰 = 不織）；出圖結果過期時標「已過期」。刪除前再確認一次；刪除的專案移到 Projects 裡的「已删除」資料夾，不再出現在清單裡，需要時可以手動找回。 | Click a card to open it and return to Cams / Needles. Unsaved changes prompt “Save / Don’t save / Cancel”. Thumbnails show the front fabric preview after rendering, otherwise the cam grid (white = knit, orange = tuck, gray = miss); outdated results are marked “Out of date”. Deletion requires confirmation and moves projects to the “已删除” folder in Projects, where they can be recovered manually. | Nhấn thẻ để mở dự án và trở về trang Cam / Bố trí kim. Nếu có thay đổi chưa lưu, sẽ hỏi “Lưu / Không lưu / Hủy”. Hình thu nhỏ hiển thị mặt trước vải đã kết xuất, nếu chưa có thì hiển thị ô cam (trắng = dệt, cam = chập, xám = bỏ); kết quả cũ được đánh dấu “Đã lỗi thời”. Xóa cần xác nhận; dự án được chuyển vào thư mục “已删除” trong Projects, có thể khôi phục thủ công khi cần. |
| unsavedChanges.title | 当前项目有未保存的改动 | 目前專案有未儲存的改動 | The current project has unsaved changes | Dự án hiện tại có thay đổi chưa lưu |
| unsavedChanges.body | 要先保存吗？不保存的话，这些改动会丢失。 | 要先儲存嗎？不儲存的話，這些改動會遺失。 | Save first? If you don’t save, these changes will be lost. | Bạn muốn lưu trước không? Nếu không lưu, các thay đổi này sẽ bị mất. |
| unsavedChanges.discard | 不保存 | 不儲存 | Don’t save | Không lưu |

#### 接手与范围

- 继续执行前核对 `main @ 3769f2312328fe99a8d6d33a4359e831c140f161`，已跟踪文件无改动，原有 `PBR/` 未触碰。
- 范围裁定附件 35 行，SHA-256 `5e3a225f8278aaf27e5db6ea0f8b6495fba1ad75dff04d1e1a319a624fad3e40` 与用户值一致；原件存入外部 FT-3-2a 归档。§15.2 原文逐字追加，§12 同步列入两个事件文件。
- 顶栏、会话、保存、项目管理、未保存确认与服务客户端已实现；名称校验共享到纯函数。机器执行、求解器、项目包保存白名单、纱线库页、面料纹理页与 `src/index.js` 均未改。
- `projectExporting` 保留并复用于保存中防重入；无参数 `downloadProject()`、文件名 `pattern.knitscape` 及旧检查 304–306 保持不变。“其他位置…”使用已有 `createProjectPackage()` 与 `download()`，保存快照取自打包开始前。
- 初始加载、导入、新建、保存基准及引用缓存有行为验证。真实 SOP 经 `loadProjectFile()` 导入，真实模拟计时器执行完成后仍 clean；仅计算结果字段更新不触发未保存。

#### 删除前检索与实际删除

删除前引用清单保留于外部归档 `deletion-reference-inventory.txt`。运行时代码原引用点为 `taskbar.js`、`view.js`、`downloadModal.js`、`state.js`、`keypressEvents.js`、`closeModals.js`、`translations.js` 及旧导出按钮样式；`exporters.js` 的 `downloadProject/projectExporting` 按 §15.2 保留。检查中的相关引用按下表迁移；历史证据 fixture 中的路径说明保留。

实际删除：`src/views/downloadModal.js`、状态 `showDownload`、旧两个分段控件、`.ios-taskbar-export` 样式，四语均删除以下 8 键：`taskbar.import`、`taskbar.export`、`download.title`、`download.projectPackage`、`download.saving`、`workspace.workbench`、`workspace.classic2d`、`workspace.navigation`。四语 `newProject.confirmation` 改为未保存改动将丢失。`import/export` 图标按裁定保留。

#### §11.3 既有检查迁移：5 个文件、16 处

下列旧行号以 `3769f23` 为准；未删除行同时给出修改位置。除这些结构/删除迁移外，既有检查期望值未改。

| 文件与位置 | 改前 → 改后 | 保留的含义 |
|---|---|---|
| `scripts/validate-workspace-mode.mjs:54` | `fabric-mode-controls`、直接 workspaceMode → `workspace-navigation`、两字段推导选项 | 实际导航反映工作区状态 |
| 同文件 `:56` | 仅派发 workspaceMode → 三个选项仅派发相应模式字段 | 切换不触发额外业务动作 |
| 同文件 `:72` | 删除的 workspace.navigation → project.workspace | 导航标签四语齐全 |
| `scripts/validate-yarn-library.mjs:281` | 旧顶栏 onChange 正则 → 新三项 onChange 正则 | 纱线库由顶栏进入 |
| 同文件旧 `:366` | 删除 downloadModal 文件存在及其调用 downloadProject 的断言 | 被检查文件已按任务书删除；下载行为仍由 304–306 检查 |
| 同文件旧 `:368` / 新 `:367` | 去掉 download.projectPackage，仅保留两项 alerts | 删除旧键，保留导入导出错误提示检查 |
| `scripts/validate-classic2d-ios-ui.mjs:103` | new/import/export/settings/fullscreen → projects/new/save/settings/fullscreen | 五按钮标签与窄屏图标 |
| 同文件 `:113` | Classic 2D + machine 双层选中 → machine 单选中 | 机器页选中态 |
| 同文件 `:117` | Classic 2D + yarns 双层选中 → yarns 单选中 | 纱线库选中态 |
| 同文件 `:391` | 面料纹理页 2 个 radio → 3 个 | 纹理页可返回其他页面 |
| `scripts/validate-language-switching.mjs:53` | taskbar.import → taskbar.projects/taskbar.save | 当前顶栏文字可翻译 |
| 同文件旧 `:61` | 删除 download.title 存在断言 | 对应旧键已删除 |
| 同文件 `:93` | downloadModal 的三旧键 → saveProjectDialog 的 title/saving | 当前保存界面使用 i18n |
| `scripts/validate-single-face-ui-labels.mjs:29` | 扫描 downloadModal → saveProjectDialog | 单面页面图标约束仍扫描当前对话框 |
| 同文件 `:53` | taskbar.import/导入 → taskbar.projects/项目 | 当前按钮中文标签 |
| 同文件 `:54` | taskbar.export/导出 → taskbar.save/保存 | 当前按钮中文标签 |

补充范围实际改动：`src/events/keypressEvents.js` 移除原第 4、12 行的旧状态写入，捕获 Ctrl/Meta+S，保留 Esc 关闭设置，原生 dialog 继续负责 Esc 关闭；`src/events/closeModals.js` 仅移除原第 8 行 `showDownload` 写入。没有使用额外旧路径或状态过滤来绕过删除。

#### 正式浏览器验收与用户补充口径

用户在本轮答复：

> 允许这两类开发提示，完整记录

该答复针对 Vite 连接提示与 `Lit is in dev mode` 开发提示。应用错误及其他警告仍判失败，§11.2 和脚本已据此同步。

正式浏览器 **只运行 1 次**，目录 `browser-01/`，无中断或重跑。1600×1000 和 1280×800 各使用全新 zh-CN 上下文；开发服务器与一键启动同一 Vite 命令，仅端口改 5180，Projects 指向本次外部目录；静态页面使用 `build-02/site`，没有本机服务。等待覆盖已挂载的 pending 节点、计算结束、对话框列表加载结束、DOM 静止、图片解码及渲染帧。

| §11.2 步骤 | 实际读数 / 判定 |
|---|---|
| 1，两种宽度 | 3 个一级选项，启动项目未保存标记 false；宽屏文字、窄屏图标，截图通过 |
| 2，两种宽度 | 从面料纹理切回三角座 / 排针，选中态正确 |
| 3，两种宽度 | 四项目卡片及管理工具行可见；预览、过期、Cam、坏文件种类正确 |
| 4，两种宽度 | 打开 SOP 后管理框关闭、回机器页、计算与 DOM 静止后 dirty=false |
| 5，两种宽度 | 改三角格后 dirty=true；打开另一项目出现未保存框，取消保留当前 SOP |
| 6，两种宽度 | 当前文件普通保存无覆盖提示；输入另一文件名出现修改时间提示与“覆盖保存”按钮，截图通过 |
| 7，两种宽度 | 重命名、复制、删除成功；另外恢复测试原名，供独立上下文使用原四文件 |
| 8，静态构建 | 保存仅“其他位置…”；管理提示一键启动，两个工具按钮可用 |

15 项步骤读数全部通过。原脚本在末尾因 **2 条 Lit 警告**判失败、退出 `1`；原始 `summary.json`、退出码及 `failure.png` 全部保留，未改写为一次成功运行。收到上述答复后，只复核这份既有记录：4 条 Vite 连接 debug + 2 条 Lit warning 均获明确允许，其他应用错误/警告 **0**，得到新的通过判定；详见 `reevaluation.json`，其中包含原始 summary 的 SHA-256。这是基于明确变更的验收口径复核，不是浏览器重跑。

10 张计划截图由实现者逐张查看，总大小 **1,903,177 bytes**，每张不超过 1,500,000 bytes，满足数量及 12,000,000 bytes 总量限制。提交位置为 `docs/archive/ft3-2a-topbar-projects-2026-12-07/`，同时提交原始 summary、口径复核与图片审计。额外诊断 `failure.png` 保留外部归档，不计入提交的 10 张。

卡片中的 preview 是 8×8 合成测试图片，经服务按原缩略图规则居中，截图呈小灰点；用于检查资源读取、签名一致/过期和 UI 显示路径，**不是实际面料渲染结果或物性测量**。测试签名的 wpc=22.6、cpc=44.5（均为每 cm）、pxPerMm=200 是显式测试输入，来源为既有参考 fixture，推导为签名对照，置信度仅限软件测试、适用状态仅此 fixture；没有引入新的生产默认或实测声明。

#### 运行记录与偏离说明

本任务日志、启动器、项目样本、构建及新增验证器的 `vite-cache` 均在 `C:/Users/liuchen/Documents/KnitScape/archives/ft3-blender-page-2026-12-05/FT-3-2a/`，测试源码和允许的截图归档除外。正式浏览器按一键启动命令使用安装目录的 Vite 依赖缓存（`node_modules/.vite`）；该依赖缓存不进入提交。

- `session-core-tdd/red-01` 预期失败 exit 1；`green-01`、`upload-01` exit 0；既有 `lifecycle-01` 54/54，exit 0。
- `service-contract-01` 原服务检查 19/19，exit 0，旧名称与服务期望值未改。
- `fixture-check-01` 仅验证四文件生成；随后 `validator-command-01` 8/12，发现合成 PNG 漏 await、AbortError 断言误匹配事件名、所谓修改恰与原值相同及其级联；全部保留后修正测试装置。
- `validator-command-02` 12/12，exit 0；`adapted-checks-01` 五项原检查全部 exit 0。
- `full-validate-01` 完整运行结果为 **55/56，exit 1**；唯一失败为新检查子项 12/13：新加 Esc 断言错误地要求设置保持打开。对照 §15.2 修正为设置关闭、无重复 dialog.close、无 preventDefault；另按独立审查补卡片真实渲染、离线工具实际动作和双击门闩释放。其余 55 项全部通过；原日志与退出码保留，先在该目录 `assessment.json` 写下完整比较与判定，再单独启动 `full-validate-02`。
- `validator-command-03` 最终 13/13，exit 0，含上述补强与真实保存覆盖参数/磁盘内容断言。
- `full-validate-02` 从头完整运行 **56/56，通过，exit 0**；其中新增检查 **13/13**，无失败列表。开始于 `2026-12-07T12:19:42.341Z`，结束于 `2026-12-07T13:21:37.671Z`。结束后独立读取退出码、完整汇总并核对 28 个非文档文件的冻结 SHA-256 均未改变；记录在该目录 `assessment.json`。本轮全量日志 SHA-256 为 `7468edc0ea8952fd74278a11fdbf0bb4d0eb12a74cfa2a2d9d4998ec3fcf6336`。
- `build-01`、`build-02` 均 exit 0；第二次构建包含之后修正的另存取消续操作、409 修改时间保留及列表失败提示。正式浏览器使用第二次产物。
- `browser-01` 原 exit 1 与用户新口径后的复核通过同时保留，如上；没有把原失败隐藏或伪称为新的成功运行。
- 按 §15.2 补充两个事件文件；按用户答复修正当前文件 overwrite 规则及开发控制台提示判据。
- 按 §13.6 处理名称边界：复制时若原名加“副本”后缀超过共用 120 字符限制，截短原名以保留后缀和有效名称。其余业务规则未扩展。

#### 提交与发布交接

- 独立复核覆盖会话生命周期、共享名称规则、客户端与事件范围，以及本节与原始浏览器记录的一致性，未发现剩余实质问题。暂存后首次 `git diff --cached --check` 发现新增 fixture `render.mjs` 末尾多一空行；仅删除该空行后检查通过，没有改执行代码，也没有重复全量运行，前后哈希记录在外部 `precommit-format-assessment.json`。
- 按 §14 逐个显式暂存 44 个文件（含删除旧弹窗及 10 张截图）；接手时已有 `PBR/`、原始附件和外部运行材料均不纳入提交。一个 `feat` 提交推送 `main` 后，以该提交构建，构建记录写入外部 `postcommit-build/`；构建通过后更新现有 `ui-preview` 构建分支，逐文件暂存发布产物，远端 SHA 和文件清单写入 `publish-01/publication.json` 并在最终回报给出。
- 远端连接预检经 Windows 已启用的本机代理完成，仅使用命令级 Git 参数，没有改变全局或系统配置。仓库未启用 GitHub Pages，交付为任务书指定的 `ui-preview` 构建分支，不改变托管设置。
- 发布完成后按 §14 停下等待架构师审查，不开始 Y2-2。

### 15.4 架构师审查（2026-12-07）：实现接受，先修一处缺陷（FT-3-2a-1）

- 依据 `main @ ae74426`（起点 `3769f23`）、`ui-preview @ ea8e992`。
- **架构师自己核对的**：
  - 范围：44 个文件，全部在 §12（含 §15.2 补充）内；`exporters.js`、`src/index.js`、`projectPackage.js`、`yarnLibrary.js`、`fabricTextureWorkbench.js`、`src/fabricForm/**`、`src/fabricGeometry/**`、`scripts/lib/**`、`tools/blender/**`、`public/` 未动。§15.2 与裁定附件原文逐字一致；本文件 §15 之前只改了 §11.2 判据一行（答复 2）和 §12 第 2 条（§15.2 的两个事件文件）。`src/`、`styles.css`、`index.html` 中已没有 `showDownload`、`downloadModal`、两个旧切换控件 ID 和 8 个已删文字键的引用。
  - 读码：
    - 会话：基准是 `getProjectData()` 的规范 JSON，按 9 个状态字段的引用缓存；`loadJSON`、`newPattern` 末尾重置基准，打开成功后按来源写名称与位置；保存用打包前的快照文本；删除当前项目后基准为 `null`；`beforeunload` 只在未保存时挂上。`projectSession.js` 不静态引用调用方（依赖由 `view.js` 注入）。
    - 保存：列表里有同名（显示覆盖提示，或是“当前打开的这个文件”）时带 `overwrite=1`，其余不带，409 时显示覆盖提示，与答复 1 一致。服务的列表和保存返回的 `modifiedAt` 出自同一函数（`mtime.toISOString()`），比较口径一致。
    - **答复 1 的遗留空当（记录在案）**：保存对话框打开后、点“保存”前，如果文件被外部改写，仍按“当前打开的这个文件”带 `overwrite=1` 覆盖。单人单机，可以接受。
    - 项目管理：角标与顺序、时间与大小格式、读不了的卡片只留“删除…”、改名 / 删除当前项目时更新会话、缩略图对象 URL 在刷新与关闭时释放。
    - `projectName.js` 与服务原来的判断逐条相同；服务 `find` 改用 `sameProjectName`，结果等价。`vite.config.js` 只加了加载失败时清缓存。`iosControls.js` 新选项取默认值时，现有调用的输出不变。
  - 归档：`summary.json` 的 SHA-256 为 `d0bf3156…`，与 `reevaluation.json` 记录的一致；`allConsole` 共 7 条 = 4 条 Vite 连接提示 + 2 条 Lit 开发模式警告 + 1 条 `favicon.ico` 404，第 8 步没有控制台消息，答复 2 的口径执行正确。10 张截图合计 1,903,177 字节；看过 `1600-projects`、`1600-overwrite`、`1280-topbar`，布局与文字符合 §2、§5、§6。
  - ui-preview 复核（云端 Chrome 1600 × 1000，`python3 -m http.server` 直接托管 `ea8e992`，没有 `/api`）：
    - 启动“未命名项目”、不显示未保存；面料纹理 ↔ 三角座 / 排针来回切换，选中态正确；
    - 保存对话框没有主按钮，只有“其他位置…”和无服务说明；Esc 能关闭；焦点在输入框里按 Ctrl+S 能打开保存对话框；
    - 项目管理显示“项目管理需要用一键启动打开。”，“新建项目”“打开其他文件…”可用；
    - 用“打开其他文件…”打开 `current-SOP.knitscape`：名称 `current-SOP`，回到三角座 / 排针页，12 秒后仍不显示未保存；
    - 改预览针数后显示未保存；没有 `showSaveFilePicker` 时“其他位置…”下载 `current-SOP.knitscape`，之后不再显示未保存；
    - 发现一处缺陷，见下面第 1 部分。
- **以执行方归档为准、架构师没有复核的**：Windows 上全量 56/56 与 build；新检查 13/13 的实跑（含真实开发服务器上的保存、409、改名、复制、删除）；浏览器第 1～7 步的实跑。
- **偏离与实施口径：接受。**
  - 答复 2 的复核方式：不重跑浏览器，原 `summary.json` 保留 `passed: false`，`reevaluation.json` 绑定原文件哈希；提交里的验证脚本是按新口径改过之后的版本（已说明）。
  - 浏览器第 6 步只截了两种对话框状态，没有按下保存；实际保存与覆盖由 §11.1 第 4 条在真实服务上检查。可以。
  - 409 之后再点“覆盖保存”成功时，原来等待中的“继续打开”不再执行（保存出错即取消原操作）。偏保守，可以。
  - 复制时名称超长截短原名、保留“副本”后缀（§13.6）。
  - Ctrl+S / Esc 监听改在捕获阶段，在对话框里也生效；Esc 在对话框里多派发一次 `showSettings: false`，没有影响。
  - 真正的静态托管下（例如直接打开 ui-preview），启动时和每次打开保存对话框、项目管理时，`/api/service` 的 404 会在控制台留一条资源加载错误。执行方的静态服务把未知路径回退到 `index.html`，所以归档里没有这一条。这是探测服务的正常结果，不算应用错误；以后的验收判据会写明。

**1. 须修的缺陷（云端已复现）**

- **路径**：有未保存改动 → 项目 → 打开其他文件… → 未保存提示点“保存” → 保存对话框 → 保存用时超过约 5 秒（例如在系统另存为窗口里停留超过 5 秒；有出图结果的大项目打包慢时，存进 Projects 也可能超过）→ 保存成功后继续“打开其他文件…”。
- **现象**：控制台出现 `File chooser dialog can only be shown with a user activation.`，文件选择窗口不出现；项目管理一直处于忙状态：“新建项目”“打开其他文件…”“完成”都不可用，Esc 也关不掉，只能刷新页面。保存本身已经成功，数据不丢。
- **对照**：另存为窗口 0.2 秒返回时，文件选择窗口正常出现，选中后正常打开。
- **原因**：`input.click()` 打开文件窗口需要页面仍有用户激活（Chrome 里点击后约 5 秒内有效）。`openOtherFile` 在等待文件窗口期间锁住了对话框（`busy` + `preventClose`），而文件窗口没出现时 `change` 和 `cancel` 都不会触发，`uploadFile()` 的 Promise 永远不结束。不支持 `cancel` 事件的浏览器里，取消选择也会这样卡住。

**2. FT-3-2a-1 修正（本次执行）**

1. `src/views/projectsDialog.js` 的 `openOtherFile`：
   - 页面支持 `navigator.userActivation` 且 `isActive === false` 时，不调用文件选择；项目管理保持打开、可用，并显示一行提示，用新键 `projects.openFileAgain`（中文“已保存。请再点一次“打开其他文件…”。”，四种语言）。没有 `navigator.userActivation` 的浏览器照常调用。这条处理是架构师补的，用户可以推翻。
   - 等待文件窗口期间不置忙、不锁对话框；从选中文件到载入结束才置忙。为此可以给 `uploadFile()` 加一个“选中文件时”的回调（`importers.js` 只加回调，现有行为不变）。
   - 点卡片打开项目的流程不变。
2. `src/views/saveProjectDialog.js`：没有本机服务且名称为空时，不显示“请输入项目名称。”（这时“其他位置…”可用，文件名用“未命名项目”）；有服务时不变。
3. 检查：在 `scripts/validate-project-session-ui.mjs` 里补充：
   - `userActivation.isActive` 为 `false` 时不打开文件选择、项目管理不处于忙状态、显示提示；为 `true` 时照常打开；
   - 等待文件窗口期间项目管理的按钮可用、对话框可以关闭；选中文件后到载入结束处于忙状态；
   - 没有服务、名称为空时没有错误行；有服务时仍有。
   - 不新增检查文件，全量仍为 56 项。
4. **改动范围**：只限 `src/views/projectsDialog.js`、`src/views/saveProjectDialog.js`、`src/actions/importers.js`（只加回调）、`src/i18n/translations.js`（只加 `projects.openFileAgain`）、`scripts/validate-project-session-ui.mjs` 与 `scripts/fixtures/project-session-ui/**`、本文件 §15、`docs/NEXT_TASK.md`（末尾一行）。需要改其他文件时按 §13 第 4 条停下。现有检查的期望值不改。
5. **验证**：全量 `npm run validate`（56 项）与 `npm run build` 通过。不重跑 §11.2；架构师在 ui-preview 上复核。
6. **停下点**：
   - 一个 `fix` 提交推送 `main`，包含：本文件 §15.4（本原文）与 §15.5（执行记录：新键四种语言的文字、改动的文件:行号、validate 与 build 结果、偏离之处）；`docs/NEXT_TASK.md` 末尾一行：“FT-3-2a-1：修正保存后继续打开其他文件时项目管理卡住，见 FT3_2A_TOPBAR_PROJECTS_TASK §15.4。”。只用逐个文件显式暂存，`PBR/` 与附件不进入提交。
   - 推送后用本提交构建，更新 `ui-preview`，记录发布后的提交号。
   - 停下等架构师复核，不开始 Y2-2。
7. 停止条件与中断沿用 §13。

**3. 留给后续步骤（不是缺陷）**

- Y2-2：项目保存范围改为只存已分配的纱线后，`getProjectData()` 的内容会变；“未保存”的基准与引用缓存字段（`projectSession.js` 的 `PROJECT_FIELDS`）要跟着核对，保证打开旧项目后不误报未保存。

**4. 结论**：FT-3-2a 的实现与验收接受。FT-3-2a-1 修正完成、架构师在 ui-preview 上复核后结案，下一步 Y2-2。

### 15.5 FT-3-2a-1 执行记录（Codex，2026-12-07 至 2026-12-08）

#### 新增 i18n 键

| 键 | zh-CN | zh-TW | en | vi |
|---|---|---|---|---|
| `projects.openFileAgain` | 已保存。请再点一次“打开其他文件…”。 | 已儲存。請再按一次「開啟其他檔案…」。 | Saved. Click “Open other file…” again. | Đã lưu. Hãy nhấp lại “Mở tệp khác…”. |

#### 接收与范围核验

- 接手时分支为 `main`，HEAD 为 `ae74426c41c2886593d62d87feaa7dbaf6df1eee`。已跟踪文件无改动，保留已有未跟踪目录 `PBR/`。
- 审查附件为 70 行，SHA-256 `63d1da6d7dab1748d09cf58b7d54eb3423e03ffe63ce8e8a34390d8a75ff29ff`，与用户转达值一致。原件移入 `C:/Users/liuchen/Documents/KnitScape/archives/ft3-blender-page-2026-12-05/FT-3-2a/` 后再次核对一致，不进入提交。
- 去掉“## 原文”标记行后，正文逐字追加为 §15.4，与原有最后一行之间留一个空行。追加前的 58,695 字节保持不变。前文 SHA-256 `87039e661fbcf3b0f279af6cefe84a4479c9f8a749989819f2181c3f18bff126`、原文段 SHA-256 `3c5ba8f7de30a248bf4e3f0de0efc8aae593c4bd76b318692e7f766c2bd30f8d` 已记录在外部 `FT-3-2a-1/preflight.json`。

#### 实现与检查位置

| 文件:行号 | 修改及保留的行为 |
|---|---|
| `src/views/projectsDialog.js:77`、`:114`、`:229` | 保存后继续打开文件时检查用户激活。若严格为 false，跳过文件选择，提示再次点击并保持项目管理可用。为 true 或缺少 API 时照常调用。等待选择期间不锁定，选中文件后同步置忙，载入结束复位。点卡片的 `openProject()` 流程没有改动。 |
| `src/actions/importers.js:148`、`:157` | 仅增加可选同步回调 `onFileSelected(file)`，在文件存在且开始 `loadProjectFile()` 前调用。原成功回调、导入提示、返回值、取消处理不改。 |
| `src/views/saveProjectDialog.js:120`、`:134`、`:143` | 无本机服务且名称为空时隐藏必填错误，同步取消无障碍错误标记和错误行引用，仍可用默认名称“未命名项目”下载。有服务时的空名校验与无服务时的非空非法名称校验保持不变。 |
| `src/i18n/translations.js:34`、`:448`、`:862`、`:1276` | 只新增上述一个键的四语文字。 |
| `scripts/validate-project-session-ui.mjs:34`、`:433` | 记录文件输入框的点击次数，模拟并恢复用户激活状态，检查忙状态、按钮与 Esc。 |
| 同文件 `:456` | 从未保存提示进入保存，真实打包并发出 PUT，在请求等待期间模拟激活失效。断言保存成功且不创建选择器、提示可见、管理可用。 |
| 同文件 `:488` | true 与缺少 API 两种情况都实际调用 `uploadFile()`。故意不发送 change/cancel，确认仍可关闭项目管理。 |
| 同文件 `:512` | 用 Promise 控制 File.text() 的完成时机。检查选中文件起同步锁定，实际载入完成后释放并更新会话。 |
| 同文件 `:548` | 无服务时空名称无错误且实际下载“未命名项目.knitscape”。有服务时空名与无服务时非法名称继续报错。 |
| `docs/FT3_2A_TOPBAR_PROJECTS_TASK.md:510`、`:571` | 追加 §15.4 审查原文及 §15.5 执行记录。 |
| `docs/NEXT_TASK.md:258` | 在文末追加 §15.4 指定的交接行。 |

原有 13 组检查的期望没有修改，新增 4 组后为 17 组。没有新增检查文件，`package.json` 不变，全量仍为 56 项。独立只读复核未发现剩余实质问题。

#### 本轮运行记录

全部新增启动器、样本、缓存、日志和构建位于外部 `C:/Users/liuchen/Documents/KnitScape/archives/ft3-blender-page-2026-12-05/FT-3-2a/FT-3-2a-1/`，不进入提交。

- 修改生产代码前，`red-01` 通过 13/17，退出码 1。原有 13 组通过，新增 4 组分别命中激活失效仍创建选择器、选择前提前置忙（两组）、无服务时空名错误行。保留完整失败记录，先写 `assessment.json` 再修复和启动下一次运行。
- 修正后，`green-01` 通过 17/17，退出码 0。原有 13 组和新增 4 组全部通过。独立复核后冻结 5 个非文档改动文件的 SHA-256。
- `build-01` 执行 `npm run build` 成功，退出码 0，产物在该目录的 `site/`。先记录构建判定，再启动全量运行。
- `full-01` 为全量验证第 1 次中断，不计结果。12 月 7 日 22:57:57（北京时间）日志最后写入于 `validate:fabric-form-locked-lattice`。12 月 8 日 08:36:16 系统已重新启动，原进程已结束，无退出码或汇总。保留原目录和日志，核对 5 个文件的 SHA-256 未变，先写入 `full-01/assessment.json`，再按 §13.5 换目录从头重跑。
- `full-02` 于 12 月 8 日 08:42:40 至 09:49:18（北京时间）完整执行 `npm run validate`，**56/56 通过，退出码 0**。运行顺序与 `package.json` 一致，项目会话检查 17/17 通过。5 个实现及检查文件与冻结清单逐一匹配。`full-02/run.log` 的 SHA-256 为 `76279df3fcb4be6b37b99f153c0df349d76d7eaf35f3aefa55ce6929b3b45810`，判定见 `full-02/assessment.json`。
- 按 §15.4 要求不重跑 §11.2，无新增浏览器运行或截图。由架构师在更新后的 ui-preview 上复核。
- 推送本次修正后，使用该提交重新构建。构建结果和发布后的两个分支提交号分别记录在同一归档的 `postcommit-build/run.json` 与 `publish-01/publication.json`。

**本次没有偏离任务书。** 无本机服务时，空名的无障碍属性与错误行同步调整。没有改机器领域、项目包、其他页面或既有检查的期望值。

### 15.6 架构师复核（2026-12-08）：FT-3-2a-1 通过，FT-3-2a 结案

- 依据 `main @ 4dc8031`（起点 `ae74426`）、`ui-preview @ 82de62e`。
- **架构师自己核对的**：
  - 范围：7 个文件，全部在 §15.4 第 2 部分第 4 条内；§15.4 与审查附件原文逐字一致，§15.4 之前内容未动。
  - 读码：`openFileAgain` 只在 `navigator.userActivation.isActive === false` 时置位，每次点击重新判断；等待文件窗口期间不置忙，`uploadFile()` 的 `onFileSelected` 回调在选中文件后才置忙，`finally` 复位；点卡片打开项目的流程未改。保存对话框在没有服务且名称为空时不显示必填错误，有服务时不变。新键四种语言齐全。
  - ui-preview 复核（云端 Chrome，`python3 -m http.server` 直接托管 `82de62e`，没有 `/api`，复用 §15.4 的脚本）：
    - 另存为窗口 6 秒返回：不打开文件选择，显示“已保存。请再点一次“打开其他文件…”。”，“新建项目”“打开其他文件…”“完成”都可用，Esc 能关闭；再点“打开其他文件…”直接弹出文件选择（不再问未保存），选中 `current-SOP.knitscape` 后正常打开、回到三角座 / 排针页、不显示未保存。控制台不再出现 `File chooser dialog can only be shown with a user activation.`。
    - 另存为窗口 0.2 秒返回：照常弹出文件选择；弹出后、选择之前，按钮与“完成”可用；选中后正常打开。
    - 没有服务、名称为空时，保存对话框不再显示“请输入项目名称。”，“其他位置…”下载 `current-SOP.knitscape` 正常。
    - 其余无服务行为与 §15.4 复核时相同。控制台只有 `/api/service` 与 `favicon.ico` 的 404（真实静态托管下的正常结果，见 §15.4）。
- **以执行方归档为准、架构师没有复核的**：Windows 上专项检查 17/17、全量 56/56（`full-01` 外部中断不计，`full-02` 通过）、两次 build 与 ui-preview 18 个文件逐个一致。
- 偏离：无。

**结论：FT-3-2a-1 通过，FT-3-2a 结案。** 用户 2026-12-07 调整顺序：下一步 FT-3-1d（纱线长度决定面料尺寸），之后 FT-3-2b、Y2-2。§15.4 结论中的“下一步 Y2-2”由此取代。
