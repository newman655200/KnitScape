import { resolveSingleJerseyOperations } from "./singleJerseyMachine.js";

/** Stable, exhaustive codes for software-derived knittability issues. */
export const KNITTABILITY_ISSUE_CODES = Object.freeze({
  MACHINE_CONFIG_INVALID: "MACHINE_CONFIG_INVALID",
  FEED_WITHOUT_LOOPS: "FEED_WITHOUT_LOOPS",
  NEEDLE_TUCKS_WITHOUT_KNIT: "NEEDLE_TUCKS_WITHOUT_KNIT",
  NEEDLE_OUT_OF_WORK: "NEEDLE_OUT_OF_WORK",
  UNUSED_TRACKS: "UNUSED_TRACKS",
  IDENTICAL_TRACKS: "IDENTICAL_TRACKS",
  CONSECUTIVE_TUCKS_OVER_LIMIT: "CONSECUTIVE_TUCKS_OVER_LIMIT",
  HELD_COURSES_OVER_LIMIT: "HELD_COURSES_OVER_LIMIT",
  FLOAT_OVER_LIMIT: "FLOAT_OVER_LIMIT",
  TRACKS_EXCEEDED: "TRACKS_EXCEEDED",
  NEEDLE_COUNT_NOT_DIVISIBLE: "NEEDLE_COUNT_NOT_DIVISIBLE",
  FEEDER_COUNT_NOT_DIVISIBLE: "FEEDER_COUNT_NOT_DIVISIBLE",
  MACHINE_VALUE_UNKNOWN: "MACHINE_VALUE_UNKNOWN",
});

/** Display verbatim: software checks do not constitute process approval. */
export const KNITTABILITY_LIMITATIONS = Object.freeze([
  "只检查单面针筒（没有针盘），只认 K、T、M。",
  "机台只检查针道数、总针数整除和总路数整除；三角座实际能装哪些三角、每一路能否集圈、送纱方式等都没有检查。",
  "总路数整除检查假设三角配置沿机器各路依次循环；软件的路与生产口如何对应仍待工艺确认。",
  "连续集圈、连续不脱圈和浮线长度的工艺上限需要用户填写；不填时只报告数值。",
  "检查不涉及纱线分配和目标纱长。",
]);

function emptyStats() {
  return {
    maxConsecutiveTucks: null,
    maxHeldCourses: null,
    maxFloatNeedles: null,
  };
}

function makeIssue(code, severity, message, locations = [], count = Math.max(1, locations.length), details) {
  return { code, severity, message, locations, count, ...(details === undefined ? {} : { details }) };
}

// Presentation metadata only; the machine resolver still decides validity.
function machineConfigurationDetails(camProgram, needleArrangement) {
  const tracks = camProgram?.tracks;
  if (camProgram == null || (Array.isArray(tracks) && tracks.length === 0)) {
    return { kind: "CAM_MISSING" };
  }
  if (Array.isArray(needleArrangement) && needleArrangement.length === 0) {
    return { kind: "ARRANGEMENT_EMPTY" };
  }
  if (Array.isArray(tracks) && Array.isArray(needleArrangement)) {
    let needleType = tracks.length;
    for (const type of needleArrangement) {
      if (Number.isInteger(type) && type > needleType) needleType = type;
    }
    if (needleType > tracks.length) {
      return { kind: "NEEDLE_TYPE_EXCEEDS_TRACKS", needleType, trackCount: tracks.length };
    }
  }
  return { kind: "OTHER" };
}

function optionalPositiveInteger(value, name) {
  if (value == null) return null;
  if (!Number.isSafeInteger(value) || value <= 0) {
    throw new RangeError(`${name} must be a positive safe integer or null.`);
  }
  return value;
}

// Scan two cycles, capping runs at one cycle. Equal maxima choose the lowest
// 1-based starting index, including a run crossing the cycle boundary.
function longestCircularRun(sequence, matches) {
  const size = sequence.length;
  let run = 0;
  let best = { value: 0, start: 1 };
  for (let index = 0; index < size * 2; index++) {
    if (!matches(sequence[index % size])) {
      run = 0;
      continue;
    }
    run = Math.min(run + 1, size);
    const start = ((index - run + 1) % size) + 1;
    if (run > best.value || (run === best.value && start < best.start)) {
      best = { value: run, start };
    }
  }
  return best;
}

/**
 * Check the complete L-needle by F-feed cycle derived by the machine resolver.
 * Results are DERIVED software checks, not measured properties or process approval.
 * The input is never modified; results are deterministic and JSON serializable.
 *
 * Missing/null machine or limits objects, and their missing/null fields, mean
 * unknown. Known optional values must be positive safe integers; invalid ones
 * throw RangeError after the machine configuration has been validated. There
 * are no default limits. Invalid cam/arrangement returns only the resolver's
 * original error in MACHINE_CONFIG_INVALID, with cycle/statistics null and no
 * skipped checks. No additional cam or arrangement validation is introduced.
 *
 * All reported positions are 1-based. tracksUsed is the number of distinct used
 * needle types; tracksDefined is the number of declared cam tracks. Types without
 * K are excluded from tuck/held statistics; all-M feeds are excluded from floats.
 * If no sequence is eligible, its statistic is null; a zero maximum starts at 1. Equal
 * maxima choose the smallest needleType then feed, or feed then needle for floats.
 *
 * Each feed/type problem is a separate issue. Unused tracks form one issue;
 * identical used tracks form one issue per unordered pair. Issue count equals
 * locations.length, except identical pairs and issues without positions have
 * count 1. Feed/type locations are {feed}/{needleType}; unused locations are
 * {track}; limit warnings locate the selected maximum with {needleType, feed}
 * or {feed, needle}, and details {value, limit}. Machine issues have no positions;
 * details carry their configured/cycle values or missing machine field names.
 * Invalid configuration details classify the input without replacing validation.
 * Only each global maximum
 * is compared strictly against its limit; missing limits yield
 * {check: statisticName, reason: "未设上限"}, even if that statistic is null.
 *
 * Issue order is feeds, needle types, unused tracks, identical pairs, limit
 * warnings, machine errors, then one combined unknown-machine info. Feeds/types
 * and track pairs are numeric ascending; limits follow the stats field order.
 *
 * @param {object} input
 * @param {{tracks: Array<Array<"K"|"T"|"M">>}} input.camProgram
 * @param {number[]} input.needleArrangement
 * @param {{trackCount?: number|null, needleCount?: number|null, feederCount?: number|null}|null} [input.machine]
 * @param {{maxConsecutiveTucks?: number|null, maxHeldCourses?: number|null, maxFloatNeedles?: number|null}|null} [input.limits]
 * @returns {{valid: boolean, cycle: {needles: number, feeds: number, tracksUsed: number, tracksDefined: number}|null,
 *   issues: Array<{code: string, severity: "error"|"warning"|"info", message: string,
 *     locations: Array<{feed?: number, needleType?: number, needle?: number, track?: number}>, count: number,
 *     details?: {kind?: string, needleType?: number, trackCount?: number, value?: number, limit?: number,
 *       maxNeedleType?: number, needleCount?: number, cycleNeedles?: number, feederCount?: number,
 *       cycleFeeds?: number, missing?: string[]}}>,
 *   stats: {maxConsecutiveTucks: {value: number, needleType: number, feed: number}|null,
 *     maxHeldCourses: {value: number, needleType: number, feed: number}|null,
 *     maxFloatNeedles: {value: number, feed: number, needle: number}|null},
 *   skippedChecks: Array<{check: string, reason: string}>}}
 */
export function checkSingleJerseyKnittability(input = {}) {
  const { camProgram, needleArrangement, machine, limits } = input ?? {};
  const stats = emptyStats();
  const configurationDetails = machineConfigurationDetails(camProgram, needleArrangement);
  let operations;
  try {
    operations = resolveSingleJerseyOperations(
      camProgram,
      needleArrangement,
      needleArrangement?.length,
      camProgram?.tracks?.[0]?.length
    );
  } catch (error) {
    return {
      valid: false,
      cycle: null,
      issues: [makeIssue(
        KNITTABILITY_ISSUE_CODES.MACHINE_CONFIG_INVALID,
        "error",
        `三角或排针设置不完整：${error.message}`, [], undefined, configurationDetails
      )],
      stats,
      skippedChecks: [],
    };
  }

  const trackCount = optionalPositiveInteger(machine?.trackCount, "machine.trackCount");
  const needleCount = optionalPositiveInteger(machine?.needleCount, "machine.needleCount");
  const feederCount = optionalPositiveInteger(machine?.feederCount, "machine.feederCount");
  const checkedLimits = Object.fromEntries(Object.keys(stats).map(key => [
    key, optionalPositiveInteger(limits?.[key], `limits.${key}`),
  ]));
  const needles = needleArrangement.length;
  const feeds = operations.length;
  const tracksDefined = camProgram.tracks.length;
  const used = [...new Set(needleArrangement)].sort((a, b) => a - b);
  const usedSet = new Set(used);
  const sequences = new Map(used.map(needleType => {
    const position = needleArrangement.indexOf(needleType);
    return [needleType, operations.map(row => row[position])];
  }));
  const issues = [];
  const skippedChecks = [];
  const C = KNITTABILITY_ISSUE_CODES;

  for (let index = 0; index < feeds; index++) {
    const feed = index + 1;
    const sequence = operations[index];
    if (sequence.every(operation => operation === "M")) {
      issues.push(makeIssue(C.FEED_WITHOUT_LOOPS, "error",
        `第 ${feed} 路所有针都不织，这一路的纱线不会被任何针钩住。`, [{ feed }]));
      continue;
    }
    const run = longestCircularRun(sequence, operation => operation === "M");
    if (stats.maxFloatNeedles === null || run.value > stats.maxFloatNeedles.value) {
      stats.maxFloatNeedles = { value: run.value, feed, needle: run.start };
    }
  }

  for (const needleType of used) {
    const sequence = sequences.get(needleType);
    if (!sequence.includes("K")) {
      if (sequence.includes("T")) {
        issues.push(makeIssue(C.NEEDLE_TUCKS_WITHOUT_KNIT, "error",
          `针型 ${needleType} 在整个循环里只集圈不成圈，集圈线圈会一直累积。`, [{ needleType }]));
      } else {
        issues.push(makeIssue(C.NEEDLE_OUT_OF_WORK, "warning",
          `针型 ${needleType} 始终不升起，等于抽针，请确认是否有意。`, [{ needleType }]));
      }
      continue;
    }
    for (const [key, matches] of [
      ["maxConsecutiveTucks", operation => operation === "T"],
      ["maxHeldCourses", operation => operation !== "K"],
    ]) {
      const run = longestCircularRun(sequence, matches);
      if (stats[key] === null || run.value > stats[key].value) {
        stats[key] = { value: run.value, needleType, feed: run.start };
      }
    }
  }

  const unused = [];
  for (let track = 1; track <= tracksDefined; track++) {
    if (!usedSet.has(track)) unused.push({ track });
  }
  if (unused.length > 0) {
    issues.push(makeIssue(C.UNUSED_TRACKS, "info",
      `第 ${unused.map(({ track }) => track).join("、")} 针道没有被排针用到，修改它们不会影响织物。`, unused));
  }
  for (let a = 0; a < used.length; a++) {
    for (let b = a + 1; b < used.length; b++) {
      const left = used[a];
      const right = used[b];
      if (sequences.get(left).every((operation, feed) => operation === sequences.get(right)[feed])) {
        issues.push(makeIssue(C.IDENTICAL_TRACKS, "info",
          `针型 ${left} 和针型 ${right} 的三角完全相同，可以合成一个针型。`,
          [{ needleType: left }, { needleType: right }], 1));
      }
    }
  }

  const limitDescriptions = [
    ["maxConsecutiveTucks", C.CONSECUTIVE_TUCKS_OVER_LIMIT, "连续集圈"],
    ["maxHeldCourses", C.HELD_COURSES_OVER_LIMIT, "连续不脱圈"],
    ["maxFloatNeedles", C.FLOAT_OVER_LIMIT, "连续不织针数（浮线）"],
  ];
  for (const [key, code, label] of limitDescriptions) {
    const limit = checkedLimits[key];
    const stat = stats[key];
    if (limit === null) {
      skippedChecks.push({ check: key, reason: "未设上限" });
    } else if (stat !== null && stat.value > limit) {
      const isFloat = key === "maxFloatNeedles";
      const location = isFloat
        ? { feed: stat.feed, needle: stat.needle }
        : { needleType: stat.needleType, feed: stat.feed };
      const where = isFloat
        ? `第 ${stat.feed} 路从第 ${stat.needle} 针起`
        : `针型 ${stat.needleType} 从第 ${stat.feed} 路起`;
      issues.push(makeIssue(code, "warning",
        `${where}的${label}最长为 ${stat.value} ${isFloat ? "针" : "路"}，超过设定上限 ${limit} ${isFloat ? "针" : "路"}。`,
        [location], undefined, { value: stat.value, limit }));
    }
  }

  const maxNeedleType = used[used.length - 1];
  if (trackCount !== null && maxNeedleType > trackCount) {
    issues.push(makeIssue(C.TRACKS_EXCEEDED, "error",
      `排针用到最大针型号 ${maxNeedleType}，需要至少 ${maxNeedleType} 个针道，机器只有 ${trackCount} 个。`,
      [], undefined, { maxNeedleType, trackCount }));
  }
  if (needleCount !== null && needleCount % needles !== 0) {
    issues.push(makeIssue(C.NEEDLE_COUNT_NOT_DIVISIBLE, "error",
      `总针数 ${needleCount} 不能被排针循环 ${needles} 整除，针筒一圈会有一处接缝。`,
      [], undefined, { needleCount, cycleNeedles: needles }));
  }
  if (feederCount !== null && feederCount % feeds !== 0) {
    issues.push(makeIssue(C.FEEDER_COUNT_NOT_DIVISIBLE, "error",
      `总路数 ${feederCount} 不能被三角循环 ${feeds} 整除。这项检查假设三角配置沿机器各路依次循环；软件的路与生产口如何对应仍待工艺确认。`,
      [], undefined, { feederCount, cycleFeeds: feeds }));
  }
  const unknown = [[trackCount, "针道数"], [needleCount, "总针数"], [feederCount, "总路数"]]
    .filter(([value]) => value === null)
    .map(([, label]) => label);
  if (unknown.length > 0) {
    const missing = [[trackCount, "trackCount"], [needleCount, "needleCount"], [feederCount, "feederCount"]]
      .filter(([value]) => value === null)
      .map(([, key]) => key);
    issues.push(makeIssue(C.MACHINE_VALUE_UNKNOWN, "info", `未检查：${unknown.join("、")}。`,
      [], undefined, { missing }));
  }

  return {
    valid: !issues.some(issue => issue.severity === "error"),
    cycle: { needles, feeds, tracksUsed: used.length, tracksDefined },
    issues,
    stats,
    skippedChecks,
  };
}
