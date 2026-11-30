# W1-1 停止记录：待更新期间旧求解数值的显示超出文件白名单

日期：2026-11-30（Asia/Shanghai）。状态：**已开始实现，按任务书 §4 范围限制停止，等待架构师裁定；W1-1 未完成。**

## 基线与附件

- 接手为 `main @ 286bc8d42b1ee85fd1af82bab14614ca2bc18330`，已跟踪文件无改动。
- 附件 125 行，SHA-256 为 `051c0e2e1344f2c83fa483ff33579623de668600ee044ae792bee7495e1b3923`，与用户转达值一致；不存在附件差异行。
- 原附件已移至 `C:/Users/liuchen/Documents/KnitScape/archives/w1-yarn-simulation-worker-2026-11-30/W1-1/W1_机器预览计算Worker任务书.md`。
- [W1_YARN_SIMULATION_WORKER_TASK.md](W1_YARN_SIMULATION_WORKER_TASK.md) 是逐字节相同的仓库副本；本停止记录独立保存，不改任务书原文。
- 接手时另有两份未跟踪 T6a 材料，本轮未修改、未提交。

## 停止原因与证据

任务书 §3.4 要求：“待更新期间旧的最终织物和旧的求解结果保留显示（变淡）”。§4 又规定：“其他文件需要改时先停下报告。”当前实现并没有旧求解数值的显示缓存；将“保留旧数值”视为既有行为的前提不成立。

以下行号以接手基线 `286bc8d` 为准：

| 位置 | 当前行为与影响 |
|---|---|
| `src/actions/singleJerseyCamProgram.js:208–209` | 实际纱长编辑入口 `commitFeedYarnFields()` 与新目标一起 dispatch 空 `yarnLengthSolverResults`，早于协调器接收该变更。这个文件不在白名单中。 |
| `src/components/runSimulation.js:322–324` | 计算失效时继续清空当前求解结果，并将当前有效性置为 `DESIGN_PREVIEW`。 |
| `src/views/feedYarnTable.js:175` | 表格直接调用 `getYarnLengthFeedbackRows(GLOBAL_STATE)`，没有读取上一份快照作为待更新显示数据。该文件不在白名单中。 |
| `src/views/yarnLengthSolverFeedback.js:14–18` | 按当前 target 和输入 signature 匹配结果；即使强行保留旧全局结果，修改纱长后的旧结果也会被过滤。该文件不在白名单中。 |
| `src/views/feedYarnTable.js:160` | 没有匹配结果时，求解值显示 `—`，而非旧数值。 |
| `scripts/validate-preview-mode-isolation.mjs:198,201,213,248` | 既有断言明确要求待更新时 `yarnLengthSolverResults` 为 `[]`；任务书 §3.3 要求同步路径的 dispatch 内容保持现状，§7.2 禁止放宽既有断言。 |

本轮在恢复的基线代码上执行了独立复现：目标由 23 改为 25 时，真实 action 清空结果；另把旧目标 23 的结果保留在输入中，反馈函数仍返回 `result: null`。这不是 Worker 实现引起的错误。复现脚本和 JSON 证据在归档目录的 `reproduce-display-conflict.mjs` 与 `display-conflict.json`。脚本退出 0。

要保留当前结果状态的正确语义、同步路径与既有断言，同时显示“上一份结果，正在更新”，需要显示层消费独立的旧快照/历史显示数据，至少涉及当前不在白名单内的纱线表显示代码。没有通过重写旧结果的 target/signature、回填已失效结果或直接操纵 DOM 来绕过这些边界。

另一个可在白名单内解决的差异是 `simulationPreviewHost.js:145` 在 invalidate 时清空画布，当前并未保留旧织物。未找到必须清空画布的既有断言；这不是单独的停止原因。

**准确的停止依据为 §4 文件范围限制。** 既有空结果断言说明不能简单改变当前状态来满足显示要求；没有宣称所有合法显示方案都必须改旧断言，也没有修改或放宽这些断言。

## 已做工作与验证边界

已经写出但未交付的草稿包括：纯数据计算导出、Worker 消息处理、可注入协调器生命周期、runner 异步发布/终止、面料纹理脚注与默认平铺 8，以及新增 validator/入口。草稿仅存于归档 `implementation-draft/` 和 `implementation-draft.patch`，本次文档提交不含功能代码。接手已有文件未被覆盖；恢复的仅为本轮改动。

- 新检查先出现预期 RED（缺少 Worker 模块），随后实现草稿的定向 `validate:yarn-simulation-worker` 退出 0：§4(a) SOP 48×60、96×120 完整快照及 `copySolverResults` 相同；(b) 达不到输入相同；(c) 错误 name/message 相同；(d) 假 Worker 取消、旧序号、空闲复用、真实 stopSimulation、错误/回落与外观隔离通过；(e) SSR 脚注与 tileCount 8 通过。这是草稿的定向结果，未覆盖 §3.4 旧求解数值显示，不能称为整体通过。
- 主执行者实际运行 `validate:needle-arrangement`、`validate:row-length-loop-model`、`validate:single-jersey-execution-integration`，均退出 0；未修改既有检查。
- **未运行全量 53 项 validate、build、浏览器自测或 §3.5 性能测量**；不提供虚构耗时或 Worker 构建产物。`golden:fabric-form-solve` 未运行。
- 独立审查还发现草稿使用 `new WorkerClass(new URL(...))`，当前 Vite 的 Worker 构建识别需要字面构造名 `Worker`；该问题属于执行者可修复的草稿错误，不作为停止原因，草稿不可直接发布。
- 本次仅提交任务书原文、停止记录与 NEXT_TASK 一行；不创建 feat 功能提交，不更新 ui-preview，不运行 deploy。

## 等待架构师裁定

请裁定 §3.4 的显示要求：允许扩展白名单，在不改变当前结果状态和旧断言的前提下给显示层提供旧结果；或者明确此次仅保留当前“待更新 + 无当前数值”的表格行为。裁定前不继续 W1-1 实现，不开始后续任务。
