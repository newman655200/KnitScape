import assert from "node:assert/strict";
import { findYarnTextureVRange } from "../src/yarnTexture/yarnTextureVRange.js";

  assert.equal(typeof findYarnTextureVRange, "function");
  function alphaImage(width, height, alpha) {
    const data = new Uint8ClampedArray(width * height * 4);
    for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
      data[(y * width + x) * 4 + 3] = alpha(x, y);
    }
    return { width, height, data };
  }
  for (const fixture of [alphaImage(16, 100, () => 255), alphaImage(16, 100, () => 64),
    alphaImage(16, 100, () => 0), alphaImage(16, 100, (_, y) => y >= 10 && y < 90 ? 255 : 0),
    alphaImage(16, 100, (x, y) => x < 4 && y >= 20 && y < 30 ? 255 : 0),
    alphaImage(16, 100, (_, y) => (y >= 20 && y < 25) || (y >= 30 && y < 35) ? 255 : 0)]) {
    assert.deepEqual(findYarnTextureVRange(fixture), [0, 1],
      "Opaque, empty, wide, local and multiple-band images must keep full V.");
  }
  const narrow = alphaImage(16, 100, (_, y) => y >= 20 && y < 30 ? 255 : 0);
  assert.deepEqual(findYarnTextureVRange(narrow), [.18, .32],
    "A horizontal scan keeps pixel margins and its asymmetric vertical position.");
  narrow.data[3] = 1;
  // An isolated low-alpha speck must not dictate scan width.
  assert.deepEqual(findYarnTextureVRange(narrow), [.18, .32]);
  assert.deepEqual(findYarnTextureVRange({ width: 0, height: 0, data: [] }), [0, 1]);
  assert.deepEqual(findYarnTextureVRange({ width: 2, height: 2, data: [] }), [0, 1]);

console.log("PASS: yarn scan V-range detection retains exact bounds and fallback behavior.");
