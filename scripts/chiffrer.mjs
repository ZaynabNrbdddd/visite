// Transforme le dossier prive/ en fichiers illisibles dans public/c/.
// Photos : réduites, converties en WebP et débarrassées de leurs métadonnées, puis chiffrées.
import { readFile, writeFile, readdir, rm, mkdir } from 'node:fs/promises';
import { webcrypto as crypto } from 'node:crypto';
import sharp from 'sharp';
import { textes } from '../prive/textes.js';
import { reglages } from '../prive/reglages.js';

const ITERATIONS = 600_000;
const SORTIE = 'public/c';

const motDePasse = (await readFile('prive/mot-de-passe.txt', 'utf8')).trim().normalize('NFC');
if (motDePasse.split(/\s+/).length < 4) throw new Error('Il faut une phrase de passe d\'au moins quatre mots.');

const sel = crypto.getRandomValues(new Uint8Array(16));
const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(motDePasse), 'PBKDF2', false, ['deriveKey']);
const cle = await crypto.subtle.deriveKey(
  { name: 'PBKDF2', hash: 'SHA-256', salt: sel, iterations: ITERATIONS },
  base, { name: 'AES-GCM', length: 256 }, false, ['encrypt'],
);

// Chaque fichier commence par son vecteur aléatoire (12 octets), suivi des données chiffrées.
async function chiffrer(nom, octets) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const secret = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, cle, octets));
  await writeFile(`${SORTIE}/${nom}`, Buffer.concat([iv, secret]));
  return secret.length;
}

await rm(SORTIE, { recursive: true, force: true });
await mkdir(SORTIE, { recursive: true });

const photos = {};
let total = 0;
const fichiers = (await readdir('prive/photos')).filter((f) => f.endsWith('.png')).sort();
for (const [i, fichier] of fichiers.entries()) {
  const { data, info } = await sharp(`prive/photos/${fichier}`)
    .resize({ width: 1280, height: 1280, fit: 'inside', withoutEnlargement: true })
    .webp({ quality: 86 })
    .toBuffer({ resolveWithObject: true });
  const nom = `${i + 1}.bin`;
  total += await chiffrer(nom, data);
  photos[fichier.slice(0, 2)] = { fichier: nom, largeur: info.width, hauteur: info.height };
}
await chiffrer('0.bin', new TextEncoder().encode(JSON.stringify({ textes, photos, reglages })));
await writeFile(`${SORTIE}/cle.json`, JSON.stringify({ sel: Buffer.from(sel).toString('base64'), iterations: ITERATIONS }));
console.log(`${fichiers.length} images chiffrées, ${(total / 1e6).toFixed(1)} Mo.`);
