# 三维面料样片第一步 · Humanoit 源码研究与 Claude 评审请求

2026-12-28　｜　KnitScape [main · 0b1c43d](https://github.com/newman655200/KnitScape/commit/0b1c43de94715d27efe18a2bf0158456b6f1b36d)　｜　[Humanoit 1.4.0 · b802c2a](https://github.com/azakhary/humanoit/commit/b802c2a8429c640fa871c23e3491e76a5778f9f4)

> **请 Claude 先独立评审，再在 `docs/` 写出第一阶段任务书（建议文件名 `FABRIC_3D_SWATCH_TASK.md`），写完停下。** 请对照接手时的 `main`，明确首个可交付效果、可改文件、禁改范围、依赖选择、逐步验收、失败与停止条件、每步提交回报和首次执行到哪里。请在任务书里记录对第 1 至 4 节建议的采纳、修改或否决及理由。本文是研究交接，尚待评审，不授权开工，不调整其他任务的优先级。

**建议让用户先能看清一块自己的布。** 打开已有出图的项目，进入“面料纹理（实验）”，按需打开一块带毫米标尺的样片。正视能核对组织循环，转过去能看工艺反面，切到圆弧能看纹理怎样沿曲面延续，放大能辨认线圈方向和孔隙。回到原页，项目内容和已有出图保持原样。

**第一阶段能证明什么**　同一段布从平放到规定弯曲，周期数、方向、相位和工艺两面仍然对应。形状由几何公式指定。密度与尺寸沿用出图时的模型和来源，屏幕上的毫米表示模型长度。这个试验不能给出真实悬垂、回弹、透气率、穿着压力或纱线立体交错的测量结论。

| 影响优先级的发现 | 研究依据 | 对第一步的影响 |
|---|---|---|
| 现成贴图直接套入普通服装材质，周期可能放大约 7 倍 | 在指定参考几何和米制坐标假设下，横纵需求分别为 565、556.25 次/米，调用原版归一化函数后均为 80。详见附录 A | 先把两个方向的毫米尺寸做准，独立于图片像素和镜头 |
| UI 上能区分方向，求解请求未必能区分 | 普通纸样交换两个方向的预览系数，或旋转布纹 90°，发给原生侧的请求分别与基线相同。详见附录 C | 保留材料坐标，分清视觉方向和力学方向 |
| 动画停稳仍可能严重依赖网格 | 固定一边的 160 mm 合成样片，弯曲设置 95，第 600 帧自由边中点前伸位置按网格从粗到细为 43.43、3.60、−0.11 mm。详见附录 C | 先用有解析答案的形状验贴图，将悬垂另作标定课题 |

**请先看第 1.2 节。** 现有单预览测试包在进入工作台时触发异常，已用同批无出图包做了对照。请先决定这项兼容性处理的归属，再限定三维任务的首个提交。

第 1 至 4 节供裁定，附录 A 至 D 保留服装、布料、着色及工程证据，附录 E 和 F 说明后续物性需求与复核范围。表中软件读数取自本次研究，第一阶段的操作和验收均为待验证建议。

## 1　从现有面料纹理页取什么

### 1.1　当前主线可复核的事实

| 位置 | 目前做法 | 对接时要防的错误 |
|---|---|---|
| [taskbar.js 39–44](https://github.com/newman655200/KnitScape/blob/0b1c43de94715d27efe18a2bf0158456b6f1b36d/src/views/taskbar.js#L39-L44) → [view.js 65–69](https://github.com/newman655200/KnitScape/blob/0b1c43de94715d27efe18a2bf0158456b6f1b36d/src/views/view.js#L65-L69) → [fabricTextureWorkbench.js 463–477](https://github.com/newman655200/KnitScape/blob/0b1c43de94715d27efe18a2bf0158456b6f1b36d/src/views/fabricTextureWorkbench.js#L463-L477) 和 [fabricTextureWorkbench.js 524–547](https://github.com/newman655200/KnitScape/blob/0b1c43de94715d27efe18a2bf0158456b6f1b36d/src/views/fabricTextureWorkbench.js#L524-L547) | 工作台从 `GLOBAL_STATE.fabricTextureBake` 取已生成的结果，已有斜视预览、分通道显示及面选择 | 20 mm 斜视图和通道查看器里的平铺图都不能替代原始周期纹理 |
| [service.mjs 13–16](https://github.com/newman655200/KnitScape/blob/0b1c43de94715d27efe18a2bf0158456b6f1b36d/tools/local-service/service.mjs#L13-L16) 和 [service.mjs 161–194](https://github.com/newman655200/KnitScape/blob/0b1c43de94715d27efe18a2bf0158456b6f1b36d/tools/local-service/service.mjs#L161-L194) | 当前完整出图每面 7 个通道加 1 张预览，两面共 16 项。最终几何尺寸在 `geometrySummary.W/H`，另有各面像素尺寸和高度范围 | 保留 W、H 两个值。禁止把像素数、输入密度、请求的 px/mm 或预览尺寸当成最终几何尺寸 |
| [fabricTextureWorkbench.js 227–248](https://github.com/newman655200/KnitScape/blob/0b1c43de94715d27efe18a2bf0158456b6f1b36d/src/views/fabricTextureWorkbench.js#L227-L248)、[importers.js 76–86](https://github.com/newman655200/KnitScape/blob/0b1c43de94715d27efe18a2bf0158456b6f1b36d/src/actions/importers.js#L76-L86)、[yarnAssetRegistry.js 21–60](https://github.com/newman655200/KnitScape/blob/0b1c43de94715d27efe18a2bf0158456b6f1b36d/src/yarnTexture/yarnAssetRegistry.js#L21-L60) | 新出图与重开的包均有资产引用。注册表能按需加载 Blob，并管理共享 URL | 用 `bake.assets[面名_通道名].assetRef` 查 `yarnAssetRegistry.getBlob`。不重新读取纱线扫描图，不撤销共享 URL |
| [projectPackage.js 47–90](https://github.com/newman655200/KnitScape/blob/0b1c43de94715d27efe18a2bf0158456b6f1b36d/src/actions/projectPackage.js#L47-L90)、[projects.mjs 19–22](https://github.com/newman655200/KnitScape/blob/0b1c43de94715d27efe18a2bf0158456b6f1b36d/scripts/fixtures/project-session-ui/projects.mjs#L19-L22) | 合法包可只含部分资产。已有合成测试项目恰好只有正面预览，`geometrySummary` 为空 | 包能打开不等于能显示定尺双面样片。把附加检查放在三维读端，避免旧项目被拒绝打开 |
| [fabricBakeExport.js 36–47](https://github.com/newman655200/KnitScape/blob/0b1c43de94715d27efe18a2bf0158456b6f1b36d/src/domain/fabricBakeExport.js#L36-L47)、[projects.mjs 201–213](https://github.com/newman655200/KnitScape/blob/0b1c43de94715d27efe18a2bf0158456b6f1b36d/tools/local-service/projects.mjs#L201-L213) | `CLO贴图/` 导出每面 5 张图，元数据可列出更多资产，去掉了运行时引用 | 导出目录适合做独立对照。产品入口建议直接消费项目出图，省去导出、选目录和重导入 |

**尺寸和来源**　横向沿针位，纵向沿路序。建议显示“一循环 W × H mm”、出图来源及是否匹配当前项目。按纱长定尺寸时，另看 `cell.derived`，其中没有模拟织后氨纶回缩。胚布模式的 `cell.greige.gsm` 属于工艺推导。保留这些区别，避免统一写成“成品实测”。见 [fabricBakeInput.js 7–60](https://github.com/newman655200/KnitScape/blob/0b1c43de94715d27efe18a2bf0158456b6f1b36d/src/domain/fabricBakeInput.js#L7-L60)、[fabricBakeInput.js 64–101](https://github.com/newman655200/KnitScape/blob/0b1c43de94715d27efe18a2bf0158456b6f1b36d/src/domain/fabricBakeInput.js#L64-L101)、[lengthSizing.js 120–132](https://github.com/newman655200/KnitScape/blob/0b1c43de94715d27efe18a2bf0158456b6f1b36d/src/fabricGeometry/lengthSizing.js#L120-L132)。

### 1.2　已复现的兼容性问题，请先裁定

**仅含预览的合成项目能导入，但点击面料纹理后报错，工作台没有出现。** 这会影响样片入口，即使新三维视图自己能处理缺图，外层页面也可能先失败。请 Claude 裁定是否在第一步让现有工作台容许技术信息缺项，或在复现后停下回报，另行安排。建议保留文件原始数据，缺失的技术信息显示为不可用。

| 记录 | 同一份 `main` 隔离快照和仓库夹具 | 观察结果 |
|---|---|---|
| H1　准备失败 | 初次快照漏了 `scripts/lib/fabric-texture-png.mjs`，Vite 加载配置即退出 | 未进入浏览器，不计入有效复核。补齐同一提交的 `scripts/` 后再运行 |
| H2　复现 | 从项目对话框打开 `Current preview.knitscape`，确认项目名和纱线表后点击“面料纹理（实验）” | 导入成功。`technicalInformation` 读取 `generator.device.type` 时抛出 TypeError，DOM 中找不到 `#fabric-texture-workbench`，导航仍显示“三角座 / 排针” |
| H3　对照 | 新浏览器会话通过同一入口打开 H2 同批的 `SOP.knitscape`，没有烘焙结果 | 工作台打开并显示“还没有出图结果”，未捕获页面异常 |

**复核路径**　用 [projects.mjs 8–27](https://github.com/newman655200/KnitScape/blob/0b1c43de94715d27efe18a2bf0158456b6f1b36d/scripts/fixtures/project-session-ui/projects.mjs#L8-L27) 的 `prepareProjects` 从仓库 `public/current-SOP.knitscape` 生成两包。两份 `project.json` 逐个顶层字段对比，仅 `fabricTextureBake` 和 `requiredCapabilities` 有别。按 [projectsDialog.js 115–128](https://github.com/newman655200/KnitScape/blob/0b1c43de94715d27efe18a2bf0158456b6f1b36d/src/views/projectsDialog.js#L115-L128) 从文件选择器导入，等项目名匹配、对话框关闭、`data-pending="false"`、DOM 静止 250 ms 和两个动画帧后点击。H2 等到异常，H3 等到空态标题，再等界面稳定读取。Chrome 159.0.8154.113 无头，1510 × 975。共两次有效入口检查。H2 的重复异常来自同一次点击，未验证其他历史项目。

**与源码对应**　[fabricTextureWorkbench.js 560–564](https://github.com/newman655200/KnitScape/blob/0b1c43de94715d27efe18a2bf0158456b6f1b36d/src/views/fabricTextureWorkbench.js#L560-L564) 在构建页面时调用 [fabricTextureWorkbench.js 435–453](https://github.com/newman655200/KnitScape/blob/0b1c43de94715d27efe18a2bf0158456b6f1b36d/src/views/fabricTextureWorkbench.js#L435-L453)，即使隐藏技术详情也会求值。H2 的第一个异常在第 448 行。第 451 行还读取 `heightRangeMm.map`，该夹具也没有这个字段。后者为静态风险，未绕过首个异常另测。无出图对照以空态标题为准，此时没有待核对的出图签名。

**区分损坏的项目包。** 声明过的 ZIP 条目缺失、登记长度与条目不符，已有 [projectPackage.js 246–268](https://github.com/newman655200/KnitScape/blob/0b1c43de94715d27efe18a2bf0158456b6f1b36d/src/actions/projectPackage.js#L246-L268) 和 [packageCommon.js 46–59](https://github.com/newman655200/KnitScape/blob/0b1c43de94715d27efe18a2bf0158456b6f1b36d/src/actions/packageCommon.js#L46-L59) 的导入拒绝路径，继续保持。这里要处理的是可导入的合法资产子集，或导入后读取、解码才失败的资产。

### 1.3　建议的最小读入与失败处理

1. **只读一份出图。** 检查 W、H 是有限正数，所需两面各通道存在，能解码，像素尺寸彼此匹配并与面元数据一致。建议首版每面用 `baseColor`、`normal`、`roughness`、`opacity`。缺少必需图时指出具体面和通道，保留原工作台。height、AO、DirectX 法线先不参与。不得复制正面冒充反面。
2. **沿用现有签名。** [fabricTextureWorkbench.js 182–208](https://github.com/newman655200/KnitScape/blob/0b1c43de94715d27efe18a2bf0158456b6f1b36d/src/views/fabricTextureWorkbench.js#L182-L208) 和 [fabricTextureWorkbench.js 533–545](https://github.com/newman655200/KnitScape/blob/0b1c43de94715d27efe18a2bf0158456b6f1b36d/src/views/fabricTextureWorkbench.js#L533-L545) 已区分 `pending / current / stale / unknown`。校验中等待，匹配后再标为当前。过期或未知时请 Claude 裁定是否允许带明显标记查看历史结果。签名与贴图就绪分别判断。下载时只有明确过期才写 `true`，不能凭 `projectChangedSinceBake=false` 宣称当前，见 [fabricTextureWorkbench.js 297–304](https://github.com/newman655200/KnitScape/blob/0b1c43de94715d27efe18a2bf0158456b6f1b36d/src/views/fabricTextureWorkbench.js#L297-L304)。
3. **限定资源所有者。** 解码开始时记住项目、出图和本次视图，完成时再核对。切项目、重烘焙或关页后，晚到的旧图不能覆盖新图。退出时释放本视图创建的纹理、几何、监听和绘制资源，不影响已有二维预览。沿用 [fabricTextureWorkbench.js 76–116](https://github.com/newman655200/KnitScape/blob/0b1c43de94715d27efe18a2bf0158456b6f1b36d/src/views/fabricTextureWorkbench.js#L76-L116) 的重置边界。相机、弯曲和缩放仅为临时视图状态，避免触发 [projectSession.js 4–23](https://github.com/newman655200/KnitScape/blob/0b1c43de94715d27efe18a2bf0158456b6f1b36d/src/actions/projectSession.js#L4-L23) 的未保存标记。
4. **把浏览和出图区分开。** 完整资产离线可读时，查看不应依赖 Blender 或重新发起 [fabricTextureWorkbench.js 268–285](https://github.com/newman655200/KnitScape/blob/0b1c43de94715d27efe18a2bf0158456b6f1b36d/src/views/fabricTextureWorkbench.js#L268-L285) 的出图作业。无出图、显卡能力不足或渲染初始化失败时，保留原页面和现有功能，明确缺什么。

## 2　怎样用一块能算出答案的样片排查问题

### 2.1　先定材料坐标，再改变几何

以下是待评审的几何方案，所有尺寸和角度都是**检验用设计值**。建议用 100 × 100 mm 方片，中心作材料原点，`s` 向右、`t` 向上，单位 mm，`L` 为片宽。把布纹正向相对样片逆时针旋转 θ，则把样片点反向转回布纹坐标。以同一个原点和相位供全部通道使用。

```text
x =  cos(θ) s + sin(θ) t
y = -sin(θ) s + cos(θ) t
u = x / W + u₀
v = y / H + v₀
```

UV 在未变形片上计算一次，插值时保留跨越多个周期的连续值。若顶点先取小数部分，恰好跨整数个周期的两个端点会得到同一 UV，三角形内部的周期可能整段消失。重复采样在纹理端处理。相机、弯曲和显示网格密度不改变材料相位。0° 和 90° 两组可只做测试，无需引入排料编辑器。

设总弯角为 α（弧度），`k = α / L`，围绕纵向弯曲。一个可核算的方案如下。

```text
平片                 P(s,t) = (s, t, 0)
弯片                 P(s,t) = (sin(ks)/k, t, (1−cos(ks))/k)
沿横向的单位切向     T      = (cos(ks), 0, sin(ks))
沿纵向的单位切向     B      = (0, 1, 0)
正面几何法向         N      = T × B = (−sin(ks), 0, cos(ks))
```

零弯角直接走平片，接近零时避免相消。两个方向的偏导正交且长度均为 1，因此连续曲面保留材料长度。取 `α = π`、`L = 100 mm` 时，中心线两端为 `(±31.831, 0, 31.831) mm`，端点直线距离约 63.662 mm，材料长度仍是 100 mm。**验收要沿弧长计数。** 若以 n 等段直线逼近半圆，折线长为 `2n × (100/π) × sin(π/(2n)) mm`。请据此区分几何离散误差、UV 误差和屏幕读数误差，分别定容差。

### 2.2　工艺两面与光照

- **不同的图，同一材料点。** [bake_knit_texture.py 678–684](https://github.com/newman655200/KnitScape/blob/0b1c43de94715d27efe18a2bf0158456b6f1b36d/tools/blender/bake_knit_texture.py#L678-L684) 规定反面先绕 Y 轴转 180°，PNG 首行对应局部最大 y。正反取图应服从同一约定。若两侧共用正面 UV，采样器尚未做方向补偿，以 `(-u, v)` 周期采样反面作对照，连相位一同处理。若几何已转换就不要再翻一次。用不对称色标和偏心孔做最终判断。
- **切线随材料转。** 上式 T、B 是样片坐标基。布纹为 0° 时，反面可对照 `(-T, B, -N)`。旋转布纹后，贴图法线也须沿对应的布纹基变换。PNG 上下方向和 OpenGL +Y 解码分别核实，避免叠加反转。固定斜光，检查正反面及弯曲处凹凸和高光的变化。
- **把颜色、覆盖率和表面起伏分开。** baseColor 走 sRGB，其他取样通道按线性数据读取。opacity 是独立灰度覆盖率，孔隙应露出背景，不能取 PNG 的 Alpha。比较浅深背景、近看和缩小后的接缝与闪烁。初版建议先关闭额外染色、程序织纹和高度位移，不增加碰撞厚度。

## 3　请 Claude 裁定第一份任务书的执行边界

**建议第一个可评审结果是工作台里可翻面的定尺平片。** 让用户先能在实际项目上看、转、放大、复位。平片通过后，再在同一个视图增加规定圆弧。是否把弯片列为同一任务书的后续步骤，请明确裁定。

| 候选步骤 | 可交付的变化 | 审查时能独立核对什么 |
|---|---|---|
| 1　读取与尺度 | 复用现有引用，提取双面通道、周期、来源、就绪状态。用纯函数给出材料坐标或明确的不可用原因 | 非方形重复、缺图、无尺寸和单预览包。无需碰机器输入、已有存盘格式或出图配方 |
| 2　定尺平片 | 按需打开实际渲染视图。两面独立材质，毫米参照、翻面、缩放、复位，失败保留原页 | 通过合成方向校验及一份真实项目出图，重开离线可看。建议在此交 Claude 看图审查 |
| 3　规定弯曲 | 同一材料坐标切换平片与圆弧，能观察内外两面。无需重烘焙 | 对照解析解、两档网格、同一材料点的纹理位置及弯曲后的法线。失败时停在此处查原因 |

请在任务书中另外给出以下裁定。

1. **入口和技术选型。** 现有 [package.json 79–92](https://github.com/newman655200/KnitScape/blob/0b1c43de94715d27efe18a2bf0158456b6f1b36d/package.json#L79-L92) 未列出 Three.js。建议在面料纹理页按需加载，评估本地打包的渲染库与直接使用 WebGL 的维护成本、首屏影响、内网可用性及清理责任。确定采用哪种方式、是否允许新增依赖、目标浏览器和不支持时的表现。
2. **输入和显示边界。** 请先处理第 1.2 节的范围裁定。确定必需通道、对无完整双面图的处理、历史结果能否带警示查看、标尺与正反面控件的含义。明确透明孔隙的渲染方式和验收光照。指定用户会看到的最小界面，区分仅供测试的控制量。
3. **保持现有领域边界。** 样片只消费出图。排针和三角仍由 [singleJerseyMachine.js 71–87](https://github.com/newman655200/KnitScape/blob/0b1c43de94715d27efe18a2bf0158456b6f1b36d/src/domain/singleJerseyMachine.js#L71-L87) 计算，结构输入沿用 [structureInput.js 54–76](https://github.com/newman655200/KnitScape/blob/0b1c43de94715d27efe18a2bf0158456b6f1b36d/src/fabricGeometry/structureInput.js#L54-L76)。建议排除重写纱长、结构松弛、导入器和烘焙器，排除逐根纱线建模、自由落布、人体、纸样、缝合、成衣导出与新增项目字段。
4. **验收和停下点。** 指定首轮执行到第几步、每步提交及回报格式、查看哪组证据后才能继续。若无法从现有资产确定尺寸或方向、必须改写存盘格式、渲染破坏原工作台、或验收仍有跨项目串图，请明确在哪一步停下回报。用户决定优先级。

## 4　建议写进任务书的验收样例

| 独立输入与操作 | 预期及能发现的问题 |
|---|---|
| 人工标定图，周期 10 × 5 mm，100 × 100 mm 方片，标出向上箭头、两面不同色标及同一偏心孔 | 0° 横向 10 周期、纵向 20 周期。90° 后互换且箭头指向左。按材料坐标核查正反，孔应穿过同一点。设非零相位再翻一次，检出重复镜像或偏移 |
| 用仓库 [BL-0 成对通道图](https://github.com/newman655200/KnitScape/blob/0b1c43de94715d27efe18a2bf0158456b6f1b36d/docs/archive/bl0-blender-bake-2026-12-03/clo/README.md) 交叉核对，再用现有服务形成完整项目，保存并重开 | 参考图的 W、H 见附录 A，100 mm 对应 56.5 和 55.625 个周期。核对数值和局部放大图，允许边缘出现部分周期。真实项目按自己的 W、H 计算。BL-0 图组本身不是完整项目包 |
| 同一片切平面、半圆、平面，改变网格分段，再缩放相机 | 取中心和两侧有标记的材料点，对比 UV、空间位置、法线及可见颜色。周期总数不随网格变。不能用屏幕投影宽度或端点弦长反推布宽 |
| 两面各放一处已知法线倾斜和粗糙度差异，固定斜光，在深浅背景上翻面、斜看、缩小 | 能指出哪处应更亮、哪处高光更宽，孔洞能看到背景。检查接缝、远景闪烁、背面变黑或凹凸翻转。应留实绘画面，不能只验算 UV |
| 复核 H2 和 H3。另用可导入的部分通道、解码失败、图像尺寸不符、签名校验中、过期和校验失败的样例，再模拟无可用图形上下文 | 保留可读内容，H2 依第 1.2 节裁定验收或停下回报。提示与原因相符。任何一个条件都不能显示成已验证的当前双面结果 |
| 拖慢项目 A 的解码，立即换 B，再重出图或关页。完整包断开出图服务后重开，反复进出视图 | A 不得覆盖 B，新旧图不得混用。无后台持续绘制或资源不断累积。翻面、弯曲和缩放不标脏、不启动新出图、不改已有导出内容 |

**验证方法待裁定**　把尺寸和方向断言、通道检查与真实浏览器验收配对。比较画面前，等待本次任务终态、预期签名结果、当前代次所需资源解码完成并实际画出相应帧，交互后再等新帧和界面稳定。失败用例等到明确失败状态。保存输入、预期、实际、浏览器与图形环境、正反及斜视截图，按项目约定归档并记录每次判定。后续开发可按涉及范围选用 `validate:fabric-bake-format`、`validate:project-session-ui`、`validate:project-load-lifecycle`、`validate:event-driven-render`、`validate:i18n`、`validate:intranet` 等已有脚本和 `npm run build`。这些都是后续建议，本文没有执行这些检查。

---

## 附录 A　普通服装材质的周期上限会怎样影响针织贴图

KnitScape 目前从面料页调本机服务，按密度或纱长构造结构，Blender 烘焙，再把已有结果随项目写到 `CLO贴图/`。确切入口见 [fabricTextureWorkbench.js 268–305](https://github.com/newman655200/KnitScape/blob/0b1c43de94715d27efe18a2bf0158456b6f1b36d/src/views/fabricTextureWorkbench.js#L268-L305)、[structure-export.mjs 43–62](https://github.com/newman655200/KnitScape/blob/0b1c43de94715d27efe18a2bf0158456b6f1b36d/tools/local-service/structure-export.mjs#L43-L62)、[service.mjs 153–194](https://github.com/newman655200/KnitScape/blob/0b1c43de94715d27efe18a2bf0158456b6f1b36d/tools/local-service/service.mjs#L153-L194)、[projects.mjs 201–213](https://github.com/newman655200/KnitScape/blob/0b1c43de94715d27efe18a2bf0158456b6f1b36d/tools/local-service/projects.mjs#L201-L213)。

取 KnitScape 归档的 [FT-3-1c 参考数据](https://github.com/newman655200/KnitScape/blob/0b1c43de94715d27efe18a2bf0158456b6f1b36d/docs/archive/ft3-1c-bake-service-2026-12-06/summary.json#L57-L82) 做数值复核。单元来自给定参考几何，708 × 719 px，横向 W = 1.7699115 mm，纵向 H = 1.7977528 mm。尺寸为软件模型值，不代表成品实测。可另取 [BL-0 的同尺寸双面原图](https://github.com/newman655200/KnitScape/blob/0b1c43de94715d27efe18a2bf0158456b6f1b36d/docs/archive/bl0-blender-bake-2026-12-03/clo/README.md) 做视觉对照。对照 [metadata400.json 1–21](https://github.com/newman655200/KnitScape/blob/0b1c43de94715d27efe18a2bf0158456b6f1b36d/docs/archive/bl0-blender-bake-2026-12-03/metadata400.json#L1-L21)，两个归档的结构摘要不同，不能混作同一轮出图。

| 条件 | 横向 | 纵向 |
|---|---:|---:|
| 每米需要的重复次数 | 565 | 556.25 |
| 标准材质归一化后上限 | 80 | 80 |
| 100 mm 内预期循环数 | 56.5 | 55.625 |
| 按上限铺设时的循环数 | 8 | 8 |
| 单循环线性放大倍数 | 7.0625 | 6.9531 |

**计算与边界。** 普通外贴图在布纹旋转后乘同一个 `mapScale`。本次调用原版 `normalizeMaterial`，把两个方向所需数值分别传入，均被限到 80，最小周期为 12.5 mm。表中推算假定一张图一个循环、普通裁片坐标按米、未附加全局缩放。放大倍数是据此推算的比例，未在 Humanoit 屏幕上量取。单一标量无法同时精确表达不同的 W 和 H，即使取消上限仍有这个问题。见 [shader-settings.js 99–105](https://github.com/azakhary/humanoit/blob/b802c2a8429c640fa871c23e3491e76a5778f9f4/src/clothing/shader-settings.js#L99-L105)、[shader-settings.js 161–184](https://github.com/azakhary/humanoit/blob/b802c2a8429c640fa871c23e3491e76a5778f9f4/src/clothing/shader-settings.js#L161-L184)、[shader-glsl.js 362–370](https://github.com/azakhary/humanoit/blob/b802c2a8429c640fa871c23e3491e76a5778f9f4/src/clothing/shader-glsl.js#L362-L370)、本次探针结果 `R3-data.json`。顶点传值见 [shader-glsl.js 875–882](https://github.com/azakhary/humanoit/blob/b802c2a8429c640fa871c23e3491e76a5778f9f4/src/clothing/shader-glsl.js#L875-L882)。

**可取的做法。** 把裁片未变形时的坐标保留为材质坐标。先在裁片平面内定位原点、确定布纹，再分别除以循环宽和高。以毫米计时 `u = x布 / W + u₀`，`v = y布 / H + v₀`。若输入为米，分子先乘 1000。相位原点属于裁片排料，不能随相机或网格调整而漂移。变形后同一材料区间保留同一循环数，受拉时当前空间里的针距应随之变大。纹理跟随弯曲可验证视觉映射，无法据此推断真实线圈张开或孔隙变化。

**两个特别容易混淆的地方。** 工艺正反面是同一片布的两侧，衣身前后片是两块裁片。Humanoit 的 `DoubleSide` 用一套材质画两侧。另一个区别是 `rest2d` 可能已计入放码和松量，裙片 V 还能改为距下摆的距离。尺寸校验应先选固定尺寸的自定义矩形、关闭自动放码，明确原始裁片、调整后裁片和已变形表面三者的坐标。见 [pattern-fit.js 94–106](https://github.com/azakhary/humanoit/blob/b802c2a8429c640fa871c23e3491e76a5778f9f4/src/clothing/pattern-fit.js#L94-L106)、[pattern-fit.js 128–179](https://github.com/azakhary/humanoit/blob/b802c2a8429c640fa871c23e3491e76a5778f9f4/src/clothing/pattern-fit.js#L128-L179)、[pattern-mesh.js 293–326](https://github.com/azakhary/humanoit/blob/b802c2a8429c640fa871c23e3491e76a5778f9f4/src/clothing/pattern-mesh.js#L293-L326)、[shader.js 364–371](https://github.com/azakhary/humanoit/blob/b802c2a8429c640fa871c23e3491e76a5778f9f4/src/clothing/shader.js#L364-L371)。

### 以 CLO 导出的十张图为例逐项比较

| KnitScape 输出 | Humanoit 普通服装路径 | 建议验证 |
|---|---|---|
| `technicalFace` 和 `technicalBack` 各五图 | 单套材质可双面绘制 | 两面独立取图。用非对称标记与相同孔洞检验朝向和相位 |
| baseColor | 作为 sRGB 颜色乘已有染色 | 以中性白为基准，先关闭额外染色、绒毛和程序织纹 |
| normal | 把 XY 解码加入坡度，再按强度和局部基底重建法线 | 原图为 OpenGL +Y。核验绿通道、反面切线、光照方向，防止双重凹凸 |
| roughness | 取 R 与现有粗糙度相乘，最终有限幅 | 数据纹理按线性读取，先设置中性乘数，检查原始值保留程度 |
| opacity | R 乘透明度。启用透明材质会改变深度写入 | 检查孔隙、边缘和多层遮挡。勿误读 PNG 的 Alpha |
| height | 普通外贴图槽未提供对应位移输入 | 保留原始 16 位图及两面各自的高度范围。不能用作碰撞厚度 |
| AO | 有独立的遮蔽通道 | 当前 CLO 目录未导出 AO，不能把高度或透明度替代为 AO |

[fabricBakeExport.js 14–47](https://github.com/newman655200/KnitScape/blob/0b1c43de94715d27efe18a2bf0158456b6f1b36d/src/domain/fabricBakeExport.js#L14-L47) 和 [bake_knit_texture.py 668–684](https://github.com/newman655200/KnitScape/blob/0b1c43de94715d27efe18a2bf0158456b6f1b36d/tools/blender/bake_knit_texture.py#L668-L684) 规定了方向与通道。反面是绕 Y 轴旋转 180° 的视图，PNG 首行对应局部最大 y。若两侧共用正面坐标且渲染器没有补偿，可先检验反面 `(-u mod 1, v)` 及相应切线方向，避免再镜像一次。外部纹理的颜色空间、实际乘法和法线叠加见 [shader.js 201–241](https://github.com/azakhary/humanoit/blob/b802c2a8429c640fa871c23e3491e76a5778f9f4/src/clothing/shader.js#L201-L241)、[shader-glsl.js 506–542](https://github.com/azakhary/humanoit/blob/b802c2a8429c640fa871c23e3491e76a5778f9f4/src/clothing/shader-glsl.js#L506-L542)、[shader-glsl.js 787–802](https://github.com/azakhary/humanoit/blob/b802c2a8429c640fa871c23e3491e76a5778f9f4/src/clothing/shader-glsl.js#L787-L802)。

另有三个限制。手动单图入口等比缩到最长边 512 px，自动化单图超限直接拒绝，整件导入前置允许更大的图也会遇到运行时检查。512 是像素上限，80 是每米重复次数上限，两者互相独立。导出前等待材质实际加载完成是值得移植的做法。见 [panel-fields.js 20–55](https://github.com/azakhary/humanoit/blob/b802c2a8429c640fa871c23e3491e76a5778f9f4/src/clothing/panel-fields.js#L20-L55)、[garment-maps.js 143–158](https://github.com/azakhary/humanoit/blob/b802c2a8429c640fa871c23e3491e76a5778f9f4/src/automation/garment-maps.js#L143-L158)、[garment-import.js 59–86](https://github.com/azakhary/humanoit/blob/b802c2a8429c640fa871c23e3491e76a5778f9f4/src/automation/garment-import.js#L59-L86)、[shader.js 217–261](https://github.com/azakhary/humanoit/blob/b802c2a8429c640fa871c23e3491e76a5778f9f4/src/clothing/shader.js#L217-L261)。

## 附录 B　纸样怎样变成可穿的网格

Humanoit 的纸样是裁片轮廓和缝合关系。KnitScape 区分设计组织、排针、三角和机器执行结果。两类数据可以通过面料编号、布纹、物理尺寸和相位关联，各自保留独立的编辑语义。

1. **保留可编辑的边。** 二维草图用毫米、Y 向下，控制点定义二次曲线，缝线引用裁片 ID、边和有向参数区间。分割曲线或重新划网格时可以追溯原缝线。轮廓、缝线、固定点和褶量先校验。见 [pattern.js 1–8](https://github.com/azakhary/humanoit/blob/b802c2a8429c640fa871c23e3491e76a5778f9f4/src/clothing/pattern.js#L1-L8)、[pattern.js 160–229](https://github.com/azakhary/humanoit/blob/b802c2a8429c640fa871c23e3491e76a5778f9f4/src/clothing/pattern.js#L160-L229)。
2. **先对齐缝线，再划三角形。** 两边各算边长与目标间距之比，取较大值再舍入确定共同分段。带吃势的曲线按弧长取样。凹多边形先三角化，补回可能遗漏的共线点，再插入三角点阵并调整内部边。见 [pattern.js 66–94](https://github.com/azakhary/humanoit/blob/b802c2a8429c640fa871c23e3491e76a5778f9f4/src/clothing/pattern.js#L66-L94)、[pattern-mesh.js 19–60](https://github.com/azakhary/humanoit/blob/b802c2a8429c640fa871c23e3491e76a5778f9f4/src/clothing/pattern-mesh.js#L19-L60)、[pattern-mesh.js 63–111](https://github.com/azakhary/humanoit/blob/b802c2a8429c640fa871c23e3491e76a5778f9f4/src/clothing/pattern-mesh.js#L63-L111)、[pattern-mesh.js 211–239](https://github.com/azakhary/humanoit/blob/b802c2a8429c640fa871c23e3491e76a5778f9f4/src/clothing/pattern-mesh.js#L211-L239)。
3. **先摆位，再施加约束。** 标准衣片可从人体水平截面按弧长放置，固定点绑定人体三角形及局部偏移。自定义矩形另有平面初位。袖片、裙褶和裤型有专门处理，说明合体外观也依赖初始造型。见 [pattern-fit.js 17–59](https://github.com/azakhary/humanoit/blob/b802c2a8429c640fa871c23e3491e76a5778f9f4/src/clothing/pattern-fit.js#L17-L59)、[pattern-fit.js 208–264](https://github.com/azakhary/humanoit/blob/b802c2a8429c640fa871c23e3491e76a5778f9f4/src/clothing/pattern-fit.js#L208-L264)、[pattern-mesh.js 322–332](https://github.com/azakhary/humanoit/blob/b802c2a8429c640fa871c23e3491e76a5778f9f4/src/clothing/pattern-mesh.js#L322-L332)。
4. **缝合位置，保留两侧纹理。** 用并查集合并启用的缝合粒子，保留各片的渲染顶点和 UV。点状缝合、弹力边与折线另走弹簧或弯折约束。原版普通缝线的非零强度在这一步都是合并。它不能直接表达不同缝线的柔顺性。见 [pattern-weld.js 1–37](https://github.com/azakhary/humanoit/blob/b802c2a8429c640fa871c23e3491e76a5778f9f4/src/clothing/pattern-weld.js#L1-L37)、[nedo.js 34–86](https://github.com/azakhary/humanoit/blob/b802c2a8429c640fa871c23e3491e76a5778f9f4/src/clothing/nedo.js#L34-L86)、[edge-elastic.js 1–33](https://github.com/azakhary/humanoit/blob/b802c2a8429c640fa871c23e3491e76a5778f9f4/src/clothing/edge-elastic.js#L1-L33)。
5. **求解网格与显示网格分开。** 显示端将每个三角形细分为四个，插值 UV 与顶点属性，折线可以有不同着色法线。用人体及内层衣物再校正显示表面，不把新顶点回送给缝合。见 [loose-surface.js 52–137](https://github.com/azakhary/humanoit/blob/b802c2a8429c640fa871c23e3491e76a5778f9f4/src/clothing/loose-surface.js#L52-L137)、[loose-surface.js 140–166](https://github.com/azakhary/humanoit/blob/b802c2a8429c640fa871c23e3491e76a5778f9f4/src/clothing/loose-surface.js#L140-L166)。

**本次复核。** 两块相同矩形沿一边缝合，66 个裁片顶点在缝强 0 时对应 66 个求解粒子，在 0.1 和 1 时均为 61 个，这两份请求完全相同。另一组 120 × 80 mm 的单片，20 / 10 mm 网格间距分别生成 44 / 206 个计算三角形、176 / 824 个显示三角形。弹力边分成 6 / 12 段，目标总长均约 72 mm，即 120 mm × 0.6。这里只验证目标保持，未量到求解后的边长。见参数与结果 `R3-data.json` 和 [edge-elastic.test.mjs 24–40](https://github.com/azakhary/humanoit/blob/b802c2a8429c640fa871c23e3491e76a5778f9f4/tests/clothing/edge-elastic.test.mjs#L24-L40)。

**移植时保留材料身份。** 相邻裁片的缝点可以共享空间位置，颜色和方向仍按各自的材料坐标取样。主纱与添纱、上下交叉的纱段、折叠后贴近的两层布都不能因距离近而自动合并。将来若在局部显示真实中心线，可按同一裁片、同一层的三角形编号和重心坐标传递位移，另保留法向偏移。先验证纱线交叉顺序、长度变化和轮廓，再讨论用于成衣近景。

## 附录 C　同一个编辑器中的三条主要布料路径

先看衣物如何分流。[definitions.js 31–57](https://github.com/azakhary/humanoit/blob/b802c2a8429c640fa871c23e3491e76a5778f9f4/src/clothing/definitions.js#L31-L57) 区分纸样、特定款式、贴身壳体和带局部布片的服装。[workspace.js 108–124](https://github.com/azakhary/humanoit/blob/b802c2a8429c640fa871c23e3491e76a5778f9f4/src/clothing/workspace.js#L108-L124) 再为本机烘焙选择不同调用。不能用某个分支的功能概括所有衣物。

| 路径 | 主要机制 | 对 KnitScape 的价值 |
|---|---|---|
| JS 局部布片 | 规则粒子网、惯性、约束投影、局部接触、位移回传 | 快速观察一块布如何弯折、抓取和复位 |
| 普通纸样 | 焊接后的三角网、固定点、人体轨迹、NeDO 学习型优化器和接触约束 | 借鉴裁片组织、输入分层与失败诊断 |
| 特定款式 | 款式专用代理网格、贴合回复力、位移传回细网格、交叉检查 | 借鉴几何转移和最终检查，避免继承款式假设 |

### C.1　浏览器里能独立运行的布片

[couture.js 70–79](https://github.com/azakhary/humanoit/blob/b802c2a8429c640fa871c23e3491e76a5778f9f4/src/clothing/couture.js#L70-L79) 和 [couture.js 204–211](https://github.com/azakhary/humanoit/blob/b802c2a8429c640fa871c23e3491e76a5778f9f4/src/clothing/couture.js#L204-L211) 调用 [cloth-sheet.js 5–69](https://github.com/azakhary/humanoit/blob/b802c2a8429c640fa871c23e3491e76a5778f9f4/src/clothing/cloth-sheet.js#L5-L69)。规则网格建立横纵边、对角边和跨两格的边。普通布片有回到预设姿态的软约束，包裹类走专用求解，悬挂类如 `train` 转至 [suspended-sheet.js 134–216](https://github.com/azakhary/humanoit/blob/b802c2a8429c640fa871c23e3491e76a5778f9f4/src/clothing/suspended-sheet.js#L134-L216)。这与自由纸样的 NeDO 烘焙是不同代码。

悬挂分支在随布片转动的局部坐标中处理曲率，用约束投影限制伸长，以夹持边附近的回正项影响出边角度。运动较大或抓取时增加迭代。自接触是可选项，人体和内层另做距离修正。显示时平滑位移，再插值回较细网格和装饰物。见 [cloth-bending.js 1–27](https://github.com/azakhary/humanoit/blob/b802c2a8429c640fa871c23e3491e76a5778f9f4/src/clothing/cloth-bending.js#L1-L27)、[fold-contact.js 1–14](https://github.com/azakhary/humanoit/blob/b802c2a8429c640fa871c23e3491e76a5778f9f4/src/clothing/fold-contact.js#L1-L14)、[fold-contact.js 54–83](https://github.com/azakhary/humanoit/blob/b802c2a8429c640fa871c23e3491e76a5778f9f4/src/clothing/fold-contact.js#L54-L83)、[suspended-sheet.js 218–243](https://github.com/azakhary/humanoit/blob/b802c2a8429c640fa871c23e3491e76a5778f9f4/src/clothing/suspended-sheet.js#L218-L243)。

**直接运行 JS 悬挂分支。** 合成水平正方片边长 160 mm，固定一边，测自由边中点在原水平前伸方向的坐标 Z，夹持边为 0。显示始终为 16 × 16 格，计算分别为 4、8、16 格每边。首次调用 `dt=0` 触发内部预热，再以 1/60 秒步进。无人体、无内层，未开启自碰撞。弯曲滑块取 12 和 95，设置 `region=train`、`warp=86`、`weft=78`、`shear=23`、`damping=22`、`weight=92`、`thickness=1`，参考 [cloth-sheet.test.mjs 7–26](https://github.com/azakhary/humanoit/blob/b802c2a8429c640fa871c23e3491e76a5778f9f4/tests/clothing/cloth-sheet.test.mjs#L7-L26) 首例。每帧以原始网格和同一求解器实例更新，沿显示网格中列读取末端坐标。以下数据来自第 600 帧，负数表示越过夹持边垂直线。

| 计算网格 | 节点数 | 弯曲 12 的 Z / mm | 弯曲 95 的 Z / mm | 弯曲 95 的竖向下垂 / mm |
|---|---:|---:|---:|---:|
| 4 × 4 | 25 | 1.38 | 43.43 | 152.53 |
| 8 × 8 | 81 | 0.09 | 3.60 | 160.01 |
| 16 × 16 | 289 | 1.23 | −0.11 | 160.37 |

**如何解读。** 短程和独立长程的 18 个共同采样完全一致。弯曲 95 的三组末 60 帧各自 Z 极差均小于 0.001 mm，网格之间的差异依旧很大。只看是否静止会漏掉这个问题。投影系数、若干跨格约束和首排回正与离散方式有关，是值得单独排查的因素。本轮没有逐项消融，无法指定唯一成因。不能外推到 NeDO、实际面料或所有初始姿态。见 原始剖面 `R6-swatch.json`、重复性与末段统计 `R6-compare.txt`、独立长程脚本 `swatch-long.mjs`。

### C.2　自由纸样在原生求解前丢掉了什么

[loose.js 247–259](https://github.com/azakhary/humanoit/blob/b802c2a8429c640fa871c23e3491e76a5778f9f4/src/clothing/loose.js#L247-L259) 将初始位置、人工固定点和人体送给 [nedo.js 34–114](https://github.com/azakhary/humanoit/blob/b802c2a8429c640fa871c23e3491e76a5778f9f4/src/clothing/nedo.js#L34-L114)。每个焊接粒子取组内首个成员所属区域的物性。忽略褶边覆盖修正时，每点四个数依次为克重、弯曲倍率、面内倍率、阻尼。面内倍率为 `2^(((warp + weft + shear) / 3 − 60) / 40)`。这三个滑块合计相同，倍率就相同。普通面没有把独立二维材料基底作为求解输入传出。

**成对探针。** 用原版 `meshPattern → garmentInput` 构建 120 × 80 mm 的固定尺寸矩形，首边固定，其他约束关闭。关闭自动放码，网格间距 20 mm。以原版 jersey 预设为基线，逐项修改，比较完整序列化请求。人体占位是远离布片的四面体。仅生成输入，未向原生求解服务发出请求。基线采用 `weight=180`、`warp=65`、`weft=45`、`shear=23`、`bend=14`、`damping=35`、`friction=58`、`thickness=1.8`、自碰撞开。见 [wardrobe.js 16–40](https://github.com/azakhary/humanoit/blob/b802c2a8429c640fa871c23e3491e76a5778f9f4/src/clothing/wardrobe.js#L16-L40)、可复核输入 `probe.mjs`、请求摘要 `R3-data.json`。

| 单独改变的因素 | 原生请求是否变化 | 能证实的范围 |
|---|---|---|
| 两方向 65 / 45 互换 | 相同 | 此路径不能区分哪一向更硬 |
| 纬向 45 → 35，同时剪切 23 → 33 | 相同 | 面内拉伸和剪切的组合存在信息损失 |
| 布纹角 0° → 90° | 相同，UV 与 rest2d 改变 | 视觉方向改变没有传成独立的力学方向 |
| 分别改摩擦为 10、厚度为 5 或关闭自碰撞 | 各自相同 | 只说明这些设置没有进入该请求。显示与其他分支仍可能读取 |
| 分别改 warp 为 75、弯曲为 30、克重为 210 或阻尼为 45 | 四项各有改变 | 正对照证明比较能识别有效变化 |

**原生侧也要核对。** 在 `garment.py` 及便携后端，提交的首帧三维位置同时传作初始形和参考形。平面尺寸仍会影响摆位、弹力边等，但这与显式传入每个三角形的无应力二维材料坐标不同。已有贴合造型可能进入参考形，不能用这种结果直接反求成衣松量或压力。见 [garment.py 148–173](https://github.com/azakhary/humanoit/blob/b802c2a8429c640fa871c23e3491e76a5778f9f4/scripts/cloth-bake/garment.py#L148-L173)、[garment_portable.py 149–175](https://github.com/azakhary/humanoit/blob/b802c2a8429c640fa871c23e3491e76a5778f9f4/scripts/cloth-bake/garment_portable.py#L149-L175)、[garment_portable.py 292–315](https://github.com/azakhary/humanoit/blob/b802c2a8429c640fa871c23e3491e76a5778f9f4/scripts/cloth-bake/garment_portable.py#L292-L315)。

物理部分包括惯性、重力、三角形面内变形、铰链弯曲、人体和布间接触。便携后端借助 Warp 计算梯度，再由学习型优化器提出位移，固定点屏蔽更新，按顶点对三角形和边对边候选截断运动。进入下一轮的是实际接受的位移。默认 CUDA 物理路径也可用 CPU 网络，另有可选 CUDA 图路径。见 [garment_portable.py 40–107](https://github.com/azakhary/humanoit/blob/b802c2a8429c640fa871c23e3491e76a5778f9f4/scripts/cloth-bake/garment_portable.py#L40-L107)、[garment_portable.py 207–288](https://github.com/azakhary/humanoit/blob/b802c2a8429c640fa871c23e3491e76a5778f9f4/scripts/cloth-bake/garment_portable.py#L207-L288)、[其固定版本的上游弹性与接触核](https://github.com/eDeveloperOZ/NeDO-Metal/blob/6322482fb651c9f0c5016c982587b8d3acc442a2/src/nedo_metal/two_layers/forces.py)。这说明学习模型承担优化更新，材料参数和接触规则仍需另外定义。

**返回成功有多种含义。** 普通静态纸样使用 300 Hz、每步 5 次更新，每 100 ms 检查自由粒子位移的第 95 百分位，连续三次小于 3 mm 且至少模拟 0.5 秒才提前退出。到 2 秒仍在移动时，可返回后半段移动较小的一帧。这个分支报告步数与残余运动，不能把返回值一概标成平衡。动态则用 50 个姿态、预热和首尾混合。见 [garment.py 285–362](https://github.com/azakhary/humanoit/blob/b802c2a8429c640fa871c23e3491e76a5778f9f4/scripts/cloth-bake/garment.py#L285-L362)、[preview-cloth.js 31–77](https://github.com/azakhary/humanoit/blob/b802c2a8429c640fa871c23e3491e76a5778f9f4/src/motion/preview-cloth.js#L31-L77)。本次运行的 [test_rest.py 20–51](https://github.com/azakhary/humanoit/blob/b802c2a8429c640fa871c23e3491e76a5778f9f4/scripts/cloth-bake/test_rest.py#L20-L51) 用受控位移验证了停止判据，未加载 NeDO 权重。

### C.3　为什么预制服装看上去更合体

特定的夹克、翻领毛衣、圆领针织衫、连帽衫走另一条入口。夹克与翻领毛衣有专用采样和领口约束，另两款按已知裁片边索引建立连接并处理多层。它们保留初始角度，并用分区回复力表达贴合与未建模的连接。这里把两个方向合成各向同性伸长参数，剪切单独映射，摩擦、厚度和自碰撞处理与普通纸样不同。见 [tailored.js 128–149](https://github.com/azakhary/humanoit/blob/b802c2a8429c640fa871c23e3491e76a5778f9f4/src/clothing/tailored.js#L128-L149)、[solve.py 196–249](https://github.com/azakhary/humanoit/blob/b802c2a8429c640fa871c23e3491e76a5778f9f4/scripts/cloth-bake/solve.py#L196-L249)、[pullover.py 124–204](https://github.com/azakhary/humanoit/blob/b802c2a8429c640fa871c23e3491e76a5778f9f4/scripts/cloth-bake/pullover.py#L124-L204)。

值得借的是交付前复核。将代理位移传给高精度几何后，对无手动钉选的结果先按保存精度量化，再看人体交叉、最小间距和最大位移。仅查粒子是否落在体外会漏掉三角形穿人体的情况。动态还需警惕两个合法姿态之间的面翻转。见 [solve.py 286–320](https://github.com/azakhary/humanoit/blob/b802c2a8429c640fa871c23e3491e76a5778f9f4/scripts/cloth-bake/solve.py#L286-L320)、[solve.py 347–404](https://github.com/azakhary/humanoit/blob/b802c2a8429c640fa871c23e3491e76a5778f9f4/scripts/cloth-bake/solve.py#L347-L404)、[test_solve.py 11–17](https://github.com/azakhary/humanoit/blob/b802c2a8429c640fa871c23e3491e76a5778f9f4/scripts/cloth-bake/test_solve.py#L11-L17)、[test_pullover.py 111–178](https://github.com/azakhary/humanoit/blob/b802c2a8429c640fa871c23e3491e76a5778f9f4/scripts/cloth-bake/test_pullover.py#L111-L178)。这些离散检查仍不足以证明任意时刻都无自交。

## 附录 D　可移植的工程做法

**把外观、真实材料记录和预览系数分开。** Humanoit 的 `.zfab` 读取物性数值和部分曲线，保留原始记录，再把若干参数映射到滑块。它不将整条非线性曲线送入上述求解器，也不会导入 KnitScape 的双面 PNG。另一路 `.zmod` 读取有二维边界采样的模块并重建可编辑裁片。KnitScape 的 `CLO贴图/` 是图像与元数据目录，不等同于这两个文件格式。见 [wardrobe-zfab.js 72–129](https://github.com/azakhary/humanoit/blob/b802c2a8429c640fa871c23e3491e76a5778f9f4/src/clothing/wardrobe-zfab.js#L72-L129)、[wardrobe-zmod.js 162–199](https://github.com/azakhary/humanoit/blob/b802c2a8429c640fa871c23e3491e76a5778f9f4/src/clothing/wardrobe-zmod.js#L162-L199)。

**保留织物特征，同时控制远景闪烁。** Humanoit 的羊毛纹理使用圆纱外包络，刷毛针织由固定图案构造，袜类又有独立覆盖和破损逻辑。着色器用屏幕导数估计纹理足迹，再衰减无法分辨的高频细节。KnitScape 可以沿用自有组织和烘焙图，借鉴周期边界、分级过滤、法线基底重建和远近景分离。评估时固定光源，比较近景孔隙、远景平均颜色、斜视闪烁和摩尔纹。不要在已烘焙的线圈上叠加另一套针法。见 [shader-wool.js 3–46](https://github.com/azakhary/humanoit/blob/b802c2a8429c640fa871c23e3491e76a5778f9f4/src/clothing/shader-wool.js#L3-L46)、[shader-textile.js 32–80](https://github.com/azakhary/humanoit/blob/b802c2a8429c640fa871c23e3491e76a5778f9f4/src/clothing/shader-textile.js#L32-L80)、[shader-glsl.js 131–185](https://github.com/azakhary/humanoit/blob/b802c2a8429c640fa871c23e3491e76a5778f9f4/src/clothing/shader-glsl.js#L131-L185)、[knit-surface.js 1–18](https://github.com/azakhary/humanoit/blob/b802c2a8429c640fa871c23e3491e76a5778f9f4/src/clothing/knit-surface.js#L1-L18)。

**明确旧结果何时作废。** Humanoit 把已保存垂坠表示为相对原裁片的位移，浏览器计算缓存另按实际请求、求解版本和后端匹配。服务分两条队列，同一路径串行，取消后待原进程退出再释放。KnitScape 已有出图签名和本机服务。将来如有成衣预览，外观换色只应更新显示用图，几何、实际参与计算的材料、固定边或人体改变才需重算相应垂坠。不能简单复用含颜色的出图签名作为全部力学计算的缓存键。见 [drape.js 29–76](https://github.com/azakhary/humanoit/blob/b802c2a8429c640fa871c23e3491e76a5778f9f4/src/clothing/drape.js#L29-L76)、[solve-cache.js 67–102](https://github.com/azakhary/humanoit/blob/b802c2a8429c640fa871c23e3491e76a5778f9f4/src/clothing/solve-cache.js#L67-L102)、[cloth-bake.mjs 53–144](https://github.com/azakhary/humanoit/blob/b802c2a8429c640fa871c23e3491e76a5778f9f4/services/cloth-bake.mjs#L53-L144)、[fabricBakeInput.js 111–160](https://github.com/newman655200/KnitScape/blob/0b1c43de94715d27efe18a2bf0158456b6f1b36d/src/domain/fabricBakeInput.js#L111-L160)。

**核对导出后的结果。** 普通服装进入 GLB 时，透明度进入底色 A，粗糙度进入 G，AO 单独绑定，法线有回退顺序。专用袜类另烘焙图集，不应当成通用针织导出。编辑器的动态高光、撕裂与布料运动不能由普通静态材质完整表达。若后续评估 GLB，应在独立查看器复核两面、缩放、材质、遮挡和孔隙，不能只看编辑器截图。见 [rig-export.js 145–182](https://github.com/azakhary/humanoit/blob/b802c2a8429c640fa871c23e3491e76a5778f9f4/src/studio/rig-export.js#L145-L182)、[export.js 278–316](https://github.com/azakhary/humanoit/blob/b802c2a8429c640fa871c23e3491e76a5778f9f4/src/clothing/export.js#L278-L316)、[knit-export.js 261–329](https://github.com/azakhary/humanoit/blob/b802c2a8429c640fa871c23e3491e76a5778f9f4/src/clothing/knit-export.js#L261-L329)、[export.js 185–191](https://github.com/azakhary/humanoit/blob/b802c2a8429c640fa871c23e3491e76a5778f9f4/src/app/export.js#L185-L191)。

**把诊断值说清楚。** 普通纸样的应变显示取相邻边中绝对变化最大者，接触显示来自近表面距离。它们可帮助定位变形集中和接近人体的区域。后者没有压力单位，前者也没有按针织横列与纵行分别求应变。见 [loose.js 47–63](https://github.com/azakhary/humanoit/blob/b802c2a8429c640fa871c23e3491e76a5778f9f4/src/clothing/loose.js#L47-L63)。

## 附录 E　什么时候才值得开始悬垂和试衣

**悬垂需要独立标定。** 若目标只到外观，完成样片验收即可停止。若要比较布的软硬，建议选同批、同整理状态的真实布样，记录夹持宽度、自由长度、纵行和横列方向，拍带标尺的侧视轮廓。先在两个方向各做一次悬臂，再做未参与拟合的长度与斜向对照。比较轮廓、自由边位置和网格加密后的变化。若差异大于实物重复测量的不确定度，先查离散模型和边界条件。未测前不设虚构的合格毫米数。

| 物理量 | 推荐记录和来源 | 当前可宣称范围 |
|---|---|---|
| 循环宽高，mm | 出图最终 W/H 及密度来源。按针位数和路数除以相应密度换算 | 软件尺度可信，能否代表成品取决于所给状态和测量 |
| 面密度，g/m² | 同状态布样称量除以面积，或明确为工艺码重及幅宽换算 | 胚布工艺推算不能直接替代整理后实测 |
| 纵行、横列拉伸与回程 | 记录单位宽度载荷 N/m 与应变曲线、方向、预载、循环及回程 | 未知。纱线牵伸倍率和每百针拆纱长度无法直接给出面料本构 |
| 剪切、弯曲 | 记录剪切角与单位宽度载荷、两向悬臂长度和侧面轮廓，另注明反演方法 | 未知。结构松弛的 kb 和预览 bend 都不能当作测得的弯曲刚度 |
| 厚度、摩擦与阻尼 | 测压条件下厚度 mm、接触材料与滑动方向、自由衰减随时间的记录 | 未知。应分别记录物理厚度、数值碰撞间隙和表面位移幅度 |

按 [PROCESS_VALIDATION.md 80–87](https://github.com/newman655200/KnitScape/blob/0b1c43de94715d27efe18a2bf0158456b6f1b36d/docs/PROCESS_VALIDATION.md?plain=1#L80-L87) 保留值、单位、来源、测量或推导方法、可信程度和适用状态。没有数值的项目仍为未知。SOP 的主纱 23 和裸氨纶 8 cm/100 机针来自放松拆纱，倍率 3.0 将后者换算为织造态参考 24。这个过程不能推出成品拉伸曲线。参见 [YARN_LENGTH_CONTRACT.md 9–13](https://github.com/newman655200/KnitScape/blob/0b1c43de94715d27efe18a2bf0158456b6f1b36d/docs/YARN_LENGTH_CONTRACT.md?plain=1#L9-L13)、[fabricBakeInput.js 7–60](https://github.com/newman655200/KnitScape/blob/0b1c43de94715d27efe18a2bf0158456b6f1b36d/src/domain/fabricBakeInput.js#L7-L60)、[fabricBakeInput.js 64–101](https://github.com/newman655200/KnitScape/blob/0b1c43de94715d27efe18a2bf0158456b6f1b36d/src/domain/fabricBakeInput.js#L64-L101)、[lengthSizing.js 120–132](https://github.com/newman655200/KnitScape/blob/0b1c43de94715d27efe18a2bf0158456b6f1b36d/src/fabricGeometry/lengthSizing.js#L120-L132)、[relaxGeometry.js 1–11](https://github.com/newman655200/KnitScape/blob/0b1c43de94715d27efe18a2bf0158456b6f1b36d/src/fabricGeometry/relaxGeometry.js#L1-L11)。

**成衣研究可从两片开始。** 固定一个人体、一个姿态和两块已知纸样，先测侧缝配对、布纹、接缝残差、穿透和边界，再决定是否增加袖窿、领口和动态。样片阶段无需复制数字人编辑、整套衣橱或特定毛衣网格。

## 附录 F　研究版本、复核方式与边界

- **上游**为 [Humanoit 1.4.0，b802c2a](https://github.com/azakhary/humanoit/commit/b802c2a8429c640fa871c23e3491e76a5778f9f4)。完整下载超时后，按固定提交树逐文件读取并核对 Git blob。共校验 333 个文件，含 `src/clothing` 下全部 170 个 JS 文件和 `scripts/cloth-bake` 下全部 17 个文件。重点沿本文列出的入口和调用关系核读，未逐行审计整仓。见清单 `verified-files.json` 和 取材与运行记录 `runs.txt`。
- **本地**为 KnitScape `main` 的 `0b1c43de94715d27efe18a2bf0158456b6f1b36d`。原有 `src/views/fabricTextureWorkbench.js` 换行修改、未跟踪 `PBR/` 均保留。交接仅增加本文，未改功能。KnitScape 的浏览器检查限于第 1.2 节的入口复核，未运行 npm 验证脚本或构建。
- **前期研究运行**为 Node 20.17.0、Python 3.12.13、NumPy 2.5.3。选取的上游测试共 21 项，19 通过、0 失败、2 跳过。JS 布片 5 项 `R1-cloth-sheet.log` · 静态停止 3 项 `R2-rest.log` · 纸样与物性 11 项通过、2 项跳过 `R4-pattern.log`。跳过的是本机 NeDO 收边和用户自带 ZFAB 库。另有 R3 请求探针、R5 六组短程 `R5-swatch.json` 与 R6 六组独立长程 `R6-swatch.json`，均未混入上游测试计数。
- **数值来源**为上游代码、合成样片和本地历史烘焙数据。R3 使用上游 jersey 起始值，克重 180 g/m²，厚度 1.8 mm。R5/R6 用上游单测的 92 g/m²、1 mm 及无量纲预览设置，属于数值夹具，均未测量。位移是模拟坐标换算毫米后的软件读数。未运行完整编辑器、NeDO 权重和 GPU 试衣，未实际导出 GLB 或用实物标定。
- **上游声明**见 [LICENSES.md 1–5](https://github.com/azakhary/humanoit/blob/b802c2a8429c640fa871c23e3491e76a5778f9f4/LICENSES.md?plain=1#L1-L5) 与 [LICENSES.md 50–53](https://github.com/azakhary/humanoit/blob/b802c2a8429c640fa871c23e3491e76a5778f9f4/LICENSES.md?plain=1#L50-L53)。原始编辑器代码为 MIT，布料运行时另行安装。项目固定的 [NeDO Blender 集成](https://github.com/Ni-zav/nedo-blender/blob/50feb2ca5fa6e9c20010ca0a78c32f7b3c757720/THIRD_PARTY_NOTICES.md) 标注 GPL-3.0-or-later，列出的上游组件及 [NeDO-Metal](https://github.com/eDeveloperOZ/NeDO-Metal/blob/6322482fb651c9f0c5016c982587b8d3acc442a2/LICENSE) 另有 Apache-2.0 条款。后续若分发代码、权重或角色资源，按实际选用的组件复核。

**仅从 GitHub 复核的顺序**　先取第 4 节仓库图组和附录 A 的元数据独立重算两个方向的周期，再沿第 1 节的包校验与单预览样例核对输入边界。上游按固定提交，在附录 C.2 对单片分别序列化 `garmentInput(...).input`，比较请求和 UV。在 C.1 为每个组合新建一次 `clothSheet`，初始网格顶点为 `((i−8)×10, 1300, j×10) mm`，i、j 均取 0 到 16，传入求解时转为米。对照第 600 帧的末端和最后 60 帧的范围。复核第一阶段方案无需安装原生试衣后端。

**本地留档**　`C:\Users\liuchen\Documents\KnitScape\archives\humanoit-research-20261228-102239`。H1 至 H3 的启动记录、两次有效检查的页面截图、比较判定和文档核对结果在 `handoff/`。R1 至 R6 的短文件名指归档根目录的原始记录。固定源文件、探针、逐帧数据、完整日志及交互报告留在项目外，未随交接提交。文内列出了评审所需的输入、关键读数、局限和固定版本链接。
