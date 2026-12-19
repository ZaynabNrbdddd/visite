// Salle 2 : le grand escalier. Une volée centrale vers le palier, puis une montée le long du mur.
import * as THREE from 'three';
import { boite, lueur, matrice, repeter, tourne } from '../scene/outils.js';
import { matiereFenetre } from '../scene/fenetre.js';

const MARCHE = { h: 0.15, p: 0.36 };
const N = 16; // marches de la volée centrale
const PALIER = N * MARCHE.h;
const DEMI = 1.75; // demi-largeur de la volée centrale
const FOND = 2.2; // profondeur du palier
const PENTE = MARCHE.h / MARCHE.p;
const sol = (x) => PALIER + Math.max(0, Math.abs(x) - DEMI) * PENTE;

const place = (x) => [x, sol(x) + 1.95, 0.1];
export const salle2 = {
  modeles: ['rampe'],
  brume: () => [7, 26],
  clarte: 2.1,
  depart: { x: 0, y: 1.5, z: 17.5, rx: 0.13, ry: 0 },
  plan: [
    { pos: [0, PALIER + 1.95, 0.1], taille: 1.7, trajet: 4 },
    { pos: place(5), taille: 1.45, trajet: 2.8, incline: -0.2, recul: 2.6 },
    { pos: place(9.4), taille: 1.45, trajet: 2.8, incline: -0.2, recul: 2.6 },
    { pos: place(13.8), taille: 1, marge: 0.2, moulure: 0.15, part: 0.86, trajet: 2.8, incline: -0.2, recul: 2.6 },
  ],
  sortie: { x: '+=1.8', y: '+=0.75' },

  creer({ matieres, modeles, ambiance }) {
    const groupe = new THREE.Group();
    const mur = new THREE.Mesh(new THREE.PlaneGeometry(44, 16), matieres.mur);
    mur.position.set(4, 8, 0);
    const bas = new THREE.Mesh(new THREE.PlaneGeometry(44, 24), matieres.sol);
    bas.rotation.x = -Math.PI / 2;
    bas.position.set(4, 0, 12);
    groupe.add(mur, bas);

    // Marches
    const marches = [];
    const tapis = [];
    for (let i = 0; i < N; i++) {
      const h = (i + 1) * MARCHE.h;
      const z = FOND + (N - i - 0.5) * MARCHE.p;
      marches.push(matrice([0, h / 2, z], [DEMI * 2, h, MARCHE.p]));
      tapis.push(matrice([0, h / 2 + 0.008, z + 0.008], [DEMI * 1.15, h, MARCHE.p]));
    }
    marches.push(matrice([0, PALIER / 2, FOND / 2], [DEMI * 2, PALIER, FOND]));
    tapis.push(matrice([0, PALIER / 2 + 0.008, FOND / 2], [DEMI * 1.15, PALIER, FOND]));
    for (const cote of [-1, 1]) for (let i = 0; i < (cote > 0 ? 44 : 22); i++) {
      const h = PALIER + (i + 1) * MARCHE.h;
      const x = cote * (DEMI + (i + 0.5) * MARCHE.p);
      marches.push(matrice([x, h / 2, FOND / 2], [MARCHE.p, h, FOND]));
      tapis.push(matrice([x - cote * 0.008, h / 2 + 0.008, FOND / 2], [MARCHE.p, h, FOND * 0.55]));
    }
    const cube = new THREE.BoxGeometry(1, 1, 1);
    groupe.add(repeter(cube, matieres.pierre, marches), repeter(cube, matieres.tapis, tapis));

    // Rampes : le même module, penché pour suivre les marches
    if (modeles.rampe) {
      const { geometry, material } = modeles.rampe;
      const L = 1.9;
      const rampes = [];
      const penche = (pente) => new THREE.Matrix4().set(1, 0, 0, 0, pente, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1);
      for (const x of [-DEMI + 0.1, DEMI - 0.1]) for (let i = 0; i < 3; i++) {
        const z = FOND + 0.95 + i * L;
        rampes.push(matrice([x, PALIER - (z - FOND) * PENTE + 0.08, z], [1, 1, 1], [0, -Math.PI / 2, 0]).multiply(penche(-PENTE)));
      }
      for (const cote of [-1, 1]) for (let i = 0; i < (cote > 0 ? 8 : 4); i++) {
        const x = cote * (DEMI + 0.95 + i * L);
        rampes.push(matrice([x, sol(x) + 0.08, FOND - 0.1]).multiply(penche(cote * PENTE)));
      }
      groupe.add(repeter(geometry, material, rampes));
    }

    // Deux lampadaires au pied, deux colonnes dans le hall
    for (const c of [-1, 1]) {
      const pied = FOND + N * MARCHE.p + 0.2;
      groupe.add(tourne([[0, 0], [0.26, 0], [0.26, 0.12], [0.18, 0.2], [0.18, 0.95], [0.25, 1.02], [0.25, 1.12], [0.05, 1.16], [0.04, 1.5], [0.07, 1.6], [0.03, 1.7], [0.03, 2.1], [0.1, 2.16], [0, 2.17]], matieres.or, c * (DEMI + 0.1), 0, pied));
      const boule = new THREE.Mesh(new THREE.SphereGeometry(0.13, 20, 14), matieres.verreChaud);
      boule.position.set(c * (DEMI + 0.1), 2.3, pied);
      groupe.add(boule, lueur(matieres, 4, 4, c * (DEMI + 0.1), 2.3, pied + 0.15));
      groupe.add(tourne([[0, 0], [0.62, 0], [0.62, 0.3], [0.46, 0.42], [0.4, 0.6], [0.36, 8], [0.5, 8.2], [0.62, 8.4], [0.62, 8.8]], matieres.pierre, c * 4.1, 0, 10.6, 32));
    }

    // Hautes fenêtres entre les tableaux
    const vitre = matiereFenetre(ambiance, { carreaux: [3, 7], metres: [1.25, 3.1], cintre: true });
    for (const x of [-7.2, -2.8, 2.6, 7.2, 11.6, 16]) {
      const f = new THREE.Mesh(new THREE.PlaneGeometry(1.25, 3.1), vitre);
      f.position.set(x, sol(x) + 2.5, 0.03);
      groupe.add(f, boite(1.5, 0.1, 0.2, matieres.or, x, sol(x) + 0.92, 0.08));
    }
    for (const { pos } of salle2.plan) groupe.add(lueur(matieres, 5, 5.4, pos[0], pos[1] + 0.2, 0.02));
    for (const c of [-1, 1]) groupe.add(lueur(matieres, 5, 5.4, c * 5, sol(5) + 2, 0.02));
    return { groupe, animer: (temps) => { vitre.uniforms.temps.value = temps; } };
  },
};
