# BL-0 执行回报（2026-12-04）

状态：实现与任务书指定实验完成，提交后停止，等待架构师看图审查；不推进 C2 / FT-3，不更新 ui-preview。

## 输入、前置与边界

- 基线 main：3727051db10122432a1f4953a91a82476f9be816；接手时 tracked 工作区干净，4 份原有未跟踪附件保留。附件 113 行，SHA-256 ea8bbcd45fc46847b3393dc6dd9b0db21adfe19eb73b1e639f08927bab15b710；原件归档在本地证据目录。A 段原样追加 FT2B，B 段原样转录为 BL0 任务书，偏移与字节 SHA 见 document-transcription.json。
- Blender 5.0.0（a37564c4df7a），实测无界面模式可运行。原 PATH shim 指向不存在的 D:/blender/blender.exe；只读找到 D:/blender/blender-5.0.0-windows-x64/blender.exe 后继续，没有安装软件或修改 shim。用户已回复“现在打开了”；正式产物均来自 factory-startup CLI，不依赖 UI 会话。
- 机器 HP OMEN 16-k0xxx，Windows 11 Home 10.0.26200，Intel Core i5-12500H，物理 RAM 16,829,026,304 bytes；GPU NVIDIA GeForce RTX 3060 Laptop GPU，正式设备 GPU / OPTIX。独立显存不计入进程 RSS。
- structure.json SHA-256：**1c66d9da3e3ec8a2267e43bfaf4bbe202636492bcfca779441da8645abb2a2d3**。16 条曲线，49,856 个直接导出的采样点；无 Blender 二次插值。几何 rhoSeg=0.9546654386857909、rhoOwn=0.9622414378054671、最大段应变=0.0641773874428365、stopCondition=null；报告原样保存在本地 structure.json。
- 单元 W=1.7699115044247786 mm，H=1.797752808988764 mm；S=0，m=4，n=8。尺寸和纱径保留既有推导来源，不是新实测物性；完整 Value / Unit / Source / principle / confidence / applicableState 位于导出 geometryMetadata。

## 面统计

覆盖率分母是所有像素；添纱 role 和几何类别分别以 yarnId 非零像素为分母，允许重叠。两边均采用 FT-2 分类规则。Blender ID 使用实际网格中心射线；JS 使用既有投影器。

| 指标 | Blender | 本轮 JS fuzz off | FT-2 阈值 / Blender 结果 |
| --- | ---: | ---: | --- |
| 正面 覆盖率 | 98.7320% | 98.7337% | 仅报告 |
| 正面 添纱 | 0.7640% | 0.7630% | <= 2.0000%；PASS |
| 正面 腿 | 68.3347% | 68.5632% | >= 60.0000%；PASS |
| 正面 集圈 | 2.2521% | 2.2465% | 仅报告 |
| 反面 覆盖率 | 98.7320% | 98.7337% | 仅报告 |
| 反面 添纱 | 39.4598% | 39.4566% | >= 30.0000%；PASS |
| 反面 腿 | 2.6184% | 2.6064% | <= 10.0000%；PASS |
| 反面 集圈 | 28.7246% | 28.7492% | 仅报告 |

## 平铺与高度

相机移位为 +354 x、+359 y 像素；图像行方向取反后比较偏移 [354,-359]。对原图作模像素循环移位，按原始整数值逐像素比较，不使用容差。两次高度使用同一规范窗口的可见面范围。

| 面 | yarnId 不同像素比例 / 最大 ID 差 | height 不同比例 / 最大灰度差（毫米） | Base Color 平均绝对通道差 | 判定 |
| --- | ---: | ---: | ---: | --- |
| technicalFace | 0.0000% / 0 | 50.1862% / 59582 (0.761577168 mm) | 0.092498 / 255 | ≤1% |
| technicalBack | 0.0000% / 0 | 48.3410% / 38789 (0.736787717 mm) | 0.182493 / 255 | ≤1% |

| 面 | Blender 高度范围 mm | JS 高度范围 mm |
| --- | --- | --- |
| technicalFace | -0.512098312 … 0.325570107 | -0.511435232 … 0.325658531 |
| technicalBack | -0.239126205 … 1.005695343 | -0.232858100 … 1.005707225 |

高度来自本面规范窗口像素中心可见多边形面的最小/最大值；AA 子样本超出范围时夹取。空隙为 0。它是几何渲染范围，不是实测厚度。Cycles 在平移后按屏幕像素采样，AA / AO 随机样本不保证逐字节移位一致；全部实际差异仍按无容差口径列出。

只读追加诊断使用原图与移位图的原始 Opacity EXR，未修改正式结果：正面最大差处原图/移位 Alpha 为 1/256 与 0，反面为 0 与 1/256，两处像素中心 yarnId 都为 0。高度 AOV 除以覆盖率后保留命中纱面的高度，未命中则为 0，因此原始高度极值不能忽略 Opacity 独立解释。所有差值大于 5000/65535 的像素都在部分覆盖边缘（正面202、反面126个）。

两图均完全覆盖的像素中，正面最大差0.014597045 mm、平均差0.0000527524 mm，反面最大差0.024085355 mm、平均差0.0000890637 mm；进一步限定周围8邻域纱号相同的内部像素，正/反面95%像素差均≤2/65535。全图中位差分别为1/65535和0。完整分组见 height-difference-diagnostic.json。这些证据解释了极端差值的来源，未把所有微小差异单一归因于随机采样，也不宣称高度图逐字节平铺一致。

正反面各有 comparison2x2.png（左 Blender、右 JS）、tile3x3.png 及 yarnId / height / baseColor 平移差异图。并排图复用 FT-2 固定光照审查函数；JS 面板直接读取本轮实际 --review 输出，显示缩小不影响全分辨率统计。

执行者已打开检查两面2×2对照图与3×3平铺图：未见明显矩形拼接缝，结构位置对应；Blender与JS在表面明暗、扫描细节强度上仍有可见差异。此处为本轮目视记录，最终观感取舍留给架构师审查。

## 时间与内存

全部正式命令串行执行。以下为一次实际运行，并非统计性能基准；400 首面包含本轮首次 OptiX 准备，其较长耗时可能包含编译/缓存预热（日志未单独分解），不能用与后续运行的差值声称一般加速比。

| px/mm | 像素 | 建场景 s | 正面共享 Cycles s | 反面共享 Cycles s | 两面 ID/高度中心射线 s | 总计 s | 峰值 RSS MiB |
| ---: | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 400 | 708×719 | 19.716 | 204.319 | 9.524 | 20.634 | 258.484 | 6752.63 |
| 200 | 354×360 | 32.908 | 4.396 | 4.024 | 8.310 | 52.440 | 6786.43 |

导出：输入 0.092 s，几何 233.667 s，中心线/材质/写盘 22.856 s，总计 256.616 s，峰值 RSS 205.87 MiB。400 移位检查总计 108.331 s，峰值 RSS 6760.86 MiB。

本轮 JS 400 的逐阶段耗时与峰值见 js-performance400.json；几何 223.742 s。历史 FT-2b 夜间计时不作本轮结果。

每面一次 Cycles 渲染同时产生材质 AOV；其时间只记在共享组，不虚构每通道独立渲染时间。各通道下列为读取/转换/PNG 编码时间；ID 的射线开销单列在上表。

| px/mm | 面 | 通道 | 共享来源 | 编码 s |
| ---: | --- | --- | --- | ---: |
| 400 | technicalFace | ao | technicalFace | 0.090 |
| 400 | technicalFace | baseColor | technicalFace | 0.300 |
| 400 | technicalFace | height | technicalFace | 0.115 |
| 400 | technicalFace | normalDirectX | technicalFace | 0.065 |
| 400 | technicalFace | normal | technicalFace | 0.197 |
| 400 | technicalFace | opacity | technicalFace | 0.010 |
| 400 | technicalFace | roughness | technicalFace | 0.078 |
| 400 | technicalFace | yarnId | centerPixelMeshRayCast | 0.010 |
| 400 | technicalFace | classId | centerPixelMeshRayCast | 0.009 |
| 400 | technicalBack | ao | technicalBack | 0.081 |
| 400 | technicalBack | baseColor | technicalBack | 0.260 |
| 400 | technicalBack | height | technicalBack | 0.095 |
| 400 | technicalBack | normalDirectX | technicalBack | 0.064 |
| 400 | technicalBack | normal | technicalBack | 0.181 |
| 400 | technicalBack | opacity | technicalBack | 0.008 |
| 400 | technicalBack | roughness | technicalBack | 0.094 |
| 400 | technicalBack | yarnId | centerPixelMeshRayCast | 0.011 |
| 400 | technicalBack | classId | centerPixelMeshRayCast | 0.010 |
| 200 | technicalFace | ao | technicalFace | 0.020 |
| 200 | technicalFace | baseColor | technicalFace | 0.084 |
| 200 | technicalFace | height | technicalFace | 0.025 |
| 200 | technicalFace | normalDirectX | technicalFace | 0.016 |
| 200 | technicalFace | normal | technicalFace | 0.046 |
| 200 | technicalFace | opacity | technicalFace | 0.003 |
| 200 | technicalFace | roughness | technicalFace | 0.023 |
| 200 | technicalFace | yarnId | centerPixelMeshRayCast | 0.003 |
| 200 | technicalFace | classId | centerPixelMeshRayCast | 0.005 |
| 200 | technicalBack | ao | technicalBack | 0.025 |
| 200 | technicalBack | baseColor | technicalBack | 0.090 |
| 200 | technicalBack | height | technicalBack | 0.028 |
| 200 | technicalBack | normalDirectX | technicalBack | 0.017 |
| 200 | technicalBack | normal | technicalBack | 0.052 |
| 200 | technicalBack | opacity | technicalBack | 0.003 |
| 200 | technicalBack | roughness | technicalBack | 0.028 |
| 200 | technicalBack | yarnId | centerPixelMeshRayCast | 0.004 |
| 200 | technicalBack | classId | centerPixelMeshRayCast | 0.003 |

## 复制、UV 与相机

16 段圆截面，半径=导出直径/2；周期端点合并为连续管，不在窗口内封端。标准窗口 y 副本共 **30**；移位窗口共 **38**。y 范围覆盖原/移位窗口外扩 2×最大纱径。AO 距离 0.2603261351001719 mm。

| 曲线 | x 周期范围（数） | y 周期索引（数） | 单网格顶点 |
| --- | --- | --- | ---: |
| feed-0:main:yarn-1793283489150 | -3…2 (6) | 0, 1 (2) | 173584 |
| feed-0:plating:yarn-1793283489292 | -3…2 (6) | 0, 1 (2) | 450160 |
| feed-1:main:yarn-1793283489150 | -3…2 (6) | 0, 1 (2) | 158224 |
| feed-1:plating:yarn-1793283489292 | -3…2 (6) | 0, 1 (2) | 414256 |
| feed-2:main:yarn-1793283489150 | -3…2 (6) | 0 (1) | 173584 |
| feed-2:plating:yarn-1793283489292 | -3…2 (6) | 0 (1) | 450160 |
| feed-3:main:yarn-1793283489150 | -3…2 (6) | -1, 0 (2) | 158224 |
| feed-3:plating:yarn-1793283489292 | -3…2 (6) | -1, 0 (2) | 414256 |
| feed-4:main:yarn-1793283489150 | -3…2 (6) | -1, 0 (2) | 173584 |
| feed-4:plating:yarn-1793283489292 | -3…2 (6) | -1, 0 (2) | 450160 |
| feed-5:main:yarn-1793283489150 | -3…2 (6) | -1, 0 (2) | 158224 |
| feed-5:plating:yarn-1793283489292 | -3…2 (6) | -1, 0 (2) | 414256 |
| feed-6:main:yarn-1793283489150 | -3…2 (6) | -1, 0 (2) | 173584 |
| feed-6:plating:yarn-1793283489292 | -3…2 (6) | -1, 0 (2) | 450160 |
| feed-7:main:yarn-1793283489150 | -3…2 (6) | -1, 0 (2) | 158224 |
| feed-7:plating:yarn-1793283489292 | -3…2 (6) | -1, 0 (2) | 414256 |

逻辑 v=arcLength/adjustedRepeatLengthMm；周向取 cos(theta) 的投影跨纱坐标，将 coreBand 映射到可见半周，正反半周复用同一扫描。原 PNG 横向沿纱、纵向跨纱，因此真实 ScanUV.U=逻辑 v，ScanUV.V=1−跨纱坐标；反面翻转实际网格 V，使 Normal Map 切线基同步。每条曲线的 repeat / coreBand / normalGreen 见 metadata yarnUV。

400 像素宽高比误差 0.0191%；200 为 0.1200%。相机通过像素比例补偿保证实际取景 W×H。独立审查发现 Blender 会夹取低于1的 pixel_aspect；已修复200分辨率设置，并用实际 camera.view_frame 复现失败后通过。400 的旧/新赋值在 Blender 存储值和四个相机角点上完全相同；已有400正式结果不受影响。

## 偏离任务书与实现口径

1. 共享 yarnId 的不同 feed 长度不同，整数重复周期不能用一个数覆盖所有曲线。每曲线有效参数保存在 yarns[].materialParameters；汇总字段不一致时为 null，注明来源。
2. FT-2 面分类函数为私有函数，任务禁止改 src，因此导出器逐字义转录同一条件顺序，未新建业务解释。添纱 role 与 leg/tuck 等类别独立计数。
3. 导出同一个 normalizeYarnMaterial 的物理/UV 标量，但不导出随分辨率变化的 JS 箱式预滤波表。原 PNG 逐字节复制，Blender 使用自身线性过滤；原始扫描法线未执行 JS 的横截面平均轮廓剥离。这是观感差异来源之一。
4. 材质 AOV 共用一次 Cycles 渲染；yarnId/classId 为相同网格的中心射线，获得明确无AA标签。逐通道计时据此分开列示。
5. 高度范围用规范窗口可见网格中心命中的极值近似，移位保持同一归一化；不是全部隐藏几何的范围。AA 子样本越界夹取。
6. JSON 无法表示 Infinity：几何原报告中的非有限数编码为同名字符串并在 conventions 说明（all-k rhoOwn 为 Infinity）。
7. Blender 内部扫描 UV 的两个轴按真实 PNG 存储方向排列，逻辑命名与任务书 u/v 用途保持一致。法线以最终布面切线基输出 OpenGL，并另出 G 精确反相的 DirectX。
8. 本机实测 Blender 5.0.0；包含4.x compositor分支，但没有声称已在4.2实机运行。PATH失败、GPU初始警告与完整日志保留，没有静默降级CPU。

## 交付与复现

- tools/blender/bake_knit_texture.py、validate_bake.py、validate_render.py、compare_knit_texture.mjs、compare_knit_texture.test.mjs、test_export_structure_centerlines.mjs；scripts/export-structure-centerlines.mjs；package.json 仅新增一条 export 命令。
- maps400/：两面各9张原始PNG；clo/：两面各5张可直接导入贴图和一页说明。metadata400/200/400-shift.json、js-metadata400.json、comparison.json、原图哈希与编码检查 artifact-audit.json。
- 完整原始结构、扫描 PNG、EXR、200/400/移位结果、测试/构建日志位于 **C:/Users/liuchen/Documents/KnitScape/archives/bl0-blender-bake-2026-12-03**。仓库不提交 .blend、安装文件或大体积 EXR。
- 仓库 JSON 按现有 `.gitattributes` 的 `eol=lf` 统一换行；本地归档保留 Blender 原始 CRLF 文本，JSON 数据逐字段不变。PNG 均逐字节保真，file-manifest.json 的哈希对应仓库最终 LF 文件。

复现（PowerShell；out 为新目录，保持已有证据）：

```powershell
npm.cmd run export:structure-centerlines -- --case reference --kb 0.002 --out <export>
& 'D:/blender/blender-5.0.0-windows-x64/blender.exe' -b --factory-startup --python-exit-code 1 -P tools/blender/bake_knit_texture.py -- --in <export> --out <blender400> --px-per-mm 400 --samples 256 --device GPU
# 同一命令 --px-per-mm 200，另存 <blender200>
# 400移位：另存 <shift400>，追加 --shift-x-px 354 --shift-y-px 359 --channels yarnId,height,baseColor
npm.cmd run bake:structure-texture -- --case reference --kb 0.002 --fuzz off --px-per-mm 400 --review --prefix reference --out <js400>
node tools/blender/compare_knit_texture.mjs --structure <export>/structure.json --base <blender400> --shift <shift400> --js <js400> --js-prefix reference --out <comparison>
```

本轮验证结果与最终仓库文件总量见 execution-checks.json 和 file-manifest.json。CLO 未实际操作，说明中未将贴图位移误称为实测面料物性。

## 本轮验证

Node 导出/比较契约11/11，Blender轻量契约3/3（含200/400实际相机角点），两面真实Cycles方向与编码夹具通过；42张正式PNG与8张原扫描PNG的哈希/编码检查通过。npm run validate:fabric-geometry完成全部六组及控制项（500.02s），npm run build通过（6.52s）。本轮未重跑全量npm run validate，未沿用历史55/55。独立代码及产物审查通过；200相机比例问题已修复。原样追加的FT-2b审查段保留尾空行，git diff --check仅该原文EOF告警，作为原文保真例外保留。
