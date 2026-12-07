# Y2-0 公共纱线库清点报告

## 1. 基线、范围与主要证据

2026-12-06（Asia/Shanghai），基于 `main @ 5389d8c54d0827be00deb5e91bff8320fdd94647`。附件 SHA-256 为 `3f320bdc08c6cba7648af56ba4967c55d417c11eaad59ae48eb45ded901ef353`，104 行，与用户转达的值一致；接手已跟踪文件无修改，另有未跟踪 `PBR/` 与任务书附件。附件已移到指定归档，正文原样放入任务书，再追加执行记录。

授权范围：只读清点，仓库只交付本报告、任务书及 NEXT_TASK 末行；不改业务代码、不更新 ui-preview、不启动浏览器或 Blender。原始项目、PBR 文件未修改、移动或删除。本轮没有运行 npm validate/build；下面“读码”是源码结论，“实测”是仓库外只读脚本结果，不沿用任何历史通过状态。

核心事实：现状是一个运行时库；完整项目导入替换库，新建保留库，保存包含未分配纱线；ID 比较存在 String 与 strict 两种口径。209 个项目文件路径去重成 68 包，58 包成功、10 包失败记录后跳过，成功包有 161 条纱线记录（66 条未分配）。完整字段口径下同 ID 不同内容 6 组（1671 个记录对），完整内容相同但 ID 不同 0 组；排除部分元数据的业务内容口径另见 §3.3。H1 相同 14 组、H2 相同 9 组。具体计数定义与证据见 §3，不据此裁定“同一支纱”。

归档根相对目录：`y2-public-yarn-library-2026-12-06/Y2-0/`。报告中的源码定位基于上述 HEAD；§3 的归档产物和脚本均在这个目录。FT-3 完整设计稿 §7/§8 未检得，§2.9、§4.8 明确限定为已入库任务摘要及源码的映射，不补造缺失设计。

## 2. 读码清点

以下全部为静态读码证据；字段/ID/界面行为不等于本轮运行或 UI 验收。纱线资产与 Feed × Yarn 的长度、牵伸、张力、placement 分开：后者存于 Cam feeds（`src/actions/singleJerseyCamProgram.js:54`；`src/actions/projectPackage.js:135`）。

## 2.1 纱线记录

### 2.1.1 顶层规范化字段

“必填”区分原始输入与规范化结果：`normalizeYarnLibrary` 重新构建记录，只保留下表字段，不透传未知顶层字段（`src/domain/yarnLibrary.js:17`、`:38`）。名称和 ID 输入必填；分类及时间可由规范化补齐。`createYarnAsset` 本身只产出 id/name/category/createdAt/updatedAt（`:6`、`:11`）。

| 字段 | 类型／约束、必填性 | 写入／规范化 | 读取及用途 |
|---|---|---|---|
| `id` | 非空白字符串或 ≥0 整数；必填；保留原始类型，字符串不 trim 后写回 | create/normalize；新增 action 产生字符串；`src/domain/yarnLibrary.js:6`、`:18`；`src/actions/yarnLibrary.js:22` | 各路引用、库查找、删除保护、材质解析、保存路径、烘焙签名；`src/domain/yarnLibrary.js:53`；`src/domain/yarnMaterial.js:97`；`src/actions/projectPackage.js:156`；`src/domain/fabricBakeInput.js:83` |
| `name` | 非空白字符串，写入 trim；必填 | create；更新 action；`src/domain/yarnLibrary.js:9`；`src/actions/yarnLibrary.js:33` | 搜索/排序/界面/结构输出/缺物性提示；`src/domain/yarnLibrary.js:58`；`src/views/feedYarnTable.js:130`；`src/fabricTexture/structureTextureMetadata.js:46`；`src/domain/fabricBakeInput.js:34` |
| `category` | `T/CD/N/OP/OTHER`；输入省略默认 OTHER；规范化后必有 | `src/domain/yarnLibrary.js:4`、`:6`、`:10`；`src/actions/yarnLibrary.js:33` | 库分类筛选；物性假设密度与填充率；`src/domain/yarnLibrary.js:61`；`src/domain/yarnPhysicalProperties.js:33`、`:41` |
| `createdAt` | 可解析日期字符串；输入 null/undefined 时补当前 ISO 日期；规范化后必有 | create/normalize，更新名称保留旧 createdAt；`src/domain/yarnLibrary.js:6`、`:19`、`:32`；`src/actions/yarnLibrary.js:35` | 保存/打开保留；签名显式排除；`src/actions/projectPackage.js:162`；`src/domain/fabricBakeInput.js:89` |
| `updatedAt` | 可解析日期字符串；输入省略回退 createdAt；规范化后必有 | `src/domain/yarnLibrary.js:20`、`:32`；名称、颜色、物性、贴图或重复长度 action 更新（`src/actions/yarnLibrary.js:35`、`:43`、`:54`、`:83`、`:100`、`:117`） | 更新时间排序/详情显示；签名排除；`src/domain/yarnLibrary.js:62`；`src/views/yarnLibrary.js:247`；`src/domain/fabricBakeInput.js:89` |
| `color` | 可选非空字符串，trim；domain 不验证 CSS 合法性 | normalize；updateYarnAssetColor；UI 用 CSS.supports 检查输入；`src/domain/yarnLibrary.js:21`；`src/actions/yarnLibrary.js:39`；`src/views/yarnLibrary.js:159` | Material 颜色、库/表格/批量色点、烘焙 materialColors、签名；`src/domain/yarnMaterial.js:27`；`src/views/feedYarnTable.js:132`；`src/views/yarnLengthBatchSheet.js:134`；`src/domain/fabricBakeInput.js:42`、`:88` |
| `diameter` | 可选 >0 有限 number；预览模型单位，不是 mm 实测直径 | normalize 接受项目输入；当前库 UI 没有直径编辑 action；`src/domain/yarnLibrary.js:25`；`src/actions/yarnLibrary.js:39`、`:47` | Material/几何缓存；`src/domain/yarnMaterial.js:28`、`:33`、`:116`；签名 `src/domain/fabricBakeInput.js:88` |
| `linearDensity` | 可选对象；若存在必须有效，null 非法；仅保留 value/unit | `src/domain/yarnPhysicalProperties.js:10`；`src/actions/yarnLibrary.js:47` | UI、出图参数/签名；`src/views/yarnLibrary.js:209`；`src/domain/fabricBakeInput.js:30`、`:88` |
| `linearDensity.value` | >0 有限 number；存在 linearDensity 时必填 | `src/domain/yarnPhysicalProperties.js:13`、`:16` | 转 tex：denier 除 9；`src/domain/yarnPhysicalProperties.js:38` |
| `linearDensity.unit` | `tex` 或 `denier`；存在 linearDensity 时必填 | `src/domain/yarnPhysicalProperties.js:13`、`:16`；UI 单位选择 `src/views/yarnLibrary.js:221` | 解析/显示/转换；`src/domain/yarnPhysicalProperties.js:38`；`src/views/yarnLibrary.js:213` |
| `fiberDensity` | 可选 >0 有限 number；单位 g/cm³；存在但 null 非法 | `src/domain/yarnPhysicalProperties.js:1`、`:18`；`src/actions/yarnLibrary.js:47` | 出图密度参数/签名/物性 UI；`src/domain/fabricBakeInput.js:41`、`:88`；`src/views/yarnLibrary.js:230` |
| `packingFraction` | 可选有限 number，0 < x ≤ 1；无量纲；存在但 null 非法 | `src/domain/yarnPhysicalProperties.js:1`、`:22`；`src/actions/yarnLibrary.js:47` | 出图 phi0/签名/物性 UI；`src/domain/fabricBakeInput.js:41`、`:88`；`src/views/yarnLibrary.js:235` |
| `pbr` | 可选对象；没有任何图且无有效物理重复长度时被省略；repeat-only 对象可保存 | `src/domain/yarnLibrary.js:29`；`src/yarnTexture/yarnScanTexture.js:217`、`:233`；import/clear `src/actions/yarnLibrary.js:87`、`:111` | 库图标/列表、材质解析、资产封包、面料纹理解码、签名；`src/views/yarnLibrary.js:56`、`:103`；`src/domain/yarnMaterial.js:35`；`src/actions/projectPackage.js:161`；`src/views/fabricTextureWorkbench.js:149`；`src/domain/fabricBakeInput.js:71` |

### 2.1.2 PBR 各层结构

六个槽位完全同构：`baseColor`、`normal`、`roughness`、`height`、`ambientOcclusion`、`metallic`。规范化的有效 pbr 总有这六个键，缺图值为 null（`src/yarnTexture/yarnScanTexture.js:14`、`:24`、`:220`）。

| 层／字段 | 类型／约束、必填性 | 写入方 | 读取方 |
|---|---|---|---|
| `pbr.<六槽位>` | `null` 或贴图对象；运行时引用格式与旧嵌入格式二选一 | normalize / importPbrFiles；`src/yarnTexture/yarnScanTexture.js:220`、`:276` | 材质解析、包映射、纹理页；`src/domain/yarnMaterial.js:35`；`src/actions/projectPackage.js:165`；`src/views/fabricTextureWorkbench.js:199` |
| `pbr.previewDataUrl` | 默认 `""`；非空须为 PNG/JPEG/WebP base64 image data URL；代码用正则校验，未显式 typeof 检查 | 颜色图导入生成最长边 ≤48 px PNG 预览；旧输入可保留；`src/yarnTexture/yarnScanTexture.js:234`、`:265` | 库色样与详情；签名排除；`src/views/yarnLibrary.js:57`、`:119`；`src/domain/fabricBakeInput.js:77` |
| `pbr.physicalRepeatLengthMm` | 可选 >0 有限 number，mm；无效输入在 normalize 被忽略；无默认实测值 | normalize；重复长度 action（空串删除）；`src/yarnTexture/yarnScanTexture.js:82`；`src/actions/yarnLibrary.js:77` | 物理重复 UI、材质解析、纹理合成输入、烘焙签名；`src/views/yarnLibrary.js:128`；`src/domain/yarnMaterial.js:44`；`src/views/fabricTextureWorkbench.js:198`；`src/domain/fabricBakeInput.js:78` |
| `pbr.<slot>.assetRef` | 引用格式必填非空 string；运行时 `yarn-pbr-N`；包内 `assets/yarn/<编码 ID>/<slot>` | registry.register、封包路径重写、读包重登记；`src/yarnTexture/yarnAssetRegistry.js:12`；`src/actions/projectPackage.js:219`、`:311` | Registry 查字节、包路径核对、PBR 签名按字节 SHA；`src/views/fabricTextureWorkbench.js:150`；`src/actions/projectPackage.js:305`；`src/domain/fabricBakeInput.js:80` |
| `pbr.<slot>.fileName` | 引用格式/旧格式均规范化为字符串；默认 `""`；无唯一性要求 | 导入取 file.name；normalize String(source.fileName || "")；`src/yarnTexture/yarnScanTexture.js:224`、`:272` | 库贴图列表和纹理页来源名；签名排除；`src/views/yarnLibrary.js:123`；`src/views/fabricTextureWorkbench.js:200`；`src/domain/fabricBakeInput.js:77` |
| `pbr.<slot>.mimeType` | 引用格式必填，限 image/png、image/jpeg、image/webp | importPbrFiles/旧图迁移/normalize；`src/yarnTexture/yarnScanTexture.js:207`、`:256`；`src/actions/projectPackage.js:185` | 读包 BlobWriter、源资产元数据，签名保留；`src/actions/projectPackage.js:312`；`src/domain/fabricBakeInput.js:76` |
| `pbr.<slot>.byteLength` | 引用格式必填 >0 safe integer；域规范化不设256 MiB上限，导入/包边界另查大小 | `src/yarnTexture/yarnScanTexture.js:210`、`:253`、`:277`；`src/actions/projectPackage.js:218` | ZIP entry 大小验证；签名排除；`src/actions/projectPackage.js:310`、`:315`；`src/domain/fabricBakeInput.js:77` |
| `pbr.<slot>.original` | 引用格式可选对象；只保留其 assetRef/mimeType/byteLength；不保留 fileName 或 original 的下一层 | normalizeAssetReference；旧 dataUrl 与 processedDataUrl 不同时迁移产生；`src/yarnTexture/yarnScanTexture.js:225`；`src/actions/projectPackage.js:198` | 包 `<slot>.original`、保留/释放引用、签名递归含原图字节；`src/actions/projectPackage.js:167`；`src/yarnTexture/yarnAssetRegistry.js:92`；`src/domain/fabricBakeInput.js:78` |
| `pbr.<slot>.original.assetRef` | 必填非空 string；运行时引用／包内 `<slot>.original` 路径 | `src/yarnTexture/yarnScanTexture.js:208`、`:225`；`src/actions/projectPackage.js:169` | 同主图的 registry/包/签名通道；`src/actions/projectPackage.js:304`；`src/domain/fabricBakeInput.js:80` |
| `pbr.<slot>.original.mimeType` | 必填，枚举同主图 | `src/yarnTexture/yarnScanTexture.js:209`、`:225` | 包 BlobWriter 与签名；`src/actions/projectPackage.js:312`；`src/domain/fabricBakeInput.js:78` |
| `pbr.<slot>.original.byteLength` | 必填正 safe integer | `src/yarnTexture/yarnScanTexture.js:210`、`:225` | 包字节数验证；`src/actions/projectPackage.js:310` |
| 旧格式 `pbr.<slot>.dataUrl` | 嵌入格式必须为有效 PNG/JPEG/WebP base64 data URL；normalizePbrTextureMap 默认空串，但 normalizeYarnPbr 不接受空图 | `src/yarnTexture/yarnScanTexture.js:69`、`:219`、`:227` | migrateYarnLibraryAssets 读原图；`src/actions/projectPackage.js:195`、`:198` |
| 旧格式 `pbr.<slot>.processedDataUrl` | 嵌入格式必须有效；缺省由 dataUrl 回退；与 assetRef 共存且为 truthy 被拒绝 | `src/yarnTexture/yarnScanTexture.js:76`、`:211`、`:228` | 迁移时作为 effective 图；`src/actions/projectPackage.js:195` |

`normalizeAssetReference` 返回精确三字段，拒绝 truthy 的 dataUrl/processedDataUrl；`normalizeYarnPbr` 额外加主图 fileName 和可选 original。其它 PBR/贴图未知字段不保留（`src/yarnTexture/yarnScanTexture.js:207`、`:214`、`:224`、`:236`）。`normalizeYarnTexture` 是给渲染使用的不同视图，它包含 sourceType/enabled/maxSize/useOriginalColor/backgroundThreshold/textureStrength/fuzzStrength 等运行时材质字段，不是 Yarn Asset 顶层结构（`:101`）。

原始包脚本兼容读取：`scripts/lib/structure-texture-input.mjs:24` 读取 `pbr.normalGreen`（默认 `+Y`）、`:25` 读取 `pbr.fuzzBand`（默认 `fullScan`）及 `pbr.fuzzStrength`。该脚本直接 JSON.parse 包内 project.json（`:18`），因此它能读取规范化链不会保留的字段；不能据此称这三个字段是当前规范 Yarn Asset 字段。

### 2.1.3 物性来源与派生元数据

持久记录只存 linearDensity/value/unit、fiberDensity、packingFraction，不存 source/principle/confidence/applicableState。用户填值只标记“user”，不声称已测量；缺失类别回退标记“assumedDefault”（`src/domain/yarnPhysicalProperties.js:1`、`:8`、`:31`）。

| 值／单位 | 来源及原理 | 置信度与适用状态 | 代码证据 |
|---|---|---|---|
| tex = 原 value 或 denier / 9；单位 g/km | 用户记录单位换算；无输入则 value:null/source:missing | 未记录测量方法或物理状态 | `src/domain/yarnPhysicalProperties.js:37`；`src/domain/fabricBakeInput.js:35` |
| 假设 fiberDensity：N=1.14、T=1.38、CD=1.38、OP=1.21，g/cm³；OTHER 无假设 | FT3_1B §3.2 类别查表；显式用户值优先 | assumedDefault，unmeasured；注释限定 future bake preparation | `src/domain/yarnPhysicalProperties.js:1`、`:5`、`:33`、`:40` |
| 假设 packingFraction：OP=1，其余=0.5，无量纲 | 类别分支；显式用户值优先 | assumedDefault；非实测 | `src/domain/yarnPhysicalProperties.js:34`、`:41` |
| 出图参数 `{value,source,description}` | tex→tex，fiberDensity→densityGPerCm3，packingFraction→phi0；source 前缀 `yarnLibrary.` | description 明说用户输入测量方法未记录／类别假设非实测／missing | `src/domain/fabricBakeInput.js:35`、`:40` |
| 结构输入扩展 unit/principle/confidence/applicableState | 接受调用者元数据，缺项填“Caller-supplied…”等来源限制说明 | 不作独立验证，不推断附加物理状态 | `src/fabricGeometry/structureInput.js:11`、`:21` |
| 派生 diameterMm = sqrt(4·tex/(π·density·1000))/sqrt(phi0) | source:derived，unit:mm | confidence:conditionalOnInputs；FT-1 template geometry，明确不是 measured diameter | `src/fabricGeometry/structureInput.js:87`、`:91` |
| 预览 material 的 diameterSource/diameterUnit/source | ASSET_EXPLICIT／LEGACY_PRIMARY／DEFAULT_COMPATIBILITY；单位 MODEL_NEEDLE_PITCH | 仅记录直接软件来源，无测量有效性声明；不写回库 | `src/domain/yarnMaterial.js:29`、`:34`、`:53` |

UNKNOWN：记录没有测量仪器、日期、拉伸/松弛态等物性证据字段，无法由“user”推断实测。上述代码默认仅为软件假设，不能补称真实纱径或物性已知（`src/domain/yarnPhysicalProperties.js:1`；`src/domain/fabricBakeInput.js:36`）。

## 2.2 纱线 ID

### 2.2.1 产生、保留与衍生位置

| 入口 | ID 形式和行为 | 证据 |
|---|---|---|
| 启动库 | 数字 `0`，名称 `Yarn 1`，createYarnAsset 自动类别 OTHER/时间 | `src/state.js:34`；`src/domain/yarnLibrary.js:6` |
| 创建/补足默认 Feed | 数字 `yarnId:0`；有 Cam 无 feeds 或空 yarns 时补默认；创建 Cam 后 normalize 库补缺记录 | `src/actions/singleJerseyCamProgram.js:11`、`:62`、`:92`、`:117` |
| 用户新增 | 字符串 `yarn-<Date.now()毫秒>`；当前库 strict 冲突后从 `-1` 递增直到不冲突；不含跨浏览器/机器唯一性机制 | `src/actions/yarnLibrary.js:22` |
| createYarnAsset / normalize | 接受调用者 ID 不改型、不生成 UUID、不 trim 字符串；已存在记录重新规范化仍保留 ID | `src/domain/yarnLibrary.js:6`、`:11`、`:18` |
| Cam 引用但库缺失 | 以 String(ID) 查重；按原始 yarnId 建记录；number n 的名称为 `Yarn n+1`，string s 为 `Yarn s` | `src/domain/yarnLibrary.js:40` |
| JSON/包导入 | 原库 ID 保留；有 Cam 无库时以当前库 + Cam 缺 ID 补齐；包读取只重写贴图 assetRef，不重写 yarn.id | `src/actions/importers.js:25`；`src/actions/projectPackage.js:161`、`:304` |
| 旧 yarnPalette-only 格式 | 当前入口没有 palette→库 ID 转换：无 yarnLibrary 且无 singleJerseyCamProgram 的 JSON 被提示并返回 false；legacy 材质适配只使用 palette[0] 回退颜色，不产生 ID | `src/actions/importers.js:16`、`:65`；`src/domain/yarnMaterial.js:58` |
| 库记录修改／分配 | 更新名称沿用 current.id；分配把查到的 asset.id 原样写入 feed 槽 | `src/actions/yarnLibrary.js:35`、`:142` |
| Runtime 二进制引用（不是纱线 ID） | 全模块递增 `yarn-pbr-<N>`；与 yarn.id 无关 | `src/yarnTexture/yarnAssetRegistry.js:1`、`:12` |
| 模拟 assignment ID（不是纱线 ID） | `feed:<feedIndex>:yarn:<yarnIndex>`，并携带归一字符串 yarnId | `src/simulation/computeYarnSimulation.js:226`、`:251` |
| 结构曲线 ID（不是库 ID） | `feed-<feed>:main|plating:<yarnId>`；另存 yarnId | `src/fabricGeometry/structureInput.js:98` |
| 结构脚本测试 fixture | 固定 `all-k-main`，用于 all-k 检查输入，不是 UI 新增器 | `scripts/lib/structure-texture-input.mjs:49`；`scripts/lib/fabric-geometry-review.mjs:49` |
| 验证脚本的构造 ID | validator 通过真实 add action、createYarnAsset 指定 ID 或静态 fixture 构造，不是其它生产生成器；示例真实新增100支、A/B/C、test-yarn、共享项目 shared-yarn | `scripts/validate-yarn-library.mjs:43`；`scripts/validate-multi-yarn-renderer.mjs:125`；`scripts/validate-yarn-simulation-worker.mjs:153`；`scripts/validate-project-load-lifecycle.mjs:27` |

### 2.2.2 比较规则与 0 / "0"

| 位置／比较 | 是否将 0 与 "0" 视作同一键 | 证据 |
|---|---|---|
| 库规范化重复 ID、缺纱补齐 | 是；String 后 Set，若库同时含两者会抛“Yarn ids must be unique” | `src/domain/yarnLibrary.js:36`、`:43` |
| 引用／删除保护 isYarnReferenced | 是；两边 String | `src/domain/yarnLibrary.js:53` |
| 查单纱 assetById/getYarnPbr、删除时 pendingYarnId 清理 | 是；两边 String | `src/actions/yarnLibrary.js:17`、`:69`、`:74` |
| 库名称排序同名时的 ID 次序 | String 后 localeCompare，无法区分二者 | `src/domain/yarnLibrary.js:59` |
| 库页选中、使用路数、物性当前资产、删除弹窗 | sameId 两边 String | `src/views/yarnLibrary.js:22`、`:32`、`:68`、`:224`、`:294`、`:339` |
| 材质 resolver、出图参数/签名已分配 ID 的 Map/Set | String 后 Map/Set 查找；是 | `src/domain/yarnMaterial.js:97`、`:104`；`src/domain/fabricBakeInput.js:13`、`:22`、`:83` |
| 面料纹理页选项、当前材料、缓存键 | 选中 ID 预先 String，库 ID String 后比较；是 | `src/views/fabricTextureWorkbench.js:47`、`:134`、`:141`、`:185`、`:629` |
| 模拟快照/渲染过滤/下拉 | feedYarnIds 先 String；normalizeVisible String + includes；过滤用 strict 但输入已字符串化 | `src/simulation/computeYarnSimulation.js:226`；`src/simulation/yarnRenderItems.js:37`、`:41`；`src/components/runSimulation.js:53`、`:76`、`:162` |
| 新增 ID 冲突检查；更新/删除记录；异步导入生存检查 | strict ===/!==；两类型不同。各修改 action 先 assetById 查出 current.id，所以常规修改定位的是已查出的原始类型；新增总为 yarn- 前缀字符串 | `src/actions/yarnLibrary.js:25`、`:36`、`:42`、`:57`、`:68`、`:82`、`:94`、`:99`、`:116` |
| 异步 PBR 请求 Map | pbrImports 使用原始 asset.id 为键，0 / "0" 不同；请求有效性比较是对象身份，不是 ID 语义 | `src/actions/yarnLibrary.js:8`、`:66`、`:90`、`:93`、`:104`、`:107`、`:113` |
| 分配时“原来就是这支纱”短路 | strict yarnId === asset.id；0→"0" 不会短路，会作为改变写入 | `src/actions/yarnLibrary.js:138` |
| Feed 结构是否改变 | strict !==；0→"0" 计为结构改变 | `src/domain/feedYarnStructure.js:10` |
| 纱长批量 stale 检查、按纱分组、选择请求 | strict !==/===，Map 原始键；两类型分为不同 choice，不能互代请求 | `src/domain/yarnLengthBatch.js:25`、`:99`、`:121` |
| 各路纱线表、分配提示、长度详情/批量弹层 | strict === 查库；库 0 对 feed "0" 查不到名称/颜色（回退“—”或色点默认）；库页/材质却能查到 | `src/views/feedYarnTable.js:116`、`:130`、`:176`；`src/views/yarnLengthDetailsSheet.js:47`、`:54`；`src/views/yarnLengthBatchSheet.js:87`、`:130`、`:132` |
| 库页物性输入单位缓存、usages/repeat key | 原始 asset.id 为 Map/repeat 键；两类型不同 | `src/views/yarnLibrary.js:174`、`:213`、`:317`、`:348` |
| 结构纹理 pipeline/metadata、中心线导出 | Map 原始 yarn.id；has/get 严格区分类型；导出按 candidate.yarnId === yarn.yarnId 分组 | `src/fabricTexture/structureTexturePipeline.js:73`；`src/fabricTexture/structureTextureMetadata.js:19`、`:46`；`scripts/export-structure-centerlines.mjs:55`、`:75` |
| 结构几何入口与对称性 | 入口仅接受非空 string，数字0报 INVALID_YARN_ID；对称性 JSON.stringify 比较 ID/lengthInput；几何检查按严格 yarnId 匹配 | `src/fabricGeometry/structureInput.js:80`、`:32`、`:40`；`src/fabricGeometry/geometryChecks.js:142` |
| 参数/材质普通对象键 | JS 属性键转换成字符串，0与"0"同属性；但结构入口另行拒绝数字 ID | `src/domain/fabricBakeInput.js:40`；`src/fabricGeometry/structureInput.js:83`；`scripts/lib/structure-texture-input.mjs:37`；`scripts/export-structure-centerlines.mjs:74`、`:82` |
| 包内贴图路径 | String(ID) 再编码，两者对应同路径；mapAssets 先库规范化，不允许同库同时两条 | `src/actions/projectPackage.js:156`、`:162` |

这些是静态读码可以支持的行为差异；本步没有运行专门的 0/"0" 对照实验。

脚本中的 ID 比较补充（记录其依赖，不在本片段重复 §2.7 分类）：

- String 比较/归一化：`scripts/validate-classic2d-ios-ui.mjs:292`、`:289`；`scripts/validate-sop-machine-preview-input.mjs:108`；`scripts/validate-single-jersey-execution-integration.mjs:201`；`scripts/lib/yarn-simulation-observation.mjs:33`。
- strict 库记录定位/改写：`scripts/validate-classic-preview.mjs:347`；`scripts/validate-classic2d-ios-ui.mjs:363`；`scripts/validate-fabric-bake-service.mjs:54`（includes）/`:55`（indexOf）/`:160`/`:164`/`:197`/`:208`/`:210`；`scripts/validate-multi-yarn-renderer.mjs:280`；`scripts/validate-preview-mode-isolation.mjs:223`；`scripts/verify-fabric-bake-service.mjs:56`（原始 Set）/`:60`；`scripts/validate-yarn-length-input-integration.mjs:354`；`scripts/validate-yarn-library.mjs:66`/`:94`/`:207`/`:208`/`:250`/`:256`/`:291`/`:333`/`:378`；`scripts/validate-yarn-material-authority.mjs:224`。
- strict 派生 yarnId/槽位比较：`scripts/validate-classic-preview.mjs:332`；`scripts/validate-shared-yarn-computation.mjs:136`、`:141`；`scripts/validate-u1u2-domain.mjs:204`、`:222`、`:224`、`:245`；`scripts/browser-yarn-length-batch.mjs:45`、`:155`（DOM dataset 已为 string）；`scripts/export-structure-centerlines.mjs:75`。`scripts/verify-fabric-bake-service.mjs:240` 对排序 ID 数组 JSON.stringify 再比较。

### 2.2.3 ID 的其它用途

1. 包路径为 `assets/yarn/${encodeURIComponent(String(id)).replace(/\./g,"%2E")}/${slot}`；original 用 `${slot}.original`；读取必须完全等于重算路径，ZIP 文件名没有另加图扩展名（`src/actions/projectPackage.js:156`、`:169`、`:305`）。
2. 导出中心线的图文件名为 `<encodeURIComponent(yarnId)>_<map>.png`，并按小写检测输出名碰撞；材料字典以 yarnId 作键，curveIds 单列（`scripts/export-structure-centerlines.mjs:29`、`:82`、`:85`）。
3. fabricBake 签名保留记录 id（只排 name/createdAt/updatedAt/pbr 后单独处理 pbr），还含完整 Cam；因此数字/字符串 ID 会改变规范 JSON，而名称/时间本身不影响签名（`src/domain/fabricBakeInput.js:88`、`:93`）。这与本任务 H1（另外去 id）不同。
4. 表格 `data-yarn-id`、预览选项及结构线颜色 Map 使用 ID；结构的 yarnIdImage 中“0 背景，数组索引+1 曲线”并非库 ID（`src/views/feedYarnTable.js:120`；`src/components/runSimulation.js:76`、`:155`；`scripts/export-structure-centerlines.mjs:100`）。
5. `fabricForm` 内部分支使用同名 yarnId 表示 feed 拓扑索引，不能把这些 `0/1` 当作库身份；源头是 `yarnId:feed`，下游拓扑匹配属于另一领域对象（`src/fabricForm/topology/knitGraph.js:29`、`:39`；`src/fabricForm/topology/discretize.js:42`；`src/fabricForm/fabricFormTopology.js:33`）。

## 2.3 纱线库生命周期（读码）

| 事件 | 当前实际行为 | 源码依据 |
|---|---|---|
| 启动 | `GLOBAL_STATE.yarnLibrary` 初始化为 `[createYarnAsset(0, "Yarn 1")]`；分类默认 OTHER，创建/修改时间取当次 ISO 时间；不预置 PBR。registry 是新建的内存实例；启动只渲染视图、注册模拟与事件，没有恢复纱线库的入口。 | `src/state.js:34`；`src/domain/yarnLibrary.js:6`；`src/yarnTexture/yarnAssetRegistry.js:89`；`src/index.js:74` |
| 切换工作区 | 两组导航分别写 `workbenchMode` 与 `workspaceMode`，不改变纱线库或机器数据；纱线库视图从同一 `GLOBAL_STATE.yarnLibrary` 查询。 | `src/views/taskbar.js:23`；`src/views/taskbar.js:27`；`src/views/yarnLibrary.js:308` |
| 新建确认入口 | 顶栏打开确认框，确认后调用 `newPattern()`；文字明确“纱线库保留”。 | `src/views/taskbar.js:34`；`src/views/taskbar.js:54`；`src/i18n/translations.js:18` |
| 新建数据 | `newPattern` 不写 `yarnLibrary`，所以同一数组和全部纱线仍在；`retain` 保留当前库全部 PBR 与 original refs、回收其他登记（包括旧出图资产），清空 `fabricTextureBake`、Cam、排针，重置机号/范围/可织性设置；切到 machine 并增加 `projectGeneration`。它不重置 `workbenchMode`、`pendingYarnId`、查询或错误字段，不调用 `cancelYarnPbrImports`；这些是当前函数的边界，不能写成“新建清空所有 UI 状态”。 | `src/actions/importers.js:122`；`src/state.js:59`；`src/yarnTexture/yarnAssetRegistry.js:66` |
| 选择打开文件 | 顶栏“导入”调用隐藏 file input，接受 `.knitscape,.json,application/zip,application/json`；不是 Projects 列表。 | `src/views/taskbar.js:38`；`src/actions/importers.js:138` |
| `.knitscape` / ZIP 打开 | 以扩展名或 MIME 判为包，`readProjectPackage` 创建独立 registry，校验格式/能力/包项/尺寸，读 `project.json`，按整个库的贴图登记 lazy loader，再交 `loadJSON(project, staged, {allowBake:true})`。贴图字节要到 `getBlob` 才读取。 | `src/actions/importers.js:99`；`src/actions/projectPackage.js:260`；`src/actions/projectPackage.js:288`；`src/actions/projectPackage.js:304`；`src/yarnTexture/yarnAssetRegistry.js:21` |
| JSON 文件打开 | JSON.parse；有自有 `yarnLibrary` 字段时使用空的新 registry，旧 data URL 迁移进它；因此 JSON 文件中来自另一个会话的纯运行时 `assetRef` 不会自动存在。JSON 不允许包含需要包承载的 bake。 | `src/actions/importers.js:108`；`src/actions/importers.js:119`；`src/actions/projectPackage.js:120`；`src/actions/projectPackage.js:189` |
| `loadJSON` 直接调用 | 若有 `yarnLibrary`，优先使用传入 registry，否则 fork 当前 registry；这与“上传 JSON 文件从空 registry 开始”不同，直接调用可以承接当前已登记的 ref。完整验证后才替换全局登记和 dispatch；异常时清空 staged，不提交 state。 | `src/actions/importers.js:58`；`src/actions/importers.js:81`；`src/actions/importers.js:85`；`src/actions/importers.js:92` |
| 库整体替换还是合并 | 有 `yarnLibrary` 时，输入库经 normalize 后整体成为 action 的库，不与旧库合并；未带库但带 Cam 时保留旧库并补 Cam 引用；带库未带 Cam 时保留旧 Cam，并按旧 Cam 补库。仅有 Pattern、没有库也没有 Cam 时提示并返回 false，不提交。 | `src/actions/importers.js:16`；`src/actions/importers.js:24`；`src/actions/importers.js:65` |
| 缺失纱线补全 | normalize 用 String(id) 判重；对 feeds 中找不到的 yarnId 建 OTHER 纱，数字 ID 的名称是 `Yarn ${id+1}`，字符串 ID 的名称是 `Yarn ${id}`；不从名称猜物性。包 codec 自己调用 normalize 时没有 feeds，Feed 补全发生在 `loadJSON` 的 yarnProjectFields 阶段。 | `src/domain/yarnLibrary.js:36`；`src/domain/yarnLibrary.js:40`；`src/actions/projectPackage.js:161`；`src/actions/importers.js:30` |
| 成功导入时资产边界 | staged 只保留 action 库所有 PBR refs 加 bake refs；replaceWith 先清旧登记再接管 staged Map。未提供库的部分项目不使用 staged，只 retain 最终纱线库 PBR refs。导入会取消旧 PBR 导入请求、清 pending/error、增加项目代数。 | `src/actions/importers.js:30`；`src/actions/importers.js:81`；`src/actions/importers.js:89`；`src/yarnTexture/yarnAssetRegistry.js:81` |
| 异步导入过时 | `projectLoadRequest` 对每次文件加载和新建递增；读取完成时若已过时，清 staged 并返回 false；失败也不会把旧请求错误交给后来的项目。 | `src/actions/importers.js:99`；`src/actions/importers.js:112`；`src/actions/importers.js:122` |
| 保存内容 | `getProjectData` 直接取整个 `GLOBAL_STATE.yarnLibrary`；prepare 保存白名单里的整个库；create 遍历整个库的每个 PBR 槽位和 original，未按 Cam 分配过滤。因此未分配纱线及其贴图也进入项目包。 | `src/actions/exporters.js:7`；`src/actions/exporters.js:18`；`src/actions/projectPackage.js:11`；`src/actions/projectPackage.js:127`；`src/actions/projectPackage.js:161`；`src/actions/projectPackage.js:216` |
| “导出” | 顶栏设 `showDownload=true`，弹窗当前只有项目包按钮；调用 `downloadProject` → `createProjectPackage(getProjectData())` → Blob URL → 浏览器下载 `pattern.knitscape`，有 projectExporting 防重复；没有独立的纱线库导出按钮或命名保存对话框。键盘 s 也打开 showDownload。 | `src/views/taskbar.js:41`；`src/views/downloadModal.js:7`；`src/actions/exporters.js:28`；`src/utils.js:1`；`src/events/keypressEvents.js:4` |
| 本机服务保存（已存在但 UI 尚未接入） | Projects 服务接收 PUT 的完整包，临时落盘后 `readPackage` 校验，通过后安装/覆盖文件，不自行过滤未分配纱线。当前顶栏导出仍走上述浏览器下载；不能把服务能力误写为已有“保存项目”界面。 | `tools/local-service/projects.mjs:164`；`tools/local-service/projects.mjs:232`；`src/views/downloadModal.js:13` |
| 浏览器存储 | `src/` 的 localStorage/sessionStorage/indexedDB/storage 搜索只命中语言实现；键为 `knitscape-language`，读写语言；纱线记录在 GLOBAL_STATE、二进制在 registry Map，没有相应持久化读写。 | `src/i18n/index.js:4`；`src/i18n/index.js:13`；`src/i18n/languages.js:2`；`src/state.js:34`；`src/yarnTexture/yarnAssetRegistry.js:6` |
| 关闭浏览器后重新加载 | 重新执行模块时重建初始 Yarn 1 和空 registry；不会从之前的库恢复。用户需重新导入保存的项目包；此结论来自启动/存储代码，未做本轮浏览器实测，不推断浏览器崩溃恢复等平台特例。 | `src/state.js:34`；`src/yarnTexture/yarnAssetRegistry.js:89`；`src/index.js:91`；`src/actions/importers.js:138` |

## 2.4 贴图资产（读码）

| 项目 | 当前实现及限制 | 源码依据 |
|---|---|---|
| register | 接收 Blob 或 lazy Blob loader，每调用一次生成 `yarn-pbr-${++nextAssetId}`，写入独立 Map entry。没有内容哈希、Blob 身份比较或去重表。 | `src/yarnTexture/yarnAssetRegistry.js:1`；`src/yarnTexture/yarnAssetRegistry.js:8` |
| 缓存 | 同一 ref 的 getBlob 缓存 Promise；getObjectUrl 缓存 URL Promise；加载失败清缓存后允许下次调用重试。 | `src/yarnTexture/yarnAssetRegistry.js:21`；`src/yarnTexture/yarnAssetRegistry.js:40` |
| 引用计数 | **没有引用计数。** Entry 只有 source/blobPromise/url/urlPromise。release 立即 revoke URL 并删 entry，不检查其他纱线是否还引用；retain 是“只保留这个 Set 中的 ref”，既不增加计数也不创建引用。 | `src/yarnTexture/yarnAssetRegistry.js:13`；`src/yarnTexture/yarnAssetRegistry.js:56`；`src/yarnTexture/yarnAssetRegistry.js:66` |
| clear / fork / replaceWith | clear 对所有 ref 调 release；fork 复制元数据、保留 source/blobPromise，不复制 Blob 字节，清空新副本的 URL/urlPromise；replaceWith 先清目标再把传入 registry 的 Map 所有权移走，传入方变空。fork 的来源独立保留，适用于正在保存或采集快照的任务。 | `src/yarnTexture/yarnAssetRegistry.js:62`；`src/yarnTexture/yarnAssetRegistry.js:71`；`src/actions/projectPackage.js:210`；`src/views/fabricTextureWorkbench.js:192` |
| 同图给两支纱 | 两次正常导入会分别 register，产生不同 ref，不按字节去重；若代码人为让两支纱共享同 ref，getBlob 缓存可共享，但删/清/换任一支的 PBR 会直接 release 该 ref，不存在共享所有权保护。此为源码后果，不声称 UI 已出现共享 ref 案例。 | `src/yarnTexture/yarnScanTexture.js:276`；`src/yarnTexture/yarnAssetRegistry.js:8`；`src/actions/yarnLibrary.js:12`；`src/actions/yarnLibrary.js:61`；`src/actions/yarnLibrary.js:98`；`src/actions/yarnLibrary.js:111` |
| 包内是否重复存 | 保存为每个 `yarn ID × slot` push 独立 pending 条目，并分别 writer.add；即使两个 ref 指向相同字节，或者两个纱的 map 共享 ref，也会按两个 yarn 路径分别写入。包读取也逐 map register loader。 | `src/actions/projectPackage.js:216`；`src/actions/projectPackage.js:240`；`src/actions/projectPackage.js:304` |
| 路径规则 | `assets/yarn/<encodeURIComponent(String(id)) 且 .→%2E>/<slot>`；original 为 `<slot>.original`。读包白名单允许规定槽位，可选 .original；map 的 assetRef 必须精确等于按当前纱 ID/槽位算出的路径。bake 是独立 `fabricTexture/<key>.png`。 | `src/actions/projectPackage.js:156`；`src/actions/projectPackage.js:168`；`src/actions/projectPackage.js:274`；`src/actions/projectPackage.js:305`；`src/actions/projectPackage.js:74` |
| 旧 data URL 迁移 | 先 normalize，已有 ref 要求 registry.has；否则 effective=`processedDataUrl || dataUrl`，解码 PNG/JPEG/WebP base64 成 Blob 并登记，保留 fileName；当 dataUrl 与 effective 不同才另存 original，二者相同只保留一个 map。这是单张旧记录的 original/effective 折叠，不是跨纱线字节去重。 | `src/actions/projectPackage.js:175`；`src/actions/projectPackage.js:189` |
| PBR 导入原子性 | 一组选图全部验证成功后才 register；baseColor 生成最长边 ≤48 的小 PNG 预览（不是整图 data URL）；每槽位只允许一个可识别文件，允许缺槽。动作成功替换整组 PBR 后释放旧 PBR；导入被取消/该纱已删时释放新结果并不提交。 | `src/yarnTexture/yarnScanTexture.js:239`；`src/yarnTexture/yarnScanTexture.js:265`；`src/yarnTexture/yarnScanTexture.js:274`；`src/actions/yarnLibrary.js:87` |

## 2.5 纱线被引用的地方

依赖类型：**ID**（身份/关联/缓存）、**名称**（显示或输出）、**字段**（指定字段，如颜色/直径/物性/PBR元数据）、**整条记录**（规范化、传递、持久化或签名），**贴图字节**（Registry/ZIP 解码或哈希）。下表先列直接读取 Yarn Asset 的入口，再列只消费衍生引用的边界；检查脚本分类另见主报告 §2.7。

### 2.5.1 `src/` 直接读取与传递清单

| 位置 | 依赖类型及作用 | 证据 |
|---|---|---|
| state | 整条记录：启动 createYarnAsset(0)，同时持有库查询/错误与 pendingYarnId | `src/state.js:34` |
| domain/yarnLibrary | 整条记录：白名单规范化；ID：唯一/补齐/引用；名称/category/updatedAt：查询 | `src/domain/yarnLibrary.js:14`、`:40`、`:52`、`:56` |
| domain/yarnPhysicalProperties | category、linearDensity、fiberDensity、packingFraction 字段；不读取贴图/字节或 Feed 长度 | `src/domain/yarnPhysicalProperties.js:8`、`:31` |
| actions/yarnLibrary | 整条记录和 ID：增删改/查找/分配；PBR 引用：导入/释放；物性规范化；pendingYarnId 暂存原始资产 ID | `src/actions/yarnLibrary.js:16`、`:22`、`:33`、`:47`、`:61`、`:87`、`:120`、`:132` |
| actions/singleJerseyCamProgram | 整库传给 normalize，保留已有资产并补 feed 中的新 ID；Feed 字段自身独立存储 | `src/actions/singleJerseyCamProgram.js:119`、`:130`、`:180` |
| actions/importers | 整库/整条记录：导入替换或缺省保留、normalize补ID；PBR 引用：迁移/retain/replace/new | `src/actions/importers.js:20`、`:70`、`:81`、`:92`、`:124` |
| actions/exporters | 整库传入项目事实；无按路筛选 | `src/actions/exporters.js:7`、`:18`、`:33` |
| actions/projectPackage | 整条记录：规范化/持久化；ID：贴图路径；PBR各层元数据/原图与字节：迁移、存取包 | `src/actions/projectPackage.js:127`、`:156`、`:161`、`:189`、`:209`、`:304` |
| yarnTexture/yarnScanTexture | PBR 字段/字节：验证格式、导入文件、生成预览、registry登记；渲染材质规范化为另一结构 | `src/yarnTexture/yarnScanTexture.js:101`、`:207`、`:217`、`:239` |
| yarnTexture/yarnAssetRegistry | PBR 主图/original 的 assetRef；独立字节登记、懒读取、释放；不知道 yarn.id/name | `src/yarnTexture/yarnAssetRegistry.js:8`、`:21`、`:56`、`:91` |
| domain/yarnMaterial | ID 查库；字段 color/diameter/PBR 六图与重复长度；产生 material 来源，几何 key 仅依赖直径 | `src/domain/yarnMaterial.js:19`、`:95`、`:116` |
| domain/fabricBakeInput | 分配 ID、名称（报错）、category/三物性/color；签名读已分配纱线整条记录扣掉 name/时间，PBR 使用字节 SHA | `src/domain/fabricBakeInput.js:12`、`:18`、`:62`、`:88` |
| components/runSimulation | ID→名称 Map 用于预览筛选；库变化触发更新检查；整体材料依赖交下层 | `src/components/runSimulation.js:53`、`:76`、`:234`、`:249` |
| components/simulationCoordinator | 整库作为材料输入/worker计算请求；geometry signature 取直径、Feed signature含原始 yarnId 和长度输入 | `src/components/simulationCoordinator.js:17`、`:20`、`:141`、`:152` |
| components/simulationPreviewHost | 整库传给绘制场景，feed另传；不复制材质规范化规则 | `src/components/simulationPreviewHost.js:93` |
| simulation/computeYarnSimulation | 整库交 resolveFeedYarnPlies；输出快照含库和归一后的 ID/assignments；求解用解析后的 diameter | `src/simulation/computeYarnSimulation.js:41`、`:198`、`:226`、`:251`、`:266` |
| simulation/yarnRenderItems | 当前库或 snapshot 库经 material resolver；只用解析材质绘制，ID 控制可见与assignment标识 | `src/simulation/yarnRenderItems.js:15`、`:37`、`:68`、`:74` |
| views/yarnLibrary | 整条记录作详情；name/category/updatedAt筛选排序；color/previewDataUrl/PBR文件名显示；三物性编辑；ID用量/删除/分配 | `src/views/yarnLibrary.js:43`、`:51`、`:64`、`:103`、`:209`、`:242`、`:307` |
| views/feedYarnTable | Feed yarnId 与 pendingYarnId 查资产；读 name/color；点击传 ID 分配或打开库详情 | `src/views/feedYarnTable.js:116`、`:130`、`:176` |
| views/yarnLengthBatchSheet | 按批量 choice.yarnId 查 name/color，ID 选中/请求；不读PBR字节 | `src/views/yarnLengthBatchSheet.js:36`、`:87`、`:130` |
| views/yarnLengthDetailsSheet | 按槽位 yarnId 查 name 用于详情标题 | `src/views/yarnLengthDetailsSheet.js:46`、`:54` |
| views/fabricTextureWorkbench | ID选择/缓存，整条记录交材质resolver，name/id/color/repeat传合成材质；PBR assetRef/dataUrl读取字节解码像素 | `src/views/fabricTextureWorkbench.js:47`、`:140`、`:149`、`:192`、`:196`、`:628` |
| fabricTexture/structureTexturePipeline | ID查库，读name；实际 decoded PBR来自独立materialsByYarnId映射；库还传metadata | `src/fabricTexture/structureTexturePipeline.js:63`、`:73`、`:77`、`:118` |
| fabricTexture/structureTextureMetadata | ID→库名称，输出每条结构纱线的name及独立几何物性来源 | `src/fabricTexture/structureTextureMetadata.js:19`、`:45` |

以下文件虽命中相关名字，但不直接读取 Yarn Asset：`views/view.js` 只是调用纱线库页（`src/views/view.js:53`）；`i18n/translations.js` 是文字键值而非记录读取（`src/i18n/translations.js:33`）。`domain/yarnLengthBatch`、`domain/feedYarnStructure` 只依赖 Cam 的 yarnId/槽位/长度，与库 name/PBR 无关（`src/domain/yarnLengthBatch.js:25`、`:96`；`src/domain/feedYarnStructure.js:10`）。Classic renderer 读取渲染项的 ID/color/material，不直接查库（`src/simulation/classic2dRenderer.js:18`；`src/simulation/yarnRenderItems.js:78`）。

结构几何输入依赖分配 yarnId 与外部 yarnParameters，而不查 yarnLibrary；结构中心线和几何检查继续携带该 ID；其 ID 被更上层结构纹理管线用来查库（`src/fabricGeometry/structureInput.js:78`；`src/fabricGeometry/geometryChecks.js:142`、`:196`；`src/fabricTexture/structureCenterlines.js:43`）。

### 2.5.2 `scripts/` 库记录、贴图读取清单

| 脚本 | 依赖类型 | 读写／传递位置 |
|---|---|---|
| `scripts/lib/structure-texture-input.mjs` | 整库、ID/name、原始PBR字段、ZIP贴图字节（五图，不含height）；不走readProjectPackage规范化 | `:18`、`:21`、`:26`、`:31`、`:37`、`:39`；all-k静态记录 `:51` |
| `scripts/export-structure-centerlines.mjs` | ID/name查库；解码材料及原图文件引用；导出maps字节/文件名；几何材料按ID分组 | `:55`、`:59`、`:74`、`:82`；输入加载 `:160` |
| `scripts/bake-structure-texture.mjs` | 通过loader取得整库/PBR字节，交结构纹理管线；修改materialsByYarnId的fuzzBand，不写源库 | `:35`、`:44`、`:48` |
| `scripts/lib/yarn-simulation-observation.mjs` | 整库作为compute输入；派生ID可见过滤；不在此解码贴图 | `:13`、`:29`、`:33` |
| `scripts/validate-classic-preview.mjs` | 整条记录、ID/color、六槽/原图引用与包字节；传模拟/场景 | `:254`、`:270`、`:278`、`:347`、`:456` |
| `scripts/validate-classic2d-ios-ui.mjs` | ID/name/category/color/PBR元数据、库长度、选择/编辑/删除/显示 | `:292`、`:311`、`:317`、`:327`、`:348`、`:363` |
| `scripts/validate-fabric-bake-format.mjs` | 整库经包往返；三物性字段有无/值；无效属性导入 | `:219`、`:229`、`:230`、`:241` |
| `scripts/validate-fabric-bake-service.mjs` | 分配ID、三物性、类别默认、签名中的name/未分配记录/PBR字节变化 | `:54`、`:145`、`:151`、`:160`、`:162`、`:164`、`:208` |
| `scripts/validate-fabric-structure-texture.mjs` | loader整库/name/解码PBR字节，结构纹理输入及空库缺记录 | `:296`、`:300`、`:398`、`:412` |
| `scripts/validate-feed-yarn-material-assets.mjs` | ID、color/diameter/PBR；真实导入/清除/包往返/渲染 | `:133`、`:140`、`:198`、`:250`、`:255`、`:261`、`:270` |
| `scripts/validate-gauge-authority.mjs` | 整库作为项目形状（空库）、getProjectData/包往返；实际目标是Gauge而非资产字段 | `:37`、`:87`、`:114` |
| `scripts/validate-multi-yarn-renderer.mjs` | ID、记录/材质、PBR引用/字节与共享图；模拟输入 | `:125`、`:142`、`:146`、`:280`、`:327` |
| `scripts/validate-pbr-persistence.mjs` | 整库、所有PBR层、重复长度、字节大小/ZIP路径/原图迁移/懒加载 | `:86`、`:101`、`:105`、`:127`、`:155`、`:231`、`:238`、`:260`、`:307` |
| `scripts/validate-preview-mode-isolation.mjs` | ID/name/color/diameter/PBR记录变化、库UI模板、项目持久字段 | `:82`、`:174`、`:223`、`:239`、`:313` |
| `scripts/validate-project-load-lifecycle.mjs` | 整库/整条记录/name/PBR引用字节：打开、新建、时序与保存 | `:27`、`:67`、`:93`、`:112`、`:139`、`:219`、`:384`、`:512` |
| `scripts/validate-renderer-material-boundary.mjs` | 构造color/diameter/PBR/repeat字段，整库输入，读取解析后material.source | `:53`、`:55`、`:68`、`:100` |
| `scripts/validate-shared-yarn-computation.mjs` | 空库/metadata-only/PBR记录、ID与color改绘制；模拟输入 | `:66`、`:136`、`:138`、`:141`、`:165` |
| `scripts/validate-single-jersey-cam-editor.mjs` | 整条记录保留、缺ID补齐；保存 existingYarnReference 做比较 | `:105`、`:153` |
| `scripts/validate-single-jersey-execution-integration.mjs` | 显式库fixture与整库透传；ID转String作预期snapshot | `:183`、`:201`、`:419` |
| `scripts/validate-sop-machine-preview-input.mjs` | 遍历库；String ID回找manifest记录，验证SOP材料字段 | `:107`、`:108` |
| `scripts/validate-spandex-process-contract.mjs` | 构造固定ID/name/category记录；整库传模拟，导入/导出项目 | `:51`、`:63`、`:133` |
| `scripts/validate-u1u2-domain.mjs` | 整库引用在New后保留、旧JSON空库；批量请求使用Feed ID | `:154`、`:156`、`:160`、`:169` |
| `scripts/validate-workspace-mode.mjs` | 整库对象身份（工作区切换/新建保留） | `:20`、`:43`、`:46` |
| `scripts/validate-yarn-length-batch-integration.mjs` | 整库项目状态保持；批量目标用Feed ID；库无直接PBR读取 | `:47`、`:79`、`:173` |
| `scripts/validate-yarn-length-input-integration.mjs` | 库ID是否覆盖各路引用；整项目导出/导入 | `:163`、`:354`、`:369` |
| `scripts/validate-yarn-length-structure-integration.mjs` | 经库actions改变ID/分配结构；getProjectData/包传整库 | `:26`、`:110`、`:148`、`:151` |
| `scripts/validate-yarn-library.mjs` | 所有库字段、ID、增删改/赋路、PBR六层/字节迁移、物性与库界面 | `:43`、`:66`、`:102`、`:182`、`:232`、`:291`、`:316`、`:378`、`:424` |
| `scripts/validate-yarn-material-authority.mjs` | color/diameter/PBR/repeat与解析source、库ID、包保留、缓存影响 | `:57`、`:135`、`:207`、`:210`、`:218`、`:224` |
| `scripts/validate-yarn-scan-texture.mjs` | 读取库视图源码/i18n键，检查保留的贴图控件；不读取运行时Yarn Asset | `:40`、`:41`、`:46` |
| `scripts/validate-yarn-simulation-worker.mjs` | 整库传worker；ID/name/color/diameter fixture、改色、空库切页 | `:117`、`:153`、`:239`、`:290` |
| `scripts/verify-fabric-bake-service.mjs` | ID定位、名称识别参考样本、三物性写入副本、包与材料字节；按派生ID比对 | `:54`、`:56`、`:60`、`:63`、`:67`、`:238` |

上表相对行号均相对于同一行左栏的完整脚本路径；例如 `scripts/validate-pbr-persistence.mjs:105`。本片段列依赖类型，不把这些脚本的历史通过状态当成本轮验证。

仅携带 ID 或整项目的补充引用（不直接读取库记录字段）：

- `scripts/lib/fabric-geometry-review.mjs:23` 读取 Cam assignment.yarnId 组成几何参数；`scripts/run-fabric-geometry-review.mjs:31`、`:37` 输出派生 yarnId；不是库记录或贴图的读取器。
- `scripts/browser-yarn-length-feedback.mjs:17`、`:31` 读取 DOM dataset.yarnId；`scripts/browser-yarn-length-batch.mjs:45`、`:155` 比较这些 DOM 身份；不直接读取库记录。
- `scripts/validate-yarn-length-failure-integration.mjs:145` 和 `scripts/validate-yarn-length-result-integration.mjs:123` 调用 getProjectData 间接携带整库，但其调用点检查的是项目/结果字段；`scripts/validate-two-ply-yarn.mjs:306`、`scripts/validate-yarn-length-parameters.mjs:128` 读取的是导出的旧 yarnPlies，不是 Yarn Asset。
- `scripts/validate-yarn-simulation-characterization.mjs:158`、`scripts/validate-yarn-length-solver.mjs:237` 创建 `yarn-<index>` Feed fixture ID；不产生持久公共纱线身份。
- `scripts/fixtures/fabric-bake-service/process.mjs:34` 按 job.yarnParameters 的对象键生成测试结构输出；`:49` 写 yarnId 图通道，是服务fixture，不查 yarnLibrary。
- `scripts/lib/legacyPlainJerseyTopology.mjs:46`、`:82` 及 `scripts/lib/fabricFormPeriodicContactChecks.mjs:38` 处理的是 topology feed索引，不是资产库ID；与 `src/fabricForm/topology/knitGraph.js:29` 的领域边界一致。

### 2.5.3 事实与未知边界

FACT：源码有整库规范化/持久化、按ID取字段、按ID关联但字节另存三种消费方式，不能仅替换一个UI数组就概括所有依赖。具体消费者和依赖已经在上述表逐项定位。

UNKNOWN：以上静态代码不能证明实际项目中混合number/string ID、额外PBR字段、同名异ID或同ID异内容的分布；这些数量与冲突须以主报告 §3 包扫描结果为准。此片段不推定“同一支纱”规则，也不决定公共库存储格式。

## 2.6 纱线库界面（读码）

`src/views/yarnLibrary.js` 使用左列表、右详情；选中项/删除弹窗/物性单位与错误是模块内 UI 状态，分配待选纱线仍为全局 pendingYarnId。项目代数变更时清选择、删除目标及物性 UI 缓存（`src/views/yarnLibrary.js:16`、`:307`）。以下键前缀未特别注明均为 `yarnLibrary.`；这里只列实际功能和可达文字，旧词条不算新能力。

| 功能 | 操作与约束 | i18n 键及依据 |
|---|---|---|
| 进入、选中详情 | 当前路径是 Classic 2D → 纱线库；openYarnLibraryForAsset 可按 ID 选中并清空搜索/分类；列表点击选中，筛选后选中项消失则取结果首项。 | `workspace.workbench/classic2d/navigation/yarns`（`src/views/taskbar.js:22`）；`src/views/yarnLibrary.js:28`、`:313`、`:339` |
| 新增 | 新增 OTHER；以“新纱线”“新纱线 2…”避开当前已有同名；不要求新建时手输名称。 | `add/newName/newNameNumbered`（`src/views/yarnLibrary.js:43`、`:321`；`src/i18n/translations.js:41`、`:65`） |
| 改名/分类 | 名称 trim 后非空，change 即保存；分类下拉 T/CD/N/OP/OTHER（分类值直接显示，不是翻译键）；保留 createdAt，更新 updatedAt；无单独编辑/保存按钮。 | `basicInfo/name/nameRequired/category/categoryHelp`（`src/views/yarnLibrary.js:259`；`src/actions/yarnLibrary.js:33`；`src/domain/yarnLibrary.js:4`） |
| 颜色 | CSS 颜色文本框，非空且 CSS.supports 时需有效；写 color/updatedAt；列表与详情用 pbr.baseColor+previewDataUrl 优先显示色样，否则解析回退颜色。 | `appearance/previewImmediate/fallbackColor/colorInvalid/appearanceHelp`（`src/views/yarnLibrary.js:51`、`:145`） |
| PBR | 一次多选 PNG/JPG/WebP，导入/替换整组，清除；显示 baseColor 小预览、已识别槽位文件名；异常映射三种提示。 | `pbrMaps/pbrImport/pbrReplace/pbrClear/pbrHelp/pbrImportFailed/pbrUnrecognized/pbrAmbiguous/map.baseColor/map.normal/map.roughness/map.height/map.ambientOcclusion/map.metallic`（`src/views/yarnLibrary.js:91`、`:103`；`src/i18n/translations.js:54`、`:84`） |
| 贴图物理长度 | 有 pbr 时显示 mm 数值；空值移除，非空须有限正数；不是实测证明字段。 | `pbrRepeatLength/pbrRepeatInvalid`（`src/views/yarnLibrary.js:127`；`src/actions/yarnLibrary.js:77`） |
| 物性 | 线密度 tex/D 选择、纤维密度 g/cm³、填充率；blur/Enter 提交，空值移除；线密度/密度有限正数，填充率 (0,1]；单位切换修改已填线密度的 unit，不做数值换算；未填显示“未填”或解析出的“假设值”，不把假设写入 asset。旧项目代数的焦点提交被忽略。 | `physicalProperties/physicalPropertiesEffect/linearDensity/linearDensityUnit/fiberDensity/packingFraction/physicalMissing/physicalAssumed/physicalPropertiesHelp/physicalPositiveInvalid/physicalPackingInvalid`（`src/views/yarnLibrary.js:170`、`:209`；`src/actions/yarnLibrary.js:47`；`src/i18n/translations.js:4`） |
| 删除 | 更多菜单→确认；在用时菜单禁用，确认按钮再次查 usage；动作再次按规范化 feeds 和 String ID 检查引用，不允许删在用纱；成功释放贴图、取消该纱在途 PBR 导入、移除记录，若 pending 对应则清空。 | `more/deleteMenu/deleteConfirmation/deleteBody/delete/deleteInUseHelp/inUse`、`newProject.cancel`（`src/views/yarnLibrary.js:253`、`:293`；`src/actions/yarnLibrary.js:61`；`src/domain/yarnLibrary.js:52`） |
| 分配到路 | 详情按钮仅写 pendingYarnId 并返回 machine；之后点路表纱线名替换槽位、点 + 追加槽位；未选择 pending 时这两个入口打开库。分配前不改 Cam；替换 relaxedWithDraft 关系会清旧实测长度/牵伸；“完成”清 pending。 | `assignToFeeds`（`src/views/yarnLibrary.js:250`）；`iosFeed.add/assignment`、`common.done`（`src/views/feedYarnTable.js:127`、`:194`）；`src/actions/yarnLibrary.js:120`、`:132` |
| 使用情况 | 按每路每槽位统计，相邻路显示范围；列表显示“n路在用”或未用，详情按槽位列使用路；跳转按钮仅回 machine，不另选某路。 | `inUseFeeds/unused/usedAtFeeds/feedSeparator/usageTitle/usageRow/goToMachine`（`src/views/yarnLibrary.js:63`、`:281`） |
| 搜索/筛选/排序 | 只按名称 trim+小写 substring 搜索；分类筛选；名称 localeCompare（numeric/base），ID 打破同名并列；更新时间降序，时间相同回名称。 | `search/category/all/sort/sortName/sortUpdated/empty/listHelp`（`src/views/yarnLibrary.js:323`；`src/domain/yarnLibrary.js:56`） |
| 列表/详情信息 | 名称、分类、PBR是否设置、使用情况、更新时间；不展示 ID 生成算法；头部时间按当前语言 locale 显示。 | `pbrSet/pbrUnset/detailSummary`（`src/views/yarnLibrary.js:247`、`:341`） |

四语词典区块从 `src/i18n/translations.js:2`（zh-CN）、`:368`（zh-TW）、`:734`（en）、`:1100`（vi）开始；`getTranslation` 按当前语言→默认语言→原 key 回退（`src/i18n/index.js:34`）。当前视图使用的完整 `yarnLibrary.*` 静态与动态键已归入上表；词典还有 `updated/edit/save/pending/assignHelp/cancel/rendererLimit/addSlot/removeSlot` 等旧键（`src/i18n/translations.js:40`、`:42`、`:46`），当前库视图没有对应编辑/保存/独立旧分配控件，不能仅凭键存在宣称具备该 UI（`src/views/yarnLibrary.js:242`、`:307`）。

关联路表还允许移除纱线槽（至少保留一槽），该行为修改 feed 引用，不删除库记录；“更多”键为 `iosFeed.rowMore/removeYarn`（`src/views/feedYarnTable.js:163`；`src/actions/yarnLibrary.js:151`）。物性面板不提供历史 `diameter` 编辑框；现有三个可写字段名单仅 linearDensity/fiberDensity/packingFraction（`src/actions/yarnLibrary.js:49`；`src/views/yarnLibrary.js:218`）。

## 2.7 现有检查（读码，未执行）

### 范围与计数口径

先以 `rg -l yarnLibrary scripts --glob '*.mjs'` 清点 31 个字面命中文件，再扩展 `yarnAsset|yarnTexture|normalizeYarnPbr|pbr|assetRef|processedDataUrl|baseColor` 及 imports/callers。31 个字面命中包含 27 个检查入口、2 个操作 CLI、2 个纯 helper。追加 5 个实际使用旧纱字段或纱线图的入口后，共 **32 个检查入口**；另有 **6 个真正含纱图场景断言的检查模块**，共 **38 个检查源码文件**。支持工具与误命中列在附录，不膨胀检查计数。

类别：(a) 打开更换库相关；(b) 新建保留库；(c) 保存包含未分配纱；(d) ID 形式/生成/路径表示；(e) 字段、图及消费者、与归属无关。同一文件可属多类。

- 类别只计包含直接或明确间接断言的检查源码文件；fixture_only 本身不使某个类别计数。尤其固定字符串/数字 ID 不属于 d。
- a=2 是更换项目/资源及局部库字段的相关间接覆盖；未发现两个 ID 集不相交的旧/新库加完整成员断言，不能写为已充分验证整库替换。
- c=5 都由未分配 fixture（或 New 后 Cam=null）结合保存后库/字段断言形成组合覆盖；未见名为只保存已分配/保留未分配政策的专门断言。
- d=3 含新增唯一性及补 ID、ID 编码为包路径、旧默认 ID 显示字符串化；未见 addYarnAsset 时间戳格式或同毫秒碰撞后缀的专门断言。
- 通用图片辅助模块按支持工具附录，不与真正含纱图场景的 6 个检查模块重复计数。

### 逐脚本清点

#### 1. `scripts/validate-yarn-library.mjs` — (a) (c) (d) (e)

- **直接断言**：`scripts/validate-yarn-library.mjs:43–51`。连续新增 100 支，断言 ID 去重后为 100，库含已有默认纱共 101 条；记录键与时间戳有效。没有匹配 yarn-<毫秒> 或碰撞后缀的断言。
- **直接断言**：`scripts/validate-yarn-library.mjs:54–100`。查询/排序不改库；修改名称/分类保留 createdAt；分配 N 槽保留纱长及机器执行；在用禁止删除，未用可删除。
- **间接/组合覆盖**：`scripts/validate-yarn-library.mjs:102–118`。清空库后 loadJSON 与先前整库 deepEqual；Pattern-only 输入不改变库。未放入不相交旧库，故不能区分整体替换与按 ID 合并。
- **直接断言**：`scripts/validate-yarn-library.mjs:179–261`。PBR 全/部分/缺省、assetRef 字节、懒读、repeat 合法性、编辑不动 Cam、替换清除及失败保留；JSON PBR 往返。
- **直接断言**：`scripts/validate-yarn-library.mjs:262–267`。normalizeYarnLibrary 为缺失 Feed ID 补出 id='old-yarn'、category='OTHER'；默认隐式 yarnId 0 受删除保护。
- **间接/组合覆盖**：`scripts/validate-yarn-library.mjs:290–317`。downloadProject→loadProjectFile 后整库名称数组相等，未分配 ids[97] 的贴图及 repeat=12 存活；旧 assetRef/URL 被释放。c 来自新增大量未分配纱+整库往返组合。
- **直接断言**：`scripts/validate-yarn-library.mjs:319–364`。坏包/缺资产导入原子失败；旧异步 PBR/文件请求不污染后开项目；新项目同 ID 的 PBR 不被旧导入恢复。
- **直接断言**：`scripts/validate-yarn-library.mjs:370–441`。物性输入提交/清除/非法回退/单位、项目往返、求解与预览无变化；i18n 键。

a 为局部及资源更换的间接覆盖；c 为组合覆盖。d 验证唯一性和补纱 ID，不验证时间戳字符串形状。

#### 2. `scripts/validate-project-load-lifecycle.mjs` — (a) (b) (c) (e)

- **仅 fixture / 输入准备**：`scripts/validate-project-load-lifecycle.mjs:22–31`。构造同一 ID shared-yarn、不同 name、含 data URL 贴图的项目，Cam=null。
- **直接断言**：`scripts/validate-project-load-lifecycle.mjs:66–84`。过期/失败请求后状态、项目数据、Blob 引用及告警保持不变。
- **直接断言**：`scripts/validate-project-load-lifecycle.mjs:92–98`。newPattern 后 yarnLibrary 同一数组引用。
- **间接/组合覆盖**：`scripts/validate-project-load-lifecycle.mjs:126–140`。最新加载的 name 覆盖同 ID 原名称；未验证旧库独有 ID 被移除。
- **间接/组合覆盖**：`scripts/validate-project-load-lifecycle.mjs:208–258`。JSON/包成功加载后名称/字节正确；提交后订阅者错误仍释放旧 ref、转交新资源。覆盖打开更换，但不是异库全集比较。
- **间接/组合覆盖**：`scripts/validate-project-load-lifecycle.mjs:372–385`。加载 Round trip→New→保存/读包，仍有 shared-yarn；此时 Cam=null，因此覆盖保存含未分配纱。
- **直接断言**：`scripts/validate-project-load-lifecycle.mjs:509–524`。New 一次原子提交清机器/尺寸/Gauge，同时保持库数组及贴图 Blob。

#### 3. `scripts/validate-pbr-persistence.mjs` — (c) (d) (e)

- **直接断言**：`scripts/validate-pbr-persistence.mjs:12–70`。Registry 懒读/并发去重/重试/fork/释放/URL/replaceWith 所有权转移。该 replaceWith 是资产 Registry，不是 yarnLibrary 整库替换断言。
- **直接断言**：`scripts/validate-pbr-persistence.mjs:79–108`。Cam=null 的 full/../纱线、partial、absent fixture；manifest assetRef 必须为 assets/yarn/full%2F%2E%2E%2F%E7%BA%B1%E7%BA%BF/<slot>。d 是 ID 到路径的编码形式。
- **间接/组合覆盖**：`scripts/validate-pbr-persistence.mjs:121–157`。无分配库中的 full、partial、absent 记录/PBR/重复长度与字节往返；迁移原/处理图，原图相同只存一份。c 为 Cam=null fixture 与逐条读取断言的组合。
- **直接断言**：`scripts/validate-pbr-persistence.mjs:224–261`。非法/缺失路径、缺库、尺寸不符、容量过限、缺资产及 CRC 异常拒绝。
- **间接/组合覆盖**：`scripts/validate-pbr-persistence.mjs:295–314`。可选 --stress：Cam=null 下 100 支 × 5 图，读回库长 100、元数据懒读、首尾字节 SHA；本轮没有执行该模式。

#### 4. `scripts/validate-feed-yarn-material-assets.mjs` — (c) (e)

- **直接断言**：`scripts/validate-feed-yarn-material-assets.mjs:166–180`。Feed ID→PBR 绑定、无 PBR 回退、读库/解析不读取贴图、输入不变、未分配纱不读其图。
- **直接断言**：`scripts/validate-feed-yarn-material-assets.mjs:189–247`。共享图引用但每支 repeat 独立；改 repeat/Gauge 不变几何且无图工作；隐藏/未用路不读图；Asset PBR 优先于旧 texture。
- **间接/组合覆盖**：`scripts/validate-feed-yarn-material-assets.mjs:249–274`。Cam=null 保存 normal-only，清 PBR 后开包恢复该未分配纱的贴图（新 ref）；c 为 fixture+恢复断言组合。替换/清除旧贴图资源、懒加载、运行态无 data URL。

#### 5. `scripts/validate-fabric-bake-format.mjs` — (c) (e)

- **仅 fixture / 输入准备**：`scripts/validate-fabric-bake-format.mjs:52–54`。ordinary 项目 yarnLibrary=[]；不是打开整体替换断言。
- **直接断言**：`scripts/validate-fabric-bake-format.mjs:184–215`。共享 Registry 的 fabricTextureBake 资产保存/失败保留/New释放/项目更换释放；这些是面料烘焙资产，不能记为 b 新建保留纱线图。
- **间接/组合覆盖**：`scripts/validate-fabric-bake-format.mjs:218–242`。normalizeYarnLibrary 校验可选物性；普通项目 Cam=null 时加入 physical-fixture，pack/read 后三个物性逐项相等，因此间接覆盖未分配纱保存。缺省不补字段、非法字段拒绝且导入不改状态。

#### 6. `scripts/validate-u1u2-domain.mjs` — (b)

- **仅 fixture / 输入准备**：`scripts/validate-u1u2-domain.mjs:120–121`。载入 SOP 包供可织性设置检查使用。
- **直接断言**：`scripts/validate-u1u2-domain.mjs:154–159`。New 后 yarnLibrary 与此前同一引用；同时保存/读包只断言版本/能力，不断言库成员。
- **仅 fixture / 输入准备**：`scripts/validate-u1u2-domain.mjs:160–163`。旧 JSON yarnLibrary=[]，用于缺省可织性设置兼容，不证明 a。

#### 7. `scripts/validate-workspace-mode.mjs` — (b) (e)

- **直接断言**：`scripts/validate-workspace-mode.mjs:20–33`。工作区快照含 yarnLibrary，切换工作区保持这些业务数据相等。
- **直接断言**：`scripts/validate-workspace-mode.mjs:43–49`。New 后 yarnLibrary 与此前同一引用；机器清空、尺寸/Gauge 重置。

#### 8. `scripts/validate-multi-yarn-renderer.mjs` — (d) (e)

- **直接断言**：`scripts/validate-multi-yarn-renderer.mjs:124–160`。构造带贴图库并按 Feed 渲染，断言库/Feed 输入不变。
- **直接断言**：`scripts/validate-multi-yarn-renderer.mjs:270–306`。实际 Assignment ID 去重、各槽图引用归属正确、多纱独立材料及路径。
- **直接断言**：`scripts/validate-multi-yarn-renderer.mjs:346–351`。旧 Cam 默认 yarnId 的显示 ID 列表必须等于 String(oldCam.feeds[0].yarns[0].yarnId)；d 是输出字符串表示，不是新增库 ID 算法。
- **直接断言**：`scripts/validate-multi-yarn-renderer.mjs:364–387`。无分配/旧隐式 ply 不产生纱线选择；未用 Feed 不产生 ID 选项；旧多股图引用保留。

#### 9. `scripts/validate-classic2d-ios-ui.mjs` — (e)

- **直接断言**：`scripts/validate-classic2d-ios-ui.mjs:290–316`。SOP 在用纱 PBR 控件、删除禁用、分配 pendingYarnId 尚不改 Feed、repeat 编辑校验。
- **直接断言**：`scripts/validate-classic2d-ios-ui.mjs:317–343`。新增默认名称唯一（不是 ID 形式断言）、改名/空名拒绝/分类/颜色/确认删除/剩余选择。
- **直接断言**：`scripts/validate-classic2d-ios-ui.mjs:347–365`。i18n 文本、用户纱名在路表和库中原样显示。

#### 10. `scripts/validate-classic-preview.mjs` — (e)

- **直接断言**：`scripts/validate-classic-preview.mjs:252–273`。双纱六图/原图 package fixture；开包只读目录/manifest，资产 refs/repeat 保留。两支都有分配，不是 c。
- **直接断言**：`scripts/validate-classic-preview.mjs:347–352`。最新库颜色用于渲染。
- **直接断言**：`scripts/validate-classic-preview.mjs:435–437`。整个加载→计算→Classic 渲染不发生 PBR 资源工作且输入摘要不变。
- **直接断言**：`scripts/validate-classic-preview.mjs:450–463`。再次保存/读包，忽略运行 ref 后整项目相等，图名/原图/处理图字节一致，Classic dispose 不释放项目图。

#### 11. `scripts/validate-fabric-bake-service.mjs` — (e)

- **直接断言**：`scripts/validate-fabric-bake-service.mjs:143–166`。分类物性缺省/显式值来源、denier 转 tex、缺库/缺物性错误；签名依赖已分配物性和贴图字节，忽略改名及新增未分配纱。后者不是 c（没有断言保存成员）。
- **直接断言**：`scripts/validate-fabric-bake-service.mjs:206–211`。改名保存不使 bake stale；修改已分配线密度会 stale。

#### 12. `scripts/validate-fabric-structure-texture.mjs` — (e)

- **仅 fixture / 输入准备**：`scripts/validate-fabric-structure-texture.mjs:14`。通过 structure-texture-input 读取项目库及 PNG。
- **直接断言**：`scripts/validate-fabric-structure-texture.mjs:256–263`。像素选择相应纱材料，metallic 对其他纱默认零。
- **仅 fixture / 输入准备**：`scripts/validate-fabric-structure-texture.mjs:296–300`。各 case 从 loaded.yarnLibrary/materialsByYarnId 传给烘焙。
- **直接断言**：`scripts/validate-fabric-structure-texture.mjs:354–371`。各纱贴图重复周期、metadata、无毛羽 plating 的材料规则。
- **直接断言**：`scripts/validate-fabric-structure-texture.mjs:397–405`。缺纱线库记录拒绝；无扫描图时 metadata 标注纯色回退。

#### 13. `scripts/validate-gauge-authority.mjs` — (e)

- **直接断言**：`scripts/validate-gauge-authority.mjs:109–123`。非法 Gauge 的 JSON/包被拒绝，当前状态与已登记 Blob 不变。空 yarnLibrary 只是 fixture，不证明整体替换或未分配纱保存。

#### 14. `scripts/validate-renderer-material-boundary.mjs` — (e)

- **仅 fixture / 输入准备**：`scripts/validate-renderer-material-boundary.mjs:46–68`。用 metadata/color/diameter/map/repeat/full 六种库记录作为 Feed 材料边界输入。
- **直接断言**：`scripts/validate-renderer-material-boundary.mjs:80–131`。直接断言所有明确分配槽绘制、输入不变、各材料变体拓扑一致及同有效直径几何一致；materialSource 等矩阵字段只记录输出，不能称为有期望值的独立断言。

#### 15. `scripts/validate-preview-mode-isolation.mjs` — (e)

- **仅 fixture / 输入准备**：`scripts/validate-preview-mode-isolation.mjs:81–85`。A/B 库记录作为实际机器预览输入。
- **直接断言**：`scripts/validate-preview-mode-isolation.mjs:173–176`。颜色、名称、repeat 元数据变化不变求解/几何。
- **直接断言**：`scripts/validate-preview-mode-isolation.mjs:223–225`。已分配纱直径变化触发 Machine 几何重算。
- **直接断言**：`scripts/validate-preview-mode-isolation.mjs:310–324`。库视图存在，颜色/repeat 输入隔离快捷键。

#### 16. `scripts/validate-shared-yarn-computation.mjs` — (e)

- **仅 fixture / 输入准备**：`scripts/validate-shared-yarn-computation.mjs:65–67`。基础计算 fixture yarnLibrary=[]。
- **直接断言**：`scripts/validate-shared-yarn-computation.mjs:138–141`。最新库颜色被 feedYarnPlies 和每个 A 材料项共同使用。
- **直接断言**：`scripts/validate-shared-yarn-computation.mjs:163–167`。仅 metadata 的 Asset 不引入旧伴纱序列遮罩。

#### 17. `scripts/validate-single-jersey-cam-editor.mjs` — (e)

- **直接断言**：`scripts/validate-single-jersey-cam-editor.mjs:105–153`。设置 Feed 槽前保存已有库记录，设置后 deepEqual，确认已有库事实不变。断言说明文字提到补缺失 ID，但该处没有对新补出记录的形式/成员做断言。

#### 18. `scripts/validate-single-jersey-execution-integration.mjs` — (e)

- **仅 fixture / 输入准备**：`scripts/validate-single-jersey-execution-integration.mjs:183–186`。库含数字 0、字符串 thread-b、unused；ID 类型仅为 fixture。
- **直接断言**：`scripts/validate-single-jersey-execution-integration.mjs:417–420`。机器计算收到与运行态同一 yarnLibrary 引用。
- **间接/组合覆盖**：`scripts/validate-single-jersey-execution-integration.mjs:664–680`。实际 SOP 包→loadJSON→预览入口消除空态；库/贴图随包输入，但未独立断言替换或 ID 格式。

#### 19. `scripts/validate-yarn-length-input-integration.mjs` — (e)

- **直接断言**：`scripts/validate-yarn-length-input-integration.mjs:351–355`。SOP 8 路每路 2 支，所有 Feed yarnId 能在当前库按严格相等找到；验证引用完整性，不验证 ID 生成形式。

#### 20. `scripts/validate-yarn-length-batch-integration.mjs` — (e)

- **直接断言**：`scripts/validate-yarn-length-batch-integration.mjs:76–81`。批量纱长写入保持 yarnLibrary 引用及 Gauge/尺寸/排针不变。

#### 21. `scripts/validate-yarn-length-structure-integration.mjs` — (e)

- **直接断言**：`scripts/validate-yarn-length-structure-integration.mjs:66–73`。通过库 action 删除/移位 Feed 槽后旧批量选择拒绝。
- **直接断言**：`scripts/validate-yarn-length-structure-integration.mjs:84–89`。改纱名、清 PBR 属非结构编辑，不使批量结构 revision 失效。
- **直接断言**：`scripts/validate-yarn-length-structure-integration.mjs:92–108`。库 action 更换 Assignment 后旧选择拒绝，新增分配保留模式但清旧纱长过程事实。

#### 22. `scripts/validate-spandex-process-contract.mjs` — (e)

- **仅 fixture / 输入准备**：`scripts/validate-spandex-process-contract.mjs:50–63`。push 固定字符串 ID 的裸氨纶记录并传库给仿真；用于纱长语义比较，没有库生命周期或 ID 生成断言。
- **间接/组合覆盖**：`scripts/validate-spandex-process-contract.mjs:132–134`。重新导入后经同一 diagnostics（传入 yarnLibrary）得到的全部纱长行与名义结果相等；仅消费者计算回归，未独立断言库内容或库归属。

#### 23. `scripts/validate-sop-machine-preview-input.mjs` — (e)

- **直接断言**：`scripts/validate-sop-machine-preview-input.mjs:102–128`。从库/包映射找每张图与原图，运行 assetRef 替换为包路径+字节 SHA；必须有原始映射，不能无声丢字段。
- **间接/组合覆盖**：`scripts/validate-sop-machine-preview-input.mjs:179–186`。最终完整预览输入对不可再生基线相等，间接覆盖材质/图 bytes 和 ID 值。运行 assetRef 被有意规范化，不断言 yarn-pbr-N 生成形式。

#### 24. `scripts/validate-yarn-material-authority.mjs` — (e)

- **直接断言**：`scripts/validate-yarn-material-authority.mjs:63–128`。Asset 的 color/diameter/PBR/repeat 字段优先与旧值回退，金属图识别、缺字段和非法直径/颜色处理。
- **直接断言**：`scripts/validate-yarn-material-authority.mjs:163–188`。颜色/repeat 不触发求解、直径变化触发缓存失效、非法值回退。
- **直接断言**：`scripts/validate-yarn-material-authority.mjs:198–233`。运行态分配/材料修改，保存→开包后的颜色/直径/metallic/repeat 保留；派生来源字段不入项目；PBR action 不使纱长失效。

#### 25. `scripts/validate-yarn-scan-texture.mjs` — (e)

- **直接断言**：`scripts/validate-yarn-scan-texture.mjs:15–37`。静态源码断言扫描贴图归一化覆盖各 PBR 槽、专用 map helper 及 processedDataUrl 回退。
- **直接断言**：`scripts/validate-yarn-scan-texture.mjs:40–55`。库视图保留 PBR 导入/清除/图元数据及 i18n 键。

#### 26. `scripts/validate-yarn-simulation-worker.mjs` — (e)

- **仅 fixture / 输入准备**：`scripts/validate-yarn-simulation-worker.mjs:107–118`。SOP 加载后库随机器计算输入传入 Worker。
- **直接断言**：`scripts/validate-yarn-simulation-worker.mjs:237–242`。颜色等外观变更不终止活跃 Worker。
- **仅 fixture / 输入准备**：`scripts/validate-yarn-simulation-worker.mjs:290–294`。空库用于面料工作台说明文字检查；没有打开整库替换断言。

#### 27. `scripts/verify-fabric-bake-service.mjs` — (e)

- **直接断言**：`scripts/verify-fabric-bake-service.mjs:51–68`。SOP 必须恰有 2 个已分配 ID，库中有记录且名称是 N6/W(6040) 或 20D裸氨纶；写明确的参考物性到归档准备包。ID 本身不设格式断言。
- **仅 fixture / 输入准备**：`scripts/verify-fabric-bake-service.mjs:63–65`。物性是 FT-3-1c 软件等价比较参考值，并明确不是新测量。本轮仅阅读，未执行服务/Blender。

#### 28. `scripts/validate-two-ply-yarn.mjs` — (e)

- **直接断言**：`scripts/validate-two-ply-yarn.mjs:84–120`。静态断言 yarnScanTexture 暴露处理/归一化、processedDataUrl、enabled/maxSize 等字段。
- **间接/组合覆盖**：`scripts/validate-two-ply-yarn.mjs:351–393`。旧 texture 参数/PBR fixture 输入 Pattern JSON，随后断言 getProjectData 的固定兼容 plies；不能当成旧纹理真实持久化断言。

#### 29. `scripts/validate-yarn-length-parameters.mjs` — (e)

- **直接断言**：`scripts/validate-yarn-length-parameters.mjs:29–43`。静态读取 yarnScanTexture 模块，断言 lengthScaleY 的 0.9/1.1 clamp。
- **直接断言**：`scripts/validate-yarn-length-parameters.mjs:154–163`。normalizeYarnPly 的 lengthScaleY 上下界；仅兼容纱字段，不验证公共/项目库归属。

#### 30. `scripts/validate-yarn-texture-v-range.mjs` — (e)

- **直接断言**：`scripts/validate-yarn-texture-v-range.mjs:12–26`。扫描图 alpha 决定 V 范围：空/不透明/多带回退 [0,1]，单横带边距/位置及低 alpha 噪点处理。

#### 31. `scripts/validate-fabric-texture.mjs` — (e)

- **仅 fixture / 输入准备**：`scripts/validate-fabric-texture.mjs:6–16`。材料与贴图管线，导入 fuzz/tangent/job 检查模块。
- **直接断言**：`scripts/validate-fabric-texture.mjs:163–188`。扫描毛羽 alpha band、physicalRepeatLengthMm 的 ASSET/DERIVED_FROM_ASPECT 来源及材质采样。
- **间接/组合覆盖**：`scripts/validate-fabric-texture.mjs:230–257`。调用独立检查模块检验纱条贴图名称可被识别、V range、实际白灰纱输入、worker/job 字节一致。

#### 32. `scripts/validate-yarn-simulation-characterization.mjs` — (e)

- **间接/组合覆盖**：`scripts/validate-yarn-simulation-characterization.mjs:288–292`。旧 ply color/disabled texture fixture 的显示变化不改变求解结果；无库成员/贴图 bytes 断言。

#### 33. `scripts/lib/fabric-texture-fuzz-checks.mjs` — (e)

- **直接断言**：`scripts/lib/fabric-texture-fuzz-checks.mjs:68–131`。扫描 alpha 毛羽、height 不变、强度与确定性输出。
- **直接断言**：`scripts/lib/fabric-texture-fuzz-checks.mjs:203–251`。纱条图名 identifyPbrMap、baseColor RGBA/height 8-bit、实际 V range、毛羽回退说明和周期图字节。

#### 34. `scripts/lib/fabric-texture-job-checks.mjs` — (e)

- **直接断言**：`scripts/lib/fabric-texture-job-checks.mjs:8–20`。job/direct 输出的完整 PNG 清单、字节及 metadata 一致。
- **直接断言**：`scripts/lib/fabric-texture-job-checks.mjs:49–69`。加载 white-gray-yarn 扫描 baseColor/roughness；比较面料与纱条 job、direct 输出并检查纱条法线图。

#### 35. `scripts/lib/fabric-texture-tangent-passage-checks.mjs` — (e)

- **直接断言**：`scripts/lib/fabric-texture-tangent-passage-checks.mjs:69–115`。纱条 normal map/PNG 及各图尺寸/通道/字节差异限值。
- **直接断言**：`scripts/lib/fabric-texture-tangent-passage-checks.mjs:230–247`。加载白灰纱扫描 baseColor/roughness 生成纱条，与旧归档图比较（复用上述图断言）。

#### 36. `scripts/lib/structure-texture-t1-baseline.mjs` — (e)

- **直接断言**：`scripts/lib/structure-texture-t1-baseline.mjs:19–62`。默认/合成纱材料的面料及 yarn strip 输出 SHA 和清单比对不可变基线；库 ID 仅材料 fixture。

#### 37. `scripts/lib/structure-texture-ft2b-baseline.mjs` — (e)

- **间接/组合覆盖**：`scripts/lib/structure-texture-ft2b-baseline.mjs:39–45`。按 case 比较生成的结构贴图及 metadata 完整清单和 bytes SHA；SOP 纱扫描变化可能导致失败，没有库归属断言。

#### 38. `scripts/lib/structure-texture-default-checks.mjs` — (e)

- **间接/组合覆盖**：`scripts/lib/structure-texture-default-checks.mjs:5–28`。接收含 yarnLibrary/material 的 options 烘焙，断言默认无毛羽、每纱 metadata 来源说明；间接消费库材料，不断言成员/归属。

### 辅助工具与排除项（不纳入上述检查数）

| 文件 | 读写位置或作用 | 计数处理 |
|---|---|---|
| `scripts/export-structure-centerlines.mjs:55–58` | 按 ID 建 Map、导出时要求有库记录 | 操作 CLI，不是检查入口 |
| `scripts/bake-structure-texture.mjs:48` | 传 loaded.yarnLibrary 进入烘焙 | 操作 CLI |
| `scripts/bake-fabric-texture.mjs` | 材料烘焙/导出；经 material input loader 读取纱图 | 操作 CLI |
| `scripts/lib/structure-texture-input.mjs:12–39`、`:46–58` | 从包读取整库，按 assetRef 解码图；验证图存在/8-bit，返回库与材料；all-k 构造纱 fixture | loader（有输入拒绝，不是独立检查场景） |
| `scripts/lib/yarn-simulation-observation.mjs` | 把参数库传给真实计算并观察渲染 | 观测 helper，无独立期望断言 |
| `scripts/lib/fabric-texture-material-input.mjs` | 从文件解码图，复用 findYarnTextureVRange | loader，无独立期望断言 |
| `scripts/lib/fabric-texture-png.mjs`、`fabric-texture-png-checks.mjs`、`fabric-texture-normal-checks.mjs` | 通用 PNG 编解码/位深/normal 几何规则；被上述纱图检查复用 | 通用支持工具；不重复计入纱图场景 |
| `scripts/lib/fabric-texture-provenance.mjs` | 材料来源/归档信息 | 支持工具 |
| `scripts/validate-row-length-loop-model.mjs:350` | 旧 “PBR 导出方向” 文档禁用词 | 不是纱线库/贴图读写断言 |
| `scripts/validate-yarn-simulation-modules.mjs:21` | 禁止计算模块依赖旧 PBR 渲染模块名 | 模块边界静态词匹配，不读纱线记录或图 |
| `scripts/browser-yarn-length-feedback.mjs:134` | 注释提到 texture interaction | 不是纱线库/贴图检查 |
| `scripts/fixtures/*.json`、`*.knitscape` | 被检查使用的固定输入或基线 | 数据文件不计脚本；固定 ID 不计 d |

### 分类数

| 口径 | 文件总数 | (a) | (b) | (c) | (d) | (e) |
|---|---:|---:|---:|---:|---:|---:|
| 顶层检查入口 | 32 | 2 | 3 | 5 | 3 | 31 |
| 另列检查模块 | 6 | 0 | 0 | 0 | 0 | 6 |
| 全部检查源码文件（入口＋模块） | 38 | 2 | 3 | 5 | 3 | 37 |

(a) 的 2 个为 `validate-yarn-library`、`validate-project-load-lifecycle`；属于间接覆盖，不是独立的全成员替换证明。(b) 的 3 个为 `validate-project-load-lifecycle`、`validate-u1u2-domain`、`validate-workspace-mode`。(c) 的 5 个为 `validate-yarn-library`、`validate-project-load-lifecycle`、`validate-pbr-persistence`、`validate-feed-yarn-material-assets`、`validate-fabric-bake-format`，均为上文写明 fixture 条件的组合覆盖。(d) 的 3 个为 `validate-yarn-library`、`validate-pbr-persistence`、`validate-multi-yarn-renderer`。各类非互斥，不能相加当总数。

## 2.8 正式构建的现状（读码）

- 当前库 UI 与 actions 全部通过本地 GLOBAL_STATE、File/Blob、registry 操作；不依赖本机服务探测，不因缺少服务禁用新增、改名、分类、颜色、贴图、物性、删除或分配。静态部署可沿现有导入/导出包入口工作，但库只保存在当前页面内存，刷新/重新加载回到 Yarn 1（`src/views/yarnLibrary.js:307`；`src/actions/yarnLibrary.js:22`；`src/actions/importers.js:99`；`src/actions/exporters.js:28`；`src/state.js:34`）。
- 生产构建不附带本机 API：Vite 插件限定 `apply:"serve"`、使用 configureServer；服务路由当前有 service、fabric-bake、projects，没有 `/api/yarns/*`（`vite.config.js:7`；`tools/local-service/service.mjs:211`；`tools/local-service/service.mjs:231`）。当前页面也没有 Projects 管理/服务保存入口，任务栏仍为本地文件导入和下载（`src/views/taskbar.js:38`；`src/views/downloadModal.js:13`）。
- Y2 后静态页“公共库显示什么/能做什么”尚是待裁定事项，不能用现在的纯内存行为替架构师决定（`docs/Y2_0_INVENTORY_TASK.md:72`）。以上指本 HEAD 代码 build 后的行为，不声称本轮访问了 ui-preview 或证明已发布 ui-preview 与本 HEAD 完全相同。

## 2.9 与 FT-3-2a 的交叠（读码、需求映射）

### 资料边界

本次在仓库（含忽略文件的 Markdown 名称检索）和归档 `ft3-blender-page-2026-12-05/` 任务/审查原件中未找到完整 FT-3 设计稿 §7、§8。`docs/FT3_0_INVENTORY_TASK.md:10` 只有“设计要点（架构师设计稿，FT-3-1 时入库）”，并非该稿全文；FT-3-1b/1c 原件只写“不做顶栏、保存对话框、项目管理、公共纱线库”。因此下列为 **已入库需求到现有源码的映射**，不冒称是设计稿逐条文件白名单，也不补造新状态名。可确认的范围来自 Y2 任务 §1（两层库、项目独立、打开比对）及 §2.9（FT-3-2a 顶栏一级导航、保存对话框、项目管理），另有 FT3-1c 明确留给 2a 的服务加载失败重试（`docs/Y2_0_INVENTORY_TASK.md:10`；`:37`；`docs/FT3_1C_BAKE_SERVICE_TASK.md:7`；`:385`）。检索记录为同目录 `ft3-design-search.txt`。

### 两步各自对应的文件与状态

| 范围 | 已有文件/入口与状态 | 可证实的需求交叠 |
|---|---|---|
| FT-3-2a 顶栏一级导航 | `src/views/taskbar.js:22` 目前两层导航；`src/views/view.js:20`/`:50` 与 `styles.css:54`/`:381` 负责三处显示；字段 `workbenchMode`、`workspaceMode` 在 `src/state.js:13`/`:16`。库详情的打开/分配/返回也写这两个字段（`src/views/yarnLibrary.js:35`、`:251`、`:284`）。 | Y2 已定“顶栏纱线库页显示公共库；分配从这里选”（`docs/Y2_0_INVENTORY_TASK.md:12`），因此顶栏/页面容器/库详情跳转是同一可见路径；导航布局改动与库数据来源改动在这些入口相遇。是否每个文件都需要编辑取决于后续任务书拆法，不能仅凭需求断言精确补丁集合。 |
| FT-3-2a 保存对话框 | `src/views/downloadModal.js:7`、`src/views/taskbar.js:41`、`src/actions/exporters.js:7`/`:28`；当前 `showDownload`、`projectExporting` 在 `src/state.js:44`，没有项目名/当前服务文件身份字段。`src/events/keypressEvents.js:4` 同样打开导出框。 | Y2 项目只保存已分配副本（`docs/Y2_0_INVENTORY_TASK.md:13`），与此处 getProjectData→codec 保存管线相交；包的 `yarnLibrary` 和 PBR refs 由 `src/actions/projectPackage.js:216` 统一写出。保存 UI 的目的地/命名与保存载荷的库范围是不同改动。 |
| FT-3-2a 项目管理 | 已有后端 `tools/local-service/projects.mjs:223` 支持列表、GET包、PUT、rename/copy/delete/thumbnail；文件默认落在 Projects（`tools/local-service/service.mjs:39`）。当前 UI 没有列表/选择项目模块；加载用 `src/actions/importers.js:138` 的浏览器文件选择器。 | Y2 要在打开项目后对公共库比较（`docs/Y2_0_INVENTORY_TASK.md:14`）；无论项目包由文件选择器还是 Projects GET 取得，后半段解析/提交都在现有 `loadProjectFile/loadJSON`、state、registry。服务/项目名/列表 UI 的新字段和新增文件名尚未由完整任务书确定。 |
| FT-3-2a 已明确服务修正 | `vite.config.js:20` 缓存首次服务 import Promise；失败后未清变量；审查明确由 2a 改为下次请求可重试。 | Y2 `/api/yarns/*` 同属本机 `/api/` 服务挂接点；服务当前将 projects.handle 作为分发尾部（`tools/local-service/service.mjs:231`），Yarns 路由尚不存在（`docs/Y2_0_INVENTORY_TASK.md:12`；`docs/FT3_1C_BAKE_SERVICE_TASK.md:385`）。不能由此推定已选定 Yarns 存储格式。 |
| Y2 公共库 CRUD 与选择 | `src/views/yarnLibrary.js:308` 查询同一库；`src/actions/yarnLibrary.js:17`/`:29`/`:57`/`:68` 当前操作同一数组；`src/domain/yarnLibrary.js:14`/`:56` 负责规范化/查询；`src/yarnTexture/yarnAssetRegistry.js:89` 当前单一内存登记。 | Y2 需要区分公共库和项目副本；当前 `yarnLibrary`、`pendingYarnId`、`yarnLibraryQuery`、`yarnLibraryError` 均在 `src/state.js:34`。哪一个名称继续代表项目副本、公共库新增什么字段仍待后续设计；当前源码不能提供答案。 |
| Y2 打开/保存项目副本 | `src/actions/importers.js:30`/`:58`；`src/actions/exporters.js:18`；`src/actions/projectPackage.js:161`/`:216`/`:304`；`src/yarnTexture/yarnAssetRegistry.js:66`/`:81`。 | 当前导入替换库、导出完整库，与“两层”“保存仅已分配”“不自动改两边”需求直接相交；FT-3-2a 打开/保存 UI 会消费同一数据边界。相关字段是 `yarnLibrary`、feeds[].yarns[].yarnId、pbr.assetRef、pendingYarnId、projectGeneration、fabricTextureBake（`src/actions/importers.js:30`/`:79`/`:95`）。 |
| Y2 物性归属 | 现有数据字段 linearDensity/fiberDensity/packingFraction、pbr、color/category/name 等都在 yarnLibrary 记录；物性编辑入口 `src/views/yarnLibrary.js:209`，写入 `src/actions/yarnLibrary.js:47`。 | 这些字段放公共库/副本/两边是 Y2 待裁定项（`docs/Y2_0_INVENTORY_TASK.md:71`），不属于已证实的 FT-3-2a 新物性实现；FT-3-1b 已提供面板与数据能力。 |

### 交叠检查的现有断言

以下只是两步共享入口的现有检查定位，未执行，也不替代 §2.7 全量脚本分类。

| 检查 | 对共同入口的保护与需要核对的旧语义 | 依据 |
|---|---|---|
| validate-workspace-mode.mjs | 写死两层导航的 workspaceMode 切换/控件源码、四语入口；另查切页保留机器和库引用、新建保留库、导入回 machine。这同时涉及 2a 导航与 Y2 库生命周期。 | `scripts/validate-workspace-mode.mjs:20`、`:29`、`:39`、`:43`、`:54`、`:72` |
| validate-classic2d-ios-ui.mjs | 写死五个顶栏按钮及 Classic 2D/子页组合；库详情打开、分配回 machine 且不立即改 Cam、使用情况、CRUD/PBR 控件与四语。 | `scripts/validate-classic2d-ios-ui.mjs:100`、`:290`、`:302`、`:317`、`:346` |
| validate-yarn-library.mjs | 同一脚本包含库字段/CRUD/导入保存，以及对 taskbar workspaceMode/库容器/导出框 downloadProject 的源码断言；因此不能只把它视作纯模型测试。 | `scripts/validate-yarn-library.mjs:102`、`:232`、`:277`、`:304`、`:366` |
| validate-project-load-lifecycle.mjs | 文件/JSON加载、过时请求、新建、失败原子性等都围绕导入动作；最终检查导入库与新建保留。2a 取得项目包的入口与 Y2 提交前库对比都需要保留这些边界。 | `scripts/validate-project-load-lifecycle.mjs:41`、`:95`、`:204`、`:487`、`:510` |
| validate-language-switching.mjs、validate-single-face-ui-labels.mjs | 对 taskbar 和 downloadModal 的现有键、顶栏动作名、四语进行检查；Y2 公共库/导入差异文案及 2a 对话框/导航会共用 translations 文件，但新键未确定。 | `scripts/validate-language-switching.mjs:74`、`:93`；`scripts/validate-single-face-ui-labels.mjs:52` |
| validate-fabric-bake-service.mjs | 已有 Projects CRUD/冲突/重命名/复制/回收站、项目新鲜度与缩略图检查，fixture 读取纱线及物性；2a 会消费这些现存 API，Y2 改项目载荷时也会触及 fixture/签名输入。Yarns 服务检查尚不存在。 | `scripts/validate-fabric-bake-service.mjs:54`、`:87`、`:145`、`:169`、`:205` |
| validate-fabric-bake-format.mjs | 导入 bake 包、拒绝 bake JSON、新建清 bake、重开资产等边界与包保存链共用 registry；若 Y2 拆登记/保存范围，需保持项目 bake 资产边界，2a 保存/打开会消费该链。 | `scripts/validate-fabric-bake-format.mjs:177`、`:190`、`:198`、`:206` |

### “打开项目”分段

1. **选择来源/取得字节**：当前是 taskbar → uploadFile → File；Projects 服务已经能 GET 原包，但还没有页面选择器。这是 2a 项目管理可证实对应的段（`src/views/taskbar.js:38`；`src/actions/importers.js:138`；`tools/local-service/projects.mjs:235`）。
2. **识别格式/读取/兼容性校验/贴图暂存**：当前 `loadProjectFile` 与 `readProjectPackage`。两步共同依赖这段；没有事实证明需要复制第二个 codec（`src/actions/importers.js:99`；`src/actions/projectPackage.js:260`）。
3. **项目副本与公共库核对**：这是 Y2 新要求的段；当前直接 normalize 并整库替换，尚无公共库缺失提示、内容差异比较或用户选择。任务明确不得自动修改任一边（`docs/Y2_0_INVENTORY_TASK.md:14`；`src/actions/importers.js:30`；`:89`）。
4. **提交状态/资产/回到页面**：当前 retain→replaceWith→dispatch，projectGeneration 递增、workspaceMode=machine、pending/error 清空；库视图按 generation 重置选择。这是 2a 的导航/项目身份状态和 Y2 的库归属状态交会处（`src/actions/importers.js:30`、`:76`、`:81`、`:95`；`src/state.js:59`；`src/views/yarnLibrary.js:309`）。
5. **打开后再保存**：当前导出整个库；Y2 要改变载荷为实际分配副本，2a 要承接保存对话框/项目管理入口。现有共用边界是 getProjectData→createProjectPackage（`src/actions/exporters.js:7`；`src/actions/projectPackage.js:209`；`docs/Y2_0_INVENTORY_TASK.md:13`、`:37`）。

完整设计稿缺失意味着无法穷举 2a 新状态名、所有新增文件或“必改”检查；上表只列当前已有证据支持的共享位置，不给执行先后建议。

## 3. 实测

### 3.1 范围、运行与口径

实测证据均在归档 `y2-public-yarn-library-2026-12-06/Y2-0/`。以下 `archives/` 表示归档根目录，`repo/` 表示仓库根目录；不写机器绝对路径。`Pnnn` 是按去重包分配的报告编号，`Pnnn-Ynn` 是该包内一条纱线记录，并非新纱线 ID。

扫描已跟踪包 3 个、archives 递归 206 个、根目录 Projects 0 个（目录存在且为空），共 209 路径；文件 SHA-256 去重后 68 包。58 包成功，10 包失败且跳过；161 条可读纱线记录，95 条已分配、66 条未分配。未读取失败包的纱线，因此这些数不代表失败包中一定无纱线。完整逐路径大小、SHA-256 和重复位置在 `files.json`、`packages.json`；扫描无目录错误。

范围包含历史工作包、备份以及验证脚本构造的测试包；这些计数是指定文件集合的清点，不是生产纱线抽样，也不等于独立纱线身份数。路径及包编号保留在下表和原始清单中，未挑除测试样本。

运行 01：`run-01/inventory.mjs`（根目录同名快照）调用当前 HEAD 的 `readProjectPackage`，完整跑 1 次，6 项脚本自检通过。路径标签发现斜杠格式错误，原输出保存在 `run-01/`；先写 `run-01-verdict.md` 判读，再用 `normalize-paths.py` 只修正派生标签，没有重跑清点。`verify-inventory.py` 独立校验 209 个源文件、58 个原始 manifest、161 条记录、434 处原始 ZIP 贴图、12 个 PBR 文件全部通过，见 `verification.json`。原 manifest 的纱线记录时间字段均存在，规范化未丢弃纱线记录顶层字段。独立 `verify-hashes.mjs` 共运行 2 次（初次含 original 的 H2、修正后的正式 H2 各一次），均复核 483 个摘要（161 × H1/H2/含名内容）及 14/9 分组通过；首次输出在 `h2-with-original/`，正式输出为 `hash-verification.json`。

本节名称、颜色和值为文件事实。记录的物性不是本轮测量：Value 见下表及 `yarns.json`，Unit 为原 linearDensity.unit、fiberDensity g/cm³、packingFraction 无量纲、physicalRepeatLengthMm mm，diameter 是软件模型单位；Source 为对应包 manifest；原测量/推导方法和适用物理状态未随包记录，Confidence 为“文件值已核对，物理可信度未知”；Applicable state 仅指所列历史项目快照，不补默认实测值。

### 3.2 包目录与逐纱记录

包表只列首个路径及相同内容路径数；全部 209 路径及完整文件 SHA-256 见 `packages.json` / `files.json`。R=relaxed-yarn-length-with-draft-v1，B=fabric-texture-bake-v1。

| 包 | 同内容路径数 | bytes | version / capabilities | 纱线数 / 未分配 | 首个路径 |
| --- | --- | --- | --- | --- | --- |
| P001 | 38 | 1328982 | 3 / R | 3 / 1 | repo/public/current-SOP.knitscape |
| P002 | 6 | 2699945 | 3 / R | 3 / 1 | repo/scripts/fixtures/SOP-001-N6W6040-bare-spandex.knitscape |
| P003 | 6 | 2698240 | 2 /  | 2 / 1 | repo/scripts/fixtures/SOP-001-N6W6040-main-yarn-with-cam.knitscape |
| P004 | 1 | 255 | — /  | 失败 | archives/bl0-blender-bake-2026-12-03/export-contract-TD8LHs/source.knitscape |
| P005 | 1 | 255 | — /  | 失败 | archives/bl0-blender-bake-2026-12-03/export-contract-XNykR3/source.knitscape |
| P006 | 1 | 255 | — /  | 失败 | archives/bl0-blender-bake-2026-12-03/export-contract-evpYEi/source.knitscape |
| P007 | 1 | 1328983 | 3 / R | 3 / 1 | archives/c1-pattern-removal-2026-11-29/C1-1/compatibility/legacy-width-501.knitscape |
| P008 | 1 | 1328952 | 3 / R | 3 / 1 | archives/c1-pattern-removal-2026-11-29/C1-1/compatibility/new-export-SOP.knitscape |
| P009 | 2 | 2699945 | 3 / R | 3 / 1 | archives/cleanup-architecture-2026-11-16/backup/knitscape/reports/p0-c2-gated-verification-2026-10-20/stage-2-actual-download.knitscape |
| P010 | 2 | 2699945 | 3 / R | 3 / 1 | archives/cleanup-architecture-2026-11-16/backup/knitscape/reports/p0-c2-gated-verification-2026-10-20/stage-2-independent-reexport.knitscape |
| P011 | 2 | 2698256 | 2 /  | 2 / 1 | archives/cleanup-architecture-2026-11-16/backup/knitscape/reports/p0-c2-gated-verification-2026-10-20/stage-2-legacy-download.knitscape |
| P012 | 2 | 63845 | 2 /  | 2 / 0 | archives/cleanup-architecture-2026-11-16/backup/knitscape/reports/p0-final-audit/actual-browser-export.knitscape |
| P013 | 2 | 66199 | 2 /  | 2 / 0 | archives/cleanup-architecture-2026-11-16/backup/knitscape/reports/p0-final-audit/direct-PBR-browser-export.knitscape |
| P014 | 2 | 66227 | 2 /  | 2 / 0 | archives/cleanup-architecture-2026-11-16/backup/knitscape/reports/p0-final-audit/direct-PBR-with-repeat-browser-export.knitscape |
| P015 | 2 | 63845 | 2 /  | 2 / 0 | archives/cleanup-architecture-2026-11-16/backup/knitscape/reports/p0-final-audit/same-locators-pbr.knitscape |
| P016 | 2 | 2836486 | 2 /  | 2 / 1 | archives/cleanup-architecture-2026-11-16/backup/knitscape/reports/p1-1/SOP-001-P1-1.knitscape |
| P017 | 2 | 7341 | 2 /  | 3 / 1 | archives/cleanup-architecture-2026-11-16/backup/knitscape/reports/p1-yarn-feed-audit-20261012/legacy-after-restore-check.knitscape |
| P018 | 2 | 7340 | 2 /  | 3 / 1 | archives/cleanup-architecture-2026-11-16/backup/knitscape/reports/p1-yarn-feed-audit-20261012/legacy-native-commit.knitscape |
| P019 | 2 | 3953 | 2 /  | 3 / 3 | archives/cleanup-architecture-2026-11-16/backup/knitscape/reports/p1-yarn-feed-audit-20261012/pbr-repeat-before-replace.knitscape |
| P020 | 2 | 3953 | 2 /  | 3 / 3 | archives/cleanup-architecture-2026-11-16/backup/knitscape/reports/p1-yarn-feed-audit-20261012/pbr-repeat-explicit-enter.knitscape |
| P021 | 2 | 2061 | 2 /  | 3 / 3 | archives/cleanup-architecture-2026-11-16/backup/knitscape/reports/p1-yarn-feed-audit-20261012/pbr-repeat-native-after.knitscape |
| P022 | 2 | 3981 | 2 /  | 3 / 3 | archives/cleanup-architecture-2026-11-16/backup/knitscape/reports/p1-yarn-feed-audit-20261012/pbr-repeat-native-before.knitscape |
| P023 | 2 | 2061 | 2 /  | 3 / 3 | archives/cleanup-architecture-2026-11-16/backup/knitscape/reports/p1-yarn-feed-audit-20261012/pbr-replace-checkpoint.knitscape |
| P024 | 2 | 7341 | 2 /  | 3 / 1 | archives/cleanup-architecture-2026-11-16/backup/knitscape/reports/p1-yarn-feed-audit-20261012/user-reexport.knitscape |
| P025 | 2 | 7341 | 2 /  | 3 / 1 | archives/cleanup-architecture-2026-11-16/backup/knitscape/reports/p1-yarn-feed-audit-20261012/user-save.knitscape |
| P026 | 2 | 2697166 | 2 /  | 2 / 2 | archives/cleanup-architecture-2026-11-16/backup/knitscape/reports/sop-001/SOP-001-N6W6040-main-yarn.knitscape |
| P027 | 2 | 2697134 | 2 /  | 2 / 2 | archives/cleanup-architecture-2026-11-16/backup/knitscape/reports/sop-001/first-export-repeat-uncommitted.knitscape |
| P028 | 2 | 2005 | 2 /  | 3 / 1 | archives/cleanup-architecture-2026-11-16/backup/knitscape/reports/yarn-user-audit-2026-10-06/test-project.knitscape |
| P029 | 2 | 3750 | 3 / R | 3 / 1 | archives/cleanup-review-20261118-033125/backup/external/SOP-restored-23-8x3-retest.knitscape |
| P030 | 1 | 1329128 | 3 / R | 3 / 1 | archives/ft3-blender-page-2026-12-05/FT-3-0/browser/P1-run1/P1-resaved.knitscape |
| P031 | 1 | 1329495 | — /  | 失败 | archives/ft3-blender-page-2026-12-05/FT-3-0/package/P1.knitscape |
| P032 | 1 | 2464660 | — /  | 失败 | archives/ft3-blender-page-2026-12-05/FT-3-0/package/P2.knitscape |
| P033 | 1 | 2464685 | — /  | 失败 | archives/ft3-blender-page-2026-12-05/FT-3-0/package/P3.knitscape |
| P034 | 1 | 340021 | 3 / R | 3 / 1 | archives/ft3-blender-page-2026-12-05/FT-3-1a/SOP_N6_Spandex.knitscape |
| P035 | 1 | 255 | — /  | 失败 | archives/ft3-blender-page-2026-12-05/FT-3-1a/contracts/export-contract-jkl6YH/source.knitscape |
| P036 | 1 | 339967 | 3 / R | 3 / 1 | archives/ft3-blender-page-2026-12-05/FT-3-1a/invalid-input-attempt-1.knitscape |
| P037 | 1 | 1941 | 3 / B | 1 / 1 | archives/ft3-blender-page-2026-12-05/FT-3-1b/bake-runtime.knitscape |
| P038 | 1 | 1215 | 2 /  | 1 / 1 | archives/ft3-blender-page-2026-12-05/FT-3-1b/browser-physical-saved.knitscape |
| P039 | 1 | 1329006 | — /  | 失败 | archives/ft3-blender-page-2026-12-05/FT-3-1b/unknown-capability.knitscape |
| P040 | 1 | 6 | — /  | 失败 | archives/ft3-blender-page-2026-12-05/FT-3-1c/dev-checks/projects-smoke-1796549681647/corrupt.knitscape |
| P041 | 4 | 1329332 | 3 / R | 3 / 1 | archives/ft3-blender-page-2026-12-05/FT-3-1c/validator/run-2026-12-06T09-36-36-593Z-19088/Projects/.hidden.knitscape |
| P042 | 6 | 7 | — /  | 失败 | archives/ft3-blender-page-2026-12-05/FT-3-1c/validator/run-2026-12-06T09-36-36-593Z-19088/Projects/corrupt.knitscape |
| P043 | 13 | 1329332 | 3 / R | 3 / 1 | archives/ft3-blender-page-2026-12-05/FT-3-1c/validator/run-2026-12-06T09-39-16-290Z-28320/Projects/.hidden.knitscape |
| P044 | 1 | 1338378 | 3 / R,B | 3 / 1 | archives/ft3-blender-page-2026-12-05/FT-3-1c/validator/run-2026-12-06T09-39-16-290Z-28320/Projects/Baked.knitscape |
| P045 | 1 | 1338385 | 3 / R,B | 3 / 1 | archives/ft3-blender-page-2026-12-05/FT-3-1c/validator/run-2026-12-06T09-39-16-290Z-28320/Projects/Renamed.knitscape |
| P046 | 1 | 1338385 | 3 / R,B | 3 / 1 | archives/ft3-blender-page-2026-12-05/FT-3-1c/validator/run-2026-12-06T09-39-16-290Z-28320/Projects/Stale.knitscape |
| P047 | 13 | 1329332 | 3 / R | 3 / 1 | archives/ft3-blender-page-2026-12-05/FT-3-1c/validator/run-2026-12-06T11-52-28-440Z-3912/Projects/.hidden.knitscape |
| P048 | 1 | 1338378 | 3 / R,B | 3 / 1 | archives/ft3-blender-page-2026-12-05/FT-3-1c/validator/run-2026-12-06T11-52-28-440Z-3912/Projects/Baked.knitscape |
| P049 | 1 | 1338385 | 3 / R,B | 3 / 1 | archives/ft3-blender-page-2026-12-05/FT-3-1c/validator/run-2026-12-06T11-52-28-440Z-3912/Projects/Renamed.knitscape |
| P050 | 1 | 1338385 | 3 / R,B | 3 / 1 | archives/ft3-blender-page-2026-12-05/FT-3-1c/validator/run-2026-12-06T11-52-28-440Z-3912/Projects/Stale.knitscape |
| P051 | 13 | 1329332 | 3 / R | 3 / 1 | archives/ft3-blender-page-2026-12-05/FT-3-1c/validator/run-2026-12-06T11-53-51-767Z-9328/Projects/.hidden.knitscape |
| P052 | 1 | 1338378 | 3 / R,B | 3 / 1 | archives/ft3-blender-page-2026-12-05/FT-3-1c/validator/run-2026-12-06T11-53-51-767Z-9328/Projects/Baked.knitscape |
| P053 | 1 | 1338385 | 3 / R,B | 3 / 1 | archives/ft3-blender-page-2026-12-05/FT-3-1c/validator/run-2026-12-06T11-53-51-767Z-9328/Projects/Renamed.knitscape |
| P054 | 1 | 1338385 | 3 / R,B | 3 / 1 | archives/ft3-blender-page-2026-12-05/FT-3-1c/validator/run-2026-12-06T11-53-51-767Z-9328/Projects/Stale.knitscape |
| P055 | 13 | 1329332 | 3 / R | 3 / 1 | archives/ft3-blender-page-2026-12-05/FT-3-1c/validator-ruling-12-6/run-2026-12-06T13-45-54-913Z-11712/Projects/.hidden.knitscape |
| P056 | 1 | 1338378 | 3 / R,B | 3 / 1 | archives/ft3-blender-page-2026-12-05/FT-3-1c/validator-ruling-12-6/run-2026-12-06T13-45-54-913Z-11712/Projects/Baked.knitscape |
| P057 | 1 | 1338385 | 3 / R,B | 3 / 1 | archives/ft3-blender-page-2026-12-05/FT-3-1c/validator-ruling-12-6/run-2026-12-06T13-45-54-913Z-11712/Projects/Renamed.knitscape |
| P058 | 1 | 1338385 | 3 / R,B | 3 / 1 | archives/ft3-blender-page-2026-12-05/FT-3-1c/validator-ruling-12-6/run-2026-12-06T13-45-54-913Z-11712/Projects/Stale.knitscape |
| P059 | 13 | 1329332 | 3 / R | 3 / 1 | archives/ft3-blender-page-2026-12-05/FT-3-1c/validator-ruling-12-8/run-2026-12-06T14-24-13-873Z-13520/Projects/.hidden.knitscape |
| P060 | 1 | 1338378 | 3 / R,B | 3 / 1 | archives/ft3-blender-page-2026-12-05/FT-3-1c/validator-ruling-12-8/run-2026-12-06T14-24-13-873Z-13520/Projects/Baked.knitscape |
| P061 | 1 | 1338385 | 3 / R,B | 3 / 1 | archives/ft3-blender-page-2026-12-05/FT-3-1c/validator-ruling-12-8/run-2026-12-06T14-24-13-873Z-13520/Projects/Renamed.knitscape |
| P062 | 1 | 1338385 | 3 / R,B | 3 / 1 | archives/ft3-blender-page-2026-12-05/FT-3-1c/validator-ruling-12-8/run-2026-12-06T14-24-13-873Z-13520/Projects/Stale.knitscape |
| P063 | 6 | 1329332 | 3 / R | 3 / 1 | archives/ft3-blender-page-2026-12-05/FT-3-1c/verification/kept-jobs/ac15af5587af9c89d1070ae8e6961520/input.knitscape |
| P064 | 1 | 2629253 | 3 / R | 3 / 1 | archives/knitscape-round3-20261101-215905/SOP-with-existing-10-PBR-maps-ui-test.knitscape |
| P065 | 1 | 1316646 | 3 / R | 3 / 1 | archives/pbr-main-blue-spandex-orange-20261031-200346/SOP-23-8x3-PBR-main-blue-spandex-orange-test.knitscape |
| P066 | 1 | 1327682 | 3 / R | 3 / 1 | archives/round10-20261104/TEST_ONLY-KTM-6x8-with-existing-PBR.knitscape |
| P067 | 1 | 1329415 | 3 / R | 3 / 1 | archives/w1-yarn-simulation-worker-2026-11-30/W1-1/ruling2-pending-export.knitscape |
| P068 | 1 | 1328808 | 3 / R | 3 / 1 | archives/w2-preview-range-300-2026-11-30/W2-1/SOP-400x400.knitscape |

失败包错误（code 为 null 表示异常未设置 code，不补造）：

| 包 | error.code | 异常类型 | 信息 |
| --- | --- | --- | --- |
| P004 | null | TypeError | Project is missing project.json. |
| P005 | null | TypeError | Project is missing project.json. |
| P006 | null | TypeError | Project is missing project.json. |
| P031 | null | TypeError | Project requires version 3 and the fabric bake capability. |
| P032 | null | TypeError | Project requires version 3 and the fabric bake capability. |
| P033 | null | TypeError | Invalid fabric bake metadata. |
| P035 | null | TypeError | Project is missing project.json. |
| P039 | "PROJECT_NEEDS_NEWER_VERSION" | TypeError | Unsupported project capability. |
| P040 | null | Error | File format is not recognized |
| P042 | null | Error | File format is not recognized |

纱线 ID / 名称目录（按类型、原 ID 和原名称合并展示；具体创建/修改时间、分配路号、颜色、贴图槽位 bytes/SHA-256 及所有物性在 `yarns.json` 逐条保存）：

| 类型 | ID | 名称 | 记录数 / 未分配 | 分类 | 颜色原值 |
| --- | --- | --- | --- | --- | --- |
| number | 0 | Yarn 1 | 53 / 49 | OTHER, T | null |
| string | "yarn-1793283489150" | N6/W(6040) | 24 / 0 | OTHER | null |
| string | "yarn-1793283489292" | 20D裸氨纶 | 34 / 0 | OTHER | null |
| string | "yarn-1792072401481" | N6/W(6040) | 8 / 2 | OTHER | null |
| string | "sop001-bare-spandex" | 20D裸氨纶 | 3 / 0 | OTHER | null |
| string | "yarn-1791375202185" | Final B | 4 / 0 | OTHER | null |
| string | "yarn-1791811697830" | T-001 | 9 / 5 | T | null |
| string | "yarn-1791811832008" | N-003 | 9 / 5 | N | null |
| string | "yarn-1791811832388" | C-002 | 5 / 5 | OP | null |
| string | "yarn-1791289813351" | 测试棉纱 32支 白色 | 1 / 0 | OTHER | null |
| string | "yarn-1791289813351-1" | 测试涤纶 75D 蓝色 | 1 / 0 | T | null |
| string | "yarn-1793283489150" | N6/W(6040) rename | 10 / 0 | OTHER | null |

ID 类型为 number 53 条（均为 0）、string 108 条：105 条为 yarn-<毫秒>（含同毫秒后缀形式），3 条为 sop001-bare-spandex；共 11 个有类型的 ID。上述统计按去重包内的记录计，不把相同文件的多个路径重复计入。

物性原值组合（缺失与 0 分开；此处不调用物性默认值解析）：

| 记录数 | 代表记录 | 物性字段和值 |
| --- | --- | --- |
| 116 | P001-Y01 | {} |
| 1 | P038-Y01 | {"linearDensity":{"present":true,"value":{"value":18,"unit":"denier"}},"fiberDensity":{"present":true,"value":1.2},"packingFraction":{"present":true,"value":0.6}} |
| 17 | P041-Y02 | {"linearDensity":{"present":true,"value":{"value":8,"unit":"tex"}},"fiberDensity":{"present":true,"value":1.202415459},"packingFraction":{"present":true,"value":0.5}} |
| 22 | P041-Y03 | {"linearDensity":{"present":true,"value":{"value":2.22,"unit":"tex"}},"fiberDensity":{"present":true,"value":1.21},"packingFraction":{"present":true,"value":1}} |
| 5 | P046-Y02 | {"linearDensity":{"present":true,"value":{"value":9,"unit":"tex"}},"fiberDensity":{"present":true,"value":1.202415459},"packingFraction":{"present":true,"value":0.5}} |

### 3.3 跨文件冲突与重复

#### 完整字段内容对照

以 readProjectPackage 返回的规范化记录为输入，完整字段对照规则为：仅去掉用于分组的 id，并把运行时 assetRef 替换为对应实际贴图字节 SHA-256；保留 name、createdAt、updatedAt、fileName、byteLength、previewDataUrl、mimeType、original 和其余所有已存字段。下方另列排除部分元数据的业务内容口径，不能与本表混用。输入只来自既有 yarns.json，无重新读包；脚本和完整成员/原值为 full-content-comparison.mjs/json。

| 指标 | 完整字段口径 | 既有业务内容口径 |
|---|---:|---:|
| 同 ID 不同内容组 | 6 | 6 |
| 同 ID 不同内容的跨包无序记录对 | 1671 | 1053 |
| 内容相同但 ID 不同组 | 0 | 1 |

完整口径新增 618 个“业务内容相同但已存字段不同”的跨包记录对。它们的差异为 createdAt（597 对）、updatedAt（618 对）、pbr.previewDataUrl（16 对），字段可重叠；这批新增差异中没有 fileName 或 byteLength 差异。不能把业务内容相同写成完整记录相同。

| 有类型 ID | 完整字段冲突对 | 其中仅被业务口径过滤的字段不同 | 差异字段 |
|---|---:|---:|---|
| number:0 | 846 | 599 | category, createdAt, fiberDensity, linearDensity, packingFraction, pbr, pbr.physicalRepeatLengthMm, pbr.previewDataUrl, updatedAt |
| string:"yarn-1793283489150" | 454 | 7 | fiberDensity, linearDensity, linearDensity.value, name, packingFraction, pbr, pbr.ambientOcclusion.byteLength, pbr.ambientOcclusion.fileName, pbr.ambientOcclusion.original, pbr.ambientOcclusion.sha256, pbr.baseColor.byteLength, pbr.baseColor.fileName, pbr.baseColor.original, pbr.baseColor.sha256, pbr.height.byteLength, pbr.height.fileName, pbr.height.original, pbr.height.sha256, pbr.normal.byteLength, pbr.normal.fileName, pbr.normal.original, pbr.normal.sha256, pbr.physicalRepeatLengthMm, pbr.previewDataUrl, pbr.roughness.byteLength, pbr.roughness.fileName, pbr.roughness.original, pbr.roughness.sha256, updatedAt |
| string:"yarn-1793283489292" | 309 | 7 | fiberDensity, linearDensity, packingFraction, pbr, pbr.ambientOcclusion.byteLength, pbr.ambientOcclusion.fileName, pbr.ambientOcclusion.original, pbr.ambientOcclusion.sha256, pbr.baseColor.byteLength, pbr.baseColor.fileName, pbr.baseColor.original, pbr.baseColor.sha256, pbr.height.byteLength, pbr.height.fileName, pbr.height.original, pbr.height.sha256, pbr.normal.byteLength, pbr.normal.fileName, pbr.normal.original, pbr.normal.sha256, pbr.physicalRepeatLengthMm, pbr.previewDataUrl, pbr.roughness.byteLength, pbr.roughness.fileName, pbr.roughness.original, pbr.roughness.sha256, updatedAt |
| string:"yarn-1792072401481" | 13 | 0 | pbr.metallic, pbr.physicalRepeatLengthMm, updatedAt |
| string:"yarn-1791811697830" | 29 | 5 | pbr.ambientOcclusion, pbr.height, pbr.normal, pbr.physicalRepeatLengthMm, pbr.roughness, updatedAt |
| string:"yarn-1791811832008" | 20 | 0 | pbr, updatedAt |

各组完整成员及完整字段内容版本在 JSON 的 sameIdDifferentFullContent；版本代表的原字段在既有 yarns.json.normalizedYarn，贴图字节摘要在同条 textures。字段父级（如 pbr）表示整字段有无不同。

被过滤字段的实际值例：

- P001-Y01 与 P002-Y01 的 createdAt："2026-10-29T14:10:21.307Z" → "2026-10-15T13:51:53.102Z"；业务内容相同。
- P001-Y01 与 P002-Y01 的 updatedAt："2026-10-29T14:10:21.307Z" → "2026-10-15T13:51:53.102Z"；业务内容相同。
- P001-Y01 与 P012-Y01 的 createdAt："2026-10-29T14:10:21.307Z" → "2026-10-07T00:00:00.000Z"；业务内容不同。
- P001-Y01 与 P012-Y01 的 updatedAt："2026-10-29T14:10:21.307Z" → "2026-10-07T00:00:00.000Z"；业务内容不同。
- P001-Y01 与 P012-Y01 的 pbr.previewDataUrl：缺失 → ""；业务内容不同。
- P012-Y01 与 P014-Y01 的 pbr.previewDataUrl："" → 原字符串 2382 字符，SHA-256 63cdbdbdd7bc7714ca103cf711bf1028fb396be9433cef8e70a97ba1403e4bd3（完整原值见 JSON fieldDifferenceExamples；此处不展开 data URL）；业务内容相同。
- P001-Y02 与 P034-Y01 的 pbr.baseColor.byteLength：127270 → 38652；业务内容不同。
- P001-Y02 与 P034-Y01 的 pbr.baseColor.fileName："Yarn_A_Cotton_Blue_BaseColor.png" → "Nylon6_N6W6040_8tex_yarn_baseColor.png"；业务内容不同。

原“业务内容相同但 ID 不同”组为 P002-Y03、P009-Y03、P010-Y03（ID=sop001-bare-spandex）与 P029-Y03（ID=yarn-1793283489292）。前三条 createdAt/updatedAt 均为 2026-10-20T00:00:00.000Z，P029-Y03 两字段均为 2026-10-29T14:18:09.292Z，因此完整内容并不相同，完整口径下该项为 0 组。

执行记录：先完成一次临时 JSON 只读预审聚合并写 full-content-verdict.md，再保存并运行 full-content-comparison.mjs 正式派生 1 次，输出与预审数一致。没有重新扫描或读取项目包/PBR、没有改变原实测运行 01 及 H1/H2 计数。

#### 业务内容口径补充

“跨文件”指至少两个不同 SHA-256 的包。以下“业务内容”指规范化纱线去掉 id/createdAt/updatedAt，保留 name，pbr 按 H1 进行字节化转换；它额外排除贴图 fileName/byteLength/previewDataUrl，不替代上方完整字段对照。H1 另去掉 name。以下按组计，同一组可以有多个内容版本，配对数另列；String(id) 与有类型 ID 分组在本样本得到相同的 6 组业务内容冲突，但不能据此认为混型 ID 在代码中等价。

**同 ID 不同业务内容：6 组。**

| 分组键 | 名称原文 | 记录数 | 包 | ID |
| --- | --- | --- | --- | --- |
| number:0 | Yarn 1 | 53 | P001, P002, P003, P007, P008, P009, P010, P011, P012, P013, P014, P015, P016, P017, P018, P024, P025, P026, P027, P028, P029, P030, P034, P036, P037, P038, P041, P043, P044, P045, P046, P047, P048, P049, P050, P051, P052, P053, P054, P055, P056, P057, P058, P059, P060, P061, P062, P063, P064, P065, P066, P067, P068 | 0 |
| string:"yarn-1793283489150" | N6/W(6040), N6/W(6040) rename | 34 | P001, P007, P008, P029, P030, P034, P036, P041, P043, P044, P045, P046, P047, P048, P049, P050, P051, P052, P053, P054, P055, P056, P057, P058, P059, P060, P061, P062, P063, P064, P065, P066, P067, P068 | "yarn-1793283489150" |
| string:"yarn-1793283489292" | 20D裸氨纶 | 34 | P001, P007, P008, P029, P030, P034, P036, P041, P043, P044, P045, P046, P047, P048, P049, P050, P051, P052, P053, P054, P055, P056, P057, P058, P059, P060, P061, P062, P063, P064, P065, P066, P067, P068 | "yarn-1793283489292" |
| string:"yarn-1792072401481" | N6/W(6040) | 8 | P002, P003, P009, P010, P011, P016, P026, P027 | "yarn-1792072401481" |
| string:"yarn-1791811697830" | T-001 | 9 | P017, P018, P019, P020, P021, P022, P023, P024, P025 | "yarn-1791811697830" |
| string:"yarn-1791811832008" | N-003 | 9 | P017, P018, P019, P020, P021, P022, P023, P024, P025 | "yarn-1791811832008" |

**业务内容相同但 ID 不同：1 组。**

| 分组键 | 名称原文 | 记录数 | 包 | ID |
| --- | --- | --- | --- | --- |
| 3c8216ac8d08f330bbea8544ea9500c2801bd7fafd9b8f09ecd568aded0d4c8a | 20D裸氨纶 | 4 | P002, P009, P010, P029 | "sop001-bare-spandex", "yarn-1793283489292" |

**同名不同 ID：2 组。**

| 分组键 | 名称原文 | 记录数 | 包 | ID |
| --- | --- | --- | --- | --- |
| N6/W(6040) | N6/W(6040) | 32 | P001, P002, P003, P007, P008, P009, P010, P011, P016, P026, P027, P029, P030, P034, P036, P041, P043, P044, P047, P048, P051, P052, P055, P056, P059, P060, P063, P064, P065, P066, P067, P068 | "yarn-1792072401481", "yarn-1793283489150" |
| 20D裸氨纶 | 20D裸氨纶 | 37 | P001, P002, P007, P008, P009, P010, P029, P030, P034, P036, P041, P043, P044, P045, P046, P047, P048, P049, P050, P051, P052, P053, P054, P055, P056, P057, P058, P059, P060, P061, P062, P063, P064, P065, P066, P067, P068 | "sop001-bare-spandex", "yarn-1793283489292" |

**同 ID 不同名：1 组。**

| 分组键 | 名称原文 | 记录数 | 包 | ID |
| --- | --- | --- | --- | --- |
| string:"yarn-1793283489150" | N6/W(6040), N6/W(6040) rename | 34 | P001, P007, P008, P029, P030, P034, P036, P041, P043, P044, P045, P046, P047, P048, P049, P050, P051, P052, P053, P054, P055, P056, P057, P058, P059, P060, P061, P062, P063, P064, P065, P066, P067, P068 | "yarn-1793283489150" |

同 ID 不同业务内容的跨包无序记录对为 1053 对。贴图共 434 处引用、32 个不同字节 SHA-256；同字节出现于至少两条纱线记录的组数为 31（组内可含同包不同纱、跨包同 ID 或不同 ID），完整记录/槽位见 `comparisons.json.textureDuplicates`。

### 3.4 H1 / H2 试算

规范 JSON 与 `src/domain/fabricBakeInput.js:49` 一致，直接按 UTF-16 键顺序构造 JSON；不能先排序对象再 JSON.stringify 导致数字键重排。H1 删除顶层 id/name/createdAt/updatedAt；pbr 递归删除 previewDataUrl；有 assetRef 的对象删除 assetRef/fileName/byteLength 并加入实际字节 sha256，其余字段保留（包括 mimeType 与 original 的内容）。正式 H2 使用六个固定槽位：缺图写 null，有图只写有效槽位主图的 sha256，不包含 original；根 physicalRepeatLengthMm 存在才纳入。无 pbr 与六槽全空均归为六个 null，没有伪造重复长度。`yarns.json` 保存哈希前的 h1Record/h2Record。首次含 original 的 H2 已保存在 `h2-with-original/`；写出 `h2-verdict.md` 后，`derive-h2.mjs` 仅从现有记录派生正式口径，没有重读项目包或重启清点。两种口径组数均为 9，但正式 H2 将 P064-Y02、P064-Y03 分别并入主纱和裸氨纶大组；本节以下表格均为正式口径。

**H1 跨文件相同：14 组。**

| SHA-256 | 记录数 | 名称原文 | 全部成员 |
| --- | --- | --- | --- |
| 63eb346ccfeb59b8e1f63db7fe44f9efc16debe6f84fd8c50368c81408c09ddd | 58 | 20D裸氨纶, Final B, N6/W(6040), Yarn 1, 测试棉纱 32支 白色 | P001-Y01, P002-Y01, P002-Y03, P003-Y01, P007-Y01, P008-Y01, P009-Y01, P009-Y03, P010-Y01, P010-Y03, P011-Y01, P012-Y02, P013-Y02, P014-Y02, P015-Y02, P016-Y01, P017-Y03, P018-Y03, P024-Y03, P025-Y03, P026-Y01, P027-Y01, P028-Y01, P028-Y02, P029-Y01, P029-Y02, P029-Y03, P030-Y01, P034-Y03, P036-Y03, P037-Y01, P041-Y01, P043-Y01, P044-Y01, P045-Y01, P046-Y01, P047-Y01, P048-Y01, P049-Y01, P050-Y01, P051-Y01, P052-Y01, P053-Y01, P054-Y01, P055-Y01, P056-Y01, P057-Y01, P058-Y01, P059-Y01, P060-Y01, P061-Y01, P062-Y01, P063-Y01, P064-Y01, P065-Y01, P066-Y01, P067-Y01, P068-Y01 |
| 176d2c0c59fd7c812ce97b528da912db3c591a51f87c36fa97ad6ed9cc32116a | 8 | N6/W(6040) | P001-Y02, P007-Y02, P008-Y02, P030-Y02, P065-Y02, P066-Y02, P067-Y02, P068-Y02 |
| 226363a465f121920ad1028c9168f4bf8a45122c98e307ba7663197a7ef513b2 | 8 | 20D裸氨纶 | P001-Y03, P007-Y03, P008-Y03, P030-Y03, P065-Y03, P066-Y03, P067-Y03, P068-Y03 |
| 6ba4024a65d47cc364090ac032566d4f6ccb89f4d1804fd668aec4a0867b7252 | 6 | N6/W(6040) | P002-Y02, P003-Y02, P009-Y02, P010-Y02, P011-Y02, P026-Y02 |
| 9a689d874cf480287916c5c0537a07a6d68712d3ab20e464ff9cb6e58f70b264 | 3 | Yarn 1 | P012-Y01, P014-Y01, P015-Y01 |
| 7aa06c41afa009db8da76343dcd15c28681189d80e2ad7537f2ac3ef271b8bb9 | 5 | T-001 | P017-Y01, P018-Y01, P022-Y01, P024-Y01, P025-Y01 |
| 268e1ebc5975d10732058e3499909e7c5462bb8bb76c477b11fa05b6523e67bd | 4 | N-003 | P017-Y02, P018-Y02, P024-Y02, P025-Y02 |
| 7c37f5cb23af676b692df31b33db616e2591184a510a8e79ed6c887da2a3a592 | 2 | T-001 | P019-Y01, P020-Y01 |
| e9488a3b3a8b0c9864f1633fe36f4a42ece0be887123c4bc7a82e04c0f098473 | 5 | N-003 | P019-Y02, P020-Y02, P021-Y02, P022-Y02, P023-Y02 |
| 5e57fb9b5c77591d6226240a034762e1e328cf649416af8f65dceb8f1197cd9c | 5 | C-002 | P019-Y03, P020-Y03, P021-Y03, P022-Y03, P023-Y03 |
| 741aa53895e292b73efd79d20292ff219a569c793762dd8faae7d4915d90ac60 | 2 | T-001 | P021-Y01, P023-Y01 |
| ec36f03e122c19cf0b0f2e95ad7bcd8c0009e6239549346776849490a3dfb143 | 17 | N6/W(6040), N6/W(6040) rename | P041-Y02, P043-Y02, P044-Y02, P045-Y02, P047-Y02, P048-Y02, P049-Y02, P051-Y02, P052-Y02, P053-Y02, P055-Y02, P056-Y02, P057-Y02, P059-Y02, P060-Y02, P061-Y02, P063-Y02 |
| 1fb64eaaa45f0daa664fc8cb5f0c44598bc5d0b53699c048f6c28e32b281bb1b | 22 | 20D裸氨纶 | P041-Y03, P043-Y03, P044-Y03, P045-Y03, P046-Y03, P047-Y03, P048-Y03, P049-Y03, P050-Y03, P051-Y03, P052-Y03, P053-Y03, P054-Y03, P055-Y03, P056-Y03, P057-Y03, P058-Y03, P059-Y03, P060-Y03, P061-Y03, P062-Y03, P063-Y03 |
| 4cd62aa592ebbf0d9f59530ac63d0b484181834fdbbe16b6c33712358a463356 | 5 | N6/W(6040) rename | P046-Y02, P050-Y02, P054-Y02, P058-Y02, P062-Y02 |

**H2 跨文件相同：9 组。**

| SHA-256 | 记录数 | 名称原文 | 全部成员 |
| --- | --- | --- | --- |
| b658fd46d7c7ad983097588178320a906aa93d87aa596f3976b33b925da6aad5 | 70 | 20D裸氨纶, C-002, Final B, N-003, N6/W(6040), Yarn 1, 测试棉纱 32支 白色, 测试涤纶 75D 蓝色 | P001-Y01, P002-Y01, P002-Y03, P003-Y01, P007-Y01, P008-Y01, P009-Y01, P009-Y03, P010-Y01, P010-Y03, P011-Y01, P012-Y02, P013-Y02, P014-Y02, P015-Y02, P016-Y01, P017-Y03, P018-Y03, P019-Y02, P019-Y03, P020-Y02, P020-Y03, P021-Y02, P021-Y03, P022-Y02, P022-Y03, P023-Y02, P023-Y03, P024-Y03, P025-Y03, P026-Y01, P027-Y01, P028-Y01, P028-Y02, P028-Y03, P029-Y01, P029-Y02, P029-Y03, P030-Y01, P034-Y03, P036-Y03, P037-Y01, P038-Y01, P041-Y01, P043-Y01, P044-Y01, P045-Y01, P046-Y01, P047-Y01, P048-Y01, P049-Y01, P050-Y01, P051-Y01, P052-Y01, P053-Y01, P054-Y01, P055-Y01, P056-Y01, P057-Y01, P058-Y01, P059-Y01, P060-Y01, P061-Y01, P062-Y01, P063-Y01, P064-Y01, P065-Y01, P066-Y01, P067-Y01, P068-Y01 |
| d6d6cdac20910edb1b5bce76cd086493e7b8d8f7510820ad1f2377ba115be489 | 31 | N6/W(6040), N6/W(6040) rename | P001-Y02, P007-Y02, P008-Y02, P030-Y02, P041-Y02, P043-Y02, P044-Y02, P045-Y02, P046-Y02, P047-Y02, P048-Y02, P049-Y02, P050-Y02, P051-Y02, P052-Y02, P053-Y02, P054-Y02, P055-Y02, P056-Y02, P057-Y02, P058-Y02, P059-Y02, P060-Y02, P061-Y02, P062-Y02, P063-Y02, P064-Y02, P065-Y02, P066-Y02, P067-Y02, P068-Y02 |
| b67ab4308f632bd5764e3cd6bd2149531750a6cabde6d1a4b9bce674cd726f2f | 31 | 20D裸氨纶 | P001-Y03, P007-Y03, P008-Y03, P030-Y03, P041-Y03, P043-Y03, P044-Y03, P045-Y03, P046-Y03, P047-Y03, P048-Y03, P049-Y03, P050-Y03, P051-Y03, P052-Y03, P053-Y03, P054-Y03, P055-Y03, P056-Y03, P057-Y03, P058-Y03, P059-Y03, P060-Y03, P061-Y03, P062-Y03, P063-Y03, P064-Y03, P065-Y03, P066-Y03, P067-Y03, P068-Y03 |
| 70e088dc781c83a4305e3eaac5c1cac7f8de624127cd10987c0e682a646df791 | 6 | N6/W(6040) | P002-Y02, P003-Y02, P009-Y02, P010-Y02, P011-Y02, P026-Y02 |
| f60f725d9c6d6fb2a4214cabc1c1c20166ee43687f8fc496b0a3345fce5cb346 | 3 | Yarn 1 | P012-Y01, P014-Y01, P015-Y01 |
| 33eecbbe8a515a97ea92cba144fb843b7b2172e8fd544ff26419e63bdb239cc1 | 5 | T-001 | P017-Y01, P018-Y01, P022-Y01, P024-Y01, P025-Y01 |
| 77568f58e9c268bfdddc39e2f08d1912b8403c1e963eb892d06e696b5de4b5c6 | 4 | N-003 | P017-Y02, P018-Y02, P024-Y02, P025-Y02 |
| 77c406e3118ffb9b9e60c79b057feb70292de184e8d6312c677bd8352fc3fc72 | 2 | T-001 | P019-Y01, P020-Y01 |
| 3138f78f55fe29692b8ed8f23333ebc5c8d666cd171222b13799e9ffce0cf935 | 2 | T-001 | P021-Y01, P023-Y01 |

H2 相同而 H1 不同共 3 组。空贴图组也被 H2 合并，所以 H2 相同本身不证明同一支纱；此处只报告碰撞，不选择身份规则。

| H2 SHA-256 | H1 版本代表 | 发生差异的字段 |
| --- | --- | --- |
| b658fd46d7c7ad983097588178320a906aa93d87aa596f3976b33b925da6aad5 | P068-Y01, P023-Y02, P023-Y03, P028-Y03, P038-Y01 | category, fiberDensity, linearDensity, packingFraction |
| d6d6cdac20910edb1b5bce76cd086493e7b8d8f7510820ad1f2377ba115be489 | P068-Y02, P063-Y02, P062-Y02, P064-Y02 | fiberDensity, linearDensity, linearDensity.value, packingFraction, pbr.ambientOcclusion.original, pbr.baseColor.original, pbr.height.original, pbr.normal.original, pbr.roughness.original |
| b67ab4308f632bd5764e3cd6bd2149531750a6cabde6d1a4b9bce674cd726f2f | P068-Y03, P063-Y03, P064-Y03 | fiberDensity, linearDensity, packingFraction, pbr.ambientOcclusion.original, pbr.baseColor.original, pbr.height.original, pbr.normal.original, pbr.roughness.original |

差异原值（同一 H1 的其余成员见上表；P064-Y02/Y03 的 original 计入 H1、不计入正式 H2，其字节信息完整保存在 yarns.json）：

- `P068-Y01`，Yarn 1：category=OTHER；物性={}
- `P023-Y02`，N-003：category=N；物性={}
- `P023-Y03`，C-002：category=OP；物性={}
- `P028-Y03`，测试涤纶 75D 蓝色：category=T；物性={}
- `P038-Y01`，Yarn 1：category=OTHER；物性={"linearDensity":{"value":18,"unit":"denier"},"fiberDensity":1.2,"packingFraction":0.6}
- `P068-Y02`，N6/W(6040)：category=OTHER；物性={}
- `P063-Y02`，N6/W(6040)：category=OTHER；物性={"linearDensity":{"value":8,"unit":"tex"},"fiberDensity":1.202415459,"packingFraction":0.5}
- `P062-Y02`，N6/W(6040) rename：category=OTHER；物性={"linearDensity":{"value":9,"unit":"tex"},"fiberDensity":1.202415459,"packingFraction":0.5}
- `P064-Y02`，N6/W(6040)：category=OTHER；物性={}
- `P068-Y03`，20D裸氨纶：category=OTHER；物性={}
- `P063-Y03`，20D裸氨纶：category=OTHER；物性={"linearDensity":{"value":2.22,"unit":"tex"},"fiberDensity":1.21,"packingFraction":1}
- `P064-Y03`，20D裸氨纶：category=OTHER；物性={}

### 3.5 PBR 目录清单

只对原文件取字节数、SHA-256 和 PNG 文件头尺寸，仅读取文件字节计算哈希，未解析 metadata.json 业务内容、未导入应用、未修改/移动/提交；12 文件中 10 PNG、2 JSON。10 PNG 都有包内同字节匹配。表中仅列一个匹配例，全部匹配在 `pbr-files.json`。尺寸为像素，不能据此推断物理纱径。

| 子目录 / 文件名 | 宽 × 高 px | bytes | SHA-256 | 包内匹配示例 |
| --- | --- | --- | --- | --- |
| Nylon6_N6W6040_8tex_yarn_PBR/Nylon6_N6W6040_8tex_yarn_ambientOcclusion.png | 2048 × 512 | 58982 | 26a87732cbb94442e1b72436f6af6babe39c93646561ebcd850d6a0a65e0eae8 | P034-Y01:ambientOcclusion |
| Nylon6_N6W6040_8tex_yarn_PBR/Nylon6_N6W6040_8tex_yarn_baseColor.png | 2048 × 512 | 38652 | 112dacbc32eeaab96ee55828085fa3532ed528a4e72b706deb947f9406ace7db | P034-Y01:baseColor |
| Nylon6_N6W6040_8tex_yarn_PBR/Nylon6_N6W6040_8tex_yarn_height.png | 2048 × 512 | 29300 | adb74e0b1202c02ffb4fdf9766528ba404cceb398433ac510562cca564d7db8b | P034-Y01:height |
| Nylon6_N6W6040_8tex_yarn_PBR/Nylon6_N6W6040_8tex_yarn_metadata.json | 不适用（JSON） | 2360 | 6d3be2331f31b810cc8b09f020fda5f0ec9500f8cbb21f87c81e18a05b74279b | 无 |
| Nylon6_N6W6040_8tex_yarn_PBR/Nylon6_N6W6040_8tex_yarn_normal.png | 2048 × 512 | 152579 | a3fa8e9f6806c9c94a3b776df82652a74ce3616015eadbc3b3e7a0dd1888abd3 | P034-Y01:normal |
| Nylon6_N6W6040_8tex_yarn_PBR/Nylon6_N6W6040_8tex_yarn_roughness.png | 2048 × 512 | 17069 | 49e2f2b355799df2706ebc1e2fc2b9b29924c30206fb24d77bd7b995e31f4796 | P034-Y01:roughness |
| Spandex_20D_bare_yarn_PBR/Spandex_20D_bare_yarn_ambientOcclusion.png | 2048 × 256 | 5045 | e43d173a7ea3cbdf004566a49c860cae963dcf8e6f83073cb1d4b94c7894795d | P034-Y02:ambientOcclusion |
| Spandex_20D_bare_yarn_PBR/Spandex_20D_bare_yarn_baseColor.png | 2048 × 256 | 9263 | 7d957e4c424ab8da4af6416324051446da849adf453e7f5dc6a054abc649ef8a | P034-Y02:baseColor |
| Spandex_20D_bare_yarn_PBR/Spandex_20D_bare_yarn_height.png | 2048 × 256 | 5556 | aa4281abdf7fd18aa2d51aee03e8ed87c04f59c97347c47e5a16ac19d7de1664 | P034-Y02:height |
| Spandex_20D_bare_yarn_PBR/Spandex_20D_bare_yarn_metadata.json | 不适用（JSON） | 2282 | 1fcde6f1883f59c46850b0422b5c11bcceaf1da02954d24d11de949a08b6ed2d | 无 |
| Spandex_20D_bare_yarn_PBR/Spandex_20D_bare_yarn_normal.png | 2048 × 256 | 11523 | 5242d2268f3ea8dcdd838342ab037fd80ce0f121e3c3fa694893c6244057efc0 | P034-Y02:normal |
| Spandex_20D_bare_yarn_PBR/Spandex_20D_bare_yarn_roughness.png | 2048 × 256 | 2587 | 741887122fa7abeb5db93519c6a8a0644241d85addd57f327b756fb5e9685f71 | P034-Y02:roughness |

### 3.6 完整证据索引

| 归档文件 | 内容 |
| --- | --- |
| files.json | 209 路径、每路径 bytes / SHA-256 与范围计数 |
| packages.json | 68 包的所有重复路径、版本、能力、读取错误 |
| yarns.json | 161 条纱线完整字段、时间、分配路号、贴图字节哈希、H1/H2 原始对象与哈希 |
| comparisons.json | 跨文件分组、3 组 H2/H1 差异及 31 组贴图字节重复 |
| pbr-files.json | 12 文件目录清单及所有贴图匹配 |
| summary.json | 所有汇总计数 |
| run-01/、run-01-verdict.md、run-events.jsonl | 唯一一次实测原始产物、路径标签修正判读和逐包事件 |
| inventory.mjs、normalize-paths.py、verify-inventory.py、verification.json | 临时脚本及独立字节/字段复核 |
| verify-hashes.mjs、hash-verification.json | 正式口径的 483 个内容摘要与跨包 H1/H2 分组复核 |
| h2-verdict.md、derive-h2.mjs、h2-derivation.json、h2-with-original/ | H2 口径修正判读、派生结果及首次含 original 的补充口径 |


补充完整字段对照：`full-content-verdict.md`、`full-content-comparison.mjs/json/md`；提交前文档检查：`verify-delivery.py`、`delivery-verification-01.json`、`delivery-verification.json`。

## 4. 需要架构师裁定的问题

以下只列选项及改动影响，不选择身份、同步、存储格式或开发先后。源码证据以本报告 §2 为准，实测证据以 §3 指向的归档 JSON 为准。

### 4.1 纱线身份

读码：现有 ID 是 number/string 混合，库规范化用 String 判重，部分消费者直接严格比较；新增只在当前库检查毫秒 ID 冲突（`src/domain/yarnLibrary.js:36`；`src/actions/yarnLibrary.js:22`；`src/views/feedYarnTable.js:130`）。实测：53 条数字 0、105 条毫秒字符串、3 条其他字符串；同 ID 不同内容 6 组，见 `summary.json`、`comparisons.json.sameIdDifferentContent`。

| 可选做法 | 要改的地方 | 现有项目与检查影响 |
|---|---|---|
| 沿用现有 ID | 公共库写入/导入冲突判定；明确混型 ID 比较口径；不能把 register 的 assetRef 当 ID | 可保留原 Feed 引用与包路径；6 组内容冲突仍需版本/用户选择；a/d 类检查需覆盖跨项目与混型 |
| 新生成稳定 ID | 新增器、旧 ID→新 ID 映射、Feed/pending/选择键、包资产路径与结构导出；公共库与项目副本关联字段 | 旧包须保留或迁移关联；现有烘焙签名含 id 和 Cam，重编号会改变签名（`src/domain/fabricBakeInput.js:88`、`:93`）；d 类及路径/签名 e 类检查受影响 |
| 内容哈希作 ID | 明确采用 H1/H2 或别的规范化对象，字节哈希加载、编辑后的 ID/引用更新、冲突与无贴图处理 | 内容编辑是否变成新纱需裁定；不能只替换新增器；H2 空图合并、物性差异丢失见 §3.4；d 与部分 e 类断言需迁移 |

### 4.2 “同一支纱”的判定

读码：`normalizeYarnLibrary` 只做 ID 唯一性；当前无公共库对比流程；`computeFabricBakeSignature` 是包含机器输入的出图签名，不是纱线身份（`src/domain/yarnLibrary.js:36`；`src/domain/fabricBakeInput.js:93`）。实测：H1 跨包相同 14 组，H2 9 组，其中 3 组 H2 相同而 H1 不同，包含分类/线密度/密度/填充率以及 original 原图有无的差异。

| 可选做法 | 要改的地方 | 项目与检查影响 |
|---|---|---|
| 按 ID 匹配，另比较内容版本 | 导入前对公共库和项目副本做 ID 索引、逐字段差异显示与明确用户选择 | 同 ID 多内容必须保留冲突；没有相同 ID 的同字节纱不会自动匹配；需增加 a/e 类对照 |
| 按 H1 | 可从现有签名的 canonicalJson/PBR 字节转换抽取公共纯函数；H1 要排除 id，不能直接复用整项目 fb1 签名 | 名称/时间变化不区分，分类、颜色、物性变化区分；已有 14 组只是本样本，不是生产身份结论 |
| 按 H2 | 明确六槽缺省和 original 是否计入；保存物理重复长度；独立于颜色、名称、物性 | 三组会合并 H1 不同的记录；无图记录聚成一组；单测须保护这些已出现的差异 |
| 独立稳定身份 + 版本内容摘要 | 增身份/版本关联字段、normalize/codec 白名单、公共库索引及导入交互 | 当前未知字段被 normalize 丢弃（`src/domain/yarnLibrary.js:17`），不能只在 JSON 外挂字段；新字段及兼容行为需新任务裁定 |

### 4.3 Yarns 的存放格式

读码：`createProjectPackage` 可复用 ZIP/Blob、安全边界、引用重写、原图与懒加载登记；但它要求完整 PROJECT_FIELDS，不是现成单纱包 API（`src/actions/projectPackage.js:11`、`:204`、`:208`、`:260`）。Registry 有 register/getBlob/fork，但无持久索引、引用计数或按内容去重（`src/yarnTexture/yarnAssetRegistry.js:7`、`:23`、`:73`）。实测：434 处贴图引用只有 32 种字节内容；31 组被多条记录引用，PBR 10 张 PNG 均有包内匹配。

| 可选做法 | 可复用部分与新增边界 | 项目与检查影响 |
|---|---|---|
| 每支纱一个单纱包 | 复用 ZIP、贴图校验/懒加载思路和 registry；需定义单纱 manifest/schema/路径及读写入口，不能宣称现有完整项目 reader 可直接读取 | 旧项目仍可保留完整格式，导入/导出库时需转换；增加单纱错误/原图/重名检查，保留项目格式检查 |
| 一个 JSON 加贴图目录 | 复用 normalizeYarnLibrary 和 metadata/blob 分离；新增持久 assetRef 映射、文件一致性与更新边界 | 元数据与图片分别更新的行为需定义；已有 registry ref 是进程内编号不能原样持久化；e 类资源释放/坏图/包路径检查需继续适用于项目副本 |
| 字节摘要索引共享贴图 | 可复用 SHA-256 思路，但 registry 当前不做内容索引；需共享引用与删除规则 | 样本重复可供评估存储影响，不等于去重方案已经实现；共享图删除、编辑一支纱是否影响另一支需新验收 |

### 4.4 旧项目未分配纱线的去处

读码：保存遍历整个库，导入显式库整体替换，新建保留库和图（`src/actions/projectPackage.js:216`；`src/actions/importers.js:30`、`:118`）。实测：58 个可读包中 66/161 条未分配；不能把这些历史记录当作无用数据。具体包及分配状态见 `packages.json`、`yarns.json`。

可选：打开时留在项目副本；提示加入公共库并在项目中保留到用户决定；或经用户确认迁入公共库后使项目保存仅保留已分配记录。三者都涉及导入的暂存/确认/失败回滚、保存的筛选边界和贴图 retain 集合。只改 `createProjectPackage` 为过滤未分配会改变 c 类行为；当前 b 类“新建保留库”应在新设计中明确保留公共库还是项目副本。关闭确认窗口或没有服务时如何处理尚需裁定，不能由本次清点擅定。

### 4.5 物性字段归属

读码：linearDensity、fiberDensity、packingFraction 是 Yarn Asset 字段；Feed 单独持有纱长、牵伸、张力；烘焙读取资产物性，并把假设与用户输入标明（`src/domain/yarnPhysicalProperties.js:8`；`src/domain/fabricBakeInput.js:30`；`src/actions/projectPackage.js:135`）。实测：同图存在主纱 linearDensity 8 与 9 tex 两种记录，以及缺物性/有物性的版本，见 §3.4。

可选：只放公共库需要定义项目离线所需值的携带方式，否则“项目自带全部所需纱线、旧项目不悄变”的已定要求尚无数据来源；只放项目副本需要明确从公共库分配时能否带默认物性；两边都有则需逐字段版本比较和用户选择。三者涉及 normalize、库 UI、导入/保存及签名，e 类物性/签名断言需分别保护未提供、假设、用户值与快照独立。字段不含原测量方法/状态的事实不因放入公共库而改变；新增来源元数据需另裁定 schema。

### 4.6 没有本机服务的正式构建

读码：当前纱线页完全本地工作；本机插件只有 `/api/projects/*` 与 `/api/fabric-bake/*`，没有 `/api/yarns/*`，正式构建无该服务。源码位置见 §2.8。实测只读文件，没有运行浏览器，因此没有把静态推断标作本轮 UI 实测。

可选：展示项目内副本并允许项目内编辑，公共库入口说明不可用；展示项目副本但只读；或给浏览器额外持久库。前两者要区分公共库状态与项目副本的 UI/写入动作，并保护包导入、离线渲染和下载保存。第三种增加当前没有的浏览器持久边界，是否属于已定两层库需架构师另定。a/b/c 与 UI、材质 e 类检查需分别覆盖服务有/无，不得让“公共库不可用”阻断自带资源的旧包打开。

### 4.7 现有检查迁移

读码清点数量及每文件证据见 §2.7，机器可读 `validators.json`。本轮不执行这些检查，不把源码断言存在写作通过。

| 类别 | Y2 后需明确/迁移的语义 |
|---|---|
| a 打开整体替换 | 区分“项目副本整体替换”和“公共库保持”；当前局部/间接覆盖不能冒充完整异库替换断言；增加公共库不受打开影响、差异选择与取消保持 |
| b 新建保留库 | 明确保留的是公共库、哪些项目资源释放；原新建保留 library/registry 的断言需随字段所有权更新 |
| c 包含未分配纱 | 若正式规则改为项目只保存已分配记录，原全库断言要迁移；旧包未分配纱的去处必须由导入流程另验收，不能仅删除旧断言 |
| d ID 形式/生成 | 按身份裁定修改生成器断言，补旧 ID 兼容/混型、毫秒冲突或映射；普通 fixture ID 不能作为形式约束 |
| e 字段/贴图 | 颜色、物性、原图、摘要、签名、坏图校验等语义仍存在；测试装配需明确传项目副本还是公共库，按字段所有权调整读取路径 |

### 4.8 Y2 与 FT-3-2a 的先后

读码：交叠文件、字段、打开流程与缺失设计稿原文的限制见 §2.9；FT3_1C_TASK:7 明确顶栏/保存对话框/项目管理留在 FT-3-2a/2b，`:385` 留服务 import 失败重试，`:389` 记录架构师当时的后续顺序。该历史记录不是本次清点自行作的新决定。实测：项目副本中含未分配记录、同 ID 多版本及无图/带图记录，打开协调必须覆盖这批已存在数据。

| 可选顺序 | 后一步会触及前一步哪些部分 |
|---|---|
| Y2 后 FT-3-2a | Y2 的公共库入口/项目副本导入协调先落到当前页面与文件选择入口；FT-3-2a 改顶栏路由、项目管理的打开入口和保存对话框时，要接入该协调与资源暂存边界，不能另建一套导入路径；共用 taskbar、view、state、importers/exporters、i18n 及 UI/生命周期/包检查 |
| FT-3-2a 后 Y2 | FT-3-2a 会先基于当前整库导入/全库打包实现项目管理；Y2 随后需在该打开流程插入公共库对比/用户选择，在保存前落实项目记录筛选，更新新建与页面“纱线库”的数据来源及对应检查 |

共同未知项：FT-3 完整设计稿 §7/§8 未在当前仓库或归档检得，只能核对已入库摘要与源码；新状态字段名称、用户选择窗口的提交时点以及服务不可用状态机尚无可逐字引用的最终 schema。本报告没有用猜测补齐设计稿。
