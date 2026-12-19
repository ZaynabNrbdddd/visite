// Salle 1 : un cabinet de curiosités. La caméra glisse entre des objets posés à plusieurs profondeurs.
import * as THREE from 'three';
import { boite, hasard, lueur } from '../scene/outils.js';

const MUR = -11;
const COULEURS = ['#5a0a10', '#3a1216', '#45462a', '#6b4a3c', '#2b1b14', '#7a6038', '#4b2420', '#20110f'];

// Les tableaux, espacés le long du mur. Les petites photos ont un large passe-partout.
export const planSalle1 = [
  { pos: [0, 1.78, MUR + 0.11], taille: 1.45 },
  { pos: [5.2, 1.78, MUR + 0.11], incline: -0.1, taille: 0.92, marge: 0.2, moulure: 0.15, part: 0.86 },
  { pos: [10.6, 1.78, MUR + 0.11], incline: -0.1, taille: 1.4 },
  { pos: [12.75, 1.78, MUR + 0.11], taille: 1.18 },
];

function creerLivres(places, matieres) {
  const livres = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), matieres.livre, places.length);
  const o = new THREE.Object3D();
  places.forEach(({ pos, taille, rot = [0, 0, 0], couleur }, i) => {
    o.position.set(...pos);
    o.scale.set(...taille);
    o.rotation.set(...rot);
    o.updateMatrix();
    livres.setMatrixAt(i, o.matrix);
    livres.setColorAt(i, new THREE.Color(couleur));
  });
  livres.computeBoundingSphere();
  return livres;
}

function bibliotheque(x, matieres, places, r) {
  const g = new THREE.Group();
  const [l, h, p] = [1.7, 3.5, 0.42];
  g.add(
    boite(l, h, 0.04, matieres.bois, 0, h / 2, -p / 2),
    boite(0.07, h, p, matieres.bois, -l / 2, h / 2, 0),
    boite(0.07, h, p, matieres.bois, l / 2, h / 2, 0),
    boite(l + 0.24, 0.12, p + 0.14, matieres.bois, 0, h, 0),
  );
  for (let e = 0; e < 7; e++) {
    const y = 0.12 + e * 0.5;
    g.add(boite(l, 0.045, p, matieres.bois, 0, y, 0));
    if (e === 6) break;
    let cx = -l / 2 + 0.07;
    while (cx < l / 2 - 0.1) {
      const ep = 0.028 + r() * 0.04;
      const ht = 0.27 + r() * 0.14;
      if (r() > 0.07) places.push({ pos: [x + cx + ep / 2, y + 0.025 + ht / 2, MUR + 0.24 + r() * 0.03], taille: [ep * 0.94, ht, 0.26], rot: [0, 0, r() > 0.93 ? 0.12 : 0], couleur: COULEURS[Math.floor(r() * COULEURS.length)] });
      else cx += 0.06;
      cx += ep;
    }
  }
  g.position.set(x, 0, MUR + 0.22);
  return g;
}

function table(x, z, matieres, l = 1.25) {
  const g = new THREE.Group();
  const pied = new THREE.LatheGeometry([[0.05, 0], [0.045, 0.06], [0.022, 0.12], [0.04, 0.3], [0.05, 0.42], [0.024, 0.55], [0.045, 0.7], [0.045, 0.76]].map((p) => new THREE.Vector2(...p)), 12);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const m = new THREE.Mesh(pied, matieres.bois);
    m.position.set(sx * (l / 2 - 0.09), 0, sz * 0.22);
    g.add(m);
  }
  g.add(boite(l, 0.05, 0.62, matieres.bois, 0, 0.79, 0), boite(l - 0.12, 0.09, 0.5, matieres.bois, 0, 0.72, 0));
  const ombre = new THREE.Mesh(new THREE.PlaneGeometry(l * 1.5, 1.2), matieres.ombre);
  ombre.rotation.x = -Math.PI / 2;
  ombre.position.y = 0.01;
  g.add(ombre);
  g.position.set(x, 0, z);
  return g;
}

function pile(x, y, z, n, places, r) {
  let h = y;
  for (let i = 0; i < n; i++) {
    const e = 0.035 + r() * 0.035;
    places.push({ pos: [x + (r() - 0.5) * 0.04, h + e / 2, z], taille: [0.24 + r() * 0.08, e * 0.95, 0.18 + r() * 0.04], rot: [0, (r() - 0.5) * 0.7, 0], couleur: COULEURS[Math.floor(r() * 6)] });
    h += e;
  }
}

function globe(matieres) {
  const g = new THREE.Group();
  const boule = new THREE.Mesh(new THREE.SphereGeometry(0.2, 32, 20), new THREE.MeshStandardMaterial({ color: '#45462a', roughness: 0.6 }));
  boule.position.y = 0.38;
  const anneau = (rx, ry) => { const a = new THREE.Mesh(new THREE.TorusGeometry(0.25, 0.008, 8, 48), matieres.or); a.position.y = 0.38; a.rotation.set(rx, ry, 0); return a; };
  const pied = new THREE.Mesh(new THREE.LatheGeometry([[0, 0], [0.12, 0], [0.11, 0.025], [0.025, 0.05], [0.02, 0.1], [0.035, 0.13], [0, 0.14]].map((p) => new THREE.Vector2(...p)), 20), matieres.or);
  g.add(boule, anneau(0.4, 0), anneau(Math.PI / 2, 0.2), pied);
  return g;
}

export function creerSalle1({ matieres, modeles }) {
  const groupe = new THREE.Group();
  const r = hasard(1912);
  const places = [];

  const mur = new THREE.Mesh(new THREE.PlaneGeometry(27, 6.6), matieres.mur);
  mur.position.set(6, 3.3, MUR);
  const sol = new THREE.Mesh(new THREE.PlaneGeometry(27, 12), matieres.sol);
  sol.rotation.x = -Math.PI / 2;
  sol.position.set(6, 0, -6);
  groupe.add(mur, sol);
  for (const [h, y, p] of [[0.22, 0.11, 0.07], [0.07, 1.02, 0.06], [0.12, 4.3, 0.1]]) groupe.add(boite(27, h, p, y > 4 ? matieres.or : matieres.bois, 6, y, MUR + p / 2));
  groupe.add(boite(27, 0.85, 0.03, matieres.bois, 6, 0.6, MUR + 0.015));

  // Une lueur fixe derrière chaque cadre : on devine les tableaux de loin
  for (const { pos } of planSalle1) groupe.add(lueur(matieres, 4.6, 5.2, pos[0], 2, MUR + 0.02));

  for (const bx of [-2.6, 2.6, 7.9, 15.2]) groupe.add(bibliotheque(bx, matieres, places, r));

  // Plan moyen : tables, livres, globe, instrument
  groupe.add(table(2.5, -9.5, matieres), table(8, -9.75, matieres, 1.4));
  pile(2.15, 0.815, -9.5, 5, places, r);
  pile(8.4, 0.815, -9.75, 4, places, r);
  const g1 = globe(matieres);
  g1.position.set(2.75, 0.815, -9.45);
  groupe.add(g1);
  if (modeles.luth) {
    const luth = modeles.luth.clone();
    luth.position.set(7.8, 0.83, -9.75);
    luth.rotation.set(-0.2, 0.25, 0.2);
    pile(7.62, 0.815, -9.92, 8, places, r); // les livres qui le soutiennent
    groupe.add(luth);
  }

  // Premier plan : des silhouettes qui passent tout près de la bougie
  for (const [px, pz, n] of [[3.7, -8.1, 7], [9.35, -8.2, 5]]) {
    const colonne = new THREE.Mesh(new THREE.LatheGeometry([[0, 0], [0.24, 0], [0.24, 0.08], [0.15, 0.14], [0.13, 0.5], [0.15, 0.86], [0.23, 0.93], [0.23, 1], [0, 1]].map((p) => new THREE.Vector2(...p)), 28), matieres.bois);
    colonne.position.set(px, 0, pz);
    groupe.add(colonne);
    pile(px, 1, pz, n, places, r);
  }
  groupe.add(creerLivres(places, matieres));
  return groupe;
}
