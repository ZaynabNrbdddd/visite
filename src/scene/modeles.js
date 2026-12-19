// Charge les modèles sculptés. S'il en manque un, la scène utilise sa version en code.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

// Les fichiers sont compressés (nombres entiers, échelle à part). On repasse en nombres simples, à la bonne taille.
function extraire(scene) {
  scene.updateMatrixWorld(true);
  let objet;
  scene.traverse((o) => { if (o.isMesh && !objet) objet = o; });
  const g = new THREE.BufferGeometry();
  for (const [nom, a] of Object.entries(objet.geometry.attributes)) {
    const valeurs = new Float32Array(a.count * a.itemSize);
    for (let i = 0; i < a.count; i++) for (let k = 0; k < a.itemSize; k++) valeurs[i * a.itemSize + k] = a.getComponent(i, k);
    g.setAttribute(nom, new THREE.BufferAttribute(valeurs, a.itemSize));
  }
  g.setIndex(objet.geometry.index);
  g.applyMatrix4(objet.matrixWorld);
  g.computeBoundingBox();
  return { geometry: g, material: objet.material };
}

function poser(geometry, hauteur) {
  const { min, max } = geometry.boundingBox;
  geometry.translate(-(min.x + max.x) / 2, -min.y, -(min.z + max.z) / 2);
  geometry.scale(hauteur / (max.y - min.y), hauteur / (max.y - min.y), hauteur / (max.y - min.y));
  geometry.computeBoundingBox();
}

const PREPARER = {
  cadre({ geometry, material }) {
    geometry.center();
    // Le fond plein du modèle est ramené à zéro : la photo se pose juste devant
    const p = geometry.attributes.position;
    let fond = -Infinity;
    for (let i = 0; i < p.count; i++) if (Math.abs(p.getX(i)) < 0.45 && Math.abs(p.getY(i)) < 0.5) fond = Math.max(fond, p.getZ(i));
    if (Number.isFinite(fond)) geometry.translate(0, 0, -fond);
    geometry.computeBoundingBox();
    // Largeur réelle de la moulure sur chaque axe : du bord extérieur jusqu'au premier relief intérieur
    const { max } = geometry.boundingBox;
    const ouverture = [Infinity, Infinity];
    for (let i = 0; i < p.count; i++) {
      if (p.getZ(i) < 0.008) continue;
      const x = Math.abs(p.getX(i));
      const y = Math.abs(p.getY(i));
      if (y < 0.5) ouverture[0] = Math.min(ouverture[0], x);
      if (x < 0.45) ouverture[1] = Math.min(ouverture[1], y);
    }
    geometry.userData.epaisseur = [max.x - ouverture[0], max.y - ouverture[1]];
    return { geometry, material };
  },
  bougeoir({ geometry, material }) {
    poser(geometry, 0.3);
    // L'anse décale le centre : on recentre sur la mèche, le point le plus haut
    const p = geometry.attributes.position;
    const haut = geometry.boundingBox.max.y;
    const meche = new THREE.Vector3();
    let n = 0;
    for (let i = 0; i < p.count; i++) if (p.getY(i) > haut * 0.97) { meche.add(new THREE.Vector3().fromBufferAttribute(p, i)); n += 1; }
    meche.divideScalar(n);
    geometry.translate(-meche.x, 0, -meche.z);
    return new THREE.Mesh(geometry, material);
  },
  fleur({ geometry, material }) {
    poser(geometry, 1);
    material.side = THREE.DoubleSide;
    // Un peu de lumière propre : les pétales sombres restent visibles la nuit
    material.emissive = new THREE.Color('#ffffff');
    material.emissiveMap = material.map;
    material.emissiveIntensity = 0.3;
    return { geometry, material };
  },
  rampe({ geometry, material }) {
    poser(geometry, 1.04);
    return { geometry, material };
  },
  luth({ geometry, material }) {
    poser(geometry, 0.86);
    return new THREE.Mesh(geometry, material);
  },
};

const chargeur = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);

export async function chargerModele(nom) {
  try {
    const { scene } = await chargeur.loadAsync(`${import.meta.env.BASE_URL}modeles/${nom}.glb`);
    return PREPARER[nom](extraire(scene));
  } catch (erreur) {
    console.warn(`Modèle ${nom} indisponible`, erreur);
    return null;
  }
}
