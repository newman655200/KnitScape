# 三维面料样片第一步 · 参考 Humanoit 的实时布料模拟

2026-12-28 修订　｜　KnitScape [main · 3011dcc](https://github.com/newman655200/KnitScape/commit/3011dcc2fd1f3ed15ecb2ab47165604da867bcb7)　｜　[Humanoit 1.4.0 · b802c2a](https://github.com/azakhary/humanoit/commit/b802c2a8429c640fa871c23e3491e76a5778f9f4)

> **请 Claude 按用户澄清的方向评审，以本次修订为准。** 用户要参考 Humanoit 项目里的面料模拟。请先读 §1–4 及链接的求解器和测试，再在 `docs/` 出第一阶段任务书（建议 `FABRIC_3D_SWATCH_TASK.md`），写完停下。撤回上一提交中把定尺平片和预设圆弧作为首交付的建议。本文只做研究交接，尚未授权实施。

**用户第一步应该能做什么**　夹住样布上沿，用鼠标把下摆一角拉起来。手停在不同地方，褶皱和另一侧的响应随之改变。松手后布继续下落、摆动、逐渐停住。复位后可以再拉。形状由重力、惯性、约束和当次操作逐步算出。只转相机、播放预录轨迹或指定一个弯曲半径，均不能完成这项验收。

**最值得先读的上游证据**　[cloth-sheet.test.mjs 29–89](https://github.com/azakhary/humanoit/blob/b802c2a8429c640fa871c23e3491e76a5778f9f4/tests/clothing/cloth-sheet.test.mjs#L29-L89) 已经给出脱离人体、没有预制褶的悬挂样片及拖放测试。[cloth-sheet.js 8–31](https://github.com/azakhary/humanoit/blob/b802c2a8429c640fa871c23e3491e76a5778f9f4/src/clothing/cloth-sheet.js#L8-L31) 建立网格，[suspended-sheet.js 134–217](https://github.com/azakhary/humanoit/blob/b802c2a8429c640fa871c23e3491e76a5778f9f4/src/clothing/suspended-sheet.js#L134-L217) 推进运动。它是可独立调用的模拟路径，样片来自自动化测试。此次没有在上游找到可直接复用的独立样片页面。

| 请在任务书中区分 | 第一阶段的建议 |
|---|---|
| 布怎样动 | 主验收。固定边、重力、两向伸长约束、剪切、弯曲、阻尼、局部抓取、释放和复位。用实际操作改变形状 |
| 如何看清布的运动 | 同一块布显示网格或材料标记，能从正面和侧面看下垂轮廓，能区分转相机与拉布。项目已有合适贴图时可叠加 |
| 数字能否代表本厂面料 | 本轮只验证软件运动。与实物的对应关系仍未知。预览系数必须注明来源与用途，不能由克重、纱长或外观图直接推出整套布性 |

## 1　上游究竟模拟了什么

### 1.1　从操作追到求解器

1. **工具按衣物类型分流。** [workspace.js 617–643](https://github.com/azakhary/humanoit/blob/b802c2a8429c640fa871c23e3491e76a5778f9f4/src/clothing/workspace.js#L617-L643) 的模拟按钮对有纸样的衣物调用烘焙，其他衣物还可能走损伤测试或实时更新。创建与更新分别见 [workspace.js 353–360](https://github.com/azakhary/humanoit/blob/b802c2a8429c640fa871c23e3491e76a5778f9f4/src/clothing/workspace.js#L353-L360)、[workspace.js 385–391](https://github.com/azakhary/humanoit/blob/b802c2a8429c640fa871c23e3491e76a5778f9f4/src/clothing/workspace.js#L385-L391)。[layers.js 10–18](https://github.com/azakhary/humanoit/blob/b802c2a8429c640fa871c23e3491e76a5778f9f4/src/clothing/layers.js#L10-L18) 配合 [definitions.js 39–56](https://github.com/azakhary/humanoit/blob/b802c2a8429c640fa871c23e3491e76a5778f9f4/src/clothing/definitions.js#L39-L56) 将 `suntunic`、`sunveil` 分到 `couture`。第一块自由布可以省去衣服和人体。
2. **选择单边悬挂分支。** [couture.js 69–79](https://github.com/azakhary/humanoit/blob/b802c2a8429c640fa871c23e3491e76a5778f9f4/src/clothing/couture.js#L69-L79) 为每块布创建长期保留的求解实例。[cloth-sheet.js 8–13](https://github.com/azakhary/humanoit/blob/b802c2a8429c640fa871c23e3491e76a5778f9f4/src/clothing/cloth-sheet.js#L8-L13) 优先处理 `wrap`，随后由 `suspended` 标记或 `train / chiffon` 区域选择 [cloth-sheet.js 57–69](https://github.com/azakhary/humanoit/blob/b802c2a8429c640fa871c23e3491e76a5778f9f4/src/clothing/cloth-sheet.js#L57-L69) 的悬挂分支。实际服装的 `cascade` 就显式开启了它，见 [couture-cut.js 349–351](https://github.com/azakhary/humanoit/blob/b802c2a8429c640fa871c23e3491e76a5778f9f4/src/clothing/couture-cut.js#L349-L351)。普通分支另有朝原姿态回拉的弹簧和位移上限，见 [cloth-sheet.js 84–101](https://github.com/azakhary/humanoit/blob/b802c2a8429c640fa871c23e3491e76a5778f9f4/src/clothing/cloth-sheet.js#L84-L101)、[cloth-sheet.js 118–134](https://github.com/azakhary/humanoit/blob/b802c2a8429c640fa871c23e3491e76a5778f9f4/src/clothing/cloth-sheet.js#L118-L134)。直接照搬普通分支会限制自由下垂。
3. **抓取作用在材料上。** [gestures.js 87–107](https://github.com/azakhary/humanoit/blob/b802c2a8429c640fa871c23e3491e76a5778f9f4/src/clothing/gestures.js#L87-L107) 在命中点建立拖动平面，[gestures.js 130–142](https://github.com/azakhary/humanoit/blob/b802c2a8429c640fa871c23e3491e76a5778f9f4/src/clothing/gestures.js#L130-L142) 松手时可保留临时钉点。[couture.js 204–209](https://github.com/azakhary/humanoit/blob/b802c2a8429c640fa871c23e3491e76a5778f9f4/src/clothing/couture.js#L204-L209) 和 [couture.js 278–285](https://github.com/azakhary/humanoit/blob/b802c2a8429c640fa871c23e3491e76a5778f9f4/src/clothing/couture.js#L278-L285) 把控制交给布片。求解器把选中点映回材料网格，在小片区域按距离衰减施加修正。折过来碰巧靠近手指的另一层不应被同时拉走。见 [suspended-sheet.js 71–104](https://github.com/azakhary/humanoit/blob/b802c2a8429c640fa871c23e3491e76a5778f9f4/src/clothing/suspended-sheet.js#L71-L104)。
4. **按需更新。** [workspace.js 189–197](https://github.com/azakhary/humanoit/blob/b802c2a8429c640fa871c23e3491e76a5778f9f4/src/clothing/workspace.js#L189-L197)、[workspace.js 244–272](https://github.com/azakhary/humanoit/blob/b802c2a8429c640fa871c23e3491e76a5778f9f4/src/clothing/workspace.js#L244-L272) 在交互和布片仍活动时请求下一帧，限制传入的时间步。松手后还要让惯性和重力继续起作用。`active()` 是调度信号，不能单独用来认定布已平衡。

### 1.2　一次更新怎样让布动起来

| 环节 | 源码中确认的行为 | 对 KnitScape 的启发 |
|---|---|---|
| 建网和静止长度 | [cloth-sheet.js 13–31](https://github.com/azakhary/humanoit/blob/b802c2a8429c640fa871c23e3491e76a5778f9f4/src/clothing/cloth-sheet.js#L13-L31) 从细网抽取计算点。行间、列间、两条对角、隔一节点的长边分配不同类型。[suspended-sheet.js 143–153](https://github.com/azakhary/humanoit/blob/b802c2a8429c640fa871c23e3491e76a5778f9f4/src/clothing/suspended-sheet.js#L143-L153) 从初始裁片算边长 | 固定材料坐标和静止尺寸，另存当前位置和上一步位置。上游初始裁片用 mm，求解输入用 m。网格行列与织物横列、纵行的关系要明确 |
| 夹持和预测 | [suspended-sheet.js 178–196](https://github.com/azakhary/humanoit/blob/b802c2a8429c640fa871c23e3491e76a5778f9f4/src/clothing/suspended-sheet.js#L178-L196) 把第零行随支承边移动。其余点从位置差估计运动，施加阻尼、步长修正、限速及竖直向下的重力项 `−9.81 h²`。只对紧邻夹边的一排施加额外回正 | 区分固定边、自由点和手指约束。固定边严格保持，临时钉点可以有残差。松手时保留运动历史 |
| 约束投影 | [suspended-sheet.js 40–69](https://github.com/azakhary/humanoit/blob/b802c2a8429c640fa871c23e3491e76a5778f9f4/src/clothing/suspended-sheet.js#L40-L69)、[suspended-sheet.js 162–176](https://github.com/azakhary/humanoit/blob/b802c2a8429c640fa871c23e3491e76a5778f9f4/src/clothing/suspended-sheet.js#L162-L176)、[suspended-sheet.js 197–209](https://github.com/azakhary/humanoit/blob/b802c2a8429c640fa871c23e3491e76a5778f9f4/src/clothing/suspended-sheet.js#L197-L209) 按边长误差移动可动端，交替扫描。常态 3 轮，负载较高时 6 轮。另有只限制拉长的跨距和维持局部弧形的弦长约束 | 先记录横向、纵向和对角边的误差，再比较轮廓。不同类型的边分开调试。投影比例与迭代次数、网格及步长相关 |
| 弯曲与局部形状 | [cloth-bending.js 1–29](https://github.com/azakhary/humanoit/blob/b802c2a8429c640fa871c23e3491e76a5778f9f4/src/clothing/cloth-bending.js#L1-L29) 和 [cloth-bending.js 30–59](https://github.com/azakhary/humanoit/blob/b802c2a8429c640fa871c23e3491e76a5778f9f4/src/clothing/cloth-bending.js#L30-L59) 给重叠的 3 × 3 邻域拟合随布转动的局部坐标，保存参考偏移，按当前局部方向重建并平均修正 | 整片能自由摆动，局部又有恢复形状的趋势。`bend` 同时影响跨格边、弦长、邻域和首排回正。单独改滑块不能解释成实测弯曲刚度 |
| 接触和输出 | [suspended-sheet.js 210–243](https://github.com/azakhary/humanoit/blob/b802c2a8429c640fa871c23e3491e76a5778f9f4/src/clothing/suspended-sheet.js#L210-L243) 在约束之后可处理自接触、人体和层间接触，并设地面下限。[cloth-sheet.js 43–63](https://github.com/azakhary/humanoit/blob/b802c2a8429c640fa871c23e3491e76a5778f9f4/src/clothing/cloth-sheet.js#L43-L63) 预存四角索引和权重。输出先沿两轴平滑，再插值回显示网格，并保留一部分原姿态细节 | 粗网负责力学，细网负责外观。需要同时量计算点和显示点。只看平滑后的表面可能漏掉局部伸长或穿插 |

**两个容易把实现带偏的细节。** 每次给上游函数传入当帧的未变形姿态缓冲区，求解器闭包自己保存历史。若把上一帧已经下垂的显示结果又当新目标传入，会改变参考姿态。首次调用、`dt=0`、时间步超过 0.15 s 或支承边大幅跳变会重置，随后执行 98 个 1/90 s 的预热子步。正常调用分为 `ceil(dt × 90)` 个子步。见 [suspended-sheet.js 134–167](https://github.com/azakhary/humanoit/blob/b802c2a8429c640fa871c23e3491e76a5778f9f4/src/clothing/suspended-sheet.js#L134-L167)。因此“暂停”应停止推进。若希望看见从水平状态开始的第一次下落，请在任务书中明确初始状态与预热策略。

## 2　实跑原版求解器，检查拖、钉、松、摆

### 2.1　R7　用上游测试中的样布复核

直接调用固定版本的 `clothSheet`，未修改上游求解器。按 [cloth-sheet.test.mjs 29–53](https://github.com/azakhary/humanoit/blob/b802c2a8429c640fa871c23e3491e76a5778f9f4/tests/clothing/cloth-sheet.test.mjs#L29-L53) 构造宽 240 mm、自由长 600 mm 的矩形，上沿高 1300 mm，初始沿 +Z 水平伸出。显示网格 8 × 20 格，计算网格 4 × 10 格。自由边中点另附同位置标记。无人体、无内层，开启自接触。设置来自上游测试，`weight=92 g/m²`、`thickness=0.65 mm`，相对控制量 `warp=86、weft=78、shear=23、bend=8、damping=32、friction=23`。都是合成样例输入，适用于这组软件测试。

以 `dt=0` 预热。此后按 60 Hz 更新，追踪自由边中点。第 i 个拖动帧令目标相对预热高度上移 `20i mm`，绝对 Z 为 `16i mm`。拖 10 帧，按实际到达位置临时钉住 120 帧，解钉再走 151 帧，最后重置一次。下表的抬高量相对预热后中点 Y，Z 从夹边平面起算。均为显示网格坐标换算，单位 mm。

| 阶段 | 抬高量 | 前伸 Z | 观察 |
|---|---:|---:|---|
| 预热后 | 0.00 | 17.79 | 已经下垂，中点 Y 为 699.11 |
| 拖至第 10 帧 | 197.12 | 161.10 | 能追随目标，仍有误差 |
| 钉住第 120 帧 | 192.98 | 161.21 | 临时钉住期间，Y 偏离钉目标最大 5.38 |
| 解钉第 1 帧 | 183.13 | 161.88 | 从当时的位置继续运动 |
| 解钉第 10 帧 | 1.84 | 28.62 | 已接近初始高度，仍在摆动 |
| 解钉第 15 帧 | 32.86 | −44.07 | 摆过夹边平面，另一侧重新抬高 |
| 解钉第 151 帧 | 0.20 | −0.20 | 高度接近预热值，前伸位置仍不同 |
| 明确重置 | 0.00 | 17.79 | 整个显示网格与第一次预热结果逐值相同 |

**283 次输出均为有限值，固定行逐点保持，附加标记与自由边中点逐值相同。** 解钉第 101 帧 `active()` 首次转为假，按测试继续推进至第 151 帧。预热结束、自然衰减、显式复位应当分别记录。验收时若只看中点高度，会在第 10 帧误以为布已经停下。

### 2.2　R8　同一动作，改变更新频率

把拖动时长固定为 1/6 s，临时固定 2 s，释放后 2.5 s。按同一目标函数在各自时间点取样。每组重新创建上游实例。比较解钉 **1/6 s 后** 的中点前伸 Z。外层调用频率由脚本模拟，不是浏览器性能测试。

| 外层调用频率 | 每次直接按给定间隔推进 | 累计时间，每 1/60 s 推进一次，按步取目标 |
|---|---:|---:|
| 30 Hz | 59.08 mm | 28.62 mm |
| 60 Hz | 28.62 mm | 28.62 mm |
| 120 Hz | 20.99 mm | 28.62 mm |

直接改变步长时，三个结果相差最多 38.09 mm，包含不同离散采样下抓取和钉住状态的差异。右栏三组以及直接 60 Hz 组的 281 个对应输出，整个显示网格都与 R7 同步位置相同。固定推进时刻和输入序列有利于复现。这个对照没有证明 60 Hz 物理精度最高，也没有验证跨设备误差。

**网格影响仍然存在。** 附录 C.1 的 R5/R6 用另一块 160 mm 方片，弯曲设置 95，固定显示网格只改计算网格。第 600 帧的中点 Z 从 43.43 到 3.60 再到 −0.11 mm。建议第一步保留并报告这一类网格对照，把“可交互预览”和“可用于评估布性”分开验收。

## 3　把模拟接到 KnitScape 的哪一层

**建议最小操作流程**　进入样片视图 → 上沿固定，余下布面可动 → 抓下摆中间或一角并拖动 → 松手观察摆动与衰减 → 从侧面看轮廓 → 复位。抓布与转相机应有清晰的分工。保留临时钉点可方便复核 R7，是否纳入首交付请 Claude 裁定。研究样片 240 × 600 mm 方便对照上游，产品的样片宽度和自由长度请另定。

| 边界 | 建议使用的数据与职责 |
|---|---|
| 针织组织和机器执行 | 仍由 [singleJerseyMachine.js 71–87](https://github.com/newman655200/KnitScape/blob/3011dcc2fd1f3ed15ecb2ab47165604da867bcb7/src/domain/singleJerseyMachine.js#L71-L87) 和 [structureInput.js 54–76](https://github.com/newman655200/KnitScape/blob/3011dcc2fd1f3ed15ecb2ab47165604da867bcb7/src/fabricGeometry/structureInput.js#L54-L76) 产生既有结果。布面求解不解释排针、三角，不改组织和纱长 |
| 一个组织周期与一整块布 | [solveFabricCell.js 12–31](https://github.com/newman655200/KnitScape/blob/3011dcc2fd1f3ed15ecb2ab47165604da867bcb7/src/fabricForm/solveFabricCell.js#L12-L31) 处理单元几何和能量，[relaxGeometry.js 1–11](https://github.com/newman655200/KnitScape/blob/3011dcc2fd1f3ed15ecb2ab47165604da867bcb7/src/fabricGeometry/relaxGeometry.js#L1-L11) 处理结构松弛。保留既有结果。整片布另需自由长、宽、夹持边、材料方向、各点位置和时间状态。循环尺寸 W/H 与样片长宽分开 |
| 动力学 | 建议从矩形开放网格开始。建立参考边长、可动点与夹边，持续保存位置历史。每步接受已采样的拖动目标，预测、投影、接触、更新诊断。返回布面位置、约束误差及活动信息。显示和相机不反写求解姿态 |
| 显示与选点 | 可先用带横纵向色线的中性布面。拾取三角形后保留材料点及局部权重，在拖动期间稳定追踪同一片布。显示网格跟随计算网格，法线随形状更新。已有烘焙可用时，按未变形材料坐标和出图 W/H 铺设。图像缺失不能成为动力学测试的前置条件 |
| 调度与回收 | [renderApp.js 1–23](https://github.com/newman655200/KnitScape/blob/3011dcc2fd1f3ed15ecb2ab47165604da867bcb7/src/components/renderApp.js#L1-L23) 为全局视图按事件排帧。建议布片只在可见且运动或交互时局部更新。恢复后台页时避免积压时间一次灌入。切项目、离开页面和复位时清理拖动、钉点与回调，禁止把每帧顶点写入项目或触发重烘焙。参见 [projectSession.js 4–23](https://github.com/newman655200/KnitScape/blob/3011dcc2fd1f3ed15ecb2ab47165604da867bcb7/src/actions/projectSession.js#L4-L23) |

**方向不能只靠旋转图片。** 先约定哪组边沿横列、哪组沿纵行，另列剪切和弯曲的处理。在同一网格上只改变一个方向的约束，对该方向和垂直方向分别施加相同位移，记录应变场及材料点位移。若只做位置投影，缺少物理量纲的修正量不能标成牛顿或压力。附录 C.2 说明为什么不能据普通纸样的滑块直接认定它具备方向性。

**借鉴到什么程度**　优先复用单边悬挂的建网、约束分类、局部抓取、运动历史与显示分离的思路。请评估原版相对刚度投影能否满足交互目标，若选用其他约束形式，请说明要解决的已观察问题以及如何用相同拖放输入复核。无需因单片预览引入人台、整套服装编辑器、NeDO 权重或 Blender 重烘焙。若直接移植代码，先核对附录 G 的上游声明和依赖。

## 4　请 Claude 在任务书里裁定的范围和验收

**建议首个审查停点**　先审一块可以被用户任意拉动、松手后自行运动、能够复位的三维布。若需要先交纯计算步骤，请把该提交与最终用户操作验收分别写清。让评审者能换一个抓取位置和时长，判断画面是否真正受求解驱动。

| 验收问题 | 建议的独立操作与证据 |
|---|---|
| 布面由什么驱动 | 同一参考形、同一夹边，分别开启和关闭重力，从静止水平片开始。无重力对照关闭预置动作与其他外力。检查自由边高度、夹边误差、全点有限性。若先预热，另保留第一个子步前后的坐标 |
| 是否能拉到不同的地方 | 分别拉中点、左角、右角。记录抓取点、邻近点、另一侧未抓取点的轨迹。检查邻域连续、夹边不走、左右响应随手势改变，释放后仍继续运动。相机转动不应重新施力 |
| 是否能停、能重现 | 在运动中暂停和恢复，停稳后再次拖动，最后复位重放同一输入。记录位置及速度、临时钉残差、活动标志、资源和帧循环变化。上游解钉第 101 帧只是该样例的观察值 |
| 频率和网格是否改变行为 | 用相同时间戳的输入分别做 30/60/120 Hz 外层调度，按相同模拟时刻比较。固定显示网格，至少两档计算网格，报告中点轨迹、中心剖面、最大边伸长与约束残差。换迭代数或预览系数要单列记录 |
| 褶皱和外观是否跟随 | 抬角、折回，正视及侧视检查。记录材料标记是否漂走、局部有没有穿片。[fold-contact.js 1–14](https://github.com/azakhary/humanoit/blob/b802c2a8429c640fa871c23e3491e76a5778f9f4/src/clothing/fold-contact.js#L1-L14) 为顶点对三角形的自接触路径。若首版不做自接触，写清可演示的拉动范围和已知穿插，不宣称任意折叠无穿透 |
| 能否进入和退出 | 从真实工作台操作，至少覆盖无烘焙、已有烘焙和切项目。没有烘焙仍能看清和拉动布。附录 F 的仅预览包已复现外层入口异常，请裁定最小保护或另行处理。交互不标脏，不改已有项目和导出 |

**请落到任务书的具体决定。** 选择入口、允许修改的文件、依赖和渲染方式，明确求解在哪个线程运行、网格尺寸限制、时间步、休眠与唤醒策略、起始形状、自接触和临时钉点范围。区分示例参数与项目物性。按实测基线确定数值容差和性能目标，标明浏览器、设备、网格与计时方法。遇到非有限值、夹边漂移、拖动后失控、换项目残留或须修改机器与存盘边界时，明确在哪一步停下回报。

**交付约定。** 对照接手时的 `main` 及项目规则，写明逐步提交、验证和首轮执行停点。建议将求解数值检查与真实浏览器拖放验收配对。每次先记录上一次比较结论，等待相关计算完成、本次模拟步和显示帧到达后再读数，保存轨迹、截图、失败及中断记录。按影响范围选择 `validate:event-driven-render`、`validate:project-session-ui`、`validate:project-load-lifecycle` 等和构建。本文只报告上游研究和既有入口复核，未执行 KnitScape 功能开发。

---

以下保留上游服装模块、材质接口和历史试验，供后续核对。附录 A 与 F 的图像要求只在显示项目纹理时适用。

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

## 附录 E　从交互预览到实际布性标定和试衣

**要用悬垂结果比较实物，须另做标定。** 若要比较布的软硬，建议选同批、同整理状态的真实布样，记录夹持宽度、自由长度、纵行和横列方向，拍带标尺的侧视轮廓。先在两个方向各做一次悬臂，再做未参与拟合的长度与斜向对照。比较轮廓、自由边位置和网格加密后的变化。若差异大于实物重复测量的不确定度，先查离散模型和边界条件。未测前不设虚构的合格毫米数。

| 物理量 | 推荐记录和来源 | 当前可宣称范围 |
|---|---|---|
| 循环宽高，mm | 出图最终 W/H 及密度来源。按针位数和路数除以相应密度换算 | 软件尺度可信，能否代表成品取决于所给状态和测量 |
| 面密度，g/m² | 同状态布样称量除以面积，或明确为工艺码重及幅宽换算 | 胚布工艺推算不能直接替代整理后实测 |
| 纵行、横列拉伸与回程 | 记录单位宽度载荷 N/m 与应变曲线、方向、预载、循环及回程 | 未知。纱线牵伸倍率和每百针拆纱长度无法直接给出面料本构 |
| 剪切、弯曲 | 记录剪切角与单位宽度载荷、两向悬臂长度和侧面轮廓，另注明反演方法 | 未知。结构松弛的 kb 和预览 bend 都不能当作测得的弯曲刚度 |
| 厚度、摩擦与阻尼 | 测压条件下厚度 mm、接触材料与滑动方向、自由衰减随时间的记录 | 未知。应分别记录物理厚度、数值碰撞间隙和表面位移幅度 |

按 [PROCESS_VALIDATION.md 80–87](https://github.com/newman655200/KnitScape/blob/0b1c43de94715d27efe18a2bf0158456b6f1b36d/docs/PROCESS_VALIDATION.md?plain=1#L80-L87) 保留值、单位、来源、测量或推导方法、可信程度和适用状态。没有数值的项目仍为未知。SOP 的主纱 23 和裸氨纶 8 cm/100 机针来自放松拆纱，倍率 3.0 将后者换算为织造态参考 24。这个过程不能推出成品拉伸曲线。参见 [YARN_LENGTH_CONTRACT.md 9–13](https://github.com/newman655200/KnitScape/blob/0b1c43de94715d27efe18a2bf0158456b6f1b36d/docs/YARN_LENGTH_CONTRACT.md?plain=1#L9-L13)、[fabricBakeInput.js 7–60](https://github.com/newman655200/KnitScape/blob/0b1c43de94715d27efe18a2bf0158456b6f1b36d/src/domain/fabricBakeInput.js#L7-L60)、[fabricBakeInput.js 64–101](https://github.com/newman655200/KnitScape/blob/0b1c43de94715d27efe18a2bf0158456b6f1b36d/src/domain/fabricBakeInput.js#L64-L101)、[lengthSizing.js 120–132](https://github.com/newman655200/KnitScape/blob/0b1c43de94715d27efe18a2bf0158456b6f1b36d/src/fabricGeometry/lengthSizing.js#L120-L132)、[relaxGeometry.js 1–11](https://github.com/newman655200/KnitScape/blob/0b1c43de94715d27efe18a2bf0158456b6f1b36d/src/fabricGeometry/relaxGeometry.js#L1-L11)。

**成衣研究可从两片开始。** 固定一个人体、一个姿态和两块已知纸样，先测侧缝配对、布纹、接缝残差、穿透和边界，再决定是否增加袖窿、领口和动态。样片阶段无需复制数字人编辑、整套衣橱或特定毛衣网格。

## 附录 F　KnitScape 现有出图与页面兼容性

### F.1　当前主线可复核的事实

| 位置 | 目前做法 | 对接时要防的错误 |
|---|---|---|
| [taskbar.js 39–44](https://github.com/newman655200/KnitScape/blob/0b1c43de94715d27efe18a2bf0158456b6f1b36d/src/views/taskbar.js#L39-L44) → [view.js 65–69](https://github.com/newman655200/KnitScape/blob/0b1c43de94715d27efe18a2bf0158456b6f1b36d/src/views/view.js#L65-L69) → [fabricTextureWorkbench.js 463–477](https://github.com/newman655200/KnitScape/blob/0b1c43de94715d27efe18a2bf0158456b6f1b36d/src/views/fabricTextureWorkbench.js#L463-L477) 和 [fabricTextureWorkbench.js 524–547](https://github.com/newman655200/KnitScape/blob/0b1c43de94715d27efe18a2bf0158456b6f1b36d/src/views/fabricTextureWorkbench.js#L524-L547) | 工作台从 `GLOBAL_STATE.fabricTextureBake` 取已生成的结果，已有斜视预览、分通道显示及面选择 | 20 mm 斜视图和通道查看器里的平铺图都不能替代原始周期纹理 |
| [service.mjs 13–16](https://github.com/newman655200/KnitScape/blob/0b1c43de94715d27efe18a2bf0158456b6f1b36d/tools/local-service/service.mjs#L13-L16) 和 [service.mjs 161–194](https://github.com/newman655200/KnitScape/blob/0b1c43de94715d27efe18a2bf0158456b6f1b36d/tools/local-service/service.mjs#L161-L194) | 当前完整出图每面 7 个通道加 1 张预览，两面共 16 项。最终几何尺寸在 `geometrySummary.W/H`，另有各面像素尺寸和高度范围 | 保留 W、H 两个值。禁止把像素数、输入密度、请求的 px/mm 或预览尺寸当成最终几何尺寸 |
| [fabricTextureWorkbench.js 227–248](https://github.com/newman655200/KnitScape/blob/0b1c43de94715d27efe18a2bf0158456b6f1b36d/src/views/fabricTextureWorkbench.js#L227-L248)、[importers.js 76–86](https://github.com/newman655200/KnitScape/blob/0b1c43de94715d27efe18a2bf0158456b6f1b36d/src/actions/importers.js#L76-L86)、[yarnAssetRegistry.js 21–60](https://github.com/newman655200/KnitScape/blob/0b1c43de94715d27efe18a2bf0158456b6f1b36d/src/yarnTexture/yarnAssetRegistry.js#L21-L60) | 新出图与重开的包均有资产引用。注册表能按需加载 Blob，并管理共享 URL | 用 `bake.assets[面名_通道名].assetRef` 查 `yarnAssetRegistry.getBlob`。不重新读取纱线扫描图，不撤销共享 URL |
| [projectPackage.js 47–90](https://github.com/newman655200/KnitScape/blob/0b1c43de94715d27efe18a2bf0158456b6f1b36d/src/actions/projectPackage.js#L47-L90)、[projects.mjs 19–22](https://github.com/newman655200/KnitScape/blob/0b1c43de94715d27efe18a2bf0158456b6f1b36d/scripts/fixtures/project-session-ui/projects.mjs#L19-L22) | 合法包可只含部分资产。已有合成测试项目恰好只有正面预览，`geometrySummary` 为空 | 包能打开不等于能显示定尺双面样片。把附加检查放在三维读端，避免旧项目被拒绝打开 |
| [fabricBakeExport.js 36–47](https://github.com/newman655200/KnitScape/blob/0b1c43de94715d27efe18a2bf0158456b6f1b36d/src/domain/fabricBakeExport.js#L36-L47)、[projects.mjs 201–213](https://github.com/newman655200/KnitScape/blob/0b1c43de94715d27efe18a2bf0158456b6f1b36d/tools/local-service/projects.mjs#L201-L213) | `CLO贴图/` 导出每面 5 张图，元数据可列出更多资产，去掉了运行时引用 | 导出目录适合做独立对照。产品入口建议直接消费项目出图，省去导出、选目录和重导入 |

**尺寸和来源**　横向沿针位，纵向沿路序。建议显示“一循环 W × H mm”、出图来源及是否匹配当前项目。按纱长定尺寸时，另看 `cell.derived`，其中没有模拟织后氨纶回缩。胚布模式的 `cell.greige.gsm` 属于工艺推导。保留这些区别，避免统一写成“成品实测”。见 [fabricBakeInput.js 7–60](https://github.com/newman655200/KnitScape/blob/0b1c43de94715d27efe18a2bf0158456b6f1b36d/src/domain/fabricBakeInput.js#L7-L60)、[fabricBakeInput.js 64–101](https://github.com/newman655200/KnitScape/blob/0b1c43de94715d27efe18a2bf0158456b6f1b36d/src/domain/fabricBakeInput.js#L64-L101)、[lengthSizing.js 120–132](https://github.com/newman655200/KnitScape/blob/0b1c43de94715d27efe18a2bf0158456b6f1b36d/src/fabricGeometry/lengthSizing.js#L120-L132)。

### F.2　已复现的兼容性问题

**仅含预览的合成项目能导入，但点击面料纹理后报错，工作台没有出现。** 若沿用此入口，外层页面可能先于布片视图失败。请 Claude 裁定是否在第一步让现有工作台容许技术信息缺项，或在复现后停下回报，另行安排。建议保留文件原始数据，缺失的技术信息显示为不可用。

| 记录 | 同一份 `main` 隔离快照和仓库夹具 | 观察结果 |
|---|---|---|
| H1　准备失败 | 初次快照漏了 `scripts/lib/fabric-texture-png.mjs`，Vite 加载配置即退出 | 未进入浏览器，不计入有效复核。补齐同一提交的 `scripts/` 后再运行 |
| H2　复现 | 从项目对话框打开 `Current preview.knitscape`，确认项目名和纱线表后点击“面料纹理（实验）” | 导入成功。`technicalInformation` 读取 `generator.device.type` 时抛出 TypeError，DOM 中找不到 `#fabric-texture-workbench`，导航仍显示“三角座 / 排针” |
| H3　对照 | 新浏览器会话通过同一入口打开 H2 同批的 `SOP.knitscape`，没有烘焙结果 | 工作台打开并显示“还没有出图结果”，未捕获页面异常 |

**复核路径**　用 [projects.mjs 8–27](https://github.com/newman655200/KnitScape/blob/0b1c43de94715d27efe18a2bf0158456b6f1b36d/scripts/fixtures/project-session-ui/projects.mjs#L8-L27) 的 `prepareProjects` 从仓库 `public/current-SOP.knitscape` 生成两包。两份 `project.json` 逐个顶层字段对比，仅 `fabricTextureBake` 和 `requiredCapabilities` 有别。按 [projectsDialog.js 115–128](https://github.com/newman655200/KnitScape/blob/0b1c43de94715d27efe18a2bf0158456b6f1b36d/src/views/projectsDialog.js#L115-L128) 从文件选择器导入，等项目名匹配、对话框关闭、`data-pending="false"`、DOM 静止 250 ms 和两个动画帧后点击。H2 等到异常，H3 等到空态标题，再等界面稳定读取。Chrome 159.0.8154.113 无头，1510 × 975。共两次有效入口检查。H2 的重复异常来自同一次点击，未验证其他历史项目。

**与源码对应**　[fabricTextureWorkbench.js 560–564](https://github.com/newman655200/KnitScape/blob/0b1c43de94715d27efe18a2bf0158456b6f1b36d/src/views/fabricTextureWorkbench.js#L560-L564) 在构建页面时调用 [fabricTextureWorkbench.js 435–453](https://github.com/newman655200/KnitScape/blob/0b1c43de94715d27efe18a2bf0158456b6f1b36d/src/views/fabricTextureWorkbench.js#L435-L453)，即使隐藏技术详情也会求值。H2 的第一个异常在第 448 行。第 451 行还读取 `heightRangeMm.map`，该夹具也没有这个字段。后者为静态风险，未绕过首个异常另测。无出图对照以空态标题为准，此时没有待核对的出图签名。

**区分损坏的项目包。** 声明过的 ZIP 条目缺失、登记长度与条目不符，已有 [projectPackage.js 246–268](https://github.com/newman655200/KnitScape/blob/0b1c43de94715d27efe18a2bf0158456b6f1b36d/src/actions/projectPackage.js#L246-L268) 和 [packageCommon.js 46–59](https://github.com/newman655200/KnitScape/blob/0b1c43de94715d27efe18a2bf0158456b6f1b36d/src/actions/packageCommon.js#L46-L59) 的导入拒绝路径，继续保持。这里要处理的是可导入的合法资产子集，或导入后读取、解码才失败的资产。

### F.3　仅针对叠加现有贴图的读取和失败处理

1. **只读一份出图。** 检查 W、H 是有限正数，所需两面各通道存在，能解码，像素尺寸彼此匹配并与面元数据一致。若显示项目材质，建议每面用 `baseColor`、`normal`、`roughness`、`opacity`。缺少必需图时指出具体面和通道，模拟可继续使用带材料标记的布面。height、AO、DirectX 法线先不参与。不得复制正面冒充反面。
2. **沿用现有签名。** [fabricTextureWorkbench.js 182–208](https://github.com/newman655200/KnitScape/blob/0b1c43de94715d27efe18a2bf0158456b6f1b36d/src/views/fabricTextureWorkbench.js#L182-L208) 和 [fabricTextureWorkbench.js 533–545](https://github.com/newman655200/KnitScape/blob/0b1c43de94715d27efe18a2bf0158456b6f1b36d/src/views/fabricTextureWorkbench.js#L533-L545) 已区分 `pending / current / stale / unknown`。校验中等待，匹配后再标为当前。过期或未知时请 Claude 裁定是否允许带明显标记查看历史结果。签名与贴图就绪分别判断。下载时只有明确过期才写 `true`，不能凭 `projectChangedSinceBake=false` 宣称当前，见 [fabricTextureWorkbench.js 297–304](https://github.com/newman655200/KnitScape/blob/0b1c43de94715d27efe18a2bf0158456b6f1b36d/src/views/fabricTextureWorkbench.js#L297-L304)。
3. **限定资源所有者。** 解码开始时记住项目、出图和本次视图，完成时再核对。切项目、重烘焙或关页后，晚到的旧图不能覆盖新图。退出时释放本视图创建的纹理、几何、监听和绘制资源，不影响已有二维预览。沿用 [fabricTextureWorkbench.js 76–116](https://github.com/newman655200/KnitScape/blob/0b1c43de94715d27efe18a2bf0158456b6f1b36d/src/views/fabricTextureWorkbench.js#L76-L116) 的重置边界。相机、弯曲和缩放仅为临时视图状态，避免触发 [projectSession.js 4–23](https://github.com/newman655200/KnitScape/blob/0b1c43de94715d27efe18a2bf0158456b6f1b36d/src/actions/projectSession.js#L4-L23) 的未保存标记。
4. **把浏览和出图区分开。** 完整资产离线可读时，查看不应依赖 Blender 或重新发起 [fabricTextureWorkbench.js 268–285](https://github.com/newman655200/KnitScape/blob/0b1c43de94715d27efe18a2bf0158456b6f1b36d/src/views/fabricTextureWorkbench.js#L268-L285) 的出图作业。无出图、显卡能力不足或渲染初始化失败时，保留原页面和现有功能，明确缺什么。

## 附录 G　研究版本、复核方式与边界

- **上游**为 [Humanoit 1.4.0，b802c2a](https://github.com/azakhary/humanoit/commit/b802c2a8429c640fa871c23e3491e76a5778f9f4)。完整下载超时后，按固定提交树逐文件读取并核对 Git blob。共校验 333 个文件，含 `src/clothing` 下全部 170 个 JS 文件和 `scripts/cloth-bake` 下全部 17 个文件。重点沿本文列出的入口和调用关系核读，未逐行审计整仓。见清单 `verified-files.json` 和 取材与运行记录 `runs.txt`。
- **上次核对本地源码和页面时**为 KnitScape `main` 的 `0b1c43de94715d27efe18a2bf0158456b6f1b36d`。原有 `src/views/fabricTextureWorkbench.js` 换行修改、未跟踪 `PBR/` 均保留。此次交接仅修订本文，未改功能。KnitScape 的浏览器检查限于附录 F.2 的入口复核，未运行 npm 验证脚本或构建。
- **前期研究运行**为 Node 20.17.0、Python 3.12.13、NumPy 2.5.3。选取的上游测试共 21 项，19 通过、0 失败、2 跳过。JS 布片 5 项 `R1-cloth-sheet.log` · 静态停止 3 项 `R2-rest.log` · 纸样与物性 11 项通过、2 项跳过 `R4-pattern.log`。跳过的是本机 NeDO 收边和用户自带 ZFAB 库。另有 R3 请求探针、R5 六组短程 `R5-swatch.json` 与 R6 六组独立长程 `R6-swatch.json`，均未混入上游测试计数。
- **数值来源**为上游代码、合成样片和本地历史烘焙数据。R3 使用上游 jersey 起始值，克重 180 g/m²，厚度 1.8 mm。R5/R6 用上游单测的 92 g/m²、1 mm 及无量纲预览设置，属于数值夹具，均未测量。位移是模拟坐标换算毫米后的软件读数。未运行完整编辑器、NeDO 权重和 GPU 试衣，未实际导出 GLB 或用实物标定。
- **上游声明**见 [LICENSES.md 1–5](https://github.com/azakhary/humanoit/blob/b802c2a8429c640fa871c23e3491e76a5778f9f4/LICENSES.md?plain=1#L1-L5) 与 [LICENSES.md 50–53](https://github.com/azakhary/humanoit/blob/b802c2a8429c640fa871c23e3491e76a5778f9f4/LICENSES.md?plain=1#L50-L53)。原始编辑器代码为 MIT，布料运行时另行安装。项目固定的 [NeDO Blender 集成](https://github.com/Ni-zav/nedo-blender/blob/50feb2ca5fa6e9c20010ca0a78c32f7b3c757720/THIRD_PARTY_NOTICES.md) 标注 GPL-3.0-or-later，列出的上游组件及 [NeDO-Metal](https://github.com/eDeveloperOZ/NeDO-Metal/blob/6322482fb651c9f0c5016c982587b8d3acc442a2/LICENSE) 另有 Apache-2.0 条款。后续若分发代码、权重或角色资源，按实际选用的组件复核。

**仅从 GitHub 复核的顺序**　先读 §1 的实际入口与悬挂分支，用上游 `tests/clothing/cloth-sheet.test.mjs` 的 `swatch()` 和第 66–89 行操作复核 §2.1。依 §2.2 变更调度频率时，按模拟时间采样目标，每次重建初始样片。附录 F 单独核对项目出图与导入边界。上游按固定提交，在附录 C.2 对单片分别序列化 `garmentInput(...).input`，比较请求和 UV。在 C.1 为每个组合新建一次 `clothSheet`，初始网格顶点为 `((i−8)×10, 1300, j×10) mm`，i、j 均取 0 到 16，传入求解时转为米。对照第 600 帧的末端和最后 60 帧的范围。复核第一阶段方案无需安装原生试衣后端。

**本地留档**　`C:\Users\liuchen\Documents\KnitScape\archives\humanoit-research-20261228-102239`。H1 至 H3 的启动记录、两次有效检查的页面截图、比较判定和文档核对结果在 `handoff/`。R1 至 R6 的短文件名指归档根目录的原始记录。本轮 R7 单次序列及 R8 六组调度对照均在 `simulation-review/`，含 `r7.mjs`、`R7.json`、`r8.mjs`、`R8.json`、控制台记录及离线轨迹回放。运行环境为 Node 20.17.0，两轮均未修改上游求解器。原始轨迹可脱离浏览器复核。固定源文件、探针、逐帧数据、完整日志及交互报告留在项目外，未随交接提交。文内列出了评审所需的输入、关键读数、局限和固定版本链接。
