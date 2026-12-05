# KnitScape 开发约束

本文件给后续 Codex / Agent / 人工开发者使用。

## 1. 唯一主线

历史主线起点：`2a1efc16d94cdab548b0ea96e9c64c462cd7c3f5`。

2026-10-17 核对的当前 `main` HEAD：

`7ababf264d495f6b96d4d66652c529424938ac4d`

FACT：该 main 包含历史起点；P0 软件行为基线报告指向当前 HEAD。工作区另有已有未提交材料解析改动，不能将其误称为干净 baseline，也不得回滚覆盖。每次接手须重新核对实际 HEAD / status，以上不是要求固定在旧 commit。

当前只允许从 `main` 继续开发。

不要恢复或引用：

- KnitScape V2 / L0–L6 路线；
- 已删除的 V2 文档和 `v2.*` 标签；
- 旧 `needleExecution.js` / `arrangedChart` 语义；
- `v1.3.0-needle-execution` 中已经被 `9b80ef8` 撤销的实现方向。

## 2. 领域边界

必须保持以下概念独立：

- Pattern / Repeat：设计组织数据；
- Needle Arrangement：针位对应的 Needle Type ID 循环；
- Single Jersey Cam Program：每个 Needle Type × Feed 的 K/T/M 动作；
- Machine Execution：由 Cam + Needle 纯计算产生；
- Simulation：消费组织/机器结果，不自行解释 Cam 或排针规则。

排针不得改变 Pattern 本体。
Cam Program 不得直接写入 Pattern。

## 3. 当前机器执行入口

核心纯函数：

`src/domain/singleJerseyMachine.js -> resolveSingleJerseyOperations()`

调用/适配链：

`src/components/runSimulation.js`
→ `src/components/singleJerseyExecutionInput.js`
→ `resolveSingleJerseyOperations()`
→ `src/adapters/singleJerseySimulationInput.js`
→ Simulation

不要复制第二套机器执行逻辑到 UI、exporter 或 simulation 内。

## 4. 当前明确缺口

FACT：当前项目导出/包白名单及导入链已包含 `needleArrangementInputs`、`needleArrangement`、`singleJerseyCamProgram`、Gauge、Library/Feed targets；“机器字段尚未保存”是旧说明，不能再作为下一任务。

当前阶段（2026-12-05 更新）：

- FACT：2026-10-20 已收到生产确认——23 / 8 cm/100机针为拆纱放松实测，牵伸倍率 3.0（氨纶织造态参考 24），见 [YARN_LENGTH_CONTRACT.md](docs/YARN_LENGTH_CONTRACT.md) 顶部。旧的 `P0-C0 Correctness Preparation` 及“七问全部 PENDING”是 10-17 快照，已过时，不得再作为阻塞或下一任务。
- FACT：纱长线已闭合——指定 SOP 包 16 槽收敛，回归保护齐全。不再继续打磨求解器。
- FACT：2026-11-21 删除旧三维样布、TEST_ONLY 三维实验及松弛工作台属于历史，旧实现见 `fc56f2b`；之后按任务书实现了 T1 [面料形态求解](src/fabricForm/solveFabricCell.js)、[面料纹理](src/fabricTexture/fabricTexturePipeline.js)和[结构几何](src/fabricGeometry/index.js)（FT-1～FT-2b），以及结构中心线导出与 Blender 烘焙试验（[BL-0](docs/BL0_BLENDER_BAKE_TASK.md)）；当前任务以 [NEXT_TASK.md](docs/NEXT_TASK.md) 末行为准。
- UNKNOWN：真实纱径及其他物性；不得用默认值冒充实测。

以 [NEXT_TASK.md](docs/NEXT_TASK.md)、[当前架构](docs/ARCHITECTURE.md)、[纱长契约](docs/YARN_LENGTH_CONTRACT.md) 为当前交接入口。

## 5. 修改要求

每次功能开发：

1. 先确认当前 `main`；
2. 先读 `docs/KnitScape_当前功能与算法.md` 与 `docs/NEXT_TASK.md`；
3. 尽量新增纯函数并补验证脚本；
4. 不把业务规则复制进多个组件；
5. 不建立“旧版/新版”并行运行路径；
6. 不因 UI 需求破坏 Machine Domain；
7. 完成后运行相关 `npm run validate:*` 和 `npm run build`。

文档任务不属于功能开发；不把历史npm通过写成本轮验证。任何影响物理结果的数据须说明Value、Unit、Source、Measurement/derivation principle、Confidence、Applicable state；未知不补默认“实测”。完整规则见 [PROCESS_VALIDATION.md](docs/PROCESS_VALIDATION.md)。

## 6. 文件归档位置（2026-10-31 用户要求）

不要在用户桌面新建本项目的报告、截图、备份、测试包或构建输出目录。

- 主项目继续位于 `C:\Users\liuchen\Desktop\knitscape`。
- 项目外证据统一放在 `C:\Users\liuchen\Documents\KnitScape\archives`，按任务/日期建子目录。
- 已有桌面辅助目录迁移映射见 `C:\Users\liuchen\Documents\KnitScape\path-map.json`；历史报告中的旧路径保留为当时记录，查找文件时按映射定位。
- 当前指定 SOP 包的新路径为 `C:\Users\liuchen\Documents\KnitScape\archives\knitscape-sop-retest-2026-10-29\browser-continuation\SOP-restored-23-8x3-retest.knitscape`。
- 当前临时细线试验及截图目录位于 `C:\Users\liuchen\Documents\KnitScape\archives\knitscape-structure-trial-20261031-191950`。

## 7. 实现与验收（2026-11-18 用户要求）

以实现用户可用的功能为主。按优先级一次处理一个问题，先从实际入口复核问题，优先复用已有实现和验证。只为已经出现的问题或明确的工艺约束写代码。每项由实现者亲自验收，达成该项预期效果后再开始下一项。

## 8. 协作流程（2026-11-25 用户要求）

- 分工：架构师（Claude）负责架构设计、编写任务书、审查提交；执行工程师（Codex）按任务书实现、验证、提交；用户决定方向和优先级。
- 每个开发任务都有一份任务书，放在 `docs/` 下（例如 `docs/R1_REFACTOR_TASK.md`）。任务书写明范围、禁止事项、验收、停止条件和回报格式，执行时以任务书为准。没有任务书的功能开发不开工。
- 任务书里的每一步单独提交，回报写在提交信息正文里，提交后立即推送 `origin main`。架构师只从 GitHub 读取代码和提交信息。
- 遇到任务书列出的停止条件，停下并用文档提交回报，等待架构师或用户的指示，不自行变通。
- 完整日志和大体积证据仍按 §6 放在 `C:\Users\liuchen\Documents\KnitScape\archives\`，提交信息中写明路径。

## 9. 执行与验证约定（2026-12-05）

1. 测试启动器、临时副本和运行产物放在仓库工作区以外，即 [§6 归档目录](#6-文件归档位置2026-10-31-用户要求)，不进提交。
2. 比较上一次运行结果和启动下一次运行分两步做：比较完、判定写下来以后，再决定是否启动；约定来源见 [C2-2 任务书 §3.3](docs/C2_2_DOCS_TASK.md#33-agentsmd)。
3. 浏览器读数的等待条件要覆盖每一个被比较的字段，至少包括相关计算已结束（例如三角座 / 排针页纱线表的 `data-pending="false"`，见[纱线表](src/views/feedYarnTable.js)）和界面已渲染或 DOM 静止；不能用状态的初始值作等待条件。
4. 所有运行（含无效、中断）照实记录，不挑选、不补造；中断后续跑的部分单独记录、单独计数；约定来源见 [C2-2 任务书 §3.3](docs/C2_2_DOCS_TASK.md#33-agentsmd)。
5. 收到任务书或裁定附件，先核对 HEAD 和附件 SHA-256，只执行到附件写明的停下点；约定来源见 [C2-2 任务书 §3.3](docs/C2_2_DOCS_TASK.md#33-agentsmd)。
