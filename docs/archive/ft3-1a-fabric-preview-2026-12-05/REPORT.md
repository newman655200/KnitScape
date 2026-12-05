# FT-3-1a 面料预览执行回报

日期：2026-12-05（Asia/Shanghai）。本轮输入准备与渲染记录；数值属于软件几何与渲染，不是实物验证。

## 输入与来源

- 开工 `main @ dd915eb5f15531310c361fd05819c6ea5a1bb7f5`，已跟踪文件无改动；用户 PBR/ 未跟踪素材保持只读、不提交。
- 附件 73 行，SHA-256 `2addf57a856b1c78630201bd3b331aed5272bb86ce2aebb45eb2480f7c9246f3`；原件已移到仓库外指定 FT-3-1a 归档，原文逐字转录为任务书。
- 输入准备通过本 HEAD 开发服务器 `http://127.0.0.1:5181/` 的导入、纱线库替换与导出入口。两支纱线各只选指定五张 PNG，不选 JSON；各输入物理重复长度 2 mm。
- 原项目 `C:\Users\liuchen\Documents\KnitScape\斜纹布.knitscape`，SHA-256 `725d59bf400b44aee8e147ae3134d7996e922bfb1c0074159699c3c08fd2bb88`，只读。
- 有效输入 `C:\Users\liuchen\Documents\KnitScape\archives\ft3-blender-page-2026-12-05\FT-3-1a\SOP_N6_Spandex.knitscape`，SHA-256 `08daafeb64497d2ef4c263e50bc96ea9175f05a3aa998e422e63a2e2bc4977d8`。
- 包级核对：所有非 yarnLibrary 字段完全一致（包含三角、排针、Feed 分配、纱长、机号与预览范围）；纱线库只改变两支纱的 updatedAt。原项目本来已具有相同贴图与 2 mm，仍按用户要求完成替换后另存。10 个嵌入资源与用户 PNG 逐字节相同。
- 2 mm：Value=2，Unit=mm，Source=本次用户指令，principle=界面手动指定沿纱纹理重复长度，Confidence=用户指定值、未独立测量，Applicable state=此次 PBR 显示。现有导出器按纱线周期取整数贴图次数，实际 adjustedRepeatLengthMm 逐纱保留在 structure.json。
- 结构只使用一次有效导出的结果：`structure.json` SHA-256 `ce70a8cb446f4a9c575292fe1f54d4fd938a2528d3bb63fea17889354cec7237`，16 根纱，49,856 采样点，W=1.7699115044247786 mm，H=1.797752808988764 mm。
- 几何主纱直径 0.13016306755008594 mm、添纱直径 0.04833245568103 mm 来自现有模型推导，非实测；Value/Unit/Source/principle/confidence/applicableState 完整保留在导出 geometryMetadata。未补入未知实测物性。

## 十张原始 PNG 的 SHA-256

| 素材文件 | SHA-256 |
| --- | --- |
| Nylon6_N6W6040_8tex_yarn_baseColor.png | `112dacbc32eeaab96ee55828085fa3532ed528a4e72b706deb947f9406ace7db` |
| Nylon6_N6W6040_8tex_yarn_normal.png | `a3fa8e9f6806c9c94a3b776df82652a74ce3616015eadbc3b3e7a0dd1888abd3` |
| Nylon6_N6W6040_8tex_yarn_roughness.png | `49e2f2b355799df2706ebc1e2fc2b9b29924c30206fb24d77bd7b995e31f4796` |
| Nylon6_N6W6040_8tex_yarn_height.png | `adb74e0b1202c02ffb4fdf9766528ba404cceb398433ac510562cca564d7db8b` |
| Nylon6_N6W6040_8tex_yarn_ambientOcclusion.png | `26a87732cbb94442e1b72436f6af6babe39c93646561ebcd850d6a0a65e0eae8` |
| Spandex_20D_bare_yarn_baseColor.png | `7d957e4c424ab8da4af6416324051446da849adf453e7f5dc6a054abc649ef8a` |
| Spandex_20D_bare_yarn_normal.png | `5242d2268f3ea8dcdd838342ab037fd80ce0f121e3c3fa694893c6244057efc0` |
| Spandex_20D_bare_yarn_roughness.png | `741887122fa7abeb5db93519c6a8a0644241d85addd57f327b756fb5e9685f71` |
| Spandex_20D_bare_yarn_height.png | `aa4281abdf7fd18aa2d51aee03e8ed87c04f59c97347c47e5a16ac19d7de1664` |
| Spandex_20D_bare_yarn_ambientOcclusion.png | `e43d173a7ea3cbdf004566a49c860cae963dcf8e6f83073cb1d4b94c7894795d` |

## 已有材质的透明性

`bake_knit_texture.py` 的 `material_nodes()` 137–149 行创建 Principled BSDF；baseColor PNG 的 Alpha 只接 MixRGB 因子，在平均颜色与扫描颜色之间混合。没有接 BSDF Alpha、Transmission，也没有透明 BSDF。因此氨纶没有半透明；本步直接导入并复用该函数，保持这一行为。现有 height/AO 输入也按 baker 原用法处理，不另加新材质路径。

## 本轮契约检查

以下均为本轮实际执行，各一次、退出码 0：

```powershell
$env:BL0_TEST_ARCHIVE = 'C:\Users\liuchen\Documents\KnitScape\archives\ft3-blender-page-2026-12-05\FT-3-1a\contracts'
node --test tools/blender/test_export_structure_centerlines.mjs
node --test tools/blender/compare_knit_texture.test.mjs
& 'D:\blender\blender-5.0.0-windows-x64\blender.exe' -b --factory-startup --python-exit-code 1 -P tools/blender/validate_bake.py
```

分别通过 4/4、7/7、3/3。Blender 无界面 5.0.0（a37564c4df7a）正常运行。compare 测试沿用既有 `archives/bl0-blender-bake-2026-12-03/comparison-selftest/` 临时位置；validate_bake 临时小 PNG 沿用系统临时目录并自动清理。未修改已有测试和 baker。按本任务书不运行全量 validate/build。

## 全部输入准备尝试与偏离

1. 5173 端口启动失败（被占用）；另以 5181 启动同工作区、同 HEAD，成功。
2. 第一次自动化 `fill('2')` / `typeText` 加 Tab 只改变输入控件显示，没有触发数据提交。第一次 UI 导出的包缺少两支重复长度，判为无效。下载事件等待工具 30 s 超时，但实际下载文件已落盘。无效包保留为 `invalid-input-attempt-1.knitscape`，不用于样图。
3. 第一次包核验失败后，编排错误提前启动了结构导出；发现问题后 Ctrl+C 中断，退出码 1，未完成结果且不使用。其 `structure-export-invalid-interrupted.log` 全部保留。这是偏离“先判定再启动下一次”的执行错误。
4. 通过实际按键 `2` 加 Tab 重新提交后，两支纱更新时间改变；第二次 UI 导出另存为有效 SOP_N6_Spandex.knitscape，经包级核验通过。没有修改项目内部数据来绕过 UI，也未改用 SOP 原版。
5. 有效结构导出一次成功：总计 145.2299204 s，其中几何 131.6412453 s、导出 13.2167769 s，Node 峰值 267872 KiB。前述中断运行独立计数，不混入有效运行。

完整输入清单、原图、结构、启动器、日志和全部尝试位于 `C:\Users\liuchen\Documents\KnitScape\archives\ft3-blender-page-2026-12-05\FT-3-1a\`。

## 八张样图、耗时和内存

8 张全部成功，9 次 Blender 样图进程（首张建场景错误一次，同参数重试一次），全部串行；无超时、无内存超限。所有成功图默认 1600×1200、128 samples、GPU / OPTIX / NVIDIA GeForce RTX 3060 Laptop GPU，Blender 5.0.0。墙钟由仓库外启动器从进程启动到退出量取；建场景与渲染由脚本内部计时。峰值采用 BL-0 的 OS PeakWorkingSetSize，包含 Blender/网格/渲染缓冲，不包括独立 GPU 显存。

![正反面八张总览](overview.jpg)

| 样图 | 墙钟 s | 建场景 s | 渲染 s | 峰值 GiB | x×y 周期 | 255 像素 % | 退出/结果 |
| --- | ---: | ---: | ---: | ---: | --- | ---: | --- |
| [斜视 · 10 mm · 正面](preview_oblique_10mm_technicalFace.jpg) | 20.642 | 2.614 | 16.610 | 2.7372 | 13×13 | 0.000000 | 0 / 成功 |
| [斜视 · 20 mm · 正面](preview_oblique_20mm_technicalFace.jpg) | 21.100 | 2.879 | 16.762 | 2.9299 | 19×19 | 0.000000 | 0 / 成功 |
| [俯视 · 10 mm · 正面](preview_top_10mm_technicalFace.jpg) | 20.086 | 2.512 | 16.063 | 2.6732 | 11×11 | 0.000000 | 0 / 成功 |
| [俯视 · 20 mm · 正面](preview_top_20mm_technicalFace.jpg) | 37.357 | 3.433 | 32.259 | 2.8088 | 17×15 | 0.000000 | 0 / 成功 |
| [斜视 · 10 mm · 反面](preview_oblique_10mm_technicalBack.jpg) | 25.085 | 2.584 | 21.102 | 2.7449 | 13×13 | 0.000000 | 0 / 成功 |
| [斜视 · 20 mm · 反面](preview_oblique_20mm_technicalBack.jpg) | 24.621 | 2.905 | 20.534 | 2.9305 | 19×19 | 0.000000 | 0 / 成功 |
| [俯视 · 10 mm · 反面](preview_top_10mm_technicalBack.jpg) | 23.089 | 2.444 | 19.517 | 2.6672 | 11×11 | 0.000000 | 0 / 成功 |
| [俯视 · 20 mm · 反面](preview_top_20mm_technicalBack.jpg) | 24.136 | 2.692 | 20.196 | 2.8113 | 17×15 | 0.000000 | 0 / 成功 |

首张 `oblique 10 technicalFace` attempt1：墙钟 1.009413 s，外部测得峰值 247443456 bytes（0.230450 GiB），退出 1；建场景未完成、未开始渲染，耗时两项不伪填。报错为 NumPy 标量乘 `mathutils.Vector` 产生 ndarray，再与 Vector 相加失败。修复为显式 Python float，保持 CLI 参数原样，仅重试一次成功。所有后续成功图都使用修复后脚本；9 次运行日志与 `.run.json` 全部保留。

## 逐图目视检查

执行者逐张打开 1600×1200 原图检查。下述是目视结果，不是碰撞算法或实物验证；看不出的项目不猜原因。

| 图 | 检查结果 |
| --- | --- |
| 斜视 · 10 mm · 正面 | 未见布块边缘或纱头；V 形纵行、集圈拉长段及孔隙可辨；孔内呈暗色，看不出浅灰底板；未见明显周期接缝、破面或穿模。 |
| 斜视 · 20 mm · 正面 | 未见布块边缘或纱头；V 形纵行、集圈拉长段及孔隙可辨，单圈细节较 10 mm 小；孔内呈暗色，看不出浅灰底板；未见明显周期接缝、破面或穿模。 |
| 俯视 · 10 mm · 正面 | 未见布块边缘或纱头；V 形纵行、集圈拉长段及孔隙可辨；孔内呈暗色，看不出浅灰底板；未见明显周期接缝、破面或穿模。 |
| 俯视 · 20 mm · 正面 | 未见布块边缘或纱头；V 形纵行、集圈拉长段及孔隙可辨，单圈细节较 10 mm 小；孔内呈暗色，看不出浅灰底板；未见明显周期接缝、破面或穿模。 |
| 斜视 · 10 mm · 反面 | 未见布块边缘或纱头；圈弧、细添纱弧及集圈鼓包可辨；孔内呈暗色，看不出浅灰底板；未见明显周期接缝、破面或穿模。 |
| 斜视 · 20 mm · 反面 | 未见布块边缘或纱头；圈弧、细添纱弧及集圈鼓包可辨，单圈细节较 10 mm 小；孔内呈暗色，看不出浅灰底板；未见明显周期接缝、破面或穿模。 |
| 俯视 · 10 mm · 反面 | 未见布块边缘或纱头；圈弧、细添纱弧及集圈鼓包可辨；孔内呈暗色，看不出浅灰底板；未见明显周期接缝、破面或穿模。 |
| 俯视 · 20 mm · 反面 | 未见布块边缘或纱头；圈弧、细添纱弧及集圈鼓包可辨，单圈细节较 10 mm 小；孔内呈暗色，看不出浅灰底板；未见明显周期接缝、破面或穿模。 |

底板在场景中已创建并位于两面联合厚度包络下方，但这 8 张图不能凭肉眼确认“集圈孔内可辨浅灰底板”，因此该视觉要求未得到确认；不把场景里有底板等同于视觉验收通过。保留样图交用户挑选，不额外调图或改变几何。

## 相机、铺布与复用

- 俯视为正交，相机画面水平宽度严格为 10/20 mm；斜视为透视，50 mm 镜头、36 mm sensor，距离=size×50/36，偏离法线 30°，中心水平覆盖 10/20 mm；无景深。
- 每根纱一个单周期共享网格，16 个 mesh 共 797,696 个唯一顶点；沿纱保留全部 49,856 点，截面沿用 baker 的16段。中心线相对导出采样折线偏差 0 mm；四分之一像素约束及保守像素间距逐图写入 JSON，均满足。未复制 baker 的纱管、UV、材质或设备逻辑。
- 布块按单元中心平移，取景四角射线与正反联合 z 包络求交，再扩完整源曲线范围和额外周期。斜视10为13×13周期，斜视20为19×19，俯视10为11×11，俯视20为17×15；实际毫米包络与索引见每张 JSON。
- 反面布块变换 `(x,y,z)→(-x,y,-z)`，ScanUV 的 V 使用 baker 同一反射。四对正反面 JSON 的相机、灯光、尺寸、采样、曝光及铺布周期逐项完全一致。
- Standard / None，固定曝光 −0.5 EV，gamma=1，RGB8 sRGB；Cycles 默认反弹次数原样保留，开启降噪，固定128 samples。保存原图再统计任一RGB通道为255，8图均0%；另由 Pillow 解码原PNG独立核对一致。
- 主光：面积圆盘，10 mm 视图时位置(−4,−4,13) mm、朝向原点、1600 Blender W、直径11 mm；弱侧光：位置(9,2,3) mm、朝向原点、250 Blender W、直径5.5 mm。20 mm时位置/尺寸×2、能量×4。方向向量、底板尺寸/z、各面设置完整写入元数据；这些为外观设置，无实测物理含义。

## 参数错误验证

三项各执行一次，均在渲染前退出码2并给出对应说明。公共命令前缀为：

```powershell
& 'D:\blender\blender-5.0.0-windows-x64\blender.exe' -b --factory-startup --python-exit-code 1 -P tools/blender/render_fabric_preview.py -- --out '<FT-3-1a>\invalid-args-output' --face technicalFace
```

追加参数分别为：`--in '<FT-3-1a>\structure' --view invalid --size-mm 10`；`--in '<FT-3-1a>\structure' --view top --size-mm 0`；`--in '<FT-3-1a>\missing-structure' --view top --size-mm 10`。日志分别为 invalid-view.log / invalid-size.log / invalid-input.log。`<FT-3-1a>` 指本文所列完整仓库外归档目录。

## 命令与交付边界

有效结构命令：

```powershell
npm run export:structure-centerlines -- --case reference --kb 0.002 --project 'C:\Users\liuchen\Documents\KnitScape\archives\ft3-blender-page-2026-12-05\FT-3-1a\SOP_N6_Spandex.knitscape' --out 'C:\Users\liuchen\Documents\KnitScape\archives\ft3-blender-page-2026-12-05\FT-3-1a\structure'
```

每张 Blender 实际完整 argv 保存在对应 `.run.json`；运行 `blender -b --factory-startup --python-exit-code 1 -P tools/blender/render_fabric_preview.py -- --in <归档/structure> --out <归档/renders> --view <oblique|top> --size-mm <10|20> --face <technicalFace|technicalBack>`。宽、高、采样和设备均使用默认值。每次完成后先记录判定至 decisions.jsonl，下一次由独立命令启动。

本轮还进行了输入独立审核、脚本静态规格审核与最终代码质量审核；没有发现未处理的代码阻断项。Git直连两次reset，既有本机代理的单次只读验证通过；提交推送使用命令临时 `-c http.proxy=http://127.0.0.1:7890`，不改持久设置。

本次只新增预览脚本、任务书与本交付目录，并在 NEXT_TASK 末尾增加指定行；src/、scripts/、package.json、已有 tools/blender 文件、PBR 素材均未改，不更新 ui-preview，不开始 FT-3-1b。
