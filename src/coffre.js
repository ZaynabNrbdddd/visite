// Le coffre : il transforme le mot de passe en clé, puis ouvre les fichiers chiffrés.
const DOSSIER = `${import.meta.env.BASE_URL}c/`;
let cle = null;

async function lire(nom) {
  const reponse = await fetch(DOSSIER + nom);
  if (!reponse.ok) throw new Error(`Fichier introuvable : ${nom}`);
  return reponse;
}

async function dechiffrer(nom, cleUtilisee = cle) {
  const octets = new Uint8Array(await (await lire(nom)).arrayBuffer());
  return crypto.subtle.decrypt({ name: 'AES-GCM', iv: octets.slice(0, 12) }, cleUtilisee, octets.slice(12));
}

async function ouvrirAvec(cleEssayee) {
  // Avec une mauvaise clé, AES-GCM refuse de déchiffrer et cette ligne lance une erreur.
  const contenu = JSON.parse(new TextDecoder().decode(await dechiffrer('0.bin', cleEssayee)));
  cle = cleEssayee;
  return contenu;
}

export async function ouvrir(motDePasse, seSouvenir) {
  const { sel, iterations } = await (await lire('cle.json')).json();
  const salt = Uint8Array.from(atob(sel), (c) => c.charCodeAt(0));
  const texte = new TextEncoder().encode(motDePasse.trim().normalize('NFC'));
  const base = await crypto.subtle.importKey('raw', texte, 'PBKDF2', false, ['deriveKey']);
  const essai = await crypto.subtle.deriveKey(
    { name: 'PBKDF2', hash: 'SHA-256', salt, iterations },
    base, { name: 'AES-GCM', length: 256 }, false, ['decrypt'],
  );
  let contenu;
  try {
    contenu = await ouvrirAvec(essai);
  } catch (erreur) {
    if (erreur.name === 'OperationError') return null;
    throw erreur;
  }
  if (seSouvenir) await memoire('readwrite', (m) => m.put(essai, 'cle')).catch(() => {});
  return contenu;
}

// La clé gardée sur l'appareil n'est pas exportable : on peut s'en servir, pas la lire.
export async function ouvrirDepuisMemoire() {
  try {
    const gardee = await memoire('readonly', (m) => m.get('cle'));
    return gardee ? await ouvrirAvec(gardee) : null;
  } catch {
    return null;
  }
}

function memoire(mode, action) {
  return new Promise((ok, non) => {
    const demande = indexedDB.open('visite', 1);
    demande.onupgradeneeded = () => demande.result.createObjectStore('coffre');
    demande.onerror = () => non(demande.error);
    demande.onsuccess = () => {
      const requete = action(demande.result.transaction('coffre', mode).objectStore('coffre'));
      requete.onsuccess = () => ok(requete.result);
      requete.onerror = () => non(requete.error);
    };
  });
}

export async function ouvrirPhoto(photo) {
  return new Blob([await dechiffrer(photo.fichier)], { type: 'image/webp' });
}
