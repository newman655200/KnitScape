# FT-3-0：Blender 出图接入面料纹理页的清点与两项验证

执行日期：2026-12-05（Asia/Shanghai）；开工与实测 HEAD：`6bc9a49f1c7064ea6d8a910fb54dcb74f926f9f9`，父提交 `0cb1f6a9de209f7eff09be2a24679da8a81b8dfc`。任务依据见 [FT3_0_INVENTORY_TASK.md](FT3_0_INVENTORY_TASK.md)，原附件已核验并归档。源码、配置、依赖、public 不改；本轮只交付三份文档。下面按任务书 §2～§4 分节，最后列待架构师裁定项。

归档根：`C:/Users/liuchen/Documents/KnitScape/archives/ft3-blender-page-2026-12-05/FT-3-0/`。§2及§4的渲染证据文件名相对 `render/`；§3包证据相对 `package/`；明确带 browser/ 或根目录脚本名的路径相对归档根。原始命令、JSON、日志、PNG、EXR、包与差异图均留在归档，不进仓库。读码结论引用本 HEAD 的文件与行号；仅被列出的实测确实运行，静态列出的 validate 和 build 本轮未运行。

结论：重复烘焙判读 **D3**；18张PNG中10张有像素差，非零最大原始整数差均为1，容差未自行决定。P1在Node和浏览器可打开，但浏览器另存丢失新字段；P2/P3均因未知资产条目拒绝，P3没有走到能力校验。400 px/mm两面六类贴图合计 **7,456,858 bytes**；两次“导出+Blender”墙钟分别 **207.238725 / 274.577052 秒**。这些都是当前SOP小单元的两次实测，不构成通用性能或重复性保证。

## 2. 验证一：Blender 命令行连续出图比较

### 2.1 实测：环境、命令和运行顺序

HEAD 6bc9a49f1c7064ea6d8a910fb54dcb74f926f9f9。HP OMEN by HP Gaming Laptop 16-k0xxx，Intel Core i5-12500H（12核16逻辑），物理内存16,829,026,304 bytes；Windows 11家庭版中文版10.0.26300。NVIDIA GeForce RTX 3060 Laptop GPU，驱动610.91（Windows驱动32.0.16.1091），6144 MiB专用显存。Node v20.17.0。Blender D:/blender/blender-5.0.0-windows-x64/blender.exe，5.0.0（a37564c4df7a），两次实际设备均GPU/OPTIX。证据 environment.json、nvidia-smi.txt、B1/metadata.json、B2/metadata.json。

运行器 run.mjs 使用 Node spawn 参数数组、windowsHide=true，导出经本机npm-cli运行 npm run export:structure-centerlines -- --case reference --kb 0.002 --out <A>；Blender完整参数均为 -b --factory-startup --python-exit-code 1 -P tools/blender/bake_knit_texture.py -- --in <A1> --out <B> --px-per-mm 400 --samples 256 --device GPU。cwd 为仓库。每次新进程，串行运行；命令、PID、UTC起止、退出码、墙钟秒都在 <run>.run.json，stdout/stderr原始字节分别保存为 <run>.stdout.log、<run>.stderr.log。20分钟超时器准备为 taskkill /PID <pid> /T /F；A1/A2/B1/B2均一次成功，未重试、未超时、未切CPU。E2另计为一次按计划中断。A1.decision.txt、A-comparison.json、B1.decision.txt、B-comparison.json是启动后续运行前分别落盘的判定。

|运行|PID|UTC开始|UTC结束|墙钟s|状态|
|---|---:|---|---|---:|---|
|A1|19976|2026-12-05T12:05:30.712Z|2026-12-05T12:08:00.366Z|149.653780|success，exit 0|
|A2|31004|2026-12-05T12:08:27.982Z|2026-12-05T12:12:08.136Z|220.152056|success，exit 0|
|B1|26976|2026-12-05T12:12:32.591Z|2026-12-05T12:13:30.178Z|57.584945|success，exit 0|
|B2|2312|2026-12-05T12:14:04.843Z|2026-12-05T12:14:59.269Z|54.424996|success，exit 0|

### 2.2 实测：A1/A2 导出与 BL-0 对照

- structure.json: A1 98f7ff92ba0962024104038f82aa5eb2da79b1399eb98fbb0271e9aba4add72c; A2 6dcb54e8e96a29bb0a6fa820ce732b340db5084cdd3f521b90708a5e8c385ccc; 字节不同。
- yarn-1793283489150_ambientOcclusion.png: A1 7f88e1a7a14a4f49c6b9e070a7e90f6b857e0798a5b8e410f094115b09ea3822; A2 7f88e1a7a14a4f49c6b9e070a7e90f6b857e0798a5b8e410f094115b09ea3822; 字节相同。
- yarn-1793283489150_baseColor.png: A1 8f27aa81756999e855560834f5df4d8e73eb989b4b54902d0f1ce25961573a61; A2 8f27aa81756999e855560834f5df4d8e73eb989b4b54902d0f1ce25961573a61; 字节相同。
- yarn-1793283489150_normal.png: A1 f9bc3c3a54ee329c9cff25dcbc33144da08f555e74f984c6c32ef232880a610a; A2 f9bc3c3a54ee329c9cff25dcbc33144da08f555e74f984c6c32ef232880a610a; 字节相同。
- yarn-1793283489150_roughness.png: A1 5cb6ce14ee01a944998867d437af632a1f86a645a753ea23d5131181189185f8; A2 5cb6ce14ee01a944998867d437af632a1f86a645a753ea23d5131181189185f8; 字节相同。
- yarn-1793283489292_ambientOcclusion.png: A1 510291f4d17c1095857043e32037d5e2ecd70d7344ed69de231bf26ad645bc7f; A2 510291f4d17c1095857043e32037d5e2ecd70d7344ed69de231bf26ad645bc7f; 字节相同。
- yarn-1793283489292_baseColor.png: A1 8e60fe142b09480ffb939b204676d54635daf6927c0431b95717ee4692a41815; A2 8e60fe142b09480ffb939b204676d54635daf6927c0431b95717ee4692a41815; 字节相同。
- yarn-1793283489292_normal.png: A1 910ffc783348a026de482a8cc499eec67747743c77f64038af6607b08a7c35e0; A2 910ffc783348a026de482a8cc499eec67747743c77f64038af6607b08a7c35e0; 字节相同。
- yarn-1793283489292_roughness.png: A1 b60532eed120ded1b37deaf69f767ca3f3cc5ed90f49e5ccd1312effa34cfa9e; A2 b60532eed120ded1b37deaf69f767ca3f3cc5ed90f49e5ccd1312effa34cfa9e; 字节相同。

A1/A2 JSON不同路径：$.source.generatedAt: "2026-12-05T12:07:46.282Z" → "2026-12-05T12:11:54.690Z"。扫描PNG 8/8相同。BL-0原始structure SHA-256=1c66d9da3e3ec8a2267e43bfaf4bbe202636492bcfca779441da8645abb2a2d3；与A1不同的JSON路径如下，除这些来源标记外数据相同：

- $.source.repositoryCommit: "3727051db10122432a1f4953a91a82476f9be816" → "6bc9a49f1c7064ea6d8a910fb54dcb74f926f9f9"。
- $.source.generatedAt: "2026-12-04T02:25:27.183Z" → "2026-12-05T12:07:46.282Z"。
- $.source.generatorVersion: "3727051db10122432a1f4953a91a82476f9be816-dirty" → "6bc9a49f1c7064ea6d8a910fb54dcb74f926f9f9-dirty"。

读码：scripts/export-structure-centerlines.mjs:164–170 每次写repositoryCommit、generatedAt、generatorVersion，故当前HEAD与BL-0文件hash不同不能直接判为几何改变；:115–140 复制原始扫描字节并写JSON。两次均16条曲线/49,856采样点，rhoSeg=0.9546654386857909、rhoOwn=0.9622414378054671、最大段应变0.0641773874428365、stopCondition=null。

### 2.3 实测：B1/B2 逐文件、像素和 metadata

PNG分项=D3；严格D1的“metadata仅时间/耗时不同”条件=false。存在像素差，FT-3-1容差交架构师按统计裁定。

全部31个输出（包含_render里的12个EXR）的双侧SHA-256、字节长度与相同判定在 B-comparison.json 的 files 数组，以下逐个列文件大小与hash结果。EXR只作逐文件字节比较，PNG全数解码（即使字节相同也计算0差）检查位深/通道/尺寸并统计：

|B1相对路径|B1 bytes|B2 bytes|SHA-256相同|
|---|---:|---:|---|
|_render/technicalBack/ao/channelImage.exr|1189352|1189352|false|
|_render/technicalBack/baseColor/channelImage.exr|5957115|5957114|false|
|_render/technicalBack/height/channelImage.exr|2056197|2056220|false|
|_render/technicalBack/normal/channelImage.exr|5960083|5959971|false|
|_render/technicalBack/opacity/channelImage.exr|39363|39363|false|
|_render/technicalBack/roughness/channelImage.exr|2063714|2063700|false|
|_render/technicalFace/ao/channelImage.exr|1177481|1177481|false|
|_render/technicalFace/baseColor/channelImage.exr|5966760|5966896|false|
|_render/technicalFace/height/channelImage.exr|2052137|2052102|false|
|_render/technicalFace/normal/channelImage.exr|5973829|5974041|false|
|_render/technicalFace/opacity/channelImage.exr|39279|39279|false|
|_render/technicalFace/roughness/channelImage.exr|2061926|2061887|false|
|metadata.json|18485|18486|false|
|technicalBack_ao.png|391975|391975|true|
|technicalBack_baseColor.png|599537|599533|false|
|technicalBack_classId.png|13586|13586|true|
|technicalBack_height.png|966841|966822|false|
|technicalBack_normal.png|1492781|1492782|false|
|technicalBack_normalDirectX.png|1496594|1496593|false|
|technicalBack_opacity.png|10075|10075|true|
|technicalBack_roughness.png|309678|309677|false|
|technicalBack_yarnId.png|22359|22359|true|
|technicalFace_ao.png|374426|374426|true|
|technicalFace_baseColor.png|535244|535243|false|
|technicalFace_classId.png|18158|18158|true|
|technicalFace_height.png|956719|956701|false|
|technicalFace_normal.png|1502837|1502834|false|
|technicalFace_normalDirectX.png|1504792|1504790|false|
|technicalFace_opacity.png|10083|10083|true|
|technicalFace_roughness.png|306662|306660|false|
|technicalFace_yarnId.png|17747|17747|true|

|PNG|位深/通道|不同像素数/占比|各通道max绝对差|各通道mean绝对差|
|---|---|---|---|---|
|technicalBack_ao.png|8/1|0/0.000000000%|0|0.000000000000|
|technicalBack_baseColor.png|8/3|17/0.003339541%|1, 1, 1|0.000009822179, 0.000015715487, 0.000007857743|
|technicalBack_classId.png|8/1|0/0.000000000%|0|0.000000000000|
|technicalBack_height.png|16/1|2241/0.440230075%|1|0.004402300747|
|technicalBack_normal.png|8/3|31/0.006089751%|1, 1, 1|0.000017679923, 0.000005893308, 0.000037324281|
|technicalBack_normalDirectX.png|8/3|31/0.006089751%|1, 1, 1|0.000017679923, 0.000005893308, 0.000037324281|
|technicalBack_opacity.png|8/1|0/0.000000000%|0|0.000000000000|
|technicalBack_roughness.png|8/1|2/0.000392887%|1|0.000003928872|
|technicalBack_yarnId.png|8/1|0/0.000000000%|0|0.000000000000|
|technicalFace_ao.png|8/1|0/0.000000000%|0|0.000000000000|
|technicalFace_baseColor.png|8/3|11/0.002160879%|1, 1, 1|0.000001964436, 0.000005893308, 0.000013751051|
|technicalFace_classId.png|8/1|0/0.000000000%|0|0.000000000000|
|technicalFace_height.png|16/1|3737/0.734109678%|1|0.007341096784|
|technicalFace_normal.png|8/3|25/0.004911090%|1, 1, 1|0.000017679923, 0.000007857743, 0.000023573230|
|technicalFace_normalDirectX.png|8/3|25/0.004911090%|1, 1, 1|0.000017679923, 0.000007857743, 0.000023573230|
|technicalFace_opacity.png|8/1|0/0.000000000%|0|0.000000000000|
|technicalFace_roughness.png|8/1|5/0.000982218%|1|0.000009822179|
|technicalFace_yarnId.png|8/1|0/0.000000000%|0|0.000000000000|

每图708×719=509,052像素；8位差以0…255、height 16位差以0…65535原始整数为单位，无容差，平均绝对差分母为全图像素。ID图已单独报不同像素数。

metadata JSON差异（键/两值完整见B-comparison.json）：

|分类|键|B1|B2|
|---|---|---|---|
|time/duration|$.timing.sceneBuildSeconds|20.531037599997944|20.473438600005466|
|time/duration|$.timing.totalSeconds|53.92177129999618|53.297742700000526|
|time/duration|$.faces.technicalFace.renderGroup.seconds|8.94414730000426|8.120265299992752|
|other: measured memory|$.faces.technicalFace.renderGroup.peakProcessMemoryBytes|5965684736|5935415296|
|time/duration|$.faces.technicalFace.idRayCastSeconds|6.531711200004793|7.064449999990757|
|time/duration|$.faces.technicalFace.channelTimings.ao.encodeSeconds|0.06556709999858867|0.05450779999955557|
|other: measured memory|$.faces.technicalFace.channelTimings.ao.peakProcessMemoryBytes|5965684736|5935415296|
|time/duration|$.faces.technicalFace.channelTimings.baseColor.encodeSeconds|0.18158370000310242|0.1755637000023853|
|other: measured memory|$.faces.technicalFace.channelTimings.baseColor.peakProcessMemoryBytes|5965684736|5935415296|
|time/duration|$.faces.technicalFace.channelTimings.height.encodeSeconds|0.06682120000186842|0.06606660000397824|
|other: measured memory|$.faces.technicalFace.channelTimings.height.peakProcessMemoryBytes|5965684736|5935415296|
|time/duration|$.faces.technicalFace.channelTimings.normalDirectX.encodeSeconds|0.046937399994931184|0.044064600006095134|
|other: measured memory|$.faces.technicalFace.channelTimings.normalDirectX.peakProcessMemoryBytes|5965684736|5935415296|
|time/duration|$.faces.technicalFace.channelTimings.normal.encodeSeconds|0.12202239999896847|0.11677849998523016|
|other: measured memory|$.faces.technicalFace.channelTimings.normal.peakProcessMemoryBytes|5965684736|5935415296|
|time/duration|$.faces.technicalFace.channelTimings.opacity.encodeSeconds|0.004784399992786348|0.00499820000550244|
|other: measured memory|$.faces.technicalFace.channelTimings.opacity.peakProcessMemoryBytes|5965684736|5935415296|
|time/duration|$.faces.technicalFace.channelTimings.roughness.encodeSeconds|0.05593380000209436|0.051296000005095266|
|other: measured memory|$.faces.technicalFace.channelTimings.roughness.peakProcessMemoryBytes|5965684736|5935415296|
|time/duration|$.faces.technicalFace.channelTimings.yarnId.encodeSeconds|0.006291300000157207|0.005606099992292002|
|other: measured memory|$.faces.technicalFace.channelTimings.yarnId.peakProcessMemoryBytes|5965684736|5935415296|
|time/duration|$.faces.technicalFace.channelTimings.classId.encodeSeconds|0.007404600008158013|0.005911100000957958|
|other: measured memory|$.faces.technicalFace.channelTimings.classId.peakProcessMemoryBytes|5965684736|5935415296|
|time/duration|$.faces.technicalFace.totalSeconds|16.05609050000203|15.724850699989474|
|time/duration|$.faces.technicalBack.renderGroup.seconds|9.35083750000922|9.152356299993698|
|other: measured memory|$.faces.technicalBack.renderGroup.peakProcessMemoryBytes|7043932160|6945951744|
|time/duration|$.faces.technicalBack.idRayCastSeconds|5.975133100000676|5.948951799990027|
|time/duration|$.faces.technicalBack.channelTimings.ao.encodeSeconds|0.05723720000241883|0.05303239999921061|
|other: measured memory|$.faces.technicalBack.channelTimings.ao.peakProcessMemoryBytes|7043932160|6945951744|
|time/duration|$.faces.technicalBack.channelTimings.baseColor.encodeSeconds|0.1770879999967292|0.1769951000023866|
|other: measured memory|$.faces.technicalBack.channelTimings.baseColor.peakProcessMemoryBytes|7043932160|6945951744|
|time/duration|$.faces.technicalBack.channelTimings.height.encodeSeconds|0.06835819999105297|0.06978710000112187|
|other: measured memory|$.faces.technicalBack.channelTimings.height.peakProcessMemoryBytes|7043932160|6945951744|
|time/duration|$.faces.technicalBack.channelTimings.normalDirectX.encodeSeconds|0.04205240000737831|0.04150800000934396|
|other: measured memory|$.faces.technicalBack.channelTimings.normalDirectX.peakProcessMemoryBytes|7043932160|6945951744|
|time/duration|$.faces.technicalBack.channelTimings.normal.encodeSeconds|0.12100069998996332|0.12024059999384917|
|other: measured memory|$.faces.technicalBack.channelTimings.normal.peakProcessMemoryBytes|7043932160|6945951744|
|time/duration|$.faces.technicalBack.channelTimings.opacity.encodeSeconds|0.004531599988695234|0.003986100011388771|
|other: measured memory|$.faces.technicalBack.channelTimings.opacity.peakProcessMemoryBytes|7043932160|6945951744|
|time/duration|$.faces.technicalBack.channelTimings.roughness.encodeSeconds|0.06319490000896621|0.06306710001081228|
|other: measured memory|$.faces.technicalBack.channelTimings.roughness.peakProcessMemoryBytes|7043932160|6945951744|
|time/duration|$.faces.technicalBack.channelTimings.yarnId.encodeSeconds|0.007576599993626587|0.006879799999296665|
|other: measured memory|$.faces.technicalBack.channelTimings.yarnId.peakProcessMemoryBytes|7043932160|6945951744|
|time/duration|$.faces.technicalBack.channelTimings.classId.encodeSeconds|0.005377599998610094|0.0052204000094207|
|other: measured memory|$.faces.technicalBack.channelTimings.classId.peakProcessMemoryBytes|7043932160|6945951744|
|time/duration|$.faces.technicalBack.totalSeconds|17.19023720000405|16.96476519999851|
|other: measured memory|$.peakProcessMemoryBytes|7043932160|6945951744|

最大差图（按各图位深归一化后的最大通道绝对差排名）：technicalBack_baseColor.png。差值灰度图largest-difference-scaled.png、二值位置图largest-difference-mask.png；统计 {"name":"technicalBack_baseColor.png","ranking":"maximum absolute difference / full-scale per bit depth","pixels":{"width":708,"height":719,"channels":3,"bitDepth":8,"differentPixels":17,"differentPixelRatio":0.00003339540950629798,"channelMaxAbsoluteDifference":[1,1,1],"channelMeanAbsoluteDifference":[0.000009822179266558229,0.000015715486826493168,0.000007857743413246584],"normalizedMax":0.00392156862745098},"display":"gray 0=equal,255=max difference; per-pixel maximum channel difference scaled linearly","nearIdEdge3x3":3,"nearGapEdge3x3":0,"partialOpacity":0,"interior":14,"borderBands10Pixels":{"top":0,"bottom":0,"left":0,"right":0}}。3×3邻域采用周期边界，nearIdEdge表示邻域ID变化、nearGapEdge表示背景/纱线转换、partialOpacity表示0<opacity<255。这些标签可重叠，不是因果归因。

读码：tools/blender/bake_knit_texture.py:211–212 固定seed=0，关闭降噪和自适应采样；:193–205 GPU先尝试OPTIX/CUDA/HIP/METAL/ONEAPI，不可用会报错，非静默CPU；:336–426 每面共用一次Cycles，通道是提取/编码时间；:47–58 操作系统进程峰值内存，:482–484明确不含独立GPU显存。PNG decoder复用 scripts/lib/fabric-texture-png.mjs:16，可保留灰度16位；并未用8位转换比较height。

### 2.4 实测：差异图和空间分布

所有10张非零差PNG的**原始整数最大绝对差并列为1**，不存在唯一最大图；按各图位深满量程归一化后，8张8位图并列为1/255，2张height为1/65535。主差异图在归一化并列图中按文件名字典序取technicalBack_baseColor.png。largest-difference-scaled.png将原始1放大至255显示；largest-difference-mask.png标同一17像素，不放大差异像素的空间尺寸。执行者已打开检查，见散布的孤立单像素点，无成片孔边集中。

按3×3周期邻域的ID变化识别纱线边缘，反面baseColor的17差异像素中：3在ID边缘、14在内部、0在空隙边缘、0为部分覆盖；四象限分别5/2/5/5，四边10像素带均为0。差异没有集中在空隙边缘。两面都有差异，不能称只发生于反面。

补充保存technicalFace_height_difference_mask.png与technicalBack_height_difference_mask.png，因为height的不同像素数最多。正面3737差异像素中245在ID边缘、29在空隙边缘、28为部分覆盖、3492在ID内部；四象限903/988/928/918。反面2241中279在ID边缘、7在空隙边缘、7为部分覆盖、1962在内部；四象限522/599/632/488。执行者已打开正面height mask，见分散单像素斑点，分布覆盖四个象限，与计数一致；这些结果不支持“差异集中在纱线/空隙边缘”的说法。分组可重叠，未声称确定浮点非确定性机制。全图及所有有差PNG的分布在spatial-diagnostics.json，附原始整数/归一化并列名单。补充分析没有启动新烘焙。

### 2.5 运行记录补充与内存口径

正式导出A1/A2、烘焙B1/B2均第一次成功；E1成功，E2为一次计划中断，全部见runs.jsonl。只读汇总脚本summarize.mjs首次执行有模板字符串终止符语法错误（未启动导出/烘焙、未改正式产物）；随后用node --check复现并保留report-helper-initial-syntax-error.log，修正外部脚本后生成外部汇总稿和measurements.json。这两次辅助失败与正式运行分开记录，不计作B1/B2失败/重试。除此之外，PATH shim的--version exit1是查找验证结果，保留blender-discovery.json，不是正式Blender烘焙失败。环境记录的绝对路径--version及E1均成功。
内存口径补充：A1/A2峰值来自导出器process.resourceUsage().maxRSS（scripts/export-structure-centerlines.mjs:177，原字段KiB，表中/1024换成MiB），不是npm启动器RSS；B1/B2来自Blender调用Windows GetProcessMemoryInfo的PeakWorkingSetSize（tools/blender/bake_knit_texture.py:47–61，原字段bytes）。E1/E2没有输出此峰值字段，也未另外采样，峰值内存为未知，不以B1/B2的峰值代填。

## 3. 验证二：当前版本读取带新字段的项目包

### 3.1 实测：基线、原包及制作方法

实测代码 HEAD `6bc9a49f1c7064ea6d8a910fb54dcb74f926f9f9`。运行 `git diff --stat e61e16a HEAD -- src/` 无输出：本轮 HEAD 的 `src/` 与 ui-preview 来源 e61e16a 相同。开工已跟踪文件无改动；只有任务书附件未跟踪。本轮未执行 npm 安装或源码测试套件。

外部目录：`C:\Users\liuchen\Documents\KnitScape\archives\ft3-blender-page-2026-12-05\FT-3-0\package\`。`package-trials.mjs` 是唯一项目包制作 / Node 调用 / 另存比较启动器，Node 从仓库现有 node_modules 解析 zip.js，直接 import 当前 `src/actions/projectPackage.js`，没有加载旧构建。

原包 `public/current-SOP.knitscape` SHA-256 `5d63412da9ca4b8e95961d713af41beb614f27b6cc3647030861968b62cb6fb4`，1,328,982 bytes，11 entries。每个包的 SHA-256、每个解压 entry 的 SHA-256 与大小在 `source-manifest.json`、`P1-manifest.json`、`P2-manifest.json`、`P3-manifest.json`。比较基于解压后的字节，不要求整个重封装 ZIP 的元数据相同。所有项目包试验操作时间、参数、返回值逐次追加到 `trial-journal.jsonl`；如启动器失败会有 toolFailure 记录，本轮为0。Node v20.17.0，前置检查证据 `preflight.json`。

### 3.2 实测：P1 Node 读取与浏览器另存包比较

P1 SHA-256 `27b03974ff0a1044e05f5ab7697b56559b16420d44aecb4ba6cc52e7a14f8560`，1,329,495 bytes，11 entries；除了 project.json，原包10个资产逐字节一致，没有新增 entry。project.json 顶层新增 `fabricTextureBake`，含 `inputSignature`、`unitWidthMm` / `unitHeightMm`、`pxPerMm`、两面 `heightRangeMm`、`geometryReportSummary` 和 `generatedAt`。`exampleOnly: true` 和英文 note 明确标记所有数字只是虚构兼容性样例，不是实测或推导物性。

2026-12-05T12:06:14.673Z 启动 `node package-trials.mjs read P1`：成功；返回 project 保留 `fabricTextureBake`；version 3；requiredCapabilities 仍只有 `relaxed-yarn-length-with-draft-v1`。tracks 四行 `KKKKKKTT`、`KKKKTTKK`、`KKTTKKKK`、`TTKKKKKK`。错误类型 / code / message：不适用（成功）。证据 `P1-node-result.json` 与 journal。

实测浏览器（详见§3.4）：全新上下文、真实任务栏导入成功，SOP 4×8、16/16收敛；无导入弹窗、无pageerror；控制台有开发模式 Lit warning 和1条404资源错误（见 `../browser/P1-run1/` 完整trace，以浏览器报告原文为准）。

对从真实“导出”保存的 `../browser/P1-run1/P1-resaved.knitscape`，项目包验证在 2026-12-05T12:08:45.978Z 读取比较：**fabricTextureBake 已丢失**。另存包 SHA-256 `573ac59fa0f1d3a21e633a786ad8d6dd025df77b958215a4a6ce99b746701c94`，1,329,128 bytes，11 entries；project.json 17,732 bytes，SHA-256 `4492f55404fbab3f5b4d5df72dea2d1253de8a6706a4404cc19f03cb62579eb9`。10个原纱线资产全部逐字节相同。JSON语义差异只有：

- 删除顶层 fabricTextureBake。
- repeats[0].bitmap 从4×4、16个0重建为1×1、[0]；对应 `exporters.js:13–14` 兼容外壳，不是Cam变化。
- 原本不存在的 knittabilitySettings 被补为 machine 的 trackCount / needleCount / feederCount 与 limits 的 maxConsecutiveTucks / maxHeldCourses / maxFloatNeedles 全null；对应 `importers.js:75` 与 `projectPackage.js:48` 规范化。

其余字段（包括4×8 Cam与feed、排针、Gauge、version3与relaxed能力）无JSON语义变化。完整逐路径diff与两包各entry hash见 `P1-browser-resave-comparison.json`。这项比较完成并记录后，才继续后续包验证。

### 3.3 实测：P2/P3 Node 读取及预期差异

确认 B1 全部成功、exit0 后，于 2026-12-05T12:14:00.819Z 制作 P2，使用实际 B1 的两面 baseColor，没有fallback。

| 包 | SHA-256 | 大小 | entries | Node调用开始 UTC | 实际结果 |
| --- | --- | ---: | ---: | --- | --- |
| P2 | `f40cd9e36a1961df9fe38cc845b48947024926d935d0ed57e1a71d2dae2419cb` | 2,464,660 bytes | 13 | 2026-12-05T12:14:09.894Z | TypeError；无code；message原文 `Invalid project asset entry.` |
| P3 | `971beac25406491798c4f50440864630ebebe614b9f4228fb9999b934a897e1c` | 2,464,685 bytes | 13 | 2026-12-05T12:14:29.481Z | TypeError；无code；message原文 `Invalid project asset entry.` |

P2 仅在 P1 新增以下两条目，P1原11个entry（含project.json）全部逐字节不变：

- `fabricTexture/technicalFace_baseColor.png`，535,244 bytes，SHA-256 `9581514a14f98529c898d62ad634220e1724eb91f09b12b307fe8f2bf9c38952`，来源 `../render/B1/technicalFace_baseColor.png`。
- `fabricTexture/technicalBack_baseColor.png`，599,537 bytes，SHA-256 `04e74f319d7abe24296964d17be19101969d287e3ea8ebc0f0c778256c425252`，来源 `../render/B1/technicalBack_baseColor.png`。

先记录 P2 Node 拒绝结果与来源分支，再于 2026-12-05T12:14:21.548Z 制作 P3。P3 仅在 P2 的 requiredCapabilities 末尾追加 `fabric-texture-bake-v1`，保留 version3 和原 `relaxed-yarn-length-with-draft-v1`；12个非manifest entries逐字节不变，无新增 / 删除entry。project.json 18,124 bytes，SHA-256 `e3f8218ca64869e66fe372bc63a88af277595d1384177765231a4c9e445b1824`。

两次Node错误栈均落在 `src/actions/projectPackage.js:178:15`，详细错误name / code / message / stack分别在 `P2-node-result.json` 与 `P3-node-result.json`；code原对象不存在，记录器以null表示。**P3 与任务书读码预期不符：没有显示 Unsupported project capability.，先在未知资产条目检查被拒绝。** 能力校验在 `:189` 才发生，本次未进入。这里保留任务规定的P3（含两图）不改造另一个包来得到预设错误。

P2/P3浏览器实测见§3.4：均未打开，提示同为 Invalid project asset entry.。

### 3.4 实测：真实浏览器导入与 P1 另存

浏览器试验使用本 HEAD 的 Vite 开发服务器，http://127.0.0.1:5173/index.html；Microsoft Edge 158.0.4370.45，headless，1600×1000，deviceScaleFactor=1，zh-CN。使用本机已有 Playwright，每个 P1/P2/P3 都启动全新浏览器及上下文，通过真实任务栏“导入”的文件选择器上传包，不注入应用 state；P1 再通过真实“导出 → KnitScape 项目”下载另存包。临时启动器 start-test-server.mjs / browser-package-trial.mjs、Vite cache、trace、截图、测试包均在归档根，没有安装依赖。

等待判据同时覆盖 document.readyState=complete、所有 data-pending 均非 true、没有 .ios-final-updating、出现导入格子或捕获到失败提示，以及 body 文本、格子、输入值、pending 状态持续静止至少1200ms；静止后另核验三角为4行各8格。P1导入前格子为0行，导入后为4×8，故不以初始 pending=false 作为成功。最终 DOM 显示16/16收敛；已人工查看截图复核三角和读数。P2/P3均未打开，仍是新上下文的空项目；“原项目已保留”是提示原文，未额外测试一个已有非空项目的保留。

| 包 | 运行次数 | SOP 4×8 打开 | 导入后等待 / 静止 ms | 弹窗原文 | pageerror / requestfailed |
| --- | ---: | --- | --- | --- | --- |
| P1 | 1 | 是，4行各8格，16/16收敛 | 3077 / 1395（14次采样） | 无 | 0 / 0 |
| P2 | 1 | 否，仍0行 | 1752 / 1305（9次采样） | 下列两行 | 0 / 0 |
| P3 | 1 | 否，仍0行 | 1749 / 1305（9次采样） | 下列两行 | 0 / 0 |

P2、P3 提示完全相同，逐字为：

```text
打开项目失败，原项目已保留。
Invalid project asset entry.
```

三次控制台均有 Vite connecting/connected debug、Lit 开发模式 warning，以及一条 favicon.ico 的404资源错误。warning 原文为 `Lit is in dev mode. Not recommended for production! See https://lit.dev/msg/dev-mode for more information.`；error 原文为 `Failed to load resource: the server responded with a status of 404 (Not Found)`，URL为 http://127.0.0.1:5173/favicon.ico。没有隐去该控制台错误；它不是导入失败抛栈。P1日志最初未保存 console location，已从原 trace 对应事件确认favicon URL；其后仅增强记录器的location字段，没有改变等待/操作逻辑，也没有重跑P1。

P1真实另存一次，fabricTextureBake 丢失，完整包 hash、entry 保持与其余 JSON 差异见 §3.2。浏览器三次均完成，无试验工具失败、中断或重试。P1结果已判定后才继续后续包；P2/P3浏览器运行在 B1/B2/E2 完成后，且先保存P2判定再启动P3。证据：browser/P1-run1、P2-run1、P3-run1 各自 result.json / trace.zip / after-import.png / after-import.txt；browser-P1-observation.txt、browser-P2-decision.txt、browser-P3-decision.txt、browser-P1-run1.log 至 browser-P3-run1.log；P1另存包在 browser/P1-run1/P1-resaved.knitscape。以下 §3.5～§3.7 为静态读码，未将它们当作额外浏览器验证。

### 3.5 读码：现有 codec 与 UI 行为

1. `src/actions/projectPackage.js:11–15` 定义持久化字段白名单和唯一已知能力。未知顶层字段不在必填检查范围：`:111–114` 只检查已有必填字段存在；`:188–215` 解析后原 project 被返回，所以读取可保留未知顶层字段，但不代表应用 state 或另存保留。
2. `src/actions/projectPackage.js:173–179` 先枚举所有非目录 entry，仅接受 project.json 与 `assets/yarn/<id>/<受支持PBR槽>[.original]`；未知非目录 entry 抛 `TypeError: Invalid project asset entry.`。目录 entry 被 `:175` 跳过，因此“拒绝所有未知条目”精确说法应是“拒绝未知非目录条目”。重复文件名 / encrypted 也在同处分支拒绝。
3. `src/actions/projectPackage.js:188–190` 在 entry 检查之后才解析 project.json、调用能力校验。P3 保留 P2 新 entry，因此其实际先失败于哪一分支需按实测记录；不能仅凭能力校验预测 P3 显示 `Unsupported project capability.`。
4. `src/actions/projectPackage.js:25–39`：带格式 / 版本或 packageRequired 时只支持 knitscape version 2/3；requiredCapabilities 必须数组，且每项只能为 `relaxed-yarn-length-with-draft-v1`，否则抛 `TypeError: Unsupported project capability.`。`:37–39` 将 `needsRelaxedLength || version === 3 || capabilities.length` 与 version 3 + relaxed能力绑定，错误原文 `Project requires version 3 and the relaxed yarn length capability.`。因此即使未来只把新能力加入白名单，没有“实测 × 牵伸”输入但只声明新能力的项目仍会被这个后续分支拒绝。现状中仅声明新能力会更早被 `:31–33` 拒绝。
5. `src/actions/projectPackage.js:44–59` 另存先按白名单 structuredClone，只根据 relaxedWithDraft 纱线生成 version 3 + 单项 relaxed 能力；不会转存未知 `fabricTextureBake` 或传入的新能力列表。`:123–145` 只收集 yarnLibrary 的 PBR 资产并写项目与这些资产，不会保留未引用的原 ZIP entry。
6. `src/actions/importers.js:93–112` 通过扩展名 / MIME 选择 codec 或直接 JSON，再调用 loadJSON；`:20–49` 和 `:73–89` 仅将明确机器 / library / gauge / knittability /预览尺寸字段 dispatch 入 state。未知顶层字段即使经 codec 返回，也不进入应用 state。`:138–139` 用本地化导入失败文本加换行和 error.message 提示；此 catch 不主动 console.error。
7. `src/actions/exporters.js:7–24` getProjectData 从 state 捕获固定字段，重建 repeats / yarnPalette / yarnSequence / yarnPlies 兼容外壳，再交 prepareProjectForSave；`:27–40` downloadProject 调 codec 写 pattern.knitscape。因此另存时不仅可能丢新字段，原包历史设计外壳也可能重建，必须把本轮浏览器实测字段 diff 单列，不能归因于 FT-3 样例。

### 3.6 读码：全部项目包入口

搜索证据 `package-reader-search.txt`；核心文件带行号快照为 `source-*.txt`。以下代码行为来自静态阅读，不冒充每条入口均已实测。静态扫描同时查 read/create codec、loadProjectFile、loadStructureTextureInput、readGeometryProject、ZipReader / ZipWriter / unzip / zipfile / AdmZip，另补 `downloadProject` / `uploadFile` UI间接入口。非项目包的纹理 ZIP、structure.json、geometry.gz 不计为项目包读写。表中“未知entry拒绝”特指如本轮 fabricTexture/... 这样不符合白名单路径的非目录entry；符合assets/yarn路径但没有manifest引用的孤立entry可以通过入口枚举，之后另存也不会被收集。它们与本轮新增FT-3路径不是同一情况 (`projectPackage.js:173–185,195–214,123–145`)。

#### 应用入口

| 文件与行号 | 读写方式 | 未知顶层字段 | 未知非目录 entry |
| --- | --- | --- | --- |
| `src/actions/projectPackage.js:117,159` | 生产 codec，读取 / 创建项目包 | read 返回保留；create白名单丢弃 | read拒绝；create仅生成已知 yarn PBR entries |
| `src/actions/importers.js:58,93,99,129,137` | 文件导入 → codec → loadJSON | codec返回后不进入state；裸JSON也仅取指定字段 | `.knitscape` / ZIP经codec拒绝 |
| `src/actions/exporters.js:7,27,32` | state快照 → codec写包 | 固定快照 + codec白名单均不保留 | 不接收旧包entries，只写当前受支持资产 |
| `src/views/taskbar.js:4,40` | 导入按钮 → uploadFile | 同 importers | 同 importers |
| `src/views/downloadModal.js:2,13` | 导出按钮 → downloadProject | 同 exporters | 同 exporters |

#### 绕过 codec 的项目读取 / 复制与其调用者

| 文件与行号 | 读写方式 | 未知顶层字段 | 未知非目录 entry |
| --- | --- | --- | --- |
| `scripts/lib/structure-texture-input.mjs:12–40` | ZipReader取project.json，再按 yarnLibrary.pbr引用读取5类扫描PNG | JSON对象原样保留并传 geometry；不执行版本/能力校验，仅检查yarnLibrary数组 | 非引用entries被忽略；若被现有PBR字段引用则按引用读PNG，不实施codec路径白名单 |
| `scripts/lib/structure-texture-input.mjs:46–58` | loadStructureTextureInput调用上述reader；all-k走固定fixture | 同上述reader，all-k不读项目 | 同上述reader，all-k不读项目 |
| `scripts/lib/fabric-geometry-review.mjs:7–15` | readGeometryProject按.json直接读，其他当ZIP只取project.json | 返回JSON原对象；无版本/能力检查 | 所有其他entries忽略 |
| `scripts/export-structure-centerlines.mjs:160–173` | CLI调用loadStructureTextureInput | 同structure reader；只将所需机器/材料转成structure，不写项目包 | 同structure reader；另有下述原PNG复制入口 |
| `scripts/export-structure-centerlines.mjs:115–140` | writeStructureExport重新ZipReader读项目；按structure.materials.maps.sourceAssetRef复制PNG | 此函数不读manifest、不写项目包 | 不做路径白名单；只提取所需sourceAssetRef，其余忽略，缺引用抛错 |
| `scripts/bake-structure-texture.mjs:35` | CLI调用loadStructureTextureInput | 同structure reader | 同structure reader |
| `scripts/run-fabric-geometry-review.mjs:98` | 调readGeometryProject | 同geometry reader | 同geometry reader |
| `scripts/validate-fabric-geometry.mjs:77` | 校验脚本调readGeometryProject | 同geometry reader | 同geometry reader |
| `scripts/validate-fabric-structure-texture.mjs:296,412` | 校验脚本调loadStructureTextureInput | 同structure reader | 同structure reader |
| `scripts/validate-fabric-form-topology-equivalence.mjs:106–114` | 独立ZipReader只取project.json | 保留解析对象，不检查新能力；后续fixture断言仅看排针和cam | 忽略其他entries |
| `scripts/validate-sop-machine-preview-input.mjs:44–50,98` | 先直读manifest作观测，再生产codec读同一包 | 观测读取保留；生产codec返回保留，loadJSON不入state | 观测忽略；随后codec拒绝，因此整条capture不能绕过拒绝 |
| `scripts/validate-pbr-persistence.mjs:93–96,158–165,176–179` | 直读manifest断言；makeArchive(data,skip)直接写传入JSON、复制除project/skip之外原entries | helper将传入未知字段原样写入，随后codec按规则校验 | helper会复制未知entries；随后codec拒绝；非生产导出器 |
| `scripts/validate-yarn-length-structure-integration.mjs:152–158` | 创建包后直读manifest作断言，再codec读 | 直读本身保留，但前面的生产create已白名单删未知字段 | 直读只取manifest忽略其余；后续codec拒绝未知entries |
| `tools/blender/test_export_structure_centerlines.mjs:90–103` | 直接ZipWriter构造仅assets/unchanged.png的source.knitscape，交writeStructureExport | fixture没有project.json，不经过生产codec、无顶层字段可保留 | writer原样写指定未知路径；特意用绕过codec的复制函数读到它，若交生产codec会拒绝 |

结构两个读取 helper 及 writeStructureExport 都通过 fs.readFile 接受路径 / file URL，而非内存 Blob / 已打开registry (`scripts/lib/structure-texture-input.mjs:13,54–58`、`scripts/lib/fabric-geometry-review.mjs:8`、`scripts/export-structure-centerlines.mjs:120`)。`buildStructureExport(result, loaded, source)` 是内存对象转换 (`scripts/export-structure-centerlines.mjs:49`)，不直接读项目包。未来服务要统一可接受内存项目快照的边界，不能把当前绕过codec的CLI当成完整能力校验。

#### 直接 / 间接使用生产 codec 的其余检查脚本

表内“读保留 / 写丢弃”仅指未知顶层字段：readProjectPackage 返回保留；createProjectPackage 白名单丢弃；经 loadJSON 则不会进入 state。每个使用生产 read / loadProjectFile 的入口均拒绝未知非目录 entries；写入口不保留旧包未知资产。

| 文件与行号 | 入口及未知字段 / entry 行为 |
| --- | --- |
| `scripts/validate-classic-preview.mjs:260–262,450–451` | create/read两处：未知字段写丢弃、读保留；未知entry读拒绝 |
| `scripts/validate-classic2d-ios-ui.mjs:92` | 直接codec read：未知字段返回保留；未知entry拒绝 |
| `scripts/validate-feed-yarn-material-assets.mjs:261,268` | create → loadProjectFile：未知字段写丢弃、不入UI state；未知entry拒绝 |
| `scripts/validate-gauge-authority.mjs:87–88,115–119` | create/read与loadProjectFile：未知字段写丢弃、直接读保留/经UI不入state；未知entry拒绝 |
| `scripts/validate-pbr-persistence.mjs:91,122,135–136,155–156,175,191,198,208–239,259,303–305` | 生产codec成功/异常/压力回归；未知字段写丢弃、直接读保留；未知entry拒绝；绕过codec的fixture helper单列于上表 |
| `scripts/validate-project-load-lifecycle.mjs:210–215,263–278,379,416–419,431,451` | create/read与loadProjectFile；未知字段写丢弃、直接读保留/经UI不入state；未知entry拒绝。`:289–302`另测uploadFile提示边界 |
| `scripts/validate-single-jersey-execution-integration.mjs:664–669` | 直接codec读SOP：未知字段返回保留；未知entry拒绝 |
| `scripts/validate-sop-machine-preview-input.mjs:98` | 生产codec读SOP并交loadJSON；未知字段返回保留但不入state；未知entry拒绝；前置ZipReader观测另列 |
| `scripts/validate-spandex-process-contract.mjs:43,120–121,138` | read源包、create/read回环，条件写结果包到指定目录：未知字段读保留/写丢弃；未知entry读拒绝、写不保留 |
| `scripts/validate-u1u2-domain.mjs:120,137,157` | read SOP与create/read回环：未知字段读保留/写丢弃；未知entry拒绝 |
| `scripts/validate-yarn-length-input-integration.mjs:318–322` | 直接codec读fixture：未知字段返回保留；未知entry拒绝 |
| `scripts/validate-yarn-length-structure-integration.mjs:150–158` | create/read：未知字段写丢弃/读保留；未知entry拒绝；直读manifest断言另列 |
| `scripts/validate-yarn-library.mjs:304–308,326` | downloadProject → loadProjectFile及坏包：未知字段导出丢弃、不入state；未知entry拒绝 |
| `scripts/validate-yarn-material-authority.mjs:214–221` | create/read/loadProjectFile：未知字段写丢弃、直接读保留/经UI不入state；未知entry拒绝 |
| `scripts/validate-yarn-simulation-worker.mjs:107` | 直接codec读SOP：未知字段返回保留；未知entry拒绝 |

`scripts/bake-fabric-texture.mjs:50,64` 读取的是面料结果/参数 JSON，不是 .knitscape 包。`scripts/fixtures/independent-auditor.mjs:82` 的 gunzipSync 读geometry.gz；`tools/blender/bake_knit_texture.py:446` / `compare_knit_texture.mjs:183` 的 knitscape 字符串是 structure-centerlines 格式，不是项目包 reader。未将这些误列为项目包兼容入口。

### 3.7 读码：能力声明所涉及的修改位置

这是未来修改位置清点，本任务不改代码：

1. `projectPackage.js:25–27` 决定是否继续version3或另加版本；`:30–39` 扩展已知能力集合、拆开“任何非空能力 / version3强制relaxed”的历史耦合，让各能力按实际语义检查；保留relaxed输入自身要求。
2. `projectPackage.js:11–14,44–59` 增加可选bake持久化字段及验证/序列化，按实际被保存功能生成requiredCapabilities；不能继续仅由relaxedWithDraft覆盖成单项列表。
3. `projectPackage.js:123–145` 增加受控fabricTexture资产收集与写入；`:173–185` 放行明确FT-3资产路径并确定尺寸/数量限制，`:188–214` 增加manifest到资产引用的验证与读取。是否调整entry检查与capability检查的顺序关系到旧版的错误提示，但不改变旧版代码的历史行为。
4. `importers.js:73–89`、`exporters.js:10–24` 增加已验证bake元数据和资产的state导入/导出，否则codec单独支持仍在UI回环丢数据；清空/替换项目生命周期也需要与资产registry一致。具体state设计由任务书定。
5. `scripts/lib/structure-texture-input.mjs:12–40`、`scripts/lib/fabric-geometry-review.mjs:7–15` 与 `scripts/export-structure-centerlines.mjs:115–131` 当前绕过项目能力/entry白名单，FT-3服务复用时应明确是否统一codec边界；必要的内存输入适配应复用生产规则，不复制第二套机器执行算法。
6. `validate-pbr-persistence.mjs:158–165,203–209,221–223` 的造包/未知能力回归和上述各load/save校验需要按最终能力方案补覆盖。FT-3-0只报告既有行为，不新增这些测试。

### 3.8 实测：项目包辅助程序运行计数

项目包验证 `package-trials.mjs` 共执行7次：P1/P2/P3制作各1次；Node readProjectPackage调用各1次；P1浏览器另存包比较1次。启动器/工具执行失败0次、中断0次、重试0次；Node被测函数结果为P1成功1次，P2/P3拒绝2次。拒绝不是工具失败，仍完整保留原始错误与栈。未为得到不同提示重试或改造P3；未运行任何新增能力的额外实测。所有试验及证据都在仓库外，源SOP SHA-256复核不变。浏览器运行及工具失败 / 中断计数另见§3.4。

## 4. 页面、导出输入与本机服务清点

§4.1、§4.2及§4.3前半为静态读码。处置标记：**保留**指仍需的概念/用途；**替换**指由项目结构输入、本机服务或Blender产物接替；**待 C3 删除**指等待C3授权，不代表本步删除。未由任务书决定的范围列为待裁定，不把清点意见写成已批准设计。

### 4.1 读码：面料纹理页、Worker 与任务调度

#### 当前状态与生命周期

| 项目 | 当前读码证据 | FT-3 处置 |
|---|---|---|
| 页面入口 | `src/views/view.js:14,55` 导入/调用工作台；`src/views/taskbar.js:25` 工作区切换值 `fabricTexture`；`src/views/fabricTextureWorkbench.js:34-35` 仅该工作区活跃且 `projectGeneration` 一致时允许回写 | **保留**入口及项目代际隔离 |
| 全局视图状态 | `src/state.js:18`：`fabricTextureView={face:'technicalFace',tileCount:8,exportRepeat:[1,1]}`；由工作台 `:387-397` 合并更新；无物理参数和结果存于该对象 | **保留**正反面/预览重复概念；`face='yarn'` 与导出重复范围待裁定，不能视为新 bake 持久化字段 |
| 控制器输入 | `fabricTextureWorkbench.js:41-48`：`input.loopLengthMm=2.84`、`nodesPerLoop=48`、六参数与 provenance、`pxPerMm=200`、`stripLengthMm=4`、第一根 library 纱 ID、`normalGreen='+Y'` | **替换**T1 单圈输入与单纱选择；分辨率按任务书变为默认 400、另选 200；**待 C3 删除**旧 T1/单纱计算输入 |
| 控制器外观 | `:48-49,54-55`：`fuzzSource/generated`、`fuzzBand/fullScan`、强度 0.45、overrides、material/cache/loading、appearance/source 版本 | 材质资产用途**保留**，由项目每根纱快照**替换**单选材质；生成毛羽及局部调整链**待 C3 删除**，是否另保留入口待裁定 |
| 缓存及结果 | `:50,53-55`：`result,geometry,fabric,strip,settings,stripSettings,geometryKey,displayResult,fabricKey,fabricDirty,stripDirty`，外观版本与 timings | **替换**为服务任务/Blender 产物及输入签名；旧 T1 缓存**待 C3 删除** |
| 异步身份及资源 | `:51,57-58`：`worker,workerCancel,imageAbort,urls,imageSequence,jobSequence,requestSequence,timer,composeTimer,revision,canvas,paintKey`；运行中还建立 `startedAt/calculationStarted/resizeHandler/stripKey/cancelledCalculation`（`:63,80,301,332,581`） | 取消、代际、迟到结果丢弃及资源释放的语义**保留**；实现对接服务后**替换**；旧 Worker 字段**待 C3 删除** |
| 状态和显示 | `:52,55-56`：`phase,status,error,elapsedMs,calculating,stoppedComposition,texUnit,changedField,showTechnical,showLimitations,sheetTriggers` | 状态、错误、耗时、详情/弹层用途**保留**；具体阶段/T1 参数显示**替换** |
| 生命周期 | `:125-137` 监控离开工作区、projectGeneration 与 yarnLibrary；`:83-90` 终止任务、abort 读图、移除 resize、撤销 Blob URL、清缓存、缩画布；`:575-584` 再进入创建新控制器 | **保留**清理和代际原则；当前局部输入/产物离页即释放，不是项目持久化；FT-3 项目产物寿命须**替换** |

#### 输入控件和文字

| 控件/显示 | 当前值、行为、证据 | FT-3 处置 |
|---|---|---|
| 组织、线密度、纱长 | 组织只显示“纬平针（单面）”；tex/D/Ne 输入转换（D÷9、590.54/Ne）；纱长 mm/圈；`:593-619`。页面明确“不读取三角座 / 排针设置”“纱线库目前只管外观” | **替换**为项目机器/Feed/纱线快照与用户尺寸；不能把当前 T1 页当成已接入结构几何 |
| 更多参数 | 计算精度 24/48/64 节点；100/200/400 px/mm；密度、单纤维直径、E_f、K、phi0；`:16-20,487-502`。六参数默认 20 tex、1.31 g/cm³、0.021 mm、3000 N/mm²、0.01、0.5，明确全是假设值，`src/fabricForm/fabricFormParams.js:1-10,36-46` | 分辨率**替换**为任务书指定两档；旧 T1 节点/弹性/压缩等控件**待 C3 删除**。结构链仅要 tex/密度/phi0，不消费这里的 E_f、单纤维直径和 K |
| 计算按钮 | `:620-625` 在计算时停止；结构未变时禁用重复计算；耗时提示按节点数固定文字 | **替换**本机出图、服务可用性及真实阶段/时间；停止用途**保留** |
| 纱线外观 | 从 yarnLibrary 单选一个材质、颜色 swatch；无 library 用纯色；`:627-629`。`materialDescription` 通过共享 `resolveYarnMaterial` 取色/PBR，`:140-146` | 材质共享解析用途**保留**；单一选择**替换**为项目 Feed 所引用各纱材质 |
| 毛羽 | 少/中/多 0.25/0.5/1、0～1 滑条；生成/扫描/两者/无；换随机种子，`:591-592,630-639` | 当前 JS 生成毛羽链**待 C3 删除**；新页是否保留扫描/生成毛羽控件待裁定 |
| 更多外观 | normalGreen +Y/-Y（仅有法线图时显示）；fullScan/vRange；H、平均毛长、倾角、卷曲、不透明度、光晕强度/宽度；恢复默认；`:21-30,504-516` | 来源资产的法线约定用途**保留**；临时覆盖和旧毛羽控件**替换/待 C3 删除**，不能默认为 Blender 已支持 |
| 导出设置 | 横纵整数重复≥1；单纱长度≥0.01 mm；`fabricTextureWorkbench.js:518-527` | 面料导出**替换**为 CLO 贴图组；是否支持重复导出和单纱长度由架构师裁定；旧单纱逻辑**待 C3 删除** |
| 预览切换 | 正面、反面、单纱；2～8 平铺，默认 8；单纱禁用平铺步进；`:647-657` | 正反面与显示平铺**保留**；单纱视图待裁定 |
| 通用交互 | number 输入校验、stepper、可键盘操作 segmented radio、模态焦点恢复/点击外部关闭，`:435-485` | **保留**适用的交互行为 |
| 文字来源 | 本文件 `:1-14` 没有 i18n 导入，控件/状态/错误/说明为中文直写（如 `:16-32,52,93-94,607-680`）。工作区名称才用 i18n：`taskbar.js:25`，四语 `src/i18n/translations.js:203,557,911,1265` | 页面文案按新行为**替换**；要不要补四语未由任务书定，待裁定 |
| C2 遗留文字 | `fabricTextureWorkbench.js:534` 原文：“这里的预览按三维纱线烘焙，与 PBR + 2.5D 页的二维路径预览不是同一种渲染；导出的贴图供 CLO3D 等软件使用。” | **替换**；被引用的 PBR + 2.5D 页已删，不应沿用 |
| 旧模型限制 | 页底 T1 对文献密度/克重偏差 `:672`；`src/fabricTexture/metadata.js:2-8` 六条限制（T1 单纱全成圈、未标定尺寸、圆截面、height 不用、毛羽假设、默认物性假设）经页 `:678-680` 展示 | **替换**成结构几何/Blender 的实际适用范围；旧 T1 专用限制随旧链**待 C3 删除**。未经实测的属性仍须明确 |

#### 计算、调度、取消与过期

1. **材质读取（用途保留，输入/产物替换）**：`materialDescription` 选择 library 纱，缺颜色图则 legacy texture 补 baseColor；`decodeMap` 从 registry Blob 或 data URL 解码，检查原始 alpha、必要时变 RGB、归还 Blob URL；`loadMaterial` 用 `imageSequence + AbortController` 和 library fork 防迟到，缓存按 yarnId，读取所有 PBR 记录但跳过 height 像素（`fabricTextureWorkbench.js:140-221`）。法线格式、扫描物理重复长度和毛羽读取已有来源；不能再把上传资产解释成测得毫米直径。
2. **几何/T1（替换；旧链待 C3 删除）**：`calculate` 校验纱长和物性，`runWorker('geometry',{solveInput:c.input,pxPerMm})`，缓存 geometry/result 后 compose（`:329-358`）。Worker 调 `solveFabricTextureGeometry`，内部固定 `createPlainJerseyTopology({m:1,n:1,...}) → solveFabricCell → buildCenterline → bakeGeometry 两面 → AO`（`src/fabricTexture/fabricTextureWorker.js:24`；`fabricTexturePipeline.js:14-45`）。这里没有调用 `buildStructureGeometry`。
3. **外观合成（替换；旧链待 C3 删除）**：`inputKey` 只有 loopLength、nodes、六参数、px/mm（`:224-230`），改变几何停止旧任务；外观变化只 dirty + appearanceVersion，并复用 geometry；120ms debounce 合成（`:233-280`）。`compose` 通过 fabric Worker 输出两面，然后按需 yarn Worker（`:306-326`）；`runFabricComposeJob` 要求 result+geometry、拒绝 solveInput，返回 files/metadata、preview unitMaps、诊断/耗时（`fabricTextureJobs.js:8-19`）。
4. **单纱（待 C3 删除，功能去留待裁定）**：只在切到单纱或导出时生成；参数来自 T1 result.params；生成后补 V-range 说明；改长度只 dirty strip（`fabricTextureWorkbench.js:260-269,289-303,320,393-396`）。`runYarnStripJob` 调 `bakeYarnStrip` 直圆柱，不重新求面料（`fabricTextureJobs.js:26-31`；`fabricTexturePipeline.js:92-115`）。
5. **取消/结果身份（语义保留，实现替换）**：每个 runWorker 独立 `new Worker`，以 projectGeneration、控制器身份、workbench、jobSequence、requestId、Worker 身份检查回写；成功/错误后 terminate；stopWork 递增 jobSequence，同时 terminate 并 reject Promise、清 debounce/计时，避免 await 永久挂起（`fabricTextureWorkbench.js:35,69-89,96-123`）。Worker 返回所有可转移 ArrayBuffer，host 的输入不转移以留缓存（`fabricTextureWorker.js:4-29`、workbench `:120-121`）。新服务的“取消整棵进程树”无法由该 Worker terminate 代替。
6. **过期/旧图（语义保留，签名替换）**：旧图由 displayResult + fabricKey 保留，结构变化/取消时继续显示旧图并变淡，禁导出（`:224-240,315-317,564-573,587-603,653,661-669`）。目前只按 T1 inputKey、外观版本和 yarnLibrary 事件判断，**没有**组织/排针/Feed/尺寸签名；FT-3 不能原样沿用。
7. **进度（替换）**：solve/geometry/fabric/yarn 阶段字符串、每 500ms 刷耗时；进度三段是阶段指示，不是百分比（`:61-68,93-94,550-561`）。新阶段应以服务实际产出为证据，旧“半分钟”等文案不是 Blender 测量。

#### 预览、统计和两种导出

| 项目 | 当前行为及证据 | 处置 |
|---|---|---|
| 面料预览 | 使用未编码 composed unitMaps，基于 face + revision + tileCount + 尺寸缓存，Canvas 限 1024×768，平铺后画毫米比例尺；单纱固定 2×1；`fabricTextureWorkbench.js:399-432` | **保留**正反面/尺寸/比例尺/显示平铺用途；**替换**为服务 PNG/元数据输入 |
| 预览 helper | `src/fabricTexture/workbenchPreview.js:6-34` 先最近邻缩小 baseColor/normal/roughness/metallic/AO/opacity，再 `createReviewImage` 阴影合成，复制单元；无写回导出图 | 是否复用显示 helper 待裁定；旧 JS 出图链**待 C3 删除**不能误删仍需要的显示功能 |
| 统计 | `fabricTextureWorkbench.js:660-665` 来自 T1 displayResult 的横密、纵密、gsm、单圈 W/H，非当前项目机器预览；未收敛警告；`540-546` 另列 iterations、d_e、毛羽量、各向异性和扫描重复调整 | **替换**为 Blender 元数据/结构报告；W/H 用途**保留**；不能将几何松弛报告标为 T1 收敛或继续显示旧 GSM 预测 |
| 面料 ZIP | `:361-380` 只允许当前、idle、材质已就绪；repeat≠1 时重新 fabric Worker；zip 含 output.files + `fabric_metadata.json`，下载 `fabric-textures.zip` | **替换**为任务书 CLO 贴图组；打包下载用途**保留** |
| 单纱 ZIP | 同入口调用 buildYarn，文件 `fabric_yarn_metadata.json` 与 `yarn-textures.zip`；V-range/导回 library 说明 `:297-299,373-379,547`；pipeline 编码 `${prefix}_yarn_${name}.png`（`:97-114`） | **待 C3 删除**旧链；功能保留/迁移未定 |
| ZIP helper | `src/fabricTexture/textureExport.js:2-7` 接收 `{name:Uint8Array}`、metadata、metadataFilename；level=0/useWebWorkers=false，原 PNG 写包、JSON pretty-print | 通用用途**保留**候选，不含 T1 业务规则；新资产存项目另走 project package 链 |

#### 实际 validate 覆盖（本步仅读码，未运行）

| 命令 | 覆盖证据与边界 | 处置 |
|---|---|---|
| `validate:fabric-texture` (`package.json:17`) | `scripts/validate-fabric-texture.mjs:3-16,63-229` 验证 T1 中心线、几何、AO、合成法线、两次 PNG 与 metadata、重复尺寸等；`:230-232` 毛羽/切线通道；`:233-255` 静态断言页面不做重计算、必须引用至少一个 Worker、Worker 引入共享 pipeline 且不复制算法；`:257` 调 job 检查 | T1 算法检查**待 C3 删除**；FT-3 移除页面 Worker 时，(k) 的旧架构断言必须**替换**，不能把它当新服务验收 |
| job/direct 字节比较（上项内） | `scripts/lib/fabric-texture-job-checks.mjs:8-20,49-74` 同份已烘几何下比较 compact fabric/yarn jobs 与直接 pipeline 所有 PNG、完整 metadata 字节，检查法线；不运行真实 browser Worker 通信 | 旧 job 检查**待 C3 删除**；服务/CLI 一致性按本任务 D1/D2/D3 另定 |
| `validate:yarn-simulation-worker` (`package.json:12`) | `scripts/validate-yarn-simulation-worker.mjs:289-294` 真实工作台模块 stub 环境渲染，只断言默认 tileCount=8、纬平针且不读取机器说明，再离页；不是面料 Worker 取消/过期/ZIP 全流程测试 | 默认显示用途可**保留**；旧 T1 说明断言必须**替换** |
| `validate:classic2d-ios-ui` (`package.json:13`) | `scripts/validate-classic2d-ios-ui.mjs:118-119` 任务栏 radio 可进入 fabricTexture；不验证 Blender 或面料输出 | **保留**入口覆盖 |
| `validate:preview-mode-isolation` (`package.json:71`) | `scripts/validate-preview-mode-isolation.mjs:165-168,192-204,270-285` 切工作区不额外执行机器计算/不发布迟到 preview、显示帧合并与清理 | **保留**机器域隔离要求；不等同面料页实际图像验收 |
| 结构链下层检查 | `package.json:11,21` 的 `validate:fabric-geometry` 与 `validate:fabric-structure-texture` 当前验证结构几何/JS 结构贴图；前者用 SOP helpers (`scripts/validate-fabric-geometry.mjs:77-78,338-343`)，后者 loadStructureTextureInput (`scripts/validate-fabric-structure-texture.mjs:296,412`)；页面不调用该链 | 几何验证**保留**；JS 结构贴图删留按 C3；不能称这些已覆盖页面接入 |

搜索现有 `scripts/validate*` 与 `scripts/lib/*check*` 未发现 createWorkbenchPreview/textureExport 的直接专项调用，工作台全量控制器取消、过期、两 ZIP 下载也未见独立自动化 validate；上述 W1 工作台检查仅初始默认/文案。历史浏览器验收不是本轮运行记录。

### 4.2 读码：结构导出链的 SOP 固定值与可调用边界

#### 导出链和各输入来源

实际 CLI：`package.json:20 → scripts/export-structure-centerlines.mjs:144-179 main → loadStructureTextureInput → buildStructureGeometry(loaded.input) → buildStructureExport → writeStructureExport`。`buildStructureExport` 复用 `buildStructureCenterlines` 与 `normalizeYarnMaterial`，不解算、不重采样（`:48-70`）；扫描图从原包复制字节（`:114-139`）。当前 `.knitscape` path 并不意味着已经支持“任意项目的正确物性与尺寸”。

下表按 Value / Unit / Source / 原理 / Confidence / Applicable state 记来源；源码未给实测的项目照实写“未给”，不补实测。`readParameter` 会补 unit，principle=description、confidence=`Caller source label retained; not independently verified by this geometry module.`、applicableState=`FT-1 reference geometry input; no additional physical state inferred.`（`src/fabricGeometry/structureInput.js:11-26`）；这是通用说明，不是新的实验证据。

| 输入 | 当前 Value、Unit 与来源六项 | FT-3 处理与证据 |
|---|---|---|
| 项目 | 默认 URL `../../public/current-SOP.knitscape`；`--project` 可覆写 file path；来源本地 ZIP/project.json 与 yarnLibrary/PBR；算法读取，不声明物理 confidence/state | **页面项目快照提供**，不能一直默认 SOP。`structure-texture-input.mjs:9,12-19,46-58`；exporter `:160-161` |
| 组织/Feed/排针 | Cam tracks+feeds、needleArrangement 来自项目；m=排针长度，n=Cam 第一轨 Feed 数；唯一 Domain 解释 K/T/M；每路 1～2 纱、slot0 main/slot1 plating | **项目快照提供、规则保留**；`src/fabricGeometry/structureInput.js:54-64,73-81,98-106,114`。不可改为读取 previewWidth/height 或复制机器规则 |
| reference 尺寸 | `wpc=22.6 wales/cm`、`cpc=44.5 feeds/cm`；source=`processCardDerived`；principle=“SOP process-card-derived …; not measured”；confidence/state 使用上述保守补值 | **用户尺寸提供**，保存用户来源；算法以 `w=10/wpc,c=10/cpc,W=m*w,H=n*c,S=0` 派生，不是解算预测。`fabric-geometry-review.mjs:38-44`；`structureInput.js:65-70,111-113` |
| loose 尺寸 | `wpc=10/0.794`、`cpc=10/0.45`；单位同上；source=`userEntered`；原理指定精确针距 0.794 mm、Feed 距 0.45 mm（注释说明 12.594/22.222 是舍入）；confidence/state 同保守补值 | **用户尺寸提供**；loose 是固定试验配置，不是当前项目用户值。`fabric-geometry-review.mjs:38-44` |
| 单元 W/H 与剪切 | W/H mm 来自 m/n 与密度派生，source=derived；confidence 条件于尺寸/项目，非实测；适用固定尺寸几何；S=0 | **页面提供用户 W/H 或密度的输入形式待裁定**；现有 API 接 `size.wpc/cpc`，不直接接 W/H。S=0 暂**固定**，exporter 硬拒绝非零。`structureInput.js:65-68`；exporter `:53,90-92` |
| 主纱 tex | 每路 slot0 被写 `8 g/km (=tex)`；source=`INFERRED`；描述“N6/W(6040), inferred from mass ratio; not measured”；confidence/state 同保守补值 | **需要页面/项目明确物性来源或架构师裁定**，不能用于所有项目；`fabric-geometry-review.mjs:19-27` |
| 主纱密度/phi0 | `1.202415459 g/cm³`、`0.5 (1)`；source=`ASSUMPTION`；原理分别 ALGORITHM_DESIGN §10.4 SOP reference density 与 FT-1 reference packing fraction；confidence/state 同保守补值 | **物性来源待裁定**，不得把该常数称实测；同上 `:25-27` |
| 副纱 tex | 每路非首纱 `2.22 tex`；source=`FACT`（仅源码标签）；原理 SOP spandex 20D→tex、FT-1 舍入值；不是纱径测量；confidence/state 同保守补值 | **项目对应纱真实规格/来源提供或待裁定**，不能把任意 slot1 当 20D 氨纶；`:28-31` |
| 副纱密度/phi0 | `1.21 g/cm³`、`1 (1)`；source=`ASSUMPTION`；FT-1 reference spandex density / solid spandex reference；confidence/state 同保守补值 | **物性来源待裁定**；`:30-31` |
| 分配逻辑 | 以上以每 Feed assignment 的 index 0/1 写 `yarnParameters[yarnId]`；同 yarnId 出现多次被赋值，若在不同 Feed 的主/副身份不同则后写覆盖，未根据 yarnId 的实际物性查库 | **替换**SOP 角色假设；`fabric-geometry-review.mjs:21-34`。这是输入准备限制，不是要求本步改算法 |
| 直径 | `sqrt(4*tex/(π*density*1000))/sqrt(phi0)` mm；source=`derived`；confidence=`conditionalOnInputs`；applicableState=`FT-1 template geometry; not a measured diameter`；完整 provenance 进入 geometryMetadata 和 yarn.diameterProvenance | **保留**现有派生规则；是否增加独立实测直径输入另由架构师定。`structureInput.js:84-95`；exporter `:63-65,105` |
| YarnAsset.diameter | 已有纱线库仅保存正数 diameter；共享材质明确单位 `MODEL_NEEDLE_PITCH`，不是 raw mm | **不能直接提供上行的 mm 直径**；`src/domain/yarnLibrary.js:24-26`；`src/domain/yarnMaterial.js:28-34`。当前 normalizeYarnLibrary 也未保存 tex/物理密度/phi0 字段（`:13-37`） |
| Feed 纱长 | 来自项目 assignment，经 `resolveYarnLengthInput`，effective/relaxed cm/100needles÷10→mm/needle；来源保持现有契约；结构 metadata 明言仅报告、不施加几何约束 | **项目快照提供、既有契约保留**；`structureInput.js:96-103,115`；勿把主线实测23/8×3改成几何求解器长度约束 |
| case | 默认 reference，允许 reference/loose/all-k；枚举无单位，来源 FT 固定试验；适用 fixture；非物性 | CLI/验证**保留固定 case**；实际页面应以项目与尺寸输入，case 是否在服务接口保留由架构师定。`structure-texture-input.mjs:46-52`；exporter `:158-159` |
| all-k fixture | 1×1 K、[1]排针、28.4 cm/100needles；wpc=13.23/cpc=20.01、source=userEntered/T1 reference；tex20/density1.31/phi0.5、source=ASSUMPTION；颜色 #C08A5A；无 sourceProjectFile | **固定为检查 fixture**，不作为用户项目默认；`fabric-geometry-review.mjs:47-60`；`structure-texture-input.mjs:49-52` |
| k_b | CLI 默认 0.002，helper 仅允许0.002/0.0002；纯几何松弛刚度权重，源码未提供 SI 物性单位/测量 provenance，不能当 E_f；非机械平衡模型 | 主档 **固定候选，最终由架构师确认**；非必须用户物性控件。`structure-texture-input.mjs:46-48`；`src/fabricGeometry/relaxGeometry.js:1,9-30` |
| 其余松弛数值 | 默认 ks1/kc4/kx100、lengthAllowance1.1、eta0.002、stepCap0.002、maxIterations8000、relativeEnergyTolerance1e-6、stableSteps100、targetRho0.95、traceEvery500；来源 FT 几何算法常量；lengthAllowance 是无量纲几何原长系数；未声称实测/机械材料参数 | **保留固定算法**（本步不打磨求解器）。`relaxGeometry.js:9-11`；`src/fabricGeometry/index.js:59-63` |
| 尺寸相关停止/重试 | core 中仍识别 w=10/22.6,c=10/44.5 的 referenceSize；主档出现翻转重试 kx400；该 reference 尺寸指标失败重试 lengthAllowance1.15；导出另要求无 stopCondition、rhoSeg≥0.90、S=0 | **保留现有停止边界，泛化验收待裁定**；不能默认为任意用户尺寸都用同一 reference 指标重试。`src/fabricGeometry/index.js:30-58`；exporter `:49-53` |
| 材质颜色 | 每个 yarn 强写 `'#C08A5A'`，没有读 project yarn.color；无单位（sRGB 色值）；来源 helper 常量、外观 fallback，未标实测；all-k 同色；normalizeYarnMaterial 本身也同默认色 | **项目每根纱颜色提供**；缺色 fallback 规则待裁定，不能直接照搬“所有纱同色”。`structure-texture-input.mjs:23,52`；`src/fabricTexture/yarnMaterial.js:225`；exporter `:39-40` |
| PBR/物理重复 | 从 yarn.pbr 的 baseColor/normal/roughness/AO/metallic assetRef 解码，必须8-bit PNG；不读取 height；normalGreen 默认+Y、fuzzBand默认fullScan、physicalRepeatLengthMm来自pbr；RGBA/GA 分析 V-range；无 repeat 时归一器派生 | **项目包资产提供、既有解释保留**；来源是扫描/用户资产，未因此证明物理校准。`structure-texture-input.mjs:8,21-37`；exporter `:26-44,61-63` |
| roughness fallback | 0.8 (1)，source=`normalizeYarnMaterial / sampleYarnMaterial`，principle=缺roughness scan沿用FT-2，confidence=ASSUMPTION，applicableState=appearance only; not measured | **固定外观 fallback 保留候选**；exporter `:35-38` 已具六项说明 |

#### 可供本机服务复用的已导出函数（当前事实，不是实现方案）

| 已导出函数 | 当前实参/返回与内存支持 | 证据 |
|---|---|---|
| `readStructureTextureProject(file=DEFAULT_PROJECT)` | `readFile(file)`，可用 Node file path/URL；返回 `{project,yarnLibrary,materialsByYarnId}`；**没有项目对象或 ZIP bytes 入参** | `scripts/lib/structure-texture-input.mjs:12-43` |
| `loadStructureTextureInput({caseName='reference',kb=.002,projectFile=DEFAULT_PROJECT}={})` | 非 all-k 时调用上行 file reader，返回 `{input:{project,size,yarnParameters,options:{kb}},yarnLibrary,materialsByYarnId,sourceProjectFile}`；**不能传内存项目包**；size/物性仍由固定 fixture helpers 填 | 同文件 `:46-59` |
| `readGeometryProject(file)` | 从 file path/URL 读取 `.json` 或 ZIP project.json；不加载材质；**无 bytes/对象入参** | `scripts/lib/fabric-geometry-review.mjs:7-16` |
| `sopGeometryParameters(project)` | **接受内存 project 对象**，但按主副 slot 给固定物性 | 同文件 `:19-36` |
| `referenceGeometrySize(loose=false)` / `allKGeometryInput()` | 生成固定 fixture 对象；无 I/O | 同文件 `:38-60` |
| `buildStructureGeometry(args)` | **内存纯调用**；args 为 `{project}` 或 `{camProgram,needleArrangement}` 加 `size,yarnParameters,options`；返回 geometry/result/report，不读取文件 | `src/fabricGeometry/index.js:9-29,59-64`；`structureInput.js:54-58` |
| `buildStructureExport(result,loaded,source)` | **内存调用**，需 result、loaded.yarnLibrary 与 materialsByYarnId（已解码材质及原始 files assetRef），source 记录调用者元数据；返回 structure；不读 ZIP、不写盘 | `scripts/export-structure-centerlines.mjs:49-111` |
| `writeStructureExport(outputDirectory,structure,projectFile)` | 有任一扫描 map 时必须提供原包 file path/URL，再 readFile/ZIP 拷原 PNG；修改 maps 加 sha256/bytes，写原 PNG+structure.json；返回 output/hash/files；**无内存 ZIP bytes 入参**。无扫描 map 可不提供 projectFile | 同文件 `:115-141` |
| `main(argv=process.argv.slice(2))` | 公开 CLI 包装：只认 `--out,--project,--case,--kb,--help`；项目文件→固定case输入→buildStructureGeometry→buildStructureExport→writeStructureExport；source 写 generatedAt/git version；返回 summary | 同文件 `:144-183` |

服务能复用的实际核心是 `buildStructureGeometry`、`buildStructureExport`、`writeStructureExport`，现有 loader 负责 file/asset 解码。**当前没有一个既接收当前页内存项目/用户尺寸/逐纱物性、又保持原包扫描字节的现成总入口**；如何传当前快照、维持原始资产字节、组织服务 API 属于 FT-3-1 任务书需明确的边界。本步不设计第二套导出或机器逻辑。

调用者影响：`loadStructureTextureInput` 同时用于中心线 exporter、JS 结构贴图 CLI `scripts/bake-structure-texture.mjs:8,35`、validator `scripts/validate-fabric-structure-texture.mjs:14,296,412`；三种 geometry helpers 还用于 `scripts/run-fabric-geometry-review.mjs:96-100`、`scripts/validate-fabric-geometry.mjs:77-78,338-343`，allK 用于 `scripts/lib/fabric-geometry-performance-units.mjs:79`。因此复用时需区分用户输入和历史 fixture，不能暗改固定检查常量。


本轮A1单元实测导出值为 W=1.7699115044247786 mm、H=1.797752808988764 mm、m=4、n=8、S=0；这是上表工艺卡密度与项目循环派生，非实测布尺寸。证据 render/A1/structure.json。

### 4.3 本机服务落点、同机与取消试验

#### 读码：当前启动器

- `vite.config.js:1-6` 只有 `base:'./'` 与 build input `index.html`；**没有现有 plugins、configureServer、中间件、server.host、server.port 或 Blender API**。任务书的 `/api/fabric-bake/*` 是拟新增功能，不是现状。
- `一键启动.bat:1-2` 调同目录 `start-dev.bat`；后者 `:4` 切到仓库、`:6-28` 检查 node/npm，仅 node_modules 不存在时 `npm ci`；`:30-31` 用 PowerShell 执行嵌入段。
- 实际 URL `http://127.0.0.1:5173/index.html`（`:40`）；同一地址 mutex（`:44`）；Ready 判据 HTTP200 + `<title>knitscape</title>` + `/@vite/client`，禁止重定向/禁代理（`:46-66`）。已就绪即复用；同端口非 KnitScape/Vite 则报错（`:82-87`）。
- 新服务进程命令来自 `$env:ComSpec`：`/d /s /c "npm run dev -- --host 127.0.0.1 --port 5173 --strictPort"`（`:89-93`）。`package.json:33` 的 dev 为 `vite`。等待最多30s就绪，每250ms检查；准备好后打开浏览器 URL（`:94-103`）。启动失败对本次进程 `taskkill /PID <id> /T /F`（`:104-108`）；首启动器继续等服务退出（`:115-119`）。
- `package.json:34` 另有 `host: vite --host`，并非一键链实际调用。`npm run dev` 本身也不由 vite.config 强制 loopback；**不能只依据一键脚本就宣称所有启动路径均只监听127.0.0.1**。
- 代码支持的同机结论限于：一键脚本在执行脚本的 Windows 主机启动 Vite，并让该机浏览器打开 loopback；未来 Vite 插件子进程将运行在 **Vite 主机**，不是任意远端网页用户的电脑。当前仓库未有该插件，不能从代码推断实际进程位置/已部署方式/Blender 可用性；本轮同机、E1/E2实测记录如下。

#### 实测：E1/E2

E1：Node spawn绝对路径 blender --version，PID=17640，exit=0，耗时0.181299s。stdout UTF-8严格解码通过，全部字节ASCII=true，首行Blender 5.0.0；无乱码或替代字符。该命令未输出非ASCII，不能据此宣称中文stdout已验证。证据 subprocess-experiments.mjs、E1.run.json、E1.stdout.log、E1.stderr.log。

E2：相同A1、400px/mm/256samples/GPU，新进程PID=27580，输出目录“E2 中文 空格 输出”。spawn后15.001326s发出 taskkill.exe /PID 27580 /T /F；taskkill exit=0；Blender关闭exit=1、spawn后15.313844s。取消前记录的进程树：[{"ProcessId":27580,"ParentProcessId":23764,"Name":"blender.exe"},{"ProcessId":30540,"ParentProcessId":27580,"Name":"conhost.exe"}]。取消后查询匹配进程数=0，confirmedStopped=true。输出目录存在=true，残留文件/目录=[]。这是按计划中断，非崩溃/超时，不计作B1/B2。未与正式烘焙重叠。证据E2.run.json、E2.process-snapshots.json、E2.taskkill.stdout.bin、E2.taskkill.stderr.bin和E2 stdout/stderr。进程树检查覆盖取消前观察到的PID后代及取消后全部blender.exe；本次观察到的子进程为conhost.exe，未额外生成压力测试进程。

读码：tools/blender/bake_knit_texture.py:444先创建输出目录；:480、485完成一面和最终阶段才写metadata。本次取消残留以实测为准，未来服务仍需判断是否完成，不能只看目录存在。start-dev.bat:38为PowerShell段，:40固定http://127.0.0.1:5173/index.html，:91通过本机cmd启动npm run dev -- --host 127.0.0.1 --port 5173 --strictPort；一键启动.bat:2调用start-dev.bat。vite.config.js:1–6仅defineConfig/base/build，没有本机API插件。开发服务器Node和Blender都运行于本机，但浏览器只是HTTP客户端；未来必须在服务所在机器spawn，而不是假定远端浏览器也有Blender。

#### 实测：同机与取消边界

same-machine.json在2026-12-05T20:17:03+08:00记录本机LIUCHEN：127.0.0.1:5173监听PID4660，ExecutablePath为C:/Program Files/nodejs/node.exe，CommandLine指向本任务归档下start-test-server.mjs；此前B1/B2/E2均由同一本机Node spawn绝对路径Blender并记录PID，E2后再次查全机blender.exe为空。这是当前测试服务器与Blender同机的实测证据；一键启动的实现引用另见读码部分。

E2在11秒后启动一次进程树快照，15.001326秒发出整树终止。快照确有Blender PID27580及其conhost.exe子进程PID30540，taskkill原文逐个报告成功终止二者；退出后查询上述PID和全体blender.exe均为空。因此并非只用父进程exit作为成功条件。中文空格目录已创建但没有残留文件；未验证在渲染写出半成品之后取消的情形。E2 stderr为空，stdout保留HIP动态库警告；B1/B2 stderr另保留Material.use_nodes弃用警告；B1/B2两次正式metadata均实际选择OPTIX且exit0，未因警告切CPU。

B1.stdout.log与B2.stdout.log还各有2条Cycles警告，原文为：`Warning: When using external functions one should pass in the final pipeline to compute stack sizes correctly. The result might be incorrect`。本轮未定位成因，不能据此确定与原始整数差1的像素差存在因果关系；两次仍实际选择OPTIX且exit0。日志完整保留，不用成功退出掩盖该警告。

浏览器试验结束后，仅结束本任务创建的Vite进程树（PID4660及esbuild子进程），先核对命令行再执行taskkill /T /F；退出为主动停止，记录见归档根 test-server-stop.log。没有停止用户的其他服务。

### 4.4 实测：Blender 查找顺序

KNITSCAPE_BLENDER当前未设置→PATH命中D:/FEDZLAB/DevTools/shims/blender.cmd，但其硬编码D:/blender/blender.exe不存在，实测blender --version exit1→常见C:/Program Files/Blender Foundation、C:/Program Files (x86)/Blender Foundation、用户AppData/Local/Programs/Blender Foundation均不存在→D:/blender找到有效5.0.0绝对路径。后续查找应验证候选能运行再接受；存在PATH命中不能算可用。这里只读记录查找结果，不设置环境变量/修改shim。证据 blender-discovery.json 与 environment.json。

### 4.5 实测：400贴图体积与历史200估算

B1全部31文件=45085815 bytes；18张PNG合计=10530094 bytes。按包内两面各baseColor、normal(OpenGL)、height、roughness、ambientOcclusion（现输出名ao）、opacity共12张，合计**7456858 bytes = 7.456858 MB = 7.111414 MiB**；无metallic输出。该统计排除DirectX、ID、EXR和metadata，并非全部B1目录。与设计估计10–15MB相比小于10MB，仅代表当前参考SOP小单元，不可外推其他尺寸/花型。

200px/mm：引用历史BL-0 blender200同12文件大小估算**1922865 bytes = 1.922865 MB = 1.833787 MiB**；本轮未启动200渲染。其354×360尺寸与当前400的708×719不同，PNG压缩后不是严格四分之一。历史各文件大小在measurements.json.old200。

### 4.6 实测：全程耗时、分段与峰值

|运行|输入s|几何s|导出写盘等s|脚本总s|进程墙钟s|峰值MiB|
|---|---:|---:|---:|---:|---:|---:|
|A1|0.096886|134.722840|14.144416|148.964148|149.653780|225.125000|
|A2|0.089800|206.091364|13.482097|219.663267|220.152056|208.902344|

|运行|建场景s|正面Cycles共享s|反面Cycles共享s|正面ID射线s|反面ID射线s|Blender脚本总s|进程墙钟s|峰值bytes/MiB|
|---|---:|---:|---:|---:|---:|---:|---:|---|
|B1|20.531038|8.944147|9.350838|6.531711|5.975133|53.921771|57.584945|7043932160 / 6717.617188|
|B2|20.473439|8.120265|9.152356|7.064450|5.948952|53.297743|54.424996|6945951744 / 6624.175781|

|运行/面|通道|提取编码秒|峰值bytes|
|---|---|---:|---:|
|B1/technicalFace|ao|0.065567100|5965684736|
|B1/technicalFace|baseColor|0.181583700|5965684736|
|B1/technicalFace|height|0.066821200|5965684736|
|B1/technicalFace|normalDirectX|0.046937400|5965684736|
|B1/technicalFace|normal|0.122022400|5965684736|
|B1/technicalFace|opacity|0.004784400|5965684736|
|B1/technicalFace|roughness|0.055933800|5965684736|
|B1/technicalFace|yarnId|0.006291300|5965684736|
|B1/technicalFace|classId|0.007404600|5965684736|
|B1/technicalBack|ao|0.057237200|7043932160|
|B1/technicalBack|baseColor|0.177088000|7043932160|
|B1/technicalBack|height|0.068358200|7043932160|
|B1/technicalBack|normalDirectX|0.042052400|7043932160|
|B1/technicalBack|normal|0.121000700|7043932160|
|B1/technicalBack|opacity|0.004531600|7043932160|
|B1/technicalBack|roughness|0.063194900|7043932160|
|B1/technicalBack|yarnId|0.007576600|7043932160|
|B1/technicalBack|classId|0.005377600|7043932160|
|B2/technicalFace|ao|0.054507800|5935415296|
|B2/technicalFace|baseColor|0.175563700|5935415296|
|B2/technicalFace|height|0.066066600|5935415296|
|B2/technicalFace|normalDirectX|0.044064600|5935415296|
|B2/technicalFace|normal|0.116778500|5935415296|
|B2/technicalFace|opacity|0.004998200|5935415296|
|B2/technicalFace|roughness|0.051296000|5935415296|
|B2/technicalFace|yarnId|0.005606100|5935415296|
|B2/technicalFace|classId|0.005911100|5935415296|
|B2/technicalBack|ao|0.053032400|6945951744|
|B2/technicalBack|baseColor|0.176995100|6945951744|
|B2/technicalBack|height|0.069787100|6945951744|
|B2/technicalBack|normalDirectX|0.041508000|6945951744|
|B2/technicalBack|normal|0.120240600|6945951744|
|B2/technicalBack|opacity|0.003986100|6945951744|
|B2/technicalBack|roughness|0.063067100|6945951744|
|B2/technicalBack|yarnId|0.006879800|6945951744|
|B2/technicalBack|classId|0.005220400|6945951744|

- A1+B1（B均使用A1输入）：脚本计时相加202.885919s，进程启动到退出墙钟相加207.238725s（3.453979分钟）。
- A2+B2（B均使用A1输入）：脚本计时相加272.961010s，进程启动到退出墙钟相加274.577052s（4.576284分钟）。

两次单次实测，不是统计基准；未清理驱动缓存/系统缓存，首次为本轮首次，并不宣称冷启动。脚本总计时与进程墙钟差包含启动/退出等开销；期间人工判读/准备等待不计入“导出+Blender”算法流程。峰值各进程单独测量，不能相加当作同时运行峰值。

## 5. 需要架构师裁定的问题

1. **重复出图等价口径**：D3的逐图原始整数/归一化差、占比见§2.3～§2.4；FT-3-1采用什么容差，metadata的时间与21项内存遥测如何排除？本步没有据单次小差自行判定等价。
2. **项目格式与旧版提示**：采用可选字段、能力声明还是新版本，以及新格式在旧版的可接受退化行为是什么？P1会无提示丢字段，P2/P3先因资产路径失败。应按§3.7同时处理codec、能力与relaxed的耦合、state快照和资源生命周期，不能只加字段或新能力字符串。
3. **用户尺寸输入和来源**：设计稿称 W×H；现有纯函数只接 wpc/cpc，再按 m/n 派生 W/H。采用哪种页面/服务契约，如何保存 source/description/六项来源？`structureInput.js:54,65-68`。
4. **非 SOP 的逐纱物性**：库中没有 tex/密度/phi0，diameter 是模型单位；现有 helper 按 slot 硬给 SOP 物性。新服务采用何种经用户明确的物性来源/限制，不能把这些常数泛化为测量。`fabric-geometry-review.mjs:19-34`；`yarnLibrary.js:13-37`；`yarnMaterial.js:28-34`。
5. **固定几何档位/停止条件**：新页是否固定 kb=.002、允许哪些尺寸；core 对 reference 尺寸有特定 retry，exporter 有 rhoSeg≥.90/S=0 门槛。是否沿用、如何向用户说明失败？本清点没有放宽。`fabricGeometry/index.js:30-58`；exporter `:49-53`。
6. **现有单纱、毛羽和重复导出**：任务书只明确两面 Blender/CLO。单纱视图/zip、旧 JS 毛羽控制、横纵导出重复何时退出或另有保留用途？`fabricTextureWorkbench.js:289-303,361-379,504-527,630-650`。等待 C3 不能被理解为本轮删除许可。
7. **统计与文案**：新页哪些值可继续显示，T1 GSM/收敛/偏差说明必须由实际结构/Blender报告替代；534旧PBR文字应在该文件下次修改一并更正；四语范围需明确。`fabricTextureWorkbench.js:534,540-546,660-680`。
8. **项目快照与原始扫描资产**：内存核心可复用，但 file reader/writer 依赖原 ZIP；服务需要明确输入形式，同时避免旧 SOP helper 与新项目输入混淆。`structure-texture-input.mjs:12-59`；exporter `:115-141`。
9. **页面验收升级**：现有 `validate:fabric-texture` 的静态 Worker 强制条件和 W1 T1文案断言需随迁移替换；真实服务取消、迟到结果、过期签名、项目回存/恢复应在任务书定义，不把现有算法 validator 当作已经覆盖。`validate-fabric-texture.mjs:233-255`；`validate-yarn-simulation-worker.mjs:289-294`。
