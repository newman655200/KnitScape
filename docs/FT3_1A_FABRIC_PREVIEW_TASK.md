
# FT-3-1a 任务书：Blender 面料预览样图

- 起草：架构师（Claude），2026-12-05；依据 `main @ dd915eb`。
- 背景：FT-3 拆成 FT-3-1a（本步：面料预览渲染脚本与 8 张样图，只用命令行）→ FT-3-1b（项目格式与纱线库物性）→ FT-3-1c（本机服务与等价对照）→ FT-3-2（页面）。裁定依据见 `docs/FT3_0_INVENTORY_TASK.md` §8.4。
- 用户决定：2026-12-05 12:20 Blender 另出渲染图，名称“面料预览”，放进网页项目；12:22 正面、反面都要；12:24 画面不确定，先出样图再挑。
- 授权：一个 `feat` 提交：新增 `tools/blender/render_fabric_preview.py`、本文件（含 §8 执行记录）、`docs/archive/ft3-1a-fabric-preview-2026-12-05/`、`docs/NEXT_TASK.md` 末尾一行。不改 `src/`、`scripts/`、`package.json`、`tools/blender/` 里已有的文件；不加进 `npm run validate`；不更新 ui-preview。执行约定见 `AGENTS.md` §9。

## 1. 输入

1. 用户转交本附件时如果给出一个项目文件路径（SOP 组织，纱线库里导入了用户自己的锦纶 / 氨纶 PBR 贴图并分配到各路），就用它；没有给，就用 `public/current-SOP.knitscape`。只用一个项目，报告写明用的是哪个文件及其 SHA-256。不修改该文件。
2. 用现有命令导出结构：`npm run export:structure-centerlines -- --case reference --kb 0.002 --project <该文件> --out <仓库外目录>`，导出一次，8 张样图都用这一份。记录 `structure.json` 的 SHA-256。

## 2. 新脚本 `tools/blender/render_fabric_preview.py`

1. **运行方式**：`blender -b --factory-startup --python-exit-code 1 -P tools/blender/render_fabric_preview.py -- --in <导出目录> --out <目录> --view oblique|top --size-mm 10|20 --face technicalFace|technicalBack [--width 1600 --height 1200 --samples 128 --device GPU]`，一次出一张图。
2. **复用**：纱管、UV、材质、设备选择复用 `bake_knit_texture.py` 的函数（导入使用，不复制、不修改该文件），保证纱管几何和贴图用法与出贴图时相同。
3. **布块**：按单元周期把纱线铺成布块，布块中心在原点。要求：
   - 画面里看不到布块边缘和纱头（斜视时远处一侧也要盖住）；报告写明实际铺开的范围（x、y 方向各多少个周期）。
   - 进程峰值内存 ≤ 8 GiB（本机 16 GB；BL-0 一个取景窗口已约 6.7 GiB）。做法自定，例如每根纱只建一个周期的网格、x 和 y 方向都用共享网格的实例。为省内存可以减少沿纱采样或截面分段，但纱管中心线偏离导出采样连线的最大距离要 ≤ 该图像素尺寸的 1/4，并在报告写明实际数值。
4. **两面**：`technicalFace` 从 +z 拍；`technicalBack` 按 `structure.json` 的约定把布块变换为 (x, y, z) → (−x, y, −z) 后用同一相机拍。两面的相机、灯光、尺寸、采样完全相同。
5. **视角**：
   - `oblique`：透视相机，视线偏离布面法线 30°（与布面成 60°），对准布块中心；画面水平方向在中心处覆盖 `--size-mm` 毫米。
   - `top`：正交相机正对布面，画面宽度 = `--size-mm` 毫米。
   - 不加景深。
6. **灯光与背景**：一盏大面积柔光（主光，从上方偏一侧照下），一盏低角度侧光（较弱，用来显出凹凸和集圈孔）；布块下方放一块浅灰底板，从集圈孔里能看到它；主光与侧光的方向、强度、尺寸写进元数据。色彩管理用 Standard、Look 为 None（与出贴图相同，保证颜色不被调色），曝光调到白色纱不大面积过曝，报告写明 RGB 任一通道为 255 的像素占比。
7. **渲染**：Cycles，默认 128 采样，允许降噪，光线反弹用 Blender 默认值。输出 `preview_<view>_<size>mm_<face>.png`（8 位 sRGB RGB）和同名 `.json` 元数据：上述全部参数、实际铺开范围、内存峰值（同 BL-0 口径）、建场景与渲染耗时、Blender 版本、设备、`structure.json` 的 SHA-256。
8. **不要求**两次运行逐字节相同，也不参与 FT-3-1c 的等价对照。

## 3. 8 张样图

1. `--view oblique|top` × `--size-mm 10|20` × `--face technicalFace|technicalBack`，共 8 张，每张一个全新 Blender 进程，依次运行，不同时运行。其余参数用默认值（1600 × 1200、128 采样、GPU）。
2. 每张记录墙钟用时、建场景用时、渲染用时、峰值内存、退出码。单张超过 20 分钟算超时。
3. 看图检查并写进报告（每张一句即可）：画面里有没有布块边缘或纱头；集圈孔是否看得到底板；正反两面的组织特征是否可辨（正面 V 形纵行与集圈孔；反面圈弧、添纱弧、集圈鼓包）；有没有明显的接缝、破面、穿模。看不出的写“看不出”，不推测原因。
4. 读码并照实写：氨纶在出贴图的材质里是否有半透明（`bake_knit_texture.py` 的材质只用贴图 alpha 混合颜色）；本步不改。

## 4. 交付物

1. 仓库 `docs/archive/ft3-1a-fabric-preview-2026-12-05/`：
   - 8 张样图缩到 800 × 600 的 PNG 或 JPEG（每张 ≤ 1 MB）；
   - 一张总览拼图：2 行（正面、反面）× 4 列（斜视 10、斜视 20、俯视 10、俯视 20），每格下方标视角、大小、面，≤ 3 MB；
   - 8 份元数据 JSON；`REPORT.md`：输入项目与哈希、各张耗时与内存表、§3.3 与 §3.4 的检查结果、失败与重试记录。
   - 合计 ≤ 12 MB。
2. 全分辨率原图、导出目录、日志放仓库外归档 `C:\Users\liuchen\Documents\KnitScape\archives\ft3-blender-page-2026-12-05\FT-3-1a\`。
3. `docs/NEXT_TASK.md` 末尾一行：“FT-3-1a：Blender 面料预览样图（8 张），见 FT3_1A_FABRIC_PREVIEW_TASK，等用户挑画面。”

## 5. 检查

1. 已有的 BL-0 契约检查照常通过：`tools/blender/` 下的 `test_export_structure_centerlines.mjs`、`compare_knit_texture.test.mjs`、`validate_bake.py`，按 BL-0 时的运行方式（`.mjs` 用 Node，`.py` 用无界面 Blender）各运行一次，报告写明实际命令，证明没有影响出贴图脚本。
2. 新脚本参数错误（未知 `--view`、`--size-mm` 不为正数、`--in` 缺 `structure.json`）时以非零退出码结束并给出说明；各试一次，写进报告。
3. 不运行全量 `npm run validate` 与 `build`（本步不改 `src/` 与 `scripts/`）。

## 6. 停止条件

1. HEAD 或附件哈希不符：停下回报。
2. Blender 无法以无界面模式运行：停下回报。
3. 某张样图崩溃或超时：同参数重试一次，两次都记录；仍不行就记为失败，继续下一张。峰值内存超过 8 GiB：不重试，图照常保存，记为“内存超限”，继续下一张。失败与内存超限合计 4 张：停下，把已有结果按 §4 交付并回报。
4. 实现中发现本文件与代码不符或写得不清：按最接近本文件意图的方式做，在 §8 逐条列出“偏离任务书”。

## 7. 停下点

一个 `feat` 提交推送 `main`。提交信息写：输入项目与哈希；8 张各自的用时、峰值内存、成功或失败；§3.3 的检查摘要；氨纶半透明的读码结论；偏离任务书之处。然后停下，等用户挑画面、架构师审查；不更新 ui-preview，不开始 FT-3-1b。

## 8. 执行记录（Codex 填写；架构师审查意见原文追加在此）


### 8.1 执行记录（2026-12-05）

开工 main @ dd915eb5f15531310c361fd05819c6ea5a1bb7f5；tracked 干净。附件73行、SHA-256 2addf57a856b1c78630201bd3b331aed5272bb86ce2aebb45eb2480f7c9246f3，已按要求移出仓库归档。上方原文逐字转录，独立审核通过。

按用户额外指令通过本 HEAD 开发服务器导入斜纹布，替换两组五张PNG，物理重复长度各2mm，UI另存输入为 `C:/Users/liuchen/Documents/KnitScape/archives/ft3-blender-page-2026-12-05/FT-3-1a/SOP_N6_Spandex.knitscape`；SHA-256 `08daafeb64497d2ef4c263e50bc96ea9175f05a3aa998e422e63a2e2bc4977d8`。10张PNG哈希和独立包核验见 [REPORT](archive/ft3-1a-fabric-preview-2026-12-05/REPORT.md)。原项目只读；所有非时间字段与源项目一致，PBR素材未改、未移动、未提交。

有效结构导出一次成功，structure.json SHA-256 `ce70a8cb446f4a9c575292fe1f54d4fd938a2528d3bb63fea17889354cec7237`；8图均使用这一份。脚本直接复用baker底层函数；保留全部49,856中心线点，偏差0mm，16段截面，共797,696唯一顶点；x/y共享实例，实际铺布范围逐图记录在JSON。

8图全部成功；9次样图进程串行，其中首张建场景报错后同参数重试一次成功；无超时、无内存超限。墙钟与峰值如下：

| 样图 | 墙钟s | 峰值GiB | 结果 |
| --- | ---: | ---: | --- |
| preview_oblique_10mm_technicalFace | 20.642 | 2.7372 | 成功，退出0 |
| preview_oblique_20mm_technicalFace | 21.100 | 2.9299 | 成功，退出0 |
| preview_top_10mm_technicalFace | 20.086 | 2.6732 | 成功，退出0 |
| preview_top_20mm_technicalFace | 37.357 | 2.8088 | 成功，退出0 |
| preview_oblique_10mm_technicalBack | 25.085 | 2.7449 | 成功，退出0 |
| preview_oblique_20mm_technicalBack | 24.621 | 2.9305 | 成功，退出0 |
| preview_top_10mm_technicalBack | 23.089 | 2.6672 | 成功，退出0 |
| preview_top_20mm_technicalBack | 24.136 | 2.8113 | 成功，退出0 |

逐张打开原图检查：无可见布边/纱头，正面V纵行与集圈孔可辨，反面圈弧/添纱弧/集圈鼓包可辨；未见明显接缝、破面、穿模。孔内暗，看不出浅灰底板，未确认该视觉要求通过。255像素占比8图均0%。氨纶半透明读码结论：没有；alpha只混合Base Color，不连接透明度/透射，本步未改。

本轮已有契约检查4/4、7/7、Blender3/3通过；三项非法参数各一次均退出2并说明。未跑全量validate/build（§5.3）。原图、结构、启动器、全部日志（含无效/中断）保存在用户指定FT-3-1a归档；仓库交付8张800×600缩略图、总览与8份元数据，约3.04MB。

### 8.2 偏离任务书与全部异常

1. 输入准备第一次自动化填值没有触发change，虽然界面显示2，实际导出缺少physicalRepeatLengthMm；该包判为无效并留档。原生按键2+Tab提交后第二次UI导出通过完整核验；未修改内部状态或使用SOP原版绕过步骤。
2. 编排错误在第一次输入核验失败后提前启动了结构导出，已Ctrl+C中断（退出1），未完成结果且不用于样图。中断与有效导出分别计数、日志均保留；这是对先判定后启动约定的偏离。
3. 首张样图attempt1退出1：NumPy标量和mathutils.Vector混用。显式转Python float修复后，严格同参数仅重试一次；失败1.009413s、外部峰值247443456bytes，未完成建场景/未进入渲染，不伪填耗时。
4. 底板已建于两面厚度包络下方，但目视看不出孔中的底板，按§3.3如实报告，不宣布此项视觉验收通过。
5. 同名默认导出下载后按字节复制到用户指定另存路径；下载事件工具曾超时但实际文件成功落盘，第二次有效导出通过包校验。5173占用后使用5181。既有compare契约临时目录仍为BL-0仓库外归档、validate_bake使用系统临时目录，未改已有测试文件。

一个feat提交并推送main后按§7停止，等待用户挑画面与架构师审查；不更新ui-preview、不开始FT-3-1b。
