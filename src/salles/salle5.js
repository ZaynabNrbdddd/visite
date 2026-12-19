// Salle 5 : presque rien. Le noir, la bougie et trois cadres.
import * as THREE from 'three';

export const salle5 = {
  modeles: [],
  // Le noir se referme juste derrière le tableau regardé : le suivant reste invisible
  brume: (d) => [d * 1.25, d * 2.1],
  clarte: 0.8,
  depart: { x: 0.4, y: 1.7, z: 7.5, rx: 0, ry: 0 },
  plan: [
    { pos: [1.35, 1.75, 0], taille: 1.4, trajet: 3, pause: 2.1 },
    { pos: [-1.35, 1.75, -8], taille: 1.4, trajet: 3.4, pause: 2.1 },
    { pos: [1.35, 1.75, -16], taille: 1, marge: 0.2, moulure: 0.15, part: 0.86, trajet: 3.4, pause: 2.6 },
  ],
  sortie: { z: '+=0.5' },

  creer({ matieres }) {
    const groupe = new THREE.Group();
    const sol = new THREE.Mesh(new THREE.PlaneGeometry(14, 40), matieres.sol);
    sol.rotation.x = -Math.PI / 2;
    sol.position.z = -10;
    groupe.add(sol);
    return { groupe };
  },
};
