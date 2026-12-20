// L'entrée. La clé est dans le lien d'invitation, après le # : cette partie de l'adresse n'est jamais envoyée à un serveur.
// Elle ouvre le contenu directement, sans mot de passe à taper, et l'appareil s'en souvient ensuite.
import { ouvrir, ouvrirDepuisMemoire } from './coffre.js';
import { creerBillet } from './interface/billet.js';
import { demarrer } from './site.js';

history.scrollRestoration = 'manual';
const entree = document.querySelector('#entree');
const message = document.querySelector('#message');
const retour = document.querySelector('#retour');

async function ouvrirContenu() {
  const gardee = await ouvrirDepuisMemoire();
  if (gardee) return gardee;
  const cle = decodeURIComponent(location.hash.slice(1)).replaceAll('-', ' ').trim();
  return cle ? ouvrir(cle, true) : null;
}

async function entrer() {
  const contenu = await ouvrirContenu();
  if (!contenu) {
    message.textContent = 'Ce lien est incomplet.';
    return;
  }
  document.title = contenu.textes.nom;
  const position = Number(sessionStorage.getItem('position'));
  addEventListener('pagehide', () => sessionStorage.setItem('position', retour.hidden ? scrollY : 0));

  const visiter = async (options) => {
    document.querySelector('#page').classList.remove('ouverte');
    scrollTo(0, 0);
    await demarrer(contenu, options);
    retour.hidden = !options.seulementLeJour;
  };
  const jour = () => visiter({ seulementLeJour: true, jour });
  retour.onclick = () => visiter({ jour });

  // Le billet se remplit pendant que l'accueil se prépare. Après un simple rechargement, le rideau s'ouvre sans attendre.
  const billet = position > 0 ? null : await creerBillet(entree, contenu);
  await demarrer(contenu, { jour, avancement: billet?.avancer });
  scrollTo(0, position);
  await billet?.valider();
  entree.classList.add('ouvert');
  const fini = () => entree.remove();
  entree.querySelector('.rideau').addEventListener('transitionend', fini, { once: true });
  setTimeout(fini, 3000);
}

entrer().catch(() => { message.textContent = 'Connexion impossible. Réessayez.'; });
