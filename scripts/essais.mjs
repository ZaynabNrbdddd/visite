// Essais de solidité : accès par le lien, textes exacts, photos à retourner, scroll brutal, rotation, rechargement, retour, œuvre du jour.
import { chromium } from 'playwright';
import { textes } from '../prive/textes.js';
import { oeuvreDuJour } from '../src/jour.js';
import { cle } from './cle.mjs';

const url = process.argv[2] ?? 'http://localhost:5199/';
const lien = await cle();
const mot = decodeURIComponent(lien.slice(1)).replaceAll('-', ' ');
const navigateur = await chromium.launch({ channel: 'chrome' });
const r = {};
const erreurs = [];
async function ouvrir(options = {}) {
  const contexte = await navigateur.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2, ...options });
  const page = await contexte.newPage();
  page.on('pageerror', (e) => erreurs.push(e.message));
  page.on('console', (m) => m.type() === 'error' && erreurs.push(m.text().slice(0, 200)));
  await page.goto(url + lien);
  await dedans(page);
  return page;
}
const dedans = (page) => page.locator('#entree').waitFor({ state: 'detached', timeout: 30000 });

// Sans le lien complet, rien ne s'ouvre et rien n'est révélé
for (const fin of ['', '#une-mauvaise-cle-inventee']) {
  const page = await (await navigateur.newContext()).newPage();
  await page.goto(url + fin);
  await page.getByText('Ce lien est incomplet.').waitFor();
  const vu = `${await page.title()} ${await page.content()}`.toLowerCase();
  r[fin ? 'mauvaisLienFerme' : 'sansLienFerme'] = textes.surnom.toLowerCase().split(/\s+/).every((m) => !vu.includes(m)) && await page.locator('#page').isHidden();
  await page.context().close();
}
// Seules différences admises avec textes.js : apostrophes courbes et espaces insécables
const lire = async (p, s) => (await p.locator(s).allTextContents()).map((t) => t.replace(/\u00a0/g, ' ').replace(/\u2019/g, "'"));
const egal = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const repos = (p) => p.evaluate(() => new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(() => { const voir = () => (document.querySelector('#page').hasAttribute('data-bouge') || document.getAnimations().length ? setTimeout(voir, 50) : ok()); setTimeout(voir, 100); }))));
const allerPorte = (p, c, part) => p.evaluate(([c, part]) => { const e = document.querySelectorAll('.porte')[c]; scrollTo(0, e.offsetTop + (e.offsetHeight - e.querySelector('.scene').offsetHeight) * part); }, [c, part]);
const tableaux = textes.salles.flatMap((s) => s.tableaux);
const phrases = tableaux.map((t) => t.phrase);
const { lignes, bascule, derniere } = textes.fin;

const page = await ouvrir();
// Chaque phrase est au dos de la bonne photo (la phrase du dessin et de la peinture continue d'une photo à l'autre)
const dos = async (p) => (await Promise.all(tableaux.map(async (t) => (await Promise.all(t.photos.map((id) => lire(p, `.tirage[data-id="${id}"] .phrase`)))).flat().join(' '))));
r.quinzePhrasesExactes = phrases.length === 15 && egal(await dos(page), phrases);
r.titresExacts = egal(await lire(page, 'h2'), textes.salles.map((s) => s.nom)) && egal(await lire(page, 'h1'), [textes.nom]) && egal(await lire(page, '.plan button span:last-child'), textes.salles.map((s) => s.nom));
r.ouvertureExacte = egal(await lire(page, '.cartel p'), [textes.surnom, textes.sousTitre, textes.date]);
r.finExacte = egal(await lire(page, '.ligne'), [...lignes, bascule.avant + bascule.elle + bascule.toi + bascule.apres]) && egal(await lire(page, '.derniere'), [derniere]);
r.motDePasseAbsentDuStockage = await page.evaluate((m) => !JSON.stringify([{ ...localStorage }, { ...sessionStorage }, document.cookie]).includes(m), mot);

// Retourner une photo, la remettre, puis revenir en arrière
await allerPorte(page, 0, 1);
await repos(page);
const premier = page.locator('.porte .tirage').first();
await premier.click();
await repos(page);
r.photoRetournee = await premier.getAttribute('aria-pressed') === 'true' && await page.locator('#page.appris').count() === 1;
await premier.click();
await repos(page);
r.photoRemise = await premier.getAttribute('aria-pressed') === 'false';
await allerPorte(page, 0, 0);
await repos(page);
r.retourEnArriere = await page.evaluate(() => !document.querySelector('.scene').classList.contains('posee'));

// Rechargement au milieu : on reprend au même endroit
await allerPorte(page, 2, 1);
const avant = await page.evaluate(() => scrollY);
await page.reload();
await dedans(page);
await page.waitForFunction((y) => Math.abs(scrollY - y) < 3, avant, { timeout: 5000 });
await page.waitForFunction(() => document.querySelectorAll('.scene')[2].classList.contains('posee'), null, { timeout: 10000 });
r.rechargement = avant > 1000 && await page.locator('.billet').count() === 0;

// Plusieurs tailles d'écran : rien ne déborde, aucune phrase ne dépasse de sa photo, rien ne se chevauche
r.defauts = [];
for (const [width, height] of [[844, 390], [320, 568], [375, 667], [390, 844], [430, 932], [768, 1024], [1024, 768], [1440, 900], [1920, 1080]]) {
  await page.setViewportSize({ width, height });
  await repos(page);
  const d = await page.evaluate(() => {
    const boite = (e) => e.getBoundingClientRect();
    const l = [];
    if (document.documentElement.scrollWidth > innerWidth) l.push('page trop large');
    for (const e of document.querySelectorAll('h1 span, h2, .ligne, .derniere, .info, .surnom, .plan span')) if (boite(e).left < 0 || boite(e).right > innerWidth + 1) l.push(`${e.className || e.tagName} coupé`);
    for (const v of document.querySelectorAll('.verso')) if (v.firstChild.offsetHeight > v.clientHeight * 0.9 || v.firstChild.offsetWidth > v.clientWidth) l.push(`phrase trop grande ${v.closest('.tirage').dataset.id}`);
    for (const s of document.querySelectorAll('.scene')) {
      const [h, t, g] = [s.querySelector('h2'), s.querySelector('.tirage'), s.querySelector('.geste')];
      if (t.offsetHeight > innerHeight || h.offsetTop + h.offsetHeight > t.offsetTop && h.offsetLeft + h.offsetWidth > t.offsetLeft && h.offsetTop < t.offsetTop + t.offsetHeight) l.push(`titre sur la photo ${h.textContent}`);
      if (g && g.offsetTop < t.offsetTop + t.offsetHeight) l.push('geste sur la photo');
    }
    return l;
  });
  await page.evaluate(() => scrollTo(0, 0));
  await repos(page);
  d.push(...await page.evaluate(() => {
    const [nom, lampe, cartel] = ['.accueil h1', '.toile', '.cartel'].map((s) => document.querySelector(s).getBoundingClientRect());
    const l = [];
    if (nom.top < 0) l.push('nom coupé en haut');
    if (cartel.bottom > innerHeight) l.push('cartel coupé en bas');
    if (lampe.left < 0 || lampe.right > innerWidth || lampe.bottom > innerHeight) l.push('portrait coupé');
    return l;
  }));
  if (d.length) r.defauts.push({ width, height, d });
  if ([390, 768, 1024, 568].includes(height)) await page.screenshot({ path: `captures/essai-${width}x${height}.png` });
}
await page.setViewportSize({ width: 390, height: 844 });

// Le mot change, le reste de la phrase ne bouge pas d'un pixel
const places = () => page.evaluate(() => { const p = document.querySelector('.place').parentElement; const h = p.getBoundingClientRect().top; return [...p.childNodes].filter((n) => n.nodeType === 3).flatMap((n) => { const q = document.createRange(); q.selectNodeContents(n); return [...q.getClientRects()].map((x) => [x.x, x.y - h, x.width].map((v) => v.toFixed(1)).join()); }); });
const avantMot = await places();
r.elleDAbord = await page.evaluate(() => !document.querySelector('.ecrite') && getComputedStyle(document.querySelector('.ancien')).opacity === '1');
await page.evaluate(() => document.querySelector('.place').scrollIntoView({ block: 'center' }));
await page.locator('.ecrite').waitFor();
await page.waitForFunction(() => getComputedStyle(document.querySelector('.ancien')).opacity === '0' && document.getAnimations().length === 0, null, { timeout: 20000 });
r.phraseImmobile = egal(avantMot, await places());

// Le plan mène à la bonne salle
await page.locator('.plan button').nth(2).click();
r.planMene = await page.evaluate(() => Math.abs(document.querySelector('#c3').getBoundingClientRect().top) < 3);

// Scroll brutal d'un bout à l'autre, puis chaque lettre de la fin ramène à son chapitre
await page.evaluate(async () => { for (let i = 0; i < 20; i++) { scrollTo(0, i % 2 ? 0 : 1e7); await new Promise(requestAnimationFrame); } });
await page.evaluate(() => scrollTo(0, 1e7));
await repos(page);
r.scrollBrutal = await page.evaluate(() => localStorage.getItem('complete') === '1');
await page.locator('.prenom button').nth(3).click();
r.lettreRamene = await page.evaluate(() => Math.abs(document.querySelector('#c4').getBoundingClientRect().top) < 3);

// Fluidité : d'abord une page vide (la limite de l'appareil à cet instant), puis toute la visite en 20 secondes
const vide = await page.context().newPage();
const limite = await vide.evaluate(async () => { let n = 0; const d = performance.now(); while (performance.now() - d < 2000) { await new Promise(requestAnimationFrame); n++; } return Math.round(n / 2); });
await vide.close();
await page.bringToFront();
const images = await page.evaluate(async () => {
  const durees = [];
  const bout = document.documentElement.scrollHeight - innerHeight;
  const debut = performance.now();
  let dernier = debut;
  for (;;) { const t = await new Promise(requestAnimationFrame); durees.push(t - dernier); dernier = t; if (t - debut > 20000) break; scrollTo(0, (bout * (t - debut)) / 20000); }
  durees.sort((a, b) => a - b);
  return { parSeconde: Math.round(1000 / (durees.reduce((a, b) => a + b) / durees.length)), pire99: Math.round(durees[Math.floor(durees.length * 0.99)]) };
});

// Retour : le choix, l'œuvre du jour, puis toute la visite
// Cette fois sans la clé dans l'adresse : l'appareil se souvient
await page.evaluate(() => addEventListener('pagehide', () => sessionStorage.clear()));
await page.goto('about:blank');
await page.goto(url);
await dedans(page);
r.appareilReconnu = true;
await page.screenshot({ path: 'captures/essai-retour.png' });
await page.getByRole('button', { name: 'œuvre du jour' }).click();
await page.locator('#page.ouverte .jour .vue').first().waitFor();
await page.waitForFunction(() => [...document.querySelectorAll('.jour img')].every((i) => i.naturalWidth));
await repos(page);
await page.screenshot({ path: 'captures/essai-jour.png' });
r.oeuvreDuJour = phrases.includes((await lire(page, '.phrase')).join(' '));
await page.click('#retour');
await page.locator('#retour').waitFor({ state: 'hidden' });
r.refaireLaVisite = await page.locator('#retour').isHidden() && egal(await dos(page), phrases);
const mois = Array.from({ length: 60 }, (_, i) => oeuvreDuJour(15, new Date(2026, 11, 1 + i, 9)));
r.jamaisDeuxFoisDeSuite = mois.every((v, i) => v !== mois[i - 1]) && new Set(mois).size === 15;

const calme = await ouvrir({ reducedMotion: 'reduce' });
await allerPorte(calme, 0, 1);
await calme.locator('.scene.posee').first().waitFor();
await calme.locator('.porte .tirage').first().click();
await calme.evaluate(() => document.querySelector('.place').scrollIntoView({ block: 'center' }));
await calme.waitForFunction(() => getComputedStyle(document.querySelector('.nouveau')).opacity === '1', null, { timeout: 15000 });
r.moinsDeMouvement = true;
console.log(JSON.stringify({ r, limiteDeLAppareil: limite, images, erreurs: [...new Set(erreurs)] }, null, 1));
await navigateur.close();
process.exitCode = erreurs.length || r.defauts.length || Object.values(r).includes(false) ? 1 : 0;
