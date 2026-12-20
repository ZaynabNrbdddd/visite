// Le billet d'entrée : son code-barres se remplit pendant le chargement, puis le talon se détache.
import { ouvrirPhoto } from '../coffre.js';
import { element } from './element.js';
import { creerNom } from './nom.js';

const PHOTO = '19';
const DUREE_MINIMALE = 3200; // le temps de lire le billet
const attendre = (ms) => new Promise((ok) => setTimeout(ok, ms));

export async function creerBillet(entree, { textes, photos }) {
  const billet = element('div', 'billet');
  const corps = element('div', 'corps');
  const talon = element('div', 'talon');
  const medaillon = element('img', 'medaillon');
  medaillon.alt = '';
  medaillon.src = URL.createObjectURL(await ouvrirPhoto(photos[PHOTO]));
  await Promise.all([medaillon.decode(), ...['1em Bodoni', '1em Plume', '1em Sans'].map((p) => document.fonts.load(p))]).catch(() => {});
  corps.append(medaillon, creerNom('p', textes.nom), element('p', 'info', textes.sousTitre));
  // La deuxième phrase de la dernière ligne : « Entrée réservée… »
  const reserve = textes.fin.derniere.slice(textes.fin.derniere.indexOf('. ') + 2);
  talon.append(element('p', 'info', textes.date), element('p', 'info', reserve), element('div', 'barres'));
  billet.append(corps, talon);
  entree.append(billet);
  const debut = performance.now();
  requestAnimationFrame(() => requestAnimationFrame(() => billet.classList.add('la')));
  const avancer = (part) => billet.style.setProperty('--part', part);

  return {
    avancer,
    async valider() {
      // Toucher l'écran permet de ne pas attendre
      const touche = new Promise((ok) => entree.addEventListener('click', ok, { once: true }));
      avancer(1);
      await Promise.race([attendre(Math.max(0, DUREE_MINIMALE - (performance.now() - debut))), touche]);
      billet.classList.add('dechire');
      await attendre(900);
    },
  };
}
