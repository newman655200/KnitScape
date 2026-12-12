
# M2 任务书：组织图 → 排针与三角（单面推导）

- 起草：架构师（Claude），2026-12-09；依据 `main @ 8715f98`。
- **用户决定（2026-12-09）**：开发拆样布后先画组织图，由软件带出排针和三角，再照常出图；先做单面。
- **分步**：
  - **M2-1（本次授权）**：推导算法与检查脚本。纯函数，不改界面、不写项目状态。
  - M2-2（未授权）：组织图绘制页与“应用到三角座”。架构师先出效果图，用户确认后另写任务书；界面文字到时走 i18n。
- **来历**：2026-11-28 的《M1 组织图推导排针三角任务书》（`4629b0e6…`）在 11-29 作废。本任务按现在的代码重写，并比旧稿精简：
  - 方案从 4 个减为 2 个，路数按一条规则统一定；
  - 组织图与排针的对位自动找，不再“先报冲突、再给提示”；
  - 组织与机台检查**一律复用** `checkSingleJerseyKnittability`；
  - 逐格比对函数和界面说明文字留到 M2-2 需要时再加。
- **架构师已核对**：§4 的期望值都由架构师在 `8715f98` 上用一份参考实现（调用仓库的 `resolveSingleJerseyOperations` 与 `checkSingleJerseyKnittability`）跑出来，不是推测。
- **精简要求**：只新增 §2 的两个文件；不改现有模块；不新增依赖；不写界面文字常量；两个方案用同一个内部函数生成，不写两套。

## 1. 现状（核对 `8715f98`）

- 机器设置：`needleArrangement`（针型循环）、`singleJerseyCamProgram.tracks`（针型 × 路，K / T / M）、`singleJerseyCamProgram.feeds`（各路纱线）。`resolveSingleJerseyOperations(cam, arrangement, width, feeds)` 得到 K / T / M 矩阵：第 f 行第 x 针取 `tracks[arrangement[x mod L] − 1][f mod F]`。
- 可织性检查：`src/domain/singleJerseyKnittability.js` 的 `checkSingleJerseyKnittability({ camProgram, needleArrangement, machine, limits })` 返回 `{ valid, cycle, issues, stats, skippedChecks }`。它已经覆盖：
  - 组织问题：某路全不织、某针只集圈、某针全不织；
  - 针道问题：针道未用、两针道相同；
  - 三项工艺上限；
  - 机台问题：针道数超出、总针数 / 总路数整除、机台值未填。
  - `machine` 与 `limits` 存在项目字段 `knittabilitySettings` 里，各项可为 `null`，不设默认。
- 项目里没有组织图状态（C1 已删），本任务也不加。

## 2. 范围

- **允许新增**：
  - `src/domain/singleJerseyDerivation.js`：纯函数，只允许 `import` `./singleJerseyMachine.js` 与 `./singleJerseyKnittability.js`；
  - `scripts/validate-single-jersey-derivation.mjs`；
  - `package.json` 只加一行 `"validate:single-jersey-derivation": "node scripts/validate-single-jersey-derivation.mjs"`（validate 57 → 58）；
  - 文档：`docs/M2_PATTERN_DERIVATION_TASK.md`（本文件）、`docs/NEXT_TASK.md` 末尾一行、`docs/FT3_2C_PROJECT_FOLDER_TASK.md`（只追加 §10.2）。
- **禁止**：改任何其他文件；改现有检查的断言；新增依赖。

## 3. 设计（字段名可调整，语义必须齐全并写进 JSDoc）

### 3.1 输入的组织图

- `pattern: string[]`：第 r 个字符串是第 r 路（r 从 0 起），其中第 c 个字符是该路在第 c 针的动作：`K` 成圈、`T` 集圈、`M` 不织（浮线）。
- 至少 1 行、每行至少 1 个字符、各行等长，字符只能是 `K` / `T` / `M`；不满足就抛 `TypeError`（界面保证合法，不合法属于调用错误）。
- 组织图看作在两个方向上无限重复的花型的一个窗口，下面的“循环”都首尾相接。

### 3.2 最小循环：`findPatternPeriod(pattern)`

- 把每一列编成字符串，用前缀函数（KMP）求列序列的最小周期 `periodNeedles`（记 `p_w`）；对行同样求 `periodFeeds`（记 `p_h`）。允许最后一段不完整（宽 10、周期 4 时得 4）。
- `tile`：前 `p_h` 行、前 `p_w` 列，仍是 `string[]`。
- 返回 `{ periodNeedles, periodFeeds, tile }`。

### 3.3 推导：`deriveSingleJerseyMachineSettings({ pattern, current, machine, limits })`

- `current = { needleArrangement: number[]（可为空）, camProgram: { tracks } | null }`，即项目里现在的设置。记现有排针 A、长 L；有现有三角时记其路数 F0。
- `machine`、`limits` 原样传给 `checkSingleJerseyKnittability`（可为 `null`）。

**路数（两个方案共用）**

- 有现有三角且 `p_h` 整除 F0 时，F = F0（沿用现有路数和纱线分配）；否则 F = `p_h`。
- `feedCountChanged` = 有现有三角且 F ≠ F0。
- `feedSource`：有现有三角时为长度 F 的数组，第 f 项 = `f mod F0`（新的第 f 路建议沿用现有哪一路的纱线）；否则为 `null`。

**方案**（顺序固定）

| id | 排针 | 列出条件 |
|---|---|---|
| `keepArrangement` | 沿用现有排针 A | A 非空 |
| `newArrangement` | 由组织图推出 | 总是列出 |

- **`keepArrangement`**：
  - **现有配置合法**：有现有三角时，`resolveSingleJerseyOperations(current.camProgram, A, L, F0)` 不抛错。抛错时方案不可行，原因 `CURRENT_MACHINE_INVALID`，`details.message` 带原错误信息。
  - **自动对位**：组织图的第 1 针不一定对着车上排针的第 1 针。对 `s = 0, 1, … , L − 1` 依次检查：车上第 x 针（针型 `A[x mod L]`）对应 tile 的第 `(x − s) mod p_w` 列。对 `x = 0 … lcm(L, p_w) − 1`，同一针型对应的列必须完全相同。取最小的可行 s，记为 `shift`。
  - 所有 s 都不可行时，方案不可行，原因 `ARRANGEMENT_CONFLICT`，`details.conflicts` 列出 s = 0 时最多 20 组 `{ needleType, needles: [x1 + 1, x2 + 1], feed }`（针位、路号从 1 起；`feed` 是两列第一处不同的路）。
  - 三角：`tracks[t − 1][f]` = 针型 t 对应的列在第 `f mod p_h` 路的动作。排针没用到的针道行：现有三角里有的，保留原值（`f mod F0` 循环取）；没有的填 `K`。针道数 = max(A 中最大针型号，现有三角的针道数)。
- **`newArrangement`**：
  - tile 中不同的列各成一个针型，按列号从小到大、首次出现的顺序编号 1、2、3…；排针长度 = `p_w`；`shift = 0`。
  - 三角：`tracks[t − 1][f]` = 针型 t 的列在第 `f mod p_h` 路的动作。
- **合并**：两个方案的排针、三角和 `shift` 都相同时只保留 `keepArrangement`，并在其 `alsoMatches` 里记 `"newArrangement"`。
- **每个方案的字段**：
  - `id`；
  - `needleArrangement`、`tracks`（K / T / M 二维数组，行 = 针道）、`shift`：不可行时为 `null`；
  - `changedCamCells`：有现有三角、且针道数和路数都与现有三角相同时，逐格数不同的格；否则为 `null`；
  - `reasons`：推导层面的不可行原因，没有时为空数组；
  - `knittability`：推导可行时为 `checkSingleJerseyKnittability({ camProgram: { tracks }, needleArrangement, machine, limits })` 的完整结果，否则为 `null`；
  - `feasible`：`reasons` 为空且 `knittability.valid === true`；
  - `alsoMatches`。
- **往返不变量**：每个推导可行的方案，`resolveSingleJerseyOperations({ tracks }, needleArrangement, 组织图宽, 组织图行数)` 的第 f 行第 x 针，必须等于 tile 第 `f mod p_h` 行第 `(x − shift) mod p_w` 列。函数内部核对，不一致就抛错（实现错误）。
- **返回**：`{ periodNeedles, periodFeeds, tile, feedCount: F, feedCountChanged, feedSource, plans }`。组织本身的问题（某路全不织等）出现在各方案的 `knittability.issues` 里，不另报。

### 3.4 其他

- 纯函数：不修改输入；同样输入得到深度相等的输出；输出可 JSON 往返。
- 导出：`findPatternPeriod`、`deriveSingleJerseyMachineSettings`、`DERIVATION_REASON_CODES`（`CURRENT_MACHINE_INVALID`、`ARRANGEMENT_CONFLICT`）。模块里不放给用户看的文字。

## 4. 检查 `validate:single-jersey-derivation`

脚本里写死 SOP 常量（注释写明来源 `public/current-SOP.knitscape`）：三角 `KKKKKKTT / KKKKTTKK / KKTTKKKK / TTKKKKKK`、排针 `[1, 2, 3, 4]`。

- “SOP 机台”指 `{ trackCount: 4, needleCount: 3216, feederCount: 96 }`。
- “SOP 图”指用 `resolveSingleJerseyOperations` 由 SOP 三角和排针生成的 48 针 × 60 路组织图。
- `limits` 都为 `null`。下面只写需要断言的值，`knittability.issues` 只比较 `code` 的列表。

- **(a) SOP 反推**：SOP 图，现有 = SOP，机台 = SOP 机台。
  - 循环 4 × 8；F = 8，`feedCountChanged = false`；
  - 只有 `keepArrangement`，`alsoMatches = ["newArrangement"]`；
  - 三角与 SOP 逐格相同，`shift = 0`，`changedCamCells = 0`，`feasible = true`；
  - `knittability.issues` 为空，`stats` 三项依次为 2 / 2 / 0。
- **(b) 全成圈**：48 × 60 全 `K`，现有 = SOP，机台 = SOP 机台。
  - 循环 1 × 1；F = 8；两个方案都可行、没有合并；
  - `keepArrangement`：4 针道 × 8 路全 `K`，`changedCamCells = 8`，issues 为 6 个 `IDENTICAL_TRACKS`；
  - `newArrangement`：排针 `[1]`，三角 `KKKKKKKK`，issues 为空。
- **(c) 单面珠地**：循环 `TKTK / KKKK / KTKT / KKKK` 平铺成 8 针 × 8 路，现有 = SOP，机台 = SOP 机台。
  - 循环 2 针 × 4 路；F = 8；两个方案都可行；
  - `keepArrangement`：三角 `TKKKTKKK / KKTKKKTK / TKKKTKKK / KKTKKKTK`，`changedCamCells = 16`，issues 为 2 个 `IDENTICAL_TRACKS`；
  - `newArrangement`：排针 `[1, 2]`，三角 `TKKKTKKK / KKTKKKTK`，issues 为空。
- **(d) 随机往返**：固定种子伪随机数（写死算法与种子 20261209），300 个随机 tile（宽 1–9、高 1–12，K / T / M 随机），平铺到随机尺寸（宽 = tile 宽 × 1–4 + 0 … tile 宽 − 1，高同理）；`current` 为空，`machine` 为 `null`。对每例：
  - 脚本另行调用 `resolveSingleJerseyOperations` 核对 `newArrangement` 往返逐格相同（不依赖函数内部断言）；
  - 针道数 = tile 里不同列的个数；
  - 报告的循环平铺回原图相同，且用暴力法确认没有更小的周期。
- **(e) 循环手工例**：宽 10、周期 4 → 4；1 × 1 → 1 × 1。
- **(f) 机台与组织问题（经可织性检查）**：
  - 5 × 5、对角线为 `T` 其余为 `K`，机台 = SOP 机台 → `newArrangement` 不可行，issues 含 `TRACKS_EXCEEDED`；
  - 一个循环为 `KKKK / MMMM / KTKT`（4 针 × 3 路），机台 `null` → `newArrangement` 不可行，issues 含 `FEED_WITHOUT_LOOPS`。
- **(g) 沿用排针**：
  - 冲突：现有排针 `[1, 2, 1, 2]`、无三角；循环 `KTKK / KKTK / KKKT`（4 种不同的列），平铺成 8 针 × 3 路 → `keepArrangement` 不可行，原因 `ARRANGEMENT_CONFLICT`，第一组冲突为针型 1、针位 1 与 3；
  - 自动对位：现有排针 `[1, 1, 2, 2]`、无三角；循环 `KKKK / TKKT`（四列依次为 b、a、a、b），平铺成 8 针 × 2 路 → `keepArrangement` 可行，`shift = 1`，三角 `KT / KK`；`newArrangement` 的排针为 `[1, 2, 2, 1]`；
  - 排针更长：现有排针 `[1, 2, 3, 1, 2, 3]`、无三角；循环 `KTK / KKT` 平铺成 6 针 × 2 路 → `keepArrangement` 可行，`shift = 0`；
  - 路数：现有 = SOP 排针、SOP 三角只取前 6 路（F0 = 6），图为 (c) 的珠地 → F = 4，`feedCountChanged = true`，`feedSource = [0, 1, 2, 3]`；SOP 三角只取前 4 路（F0 = 4），图为 SOP 图 → F = 8，`feedSource = [0, 1, 2, 3, 0, 1, 2, 3]`；
  - 未用到的针道：SOP 三角再加第 5 行 `KTKTKTKT`、排针 `[1, 2, 3, 4]`，图为 SOP 图 → `keepArrangement` 第 5 行保留 `KTKTKTKT`，issues 含 `UNUSED_TRACKS`；与 `newArrangement` 不合并；
  - 现有配置不合法：排针 `[1, 2, 3, 5]`、SOP 三角 → `keepArrangement` 不可行，原因 `CURRENT_MACHINE_INVALID`，`details.message` 非空；`newArrangement` 照常可行。
- **(h) 输入校验**：行不等长、含 `P`、空数组、空字符串 → 抛 `TypeError`。
- **(i) 纯度**：同一输入跑两次深度相等；输入深度冻结后调用不报错；结果 JSON 往返后深度相等。
- **(j) 依赖**：`src/domain/singleJerseyDerivation.js` 的全部 `import`（正则 `/^\s*import\s[^;]*?from\s+["']([^"']+)["']/gm`）只有 `./singleJerseyMachine.js` 与 `./singleJerseyKnittability.js`。

## 5. 验证

- 只跑一次 `npm run validate:single-jersey-derivation`。
- 不跑全量 validate、不跑 build（新模块没有被页面引用，也没改现有模块）；不更新 ui-preview。
- 范围：`git diff --stat 8715f98..HEAD` 只能出现 §2 允许的文件。

## 6. 停止条件

1. HEAD 或附件哈希不符。
2. 需要改 §2 禁止的文件才能完成。
3. §4 任一项不通过：回报第一个不通过的项与实际数据，不改断言、不改期望值。
4. 发现 `resolveSingleJerseyOperations` 或 `checkSingleJerseyKnittability` 的行为与 §1 的描述不符。
5. 其他问题按最接近本文件意图的方式处理，在 §9 列出“偏离任务书”。

## 7. 完成定义

- §4 (a)–(j) 全部通过；范围检查只有允许的文件。

## 8. 停下点

- 一个 `feat` 提交推送 `main`，包含：§2 的代码与检查、`package.json` 一行、本文件与 §9、FT-3-2c §10.2、`NEXT_TASK.md` 末尾一行：“M2-1：组织图推导排针与三角（单面），见 M2_PATTERN_DERIVATION_TASK。”
- 逐个文件显式暂存。
- 停下等架构师审查，不开始 M2-2。
- 提交信息写：§4 各项结果（(a)–(c) 写出方案、合并与 issues；(d) 样本数）、§5 结果、公开接口、自定细节、偏离之处。

## 9. 执行记录（Codex 填写；架构师审查意见原文追加在此）

### 9.1 M2-1 执行与验收（2026-12-12）

- 本地与远端 `main` 起点均为 `8715f9897d5182187bc13847d12664b9a193405d`。附件移至指定归档目录，原件、归档件与按两个原文段重组的附件 SHA-256 均为 `0c837d6af71496b84948285d31768ea4526c8328c58ffb7e0582a567ab9f8164`。
- 公开接口为 `findPatternPeriod`、`deriveSingleJerseyMachineSettings` 和 `DERIVATION_REASON_CODES`。两种排针共用生成函数，逐格往返由现有机器函数执行，可织性结果完整保留。未接入界面或项目状态。
- 自定细节。原因码用冻结的同名键值对象，`reasons` 每项为 `{ code, details }`。零偏移时按针位递增，将各针型后续列与该针型首次出现的列比较，最多保留 20 组冲突。无可用旧路时 `feedSource` 为 `null`。随机数使用 xorshift32（13、17、5）。

Node v20.17.0 下只运行 1 次 `npm run validate:single-jersey-derivation`，退出码 0，10 组全部通过。没有中断或重跑。以下为本次结果。

| §4 | 结果 |
|---|---|
| (a) SOP | 4 针 × 8 路，F = 8，路数未变。合并为 `keepArrangement`，`alsoMatches = ["newArrangement"]`。偏移 0，三角 0 格变化，可行，无 issues，三项统计 2 / 2 / 0。 |
| (b) 全成圈 | 1 × 1，F = 8，两个方案均可行，未合并。沿用排针时 4 × 8 全 K，变 8 格，6 个 `IDENTICAL_TRACKS`。新排针 [1]，1 × 8 全 K，无 issues。 |
| (c) 单面珠地 | 2 × 4，F = 8，两个方案均可行，未合并。沿用排针时两行 `TKKKTKKK / KKTKKKTK` 重复两次，变 16 格，2 个 `IDENTICAL_TRACKS`。新排针 [1, 2]，只用上述两行，无 issues。 |
| (d) 随机 | 种子 20261209，300/300 通过。脚本另调机器函数逐格往返，核对原始 tile 的不同列数、最小循环平铺和两个方向的暴力最小周期。 |
| (e) 手工循环 | 宽 10 得周期 4，单格得 1 × 1。 |
| (f) 可织性 | 两例均不可行。对角集圈报 `TRACKS_EXCEEDED` 和针数、路数不整除。全 M 路报 `FEED_WITHOUT_LOOPS` 和 `MACHINE_VALUE_UNKNOWN`。 |
| (g) 沿用排针 | 首冲突为针型 1 的第 1、3 针第 2 路。自动对位偏移 1，三角 `KT / KK`，新排针 [1, 2, 2, 1]。长排针偏移 0。6→4、4→8 路来源分别为 [0,1,2,3]、[0,1,2,3,0,1,2,3]。第 5 针道保留并报 `UNUSED_TRACKS`，未合并。旧配置越界报 `CURRENT_MACHINE_INVALID` 并保留原错误，新方案可行。 |
| (h) 输入 | 不等长、含 P、空数组、空行在两个函数中均抛出 `TypeError`。 |
| (i) 纯度 | 深度冻结输入可用，两次结果和 JSON 往返结果深度相等。 |
| (j) 依赖 | 只有 `./singleJerseyMachine.js` 和 `./singleJerseyKnittability.js`。 |

- §5 范围为 §2 列出的六个文件。`package.json` 仅增加专项命令一行，`validate:*` 由 57 增至 58。未跑全量 validate 或 build，未更新 ui-preview。
- **偏离任务书**。接手时桌面主工作区有未提交的 Logo 改动，涉及 `scripts/validate-single-face-ui-labels.mjs`、`src/views/taskbar.js`、已删除的 `src/assets/company-logo.jpg` 和未跟踪的 `src/assets/company-logo.png`。按 §6 第 5 条，在归档目录从相同提交克隆干净的 `main` 执行。上述改动和 `PBR/` 均未纳入。原文一末尾空行按要求保留，`git diff --check` 对该行提示 `new blank line at EOF`。
- 附件、核对记录与日志 `validate-single-jersey-derivation.log` 位于 `C:\Users\liuchen\Documents\KnitScape\archives\m2-pattern-derivation-2026-12-09\M2-1\`。按 §8 推送后停下，等待架构师审查。

### 9.2 架构师审查（2026-12-12）

- 依据 `main @ e7eb35b`。**结论：M2-1 通过。** M2-2 仍未授权：架构师先出效果图，用户确认后另写任务书。
- **架构师自己核对的**：
  - 范围：`git diff 8715f98 e7eb35b` 共 6 个文件，都在 §2 内；`package.json` 只加一行，`validate:*` 共 58 项；新模块只 `import` 两个允许的模块。
  - 原文：用附件开头的执行说明、FT-3-2c §10.2 的追加段和本文件 §9 之前的部分，拼回附件，209 行，SHA-256 为 `0c837d6a…`，与发出的一致。
  - 云端（Node 22.23.5）复跑 `validate:single-jersey-derivation`：10 项通过，(a)–(c)、(f)、(g) 的输出与 §9.1 一致。
  - 代码通读：路数与 `feedSource`；自动对位（s 从 0 到 L − 1，在 lcm 联合循环上比较）；未用针道保留原值；合并条件；`changedCamCells`；内部往返核对。这些都与 §3.3 一致。
  - 独立暴力对照（架构师另写，不进仓库）：4000 个随机例子，覆盖现有排针 1～8 位，以及有现有三角、没有现有三角、现有三角不合法三种情况。逐项比对：循环；路数与 `feedSource`；沿用排针的 `shift`、三角、`changedCamCells`；冲突明细（针型、针位、第一处不同的路）；合并；独立往返。全部一致。其中：
    - 沿用排针可行 1987 例，偏移不为 0 的 47 例；
    - 冲突 1759 例；
    - 现有配置不合法 254 例；
    - 合并 97 例。
- **偏离**：在归档目录用同一提交的干净副本执行，认可；原文一末尾空行原样保留，认可。
- **只记录，不要求改**：没有现有三角、而现有排针里有非正整数（如 0、1.5）时，函数直接抛出机器函数的原错误，不返回 `CURRENT_MACHINE_INVALID`。任务书只要求在有现有三角时检查，项目里的排针也由现有校验保证。M2-2 接界面时再看要不要统一。
