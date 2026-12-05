# C2-2 任务书：文档正文按现状更新

- 起草：架构师（Claude），2026-12-05；依据 `main @ d804807`。C2 总任务书 `docs/C2_CLEANUP_TASK.md` §3 规定 C2-2 为“按批准的改法更新文档，一个 docs 提交”；改法以 C2-0 清点报告 `docs/C2_CLEANUP_INVENTORY.md` §6 为基础，本文件补充和更正。
- 授权：用户 2026-12-05 同意按“Y1 → C2-2”的顺序进行。只改 §2 所列文件；不改 `src/`、`scripts/`、`tools/`、`package.json`；不跑浏览器，不跑全量 validate / build；不更新 ui-preview。
- 行号：清点报告 §6 表和本文件写的行号都是 `d01d0ef` 的行号。五份文档自 `d01d0ef` 到 `d804807` 没有改动（架构师已用 `git diff --stat` 核对），行号仍然适用。

## 1. 写法规则

1. **写现状**：每一句当前行为的描述，以 `d804807` 的源码、`package.json` 或已有文档为准。新写或改写的段落（列表算一个段落）至少附一个仓库内链接（源码或文档）。清点报告 §6 的建议同样要对照源码。本文件 §3 写的事实与源码不符时，按源码写，并在 §7 逐条列出（不停下）。
2. **已删除的功能**：从现状描述中删去。需要交代时只写一句“已于 C2（2026-12-05，`e61e16a`）删除：……”，不留指向已删文件的链接。
3. **历史内容不改**：标了日期的历史段落、任务书、执行记录、`docs/archive/`、`ROADMAP.md`、`NEXT_TASK.md` 正文（末尾追加一行除外）都不改。纱线库材质、面料纹理、结构贴图和烘焙里作为术语出现的“PBR”保留（清点报告 §6 表后“明确无需删改”一段所列各处）。
4. **不新增数字和结论**：文中的数值、项数、耗时只能取自源码、`package.json` 或已有文档；不写浏览器实测耗时，不写本轮没有核对的结论。
5. **只改到准确为止**：不重排章节，不改写仍然准确的句子；新增内容只限 §3 指定的几处。证据分类词（FACT、UNKNOWN 等）沿用原文用法。

## 2. 改动范围与文档契约

只改这 7 个文件：`README.md`、`AGENTS.md`、`docs/ARCHITECTURE.md`、`docs/KnitScape_当前功能与算法.md`、`docs/UI_STYLE_GUIDE.md`、`docs/C2_2_DOCS_TASK.md`（本文件 + §7）、`docs/NEXT_TASK.md`（末尾一行）。

`validate:row-length-loop-model`（`scripts/validate-row-length-loop-model.mjs:303–350`）读取 `docs/KnitScape_当前功能与算法.md`，改动后必须仍满足：

1. 八个二级标题保持 `## 数字. 名称` 的格式，名称不变：项目当前定位、当前已实现功能、实际运行架构、核心数据结构、已实现算法、技术栈与开发方式、当前明确未实现、理论与使用边界。
2. 第 10 行“历史阶段记录（2026-11-20）”整段不改（其中有“当前关口是**三维算法重新设计**”）。
3. §7“软件基线与验证边界”整节不改。
4. 全文不出现 `Step 16A`～`Step 16E`、`PBR 导出方向`、`yarnLengthSimulationRequestId`。

## 3. 逐文件改法

### 3.1 清点报告 §6 表：全部条目照“C2-2 建议”一栏改，以下几条以本节为准

1. **WebGL**：`d804807` 的 `src/` 里已没有 WebGL 代码。`ARCHITECTURE.md:43`、`:276` 和 `当前功能与算法.md:210` 一律写 Canvas；`:276` 的证据链接改为 `src/simulation/classic2dRenderer.js`，“翻面是层序 / 镜像展示”“2D layered preview”的边界保留。
2. **`ARCHITECTURE.md:267、:272`**：材质链最后一行分开写：颜色和直径 → Classic 2D 绘制（线宽 = 每针宽度 × 直径，`classic2dRenderer.js:83`）；扫描 / PBR 贴图与 `physicalRepeatLengthMm` → 面料纹理页与结构贴图。Classic 2D 不使用贴图。`:272` 的证据链接换成仍存在的文件（`src/domain/yarnMaterial.js`、`src/domain/yarnLibrary.js`、`src/simulation/computeYarnSimulation.js`、`src/simulation/classic2dRenderer.js`、`src/yarnTexture/yarnScanTexture.js`、`src/yarnTexture/yarnTextureVRange.js` 中实际相关的几个）。
3. **`ARCHITECTURE.md:228、:231`**：`:231` 整段删除；`:228` 的 `openYarnLibraryForAsset` 改为“供三角座 / 排针页纱线表定位详情”。
4. **`ARCHITECTURE.md:240、:243`**：`:240` 的“登记两个新检查”是 U 阶段的说法，改为全量 validate 当前 52 项（C2-1 退役 3 项后），数字按 `package.json` 现有 `validate:*` 条数核对。`:243` 去掉“演示复位”“PBR 跳转”，按 `scripts/validate-classic2d-ios-ui.mjs` 现有断言写覆盖范围。
5. **`当前功能与算法.md:41`**：写现状——任务栏工作区只有 Classic 2D 与面料纹理（实验）；设置面板只有语言；最终织物区的“更多”菜单在开发模式下只有“结构线试验”（该开关获得焦点时可按 Alt+Shift+L，`runSimulation.js:26–33`），正式构建里菜单没有项，不显示“更多”按钮；滚轮缩放方向固定（原“反向滚动”设置已删除）。
6. **`当前功能与算法.md:245`**：保留项照清点报告建议改；C2 删除的各项合成 §1 第 2 条那样的一句：PBR + 2.5D 页、纹理性能模式、调试面板、代码定位模式（`?codeGuide=1`）、机器动作演示、反向滚动设置、Electron 桌面安装包、deploy 发布脚本。
7. **`UI_STYLE_GUIDE.md` §6**：按清点报告建议追加一句，说明 C2 批准的退役规则与检查按 C2 清单处理，其余迁移约束不变。§6 其他内容不改。
8. **`当前功能与算法.md:247`（更正清点报告建议）**：清点报告写“Classic 只以颜色画中心线、直径用于已有计算”，与源码不符：Classic 2D 用颜色和直径画线（见本节第 2 条）。改为：机器预览每路采用纱线库资产的颜色与直径，贴图只由面料纹理页和结构贴图使用；该行后半段（固定备用主纱、0.24 模型单位等）不改。
9. **`README.md:41`** 由 §3.2 第 3 条取代；**`AGENTS.md`** 以 §3.3 为准。

### 3.2 README.md（入口文档的现状部分）

1. 第 3 行核对日期改为 2026-12-05。
2. “当前阶段”（第 5～12 行）：标题里的“2026-11-20 更新”改为“2026-12-05 更新”。工艺已确认、纱长已闭合、不重议工艺语义、物性仍为 UNKNOWN 这四条保留。第 9 行改为：2026-11-21 删除旧三维代码属于历史；之后按任务书实现了 T1 面料形态求解（`src/fabricForm/`）、面料纹理（`src/fabricTexture/`）和结构几何（`src/fabricGeometry/`，FT-1～FT-2b），以及结构中心线导出与 Blender 烘焙试验（BL-0）；当前任务以 `docs/NEXT_TASK.md` 末行为准。第 12 行前半句“最后一次功能提交为 `7ababf2`”已不成立，改为“最近的提交以 `git log` 为准”；后半句“三维代码存档提交为 `fc56f2b`”保留。
3. “当前产品链路”（第 16～43 行）：链路图和功能列表按现状重写。去掉 C1 已删的 Pattern / Repeat、排针前 / 排针后双预览、色纱、双纱，以及 C2 删除的 WebGL UV 纹理预览。现状至少覆盖：三角座 / 排针页（机号、预览范围、排针、三角、可织性检查、每路纱线与纱长、批量设置、求解详情）；纱线库（扫描 / PBR 贴图导入、物理重复长度）；最终织物（Classic 2D，正反面、缩放、拖动）；面料纹理页（面料贴图与单根纱线贴图，zip 导出）；命令行工具 `bake:fabric-texture`、`bake:structure-texture`、`export:structure-centerlines` 与 `tools/blender/`（其中结构贴图、中心线导出和 Blender 烘焙没有页面入口）。第 43 行（项目包保存内容）保留。
4. 文档表第 50 行 NEXT_TASK 一栏：“当前任务（三维算法重新设计）”改为“任务记录，当前任务见末行”。第 56 行 `reports/` 链接与第 59 行说明不改。

### 3.3 AGENTS.md

1. §4“当前阶段（2026-11-20 更新）”：标题日期改为 2026-12-05；第 59、60、62 行保留；第 61 行按 §3.2 第 2 条改写，并删去“方案确认前不写三维代码”（§8 已规定没有任务书不开工）。§1 的 2026-10-17 HEAD 记录属于历史，不改。
2. 末尾新增“## 9. 执行与验证约定（2026-12-05）”，只写下面五条（措辞可调，意思不变）：
   1. 测试启动器、临时副本、运行产物放在仓库工作区以外（§6 的归档目录），不进提交。
   2. 比较上一次运行结果和启动下一次运行，分两步做：比较完、判定写下来以后，再决定是否启动。
   3. 浏览器读数的等待条件要覆盖每一个被比较的字段，至少包括相关计算已结束（例如三角座 / 排针页纱线表的 `data-pending="false"`）和界面已渲染（或 DOM 静止）；不能用状态的初始值作等待条件。
   4. 所有运行（含无效、中断）照实记录，不挑选、不补造；中断后续跑的部分单独记录、单独计数。
   5. 收到任务书或裁定附件，先核对 HEAD 和附件 SHA-256，只执行到附件写明的停下点。

### 3.4 docs/KnitScape_当前功能与算法.md（§3.1 之外）

1. 第 3 行核对日期改为 2026-12-05（“下方 10-17 HEAD 及软件审计为历史快照”保留）。
2. §1 工作流最后一步“排针后纱线路径预览”改为“最终织物（Classic 2D）”，下面加一句：另有面料纹理页，见 §2.8。
3. §2 末尾新增“### 2.8 面料纹理页”，不超过 12 行：页面做什么（由 T1 结果生成面料贴图与单根纱线贴图，预览并 zip 导出）、用到纱线库哪些材质；结构几何（FT-1～FT-2b）、结构贴图和 Blender 烘焙目前只在命令行，没有接入页面（按 `src/views/` 与 `src/index.js` 的实际导入核对）；详细链路链接到 `ARCHITECTURE.md` 的 Layer 3、Layer 4、FT-2 各节。
4. §14 源码表：`runSimulation.js` 一行按清点报告改；另加 `src/simulation/classic2dRenderer.js`、`src/views/fabricTextureWorkbench.js` 两行，职责各一句。
5. §15、§16 不改。

### 3.5 docs/ARCHITECTURE.md（§3.1 之外）

1. 在 FT-2b 段之后新增一段“BL-0：结构中心线导出与 Blender 烘焙（试验）”，不超过 6 行：`export:structure-centerlines` 导出什么、`tools/blender/` 六个文件的用途（可合并写）、产物与审查记录在哪；内容只取自 `docs/BL0_BLENDER_BAKE_TASK.md`、`scripts/export-structure-centerlines.mjs` 与 `tools/blender/`，写明它没有接入页面（页面出图是后续 FT-3）。
2. “网页端界面与共享控件”一节加一句“更多”菜单的现行规则（同 §3.1 第 5 条）。

## 4. 核对（提交前做完，结果写进 §7）

1. `npm run validate:row-length-loop-model` 通过。另在 `scripts/`、`src/`、`tools/` 里重新检索读取这五份文档的代码；架构师在 `d804807` 只找到这一个检查。找到别的读取者，也运行它并记录结果；它失败时按 §5 第 2 条处理。
2. **链接**：五份文档里所有相对链接都指向存在的文件（只查文件，不查 `#` 锚点）。只允许保留改动前就存在、指向 `reports/` 的 4 处：`README.md:56`、`当前功能与算法.md:219` 的 3 个。
3. **删除项检索**：在五份文档里检索下列词，把剩余命中逐条列出（文件:行号），每条归入 (a) “已于 C2 / C1 删除”的说明句、(b) 保留的材质 / 烘焙术语、(c) 历史段落、(d) 仍然有效的约束。出现在现状描述里的命中都要改掉。检索词：`PBR`（全部命中都要归类，包括“Classic / PBR”“Classic 2D 和 PBR”这类写法）、`2.5D`、`pbr25d`、`pbrWorkbench`、`pbrView`、`WebGL`、`UV ribbon`、`性能模式`、`性能档位`、`texturePerformance`、`调试`、`debug`、`code-guide`、`codeGuide`、`代码定位`、`动作演示`、`operationDemo`、`反向滚动`、`reverseScroll`、`invertScroll`、`Electron`、`deploy`、`yarnTextureBrush`、`yarnSimulation.js`、`drawYarnSimulation`、`yarnUvWebglRenderer`、`yarnPathUvStrip`、`色纱`、`双纱`、`排针前`、`Repeat 编辑`。
4. 提交前 `git status --porcelain` 只列出 §2 的 7 个文件（含新增的 `docs/C2_2_DOCS_TASK.md`）。
5. 列出与 §3 所写事实不符、按源码写的地方，以及因契约（§2）或范围限制没有改的不准确内容（“未处理”，包括在这五份文档以外顺带发现的，只列不改）。

## 5. 停止条件

1. HEAD 或附件哈希不符：停下回报。
2. `validate:row-length-loop-model`（或 §4 第 1 条找到的其他读取者）失败：先对照 §2 的契约修文档；修完仍失败，停下回报失败的断言行和信息，不提交。
3. 其他情况都不停：与 §3 不符的按源码写，没法改准的记入“未处理”，都写在 §7。

## 6. 提交与停下点

`NEXT_TASK.md` 末尾追加一行：“C2-2：文档正文按 C2 后现状更新，见 C2_2_DOCS_TASK。”然后一个 `docs` 提交推送 `main`。提交信息写：改动的文件与 `git diff --shortstat`；§4 五项核对的结果（第 3 项写各类命中条数）；按源码写的条数；“未处理”条数。推送后停下等架构师审查，不更新 ui-preview，不开始下一任务。

## 7. 执行记录（Codex 填写；架构师审查意见原文追加在此）

### 7.1 开工与附件归档

- 执行日期：2026-12-05（Asia/Shanghai）。开工分支 `main`，HEAD `d80480745a3e5a3d841fc4a925cf6f791fcefd0f`；已跟踪文件无改动，唯一未跟踪项是用户提供的附件。用户已明确授权按本任务书执行，一个 docs 提交推送 main 后停下。
- 附件原路径：`C:\Users\liuchen\Desktop\KnitScape\docs\C2-2文档正文任务书_给Codex.md`。归档路径：`C:\Users\liuchen\Documents\KnitScape\archives\c2-cleanup-2026-12-03\C2-2\C2-2文档正文任务书_给Codex.md`。移动前确认源、目标绝对路径，目标不存在后移动，仓库工作区不再保留附件。
- 用户提供预期 SHA-256：`73b2e3b99647ba85774971c6d4de37604a574fcd4032d0981c514b6b4d0e5d88`；移动前 SHA-256：`73b2e3b99647ba85774971c6d4de37604a574fcd4032d0981c514b6b4d0e5d88`；移动后 SHA-256：`73b2e3b99647ba85774971c6d4de37604a574fcd4032d0981c514b6b4d0e5d88`。三者一致，附件为 98 行；原文从附件提取到本文件，§7 之前未改写。原始移动记录见归档目录 `attachment-move.txt`。
### 7.2 §4 五项核对

1. **文档读取者与定向验证**：重新检索 `scripts/`、`src/`、`tools/` 的五份文档文件名、文件读取调用及目录遍历。实际读取者只有 [validate-row-length-loop-model.mjs:303–350](../scripts/validate-row-length-loop-model.mjs)：读取“当前功能与算法”，检查八个标题、历史关口、软件验证边界及禁词。`src/ui/iosIcons.js:3` 仅为注释；`validate-single-only.mjs` 的根目录遍历仅查临时目录名，`validate-classic2d-ios-ui.mjs` 仅遍历视图/控件 `.js`，其他动态读取为 JSON/PNG/项目包或 JS 模块，未找到额外文档读取者。本轮 `npm run validate:row-length-loop-model` 第 1 次运行退出 0，输出 `PASS: row-length loop model math and continuity helpers are valid.`，日志为归档目录 `validate-row-length-loop-model-run1.log`；独立复核细化 §2.8 后，第 2 次完整运行同命令仍退出 0，输出相同 PASS，日志为 `validate-row-length-loop-model-run2.log`。两次均从头运行，无无效、中断或续跑。未运行全量 validate、build 或浏览器；52 是 `package.json` 的 `validate:*` 键数，不是本轮通过数量。
2. **链接**：最终检查五份正文共 215 处相对链接，211 处目标存在；只检查路径存在，不验证 `#` 锚点。仅保留改动前已有的 4 处 `reports/` 历史链接：`README.md:56` 的 `reports/doc-alignment-2026-10-17/REPORT.md`，以及“当前功能与算法”:233 的 `../reports/p0-final-audit/FINAL_REPORT.md`、`../reports/p0-baseline-20261007-210704/BASELINE_REPORT.md`、`../reports/real-sop-geometry-gap-audit-2026-10-16/REPORT.md`。无新增断链；新增源码/归档链接落到实际文件，原有归档目录入口保留。
3. **删除项检索**：按 §4.3 原列词做区分大小写的固定字符串检索，按 `文件:行号` 去重，同一行多个词计一条；剩余 20 条全部列于 §7.3：(a) 删除说明 5、(b) 保留材质/烘焙术语 12、(c) 历史段落 1、(d) 仍有效约束 2。没有将退役功能写为当前入口的命中。
4. **范围与保护契约**：提交前工作区仅有 §2 的 7 个文件；NEXT_TASK 正文保持不变，仅末尾追加指定一行。附件原文前缀比对一致；“当前功能与算法”的历史阶段记录、§7、§15、§16，以及 AGENTS §1 与 `d804807` 比对保持不变；八个指定二级标题及三个禁词由定向 validator 核对。`git diff --check` 通过；没有源码、脚本、配置或 ui-preview 改动。状态及差异证据见归档目录的 `precommit-status.txt`、`precommit-diff.patch` 与提交正文的最终 shortstat。
5. **源码差异与未处理**：按源码细化任务书表述 1 条（§3.4 第 3 条的两类贴图输入区分）；未发现需推翻 §3 的事实错误。该细化、清点建议修正及未处理 10 条见 §7.4。没有将历史 npm 通过结果当作本轮验证。

静态核对保留三次完整结果：第 1 次 `docs-verification-run1.json` / `retired-term-hits-run1.txt` 为宽松大小写搜索，22 行中两行仅因保留模块 `computeYarnSimulation.js` 子串命中；第 2 次按任务书列词的大小写固定匹配，`docs-verification-run2.json` / `retired-term-hits-run2.txt` 为 20 行，并复核改为具体文件的链接；独立复核细化 §2.8 后，第 3 次最终结果 `docs-verification.json` / `retired-term-hits.txt` 仍为 20 行。三次历史保护/链接检查均通过，无 npm 无效、中断或续跑记录。辅助检查器 `verify-docs.mjs`、日志和附件均仅保存在仓库外指定归档目录。

### 7.3 删除项剩余命中逐条分类

本表行号为本次提交正文行号；分类口径见 §7.2 第 3 项。

| 文件:行号 | 命中词 | 分类 | 保留原因 |
|---|---|---|---|
| `README.md:8` | 双纱 | (c) | 已闭合 SOP 的历史 16 槽记录，按任务书保留。 |
| `README.md:39` | PBR | (b) | 纱线库的扫描/PBR 贴图资源。 |
| `README.md:43` | PBR | (b) | 项目包中的 Yarn Library/PBR 持久化，指定原文保留。 |
| `docs/ARCHITECTURE.md:129` | PBR、2.5D | (a) | 明确写已于 C2 删除该页。 |
| `docs/ARCHITECTURE.md:143` | PBR | (b) | 单根纱线烘焙输出。 |
| `docs/ARCHITECTURE.md:164` | PBR | (b) | FT-2 结构贴图；其中默认毛羽旧说明另列未处理。 |
| `docs/ARCHITECTURE.md:209` | PBR | (b) | 纱线贴图的物理重复长度约定。 |
| `docs/ARCHITECTURE.md:230` | PBR | (b) | 纱线库材质导入/替换/清除。 |
| `docs/ARCHITECTURE.md:268` | PBR | (b) | 面料纹理与结构贴图材质链。 |
| `docs/ARCHITECTURE.md:273` | 双纱 | (d) | C1 后旧包自定义双纱参数不再作为输入的兼容约束。 |
| `docs/ARCHITECTURE.md:284` | PBR | (b) | Layer 4 的 Physical UV/PBR 烘焙能力。 |
| `docs/KnitScape_当前功能与算法.md:32` | Repeat 编辑 | (a) | 2.1 标题，其紧随正文 :34 已明确该功能于 C1 删除。 |
| `docs/KnitScape_当前功能与算法.md:178` | PBR | (b) | 面料纹理页使用的材质资源。 |
| `docs/KnitScape_当前功能与算法.md:216` | UV ribbon、Repeat 编辑 | (a) | 分别明确于 C2/C1 删除。 |
| `docs/KnitScape_当前功能与算法.md:259` | 色纱、双纱 | (a) | 明确于 C1 删除旧输入/读数。 |
| `docs/KnitScape_当前功能与算法.md:261` | PBR | (b) | 保留扫描/PBR 资源。 |
| `docs/KnitScape_当前功能与算法.md:263` | PBR、2.5D、性能模式、调试、codeGuide、代码定位、动作演示、反向滚动、Electron、deploy | (a) | 指定的 C2 退役功能合并说明句。 |
| `docs/KnitScape_当前功能与算法.md:267` | 双纱 | (d) | 非 SOP 旧项目输入忽略与外观改变的兼容边界。 |
| `docs/KnitScape_当前功能与算法.md:354` | PBR | (b) | §15 保留的 Physical UV/PBR 术语；旧阶段顺序另列未处理。 |
| `docs/KnitScape_当前功能与算法.md:368` | PBR | (b) | §16 保留的扫描原图与物理来源说明。 |

AGENTS 与 UI_STYLE_GUIDE 无上述词命中。原列词中的其余词无命中；同一行包含多个词均在表中列出，不以关键词数量重复累计。

### 7.4 源码核对修正与未处理

**按源码细化任务书表述：1 条。** §3.4 第 3 条概括“由 T1 结果生成面料贴图与单根纱线贴图”，现按 [fabricTextureWorkbench.js:293、313](../src/views/fabricTextureWorkbench.js) 与 [fabricTexturePipeline.js:125](../src/fabricTexture/fabricTexturePipeline.js) 分开描述：面料贴图消费求解结果和几何；单根纱线只取 `c.result.params` 与当前材质，另行构建直纱。两者均依赖 T1 结果，但不共用求解出的线圈中心线；未发现需推翻 §3 的事实错误。独立复核先核对任务书覆盖，再审查内容准确性，已落实此唯一措辞建议。

清点报告 §6 的建议有两点按本任务书与源码明确：其一，Classic 颜色与直径绘线已由 §3.1 第 8 条更正，依据 [classic2dRenderer.js:83](../src/simulation/classic2dRenderer.js)，不再计为本任务书偏差；其二，UI validator 的“语言设置”建议按 §3.1 第 4 条改写成实际覆盖的可织性设置输入、四语显示与保留交互，依据 [validate-classic2d-ios-ui.mjs:81–87、217–249、350–358](../scripts/validate-classic2d-ios-ui.mjs)，没有语言设置控件断言。

**未处理共 10 条**；这些是按契约或范围保留的旧叙述，不作为本轮现状结论，也不据此开始后续任务。

| 编号 | 位置 | 旧内容及未处理理由 |
|---|---|---|
| U1 | [当前功能与算法:8](KnitScape_当前功能与算法.md) | “工作区另有已有未提交材料解析修改”沿用旧工作区快照，不属于指定改法；本轮开工已跟踪文件无改动，实际状态见 §7.1。 |
| U2 | [当前功能与算法:233](KnitScape_当前功能与算法.md) | 历史 baseline “指向当前 HEAD”及“本轮文档工作没有重跑 npm”仍为旧审计的叙述；§7 整节受保护。本轮基准及实际 npm 运行见 §7.1/7.2。 |
| U3 | [当前功能与算法:235](KnitScape_当前功能与算法.md) | `UNKNOWN / PENDING PROCESS CONFIRMATION` 标签未同步 10-20 生产确认；§7 整节受保护。[纱长契约](YARN_LENGTH_CONTRACT.md) 顶部已记载生产确认，仍未完成真实机台标定等边界不据此撤销。 |
| U4 | [当前功能与算法:244](KnitScape_当前功能与算法.md) | “当前优先缺口是测量契约与工艺确认”不在指定改法；[纱长契约](YARN_LENGTH_CONTRACT.md) 已有 SOP-001 工艺确认，不再以此笼统作为当前任务。 |
| U5 | [当前功能与算法:353](KnitScape_当前功能与算法.md) | 后续顺序仍写三维“算法重新设计中”；§15 完全受保护，当前 T1 / 面料纹理实现见 [fabricTexturePipeline.js](../src/fabricTexture/fabricTexturePipeline.js)。 |
| U6 | [当前功能与算法:366](KnitScape_当前功能与算法.md) | “本轮不续做或验收该未提交功能”仍指旧材质工作区状态；§16 完全受保护，相关代码已在当前 HEAD 的 [yarnMaterial.js](../src/domain/yarnMaterial.js) 与 [computeYarnSimulation.js](../src/simulation/computeYarnSimulation.js)。 |
| U7 | [ARCHITECTURE:164](ARCHITECTURE.md) | FT-2 段“主纱沿用 T1 毛羽”是阶段旧默认；现 [structureTexturePipeline.js:86](../src/fabricTexture/structureTexturePipeline.js) 主/添纱均默认 off，[FT-2b](FT2B_PERFORMANCE_TASK.md) 与架构文档 :302 已记载变更。按阶段记录和指定范围保留该段。 |
| U8 | [fabricTextureWorkbench.js:534](../src/views/fabricTextureWorkbench.js) | 技术详情仍将 PBR + 2.5D 页作为现有比较对象；[taskbar.js](../src/views/taskbar.js) 已无此入口。源码在本轮范围外，仅记录。 |
| U9 | [NEXT_TASK:1、19、25](NEXT_TASK.md) | 开头“重新设计”及历史删除后“保留 PBR 2.5D”段落仍是旧阶段；任务书禁止改正文，本轮只追加指定末行，以末行和各任务书确定当前任务。 |
| U10 | [ROADMAP:3、16、72、106](ROADMAP.md) | 2026-11-20/21 旧阶段中的原型/算法重新设计/几何关口叙述未追溯更新；该文件被明确排除修改。当前新增实现入口已写入 README、AGENTS 和 ARCHITECTURE。 |
### 7.5 提交前远端核对与停下点

两次未显式使用代理的 `git ls-remote`（第 2 次指定 HTTP/1.1）均因 `Recv failure: Connection was reset` 失败，未发生推送或仓库变更。只读诊断确认系统代理为 `127.0.0.1:7890`，用单条命令参数 `-c http.proxy=http://127.0.0.1:7890` 后远端查询退出 0：`origin/main = d80480745a3e5a3d841fc4a925cf6f791fcefd0f`，`ui-preview = 244c8abfa7aa420e04c86a68cb4068b0f9568b48`；未改永久 Git/系统配置。诊断只确认显式代理可用，未认定连接重置的网络节点。最终按 [§6](#6-提交与停下点) 做一个 docs 提交，并立即只推送 `origin main`；推送完成后停下等待架构师审查，不更新 ui-preview、不开始下一任务。推送与最终远端核验结果保存在归档目录 `commit-push.log`、`post-push-verification.txt`，提交正文包含最终差异统计及五项核对摘要。

### 7.6 架构师审查（2026-12-05）：通过；C2 结束

- 依据 `main @ 0cb1f6a`。**架构师自己核对的**：提交只改 §2 的 7 个文件（+245 / −51）；§7 之前的 88 行与附件原文第 11～98 行逐字节相同；“当前功能与算法”的八个标题、第 10 行、§7、§15、§16 与 `d804807` 相同，三个禁词不存在（云端没有依赖，按 `validate-row-length-loop-model.mjs:303–350` 的断言逐条复算，没有运行该脚本）；五份文档相对链接断链只剩允许的 4 个 `reports/`；逐段读了全部差异，抽查的现状描述与源码一致：滚轮 `Math.sign(deltaY) < 0` 放大（`simulationPointerInteraction.js:28`）、Alt+Shift+L 需开关获得焦点且机器预览存在（`runSimulation.js:26–33`）、Classic 线宽 = 每针宽度 × 直径（`classic2dRenderer.js:83`）、面料纹理页不解码高度图（`fabricTextureWorkbench.js:201`）、`validate:classic2d-ios-ui` 的覆盖描述（含 `:204` 的菜单导航与新建空态）。**以执行方归档为准、架构师没有复核的**：两次 validator 运行日志、附件移动哈希、链接总数（架构师按不含纯锚点的写法数到 213 处，执行方 215 处，口径不同，断链结果一致）、§7.3 的 20 条命中全集。
- 执行符合任务书；§3.4 第 3 条按源码细化（面料贴图与单根纱线贴图的输入不同）正确；未处理 10 条的理由成立。

**1. U8 是产品界面上的旧文字，不是文档问题。** `src/views/fabricTextureWorkbench.js:534` 的技术详情写“与 PBR + 2.5D 页的二维路径预览不是同一种渲染”，该页已在 C2-1 删除。这是 C2-1 的遗漏，架构师 C2-1 审查里“构建产物无已删功能字样”的结论因此不完整（当时检索词没有覆盖这种写法）。处理：不单独立项；并入下一个修改该文件的任务，改为与 Classic 2D 二维路径预览比较，四语与检查按该任务的规定。

**2. U1～U7、U9、U10 暂不处理。** U2、U3、U5 的旧文字被 `validate:row-length-loop-model` 锁定，要改须同时改检查；U9、U10 是 `NEXT_TASK.md`、`ROADMAP.md` 的阶段叙述。以后如需统一，单独立“文档契约与路线图更新”任务，先改检查锁定的文字，再改路线图；当前不排期。

**3. 小处（不返工）：** ARCHITECTURE 新增 BL-0 段写“页面出图属于后续 FT-3，形式待用户反馈后确定”。用户已于 2026-12-04 确定 Blender 出图路线、结果存进项目文件，FT-3 设计稿尚未入库；FT-3 立项时由任务书更新这一句。

**4. 结论：C2-2 通过，C2（C2-0、C2-1、C2-2）结束。** 下一任务由用户定优先级后另发任务书。
