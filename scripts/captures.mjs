// Fait la visite dans un vrai navigateur et garde une capture de chaque moment.
// Usage : node scripts/captures.mjs mobile|ordinateur [url]
import { chromium } from 'playwright';
import { readFile } from 'node:fs/promises';
import { textes } from '../prive/textes.js';

const [format = 'mobile', url = 'http://localhost:5199/'] = process.argv.slice(2);
const mobile = format === 'mobile';
const navigateur = await chromium.launch({ channel: 'chrome', args: ['--enable-gpu', '--use-angle=d3d11', '--ignore-gpu-blocklist'] });
const contexte = await navigateur.newContext(mobile
  ? { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }
  : { viewport: { width: 1440, height: 900 } });
const page = await contexte.newPage();
const erreurs = [];
page.on('console', (m) => ['error', 'warning'].includes(m.type()) && erreurs.push(m.text().slice(0, 300)));
page.on('pageerror', (e) => erreurs.push(`ERREUR ${e.message}`));

await page.goto(url);
await page.locator('#invitation').waitFor();
const avant = await page.evaluate(() => document.documentElement.outerHTML);
await page.screenshot({ path: `captures/${format}-00-invitation.png` });
await page.fill('#mot', 'mauvais mot de passe test');
await page.click('#invitation button');
await page.getByText('Mot de passe incorrect.').waitFor();
await page.fill('#mot', (await readFile('prive/mot-de-passe.txt', 'utf8')).trim());
await page.click('#invitation button');
await page.waitForFunction(() => window.__visite, null, { timeout: 60000 });

// Chaque tableau et chaque trajet ont un repère sur la ligne de temps
const choisis = process.argv[4] ? new RegExp(process.argv[4]) : /./;
const reperes = await page.evaluate(() => window.__visite.ligne().labels);
const moments = [['entree-1verre', 0], ['entree-2dissipe', 1], ['entree-3titre', 2.4], ['entree-4envol', 3.9], ['entree-5rideaux', 4.9], ...Object.entries(reperes).sort((x, y) => x[1] - y[1])].filter(([nom]) => choisis.test(nom));
const rendus = {};
for (const [nom, t] of moments) {
  await page.evaluate((v) => { const l = window.__visite.ligne(); scrollTo(0, (v / l.duration()) * (document.documentElement.scrollHeight - innerHeight)); }, t);
  await page.waitForFunction((v) => {
    const { ligne, etat, salles } = window.__visite;
    return Math.abs(ligne().time() - v) < 0.02 && salles[etat.salle].scene && salles[etat.salle].apparition === 1;
  }, t, { timeout: 20000 });
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
  await page.screenshot({ path: `captures/${format}-${nom}.png` });
  rendus[nom] = await page.evaluate(() => { const { calls, triangles } = window.__visite.rendu.info.render; return `${calls} / ${triangles}`; });
}
console.log(format, JSON.stringify({
  nomAvantMotDePasse: textes.nom.split(' ').some((m) => avant.toLowerCase().includes(m.toLowerCase())),
  carte: await page.evaluate(() => { const g = window.__visite.rendu.getContext(); const e = g.getExtension('WEBGL_debug_renderer_info'); return e && g.getParameter(e.UNMASKED_RENDERER_WEBGL); }),
  appelsEtTriangles: rendus,
  debordement: await page.evaluate(() => document.documentElement.scrollWidth > innerWidth),
  erreurs: [...new Set(erreurs)],
}, null, 1));
await navigateur.close();
