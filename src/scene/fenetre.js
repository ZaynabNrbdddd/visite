// Une vitre : le ciel, les montants et ce qui tombe dehors, dessinés par la carte graphique sur un simple rectangle.
import * as THREE from 'three';

export function matiereFenetre(ambiance, { carreaux, metres, cintre = false, force = 1 }) {
  return new THREE.ShaderMaterial({
    fog: true,
    side: THREE.DoubleSide,
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {
      temps: { value: 0 }, saison: { value: ambiance.saison }, force: { value: force },
      haut: { value: new THREE.Color(ambiance.haut) }, bas: { value: new THREE.Color(ambiance.bas) },
      carreaux: { value: new THREE.Vector2(...carreaux) }, metres: { value: new THREE.Vector2(...metres) }, cintre: { value: cintre ? 1 : 0 },
    }]),
    vertexShader: `varying vec2 vUv;
      #include <fog_pars_vertex>
      void main(){ vUv = uv; vec4 mvPosition = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * mvPosition;
      #include <fog_vertex>
      }`,
    fragmentShader: `
      uniform float temps, saison, cintre, force; uniform vec3 haut, bas; uniform vec2 carreaux, metres; varying vec2 vUv;
      #include <fog_pars_fragment>
      float alea(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float chute(vec2 m, float taille, float vitesse){
        float petale = step(1.5, saison);
        m.y += temps * vitesse * mix(1., .7, petale);
        m.x += sin(temps * .5 + m.y * 1.3) * mix(.08, .2, petale);
        vec2 c = floor(m / taille); vec2 f = fract(m / taille) - .5;
        float r = alea(c);
        vec2 d = f - (vec2(alea(c + 3.1), alea(c + 7.7)) - .5) * .6;
        float a = temps * (r - .5) * 3. + r * 6.;
        d = mix(d, mat2(cos(a), sin(a), -sin(a), cos(a)) * d * vec2(1., 2.1), petale);
        return step(.66, r) * smoothstep(.1, .04, length(d));
      }
      void main(){
        vec2 m = vUv * metres;
        if (cintre > .5) { // le haut de la fenêtre est arrondi
          vec2 q = vec2(m.x - metres.x * .5, m.y - (metres.y - metres.x * .5));
          if (q.y > 0. && length(q) > metres.x * .5) discard;
        }
        vec3 c = mix(bas, haut, smoothstep(0., 1., vUv.y));
        if (saison > .5) {
          float n = chute(m, .34, .34) * .5 + chute(m + 4.7, .2, .22) * .3 + chute(m + 9.1, .12, .14) * .18;
          c += n * mix(vec3(.85, .8, .72), vec3(.62, .2, .22), step(1.5, saison));
        }
        vec2 g = abs(fract(vUv * carreaux + .5) - .5) * metres / carreaux;
        float montant = smoothstep(.03, .018, min(g.x, g.y));
        c = mix(c * force, vec3(.014, .008, .007), montant);
        gl_FragColor = vec4(c, 1.);
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
  });
}
