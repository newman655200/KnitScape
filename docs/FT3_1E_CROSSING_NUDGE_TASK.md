
# FT-3-1e 任务书：交叉事件的尺寸微调重试（精简执行）

- 起草：架构师（Claude），2026-12-08；依据 `main @ aadce1d`；用户 2026-12-08 14:06 同意做，14:10 要求**用最精简的方式做：不重复验证，不添加不必要的代码**。
- 背景：FT-3-1d §12.4 记录 2。交叉事件对尺寸非常敏感，最终运行碰上时，把尺寸改一点点通常就没有了。
- 授权：一个 `feat` 提交，改动限于 §5；只运行 §3 所列的两个检查与 `npm run build`；本机只跑 §4 的一次几何验证（**不需要 Blender，也不需要开发服务器**）；停下等架构师审查。
- **精简要求**：只写本文件要求的代码；不重构、不加辅助函数或注释以外的东西、不改格式；不加 verify 步骤、不在仓库里新增归档；已经通过的运行不重跑；不跑全量 `npm run validate`，不做构建对照（本任务改动的文件都不被页面导入，正式构建不受影响）。
- 本步**不做**：页面（FT-3-2b）；中间运行的处理（仍只记录）；其他 `stopCondition` 的重试；`density` 模式的任何改动。

## 1. 规则（只改 `src/fabricGeometry/lengthSizing.js`）

1. 新增导出常量（注明“暂定，依据 FT-3-1d 实机”）：`NUDGE_STEP = 0.003`、`MAX_NUDGES = 2`。
2. **触发**：某次运行判为收敛（所有主纱残差在容差内），**且** `stopCondition` 恰好是 `UNEXPLAINED_CROSSING_EVENT`，**且**质量达标。其他情况与 FT-3-1d 完全相同（`stopCondition` 为其他值仍是 `GEOMETRY_FAILED`；质量不达标仍是 `YARN_LENGTH_TOO_SHORT`）。
3. **微调运行**：系数映射与触发的那次相同；尺寸 `scale × (1 + d)`。第一次：主纱残差平均值 < 0 时 `d = +NUDGE_STEP`，> 0 时 `d = −NUDGE_STEP`，等于 0 时取正；第一次不被接受时，第二次取相反符号，仍以触发那次的 `scale` 为基准。尺寸照旧按 `ratio.wpc / scale` 传入。
4. **接受**：微调运行 `stopCondition` 为空、质量达标、所有主纱残差在容差内，就以它为最终结果，不再继续。
5. **都不被接受**：`GEOMETRY_FAILED`，`details` 为触发那次的 `{ run, stopCondition, rhoSeg, S }` 加 `nudges: [{ run, factor, stopCondition, rhoSeg, rhoOwn, maxSegmentStrain, residualMin, residualMax }]`。
6. **次数与进度**：微调不占 `MAX_RUNS`；`onRun` 的 `max` 改为 `MAX_RUNS + MAX_NUDGES`（6），微调运行的 `index` 接着往下数。服务不用改。
7. **记录**：微调运行照常进 `sizing.runs`，只在微调运行的记录里多一个键 `nudge`（带符号的 `d`）；普通运行记录不变。`sizing` 加 `nudgeStep`、`maxNudges`。
8. **验证用参数**：`buildLengthSizedGeometry` 加可选参数 `tolerance`（默认 `LENGTH_TOLERANCE`），只给 §4 用；服务与结构导出入口不传它。

## 2. 不变的地方

未触发微调时，行为、尺寸、系数、记录与 FT-3-1d 逐位相同。签名、配方版本、项目包格式、服务接口、`density` 模式都不变。

## 3. 检查

- 在现有 `scripts/fixtures/fabric-yarn-length-size/sizing.mjs` 里用现有替身，以**尽量少的用例**覆盖：第一次微调被接受（核对符号、基准 `scale`、系数不变）；第一次不被接受、第二次被接受；两次都不被接受（`details.nudges` 两条）；收敛那次是 `CROSSING_FLIPPED` 时不微调；进度 `max` 为 6。可以合并成两三个用例。
- 只允许改的现有期望：`sizing.mjs` 里 `max: 4` 改为 6、`failure('GEOMETRY_FAILED', 2, [{}, { stopCondition: crossing }])` 改用 `CROSSING_FLIPPED`、记录字段集合加 `nudgeStep`、`maxNudges`；`service.mjs` 里 `geometryRun` 的 `max: 4` 改为 6。
- 运行：`npm run validate:fabric-yarn-length-size`、`npm run validate:yarn-library-service`（它加载结构导出入口），以及 `npm run build`（只确认成功）。

## 4. 本机验证（一次，几何）

- 用仓库外的一次性脚本（放本机归档 `FT-3-1e\`，不提交），输入与 FT-3-1d §8.1 相同的 SOP 项目与物性，主纱 2.6 mm/针，`ratio = { wpc: 22.6, cpc: 44.5, source: "processCardDerived" }`、`kb = 0.002`、`tolerance = 0.0103`，直接调用 `buildLengthSizedGeometry`（项目读入与纱线 ID 规范化同结构导出入口）。
- 判据：第 1、2 次运行记录与 FT-3-1d `summary.json` 的 `steps.yarn-length-long.runs[0]`、`runs[1]` 逐位相同（这同时证明未触发时行为不变）；第 2 次触发微调。不满足就停下回报。微调结果（被接受或 `GEOMETRY_FAILED`）照实记录，不算失败。
- 记录写进 §8：每次运行的 `scale`、`stopCondition`、rhoSeg / rhoOwn、最大段应变、残差范围、耗时，以及最终结果。

## 5. 改动范围

- 允许改：`src/fabricGeometry/lengthSizing.js`、`scripts/fixtures/fabric-yarn-length-size/sizing.mjs`、`scripts/fixtures/fabric-yarn-length-size/service.mjs`（只改 §3 所列期望）、`docs/FT3_1D_YARN_LENGTH_SIZE_TASK.md`（只追加 §12.4）、`docs/FT3_1E_CROSSING_NUDGE_TASK.md`、`docs/NEXT_TASK.md`（末尾一行）。
- 其他文件都不改。真需要改别处时停下回报。

## 6. 停止条件

1. HEAD 或附件哈希不符。
2. 现有检查要改 §3 所列以外的期望值；§4 第 1、2 次没有逐位复现或没有触发微调。
3. 需要改 §5 以外的文件。
4. 外部中断不算失败，从中断那一步重跑；其他问题按最接近本文件意图的方式处理，在 §8 列出“偏离任务书”。

## 7. 停下点

一个 `feat` 提交推送 `main`（含 FT-3-1d §12.4、本文件与 §8、`NEXT_TASK.md` 末尾一行：“FT-3-1d 结案（§12.4）；FT-3-1e：交叉事件的尺寸微调重试，见 FT3_1E_CROSSING_NUDGE_TASK。”）；逐个文件显式暂存；不更新 ui-preview；停下等架构师审查，不开始 FT-3-2b。提交信息写：两个检查与 build 的结果、§4 每次运行的数据与最终结果、偏离之处。

## 8. 执行记录（Codex 填写；架构师审查意见原文追加在此）

### 8.1 2026-12-08 范围停止回报

**FT-3-1d 已按 §12.4 结案。FT-3-1e 触发 §6 第 3 条，停在修改代码之前。** §3 要求服务检查断言 `geometryRun.max === 6`。这项检查使用的几何替身固定输出 4，修改该输出需要扩充 §5 的文件范围。

接收时 `main` 和 `origin/main` 均为 `aadce1d6bac91c28e5a58d6282d87d51587ee05a`，已跟踪文件无改动。附件 82 行，接收及归档后 SHA-256 均为 `cfe8ae0cc17d84ee36a818c974bd350758509856434da081a0295c66c59be8e2`。原件保存在 `C:/Users/liuchen/Documents/KnitScape/archives/ft3-blender-page-2026-12-05/FT-3-1e/FT-3-1d结案与FT-3-1e任务书_精简版_给Codex.md`。

#### 进度值的来源

1. [纱长检查入口](../scripts/validate-fabric-yarn-length-size.mjs) 第 30 行加载 [服务检查](../scripts/fixtures/fabric-yarn-length-size/service.mjs)。后者第 41、47–49、129 行为 `length-success` 注入几何子进程，执行 `scripts/fixtures/fabric-bake-service/process.mjs`，跳过实际的 `buildLengthSizedGeometry`。
2. [子进程替身](../scripts/fixtures/fabric-bake-service/process.mjs) 第 26 行固定打印 `FT3_GEOMETRY_RUN ${index} 4`。[进度解析](../tools/local-service/process.mjs) 第 39–40 行直接取第二个数字作为 `max`，[服务](../tools/local-service/service.mjs) 第 58 行原样返回。
3. 因此只按 §3 把服务检查第 67 行的期望改为 6，首轮就会收到 `{ index: 1, max: 4 }`。即使实际几何已上报 6，这个替身仍会给出 4。

**待裁定**：建议将 `scripts/fixtures/fabric-bake-service/process.mjs` 纳入 §5，仅允许把第 26 行进度输出末尾的 `4` 改为 `6`。生产服务可继续原样转发。

本轮为静态核对，按 §6 和 AGENTS.md §8 提交文档回报。代码改动、两项 npm 检查、构建、§4 实机几何运行均为 0 次。偏离任务书仅为交接行按实际停止状态记录，待裁定后继续。

### 8.2 架构师裁定（2026-12-08）

- 依据 `main @ a021b90`。架构师核对：该提交只改 3 个文档文件；`scripts/fixtures/fabric-bake-service/process.mjs` 第 26 行确实固定打印 `FT3_GEOMETRY_RUN ${index} 4`。停止正确，是任务书漏查了这个替身。
- **裁定（取更少改动的做法）**：§3 中“`service.mjs` 里 `geometryRun` 的 `max: 4` 改为 6”这一项**取消**。服务检查只验证服务原样转发替身打印的数字，保持 4 不变；`process.mjs` 与 `service.mjs` 都不改。`max` 为 6 只在 `sizing.mjs` 里（`onRun` 的进度）检查。
- §5 的允许范围相应去掉 `scripts/fixtures/fabric-yarn-length-size/service.mjs`；其余不变。

### 8.3 2026-12-08 按 §8.2 裁定恢复执行

- 接手时 `main` 与 `origin/main` 均为 `a021b90477ffb433f86c0da8ee9ca4f63aa0e423`。裁定 15 行，SHA-256 为 `db1053260237f7385e8c910e89ae3ee55f027eca0538533af6cc66aac829330c`。§8.2 保留裁定原文。
- 仅对残差收敛、质量达标且发生 `UNEXPLAINED_CROSSING_EVENT` 的轮次微调。第一次按主纱平均残差确定方向，第二次反向，两次都沿用触发轮的尺度基准和逐纱系数。普通计算最多 4 轮，微调最多 2 轮，实际进度上限为 6。`runs[].nudge` 记带符号的相对变化 d，失败详情中的 `factor` 记实际倍率 1 + d。
- `npm run validate:fabric-yarn-length-size` 通过。新增三例覆盖首次接受、反向接受、普通第 4 轮触发后两次均被拒绝。另核对 `CROSSING_FLIPPED` 直接失败、进度上限 6 和既有服务替身上限 4 的转发。`npm run validate:yarn-library-service` 通过 6/6。`npm run build` 成功。三项各执行一次，退出码均为 0。
- §4 只调用一次 `buildLengthSizedGeometry`。复用 FT-3-1d 第 5 步留存的 SOP 包和 `job.json` 物性，按结构导出入口读取并规范化纱线 ID。八路主纱 2.6 mm/针为验证场景，工艺卡推导的起始横密和路密为 22.6 纵行/cm、44.5 路/cm，`kb=0.002`。只在本次调用传入 `tolerance=0.0103` 以复现触发条件，服务默认容差为 0.01。

| 轮次 | scale | nudge | stopCondition | rhoSeg | rhoOwn | 最大段应变 | 主纱残差范围 | 耗时（秒） |
| ---: | ---: | ---: | --- | ---: | ---: | ---: | --- | ---: |
| 1 | 1 | — | null | 0.95466544 | 0.96224144 | 0.06417739 | -20.369080% 至 -13.044909% | 131.509 |
| 2 | 1.3781080751818267 | — | UNEXPLAINED_CROSSING_EVENT | 0.96761821 | 0.99147897 | 0.07180638 | -1.018091% 至 +0.699922% | 99.985 |
| 3 | 1.382242399407372 | +0.003 | UNEXPLAINED_CROSSING_EVENT | 0.96768100 | 0.99148257 | 0.07180940 | -0.869404% 至 +0.908585% | 99.849 |
| 4 | 1.3739737509562813 | -0.003 | UNEXPLAINED_CROSSING_EVENT | 0.96754398 | 0.99147433 | 0.07180367 | -1.166831% 至 +0.491307% | 100.494 |

第 1、2 轮的全部记录与 FT-3-1d 归档 `steps.yarn-length-long.runs[0]`、`runs[1]` 逐位相同。第 2 轮触发微调，主纱平均残差为负，先试 +0.3%。+0.3% 后主纱残差达标，交叉事件仍在。−0.3% 后该事件仍在，且最小残差低于 −1.03%。两次微调均未被接受，返回 GEOMETRY_FAILED，详情指向第 2 轮并附两次微调记录。各轮合计 431.838 秒，按相邻 `onRun` 及函数结束时间计。

§4 的逐位复现与触发判据通过，微调结果按规定如实记录。§8.1 的范围冲突已按 §8.2 处理，本轮无其他偏离。原件、日志、构建产物、一次性脚本及完整读数均在 `C:/Users/liuchen/Documents/KnitScape/archives/ft3-blender-page-2026-12-05/FT-3-1e/`，逐轮明细见 `geometry/result.json`。按 §7 停下等架构师审查。
