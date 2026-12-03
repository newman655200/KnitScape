import { metadataPath } from "./metadata.js";

export const STRUCTURE_TEXTURE_LIMITATIONS = Object.freeze([
  "交叉顺序模板与交叉跟踪松弛是几何构造，不是力学平衡或实物形态预测。",
  "单元尺寸取自输入及其来源标签，尚未按实物测量标定。",
  "纱长只报告，不作为该几何构造的长度约束。",
  "主纱纱径由 tex、密度与填充率推断，不是实测纱径。",
  "氨纶采用放松直径；裸氨纶默认无毛羽是外观假设。",
  "毛羽、纤维直径与材质默认值均为外观假设，不参与受力。",
  "高度图按本单元可见纱芯最高最低点归一，不包含毛羽；不同单元的灰度不直接代表相同毫米高度。",
]);

const MAP_KEYS = ["baseColor", "normal", "roughness", "ambientOcclusion", "metallic"];

/** Deterministic structure-only provenance; timing remains outside metadata. */
export function createStructureTextureMetadata({ result, geometry, composed, materials, sourceMaterials,
  yarnLibrary, repeat, fuzz, fuzzByYarn, fuzzParameters, fibersByYarn, fiberDiameterMm,
  generatorVersion, generatedAt, sourceProjectFile, repositoryRoot, defaultFuzzSource }) {
  const library = new Map(yarnLibrary.map(yarn => [yarn.id, yarn]));
  const first = geometry.faces.technicalFace;
  return {
    schemaVersion: 1, generator: { name: "KnitScape structureTexture", version: generatorVersion }, generatedAt,
    structure: { type: "crossingOrderGeometry", ...result.cell },
    geometrySource: {
      model: result.metadata?.model, source: "FT-1c buildStructureGeometry",
      parameters: { ...result.report.parameters }, iterations: result.report.iterations,
      reason: result.report.reason, stopCondition: result.report.stopCondition ?? null,
      size: result.metadata?.size, sizeDerivation: result.metadata?.sizeDerivation,
      yarnParameters: result.metadata?.yarnParameters, lengthUsage: result.metadata?.lengthUsage,
      sourceProjectFile: metadataPath(sourceProjectFile, repositoryRoot),
    },
    texture: { repeat: [...repeat], physicalSizeMm: [repeat[0] * result.cell.W, repeat[1] * result.cell.H],
      pixelSize: [repeat[0] * first.width, repeat[1] * first.height],
      unitPixelSize: [first.width, first.height], dx: first.dx, dy: first.dy,
      pixelAspectRelativeError: Math.abs(first.dx / first.dy - 1),
      pixelsPerMm: [first.width / result.cell.W, first.height / result.cell.H] },
    conventions: { technicalFace: "Unchanged coordinates, view from +z; fabricGeometry +z is the technical face",
      technicalBack: "Rotate (x,y,z) to (-x,y,-z), view from +z",
      faceSigns: { technicalFace: 1, technicalBack: -1 }, image: "Row 0 is maximum y; +y points up",
      normal: "OpenGL +Y up; final visible hemisphere floor z=2/255; RGB=round((0.5*n+0.5)*255)",
      height: "16-bit grayscale big-endian; per-face core height range; empty pixels=0; fuzz excluded" },
    yarns: result.yarns.map((yarn, i) => {
      const source = sourceMaterials[i], material = materials[i], centerline = geometry.centerlines[i];
      const images = source.images ?? source;
      return { id: yarn.id, yarnId: yarn.yarnId, yarnIndex: i,
        name: library.get(yarn.yarnId).name ?? null, role: yarn.role, feed: yarn.feed,
        diameterMm: yarn.diameterMm, diameterProvenance: result.metadata?.yarnParameters?.[yarn.yarnId]?.diameter,
        centerlineLengthMm: centerline.lengthMm, materialLengthMm: centerline.materialLengthMm,
        centerlineDiagnostics: centerline.diagnostics,
        material: { color: source.color ?? "#C08A5A", solidColorFallback: !images.baseColor,
          usedMaps: MAP_KEYS.filter(key => images[key]), height: "NOT_USED",
          files: Object.fromEntries(Object.entries(source.files ?? {}).map(([key, value]) => [key, metadataPath(value, repositoryRoot)])),
          normalGreen: material.normalGreen, repeatCount: material.repeatCount,
          repeatLengthMm: material.repeatLengthMm, adjustedRepeatLengthMm: material.adjustedRepeatLengthMm,
          repeatSource: material.repeatSource, roughnessSource: material.roughnessSource,
          diagnostics: material.diagnostics },
        fuzz: { ...fuzzParameters[i], fiberDiameterMm, fiberCount: fibersByYarn[i].length,
          fiberDiameterProvenance: { value: fiberDiameterMm, unit: "mm", source: "FT-2 task / T1 default",
            principle: "Fixed appearance-only fiber diameter", confidence: "ASSUMPTION", applicableState: "rendering only" },
          sourceAssumption: yarn.role === "plating" ? "ASSUMPTION: bare elastane has no fuzz"
            : defaultFuzzSource ? "USER_DECISION: main-yarn fuzz defaults to off" : "T1 main-yarn appearance defaults or explicit overrides",
          ...(defaultFuzzSource && yarn.role === "main" ? { defaultReason: "锦纶长丝，用户决定（2026-12-02）" } : {}),
          faces: Object.fromEntries(Object.entries(fuzzByYarn).map(([face, values]) => [face, values[i].diagnostics])) } };
    }),
    rendering: { crossSection: "per-yarn circle", union: "exact capsule union; yarn order, then spheres and cylinders; first writer retains equal z",
      centerline: "centripetal Catmull-Rom alpha=0.5; interpolates every relaxed geometry node; sample spacing <= own radius/12",
      ao: { method: "horizonRelativeToTangent", directions: 16,
        radiusMm: 2 * Math.max(...result.yarns.map(yarn => yarn.diameterMm)), emptyHeight: "heightMinMm - maximum yarn diameter" } },
    faces: Object.fromEntries(Object.entries(geometry.faces).map(([face, value]) => [face, {
      faceSign: value.faceSign, heightMinMm: value.heightMinMm, heightMaxMm: value.heightMaxMm,
      ...value.diagnostics, visibleHemisphere: composed[face].diagnostics.visibleHemisphere,
      fuzz: fuzz[face].diagnostics,
    }])),
    limitations: [...STRUCTURE_TEXTURE_LIMITATIONS],
  };
}
