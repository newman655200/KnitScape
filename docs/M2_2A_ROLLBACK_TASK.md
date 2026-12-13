# M2-2a 回退任务书：删掉组织图卡片，保留本布概要

- 起草：架构师（Claude），2026-12-13；依据 `main @ a708d16`。
- **用户决定（2026-12-13）**：
  - 11:21～11:23：今天加的“新建 8 针 × 8 路”组织图（人工输入组织）先不要，删掉；
  - 单面布的其余功能都保留，可以给别的厂商用；
  - 11:25：左侧“本布概要”保留，只去掉“组织循环”一行。
- **授权**：一个 `revert` 类提交（提交标题以 `revert:` 开头），改动限于 §3；运行 §5.1 的检查与 `npm run build`；按 §5.2 在浏览器里验收并截图；推送后更新 ui-preview；停下等审查。
- **找回方式**：组织图功能完整保存在提交 `a708d16`，以后要用时从那里取回，不需要另外备份。

## 1. 删掉的

- 组织图卡片：画格子、找循环、和三角座对照、推出的两个方案、应用与撤销、提示条。
- 项目文件里的 `patternChart` 字段：不再读、不再写，也不再算进“未保存的改动”。
- 文件：
  - `src/domain/patternChart.js`
  - `src/actions/patternChartActions.js`
  - `src/views/patternChartCard.js`（本布概要先移到 §2 的新文件）
  - `scripts/validate-pattern-chart.mjs`，以及 `package.json` 里的 `validate:pattern-chart`
- 以下文件里 M2-2a 加的部分：`src/state.js`、`src/actions/exporters.js`、`src/actions/importers.js`（含 import 行）、`src/actions/projectPackage.js`（`OPTIONAL_PROJECT_FIELDS`、保存与读取两处）、`src/actions/projectSession.js`、`src/views/view.js`。改完后，这几个文件与 `7b885e9` 的差别只能是 §2 要求的部分。
- `translations.js` 里四种语言的 `patternChart.*` 键全部删除（§2 要保留的 5 个改名后保留）。
- `styles.css` 里 M2-2a 加的 16 条规则：删 15 条，`.ios-chart-value` 改名后保留（§2）。

## 2. 保留并调整的：本布概要

- 新文件 `src/views/fabricSummary.js`，导出 `fabricSummary()`。内容取自 `a708d16` 的 `patternChartSummary()`，只做以下改动：
  - 去掉“组织循环”一行，以及对组织图与推导的全部依赖；
  - 没有三角时，“三角”和“原料比例”两行都显示“—”（原来原料比例显示“缺纱长，算不出”）；
  - 有三角、但缺纱长或 tex 时，“原料比例”仍显示原来的那句话。
- `view.js` 的侧栏仍按 `a708d16` 的位置放：标题之后、`machinePreviewSettings()` 之前。
- 界面文字键改名，文字内容不变：
  - `patternChart.summary` → `fabricSummary.title`
  - `patternChart.camSize` → `fabricSummary.camSize`
  - `patternChart.yarns` → `fabricSummary.yarns`
  - `patternChart.varies` → `fabricSummary.varies`
  - `patternChart.missing` → `fabricSummary.missing`
  - 四种语言都改。
- 样式：`.ios-chart-value` 改名为 `.ios-summary-value`，规则内容不变。
- `src/domain/singleJerseyDerivation.js`（M2-1 推导算法）及其检查都不动。

## 3. 改动范围

- **删除**：§1 列出的 4 个文件。
- **新增**：
  - `src/views/fabricSummary.js`；
  - `scripts/validate-fabric-summary.mjs`，`package.json` 里用 `"validate:fabric-summary": "node scripts/validate-fabric-summary.mjs"` 替换 `validate:pattern-chart` 那一行（validate 仍是 59 项）；
  - `docs/M2_2A_ROLLBACK_TASK.md`；
  - 截图放 `docs/archive/m2-2a-rollback-2026-12-13/`。
- **修改**：§1 列出的 6 个源文件、`translations.js`、`styles.css`、`package.json`、`docs/M2_2A_PATTERN_CHART_TASK.md`（只追加）、`docs/NEXT_TASK.md`（末尾一行）。
- **不改**：其他文件；现有检查的断言；`docs/M2_2A_PATTERN_CHART_TASK.md` 原有内容与 M2-2a 的截图（作为档案保留）。

## 4. 新检查 `validate:fabric-summary`

- (a) **SOP**（仓库的 `public/current-SOP.knitscape`）：概要的各行依次为排针“1234”、三角“4 针道 × 8 路”、每路纱线“N6/W(6040) + 20D裸氨纶”、原料比例“91.2%”“8.8%”；没有“组织循环”这一行。
- (b) **没有三角**（新建项目）：三角与原料比例都显示“—”。
- (c) **缺纱长**：SOP 去掉第 1 路添纱的放松长度后，原料比例显示 `fabricSummary.missing` 的文字。
- (d) **打开含 `patternChart` 的旧项目**：用 `a708d16` 时保存的结构（`project.json` 里有合法的 `patternChart`）组一个项目包，能正常打开，三角、排针、纱线与 SOP 相同；再保存，导出的项目里不含 `patternChart`。
- (e) **残留检查**：`src/` 与 `scripts/` 下不再出现 `patternChart`、`pattern-chart`、`ios-chart-`（`docs/` 不查）；`translations.js` 四种语言都没有 `patternChart.` 开头的键。

## 5. 验证

### 5.1 检查（各跑一次）

`validate:fabric-summary`、`validate:single-jersey-derivation`、`validate:single-jersey-cam-editor`、`validate:classic2d-ios-ui`、`validate:project-load-lifecycle`、`validate:project-session-ui`、`validate:u1u2-domain`、`validate:workspace-mode`、`validate:pbr-persistence`、`validate:i18n`；然后 `npm run build`。

### 5.2 浏览器验收（本机，各截一张，每张不超过 500 KB）

1. 打开 SOP：三角座 / 排针页最上面没有组织图卡片；侧栏“本布概要”显示排针、三角、每路纱线、原料比例四行；三角、排针、纱线表、最终织物与 `7b885e9` 时一样可用。
2. 打开 M2-2a 浏览器验收时保存过组织图的那个项目：能正常打开，不报错；保存后再打开，仍然正常。
3. 新建项目：概要里三角、原料比例都显示“—”。

## 6. 停下点

- 一个提交推送 `main`，标题以 `revert:` 开头。内容包括：§3 的改动、本文件与 §7、M2-2a §10.6、截图、`NEXT_TASK.md` 末尾一行“M2-2a 回退：删掉组织图卡片，保留本布概要，见 M2_2A_ROLLBACK_TASK。”。
- 逐个文件显式暂存。推送后用本提交构建并更新 ui-preview，记录提交号。
- 停下等架构师审查，不开始别的任务。
- 提交信息写：§5.1 各项结果、§5.2 的截图清单、偏离之处。

## 7. 执行记录（Codex 填写；架构师审查意见原文追加在此）

### 7.1 执行（2026-12-13）

- **执行方**：架构师（Claude）按用户要求直接修改，没有经过 Codex。在云端完成，云端没有 `node_modules`、也不能联网安装。
- **改动**：与 §3 一致。共享的 6 个源文件与 `package.json` 取回 `7b885e9` 的版本后，只加回本布概要；`translations.js` 只剩四种语言各 5 个 `fabricSummary.*` 键；`styles.css` 只剩 `.ios-summary-value` 一条。
- **云端已跑**（用替身模块代替 vite、lit-html、zip.js，其余是仓库原代码）：
  - `validate:fabric-summary`：(a)～(e) 全部通过；另做两次反向试验（去掉“没有三角显示—”；放入一个 `patternChart` 残留），都按预期失败；
  - `validate:single-jersey-derivation`、`validate:single-jersey-cam-editor`、`validate:project-load-lifecycle`、`validate:u1u2-domain`、`validate:i18n`：通过。
- **未跑，需要在本机补**：`validate:classic2d-ios-ui`、`validate:workspace-mode`、`validate:project-session-ui`、`validate:pbr-persistence`（要用 d3、three、真的 vite 与 zip.js）；`npm run build`；§5.2 浏览器验收与截图（截图目录本次没有建）。
- **偏离**：上面“未跑”的各项；提交先放在分支上，本机补完检查后再合进 `main` 并更新 ui-preview。

### 7.2 本机验收（Codex）

2026-12-13 在 Windows 本机执行。首次收到说明时缺少补丁，按开始条件暂停，未改仓库。收到补丁后重新核对，本地与远端 `main` 均为 `a708d1651d87ddcee2f0211b6a91feeede8249f0`，已跟踪文件无改动，仅有未跟踪的 `PBR/`。附件 `M2-2a-revert.patch` 的 SHA-256 为 `9e989daed9faa4c99e256c943dccf7b10054e218e9f13a056a43fce71c6f8f64`，与指定值一致。`git am --whitespace=error` 一次成功，得到 `1c5fb8f386fb2039a805396a782f8da60e6ac0e9`，提交标题和父提交均符合要求，未修改补丁或另改代码。

**第 3 步检查**　Node v20.17.0、npm 10.8.2、Vite 4.4.7。以下命令按顺序各运行一次，全部退出 0，无中断、重跑或替身模块。仅运行指定清单。

| npm run | 本机结果 |
|---|---|
| `validate:fabric-summary` | 5/5。SOP 四行、新建空值、缺纱长、旧包兼容、残留检查（242 个文件与 4 种语言）通过。 |
| `validate:single-jersey-derivation` | 10/10，含 300 个随机往返样例。 |
| `validate:single-jersey-cam-editor` | 通过，三角编辑与机器数据检查正常。 |
| `validate:classic2d-ios-ui` | 12/12。 |
| `validate:project-load-lifecycle` | 54/54。 |
| `validate:project-session-ui` | 17/17。 |
| `validate:u1u2-domain` | 8/8。 |
| `validate:workspace-mode` | 通过。 |
| `validate:pbr-persistence` | 三组均通过。 |
| `validate:i18n` | 通过。 |
| `build` | 通过，712 个模块。Vite 提示 `yarnLibrary.js` 同时由静态和动态导入使用，不会拆成独立块。 |

**第 4 步浏览器验收**　使用本机 Chrome 158.0.8127.108、简体中文、1920 × 1320，一次完成 3 项，无中断或重跑。用独立的 Projects、Yarns 和缓存目录。读取前等待目标项目名、摘要各行、机器和预览状态、纱线表 `data-pending="false"`、DOM 静止及两帧绘制。已配置项目另等 16 槽均已收敛并应用，核对 32 个三角格、排针和画布。浏览器有 Lit 开发模式提示和站点图标 `favicon.ico` 404，无脚本异常、项目接口错误或报错弹窗。

| 截图 | 字节 | 核对结果 |
|---|---:|---|
| [01-sop.jpg](archive/m2-2a-rollback-2026-12-13/01-sop.jpg) | 296140 | 从项目管理打开 `public/current-SOP.knitscape`。主栏第一项为三角，无组织图卡片。“本布概要”仅有排针 1234、三角 4 针道 × 8 路、每路纱线 N6/W(6040) + 20D裸氨纶、原料比例 91.2% / 8.8% 四行。纱线表 16/16，最终织物可见。比例是已有坯布计算的界面读数，未做实物标定。 |
| [02-old-project.jpg](archive/m2-2a-rollback-2026-12-13/02-old-project.jpg) | 296789 | 打开上次验收的 `M2-2a 珠地.knitscape`，原包有 8 × 8 组织图。另存为“M2-2a 珠地 回退重存”，关闭页面后在新页面从项目管理重开，截图取自重开后。原件哈希未变。比较两包，`project.json` 仅少 `patternChart`，其余字段深度相等，10 个资源文件逐项 SHA-256 相同。SOP、旧项目和重存项目的 16 槽读数及三层画布哈希均相同。 |
| [03-new.jpg](archive/m2-2a-rollback-2026-12-13/03-new.jpg) | 106143 | 从已配置项目点“新建”并确认。概要中三角、原料比例均显示“—”，无三角单元或纱线槽，预览为尚未配置织物。 |

**提交和归档**　按用户最新指令第 5 步，保留原补丁提交，三张截图与本节另作一个文档提交，两提交一并推送，随后用新 HEAD 构建并更新 `ui-preview`。这取代了 §6 的单提交安排。相对本次用户指令无偏离，未执行已作废的旧任务书。

归档根目录为 `C:/Users/liuchen/Documents/KnitScape/archives/m2-pattern-derivation-2026-12-09/M2-2a-rollback/`。原件、应用记录、逐项输出与判定见 `preflight.json`、`am.json`、`am-result.json`、`checks/`、`runs.ndjson`、`decisions.txt`。浏览器记录和包对比见 `browser-01/acceptance.json`、`browser-01/roundtrip.json`。发布后的远端提交号和文件核对结果另记于 `publication.json`。按第 6 步停下等待架构师审查。
