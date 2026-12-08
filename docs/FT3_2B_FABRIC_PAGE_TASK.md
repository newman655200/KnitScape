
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
