// Salle 3 : la rotonde. La caméra fait un tour complet sur elle-même.
import * as THREE from 'three';
import { boite, lueur, matrice, repeter } from '../scene/outils.js';

const R = 5.6;
const H = 5.2;
const surLeMur = (ry, rayon, y) => [-Math.sin(ry) * rayon, y, -Math.cos(ry) * rayon];

export const salle3 = {
  modeles: [],
  brume: () => [7, 17],
  clarte: 1.25,
  depart: { x: 0, y: 1.7, z: 4, rx: 0.05, ry: 0 },
  plan: [
    { pos: surLeMur(-2.09, R - 0.32, 1.85), ry: -2.09, taille: 1.6, trajet: 3.6 },
    { pos: surLeMur(-4.19, R - 0.32, 1.85), ry: -4.19, taille: 1.45, trajet: 3.6 },
  ],
  sortie: { x: 0, z: -2.6, ry: -Math.PI * 2 },
  dureeSortie: 2.8,

  creer({ matieres }) {
    const groupe = new THREE.Group();
    // Un seul grand drap de velours plissé fait le tour de la pièce
    const drap = new THREE.CylinderGeometry(R, R, H, 420, 6, true);
    const p = drap.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const a = Math.atan2(p.getX(i), p.getZ(i));
      const r = R - 0.1 + Math.sin(a * 84) * 0.06 + Math.sin(a * 36 + p.getY(i) * 0.3) * 0.04;
      p.setX(i, Math.sin(a) * r);
      p.setZ(i, Math.cos(a) * r);
    }
    drap.computeVertexNormals();
    const velours = new THREE.Mesh(drap, matieres.velours);
    velours.position.y = H / 2;
    const sol = new THREE.Mesh(new THREE.CircleGeometry(R, 64), matieres.parquet);
    sol.rotation.x = -Math.PI / 2;
    const dome = new THREE.Mesh(new THREE.SphereGeometry(R + 0.1, 48, 16, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#3a1512', roughness: 0.9, side: THREE.BackSide }));
    dome.scale.y = 0.55;
    dome.position.y = H;
    groupe.add(velours, sol, dome);

    const cercle = (rayon, epaisseur, y) => {
      const t = new THREE.Mesh(new THREE.TorusGeometry(rayon, epaisseur, 8, 96), matieres.or);
      t.rotation.x = Math.PI / 2;
      t.position.y = y;
      return t;
    };
    groupe.add(cercle(R - 0.1, 0.11, H), cercle(R - 0.22, 0.04, H - 0.25), cercle(R - 0.2, 0.07, 0.1));

    // Pilastres et nervures du dôme
    const fut = [];
    const tete = [];
    for (let i = 0; i < 12; i++) {
      const ry = (i + 0.5) * Math.PI / 6;
      fut.push(matrice(surLeMur(ry, R - 0.24, H / 2), [0.34, H, 0.16], [0, ry, 0]));
      tete.push(matrice(surLeMur(ry, R - 0.28, H - 0.42), [0.46, 0.2, 0.26], [0, ry, 0]), matrice(surLeMur(ry, R - 0.28, 0.2), [0.46, 0.4, 0.26], [0, ry, 0]));
      const arc = new THREE.Mesh(new THREE.TorusGeometry(R, 0.035, 6, 24, Math.PI / 2), matieres.or);
      arc.position.y = H;
      arc.scale.y = 0.55;
      arc.rotation.y = ry + Math.PI / 2;
      groupe.add(arc);
    }
    const cube = new THREE.BoxGeometry(1, 1, 1);
    groupe.add(repeter(cube, matieres.pierre, fut), repeter(cube, matieres.or, tete));

    // La porte vers la suite, en face de l'entrée
    const porte = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 3.3), matieres.nuit);
    porte.position.set(0, 1.65, -R + 0.34);
    groupe.add(porte, boite(0.14, 3.4, 0.2, matieres.or, -0.9, 1.7, -R + 0.36), boite(0.14, 3.4, 0.2, matieres.or, 0.9, 1.7, -R + 0.36), boite(2.1, 0.2, 0.26, matieres.or, 0, 3.42, -R + 0.36));
    for (const ry of [-2.09, -4.19, -1.05, -5.24, -3.14]) groupe.add(lueur(matieres, 4.6, 5.6, ...surLeMur(ry, R - 0.5, 2.1), ry));
    return { groupe };
  },
};
