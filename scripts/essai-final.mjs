// Teste le dossier final comme sur GitHub Pages : dans un sous-dossier, sans serveur de développement.
import { chromium } from 'playwright';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname } from 'node:path';
import { textes } from '../prive/textes.js';
import { cle } from './cle.mjs';

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.json': 'application/json', '.woff2': 'font/woff2', '.bin': 'application/octet-stream' };
const serveur = createServer(async (q, r) => {
  try {
    const chemin = new URL(q.url, 'http://x').pathname;
    if (!chemin.startsWith('/depot/') || chemin.includes('..')) throw new Error('hors du dossier');
    const fichier = chemin === '/depot/' ? 'index.html' : chemin.slice(7);
    const octets = await readFile(`dist/${fichier}`);
    r.writeHead(200, { 'content-type': TYPES[extname(fichier)] ?? 'text/plain' }).end(octets);
  } catch {
    r.writeHead(404).end();
  }
}).listen(5197);

const navigateur = await chromium.launch({ channel: 'chrome' });
const contexte = await navigateur.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
const page = await contexte.newPage();
const erreurs = new Set();
const exterieures = new Set();
const r = {};
page.on('pageerror', (e) => erreurs.add(e.message));
page.on('console', (m) => ['error', 'warning'].includes(m.type()) && erreurs.add(m.text().slice(0, 200)));
page.on('response', (x) => x.status() >= 400 && erreurs.add(`${x.status()} ${x.url()}`));
page.on('request', (x) => { if (!/^(http:\/\/localhost:5197\/depot\/|blob:|data:)/.test(x.url())) exterieures.add(x.url()); });

await page.goto('http://localhost:5197/depot/');
await page.getByText('Ce lien est incomplet.').waitFor();
r.titreAvant = await page.title();
r.noindex = (await page.locator('meta[name=robots]').getAttribute('content')).includes('noindex');
const html = (await page.content()).toLowerCase();
r.nomAbsentSansLien = textes.surnom.toLowerCase().split(/\s+/).every((m) => !html.includes(m));
const prete = () => page.locator('#entree').waitFor({ state: 'detached', timeout: 60000 });
await page.goto('about:blank');
await page.goto(`http://localhost:5197/depot/${await cle()}`);
await prete();
r.titreApres = (await page.title()) === textes.nom;
// Toute la visite d'une traite, puis la mémoire de l'appareil
await page.evaluate(async () => {
  const fin = document.documentElement.scrollHeight - innerHeight;
  const debut = performance.now();
  for (let p = 0; p < 1;) { p = Math.min(1, (performance.now() - debut) / 25000); scrollTo(0, fin * p); await new Promise(requestAnimationFrame); }
});
await page.waitForFunction(() => Number(getComputedStyle(document.querySelector('.derniere')).opacity) > 0.99, null, { timeout: 15000 });
r.visiteJusquAuBout = true;
r.polices = await page.evaluate(() => ['Bodoni', 'Sans', 'Plume'].every((f) => [...document.fonts].some((x) => x.family === f && x.status === 'loaded')));
await page.reload();
await prete();
r.appareilReconnu = await page.locator('.choix').count() === 1;
r.requetesExterieures = [...exterieures];
r.erreurs = [...erreurs];
console.log(JSON.stringify(r, null, 1));
await navigateur.close();
serveur.close();
