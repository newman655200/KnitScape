import assert from "node:assert/strict";
import fs from "node:fs";

const packageJSON = JSON.parse(fs.readFileSync("package.json", "utf8"));
assert.equal(
  packageJSON.scripts["validate:sim-wheel-performance"],
  "node scripts/validate-simulation-wheel-performance.mjs",
  "package.json must expose validate:sim-wheel-performance."
);

const pointerSource = fs.readFileSync(
  "src/events/simulationPointerInteraction.js",
  "utf8"
);
const simulationViewSource = fs.readFileSync(
  "src/components/runSimulation.js",
  "utf8"
);
const cssSource = fs.readFileSync("styles.css", "utf8");

assert.doesNotMatch(
  pointerSource,
  /zoomSimulationAtPoint\(/,
  "mouse-wheel zoom must not dispatch immediate simulation redraws."
);
assert.match(
  pointerSource,
  /SIM_WHEEL_IDLE_MS/,
  "mouse-wheel zoom must debounce the expensive redraw until wheel idle."
);
assert.match(
  pointerSource,
  /applyWheelPreviewTransform/,
  "mouse-wheel zoom must apply a lightweight CSS preview transform."
);
assert.match(
  pointerSource,
  /commitWheelPreviewZoom/,
  "mouse-wheel zoom must commit the final scale and pan after wheel idle."
);
assert.match(
  pointerSource,
  /e\.preventDefault\(\)/,
  "mouse-wheel zoom must prevent page-level scroll while previewing zoom."
);
// Match one machine wrapper so canvas ownership cannot be satisfied elsewhere.
const machineTransformGroup = simulationViewSource.match(
  /<div\b(?=[^>]*\bid="sim-after-transform-group")(?=[^>]*\bclass="sim-transform-group\b)[^>]*>(?:(?!<\/div>)[\s\S])*?<\/div>/
)?.[0] ?? "";
assert.match(
  machineTransformGroup,
  /<canvas\b[^>]*\bid="back-arranged"[\s\S]*<canvas\b[^>]*\bid="mid-arranged"[\s\S]*<canvas\b[^>]*\bid="front-arranged"/,
  "machine preview canvases must be wrapped in sim-after-transform-group with the sim-transform-group class."
);
assert.match(
  cssSource,
  /\.sim-transform-group\s*\{[^}]*\btransform-origin:\s*0\s+0\s*;/,
  "the shared simulation transform rule must anchor at 0 0 in the same CSS rule."
);
assert.match(
  cssSource,
  /transform-origin:\s*0 0/,
  "simulation preview transform must anchor at the top-left canvas origin."
);

console.log("PASS: simulation wheel zoom avoids immediate redraws.");
