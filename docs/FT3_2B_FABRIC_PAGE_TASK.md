
# FT-3-2b 任务书：面料纹理页改为本机 Blender 出图

- 起草：架构师（Claude），2026-12-08；依据 `main @ 7718962`；设计稿 FT-3 §1、FT-3-0 审查 §8.4 第 2、3、6、7 条，FT-3-1c 的服务接口，FT-3-1d / 1e 的按纱长定尺寸。
- 用户 2026-12-08 14:55：**精简代码，不重复造轮子，不做无谓的新增和测试。** 本任务照此写：服务、签名、项目格式、项目存取都已做好，本步只写页面和调用它们的几行。
- 授权：一个 `feat` 提交，改动限于 §7；只运行 §6.1 的检查与 `npm run build`；在本机（有 Blender 的那台电脑）完成 §6.2 的浏览器验证；推送 `main` 后用本提交构建并更新 ui-preview；停下等架构师审查和用户试用。执行约定见 `AGENTS.md` §9。
- **精简要求**：
  - 复用现有的服务接口、`computeFabricBakeSignature`、`prepareFabricBakeParameters`、`createProjectPackage`、`yarnAssetRegistry`、`createFabricTextureZip`、`localServiceClient.js` 的 `request`、`iosControls.js` 的控件和 `styles.css` 现有的 `ios-` 类。
  - 不新增模块、检查脚本、verify 脚本、服务接口和图标图案。不重构别处，不改格式。
  - 浏览器验证用的一次性脚本放本机归档，不进仓库。不跑全量 `npm run validate`。
- 本步**不做**：
  - 删除 `src/fabricTexture/` 下的 JS 贴图链和 T1 代码，留给 C3（待用户确认）。
  - 改服务、项目格式、签名、项目管理或纱线库页。
  - 页面内预检组织或纱长（交给服务的同步报错）。
  - 后台出图的全局提示。
  - 正反面不同的预览画面。
- 不另出效果图：沿用本页现有的 iOS 布局与组件（侧栏 + 详情区 + 预览区 + 统计 + 导出 + 状态行 + 技术详情）。用户在 ui-preview 和本机上看过之后再调。

## 1. 页面（重写 `src/views/fabricTextureWorkbench.js`）

整页换成出图页。旧内容（T1 计算输入、单根纱线、JS 毛羽、导出重复、使用范围与局限、`:534` 的旧文字）全部不再出现。文件里不再 import `src/fabricTexture/` 下除 `textureExport.js` 以外的任何模块，也不再创建 Worker。根元素保留 `id="fabric-texture-workbench"`、`class="ios-workbench"`、`data-ui="ios"`。所有文字走 i18n（§4）。

### 1.1 侧栏

1. **标题**：沿用“面料纹理”与“实验”标签，副标题见 §4。
2. **“尺寸”分组**（类别“需重算”，标签“改了要重新出图”）：
   - **尺寸依据**：分段“按纱长”（`yarnLength`，默认）/“按横密路密”（`density`）。
   - **横密**（纵行/cm）、**路密**（路/cm）：数字输入，必填，范围 0～200（不含 0）。
   - **来源**：下拉“实测 / 工艺卡推导 / 估计”（`measured` / `processCard` / `estimate`），默认工艺卡推导。
   - **贴图精度**：分段 400 / 200 像素/mm，默认 400。
   - 分组脚注按尺寸依据显示 §4 的两句之一。
   - **初值**：项目有出图结果时取它的 `cell.wpc / cpc / source`、`cell.sizing`（没有这个键就是 `density`）和 `pxPerMm`；没有时横密、路密为空，其余用默认值。只在打开项目、新建项目（`projectGeneration` 变化）时重新取初值。这些输入只存在页面里，不进项目状态。
3. **“本机”分组**：
   - 一行“Blender”：有本机服务时，页面第一次显示时 `GET /api/fabric-bake/environment` 一次，显示版本与路径，或者显示“未找到”。
   - 没有本机服务（`GLOBAL_STATE.localService.available === false`）时，这一行显示“需要用一键启动打开”。
4. **缺物性提示**：用 `prepareFabricBakeParameters({ project: GLOBAL_STATE, size: { wpc: 1, cpc: 1, source: "estimate" } }).problems` 判断。非空时在按钮上方列出“纱线名（缺：线密度 / 纤维密度 / 不在纱线库）”，并禁用出图。
5. **主按钮**：
   - 文字为“出图”。下面的说明写“约 7～9 分钟”。
   - 出图进行中，按钮换成“停止出图”（停止恢复类）。
   - 以下情况禁用按钮：没有本机服务；横密或路密无效；有缺物性。

### 1.2 详情区

1. **工具栏**（只换显示）：
   - 分段 **面料预览 / 贴图**；分段 **工艺正面 / 工艺反面**（两种显示共用）。
   - “贴图”时多一个下拉选通道：颜色、法线、高度、粗糙度、AO、不透明度（`baseColor`、`normal`、`height`、`roughness`、`ambientOcclusion`、`opacity`）。
   - “面料预览”时多一个分段：**适合窗口 / 原尺寸**。
   - 显示状态用现有的 `GLOBAL_STATE.fabricTextureView`，值改为 `{ display: "preview", face: "technicalFace", map: "baseColor", zoom: "fit" }`。每次出图完成后，把 `display` 设回 `preview`、`face` 设回 `technicalFace`。
2. **预览区**（`ios-well`）：
   - **面料预览**：`<img>` 显示该面预览图，图片地址由 `yarnAssetRegistry.getObjectUrl(assetRef)` 得到。“适合窗口”时完整显示；“原尺寸”时按图片像素显示，预览区可滚动。
   - **贴图**：所选通道 PNG 的 3 × 3 平铺，用 CSS `background-image` 重复，保持宽高比，整块可见。不做页面着色，不读像素。（架构师定，可推翻：设计稿原写“着色后平铺”，但着色要用 C3 将删除的 JS 贴图链；看真实效果用“面料预览”。）
   - 没有结果时显示空状态（§4）。出图进行中，预览区内显示进度卡（§2.3）；如果已有旧结果，旧图照常显示，进度卡叠在上面。
3. **过期提示**：结果过期（§3）时，在预览区内显示 `ios-notice` 提示（§4）。旧图不变淡，照常查看和导出。
4. **统计**（`ios-stats`）：
   - 横密、路密：按纱长时显示推出值 `cell.derived`，按横密路密时显示 `cell.wpc / cpc`，保留 2 位小数。
   - 单元 W × H：取 `geometrySummary.W / H`，单位 mm，保留 3 位小数。
   - 按纱长时多一项“输入对照”：写输入值和偏差，偏差取 `geometrySummary.sizing.deviation`，按百分比显示，带正负号，保留 1 位小数。
5. **导出**（生成文件类，§5）：“导出 CLO 贴图包”“导出面料预览图”。没有结果或出图进行中时禁用；结果过期时可以导出。
6. **状态行与技术详情**：
   - 状态行显示当前状态或错误（§2.4）。
   - “技术详情”展开后列出：生成时间；Blender 版本、设备，以及是否回退到 CPU；每面像素尺寸与 px/mm；每面高度范围与 Displacement Amount；几何的 ρseg、ρown、最大段应变；按纱长时的几何运行次数、主纱残差范围、`excludes` 原文。
   - 出图失败时，技术详情里另加一段错误码和 `details`（`JSON.stringify` 后放在 `<pre>`）。

## 2. 出图流程

### 2.1 调用（只在 `localServiceClient.js` 里加函数，都用现有的 `request`）

`fabricBakeEnvironment()`、`startFabricBake(blob, query)`（`POST /api/fabric-bake/jobs?…`）、`fabricBakeJob(id)`、`cancelFabricBake(id)`（`DELETE`）、`fabricBakeAsset(url)`（`blob: true`）。

### 2.2 开始

1. 用 `createProjectPackage({ ...getProjectData(), fabricTextureBake: null })` 生成要上传的包。
2. 查询参数为 `wpc`、`cpc`、`source`、`pxPerMm`，`sizing` 照传（包括 `density`）。
3. 同一时间页面只有一个任务。任务状态放在模块级变量里，不跟着页面销毁：离开面料纹理页去别的页时，任务继续，轮询也继续。
4. `projectGeneration` 变化（打开或新建项目）时，对进行中的任务调用 `cancelFabricBake`，然后丢掉这个任务。

### 2.3 进度

每 1 秒 `GET` 一次任务。进度卡显示“正在出图 · 已用 x 秒”和五步：

- 几何。带 `geometryRun` 时写“第 i / 6 次”。
- 贴图。写“已完成 k / 2 面”，k 取 `facesDone`。
- 正面预览。
- 反面预览。
- 打包。

步骤状态按 `stages[].state` 显示。点“停止出图”时 `DELETE` 任务，回到空闲；原有结果不变。

### 2.4 完成与失败

- **`done`**：
  1. 逐个取回 `result.fabricTextureBake.assets` 里的 16 个文件（`fabricBakeAsset(asset.url)`），用 `yarnAssetRegistry.register(blob)` 登记。
  2. 生成新的 `fabricTextureBake`：与服务返回的相同，只把每个资产的 `url` 去掉，换成 `assetRef`；`sha256`、`byteLength`、`mimeType` 保留。
  3. `dispatch({ fabricTextureBake })`，然后对旧结果的 `assetRef` 逐个 `yarnAssetRegistry.release`。
  4. 状态行写完成和用时。
  - 取回中途失败时不 dispatch，释放已登记的引用，显示错误。
- **`failed`**：状态行显示 §4 里该错误码对应的文字，没有对应文字的用通用文字加错误码；`details` 放进技术详情。
- **开始请求本身失败**（例如 `YARN_LENGTH_MISSING`、`BLENDER_NOT_FOUND`、`BAKE_BUSY`）：同上处理。

## 3. 过期

- 判断方法：用 `computeFabricBakeSignature({ project: getProjectData(), registry: yarnAssetRegistry, size, pxPerMm })` 算出签名，与 `fabricTextureBake.signature` 比较。
  - `size` 为 `{ wpc, cpc, sizing }`，`pxPerMm` 取页面当前输入。横密或路密无效时，这两项改用结果里的 `cell` 与 `pxPerMm`。
  - 算法与 `tools/local-service/projects.mjs` 的过期判断相同（那里用 `size: bake.cell`）。
- 计算时机：只在页面显示时，并且 `singleJerseyCamProgram`、`needleArrangement`、`yarnLibrary`、`fabricTextureBake` 或页面尺寸输入变化后才重算。用序号丢弃过时的计算结果。算出结果之前不显示过期提示；计算出错（例如非安全上下文没有 `crypto.subtle`）时也不显示，只在技术详情里写“无法判断是否过期”（这句也走 i18n）。
- 刚出完图、项目没改时，必须判为不过期（§6.2 第 1 条核对）。

## 4. 文字（`src/i18n/translations.js`，四种语言，键名前缀 `fabricBake.`）

zh-CN 如下，其余三种语言（zh-TW、en、vi）由执行方翻译，键集合完全相同。`{}` 是占位符。

| 用途 | zh-CN |
|---|---|
| 副标题 | 用本机 Blender 按当前项目的组织和纱线，出两面贴图和面料预览。 |
| 尺寸分组 / 标签 | 尺寸 / 改了要重新出图 |
| 尺寸依据 / 两项 | 尺寸依据 / 按纱长 / 按横密路密 |
| 横密 / 路密 / 单位 | 横密 / 路密 / 纵行/cm / 路/cm |
| 来源 / 三项 | 来源 / 实测 / 工艺卡推导 / 估计 |
| 贴图精度 / 单位 | 贴图精度 / 像素/mm |
| 脚注（按纱长） | 横密和路密只定比例和起点，尺寸由主纱工艺纱长推出；出图后显示推出值和与输入的偏差。不含氨纶回缩。 |
| 脚注（按横密路密） | 单元尺寸直接由横密和路密算出。 |
| 本机分组 / Blender / 未找到 / 无服务 | 本机 / Blender / 未找到 Blender 4.2 或更新版本 / 需要用一键启动打开 |
| 缺物性 | 以下纱线缺少物性，补齐后才能出图： |
| 缺项三种 | 线密度 / 纤维密度 / 不在纱线库 |
| 按钮 / 说明 / 停止 | 出图 / 约 7～9 分钟 / 停止出图 |
| 两组切换 | 面料预览 / 贴图 / 工艺正面 / 工艺反面 |
| 通道下拉 / 六项 | 贴图通道 / 颜色 / 法线 / 高度 / 粗糙度 / AO / 不透明度 |
| 缩放 | 适合窗口 / 原尺寸 |
| 空状态 | 还没有出图结果 / 在左侧填好尺寸，点“出图”。一次约 7～9 分钟，期间可以去别的页面。 |
| 进度 | 正在出图 / 已用 {seconds} 秒 / 几何 / 第 {index} / {max} 次 / 贴图 / 已完成 {count} / 2 面 / 正面预览 / 反面预览 / 打包 |
| 过期 | 项目或尺寸已修改，下方是修改前的出图结果；导出的文件会注明。 |
| 统计 | 横密 / 路密 / 单元 W × H / 输入对照 / 输入 {wpc} / {cpc}，偏差 {dw} / {dc} |
| 导出 | 导出 CLO 贴图包 / 导出面料预览图 |
| 状态 | 出图完成，用时 {seconds} 秒。 / 已停止出图。 / 出图时间 {time} |
| 技术详情 | 技术详情 |
| `BLENDER_NOT_FOUND` | 没有找到 Blender 4.2 或更新版本。安装后重新用一键启动打开。 |
| `YARN_PROPERTIES_MISSING` | 有纱线缺少物性，请在纱线库补齐。 |
| `YARN_LENGTH_MISSING` | 按纱长出图需要每路主纱的工艺纱长，缺：{feeds}。（`{feeds}` 写成“第 n 路”，n = feed + 1，用顿号连接） |
| `UNSUPPORTED_STRUCTURE` | 当前组织暂不支持出图。 |
| `YARN_LENGTH_TOO_SHORT` | 纱长太短，纱线放不下，没有出图。 |
| `YARN_LENGTH_NOT_CONVERGED` | 按纱长推不出稳定的尺寸，没有出图。 |
| `GEOMETRY_FAILED` | 纱线几何没有通过检查，没有出图。 |
| `BAKE_IMAGE_TOO_LARGE` | 贴图会超过 400 万像素，请改用 200 像素/mm。 |
| `BAKE_BUSY` | 本机正在出图（可能来自另一个窗口），请稍后再试。 |
| 其他错误码 | 出图失败（{code}）。详情见技术详情。 |

`workspace.fabricTexture` 等现有键不改。

## 5. 导出（用现有 `createFabricTextureZip(files, metadata, metadataFilename)`，下载用现有 `download`）

- **元数据**：两个 zip 都附 `metadata.json`。内容是 `fabricTextureBake` 去掉各资产的 `assetRef` 后的对象，再加一个键 `projectChangedSinceBake`（布尔值，即当前是否过期）。
- **CLO 贴图包** `<项目名或 fabric>-clo-textures.zip`：
  - `technicalFace_` 与 `technicalBack_` 各 5 张：`baseColor`、`normal`、`height`、`roughness`、`opacity`，扩展名 `.png`，共 10 张。
  - 另有 `README.md`，按下面的模板生成。
- **面料预览图** `<项目名或 fabric>-fabric-preview.zip`：`technicalFace_preview.png`、`technicalBack_preview.png`。
- **`README.md` 模板**（中文，不走 i18n；`{}` 由结果填入，数值保留 3 位小数）：

```
# CLO 两面贴图导入说明

每张图代表一个 {W} × {H} mm 的重复单元（横向 W，纵向 H），{pxPerMm} px/mm，{width} × {height} px。导入时把一次纹理重复的宽、高设为这两个毫米数；正反面所有通道使用相同的尺寸、位置与方向。
{尺寸说明}
{过期说明}

在 CLO 面料属性的材质设置里，Front 用 technicalFace；Back 先关闭 Use Same Material as Front，再用 technicalBack。

| CLO 材质属性 | Front | Back |
| --- | --- | --- |
| Base Color Map | technicalFace_baseColor.png | technicalBack_baseColor.png |
| Normal Map（OpenGL，+Y） | technicalFace_normal.png | technicalBack_normal.png |
| Displacement Map | technicalFace_height.png | technicalBack_height.png |
| Roughness Map（不反转） | technicalFace_roughness.png | technicalBack_roughness.png |
| Opacity Map（RGB 模式，不选 Alpha） | technicalFace_opacity.png | technicalBack_opacity.png |

Height 是 16 位灰度图，本面最低可见纱面为 0，最高为 65535，空隙为 0。Displacement 的 Amount 填下表的值，单位 mm；它是渲染起伏范围，不是实测厚度。

| 面 | 最低高度 mm | 最高高度 mm | Amount mm |
| --- | --- | --- | --- |
| Front | {lo} | {hi} | {amount} |
| Back | {lo} | {hi} | {amount} |
```

- `{尺寸说明}`：
  - 按纱长时写“尺寸由主纱工艺纱长推出（横密 {wpc} 纵行/cm，路密 {cpc} 路/cm），不含氨纶回缩。”
  - 按横密路密时写“尺寸由输入的横密 {wpc}、路密 {cpc} 算出（来源：{来源}）。”
- `{过期说明}`：过期时写“注意：出图后项目已修改，这组贴图是修改前的结果。”，不过期时为空行。

## 6. 验证

### 6.1 检查（各跑一次）

- **旧页面断言迁移**（只删，不新增断言）：
  - `scripts/validate-fabric-texture.mjs`：删去第 233～256 行的 (k) 整块（读取工作台源码、Worker 入口与重复算法检查）。末行文字里的“(k), ”去掉。
  - `scripts/validate-yarn-simulation-worker.mjs`：
    - 删去 `Promise.all` 里的 `"/src/views/fabricTextureWorkbench.js"` 和对应的解构名 `workbench`。
    - 删去 (e) 整段（第 289～295 行）。
    - 末行的“(a)–(e)”改为“(a)–(d)”。
- **运行**：
  - `npm run validate:fabric-texture`
  - `npm run validate:yarn-simulation-worker`
  - `npm run validate:i18n`
  - `npm run validate:project-session-ui`
  - `npm run build`
- 再用 `grep` 确认 `scripts/` 下没有别的检查引用 `fabricTextureWorkbench`、`fabricTextureView` 或旧页面的 `ft-` 元素 ID。有的话停下回报（§8 第 2 条）。

### 6.2 本机浏览器验证（一次，一键启动的开发服务器 + Blender）

用 FT-3-1d 第 3 步留存的 SOP 包（2.3 mm/针）。用一次性脚本或手动操作都可以，每一项写明结果。

1. **出图**：
   - 操作：打开项目，进入面料纹理页，选按纱长，填横密 22.6、路密 44.5、来源工艺卡推导、400 像素/mm，点“出图”。
   - 判据：
     - 进度卡显示几何“第 i / 6 次”和贴图“k / 2 面”，并且变化过。
     - 完成后停在“面料预览 · 工艺正面”。
     - 推出的横密 / 路密显示为 20.33 / 40.04。
     - 不显示过期提示。
     - 顶栏标“未保存”。
   - 记录：总用时。
2. **切换**：四种组合（面料预览 / 贴图 × 正面 / 反面）、6 个通道、适合窗口 / 原尺寸都能正确显示。
3. **过期**：
   - 在三角座 / 排针页把第 1 路主纱纱长改成别的值，回到面料纹理页，应显示过期提示。
   - 把纱长改回原值，提示应消失。
4. **保存往返**：
   - 保存到 Projects，然后在项目管理里重新打开这个项目。
   - 判据：
     - 不显示过期提示；两面预览都能显示；项目卡片的缩略图是面料预览。
     - 用一次性 node 脚本解开保存的包：16 个 `fabricTexture/` 条目的 SHA-256 都等于 `project.json` 里对应资产的 `sha256`。
5. **导出**：
   - 两个 zip 的文件清单与 §5 相同。
   - `README.md` 里的数值与技术详情一致。
   - 在过期状态下再导出一次 CLO 包：README 有过期说明，`metadata.json` 里 `projectChangedSinceBake` 为 `true`。
6. **停止**：
   - 再点“出图”，在几何第 1 次进行中点“停止出图”。
   - 判据：页面回到空闲，原有结果还在；`GET` 该任务为 `cancelled`。
7. **同步错误**：
   - 把一路主纱的工艺纱长清空后点“出图”。
   - 判据：状态行显示 `YARN_LENGTH_MISSING` 对应的文字，路号正确；原有结果不变。
8. **离开页面**：出图进行中切到三角座 / 排针页，等任务完成后再回到面料纹理页，结果已经更新。这一项可以与第 1 项合并做。
9. **无本机服务**：
   - 把构建产物用一个对未知路径回 404 的静态服务托管，用“打开其他文件…”打开第 4 项保存的包。
   - 判据：
     - 两面预览和贴图正常显示。
     - Blender 行显示“需要用一键启动打开”，出图按钮禁用。
     - 两个导出都能下载。
     - 控制台除了 `/api/service` 的 404 以外没有错误。
10. **截图**：
    - 4 张，进仓库 `docs/archive/ft3-2b-fabric-page-2026-12-08/`，每张不超过 500 KB，窗口 1600 × 1000：
      - 出图完成（面料预览 · 正面）
      - 贴图 · 反面 · 高度
      - 过期提示
      - 进度卡（几何进行中）
    - 其余记录放本机归档。

## 7. 改动范围

- 允许改：
  - `src/views/fabricTextureWorkbench.js`（重写）
  - `src/actions/localServiceClient.js`（只加 §2.1 的函数）
  - `src/state.js`（只改 `fabricTextureView` 的初值）
  - `src/i18n/translations.js`（只加 `fabricBake.*` 键）
  - `styles.css`：只在“iOS UI v1”段末尾加不超过 4 条规则，用于原尺寸滚动和平铺块。
  - §6.1 所列的两个检查
  - `docs/FT3_1E_CROSSING_NUDGE_TASK.md`（只追加 §9.9）
  - `docs/FT3_2B_FABRIC_PAGE_TASK.md`
  - `docs/NEXT_TASK.md`（末尾一行）
  - `docs/archive/ft3-2b-fabric-page-2026-12-08/`（4 张截图）
- 其他文件都不改。真需要改别处时停下回报。

## 8. 停止条件

1. HEAD 或附件哈希不符。
2. 现有检查需要改 §6.1 所列以外的断言或期望值。
3. 需要改 §7 以外的文件，包括服务、签名、项目格式需要改才能做成。
4. §6.2 第 1 条刚出完图就判为过期，或第 4 条往返后判为过期、哈希不符：停下回报，记录两边签名的输入差异。
5. 外部中断不算失败，从中断那一步重跑。其他问题按最接近本文件意图的方式处理，在 §10 列出“偏离任务书”。

## 9. 停下点

- 一个 `feat` 提交推送 `main`，包含：
  - FT-3-1e §9.9、本文件与 §10；
  - 截图；
  - `NEXT_TASK.md` 末尾一行：“FT-3-1e 结案（§9.9）；FT-3-2b：面料纹理页改为本机 Blender 出图，见 FT3_2B_FABRIC_PAGE_TASK。”
- 逐个文件显式暂存。
- 推送后用本提交构建并更新 ui-preview，记录发布后的提交号。
- 停下等架构师审查和用户试用（含在 CLO 里试导出的贴图包），不开始 Y2-2。
- 提交信息写：§6.1 各项结果；§6.2 每一项的结果与第 1 项用时；偏离之处。

## 10. 执行记录（Codex 填写；架构师审查意见原文追加在此）

### 10.1 2026-12-08 执行与停止回报（§8 第 3 条）

**结论：在 §6.2 第 9 项停止，不作 `feat` 提交，不更新 ui-preview。** 静态页面的查看与导出通过，但真实 404 静态服务下出现 `/favicon.ico` 的 404；本任务只豁免 `/api/service` 的 404。基线 `7718962:index.html` 没有 favicon 声明，`public/` 和构建产物也没有 `favicon.ico`。常规修复需要修改 `index.html` 或新增图标文件，均不在 §7 内，因此按 §8 第 3 条停止。没有过滤这条错误、将未知路径回退到 HTML，或修改服务/入口以绕过判据。

待架构师裁定：允许 `index.html` 引用已有标志作为 favicon，或明确修订这一条控制台验收范围。裁定前保留实现草稿，仅提交本停止文档、原文一/二、交接与四张截图。

#### 接收与范围

- 接手 `main @ 771896238f92962663f05ef8d2945723aa2351d8`，已跟踪文件无改动；另有未跟踪 `PBR/` 与附件。`PBR/` 保持原状。
- 附件 SHA-256：`ee6f50ef6f312e429b6b76b29d888caf725df51fb52a268981ffeda210f668a9`，与用户转达值一致。原件已移至外部归档；“原文一”逐字追加为 FT-3-1e §9.9，“原文二”逐字写入本文件。原文一尾部空行按原样保留。
- 草稿仅涉及 §7 的七个实现/检查文件：工作台、服务客户端、state 初值、translations、styles.css、两个指定检查。工作台复用服务/签名/项目包/资产登记/zip；四种语言各新增 95 个 `fabricBake.*` 键；CSS 新增 4 条规则。没有改 Machine Domain、服务、签名、项目格式或项目管理。
- 只读代码复核发现导出等待签名时读取可变过期状态的竞态；已让签名 Promise 返回所捕获输入的比较结果，导出使用该结果。复核确认修复。下列浏览器正式结果来自修复后的源码。

#### §6.1 检查与构建

| 命令 | 次数 | 结果 |
| --- | --- | --- |
| `npm run validate:fabric-texture` | 1 | 退出 0，迁移后的 (a)–(j)、(l)–(v) 及共享任务检查通过 |
| `npm run validate:yarn-simulation-worker` | 1 | 退出 0，W1 (a)–(d) 通过 |
| `npm run validate:i18n` | 1 | 退出 0 |
| `npm run validate:project-session-ui` | 1 | 退出 0，17/17 |
| `npm run build -- --outDir <归档>/build-01/site` | 1 | 退出 0 |
| `npm run build -- --outDir <归档>/build-02/site` | 1 | 复核修复导出竞态后重新构建，退出 0；用于静态浏览器验收 |

两个检查仅删除 §6.1 指定断言与工作台导入，未增加断言或修改其他期望值。检查后扫描 `scripts/` 的 `fabricTextureWorkbench`、`fabricTextureView` 和 `\bft-` 元素引用，匹配数为 0。没有跑全量 `npm run validate`，没有新增仓库内检查或 verify 脚本。四项检查先于最终导出竞态修复；该修复后的构建及下列实际导出已验证，未重复四项检查。

日志见外部 `checks-01/`；项目会话脚本使用其既有默认归档路径：`C:/Users/liuchen/Documents/KnitScape/archives/ft3-blender-page-2026-12-05/FT-3-2a/validator-2026-12-08T15-20-41-198Z-17468/`，亦位于规定的仓库外归档根目录。

#### 所有浏览器运行（含无效与中断）

| 运行 | 发生情况 | 判定与后续 |
| --- | --- | --- |
| `browser-01` | 启动器遗漏 `KNITSCAPE_BLENDER`。环境接口返回未找到；开始请求返回 503 `BLENDER_NOT_FOUND`，页面显示指定中文，无几何任务创建 | 失败保留。对照 FT-3-1d 的环境证据，确认便携安装位于 `D:/blender/blender-5.0.0-windows-x64/blender.exe`；先记录 `decision.json`，再按同一受支持环境配置续跑 |
| `browser-02` | 真实任务 `c86e17bf829c020a2a7028ac45a9733c` 完成，服务用时 439.161 秒，页面已请求全部 16 个资产。启动器误用 `/src/state.js` 动态导入；Vite 实际页面使用 `/@fs/C:/Users/liuchen/Desktop/KnitScape/src/state.js`，因工作目录大小写不同形成两个模块实例，等待错误实例一直为空 | 不是浏览器验收通过。判定与完整计算产物先落盘至 `decision.json`、`completed-bake/`，再主动终止此启动器及其专用子进程（退出 1）。仅修正启动器的只读模块地址，不改应用源码；下一轮前核对真实页面处于面料页且有 8 路数据 |
| `browser-03` | 从第 1 项重新运行，完成下面列出的实际操作；第 9 项因 favicon 404 退出 1 | 按 §8.3 停止。第 10 项的自动复制步骤未运行；此前已生成的四张截图由执行方看图核对后复制归档，无重拍 |

合计 3 次浏览器启动；2 次完整真实出图、1 次在几何第 1 次中主动取消；另有 1 次未找到 Blender 的开始请求、1 次缺主纱纱长的同步错误请求。没有隐藏或覆盖旧轮次。每次恢复均先写本轮判定再启动下一轮。开发服务使用与一键启动相同的 Vite 服务链，专用端口 5180、外部 Projects 与产物目录；静态服务端口 5181，未知路径确实返回 404。所有专用服务和浏览器现已关闭。

#### §6.2 各项结果（`browser-03`）

输入为 FT-3-1d 第 3 步留存 `resumed/verification/yarn-length/SOP-23.knitscape`，SHA-256 `1b6556ee5ca534eb8e14ad024e91b8f3368adbd6de1a0ed184caa2ea9b601d7d`。选择按纱长、22.6 纵行/cm、44.5 路/cm、工艺卡推导、400 px/mm；8 路主纱为 23 cm/100 机针（换算 2.3 mm/针）。这些为留存 SOP 工艺输入；本次没有新增实测物性。推出密度为模型计算值，适用于未计氨纶织后回缩的状态，不能当成实测成品密度。

| 项 | 实际结果 |
| --- | --- |
| 1 出图 | 通过。几何显示第 1/6 → 第 2/6；贴图显示 0/2 → 1/2，并继续完成。返回后为面料预览、工艺正面；统计 20.33 / 40.04；签名判为 current，无过期提示；顶栏未保存。服务 435.970 秒，页面完成提示 436.7 秒，从点击到等待/截图核对结束 438.053 秒（约 7 分 18 秒）。 |
| 2 切换 | 通过。两面各验证预览及贴图、6 个通道和两种缩放；每面 6 个通道对应 6 个不同图片 URL。贴图块保持原图比例且完整可见；原尺寸宽度等于原图像素宽度。 |
| 3 过期 | 通过。第 1 路主纱从 23 改为 24 cm/100 针后出现过期提示，恢复 23 后消失，旧图仍可见。 |
| 4 保存往返 | 通过。保存至专用 Projects 后从项目管理重开，卡片为预览缩略图，两面预览可显示，签名 current；保存包的 16 个 `fabricTexture/` 条目 SHA-256 全部与 `project.json` 一致。 |
| 5 导出 | 文件与数值检查通过。CLO zip 为两面各 5 张 PNG + README + metadata；预览 zip 为两张 PNG + metadata。README 的 W/H、两面高度范围及 Amount 与服务结果数值一致，资产不含 assetRef；过期导出 README 有提示且 metadata 标 true。没有独立展开技术详情 DOM 逐项比对，因此该细项仍待补核，不能把服务元数据对照冒称为全部界面验收。 |
| 6 停止 | 通过。几何第 1 次中点停止，页面回到空闲、旧图保持；任务 `e32474965c4046eeb03a376bab872d2b` 的 GET 为 cancelled，用时 1.336 秒。 |
| 7 同步错误 | 通过。清除第 1 路主纱纱长后开始请求返回 `YARN_LENGTH_MISSING`，details.feed=0；状态为“按纱长出图需要每路主纱的工艺纱长，缺：第 1 路。”，原结果保持。 |
| 8 离开页面 | 与第 1 项合并，通过。贴图完成 1/2 面时切到三角座 / 排针页；等待真实应用状态出现新结果后才返回，结果已更新。 |
| 9 无本机服务 | 部分通过并停止。真正的静态 404 服务中从“打开其他文件…”打开第 4 项包，两面预览、贴图、无服务说明、禁用出图均通过，两个 zip 均已下载且清单正确。控制台除允许的 `/api/service` 404 外另有 `/favicon.ico` 404，故整项不通过。 |
| 10 截图 | 四图已生成、亲自查看并归档，均 1600 × 1000，文件字节数如下；第 9 项停止后只做证据整理，没有继续功能验证。 |

刚出图与保存往返的签名均为 `fb1-cc30bfda4ef67c99d7a482efb0324c5f9688e11d6382f5a05063d1ea660b0be7`；推出密度为 20.334726730610424 / 40.039616792573625。未触发 §8.4。几何数值与此前已留存的 SOP 结果一致；这不是新的物理正确性验证。

| 截图 | 字节 |
| --- | ---: |
| [面料预览 · 正面](archive/ft3-2b-fabric-page-2026-12-08/01-complete-face.jpg) | 259641 |
| [贴图 · 反面 · 高度](archive/ft3-2b-fabric-page-2026-12-08/02-back-height.jpg) | 174207 |
| [过期提示](archive/ft3-2b-fabric-page-2026-12-08/03-stale.jpg) | 287286 |
| [几何进度卡](archive/ft3-2b-fabric-page-2026-12-08/04-progress-geometry.jpg) | 81274 |

#### 归档、偏离与恢复边界

外部归档根目录：`C:/Users/liuchen/Documents/KnitScape/archives/ft3-blender-page-2026-12-05/FT-3-2b/`。

- 原始附件、`execution-index.json`、`checks-01/`、`build-01/`、`build-02/`、三轮浏览器的 `summary.json` / `decision.json` / 启动器和服务日志均保留。
- 成功保存包：`browser-03/Projects/FT3-2b-SOP.knitscape`。下载：`clo-current.zip`、`clo-stale.zip`、`preview.zip`、`static-clo.zip`、`static-preview.zip`，均在 `browser-03/`。
- 七个草稿文件的副本与 SHA-256 清单在 `stopped-draft/`；`implementation.patch` SHA-256 为 `80b546cab5ded8d6f8e77cfdf009b0b2e19b2c3c1db9afbca8461b91332a67f3`。工作区保留这些未提交改动，不回滚。
- 偏离：修正导出竞态后多构建一次；因两个启动器问题进行了三轮浏览器运行，原因与数量如上；使用专用端口与外部 Projects；第 5 项没有独立展开技术详情 DOM 核对。未擅自豁免第 9 项错误。
- 本次按停止约定只作文档提交并立即推送 `origin main`；没有完成 §9 的功能提交与发布停下点。远端 ui-preview 仍为本轮接手查得的 `82de62eb7f3695355c0cf5090feca9259926c210`，未更新。未开始 Y2-2。
- 后续应先裁定 favicon 的允许范围或验收口径，再处理静态第 9 项并补第 5 项技术详情 DOM 对照；已有结果与保存包可供续验，无需因本停止条件再次求解或烘焙。

### 10.2 架构师裁定：favicon 与续做（2026-12-08）

- 依据 `main @ edaab39`。**停止正确**，没有自行放宽，处理符合 §8。
- **原因在任务书**：浏览器会自动请求 `/favicon.ico`。真正对未知路径回 404 的静态服务下，这一条 404 必然出现，与应用代码无关。FT-3-2a 审查时，执行方的静态服务把未知路径回退到 `index.html`，所以这条 404 没有出现过，§6.2 第 9 条写判据时漏掉了它。
- **裁定**：
  - §6.2 第 9 条的控制台判据改为：除了 `/api/service` 与浏览器自动请求的 `/favicon.ico` 这两个 404 以外，没有错误。
  - 不加 favicon，`index.html` 不改。
  - 按 browser-03 的记录，第 9 项在新判据下通过，不重跑。前提是该轮控制台记录里除这两条以外确实没有别的错误；如果还有别的，停下回报。
- **看截图后的两处小修**（只改 §7 已允许的文件）：
  1. **“输入对照”被截断**：截图 01～03 里“偏差 +11.1% / +11.1%”的后半截看不到。
     - 改成与其他三项统计相同的结构：标题“输入对照”，数值写两个偏差，如“+11.1% / +11.1%”，不带单位。
     - 输入值不再写在卡片里，只放在该卡片的 `title` 提示里。技术详情不加项。
     - 原来“输入 {wpc} / {cpc}，偏差 {dw} / {dc}”这一键改为只给 `title` 用，四种语言照旧。不加 CSS。
  2. **进度卡里未开始的步骤**：截图 04 里显示为方框里一个 W 形，看起来是 `empty`（空状态）图案。这样既与空状态共用了图案，意思也不对。
     - 未开始的步骤改为不放图标，用同尺寸的空白占位，保持文字对齐。
     - 不新增图案；CSS 规则总数仍不超过 §7 的 4 条。
     - 如果实际用的不是 `empty`，照同样要求改，并在 §10.3 写明原来用的是哪个图案。
- **续做**（不再出图）：
  1. 运行 `npm run validate:i18n` 和 `npm run build`，各跑一次。
  2. 用与 browser-03 相同配置的开发服务器打开 `browser-03/Projects/FT3-2b-SOP.knitscape`，补做第 5 项的“技术详情”逐项核对：展开后的每一项都与该包里 `fabricTextureBake` 的对应值一致。同时确认两处小修生效。进度卡的小修只需要读码确认，不为它再出图或开始任务。
  3. 补拍 1 张截图 `05-reopened-details.jpg`：重新打开项目后，面料预览 · 正面，技术详情展开，“输入对照”卡片完整可见。与前 4 张放在同一目录，要求相同。展开内容超出窗口时，滚到能看到展开部分为准。
  4. 第 1～4、6～8 项不重跑，结果按 §10.1 的记录。前 4 张截图保留原样，作为当时的记录。
  5. §8 的停止条件照旧适用。
- **停下点**：照 §9 执行。
  - 一个 `feat` 提交推送 `main`，包含：七个实现与检查文件、本节、截图 05、§10.3 执行记录，以及 `NEXT_TASK.md` 末尾一行。这一行写：“FT-3-2b 按 §10.2 续做完成，待审查。”
  - 推送后用本提交构建并更新 ui-preview，记录发布后的提交号。
  - 停下等架构师审查和用户试用，不开始 Y2-2。
  - 提交信息写：两项检查与 build 的结果、技术详情核对结果、第 9 项按新判据的判定依据、偏离之处。

### 10.3 续做记录（Codex 填写）

**2026-12-09：按 §10.2 续做验收通过。** 本轮只完成裁定中的两处小修、技术详情补核与截图 05；没有再次出图或创建任务。按 §9 作一个功能提交并推送 main，之后从该提交构建、更新 ui-preview；发布提交号另记在外部 `resume-2026-12-09/publication.json` 和交付回报中。到此等待架构师审查与用户试用，不开始 Y2-2。

#### 接收与改动

- 接手 `main @ edaab397798b9f31d52ca097f3c9bb11257e0a08`。七个已跟踪草稿与 §10.1 留存副本一致；重新导出的补丁 SHA-256 仍为 `80b546cab5ded8d6f8e77cfdf009b0b2e19b2c3c1db9afbca8461b91332a67f3`。已有未跟踪 `PBR/` 未改动、未暂存。
- 新附件 SHA-256 为 `06bdae81f0e01596bba6a4cf8e135d780f87d2de02464a9a780a017948a9afe7`，与用户转达值一致。原件移至 §10.1 的外部归档根目录；“原文”逐字追加为 §10.2 及本节标题，核对一致。
- “输入对照”沿用 `ios-stat` / `dt` / `dd`，数值只显示两个偏差且无单位；原四语言 `deviation` 文案只用于卡片 `title`，不在卡片正文或技术详情重复输入值。
- 未开始步骤原来确为 `glyph("empty")`；现改为 `nothing`，保留原有 `span` 及既有 18 px 宽度，占位和文字对齐不变。完成、运行中的图标仍为 check、spinner。该项仅读码核对，没有为验证进度开始任务。
- 相对七个留存草稿，仅工作台上述两处发生变化。没有新增图案或 CSS；本功能 CSS 仍为 4 条。`index.html` 与原四张截图均和接手 HEAD 一致。两处小修经独立只读代码复核，未发现需修正项。

#### §6.2 第 9 项按裁定复核

只复核 `browser-03/summary.json` 中原有 static 控制台记录：共 3 条 error，分别为 `/api/service` 404 两次、`/favicon.ico` 404 一次；没有其他错误。结合 §10.1 已通过的静态查看、禁用出图与两个导出结果，**第 9 项在 §10.2 新判据下通过**。没有重跑静态验收、过滤错误或修改 favicon/入口。

#### 本轮检查与技术详情补核

| 检查 | 次数 | 结果 |
| --- | ---: | --- |
| `npm run validate:i18n` | 1 | 退出 0 |
| `npm run build -- --outDir <续做归档>/build/site` | 1 | 退出 0 |
| 开发服务重开保存包、展开技术详情 | 1 | `browser-04` 完成，退出 0；7 行均与包内 `fabricTextureBake` 对应值格式化后的显示一致 |

本轮没有重跑 `validate:fabric-texture`、`validate:yarn-simulation-worker`、`validate:project-session-ui`；这些结果与 §6.2 第 1～4、6～8 项沿用 §10.1，不算作本轮验证。推送后的发布构建是 §9 单独要求的一次构建，日志与结果另存，不混入上表。

补核使用与 `browser-03` 相同配置的开发服务（端口 5180、相同外部 Projects、`KNITSCAPE_BLENDER` 指向原便携 Blender）。从实际“打开其他文件…”入口重开 `browser-03/Projects/FT3-2b-SOP.knitscape`，文件 SHA-256 为 `b9c42663ccd22db8ab43a8d7225e5d64b9f648dc95dfbd4b92000e8e8733d787`。等待项目加载完成、签名为 current、预览解码完成及 DOM 稳定后，展开技术详情逐项读取：

| 页面项 | 与保存包核对一致的显示值 |
| --- | --- |
| 生成时间 | `2026-12-08T15:43:03.333Z` |
| Blender | `5.0.0 · GPU / OPTIX · 回退到 CPU: 否` |
| 工艺正面 | `787 × 799 px · 400 像素/mm · 高度范围: -0.866 / 0.338 mm · Displacement Amount: 1.204 mm` |
| 工艺反面 | `787 × 799 px · 400 像素/mm · 高度范围: -0.272 / 1.058 mm · Displacement Amount: 1.330 mm` |
| 几何检查 | `ρseg 0.966 / ρown 0.978 / 最大段应变 0.067` |
| 几何运行次数 | `2 · 主纱残差范围: -0.2% / +0.5%` |
| 不包含 | `Spandex retraction after knitting is not modelled; derived densities may be looser than finished fabric.` |

以上均为已保存结果的界面一致性检查，沿用 §10.1 的模型来源和适用状态，没有新增物性或实测结论。“输入对照”实际为 `+11.1% / +11.1%`，卡片 title 为“输入 22.60 / 44.50，偏差 +11.1% / +11.1%”；数值 `clientWidth` 和 `scrollWidth` 均为 197 px，没有截断，整张卡片在窗口内。请求记录中没有 `POST /api/fabric-bake/jobs`，没有页面异常；浏览器自动请求 favicon 的 404 与本次裁定相符。

[截图 05：重开后工艺正面与展开技术详情](archive/ft3-2b-fabric-page-2026-12-08/05-reopened-details.jpg) 已亲自看图核对，1600 × 1000、207,967 字节，技术详情及输入对照完整可见。原 01～04 保持原样，SHA-256 清单保存在 `final-scope-check.json`。

#### 记录与偏离

本轮归档为 `C:/Users/liuchen/Documents/KnitScape/archives/ft3-blender-page-2026-12-05/FT-3-2b/resume-2026-12-09/`：`preflight.json`、`checks.json`、两项命令日志、`browser-04/` 的启动器/请求与控制台记录/逐项对照/截图、`final-scope-check.json`。原三轮运行及证据均保留。本轮新增 1 次浏览器补核、0 次出图、0 次任务创建；专用浏览器与服务已关闭。

本轮无新增偏离；§10.1 的无效、中断、额外构建及当时停止记录均不改写。原文与续做记录一并进入功能提交，逐个文件显式暂存。

### 10.4 架构师审查（2026-12-09）

- 依据 `main @ 496660e`、`ui-preview @ fc35755`。**结论：实现符合任务书与 §10.2，接受。另有两处小问题，并入 §11 的 FT-3-2b-1，FT-3-2b-1 通过后一起结案。**
- **架构师自己核对的**：
  - 改动 10 个文件，都在 §7 与 §10.2 内；`index.html` 未改；CSS 只在末尾加 4 条规则。两个检查只删了 §6.1 所列的断言与导入。
  - `localServiceClient.js` 只加 5 个函数，都用现有的 `request`；`state.js` 只改 `fabricTextureView` 初值。
  - 读完 `fabricTextureWorkbench.js`（318 行）：
    - 只 import `textureExport.js`，不 import `src/fabricTexture/` 的其他模块，不建 Worker；复用了服务接口、签名、项目包、资产登记、zip 与 iOS 控件。
    - 任务挂在模块级的 `controller` 上，`projectGeneration` 变化时取消；上传包前后、开始请求返回后，三处都检查任务是否已被取消。
    - 取回资产中途失败时，`finally` 会释放已登记的引用；dispatch 之后才释放旧结果的引用。
    - 过期判断盯的输入与 `computeFabricBakeSignature` 实际读取的字段一致，并用序号丢弃过时的计算结果。
    - 导出用 `registry.fork()`，结束后 `clear`；`projectChangedSinceBake` 取签名 Promise 的结果。README 与 §5 模板一致。
  - i18n：`fabricBake.*` 四种语言各 95 个键，键集合相同；页面用到的键（包括动态拼出的）全部存在。
  - ui-preview 静态复核（云端，对未知路径回 404 的静态服务）：面料纹理页为空状态，“Blender”行显示“需要用一键启动打开”，出图按钮禁用；控制台只有 `/api/service` 与 `/favicon.ico` 两个 404。看过截图 01～05。
- **以执行方为准**：本机实机出图、切换、过期与改回、保存往返的 16 个资产哈希、导出 zip 内容、停止、同步错误、离开页面、静态页打开带结果的包。架构师没有带出图结果的包，ui-preview 只复核了空状态。
- **小问题（并入 §11）**：
  1. 两个 `<select>` 用 `.value=${live(...)}` 设值。首次渲染时选项还没生成，下拉框显示成第一项。在 ui-preview 实测：新页面“来源”显示“实测”，内部值却是 `processCard`，要等下一次重绘才改正。
  2. 技术详情“不包含”一行直接显示服务返回的 `excludes` 英文原文。任务书 §1.2 第 6 条原话如此，是任务书的问题。
- **记录**：`一键启动.bat` 不设置 `KNITSCAPE_BLENDER`。便携版 Blender 要用户自己设一次环境变量，否则页面显示“未找到”。本步不改。

## 11. FT-3-2b-1：没有布、没填物性也能出图，以及两处小修

- 起草：架构师（Claude），2026-12-09；依据 `main @ 496660e`。
- **用户决定**：
  - 2026-12-09 02:12：要达到的效果是“没有布就产出效果图”。横密、纵密不能让人以为必须拿布实测。
  - 02:15：同意 §11.1 的改法，并要求“把纱线的物化性参数也做成默认值”。
  - 02:19：“路密改成纵密”（§11.1 第 7 条）。
- **授权**：
  - 一个 `fix` 提交，改动限于 §11.5；只运行 §11.3 的检查与 `npm run build`。
  - 在本机出一次图（§11.4）；推送后用本提交构建并更新 ui-preview；停下等架构师审查。
- **精简要求**同本文件开头：只写本节要求的代码；不新增模块、检查脚本、verify 脚本；不重构；已通过的运行不重跑。
- **本步不做**：
  - 改服务、项目格式、签名或 `FABRIC_BAKE_RECIPE_VERSION`；
  - 改 `yarnPhysicalProperties.js`、填充率的默认规则；
  - 让程序自己算线圈比例（需要力学求解，另议）；
  - 改 `一键启动.bat`。

### 11.1 页面（`src/views/fabricTextureWorkbench.js`）

1. **初值**：项目没有出图结果时，横密、纵密的初值为 22.6、44.5（SOP 工艺卡推导值，暂定），来源仍为“工艺卡推导”。有结果时照旧取结果里的值。两种尺寸依据都用这组初值。
2. **按纱长时的说法**：
   - 两行的标题改为“横密比例”“纵密比例”，不显示单位。
   - 分组脚注换成新的 `yarnLengthHelp`（§11.2.1）。
   - 按横密纵密时两行仍叫“横密”“纵密”，带单位。
3. **“输入对照”卡片**：只在结果按纱长、并且 `bake.cell.source === "measured"` 时显示。卡片内容与 `title` 不变。
4. **下拉框**：
   - “来源”和“贴图通道”两个 `<select>` 去掉 `.value=${live(...)}`，改为在每个 `<option>` 上写 `?selected=${value === 当前值}`。
   - 数字输入框不改。
5. **“不包含”一行**：改为显示 i18n 文字 `excludesText`，不再显示服务返回的原文。
6. **技术详情加一行“默认物性”**：
   - 数据来自 `bake.geometrySummary.yarns`。
   - 列出 `sources` 里有任一项不是 `yarnLibrary.user` 的纱线，写成“纱线名（线密度、纤维密度、填充率）”，括号里只列取了默认值的项；多支纱之间用 `separator` 连接。
   - 没有这样的纱线时不显示这一行。
7. **“路密”改称“纵密”**（用户 02:19）：
   - 页面上凡是“路密”都改为“纵密”，单位“路/cm”改为“横列/cm”。单面机一路织一个横列，所以数值不变，只改叫法。
   - CLO 包 `README.md` 的尺寸说明（`readme()` 里的两句）同样改：“路密 {cpc} 路/cm”改为“纵密 {cpc} 横列/cm”，“路密 {cpc}”改为“纵密 {cpc}”。
   - 只改显示文字；查询参数、字段名（`cpc`）、元数据都不变。

### 11.2 纱线物性默认值（`src/domain/fabricBakeInput.js` 的 `prepareFabricBakeParameters`）

1. **用途**：这支纱在任意一路里是第一根（`feed.yarns[0]`）就算主纱，否则算添纱。
2. **默认值**：新增导出常量 `ROLE_DEFAULTS`，注释写明“暂定，依据 SOP 参考值（主纱 N6/W(6040) 由质量比推得约 8 tex；添纱 20D 裸氨纶 2.22 tex；密度同 FT-1 参考）；未经实测”。

```js
export const ROLE_DEFAULTS = Object.freeze({
  main: Object.freeze({ tex: 8, fiberDensity: 1.2 }),
  companion: Object.freeze({ tex: 2.22, fiberDensity: 1.21 }),
});
```

3. **取值顺序**：`resolveYarnPhysicalProperties` 的结果里，线密度或纤维密度为 `missing` 时，改用该用途的默认值。
   - 参数记录的 `source` 写 `yarnLibrary.roleDefault`；`description` 写 `Assumed ${role} yarn default (FT3_2B §11.2); not measured`，其中 `${role}` 为 `main` 或 `companion`。
   - 用户填的值和分类默认值照旧优先。填充率不改。
4. **报缺**：`problems` 只剩“不在纱线库”（`notInLibrary`）一种。服务与页面的报缺逻辑不改。
5. **为什么不改签名、不改配方版本**：这两项以前缺了就不能出图，所以已有的出图结果都不会因为本改动变化。签名本来就由纱线记录和各路分配决定。

### 11.2.1 文字（`src/i18n/translations.js`，四种语言，键集合保持一致）

| 键 | zh-CN |
|---|---|
| `fabricBake.ratioWpc` | 横密比例 |
| `fabricBake.ratioCpc` | 纵密比例 |
| `fabricBake.yarnLengthHelp`（改） | 两个比例只决定线圈的宽高比，单元大小由每路主纱的工艺纱长算出，不需要实测布。默认 22.6 : 44.5（SOP 工艺卡推导）。不含氨纶回缩。 |
| `fabricBake.density`（改） | 按横密纵密 |
| `fabricBake.cpc`（改） | 纵密 |
| `fabricBake.cpcUnit`（改） | 横列/cm |
| `fabricBake.densityHelp`（改） | 单元尺寸直接由横密和纵密算出。 |
| `fabricBake.excludesText` | 不含氨纶织后回缩；推出的密度可能比成品松。 |
| `fabricBake.defaultProperties` | 默认物性 |
| `fabricBake.packingFraction` | 填充率 |
| `fabricBake.YARN_PROPERTIES_MISSING`（改） | 有纱线不在纱线库里，请检查各路的纱线分配。 |
| `yarnLibrary.physicalMissing`（改） | 出图时取默认 |
| `yarnLibrary.physicalPropertiesHelp`（改） | 没填的项出图时取假设值：先按分类，分类没有的按主纱 / 添纱的默认值，都未经实测。填上实测值会更准。 |

- `density`、`cpc`、`cpcUnit`、`densityHelp` 这四个键只改 zh-CN 与 zh-TW（繁体用“縱密”“橫列/cm”）；en、vi 原本就是 course / hàng，不改。表里其余的键（新增的和标“（改）”的）四种语言都要加或改。

### 11.3 检查

- **`scripts/validate-fabric-bake-service.mjs`**，只改下面两处期望：
  - **第 143～156 行**（`five physical categories, explicit user values, provenance and missing facts` 这个检查）：
    - 分类为 OTHER、没填纤维密度时：不报缺；纤维密度为 1.2，`source` 为 `yarnLibrary.roleDefault`（该纱是 `yarns[0]`）。
    - 删去线密度后：不报缺；线密度为 8，`source` 为 `yarnLibrary.roleDefault`。
    - 另加一个两根纱的分配：第二根纱分类为 OTHER，什么都不填，取 2.22 与 1.21。
  - **第 197～198 行**：“删去线密度 → `YARN_PROPERTIES_MISSING`”改为“各路引用一支不在纱线库里的纱 → `YARN_PROPERTIES_MISSING`”。
    - 如果读包阶段就拒绝这种包（返回的不是 `YARN_PROPERTIES_MISSING`），就删去这一条断言，并在 §11.8 写明原因和读包实际返回的结果。
- **运行**（各一次）：
  - `npm run validate:fabric-bake-service`
  - `npm run validate:yarn-library-service`
  - `npm run validate:fabric-yarn-length-size`
  - `npm run validate:project-session-ui`
  - `npm run validate:i18n`
  - `npm run build`
- 再用 `grep` 确认 `scripts/` 与 `tools/` 下没有别的检查或替身依赖“缺线密度 / 纤维密度就报缺”。有的话停下回报。

### 11.4 本机验证（一次出图）

开发服务器与 browser-03 的配置相同，要设 `KNITSCAPE_BLENDER`。

1. **打开项目**：用“打开其他文件…”打开仓库里的 `public/current-SOP.knitscape`。它的纱线都没填物性，分类都是 OTHER。
2. **出图前检查**：进面料纹理页，核对：
   - 按纱长时两行显示“横密比例 / 纵密比例”，值为 22.6 / 44.5；页面上不再出现“路密”。
   - “来源”首次显示就是“工艺卡推导”（读 `select.value` 和可见文字）；
   - 没有缺物性提示；出图按钮可用。
3. **出图**：点“出图”一次，记录用时、推出的横密 / 纵密、几何运行次数。
   - 几何失败（`YARN_LENGTH_TOO_SHORT`、`GEOMETRY_FAILED` 等）不算本任务失败：照实记录错误码和 `details`，停下回报，不调默认值。
4. **出图后检查**：
   - 技术详情：“默认物性”一行列出 N6/W(6040) 与 20D裸氨纶，以及各自取了默认值的项；“不包含”一行为中文。
   - 不显示“输入对照”卡片。
5. **纱线库页**：没填的线密度输入框显示“出图时取默认”。
6. **截图**：1 张，`docs/archive/ft3-2b-fabric-page-2026-12-08/06-defaults-details.jpg`。内容为出图完成后的面料预览 · 正面，技术详情展开，侧栏能看到“横密比例 / 纵密比例”。要求同前几张。

### 11.5 改动范围

- 允许改：
  - `src/views/fabricTextureWorkbench.js`
  - `src/domain/fabricBakeInput.js`（只改 `prepareFabricBakeParameters`，并加 `ROLE_DEFAULTS`）
  - `src/i18n/translations.js`（只改或加 §11.2.1 所列的键）
  - `scripts/validate-fabric-bake-service.mjs`（只改 §11.3 所列两处）
  - `docs/FT3_2B_FABRIC_PAGE_TASK.md`
  - `docs/NEXT_TASK.md`（末尾一行）
  - 截图 06
- 其他文件都不改，包括 `tools/local-service/`、`yarnPhysicalProperties.js`、`styles.css`。真需要改别处时停下回报。

### 11.6 停止条件

1. HEAD 或附件哈希不符。
2. 现有检查要改 §11.3 所列以外的期望值。
3. 需要改 §11.5 以外的文件。
4. §11.4 第 2 项不符合；或第 3 项几何失败（照实记录后停下）。
5. 外部中断不算失败，从中断那一步重跑。其他问题按最接近本节意图的方式处理，在 §11.8 列出“偏离任务书”。

### 11.7 停下点

- 一个 `fix` 提交推送 `main`，包含 §10.4、§11 与 §11.8、截图 06，以及 `NEXT_TASK.md` 末尾一行：“FT-3-2b-1：没有布、没填物性也能出图（§11），待审查。”
- 逐个文件显式暂存。推送后用本提交构建并更新 ui-preview，记录发布后的提交号。
- 停下等架构师审查和用户试用，不开始 Y2-2。
- 提交信息写：§11.3 各项结果、§11.4 每一项的结果与出图用时、偏离之处。

### 11.8 执行记录（Codex 填写；架构师审查意见原文追加在此）


**2026-12-09：在 §11.6 第 4 条停止，按 §11.4 第 3 项照实回报。** 原始 SOP 用指定默认值开始出图后，第 1 次几何计算返回 `YARN_LENGTH_TOO_SHORT`。按任务书，这不计为本任务实现失败，但必须停止等待裁定；没有调默认值、改分类/填充率或再次出图。本次只提交本任务书（含附件原文）与交接停止行，并立即推送 main；四个实现/检查文件保留未提交草稿。不作 §11.7 的 `fix` 功能提交，不更新 ui-preview，不开始 Y2-2。

#### 接收、实现草稿与证据边界

- 接手 `main @ 496660ee3761f8e2696927ad3e71e8c913bfb249`；已跟踪文件无改动，另有未跟踪 `PBR/` 和本次附件。`PBR/` 未改动、未暂存。
- 附件 SHA-256：`de2cd80413cee95fe199f6b6e5d513efe2eddcbac486292edd255ac23edff13e`，与用户转达值一致。附件已移至本任务外部归档根目录；从“原文”之后的字节逐字追加为 §10.4、§11（含本节标题），核对一致。§10.4 的审查结论属于架构师原文，不作为本轮实测结果。
- 实现草稿仅改 §11.5 指定的四个代码/检查文件。角色默认值只在出图参数准备时填补 `missing`，没有写回项目或纱线记录；用户填写值、分类默认值仍优先，填充率规则不变。页面初值、比例标题/单位、条件显示输入对照、两个 option 的 `?selected`、默认物性明细和指定文字均按 §11 实现。
- 四种语言各有 100 个 `fabricBake.*` 键且集合相同；zh-CN / zh-TW 各仅新增或修改指定 13 键，en / vi 各 9 键，后两种语言的四个密度键未改。README 两处改为“纵密 / 横列”。服务、签名、配方版本、机器域、项目格式、`yarnPhysicalProperties.js`、CSS 与启动器未改。

#### §11.3 指定检查（本轮各一次）

| 命令 | 结果 |
| --- | --- |
| `npm run validate:fabric-bake-service` | 退出 0，19/19 |
| `npm run validate:yarn-library-service` | 退出 0，6/6 组 |
| `npm run validate:fabric-yarn-length-size` | 退出 0；20/20 元数据检查、几何/尺寸与服务替身检查通过 |
| `npm run validate:project-session-ui` | 退出 0，17/17 |
| `npm run validate:i18n` | 退出 0 |
| `npm run build -- --outDir <本轮归档>/build/site` | 退出 0；仅有 `yarnLibrary.js` 同时静态/动态导入的分块提示 |

检查脚本只改 §11.3 指定的两处。各路引用 `not-in-library` 的包通过读包阶段，实际由出图预检返回 `YARN_PROPERTIES_MISSING`，因此保留该断言。`scripts/`、`tools/` 的 `rg` 搜索未发现其他需要改变期望值的检查或替身；`validate-fabric-bake-format.mjs` 中的 `missing` 断言针对本步未改的底层 `resolveYarnPhysicalProperties`，仍有效。未跑全量 validate、未新增仓库内检查或 verify 脚本；没有重跑已通过检查，没有推送后的发布构建。

#### §11.4 唯一本机运行与停止

运行：`defaults-2026-12-09/browser-01`。启动于 2026-12-09 10:31:15（Asia/Shanghai），通过与 browser-03 相同的 Vite 本机服务链、端口 5180，显式设置 `KNITSCAPE_BLENDER=D:/blender/blender-5.0.0-windows-x64/blender.exe`。Projects、TEMP/TMP、保留产物均隔离到本轮外部归档。浏览器为 Chrome，1600 × 1000，zh-CN。

| 项 | 本轮实际结果 |
| --- | --- |
| 1 打开项目 | 从实际“项目 → 打开其他文件…”入口打开仓库 `public/current-SOP.knitscape`；SHA-256 `5d63412da9ca4b8e95961d713af41beb614f27b6cc3647030861968b62cb6fb4`。原包无出图结果；纱线均为 OTHER，未填三项物性，没有改包。 |
| 2 出图前 | 通过。按纱长，横密比例 22.6、纵密比例 44.5，两项无单位；页面不含“路密”。在首次 DOM 插入时记录来源 `select.value=processCard`、可见文字“工艺卡推导”，稳定后再次读取一致。无缺物性提示，出图按钮可用。等待覆盖纱线表 `data-pending=false`、Blender 环境返回、DOM 静止及渲染帧。 |
| 3 一次出图 | 10:31:20 点击一次，仅 1 次 POST、1 次几何运行；任务 `257072338f8a52db34832686587a242f` 在第 1/6 次返回 `YARN_LENGTH_TOO_SHORT`。服务总用时 **145.182 秒**，几何阶段 145.166 秒。贴图、两面预览、打包均未开始；没有推出密度或成图。按停止条件终止后续验收。 |
| 4 出图后 | 未执行；没有成功结果，不能声称默认物性技术详情或输入对照已完成界面验收。 |
| 5 纱线库占位文案 | 未执行实际页面验收；此前仅完成指定翻译与 i18n 检查，不能替代本项。 |
| 6 截图 06 | 未生成，因没有出图完成状态。只保留外部 `browser-01/failure.jpg`，已亲自看图确认是错误/空结果页面，不冒充成图截图，不复制进仓库。 |

服务错误与 `details` 原值：

```json
{
  "code": "YARN_LENGTH_TOO_SHORT",
  "message": "Structure geometry failed.",
  "details": {
    "run": 1,
    "targetMainMeanMmPerNeedle": 2.3000000000000003,
    "wpc": 22.6,
    "cpc": 44.5,
    "rhoSeg": 0.9350480954278514,
    "rhoOwn": 0.9352664770986823,
    "maxSegmentStrain": 0.08629715697652314,
    "residualMin": -0.051865662329004136,
    "residualMax": 0.06402959816196474
  }
}
```

上述 `wpc/cpc=22.6/44.5` 是输入比例/求解起点，不是推出值或成品实测密度；主纱目标 2.3 mm/针来自原包 23 cm/100 针。`rhoSeg`、`rhoOwn`、应变和残差都是本次模型的无量纲输出。失败由服务错误与归档 `error.json` / 几何日志共同记录，不推断真实材料不可织，也不宣称找到物理原因。

任务传入的物性（可复核 `kept/257072338f8a52db34832686587a242f/job.json`）：

| 纱线 / 字段 | Value / Unit | Source / 推导原则 | Confidence / Applicable state |
| --- | --- | --- | --- |
| N6/W(6040) 线密度 | 8 tex | `yarnLibrary.roleDefault`；§11.2 SOP 主纱质量比参考约值 | 假设，未经实测；仅用于本次出图几何输入 |
| N6/W(6040) 纤维密度 | 1.2 g/cm³ | `yarnLibrary.roleDefault`；§11.2 / FT-1 参考 | 同上 |
| 20D裸氨纶线密度 | 2.22 tex | `yarnLibrary.roleDefault`；§11.2 的 20D / 9 近似参考 | 同上 |
| 20D裸氨纶纤维密度 | 1.21 g/cm³ | `yarnLibrary.roleDefault`；§11.2 / FT-1 参考 | 同上 |
| 两支纱填充率 | 各 0.5，无量纲 | `yarnLibrary.assumedDefault`；原包均为 OTHER，沿用既有分类规则 | 假设，未经实测；本步未改规则，也未将裸氨纶改成 OP |

角色默认值的 description 为 `Assumed main/companion yarn default (FT3_2B §11.2); not measured`。尺寸采用 SOP 工艺卡推导的暂定比例 22.6 : 44.5，无单位，仅决定宽高比例，不含氨纶织后回缩；不能当成实测成品参数。

合计：五项 npm 检查各一次、检查构建一次；浏览器启动一次、出图请求一次、几何运行一次、Blender 贴图零次、成功出图零次、重跑零次。浏览器控制台只有 Lit 开发模式提示与自动 favicon 404，无 pageerror。发生几何停止后只整理现有证据，没有继续交互验收。专用浏览器与开发服务已关闭。

#### 静态审查提示（未复现，待架构师裁定）

只读复核确认角色判定、物性来源键、四语键范围及检查改动范围；另提出 `?selected` 的原生 option dirty 状态风险：用户依次切换“实测 → 工艺卡推导 → 估计”再直接新建项目时，若 Lit 保留同一来源控件，显示项可能仍是“估计”，内部初值则已恢复 `processCard`。这是代码路径/HTML 语义推断，**未做浏览器复现**，不影响本轮已通过的首次渲染读数，也不作为本轮几何失败原因。因本轮已触发 §11.6.4，未增加检查或擅自偏离 §11.1.4 的指定写法；留待审查指示。

#### 归档、偏离与恢复点

外部归档：`C:/Users/liuchen/Documents/KnitScape/archives/ft3-blender-page-2026-12-05/FT-3-2b/defaults-2026-12-09/`。包含 `preflight.json`、`checks.json` 和全部命令日志、`static-review.json`、一次性浏览器启动器、`browser-01/summary.json`、失败截图、原始输入和几何错误产物、`decision.json`，以及 `stopped-draft/` 四文件副本与 SHA-256 清单。

实现补丁 SHA-256：`0ea2d4ab9503ea97eee828736cc27e09c7de65f10dc9ad7354c09a4924ac8890`。这些实现/检查改动留在 main 工作区，**未提交、未发布**；后续接手必须核对该草稿，不得当成干净基线或覆盖回滚。原有 `PBR/` 保持原状。

偏离任务书：没有功能范围或复跑偏离；按明示停止分支，仅作停止文档提交，§11.7 的 fix/截图 06/预览发布尚未执行。浏览器使用专用端口及归档内 Projects/TEMP，沿用前轮隔离方式。翻译批量编辑曾因语言块边界断言在写入前退出，随后修正编辑指令完成；这不是 npm 或浏览器重跑。发布前查得 `ui-preview` 为 `fc35755a89e6c6eafcb1fa5d3ce1e531df490087`，本轮保持不变。停止文档的推送结果另记 `stop-publication.json` 及交付回报。

下一步等待架构师或用户对本次几何失败及上述静态风险的裁定。没有自行改变默认值、分类、填充率、求解器或服务，没有开始 Y2-2。

### 11.9 架构师裁定：几何停止与续做（2026-12-09）

- 依据 `main @ 1874032`。**停止正确**：没有调默认值、没有重试，记录完整。
- **原因在任务书**：
  - 两支纱的填充率都按分类 OTHER 取了 0.5。FT-3-1d 用的 SOP 参考值里，氨纶填充率是 1（实心）。0.5 使氨纶的有效直径约为参考值的 1.41 倍（约 0.048 → 0.068 mm）。
  - 结果是第 1 次几何的最大段应变为 0.0863，超过 0.08，判为 `YARN_LENGTH_TOO_SHORT`。同样 2.3 mm/针，FT-3-1d 第 1 次只有 0.064。
  - §11.2 只补了线密度和纤维密度，没有补填充率。架构师起草时已看到这个风险，却没有处理，是架构师的疏漏。
- **裁定**（架构师定，可推翻）：
  1. **填充率按用途默认**：
     - `ROLE_DEFAULTS` 两项各加 `packingFraction`：主纱 0.5，添纱 1。
     - 一支纱的线密度取了用途默认（即用户没填线密度）时，如果用户也没填填充率，填充率同样取用途默认，`source` 为 `yarnLibrary.roleDefault`。
     - 用户填了线密度的纱，填充率照旧按分类取，不变。这类纱以前就能出图，所以已有的出图结果都不受影响，签名与配方版本仍不改。
     - 这样，什么都没填的 SOP 取到的参数与 FT-3-1d 的 SOP 参考值相同；唯一差别是主纱纤维密度 1.2 对 1.2024。
  2. **下拉框**：§10.4 提的问题与 §11.8 静态复核提的风险一起处理。
     - 两个 `<select>` 的每个 `<option>` 改用 `.selected=${live(value === 当前值)}`，替代 §11.1 第 4 条的 `?selected`；`<select>` 上不绑定 `value`。
     - 这样首次渲染正确；用户手动改过之后，程序重设初值（新建或打开项目）也能正确显示。
  3. **文字**：`yarnLibrary.physicalPropertiesHelp` 改为“没填的项出图时取假设值（按分类，或按主纱 / 添纱），都未经实测。填上实测值会更准。”四种语言都改。
- **续做**：
  1. 在草稿上改 `src/domain/fabricBakeInput.js`、`src/views/fabricTextureWorkbench.js`、`src/i18n/translations.js`。
  2. 在 `scripts/validate-fabric-bake-service.mjs` 的同一个检查（§11.3 所说的第 143～156 行一段）里，补三条断言：
     - 什么都没填的添纱：填充率为 1，`source` 为 `yarnLibrary.roleDefault`；
     - 什么都没填的主纱：填充率为 0.5，`source` 为 `yarnLibrary.roleDefault`；
     - 填了线密度、没填填充率的 OTHER 纱：填充率为 0.5，`source` 为 `yarnLibrary.assumedDefault`（不变）。
  3. 各运行一次：`validate:fabric-bake-service`、`validate:yarn-library-service`、`validate:fabric-yarn-length-size`、`validate:i18n`、`npm run build`。`validate:project-session-ui` 不受影响，不重跑。
  4. **本机**：同 §11.4 的配置，重做第 1～3 项，出图一次。
     - 第 2 项出图前多核对一件事：先把来源改成“估计”，再点“新建”，新项目的“来源”要显示“工艺卡推导”（读 `select.value` 与可见文字）。然后重新打开 `public/current-SOP.knitscape`，接着出图。
     - 第 3 项：成功时记录推出的横密 / 纵密，与 FT-3-1d 2.3 mm/针的 20.33 / 40.04 比较。比较结果只记录，不设门槛。
     - 几何再失败：照实记录后停下，与 §11.6 第 4 条相同。
  5. §11.4 第 4～6 项照做。第 4 项“默认物性”一行里，两支纱的括号内都应列出线密度、纤维密度、填充率三项。
- **停下点**：照 §11.7，执行记录写在 §11.10。
- **停止条件**：§11.6 照旧适用。改动范围仍是 §11.5，“续做”第 2 条所说的检查改动算在 §11.3 允许的那一段里。

### 11.10 续做记录（Codex 填写）


**2026-12-09：按 §11.9 续做，本机一次出图及 §11.4 第 1～6 项通过。** 两次几何迭代后完成贴图和两面预览；推出横密 / 纵密为 20.35128497710235 / 40.07222041951569，页面显示 20.35 / 40.07。按 §11.7 作一个 `fix` 提交并推送 main，再从本提交构建并更新 ui-preview；发布提交号另记本轮 `publication.json` 与交付回报。随后停下等架构师审查及用户试用，不开始 Y2-2。

#### 接收、上一轮判定与本轮改动

- 接手 `main @ 1874032d49ea6ec6213a02c6efd9b9bde174a7e8`；已跟踪改动恰为 §11.8 的四个实现/检查文件。重新导出的补丁 SHA-256 为 `0ea2d4ab9503ea97eee828736cc27e09c7de65f10dc9ad7354c09a4924ac8890`，与停止时一致。
- 新附件 SHA-256：`9ff8df30d276c212ff94b4fbe04446a29f5348ffdcd134f1163055171bcd0be8`，与用户转达值一致。原件移至 `defaults-2026-12-09/`，原文逐字追加为 §11.9 与本节标题，核对一致。架构师对旧失败原因的分析保留为裁定原文，本轮以下记录只陈述实际观察。
- 先读取上一轮 `decision.json` 的 `YARN_LENGTH_TOO_SHORT`，将按新裁定续做的判定写入 `resume/preflight.json`，之后才修改草稿和开始新运行；没有覆盖或改写旧失败记录。
- 相对保留草稿，仅按 §11.9 增加用途填充率：主纱 0.5、添纱 1；只有线密度用角色默认且填充率非用户输入时才应用。用户填写的填充率始终优先；已填线密度的纱沿用分类填充率。`yarnPhysicalProperties.js`、签名、配方版本、项目格式及服务均未改。
- 两个下拉框的 option 改用 `.selected=${live(...)}`，select 不绑定 value；四种语言只续改 `yarnLibrary.physicalPropertiesHelp`。原 §11.3 检查段补齐三项填充率断言，没有新增检查脚本或改其他期望。
- 只读代码复核通过，原来源下拉框重置风险已在代码层面解决；本轮另做了下表的实际 UI 验证。所有源码在检查、浏览器运行、提交前核对时保持一致。原截图 01～05 哈希保持不变。

#### §11.9 指定检查（本轮各一次）

| 命令 | 结果 |
| --- | --- |
| `npm run validate:fabric-bake-service` | 退出 0，19/19；包括三种指定填充率情况与缺库引用 |
| `npm run validate:yarn-library-service` | 退出 0，6/6 组 |
| `npm run validate:fabric-yarn-length-size` | 退出 0；元数据 20/20、几何/尺寸/服务替身检查通过 |
| `npm run validate:i18n` | 退出 0 |
| `npm run build -- --outDir <本轮归档>/build/site` | 退出 0；仅有既有 `yarnLibrary.js` 静态/动态导入分块提示 |

`validate:project-session-ui` 按裁定没有重跑，其 §11.8 的 17/17 是上一轮结果。`scripts/` 与 `tools/` 的报缺依赖搜索仍未发现需扩大改动的检查；底层 `resolveYarnPhysicalProperties` 的 missing 断言保持原义。未跑全量 validate。推送后的发布构建是 §11.7 明确要求的另一次构建，独立存日志，不冒充上表这一次。

#### 本机验收：`resume/browser-02`

与前轮同一 Vite 服务链、端口 5180、Chrome 1600 × 1000、zh-CN，显式设置 `KNITSCAPE_BLENDER=D:/blender/blender-5.0.0-windows-x64/blender.exe`。Projects、TEMP/TMP、完整出图产物仍放在本轮外部归档。输入继续使用未改动的 `public/current-SOP.knitscape`，SHA-256 `5d63412da9ca4b8e95961d713af41beb614f27b6cc3647030861968b62cb6fb4`；其中三支库记录均为 OTHER、三项物性为空，实际分配的是 N6/W(6040) 与 20D裸氨纶。

| §11.4 项 | 实际结果 |
| --- | --- |
| 1 打开项目 | 通过实际“项目 → 打开其他文件…”打开原始 SOP；完成新建来源检查后，再从同一入口打开同一原包。没有修改包或填入物性。 |
| 2 出图前 | 首次来源为 `processCard / 工艺卡推导`；横密比例 22.6、纵密比例 44.5，无单位、无“路密”、无缺物性提示，出图按钮可用。先选“估计”，读数 `estimate / 估计`；确认新建后为 `processCard / 工艺卡推导`；再次打开 SOP 后仍一致。等待覆盖实际导入结束、纱线表 `data-pending=false`（新建后没有机器计算时仅等 DOM 渲染稳定）、Blender 环境返回和 DOM 静止。 |
| 3 出图一次 | 通过。任务 `5486bcfa427356c48dc8b509a7b4b784`，仅 1 次 POST，几何运行 2 次，五个阶段全部 done。服务用时 **445.799 秒**；页面显示“出图完成，用时 447.3 秒”；点击到签名 current、图片解码完成及 DOM 稳定为 **448.024 秒**。Blender 5.0.0，GPU / OPTIX，未回退 CPU。 |
| 4 出图后 | 通过。“默认物性”显示“N6/W(6040)（线密度、纤维密度、填充率）、20D裸氨纶（线密度、纤维密度、填充率）”；与结果中两支纱全部三项 `sources=yarnLibrary.roleDefault` 一致。“不包含”显示中文指定句子；统计只有横密、纵密、单元 W × H，没有“输入对照”。 |
| 5 纱线库 | 实际进入纱线库并选中 N6/W(6040)，线密度输入值仍为空，placeholder 为“出图时取默认”。默认准备未回写纱线字段。 |
| 6 截图 06 | [06-defaults-details.jpg](archive/ft3-2b-fabric-page-2026-12-08/06-defaults-details.jpg)，1600 × 1000，194,740 字节；已亲自查看，正面面料预览、完整技术详情、侧栏两项比例均可见。SHA-256 `1f1ec00b282b68926a86e509d97b6493a7803b761e8d75150058e5117f805c7f`。 |

签名为 current；结果生成于 `2026-12-09T02:59:54.656Z`（10:59:54，Asia/Shanghai）。验收在提交前执行，生成器如实记录 `1874032...-dirty`；对应四个源码的 SHA-256 在 `static-review.json` 中冻结，提交前再次核对相同。浏览器无 pageerror；控制台只有 Lit 开发模式提示与已裁定允许的自动 favicon 404。专用浏览器及开发服务已关闭。

按裁定与 FT-3-1d 的 **已四舍五入参考值** 比较，仅记录、不设验收门槛：

| 项 | 本轮模型推出值 | FT-3-1d 2.3 mm/针参考 | 本轮减参考 |
| --- | ---: | ---: | ---: |
| 横密，纵行/cm | 20.35128497710235 | 20.33 | +0.021284977102 |
| 纵密，横列/cm | 40.07222041951569 | 40.04 | +0.032220419516 |

单元 W × H 为 1.9654778577866128 × 1.9963954870102223 mm；几何 `rhoSeg=0.9653011863158611`、`rhoOwn=0.9773573553523793`、最大段应变 `0.06718985796212992`，主纱残差范围 `-0.0023445559914296865` 至 `0.004485978054552531`。比例 22.6 : 44.5 与主纱目标 2.3 mm/针均沿用指定 SOP。密度、尺寸、应变及残差为这组输入下的模型计算值；适用状态不含氨纶织后回缩，不是实测成品结论。

#### 本轮实际默认物性及来源

| 纱线 | 线密度 tex | 纤维密度 g/cm³ | 填充率（无量纲） | Source / 推导与适用状态 |
| --- | ---: | ---: | ---: | --- |
| N6/W(6040) | 8 | 1.2 | 0.5 | 三项均为 `yarnLibrary.roleDefault`；SOP 主纱质量比参考约值，密度同 FT-1 参考，填充率依 §11.9 / FT-3-1d；仅为出图几何假设，未经实测 |
| 20D裸氨纶 | 2.22 | 1.21 | 1 | 三项均为 `yarnLibrary.roleDefault`；20D/9 近似参考，密度同 FT-1 参考，填充率依 §11.9 的实心添纱参考；仅为出图几何假设，未经实测 |

六项参数 description 均保留对应 main/companion 的 `not measured` 标记。用户输入和分类值的优先条件按裁定保留；原始库分类未改。真实物性仍未由本次出图获得实测确认。

#### 运行计数、归档与偏离

本轮新增 1 次浏览器启动、1 次出图请求、2 次几何迭代、1 次成功出图，0 次无效/中断/重跑；四项检查和检查构建各一次。§11.8 的一次失败出图、一次几何运行和全部检查记录保留，未改写为成功；两轮合计 2 次出图请求、3 次几何运行，分别为旧失败 1 次和本轮成功的 2 次迭代。

本轮归档：`C:/Users/liuchen/Documents/KnitScape/archives/ft3-blender-page-2026-12-05/FT-3-2b/defaults-2026-12-09/resume/`。包含 `preflight.json`、`checks.json` 与日志、`static-review.json`、一次性浏览器启动器、`browser-02/summary.json` / `completed-job.json` / 截图，以及 `browser-02/kept/5486bcfa427356c48dc8b509a7b4b784/` 的原始输入、job 参数、几何结果、贴图、两面预览和各阶段日志。发布构建、提交/推送及远端核对另存本目录。

本轮没有功能范围或验收偏离。原有 `PBR/` 未改动、未暂存；测试启动器、临时文件与产物均未进入仓库提交。按 §11.7 逐文件暂存，一个 fix 提交后立即推送 main，再由该提交构建发布 ui-preview；发布结果见外部 `publication.json` 和最终回报。到此等待架构师审查及用户试用。

### 11.11 架构师审查（2026-12-09）

- 依据 `main @ c9a84e1`、`ui-preview @ 1782129`。**结论：FT-3-2b-1 通过。** FT-3-2b 连同 FT-3-2b-1 的实现都已接受。用户试用中提出的问题并入 FT-3-2c（`docs/FT3_2C_PROJECT_FOLDER_TASK.md`）；FT-3-2c 通过、用户在 CLO 里试过贴图包后，FT-3-2b 一起结案。
- **架构师自己核对的**：
  - `git diff 496660e c9a84e1`：代码与检查只改 4 个文件，都在 §11.5 内。
  - `fabricBakeInput.js`：
    - 主纱按 `feed.yarns[0]` 判定；线密度、纤维密度缺失时取 `ROLE_DEFAULTS`。
    - 只有线密度取了用途默认、填充率又不是用户填写时，填充率才取用途默认；用户填写的值与分类默认值照旧优先。与 §11.2、§11.9 一致。
    - `problems` 只剩不在纱线库一种。
  - `validate-fabric-bake-service.mjs` 只改 §11.3 / §11.9 所列的两处。
  - 页面：
    - 按纱长时，两行标题为“横密比例 / 纵密比例”，不带单位；初值 22.6 / 44.5。
    - 两个下拉框改为 `<option .selected=${live(...)}>`；“输入对照”只在来源为“实测”时显示。
    - “不包含”一行改用 i18n 文字；新增“默认物性”一行；README 两句改为“纵密 … 横列/cm”。
  - ui-preview 静态复核（云端，对未知路径回 404 的静态服务）：
    - 侧栏显示“横密比例 22.6 / 纵密比例 44.5”，页面里没有“路密”。
    - “来源”首次显示“工艺卡推导”；手动改成“估计”后点“新建”并确认，又恢复为“工艺卡推导”（同时核对了 `select.value` 与可见文字）。
    - 控制台只有两个 404。
  - 看过截图 06：推出 20.35 / 40.07，单元 1.965 × 1.996 mm，ρseg 0.965、ρown 0.977、最大段应变 0.067，几何 2 次。
- **以执行方为准**：四项检查与两次构建；本机用默认物性出图成功（445.8 s）；改“估计”后新建的复核；纱线库没有被回写。
- **用户试用中发现、并入 FT-3-2c 的问题**：
  1. 出图失败只在状态行小字提示，用户以为“啥都没有”。架构师在云端复现：SOP 改排针 1214 后按纱长出图，第 2 次几何报 `YARN_LENGTH_NOT_CONVERGED`（`allowanceOutOfRange`，系数 0.914～1.311）。原因是各路自然耗纱差 −20%～+15%，而各路工艺纱长都是 23 cm/100 针。改按横密纵密 21.33 / 42.0 后，几何通过。
  2. Blender 一行一直显示“正在读取…”：`environmentRequested` 只查一次，失败时错误写进当时的 controller，之后既不显示也不重查。
  3. 便携版 Blender 要用户自己设环境变量，用户希望在页面里设路径。
  4. 用户不知道横密、纵密该怎么填。
  5. 用户分不清图是哪个排针出的，希望技术详情里能看到排针和三角。

