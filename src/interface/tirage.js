// Un tirage photo : on le touche, il se retourne, et la phrase est écrite au dos.
import { element } from './element.js';

export function creerTirage({ photo, phrase, angle, charger }) {
  const tirage = element('button', 'tirage');
  tirage.type = 'button';
  tirage.setAttribute('aria-pressed', 'false');
  tirage.style.setProperty('--angle', `${angle}deg`);
  tirage.style.setProperty('--ratio', photo.largeur / photo.hauteur);
  // Plus la phrase est courte, plus l'écriture est grande
  tirage.style.setProperty('--corps', Math.min(0.16, 1.28 / Math.sqrt(phrase.length)));
  const image = element('img');
  image.alt = '';
  image.width = photo.largeur;
  image.height = photo.hauteur;
  charger(image);
  const carte = element('span', 'carte');
  const recto = element('span', 'recto');
  const verso = element('span', 'verso');
  recto.append(image);
  verso.append(element('span', 'phrase', phrase));
  carte.append(recto, verso);
  tirage.append(carte);
  tirage.addEventListener('click', () => {
    tirage.setAttribute('aria-pressed', tirage.classList.toggle('tourne'));
    // Elle a compris le geste : plus besoin de le lui montrer
    document.querySelector('#page').classList.add('appris');
  });
  return tirage;
}
