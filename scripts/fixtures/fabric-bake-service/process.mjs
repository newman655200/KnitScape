// Deterministic subprocess fixture; selected only by the service factory's DI.
import { mkdir, readFile, writeFile, appendFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { encodePng } from '../../../src/fabricTexture/png.js';
const args = process.argv.slice(2);
const arg = key => args[args.indexOf(key) + 1];
const mode = args.includes('--fixture-mode') ? arg('--fixture-mode') : 'success';
if (args.includes('--grandchild')) { setInterval(() => {}, 1000); }
else {
  const geometry = args.includes('--job');
  const job = geometry ? JSON.parse(await readFile(arg('--job'), 'utf8')) : null;
  const output = geometry ? job.outputDirectory : arg('--out');
  const jobDirectory = dirname(output);
  await mkdir(output, { recursive: true });
  await appendFile(join(jobDirectory, 'fixture-calls.jsonl'), JSON.stringify({ pid: process.pid, args, geometry }) + '\n');
  if (mode === 'hang' || mode === 'cancel') {
    const child = spawn(process.execPath, [fileURLToPath(import.meta.url), '--grandchild'], { shell: false, windowsHide: true, stdio: 'ignore' });
    await writeFile(join(jobDirectory, 'fixture-pids.json'), JSON.stringify([process.pid, child.pid]));
    console.log('BL0_SCENE_COMPLETE');
    setInterval(() => {}, 1000);
  } else if (geometry && mode.startsWith('length-')) {
    // Keep the mocked geometry process alive until the caller observes both progress records.
    for (const index of [1, 2]) {
      console.log(`FT3_GEOMETRY_RUN ${index} 4`);
      if (mode === 'length-success') {
        const deadline = Date.now() + 10000;
        while (!(await readFile(join(jobDirectory, `seen-${index}`), 'utf8').catch(() => ''))) {
          if (Date.now() > deadline) throw new Error('No acknowledgement of geometry progress.');
          await new Promise(resolve => setTimeout(resolve, 20));
        }
      }
    }
    const derived = { wpc: 20, cpc: 40, scale: 1.13 };
    const range = { residualMin: -0.003, residualMax: 0.002, allowanceMin: 1.05, allowanceMax: 1.15 };
    if (mode === 'length-abort') {
      process.exitCode = 1;
    } else if (mode === 'length-short' || mode === 'length-unconverged') {
      const short = mode === 'length-short';
      await writeFile(join(jobDirectory, 'error.json'), JSON.stringify({
        code: short ? 'YARN_LENGTH_TOO_SHORT' : 'YARN_LENGTH_NOT_CONVERGED',
        run: 2, targetMainMeanMmPerNeedle: 2.3, wpc: 20, cpc: 40, rhoSeg: short ? 0.8 : 0.95,
        rhoOwn: 0.98, maxSegmentStrain: 0.07, residualMin: -0.02, residualMax: 0.02,
        ...(short ? {} : { reason: 'allowanceOutOfRange' }), runs: [{ index: 1 }, { index: 2 }], timings: { runMs: [1, 2] },
        memory: { processPeakRssKiB: 1234 },
      }));
      process.exitCode = 1;
    } else {
      const geometry = { stopCondition: null, rhoSeg: 0.95, rhoOwn: 0.98, maxSegmentStrain: 0.07 };
      const cell = { W: mode === 'length-large' ? 10.001 : 2, H: mode === 'length-large' ? 10 : 2, m: 4, n: 8, S: 0 };
      const sizing = { derived, target: { mainMeanMmPerNeedle: 2.3 }, runs: [{ index: 1 }, { index: 2, ...range }],
        yarns: [{ id: 'fixture-detail' }], excludes: 'Fixture excludes spandex retraction.' };
      await writeFile(join(output, 'structure.json'), JSON.stringify({ source: { repositoryCommit: 'fixture', generatorVersion: 'fixture' },
        cell, geometryMetadata: { sizing },
        yarns: Object.keys(job.yarnParameters).map(yarnId => ({ yarnId, role: 'main', diameterMm: 0.12 })) }));
      await writeFile(join(output, 'summary.json'), JSON.stringify({ geometry, yarnCount: 2, sampleCount: 8,
        sizing: { derived, runs: 2, ...range }, timings: { runMs: [1, 2] } }));
    }
  } else if (geometry) {
    if (mode === 'geometry-fail') {
      await writeFile(join(jobDirectory, 'error.json'), JSON.stringify({ stopCondition: 'fixture-rejected', rhoSeg: 0.4, S: 0 }));
      process.exitCode = 1;
    } else {
      const summary = { W: 1, H: 1, m: 1, n: 1, S: 0, kb: 0.002, stopCondition: null, rhoSeg: 1,
        rhoOwn: 1, maxSegmentStrain: 0, yarnCount: 2, sampleCount: 8, yarns: [] };
      summary.geometry = { stopCondition: null, rhoSeg: 1, rhoOwn: 1, maxSegmentStrain: 0 };
      await writeFile(join(output, 'summary.json'), JSON.stringify(summary));
      await writeFile(join(output, 'structure.json'), JSON.stringify({ source: { repositoryCommit: 'fixture', generatorVersion: 'fixture' },
        cell: { W: 1, H: 1, m: 1, n: 1, S: 0 }, geometryMetadata: summary,
        yarns: Object.keys(job.yarnParameters).map(yarnId => ({ yarnId, role: 'main', diameterMm: 0.12 })) }));
      await new Promise(resolve => setTimeout(resolve, 100));
    }
  } else if (mode === 'blender-fail' || (mode === 'gpu-fallback' && arg('--device') === 'GPU')) {
    console.error(mode === 'gpu-fallback' ? '--device GPU requested but no supported Cycles GPU was found' : 'fixture Blender failure');
    process.exitCode = 2;
  } else if (mode !== 'missing-metadata') {
    const bake = args.some(value => value.endsWith('bake_knit_texture.py'));
    const png = await encodePng({ width: mode === 'wrong-dimensions' ? 3 : 2, height: 2, channels: 3,
      data: new Uint8Array((mode === 'wrong-dimensions' ? 3 : 2) * 2 * 3).fill(120) });
    if (bake) {
      const metadata = { width: 2, height: 2, pixelPitchMm: [0.5, 0.5], pxPerMm: Number(arg('--px-per-mm')),
        blenderVersion: '5.0.0', device: { type: arg('--device'), backend: arg('--device') === 'CPU' ? 'CPU' : 'OPTIX' }, faces: {} };
      for (const face of ['technicalFace', 'technicalBack']) {
        const outputs = {};
        for (const channel of ['baseColor', 'normal', 'normalDirectX', 'height', 'roughness', 'ao', 'opacity', 'yarnId', 'classId']) {
          outputs[channel] = `${face}_${channel}.png`;
          await writeFile(join(output, outputs[channel]), png);
        }
        metadata.faces[face] = { outputs, heightRangeMm: [-0.1, 0.2] };
        console.log(`BL0_FACE_COMPLETE ${face}`);
      }
      await writeFile(join(output, 'metadata.json'), JSON.stringify(metadata));
    } else {
      const name = `preview_oblique_20mm_${arg('--face')}`;
      await writeFile(join(output, `${name}.png`), png);
      await writeFile(join(output, `${name}.json`), JSON.stringify({ status: mode === 'memory-limit' ? 'memory-limit-exceeded' : 'complete',
        width: 2, height: 2, outputFile: `${name}.png`, clipping: { anyRGBChannel255PixelRatio: 0 }, memoryWithinLimit: mode !== 'memory-limit' }));
    }
    await new Promise(resolve => setTimeout(resolve, 100));
  }
}
