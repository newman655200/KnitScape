
# BL-0 任务书：结构几何导出 + Blender 烘焙两面贴图（试验）

- 起草：架构师（Claude），2026-12-03；2026-12-04 FT-2b 审查通过后定稿，依据仓库 `main @ 3727051`。
- 状态：**授权 BL-0**（一个 `feat` 提交），完成后停下等架构师看图审查。不改 `src/`、不改界面、不更新 ui-preview、不加进 `npm run validate`。
- 用户决定（2026-12-03 13:35～13:37）：贴图改在 Blender 里烘焙。用途是效果图和 CLO 一类三维服装软件；内部使用，出图的电脑上装 Blender 可以接受，不要求在网页里一键出图。
- 分工：几何（三维中心线、穿套、防穿模）留在 KnitScape；纱管、扫描贴图、AO、法线、高度、透明度交给 Blender。本步只做试验，与 FT-2 的 JS 结构贴图并排比较，结果决定 FT-3 怎么做。
- 顺序：FT-2b → **BL-0** → C2 → FT-3（FT-3 等 BL-0 结论后重新起草）。

## 0. 一句话目标

新增两个工具：① Node 导出脚本，把 SOP 参考尺寸主档（k_b 2e-3）的结构几何与每纱材质参数导出成一个文件夹；② Blender 无界面脚本，读这个文件夹，生成可平铺的工艺正面 / 反面贴图（Base Color、Normal、Height、Roughness、AO、Opacity）和元数据。再与 `bake:structure-texture`（`--fuzz off`）的结果并排比较。

## 1. 前置检查（先做，不满足就停）

1. `blender --version`（或用户告知的安装路径）。需要 Blender ≥ 4.2 LTS。没装或版本低：**停下**，回报，不自行安装。
2. 记录机器、CPU / GPU、Blender 版本、渲染设备（CPU 或 GPU）。

## 2. 导出脚本 `scripts/export-structure-centerlines.mjs`

命令 `npm run export:structure-centerlines -- --out <目录> [--project file.knitscape] [--case reference|loose|all-k] [--kb 0.002]`，输入解析与 `bake-structure-texture.mjs` 相同（`loadStructureTextureInput` + `buildStructureGeometry`），不复制、不改写几何代码。

输出目录：

- `structure.json`（UTF-8，单位 mm）：
  - `format: "knitscape-structure-centerlines"`, `version: 1`；`source`：仓库提交、case、k_b、项目文件、生成时间、生成器版本。
  - `cell: { W, H, m, n }`（S 必须为 0，否则报错）；`conventions`：`+z = 工艺正面`；工艺反面 = (x, y, z) → (−x, y, −z) 后从 +z 看（与 FT-2 元数据相同）；图像第 0 行是最大 y。
  - `yarns[]`：`id, yarnId, role, feed, diameterMm`；`samples`：`buildStructureCenterlines` 的 `points`、`tangents`、`arcLengths`（**直接导出 JS 采样结果**，Blender 不再自己插值，保证与 JS 是同一条曲线）；`sampleClasses`：每个采样点在 FT-2 面统计里的类别（添纱 / 线圈腿 / 集圈 / 其他），按 FT-2 面统计所用的同一套点标签与规则得出，不另定规则；`periodicDisplacement`（= [W, 0, 0]）；`lengthMm`。
  - `materials{ yarnId: … }`：取 FT-2 `bakeStructureTexture` 所用的**同一个函数**算出的材质参数：`adjustedRepeatLengthMm`（沿纱一个扫描图周期的长度，整数次重复）、`repeatCount`、核心带 `coreBand: [cMin, cMax]`、`normalGreen`、`roughnessSource`、无图时的纯色 `color`；以及扫描图文件名（见下）。
  - `geometryReport`：ρ_seg、ρ_own、最大应变、翻转 / 未解释事件数（原样从几何报告抄）。
- 扫描贴图：从项目包里取出该纱用到的贴图，原样存成 PNG（`<yarnId>_baseColor.png` 等），不重采样。
- `structure.json` 的 SHA-256 写进回报。

## 3. Blender 脚本 `tools/blender/bake_knit_texture.py`

命令 `blender -b --factory-startup -P tools/blender/bake_knit_texture.py -- --in <导出目录> --out <目录> [--px-per-mm 400] [--samples 256] [--device CPU|GPU]`。只用 Blender 自带模块，不装插件。

开发时可以用用户本地已开的 Blender MCP 交互调试（用户 2026-12-03 13:50～13:52：本地已开 Blender MCP，BL-0 全部由 Codex 做）。但提交的结果必须由上面这条无界面命令从导出目录重新生成，不依赖 MCP 会话里的手工改动；回报写明最终结果是用这条命令重跑得到的。

**3.1 纱管**

- 每根纱用导出的采样点建折线曲线，圆形截面、半径 = diameterMm / 2（倒角；或直接扫成网格，周向 ≥ 16 段）。端头不得落在取景窗口内：沿 x 把相邻周期首尾相接（D = [W,0,0]），至少接 −2～+2 共 5 个周期成一条连续曲线；沿 y 复制 j·H 的副本，复制范围要盖住“窗口外扩 2 × 最大纱径”后与之相交的全部纱段，回报复制数。
- UV：沿纱 v = arcLength / adjustedRepeatLengthMm（与 JS 相同方向）；周向 u 对应扫描图横跨纱线的方向，按 `coreBand` 把 [cMin, cMax] 映射到纱管一周的可见半周（取法写进回报和元数据；这是与 JS 投影差异最大的地方，先求与 JS 观感接近）。
- 材质（Principled BSDF）：Base Color、Roughness、Normal 来自扫描图（normalGreen 按导出值处理）；无图时用 `color`。毛羽本步不做（用户已定主纱毛羽默认关，氨纶本来无毛羽）。

**3.2 出图（正交相机渲染各通道，不用“选中到活动”烘焙）**

- 正交相机正对 +z（正面）或按 §2 约定翻转后的 +z（反面），取景恰好是一个单元 W × H，像素 = round(W·px/mm) × round(H·px/mm)，像素宽高比误差回报。窗口内外都有纱，所以边缘天然无缝。
- 输出（每面一套，文件名 `<face>_<map>.png`，face = `technicalFace` / `technicalBack`）：
  - `baseColor`：漫反射颜色通道（sRGB 8 位）；
  - `normal`：切线空间法线，OpenGL（+Y 上）8 位；另出一张 DirectX（G 取反）；
  - `height`：16 位灰度，0 = 本面最低纱面、65535 = 最高纱面，空隙 = 0；元数据写毫米范围；
  - `roughness`：材质粗糙度（AOV）；
  - `ao`：环境光遮蔽通道，距离 = 2 × 最大纱径（与 FT-2 相同）；
  - `opacity`：覆盖率（纱 = 1，空隙 = 0，抗锯齿边缘为中间值）；
  - `yarnId`、`classId`：每像素纱号与类别（按 `sampleClasses`，未抗锯齿，只用于检查）。
- 渲染：Cycles，固定随机种子，`--samples` 默认 256，关闭降噪；色彩管理 View Transform = Standard、Look = None（不加 Filmic / AgX）。
- `metadata.json`：物理尺寸 W × H mm、px/mm、各图编码与约定、Blender 版本、设备、采样数、每纱 UV 取法、y 复制数、耗时（建场景 / 每面每通道渲染）与峰值内存、`structure.json` 的 SHA-256。

## 4. 检查与比较（写进回报和 `docs/archive/bl0-blender-bake-2026-12-03/`）

1. **面统计**：用 `yarnId`、`classId` 图按 FT-2 的口径统计（覆盖率；正面添纱比例与线圈腿比例；反面添纱、腿、集圈比例），与 FT-2 阈值对照（正面添纱 ≤ 0.02、腿 ≥ 0.60；反面添纱 ≥ 0.30、腿 ≤ 0.10），并与 JS 同一 case 的数值并列。
2. **平铺**：相机窗口平移半个单元（取整像素）重渲染，循环移位后与原图比较；`yarnId`、`height` 报不同像素比例与最大差，`baseColor` 报平均差。另出 3 × 3 平铺图，看接缝。
3. **与 JS 对照**：同一导出几何，`bake:structure-texture --case reference --kb 0.002 --fuzz off --px-per-mm 400 --review` 的两面 2 × 2 审查图，与 Blender 的 2 × 2 平铺图并排拼成一张对照图（每面一张）。高度图的毫米范围并列。
4. **耗时**：导出、Blender 每面每通道的耗时，峰值内存；400 与 200 px/mm 各一次。
5. **CLO（给用户看）**：在仓库 `docs/archive/bl0-blender-bake-2026-12-03/clo/` 放一份可直接导入 CLO 的贴图组（正面 Base Color、Normal（OpenGL）、Displacement = height、Roughness、Opacity；反面同样一组）和一页说明：物理尺寸 W × H mm、每张图该填到 CLO 面料属性的哪一项。不要求 Codex 操作 CLO。

## 5. 允许与禁止

- 允许新增：`scripts/export-structure-centerlines.mjs`、`tools/blender/` 下的脚本、`package.json` 一条 `export:structure-centerlines`、`docs/BL0_BLENDER_BAKE_TASK.md`（本文件原样）、`docs/archive/bl0-blender-bake-2026-12-03/`（对照图、面统计、元数据、CLO 贴图组；单个 PNG 尽量 ≤ 2 MB，总量 ≤ 30 MB）、`docs/NEXT_TASK.md` 一行。
- 禁止：改 `src/`、改现有检查与 `validate` 列表、改 `bake-structure-texture.mjs` 的输出、提交 Blender 安装文件或 `.blend` 大文件（若要留 `.blend` 场景，放本地归档，不进仓库）。

## 6. 执行步骤

1. 按随附指令核对 HEAD 与附件（见附件开头）。
2. §1 前置检查。
3. 实现 §2、§3；跑 §4；一个 `feat` 提交推送，然后**停下**。

## 7. 停止条件

1. Blender 没装、版本 < 4.2、无界面模式跑不起来：停下回报。
2. 导出几何报告出现 stopCondition 或 ρ_seg < 0.90：停下回报（说明几何与 FT-1d 结果不一致）。
3. 平铺检查 `yarnId` 不同像素 > 1%：不停，写进回报并附差异图。
4. 实现中发现本文件与代码不符或写得不清：按最接近本文件意图的方式做，回报里逐条列出“偏离任务书”。

## 8. 回报（写进提交信息）

状态；基线提交；Blender 版本与设备；`structure.json` SHA-256；y 复制数；UV 周向取法；面统计表（Blender / JS / 阈值）；平铺检查结果；耗时与内存表（400 / 200 px/mm）；生成文件清单；偏离任务书；发现的问题。

## 9. 执行记录（Codex 填写；架构师审查意见原文追加在此）

### 2026-12-04 BL-0 执行

- 基线 main @ 3727051db10122432a1f4953a91a82476f9be816；附件113行及SHA-256核对通过，A/B原文保真转录。完整记录见 [BL-0 REPORT](archive/bl0-blender-bake-2026-12-03/REPORT.md)。
- Blender 5.0.0，实际路径 D:/blender/blender-5.0.0-windows-x64/blender.exe；GPU OPTIX / RTX 3060 Laptop GPU。原PATH shim失效已记录，未安装或改配置。正式结果均由无界面 factory-startup 命令生成。
- structure.json SHA-256：1c66d9da3e3ec8a2267e43bfaf4bbe202636492bcfca779441da8645abb2a2d3；rhoSeg=0.9546654386857909，stopCondition=null。
- 400/200 px/mm 完整两面9通道，标准窗口30个y副本；400半单元移位两面 yarnId 不同像素均为0。四项FT-2面统计阈值均通过；高度原始差异与AA覆盖率分组详见回报，未宣称高度逐字节一致。
- 本轮 Node 契约11/11、Blender轻量契约3/3、真实Cycles方向/编码夹具、42张PNG及8份原扫描哈希核对通过；npm run validate:fabric-geometry通过（500.02s）、npm run build通过（6.52s）。未将历史55/55当成本轮验证。
- 独立审查修复200 px/mm像素比例夹取问题，400相机角点新旧完全相同；实现口径偏离、共享AOV计时、可见面高度范围和原法线处理详列REPORT。
- 已提供两面2×2对照、3×3平铺、差异图、CLO两面十图与一页说明。没有操作CLO；目视审查不代替架构师决定。
- 完整本地证据：C:/Users/liuchen/Documents/KnitScape/archives/bl0-blender-bake-2026-12-03。保留原始审查段尾空行，diff --check仅该原文EOF告警；未更改src、现有验证或ui-preview。一个feat推送origin main后停下等架构师看图审查。


### 架构师审查（2026-12-04，BL-0 @ 5770450）

1. 核对：从 `3727051` 只有一个 `feat` 提交，改动都在 §5 允许范围内（`src/`、现有检查、`bake-structure-texture.mjs` 的输出未动；`package.json` 只加 `export:structure-centerlines` 一条）；原文 A 逐字追加在 FT-2b 执行记录末尾，原文 B 逐字在本文件（开头多一个空行，无妨）；仓库归档 21.84 MB、最大 PNG 1.50 MB；ui-preview 未动。
2. 云端复跑导出：用 `metadata400.json` 里的 `source` 字段重建，`structure.json` 的 SHA-256 为 `1c66d9da…b2a2d3`，与回报逐字节相同（16 根纱、49,856 个采样点）。云端没有 Blender，渲染结果按回报与仓库里的图片审查。
3. 看图：两面 2 × 2 对照与 JS 的结构位置一致；正面 V 形纵行与集圈小孔，反面圈弧、橙色添纱弧与集圈鼓包；Blender 明暗更自然、AO 较轻。面统计四项通过，与 JS 相差 ≤ 0.23 个百分点。半单元平移后 `yarnId` 不同像素为 0，3 × 3 平铺看不到接缝。高度范围正面 −0.512～0.326 mm、反面 −0.239～1.006 mm，与 JS 相差 ≤ 0.007 mm。
4. 接受的偏离：材质参数逐曲线保存（同一纱线在不同路长度不同，整数重复次数不同）；面分类按 FT-2 私有函数逐条转录；材质通道共用一次 Cycles 渲染，`yarnId` / `classId` 用像素中心射线；高度范围取本面可见面的极值。
5. 结论：**通过**。Blender 路线可行：几何与 JS 同源、贴图可平铺、CLO 需要的通道齐全；预热后每面渲染约 10 s（400 px/mm），主要耗时仍在几何（约 2～4 min）。
6. 已知问题（暂不处理，等用户在 CLO 里看过效果再定）：
   - 扫描法线没有像 JS 那样剥离横截面平均轮廓，而纱管几何本身已有圆形明暗，可能出现“双重圆”；
   - 高度在空隙边缘（覆盖率很低的抗锯齿像素）由 AOV ÷ 覆盖率得到，平移后最大差 0.76 mm（全覆盖像素最大差 0.024 mm），CLO 位移可能在孔边出现个别尖点；
   - Blender 进程峰值 6.7 GiB（16 条曲线、y 副本共 30 个，合计约 895 万顶点，添纱单网格 45 万顶点），换更大的组织前要先减面；
   - 反面位移幅度 1.24 mm 主要由集圈鼓包决定，CLO 里的 Amount 要按观感调，说明里已写明它不是实测厚度；
   - 只在 Blender 5.0.0 上跑过。
7. 下一步：用户在 CLO 里试这组贴图；JS 结构贴图链、面料纹理页的去留和 FT-3 的形式等用户反馈后再定。C2 与此无关，先做。

