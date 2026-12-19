// Matières dessinées en code : aucune image à télécharger.
import * as THREE from 'three';

function dessiner(taille, trace, repeter = [1, 1]) {
  const toile = document.createElement('canvas');
  toile.width = toile.height = taille;
  trace(toile.getContext('2d'), taille);
  const texture = new THREE.CanvasTexture(toile);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(...repeter);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

function grain(c, t, force) {
  const image = c.getImageData(0, 0, t, t);
  for (let i = 0; i < image.data.length; i += 4) {
    const b = (Math.random() - 0.5) * force;
    for (let k = 0; k < 3; k++) image.data[i + k] += b;
  }
  c.putImageData(image, 0, 0);
}

// Papier peint : rayures de soie ton sur ton et petites fleurs rondes
const papier = (repeter) => dessiner(512, (c, t) => {
  c.fillStyle = '#34100f';
  c.fillRect(0, 0, t, t);
  c.fillStyle = 'rgb(116 7 14 / .17)';
  for (let k = 0; k < 4; k++) c.fillRect(k * 128, 0, 64, t);
  c.fillStyle = 'rgb(148 114 104 / .13)';
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
    c.save();
    c.translate(i * 128 + 32, j * 128 + (i % 2 ? 96 : 32));
    for (let q = 0; q < 8; q++) {
      c.rotate(Math.PI / 4);
      c.beginPath();
      c.ellipse(0, -7, 2.2, 4.4, 0, 0, Math.PI * 2);
      c.fill();
    }
    c.restore();
  }
  grain(c, t, 9);
}, repeter);

const bois = (repeter, fond = '#2c1410') => dessiner(512, (c, t) => {
  c.fillStyle = fond;
  c.fillRect(0, 0, t, t);
  for (let i = 0; i < 150; i++) {
    const y = Math.random() * t;
    c.strokeStyle = `rgb(${Math.random() > 0.5 ? '110 62 40' : '8 2 2'} / ${0.05 + Math.random() * 0.14})`;
    c.lineWidth = 0.6 + Math.random() * 2.4;
    c.beginPath();
    c.moveTo(0, y);
    c.bezierCurveTo(t / 3, y + 9, t / 1.5, y - 9, t, y);
    c.stroke();
  }
  c.fillStyle = 'rgb(0 0 0 / .65)';
  for (let k = 0; k < 4; k++) c.fillRect(0, k * t / 4, t, 3);
  grain(c, t, 9);
}, repeter);

// Sol de la rotonde : une étoile marquetée
const rosace = () => dessiner(1024, (c, t) => {
  c.fillStyle = '#2c1410';
  c.fillRect(0, 0, t, t);
  c.translate(t / 2, t / 2);
  for (const [rayon, pointes, a, b] of [[490, 32, '#3d1a14', '#23100d'], [330, 16, '#5a3a2c', '#31140f'], [170, 8, '#6f5833', '#3a1216']]) {
    for (let i = 0; i < pointes; i++) {
      const pas = Math.PI / pointes;
      for (const [cote, couleur] of [[-1, a], [1, b]]) {
        c.fillStyle = couleur;
        c.beginPath();
        c.moveTo(0, 0);
        c.lineTo(Math.cos(i * 2 * pas) * rayon, Math.sin(i * 2 * pas) * rayon);
        c.lineTo(Math.cos((i * 2 + cote) * pas) * rayon * 0.72, Math.sin((i * 2 + cote) * pas) * rayon * 0.72);
        c.fill();
      }
    }
    c.strokeStyle = 'rgb(143 125 92 / .5)';
    c.lineWidth = 3;
    c.beginPath();
    c.arc(0, 0, rayon, 0, Math.PI * 2);
    c.stroke();
  }
  c.setTransform(1, 0, 0, 1, 0, 0);
  grain(c, t, 9);
});

const tache = (couleur, force) => dessiner(128, (c, t) => {
  const d = c.createRadialGradient(t / 2, t / 2, 0, t / 2, t / 2, t / 2);
  d.addColorStop(0, `rgb(${couleur} / ${force})`);
  d.addColorStop(1, `rgb(${couleur} / 0)`);
  c.fillStyle = d;
  c.fillRect(0, 0, t, t);
});

export function creerMatieres() {
  return {
    parquet: new THREE.MeshStandardMaterial({ map: rosace(), roughness: 0.5 }),
    mur: new THREE.MeshStandardMaterial({ map: papier([13.5, 3.3]), roughness: 0.92 }),
    sol: new THREE.MeshStandardMaterial({ map: bois([14, 7]), roughness: 0.55 }),
    bois: new THREE.MeshStandardMaterial({ map: bois([1, 1], '#3a1a13'), roughness: 0.5 }),
    tapis: new THREE.MeshStandardMaterial({ color: '#74070e', roughness: 1 }),
    velours: new THREE.MeshStandardMaterial({ color: '#8a0b13', roughness: 0.78, side: THREE.DoubleSide }),
    or: new THREE.MeshStandardMaterial({ color: '#8f7d5c', metalness: 0.7, roughness: 0.52 }),
    passe: new THREE.MeshStandardMaterial({ color: '#2a1012', roughness: 0.95 }),
    livre: new THREE.MeshStandardMaterial({ roughness: 0.7 }),
    pierre: new THREE.MeshStandardMaterial({ color: '#6b5248', roughness: 0.62 }),
    fer: new THREE.MeshStandardMaterial({ color: '#1c1512', metalness: 0.5, roughness: 0.6 }),
    feuille: new THREE.MeshStandardMaterial({ roughness: 0.85, side: THREE.DoubleSide }),
    nuit: new THREE.MeshBasicMaterial({ color: '#050102' }),
    verreChaud: new THREE.MeshBasicMaterial({ color: '#e8b878' }),
    ombre: new THREE.MeshBasicMaterial({ map: tache('0 0 0', 0.85), transparent: true, depthWrite: false }),
    lueur: new THREE.MeshBasicMaterial({ map: tache('170 88 58', 0.27), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }),
  };
}
