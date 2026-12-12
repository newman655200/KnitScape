
# FT-3-2c 任务书：项目存成文件夹、直接保存、图片缩放与试用问题

- 起草：架构师（Claude），2026-12-09；依据 `main @ c9a84e1`。
- **用户决定**：
  - 2026-12-09 11:56 提出两项：
    1. 出过的图和 CLO 贴图跟着项目走，下次打开项目直接加载，不重新计算；图片能放大缩小；保存项目时建一个文件夹，里面有项目文件和算好的图片、PBR 贴图。
    2. 新建项目并保存过以后，再点“保存”应直接更新这个项目，现在每次点“保存”都弹出新建式的保存窗口。
  - 随后用户又定了：
    - 项目文件里仍带一份出图结果，文件夹里另放散装 PNG（“两边都放”）；
    - “另存为…”放在项目管理里；
    - Projects 里已有的单文件项目，下次保存时自动改成文件夹；
    - §5 的四项一起做。
- **说明**：项目文件本来就带着出图结果。FT-3-2b §6.2 第 4 条已核对：重新打开后直接显示，不重算、不过期。本任务不改这一点，只是另外把图写成散装文件，并加上缩放。
- **授权**：
  - 一个 `feat` 提交，改动限于 §7；只运行 §6.1 的检查与 `npm run build`；
  - 在本机完成 §6.2 的验证（**不需要出图**）；推送后用本提交构建并更新 ui-preview；
  - 停下等架构师审查与用户试用。执行约定见 `AGENTS.md` §9。
- **精简要求**：
  - 只写本文件要求的代码；复用现有的项目包读写、签名、`yarnAssetRegistry`、`iosDialog`、`glyph`、`request`、`window.alert`（现有错误提示方式）。
  - 只新增 §1.4 的一个模块（把页面里已有的代码移过去共用，不是新逻辑）；不新增检查脚本、verify 脚本或图标图案；不重构别处。
  - 一次性验证脚本放本机归档。
- **本步不做**：
  - “其他位置…”的保存仍是单个 `.knitscape` 文件，不建文件夹；
  - 不改无本机服务（ui-preview）时的保存方式；
  - 不改项目包格式、签名与出图服务的出图部分（Blender 查找按 §5.2 改）；
  - 不做毛羽、几何提速、Y2-2；
  - 不更新、不运行 `verify:project-management`（它会因文件夹布局过期，在 §10 记一笔）。

## 1. 项目存成文件夹（`tools/local-service/projects.mjs`）

### 1.1 布局

```
Projects/
  <名称>/
    <名称>.knitscape          项目文件（与现在相同，带出图结果）
    面料预览/                 只在项目有出图结果时
      technicalFace_preview.png
      technicalBack_preview.png
      metadata.json
    CLO贴图/                  只在项目有出图结果时
      technicalFace_baseColor.png … technicalBack_opacity.png（共 10 张）
      README.md
      metadata.json
  已删除/
  .local-settings.json        §5.2，列表忽略以点开头的条目（现状）
```

- `面料预览/` 和 `CLO贴图/` 的文件名、内容与页面导出的两个 zip 解开后完全相同，都由 §1.4 的同一个函数生成。
- 服务写文件夹时，`metadata.json` 里的 `projectChangedSinceBake` 用 `computeFabricBakeSignature` 判断，与 `inspect` 现有的过期判断相同。
- **只碰自己的文件**：服务只写、只删 `<名称>.knitscape` 和上面两个子文件夹里列出的文件名；用户自己放进这个文件夹的其他文件一律不动。

### 1.2 各操作

1. **列表**：
   - 每个合法名称的子文件夹，只要里面有 `<名称>.knitscape`（不区分大小写），就算一个项目；修改时间与大小取这个文件的。文件夹或项目文件是符号链接的不算（同现在对文件的要求）。
   - 根目录下的旧单文件 `<名称>.knitscape` 照旧列出。
   - 同名的文件夹与旧文件同时存在时，只列文件夹，旧文件计入 `ignoredCount`。
   - `已删除`、以点开头的条目照旧忽略。
2. **读取与缩略图**：读的是 `<名称>.knitscape`，缩略图的做法不变。
3. **保存（PUT）**：
   1. 先照旧校验包。
   2. 同名项目已存在而请求不带 `overwrite=1` 时，返回 409 `PROJECT_EXISTS`（现状）。
   3. 带了 `expectedModifiedAt` 时，与现有项目文件的修改时间（ISO 字符串）不同，就返回 409 `PROJECT_CHANGED`，`details.modifiedAt` 为现在的修改时间；项目已不存在也返回这个错误，`details.modifiedAt` 为 `null`。两种情况都不写任何文件。
   4. 临时文件照旧写在 Projects 根目录（以点开头）并校验，校验通过后才碰项目文件夹，所以非法包不会留下文件夹：
      - 已有文件夹项目：把临时文件改名覆盖 `<名称>/<名称>.knitscape`（现有覆盖做法）。
      - 新项目：建 `<名称>/`（不用 `recursive`；`EEXIST` 且是真文件夹时直接用它），再照现有做法用硬链接放入项目文件；硬链接 `EEXIST` 时按同名冲突返回 `PROJECT_EXISTS`。
   5. 原来是旧单文件的，项目文件写成功后，把旧文件移进 `已删除/`，做法同现有的删除。移动失败不影响这次保存，旧文件留在原处（列表按第 1 条只显示文件夹）。
   6. 写散装文件：
      - “有出图结果”指包里的 `fabricTextureBake` 带齐 12 张图（2 张预览 + 10 张贴图）；缺任何一张都按没有出图结果处理（UI 检查的合成样例就是这种）。
      - 有出图结果时，逐个写：现有文件与要写的内容逐字节相同就跳过（CLO 开着没变的贴图时不会报占用）；不同才先写临时文件再改名覆盖。
      - 没有出图结果时，删掉两个子文件夹里列出的文件；子文件夹空了就删掉。
      - 某个文件写入或删除失败（例如 Windows 上被 CLO 占用，`EBUSY` / `EPERM`）时，不回滚项目文件，继续处理其余文件。响应照旧 200，另加 `filesFailed: ["CLO贴图/technicalFace_height.png", …]`（相对路径）。
4. **重命名**：
   - 文件夹项目：先改文件夹名，再改里面的项目文件名；第二步失败就把文件夹名改回去。
   - 旧单文件项目：照旧只改文件名。
   - 只改大小写的重命名照旧支持。
5. **复制**：
   - 文件夹项目：新建 `<新名称>/`，复制项目文件（改成新名称）和两个子文件夹里列出的文件；用户的其他文件不复制。
   - 旧单文件项目照旧。
6. **删除**：
   - 文件夹项目：整个文件夹移进 `已删除/`，重名时加时间戳，规则同现在。
   - 旧单文件项目照旧。
7. **占用错误**：改名、移动时，系统报文件或文件夹被占用（`EBUSY` / `EPERM` / `EACCES`），返回 409 `PROJECT_FILE_BUSY`。

### 1.3 读写接口

- `saveProject(name, blob, { overwrite, expectedModifiedAt })`：多一个查询参数 `expectedModifiedAt`。
- `serviceErrorText` 加两个键：`PROJECT_CHANGED` 与 `PROJECT_FILE_BUSY`（§4）。

### 1.4 共用的导出内容（新增 `src/domain/fabricBakeExport.js`）

- 把 `fabricTextureWorkbench.js` 里的 `readme()`、`number()`（README 用到的那个），以及 `exportBake` 里组织文件清单与 `metadata` 的部分，**原样搬过去**，导出一个函数：

```js
export async function fabricBakeExportFiles(bake, getBytes, { preview, stale }) // → { files: { [name]: Uint8Array }, metadata }
```

- `getBytes(assetRef)` 返回 `Uint8Array`。
- `FACES` 与 `number` 也从这个模块导出，页面改为导入，不留两份。
- 页面导出 zip 和服务写文件夹都用这个函数。服务写的 `metadata.json` 与 `createFabricTextureZip` 的写法相同：`JSON.stringify(metadata, null, 2) + "\n"`。
- 模块只能是纯 JS，不 import `node:` 也不 import 页面代码，规则同 `fabricBakeInput.js`。
- README 的内容一个字都不改。

## 2. 保存与另存为

1. **新函数 `saveCurrentProject({ trigger, onSaved, onCancel })`**，放在 `src/views/saveProjectDialog.js`：
   - `projectExporting` 为 true 时直接返回。
   - **当前项目在 Projects 里**（`projectLocation === "projects"` 且有 `projectName`），并且 `GLOBAL_STATE.localService.available`：**不弹窗，直接保存**。
     - 与 `saveToProjects` 相同地取 `captureProjectSnapshot()`、检查 `projectGeneration`；生成包后调用 `saveProject(name, blob, { overwrite: true, expectedModifiedAt: projectFileModifiedAt })`。
     - 成功后调用 `completeProjectSession`，再调用 `onSaved`；顶栏的“未保存”标记消失。
     - 有 `filesFailed` 时，用 `window.alert` 显示 §4 的 `saveProject.filesFailed`。
     - 收到 409 `PROJECT_CHANGED` 时，打开现有的保存窗口（传入同样的 `trigger`、`onSaved`、`onCancel`），名称为当前名，现有的覆盖警告会显示对方的修改时间；项目已不存在时不显示警告，按新项目保存。
     - 其他错误用 `window.alert` 显示 `serviceErrorText`，然后调用 `onCancel`。
     - 保存期间沿用现有的 `projectExporting` 忙碌状态，防止重复点击。
   - **其他情况**（新建后从没保存过、从“其他位置”打开或保存的、没有本机服务）：打开现有的保存窗口，行为不变。
2. **调用方**：顶栏“保存”按钮和“未保存改动”对话框里的“保存”，都改为调用 `saveCurrentProject`。
3. **另存为**：
   - 项目管理窗口顶部，“打开其他文件…”旁边加一个“另存为…”（`id="projects-save-as"`，样式同“打开其他文件…”）。
   - 点击后关闭项目管理，打开现有的保存窗口，名称预填当前名。
   - 保存成功后，当前项目就是新名字的那个，规则同现在。
4. **保存窗口**：在 Projects 里保存时，同样把 `filesFailed` 用 `window.alert` 提示出来；其他行为不变。

## 3. 面料纹理页的缩放（`src/views/fabricTextureWorkbench.js`）

1. **状态**：`fabricTextureView.zoom` 取值为 `"fit"` 或数字（1 = 100%，即一个图片像素对应一个屏幕 CSS 像素），范围 0.1～8，初值 `"fit"`。
2. **工具栏**：
   - 原来的“适合窗口 / 原尺寸”分段，换成四个按钮“缩小、适合窗口、100%、放大”和当前百分比；“适合窗口”时也显示实际算出的百分比。“放大 / 缩小”每次乘或除以 1.25。
   - 面料预览和贴图两种显示都有这组按钮。
3. **鼠标操作**：
   - 在预览区滚动滚轮时，以鼠标位置为中心缩放，每格乘或除以 1.25；
   - 图片比预览区大时，按住左键拖动可以平移；
   - 双击在“适合窗口”和 100% 之间切换。
4. **贴图平铺**：100% 时一格就是该面贴图的像素大小，3 × 3 整体跟着缩放。
5. **不变的**：切换面、通道或显示方式时缩放不变；出图完成后照旧回到“面料预览 · 工艺正面”，并回到“适合窗口”。
6. **CSS**：可以改写 FT-3-2b 加的 4 条 `fabric-bake-*` 规则；本任务（缩放、§5 的失败卡片和路径输入）另外最多再加 6 条。

## 4. 文字（`src/i18n/translations.js`，四种语言，键集合一致）

| 键 | zh-CN |
|---|---|
| `projects.saveAs` | 另存为… |
| `saveProject.filesFailed` | 项目已保存，但这些图片文件没有更新（可能被其他程序占用，比如 CLO）：{files}。关闭占用的程序后再保存一次。 |
| `projectService.changed` | 这个项目在别处被修改过。 |
| `projectService.fileBusy` | 项目文件夹里有文件被其他程序占用（比如 CLO 正开着贴图），请关闭后再试。 |
| `fabricBake.zoomOut` / `zoomIn` / `zoomFit` / `zoomActual` | 缩小 / 放大 / 适合窗口 / 100% |
| `fabricBake.zoomLevel` | {percent}% |
| `fabricBake.setBlenderPath` | 设置路径… |
| `fabricBake.blenderPathPlaceholder` | 例如 D:\blender\blender-5.0.0-windows-x64\blender.exe |
| `fabricBake.blenderPathSave` / `blenderPathCancel` | 确定 / 取消 |
| `fabricBake.blenderPathInvalid` | 这个路径不是可用的 Blender 4.2 或更新版本：{reason} |
| `fabricBake.environmentFailed` | 读取失败（{code}） |
| `fabricBake.retry` | 重新读取 |
| `fabricBake.failedTitle` | 没有出图 |
| `fabricBake.hint.YARN_LENGTH_NOT_CONVERGED` | 各路纱长和组织不匹配（例如改了排针但没改纱长）。可以把尺寸依据改成“按横密纵密”，或在三角座页按新组织填各路纱长。 |
| `fabricBake.hint.YARN_LENGTH_TOO_SHORT` | 纱长太短，纱线放不下。可以加长工艺纱长，或改用“按横密纵密”并把横密、纵密调小。 |
| `fabricBake.hint.YARN_LENGTH_MISSING` | 在三角座页给每路主纱填工艺纱长，或改用“按横密纵密”。 |
| `fabricBake.hint.GEOMETRY_FAILED` | 纱线几何没有通过检查。可以把横密或纵密微调 1%～2% 后再出图。 |
| `fabricBake.hint.BLENDER_NOT_FOUND` | 在左侧“本机”里设置 Blender 路径。 |
| `fabricBake.sizeHelpButton` | 怎么填 |
| `fabricBake.sizeHelp1` | 没有布、也没有工艺单：用“按纱长”和默认的 22.6 / 44.5，不用改。 |
| `fabricBake.sizeHelp2` | 工艺单上有密度：尺寸依据选“按横密纵密”，横密、纵密照填（每英寸的数值除以 2.54），来源选“工艺卡推导”。只有幅宽时，横密 = 总针数 ÷ 坯布展开幅宽（cm），纵密填同类布的值。 |
| `fabricBake.sizeHelp3` | 有实物布：布平放、不拉伸，用照布镜数 1 cm 里的纵行数（横密）和横列数（纵密），来源选“实测”；要和真布同尺寸就选“按横密纵密”。 |
| `fabricBake.sizeHelp4` | 按纱长出不了图时：改用“按横密纵密”，填同类布的值。 |
| `fabricBake.structure` | 排针 / 三角 |
| `fabricBake.structureValue` | 排针 {arrangement}；{tracks} |
| `fabricBake.structureChanged` | 出图后已修改 |

## 5. 试用问题（用户都同意一起做）

1. **失败卡片**：
   - 出图失败（`startJob` 的开始请求失败，或 `pollJob` 得到任务 `failed`），而且没有在出图时，在预览区显示一张卡片：`ios-notice` 加一个修饰类，可多行换行。标题“没有出图”，下面是现有的错误文字，再下面是 `fabricBake.hint.<code>`（只有表里列出的错误码才有这一行）。导出、读取图片的错误不显示卡片，照旧只在状态行。
   - 有旧结果时，卡片叠在旧图上方；同时有过期提示时放在它下面，不重叠。状态行与技术详情照旧。
   - 改任何尺寸输入或重新出图时，清掉这次的错误，卡片消失。
2. **Blender 路径与读取**：
   - **服务端**（`blender.mjs`、`service.mjs`）：
     - `findBlender({ env, platform, configuredPath })`：选项里多一个 `configuredPath`，作为第一个候选（`source: "configured"`）。查找顺序改为：页面设置的路径 → `KNITSCAPE_BLENDER` → `PATH` → 常见安装目录。`probe` 不导出、不改。
     - 路径存在 Projects 目录下的 `.local-settings.json`，内容为 `{ "blenderPath": "…" }`；文件不存在或内容不对时当作没有设置；写入时 Projects 目录不存在就先建。这个文件 Projects 列表已经会忽略，也已在 `.gitignore`（`/Projects/`）与开发服务器的禁止访问范围内，不用改配置。
     - 服务每次调用 `findBlender`（环境查询与出图开始）都传入读到的 `configuredPath`，所以出图用的 Blender 与这个顺序一致。
     - `GET /api/fabric-bake/environment` 返回的内容多一个 `configuredPath`。
     - 新增 `PUT /api/fabric-bake/blender-path`，请求体为 JSON `{ path }`：
       - 调用 `findBlender({ configuredPath: path })`；`source` 为 `configured` 的候选通过，就保存，并返回这次的环境信息；
       - 不通过返回 400 `BLENDER_PATH_INVALID`，`details.reason` 为这个候选的 `reason`；
       - 空字符串表示清除设置。
   - **页面**：
     - 环境信息改为 `{ state: "loading" | "ok" | "error", … }`。
     - 失败时显示 `environmentFailed` 和“重新读取”按钮；每次进入面料纹理页，只要上次是失败的，就重新读取。去掉“只查一次、失败就不再查”的写法。
     - Blender 一行加“设置路径…”按钮：点开后显示一个输入框和“确定 / 取消”；路径无效时在输入框下方显示 `blenderPathInvalid`。
3. **横密、纵密怎么填**：“尺寸”分组标题右边加一个 `glyph("info")` 小按钮“怎么填”，点击展开或收起 `sizeHelp1～4` 四行说明，放在分组脚注的位置。
4. **技术详情显示排针与三角**：
   - 有结果、并且签名判定“不过期”（`stale === false`）时，加一行 `structure`：
     - 排针写成连续数字，如 `1214`；
     - 三角写成每行“针型号 + 各路代号”，如 `1 KKKKKKTT / 2 KKKKTTKK / …`，取自当前项目的 `needleArrangement` 与 `singleJerseyCamProgram.tracks`（`tracks[i]` 是针型号 i + 1 的各路）。
   - 过期（`stale === true`）时这一行写 `structureChanged`；判定中或判定失败时不显示这一行。
   - 不改出图结果的格式。

## 6. 验证

### 6.1 检查（各跑一次）

- **`scripts/validate-fabric-bake-service.mjs`**，只动三处：
  - **改写**“project CRUD, conflicts, invalid packages, case rename, copy and trash collisions”这个检查（它在出图检查之前运行，用的包没有出图结果），改成文件夹布局。要覆盖：
    - 新建与覆盖，文件在 `<名称>/<名称>.knitscape`，没有子文件夹；非法包不留下文件夹；
    - `PROJECT_EXISTS`、`PROJECT_CHANGED`（含项目已不存在；都不写文件）；
    - 旧单文件项目保存后变成文件夹，旧文件在 `已删除/`；
    - 文件夹与旧文件同名时只列一个；
    - 文件夹项目的改名（含只改大小写）、复制（不带用户文件）、删除；
    - 原有的非法包、隐藏文件、损坏包断言保留。
  - **新增一个检查**，放在“project freshness and 320x240 thumbnail …”之后，用已有的 `bakedBytes`：
    - 保存后两个子文件夹的文件清单正确，每张 PNG 的 SHA-256 等于包内对应资产的 `sha256`；
    - 放一个用户自己的文件，再用去掉出图结果的包覆盖保存：自己的文件被删掉、空子文件夹被删掉，用户的文件还在。
  - **新增一个检查**：`blender-path` 的设置、无效、清除。另建一个服务实例，注入一个记录 `configuredPath` 的 `findBlender` 替身（按传入路径返回通过或不通过的 `configured` 候选），断言环境查询与出图开始时传入的是保存的路径。不调用真 Blender，不测 `blender.mjs` 内部顺序。
  - 其余检查不改（保存 `Baked` 等现有断言照旧要通过）。
- **`scripts/validate-project-session-ui.mjs` 与 `scripts/fixtures/project-session-ui/`**：
  - 只改因“直接保存”或文件夹路径而不再成立的期望，包括其他检查里的这两类地方（例如“project cards …”里按 `Projects/<名称>.knitscape` 改修改时间的路径；“未保存改动”里点“保存”后等待保存窗口的几处）：
    - 第一次保存弹窗；
    - Projects 里的当前项目再保存时不弹窗，PUT 带 `overwrite=1` 与 `expectedModifiedAt`；
    - 文件被外部改过 → `PROJECT_CHANGED` → 弹窗并显示覆盖警告；
    - “未保存改动”里的“保存”在 Projects 项目上直接保存；
    - “另存为…”打开保存窗口；
    - 文件路径改为 `<名称>/<名称>.knitscape`。
  - 替身目录里的旧单文件样例不用改（旧布局照样能列出）。新增断言尽量少；其他断言不改。
- **运行**：
  - `npm run validate:fabric-bake-service`
  - `npm run validate:project-session-ui`
  - `npm run validate:yarn-library-service`（它加载 `service.mjs`）
  - `npm run validate:fabric-yarn-length-size`（它的替身加载 `service.mjs`）
  - `npm run validate:i18n`
  - `npm run build`
- 再用 `grep` 确认上面两个脚本以外，`scripts/` 下没有别的 `validate-*` 检查依赖 `Projects/<名称>.knitscape` 的根目录布局、`openSaveProjectDialog` 的旧调用方式，或 `fabricTextureView.zoom` 的旧取值。有的话停下回报。`verify:project-management` 不算在内，在 §10 记录它已过期。

### 6.2 本机浏览器验证（一次，开发服务器；不出图）

开发服务器不设 `KNITSCAPE_BLENDER`，Projects、TEMP 隔离到本轮归档（同 FT-3-2b 的做法）。按下面的顺序做。

1. **新建与保存**：
   - 新建项目，改几个参数，点“保存” → 弹窗；用名称“FT3-2c 测试”保存 → 生成 `Projects/FT3-2c 测试/FT3-2c 测试.knitscape`，没有子文件夹。
   - 再改一个参数，点“保存” → **不弹窗**，项目文件更新，“未保存”标记消失。
2. **带出图结果另存**：
   - 用“打开其他文件…”打开 FT-3-2b 归档里的 `browser-03/Projects/FT3-2b-SOP.knitscape`（SHA-256 `b9c42663ccd22db8ab43a8d7225e5d64b9f648dc95dfbd4b92000e8e8733d787`）；
   - 在项目管理里点“另存为…”，存成“FT3-2c SOP”；
   - 文件夹里有项目文件、`面料预览/` 3 个文件、`CLO贴图/` 12 个文件；用一次性脚本核对 12 张 PNG 的 SHA-256 等于包内的 `sha256`；
   - 页面导出一次 CLO zip：其中的 README 和 `metadata.json` 与 `CLO贴图/` 里的逐字节相同。
3. **重新打开**：浏览器按 F5，在项目管理里打开“FT3-2c SOP” → 面料纹理页立即显示面料预览，不显示过期，没有开始任何出图任务。
4. **缩放**：按钮、滚轮（以鼠标为中心）、拖动平移、双击切换；贴图平铺也能缩放；切换正反面时缩放不变。这时拍截图 1。
5. **技术详情与“怎么填”**：技术详情显示“排针 1234；1 … / 2 … / 3 … / 4 …”；“怎么填”能展开和收起。（要在第 9 条改项目之前做，改了以后这一行会变成“出图后已修改”。）
6. **外部修改**：用脚本把“FT3-2c SOP”的项目文件修改时间改掉，再点“保存” → 弹出保存窗口并显示覆盖警告；点“覆盖保存”。
7. **旧单文件**：把 `FT3-2b-SOP.knitscape` 复制成 Projects 根目录下的 `FT3-2c 旧文件.knitscape` → 列表里能看到 → 打开后点“保存” → 变成文件夹，旧文件在 `已删除/`。
8. **占用**（尽力）：在项目管理里把“FT3-2c SOP”复制为“FT3-2c 占用”；用 PowerShell 以不共享方式打开它的 `CLO贴图/technicalFace_height.png`（`[IO.File]::Open(路径, 'Open', 'Read', 'None')`，Node 打开的文件锁不住）；再用一次性脚本把去掉出图结果的同一项目 PUT 到“FT3-2c 占用”（`overwrite=1`） → 响应 200，`filesFailed` 含这张图，项目文件已更新。内容没变的文件按 §1.2 会跳过，所以用“去掉出图结果”触发删除。做不到就跳过，在 §10 说明。
9. **失败卡片**：在项目管理里重新打开“FT3-2c SOP”，清空一路主纱的工艺纱长（不保存），按纱长点“出图” → 预览区显示“没有出图”卡片和 `YARN_LENGTH_MISSING` 的提示。拍截图 2。
10. **Blender 路径**：
    - 启动后显示“未找到”（如果在 `PATH` 或常见安装目录里仍找到了别的 Blender，记录下来，跳过这一小项）；
    - 填错误路径 → 显示 `blenderPathInvalid`；
    - 填正确路径 → 显示版本与路径；
    - 重启开发服务器 → 设置仍在。拍截图 3（同时展开“怎么填”）。
11. **截图**（3 张，进仓库 `docs/archive/ft3-2c-project-folder-2026-12-09/`，每张不超过 500 KB，窗口 1600 × 1000）：
    - 1：放大到 300% 的面料预览，工具栏可见；
    - 2：失败卡片；
    - 3：Blender 路径输入与“怎么填”展开后的侧栏。

## 7. 改动范围

- 允许改：
  - `tools/local-service/projects.mjs`、`tools/local-service/service.mjs`、`tools/local-service/blender.mjs`
  - `src/domain/fabricBakeExport.js`（新增）
  - `src/views/fabricTextureWorkbench.js`、`src/views/saveProjectDialog.js`、`src/views/projectsDialog.js`、`src/views/unsavedChangesDialog.js`、`src/views/taskbar.js`
  - `src/actions/localServiceClient.js`
  - `src/state.js`：只改 `fabricTextureView.zoom` 的初值，如果需要的话
  - `src/i18n/translations.js`
  - `styles.css`（§3 第 6 条）
  - §6.1 所列的检查与替身
  - `docs/FT3_2B_FABRIC_PAGE_TASK.md`（只追加 §11.11）、`docs/FT3_2C_PROJECT_FOLDER_TASK.md`、`docs/NEXT_TASK.md`（末尾一行）
  - 截图
- 其他文件都不改。真需要改别处时停下回报。

## 8. 停止条件

1. HEAD 或附件哈希不符。
2. 现有检查要改 §6.1 所列以外的断言或期望值。
3. 需要改 §7 以外的文件，包括项目包格式、签名或出图服务的出图部分需要改才能做成。
4. §6.2 第 2 条哈希、README 或 `metadata.json` 不一致；第 3 条重新打开后显示过期或开始了出图。
5. 外部中断不算失败，从中断那一步重跑。其他问题按最接近本文件意图的方式处理，在 §10 列出“偏离任务书”。

## 9. 停下点

- 一个 `feat` 提交推送 `main`，包含：
  - FT-3-2b §11.11、本文件与 §10；
  - 截图；
  - `NEXT_TASK.md` 末尾一行：“FT-3-2c：项目存成文件夹、直接保存、图片缩放与试用问题，见 FT3_2C_PROJECT_FOLDER_TASK。”
- 逐个文件显式暂存。
- 推送后用本提交构建并更新 ui-preview，记录发布后的提交号。
- 停下等架构师审查和用户试用，不开始 Y2-2。
- 提交信息写：§6.1 各项结果、§6.2 每一项的结果、偏离之处。

## 10. 执行记录（Codex 填写；架构师审查意见原文追加在此）

### 10.1 执行结果（2026-12-09）

**实现与本机验收完成，按 §9 作一个 `feat` 提交。** 本提交推送 `main` 后，从该提交重新构建并更新 `ui-preview`；发布后的提交号和逐文件校验结果另记本轮外部 `publication.json` 及交付回报，不为回填发布号另加主线提交。随后停下等架构师审查与用户试用，不开始 Y2-2。

#### 起始核对与归档

- 当前分支 `main`，起始 HEAD `c9a84e174e5394e01b36f1e90be9cb5ffffd7b69`；已跟踪文件无改动。
- 按用户要求将附件从 `docs/FT-3-2c-task.md` 移到 `C:\Users\liuchen\Documents\KnitScape\archives\ft3-blender-page-2026-12-05\FT-3-2c\FT-3-2c-task.md`。移动前后 SHA-256 均为 `50c2df5a91c96c9ee0066e2bf1307f3717a680428ea8b1536070982dee205435`；移动后仓库只剩未跟踪的 `PBR/`。
- 原文一逐字追加为 FT-3-2b §11.11；原文二逐字写成本文件，执行记录另追加在后面。原始附件不入库。
- 完整证据根目录：`C:\Users\liuchen\Documents\KnitScape\archives\ft3-blender-page-2026-12-05\FT-3-2c\`。索引为 `execution-index.json`。测试启动器、TEMP、Projects、缓存、构建产物均放在外部归档。

#### 实现范围与复核

- Projects 项目保存为同名文件夹；旧单文件在保存后迁入文件夹并移到 `已删除/`。包中仍含出图结果，另写预览及 CLO 文件；逐字节相同则跳过，失败文件单独返回。用户其他文件保留。
- Projects 当前项目直接保存并带修改时间条件；冲突退回现有保存窗口。项目管理增加“另存为…”。外部文件与无本机服务保存方式保持原有行为。
- 共用导出模块来自原页面，README 与起始 HEAD 的原函数逐字节一致；页面 zip 与项目文件夹使用同一文件清单及 metadata 生成函数。
- 缩放、鼠标锚点、拖动、双击、3×3 平铺；失败卡片、Blender 路径及重试、尺寸帮助、排针/三角详情均已实现。四语言各新增相同的 30 个键；CSS 改写 4 条、增加 6 条。
- 规格及质量复核发现并修复：重命名避免覆盖用户同名文件；同帧滚轮使用实际渲染矩形保持锚点；预览尺寸从现有 `generator.preview` 元数据读取；保存窗口将 `PROJECT_FILE_BUSY` 显示为占用错误而非覆盖冲突。终审无未关闭发现。
- 修改限于 §7；未改项目包格式、签名、几何/物理结果、机器执行逻辑或服务的出图部分。未运行真实烘焙。

#### §6.1 检查结果与次数

| 命令 | 本轮次数 | 结果与证据 |
|---|---:|---|
| `npm run validate:fabric-bake-service` | 2 | 两次均 21/21、退出 0。第二次用于重命名用户文件保护修正，先写比较判定再启动。`backend-validation-01/`、`backend-validation-02/`。 |
| `npm run validate:project-session-ui` | 2 | 两次均 17/17、退出 0。第二次用于占用错误分支修正。`checks-01/project-session-ui/`、`checks-02/project-session-ui/`。 |
| `npm run validate:yarn-library-service` | 1 | 6/6、退出 0。`checks-01/yarn-library-service/`。 |
| `npm run validate:fabric-yarn-length-size` | 1 | 元数据 20/20、几何/尺寸/服务各检查通过，退出 0。`checks-01/fabric-yarn-length-size/`。 |
| `npm run validate:i18n` | 1 | 退出 0。`checks-01/i18n.log`、`i18n.json`。 |
| `npm run build -- --outDir <归档>/build-NN/site` | 2 | 两次均退出 0。`build-01/`、`build-02/`；第二次包含预览尺寸与保存错误修正。仅有既有 yarnLibrary 静态/动态导入分块提示。提交后的发布构建另记，不计入这两次。 |

`rg` 范围扫描未发现两个允许修改脚本以外的 `validate-*` 检查依赖旧布局、旧保存调用或旧缩放值。命中项只是 `invalidLengthProjects` 数组名及 yarn-library-service 设置隔离 Projects 根目录，详见 `other-validators-layout-scan.txt`。`verify:project-management` 已因文件夹布局过期，按任务书不修改、不运行。

#### §6.2 本机浏览器结果

Chrome，1600 × 1000，zh-CN；Vite 开发服务端口 5182。启动环境显式移除 `KNITSCAPE_BLENDER`；Projects 固定使用本轮 `browser-01/Projects`，各运行 TEMP/缓存独立。所有读取均等待相关计算结束、签名完成、图片解码及 DOM 稳定；第三次运行中遗漏一次收起帮助后的等待，按下表保留无效比较并修正。

| 项 | 实际结果与证据 |
|---|---|
| 1 新建与保存 | `FT3-2c 测试/FT3-2c 测试.knitscape` 创建成功，无图片子目录；再次修改后直接更新，未打开保存窗口，未保存标记消失。`browser-01`。 |
| 2 带结果另存 | 指定原包 SHA-256 为 `b9c42663ccd22db8ab43a8d7225e5d64b9f648dc95dfbd4b92000e8e8733d787`；`FT3-2c SOP` 的预览目录 3 文件、CLO 目录 12 文件；12 张 PNG 的 SHA-256 全部等于包内资产，页面导出 CLO zip 的 README 与 metadata 与目录文件逐字节相同。`browser-01`。 |
| 3 重新打开 | 刷新后从项目管理打开，预览解码完成，签名 current，无过期，无新出图请求。`browser-01`。 |
| 4 缩放 | 100% 对应预览原像素；按钮、滚轮锚点、同帧两次滚轮、拖动、双击、正反面保持比例均通过；贴图 100% 为 787px×3=2361px。普通滚轮锚点偏差小于 0.04px，同帧连续滚轮偏差小于 0.21px；拖动读数移动 80/60px。`browser-03`，截图 1。 |
| 5 详情/帮助 | 显示“排针 1234；1 KKKKKKTT / 2 KKKKTTKK / 3 KKTTKKKK / 4 TTKKKKKK”；帮助四行展开和收起均确认。`browser-04`。 |
| 6 外部修改 | 修改项目文件 mtime 后保存，出现覆盖窗口与修改时间警告；覆盖保存完成。`browser-04`。 |
| 7 旧单文件 | 列表可见，打开后保存生成文件夹，原单文件进入 `已删除/`。`browser-04`。 |
| 8 占用 | 通过项目管理复制并命名 `FT3-2c 占用`，PowerShell `FileShare.None` 独占 height PNG；去掉出图结果后 PUT 返回 200，`filesFailed` 含 `CLO贴图/technicalFace_height.png`，项目包已经更新。脚本最后误要求字段为 null，实际包省略该字段、读出 undefined，导致运行退出 1；后续只读核对确认包内无 `fabricTextureBake` 且锁住 PNG 保留，没有重复 PUT。`browser-04`、`browser-04-lock-result-review.json`。 |
| 9 失败卡片 | 通过第 1 路主纱行菜单“清除纱长”清空目标，未保存；出图请求返回 `YARN_LENGTH_MISSING`，没有创建任务。旧图上出现“没有出图”及对应建议，过期提示与卡片不重叠。`browser-06`，截图 2。 |
| 10 Blender 路径 | 初始“未找到”；错误路径提示无效；正确路径 `D:/blender/blender-5.0.0-windows-x64/blender.exe` 显示 5.0.0；重启开发服务后仍从 `.local-settings.json` 读到并使用该路径。`browser-06`，截图 3。只进行版本探测，无烘焙。 |
| 11 截图 | 三张均 1600×1000，执行方逐张看图；大小分别 174597、263524、282893 bytes，均小于 500KB。位于 `docs/archive/ft3-2c-project-folder-2026-12-09/`。 |

截图：[1：300% 预览](archive/ft3-2c-project-folder-2026-12-09/01-preview-300-percent.jpg)、[2：失败卡片](archive/ft3-2c-project-folder-2026-12-09/02-failure-card.jpg)、[3：路径与填写帮助](archive/ft3-2c-project-folder-2026-12-09/03-blender-path-and-help.jpg)。

#### 全部浏览器运行及偏离任务书

没有将六次浏览器启动写成“一次全部通过”，也没有覆盖失败日志。每次续跑前先比较、写下判定，再单独启动；完成项未为取得绿色运行而整轮重跑。

| 运行 | 本次范围与结果 |
|---|---|
| `browser-01` | 1–3 通过；4 首次读数误导入 `/src/state.js` 的另一份模块而失败，退出 1。 |
| `browser-02` | 从 4 续跑，改用页面实际导入的 canonical state；发现真实问题：100% 状态但图片显示宽 1px，原因是预览尺寸错误地从 asset 描述读取。修正为 `generator.preview`，保留本次退出 1。 |
| `browser-03` | 4 通过并生成截图 1；5 收起帮助后脚本立即读 DOM、未等待下一帧，观察无效，退出 1。 |
| `browser-04` | 从 5 续跑，5–7 通过；8 的 200/失败文件列表通过，最后因 null/undefined 错误期望退出 1；以保存包只读核对完成该项，不重复占用试验。 |
| `browser-05` | 从 9 续跑；脚本用空文本清空目标，既有输入校验恢复 23，未发出图请求，退出 1。改用已有行菜单“清除纱长”，不改范围外输入组件。 |
| `browser-06` | 从 9 续跑，9–10 通过，截图 2/3，退出 0。 |

- 偏离“各跑一次”：服务检查 2 次、UI 检查 2 次、提交前构建 2 次、浏览器 6 次启动/5 次续跑；原因和比较决定见各 `*-comparison-decision.md`、`followup-check-decision.md`。本轮共 7 次开发服务器启动（最后一次含持久化验证的重启）。
- 只有 1 次预期失败的出图开始请求（第 9 项缺纱长），创建任务 0、几何运行 0、烘焙 0；不存在重新计算已有图片。
- 为满足截图精确 300%，先完成真实按钮/滚轮验收，再仅为截图通过公开 `fabricTextureView.zoom=3` 设置；1.25 倍按钮不能从 100% 精确到 300%。没有新增百分比输入功能。
- 附件原文一末尾空行逐字保留，`git diff --check` 对该原文追加报一条末尾空行提示；没有为消除提示篡改原文。
- Git 直连读取远端两次遇连接重置；使用系统已启用的 `127.0.0.1:7890` 代理作为本次命令临时参数后读取成功，不改 Git 全局配置。远端核对 `main @ c9a84e1`、`ui-preview @ 1782129`。
- 未触发 §8 停止条件；原有 `PBR/` 未修改、未暂存。只提交 §7 允许文件与三张截图。发布结果以外部记录为准，完成 §9 后等待审查与试用。

### 10.2 架构师审查（2026-12-09）

- 依据 `main @ 8715f98`、`ui-preview @ 1302246`。**结论：FT-3-2c 通过。** 等用户试用、并在 CLO 里试过 `CLO贴图/` 后，FT-3-2b 与 FT-3-2c 一起结案。
- **架构师自己核对的**：
  - 范围：`git diff c9a84e1 8715f98` 共 20 个文件，都在 §7 内；新模块只有 `src/domain/fabricBakeExport.js`，不 import 任何东西。
  - 原文：用 §11.11 追加段与本文件 §10 之前的部分，拼回附件，SHA-256 为 `50c2df5a…`，与发出的一致。
  - `fabricBakeExport.js`：`readme()` 与 `c9a84e1` 页面里的原函数逐字节相同；文件清单与 `metadata` 的写法是原样搬移。
  - `projects.mjs`：
    - 临时包在根目录校验通过后才建文件夹；新项目“建文件夹 + 硬链接”；
    - `PROJECT_CHANGED` 在写任何文件之前判断，项目不存在时 `modifiedAt` 为 `null`；
    - “有出图结果”按 12 张图齐全判断；内容相同就跳过写；失败进 `filesFailed`，不回滚；
    - 旧单文件保存后进 `已删除/`；文件夹改名先改文件夹、再改项目文件，失败时改回；复制不带用户文件；
    - 改名时文件夹里已有用户的同名 `.knitscape`，返回 `PROJECT_EXISTS`，不覆盖（执行方自查补的，认可）。
  - `saveCurrentProject`：只有 Projects 里的项目、且有本机服务时才直接保存，带 `overwrite=1` 与 `expectedModifiedAt`；收到 `PROJECT_CHANGED` 时打开保存窗口，其他错误走 `alert` 再 `onCancel`。保存窗口改为只有 `PROJECT_EXISTS` 才当作同名冲突，`PROJECT_FILE_BUSY` 不再误显示成覆盖警告。
  - 服务：`findBlender({ configuredPath })` 把设置的路径放在第一位；环境查询和出图开始都传读到的路径；`PUT /api/fabric-bake/blender-path` 只看 `configured` 候选；空字符串表示清除。
  - 页面：
    - 技术详情“排针 / 三角”只在签名判定完成后显示，过期时显示“出图后已修改”；
    - 失败卡片只由开始请求失败或任务 `failed` 触发，改尺寸输入或重新出图时清除；
    - 环境读取失败后会显示，再进入页面会重读；
    - CSS 改写 4 条、新增 6 条，在额度内。
  - 检查脚本：两个脚本的改动只涉及直接保存与文件夹路径；“未保存改动”里“保存窗口取消”那一段删掉了，因为 Projects 项目上已经不会弹窗，认可。
  - 截图 1～3 都看过：300% 时工具栏正常；失败卡片在过期提示下面，没有重叠；“怎么填”四行与路径输入显示正常。
  - ui-preview 静态复核（云端，对未知路径回 404 的静态服务）：
    - 包里有“另存为…”“设置路径…”“没有出图”；
    - 面料纹理页显示“需要用一键启动打开”，“设置路径…”与四个缩放按钮都不可用；
    - “怎么填”展开后是四行，内容与 §4 一致，可以收起；
    - 项目管理里有“另存为…”；控制台只有 `/api/service` 的 404。
- **以执行方为准**：
  - 云端这次装不了依赖，§6.1 只复跑了 `validate:i18n`（通过）。
  - 四项服务 / UI 检查与构建，以及 §6.2 全部本机项（哈希、占用、重启后路径保留），都以执行方为准。
  - ui-preview 与 `8715f98` 的构建逐字节相同，也以执行方为准。
- **偏离**：检查各跑 2 次、浏览器启动 6 次，都是修了实现或修了验收脚本之后的续跑。每次续跑前都写了比较判定，没有整轮重跑，认可。300% 截图用 `zoom = 3` 设置，认可。
- **只记录，不要求改**：
  1. 路径无效时的原因直接显示服务返回的英文（如 `ENOENT`、`Unsupported version …`）。这是任务书 §5.2 自己的写法，下次碰到这一块时再改成中文。
  2. 改名或复制的目标名与 Projects 里一个“不是项目”的普通文件夹同名时：Windows 上改名会报“文件被占用”，复制会报“已存在”但不带修改时间。情况少见，不改。
  3. 图片没超出预览区时，鼠标仍显示为“抓手”。
  4. `verify:project-management` 已因文件夹布局过期（§10 已记）。

