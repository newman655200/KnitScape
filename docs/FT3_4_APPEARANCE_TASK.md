# FT-3-4 任务书：面料纹理外观优化

- 起草：架构师（Claude），2026-12-13；依据 `main @ 54b6c53`。
- 授权：用户 2026-12-13。年会（约 12-27）前要“视觉方面过得去”：①线圈间隙收小（12:03）；②纱线毛羽来自纱线自己的 PBR，不由程序生成（12:12、12:24：“不要你自己创造”）；③可以设置纱线颜色再出图（12:29）。三项都**只改外观**：中心线、纱长、横密纵密、克重、几何检查一律不变。
- 交付：一个 `feat` 提交推送 `main`，再更新 ui-preview；停下等架构师审查。
- **三项默认都关。全关时，签名、`job.json`、`structure.json`、Blender 的全部输出、项目文件都与现在相同**（§6 第 1 条验证）。旧项目、旧出图结果不受影响，不改 `FABRIC_BAKE_RECIPE_VERSION`。

## 1. 三个选项（面料纹理页新卡片“外观（视觉调整，非实测）”）

| 选项 | 取值 | 作用 |
|---|---|---|
| 线圈间隙 | 关 / 轻 / 中 / 强 | 只对 `role === 'main'` 的纱：纱管截面由圆改为椭圆，布面方向半宽 × w，厚度方向 × 1/√w；w = 1.15 / 1.25 / 1.35。添纱不变 |
| 纱线毛羽 | 关 / 开 | 对 PBR baseColor 带透明通道、且毛羽带比纱芯带宽（`rho ≥ 1.05`）的纱，在纱管两侧加“毛羽带”，显示贴图里纱芯以外的那几行（§3） |
| PBR 按纱线颜色染色 | 关 / 开 | 对有 PBR baseColor、且纱线库 `color` 非空的纱，把贴图颜色换成该颜色，保留贴图的明暗纹理（§4） |

- 卡片里按纱线（只列本布用到的）各一行：名称；颜色点 + 颜色文本框（写法、校验与纱线库“备用颜色”相同，改动调用现有 `updateYarnAssetColor`，即改的就是纱线库里这支纱的颜色）；一个小标注：“贴图有毛羽带 / 贴图没有毛羽带 / 没有 PBR 贴图”。
- 卡片底部说明：“只改出图外观，不改尺寸、密度、纱长。染色用上面的纱线颜色。”
- 没有 PBR 的纱本来就按纱线颜色出图（`structure-export.mjs:36–39`），不受“染色”开关影响。
- 页面文字走 i18n（`fabricBake.*`，四种语言都加），沿用现有卡片与分段控件的样式。
- 选项存在页面控制器里；有出图结果时，用 `fabricTextureBake.appearance` 初始化（没有该字段即全关），与尺寸输入的做法一样（`fabricTextureWorkbench.js:52–60`）。

## 2. 数据流（只在至少一个选项打开时出现新键）

1. **请求**：`startFabricBake` 的查询参数加 `coreWidth=1.15|1.25|1.35`、`hairBand=1`、`tint=1`，关闭的选项不发。`service.mjs` 的 `optionsFrom` 解析为 `options.appearance = { coreWidth?, hairBand?, tint? }`；其他取值、重复参数一律 `INVALID_BAKE_OPTIONS`。全关时 `options` 里没有 `appearance` 键。
2. **签名**：`computeFabricBakeSignature` 加可选参数 `appearance`；只有非空时 `input.appearance = { coreWidth, hairBand, tint }`（未开的项不写）。纱线颜色已经在签名里（纱线记录除 `name/createdAt/updatedAt` 外全参与），不另加。页面的过期判断把三项加进 `checkSignature` 的输入表。
3. **`job.json`**：非空时加 `appearance`。
4. **`structure.json`**（`structure-export.mjs` → `buildStructureExport` 第 4 个参数）：非空时顶层加 `appearance: { coreWidth, coreThickness: 1/√coreWidth, hairBand, tint }`；并在相关纱的 `yarns[].materialParameters` 与 `materials[yarnId]` 里加：
   - `hairBand: [hMin, hMax]`、`hairRho`：取 `normalizeYarnMaterial` 已算出的 `hMin、hMax、rho`（默认毛羽带模式，不改该函数）；只在毛羽开、`hasAlpha` 且 `rho ≥ 1.05` 时写。
   - `tintColor`：纱线库 `color` 换成 sRGB 数组 `[r, g, b]`（0～1）；只在染色开、有 baseColor 文件、颜色非空时写。
5. **出图结果**：`packageResult` 在 `fabricTextureBake` 上加 `appearance`（与 `options.appearance` 相同）；全关时不加。`validateFabricTextureBake` 增加：有 `appearance` 时必须是普通对象，键只能是这三个，取值同第 1 条。旧版本读到未知键会忽略，不需要新能力声明。

## 3. Blender：毛羽带

核心思路：**纱芯的渲染一点不动**；毛羽单独渲染一遍，再合成到贴图上。全关或没有任何纱带 `hairBand` 时，不建毛羽物体、不做第二遍渲染，代码路径与现在相同。

1. **几何**（在 `bake_knit_texture.py` 里新写一个函数，例如 `hair_ribbon(yarn, W, first, last, width_scale)`，预览脚本共用）：沿与 `sweep` 相同的环（同一组 `ring_sources`、同一个 `transverse`），在轴线高度、沿 `transverse` 方向展开一条平带，每环 4 个顶点 `u ∈ {−R, −a, +a, +R}`，只建两侧两条（`|u| ≥ a`），中间纱芯部分不建。`a` = 纱管布面方向半宽（展宽后），`R = hairRho × a`。UV：U 与 `sweep` 相同（弧长 / `adjustedRepeatLengthMm`）；V = `1 − (cMid − cHalf × u / a)`，与 `sweep` 在 `cos(angle) = u / a` 处一致。周期副本与纱芯相同；所有包围范围按 `R` 算。
2. **反面**：与纱芯一样改 mesh 的 V（`2 − cmin − cmax − V`，`render_face` 第 361～368 行的做法）。
3. **毛羽材质**：Emission（强度 1，颜色 = baseColor 贴图颜色，染色开时按 §4 换色）与 Transparent BSDF 按贴图 alpha 混合。贴图沿 V 不要重复取样到另一侧（V 落在 `[hMin, hMax]` 内，不会越界；越界时按 alpha 0 处理）。
4. **ID 与高度只来自纱芯**：毛羽物体放在单独的集合里。`id_maps`（射线求交）和纱芯那一遍渲染时，该集合不参与（排除或隐藏）。所以 `yarnId`、`classId`、`height` 与高度范围都与不开毛羽时相同。
5. **毛羽那一遍**（每面，在纱芯那一遍之后）：毛羽集合参与；纱芯集合设为 holdout（挡住后面的毛羽，自身不出颜色）；`film_transparent` 照旧；`transparent_max_bounces` 至少 16；采样数与纱芯相同。取 Combined 的 RGBA（线性、预乘）。
6. **合成**（numpy，在写 PNG 之前）：设纱芯覆盖 `αc`、纱芯颜色 `C`（已去预乘），毛羽 `(Hrgb, Hα)`：
   - `opacity = Hα + αc(1 − Hα)`；
   - `baseColor = (Hrgb + C·αc(1 − Hα)) / opacity`；
   - `roughness`、`ao`、`normal` 按同样的覆盖比例混合，毛羽一侧取 roughness 0.8、ao 1、法线 (0, 0, 1)（T6a 的约定）；`normal` 混合后重新归一化；
   - `height`、`yarnId`、`classId` 不变。
7. **预览**（`render_fabric_preview.py`）：同样建毛羽带，材质用 Principled（颜色同上、Alpha 接贴图 alpha、roughness 0.8）；纱芯材质不变。
8. 元数据：`metadata.json` 记录 `appearance` 与每纱用到的 `hairBand`、`hairRho`，以及毛羽那一遍的耗时。

## 4. Blender：染色与展宽

1. **染色**（在 `material_nodes` 里；纱芯与毛羽共用）：`L(x) = 0.2126 R + 0.7152 G + 0.0722 B`（线性）；输出颜色 = `T × clamp(L(贴图色) / L(averageColor), 0, 4)`，`T = tintColor` 转线性，最后截到 [0, 1]。纱芯沿用现有“按 alpha 与 averageColor 混合”之后再染色。`L(averageColor) < 1e-4` 时不染色并在元数据里记一条。没有 `tintColor` 的纱，节点与现在完全相同。
2. **展宽**：`sweep` 加关键字参数 `width_scale=1.0, thickness_scale=1.0`，顶点改为 `p + r·(width_scale·cos·transverse + thickness_scale·sin·front)`；UV 不变；只对 `role === 'main'` 且 `appearance.coreWidth` 存在时传非 1 的值。`setup_scene` 与预览里所有用到纱管半径的包围范围按展宽后的半宽算。`validate_bake.py` 现有调用 `sweep(yarn, 1., 16, -2, 2)` 必须照旧通过。
3. 展宽只是画法：几何、接触检查、`diameterMm`、AO 距离都不变。

## 5. 范围

- 允许改：`src/views/fabricTextureWorkbench.js`、`src/actions/localServiceClient.js`（只为查询参数）、`src/domain/fabricBakeInput.js`（只改签名）、`src/actions/projectPackage.js`（只改 `validateFabricTextureBake`）、`src/i18n/translations.js`、`styles.css`（只在需要时末尾追加）、`tools/local-service/service.mjs`、`tools/local-service/structure-export.mjs`、`scripts/export-structure-centerlines.mjs`（只加第 4 个参数与 §2 第 4 条的键）、`tools/blender/bake_knit_texture.py`、`tools/blender/render_fabric_preview.py`、`tools/blender/validate_bake.py`（只加用例）、`scripts/validate-fabric-bake-service.mjs`、`scripts/validate-fabric-bake-format.mjs`、`scripts/fixtures/fabric-bake-service/process.mjs`（只加新模式）、`docs/FT3_4_APPEARANCE_TASK.md`、`docs/NEXT_TASK.md`（末尾一行）、新归档 `docs/archive/ft3-4-appearance-2026-12-13/**`（≤ 8 MB）。
- 不改：`src/fabricGeometry/**`、`src/fabricTexture/yarnMaterial.js`、纱线库页面与纱线记录格式、`FABRIC_BAKE_RECIPE_VERSION`、任何现有检查的断言（只加新断言）。
- 不新增依赖。

## 6. 检查

1. **全关不变（本机，有 Blender）**：同一台电脑、同一设备，SOP（`public/current-SOP.knitscape` 的复制件），坯布尺寸 3216 针 / 56″ / 264 g/yd，400 px/mm：
   - A = `54b6c53`（另开 worktree）出一次；B = 本任务代码、三项全关出一次。
   - 签名相同；`job.json` 相同；`structure.json` 去掉 `source.generatedAt` 后相同。
   - 全部 PNG 按 FT-3-0 §8.4 第 1 条的口径比较（ID 逐像素相同；8 位图最大差 ≤ 1 且不同像素 ≤ 0.1%；height 最大差 ≤ 2 且 ≤ 2%）。超出就停下回报。
2. **开启（本机）**：用 SOP 复制件做一个“扫描纱”项目：主纱 N6/W 的 PBR 换成仓库实拍扫描纱 `public/materials/white-gray-yarn/`（两张图，经纱线库导入；物理重复长度不填），颜色设为 `#3d5a88`；只在归档里，不进仓库。以下各出一次（坯布尺寸同上，400 px/mm）：
   - C：三项全关；
   - D：只开染色——与 C 比，`yarnId/classId/height/opacity/normal/roughness/ao` 按第 1 条口径相同，只有 baseColor 不同；主纱纱芯像素（`yarnId` 属于主纱）baseColor 的 sRGB 各通道平均值与 `#3d5a88` 相差 ≤ 8；
   - E：只开毛羽——与 C 比，`yarnId/classId/height` 按第 1 条口径相同；opacity 逐像素 ≥ C − 1；报告 opacity 平均值的增加量与毛羽那一遍每面耗时；
   - F：线圈间隙“中” + 毛羽 + 染色——报告每面纱芯覆盖率（opacity ≥ 0.5 的像素占比）与 C 的对比、总耗时。
   - 任何一次出图失败：停下回报，不改参数重试。
3. **自动检查**（加进现有两个脚本，validate 项数不变）：
   - `validate:fabric-bake-service`：`optionsFrom` 接受合法组合、拒绝非法值和重复参数；全关时 `job.json` 没有 `appearance`、结果没有 `appearance`，签名与不传 `appearance` 时相同；开启时三者都有，签名不同；改纱线颜色签名改变。
   - `validate:fabric-bake-format`：带合法 `appearance` 的出图结果能打开和另存（字段保留）；非法键或取值被拒；不带时与现在相同。现有 `bakeData()` 夹具不加 `appearance`（第 107 行逐个删除必填字段的断言保持原意）。
   - `validate_bake.py`（只本机跑，不进 npm validate）：展宽后环中心不变、布面方向半宽等于 `r·w`；毛羽带每环 4 个顶点、V 在 `±a` 处与纱管一致。
4. 全量 `npm run validate` 与 `npm run build` 通过；更新 ui-preview。

## 7. 停止条件

1. HEAD、附件哈希不符；工作区有未提交改动。
2. §6 第 1 条超出口径。
3. holdout + 透明的做法在 Cycles 里不能得到 §3 第 5 条要的结果（例如纱芯挡不住后面的毛羽、Combined 拿不到预乘 RGBA）：停下回报现象和你核对过的 Blender 文档或实验，不自行换别的做法。
4. 需要改 §5 范围以外的文件，或必须改现有检查的断言。
5. 以上之外的问题按最接近本文件意图的方式处理，在执行记录里逐条列为“偏离任务书”。

## 8. 停下点

一个 `feat(fabric-texture): FT-3-4 外观优化` 提交推送 `main`（含本文件、执行记录、归档、`NEXT_TASK.md` 末尾一行：“FT-3-4：面料纹理外观优化（纱线展宽、PBR 毛羽带、PBR 染色），见 FT3_4_APPEARANCE_TASK。”），然后更新 ui-preview，停下等架构师审查。

归档 `docs/archive/ft3-4-appearance-2026-12-13/`：`summary.json`（§6 第 1、2 条的签名、哈希、逐图比较统计、覆盖率、每次各阶段耗时）；C、D、E、F 两面预览各一张，缩到 800 × 600；F 的工艺正面 baseColor 与 opacity 中央裁切各一张（800 × 600）。原尺寸贴图放本机归档，不提交。

提交信息写：validate 项数与结果、build、§6 第 1 条结论与统计、D/E/F 的结论与数字、每次出图总耗时与毛羽那一遍耗时、偏离之处。

## 9. 执行记录（Codex 填写；架构师审查意见原文追加在此）

### 9.1 接手、输入与实现（2026-12-13）

- 本地与远端 `main` 均为 `54b6c5312f55fb00d4741a07401decce8f02a5a5`，已跟踪文件无改动。未跟踪的 `PBR/` 原样保留。附件移出工作区前后 SHA-256 均为 `f90488461f3e8af9afffd93ae02d9916710dd2b5d945bd284ea99e1868af4e05`，与用户提供值相同。本记录之前保留附件第 11–105 行。
- 本机归档根目录为 `C:/Users/liuchen/Documents/KnitScape/archives/ft3-4-appearance-2026-12-13/`。原件、启动器、各次服务响应和原尺寸图在该处，逐次判定在 `A/decision.json` 至 `F/decision.json`，每次写入后才启动下一次。仓库内[汇总与逐图比较](archive/ft3-4-appearance-2026-12-13/summary.json)记录了签名、哈希、耗时、覆盖率与判定。比较表的 `withinTolerance` 统一表示与对照图接近的程度，按各组要求检查的项目另见 `checks`。
- 使用 Node 20.17.0、Blender 5.0.0、同机 RTX 3060 Laptop GPU / OPTIX。服务使用环境变量 `KNITSCAPE_BLENDER` 指定的可执行文件。另查 PATH 的 blender.cmd 时其目标不存在，未用该入口出图。六次均按坯布工艺卡 3216 针、56″、264 g/yd、400 px/mm，输出 708 × 719，烘焙 256 样本、20 mm 斜视预览 1600 × 1200、128 样本。A–F 各一次成功，无回退、无中断、无重跑。部分运行与全量验证重叠，耗时仅记录本机观察值。
- A 与 B 使用 `public/current-SOP.knitscape` 的字节副本。C–F 共用 `scan/01/Projects/scan/scan.knitscape`。在独立 Chrome 158 会话通过纱线库导入两张仓库实拍图，N6/W(6040) 设置为 `#3d5a88`，未填物理重复长度。主纱两张图和保留的五张添纱图逐字节核对通过。重存自动规范旧兼容壳、未用纱线 ID 和空可织性设置，16 槽与机器输入、坯布换算及结构输入核对一致。主纱全扫描带 ρ = 1.943396，添纱无可用毛羽带且无显式颜色，反面保留添纱原贴图的棕红色。
- 线圈间隙只调整主纱绘制截面。三个开关均默认关闭，保存结果时仅保留开启项。项目列表和文件夹导出的签名调用省略外观时沿用存档设置，页面显式传空对象表示全部关闭。页面通过现有纱线库动作改色，颜色转换复用现有便携 CSS 解析器。依赖浏览器上下文的颜色（如 CSS 变量）不保证能在 Node 解析。未改机器执行、几何求解、直径、AO 距离、配方版本或旧断言。
- 外观倍率、色值、毛羽带范围、0.8 粗糙度与法线等均依据本任务 §1–4 作为无量纲绘制参数。ρ 来自贴图透明度分布，色值取纱线库 sRGB，展宽倍率来自分段选项，厚度倍率按平方根倒数算。仅用于渲染，均无实测物性置信度。坯布换算沿用 FT-3-3，物性缺项仍标为角色假设。

### 9.2 实测结果

| 组别 | 几何 s | 烘焙 s | 正面预览 s | 反面预览 s | 打包 s | 服务总计 s | 毛羽正 / 反 s（已计入烘焙） |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| A 基线 | 307.847 | 56.801 | 58.129 | 65.656 | 0.123 | 488.660 | 未渲染 |
| B 全关 | 375.789 | 69.014 | 69.887 | 69.508 | 0.157 | 584.519 | 未渲染 |
| C 扫描纱全关 | 327.171 | 59.694 | 63.751 | 102.966 | 0.179 | 553.946 | 未渲染 |
| D 染色 | 314.031 | 59.365 | 55.976 | 65.625 | 0.132 | 495.254 | 未渲染 |
| E 毛羽 | 298.057 | 66.364 | 62.290 | 72.057 | 0.136 | 499.071 | 6.224 / 6.530 |
| F 中档 + 毛羽 + 染色 | 295.302 | 65.675 | 56.955 | 65.665 | 0.114 | 483.825 | 6.039 / 6.759 |

1. A/B 的签名和 `job.json` 字节一致，`structure.json` 只删 `source.generatedAt` 行后字节一致。18 张贴图和 2 张预览通过。两面 yarnId、classId、opacity、ao 逐像素相同。其余 8 位图最大差 1 级，贴图单张差异占比最高 0.006090%，预览最高 0.010157%。16 位高度图最大差 1 级，正反面占比 0.722520% / 0.472840%。高度范围完全一致。
2. D 对 C 的两面贴图只有 baseColor 超出等价口径。主纱像素正面 495123、反面 302737 个，目标 sRGB8 为 (61, 90, 136)，均值分别为 (61.162, 89.962, 135.906) 和 (62.658, 89.005, 134.058)，最大通道偏差 1.942 ≤ 8。
3. E 对 C 两面 ID 与高度范围完全一致，高度图最大差 1 级，差异占比 0.722716% / 0.483644%。opacity 字节最小变化两面均为 0。按 0–1 计，均值正面增加 0.00398049，反面增加 0.00388396。CPU 独立遮挡小场景中，纱芯后方 Combined RGBA 全零，前方与无遮挡处均约 (0.400001, 0.200001, 0.100000, 0.5)，符合预乘预期。
4. F 对 C 按最终 opacity ≥ 0.5 统计，正面 98.503493% → 99.930655%，反面 98.503886% → 99.942835%，分别增加 1.427163 和 1.438949 个百分点。这一口径含毛羽。展宽会改变纱管可见范围和相关射线命中，C–F 的结构中心线、几何报告、几何元数据、纱线直径和单元尺寸均相同。

| 扫描纱预览 | 工艺正面 | 工艺反面 |
| --- | --- | --- |
| C 全关 | [正面](archive/ft3-4-appearance-2026-12-13/C-technicalFace.jpg) | [反面](archive/ft3-4-appearance-2026-12-13/C-technicalBack.jpg) |
| D 染色 | [正面](archive/ft3-4-appearance-2026-12-13/D-technicalFace.jpg) | [反面](archive/ft3-4-appearance-2026-12-13/D-technicalBack.jpg) |
| E 毛羽 | [正面](archive/ft3-4-appearance-2026-12-13/E-technicalFace.jpg) | [反面](archive/ft3-4-appearance-2026-12-13/E-technicalBack.jpg) |
| F 中档 + 毛羽 + 染色 | [正面](archive/ft3-4-appearance-2026-12-13/F-technicalFace.jpg) | [反面](archive/ft3-4-appearance-2026-12-13/F-technicalBack.jpg) |

F 工艺正面中央裁切见 [baseColor](archive/ft3-4-appearance-2026-12-13/F-technicalFace-baseColor-crop.png) 与 [opacity](archive/ft3-4-appearance-2026-12-13/F-technicalFace-opacity-crop.png)。

### 9.3 偏离任务书与辅助运行记录

1. §3.1 的 V 公式与当前 `sweep` 的符号相反。按同节“与 sweep 一致”和 §6.3 接缝断言，沿 transverse 正向取偏移 u，使用 `V = 1 − (cMid + cHalf × u/a)`。纱芯 UV 保持原样，逐环两侧匹配，反面同时镜像。扫描带可能不对称，超出原带的 V 按透明处理。
2. 服务把随机作业目录的绝对路径写入 `job.json`。A 使用 `54b6c53` 的独立工作树，已跟踪文件无改动，与 B 同放未跟踪的任务书以保留一致的 `-dirty` 来源标记。B 的一次性隔离启动器仅对本次服务分配目录的 16 字节随机调用复用 A 的任务号。A 已归档且临时目录为空时才启动 B。未改服务随机逻辑或事后改写 JSON，各次归档相互独立。
3. 原始贴图宽 708 px，小于 §8 要求的 800 px。F 两张图以原像素横向周期延拓，左右各取邻周期 46 列，纵向取第 59–658 行（从 0 起），无缩放。首次无损审查包共 9299156 字节，超限后仅将八张半尺寸预览改用 JPEG 质量 97，保留 PNG 裁切。第二次汇总时 PowerShell 自动省略 D 判定时间的小数末尾 0，深比较未通过，改由 Node 直接读取原判定生成最终汇总。六份判定、时间顺序、144 个源哈希和 10 张审查图哈希核对通过，最终共 3422848 字节。以上均未重算或重渲染。
4. 扫描纱只导入一次。首次只读核包摘要的 `hairBandMode` 误填为数组，修正统计工具后对原包再核一次。A 的首次只读统计漏传正则替换的输入，修正后重读 A 原件再判定。失败及补核记录均在本机归档。
5. Chrome 158 独立会话验收三次。第一次交互通过，截图中添纱颜色文字受 104 px 宽度限制，改至 140 px 后第二次复查可完整显示。第三次打开按 F 的 16 项真实资源组装并重读的 `F.knitscape`，确认中 / 开 / 开恢复，逐项改变与还原时签名在过期和有效之间正确切换。无效颜色拒绝，合法颜色同步回纱线库，改色使结果过期。等 16 槽收敛、页面数据就绪且 DOM 静止后读取。未额外请求出图。控制台有 Lit 开发提示和资源 404，无页面脚本错误。Blender 日志保留 use_nodes 弃用提示、HIP 探测和 OptiX 堆栈警告，基线也有同类提示。

### 9.4 自动检查与交付

- 本轮 `npm run validate` 从首项完整执行一次，59/59 通过，退出 0，耗时 3408.094 s。包括 `validate:fabric-bake-service` 23/23、`validate:fabric-bake-format` 16/16、几何、结构纹理与四语检查。未增减 npm 验证项。服务夹具按原脚本另存至 `C:/Users/liuchen/Documents/KnitScape/archives/ft3-blender-page-2026-12-05/FT-3-1c/validator/run-2026-12-13T12-51-07-791Z-14768/`。
- 本机 Blender `validate_bake.py` 一次 4/4 通过，包含原调用及三档主纱环中心、半宽、厚度、毛羽每环四顶点与接缝 UV。独立 holdout 实验一次通过。
- 本轮 `npm run build` 验收构建一次退出 0，转换 716 个模块，生成 15 个文件。Vite 保留 yarnLibrary.js 同时静态和动态导入的提示。测试、构建、原始输出与完整日志保留在 §9.1 归档。发布时从已推送的 main 再构建并按字节核对，发布结果另记于本机 `publication.json`。按 §8 停下等待架构师审查。

### 9.5 架构师审查（2026-12-13）：通过，结案

- 依据 `main @ 21dd437`、`ui-preview @ be41c16`。
- **架构师自己核对的**：
  - 27 个文件都在 §5 范围内；本文件 §1～§8 与附件第 11～105 行逐字节相同。
  - 读码：全关时 `optionsFrom` 不产生 `appearance`，签名只在有开启项时多 `input.appearance`，`job.json` 的 `appearance` 为 `undefined` 不写出，`structure.json` 与 `fabricTextureBake` 只在开启时加键；Blender 只在有纱带 `hairBand` 时才建两个集合和毛羽物体，否则纱芯仍挂在场景根集合上、代码路径与原来相同。毛羽集合在纱芯渲染和 `id_maps` 时排除，第二遍纱芯设 holdout、透明反弹 ≥ 16，结束后在 `finally` 里还原；合成公式、height 与 ID 不参与混合、法线混合后再归一化，都符合 §3。染色节点同时接到纱芯 Base Color 与 baseColor AOV；平均亮度过低时跳过并在元数据记 `tintSkipped`。展宽只作用于 `role === 'main'`，所有包围范围改用 `outer_radius`；预览脚本共用同一组函数。`validateFabricTextureBake` 只校验三个键及其取值，未知旧字段照旧。
  - 看图：C 与 F 两面预览、F 正面 baseColor 裁切。F 正面线圈间隙明显收小、整体为 `#3d5a88`，扫描纱的明暗纹理与边缘绒感保留；反面主纱已染色，添纱保持原贴图颜色（见下“记录”第 1 条）。
- **以执行方为准**（云端缺 npm 依赖与 Blender，未复跑）：validate 59/59、build 与发布构建逐字节核对、六次出图与逐图比较、holdout 小场景实验、`validate_bake.py` 4/4、Chrome 界面验收。
- **偏离接受**：§9.3 第 1～5 条全部接受。第 1 条是任务书写错：§3.1 的 V 公式符号与现有 `sweep` 相反，执行方按“与 sweep 一致”处理并加了逐环接缝断言，处理正确。
- **记录**：
  1. 页面颜色框在纱线没有显式颜色时显示默认色，但染色只用纱线库里显式设置的颜色，所以本次的 20D 添纱开了染色也不变色。用户 2026-12-13 13:55 决定：不按纱线设颜色，改为整块面料一个颜色，见 FT-3-4a。
  2. 仓库扫描纱毛羽稀疏（ρ ≈ 1.94），20 mm 斜视预览上看不太出来，主要体现在 opacity 平均 +0.4 个百分点和近看时的边缘绒感。毛羽多少取决于纱线贴图本身。
  3. B 的几何耗时比 A 多约 68 s，执行方说明与全量验证同时运行，不作为性能结论。毛羽那一遍每面约 6～7 s。
