// La fin : le noir et la bougie, puis des centaines de petits cadres qui s'allument et composent un portrait.
import * as THREE from 'three';
import { hasard } from '../scene/outils.js';

const COLONNES = 54;
const CELLULE = 128;
const COTE = 8; // l'atlas contient 8 x 8 vignettes
export const MOSAIQUE = { l: 6, y: 1.7 };

const gris = (r, v, b) => 0.3 * r + 0.59 * v + 0.11 * b;

// Plusieurs recadrages de chaque photo, rangés dans une seule grande image
async function creerAtlas(ids, ouvrirImage) {
  const toile = document.createElement('canvas');
  toile.width = toile.height = CELLULE * COTE;
  const c = toile.getContext('2d', { willReadFrequently: true });
  const decoupes = [[0, 0.1, 1], [0.14, 0.12, 0.72], [0.06, 0.3, 0.8], [0.22, 0.2, 0.56]];
  for (const [i, id] of ids.entries()) {
    const image = await ouvrirImage(id);
    const cote = Math.min(image.width, image.height);
    for (let n = i; n < COTE * COTE; n += ids.length) {
      const [x, y, part] = decoupes[Math.floor(n / ids.length)];
      const s = cote * part;
      c.drawImage(image, x * image.width, Math.min(y * image.height, image.height - s), s, s, (n % COTE) * CELLULE, Math.floor(n / COTE) * CELLULE, CELLULE, CELLULE);
    }
    image.close();
  }
  const moyennes = Array.from({ length: COTE * COTE }, (_, n) => {
    const d = c.getImageData((n % COTE) * CELLULE, Math.floor(n / COTE) * CELLULE, CELLULE, CELLULE).data;
    const s = [0, 0, 0];
    for (let k = 0; k < d.length; k += 64) for (let j = 0; j < 3; j++) s[j] += d[k + j];
    return s.map((v) => v / (d.length / 64) / 255);
  });
  const texture = new THREE.CanvasTexture(toile);
  texture.generateMipmaps = false;
  texture.minFilter = THREE.LinearFilter;
  return { texture, moyennes };
}

export const fin = {
  modeles: [],
  brume: () => [20, 30],
  clarte: 0.8,
  depart: { x: 0, y: MOSAIQUE.y, z: 1.1, rx: 0, ry: 0 },
  plan: [],

  async creer({ ids, portrait, ouvrirImage }) {
    const groupe = new THREE.Group();
    const modele = await ouvrirImage(portrait);
    const lignes = Math.round(COLONNES * modele.height / modele.width);
    const petit = document.createElement('canvas');
    petit.width = COLONNES;
    petit.height = lignes;
    const c = petit.getContext('2d');
    c.imageSmoothingQuality = 'high';
    c.drawImage(modele, 0, 0, COLONNES, lignes);
    // Le portrait lui-même guide la couleur à l'intérieur de chaque cadre : les yeux et la bouche restent justes
    const guide = document.createElement('canvas');
    guide.width = modele.width;
    guide.height = modele.height;
    guide.getContext('2d').drawImage(modele, 0, 0);
    const dessin = new THREE.CanvasTexture(guide);
    modele.close();
    const cible = c.getImageData(0, 0, COLONNES, lignes).data;
    const { texture, moyennes } = await creerAtlas(ids, ouvrirImage);

    const r = hasard(77);
    const nombre = COLONNES * lignes;
    const pas = MOSAIQUE.l / COLONNES;
    const g = new THREE.InstancedBufferGeometry().copy(new THREE.PlaneGeometry(pas * 0.95, pas * 0.95));
    const place = new Float32Array(nombre * 3);
    const couleur = new Float32Array(nombre * 3);
    const vignette = new Float32Array(nombre * 2);
    const gain = new Float32Array(nombre * 3);
    const choix = [];
    for (let i = 0; i < nombre; i++) {
      const x = i % COLONNES;
      const y = Math.floor(i / COLONNES);
      const rvb = [0, 1, 2].map((k) => cible[i * 4 + k] / 255);
      // La vignette dont la lumière est la plus proche, sans répéter ses voisines
      const voisines = [choix[i - 1], choix[i - COLONNES], choix[i - COLONNES - 1], choix[i - COLONNES + 1], choix[i - 2]];
      let meilleur = Infinity;
      moyennes.forEach((m, n) => {
        const ecart = Math.abs(gris(...m) - gris(...rvb)) + r() * 0.22 + (voisines.includes(n) ? 1 : 0);
        if (ecart < meilleur) { meilleur = ecart; choix[i] = n; }
      });
      place.set([(x + 0.5) * pas - MOSAIQUE.l / 2, (lignes / 2 - y - 0.5) * pas, r()], i * 3);
      couleur.set(rvb, i * 3);
      vignette.set([choix[i] % COTE, COTE - 1 - Math.floor(choix[i] / COTE)], i * 2);
      gain.set(rvb.map((v, k) => Math.min(3.2, (v + 0.02) / (moyennes[choix[i]][k] + 0.02))), i * 3);
    }
    g.setAttribute('place', new THREE.InstancedBufferAttribute(place, 3));
    g.setAttribute('couleur', new THREE.InstancedBufferAttribute(couleur, 3));
    g.setAttribute('vignette', new THREE.InstancedBufferAttribute(vignette, 2));
    g.setAttribute('gain', new THREE.InstancedBufferAttribute(gain, 3));
    g.instanceCount = nombre;
    const m = new THREE.ShaderMaterial({
      uniforms: { atlas: { value: texture }, allume: { value: 0 }, loin: { value: 0 }, etendue: { value: MOSAIQUE.l }, portrait: { value: dessin }, format: { value: new THREE.Vector2(MOSAIQUE.l, lignes * pas) } },
      vertexShader: `
        attribute vec3 place, couleur, gain; attribute vec2 vignette; uniform float allume, etendue; uniform vec2 format;
        varying vec2 vUv, vVignette, vPortrait; varying vec3 vCouleur, vGain; varying float vLumiere;
        void main(){
          vUv = uv; vVignette = vignette; vCouleur = couleur; vGain = gain;
          // Les cadres du centre s'allument d'abord, puis la lumière gagne les bords
          float retard = min(1., length(place.xy) / etendue * 1.25) * .62 + place.z * .3;
          vLumiere = smoothstep(retard, retard + .08, allume);
          vPortrait = (position.xy + place.xy) / format + .5;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position + vec3(place.xy, 0.), 1.);
        }`,
      fragmentShader: `
        uniform sampler2D atlas, portrait; uniform float loin; varying vec2 vUv, vVignette, vPortrait; varying vec3 vCouleur, vGain; varying float vLumiere;
        void main(){
          vec2 q = (vUv - .5) / .84 + .5;
          vec3 photo = texture2D(atlas, (vVignette + clamp(q, .01, .99)) / ${COTE}.).rgb;
          // De près on voit les photos telles quelles, de loin elles prennent le ton du portrait
          vec3 ton = texture2D(portrait, vPortrait).rgb;
          vec3 relief = clamp(photo * vGain / (vCouleur + .03), .45, 1.5);
          vec3 c = mix(photo, ton * mix(vec3(1.), relief, .5), loin);
          vec2 b = abs(vUv - .5);
          float bord = smoothstep(.415, .425, max(b.x, b.y));
          vec3 dore = mix(vec3(.5, .39, .22) * (.75 + .5 * vUv.y), ton * .82 + vec3(.05, .037, .018), loin * .9);
          gl_FragColor = vec4(mix(c, dore, bord) * vLumiere, 1.);
        }`,
    });
    m.userData.aLiberer = [texture, dessin];
    const mosaique = new THREE.Mesh(g, m);
    mosaique.position.y = MOSAIQUE.y;
    mosaique.frustumCulled = false;
    groupe.add(mosaique);
    return {
      groupe,
      animer(temps, etat) {
        m.uniforms.allume.value = etat.allume;
        m.uniforms.loin.value = etat.loin;
        mosaique.visible = etat.allume > 0;
      },
    };
  },
};
