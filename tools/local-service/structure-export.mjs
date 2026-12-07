import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { buildStructureGeometry } from '../../src/fabricGeometry/index.js';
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
  const { projectFile, size, yarnParameters, materialColors, kb, outputDirectory } = job;
  const loaded = normalizeStructureYarnIds(await readStructureTextureProject(projectFile));
  for (const [id, color] of Object.entries(materialColors ?? {})) {
    const material = loaded.materialsByYarnId[id];
    if (material && !material.baseColor && color != null) material.color = color;
  }
  const inputMs = performance.now() - started, geometryStarted = performance.now();
  const result = buildStructureGeometry({ project: loaded.project, size, yarnParameters, options: { kb } });
  const structureGeometryMs = performance.now() - geometryStarted, exportStarted = performance.now();
  const generatorVersion = textureGeneratorVersion();
  let structure;
  try {
    structure = buildStructureExport(result, loaded, {
      repositoryCommit: generatorVersion.replace(/-dirty$/, ''), generatorVersion,
      generatedAt: new Date().toISOString(), generator: 'KnitScape FT-3-1c bake service structure export',
      formatVersion: 1, case: 'project', kb, projectFile: 'input.knitscape',
    });
  } catch (error) {
    await writeFile(path.join(path.dirname(jobFile), 'error.json'), json({
      message: error.message, stopCondition: result.report?.stopCondition ?? null,
      rhoSeg: result.report?.segmentContacts?.relaxed?.rhoSeg ?? null, S: result.cell?.S ?? null,
    }));
    throw error;
  }
  const summary = await writeStructureExport(outputDirectory, structure, projectFile);
  Object.assign(summary, {
    yarnCount: structure.yarns.length,
    sampleCount: structure.yarns.reduce((sum, yarn) => sum + yarn.samples.points.length, 0),
    geometry: { stopCondition: result.report.stopCondition, rhoSeg: result.report.segmentContacts.relaxed.rhoSeg,
      rhoOwn: result.report.segmentContacts.relaxed.rhoOwn, maxSegmentStrain: result.report.final.maxSegmentStrain },
    timings: { inputMs, structureGeometryMs, exportMs: performance.now() - exportStarted, totalMs: performance.now() - started },
    memory: { processPeakRssKiB: process.resourceUsage().maxRSS },
  });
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
