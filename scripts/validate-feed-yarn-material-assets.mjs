import assert from "node:assert/strict";
import { createServer } from "vite";
import { observeYarnSimulation } from "./lib/yarn-simulation-observation.mjs";

globalThis.devicePixelRatio = 1;
globalThis.Path2D = class Path2D {
  constructor(data = "") { this.data = data; }
  moveTo() {}
  lineTo() {}
  quadraticCurveTo() {}
  closePath() {}
  rect() {}
};

const server = await createServer({
  appType: "custom", logLevel: "silent", server: { middlewareMode: true },
});

try {
  globalThis.window = { location: { search: "" }, setTimeout, clearTimeout,
    btoa: value => Buffer.from(value, "binary").toString("base64") };
  const [materialDomain, { createClassic2dRenderer }, { Bimp }, { yarnAssetRegistry }, scan, domain,
    state, actions, exporters, importers, codec] = await Promise.all([
    server.ssrLoadModule("/src/domain/yarnMaterial.js"),
    server.ssrLoadModule("/src/simulation/classic2dRenderer.js"),
    server.ssrLoadModule("/src/lib/Bimp.js"),
    server.ssrLoadModule("/src/yarnTexture/yarnAssetRegistry.js"),
    server.ssrLoadModule("/src/yarnTexture/yarnScanTexture.js"),
    server.ssrLoadModule("/src/domain/yarnLibrary.js"),
    server.ssrLoadModule("/src/state.js"),
    server.ssrLoadModule("/src/actions/yarnLibrary.js"),
    server.ssrLoadModule("/src/actions/exporters.js"),
    server.ssrLoadModule("/src/actions/importers.js"),
    server.ssrLoadModule("/src/actions/projectPackage.js"),
  ]);
  assert.equal(typeof materialDomain.resolveFeedYarnPlies, "function",
    "First Feed Yarn PBR must resolve into the existing renderer material.");

  const slots = ["baseColor", "normal", "roughness", "height", "ambientOcclusion"];
  const pixel = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=";
  const pixelBytes = Buffer.from(pixel.split(",")[1], "base64");
  const byteReads = [];
  const imageSources = [];
  const uploads = [];
  let textureCreations = 0;
  const urlRefs = new Map();
  const originalGetObjectUrl = yarnAssetRegistry.getObjectUrl.bind(yarnAssetRegistry);
  yarnAssetRegistry.getObjectUrl = async ref => {
    const url = await originalGetObjectUrl(ref);
    urlRefs.set(url, ref);
    return url;
  };

  globalThis.Image = class FakeImage {
    naturalWidth = 8;
    naturalHeight = 8;
    set src(source) {
      this.source = source;
      imageSources.push(source);
      fetch(source).then(response => response.arrayBuffer()).then(bytes => {
        if (!Buffer.from(bytes).equals(pixelBytes)) throw new Error("Invalid test image.");
        this.onload();
      }).catch(() => this.onerror());
    }
  };

  function createFakeGl(canvas) {
    let boundTexture = null;
    let gl;
    const implementation = {
      canvas, createShader: () => ({}), createProgram: () => ({}),
      createBuffer: () => ({}), createTexture: () => { textureCreations++; return {}; },
      getShaderParameter: () => true, getProgramParameter: () => true,
      getAttribLocation: () => 0, getUniformLocation: (_, name) => name,
      bindTexture(_, texture) { boundTexture = texture; },
      texImage2D(...args) {
        const image = args.at(-1);
        if (!(image instanceof Image)) return; // Exclude the 1x1 fallback texture.
        const ref = urlRefs.get(image.source) ?? image.source;
        boundTexture.sourceRef = ref;
        uploads.push({ gl, ref });
      },
    };
    gl = new Proxy(implementation, { get(target, name) {
      if (name in target) return target[name];
      return /^[A-Z_0-9]+$/.test(String(name)) ? 1 : () => {};
    } });
    return gl;
  }

  const strokes = [];
  function createCanvas(id = "") {
    const context = { clearRect() {}, save() {}, restore() {}, drawImage() {},
      createPattern(image) {
        const pattern = { ref: urlRefs.get(image.source) ?? image.source };
        return pattern;
      }, stroke() { strokes.push(this.strokeStyle); },
      globalAlpha: 1, globalCompositeOperation: "source-over" };
    const canvas = { id, width: 320, height: 240, style: {},
      getContext(type) {
        if (type === "2d") return context;
        if (type === "webgl") return this.gl ??= createFakeGl(this);
        return null;
      }, toDataURL: () => pixel };
    return canvas;
  }
  const canvases = new Map(["back", "mid", "front"].map(id => [id, createCanvas(id)]));
  globalThis.document = {
    createElement: () => createCanvas(),
    getElementById(id) {
      if (["sim-container", "sim-before-container", "sim-after-container", "desktop"].includes(id)) {
        return { getBoundingClientRect: () => ({ width: 320, height: 240 }) };
      }
      if (id === "machine-execution-error") return null;
      if (!canvases.has(id)) canvases.set(id, createCanvas(id));
      return canvases.get(id);
    },
  };

  const primaryPly = { name: "main", color: "#123456", diameter: 0.24,
    lengthScaleY: 1, enabled: true, texture: null };
  const feed = (first, second) => ({ yarns: [first, second].filter(yarnId => yarnId !== undefined).map(yarnId =>
    ({ yarnId, yarnLengthCmPer100Needles: 0, tensionCN: null, placement: "parallel" })) });
  const asset = (id, selectedSlots = slots, loader = null) => {
    const pbr = Object.fromEntries(selectedSlots.map(slot => {
      const ref = yarnAssetRegistry.register(async () => {
        byteReads.push(ref);
        return loader ? loader() : new Blob([pixelBytes], { type: "image/png" });
      });
      return [slot, { assetRef: ref, fileName: id + "_" + slot + ".png",
        mimeType: "image/png", byteLength: pixelBytes.length }];
    }));
    return { ...domain.createYarnAsset(id, id), ...(selectedSlots.length ? { pbr } : {}) };
  };
  const refs = yarn => slots.flatMap(slot => yarn.pbr?.[slot]?.assetRef ? [yarn.pbr[slot].assetRef] : []);
  const counts = () => ({ reads: byteReads.length, decodes: imageSources.length, uploads: uploads.length });
  const difference = start => Object.fromEntries(Object.entries(counts()).map(([key, value]) => [key, value - start[key]]));
  const assertNoWork = (start, message) => assert.deepEqual(difference(start),
    { reads: 0, decodes: 0, uploads: 0 }, message);
  async function render(feeds, yarnLibrary, scale = 1, ply = primaryPly, options = {}) {
    const { height = 8, ...runtimeOptions } = options;
    const result = await observeYarnSimulation(server, [
      Bimp.empty(4, height, 0), new Bimp(1, height, Array(height).fill(0)),
      [primaryPly.color], scale, [ply], { feeds, yarnLibrary, ...runtimeOptions },
    ]);
    const renderer = createClassic2dRenderer().mount({
      backCanvas: canvases.get("back"), midCanvas: canvases.get("mid"), frontCanvas: canvases.get("front"),
    });
    await renderer.update({ ...result, stitchWidth: result.snapshot.stitchWidth });
    renderer.dispose();
    return result;
  }
  const paths = result => result.snapshot.yarnStrands.flatMap(strand => [...strand.resolvedPathByLink.values()]);

  const fullA = asset("A"), partialB = asset("B", ["baseColor"]);
  const partialC = asset("C", ["baseColor", "normal", "roughness"]);
  const noPbr = asset("none", []), secondOnly = asset("second-only");
  const library = [fullA, partialB, partialC, noPbr, secondOnly,
    ...Array.from({ length: 95 }, (_, index) => asset("unused-" + index))];
  const feeds = [feed("A"), feed("B"), feed("C"), feed("none")];
  const unchangedLibrary = structuredClone(library);
  const unchangedFeeds = structuredClone(feeds);
  const start = counts();
  domain.queryYarnLibrary(library);
  const resolved = materialDomain.resolveFeedYarnPlies(feeds, library, primaryPly);
  assert.ok(resolved instanceof Map);
  assert.deepEqual([...resolved.keys()], [0, 1, 2, 3]);
  assert.equal(resolved.get(0)[0].texture.pbr.normal.assetRef, fullA.pbr.normal.assetRef);
  assert.equal(resolved.get(3)[0], primaryPly, "An Asset without PBR preserves the old primary ply.");
  assert.deepEqual(scan.normalizeYarnTexture(resolved.get(0)[0].texture).pbr.normal.assetRef,
    fullA.pbr.normal.assetRef, "Runtime texture normalization must preserve Registry refs.");
  assertNoWork(start, "Listing/resolving/checking a 100 Asset library reads and decodes zero maps.");
  assert.deepEqual(library, unchangedLibrary);
  assert.deepEqual(feeds, unchangedFeeds);

  const before = counts();
  await render(null, library);
  assertNoWork(before, "Pattern preview without Feed assignment does not consume Yarn Library PBR.");
  await render(feeds, library);
  assert.ok(refs(secondOnly).every(ref => !byteReads.includes(ref)), "Unassigned Yarn Assets never read their maps.");

  yarnAssetRegistry.clear();
  const sharedA = asset("shared-A"), sharedB = asset("shared-B", ["baseColor"]);
  const sharedNone = asset("shared-none", []), sharedSecond = asset("second-only");
  const sharedLibrary = [sharedA, sharedB, sharedNone, sharedSecond];
  const sharedFeeds = [feed("shared-A"), feed("shared-B"), feed("shared-A"), feed("shared-none")];

  // Different Assets may share the very same binary image while owning their own UV scale.
  const materialA = { ...sharedA, pbr: { baseColor: sharedA.pbr.baseColor, physicalRepeatLengthMm: 8 } };
  const materialB = { ...sharedB, pbr: { baseColor: sharedA.pbr.baseColor, physicalRepeatLengthMm: 15 } };
  const scaleLibrary = [materialA, materialB, sharedSecond];
  const scaleFeeds = [feed(materialA.id), feed(materialB.id)];
  const independent = materialDomain.resolveFeedYarnPlies(scaleFeeds, scaleLibrary, primaryPly);
  assert.equal(independent.get(0)[0].texture.pbr.physicalRepeatLengthMm, 8);
  assert.equal(independent.get(1)[0].texture.pbr.physicalRepeatLengthMm, 15);
  assert.equal(independent.get(0)[0].texture.pbr.baseColor.assetRef,
    independent.get(1)[0].texture.pbr.baseColor.assetRef);
  state.dispatch({ yarnLibrary: scaleLibrary });
  const baselineLibrary = scaleLibrary.map(yarn => {
    if (!yarn.pbr) return yarn;
    const { physicalRepeatLengthMm, ...pbr } = yarn.pbr;
    return { ...yarn, pbr };
  });
  const legacyFrame = paths(await render(scaleFeeds, baselineLibrary));
  const scaleStart = counts(), createStart = textureCreations;
  const scaleFrame = paths(await render(scaleFeeds, scaleLibrary));
  assert.equal(scaleFrame.length, legacyFrame.length);
  for (let index = 0; index < scaleFrame.length; index++) {
    const actual = scaleFrame[index], legacy = legacyFrame[index];
    assert.deepEqual(actual, legacy, "physical scale cannot change Solver or geometry positions.");
  }
  for (const machineGauge of [28, 36]) {
    const gaugeFrame = paths(await render(scaleFeeds, scaleLibrary, 1, primaryPly, { machineGauge }));
    assert.equal(gaugeFrame.length, scaleFrame.length);
    for (let index = 0; index < gaugeFrame.length; index++) {
      const actual = gaugeFrame[index], reference = scaleFrame[index];
      assert.deepEqual(actual, reference);
    }
  }
  actions.setYarnPbrPhysicalRepeatLength(materialA.id, 10);
  const updatedFrame = paths(await render(scaleFeeds, state.GLOBAL_STATE.yarnLibrary));
  for (let index = 0; index < updatedFrame.length; index++) {
    assert.deepEqual(updatedFrame[index], scaleFrame[index]);
  }
  assertNoWork(scaleStart, "repeat-only metadata edits read/decode/upload zero images.");
  assert.equal(textureCreations, createStart, "repeat-only edits create zero GPU textures.");
  actions.setYarnPbrPhysicalRepeatLength(materialA.id, "");
  actions.setYarnPbrPhysicalRepeatLength(materialB.id, "");

  const hidden = asset("hidden-feed"), visible = asset("visible-feed", ["baseColor"]);
  const hiddenFeeds = [feed(visible.id), feed(hidden.id)];
  const visibleMaterials = materialDomain.resolveFeedYarnPlies(hiddenFeeds, [visible, hidden], primaryPly, new Set([0]));
  assert.deepEqual([...visibleMaterials.keys()], [0]);
  await render(hiddenFeeds, [visible, hidden], 1, primaryPly, { height: 1 });
  assert.ok(refs(hidden).every(ref => !byteReads.includes(ref)),
    "A Feed absent from actual geometry reads zero maps through the integrated simulation.");

  const legacyTexture = { processedDataUrl: pixel, dataUrl: pixel, enabled: true,
    useOriginalColor: true, textureStrength: 0.75, fuzzStrength: 0, pbr: {} };
  const legacyPly = { ...primaryPly, texture: legacyTexture };
  const fallbackFeeds = [feed("missing"), { yarns: [] }, feed("shared-none"), feed("")];
  const fallback = materialDomain.resolveFeedYarnPlies(fallbackFeeds, sharedLibrary, legacyPly);
  for (const ply of [...fallback.values()].flat()) assert.equal(ply, legacyPly);
  const selected = materialDomain.resolveFeedYarnPlies(sharedFeeds, sharedLibrary, legacyPly, new Set([1]));
  assert.deepEqual([...selected.keys()], [1], "Unused Feeds do not receive render materials.");
  assert.equal(selected.get(1)[0].texture.pbr.baseColor.assetRef, sharedB.pbr.baseColor.assetRef);
  assert.equal(selected.get(1)[0].texture.processedDataUrl || "", "", "Valid Asset PBR takes priority over legacy texture.");

  const normalOnly = asset("normal-only", ["normal"]);
  state.dispatch({ yarnLibrary: [normalOnly], singleJerseyCamProgram: null });
  await render([feed(normalOnly.id)], [normalOnly]);
  const oldRef = normalOnly.pbr.normal.assetRef;
  const oldUrl = await yarnAssetRegistry.getObjectUrl(oldRef);
  await actions.importYarnPbr(normalOnly.id, [new File([pixelBytes], "replacement_Normal.png", { type: "image/png" })]);
  const replacement = state.GLOBAL_STATE.yarnLibrary[0];
  assert.notEqual(replacement.pbr.normal.assetRef, oldRef, "Replacement retains the Yarn id but changes binary identity.");
  assert.equal(yarnAssetRegistry.has(oldRef), false);
  await assert.rejects(fetch(oldUrl), "Replacement revokes its previous object URL.");
  const replacementStart = counts(); await render([feed(normalOnly.id)], [replacement]);
  assert.equal(difference(replacementStart).reads, 0, "An imported Blob needs no lazy loader read.");
  const packageBlob = await codec.createProjectPackage(exporters.getProjectData());
  const replacementRef = replacement.pbr.normal.assetRef;
  actions.clearYarnPbr(normalOnly.id);
  const clearedStart = counts(); await render([feed(normalOnly.id)], state.GLOBAL_STATE.yarnLibrary);
  assertNoWork(clearedStart, "Clearing PBR restores the old material without any map work.");
  assert.ok(strokes.includes(primaryPly.color));
  const reopenStart = counts();
  await importers.loadProjectFile(new File([packageBlob], "renderer-roundtrip.knitscape"));
  assertNoWork(reopenStart, "Opening a project keeps image entries lazy until rendering.");
  const reopened = state.GLOBAL_STATE.yarnLibrary[0];
  assert.notEqual(reopened.pbr.normal.assetRef, replacementRef);
  await render([feed(normalOnly.id)], [reopened]);
  assert.doesNotMatch(JSON.stringify(state.GLOBAL_STATE.yarnLibrary), /"dataUrl"|"processedDataUrl"|blob:/,
    "Full Asset PBR remains binary metadata outside GLOBAL_STATE after rendering.");

  yarnAssetRegistry.clear();
  console.log("PASS: Feed material assets retain lazy metadata, assignment identity, independent repeat lengths, unchanged geometry, and Registry replacement/clear/project round trips.");
} finally {
  await server.close();
}
