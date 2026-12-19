// Version sans 3D : mêmes photos, mêmes phrases, même fin, de simples fondus.
import { ouvrirPhoto } from '../coffre.js';
import { creerCoin, creerTitre, element } from '../interface/phrases.js';
import { creerBascule } from '../interface/fin.js';
import { oeuvreDuJour } from '../scene/ambiance.js';

export async function demarrerSimple({ textes, photos, reglages }, avancer, { seulementLeJour = false } = {}) {
  const visite = document.querySelector('#visite');
  document.body.classList.add('simple');
  visite.replaceChildren();
  const adresses = {};
  const image = async (id) => {
    const e = element('img');
    e.alt = '';
    e.width = photos[id].largeur;
    e.height = photos[id].hauteur;
    adresses[id] ??= URL.createObjectURL(await ouvrirPhoto(photos[id]));
    e.src = adresses[id];
    return e;
  };
  const tableaux = textes.salles.flatMap((s) => s.tableaux.map((t, i) => ({ photos: t.photos, coin: i === 0 && creerCoin(s), contenu: element('p', 'fixe phrase', t.phrase) })));
  const etapes = seulementLeJour
    ? [{ ...tableaux[oeuvreDuJour(tableaux.length)], coin: false }]
    : [
      { photos: [textes.portrait], contenu: creerTitre(textes) },
      ...tableaux,
      ...textes.fin.lignes.map((t) => ({ photos: [], contenu: element('p', 'fixe ligne', t) })),
      { photos: [], contenu: creerBascule(textes.fin.bascule, reglages.trace).phrase },
      { photos: Object.keys(photos).filter((id) => id !== textes.portrait).slice(0, 16), grand: textes.portrait, contenu: element('p', 'fixe derniere', textes.fin.derniere) },
    ];
  const observateur = new IntersectionObserver((vues) => vues.forEach((v) => {
    v.target.classList.toggle('vue', v.isIntersecting);
    if (v.isIntersecting && v.target.querySelector('.cadres')) localStorage.setItem('complete', '1');
  }), { threshold: 0.25 });
  for (const [i, etape] of etapes.entries()) {
    const section = element('section', 'etape');
    if (etape.coin) section.append(etape.coin);
    const images = await Promise.all(etape.photos.map(image));
    if (etape.grand) {
      const mur = element('div', 'cadres');
      const grand = await image(etape.grand);
      grand.className = 'grand';
      mur.append(grand, ...images);
      section.append(mur);
    } else section.append(...images);
    section.append(etape.contenu);
    visite.append(section);
    observateur.observe(section);
    avancer((i + 1) / etapes.length);
  }
  return function arreter() {
    observateur.disconnect();
    Object.values(adresses).forEach((a) => URL.revokeObjectURL(a));
    document.body.classList.remove('simple');
    visite.replaceChildren();
  };
}
