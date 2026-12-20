// Construit la page : l'accueil du musée, puis cinq lettres pour cinq salles.
// On traverse une lettre, on arrive sur une table de photos à retourner.
import { creerAccueil } from './accueil.js';
import { ouvrirPhoto } from './coffre.js';
import { creerBascule } from './interface/bascule.js';
import { element } from './interface/element.js';
import { creerTirage } from './interface/tirage.js';
import { oeuvreDuJour } from './jour.js';
import { calme, composerLettre, creerPorte, dessinerPrenom, preparerPapier } from './lettres.js';

const TABLES = ['velours', 'nuit', 'velours', 'nuit', 'velours'];
const ANGLES = [-2, 3, -4, 2.5, -3, 4];
// À la fin, les lettres se rassemblent avec d'autres photos
const RASSEMBLEES = ['24', '12', '29', '19', '31'];

let arreter = () => {};

export async function demarrer({ textes, photos, reglages }, { seulementLeJour = false, jour, avancement } = {}) {
  arreter();
  const page = document.querySelector('#page');
  const fin = new AbortController();
  const taches = [];
  arreter = () => fin.abort();

  // Les photos sont déchiffrées juste avant d'arriver à l'écran
  const images = {};
  const ouvrirImage = (id) => (images[id] ??= ouvrirPhoto(photos[id]).then(async (b) => {
    const image = new Image();
    image.src = URL.createObjectURL(b);
    await image.decode().catch(() => {});
    return image;
  }));
  const approche = new IntersectionObserver((vues) => {
    for (const v of vues) if (v.isIntersecting) { approche.unobserve(v.target); v.target.approcher(); }
  }, { rootMargin: '150% 0px' });
  const pourLettre = (id, cible) => {
    const photo = { id, image: null };
    cible.push(() => ouvrirImage(id).then((i) => { photo.image = i; demander(true); }));
    return photo;
  };
  const apparaitre = new IntersectionObserver((vues) => {
    for (const v of vues) if (v.isIntersecting) { v.target.classList.add('vue'); apparaitre.unobserve(v.target); }
  }, { threshold: 0.1 });

  // Une seule boucle d'animation, qui s'arrête dès que plus rien ne bouge
  let attente = 0;
  let dernier = 0;
  let aRefaire = false;
  const tourner = (t) => {
    const delai = Math.min(50, t - dernier || 16);
    const refaire = aRefaire;
    dernier = t;
    attente = 0;
    aRefaire = false;
    if (fin.signal.aborted) return;
    const bouge = taches.map((tache) => tache(delai, refaire)).some(Boolean);
    page.toggleAttribute('data-bouge', bouge);
    if (bouge) demander();
    else dernier = 0;
  };
  function demander(refaire = false) {
    aRefaire ||= refaire;
    attente ||= requestAnimationFrame(tourner);
  }
  addEventListener('scroll', () => demander(), { passive: true, signal: fin.signal });
  new ResizeObserver((_, o) => (fin.signal.aborted ? o.disconnect() : demander(true))).observe(document.documentElement);
  addEventListener('resize', () => demander(true), { signal: fin.signal });

  const allerA = (i) => document.querySelector(`#c${i + 1}`).scrollIntoView();
  const prets = [preparerPapier()];

  let rang = 0;
  const poser = (id, phrase) => {
    const tirage = creerTirage({
      photo: photos[id], phrase, angle: ANGLES[rang++ % ANGLES.length],
      charger: (cible) => {
        cible.approcher = () => ouvrirImage(id).then((i) => { cible.src = i.src; });
        approche.observe(cible);
      },
    });
    tirage.dataset.id = id;
    // Une photo sur trois est un tirage de film, à bord noir
    if (rang % 3 === 0) tirage.classList.add('film');
    return tirage;
  };
  // Deux photos pour une phrase : la première moitié au dos de l'une, la suite au dos de l'autre
  const poserTableau = ({ photos: ids, phrase }) => {
    if (ids.length === 1) return [poser(ids[0], phrase)];
    const coupe = phrase.indexOf('. ') + 1;
    return [poser(ids[0], phrase.slice(0, coupe)), poser(ids[1], phrase.slice(coupe + 1))];
  };

  if (seulementLeJour) {
    const tableaux = textes.salles.flatMap((s) => s.tableaux);
    const table = element('div', 'table jour');
    table.dataset.fond = 'velours';
    table.append(...poserTableau(tableaux[oeuvreDuJour(tableaux.length)]));
    [...table.children].forEach((t) => apparaitre.observe(t));
    page.replaceChildren(table);
  } else {
    const { lettres } = reglages;
    const chapitres = textes.salles.map((salle, i) => {
      const chapitre = element('section', 'chapitre');
      chapitre.id = `c${i + 1}`;
      chapitre.dataset.fond = TABLES[i];
      const porte = element('div', 'porte');
      const scene = element('div', 'scene');
      const cadre = element('div', 'cadre');
      const toile = element('canvas');
      const [premier, ...autres] = salle.tableaux.flatMap(poserTableau);
      cadre.append(element('h2', '', salle.nom), premier);
      if (!i) cadre.append(element('p', 'info geste', 'Touchez la photo'));
      scene.append(cadre, toile);
      porte.append(scene);
      const aOuvrir = [];
      const dansLettres = [pourLettre(salle.tableaux[0].photos[0], aOuvrir)];
      porte.approcher = () => aOuvrir.forEach((f) => f());
      approche.observe(porte);
      taches.push(creerPorte({ section: porte, scene, cadre, toile, tirage: premier, lettres: [lettres[i]], photos: dansLettres, composer: composerLettre }));
      const table = element('div', 'table');
      table.append(...autres);
      autres.forEach((t) => apparaitre.observe(t));
      chapitre.append(porte, table);
      return chapitre;
    });
    const entree = creerAccueil({ textes, portrait: ouvrirImage(textes.portrait), dejaVenue: Boolean(localStorage.getItem('complete')), jour, allerA });
    prets.push(...entree.prets);
    taches.push(entree.avancer);
    page.replaceChildren(entree.accueil, entree.plan, ...chapitres, creerFin());
  }

  function creerFin() {
    const section = element('section', 'fin');
    const bascule = creerBascule(textes.fin.bascule, reglages.trace);
    const lignes = [...textes.fin.lignes.map((t) => element('p', 'ligne', t)), bascule];
    section.append(...lignes.map((p) => {
      const ecran = element('div', 'ecran');
      ecran.append(p);
      apparaitre.observe(p);
      return ecran;
    }));
    // Le mot ne change que lorsque la phrase est bien au milieu de l'écran
    const milieu = new IntersectionObserver(([v]) => { if (v.isIntersecting) { bascule.classList.add('ecrite'); milieu.disconnect(); } }, { rootMargin: '-20% 0px -20% 0px', threshold: 0.95 });
    milieu.observe(bascule);

    // Le prénom se rassemble. Toucher une lettre ramène à son chapitre.
    const prenom = element('nav', 'prenom');
    const toile = element('canvas');
    const liens = textes.salles.map((s, i) => {
      const lien = element('button');
      lien.onclick = () => allerA(i);
      lien.setAttribute('aria-label', s.nom);
      return lien;
    });
    prenom.append(toile, ...liens);
    const aOuvrir = [];
    const dansLettres = RASSEMBLEES.map((id) => pourLettre(id, aOuvrir));
    prenom.approcher = () => aOuvrir.forEach((f) => f());
    approche.observe(prenom);
    let temps = 0;
    taches.push((delai, refaire) => {
      const r = prenom.getBoundingClientRect();
      if (!r.height || r.top > innerHeight || r.bottom < 0) return false;
      const bouge = temps < 1 && r.top < innerHeight * 0.45;
      if (!bouge && !refaire && temps !== 0) return false;
      if (bouge) temps = calme.matches ? 1 : Math.min(1, temps + delai / 2600);
      dessinerPrenom(toile, reglages.lettres, dansLettres, temps).forEach(({ x, y, taille }, i) => {
        liens[i].style.cssText = `left:${x}px;top:${y}px;width:${(reglages.lettres[i].l * taille) / 1000}px;height:${taille}px`;
      });
      return bouge;
    });
    const derniere = element('p', 'info derniere', textes.fin.derniere);
    new IntersectionObserver(([v]) => { if (v.isIntersecting) localStorage.setItem('complete', '1'); }).observe(derniere);
    section.append(prenom, derniere);
    return section;
  }

  prets.push(...['1em Bodoni', '1em Plume', '1em Sans'].map((p) => document.fonts.load(p)));
  let faits = 0;
  await Promise.all(prets.map((p) => p.catch(() => {}).then(() => avancement?.(++faits / prets.length))));
  page.hidden = false;
  demander(true);
  requestAnimationFrame(() => page.classList.add('ouverte'));
}
