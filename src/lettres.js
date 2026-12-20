// Les lettres remplies de photos, et la traversée d'une lettre quand on fait défiler.
// Tout est dessiné sur un canvas ; à l'arrivée, le vrai tirage (que l'on peut toucher) prend la place du dessin.
const CREME = '#f1eadf';
const PAPIER = '#faf6ee';
const ENCRE = '#33090c';
// Bords blancs d'un tirage, en parts de sa largeur (les mêmes que dans style.css)
const BORD = 0.035;
const BAS = 0.11;
// Le visage, en parts de la photo : il guide le recadrage
const FOYER = { 23: [0.5, 0.2], 16: [0.62, 0.6], 22: [0.5, 0.22], 11: [0.66, 0.45], 14: [0.78, 0.16], 24: [0.6, 0.4], 12: [0.72, 0.85], 29: [0.35, 0.22], 19: [0.5, 0.5], 31: [0.5, 0.35] };

const entre = (v, a, b) => Math.min(1, Math.max(0, (v - a) / (b - a)));
const doux = (t) => t * t * (3 - 2 * t);
const melange = (a, b, t) => a + (b - a) * t;
export const calme = matchMedia('(prefers-reduced-motion: reduce)');

// Le même papier que le reste de la page, dessiné deux fois plus fin
let papier = null;
export async function preparerPapier() {
  const image = new Image();
  image.src = `${import.meta.env.BASE_URL}decor/papier.webp`;
  await image.decode();
  papier = image;
}

// La photo recouvre la boîte, sans déformation
function couvrir(image, id, [x, y, l, h]) {
  const ratio = image.naturalWidth / image.naturalHeight;
  const L = Math.max(l, h * ratio);
  const H = L / ratio;
  const [fx, fy] = FOYER[id] ?? [0.5, 0.5];
  return [x - (L - l) * fx, y - (H - h) * fy, L, H];
}

// Place des cinq lettres : en colonne décalée sur téléphone, en ligne sur grand écran
export function composerPrenom(lettres, L, H) {
  const marge = Math.max(24, L * 0.04);
  if (L / H < 0.9) {
    const haut = 62;
    const ecart = H * 0.014;
    const taille = (H - haut - 26 - 4 * ecart) / 5;
    return lettres.map((t, i) => ({ x: marge + (L - 2 * marge - (t.l * taille) / 1000) * [0, 0.6, 0.14, 1, 0][i], y: haut + i * (taille + ecart), taille }));
  }
  const ecart = L * 0.012;
  const taille = Math.min((L - 2 * marge - 4 * ecart) / lettres.reduce((s, t) => s + t.l / 1000, 0), H * 0.46);
  let x = marge;
  return lettres.map((t, i) => {
    const place = { x, y: H * 0.53 - taille / 2 + (i % 2 ? 1 : -1) * H * 0.045, taille };
    x += (t.l * taille) / 1000 + ecart;
    return place;
  });
}

// Une seule lettre, la plus grande possible
export function composerLettre([t], L, H) {
  const marge = Math.max(24, L * 0.06);
  const taille = Math.min(H * 0.66, ((L - 2 * marge) * 1000) / t.l);
  return [{ x: (L - (t.l * taille) / 1000) / 2, y: (H - taille) / 2, taille }];
}

function preparer(toile) {
  const c = toile.getContext('2d');
  const d = Math.min(devicePixelRatio || 1, 2);
  const L = toile.clientWidth;
  const H = toile.clientHeight;
  if (toile.width !== Math.round(L * d) || toile.height !== Math.round(H * d)) {
    toile.width = Math.round(L * d);
    toile.height = Math.round(H * d);
  }
  c.setTransform(d, 0, 0, d, 0, 0);
  return { c, L, H };
}

function dessinerLettre(c, trace, { x, y, taille }, photo, L, H, presence = 1) {
  const k = taille / 1000;
  const [gauche, haut] = [Math.max(0, x), Math.max(0, y)];
  const boite = [gauche, haut, Math.min(L, x + trace.l * k) - gauche, Math.min(H, y + taille) - haut];
  if (boite[2] <= 0 || boite[3] <= 0) return;
  c.save();
  c.globalAlpha = presence;
  c.save();
  c.translate(x, y);
  c.scale(k, k);
  trace.chemin ??= new Path2D(trace.d);
  if (!photo.image) {
    c.fillStyle = ENCRE;
    c.fill(trace.chemin);
    c.restore();
  } else {
    c.clip(trace.chemin);
    c.setTransform(c.canvas.width / L, 0, 0, c.canvas.height / H, 0, 0);
    c.drawImage(photo.image, ...couvrir(photo.image, photo.id, boite));
    c.restore();
  }
  c.restore();
}

// Le prénom entier, immobile : les lettres apparaissent l'une après l'autre
export function dessinerPrenom(toile, lettres, photos, temps = 1) {
  const { c, L, H } = preparer(toile);
  c.clearRect(0, 0, L, H);
  const places = composerPrenom(lettres, L, H);
  places.forEach((place, i) => dessinerLettre(c, lettres[i], place, photos[i], L, H, doux(entre(temps, i * 0.14, i * 0.14 + 0.44))));
  return places;
}

// Une porte : section haute dont la scène reste à l'écran pendant que l'on traverse la première lettre
export function creerPorte({ section, scene, cadre, toile, tirage, lettres, photos, composer }) {
  let avance = null;
  const dessiner = () => {
    const { c, L, H } = preparer(toile);
    const hauteur = cadre.clientHeight;
    const z = calme.matches ? 0 : doux(entre(avance, 0.06, 0.6));
    const s = doux(entre(avance, 0.68, 0.97));
    if (s === 0) {
      c.fillStyle = papier ? c.createPattern(papier, 'repeat') : CREME;
      c.save();
      c.scale(0.5, 0.5);
      c.fillRect(0, 0, L * 2, H * 2);
      c.restore();
      const places = composer(lettres, L, hauteur);
      const { foyer, rayon } = lettres[0];
      const t0 = places[0].taille;
      // À la fin, l'endroit le plus large de la lettre dépasse l'écran de tous les côtés
      const t1 = (Math.hypot(L, H) / 2 / rayon) * 1000 * 1.04;
      const grandeur = (t1 / t0) ** z;
      const depart = [places[0].x + (foyer[0] * t0) / 1000, places[0].y + (foyer[1] * t0) / 1000];
      const glisse = doux(entre(z, 0, 0.7));
      const centre = [melange(depart[0], L / 2, glisse), melange(depart[1], H / 2, glisse)];
      for (let i = lettres.length - 1; i >= 0; i--) {
        const p = places[i];
        dessinerLettre(c, lettres[i], { x: centre[0] + (p.x - depart[0]) * grandeur, y: centre[1] + (p.y - depart[1]) * grandeur, taille: p.taille * grandeur }, photos[i], L, H);
      }
      return;
    }
    // La photo plein écran rapetisse et devient un tirage posé sur la table
    c.clearRect(0, 0, L, H);
    const { image, id } = photos[0];
    if (!image) return;
    const plein = couvrir(image, id, [0, 0, L, H]);
    const l = tirage.offsetWidth;
    const b = l * BORD;
    const fin = [tirage.offsetLeft + b, tirage.offsetTop + b, l - 2 * b, tirage.offsetHeight - b - l * BAS];
    const [x, y, w, h] = plein.map((v, i) => melange(v, fin[i], s));
    const u = w / (1 - 2 * BORD);
    c.save();
    c.translate(x + w / 2, y + h / 2 + (u * (BAS - BORD)) / 2);
    c.rotate((parseFloat(tirage.style.getPropertyValue('--angle')) * Math.PI * s) / 180);
    c.translate(-u / 2, -(h + u * (BAS + BORD)) / 2);
    c.fillStyle = PAPIER;
    c.fillRect(0, 0, u, h + u * (BAS + BORD));
    c.drawImage(image, u * BORD, u * BORD, w, h);
    c.restore();
  };
  // Renvoie vrai tant que le mouvement n'est pas fini
  return (delai, refaire) => {
    const r = section.getBoundingClientRect();
    if (!r.height || r.bottom < -innerHeight || r.top > 2 * innerHeight) return false;
    let but = entre(-r.top, 0, r.height - scene.clientHeight);
    if (calme.matches) but = but < 0.5 ? 0 : 1;
    const avant = avance;
    // Un léger amorti : la molette d'une souris avance par à-coups
    avance = avance === null || calme.matches ? but : melange(avance, but, 1 - Math.exp(-delai / 85));
    if (Math.abs(avance - but) < 0.0004) avance = but;
    if (avance === avant && !refaire) return false;
    const posee = avance >= 0.97 && Boolean(photos[0].image);
    scene.classList.toggle('posee', posee);
    if (!posee) {
      tirage.classList.remove('tourne');
      dessiner();
    }
    return avance !== but;
  };
}
