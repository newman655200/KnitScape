# W1-1 第二次停止记录：500 × 500 的 Worker / 主线程内存峰值

日期：2026-11-30（Asia/Shanghai）。状态：**已按裁定继续实现并运行验收；53/53 检查和 build 通过，但 500 × 500 浏览器验收失败，W1-1 未交付。** 本次提交仅记录裁定、证据和范围边界；不发布功能、不更新 ui-preview。

## 接手与裁定

- 接手 `main @ df0a9402a32f0175510c4b80f843aedf0706852e`，已跟踪文件无改动。
- 裁定附件 21 行，SHA-256 `922ad16446eb11459094312644bcd1387fcf7b13556cf50a9afeb5bc9c7dd029`，与用户给定值一致；没有哈希差异。
- 原件已归档到 `C:/Users/liuchen/Documents/KnitScape/archives/w1-yarn-simulation-worker-2026-11-30/W1-1/W1-1_停止裁定_给Codex.md`；头部执行说明后的裁定原文逐字节追加到任务书 §8。原任务书 125 行前缀及第一次停止记录保持不变。
- 本轮从 `implementation-draft` 恢复并修复实现，按裁定保留旧织物位图；每路纱线表仍显示待更新和 `—`，不保留旧数值。

## 已实现并验过的草稿

草稿包含纯数据函数拆分、模块 Worker、工厂注入、任务序号与即时取消、空闲 Worker 复用、创建/首次加载失败的同步回落、runner 异步发布与 stop 清理、pending 保留位图、面料纹理脚注和默认平铺 8，以及新检查入口和架构文档。

本轮发现并修复的自身实现问题：Vite 需要字面的 `new Worker(new URL(...), { type: "module" })`；取消与 Promise 后续发布之间还需 runner revision 检查；快照包装或 publish 抛错时必须仍可拒绝当前 Promise。相关竞态和 pending 位图检查补在新 validator 中，既有 52 项断言未改。

本轮执行结果（针对归档草稿，不是本次文档提交的功能状态）：

| 检查 | 结果 |
|---|---|
| §4(a) | SOP 48 × 60、96 × 120：Worker 数据经 structuredClone / createSimulationSnapshot 后，完整快照和 copySolverResults 与同步路径逐项相同 |
| §4(b) | 达不到目标输入：完整快照和求解结果逐项相同 |
| §4(c) | 抛错输入：error.name / message 与同步路径相同 |
| §4(d) | 假 Worker 取消、旧序号、空闲复用、真实 stopSimulation、错误与同步回落、外观隔离、Promise 发布竞争通过；Host pending 不清画布、模式/代际/配置错误清理通过 |
| §4(e) | SSR 包含脚注原文，tileCount 默认 8 |
| 全量 validate | **53/53，退出 0**，包括 golden-eval **7/7** |
| build | **退出 0**；独立 Worker `dist/assets/yarnSimulationWorker-0fe4bb3a.js`，**44,909 bytes（44.91 kB）** |
| 范围 | 锁定的算法/Domain 路径无改动；compute 文件仅 §3.1 拆分，state 仅 4 → 8，package 仅新增入口 |

未运行 `golden:fabric-form-solve`。日志为归档中的 `validate-final.log`、`validate-final.exit.txt`、`build-final.log`、`build-final.exit.txt`。

## 浏览器结果与耗时

Windows，Intel Core i5-12500H，16 GB 物理内存，Chrome 158.0.8127.88。使用 `public/current-SOP.knitscape`。测量脚本、Vite 观察钩子和结果均在仓库外，没有加入产品代码。

下表取同一次 headless Chrome 测量，viewport 1600 × 1000、DPR 1，无 CPU 节流；单位均为 ms。完整数据在 `browser-performance-final.log`。

| 操作 | 主线程准备（含 post） | Worker 计算 | 反序列化 + 包快照 | 绘制 | 等待期间最长间隔 |
|---|---:|---:|---:|---:|---:|
| 200 × 200 改范围 | 3.0 | 5792.2 | 424.1 + 303.4 = 727.5 | 1054.4 | 14.9 |
| 200 × 200 改纱长 23 → 23.5 | 1.0 | 6219.1 | 433.5 + 335.7 = 769.2 | 951.5 | 11.6 |
| 500 × 500 改范围 | 14.8 | 36440.0 | 3033.5 + 4047.0 = 7080.5 | 7220.9 | 93.7 |
| 500 × 500 再改一个纱长 | 未完成有效测量 | **进程退出，无完成值** | 未到达 | 未到达 | 不报告截断样本为最终值 |

反序列化计时为首次 JS `event.data` 读取可观测部分；不包含浏览器可能在回调前完成的内部工作。10 ms 心跳从 post 后采到 message 回调开始，排除其后的反序列化、包快照和绘制。publish/copySolverResults 在以上三行另耗时 12.6 / 13.7 / 87.5 ms。绘制仍在主线程，500 范围即使成功也保留明显主线程卡顿。

真实 Chrome 页面另外完成 200 × 200 范围和单个纱长修改，16 槽收敛；待更新文字、opacity 0.35 和表格求解值 `—` 可见。500 × 500 计算期间打开菜单成功，侧栏 scrollTop 从 0 变为 390.4，截图可见保留的旧织物；连续修改针数/行数时，旧 Worker 任务确实 terminate，未发布旧任务。观察记录在 `visible-browser-results.json`。早期仅填入数字但未提交 change 的页面状态不计入验收：当时输入框显示 500，实际任务仍为 48 × 60；后续均用实际键入并失焦提交，并核对消息宽高。

**浏览器验收整体不通过。** 真实页面的 500 范围计算也发生进程退出；500 连续纱长修改没有成功完成。200 旧图的逐像素对照、PBR pending 和 pending 导出专项浏览器检查未完成，不能用 Node 检查代替这些浏览器结果。

## 崩溃证据与停止边界

独立 headless 测试可完成第一次 500 × 500，随后同一个空闲 Worker 接收第二次纱长任务，日志只有 `worker start`，没有 `worker complete`。尝试默认堆设置、独立 Chrome 进程以及真实 Chrome 页面，仍复现进程退出；没有把测试超时当成计算完成。

真实 Chrome 的 Crashpad 转储在 **2026-11-30 22:04:37 +08:00** 记录：

- exception `0xe0000008`（Chromium 的 OOM 异常码）；`ptype=renderer`。
- `v8-oom-location=Scavenger: semi-space copy`，`v8-oom-is-main-isolate=true`，`v8-oom-isolate-count=2`。
- `v8-oom-main-cage-size=4096.00MB`，free size 与 largest free region 均 **0B**；last alloc status 为 **ran out of reservation**。
- 当前主 isolate allocator size 为 1328.90 MB，GC 后存活约 1241.5 MB。失败约束是 V8 地址区容量，不能等同于机器物理内存已用完。
- 独立 Chrome 的第二次 500 任务亦有 OOM 转储，时间 21:53:33 +08:00，location 为 `CALL_AND_RETRY_LAST`。

提取结果分别为 `visible-browser-oom.json` 和 `standalone-browser-oom.json`；提取脚本 `read-oom-dump.cjs` 仅输出相关 OOM 字段。异常码含义可核对 [Chromium OOM 实现](https://chromium.googlesource.com/chromium/src/base/+/7e087cc63f97e7d3b8561d7f71cf9e6cef722584%5E%21/)。转储结构依据 [Crashpad minidump 定义](https://raw.githubusercontent.com/chromium/crashpad/main/minidump/minidump_extensions.h)。

源码核对没有发现无限增长的历史任务列表或原始 message.data 长期引用。下一任务发送前会覆盖 Worker 的旧消息处理器。当前大对象峰值包括 Worker 几何/求解及缓存、主线程旧快照、传回数据的反序列化对象、createSimulationSnapshot 再复制，以及绘制投影。

可以在白名单内清理的 Host 投影缓存通常仍引用旧快照；主要对象同时由 coordinator.machine / machinePreview 持有。清投影不能作为已验证的完整修复。直接清掉旧快照还会影响 pending 读取和既有同步断言要求的“防抖期间改回旧输入复用同一快照”。PBR renderer 的 suspend 仍保留几何与 UV 缓存，修改它又不在文件白名单内。

**停止依据为 §4 的文件范围边界，以及 §3.1 / §3.3 的数据与生命周期约束。** 进一步降低确定的复制峰值需要架构师裁定传输/快照所有权：例如允许调整 `simulationSnapshot.js` 的复制边界，或调整 Worker 空闲缓存/结果驻留策略。前者不在白名单，后者改变明确要求的缓存复用；算法代码和数据结构也不能自行更改。没有触发哈希不一致，没有 clone 失败或等价性差异，也没有因检查失败而放宽既有断言。尚不能断言某一种内存方案足够，需裁定后再实现并实测。

## 交接

完整草稿按原相对路径保存在 `implementation-draft-after-ruling/`，其中 `MANIFEST.json` 记录基线和每个文件 SHA-256；另有 `implementation-draft-after-ruling.patch`。保留第一次草稿。草稿含 53 项检查和 build 通过的代码，但 **不可视为可发布完成品**。

本次仅提交本记录、任务书 §8 的原文裁定/执行记录、NEXT_TASK 一行；恢复本轮功能改动及未交付的架构说明。既有两份未跟踪 T6a 材料不修改、不提交。ui-preview 保持原版本，不运行 deploy、不写 CNAME、不发布 gh-pages，不自动开始后续任务。

请架构师先裁定 500 × 500 的传输/快照内存边界及允许修改的文件；之后可从归档草稿继续，无需重新实现已通过部分。
