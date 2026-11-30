export const DEFAULT_KNITTABILITY_SETTINGS = Object.freeze({
  machine: Object.freeze({ trackCount: null, needleCount: null, feederCount: null }),
  limits: Object.freeze({ maxConsecutiveTucks: null, maxHeldCourses: null, maxFloatNeedles: null }),
});

// These optional checks have no assumed machine values or process limits.
export function normalizeKnittabilitySettings(value) {
  if (value === undefined) return structuredClone(DEFAULT_KNITTABILITY_SETTINGS);
  const isObject = item => item !== null && typeof item === "object" && !Array.isArray(item);
  if (!isObject(value)) throw new TypeError("knittabilitySettings must be an object.");
  return Object.fromEntries(Object.entries(DEFAULT_KNITTABILITY_SETTINGS).map(([group, fields]) => {
    if (!isObject(value[group])) throw new TypeError(`knittabilitySettings.${group} must be an object.`);
    return [group, Object.fromEntries(Object.keys(fields).map(key => {
      const entry = value[group][key];
      if (entry !== null && (!Number.isSafeInteger(entry) || entry <= 0)) {
        throw new TypeError(`knittabilitySettings.${group}.${key} must be null or a positive safe integer.`);
      }
      return [key, entry];
    }))];
  }));
}
