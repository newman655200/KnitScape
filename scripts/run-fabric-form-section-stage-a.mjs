import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";
import { execFileSync } from "node:child_process";
import { prepareSectionCase } from "./lib/sectionStageAContact.mjs";
import { solveSectionNode, sectionSupport, selfCheckSectionResponse } from "./lib/sectionStageAResponse.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const output = path.join(root, "docs/archive/section-stage-a-2026-11-30");
const sourceDirectory = "docs/archive/t1-slope-closeout-2026-11-23";
const files = ["step3-hossain-2.77-after.json", "step3-hossain-2.84-after.json", "step3-hossain-2.9-after.json",
  "step4-case-2.6-N48.json", "step4-case-3-N48.json", "step4-case-3.5-N48.json", "step4-case-4-N48.json"];
const variants = ["avg", "in", "out"], modes = ["total", "contactOnly"];
const grid = [...Array.from({ length: 33 }, (_, k) => 10 ** (-6 + k / 4)), "Infinity"];
const limits = [0.2, 0.3, 0.5];
const thresholds = { primaryAmplitude: 0.3, sensitivityAmplitudes: [0.2, 0.5], widthCorrectionFraction: 0.05,
  effectDeltaSlope: 0.10, gradientRelativeTolerance: 1e-10, sectionGradientRelativeTolerance: 1e-9,
  betaSearchBound: 6, quadratureOrder: 12, prototypeDeltaSlopeTolerance: 0.005,
  prototypeDeltaXAbsoluteMm: 0.0002, prototypeDeltaXRelative: 0.02,
  slopeGaps: [0.61, 1.66], thresholdsChosenAfterArchitectPrototype: true };
const median = values => { const a = [...values].sort((x, y) => x - y), n = a.length;
  return n ? n % 2 ? a[(n - 1) / 2] : (a[n / 2 - 1] + a[n / 2]) / 2 : null; };
const fmt = (x, digits = 6) => x === null || x === undefined ? "—" : typeof x === "number" ? x.toPrecision(digits) : String(x);
const ranges = values => values.length ? values.map(r => `${fmt(r.from)}${r.to === r.from ? "" : `–${fmt(r.to)}`}（${r.sampledPoints} 个采样点）`).join("；") : "无";
function slope(cases, widths) {
  if (widths.some(w => !(w > 0))) return null;
  const x = cases.map(c => Math.log(c.loopLengthMm)), y = cases.map((c, i) => Math.log(10 * c.m / widths[i]));
  const mx = x.reduce((a, b) => a + b) / x.length, my = y.reduce((a, b) => a + b) / y.length;
  return x.reduce((s, v, i) => s + (v - mx) * (y[i] - my), 0) / x.reduce((s, v) => s + (v - mx) ** 2, 0);
}
function response(input, prepared, variant, mode, ks) {
  const { cell, params } = input, frames = prepared.frames[variant];
  const sections = frames.map((frame, i) => {
    const s = solveSectionNode(params, frame.length, prepared.loads[variant][mode][i], ks === "Infinity" ? Infinity : ks);
    if (!s.converged) throw Object.assign(new Error(`Section did not converge: ${variant}/${mode}/ks=${ks}/node=${i}`), { stopCondition: 3 });
    return s;
  });
  let forceSum = 0, weightedDelta = 0;
  const deltas = prepared.pairs.map(pair => {
    const h = pair.indices.map((node, i) => sectionSupport(sections[node], frames[node], i < 2 ? pair.n : pair.n.map(v => -v)));
    const delta = (1 - pair.s) * h[0] + pair.s * h[1] + (1 - pair.t) * h[2] + pair.t * h[3] - pair.r;
    if (pair.group === "waleSpacing") { const f = pair.pairForce[mode]; forceSum += f; weightedDelta += f * delta * Math.abs(pair.n[0]); }
    return delta / params.d_e;
  });
  const deltaX = forceSum ? weightedDelta / forceSum : 0;
  const betaMin = Math.min(...sections.map(s => s.beta)), betaMax = Math.max(...sections.map(s => s.beta));
  const uMin = Math.min(...sections.map(s => s.u)), uMax = Math.max(...sections.map(s => s.u));
  const maxAbsBeta = Math.max(Math.abs(betaMin), Math.abs(betaMax)), maxAbsU = Math.max(Math.abs(uMin), Math.abs(uMax));
  const touchU = sections.filter(s => s.touchU).length, touchBeta = sections.filter(s => s.touchBeta).length;
  const correctionFraction = cell.topology.m * Math.abs(deltaX) / cell.W;
  const valid = Object.fromEntries(limits.map(limit => [limit, maxAbsBeta <= limit && maxAbsU <= limit &&
    correctionFraction <= thresholds.widthCorrectionFraction && touchU === 0 && touchBeta === 0]));
  return { k_s: ks, deltaXmm: deltaX, W_estMm: cell.W + cell.topology.m * deltaX,
    betaMin, betaMax, uMin, uMax, maxAbsBeta, maxAbsU, touchU, touchBeta, correctionFraction,
    deltaOverDiameter: { min: deltas.length ? Math.min(...deltas) : null, median: median(deltas), max: deltas.length ? Math.max(...deltas) : null },
    valid, validity: valid[0.3] ? "一阶有效" : "超出一阶范围", convergence: { nodes: sections.length,
      allConverged: true, maxFreeGradientRelative: Math.max(...sections.map(s => s.freeGradientRelative)),
      maxKktRelative: Math.max(...sections.map(s => s.maxKktRelative)), maxIterations: Math.max(...sections.map(s => s.iterations)) } };
}
function intervals(points, test) {
  const result = []; let run = null;
  for (const p of points.filter(p => p.k_s !== "Infinity")) {
    if (test(p)) { if (!run) { run = { from: p.k_s, to: p.k_s, sampledPoints: 0 }; result.push(run); } run.to = p.k_s; run.sampledPoints++; }
    else run = null;
  }
  return result;
}
function interpretation(cases, slopes, mode, limit, selectedVariants = variants) {
  const points = grid.map((ks, i) => {
    const valid = cases.every(c => selectedVariants.every(v => c.responses[v][mode][i].valid[limit]));
    const deltas = selectedVariants.map(v => slopes[v][mode].points[i].deltaB);
    const classification = !valid ? "超出一阶范围" : deltas.every(d => d <= -0.10) ? "效应 1" : deltas.every(d => d >= 0.10) ? "效应 2" : "不显著";
    return { k_s: ks, valid, deltaB: Object.fromEntries(selectedVariants.map((v, j) => [v, deltas[j]])), classification };
  });
  const effect1 = points.some(p => p.classification === "效应 1"), effect2 = points.some(p => p.classification === "效应 2");
  const overall = effect1 && effect2 ? "方向随 k_s 改变" : effect1 ? "效应 1 占主导" : effect2 ? "效应 2 占主导" : "一阶范围内不显著";
  const validValues = points.filter(p => p.valid && p.k_s !== "Infinity").flatMap(p => Object.entries(p.deltaB).map(([variant, value]) => ({ k_s: p.k_s, variant, value })));
  const sorted = validValues.toSorted((a, b) => a.value - b.value), absMax = validValues.toSorted((a, b) => Math.abs(b.value) - Math.abs(a.value))[0] ?? null;
  return { mode, amplitudeLimit: limit, variants: selectedVariants, overall, points,
    extremaScope: "valid finite grid points only; Infinity is a separate zero-delta reference",
    validFiniteIntervals: intervals(points, p => p.valid), s1Valid: points.at(-1).valid,
    effect1Intervals: intervals(points, p => p.classification === "效应 1"), effect2Intervals: intervals(points, p => p.classification === "效应 2"),
    minimumDeltaB: sorted[0] ?? null, maximumDeltaB: sorted.at(-1) ?? null, maximumAbsoluteDeltaB: absMax,
    gapFractions: absMax ? { gap061: Math.abs(absMax.value) / 0.61, gap166: Math.abs(absMax.value) / 1.66 } : null };
}
function prototypeComparison(cases, slopes, bT1) {
  const entries = [], add = (label, actual, reference, tolerance = null) => entries.push({ label, actual, reference,
    difference: actual - reference, tolerance, exceedsTolerance: tolerance === null ? null : Math.abs(actual - reference) > tolerance });
  add("b_T1", bT1, -0.397); add("avg total b_est(Infinity)", slopes.avg.total.bInfinity, -0.377);
  for (const [i, c] of cases.entries()) {
    const r = c.responses.avg.total.at(-1), reference = [0.0061, 0.0058, 0.0055][i];
    add(`${c.id} deltaX(Infinity) mm`, r.deltaXmm, reference, Math.max(0.0002, 0.02 * Math.abs(reference)));
    add(`${c.id} courseSpacing thickness share`, c.loadDecomposition.avg.total.courseSpacing.thicknessShare, [0.371, 0.398, 0.414][i]);
    add(`${c.id} waleSpacing thickness share`, c.loadDecomposition.avg.total.waleSpacing.thicknessShare, [0.008, 0.006, 0.005][i]);
    add(`${c.id} avg frame min`, c.frameMinima.avg, [0.797, 0.813, 0.825][i]);
    add(`${c.id} beta min at 1e-3`, c.responses.avg.total[12].betaMin, [-0.24, -0.20, -0.16][i]);
  }
  for (const [variant, reference] of [["avg", -0.143], ["in", -0.138], ["out", -0.138]]) add(`${variant} total deltaB(1e-3)`, slopes[variant].total.points[12].deltaB, reference, 0.005);
  add("avg total deltaB(10^-3.5)", slopes.avg.total.points[10].deltaB, -0.21, 0.005);
  add("avg total deltaB(1e-6)", slopes.avg.total.points[0].deltaB, 0.49, 0.005);
  add("Hossain worst beta min at 10^-3.5", Math.min(...cases.map(c => c.responses.avg.total[10].betaMin)), -0.56);
  add("Hossain worst beta min at 1e-6", Math.min(...cases.map(c => c.responses.avg.total[0].betaMin)), -2.7);
  add("hossain-2.84 active pairs", cases[1].checks.activePairs.enumerated, 146);
  add("hossain-2.84 gradient max absolute difference", cases[1].checks.gradient.maxAbsoluteDifference, 9e-19);
  add("hossain-2.84 max kernel gradient", cases[1].checks.gradient.maxAbsoluteKernelGradient, 5.6e-3);
  add("hossain-2.84 barrier pair force", cases[1].checks.barrier.pairForceSumN, 0);
  return { referencesAreRoundedPrototypeValues: true, entries, deviations: entries.filter(e => e.exceedsTolerance) };
}
function renderReport(s) {
  const p = s.interpretations.total[0.3], lines = ["# SA-1：冻结中心线的截面一阶估计", "",
    "| 项目 | 本轮结果 |", "|---|---|",
    `| 主判读（幅值上限 0.3，total，三变体共同有效） | ${p.overall} |`,
    `| b_T1 / avg b_est(∞) | ${fmt(s.bT1)} / ${fmt(s.slopes.avg.total.bInfinity)} |`,
    `| 有效有限 k_s 网格区间 | ${ranges(p.validFiniteIntervals)} |`,
    `| 效应 1 / 效应 2 网格区间 | ${ranges(p.effect1Intervals)} / ${ranges(p.effect2Intervals)} |`,
    `| 有效 Δb 最小 / 最大 | ${fmt(p.minimumDeltaB?.value)} / ${fmt(p.maximumDeltaB?.value)} |`,
    `| 最大绝对 Δb | ${fmt(Math.abs(p.maximumAbsoluteDeltaB.value))}（${p.maximumAbsoluteDeltaB.variant}，k_s=${p.maximumAbsoluteDeltaB.k_s}） |`,
    `| 最大绝对 Δb 占 0.61、1.66 差距的比例 | ${(p.gapFractions.gap061 * 100).toFixed(2)}% / ${(p.gapFractions.gap166 * 100).toFixed(2)}% |`, "",
    `在任务书登记网格和共同有效条件内，结果为“${p.overall}”。`,
    `幅值上限 0.2 / 0.5 的判读分别为“${s.interpretations.total[0.2].overall}”/“${s.interpretations.total[0.5].overall}”；阈值是在架构师看过原型后登记的，必须连同主判读一起读。`,
    "这些结果只描述固定载荷、冻结中心线模型的形状自由度效应，不构成 k_s、K 或其他参数的标定或取值建议。区间仅覆盖相邻已采样网格点，未确认连续参数区间内的边界。", "",
    "## 1. 方法", "",
    "只读七个 K×1 存档的 cell 与 params，quadratureOrder=12；没有调用中心线平衡求解器。接触枚举、端点负梯度力、节点 avg/in/out 框架、支撑函数及 h 值线性插值均按任务书 §3。节点势能用 ℓ_i E_f A_s 归一化，固定 β 消元 u，再用带区间保护的单变量 Newton 在 |β|≤6 下求凸极小；无载荷节点为零响应，∞ 固定 β=0。自由分量梯度阈值 1e-9，边界按 KKT 判断并记录触界。算法和导数自检见脚本、summary.responseSelfCheck 及本地日志。", "",
    "W_est = W + m·δ̄_x；Hossain 三点等权回归 ln(10m/W_est) 对 ln l。Δb 始终减同变体、同载荷模式的 S1 极限，不减 b_T1。所有阈值、33 个有限 k_s 加∞的网格和敏感性口径均固定，不根据结果修改。", "",
    "单位：长度 mm、力 N、E_f 为 N/mm²、势能 N·mm；u、β、φ、k_s、斜率及载荷份额无量纲。输入参数完整来源/推导/置信/适用状态保留在 summary 的 params.provenance；d_e 是模型推导量，E_f、K、φ0 等假设不升级为实测。截面响应及 W_est 是模型诊断推导，适用范围仅限本轮冻结中心线的一阶近似。", "",
    "| 输入 | l (mm) | 节点数 | m | W (mm) | K | d_e (mm) | c_n K 3φ0² |", "|---|---:|---:|---:|---:|---:|---:|---:|",
    ...s.cases.map(c => `| ${c.id} | ${c.loopLengthMm} | ${c.nodeCount} | ${c.m} | ${fmt(c.Wmm)} | ${c.params.K} | ${fmt(c.params.d_e)} | ${fmt(c.areaStiffnessReference)} |`), "",
    "面积刚度参考仅用于数量级对照，不作为 k_s 选择依据。Hossain 的 l 来自给纱设定，放松后重新测量未知；N48 的 l 是模型工况输入，不是新增实测。各工况 lengthSource/lengthConfidence 原样保留。运行环境和七个输入的 SHA-256 均在 summary；除用户要求的附件核对之外，研究只哈希这七个输入。", "",
    "## 2. 核对", "",
    "| 工况 | 激活对数（枚举/内核） | wale / course / diagonal / sameLoop（均与诊断相同） | 位置梯度最大绝对差 | 最大相对差 |", "|---|---:|---|---:|---:|"];
  for (const c of s.cases) lines.push(`| ${c.id} | ${c.checks.activePairs.enumerated}/${c.checks.activePairs.evaluated} | ${["waleSpacing", "courseSpacing", "diagonal", "sameLoop"].map(g => c.checks.groups[g].enumerated).join(" / ")} | ${fmt(c.checks.gradient.maxAbsoluteDifference)} | ${fmt(c.checks.gradient.maxRelativeDifference)} |`);
  lines.push("", "七个工况均通过任务书核对；端点梯度先按节点累加后与内核位置部分比较。分组完全相同，全部相对差≤1e-10。详细检查字段、barrier 对力贡献及诊断计数在 summary。", "", "## 3. 载荷分解", "",
    "以下为 avg 框架，每个（段对，端点）力先投影到截面平面，Σw 是投影后力幅值的累加，不是节点合力。厚度份额为 Σw(n_c·e_t)²/Σw；无载荷组为 null。", "",
    "| 工况 | 模式 | 组 | Σw (N) | 厚度轴份额 |", "|---|---|---|---:|---:|");
  for (const c of s.cases) for (const mode of modes) for (const [group, d] of Object.entries(c.loadDecomposition.avg[mode])) lines.push(`| ${c.id} | ${mode} | ${group} | ${fmt(d.sumW)} | ${fmt(d.thicknessShare)} |`);
  lines.push("", "| 工况 | 框架投影最小值 avg / in / out |", "|---|---|");
  for (const c of s.cases) lines.push(`| ${c.id} | ${variants.map(v => fmt(c.frameMinima[v])).join(" / ")} |`);
  lines.push("", "## 4. 截面响应", "", "下表为 avg/total 的 S1 与 k_s=1e-3；所有 7×3×2×34 条截面汇总均在 summary，含 β/u 范围、触界计数、收敛残差、有效标记与全部激活对 δ/d_e 最小/中位/最大；不含坐标数组。", "",
    "| 工况 | k_s | δ̄_x (mm) | W_est (mm) | β min/max | u min | δ/d_e min/median/max | 有效 |", "|---|---|---:|---:|---|---:|---|---|");
  for (const c of s.cases) for (const i of [33, 12]) { const r = c.responses.avg.total[i]; lines.push(`| ${c.id} | ${r.k_s} | ${fmt(r.deltaXmm)} | ${fmt(r.W_estMm)} | ${fmt(r.betaMin)}/${fmt(r.betaMax)} | ${fmt(r.uMin)} | ${Object.values(r.deltaOverDiameter).map(v => fmt(v)).join(" / ")} | ${r.validity} |`); }
  lines.push("", "3.5、4.0 mm 无 waleSpacing 接触时按原规则 W_est=W；只描述载荷与截面响应，不纳入 Hossain 判读。S1 下 δ/d_e 反映定值载荷图景与 T1 几何的差距，不能当作真实纱径误差。", "", "## 5. 斜率估计与判读", "",
    "| 变体 | b_est(∞) | b_est(∞)−b_T1 | 共同有效点 Δb 最小值（k_s） | 全网格 Δb 最小值（k_s，仅描述） |", "|---|---:|---:|---|---|");
  for (const v of variants) { const d = s.slopes[v].total; const valid = d.points.filter((r, i) => p.points[i].valid && r.k_s !== "Infinity").toSorted((a, b) => a.deltaB - b.deltaB)[0]; const all = d.points.filter(r => r.k_s !== "Infinity").toSorted((a, b) => a.deltaB - b.deltaB)[0]; lines.push(`| ${v} | ${fmt(d.bInfinity)} | ${fmt(d.s1MinusT1)} | ${fmt(valid?.deltaB)} (${valid?.k_s}) | ${fmt(all.deltaB)} (${all.k_s}，超出点不参与判读) |`); }
  lines.push("", "| k_s | Δb avg / in / out (total) | 共同有效 | 分类 |", "|---|---|---|---|");
  for (const p0 of p.points) lines.push(`| ${p0.k_s} | ${Object.values(p0.deltaB).map(v => fmt(v)).join(" / ")} | ${p0.valid} | ${p0.classification} |`);
  lines.push("", `主判读：**${p.overall}**。有效 Δb 最小记录 ${JSON.stringify(p.minimumDeltaB)}，最大记录 ${JSON.stringify(p.maximumDeltaB)}；最大绝对记录 ${JSON.stringify(p.maximumAbsoluteDeltaB)}。占两段差距的比例为 ${fmt(p.gapFractions?.gap061)} 和 ${fmt(p.gapFractions?.gap166)}。`, "",
    "N48 的 2.6/3.0 两点回归仅描述，完整三变体/两载荷/全网格结果在 summary.n48Slopes，不参与分类：", "",
    "| 变体 | 模式 | N48 b_T1 | b_est(∞) | b_est(1e-3) |", "|---|---|---:|---:|---:|");
  for (const v of variants) for (const mode of modes) { const d=s.n48Slopes[v][mode]; lines.push(`| ${v} | ${mode} | ${fmt(s.n48BT1)} | ${fmt(d.bInfinity)} | ${fmt(d.points[12].bEstimate)} |`); }
  lines.push("", "与架构师原型逐项对照（参考值为舍入值；Δb容差0.005，δ̄_x容差max(2%·|参考|,0.0002mm)；其他行仅描述差值）：", "",
    "| 项目 | 本轮 | 原型 | 差值 | 超规定容差 |", "|---|---:|---:|---:|---|");
  for (const e of s.prototypeComparison.entries) lines.push(`| ${e.label} | ${fmt(e.actual)} | ${fmt(e.reference)} | ${fmt(e.difference)} | ${e.exceedsTolerance === null ? "仅描述" : e.exceedsTolerance} |`);
  lines.push("", `超容差项数：${s.prototypeComparison.deviations.length}。原型只用半数量级网格，本轮固定四分之一数量级网格；所有差异按原口径报告，不据此调整方法。`,
    "原型与本轮在 0.2/0.3/0.5 的总判读相同；0.5 档本轮效应 1 还包括 10^(-3.25)=0.0005623413251903491 这一原型未采样点，因此本轮为两个离散点，原型为一个。", "", "## 6. 敏感性", "",
    "| 载荷 | 幅值上限 | 变体 | 总判读 | 有效有限网格区间 | 效应1 / 效应2区间 |", "|---|---:|---|---|---|---|");
  for (const mode of modes) for (const limit of limits) { const d = s.interpretations[mode][limit]; lines.push(`| ${mode} | ${limit} | avg+in+out | ${d.overall} | ${ranges(d.validFiniteIntervals)} | ${ranges(d.effect1Intervals)} / ${ranges(d.effect2Intervals)} |`); }
  for (const mode of modes) for (const v of variants) { const d=s.individualInterpretations[v][mode]; lines.push(`| ${mode} | 0.3 | ${v} 单独 | ${d.overall} | ${ranges(d.validFiniteIntervals)} | ${ranges(d.effect1Intervals)} / ${ranges(d.effect2Intervals)} |`); }
  lines.push("", "单变体判读仅用该变体在三个 Hossain 工况的有效性，不能替代主判读的三变体共同有效约束。contactOnly 从节点投影载荷和 F_pair 权重同时移除 barrier，并使用该模式自己的 S1 极限。", "", "## 7. 局限", "",
    "- 定值载荷与冻结中心线忽略真实平衡重新分配接触力和几何的反馈，仅是一阶诊断。",
    "- 段对最近点的支撑量按端点 h 值插值，没有求连续截面场；框架按节点取，avg/in/out 的差异用于限定口径敏感性。",
    "- 只有 K×1、只有普通纬平针；不涵盖其他材料、氨纶、集圈或罗纹的预测。",
    "- 有效范围阈值是在查看架构师原型后登记，0.2/0.3/0.5 的结果必须一起阅读；超出点只描述。",
    "- k_s 网格是固定诊断扫描，区间为采样点集合而非连续边界证明；面积刚度参照不构成参数取值建议。",
    "- 纱径、物性和输入来源继承存档的假设与不确定性，没有新增物性实测；几何尺寸修正不等同于真实放松面料验证。", "",
    "本轮不改 src、不重新运行中心线平衡求解、不更新 ui-preview。全量 validate/build 的实际结果及交付状态写入任务书 §8 与提交正文。", "");
  return lines.join("\n");
}
function computeSlopes(cases) {
  const bT1 = slope(cases, cases.map(c => c.Wmm));
  return Object.fromEntries(variants.map(v => [v, Object.fromEntries(modes.map(mode => {
    const bInfinity = slope(cases, cases.map(c => c.responses[v][mode].at(-1).W_estMm));
    const points = grid.map((ks, i) => { const bEstimate = slope(cases, cases.map(c => c.responses[v][mode][i].W_estMm));
      return { k_s: ks, bEstimate, deltaB: bEstimate === null || bInfinity === null ? null : bEstimate - bInfinity }; });
    return [mode, { bInfinity, s1MinusT1: bInfinity - bT1, points }];
  }))]));
}
try {
  const startedAt = new Date().toISOString(), start = performance.now();
  const responseSelfCheck = selfCheckSectionResponse();
  const cases = files.map((file, index) => {
    const relativeFile = `${sourceDirectory}/${file}`, bytes = fs.readFileSync(path.join(root, relativeFile));
    const input = JSON.parse(bytes), before = JSON.stringify(input);
    const prepared = prepareSectionCase(input);
    const responses = Object.fromEntries(variants.map(v => [v, Object.fromEntries(modes.map(mode => [mode, grid.map(ks => response(input, prepared, v, mode, ks))]))]));
    if (JSON.stringify(input) !== before) throw new Error(`Study implementation mutated input ${file}`);
    const c = { id: file.replace(/\.json$/, ""), file: relativeFile, sha256: crypto.createHash("sha256").update(bytes).digest("hex"),
      role: index < 3 ? "Hossain classification" : "N48 description only", loopLengthMm: input.cell.topology.loopLengthMm,
      m: input.cell.topology.m, nodeCount: input.cell.positions.length, Wmm: input.cell.W, params: input.params,
      lengthSource: input.cell.topology.lengthSource, lengthConfidence: input.cell.topology.lengthConfidence,
      sectionConstants: { A0mm2: Math.PI * input.params.d_e ** 2 / 4,
        Asmm2: input.params.phi0 * Math.PI * input.params.d_e ** 2 / 4,
        uLowerBound: Math.log(input.params.phi0 / (Math.PI / (2 * Math.sqrt(3)))) },
      areaStiffnessReference: 2 / Math.PI * input.params.K * 3 * input.params.phi0 ** 2,
      checks: prepared.checks, frameMinima: prepared.frameMinima, loadDecomposition: prepared.loadDecomposition, responses };
    console.log(JSON.stringify({ case: c.id, checks: c.checks, sectionRows: 3 * 2 * grid.length }));
    return c;
  });
  const hossain = cases.slice(0, 3), slopes = computeSlopes(hossain), bT1 = slope(hossain, hossain.map(c => c.Wmm));
  const interpretations = Object.fromEntries(modes.map(mode => [mode, Object.fromEntries(limits.map(limit => [limit, interpretation(hossain, slopes, mode, limit)]))]));
  const individualInterpretations = Object.fromEntries(variants.map(v => [v, Object.fromEntries(modes.map(mode => [mode, interpretation(hossain, slopes, mode, 0.3, [v])]))]));
  const summary = { status: "COMPLETED", startedAt, completedAt: new Date().toISOString(), elapsedMs: performance.now() - start,
    baseline: execFileSync("git", ["rev-parse", "HEAD"], { cwd: root, encoding: "utf8" }).trim(),
    environment: { node: process.version, platform: process.platform, arch: process.arch, cpu: os.cpus()[0]?.model, timeZone: "Asia/Shanghai" },
    task: "SA-1 frozen-centerline fixed-load diagnostic; no calibration or parameter recommendation", thresholds,
    units: { length: "mm", force: "N", energy: "N*mm", modulus: "N/mm^2", k_s: "dimensionless", density: "per cm" },
    constants: { c_n: 2 / Math.PI, phiMax: Math.PI / (2 * Math.sqrt(3)), uLowerBoundRule: "ln(phi0/phiMax)" },
    grid, variants, modes, responseSelfCheck, cases, bT1, slopes, interpretations, individualInterpretations,
    n48BT1: slope(cases.slice(3, 5), cases.slice(3, 5).map(c => c.Wmm)), n48Slopes: computeSlopes(cases.slice(3, 5)),
    prototypeComparison: prototypeComparison(hossain, slopes, bT1) };
  fs.mkdirSync(output, { recursive: true });
  const serialized = JSON.stringify(summary, null, 2);
  if (serialized.includes('"positions"')) throw new Error("Coordinates must not be emitted in summary");
  fs.writeFileSync(path.join(output, "stage-a-summary.json"), `${serialized}\n`);
  fs.writeFileSync(path.join(output, "REPORT.md"), renderReport(summary));
  console.log(JSON.stringify({ status: summary.status, bT1, main: interpretations.total[0.3], prototypeDeviations: summary.prototypeComparison.deviations }, null, 2));
} catch (error) {
  console.error(JSON.stringify({ status: "STOPPED", stopCondition: error.stopCondition ?? "implementation error to inspect", message: error.message, checks: error.checks, stack: error.stack }, null, 2));
  process.exitCode = 1;
}
