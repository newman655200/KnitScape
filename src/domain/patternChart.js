import { deriveSingleJerseyMachineSettings } from "./singleJerseyDerivation.js";
import { resolveSingleJerseyOperations } from "./singleJerseyMachine.js";

const MAX_SIZE = 48;

export function normalizePatternChart(value) {
  if (value == null) return null;
  const { rows, firstFeedAtBottom } = value;
  if (Array.isArray(value) || !Array.isArray(rows) || !rows.length || rows.length > MAX_SIZE ||
      typeof firstFeedAtBottom !== "boolean") {
    throw new TypeError("Invalid patternChart.");
  }
  for (const row of rows) {
    if (typeof row !== "string" || !row.length || row.length > MAX_SIZE ||
        row.length !== rows[0].length || /[^KTM]/.test(row)) {
      throw new TypeError("Invalid patternChart.rows.");
    }
  }
  return { rows: [...rows], firstFeedAtBottom };
}

// An invalid current machine can still be replaced by a new arrangement.
// M2-1 reports the original validation error in the rejected keep plan.
function currentOperations(camProgram, needleArrangement, width, feeds) {
  if (!camProgram || !needleArrangement?.length) return null;
  try {
    return resolveSingleJerseyOperations(camProgram, needleArrangement, width, feeds);
  } catch (error) {
    if (error instanceof TypeError || error instanceof RangeError) return null;
    throw error;
  }
}

export function patternChartFromMachine({ camProgram, needleArrangement, firstFeedAtBottom = true }) {
  if (!camProgram || !needleArrangement?.length) return null;
  // Smallest multiple of 8 containing whole repeats, capped at the chart limit.
  let width = 8;
  while (width < MAX_SIZE && width % needleArrangement.length) width += 8;
  const feeds = Math.min(MAX_SIZE, camProgram.tracks?.[0]?.length);
  const operations = currentOperations(camProgram, needleArrangement, width, feeds);
  return operations && { rows: operations.map(row => row.join("")), firstFeedAtBottom };
}

function compareChart(rows, camProgram, needleArrangement) {
  const length = needleArrangement?.length;
  const cycle = currentOperations(camProgram, needleArrangement, length, rows.length);
  if (!cycle) return null;
  let differentCells = Infinity;
  let shift = 0;
  for (let s = 0; s < length && differentCells > 0; s++) {
    let count = 0;
    for (let r = 0; r < rows.length; r++) {
      for (let c = 0; c < rows[r].length; c++) {
        if (rows[r][c] !== cycle[r][(c + s) % length]) count++;
      }
    }
    if (count < differentCells) {
      differentCells = count;
      shift = s;
    }
  }
  return { sameAsMachine: differentCells === 0, differentCells, shift };
}

// Unlike the chart comparison, applying a plan writes the exact needle sequence.
export function comparePatternChartPlan(plan, needleArrangement) {
  const written = plan.writtenArrangement;
  const sameArrangement = written != null && written.length === needleArrangement?.length &&
    written.every((type, i) => type === needleArrangement[i]);
  return { sameArrangement, sameAsMachine: sameArrangement && plan.changedCamCells === 0 };
}

export function planPatternChart({ chart, needleArrangement, camProgram, knittabilitySettings }) {
  const { periodNeedles, periodFeeds, feedCount, feedCountChanged, feedSource, plans } =
    deriveSingleJerseyMachineSettings({
      pattern: chart.rows,
      current: { needleArrangement, camProgram: camProgram && { tracks: camProgram.tracks } },
      machine: knittabilitySettings?.machine,
      limits: knittabilitySettings?.limits,
    });
  // M2-1 orders keep before new and merges identical solutions.
  const recommended = plans.find(plan => plan.feasible);
  return {
    periodNeedles, periodFeeds, feedCount, feedCountChanged, feedSource,
    comparison: compareChart(chart.rows, camProgram, needleArrangement),
    plans: plans.map(({ knittability, ...plan }) => {
      const arrangement = plan.needleArrangement;
      return {
        ...plan,
        writtenArrangement: arrangement?.length === 1 ? Array(4).fill(arrangement[0]) : arrangement,
        issues: knittability?.issues ?? [],
        recommended: plan.id === recommended?.id,
      };
    }),
  };
}
