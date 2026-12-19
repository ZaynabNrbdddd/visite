// Mesure la fluidité du site final pendant un défilement continu. À lancer seul.
import { chromium } from 'playwright';
import { preview } from 'vite';
import { readFile } from 'node:fs/promises';
const serveur = await preview({ preview: { port: 5198, strictPort: true } });
const navigateur = await chromium.launch({ channel: 'chrome', args: ['--enable-gpu', '--use-angle=d3d11', '--ignore-gpu-blocklist'] });
const mot = (await readFile('prive/mot-de-passe.txt', 'utf8')).trim();
for (const [nom, options] of [['mobile', { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }], ['ordinateur', { viewport: { width: 1440, height: 900 } }]]) {
  const page = await (await navigateur.newContext(options)).newPage();
  await page.goto('http://localhost:5198/');
  await page.fill('#mot', mot);
  await page.click('#invitation button');
  await page.waitForFunction(() => document.body.classList.contains('ouvert') && document.querySelector('#chargement').hidden, null, { timeout: 60000 });
  const m = await page.evaluate(async () => {
    const image = () => new Promise(requestAnimationFrame);
    const fin = document.documentElement.scrollHeight - innerHeight;
    const temps = [];
    let avant = await image();
    const debut = avant;
    while (avant - debut < 45000) {
      scrollTo(0, fin * (avant - debut) / 45000);
      const t = await image();
      temps.push(t - avant);
      avant = t;
    }
    temps.sort((a, b) => a - b);
    const c = document.querySelector('#scene');
    return { imagesParSeconde: Math.round(1000 * temps.length / temps.reduce((a, b) => a + b)), pire1pourcent_ms: Math.round(temps[Math.floor(temps.length * 0.99)]), rendu: `${c.width} x ${c.height}` };
  });
  console.log(nom, JSON.stringify(m));
}
await navigateur.close();
await serveur.close();
process.exit(0);
