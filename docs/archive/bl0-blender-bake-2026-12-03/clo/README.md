# CLO 两面贴图导入说明

本组贴图来自 BL-0 的 SOP 参考尺寸主档（k_b = 0.002，毛羽关闭）。每张图代表一个 **1.769911504 × 1.797752809 mm** 的重复单元，横向为 W，纵向为 H；400 px/mm 请求分辨率对应 **708 × 719 px**。导入时把一次纹理重复的实际宽、高设为上述毫米尺寸，正反面所有通道使用相同的尺寸、位置与方向。尺寸来自项目给定几何，未按实物标定。

在 CLO 的面料列表选择面料，进入属性编辑器的材质设置。Front 使用 `technicalFace`；Back 先关闭 **Use Same Material as Front**，再使用 `technicalBack`。下表为每面应加载的文件及属性。界面入口与两面设置依据 [CLO 官方面料材质说明](https://support.clo3d.com/hc/en-us/articles/360047317454-Set-Fabric-Materials)。

| CLO 材质属性 | Front 工艺正面 | Back 工艺反面 |
| --- | --- | --- |
| Base Color → Base Color Map | `technicalFace_baseColor.png` | `technicalBack_baseColor.png` |
| Normal Map | `technicalFace_normal.png` | `technicalBack_normal.png` |
| Displacement Map | `technicalFace_height.png` | `technicalBack_height.png` |
| Reflection → Roughness → Map | `technicalFace_roughness.png` | `technicalBack_roughness.png` |
| Opacity → Opacity Map | `technicalFace_opacity.png` | `technicalBack_opacity.png` |

Base Color 为 sRGB；Normal 为 OpenGL（+Y 向上）。Roughness 使用粗糙度图，关闭 Invert。Opacity 使用灰度图的 **RGB 模式**，不要选择 Alpha：这些文件没有独立 alpha 通道；白色为纱线覆盖，黑色为空隙，灰色为抗锯齿边缘。Opacity 的整体强度保持完全不透明，由图像控制局部孔隙。灰度透明度与粗糙度入口见 [CLO 官方说明](https://support.clo3d.com/hc/en-us/articles/360047317454-Set-Fabric-Materials)。

Height 是 16 位灰度图：本面最低可见纱面编码为 0，最高为 65535，空隙为 0。对每面分别以 `Amount = 最高高度 − 最低高度`（mm）恢复相对高度起伏。正式 400 px/mm 烘焙的毫米范围如下（对应 `../metadata400.json`）：

| 面 | 最低高度 mm | 最高高度 mm | Displacement Amount mm |
| --- | --- | --- | --- |
| Front | -0.512098312 | 0.325570107 | 0.837668419 |
| Back | -0.239126205 | 1.005695343 | 1.244821548 |

CLO 的 Amount 将黑色映射为零位移、白色映射为指定最大位移；效果在 Render 窗口检查，见 [CLO 官方 Displacement Map 说明](https://support.clo3d.com/hc/en-us/articles/360025439933-Displacement-Map-ver5-1-0)。这里的 Amount 是渲染表面起伏范围，不是实测面料厚度，也不替代 CLO 的面料物性。孔隙由 Opacity 控制，不能把 Height 的零灰度单独解释为空洞。

本次交付为 PNG 贴图组与导入说明，未在 CLO 内实际操作或验收。
