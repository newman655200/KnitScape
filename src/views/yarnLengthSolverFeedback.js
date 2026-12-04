import { resolveYarnLengthInput } from "../domain/yarnLengthInput.js";

// Presentation joins current project facts to current results by assignment slot.
// Missing results never inherit the status of another Yarn on the same Feed.
export function getYarnLengthFeedbackRows(state) {
  return (state.singleJerseyCamProgram?.feeds ?? []).flatMap((feed, feedIndex) =>
    (feed.yarns ?? []).map((yarn, yarnIndex) => {
      const lengthInput = resolveYarnLengthInput(yarn);
      const target = lengthInput.effectiveTargetLengthCmPer100Needles;
      const result = target === null ? null : (state.yarnLengthSolverResults ?? []).find(candidate =>
        candidate.feedIndex === feedIndex && candidate.yarnIndex === yarnIndex &&
        candidate.targetLengthCmPer100Needles === target &&
        (candidate.lengthInput
          ? candidate.lengthInput.inputSignature === lengthInput.inputSignature
          : lengthInput.lengthInputMode === "directTarget"));
      return { feedIndex, yarnIndex, lengthInput, target, result: result ?? null };
    })
  );
}

