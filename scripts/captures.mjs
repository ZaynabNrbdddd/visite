// Parcourt la page dans un vrai navigateur et garde une capture de chaque moment.
// Usage : node scripts/captures.mjs mobile|ordinateur|petit [url]
import { chromium } from 'playwright';
import { cle } from './cle.mjs';

const [format = 'mobile', url = 'http://localhost:5199/'] = process.argv.slice(2);
const navigateur = await chromium.launch({ channel: 'chrome' });
const contexte = await navigateur.newContext({
  mobile: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
  petit: { viewport: { width: 390, height: 664 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
  ordinateur: { viewport: { width: 1440, height: 900 } },
}[format]);
const page = await contexte.newPage();
const erreurs = [];
page.on('console', (m) => ['error', 'warning'].includes(m.type()) && erreurs.push(m.text().slice(0, 300)));
page.on('pageerror', (e) => erreurs.push(`ERREUR ${e.message}`));
let n = 0;
const capturer = (nom) => page.screenshot({ path: `captures/musee-${format}-${String(n++).padStart(2, '0')}-${nom}.png` });
// Plus rien ne bouge, et les photos à l'écran sont chargées
const repos = async () => {
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(r, 120)))));
  await page.waitForFunction(() => !document.querySelector('#page').hasAttribute('data-bouge') && document.getAnimations().length === 0 && [...document.querySelectorAll('.tirage img')].every((i) => { const r = i.getBoundingClientRect(); return r.bottom < 0 || r.top > innerHeight || i.naturalWidth; }), null, { timeout: 20000 });
};
const pause = (ms) => page.evaluate((ms) => new Promise((r) => setTimeout(r, ms)), ms);
await page.goto(url + await cle());
await page.locator('.billet.la').waitFor();
await pause(1500);
await capturer('billet');
await page.locator('.dechire').waitFor();
await pause(330);
await capturer('dechire');
await page.locator('#entree.ouvert').waitFor();
await pause(800);
await capturer('rideau');
await page.locator('#entree').waitFor({ state: 'detached' });
await repos();
await capturer('accueil');
await page.evaluate(() => scrollTo(0, document.querySelector('.accueil').offsetHeight - innerHeight));
await repos();
await capturer('approche');
await page.evaluate(() => document.querySelector('.plan').scrollIntoView({ block: 'center' }));
await repos();
await capturer('plan');
for (let c = 0; c < 5; c++) {
  for (const [nom, p] of [['lettre', 0], ['zoom', 0.3], ['photo', 0.64], ['tirage', 0.84], ['table', 1]]) {
    if (c > 1 && nom !== 'lettre' && nom !== 'table') continue;
    await page.evaluate(([c, p]) => { const e = document.querySelectorAll('.porte')[c]; scrollTo(0, e.getBoundingClientRect().top + scrollY + (e.offsetHeight - e.querySelector('.scene').offsetHeight) * p); }, [c, p]);
    await repos();
    await capturer(`${c + 1}-${nom}`);
  }
  await page.locator('.porte .tirage').nth(c).click();
  await repos();
  await capturer(`${c + 1}-dos`);
  const autres = page.locator('.chapitre').nth(c).locator('.table .tirage');
  for (let i = 0; i < await autres.count(); i += format === 'ordinateur' ? 3 : 2) {
    await autres.nth(i).evaluate((e) => scrollBy(0, e.getBoundingClientRect().top - 60));
    await repos();
    await capturer(`${c + 1}-autres`);
  }
}
for (let i = 0; i < 4; i++) {
  await page.evaluate((i) => document.querySelectorAll('.ecran, .prenom')[i].scrollIntoView(), i);
  await repos();
  await capturer('fin');
}
await page.evaluate(() => scrollTo(0, 1e7));
await repos();
await capturer('derniere');
console.log(format, JSON.stringify({ captures: n, debordement: await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), erreurs: [...new Set(erreurs)] }));
await navigateur.close();
