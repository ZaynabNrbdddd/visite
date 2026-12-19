// Les mots de la fin. Le dernier mot est tracé comme à la main : un trait invisible découvre peu à peu chaque lettre.
import { element } from './phrases.js';

const SVG = 'http://www.w3.org/2000/svg';
const svg = (balise, attributs) => {
  const e = document.createElementNS(SVG, balise);
  for (const [k, v] of Object.entries(attributs)) e.setAttribute(k, v);
  return e;
};

export function creerBascule({ avant, elle, toi, apres }, trace) {
  const phrase = element('p', 'fixe ligne');
  const place = element('span', 'place'); // largeur fixe : le reste de la phrase ne bouge pas
  const ancien = element('span', 'ancien', elle);
  const dessin = svg('svg', { viewBox: trace.cadre, class: 'nouveau', role: 'img', 'aria-label': toi });
  const traits = [];
  [...toi].forEach((lettre, i) => {
    const id = `trace${i}`;
    const masque = svg('mask', { id, maskUnits: 'userSpaceOnUse', x: 0, y: 0, width: 900, height: 700 });
    for (const [d, largeur] of trace.lettres[i].traits) {
      const t = svg('path', { d, pathLength: 1, fill: 'none', stroke: '#fff', 'stroke-width': largeur, 'stroke-dasharray': '1 2', 'stroke-dashoffset': 1.001 });
      masque.append(t);
      traits.push(t);
    }
    const texte = svg('text', { x: trace.lettres[i].x, y: trace.base, 'font-size': trace.corps, mask: `url(#${id})` });
    texte.textContent = lettre;
    dessin.append(masque, texte);
  });
  place.append(ancien, dessin);
  phrase.append(avant, place, apres);
  return { phrase, ancien, traits, durees: trace.lettres.flatMap((l) => l.traits.map((t) => t[2])) };
}

export function creerFin(textes, trace) {
  const lignes = textes.lignes.map((t) => element('p', 'fixe ligne', t));
  const { phrase, ancien, traits, durees } = creerBascule(textes.bascule, trace);
  const derniere = element('p', 'fixe derniere', textes.derniere);
  return {
    elements: [...lignes, phrase, derniere],
    derniere,
    preparer(gsap) {
      gsap.set([...lignes, phrase, derniere], { autoAlpha: 0 });
      gsap.set(ancien, { opacity: 1 });
      gsap.set(traits, { attr: { 'stroke-dashoffset': 1.001 } });
    },
    jouer(l, debut) {
      let t = debut;
      l.addLabel('fin-0ligne1', t + 1.7).addLabel('fin-1ligne2', t + 5.6);
      for (const ligne of lignes) {
        l.to(ligne, { autoAlpha: 1, duration: 1, ease: 'none' }, t);
        l.to(ligne, { autoAlpha: 0, duration: 0.8, ease: 'none' }, t + 2.4);
        t += 3.9;
      }
      l.to(phrase, { autoAlpha: 1, duration: 1, ease: 'none' }, t);
      t += 3; // le silence
      l.addLabel('fin-2avant', t - 0.5).addLabel('fin-3trace', t + 2.9);
      l.to(ancien, { opacity: 0, duration: 1, ease: 'none' }, t);
      t += 1.3;
      traits.forEach((trait, i) => {
        l.to(trait, { attr: { 'stroke-dashoffset': 0 }, duration: durees[i], ease: 'sine.inOut' }, t);
        t += durees[i] * 0.96;
      });
      l.addLabel('fin-3z-apres', t + 1.2);
      t += 2.4;
      l.to(phrase, { autoAlpha: 0, duration: 1.2, ease: 'none' }, t);
      return t + 0.4;
    },
  };
}
