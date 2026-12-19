// Allège les modèles : moins de triangles, textures de 1024 pixels au plus, compression.
// Usage : node scripts/alleger.mjs [nom...]   Lit modeles/textures/, écrit public/modeles/.
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dedup, flatten, join, meshopt, prune, simplify, textureCompress, weld } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';
import { stat } from 'node:fs/promises';
import sharp from 'sharp';

const CIBLES = { cadre: 9000, bougeoir: 6000, fleur: 1800, luth: 8000, rampe: 4000 };
await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready, MeshoptSimplifier.ready]);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });
const triangles = (d) => d.getRoot().listMeshes().flatMap((m) => m.listPrimitives()).reduce((s, p) => s + (p.getIndices()?.getCount() ?? p.getAttribute('POSITION').getCount()) / 3, 0);

for (const nom of process.argv.length > 2 ? process.argv.slice(2) : Object.keys(CIBLES)) {
  const d = await io.read(`modeles/textures/${nom}.glb`);
  const avant = triangles(d);
  await d.transform(dedup(), flatten(), join(), weld());
  // Plusieurs passes : chacune repart d'un modèle déjà plus simple
  for (let i = 0; i < 4 && triangles(d) > CIBLES[nom] * 1.1; i++) {
    await d.transform(simplify({ simplifier: MeshoptSimplifier, ratio: CIBLES[nom] / triangles(d), error: 0.01 * 2 ** i }), prune());
  }
  // Dernier recours pour les formes très découpées : on autorise les fusions à travers les bords des textures
  for (let i = 0; i < 4 && triangles(d) > CIBLES[nom] * 1.1; i++) {
    for (const p of d.getRoot().listMeshes().flatMap((m) => m.listPrimitives())) {
      const index = new Uint32Array(p.getIndices().getArray());
      const points = new Float32Array(p.getAttribute('POSITION').getArray());
      const voulu = Math.floor((index.length * CIBLES[nom]) / triangles(d) / 3) * 3;
      const [simple] = MeshoptSimplifier.simplify(index, points, 3, voulu, 0.02 * 2 ** i, ['Permissive', 'Prune']);
      p.setIndices(d.createAccessor().setType('SCALAR').setArray(simple).setBuffer(d.getRoot().listBuffers()[0]));
    }
    await d.transform(prune());
  }
  const cote = nom === 'bougeoir' || nom === 'rampe' ? 512 : 1024;
  await d.transform(
    textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [cote, cote], quality: 82 }),
    prune(),
    meshopt({ encoder: MeshoptEncoder, level: 'medium' }),
  );
  const sortie = `public/modeles/${nom}.glb`;
  await io.write(sortie, d);
  console.log(`${nom} : ${avant} vers ${triangles(d)} triangles, ${Math.round((await stat(sortie)).size / 1024)} Ko, ${d.getRoot().listTextures().length} textures`);
}
