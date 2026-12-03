# FT-2b 执行报告

FT-2b已完成：参考主档几何549.715秒降为129.632秒（4.241倍，23.582%），小于原基准的1/3；六组几何及显式generated贴图逐字节保持原结果。结构贴图主纱和添纱默认关闭毛羽；宽松主档400 px/mm几何+贴图峰值0.974 GiB，整个命令峰值1.044 GiB，低于1.5 GiB目标。本轮全量validate 55/55（含golden-eval）和build退出0。一个feat提交推送main后停止，等待架构师审查，不更新ui-preview。

## 原件、输入与补充裁定

- 接手时为main，HEAD为49a1d57d315c36b4f17330b82757f831956cffc6；已跟踪文件无改动，另有三份既存未跟踪附件，未纳入本提交。
- 原附件SHA-256：f10b121e7f20a5b7aa03db99a601c9b2bd8fad81a8fd238d40b142983a096b94；原字节归档于外部FT-2b目录。原文A追加到FT1D任务书，原文B作为FT2B任务书完整前缀，均有字节核对记录。
- 全部基准在改源码前采集，38份源码/输入哈希核验未变；随后冻结最终源码42份。默认毛羽变化仅是渲染外观决定，不补真实纱径或其他未测物性，不改机器语义、几何参数、步数、投影或验收规则。
- 1×1基准依用户第一次补充口径复用SOP主纱扫描RGB材质；原纯色夹具仍用于已有输入/回退验证。两组都使用原RGB，不做RGB→RGBA转换；基准generatedAt固定为2026-12-02T00:00:00.000Z，generatorVersion固定为FT-2 validation。

架构师裁定原文（同任务书§9）：

> 采用 2。架构师裁定（FT-2b §1、§3、§5、§8 的“both”一律改为“generated”）：任务书写“显式 fuzzSource = both 与现在的默认行为相同”有误；现行默认对无 alpha 的 baseColor 取 generated，SOP 主纱与 1×1 均为 RGB。基准与验收改为：两组用原 RGB 材质、显式 fuzzSource = "generated"，400 px/mm 两面全部 PNG 与元数据哈希；改码后显式 generated 必须与基准逐字节相同。不做 RGB→RGBA 转换（那会测一条真实数据不走的路径）。scan / both 路径由 T1 的 82 项哈希覆盖，不另加。本条原文写进 docs/FT2B_PERFORMANCE_TASK.md §9 执行记录，并在提交信息里注明。

## 最终实现

接触与交叉保持原网格遍历、规范化和累加顺序，叠加逐对保守边界；每步用当前中点与段长先排除不可能接触的对。空间网格改整数键，上下文复用方向/中点/长度/终点数组。原交叉实现本已只为真实交叉建对象，继续保留其标量判定。观察器只为计数和验证提供只读状态，不进入确定性summary；完整枚举仍独立运行。

结构贴图未指定fuzzSource时主纱和添纱均为off，主纱metadata注明“锦纶长丝，用户决定（2026-12-02）”；显式generated及现有参数仍可开启毛羽。关闭的纱线在每面共享只读空碎片网格，并跳过全空输入的合并扫描。T1入口/默认值保持原样。AO可选缓存因实测回退已撤回，最终AO源码与49a1d57相同。

开启主纱毛羽示例：npm run bake:structure-texture -- --case reference --px-per-mm 400 --fuzz generated --out <目录>。

## 测量口径

同一台Windows x64 / Intel i5-12500H / Node v20.17.0，正式测量为新进程串行运行，无并发计算任务。几何耗时仅包围buildStructureGeometry，after含只读计数观察器开销；不含审核图和写盘。RSS使用process.resourceUsage().maxRSS，是从进程启动到读数的历史常驻峰值（KiB），不是增量分配；MiB=KiB/1024，GiB=KiB/1048576。

候选before统计来自被冻结的原源码插桩，六组终态和完整摘要均与原基准相同；插桩耗时不进入提速比较。正式before/after各一遍，未测方差、CPU频率、温度或电源模式。12份正式几何记录硬件/运行时字段一致，六before、六旧诊断、六after的18个记录区间无重叠；这不等于系统绝对空闲。旧插桩耗时明显低于正式before，原因未确定，完整保留且未事后择取计时。

参考默认贴图从已验收几何载入，报告其贴图wall time；宽松通过实际CLI在一个进程中重新求几何再烘焙，CLI只提供逐阶段时间，阶段和不冒充独立实测总wall time。profiler单独运行，按函数名+源码URL汇总V8采样self时间，匿名项为该文件匿名函数合计；比例以该次全部采样为分母，不作为正式wall time比例。

所有必要证据、实际输出哈希、验证退出码和最终源码哈希均通过汇总脚本检查后生成。本表不把旧插桩或剖析耗时当作正式基准。

## 六组几何耗时与峰值 RSS

| 组 | before(s) | after(s) | after/before | 提速 | before MiB | after MiB |
|---|---:|---:|---:|---:|---:|---:|
| SOP 参考 k_b=0.002 | 549.715 | 129.632 | 23.582% | 4.241× | 241.89 | 206.78 |
| SOP 参考 k_b=0.0002 | 562.296 | 132.088 | 23.491% | 4.257× | 234.83 | 224.55 |
| SOP 宽松 k_b=0.002 | 270.794 | 77.520 | 28.627% | 3.493× | 195.47 | 201.03 |
| SOP 宽松 k_b=0.0002 | 316.003 | 80.099 | 25.347% | 3.945× | 197.51 | 196.12 |
| 1×1 k_b=0.002 | 1.995 | 0.602 | 30.165% | 3.315× | 130.84 | 128.46 |
| 1×1 k_b=0.0002 | 2.289 | 0.602 | 26.321% | 3.799× | 130.32 | 126.00 |

## 接触刷新候选

| 组 | before平均 | before最大 | after平均 | after最大 |
|---|---:|---:|---:|---:|
| SOP 参考 k_b=0.002 | 309039.171 | 375960 | 154156.275 | 159580 |
| SOP 参考 k_b=0.0002 | 315371.216 | 378388 | 157892.699 | 159868 |
| SOP 宽松 k_b=0.002 | 83849.263 | 90052 | 53745.084 | 54292 |
| SOP 宽松 k_b=0.0002 | 85733.358 | 90372 | 54730.956 | 55104 |
| 1×1 k_b=0.002 | 540.262 | 599 | 540.262 | 599 |
| 1×1 k_b=0.0002 | 552.213 | 599 | 552.213 | 599 |

## 交叉刷新候选

| 组 | before平均 | before最大 | after平均 | after最大 |
|---|---:|---:|---:|---:|
| SOP 参考 k_b=0.002 | 173666.272 | 212088 | 100522.337 | 101088 |
| SOP 参考 k_b=0.0002 | 175021.498 | 213768 | 101505.393 | 102192 |
| SOP 宽松 k_b=0.002 | 45359.346 | 45972 | 35831.900 | 36396 |
| SOP 宽松 k_b=0.0002 | 44818.417 | 45364 | 35200.634 | 35364 |
| 1×1 k_b=0.002 | 116.135 | 156 | 116.135 | 156 |
| 1×1 k_b=0.0002 | 115.368 | 156 | 115.368 | 156 |

## 每步实际最近点调用

| 组 | before平均 | before最大 | after平均 | after最大 |
|---|---:|---:|---:|---:|
| SOP 参考 k_b=0.002 | 309045.652 | 375960 | 20897.164 | 23276 |
| SOP 参考 k_b=0.0002 | 315377.715 | 378388 | 22079.196 | 23300 |
| SOP 宽松 k_b=0.002 | 83850.631 | 90052 | 11190.353 | 14044 |
| SOP 宽松 k_b=0.0002 | 85734.849 | 90372 | 11800.770 | 14044 |
| 1×1 k_b=0.002 | 540.267 | 599 | 177.731 | 190 |
| 1×1 k_b=0.0002 | 552.227 | 599 | 185.721 | 194 |

刷新均为801个样本，最近点为第1..8000步的8000个样本；第0步不混入最近点平均。完整枚举不在这些计数中。

## 显式 generated 贴图与默认关闭贴图

| 组/模式 | 分辨率(px/mm) | before(s) | after/本次(s) | before MiB | after/本次 MiB |
|---|---:|---:|---:|---:|---:|
| all-k-kb-0.002 generated | 400 | 29.217 | 26.395 | 648.78 | 633.45 |
| reference-kb-0.002 generated | 400 | 489.647 | 376.459 | 2924.99 | 2925.86 |
| 参考主档 默认关闭 | 400 | — | 89.198 | — | 554.66 |
| 参考主档 默认关闭 | 200 | — | 24.860 | — | 409.00 |
| 宽松主档 CLI 默认关闭 | 400 | — | 未记录独立贴图总wall time | — | 997.02（几何+贴图） |

宽松CLI几何耗时 77.978 s；贴图阶段和 203.719 s（派生和，不冒充实测wall total）。组合峰值 0.9737 GiB，整个命令（含输出检查与写盘）峰值 1.0439 GiB，目标≤1.5 GiB。

## 贴图逐阶段耗时

| 运行 | 阶段 | 毫秒 |
|---|---|---:|
| all-k-kb-0.002 generated before | centerlineMs | 35.081 |
| all-k-kb-0.002 generated before | materialMs | 145.064 |
| all-k-kb-0.002 generated before | fibersMs | 6.588 |
| all-k-kb-0.002 generated before | technicalFaceGeometryMs | 274.883 |
| all-k-kb-0.002 generated before | technicalFaceAoMs | 7552.239 |
| all-k-kb-0.002 generated before | technicalFaceFuzzMs | 7095.418 |
| all-k-kb-0.002 generated before | technicalFaceComposeMs | 307.606 |
| all-k-kb-0.002 generated before | technicalFaceEncodeMs | 34.006 |
| all-k-kb-0.002 generated before | technicalBackGeometryMs | 264.515 |
| all-k-kb-0.002 generated before | technicalBackAoMs | 5912.560 |
| all-k-kb-0.002 generated before | technicalBackFuzzMs | 7281.101 |
| all-k-kb-0.002 generated before | technicalBackComposeMs | 280.023 |
| all-k-kb-0.002 generated before | technicalBackEncodeMs | 25.926 |
| all-k-kb-0.002 generated after | centerlineMs | 34.720 |
| all-k-kb-0.002 generated after | materialMs | 136.439 |
| all-k-kb-0.002 generated after | fibersMs | 4.735 |
| all-k-kb-0.002 generated after | technicalFaceGeometryMs | 254.817 |
| all-k-kb-0.002 generated after | technicalFaceAoMs | 5367.147 |
| all-k-kb-0.002 generated after | technicalFaceFuzzMs | 6974.084 |
| all-k-kb-0.002 generated after | technicalFaceComposeMs | 306.862 |
| all-k-kb-0.002 generated after | technicalFaceEncodeMs | 52.086 |
| all-k-kb-0.002 generated after | technicalBackGeometryMs | 284.540 |
| all-k-kb-0.002 generated after | technicalBackAoMs | 5467.551 |
| all-k-kb-0.002 generated after | technicalBackFuzzMs | 7204.835 |
| all-k-kb-0.002 generated after | technicalBackComposeMs | 282.144 |
| all-k-kb-0.002 generated after | technicalBackEncodeMs | 23.689 |
| reference-kb-0.002 generated before | centerlineMs | 12395.933 |
| reference-kb-0.002 generated before | materialMs | 2241.634 |
| reference-kb-0.002 generated before | fibersMs | 82.780 |
| reference-kb-0.002 generated before | technicalFaceGeometryMs | 5320.073 |
| reference-kb-0.002 generated before | technicalFaceAoMs | 35136.468 |
| reference-kb-0.002 generated before | technicalFaceFuzzMs | 214896.080 |
| reference-kb-0.002 generated before | technicalFaceComposeMs | 7124.481 |
| reference-kb-0.002 generated before | technicalFaceEncodeMs | 221.031 |
| reference-kb-0.002 generated before | technicalBackGeometryMs | 10209.467 |
| reference-kb-0.002 generated before | technicalBackAoMs | 64251.622 |
| reference-kb-0.002 generated before | technicalBackFuzzMs | 134433.820 |
| reference-kb-0.002 generated before | technicalBackComposeMs | 3176.083 |
| reference-kb-0.002 generated before | technicalBackEncodeMs | 156.067 |
| reference-kb-0.002 generated after | centerlineMs | 12056.024 |
| reference-kb-0.002 generated after | materialMs | 1564.019 |
| reference-kb-0.002 generated after | fibersMs | 43.832 |
| reference-kb-0.002 generated after | technicalFaceGeometryMs | 5009.348 |
| reference-kb-0.002 generated after | technicalFaceAoMs | 30577.107 |
| reference-kb-0.002 generated after | technicalFaceFuzzMs | 143534.223 |
| reference-kb-0.002 generated after | technicalFaceComposeMs | 3275.332 |
| reference-kb-0.002 generated after | technicalFaceEncodeMs | 195.152 |
| reference-kb-0.002 generated after | technicalBackGeometryMs | 5464.470 |
| reference-kb-0.002 generated after | technicalBackAoMs | 30985.182 |
| reference-kb-0.002 generated after | technicalBackFuzzMs | 140341.726 |
| reference-kb-0.002 generated after | technicalBackComposeMs | 3260.097 |
| reference-kb-0.002 generated after | technicalBackEncodeMs | 150.669 |
| reference default 400 | centerlineMs | 12029.221 |
| reference default 400 | materialMs | 1576.185 |
| reference default 400 | fibersMs | 0.176 |
| reference default 400 | technicalFaceGeometryMs | 5111.971 |
| reference default 400 | technicalFaceAoMs | 30666.328 |
| reference default 400 | technicalFaceFuzzMs | 3.201 |
| reference default 400 | technicalFaceComposeMs | 1653.545 |
| reference default 400 | technicalFaceEncodeMs | 183.460 |
| reference default 400 | technicalBackGeometryMs | 5446.649 |
| reference default 400 | technicalBackAoMs | 30726.805 |
| reference default 400 | technicalBackFuzzMs | 2.614 |
| reference default 400 | technicalBackComposeMs | 1632.806 |
| reference default 400 | technicalBackEncodeMs | 163.071 |
| reference default 200 | centerlineMs | 11655.439 |
| reference default 200 | materialMs | 1525.491 |
| reference default 200 | fibersMs | 0.186 |
| reference default 200 | technicalFaceGeometryMs | 1318.204 |
| reference default 200 | technicalFaceAoMs | 3995.839 |
| reference default 200 | technicalFaceFuzzMs | 1.256 |
| reference default 200 | technicalFaceComposeMs | 414.679 |
| reference default 200 | technicalFaceEncodeMs | 57.773 |
| reference default 200 | technicalBackGeometryMs | 1409.547 |
| reference default 200 | technicalBackAoMs | 4017.065 |
| reference default 200 | technicalBackFuzzMs | 0.574 |
| reference default 200 | technicalBackComposeMs | 410.608 |
| reference default 200 | technicalBackEncodeMs | 51.584 |
| loose default CLI 400 | centerlineMs | 17317.082 |
| loose default CLI 400 | materialMs | 1556.889 |
| loose default CLI 400 | fibersMs | 0.174 |
| loose default CLI 400 | technicalFaceGeometryMs | 7774.677 |
| loose default CLI 400 | technicalFaceAoMs | 79462.961 |
| loose default CLI 400 | technicalFaceFuzzMs | 13.601 |
| loose default CLI 400 | technicalFaceComposeMs | 4270.103 |
| loose default CLI 400 | technicalFaceEncodeMs | 454.989 |
| loose default CLI 400 | technicalBackGeometryMs | 8457.220 |
| loose default CLI 400 | technicalBackAoMs | 79671.536 |
| loose default CLI 400 | technicalBackFuzzMs | 13.123 |
| loose default CLI 400 | technicalBackComposeMs | 4290.027 |
| loose default CLI 400 | technicalBackEncodeMs | 437.043 |

## before 剖析前五热点

| 范围 | 函数 | 采样self(ms) | 全部采样占比 |
|---|---|---:|---:|
| 含运行时 | evaluateSegmentContactPairs | 73246.126 | 22.633% |
| 含运行时 | closestDisplacements | 65560.980 | 20.259% |
| 含运行时 | segmentContactCandidates | 45056.897 | 13.923% |
| 含运行时 | append | 32811.603 | 10.139% |
| 含运行时 | (garbage collector) | 21194.051 | 6.549% |
| 应用代码 | evaluateSegmentContactPairs | 73246.126 | 22.633% |
| 应用代码 | closestDisplacements | 65560.980 | 20.259% |
| 应用代码 | segmentContactCandidates | 45056.897 | 13.923% |
| 应用代码 | append | 32811.603 | 10.139% |
| 应用代码 | crossingCandidates | 16253.881 | 5.023% |

## after 剖析前五热点

| 范围 | 函数 | 采样self(ms) | 全部采样占比 |
|---|---|---:|---:|
| 含运行时 | segmentContactCandidates | 20024.385 | 15.100% |
| 含运行时 | evaluateSegmentContactPairs | 19615.424 | 14.792% |
| 含运行时 | append | 19110.468 | 14.411% |
| 含运行时 | (anonymous) | 10599.721 | 7.993% |
| 含运行时 | (garbage collector) | 10156.108 | 7.659% |
| 应用代码 | segmentContactCandidates | 20024.385 | 15.100% |
| 应用代码 | evaluateSegmentContactPairs | 19615.424 | 14.792% |
| 应用代码 | append | 19110.468 | 14.411% |
| 应用代码 | (anonymous) | 10599.721 | 7.993% |
| 应用代码 | crossingCandidates | 9984.483 | 7.529% |

## 验证与哈希

- 全量 npm run validate：55/55，exit 0，含 golden-eval；npm run build：exit 0。
- 几何：66根纱 Float64LE + 6份完整summary逐字节哈希一致，无排除字段；独立终态验证、重复确定性与4个候选窗口证据齐全。
- generated贴图：两组26项PNG/metadata哈希与原基准一致；T1：82项哈希与原冻结清单一致。
- 默认关闭：参考400/200及宽松400实际metadata均为所有纱off、0纤维/片段，主纱原因明确；验证脚本另检查原始片段及nullish默认。
- 最终源码：42个文件与 after/source-hashes.json 一致；AO与改码前SHA-256一致。

## 已发现并处理的问题

可选AO索引缓存使1×1 generated贴图从 29.217 s 变为 90.089 s；该次哈希一致但速度退化。参考组缓存尝试由实现者中止，不能记为哈希通过或不一致。已恢复原AO，并在回退后重测两组generated；相关尝试仅存 attempts/ao-cache-regression，不混入正式表格。

所有完整哈希值、候选检查次数、原退出码、逐阶段原精度、前五热点源位置、问题outcome及证据文件SHA-256见 report-data.json。性能是单次观测；RSS是进程历史常驻峰值；剖析采样比例不等于正式wall time比例。

## 检查项结果

以下均来自本轮完整 npm run validate，未用历史通过记录代替。完整日志、逐项输出和错误负对照在外部归档；结构贴图逐项 JSON 同步纳入 report-data.json。

| 几何项 | 本轮结果与覆盖 |
|---|---|
| a | PASS：真实 SOP 输入、错误码、物理参数及 M 输入 |
| b | PASS：模板 QP、设计分类、UOOU / OOOO 负对照 |
| c | PASS：参考主档零翻转、终态完整枚举、段间距/本路间距、应变、添纱反面占比、事件解释和末步位移 |
| d | PASS：参考主档重复运行完整 summary 与 centerlines 字节一致，输入不变 |
| e | PASS：宽松与1×1主档、三组对照档均通过各自既有门槛 |
| f | PASS：模板与松弛后周期性、审核图接缝 |
| g | PASS：模板与松弛后整齐/对称约束 |
| h | PASS：平滑度、纱长、峰值与局部厚度报告及有限性/分位关系 |
| i | PASS：穿 z 翻转、滑过边界、新生两交叉等跟踪单元及事件解释负对照 |
| j | PASS：每点步长公式、投影位移、六组谱稳定性及不缩放负对照 |
| k | PASS：解析段距、四端点梯度，以及 FT-1c 旧点接触精确负对照；旧漏检由段距指标检出 |
| l | PASS：六组66根终态中心线 Float64LE SHA-256及6份完整summary SHA-256；无排除字段 |
| m | PASS：参考主档刷新0/10/5000/7990，每个随后10步；6410120次接触距离与2995600次交叉检查；新候选为旧候选有序子集 |

| 结构贴图项 | 本轮结果与覆盖 |
|---|---|
| a | PASS：T1原82项PNG/metadata SHA-256，原 validate:fabric-texture 未改且通过 |
| b | PASS：每纱身份、周期位移、过节点样条与加密间距 |
| c | PASS：参考两面最高纱/腿/添纱统计及原朝向阈值 |
| d | PASS：参考两面平移后的coverage/yarnIndices、几何高度与全部贴图差阈值 |
| e | PASS：重复生成全部PNG及确定性metadata |
| f | PASS：像素尺寸、位深、dx/dy及像素比例记录 |
| g | PASS：逐纱材质选择、整数重复次数与周期误差 |
| h | PASS：显式generated主纱毛羽、逐纱seed、添纱零纤维/原始碎片及合并上限8 |
| i | PASS：导出法线PNG及可见半球诊断 |
| j | PASS：失败几何/缺纱库/空像素尺寸报错及原纯色1×1回退 |
| k | PASS：所有阶段耗时、几何参数及实际迭代数记录 |
| l | PASS：参考与SOP原RGB材质1×1的显式generated，两面24 PNG+2 metadata逐字节一致 |
| m | PASS：默认调用每纱每面的原始碎片为空、纤维数0、主纱默认原因；另检nullish默认。原始网格检查在20 px/mm执行；正式400/200测量另核对零纤维/碎片诊断 |

原有检查没有删除、降低阈值或用缓存结果替代真实求解；完整段接触与终态交叉枚举保留。

## 偏离、发现的问题与处理

1. 任务原文把无alpha RGB的当前默认写成both。初始输入检查发现both拒绝纯色和SOP RGB；按用户转达的架构师裁定，§1/3/5/8统一改测显式generated，原RGB不转换，scan/both沿用T1的82项覆盖。原文保留，§9明确覆盖。
2. 执行者整数键初稿在绝对坐标靠近2**53时可能发生中间舍入碰撞。先用短用例复现，再改为y/z先减原点后进位；用例和完整几何验证通过。
3. 执行者初稿将nullish默认关闭处理正确，但缺少null默认原因标记。短用例先失败，修为requestedFuzzSource == null，显式模式metadata不增字段；null/default及覆盖优先级验证通过。
4. 可选AO索引缓存虽保持字节结果，却使1×1 generated从29.217秒退化为90.089秒。撤回该文件全部改动，保留失败性能证据；参考组该尝试主动中止，未记为哈希通过或不一致。恢复后正式重测：1×1 26.395秒、参考376.459秒，两组全部26哈希通过。没有把已撤回测量混入最终表格；未以未经剖析的V8原因解释回退。
5. 外部旧源码插桩首次以原始Windows路径传--import，加载器报ERR_UNSUPPORTED_ESM_URL_SCHEME，尚未开始求解；改为file:/// URL后六组成功，原失败日志及修正后的README留档。
6. 本机Git直接连接GitHub时发生间歇性重置，命令级OpenSSL曾成功但后续重试仍不稳定；确认本机已运行的FlClashCore监听127.0.0.1:7890后，仅在当前Git命令指定该代理和OpenSSL，成功确认远端main仍为49a1d57，并用于本次推送。没有修改网络、系统或仓库Git配置。

除此之外未偏离任务范围。未改package.json、新依赖、fabricForm/domain/views/components、styles、Worker/Jobs协议、原validate-fabric-texture或旧审查目录；未更新ui-preview。原文A及冻结旧候选生成器快照的末尾空行按来源保留，whole-diff whitespace检查会指出这两处尾部空行；排除这两份保真文件后，所有暂存文件的diff whitespace检查通过。此处是文本空白例外，与几何summary无排除字段的哈希口径无关。

## 证据与交接

- 本目录baseline.json：改码前完整基准清单；report-data.json：最终原精度数值、全部哈希、候选窗口次数、阶段耗时、剖析、验证退出码和证据来源哈希；geometry-data.json：六组正式/旧诊断/after的独立核对及时间区间。
- 外部完整归档：C:/Users/liuchen/Documents/KnitScape/archives/ft2-structure-texture-2026-12-02/FT-2b。包含原件、preflight、pre-code-source-hashes、document-transcription、baseline、after、instrumentation、after-profile、validation、validate-full.log、build.log与所有已撤回尝试。
- 重算报告数据：外部assemble-report-data.mjs，读取并重新哈希实际f64、summary、PNG/metadata与T1产物，不重新生成几何；源码哈希和所有退出码均为必需断言。
- 本报告目录只含小型Markdown/JSON，不含大图；最终提交前检查总量≤2 MB。

下一步仅等待架构师从GitHub审查本feat提交与回报；不自动开始FT-3或继续优化求解器。
