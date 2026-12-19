// Un tableau : la photo, son passe-partout et le cadre doré.
import * as THREE from 'three';

// Cadre de secours en code : un profil mouluré qui fait le tour du rectangle.
function cadreEnCode(l, h, e) {
  const profil = [[0, 0], [0, 0.35], [0.16, 0.5], [0.3, 0.42], [0.45, 0.8], [0.66, 1], [0.84, 0.72], [1, 0.7], [1, 0]];
  const coins = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
  const positions = [];
  const point = ([sx, sy], [d, z]) => [sx * (l / 2 + d * e), sy * (h / 2 + d * e), z * e * 0.75];
  for (let c = 0; c < 4; c++) {
    for (let p = 0; p < profil.length - 1; p++) {
      const a = point(coins[c], profil[p]);
      const b = point(coins[(c + 1) % 4], profil[p]);
      const d = point(coins[c], profil[p + 1]);
      const f = point(coins[(c + 1) % 4], profil[p + 1]);
      positions.push(...a, ...d, ...b, ...b, ...d, ...f);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  g.computeVertexNormals();
  return g;
}

// Adapte le modèle sculpté à chaque format : les coins gardent leur forme, seuls les côtés s'allongent.
function adapterModele(source, l, h, e) {
  const g = source.clone();
  const p = g.attributes.position;
  const { max } = g.boundingBox;
  const [ex, ey] = source.userData.epaisseur; // largeur de la moulure dans le modèle
  const etirer = (v, bord, demi, epaisseur) => {
    const interieur = bord - epaisseur;
    const s = Math.sign(v);
    const a = Math.abs(v);
    return a > interieur ? s * (demi + (a - interieur) * (e / epaisseur)) : (v / interieur) * demi;
  };
  for (let i = 0; i < p.count; i++) {
    // 4 mm de recouvrement : aucun jour entre la photo et le cadre
    p.setXYZ(i, etirer(p.getX(i), max.x, l / 2 - 0.004, ex), etirer(p.getY(i), max.y, h / 2 - 0.004, ey), p.getZ(i) * (e / ex));
  }
  return g;
}

// Les mesures se calculent sans charger la photo : la caméra connaît ainsi tout son trajet dès le départ.
export function mesurer({ ratio, taille, marge = 0, moulure = 0.195 }) {
  const photoH = ratio > 1 ? taille / ratio : taille;
  const photoL = photoH * ratio;
  const l = photoL + marge * 2;
  const h = photoH + marge * 2;
  return { photoL, photoH, l, h, moulure, totalL: l + moulure * 2, totalH: h + moulure * 2 };
}

export function creerTableau({ matiere, matieres, modele, ...format }) {
  const { photoL, photoH, l, h, moulure } = mesurer(format);
  const { marge = 0 } = format;
  const groupe = new THREE.Group();
  const photo = new THREE.Mesh(new THREE.PlaneGeometry(photoL, photoH), matiere);
  photo.position.z = 0.025;
  groupe.add(photo);
  if (marge) {
    const passe = new THREE.Mesh(new THREE.PlaneGeometry(l, h), matieres.passe);
    passe.position.z = 0.015;
    const filet = new THREE.Mesh(new THREE.PlaneGeometry(photoL + 0.022, photoH + 0.022), matieres.or);
    filet.position.z = 0.02;
    groupe.add(passe, filet);
  }
  const cadre = new THREE.Mesh(
    modele ? adapterModele(modele.geometry, l, h, moulure) : cadreEnCode(l, h, moulure),
    modele ? modele.material : matieres.or,
  );
  const ombre = new THREE.Mesh(new THREE.PlaneGeometry((l + moulure * 2) * 1.5, (h + moulure * 2) * 1.4), matieres.ombre);
  ombre.position.set(0.03, -0.08, -0.012);
  groupe.add(cadre, ombre);
  return groupe;
}
