# FT-1d 段对段接触与可解释交叉跟踪验收报告

任务书日期：2026-12-02；执行与验收日期：2026-12-03。

六组几何验收与全部负对照通过；本轮全量 validate 55/55（golden-eval 7/7）、build退出0。结构贴图与原贴图validator原样通过，参考两面朝向阈值通过。按任务书交付一个feat提交后停止，等待架构师审查，不更新ui-preview。

## 接手与来源

接手main @ b0dd71c1cf868cce097ce76f5915eebed5f7569d，当时已跟踪文件无改动。原始唯一附件SHA-256=fe8a082ba4764ade417ed35141ade7398cf6b9f3085f597cca7111e859d24c9c，15121 bytes；原文A 2036 bytes、原文B 12110 bytes均逐字节核对；A追加于FT-2任务书，B保持FT-1d任务书前缀原样。

完整证据目录：C:/Users/liuchen/Documents/KnitScape/archives/ft1-structure-geometry-2026-12-01/FT-1d。本报告六组与负对照来源：C:\Users\liuchen\Documents\KnitScape\archives\ft1-structure-geometry-2026-12-01\FT-1d\validation-final；全量验证来自validate.log及final-validation-run.json，构建来自build.log。测试期间与本次收尾核对时受测代码哈希均未变化；validate.log SHA-256=cae514d9e93e1e7adc607062b0f29630fa431fc70f4f9031aaeb609fd5d9828e。

所有长度、距离、厚度和位移单位为mm，曲率为/mm，ρ/应变/比例无量纲。输出由指定输入、模板和算法派生，属于给定工况的几何构造与数值验收，不是实物测量、物性标定或力学平衡证明；置信范围限于本次数值验证。输入FACT/INFERRED/ASSUMPTION标记保留，未知纱径等物性不冒充实测。

## 检查a–k

| 检查 | 结果 | 本轮证据 |
| --- | --- | --- |
| a | PASS | 真实SOP输入24K/8T、16根纱、明确物性来源、M输入、错误码及输入不变性通过。 |
| b | PASS | 模板交叉分类、精确QP可行性/KKT、UOOU与OOOO负对照通过。 |
| c | PASS | SOP参考主档段距与本路段距≥0.90，应变≤0.08，添纱反面≥0.90；全程零翻转、终态完整枚举、零未解释事件、末步位移≤1e-4 mm。 |
| d | PASS | 参考主档两次独立运行summary与centerlines逐字节相同。 |
| e | PASS | 宽松与1×1主档通过同类门槛；三组对照档零翻转、终态完整枚举、零未解释事件、末步位移通过，其余指标报告。 |
| f | PASS | 全部模板与松弛后周期连接检查通过。 |
| g | PASS | SOP平移对称及1×1镜像检查通过。 |
| h | PASS（报告项） | 逐纱长度、模板/终态曲率、峰值厚度与局部厚度中位/p90/最大值报告完整；局部厚度分格单元检查通过。 |
| i | PASS | 穿z翻转、跨多个段边界滑动、V形双交叉新生、一对一匹配及z向交叉梯度检查通过；新增事件几何负对照2/0符合预期。 |
| j | PASS | 六组缩放Hessian最大特征值≤1；参考主档不缩放负对照=2.1028437804>2；每点步长公式与投影后位移检查通过。 |
| k | PASS | 异面、平行重叠、端点/端点、端点/内部四类距离误差≤1e-12；接触梯度相对误差=4.374877251212708e-11；旧点接触三指标逐位相同且两个段距比<0.80。 |

## 六组终态

| 工况 | ρ_seg | ρ_own | <0.9段对 | 采样点ρ | 有符号最大应变% | 翻转 | 本路交叉 | 主纱平均mm/针 | 峰厚mm | 最大曲率/mm | 末步位移mm |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| SOP 参考主档 | 0.95466544 | 0.96224144 | 0 | 0.97504598 | 6.4177387 | 0 | 8 | 2.1656181 | 1.3717675 | 22.231288 | 0.0000039916041 |
| SOP 参考对照档 | 0.96623542 | 0.98360238 | 0 | 0.99017969 | 0.87330303 | 0 | 8 | 2.171119 | 1.3254076 | 37.224592 | 0.0000030599917 |
| SOP 宽松主档 | 0.98227081 | 0.99082631 | 0 | 0.99996834 | -7.1051434 | 0 | 0 | 3.2079668 | 1.3914519 | 7.9564603 | 0.0000039337449 |
| SOP 宽松对照档 | 0.99112751 | 0.99456406 | 0 | 0.9997947 | -1.0724655 | 0 | 0 | 3.2139179 | 1.3732356 | 14.42947 | 0.000004220506 |
| 全成圈 1×1 主档 | 0.95249027 | — | 0 | 0.95442269 | -0.40211092 | 0 | 0 | 2.9608288 | 0.49081962 | 4.4567673 | 0.0000083813835 |
| 全成圈 1×1 对照档 | 0.95108461 | — | 0 | 0.95701865 | 0.3763781 | 0 | 0 | 2.9620825 | 0.4866272 | 7.866502 | 0.0000020382492 |

采样点ρ、对照档的间距/应变/添纱、两种签名均不作为新增通过门槛；主档采用段距、应变和添纱门槛，全部六组采用零翻转、完整终态枚举、零未解释事件及末步位移门槛。

## 模板与松弛后的五类段对

分类按实现的互斥定义统计：platingSelf汇总全部添纱×添纱；mainSelf为同一根主纱且q=0；mainOtherMain为不同主纱或q≠0的主纱行；mainOwnPlating为同feed且q=0的主纱×添纱（p可取任一周期像）；其余混合主/添纱对为mainOtherPlating。分类标签中的“自身”不表示只统计同一条添纱，不能把platingSelf误读为单根纱自接触。旧点接触负对照的160个低于0.9段对按下表列顺序为28/12/60/36/24。

五类列顺序：添纱自身 / 主纱自身 / 主纱与本路添纱 / 主纱与他路添纱 / 主纱与他路主纱。

| 工况 | 阶段 | ρ_seg | ρ_own | <0.9总数 | 五类计数 |
| --- | --- | --- | --- | --- | --- |
| SOP 参考主档 | template | 0.0045658313 | 0.20466098 | 10920 | 376 / 0 / 4908 / 2852 / 2784 |
| SOP 参考主档 | relaxed | 0.95466544 | 0.96224144 | 0 | 0 / 0 / 0 / 0 / 0 |
| SOP 参考对照档 | template | 0.0045658313 | 0.20466098 | 10920 | 376 / 0 / 4908 / 2852 / 2784 |
| SOP 参考对照档 | relaxed | 0.96623542 | 0.98360238 | 0 | 0 / 0 / 0 / 0 / 0 |
| SOP 宽松主档 | template | 0.0072245395 | 0.41478753 | 5284 | 140 / 0 / 2316 / 1532 / 1296 |
| SOP 宽松主档 | relaxed | 0.98227081 | 0.99082631 | 0 | 0 / 0 / 0 / 0 / 0 |
| SOP 宽松对照档 | template | 0.0072245395 | 0.41478753 | 5284 | 140 / 0 / 2316 / 1532 / 1296 |
| SOP 宽松对照档 | relaxed | 0.99112751 | 0.99456406 | 0 | 0 / 0 / 0 / 0 / 0 |
| 全成圈 1×1 主档 | template | 0.36809758 | — | 78 | 0 / 0 / 0 / 0 / 78 |
| 全成圈 1×1 主档 | relaxed | 0.95249027 | — | 0 | 0 / 0 / 0 / 0 / 0 |
| 全成圈 1×1 对照档 | template | 0.36809758 | — | 78 | 0 / 0 / 0 / 0 / 78 |
| 全成圈 1×1 对照档 | relaxed | 0.95108461 | — | 0 | 0 / 0 / 0 / 0 / 0 |

## 交叉事件与签名

| 工况 | 新生：总/配对事件/本路单个/未解释 | 消失：总/配对事件/本路单个/未解释 | 本路：初始/终态/新生/消失 | 身份存续 | 循环UOOU | 身份序列分布 | 区间序列分布 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| SOP 参考主档 | 304/296/8/0 | 248/248/0/0 | 0/8/8/0 | 128/128 | 32/32 | {"OOUU":4,"UOOU":28} | {"OO":4,"UOOU":28} |
| SOP 参考对照档 | 468/456/12/0 | 404/400/4/0 | 0/8/12/4 | 124/128 | 28/32 | {"OOU":4,"UOOU":28} | {"UOO":4,"UOOU":28} |
| SOP 宽松主档 | 312/312/0/0 | 352/352/0/0 | 0/0/0/0 | 128/128 | 32/32 | {"UOOU":32} | {"UOOU":32} |
| SOP 宽松对照档 | 312/312/0/0 | 296/296/0/0 | 0/0/0/0 | 128/128 | 32/32 | {"UOOU":32} | {"UOOU":32} |
| 全成圈 1×1 主档 | 0/0/0/0 | 0/0/0/0 | 0/0/0/0 | 4/4 | 1/1 | {"UOOU":1} | {"UOOU":1} |
| 全成圈 1×1 对照档 | 0/0/0/0 | 0/0/0/0 | 0/0/0/0 | 4/4 | 1/1 | {"UOOU":1} | {"UOOU":1} |

配对事件数为两倍配对数；第0步模板新生保留在事件账本中，不计入变形新生总数。消失身份的解释情况逐组列于下方。

## 逐组详细结果

### SOP 参考主档（reference-kb-0.002）

接触模型 segment-segment；8000 步；1 次尝试；checks.pass=true；stopCondition=null；添纱反面比例=0.99479167。

最大绝对应变=0.064177387，所在段有符号应变=0.064177387；位置与长度：{"yarnId":"feed-2:main:yarn-1793283489150","feed":2,"role":"main","segmentIndex":158,"nextPointIndex":159,"templateLengthMm":0.017682488658095307,"restLengthMm":0.01945073752390484,"lengthMm":0.020699035042025398,"signedStrain":0.0641773874428365}。

末步位移=0.0000039916041 mm，位置：{"yarnId":"feed-0:main:yarn-1793283489150","pointIndex":152,"axis":"x"}。完整枚举：{"pass":true,"exhaustiveCount":664,"trackedCount":664,"matched":664,"minGapRatio":1.0621729302739704,"failures":[]}。

身份：模板128个引用、128个唯一编号；存续128；消失0；全部消失已解释=true；未解释缺失编号=[]。

事件配对数：新生148对、消失124对；第0步记录608个新生。

模板厚度：{"peakMm":1.3015119279255816,"local":{"medianMm":0.5398444090625579,"p90Mm":1.0916199177182162,"maxMm":1.2805730612352137,"grid":{"columns":8,"rows":8},"occupiedCellCount":64,"emptyCellCount":0,"definition":"All yarn samples folded into x mod W, y mod H; per occupied cell z range plus global maximum yarn diameter; linear quantiles; empty cells omitted."}}；松弛厚度：{"peakMm":1.3717674505789548,"local":{"medianMm":0.7843124574487375,"p90Mm":1.3086581979072798,"maxMm":1.3717674505789548,"grid":{"columns":8,"rows":8},"occupiedCellCount":64,"emptyCellCount":0,"definition":"All yarn samples folded into x mod W, y mod H; per occupied cell z range plus global maximum yarn diameter; linear quantiles; empty cells omitted."}}。

稳定性缩放/未缩放λ_max：0.87886467 / 2.1028438。耗时与环境：{"calculationMilliseconds":539279.3543,"renderMilliseconds":8579.733700000099,"totalMilliseconds":548555.9016,"node":"v20.17.0","platform":"win32"}。

| 主纱ID | mm/针 | 整周期长度mm |
| --- | --- | --- |
| feed-0:main:yarn-1793283489150 | 2.260832359548 | 9.04332943819199 |
| feed-1:main:yarn-1793283489150 | 2.07040391244237 | 8.28161564976947 |
| feed-2:main:yarn-1793283489150 | 2.26083235954799 | 9.04332943819198 |
| feed-3:main:yarn-1793283489150 | 2.07040391244237 | 8.28161564976948 |
| feed-4:main:yarn-1793283489150 | 2.260832359548 | 9.04332943819198 |
| feed-5:main:yarn-1793283489150 | 2.07040391244237 | 8.28161564976948 |
| feed-6:main:yarn-1793283489150 | 2.260832359548 | 9.04332943819199 |
| feed-7:main:yarn-1793283489150 | 2.07040391244237 | 8.28161564976948 |

| 纱ID | 最大曲率/mm | p99曲率/mm |
| --- | --- | --- |
| feed-0:main:yarn-1793283489150 | 13.56192 | 12.40782 |
| feed-1:main:yarn-1793283489150 | 22.231288 | 20.321124 |
| feed-2:main:yarn-1793283489150 | 13.56192 | 12.40782 |
| feed-3:main:yarn-1793283489150 | 22.231288 | 20.321124 |
| feed-4:main:yarn-1793283489150 | 13.56192 | 12.40782 |
| feed-5:main:yarn-1793283489150 | 22.231288 | 20.321124 |
| feed-6:main:yarn-1793283489150 | 13.56192 | 12.40782 |
| feed-7:main:yarn-1793283489150 | 22.231288 | 20.321124 |

| 成圈项 | 穿套项 | 模板序列 | 终态身份序列 | 存续/原编号 | 消失编号 |
| --- | --- | --- | --- | --- | --- |
| 0 | 20 | UOOU | UOOU | 4/4 | — |
| 0 | 24 | UOOU | UOOU | 4/4 | — |
| 0 | 28 | UOOU | OOUU | 4/4 | — |
| 1 | 29 | UOOU | UOOU | 4/4 | — |
| 2 | 30 | UOOU | UOOU | 4/4 | — |
| 4 | 0 | UOOU | UOOU | 4/4 | — |
| 5 | 1 | UOOU | UOOU | 4/4 | — |
| 6 | 2 | UOOU | UOOU | 4/4 | — |
| 8 | 4 | UOOU | UOOU | 4/4 | — |
| 9 | 5 | UOOU | UOOU | 4/4 | — |
| 11 | 31 | UOOU | UOOU | 4/4 | — |
| 11 | 3 | UOOU | UOOU | 4/4 | — |
| 11 | 7 | UOOU | OOUU | 4/4 | — |
| 12 | 8 | UOOU | UOOU | 4/4 | — |
| 13 | 9 | UOOU | UOOU | 4/4 | — |
| 15 | 11 | UOOU | UOOU | 4/4 | — |
| 16 | 12 | UOOU | UOOU | 4/4 | — |
| 18 | 6 | UOOU | UOOU | 4/4 | — |
| 18 | 10 | UOOU | UOOU | 4/4 | — |
| 18 | 14 | UOOU | OOUU | 4/4 | — |
| 19 | 15 | UOOU | UOOU | 4/4 | — |
| 20 | 16 | UOOU | UOOU | 4/4 | — |
| 22 | 18 | UOOU | UOOU | 4/4 | — |
| 23 | 19 | UOOU | UOOU | 4/4 | — |
| 25 | 13 | UOOU | UOOU | 4/4 | — |
| 25 | 17 | UOOU | UOOU | 4/4 | — |
| 25 | 21 | UOOU | OOUU | 4/4 | — |
| 26 | 22 | UOOU | UOOU | 4/4 | — |
| 27 | 23 | UOOU | UOOU | 4/4 | — |
| 29 | 25 | UOOU | UOOU | 4/4 | — |
| 30 | 26 | UOOU | UOOU | 4/4 | — |
| 31 | 27 | UOOU | UOOU | 4/4 | — |

### SOP 参考对照档（reference-kb-0.0002）

接触模型 segment-segment；8000 步；1 次尝试；checks.pass=true；stopCondition=null；添纱反面比例=0.98958333。

最大绝对应变=0.0087330303，所在段有符号应变=0.0087330303；位置与长度：{"yarnId":"feed-6:main:yarn-1793283489150","feed":6,"role":"main","segmentIndex":155,"nextPointIndex":156,"templateLengthMm":0.016879965675124835,"restLengthMm":0.01856796224263732,"lengthMm":0.01873011681886826,"signedStrain":0.008733030265355997}。

末步位移=0.0000030599917 mm，位置：{"yarnId":"feed-6:main:yarn-1793283489150","pointIndex":168,"axis":"y"}。完整枚举：{"pass":true,"exhaustiveCount":672,"trackedCount":672,"matched":672,"minGapRatio":1.0652671632727362,"failures":[]}。

身份：模板128个引用、128个唯一编号；存续124；消失4；全部消失已解释=true；未解释缺失编号=[]。

事件配对数：新生228对、消失200对；第0步记录608个新生。

模板厚度：{"peakMm":1.3015119279255816,"local":{"medianMm":0.5398444090625579,"p90Mm":1.0916199177182162,"maxMm":1.2805730612352137,"grid":{"columns":8,"rows":8},"occupiedCellCount":64,"emptyCellCount":0,"definition":"All yarn samples folded into x mod W, y mod H; per occupied cell z range plus global maximum yarn diameter; linear quantiles; empty cells omitted."}}；松弛厚度：{"peakMm":1.3254075955284828,"local":{"medianMm":0.7532352470804157,"p90Mm":1.30592738763959,"maxMm":1.3254075955284828,"grid":{"columns":8,"rows":8},"occupiedCellCount":64,"emptyCellCount":0,"definition":"All yarn samples folded into x mod W, y mod H; per occupied cell z range plus global maximum yarn diameter; linear quantiles; empty cells omitted."}}。

稳定性缩放/未缩放λ_max：0.83384598 / 1.2930379。耗时与环境：{"calculationMilliseconds":548868.7452,"renderMilliseconds":3468.4028999999864,"totalMilliseconds":552467.8268,"node":"v20.17.0","platform":"win32"}。

| 主纱ID | mm/针 | 整周期长度mm |
| --- | --- | --- |
| feed-0:main:yarn-1793283489150 | 2.26554840848394 | 9.06219363393577 |
| feed-1:main:yarn-1793283489150 | 2.07668968301567 | 8.30675873206267 |
| feed-2:main:yarn-1793283489150 | 2.26554840848394 | 9.06219363393577 |
| feed-3:main:yarn-1793283489150 | 2.07668968301567 | 8.30675873206267 |
| feed-4:main:yarn-1793283489150 | 2.26554840848394 | 9.06219363393577 |
| feed-5:main:yarn-1793283489150 | 2.07668968301567 | 8.30675873206267 |
| feed-6:main:yarn-1793283489150 | 2.26554840848394 | 9.06219363393577 |
| feed-7:main:yarn-1793283489150 | 2.07668968301566 | 8.30675873206266 |

| 纱ID | 最大曲率/mm | p99曲率/mm |
| --- | --- | --- |
| feed-0:main:yarn-1793283489150 | 20.405908 | 16.862798 |
| feed-1:main:yarn-1793283489150 | 37.224592 | 34.825772 |
| feed-2:main:yarn-1793283489150 | 20.405908 | 16.862798 |
| feed-3:main:yarn-1793283489150 | 37.224592 | 34.825772 |
| feed-4:main:yarn-1793283489150 | 20.405908 | 16.862798 |
| feed-5:main:yarn-1793283489150 | 37.224592 | 34.825772 |
| feed-6:main:yarn-1793283489150 | 20.405908 | 16.862798 |
| feed-7:main:yarn-1793283489150 | 37.224592 | 34.825772 |

| 成圈项 | 穿套项 | 模板序列 | 终态身份序列 | 存续/原编号 | 消失编号 |
| --- | --- | --- | --- | --- | --- |
| 0 | 20 | UOOU | OOU | 3/4 | 37 |
| 0 | 24 | UOOU | UOOU | 4/4 | — |
| 0 | 28 | UOOU | UOOU | 4/4 | — |
| 1 | 29 | UOOU | UOOU | 4/4 | — |
| 2 | 30 | UOOU | UOOU | 4/4 | — |
| 4 | 0 | UOOU | UOOU | 4/4 | — |
| 5 | 1 | UOOU | UOOU | 4/4 | — |
| 6 | 2 | UOOU | UOOU | 4/4 | — |
| 8 | 4 | UOOU | UOOU | 4/4 | — |
| 9 | 5 | UOOU | UOOU | 4/4 | — |
| 11 | 31 | UOOU | OOU | 3/4 | 285 |
| 11 | 3 | UOOU | UOOU | 4/4 | — |
| 11 | 7 | UOOU | UOOU | 4/4 | — |
| 12 | 8 | UOOU | UOOU | 4/4 | — |
| 13 | 9 | UOOU | UOOU | 4/4 | — |
| 15 | 11 | UOOU | UOOU | 4/4 | — |
| 16 | 12 | UOOU | UOOU | 4/4 | — |
| 18 | 6 | UOOU | OOU | 3/4 | 193 |
| 18 | 10 | UOOU | UOOU | 4/4 | — |
| 18 | 14 | UOOU | UOOU | 4/4 | — |
| 19 | 15 | UOOU | UOOU | 4/4 | — |
| 20 | 16 | UOOU | UOOU | 4/4 | — |
| 22 | 18 | UOOU | UOOU | 4/4 | — |
| 23 | 19 | UOOU | UOOU | 4/4 | — |
| 25 | 13 | UOOU | OOU | 3/4 | 369 |
| 25 | 17 | UOOU | UOOU | 4/4 | — |
| 25 | 21 | UOOU | UOOU | 4/4 | — |
| 26 | 22 | UOOU | UOOU | 4/4 | — |
| 27 | 23 | UOOU | UOOU | 4/4 | — |
| 29 | 25 | UOOU | UOOU | 4/4 | — |
| 30 | 26 | UOOU | UOOU | 4/4 | — |
| 31 | 27 | UOOU | UOOU | 4/4 | — |

### SOP 宽松主档（loose-kb-0.002）

接触模型 segment-segment；8000 步；1 次尝试；checks.pass=true；stopCondition=null；添纱反面比例=1。

最大绝对应变=0.071051434，所在段有符号应变=-0.071051434；位置与长度：{"yarnId":"feed-7:plating:yarn-1793283489292","feed":7,"role":"plating","segmentIndex":191,"nextPointIndex":0,"templateLengthMm":0.06989992031992001,"restLengthMm":0.07688991235191202,"lengthMm":0.07142677383309588,"signedStrain":-0.07105143381894209}。

末步位移=0.0000039337449 mm，位置：{"yarnId":"feed-2:plating:yarn-1793283489292","pointIndex":149,"axis":"y"}。完整枚举：{"pass":true,"exhaustiveCount":632,"trackedCount":632,"matched":632,"minGapRatio":1.1822580761488493,"failures":[]}。

身份：模板128个引用、128个唯一编号；存续128；消失0；全部消失已解释=true；未解释缺失编号=[]。

事件配对数：新生156对、消失176对；第0步记录672个新生。

模板厚度：{"peakMm":1.3072697718327086,"local":{"medianMm":0.5254685383851576,"p90Mm":1.1524917036959796,"maxMm":1.3072697718327086,"grid":{"columns":8,"rows":8},"occupiedCellCount":64,"emptyCellCount":0,"definition":"All yarn samples folded into x mod W, y mod H; per occupied cell z range plus global maximum yarn diameter; linear quantiles; empty cells omitted."}}；松弛厚度：{"peakMm":1.3914518755348289,"local":{"medianMm":0.751696932070377,"p90Mm":1.262356533159269,"maxMm":1.3914518755348289,"grid":{"columns":8,"rows":8},"occupiedCellCount":64,"emptyCellCount":0,"definition":"All yarn samples folded into x mod W, y mod H; per occupied cell z range plus global maximum yarn diameter; linear quantiles; empty cells omitted."}}。

稳定性缩放/未缩放λ_max：0.63844274 / 0.63844274。耗时与环境：{"calculationMilliseconds":264135.76269999996,"renderMilliseconds":6469.189800000051,"totalMilliseconds":270805.6869,"node":"v20.17.0","platform":"win32"}。

| 主纱ID | mm/针 | 整周期长度mm |
| --- | --- | --- |
| feed-0:main:yarn-1793283489150 | 3.18972027937764 | 12.7588811175106 |
| feed-1:main:yarn-1793283489150 | 3.22621334596958 | 12.9048533838783 |
| feed-2:main:yarn-1793283489150 | 3.18972027937764 | 12.7588811175106 |
| feed-3:main:yarn-1793283489150 | 3.22621334596958 | 12.9048533838783 |
| feed-4:main:yarn-1793283489150 | 3.18972027937764 | 12.7588811175106 |
| feed-5:main:yarn-1793283489150 | 3.22621334596958 | 12.9048533838783 |
| feed-6:main:yarn-1793283489150 | 3.18972027937764 | 12.7588811175106 |
| feed-7:main:yarn-1793283489150 | 3.22621334596958 | 12.9048533838783 |

| 纱ID | 最大曲率/mm | p99曲率/mm |
| --- | --- | --- |
| feed-0:main:yarn-1793283489150 | 6.2784701 | 5.900728 |
| feed-1:main:yarn-1793283489150 | 7.9564603 | 7.4968728 |
| feed-2:main:yarn-1793283489150 | 6.2784701 | 5.900728 |
| feed-3:main:yarn-1793283489150 | 7.9564603 | 7.4968728 |
| feed-4:main:yarn-1793283489150 | 6.2784701 | 5.900728 |
| feed-5:main:yarn-1793283489150 | 7.9564603 | 7.4968728 |
| feed-6:main:yarn-1793283489150 | 6.2784701 | 5.900728 |
| feed-7:main:yarn-1793283489150 | 7.9564603 | 7.4968728 |

| 成圈项 | 穿套项 | 模板序列 | 终态身份序列 | 存续/原编号 | 消失编号 |
| --- | --- | --- | --- | --- | --- |
| 0 | 20 | UOOU | UOOU | 4/4 | — |
| 0 | 24 | UOOU | UOOU | 4/4 | — |
| 0 | 28 | UOOU | UOOU | 4/4 | — |
| 1 | 29 | UOOU | UOOU | 4/4 | — |
| 2 | 30 | UOOU | UOOU | 4/4 | — |
| 4 | 0 | UOOU | UOOU | 4/4 | — |
| 5 | 1 | UOOU | UOOU | 4/4 | — |
| 6 | 2 | UOOU | UOOU | 4/4 | — |
| 8 | 4 | UOOU | UOOU | 4/4 | — |
| 9 | 5 | UOOU | UOOU | 4/4 | — |
| 11 | 31 | UOOU | UOOU | 4/4 | — |
| 11 | 3 | UOOU | UOOU | 4/4 | — |
| 11 | 7 | UOOU | UOOU | 4/4 | — |
| 12 | 8 | UOOU | UOOU | 4/4 | — |
| 13 | 9 | UOOU | UOOU | 4/4 | — |
| 15 | 11 | UOOU | UOOU | 4/4 | — |
| 16 | 12 | UOOU | UOOU | 4/4 | — |
| 18 | 6 | UOOU | UOOU | 4/4 | — |
| 18 | 10 | UOOU | UOOU | 4/4 | — |
| 18 | 14 | UOOU | UOOU | 4/4 | — |
| 19 | 15 | UOOU | UOOU | 4/4 | — |
| 20 | 16 | UOOU | UOOU | 4/4 | — |
| 22 | 18 | UOOU | UOOU | 4/4 | — |
| 23 | 19 | UOOU | UOOU | 4/4 | — |
| 25 | 13 | UOOU | UOOU | 4/4 | — |
| 25 | 17 | UOOU | UOOU | 4/4 | — |
| 25 | 21 | UOOU | UOOU | 4/4 | — |
| 26 | 22 | UOOU | UOOU | 4/4 | — |
| 27 | 23 | UOOU | UOOU | 4/4 | — |
| 29 | 25 | UOOU | UOOU | 4/4 | — |
| 30 | 26 | UOOU | UOOU | 4/4 | — |
| 31 | 27 | UOOU | UOOU | 4/4 | — |

### SOP 宽松对照档（loose-kb-0.0002）

接触模型 segment-segment；8000 步；1 次尝试；checks.pass=true；stopCondition=null；添纱反面比例=1。

最大绝对应变=0.010724655，所在段有符号应变=-0.010724655；位置与长度：{"yarnId":"feed-7:plating:yarn-1793283489292","feed":7,"role":"plating","segmentIndex":191,"nextPointIndex":0,"templateLengthMm":0.06989992031992001,"restLengthMm":0.07688991235191202,"lengthMm":0.07606529458394581,"signedStrain":-0.010724654805068177}。

末步位移=0.000004220506 mm，位置：{"yarnId":"feed-0:plating:yarn-1793283489292","pointIndex":179,"axis":"x"}。完整枚举：{"pass":true,"exhaustiveCount":688,"trackedCount":688,"matched":688,"minGapRatio":1.1289422289782052,"failures":[]}。

身份：模板128个引用、128个唯一编号；存续128；消失0；全部消失已解释=true；未解释缺失编号=[]。

事件配对数：新生156对、消失148对；第0步记录672个新生。

模板厚度：{"peakMm":1.3072697718327086,"local":{"medianMm":0.5254685383851576,"p90Mm":1.1524917036959796,"maxMm":1.3072697718327086,"grid":{"columns":8,"rows":8},"occupiedCellCount":64,"emptyCellCount":0,"definition":"All yarn samples folded into x mod W, y mod H; per occupied cell z range plus global maximum yarn diameter; linear quantiles; empty cells omitted."}}；松弛厚度：{"peakMm":1.3732356313722571,"local":{"medianMm":0.7685072763098435,"p90Mm":1.3097818708678035,"maxMm":1.3732356313722571,"grid":{"columns":8,"rows":8},"occupiedCellCount":64,"emptyCellCount":0,"definition":"All yarn samples folded into x mod W, y mod H; per occupied cell z range plus global maximum yarn diameter; linear quantiles; empty cells omitted."}}。

稳定性缩放/未缩放λ_max：0.50474641 / 0.50474641。耗时与环境：{"calculationMilliseconds":272407.4342,"renderMilliseconds":6809.946400000015,"totalMilliseconds":279409.0417999999,"node":"v20.17.0","platform":"win32"}。

| 主纱ID | mm/针 | 整周期长度mm |
| --- | --- | --- |
| feed-0:main:yarn-1793283489150 | 3.19630366973043 | 12.7852146789217 |
| feed-1:main:yarn-1793283489150 | 3.23153214202858 | 12.9261285681143 |
| feed-2:main:yarn-1793283489150 | 3.19630366973043 | 12.7852146789217 |
| feed-3:main:yarn-1793283489150 | 3.23153214202858 | 12.9261285681143 |
| feed-4:main:yarn-1793283489150 | 3.19630366973043 | 12.7852146789217 |
| feed-5:main:yarn-1793283489150 | 3.23153214202858 | 12.9261285681143 |
| feed-6:main:yarn-1793283489150 | 3.19630366973042 | 12.7852146789217 |
| feed-7:main:yarn-1793283489150 | 3.23153214202858 | 12.9261285681143 |

| 纱ID | 最大曲率/mm | p99曲率/mm |
| --- | --- | --- |
| feed-0:main:yarn-1793283489150 | 10.879498 | 9.4892588 |
| feed-1:main:yarn-1793283489150 | 14.42947 | 14.065131 |
| feed-2:main:yarn-1793283489150 | 10.879498 | 9.4892588 |
| feed-3:main:yarn-1793283489150 | 14.42947 | 14.065131 |
| feed-4:main:yarn-1793283489150 | 10.879498 | 9.4892588 |
| feed-5:main:yarn-1793283489150 | 14.42947 | 14.065131 |
| feed-6:main:yarn-1793283489150 | 10.879498 | 9.4892588 |
| feed-7:main:yarn-1793283489150 | 14.42947 | 14.065131 |

| 成圈项 | 穿套项 | 模板序列 | 终态身份序列 | 存续/原编号 | 消失编号 |
| --- | --- | --- | --- | --- | --- |
| 0 | 20 | UOOU | UOOU | 4/4 | — |
| 0 | 24 | UOOU | UOOU | 4/4 | — |
| 0 | 28 | UOOU | UOOU | 4/4 | — |
| 1 | 29 | UOOU | UOOU | 4/4 | — |
| 2 | 30 | UOOU | UOOU | 4/4 | — |
| 4 | 0 | UOOU | UOOU | 4/4 | — |
| 5 | 1 | UOOU | UOOU | 4/4 | — |
| 6 | 2 | UOOU | UOOU | 4/4 | — |
| 8 | 4 | UOOU | UOOU | 4/4 | — |
| 9 | 5 | UOOU | UOOU | 4/4 | — |
| 11 | 31 | UOOU | UOOU | 4/4 | — |
| 11 | 3 | UOOU | UOOU | 4/4 | — |
| 11 | 7 | UOOU | UOOU | 4/4 | — |
| 12 | 8 | UOOU | UOOU | 4/4 | — |
| 13 | 9 | UOOU | UOOU | 4/4 | — |
| 15 | 11 | UOOU | UOOU | 4/4 | — |
| 16 | 12 | UOOU | UOOU | 4/4 | — |
| 18 | 6 | UOOU | UOOU | 4/4 | — |
| 18 | 10 | UOOU | UOOU | 4/4 | — |
| 18 | 14 | UOOU | UOOU | 4/4 | — |
| 19 | 15 | UOOU | UOOU | 4/4 | — |
| 20 | 16 | UOOU | UOOU | 4/4 | — |
| 22 | 18 | UOOU | UOOU | 4/4 | — |
| 23 | 19 | UOOU | UOOU | 4/4 | — |
| 25 | 13 | UOOU | UOOU | 4/4 | — |
| 25 | 17 | UOOU | UOOU | 4/4 | — |
| 25 | 21 | UOOU | UOOU | 4/4 | — |
| 26 | 22 | UOOU | UOOU | 4/4 | — |
| 27 | 23 | UOOU | UOOU | 4/4 | — |
| 29 | 25 | UOOU | UOOU | 4/4 | — |
| 30 | 26 | UOOU | UOOU | 4/4 | — |
| 31 | 27 | UOOU | UOOU | 4/4 | — |

### 全成圈 1×1 主档（all-k-kb-0.002）

接触模型 segment-segment；8000 步；1 次尝试；checks.pass=true；stopCondition=null；添纱反面比例=1。

最大绝对应变=0.0040211092，所在段有符号应变=-0.0040211092；位置与长度：{"yarnId":"feed-0:main:all-k-main","feed":0,"role":"main","segmentIndex":8,"nextPointIndex":9,"templateLengthMm":0.06072943581700919,"restLengthMm":0.06680237939871012,"lengthMm":0.06653375973343921,"signedStrain":-0.004021109243244894}。

末步位移=0.0000083813835 mm，位置：{"yarnId":"feed-0:main:all-k-main","pointIndex":17,"axis":"x"}。完整枚举：{"pass":true,"exhaustiveCount":4,"trackedCount":4,"matched":4,"minGapRatio":1.248241485675273,"failures":[]}。

身份：模板4个引用、4个唯一编号；存续4；消失0；全部消失已解释=true；未解释缺失编号=[]。

事件配对数：新生0对、消失0对；第0步记录4个新生。

模板厚度：{"peakMm":0.47969523094187977,"local":{"medianMm":0.4777871141123697,"p90Mm":0.47931360757597286,"maxMm":0.47969523094187366,"grid":{"columns":2,"rows":1},"occupiedCellCount":2,"emptyCellCount":0,"definition":"All yarn samples folded into x mod W, y mod H; per occupied cell z range plus global maximum yarn diameter; linear quantiles; empty cells omitted."}}；松弛厚度：{"peakMm":0.49081961937943314,"local":{"medianMm":0.48896959432223897,"p90Mm":0.4904496143679943,"maxMm":0.49081961937943314,"grid":{"columns":2,"rows":1},"occupiedCellCount":2,"emptyCellCount":0,"definition":"All yarn samples folded into x mod W, y mod H; per occupied cell z range plus global maximum yarn diameter; linear quantiles; empty cells omitted."}}。

稳定性缩放/未缩放λ_max：0.37561268 / 0.37561268。耗时与环境：{"calculationMilliseconds":2365.34169999999,"renderMilliseconds":156.83250000001863,"totalMilliseconds":2667.2247000000207,"node":"v20.17.0","platform":"win32"}。

| 主纱ID | mm/针 | 整周期长度mm |
| --- | --- | --- |
| feed-0:main:all-k-main | 2.96082884316664 | 2.96082884316664 |

| 纱ID | 最大曲率/mm | p99曲率/mm |
| --- | --- | --- |
| feed-0:main:all-k-main | 4.4567673 | 4.4567673 |

| 成圈项 | 穿套项 | 模板序列 | 终态身份序列 | 存续/原编号 | 消失编号 |
| --- | --- | --- | --- | --- | --- |
| 0 | 0 | UOOU | UOOU | 4/4 | — |

### 全成圈 1×1 对照档（all-k-kb-0.0002）

接触模型 segment-segment；8000 步；1 次尝试；checks.pass=true；stopCondition=null；添纱反面比例=1。

最大绝对应变=0.003763781，所在段有符号应变=0.003763781；位置与长度：{"yarnId":"feed-0:main:all-k-main","feed":0,"role":"main","segmentIndex":17,"nextPointIndex":18,"templateLengthMm":0.06562943506687742,"restLengthMm":0.07219237857356517,"lengthMm":0.07246409487619129,"signedStrain":0.0037637809973145656}。

末步位移=0.0000020382492 mm，位置：{"yarnId":"feed-0:main:all-k-main","pointIndex":0,"axis":"y"}。完整枚举：{"pass":true,"exhaustiveCount":4,"trackedCount":4,"matched":4,"minGapRatio":1.2374239645239251,"failures":[]}。

身份：模板4个引用、4个唯一编号；存续4；消失0；全部消失已解释=true；未解释缺失编号=[]。

事件配对数：新生0对、消失0对；第0步记录4个新生。

模板厚度：{"peakMm":0.47969523094187977,"local":{"medianMm":0.4777871141123697,"p90Mm":0.47931360757597286,"maxMm":0.47969523094187366,"grid":{"columns":2,"rows":1},"occupiedCellCount":2,"emptyCellCount":0,"definition":"All yarn samples folded into x mod W, y mod H; per occupied cell z range plus global maximum yarn diameter; linear quantiles; empty cells omitted."}}；松弛厚度：{"peakMm":0.48662720259954395,"local":{"medianMm":0.4844721303471098,"p90Mm":0.48619618814905713,"maxMm":0.48662720259954395,"grid":{"columns":2,"rows":1},"occupiedCellCount":2,"emptyCellCount":0,"definition":"All yarn samples folded into x mod W, y mod H; per occupied cell z range plus global maximum yarn diameter; linear quantiles; empty cells omitted."}}。

稳定性缩放/未缩放λ_max：0.32150648 / 0.32150648。耗时与环境：{"calculationMilliseconds":2369.7439000000013,"renderMilliseconds":158.83689999999478,"totalMilliseconds":2676.983499999973,"node":"v20.17.0","platform":"win32"}。

| 主纱ID | mm/针 | 整周期长度mm |
| --- | --- | --- |
| feed-0:main:all-k-main | 2.96208248117432 | 2.96208248117432 |

| 纱ID | 最大曲率/mm | p99曲率/mm |
| --- | --- | --- |
| feed-0:main:all-k-main | 7.866502 | 7.491199 |

| 成圈项 | 穿套项 | 模板序列 | 终态身份序列 | 存续/原编号 | 消失编号 |
| --- | --- | --- | --- | --- | --- |
| 0 | 0 | UOOU | UOOU | 4/4 | — |

## 与任务书原型的差异

仅按任务书表格显示精度比较，不作为额外通过阈值。末步位移按两位有效数字，其余按表格小数位；应变按最大绝对值位置的有符号值，主纱mm/针按主纱均值。

数值在原型显示精度内一致，事件数量、身份存续/通过数及区间序列分布均一致。

事件计数、身份存续/通过数与区间序列分布按原型精确比较；身份序列的循环排列本身不作通过门槛。

## 负对照与确定性

旧点接触内部选项对 FT-1c 逐位比较：

| 指标 | FT-1c | 本次 | 逐位相同 |
| --- | --- | --- | --- |
| rhoMin | 0.9307061584368009 | 0.9307061584368009 | true |
| maxSegmentStrain | 0.06501955272072688 | 0.06501955272072688 | true |
| maxPointDisplacementMm | 0.000004630746986700185 | 0.000004630746986700185 | true |

旧点接触ρ_seg=0.517203424899994、ρ_own=0.729725142079004；均<0.80=true；<0.9段对=160；五类=28 / 12 / 60 / 36 / 24。

关闭跨边界匹配：未解释新生7、未解释消失7；模板身份存续126/128；stopCondition=UNEXPLAINED_CROSSING_EVENT。

直线/V形几何单元 tilted-V-opposite-sigma：消失事件2，配对事件0个（0对），未解释2。

直线/V形几何单元 lower-V-same-sigma：消失事件2，配对事件2个（1对），未解释0。

四端点接触梯度中心差分相对误差=4.374877251212708e-11（阈值1e-6）。四类段距解析检查误差阈值1e-12；结果见 validate.log 的(k)通过记录。参考主档统一步长负对照λ_max=2.1028438（须>2）。

参考主档独立重跑确定性：{"case":"reference-kb-0.002","summaryBytesEqual":true,"centerlineBytesEqual":true,"referenceRepeat":"determinism/reference-repeat","liveCases":["reference-kb-0.002","reference-kb-0.0002","loose-kb-0.002","loose-kb-0.0002","all-k-kb-0.002","all-k-kb-0.0002"]}。

## 结构贴图兼容性与六行面朝向统计

以下来自最终validate.log中三个item=c-statistics的原始JSON记录。比例以被覆盖像素为分母，coverage以全部像素为分母；仅SOP参考设置原有门槛：正面添纱≤0.02、圈腿≥0.60；反面添纱≥0.30、圈腿≤0.10。宽松与1×1只报告，未增加阈值。

| 工况 | 面 | 覆盖率 | 添纱 | 圈腿 | 圈头 | 沉降段 | 集圈 | 其他 | 覆盖像素 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| reference | technicalFace | 0.98733724649 | 0.0076302312348 | 0.685632483496 | 0.155159309678 | 0.136743293952 | 0.0224649128741 | 0 | 502606 |
| reference | technicalBack | 0.98733724649 | 0.394565524486 | 0.0260641536313 | 0.286478872119 | 0.399965380437 | 0.287491593813 | 0 | 502606 |
| loose | technicalFace | 0.713558617673 | 0.0000229892808646 | 0.473021312596 | 0.194293140918 | 0.192342117282 | 0.140343429204 | 0 | 1304956 |
| loose | technicalBack | 0.713558617673 | 0.361920248652 | 0.118681396154 | 0.30556432554 | 0.337904113242 | 0.237850165063 | 0 | 1304956 |
| all-k | technicalFace | 0.95761589404 | 0 | 0.530221300138 | 0.215663900415 | 0.254114799447 | 0 | 0 | 57840 |
| all-k | technicalBack | 0.95761589404 | 0 | 0.00328492392808 | 0.493049792531 | 0.503665283541 | 0 | 0 | 57840 |

参考实际：正面添纱=0.0076302312348、圈腿=0.685632483496；反面添纱=0.394565524486、圈腿=0.0260641536313，四项均通过。T1原PNG/metadata共82项哈希逐字节不变；最终结构贴图all记录={"item":"all","status":"PASS","groups":["reference","loose","all-k"],"t1HashCount":82,"items":["a","b","c","d","e","f","g","h","i","j","k"]}。

参考结构贴图确定性：{"item":"e","status":"PASS","pngCount":12,"pngByteIdentical":true,"metadataByteIdentical":true}。整数像素平移结果：{"item":"d","status":"PASS","technicalFace":{"physicalPixelShift":[354,360],"imagePixelShift":[354,-360],"translationMm":[0.8849557522123893,0.9001265803003546],"coverageExact":true,"yarnIndicesExact":true,"maximumHeightDifferenceMm":9.123257704857224e-14,"maximumMapDifferences":{"baseColor":0,"opacity":0,"normal":0,"height":0,"ambientOcclusion":0,"roughness":0}},"technicalBack":{"physicalPixelShift":[354,360],"imagePixelShift":[-354,-360],"translationMm":[0.8849557522123893,0.9001265803003546],"coverageExact":true,"yarnIndicesExact":true,"maximumHeightDifferenceMm":1.6719958750854857e-13,"maximumMapDifferences":{"baseColor":0,"opacity":0,"normal":0,"height":0,"ambientOcclusion":0,"roughness":0}}}。

原始六面统计（含像素计数、FT-2原型值及差异；该差异只报告，不能同FT-1d几何原型精度比较混用）：

- reference：{"technicalFace":{"face":"technicalFace","faceSign":1,"coverage":0.9873372464895531,"plating":0.007630231234804201,"leg":0.6856324834960188,"head":0.1551593096779585,"sinker":0.13674329395192258,"tuck":0.022464912874100188,"other":0,"counts":{"covered":502606,"plating":3835,"leg":344603,"head":77984,"sinker":68728,"tuck":11291,"other":0},"prototype":{"coverage":0.978,"plating":0.007,"leg":0.69,"head":0.15,"sinker":0.131,"tuck":0.029},"differenceFromPrototype":{"coverage":0.009337246489553142,"plating":0.0006302312348042006,"leg":-0.00436751650398115,"head":0.005159309677958496,"sinker":0.005743293951922579,"tuck":-0.006535087125899813}},"technicalBack":{"face":"technicalBack","faceSign":-1,"coverage":0.9873372464895531,"plating":0.394565524486377,"leg":0.0260641536312738,"head":0.2864788721185183,"sinker":0.3999653804371615,"tuck":0.2874915938130464,"other":0,"counts":{"covered":502606,"plating":198311,"leg":13100,"head":143986,"sinker":201025,"tuck":144495,"other":0},"prototype":{"coverage":0.978,"plating":0.398,"leg":0.033,"head":0.292,"sinker":0.398,"tuck":0.278},"differenceFromPrototype":{"coverage":0.009337246489553142,"plating":-0.0034344755136230254,"leg":-0.006935846368726201,"head":-0.00552112788148168,"sinker":0.0019653804371614902,"tuck":0.009491593813046373}}}
- loose：{"technicalFace":{"face":"technicalFace","faceSign":1,"coverage":0.7135586176727909,"plating":0.00002298928086464218,"leg":0.47302131259598024,"head":0.19429314091816122,"sinker":0.19234211728211525,"tuck":0.14034342920374326,"other":0,"counts":{"covered":1304956,"plating":30,"leg":617272,"head":253544,"sinker":250998,"tuck":183142,"other":0},"prototype":{"coverage":0.71,"plating":0,"leg":0.467,"head":0.197,"sinker":0.192,"tuck":0.144},"differenceFromPrototype":{"coverage":0.0035586176727909757,"plating":0.00002298928086464218,"leg":0.0060213125959802105,"head":-0.0027068590818387916,"sinker":0.0003421172821152507,"tuck":-0.003656570796256725}},"technicalBack":{"face":"technicalBack","faceSign":-1,"coverage":0.7135586176727909,"plating":0.36192024865206185,"leg":0.1186813961543531,"head":0.30556432554047797,"sinker":0.3379041132421323,"tuck":0.2378501650630366,"other":0,"counts":{"covered":1304956,"plating":472290,"leg":154874,"head":398748,"sinker":440950,"tuck":310384,"other":0},"prototype":{"coverage":0.71,"plating":0.359,"leg":0.128,"head":0.298,"sinker":0.337,"tuck":0.237},"differenceFromPrototype":{"coverage":0.0035586176727909757,"plating":0.002920248652061863,"leg":-0.009318603845646908,"head":0.0075643255404779786,"sinker":0.0009041132421322984,"tuck":0.0008501650630366175}}}
- all-k：{"technicalFace":{"face":"technicalFace","faceSign":1,"coverage":0.9576158940397351,"plating":0,"leg":0.5302213001383126,"head":0.21566390041493777,"sinker":0.25411479944674964,"tuck":0,"other":0,"counts":{"covered":57840,"plating":0,"leg":30668,"head":12474,"sinker":14698,"tuck":0,"other":0},"prototype":{"coverage":0.933,"plating":0,"leg":0.54,"head":0.202,"sinker":0.258,"tuck":0},"differenceFromPrototype":{"coverage":0.024615894039735076,"plating":0,"leg":-0.009778699861687445,"head":0.013663900414937757,"sinker":-0.0038852005532503675,"tuck":0}},"technicalBack":{"face":"technicalBack","faceSign":-1,"coverage":0.9576158940397351,"plating":0,"leg":0.003284923928077455,"head":0.49304979253112036,"sinker":0.5036652835408022,"tuck":0,"other":0,"counts":{"covered":57840,"plating":0,"leg":190,"head":28518,"sinker":29132,"tuck":0,"other":0},"prototype":{"coverage":0.933,"plating":0,"leg":0.012,"head":0.469,"sinker":0.519,"tuck":0},"differenceFromPrototype":{"coverage":0.024615894039735076,"plating":0,"leg":-0.008715076071922545,"head":0.024049792531120384,"sinker":-0.015334716459197817,"tuck":0}}}

## 本轮完整验证与执行修正

最终运行UTC 2026-12-03T02:21:33.5554452Z → 2026-12-03T03:34:11.2720281Z；validate耗时4353.256 s，build阶段耗时4.461 s。npm run validate退出0，55/55；golden-eval 7/7；npm run build退出0。逐组计算/渲染计时及Node环境见前述六组结果；并发运行会影响壁钟耗时，不据此宣称浏览器性能达标。

首次全量运行设置了可选结构贴图输出目录；发现该设置会额外保存本轮禁止重烘交付的review2x2图后，在结构贴图阶段开始前主动中断。该次约15分钟的运行因执行设置修正而中断，不是validator判定失败；interrupted-output-setting-*日志保留，撤销该环境变量后从头完成本次全量运行。未将中断运行算作通过，也没有生成该批贴图审查产物。最终测试执行原有贴图算法以验证兼容性，控制台提取面朝向，不保存新的贴图审查包。

几何实现和本轮数值门槛未因结果调整。六组均一次8000步完成，λ=1.1、k_x=100、k_c=4，主/对照k_b=2e-3/2e-4；未触发k_x=400或λ=1.15重试。模板XY/QP、段长与弯曲项、每点步长、对称投影等规定保持不变。旧点接触仅为任务书要求的内部负对照选项，不进入默认路径。

## 审查产物、精确保真与体积

公开目录包含六份summary.json、20张几何审查PNG以及本REPORT.md，共27个文件。它们对应参考/宽松两档的模板与松弛正反面图，以及1×1两档的松弛正反面图；既有审查目录与ui-preview未更新。

整套产物将JSON仅去空白后仍超过12MB；首次仅对PNG无损重编码后仍约14.65MB，随后将两个完全相同的crossingTracking副本改为本地JSON Pointer引用。checks.crossingTracking与相同的report.attempts[*].crossingTracking写作{"$ref":"#/report/crossingTracking"}，完整事件账本和身份表仍保存在report.crossingTracking。展开每个$ref并移除packaging说明后，与原始完整摘要deep-equal；没有删减或四舍五入任何数值或事件。

PNG包装仅使用标准行过滤器与deflate压缩；保留尺寸与全部非IDAT块，不重新求解、不重采样、不改变像素。20张图均经过内部RGBA逐字节比较，以及现有独立PNG解码器的像素比较；若新编码更大则保留原字节。原始图和带缩进完整摘要留在外部归档。

包装脚本：C:/Users/liuchen/Documents/KnitScape/archives/ft1-structure-geometry-2026-12-01/FT-1d/package-review.mjs、C:/Users/liuchen/Documents/KnitScape/archives/ft1-structure-geometry-2026-12-01/FT-1d/repack-review-png.mjs；逐文件源/目标哈希及验证记录：C:/Users/liuchen/Documents/KnitScape/archives/ft1-structure-geometry-2026-12-01/FT-1d/packaging-verification.json。六摘要+20图共11503399 bytes；含本报告总计11546750 bytes，≤12,000,000 bytes。

| 工况 | 完整摘要 | 松弛正面 | 松弛反面 |
| --- | --- | --- | --- |
| reference-kb-0.002 | [summary.json](reference-kb-0.002/summary.json) | [PNG](reference-kb-0.002/relaxed-front.png) | [PNG](reference-kb-0.002/relaxed-back.png) |
| reference-kb-0.0002 | [summary.json](reference-kb-0.0002/summary.json) | [PNG](reference-kb-0.0002/relaxed-front.png) | [PNG](reference-kb-0.0002/relaxed-back.png) |
| loose-kb-0.002 | [summary.json](loose-kb-0.002/summary.json) | [PNG](loose-kb-0.002/relaxed-front.png) | [PNG](loose-kb-0.002/relaxed-back.png) |
| loose-kb-0.0002 | [summary.json](loose-kb-0.0002/summary.json) | [PNG](loose-kb-0.0002/relaxed-front.png) | [PNG](loose-kb-0.0002/relaxed-back.png) |
| all-k-kb-0.002 | [summary.json](all-k-kb-0.002/summary.json) | [PNG](all-k-kb-0.002/relaxed-front.png) | [PNG](all-k-kb-0.002/relaxed-back.png) |
| all-k-kb-0.0002 | [summary.json](all-k-kb-0.0002/summary.json) | [PNG](all-k-kb-0.0002/relaxed-front.png) | [PNG](all-k-kb-0.0002/relaxed-back.png) |

## 偏离、问题与限制

数值实现与通过条件未偏离任务书；新增内部负对照遵循任务书授权。交付编码的变化为等值本地引用与无损PNG包装，目的仅为满足12MB归档上限，解引用与像素等同性已验证。可选贴图输出设置在产生禁止产物前修正并重新全量验证；未修改src/fabricTexture、两份贴图validator或package.json。

身份/区间签名只报告：参考主档4对的区间U交叉滑出48点区间，身份仍全部存续并循环UOOU；参考对照档4个U身份成对消失且解释合法。采样点ρ仍是诊断，主档间距以完整段对枚举为准。旧点接触负对照揭示其漏检的段间穿模，新增段距与交叉解释共同覆盖该问题。

本结果仍受给定模板、尺寸、半径及假设物性限制，不声称预测真实放松面料；几何与贴图耗时仍不适合直接宣称浏览器交互达标。性能与毛羽默认关闭等FT-2b事项留待后续任务，未扩展本轮范围。完成一个feat提交并推送main后停止等待架构师审查。
