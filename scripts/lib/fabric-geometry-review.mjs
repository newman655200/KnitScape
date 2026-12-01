import { readFile } from 'node:fs/promises';
import { ZipReader, Uint8ArrayReader, TextWriter } from '@zip.js/zip.js';
import { encodePng } from '../../src/fabricTexture/png.js';

// The existing package readers use project.json from the ZIP. Rendering does
// not need texture assets or the application's DOM-dependent import pipeline.
export async function readGeometryProject(file) {
  const bytes = await readFile(file);
  if (String(file).endsWith('.json')) return JSON.parse(bytes.toString('utf8'));
  const zip = new ZipReader(new Uint8ArrayReader(bytes), { useWebWorkers: false });
  try {
    const entry = (await zip.getEntries()).find(item => item.filename === 'project.json');
    if (!entry) throw new Error('Project package has no project.json.');
    return JSON.parse(await entry.getData(new TextWriter(), { checkSignature: true }));
  } finally { await zip.close(); }
}

const parameter = (value, source, description) => ({ value, source, description });
export function sopGeometryParameters(project) {
  const yarnParameters = {};
  for (const feed of project.singleJerseyCamProgram.feeds) {
    feed.yarns.forEach((assignment, index) => {
      const id = assignment.yarnId;
      yarnParameters[id] = index === 0 ? {
        tex: parameter(8, 'INFERRED', 'SOP N6/W(6040), inferred from mass ratio; not measured'),
        densityGPerCm3: parameter(1.202415459, 'ASSUMPTION', 'ALGORITHM_DESIGN §10.4 SOP reference density'),
        phi0: parameter(0.5, 'ASSUMPTION', 'FT-1 reference packing fraction'),
      } : {
        tex: parameter(2.22, 'FACT', 'SOP spandex 20D converted to tex, FT-1 rounded value'),
        densityGPerCm3: parameter(1.21, 'ASSUMPTION', 'FT-1 reference spandex density'),
        phi0: parameter(1, 'ASSUMPTION', 'FT-1 solid spandex reference'),
      };
    });
  }
  return yarnParameters;
}

export function referenceGeometrySize(loose = false) {
  return {
    wpc: parameter(loose ? 10 / 0.794 : 22.6, loose ? 'userEntered' : 'processCardDerived',
      loose ? 'FT-1 loose geometry: exact wale pitch 0.794 mm (12.594 is rounded)' : 'SOP process-card-derived 22.6 wales/cm; not measured'),
    cpc: parameter(loose ? 10 / 0.45 : 44.5, loose ? 'userEntered' : 'processCardDerived',
      loose ? 'FT-1 loose geometry: exact feed pitch 0.45 mm (22.222 is rounded)' : 'SOP process-card-derived 44.5 feeds/cm; not measured'),
  };
}

export function allKGeometryInput() {
  return {
    camProgram: { tracks: [['K']], feeds: [{ yarns: [{ yarnId: 'all-k-main', yarnLengthCmPer100Needles: 28.4 }] }] },
    needleArrangement: [1],
    size: {
      wpc: parameter(13.23, 'userEntered', 'FT-1 all-K fixture; T1 reference'),
      cpc: parameter(20.01, 'userEntered', 'FT-1 all-K fixture; T1 reference'),
    },
    yarnParameters: { 'all-k-main': {
      tex: parameter(20, 'ASSUMPTION', 'FT-1 all-K fixture; T1 reference'),
      densityGPerCm3: parameter(1.31, 'ASSUMPTION', 'FT-1 all-K fixture; T1 reference'),
      phi0: parameter(0.5, 'ASSUMPTION', 'FT-1 all-K fixture; T1 reference'),
    } },
  };
}

const mod = (value, period) => ((value % period) + period) % period;

/** Review-only sphere union, sampled at pixel centers on one periodic cell.
 * The second cell is an exact tiled copy. Back view mirrors x and reverses z.
 */
export async function renderGeometryReview(geometry, { back = false, pxPerMm = 200 } = {}) {
  const { W, H, m = 1, n = 1 } = geometry.cell;
  // Integer pixels per needle/feed preserve every organization translation on
  // the raster. Independent rounding can place equivalent cell edges at
  // different sampling phases (e.g. 635 columns across four needles).
  const nx = Math.max(m, Math.round(W * pxPerMm / m) * m);
  const ny = Math.max(n, Math.round(H * pxPerMm / n) * n);
  const dx = W / nx, dy = H / ny, sign = back ? -1 : 1;
  const surface = new Float64Array(nx * ny).fill(-Infinity);
  const material = new Uint8Array(nx * ny);
  let background = Infinity;
  for (const yarn of geometry.yarns) {
    const radius = yarn.diameterMm / 2;
    const r2 = radius * radius;
    const points = yarn.points;
    for (let k = 0; k < points.length; k++) {
      const a = points[k];
      const b = k + 1 < points.length ? points[k + 1] : [points[0][0] + W, points[0][1], points[0][2]];
      const length = Math.hypot(...a.map((value, axis) => b[axis] - value));
      const steps = Math.max(1, Math.ceil(length / Math.min(radius / 3, dx, dy)));
      for (let j = 0; j < steps; j++) {
        const t = j / steps;
        const x = mod(a[0] + t * (b[0] - a[0]), W);
        const y = mod(a[1] + t * (b[1] - a[1]), H);
        const z = sign * (a[2] + t * (b[2] - a[2]));
        background = Math.min(background, z - radius - 0.1);
        for (let iy = Math.ceil((y - radius) / dy - 0.5); iy <= Math.floor((y + radius) / dy - 0.5); iy++) {
          const yy = (iy + 0.5) * dy - y;
          for (let ix = Math.ceil((x - radius) / dx - 0.5); ix <= Math.floor((x + radius) / dx - 0.5); ix++) {
            const xx = (ix + 0.5) * dx - x;
            const remaining = r2 - xx * xx - yy * yy;
            if (remaining < 0) continue;
            const index = mod(iy, ny) * nx + mod(ix, nx);
            const height = z + Math.sqrt(remaining);
            if (height > surface[index]) {
              surface[index] = height;
              material[index] = yarn.role === 'plating' ? 2 : 1;
            }
          }
        }
      }
    }
  }
  for (let i = 0; i < surface.length; i++) if (!Number.isFinite(surface[i])) surface[i] = background;
  let maxInteriorDifference = 0, maxXSeamDifference = 0, maxYSeamDifference = 0;
  for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) {
    const z = surface[y * nx + x];
    if (x + 1 < nx) maxInteriorDifference = Math.max(maxInteriorDifference, Math.abs(z - surface[y * nx + x + 1]));
    if (y + 1 < ny) maxInteriorDifference = Math.max(maxInteriorDifference, Math.abs(z - surface[(y + 1) * nx + x]));
    if (x === 0) maxXSeamDifference = Math.max(maxXSeamDifference, Math.abs(z - surface[y * nx + nx - 1]));
    if (y === 0) maxYSeamDifference = Math.max(maxYSeamDifference, Math.abs(z - surface[(ny - 1) * nx + x]));
  }
  const colors = [[23, 28, 35], [205, 177, 116], [89, 161, 205]];
  const width = nx * 2, height = ny * 2;
  const data = new Uint8Array(width * height * 4);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const sx = back ? nx - 1 - x % nx : x % nx, sy = ny - 1 - y % ny;
    const index = sy * nx + sx;
    const slopeX = (surface[sy * nx + mod(sx + 1, nx)] - surface[sy * nx + mod(sx - 1, nx)]) / (2 * dx);
    const slopeY = (surface[mod(sy + 1, ny) * nx + sx] - surface[mod(sy - 1, ny) * nx + sx]) / (2 * dy);
    const light = Math.max(0, (-0.3 * slopeX - 0.4 * slopeY + 0.8660254) / Math.hypot(slopeX, slopeY, 1));
    const shade = material[index] ? 0.38 + 0.62 * light : 1;
    const target = (y * width + x) * 4;
    colors[material[index]].forEach((value, channel) => { data[target + channel] = Math.round(value * shade); });
    data[target + 3] = 255;
  }
  return {
    png: await encodePng({ width, height, channels: 4, data }),
    seam: {
      passed: Math.max(maxXSeamDifference, maxYSeamDifference) <= maxInteriorDifference + 1e-12,
      maxXSeamDifferenceMm: maxXSeamDifference, maxYSeamDifferenceMm: maxYSeamDifference,
      maxInteriorDifferenceMm: maxInteriorDifference,
    },
    resolution: { width, height, requestedPxPerMm: pxPerMm, cellPixels: [nx, ny],
      cellPixelMultiples: [m, n], actualPxPerMm: [nx / W, ny / H], tiles: [2, 2] },
  };
}
