// La fin du lien d'invitation, pour les essais. Lue dans prive/, jamais affichée.
import { readFile } from 'node:fs/promises';

export async function cle() {
  const phrase = (await readFile('prive/mot-de-passe.txt', 'utf8')).trim();
  return `#${encodeURIComponent(phrase.split(/\s+/).join('-'))}`;
}
