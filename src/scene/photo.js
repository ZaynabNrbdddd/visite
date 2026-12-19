// Les photos gardent leurs vraies couleurs : seule leur luminosité change avec la bougie.
import * as THREE from 'three';
import { ouvrirPhoto } from '../coffre.js';

export async function chargerTexture(photo) {
  const image = await createImageBitmap(await ouvrirPhoto(photo), { imageOrientation: 'flipY' });
  const texture = new THREE.Texture(image);
  texture.flipY = false; // l'image est déjà retournée ci-dessus
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  texture.userData.ratio = photo.largeur / photo.hauteur;
  return texture;
}

export function matierePhoto(texture) {
  const m = new THREE.MeshBasicMaterial({ map: texture, toneMapped: false });
  m.userData.aLiberer = [texture];
  return m;
}

// Tableau vivant : seul le décor glisse derrière la personne. Le contour fourni la protège, ses pixels ne bougent pas.
export function matiereVivante(texture, { contour, horizon }) {
  const toile = document.createElement('canvas');
  // Une très petite image, agrandie par la carte graphique : les bords sont doux sans filtre, même sur Safari
  const T = 28;
  toile.width = toile.height = T;
  const c = toile.getContext('2d');
  c.fillStyle = '#fff';
  c.fillRect(0, 0, T, T);
  c.fillStyle = c.strokeStyle = '#000';
  c.lineWidth = T * 0.14; // marge de sécurité autour du contour
  c.lineJoin = 'round';
  c.beginPath();
  contour.forEach(([x, y]) => c.lineTo(x * T, y * T));
  c.closePath();
  c.fill();
  c.stroke();
  const masque = new THREE.CanvasTexture(toile);
  masque.generateMipmaps = false;
  masque.minFilter = THREE.LinearFilter;
  const m = matierePhoto(texture);
  m.userData.aLiberer.push(masque);
  m.userData.decalage = { value: new THREE.Vector2() };
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { masque: { value: masque }, decalage: m.userData.decalage, horizon: { value: horizon } });
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform sampler2D masque; uniform vec2 decalage; uniform float horizon;')
      .replace('#include <map_fragment>', `
        float libre = smoothstep(.35, 1., texture2D(masque, vMapUv).r) * smoothstep(1. - horizon, 1. - horizon + .12, vMapUv.y);
        diffuseColor *= texture2D(map, clamp(vMapUv + decalage * libre, .002, .998));`);
  };
  return m;
}

// Verre cannelé : l'image est découpée en bandes verticales, puis le verre se dissipe en balayant le portrait.
export function matiereVerre(texture) {
  const m = new THREE.ShaderMaterial({
    toneMapped: false,
    uniforms: { image: { value: texture }, verre: { value: 1 }, lueur: { value: 1 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `
      uniform sampler2D image; uniform float verre, lueur; varying vec2 vUv;
      void main(){
        float front = verre * 1.5 - .25;
        float force = smoothstep(-.2, .2, front - vUv.x);
        // Chaque cannelure agit comme une petite loupe verticale
        float n = 24.; float k = fract(vUv.x * n) - .5;
        float onde = sin(vUv.y * 9. + floor(vUv.x * n) * 1.7) * .004;
        vec2 uv = vUv + vec2(k * .115 + onde, 0.) * force;
        vec3 somme = vec3(0.);
        for (int i = 0; i < 14; i++) {
          float a = float(i) * 2.399; float r = sqrt((float(i) + .5) / 14.) * force;
          somme += texture2D(image, clamp(uv + vec2(cos(a) * .018, sin(a) * .05) * r, .002, .998)).rgb;
        }
        vec3 c = somme / 14.;
        float creux = smoothstep(.3, .5, abs(k)); float arete = smoothstep(.1, 0., abs(k + .22));
        c = mix(c, c * vec3(.8, .68, .62) * (1. - creux * .45) + arete * vec3(.075, .06, .042), force);
        gl_FragColor = vec4(c * lueur, 1.);
        #include <colorspace_fragment>
      }`,
  });
  m.userData.aLiberer = [texture];
  return m;
}
