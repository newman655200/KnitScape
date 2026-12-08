import { prepareStructureInput } from './structureInput.js';
import { buildTemplateCenterlines } from './templateCenterlines.js';
import { relaxGeometry, evaluateGeometryContacts } from './relaxGeometry.js';
import { checkGeometry, checkTemplateIntent } from './geometryChecks.js';

export { prepareStructureInput, buildTemplateCenterlines, relaxGeometry, checkGeometry };

/** Pure crossing-order construction, with FT-1d segment separation and event checks. */
export function buildStructureGeometry(args, relax = relaxGeometry) {
  const options = args.options ?? {};
  const template = buildTemplateCenterlines(prepareStructureInput(args), options);
  const templateContact = evaluateGeometryContacts(template);
  const templateIntent = checkTemplateIntent(template);
  if (!templateIntent.pass) {
    return { ...template, template, checks: checkGeometry(template), report: {
      stopCondition: 'TEMPLATE_INTENT_FAILED', iterations: 0, templateContact,
      note: 'Review failed ordered material signatures; do not adjust the template constants.',
    } };
  }
  const attempts = [];
  function run(parameters) {
    const result = relax(template, { ...parameters, onStep: options.onStep, observerAttempt: attempts.length });
    attempts.push({ parameters: result.report.parameters, iterations: result.report.iterations,
      final: result.report.final, crossingTracking: result.report.crossingTracking,
      pointStep: result.report.pointStep, stability: result.report.stability,
      segmentContacts: result.report.segmentContacts, contactModel: result.report.contactModel });
    return result;
  }
  let result = run(options);
  const mainBending = result.report.parameters.kb === 2e-3;
  const legacyPointContact = Boolean(result.report.parameters.legacyPointContact);
  const referenceMetricsFailed = () => {
    const { final, segmentContacts } = result.report;
    return final.maxSegmentStrain > 0.08 || (legacyPointContact ? final.rhoMin < 0.90 :
      segmentContacts.relaxed.rhoSeg < 0.90 || segmentContacts.relaxed.rhoOwn < 0.90);
  };
  if (mainBending && result.report.crossingTracking.maxFlips > 0) {
    result = run({ ...result.report.parameters, kx: 400 });
  }
  let stopCondition = result.report.crossingTracking.maxFlips > 0 ? 'CROSSING_FLIPPED' : null;
  const referenceSize = Math.abs(template.cell.w - 10 / 22.6) < 1e-12 &&
    Math.abs(template.cell.c - 10 / 44.5) < 1e-12;
  if (!stopCondition && !legacyPointContact && !result.report.crossingTracking.eventExplanation?.pass) {
    stopCondition = 'UNEXPLAINED_CROSSING_EVENT';
  }
  const { yarnLengthAllowance } = result.report.parameters;
  if (!stopCondition && mainBending && referenceSize && !yarnLengthAllowance && referenceMetricsFailed()) {
    result = run({ ...result.report.parameters, lengthAllowance: 1.15 });
    if (result.report.crossingTracking.maxFlips > 0) stopCondition = 'CROSSING_FLIPPED';
    else if (!legacyPointContact && !result.report.crossingTracking.eventExplanation?.pass) {
      stopCondition = 'UNEXPLAINED_CROSSING_EVENT';
    } else if (referenceMetricsFailed()) {
      stopCondition = 'REFERENCE_METRICS_FAILED_AFTER_ALLOWANCE_RETRY';
    }
  }
  const checks = checkGeometry(template, result);
  if (!stopCondition && !checks.crossingTracking.finalVerification.pass) stopCondition = 'FINAL_CROSSING_ENUMERATION_MISMATCH';
  if (!stopCondition && !checks.stability.pass) stopCondition = 'SCALED_STEP_STABILITY_FAILED';
  if (!stopCondition && !checks.lastStepDisplacement.pass) stopCondition = 'LAST_STEP_DISPLACEMENT_EXCEEDED';
  return { ...result, template, checks, metadata: { ...result.metadata,
    lengthAllowance: result.report.parameters.lengthAllowance,
    ...(yarnLengthAllowance && { yarnLengthAllowance }),
    lengthAllowanceSource: 'FT-1b §3; dimensionless geometric rest-length multiplier applied to QP template segments',
  }, report: {
    ...result.report, attempts, templateContact, method: 'simultaneous', stopCondition,
  } };
}
