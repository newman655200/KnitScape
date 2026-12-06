# FT-3-1c 停止回报：等价比较的耗时字段

2026-12-06，依据 main `e2d9db7ce33281a87008ba6c7ebb485cf208172c` 与 [任务书 §10.3](../../FT3_1C_BAKE_SERVICE_TASK.md)。当前为停止回报，未交付功能提交，未更新 ui-preview。

## 实际结果

本机第 1 步 CLI、第 2 步 service 均一次完成、退出 0，实际设备均为 Blender 5.0.0 / NVIDIA GeForce RTX 3060 Laptop GPU / OPTIX。服务取回 16 项资产，`deviceFallback=false`；几何、烘焙、正面预览、反面预览、打包分别耗时 140.278、48.828、49.361、53.667、0.105 秒。两面预览过曝占比均为 0，均 `memoryWithinLimit=true`。

第 3 步 compare 一次执行，退出 1：

- `structure.json` 按指定来源记录排除后无差异，value/unit 保持相同。
- 18 张 PNG 的像素比较全部在规定口径内；两面 yarnId、classId、opacity、ao 零差异。
- 其他 RGB/灰度 8 位通道的最大绝对差均不超过 1；最大不同像素占比为正面 normal / normalDirectX 的 32 / 509052 = **0.0062861947%**，低于 0.1%。
- height 最大绝对差为 1；正面 3822 / 509052 = **0.7508073831%**，反面 2299 / 509052 = **0.4516238027%**，均低于 2%。
- 元数据严格排除后的差异仅为下表两项。

| 元数据路径 | CLI（秒） | service（秒） |
|---|---:|---:|
| `faces.technicalFace.renderGroup.seconds` | 8.195426600000246 | 7.379553800000394 |
| `faces.technicalBack.renderGroup.seconds` | 7.907840600000782 | 7.771874699999898 |

本轮按 FT3_0 §8.4 列举的 `timing`、以大写 `Seconds` 结尾的键等规则实施排除，并按本任务去掉整个 source。上表是小写 `seconds`，没有自行纳入排除，因而按“其余完全相同”判为不通过。它们由既有 baker 写入，为实际渲染耗时；没有像素或结构数据超限。完整逐通道统计与实际放宽/删除的路径、两边值在 [summary.json](summary.json) 的 `steps.compare`。

## 停止范围与待裁定

按 §10.3 停止，未扩大排除项、未重跑 CLI/service/compare，未启动本机 cancel、loose、not-found、calibrate。替身取消等开发检查不能冒充本机 §8 验收；预览渲染成功也不能冒充每支纱线的颜色校准通过。

请架构师裁定：是否明确将以上两个 `faces.<face>.renderGroup.seconds` 纳入时间/耗时类排除项；如允许继续，请同时明确从既有保存输出继续比较及后续步骤的执行口径。未经裁定不继续。

## 已完成检查与证据保留

- 实现草稿的新增服务检查 19/19、全量 `npm run validate` 54/54、`npm run build` 退出 0；构建 18 个文件与独立起点工作树逐字节相同。完整验证单次运行约 65 分 55 秒，无既有检查期望值修改。
- 所有实现源文件已逐字节复制并逐文件 SHA-256 核验，草稿位于 `C:/Users/liuchen/Documents/KnitScape/archives/ft3-blender-page-2026-12-05/FT-3-1c/implementation-draft/`，含 `manifest.json` 与已跟踪改动 patch；本次仅提交文档回报。
- 完整原始数据在同一 FT-3-1c 外部归档下：`verification/cli/`、`verification/service/`、`verification/compare/`、`verification/kept-jobs/ac15af5587af9c89d1070ae8e6961520/`。包含结构、PNG/EXR、两面预览、元数据、stdout/stderr、命令与起止/退出码。运行记录不挑选、不覆盖。
- 完成任务的临时目录已通过 DELETE 释放，保留归档已确认；5180 验证服务器已停止，未留下 Blender 渲染进程。此 DELETE 是完成后清理，不是未执行的 §8 cancel 试验。
- 两份转交附件已移出仓库，不提交；`PBR/` 未动、未提交。没有页面改动或 ui-preview 更新。
- 本文及 summary 为停止文档；上述 54/54 与 build 结果对应归档实现草稿，不宣称停止文档提交交付了本机服务。
- 自动审批拒绝了归档后的源码恢复/清理组合命令（`blocked by policy`，未执行）。工作区功能草稿保留为未提交状态；本次仅显式暂存并提交四份停止文档，工作区不能称为干净 baseline。详见外部 `draft-cleanup-review.json`。
