# 给 Claude 的架构评审交接 · 从三角和排针生成双面编织图

2026-12-27 · KnitScape · **待架构师审查并出具第一阶段开发任务书** · 本文不授权实施

## 1. 请 Claude 交付什么

用户希望工艺员输入三角、排针后自动看到双面组织。**第一阶段优先罗马布和空气层。** 两床的三角和排针能确定各针动作，单凭这些值无法唯一确定两床怎样对齐、取纱点按什么顺序相连。建议把方向、对位等已核实的固定条件存入机台档案，日常录入不用反复填写。验收时应能回答「这一路哪几枚针取纱」「这枚针为什么集圈」「这条悬弧到哪一路才被新圈穿过」。

请以接手时 GitHub `main` 的实际源码为准，完成以下两件事后停下，不改代码、不启动开发。

1. **独立评审。** 对第 3 节逐项给出采纳、修改或否决的结论，标出源码依据、风险和替代做法。特别请判断双床输出放在哪里、哪些单面逻辑确实能复用、哪些数据必须另存。研究智能体的核对范围是读图、离线计算和交付物，架构裁决仍由你负责。
2. **在 `docs/` 下出一份可执行的第一阶段任务书。** 可以把评审结论放在任务书开头。请明确首个用户可验收的结果、分步范围、禁止项、验收、停止条件、提交回报和审查停点。若个别推断证据不足，请缩到能证明的结果，说明屏蔽哪部分、如何验证，不要用猜测补齐。按 [AGENTS.md 第 8、9 节](../AGENTS.md) 交接给 Codex。

**建议第一阶段达成的效果**　从实际机器页录入或修改两床工艺，自动生成只读双床编织图。选一路能看两床针位和取纱次序，选取纱点能回查针型、三角格及同针穿套。优先跑通四路罗马 R4，再用六路集圈间隔 S6、H6 检验连接纱与跨循环持圈。三例覆盖同一条计算路径，布名仅作样例标签。单面仍按原流程使用。

## 2. 先核对评审基线

**FACT**　研究基线 [`7fdb5b4`](https://github.com/newman655200/KnitScape/commit/7fdb5b49313fe32eef1872ec960372873467a989)。交接前核对的 [`main @ 0306987`](https://github.com/newman655200/KnitScape/commit/0306987eb37f1394df766ca55196df50354f2390) 相对该基线仅新增[另一份代码审查](CODE_REVIEW_2026_12_27.md)，未改运行代码。两项交接分别审查，不在本任务内顺带清理代码。本文没有变更 [NEXT_TASK.md](NEXT_TASK.md)。接手时若已有新提交，请先核实受影响入口，写明实际依据的完整 SHA。

- 先读 [当前功能与算法](KnitScape_当前功能与算法.md)、[当前架构](ARCHITECTURE.md)、[纱长契约顶部](YARN_LENGTH_CONTRACT.md) 和 [证据原则](PROCESS_VALIDATION.md)。架构文档部分段落早于 M2-2c，当前行为以源码和[最终织物结案记录](M2_2C_FINAL_FABRIC_TASK.md)为准。
- [M2-2a 回退](M2_2A_ROLLBACK_TASK.md)已移除人工组织图卡片。这里的图由机器输入正向派生，不能回写 Pattern / Repeat，也不恢复手画组织、逆推三角或应用方案的入口。M2-2c 已把纱长求解从「最终织物」移除，保留面料纹理及原料比例的既有用途。
- [1×1 罗纹可行性评估](design/rib1x1-feasibility.md)讨论的是几何与求解。当前目标是离散组织和取纱关系。物理几何、交叉上下层序、面料纹理、烘焙、上机文件和自动识别布名均建议留在首期之外。

## 3. 请结合现有架构逐项裁定

左列是源码事实，右列是待裁决的设计建议。链接固定在交接前的源码快照。

| 现状和核查入口 | 请在任务书中作出的决定 |
|---|---|
| **机器页与输入。** [Classic 2D 组装](https://github.com/newman655200/KnitScape/blob/0306987eb37f1394df766ca55196df50354f2390/src/views/view.js#L32-L63)同时挂载本布概要、排针、检查、三角、纱线表和预览。[当前状态](https://github.com/newman655200/KnitScape/blob/0306987eb37f1394df766ca55196df50354f2390/src/state.js#L12-L33)只有一份已应用排针和单面 Cam。 | 把双面入口放在哪里，如何区分单面与双面工程？请保留排针草稿与已应用值的区别。两床分别维护针型和三角，允许针道数不同。上盘第 1 型与下筒第 1 型没有隐含绑定。 |
| **路号和纱端。** [Cam 创建与规范化](https://github.com/newman655200/KnitScape/blob/0306987eb37f1394df766ca55196df50354f2390/src/actions/singleJerseyCamProgram.js#L81-L110)把 `tracks`、`feeds` 放在一起。[纱线表](https://github.com/newman655200/KnitScape/blob/0306987eb37f1394df766ca55196df50354f2390/src/views/feedYarnTable.js#L138-L172)与[纱库引用](https://github.com/newman655200/KnitScape/blob/0306987eb37f1394df766ca55196df50354f2390/src/actions/yarnLibrary.js#L57-L68)从单面 Cam 取数。 | 建议一份有序工作路及穿纱记录，两个床各自按共享路号查表。增删或重排路时如何保持两床和用纱同步？同种材料可来自不同纱端，禁止按材料 ID 合并。首期可声明每路一条符号纱，只承诺该路径的组织。 |
| **唯一机器动作来源。** [runSimulation](https://github.com/newman655200/KnitScape/blob/0306987eb37f1394df766ca55196df50354f2390/src/components/runSimulation.js#L182-L240) → [simulationCoordinator](https://github.com/newman655200/KnitScape/blob/0306987eb37f1394df766ca55196df50354f2390/src/components/simulationCoordinator.js#L118-L155) → [执行输入](https://github.com/newman655200/KnitScape/blob/0306987eb37f1394df766ca55196df50354f2390/src/components/singleJerseyExecutionInput.js)调用[三角查表](https://github.com/newman655200/KnitScape/blob/0306987eb37f1394df766ca55196df50354f2390/src/domain/singleJerseyMachine.js#L71-L89)，随即进入[单矩阵适配](https://github.com/newman655200/KnitScape/blob/0306987eb37f1394df766ca55196df50354f2390/src/adapters/singleJerseySimulationInput.js)。 | 建议在转成单面 Bimp **之前**保留带床别的执行结果。请比较在机器域内复用现有查表函数与抽出共享纯函数的改动面，选一种。禁止在 UI、导出或 Simulation 各写一份执行规则，禁止把两床压进同一个单面动作格。 |
| **持圈关系。** [compileKnitGraph](https://github.com/newman655200/KnitScape/blob/0306987eb37f1394df766ca55196df50354f2390/src/fabricForm/topology/knitGraph.js)按列保存旧圈和悬弧，`materialOrder` 包含 M，`yarnId` 取路索引。[几何输入](https://github.com/newman655200/KnitScape/blob/0306987eb37f1394df766ca55196df50354f2390/src/fabricGeometry/structureInput.js#L54-L70)单独调用它，并按单面纵行和路密度计算。 | 核心可复用候选是同针持圈规则。请决定如何明确保留床、针位、路、纱端和跨轮引用。研究时把 C1、D1、C2、D2 交替编号只供记账，不得解释成双倍物理针距，或直接送入单面几何链。 |
| **检查与定位。** [单面检查](https://github.com/newman655200/KnitScape/blob/0306987eb37f1394df766ca55196df50354f2390/src/domain/singleJerseyKnittability.js#L181-L215)整路全 M 报错，[检查面板](https://github.com/newman655200/KnitScape/blob/0306987eb37f1394df766ca55196df50354f2390/src/views/knittabilityPanel.js#L31-L48)按单面输入缓存、定位。 | 哪些检查逐针做，哪些要看同一工作口的两床？错误应能定位到床、路、针位或原三角格。单床全 M 不能直接判整路无纱。对位缺失、超出机型能力和确定的表格错误须分开呈现。 |
| **缓存与显示。** [输入签名](https://github.com/newman655200/KnitScape/blob/0306987eb37f1394df766ca55196df50354f2390/src/components/simulationCoordinator.js#L8-L22)和[刷新订阅](https://github.com/newman655200/KnitScape/blob/0306987eb37f1394df766ca55196df50354f2390/src/components/runSimulation.js#L219-L240)均依赖单面字段。[本布概要](https://github.com/newman655200/KnitScape/blob/0306987eb37f1394df766ca55196df50354f2390/src/views/fabricSummary.js)与[胚布和纹理输入](https://github.com/newman655200/KnitScape/blob/0306987eb37f1394df766ca55196df50354f2390/src/domain/fabricBakeInput.js#L72-L85)也读取单面 Cam。 | 请明确哪些消费者适配、哪些在双面时提示暂不支持。两床任一输入、对位、方向、路序、穿纱或工程身份变化后，旧图、旧检查和迟到的 Worker 结果都不能覆盖新状态。 |
| **工程持久化。** 单面字段已进入[导出](https://github.com/newman655200/KnitScape/blob/0306987eb37f1394df766ca55196df50354f2390/src/actions/exporters.js#L7-L25)、[项目包白名单](https://github.com/newman655200/KnitScape/blob/0306987eb37f1394df766ca55196df50354f2390/src/actions/projectPackage.js#L12-L18)、[导入与新建](https://github.com/newman655200/KnitScape/blob/0306987eb37f1394df766ca55196df50354f2390/src/actions/importers.js)和[未保存判断](https://github.com/newman655200/KnitScape/blob/0306987eb37f1394df766ca55196df50354f2390/src/actions/projectSession.js#L4-L24)。[兼容检查](https://github.com/newman655200/KnitScape/blob/0306987eb37f1394df766ca55196df50354f2390/src/actions/projectPackage.js#L103-L141)识别版本与 `requiredCapabilities`。 | 建议只保存重算所需的输入和明确约定。请裁定首期是否纳入保存重开、是否新增必需能力及旧版如何明确拒读。若分步推迟写包，必须防止双面输入被当作单面静默保存或丢失，写清过渡行为。 |
| **现行保护。** [validate:single-only](https://github.com/newman655200/KnitScape/blob/0306987eb37f1394df766ca55196df50354f2390/scripts/validate-single-only.mjs)检查历史路径、运行入口和依赖。 | 请在实施前逐条裁定保留项、需调整的断言及其替代检查，保证单面回归。禁止通过改名躲检查、整体删校验或恢复废弃运行路径。 |

## 4. 首期建议如何推导组织

**INFERENCE · 适用条件**　常规等针距双面大圆机、固定针道、各槽有针、无移圈。每个工作口按一条连续取纱路径解释。空槽、独立电子选针、分喂、衬入、添纱前后层序、不同针距等超出此模型时，保留可确认的分床动作，停止受影响的推断。不要把双面组织等同于单面预览的正反面。

| 步骤 | 最少需要知道什么 | 可以承诺什么 |
|---|---|---|
| 逐床查表 | 两床各自的已应用排针和「针型 × 路」三角表，列按同一工作路序对齐 | 每个动作能追到床、路、针位、排针下标、针型、原三角格。留空未确认的格不能补成 M。 |
| 合成编织图 | 首针、周向、两床相位、槽位正对或交错、各路路径身份。可随机台档案或工程记录 | 沿同一条纱连接 K、T，保留 M 的针位。展开顺序只表示取纱点相邻关系。成圈滞后属于时序，不能拿来平移排针。 |
| 追同针穿套 | 一枚针在完整有序路表中的 K/T/M，明确循环稳态 | M 保持，T 加悬弧，K 穿过一个旧圈及其后的全部悬弧并留下新圈。从上轮最后一个 K 及之后的 T 初始化，保留跨轮身份。 |

**查表示例**　对齐方向和首针后，先按本床排针循环找到针型，再取该针型对应的三角行和共享路号的交点。以下表 S6 的上盘为例，位置 D1 查针型 d2，F1 得 T。位置 D2 查 d1，F1 得 M。因此上盘首路是 `TM`。点针反查沿这条记录回到输入格即可。

**循环的三个边界**　等针距且相位固定时，可用两床排针周期的最小公倍数作横向核对窗。纵向按实际共享路表执行，不能擅自把两路和三路表扩成六路来配对。预览裁切不改变完整循环。不同纱端不按末路、首路拼接，同针持圈仍需跨轮。机台总针数和工作口序列未知时，不给整圈闭合结论。

## 5. 可直接复算的首批样例

**读法**　D 为上针盘，C 为下针筒。小写 `d1` 表示上盘第 1 型，大写 `D1` 表示上盘第 1 针位。K 成圈、T 集圈、M 不织。每床取两针，左右从位置 1 到 2，三角串从 F1 读到末路。F1 是本例起路。一轮指完整工艺循环，与机台转数分开。以下均为公开资料归一后的对照窗口。

### 输入

| 样例 | 对位 | D 排针 | C 排针 | d1 | d2 | c1 | c2 |
|---|---|---|---|---|---|---|---|
| R4 | 正对 | 1 2 | 1 2 | `MKMK` | `KMMK` | `KMKM` | `MKKM` |
| S6 | 交错 | 2 1 | 1 2 | `MKMTKM` | `TKMMKM` | `TMKMMK` | `MMKTMK` |
| H6 | 正对 | 1 2 | 1 2 | `TMMMMK` | `MMKTMM` | `MKMTMM` | `TMMMKM` |

### 输出

每格先写 `D / C` 动作，再写本窗从左到右的取纱点。正对时按共同位置序，交错时本例依次读 C1、D1、C2、D2，跳过 M。真实针号与方向须按机台校准。

| 路号 | R4 · 四路罗马 | S6 · 空气层，全针面层 | H6 · 空气层，隔针面层 |
|---|---|---|---|
| F1 | `MK/KM` C1 → D2 | `TM/TM` C1 → D1 | `TM/MT` D1 → C2 |
| F2 | `KM/MK` D1 → C2 | `KK/MM` D1 → D2 | `MM/KM` C1 |
| F3 | `MM/KK` C1 → C2 | `MM/KK` C1 → C2 | `MK/MM` D2 |
| F4 | `KK/MM` D1 → D2 | `MT/MT` C2 → D2 | `MT/TM` C1 → D2 |
| F5 | — | `KK/MM` D1 → D2 | `MM/MK` C2 |
| F6 | — | `MM/KK` C1 → C2 | `KM/MM` D1 |
| K / T / M | 8 / 0 / 8 | 8 / 4 / 12 | 4 / 4 / 16 |

**逐针验收建议**　这三例合计 16 路、64 格、20 个 K、8 个 T、36 个 M。每个 K 必须引用同针上一个 K 及中间所有 T，合计 28 条引用，其中 12 个旧圈和 2 条悬弧来自上轮。逐格、逐路、逐引用比较，不能只核总数。

### 每个新圈穿过什么

以下逐针列出全部 20 个新圈的预期引用，便于直接从 GitHub 建立独立对照。格内只写路号，箭头左边为本轮新圈，右边第一项为旧圈，`+` 后为悬弧。「上」指上一轮，无前缀指本轮。例如 H6 的 C1 在本轮 F2 同时穿过上轮 F2 的旧圈与上轮 F4 的悬弧。

| 针位 | R4 | S6 | H6 |
|---|---|---|---|
| D1 | 2←上4，4←2 | 2←上5+1，5←2 | 6←上6+1 |
| D2 | 1←上4，4←1 | 2←上5，5←2+4 | 3←上3+上4 |
| C1 | 1←上3，3←1 | 3←上6+1，6←3 | 2←上2+上4 |
| C2 | 2←上3，3←2 | 3←上6，6←3+4 | 5←上5+1 |

### 核对原图与关键差异

| 对照例 | 必须能解释的事件 | 来源与读图限制 |
|---|---|---|
| R4 | F3 只有 C 工作，F4 只有 D 工作。D2 的 F1 新圈穿过上轮 F4 旧圈。另一版 R4D 只互换 F3、F4 的整列动作，路别应保留，不能按布名重新排序。 | [CN217459756U 权利要求 1、图 2](https://patentimages.storage.googleapis.com/ea/0c/6f/5743f8ef9053a2/CN217459756U.pdf#page=6)。原文“下针盘”在此按 C 解释。R4D 见[论文图 3-1 下组](https://theses.lib.polyu.edu.hk/bitstream/200/6256/1/b24624810.pdf#page=98)。 |
| S6 | F1 的 D1、C1 分别在本轮 F2、F3 被穿过。F4 的 D2、C2 分别在本轮 F5、F6 被穿过。D1 要查 d2，直接把针位当成针型会算错。 | [CN215628554U 权利要求 6、图 1–2](https://patentimages.storage.googleapis.com/9e/96/54/d16b6c1fcc767c/CN215628554U.pdf#page=8)。图 2 未直标针型，D 排 2、1 和 C 排 1、2 由行位推定。 |
| H6 | F1 的 D1、C2 分别在本轮 F6、F5 被穿过。F4 的 C1、D2 分别在**下轮 F2、F3** 被穿过。以 C1 为例，下轮 F2 同时穿过本轮 F2 旧圈和 F4 悬弧。 | [Ertekin 与 Marmarali，第 1 章图 3](https://api.pageplace.de/preview/DT0400.9798891133549_A49435623/preview-9798891133549_A49435623.pdf#page=14)。取中心两列，上长下短列在先，正对为读图推定。 |

**防止按布名套模板的改格测试 · INFERENCE**　H6 只改下筒 `c1 × F4`，由 T 改 M。局部预期为 F4 从 `MT/TM` 变为 `MT/MM`，只剩 D2 取纱。下轮 C1 的 F2 保留旧圈引用，去掉来自 F4 的悬弧，D2 的悬弧仍由下轮 F3 穿过。其余动作不动。还原后全表和穿套应恢复。该变体只验计算与刷新，不宣称新布种或可上机。

## 6. 请用反例审查方案

| 风险 | 建议写入任务书的判定 |
|---|---|
| 布名或路数代替结构 | [《针织学》图 3-85、3-91 配文](https://mooc1.chaoxing.com/mooc-ans/ztnodedetailcontroller/visitnodedetail?_fromV2_=&_from_=&courseId=225368864&knowledgeId=570180924&rtag=)把罗马布列入双罗纹空气层。另有靠连接纱集圈的间隔结构。六路罗马 R6 的[论文图例](https://theses.lib.polyu.edu.hk/bitstream/200/6256/1/b24624810.pdf#page=98)没有 T，床序是双、双、筒、筒、盘、盘。教材六路配文是双、筒、盘、筒、盘、双。两者无法仅靠轮换起路对齐。保留来源和路序，不能由此断言成品必然不同。 |
| 错一针却总数相同 | R4 仅把 D 排针改为 `2 1`，K 数不变，F1 第 1 位、F2 第 2 位出现正对 K/K。建议在本期常规正对配置拦截并定位。交错配置下的三路罗纹空气层 M3 首路 `KK/KK` 合理。T/K、T/T 同位双动缺机型证据时标为未判定，不能承诺避碰。 |
| 把空路和持圈混为一谈 | 在已启用的普通单路径上，两床合计没有 K/T 才是无取纱点。S6、H6 的连接路允许只有 T。单针整个循环有 T 无 K 则悬弧无法释放。全 M 针提示确认是否停用，不能把它直接视作空槽。`T M T K` 的 K 带两条悬弧，最长连续 T 只有一次。 |
| 用分组数量判定层数 | 只按同纱相邻和同针穿套连边，棉毛 B2 与删去 S6 两条连接路后的两片单面都可得到两个分量。B2 有跨床取纱，后者没有。交叉不等于接头，换床次数不等于交叉次数。[EN ISO 8388 第 3.3.12 条](https://zakon.isu.net.ua/sites/default/files/normdocs/dstu_en_iso_8388_2020.pdf#page=26) |
| 预览掩盖输入错误 | 两床路号未对齐、针型越界、对位未确认时，区分可单独展示的动作与受阻的合成结果。不要继续显示旧的成功图。完整循环与非整倍预览窗口应在相同坐标给出同样的穿套引用。 |

## 7. 研究证据及适用限度

**FACT · 既有研究记录**　下列数字属于 `7fdb5b4` 上的仓库外复算。第 5 节三例已包括在主组内。独立审核通过的是研究材料交付，尚无双面产品代码或实机验收。

- 主组 9 个比较窗口，共 38 路、200 格（70 K、8 T、122 M），78 条同针引用。正向查表与冻结记录一致，另由独立审核从取纱位反查。首轮 H6 将 c1 的 T 错录到 F3，逐格对照发现后按原图更正为 F4，未改预期表。刻意逐床套用单面规则得到 22 条 `FEED_WITHOUT_LOOPS`，均有另一床取纱。这说明该调用方法不成立。
- 穷举长度 1 至 8 路的单针序列 9,840 条，其中 9,330 条含 K。另有 18 项反例与 191 组变换，含等效重复。它们检查持圈、相位和口径，不能证明任意双床配置可织。研究当时的 7 项 npm 校验和构建只证明单面基线，本轮交接未重跑。
- 另测[26 路立体圆柱花型，表 1、图 1](https://patentimages.storage.googleapis.com/bb/21/aa/6ea54fb0cd83f0/CN202054999U.pdf#page=4)。D 排 A、C 排 ABACDC，312 格与原图吻合，144 条同针引用为算法推导。正文已给出部分动作，同源非盲。三次集圈是该例的记录，无法单独保证凸起或推出机台允许上限。建议留作扩展回归。

**资料取舍**　[TopoKnit](https://arxiv.org/abs/2101.04560)和 [knit_graph](https://github.com/mhofmann-Khoury/knit_graph)适合参考取纱、持圈与穿套的关系表达。[层序研究](https://www.mdpi.com/2673-7248/2/2/15)的先后规则来自横机，[Knitout](https://textiles-lab.github.io/knitout/knitout.html)描述已排定的指令，均不能直接充当双面圆机三角执行器。[CN107423470A](https://patents.google.com/patent/CN107423470A/zh)描述由编织图生成三角与排针，推导方向与本需求相反。

**UNKNOWN**　厂内机台实际针号、对位、时序、针具限制、真实纱径和同批物性均未核实。禁止用单面 SOP 的实测纱长代填双面。物理数据按项目六项要求记录数值、单位、来源、测量或推导原理、可信度、适用状态。若以后验证厚度，需区分机上、下机回缩与压平负荷。[Le Coz 等，图 9–11、式 (1) 和 (2)](https://ira.lib.polyu.edu.hk/bitstream/10397/116992/1/s44245-024-00078-z.pdf#page=9)

**归档定位**　GitHub 上可直接使用本文的输入、输出和原文链接。完整资料留在 `C:/Users/liuchen/Documents/KnitScape/archives/double-jersey-research-2026-12-27/`。本地 `双面组织研究包.zip` 含 15 页报告、只读 HTML、两张逐针 CSV、`checks/cases.json`、`evidence/01-b.json`、`review/final-review.md` 和失败记录。HTML 只能按路点选 9 例，任意录入和点针反查仍待开发。包 SHA-256 为 `e2c5b6196a3609086b408f1525ecd85ea17440844ef830c4679e10e1ced3a6a9`。

## 8. 第一阶段任务书应能回答的问题

1. **交付顺序。** 建议从 R4 的实际录入和读图开始，接着用 S6 与 H6 验收取纱、跨轮穿套和单格修改，最后检查工程生命周期及单面回归。请指定每一步的文件范围、提交粒度、可观察结果及停下点。基础罗纹、棉毛、六路罗马和 26 路样例仅辅助判别，不能替代两类优先品种。
2. **验收路径。** 请写明从哪个页面录入什么、预期输出哪一格及哪条引用、错误如何定位、改回后如何恢复。程序检查要独立于待测实现。浏览器验收须等所有比较字段计算完成并稳定渲染，包括相关纱线表的 `data-pending="false"`。覆盖旧单面工程、清空与新建、保存重开或明确禁止写包、未保存提示、切换工程和异步旧结果。
3. **回归与停止。** 请对照 [现有命令](../package.json)选定回归清单，重点检查 `validate:single-only`、`validate:single-jersey-machine`、`validate:single-jersey-execution-integration`、`validate:single-jersey-knittability`、`validate:fabric-form-topology-equivalence`、`validate:project-load-lifecycle`、`validate:no-yarn-length-simulation` 及 `npm run build`。另列双床专用断言。遇到必须放宽单面保护却无裁定、旧包可能静默丢字段、样例差异无法解释，或必须假设未知工艺事实才能继续时，明确停止范围和回报方式。
4. **交回执行方。** 每步回报应含实际 SHA、变更、对照结果、所有失败与恢复、证据路径及未验证项。请在任务书末尾写清 Codex 首次获准执行到哪一步。**本次请求到架构评审和任务书为止。**
