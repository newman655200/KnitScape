/** Frozen FT-2b baseline, main 49a1d57; 2026-12-03, Node 20.17.0 win32 x64.
 * 66 per-yarn xyz Float64LE hashes plus six complete review summary hashes.
 * No excluded summary fields. Runtime never reads the external baseline archive.
 */
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
export const geometryBaseline = {
  "all-k-kb-0.0002": {
    "summarySha256": "1940b00cdd2254f45fbc76f53d8643b411c241969e3e2b6170374de98ac66d8c",
    "centerlines": [
      {
        "id": "feed-0:main:all-k-main",
        "pointCount": 48,
        "sha256": "6da6d8821c716cd733380cf16bf14886fba01d2340005b349b7727ac68d37e72"
      }
    ]
  },
  "all-k-kb-0.002": {
    "summarySha256": "3b200fc836b3bda8910a3ed406064bd35ceb3e0f3bf787085ae1e92b23854735",
    "centerlines": [
      {
        "id": "feed-0:main:all-k-main",
        "pointCount": 48,
        "sha256": "0e0462852210ce99a9daad39b5889d2f2a276cd34057fd59b8dd585e6dc977c9"
      }
    ]
  },
  "loose-kb-0.0002": {
    "summarySha256": "eb8594a3a0c56fe7030de7bd5cafd6c542781ea0d24023e26270946a5a332ba9",
    "centerlines": [
      {
        "id": "feed-0:main:yarn-1793283489150",
        "pointCount": 192,
        "sha256": "458603e0304351f8ddeca9b6b06878dd06ce4c44f48ae0dd76eeeec7bd17d225"
      },
      {
        "id": "feed-0:plating:yarn-1793283489292",
        "pointCount": 192,
        "sha256": "e5e8cd46898cd67f0f530b071b43ffeb8755a82d81c2e2abd443022d498fcec5"
      },
      {
        "id": "feed-1:main:yarn-1793283489150",
        "pointCount": 192,
        "sha256": "ccfa5c65250396f99e573953142fa97ca878d24fed61246239d4d6a02ca374d6"
      },
      {
        "id": "feed-1:plating:yarn-1793283489292",
        "pointCount": 192,
        "sha256": "e0c0325c25cc2222c6cc29ccfbc622fbfd0a838ecd4a54aaec7415414b4aafe4"
      },
      {
        "id": "feed-2:main:yarn-1793283489150",
        "pointCount": 192,
        "sha256": "4b5e5b74bf44bd7fced8a3bde73dcc3b1b9e68f678affca8e9f4351f6b71e83f"
      },
      {
        "id": "feed-2:plating:yarn-1793283489292",
        "pointCount": 192,
        "sha256": "7a06720c8c2eea19865dc20eb49a55c8cc62881ac54672403637b58acf45dc0a"
      },
      {
        "id": "feed-3:main:yarn-1793283489150",
        "pointCount": 192,
        "sha256": "173677ff162a24e9fb7fa1832480638bcd676f8db4f8cac715f9af2fdaee4a7d"
      },
      {
        "id": "feed-3:plating:yarn-1793283489292",
        "pointCount": 192,
        "sha256": "43c09116435400b3f9996fe3bb9a88b8c93119c3068e82258a3dff25c17e96a0"
      },
      {
        "id": "feed-4:main:yarn-1793283489150",
        "pointCount": 192,
        "sha256": "5cd7a9fb02c0fdb3b1f7d60f1729507d8b9fc79072cb7141418bba8406c82931"
      },
      {
        "id": "feed-4:plating:yarn-1793283489292",
        "pointCount": 192,
        "sha256": "9bd527f42dcd98f3306a457e7118b5b7fc23519c6896e58fe12a2030a25957f9"
      },
      {
        "id": "feed-5:main:yarn-1793283489150",
        "pointCount": 192,
        "sha256": "1c7f2f43fee2a495b2c889c5e95842b2fbd5459034b7e458c4e3feed5e0e0cad"
      },
      {
        "id": "feed-5:plating:yarn-1793283489292",
        "pointCount": 192,
        "sha256": "d7e956e715eb595a01bd32f4557a210c2472748d12b1f485bd3e6cd38602203d"
      },
      {
        "id": "feed-6:main:yarn-1793283489150",
        "pointCount": 192,
        "sha256": "1886d54b7d2c1d98788bb33d62cbc8287938ee7a2a32eb12405ff4d2c839ccab"
      },
      {
        "id": "feed-6:plating:yarn-1793283489292",
        "pointCount": 192,
        "sha256": "d96958f319bdd6b36b6b81ab60e0f5b7d67eea4e39f8aff6a2eb748c56040fcf"
      },
      {
        "id": "feed-7:main:yarn-1793283489150",
        "pointCount": 192,
        "sha256": "f93a1063d9e1af1e0d86b7fefb9584ee5a1d67d45b3a3b89e7064c46cd96f410"
      },
      {
        "id": "feed-7:plating:yarn-1793283489292",
        "pointCount": 192,
        "sha256": "d18ba45f52d530a2b1b3366a2116eeba85b1420a8563c19b44d1809a81ab9185"
      }
    ]
  },
  "loose-kb-0.002": {
    "summarySha256": "1d93c3d337e6ba8993ecf22c326b25f0950edf29d4e1909a4ba6fc47d940af4f",
    "centerlines": [
      {
        "id": "feed-0:main:yarn-1793283489150",
        "pointCount": 192,
        "sha256": "2fa07b66676a730f901eefa96179cb3da1b8388ba1b1e08b4de62bdd5f6767c1"
      },
      {
        "id": "feed-0:plating:yarn-1793283489292",
        "pointCount": 192,
        "sha256": "df2ab8193126aaeb10587d72b319fd0cddb9518735baa091dfd62838cd0a37c0"
      },
      {
        "id": "feed-1:main:yarn-1793283489150",
        "pointCount": 192,
        "sha256": "13427b83a8cecfea009b43a234dd03e7810d7583f4dc0f8017315a120c7c4b4c"
      },
      {
        "id": "feed-1:plating:yarn-1793283489292",
        "pointCount": 192,
        "sha256": "25087949348f6ef1a43d4d67c21801e9d6fcf95d90803f2d2f2dd7ba19fa180b"
      },
      {
        "id": "feed-2:main:yarn-1793283489150",
        "pointCount": 192,
        "sha256": "dad7fe2a0c7d631b685050775a1afb0535549b500e4818dab576e29bb5416ab4"
      },
      {
        "id": "feed-2:plating:yarn-1793283489292",
        "pointCount": 192,
        "sha256": "7fb8d99c6a3bb0906156e66d23d8576077fa38e43ee10a82064eb361d92e176e"
      },
      {
        "id": "feed-3:main:yarn-1793283489150",
        "pointCount": 192,
        "sha256": "2ea3f5eb0a5fdc76caab978c46ee68254507f67664aaa9baa041b0e579a5c104"
      },
      {
        "id": "feed-3:plating:yarn-1793283489292",
        "pointCount": 192,
        "sha256": "83b0d680023798c66c9b93a4be46e5c997d9fa3f10f5b0a8fdb769339a81a740"
      },
      {
        "id": "feed-4:main:yarn-1793283489150",
        "pointCount": 192,
        "sha256": "763d8a0dd7770d03cd4fdf89509eacf53693c599694c2f49b6c206d753e1391b"
      },
      {
        "id": "feed-4:plating:yarn-1793283489292",
        "pointCount": 192,
        "sha256": "c0cc2f9071309cf64ee9eec2869cd0b9e1fec14f1a52f06ad74d9a95886ae4cb"
      },
      {
        "id": "feed-5:main:yarn-1793283489150",
        "pointCount": 192,
        "sha256": "c1f9c68ee637149886f6012446959a0269406269221d6fcd9e12af559e298b2d"
      },
      {
        "id": "feed-5:plating:yarn-1793283489292",
        "pointCount": 192,
        "sha256": "a6d3e2470f51c464b0c165d476141375bf94cb7d1d4836f89eb9a063ac896865"
      },
      {
        "id": "feed-6:main:yarn-1793283489150",
        "pointCount": 192,
        "sha256": "d06ae6a2f2726d0438976899d5cb56f0e468504ba574d786fdf210d77df693f6"
      },
      {
        "id": "feed-6:plating:yarn-1793283489292",
        "pointCount": 192,
        "sha256": "8afc6897853a0dc305fb7be19c2d61eee6f91f3419e8fbf545beb54737d5a41f"
      },
      {
        "id": "feed-7:main:yarn-1793283489150",
        "pointCount": 192,
        "sha256": "c8ca3381b651ad6bd9b28a5c1fa12bd148fc9a6120b9fcc21ca9888ca28fa9e0"
      },
      {
        "id": "feed-7:plating:yarn-1793283489292",
        "pointCount": 192,
        "sha256": "3c4dae2408055ed836817baed0c5e4ce379d1633ee9aeeba2e99927038eeca44"
      }
    ]
  },
  "reference-kb-0.0002": {
    // FT-3-3 同一步优先配对：配对记录变化，中心线不变；旧值 650aaf0b90d96a07eb9ed41b83f2bd5e57303b3c180a8ad00d275ab122571dfc
    "summarySha256": "d78d8c8f2f9cc906eeea42e93bf761e98fca32a41360f8a61af1f9bee0092f59",
    "centerlines": [
      {
        "id": "feed-0:main:yarn-1793283489150",
        "pointCount": 192,
        "sha256": "366ce351636bf22efa3dccc5ecfeb4192e947cbc476458bfef1d4a53b39a8bc7"
      },
      {
        "id": "feed-0:plating:yarn-1793283489292",
        "pointCount": 192,
        "sha256": "74ead42eefa6c000f51dd436f74058d2e297302d6d748d1c5d8676ba1a0828e8"
      },
      {
        "id": "feed-1:main:yarn-1793283489150",
        "pointCount": 192,
        "sha256": "8e730afb78ecf78690822e38b636c1b24f5b96a1275b8cb1cec25385982c8f86"
      },
      {
        "id": "feed-1:plating:yarn-1793283489292",
        "pointCount": 192,
        "sha256": "a3b1485b6518e5a13f848861a761eb61fdace5967adb18940c1a6731fff93b6d"
      },
      {
        "id": "feed-2:main:yarn-1793283489150",
        "pointCount": 192,
        "sha256": "4adf155c3c02cdffa71c957063ceb44c6f24f8b06a07a4eb0cf104f988197dc3"
      },
      {
        "id": "feed-2:plating:yarn-1793283489292",
        "pointCount": 192,
        "sha256": "72be7eef22e8277fb9e1764cafd45a0f1e8c64e0c810a41c0b502c20b4bdc7a3"
      },
      {
        "id": "feed-3:main:yarn-1793283489150",
        "pointCount": 192,
        "sha256": "5983ea6de4c3dea17804f7fdbb188094fcbc4307bab56dde210651dac575ca67"
      },
      {
        "id": "feed-3:plating:yarn-1793283489292",
        "pointCount": 192,
        "sha256": "c00bb82b67e00c82295a5b2bb440317bdaef5c5225e02f6bfb0c6cce9b5e36a4"
      },
      {
        "id": "feed-4:main:yarn-1793283489150",
        "pointCount": 192,
        "sha256": "e6701c31867ff2d03c5586d3eeac6fcea2e8f2f4e59bd368d8706f5c567faae4"
      },
      {
        "id": "feed-4:plating:yarn-1793283489292",
        "pointCount": 192,
        "sha256": "bfe3975f5356605cef6894833243fcbd897d5a3b0d81929994e7a81b49f53723"
      },
      {
        "id": "feed-5:main:yarn-1793283489150",
        "pointCount": 192,
        "sha256": "39175c797b2d4075073189d1ace69ea123104465e890f82e0643a94e8ec9e8ac"
      },
      {
        "id": "feed-5:plating:yarn-1793283489292",
        "pointCount": 192,
        "sha256": "227e9725af6ceac97990ed856e69031be84bcbb0b3e6e843e183a3522df18ae2"
      },
      {
        "id": "feed-6:main:yarn-1793283489150",
        "pointCount": 192,
        "sha256": "60a8784e16042b2f8b1dd92b03ec8662387211b337fd9f0e264b4d5d1365c23c"
      },
      {
        "id": "feed-6:plating:yarn-1793283489292",
        "pointCount": 192,
        "sha256": "ece812c9513db6261454179f1c347c267914781f8b31de87d5442bb72c4e02cd"
      },
      {
        "id": "feed-7:main:yarn-1793283489150",
        "pointCount": 192,
        "sha256": "2ff73c890808cee5180c022926372dd4625ef21a60e17939a5b4cd4ab5a028a4"
      },
      {
        "id": "feed-7:plating:yarn-1793283489292",
        "pointCount": 192,
        "sha256": "430a859440f49361577cbeac9f7a6820a1a0a3b4e639abf8702b366cb65580e2"
      }
    ]
  },
  "reference-kb-0.002": {
    // FT-3-3 同一步优先配对：配对记录变化，中心线不变；旧值 d632c4f04ea723248786b2468c9f70e0b316f22e5bee23ab56016aa577ef24db
    "summarySha256": "610197cd0c8bd7dc5a9021ee0b7b2b1ee8e66ad024d20d4807de33a99e92804c",
    "centerlines": [
      {
        "id": "feed-0:main:yarn-1793283489150",
        "pointCount": 192,
        "sha256": "ee8c54157788f97d6554b6543d4dbb0cc584604df14205449a8b10b8b51bec88"
      },
      {
        "id": "feed-0:plating:yarn-1793283489292",
        "pointCount": 192,
        "sha256": "c59a70d5cebe60b626452f3dc7757abd09fc0922a6cef0b2969d54ab2506f02b"
      },
      {
        "id": "feed-1:main:yarn-1793283489150",
        "pointCount": 192,
        "sha256": "e63fa68deb151337cbd7d292cef8a74fbc9728afad0a733a8242dc6d47baa4c2"
      },
      {
        "id": "feed-1:plating:yarn-1793283489292",
        "pointCount": 192,
        "sha256": "8e1afbc045f394dadec1639fd3f7dc15ad7e981265dc50932ad5f869fc05c270"
      },
      {
        "id": "feed-2:main:yarn-1793283489150",
        "pointCount": 192,
        "sha256": "8212568422e338fa4a9ebf9aa2bcf3b78d726340e65ddac0220e59178830b6f8"
      },
      {
        "id": "feed-2:plating:yarn-1793283489292",
        "pointCount": 192,
        "sha256": "02dddadfa8bf4b30aacd5dfbacf9a4d4931f7800d38cc36eb09908a254907cff"
      },
      {
        "id": "feed-3:main:yarn-1793283489150",
        "pointCount": 192,
        "sha256": "e5d3ddf20d41ab11da6ea2007440b37420a6adb9901cdacdb92a65ace5b46716"
      },
      {
        "id": "feed-3:plating:yarn-1793283489292",
        "pointCount": 192,
        "sha256": "8b25afb23cd6a119e294d5bf99ad98687d5007f9b2dc9b3f358c2aac46cefc02"
      },
      {
        "id": "feed-4:main:yarn-1793283489150",
        "pointCount": 192,
        "sha256": "507ca2523ec8fb2c66a9c8c774be03814a867c50bc9c124435f9f022da4306fb"
      },
      {
        "id": "feed-4:plating:yarn-1793283489292",
        "pointCount": 192,
        "sha256": "521afbd7f52e14044dc052918d5488977b316ed1062472dcf88b2f59a6289423"
      },
      {
        "id": "feed-5:main:yarn-1793283489150",
        "pointCount": 192,
        "sha256": "a5ae3c973342cdedb588e4fd6d2d32a9ac41d9692a56ea3827455d4cb35a69a8"
      },
      {
        "id": "feed-5:plating:yarn-1793283489292",
        "pointCount": 192,
        "sha256": "9df70826af3b4eea0e3eb91026237aea368be033167c47daef0a49663d1543f1"
      },
      {
        "id": "feed-6:main:yarn-1793283489150",
        "pointCount": 192,
        "sha256": "3cfb87fe4d002f9ab4b9d48cabfb17432e289ffa5eb0c311dabdaf51a84f0f19"
      },
      {
        "id": "feed-6:plating:yarn-1793283489292",
        "pointCount": 192,
        "sha256": "c06acaae758211153da2c3968da398dc733dd18b854c5f2ae1df7299bc1691de"
      },
      {
        "id": "feed-7:main:yarn-1793283489150",
        "pointCount": 192,
        "sha256": "b25fd2a3325df27b7b07c67b49bee9187d14d4f6d526f48011aec32fe5efb32f"
      },
      {
        "id": "feed-7:plating:yarn-1793283489292",
        "pointCount": 192,
        "sha256": "9de5e67cc3147cdad2a1963c353166b26ba2de2c84e97a991973157157632feb"
      }
    ]
  }
};
const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');
export function verifyGeometryBaseline(id, result, summaryBytes) {
  const baseline = geometryBaseline[id];
  assert.ok(baseline, `Missing frozen geometry baseline: ${id}`);
  assert.equal(result.yarns.length, baseline.centerlines.length, `${id}: baseline yarn count`);
  result.yarns.forEach((yarn, index) => {
    const expected = baseline.centerlines[index];
    assert.equal(yarn.id, expected.id, `${id}: yarn ${index} identity`);
    assert.equal(yarn.points.length, expected.pointCount, `${id}: yarn ${yarn.id} point count`);
    const bytes = Buffer.alloc(yarn.points.length * 3 * 8);
    yarn.points.forEach((point, p) => point.forEach((value, axis) => bytes.writeDoubleLE(value, (3 * p + axis) * 8)));
    assert.equal(sha256(bytes), expected.sha256, `${id}: first differing yarn ${yarn.id}; Float64LE SHA-256`);
  });
  assert.equal(sha256(summaryBytes), baseline.summarySha256, `${id}: entire summary.json SHA-256 (no excluded fields)`);
  return { case: id, centerlines: baseline.centerlines.length, summary: true, excludedFields: [] };
}
