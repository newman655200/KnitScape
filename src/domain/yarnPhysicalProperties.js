// Bake-only metadata. Density is g/cm³; packing fraction is dimensionless.
// Source: FT3_1B_FORMAT_YARN_PROPS_TASK §3.2. Category lookup is an assumption
// with unmeasured confidence, applicable only to future bake preparation;
// user-supplied values carry no claim about their measurement method/state.
const CATEGORY_DENSITY = Object.freeze({ N: 1.14, T: 1.38, CD: 1.38, OP: 1.21 });
const positive = value => Number.isFinite(value) && value > 0;

export function normalizeYarnPhysicalProperties(yarn) {
  const properties = {};
  if (Object.hasOwn(yarn, "linearDensity")) {
    const density = yarn.linearDensity;
    if (!density || typeof density !== "object" || Array.isArray(density) ||
      !positive(density.value) || !["tex", "denier"].includes(density.unit)) {
      throw new TypeError("Yarn linearDensity must contain a positive finite value and tex or denier unit.");
    }
    properties.linearDensity = { value: density.value, unit: density.unit };
  }
  if (Object.hasOwn(yarn, "fiberDensity")) {
    if (!positive(yarn.fiberDensity)) throw new TypeError("Yarn fiberDensity must be a positive finite number.");
    properties.fiberDensity = yarn.fiberDensity;
  }
  if (Object.hasOwn(yarn, "packingFraction")) {
    if (!positive(yarn.packingFraction) || yarn.packingFraction > 1) {
      throw new TypeError("Yarn packingFraction must be a finite number in (0, 1].");
    }
    properties.packingFraction = yarn.packingFraction;
  }
  return properties;
}

export function resolveYarnPhysicalProperties(yarn = {}) {
  const properties = normalizeYarnPhysicalProperties(yarn);
  const density = CATEGORY_DENSITY[yarn.category] ?? null;
  const resolved = (value, fallback) => value !== undefined ? { value, source: "user" }
    : fallback !== null ? { value: fallback, source: "assumedDefault" } : { value: null, source: "missing" };
  return {
    tex: properties.linearDensity ? {
      value: properties.linearDensity.value / (properties.linearDensity.unit === "denier" ? 9 : 1), source: "user",
    } : { value: null, source: "missing" },
    fiberDensity: resolved(properties.fiberDensity, density),
    packingFraction: resolved(properties.packingFraction, yarn.category === "OP" ? 1 : 0.5),
  };
}
