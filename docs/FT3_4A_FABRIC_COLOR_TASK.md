# FT-3-4a 任务书：染色改为统一“面料颜色”

- 起草：架构师（Claude），2026-12-13；依据 `main @ 21dd437`（FT-3-4）。
- 授权：用户 2026-12-13 13:55：“纱线不用颜色，直接是面料的颜色就行。”即外观卡片里不再按纱线设颜色，整块面料用一个颜色。
- 交付：一个 `feat` 提交推送 `main`，再更新 ui-preview；停下等架构师审查。**不改 Blender 脚本**（`tools/blender/**` 零改动）。

## 1. 页面（外观卡片）

1. 去掉“PBR 按纱线颜色染色”开关和每支纱的颜色框（连同 `updateYarnAssetColor` 的调用）。纱线库里的颜色、纱线库页面都不动。
2. 新增一行“面料颜色”：分段 关 / 开；开时显示一个颜色文本框（写法与校验同纱线库“备用颜色”：`CSS.supports("color", …)`），默认 `#3d5a88`。提交前把颜色规范成小写 `#rrggbb`；不能换算成不透明 sRGB 的值按无效处理。
3. 每支纱一行保留，只显示名称和毛羽带标注（有毛羽带 / 没有毛羽带 / 没有 PBR）。
4. 卡片底部说明改为：“只改出图外观，不改尺寸、密度、纱长。面料颜色开时，所有纱线都用这个颜色：有 PBR 贴图的保留贴图明暗。”
5. 四种语言同步改；不再用的 `fabricBake.tint`、颜色框相关键删除。

## 2. 数据流

1. **查询参数**：`fabricColor=rrggbb`（6 位十六进制，不带 `#`）。`optionsFrom` 只接受 `/^[0-9a-fA-F]{6}$/`，存为 `appearance.fabricColor = '#rrggbb'`（小写）。不再接受 `tint`（按非法参数拒绝）。
2. **签名**：`input.appearance` 加 `fabricColor`。读旧结果时（`computeFabricBakeSignature` 的默认 `appearance` 来自已存结果）遇到 `tint: true` 仍照 FT-3-4 写进签名，使已存的 FT-3-4 结果在项目列表里不被误判为过期。
3. **出图结果**：`fabricTextureBake.appearance.fabricColor`。`validateFabricTextureBake` 接受 `fabricColor`（`/^#[0-9a-f]{6}$/`）；旧键 `tint: true` 继续接受（只为能打开 FT-3-4 期间出的项目）。页面从已存结果初始化时，`tint` 视为“面料颜色 关”，所以这类结果在页面上显示为已过期，重新出图即可。
4. **结构导出**（`structure-export.mjs`、`export-structure-centerlines.mjs`）：`fabricColor` 存在时，**每一支纱**都按它出图：
   - 有 baseColor 贴图的纱：`tintColor` = `fabricColor` 的 sRGB 数组（替代 FT-3-4 的“纱线库颜色”来源）；不再看纱线库 `color`。
   - 没有 baseColor 贴图的纱：材质颜色用 `fabricColor`（替代 `materialColors[id]`）。
   - 顶层 `structure.json.appearance` 记 `fabricColor`，不再有 `tint`。
5. `fabricColor` 不存在时，FT-3-4 的其余行为（全关、只展宽、只毛羽）字节不变。

## 3. 范围

- 允许改：`src/views/fabricTextureWorkbench.js`、`src/actions/localServiceClient.js`、`src/domain/fabricBakeInput.js`、`src/actions/projectPackage.js`（只改 `validateFabricTextureBake`）、`src/i18n/translations.js`、`styles.css`（只删改 FT-3-4 加的那几行）、`tools/local-service/service.mjs`、`tools/local-service/structure-export.mjs`、`scripts/export-structure-centerlines.mjs`、`scripts/validate-fabric-bake-service.mjs`、`scripts/validate-fabric-bake-format.mjs`、两份任务文档、`docs/NEXT_TASK.md`。
- 两个检查脚本里 FT-3-4 新加的 `tint` 断言（`validate-fabric-bake-service.mjs` 第 251～261 行、`validate-fabric-bake-format.mjs` 第 123～139 行附近）可以改成 `fabricColor`；FT-3-4 之前的断言一律不动。
- 不改：`tools/blender/**`、纱线库页面与记录格式、`src/fabricGeometry/**`、recipe 版本。

## 4. 检查

1. 自动（加进上面两个脚本，validate 项数不变）：`fabricColor` 合法 / 非法（5 位、带 `#`、非十六进制、重复参数）、`tint=1` 被拒；签名随 `fabricColor` 改变、同色大小写相同；旧 `tint: true` 结果能打开、另存保留；没有 `fabricColor` 时 `job.json`、签名与 `21dd437` 相同。
2. 本机出图一次（Blender，同 FT-3-4 的扫描纱项目与坯布尺寸，400 px/mm）：G = 中 + 毛羽 + 面料颜色 `#3d5a88`。两面分别按 `yarnId` 统计主纱与添纱像素的 baseColor sRGB 平均值，各通道与 (61, 90, 136) 相差 ≤ 8；报告两面预览与总耗时。与 FT-3-4 的 F 比，`yarnId/classId/height/opacity` 按 FT-3-0 §8.4 口径相同。
3. 全量 `npm run validate`、`npm run build` 通过；更新 ui-preview；用浏览器确认外观卡片：面料颜色开关、颜色校验、改颜色后结果过期、打开 FT-3-4 的 `F.knitscape` 显示为已过期且不报错。

## 5. 停止条件

1. HEAD、附件哈希不符；工作区有未提交改动。
2. 需要改 `tools/blender/**` 或 §3 以外的文件，或需要改 FT-3-4 之前的检查断言。
3. §4 第 2 条出图失败或超出口径：停下回报，不改参数重试。

## 6. 停下点

一个 `feat(fabric-texture): FT-3-4a 统一面料颜色` 提交推送 `main`（含原文一的追加（如需要）、本文件与执行记录、`NEXT_TASK.md` 末尾一行：“FT-3-4a：外观染色改为统一面料颜色，见 FT3_4A_FABRIC_COLOR_TASK。”），然后更新 ui-preview，停下等架构师审查。G 的两面预览缩到 800 × 600（JPEG 质量 97）放 `docs/archive/ft3-4-appearance-2026-12-13/FT-3-4a/`，统计写进执行记录。

## 7. 执行记录（Codex 填写；架构师审查意见原文追加在此）

### 7.1 2026-12-13 按 §5 第 3 条停止，等待架构师裁定

G 出图 1 次，服务完成，§4 第 2 条验收未通过。**正面添纱的蓝通道均值为 125.517，距目标 136 相差 10.483，超过上限 8。** 其余 11 个通道均在限内。未调参、重试或修改验收口径。仅提交文档和这次出图的预览证据，功能草稿留在本机。

#### G 的颜色和预览

目标为外观设置 `#3d5a88`，即 sRGB 8 位码值 (61, 90, 136)。逐面按 `structure.json` 纱线顺序加一对应 `yarnId`，奇数 1～15 为主纱，偶数 2～16 为添纱。统计原始 `baseColor` PNG 所有命中像素的算术平均，不做透明度筛选、加权或跨面合并。下表保留三位小数，按未舍入值判定。

| 面与角色 | 像素数 | 平均 R / G / B | 绝对偏差 R / G / B | 判定 |
| --- | ---: | --- | --- | --- |
| 正面主纱 | 507,802 | 60.541 / 89.364 / 135.081 | 0.459 / 0.636 / 0.919 | 通过 |
| 正面添纱 | 499 | 55.739 / 82.723 / 125.517 | 5.261 / 7.277 / **10.483** | B 超限 |
| 反面主纱 | 335,607 | 60.111 / 88.767 / 134.222 | 0.889 / 1.233 / 1.778 | 通过 |
| 反面添纱 | 172,694 | 60.841 / 89.782 / 135.687 | 0.159 / 0.218 / 0.313 | 通过 |

两种材质和 16 根纱的 `tintColor` 均为 (61, 90, 136) / 255。正面添纱只占该面 509,052 个像素的约 0.098%，§4 未设最小样本数，仍按同一阈值判定。现有结果不能确定偏差原因。颜色数据只描述本次数字出图，不代表实物测色。

[G 工艺正面](archive/ft3-4-appearance-2026-12-13/FT-3-4a/G-technicalFace.jpg)与 [G 工艺反面](archive/ft3-4-appearance-2026-12-13/FT-3-4a/G-technicalBack.jpg)均取自同一次 20 mm 斜视预览。原图为 1600 × 1200，按 §6 缩至 800 × 600，JPEG 质量 97。两面预览均呈蓝色，统计用的原始贴图另存本机。

#### 出图条件、耗时及与 F 的比较

- 沿用 FT-3-4 的扫描纱输入，SHA-256 为 `a3c628ca96f7f38d4c68709764cd1d54ce73c4cd499c06a6a0dfb1125dab8858`。工艺单坯布参数为 3216 针、56 in、264 g/yd，400 px/mm。外观选中档 1.25、毛羽开启、面料颜色 `#3d5a88`。Blender 5.0.0，RTX 3060 Laptop GPU，OPTIX，无回退，烘焙 256 采样，预览 128 采样。
- 作业 `42c895451a96ee54e8b5720899b58e00`，签名 `fb1-4422b05ec08ad7a2adaec0eaba0032976c4fac61d64a7fea5d24047a4eec78a2`。服务总计 **481.670 s**，几何 294.519 s，烘焙 66.535 s，正面预览 56.604 s，反面预览 63.785 s，打包 0.120 s。两面预览脚本内的渲染分别用时 17.521 s 和 21.449 s。专项与 F 的页面检查在几何阶段并行，耗时仅记本次运行。
- F 沿用已归档结果，24 个文件的哈希与 FT-3-4 汇总一致，未重出。G 与 F 的几何、两面高度范围相同。逐面比较 708 × 719 像素，`yarnId`、`classId`、`opacity` 差异均为 0。`height` 的最大绝对差均为 1，正面 3,725 像素有差异（0.7318%），反面 2,658 像素（0.5221%），均符合 FT-3-0 §8.4。

#### 停止前的检查与未执行项

- `npm run validate:fabric-bake-service` 两次各 23/23。首次通过后记录判定，补入有贴图与无贴图并存的材质检查，再跑第二次。检查覆盖颜色参数、旧 `tint` 请求拒绝、大小写与换色签名。未指定颜色的四种组合与 `21dd437` 签名相同，`job.json` 只规范化两处含随机作业号的绝对路径，其余字节哈希相同。
- `npm run validate:fabric-bake-format` 一次 16/16，含原有 `tint: true` 结果打开与另存。未设置 `BASELINE_ROOT`，未做可选的 `e8a050a` 外部基线比较。
- Chrome 158 打开旧 `F.knitscape` 一次，16 槽收敛后确认中档、毛羽开、面料颜色关、旧图可见且标为过期。开关、颜色规范化及无效输入拦截通过，纱线库颜色未改，浏览器未请求出图。无页面异常，控制台记录 Lit 开发模式提示和一条资源 404。F 原已过期，不能据此认定换色会使当前结果变为过期。
- 触发停止后未做 G 的页面验收、全量 `npm run validate` 或 `npm run build`。未提交功能，未更新 `ui-preview`（仍为 `be41c16`），未改 Blender 脚本、几何或 recipe。

#### 原文与归档

- 接手时 `main` 与 `origin/main` 同为 `21dd437583926d528f6a0ed0790519c8090a7cec`，已跟踪文件无修改，仅有未跟踪的附件和 `PBR/`。附件共 75 行，SHA-256 为 `bf14111271770ff1592d44ecd09d77932c3fe2691ebbd2158eac52e276a81be2`，与用户给出的值一致。原文一追加到 [FT-3-4 §9.5](FT3_4_APPEARANCE_TASK.md#95-架构师审查2026-12-13通过结案)，原文二保留至本节标题。交接末行记录停止状态。
- 本机归档目录为 `C:/Users/liuchen/Documents/KnitScape/archives/ft3-4-appearance-2026-12-13/FT-3-4a/`。保留附件、`preflight.txt`、专项日志、`ui-F-01/`、`G/kept/` 原图与服务文件、`measure.py`、`measure-01.log`、`decision.json` 和预览缩图记录。
- 工作区保留 11 个未暂存的实现、样式与检查文件。归档另存 `stopped-draft/`、`stopped-draft.json` 和 `stopped-draft.patch`，补丁 SHA-256 为 `4b18625084439cd6f6a8808f29fb33111cce05cc60b62b7bb80cb70e9b98e781`。未触碰 `PBR/`。

### 7.2 架构师裁定（2026-12-13）：查明原因后续做

- 停止处理正确，§7.1 的记录接受。
- **架构师判断（最可能的原因，待下面确认）**：正面添纱只有 499 个像素，都在主纱之间的小缝里，正好是主纱毛羽带盖住的位置。毛羽颜色按“贴图亮度 ÷ 纱芯平均亮度”染色，扫描纱毛羽那几行很可能比纱芯暗（透明边缘的颜色常带背景色），所以毛羽合成上去后这些像素偏暗。反面添纱大面积露出、几乎不被毛羽盖住，偏差只有 0.31，说明添纱自身的染色是对的。这是任务书 §4 第 2 条的统计口径没考虑毛羽覆盖，不是功能问题。下面一次出图用来确认。
- **确认（只出一次，不调参）**：
  1. 复制 G 保留的 `structure` 目录到新目录 G0；在 `structure.json` 里删掉 `appearance.hairBand`，以及所有 `yarns[].materialParameters` 与 `materials[*]` 中的 `hairBand`、`hairRho`，其他字节不改。
  2. 用与服务相同的参数直接运行 `bake_knit_texture.py`（`--px-per-mm 400 --samples 256 --device GPU`），只烘焙，不出预览。
  3. 对 G0 按 §7.1 完全相同的方法统计四组颜色均值。
- **判定**：
  - G0 四组各通道与 (61, 90, 136) 相差都 ≤ 8，且 G0 的 `yarnId` 与 G 逐像素相同 → 原因确认。§4 第 2 条的颜色口径改为“以不开毛羽的 G0 为准”；G 的四组数字照实记录、不作门槛。然后继续完成任务书 §4 第 3 条（全量 validate、build、ui-preview、G 的页面验收）和 §6。
  - 任何一组仍超过 8，或 `yarnId` 不同 → 停下回报 G0 的统计，不再出图。
- 执行记录写：G0 的修改清单（删掉的键）、四组统计、烘焙耗时、判定。G0 的贴图不进仓库，留在本机归档。

### 7.3 2026-12-13 续做，G0 确认毛羽覆盖对统计的影响

**裁定的两项条件均通过。** G0 四组共 12 个通道的最大绝对偏差为 0.7784，限值为 8。G0 与 G 的正、反两面 `yarnId` 各比较 509,052 个像素，差异均为 0。正面添纱仍为同一批 499 个像素，关闭毛羽后蓝通道均值从 125.517 升至 136.774，绝对偏差从 10.483 降至 0.774。按 §7.2，颜色验收采用 G0，保留 §7.1 中 G 开毛羽时的全部读数。页面继续使用原来的 G。

#### 前置核对与 G0 输入

接手时 `main` 和 `origin/main` 均为 `3e9e5847941a1eb86df51f8a2a63b2a1aac68a30`，暂存区为空。11 个草稿与停下时的逐文件副本及清单一致，重新导出的补丁与 §7.1 的 SHA-256 相同。裁定附件移至 §7.1 归档目录，移前、移后 SHA-256 均为 `ea249fbea26ec01f79db2af0a1b89611154ba3e4ae8bdd52ff85efc3eb60e239`。上节为裁定原文。

核对 G 的 23 项文件哈希后，复制其 `structure/` 至本机 `G0/structure/`。只从 `structure.json` 删除以下 19 个键。

| 位置 | 删除的键 | 个数 |
| --- | --- | ---: |
| `appearance` | `hairBand` | 1 |
| `yarns[i].materialParameters`，下标 i 为 0、2、4、6、8、10、12、14 | 各删 `hairBand` 和 `hairRho` | 16 |
| `materials["yarn-1793283489150"]` | `hairBand` 和 `hairRho` | 2 |

共删 1,191 字节。按原偏移在内存中插回所删字节，哈希与原件相同。6 张材质图和 `summary.json` 均逐文件核对一致。`structure.json` 的 SHA-256 从 `3198ada9adfaef0df581dc18ed2ad970805f1169493f17f123cedd463f42868c` 变为 `b4fd9f4f492de83e027f33251c72e3a9b867f942efda3ba5471d7ed4adda1a07`。

#### 烘焙和统计

直接调用原有 `bake_knit_texture.py` 一次，参数为 `--px-per-mm 400 --samples 256 --device GPU`。Blender 5.0.0，RTX 3060 Laptop GPU，OPTIX，无回退。进程耗时 **54.499 s**，退出码 0。只烘焙 G0，未生成预览、重算几何或重跑 G。日志保留了 HIP 动态库、Cycles 栈大小和 `Material.use_nodes` 弃用提示。

沿用 §7.1 的 `yarnId` 分组和原始 `baseColor` PNG 的 sRGB 8 位算术平均值，目标 (61, 90, 136)。表内数字保留三位小数，判定使用未舍入值。

| G0 面与角色 | 像素数 | 平均 R / G / B | 绝对偏差 R / G / B | 判定 |
| --- | ---: | --- | --- | --- |
| 正面主纱 | 507,802 | 60.992 / 89.989 / 135.983 | 0.008 / 0.011 / 0.017 | 通过 |
| 正面添纱 | 499 | 61.391 / 90.527 / 136.774 | 0.391 / 0.527 / 0.774 | 通过 |
| 反面主纱 | 335,607 | 60.611 / 89.460 / 135.222 | 0.389 / 0.540 / 0.778 | 通过 |
| 反面添纱 | 172,694 | 61.277 / 90.388 / 136.560 | 0.277 / 0.388 / 0.560 | 通过 |

本机 `G0/preflight.json` 记录逐键删除和文件核对，`G0/command.json`、`G0/result.json` 与日志记录唯一一次执行。先写入 `G0/decision.json` 判定，再启动后续验证。G0 贴图仅存于本机归档。

#### G 的页面验收

用 G 原始服务结果的 16 个资源逐一核对 SHA-256，打包为 `G.knitscape` 并回读。Chrome 158 打开一次，等待 16 槽收敛、纱线表计算结束、预览加载且界面稳定。初始为中档、毛羽开、面料颜色开、`#3d5a88`，结果有效。关面料颜色后显示过期，重新开启恢复有效。输入 `#123456` 显示过期，输入 `rgb(61, 90, 136)` 或 `#3D5A88` 规范成 `#3d5a88` 后恢复有效。

空值、无效字符串、透明和半透明颜色、`currentColor` 及未解析变量均被拦截并禁用出图。纱线行保留名称与毛羽标注，纱线库原色未改。未请求新出图，无页面异常。控制台有 Lit 开发模式提示及 `favicon.ico` 404。证据见本机 `ui-G-01/`。旧 F 的页面检查结果见 §7.1。

#### 实现、全量验证与交接

- 沿用停下时的 11 个草稿文件。外观卡片统一设置面料颜色，简体中文、繁体中文、英语、越南语同步更新。服务只接受六位十六进制 `fabricColor`，拒绝新请求中的 `tint`。有 baseColor 贴图的纱保留贴图明暗，无贴图的纱使用统一色。旧结果保留读写和列表签名兼容。未动纱线库页面与记录格式、Blender、结构几何和 recipe。
- 本轮 `npm run validate` 完整运行 1 次，**59/59 通过**，退出码 0，耗时 3,870.413 s。其中出图服务 23/23、项目格式 16/16。§7.1 的单项检查单独计数。完整日志见 `validate-01.log`。
- `npm run build` 验收构建 1 次，退出码 0，转换 716 个模块，输出 15 个文件，见 `build-01.log` 与 `build-01/site/`。Vite 提示 `yarnLibrary.js` 同时存在静态和动态导入。构建与页面验收在全量验证期间独立运行。
- FT-3-4 的 §9.5 审查原文、G 的两张预览及停止记录已随 `3e9e584` 推送。按 §6 推送功能提交后从该提交另做发布构建，逐文件比对验收构建及预览分支内容。发布结果另记于 §7.1 本机归档目录的 `publication.json`，随后停下等待架构师审查。

### 7.4 架构师审查（2026-12-14）：通过，结案

- 依据 `main @ 58e7804`、`ui-preview @ 5611457`。
- **架构师自己核对的**：
  - 相对 `3e9e584` 改了 13 个文件，都在 §3 范围内；`tools/blender/**`、`src/fabricGeometry/**` 自 `21dd437` 起零改动。§7.2 与裁定原文逐字节相同。
  - 读码：服务只接受六位十六进制 `fabricColor`、存为小写 `#rrggbb`，新请求带 `tint` 一律拒绝；签名加 `fabricColor`（小写），旧结果的 `tint: true` 照旧写入；`validateFabricTextureBake` 接受 `fabricColor` 与旧 `tint`。结构导出在 `fabricColor` 存在时：有 baseColor 的纱 `tintColor` 取面料颜色，没有 baseColor 的纱材质颜色取面料颜色，并跳过 `materialColors`；没有 `fabricColor` 时，`structure.json.appearance` 的键与键序和 FT-3-4 相同。页面去掉每纱颜色框与 `updateYarnAssetColor`，颜色经浏览器换算成不透明 sRGB 再规范成 `#rrggbb`，无效或半透明时禁用出图并标过期；从旧结果初始化时去掉 `tint`。
- **以执行方为准**（云端缺 npm 依赖与 Blender，未复跑）：G 出图与 G0 烘焙、四组颜色统计、`yarnId` 对比、页面验收、全量 validate 59/59、build 与发布核对。
- **结论**：G0 四组颜色最大偏差 0.78；正面添纱在关闭毛羽后从 10.48 降到 0.77，确认 §7.1 的超限来自毛羽覆盖，不是染色错误。**通过，结案。**
- **记录**：带毛羽时，被毛羽盖住的地方颜色会略暗于面料颜色（扫描纱毛羽行比纱芯暗）。这是按“保留贴图明暗”的设计得到的外观，不另处理。
