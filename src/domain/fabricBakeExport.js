export const FACES = ["technicalFace", "technicalBack"];
export const number = (value, digits = 3) => Number.isFinite(value) ? value.toFixed(digits) : "—";

function readme(bake, stale) {
  const { cell, geometrySummary: { W, H }, pxPerMm, faces } = bake;
  const density = cell.derived ?? cell;
  const size = cell.greige
    ? `尺寸由胚布幅宽 ${cell.greige.widthIn}″、码重 ${cell.greige.yardWeightG} g/码、总针数 ${cell.greige.needleCount} 算出（横密 ${number(cell.wpc)} 纵行/cm，纵密 ${number(cell.cpc)} 横列/cm），并按各路主纱工艺纱长出图（下机胚布状态）。`
    : cell.sizing === "yarnLength"
    ? `尺寸由主纱工艺纱长推出（横密 ${number(density.wpc)} 纵行/cm，纵密 ${number(density.cpc)} 横列/cm），不含氨纶回缩。`
    : `尺寸由输入的横密 ${number(cell.wpc)}、纵密 ${number(cell.cpc)} 算出（来源：${{ measured: "实测", processCard: "工艺卡推导", estimate: "估计" }[cell.source]}）。`;
  return `# CLO 两面贴图导入说明

每张图代表一个 ${number(W)} × ${number(H)} mm 的重复单元（横向 W，纵向 H），${pxPerMm} px/mm，${faces.technicalFace.width} × ${faces.technicalFace.height} px。导入时把一次纹理重复的宽、高设为这两个毫米数；正反面所有通道使用相同的尺寸、位置与方向。
${size}
${stale ? "注意：出图后项目已修改，这组贴图是修改前的结果。" : ""}

在 CLO 面料属性的材质设置里，Front 用 technicalFace；Back 先关闭 Use Same Material as Front，再用 technicalBack。

| CLO 材质属性 | Front | Back |
| --- | --- | --- |
| Base Color Map | technicalFace_baseColor.png | technicalBack_baseColor.png |
| Normal Map（OpenGL，+Y） | technicalFace_normal.png | technicalBack_normal.png |
| Displacement Map | technicalFace_height.png | technicalBack_height.png |
| Roughness Map（不反转） | technicalFace_roughness.png | technicalBack_roughness.png |
| Opacity Map（RGB 模式，不选 Alpha） | technicalFace_opacity.png | technicalBack_opacity.png |

Height 是 16 位灰度图，本面最低可见纱面为 0，最高为 65535，空隙为 0。Displacement 的 Amount 填下表的值，单位 mm；它是渲染起伏范围，不是实测厚度。

| 面 | 最低高度 mm | 最高高度 mm | Amount mm |
| --- | --- | --- | --- |
${FACES.map((face, index) => `| ${index ? "Back" : "Front"} | ${number(faces[face].heightRangeMm[0])} | ${number(faces[face].heightRangeMm[1])} | ${number(faces[face].displacementAmountMm)} |`).join("\n")}
`;
}

export async function fabricBakeExportFiles(bake, getBytes, { preview, stale }) {
  const metadata = { ...bake, assets: Object.fromEntries(Object.entries(bake.assets).map(([key, { assetRef, ...asset }]) => [key, asset])),
    projectChangedSinceBake: stale };
  const files = {};
  for (const face of FACES) {
    for (const map of preview ? ["preview"] : ["baseColor", "normal", "height", "roughness", "opacity"]) {
      const asset = bake.assets[map === "preview" ? `preview_${face}` : `${face}_${map}`];
      files[`${face}_${map}.png`] = await getBytes(asset.assetRef);
    }
  }
  if (!preview) files["README.md"] = new TextEncoder().encode(readme(bake, stale));
  return { files, metadata };
}
