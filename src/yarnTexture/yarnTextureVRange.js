// Scan padding is a display concern, not a measurement of yarn diameter.
export function findYarnTextureVRange({ width, height, data }) {
  if (!(width > 0 && height > 0) || data.length !== width * height * 4) return [0, 1];
  const rows = new Float64Array(height);
  const columns = new Uint8Array(width);
  let total = 0;
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const alpha = data[(y * width + x) * 4 + 3];
    rows[y] += alpha;
    total += alpha;
    if (alpha >= 8) columns[x] = 1;
  }
  if (!total || columns.reduce((sum, value) => sum + value, 0) < width * 0.9) return [0, 1];
  const significant = rows.reduce((max, value) => Math.max(max, value), 0) * 0.01;
  let bands = 0, inBand = false;
  for (const mass of rows) {
    const active = mass >= significant;
    if (active && !inBand) bands++;
    inBand = active;
  }
  if (bands !== 1) return [0, 1];

  // Keep 99.9% of alpha mass, then pad both sides for soft edges and fuzz.
  const tail = total * 0.0005;
  let start = 0, end = height, mass = 0;
  while (start < end && mass + rows[start] <= tail) mass += rows[start++];
  mass = 0;
  while (end > start && mass + rows[end - 1] <= tail) mass += rows[--end];
  const margin = Math.max(2, Math.ceil((end - start) * 0.1));
  start = Math.max(0, start - margin);
  end = Math.min(height, end + margin);
  if (start === 0 || end === height || end - start >= height * 0.5) return [0, 1];
  return [start / height, end / height];
}
