# FT-3-0 任务书：Blender 出图接入面料纹理页的清点与两项验证

- 起草：架构师（Claude），2026-12-05；依据 C2-2 审查记录提交（父提交 `0cb1f6a`）。
- 授权：用户 2026-12-05 11:02 同意做 FT-3-0：只清点，外加两项验证（Blender 命令行连续出图两次是否完全一样；旧版本能否打开带新字段的项目文件）。交付一个 `docs` 提交：本文件（含 §8 执行记录）、清点报告 `docs/FT3_0_INVENTORY.md`、`docs/NEXT_TASK.md` 末尾一行。不改代码，不更新 ui-preview。
- 执行约定见 `AGENTS.md` §9（试验工具和产物放仓库外；比较完再启动下一次运行；所有运行照实记录）。

## 1. 背景：FT-3 已定的内容

- 用户决定：面料纹理页改为调用本机 Blender 出图（2026-12-04 08:20）；出图结果回传页面，并存进 `.knitscape` 项目文件；默认 400 px/mm，另提供 200 px/mm（2026-12-05 11:02）；内部使用，出图电脑装 Blender 可以接受。
- 设计要点（架构师设计稿，FT-3-1 时入库）：
  - Vite 开发服务器插件提供本机服务 `/api/fabric-bake/*`，只监听 127.0.0.1，同一时间只跑一个任务，可取消。
  - 服务在子进程里依次跑结构中心线导出（复用 `export-structure-centerlines.mjs` 的函数）和 `blender -b --factory-startup -P tools/blender/bake_knit_texture.py -- ...`，再回传 PNG 与元数据。
  - 项目文件新增可选字段 `fabricTextureBake`（输入签名、单元 W × H mm、px/mm、各面高度范围、几何报告摘要、生成时间），贴图作为包内资产 `fabricTexture/<face>_<map>.png`。
  - 正式构建（没有本机服务）时出图按钮不可用并说明原因；改了组织、纱线或尺寸后标“已过期”。
- 分步：**FT-3-0（本步）** → FT-3-1 本机服务，与命令行结果等价 → FT-3-2 页面、存项目、导出 CLO 贴图包 → C3 删除 JS 贴图链（待用户定）。
- 本步结果决定两件事：FT-3-1 “服务出图与命令行一致”用什么口径（§2）；项目格式要不要加版本号或能力声明（§3）。

## 2. 验证一：Blender 命令行连续出图两次是否完全一样

1. **环境**：记录机器、CPU、GPU 与驱动版本、Blender 路径与版本、渲染设备、Node 版本。用 BL-0 用过的 Blender（BL-0 记录为 `D:/blender/blender-5.0.0-windows-x64/blender.exe`，GPU OPTIX）。不安装、不升级 Blender 或驱动。
2. **导出两次**：用 BL-0 的默认输入（SOP 包、`--case reference`、`--kb 0.002`）运行 `npm run export:structure-centerlines` 两次，输出到仓库外两个目录 A1、A2。比较 `structure.json` 和复制出的扫描 PNG 的 SHA-256；`structure.json` 不同时，列出不同的 JSON 路径，并说明是否只有时间类字段。另记 `structure.json` 与 BL-0 的 `1c66d9da…b2a2d3` 是否相同。
3. **出图两次**：都从 A1 出图，在两个全新的 Blender 进程里先后运行，不同时运行，输出到 B1、B2。参数与 BL-0 相同：`--px-per-mm 400 --samples 256 --device GPU`。每次记录总用时、元数据里的分段耗时和峰值内存。单次超过 20 分钟算超时。GPU 不可用时两次都改用 CPU，并写明。
4. **比较 B1 与 B2**，每个输出文件逐个比：
   - 先比文件 SHA-256；
   - 不同时解码 PNG 比像素：不同像素占比、各通道最大绝对差、平均绝对差；`yarnId`、`classId` 报不同像素数；
   - `metadata.json` 列出不同的键，分成时间 / 耗时类和其他。
   - 有像素差时，给差值最大的那张图出一张差异图（存归档），并说明差异是否集中在纱线边缘、空隙边缘或某一面。
5. **判读**（预先写定，不停下）：
   - **D1**：所有 PNG 逐字节相同，`metadata.json` 只有时间 / 耗时类不同 → FT-3-1 用“逐字节相同”作为等价口径。
   - **D2**：有 PNG 字节不同，但解码后像素全部相同 → FT-3-1 用“解码像素相同”。
   - **D3**：有像素差 → 照实报告各图统计，FT-3-1 的容差由架构师按本报告定。
6. **失败的去处**：某次导出或出图崩溃 / 超时，重试一次，两次都记录；第二次仍失败，§2 到此为止，记录后继续做 §3、§4。Blender 根本跑不起来时，跳过 §2，记录原因，继续 §3、§4。

## 3. 验证二：旧版本能否打开带新字段的项目文件

1. **“旧版本”**：本任务 HEAD 的代码。先用 `git diff --stat e61e16a HEAD -- src/` 确认 `src/` 自 C2-1 以来没有改动，即与用户现在用的 ui-preview（由 `e61e16a` 构建）是同一份代码；不一致就照实写，并以 HEAD 为准。
2. **三个测试包**（仓库外，从 `public/current-SOP.knitscape` 复制后修改，其余条目逐字节不变；记录每个包的 SHA-256）：
   - **P1**：`project.json` 顶层加 `fabricTextureBake`，内容是 §1 所列字段的小样例（数值随意，标明是样例），不加新条目。
   - **P2**：P1 再加两个条目 `fabricTexture/technicalFace_baseColor.png`、`fabricTexture/technicalBack_baseColor.png`（取 B1 的输出；§2 没做成时用任意小 PNG）。
   - **P3**：P2 再在 `project.json` 现有的 `requiredCapabilities`（SOP 包为 version 3，已有 `relaxed-yarn-length-with-draft-v1`）末尾追加 `"fabric-texture-bake-v1"`，其他不变。
3. **每个包打开两次**：
   - Node：调用 `src/actions/projectPackage.js` 的 `readProjectPackage`，记录成功与否、错误类型和信息原文。
   - 浏览器：开发服务器（本 HEAD），全新浏览器上下文，任务栏“导入”选这个包；等界面静止后记录界面上显示的提示原文、控制台报错，以及项目是否打开（三角座 / 排针页是否显示 SOP 的 4 × 8 三角）。
4. **P1 能打开时**：在浏览器里用“导出”另存一份，读出另存包的 `project.json`，记录 `fabricTextureBake` 还在不在。
5. **架构师读码的预期**（只供对照，以实测为准，不符照实写）：P1 能打开，另存时字段丢失（`projectPackage.js:11–14、44–47` 的字段白名单）；P2 报 “Invalid project asset entry.”（`:173–179` 只认 `project.json` 与 `assets/yarn/...`）；P3 报 “Unsupported project capability.”（`:30–34`）。另外 `:37–39` 要求任何非空能力列表都同时是 version 3 且含 `relaxed-yarn-length-with-draft-v1`：没有用到“实测 × 牵伸”输入的项目若只声明新能力，按现行代码也会被拒绝。报告里写明 FT-3 若采用能力声明，新版本需要改哪几处。
6. **其他读写项目包的代码**：列出全部（例如 `src/actions/exporters.js`、`scripts/lib/structure-texture-input.mjs`、`scripts/export-structure-centerlines.mjs`、构造测试包的检查脚本），逐个写明它遇到未知顶层字段、未知条目时的行为，附 `文件:行号`。

## 4. 清点（读代码，写进报告；每条结论附 `文件:行号`）

1. **面料纹理页现状**：`src/views/fabricTextureWorkbench.js` 及其 Worker 与任务调度（`src/fabricTexture/fabricTextureJobs.js`、`fabricTextureWorker.js`）——状态字段（`GLOBAL_STATE.fabricTextureView` 等）、输入控件、计算流程、预览、统计、两种导出、文字（中文直写还是 i18n）、覆盖它的 `validate:*` 检查。逐项标 FT-3 后**保留 / 替换 / 待 C3 删除**。第 534 行的旧页面文字（C2-2 §7.6 第 1 条）一并列出。
2. **结构导出链里写死给 SOP 的地方**：`scripts/export-structure-centerlines.mjs`、`scripts/lib/structure-texture-input.mjs`、`scripts/lib/fabric-geometry-review.mjs` 中，单元尺寸 W × H、纱线物性（直径、tex、密度等）、case、k_b、材质颜色（例如 `structure-texture-input.mjs` 里的 `'#C08A5A'`）各从哪里来。逐项写明 FT-3 时须改由页面提供（项目快照、用户填的尺寸），还是保持固定。另写明这些函数只接受文件路径，还是也能接受内存里的项目包；本机服务要调用哪几个函数。只读不改。
3. **本机服务的落点**：`vite.config.js` 现状；`一键启动.bat` → `start-dev.bat` 实际执行的命令（主机、端口）；开发服务器与 Blender 是否在同一台电脑上。在仓库外用一个临时 Node 脚本做两个小试验：
   - **E1**：用绝对路径以子进程启动 `blender --version`，记录输出与编码是否正常。
   - **E2**：以子进程启动一次 §2 的 Blender 出图（从 A1，400 px/mm），输出目录名含中文和空格；15 秒后用打算在 FT-3-1 采用的方式取消（写明命令，例如结束整棵进程树），之后查进程列表确认 Blender 及其子进程都已结束；记录输出目录留下了什么。E2 不与 §2 的运行同时进行。
4. **Blender 查找**：本机 Blender 在哪里；`PATH` 里能否直接找到（BL-0 记录过 PATH 里的启动器失效）；按“环境变量 `KNITSCAPE_BLENDER` → `PATH` → 常见安装目录”的顺序会找到什么。只查不改，不设环境变量。
5. **贴图大小**：B1 的全部输出文件和大小；按 §1 的存法（每面 baseColor、normal（OpenGL）、height、roughness、ambientOcclusion、opacity，若有 metallic 也算）算一套两面的总字节数，与设计稿估计的 10～15 MB 对照；200 px/mm 按 BL-0 已有结果估算并注明是估算。
6. **一次出图的全程耗时**：从 §2 的数字给出“导出 + Blender 两面”的总时间（首次运行与第二次分开写）。

## 5. 交付物

- `docs/FT3_0_INVENTORY.md`：按本文件 §2～§4 分节。每节分清“实测”（附归档文件名）和“读码”（附 `文件:行号`）；结论只写证据支持的内容；最后单列“需要架构师裁定的问题”。
- `docs/FT3_0_INVENTORY_TASK.md`：本文件原文 + §8 执行记录。
- `docs/NEXT_TASK.md` 末尾一行：“FT-3-0：Blender 出图接入面料纹理页的清点与两项验证，见 FT3_0_INVENTORY。”
- 仓库里不放 PNG 和测试包；所有试验脚本、测试包、出图产物、日志和差异图放归档 `C:\Users\liuchen\Documents\KnitScape\archives\ft3-blender-page-2026-12-05\FT-3-0\`。

## 6. 禁止

- 不改 `src/`、`scripts/`、`tools/`、`package.json`、`package-lock.json`、`vite.config.js`、两个 `.bat`、`public/`；不新增依赖。
- 不安装、不升级 Blender 或驱动；不永久修改环境变量或 Git 配置。
- 不修改 `public/current-SOP.knitscape`（测试包一律用复制件）。

## 7. 停止条件与停下点

1. HEAD 或附件哈希不符：停下回报。
2. 其他情况都不停：按 §2.6 重试一次后记录，继续下一节；与架构师预期不符的结果照实写进报告。
3. 完成后一个 `docs` 提交推送 `main`。提交信息写：§2 判读（D1 / D2 / D3）与关键数字；P1～P3 在 Node 与浏览器里的结果；Blender 路径、版本、设备；E1、E2 结果；一套两面贴图的大小；全程耗时；偏离本任务书之处。然后停下等架构师审查，不更新 ui-preview，不开始 FT-3-1。

## 8. 执行记录（Codex 填写；架构师审查意见原文追加在此）

### 8.1 开工核对与附件归档

- 日期：2026-12-05（Asia/Shanghai）。分支 `main`，HEAD `6bc9a49f1c7064ea6d8a910fb54dcb74f926f9f9`，父提交 `0cb1f6a9de209f7eff09be2a24679da8a81b8dfc`。该 HEAD 只改 `docs/C2_2_DOCS_TASK.md` 与 `docs/NEXT_TASK.md`；开工已跟踪文件无改动，唯一未跟踪项为本次任务书附件。
- 附件 88 行，用户预期、移动前、移动后 SHA-256 均为 `6a2b0d4fa00f4b6472e6e3e88be69534a5527dac2b08c437226736edbcb35223`。已从仓库 `docs/FT-3-0清点任务书_给Codex.md` 移入 `C:/Users/liuchen/Documents/KnitScape/archives/ft3-blender-page-2026-12-05/FT-3-0/FT-3-0清点任务书_给Codex.md`，本文件 §8 之前为附件原文。移动记录为同目录 `attachment-move.txt`。
- 原文规定的源码、工具、依赖、配置和 public 文件均保持；外部辅助脚本、日志、测试包、截图及烘焙产物统一放上述归档目录。仅编写本任务书执行记录、清点报告和 NEXT_TASK 指定末行。

### 8.2 实测执行、判读与完整运行计数

- 全部证据根目录同§8.1；报告 [FT3_0_INVENTORY.md](FT3_0_INVENTORY.md) 按原文§2～§4分节，包含全部输出文件表、PNG逐通道差、metadata各差异键、包读写入口和页面/输入/服务落点，最后列需架构师裁定项。
- A1/A2各1次：当前SOP、reference、kb=.002；exit0，未重试。structure仅generatedAt不同，8张扫描PNG字节相同；与BL-0的structure不同仅repositoryCommit/generatedAt/generatorVersion。B1/B2各1次、均从A1、400 px/mm / 256 samples / GPU OPTIX、全新进程串行完成，exit0，未超时、未重试、未降CPU；每次结果与判定先落盘再启动后续运行（render/runs.jsonl、各run.json与decision/比较JSON）。
- 判读D3：18张PNG有10张像素不同，所有非零原始整数最大差1；height正3737/509052（0.734109678%）、反2241/509052（0.440230075%）；两面yarnId/classId均0差。metadata差47项=26时间/耗时+21内存，内存没有混入时间类。差异图及空间分布已归档，容差留架构师裁定。
- 环境：Blender 5.0.0（a37564c4df7a），D:/blender/blender-5.0.0-windows-x64/blender.exe；RTX3060 Laptop / OPTIX、驱动610.91、Node v20.17.0。E1绝对路径spawn --version一次成功，UTF-8严格解码通过，输出为ASCII，未验证中文stdout。E2一次计划中断：中文空格目录，spawn后15.001326s taskkill /PID 27580 /T /F，Blender与conhost退出；事后进程列表复核无残留，目录存在但为空。峰值未采样，未把B1峰值代填。日志见render/E1*、E2*、same-machine.json。
- P1/P2/P3制作各1次；Node读取各1次：P1成功，P2/P3均TypeError / Invalid project asset entry.，不是工具失败。三个浏览器导入各1次、每次全新上下文：P1打开SOP4×8、16/16收敛，P2/P3拒绝且仍为空项目。每次等待相关pending清零、预览无updating、全部比较DOM字段静止至少1200ms；P1初始0行与导入后4×8区分。无pageerror；每次控制台有Lit开发warning和favicon.ico 404，原文及trace保留。P1真实导出另存1次并比较1次，fabricTextureBake丢失，其余差异完整报告；全部原纱线资产字节不变。
- package-trials.mjs共7次（造包3+Node读取3+另存比较1），工具失败/重试/中断0。浏览器3次均完成，工具失败/重试/中断0。P1后仅增强console location记录，等待与操作不变，无重跑。P2/P3浏览器在正式烘焙和E2结束后进行，逐次判定后继续。临时Vite服务在验收后主动停止；退出1为停止结果，见test-server-stop.log。
- 辅助失败照实计入：render/summarize.mjs初次语法错误1次、node --check复现1次，修正外部脚本后成功；未启动额外导出/烘焙，日志report-helper-initial-syntax-error.log。PATH命中失效shim，--version exit1作为查找结果单列；有效绝对路径探测与E1成功。B1/B2的Material.use_nodes弃用warning和HIP库warning保留，实际仍OPTIX成功；E2 stderr为空、stdout有HIPwarning。
- B1/B2 stdout另各有2条Cycles警告：`Warning: When using external functions one should pass in the final pipeline to compute stack sizes correctly. The result might be incorrect`。成因未定位，未据此断定与像素差的因果关系；原始日志完整归档。
- B1全部31文件45,085,815 bytes；按存项目两面六类共12张7,456,858 bytes（7.456858 MB），无metallic。200 px/mm以BL-0既有结果估算1,922,865 bytes，本轮未跑200。A1+B1墙钟207.238725s，A2+B2墙钟274.577052s（两次B均读A1）；不是冷启动/统计基准。B1/B2进程峰值7,043,932,160 / 6,945,951,744 bytes，不含GPU显存。

### 8.3 范围、预期差异与交付停下点

- 执行范围无变更；未实现FT-3本机服务或页面，未删除C3链，未安装/升级软件，不永久修改环境变量/Git配置。P3实测与任务书预期不同：条目检查先于能力检查，因此实际仍报Invalid project asset entry.，没有改包来制造预期错误。D3和内存遥测差均照实报告。辅助脚本失败、E2计划中断、失效PATH探测与主动停止服务均单列，没有挑选运行。
- 文档任务未运行npm validate/build；不以历史npm通过冒充本轮验证。本轮验证为原文要求的两项实验、E1/E2、读码清点，以及交付前文档/范围检查。
- 只交付本任务书原文+§8、FT3_0_INVENTORY.md和NEXT_TASK.md指定末行。交付前核验原文未变、附件归档hash与行数、原SOPhash、源码相对e61e16a无差、git diff --check、三文件范围与main基线。完成后一个docs提交推送origin main；ui-preview保持244c8abfa7aa420e04c86a68cb4068b0f9568b48，不开始FT-3-1，停下等架构师审查。最终提交/推送SHA见本次提交与回报，完整命令输出归档。

### 8.4 架构师审查（2026-12-05）：通过

- 依据 `main @ 901680d`。**架构师自己核对的**：一个 docs 提交，只改 3 个文件；本文件 §8 之前 78 行与附件原文第 11～88 行逐字节相同；读码结论抽查与源码一致（`projectPackage.js:173–179` 条目白名单先于 `:188–190` 能力校验，P3 实测与架构师预期不同的原因属实；`structure-texture-input.mjs:23` 写死颜色；`vite.config.js` 无插件）。**以执行方归档为准、架构师没有复核的**：A1/A2、B1/B2 的哈希与逐图统计、差异图、P1～P3 与浏览器记录、E1/E2 进程记录、耗时与内存。
- 执行符合任务书：判定先落盘再启动下一次运行；辅助脚本失败、失效 PATH 启动器、E2 计划中断都单列；P3 没有为得到预期错误而改包；报告分清实测与读码。

**下列裁定供 FT-3-1 / FT-3-2 任务书引用；任务书另发。**

1. **服务出图与命令行出图的等价口径**（同一台电脑、同一 Blender、同一设备；两边的单元尺寸、逐纱物性、k_b、px/mm、采样数相同，对照组用 SOP reference 的固定参数；D3 下采用）：
   - `yarnId`、`classId`：解码像素完全相同（来自射线求交，不经 Cycles 采样）。
   - `opacity`、`ao`、`baseColor`、`normal`、`normalDirectX`、`roughness`：各通道最大绝对差 ≤ 1，且不同像素占比 ≤ 0.1%（实测 opacity、ao 为 0，其余最大 0.0061%；只有一对样本，不把 0 差定为门槛）。
   - `height`（16 位）：最大绝对差 ≤ 2，且不同像素占比 ≤ 2%（实测最大差 1、占比 0.73%；1 级约为本面高度范围的 1/65535）。
   - `structure.json`：去掉 `source.generatedAt` 后完全相同。
   - `metadata.json`：去掉时间与耗时类（`timing` 下全部键、以 `Seconds` 结尾的键）、内存类（`peakProcessMemoryBytes`）、记录输入 / 输出路径的键、记录 `structure.json` 哈希的键，以及 `source` 中的 `generatedAt`、`repositoryCommit`、`generatorVersion` 后完全相同；实际去掉的键逐个列进报告。
   - 超出任一条：停下回报统计，不放宽。差异来源（GPU 渲染的非逐位确定、两条 Cycles 警告）不再单独追查。
2. **项目格式**：
   - 有出图结果时，`requiredCapabilities` 加 `fabric-texture-bake-v1`，`version` 仍为 3；字段 `fabricTextureBake` 与条目 `fabricTexture/...` 只在声明该能力时允许。没有出图结果的项目，保存格式与现在完全相同。
   - 新版本读包：条目数量与大小上限照旧先查；然后先读 `project.json` 并校验能力，再按已声明的能力校验条目白名单，使以后遇到更新的能力时能给出“需要更新 KnitScape”的明确提示（四语）。
   - 拆开 `projectPackage.js:37–39` 的耦合：只有用到“实测 × 牵伸”输入时才要求 `relaxed-yarn-length-with-draft-v1`；不再要求任何非空能力列表都含它。
   - 已发布版本（含 ui-preview `244c8ab`）打开带出图结果的包会报 “Invalid project asset entry.” 并拒绝打开，不会丢数据；已发布版本无法修改，接受，在说明里写明。
   - 导入 / 导出（`importers.js`、`exporters.js`）必须带上出图结果与其资产，否则界面另存会丢（P1 实测）。codec 部分放 FT-3-1，界面状态放 FT-3-2。
3. **尺寸输入**：页面填横密（纵行 / cm）、路密（路 / cm；单面机一路即一横列）和来源（实测 / 工艺卡推导 / 估计），与现有 `size.wpc / cpc` 一致；W × H 由程序派生并显示，不另设“直接填 W × H”。
4. **逐纱物性**（用户 2026-12-05 请架构师代定）：纱线库每支纱新增“线密度”（tex 或旦，出图前必填）、“纤维密度”与“填充率”（有默认值，标“假设值”）。缺线密度时页面列出缺的纱线，不出图。`public/current-SOP.knitscape` 不改；命令行与检查用的 SOP 固定参数（`fabric-geometry-review.mjs:19–34`）保持不变，输出逐字节不变。纱线库默认值不必等于这些固定参数，所以第 1 条的等价对照显式传入 SOP 固定参数，不用纱线库默认值。默认值与单位由 FT-3-1 任务书定。
5. **几何档位与失败**：`k_b` 固定 0.002；其余松弛参数、现有重试、`stopCondition`、`ρ_seg ≥ 0.90`、`S = 0` 照旧。几何不通过时不出图，页面显示原因，不放宽。非 SOP 尺寸由 FT-3-1 用 loose 尺寸跑一次记录表现，不作门槛。
6. **页面范围**（用户未回答，架构师按建议暂定，FT-3-2 任务书发出前可改）：新页面只保留出图相关内容——尺寸输入、出图 / 取消、“面料预览 / 贴图”与“工艺正面 / 工艺反面”两组切换、技术详情、“导出 CLO 贴图包”与“导出面料预览图”。T1 计算输入、单根纱线视图与导出、JS 毛羽控制、导出重复不再出现在页面上；对应代码留到 C3 再删。覆盖旧页面的检查（例如 `validate-fabric-texture.mjs:233–255`、`validate-yarn-simulation-worker.mjs:289–294` 的旧页面断言）由 FT-3-2 任务书写明怎么迁移。
7. **文字**：新页面文字走 i18n 四语（`UI_STYLE_GUIDE.md` §4）；`fabricTextureWorkbench.js:534` 的旧文字随 FT-3-2 改掉。
8. **服务输入**：页面用现有 `createProjectPackage` 把当前项目（不含已有的出图结果）打成字节交给服务；服务写入任务临时目录，先用 `readProjectPackage` 校验，再走现有导出链（文件路径），尺寸与逐纱物性作为显式参数传入新的参数化入口。材质颜色只在这个新入口里改：有 baseColor 图时不变，没有时用纱线库颜色；现有 CLI 与检查用的读取函数（含 `structure-texture-input.mjs:23` 的 `#C08A5A`）不改，输出逐字节不变。
9. **Blender 查找与取消**：按 `KNITSCAPE_BLENDER` → `PATH` → 常见安装目录查找，每个候选必须 `--version` 成功才接受（本机 PATH 里的启动器已失效）；页面显示实际使用的路径与版本。取消用结束整棵进程树（E2 已验证）；是否完成以退出码与 `metadata.json` 为准，不看输出目录是否存在。
10. **记入 BL-1 待办**：两条 Cycles 警告、`Material.use_nodes` 弃用警告、HIP 库警告；Blender 进程峰值约 6.7 GiB（本机物理内存 16 GB），面料预览铺开必须用实例复制。

**结论：通过。**
