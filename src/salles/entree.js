// L'entrée : le portrait derrière un verre, devant les rideaux fermés.
import * as THREE from 'three';
import { creerTableau } from '../scene/cadre.js';
import { matiereVerre } from '../scene/photo.js';

const LARGEUR = 5;
const HAUTEUR = 5.4;

function creerRideau(cote, matieres) {
  const g = new THREE.PlaneGeometry(1, 1, 110, 10);
  const depart = g.attributes.position.array.slice();
  const p = g.attributes.position;
  let dernier = -1;
  return {
    objet: new THREE.Mesh(g, matieres.velours),
    ouvrir(o) {
      if (Math.abs(o - dernier) < 0.0005) return;
      dernier = o;
      for (let i = 0; i < p.count; i++) {
        const u = depart[i * 3] + 0.5; // 0 au centre de la scène, 1 sur le côté
        const v = depart[i * 3 + 1] + 0.5; // 0 en bas, 1 en haut
        const drape = o * (1 - 0.3 * Math.sin(v * Math.PI * 0.5)); // le haut s'ouvre un peu moins que le bas
        const x = LARGEUR - (1 - u) * LARGEUR * (1 - drape * 0.72);
        const pli = Math.sin(u * 62 + Math.sin(u * 17) * 1.2) * (0.085 + o * 0.1) + Math.sin(u * 23 + v) * 0.04;
        p.setXYZ(i, cote * x, v * HAUTEUR, pli);
      }
      p.needsUpdate = true;
      g.computeVertexNormals();
    },
  };
}

export const FORMAT_PORTRAIT = { taille: 1.15 };

export function creerEntree({ matieres, texture, modeles }) {
  const groupe = new THREE.Group();
  const rideaux = [-1, 1].map((c) => creerRideau(c, matieres));
  rideaux.forEach((r) => { r.objet.position.z = -0.4; groupe.add(r.objet); });

  const tringle = new THREE.Mesh(new THREE.BoxGeometry(10.4, 0.3, 0.5), matieres.or);
  tringle.position.set(0, HAUTEUR + 0.05, -0.4);
  const sol = new THREE.Mesh(new THREE.PlaneGeometry(12, 7), matieres.sol);
  sol.rotation.x = -Math.PI / 2;
  sol.position.z = 2.6;
  const tapis = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 12), matieres.tapis);
  tapis.rotation.x = -Math.PI / 2;
  tapis.position.set(0, 0.006, -0.5);

  const verre = matiereVerre(texture);
  const portrait = creerTableau({ matiere: verre, ratio: texture.userData.ratio, ...FORMAT_PORTRAIT, matieres, modele: modeles.cadre });
  portrait.position.set(0, 1.75, 0);
  groupe.add(tringle, sol, tapis, portrait);

  return {
    groupe,
    appliquer({ verre: v, rideau, envol }) {
      verre.uniforms.verre.value = v;
      rideaux.forEach((r) => r.ouvrir(rideau));
      portrait.position.y = 1.75 + envol * 4.2; // le portrait remonte dans les cintres, comme un décor de théâtre
      portrait.visible = envol < 0.99;
    },
  };
}
