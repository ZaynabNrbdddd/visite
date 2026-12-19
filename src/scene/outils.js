// Petits outils partagés par toutes les salles.
import * as THREE from 'three';

// Hasard répétable : une pièce est identique à chaque visite
export function hasard(graine) {
  let s = graine;
  return () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
}

export function boite(l, h, p, matiere, x, y, z) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(l, h, p), matiere);
  m.position.set(x, y, z);
  return m;
}

export function tourne(profil, matiere, x, y, z, cotes = 28) {
  const m = new THREE.Mesh(new THREE.LatheGeometry(profil.map((p) => new THREE.Vector2(...p)), cotes), matiere);
  m.position.set(x, y, z);
  return m;
}

// Répète un même objet en un seul dessin : c'est ce qui garde la visite fluide
export function repeter(geometrie, matiere, matrices, couleurs) {
  const m = new THREE.InstancedMesh(geometrie, matiere, matrices.length);
  matrices.forEach((x, i) => m.setMatrixAt(i, x));
  couleurs?.forEach((c, i) => m.setColorAt(i, new THREE.Color(c)));
  m.computeBoundingSphere();
  return m;
}

export function matrice(pos, echelle = [1, 1, 1], rot = [0, 0, 0]) {
  return new THREE.Matrix4().compose(new THREE.Vector3(...pos), new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)), new THREE.Vector3(...echelle));
}

export function lueur(matieres, l, h, x, y, z, ry = 0) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(l, h), matieres.lueur);
  m.position.set(x, y, z);
  m.rotation.y = ry;
  return m;
}

// Rend la mémoire d'une salle quittée. Les matières communes restent, elles resservent ailleurs.
export function liberer(groupe) {
  groupe.traverse((o) => {
    o.geometry?.dispose();
    if (o.isInstancedMesh) o.dispose();
    for (const t of o.material?.userData?.aLiberer ?? []) {
      t.dispose();
      t.image?.close?.();
    }
    if (o.material?.userData?.aLiberer) o.material.dispose();
  });
}
