
# FT-3-1c 任务书：本机服务（出图接口、等价对照、项目存取接口）与面料预览调亮

- 起草：架构师（Claude），2026-12-06；依据 `main @ e2d9db7`（代码同 `9472d77` FT-3-1b）。
- 依据的裁定：`docs/FT3_0_INVENTORY_TASK.md` §8.4 第 1、5、8、9 条；`docs/FT3_1A_FABRIC_PREVIEW_TASK.md` §8.3 第 2 条；`docs/FT3_1B_FORMAT_YARN_PROPS_TASK.md` §2.3（`generator`、`faces`、`geometrySummary` 的内部字段由本任务定）。
- 授权：一个 `feat` 提交，改动限于 §9；全量 `npm run validate`（53 → 54）与 `npm run build` 通过；在本机（有 Blender 的那台电脑）完成 §8 的验证并把小体积结果提交进归档；停下等架构师审查。执行约定见 `AGENTS.md` §9。
- 本步**不做**：任何页面改动（面料纹理页、顶栏、保存对话框、项目管理都在 FT-3-2a / 2b）；公共纱线库（Y2）；CLO 贴图包导出；不更新 ui-preview；不做浏览器验收。

## 1. 要达到的结果

1. 用 `npm run dev`（含一键启动）打开时，开发服务器多出一组只给本机用的接口：出图（§3）与项目存取（§6）。正式构建（`npm run build`）的产物与改动前**逐字节相同**。
2. 出图接口收到当前项目和尺寸后，在本机依次跑结构几何、Blender 两面贴图、两面面料预览，返回可直接写进 `fabricTextureBake` 的结果（§3.5）。
3. 同一台电脑上，经接口出的图与命令行出的图按 FT-3-0 §8.4 第 1 条的口径一致（§8.2）。
4. 面料预览按 FT-3-1a §8.3 第 2 条调亮（§5）。

## 2. 本机服务总则

### 2.1 位置与加载

- 服务代码放在新目录 `tools/local-service/`（Node，ESM），由 `vite.config.js` 里新增的一个插件挂上：`apply: "serve"`，在 `configureServer` 里直接 `server.middlewares.use(...)`，使它排在 Vite 内部中间件之前。`base: "./"` 与 `build` 设置不变。
- **插件加载与 `configureServer` 不得有副作用**：不建目录、不写文件、不启动子进程、不查找 Blender、不读项目；服务模块在第一次收到 `/api/` 请求时才 `import()`。理由：约 20 个现有检查用 `createServer()` 加载本配置（中间件模式），不能因此变慢或留下文件。
- `server.watch.ignored` 加入 `Projects` 文件夹（§6.1），避免保存大文件触发监视。
- 浏览器端代码（`src/` 中被页面引用的部分）本步不改；新增的共享纯函数文件 `src/domain/fabricBakeInput.js`（§4）不得被任何页面模块引用，也不得使用 Node 专有 API（只用 `globalThis.crypto.subtle`、`TextEncoder`），以便 FT-3-2b 在页面里复用。

### 2.2 安全

- 只处理路径以 `/api/` 开头的请求，以及把对 `/Projects/` 开头路径的请求一律回 404（Vite 4 默认允许任意来源跨域读取开发服务器上的文件，项目文件夹在仓库目录里）。
- `/api/` 请求必须同时满足，否则 403 `FORBIDDEN`：
  - 连接来自本机（`req.socket.remoteAddress` 为 `127.0.0.1`、`::1` 或 `::ffff:127.0.0.1`）；
  - `Host` 为 `127.0.0.1:<端口>` 或 `localhost:<端口>`（端口为服务器实际监听端口）；
  - 若有 `Origin`，必须是 `http://127.0.0.1:<端口>` 或 `http://localhost:<端口>`；
  - 带请求头 `X-KnitScape-Api: 1`。来自其他来源的 `OPTIONS` 预检回 403。
- 请求体流式写入磁盘，上限 2 GiB（与项目包上限相同），超出回 413 `PAYLOAD_TOO_LARGE` 并删除已写部分。
- 子进程一律 `spawn(可执行文件, 参数数组, { shell: false, windowsHide: true })`；不接受 `.cmd` / `.bat`。

### 2.3 响应格式

- 成功：JSON（UTF-8）或二进制。失败：`{ "error": { "code", "message", "details"? } }`，`message` 用英文，页面按 `code` 翻译（FT-3-2）。本任务用到的 `code` 全部列进 §12，每个注明 HTTP 状态。
- `GET /api/service` → `{ service: "knitscape-local", apiVersion: 1, projectsDirectory }`（绝对路径，只用于页面显示）。不查 Blender，立即返回；页面用它判断有没有本机服务。

## 3. 出图接口 `/api/fabric-bake/*`

### 3.1 Blender 查找

- `GET /api/fabric-bake/environment` → `{ available, blender: { path, version } | null, candidates: [{ path, source, ok, reason }] }`。
- 顺序（FT-3-0 §8.4 第 9 条）：环境变量 `KNITSCAPE_BLENDER` → `PATH` 各目录下的 `blender.exe`（非 Windows 为 `blender`）→ 常见安装目录（Windows：`%ProgramFiles%\Blender Foundation\*\blender.exe`、`%ProgramFiles(x86)%\...`、`%LOCALAPPDATA%\Programs\Blender Foundation\*\blender.exe`，同一目录下按版本号从高到低）。
- 每个候选运行 `--version`：15 秒内退出码 0、第一行匹配 `^Blender (\d+)\.(\d+)` 且版本 ≥ 4.2 才接受；取第一个通过的。每次请求重新检查（不缓存）；出图任务开始时也重新检查一次。
- 本机路径只出现在这个接口的返回里，不写进项目、不写进 `fabricTextureBake`。

### 3.2 建任务

- `POST /api/fabric-bake/jobs?wpc=<数>&cpc=<数>&source=<measured|processCard|estimate>&pxPerMm=<400|200>`，请求体为 `.knitscape` 包字节（页面以后用 `createProjectPackage` 生成，不含出图结果）。
- 同步做完下列检查，任何一条不过就直接回错误、删除本次的任务目录；除第 8 条的 Blender `--version` 外不启动子进程：
  1. 已有任务在跑 → 409 `BAKE_BUSY`。
  2. 参数：`wpc`、`cpc` 为 (0, 200] 内有限数，`source` 与 `pxPerMm` 在所列值内 → 否则 400 `INVALID_BAKE_OPTIONS`。
  3. 包写入任务临时目录 `os.tmpdir()/knitscape-bake-<任务 id>/input.knitscape`，用 `fs.openAsBlob` + 现有 `readProjectPackage` 校验 → 失败回 400 `INVALID_PROJECT`（原错误带 `code` 时放进 `details.code`，例如 `PROJECT_NEEDS_NEWER_VERSION`）。
  4. 包里有 `fabricTextureBake` → 400 `BAKE_INPUT_HAS_RESULT`。
  5. `prepareFabricBakeParameters`（§4.1）报告缺物性 → 400 `YARN_PROPERTIES_MISSING`，`details.yarns = [{ yarnId, name, missing: [...] }]`。
  6. 用现有 `prepareStructureInput` 预检组织（只做这一步，不跑几何）→ 抛错回 400 `UNSUPPORTED_STRUCTURE`，`details.code` 为原 `code`（如 `UNSUPPORTED_FEED_YARNS`、`NEEDLE_WITHOUT_KNIT`）。
  7. 按 `W = m·10/wpc`、`H = n·10/cpc` 与 `pxPerMm` 估算单面像素数，超过 4,000,000 → 400 `BAKE_IMAGE_TOO_LARGE`，`details` 给出估算宽高。（暂定值；SOP 400 px/mm 约 0.51 MP，loose 约 1.83 MP。）
  8. Blender 不可用 → 503 `BLENDER_NOT_FOUND`。
- 全部通过后释放上一个已完成任务的结果（§3.4），回 202 `{ id, signature }`（`signature` 见 §4.2），任务在后台开始。任务 id 为 32 位十六进制随机数。

### 3.3 任务阶段（同一时间只跑一个任务）

| 阶段 | 做什么 | 超时 |
|---|---|---|
| `geometry` | 子进程 `node tools/local-service/<结构导出入口> --job <任务目录>/job.json`（§4.3），输出 `<任务目录>/structure/` | 30 min |
| `bake` | `blender -b --factory-startup --python-exit-code 1 -P tools/blender/bake_knit_texture.py -- --in <任务目录>/structure --out <任务目录>/bake --px-per-mm <400/200> --samples 256 --device GPU` | 30 min |
| `previewFace` | `... -P tools/blender/render_fabric_preview.py -- --in <任务目录>/structure --out <任务目录>/preview --view oblique --size-mm 20 --face technicalFace`（其余用脚本默认值：1600 × 1200、128 采样、GPU） | 20 min |
| `previewBack` | 同上，`--face technicalBack` | 20 min |
| `packaging` | 校验输出、组装结果（§3.5） | — |

- 子进程工作目录为仓库根目录，脚本路径用绝对路径；每个子进程的 stdout / stderr 原样存进任务目录。
- **是否完成**：退出码 0，且对应元数据文件存在、可解析（`bake/metadata.json` 含两面；预览元数据 `status` 为 `complete` 或 `memory-limit-exceeded`，后者照常采用并记录），且 §3.5 需要的每个 PNG 存在、PNG 签名正确、宽高与元数据一致。不看目录是否存在（FT-3-0 §8.4 第 9 条）。
- **GPU 退回 CPU**：某个 Blender 阶段失败且其输出含 `--device GPU requested but no supported Cycles GPU was found` 时，该阶段以 `--device CPU` 重跑一次，之后各阶段都用 CPU，并记 `generator.deviceFallback = true`。其他失败不重试。
- **进度**：`GET /api/fabric-bake/jobs/:id` → `{ id, state: running|done|failed|cancelled, stage, stages: [{ name, state: pending|running|done|failed|cancelled, startedAt, seconds }], elapsedSeconds, signature, error?, result? }`。`bake` 阶段另给 `facesDone`（按 stdout 的 `BL0_FACE_COMPLETE` 计）。
- **失败**：`GEOMETRY_FAILED`（`details`：`stopCondition`、`rhoSeg`、`S`，由结构导出入口写 `error.json` 给出）、`BLENDER_FAILED`（`details`：阶段、退出码、stderr 末 40 行）、`OUTPUT_INVALID`（`details`：哪一项检查没过）、`TIMEOUT`（`details`：阶段）。
- **取消**：`DELETE /api/fabric-bake/jobs/:id`，任务在跑时结束整棵进程树：Windows 用 `taskkill /PID <pid> /T /F`，其他系统以独立进程组启动（`detached: true`）并 `process.kill(-pid, "SIGKILL")`；等根进程退出（最多 10 秒）后删除任务目录，状态 `cancelled`。

### 3.4 临时文件

- 失败、取消：立即删除任务目录。完成：保留到页面 `DELETE` 该任务、下一个任务建立、完成后满 60 分钟、或开发服务器关闭（`httpServer` 的 `close` 与进程 `exit` 时同步结束在跑的进程树并删除目录），以先到者为准。
- 诊断用环境变量 `KNITSCAPE_BAKE_KEEP_DIR`（绝对路径，必须在仓库外，否则忽略并在日志里说明）：任务进入任何终态时，删除前把整个任务目录复制到 `<该目录>/<任务 id>/`。§8 的验证要用它；默认不设。
- 测试注入（Blender 查找、几何子进程命令）只能通过服务工厂函数的参数传入，不能经 HTTP 或环境变量开启。

### 3.5 结果

- 完成后 `result.fabricTextureBake` 为一个完整对象，只有 `assets` 的值与项目里的格式不同：
  - `signature`：§4.2；`cell`：`{ wpc, cpc, source }`（请求原值）；`pxPerMm`；`generatedAt`：完成时刻 ISO 字符串。
  - `generator`：`{ name: "KnitScape FT-3 Blender bake", recipeVersion, repositoryCommit, generatorVersion, blenderVersion, device: { type, backend }, deviceFallback, bake: { samples: 256, kb: 0.002 }, preview: { view: "oblique", sizeMm: 20, width: 1600, height: 1200, samples: 128 } }`。`generatorVersion` 沿用 `textureGeneratorVersion()` 的写法（有未提交改动时加 `-dirty`）。
  - `faces.<面>`：`{ width, height, pixelPitchMm, heightRangeMm, displacementAmountMm, preview: { anyRGBChannel255PixelRatio, memoryWithinLimit } }`，`displacementAmountMm = heightRangeMm[1] − heightRangeMm[0]`，其余取自两份元数据。
  - `geometrySummary`：`{ W, H, m, n, S, kb, stopCondition, rhoSeg, rhoOwn, maxSegmentStrain, yarnCount, sampleCount, yarns: [{ yarnId, name, roles, tex, fiberDensity, packingFraction, diameterMm, sources: { tex, fiberDensity, packingFraction } }] }`。
  - `assets`：每面 `baseColor`、`normal`、`normalDirectX`、`height`、`roughness`、`ambientOcclusion`（Blender 输出名 `ao`）、`opacity`，加 `preview_<面>`，共 16 项；值为 `{ mimeType: "image/png", byteLength, sha256, url }`，`url` 指向 `GET /api/fabric-bake/jobs/:id/files/<资产键>`（只认这 16 个键）。`yarnId`、`classId` 与 Blender 的 EXR 不回传。
- 页面以后把每个 `url` 取回、登记进 `yarnAssetRegistry` 并换成 `assetRef` 后，整个对象必须能通过 FT-3-1b 的校验并经 `createProjectPackage` / `readProjectPackage` 往返（§7 检查）。

## 4. 共享纯函数与参数化结构导出

### 4.1 `prepareFabricBakeParameters({ project, size })`（`src/domain/fabricBakeInput.js`）

- 只看实际分配到各路的纱线（按路、槽的先后去重）。每支纱用 `resolveYarnPhysicalProperties` 取生效值；`tex` 或 `fiberDensity` 为 `missing`，或纱线不在纱线库里，记入 `problems`（`missing` 取 `linearDensity`、`fiberDensity`、`notInLibrary`）。
- 返回 `{ size, yarnParameters, materialColors, problems }`，前两项直接是 `prepareStructureInput` 要的记录：
  - `size.wpc / cpc`：`{ value, source, description }`，`source` 映射 `measured → measured`、`processCard → processCardDerived`、`estimate → userEntered`；`description` 分别写 “Measured density entered by user”“Process-card-derived density entered by user; not measured”“User estimate; not measured”。
  - `yarnParameters[yarnId]`：`tex`、`densityGPerCm3`、`phi0`，各为 `{ value, source, description }`；`source` 为 `yarnLibrary.user` 或 `yarnLibrary.assumedDefault`，`description` 写明“纱线库填写，测量方式未记录”或“按分类 <C> 的假设值（FT3_1B §3.2），未实测”（英文）。
  - `materialColors[yarnId]`：该纱 `color`，没有为 `null`。
- 不改 `scripts/lib/fabric-geometry-review.mjs` 的 SOP 固定参数，也不引用它。

### 4.2 `computeFabricBakeSignature({ project, registry, size, pxPerMm })`（同一文件，异步）

- 结果为 `"fb1-"` + SHA-256 十六进制，输入是下列对象的规范 JSON（对象键按 UTF-16 码元升序递归排序、数组保持顺序、数字用 `JSON.stringify`、无空白）的 UTF-8 字节：
  `{ recipe: FABRIC_BAKE_RECIPE_VERSION, pxPerMm, size: { wpc, cpc }, needleArrangement, singleJerseyCamProgram, yarns }`。
- `yarns`：实际分配到各路的纱线记录，按 `String(id)` 排序；每条去掉 `name`、`createdAt`、`updatedAt`；`pbr` 去掉 `previewDataUrl`，其中凡是带 `assetRef` 的对象（含 `original`）去掉 `assetRef`、`fileName`、`byteLength`，加 `sha256`（该资产字节的 SHA-256）。
- `FABRIC_BAKE_RECIPE_VERSION = 1`，导出为常量；以后改出图或预览脚本中影响像素的设置时加 1（写进文件注释）。
- 有意不计入：`size.source`、纱线名称与时间戳、未分配的纱线、预览针数行数、机号。

### 4.3 结构导出入口（`tools/local-service/` 下新文件）

- 输入 `job.json`：`{ projectFile, size, yarnParameters, materialColors, kb: 0.002, outputDirectory }`。流程：现有 `readStructureTextureProject(projectFile)` → **只在这里**改材质颜色（该纱有 `baseColor` 图时不变；没有时用 `materialColors[yarnId]`，为 `null` 则保持现有 `#C08A5A`）→ `buildStructureGeometry({ project, size, yarnParameters, options: { kb } })` → 现有 `buildStructureExport` → 现有 `writeStructureExport`。
- `source` 写 `{ repositoryCommit, generatorVersion, generatedAt, generator: "KnitScape FT-3-1c bake service structure export", formatVersion: 1, case: "project", kb, projectFile: "input.knitscape" }`，不写本机绝对路径。
- 几何不通过（`buildStructureExport` 的三个门槛）时写 `error.json` 并以非 0 退出，不出图（FT-3-0 §8.4 第 5 条）。
- 另写 `summary.json`：与现有 CLI 打印的摘要同样的字段，供 §3.5 组装 `geometrySummary`。
- `scripts/export-structure-centerlines.mjs`、`scripts/lib/*` 不改，现有 CLI 与检查的输出逐字节不变。

## 5. 面料预览调亮（只改 `tools/blender/render_fabric_preview.py`）

1. 按 FT-3-1a §8.3 第 2 条：在同一套灯光与曝光下，对每支被分配的纱线渲染一块正对主光的平面，颜色等于该纱贴图的平均色（`materialParameters.averageColor`；没有贴图用该纱 `fallbackColor`；两者都是 [0, 1] 的 sRGB 值，目标编码值 = 四舍五入(255 × 值)），粗糙度 0.8，无法线贴图；平面中央区域（去掉四周各 10% 宽度）的平均 sRGB 编码值，各通道与目标相差 ≤ 10 级。
2. 灯光、曝光、底板颜色等设置写成脚本内常量，**不按项目自动调整**；正反两面相同。改后的值写进预览元数据。
3. 新增参数 `--calibrate`：输出上面的平面测量（每支纱：目标、实测、各通道差）与底板测量（第 4 条），不出面料预览图；与正常模式共用同一套灯光与曝光代码。
4. 底板：孔区像素 = 该面预览中相机光线（像素中心）先击中底板的像素；底板亮度 = 同一相机、灯光、曝光下去掉纱线只渲染底板时，这些像素的平均亮度。亮度 = sRGB 编码值按 0.2126 / 0.7152 / 0.0722 加权。报告孔区像素数、两者平均亮度与比值。
5. 过曝占比（现有 `clipping`）≤ 0.5%；与第 1 条冲突时以第 1 条为准，照实报告，不再另调。
6. 不改 `bake_knit_texture.py` 及其输出；FT-3-1a 的归档样图不重做。

## 6. 项目存取接口 `/api/projects/*`

### 6.1 目录与名称

- 项目文件夹：仓库根目录下 `Projects/`；环境变量 `KNITSCAPE_PROJECTS_DIR`（绝对路径）可替换，检查与验证一律用替换后的临时目录。文件夹在第一次写入时创建；不存在时列表为空。`.gitignore` 加 `/Projects/`。
- 只操作该文件夹**直接下层**的 `*.knitscape` 文件（扩展名不区分大小写）；`已删除/` 子文件夹与以 `.` 开头的文件不列出。
- 名称 = 文件名去掉 `.knitscape`。合法条件：去掉首尾空白后非空、≤ 120 个字符；不含 `< > : " / \ | ? *` 与码位 0～31；不以 `.` 或空格结尾、不以 `.` 开头；不是 Windows 保留名（`CON`、`PRN`、`AUX`、`NUL`、`COM1`～`COM9`、`LPT1`～`LPT9`，不区分大小写，带扩展名也算）；不是 `已删除`。解析后的路径的上一级必须正好是项目文件夹。不合法 → 400 `INVALID_NAME`。
- 同名判断不区分大小写（与 Windows 一致）；只改大小写的重命名允许。
- URL 中名称按 `encodeURIComponent` 编码。所有写操作在本进程内排队依次执行。

### 6.2 接口

| 请求 | 行为 |
|---|---|
| `GET /api/projects` | `{ projects: [...], ignoredCount }`，按修改时间从新到旧。每项：`{ name, modifiedAt, size, readable, error?, hasBake, bakeStale, thumbnail: "preview" \| "cam" \| null, camPreview }`。`readable=false` 时给 `error.code`，其余为 `null`。`bakeStale`：有出图结果时按 §4.2 重新计算签名（`size` 与 `pxPerMm` 取包里 `fabricTextureBake` 的值），与存的 `signature` 不同为 `true`。`camPreview`：`resolveSingleJerseyOperations` 的结果，最多 64 × 64 格，算不出为 `null`。按（路径、修改时间、大小）缓存。 |
| `GET /api/projects/:name` | 文件字节；不存在 404 `PROJECT_NOT_FOUND`。 |
| `PUT /api/projects/:name[?overwrite=1]` | 请求体为包字节，先写同目录临时文件（`.` 开头），用 `readProjectPackage` 校验，不过回 400 `INVALID_PROJECT` 并删临时文件；同名已存在且没带 `overwrite=1` → 409 `PROJECT_EXISTS`，`details: { name, modifiedAt, size }`；通过后改名到目标（原子替换）。回 `{ name, modifiedAt, size }`。 |
| `POST /api/projects/:name/rename` | JSON `{ newName }`；目标已存在 409 `PROJECT_EXISTS`。 |
| `POST /api/projects/:name/copy` | JSON `{ newName }`（默认名由页面拟定）；目标已存在 409；以不覆盖方式复制。 |
| `DELETE /api/projects/:name` | 移到 `Projects/已删除/<名称>.knitscape`；那里已有同名时加 ` <YYYYMMDD-HHmmss>`（本地时间），仍冲突再加 `-2`、`-3`……；不真正删除。 |
| `GET /api/projects/:name/thumbnail` | 包里有 `fabricTexture/preview_technicalFace.png` 时，回缩到 320 × 240（盒式平均，保持比例居中）的 PNG；没有回 404 `THUMBNAIL_NOT_AVAILABLE`。用仓库现有的 PNG 编解码；按（路径、修改时间、大小）缓存。 |

## 7. 检查（`validate:fabric-bake-service`，53 → 54；不需要 Blender，在 Windows 与 Linux 都能跑）

1. **插件无副作用**：把 `KNITSCAPE_PROJECTS_DIR` 指向一个不存在的临时路径，用 `createServer()` 加载本配置（中间件模式）后关闭：该路径仍不存在、系统临时目录没有新的 `knitscape-bake-` 目录。
2. **HTTP 守卫**：在 `127.0.0.1:<随机端口>` 起开发服务器，逐条验证 §2.2：缺请求头、外来 `Origin`、外来 `Host` 各回 403，外来来源的 `OPTIONS` 回 403，`/Projects/x.knitscape` 回 404；来源地址判断写成纯函数，用表格逐例测。
3. **名称规则**：§6.1 每条合法、不合法各至少一例（含中文名、`..`、`a/b`、`CON`、`con.txt`、尾随点、130 字符）。
4. **项目存取**（临时目录）：保存、同名 409（带对方修改时间）、覆盖、非法包不落盘、只改大小写的重命名、复制不覆盖、删除进 `已删除/` 且重名加时间、`已删除/` 与 `.` 开头文件不列出；带出图结果、签名按 §4.2 算出的包 `hasBake=true`、`bakeStale=false`，改一支已分配纱线的线密度后另存 `bakeStale=true`，改纱线名称另存仍为 `false`；缩略图为 320 × 240 PNG；损坏的包列为 `readable=false`。
5. **签名**（§4.2）：同一包读入两次（`assetRef` 不同）签名相同；改已分配纱线的线密度、改一张 PBR 图的一个字节、改 `wpc`、改 `pxPerMm` 各使签名改变；改纱线名称、改未分配纱线、改 `size.source` 不变；静态检查断言 `fabricBakeInput.js` 没有 `node:` 开头的导入，也不出现 `process.`、`Buffer`、`require(`。
6. **参数**（§4.1）：五个分类与“用户填写”各一例的值与来源；缺线密度、OTHER 缺纤维密度、纱线不在库里各一例 `problems`。
7. **任务（注入替身）**：用 Node 写的替身代替 Blender 与几何子进程（替身按调用的脚本名写出小尺寸 PNG 与元数据、打印 `BL0_FACE_COMPLETE`），验证：§3.2 每条拒绝（含 `BAKE_BUSY`、`BAKE_INPUT_HAS_RESULT`、`YARN_PROPERTIES_MISSING`、`UNSUPPORTED_STRUCTURE`、`BAKE_IMAGE_TOO_LARGE`、`BLENDER_NOT_FOUND`）且这些情况下没有启动几何与 Blender 渲染子进程、任务目录已删除，被拒绝的请求不释放上一个已完成任务的结果；阶段依次推进；`pxPerMm=200` 传给 Blender；成功结果的 16 个资产可取回，替换为 `assetRef` 后经 `createProjectPackage` / `readProjectPackage` 往返，`project.json` 与条目逐字节相同；退出码非 0 → `BLENDER_FAILED`；缺元数据或 PNG 宽高不符 → `OUTPUT_INVALID`；几何替身写 `error.json` → `GEOMETRY_FAILED`；GPU 错误文字 → 该阶段以 CPU 重跑一次、`deviceFallback=true`；超时（检查里把时限注入为几秒）→ `TIMEOUT`。
8. **取消**：替身启动一个孙进程后挂起；取消后 10 秒内子、孙两个 PID 都不存在，任务目录已删除，状态 `cancelled`。
9. **现有检查**的期望值一律不改；全量 `npm run validate`（54 项）与 `npm run build` 通过。
10. **构建不变**：在仓库外的独立工作树用起点提交构建一次，与本提交的 `dist/` 比较文件列表与每个文件的字节，必须完全相同。

## 8. 本机验证（需要 Blender；新增 `npm run verify:fabric-bake-service`，名字不以 `validate:` 开头，不进 validate）

### 8.1 做法

- 在有 Blender 的本机运行（FT-3-0 那台：Blender 5.0.0、RTX 3060）；`KNITSCAPE_BLENDER` 指向实际的 `blender.exe`。开发服务器用与一键启动相同的命令，只把端口换成 5180：`npm run dev -- --host 127.0.0.1 --port 5180 --strictPort`。`KNITSCAPE_PROJECTS_DIR` 与 `KNITSCAPE_BAKE_KEEP_DIR` 指向仓库外的临时目录。
- 验证脚本按步骤分开运行（例如 `--step cli|service|compare|cancel|loose|not-found|calibrate`），每步结果先写盘、判定写下来后再启动下一步（`AGENTS.md` §9 第 2 条）。全部运行依次进行，不同时运行。
- 输入项目：`public/current-SOP.knitscape` 经现有 codec 读入，给两支已分配纱线填上与 SOP 固定参数相同的物性后另存到临时目录（N6/W(6040)：`linearDensity {8, tex}`、`fiberDensity 1.202415459`、`packingFraction 0.5`；20D裸氨纶：`linearDensity {2.22, tex}`、`fiberDensity 1.21`、`packingFraction 1`）。这段准备代码放在验证脚本里，可重复。

### 8.2 步骤与判据

1. **cli**：`npm run export:structure-centerlines -- --case reference --kb 0.002 --out <A>`；`blender -b --factory-startup --python-exit-code 1 -P tools/blender/bake_knit_texture.py -- --in <A> --out <B> --px-per-mm 400 --samples 256 --device GPU`。
2. **service**：经 HTTP 对上述项目建任务（`wpc=22.6`、`cpc=44.5`、`source=processCard`、`pxPerMm=400`），轮询到完成，取回 16 个资产，从保留目录取完整输出。记录各阶段用时、各进程峰值内存（元数据口径）、实际设备。出现 GPU 退回 CPU → 停下回报。
3. **compare**（FT-3-0 §8.4 第 1 条口径，本任务只把 `structure.json` 与 `metadata.json` 的排除项按下列细化）：
   - 贴图通道：`yarnId`、`classId` 解码像素完全相同；`opacity`、`ao`、`baseColor`、`normal`、`normalDirectX`、`roughness` 各通道最大绝对差 ≤ 1 且不同像素占比 ≤ 0.1%；`height` 最大绝对差 ≤ 2 且不同像素占比 ≤ 2%。
   - `structure.json`：去掉整个 `source` 后，只允许 `geometryMetadata.size.{wpc,cpc}` 与 `geometryMetadata.yarnParameters.<id>.{tex,densityGPerCm3,phi0}` 中 `value`、`unit` **以外**的键不同（两边的来源说明必然不同）；这些记录的 `value`、`unit` 必须相同；其他任何路径不同即超出口径。
   - `metadata.json`：在 §8.4 第 1 条的排除项之外，再去掉整个 `source`（它是 `structure.json` 的 `source` 的副本），其余完全相同。
   - 报告逐个列出实际去掉或放宽的路径及两边的值。超出任一条：停下回报统计，不放宽、不重跑。
4. **cancel**：两次，各建一个新任务：一次在 `geometry` 阶段开始后 15 秒取消，一次在 `bake` 阶段看到 `BL0_SCENE_COMPLETE` 之后取消。取消前记录进程树（含 `node.exe`、`blender.exe` 及其子进程），取消后确认这些 PID 与全机 `blender.exe` 都已不存在、任务目录已删除、状态 `cancelled`。
5. **loose**：同一项目，`wpc = 10/0.794`、`cpc = 10/0.45`、`source=estimate`、400 px/mm，跑一次，照实记录结果（成功与否、`stopCondition`、`rhoSeg`、各阶段用时与峰值内存）。不作门槛（FT-3-0 §8.4 第 5 条）。
6. **not-found**：`KNITSCAPE_BLENDER` 指向不存在的文件、`PATH` 去掉 Blender 所在目录后重启开发服务器：`environment` 的 `available=false` 并列出各候选原因；建任务回 503 `BLENDER_NOT_FOUND`。之后恢复设置。
7. **calibrate**（§5）：对两份结构各跑正反两面 `--calibrate`：第 2 步保留目录里的结构（SOP 贴图）；用户 FT-3-1a 用过的 `archives\ft3-blender-page-2026-12-05\FT-3-1a\SOP_N6_Spandex.knitscape`（不存在就停下问用户）经现有 CLI（`--case reference --kb 0.002 --project <该文件>`）导出的结构。每支纱的各通道差都 ≤ 10 才算达到 §5 第 1 条；达不到停下回报。另用后一份结构按正常模式出正反两面斜视 20 mm 预览，报告过曝占比与孔区 / 底板亮度比。

### 8.3 归档（提交进 `docs/archive/ft3-1c-bake-service-2026-12-06/`，合计 ≤ 6 MB）

- `summary.json`：§8.2 每一步的命令、起止时间、退出码、判定与数值（含 compare 的逐通道统计与去掉的路径、cancel 的进程树记录、calibrate 每支纱的目标 / 实测 / 差值、孔区亮度比）。
- 第 7 步正常模式的两面预览：各一张缩到 800 × 600 的全图，各一张原分辨率中央 800 × 600 裁切（看孔里的底板），每张 ≤ 1 MB。
- 不提交贴图、EXR、日志原文、结构 JSON；完整记录留在本机归档 `archives\ft3-blender-page-2026-12-05\FT-3-1c\`。

## 9. 改动范围

- 允许改：`vite.config.js`（只加插件与 `server.watch.ignored`）、`.gitignore`（加一行）、`tools/blender/render_fabric_preview.py`、`package.json`（加两行：`validate:fabric-bake-service`、`verify:fabric-bake-service`）、`docs/FT3_1C_BAKE_SERVICE_TASK.md`、`docs/NEXT_TASK.md`（末尾一行）。
- 允许新增：`tools/local-service/**`、`src/domain/fabricBakeInput.js`、`scripts/validate-fabric-bake-service.mjs`、`scripts/verify-fabric-bake-service.mjs`、`scripts/fixtures/fabric-bake-service/**`（替身与小样本）、`docs/archive/ft3-1c-bake-service-2026-12-06/**`。
- 不改：其他 `src/` 文件、`scripts/lib/*`、`scripts/export-structure-centerlines.mjs`、`tools/blender/` 下除预览脚本以外的文件、`public/`、`start-dev.bat`、`一键启动.bat`、任何现有检查。真需要改别处才能完成时，停下回报（§10）。

## 10. 停止条件与中断

1. HEAD 或附件哈希不符。
2. 某条现有检查要改期望值才能通过；§7 第 10 条构建产物有任何字节不同。
3. §8.2 第 3 条超出口径、第 2 条出现 GPU 退回 CPU、第 7 条有纱线色差 > 10：停下回报，不放宽、不重跑（确定性失败不重试）。
4. 需要改 §9 范围以外的文件。
5. **中断**：工具连接断开、用户中止等外部中断不算失败；保留不完整记录并注明不计结果，换新目录从该步开头完整重跑；同一步累计第 3 次中断时停下。长时运行用不依赖工具连接的后台进程并写退出码。
6. 以上之外的问题按最接近本文件意图的方式处理，在 §12 逐条列出“偏离任务书”。

## 11. 停下点

一个 `feat` 提交推送 `main`（含本文件 §12、归档、`NEXT_TASK.md` 末尾一行：“FT-3-1c：本机服务（出图接口、项目存取接口）、等价对照、面料预览调亮，见 FT3_1C_BAKE_SERVICE_TASK。”）；不更新 ui-preview；停下等架构师审查，不开始 Y2 或 FT-3-2。提交信息写：validate 项数与结果、build 与构建不变性、compare 结论与去掉的路径、cancel / loose / not-found 结果、calibrate 每支纱最大色差、过曝占比、孔区亮度比、偏离之处。

## 12. 执行记录（Codex 填写；架构师审查意见原文追加在此）

先列出本任务用到的全部错误 `code` 与 HTTP 状态（§2.3），再写执行记录。

### 12.1 错误码（实现草稿）

| HTTP | code | 含义 |
|---|---|---|
| 400 | INVALID_BAKE_OPTIONS | 密度、来源或像素密度非法 |
| 400 | INVALID_PROJECT | 项目包校验失败；原 codec code 放 details.code |
| 400 | BAKE_INPUT_HAS_RESULT | 输入包已经含出图结果 |
| 400 | YARN_PROPERTIES_MISSING | 已分配纱线缺少物性 |
| 400 | UNSUPPORTED_STRUCTURE | 现有结构预检拒绝；原 code 放 details.code |
| 400 | BAKE_IMAGE_TOO_LARGE | 单面估算超过 4,000,000 像素 |
| 400 | INVALID_NAME | 项目名称或编码不合法 |
| 400 | INVALID_REQUEST | JSON 请求体无效 |
| 403 | FORBIDDEN | 非本机、Host/Origin/专用头不符，或不安全的文件系统路径 |
| 404 | PROJECT_NOT_FOUND | 项目不存在 |
| 404 | THUMBNAIL_NOT_AVAILABLE | 无可用面料预览缩略图 |
| 404 | JOB_NOT_FOUND | 任务不存在 |
| 404 | ASSET_NOT_FOUND | 资产键不在允许的 16 项或已释放 |
| 404 | NOT_FOUND | 未知 API 路由 |
| 409 | BAKE_BUSY | 已有任务或预检正在进行 |
| 409 | PROJECT_EXISTS | 项目同名冲突 |
| 413 | PAYLOAD_TOO_LARGE | 请求体超过 2 GiB |
| 500 | GEOMETRY_FAILED | 几何子进程失败；异步任务状态 error |
| 500 | BLENDER_FAILED | Blender 子进程失败；异步任务状态 error |
| 500 | OUTPUT_INVALID | 元数据、PNG 或打包失败；异步任务状态 error |
| 500 | TIMEOUT | 阶段超时；异步任务状态 error |
| 500 | INTERNAL_ERROR | 其他本机服务错误 |
| 503 | BLENDER_NOT_FOUND | 未发现符合要求的 Blender |
| 503 | SERVICE_CLOSED | 服务正在关闭 |

异步阶段失败通过 HTTP 200 的任务查询返回 `state=failed` 与上述 `error.code`；表中 500 是错误的服务类别，不将轮询请求本身写成 HTTP 500。`/Projects/` 拦截直接返回 404，不经过 API JSON。

### 12.2 开工、归档与范围

- 2026-12-06（Asia/Shanghai），main 起点 `e2d9db7ce33281a87008ba6c7ebb485cf208172c`；已跟踪文件无改动。用户确认附件预期 SHA-256 为 `4ec7f00e34631fafca2cc94bf0b4c88940a39c0583a16aef618653c729a00b13`，与移动前、移动后相同。
- FT-3-1c 附件已移动到 `C:/Users/liuchen/Documents/KnitScape/archives/ft3-blender-page-2026-12-05/FT-3-1c/FT-3-1c本机服务任务书_给Codex.md`。本文件到本节追加记录之前为附件 `## 原文` 行之后的原文，未改任务要求。
- 另一未跟踪文件确认为历史 FT-3-1b 附件，SHA-256 `6422224d96da345be7177b90d4d36041a2d58c1d252e72f56a64504d2e3cfcae`，与对应归档已有副本相同。为不覆盖已有副本，工作区文件移入 `FT-3-1b/workspace-copy-2026-12-06/`。首次归档命令在发现同名目标后停止，核对哈希后另行移动；两份转交附件均不提交。`PBR/` 不动、不提交。
- 指定 Blender 为 `D:/blender/blender-5.0.0-windows-x64/blender.exe`，`--version` 实际返回 5.0.0、退出 0。仅通过本次子进程环境使用，不永久修改环境变量。
- 起点独立工作树位于 `C:/Users/liuchen/.codex/worktrees/ft3-1c-baseline/knitscape`（detached e2d9db7）；构建产物、日志、临时启动器与测试包均在上述 FT-3-1c 归档目录。基线构建退出 0；首次当前构建与其 18 个文件逐字节一致（`build-comparison.json`）。
- 本任务不修改页面、物理求解器、既有 CLI、既有检查或 public，不更新 ui-preview。

### 12.3 开发检查记录

- 新检查首次预期失败（服务工厂尚不存在）已保留。首次完整替身检查 7/19：测试替身缺少结构纱线字段，以及任务终态发布早于归档/清理完成；分别修正替身和服务生命周期。
- 第二次 18/19：仅实际 Vite 的外来 Host 检查失败。独立接收端证实 Node 20 fetch 将指定的 `Host: foreign.invalid` 改成实际 localhost Host，见 `validator/fetch-host-diagnostic.json`。测试改用原始 node:http 请求保留 wire Host；拒绝预期仍为 403。
- 第三次完整替身检查 19/19，覆盖延迟加载、真实 Vite 守卫、流式上限、名称与项目存取、物性来源、签名、16 资产与包往返、全部同步拒绝、失败、超时、GPU 退回 CPU、内存超限预览与子/孙进程取消。各次结果、判定及日志独立保留于 `validator/`。
- 独立项目/领域 smoke 7 组通过。关闭竞态测试先复现 202 后仍启动子进程和日志 ENOENT，修正后 `spawnedAfterClose=false`、未捕获异常 0；见 `dev-checks/close-race-*`。预览纯测量检查预期失败一次、通过两次，尚不代表真实 Blender 色差验收。

### 12.4 本轮全量验证与构建

- `npm run validate`：2026-12-06 19:53:50.920 至 20:59:45.523（Asia/Shanghai），54/54、退出 0，含新增服务检查 19/19；无既有期望值修改。一次完整运行，无中断或重跑。日志与独立判定在 `full-validate/`。
- `npm run build -- --outDir <归档>/current-dist`：21:00:39.796 至 21:00:45.294，退出 0。构建字节比较再次通过，18 个文件的路径、大小与 SHA-256 全部相同；见 `final-build/` 与 `build-comparison.json`。构建输出使用仓库外目录符合 AGENTS.md §6/§9。
- 开发检查补记：首次完整替身检查输出 7/19 后进程未退出，已记录终止，不冒称正常退出；随后两次分别正常退出 1（18/19）和 0（19/19）。预览 BVH 无 Blender 模拟自检第一次因模拟器未实现 mathutils 隐式齐次坐标而失败，修正模拟器后第二次通过；没有改生产脚本来迁就模拟器。

### 12.5 本机结果与按 §10.3 停止

- CLI、service 各一次成功，compare 一次失败；原始命令、时间、退出码、设备、逐通道统计、实际排除的路径和值见 [summary.json](archive/ft3-1c-bake-service-2026-12-06/summary.json)。实现草稿 54/54 和 build 均通过，但没有交付功能提交。
- 18 张贴图全部满足口径，结构数据按规定排除后相同。metadata 仅有 `faces.technicalFace.renderGroup.seconds`、`faces.technicalBack.renderGroup.seconds` 两个小写 seconds 耗时字段不同。本轮没有将它们自行加入 `timing` / `*Seconds` 排除项；依照其余完全相同的要求触发 §10.3，不放宽、不重跑。
- 服务实际 GPU / OPTIX、无 CPU 退回，取回全部 16 项资产；两面预览过曝占比 0、内存限制内。每支纱线色差、§8 的两次取消、loose、not-found 以及孔区校准结果均未完成，不以替身或普通预览替代。
- 用户问及 Blender 未启动时，实际正在全量 JS 回归；之后 CLI 和 service 均真实启动指定 Blender，以 -b 后台模式运行。没有弹窗不代表没有进程；PID、命令与输出均已记录。
- 一次合并 PowerShell 服务探测/启动命令在执行前被自动审批以 `blocked by policy` 拒绝；拆成只读 Node fetch 与启动已落盘验证器后成功，未重复建立出图任务。记录见 `command-review-record.json`。
- 已释放完成任务临时目录并停止仅用于验证的 5180 服务。实现草稿共 14 个文件、143858 bytes，复制与 SHA-256 核验后归档于 `implementation-draft/`。归档后的源码恢复/清理组合命令被自动审批以 `blocked by policy` 拒绝，整条命令未执行；保留工作区实现草稿，不再清理，只提交本任务书、停止回报、summary 与 NEXT_TASK 的停止行，不更新 ui-preview。工作区不是干净 baseline，代码草稿未提交。
- 偏离任务书：未到达 §11 feat 交付点；依 §10.3 与 AGENTS.md §8 改为文档停止回报。其他执行选择：基线工作树按桌面工作树规则位于 .codex/worktrees，产物均在 §6 归档；JSON 写请求沿用 2 GiB 流式上限；诊断目录复制失败时记录错误并继续清理临时目录。完整边界与需裁定事项见 [STOP_REPORT](archive/ft3-1c-bake-service-2026-12-06/STOP_REPORT.md)。

### 12.6 架构师裁定（2026-12-06）：耗时字段与继续执行

- 依据 `main @ c59b0ed`（停止回报）。**架构师自己核对的**：停止回报与 `summary.json` 的 `steps.compare`；`tools/blender/bake_knit_texture.py:423` 写入的 `renderGroup.seconds` 是 `bpy.ops.render.render()` 的实际耗时（`:371` 的 `render_seconds`），不影响任何像素或结构数据；该脚本写进元数据的键里，以小写 `seconds` 结尾的只有这一个（其余耗时键都以大写 `Seconds` 结尾）。**以执行方为准**：CLI 与服务两次运行、18 张 PNG 的逐通道统计、54/54 与 build 结果、构建不变性。
- 停止正确：FT-3-0 §8.4 第 1 条的本意是去掉“时间与耗时类”字段，列举时只写了以大写 `Seconds` 结尾的键，漏了键名就是小写 `seconds` 的情况，是任务书措辞的缺口，不是实现问题。执行方没有自行扩大排除范围，符合要求。

**1. 口径修正（只针对上述措辞缺口，不放宽其他任何一条）**：§8.2 第 3 条 `metadata.json` 的“时间与耗时类”排除改为：`timing` 下全部键，加上**任意路径上**键名以 `seconds` 结尾的键（不区分大小写，含 `seconds` 本身与 `renderSeconds`、`encodeSeconds` 等）。新口径比旧口径多去掉的路径（不论两边值是否相同）应恰好是 `faces.technicalFace.renderGroup.seconds`、`faces.technicalBack.renderGroup.seconds` 两项；在报告里逐个列出两边的值。多于这两项就停下回报，不继续。

**2. 继续执行的口径**：
- 不重跑第 1、2 步（CLI、服务）：两次运行已完成，输出完整保存在外部归档，像素与结构都在口径内。只改 `verify` 脚本里的排除规则，用已保存的输出**重新执行第 3 步 compare 一次**；结果连同第一次 compare（保留，标明“按旧口径，已由 §12.6 裁定修正”）一起写进 `summary.json`。
- compare 通过后，按任务书 §8.2 依次执行第 4～7 步（cancel ×2、loose、not-found、calibrate），每步先写盘、判定后再启动下一步，停止条件照旧（§10）。特别是 calibrate 有纱线色差 > 10 时，仍按 §10 第 3 条停下回报，不在本次调整 `render_fabric_preview.py` 后重跑。
- **验证范围**：如果到最终提交为止，相对归档草稿除 `docs/` 下的文件外只改了 `scripts/verify-fabric-bake-service.mjs`，不必重跑全量 `npm run validate`，§11 提交信息引用归档草稿的 54/54 与 build 结果，并写明“之后只改了 verify 脚本和文档，verify 脚本不在 validate 内”；但要重跑一次 `npm run validate:fabric-bake-service`（单项）并记录结果。只要还改了 `docs/` 以外的任何别的文件（例如把排除规则放进了 `tools/local-service/` 的共享模块），就重跑全量 validate 与 build，并重做构建不变性比较。
- 工作区里的未提交草稿就是继续的起点，不要恢复或清理；被拒绝的“恢复 / 清理组合命令”不必再执行。最终 `feat` 提交只用逐个文件显式暂存，不用 `git add -A` / `git add .`，`PBR/` 与转交附件都不得进入提交。
- 停止回报提交 `c59b0ed` 里的 `STOP_REPORT.md` 保留在归档目录里不删；`summary.json` 在其上更新。

**3. 结论**：按修正后的口径继续执行 FT-3-1c。§11 的提交信息另写一句：compare 按 §12.6 修正后的口径重做，新去掉的路径与两边的值。


### 12.7 按 §12.6 继续与审查图体积停止（2026-12-06）

- 当前 main @ c59b0ed，26 行裁定 SHA-256 6cb3d2e1edc81c4e8b37938a95f8aad0ede97d6175022b747eb1648492fddb96 与 14 份归档草稿哈希全部吻合；附件移至外部归档，§12.6 原文原样追加。
- 不重跑 CLI/service。compare 按 §12.6 仅重做一次通过，旧 compare 保留并标注裁定。新排除恰好 faces.technicalFace.renderGroup.seconds（CLI 8.195426600000246 / service 7.379553800000394）与 faces.technicalBack.renderGroup.seconds（7.907840600000782 / 7.771874699999898），均为秒。
- cancel 两次均通过；loose 一次成功，stopCondition=null、rhoSeg=0.9822708059650356；not-found 一次通过（51 个候选，503 BLENDER_NOT_FOUND），原 Blender 设置已恢复。每步先写盘判定再启动下一步。
- 本轮单项 validate:fabric-bake-service 19/19、退出 0；相对归档草稿仅改 verify 和文档，按 §12.6 引用历史全量 54/54、build 与 18 文件构建不变性，不冒称本轮全量验证。verify 脚本不在 validate 内。
- calibrate 四个面全部通过，SOP 两支纱最大色差 0.116878124 / 0.668036332，用户项目 0.480175894 / 0.482338524。正常正面渲染完成，过曝 0、孔区/底板亮度比 0.2405553052474719；编码 800×600 审查 PNG 时因 1,080,378 bytes > 1,000,000 断言失败，第 7 步退出 1，正常反面未启动。
- 离线无损编码诊断共 4 次，已测全图最小 1,020,005 bytes，仍不满足 §8.3；不修改尺寸、颜色、阈值或生产渲染，不重跑校准/正面，不启动后续渲染。失败不是 §10.3 色差超限或 §10.5 外部中断；本轮没有续跑和外部中断。
- 偏离任务书：按 §10.6 将未列明的审查图归档超限记为停止事项，改文档提交而未到 §11 feat 交付。原失败和全部子命令记录保留，待架构师裁定归档方式及恢复口径，详见 [审查图停止回报](archive/ft3-1c-bake-service-2026-12-06/IMAGE_SIZE_STOP_REPORT.md) 与 [summary](archive/ft3-1c-bake-service-2026-12-06/summary.json)。
- 全部证据在 C:/Users/liuchen/Documents/KnitScape/archives/ft3-blender-page-2026-12-05/FT-3-1c/；实现草稿另存 implementation-draft-12-6/ 并逐文件核验，工作区保留未提交。已释放 loose 任务并停止验证服务，无 Blender 进程；原 STOP_REPORT 保留，不更新 ui-preview、不开始 Y2 或 FT-3-2。

### 12.8 架构师裁定（2026-12-06）：审查图体积与第 7 步重跑

- 依据 `main @ fc3e69e`（审查图体积停止回报）。**架构师自己核对的**：该提交只改 4 个文档文件（任务书 +28 / −0、`NEXT_TASK.md` +2、`IMAGE_SIZE_STOP_REPORT.md` 新增、`summary.json`）；§12.6 与裁定原文逐字一致；`summary.json` 的 `steps.calibrate`：四次 `--calibrate` 每支纱各通道最大差 ≤ 0.668，用户项目正面正常预览过曝 0、孔区 6,864 像素、孔区 / 底板亮度比 0.2406，失败点为 `imageEvidence` 的 `bytes.length <= 1000000` 断言；`continuation` 中单项检查 19/19；归档目录现合计 746,973 字节。**以执行方为准**：compare 重做、cancel ×2、loose、not-found 的实际运行；审查图字节数与离线编码诊断；草稿哈希。
- 停止正确：§8.3 写明单张 ≤ 1 MB，不改图像内容就达不到。执行方没有自行改上限、降色或换尺寸，符合要求。1 MB 是架构师照搬 FT-3-1a（当时交 JPEG）的数，没有考虑到本任务的审查图是无损 PNG、斜视 20 mm 预览细节多，是任务书数值的问题，不是实现问题。
- 估算依据：正面全图 1,080,378 字节、中央裁切 1,107,005 字节；FT-3-1a 同视角样图反面比正面大约 6%，反面两张预计约 1.15～1.18 MB。

**1. 归档口径修正（只改这两个数，其余不变）**：
- §8.3 第 2 条“每张 ≤ 1 MB”改为**每张 ≤ 1,500,000 字节**；§8.3 标题中的归档目录“合计 ≤ 6 MB”改为**合计 ≤ 8,000,000 字节**（按目录下全部文件字节数之和，含两份停止回报与 `summary.json`）。
- 审查图仍为 PNG，编码沿用 verify 脚本现有方式（本次失败时用的那种），不加入新的编码代码；图像尺寸、缩小与裁切算法、像素都不改。离线诊断用的编码方式不采用。
- 超过任一上限：停下回报四张图与整个目录的字节数，不再试别的编码、不缩图。

**2. 第 7 步的恢复口径**：
- 第 7 步（calibrate）在新目录（例如 `verification-ruling-12-8/calibrate/`；上次的目录原样保留）**整步重跑一次**：重新导出用户结构、四次 `--calibrate`、正反两面正常预览、四张审查图。不复用上次的校准与正面预览。理由：整步约 7 分钟，一次跑完的记录才是同一次运行的完整结果，verify 脚本也不必为续跑加特殊逻辑。这次重跑由本裁定授权，不算 §10.5 的中断重跑；重跑中如遇外部中断，仍按 §10.5 处理。
- 输入与上次相同：SOP 结构仍用第 2 步保留目录里的那份，开跑前核对其 `structure.json` 的 SHA-256 为 `98a9247cda2f268a89951916bf346cbf79c0aa1134848e261d92aefc52ffc03a`，不符就停；用户结构由 `SOP_N6_Spandex.knitscape` 按原命令重新导出，因 `source` 里的提交与时间不同，哈希不要求与上次相同，照实记录。
- verify 脚本里审查图的生成与体积检查放到两面正常预览都完成之后：先把四张图都写进外部归档、字节数都写进 `summary.json`，再逐张、再按目录合计判定上限。
- 原失败记录保留，在 `summary.json` 中改名为 `steps.calibrateOriginal`，标明“按 1,000,000 字节上限失败，已由 §12.8 裁定修正”。新一次的校准结果与上次逐纱逐面对比，只作记录，不作门槛。
- 判据：任一纱线色差 > 10 仍按 §10 第 3 条停下回报。孔区 / 底板亮度比按 §5 第 4 条只报告。过曝占比 > 0.5% 时照实报告并列入“偏离任务书”，不停下、不另调（上次正面为 0）。
- 第 1～6 步不重跑。

**3. 验证范围与提交**：
- 同 §12.6：如果到最终提交为止，相对归档草稿除 `docs/` 下的文件外只改了 `scripts/verify-fabric-bake-service.mjs`，就不重跑全量 `npm run validate`，提交信息引用归档草稿的 54/54 与 build 结果，并写明“之后只改了 verify 脚本和文档，verify 脚本不在 validate 内”；最终提交前再跑一次 `npm run validate:fabric-bake-service`（单项）并记录结果。改了别的文件，就重跑全量 validate 与 build，并重做构建不变性比较。
- 第 7 步通过后，按 §11 做一个 `feat` 提交推送 `main`，逐个文件显式暂存，不用 `git add -A` / `git add .`。提交包含：§9 允许范围内的实现文件；任务书（含 §12.6～§12.8 与执行记录）；归档目录（`STOP_REPORT.md`、`IMAGE_SIZE_STOP_REPORT.md` 保留不删，`summary.json`，本次重跑的四张审查图；上次超限的图不提交）；`NEXT_TASK.md` 末尾一行（§11 原句，放在文件最后）。`PBR/` 与转交附件不得进入提交。
- 提交信息除 §11 所列各项外，另写：compare 按 §12.6 重做，新去掉的两条路径及两边的值；第 7 步按 §12.8 整步重跑，四张审查图字节数与目录合计字节数；全量验证引用归档草稿的结果；“偏离之处”列出两次停止（§12.5 / §12.7）及按 §12.6 / §12.8 的修正。

**4. 结论**：按修正后的归档口径重跑第 7 步，通过后做 §11 的 `feat` 提交。不更新 ui-preview，不开始 Y2 或 FT-3-2。


### 12.9 按 §12.8 完整重跑与最终交付（2026-12-06）

- 起点 main @ fc3e69e；用户确认裁定附件 36 行、SHA-256 185b95c059361eba0750bfaad52cfa47b50b2ae6776508c1ae367396e1b41ac3。14 份工作区草稿与 implementation-draft-12-6 的逐文件哈希全部吻合，附件移至外部归档，§12.8 原文原样追加。
- SOP structure.json 为 98a9247cda2f268a89951916bf346cbf79c0aa1134848e261d92aefc52ffc03a；用户结构本次重新导出，SHA-256 d4a2f2eef1e4ade72545f2e10d38c1e2e9bb3938ff04a61b32eef3caaf8e15d6。源码仅 verify 与文档相对归档改变；原 PNG 编码、800×600 缩小/裁切及 RGB 算法不变，未采用离线编码试验。
- 第 1～6 步不重跑。第 7 步在 verification-ruling-12-8/calibrate 完整运行一次：用户结构导出 1、面级校准 4、正常预览 2；全部子命令退出 0，步骤退出 0。此前失败记录改名 steps.calibrateOriginal 并保留原全部内容；本次为 §12.8 授权重跑，非中断续跑，外部中断 0。新旧逐纱逐面对比见 summary.continuation12_8.calibrationComparison，只作记录。
- 四组校准各通道差均 ≤10；以下为逐纱最大绝对差（sRGB 8 位编码级），来源是固定灯光/曝光下色块中央区域，与真实纱线物性测量无关。每支纱目标/实测/各通道差、适用状态及全部元数据已保存。

| 结构 / 面 | yarn-1793283489150 | yarn-1793283489292 |
|---|---:|---:|
| sop / technicalFace | 0.116854095 | 0.668036332 |
| sop / technicalBack | 0.116806036 | 0.668036332 |
| user / technicalFace | 0.480151865 | 0.482314494 |
| user / technicalBack | 0.480175894 | 0.482290465 |

| 正常预览 | 过曝占比 | 孔区像素 | 孔区平均亮度 | 底板平均亮度 | 比值 |
|---|---:|---:|---:|---:|---:|
| technicalFace | 0 | 6864 | 44.293986363636364 | 184.13181389860142 | 0.24055585738175797 |
| technicalBack | 0 | 23768 | 32.43652214742511 | 184.15212229888928 | 0.1761398225689672 |

- 两面正常预览全部完成后才生成四图；四图先写外部归档，再将全部字节数写入 summary，随后逐图、按目录合计判定。最后复制到提交归档并在单项验证及所有汇总写入后重新测量，目录合计 **5573736 字节**（含两份停止回报和最终 summary，≤8,000,000）。

| 审查图（均 800×600 PNG） | 字节数（上限 1,500,000） |
|---|---:|
| technicalFace_full.png | 1080401 |
| technicalFace_center.png | 1106991 |
| technicalBack_full.png | 1155995 |
| technicalBack_center.png | 1176752 |

- 最终提交前本轮再次实际运行 npm run validate:fabric-bake-service：19/19、退出 0，证据在 single-validate-ruling-12-8 与 validator-ruling-12-8。全量 54/54、build 退出 0、18 个生产构建文件逐字节相同，引用归档草稿结果；之后只改了 verify 脚本和文档，verify 脚本不在 validate 内。本次未重跑全量 validate/build。
- compare 沿用 §12.6 重做通过的记录：新排除恰好 faces.technicalFace.renderGroup.seconds（CLI 8.195426600000246 / service 7.379553800000394）与 faces.technicalBack.renderGroup.seconds（7.907840600000782 / 7.771874699999898），单位秒；原 compare 保留。cancel×2、loose、not-found 沿用 §12.7 的实跑通过记录，未重跑。
- 偏离之处：两次停止回报（§12.5 / §12.7）均保留，分别按 §12.6 修正耗时排除、§12.8 修正审查图及目录上限后继续；本次 PNG 不改编码与像素，未外部中断，过曝超限情况见上表（若大于 0.5%，按 §12.8 仅报告、不调整）。
- 全部日志与完整输出在 C:/Users/liuchen/Documents/KnitScape/archives/ft3-blender-page-2026-12-05/FT-3-1c/。本次四图在 docs/archive/ft3-1c-bake-service-2026-12-06/；旧超限图不提交。只逐个显式暂存 §9 允许的实现和文档，不提交 PBR/、转交附件或临时运行产物。按 §11 以一个 feat 推送 main 后停下等架构师审查，不更新 ui-preview、不开始 Y2 或 FT-3-2。

### 12.10 架构师审查（2026-12-06）：通过

- 依据 `main @ b440edf`（起点 `e2d9db7`，中间两个停止回报 `c59b0ed`、`fc3e69e`）。
- **架构师自己核对的**：
  - 范围：相对 `e2d9db7`，`docs/` 以外只改了 `.gitignore`（一行 `/Projects/`）、`package.json`（两行）、`vite.config.js`（只加插件与 `server.watch.ignored`）、`tools/blender/render_fabric_preview.py`，新增 `tools/local-service/` 6 个文件、`src/domain/fabricBakeInput.js`、两份检查 / 验证脚本与 `scripts/fixtures/fabric-bake-service/`，均在 §9 内；其他 `src/`、`scripts/lib/`、`scripts/export-structure-centerlines.mjs`、`public/`、`bake_knit_texture.py`、启动脚本未动。
  - 文本：本文件 §12 之前与附件原文逐字一致（按附件头部还原后 SHA-256 为 `4ec7f00e…`，226 行）；§12.6、§12.8 与两份裁定原文逐字一致；`NEXT_TASK.md` 最后一行为 §11 原句。
  - 读码：插件 `apply: "serve"`、`configureServer` 内只挂中间件，服务模块在首个 `/api/` 请求时才 `import()`；`/Projects` 与 `/@fs/…/Projects` 先于 Vite 静态服务回 404；守卫逐条对应 §2.2；子进程一律 `shell: false`、拒绝 `.cmd` / `.bat`，非 Windows 以独立进程组启动并按组结束；§3.2 的检查顺序、拒绝时不启动渲染子进程并删目录、全部通过后才释放上一个结果；GPU 退回只认那句报错文字、只重跑一次且之后各阶段都用 CPU；完成判定看退出码、元数据与 PNG 签名和宽高；结果对象字段、16 个资产键与只认这 16 键的下载路由符合 §3.5，不含本机路径；`fabricBakeInput.js` 只用 `crypto.subtle` 与 `TextEncoder`、不被页面引用，签名输入与排除项符合 §4.2；结构导出入口只在入口里改颜色、复用现有 CLI 的导出与写出函数；项目存取的名称规则、不区分大小写同名、只改大小写的重命名、写操作排队、先校验后原子落盘、删除进 `已删除/` 且重名加时间、缩略图 320 × 240，符合 §6；错误码与 HTTP 状态在 §12.1 列全。
  - 预览：灯光改为一盏固定方向的平行光加均匀环境光、曝光 0 EV，常量写在脚本内、正反两面相同、不按项目调整；`--calibrate` 与正常模式共用同一套设置；孔区按像素中心光线先击中底板判定，底板亮度取去掉纱线后的同机位渲染。
  - 归档：目录 7 个文件合计 5,573,736 字节，四张审查图字节数与 SHA-256 与 `summary.json` 一致，均 ≤ 1,500,000；`summary.json` 中第 7 步四次校准每支纱最大色差 ≤ 0.668，两面过曝 0，孔区 / 底板亮度比正面 0.2406、反面 0.1761；verify 脚本的耗时排除规则与 §12.6 一致、体积上限与 §12.8 一致。
  - 看了四张审查图：正面 V 形纵行与集圈斜纹、反面圈弧与集圈鼓包清楚，没看到布边、纱头和接缝；与 FT-3-1a 同视角样图相比，正面平均亮度约 123 → 166、反面约 109 → 140（sRGB 加权编码级）。
- **以执行方归档为准、架构师没有复核的**：全量 54/54、build 与 18 个构建文件逐字节不变性（归档草稿结果，之后只改了 verify 脚本和文档）；本轮单项 `validate:fabric-bake-service` 19/19；CLI 与服务两次真实运行、18 张贴图逐通道统计、compare 重做；cancel ×2、loose、not-found 的实跑与进程树记录；第 7 步全部 Blender 渲染与原分辨率输出；草稿哈希核对。架构师云端未能安装依赖，没有自己运行检查。
- **偏离：接受。** 两次停止（§12.5 耗时字段、§12.7 审查图体积）都是任务书措辞或数值的问题，停止正确，已分别按 §12.6、§12.8 修正后完成；§12.5 所列其他执行选择（基线工作树放在 `.codex/worktrees`、JSON 写请求沿用 2 GiB 流式上限、诊断目录复制失败时记录并继续清理）接受。

**1. 交给用户看图决定（不是缺陷）**：FT-3-1a §8.3 第 2 条要求“孔里看不看得清，由用户看图判断”。孔区亮度约为底板本身的 24%（正面）和 18%（反面），反面中央裁切图里孔呈深色。用户看过四张审查图后决定：接受现状；或者另开一个小任务调预览（只改 `render_fabric_preview.py` 的常量，`FABRIC_BAKE_RECIPE_VERSION` 加 1）。本提交不返工。

**2. 留给 FT-3-2a 的小问题（不是缺陷，本步不改）**：`vite.config.js` 里服务模块第一次 `import()` 失败后，失败结果被缓存，之后每个 `/api/` 请求都回 500，直到重启开发服务器。FT-3-2a 接入页面时改为失败后允许下次请求重新加载。

**3. 提醒用户（沿用 FT-3-1b §9.10 第 1 条）**：`public/current-SOP.knitscape` 里实际分配的两支纱分类仍是 OTHER、没有物性，页面出图会按 `YARN_PROPERTIES_MISSING` 拒绝并列出这两支纱；出图前在纱线库里改分类或直接填物性。

**4. 结论：通过。** 下一步按计划：Y2（公共纱线库，先清点）→ FT-3-2a / 2b，任务书另发。
