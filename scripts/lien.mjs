// Écrit le lien d'invitation dans prive/lien.txt (ignoré par Git). Il contient la clé : qui a ce lien entre.
// Usage : npm run lien -- https://adresse-du-site/
import { readFile, writeFile } from 'node:fs/promises';

const adresse = process.argv[2];
if (!adresse?.startsWith('https://')) throw new Error('Donne l\'adresse du site, par exemple : npm run lien -- https://compte.github.io/depot/');
const phrase = (await readFile('prive/mot-de-passe.txt', 'utf8')).trim();
if (phrase.includes('-')) throw new Error('La phrase ne doit pas contenir de tiret : il sert à séparer les mots dans le lien.');
await writeFile('prive/lien.txt', `${adresse}#${encodeURIComponent(phrase.split(/\s+/).join('-'))}\n`);
console.log('Lien écrit dans prive/lien.txt');
