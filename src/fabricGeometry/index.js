import { prepareStructureInput } from './structureInput.js';
import { buildTemplateCenterlines } from './templateCenterlines.js';
import { relaxGeometry, evaluateGeometryContacts } from './relaxGeometry.js';
import { checkGeometry, checkTemplateIntent, checkCrossingInvariant } from './geometryChecks.js';

export { prepareStructureInput, buildTemplateCenterlines, relaxGeometry, checkGeometry };

/** Pure, deterministic FT-1 construction. Callers measure elapsed wall time.
 * A failed topology check is returned as a stop condition, never silently fixed
 * by changing the acceptance thresholds. The prescribed one half-step retry
 * always restarts from the same template.
 */
export function buildStructureGeometry(args) {
  const options = args.options ?? {};
  const template = buildTemplateCenterlines(prepareStructureInput(args), options);
  const templateContact = evaluateGeometryContacts(template);
  const templateIntent = checkTemplateIntent(template);
  if (!templateIntent.pass) {
    return { ...template, template, checks: checkGeometry(template), report: {
      stopCondition: 'TEMPLATE_INTENT_FAILED', iterations: 0, templateContact,
      note: 'Review template constants and detailed failed loop crossings before proceeding.',
    } };
  }
  let result = relaxGeometry(template, options);
  let invariant = checkCrossingInvariant(template, result);
  const attempts = [{ stepCap: result.report.parameters.stepCap, report: result.report, invariant }];
  if (!invariant.pass) {
    result = relaxGeometry(template, { ...options, stepCap: (options.stepCap ?? 0.002) / 2 });
    invariant = checkCrossingInvariant(template, result);
    attempts.push({ stepCap: result.report.parameters.stepCap, report: result.report, invariant });
  }
  return { ...result, template, checks: checkGeometry(template, result), report: {
    ...result.report, attempts, templateContact, method: 'simultaneous',
    stopCondition: invariant.pass ? null : 'CROSSING_INVARIANT_CHANGED_AFTER_HALF_STEP_RETRY',
  } };
}
