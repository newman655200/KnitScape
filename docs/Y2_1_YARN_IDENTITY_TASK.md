
# Y2-1 任务书：纱线 ID 统一为字符串、单纱文件格式、公共纱线库接口

- 起草：架构师（Claude），2026-12-07；依据 `main @ 667bf73`。
- 依据的裁定：`docs/Y2_0_INVENTORY_TASK.md` §8.6（以下简称“裁定”）第 1、2、3、5、7、8 条；清点报告 `docs/Y2_0_INVENTORY.md`。FT-3 设计稿中与公共纱线库有关的原文见附录 A（设计稿本身不在仓库里）。
- 授权：一个 `feat` 提交，改动限于 §7；全量 `npm run validate`（54 → 55）与 `npm run build` 通过；在本机（有 Blender 的电脑）完成 §6 的一次出图验证；停下等架构师审查。执行约定见 `AGENTS.md` §9。
- **本步界面不变**：不改任何页面、文字或 i18n；**不改保存范围**（项目包照旧保存整个纱线库，含未分配的纱线）；不做打开项目时的对比提示（这些在 Y2-2）。不更新 ui-preview，不做浏览器验收。
- 本步**不做**：FT-3-2a 的任何内容（含 `vite.config.js` 里服务模块首次加载失败后的重试，仍留给 FT-3-2a）。

## 1. 要达到的结果

1. 纱线 ID 在状态、项目包读写、本机服务里一律是字符串。旧项目里的数字 ID 读入时转成字符串，原文件不变。各路引用数字 ID 纱线的旧项目能出图（清点发现的缺陷：结构几何入口 `src/fabricGeometry/structureInput.js:80` 只收字符串 `yarnId`，新建项目默认那一路就是数字 `0`）。
2. 纱线库里“新增纱线”产生的 ID 改为 `yarn-` 加随机 UUID。
3. 有一种单纱文件格式 `.knityarn`，浏览器与 Node 共用同一份读写代码，读写规则与项目包一致。
4. 本机服务多出 `/api/yarns/*`，读写仓库根目录下的 `Yarns/`。
5. 有纯函数能按裁定第 2 条的“内容口径”算出两支纱的内容摘要和逐字段差异，供 Y2-2 使用。

## 2. 纱线 ID 统一为字符串（裁定第 1 条）

1. **转换的位置**（只在这些入口转换，各处比较代码不改）：
   - `createYarnAsset`：接受非负整数或非空字符串，返回的 `id` 为 `String(id)`；
   - `normalizeYarnLibrary`：库中每条与为各路补出的纱线，ID 都是字符串。补出纱线的名称：ID 为数字 n，或为只由数字组成的字符串（即由旧数字 ID 转来的）时写 `Yarn n+1`，与现在数字 ID 的名称相同；其他字符串照旧写 `Yarn <ID>`。这样各路先转成字符串、再补库时，旧项目补出的名称不变；纯数字字符串 ID 的名称由 `Yarn 5` 变为 `Yarn 6` 这一点是有意的改变，若有现有检查因此失败，按 §6.2 第 3 类处理并列出；
   - `normalizeSingleJerseyCamProgram` 的各路纱线：`yarnId` 为 `String(yarnId)`；默认一路 `DEFAULT_FEED_YARN.yarnId` 改为 `"0"`；
   - 启动时的初始库：`createYarnAsset("0", "Yarn 1")`；
   - `readProjectPackage` 返回的 `project`：库与 `singleJerseyCamProgram.feeds[].yarns[].yarnId` 都已是字符串（服务预检直接用这份数据调 `prepareStructureInput`）；
   - `prepareProjectForSave` 写出的各路 `yarnId` 为字符串；
   - 本机服务的结构导出入口（`tools/local-service/structure-export.mjs`）：`readStructureTextureProject` 读入后、调用 `buildStructureGeometry` 之前，把库 ID、材质表的 `id` 与各路 `yarnId` 转成字符串。写成独立的导出函数，供 §5 检查直接调用。`scripts/lib/*` 与 `scripts/export-structure-centerlines.mjs` 不改。
   - 若还有别的入口会把数字 ID 带进状态，按同样方式处理，并在 §11 列出。
2. **不要动的同名字段**：`src/fabricForm/**` 里的 `yarnId` 是按路编号的拓扑索引，不是纱线库 ID；`yarnAssetRegistry` 的 `yarn-pbr-N`、模拟的 `feed:<f>:yarn:<s>`、结构曲线 ID 也不是纱线库 ID。这些都不改。
3. **新增纱线的 ID**：`addYarnAsset` 改用 `createLibraryYarnId()`（§3.1），不再用毫秒时间；当前库里已有同 ID 时重新生成。
4. **贴图包内路径**不变（`assetPath` 已经用 `String(id)`）。`0` 与 `"0"` 同时出现在一个库里时，照旧报 “Yarn ids must be unique.”。
5. **出图签名**：`computeFabricBakeSignature` 的规则不变；数字 ID 的项目转换后签名随之改变，这是预期结果（目前没有用户项目存有出图结果）。

## 3. 纯函数（新文件 `src/domain/yarnIdentity.js`；与 `fabricBakeInput.js` 一样，只用 `globalThis.crypto`、`TextEncoder`，不用 Node 专有 API，不被页面模块引用）

### 3.1 ID

- `LIBRARY_YARN_ID_PATTERN = /^yarn-[a-z0-9-]{1,59}$/`；`isLibraryYarnId(id)`：是字符串且符合上式。
- `createLibraryYarnId()`：返回 `yarn-${crypto.randomUUID()}`。
- `normalizeYarnId(value)`：非负整数或非空字符串 → 字符串；其他抛 `TypeError`。§2 的各入口用它。

### 3.2 内容口径（裁定第 2 条）

- 把 `fabricBakeInput.js` 里的 `canonicalJson` 移到新文件 `src/domain/canonicalJson.js` 并导出，`fabricBakeInput.js` 改为引用它；它的输出逐字节不变（签名检查照旧通过）。
- `yarnContentRecord(yarn, registry)`（异步）：输入一条纱线记录与资产登记表，返回“内容记录”：
  - 先经 `normalizeYarnLibrary([yarn])[0]`；
  - 去掉 `id`、`createdAt`、`updatedAt`、`pbr.previewDataUrl`；
  - `pbr` 中凡带 `assetRef` 的对象（含 `original`）去掉 `assetRef`、`fileName`、`byteLength`，加 `sha256`（该资产字节的 SHA-256 小写十六进制）；
  - 其余字段全部保留（名称、分类、颜色、直径、物性、重复长度、`mimeType`、`original` 等）。
- `computeYarnContentHash(yarn, registry)`：`"yc1-"` + 内容记录规范 JSON 的 SHA-256。
- `computeYarnMaterialHash(yarn, registry)`：`"ym1-"` + 内容记录**再去掉 `name`** 后规范 JSON 的 SHA-256（即清点报告的 H1）。
- `diffYarnContent(a, b)`（同步，输入两份内容记录）：返回 `[{ path, kind, a?, b? }]`，按叶子逐个比较（对象递归，数组整体当一个值），`path` 用点号连接（如 `linearDensity.value`、`pbr.baseColor.sha256`），`kind` 为 `changed` / `added`（只有 b 有）/ `removed`（只有 a 有），缺失的一侧不写该键；结果按 `path` 的 UTF-16 码元升序排列。两份相同时返回空数组。

## 4. 单纱文件 `.knityarn`（裁定第 3 条）

### 4.1 共用代码

- 从 `src/actions/projectPackage.js` 抽出两种包共用的部分到新文件 `src/actions/packageCommon.js`：大小上限常量、ZIP 读取与条目检查（重复、加密、条目大小与总大小）、贴图引用的登记与懒加载、旧 data URL 迁移。`projectPackage.js` 改为引用它，**项目包的行为与错误信息不变**（所有现有项目包检查不改期望值即通过）。

### 4.2 格式（新文件 `src/actions/yarnPackage.js`）

- ZIP，条目只能是：`yarn.json`（≤ 16 MiB）；`assets/<槽位>`、`assets/<槽位>.original`（槽位为 `YARN_PBR_MAP_KEYS`，每个 ≤ 256 MiB）；可以有目录条目。总大小 ≤ 2 GiB。其他条目、重复条目、加密条目一律拒绝。
- `yarn.json` = `{ "format": "knitscape-yarn", "version": 1, "yarn": <纱线记录> }`，没有其他键。纱线记录经 `normalizeYarnLibrary` 规范化，规范化前后的键必须相同（不接受会被丢掉的未知字段）；贴图对象的 `assetRef` 必须正好是 `assets/<槽位>` 或 `assets/<槽位>.original`，`byteLength` 等于条目大小。
- 纱线 ID 必须满足 `isLibraryYarnId`。
- `version` 大于 1 → 错误带 `code: "YARN_NEEDS_NEWER_VERSION"`；`format` 不对、缺 `yarn.json`、ID 不合规、条目或引用不符 → `TypeError` / `RangeError`，信息用英文。
- `createYarnPackage(yarn, registry)` → `Blob`：条目顺序 `yarn.json`，再按 `YARN_PBR_MAP_KEYS` 顺序写主图、原图。
- `readYarnPackage(blob)` → `{ yarn, registry }`：贴图按懒加载登记，与 `readProjectPackage` 相同。
- 往返：`create → read → create` 两次得到的 `yarn.json` 文本与每个贴图条目字节都相同（ZIP 整体字节不要求相同）。

## 5. 本机服务 `/api/yarns/*`（新文件 `tools/local-service/yarns.mjs`）

1. **目录**：仓库根目录 `Yarns/`；环境变量 `KNITSCAPE_YARNS_DIR`（绝对路径）可替换，检查一律用临时目录。第一次写入时创建；不存在时列表为空。`.gitignore` 加 `/Yarns/`；`vite.config.js` 的 `server.watch.ignored` 加 `**/Yarns/**`，并对 `/Yarns/…` 与 `/@fs/…/Yarns/…` 回 404（与 `Projects` 相同）。`GET /api/service` 的返回加 `yarnsDirectory`。
2. **文件**：只认目录直接下层、文件名为 `<ID>.knityarn` 且 ID 满足 `isLibraryYarnId` 的文件；其他文件（含 `.` 开头的临时文件、`已删除/`）不列出，计入 `ignoredCount`（`.` 开头与 `已删除/` 不计）。
3. **接口**（守卫、错误格式、请求体流式上限 2 GiB 与现有服务相同；写操作在本进程内排队依次执行）：

| 请求 | 行为 |
|---|---|
| `GET /api/yarns` | `{ yarns: [...], ignoredCount }`，按名称（`localeCompare`，`numeric: true`、`sensitivity: "base"`）再按 ID 排序。可读时每项 `{ id, readable: true, name, category, color, updatedAt, hasPbr, previewDataUrl, contentHash, materialHash, modifiedAt, size }`；读不了时 `{ id, readable: false, error: { code }, modifiedAt, size }`。`yarn.json` 里的 ID 与文件名不同时按读不了处理，`code` 为 `YARN_ID_MISMATCH`。按（路径、修改时间、大小）缓存。 |
| `GET /api/yarns/:id` | 文件字节（`application/octet-stream`）。ID 不合规 400 `INVALID_YARN_ID`；不存在 404 `YARN_NOT_FOUND`。 |
| `PUT /api/yarns/:id[?overwrite=1]` | 请求体为单纱文件字节。先写同目录 `.` 开头的临时文件，用 `readYarnPackage` 校验：不过回 400 `INVALID_YARN`（原错误带 `code` 时放进 `details.code`）并删临时文件；记录 ID 与 `:id` 不同回 400 `YARN_ID_MISMATCH`；已存在且没带 `overwrite=1` 回 409 `YARN_EXISTS`，`details: { id, modifiedAt, size, contentHash }`；通过后原子改名到目标。回 `{ id, modifiedAt, size, contentHash, materialHash }`。 |
| `DELETE /api/yarns/:id` | 移到 `Yarns/已删除/<ID>.knityarn`；那里已有同名时加 ` <YYYYMMDD-HHmmss>`（本地时间），仍冲突再加 `-2`、`-3`……；不真正删除。不存在 404。 |

4. 新增的错误码与 HTTP 状态补进本任务 §11 的错误码表（格式同 FT-3-1c §12.1）。

## 6. 检查与验证

### 6.1 新检查 `validate:yarn-library-service`（54 → 55；不需要 Blender，Windows 与 Linux 都能跑）

1. **ID 字符串化**：
   - 启动初始库、默认一路、`addYarnAsset` 新增 100 支：ID 都是字符串；新增的 100 个互不相同且都满足 `isLibraryYarnId`。
   - `scripts/fixtures/` 里含数字 ID 的旧包：经 `readProjectPackage` 与 `loadJSON` 读入后，状态与返回的项目里库和各路都没有数字 ID（递归遍历断言）；`createProjectPackage` 写出的 `project.json` 里也没有。
   - 用数字 ID 的小样本包（各路只用一支数字 ID 纱线，物性齐全）：`readProjectPackage` 后 `prepareStructureInput` 不抛 `INVALID_YARN_ID`；§2 第 1 条结构导出入口的字符串化函数对 `readStructureTextureProject` 读出的数据转换后，库、材质表、各路都是字符串。
   - 同一库里同时有 `0` 与 `"0"` 仍报 “Yarn ids must be unique.”。
2. **ID 规则**：`isLibraryYarnId` 逐例：合规——毫秒形式 `yarn-1793283489150`、带后缀 `yarn-1793283489150-1`、`createLibraryYarnId()` 的结果；不合规——`"0"`、`sop001-bare-spandex`、含大写、`yarn-`、`yarn-` 后 60 个字符、`con`、非字符串。
3. **内容口径**：同一支纱只改 `createdAt` / `updatedAt` / `previewDataUrl` / 贴图 `fileName` / 资产登记编号 → 两种摘要都不变、差异为空；改名称 → `yc1` 变、`ym1` 不变、差异只有 `name`；改一张贴图的一个字节 → 差异只有该槽位 `sha256`；加或去原图、改物性、改分类、改重复长度 → 各自只出现对应路径，`kind` 正确；结果按路径排序；`canonicalJson` 移动后，现有出图签名检查的期望值不变。静态检查 `yarnIdentity.js`、`canonicalJson.js` 没有 `node:` 开头的导入，也不出现 `process.`、`Buffer`、`require(`。
4. **单纱文件**：往返（§4.2 最后一条）；拒绝：缺 `yarn.json`、`format` 不对、`version: 2`（`YARN_NEEDS_NEWER_VERSION`）、`yarn.json` 多余键、记录里有未知字段、ID 不合规、多余条目、引用路径不符、大小不符、重复条目；SOP 包里的两支纱各写成单纱文件再读回，内容摘要与原记录相同。
5. **服务**：在 `127.0.0.1:<随机端口>` 起开发服务器、目录指向临时路径：插件加载不创建 `Yarns` 目录；缺请求头回 403（一例即可，守卫已有完整检查）；`/Yarns/x.knityarn` 与 `/@fs/…/Yarns/x.knityarn` 回 404；空列表；PUT 新建、同 ID 409（带对方修改时间与摘要）、覆盖、ID 不符 400、坏包不落盘、ID 不合规 400；GET 字节与上传相同；列表排序、`ignoredCount`、读不了的文件与 ID 不一致的文件按规定列出；DELETE 进 `已删除/` 且重名加时间；`/api/service` 含 `yarnsDirectory`。
6. **现有检查**：除 §6.2 允许的改动外，期望值一律不改；全量 `npm run validate`（55 项）与 `npm run build` 通过。

### 6.2 现有检查允许的改动（只限三类，逐处列进 §11，写明文件:行号与改前 / 改后）

1. 期望的纱线库 ID 或各路 `yarnId` 由数字 `n` 改为字符串 `"n"`，以及**只由此**引起的 JSON 文本、包字节、签名基准的重算。每处要写明如何确认差异只在 ID（例如把期望值里的 ID 全部转成字符串后与新结果逐字节相同）。
2. 断言新增纱线 ID 为 `yarn-<毫秒>` 形式的，改为断言 `isLibraryYarnId` 且互不相同。
3. 为各路补出的纱线，ID 为纯数字字符串时名称按 §2 第 1 条由 `Yarn n` 变为 `Yarn n+1`。

输入里写的数字 ID（例如检查自己构造的 `{ yarnId: 0 }`）不需要改，读入后会被转换。`src/fabricForm/**` 相关检查不受影响，若受影响说明 §2 第 2 条被违反。除这三类之外，任何现有检查要改期望值才能通过 → 停下（§9）。

### 6.3 本机出图验证（需要 Blender；在 `scripts/verify-fabric-bake-service.mjs` 加一步 `--step numeric-id`，不进 validate）

- 准备：从 `public/current-SOP.knitscape` 复制，直接用 ZIP 库改写（不经过本步改过的 codec）：删去未分配的 `Yarn 1`（ID `0`）；把 `N6/W(6040)` 的 ID 在库与各路里都改为数字 `0`，贴图条目路径按 `assetPath` 规则改到 `assets/yarn/0/...`；两支纱填 FT-3-1c §8.1 的物性。记录这个包的 SHA-256，存外部归档。
- 运行：开发服务器与 FT-3-1c §8.1 相同（端口 5180、`KNITSCAPE_BLENDER`、`KNITSCAPE_PROJECTS_DIR` / `KNITSCAPE_YARNS_DIR` / `KNITSCAPE_BAKE_KEEP_DIR` 指向仓库外临时目录），经 HTTP 建任务（`wpc=22.6`、`cpc=44.5`、`source=processCard`、`pxPerMm=400`），轮询到完成，取回 16 个资产。
- **判据**：任务完成、16 个资产齐全，即本步通过；出现 GPU 退回 CPU 照实记录，不停。
- 只记录、不作门槛：与 FT-3-1c 服务那次运行（外部归档保留目录）的 14 张贴图按 FT-3-1c §8.2 第 3 条贴图口径逐通道统计；各阶段用时。
- 只跑一次；中断按 FT-3-1c §10 第 5 条处理。

### 6.4 归档

- 提交进 `docs/archive/y2-1-yarn-identity-2026-12-07/summary.json`（≤ 2 MB）：§6.3 的命令、起止时间、退出码、数字 ID 包的 SHA-256、各阶段用时、贴图逐通道统计；新检查各项结果。
- 不提交项目包、单纱文件、贴图、日志原文；完整记录留在外部归档 `archives\y2-public-yarn-library-2026-12-06\Y2-1\`。

## 7. 改动范围

- 允许改：`src/domain/yarnLibrary.js`、`src/actions/yarnLibrary.js`、`src/state.js`、`src/actions/singleJerseyCamProgram.js`、`src/actions/projectPackage.js`、`src/domain/fabricBakeInput.js`（只改为引用 `canonicalJson.js`）、`src/actions/importers.js`（只在 §2 第 1 条需要时）、`tools/local-service/service.mjs`（挂接 yarns、`/api/service` 加字段）、`tools/local-service/structure-export.mjs`（§2 第 1 条）、`vite.config.js`（只加 `Yarns` 的忽略与 404）、`.gitignore`（加一行）、`package.json`（加一行 `validate:yarn-library-service`）、`scripts/verify-fabric-bake-service.mjs`（只加 §6.3 一步）、§6.2 允许的现有检查改动、`docs/Y2_1_YARN_IDENTITY_TASK.md`、`docs/NEXT_TASK.md`（末尾一行）。
- 允许新增：`src/domain/yarnIdentity.js`、`src/domain/canonicalJson.js`、`src/actions/packageCommon.js`、`src/actions/yarnPackage.js`、`tools/local-service/yarns.mjs`、`scripts/validate-yarn-library-service.mjs`、`scripts/fixtures/yarn-library-service/**`、`docs/archive/y2-1-yarn-identity-2026-12-07/**`。
- 不改：`src/views/**`、`src/i18n/**`、`src/fabricForm/**`、`src/fabricGeometry/**`、`scripts/lib/**`、`scripts/export-structure-centerlines.mjs`、`tools/blender/**`、`public/`、启动脚本。

## 8. 执行约定

- 长时运行（全量 validate、§6.3）用不依赖工具连接的后台进程并写退出码；每步结果先写盘、判定后再启动下一步；全部运行依次进行。
- 中断（工具断开、用户中止）不算失败：保留不完整记录并注明不计结果，换新目录从该步开头完整重跑；同一步累计第 3 次中断时停下。
- 提交只用逐个文件显式暂存；`PBR/` 与转交附件不得进入提交。

## 9. 停止条件

1. HEAD 或附件哈希不符。
2. 某条现有检查要做 §6.2 以外的改动才能通过；项目包现有检查的错误信息或行为改变。
3. §6.3 任务没有完成（失败、超时、16 个资产不齐）：停下回报，不放宽、不重跑（确定性失败不重试）。
4. 需要改 §7 范围以外的文件。
5. 以上之外的问题按最接近本文件意图的方式处理，在 §11 逐条列出“偏离任务书”。

## 10. 停下点

一个 `feat` 提交推送 `main`（含本文件 §11、归档、`NEXT_TASK.md` 末尾一行：“Y2-1：纱线 ID 统一为字符串、单纱文件格式、公共纱线库接口，见 Y2_1_YARN_IDENTITY_TASK。”）；不更新 ui-preview；停下等架构师审查，不开始 FT-3-2a。提交信息写：validate 项数与结果、build、§6.2 改动的现有检查清单（文件与处数）、§6.3 结果（是否完成、设备、各阶段用时）、新检查各组结果、偏离之处。

## 11. 执行记录（Codex 填写；架构师审查意见原文追加在此）

先列出本任务新增的错误 `code` 与 HTTP 状态，再写执行记录。

### 11.1 错误 code 与 HTTP 状态

| code | HTTP | 含义 |
|---|---:|---|
| INVALID_YARN_ID | 400 | URL 中纱线 ID 不合规或编码无效 |
| YARN_NOT_FOUND | 404 | 可识别的单纱文件不存在 |
| INVALID_YARN | 400 | 包或延迟资产校验失败；原始 code 放在 details.code |
| YARN_ID_MISMATCH | 400 | 上传记录 ID 与 URL 不同；列表中的文件名不一致记录为不可读条目（列表 HTTP 200） |
| YARN_EXISTS | 409 | 目标已存在且没有请求覆盖；details 含 id/modifiedAt/size/contentHash |
| YARN_NEEDS_NEWER_VERSION | codec TypeError；上传 HTTP 400 | 单纱版本大于 1；上传为 INVALID_YARN.details.code，列表为不可读条目的 error.code |

其余 FORBIDDEN（403）、PAYLOAD_TOO_LARGE（413）、INTERNAL_ERROR（500）沿用本机服务。

### 11.2 接收、实现与边界

- 接收 main @ 667bf735424623bed8a87e9e728741539fa38615，已跟踪文件无修改。附件 180 行，SHA-256 fede625e15e7d3d8b2a33828fa56ee7cbf677991c9ef3f79a2fded91ccec62ca，与用户一致；完整附件移入本任务外部归档，原文完整登记。
- ID 只在入口转换；默认/新增/导入/项目写出/服务结构导出均使用字符串。拓扑索引与运行资产引用未改；页面、文案、i18n 和项目保存范围未改。
- canonicalJson 原函数逐字迁出；内容摘要和逐字段差异、共用包代码、单纱格式及本机服务已按本任务实现。
- loadJSON 已调用库与 Cam 规范化，无需修改 importers。结构导出用独立 normalizeStructureYarnIds 转换库/材质/各路，未改 scripts/lib 或中心线导出器。
- 内容函数内部按需导入 normalizeYarnLibrary：第一次全量运行发现静态反向依赖令并发 Vite SSR 加载停滞，原界面检查独立复现后只改该依赖时机，原检查 12/12 通过。
- 单纱目录条目仅允许零负载；项目旧目录处理保持不变。伪造目录大小用例先失败后通过。

### 11.3 现有检查迁移（§6.2）

仅 scripts/validate-single-jersey-cam-editor.mjs:261 一处，属于第 1 类：默认 Feed 快照 yarnId: 0 → yarnId: "0"。期望 JSON 对象只转换该 ID，其余字段逐字不变；原断言先失败，改该处后通过。数字输入 fixture 保留；第 2/3 类没有现有检查需要迁移；拓扑检查、数值、错误消息及计数断言未放宽。

### 11.4 实施口径说明

缺颜色列表项使用 color:null，缺预览使用空字符串；hasPbr 表示至少一个实际槽位有图。不可读条目没有 name，排序视作空名后按 ID；不可读现有文件的冲突摘要为 null，未捏造摘要。缓存只保留列表信息与摘要。写队列限定当前服务实例；未加入跨进程锁或外部写入协调。目录/软删除和临时文件处理沿用已有服务方式。

完整原附件、启动器、每次日志、失败/中断记录、测试目录及本机出图产物在 C:/Users/liuchen/Documents/KnitScape/archives/y2-public-yarn-library-2026-12-06/Y2-1/。

### 11.5 本轮验证与全部运行

以下均为本轮实际结果；完整日志在上述外部归档，逐次运行先写盘判定后才启动下一步。

| 运行 | 结果 | 记录与处理 |
|---|---|---|
| red-01、red-02 | 预期失败 | 实现前 ID 返回数字、缺新导出/接口，保留 red-01.log、red-02.json |
| new-check-01 | 6/6 通过 | 初次新检查 |
| validate-01 | 中断，不计结果 | classic2d 首组前停滞，累计中断 1 次；保留日志与 validate-01-interruption.json；没有把已跑部分计为通过 |
| repro-import-before / after | 124 超时 / 0 通过（12/12） | 外部 20 秒隔离启动器，旧检查不改；定位并消除静态循环依赖 |
| new-check-02 / 03 | 5/6 / 6/6 | 新增伪造目录负载回归先失败，修复单纱 ZIP 检查后通过 |
| cam-editor-before / after | 1 失败 / 0 通过 | 只迁移 §11.3 的一处合法期望值 |
| validate-02 | **55/55，退出 0** | 从第一项完整重跑；2026-12-07 09:47:29–10:37:37（+08:00）；包含全部现有检查与新增第 55 项 |
| build-01 | **退出 0** | 10:39:10–10:39:15；npm run build -- --outDir 指向外部 build-01-output；Vite 3.77 秒 |
| numeric-id-01 | **唯一一次，退出 0** | 10:41:18–10:46:22；详见 §11.6 |

新增检查六组均通过：① ID 字符串化与身份规则；② 内容摘要与叶子差异；③ 单纱往返、非法输入与懒加载；④ SOP 两支已分配纱线内容保持；⑤ 状态、旧包、保存与结构导出边界；⑥ HTTP 生命周期、目录隔离、冲突与不可读文件。组级起止时间和结果见归档 summary.json。

build 有一条非阻塞提示：yarnLibrary.js 同时被静态与动态导入，动态导入不会生成独立 chunk；构建成功。这里动态导入用于打破 SSR 加载环，不依赖分包。现有项目包检查未改期望值，出图签名检查通过；golden-eval 7/7、T1 82 项哈希保持。本轮在 Windows 执行，未声称 Linux 实跑。

### 11.6 一次数字 ID 本机出图（§6.3）

- 直接用 ZIP 库改写副本，未经过修改后的 codec；删除未分配 Yarn 1，N6/W(6040) 与各路改为原始数字 0，贴图改到 assets/yarn/0。输入包 SHA-256：3f6077a32889da1f927929954dd02244380ecbfcb5f0f1e47fe3172ee65a657b；1321791 字节。
- 两支纱物性、单位、来源、推导说明、可信度和适用状态保存在 summary.json 的 numericId.input.properties；它们是 FT-3-1c §8.1 的软件对照输入，不是本轮实测。仓库 public/current-SOP.knitscape 未变，SHA-256 为 5d63412da9ca4b8e95961d713af41beb614f27b6cc3647030861968b62cb6fb4。
- 端口 5180；Projects/Yarns/保留目录均在本任务外部归档，Blender 5.0.0。命令为 node scripts/verify-fabric-bake-service.mjs --step numeric-id --out <归档>/verification --url http://127.0.0.1:5180 --keep-dir <归档>/verification/kept-jobs，完整参数和环境在 summary.json。
- HTTP 输入 wpc=22.6、cpc=44.5、source=processCard、pxPerMm=400。任务 439713557bc4c09a7cab81b453eb1e4a 为 done，取回 **16/16** 资产；使用 **GPU / OPTIX**，deviceFallback=false。仅此一次，无中断、失败或重跑。

| 阶段 | 秒 |
|---|---:|
| geometry | 142.518 |
| bake | 52.389 |
| previewFace | 50.173 |
| previewBack | 55.472 |
| packaging | 0.103 |
| 任务总时长 | 300.774 |

与 FT-3-1c 服务保留产物的 **14/14 张贴图** 均完成逐通道统计，全部通道最大绝对差不超过 1；正/反面 height 不同像素比例分别约 0.7553% / 0.4428%。详细各通道像素计数、比例、位深及参考容差均在 summary.json，按任务书只记录，不作通过门槛。任务完成、16 个资产齐全构成本步通过判据。出图后写下判定再关闭本次专用开发服务；服务退出 -1 为主动清理，不是出图中断。

### 11.7 偏离任务书与停下点

- 无白名单、验收门槛或保存范围偏离。实施中未明确细节按 §11.4 记录；循环依赖修复及目录负载检查均在允许的新模块内，不修改旧检查口径。
- 本文件原文除追加执行记录外保持完整；summary.json 小于 2 MB，不含包、贴图或日志原文。附件、PBR、启动器、运行产物不进入提交。逐个文件显式暂存。
- 按 §10 以一个 feat 提交推送 main，提交正文报告验证、现有检查迁移、出图、分组结果与实施说明；停下等待架构师审查。ui-preview 不更新，FT-3-2a 不开始。



### 11.8 架构师审查（2026-12-07）：通过

- 依据 `main @ eb0e2d8`（起点 `667bf73`）。
- **架构师自己核对的**：
  - 范围：22 个文件，全部在 §7 内；`src/views/**`、`src/i18n/**`、`src/fabricForm/**`、`src/fabricGeometry/**`、`scripts/lib/**`、`tools/blender/**`、`public/` 未动；`importers.js` 未改（`loadJSON` 已经调用两个规范化函数，说明属实）。本文件 §11 之前与附录 A 与附件原文逐字一致。
  - 现有检查只改了一处：`scripts/validate-single-jersey-cam-editor.mjs:261` 的期望 `yarnId: 0` → `"0"`，属 §6.2 第 1 类。
  - 读码：ID 在 §2 第 1 条列出的入口转换（`createYarnAsset`、库与补出纱线、各路纱线与默认一路、启动初始库、`readProjectPackage` 返回的各路、`prepareProjectForSave`、服务结构导出入口的 `normalizeStructureYarnIds`）；补出纱线的名称对数字与纯数字串写 `Yarn n+1`；`addYarnAsset` 改用 `createLibraryYarnId()`；`canonicalJson` 逐字迁出，`fabricBakeInput.js` 只改为引用；共用包代码抽出后项目包的错误信息不变；单纱文件只认 `yarn.json` 与 `assets/<槽位>[.original]`，`yarn.json` 恰好三个键、`version > 1` 带 `YARN_NEEDS_NEWER_VERSION`、记录不许有会被丢掉的字段、ID 须合规、所有条目都要被引用；`/api/yarns/*` 的守卫、目录与符号链接检查、按文件名精确匹配、409 详情、原子改名、写队列、软删除与重名加时间、`/Yarns` 与 `/@fs/…/Yarns` 的 404、`/api/service` 的 `yarnsDirectory`，均与 §5 一致。
  - 云端用 Node 直接跑了不依赖 ZIP 库的纯函数：`isLibraryYarnId` 对毫秒形式、带后缀、随机 UUID、`"0"`、`sop001-bare-spandex`、大写、`yarn-`、59 / 60 个字符、`con`、数字 0 的结果都符合 §3.1；补出纱线 `0` → `Yarn 1`、`"5"` → `Yarn 6`、`"abc"` → `Yarn abc`；改 ID 与时间戳后 `yc1` 不变，只改名称时 `ym1` 不变；`diffYarnContent` 的 `changed` / `added` 与路径正确。
- **以执行方归档为准、架构师没有复核的**：全量 55/55 与 build（Windows）；新检查 6 组的实跑结果（含 ZIP 往返与拒绝、HTTP 生命周期）；数字 ID 包的实际出图（GPU / OPTIX，16/16 资产，各阶段用时）及 14 张贴图的逐通道统计；`validate-01` 中断与静态循环依赖的复现过程。新检查在 Linux 上没有实跑（执行方已说明）。
- **偏离与实施口径：接受。**
  - 内容函数按需导入 `normalizeYarnLibrary`，避开静态循环依赖；构建因此多一条“同时被静态与动态导入、不单独分包”的提示，不影响结果。
  - 单纱文件允许零负载的目录条目，项目包对目录条目的处理不变。
  - 列表里缺颜色写 `null`、缺预览写空字符串、读不了的条目排序按空名；读不了的现有文件冲突时摘要写 `null`。
  - 写操作只在本服务进程内排队，不做跨进程加锁：本机单用户、单个开发服务器，可以接受。
  - `DELETE` 回 `{ id, deleted: true }`（§5 没有规定返回内容）。
- 执行：中断后保留记录、注明不计结果并从第一项完整重跑；数字 ID 出图只跑一次；先写盘判定再进行下一步，均符合 §8。

**1. 本步的结果**：清点发现的缺陷已修复，各路引用数字 ID 纱线的旧项目经本机服务完成出图；纱线 ID 在状态、项目包与服务里统一为字符串；单纱文件格式、`/api/yarns/*` 与内容比较函数可供 Y2-2 使用。界面、文字与项目保存范围没有变化。

**2. 留给后续步骤（不是缺陷）**：
- FT-3-2a：`vite.config.js` 服务模块首次加载失败后，之后 `/api/` 一直回 500 直到重启（FT-3-1c §12.10 第 2 条，本步按要求未改）。
- Y2-2：首次列出纱线库时会逐个读入全部单纱文件计算摘要，之后按（路径、修改时间、大小）缓存；纱线多时第一次打开纱线库页会慢一些，界面上需要有加载状态。

**3. 结论：通过。** 下一步 FT-3-2a（顶栏一级导航、保存对话框、项目管理），任务书另发。


## 附录 A：FT-3 设计稿中与公共纱线库有关的原文（架构师设计稿，未入库；2026-12-05）

§2 架构（节选）：

> - **公共纱线库** `/api/yarns/*`（§8）：列表、读取（含贴图）、新增、修改、删除（移到 `Yarns/已删除/`）。只操作 `Yarns` 文件夹。
> - 正式构建（ui-preview 这类静态页）没有本机服务：出图按钮不可用；“保存”只能走浏览器的另存为 / 下载；项目管理与公共纱线库显示“需要用一键启动打开”，纱线库退回为只显示当前项目里的纱线；项目里已存的贴图和面料预览照常显示、导出。

§3 项目文件（节选）：

> - 项目里的纱线是“项目副本”（§8）：保存时只存实际分配到各路的纱线及其贴图。是否改动现有 `yarnLibrary` 字段名与语义、旧项目（含未分配纱线的旧包）如何读入，由公共纱线库的任务书定，且旧包必须仍能打开。

§8 公共纱线库（用户 2026-12-05 13:53 同意）：

> **现状（读码）**：纱线库是项目的一部分，随项目保存；“新建”保留当前纱线库；浏览器存储只存界面语言，关掉再开纱线库为空，打开项目时整个换成该项目的纱线库。用户感受是“纱线库跟着项目走”。
>
> **两层**：
> 1. **公共纱线库**：存在 KnitScape 文件夹下 `Yarns`（与 `Projects` 并列，加进 `.gitignore`），由本机服务读写；换项目、关浏览器、新建空项目都在。顶栏“纱线库”页显示的就是它；“分配到路…”从这里选。
> 2. **项目副本**：项目文件只保存实际分配到各路的纱线及其贴图，保证项目自带、可拷给别人、旧项目不被公共库的后续修改悄悄改变（出图结果与纱长对得上），没有本机服务时也能打开。
> 3. **对上**：打开项目时，项目里的纱线公共库没有 → 提示“加入纱线库”；同一支纱两边内容不同 → 标出差异，让用户选“用纱线库的新版本更新这个项目”或“保持项目原样”。程序不自动改任何一边。
> 4. **待 Y2-0 清点后定**：纱线身份（现 ID 是各项目里的时间戳，跨项目会撞或重复，需要稳定 ID 或内容哈希）、“同一支纱”的判定、贴图存放格式、旧项目里未分配纱线的去处、物性字段（FT-3-1b）放在哪一层、正式构建下的退化行为、现有检查的迁移。
> 5. 依赖本机服务，排在 FT-3-1c 之后；与 FT-3-2a 的先后由 Y2-0 定。

（第 4 条各项已由 `docs/Y2_0_INVENTORY_TASK.md` §8.6 裁定。）
