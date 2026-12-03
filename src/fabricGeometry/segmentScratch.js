/** Reused typed storage; contexts are private to one synchronous relaxation. */
export function segmentScratch(ctx) {
  if (!ctx.segmentScratch) ctx.segmentScratch = {
    directions: new Float64Array(3 * ctx.count), midpoint: new Float64Array(3 * ctx.count),
    lengths: new Float64Array(ctx.count), lengthsXY: new Float64Array(ctx.count),
    endpoints: new Float64Array(3 * ctx.count),
  };
  return ctx.segmentScratch;
}

export function updateSegmentScratch(ctx, positions, xy = false) {
  const scratch = segmentScratch(ctx), { directions, midpoint, lengths, lengthsXY } = scratch;
  let maxLength = 0;
  for (let a = 0; a < ctx.count; a++) {
    const ai = 3 * a, bi = 3 * ctx.next[a];
    const dx = positions[bi] + ctx.nextX[a] - positions[ai];
    const dy = positions[bi + 1] - positions[ai + 1], dz = positions[bi + 2] - positions[ai + 2];
    directions[ai] = dx; directions[ai + 1] = dy; directions[ai + 2] = dz;
    // Preserve the original midpoint arithmetic (including x seam addition).
    midpoint[ai] = (positions[ai] + positions[bi] + ctx.nextX[a]) / 2;
    midpoint[ai + 1] = (positions[ai + 1] + positions[bi + 1]) / 2;
    midpoint[ai + 2] = (positions[ai + 2] + positions[bi + 2]) / 2;
    lengths[a] = Math.hypot(dx, dy, dz);
    if (xy) lengthsXY[a] = Math.hypot(dx, dy);
    maxLength = Math.max(maxLength, lengths[a]);
  }
  scratch.maxLength = maxLength;
  return scratch;
}

/** Dense mixed-radix integer keys, bounded to occupied coordinates (negative included).
 * Out-of-bounds queries must be skipped before keying, preventing radix aliases.
 */
export function midpointGrid(midpoint, count, range, dimensions) {
  const low = [Infinity, Infinity, Infinity], high = [-Infinity, -Infinity, -Infinity];
  for (let a = 0; a < count; a++) for (let k = 0; k < dimensions; k++) {
    const coordinate = Math.floor(midpoint[3 * a + k] / range);
    low[k] = Math.min(low[k], coordinate); high[k] = Math.max(high[k], coordinate);
  }
  if (dimensions === 2) low[2] = high[2] = 0;
  const sy = high[1] - low[1] + 1, sz = high[2] - low[2] + 1;
  if (!Number.isSafeInteger((high[0] - low[0] + 1) * sy * sz)) {
    throw new RangeError('Geometry grid exceeds the exact integer key range.');
  }
  const key = (x, y, z = 0) => ((x - low[0]) * sy + (y - low[1])) * sz + (z - low[2]);
  const buckets = new Map();
  for (let a = 0; a < count; a++) {
    const index = key(Math.floor(midpoint[3 * a] / range), Math.floor(midpoint[3 * a + 1] / range),
      dimensions === 3 ? Math.floor(midpoint[3 * a + 2] / range) : 0);
    let bucket = buckets.get(index);
    if (!bucket) { bucket = []; buckets.set(index, bucket); }
    bucket.push(a);
  }
  return { low, high, key, buckets };
}
