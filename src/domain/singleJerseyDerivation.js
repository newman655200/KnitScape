import { resolveSingleJerseyOperations } from "./singleJerseyMachine.js";
import { checkSingleJerseyKnittability } from "./singleJerseyKnittability.js";

export const DERIVATION_REASON_CODES = Object.freeze({
  CURRENT_MACHINE_INVALID: "CURRENT_MACHINE_INVALID",
  ARRANGEMENT_CONFLICT: "ARRANGEMENT_CONFLICT",
});

function columnsOf(rows) {
  return Array.from({ length: rows[0].length }, (_, x) => rows.map(row => row[x]).join(""));
}

// KMP prefix function. The final copy of the repeat can be incomplete.
function period(sequence) {
  const prefix = new Array(sequence.length).fill(0);
  for (let i = 1; i < sequence.length; i++) {
    let j = prefix[i - 1];
    while (j > 0 && sequence[i] !== sequence[j]) j = prefix[j - 1];
    if (sequence[i] === sequence[j]) j++;
    prefix[i] = j;
  }
  return sequence.length - prefix[sequence.length - 1];
}

/**
 * Find the shortest independent repeats across needles and feeds, including
 * partial repeats at either edge. The tile starts at the first feed and needle.
 * @param {string[]} pattern One row per feed, one K/T/M per needle.
 * @returns {{periodNeedles: number, periodFeeds: number, tile: string[]}}
 * @throws {TypeError} For an empty, ragged or non-K/T/M pattern.
 */
export function findPatternPeriod(pattern) {
  if (!Array.isArray(pattern) || !pattern[0]?.length) throw new TypeError("pattern");
  for (const row of pattern) {
    if (typeof row !== "string" || row.length !== pattern[0].length || /[^KTM]/.test(row)) {
      throw new TypeError("pattern");
    }
  }
  const periodNeedles = period(columnsOf(pattern));
  const periodFeeds = period(pattern);
  const tile = pattern.slice(0, periodFeeds).map(row => row.slice(0, periodNeedles));
  return { periodNeedles, periodFeeds, tile };
}

function numberColumns(columns) {
  const types = new Map();
  return columns.map(column => {
    if (!types.has(column)) types.set(column, types.size + 1);
    return types.get(column);
  });
}

function lcm(a, b) {
  const product = a * b;
  while (b) [a, b] = [b, a % b];
  return product / a;
}

// Compare each occurrence with the first of its type over the joint cycle.
// Only shift zero contributes diagnostics, and only if every shift fails.
function align(arrangement, columns) {
  const length = lcm(arrangement.length, columns.length);
  const conflicts = [];
  for (let shift = 0; shift < arrangement.length; shift++) {
    const firstByType = new Map();
    let matched = true;
    for (let x = 0; x < length; x++) {
      const needleType = arrangement[x % arrangement.length];
      const column = columns[((x - shift) % columns.length + columns.length) % columns.length];
      const prior = firstByType.get(needleType);
      if (!prior) {
        firstByType.set(needleType, { x, column });
      } else if (prior.column !== column) {
        matched = false;
        if (shift !== 0) break;
        let f = 0;
        while (prior.column[f] === column[f]) f++;
        conflicts.push({ needleType, needles: [prior.x + 1, x + 1], feed: f + 1 });
        if (conflicts.length === 20) break;
      }
    }
    if (matched) return { shift, firstByType };
  }
  return { conflicts };
}

function countChanges(tracks, previous) {
  if (tracks.length !== previous?.length) return null;
  let changes = 0;
  for (const [t, row] of tracks.entries()) {
    if (row.length !== previous[t]?.length) return null;
    for (let f = 0; f < row.length; f++) {
      if (row[f] !== previous[t][f]) changes++;
    }
  }
  return changes;
}

function checkRoundTrip(tracks, arrangement, shift, tile, pattern) {
  const width = pattern[0].length;
  const operations = resolveSingleJerseyOperations({ tracks }, arrangement, width, pattern.length);
  for (const [f, row] of operations.entries()) {
    const expected = tile[f % tile.length];
    const offset = shift % expected.length;
    for (let x = 0; x < width; x++) {
      if (row[x] !== expected[(x + expected.length - offset) % expected.length]) {
        throw new Error(`DERIVATION_ROUND_TRIP[${f}][${x}]`);
      }
    }
  }
}

function rejected(id, code, details) {
  return {
    id, needleArrangement: null, tracks: null, shift: null, changedCamCells: null,
    reasons: [{ code, details }], knittability: null, feasible: false, alsoMatches: [],
  };
}

/**
 * @typedef {Array<Array<"K"|"T"|"M">>} Tracks
 * @typedef {{needleType: number, needles: [number, number], feed: number}} Conflict
 * @typedef {{code: "CURRENT_MACHINE_INVALID", details: {message: string}} |
 *   {code: "ARRANGEMENT_CONFLICT", details: {conflicts: Conflict[]}}} Reason
 * @typedef {{id: "keepArrangement"|"newArrangement", needleArrangement: number[]|null,
 *   tracks: Tracks|null, shift: number|null, changedCamCells: number|null, reasons: Reason[],
 *   knittability: ReturnType<typeof checkSingleJerseyKnittability>|null,
 *   feasible: boolean, alsoMatches: string[]}} Plan
 */

/**
 * Derive machine settings without changing the pattern or current settings.
 * Both plans keep the existing feed count if divisible by periodFeeds, else
 * use periodFeeds. feedCountChanged compares with an existing cam only.
 * feedSource maps each new feed to a zero-based old feed cyclically, or is
 * null when no previous feeds exist. No yarn assignments are written.
 *
 * A nonempty current arrangement is tried first. shift is the smallest
 * nonnegative offset such that machine needle x uses tile column x - shift
 * cyclically. Unused tracks repeat their previous row or default to K.
 * The new arrangement numbers distinct tile columns in first-seen order,
 * starting at 1, with shift 0. Equal arrangements, tracks and shifts merge
 * into the first plan with "newArrangement" in alsoMatches.
 *
 * tracks are indexed by needle type minus one, then feed. changedCamCells
 * counts unequal operations only for equal dimensions, otherwise null.
 * A failed derivation has null settings, shift, change count and knittability.
 * reasons reports the original resolver message or up to 20 shift-zero
 * conflicts (1-based needles and first differing feed). Otherwise reasons
 * is empty and knittability is the complete checker result, even for invalid
 * fabric or machine constraints. feasible requires both derivation and validity.
 *
 * @param {object} input
 * @param {string[]} input.pattern See findPatternPeriod.
 * @param {{needleArrangement: number[], camProgram: {tracks: Tracks}|null}|null} [input.current]
 * @param {{trackCount?: number|null, needleCount?: number|null, feederCount?: number|null}|null} [input.machine]
 * @param {{maxConsecutiveTucks?: number|null, maxHeldCourses?: number|null, maxFloatNeedles?: number|null}|null} [input.limits]
 * @returns {{periodNeedles: number, periodFeeds: number, tile: string[], feedCount: number,
 *   feedCountChanged: boolean, feedSource: number[]|null, plans: Plan[]}}
 * @throws {TypeError} For an invalid pattern.
 * @throws {Error} If a derived plan fails to reproduce the shifted tile over the full input.
 */
export function deriveSingleJerseyMachineSettings({ pattern, current, machine, limits }) {
  const repeat = findPatternPeriod(pattern);
  const { tile, periodFeeds } = repeat;
  const columns = columnsOf(tile);
  const arrangement = current?.needleArrangement ?? [];
  const cam = current?.camProgram;
  const oldFeeds = cam?.tracks?.[0]?.length;
  const feedCount = oldFeeds && oldFeeds % periodFeeds === 0 ? oldFeeds : periodFeeds;
  const feedCountChanged = cam != null && feedCount !== oldFeeds;
  const feedSource = oldFeeds ? Array.from({ length: feedCount }, (_, f) => f % oldFeeds) : null;

  function makePlan(id, needleArrangement) {
    const keep = id === "keepArrangement";
    if (keep && cam != null) {
      try {
        resolveSingleJerseyOperations(cam, needleArrangement, needleArrangement.length, oldFeeds);
      } catch (error) {
        return rejected(id, DERIVATION_REASON_CODES.CURRENT_MACHINE_INVALID, { message: error.message });
      }
    }
    const { shift, firstByType, conflicts } = align(needleArrangement, columns);
    if (conflicts) return rejected(id, DERIVATION_REASON_CODES.ARRANGEMENT_CONFLICT, { conflicts });

    const retained = keep && cam ? cam.tracks : [];
    const trackCount = needleArrangement.reduce((n, type) => Math.max(n, type), retained.length);
    const tracks = Array.from({ length: trackCount }, (_, t) => {
      const source = firstByType.get(t + 1)?.column ?? retained[t] ?? "K";
      return Array.from({ length: feedCount }, (_, f) => source[f % source.length]);
    });
    checkRoundTrip(tracks, needleArrangement, shift, tile, pattern);
    const knittability = checkSingleJerseyKnittability({
      camProgram: { tracks }, needleArrangement, machine, limits,
    });
    return {
      id, needleArrangement, tracks, shift, changedCamCells: countChanges(tracks, cam?.tracks),
      reasons: [], knittability, feasible: knittability.valid, alsoMatches: [],
    };
  }

  const plans = [];
  if (arrangement.length) plans.push(makePlan("keepArrangement", [...arrangement]));
  const next = makePlan("newArrangement", numberColumns(columns));
  const keep = plans[0];
  if (keep?.shift === next.shift &&
      keep.needleArrangement.length === next.needleArrangement.length &&
      keep.needleArrangement.every((type, i) => type === next.needleArrangement[i]) &&
      countChanges(keep.tracks, next.tracks) === 0) {
    keep.alsoMatches.push(next.id);
  } else {
    plans.push(next);
  }
  return { ...repeat, feedCount, feedCountChanged, feedSource, plans };
}
