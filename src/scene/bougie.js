// La bougie tenue par la visiteuse : la seule lumière dynamique du musée.
import * as THREE from 'three';

export function creerBougie(matieres, modele) {
  const main = new THREE.Group();
  const lumiere = new THREE.PointLight('#ffc994', 15, 14, 1.6);
  lumiere.position.set(0.1, 0.25, -0.5);

  const objet = new THREE.Group();
  if (modele) {
    objet.add(modele);
  } else {
    const profil = [[0, 0], [0.1, 0], [0.105, 0.012], [0.03, 0.025], [0.018, 0.06], [0.03, 0.08], [0.026, 0.1], [0, 0.1]];
    objet.add(new THREE.Mesh(new THREE.LatheGeometry(profil.map((p) => new THREE.Vector2(...p)), 24), matieres.or));
    const cire = new THREE.Mesh(
      new THREE.CylinderGeometry(0.017, 0.018, 0.15, 16),
      new THREE.MeshStandardMaterial({ color: '#e9d5a5', roughness: 0.6, emissive: '#8a4a16', emissiveIntensity: 0.35 }),
    );
    cire.position.y = 0.17;
    objet.add(cire);
  }
  const hauteur = new THREE.Box3().setFromObject(objet).max.y;

  const flamme = new THREE.Mesh(
    new THREE.PlaneGeometry(0.15, 0.2),
    new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false,
      uniforms: { temps: { value: 0 } },
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: `
        uniform float temps; varying vec2 vUv;
        void main(){
          vec2 p = (vUv - vec2(.5, .3)) * vec2(1.5, 2.);
          p.x += sin(temps * 2.1 + vUv.y * 4.) * .035 * smoothstep(.2, .9, vUv.y);
          float largeur = .13 * sqrt(clamp((p.y + .16) / .22, 0., 1.)) * (1. - smoothstep(-.02, .72, p.y));
          float corps = smoothstep(largeur, largeur * .35, abs(p.x)) * step(.001, largeur);
          float halo = exp(-dot(p, p) * 9.) * .3 * smoothstep(.5, .3, length(vUv - .5));
          vec3 c = mix(vec3(1., .42, .1), vec3(1., .88, .6), corps) * (corps + halo);
          gl_FragColor = vec4(c, 1.);
        }`,
    }),
  );
  flamme.position.set(0, hauteur + 0.04, 0);
  objet.add(flamme);
  main.add(lumiere, objet);

  return {
    main,
    lumiere,
    // focus vaut 1 devant un tableau : la bougie s'abaisse pour laisser la place à la photo et à la phrase
    animer(temps, focus, aspect, centre = 0) {
      const vacille = Math.sin(temps * 3.1) * 0.5 + Math.sin(temps * 7.3 + 1) * 0.3 + Math.sin(temps * 13.7) * 0.2;
      lumiere.intensity = 15 * (1 + vacille * 0.045);
      flamme.material.uniforms.temps.value = temps;
      objet.scale.setScalar(aspect < 0.9 ? 0.62 : 1);
      objet.position.set(Math.min(0.46, aspect * 0.27) * (1 - centre), -0.4 - focus * 0.5, -0.95);
    },
  };
}
