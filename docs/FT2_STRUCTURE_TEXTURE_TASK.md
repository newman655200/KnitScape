
# FT-2 任务书：结构几何的多纱两面贴图与导出

- 起草：架构师（Claude），2026-12-02；依据仓库 `main @ 18f132e`，设计依据项目《FT 设计稿》§4 第 6 条、§5。原型：面朝向统计为架构师 numpy 粗烘焙（球体并集，只作参照）。
- 状态：**授权 FT-2**（一个 `feat` 提交），完成后停下等架构师看图审查。不改界面（FT-3），不更新 ui-preview。

## 0. 一句话目标

把 FT-1c 的结构几何（SOP 4 × 8 单元，每路主纱 + 添纱，两种纱径）送进 T6a 贴图链，得到工艺正面 / 反面两面可平铺 PBR 贴图（Base Color、Opacity、Normal、Height、AO、Roughness，按需 Metallic）与元数据，命令行导出。每根纱用自己的纱径、扫描材质与毛羽。**T1 路径（全成圈单纱）的输出逐字节不变。**

## 1. 输入

- 几何：`buildStructureGeometry`（`src/fabricGeometry/` 只读调用），默认主档 k_b = 2e-3、SOP 参考尺寸（工艺卡推导 22.6 纵行 / cm、44.5 路 / cm）；另支持宽松尺寸与全成圈 1 × 1 作检查。`stopCondition` 非空时报错，不出图。
- 纱线记录：用几何结果的 `yarns[]`（`id`、`yarnId`、`feed`、`role`、`diameterMm`、`points`、`periodicEndpoint`、`pointLabels`）与 `cell`（W、H、m、n、S = 0）。
- 材质：按 `yarnId` 从项目 `yarnLibrary[].pbr` 取 baseColor / normal / roughness / ambientOcclusion / metallic（`height` 不用，与 T1 相同），字段与 `loadTextureMaterial` 相同，`normalGreen` 默认 +Y。命令行从 `.knitscape` 包按 `assetRef` 读字节，用 `scripts/lib/fabric-texture-png.mjs` 的 `decodePng` 解码。没有扫描贴图的纱用纯色（T1 默认色 `#C08A5A`），元数据标出。
- 毛羽：主纱与 T1 相同的默认参数，纤维直径 0.021 mm（与 T1 默认相同，ASSUMPTION）；**添纱（裸氨纶）默认 `fuzzSource = "off"`**（ASSUMPTION：裸氨纶无毛羽）。每根纱的种子 = 基础种子 + 纱线下标。命令行可覆盖主纱毛羽参数。
- 分辨率默认 400 px / mm，与 T1 导出相同。

## 2. 中心线

新函数（建议 `src/fabricTexture/structureCenterlines.js`）`buildStructureCenterlines(geometry)`：每根纱一条与 T1 `buildCenterline` 同形的中心线——`nodes` 为松弛后全部点，`D = periodicEndpoint − points[0]`（应为 [W, 0, 0]），`radiusMm = diameterMm / 2`，同一向心 Catmull–Rom 插值，加密到相邻样点间距 ≤ r / 12，`tangents`、`arcLengths`、`nodeIndices`、`lengthMm`、`materialLengthMm`、`diagnostics`（多边形长度、样条与折线最大距离、`periodicLatticeOffset = [1, 0]`）；`legNodes` 标出 `pointLabels` 为 K 腿段（`legLeft` / `legRight`）的点。另带 `yarnIndex`、`yarnId`、`role`、`feed`、`diameterMm`。可以把 T1 的插值函数抽成共用函数，T1 输出不变。

## 3. 面朝向

fabricGeometry 的 **+z 为工艺正面**（线圈腿在上，添纱偏 −z）；T1 的 +z 为工艺反面。结构贴图不改坐标，只在烘焙时取相反的面符号：**technicalFace 从 +z 看、不变换；technicalBack 绕 y 轴转 180°（x、z 取反）**，两面图像都是 +y 朝上。几何结果记下所用符号，毛羽烘焙用同一符号。T1 的符号不变。

## 4. 多纱烘焙

- `bakeGeometry` 推广为接受多条中心线：同一精确胶囊并集算法，每根纱用自己的半径；按纱线下标从小到大，每根纱先端点球、后圆柱（与 T1 顺序相同）；z 相等时先写入者保留。新增逐像素 `yarnIndices`（Int16，空为 −1）；`transverse` 按该纱半径归一；`nodeIndices` 为该纱的节点下标；`legFraction` 用该纱的 `legNodes`。T1 调用（一条中心线）输出逐字节不变。
- AO：`computeAmbientOcclusion(geometry, 主纱直径)`（取全部纱线最大直径）。

## 5. 材质与合成

- 每根纱单独 `normalizeYarnMaterial(其纱线库材质, { diameterMm: 该纱直径, lengthMm: 该纱中心线长度, pxPerMm })`，使每根纱沿长度整数次重复、跨单元边界连续。
- `composeMaps` 接受材质数组，按 `yarnIndices` 取各像素的材质；任一材质有 metallic 时输出 metallic 图（其余纱取 0）。T1 调用（单材质）输出逐字节不变。

## 6. 毛羽

每根纱 `normalizeFuzzParameters` → `generateYarnFibers`（该纱中心线）→ `bakeYarnFuzz`（该纱中心线、并集几何、该纱材质、§3 的面符号）；逐像素合并全部纱的碎片：去掉 α ≤ 0 或不高于核心的，按 z 从高到低取前 8 个，与 T1 合成规则相同。诊断逐纱与合并后都报。

## 7. 输出与命令行

- 文件名与 T1 相同：`${prefix}_${face}_${map}.png`（height 16 位），`${prefix}_metadata.json`；可选 `${prefix}_${face}_review2x2.png`（`createReviewImage`，2 × 2）。
- 元数据：几何来源（FT-1c 参数 k_b、λ、k_x、步数与停止原因、尺寸来源与可信度标签），单元 W、H、m、n，实际 dx、dy，面朝向约定，逐纱（id、yarnId、纱线库名称、role、feed、直径、中心线长度、材质重复长度与次数、毛羽参数与纤维数），新的局限说明列表（模板几何 + 交叉跟踪松弛，不是力学平衡；尺寸取自输入、未实测；纱长只报告；主纱纱径由 tex 推断；氨纶取放松直径；毛羽与材料默认值是外观假设；高度图按本单元最高最低点归一）。T1 的 `FABRIC_TEXTURE_LIMITATIONS` 不改。
- 命令行：新脚本 `scripts/bake-structure-texture.mjs`，`package.json` 加 `bake:structure-texture`。参数：`--project`（默认 `public/current-SOP.knitscape`）、`--case reference|loose|all-k`（默认 reference）、`--kb 0.002|0.0002`（默认 0.002）、`--px-per-mm`（默认 400）、`--repeat`、`--prefix`、`--out`、`--review`，主纱毛羽参数同 T1 命令行。
- 审查产物：新目录 `docs/archive/ft2-structure-texture-2026-12-02/`：SOP 参考主档两面的 2 × 2 审查图与元数据，全成圈 1 × 1 两面的 2 × 2 审查图与元数据，`REPORT.md`；不超过 15 MB。全分辨率贴图只放外部归档。

## 8. 检查（新增 `validate:fabric-structure-texture`，validate 总数 55）

- (a) **T1 不变**：改代码前，在 `18f132e` 上用 `validate-fabric-texture` 的 T1 用例与默认 / 测试材质跑 `bakeFabricTexture`（两面全部 PNG）与 `bakeYarnStrip`，记下每个文件的 SHA-256（`generatedAt` 固定，元数据 JSON 也记）；把哈希表写进新验证脚本并断言相等。`validate:fabric-texture` 原样通过，该脚本不改。
- (b) 中心线：16 根纱（1 × 1 为 1 根）D = [W, 0, 0]（差 ≤ 1e-12 mm），样条过全部节点，加密间距 ≤ r / 12，报告样条与折线长度相对差。
- (c) **面朝向**（SOP 参考主档，400 px / mm，按覆盖像素计；“腿”= 该像素最高纱的最近节点为 K 腿段）：technicalFace 添纱占比 ≤ 0.02、腿占比 ≥ 0.60；technicalBack 添纱占比 ≥ 0.30、腿占比 ≤ 0.10。原型参照（球体并集，近似）：

| 工况 | 面 | 覆盖率 | 添纱 | 腿 | 头 | 沉降 | 集圈 |
|---|---|---:|---:|---:|---:|---:|---:|
| SOP 参考主档 | 正面 | 0.978 | 0.007 | 0.690 | 0.150 | 0.131 | 0.029 |
| SOP 参考主档 | 反面 | 0.978 | 0.398 | 0.033 | 0.292 | 0.398 | 0.278 |
| SOP 宽松主档 | 正面 | 0.710 | 0.000 | 0.467 | 0.197 | 0.192 | 0.144 |
| SOP 宽松主档 | 反面 | 0.710 | 0.359 | 0.128 | 0.298 | 0.337 | 0.237 |
| 1 × 1 主档 | 正面 | 0.933 | — | 0.540 | 0.202 | 0.258 | — |
| 1 × 1 主档 | 反面 | 0.933 | — | 0.012 | 0.469 | 0.519 | — |

  只有参考主档的四个阈值是验收条件；其余报告并与上表比较。
- (d) **平移不变（接缝）**：把全部中心线节点平移 (a·dx, b·dy)，a、b 取最接近宽、高一半的整数像素，重新烘焙与合成；几何 `coverage`、`yarnIndices` 与原结果按 (a, b) 循环移位后完全相同，`heights` 差 ≤ 1e-9 mm；合成后各 8 位贴图逐像素差 ≤ 1，16 位高度差 ≤ 1。两面、SOP 参考主档。
- (e) 确定性：同一输入跑两次，全部 PNG 与元数据（除 `generatedAt`）逐字节相同。
- (f) 尺寸：宽 = round(W · pxPerMm)、高 = round(H · pxPerMm)，元数据 dx、dy 与 |dx / dy − 1| 报告。
- (g) 材质周期：每根纱 repeatCount 为正整数，adjustedRepeatLengthMm × repeatCount 与该纱中心线长度相对差 ≤ 1e-12。
- (h) 毛羽：添纱纤维数 0、无碎片；主纱纤维数逐纱报告；合并后每像素碎片 ≤ 8。
- (i) 法线：导出法线 PNG 通过现有 `assertNormalPng`；可见半球诊断报告。
- (j) 输入错误：几何 `stopCondition` 非空、纱线库缺该 `yarnId`、像素尺寸为空时报错；无扫描贴图时用纯色并在元数据标出。
- (k) 计时：逐阶段耗时（中心线、两面烘焙、AO、材质、毛羽、合成、编码）报告，不设阈值。

## 9. 范围

**允许修改**：`src/fabricTexture/`（新增文件；`centerline.js`、`bakeGeometry.js`、`composeMaps.js`、`yarnFuzz.js`、`metadata.js` 可推广，T1 输出不变）、`scripts/bake-structure-texture.mjs`（新）、`scripts/validate-fabric-structure-texture.mjs`（新）、`scripts/lib/` 下新增的结构贴图与项目资源读取模块、`package.json`（只加 `bake:structure-texture` 与 `validate:fabric-structure-texture` 两行）、`docs/FT2_STRUCTURE_TEXTURE_TASK.md`、`docs/FT1C_STABLE_STEP_TASK.md`（只追加原文 A）、`docs/archive/ft2-structure-texture-2026-12-02/`、`docs/ARCHITECTURE.md`（fabricTexture 一节补结构贴图）、`docs/NEXT_TASK.md`（追加一行）。

**禁止**：`src/fabricGeometry/`、`src/fabricForm/`、`src/domain/`、`src/views/`、`src/components/`、`styles.css`；`fabricTextureWorker.js` 与 `fabricTextureJobs.js` 的消息格式（界面接线在 FT-3）；`scripts/validate-fabric-texture.mjs`；新依赖；`golden:fabric-form-solve`；ui-preview；已有审查目录。

## 10. 执行步骤

1. 核对 HEAD 与附件哈希（见附件指令）；记 T1 基准哈希（§8 (a)）。
2. 原文 A、原文 B 入库。
3. 按 §1～§8 实现与检查，生成 §7 审查产物；全量 `npm run validate`（55 项，含 golden-eval）与 `npm run build` 通过。
4. 一个 `feat(fabric-texture): FT-2 …` 提交推送 `main`，停下。提交信息写：validate / build 结果；(a)～(k) 每项结果；面朝向六行统计与原型差；平移检查的最大差；逐纱材质重复与毛羽纤维数；贴图尺寸与 dx、dy；计时；偏离任务书之处；发现的问题。

## 11. 停止条件

1. 附件哈希不一致，或 HEAD 不符。
2. T1 任一文件哈希改变。
3. 参考主档面朝向四个阈值任一不满足：停下，报告六行统计与两面的审查图。
4. 平移检查不通过：停下，报告第一处不同的像素、纱线与差值。
5. 必须改 §9 禁止的文件才能继续（包括需要改 fabricGeometry 的输出）。
6. 执行者自己的实现错误不必停下，修复后继续，并在提交信息里写明。

## 12. 执行记录（Codex 填写；架构师后续意见原文追加在此）

### Codex 执行记录（2026-12-02）

- 开工核对 main HEAD 为 `18f132e3f00fbf1e29a25c04eb449c6e6a48724f`，已跟踪文件无改动。原附件 SHA-256 为 `ea19535e86d613d27581faf269c969966e4cf36933623c3bdc5d457e0195ab4f`，与用户给定值一致，原件存入外部归档；原文 A、B 已原样入库。
- 修改代码前在该 HEAD 冻结两份 T1 用例、默认/测试材质、两面面料与直纱输出，固定 generatedAt，得到 74 张 PNG 与 8 份 metadata 的 82 项哈希。新验证器内嵌并逐项断言；最终 82/82 完全相同，原 T1 验证脚本未改。
- 完成多纱中心线、逐纱半径与材质、结构面朝向、逐纱毛羽合并、两面 PBR/元数据及命令行导出。相关输入错误、Metallic 补零、材质周期、法线和实际原始毛羽片段检查均通过。
- 本轮完整 `npm run validate` 55/55（golden-eval 7/7）与 `npm run build` 退出 0；§8(a)～(k) 全部通过。参考工况四项朝向阈值通过；平移的 coverage/yarnIndices 完全相同，几何高度最大差 3.235189894e-13 mm，所有 8 位图与 16 位高度图最大像素差 0；重复生成的全部 PNG 与 metadata 一致。
- 执行中发现并修复两处内存保留问题：验证器同时保留多轮完整烘焙结果，以及结构流程同时保留两面的原始毛羽片段。改为保留比较所需像素数组、逐面编码并在真实片段验收后释放片段，保留完整诊断。宽松 400 px/mm 专项通过；参考与全成圈修复前后的 PNG 与 metadata（除生成时间）对照一致。未改变验收阈值，详情和失败日志路径见报告。
- 审查目录包含参考主档与全成圈各两张 2×2 审查图、两份 metadata 和 [REPORT](archive/ft2-structure-texture-2026-12-02/REPORT.md)，总量不超过 15 MB；报告列出六行朝向统计及原型差、33 根纱的材质周期/纤维数、像素尺寸与逐阶段耗时。完整贴图、验证日志、基准和内存修复证据位于 `C:/Users/liuchen/Documents/KnitScape/archives/ft2-structure-texture-2026-12-02`。
- 修改范围遵守 §9，未发现任务书偏离。原文、代码及审查产物随一个 feat 提交交付，推送 main 后停下等架构师看图审查；未更新 ui-preview。


### 架构师审查（2026-12-02，FT-2 @ b0dd71c）

1. 核对：从 `18f132e` 只有一个 `feat` 提交，改动都在 §9 允许范围内（`src/fabricGeometry/`、贴图 Worker 与 Jobs、`validate-fabric-texture.mjs` 未改）；原文 A 逐字追加在 FT-1c §8 末尾，原文 B 逐字在本文件；ui-preview 与已有审查目录未动。
2. 云端复现：用命令行重烘 SOP 参考主档与全成圈 1 × 1，四张 2 × 2 审查图与仓库逐字节相同，元数据除生成器信息与生成时间外相同。§8 (a) 的 T1 哈希在云端无法复跑（T1 路径依赖 `ml-matrix`，沙盒不能安装），按回报采信。面朝向统计与原型差 ≤ 0.004；平移检查全部贴图差 0。
3. 结论：**通过**。看图：正面纵行 V 形、扫描捻纹、间隙少量添纱；反面成排圈弧、添纱弧在前、集圈鼓包。
4. 待办（不影响本次通过）：
   - 性能：SOP 参考几何约 122 s、贴图约 320 s（毛羽每面 109～121 s、AO 每面约 30 s），宽松尺寸约 667 s、峰值内存 4.2 GiB，浏览器承受不了；FT-3 之前单独提速（FT-2b）。
   - 外观：主纱 N6/W 为锦纶长丝，T1 默认毛羽按短纤纱设，反面出现长直纤维；**用户 2026-12-02 决定主纱毛羽默认关闭**（命令行仍可打开），在 FT-2b 落实。SOP 项目两种纱的扫描为测试资源，颜色不代表实物。
5. 几何问题（FT-1d 修）：FT-1c 的松弛结果按“段与段最近距离”量有穿模，采样点检查没发现。SOP 参考主档段间最小中心距只有两纱半径和的 0.517（采样点 ρ_min 为 0.931），低于 0.9 的段对 160 对：添纱自身 28（最低 0.517）、主纱与本路添纱 60（0.730）、主纱与他路添纱 36（0.779）、主纱与他路主纱 24（0.853）、主纱自身 12（0.874）。没有穿到另一侧（全程翻转 0，本路主纱与添纱的 XY 交叉添纱都在下面）。原因：接触与 ρ_min 只作用于采样点；跟踪交叉不含同一路主纱与添纱。

