// Salle 4 : le jardin d'hiver, la nuit. On avance lentement entre les fleurs sombres.
import * as THREE from 'three';
import { boite, hasard, lueur, matrice, repeter } from '../scene/outils.js';
import { matiereFenetre } from '../scene/fenetre.js';

const R = 4.3; // rayon de la voûte
const PIED = 1.5; // hauteur des murs vitrés
const LONG = 34;

export const salle4 = {
  modeles: ['fleur'],
  brume: () => [4, 17],
  clarte: 2,
  depart: { x: 0, y: 1.55, z: 6, rx: 0.02, ry: 0 },
  plan: [
    { pos: [-1.5, 1.8, -2.5], taille: 1.5, trajet: 3.2 },
    { pos: [1.5, 1.8, -11], taille: 1, marge: 0.2, moulure: 0.15, part: 0.86, trajet: 3.2 },
    { pos: [-1.5, 1.8, -19.5], taille: 1.45, trajet: 3.2 },
  ],
  sortie: { x: 0.6, z: '-=2' },

  creer({ matieres, modeles, ambiance }) {
    const groupe = new THREE.Group();
    const r = hasard(1848);
    const milieu = 8 - LONG / 2;

    // La verrière : une voûte, deux murs et un fond
    const voute = matiereFenetre(ambiance, { carreaux: [12, 17], metres: [Math.PI * R, LONG], force: 0.8 });
    const tunnel = new THREE.PlaneGeometry(1, 1, 24, 1);
    const p = tunnel.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const a = (p.getX(i) + 0.5) * Math.PI;
      p.setXYZ(i, -Math.cos(a) * R, PIED + Math.sin(a) * R * 0.85, milieu - p.getY(i) * LONG);
    }
    const mur = matiereFenetre(ambiance, { carreaux: [17, 1], metres: [LONG, PIED], force: 0.9 });
    const fond = matiereFenetre(ambiance, { carreaux: [8, 5], metres: [R * 2, 6], force: 1.1 });
    groupe.add(new THREE.Mesh(tunnel, voute));
    for (const c of [-1, 1]) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(LONG, PIED), mur);
      m.rotation.y = -c * Math.PI / 2;
      m.position.set(c * R, PIED / 2, milieu);
      groupe.add(m, boite(0.16, 0.14, LONG, matieres.or, c * R, PIED, milieu));
    }
    const f = new THREE.Mesh(new THREE.PlaneGeometry(R * 2, 6), fond);
    f.position.set(0, 3, 8 - LONG);
    groupe.add(f);
    const arc = new THREE.TorusGeometry(R - 0.03, 0.055, 6, 36, Math.PI);
    arc.scale(1, 0.85, 1);
    groupe.add(repeter(arc, matieres.fer, Array.from({ length: 12 }, (_, i) => matrice([0, PIED, 7 - i * 3]))));

    // L'allée et la terre des massifs
    const allee = new THREE.Mesh(new THREE.PlaneGeometry(1.7, LONG), new THREE.MeshStandardMaterial({ color: '#3a2620', roughness: 0.7 }));
    const terre = new THREE.Mesh(new THREE.PlaneGeometry(R * 2, LONG), new THREE.MeshStandardMaterial({ color: '#150a08', roughness: 1 }));
    for (const [m, y] of [[terre, 0], [allee, 0.02]]) {
      m.rotation.x = -Math.PI / 2;
      m.position.set(0, y, milieu);
      groupe.add(m);
    }
    for (const c of [-1, 1]) groupe.add(boite(0.1, 0.16, LONG, matieres.pierre, c * 0.9, 0.08, milieu));

    // Les massifs : des feuilles olive en nombre, et les pivoines par-dessus
    const feuilles = [];
    const verts = [];
    for (let i = 0; i < 2600; i++) {
      const c = i % 2 ? 1 : -1;
      const e = 0.16 + r() * 0.26;
      feuilles.push(matrice([c * (1.05 + r() * 3), 0.02 + r() * 0.3, 6 - r() * 31], [e * 0.4, e, e], [(r() - 0.5) * 1.3, r() * 6.28, (r() - 0.5) * 1.3]));
      verts.push(['#33351f', '#2a2c1a', '#45462a', '#1f2114'][Math.floor(r() * 4)]);
    }
    const feuille = new THREE.PlaneGeometry(1, 1, 2, 3);
    const q = feuille.attributes.position;
    for (let i = 0; i < q.count; i++) {
      const v = q.getY(i) + 0.5;
      q.setXYZ(i, q.getX(i) * Math.sin(Math.min(1, v * 0.9 + 0.08) * Math.PI), v, Math.abs(q.getX(i)) * 0.35 - v * v * 0.25);
    }
    feuille.computeVertexNormals();
    groupe.add(repeter(feuille, matieres.feuille, feuilles, verts));
    if (modeles.fleur) {
      const fleurs = [];
      for (let i = 0; i < 96; i++) {
        const c = i % 2 ? 1 : -1;
        const recul = r();
        const e = 0.62 + recul * 0.5 + r() * 0.2;
        fleurs.push(matrice([c * (1.2 + recul * 2.6), 0, 5 - (i / 96) * 29 - r() * 0.6], [e, e, e], [(r() - 0.2) * 0.35, r() * 6.28, -c * (0.1 + r() * 0.25)]));
      }
      groupe.add(repeter(modeles.fleur.geometry, modeles.fleur.material, fleurs));
    }

    // Les tableaux pendent à la voûte par deux cordons dorés
    for (const { pos: [x, y, z] } of salle4.plan) {
      for (const c of [-0.3, 0.3]) groupe.add(boite(0.012, 3.2, 0.012, matieres.or, x + c, y + 2.2, z - 0.02));
      groupe.add(lueur(matieres, 4.4, 5, x, y, z - 0.06));
    }
    return { groupe, animer: (temps) => { for (const v of [voute, mur, fond]) v.uniforms.temps.value = temps; } };
  },
};
