# M1 任务书：三角 / 排针可织性检查（单面）

- 起草：架构师（Claude），2026-11-29；依据仓库 `main @ e2174be`。
- 状态：**M1-1 授权实现**（检查算法与说明文字；纯函数 + 检查脚本，不改界面、不写项目状态）。M1-2 界面先由架构师出效果图、用户确认后另写任务书。
- 来历：2026-11-28 起草的《M1 组织图推导排针三角任务书》（275 行，`4629b0e6…`）**作废**。用户 2026-11-29 决定删除花型编辑（组织图）和图库，原 M1 的输入不再存在；改为直接检查用户输入的三角与排针。原稿里与组织图无关的检查（单面规则、统计、机台条件）在这里保留。
- 参考：穆秀萍、蒋高明、陈钰珊、李炳贤，《纬编多针道织物数字化设计方法》，纺织学报，2024，45(11)：106–113，DOI 10.13475/j.fzxb.20231004201（只读到摘要，提到“自动纠错”；本任务的规则由本文件自行定义）。

---

## 0. 一句话目标

给定三角（`singleJerseyCamProgram.tracks`）和排针（`needleArrangement`），报告这组设置在单面机上能不能织、哪里有风险，并给出可直接显示的中文说明。M1-1 只做纯函数和检查脚本。

## 1. 背景与约定（只读，`main @ e2174be`）

- `resolveSingleJerseyOperations(cam, arrangement, width, feeds)` 给出第 f 行第 p 针的动作 `tracks[arrangement[p mod L] − 1][f mod F]`（K 成圈、T 集圈、M 不织）。L = 排针长度，F = 路数（三角的列数）。
- 机器的一个完整循环是 **L 针 × F 路**，记为 O[f][p]（f = 0…F−1，p = 0…L−1）。本任务的全部检查都在这个循环上做，按两个方向首尾相接计算。
- 校验配置是否合法（针型超出针道等）沿用现有 `validateNeedleArrangement` / `resolveSingleJerseyOperations` 的错误，不另写一套。
- 项目里没有总针数、总路数、可用针道数字段；本任务把它们作为函数输入，界面怎么填在 M1-2 定。
- 结果是软件检查（DERIVED），不是工艺批准。工艺限值未知时不猜默认值（PROCESS_VALIDATION）。

## 2. 范围（M1-1）

### 2.1 允许新增或修改

- 新增 `src/domain/singleJerseyKnittability.js`：纯函数，只允许 `import` `./singleJerseyMachine.js`。
- 新增 `scripts/validate-single-jersey-knittability.mjs`；`package.json` 只加一行 `"validate:single-jersey-knittability": "node scripts/validate-single-jersey-knittability.mjs"`，并把它接进 `npm run validate`（项数 +1）。
- 新增 `docs/M1_KNITTABILITY_CHECK_TASK.md`（本文件原样）；`docs/NEXT_TASK.md` 末尾追加一行：“M1 立项：三角 / 排针可织性检查（单面），M1-1 算法与检查，见 M1_KNITTABILITY_CHECK_TASK。”

### 2.2 禁止

- 修改 `src/domain/singleJerseyMachine.js`、`src/adapters/`、`src/state.js`、`src/actions/`、`src/views/`、`src/components/`、`src/i18n/`、`styles.css`、项目包字段、`src/fabricForm/`、`src/fabricTexture/`。
- 修改现有检查脚本的断言；修改 `docs/KnitScape_当前功能与算法.md`。
- 新增依赖。

## 3. 设计（字段名可调整，语义必须齐全并写进 JSDoc）

### 3.1 输入与输出

```text
checkSingleJerseyKnittability({
  camProgram: { tracks },                // tracks[t][f] ∈ "K" | "T" | "M"
  needleArrangement: number[],           // 针型号，1 起
  machine: { trackCount, needleCount, feederCount },   // 各为正整数或 null
  limits:  { maxConsecutiveTucks, maxHeldCourses, maxFloatNeedles }  // 各为正整数或 null
}) → {
  valid,            // 没有 error 级问题
  cycle: { needles: L, feeds: F, tracksUsed, tracksDefined },
  issues: [...],    // 每条 { code, severity: "error"|"warning"|"info", message, locations, count }
  stats: { maxConsecutiveTucks, maxHeldCourses, maxFloatNeedles },   // 每项 { value, needleType?, needle?, feed? } 或 null
  skippedChecks: [...]
}
```

- 现有配置不合法（`resolveSingleJerseyOperations` 或其校验抛错）时：`valid = false`，只返回一条 `MACHINE_CONFIG_INVALID`（error，`message` 带原错误信息），不做其他检查。
- 纯函数：不修改输入；同样输入得到相同输出；输出可 JSON 往返。

### 3.2 编织检查（看 L × F 循环）

| code | 级别 | 条件 | 说明文字（给 M1-2 界面，可微调措辞） |
|---|---|---|---|
| `MACHINE_CONFIG_INVALID` | error | 现有校验抛错 | 三角或排针设置不完整：{原错误信息} |
| `FEED_WITHOUT_LOOPS` | error | 某一路在循环内所有针都是 M | 第 {f+1} 路所有针都不织，这一路的纱线不会被任何针钩住。 |
| `NEEDLE_TUCKS_WITHOUT_KNIT` | error | 某针型在 F 路里没有 K、但有 T | 针型 {t} 在整个循环里只集圈不成圈，集圈线圈会一直累积。 |
| `NEEDLE_OUT_OF_WORK` | warning | 某针型在 F 路里全是 M | 针型 {t} 始终不升起，等于抽针，请确认是否有意。 |
| `UNUSED_TRACKS` | info | 三角里有针道没被排针用到 | 第 {列表} 针道没有被排针用到，修改它们不会影响织物。 |
| `IDENTICAL_TRACKS` | info | 被用到的两个针道的三角完全相同 | 针型 {a} 和针型 {b} 的三角完全相同，可以合成一个针型。 |

位置都用用户的编号：路从 1 起，针型、针道从 1 起，针位从 1 起。

### 3.3 统计（总是报告；`limits` 不为 null 时比较）

- `maxConsecutiveTucks`：每个被用到的针型，在 F 路的循环序列里连续 T 的最长段（给出针型与起始路）。
- `maxHeldCourses`：同上，连续非 K（T 或 M）的最长段，即这种针连续不脱圈的横列数。
- `maxFloatNeedles`：每一路在 L 针的循环序列里连续 M 的最长段，即这一路最长的连续不织针数（给出路与起始针位）。没有 M 时为 0。
- 没有 K 的针型不参与前两项，全是 M 的路不参与第三项（对应问题已在 §3.2 报告）；一个都不参与时该项为 `null`。
- `limits` 某项为 null 时只报告数值，并把它列进 `skippedChecks`（“未设上限”）。**不得设默认上限。**超过上限时报 warning：`CONSECUTIVE_TUCKS_OVER_LIMIT`、`HELD_COURSES_OVER_LIMIT`、`FLOAT_OVER_LIMIT`。

### 3.4 机台检查

| code | 级别 | 条件 | 说明文字 |
|---|---|---|---|
| `TRACKS_EXCEEDED` | error | `trackCount` 已知，且用到的最大针型号 > `trackCount` | 排针用到 {k} 个针道，机器只有 {trackCount} 个。 |
| `NEEDLE_COUNT_NOT_DIVISIBLE` | error | `needleCount` 已知，且 `needleCount mod L ≠ 0` | 总针数 {N} 不能被排针循环 {L} 整除，针筒一圈会有一处接缝。 |
| `FEEDER_COUNT_NOT_DIVISIBLE` | error | `feederCount` 已知，且 `feederCount mod F ≠ 0` | 总路数 {M} 不能被三角循环 {F} 整除。这项检查假设三角配置沿机器各路依次循环；软件的路与生产口如何对应仍待工艺确认。 |
| `MACHINE_VALUE_UNKNOWN` | info | 三项中有为 null 的 | 未检查：{列出未填的项}。 |

### 3.5 公开接口

`checkSingleJerseyKnittability(input)`、全部问题代码的常量对象，以及说明常量 `KNITTABILITY_LIMITATIONS`（中文，M1-2 界面原样显示）：

1. 只检查单面针筒（没有针盘），只认 K、T、M。
2. 机台只检查针道数、总针数整除和总路数整除；三角座实际能装哪些三角、每一路能否集圈、送纱方式等都没有检查。
3. 总路数整除检查假设三角配置沿机器各路依次循环；软件的路与生产口如何对应仍待工艺确认。
4. 连续集圈、连续不脱圈和浮线长度的工艺上限需要用户填写；不填时只报告数值。
5. 检查不涉及纱线分配和目标纱长。

## 4. 验证

### 4.1 新检查 `validate:single-jersey-knittability`

检查脚本写死 SOP 常量（注释写明来源 `public/current-SOP.knitscape` 的 `project.json`）：tracks = `KKKKKKTT / KKKKTTKK / KKTTKKKK / TTKKKKKK`，排针 `[1, 2, 3, 4]`；“SOP 机台”指 `{ trackCount: 4, needleCount: 3216, feederCount: 96 }`。

- **(a) SOP**：`valid = true`；循环 4 针 × 8 路，用到 4 个针道；没有任何问题；统计 `maxConsecutiveTucks = 2`、`maxHeldCourses = 2`、`maxFloatNeedles = 0`。
- **(b) 编织问题**：
  - 某一路全是 M → `FEED_WITHOUT_LOOPS`，路号正确；
  - 某针型只有 T 和 M → `NEEDLE_TUCKS_WITHOUT_KNIT`；
  - 某针型全是 M → `NEEDLE_OUT_OF_WORK`（warning，`valid` 仍为 true）；
  - 三角 5 个针道、排针只用 1–4 → `UNUSED_TRACKS` 列出 5；
  - 排针 `[1, 2, 3, 2]` 而针道 1 与 3 的三角相同 → `IDENTICAL_TRACKS`（1 与 3）。
- **(c) 统计手工例**：针型序列 `K T T M K` → 连续集圈 2、连续不脱圈 3；`T K T T`（循环相接）→ 连续集圈 3；某一路 `M K M M`（循环相接）→ 浮线 3。分别把对应上限设为 2 → 各出现对应 warning；上限都为 null → 没有 warning，`skippedChecks` 列出三项。
- **(d) 机台检查**：排针用到 5 个针型、`trackCount = 4` → `TRACKS_EXCEEDED`；`needleCount = 3216`、L = 5 → `NEEDLE_COUNT_NOT_DIVISIBLE`（L = 4 通过）；`feederCount = 96`、F = 7 → `FEEDER_COUNT_NOT_DIVISIBLE`（F = 8 通过）；三项全为 null → 只有 `MACHINE_VALUE_UNKNOWN`。
- **(e) 配置不合法**：排针含针型 5、三角只有 4 个针道 → `valid = false`，只有 `MACHINE_CONFIG_INVALID`，`message` 含原错误信息；排针为空、三角为 null 各一例。
- **(f) 随机对照**：固定种子的伪随机数（写死算法与种子 20261129），生成 300 组随机三角（1–6 针道 × 1–12 路，K/T/M 随机）与排针（长度 1–9，针型号不超过针道数）。检查脚本**另行**用 `resolveSingleJerseyOperations` 得到 L × F 矩阵，用暴力法独立计算 §3.2 的四类编织问题与 §3.3 的三项统计，必须与函数结果完全一致。
- **(g) 纯度与可序列化**：输入深度冻结后调用不报错；`JSON.parse(JSON.stringify(结果))` 与结果深度相等；同一输入两次结果深度相等。
- **(h) 依赖检查**：`src/domain/singleJerseyKnittability.js` 的全部 `import` 语句（正则 `/^\s*import\s[^;]*?from\s+["']([^"']+)["']/gm`）只有 `./singleJerseyMachine.js`。

### 4.2 范围检查

`git diff --stat <开工时 HEAD>..HEAD` 只能出现：`docs/M1_KNITTABILITY_CHECK_TASK.md`、`docs/NEXT_TASK.md`、`src/domain/singleJerseyKnittability.js`、`scripts/validate-single-jersey-knittability.mjs`、`package.json`（只多一行脚本，以及 `validate` 命令里接入这一项）。

## 5. 验证口径

跑全量 `npm run validate`（含新检查和 golden-eval）和 `npm run build`。不跑 `golden:fabric-form-solve`；不做额外哈希、双跑或性能测量。本任务没有长时运行，不需要中断条款。

## 6. 执行步骤

**M1-1（本次授权）**

1. 核对 `git status` 干净。收到的附件存到 `archives\m1-knittability-2026-11-29\M1-1\`（不放进仓库工作区），核对它的 SHA-256 与用户转达的值，不一致就停下，回报第一处不同的行号。
2. 把本文件原样放到 `docs/M1_KNITTABILITY_CHECK_TASK.md`；在 `docs/NEXT_TASK.md` 末尾追加 §2.1 那一行。
3. 实现 §3；加入 §4.1 和 `package.json` 脚本。
4. 验收：§5 的 validate、build 通过；§4.2 范围检查为空。
5. 以一个 `feat` 提交推送，然后**停下等架构师审查**。不要开始 M1-2。

**M1-2：界面（未授权，另写任务书）**：三角座 / 排针页显示检查结果（问题列表定位到针型、路，统计，机台参数与工艺上限输入）。效果图随三角座 / 排针页 iOS 改版一起出，用户确认后写任务书。

## 7. 完成定义（M1-1）

- [ ] 一个 `feat` 提交已推送；validate 全部通过、build 退出 0，提交信息里写实际数字
- [ ] §4.1 (a)–(h) 全部通过，现有检查无删减、无放宽
- [ ] §4.2 范围检查为空

## 8. 停止条件

1. 需要修改 §2.2 禁止的内容才能完成。
2. §4.1 任一项不通过：报告第一个不通过的项和数据，不调整断言。
3. 发现 `resolveSingleJerseyOperations` 的行为与 §1 的约定不符。
4. 现有检查因本步失败，且只能修改原断言才能通过。
5. 需要新增依赖。
6. validate 或 build 出现与本步无关的失败（在开工时的 HEAD 上同样失败）：只记录，不修。

本文件与代码、注释有矛盾且影响结果时，按本文件做，并在回报中列出。没写到的细节由执行者自定，并在回报中逐条列出。

## 9. 回报格式（写进提交信息正文，并推送）

```text
feat(single-jersey): M1-1 三角与排针可织性检查

状态：完成 / 停止（停止条件 #n）
基线：<开工时 HEAD>
validate：n/n（含 golden-eval 7/7、single-jersey-knittability），build：退出 0
范围检查（§4.2）：为空 / 非空（列出文件）
新增检查：(a)–(h) 各项结果；(a) 写出统计值；(f) 样本数
公开接口变化：<新增函数及签名、常量>
自定细节：<逐条>
偏离任务书：<没有就写“无”>
发现未处理的问题：<没有就写“无”>
本地归档：C:\Users\liuchen\Documents\KnitScape\archives\m1-knittability-2026-11-29\M1-1\
```

## 10. 执行记录（Codex 填写；架构师后续裁定和审查意见也原文追加在此）

### 架构师审查（2026-11-29，M1-1 @ 8869698）

1. 结论：M1-1 通过。提交只含 5 个文件：任务书副本（与附件逐字节相同）、`NEXT_TASK.md`、`package.json` 一行、`scripts/validate-single-jersey-knittability.mjs`、`src/domain/singleJerseyKnittability.js`。validate 自动发现 `validate:*`，项数 52。
2. 云端复跑 `node scripts/validate-single-jersey-knittability.mjs`：(a) SOP 4 × 8（集圈连续 2、不成圈连续 2、浮线 0）到 (h) 全过，300 组随机对照全过，退出码 0。对照用的 `bruteRun`、`brute` 直接逐针逐路调用 `resolveSingleJerseyOperations` 计数，不依赖被测函数里的 `longestCircularRun`，独立性符合要求。
3. 留给 M1-2 的一点：`MACHINE_CONFIG_INVALID` 的说明文字由中文前缀拼接 `singleJerseyMachine.js` 抛出的英文错误（例如 “camProgram.tracks must be an array.”）。M1-2 界面不要直接显示英文原文，改为按错误类型给出中文说明（英文界面用英文）；原始错误可放在调试信息里。M1-1 不需要为此返工。
