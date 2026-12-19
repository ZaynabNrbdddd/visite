// Essais de solidité : retour en arrière, scroll brutal, rotation, rechargement, version simple.
import { chromium } from 'playwright';
import { readFile } from 'node:fs/promises';
import { textes } from '../prive/textes.js';

const url = 'http://localhost:5199/';
const mot = (await readFile('prive/mot-de-passe.txt', 'utf8')).trim();
const navigateur = await chromium.launch({ channel: 'chrome', args: ['--enable-gpu', '--use-angle=d3d11', '--ignore-gpu-blocklist'] });
const resultats = {};
const erreurs = [];
async function ouvrir(options = {}, quand) {
  const contexte = await navigateur.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2, ...options });
  const page = await contexte.newPage();
  page.on('pageerror', (e) => erreurs.push(e.message));
  page.on('console', (m) => m.type() === 'error' && erreurs.push(m.text().slice(0, 200)));
  if (quand) await page.clock.setFixedTime(new Date(quand));
  await page.goto(url);
  await page.fill('#mot', mot);
  await page.check('#souvenir');
  await page.click('#invitation button');
  return page;
}
const prete = (page) => page.waitForFunction(() => window.__visite, null, { timeout: 60000 });
const aller = async (page, t) => {
  await page.evaluate((v) => { const l = window.__visite.ligne(); scrollTo(0, (v / l.duration()) * (document.documentElement.scrollHeight - innerHeight)); }, t);
  await page.waitForFunction((v) => Math.abs(window.__visite.ligne().time() - v) < 0.02, t, { timeout: 15000 });
};
const photo = (page) => page.evaluate(() => JSON.stringify({ ...window.__visite.etat, o: [...document.querySelectorAll('.fixe')].map((e) => Number(getComputedStyle(e).opacity).toFixed(2)) }, (k, v) => k === '_gsap' ? undefined : (typeof v === 'number' ? Number(v.toFixed(2)) : v)));

const page = await ouvrir();
await prete(page);
await aller(page, 7);
const aller1 = await photo(page);
await aller(page, 14);
await aller(page, 7);
resultats.retourEnArriere = aller1 === await photo(page);

// Scroll brutal : dix allers-retours d'un bout à l'autre, une image par saut
await page.evaluate(async () => { for (let i = 0; i < 20; i++) { scrollTo(0, i % 2 ? 0 : 1e6); await new Promise(requestAnimationFrame); } });
await aller(page, 7);
resultats.scrollBrutal = aller1 === await photo(page);

const p = () => page.evaluate(() => window.__visite.ligne().progress());
const avantRotation = await p();
await page.setViewportSize({ width: 844, height: 390 });
await page.waitForFunction((v) => Math.abs(window.__visite.ligne().progress() - v) < 0.01 && document.querySelector('#scene').width > document.querySelector('#scene').height, avantRotation, { timeout: 15000 });
await page.screenshot({ path: 'captures/essai-paysage.png' });
resultats.rotation = await page.evaluate(() => { const e = [...document.querySelectorAll('.phrase')].find((x) => getComputedStyle(x).opacity > 0.9); const r = e?.getBoundingClientRect(); return Boolean(r) && r.top >= 0 && r.bottom <= innerHeight && r.right <= innerWidth; });
await page.setViewportSize({ width: 390, height: 844 });
await page.waitForFunction((v) => Math.abs(window.__visite.ligne().progress() - v) < 0.01 && document.querySelector('#scene').width < document.querySelector('#scene').height, avantRotation, { timeout: 15000 });

await page.reload();
await prete(page);
await page.waitForFunction((v) => Math.abs(window.__visite.ligne().progress() - v) < 0.01, avantRotation, { timeout: 15000 });
resultats.rechargement = await page.locator('#invitation').isHidden();
resultats.motDePasseAbsentDuStockage = await page.evaluate((m) => !JSON.stringify([{ ...localStorage }, { ...sessionStorage }, document.cookie]).includes(m), mot);


const toutes = textes.salles.flatMap((s) => s.tableaux.map((t) => t.phrase));
const lire = async (p, s) => (await p.locator(s).allTextContents()).map((t) => t.replace(/\u00a0/g, ' '));
const egal = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const { lignes, bascule, derniere } = textes.fin;
resultats.quinzePhrasesExactes = toutes.length === 15 && egal(await lire(page, '.phrase'), toutes);
resultats.lignesDeFinExactes = egal((await lire(page, '.ligne')).slice(0, 2), lignes) && egal(await lire(page, '.derniere'), [derniere]);

// Rechargement en pleine salle 4, puis mémoire : jamais plus de trois salles chargées
const repere = (p, nom) => p.evaluate((n) => window.__visite.ligne().labels[n], nom);
await aller(page, await repere(page, 's4-tableau2'));
await page.reload();
await prete(page);
resultats.rechargementSalle4 = await page.evaluate(() => window.__visite.etat.salle === 3 && Boolean(window.__visite.salles[3].scene));
let maximum = 0;
for (const nom of ['s5-tableau1', 'fin-2avant', 's3-tableau1', 's1-tableau2', 's4-tableau3']) {
  await aller(page, await repere(page, nom));
  await page.waitForFunction(() => { const { salles, etat } = window.__visite; return [etat.salle - 1, etat.salle, etat.salle + 1].every((i) => !salles[i] || salles[i].scene); }, null, { timeout: 20000 });
  maximum = Math.max(maximum, await page.evaluate(() => window.__visite.salles.filter((s) => s.scene).length));
}
resultats.sallesEnMemoire = maximum;
resultats.texturesEnMemoire = await page.evaluate(() => window.__visite.rendu.info.memory.textures);

// Le mot change, le reste de la phrase ne bouge pas d'un pixel
const places = () => page.evaluate(() => { const p = document.querySelector('.place').parentElement; return [...p.childNodes].filter((n) => n.nodeType === 3).flatMap((n) => { const r = document.createRange(); r.selectNodeContents(n); return [...r.getClientRects()].map((x) => [x.x, x.y, x.width].join()); }); });
await aller(page, await repere(page, 'fin-2avant'));
const avantMot = await places();
await page.locator('.place').screenshot({ path: 'captures/essai-mot-avant.png' });
await aller(page, await repere(page, 'fin-3z-apres'));
resultats.phraseImmobile = egal(avantMot, await places());
await page.screenshot({ path: 'captures/essai-mot-apres.png', clip: { x: 0, y: 220, width: 390, height: 170 } });

// Après la visite complète : le choix, puis l'œuvre du jour
await page.evaluate(() => scrollTo(0, 1e7));
await page.waitForFunction(() => localStorage.getItem('complete'), null, { timeout: 15000 });
await page.evaluate(() => scrollTo(0, 0));
await page.waitForFunction(() => window.__visite.ligne().progress() < 0.001, null, { timeout: 15000 });
await page.reload();
await page.locator('#choix').waitFor();
await page.screenshot({ path: 'captures/essai-choix.png' });
await page.click('#choix [value=jour]');
await page.waitForFunction(() => window.__visite?.salles.length === 1 && window.__visite.salles[0].apparition === 1, null, { timeout: 30000 });
await page.screenshot({ path: 'captures/essai-jour.png' });
resultats.oeuvreDuJour = toutes.includes((await lire(page, '.phrase'))[0]) && (await page.locator('.phrase').count()) === 1;
await page.click('#retour');
await page.waitForFunction(() => window.__visite?.salles.length === 6 && window.__visite.salles[0].apparition === 1, null, { timeout: 30000 });
resultats.refaireLaVisite = await page.locator('#retour').isHidden();

// Un mois d'œuvres du jour : jamais deux fois de suite la même
const { oeuvreDuJour } = await import('../src/scene/ambiance.js');
const mois = Array.from({ length: 60 }, (_, i) => oeuvreDuJour(15, new Date(2026, 11, 1 + i, 9)));
resultats.jamaisDeuxFoisDeSuite = mois.every((v, i) => v !== mois[i - 1]) && new Set(mois).size === 15;

// Matin de printemps : lumière dorée et pétales
const printemps = await ouvrir({}, '2027-04-10T08:30:00');
await prete(printemps);
for (const nom of ['s2-trajet2', 's4-trajet2']) {
  await aller(printemps, await repere(printemps, nom));
  await printemps.waitForFunction(() => { const { salles, etat } = window.__visite; return salles[etat.salle].apparition === 1; }, null, { timeout: 20000 });
  await printemps.screenshot({ path: `captures/essai-printemps-${nom}.png` });
}

const simple = await ouvrir({ reducedMotion: 'reduce' });
await simple.locator('#chargement').waitFor({ state: 'hidden' });
await simple.locator('.simple .etape').nth(19).waitFor({ state: 'attached' });
resultats.versionSimpleTextesExacts = egal(await lire(simple, '.phrase'), toutes) && egal((await lire(simple, '.ligne')).slice(0, 2), lignes) && egal(await lire(simple, '.derniere'), [derniere]);
for (const [i, nom] of [[1, 'tableau'], [18, 'mot'], [19, 'cadres']]) {
  const etape = simple.locator('.etape').nth(i);
  await etape.scrollIntoViewIfNeeded();
  await simple.waitForFunction((n) => getComputedStyle(document.querySelectorAll('.etape')[n]).opacity === '1', i);
  if (nom === 'mot') await simple.waitForFunction(() => getComputedStyle(document.querySelector('.nouveau')).opacity === '1');
  await simple.screenshot({ path: `captures/essai-simple-${nom}.png` });
}
resultats.versionSimpleSansDebordement = await simple.evaluate(() => document.documentElement.scrollWidth <= innerWidth);
console.log(JSON.stringify({ resultats, erreurs: [...new Set(erreurs)] }, null, 1));
await navigateur.close();
