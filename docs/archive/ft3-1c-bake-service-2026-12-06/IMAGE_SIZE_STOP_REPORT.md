# FT-3-1c 停止回报：审查 PNG 体积超限

2026-12-06（Asia/Shanghai），按 main @ c59b0ed 与任务书 §12.6 继续。本轮没有到达 §11 的 feat 交付点；原 [耗时字段停止回报](STOP_REPORT.md) 保留。本轮按 §10.6 记录归档问题并停下等待架构师裁定。

## 已完成验收

- HEAD、26 行裁定附件 SHA-256 6cb3d2e1edc81c4e8b37938a95f8aad0ede97d6175022b747eb1648492fddb96、14 份草稿哈希均符合。裁定原文逐字节追加为任务书 §12.6；附件移至外部归档。
- CLI 与 service 不重跑。compare 按新口径仅重做一次并通过，结构与 18 张 PNG 满足原判据；原失败记录保留为 summary.steps.compareOriginal，标明“按旧口径，已由 §12.6 裁定修正”。
- 新排除恰好两项（单位秒）：faces.technicalFace.renderGroup.seconds，CLI 8.195426600000246 / service 7.379553800000394；faces.technicalBack.renderGroup.seconds，CLI 7.907840600000782 / service 7.771874699999898。所有其他比较规则和阈值不变。
- cancel 两次均通过：geometry 开始 15 秒后、bake 出现 BL0_SCENE_COMPLETE 后分别取消；各记录进程树以及全机 Blender 均无残留，任务目录删除，状态 cancelled。
- loose 一次成功：stopCondition=null，rhoSeg=0.9822708059650356，rhoOwn=0.9908263141179384，maxSegmentStrain=0.07105143381894209；geometry/bake/previewFace/previewBack/packaging 分别 94.761/99.904/54.589/56.146/0.157 秒，完整峰值内存见 summary.steps.loose 元数据。此步骤成败本来不是门槛。
- not-found 一次通过：available=false，51 个候选及失败原因全部保存，POST 返回 503 BLENDER_NOT_FOUND。只改变验证服务子进程环境，随后恢复并确认 Blender 5.0.0 可用。
- 单项 npm run validate:fabric-bake-service 本轮运行一次，19/19、退出 0（21:45:54.432—21:46:03.195）。全量 54/54、build 及 18 文件逐字节一致是归档草稿结果，按 §12.6 引用，并非本轮重新执行；此后仅改 verify 脚本和文档，verify 脚本不在 validate 内。

## 校准与尚未满足的归档要求

四次面级色块校准全部通过。下表为每支纱 RGB 三通道中最大绝对差，单位为 sRGB 8 位编码级；阈值 10，来自相同固定灯光/曝光下的色块中央区域测量，不是纱线物性实测。每支纱的目标、实测、各通道差及测量定义保存在 summary.steps.calibrate.calibrations。

| 结构 / 面 | yarn-1793283489150 | yarn-1793283489292 |
|---|---:|---:|
| sop / technicalFace | 0.116854095 | 0.668012303 |
| sop / technicalBack | 0.116878124 | 0.668036332 |
| user / technicalFace | 0.480175894 | 0.482338524 |
| user / technicalBack | 0.480175894 | 0.482266436 |

用户项目正面正常预览已成功渲染：过曝占比 0，孔区 6864 像素，孔区平均亮度 44.293882167832166、底板平均亮度 184.1318033799534（sRGB 加权编码级），比值 0.2405553052474719。

随后 imageEvidence() 生成 800×600 全图审查 PNG 时触发 assert.ok(bytes.length<=1000000)。原第 7 步退出 1；这是归档图大小失败，不是色差失败，也不是外部中断。用户项目反面正常预览未启动，因此不能宣称第 7 步或全部本机验收通过。

离线诊断只读取保存的正面 PNG，保持原缩小/裁切算法和 RGB 像素：当前 filter 0 编码的全图为 1,080,378 bytes、中央裁切为 1,107,005 bytes。共四次独立诊断命令检查了 PNG filter、压缩策略及逐行选择；已测全图最小 1,020,005 bytes（固定 Average filter / level 9），仍高于 1,000,000。裁切可降至 925,732 bytes，但全图尚未满足限制。上述只是已测方法的结果，不主张所有无损编码均不可能达标。没有将 1 MB 改成 1 MiB，没有降色、平滑、改尺寸、改像素或修改生产渲染脚本；也没有再次启动 Blender。诊断脚本未进入工作区或提交。

## 停止范围与待裁定

本次按 §10.6 选择保留证据、停止交付，偏离 §11 的一个 feat 提交，改为文档停止回报。请求架构师裁定审查图归档方式及后续恢复口径：是否指定另一无损编码方式或修订单张上限，以及是否复用这四份校准和已完成的正面预览，只补未运行的反面正常预览。本轮不自行放宽，不重跑已有渲染。

原 calibrate 运行完整保留（21:46:23.214—21:53:19.188，退出 1）：用户结构导出 1 次，面级校准 4 次，正常正面 1 次，正常反面 0 次；续跑 0 次，外部中断 0 次。其余本机步骤及离线诊断的原始记录全部保留，没有覆盖失败。

## 证据和工作区

完整证据根目录：C:/Users/liuchen/Documents/KnitScape/archives/ft3-blender-page-2026-12-05/FT-3-1c/。本轮数据为 verification-ruling-12-6/，第 7 步归档失败记录在 calibrate/result.json；原 CLI/service 通过目录 junction 只读复用，不是新运行。完整正常正面图在 calibrate/normal-technicalFace/，未提交超限图片。

实现草稿再次逐文件复制和哈希核验至 implementation-draft-12-6/，仍保留于工作区未提交；与原 implementation-draft 相比，仅 scripts/verify-fabric-bake-service.mjs 有变化（耗时排除与精确路径断言），没有把压缩试验写进实现。原草稿和 STOP_REPORT.md 均保留。

完成的 loose 临时任务已 DELETE 释放；验证服务环境已恢复，随后仅关闭验证用 5180 服务；结束时无 Blender 进程。只显式暂存本任务书、本停止回报、summary 和 NEXT_TASK；不提交 PBR/、转交附件、实现草稿或临时产物，不更新 ui-preview，不开始 Y2 或 FT-3-2。
