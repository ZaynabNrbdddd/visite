// Le nom du musée : le premier mot à la plume, posé sur le second en capitales.
import { element } from './element.js';

export function creerNom(balise, nom) {
  const [debut, ...suite] = nom.split(' ');
  const titre = element(balise, 'nom');
  titre.append(element('span', 'plume', debut), ' ', element('span', 'capitales', suite.join(' ')));
  return titre;
}
