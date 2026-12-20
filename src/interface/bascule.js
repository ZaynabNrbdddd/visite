// La dernière phrase : un mot s'efface, un autre s'écrit à sa place comme à la main.
// Un trait invisible découvre peu à peu chaque lettre. La place du mot est fixe : le reste de la phrase ne bouge pas.
import { element } from './element.js';

const SVG = 'http://www.w3.org/2000/svg';
const svg = (balise, attributs) => {
  const e = document.createElementNS(SVG, balise);
  for (const [k, v] of Object.entries(attributs)) e.setAttribute(k, v);
  return e;
};

export function creerBascule({ avant, elle, toi, apres }, trace) {
  const phrase = element('p', 'ligne');
  const place = element('span', 'place');
  const dessin = svg('svg', { viewBox: trace.cadre, class: 'nouveau', role: 'img', 'aria-label': toi });
  let debut = 3.6; // secondes : lire la phrase, un silence, puis le mot s'efface
  [...toi].forEach((lettre, i) => {
    const id = `trace${i}`;
    const masque = svg('mask', { id, maskUnits: 'userSpaceOnUse', x: 0, y: 0, width: 900, height: 700 });
    for (const [d, largeur, duree] of trace.lettres[i].traits) {
      const t = svg('path', { d, pathLength: 1, 'stroke-width': largeur });
      t.style.transition = `stroke-dashoffset ${duree}s cubic-bezier(.45,.05,.4,1) ${debut}s, opacity 0s ${debut}s`;
      debut += duree * 0.95;
      masque.append(t);
    }
    const texte = svg('text', { x: trace.lettres[i].x, y: trace.base, 'font-size': trace.corps, mask: `url(#${id})` });
    texte.textContent = lettre;
    dessin.append(masque, texte);
  });
  place.append(element('span', 'ancien', elle), dessin);
  phrase.append(avant, place, apres);
  return phrase;
}
