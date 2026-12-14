# FT-3-4b 任务书：面料颜色加调色板

- 起草：架构师（Claude），2026-12-14；依据 `main @ 58e7804`。
- 授权：用户 2026-12-14 00:36：“颜色为什么不能修改，应该是点击颜色的圆圈图就会出现一个调色板。”现在外观卡片里的颜色圆点只是装饰（`aria-hidden`），点了没反应，只能在文字框里打颜色。
- 交付：一个 `feat` 提交推送 `main`，再更新 ui-preview；停下等架构师审查。只改页面，**不出图、不跑 Blender**。

## 1. 要做的

1. 把“面料颜色”行里的装饰圆点（`fabricTextureWorkbench.js` 第 396 行的 `ios-library-color-dot`）换成浏览器原生颜色选择器 `<input type="color" id="fabric-bake-fabricColor-picker">`。外观仍是同样大小的圆点（22 px、圆形、细边框；用 `appearance: none` 和 `::-webkit-color-swatch` / `::-moz-color-swatch` 去掉默认方框），鼠标移上去显示手形，能用键盘聚焦。`aria-label` 用“面料颜色”。
2. 点圆点弹出调色板。圆点的值：当前面料颜色有效时取它；正在编辑无效颜色时取上一次有效的颜色（没有就 `#3d5a88`）。
3. 在调色板里拖动（`input` 事件）：圆点和文字框跟着变成所选颜色（`#rrggbb`），但不改 `c.appearance.fabricColor`，不触发签名计算。关闭调色板或确认（`change` 事件）：按文字框提交的同一条路径设置 `fabricColor`（经 `normalizeFabricColor`），之后过期判断照旧。
4. 文字框保留，行为不变；在文字框里改了有效颜色，圆点同步。
5. 面料颜色为“关”时，这一行和原来一样不显示。
6. 不改其他文件的逻辑；不改服务、签名、项目格式、Blender。

## 2. 范围

- 允许改：`src/views/fabricTextureWorkbench.js`、`styles.css`（只改或追加这个圆点的样式）、`src/i18n/translations.js`（只在需要新文字时，四种语言都加）、两份任务文档、`docs/NEXT_TASK.md`。
- 不改其他文件；不改任何检查脚本的断言。

## 3. 检查

1. `npm run build` 通过。
2. 跑读取 `styles.css` 或翻译表的现有检查（`grep -rl "styles.css\|translations" scripts` 列出的那些，逐个运行），全部通过。全量 validate 不跑（本任务只改页面，`scripts/` 里没有检查导入 `fabricTextureWorkbench.js`）。
3. 浏览器验收（Chrome，开发服务器，打开 FT-3-4a 的 `G.knitscape`）：
   - 圆点是 `input[type=color]`，可聚焦，`aria-label` 正确，截图看外观与原圆点一致；
   - 用脚本给它设值并派发 `input`：文字框和圆点变色，结果不变成过期；
   - 再派发 `change`：`fabricColor` 变成该色（小写），结果标为过期；设回 `#3d5a88` 并 `change` 后恢复有效；
   - 文字框输入 `rgb(200, 30, 30)` 回车：圆点变成 `#c81e1e`；
   - 文字框输入无效值：圆点保持上一次有效颜色，出图按钮禁用（与现在相同）；
   - 关掉面料颜色：这一行消失；
   - 人工点一次圆点，确认系统调色板弹出（截图）。
   - 不请求出图。

## 4. 停止条件

1. HEAD、附件哈希不符；工作区有未提交改动。
2. 需要改 §2 以外的文件，或改现有检查的断言。
3. §3 任何一项不通过：停下回报，不改验收办法。

## 5. 停下点

一个 `feat(fabric-texture): FT-3-4b 面料颜色调色板` 提交推送 `main`（含原文一的追加（如需要）、本文件与执行记录、`NEXT_TASK.md` 末尾一行：“FT-3-4b：面料颜色加调色板，见 FT3_4B_COLOR_PICKER_TASK。”），更新 ui-preview，停下等架构师审查。两张截图（圆点、弹出的调色板）缩到宽 800 以内放 `docs/archive/ft3-4-appearance-2026-12-13/FT-3-4b/`。

## 6. 执行记录（Codex 填写；架构师审查意见原文追加在此）

### 6.1 2026-12-14 实现与验收

- 接手时 `main`、`origin/main` 均为 `58e78042d99aa34fd271a51f9b47d600ac80b86d`，`origin/ui-preview` 为 `5611457`。已跟踪文件无改动，未跟踪项为本次附件和已有的 `PBR/`。附件移入归档前后 SHA-256 均为 `5225699ae4feabfabe400632a132e044606523076062673b6f1b978850d64ee9`。原文一追加到 FT-3-4a §7.4，原文二保留至本节标题。
- `baseline-01` 打开 G 复核一次。旧圆点为 22 × 22 px 的 `span`，`aria-hidden="true"`，点击只聚焦文字框。改为原生颜色输入，沿用圆点样式与四语标签。拖动时仅同步页面的选择器和文字框，确认时复用文字框的规范化与提交逻辑。未改服务、签名、项目格式、Blender、翻译表或检查脚本。
- `npm run build` 验收构建一次，退出 0，转换 715 个模块，输出 15 个文件。Vite 保留 `yarnLibrary.js` 同时静态、动态导入的提示。
- §3 的 GNU grep 命中 16 个文件。`scripts/fixtures/spandex-length-semantics-results.json` 是静态历史记录。其余 15 个脚本逐一执行对应的 `npm run validate:*`，各一次，全部退出 0。清单见本机 `grep-files.txt`、`checks.json` 与 `checks-01/results.json`。按任务书未跑全量 validate。

#### Chrome 158 开发服务器验收

各次打开 FT-3-4a 原始 `G.knitscape` 后，等纱线表结束计算、16 槽收敛、原图加载、签名及所测字段就绪、DOM 静止再读数。仅在验收服务器进程内隔离 Blender 搜索路径，避免版本探测启动 Blender，因此截图中显示未找到 Blender。无出图请求，未运行 Blender。浏览器控制台记录 Lit 开发模式提示及 `favicon.ico` 404，无页面脚本异常。

| 操作 | 观察结果 |
| --- | --- |
| 从文字框按 Shift+Tab | 焦点移到 `input[type=color]`，有焦点环。标签为“面料颜色”，22 × 22 px，圆形细边框，手形光标。 |
| 依次设两种颜色并仅派发 `input` | 文字与圆点同步到 `#38ae68`、`#a45cd1`。结果一直有效，签名状态无变化，期间 Web Crypto 摘要调用为 0。 |
| 派发 `change`，再改回原色并确认 | 签名输入含 `#a45cd1`，结果过期。改回 `#3d5a88` 后恢复有效。 |
| 文字框输入 `rgb(200, 30, 30)` 并回车，再输入无效值 | 圆点变成 `#c81e1e`。无效时保留该颜色，出图按钮禁用。 |
| 关闭面料颜色 | 选择器与文字框都消失。 |
| 在可见 Chrome 窗口用鼠标点击圆点 | 一次可信左键点击，原生调色板打开，RGB 为 61、90、136，与 G 一致。 |

两张截图分别为[圆点](archive/ft3-4-appearance-2026-12-13/FT-3-4b/01-color-dot.png)（304 × 396）和[弹出调色板](archive/ft3-4-appearance-2026-12-13/FT-3-4b/02-color-picker.png)（480 × 678）。两图均已在 800 px 宽度内。

#### 分次记录

1. `chrome-01` 一次。上述脚本检查全部通过，等候实际点击期间窗口已关闭，读取点击记录时进程退出 1。本次未对弹窗作判定。
2. 仅续做实际点击。`manual-01` 启动器从错误的对象读取浏览器版本，打开项目前退出 1。修正启动器读取版本的对象后，`manual-02` 打开 G 一次，通过桌面操作工具点击一次，事件记录为 `isTrusted=true`、`button=0`、`detail=1`。确认弹窗及截图后退出 0。未改变页面或验收方法。
3. 弹窗打开后，两次读取窗口辅助功能状态均未成功。改用 FFmpeg 采集同一打开窗口的局部画面。首次写文件发生 I/O 错误，随后通过 PNG 管道保存成功，未重复点击。各次记录和原图均保留。

本机归档位于 `C:/Users/liuchen/Documents/KnitScape/archives/ft3-4-appearance-2026-12-13/FT-3-4b/`。按 §5 在推送 main 后另行构建并逐文件核对发布内容，发布结果记入该目录的 `publication.json`，随后停下等架构师审查。

### 6.2 架构师审查（2026-12-14）：通过，结案

- 依据 `main @ f3fca5c`、`ui-preview @ 59a712b`。
- **架构师自己核对的**：
  - 改动只有 `fabricTextureWorkbench.js`（+14 / −5）、`styles.css`（末尾 4 行）、三份文档和两张截图，都在 §2 范围内；本文件 §1～§5 与附件原文二逐字节相同；FT-3-4a §7.4 已追加。
  - 读码：装饰圆点换成 `input[type=color]`，沿用 `ios-library-color-dot` 的大小与圆形，另加去边框、手形光标与色块圆角；`input` 事件只改 `pickerColor` 与文字框显示，不改 `appearance.fabricColor`，所以签名输入不变、不重算；`change` 事件走文字框同一个 `editColor`；文字框改出有效颜色时同步 `pickerColor`，无效时圆点保持上一次有效值。`styleMap` 导入随之删除。
  - 看了两张截图：圆点位置与大小同原来，Chrome 原生调色板弹出，读数 61 / 90 / 136 与 `#3d5a88` 一致。
- **以执行方为准**：浏览器各项验收、15 项相关检查、两次构建与发布核对。
- **记录**（未验收，不阻塞）：在调色板里拖动后按 Esc 取消时，文字框会不会停在拖动中的颜色而面料颜色没变，没有专门测过；以后遇到再看。
