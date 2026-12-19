// La visite : charge les salles au fur et à mesure et dessine ce que le trajet demande.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { ouvrirPhoto } from './coffre.js';
import { DEPART, FOV, devant, distance, tracerTrajet } from './trajet.js';
import { creerMatieres } from './scene/matieres.js';
import { chargerTexture, matierePhoto, matiereVivante } from './scene/photo.js';
import { chargerModele } from './scene/modeles.js';
import { creerBougie } from './scene/bougie.js';
import { creerTableau } from './scene/cadre.js';
import { liberer } from './scene/outils.js';
import { lireAmbiance, oeuvreDuJour } from './scene/ambiance.js';
import { creerEntree } from './salles/entree.js';
import { creerSalle1, planSalle1 } from './salles/salle1.js';
import { salle2 } from './salles/salle2.js';
import { salle3 } from './salles/salle3.js';
import { salle4 } from './salles/salle4.js';
import { salle5 } from './salles/salle5.js';
import { fin } from './salles/fin.js';
import { jour } from './salles/jour.js';
import { creerCoin, creerTitre, element } from './interface/phrases.js';
import { creerFin } from './interface/fin.js';

gsap.registerPlugin(ScrollTrigger);
ScrollTrigger.config({ ignoreMobileResize: true });

const PAR_ECRAN = 0.62; // hauteurs d'écran à défiler pour une unité de temps

// L'entrée et la première salle ne font qu'un seul décor : on passe de l'une à l'autre entre les rideaux
const salle1 = {
  modeles: ['luth'],
  brume: () => [5, 19],
  plan: planSalle1,
  creer({ matieres, modeles, textures, textes }) {
    const groupe = new THREE.Group();
    const entree = creerEntree({ matieres, texture: textures[textes.portrait], modeles });
    const cabinet = creerSalle1({ matieres, modeles });
    groupe.add(entree.groupe, cabinet);
    return {
      groupe,
      animer(temps, etat) {
        entree.appliquer(etat);
        entree.groupe.visible = etat.z > -6;
        cabinet.visible = etat.rideau > 0.001;
      },
    };
  },
};

export async function demarrerVisite({ textes, photos, reglages }, avancer, { seulementLeJour = false } = {}) {
  const ambiance = lireAmbiance();

  // Chaque salle : son décor (fichier de salles/), ses textes et la photo de chaque tableau
  const associer = (decor, texteSalle = { tableaux: [] }) => {
    const ids = texteSalle.tableaux.flatMap((t) => t.photos);
    const plan = decor.plan.slice(0, ids.length).map((p, i) => ({ ry: 0, moulure: 0.195, ...p, id: ids[i], ratio: photos[ids[i]].largeur / photos[ids[i]].hauteur }));
    return {
      decor, plan, tableaux: texteSalle.tableaux, photos: ids, scene: null, apparition: 0, echecs: 0,
      coin: texteSalle.nom && creerCoin(texteSalle),
      phrases: texteSalle.tableaux.map((t) => element('p', 'fixe phrase', t.phrase)),
    };
  };
  let salles;
  if (seulementLeJour) {
    const tous = textes.salles.flatMap((s) => s.tableaux);
    salles = [associer(jour, { tableaux: [tous[oeuvreDuJour(tous.length)]] })];
  } else {
    salles = [...[salle1, salle2, salle3, salle4, salle5].map((d, i) => associer(d, textes.salles[i])), associer(fin)];
    salles[0].photos = [textes.portrait, ...salles[0].photos];
  }

  // Rendu. La toile est neuve à chaque démarrage.
  const ancienne = document.querySelector('#scene');
  const toile = ancienne.cloneNode();
  ancienne.replaceWith(toile);
  const rendu = new THREE.WebGLRenderer({ canvas: toile, antialias: true, powerPreference: 'high-performance' });
  rendu.toneMapping = THREE.ACESFilmicToneMapping;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#0d0405');
  scene.fog = new THREE.Fog('#0d0405', 5, 19);
  const pmrem = new THREE.PMREMGenerator(rendu);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  pmrem.dispose();
  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 45);
  camera.rotation.order = 'YXZ';
  const clarteGenerale = new THREE.HemisphereLight(ambiance.ciel, ambiance.sol, 0.6);
  scene.add(camera, clarteGenerale);

  const matieres = creerMatieres();
  const modeles = {};
  const obtenirModele = async (nom) => { modeles[nom] ??= await chargerModele(nom); };

  // Prépare une salle : ses photos et ses modèles, puis son décor
  async function preparer(s, suivre = (p) => p) {
    const textures = {};
    await Promise.all([
      ...['cadre', ...s.decor.modeles].map((n) => suivre(obtenirModele(n))),
      ...s.photos.map((id) => suivre(chargerTexture(photos[id]).then((t) => { textures[id] = t; }))),
    ]);
    const resultat = await s.decor.creer({
      matieres, modeles, textures, textes, ambiance,
      ids: Object.keys(photos),
      portrait: textes.portrait,
      ouvrirImage: async (id) => createImageBitmap(await ouvrirPhoto(photos[id])),
    });
    for (const p of s.plan) {
      const vivante = reglages.vivant.photo === p.id;
      const matiere = vivante ? matiereVivante(textures[p.id], reglages.vivant) : matierePhoto(textures[p.id]);
      if (vivante) resultat.vivant = { decalage: matiere.userData.decalage.value, plan: p };
      const t = creerTableau({ ...p, matiere, matieres, modele: modeles.cadre });
      t.position.set(...p.pos);
      t.rotation.y = p.ry;
      resultat.groupe.add(t);
    }
    // Tout part vers la carte graphique d'avance, pour éviter un à-coup à l'entrée de la salle
    for (const t of Object.values(textures)) rendu.initTexture(t);
    await rendu.compileAsync(resultat.groupe, camera, scene);
    resultat.groupe.visible = false;
    scene.add(resultat.groupe);
    s.scene = resultat;
  }

  const etat = { ...DEPART };
  let enCours = true;

  // Garde la salle visitée et ses deux voisines, libère les autres
  async function entretenir() {
    if (enCours) return;
    const i = etat.salle;
    salles.forEach((s, j) => {
      if (!s.scene || Math.abs(j - i) <= 1) return;
      scene.remove(s.scene.groupe);
      liberer(s.scene.groupe);
      s.scene = null;
      s.apparition = 0;
    });
    const manquante = [i, i + 1, i - 1].map((j) => salles[j]).find((s) => s && !s.scene && s.echecs < 3);
    if (!manquante) return;
    enCours = true;
    try {
      await preparer(manquante);
    } catch (erreur) {
      manquante.echecs += 1;
      console.error('Salle non chargée', erreur);
    }
    enCours = false;
  }

  // Textes
  const visite = document.querySelector('#visite');
  const voile = document.querySelector('#voile');
  const piste = element('div');
  const date = element('p', 'fixe date', textes.date);
  const titre = creerTitre(textes);
  const finale = creerFin(textes.fin, reglages.trace);
  visite.replaceChildren(...(seulementLeJour
    ? salles[0].phrases
    : [piste, date, titre, ...salles.flatMap((s) => [s.coin, ...s.phrases].filter(Boolean)), ...finale.elements]));
  await Promise.all(['16px Bodoni', '16px Plume', '16px Sans'].map((p) => document.fonts.load(p)));

  let ligne;
  let taille = [0, 0];
  function construireLigne() {
    const garde = ligne ? ligne.progress() : Number(sessionStorage.getItem('avancee') || 0);
    ligne?.scrollTrigger?.kill();
    ligne?.kill();
    for (const s of salles) s.d = s.plan[0] ? distance(s.plan[0], camera.aspect) : 4;
    Object.assign(etat, DEPART);
    if (seulementLeJour) {
      Object.assign(etat, devant(salles[0].plan[0], camera.aspect), { clarte: jour.clarte });
      gsap.set([...salles[0].phrases, voile], { autoAlpha: 1 });
      return;
    }
    const ratioPortrait = photos[textes.portrait].largeur / photos[textes.portrait].hauteur;
    ligne = tracerTrajet({ etat, salles, aspect: camera.aspect, ratioPortrait, titre, date, voile, finale });
    ligne.progress(1).progress(0); // calcule tout le trajet une fois : ensuite chaque saut tombe juste
    piste.style.height = `${(ligne.duration() * PAR_ECRAN + 1) * 100}lvh`;
    ScrollTrigger.create({
      animation: ligne, trigger: piste, start: 'top top', end: 'bottom bottom', scrub: 0.9,
      onUpdate: ({ progress }) => { if (progress > 0.993) localStorage.setItem('complete', '1'); },
    });
    ScrollTrigger.refresh();
    window.scrollTo(0, garde * (document.documentElement.scrollHeight - innerHeight));
    ligne.progress(garde);
  }

  let finesse = Math.min(devicePixelRatio, 2);
  function ajuster() {
    const l = toile.clientWidth;
    const h = toile.clientHeight;
    if (l === taille[0] && h === taille[1]) return;
    taille = [l, h];
    rendu.setPixelRatio(finesse);
    rendu.setSize(l, h, false);
    camera.aspect = l / h;
    construireLigne();
  }

  // Si le téléphone peine, on baisse la finesse du rendu plutôt que la fluidité
  let images60 = 0;
  let cumul = 0;
  function surveiller(dt) {
    if (dt > 0.2) return;
    cumul += dt;
    images60 += 1;
    if (images60 < 60) return;
    if (cumul / 60 > 1 / 48 && finesse > 1) {
      finesse = Math.max(1, finesse - 0.25);
      rendu.setPixelRatio(finesse);
      rendu.setSize(...taille, false);
    }
    images60 = cumul = 0;
  }

  await obtenirModele('bougeoir');
  const bougie = creerBougie(matieres, modeles.bougeoir);
  camera.add(bougie.main);

  const horloge = new THREE.Timer();
  function dessiner(instant) {
    horloge.update(instant);
    const temps = horloge.getElapsed();
    const dt = horloge.getDelta();
    surveiller(dt);
    entretenir();
    const [l, h] = taille;
    const s = salles[etat.salle];
    for (const x of salles) if (x.scene) x.scene.groupe.visible = x === s;
    if (s.scene) s.apparition = Math.min(1, s.apparition + Math.min(dt, 0.05) / 0.9);
    toile.style.opacity = (1 - etat.noir) * s.apparition;

    camera.position.set(etat.x, etat.y + Math.sin(temps * 0.7) * 0.006, etat.z);
    camera.rotation.set(etat.rx, etat.ry, 0);
    // Décale l'image pour laisser la place au texte : vers le haut sur téléphone, vers la gauche sur ordinateur
    const focus = s.plan.length ? etat.focus : 0;
    const enHauteur = camera.aspect < 0.9;
    camera.setViewOffset(l, h, enHauteur ? 0 : l * 0.2 * focus, enHauteur ? h * 0.145 * focus : 0, l, h);
    [scene.fog.near, scene.fog.far] = s.decor.brume(s.d);
    clarteGenerale.intensity = 0.6 * etat.clarte * ambiance.force;
    scene.environmentIntensity = 0.09 * Math.min(etat.clarte, 1.4);
    s.scene?.animer?.(temps, etat);
    if (s.scene?.vivant) {
      const { decalage, plan: p } = s.scene.vivant;
      const borner = THREE.MathUtils.clamp;
      decalage.set(borner((etat.x - p.pos[0]) * 0.05 + Math.sin(temps * 0.35) * 0.012, -0.05, 0.05), borner((etat.z - p.pos[2] - s.d) * 0.02, -0.02, 0.02));
    }
    bougie.animer(temps, etat.focus, camera.aspect, etat.centre);
    rendu.render(scene, camera);
  }

  // Premier chargement : la salle où elle s'était arrêtée, ou l'entrée
  ajuster();
  const premiere = salles[etat.salle];
  const total = premiere.photos.length + premiere.decor.modeles.length + 1;
  let faits = 0;
  await preparer(premiere, async (p) => { await p; faits += 1; avancer(faits / total); });
  enCours = false;

  const garder = () => { if (ligne) sessionStorage.setItem('avancee', ligne.progress()); };
  addEventListener('resize', ajuster);
  addEventListener('pagehide', garder);
  if (import.meta.env.DEV) window.__visite = { ligne: () => ligne, etat, rendu, salles }; // pour les tests, absent du site final
  rendu.setAnimationLoop(dessiner);
  document.body.classList.add('ouvert');

  return function arreter() {
    enCours = true;
    rendu.setAnimationLoop(null);
    removeEventListener('resize', ajuster);
    removeEventListener('pagehide', garder);
    ligne?.scrollTrigger?.kill();
    ligne?.kill();
    gsap.set(voile, { autoAlpha: 0 });
    visite.replaceChildren();
    for (const s of salles) if (s.scene) liberer(s.scene.groupe);
    rendu.dispose();
  };
}
