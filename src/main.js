import { ouvrir, ouvrirDepuisMemoire } from './coffre.js';

const invitation = document.querySelector('#invitation');
const message = document.querySelector('#message');
const bouton = invitation.querySelector('button');
const chargement = document.querySelector('#chargement');
const choix = document.querySelector('#choix');
const retour = document.querySelector('#retour');
let arreter;

history.scrollRestoration = 'manual';

function peutAfficherLa3D() {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return false;
  const essai = document.createElement('canvas').getContext('webgl2');
  essai?.getExtension('WEBGL_lose_context')?.loseContext();
  return Boolean(essai);
}

// Après une première visite complète, elle choisit entre tout revoir et l'œuvre du jour
function accueillir(contenu) {
  invitation.hidden = true;
  document.title = contenu.textes.nom;
  const dejaVue = localStorage.getItem('complete');
  const enCours = Number(sessionStorage.getItem('avancee')) > 0.01;
  if (!dejaVue || enCours) return entrer(contenu);
  choix.hidden = false;
  const aller = (options) => async () => {
    choix.hidden = retour.hidden = true;
    arreter?.();
    arreter = null;
    sessionStorage.removeItem('avancee');
    scrollTo(0, 0);
    await entrer(contenu, options);
    retour.hidden = !options.seulementLeJour;
  };
  choix.querySelector('[value=visite]').onclick = retour.onclick = aller({});
  choix.querySelector('[value=jour]').onclick = aller({ seulementLeJour: true });
}

async function entrer(contenu, options) {
  chargement.hidden = false;
  const avancer = (part) => chargement.style.setProperty('--part', part);
  if (peutAfficherLa3D()) {
    try {
      // La 3D n'est téléchargée qu'après le mot de passe
      const { demarrerVisite } = await import('./visite.js');
      arreter = await demarrerVisite(contenu, avancer, options);
      chargement.hidden = true;
      return;
    } catch (erreur) {
      console.error('3D indisponible, version simple.', erreur);
    }
  }
  const { demarrerSimple } = await import('./simple/simple.js');
  arreter = await demarrerSimple(contenu, avancer, options);
  chargement.hidden = true;
}

invitation.addEventListener('submit', async (evenement) => {
  evenement.preventDefault();
  bouton.disabled = true;
  message.textContent = 'Vérification';
  try {
    const contenu = await ouvrir(invitation.mot.value, invitation.souvenir.checked);
    if (contenu) return accueillir(contenu);
    message.textContent = 'Mot de passe incorrect.';
    invitation.mot.select();
  } catch {
    message.textContent = 'Connexion impossible. Réessayez.';
  } finally {
    bouton.disabled = false;
  }
});

const contenu = await ouvrirDepuisMemoire();
if (contenu) accueillir(contenu);
else invitation.hidden = false;
