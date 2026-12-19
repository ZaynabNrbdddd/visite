// Le trajet : la ligne de temps de toute la visite. Le scroll la fait avancer ou reculer.
import { gsap } from 'gsap';
import { mesurer } from './scene/cadre.js';
import { FORMAT_PORTRAIT } from './salles/entree.js';
import { MOSAIQUE } from './salles/fin.js';

export const FOV = 50;
const demi = 2 * Math.tan((FOV / 2) * Math.PI / 180);

// Distance à laquelle un tableau remplit bien l'écran, quel que soit son format
export function distance(format, aspect) {
  const { part = 1 } = format;
  const { totalL, totalH } = mesurer(format);
  const enHauteur = aspect < 0.9;
  return Math.max(totalL / ((enHauteur ? 0.84 : 0.4) * part * demi * aspect), totalH / ((enHauteur ? 0.56 : 0.76) * part * demi));
}

// Place de la caméra face à un tableau
export function devant(p, aspect, recul = 0) {
  const d = distance(p, aspect) + recul;
  return { x: p.pos[0] + Math.sin(p.ry) * d, y: p.pos[1], z: p.pos[2] + Math.cos(p.ry) * d, ry: p.ry };
}

export const DEPART = { salle: 0, noir: 0, x: 0, y: 1.75, z: 4, rx: 0, ry: 0, focus: 1, centre: 0, verre: 1, rideau: 0, envol: 0, clarte: 1, allume: 0, loin: 0 };

export function tracerTrajet({ etat, salles, aspect, ratioPortrait, titre, date, voile, finale }) {
  const l = gsap.timeline({ defaults: { ease: 'sine.inOut' }, paused: true });
  const montrer = (cible, t, duree = 0.5) => l.to(cible, { autoAlpha: 1, duration: duree, ease: 'none' }, t);
  const cacher = (cible, t, duree = 0.4) => l.to(cible, { autoAlpha: 0, duration: duree, ease: 'none' }, t);
  gsap.set([date, titre, voile, ...salles.flatMap((s) => [s.coin, ...s.phrases].filter(Boolean))], { autoAlpha: 0 });
  finale.preparer(gsap);

  // Passe devant chaque tableau d'une salle, en ralentissant presque jusqu'à l'arrêt
  function visiter(s, debut) {
    const numero = salles.indexOf(s) + 1;
    let t = debut;
    let n = 0;
    s.tableaux.forEach((tableau, i) => {
      tableau.photos.forEach((_, j) => {
        const p = s.plan[n];
        const trajet = p.trajet ?? (n === 0 ? 2.2 : j ? 1 : 2);
        const pause = p.pause ?? 1.5;
        const arrivee = devant(p, aspect, 0.22);
        if (p.recul) { // la caméra prend du recul en route, pour découvrir le décor
          l.to(etat, { z: arrivee.z + p.recul, duration: trajet / 2 }, t).to(etat, { z: arrivee.z, duration: trajet / 2 }, t + trajet / 2);
          delete arrivee.z;
        }
        l.to(etat, { ...arrivee, duration: trajet }, t);
        if (j) { // même phrase, autre tableau : elle s'efface le temps du passage
          cacher([s.phrases[i], voile], t, 0.3);
          montrer([s.phrases[i], voile], t + trajet - 0.3, 0.4);
        }
        l.addLabel(`s${numero}-trajet${n + 1}`, t + trajet * 0.5).addLabel(`s${numero}-tableau${n + 1}`, t + trajet + pause * 0.5); // repères pour les tests
        if (j === 0) {
          if (n) {
            l.to(etat, { focus: 0, duration: 0.7 }, t);
            if (p.incline) l.to(etat, { rx: p.incline, duration: trajet * 0.42 }, t).to(etat, { rx: 0, duration: trajet * 0.5 }, t + trajet * 0.46);
          } else l.to(etat, { rx: 0, duration: trajet * 0.6 }, t + trajet * 0.3);
          l.to(etat, { focus: 1, duration: 0.8 }, t + trajet - 0.9);
          montrer([s.phrases[i], voile], t + trajet - 0.35);
        }
        t += trajet;
        l.to(etat, { ...devant(p, aspect), duration: pause, ease: 'none' }, t); // la caméra respire devant le tableau
        t += pause;
        n += 1;
      });
      cacher([s.phrases[i], voile], t - 0.1);
    });
    return t;
  }

  // Quitte une salle dans le noir, puis place la caméra au seuil de la suivante
  function passer(i, t, sortie, duree = 1.4) {
    cacher(salles[i].coin, t + 0.1);
    l.to(etat, { focus: 0, duration: 0.6 }, t);
    l.to(etat, { ...sortie, duration: duree }, t);
    l.to(etat, { noir: 1, duration: 0.7, ease: 'none' }, t + duree - 0.7);
    const seuil = t + duree + 0.05;
    const { decor, coin } = salles[i + 1];
    l.set(etat, { salle: i + 1, clarte: decor.clarte, ...decor.depart }, seuil);
    l.to(etat, { noir: 0, duration: 0.9, ease: 'none' }, seuil + 0.05);
    if (coin) montrer(coin, seuil + 0.3);
    return seuil + 0.3;
  }

  // Entrée : le verre se dissipe, le portrait s'envole, les rideaux s'ouvrent
  const dp = distance({ ...FORMAT_PORTRAIT, ratio: ratioPortrait }, aspect);
  etat.z = dp + 0.5;
  l.to(etat, { verre: 0, duration: 1.6, ease: 'none' }, 0.15);
  l.to(etat, { z: dp, duration: 2.6, ease: 'none' }, 0);
  montrer([titre, date, voile], 1.35, 0.6);
  cacher([titre, date, voile], 2.9);
  l.to(etat, { envol: 1, duration: 1.3, ease: 'sine.in' }, 3.1);
  l.to(etat, { rideau: 1, duration: 1.7 }, 3.4);
  l.to(etat, { focus: 0, duration: 0.9 }, 3.1);
  l.to(etat, { clarte: 3.9, duration: 1.2 }, 3.3).to(etat, { clarte: 1, duration: 1.4 }, 5); // on devine la pièce derrière les rideaux
  montrer(salles[0].coin, 5);

  let t = visiter(salles[0], 4.1);
  t = passer(0, t, { x: '+=1.6', z: '-=0.2' });
  for (let i = 1; i < 5; i++) {
    t = visiter(salles[i], t);
    t = passer(i, t, salles[i].decor.sortie, salles[i].decor.dureeSortie);
  }

  // La fin : la bougie au centre, les mots, puis le recul qui révèle le portrait
  l.set(etat, { centre: 1 }, t - 0.3);
  t = finale.jouer(l, t + 0.8);
  l.addLabel('fin-4portrait-a', t + 2.2).addLabel('fin-5portrait-b', t + 4.4).addLabel('fin-6portrait', t + 8.6);
  const recul = Math.max(MOSAIQUE.l / (0.95 * demi * aspect), MOSAIQUE.l / (0.82 * demi));
  l.to(etat, { focus: 1, duration: 1.2 }, t);
  l.to(etat, { allume: 1, duration: 6.4, ease: 'none' }, t + 0.5);
  l.to(etat, { z: recul, y: MOSAIQUE.y - recul * demi * 0.045, duration: 6.2 }, t + 0.9);
  l.to(etat, { loin: 1, duration: 3.6 }, t + 2.4);
  montrer(finale.derniere, t + 7.3, 0.9);
  l.to({}, { duration: 1 }, t + 8.2);
  return l;
}
