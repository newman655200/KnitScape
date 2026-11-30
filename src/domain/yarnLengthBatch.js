import { normalizeYarnLengthFields, resolveYarnLengthInput, validateYarnLengthInput } from "./yarnLengthInput.js";

const reject = (reason, failedTargetIndex) => ({ ok: false, reason, updatedCount: 0,
  ...(failedTargetIndex === undefined ? {} : { failedTargetIndex }) });

// Selection-time locators can later gain assignmentId without changing the commit seam.
export function validateYarnLengthBatchTargets(camProgram, targets) {
  if (!Array.isArray(targets)) return reject("INVALID_TARGET");
  if (!targets.length) return reject("NO_TARGETS");
  const seen = new Set();
  const checked = [];
  let lengthInputMode;
  for (let index = 0; index < targets.length; index++) {
    const target = targets[index];
    if (!target || typeof target !== "object" || Array.isArray(target) ||
      !Number.isInteger(target.feedIndex) || target.feedIndex < 0 ||
      !Number.isInteger(target.yarnIndex) || target.yarnIndex < 0 ||
      !((typeof target.yarnId === "string" && target.yarnId.trim()) ||
        (Number.isInteger(target.yarnId) && target.yarnId >= 0))) return reject("INVALID_TARGET", index);
    const key = `${target.feedIndex}:${target.yarnIndex}`;
    if (seen.has(key)) return reject("DUPLICATE_TARGET", index);
    seen.add(key);
    const feed = Array.isArray(camProgram?.feeds) ? camProgram.feeds[target.feedIndex] : null;
    const yarn = Array.isArray(feed?.yarns) ? feed.yarns[target.yarnIndex] : null;
    if (!yarn || yarn.yarnId !== target.yarnId) return reject("STALE_TARGET", index);
    try {
      normalizeYarnLengthFields(yarn);
    } catch {
      return reject("TARGET_NOT_EDITABLE", index);
    }
    const mode = resolveYarnLengthInput(yarn).lengthInputMode;
    if (Object.hasOwn(target, "lengthInputMode") && target.lengthInputMode !== mode) {
      return reject("STALE_LENGTH_INPUT_MODE", index);
    }
    if (lengthInputMode !== undefined && lengthInputMode !== mode) return reject("MIXED_LENGTH_INPUT_MODES", index);
    lengthInputMode = mode;
    checked.push({ feedIndex: target.feedIndex, yarnIndex: target.yarnIndex, yarnId: target.yarnId });
  }
  return { ok: true, targets: checked, lengthInputMode };
}

export function validateYarnLengthBatchSelection(camProgram, selection, currentStructureRevision) {
  if (!Number.isSafeInteger(selection?.structureRevision) || selection.structureRevision < 0 ||
    !Number.isSafeInteger(currentStructureRevision) || selection.structureRevision !== currentStructureRevision) {
    return reject("STALE_ASSIGNMENT_STRUCTURE");
  }
  return validateYarnLengthBatchTargets(camProgram, selection.targets);
}

export function preflightYarnLengthBatch(camProgram, selection, value, currentStructureRevision) {
  const targets = validateYarnLengthBatchSelection(camProgram, selection, currentStructureRevision);
  if (!targets.ok) return targets;
  const validation = validateYarnLengthInput(value);
  if (!validation.ok) return reject(validation.reason);
  if (targets.lengthInputMode === "relaxedWithDraft") {
    for (const [index, target] of targets.targets.entries()) {
      const yarn = camProgram.feeds[target.feedIndex].yarns[target.yarnIndex];
      const resolved = resolveYarnLengthInput({ ...yarn, relaxedLengthCmPer100Needles: validation.value });
      if (resolved.draftRatio !== null && resolved.effectiveTargetLengthCmPer100Needles === null) {
        return reject("INVALID_EFFECTIVE_YARN_LENGTH", index);
      }
    }
  }
  return { ...targets, value: validation.value };
}

function selectedFeeds(camProgram, feedIndices) {
  if (!Array.isArray(feedIndices) || !feedIndices.length) return { ok: false, reason: "NO_FEEDS" };
  const indices = [...feedIndices];
  const feedCount = camProgram?.tracks?.[0]?.length ?? 0;
  if (indices.some(index => !Number.isSafeInteger(index) || index < 0 || index >= feedCount ||
    !Array.isArray(camProgram?.feeds?.[index]?.yarns))) {
    return { ok: false, reason: "INVALID_FEED" };
  }
  return { ok: true, feedIndices: [...new Set(indices)].sort((a, b) => a - b) };
}

function lengthSnapshot(yarn) {
  const input = resolveYarnLengthInput(yarn);
  return { lengthInputMode: input.lengthInputMode, directTarget: input.directTargetLengthCmPer100Needles,
    relaxedLength: input.relaxedLengthCmPer100Needles, draftRatio: input.draftRatio,
    effectiveTarget: input.effectiveTargetLengthCmPer100Needles };
}

function summarizeCurrent(values) {
  // Zero is the legacy direct-target unset marker, never a target to prefill.
  const current = values.map(value => value > 0 ? value : null);
  if (current.every(value => value === null)) return { state: "unset" };
  if (current.every(value => value === current[0])) return { state: "same", value: current[0] };
  return { state: "mixed" };
}

export function listYarnLengthBatchChoices(camProgram, feedIndices) {
  const selection = selectedFeeds(camProgram, feedIndices);
  if (!selection.ok) return [];
  const choices = new Map();
  for (const feedIndex of selection.feedIndices) {
    camProgram.feeds[feedIndex].yarns.forEach((yarn, yarnIndex) => {
      if (!choices.has(yarn.yarnId)) choices.set(yarn.yarnId, { yarnId: yarn.yarnId, feedIndices: [], slots: [] });
      const choice = choices.get(yarn.yarnId);
      if (!choice.feedIndices.includes(feedIndex)) choice.feedIndices.push(feedIndex);
      choice.slots.push({ feedIndex, yarnIndex });
    });
  }
  return [...choices.values()].map(choice => {
    const inputs = choice.slots.map(({ feedIndex, yarnIndex }) => lengthSnapshot(camProgram.feeds[feedIndex].yarns[yarnIndex]));
    const modes = new Set(inputs.map(input => input.lengthInputMode));
    return { ...choice, lengthInputMode: modes.size === 1 ? inputs[0].lengthInputMode : "MIXED",
      current: Object.fromEntries(["directTarget", "relaxedLength", "draftRatio"]
        .map(field => [field, summarizeCurrent(inputs.map(input => input[field]))])) };
  });
}

export function planYarnLengthBatchByFeeds(camProgram, request, currentStructureRevision) {
  if (!Number.isSafeInteger(request?.structureRevision) || request.structureRevision < 0 ||
    !Number.isSafeInteger(currentStructureRevision) || request.structureRevision !== currentStructureRevision) {
    return { ok: false, reason: "STALE_ASSIGNMENT_STRUCTURE" };
  }
  const selection = selectedFeeds(camProgram, request.feedIndices);
  if (!selection.ok) return selection;
  const choice = listYarnLengthBatchChoices(camProgram, selection.feedIndices).find(item => item.yarnId === request.yarnId);
  if (!choice) return { ok: false, reason: "YARN_NOT_IN_FEEDS" };
  const mode = request.lengthInputMode;
  if (mode !== "directTarget" && mode !== "relaxedWithDraft") return { ok: false, reason: "INVALID_LENGTH_INPUT_MODE" };
  const length = validateYarnLengthInput(mode === "directTarget" ? request.targetLength : request.relaxedLength);
  if (!length.ok) return { ok: false, reason: "INVALID_YARN_LENGTH" };
  const next = { lengthInputMode: mode };
  if (mode === "directTarget") next.yarnLengthCmPer100Needles = length.value;
  else {
    const draft = validateYarnLengthInput(request.draftRatio);
    if (!draft.ok) return { ok: false, reason: "INVALID_DRAFT_RATIO" };
    next.relaxedLengthCmPer100Needles = length.value;
    next.draftRatio = draft.value;
  }
  const after = lengthSnapshot(next);
  if (after.effectiveTarget === null) return { ok: false, reason: "INVALID_EFFECTIVE_YARN_LENGTH" };
  return { ok: true, changes: choice.slots.map(({ feedIndex, yarnIndex }) => ({ feedIndex, yarnIndex,
    before: lengthSnapshot(camProgram.feeds[feedIndex].yarns[yarnIndex]), after: { ...after } })) };
}
