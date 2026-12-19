// L'œuvre du jour : un seul tableau sur un mur du musée.
import * as THREE from 'three';
import { boite, lueur } from '../scene/outils.js';

export const jour = {
  modeles: [],
  brume: () => [6, 19],
  clarte: 1.2,
  plan: [{ pos: [0, 1.78, 0.11], taille: 1.4 }],
  creer({ matieres }) {
    const groupe = new THREE.Group();
    const mur = new THREE.Mesh(new THREE.PlaneGeometry(27, 6.6), matieres.mur);
    mur.position.y = 3.3;
    groupe.add(mur, boite(27, 0.85, 0.03, matieres.bois, 0, 0.6, 0.015), boite(27, 0.07, 0.06, matieres.bois, 0, 1.02, 0.03), lueur(matieres, 5, 5.6, 0, 2, 0.02));
    return { groupe };
  },
};
