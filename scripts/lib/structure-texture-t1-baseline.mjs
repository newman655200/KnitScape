import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { pathToFileURL } from 'node:url';


export const T1_BASELINE_TIMESTAMP = '2026-12-02T00:00:00.000Z';
export const T1_BASELINE_FIXTURES = ['step3-hossain-2.84-after', 'step4-case-4-N48'];
export const sha256 = bytes => crypto.createHash('sha256').update(bytes).digest('hex');
export function createT1BaselineMaterial() {
  const image = (width, height, channels, pixel) => {
    const data = new Uint8Array(width * height * channels);
    for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) data.set(pixel(x, y), (y * width + x) * channels);
    return { width, height, channels, data };
  };
  const normal = values => values.map(v => Math.round((.5 * v + .5) * 255));
  return {
    name: 'FT2 baseline canonical T1 test material', id: 'ft2-t1-test-material',
    baseColor: image(32, 16, 4, (x, y) => [80 + x, 120, 160, y >= 5 && y < 11 ? 255 : y >= 2 && y < 14 ? 48 : 0]),
    normal: image(256, 64, 3, x => { const a = 1.2 * Math.cos(2 * Math.PI * (x + .5) / 256); return normal([0, Math.sin(a), Math.cos(a)]); }),
    ambientOcclusion: image(256, 64, 1, (_, y) => [80 + y]),
    roughness: image(32, 16, 1, (x, y) => [80 + (x + 3 * y) % 100]),
    metallic: image(32, 16, 1, (x, y) => [(7 * x + 11 * y) % 256]),
    physicalRepeatLengthMm: .37, fuzzBand: 'fullScan', vRange: [.25, .75],
  };
}

/** Exact same harness is reused by FT-2 acceptance, with no source mutation. */
export async function captureT1Baseline({ repositoryRoot, outputDirectory, expectedHashes, onCase = () => {} }) {
  const { bakeFabricTexture, bakeYarnStrip } = await import(pathToFileURL(path.join(repositoryRoot, 'src/fabricTexture/fabricTexturePipeline.js')));
  const hashes = {}, cases = [];
  for (const fixtureName of T1_BASELINE_FIXTURES) {
    const relativeFixture = `docs/archive/t1-slope-closeout-2026-11-23/${fixtureName}.json`;
    const result = JSON.parse(fs.readFileSync(path.join(repositoryRoot, relativeFixture), 'utf8'));
    let geometry;
    for (const variant of ['default', 'test-material']) {
      const material = variant === 'default' ? {} : createT1BaselineMaterial();
      const common = { material, pxPerMm: 200, prefix: 'baseline', generatorVersion: 'FT-2 T1 immutable baseline',
        generatedAt: T1_BASELINE_TIMESTAMP, fuzzSource: variant === 'default' ? undefined : 'both',
        fuzzOptions: variant === 'default' ? {} : { fuzzStrength: .5 }, repositoryRoot };
      for (const kind of ['fabric', 'strip']) {
        const id = `${fixtureName}/${variant}/${kind}`, started = performance.now();
        const baked = kind === 'fabric'
          ? await bakeFabricTexture({ ...common, result, geometry, repeat: [2, 3], sourceResultFile: relativeFixture })
          : await bakeYarnStrip({ ...common, params: result.params, stripLengthMm: 4 });
        if (kind === 'fabric') geometry = baked.geometry;
        const files = { ...baked.files, 'metadata.json': Buffer.from(JSON.stringify(baked.metadata, null, 2) + '\n', 'utf8') };
        if (outputDirectory) fs.mkdirSync(path.join(outputDirectory, id), { recursive: true });
        for (const [name, bytes] of Object.entries(files)) {
          const key = `${id}/${name}`, actual = sha256(bytes);
          hashes[key] = actual;
          if (expectedHashes) assert.equal(actual, expectedHashes[key], `(a) unchanged T1 bytes: ${key}`);
          if (outputDirectory) fs.writeFileSync(path.join(outputDirectory, key), bytes);
        }
        const record = { id, milliseconds: performance.now() - started, pngCount: Object.keys(baked.files).length,
          metadataSha256: hashes[`${id}/metadata.json`], fuzzSource: baked.fuzzParameters.fuzzSource };
        cases.push(record); onCase(record);
      }
    }
  }
  if (expectedHashes) assert.deepEqual(Object.keys(hashes).sort(), Object.keys(expectedHashes).sort(), '(a) exact T1 output inventory');
  return { hashes, cases };
}

