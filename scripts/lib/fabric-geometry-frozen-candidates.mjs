/** Frozen 49a1d57 broad phases, validation only; preserve traversal and arithmetic. */
function excluded(ctx, a, b, p, q) {
  if (q !== 0 || ctx.yarnIndex[a] !== ctx.yarnIndex[b]) return false;
  const yi = ctx.yarnIndex[a];
  return Math.abs(ctx.material[b] + ctx.rest[b] / 2 + p * ctx.totals[yi] -
    ctx.material[a] - ctx.rest[a] / 2) < ctx.localExclusion[yi];
}

/** Canonical pairs count each image interaction once, including own-feed plating. */
export function oldSegmentContactCandidates(ctx, positions, cap) {
  const midpoint = new Float64Array(3 * ctx.count), buckets = new Map();
  let maxLength = 0;
  for (let a = 0; a < ctx.count; a++) {
    const ai = 3 * a, bi = 3 * ctx.next[a];
    midpoint[ai] = (positions[ai] + positions[bi] + ctx.nextX[a]) / 2;
    midpoint[ai + 1] = (positions[ai + 1] + positions[bi + 1]) / 2;
    midpoint[ai + 2] = (positions[ai + 2] + positions[bi + 2]) / 2;
    maxLength = Math.max(maxLength, Math.hypot(positions[bi] + ctx.nextX[a] - positions[ai],
      positions[bi + 1] - positions[ai + 1], positions[bi + 2] - positions[ai + 2]));
  }
  const range = maxLength + ctx.maxDiameter + 2 * 10 * Math.sqrt(3) * cap + 0.02, range2 = range * range;
  for (let a = 0; a < ctx.count; a++) {
    const key = `${Math.floor(midpoint[3 * a] / range)},${Math.floor(midpoint[3 * a + 1] / range)},${Math.floor(midpoint[3 * a + 2] / range)}`;
    let bucket = buckets.get(key);
    if (!bucket) { bucket = []; buckets.set(key, bucket); }
    bucket.push(a);
  }
  const pairs = [];
  for (let q = -1; q <= 1; q++) for (let p = -1; p <= 1; p++) {
    for (let b = 0; b < ctx.count; b++) {
      const bx = midpoint[3 * b] + p * ctx.W, by = midpoint[3 * b + 1] + q * ctx.H, bz = midpoint[3 * b + 2];
      const ix = Math.floor(bx / range), iy = Math.floor(by / range), iz = Math.floor(bz / range);
      for (let x = ix - 1; x <= ix + 1; x++) for (let y = iy - 1; y <= iy + 1; y++) {
        for (let z = iz - 1; z <= iz + 1; z++) {
          const bucket = buckets.get(`${x},${y},${z}`);
          if (!bucket) continue;
          for (const a of bucket) {
            if (a > b || (a === b && !(q > 0 || (q === 0 && p > 0))) || excluded(ctx, a, b, p, q)) continue;
            const dx = midpoint[3 * a] - bx, dy = midpoint[3 * a + 1] - by, dz = midpoint[3 * a + 2] - bz;
            if (dx * dx + dy * dy + dz * dz <= range2) pairs.push(a, b, p, q);
          }
        }
      }
    }
  }
  return Int32Array.from(pairs);
}

function ownFeedPair(ctx, ya, yb) {
  const A = ctx.yarns[ya], B = ctx.yarns[yb];
  return A.feed === B.feed && ((A.role === "main" && B.role === "plating") ||
    (A.role === "plating" && B.role === "main"));
}

function allowedPair(ctx, a, b, p, q) {
  const ya = ctx.yarnIndex[a], yb = ctx.yarnIndex[b];
  if (ya > yb || (ya === yb && q <= 0)) return false;
  if (q !== 0 || !ownFeedPair(ctx, ya, yb)) return true;
  if (ctx.legacyPointContact) return false;
  const delta = ctx.materialMidpoint[b] + p * ctx.materialTotal[yb] - ctx.materialMidpoint[a];
  return Math.abs(delta) >= 6 * ctx.yarns[ya].mainRadiusMm;
}

/** Refresh every ten steps; the skin bounds both endpoints' intervening motion. */
export function oldCrossingCandidates(ctx, positions, cap) {
  const midpoint = new Float64Array(2 * ctx.count), buckets = new Map();
  let maxLength = 0;
  for (let a = 0; a < ctx.count; a++) {
    const ai = 3 * a, bi = 3 * ctx.next[a];
    midpoint[2 * a] = (positions[ai] + positions[bi] + ctx.nextX[a]) / 2;
    midpoint[2 * a + 1] = (positions[ai + 1] + positions[bi + 1]) / 2;
    maxLength = Math.max(maxLength, Math.hypot(positions[bi] + ctx.nextX[a] - positions[ai],
      positions[bi + 1] - positions[ai + 1], positions[bi + 2] - positions[ai + 2]));
  }
  const range = maxLength + 2 * 10 * Math.sqrt(3) * cap + 0.02, range2 = range * range;
  for (let a = 0; a < ctx.count; a++) {
    const key = `${Math.floor(midpoint[2 * a] / range)},${Math.floor(midpoint[2 * a + 1] / range)}`;
    let bucket = buckets.get(key);
    if (!bucket) { bucket = []; buckets.set(key, bucket); }
    bucket.push(a);
  }
  const pairs = [];
  for (let q = -1; q <= 1; q++) for (let p = -1; p <= 1; p++) {
    for (let b = 0; b < ctx.count; b++) {
      const bx = midpoint[2 * b] + p * ctx.W, by = midpoint[2 * b + 1] + q * ctx.H;
      const ix = Math.floor(bx / range), iy = Math.floor(by / range);
      for (let x = ix - 1; x <= ix + 1; x++) for (let y = iy - 1; y <= iy + 1; y++) {
        const bucket = buckets.get(`${x},${y}`);
        if (!bucket) continue;
        for (const a of bucket) {
          if (!allowedPair(ctx, a, b, p, q)) continue;
          const dx = midpoint[2 * a] - bx, dy = midpoint[2 * a + 1] - by;
          if (dx * dx + dy * dy <= range2) pairs.push(a, b, p, q);
        }
      }
    }
  }
  return Int32Array.from(pairs);
}

