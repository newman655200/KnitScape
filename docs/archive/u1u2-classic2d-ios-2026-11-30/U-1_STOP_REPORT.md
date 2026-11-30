# U-1 停止报告（2026-11-30）

状态：**停止，触发任务书 §8 第 3 条**。U-1 未完成，U-2 未开始，ui-preview 不更新。

基线：`main @ 05f4a54e3e2d50dc823e4bcb848ee4aa27e84787`。开工时已跟踪文件无改动；已有两份 T6a 未跟踪附件保留，未纳入提交。

## 1. 批准附件与原文追加

- 文件：`U-0_批准与裁定_给Codex.md`，51 行。
- 用户提供及本轮实测 SHA-256 均为 `6425cc24da053ab2934f596027fba4efeedf9b3402f362f09d76629155e667ee`，完全一致。
- 原附件已归档到 `C:\Users\liuchen\Documents\KnitScape\archives\u1u2-classic2d-ios-2026-11-30\U-1\U-0_批准与裁定_给Codex.md`；归档副本与来源逐字节一致，工作区附件已移出。
- 按附件要求，将“以下为原文”后的正文（第 13–51 行，共 39 行）前空一行，原样追加至 `docs/U1U2_CLASSIC2D_IOS_TASK.md` §10。任务书原 318 行前缀保持不变。
- 证据：外档 `attachment-verification.json`、`approval-body.md`。

## 2. 第一个正式失败

命令：`npm run validate:u1u2-domain`。新增检查先通过 `(a)` 设置规范化和 `(c)` details / 原消息保护，然后在进入 `(b)` 项目前读取真实 SOP 包时退出 1。

输入：仓库原有 `public/current-SOP.knitscape`；没有修改该包、fixture 或 golden。

预期：旧包缺少 `knittabilitySettings` 时正常读取；经 `loadJSON` 得到 machine 三字段、limits 三字段均为 null 的新默认副本。

实际：`readProjectPackage` 在 `loadJSON` 执行前抛出以下错误：

```text
PASS (a) defaults, all six fields, rejection, unknown keys and copy ownership
PASS (c) every new details shape and unchanged domain messages
TypeError: Project is missing knittabilitySettings.
    at validateProjectFields (src/actions/projectPackage.js:122:45)
    at Module.readProjectPackage (src/actions/projectPackage.js:200:5)
    at scripts/validate-u1u2-domain.mjs:120:21
```

以上行号属于外档保存的失败实现，不是本次文档提交中的基线源码。执行工程师随后以 `node scripts/validate-u1u2-domain.mjs` 独立复核，得到同一错误、同一调用链和退出 1；没有调整该断言。

原因已定位：实现把新字段加入 `PROJECT_FIELDS` 保存白名单，同时该常量被 `validateProjectFields` 用作旧包必填字段清单。`readProjectPackage` 先执行这一必填检查，因此旧 SOP 在到达 `loadJSON` 的缺省规范化前即被拒绝。保存白名单新增字段与旧包兼容规则尚未分开处理。

正式检查没有完成 `(b)` 真实 `getProjectData → createProjectPackage → readProjectPackage → loadJSON` 往返，也没有执行到 `(d)` 批量和 `(e)` 纯度汇总；不能报告这些项已通过。

## 3. 停止依据与处理

任务书 §8 第 3 条原文：

> 新检查任一项不通过：报告第一个不通过的项和数据，不调整断言。

任务书 §6 U-1 要求通过后提交并继续 U-2；项目 AGENTS.md §8 要求遇到停止条件时用文档提交回报，等待架构师或用户指示。本轮因此停止，不自行修复该失败后继续，也不放宽旧包兼容断言。

- 13 个实现/检查文件的完整工作副本已保存到外档 `implementation-draft/`，每个副本逐字节核对一致。
- 10 个已跟踪文件的实现差异另存 `u1-implementation-tracked.patch`；3 个新增文件的全文在 `implementation-draft/`。清单为 `implementation-draft-manifest.json`。
- 归档完成后，仅将本轮的 10 个已跟踪实现文件恢复到开工 HEAD，并移出本轮新增的 3 个源码/检查文件。批准原文与本报告保留提交。没有撤销用户已有内容。
- 本次提交只包含文档；没有把未通过的实现发布到 main。U-1 的代码草稿可供后续获准后恢复，不能当作已验收实现。
- 没有执行 U-2/U-3/U-4；没有更新 ui-preview。

## 4. 验证的实际范围

| 项目 | 本轮结果 |
|---|---|
| 批准附件 SHA-256、51 行、归档字节一致 | 通过 |
| 任务书原前缀及批准正文追加字节核对 | 通过 |
| 新 `validate:u1u2-domain` | 失败，首项为旧 SOP 缺少 settings 被当作非法包；退出 1 |
| 现有项目加载生命周期定向检查 | 54/54 通过；此结果不覆盖新增检查发现的真实旧包读取问题 |
| 现有可织性定向检查 | 通过，包括原有 a–h 与 300 个随机例；不替代新增检查 |
| 旧三角编辑器定向检查 | 通过；不替代新增检查 |
| 全量 `npm run validate` | 未跑；不能报告 51/51、golden-eval 7/7 或 SOP 全量检查本轮通过 |
| `npm run build` | 未跑，因停止条件中止 |
| UI、Split 断点、浏览器验收 | 未实施，属于尚未开始的 U-2 |
| 禁止路径差异 | 空 |

外档批量边界检查曾出现 Vite 同时以 `.../knitscape/src/state.js` 和 `.../KnitScape/src/state.js` 加载两份状态实例的问题，诊断保存在 `batch-state-diagnostic.log`。它不是本次正式首个失败的原因，也没有据此宣称最终批量 action 验证通过。后续重启执行时应统一实际路径大小写；本轮没有继续修改或重跑。

## 5. 草稿接口与 details（未发布）

本节按批准附件的 U-1 回报要求记录草稿设计，所有新增接口仍只在外档草稿，不是本次 main 的公开接口变化。

- `DEFAULT_KNITTABILITY_SETTINGS`：深冻结；machine 为 trackCount / needleCount / feederCount，limits 为 maxConsecutiveTucks / maxHeldCourses / maxFloatNeedles，初值全 null。
- `normalizeKnittabilitySettings(value)`：创建规范化副本，6 字段为 null 或正安全整数，丢弃未知字段；非法字段抛 TypeError。
- `setKnittabilitySetting(group, key, value)`：先校验，成功再 dispatch；非法值不保存。
- `listYarnLengthBatchChoices(camProgram, feedIndices)`：按实际路号升序、路内纱线位顺序分组；同一路同纱线的重复槽位均保留。`current.directTarget / relaxedLength / draftRatio` 分别为 `{ state: "same", value }`、`{ state: "mixed" }` 或 `{ state: "unset" }`；只有 same 带 value。
- `planYarnLengthBatchByFeeds(camProgram, request, currentStructureRevision)`：纯计划，返回 before / after；`applyYarnLengthBatchByFeeds(request)` 成功一次 dispatch 并清 solver 结果。

| issue code | 草稿新增 details |
|---|---|
| MACHINE_CONFIG_INVALID | `{ kind: "CAM_MISSING" }`、`{ kind: "ARRANGEMENT_EMPTY" }`、`{ kind: "NEEDLE_TYPE_EXCEEDS_TRACKS", needleType, trackCount }`、`{ kind: "OTHER" }`；needleType 取超出三角针道数的最大针型号 |
| CONSECUTIVE_TUCKS_OVER_LIMIT | `{ value, limit }` |
| HELD_COURSES_OVER_LIMIT | `{ value, limit }` |
| FLOAT_OVER_LIMIT | `{ value, limit }` |
| TRACKS_EXCEEDED | `{ maxNeedleType, trackCount }` |
| NEEDLE_COUNT_NOT_DIVISIBLE | `{ needleCount, cycleNeedles }` |
| FEEDER_COUNT_NOT_DIVISIBLE | `{ feederCount, cycleFeeds }` |
| MACHINE_VALUE_UNKNOWN | `{ missing: ["trackCount", "needleCount", "feederCount"] }` 的实际未填字段子集 |

其余 code 未新增 details；领域原 message 不改。正式 `(c)` 的逐字消息保护通过。

草稿内仅实施两处已批准检查迁移：R1 将 cam-editor 的 dispatch 数量 7 改为 8，仍检查每行清 solver 结果；R2 将 lifecycle 完整导出白名单只增 `knittabilitySettings`。这两处草稿也已归档并从工作区恢复，当前 main 的检查没有改变。

## 6. 续作所需裁定

需要架构师或用户给出对本次停止的继续指令。已定位的修正方向是：保留新字段的保存与校验要求，同时让旧包缺省该字段时能够进入默认值规范化；原有必填字段和非法新字段的拒绝规则继续保留。该修正尚未实施。

获得继续指令后，应恢复归档草稿、先修复并重跑同一失败输入，再完成 U-1 的全部检查与 build。U-1 验收、提交并推送后才能继续 U-2；本报告不表示 U-2 的实施或发布完成。

本地证据目录：`C:\Users\liuchen\Documents\KnitScape\archives\u1u2-classic2d-ios-2026-11-30\U-1\`。

关键日志：`u1u2-domain-full-first.log`、`u1u2-domain-stop-recheck.log`、`project-load-lifecycle.log`、`knittability-original-check.log`、`batch-cam-editor-green.log`。
