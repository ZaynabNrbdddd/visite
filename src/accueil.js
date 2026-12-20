// L'accueil : la salle du musée, son portrait accroché derrière le cordon, puis le plan des cinq salles.
import { element } from './interface/element.js';
import { creerNom } from './interface/nom.js';

const DECOR = `${import.meta.env.BASE_URL}decor/`;

export function creerAccueil({ textes, portrait, dejaVenue, jour, allerA }) {
  const accueil = element('header', 'accueil');
  const salle = element('div', 'salle');
  // Le mur garde ses proportions et recouvre l'écran : la photo, placée en pourcentages, reste toujours dans le cadre
  const mur = element('div', 'mur');
  const decor = element('picture');
  const large = element('source');
  large.media = '(min-width: 700px) and (min-aspect-ratio: 5/4)';
  large.srcset = `${DECOR}salle-large.webp`;
  const fond = element('img');
  fond.alt = '';
  fond.src = `${DECOR}salle-haute.webp`;
  decor.append(large, fond);
  const toile = element('div', 'toile');
  const photo = element('img');
  photo.alt = '';
  toile.append(photo);
  const cartel = element('div', 'cartel');
  cartel.append(element('p', 'surnom', textes.surnom), element('p', 'info expo', textes.sousTitre), element('p', 'info date', textes.date));
  mur.append(decor, toile, creerNom('h1', textes.nom), cartel);
  salle.append(mur);
  if (dejaVenue) {
    const choix = element('div', 'choix');
    const refaire = element('button', 'info', 'Refaire la visite');
    const duJour = element('button', 'info', 'L’œuvre du jour');
    refaire.onclick = () => document.querySelector('.plan').scrollIntoView({ behavior: 'smooth' });
    duJour.onclick = jour;
    choix.append(refaire, duJour);
    salle.append(choix);
  }
  accueil.append(salle);

  const plan = element('nav', 'plan');
  const initiales = [...textes.nom.split(' ')[1].toUpperCase()];
  plan.append(...textes.salles.map((s, i) => {
    const ligne = element('button');
    ligne.append(element('span', 'initiale', initiales[i]), element('span', '', s.nom));
    ligne.onclick = () => allerA(i);
    return ligne;
  }));

  const prets = [
    portrait.then((i) => { photo.src = i.src; return photo.decode(); }),
    fond.decode(),
  ];
  // On avance doucement vers le tableau quand elle fait défiler
  const avancer = () => {
    const r = accueil.getBoundingClientRect();
    if (r.height && r.bottom > 0) salle.style.setProperty('--pas', Math.min(1, Math.max(0, -r.top / (r.height - innerHeight || 1))).toFixed(4));
    return false;
  };
  return { accueil, plan, prets, avancer };
}
