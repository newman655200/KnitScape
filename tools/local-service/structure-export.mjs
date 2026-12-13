import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { buildStructureGeometry } from '../../src/fabricGeometry/index.js';
import { buildLengthSizedGeometry } from '../../src/fabricGeometry/lengthSizing.js';
import { buildStructureExport, writeStructureExport } from '../../scripts/export-structure-centerlines.mjs';
import { readStructureTextureProject } from '../../scripts/lib/structure-texture-input.mjs';
import { textureGeneratorVersion } from '../../scripts/lib/fabric-texture-provenance.mjs';
import { normalizeYarnId } from '../../src/domain/yarnIdentity.js';

const json = value => JSON.stringify(value, (_key, item) =>
  typeof item === 'number' && !Number.isFinite(item) ? String(item) : item, 2) + '\n';

/** Normalize library identity at the service boundary without changing CLI loader semantics. */
export function normalizeStructureYarnIds(loaded) {
  const yarnLibrary = loaded.project.yarnLibrary.map(yarn => ({ ...yarn, id: normalizeYarnId(yarn.id) }));
  const program = loaded.project.singleJerseyCamProgram;
  const project = { ...loaded.project, yarnLibrary,
    ...(program ? { singleJerseyCamProgram: { ...program,
      ...(program.feeds ? { feeds: program.feeds.map(feed => ({ ...feed,
        ...(feed.yarns ? { yarns: feed.yarns.map(yarn => ({ ...yarn, yarnId: normalizeYarnId(yarn.yarnId) })) } : {}),
      })) } : {}),
    } } : {}),
  };
  const materialsByYarnId = Object.fromEntries(Object.entries(loaded.materialsByYarnId).map(([key, material]) =>
    [normalizeYarnId(key), { ...material, id: normalizeYarnId(material.id) }]));
  return { ...loaded, project, yarnLibrary, materialsByYarnId };
}

/** The CLI's exporter remains the sole owner of structure/scan serialization. */
export async function exportJob(jobFile) {
  const started = performance.now();
  const job = JSON.parse(await readFile(jobFile, 'utf8'));
  const { projectFile, size, sizing, ratio, yarnParameters, materialColors, kb, outputDirectory, appearance } = job;
  const loaded = normalizeStructureYarnIds(await readStructureTextureProject(projectFile));
  if (!appearance?.fabricColor) {
    for (const [id, color] of Object.entries(materialColors ?? {})) {
      const material = loaded.materialsByYarnId[id];
      if (material && !material.baseColor && color != null) material.color = color;
    }
  }
  const inputMs = performance.now() - started, geometryStarted = performance.now();
  const input = { project: loaded.project, yarnParameters, options: { kb } };
  const fitLength = sizing === 'yarnLength' || sizing === 'greige';
  const runStarts = [];
  function onRun({ index, max }) {
    runStarts.push(performance.now());
    console.log(`FT3_GEOMETRY_RUN ${index} ${max}`);
  }
  let result, structure, exportStarted;
  const runMs = () => runStarts.map((start, i) => (runStarts[i + 1] ?? exportStarted) - start);
  try {
    result = fitLength
      ? buildLengthSizedGeometry({ ...input, ...(sizing === 'greige' ? { fixedSize: size } : { ratio }), onRun })
      : buildStructureGeometry({ ...input, size });
    exportStarted = performance.now();
    const generatorVersion = textureGeneratorVersion();
    structure = buildStructureExport(result, loaded, {
      repositoryCommit: generatorVersion.replace(/-dirty$/, ''), generatorVersion,
      generatedAt: new Date().toISOString(), generator: 'KnitScape FT-3-1c bake service structure export',
      formatVersion: 1, case: 'project', kb, projectFile: 'input.knitscape',
    }, appearance);
  } catch (error) {
    exportStarted ??= performance.now();
    const details = error.details ?? {
      message: error.message, stopCondition: result?.report?.stopCondition ?? null,
      rhoSeg: result?.report?.segmentContacts?.relaxed?.rhoSeg ?? null, S: result?.cell?.S ?? null,
      ...(fitLength ? { run: runStarts.length } : {}),
    };
    await writeFile(path.join(path.dirname(jobFile), 'error.json'), json({
      code: error.code ?? 'GEOMETRY_FAILED', ...details,
      ...(fitLength ? { runs: error.runs ?? result?.metadata?.sizing?.runs ?? [],
        timings: { runMs: runMs() }, memory: { processPeakRssKiB: process.resourceUsage().maxRSS } } : {}),
    }));
    throw error;
  }
  const structureGeometryMs = exportStarted - geometryStarted;
  const summary = await writeStructureExport(outputDirectory, structure, projectFile);
  Object.assign(summary, {
    yarnCount: structure.yarns.length,
    sampleCount: structure.yarns.reduce((sum, yarn) => sum + yarn.samples.points.length, 0),
    geometry: { stopCondition: result.report.stopCondition, rhoSeg: result.report.segmentContacts.relaxed.rhoSeg,
      rhoOwn: result.report.segmentContacts.relaxed.rhoOwn, maxSegmentStrain: result.report.final.maxSegmentStrain },
    timings: { inputMs, structureGeometryMs, exportMs: performance.now() - exportStarted, totalMs: performance.now() - started },
    memory: { processPeakRssKiB: process.resourceUsage().maxRSS },
  });
  if (fitLength) {
    const { derived, runs } = result.metadata.sizing;
    const { residualMin, residualMax, allowanceMin, allowanceMax } = runs.at(-1);
    summary.sizing = { ...(derived && { derived }), runs: runs.length, residualMin, residualMax, allowanceMin, allowanceMax };
    summary.timings.runMs = runMs();
  }
  await writeFile(path.join(outputDirectory, 'summary.json'), json(summary));
  console.log(json(summary));
  return summary;
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  if (process.argv.length !== 4 || process.argv[2] !== '--job') {
    console.error('Usage: node structure-export.mjs --job job.json');
    process.exitCode = 1;
  } else exportJob(path.resolve(process.argv[3])).catch(error => {
    console.error(error.stack);
    process.exitCode = 1;
  });
}
