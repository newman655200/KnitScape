import { resolveSingleJerseyOperations } from "../domain/singleJerseyMachine.js";
import { compileKnitGraph } from "../fabricForm/topology/knitGraph.js";
import { resolveYarnLengthInput } from "../domain/yarnLengthInput.js";

const SIZE_SOURCES = new Set(["measured", "processCardDerived", "machineEstimate", "userEntered", "yarnLengthDerived"]);

function inputError(code, message, details = {}) {
  return Object.assign(new RangeError(message), { code, ...details });
}

function readParameter(parameter, name, { size = false, fraction = false, unit } = {}) {
  if (!parameter || !Number.isFinite(parameter.value) || parameter.value <= 0 ||
      (fraction && parameter.value > 1)) {
    throw inputError("INVALID_GEOMETRY_PARAMETER", `${name} requires a finite positive value${fraction ? " <= 1" : ""}.`);
  }
  if (typeof parameter.source !== "string" || !parameter.source.trim() ||
      (size && !SIZE_SOURCES.has(parameter.source)) ||
      (size && (typeof parameter.description !== "string" || !parameter.description.trim()))) {
    throw inputError("INVALID_PARAMETER_SOURCE", `${name} requires its source${size ? " and description" : ""}.`);
  }
  return { ...parameter,
    unit: parameter.unit ?? unit,
    principle: parameter.principle ?? parameter.description ?? "Caller-supplied reference value; measurement or derivation method not supplied.",
    confidence: parameter.confidence ?? "Caller source label retained; not independently verified by this geometry module.",
    applicableState: parameter.applicableState ?? "FT-1 reference geometry input; no additional physical state inferred.",
  };
}

/** All nonidentity translations preserving actions and ordered yarn/length facts. */
export function findTranslationSymmetry(operations, feeds) {
  const n = operations.length, m = operations[0].length;
  const feedSignatures = feeds.map(feed => JSON.stringify(feed.yarns.map(yarn =>
    [yarn.yarnId, yarn.lengthInput])));
  const group = [];
  for (let deltaFeed = 0; deltaFeed < n; deltaFeed++) {
    for (let deltaNeedle = 0; deltaNeedle < m; deltaNeedle++) {
      if (deltaNeedle === 0 && deltaFeed === 0) continue;
      const equivalent = operations.every((row, feed) => {
        const otherFeed = (feed + deltaFeed) % n;
        return feedSignatures[feed] === feedSignatures[otherFeed] && row.every((operation, needle) =>
          operation === operations[otherFeed][(needle + deltaNeedle) % m]);
      });
      if (equivalent) group.push({ deltaNeedle, deltaFeed });
    }
  }
  return group;
}

/**
 * FT-1 input boundary. Quantities are explicit caller-supplied evidence records;
 * no physical parameter is inferred from preview defaults or library appearance.
 * Machine execution and topology remain owned by their existing pure functions.
 */
export function prepareStructureInput({ project, camProgram, needleArrangement, size, yarnParameters } = {}) {
  const cam = camProgram ?? project?.singleJerseyCamProgram;
  const arrangement = needleArrangement ?? project?.needleArrangement;
  const m = arrangement?.length, n = cam?.tracks?.[0]?.length;
  const operations = resolveSingleJerseyOperations(cam, arrangement, m, n);
  for (let needle = 0; needle < m; needle++) {
    if (!operations.some(row => row[needle] === "K")) {
      throw inputError("NEEDLE_WITHOUT_KNIT", `Needle ${needle + 1} has no K in the feed cycle.`, { needle });
    }
  }
  const graph = compileKnitGraph({ operations, m, n });
  const wpc = readParameter(size?.wpc, "size.wpc", { size: true, unit: "wales/cm" });
  const cpc = readParameter(size?.cpc, "size.cpc", { size: true, unit: "feeds/cm" });
  const w = 10 / wpc.value, c = 10 / cpc.value;
  const cell = { W: m * w, H: n * c, S: 0, m, n, w, c };
  if (![w, c, cell.W, cell.H].every(value => Number.isFinite(value) && value > 0)) {
    throw inputError("INVALID_GEOMETRY_PARAMETER", "The supplied densities must produce finite positive cell dimensions.");
  }
  const parameterRecords = {};
  const feeds = Array.from({ length: n }, (_, feed) => {
    const assignments = cam.feeds?.[feed]?.yarns;
    if (!Array.isArray(assignments) || assignments.length < 1 || assignments.length > 2) {
      throw inputError("UNSUPPORTED_FEED_YARNS", `Feed ${feed + 1} must have one or two assigned yarns.`, { feed });
    }
    const yarns = assignments.map((assignment, slot) => {
      const yarnId = assignment?.yarnId;
      if (typeof yarnId !== "string" || !yarnId) {
        throw inputError("INVALID_YARN_ID", `Feed ${feed + 1}, yarn ${slot + 1} needs a nonempty string yarnId.`, { feed, slot });
      }
      const source = yarnParameters?.[yarnId];
      const tex = readParameter(source?.tex, `yarnParameters[${yarnId}].tex`, { unit: "g/km" });
      const densityGPerCm3 = readParameter(source?.densityGPerCm3, `yarnParameters[${yarnId}].densityGPerCm3`, { unit: "g/cm^3" });
      const phi0 = readParameter(source?.phi0, `yarnParameters[${yarnId}].phi0`, { fraction: true, unit: "1" });
      const diameterMm = Math.sqrt(4 * tex.value / (Math.PI * densityGPerCm3.value * 1000)) / Math.sqrt(phi0.value);
      if (!Number.isFinite(diameterMm) || diameterMm <= 0) {
        throw inputError("INVALID_GEOMETRY_PARAMETER", `Yarn ${yarnId} does not produce a finite positive diameter.`);
      }
      parameterRecords[yarnId] = { tex, densityGPerCm3, phi0, diameter: {
        value: diameterMm, unit: "mm", source: "derived", confidence: "conditionalOnInputs",
        principle: "sqrt(4 * tex / (pi * densityGPerCm3 * 1000)) / sqrt(phi0)",
        applicableState: "FT-1 template geometry; not a measured diameter",
      } };
      const lengthInput = resolveYarnLengthInput(assignment);
      return {
        id: `feed-${feed}:${slot === 0 ? "main" : "plating"}:${yarnId}`,
        yarnId, feed, role: slot === 0 ? "main" : "plating", diameterMm, lengthInput,
        targetLengthMmPerNeedle: lengthInput.effectiveTargetLengthCmPer100Needles === null
          ? null : lengthInput.effectiveTargetLengthCmPer100Needles / 10,
        relaxedLengthMmPerNeedle: lengthInput.relaxedLengthCmPer100Needles === null
          ? null : lengthInput.relaxedLengthCmPer100Needles / 10,
      };
    });
    for (const yarn of yarns) yarn.mainRadiusMm = yarns[0].diameterMm / 2;
    return { feed, yarns };
  });
  return { cell, operations, graph, feeds, symmetryGroup: findTranslationSymmetry(operations, feeds), metadata: {
    model: "template geometry plus geometric relaxation; not mechanical equilibrium or physical prediction",
    units: { positions: "mm", wpc: "wales/cm", cpc: "feeds/cm", tex: "g/km", densityGPerCm3: "g/cm^3", phi0: "1" },
    size: { wpc, cpc }, yarnParameters: parameterRecords,
    sizeDerivation: "w=10/wpc; c=10/cpc; W=m*w; H=n*c; S=0",
    platingAssumption: "Feed yarn order defines main then plating; plating is placed on the technical back (negative z), including parallel placement assignments.",
    lengthUsage: "Existing resolveYarnLengthInput results are reported only, never imposed as geometry constraints.",
  } };
}
