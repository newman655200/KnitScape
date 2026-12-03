import assert from 'node:assert/strict';
import { sha256 } from './structure-texture-t1-baseline.mjs';

// Captured before FT-2b source changes on main 49a1d57. Task §9 replaces
// both with generated; both cases use the original SOP RGB scan material.
export const STRUCTURE_TEXTURE_BASELINE_HASHES = {
  "all-k": {
    "all-k_technicalFace_baseColor.png": "7b582b6587b9b279ab09babe7d37a9bd355bc1efb3b2f9d68e0d007d7903b029",
    "all-k_technicalFace_opacity.png": "14f9b3f3a407cc11369a4a7043cce1433e03b3db0c5ded57d0cc25a4dc2fc770",
    "all-k_technicalFace_normal.png": "12d134c6251f686012580980d53923116e4288e1c59b7a3ae71e0715d7c3cffc",
    "all-k_technicalFace_height.png": "b66d46e488f2c0c6a36f010b08a58c028ed5d7ef182da45b8bc4da9da28e55d0",
    "all-k_technicalFace_ambientOcclusion.png": "2b5300432ba56370d5c29cf632e3d833c8e7ba4f3e8e7dc244fac3ab7303cffe",
    "all-k_technicalFace_roughness.png": "8a40e6a52dc40a5ed9b80088d1423370ce4b7c72f09e14981178a56e64e7c859",
    "all-k_technicalBack_baseColor.png": "a59cda7ce6fb2ac1df593aa31b664cd5c5d113301814c11484919f19b9f220b9",
    "all-k_technicalBack_opacity.png": "a879453d1fa19729816b9b4032344bd7b62f1657f5eb41592a73c70f910a803b",
    "all-k_technicalBack_normal.png": "d4987a8211cfa2805c2d441c66eb1df61e2b8cc6ad6e23667ca6cd97f0777a4a",
    "all-k_technicalBack_height.png": "e274ad360d953e54468691720712a11363c2c52fe22d73625c77c3594ab28c37",
    "all-k_technicalBack_ambientOcclusion.png": "bfe2fc200e8cf4796a34a5face09ba07d605711e93c9d5ac3c3f4404df7c32d4",
    "all-k_technicalBack_roughness.png": "77b2650c1154c911e7458d029be8516bb7fe03d32a9460506d499d168fd17cba",
    "metadata.json": "482b54cb572654abfe3479922eb4943b78316faba754f6e65fa59931293c8bb8"
  },
  "reference": {
    "reference_technicalFace_baseColor.png": "4973d78d88ba7c538070800593e472173e8f6750812458da7b4f1d396d7dff6f",
    "reference_technicalFace_opacity.png": "5c850e1e07ae0c29baa1c3fee0d42223f87c193f6d6456f62b17de9c29fcc538",
    "reference_technicalFace_normal.png": "5c80faebe367c444c4ed680b2dfc9c928b4f9d4e563f716afb526172c8c05046",
    "reference_technicalFace_height.png": "8e78f89e950476e11c1c7cfda71404b33596d118f027310bd9169595e789da9e",
    "reference_technicalFace_ambientOcclusion.png": "2b4a242c6182d6b4f004d99c402e8355c6f67f911926e05dd623a94140ed5524",
    "reference_technicalFace_roughness.png": "24a664ea38c8dbf70bd0593f843d89682b66553ffe2efcd4f8a021666452559c",
    "reference_technicalBack_baseColor.png": "9090ffd767b02bb424f03f7b8536acbba381f1d3b10fcb77fa3d397df021b20e",
    "reference_technicalBack_opacity.png": "2748d2cfced21496ffa0d0e12e535d6ece7671da5a7a7412a4f73300413b5f4e",
    "reference_technicalBack_normal.png": "3a324796f74eaa5cee6050f40f1e933849543682b577f7300024509cbe78fc76",
    "reference_technicalBack_height.png": "3c3e5007f04bdc909761141dd44c265be4b5a733a51d0a3441b6593b71cc5449",
    "reference_technicalBack_ambientOcclusion.png": "2f6216c2e81c51f1388c8ae2334b94f57c1ba5dafeda92a3922f75815d69793d",
    "reference_technicalBack_roughness.png": "a5c2b089adebc5efdbc045ff73c7daf3ede0281c706c6ec14abd3d3bffe24414",
    "metadata.json": "7edbcbc0dd7805eef10fa9fb590ab0ab3e90fd689f486a26224a7101a5b1dbd1"
  }
};

export function checkStructureTextureBaseline(output, caseName) {
  const expected = STRUCTURE_TEXTURE_BASELINE_HASHES[caseName];
  assert.ok(expected, '(l) known structure texture baseline');
  const files = { ...output.files, 'metadata.json': Buffer.from(JSON.stringify(output.metadata, null, 2) + '\n') };
  assert.deepEqual(Object.keys(files).sort(), Object.keys(expected).sort(), '(l) exact PNG and metadata inventory');
  for (const [name, bytes] of Object.entries(files)) assert.equal(sha256(bytes), expected[name],
    '(l) unchanged generated structure texture bytes: ' + caseName + '/' + name);
  return { files: Object.keys(files).length, pngAndMetadataSha256Exact: true, fuzzSource: 'generated' };
}
