// Cherche une fuite : textes, nom, mot de passe ou photo en clair dans tout ce que Git publierait,
// dans le site final et dans l'historique entier. À lancer avant chaque envoi.
import { readFile, readdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { textes } from '../prive/textes.js';

const morceaux = new Set();
const ramasser = (v) => {
  if (typeof v === 'string') { if (v.trim().length > 6) morceaux.add(v.trim().toLowerCase()); }
  else if (v && typeof v === 'object') Object.values(v).forEach(ramasser);
};
ramasser(textes);
// Le prénom et le surnom, mot par mot. Ils sont lus dans prive/, jamais écrits ici.
for (const mot of textes.surnom.toLowerCase().split(/\s+/)) if (mot.length > 3) morceaux.add(mot);
const motDePasse = (await readFile('prive/mot-de-passe.txt', 'utf8')).trim().toLowerCase();
morceaux.add(motDePasse);
morceaux.add(motDePasse.split(/\s+/).join('-')); // sa forme dans le lien d'invitation
// Le numéro des salles n'est pas un secret
for (const s of textes.salles) morceaux.delete(s.numero.toLowerCase());

// Le décor fabriqué dans Blender : les seules images lisibles admises. Aucune ne contient de photo.
const DECOR = /^(historique:)?(public|dist)\/decor\/(rideau|velours|papier|salle-haute|salle-large)\.webp$/;

const fuites = new Set();
const lus = new Set();
function examiner(nom, octets) {
  lus.add(nom);
  const texte = `${nom}\n${octets.toString('utf8')}`.toLowerCase();
  // Le code peut contenir les mêmes mots échappés (\u00e9) : on compare les deux écritures
  const lisible = texte.replace(/\\u([0-9a-f]{4})/g, (_, h) => String.fromCharCode(parseInt(h, 16)));
  for (const m of morceaux) if (texte.includes(m) || lisible.includes(m)) fuites.add(`${nom} contient un texte privé de ${m.length} caractères`);
  const debut = octets.subarray(0, 12).toString('latin1');
  if (!DECOR.test(nom) && (/\.(png|jpe?g|webp|avif|heic)$/i.test(nom) || debut.slice(8) === 'WEBP' || debut.startsWith('\xff\xd8\xff') || debut.startsWith('\x89PNG'))) fuites.add(`${nom} est une image en clair`);
  if (/(^|\/)(prive|captures|modeles-bruts)\/|(^|\/)(photos-|rapport-|inspirations)|\.zip$|\.env|prompt_musee|mot-de-passe/i.test(nom)) fuites.add(`${nom} ne doit pas être publié`);
}

for (const dossier of ['dist', 'public', 'src', 'scripts']) {
  if (!existsSync(dossier)) continue;
  for (const f of await readdir(dossier, { recursive: true, withFileTypes: true })) {
    const chemin = `${f.parentPath}/${f.name}`.replaceAll('\\', '/');
    if (f.isFile()) examiner(chemin, await readFile(chemin));
  }
}
const avertissements = [];
if (existsSync('.git')) {
  const git = (...a) => execFileSync('git', a, { maxBuffer: 1 << 30, stdio: ['ignore', 'pipe', 'ignore'] });
  // Tout ce que Git enverrait : fichiers suivis et nouveaux fichiers non ignorés
  for (const f of git('ls-files', '-z', '-co', '--exclude-standard').toString().split('\0')) if (f && existsSync(f)) examiner(f, await readFile(f));
  const objets = git('rev-list', '--objects', '--all').toString();
  if (objets) {
    examiner('messages de commit', git('log', '--all', '--format=%B'));
    if (/co-authored-by|generated with/i.test(git('log', '--all', '--format=%B').toString())) avertissements.push('Un message de commit contient une attribution automatique.');
    if (git('log', '--all', '--format=%ae%n%ce').toString().split('\n').some((e) => e && !e.endsWith('noreply.github.com'))) avertissements.push('Une adresse e-mail personnelle apparaît dans les commits.');
    for (const ligne of objets.split('\n')) {
      const [id, ...chemin] = ligne.split(' ');
      if (chemin.join(' ') && git('cat-file', '-t', id).toString().trim() === 'blob') examiner(`historique:${chemin.join(' ')}`, git('cat-file', 'blob', id));
    }
  }
}
for (const a of avertissements) console.log(`ATTENTION : ${a}`);
console.log(fuites.size ? `FUITE\n${[...fuites].join('\n')}` : `Aucune fuite trouvée (${lus.size} fichiers lus).`);
process.exitCode = fuites.size || avertissements.length ? 1 : 0;
